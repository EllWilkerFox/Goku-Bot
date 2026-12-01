import { formatNumber } from '../lib/functions.js'
import { countCollected } from '../lib/gacha.js'

export const config = {
  name: 'balance',
  alias: ['wallet', 'coins', 'dinero', 'cartera', 'zeni'],
  category: 'economy',
  desc: 'Muestra tu dinero, banco y progreso',
  use: '.balance',
  cooldown: 3,
}

export async function handler(m, { user, isPrems }) {
  const cards = countCollected(user.gacha || [])
  const nextLevel = global.economy.levelBase * (user.level || 1)

  await m.reply(
    `╭━━━「 🪙 *CARTERA SAIYAJIN* 」━━━⬣\n` +
      `┃ 👤 *Nombre:* ${user.name || m.pushName || 'Saiyajin'}\n` +
      `┃ 💰 *Cartera:* ${formatNumber(user.money)} ${global.moneda}\n` +
      `┃ 🏦 *Banco:* ${formatNumber(user.bank)} ${global.moneda}\n` +
      `┃ 💎 *Total:* ${formatNumber((user.money || 0) + (user.bank || 0))} ${global.moneda}\n` +
      `┃ 📈 *Nivel:* ${user.level} (${user.exp}/${nextLevel} XP)\n` +
      `┃ 🎴 *Cartas:* ${cards.total}\n` +
      `┃ ⭐ *Premium:* ${isPrems ? 'Sí' : 'No'}\n` +
      `┃ 🔥 *Comandos usados:* ${formatNumber(user.commands)}\n` +
      `╰━━━━━━━━━━━━━━━━━━━━━━━⬣`
  )
}
