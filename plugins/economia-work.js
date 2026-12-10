import { getUser, addCoins, updateUser, addXp, formatZenis } from '../lib/economy.js'

const COOLDOWN = 60 * 60 * 1000

const JOBS = [
  ['🍜 Cocinar ramen', 50, 120],
  ['🚚 Repartir paquetes', 40, 100],
  ['🧹 Limpiar el templo', 30, 80],
  ['⚔️ Entrenar en la sala', 60, 150],
  ['🐉 Cuidar a Shenron', 80, 200],
  ['🏋️ Entrenar con Goku', 70, 180],
  ['🍣 Vender sushi', 45, 110],
  ['🧑‍🔧 Reparar naves', 55, 130],
]

export default {
  name: 'work',
  commands: ['work', 'trabajar'],
  category: 'economia',
  description: 'Trabaja para ganar Zenis',

  async run({ m, reply }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const now = Date.now()
    const diff = now - (user.lastWork || 0)

    if (diff < COOLDOWN) {
      const rest = COOLDOWN - diff
      const min = Math.floor(rest / 60000)
      return reply(`⏳ Debes descansar. Vuelve en *${min}m*.`)
    }

    const [job, min, max] = JOBS[Math.floor(Math.random() * JOBS.length)]
    const earned = Math.floor(Math.random() * (max - min + 1)) + min
    const xp = Math.floor(earned / 10)

    await addCoins(sender, earned)
    await addXp(sender, xp)
    await updateUser(sender, { lastWork: now })

    return reply(
      [
        '⚒️ *TRABAJO COMPLETADO*',
        '',
        `┃ ${job}`,
        `┃ 💰 Ganaste: *+${formatZenis(earned)} Zenis*`,
        `┃ ✨ XP: *+${xp}*`,
        '',
        `> Buen trabajo, *${user.name}*. ⚡`,
      ].join('\n')
    )
  },
}
