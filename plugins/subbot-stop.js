import { stopSubBot } from '../lib/subbot.js'

export const config = {
  name: 'stopbot',
  alias: ['delsubbot', 'stopjadibot', 'eliminarbot'],
  category: 'subbot',
  owner: true,
  desc: 'Desconecta y elimina un sub-bot',
  use: '.stopbot <número>',
  cooldown: 10,
}

export async function handler(m, { text, usedPrefix }) {
  const numero = String(text || '').replace(/\D/g, '')
  if (!numero) {
    return m.reply(`🤖 *Escribe el número del sub-bot a eliminar.*\n\n> Ejemplo: ${usedPrefix}stopbot 584125877491`)
  }

  const ok = await stopSubBot(numero)
  if (!ok) {
    return m.reply(`❌ *No encontré un sub-bot conectado con el número +${numero}.*`)
  }

  await m.reply(`✅ *Sub-bot +${numero} desconectado y eliminado.*`)
}
