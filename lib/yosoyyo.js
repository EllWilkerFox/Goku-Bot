// lib/yosoyyo.js - cliente de la API de descargas (YOSOYYO_API) y descarga de archivos.
// Todas las rutas piden apiKey. Si la URL principal falla se prueba la de respaldo.
//
// Los archivos se bajan en streaming a un archivo temporal en disco, nunca
// enteros en RAM: un video de 2 GB no cabe comodo en memoria pero si en disco.
// A Baileys se le pasa la ruta y el mismo lee el archivo por partes.
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const BASES = [
  'https://api-yosoyyo-api-ofc.onrender.com', // principal
  'https://yosoyyo-api-2.onrender.com',       // respaldo (mismo sistema y misma key)
]

// Key gratuita de la API
const API_KEY = 'yosoyyo_free'

const API_TIMEOUT_MS = 90_000      // la API tarda en despertar (Render)
const MEDIA_TIMEOUT_MS = 1_800_000 // archivos grandes (hasta 2 GB en video)
const MAX_BYTES = 100 * 1024 * 1024
const MB = 1024 * 1024

// Carpeta de los archivos que se estan bajando o enviando
const CARPETA_TMP = path.join(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  'data',
  'tmp',
)

// Red de seguridad: si por algo un archivo no se borro al terminar, se limpia solo
const VIDA_TMP_MS = 30 * 60 * 1000
const BARRIDO_MS = 10 * 60 * 1000

const headers = { 'user-agent': 'Mozilla/5.0', accept: '*/*' }

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * GET a la API. Devuelve `result` (o el JSON completo si no trae result).
 * Prueba la URL principal y, si falla, la de respaldo.
 */
export async function apiGet(path, params = {}, { timeoutMs = API_TIMEOUT_MS } = {}) {
  const query = new URLSearchParams({ ...params, apiKey: API_KEY }).toString()
  const errors = []

  for (const base of BASES) {
    const url = `${base}${path}?${query}`
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
        headers,
      })
      if (!res.ok) {
        // La API manda el motivo en el JSON aunque el codigo sea 404/500
        let motivo = `HTTP ${res.status}`
        try {
          const data = await res.json()
          if (data?.message) motivo = data.message
        } catch {}
        throw new Error(motivo)
      }

      const type = (res.headers.get('content-type') ?? '').toLowerCase()
      if (!type.includes('json')) {
        // Algunos endpoints devuelven el archivo directo (imagen, audio, video)
        await fsp.mkdir(CARPETA_TMP, { recursive: true })
        const archivo = path.join(CARPETA_TMP, randomUUID())
        await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(archivo))
        const info = await fsp.stat(archivo)
        if (!info.size) {
          await fsp.rm(archivo, { force: true }).catch(() => {})
          throw new Error('respuesta vacia')
        }
        return archivoMedia(archivo, type.split(';')[0].trim(), info.size)
      }

      const data = await res.json()
      if (data.status === false) throw new Error(data.message || 'La API respondio con error')
      return data.result ?? data
    } catch (e) {
      errors.push(`${new URL(base).host}: ${e.message}`)
    }
  }

  throw new Error(`La API no respondio.\n${errors.join('\n')}`)
}

/** Extension segun el tipo, solo para que el archivo temporal se vea normal. */
function extensionDe(mimetype) {
  const mapa = {
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/aac': 'aac',
    'audio/ogg': 'ogg',
    'audio/webm': 'weba',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'application/pdf': 'pdf',
    'application/zip': 'zip',
  }
  return mapa[mimetype] ?? 'bin'
}

/**
 * Archivo bajado a disco. `borrar()` descuenta el uso y lo elimina cuando ya
 * nadie lo esta usando (varios usuarios pueden compartir la misma descarga).
 */
function archivoMedia(ruta, mimetype, size) {
  let usos = 1
  return {
    path: ruta,
    mimetype,
    size,
    /** Otro pedido va a usar el mismo archivo: no se borra hasta que terminen todos. */
    retener() {
      usos++
    },
    async borrar() {
      usos--
      if (usos > 0) return
      await fsp.rm(ruta, { force: true }).catch(() => {})
    },
  }
}

/**
 * Baja una URL a un archivo temporal en disco, en streaming.
 * Devuelve { path, mimetype, size, retener(), borrar() }.
 * Los errores de red, 5xx y 429 quedan marcados con `reintentar`.
 */
export async function bajarAArchivo(
  url,
  { maxBytes = MAX_BYTES, descripcion = 'el archivo', timeoutMs = MEDIA_TIMEOUT_MS, cabeceras = headers } = {},
) {
  if (!url || url === 'null') throw new Error('La API no devolvio un enlace de descarga.')

  let res
  try {
    res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: cabeceras,
    })
  } catch (e) {
    const error = new Error(`No se pudo descargar ${descripcion} (${e.message}).`)
    error.reintentar = true
    throw error
  }

  if (!res.ok) {
    // El servidor explica el motivo en un JSON corto aunque el codigo sea 4xx
    let motivo = ''
    try {
      motivo = (await res.text()).match(/"error"\s*:\s*"([^"]+)/)?.[1] ?? ''
    } catch {}
    const limpiar = motivo.replace(/\.$/, '')
    const error = new Error(
      `No se pudo descargar ${descripcion} (HTTP ${res.status})${limpiar ? `: ${limpiar}` : ''}.`,
    )
    error.reintentar = res.status === 429 || res.status >= 500
    throw error
  }

  const type = (res.headers.get('content-type') ?? '').toLowerCase().split(';')[0].trim()
  if (type.includes('json') || type.includes('text/html')) {
    throw new Error('El enlace de descarga devolvio un error en vez del archivo.')
  }

  const size = Number(res.headers.get('content-length') ?? 0)
  if (size && size > maxBytes) {
    throw new Error(`El archivo pesa ${(size / MB).toFixed(1)} MB y el limite es ${Math.round(maxBytes / MB)} MB.`)
  }

  await fsp.mkdir(CARPETA_TMP, { recursive: true })
  const ruta = path.join(CARPETA_TMP, `${randomUUID()}.${extensionDe(type)}`)

  // Se va escribiendo por partes: en RAM solo hay un trozo a la vez
  let escrito = 0
  const contar = new Transform({
    transform(trozo, _codificacion, listo) {
      escrito += trozo.length
      if (escrito > maxBytes) {
        const error = new Error(
          `El archivo pesa mas de ${Math.round(maxBytes / MB)} MB y el limite es ${Math.round(maxBytes / MB)} MB.`,
        )
        error.limite = true
        return listo(error)
      }
      listo(null, trozo)
    },
  })

  try {
    await pipeline(Readable.fromWeb(res.body), contar, fs.createWriteStream(ruta))
  } catch (e) {
    await fsp.rm(ruta, { force: true }).catch(() => {})
    if (e.limite) throw e
    const error = new Error(
      e.name === 'AbortError' || e.name === 'TimeoutError'
        ? `No se pudo descargar ${descripcion} (tardo demasiado).`
        : `No se pudo descargar ${descripcion} (${e.message}).`,
    )
    error.reintentar = true
    throw error
  }

  if (!escrito) {
    await fsp.rm(ruta, { force: true }).catch(() => {})
    const error = new Error('El archivo vino vacio.')
    error.reintentar = true
    throw error
  }

  return archivoMedia(ruta, type || 'application/octet-stream', escrito)
}

/** Borra los temporales viejos: los que ya nadie usa y quedaron sueltos. */
export async function limpiarTemporales(edadMs = VIDA_TMP_MS) {
  try {
    const limite = Date.now() - edadMs
    for (const nombre of await fsp.readdir(CARPETA_TMP)) {
      const ruta = path.join(CARPETA_TMP, nombre)
      const info = await fsp.stat(ruta).catch(() => null)
      if (info?.isFile() && info.mtimeMs < limite) await fsp.rm(ruta, { force: true })
    }
  } catch {
    // sin carpeta o sin permisos: no hay nada que limpiar
  }
}

limpiarTemporales()
const barrido = setInterval(() => limpiarTemporales(), BARRIDO_MS)
barrido.unref?.()

// El servidor de archivos responde 429 cuando hay descargas en curso y a veces
// suelta un 5xx: se reintenta la misma descarga
const REINTENTOS_MEDIA = 3
const ESPERA_MEDIA_MS = [3000, 8000]

// Si varios usuarios piden el mismo archivo casi al mismo tiempo, se descarga
// una sola vez y todos reciben el mismo archivo en disco: no se repite la
// descarga ni se guarda el archivo despues de terminar.
const enVuelo = new Map()

/** Descarga con reintentos: es lo que corre una sola vez por archivo. */
async function descargarConReintentos(url, maxBytes) {
  let ultimoError = null
  for (let intento = 1; intento <= REINTENTOS_MEDIA; intento++) {
    try {
      return await bajarAArchivo(url, { maxBytes })
    } catch (e) {
      ultimoError = e
      if (!e.reintentar || intento === REINTENTOS_MEDIA) break
      console.log(`[descarga] intento ${intento} fallo (${e.message}), reintentando...`)
      await esperar(ESPERA_MEDIA_MS[intento - 1] ?? 8000)
    }
  }

  throw ultimoError
}

/**
 * Descarga un archivo (audio, video, imagen) a disco y devuelve
 * { path, mimetype, size, borrar() }. Hay que llamar `borrar()` al terminar de
 * mandarlo, o el archivo se queda hasta el barrido de temporales.
 */
export async function downloadMedia(url, { maxBytes = MAX_BYTES } = {}) {
  if (!url || url === 'null') throw new Error('La API no devolvio un enlace de descarga.')

  // El limite entra en la clave: un pedido de 2 GB no se mezcla con uno de 100 MB
  const k = `${maxBytes}:${url}`
  const yaEnVuelo = enVuelo.get(k)
  if (yaEnVuelo) {
    console.log('[descarga] el archivo ya se esta bajando, se comparte esa descarga')
    // Es un uso mas del mismo archivo: no se borra hasta que terminen todos
    return yaEnVuelo.then((media) => {
      media.retener()
      return media
    })
  }

  const promesa = descargarConReintentos(url, maxBytes).finally(() => enVuelo.delete(k))
  enVuelo.set(k, promesa)
  return promesa
}

/** Prueba varios enlaces en orden y devuelve el primero que descargue bien. */
export async function downloadFirst(urls, opts = {}) {
  const errors = []
  for (const url of urls) {
    try {
      return await downloadMedia(url, opts)
    } catch (e) {
      errors.push(e.message)
    }
  }
  throw new Error(`No se pudo descargar el archivo.\n${errors.slice(0, 3).join('\n')}`)
}
