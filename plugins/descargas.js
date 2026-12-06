// Plugin "Descargas": comandos de descarga con la API de YOSOYYO.
//   .play <texto | url>   -> audio de YouTube (mp3)
//   .shorts <url>         -> video de YouTube Shorts
//   .ig <url>             -> foto o video de Instagram
//   .fb <url>             -> video de Facebook
//   .mf <url>             -> archivo de MediaFire
//   .spotify <url>        -> audio de Spotify
//   .descargas            -> lista de comandos
import { apiGet, downloadMedia, downloadFirst } from '../lib/yosoyyo.js'

const MB = 1024 * 1024
const LIMITE = { audio: 32 * MB, video: 64 * MB, imagen: 10 * MB, archivo: 100 * MB }

const isUrl = (s) => /^https?:\/\//i.test(s)

function nombreArchivo(titulo, ext) {
  const limpio = String(titulo || 'archivo')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'archivo'}.${ext}`
}

function extDeMime(mime) {
  if (/mpeg|mp3/.test(mime)) return 'mp3'
  if (/mp4|m4a/.test(mime)) return 'm4a'
  if (/webm/.test(mime)) return 'webm'
  if (/ogg/.test(mime)) return 'ogg'
  if (/wav/.test(mime)) return 'wav'
  return 'mp3'
}

async function enviarAudio(ctx, media, titulo) {
  const mimetype = media.mimetype.startsWith('audio/') ? media.mimetype : 'audio/mpeg'
  await ctx.reply({
    audio: media.buffer,
    mimetype,
    ptt: false,
    fileName: nombreArchivo(titulo, extDeMime(mimetype)),
  })
}

async function enviarVideo(ctx, media, caption) {
  await ctx.reply({
    video: media.buffer,
    mimetype: media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4',
    caption,
  })
}

/** Audio de YouTube: acepta una busqueda o una URL. */
async function youtubeAudio(ctx, entrada) {
  const candidatos = []

  if (isUrl(entrada)) {
    candidatos.push({ url: entrada })
  } else {
    const busqueda = await apiGet('/api/ytsearch', { q: entrada })
    // El endpoint devuelve un arreglo (o { result: [...] } segun la version)
    const lista = Array.isArray(busqueda) ? busqueda : (busqueda?.result ?? [])
    for (const v of lista.slice(0, 2)) if (v?.videoUrl) candidatos.push({ url: v.videoUrl, titulo: v.title })
    if (!candidatos.length) throw new Error(`No encontre resultados para "${entrada}".`)
  }

  const fallos = []
  for (const c of candidatos) {
    let info = null
    try {
      info = await apiGet('/api/youtube/v2', { url: c.url, format: 'mp3' })
    } catch (e) {
      fallos.push(e.message)
      continue
    }

    const enlaces = (info?.results ?? []).map((r) => r.download).filter(Boolean)
    if (!enlaces.length) {
      fallos.push(`La API no devolvio enlaces para ${info.title ?? c.url}`)
      continue
    }

    let media = null
    try {
      // YouTube firma los enlaces para una IP concreta: si uno falla se prueba el siguiente
      media = await downloadFirst(enlaces, { maxBytes: LIMITE.audio })
    } catch (e) {
      fallos.push(e.message)
      continue
    }

    // La API a veces devuelve un titulo generico: se prefiere el de la busqueda
    const generico = !info.title || /^youtube video$/i.test(info.title)
    const titulo = (generico ? c.titulo : info.title) || info.title || 'audio'
    await enviarAudio(ctx, media, titulo)
    await ctx.reply([`🎵 *${titulo}*`, info.duration ? `⏱️ ${info.duration}` : '', c.url].filter(Boolean).join('\n'))
    return
  }

  throw new Error(`YouTube no entrego el audio, prueba otra vez en un momento.${fallos.length ? `\n${fallos[0]}` : ''}`)
}

export default {
  name: 'descargas',
  commands: ['play', 'mp3', 'shorts', 'ig', 'instagram', 'fb', 'facebook', 'mf', 'mediafire', 'spotify', 'descargas', 'dl'],
  category: 'download',
  description: 'Descarga audio y video de YouTube, Instagram, Facebook, MediaFire y Spotify',

  async run(ctx) {
    const { command, text, reply } = ctx

    if (command === 'descargas' || command === 'dl') {
      return reply([
        '📥 *Comandos de descarga*',
        '',
        `*${ctx.prefix}play <texto o link>* — audio de YouTube`,
        `*${ctx.prefix}shorts <link>* — video de YouTube Shorts`,
        `*${ctx.prefix}ig <link>* — foto o video de Instagram`,
        `*${ctx.prefix}fb <link>* — video de Facebook`,
        `*${ctx.prefix}mf <link>* — archivo de MediaFire`,
        `*${ctx.prefix}spotify <link>* — audio de Spotify`,
      ].join('\n'))
    }

    if (!text) return reply(`Falta el enlace o la busqueda. Usa *${ctx.prefix}descargas* para ver los comandos.`)

    await reply('⏳ Descargando...')

    try {
      if (command === 'play' || command === 'mp3') return await youtubeAudio(ctx, text)

      if (command === 'shorts') {
        if (!isUrl(text)) throw new Error('Manda un enlace de YouTube Shorts.')
        const info = await apiGet('/api/ytshorts', { url: text })
        if (!info?.downloadUrl) throw new Error('La API no devolvio el video del Short.')
        const media = await downloadMedia(info.downloadUrl, { maxBytes: LIMITE.video })
        return await enviarVideo(ctx, media, `🎬 *${info.title ?? 'YouTube Short'}*`)
      }

      if (command === 'ig' || command === 'instagram') {
        if (!isUrl(text)) throw new Error('Manda un enlace de Instagram.')
        const info = await apiGet('/api/instagram', { url: text })
        const items = (info?.media ?? []).filter((m) => m?.url)
        if (!items.length) throw new Error('No se encontro contenido en ese enlace.')
        const caption = [`📸 *Instagram*`, info.username ? `👤 ${info.username}` : '', info.title ?? '']
          .filter(Boolean)
          .join('\n')

        let enviados = 0
        for (const item of items.slice(0, 4)) {
          const esVideo = item.type === 'video'
          const media = await downloadMedia(item.url, { maxBytes: esVideo ? LIMITE.video : LIMITE.imagen })
          if (esVideo) await enviarVideo(ctx, media, caption)
          else await ctx.reply({ image: media.buffer, mimetype: media.mimetype, caption })
          enviados++
        }
        if (!enviados) throw new Error('No se pudo descargar ninguna foto o video.')
        return
      }

      if (command === 'fb' || command === 'facebook') {
        if (!isUrl(text)) throw new Error('Manda un enlace de Facebook.')
        const info = await apiGet('/api/facebook', { url: text })
        const enlaces = [info?.links?.HD, info?.links?.SD].filter(Boolean)
        if (!enlaces.length) throw new Error('No se encontro video en ese enlace.')
        const media = await downloadFirst(enlaces, { maxBytes: LIMITE.video })
        return await enviarVideo(ctx, media, `🎬 *${info.title ?? 'Facebook'}*`)
      }

      if (command === 'mf' || command === 'mediafire') {
        if (!isUrl(text)) throw new Error('Manda un enlace de MediaFire.')
        const info = await apiGet('/api/mediafire', { url: text })
        if (!info?.downloadLink) throw new Error('No se encontro el archivo en MediaFire.')
        const media = await downloadMedia(info.downloadLink, { maxBytes: LIMITE.archivo })
        return await reply({
          document: media.buffer,
          mimetype: info.mimeType || media.mimetype,
          fileName: info.fileName || nombreArchivo('mediafire', info.fileExtension || 'bin'),
          caption: [`📦 *${info.fileName ?? 'Archivo'}*`, info.sizeText ? `💾 ${info.sizeText}` : '']
            .filter(Boolean)
            .join('\n'),
        })
      }

      if (command === 'spotify') {
        if (!isUrl(text)) throw new Error('Manda un enlace de Spotify.')
        const info = await apiGet('/api/spotifydl', { url: text })
        if (!info?.dl) throw new Error('La API no pudo descargar ese track de Spotify.')
        const media = await downloadMedia(info.dl, { maxBytes: LIMITE.audio })
        await enviarAudio(ctx, media, info.title ?? 'spotify')
        return await ctx.reply(
          [`🎧 *${info.title ?? 'Spotify'}*`, info.author ? `👤 ${info.author}` : ''].filter(Boolean).join('\n'),
        )
      }
    } catch (e) {
      return reply(`❌ No se pudo descargar.\n${e.message}`)
    }
  },
}
