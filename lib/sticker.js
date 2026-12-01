import { spawn } from 'child_process'
import fs from 'fs'
import { generateMessageIDV2, prepareWAMessageMedia } from '@whiskeysockets/baileys'
import { attachStickerAudio, buildAudioMessage } from './soundSticker.js'
import { tempPath } from './functions.js'

const MAX_STICKER_SIZE = 900 * 1024

let ffmpegStatic = null
try {
  const module = await import('ffmpeg-static')
  ffmpegStatic = module.default || null
} catch {}

const isTermux = Boolean(process.env.TERMUX_VERSION) || String(process.env.PREFIX || '').includes('com.termux')

function ffmpegBinaries() {
  const binaries = [process.env.FFMPEG_PATH, isTermux ? 'ffmpeg' : ffmpegStatic, 'ffmpeg']
  return [...new Set(binaries.filter(Boolean))]
}

function runBinary(binary, args) {
  return new Promise((resolve, reject) => {
    const processFfmpeg = spawn(binary, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let stderr = ''
    processFfmpeg.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
      if (stderr.length > 6000) stderr = stderr.slice(-6000)
    })
    processFfmpeg.on('error', (error) => {
      error.binary = binary
      reject(error)
    })
    processFfmpeg.on('close', (code) => {
      if (code === 0) return resolve()
      const detail = stderr.split('\n').filter(Boolean).slice(-3).join(' ').trim()
      const error = new Error(detail || `ffmpeg terminó con código ${code}`)
      error.exitCode = code
      reject(error)
    })
  })
}

async function runFfmpeg(args) {
  let lastError = null
  for (const binary of ffmpegBinaries()) {
    try {
      await runBinary(binary, args)
      return
    } catch (error) {
      lastError = error
      if (error.exitCode !== undefined) throw error
    }
  }
  throw lastError || new Error('No encontré ffmpeg instalado')
}

export async function imageToSticker(buffer) {
  const input = tempPath(`image-${Date.now()}.img`)
  const output = tempPath(`image-${Date.now()}.webp`)
  fs.writeFileSync(input, buffer)
  const filter =
    'scale=512:512:force_original_aspect_ratio=decrease,' +
    'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000'
  try {
    for (const quality of [80, 60, 40, 25]) {
      await runFfmpeg([
        '-y',
        '-i',
        input,
        '-vf',
        filter,
        '-frames:v',
        '1',
        '-c:v',
        'libwebp',
        '-lossless',
        '0',
        '-q:v',
        String(quality),
        '-preset',
        'default',
        '-an',
        output,
      ])
      const result = fs.readFileSync(output)
      if (result.length <= MAX_STICKER_SIZE) return result
      if (quality === 25) return result
    }
  } finally {
    for (const file of [input, output]) {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file)
      } catch {}
    }
  }
  throw new Error('No se pudo convertir la imagen')
}

export async function videoToSticker(buffer, { seconds = 8, fps = 15, quality = 60 } = {}) {
  const input = tempPath(`sticker-in-${Date.now()}.mp4`)
  const output = tempPath(`sticker-out-${Date.now()}.webp`)
  fs.writeFileSync(input, buffer)
  const makeArgs = (duration, frames, videoQuality) => [
    '-y',
    '-i',
    input,
    '-t',
    String(duration),
    '-vf',
    `fps=${frames},scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
    '-loop',
    '0',
    '-an',
    '-vcodec',
    'libwebp',
    '-lossless',
    '0',
    '-q:v',
    String(videoQuality),
    '-preset',
    'default',
    '-vsync',
    '0',
    output,
  ]
  try {
    await runFfmpeg(makeArgs(seconds, fps, quality))
    let result = fs.readFileSync(output)
    if (result.length > MAX_STICKER_SIZE) {
      await runFfmpeg(makeArgs(Math.min(seconds, 6), 12, 40))
      result = fs.readFileSync(output)
    }
    return result
  } finally {
    for (const file of [input, output]) {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file)
      } catch {}
    }
  }
}

export async function audioToOpus(buffer, { seconds = 10, extension = 'ogg' } = {}) {
  const input = tempPath(`audio-in-${Date.now()}.${extension}`)
  const output = tempPath(`audio-out-${Date.now()}.ogg`)
  fs.writeFileSync(input, buffer)
  try {
    await runFfmpeg([
      '-y',
      '-i',
      input,
      '-vn',
      '-c:a',
      'libopus',
      '-b:a',
      '48k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-t',
      String(seconds),
      '-f',
      'ogg',
      output,
    ])
    return fs.readFileSync(output)
  } finally {
    for (const file of [input, output]) {
      try {
        if (fs.existsSync(file)) fs.unlinkSync(file)
      } catch {}
    }
  }
}

export function isAnimated(buffer) {
  try {
    if (buffer.subarray(0, 4).toString() !== 'RIFF' || buffer.subarray(8, 12).toString() !== 'WEBP') {
      return false
    }
    let offset = 12
    while (offset + 8 <= buffer.length) {
      const tag = buffer.subarray(offset, offset + 4).toString()
      const size = buffer.readUInt32LE(offset + 4)
      if (tag === 'ANIM') return true
      if (tag === 'VP8X') return Boolean(buffer[offset + 8] & 0x02)
      offset += 8 + size + (size % 2)
    }
    return false
  } catch {
    return false
  }
}

export function addStickerMetadata(
  sticker,
  packname = global.packname,
  author = global.author,
  emojis = ['⚡'],
  width = 512,
  height = 512
) {
  try {
    const json = Buffer.from(
      JSON.stringify({
        'sticker-pack-id': 'goku-bot',
        'sticker-pack-name': packname,
        'sticker-pack-publisher': author,
        emojis,
      }),
      'utf8'
    )
    const exifHeader = Buffer.from([
      0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
    ])
    const exif = Buffer.concat([exifHeader, json])
    exif.writeUIntLE(json.length, exif.length - json.length - 4, 4)

    const size = Buffer.alloc(4)
    size.writeUInt32LE(exif.length, 0)
    const padding = exif.length % 2 ? Buffer.from([0x00]) : Buffer.alloc(0)
    const exifChunk = Buffer.concat([Buffer.from('EXIF'), size, exif, padding])

    const hasVp8x = sticker.subarray(12, 16).toString() === 'VP8X'
    let prefix
    let rest

    if (hasVp8x) {
      const vp8xSize = sticker.readUInt32LE(16)
      const vp8xEnd = 12 + 8 + vp8xSize + (vp8xSize % 2)
      prefix = sticker.subarray(0, vp8xEnd)
      rest = sticker.subarray(vp8xEnd)
    } else {
      const vp8xPayload = Buffer.alloc(10)
      vp8xPayload.writeUIntLE(width - 1, 4, 3)
      vp8xPayload.writeUIntLE(height - 1, 7, 3)
      prefix = Buffer.concat([
        sticker.subarray(0, 12),
        Buffer.from('VP8X'),
        Buffer.from([0x0a, 0x00, 0x00, 0x00]),
        vp8xPayload,
      ])
      rest = sticker.subarray(12)
    }

    const result = Buffer.concat([prefix, exifChunk, rest])
    result.writeUInt32LE(result.length - 8, 4)
    result[12 + 8] |= 0x08
    return result
  } catch {
    return sticker
  }
}

export async function sendSticker(conn, jid, { sticker, audio, quoted } = {}) {
  if (!audio) {
    return conn.sendMessage(jid, { sticker }, quoted ? { quoted } : {})
  }

  try {
    const stickerContent = await prepareWAMessageMedia(
      { sticker, isAnimated: isAnimated(sticker) },
      { upload: conn.waUploadToServer, logger: conn.logger }
    )
    const audioContent = await prepareWAMessageMedia(
      { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true },
      { upload: conn.waUploadToServer, logger: conn.logger }
    )
    const stickerMessage = stickerContent?.stickerMessage
    if (!stickerMessage?.fileSha256 || !audioContent?.audioMessage) {
      throw new Error('No se pudo preparar el sticker con audio')
    }

    attachStickerAudio(stickerMessage.fileSha256, buildAudioMessage(audioContent.audioMessage))

    if (quoted?.key) {
      stickerMessage.contextInfo = {
        stanzaId: quoted.id,
        participant: quoted.participant || quoted.sender,
        quotedMessage: quoted.message,
      }
    }

    const messageId = generateMessageIDV2(conn.user?.id)
    await conn.relayMessage(jid, { stickerMessage }, { messageId })
    return messageId
  } catch (error) {
    console.error('⚠️ Sticker con audio no disponible, enviando sticker normal:', error?.message || error)
    return conn.sendMessage(jid, { sticker }, quoted ? { quoted } : {})
  }
}

export function extractAudioExtension(mimetype = '') {
  if (mimetype.includes('ogg')) return 'ogg'
  if (mimetype.includes('mpeg') || mimetype.includes('mp3')) return 'mp3'
  if (mimetype.includes('mp4') || mimetype.includes('aac')) return 'm4a'
  if (mimetype.includes('webm')) return 'webm'
  if (mimetype.includes('wav')) return 'wav'
  return 'ogg'
}
