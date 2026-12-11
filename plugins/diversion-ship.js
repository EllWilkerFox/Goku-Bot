import { createHash } from 'node:crypto'

function porcentaje(a, b) {
  const clave = [a, b].map((x) => x.toLowerCase().trim()).sort().join('+')
  const n = parseInt(createHash('md5').update(clave).digest('hex').slice(0, 8), 16)
  return n % 101
}

function barra(pct) {
  const llenos = Math.round(pct / 10)
  return '❤️'.repeat(llenos) + '🖤'.repeat(10 - llenos)
}

function frase(pct) {
  if (pct >= 90) return '¡Pareja perfecta! 💍'
  if (pct >= 70) return 'Hay mucha química. 🔥'
  if (pct >= 50) return 'Puede funcionar, dale una oportunidad. 😊'
  if (pct >= 30) return 'Mejor como amigos. 🤝'
  if (pct >= 15) return 'Frío, frío. 🧊'
  return 'Ni con el dragón Shenlong. 🐉'
}

export default {
  name: 'ship',
  commands: ['ship', 'amor', 'compatibilidad'],
  category: 'diversion',
  description: 'Mide la compatibilidad entre dos personas',

  async run({ reply, m, pushName, text }) {
    const menciones = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid ?? []
    const nombres = (text || '').replace(/@\S+/g, ' ').split(/\s+y\s+|\s*,\s*|\s+con\s+/i).map((s) => s.trim()).filter(Boolean)

    const a = menciones[0] ? `@${menciones[0].split('@')[0]}` : nombres[0]
    const b = menciones[1] ? `@${menciones[1].split('@')[0]}` : menciones[0] ? nombres[0] : nombres[1]

    if (!a || !b) {
      return reply(
        [
          '💘 *COMPATIBILIDAD*',
          '',
          'Uso: *.ship @persona1 @persona2*',
          'Uso: *.ship Goku y Chi-Chi*',
        ].join('\n')
      )
    }

    const pct = porcentaje(a, b)

    return reply({
      text: [
        '💘 *COMPATIBILIDAD*',
        '',
        `┃ ${a} + ${b}`,
        `┃ ${barra(pct)}`,
        `┃ *${pct}%*`,
        `┃ ${frase(pct)}`,
        '',
        `> Medido por ${pushName}`,
      ].join('\n'),
      mentions: menciones,
    })
  },
}
