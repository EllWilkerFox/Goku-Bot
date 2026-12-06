// handler.js - recibe cada mensaje, detecta el comando y ejecuta el plugin.
import { normalizeMessageContent, jidNormalizedUser } from '@whiskeysockets/baileys'
import config from './config.js'
import { findCommand } from './lib/plugins.js'
import { log } from './lib/connection.js'
import { onlyDigits } from './lib/utils.js'

const isPnJid = (jid) => typeof jid === 'string' && jid.endsWith('@s.whatsapp.net')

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
    ''
  )
}

export async function handler(sock, m) {
  if (!m?.message || !m.key?.remoteJid) return
  const chat = m.key.remoteJid
  if (chat === 'status@broadcast' || chat.endsWith('@newsletter') || chat.endsWith('@broadcast')) return
  if (m.key.fromMe && !config.respondToSelf) return

  // -- Texto, prefijo y comando --
  const text = getText(m.message).trim()
  if (!text) return
  const prefix = config.prefixes.find((p) => text.startsWith(p))
  if (!prefix) return
  const [cmd, ...args] = text.slice(prefix.length).trim().split(/\s+/)
  const command = cmd?.toLowerCase()
  if (!command) return
  const plugin = findCommand(command)
  if (!plugin) return

  // -- Quien escribe --
  const isGroup = chat.endsWith('@g.us')
  const sender = m.key.fromMe
    ? jidNormalizedUser(sock.user?.id ?? '')
    : (isGroup ? m.key.participant : chat) ?? chat
  // Con LID el JID puede no traer el numero real; se busca en los campos "Alt"
  const pnJid = [m.key.participantAlt, m.key.remoteJidAlt, sender].find(isPnJid)
  const senderNumber = pnJid ? onlyDigits(pnJid.split('@')[0].split(':')[0]) : ''
  const senderId = onlyDigits(sender.split('@')[0].split(':')[0])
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
    log(sock.botId ?? 'bot', `Error en .${command}:`, e)
    await ctx.reply(config.messages.error).catch(() => {})
  }
}
