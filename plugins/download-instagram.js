import { instagram } from '../lib/downloader.js'
import { extractUrl, fetchBuffer } from '../lib/functions.js'

export const config = {
  name: 'instagram',
  alias: ['ig', 'igdl', 'insta'],
  category: 'download',
  desc: 'Descarga fotos o videos de Instagram',
  use: '.instagram <enlace>',
  cooldown: 15,
}

export async function handler(m, { conn, text, usedPrefix }) {
  const url = extractUrl(text)
  if (!url) {
    return m.reply(`🔗 *Necesito un enlace de Instagram.*\n\n> Ejemplo: ${usedPrefix}instagram https://www.instagram.com/reel/xxxxx`)
  }

  const wait = await m.reply(global.mess.wait)
  try {
    const medias = await instagram(url)
    if (!medias.length) throw new Error('No encontré fotos ni videos en ese enlace')

    for (const media of medias) {
      const buffer = await fetchBuffer(media.url)
      if (!buffer.length) continue
      const caption = `📸 *INSTAGRAM*\n\n⚡ Goku Bot`
      if (media.type === 'video') {
        await conn.sendMessage(m.chat, { video: buffer, mimetype: 'video/mp4', caption }, { quoted: m })
      } else {
        await conn.sendMessage(m.chat, { image: buffer, caption }, { quoted: m })
      }
    }
  } catch (error) {
    await m.reply(`💥 *No pude descargar ese contenido de Instagram.*\n\n> ${error.message}`)
  } finally {
    if (wait?.key) conn.sendMessage(m.chat, { delete: wait.key }).catch(() => {})
  }
}
