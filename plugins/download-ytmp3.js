import { youtubeAudio } from '../lib/downloader.js'
import { extractUrl, formatBytes } from '../lib/functions.js'

export const config = {
  name: 'ytmp3',
  alias: ['ytaudio', 'mp3', 'ytdl'],
  category: 'download',
  desc: 'Descarga el audio de un video de YouTube',
  use: '.ytmp3 <enlace>',
  cooldown: 15,
}

export async function handler(m, { conn, text, usedPrefix }) {
  const url = extractUrl(text)
  if (!url) {
    return m.reply(`🔗 *Necesito un enlace de YouTube.*\n\n> Ejemplo: ${usedPrefix}ytmp3 https://youtu.be/dQw4w9WgXcQ`)
  }

  const wait = await m.reply(global.mess.wait)
  try {
    const audio = await youtubeAudio(url)

    await m.reply(
      `🎧 *AUDIO DESCARGADO*\n\n` +
        `🎵 *Título:* ${audio.title}\n` +
        `📦 *Tamaño:* ${formatBytes(audio.buffer.length)}\n\n` +
        `> Enviando archivo...`
    )

    await conn.sendMessage(
      m.chat,
      {
        audio: audio.buffer,
        mimetype: 'audio/mp4',
        fileName: `${(audio.title || 'goku-bot').replace(/[\\/:*?"<>|]/g, '').slice(0, 60)}.m4a`,
        ptt: false,
      },
      { quoted: m }
    )
  } catch (error) {
    await m.reply(`💥 *No pude descargar ese audio.*\n\n> ${error.message}`)
  } finally {
    if (wait?.key) conn.sendMessage(m.chat, { delete: wait.key }).catch(() => {})
  }
}
