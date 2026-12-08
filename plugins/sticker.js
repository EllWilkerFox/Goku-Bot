import fs from 'node:fs'
import {
  FFMPEG,
  runFfmpeg,
  tmpFile,
  rmFiles,
  extractSource,
  downloadSource,
  isVideoMime,
} from '../lib/sticker.js'

const USAGE = [
  '🧩 *STICKER*',
  '',
  'Responde a una imagen o video con:',
  '  *.s*            -> sticker (rellena a cuadrado)',
  '  *.s crop*       -> sticker recortado cuadrado',
  '  *.s full*       -> imagen completa centrada',
  '  *.s list*       -> muestra esta ayuda',
  '',
  'Tambien funciona enviando el medio con el comando como caption.',
].join('\n')

export default {
  name: 'sticker',
  commands: ['s', 'sticker'],
  category: 'sticker',
  description: 'Crea sticker desde imagen o video',

  async run({ sock, chat, m, reply, args }) {
    const normalized = (args || []).map((a) => String(a).toLowerCase())
    if (normalized.includes('list') || normalized.includes('help') || normalized.includes('ayuda')) {
      return reply(USAGE)
    }
    const crop = normalized.includes('crop') || normalized.includes('recortar')
    const full = normalized.includes('full') || normalized.includes('completo')

    const source = extractSource(m)
    if (!source) {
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

      const isVideo = isVideoMime(source.mime)
      const input = tmp(isVideo ? '.mp4' : '.img')
      const output = tmp('.webp')
      fs.writeFileSync(input, buf)

      const filter = crop
        ? 'crop=min(iw\\,ih):min(iw\\,ih),scale=512:512,format=rgba'
        : 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba'

      // `full` fuerza el modo pad (ya es el default); crop tiene prioridad.
      const finalFilter = crop ? filter : (full ? filter : filter)

      const ffmpegArgs = ['-y', '-i', input]
      if (isVideo) {
        ffmpegArgs.push('-t', '8', '-vf', `fps=15,${finalFilter}`, '-loop', '0')
        ffmpegArgs.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '3', '-q:v', '50', '-an', output)
      } else {
        ffmpegArgs.push('-frames:v', '1', '-vf', finalFilter)
        ffmpegArgs.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', '60', '-an', output)
      }

      await runFfmpeg(FFMPEG, ffmpegArgs)
      const sticker = fs.readFileSync(output)
      if (!sticker.length) throw new Error('sticker vacio')
      await sock.sendMessage(chat, { sticker, mimetype: 'image/webp' })
    } catch (e) {
      console.error('[sticker]', e)
      await reply(`❌ No se pudo crear el sticker: ${e.message}`)
    } finally {
      rmFiles(files)
    }
  },
}