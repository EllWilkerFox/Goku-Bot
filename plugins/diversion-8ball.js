import { pick } from '../lib/utils.js'

const RESPUESTAS = [
  'Sí, sin duda. 🟢',
  'Claro que sí. 🟢',
  'Todo apunta a que sí. 🟢',
  'Seguro. 🟢',
  'Puedes contar con ello. 🟢',
  'Es probable. 🟡',
  'Sí, pero con calma. 🟡',
  'Tal vez. 🟡',
  'No puedo asegurarlo. 🟡',
  'Mejor pregunta más tarde. 🟡',
  'No cuentes con eso. 🔴',
  'Mi respuesta es no. 🔴',
  'Muy dudoso. 🔴',
  'Ni lo sueñes. 🔴',
  'Concéntrate y vuelve a preguntar. 🟡',
]

export default {
  name: '8ball',
  commands: ['8ball', 'bola8', 'oraculo'],
  category: 'diversion',
  description: 'La bola mágica responde tu pregunta',

  async run({ reply, pushName, args }) {
    const pregunta = (args || []).join(' ').trim()
    if (!pregunta) {
      return reply(['🎱 *BOLA MÁGICA*', '', 'Uso: *.8ball ¿Ganaré hoy?*'].join('\n'))
    }

    return reply(
      [
        '🎱 *BOLA MÁGICA*',
        '',
        `┃ ${pushName} pregunta: *${pregunta}*`,
        '',
        `┃ Respuesta: *${pick(RESPUESTAS)}*`,
      ].join('\n')
    )
  },
}
