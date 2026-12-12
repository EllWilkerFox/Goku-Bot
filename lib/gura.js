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

// La API falla de vez en cuando (Render se despierta, 502 sueltos): se
// reintenta la misma peticion antes de dar el intento por perdido
const INTENTOS = 3
const ESPERAS_MS = [400, 1200]

// La busqueda de una consulta ya vista sale del cache: 0 ms
const CACHE_TTL_MS = 60 * 60 * 1000
const CACHE_MAX = 200

// Los enlaces de descarga caducan a los ~10 minutos, asi que se guardan menos
const CACHE_DESCARGAS_TTL_MS = 6 * 60 * 1000

const CACHE_ARCHIVO = path.join(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  'data',
  'gura-busquedas.json',
)

const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }

let cache = null
let guardadoPendiente = null
const enVuelo = new Map()

// Enlaces de descarga ya resueltos: `${tipo}:${url}` -> { datos, expira }
const cacheDescargas = new Map()
const enVueloDescargas = new Map()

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

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Una sola peticion a la API. El Error que lanza dice si vale la pena
 * reintentarla (`reintentar`): fallos de red, 5xx y 429 si; un 4xx que ya
 * explica el motivo (video inexistente, link invalido) no.
 */
async function pedirUnaVez(path, params, timeoutMs, etiqueta) {
  const url = `${BASE}${path}?${new URLSearchParams(params)}`

  let res
  try {
    res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers,
    })
  } catch (e) {
    const error = new Error(`La API de ${etiqueta} no respondio (${e.message}).`)
    error.reintentar = true
    throw error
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
    const error = new Error(
      data?.message || data?.error || `La API de ${etiqueta} respondio HTTP ${res.status}.`,
    )
    error.reintentar = res.status >= 500 || res.status === 429
    throw error
  }
  if (!data) {
    const error = new Error(`La API de ${etiqueta} devolvio una respuesta invalida.`)
    error.reintentar = true
    throw error
  }

  return data.result ?? data
}

/**
 * GET a la API con reintentos. Devuelve `result`. `etiqueta` solo sirve para
 * que el mensaje de error diga que se estaba haciendo.
 */
async function pedir(path, params, timeoutMs, etiqueta) {
  let ultimoError = null

  for (let intento = 1; intento <= INTENTOS; intento++) {
    try {
      return await pedirUnaVez(path, params, timeoutMs, etiqueta)
    } catch (e) {
      ultimoError = e
      if (!e.reintentar || intento === INTENTOS) break
      console.log(`[gura] ${etiqueta}: intento ${intento} fallo (${e.message}), reintentando...`)
      await esperar(ESPERAS_MS[intento - 1] ?? 2000)
    }
  }

  throw ultimoError
}

/** "1.243.710.502 visualizaciones" -> 1243710502 */
function vistasANumero(texto) {
  if (typeof texto === 'number') return texto
  const limpio = String(texto ?? '').replace(/(\d)[.,](?=\d)/g, '$1')
  const numero = limpio.match(/\d+/)?.[0]
  return numero ? Number(numero) : 0
}

/** Pasa un resultado de la API al formato que usa el bot. */
function normalizarResultado(v) {
  return {
    url: v.link ?? v.url ?? `https://www.youtube.com/watch?v=${v.videoId}`,
    titulo: v.title,
    canal: v.channel,
    duracion: v.duration,
    vistas: vistasANumero(v.views),
    thumbnail: v.imageUrl ?? v.thumbnail,
  }
}

async function buscarEnApi(consulta) {
  const data = await pedir('/search/youtube', { q: consulta }, TIMEOUT_BUSQUEDA_MS, 'busqueda')
  const lista = Array.isArray(data) ? data : (data?.result ?? [])
  const resultados = lista
    .filter((v) => v?.link || v?.url || v?.videoId)
    .map(normalizarResultado)
  if (!resultados.length) throw new Error(`No encontre resultados para "${consulta}".`)
  return resultados
}

/**
 * Busca en YouTube y devuelve hasta `limite` resultados.
 * Si la consulta ya se hizo, responde al instante desde el cache.
 * El cache guarda la lista completa: pedir 1 o 3 no repite la busqueda.
 */
export async function buscarVarios(consulta, limite = 3) {
  const k = clave(consulta)
  const cacheado = leerCache(k)
  if (cacheado) {
    // Entradas viejas del cache guardaban un solo resultado
    const lista = Array.isArray(cacheado) ? cacheado : [cacheado]
    return lista.slice(0, limite)
  }

  // Si otra descarga esta buscando lo mismo, se espera esa en vez de repetirla
  let promesa = enVuelo.get(k)
  if (!promesa) {
    promesa = buscarEnApi(consulta)
      .then((resultados) => {
        escribirCache(k, resultados)
        return resultados
      })
      .finally(() => enVuelo.delete(k))
    enVuelo.set(k, promesa)
  }

  return (await promesa).slice(0, limite)
}

/** Primer resultado de la busqueda, en el formato que usa el bot. */
export async function buscarYoutube(consulta) {
  const [primero] = await buscarVarios(consulta, 1)
  return primero
}

/** Despierta la API (Render duerme) y deja la conexion TLS lista. */
export function calentar() {
  fetch(`${BASE}/`, { signal: AbortSignal.timeout(15_000), headers }).catch(() => {})
}

/**
 * Pide el enlace de descarga una sola vez por video y formato: si ya se pidio
 * hace poco se reusa, y si hay dos pedidos iguales a la vez se comparte.
 */
async function descargar(tipo, url) {
  const k = `${tipo}:${url}`
  const guardado = cacheDescargas.get(k)
  if (guardado && guardado.expira > Date.now()) return guardado.datos
  cacheDescargas.delete(k)

  const yaEnVuelo = enVueloDescargas.get(k)
  if (yaEnVuelo) return yaEnVuelo

  const ruta = tipo === 'audio' ? '/download/ytmp3' : '/download/ytmp4'
  const etiqueta = tipo === 'audio' ? 'descarga de audio' : 'descarga de video'

  const promesa = pedir(ruta, { url }, TIMEOUT_DESCARGA_MS, etiqueta)
    .then((info) => {
      const enlace = info?.url || info?.download || info?.formats?.find((f) => f?.url)?.url
      if (!enlace) throw new Error(tipo === 'audio' ? 'La API no devolvio el audio.' : 'La API no devolvio el video.')

      const datos = {
        enlace,
        titulo: info?.title,
        canal: info?.channel,
        duracion: info?.duration,
        thumbnail: info?.thumbnail,
      }
      cacheDescargas.set(k, { datos, expira: Date.now() + CACHE_DESCARGAS_TTL_MS })
      while (cacheDescargas.size > CACHE_MAX) cacheDescargas.delete(cacheDescargas.keys().next().value)
      return datos
    })
    .finally(() => enVueloDescargas.delete(k))

  enVueloDescargas.set(k, promesa)
  return promesa
}

/** Devuelve el enlace del mp3 y los datos del video. */
export function descargarAudio(url) {
  return descargar('audio', url)
}

/** Devuelve el enlace del mp4 y los datos del video. */
export function descargarVideo(url) {
  return descargar('video', url)
}

/** Borra el enlace guardado (por si caduco antes de tiempo). */
export function olvidarDescarga(url, tipo) {
  cacheDescargas.delete(`${tipo}:${url}`)
}
