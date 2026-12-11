// Plugin "Descargas": comandos de descarga.
//   .play <texto | url>   -> tarjeta con los datos y audio de YouTube
//   .play2 <texto | url>  -> igual pero con video (los largos van como documento)
//   .buscar <texto>       -> muestra 3 resultados y el usuario elige
//   .cancelar             -> corta la descarga en curso
//   YouTube usa como proveedor principal la API de GURA y, si falla, la de YOSOYYO.
//   .ig <url>             -> foto o video de Instagram
//   .fb <url>             -> video de Facebook
//   .mf <url>             -> archivo de MediaFire (scraper propio)
//   .spotify <url>        -> audio de Spotify
//   .descargas            -> lista de comandos
import { apiGet, downloadMedia, downloadFirst } from '../lib/yosoyyo.js'
import { buscarYoutube, buscarVarios, descargarAudio, descargarVideo, olvidarDescarga, calentar } from '../lib/gura.js'
import { downloadMediafire, esMediafire } from '../lib/mediafire.js'
import { instagramRespaldo, facebookRespaldo } from '../lib/redes.js'
import { anotarExito, anotarFallo, ordenar } from '../lib/fuentes.js'
import { revisarLimite, LIMITE_DESCARGAS } from '../lib/limites.js'
import { iniciarDescarga, terminarDescarga } from '../lib/descargas-activas.js'
import { esperarRespuesta } from '../lib/esperas.js'
import { contarDescarga } from '../lib/estadisticas.js'
import { sleep } from '../lib/utils.js'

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

const COMANDOS_DESCARGA = new Set(['play', 'mp3', 'play2', 'ig', 'instagram', 'fb', 'facebook', 'mf', 'mediafire', 'spotify'])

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

/** Envia un medio; si WhatsApp rechaza la subida, refresca el enlace y reintenta. */
async function enviarConReintento(ctx, contenido) {
  try {
    return await ctx.reply(contenido)
  } catch (e) {
    if (!/upload failed|Media upload failed/i.test(e?.message ?? '')) throw e
    await ctx.sock.refreshMediaConn?.(true)
    await sleep(1500)
    return ctx.reply(contenido)
  }
}

async function enviarAudio(ctx, media, titulo) {
  const mimetype = media.mimetype.startsWith('audio/') ? media.mimetype : 'audio/mpeg'
  const esPesado = media.size > VIDEO_DOC_BYTES
  try {
    // Un audio enorme como nota de voz hace fallar la subida: va como documento
    if (esPesado) {
      return await enviarConReintento(ctx, {
        document: desdeDisco(media),
        mimetype,
        fileName: nombreArchivo(titulo, extDeMime(mimetype)),
        caption: [
          `🎵 *${titulo}*`,
          `📄 Pesa ${(media.size / MB).toFixed(1)} MB, va como documento.`,
        ].join('\n'),
      })
    }

    await enviarConReintento(ctx, {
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
      return await enviarConReintento(ctx, {
        document: desdeDisco(media),
        mimetype,
        fileName: nombreArchivo(titulo, 'mp4'),
        caption: [caption, `📄 ${motivo}, va como documento.`].filter(Boolean).join('\n'),
      })
    }

    return await enviarConReintento(ctx, {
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
async function youtubeGura(ctx, entrada, tipo, estado, opciones) {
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
  let descargaMedia = downloadMedia(info.enlace, { maxBytes: limite, ...opciones })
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
    if (opciones?.senal?.aborted) throw primerError

    // El enlace guardado en el cache pudo caducar: se pide uno nuevo, una vez
    olvidarDescarga(candidato.url, tipo)
    info = await pedirEnlace()
    titulo = info.titulo || candidato.titulo || titulo
    duracion = info.duracion || candidato.duracion || duracion
    try {
      media = await downloadMedia(info.enlace, { maxBytes: limite, ...opciones })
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
async function youtubeYosoyyo(ctx, entrada, tipo, estado, opciones) {
  const candidatos = await candidatosYoutube(entrada)
  const fallos = []
  let tarjetaEnviada = estado.tarjeta
  const inicio = Date.now()
  const sinTiempo = () => Date.now() - inicio > 240_000

  for (const candidato of candidatos) {
    if (sinTiempo()) break
    for (const clave of ordenar(SCRAPERS.map(claveScraper))) {
      if (sinTiempo()) break
      if (opciones?.senal?.aborted) throw new Error('Descarga cancelada.')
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
        if (opciones?.senal?.aborted) throw new Error('Descarga cancelada.')
        let media = null
        try {
          media = await downloadMedia(enlace.download, {
            maxBytes: tipo === 'audio' ? LIMITE.audio : LIMITE.video,
            ...opciones,
          })
        } catch (e) {
          if (opciones?.senal?.aborted) throw e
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
async function youtube(ctx, entrada, tipo, opciones = {}) {
  const estado = { tarjeta: false }
  const fallos = []

  for (const proveedor of ['gura', 'yosoyyo']) {
    try {
      if (proveedor === 'gura') await youtubeGura(ctx, entrada, tipo, estado, opciones)
      else await youtubeYosoyyo(ctx, entrada, tipo, estado, opciones)
      return
    } catch (e) {
      if (opciones.senal?.aborted) throw e
      fallos.push(e.message)
    }
  }

  throw new Error(
    `No se pudo descargar de YouTube, prueba otra vez en un momento.${fallos.length ? `\n${fallos[0]}` : ''}`,
  )
}

/**
 * Progreso de la descarga: edita el mensaje "Descargando..." cada pocos
 * segundos para no saturar WhatsApp con ediciones.
 */
function creadorProgreso(ctx, aviso) {
  let ultima = 0
  return (bytes, total) => {
    const ahora = Date.now()
    if (!aviso?.key || ahora - ultima < 2500) return
    ultima = ahora
    const mb = (bytes / MB).toFixed(1)
    const pct = total ? ` (${Math.min(100, Math.round((bytes / total) * 100))}%)` : ''
    ctx.sock
      .sendMessage(ctx.chat, {
        text: `⏳ Descargando ${mb} MB${pct}... usa *${ctx.prefix}cancelar* para parar.`,
        edit: aviso.key,
      })
      .catch(() => {})
  }
}

/** Limite por usuario para que una sola persona no acapare las descargas. */
function permitirDescarga(ctx) {
  const max = ctx.config?.descargas?.maxPorUsuario ?? LIMITE_DESCARGAS.max
  const minutos = ctx.config?.descargas?.ventanaMinutos ?? 10
  const limite = revisarLimite(`descargas:${ctx.sender}`, { max, ventanaMs: minutos * 60_000 })
  if (limite.permitido) return null

  const espera = Math.ceil(limite.esperarMs / 60_000)
  return `⏳ Pediste muchas descargas seguidas. Espera *${espera} min* y prueba otra vez.`
}

/** Muestra 3 resultados y espera a que el usuario responda con el numero. */
async function buscarYSeleccionar(ctx, consulta) {
  const lista = await buscarVarios(consulta, 3)
  const opciones = lista
    .map((v, i) => {
      const extras = [v.duracion, v.canal].filter(Boolean).join(' · ')
      return `*${i + 1}.* ${v.titulo}${extras ? `\n   ${extras}` : ''}`
    })
    .join('\n')

  const aviso = await ctx.reply(
    [
      `🔎 *Resultados para "${consulta}"*`,
      '',
      opciones,
      '',
      'Responde con el *numero* para bajar el audio.',
      'Escribe *2 video* (por ejemplo) para bajar el video.',
      'Tienes *60 segundos*. Escribe *cancelar* para salir.',
    ].join('\n'),
  )

  const respuesta = await esperarRespuesta(ctx.chat, ctx.sender, { timeoutMs: 60_000 })
  if (!respuesta) return ctx.reply('⏱️ No elegiste nada. Usa *.buscar* otra vez.')
  if (/^\s*(cancelar|no|salir)\s*$/i.test(respuesta)) return ctx.reply('Ok, no descargo nada.')

  const numero = Number(respuesta.match(/\d+/)?.[0] ?? 0)
  const elegido = lista[numero - 1]
  if (!elegido) return ctx.reply(`Elige un numero del 1 al ${lista.length}.`)

  const tipo = /video/i.test(respuesta) ? 'video' : 'audio'
  const control = iniciarDescarga(ctx.chat)
  try {
    return await youtube(ctx, elegido.url, tipo, {
      senal: control.signal,
      progreso: creadorProgreso(ctx, aviso),
    })
  } finally {
    terminarDescarga(ctx.chat)
  }
}

export default {
  name: 'descargas',
  commands: ['play', 'mp3', 'play2', 'buscar', 'ig', 'instagram', 'fb', 'facebook', 'mf', 'mediafire', 'spotify', 'descargas', 'dl'],
  category: 'download',
  description: 'Descarga audio y video de YouTube, Instagram, Facebook, MediaFire y Spotify',

  // Cada comando con su propia descripcion para el menu
  descriptions: {
    play: 'audio de YouTube',
    mp3: 'igual que play',
    play2: 'video de YouTube',
    buscar: 'elige entre 3 resultados',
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
        `*${ctx.prefix}buscar <texto>* — elige entre 3 resultados`,
        `*${ctx.prefix}cancelar* — corta la descarga en curso`,
        `*${ctx.prefix}ig <link>* — foto o video de Instagram`,
        `*${ctx.prefix}fb <link>* — video de Facebook`,
        `*${ctx.prefix}mf <link>* — archivo de MediaFire`,
        `*${ctx.prefix}spotify <link>* — audio de Spotify`,
      ].join('\n'))
    }

    if (!text) return reply(`Falta el enlace o la busqueda. Usa *${ctx.prefix}descargas* para ver los comandos.`)

    if (command === 'buscar') {
      if (isUrl(text)) return reply('Para un enlace usa *.play*, *.play2*, *.ig*, *.fb* o *.mf*.')
      const bloqueo = permitirDescarga(ctx)
      if (bloqueo) return reply(bloqueo)
      return buscarYSeleccionar(ctx, text)
    }

    if (COMANDOS_DESCARGA.has(command)) {
      const bloqueo = permitirDescarga(ctx)
      if (bloqueo) return reply(bloqueo)
    }

    const aviso = await reply('⏳ Descargando...')
    const control = iniciarDescarga(ctx.chat)
    const opciones = {
      senal: control.signal,
      progreso: creadorProgreso(ctx, aviso),
    }

    try {
      let resultado
      if (command === 'play' || command === 'mp3') resultado = await youtube(ctx, text, 'audio', opciones)
      else if (command === 'play2') resultado = await youtube(ctx, text, 'video', opciones)
      else if (command === 'ig' || command === 'instagram') resultado = await descargarInstagram(ctx, text, opciones)
      else if (command === 'fb' || command === 'facebook') resultado = await descargarFacebook(ctx, text, opciones)
      else if (command === 'mf' || command === 'mediafire') resultado = await descargarMediafire(ctx, text)
      else if (command === 'spotify') resultado = await descargarSpotify(ctx, text, opciones)

      contarDescarga()
      return resultado
    } catch (e) {
      if (control.signal.aborted || /descarga cancelada/i.test(e.message)) {
        return reply('⏹️ Descarga cancelada.')
      }
      return reply(`❌ No se pudo descargar.\n${e.message}`)
    } finally {
      terminarDescarga(ctx.chat)
    }
  },
}

/** Instagram con reintentos y, si la API falla, respaldo del embed publico. */
async function descargarInstagram(ctx, text, opciones) {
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
      if (i < intentos.length - 1) await sleep(2000 * (i + 1))
    }
  }

  if (!info) {
    // Respaldo: la pagina de embed de Instagram trae los enlaces del medio
    const respaldo = await instagramRespaldo(text)
    if (respaldo?.items?.length) {
      info = {
        username: respaldo.username,
        title: respaldo.title,
        media: respaldo.items.map((i) => ({
          type: i.tipo === 'video' ? 'video' : 'image',
          url: i.url,
        })),
      }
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
    const media = await downloadMedia(item.url, {
      maxBytes: esVideo ? LIMITE.video : LIMITE.imagen,
      ...opciones,
    })
    try {
      if (esVideo) await ctx.reply({ video: desdeDisco(media), mimetype: 'video/mp4', caption })
      else await ctx.reply({ image: desdeDisco(media), mimetype: media.mimetype, caption })
      enviados++
    } finally {
      await media.borrar()
    }
  }
  if (!enviados) throw new Error('No se pudo descargar ninguna foto o video.')
}

/** Facebook con respaldo del reproductor publico si la API no da enlaces. */
async function descargarFacebook(ctx, text, opciones) {
  if (!isUrl(text)) throw new Error('Manda un enlace de Facebook.')

  let enlaces = []
  let titulo = ''

  try {
    const info = await apiGet('/api/facebook', { url: text })
    // El endpoint real devuelve { title, media: { video_hd, video_sd } }; la
    // documentacion habla de links.HD/SD, asi que se aceptan los dos formatos.
    enlaces = [
      info?.links?.HD,
      info?.media?.video_hd,
      info?.links?.SD,
      info?.media?.video_sd,
    ].filter((u) => u && u !== 'null')
    titulo = String(info?.title ?? info?.info?.title ?? '').trim()
  } catch {
    // Se intenta el respaldo de abajo
  }

  if (!enlaces.length) {
    const respaldo = await facebookRespaldo(text)
    enlaces = respaldo?.enlaces ?? []
    if (!titulo) titulo = respaldo?.title ?? ''
  }

  if (!enlaces.length) throw new Error('No se encontro video en ese enlace.')

  // A veces el titulo viene vacio o como "Sin titulo"
  const caption = `🎬 *${/^(sin t[ií]tulo|)$/i.test(titulo) ? 'Facebook' : titulo}*`
  const media = await downloadFirst(enlaces, { maxBytes: LIMITE.video, ...opciones })
  return await enviarVideoOAchivo(ctx, media, { titulo: caption.replace(/^🎬 \*|\*$/g, ''), caption })
}

/** MediaFire: scraper propio y descarga a disco. */
async function descargarMediafire(ctx, text) {
  if (!esMediafire(text)) throw new Error('Manda un enlace de MediaFire.')
  const archivo = await downloadMediafire(text)
  try {
    return await ctx.reply({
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

/** Spotify: API, respaldo de YouTube con el embed. */
async function descargarSpotify(ctx, text, opciones) {
  if (!isUrl(text)) throw new Error('Manda un enlace de Spotify.')

  let info = null
  try {
    info = await apiGet('/api/spotifydl', { url: text })
  } catch {
    // La API puede fallar; se intenta el respaldo de abajo
  }

  if (info?.dl) {
    const media = await downloadMedia(info.dl, { maxBytes: LIMITE.audio, ...opciones })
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
  if (track) return await youtube(ctx, [track.cancion, track.artista].filter(Boolean).join(' '), 'audio', opciones)

  throw new Error('La API no pudo descargar ese track de Spotify.')
}
