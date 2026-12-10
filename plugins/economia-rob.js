import { getUser, removeCoins, addCoins, updateUser, formatZenis } from '../lib/economy.js'

const COOLDOWN = 30 * 60 * 1000
const MIN_ROB = 50
const SUCCESS_RATE = 0.4

export default {
  name: 'rob',
  commands: ['rob', 'robar'],
  category: 'economia',
  description: 'Intenta robar Zenis a otro usuario',

  async run({ m, reply }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const target = m.mentionedJid?.[0]

    if (!target || target === sender) {
      return reply(
        [
          '🥷 *ROBAR ZENIS*',
          '',
          'Uso: *.rob @usuario*',
          'Ejemplo: *.rob @wilker*',
        ].join('\n')
      )
    }

    const robber = await getUser(sender)
    if (!robber) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const now = Date.now()
    if (now - (robber.lastRob || 0) < COOLDOWN) {
      const min = Math.ceil((COOLDOWN - (now - robber.lastRob)) / 60000)
      return reply(`⏳ Debes esperar *${min}m* para volver a robar.`)
    }

    const victim = await getUser(target)
    if (!victim) return reply('❌ Ese usuario no tiene cuenta.')

    if (victim.coins < MIN_ROB) {
      return reply(`❌ *${victim.name}* no tiene Zenis suficientes para robar.`)
    }

    await updateUser(sender, { lastRob: now })

    const success = Math.random() < SUCCESS_RATE

    if (success) {
      const percent = Math.floor(Math.random() * 21) + 10
      const amount = Math.max(MIN_ROB, Math.floor(victim.coins * (percent / 100)))
      await removeCoins(target, amount)
      await addCoins(sender, amount)
      await updateUser(sender, { totalRobbed: (robber.totalRobbed || 0) + 1 })

      return reply(
        [
          '🥷 *¡ROBO EXITOSO!*',
          '',
          `┃ 🎯 Objetivo: *${victim.name}*`,
          `┃ 💰 Robaste: *${formatZenis(amount)} Zenis*`,
          '',
          '> Escapaste antes de que se diera cuenta. ⚡',
        ].join('\n')
      )
    }

    const fine = Math.min(robber.coins, Math.floor(robber.coins * 0.1))
    if (fine > 0) await removeCoins(sender, fine)

    return reply(
      [
        '🚨 *¡ROBO FALLIDO!*',
        '',
        `┃ 🎯 Objetivo: *${victim.name}*`,
        `┃ 💸 Multa: *-${formatZenis(fine)} Zenis*`,
        '',
        '> Te atraparon. 💀',
      ].join('\n')
    )
  },
}
