const ZONAS = {
  caracas: 'America/Caracas',
  venezuela: 'America/Caracas',
  bogota: 'America/Bogota',
  colombia: 'America/Bogota',
  lima: 'America/Lima',
  peru: 'America/Lima',
  mexico: 'America/Mexico_City',
  chile: 'America/Santiago',
  santiago: 'America/Santiago',
  argentina: 'America/Argentina/Buenos_Aires',
  buenosaires: 'America/Argentina/Buenos_Aires',
  brasil: 'America/Sao_Paulo',
  saopaulo: 'America/Sao_Paulo',
  madrid: 'Europe/Madrid',
  espana: 'Europe/Madrid',
  londres: 'Europe/London',
  paris: 'Europe/Paris',
  nuevaYork: 'America/New_York',
  newyork: 'America/New_York',
  miami: 'America/New_York',
  losAngeles: 'America/Los_Angeles',
  tokio: 'Asia/Tokyo',
  japon: 'Asia/Tokyo',
  china: 'Asia/Shanghai',
  dubai: 'Asia/Dubai',
  india: 'Asia/Kolkata',
  sydney: 'Australia/Sydney',
  utc: 'UTC',
}

const DESTACADAS = ['America/Caracas', 'America/Bogota', 'Europe/Madrid', 'America/New_York', 'Asia/Tokyo']

function horaEn(zona) {
  return new Intl.DateTimeFormat('es-VE', {
    timeZone: zona,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date())
}

export default {
  name: 'hora',
  commands: ['hora', 'time', 'horaactual'],
  category: 'info',
  description: 'Muestra la hora en otra ciudad o pais',

  async run({ reply, args }) {
    const clave = (args?.[0] || '').toLowerCase().replace(/\s+/g, '')

    if (!clave) {
      const lineas = ['🕐 *HORA DEL MUNDO*', '']
      for (const zona of DESTACADAS) lineas.push(`┃ ${zona.split('/').pop().replace('_', ' ')}: *${horaEn(zona)}*`)
      lineas.push('', '> Usa *.hora <ciudad|pais>*')
      lineas.push('> Ejemplo: *.hora tokio*')
      return reply(lineas.join('\n'))
    }

    let zona = ZONAS[clave]
    if (!zona) {
      try {
        new Intl.DateTimeFormat('es', { timeZone: args[0] })
        zona = args[0]
      } catch {
        return reply(`❌ No conozco el lugar *${args[0]}*. Prueba *.hora tokio* o *.hora America/Caracas*`)
      }
    }

    return reply(
      [
        `🕐 *${zona.split('/').pop().replace(/_/g, ' ').toUpperCase()}*`,
        '',
        `┃ Fecha y hora: *${horaEn(zona)}*`,
        `┃ Zona: \`${zona}\``,
      ].join('\n')
    )
  },
}
