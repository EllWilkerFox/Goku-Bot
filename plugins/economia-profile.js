import { getUser, formatZenis } from '../lib/economy.js'

const DEFAULT_AVATAR = 'https://files.catbox.moe/0t63c5.jpg'

async function getProfilePic(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, 'image')
    return url || DEFAULT_AVATAR
  } catch {
    return DEFAULT_AVATAR
  }
}

export default {
  name: 'profile',
  commands: ['profile', 'perfil', 'me'],
  category: 'economia',
  description: 'Muestra tu perfil de economía',

  async run({ sock, m, reply }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid

    const user = await getUser(sender)
    if (!user) {
      return reply(
        [
          '⚠️ *NO TIENES CUENTA*',
          '',
          '> Regístrate con *.reg <nombre>*',
          '> para usar la economía y juegos.',
        ].join('\n')
      )
    }

    const total = user.coins + user.bank
    const needed = user.level * 100

    const caption = [
      '👤 *PERFIL DE ECONOMÍA*',
      '',
      '╭━━━━━━━━━━━━━━━━━━━⬣',
      `┃ 🏷️ Nombre: *${user.name}*`,
      `┃ ⭐ Nivel: *${user.level}*`,
      `┃ ✨ XP: *${user.xp}/${needed}*`,
      `┃ 🔥 Racha: *${user.streak} días*`,
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      '╭━━━━━━━━━━━━━━━━━━━⬣',
      '┃ 💰 *ECONOMÍA*',
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      `┃ 💵 En mano: *${formatZenis(user.coins)} Zenis*`,
      `┃ 🏦 En banco: *${formatZenis(user.bank)} Zenis*`,
      `┃ 💎 Total: *${formatZenis(total)} Zenis*`,
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      '╭━━━━━━━━━━━━━━━━━━━⬣',
      '┃ 📊 *ESTADÍSTICAS*',
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      `┃ 💸 Ganado total: *${formatZenis(user.totalEarned)}*`,
      `┃ 🥷 Robos exitosos: *${user.totalRobbed}*`,
      `┃ 🎒 Inventario: *${user.inventory.length} ítems*`,
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      `> 📅 Registrado: ${new Date(user.registeredAt).toLocaleDateString('es-ES')}`,
    ].join('\n')

    const avatar = await getProfilePic(sock, sender)

    try {
      await reply({ image: { url: avatar }, caption })
    } catch {
      await reply(caption)
    }
  },
}
