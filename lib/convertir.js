// lib/convertir.js - conversion de audio y video con ffmpeg.
// Trabaja siempre con archivos en disco, nunca con el archivo entero en RAM.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import ffmpegStatic from 'ffmpeg-static'

const ejecutar = promisify(execFile)
const FFMPEG = process.env.FFMPEG_PATH || ffmpegStatic

export async function convertir(entrada, salida, args = [], { timeoutMs = 300_000 } = {}) {
  await ejecutar(FFMPEG, ['-y', '-hide_banner', '-loglevel', 'error', '-i', entrada, ...args, salida], {
    timeout: timeoutMs,
    maxBuffer: 20 * 1024 * 1024,
  })
  return salida
}

/** Cualquier audio o video -> mp3 */
export const aMp3 = (entrada, salida) =>
  convertir(entrada, salida, ['-vn', '-c:a', 'libmp3lame', '-b:a', '128k'], { timeoutMs: 180_000 })

/** Audio -> nota de voz (opus mono 48 kHz) */
export const aVoz = (entrada, salida) =>
  convertir(entrada, salida, ['-vn', '-c:a', 'libopus', '-b:a', '48k', '-ar', '48000', '-ac', '1'], {
    timeoutMs: 180_000,
  })

/** Video -> mp4 con audio (h264 + aac) */
export const aMp4 = (entrada, salida) =>
  convertir(
    entrada,
    salida,
    ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart'],
    { timeoutMs: 300_000 },
  )

export { FFMPEG }
