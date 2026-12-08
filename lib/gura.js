// lib/gura.js - API GURA, proveedor principal de .play y .play2.
//   /search/youtube?q=...     -> lista de resultados de busqueda
//   /download/ytmp3?url=...   -> audio (mp3)
//   /download/ytmp4?url=...   -> video (mp4)
// No pide apiKey.

const BASE = 'https://api-gura-test.onrender.com'

const TIMEOUT_BUSQUEDA_MS = 60_000
const TIMEOUT_DESCARGA_MS = 90_000

const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }

/**
 * GET a la API. Devuelve `result`. Lanza un Error con el motivo que manda la API.
 * `etiqueta` solo sirve para que el mensaje de error diga que se estaba haciendo.
 */
async function pedir(path, params, timeoutMs, etiqueta) {
  const url = `${BASE}${path}?${new URLSearchParams(params)}`

  let res
  try {
    res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers,
    })
  } catch (e) {
    throw new Error(`La API de ${etiqueta} no respondio (${e.message}).`)
  }

  const type = (res.headers.get('content-type') ?? '').toLowerCase()
  let data = null
  if (type.includes('json')) {
    try {
      data = await res.json()
    } catch {
      data = null
    }
  }

  if (!res.ok || data?.status === false) {
    throw new Error(data?.message || data?.error || `La API de ${etiqueta} respondio HTTP ${res.status}.`)
  }
  if (!data) throw new Error(`La API de ${etiqueta} devolvio una respuesta invalida.`)

  return data.result ?? data
}

/** "1.243.710.502 visualizaciones" -> 1243710502 */
function vistasANumero(texto) {
  if (typeof texto === 'number') return texto
  const limpio = String(texto ?? '').replace(/(\d)[.,](?=\d)/g, '$1')
  const numero = limpio.match(/\d+/)?.[0]
  return numero ? Number(numero) : 0
}

/**
 * Busca en YouTube y devuelve el primer resultado en el formato que usa el bot.
 */
export async function buscarYoutube(consulta) {
  const data = await pedir('/search/youtube', { q: consulta }, TIMEOUT_BUSQUEDA_MS, 'busqueda')
  const lista = Array.isArray(data) ? data : (data?.result ?? [])
  const primero = lista.find((v) => v?.link || v?.url || v?.videoId)
  if (!primero) throw new Error(`No encontre resultados para "${consulta}".`)

  return {
    url: primero.link ?? primero.url ?? `https://www.youtube.com/watch?v=${primero.videoId}`,
    titulo: primero.title,
    canal: primero.channel,
    duracion: primero.duration,
    vistas: vistasANumero(primero.views),
    thumbnail: primero.imageUrl ?? primero.thumbnail,
  }
}

/** Devuelve el enlace del mp3 y los datos del video. */
export async function descargarAudio(url) {
  const info = await pedir('/download/ytmp3', { url }, TIMEOUT_DESCARGA_MS, 'descarga de audio')
  const enlace = info?.url || info?.download
  if (!enlace) throw new Error('La API no devolvio el audio.')

  return {
    enlace,
    titulo: info?.title,
    canal: info?.channel,
    duracion: info?.duration,
    thumbnail: info?.thumbnail,
  }
}

/** Devuelve el enlace del mp4 y los datos del video. */
export async function descargarVideo(url) {
  const info = await pedir('/download/ytmp4', { url }, TIMEOUT_DESCARGA_MS, 'descarga de video')
  const enlace = info?.url || info?.formats?.find((f) => f?.url)?.url || info?.download
  if (!enlace) throw new Error('La API no devolvio el video.')

  return {
    enlace,
    titulo: info?.title,
    canal: info?.channel,
    duracion: info?.duration,
    thumbnail: info?.thumbnail,
  }
}
