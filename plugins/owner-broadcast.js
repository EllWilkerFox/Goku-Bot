import { sleep } from '../lib/functions.js'

export const config = {
  name: 'broadcast',
  alias: ['bc', 'difundir', 'anuncio'],
  category: 'owner',
  owner: true,
  desc: 'Envía un mensaje a todos los chats conocidos',
  use: '.broadcast <mensaje>',
  cooldown: 120,
}

export async function handler(m, { conn, chats, text, usedPrefix }) {
  if (!text) {
    return m.reply(`📢 *Escribe el mensaje a difundir.*\n\n> Ejemplo: ${usedPrefix}broadcast ¡Nuevo evento de Goku Bot!`)
  }

  const chatsDestino = Object.keys(chats).filter(
    (jid) => !jid.includes('@broadcast') && !jid.includes('@newsletter') && jid !== m.chat
  )

  if (!chatsDestino.length) {
    return m.reply('📢 *Todavía no hay chats guardados para difundir.*')
  }

  const aviso = await m.reply(`📢 *Difundiendo a ${chatsDestino.length} chats...*`)
  let enviados = 0
  let fallidos = 0

  for (const jid of chatsDestino) {
    try {
      await conn.sendMessage(jid, {
        text: `📢 *ANUNCIO DE ${global.botName}*\n\n${text}`,
      })
      enviados++
    } catch {
      fallidos++
    }
    await sleep(1200)
  }

  await m.reply(
    `📢 *DIFUSIÓN TERMINADA*\n\n` +
      `✅ *Enviados:* ${enviados}\n` +
      `❌ *Fallidos:* ${fallidos}`,
    { edit: aviso?.key }
  )
}
