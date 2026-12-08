import fs from 'node:fs'
import crypto from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import {
  prepareWAMessageMedia,
  proto,
  generateMessageIDV2,
} from '@whiskeysockets/baileys'

import {
  FFMPEG,
  runFfmpeg,
  tmpFile,
  rmFiles,
  extractSource,
  downloadSource,
  isVideoMime,
  isAudioMime,
} from '../lib/sticker.js'

const MAX_SECONDS = 8
const MAX_BYTES = 20 * 1024 * 1024

const FILTER_PAD = 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba'
const FILTER_CROP = 'crop=min(iw\\,ih):min(iw\\,ih),scale=512:512,format=rgba'

const AUDIO_STICKER_FIELD = 134
const STICKER_AUDIO_FIELD = 26

const USAGE = [
  '🔊 *STICKER CON AUDIO*',
  '',
  'Responde a un video o audio con:',
  '  *.saudio*          -> sticker animado con sonido',
  '  *.saudio crop*     -> recortado cuadrado con sonido',
  '  *.saudio static*   -> imagen fija con sonido',
  '  *.saudio list*     -> muestra esta ayuda',
  '',
  'El video debe tener audio. Maximo 8 segundos.',
].join('\n')

function run(cmd, args, timeoutMs = 90000) {
  return runFfmpeg(cmd, args, { timeout: timeoutMs, maxBuffer: 50 * 1024 * 1024 })
}

function parseFlags(args) {
  const f = { crop: false, static: false }
  for (const a of args || []) {
    const v = String(a).toLowerCase().replace(/^--/, '')
    if (v === 'crop' || v === 'recortar') f.crop = true
    if (v === 'static' || v === 'estatico') f.static = true
  }
  return f
}

async function probe(file) {
  let text = ''
  try {
    await run(FFMPEG, ['-hide_banner', '-i', file], 10000)
  } catch (e) {
    text = String(e?.stderr || e?.message || '')
  }
  const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(text)
  return {
    hasAudio: /Stream #\d+:\d+.*Audio:/.test(text),
    hasVideo: /Stream #\d+:\d+.*Video:/.test(text),
    duration: dur ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3]) : 0,
  }
}

async function toWebp(input, output, { isVideo, crop, fps = 15, q = 50 }) {
  const filter = crop ? FILTER_CROP : FILTER_PAD
  const args = ['-y', '-i', input]
  if (isVideo) {
    args.push('-t', String(MAX_SECONDS), '-vf', `fps=${fps},${filter}`, '-loop', '0')
    args.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '3', '-q:v', String(q), '-an', output)
  } else {
    args.push('-frames:v', '1', '-vf', filter)
    args.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(q), '-an', output)
  }
  await run(FFMPEG, args)
}

async function extractAudio(input, output) {
  const base = [
    '-y', '-i', input, '-map', '0:a:0', '-vn',
    '-t', String(MAX_SECONDS), '-c:a', 'libopus', '-b:a', '48k', '-ar', '48000', '-ac', '1', output,
  ]
  try {
    await run(FFMPEG, base, 60000)
  } catch {
    const pcm = `${output}.pcm`
    await run(FFMPEG, ['-y', '-i', input, '-map', '0:a:0', '-vn', '-t', String(MAX_SECONDS), '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '1', pcm], 60000)
    await run(FFMPEG, ['-y', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', pcm, '-c:a', 'libopus', '-b:a', '48k', output], 30000)
    rmFiles(pcm)
  }
  const size = fs.statSync(output).size
  if (size < 100) throw new Error('Audio no se pudo extraer (archivo vacio). Verifica que el video tenga sonido.')
  const info = await probe(output)
  return info.duration || MAX_SECONDS
}

function patchProtoField(target, field, fieldNumber, fieldType) {
  if (!target || typeof target.encode !== 'function') return
  if (target.encode.__waAudioStickerPatched?.[field]) return

  const originalEncode = target.encode.bind(target)
  const wireTag = (fieldNumber << 3) | 2
  const patchedEncode = (message, writer) => {
    const out = originalEncode(message, writer)
    const value = message?.[field]
    if (value != null) {
      fieldType.encode(value, out.uint32(wireTag).fork()).ldelim()
    }
    return out
  }
  patchedEncode.__waAudioStickerPatched = {
    ...(target.encode.__waAudioStickerPatched || {}),
    [field]: true,
  }
  target.encode = patchedEncode

  if (typeof target.fromObject === 'function' && typeof fieldType.fromObject === 'function') {
    const originalFromObject = target.fromObject.bind(target)
    target.fromObject = (object) => {
      const msg = originalFromObject(object)
      if (object?.[field] != null) {
        msg[field] = fieldType.fromObject(object[field])
      }
      return msg
    }
  }
}

function installPatch(protoRef = proto) {
  const MessageType = protoRef?.Message
  const StickerType = MessageType?.StickerMessage
  const AudioType = MessageType?.AudioMessage
  const FutureProofType = MessageType?.FutureProofMessage
  if (!MessageType || !StickerType || !AudioType || !FutureProofType) return false

  patchProtoField(MessageType, 'audioStickerMessage', AUDIO_STICKER_FIELD, FutureProofType)
  patchProtoField(StickerType, 'audioMessage', STICKER_AUDIO_FIELD, AudioType)
  return true
}

function buildQuotedContext(quotedWa) {
  if (!quotedWa?.key?.id || !quotedWa?.message) return undefined
  return {
    stanzaId: quotedWa.key.id,
    participant: quotedWa.key.participant || quotedWa.key.remoteJid,
    quotedMessage: quotedWa.message,
  }
}

async function sendAudioSticker(sock, jid, parts, quotedWa) {
  if (!installPatch()) throw new Error('No se pudo preparar el proto de audio sticker.')

  const [stickerMedia, audioMedia] = await Promise.all([
    prepareWAMessageMedia({ sticker: parts.sticker }, { upload: sock.waUploadToServer, logger: sock.logger }),
    prepareWAMessageMedia({ audio: parts.audio, mimetype: 'audio/ogg; codecs=opus', ptt: false }, { upload: sock.waUploadToServer, logger: sock.logger }),
  ])

  const stickerMessage = {
    ...(stickerMedia.stickerMessage || {}),
    width: parts.width || 512,
    height: parts.height || 512,
    isAnimated: Boolean(parts.isAnimated),
    isLottie: false,
    stickerSentTs: Date.now(),
    audioMessage: {
      ...(audioMedia.audioMessage || {}),
      mimetype: 'audio/ogg; codecs=opus',
      ptt: true,
      seconds: parts.seconds,
      waveform: parts.waveform || Buffer.alloc(0),
    },
  }

  const contextInfo = buildQuotedContext(quotedWa)
  if (contextInfo) stickerMessage.contextInfo = contextInfo

  const content = {
    messageContextInfo: { messageSecret: crypto.randomBytes(32) },
    audioStickerMessage: { message: { stickerMessage } },
  }

  await sock.relayMessage(jid, content, {
    messageId: generateMessageIDV2(sock.user?.id),
    additionalAttributes: { type: 'text' },
  })
}

export default {
  name: 'saudio',
  commands: ['saudio', 'audiosticker', 'stickeraudio'],
  category: 'sticker',
  description: 'Crea sticker con audio desde video o audio',

  async run({ sock, chat, m, reply, args }) {
    const normalized = (args || []).map((a) => String(a).toLowerCase())
    if (normalized.includes('list') || normalized.includes('help') || normalized.includes('ayuda')) {
      return reply(USAGE)
    }
    const flags = parseFlags(args)

    const source = extractSource(m)
    if (!source || !(isVideoMime(source.mime) || isAudioMime(source.mime))) {
      return reply(USAGE)
    }

    const files = []
    const tmp = (ext) => {
      const f = tmpFile(ext)
      files.push(f)
      return f
    }

    try {
      const buf = await downloadSource(source, sock)
      if (!buf?.length) return reply('❌ No se pudo descargar el medio.')
      if (buf.length > MAX_BYTES) return reply('❌ Archivo muy grande (max 20 MB).')

      const isVideo = isVideoMime(source.mime)
      const input = tmp(isVideo ? '.mp4' : '.bin')
      fs.writeFileSync(input, buf)

      const info = await probe(input)
      if (!info.hasAudio) {
        return reply(isVideo
          ? '❌ El video no tiene sonido. Para sticker normal usa *.s*.'
          : '❌ El audio no se pudo leer.')
      }

      const webpFile = tmp('.webp')
      if (isVideo) {
        await toWebp(input, webpFile, { isVideo: !flags.static, crop: flags.crop, fps: 15, q: 50 })
        if (fs.statSync(webpFile).size > 900_000) {
          await toWebp(input, webpFile, { isVideo: !flags.static, crop: flags.crop, fps: 10, q: 30 })
        }
      } else {
        // Audio solo: generar una portada simple.
        const cover = tmp('.png')
        await run(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'color=c=0x1a1a2e:s=512x512', '-frames:v', '1', cover], 30000)
        await toWebp(cover, webpFile, { isVideo: false, crop: flags.crop, q: 60 })
        rmFiles(cover)
      }

      const oggFile = tmp('.ogg')
      const realSec = await extractAudio(input, oggFile)
      const audioBuf = fs.readFileSync(oggFile)

      await sendAudioSticker(sock, chat, {
        sticker: fs.readFileSync(webpFile),
        audio: audioBuf,
        seconds: realSec,
        waveform: Buffer.alloc(0),
        isAnimated: isVideo && !flags.static,
        width: 512,
        height: 512,
      }, source.isQuoted ? source.wa : undefined)

      await reply('✅ Sticker con audio enviado.')
    } catch (e) {
      console.error('[saudio]', e)
      await reply(`❌ No se pudo crear el sticker con audio: ${e.message}`)
    } finally {
      rmFiles(files)
    }
  },
}