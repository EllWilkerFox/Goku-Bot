import {
  getUser,
  deposit,
  withdraw,
  formatZenis,
} from '../lib/economy.js'

export default {
  name: 'bank',
  commands: ['bank', 'banco'],
  category: 'economia',
  description: 'Deposita o retira Zenis del banco',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const action = (args?.[0] || '').toLowerCase()
    const amount = parseInt(args?.[1], 10)

    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    if (!['dep', 'depositar', 'ret', 'retirar'].includes(action) || !amount || amount <= 0) {
      return reply(
        [
          '🏦 *BANCO DE ZENIS*',
          '',
          `┃ 💵 En mano: *${formatZenis(user.coins)}*`,
          `┃ 🏦 En banco: *${formatZenis(user.bank)}*`,
          '',
          'Uso:',
          '┃ *.bank dep <cantidad>* → depositar',
          '┃ *.bank ret <cantidad>* → retirar',
        ].join('\n')
      )
    }

    if (action.startsWith('dep')) {
      const res = await deposit(sender, amount)
      if (!res.ok) return reply(`❌ No tienes *${formatZenis(amount)}* Zenis.`)
      return reply(
        [
          '🏦 *DEPÓSITO EXITOSO*',
          '',
          `┃ 💰 Depositado: *${formatZenis(amount)}*`,
          `┃ 🏦 En banco: *${formatZenis(res.user.bank)}*`,
          `┃ 💵 En mano: *${formatZenis(res.user.coins)}*`,
        ].join('\n')
      )
    }

    const res = await withdraw(sender, amount)
    if (!res.ok) return reply(`❌ No tienes *${formatZenis(amount)}* en el banco.`)
    return reply(
      [
        '🏦 *RETIRO EXITOSO*',
        '',
        `┃ 💰 Retirado: *${formatZenis(amount)}*`,
        `┃ 🏦 En banco: *${formatZenis(res.user.bank)}*`,
        `┃ 💵 En mano: *${formatZenis(res.user.coins)}*`,
      ].join('\n')
    )
  },
}
