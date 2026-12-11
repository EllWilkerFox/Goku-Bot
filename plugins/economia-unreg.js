import { getUser, unregisterUser, formatZenis } from '../lib/economy.js'

export default {
  name: 'unreg',
  commands: ['unreg', 'unregister', 'borrarcuenta'],
  category: 'economia',
  description: 'Borra tu cuenta de economía',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid

    const user = await getUser(sender)
    if (!user) {
      return reply(
        [
          '⚠️ *NO TIENES CUENTA*',
          '',
          '> Usa *.reg <nombre>* para crear una.',
        ].join('\n')
      )
    }

    const confirm = (args?.[0] || '').toLowerCase()
    if (confirm !== 'confirm') {
      return reply(
        [
          '⚠️ *¿BORRAR TU CUENTA?*',
          '',
          `👤 Nombre: *${user.name}*`,
          `💰 Zenis: *${formatZenis(user.coins)}*`,
          `🏦 Banco: *${formatZenis(user.bank)}*`,
          '',
          '❌ *Esto es irreversible.*',
          'Perderás Zenis, banco, nivel e inventario.',
          '',
          `> Escribe *.unreg confirm* para borrar.`,
        ].join('\n')
      )
    }

    const result = await unregisterUser(sender)

    if (!result.ok) {
      return reply('❌ No se pudo borrar la cuenta. Intenta de nuevo.')
    }

    return reply(
      [
        '🗑️ *CUENTA ELIMINADA*',
        '',
        `👤 *${result.name}* ha sido borrada.`,
        '',
        '> Ya no podrás jugar ni usar comandos',
        '> de economía. Solo creando otra con *.reg*.',
      ].join('\n')
    )
  },
}
