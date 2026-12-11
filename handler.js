// handler.js - recibe cada mensaje, lo muestra en consola, detecta el comando y ejecuta el plugin.
import { normalizeMessageContent, jidNormalizedUser } from '@whiskeysockets/baileys'
import config from './config.js'
import { findCommand } from './lib/plugins.js'
import { logMessage, logError } from './lib/logger.js'
import { onlyDigits } from './lib/utils.js'
import { contarMensaje, contarComando, contarError } from './lib/estadisticas.js'
import { resolverEspera } from './lib/esperas.js'

const isPnJid = (jid) => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net')

/** Boton de un mensaje interactivo (native flow) -> id del comando */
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

/** Nombre del tipo de mensaje (conversation, imageMessage, ...) */
function getType(message) {
  const c = normalizeMessageContent(message)
  return c ? Object.keys(c)[0] ?? 'desconocido' : 'desconocido'
}

export async function handler(sock, m) {
  if (!m?.message || !m.key?.remoteJid) return
  const chat = m.key.remoteJid
  if (chat === 'status@broadcast' || chat.endsWith('@newsletter') || chat.endsWith('@broadcast')) return
  if (m.key.fromMe && !config.respondToSelf) return

  // -- Quien escribe --
  const isGroup = chat.endsWith('@g.us')
  const sender = m.key.fromMe
    ? jidNormalizedUser(sock.user?.id ?? '')
    : (isGroup ? m.key.participant : chat) ?? chat
  // Con LID el JID puede no traer el numero real; se busca en los campos "Alt"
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

  // -- Texto y registro en consola --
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

  // -- Prefijo y comando --
  if (!text) return
  const prefix = config.prefixes.find((p) => text.startsWith(p))
  if (!prefix) {
    // Una espera activa (.buscar) toma el texto como respuesta
    resolverEspera(chat, m.sender, text)
    return
  }
  const [cmd, ...args] = text.slice(prefix.length).trim().split(/\s+/)
  const command = cmd?.toLowerCase()
  if (!command) return
  const plugin = findCommand(command)
  if (!plugin) return
  contarComando()

  const isOwner = Boolean(m.key.fromMe) || config.owners.some((o) => o === senderNumber || o === senderId)

  // -- Restricciones del plugin --
  const deny = (msg) => sock.sendMessage(chat, { text: msg }, { quoted: m })
  if (plugin.ownerOnly && !isOwner) return deny(config.messages.ownerOnly)
  if (plugin.groupOnly && !isGroup) return deny(config.messages.groupOnly)
  if (plugin.privateOnly && isGroup) return deny(config.messages.privateOnly)
  if (plugin.mainOnly && sock.isSubbot) return deny(config.messages.mainOnly)

  // -- Contexto que reciben los plugins --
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
    await plugin.run(ctx)
  } catch (e) {
    contarError()
    logError({ id: sock.botId ?? 'bot', where: `.${command}`, error: e })
    await ctx.reply(config.messages.error).catch(() => {})
  }
}
