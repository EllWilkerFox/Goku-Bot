// lib/gura.js - API GURA, proveedor principal de .play y .play2.
//   /search/youtube?q=...     -> lista de resultados de busqueda
//   /download/ytmp3?url=...   -> audio (mp3)
//   /download/ytmp4?url=...   -> video (mp4)
// No pide apiKey.
//
// Las busquedas se guardan en cache (memoria y disco) para que repetir una
// consulta sea instantaneo, y dos pedidos iguales al mismo tiempo comparten
// una sola peticion.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://api-gura-test.onrender.com'

const TIMEOUT_BUSQUEDA_MS = 60_000
const TIMEOUT_DESCARGA_MS = 90_000

// La busqueda de una consulta ya vista sale del cache: 0 ms
const CACHE_TTL_MS = 60 * 60 * 1000
const CACHE_MAX = 200

const CACHE_ARCHIVO = path.join(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  'data',
  'gura-busquedas.json',
)

const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }

let cache = null
let guardadoPendiente = null
const enVuelo = new Map()

/** Clave del cache: sin mayusculas ni espacios de mas. */
const clave = (consulta) => String(consulta).trim().toLowerCase().replace(/\s+/g, ' ')

function cargarCache() {
  if (cache) return cache
  cache = new Map()
  try {
    const datos = JSON.parse(fs.readFileSync(CACHE_ARCHIVO, 'utf8'))
    for (const [k, v] of Object.entries(datos ?? {})) {
      if (v?.expira > Date.now() && v?.datos) cache.set(k, v)
    }
  } catch {
    // sin cache guardado: se empieza vacio
  }
  return cache
}

function guardarCache() {
  clearTimeout(guardadoPendiente)
  guardadoPendiente = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(CACHE_ARCHIVO), { recursive: true })
      fs.writeFileSync(CACHE_ARCHIVO, JSON.stringify(Object.fromEntries(cargarCache())))
    } catch {
      // si no se puede guardar, el cache sigue en memoria
    }
  }, 400)
  guardadoPendiente.unref?.()
}

function leerCache(k) {
  const entrada = cargarCache().get(k)
  if (!entrada) return null
  if (entrada.expira <= Date.now()) {
    cargarCache().delete(k)
    return null
  }
  // Se reinserta para que quede como la mas usada recientemente
  cargarCache().delete(k)
  cargarCache().set(k, entrada)
  return entrada.datos
}

function escribirCache(k, datos) {
  const c = cargarCache()
  c.delete(k)
  c.set(k, { datos, expira: Date.now() + CACHE_TTL_MS })
  while (c.size > CACHE_MAX) c.delete(c.keys().next().value)
  guardarCache()
}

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

async function buscarEnApi(consulta) {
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

/**
 * Busca en YouTube y devuelve el primer resultado en el formato que usa el bot.
 * Si la consulta ya se hizo, responde al instante desde el cache.
 */
export async function buscarYoutube(consulta) {
  const k = clave(consulta)
  const cacheado = leerCache(k)
  if (cacheado) return cacheado

  // Si otra descarga esta buscando lo mismo, se espera esa en vez de repetirla
  const yaEnVuelo = enVuelo.get(k)
  if (yaEnVuelo) return yaEnVuelo

  const promesa = buscarEnApi(consulta)
    .then((resultado) => {
      escribirCache(k, resultado)
      return resultado
    })
    .finally(() => enVuelo.delete(k))

  enVuelo.set(k, promesa)
  return promesa
}

/** Despierta la API (Render duerme) y deja la conexion TLS lista. */
export function calentar() {
  fetch(`${BASE}/`, { signal: AbortSignal.timeout(15_000), headers }).catch(() => {})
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
