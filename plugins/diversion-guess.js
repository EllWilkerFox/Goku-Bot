import { getUser, addCoins, formatZenis } from '../lib/economy.js'

const games = new Map()

const MAX_TRIES = 7
const REWARD = 200

export default {
  name: 'guess',
  commands: ['guess', 'adivina'],
  category: 'diversion',
  description: 'Adivina el número del 1 al 100',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const action = (args?.[0] || '').toLowerCase()

    if (action === 'stop') {
      games.delete(sender)
      return reply('🛑 Partida cancelada.')
    }

    const game = games.get(sender)

    if (game) {
      const num = parseInt(action, 10)
      if (!num || num < 1 || num > 100) {
        return reply('❌ Escribe un número del *1 al 100*.')
      }

      game.tries += 1

      if (num === game.number) {
        games.delete(sender)
        const reward = Math.max(50, REWARD - (game.tries - 1) * 25)
        await addCoins(sender, reward)
        return reply(
          [
            '🎉 *¡ADIVINASTE!*',
            '',
            `┃ Número: *${game.number}*`,
            `┃ Intentos: *${game.tries}/${MAX_TRIES}*`,
            `┃ 💰 Ganaste: *+${formatZenis(reward)} Zenis*`,
          ].join('\n')
        )
      }

      if (game.tries >= MAX_TRIES) {
        games.delete(sender)
        return reply(
          [
            '💀 *¡SIN INTENTOS!*',
            '',
            `┃ El número era: *${game.number}*`,
          ].join('\n')
        )
      }

      const hint = num < game.number ? '🔼 Más alto' : '🔽 Más bajo'
      return reply(
        [
          '🎯 *ADIVINA EL NÚMERO*',
          '',
          `┃ Tu número: *${num}*`,
          `┃ ${hint}`,
          `┃ Intentos: *${game.tries}/${MAX_TRIES}*`,
        ].join('\n')
      )
    }

    const number = Math.floor(Math.random() * 100) + 1
    games.set(sender, { number, tries: 0 })

    return reply(
      [
        '🎯 *ADIVINA EL NÚMERO*',
        '',
        '┃ He pensado un número del *1 al 100*.',
        `┃ Tienes *${MAX_TRIES} intentos*.`,
        '',
        `┃ 💰 Recompensa: hasta *${formatZenis(REWARD)} Zenis*`,
        '> Escribe *.guess <número>*',
      ].join('\n')
    )
  },
}
