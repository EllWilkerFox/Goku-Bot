import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const API_URL = 'https://api-wilker.onrender.com/api/download/spotify'
const API_BASE = 'https://api-wilker.onrender.com'
const API_KEY = 'wilk_dvwilker2011v'
const TIMEOUT = 45000
const DESCARGA_TIMEOUT = 90000

const MB = 1024 * 1024
const VIDEO_DOC_BYTES = 60 * MB

const isUrl = (s) => /^https?:\/\//i.test(s)

function nombreArchivo(titulo, ext = 'mp3') {
  const limpio = String(titulo || 'spotify')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'spotify'}.${ext}`
}

function extDeMime(mime = '') {
  if (/mpeg|mp3/.test(mime)) return 'mp3'
  if (/mp4|m4a/.test(mime)) return 'm4a'
  if (/webm/.test(mime)) return 'webm'
  if (/ogg/.test(mime)) return 'ogg'
  if (/wav/.test(mime)) return 'wav'
  return 'mp3'
}

async function descargarArchivo(url, destino) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(DESCARGA_TIMEOUT),
    headers: { 'User-Agent': 'Mozilla/5.0' },
  })
  if (!res.ok) throw new Error(`No se pudo descargar el archivo (HTTP ${res.status}).`)
  if (!res.body) throw new Error('La descarga vino vacía.')
  await pipeline(Readable.fromWeb(res.body), createWriteStream(destino))
  const stat = await fs.stat(destino)
  if (stat.size < 1000) throw new Error('Archivo vacío o corrupto.')
  return stat.size
}

async function enviarAudio(ctx, ruta, mimetype, titulo, size) {
  const mt = mimetype?.startsWith('audio/') ? mimetype : 'audio/mpeg'
  const esPesado = size > VIDEO_DOC_BYTES
  try {
    if (esPesado) {
      return await ctx.reply({
        document: { url: ruta },
        mimetype: mt,
        fileName: nombreArchivo(titulo, extDeMime(mt)),
        caption: [
          `🎧 *${titulo}*`,
          `📄 Pesa ${(size / MB).toFixed(1)} MB, va como documento.`,
        ].join('\n'),
      })
    }

    await ctx.reply({
      audio: { url: ruta },
      mimetype: mt,
      ptt: false,
      fileName: nombreArchivo(titulo, extDeMime(mt)),
    })
  } finally {
    await fs.unlink(ruta).catch(() => {})
  }
}

export default {
  name: 'spotify',
  commands: ['spotify', 'sp'],
  category: 'download',
  description: 'Descarga audio de Spotify',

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

    const aviso = await reply('⏳ Descargando...')
    const archivos = []

    try {
      const query = new URLSearchParams({ apikey: API_KEY, url: text }).toString()
      const res = await fetch(`${API_URL}?${query}`, {
        redirect: 'follow',
        signal: AbortSignal.timeout(TIMEOUT),
        headers: { 'User-Agent': 'Mozilla/5.0', accept: 'application/json' },
      })

      const texto = await res.text()
      let data = null
      try {
        data = JSON.parse(texto)
      } catch {}

      if (res.status !== 200 || !data?.status) {
        const msg = data?.error || data?.message || `HTTP ${res.status}`
        throw new Error(msg)
      }

      const resultado = data.result || data
      const matched = resultado.matched || {}

      // La API devuelve el audio en result.matched (a veces como ruta relativa).
      const enlaces = [
        matched.download_url,
        matched.stream_url,
        resultado.dl,
        resultado.download_url,
        resultado.downloadUrl,
        resultado.url,
        resultado.audio,
      ]
        .filter(Boolean)
        .map((u) => (/^https?:\/\//i.test(u) ? u : `${API_BASE}${u}`))
      const enlaceAudio = [...new Set(enlaces)][0]

      const titulo =
        resultado.title ||
        resultado.titulo ||
        resultado.name ||
        matched.title ||
        'Spotify Track'

      const autor =
        resultado.author ||
        resultado.artist ||
        resultado.artista ||
        matched.artist ||
        null

      if (!enlaceAudio) {
        throw new Error('La API no devolvió un enlace de descarga.')
      }

      const tmp = path.join(os.tmpdir(), `spotify-${Date.now()}.mp3`)
      archivos.push(tmp)

      let size = null
      let ultimoError = null
      for (const enlace of [...new Set(enlaces)]) {
        try {
          size = await descargarArchivo(enlace, tmp)
          break
        } catch (e) {
          ultimoError = e
        }
      }
      if (size === null) throw ultimoError || new Error('No se pudo descargar el audio.')

      await enviarAudio(ctx, tmp, 'audio/mpeg', autor ? `${titulo} - ${autor}` : titulo, size)
      archivos.length = 0

      await sock.sendMessage(chat, {
        text: [
          '🎧 *SPOTIFY*',
          `🎵 *${titulo}*`,
          autor ? `👤 ${autor}` : '',
          resultado.spotifyUrl || text,
          matched.source ? `ℹ️ Audio de ${matched.source}.` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        edit: aviso.key,
      })
    } catch (e) {
      await sock
        .sendMessage(chat, {
          text: `❌ No se pudo descargar.\n${e.message}`,
          edit: aviso.key,
        })
        .catch(() => {})
    } finally {
      for (const f of archivos) {
        await fs.unlink(f).catch(() => {})
      }
    }
  },
}