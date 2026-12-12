// lib/sticker.js - utilidades de sticker y de medios en disco.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
import ffmpegStatic from 'ffmpeg-static'
import {
  downloadMediaMessage,
  downloadContentFromMessage,
  extractMessageContent,
  getContentType,
} from '@whiskeysockets/baileys'

export const FFMPEG = process.env.FFMPEG_PATH || ffmpegStatic
export const runFfmpeg = promisify(execFile)

export function tmpFile(ext) {
  return path.join(os.tmpdir(), `goku-sticker-${crypto.randomBytes(6).toString('hex')}${ext}`)
}

export function rmFiles(...files) {
  files.flat().forEach((f) => {
    try { fs.unlinkSync(f) } catch {}
  })
}

export function hasMedia(waMsg) {
  try {
    const content = extractMessageContent(waMsg?.message ?? waMsg)
    const type = getContentType(content)
    const media = content?.[type]
    return !!(media && (media.url || media.directPath || media.mediaKey || media.thumbnailDirectPath))
  } catch {
    return false
  }
}

export function getMime(waMsg) {
  try {
    const content = extractMessageContent(waMsg?.message ?? waMsg)
    const type = getContentType(content)
    const media = content?.[type]
    return media?.mimetype || ''
  } catch {
    return ''
  }
}

// El fork de Baileys no exporta 'extractQuotedMessage': se lee el citado a mano.
function extractQuotedMessage(message) {
  try {
    const content = extractMessageContent(message)
    const type = getContentType(content)
    const ctx = content?.[type]?.contextInfo
    if (!ctx?.quotedMessage) return null
    return {
      message: extractMessageContent(ctx.quotedMessage) ?? ctx.quotedMessage,
      stanzaId: ctx.stanzaId,
      remoteJid: ctx.remoteJid,
      participant: ctx.participant,
    }
  } catch {
    return null
  }
}

export function extractSource(m) {
  const quoted = extractQuotedMessage(m?.message)
  if (quoted && hasMedia({ message: quoted.message })) {
    const wa = {
      key: {
        id: quoted.stanzaId,
        remoteJid: quoted.remoteJid || m.key?.remoteJid,
        participant: quoted.participant,
      },
      message: quoted.message,
    }
    return { wa, quoted, mime: getMime({ message: quoted.message }), isQuoted: true }
  }
  if (hasMedia(m)) {
    return { wa: m, quoted: null, mime: getMime(m), isQuoted: false }
  }
  return null
}

export async function downloadSource(source, sock) {
  const buf = await downloadMediaMessage(source.wa, 'buffer', {}, {
    logger: sock?.logger,
    reuploadRequest: sock?.reuploadRequest,
  })
  return buf
}

/**
 * Baja el medio a un archivo en disco, sin pasarlo entero por RAM.
 * Devuelve la ruta. El archivo es del llamador: hay que borrarlo.
 */
export async function downloadSourceToPath(source, ruta) {
  const content = extractMessageContent(source.wa.message)
  const type = getContentType(content)
  const media = content?.[type]
  if (!media) throw new Error('No hay medio para descargar.')
  const tipo = type.replace(/Message$/, '')
  const stream = await downloadContentFromMessage(media, tipo)
  await pipeline(stream, fs.createWriteStream(ruta))
  return ruta
}

/** Extension de archivo segun el mime del medio. */
export function extDeMime(mime, esVideo = false) {
  if (/^image\//i.test(mime || '')) {
    const sub = String(mime).split('/')[1]?.split(';')[0]
    return sub ? `.${sub === 'jpeg' ? 'jpg' : sub}` : '.jpg'
  }
  if (/^video\//i.test(mime || '')) return '.mp4'
  if (/^audio\//i.test(mime || '')) return '.mp3'
  return esVideo ? '.mp4' : '.bin'
}

export function isVideoMime(mime) {
  return /^video\//i.test(mime || '')
}

export function isImageMime(mime) {
  return /^image\//i.test(mime || '')
}

export function isAudioMime(mime) {
  return /^audio\//i.test(mime || '')
}
