const UNIDADES = { c: 'c', celsius: 'c', f: 'f', fahrenheit: 'f', k: 'k', kelvin: 'k' }

const aCelsius = {
  c: (v) => v,
  f: (v) => (v - 32) * (5 / 9),
  k: (v) => v - 273.15,
}

const desdeCelsius = {
  c: (v) => v,
  f: (v) => v * (9 / 5) + 32,
  k: (v) => v + 273.15,
}

const NOMBRE = { c: '°C', f: '°F', k: 'K' }

export default {
  name: 'temp',
  commands: ['temp', 'temperatura'],
  category: 'tools',
  description: 'Convierte temperaturas entre C, F y K',

  async run({ reply, args }) {
    const entrada = (args?.[0] || '').toLowerCase().replace('°', '')
    const numero = parseFloat(entrada)
    const origen = UNIDADES[entrada.replace(/[-\d.]/g, '')]

    if (!Number.isFinite(numero) || !origen) {
      return reply(
        [
          '🌡️ *TEMPERATURA*',
          '',
          'Uso: *.temp 30c*',
          'Uso: *.temp 86f*',
          'Uso: *.temp 300k*',
        ].join('\n')
      )
    }

    const celsius = aCelsius[origen](numero)
    const lineas = ['🌡️ *TEMPERATURA*', '']
    for (const destino of ['c', 'f', 'k']) {
      if (destino === origen) continue
      const valor = desdeCelsius[destino](celsius)
      lineas.push(`┃ ${NOMBRE[origen]} → ${NOMBRE[destino]}: *${valor.toFixed(2).replace(/\.00$/, '')}*`)
    }

    return reply(lineas.join('\n'))
  },
}
