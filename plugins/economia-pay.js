import { getUser, removeCoins, addCoins, formatZenis } from '../lib/economy.js'

export default {
  name: 'pay',
  commands: ['pay', 'pagar', 'transferir'],
  category: 'economia',
  description: 'Transfiere Zenis a otro usuario',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const target = m.mentionedJid?.[0]
    const amount = parseInt(args?.find((a) => /^\d+$/.test(a)), 10)

    if (!target || !amount || amount <= 0) {
      return reply(
        [
          '💸 *TRANSFERIR ZENIS*',
          '',
          'Uso: *.pay @usuario <cantidad>*',
          'Ejemplo: *.pay @wilker 100*',
        ].join('\n')
      )
    }

    if (target === sender) return reply('❌ No puedes pagarte a ti mismo.')

    const from = await getUser(sender)
    if (!from) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const to = await getUser(target)
    if (!to) return reply('❌ Ese usuario no tiene cuenta.')

    if (from.coins < amount) {
      return reply(`❌ No tienes suficientes Zenis. Tienes *${formatZenis(from.coins)}*.`)
    }

    await removeCoins(sender, amount)
    await addCoins(target, amount)

    return reply(
      [
        '💸 *TRANSFERENCIA EXITOSA*',
        '',
        `┃ De: *${from.name}*`,
        `┃ Para: *${to.name}*`,
        `┃ Monto: *${formatZenis(amount)} Zenis*`,
        '',
        '> Transacción completada. ⚡',
      ].join('\n')
    )
  },
}
