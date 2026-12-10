// Plugin "calc": calculadora simple y segura.
//   .calc 2+2*3   -> 8
const PERMITIDO = /^[\d\s+\-*/().%^]+$/

export default {
  name: 'calc',
  commands: ['calc', 'calcular', 'math'],
  category: 'tools',
  description: 'Resuelve una operacion matematica',

  async run({ reply, args }) {
    const expr = (args || []).join(' ').trim()
    if (!expr) return reply('🧮 Uso: *.calc <operacion>*\nEjemplo: *.calc (2+3)*4')

    if (!PERMITIDO.test(expr)) {
      return reply('❌ Solo se permiten numeros y los signos + - * / ( ) % ^')
    }

    let result
    try {
      const limpio = expr.replace(/\^/g, '**')
      result = Function(`"use strict"; return (${limpio})`)()
    } catch {
      return reply('❌ La operacion no es valida.')
    }

    if (typeof result !== 'number' || !Number.isFinite(result)) {
      return reply('❌ La operacion no tiene un resultado valido.')
    }

    return reply(['🧮 *CALCULADORA*', '', `┃ Operacion: *${expr}*`, `┃ Resultado: *${result}*`].join('\n'))
  },
}
