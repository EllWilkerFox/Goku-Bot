import axios from 'axios'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createWriteStream } from 'node:fs'

const API_URL = 'https://api-wilker.onrender.com/api/download/spotify'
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
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: DESCARGA_TIMEOUT,
    maxContentLength: 200 * 1024 * 1024,
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'x-api-key': API_KEY,
    },
  })
  await new Promise((resolve, reject) => {
    const stream = res.data.pipe(createWriteStream(destino))
    stream.on('finish', resolve)
    stream.on('error', reject)
  })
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
      const res = await axios.get(API_URL, {
        params: { apikey: API_KEY, url: text },
        headers: { 'x-api-key': API_KEY, 'User-Agent': 'Mozilla/5.0' },
        timeout: TIMEOUT,
        validateStatus: () => true,
      })

      if (res.status !== 200 || !res.data?.status) {
        const msg = res.data?.error || res.data?.message || `HTTP ${res.status}`
        throw new Error(msg)
      }

      const resultado = res.data.result || res.data

      const enlaceAudio =
        resultado.dl ||
        resultado.download_url ||
        resultado.downloadUrl ||
        resultado.url ||
        resultado.audio

      const titulo =
        resultado.title ||
        resultado.titulo ||
        resultado.name ||
        'Spotify Track'

      const autor = resultado.author || resultado.artist || resultado.artista || null

      if (!enlaceAudio) {
        throw new Error('La API no devolvió un enlace de descarga.')
      }

      const tmp = path.join(os.tmpdir(), `spotify-${Date.now()}.mp3`)
      archivos.push(tmp)

      const size = await descargarArchivo(enlaceAudio, tmp)

      await enviarAudio(ctx, tmp, 'audio/mpeg', titulo, size)
      archivos.length = 0

      await sock.sendMessage(chat, {
        text: [
          '🎧 *SPOTIFY*',
          `🎵 *${titulo}*`,
          autor ? `👤 ${autor}` : '',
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