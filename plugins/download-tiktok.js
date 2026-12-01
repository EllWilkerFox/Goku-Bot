import { tiktok } from '../lib/downloader.js'
import { extractUrl, fetchBuffer } from '../lib/functions.js'

export const config = {
  name: 'tiktok',
  alias: ['tt', 'ttdl', 'tiktokdl'],
  category: 'download',
  desc: 'Descarga un video o fotos de TikTok sin marca de agua',
  use: '.tiktok <enlace>',
  cooldown: 15,
}

export async function handler(m, { conn, text, usedPrefix }) {
  const url = extractUrl(text)
  if (!url) {
    return m.reply(`🔗 *Necesito un enlace de TikTok.*\n\n> Ejemplo: ${usedPrefix}tiktok https://vm.tiktok.com/xxxxx`)
  }

  const wait = await m.reply(global.mess.wait)
  try {
    const data = await tiktok(url)
    const caption =
      `🎬 *TIKTOK*\n\n` +
      `👤 *Autor:* ${data.author || 'Desconocido'}\n` +
      `📝 ${data.title ? data.title.slice(0, 300) : 'Sin descripción'}\n\n` +
      `⚡ Goku Bot`

    for (const media of data.medias) {
      const buffer = await fetchBuffer(media.url)
      if (!buffer.length) continue
      if (media.type === 'video') {
        await conn.sendMessage(m.chat, { video: buffer, mimetype: 'video/mp4', caption }, { quoted: m })
      } else {
        await conn.sendMessage(m.chat, { image: buffer, caption }, { quoted: m })
      }
    }
  } catch (error) {
    await m.reply(`💥 *No pude descargar ese TikTok.*\n\n> ${error.message}`)
  } finally {
    if (wait?.key) conn.sendMessage(m.chat, { delete: wait.key }).catch(() => {})
  }
}
