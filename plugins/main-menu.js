import { countCollected } from '../lib/gacha.js'
import { clockString, formatNumber } from '../lib/functions.js'

export const config = {
  name: 'menu',
  alias: ['help', 'ayuda', 'comandos', 'goku'],
  category: 'main',
  desc: 'Muestra todos los poderes de Goku Bot',
  use: '.menu',
  cooldown: 3,
}

const CATEGORIES = [
  ['main', '🐉 PRINCIPAL'],
  ['economy', '🪙 ECONOMÍA'],
  ['gacha', '🎴 GACHA'],
  ['download', '📥 DESCARGAS'],
  ['sticker', '🎨 STICKERS'],
  ['system', '⚙️ SISTEMA'],
  ['subbot', '🤖 SUB-BOTS'],
  ['owner', '👑 OWNER'],
]

export async function handler(m, { conn, usedPrefix, isOwner, user, settings }) {
  const grouped = {}
  for (const plugin of Object.values(global.plugins || {})) {
    const pluginConfig = plugin?.config
    if (!pluginConfig?.name || pluginConfig.hidden) continue
    grouped[pluginConfig.category || 'main'] ||= []
    grouped[pluginConfig.category || 'main'].push(pluginConfig.name)
  }

  const cards = countCollected(user.gacha || [])
  const modo = settings?.self ? 'Privado 🔒' : 'Público 🌐'

  let text = ''
  text += `╭━━━「 ⚡ *GOKU BOT* ⚡ 」━━━⬣\n`
  text += `┃ 🐉 *Bot:* ${global.botName}\n`
  text += `┃ 🌀 *Prefijo:* ${usedPrefix}\n`
  text += `┃ ⭐ *Versión:* ${global.botVersion}\n`
  text += `┃ 👤 *Usuario:* ${user.name || m.pushName || 'Saiyajin'}\n`
  text += `┃ 🪙 *${global.moneda}:* ${formatNumber(user.money)}\n`
  text += `┃ 🏦 *Banco:* ${formatNumber(user.bank)}\n`
  text += `┃ 📈 *Nivel:* ${user.level}\n`
  text += `┃ 🎴 *Cartas:* ${cards.total}\n`
  text += `┃ 🔐 *Modo:* ${modo}\n`
  text += `┃ ⏱️ *Activo:* ${clockString(Date.now() - global.timestamp.start)}\n`
  text += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n`
  text += `「 *¡Ka... me... ha... me... HA!* 」\n\n`

  for (const [category, title] of CATEGORIES) {
    const commands = (grouped[category] || []).sort()
    if (!commands.length) continue
    if (category === 'owner' && !isOwner) continue
    text += `╭━━━「 ${title} 」━━━⬣\n`
    for (const command of commands) text += `┃ ◦ ${usedPrefix}${command}\n`
    text += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n`
  }

  text += `⚡ *Goku Bot* ${global.botVersion} • Temática Dragon Ball\n`
  text += `🐲 «Protege a tus amigos y entrena sin límites»`

  await conn.sendMessage(m.chat, { text }, { quoted: m })
}
