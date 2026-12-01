import { youtubeVideo } from '../lib/downloader.js'
import { extractUrl, formatBytes } from '../lib/functions.js'

export const config = {
  name: 'ytmp4',
  alias: ['video', 'ytv', 'mp4'],
  category: 'download',
  desc: 'Descarga un video de YouTube',
  use: '.ytmp4 <enlace>',
  cooldown: 20,
}

export async function handler(m, { conn, text, usedPrefix }) {
  const url = extractUrl(text)
  if (!url) {
    return m.reply(`🔗 *Necesito un enlace de YouTube.*\n\n> Ejemplo: ${usedPrefix}ytmp4 https://youtu.be/dQw4w9WgXcQ`)
  }

  const wait = await m.reply(global.mess.wait)
  try {
    const video = await youtubeVideo(url)

    await conn.sendMessage(
      m.chat,
      {
        video: video.buffer,
        mimetype: 'video/mp4',
        fileName: `${(video.title || 'goku-bot').replace(/[\\/:*?"<>|]/g, '').slice(0, 60)}.mp4`,
        caption:
          `🎬 *VIDEO DESCARGADO*\n\n` +
          `🎞️ *Título:* ${video.title}\n` +
          `📦 *Tamaño:* ${formatBytes(video.buffer.length)}\n\n` +
          `⚡ Goku Bot`,
      },
      { quoted: m }
    )
  } catch (error) {
    await m.reply(`💥 *No pude descargar ese video.*\n\n> ${error.message}`)
  } finally {
    if (wait?.key) conn.sendMessage(m.chat, { delete: wait.key }).catch(() => {})
  }
}
