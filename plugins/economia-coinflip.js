import { getUser, removeCoins, addCoins, formatZenis } from '../lib/economy.js'

export default {
  name: 'coinflip',
  commands: ['coinflip', 'cf', 'caraocruz'],
  category: 'economia',
  description: 'Apuesta Zenis a cara o cruz',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const choice = (args?.[0] || '').toLowerCase()
    const amount = parseInt(args?.[1], 10)

    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    if (!['cara', 'cruz'].includes(choice) || !amount || amount <= 0) {
      return reply(
        [
          '🪙 *CARA O CRUZ*',
          '',
          'Uso: *.cf cara|cruz <cantidad>*',
          'Ejemplo: *.cf cara 100*',
        ].join('\n')
      )
    }

    if (user.coins < amount) {
      return reply(`❌ No tienes *${formatZenis(amount)}* Zenis.`)
    }

    await removeCoins(sender, amount)

    const result = Math.random() < 0.5 ? 'cara' : 'cruz'
    const won = result === choice

    if (won) {
      await addCoins(sender, amount * 2)
      return reply(
        [
          '🪙 *CARA O CRUZ*',
          '',
          `┃ Resultado: *${result.toUpperCase()}*`,
          `┃ 💰 Ganaste: *+${formatZenis(amount)} Zenis*`,
        ].join('\n')
      )
    }

    return reply(
      [
        '🪙 *CARA O CRUZ*',
        '',
        `┃ Resultado: *${result.toUpperCase()}*`,
        `┃ 💸 Perdiste: *-${formatZenis(amount)} Zenis*`,
      ].join('\n')
    )
  },
}
