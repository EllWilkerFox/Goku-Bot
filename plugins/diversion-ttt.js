import { getUser, addCoins, formatZenis } from '../lib/economy.js'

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
  commands: ['ttt', 'tictactoe', 'tresenraya'],
  category: 'diversion',
  description: 'Tres en raya contra la IA',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const bet = parseInt(args?.[0], 10) || 0
    if (bet > 0 && user.coins < bet) {
      return reply(`❌ No tienes *${formatZenis(bet)}* Zenis.`)
    }

    const id = sender + Date.now()
    const board = Array(9).fill(null)
    games.set(sender, { board, bet, id })

    const text = [
      '🎮 *TRES EN RAYA*',
      '',
      boardText(board),
      '',
      '┃ Tú: ❌  |  IA: ⭕',
      bet > 0 ? `┃ Apuesta: *${formatZenis(bet)} Zenis*` : '',
      '',
      '> Juega con *.ttt play <1-9>*',
    ].filter(Boolean).join('\n')

    return reply(text)
  },
}