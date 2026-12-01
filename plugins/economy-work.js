import { clockString, formatNumber, pickRandom, randomInt } from '../lib/functions.js'
import { WORK_JOBS } from '../lib/economy.js'

export const config = {
  name: 'work',
  alias: ['trabajar', 'chamba', 'entrenar'],
  category: 'economy',
  desc: 'Trabaja o entrena para ganar Zeni',
  use: '.work',
  cooldown: 4,
}

export async function handler(m, { user }) {
  const now = Date.now()
  const remaining = (user.lastWork || 0) + global.economy.workCooldown - now
  if (remaining > 0) {
    return m.reply(`😮‍💨 *Estás agotado.*\n\n🛌 Descansa *${clockString(remaining)}* antes de volver a entrenar.`)
  }

  const ganancia = randomInt(global.economy.workMin, global.economy.workMax)
  const trabajo = pickRandom(WORK_JOBS)

  user.money = (user.money || 0) + ganancia
  user.lastWork = now
  global.markDatabaseModified?.()

  await m.reply(
    `🐉 *TRABAJO COMPLETADO*\n\n` +
      `📝 ${trabajo[0].toUpperCase() + trabajo.slice(1)}.\n` +
      `🪙 *Ganaste:* ${formatNumber(ganancia)} ${global.moneda}\n` +
      `💰 *Cartera:* ${formatNumber(user.money)} ${global.moneda}\n\n` +
      `「 El esfuerzo de un Saiyajin siempre da frutos 」`
  )
}
