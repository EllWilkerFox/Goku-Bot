import { getUser, removeCoins, updateUser, formatZenis } from '../lib/economy.js'

const ITEMS = [
  { id: 'vip', name: '🎖️ Rol VIP', price: 5000, desc: 'Rol especial VIP' },
  { id: 'dragon', name: '🐉 Dragón mascota', price: 3000, desc: 'Mascota legendaria' },
  { id: 'boost', name: '⚡ Boost x2', price: 1500, desc: 'Multiplica tus ganancias (1 uso)' },
  { id: 'shield', name: '🛡️ Escudo anti-robo', price: 2000, desc: 'Te protege de 1 robo' },
  { id: 'nimbus', name: '☁️ Nube voladora', price: 2500, desc: 'Ítem coleccionable' },
]

export default {
  name: 'shop',
  commands: ['shop', 'tienda', 'store'],
  category: 'economia',
  description: 'Tienda de ítems',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const itemId = (args?.[0] || '').toLowerCase()

    if (!itemId) {
      const lines = ITEMS.map(
        (i) => `┃ ${i.name} — *${formatZenis(i.price)}* Zenis\n┃    > ${i.desc}\n┃    ID: *.shop ${i.id}*`
      )
      return reply(
        [
          '🛒 *TIENDA DE ZENIS*',
          '',
          '╭━━━━━━━━━━━━━━━━━━━⬣',
          ...lines,
          '╰━━━━━━━━━━━━━━━━━━━⬣',
          '',
          `> 💰 Tienes: *${formatZenis(user.coins)} Zenis*`,
        ].join('\n')
      )
    }

    const item = ITEMS.find((i) => i.id === itemId)
    if (!item) return reply(`❌ El ítem *${itemId}* no existe.`)

    if (user.inventory.includes(item.id)) {
      return reply(`❌ Ya tienes *${item.name}* en tu inventario.`)
    }

    if (user.coins < item.price) {
      return reply(`❌ Necesitas *${formatZenis(item.price)}* Zenis.`)
    }

    await removeCoins(sender, item.price)
    await updateUser(sender, { inventory: [...user.inventory, item.id] })

    return reply(
      [
        '✅ *COMPRA EXITOSA*',
        '',
        `┃ ${item.name}`,
        `┃ 💸 Pagaste: *-${formatZenis(item.price)} Zenis*`,
        '',
        '> Revisa tu inventario con *.inv*',
      ].join('\n')
    )
  },
}
