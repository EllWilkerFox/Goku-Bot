import { listSubBots } from '../lib/subbot.js'

export const config = {
  name: 'subbots',
  alias: ['subbotlist', 'listabots', 'bots'],
  category: 'subbot',
  owner: true,
  desc: 'Muestra los sub-bots conectados',
  use: '.subbots',
  cooldown: 10,
}

export async function handler(m) {
  const bots = listSubBots()

  if (!bots.length) {
    return m.reply('🤖 *No hay sub-bots conectados.*\n\n> Crea uno con *.jadibot <número>*')
  }

  let text = `╭━━━「 🤖 *SUB-BOTS ACTIVOS* 」━━━⬣\n`
  text += `┃ 📊 *Total:* ${bots.length}\n`
  text += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n`
  bots.forEach((bot, index) => {
    text += `${index + 1}. 🤖 *+${bot.number}*\n`
    text += `   ┃ 📛 ${bot.name || 'Sin nombre'}\n`
    text += `   ┃ 🟢 ${bot.connected ? 'Conectado' : 'Desconectado'}\n`
  })
  text += `\n🐉 «Un Saiyajin más en el equipo»`

  await m.reply(text)
}
