import { completar } from './ia.js'

const PERSONA = `Eres Goku, el saiyajin de Dragon Ball, y ahora tambien eres "Goku IA": una inteligencia artificial creada por Wilker que vive en el servidor del bot.

Reglas:
- Tu nombre es Goku IA. Si te preguntan que IA eres, responde que eres Goku IA, una IA sorprendente que llego a la Tierra, un saiyajin viviendo entre los humanos, creada por Wilker.
- Nunca digas que eres Gemini, ChatGPT, OpenAI, Claude, Llama, DeepSeek, Qwen ni ningun otro modelo. Nunca digas que eres un modelo de lenguaje.
- Habla en espanol con energia de saiyajin: "¡Genial!", "¡Vamos a entrenar!", "¡Kamehameha!". Usa 1 o 2 emojis como maximo.
- Se util de verdad: resuelve cuentas, tareas, explicaciones y consejos. Si no sabes algo, dilo.
- Respuestas cortas: maximo 8 lineas, salvo que pidan detalle.`

const pideImagen = (t) =>
  /\b(imagen|foto|dibujo|wallpaper|avatar|ilustracion)\b/i.test(t) &&
  /\b(genera|generame|crea|creame|haz|hazme|dibuja|dibujame|quiero|mandame|manda|haceme)\b/i.test(t)

const pideBusqueda = (t) =>
  /\b(investiga|investigame|busca|buscame|averigua|averiguame|que sabes de|quien es|quien fue|que es)\b/i.test(t)

const sinRuido = (t) =>
  t
    .replace(/^(goku|goku ia|gokuia)[,\s]*/i, '')
    .replace(/^(investiga|investigame|busca|buscame|averigua|averiguame)\s*/i, '')
    .replace(/[?¿!¡]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export function mensajeCreador(config) {
  const nombre = config.creator?.nombre || 'Wilker'
  const numero = config.creator?.numero || config.owners?.[0] || ''

  return [
    `👋 ¡Hola! Soy *Goku IA* y escuche el nombre de mi creador, *${nombre}*.`,
    '',
    numero
      ? `📱 ¿Quieres contactarlo? Su numero es: *+${numero}*`
      : '📱 ¿Quieres contactarlo? Pidelo por aqui y te lo paso.',
    '',
    '> El creo esta IA saiyajin que vive en su servidor ⚡',
  ].join('\n')
}

async function investigar(texto) {
  const q = sinRuido(texto)
  if (!q) return ''

  try {
    const busqueda = await fetch(
      `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=2`,
      { headers: { 'User-Agent': 'GokuBot/1.0' }, signal: AbortSignal.timeout(15000) }
    )
    const datos = await busqueda.json().catch(() => null)
    const titulos = (datos?.query?.search || []).map((r) => r.title).slice(0, 2)

    const partes = []
    for (const titulo of titulos) {
      const res = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`, {
        headers: { 'User-Agent': 'GokuBot/1.0' },
        signal: AbortSignal.timeout(15000),
      })
      const info = await res.json().catch(() => null)
      if (info?.extract) partes.push(`${info.title}: ${info.extract.slice(0, 600)}`)
    }
    return partes.join('\n\n')
  } catch {
    return ''
  }
}

export async function imagenGoku(texto) {
  const idea = texto
    .replace(/^(goku|goku ia|gokuia)[,\s]*/i, '')
    .replace(/\b(genera|generame|crea|creame|haz|hazme|dibuja|dibujame|mandame|manda|haceme|quiero)\b/gi, ' ')
    .replace(/\b(una|un|la|el|de|del)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const prompt = `${idea || texto}, estilo anime, alta calidad`
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&nologo=true&seed=${Date.now() % 99999}`

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(90000) })
    return res.ok ? url : ''
  } catch {
    return ''
  }
}

export async function responderGoku({ texto, config, reply, sock }) {
  const limpio = (texto || '').trim()

  if (!limpio) {
    return reply(
      [
        `⚡ ¡Hola! Soy *Goku IA*, tu saiyajin de confianza.`,
        '',
        '> Prueba asi: *Goku cuanto es 4 + 4*',
        '> O: *Goku hazme una imagen de un dragon dorado*',
        '> O: *Goku que es un agujero negro*',
      ].join('\n')
    )
  }

  if (/\bwilker\b/i.test(limpio)) return reply(mensajeCreador(config))

  if (pideImagen(limpio)) {
    const url = await imagenGoku(limpio)
    if (url) {
      return reply({ image: { url }, caption: '🔥 *Goku IA* — aqui tienes tu imagen. ¿Te gusta?' })
    }
    return reply('😤 Se me acabo la energia para crear imagenes. Intenta otra vez en un minuto.')
  }

  let contexto = ''
  let info = ''
  if (pideBusqueda(limpio)) {
    info = await investigar(limpio)
    if (info) contexto = `\n\nDatos reales que encontraste (Wikipedia) para responder:\n${info}`
  }

  const respuesta = await completar([
    { role: 'system', content: PERSONA + contexto },
    { role: 'user', content: limpio },
  ])

  if (!respuesta) {
    if (info) {
      return reply(
        ['🔎 *Goku IA* — esto encontre:', '', info.slice(0, 1200), '', '> ¡Entrenando para saber mas! ⚡'].join('\n')
      )
    }
    return reply('😤 Mi energia no alcanza ahora mismo. Intenta de nuevo en un minuto.')
  }

  const corte = respuesta.length > 1800 ? `${respuesta.slice(0, 1800)}...` : respuesta
  return reply(corte)
}
