import { facebook } from '../lib/downloader.js'
import { extractUrl, fetchBuffer } from '../lib/functions.js'

export const config = {
  name: 'facebook',
  alias: ['fb', 'fbdl'],
  category: 'download',
  desc: 'Descarga un video de Facebook',
  use: '.facebook <enlace>',
  cooldown: 15,
}

export async function handler(m, { conn, text, usedPrefix }) {
  const url = extractUrl(text)
  if (!url) {
    return m.reply(`🔗 *Necesito un enlace de Facebook.*\n\n> Ejemplo: ${usedPrefix}facebook https://fb.watch/xxxxx`)
  }

  const wait = await m.reply(global.mess.wait)
  try {
    const videos = await facebook(url)
    if (!videos.length) throw new Error('No encontré un video descargable en ese enlace')

    for (const video of videos.slice(0, 2)) {
      const buffer = await fetchBuffer(video.url)
      if (!buffer.length) continue
      await conn.sendMessage(
        m.chat,
        { video: buffer, mimetype: 'video/mp4', caption: `🎬 *FACEBOOK*\n\n⚡ Goku Bot` },
        { quoted: m }
      )
    }
  } catch (error) {
    await m.reply(`💥 *No pude descargar ese video de Facebook.*\n\n> ${error.message}`)
  } finally {
    if (wait?.key) conn.sendMessage(m.chat, { delete: wait.key }).catch(() => {})
  }
}
