import { downloadMedia } from '../lib/yosoyyo.js'

const API = 'https://api-wilker.onrender.com/api/download/facebook'
const API_BASE = 'https://api-wilker.onrender.com'
const API_KEY = 'wilk_dvwilker2011v'

const MB = 1024 * 1024
const LIMITE = 200 * MB
const LIMITE_VIDEO = 60 * MB

// Facebook solo abre los enlaces cortos (/share/ y fb.watch) si pide como bot.
const UA_RESOLVER = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
const UA_NAVEGADOR =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const esFacebook = (s) =>
  /^https?:\/\/([a-z0-9-]+\.)*(facebook\.com|fb\.watch|fb\.com)\//i.test(String(s).trim())

const esEnlaceCorto = (s) => /(facebook\.com\/share\/|fb\.watch\/|fb\.com\/)/i.test(String(s))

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
  if (/^(fb\.watch|fb\.com|www\.facebook\.com|m\.facebook\.com|web\.facebook\.com)/i.test(texto)) {
    return `https://${texto}`
  }
  if (/^facebook\.com\//i.test(texto)) return `https://www.${texto}`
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

// Cambia un /share/ o fb.watch por el enlace directo (/reel/ o /watch/?v=).
async function resolverEnlace(url) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
    headers: { 'user-agent': UA_RESOLVER, accept: 'text/html' },
  })

  const candidatos = [res.url || '', await res.text().then((t) => t.slice(0, 400_000), () => '')]

  for (const texto of candidatos) {
    const id =
      texto.match(/facebook\.com\/(?:reel|videos?)\/(\d+)/i)?.[1] ||
      texto.match(/[?&](?:v|video_id)=(\d+)/i)?.[1] ||
      texto.match(/"(?:video_id|videoId)":"(\d+)"/i)?.[1]
    if (id) return `https://www.facebook.com/reel/${id}`
  }
  return null
}

// Prueba el enlace; si es corto y falla, lo resuelve y prueba otra vez con la misma API.
async function obtenerInfo(enlace) {
  try {
    return { info: await pedir(enlace), usado: enlace }
  } catch (e) {
    if (!esEnlaceCorto(enlace)) throw e
    let directo = null
    try {
      directo = await resolverEnlace(enlace)
    } catch {}
    if (!directo || directo === enlace) throw e
    return { info: await pedir(directo), usado: directo }
  }
}

function enlacesVideo(info) {
  const formatos = Array.isArray(info.formats)
    ? [...info.formats].sort((a, b) => (a?.quality === 'hd' ? -1 : b?.quality === 'hd' ? 1 : 0)).map((f) => f?.url)
    : []

  const lista = [info.hd, info.download_url, ...formatos, info.sd].filter((u) => u && u !== 'null')
  return [...new Set(lista)]
}

const mimetypeVideo = (media) => (media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4')

async function bajarVideo(enlaces) {
  const errores = []
  for (const enlace of enlaces) {
    try {
      return await downloadMedia(enlace, { maxBytes: LIMITE })
    } catch (e) {
      errores.push(e.message)
    }
  }
  throw new Error(`No se pudo bajar el archivo.${errores.length ? `\n${errores[0]}` : ''}`)
}

function mensajeError(error) {
  const texto = String(error?.message || error)

  if (/iniciar sesion|iniciar sesión|login|cookie/i.test(texto)) {
    return [
      '❌ Facebook pide iniciar sesión con ese enlace.',
      'Manda el enlace directo del video, así:',
      '• https://www.facebook.com/reel/1234567890123456',
      '• https://www.facebook.com/watch/?v=1234567890123456',
    ].join('\n')
  }

  if (/ID del video/i.test(texto)) {
    return [
      '❌ Ese enlace de Facebook no muestra el video a la API.',
      'Abre el video y copia el enlace de *Compartir → Copiar enlace*.',
      'Debe tener /share/, /reel/ o /watch/?v=.',
    ].join('\n')
  }

  if (/reproductores publicos|reproductores públicos/i.test(texto)) {
    return [
      '❌ Facebook no entregó el video a la API.',
      'Puede ser privado, de un grupo cerrado o estar borrado.',
      'Prueba con otro video público.',
    ].join('\n')
  }

  return `❌ No se pudo descargar de Facebook.\n${texto}`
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
          `Ejemplo: *${prefix}fb https://www.facebook.com/reel/1234567890123456*`,
          `También sirve: ${prefix}fb https://www.facebook.com/share/r/AbCdEf123456/`,
        ].join('\n')
      )
    }

    if (!esFacebook(enlace)) return reply('❌ Manda un enlace de Facebook valido.')

    // La API tarda; se pide mientras sale el aviso.
    const promesa = obtenerInfo(enlace)
    promesa.catch(() => {})
    await reply('⏳ Descargando de Facebook...')

    try {
      const { info, usado } = await promesa

      const titulo = String(info.title || '').trim()
      const descripcion = String(info.description || '').trim()
      const generico = !titulo || /^facebook video\s*\d*$/i.test(titulo)
      const nombre = generico ? 'Facebook' : titulo

      const caption = [
        '📘 *FACEBOOK*',
        generico ? '' : `📝 ${titulo}`,
        descripcion && descripcion !== titulo ? `💬 ${descripcion.slice(0, 300)}` : '',
        usado,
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
      return reply(mensajeError(e))
    }
  },
}
