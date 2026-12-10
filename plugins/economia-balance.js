import { getUser, formatZenis } from '../lib/economy.js'

export default {
  name: 'balance',
  commands: ['balance', 'bal', 'coins', 'zenis'],
  category: 'economia',
  description: 'Muestra tu saldo de Zenis',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const target = m.mentionedJid?.[0] || sender

    const user = await getUser(target)
    if (!user) {
      return reply(
        target === sender
          ? '⚠️ Regístrate primero con *.reg <nombre>*.'
          : '❌ Ese usuario no tiene cuenta.'
      )
    }

    const total = user.coins + user.bank

    return reply(
      [
        `💰 *SALDO DE ${user.name.toUpperCase()}*`,
        '',
        `┃ 💵 En mano: *${formatZenis(user.coins)}*`,
        `┃ 🏦 Banco: *${formatZenis(user.bank)}*`,
        `┃ 💎 Total: *${formatZenis(total)}*`,
        '',
        '> Zenis 🐉',
      ].join('\n')
    )
  },
}
