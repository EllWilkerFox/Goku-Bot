import fs from 'node:fs'
import path from 'node:path'

const DIR = path.resolve('./database')
const FILE = path.join(DIR, 'groups.json')

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'))
  } catch {
    return {}
  }
}

function writeAll(data) {
  try {
    fs.mkdirSync(DIR, { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2), 'utf8')
  } catch (e) {
    console.log('[groups] No se pudo guardar:', e.message)
  }
}

export function getGroup(chat) {
  const todos = readAll()
  return { antilink: false, antispam: false, ...(todos[chat] || {}) }
}

export function setGroup(chat, patch = {}) {
  const todos = readAll()
  const nuevo = { ...getGroup(chat), ...patch }
  todos[chat] = nuevo
  writeAll(todos)
  return nuevo
}

const metaCache = new Map()

export async function groupAdmins(sock, chat) {
  const guardado = metaCache.get(chat)
  if (guardado && Date.now() - guardado.at < 60000) return guardado.admins

  const meta = await sock.groupMetadata(chat)
  const admins = (meta.participants || [])
    .filter((p) => p.admin === 'admin' || p.admin === 'superadmin')
    .map((p) => p.id)

  metaCache.set(chat, { at: Date.now(), admins })
  return admins
}

const sinSufijo = (jid) => String(jid || '').split('@')[0].split(':')[0]

export async function esAdmin(sock, chat, jid) {
  try {
    const admins = await groupAdmins(sock, chat)
    const numero = sinSufijo(jid)
    return admins.some((a) => sinSufijo(a) === numero)
  } catch {
    return false
  }
}

export function olvidarCache(chat) {
  metaCache.delete(chat)
}
