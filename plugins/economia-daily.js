import { getUser, addCoins, updateUser, formatZenis } from '../lib/economy.js'

const COOLDOWN = 24 * 60 * 60 * 1000
const BASE = 100
const STREAK_BONUS = 50

export default {
  name: 'daily',
  commands: ['daily', 'diario'],
  category: 'economia',
  description: 'Reclama tu recompensa diaria de Zenis',

  async run({ m, reply }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const now = Date.now()
    const diff = now - (user.lastDaily || 0)

    if (diff < COOLDOWN) {
      const rest = COOLDOWN - diff
      const h = Math.floor(rest / 3600000)
      const min = Math.floor((rest % 3600000) / 60000)
      return reply(
        [
          '⏳ *YA RECLAMASTE HOY*',
          '',
          `🕐 Vuelve en: *${h}h ${min}m*`,
        ].join('\n')
      )
    }

    const newStreak = diff < COOLDOWN * 2 ? (user.streak || 0) + 1 : 1
    const bonus = (newStreak - 1) * STREAK_BONUS
    const total = BASE + bonus

    await addCoins(sender, total)
    await updateUser(sender, { lastDaily: now, streak: newStreak })

    return reply(
      [
        '🎁 *RECOMPENSA DIARIA*',
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        `┃ 💰 Base: *${formatZenis(BASE)} Zenis*`,
        `┃ 🔥 Racha: *${newStreak} días*`,
        `┃ ✨ Bonus: *+${formatZenis(bonus)} Zenis*`,
        `┃ 💎 Total: *+${formatZenis(total)} Zenis*`,
        '╰━━━━━━━━━━━━━━━━━━━⬣',
        '',
        `> ¡Sigue así, *${user.name}*! ⚡`,
      ].join('\n')
    )
  },
}
