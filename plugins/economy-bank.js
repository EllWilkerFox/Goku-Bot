import { formatNumber } from '../lib/functions.js'
import { parseAmount } from '../lib/economy.js'

export const config = {
  name: 'deposit',
  alias: ['depositar', 'guardar'],
  category: 'economy',
  desc: 'Guarda tu Zeni en el banco (más seguro contra robos)',
  use: '.deposit <cantidad|all>',
  cooldown: 3,
}

export async function handler(m, { user, args, usedPrefix, command }) {
  const retirar = ['withdraw', 'retirar', 'sacar'].includes(command)

  if (retirar) {
    const cantidad = parseAmount(args[0], user.bank || 0)
    if (!cantidad || cantidad <= 0) {
      return m.reply(`🏦 *Escribe cuánto quieres retirar.*\n\n> Ejemplo: ${usedPrefix}withdraw all`)
    }
    if (cantidad > (user.bank || 0)) {
      return m.reply(`❌ *No tienes tanto en el banco.*\n\n🏦 Banco: ${formatNumber(user.bank)} ${global.moneda}`)
    }
    user.bank -= cantidad
    user.money = (user.money || 0) + cantidad
    global.markDatabaseModified?.()
    return m.reply(
      `🏦 *RETIRO EXITOSO*\n\n` +
        `💸 *Retiraste:* ${formatNumber(cantidad)} ${global.moneda}\n` +
        `💰 *Cartera:* ${formatNumber(user.money)} ${global.moneda}\n` +
        `🏦 *Banco:* ${formatNumber(user.bank)} ${global.moneda}`
    )
  }

  const cantidad = parseAmount(args[0], user.money || 0)
  if (!cantidad || cantidad <= 0) {
    return m.reply(`🏦 *Escribe cuánto quieres depositar.*\n\n> Ejemplo: ${usedPrefix}deposit all`)
  }
  if (cantidad > (user.money || 0)) {
    return m.reply(`❌ *No tienes tanto dinero.*\n\n💰 Cartera: ${formatNumber(user.money)} ${global.moneda}`)
  }

  user.money -= cantidad
  user.bank = (user.bank || 0) + cantidad
  global.markDatabaseModified?.()

  await m.reply(
    `🏦 *DEPÓSITO EXITOSO*\n\n` +
      `💸 *Depositaste:* ${formatNumber(cantidad)} ${global.moneda}\n` +
      `💰 *Cartera:* ${formatNumber(user.money)} ${global.moneda}\n` +
      `🏦 *Banco:* ${formatNumber(user.bank)} ${global.moneda}\n\n` +
      `🛡️ Tu dinero está protegido de los ladrones.`
  )
}
