// lib/database.js - base de datos de la economia en JSON.
// Las escrituras se hacen en fila (una tras otra) y nunca se descartan: un
// guardado que llega mientras otro escribe espera su turno. Antes de
// sobreescribir se guarda la version anterior como economy.backup.json.
import fs from 'node:fs/promises'
import path from 'node:path'

const DB_DIR = path.resolve('./database')
const DB_FILE = path.join(DB_DIR, 'economy.json')
const BACKUP_FILE = path.join(DB_DIR, 'economy.backup.json')

let cache = null
let cola = Promise.resolve()

async function ensureDir() {
  try {
    await fs.mkdir(DB_DIR, { recursive: true })
  } catch {}
}

async function writeAtomic(file, data) {
  const tmp = `${file}.${process.pid}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(tmp, file)
}

async function leerJson(file) {
  const data = JSON.parse(await fs.readFile(file, 'utf8'))
  if (!data.users) data.users = {}
  return data
}

/** Lee la base: primero la principal y, si esta rota, el respaldo. */
export async function loadDB() {
  if (cache) return cache
  await ensureDir()

  for (const archivo of [DB_FILE, BACKUP_FILE]) {
    try {
      cache = await leerJson(archivo)
      return cache
    } catch {
      // se prueba el siguiente
    }
  }

  cache = { users: {} }
  await writeAtomic(DB_FILE, cache)
  return cache
}

/**
 * Guarda la base. Las llamadas se ponen en fila: ninguna se pierde aunque
 * lleguen al mismo tiempo.
 */
export async function saveDB(db = cache) {
  if (!db) return false
  cache = db

  cola = cola
    .then(async () => {
      await ensureDir()
      // La version anterior queda como respaldo: si el guardado nuevo sale
      // mal, loadDB puede volver a ella.
      try {
        await fs.copyFile(DB_FILE, BACKUP_FILE)
      } catch {}
      await writeAtomic(DB_FILE, db)
      return true
    })
    .catch((e) => {
      console.log('[db] no se pudo guardar:', e.message)
      return false
    })

  return cola
}

/** Espera a que terminen los guardados pendientes (apagado ordenado). */
export async function flushDB() {
  await cola.catch(() => {})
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
    const data = await leerJson(BACKUP_FILE)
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
