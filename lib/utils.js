import fs from 'node:fs'
import path from 'node:path'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
export const onlyDigits = (s) => String(s ?? '').replace(/\D/g, '')

export function formatUptime(seconds) {
  const s = Math.floor(seconds)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  return [d && `${d}d`, h && `${h}h`, m && `${m}m`, `${s % 60}s`].filter(Boolean).join(' ')
}

/** Esta carpeta de sesion ya tiene un dispositivo vinculado de verdad? */
export function isLinked(sessionDir) {
  try {
    const creds = JSON.parse(fs.readFileSync(path.join(sessionDir, 'creds.json'), 'utf8'))
    return Boolean(creds.account)
  } catch {
    return false
  }
}

/** URL o ruta local -> formato que acepta sock.sendMessage ({ url } | Buffer) */
export function toMedia(src) {
  return /^https?:\/\//i.test(src) ? { url: src } : fs.readFileSync(path.resolve(src))
}
