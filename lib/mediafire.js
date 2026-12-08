// lib/mediafire.js - scraper de MediaFire.
// La API devolvia enlaces que desde el servidor del bot no sirven, asi que el
// bot lee la pagina del archivo y saca el boton de descarga real.

const TIMEOUT_MS = 45_000
const MAX_BYTES = 100 * 1024 * 1024

const headers = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }

const decode = (s) =>
  String(s ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')

/** Enlace de MediaFire valido? */
export function esMediafire(url) {
  try {
    const u = new URL(url)
    return /(^|\.)mediafire\.com$/i.test(u.hostname)
  } catch {
    return false
  }
}

const limpiarUrl = (url) => {
  const u = new URL(url)
  u.protocol = 'https:'
  return u.toString()
}

/** Lee la pagina del archivo y devuelve { fileName, sizeText, downloadLink }. */
export async function scrapeMediafire(url) {
  if (!esMediafire(url)) throw new Error('Ese enlace no es de MediaFire.')

  const res = await fetch(limpiarUrl(url), {
    redirect: 'follow',
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`MediaFire respondio HTTP ${res.status}.`)
  const html = await res.text()

  // El boton real de descarga: <a id="downloadButton" href="https://download####.mediafire.com/...">
  const boton = html.match(/<a[^>]+id="downloadButton"[^>]*>/i)?.[0] ?? ''
  const href = boton.match(/href="([^"]+)"/i)?.[1]

  const downloadLink = decode(href || '').trim()
  if (!downloadLink) {
    if (/file is taken down|was removed|invalid or deleted/i.test(html)) {
      throw new Error('MediaFire dice que el archivo fue eliminado o esta bloqueado.')
    }
    throw new Error('No encontre el boton de descarga. Revisa que el enlace abra un archivo publico.')
  }

  const fileName =
    decode(html.match(/<div class="filename">([^<]+)<\/div>/i)?.[1] ?? '').trim() ||
    decodeURIComponent(new URL(downloadLink).pathname.split('/').pop() ?? 'archivo')

  const sizeText =
    decode(boton.match(/Download\s*\(([^)]+)\)/i)?.[1] ?? '').trim() ||
    decode(html.match(/<li>\s*<span>([\d.,]+\s*[KMGT]?B)<\/span>/i)?.[1] ?? '').trim()

  return { fileName, sizeText, downloadLink }
}

// Varios usuarios pueden pedir el mismo enlace a la vez: se descarga una sola
// vez y todos reciben el mismo Buffer.
const enVuelo = new Map()

/** Descarga el archivo de MediaFire y lo devuelve como Buffer. */
export async function downloadMediafire(url, { maxBytes = MAX_BYTES } = {}) {
  const k = `${maxBytes}:${url}`
  const yaEnVuelo = enVuelo.get(k)
  if (yaEnVuelo) {
    console.log('[mediafire] el archivo ya se esta bajando, se comparte esa descarga')
    return yaEnVuelo
  }

  const promesa = bajar(url, maxBytes).finally(() => enVuelo.delete(k))
  enVuelo.set(k, promesa)
  return promesa
}

/** Descarga real: la pagina del archivo y luego el archivo. */
async function bajar(url, maxBytes) {
  const info = await scrapeMediafire(url)

  const res = await fetch(info.downloadLink, {
    redirect: 'follow',
    headers,
    signal: AbortSignal.timeout(180_000),
  })
  if (!res.ok) throw new Error(`La descarga de MediaFire fallo (HTTP ${res.status}).`)

  const tipo = (res.headers.get('content-type') ?? '').toLowerCase().split(';')[0].trim()
  if (tipo.includes('text/html')) throw new Error('MediaFire devolvio una pagina en vez del archivo.')

  const size = Number(res.headers.get('content-length') ?? 0)
  if (size && size > maxBytes) {
    throw new Error(`El archivo pesa ${(size / 1048576).toFixed(1)} MB y el limite es ${Math.round(maxBytes / 1048576)} MB.`)
  }

  const buffer = Buffer.from(await res.arrayBuffer())
  if (!buffer.length) throw new Error('El archivo vino vacio.')
  if (buffer.length > maxBytes) {
    throw new Error(`El archivo pesa ${(buffer.length / 1048576).toFixed(1)} MB y el limite es ${Math.round(maxBytes / 1048576)} MB.`)
  }

  const ext = (info.fileName.split('.').pop() ?? '').toLowerCase()
  const mimetype = tipo && !tipo.includes('octet-stream') ? tipo : mimePorExtension(ext)

  return { ...info, buffer, mimetype, sizeText: info.sizeText || `${(buffer.length / 1048576).toFixed(1)} MB` }
}

function mimePorExtension(ext) {
  const mapa = {
    zip: 'application/zip',
    rar: 'application/vnd.rar',
    '7z': 'application/x-7z-compressed',
    mp3: 'audio/mpeg',
    mp4: 'video/mp4',
    apk: 'application/vnd.android.package-archive',
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    txt: 'text/plain',
  }
  return mapa[ext] ?? 'application/octet-stream'
}
