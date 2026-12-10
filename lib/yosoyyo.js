import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const BASES = [
  'https://api-yosoyyo-api-ofc.onrender.com',
  'https://yosoyyo-api-2.onrender.com',
]

const API_KEY = 'yosoyyo_free'

const API_TIMEOUT_MS = 90_000
const MEDIA_TIMEOUT_MS = 1_800_000
const MAX_BYTES = 100 * 1024 * 1024
const MB = 1024 * 1024

const CARPETA_TMP = path.join(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  'data',
  'tmp',
)

const VIDA_TMP_MS = 30 * 60 * 1000
const BARRIDO_MS = 10 * 60 * 1000

const headers = { 'user-agent': 'Mozilla/5.0', accept: '*/*' }

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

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
        let motivo = `HTTP ${res.status}`
        try {
          const data = await res.json()
          if (data?.message) motivo = data.message
        } catch {}
        throw new Error(motivo)
      }

      const type = (res.headers.get('content-type') ?? '').toLowerCase()
      if (!type.includes('json')) {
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

function archivoMedia(ruta, mimetype, size) {
  let usos = 1
  return {
    path: ruta,
    mimetype,
    size,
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

export async function limpiarTemporales(edadMs = VIDA_TMP_MS) {
  try {
    const limite = Date.now() - edadMs
    for (const nombre of await fsp.readdir(CARPETA_TMP)) {
      const ruta = path.join(CARPETA_TMP, nombre)
      const info = await fsp.stat(ruta).catch(() => null)
      if (info?.isFile() && info.mtimeMs < limite) await fsp.rm(ruta, { force: true })
    }
  } catch {
  }
}

limpiarTemporales()
const barrido = setInterval(() => limpiarTemporales(), BARRIDO_MS)
barrido.unref?.()

const REINTENTOS_MEDIA = 3
const ESPERA_MEDIA_MS = [3000, 8000]

const enVuelo = new Map()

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

export async function downloadMedia(url, { maxBytes = MAX_BYTES } = {}) {
  if (!url || url === 'null') throw new Error('La API no devolvio un enlace de descarga.')

  const k = `${maxBytes}:${url}`
  const yaEnVuelo = enVuelo.get(k)
  if (yaEnVuelo) {
    console.log('[descarga] el archivo ya se esta bajando, se comparte esa descarga')
    return yaEnVuelo.then((media) => {
      media.retener()
      return media
    })
  }

  const promesa = descargarConReintentos(url, maxBytes).finally(() => enVuelo.delete(k))
  enVuelo.set(k, promesa)
  return promesa
}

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
