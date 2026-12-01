import { randomBytes } from 'crypto'
import fs from 'fs'
import path from 'path'

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function clockString(ms) {
  const total = Number(ms) || 0
  const dias = Math.floor(total / 86400000)
  const horas = Math.floor((total % 86400000) / 3600000)
  const minutos = Math.floor((total % 3600000) / 60000)
  const segundos = Math.floor((total % 60000) / 1000)
  const partes = []
  if (dias) partes.push(`${dias}d`)
  if (horas) partes.push(`${horas}h`)
  if (minutos) partes.push(`${minutos}m`)
  if (segundos || !partes.length) partes.push(`${segundos}s`)
  return partes.join(' ')
}

export function formatNumber(number) {
  const n = Number(number) || 0
  return n.toLocaleString('es-VE')
}

export function formatBytes(bytes, decimals = 2) {
  const size = Number(bytes) || 0
  if (!size) return '0 B'
  const unidades = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(size) / Math.log(1024)), unidades.length - 1)
  return `${(size / Math.pow(1024, i)).toFixed(i === 0 ? 0 : decimals)} ${unidades[i]}`
}

export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

export function pickRandom(list) {
  return Array.isArray(list) ? list[Math.floor(Math.random() * list.length)] : list
}

export function getRandom(extension = 'bin') {
  return `${Date.now()}-${randomBytes(4).toString('hex')}.${extension}`
}

export function capitalize(text = '') {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function isUrl(text = '') {
  return /^(https?:\/\/)?(www\.)?([\w-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(String(text).trim())
}

export function extractUrl(text = '') {
  const match = String(text).match(/https?:\/\/[^\s]+/i)
  return match ? match[0] : ''
}

export function escapeRegex(text = '') {
  return String(text).replace(/[|\\{}()[\]^$+*?.\-]/g, '\\$&')
}

export function parseMention(text = '') {
  return [...String(text).matchAll(/@(\d{6,20})/g)].map((match) => `${match[1]}@s.whatsapp.net`)
}

export function getSenderNumber(m) {
  const candidate =
    m?.key?.participantAlt ||
    m?.key?.remoteJidAlt ||
    m?.participant ||
    m?.sender ||
    m?.chat ||
    ''
  return String(candidate).split('@')[0].split(':')[0].replace(/\D/g, '')
}

export function jidToNumber(jid = '') {
  return String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
}

export function numberToJid(number = '') {
  return `${String(number).replace(/\D/g, '')}@s.whatsapp.net`
}

export function msToDate(ms) {
  return new Date(Number(ms)).toLocaleString('es-VE', { timeZone: 'America/Caracas' })
}

export async function fetchJson(url, options = {}, timeout = global.apis?.timeout || 30000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        accept: 'application/json, text/plain, */*',
        ...(options.headers || {}),
      },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    return data
  } finally {
    clearTimeout(timer)
  }
}

export async function fetchBuffer(url, { maxSize = global.maxDownload || 64 * 1024 * 1024, timeout = 120000 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'user-agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
      },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const size = Number(res.headers.get('content-length') || 0)
    if (size && size > maxSize) throw new Error(`El archivo pesa ${formatBytes(size)}, supera el límite permitido`)

    const chunks = []
    let total = 0
    for await (const chunk of res.body) {
      total += chunk.length
      if (total > maxSize) throw new Error(`El archivo supera el límite de ${formatBytes(maxSize)}`)
      chunks.push(Buffer.from(chunk))
    }
    return Buffer.concat(chunks)
  } finally {
    clearTimeout(timer)
  }
}

export function tempPath(filename) {
  const dir = path.join(global.rootDir || process.cwd(), 'tmp')
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  return path.join(dir, filename)
}
