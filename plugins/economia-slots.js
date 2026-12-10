import { getUser, removeCoins, addCoins, formatZenis } from '../lib/economy.js'

const SYMBOLS = ['🍒', '🍋', '🔔', '💎', '7️⃣']

function spin() {
  return [
    SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
    SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
    SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)],
  ]
}

export default {
  name: 'slots',
  commands: ['slots', 'tragamonedas', 'slot'],
  category: 'economia',
  description: 'Apuesta Zenis en tragamonedas',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const amount = parseInt(args?.[0], 10)

    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    if (!amount || amount <= 0) {
      return reply(
        [
          '🎰 *TRAGAMONEDAS*',
          '',
          'Uso: *.slots <cantidad>*',
          'Ejemplo: *.slots 100*',
          '',
          'Premios:',
          '┃ 3 iguales → x10',
          '┃ 2 iguales → x2',
          '┃ 0 iguales → pierdes',
        ].join('\n')
      )
    }

    if (user.coins < amount) {
      return reply(`❌ No tienes *${formatZenis(amount)}* Zenis.`)
    }

    await removeCoins(sender, amount)

    const [a, b, c] = spin()
    let multiplier = 0
    if (a === b && b === c) multiplier = 10
    else if (a === b || a === c || b === c) multiplier = 2

    const result = [a, b, c].join(' │ ')
    const win = amount * multiplier

    if (win > 0) {
      await addCoins(sender, win)
      return reply(
        [
          '🎰 *TRAGAMONEDAS*',
          '',
          `┃ ${result}`,
          '',
          `┃ 💰 Ganaste: *+${formatZenis(win)} Zenis*`,
          `┃ 💎 Multiplicador: *x${multiplier}*`,
        ].join('\n')
      )
    }

    return reply(
      [
        '🎰 *TRAGAMONEDAS*',
        '',
        `┃ ${result}`,
        '',
        `┃ 💸 Perdiste: *-${formatZenis(amount)} Zenis*`,
        '',
        '> Suerte la próxima. 🐉',
      ].join('\n')
    )
  },
}
