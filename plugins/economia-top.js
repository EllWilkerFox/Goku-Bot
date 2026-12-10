import { getTop, formatZenis } from '../lib/economy.js'

const MEDALS = ['🥇', '🥈', '🥉']

export default {
  name: 'top',
  commands: ['top', 'leaderboard', 'ranking'],
  category: 'economia',
  description: 'Ranking de los más ricos',

  async run({ reply }) {
    const list = await getTop(10)

    if (!list.length) {
      return reply('📭 Aún no hay usuarios registrados en la economía.')
    }

    const lines = list.map((u, i) => {
      const medal = MEDALS[i] || `${i + 1}.`
      const total = u.coins + u.bank
      return `┃ ${medal} *${u.name}* — ${formatZenis(total)} Zenis`
    })

    return reply(
      [
        '🏆 *TOP 10 — MÁS RICOS*',
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        ...lines,
        '╰━━━━━━━━━━━━━━━━━━━⬣',
        '',
        '> ¿Podrás llegar al primer lugar? 🐉',
      ].join('\n')
    )
  },
}
