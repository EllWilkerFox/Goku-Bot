// Plugin "Spotify Download": .spdl <enlace de Spotify>
// Usa la API de Wilker: /api/download/spotify?apikey=...&url=...
// Devuelve el audio emparejado del catalogo libre (Audius) que da la API.
import { downloadMedia } from '../lib/yosoyyo.js'
import { sleep } from '../lib/utils.js'

const API_BASE = 'https://api-wilker.onrender.com'
const API = `${API_BASE}/api/download/spotify`
const API_KEY = 'wilk_dvwilker2011v'

const MB = 1024 * 1024
const LIMITE = 100 * MB
const LIMITE_AUDIO = 60 * MB

// Mantiene despierta la API (el plan gratis duerme y tarda ~50s en contestar).
async function despertar() {
  try {
    await fetch(API_BASE, { signal: AbortSignal.timeout(15_000) })
  } catch {}
}
despertar()
setInterval(despertar, 10 * 60_000).unref?.()

const esSpotify = (s) =>
  /^https?:\/\/([a-z0-9-]+\.)*spotify\.com\/(intl-[a-z]{2}\/)?(track|album|playlist|episode)\//i.test(
    String(s).trim()
  )

const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }

async function pedir(url) {
  const query = new URLSearchParams({ apikey: API_KEY, url }).toString()
  const res = await fetch(`${API}?${query}`, {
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
    throw new Error(data?.error || data?.message || 'La API no devolvio datos de ese enlace.')
  }
  return data.result ?? data
}

function nombreArchivo(titulo, ext = 'mp3') {
  const limpio = String(titulo || 'spotify')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'spotify'}.${ext}`
}

function enlacesAudio(info) {
  const m = info?.matched
  const lista = [m?.download_url, m?.stream_url].filter(Boolean)
  return [...new Set(lista)].map((u) => (/^https?:\/\//i.test(u) ? u : `${API_BASE}${u}`))
}

async function bajarAudio(enlaces) {
  let ultimoError = null
  for (const enlace of enlaces) {
    try {
      return await downloadMedia(enlace, { maxBytes: LIMITE })
    } catch (e) {
      ultimoError = e
    }
  }
  throw ultimoError || new Error('No se pudo descargar el audio.')
}

const mimetypeAudio = (media) =>
  media.mimetype.startsWith('audio/') ? media.mimetype : 'audio/mpeg'

function extDeMime(mime) {
  if (/mpeg|mp3/.test(mime)) return 'mp3'
  if (/mp4|m4a/.test(mime)) return 'm4a'
  if (/ogg/.test(mime)) return 'ogg'
  if (/wav/.test(mime)) return 'wav'
  return 'mp3'
}

export default {
  name: 'spotifydl',
  commands: ['spotifydl', 'spdl', 'spd'],
  category: 'download',
  description: 'Descarga el audio de una cancion de Spotify',
  descriptions: {
    spotifydl: 'audio de Spotify con la API de Wilker',
    spdl: 'igual que spotifydl',
    spd: 'igual que spotifydl',
  },

  async run(ctx) {
    const { reply, text, prefix } = ctx
    const entrada = String(text || '').trim()

    if (!entrada) {
      return reply(
        [
          '🎧 *SPOTIFY DOWNLOAD*',
          '',
          `Uso: *${prefix}spdl <enlace de Spotify>*`,
          `Ejemplo: *${prefix}spdl https://open.spotify.com/track/3bp6VjYqCgTQiOZSVWTl92*`,
        ].join('\n')
      )
    }

    if (!esSpotify(entrada)) return reply('❌ Manda un enlace valido de Spotify (track, album o playlist).')

    // La API tarda; se pide mientras sale el aviso.
    const promesa = pedir(entrada)
    promesa.catch(() => {})
    const aviso = await reply('🎧 Buscando la cancion en Spotify...')

    let info
    try {
      info = await promesa
    } catch (e) {
      return reply(`❌ No se pudo descargar de Spotify.\n${e.message}`)
    }

    const enlaces = enlacesAudio(info)
    if (!enlaces.length) {
      return reply('❌ La API no devolvio el audio de ese enlace.')
    }

    const editar = (texto) =>
      ctx.sock
        .sendMessage(ctx.chat, { text: texto, edit: aviso?.key }, { quoted: ctx.m })
        .catch(() => {})

    await editar('⬇️ Descargando el audio de Spotify...')

    let media = null
    let ultimoError = null
    for (let intento = 0; intento < 3 && !media; intento++) {
      try {
        media = await bajarAudio(enlaces)
      } catch (e) {
        ultimoError = e
        if (intento < 2) await sleep(1500 * (intento + 1))
      }
    }

    if (!media) {
      return reply(`❌ No se pudo descargar el audio de Spotify.\n${ultimoError?.message || ''}`)
    }

    const titulo = String(info.title || info.matched?.title || 'Spotify').trim()
    const artista = String(info.artist || info.matched?.artist || '').trim()
    const caption = [
      '🎧 *SPOTIFY*',
      `🎵 ${titulo}`,
      artista ? `👤 ${artista}` : '',
      info.type === 'track' ? '' : `💿 ${info.type}`,
      info.spotifyUrl || entrada,
      info.matched ? 'ℹ️ Audio del catalogo libre (Audius).' : '',
    ]
      .filter(Boolean)
      .join('\n')

    const mimetype = mimetypeAudio(media)
    const archivo = nombreArchivo(artista ? `${titulo} - ${artista}` : titulo, extDeMime(mimetype))
    const pesado = media.size > LIMITE_AUDIO

    try {
      await editar(pesado ? '📤 Enviando el audio como documento...' : '📤 Enviando el audio...')
      if (pesado) {
        await ctx.reply({
          document: { url: media.path },
          mimetype,
          fileName: archivo,
          caption: `${caption}\n📄 Pesa mas de ${Math.round(LIMITE_AUDIO / MB)} MB, va como documento.`,
        })
      } else {
        await ctx.reply({
          audio: { url: media.path },
          mimetype,
          ptt: false,
          fileName: archivo,
        })
        await reply(caption)
      }
      await editar('✅ Listo: audio de Spotify enviado.')
    } catch (e) {
      await editar('❌ No se pudo enviar el audio de Spotify.')
      throw e
    } finally {
      await media.borrar().catch(() => {})
    }
  },
}
