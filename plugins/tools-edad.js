function leerFecha(texto) {
  const m = texto.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
  const iso = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
  return null
}

export default {
  name: 'edad',
  commands: ['edad', 'age'],
  category: 'tools',
  description: 'Calcula tu edad desde una fecha de nacimiento',

  async run({ reply, args }) {
    const texto = (args?.[0] || '').trim()
    if (!texto) {
      return reply(['🎂 *CALCULAR EDAD*', '', 'Uso: *.edad 15/08/1998*'].join('\n'))
    }

    const nacimiento = leerFecha(texto)
    if (!nacimiento || Number.isNaN(nacimiento.getTime())) {
      return reply('❌ Fecha no valida. Usa *.edad 15/08/1998*')
    }

    const hoy = new Date()
    if (nacimiento > hoy) return reply('❌ Esa fecha todavía no ha pasado.')

    let anios = hoy.getFullYear() - nacimiento.getFullYear()
    let meses = hoy.getMonth() - nacimiento.getMonth()
    let dias = hoy.getDate() - nacimiento.getDate()

    if (dias < 0) {
      meses--
      dias += new Date(hoy.getFullYear(), hoy.getMonth(), 0).getDate()
    }
    if (meses < 0) {
      anios--
      meses += 12
    }

    const proximo = new Date(hoy.getFullYear(), nacimiento.getMonth(), nacimiento.getDate())
    if (proximo < new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) {
      proximo.setFullYear(proximo.getFullYear() + 1)
    }
    const faltan = Math.ceil((proximo - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000)
    const totalDias = Math.floor((hoy - nacimiento) / 86400000)

    return reply(
      [
        '🎂 *CALCULAR EDAD*',
        '',
        `┃ Nacimiento: *${texto}*`,
        `┃ Edad: *${anios} años, ${meses} meses y ${dias} días*`,
        `┃ Días vividos: *${totalDias}*`,
        `┃ Próximo cumpleaños: *${faltan === 0 ? '¡hoy!' : `en ${faltan} días`}*`,
      ].join('\n')
    )
  },
}
