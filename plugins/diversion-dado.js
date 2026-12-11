const CARAS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']

export default {
  name: 'dado',
  commands: ['dado', 'dados', 'dice'],
  category: 'diversion',
  description: 'Lanza uno o varios dados',

  async run({ reply, args }) {
    const cantidad = Math.min(Math.max(parseInt(args?.[0], 10) || 1, 1), 10)
    const tiradas = Array.from({ length: cantidad }, () => 1 + Math.floor(Math.random() * 6))
    const total = tiradas.reduce((a, b) => a + b, 0)

    const lineas = ['🎲 *DADOS*', '', `┃ Tiradas: ${tiradas.map((t) => CARAS[t - 1]).join(' ')}`]
    lineas.push(`┃ Números: *${tiradas.join(', ')}*`)
    if (cantidad > 1) lineas.push(`┃ Total: *${total}*`)
    lineas.push('', '> Usa *.dado 3* para lanzar 3 dados.')

    return reply(lineas.join('\n'))
  },
}
