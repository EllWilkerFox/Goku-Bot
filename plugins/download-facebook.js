import { downloadMedia } from '../lib/yosoyyo.js'

const API = 'https://api-wilker.onrender.com/api/download/facebook'
const API_BASE = 'https://api-wilker.onrender.com'
const API_KEY = 'wilk_dvwilker2011v'

const MB = 1024 * 1024
const LIMITE = 200 * MB
const LIMITE_VIDEO = 60 * MB

const esFacebook = (s) =>
  /^https?:\/\/([a-z0-9-]+\.)*(facebook\.com|fb\.watch|fb\.com|m\.facebook\.com)\//i.test(String(s).trim())

// Mantiene despierta la API (el plan gratis duerme y tarda ~50s en contestar).
async function despertar() {
  try {
    await fetch(API_BASE, { signal: AbortSignal.timeout(15_000) })
  } catch {}
}
despertar()
setInterval(despertar, 10 * 60_000).unref?.()

function normalizar(entrada) {
  const texto = String(entrada || '').trim()
  if (/^(fb\.watch|www\.facebook\.com|m\.facebook\.com|web\.facebook\.com)/i.test(texto)) {
    return `https://${texto}`
  }
  return texto
}

function nombreArchivo(titulo) {
  const limpio = String(titulo || 'facebook')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'facebook'}.mp4`
}

async function pedir(url) {
  const res = await fetch(`${API}?apikey=${API_KEY}&url=${encodeURIComponent(url)}`, {
    redirect: 'follow',
    signal: AbortSignal.timeout(90_000),
    headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' },
  })

  const texto = await res.text()
  let data = null
  try {
    data = JSON.parse(texto)
  } catch {}

  if (!res.ok || !data || data.status === false) {
    throw new Error(data?.error || data?.message || `La API respondio HTTP ${res.status}.`)
  }
  return data.result ?? data
}

function enlacesVideo(info) {
  const formatos = Array.isArray(info.formats)
    ? [...info.formats].sort((a, b) => (a?.quality === 'hd' ? -1 : b?.quality === 'hd' ? 1 : 0)).map((f) => f?.url)
    : []

  const lista = [info.hd, info.download_url, ...formatos, info.sd].filter((u) => u && u !== 'null')
  return [...new Set(lista)]
}

const mimetypeVideo = (media) =>
  media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4'

async function bajarVideo(enlaces) {
  const errores = []
  for (const enlace of enlaces) {
    try {
      return await downloadMedia(enlace, { maxBytes: LIMITE })
    } catch (e) {
      errores.push(e.message)
    }
  }
  throw new Error(`No se pudo descargar el video.${errores.length ? `\n${errores[0]}` : ''}`)
}

export default {
  name: 'facebook',
  commands: ['fb', 'facebook', 'fbdl', 'fbvideo'],
  category: 'download',
  description: 'Descarga un video de Facebook con la API de Wilker',

  async run({ reply, text, prefix }) {
    const enlace = normalizar(text)

    if (!enlace) {
      return reply(
        [
          '📘 *FACEBOOK*',
          '',
          `Uso: *${prefix}fb <enlace>*`,
          `Ejemplo: *${prefix}fb https://www.facebook.com/watch/?v=1234567890*`,
        ].join('\n')
      )
    }

    if (!esFacebook(enlace)) return reply('❌ Manda un enlace de Facebook valido.')

    // La API tarda; se pide mientras sale el aviso.
    const promesaInfo = pedir(enlace)
    promesaInfo.catch(() => {})
    await reply('⏳ Descargando de Facebook...')

    try {
      const info = await promesaInfo

      const titulo = String(info.title || '').trim()
      const descripcion = String(info.description || '').trim()
      const generico = !titulo || /^facebook video/i.test(titulo)
      const nombre = generico ? 'Facebook' : titulo

      const caption = [
        '📘 *FACEBOOK*',
        generico ? '' : `📝 ${titulo}`,
        descripcion && descripcion !== titulo ? `💬 ${descripcion.slice(0, 300)}` : '',
        enlace,
      ]
        .filter(Boolean)
        .join('\n')

      const enlaces = enlacesVideo(info)
      if (!enlaces.length) throw new Error('La API no devolvio un enlace de descarga.')

      const media = await bajarVideo(enlaces)

      try {
        if (media.size > LIMITE_VIDEO) {
          return await reply({
            document: { url: media.path },
            mimetype: mimetypeVideo(media),
            fileName: nombreArchivo(titulo),
            caption: `${caption}\n📄 Pesa mas de ${Math.round(LIMITE_VIDEO / MB)} MB, va como documento.`,
          })
        }

        return await reply({
          video: { url: media.path },
          mimetype: mimetypeVideo(media),
          caption,
        })
      } finally {
        await media.borrar()
      }
    } catch (e) {
      return reply(`❌ No se pudo descargar de Facebook.\n${e.message}`)
    }
  },
}
