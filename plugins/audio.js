import axios from 'axios'
import ytSearch from 'yt-search'
import { pipeline } from 'node:stream/promises'
import { createWriteStream } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

const API_URL = 'https://api-wilker.onrender.com/api/download/ytmp3'
const API_KEY = 'wilk_dvwilker2011v'
const TIMEOUT = 45000
const DESCARGA_TIMEOUT = 60000

const cache = new Map()
const CACHE_TTL = 10 * 60 * 1000

function esEnlaceYT(texto) {
  return /(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/[^\s]+/i.test(texto)
}

function esIDValido(texto) {
  return /^[a-zA-Z0-9_-]{11}$/.test(texto.trim())
}

function obtenerEnlaceYT(texto) {
  const match = texto.match(/(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/[^\s]+/i)
  return match ? match[0] : null
}

function formatearDuracion(seg) {
  if (!seg || isNaN(seg)) return null
  const m = Math.floor(seg / 60)
  const s = seg % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

async function buscarEnYouTube(texto) {
  const key = texto.toLowerCase().trim()
  const ahora = Date.now()

  const enCache = cache.get(key)
  if (enCache && ahora - enCache.ts < CACHE_TTL) return enCache.videoId

  const r = await ytSearch(texto)
  if (!r?.videos?.length) throw new Error('No se encontró ninguna canción con ese nombre.')

  const videoId = r.videos[0].videoId
  cache.set(key, { videoId, ts: ahora })
  return videoId
}

async function descargarAudioRapido(url) {
  const tmp = path.join(os.tmpdir(), `audio-${Date.now()}.mp3`)
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: DESCARGA_TIMEOUT,
    maxContentLength: 100 * 1024 * 1024,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
      Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.8',
      'Accept-Encoding': 'identity',
    },
  })
  await pipeline(res.data, createWriteStream(tmp))
  const stat = await fs.stat(tmp)
  if (stat.size < 1000) {
    await fs.unlink(tmp).catch(() => {})
    throw new Error('Archivo vacío o corrupto.')
  }
  return { tmp, size: stat.size }
}

export default {
  name: 'audio',
  commands: ['audio', 'mp3', 'ytmp3'],
  category: 'download',
  description: 'Descarga el audio (MP3) de YouTube como documento',

  async run({ sock, chat, m, reply, args }) {
    const texto = (args || []).join(' ').trim()

    if (!texto) {
      return reply(
        [
          '🎵 *DESCARGAR AUDIO*',
          '',
          'Uso: *.audio <nombre, enlace o ID>*',
          'Ejemplo:',
          '┃ *.audio hola remix*',
          '┃ *.audio https://youtu.be/dQw4w9WgXcQ*',
          '┃ *.audio n0nKRNAccKc*',
        ].join('\n')
      )
    }

    let enviado = null
    try {
      enviado = await sock.sendMessage(
        chat,
        { text: '🔎 *Buscando la canción...*' },
        { quoted: m }
      )
    } catch {}

    const actualizar = async (nuevoTexto) => {
      if (!enviado) return
      try {
        await sock.sendMessage(chat, { text: nuevoTexto, edit: enviado.key })
      } catch {}
    }

    let tmpFile = null

    try {
      let consulta = null
      let directo = false

      if (esEnlaceYT(texto)) {
        consulta = obtenerEnlaceYT(texto)
        directo = true
      } else if (esIDValido(texto)) {
        consulta = texto
        directo = true
      } else {
        consulta = await buscarEnYouTube(texto)
      }

      await actualizar(
        directo ? '⬇️ *Obteniendo enlace...*' : '⬇️ *Encontrado, obteniendo enlace...*'
      )

      const res = await axios.get(API_URL, {
        params: { apikey: API_KEY, url: consulta },
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: TIMEOUT,
        validateStatus: () => true,
      })

      if (res.status !== 200 || !res.data?.status) {
        const msg = res.data?.message || res.data?.error || `HTTP ${res.status}`
        throw new Error(msg)
      }

      const resultado = res.data.result
      if (!resultado?.download_url) {
        throw new Error('La API no devolvió un enlace de descarga.')
      }

      await actualizar('📥 *Descargando audio...*')

      const { tmp, size } = await descargarAudioRapido(resultado.download_url)
      tmpFile = tmp

      const titulo = resultado.title || 'Audio de YouTube'
      const autor = resultado.uploader || null
      const duracion = formatearDuracion(resultado.duration)
      const pesoMB = (size / 1024 / 1024).toFixed(2)
      const nombreArchivo = (resultado.fileName || `${titulo}.mp3`).replace(/[/\\?%*:|"<>]/g, '-')

      const caption = [
        '🎵 *AUDIO DESCARGADO*',
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        `┃ 🎧 Título: *${titulo}*`,
        autor ? `┃ 👤 Autor: *${autor}*` : '',
        duracion ? `┃ ⏱️ Duración: *${duracion}*` : '',
        resultado.bitrate ? `┃ 🎚️ Calidad: *${resultado.bitrate}*` : '',
        `┃ 📦 Peso: *${pesoMB} MB*`,
        '╰━━━━━━━━━━━━━━━━━━━⬣',
        '',
        '> Goku Bot ⚡',
      ]
        .filter(Boolean)
        .join('\n')

      await sock.sendMessage(
        chat,
        {
          document: { url: tmp },
          mimetype: 'audio/mpeg',
          fileName: nombreArchivo,
          caption,
        },
        { quoted: m }
      )
    } catch (e) {
      console.error('[audio]', e?.message || e)
      await actualizar(
        [
          '❌ *NO SE PUDO DESCARGAR*',
          '',
          `┃ ${e.message || 'Error desconocido.'}`,
          '',
          '> Prueba con el nombre exacto, un enlace o un ID de YouTube.',
        ].join('\n')
      )
    } finally {
      if (tmpFile) await fs.unlink(tmpFile).catch(() => {})
    }
  },
}