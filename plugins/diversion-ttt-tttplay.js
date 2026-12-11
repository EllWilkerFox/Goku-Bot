import { getUser, removeCoins, addCoins, formatZenis } from '../lib/economy.js'

const games = new Map()

const WINS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

function boardText(b) {
  const s = b.map((c) => c || '⬜')
  return [
    `${s[0]} ${s[1]} ${s[2]}`,
    `${s[3]} ${s[4]} ${s[5]}`,
    `${s[6]} ${s[7]} ${s[8]}`,
  ].join('\n')
}

function checkWin(b, sym) {
  return WINS.some((w) => w.every((i) => b[i] === sym))
}

function aiMove(b) {
  const empty = b.map((c, i) => (c ? null : i)).filter((i) => i !== null)
  for (const i of empty) {
    const copy = [...b]
    copy[i] = '⭕'
    if (checkWin(copy, '⭕')) return i
  }
  for (const i of empty) {
    const copy = [...b]
    copy[i] = '❌'
    if (checkWin(copy, '❌')) return i
  }
  if (empty.includes(4)) return 4
  return empty[Math.floor(Math.random() * empty.length)]
}

export default {
  name: 'ttt',
  commands: ['ttt', 'tictactoe', 'tresenraya', 'tttplay', 'tttp'],
  category: 'diversion',
  description: 'Tres en raya contra la IA',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const sub = (args?.[0] || '').toLowerCase()

    if (sub === 'play') {
      const pos = parseInt(args?.[1], 10)
      const game = games.get(sender)

      if (!game) return reply('⚠️ Inicia una partida con *.ttt*')

      if (!pos || pos < 1 || pos > 9) {
        return reply('❌ Elige una casilla del *1 al 9*.')
      }

      const idx = pos - 1
      if (game.board[idx]) return reply('❌ Esa casilla ya está ocupada.')

      game.board[idx] = '❌'

      if (checkWin(game.board, '❌')) {
        games.delete(sender)
        if (game.bet > 0) await addCoins(sender, game.bet * 2)
        return reply(
          [
            '🎉 *¡GANASTE!*',
            '',
            boardText(game.board),
            game.bet > 0
              ? `\n💰 Ganaste: *+${formatZenis(game.bet * 2)} Zenis*`
              : '',
          ].filter(Boolean).join('\n')
        )
      }

      if (!game.board.includes(null)) {
        games.delete(sender)
        if (game.bet > 0) await addCoins(sender, game.bet)
        return reply(
          [
            '🤝 *EMPATE*',
            '',
            boardText(game.board),
            game.bet > 0
              ? `\n💰 Recuperas: *${formatZenis(game.bet)} Zenis*`
              : '',
          ].filter(Boolean).join('\n')
        )
      }

      const ai = aiMove(game.board)
      game.board[ai] = '⭕'

      if (checkWin(game.board, '⭕')) {
        games.delete(sender)
        if (game.bet > 0) await removeCoins(sender, game.bet)
        return reply(
          [
            '💀 *¡PERDISTE!*',
            '',
            boardText(game.board),
            game.bet > 0
              ? `\n💸 Perdiste: *-${formatZenis(game.bet)} Zenis*`
              : '',
          ].filter(Boolean).join('\n')
        )
      }

      if (!game.board.includes(null)) {
        games.delete(sender)
        if (game.bet > 0) await addCoins(sender, game.bet)
        return reply(
          [
            '🤝 *EMPATE*',
            '',
            boardText(game.board),
          ].join('\n')
        )
      }

      return reply(
        [
          '🎮 *TRES EN RAYA*',
          '',
          boardText(game.board),
          '',
          '> Sigue con *.ttt play <1-9>*',
        ].join('\n')
      )
    }

    const bet = parseInt(sub, 10) || 0

    if (bet > 0 && user.coins < bet) {
      return reply(`❌ No tienes *${formatZenis(bet)}* Zenis.`)
    }

    if (bet > 0) await removeCoins(sender, bet)

    const board = Array(9).fill(null)
    games.set(sender, { board, bet })

    return reply(
      [
        '🎮 *TRES EN RAYA*',
        '',
        boardText(board),
        '',
        '┃ Tú: ❌  |  IA: ⭕',
        bet > 0 ? `┃ Apuesta: *${formatZenis(bet)} Zenis*` : '',
        '',
        '> Juega con *.ttt play <1-9>*',
      ].filter(Boolean).join('\n')
    )
  },
}
