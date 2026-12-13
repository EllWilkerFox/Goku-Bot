// lib/cache-media.js - cache de archivos ya descargados.
// Si dos pedidos del mismo enlace llegan en minutos distintos, el segundo sale
// del disco y no vuelve a bajar nada.
import crypto from 'node:crypto'
import fsp from 'node:fs/promises'
import path from 'node:path'
import config from '../config.js'

const DIR = path.resolve('./data/cache')
export const CARPETA_CACHE = DIR
const TTL_MS = (config.descargas?.cacheMinutos ?? 30) * 60 * 1000
const MAX_BYTES = 8 * 1024 * 1024 * 1024
const MB = 1024 * 1024

export const claveCache = (url, extra = '') =>
  crypto.createHash('sha1').update(`${extra}:${url}`).digest('hex')

/** Devuelve { path, mimetype, size } si el archivo sigue vigente. */
export async function buscarEnCache(url, extra = '', { ttlMs = TTL_MS } = {}) {
  const hash = claveCache(url, extra)
  const archivo = path.join(DIR, hash)
  try {
    const meta = JSON.parse(await fsp.readFile(`${archivo}.json`, 'utf8'))
    if (!meta?.fecha || Date.now() - meta.fecha > ttlMs) return null
    const info = await fsp.stat(archivo)
    if (!info.size) return null
    // Se toca para que el barrido no lo borre mientras se usa
    const ahora = new Date()
    await fsp.utimes(archivo, ahora, ahora).catch(() => {})
    return { path: archivo, mimetype: meta.mimetype || 'application/octet-stream', size: info.size }
  } catch {
    return null
  }
}

/** Mueve el archivo bajado al cache y devuelve su ruta definitiva. */
export async function guardarEnCache(rutaTemp, { url, extra = '', mimetype = 'application/octet-stream' }) {
  const hash = claveCache(url, extra)
  const destino = path.join(DIR, hash)
  await fsp.mkdir(DIR, { recursive: true })
  try {
    await fsp.rename(rutaTemp, destino)
  } catch {
    await fsp.copyFile(rutaTemp, destino)
    await fsp.rm(rutaTemp, { force: true }).catch(() => {})
  }
  await fsp.writeFile(`${destino}.json`, JSON.stringify({ url, mimetype, fecha: Date.now() }))
  return destino
}

/** Borra archivos viejos y, si hace falta, los menos recientes hasta entrar en el tope. */
export async function limpiarCache({ ttlMs = TTL_MS, maxBytes = MAX_BYTES } = {}) {
  try {
    const nombres = await fsp.readdir(DIR)
    const archivos = []
    for (const nombre of nombres) {
      if (nombre.endsWith('.json')) continue
      const ruta = path.join(DIR, nombre)
      const info = await fsp.stat(ruta).catch(() => null)
      if (!info?.isFile()) continue
      if (Date.now() - info.mtimeMs > ttlMs) {
        await fsp.rm(ruta, { force: true })
        await fsp.rm(`${ruta}.json`, { force: true })
        continue
      }
      archivos.push({ ruta, size: info.size, mtimeMs: info.mtimeMs })
    }

    let total = archivos.reduce((n, a) => n + a.size, 0)
    if (total <= maxBytes) return
    for (const archivo of archivos.sort((a, b) => a.mtimeMs - b.mtimeMs)) {
      await fsp.rm(archivo.ruta, { force: true })
      await fsp.rm(`${archivo.ruta}.json`, { force: true })
      total -= archivo.size
      if (total <= maxBytes) break
    }
  } catch {
    // sin cache no hay nada que limpiar
  }
}

// Archivos del cache que se estan usando ahora (una llamada con musica).
// No se borran: el que los usa avisa con marcarEnUso() y liberarEnUso().
const enUso = new Set()

export function marcarEnUso(ruta) {
  if (ruta) enUso.add(path.resolve(ruta))
}

export function liberarEnUso(ruta) {
  if (ruta) enUso.delete(path.resolve(ruta))
}

/** Borra un archivo del cache y su ficha .json. */
export async function borrarDeCache(ruta) {
  if (!ruta) return
  const destino = path.resolve(ruta)
  enUso.delete(destino)
  await fsp.rm(destino, { force: true }).catch(() => {})
  await fsp.rm(`${destino}.json`, { force: true }).catch(() => {})
}

/** Borra todo el cache. Devuelve cuantos archivos y bytes se liberaron. */
export async function vaciarCache() {
  let archivos = 0
  let bytes = 0
  let enUsoAhora = 0
  try {
    for (const nombre of await fsp.readdir(DIR)) {
      if (nombre.endsWith('.json')) continue
      const ruta = path.join(DIR, nombre)
      if (enUso.has(ruta)) {
        enUsoAhora++
        continue
      }
      const info = await fsp.stat(ruta).catch(() => null)
      if (!info?.isFile()) continue
      await fsp.rm(ruta, { force: true })
      await fsp.rm(`${ruta}.json`, { force: true })
      archivos++
      bytes += info.size
    }
  } catch {
    // sin carpeta de cache no hay nada que borrar
  }
  return { archivos, bytes, enUso: enUsoAhora }
}

/** Tamano total del cache en bytes. */
export async function tamanoCache() {
  try {
    let total = 0
    for (const nombre of await fsp.readdir(DIR)) {
      if (nombre.endsWith('.json')) continue
      const info = await fsp.stat(path.join(DIR, nombre)).catch(() => null)
      if (info?.isFile()) total += info.size
    }
    return total
  } catch {
    return 0
  }
}

export const MB_CACHE = MB
