import fs from 'node:fs'
import crypto from 'node:crypto'
import {
  prepareWAMessageMedia,
  proto,
  generateMessageIDV2,
} from '@whiskeysockets/baileys'

import {
  FFMPEG,
  runFfmpeg,
  tmpFile,
  rmFiles,
  extractSource,
  downloadSourceToPath,
  extDeMime,
  isVideoMime,
  isAudioMime,
} from '../lib/sticker.js'

const MAX_SEGUNDOS = 40
const MAX_BYTES = 20 * 1024 * 1024

const FILTRO_RELLENO = 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba'
const FILTRO_RECORTE = 'crop=min(iw\\,ih):min(iw\\,ih),scale=512:512,format=rgba'

const CAMPO_AUDIO_STICKER = 134
const CAMPO_AUDIO_EN_STICKER = 26

const AYUDA = [
  '🔊 *STICKER CON AUDIO*',
  '',
  'Responde a un video o audio con:',
  '  *.saudio*          → sticker animado con sonido',
  '  *.saudio crop*     → recortado cuadrado con sonido',
  '  *.saudio static*   → imagen fija con sonido',
  '  *.saudio list*     → muestra esta ayuda',
  '',
  'El video debe tener audio. Máximo 8 segundos.',
].join('\n')

function ejecutar(cmd, args, tiempoMs = 90000) {
  return runFfmpeg(cmd, args, { timeout: tiempoMs, maxBuffer: 50 * 1024 * 1024 })
}

function leerOpciones(args) {
  const opciones = { recorte: false, estatico: false }
  for (const a of args || []) {
    const v = String(a).toLowerCase().replace(/^--/, '')
    if (v === 'crop' || v === 'recortar') opciones.recorte = true
    if (v === 'static' || v === 'estatico') opciones.estatico = true
  }
  return opciones
}

async function analizarArchivo(archivo) {
  let texto = ''
  try {
    await ejecutar(FFMPEG, ['-hide_banner', '-i', archivo], 10000)
  } catch (e) {
    texto = String(e?.stderr || e?.message || '')
  }
  const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(texto)
  return {
    tieneAudio: /Stream #\d+:\d+.*Audio:/.test(texto),
    tieneVideo: /Stream #\d+:\d+.*Video:/.test(texto),
    duracion: dur
      ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3])
      : 0,
  }
}

async function convertirAWebp(entrada, salida, { esVideo, recorte, fps = 15, calidad = 50 }) {
  const filtro = recorte ? FILTRO_RECORTE : FILTRO_RELLENO
  const args = ['-y', '-i', entrada]
  if (esVideo) {
    args.push('-t', String(MAX_SEGUNDOS), '-vf', `fps=${fps},${filtro}`, '-loop', '0')
    args.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '3', '-q:v', String(calidad), '-an', salida)
  } else {
    args.push('-frames:v', '1', '-vf', filtro)
    args.push('-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(calidad), '-an', salida)
  }
  await ejecutar(FFMPEG, args)
}

async function extraerAudio(entrada, salida) {
  const base = [
    '-y', '-i', entrada, '-map', '0:a:0', '-vn',
    '-t', String(MAX_SEGUNDOS), '-c:a', 'libopus', '-b:a', '48k', '-ar', '48000', '-ac', '1', salida,
  ]
  try {
    await ejecutar(FFMPEG, base, 60000)
  } catch {
    const pcm = `${salida}.pcm`
    await ejecutar(FFMPEG, ['-y', '-i', entrada, '-map', '0:a:0', '-vn', '-t', String(MAX_SEGUNDOS), '-c:a', 'pcm_s16le', '-ar', '48000', '-ac', '1', pcm], 60000)
    await ejecutar(FFMPEG, ['-y', '-f', 's16le', '-ar', '48000', '-ac', '1', '-i', pcm, '-c:a', 'libopus', '-b:a', '48k', salida], 30000)
    rmFiles(pcm)
  }
  const tamano = fs.statSync(salida).size
  if (tamano < 100) throw new Error('No se pudo extraer el audio (archivo vacío). Verifica que el video tenga sonido.')
  const info = await analizarArchivo(salida)
  return info.duracion || MAX_SEGUNDOS
}

function parchearCampoProto(objetivo, campo, numeroCampo, tipoCampo) {
  if (!objetivo || typeof objetivo.encode !== 'function') return
  if (objetivo.encode.__waParcheAudioSticker?.[campo]) return

  const codificarOriginal = objetivo.encode.bind(objetivo)
  const etiqueta = (numeroCampo << 3) | 2
  const codificarParcheado = (mensaje, escritor) => {
    const salida = codificarOriginal(mensaje, escritor)
    const valor = mensaje?.[campo]
    if (valor != null) {
      tipoCampo.encode(valor, salida.uint32(etiqueta).fork()).ldelim()
    }
    return salida
  }
  codificarParcheado.__waParcheAudioSticker = {
    ...(objetivo.encode.__waParcheAudioSticker || {}),
    [campo]: true,
  }
  objetivo.encode = codificarParcheado

  if (typeof objetivo.fromObject === 'function' && typeof tipoCampo.fromObject === 'function') {
    const fromObjectOriginal = objetivo.fromObject.bind(objetivo)
    objetivo.fromObject = (objeto) => {
      const mensaje = fromObjectOriginal(objeto)
      if (objeto?.[campo] != null) {
        mensaje[campo] = tipoCampo.fromObject(objeto[campo])
      }
      return mensaje
    }
  }
}

function instalarParche(protoRef = proto) {
  const TipoMensaje = protoRef?.Message
  const TipoSticker = TipoMensaje?.StickerMessage
  const TipoAudio = TipoMensaje?.AudioMessage
  const TipoFutureProof = TipoMensaje?.FutureProofMessage
  if (!TipoMensaje || !TipoSticker || !TipoAudio || !TipoFutureProof) return false

  parchearCampoProto(TipoMensaje, 'audioStickerMessage', CAMPO_AUDIO_STICKER, TipoFutureProof)
  parchearCampoProto(TipoSticker, 'audioMessage', CAMPO_AUDIO_EN_STICKER, TipoAudio)
  return true
}

function construirContextoCita(quotedWa) {
  if (!quotedWa?.key?.id || !quotedWa?.message) return undefined
  return {
    stanzaId: quotedWa.key.id,
    participant: quotedWa.key.participant || quotedWa.key.remoteJid,
    quotedMessage: quotedWa.message,
  }
}

async function enviarStickerConAudio(sock, jid, partes, quotedWa) {
  if (!instalarParche()) throw new Error('No se pudo preparar el proto del sticker con audio.')

  const [medioSticker, medioAudio] = await Promise.all([
    prepareWAMessageMedia({ sticker: partes.sticker }, { upload: sock.waUploadToServer, logger: sock.logger }),
    prepareWAMessageMedia({ audio: partes.audio, mimetype: 'audio/ogg; codecs=opus', ptt: false }, { upload: sock.waUploadToServer, logger: sock.logger }),
  ])

  const mensajeSticker = {
    ...(medioSticker.stickerMessage || {}),
    width: partes.width || 512,
    height: partes.height || 512,
    isAnimated: Boolean(partes.esAnimado),
    isLottie: false,
    stickerSentTs: Date.now(),
    audioMessage: {
      ...(medioAudio.audioMessage || {}),
      mimetype: 'audio/ogg; codecs=opus',
      ptt: true,
      seconds: partes.segundos,
      waveform: partes.waveform || Buffer.alloc(0),
    },
  }

  const contextInfo = construirContextoCita(quotedWa)
  if (contextInfo) mensajeSticker.contextInfo = contextInfo

  const contenido = {
    messageContextInfo: { messageSecret: crypto.randomBytes(32) },
    audioStickerMessage: { message: { stickerMessage: mensajeSticker } },
  }

  await sock.relayMessage(jid, contenido, {
    messageId: generateMessageIDV2(sock.user?.id),
    additionalAttributes: { type: 'text' },
  })
}

export default {
  name: 'saudio',
  commands: ['saudio', 'audiosticker', 'stickeraudio'],
  category: 'sticker',
  description: 'Crea un sticker con audio desde video o audio',

  async run({ sock, chat, m, reply, args }) {
    const normalizados = (args || []).map((a) => String(a).toLowerCase())
    if (normalizados.includes('list') || normalizados.includes('help') || normalizados.includes('ayuda')) {
      return reply(AYUDA)
    }
    const opciones = leerOpciones(args)

    const fuente = extractSource(m)
    if (!fuente || !(isVideoMime(fuente.mime) || isAudioMime(fuente.mime))) {
      return reply(AYUDA)
    }

    const archivos = []
    const temporal = (ext) => {
      const f = tmpFile(ext)
      archivos.push(f)
      return f
    }

    try {
      const esVideo = isVideoMime(fuente.mime)
      const entrada = temporal(extDeMime(fuente.mime, esVideo))
      // Se baja directo a disco, sin cargar el medio entero en RAM
      await downloadSourceToPath(fuente, entrada)
      const tamano = fs.statSync(entrada).size
      if (!tamano) return reply('❌ No se pudo descargar el medio.')
      if (tamano > MAX_BYTES) return reply('❌ Archivo muy grande (máx 20 MB).')

      const info = await analizarArchivo(entrada)
      if (!info.tieneAudio) {
        return reply(
          esVideo
            ? '❌ El video no tiene sonido. Para sticker normal usa *.s*.'
            : '❌ El audio no se pudo leer.'
        )
      }

      const archivoWebp = temporal('.webp')
      if (esVideo) {
        await convertirAWebp(entrada, archivoWebp, {
          esVideo: !opciones.estatico,
          recorte: opciones.recorte,
          fps: 15,
          calidad: 50,
        })
        if (fs.statSync(archivoWebp).size > 900_000) {
          await convertirAWebp(entrada, archivoWebp, {
            esVideo: !opciones.estatico,
            recorte: opciones.recorte,
            fps: 10,
            calidad: 30,
          })
        }
      } else {
        const portada = temporal('.png')
        await ejecutar(FFMPEG, ['-y', '-f', 'lavfi', '-i', 'color=c=0x1a1a2e:s=512x512', '-frames:v', '1', portada], 30000)
        await convertirAWebp(portada, archivoWebp, {
          esVideo: false,
          recorte: opciones.recorte,
          calidad: 60,
        })
        rmFiles(portada)
      }

      const archivoOgg = temporal('.ogg')
      const segundosReales = await extraerAudio(entrada, archivoOgg)
      const audioBuf = fs.readFileSync(archivoOgg)

      await enviarStickerConAudio(sock, chat, {
        sticker: fs.readFileSync(archivoWebp),
        audio: audioBuf,
        segundos: segundosReales,
        waveform: Buffer.alloc(0),
        esAnimado: esVideo && !opciones.estatico,
        width: 512,
        height: 512,
      }, fuente.isQuoted ? fuente.wa : undefined)

      await reply('✅ Sticker con audio enviado.')
    } catch (e) {
      console.error('[saudio]', e)
      await reply(`❌ No se pudo crear el sticker con audio: ${e.message}`)
    } finally {
      rmFiles(archivos)
    }
  },
}
