import { getUser, addCoins, formatZenis } from '../lib/economy.js'

const games = new Map()

const WORDS = [
  'goku', 'vegeta', 'shenron', 'kamehameha', 'nimbus',
  'freezer', 'cell', 'majinboo', 'bulma', 'krilin',
  'gohan', 'trunks', 'piccolo', 'dragon', 'esfera',
]

const REWARD = 150
const MAX_FAILS = 6

function render(word, guessed, fails) {
  const display = word.split('').map((c) => (guessed.includes(c) ? c : '_')).join(' ')
  return [
    `┃ Palabra: *${display}*`,
    `┃ Fallos: *${fails}/${MAX_FAILS}*`,
    `┃ Letras: *${guessed.join(' ') || '—'}*`,
  ].join('\n')
}

export default {
  name: 'hangman',
  commands: ['hangman', 'ahorcado'],
  category: 'diversion',
  description: 'Juego del ahorcado',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const action = (args?.[0] || '').toLowerCase()

    if (action === 'stop' || action === 'cancelar') {
      games.delete(sender)
      return reply('🛑 Partida cancelada.')
    }

    const game = games.get(sender)

    if (game && /^[a-zñ]$/.test(action)) {
      if (game.guessed.includes(action)) {
        return reply(`⚠️ Ya probaste la letra *${action}*.`)
      }

      game.guessed.push(action)

      if (!game.word.includes(action)) {
        game.fails += 1
        if (game.fails >= MAX_FAILS) {
          games.delete(sender)
          return reply(
            [
              '💀 *¡AHORCADO!*',
              '',
              `┃ La palabra era: *${game.word}*`,
              '',
              '> Intenta de nuevo con *.hangman*',
            ].join('\n')
          )
        }
      }

      const won = game.word.split('').every((c) => game.guessed.includes(c))
      if (won) {
        games.delete(sender)
        await addCoins(sender, REWARD)
        return reply(
          [
            '🎉 *¡GANASTE!*',
            '',
            `┃ Palabra: *${game.word}*`,
            `┃ 💰 Recompensa: *+${formatZenis(REWARD)} Zenis*`,
          ].join('\n')
        )
      }

      return reply(
        [
          '🔤 *AHORCADO*',
          '',
          render(game.word, game.guessed, game.fails),
          '',
          '> Adivina con *.hangman <letra>*',
        ].join('\n')
      )
    }

    const word = WORDS[Math.floor(Math.random() * WORDS.length)]
    games.set(sender, { word, guessed: [], fails: 0 })

    return reply(
      [
        '🔤 *AHORCADO — NUEVA PARTIDA*',
        '',
        render(word, [], 0),
        '',
        '> Adivina con *.hangman <letra>*',
        `> Recompensa: *${formatZenis(REWARD)} Zenis*`,
      ].join('\n')
    )
  },
}
