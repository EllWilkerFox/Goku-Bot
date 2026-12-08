// lib/yosoyyo.js - cliente de la API de descargas (YOSOYYO_API).
// Todas las rutas piden apiKey. Si la URL principal falla se prueba la de respaldo.

const BASES = [
  'https://api-yosoyyo-api-ofc.onrender.com', // principal
  'https://yosoyyo-api-2.onrender.com',       // respaldo (mismo sistema y misma key)
]

// Key gratuita de la API
const API_KEY = 'yosoyyo_free'

const API_TIMEOUT_MS = 90_000      // la API tarda en despertar (Render)
const MEDIA_TIMEOUT_MS = 1_800_000 // archivos grandes (hasta 2 GB en video)
const MAX_BYTES = 100 * 1024 * 1024

const headers = { 'user-agent': 'Mozilla/5.0', accept: '*/*' }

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
        const buffer = Buffer.from(await res.arrayBuffer())
        if (!buffer.length) throw new Error('respuesta vacia')
        return { buffer, mimetype: type.split(';')[0].trim() }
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

// El servidor de archivos responde 429 cuando hay descargas en curso y a veces
// suelta un 5xx: se reintenta la misma descarga
const REINTENTOS_MEDIA = 3
const ESPERA_MEDIA_MS = [3000, 8000]

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

/** Una sola descarga. Marca el error con `reintentar` si conviene reintentarlo. */
async function descargarUnaVez(url, maxBytes) {
  let res
  try {
    res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(MEDIA_TIMEOUT_MS),
      headers,
    })
  } catch (e) {
    const error = new Error(`No se pudo descargar el archivo (${e.message}).`)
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
      `No se pudo descargar el archivo (HTTP ${res.status})${limpiar ? `: ${limpiar}` : ''}.`,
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
    throw new Error(`El archivo pesa ${(size / 1048576).toFixed(1)} MB y el limite es ${Math.round(maxBytes / 1048576)} MB.`)
  }

  const buffer = Buffer.from(await res.arrayBuffer())
  if (!buffer.length) {
    const error = new Error('El archivo vino vacio.')
    error.reintentar = true
    throw error
  }
  if (buffer.length > maxBytes) {
    throw new Error(`El archivo pesa ${(buffer.length / 1048576).toFixed(1)} MB y el limite es ${Math.round(maxBytes / 1048576)} MB.`)
  }

  return { buffer, mimetype: type || 'application/octet-stream' }
}

// Si varios usuarios piden el mismo archivo casi al mismo tiempo, se descarga
// una sola vez y todos reciben el mismo Buffer: no se repite la descarga.
// No se guarda el archivo despues de terminar, para no retener hasta 2 GB en
// memoria por cada video que se descargo.
const enVuelo = new Map()

/** Descarga un archivo (audio, video, imagen) y devuelve { buffer, mimetype }. */
export async function downloadMedia(url, { maxBytes = MAX_BYTES } = {}) {
  if (!url || url === 'null') throw new Error('La API no devolvio un enlace de descarga.')

  // El limite entra en la clave: un pedido de 2 GB no se mezcla con uno de 100 MB
  const k = `${maxBytes}:${url}`
  const yaEnVuelo = enVuelo.get(k)
  if (yaEnVuelo) {
    console.log('[descarga] el archivo ya se esta bajando, se comparte esa descarga')
    return yaEnVuelo
  }

  const promesa = descargarConReintentos(url, maxBytes).finally(() => enVuelo.delete(k))
  enVuelo.set(k, promesa)
  return promesa
}

/** Descarga con reintentos: es lo que corre una sola vez por archivo. */
async function descargarConReintentos(url, maxBytes) {
  let ultimoError = null
  for (let intento = 1; intento <= REINTENTOS_MEDIA; intento++) {
    try {
      return await descargarUnaVez(url, maxBytes)
    } catch (e) {
      ultimoError = e
      if (!e.reintentar || intento === REINTENTOS_MEDIA) break
      console.log(`[descarga] intento ${intento} fallo (${e.message}), reintentando...`)
      await esperar(ESPERA_MEDIA_MS[intento - 1] ?? 8000)
    }
  }

  throw ultimoError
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
