import { jidToNumber, numberToJid } from '../lib/functions.js'
import { ensureUser } from '../lib/economy.js'

export const config = {
  name: 'ban',
  alias: ['unban', 'banear', 'desbanear'],
  category: 'owner',
  owner: true,
  desc: 'Banea o desbanea a un usuario de Goku Bot',
  use: '.ban @usuario',
  cooldown: 3,
}

export async function handler(m, { users, args, command, usedPrefix }) {
  const desbanear = command === 'unban' || command === 'desbanear'

  let targetJid = m.mentionedJid?.[0] || ''
  if (!targetJid) {
    const numero = args.find((arg) => /^\d{8,16}$/.test(arg))
    if (numero) targetJid = numberToJid(numero)
  }

  if (!targetJid) {
    return m.reply(`🚫 *¿A quién?*\n\n> Ejemplo: ${usedPrefix}${command} @Goku`)
  }

  if (global.ownerNumber.includes(jidToNumber(targetJid))) {
    return m.reply('👑 *No puedes banear a un owner.*')
  }

  const target = ensureUser(users, targetJid, jidToNumber(targetJid))
  target.banned = !desbanear
  global.markDatabaseModified?.()

  await m.reply(
    desbanear
      ? `✅ *USUARIO DESBANEADO*\n\n👤 ${target.name || `+${jidToNumber(targetJid)}`} puede volver a usar Goku Bot.`
      : `🚫 *USUARIO BANEADO*\n\n👤 ${target.name || `+${jidToNumber(targetJid)}`} ya no puede usar Goku Bot.`,
    { mentions: [targetJid] }
  )
}
