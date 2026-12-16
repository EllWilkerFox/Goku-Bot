// Plugin .spotify / .sp: baja el audio de una cancion de Spotify.
// Usa el endpoint de descarga de Spotify de la API de Wilker (que ya devuelve
// el audio real) y muestra la portada (FT) de la cancion.
import { downloadMedia } from '../lib/yosoyyo.js'

const API_BASE = 'https://api-wilker.onrender.com'
const API_KEY = 'wilk_dvwilker2011v'
const ENDPOINT = `${API_BASE}/api/download/spotify`
const TIMEOUT = 90000

const MB = 1024 * 1024

const isUrl = (s) => /^https?:\/\//i.test(s)

function idDeTrack(texto) {
  const s = String(texto || '').trim()
  const m =
    s.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]+)/i) ||
    s.match(/spotify:track:([A-Za-z0-9]+)/i)
  return m ? m[1] : null
}

/** Lee titulo, artistas y portada del enlace de Spotify (oEmbed + embed). */
async function datosTrack(idTrack) {
  const url = `https://open.spotify.com/track/${idTrack}`
  const headers = { 'User-Agent': 'Mozilla/5.0' }

  const [resOembed, resEmbed] = await Promise.all([
    fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(20000),
      headers: { ...headers, accept: 'application/json' },
    }).catch(() => null),
    fetch(`https://open.spotify.com/embed/track/${idTrack}`, {
      signal: AbortSignal.timeout(20000),
      headers,
    }).catch(() => null),
  ])

  let titulo = null
  let imagen = null
  if (resOembed?.ok) {
    const data = await resOembed.json().catch(() => null)
    titulo = data?.title || null
    imagen = data?.thumbnail_url || null
  }

  const artistas = []
  if (resEmbed?.ok) {
    const html = await resEmbed.text().catch(() => '')
    const re = /"name":"([^"]+)","uri":"spotify:artist:/g
    let m
    while ((m = re.exec(html)) && artistas.length < 4) {
      const nombre = m[1].replace(/\\u0026/g, '&').replace(/\\(.)/g, '$1')
      if (!artistas.includes(nombre)) artistas.push(nombre)
    }
  }

  return { titulo, artistas, imagen, url }
}

/** Pide el audio a la API de Wilker. */
async function apiSpotify(urlTrack) {
  const params = new URLSearchParams({ apikey: API_KEY, url: urlTrack })
  const res = await fetch(`${ENDPOINT}?${params.toString()}`, {
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT),
    headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' },
  })

  const texto = await res.text()
  let data = null
  try {
    data = JSON.parse(texto)
  } catch {}

  if (!res.ok) throw new Error(data?.error || data?.message || `La API respondio HTTP ${res.status}.`)
  if (!data || data.status === false) throw new Error(data?.error || data?.message || 'La API no devolvio datos.')
  return data.result ?? data
}

export default {
  name: 'spotify',
  commands: ['spotify', 'sp'],
  category: 'download',
  description: 'Descarga el audio de una cancion de Spotify',

  descriptions: {
    spotify: 'audio de Spotify',
    sp: 'igual que spotify',
  },

  async run(ctx) {
    const { text, reply, sock, chat } = ctx

    if (!text) {
      return reply(
        [
          '🎧 *SPOTIFY*',
          '',
          `Uso: *${ctx.prefix}spotify <link>*`,
          'Ejemplo: *.spotify https://open.spotify.com/track/xxxx*',
        ].join('\n')
      )
    }

    if (!isUrl(text)) return reply('Manda un enlace de Spotify.')

    const idTrack = idDeTrack(text)
    if (!idTrack) return reply('Manda el enlace de una *cancion* de Spotify (open.spotify.com/track/...).')

    const urlTrack = `https://open.spotify.com/track/${idTrack}`

    const aviso = await reply('⏳ Descargando...')
    const editar = (contenido) =>
      sock.sendMessage(chat, { ...contenido, edit: aviso?.key }, { quoted: ctx.m }).catch(() => {})

    try {
      await editar({ text: '🔎 Leyendo la cancion de Spotify...' })

      const [track, api] = await Promise.all([
        datosTrack(idTrack).catch(() => ({ titulo: null, artistas: [], imagen: null, url: urlTrack })),
        apiSpotify(urlTrack),
      ])

      const titulo = track.titulo || api?.title || 'Spotify Track'
      const artistas = track.artistas.length ? track.artistas : (api?.artist ? [api.artist] : [])
      const autor = artistas.join(', ')
      const imagen = track.imagen || api?.thumbnail || null

      if (!api?.download_url) throw new Error('La API no devolvio un enlace de descarga.')

      // Primero la portada (FT) con el texto; el audio va despues.
      if (imagen) {
        await ctx.reply({ image: { url: imagen }, caption: `🎧 *SPOTIFY*\n🎵 *${titulo}*${autor ? `\n👤 ${autor}` : ''}\n${urlTrack}` }).catch(() => {})
      } else {
        await ctx.reply(`🎧 *SPOTIFY*\n🎵 *${titulo}*${autor ? `\n👤 ${autor}` : ''}\n${urlTrack}`).catch(() => {})
      }

      // Envia el audio directo desde la URL de la API (mas rapido, sin descargar a disco).
      try {
        await ctx.reply({
          audio: { url: api.download_url },
          mimetype: 'audio/mpeg',
          ptt: false,
          fileName: `${titulo}.mp3`,
        })
      } catch {
        // Si el envio directo falla, se descarga a disco y se envia.
        const media = await downloadMedia(api.download_url, { maxBytes: 100 * MB })
        try {
          const mimetype = media.mimetype.startsWith('audio/') ? media.mimetype : 'audio/mpeg'
          await ctx.reply({
            audio: { url: media.path },
            mimetype,
            ptt: false,
            fileName: `${titulo}.mp3`,
          })
        } finally {
          await media.borrar().catch(() => {})
        }
      }

      await editar({ text: `✅ Listo: *${titulo}*` })
    } catch (e) {
      await editar({ text: `❌ No se pudo descargar.\n${e.message}` })
    }
  },
}
