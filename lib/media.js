// lib/media.js - deja los medios de ejemplo listos para enviar.
// Se descargan una sola vez y se guardan como Buffer: asi Baileys no vuelve a
// bajar la URL en cada envio y el mimetype viaja comprobado desde aqui.

const TIMEOUT_MS = 20_000
const MAX_BYTES = 16 * 1024 * 1024

const imageUrls = (n) => [
  `https://picsum.photos/seed/goku${n}/640/480`,
  `https://picsum.photos/640/480?random=${n}`,
]

const VIDEO_URLS = [
  'https://www.w3schools.com/html/mov_bbb.mp4',
  'https://download.samplelib.com/mp4/sample-5s.mp4',
]

const AUDIO_URLS = [
  'https://download.samplelib.com/mp3/sample-3s.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
]

const PDF_URLS = [
  'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  'https://filesamples.com/samples/document/pdf/sample1.pdf',
]

/** Descarga la primera URL que sirva y devuelve { buffer, mimetype } */
async function download(urls, expected, fallbackMime) {
  const errors = []
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { 'user-agent': 'Mozilla/5.0' },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
      if (type && !type.startsWith(expected)) throw new Error(`no es ${expected} (${type})`)
      const buffer = Buffer.from(await res.arrayBuffer())
      if (!buffer.length) throw new Error('respuesta vacia')
      if (buffer.length > MAX_BYTES) throw new Error(`archivo muy grande (${buffer.length} bytes)`)
      return { buffer, mimetype: type || fallbackMime, url }
    } catch (e) {
      errors.push(`${url} -> ${e.message}`)
    }
  }
  throw new Error(`No se pudo descargar el medio:\n${errors.join('\n')}`)
}

// Los medios no cambian: se guardan en memoria para no descargarlos en cada uso
const cache = new Map()
function cached(key, load) {
  if (!cache.has(key)) {
    cache.set(key, load().catch((e) => {
      cache.delete(key) // un fallo no se guarda: el proximo intento vuelve a probar
      throw e
    }))
  }
  return cache.get(key)
}

export const getImage = (n = 1) => cached(`image:${n}`, () => download(imageUrls(n), 'image/', 'image/jpeg'))
export const getVideo = () => cached('video', () => download(VIDEO_URLS, 'video/', 'video/mp4'))
export const getAudio = () => cached('audio', () => download(AUDIO_URLS, 'audio/', 'audio/mpeg'))
export const getPdf = () => cached('pdf', () => download(PDF_URLS, 'application/pdf', 'application/pdf'))
