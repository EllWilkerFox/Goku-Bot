import axios from 'axios'

const API_URL = 'https://api-wilker.onrender.com/api/download/ytmp3'
const API_KEY = 'wilk_dvwilker2011v'
const TIMEOUT = 90000

function obtenerEnlaceYT(texto) {
  const match = texto.match(/(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/[^\s]+/i)
  return match ? match[0] : null
}

function formatearDuracion(seg) {
  if (!seg || isNaN(seg)) return null
  const m = Math.floor(seg / 60)
  const s = seg % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default {
  name: 'audio',
  commands: ['audio', 'mp3', 'ytmp3'],
  category: 'download',
  description: 'Descarga el audio (MP3) de una canción de YouTube',

  async run({ sock, chat, m, reply, args }) {
    const texto = (args || []).join(' ').trim()

    if (!texto) {
      return reply(
        [
          '🎵 *DESCARGAR AUDIO*',
          '',
          'Uso: *.audio <enlace o ID de YouTube>*',
          'Ejemplo:',
          '┃ *.audio https://youtu.be/dQw4w9WgXcQ*',
          '┃ *.audio n0nKRNAccKc*',
        ].join('\n')
      )
    }

    const consulta = obtenerEnlaceYT(texto) || texto

    try {
      await reply('🔎 *Buscando y descargando audio...*')

      const res = await axios.get(API_URL, {
        params: { apikey: API_KEY, url: consulta },
        headers: {
          'x-api-key': API_KEY,
          'User-Agent': 'Mozilla/5.0',
        },
        timeout: TIMEOUT,
        validateStatus: () => true,
      })

      if (res.status !== 200 || !res.data?.status) {
        const msg =
          res.data?.message ||
          res.data?.error ||
          `HTTP ${res.status}`
        throw new Error(msg)
      }

      const resultado = res.data.result

      if (!resultado?.download_url) {
        throw new Error('La API no devolvió un enlace de descarga.')
      }

      const titulo = resultado.title || 'Audio de YouTube'
      const autor = resultado.uploader || null
      const duracion = formatearDuracion(resultado.duration)

      const caption = [
        '🎵 *AUDIO DESCARGADO*',
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        `┃ 🎧 Título: *${titulo}*`,
        autor ? `┃ 👤 Autor: *${autor}*` : '',
        duracion ? `┃ ⏱️ Duración: *${duracion}*` : '',
        resultado.bitrate ? `┃ 🎚️ Calidad: *${resultado.bitrate}*` : '',
        '╰━━━━━━━━━━━━━━━━━━━⬣',
        '',
        '> Goku Bot ⚡',
      ]
        .filter(Boolean)
        .join('\n')

      await sock.sendMessage(
        chat,
        {
          audio: { url: resultado.download_url },
          mimetype: 'audio/mpeg',
          fileName: resultado.fileName || `${titulo}.mp3`,
          ptt: false,
        },
        { quoted: m }
      )

      await reply(caption)
    } catch (e) {
      console.error('[audio]', e?.message || e)
      await reply(
        [
          '❌ *NO SE PUDO DESCARGAR*',
          '',
          `┃ ${e.message || 'Error desconocido.'}`,
          '',
          '> Envía el enlace o ID del video de YouTube.',
        ].join('\n')
      )
    }
  },
}