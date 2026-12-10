import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://api-gura-test.onrender.com'

const TIMEOUT_BUSQUEDA_MS = 60_000
const TIMEOUT_DESCARGA_MS = 90_000

const INTENTOS = 3
const ESPERAS_MS = [400, 1200]

const CACHE_TTL_MS = 60 * 60 * 1000
const CACHE_MAX = 200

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

const cacheDescargas = new Map()
const enVueloDescargas = new Map()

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

export async function buscarYoutube(consulta) {
  const k = clave(consulta)
  const cacheado = leerCache(k)
  if (cacheado) return cacheado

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

export function calentar() {
  fetch(`${BASE}/`, { signal: AbortSignal.timeout(15_000), headers }).catch(() => {})
}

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

export function descargarAudio(url) {
  return descargar('audio', url)
}

export function descargarVideo(url) {
  return descargar('video', url)
}

export function olvidarDescarga(url, tipo) {
  cacheDescargas.delete(`${tipo}:${url}`)
}
