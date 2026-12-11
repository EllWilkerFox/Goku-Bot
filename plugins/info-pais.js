const NOMBRES_ES = 'https://raw.githubusercontent.com/umpirsky/country-list/master/data/es/country.json'
const BANCO = 'https://api.worldbank.org/v2/country?format=json&per_page=400'

const cache = new Map()
const DOS_HORAS = 2 * 60 * 60 * 1000

async function pedirJson(url) {
  const guardado = cache.get(url)
  if (guardado && Date.now() - guardado.at < DOS_HORAS) return guardado.data

  const res = await fetch(url, { signal: AbortSignal.timeout(12000) })
  if (!res.ok) throw new Error(`error ${res.status}`)
  const data = await res.json()
  cache.set(url, { at: Date.now(), data })
  return data
}

const normal = (s) =>
  String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

async function buscarIso(texto) {
  const entrada = normal(texto)
  if (/^[a-z]{2}$/.test(entrada)) return entrada.toUpperCase()

  const nombres = await pedirJson(NOMBRES_ES)
  const pares = Object.entries(nombres)

  const exacto = pares.find(([, n]) => normal(n) === entrada)
  if (exacto) return exacto[0]

  const empieza = pares.find(([, n]) => normal(n).startsWith(entrada))
  if (empieza) return empieza[0]

  const contiene = pares.find(([, n]) => normal(n).includes(entrada))
  return contiene ? contiene[0] : null
}

async function poblacion(iso3) {
  try {
    const data = await pedirJson(
      `https://api.worldbank.org/v2/country/${iso3}/indicator/SP.POP.TOTL?format=json&mrv=1`
    )
    const fila = data?.[1]?.[0]
    return fila?.value ? `${Number(fila.value).toLocaleString('es')} (${fila.date})` : '—'
  } catch {
    return '—'
  }
}

export default {
  name: 'pais',
  commands: ['pais', 'country'],
  category: 'info',
  description: 'Muestra datos de un pais',

  async run({ reply, args }) {
    const nombre = (args || []).join(' ').trim()
    if (!nombre) return reply(['🌎 *PAIS*', '', 'Uso: *.pais Venezuela*', 'Uso: *.pais VE*'].join('\n'))

    try {
      const iso2 = await buscarIso(nombre)
      if (!iso2) return reply(`❌ No encontré el país *${nombre}*.`)

      const lista = await pedirJson(BANCO)
      const pais = (lista?.[1] || []).find((c) => c.iso2Code === iso2)
      if (!pais) return reply(`❌ No tengo datos de *${nombre}*.`)

      const nombres = await pedirJson(NOMBRES_ES)
      const hab = await poblacion(pais.id)

      return reply(
        [
          `🌎 *${(nombres[iso2] || pais.name).toUpperCase()}*`,
          '',
          `┃ Código: *${iso2} / ${pais.id}*`,
          `┃ Capital: *${pais.capitalCity || '—'}*`,
          `┃ Región: *${(pais.region?.value || '—').trim()}*`,
          `┃ Ingresos: *${pais.incomeLevel?.value || '—'}*`,
          `┃ Población: *${hab}*`,
          `┃ Coordenadas: *${pais.latitude ?? '—'}, ${pais.longitude ?? '—'}*`,
        ].join('\n')
      )
    } catch {
      return reply('❌ No pude consultar los datos ahora. Inténtalo de nuevo en un momento.')
    }
  },
}
