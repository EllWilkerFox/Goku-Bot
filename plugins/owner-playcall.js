import fs from 'node:fs'
import path from 'node:path'
import { buscarYoutube, buscarVarios, descargarAudio, olvidarDescarga } from '../lib/gura.js'
import { limitarMotorVoip } from '../lib/voip-hilos.js'
import { obtenerMotor, guardarMotor } from '../lib/motor-llamadas.js'
import { apiGet, downloadMedia } from '../lib/yosoyyo.js'
import { logError } from '../lib/logger.js'

// El audio sale de la misma descarga que usa .play (GURA y, si falla, YOSOYYO).
// El Baileys se encarga de la llamada y ffmpeg convierte el archivo en stream.

// La cancion se corta sola al terminar, con un margen para colgar a mano.
const MARGEN_MS = 20_000
const MIN_LLAMADA_MS = 60_000
const MAX_LLAMADA_MS = 30 * 60_000

const TIMEOUT_RESPALDO_MS = 60_000

// Se guarda mientras dure la llamada: el archivo no se puede borrar antes.
let llamada = null
// Un cliente VoIP por socket (el motor tarda en levantar). Vive en lib/motor-llamadas.js
// para que .borrarcache pueda apagarlo y recuperar su RAM.

const hora = () => new Date().toISOString().slice(11, 23)

const memoriaMb = () => Math.round(process.memoryUsage().rss / 1048576)

/** Linea de log de un paso: `[playcall][bot] 12:34:56.789 texto` */
function log(id, mensaje) {
  console.log(`☎️ [playcall][${id}] ${hora()} ${mensaje}`)
}

/** Log de un fallo: una linea corta y el recuadro de error del bot. */
function logFallo(id, donde, error) {
  log(id, `❌ fallo en ${donde}: ${error?.message ?? error}`)
  logError({ id, where: `playcall: ${donde}`, error })
}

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
async function prepararFfmpeg(id) {
  try {
    const { default: ruta } = await import('ffmpeg-static')
    if (!ruta || !fs.existsSync(ruta)) {
      log(id, 'ffmpeg-static no esta instalado; se usa el ffmpeg del PATH')
      return
    }
    const carpeta = path.dirname(ruta)
    const partes = String(process.env.PATH || '').split(path.delimiter)
    if (!partes.includes(carpeta)) process.env.PATH = `${carpeta}${path.delimiter}${process.env.PATH || ''}`
    log(id, `ffmpeg listo: ${ruta}`)
  } catch (e) {
    log(id, `⚠️ no se pudo preparar ffmpeg-static: ${e.message}`)
  }
}

/** Pide el enlace del mp3 a GURA; si el guardado caduco, lo pide otra vez. */
async function enlaceGura(url, id) {
  log(id, 'GURA: pidiendo enlace de audio')
  try {
    const info = await descargarAudio(url)
    log(id, `GURA: enlace listo (${info.duracion ?? '?'}s)`)
    return info
  } catch (e) {
    log(id, `GURA fallo (${e.message}); se pide el enlace otra vez`)
    olvidarDescarga(url, 'audio')
    const info = await descargarAudio(url)
    log(id, 'GURA: enlace listo al segundo intento')
    return info
  }
}

/** Respaldo de .play: la API de YOSOYYO con formato mp3. */
async function bajarConRespaldo(candidato, id) {
  log(id, 'respaldo YOSOYYO: pidiendo audio')
  const info = await apiGet(
    '/api/youtube/v2',
    { url: candidato.url, format: 'mp3', scraper: '' },
    { timeoutMs: TIMEOUT_RESPALDO_MS },
  )

  const enlaces = (info?.results ?? [])
    .filter((r) => r?.download)
    .sort((a, b) => pesoAudio(a.download) - pesoAudio(b.download))
  log(id, `respaldo YOSOYYO: ${enlaces.length} enlace(s) de audio`)
  if (!enlaces.length) throw new Error('La API no devolvio el audio de esa cancion.')

  let ultimoError = null
  for (const enlace of enlaces.slice(0, 3)) {
    try {
      const media = await downloadMedia(enlace.download, { maxBytes: Infinity })
      log(id, `respaldo YOSOYYO: audio bajado (${media.size} bytes, ${media.mimetype})`)
      return {
        media,
        titulo: info?.title || candidato.titulo || 'Cancion',
        duracion: segundos(info?.duration) || segundos(candidato.duracion),
      }
    } catch (e) {
      ultimoError = e
      logFallo(id, 'respaldo YOSOYYO (descarga)', e)
    }
  }
  throw ultimoError ?? new Error('No se pudo descargar el audio de esa cancion.')
}

/** Baja el audio con GURA. Si el enlace falla, pide uno nuevo una vez. */
async function bajarConGura(candidato, id) {
  let info = await enlaceGura(candidato.url, id)

  try {
    const media = await downloadMedia(info.enlace, { maxBytes: Infinity })
    log(id, `GURA: audio bajado (${media.size} bytes, ${media.mimetype})`)
    return {
      media,
      titulo: info.titulo || candidato.titulo || 'Cancion',
      duracion: segundos(info.duracion) || segundos(candidato.duracion),
    }
  } catch (e) {
    log(id, `GURA: la descarga fallo (${e.message}); se pide otro enlace`)
    // El enlace guardado pudo caducar: se pide uno nuevo, una vez
    olvidarDescarga(candidato.url, 'audio')
    const nuevo = await descargarAudio(candidato.url).catch((e2) => {
      logFallo(id, 'GURA (segundo enlace)', e2)
      return null
    })
    if (!nuevo?.enlace) throw e

    const media = await downloadMedia(nuevo.enlace, { maxBytes: Infinity })
    log(id, `GURA: audio bajado al segundo intento (${media.size} bytes, ${media.mimetype})`)
    return {
      media,
      titulo: nuevo.titulo || info.titulo || candidato.titulo || 'Cancion',
      duracion: segundos(nuevo.duracion) || segundos(info.duracion) || segundos(candidato.duracion),
    }
  }
}

/**
 * Lista de canciones a probar: el link tal cual, o los primeros resultados
 * de la busqueda. YouTube bloquea la descarga de algunos videos (edad, pais,
 * remixes): si el primero falla, se prueba el siguiente.
 */
async function candidatosDe(entrada, id) {
  if (esEnlace(entrada)) {
    return [{ url: String(entrada).trim(), titulo: 'Cancion', duracion: '' }]
  }

  log(id, `buscando: "${entrada}"`)
  const lista = await buscarVarios(entrada, 3).catch(async (e) => {
    log(id, `la busqueda de varios fallo (${e.message}); se pide solo el primero`)
    const uno = await buscarYoutube(entrada)
    return uno ? [uno] : []
  })

  const candidatos = lista.filter((v) => v?.url).slice(0, 3)
  if (!candidatos.length) throw new Error(`No encontre ninguna cancion para "${entrada}".`)
  for (const c of candidatos) log(id, `candidato: ${c.titulo || '(sin titulo)'} -> ${c.url}`)
  return candidatos
}

/** Busca y baja el audio igual que .play, pero sin mandarlo al chat. */
async function bajarCancion(entrada, id) {
  const candidatos = await candidatosDe(entrada, id)
  const fallos = []

  for (const candidato of candidatos) {
    for (const proveedor of ['gura', 'yosoyyo']) {
      log(id, `probando ${proveedor} con "${candidato.titulo || candidato.url}"`)
      try {
        return proveedor === 'gura'
          ? await bajarConGura(candidato, id)
          : await bajarConRespaldo(candidato, id)
      } catch (e) {
        fallos.push(`${proveedor}: ${e.message}`)
        log(id, `${proveedor} no sirvio para ese resultado (${e.message})`)
      }
    }
  }

  throw new Error(
    `No se pudo descargar la cancion.\n${fallos.slice(0, 3).join('\n')}`,
  )
}

// El motor manda el audio por el rele del Baileys, y eso usa @roamhq/wrtc.
// Si falta, la llamada suena pero se queda en "conectando" y no hay voz.
async function revisarWrtc(id) {
  try {
    const modulo = await import('@roamhq/wrtc')
    const { RTCPeerConnection } = modulo.default ?? modulo
    if (typeof RTCPeerConnection !== 'function') throw new Error('sin RTCPeerConnection')
    log(id, 'wrtc listo (audio por el rele)')
  } catch (e) {
    logFallo(id, 'cargar @roamhq/wrtc', e)
    throw new Error(
      'Falta @roamhq/wrtc en el servidor: sin eso la llamada no pasa de "conectando".\nEjecuta: npm install',
    )
  }
}

/** Prende el motor de llamadas del Baileys sobre este socket. */
async function motorLlamadas(sock, id) {
  const listo = obtenerMotor(sock)
  if (listo) {
    log(id, 'motor VoIP: ya estaba listo')
    return listo
  }

  log(id, 'motor VoIP: cargando Baileys')
  const baileys = await import('@whiskeysockets/baileys')
  const VoipClient = baileys.VoipClient ?? baileys.default?.VoipClient
  if (typeof VoipClient !== 'function') {
    throw new Error(
      'El Baileys instalado no trae llamadas (VoipClient). Actualiza las dependencias del bot.',
    )
  }

  log(id, 'motor VoIP: conectando al socket')
  limitarMotorVoip((texto) => log(id, texto))
  const memoriaAntes = memoriaMb()
  const voip = new VoipClient()
  await voip.connectWithSocket(sock)
  guardarMotor(sock, voip)
  log(id, `motor VoIP: listo (RAM ${memoriaAntes} MB -> ${memoriaMb()} MB)`)
  return voip
}

function duracionLlamada(duracionSegundos) {
  if (!duracionSegundos) return 10 * 60_000
  const ms = duracionSegundos * 1000 + MARGEN_MS
  return Math.min(Math.max(ms, MIN_LLAMADA_MS), MAX_LLAMADA_MS)
}

async function colgar({ reply, sock }) {
  const id = sock?.botId ?? 'bot'
  if (!llamada?.call) {
    log(id, 'colgar: no hay llamada en curso')
    return reply('☎️ No hay ninguna llamada en curso.')
  }
  log(id, `colgar: cortando la llamada con ${numeroBonito(llamada.numero)}`)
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
    const id = sock.botId ?? 'bot'
    const texto = (args || []).join(' ').trim()
    log(id, `comando recibido: "${texto}"`)

    if (/^(colgar|hangup|cortar|fin|stop)$/i.test(texto)) return colgar(ctx)

    if (!texto) {
      log(id, 'sin argumentos: se manda la ayuda')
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
      log(id, `ya hay una llamada con ${numeroBonito(llamada.numero)}`)
      return reply(`⚠️ Ya hay una llamada con ${numeroBonito(llamada.numero)}. Usa *${prefix}playcall colgar*.`)
    }

    const [numeroBruto, ...resto] = texto.split('|')
    const numero = soloDigitos(numeroBruto)
    const consulta = resto.join('|').trim().replace(/^\|+/, '').trim()

    if (!numero || !consulta) {
      log(id, `faltan datos (numero: "${numero}", cancion: "${consulta}")`)
      return reply(
        [
          '❌ Falta el numero o la cancion.',
          `Uso: *${prefix}playcall 584125877491 | 444 remix*`,
        ].join('\n'),
      )
    }

    if (numero.length < 8 || numero.length > 15) {
      log(id, `numero invalido: ${numero} (${numero.length} digitos)`)
      return reply('❌ El numero esta mal. Escribelo sin + y con el codigo del pais.')
    }

    log(id, `numero: ${numero}, cancion: "${consulta}"`)
    const aviso = await reply('🔎 Buscando la cancion...')
    const editar = (nuevo) =>
      sock.sendMessage(chat, { text: nuevo, edit: aviso?.key }).catch((e) => {
        log(id, `no se pudo editar el aviso: ${e.message}`)
      })

    let cancion = null
    try {
      cancion = await bajarCancion(consulta, id)
    } catch (e) {
      logFallo(id, 'buscar/descargar la cancion', e)
      return editar(`❌ No se pudo preparar la cancion.\n${e.message}`)
    }

    log(
      id,
      `cancion lista: "${cancion.titulo}" (${cancion.duracion || '?'}s), archivo: ${cancion.media.path}`,
    )

    let call = null
    try {
      await prepararFfmpeg(id)
      await revisarWrtc(id)
      const voip = await motorLlamadas(sock, id)
      const destino = `${numero}@s.whatsapp.net`

      try {
        log(id, `revisando si ${numeroBonito(numero)} tiene WhatsApp`)
        const [existe] = await sock.onWhatsApp(destino)
        if (existe && existe.exists === false) throw new Error('Ese numero no tiene WhatsApp.')
        log(id, 'el numero tiene WhatsApp')
      } catch (e) {
        if (/no tiene WhatsApp/i.test(e.message)) {
          log(id, `el numero ${numero} no tiene WhatsApp`)
          await cancion.media.borrar().catch(() => {})
          return editar(`❌ ${e.message}`)
        }
        log(id, `⚠️ no se pudo revisar el numero (se sigue igual): ${e.message}`)
      }

      await editar(`📞 Llamando a *${numeroBonito(numero)}*...`)

      // El archivo va como fuente: ffmpeg lo convierte y lo manda en tiempo real.
      const duracion = duracionLlamada(cancion.duracion)
      log(id, `llamando a ${numero}: audio=${cancion.media.path}, duracion=${Math.round(duracion / 1000)}s`)
      log(id, `RAM antes de la llamada: ${memoriaMb()} MB`)
      call = await voip.call(numero, {
        audioSource: cancion.media.path,
        durationMs: duracion,
      })
      log(id, `llamada creada (id: ${call?.id ?? call?.callId ?? 'sin id'})`)
    } catch (e) {
      logFallo(id, 'crear la llamada', e)
      await cancion.media.borrar().catch(() => {})
      return editar(`❌ No se pudo llamar a *${numeroBonito(numero)}*.\n${e.message}`)
    }

    llamada = { numero, titulo: cancion.titulo, media: cancion.media, call }

    // Avisa si la llamada suena pero el audio no arranca (el otro lado queda en "conectando").
    let conectado = false
    const avisoConexion = setTimeout(() => {
      if (!conectado) {
        log(id, '⚠️ la llamada sigue sin conectar despues de 40 s; el audio no arranco')
      }
    }, 40_000)
    avisoConexion.unref?.()

    const terminar = (motivo) => {
      if (llamada?.call !== call) return
      clearTimeout(avisoConexion)
      log(id, `llamada terminada (${motivo || 'sin motivo'})`)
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
      log(id, 'estado: ringing (suena)')
      editar(`📞 Llamando a *${numeroBonito(numero)}*...\n🎵 ${llamada?.titulo ?? cancion.titulo}`).catch(() => {})
    })

    call.on('connected', () => {
      conectado = true
      clearTimeout(avisoConexion)
      log(id, 'estado: connected (el otro numero contesto, suena el audio)')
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
    call.waitForEnd?.().then(terminar).catch((e) => logFallo(id, 'esperar el fin de la llamada', e))
    log(id, 'comando listo: la llamada sigue en segundo plano')
  },
}
