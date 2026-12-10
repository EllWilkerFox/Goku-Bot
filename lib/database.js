import fs from 'node:fs/promises'
import path from 'node:path'

const DB_DIR = path.resolve('./database')
const DB_FILE = path.join(DB_DIR, 'economy.json')
const BACKUP_FILE = path.join(DB_DIR, 'economy.backup.json')

let cache = null
let saving = false

async function ensureDir() {
  try {
    await fs.mkdir(DB_DIR, { recursive: true })
  } catch {}
}

async function writeAtomic(file, data) {
  const tmp = `${file}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(tmp, file)
}

export async function loadDB() {
  if (cache) return cache
  await ensureDir()
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8')
    cache = JSON.parse(raw)
    if (!cache.users) cache.users = {}
  } catch {
    cache = { users: {} }
    await writeAtomic(DB_FILE, cache)
  }
  return cache
}

export async function saveDB(db = cache) {
  if (saving) return
  saving = true
  try {
    await ensureDir()
    await writeAtomic(DB_FILE, db)
    cache = db
  } finally {
    saving = false
  }
}

export async function backupDB() {
  try {
    const db = await loadDB()
    await writeAtomic(BACKUP_FILE, db)
    return true
  } catch {
    return false
  }
}

export async function restoreBackup() {
  try {
    const raw = await fs.readFile(BACKUP_FILE, 'utf8')
    const data = JSON.parse(raw)
    cache = data
    await saveDB(data)
    return true
  } catch {
    return false
  }
}

export function getCache() {
  return cache
}
