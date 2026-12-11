import {
  getUser,
  registerUser,
  formatZenis,
  STARTING_ZENIS,
} from '../lib/economy.js'

const NAME_REGEX = /^[a-zA-Z0-9._-]{3,20}$/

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
  name: 'reg',
  commands: ['reg', 'register', 'registrar'],
  category: 'economia',
  description: 'Crea tu perfil de economía',

  async run({ sock, m, reply, args, pushName }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid

    const existing = await getUser(sender)
    if (existing) {
      return reply(
        [
          '⚠️ *YA ESTÁS REGISTRADO*',
          '',
          `👤 Nombre: *${existing.name}*`,
          `💰 Zenis: *${formatZenis(existing.coins)}*`,
          '',
          '> Usa *.profile* para ver tu perfil completo.',
        ].join('\n')
      )
    }

    const name = (args?.[0] || '').trim()

    if (!name) {
      return reply(
        [
          '📝 *REGISTRO DE ECONOMÍA*',
          '',
          'Uso: *.reg <nombre>*',
          'Ejemplo: *.reg wilker.15*',
          '',
          '> El nombre debe tener 3-20 caracteres',
          '> (letras, números, ".", "_" o "-").',
        ].join('\n')
      )
    }

    if (!NAME_REGEX.test(name)) {
      return reply(
        [
          '❌ *NOMBRE INVÁLIDO*',
          '',
          'Debe tener *3-20 caracteres* y solo:',
          'letras, números, ".", "_" o "-".',
        ].join('\n')
      )
    }

    const result = await registerUser(sender, name)

    if (!result.ok) {
      if (result.reason === 'name_taken') {
        return reply(`❌ El nombre *${name}* ya está en uso. Prueba otro.`)
      }
      return reply('❌ No se pudo registrar. Intenta de nuevo.')
    }

    const avatar = await getProfilePic(sock, sender)

    const caption = [
      '🐉 *¡BIENVENIDO A GOKU BOT!* 🐉',
      '',
      '╭━━━━━━━━━━━━━━━━━━━⬣',
      '┃ ✅ *REGISTRO EXITOSO*',
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      `┃ 👤 Nombre: *${result.user.name}*`,
      `┃ 💰 Zenis iniciales: *${formatZenis(STARTING_ZENIS)}*`,
      `┃ 🏦 Banco: *0*`,
      `┃ ⭐ Nivel: *1*`,
      '',
      '╭━━━━━━━━━━━━━━━━━━━⬣',
      '┃ 🎮 *¿QUÉ PUEDES HACER?*',
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      '┃ 💵 *.daily* → Recompensa diaria',
      '┃ ⚒️ *.work* → Trabaja por Zenis',
      '┃ 🏦 *.bank* → Deposita/retira',
      '┃ 🎰 *.slots* → Apuesta en tragamonedas',
      '┃ 🏆 *.top* → Ranking de ricos',
      '┃ 👤 *.profile* → Tu perfil',
      '',
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      `> ¡Diviértete, *${pushName || result.user.name}*! ⚡`,
    ].join('\n')

    try {
      await reply({ image: { url: avatar }, caption })
    } catch {
      await reply(caption)
    }
  },
}
