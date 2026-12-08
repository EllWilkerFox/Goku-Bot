// Plugin "Descargas": comandos de descarga.
//   .play <texto | url>   -> tarjeta con los datos y audio de YouTube
//   .play2 <texto | url>  -> igual pero con video (los largos van como documento)
//   YouTube usa como proveedor principal la API de GURA y, si falla, la de YOSOYYO.
//   .ig <url>             -> foto o video de Instagram
//   .fb <url>             -> video de Facebook
//   .mf <url>             -> archivo de MediaFire (scraper propio)
//   .spotify <url>        -> audio de Spotify
//   .descargas            -> lista de comandos
import { apiGet, downloadMedia, downloadFirst } from '../lib/yosoyyo.js'
import { buscarYoutube, descargarAudio, descargarVideo, olvidarDescarga, calentar } from '../lib/gura.js'
import { downloadMediafire, esMediafire } from '../lib/mediafire.js'
import { anotarExito, anotarFallo, ordenar } from '../lib/fuentes.js'

// Despierta la API apenas carga el plugin: la primera busqueda no espera el
// arranque de Render
calentar()

const MB = 1024 * 1024
const GB = 1024 * MB

// El audio no tiene limite de peso ni de duracion; el video llega hasta los 2 GB
// que acepta WhatsApp como documento
const LIMITE = { audio: Infinity, video: 2 * GB, imagen: 10 * MB, archivo: 100 * MB }

// Un video mas largo o mas pesado que esto se manda como documento
const VIDEO_DOC_SEGUNDOS = 5 * 60
const VIDEO_DOC_BYTES = 60 * MB

// Scrapers que acepta la API: '' es el automatico
const SCRAPERS = ['', 'ytmp3sc', 'cnv']

const isUrl = (s) => /^https?:\/\//i.test(s)

/**
 * Deja el enlace de Instagram en su forma limpia: sin ?igsh=, utm ni /reels/.
 * La API falla menos con esta forma.
 */
function normalizarIg(texto) {
  const original = String(texto).trim()
  try {
    const u = new URL(original)
    if (!/(^|\.)instagram\.com$/i.test(u.hostname)) return original
    const m = u.pathname.match(/\/(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/)
    if (!m) return original
    const tipo = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase()
    return `https://www.instagram.com/${tipo}/${m[2]}/`
  } catch {
    return original
  }
}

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

/** "3:33" o "1:01:26" -> segundos */
function segundos(duracion) {
  const partes = String(duracion ?? '').split(':').map(Number)
  if (!partes.length || partes.some((n) => Number.isNaN(n))) return 0
  return partes.reduce((total, n) => total * 60 + n, 0)
}

/** De un enlace de googlevideo saca el itag y el mime (audio/mp4, video/mp4...) */
function etiqueta(url) {
  try {
    const p = new URL(url).searchParams
    return { itag: p.get('itag') ?? '', mime: (p.get('mime') ?? '').toLowerCase() }
  } catch {
    return { itag: '', mime: '' }
  }
}

/**
 * El archivo bajado vive en disco: se le pasa la ruta a Baileys y el mismo lo
 * lee por partes, sin cargarlo entero en memoria.
 */
const desdeDisco = (media) => ({ url: media.path })

async function enviarAudio(ctx, media, titulo) {
  const mimetype = media.mimetype.startsWith('audio/') ? media.mimetype : 'audio/mpeg'
  try {
    await ctx.reply({
      audio: desdeDisco(media),
      mimetype,
      ptt: false,
      fileName: nombreArchivo(titulo, extDeMime(mimetype)),
    })
  } finally {
    await media.borrar()
  }
}

/** Envia el video; si dura o pesa demasiado, lo manda como documento. */
export async function enviarVideoOAchivo(ctx, media, { titulo, duracion, caption }) {
  const porTiempo = segundos(duracion) > VIDEO_DOC_SEGUNDOS
  const porPeso = media.size > VIDEO_DOC_BYTES
  const mimetype = media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4'

  try {
    if (porTiempo || porPeso) {
      const motivo = porTiempo
        ? `Dura mas de ${VIDEO_DOC_SEGUNDOS / 60} minutos`
        : `Pesa mas de ${Math.round(VIDEO_DOC_BYTES / MB)} MB`
      return await ctx.reply({
        document: desdeDisco(media),
        mimetype,
        fileName: nombreArchivo(titulo, 'mp4'),
        caption: [caption, `📄 ${motivo}, va como documento.`].filter(Boolean).join('\n'),
      })
    }

    return await ctx.reply({
      video: desdeDisco(media),
      mimetype,
      caption,
    })
  } finally {
    await media.borrar()
  }
}

/** Tarjeta con imagen y datos de lo que se esta descargando. */
async function tarjetaInfo(ctx, datos, icono = '🎵') {
  const texto = [
    `${icono} *${datos.titulo}*`,
    datos.canal ? `👤 ${datos.canal}` : '',
    datos.duracion ? `⏱️ ${datos.duracion}` : '',
    datos.vistas ? `👀 ${Number(datos.vistas).toLocaleString('es')} vistas` : '',
    datos.url ?? '',
  ]
    .filter(Boolean)
    .join('\n')

  if (!datos.thumbnail) return ctx.reply(texto)
  try {
    await ctx.reply({ image: { url: datos.thumbnail }, caption: texto })
  } catch {
    await ctx.reply(texto)
  }
}

/** Candidatos a descargar: lo que devuelve la busqueda o el link que mandaron. */
async function candidatosYoutube(entrada) {
  if (isUrl(entrada)) return [{ url: entrada }]

  const busqueda = await apiGet('/api/ytsearch', { q: entrada })
  // El endpoint devuelve un arreglo (o { result: [...] } segun la version)
  const lista = Array.isArray(busqueda) ? busqueda : (busqueda?.result ?? [])
  const candidatos = lista
    .filter((v) => v?.videoUrl)
    .slice(0, 2)
    .map((v) => ({
      url: v.videoUrl,
      titulo: v.title,
      canal: v.channelName,
      duracion: v.duration,
      vistas: v.views,
      thumbnail: v.thumbnailUrl,
    }))

  if (!candidatos.length) throw new Error(`No encontre resultados para "${entrada}".`)
  return candidatos
}

/**
 * Ordena los enlaces de la API: primero el formato pedido y, dentro de eso,
 * las fuentes que mejor respondieron segun el aprendizaje.
 */
function ordenarEnlaces(info, tipo) {
  const lista = (info?.results ?? []).filter((r) => r?.download)
  const fuentes = [...new Set(lista.map((r) => `fuente:${r.source ?? 'desconocida'}`))]
  const prioridad = ordenar(fuentes)
  const pesoFuente = (r) => prioridad.indexOf(`fuente:${r.source ?? 'desconocida'}`)

  const pesoFormato = (r) => {
    const { itag, mime } = etiqueta(r.download)
    if (tipo === 'audio') {
      if (mime.startsWith('audio/mpeg')) return 0
      if (mime.startsWith('audio/mp4')) return 1
      if (mime.startsWith('audio/')) return 2
      return 5
    }
    // Videos con audio incluido: 22 (720p) y 18 (360p)
    if (itag === '22') return 0
    if (itag === '18') return 1
    if (itag === '59' || itag === '17') return 2
    if (mime.startsWith('video/')) return 3
    return 5
  }

  return lista.sort((a, b) => pesoFormato(a) - pesoFormato(b) || pesoFuente(a) - pesoFuente(b))
}

/**
 * Saca cancion y artista del embed publico de Spotify, que viene con
 * <title>Cancion - Artista | Spotify</title>. Sirve de respaldo cuando la API
 * devuelve dl:null.
 */
async function datosSpotifyEmbed(url) {
  const id = String(url).match(/track\/([A-Za-z0-9]+)/)?.[1]
  if (!id) return null
  try {
    const res = await fetch(`https://open.spotify.com/embed/track/${id}`, {
      headers: { 'user-agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) return null
    const html = await res.text()
    const titulo = html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] ?? ''
    const [cancion, artista] = titulo.replace(/\|\s*Spotify\s*$/i, '').split(' - ').map((s) => s.trim())
    if (!cancion || /page not found/i.test(cancion)) return null
    return { cancion, artista: artista ?? '' }
  } catch {
    return null
  }
}

const claveScraper = (scraper) => `scraper:${scraper || 'auto'}`

/**
 * Descarga con la API de GURA (proveedor principal).
 *
 * Con un link de YouTube se le pasa tal cual a la API de descarga y, apenas
 * devuelve el enlace, el archivo empieza a bajarse; la tarjeta se manda
 * despues, mientras la descarga ya esta en marcha. Sin link primero se busca y
 * se usa el primer resultado.
 *
 * `estado.tarjeta` evita mandar la tarjeta dos veces si despues se usa el respaldo.
 */
async function youtubeGura(ctx, entrada, tipo, estado) {
  const porUrl = isUrl(entrada)
  const icono = tipo === 'audio' ? '🎵' : '🎬'
  const candidato = porUrl ? { url: entrada } : await buscarYoutube(entrada)

  // El link va derecho a la API de descarga
  const pedirEnlace = () =>
    tipo === 'audio' ? descargarAudio(candidato.url) : descargarVideo(candidato.url)
  const descarga = pedirEnlace()
  descarga.catch(() => {}) // el error se atiende abajo, esto evita un rechazo suelto

  // Con datos de la busqueda la tarjeta sale al instante, sin esperar la API
  if (!porUrl && !estado.tarjeta) {
    await tarjetaInfo(ctx, candidato, icono)
    estado.tarjeta = true
  }

  let info = await descarga
  const limite = tipo === 'audio' ? LIMITE.audio : LIMITE.video

  // La descarga del archivo arranca ya; la tarjeta deja de ser prioridad
  let descargaMedia = downloadMedia(info.enlace, { maxBytes: limite })
  descargaMedia.catch(() => {})

  let titulo = info.titulo || candidato.titulo || 'Video de YouTube'
  let duracion = info.duracion || candidato.duracion

  if (!estado.tarjeta) {
    await tarjetaInfo(ctx, {
      titulo,
      canal: info.canal || candidato.canal,
      duracion,
      vistas: candidato.vistas,
      thumbnail: info.thumbnail || candidato.thumbnail,
      url: candidato.url,
    }, icono)
    estado.tarjeta = true
  }

  let media = null
  try {
    media = await descargaMedia
  } catch (primerError) {
    // Si lo que fallo fue el peso, otro enlace da el mismo problema
    if (/el limite es/i.test(primerError.message)) throw primerError

    // El enlace guardado en el cache pudo caducar: se pide uno nuevo, una vez
    olvidarDescarga(candidato.url, tipo)
    info = await pedirEnlace()
    titulo = info.titulo || candidato.titulo || titulo
    duracion = info.duracion || candidato.duracion || duracion
    try {
      media = await downloadMedia(info.enlace, { maxBytes: limite })
    } catch {
      throw primerError
    }
  }

  if (tipo === 'audio') return await enviarAudio(ctx, media, titulo)
  return await enviarVideoOAchivo(ctx, media, { titulo, duracion, caption: `🎬 *${titulo}*` })
}

/**
 * Respaldo de YouTube con la API de YOSOYYO y aprendizaje: prueba los scrapers y
 * las fuentes en el orden que dejo el historial y baja al fondo los que fallan.
 */
async function youtubeYosoyyo(ctx, entrada, tipo, estado) {
  const candidatos = await candidatosYoutube(entrada)
  const fallos = []
  let tarjetaEnviada = estado.tarjeta
  const inicio = Date.now()
  const sinTiempo = () => Date.now() - inicio > 240_000

  for (const candidato of candidatos) {
    if (sinTiempo()) break
    for (const clave of ordenar(SCRAPERS.map(claveScraper))) {
      if (sinTiempo()) break
      const scraper = clave.replace('scraper:', '') === 'auto' ? '' : clave.replace('scraper:', '')

      let info = null
      try {
        info = await apiGet(
          '/api/youtube/v2',
          { url: candidato.url, format: tipo === 'audio' ? 'mp3' : 'mp4', scraper },
          { timeoutMs: 45_000 },
        )
      } catch (e) {
        anotarFallo(clave)
        fallos.push(e.message)
        continue
      }

      // La API a veces devuelve un titulo generico: se prefiere el de la busqueda
      const generico = !info?.title || /^youtube video$/i.test(info.title)
      const titulo = (generico ? candidato.titulo || info?.title : info.title) || 'Video de YouTube'
      const duracion = info?.duration || candidato.duracion

      if (!tarjetaEnviada) {
        await tarjetaInfo(ctx, {
          titulo,
          canal: candidato.canal,
          duracion,
          vistas: candidato.vistas,
          thumbnail: info?.thumbnail || candidato.thumbnail,
          url: candidato.url,
        }, tipo === 'audio' ? '🎵' : '🎬')
        tarjetaEnviada = true
        estado.tarjeta = true
      }

      const enlaces = ordenarEnlaces(info, tipo)
      if (!enlaces.length) {
        anotarFallo(clave)
        fallos.push(`La API no devolvio enlaces de ${tipo}`)
        continue
      }

      // Pocos intentos: cada enlace que falla cuesta tiempo
      for (const enlace of enlaces.slice(0, tipo === 'audio' ? 4 : 3)) {
        let media = null
        try {
          media = await downloadMedia(enlace.download, {
            maxBytes: tipo === 'audio' ? LIMITE.audio : LIMITE.video,
          })
        } catch (e) {
          anotarFallo(`fuente:${enlace.source ?? 'desconocida'}`)
          fallos.push(e.message)
          continue
        }

        // Sirvio: este scraper y esta fuente suben en la lista
        anotarExito(clave)
        anotarExito(`fuente:${enlace.source ?? 'desconocida'}`)

        if (tipo === 'audio') {
          await enviarAudio(ctx, media, titulo)
        } else {
          await enviarVideoOAchivo(ctx, media, { titulo, duracion, caption: `🎬 *${titulo}*` })
        }
        return
      }

      anotarFallo(clave)
    }
  }

  throw new Error(
    `No se pudo descargar de YouTube, prueba otra vez en un momento.${fallos.length ? `\n${fallos[0]}` : ''}`,
  )
}

/** Primero GURA; si falla, la API de YOSOYYO. */
async function youtube(ctx, entrada, tipo) {
  const estado = { tarjeta: false }
  const fallos = []

  for (const proveedor of ['gura', 'yosoyyo']) {
    try {
      if (proveedor === 'gura') await youtubeGura(ctx, entrada, tipo, estado)
      else await youtubeYosoyyo(ctx, entrada, tipo, estado)
      return
    } catch (e) {
      fallos.push(e.message)
    }
  }

  throw new Error(
    `No se pudo descargar de YouTube, prueba otra vez en un momento.${fallos.length ? `\n${fallos[0]}` : ''}`,
  )
}

export default {
  name: 'descargas',
  commands: ['play', 'mp3', 'play2', 'ig', 'instagram', 'fb', 'facebook', 'mf', 'mediafire', 'spotify', 'descargas', 'dl'],
  category: 'download',
  description: 'Descarga audio y video de YouTube, Instagram, Facebook, MediaFire y Spotify',

  // Cada comando con su propia descripcion para el menu
  descriptions: {
    play: 'audio de YouTube',
    mp3: 'igual que play',
    play2: 'video de YouTube',
    ig: 'foto o video de Instagram',
    instagram: 'igual que ig',
    fb: 'video de Facebook',
    facebook: 'igual que fb',
    mf: 'archivo de MediaFire',
    mediafire: 'igual que mf',
    spotify: 'audio de Spotify',
    descargas: 'lista de comandos de descarga',
    dl: 'igual que descargas',
  },

  async run(ctx) {
    const { command, text, reply } = ctx

    if (command === 'descargas' || command === 'dl') {
      return reply([
        '📥 *Comandos de descarga*',
        '',
        `*${ctx.prefix}play <texto o link>* — audio de YouTube`,
        `*${ctx.prefix}play2 <texto o link>* — video de YouTube`,
        `*${ctx.prefix}ig <link>* — foto o video de Instagram`,
        `*${ctx.prefix}fb <link>* — video de Facebook`,
        `*${ctx.prefix}mf <link>* — archivo de MediaFire`,
        `*${ctx.prefix}spotify <link>* — audio de Spotify`,
      ].join('\n'))
    }

    if (!text) return reply(`Falta el enlace o la busqueda. Usa *${ctx.prefix}descargas* para ver los comandos.`)

    await reply('⏳ Descargando...')

    try {
      if (command === 'play' || command === 'mp3') return await youtube(ctx, text, 'audio')
      if (command === 'play2') return await youtube(ctx, text, 'video')

      if (command === 'ig' || command === 'instagram') {
        if (!isUrl(text)) throw new Error('Manda un enlace de Instagram.')

        // /api/instagram responde intermitente con links validos (a veces el
        // mismo link falla y al rato sirve): se reintenta con el link
        // normalizado y, de ultimo, con el que mandaron.
        const limpio = normalizarIg(text)
        const intentos = limpio === text ? [limpio, limpio, limpio] : [limpio, limpio, limpio, text]
        let info = null
        let ultimoError = null
        for (let i = 0; i < intentos.length; i++) {
          try {
            info = await apiGet('/api/instagram', { url: intentos[i] })
            break
          } catch (e) {
            ultimoError = e
            if (i < intentos.length - 1) await new Promise((r) => setTimeout(r, 2000 * (i + 1)))
          }
        }
        if (!info) throw new Error(ultimoError?.message || 'No se encontro contenido en ese enlace.')

        // La API devuelve { title, username, media: [{ type, url }] }
        const items = (info?.media ?? info?.items ?? [])
          .map((m) => ({
            tipo: m?.type === 'video' ? 'video' : 'imagen',
            url: m?.url || m?.download || m?.src,
          }))
          .filter((m) => m.url)
        if (!items.length) throw new Error('No se encontro contenido en ese enlace.')
        const caption = ['📸 *Instagram*', info.username ? `👤 ${info.username}` : '', info.title ?? '']
          .filter(Boolean)
          .join('\n')

        let enviados = 0
        for (const item of items.slice(0, 4)) {
          const esVideo = item.tipo === 'video'
          const media = await downloadMedia(item.url, { maxBytes: esVideo ? LIMITE.video : LIMITE.imagen })
          try {
            if (esVideo) await ctx.reply({ video: desdeDisco(media), mimetype: 'video/mp4', caption })
            else await ctx.reply({ image: desdeDisco(media), mimetype: media.mimetype, caption })
            enviados++
          } finally {
            await media.borrar()
          }
        }
        if (!enviados) throw new Error('No se pudo descargar ninguna foto o video.')
        return
      }

      if (command === 'fb' || command === 'facebook') {
        if (!isUrl(text)) throw new Error('Manda un enlace de Facebook.')
        const info = await apiGet('/api/facebook', { url: text })
        // El endpoint real devuelve { title, media: { video_hd, video_sd } }; la
        // documentacion habla de links.HD/SD, asi que se aceptan los dos formatos.
        const enlaces = [
          info?.links?.HD,
          info?.media?.video_hd,
          info?.links?.SD,
          info?.media?.video_sd,
        ].filter((u) => u && u !== 'null')
        if (!enlaces.length) throw new Error('No se encontro video en ese enlace.')

        // A veces el titulo viene vacio o como "Sin titulo"
        const titulo = String(info?.title ?? info?.info?.title ?? '').trim()
        const caption = `🎬 *${/^(sin t[ií]tulo|)$/i.test(titulo) ? 'Facebook' : titulo}*`

        const media = await downloadFirst(enlaces, { maxBytes: LIMITE.video })
        return await enviarVideoOAchivo(ctx, media, { titulo: caption.replace(/^🎬 \*|\*$/g, ''), caption })
      }

      if (command === 'mf' || command === 'mediafire') {
        if (!esMediafire(text)) throw new Error('Manda un enlace de MediaFire.')
        const archivo = await downloadMediafire(text)
        try {
          return await reply({
            document: desdeDisco(archivo),
            mimetype: archivo.mimetype,
            fileName: archivo.fileName,
            caption: [`📦 *${archivo.fileName}*`, archivo.sizeText ? `💾 ${archivo.sizeText}` : '']
              .filter(Boolean)
              .join('\n'),
          })
        } finally {
          await archivo.borrar()
        }
      }

      if (command === 'spotify') {
        if (!isUrl(text)) throw new Error('Manda un enlace de Spotify.')

        let info = null
        try {
          info = await apiGet('/api/spotifydl', { url: text })
        } catch {
          // La API puede fallar; se intenta el respaldo de abajo
        }

        if (info?.dl) {
          const media = await downloadMedia(info.dl, { maxBytes: LIMITE.audio })
          await enviarAudio(ctx, media, info.title ?? 'spotify')
          return await ctx.reply(
            [`🎧 *${info.title ?? 'Spotify'}*`, info.author ? `👤 ${info.author}` : '']
              .filter(Boolean)
              .join('\n'),
          )
        }

        // Respaldo: /api/spotifydl devuelve dl:null casi siempre, asi que se saca
        // el nombre de la cancion del embed de Spotify y se baja de YouTube.
        const track = await datosSpotifyEmbed(text)
        if (track) return await youtube(ctx, [track.cancion, track.artista].filter(Boolean).join(' '), 'audio')

        throw new Error('La API no pudo descargar ese track de Spotify.')
      }
    } catch (e) {
      return reply(`❌ No se pudo descargar.\n${e.message}`)
    }
  },
}
