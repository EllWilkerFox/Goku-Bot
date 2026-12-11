const PARES = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
]

function aRomano(n) {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null
  let resto = n
  let salida = ''
  for (const [valor, letra] of PARES) {
    while (resto >= valor) {
      salida += letra
      resto -= valor
    }
  }
  return salida
}

function aNumero(texto) {
  const s = texto.toUpperCase()
  if (!/^[IVXLCDM]+$/.test(s)) return null
  const valor = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }
  let total = 0
  for (let i = 0; i < s.length; i++) {
    const actual = valor[s[i]]
    const siguiente = valor[s[i + 1]]
    total += siguiente > actual ? -actual : actual
  }
  return total
}

export default {
  name: 'romano',
  commands: ['romano', 'roman'],
  category: 'tools',
  description: 'Convierte numeros a romanos y romanos a numeros',

  async run({ reply, args }) {
    const entrada = (args?.[0] || '').trim()
    if (!entrada) {
      return reply(
        [
          '🏛️ *NUMEROS ROMANOS*',
          '',
          'Uso: *.romano 1987*',
          'Uso: *.romano MCMLXXXVII*',
        ].join('\n')
      )
    }

    if (/^\d+$/.test(entrada)) {
      const romano = aRomano(Number(entrada))
      if (!romano) return reply('❌ Usa un numero entero entre 1 y 3999.')
      return reply(`🏛️ *${entrada}* = *${romano}*`)
    }

    const numero = aNumero(entrada)
    if (!numero) return reply('❌ Romano no valido. Ejemplo: *.romano MCMLXXXVII*')
    return reply(`🏛️ *${entrada.toUpperCase()}* = *${numero}*`)
  },
}
