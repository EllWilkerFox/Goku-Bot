// Plugin "Convertir": pasa audio y video entre formatos con ffmpeg.
//   .tomp3   -> responde a un video o audio y lo manda como mp3
//   .toogg   -> responde a un audio y lo manda como nota de voz
// El medio se baja a disco: no pasa entero por RAM.
import fs from 'node:fs'
import { extractSource, downloadSourceToPath, tmpFile, rmFiles, isAudioMime, isVideoMime } from '../lib/sticker.js'
import { aMp3, aVoz } from '../lib/convertir.js'

const MB = 1024 * 1024

const AYUDA = [
  '🎛️ *CONVERTIR*',
  '',
  'Responde a un audio o video con:',
  '  *.tomp3*  → lo convierte a mp3',
  '  *.toogg*  → lo convierte a nota de voz',
  '',
  'Sirve para audios que WhatsApp no reproduce o para bajar el peso.',
].join('\n')

export default {
  name: 'convertir',
  commands: ['tomp3', 'toogg'],
  category: 'tools',
  descriptions: {
    tomp3: 'convierte un audio o video a mp3',
    toogg: 'convierte un audio a nota de voz',
  },

  async run({ command, m, reply, chat, sock }) {
    const fuente = extractSource(m)
    if (!fuente) return reply(AYUDA)

    const esAudio = isAudioMime(fuente.mime)
    const esVideo = isVideoMime(fuente.mime)
    if (!esAudio && !esVideo) return reply('Responde a un audio o a un video.')

    const archivos = []
    const temporal = (ext) => {
      const f = tmpFile(ext)
      archivos.push(f)
      return f
    }

    try {
      const entrada = temporal(esVideo ? '.mp4' : '.bin')
      await downloadSourceToPath(fuente, entrada)

      const tamano = fs.statSync(entrada).size
      if (!tamano) return reply('❌ No se pudo descargar el medio.')
      if (tamano > 200 * MB) return reply('❌ El archivo es muy grande (máx 200 MB).')

      if (command === 'toogg') {
        if (!esAudio) return reply('Para nota de voz responde a un audio.')
        const salida = temporal('.ogg')
        await aVoz(entrada, salida)
        try {
          await sock.sendMessage(chat, { audio: { url: salida }, mimetype: 'audio/ogg; codecs=opus', ptt: true })
        } finally {
          rmFiles(salida)
        }
        return
      }

      const salida = temporal('.mp3')
      await aMp3(entrada, salida)
      try {
        await sock.sendMessage(chat, {
          audio: { url: salida },
          mimetype: 'audio/mpeg',
          ptt: false,
          fileName: 'convertido.mp3',
        })
      } finally {
        rmFiles(salida)
      }
    } catch (e) {
      await reply(`❌ No se pudo convertir: ${e.message}`)
    } finally {
      rmFiles(archivos)
    }
  },
}
