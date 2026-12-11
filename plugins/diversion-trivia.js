import { getUser, addCoins, formatZenis } from '../lib/economy.js'

const games = new Map()

const QUESTIONS = [
  { q: '¿Quién es el protagonista de Dragon Ball?', a: ['goku', 'gokú'], reward: 100 },
  { q: '¿Cuántas esferas del dragón hay?', a: ['7', 'siete'], reward: 100 },
  { q: '¿Quién es el príncipe de los saiyajins?', a: ['vegeta'], reward: 120 },
  { q: '¿Cómo se llama el ataque más famoso de Goku?', a: ['kamehameha'], reward: 150 },
  { q: '¿Quién creó las esferas del dragón?', a: ['dios', 'kami', 'dendé', 'dende'], reward: 150 },
  { q: '¿Cuántos segundos dura la fusión?', a: ['30', 'treinta'], reward: 120 },
  { q: '¿Cómo se llama el hijo mayor de Goku?', a: ['gohan'], reward: 100 },
  { q: '¿Quién es el dios de la destrucción del universo 7?', a: ['bills', 'beerus'], reward: 150 },
]

export default {
  name: 'trivia',
  commands: ['trivia'],
  category: 'diversion',
  description: 'Preguntas de trivia Dragon Ball',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const game = games.get(sender)

    if (game) {
      const answer = (args?.join(' ') || '').toLowerCase().trim()
      const correct = game.a.some((x) => x === answer)

      games.delete(sender)

      if (correct) {
        await addCoins(sender, game.reward)
        return reply(
          [
            '✅ *¡CORRECTO!*',
            '',
            `┃ 💰 Ganaste: *+${formatZenis(game.reward)} Zenis*`,
          ].join('\n')
        )
      }

      return reply(
        [
          '❌ *INCORRECTO*',
          '',
          `┃ Respuesta: *${game.a[0]}*`,
        ].join('\n')
      )
    }

    const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)]
    games.set(sender, q)

    return reply(
      [
        '🧠 *TRIVIA DRAGON BALL*',
        '',
        `┃ ${q.q}`,
        '',
        `┃ 💰 Recompensa: *${formatZenis(q.reward)} Zenis*`,
        '> Responde con *.trivia <respuesta>*',
        '> Tienes 60 segundos.',
      ].join('\n')
    )
  },
}
