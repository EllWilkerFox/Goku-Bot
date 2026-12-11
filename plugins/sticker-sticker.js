import fs from 'node:fs'
import {
  FFMPEG,
  runFfmpeg,
  tmpFile,
  rmFiles,
  extractSource,
  downloadSourceToPath,
  extDeMime,
  isVideoMime,
} from '../lib/sticker.js'

const AYUDA = [
  '🧩 *STICKER*',
  '',
  'Responde a una imagen o video con:',
  '  *.s*            → sticker (rellena a cuadrado)',
  '  *.s crop*       → sticker recortado cuadrado',
  '  *.s full*       → imagen completa centrada',
  '  *.s list*       → muestra esta ayuda',
  '',
  'También funciona enviando el medio con el comando como caption.',
].join('\n')

export default {
  name: 'sticker',
  commands: ['s', 'sticker'],
  category: 'sticker',
  description: 'Crea sticker desde imagen o video',

  async run({ sock, chat, m, reply, args }) {
    const normalizados = (args || []).map((a) => String(a).toLowerCase())
    if (
      normalizados.includes('list') ||
      normalizados.includes('help') ||
      normalizados.includes('ayuda')
    ) {
      return reply(AYUDA)
    }

    const recorte = normalizados.includes('crop') || normalizados.includes('recortar')
    const completo = normalizados.includes('full') || normalizados.includes('completo')

    const fuente = extractSource(m)
    if (!fuente) {
      return reply(AYUDA)
    }

    const archivos = []
    const temporal = (ext) => {
      const f = tmpFile(ext)
      archivos.push(f)
      return f
    }

    try {
      const esVideo = isVideoMime(fuente.mime)
      const entrada = temporal(extDeMime(fuente.mime, esVideo))
      const salida = temporal('.webp')
      // Se baja directo a disco: un video de 20 MB no pasa por RAM
      await downloadSourceToPath(fuente, entrada)
      if (!fs.statSync(entrada).size) return reply('❌ No se pudo descargar el medio.')

      const filtroRecorte =
        'crop=min(iw\\,ih):min(iw\\,ih),scale=512:512,format=rgba'
      const filtroRelleno =
        'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba'

      const filtroFinal = recorte ? filtroRecorte : filtroRelleno

      const argsFfmpeg = ['-y', '-i', entrada]
      if (esVideo) {
        argsFfmpeg.push('-t', '8', '-vf', `fps=15,${filtroFinal}`, '-loop', '0')
        argsFfmpeg.push(
          '-c:v', 'libwebp',
          '-lossless', '0',
          '-compression_level', '3',
          '-q:v', '50',
          '-an',
          salida
        )
      } else {
        argsFfmpeg.push('-frames:v', '1', '-vf', filtroFinal)
        argsFfmpeg.push(
          '-c:v', 'libwebp',
          '-lossless', '0',
          '-compression_level', '6',
          '-q:v', '60',
          '-an',
          salida
        )
      }

      await runFfmpeg(FFMPEG, argsFfmpeg)

      const sticker = fs.readFileSync(salida)
      if (!sticker.length) throw new Error('Sticker vacío.')

      await sock.sendMessage(chat, { sticker, mimetype: 'image/webp' })
    } catch (e) {
      console.error('[sticker]', e)
      await reply(`❌ No se pudo crear el sticker: ${e.message}`)
    } finally {
      rmFiles(archivos)
    }
  },
}
