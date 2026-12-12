import fs from 'node:fs'
import path from 'node:path'
import { buscarYoutube, descargarAudio, olvidarDescarga } from '../lib/gura.js'
import { apiGet, downloadMedia } from '../lib/yosoyyo.js'

// El audio sale de la misma descarga que usa .play (GURA y, si falla, YOSOYYO).
// El Baileys se encarga de la llamada y ffmpeg convierte el archivo en stream.

// La cancion se corta sola al terminar, con un margen para colgar a mano.
const MARGEN_MS = 20_000
const MIN_LLAMADA_MS = 60_000
const MAX_LLAMADA_MS = 30 * 60_000

const TIMEOUT_RESPALDO_MS = 60_000

// Se guarda mientras dure la llamada: el archivo no se puede borrar antes.
let llamada = null
// Un cliente VoIP por socket (el motor tarda en levantar).
let clienteVoip = null

// 0 mp3, 1 m4a, 2 otro audio, 5 lo que no es audio
const pesoAudio = (url) => {
  try {
    const mime = (new URL(url).searchParams.get('mime') ?? '').toLowerCase()
    if (mime.startsWith('audio/mpeg')) return 0
    if (mime.startsWith('audio/mp4')) return 1
    if (mime.startsWith('audio/')) return 2
    return mime ? 5 : 2
  } catch {
    return 2
  }
}

const soloDigitos = (texto) => String(texto ?? '').replace(/\D/g, '')

const esEnlace = (texto) => /^https?:\/\//i.test(String(texto ?? '').trim())

/** "3:33" o "1:01:26" o 213 -> segundos */
function segundos(valor) {
  const numero = Number(valor)
  if (Number.isFinite(numero) && numero > 0) return Math.round(numero)
  const partes = String(valor ?? '').split(':').map(Number)
  if (!partes.length || partes.some((n) => Number.isNaN(n))) return 0
  return partes.reduce((total, n) => total * 60 + n, 0)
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

/** Pide el enlace del mp3 a GURA; si el guardado caduco, lo pide otra vez. */
async function enlaceGura(url) {
  try {
    return await descargarAudio(url)
  } catch {
    olvidarDescarga(url, 'audio')
    return descargarAudio(url)
  }
}

/** Respaldo de .play: la API de YOSOYYO con formato mp3. */
async function bajarConRespaldo(candidato) {
  const info = await apiGet(
    '/api/youtube/v2',
    { url: candidato.url, format: 'mp3', scraper: '' },
    { timeoutMs: TIMEOUT_RESPALDO_MS },
  )

  const enlaces = (info?.results ?? [])
    .filter((r) => r?.download)
    .sort((a, b) => pesoAudio(a.download) - pesoAudio(b.download))
  if (!enlaces.length) throw new Error('La API no devolvio el audio de esa cancion.')

  let ultimoError = null
  for (const enlace of enlaces.slice(0, 3)) {
    try {
      const media = await downloadMedia(enlace.download, { maxBytes: Infinity })
      return {
        media,
        titulo: info?.title || candidato.titulo || 'Cancion',
        duracion: segundos(info?.duration) || segundos(candidato.duracion),
      }
    } catch (e) {
      ultimoError = e
    }
  }
  throw ultimoError ?? new Error('No se pudo descargar el audio de esa cancion.')
}

/** Busca y baja el audio igual que .play, pero sin mandarlo al chat. */
async function bajarCancion(entrada) {
  const candidato = esEnlace(entrada)
    ? { url: String(entrada).trim(), titulo: 'Cancion', duracion: '' }
    : await buscarYoutube(entrada)

  if (!candidato?.url) throw new Error(`No encontre ninguna cancion para "${entrada}".`)

  let info = null
  try {
    info = await enlaceGura(candidato.url)
  } catch {
    return bajarConRespaldo(candidato)
  }

  try {
    const media = await downloadMedia(info.enlace, { maxBytes: Infinity })
    return {
      media,
      titulo: info.titulo || candidato.titulo || 'Cancion',
      duracion: segundos(info.duracion) || segundos(candidato.duracion),
    }
  } catch {
    // El enlace guardado pudo caducar: se pide uno nuevo, una vez
    olvidarDescarga(candidato.url, 'audio')
    const nuevo = await descargarAudio(candidato.url).catch(() => null)
    if (!nuevo?.enlace) return bajarConRespaldo(candidato)
    const media = await downloadMedia(nuevo.enlace, { maxBytes: Infinity })
    return {
      media,
      titulo: nuevo.titulo || info.titulo || candidato.titulo || 'Cancion',
      duracion: segundos(nuevo.duracion) || segundos(info.duracion) || segundos(candidato.duracion),
    }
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
    const { sock, chat, reply, args, prefix } = ctx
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
      cancion = await bajarCancion(consulta)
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

      // El archivo va como fuente: ffmpeg lo convierte y lo manda en tiempo real.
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
