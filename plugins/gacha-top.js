import { countCollected } from '../lib/gacha.js'

export const config = {
  name: 'gachatop',
  alias: ['topgacha', 'mejorescartas', 'gharem'],
  category: 'gacha',
  desc: 'Ranking de coleccionistas de Dragon Ball',
  use: '.gachatop',
  cooldown: 8,
}

export async function handler(m, { users }) {
  const lista = Object.entries(users)
    .filter(([, user]) => Array.isArray(user.gacha) && user.gacha.length)
    .map(([jid, user]) => ({ jid, user, total: countCollected(user.gacha).total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)

  if (!lista.length) return m.reply('🎴 *Nadie ha invocado todavía.* Sé el primero con .gacha')

  const medallas = ['🥇', '🥈', '🥉']
  let text = `╭━━━「 🎴 *TOP COLECCIONISTAS* 」━━━⬣\n`
  lista.forEach((entry, index) => {
    const nombre = entry.user.name || `+${entry.jid.split('@')[0]}`
    text += `┃ ${medallas[index] || `*${index + 1}.*`} ${nombre.slice(0, 18)} → ${entry.total} cartas\n`
  })
  text += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n🐉 «El mejor equipo del universo»`

  await m.reply(text)
}
