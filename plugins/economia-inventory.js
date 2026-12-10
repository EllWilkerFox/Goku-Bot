import { getUser } from '../lib/economy.js'

const NAMES = {
  vip: '🎖️ Rol VIP',
  dragon: '🐉 Dragón mascota',
  boost: '⚡ Boost x2',
  shield: '🛡️ Escudo anti-robo',
  nimbus: '☁️ Nube voladora',
}

export default {
  name: 'inventory',
  commands: ['inventory', 'inv', 'inventario'],
  category: 'economia',
  description: 'Muestra tu inventario',

  async run({ m, reply }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    if (!user.inventory.length) {
      return reply(
        [
          '🎒 *INVENTARIO VACÍO*',
          '',
          '> Compra ítems en *.shop*',
        ].join('\n')
      )
    }

    const lines = user.inventory.map((id) => `┃ ${NAMES[id] || id}`)

    return reply(
      [
        `🎒 *INVENTARIO DE ${user.name.toUpperCase()}*`,
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        ...lines,
        '╰━━━━━━━━━━━━━━━━━━━⬣',
        '',
        `> Total: *${user.inventory.length} ítems*`,
      ].join('\n')
    )
  },
}
