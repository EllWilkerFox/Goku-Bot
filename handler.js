import { normalizeMessageContent, jidNormalizedUser } from '@whiskeysockets/baileys'
import config from './config.js'
import { findCommand } from './lib/plugins.js'
import { logMessage, logError } from './lib/logger.js'
import { onlyDigits } from './lib/utils.js'
import { responderGoku, mensajeCreador } from './lib/goku-ia.js'
import { revisarGrupo } from './lib/groupGuard.js'
import { contarMensaje, contarComando, contarError } from './lib/estadisticas.js'
import { resolverEspera } from './lib/esperas.js'

const isPnJid = (jid) => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net')

function nativeFlowId(interactiveResponse) {
  const raw = interactiveResponse?.nativeFlowResponseMessage?.paramsJson
  if (!raw) return undefined
  try {
    const p = JSON.parse(raw)
    return p?.id ?? p?.selectedId ?? p?.selectedRowId
  } catch {
    return undefined
  }
}

function getText(message) {
  const c = normalizeMessageContent(message)
  return (
    c?.conversation ??
    c?.extendedTextMessage?.text ??
    c?.imageMessage?.caption ??
    c?.videoMessage?.caption ??
    c?.documentMessage?.caption ??
    c?.buttonsResponseMessage?.selectedButtonId ??
    c?.templateButtonReplyMessage?.selectedId ??
    c?.listResponseMessage?.singleSelectReply?.selectedRowId ??
    nativeFlowId(c?.interactiveResponseMessage) ??
    ''
  )
}

/** Datos de cita y menciones del mensaje (participant, mentionedJid, ...) */
function getContextInfo(message) {
  const c = normalizeMessageContent(message)
  if (!c) return null
  const tipo = Object.keys(c)[0]
  const contenido = c?.[tipo]
  return contenido?.contextInfo ?? c?.extendedTextMessage?.contextInfo ?? null
}

function getType(message) {
  const c = normalizeMessageContent(message)
  return c ? Object.keys(c)[0] ?? 'desconocido' : 'desconocido'
}

export async function handler(sock, m) {
  if (!m?.message || !m.key?.remoteJid) return
  const chat = m.key.remoteJid
  if (chat === 'status@broadcast' || chat.endsWith('@newsletter') || chat.endsWith('@broadcast')) return
  if (m.key.fromMe && !config.respondToSelf) return

  const isGroup = chat.endsWith('@g.us')
  const sender = m.key.fromMe
    ? jidNormalizedUser(sock.user?.id ?? '')
    : (isGroup ? m.key.participant : chat) ?? chat
  const pnJid = [m.key.participantAlt, m.key.remoteJidAlt, sender].find(isPnJid)
  const senderNumber = pnJid ? onlyDigits(pnJid.split('@')[0].split(':')[0]) : ''
  const senderId = onlyDigits(sender.split('@')[0].split(':')[0])

  // Menciones (@usuario) y el autor del mensaje citado
  const info = getContextInfo(m.message)
  const mencionados = Array.isArray(info?.mentionedJid)
    ? info.mentionedJid.map((j) => jidNormalizedUser(j))
    : []
  const citado = info?.participant ? jidNormalizedUser(info.participant) : ''

  // Los plugins de economia leen estos campos; antes llegaban vacios
  m.sender = pnJid || sender
  m.senderNumber = senderNumber || senderId
  m.mentionedJid = mencionados.length ? mencionados : citado ? [citado] : []
  m.mentionedNumbers = m.mentionedJid.map((j) => onlyDigits(j.split('@')[0].split(':')[0]))

  const text = getText(m.message).trim()
  contarMensaje()
  logMessage({
    id: sock.botId ?? 'bot',
    pushName: m.pushName,
    number: senderNumber || senderId,
    type: getType(m.message),
    chat: isGroup ? 'Grupo' : 'Privado',
    text,
  })

  if (!text) return

  const presencia = (estado) =>
    typeof sock.sendPresenceUpdate === 'function'
      ? sock.sendPresenceUpdate(estado, chat).catch(() => {})
      : Promise.resolve()
  const responder = (content, opts = {}) =>
    sock.sendMessage(chat, typeof content === 'string' ? { text: content } : content, { quoted: m, ...opts })

  const prefix = config.prefixes.find((p) => text.startsWith(p))
  const isOwner = Boolean(m.key.fromMe) || config.owners.some((o) => o === senderNumber || o === senderId)

  if (isGroup && !prefix) {
    try {
      if (await revisarGrupo({ sock, m, chat, text, sender, isOwner })) return
    } catch (e) {
      logError({ id: sock.botId ?? 'bot', where: 'antilink/antispam', error: e })
    }
  }

  if (!prefix) {
    // Una espera activa (.buscar) toma el texto como respuesta
    if (resolverEspera(chat, m.sender, text)) return

    const suelto = text.trim()

    if (/\bwilker\b/i.test(suelto)) {
      await presencia('composing')
      try {
        await responder(mensajeCreador(config))
      } finally {
        await presencia('paused')
      }
      return
    }

    const goku = suelto.match(/^(?:hey\s+|hola\s+|oye\s+|ey\s+)?goku\b[,\s]*(.*)$/is)
    if (!goku) return

    await presencia('composing')
    try {
      await responderGoku({ texto: goku[1] || '', config, reply: responder, sock })
    } catch (e) {
      logError({ id: sock.botId ?? 'bot', where: 'Goku IA', error: e })
      await responder(config.messages.error).catch(() => {})
    } finally {
      await presencia('paused')
    }
    return
  }
  const [cmd, ...args] = text.slice(prefix.length).trim().split(/\s+/)
  const command = cmd?.toLowerCase()
  if (!command) return
  const plugin = findCommand(command)
  if (!plugin) return
  contarComando()

  const deny = (msg) => sock.sendMessage(chat, { text: msg }, { quoted: m })
  if (plugin.ownerOnly && !isOwner) return deny(config.messages.ownerOnly)
  if (plugin.groupOnly && !isGroup) return deny(config.messages.groupOnly)
  if (plugin.privateOnly && isGroup) return deny(config.messages.privateOnly)
  if (plugin.mainOnly && sock.isSubbot) return deny(config.messages.mainOnly)

  const ctx = {
    sock, m, chat, sender, senderNumber, isGroup, isOwner,
    prefix, command, args, text: args.join(' '),
    pushName: m.pushName || 'usuario',
    isSubbot: Boolean(sock.isSubbot),
    config,
    reply: (content, opts = {}) =>
      sock.sendMessage(chat, typeof content === 'string' ? { text: content } : content, { quoted: m, ...opts }),
  }

  try {
    await presencia('composing')
    await plugin.run(ctx)
  } catch (e) {
    contarError()
    logError({ id: sock.botId ?? 'bot', where: `.${command}`, error: e })
    await ctx.reply(config.messages.error).catch(() => {})
  } finally {
    await presencia('paused')
  }
}
