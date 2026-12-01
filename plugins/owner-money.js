import { formatNumber, jidToNumber, numberToJid } from '../lib/functions.js'
import { ensureUser, parseAmount } from '../lib/economy.js'

export const config = {
  name: 'addmoney',
  alias: ['darmoney', 'delmoney', 'quitardinero'],
  category: 'owner',
  owner: true,
  desc: 'Agrega o quita Zeni a un usuario (solo owners)',
  use: '.addmoney @usuario <cantidad>',
  cooldown: 3,
}

export async function handler(m, { users, args, command, usedPrefix }) {
  const quitar = ['delmoney', 'quitardinero'].includes(command)

  let targetJid = m.mentionedJid?.[0] || ''
  if (!targetJid) {
    const numero = args.find((arg) => /^\d{8,16}$/.test(arg))
    if (numero) targetJid = numberToJid(numero)
  }

  if (!targetJid) {
    return m.reply(`🪙 *¿A quién?*\n\n> Ejemplo: ${usedPrefix}${command} @Goku 1000`)
  }

  const cantidad = parseAmount(args[args.length - 1], 0)
  if (!cantidad || cantidad <= 0) {
    return m.reply(`🪙 *Escribe una cantidad válida.*\n\n> Ejemplo: ${usedPrefix}${command} @Goku 1000`)
  }

  const target = ensureUser(users, targetJid, jidToNumber(targetJid))

  if (quitar) {
    const quitado = Math.min(cantidad, target.money || 0)
    target.money = Math.max(0, (target.money || 0) - quitado)
    global.markDatabaseModified?.()
    return m.reply(
      `🪙 *ZENI RETIRADO*\n\n` +
        `👤 *Usuario:* ${target.name || `+${jidToNumber(targetJid)}`}\n` +
        `💸 *Quitado:* ${formatNumber(quitado)} ${global.moneda}\n` +
        `💰 *Cartera:* ${formatNumber(target.money)} ${global.moneda}`,
      { mentions: [targetJid] }
    )
  }

  target.money = (target.money || 0) + cantidad
  global.markDatabaseModified?.()

  await m.reply(
    `🪙 *ZENI ENTREGADO*\n\n` +
      `👤 *Usuario:* ${target.name || `+${jidToNumber(targetJid)}`}\n` +
      `🎁 *Agregado:* ${formatNumber(cantidad)} ${global.moneda}\n` +
      `💰 *Cartera:* ${formatNumber(target.money)} ${global.moneda}`,
    { mentions: [targetJid] }
  )
}
