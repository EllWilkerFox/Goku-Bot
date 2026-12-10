const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))

function desdeHex(hex) {
  const limpio = hex.replace('#', '')
  const lleno = limpio.length === 3 ? limpio.split('').map((c) => c + c).join('') : limpio
  if (!/^[0-9a-f]{6}$/i.test(lleno)) return null
  const n = parseInt(lleno, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function desdeRgb(r, g, b) {
  const hex = '#' + [r, g, b].map((x) => clamp(x).toString(16).padStart(2, '0')).join('')
  return { r: clamp(r), g: clamp(g), b: clamp(b), hex }
}

function aHex({ r, g, b }) {
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
}

export default {
  name: 'color',
  commands: ['color', 'rgb'],
  category: 'tools',
  description: 'Convierte un color entre hex y rgb',

  async run({ reply, args }) {
    const entrada = (args || []).join(' ').trim()
    if (!entrada) {
      return reply(
        [
          '🎨 *COLOR*',
          '',
          'Uso: *.color #ff0000*',
          'Uso: *.color rgb(255, 0, 0)*',
          'Uso: *.color 255 0 0*',
        ].join('\n')
      )
    }

    let color = null
    const rgbMatch = entrada.match(/(\d{1,3})\D+(\d{1,3})\D+(\d{1,3})/)
    if (entrada.startsWith('#') || /^[0-9a-f]{3,6}$/i.test(entrada)) {
      color = desdeHex(entrada)
    } else if (rgbMatch) {
      color = desdeRgb(+rgbMatch[1], +rgbMatch[2], +rgbMatch[3])
    }

    if (!color) return reply('❌ Color no valido. Ejemplo: *.color #ff0000*')

    const { r, g, b } = color
    const hex = color.hex || aHex(color)
    const brillo = Math.round((r * 299 + g * 587 + b * 114) / 1000)

    return reply(
      [
        '🎨 *COLOR*',
        '',
        `┃ Hex: *${hex.toUpperCase()}*`,
        `┃ RGB: *rgb(${r}, ${g}, ${b})*`,
        `┃ Brillo: *${brillo}%* (${brillo > 127 ? 'claro' : 'oscuro'})`,
      ].join('\n')
    )
  },
}
