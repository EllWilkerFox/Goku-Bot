import fs from 'node:fs'
import path from 'node:path'
import { downloadMedia } from '../lib/yosoyyo.js'

// API de Wilker: busca en YouTube y saca el mp3.
const API = 'https://api-wilker.onrender.com/api'
const API_KEY = 'wilk_dvwilker2011'

const TIMEOUT_BUSQUEDA_MS = 60_000
const TIMEOUT_DESCARGA_MS = 120_000
const TIMEOUT_AVISO_MS = 45_000

// La cancion se corta sola al terminar, con un margen para colgar a mano.
const MARGEN_MS = 20_000
const MIN_LLAMADA_MS = 60_000
const MAX_LLAMADA_MS = 30 * 60_000

const headers = { 'user-agent': 'Mozilla/5.0', accept: 'application/json' }

// Se guarda mientras dure la llamada: el archivo no se puede borrar antes.
let llamada = null
// Un cliente VoIP por socket (el motor tarda en levantar).
let clienteVoip = null

const soloDigitos = (texto) => String(texto ?? '').replace(/\D/g, '')

const esEnlace = (texto) => /^https?:\/\//i.test(String(texto ?? '').trim())

const idDeEnlace = (texto) => {
  const m = String(texto).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{6,})/)
  return m?.[1] ?? null
}

const segundos = (n) => {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return 0
  return v
}

function numeroBonito(digitos) {
  const d = soloDigitos(digitos)
  return d.length > 6 ? `+${d}` : d
}

// El motor de llamadas abre `ffmpeg` desde el PATH. ffmpeg-static solo da la ruta.
async function prepararFfmpeg() {
  try {
    const { default: ruta } = await import('ffmpeg-static')
    if (!ruta || !fs.existsSync(ruta)) return
    const carpeta = path.dirname(ruta)
    const partes = String(process.env.PATH || '').split(path.delimiter)
    if (!partes.includes(carpeta)) process.env.PATH = `${carpeta}${path.delimiter}${process.env.PATH || ''}`
  } catch {
    // sin ffmpeg-static: se usa el ffmpeg del sistema si existe
  }
}

async function pedirJson(url, timeoutMs) {
  const res = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers,
  })

  let data = null
  try {
    data = await res.json()
  } catch {}

  if (!res.ok || data?.status === false) {
    throw new Error(data?.error || data?.message || `La API respondio HTTP ${res.status}.`)
  }
  return data?.result ?? data
}

/** Busca en YouTube con la API de Wilker y devuelve el primer video. */
async function buscarCancion(consulta) {
  const data = await pedirJson(
    `${API}/search/youtube?apikey=${API_KEY}&q=${encodeURIComponent(consulta)}`,
    TIMEOUT_BUSQUEDA_MS,
  )
  const videos = Array.isArray(data) ? data : (data?.videos ?? [])
  const primero = videos.find((v) => v?.videoId || v?.url || v?.link)
  if (!primero) throw new Error(`No encontre ninguna cancion para "${consulta}".`)
  return {
    videoId: primero.videoId ?? idDeEnlace(primero.url ?? primero.link),
    titulo: primero.title ?? consulta,
    duracion: segundos(primero.duration ?? primero.seconds),
  }
}

/** Pide el mp3 de un video a la API de Wilker. */
async function pedirMp3(videoId) {
  const enlace = `https://www.youtube.com/watch?v=${videoId}`
  const data = await pedirJson(
    `${API}/download/ytmp3?apikey=${API_KEY}&url=${encodeURIComponent(enlace)}`,
    TIMEOUT_DESCARGA_MS,
  )
  const url = data?.download_url ?? data?.url ?? data?.download
  if (!url) throw new Error('La API no devolvio el audio de esa cancion.')
  return {
    url,
    titulo: data?.title ?? 'Cancion',
    duracion: segundos(data?.duration),
  }
}

async function bajarMp3(consulta) {
  let cancion
  if (esEnlace(consulta)) {
    const id = idDeEnlace(consulta)
    if (!id) throw new Error('Ese enlace no es de YouTube.')
    cancion = { videoId: id, titulo: 'Cancion', duracion: 0 }
  } else {
    cancion = await buscarCancion(consulta)
  }

  if (!cancion.videoId) throw new Error('No encontre el video de esa cancion.')
  const audio = await pedirMp3(cancion.videoId)
  const media = await downloadMedia(audio.url, { maxBytes: 200 * 1024 * 1024 })
  return {
    media,
    titulo: audio.titulo || cancion.titulo,
    duracion: audio.duracion || cancion.duracion,
  }
}

/** Prende el motor de llamadas del Baileys sobre este socket. */
async function motorLlamadas(sock) {
  if (clienteVoip?.sock === sock) return clienteVoip.voip

  const baileys = await import('@whiskeysockets/baileys')
  const VoipClient = baileys.VoipClient ?? baileys.default?.VoipClient
  if (typeof VoipClient !== 'function') {
    throw new Error(
      'El Baileys instalado no trae llamadas (VoipClient). Actualiza las dependencias del bot.',
    )
  }

  const voip = new VoipClient()
  await voip.connectWithSocket(sock)
  clienteVoip = { sock, voip }
  return voip
}

function duracionLlamada(duracionSegundos) {
  if (!duracionSegundos) return 10 * 60_000
  const ms = duracionSegundos * 1000 + MARGEN_MS
  return Math.min(Math.max(ms, MIN_LLAMADA_MS), MAX_LLAMADA_MS)
}

async function colgar({ reply }) {
  if (!llamada?.call) return reply('☎️ No hay ninguna llamada en curso.')
  llamada.call.end()
  return reply('☎️ Colgando la llamada...')
}

export default {
  name: 'playcall',
  commands: ['playcall'],
  category: 'owner',
  description: 'Llama a un numero y le reproduce una cancion',
  ownerOnly: true,
  mainOnly: true,

  async run(ctx) {
    const { sock, chat, reply, args, prefix, config } = ctx
    const texto = (args || []).join(' ').trim()

    if (/^(colgar|hangup|cortar|fin|stop)$/i.test(texto)) return colgar(ctx)

    if (!texto) {
      return reply(
        [
          '🎧 *PLAYCALL*',
          '',
          `Llamar con cancion: *${prefix}playcall 58412XXXXXXX | nombre de la cancion*`,
          `Colgar: *${prefix}playcall colgar*`,
          `Ejemplo: *${prefix}playcall 584125877491 | 444 remix*`,
        ].join('\n'),
      )
    }

    if (llamada?.call) {
      return reply(`⚠️ Ya hay una llamada con ${numeroBonito(llamada.numero)}. Usa *${prefix}playcall colgar*.`)
    }

    const [numeroBruto, ...resto] = texto.split('|')
    const numero = soloDigitos(numeroBruto)
    const consulta = resto.join('|').trim().replace(/^\|+/, '').trim()

    if (!numero || !consulta) {
      return reply(
        [
          '❌ Falta el numero o la cancion.',
          `Uso: *${prefix}playcall 584125877491 | 444 remix*`,
        ].join('\n'),
      )
    }

    if (numero.length < 8 || numero.length > 15) {
      return reply('❌ El numero esta mal. Escribelo sin + y con el codigo del pais.')
    }

    const aviso = await reply('🔎 Buscando la cancion...')
    const editar = (nuevo) =>
      sock.sendMessage(chat, { text: nuevo, edit: aviso?.key }).catch(() => {})

    let cancion = null
    try {
      cancion = await bajarMp3(consulta)
    } catch (e) {
      return editar(`❌ No se pudo preparar la cancion.\n${e.message}`)
    }

    let call = null
    try {
      await prepararFfmpeg()
      const voip = await motorLlamadas(sock)
      const destino = `${numero}@s.whatsapp.net`

      try {
        const [existe] = await sock.onWhatsApp(destino)
        if (existe && existe.exists === false) throw new Error('Ese numero no tiene WhatsApp.')
      } catch (e) {
        if (/no tiene WhatsApp/i.test(e.message)) {
          await cancion.media.borrar().catch(() => {})
          return editar(`❌ ${e.message}`)
        }
      }

      await editar(`📞 Llamando a *${numeroBonito(numero)}*...`)

      call = await voip.call(numero, {
        audioSource: cancion.media.path,
        durationMs: duracionLlamada(cancion.duracion),
      })
    } catch (e) {
      await cancion.media.borrar().catch(() => {})
      return editar(`❌ No se pudo llamar a *${numeroBonito(numero)}*.\n${e.message}`)
    }

    llamada = { numero, titulo: cancion.titulo, media: cancion.media, call }

    const terminar = (motivo) => {
      if (llamada?.call !== call) return
      llamada = null
      cancion.media.borrar().catch(() => {})
      const razon = {
        hangup: 'colgada',
        remote_end: 'el otro numero colgo',
        rejected: 'rechazada',
        timeout: 'nadie contesto',
        disconnect: 'se corto la conexion',
      }[motivo] || motivo || 'terminada'
      editar(`☎️ Llamada con *${numeroBonito(numero)}* terminada (${razon}).`).catch(() => {})
    }

    call.on('ringing', () => {
      editar(`📞 Llamando a *${numeroBonito(numero)}*...\n🎵 ${llamada?.titulo ?? cancion.titulo}`).catch(() => {})
    })

    call.on('connected', () => {
      editar(
        [
          `✅ En llamada con *${numeroBonito(numero)}*.`,
          `🎵 Reproduciendo: *${llamada?.titulo ?? cancion.titulo}*`,
          `Para cortar: *${prefix}playcall colgar*`,
        ].join('\n'),
      ).catch(() => {})
    })

    call.on('ended', terminar)

    // No se espera a que termine: el comando ya respondio y el bot sigue normal.
    call.waitForEnd?.().then(terminar).catch(() => {})
  },
}
