import os from 'os'
import { clockString, formatBytes, formatNumber } from '../lib/functions.js'
import { subBotCount } from '../lib/subbot.js'

export const config = {
  name: 'info',
  alias: ['botinfo', 'infobot', 'estado'],
  category: 'main',
  desc: 'Muestra la información y estadísticas de Goku Bot',
  use: '.info',
  cooldown: 3,
}

export async function handler(m, { conn, users, chats, settings }) {
  const memoria = process.memoryUsage()
  const owners = global.owner.map(([numero]) => `+${numero}`).join(', ')

  const text =
    `╭━━━「 🐉 *GOKU BOT* 」━━━⬣\n` +
    `┃ ⚡ *Nombre:* ${global.botName}\n` +
    `┃ ⭐ *Versión:* ${global.botVersion}\n` +
    `┃ 🌀 *Prefijo:* ${settings?.prefix || global.prefixSource}\n` +
    `┃ 🔐 *Modo:* ${settings?.self ? 'Privado' : 'Público'}\n` +
    `┃ 👑 *Owners:* ${owners}\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n` +
    `╭━━━「 📊 *ESTADÍSTICAS* 」━━━⬣\n` +
    `┃ 👥 *Usuarios:* ${formatNumber(Object.keys(users).length)}\n` +
    `┃ 💬 *Chats:* ${formatNumber(Object.keys(chats).length)}\n` +
    `┃ 🤖 *Sub-bots:* ${formatNumber(subBotCount())}\n` +
    `┃ 🧩 *Plugins:* ${formatNumber(Object.keys(global.plugins || {}).length)}\n` +
    `┃ ⏱️ *Activo:* ${clockString(Date.now() - global.timestamp.start)}\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n` +
    `╭━━━「 💻 *SERVIDOR* 」━━━⬣\n` +
    `┃ 🖥️ *Sistema:* ${os.type()} ${os.arch()}\n` +
    `┃ ⚙️ *Node:* ${process.version}\n` +
    `┃ 🧠 *RAM:* ${formatBytes(memoria.rss)} / ${formatBytes(os.totalmem())}\n` +
    `┃ 🔋 *CPU:* ${os.cpus()?.length || 0} núcleos\n` +
    `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n` +
    `🐲 «Soy Goku, un Saiyajin criado en la Tierra»`

  await conn.sendMessage(m.chat, { text }, { quoted: m })
}
