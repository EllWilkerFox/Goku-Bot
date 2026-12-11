import { downloadMedia } from '../lib/yosoyyo.js'

const API = 'https://api-wilker.onrender.com/api/download/tiktok'
const API_BASE = 'https://api-wilker.onrender.com'
const API_KEY = 'wilk_dvwilker2011v'

const MB = 1024 * 1024
const LIMITE = 100 * MB
const LIMITE_VIDEO = 60 * MB

const esTikTok = (s) =>
  /^https?:\/\/([a-z0-9-]+\.)*(tiktok\.com|douyin\.com)\//i.test(String(s).trim())

function normalizar(entrada) {
  const texto = String(entrada || '').trim()
  if (/^(vt|vm|www|m)\.tiktok\.com/i.test(texto)) return `https://${texto}`
  return texto
}

function nombreArchivo(titulo, ext = 'mp4') {
  const limpio = String(titulo || 'tiktok')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'tiktok'}.${ext}`
}

// Mantiene despierta la API (el plan gratis duerme y tarda ~50s en contestar).
async function despertar() {
  try {
    await fetch(API_BASE, { signal: AbortSignal.timeout(15_000) })
  } catch {}
}
despertar()
setInterval(despertar, 10 * 60_000).unref?.()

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

  if (!res.ok) throw new Error(data?.error || data?.message || `La API respondio HTTP ${res.status}.`)
  if (!data || data.status === false) {
    throw new Error(data?.error || data?.message || 'La API no devolvio datos de ese enlace.')
  }
  return data.result ?? data
}

function enlacesVideo(info) {
  return [
    info.video?.no_watermark,
    info.video?.hd,
    info.video?.watermark,
    ...(Array.isArray(info.video?.variants) ? info.video.variants.map((v) => v?.url) : []),
  ].filter((u) => u && u !== 'null')
}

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

async function bajarAudio(info) {
  const enlace = info.music?.url
  if (!enlace) throw new Error('La API no devolvio el audio.')
  return await downloadMedia(enlace, { maxBytes: LIMITE })
}

const mimetypeVideo = (media) =>
  media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4'

const mimetypeAudio = (media) =>
  media.mimetype.startsWith('audio/') ? media.mimetype : 'audio/mpeg'

async function enviarVideo(ctx, media, caption, titulo) {
  try {
    if (media.size > LIMITE_VIDEO) {
      return await ctx.reply({
        document: { url: media.path },
        mimetype: mimetypeVideo(media),
        fileName: nombreArchivo(titulo, 'mp4'),
        caption: `${caption}\n📄 Pesa mas de ${Math.round(LIMITE_VIDEO / MB)} MB, va como documento.`,
      })
    }

    return await ctx.reply({
      video: { url: media.path },
      mimetype: mimetypeVideo(media),
      caption,
    })
  } finally {
    await media.borrar()
  }
}

async function enviarAudio(ctx, media, titulo) {
  try {
    return await ctx.reply({
      audio: { url: media.path },
      mimetype: mimetypeAudio(media),
      ptt: false,
      fileName: nombreArchivo(titulo, 'mp3'),
    })
  } finally {
    await media.borrar()
  }
}

export default {
  name: 'tiktok',
  commands: ['tiktok', 'tt', 'ttdl'],
  category: 'download',
  description: 'Descarga un video de TikTok sin marca de agua, con su audio',

  async run({ reply, text, prefix }) {
    const partes = String(text || '').trim().split(/\s+/)
    let modo = 'ambos'

    if (/^(audio|musica|mp3|music)$/i.test(partes[0] || '')) {
      modo = 'audio'
      partes.shift()
    } else if (/^(video|vid|mp4)$/i.test(partes[0] || '')) {
      modo = 'video'
      partes.shift()
    }

    const enlace = normalizar(partes.join(' '))

    if (!enlace) {
      return reply(
        [
          '🎵 *TIKTOK*',
          '',
          `Uso: *${prefix}tiktok <enlace>* — video y audio`,
          `Solo video: *${prefix}tiktok video <enlace>*`,
          `Solo audio: *${prefix}tiktok audio <enlace>*`,
          `Ejemplo: *${prefix}tt https://vt.tiktok.com/XXXXXX/*`,
        ].join('\n')
      )
    }

    if (!esTikTok(enlace)) return reply('❌ Manda un enlace de TikTok valido.')

    // La API tarda; se pide mientras sale el aviso.
    const promesaInfo = pedir(enlace)
    promesaInfo.catch(() => {})
    await reply(modo === 'audio' ? '⏳ Descargando el audio de TikTok...' : '⏳ Descargando de TikTok...')

    let info
    try {
      info = await promesaInfo
    } catch (e) {
      return reply(`❌ No se pudo descargar de TikTok.\n${e.message}`)
    }

    try {
      const titulo = String(info.title || '').trim()
      const nombre = !titulo || /^tiktok$/i.test(titulo) ? 'TikTok' : titulo
      const autor = info.author?.username ? `@${info.author.username}` : ''
      const vistas = info.stats?.plays ? `${Number(info.stats.plays).toLocaleString('es')} vistas` : ''
      const duracion = info.duration
        ? `${Math.round(Number(info.duration) / 1000) || Number(info.duration)}s`
        : ''

      const caption = [
        '🎵 *TIKTOK*',
        nombre === 'TikTok' ? '' : `📝 ${titulo}`,
        autor ? `👤 ${autor}` : '',
        [vistas, duracion].filter(Boolean).join(' | '),
        enlace,
      ]
        .filter(Boolean)
        .join('\n')

      // El video y el audio se bajan a la vez para no perder tiempo.
      const tareas = {}
      if (modo !== 'audio') tareas.video = bajarVideo(enlacesVideo(info))
      if (modo !== 'video') tareas.audio = bajarAudio(info)

      const resultados = await Promise.allSettled(Object.values(tareas))
      const salida = {}
      Object.keys(tareas).forEach((clave, i) => {
        salida[clave] = resultados[i]
      })

      const fallos = []

      if (salida.video?.status === 'fulfilled') {
        await enviarVideo({ reply }, salida.video.value, caption, titulo)
      } else if (salida.video) {
        fallos.push(`Video: ${salida.video.reason?.message || 'no se pudo descargar'}`)
      }

      if (salida.audio?.status === 'fulfilled') {
        await enviarAudio({ reply }, salida.audio.value, `${nombre} - audio`)
      } else if (salida.audio) {
        fallos.push(`Audio: ${salida.audio.reason?.message || 'no se pudo descargar'}`)
      }

      if (fallos.length) return reply(`❌ ${fallos.join('\n')}`)
    } catch (e) {
      return reply(`❌ No se pudo descargar de TikTok.\n${e.message}`)
    }
  },
}
