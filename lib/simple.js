import {
  downloadMediaMessage,
  getContentType,
  jidNormalizedUser,
  makeWASocket as makeBaileysSocket,
} from '@whiskeysockets/baileys'
import { installStickerAudioPatch } from './soundSticker.js'

const WRAPPER_TYPES = new Set([
  'ephemeralMessage',
  'viewOnceMessage',
  'viewOnceMessageV2',
  'viewOnceMessageV2Extension',
  'documentWithCaptionMessage',
  'editedMessage',
  'deviceSentMessage',
])

const MEDIA_TYPES = new Set([
  'imageMessage',
  'videoMessage',
  'audioMessage',
  'stickerMessage',
  'documentMessage',
  'ptvMessage',
])

let patchInstalled = false

export function protoType() {
  if (patchInstalled) return
  patchInstalled = true
  installStickerAudioPatch()
}

export function serialize() {
  return true
}

export function makeWASocket(options) {
  return makeBaileysSocket(options)
}

function unwrapMessage(message) {
  let content = message
  for (let i = 0; i < 6 && content; i++) {
    const type = getContentType(content)
    if (!WRAPPER_TYPES.has(type)) break
    const inner = content[type]
    if (!inner || typeof inner !== 'object') break
    content = inner.message || inner
  }
  return content
}

function extractBody(content, type) {
  const msg = content?.[type]
  if (!msg) return ''
  switch (type) {
    case 'conversation':
      return content.conversation || ''
    case 'extendedTextMessage':
      return msg.text || ''
    case 'imageMessage':
    case 'videoMessage':
    case 'ptvMessage':
    case 'documentMessage':
      return msg.caption || ''
    case 'buttonsResponseMessage':
      return msg.selectedDisplayText || msg.selectedButtonId || ''
    case 'listResponseMessage':
      return msg.title || msg.singleSelectReply?.selectedRowId || ''
    case 'templateButtonReplyMessage':
      return msg.selectedDisplayText || msg.selectedId || ''
    case 'interactiveResponseMessage':
      return msg.nativeFlowResponseMessage?.paramsJson || ''
    case 'reactionMessage':
      return msg.text || ''
    default:
      return msg.text || msg.caption || ''
  }
}

export function smsg(conn, raw, options = {}) {
  if (!raw?.key) return raw
  const m = raw
  const depth = options.depth || 0

  m.id = m.key.id
  m.chat = m.key.remoteJid || ''
  m.fromMe = !!m.key.fromMe
  m.isGroup = m.chat.endsWith('@g.us')
  m.isStatus = m.chat === 'status@broadcast'
  m.isNewsletter = m.chat.endsWith('@newsletter')
  m.isBaileys =
    typeof m.id === 'string' && (m.id.startsWith('BAE5') || m.id.startsWith('3EB0') || m.id.startsWith('B1EY'))
  m.sender = jidNormalizedUser((m.fromMe ? conn.user?.id : m.key.participant) || m.chat || '')
  m.participant = m.isGroup ? jidNormalizedUser(m.key.participant || m.sender) : undefined
  m.pushName = m.pushName || ''
  m.messageTimestamp = Number(m.messageTimestamp) || 0

  m.reply = (content, replyOptions = {}) => {
    if (typeof replyOptions === 'string') replyOptions = { chat: replyOptions }
    const { chat = m.chat, quoted = m, mentions, ...rest } = replyOptions
    const message =
      typeof content === 'string'
        ? { text: content, ...(mentions ? { mentions } : {}), ...rest }
        : content
    return conn.sendMessage(chat, message, { quoted })
  }

  m.download = () =>
    downloadMediaMessage(m, 'buffer', {}, { logger: conn.logger, reuploadRequest: conn.updateMediaMessage })

  if (m.message) {
    const content = unwrapMessage(m.message)
    m.mtype = content ? getContentType(content) : undefined
    m.msg = m.mtype ? content[m.mtype] : null
    m.body = m.mtype ? extractBody(content, m.mtype) : ''
    m.text = m.body
    m.isMedia = MEDIA_TYPES.has(m.mtype)
    m.mentionedJid = m.msg?.contextInfo?.mentionedJid || []
    m.expiration = m.msg?.contextInfo?.expiration || 0
    m.message = content

    const contextInfo = m.msg?.contextInfo
    if (contextInfo?.quotedMessage && depth < 2) {
      const quoted = smsg(
        conn,
        {
          key: {
            remoteJid: m.chat,
            fromMe: jidNormalizedUser(contextInfo.participant) === jidNormalizedUser(conn.user?.id || ''),
            id: contextInfo.stanzaId,
            participant: contextInfo.participant,
          },
          message: contextInfo.quotedMessage,
          pushName: contextInfo.pushName,
          messageTimestamp: contextInfo.quotedTimestamp || m.messageTimestamp,
        },
        { depth: depth + 1 }
      )
      quoted.chat = m.chat
      quoted.delete = () =>
        conn.sendMessage(m.chat, { delete: { remoteJid: m.chat, fromMe: quoted.fromMe, id: quoted.id, participant: quoted.participant } })
      m.quoted = quoted
    }
  }

  return m
}
