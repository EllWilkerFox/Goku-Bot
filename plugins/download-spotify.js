// Plugin .spotify / .sp: baja el audio real de una cancion de Spotify.
// Antes se usaba el endpoint de Spotify de la API de Wilker, pero ese bajaba
// audios del catalogo libre de Audius que muchas veces no eran la cancion
// (ejemplo: "222" de Yan Block bajaba "222" de oshi). Ahora se lee el titulo
// y los artistas del enlace de Spotify y se descarga el audio desde YouTube
// con el mismo motor de .play.
import { youtube } from './descargas.js'
import { buscarVarios } from '../lib/gura.js'

const TIMEOUT = 20000
const MALAS = /\b(letra|lyrics?|slowed|reverb|sped up|speed up|clean|instrumental|karaoke)\b/i

const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

function palabras(s) {
  return norm(s)
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 1)
}

/** Elige el video de YouTube que mas coincide con la cancion (evita letras/slowed). */
function mejorCandidato(lista, titulo, artistas) {
  const tit = palabras(titulo)
  const aut = artistas.map(norm)
  const puntaje = (v) => {
    const t = norm(v?.titulo)
    const canal = norm(v?.canal)
    let p = 0
    if (MALAS.test(t)) p -= 10
    for (const w of tit) if (t.includes(w)) p += 2
    for (const a of aut) if (t.includes(a) || canal.includes(a)) p += 2
    if (aut.some((a) => canal === a)) p += 3
    return p
  }
  return [...lista].sort((a, b) => puntaje(b) - puntaje(a))[0]
}

const isUrl = (s) => /^https?:\/\//i.test(s)

function idDeTrack(texto) {
  const s = String(texto || '').trim()
  const m =
    s.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]+)/i) ||
    s.match(/spotify:track:([A-Za-z0-9]+)/i)
  return m ? m[1] : null
}

async function datosTrack(idTrack) {
  const url = `https://open.spotify.com/track/${idTrack}`
  const headers = { 'User-Agent': 'Mozilla/5.0' }

  const [resOembed, resEmbed] = await Promise.all([
    fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(TIMEOUT),
      headers: { ...headers, accept: 'application/json' },
    }).catch(() => null),
    fetch(`https://open.spotify.com/embed/track/${idTrack}`, {
      signal: AbortSignal.timeout(TIMEOUT),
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

    const aviso = await reply('⏳ Descargando...')
    const editar = (contenido) =>
      sock.sendMessage(chat, { ...contenido, edit: aviso?.key }, { quoted: ctx.m }).catch(() => {})

    try {
      await editar({ text: '🔎 Leyendo la cancion de Spotify...' })
      const track = await datosTrack(idTrack)
      const titulo = track.titulo || 'Spotify Track'
      const autor = track.artistas.join(', ')
      if (!track.titulo) throw new Error('No se pudo leer la cancion de Spotify.')

      await editar({
        text: `🎵 *${titulo}*${autor ? `\n👤 ${autor}` : ''}\n⏳ Buscando y bajando el audio...`,
      })

      // Busca en YouTube y elige la version que mas coincide con la cancion.
      const consulta = `${titulo} ${autor}`.trim()
      const lista = await buscarVarios(consulta, 8).catch(() => [])
      const elegido = lista.length ? mejorCandidato(lista, titulo, track.artistas) : null

      if (elegido?.titulo) {
        await editar({
          text: [
            `🎵 *${titulo}*`,
            autor ? `👤 ${autor}` : '',
            `🎬 ${elegido.titulo}`,
            '⏳ Bajando el audio...',
          ]
            .filter(Boolean)
            .join('\n'),
        })
      }

      // Descarga el audio real de la cancion desde YouTube (motor de .play).
      await youtube(ctx, elegido?.url || consulta, 'audio', { tarjeta: false })

      await editar({
        text: [
          '🎧 *SPOTIFY*',
          `🎵 *${titulo}*`,
          autor ? `👤 ${autor}` : '',
          track.url,
        ]
          .filter(Boolean)
          .join('\n'),
      })
    } catch (e) {
      await editar({ text: `❌ No se pudo descargar.\n${e.message}` })
    }
  },
}
