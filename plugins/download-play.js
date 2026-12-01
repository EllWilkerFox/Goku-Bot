import { searchYouTube, youtubeAudio } from '../lib/downloader.js'
import { extractUrl, formatBytes } from '../lib/functions.js'

export const config = {
  name: 'play',
  alias: ['yta', 'audio', 'musica', 'musicaudio'],
  category: 'download',
  desc: 'Busca y descarga el audio de una canción de YouTube',
  use: '.play <nombre o enlace>',
  cooldown: 15,
}

export async function handler(m, { conn, text, usedPrefix }) {
  if (!text) {
    return m.reply(`🎵 *¿Qué canción quieres escuchar?*\n\n> Ejemplo: ${usedPrefix}play Believer`)
  }

  const wait = await m.reply(global.mess.wait)
  try {
    let videoId = ''
    let titulo = ''

    const enlace = extractUrl(text)
    if (enlace) {
      videoId = enlace
    } else {
      const resultados = await searchYouTube(text)
      if (!resultados.length) throw new Error('No encontré resultados para esa búsqueda')
      videoId = resultados[0].url
      titulo = resultados[0].title
    }

    const audio = await youtubeAudio(videoId)
    titulo = titulo || audio.title

    await m.reply(
      `🎵 *AHORA SUENA*\n\n` +
        `🎧 *Título:* ${titulo}\n` +
        `📦 *Tamaño:* ${formatBytes(audio.buffer.length)}\n\n` +
        `> Enviando audio...`
    )

    await conn.sendMessage(
      m.chat,
      {
        audio: audio.buffer,
        mimetype: 'audio/mp4',
        fileName: `${titulo.replace(/[\\/:*?"<>|]/g, '').slice(0, 60) || 'goku-bot'}.m4a`,
        ptt: false,
      },
      { quoted: m }
    )
  } catch (error) {
    await m.reply(`💥 *No pude reproducir eso.*\n\n> ${error.message}`)
  } finally {
    if (wait?.key) {
      conn.sendMessage(m.chat, { delete: wait.key }).catch(() => {})
    }
  }
}
