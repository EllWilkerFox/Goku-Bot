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
const DESCARGA_TIMEOUT = 90000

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

async function descargarAudio(url, dest) {
  const res = await axios.get(url, {
    responseType: 'stream',
    timeout: DESCARGA_TIMEOUT,
    maxContentLength: 200 * 1024 * 1024,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36',
      Accept: 'audio/mpeg,audio/*;q=0.9,*/*;q=0.8',
      'Accept-Encoding': 'identity',
    },
  })
  await pipeline(res.data, createWriteStream(dest))
  const stat = await fs.stat(dest)
  if (stat.size < 1000) {
    await fs.unlink(dest).catch(() => {})
    throw new Error('Archivo vacío o corrupto.')
  }
  return stat.size
}

async function descargarPortada(url, dest) {
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
    await fs.writeFile(dest, Buffer.from(res.data))
    return true
  } catch {
    return false
  }
}

export default {
  name: 'play',
  commands: ['play', 'playdoc', 'playdoc', 'play doc'],
  category: 'download',
  description: 'Descarga el audio (MP3) de YouTube con portada',

  async run({ sock, chat, m, reply, args }) {
    const texto = (args || []).join(' ').trim()

    if (!texto) {
      return reply(
        [
          '🎵 *REPRODUCIR / DESCARGAR AUDIO*',
          '',
          'Uso: *.play <nombre, enlace o ID>*',
          '',
          'Ejemplo:',
          '┃ *.play hola remix*',
          '┃ *.playdoc https://youtu.be/dQw4w9WgXcQ*',
          '┃ *.play n0nKRNAccKc*',
        ].join('\n')
      )
    }

    const limpio = texto.replace(/^doc\s+/i, '').trim()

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

    const archivos = []
    const tmp = (ext) => {
      const f = path.join(os.tmpdir(), `play-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`)
      archivos.push(f)
      return f
    }

    try {
      let consulta = null
      let directo = false

      if (esEnlaceYT(limpio)) {
        consulta = obtenerEnlaceYT(limpio)
        directo = true
      } else if (esIDValido(limpio)) {
        consulta = limpio
        directo = true
      } else {
        consulta = await buscarEnYouTube(limpio)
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

      const archivoAudio = tmp('.mp3')
      const archivoPortada = tmp('.jpg')

      const [size, tienePortada] = await Promise.all([
        descargarAudio(resultado.download_url, archivoAudio),
        resultado.thumbnail
          ? descargarPortada(resultado.thumbnail, archivoPortada)
          : Promise.resolve(false),
      ])

      const titulo = resultado.title || 'Audio de YouTube'
      const autor = resultado.uploader || null
      const duracion = formatearDuracion(resultado.duration)
      const pesoMB = (size / 1024 / 1024).toFixed(2)
      const nombreArchivo = (resultado.fileName || `${titulo}.mp3`).replace(/[/\\?%*:|"<>]/g, '-')

      const caption = [
        '🎵 *AUDIO DESCARGADO*',
        '',
        '╭━━━━━━━━━━━━━━━⬣',
        `┃ 🎧 Título: *${titulo}*`,
        autor ? `┃ 👤 Autor: *${autor}*` : '',
        duracion ? `┃ ⏱️ Duración: *${duracion}*` : '',
        resultado.bitrate ? `┃ 🎚️ Calidad: *${resultado.bitrate}*` : '',
        `┃ 📦 Peso: *${pesoMB} MB*`,
        '╰━━━━━━━━━━━━━━━⬣',
        '',
        '> Goku Bot ⚡',
      ]
        .filter(Boolean)
        .join('\n')

      const opciones = {
        document: { url: archivoAudio },
        mimetype: 'audio/mpeg',
        fileName: nombreArchivo,
        caption,
      }

      if (tienePortada) {
        opciones.jpegThumbnail = await fs.readFile(archivoPortada).catch(() => undefined)
      }

      await sock.sendMessage(chat, opciones, { quoted: m })

      await actualizar('✅ *Audio enviado.*')
    } catch (e) {
      console.error('[play]', e?.message || e)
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
      for (const f of archivos) {
        await fs.unlink(f).catch(() => {})
      }
    }
  },
}