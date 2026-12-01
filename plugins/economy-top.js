import { formatNumber } from '../lib/functions.js'

export const config = {
  name: 'top',
  alias: ['eboard', 'ranking', 'ricos', 'topmoney'],
  category: 'economy',
  desc: 'Muestra los guerreros más ricos del universo',
  use: '.top',
  cooldown: 8,
}

export async function handler(m, { users }) {
  const lista = Object.entries(users)
    .filter(([, user]) => user && !user.banned)
    .map(([jid, user]) => ({ jid, user, total: (user.money || 0) + (user.bank || 0) }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)

  if (!lista.length) return m.reply('📊 *Todavía no hay riqueza en el universo.*')

  const medallas = ['🥇', '🥈', '🥉']
  let text = `╭━━━「 💰 *TOP SAIYAJIN* 」━━━⬣\n`
  lista.forEach((entry, index) => {
    const nombre = entry.user.name || `+${entry.jid.split('@')[0]}`
    text += `┃ ${medallas[index] || `*${index + 1}.*`} ${nombre.slice(0, 18)} → ${formatNumber(entry.total)} ${global.moneda}\n`
  })
  text += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n🐉 «El dinero no compra ki, pero ayuda»`

  await m.reply(text)
}
