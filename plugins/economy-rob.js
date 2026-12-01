import { clockString, formatNumber, jidToNumber, numberToJid, randomInt } from '../lib/functions.js'
import { ensureUser } from '../lib/economy.js'

export const config = {
  name: 'rob',
  alias: ['robar', 'atracar', 'asaltar'],
  category: 'economy',
  desc: 'Intenta robarle Zeni a otro guerrero',
  use: '.rob @usuario',
  cooldown: 6,
}

export async function handler(m, { user, users, args }) {
  let targetJid = m.mentionedJid?.[0] || ''
  if (!targetJid) {
    const numero = args.find((arg) => /^\d{8,16}$/.test(arg))
    if (numero) targetJid = numberToJid(numero)
  }

  if (!targetJid) {
    return m.reply(`🥷 *¿A quién quieres robar?*\n\n> Ejemplo: .rob @Vegeta`)
  }
  if (jidToNumber(targetJid) === jidToNumber(m.sender)) {
    return m.reply('🤨 *No puedes robarte a ti mismo.*')
  }
  if (global.ownerNumber.includes(jidToNumber(targetJid))) {
    return m.reply('⚡ *¿Robarle a un dios? Ni Freezer se atrevió.*')
  }

  const now = Date.now()
  const remaining = (user.lastRob || 0) + global.economy.robCooldown - now
  if (remaining > 0) {
    return m.reply(`🥷 *Te escondiste demasiado.*\n\n⏳ Espera *${clockString(remaining)}* para volver a robar.`)
  }

  const target = ensureUser(users, targetJid, jidToNumber(targetJid))
  if ((target.money || 0) < 100) {
    return m.reply(`😂 *${target.name || 'Ese guerrero'}* no tiene nada en la cartera. Prueba con otro.`)
  }

  user.lastRob = now
  const exito = Math.random() < global.economy.robSuccess

  if (exito) {
    const cantidad = randomInt(Math.ceil(target.money * 0.1), Math.ceil(target.money * 0.3))
    const robado = Math.min(cantidad, target.money)
    target.money -= robado
    user.money = (user.money || 0) + robado
    global.markDatabaseModified?.()
    return m.reply(
      `🥷 *¡ATRACO EXITOSO!*\n\n` +
        `👤 *Víctima:* ${target.name || `+${jidToNumber(targetJid)}`}\n` +
        `🪙 *Robaste:* ${formatNumber(robado)} ${global.moneda}\n` +
        `💰 *Tu cartera:* ${formatNumber(user.money)} ${global.moneda}\n\n` +
        `「 Ni el equipo Ginyu lo vio venir 」`,
      { mentions: [targetJid] }
    )
  }

  const multa = Math.min(global.economy.robPenalty, user.money || 0)
  user.money = Math.max(0, (user.money || 0) - multa)
  global.markDatabaseModified?.()

  await m.reply(
    `🚨 *TE ATRAPARON*\n\n` +
      `👤 *${target.name || 'El guerrero'}* te descubrió.\n` +
      `💸 *Multa:* ${formatNumber(multa)} ${global.moneda}\n` +
      `💰 *Tu cartera:* ${formatNumber(user.money)} ${global.moneda}\n\n` +
      `「 La policía de Ciudad Satán no perdona 」`,
    { mentions: [targetJid] }
  )
}
