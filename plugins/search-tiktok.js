// Plugin "TikTok Search": .tts <texto>
// Busca videos en TikTok con la API de Wilker y envia los 4 primeros juntos
// en un solo album de WhatsApp (no como mensajes sueltos).
// Los resultados que traen download_url se descargan directo; si no, se pide
// el enlace al endpoint de descarga de TikTok.
import { downloadMedia } from '../lib/yosoyyo.js'
import { sleep } from '../lib/utils.js'

const API_BASE = 'https://api-wilker.onrender.com'
const API_KEY = 'wilk_dvwilker2011v'
const BUSCAR = `${API_BASE}/api/search/tiktok`
const DESCARGAR = `${API_BASE}/api/download/tiktok`

const MB = 1024 * 1024
const LIMITE = 100 * MB
const LIMITE_VIDEO = 60 * MB
const CANTIDAD = 4

// Despierta la API (Render duerme y tarda ~50s en contestar la primera vez).
async function despertar() {
  try {
    await fetch(API_BASE, { signal: AbortSignal.timeout(15_000) })
  } catch {}
}
despertar()
setInterval(despertar, 10 * 60_000).unref?.()

const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }

async function pedirJSON(url, params) {
  const query = new URLSearchParams({ apikey: API_KEY, ...params }).toString()
  const res = await fetch(`${url}?${query}`, {
    redirect: 'follow',
    signal: AbortSignal.timeout(90_000),
    headers,
  })

  const texto = await res.text()
  let data = null
  try {
    data = JSON.parse(texto)
  } catch {}

  if (!res.ok) throw new Error(data?.error || data?.message || `La API respondio HTTP ${res.status}.`)
  if (!data || data.status === false) {
    throw new Error(data?.error || data?.message || 'La API no devolvio datos.')
  }
  return data.result ?? data
}

const buscar = (q) => pedirJSON(BUSCAR, { q })
const enlaceDirecto = (url) => pedirJSON(DESCARGAR, { url })

function palabras(q) {
  return String(q)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 1)
}

/** Cuenta cuantas palabras de la busqueda aparecen en el titulo/autor. */
function relevancia(video, terminos) {
  if (!terminos.length) return 0
  const texto = `${video?.title ?? ''} ${video?.author?.username ?? ''}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  return terminos.reduce((n, p) => n + (texto.includes(p) ? 1 : 0), 0)
}

/** Deja la busqueda ordenada: primero lo que mas coincide con lo pedido. */
function ordenar(videos, consulta) {
  const terminos = palabras(consulta)
  return [...videos]
    .map((v, i) => ({ v, i, puntos: relevancia(v, terminos) }))
    .sort((a, b) => b.puntos - a.puntos || a.i - b.i)
    .map((x) => x.v)
}

function tituloLimpio(video) {
  const crudo = String(video?.title || '').replace(/\s+/g, ' ').trim()
  const limpio = crudo.replace(/\s+created by\s+.*$/i, '').trim()
  return limpio || crudo || 'Video de TikTok'
}

function enlacesDe(info) {
  const lista = [
    info?.download_url,
    info?.video?.no_watermark,
    info?.video?.hd,
    info?.video?.watermark,
    ...(Array.isArray(info?.video?.variants) ? info.video.variants.map((v) => v?.url) : []),
  ]
  return [...new Set(lista.filter((u) => u && u !== 'null'))]
}

function nombreArchivo(titulo) {
  const limpio = String(titulo || 'tiktok')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'tiktok'}.mp4`
}

/** Baja el primer enlace que funcione. */
async function bajarVideo(enlaces) {
  const errores = []
  for (const enlace of enlaces.slice(0, 3)) {
    try {
      return await downloadMedia(enlace, { maxBytes: LIMITE })
    } catch (e) {
      errores.push(e.message)
    }
  }
  throw new Error(errores[0] || 'No se pudo descargar el video.')
}

/**
 * Baja el video de un resultado. Si la busqueda no trae enlace o el enlace
 * falla (TikTok a veces da 403), pide uno nuevo al endpoint de descarga.
 */
async function bajarResultado(video) {
  const directos = enlacesDe(video)
  if (directos.length) {
    try {
      return await bajarVideo(directos)
    } catch {}
  }
  let ultimoError = null
  for (let intento = 0; intento < 3; intento++) {
    try {
      const info = await enlaceDirecto(video.url)
      return await bajarVideo(enlacesDe(info))
    } catch (e) {
      ultimoError = e
      // TikTok a veces bloquea por unos segundos si se piden varios seguidos
      await sleep(1500 * (intento + 1))
    }
  }
  throw ultimoError || new Error('No se pudo descargar el video.')
}

const mimetypeVideo = (media) =>
  media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4'

async function enviarSuelto(ctx, media, caption, titulo) {
  const mimetype = mimetypeVideo(media)
  if (media.size > LIMITE_VIDEO) {
    return await ctx.reply({
      document: { url: media.path },
      mimetype,
      fileName: nombreArchivo(titulo),
      caption: `${caption}\n📄 Pesa mas de ${Math.round(LIMITE_VIDEO / MB)} MB, va como documento.`,
    })
  }
  return await ctx.reply({ video: { url: media.path }, mimetype, caption })
}

/** Manda todos los videos juntos en un album (una sola tarjeta agrupada). */
async function enviarAlbum(ctx, items) {
  return await ctx.sock.sendMessage(
    ctx.chat,
    {
      album: items.map((item) => ({
        video: { url: item.media.path },
        mimetype: mimetypeVideo(item.media),
        caption: item.caption,
      })),
    },
    { quoted: ctx.m }
  )
}

export default {
  name: 'tiktoksearch',
  commands: ['tts', 'tiktoksearch', 'ttsearch'],
  category: 'download',
  description: 'Busca videos de TikTok y envia los 4 primeros juntos',
  descriptions: {
    tts: 'busca en TikTok y envia 4 videos juntos',
    tiktoksearch: 'igual que tts',
    ttsearch: 'igual que tts',
  },

  async run(ctx) {
    const { reply, text, prefix } = ctx
    const consulta = String(text || '').trim()

    if (!consulta) {
      return reply(
        [
          '🔎 *BUSCAR EN TIKTOK*',
          '',
          `Uso: *${prefix}tts <busqueda>*`,
          `Ejemplo: *${prefix}tts yan block 222*`,
          '',
          `Te envio los ${CANTIDAD} videos que mas coinciden, juntos en un album.`,
        ].join('\n')
      )
    }

    // La API tarda; el aviso sale mientras busca.
    const promesa = buscar(consulta)
    promesa.catch(() => {})
    const aviso = await reply(`🔎 Buscando *${consulta}* en TikTok...`)

    let videos
    try {
      const res = await promesa
      videos = Array.isArray(res) ? res : (res?.videos ?? [])
    } catch (e) {
      return reply(`❌ No se pudo buscar en TikTok.\n${e.message}`)
    }

    const elegidos = ordenar(videos.filter((v) => v?.url), consulta).slice(0, CANTIDAD)
    if (!elegidos.length) {
      return reply(`❌ No encontre videos de *${consulta}* en TikTok.`)
    }

    const editar = (texto) =>
      ctx.sock
        .sendMessage(ctx.chat, { text: texto, edit: aviso?.key }, { quoted: ctx.m })
        .catch(() => {})

    await editar(`🔎 *${consulta}*\nBajando ${elegidos.length} videos de TikTok...`)

    // Primero se bajan todos; despues se mandan juntos en un solo album.
    const listos = []
    const fallos = []

    for (const [i, video] of elegidos.entries()) {
      await editar(`🔎 *${consulta}*\nBajando video ${i + 1} de ${elegidos.length}...`)
      const titulo = tituloLimpio(video)
      const autor = video?.author?.username ? `@${video.author.username}` : ''
      const caption = [
        `🎵 *TikTok ${i + 1}/${elegidos.length}*`,
        `📝 ${titulo}`,
        autor ? `👤 ${autor}` : '',
        video.url,
      ]
        .filter(Boolean)
        .join('\n')

      try {
        const media = await bajarResultado(video)
        listos.push({ media, caption, titulo })
      } catch (e) {
        fallos.push(`${titulo.slice(0, 40)}: ${e.message}`)
      }
    }

    try {
      if (!listos.length) {
        return await errorSinVideos(ctx, consulta, fallos)
      }

      await editar(`🔎 *${consulta}*\nEnviando ${listos.length} videos de TikTok...`)

      let enviadoAlbum = false
      if (listos.length >= 2) {
        try {
          await enviarAlbum(ctx, listos)
          enviadoAlbum = true
        } catch (e) {
          // Si el telefono no acepta el album, se mandan de a uno y con pausa
          console.log('[tts] album fallo, envio separado:', e?.message)
        }
      }

      if (!enviadoAlbum) {
        for (const [i, item] of listos.entries()) {
          if (i > 0) await sleep(3000)
          await enviarSuelto(ctx, item.media, item.caption, item.titulo)
        }
      }

      await editar(`✅ Listo: ${listos.length} videos de *${consulta}*.`)
    } finally {
      for (const item of listos) {
        await item.media.borrar().catch(() => {})
      }
    }
  },
}

function errorSinVideos(ctx, consulta, fallos) {
  return ctx.reply(
    [
      `❌ No se pudo enviar ningun video de *${consulta}*.`,
      fallos.length ? fallos[0] : '',
      'Prueba otra vez en un momento.',
    ]
      .filter(Boolean)
      .join('\n')
  )
}
