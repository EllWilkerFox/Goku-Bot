import axios from 'axios'

const API_URL = 'https://api-wilker.onrender.com/api/download/ytmp3'
const API_KEY = 'wilk_wilker2011v'
const TIMEOUT = 60000

function obtenerEnlaceYT(texto) {
  const match = texto.match(/(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/[^\s]+/i)
  return match ? match[0] : null
}

export default {
  name: 'audio',
  commands: ['audio', 'mp3a', 'ytmp3a'],
  category: 'download',
  description: 'Descarga el audio (MP3) de una canción de YouTube',

  async run({ sock, chat, m, reply, args }) {
    const texto = (args || []).join(' ').trim()

    if (!texto) {
      return reply(
        [
          '🎵 *DESCARGAR AUDIO*',
          '',
          'Uso: *.audio <nombre o enlace>*',
          'Ejemplo:',
          '┃ *.audio Bad Bunny Monaco*',
          '┃ *.audio https://youtu.be/xxxxxxx*',
        ].join('\n')
      )
    }

    const enlace = obtenerEnlaceYT(texto)
    const consulta = enlace || texto

    try {
      await reply('🔎 *Buscando la canción...*')

      let datos = null
      let ultimoError = null

      for (const param of ['url', 'q', 'query']) {
        try {
          const res = await axios.get(API_URL, {
            params: { apikey: API_KEY, [param]: consulta },
            timeout: TIMEOUT,
            headers: { 'User-Agent': 'Mozilla/5.0' },
          })
          if (res?.data) {
            datos = res.data
            break
          }
        } catch (e) {
          ultimoError = e?.response?.data || e?.message
        }
      }

      if (!datos) {
        throw new Error(
          typeof ultimoError === 'string'
            ? ultimoError
            : 'La API no respondió correctamente.'
        )
      }

      const resultado = datos.result || datos.data || datos

      const enlaceAudio =
        resultado.download?.url ||
        resultado.downloadUrl ||
        resultado.url ||
        resultado.mp3 ||
        resultado.audio

      const titulo =
        resultado.title ||
        resultado.titulo ||
        resultado.name ||
        'Audio de YouTube'

      if (!enlaceAudio) {
        throw new Error('La API no devolvió un enlace de audio válido.')
      }

      const caption = [
        '🎵 *AUDIO DESCARGADO*',
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        `┃ 🎧 Título: *${titulo}*`,
        resultado.author || resultado.artista || resultado.channel
          ? `┃ 👤 Autor: *${resultado.author || resultado.channel}*`
          : '',
        resultado.duration || resultado.duracion
          ? `┃ ⏱️ Duración: *${resultado.duration || resultado.duracion}*`
          : '',
        '╰━━━━━━━━━━━━━━━━━━━⬣',
      ].filter(Boolean).join('\n')

      await sock.sendMessage(
        chat,
        {
          audio: { url: enlaceAudio },
          mimetype: 'audio/mpeg',
          fileName: `${titulo.replace(/[^\w\s.-]/g, '')}.mp3`,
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
          '> Verifica el nombre o usa un enlace directo de YouTube.',
        ].join('\n')
      )
    }
  },
}