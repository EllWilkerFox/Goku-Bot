import { formatNumber, jidToNumber, numberToJid } from '../lib/functions.js'
import { ensureUser, parseAmount } from '../lib/economy.js'

export const config = {
  name: 'pay',
  alias: ['transferir', 'enviar', 'pagar'],
  category: 'economy',
  desc: 'Transfiere Zeni a otro guerrero',
  use: '.pay @usuario <cantidad>',
  cooldown: 5,
}

export async function handler(m, { user, users, args }) {
  let targetJid = m.mentionedJid?.[0] || ''
  if (!targetJid) {
    const numero = args.find((arg) => /^\d{8,16}$/.test(arg))
    if (numero) targetJid = numberToJid(numero)
  }

  if (!targetJid) {
    return m.reply(`🪙 *¿A quién le quieres dar Zeni?*\n\n> Ejemplo: .pay @Goku 500`)
  }

  if (jidToNumber(targetJid) === jidToNumber(m.sender)) {
    return m.reply('🤨 *No puedes transferirte dinero a ti mismo.*')
  }

  const cantidad = parseAmount(args[args.length - 1], user.money || 0)
  if (!cantidad || cantidad <= 0) {
    return m.reply(`🪙 *Escribe una cantidad válida.*\n\n> Ejemplo: .pay @Goku 500`)
  }
  if (cantidad > (user.money || 0)) {
    return m.reply(`❌ *No tienes suficiente Zeni.*\n\n💰 Cartera: ${formatNumber(user.money)} ${global.moneda}`)
  }

  const target = ensureUser(users, targetJid, m.mentionedJid?.length ? '' : jidToNumber(targetJid))
  user.money -= cantidad
  target.money = (target.money || 0) + cantidad
  global.markDatabaseModified?.()

  await m.reply(
    `🪙 *TRANSFERENCIA SAIYAJIN*\n\n` +
      `📤 *Enviaste:* ${formatNumber(cantidad)} ${global.moneda}\n` +
      `👤 *Para:* ${target.name || `+${jidToNumber(targetJid)}`}\n` +
      `💰 *Tu cartera:* ${formatNumber(user.money)} ${global.moneda}`,
    { mentions: [targetJid] }
  )
}
