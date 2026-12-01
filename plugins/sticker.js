import {
  addStickerMetadata,
  audioToOpus,
  imageToSticker,
  sendSticker,
  videoToSticker,
} from '../lib/sticker.js'

export const config = {
  name: 'sticker',
  alias: ['s', 'stiker', 'figu', 'stickerwm', 'swm', 'stickeraudio', 'sa'],
  category: 'sticker',
  desc: 'Convierte imágenes o videos en stickers (con audio si usas .sa)',
  use: '.sticker (responde a una imagen o video)',
  cooldown: 5,
}

const SOUND_COMMANDS = ['stickeraudio', 'sa']
const WM_COMMANDS = ['stickerwm', 'swm']

export async function handler(m, { conn, command, args, usedPrefix }) {
  const source = m.quoted?.isMedia ? m.quoted : m.isMedia ? m : null
  if (!source) {
    return m.reply(`🎨 *Responde a una imagen, video o sticker con ${usedPrefix}${command}*`)
  }

  const tipo = source.mtype
  if (!['imageMessage', 'videoMessage', 'stickerMessage', 'ptvMessage'].includes(tipo)) {
    return m.reply('🎨 *Ese archivo no se puede convertir en sticker.*')
  }

  const sound = SOUND_COMMANDS.includes(command) || /\b(audio|sonido|conaudio)\b/i.test(args.join(' '))
  const conMarca = WM_COMMANDS.includes(command)

  if (sound && tipo === 'imageMessage') {
    return m.reply('🎧 *Para un sticker con audio responde a un video corto que tenga sonido.*')
  }

  const aviso = await m.reply(global.mess.wait)

  try {
    const buffer = await source.download()
    if (!buffer?.length) throw new Error('No pude descargar el archivo')

    let sticker
    let audio = null

    if (tipo === 'videoMessage' || tipo === 'ptvMessage') {
      sticker = await videoToSticker(buffer, { seconds: sound ? 10 : 8 })
      if (sound) audio = await audioToOpus(buffer, { seconds: 10, extension: 'mp4' })
    } else if (tipo === 'imageMessage') {
      sticker = await imageToSticker(buffer)
    } else {
      sticker = buffer
    }

    if (sticker.length > 1024 * 1024) throw new Error('El sticker supera el límite de 1 MB')

    if (conMarca) {
      const texto = args.join(' ').replace(/\|/g, ' ').trim()
      sticker = addStickerMetadata(sticker, texto || global.packname, global.author)
    }

    await sendSticker(conn, m.chat, { sticker, audio, quoted: m })
  } catch (error) {
    await m.reply(`💥 *No pude crear el sticker.*\n\n> ${error.message}`)
  } finally {
    if (aviso?.key) conn.sendMessage(m.chat, { delete: aviso.key }).catch(() => {})
  }
}
