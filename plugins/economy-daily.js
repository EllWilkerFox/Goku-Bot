import { clockString, formatNumber, randomInt } from '../lib/functions.js'

export const config = {
  name: 'daily',
  alias: ['diario', 'reclamar', 'entreno'],
  category: 'economy',
  desc: 'Reclama tu recompensa diaria de Zeni',
  use: '.daily',
  cooldown: 5,
}

export async function handler(m, { user }) {
  const now = Date.now()
  const remaining = (user.lastDaily || 0) + global.economy.dailyCooldown - now
  if (remaining > 0) {
    return m.reply(
      `⏳ *Ya entrenaste hoy.*\n\n🐉 Vuelve en *${clockString(remaining)}* para reclamar otra ración de Zeni.`
    )
  }

  const base = global.economy.dailyAmount
  const bonus = randomInt(0, global.economy.dailyBonus)
  const total = base + bonus

  user.money = (user.money || 0) + total
  user.lastDaily = now
  global.markDatabaseModified?.()

  await m.reply(
    `🍱 *RACIÓN DIARIA DE ENTRENAMIENTO*\n\n` +
      `💪 Goku te prestó su comida favorita.\n` +
      `🪙 *Ganaste:* ${formatNumber(total)} ${global.moneda}\n` +
      `🎁 *Bono:* ${formatNumber(bonus)}\n` +
      `💰 *Total:* ${formatNumber(user.money)} ${global.moneda}\n\n` +
      `「 Vuelve mañana para seguir entrenando 」`
  )
}
