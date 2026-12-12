// lib/respaldo.js - copia de seguridad de la base de datos y de la sesion
// principal. Se guardan las ultimas copias en ./backups.
import fs from 'node:fs/promises'
import path from 'node:path'

const DIR = path.resolve('./backups')
const MAXIMO = 5

const ARCHIVOS = [
  ['database/economy.json', 'economy.json'],
  ['sessions/main/creds.json', 'creds-main.json'],
]

async function limpiar() {
  try {
    const entradas = await fs.readdir(DIR, { withFileTypes: true })
    const carpetas = entradas.filter((e) => e.isDirectory()).map((e) => e.name).sort().reverse()
    for (const vieja of carpetas.slice(MAXIMO)) {
      await fs.rm(path.join(DIR, vieja), { recursive: true, force: true })
    }
  } catch {
    // sin carpeta no hay nada que limpiar
  }
}

/** Hace una copia con fecha. Devuelve { ok, destino?, copiados }. */
export async function respaldar(motivo = 'manual') {
  const sello = new Date().toISOString().replace(/[:.]/g, '-')
  const destino = path.join(DIR, sello)
  await fs.mkdir(destino, { recursive: true })

  let copiados = 0
  for (const [origen, nombre] of ARCHIVOS) {
    try {
      await fs.copyFile(path.resolve(origen), path.join(destino, nombre))
      copiados++
    } catch {
      // el archivo puede no existir todavia (bot sin sesion o sin economia)
    }
  }

  if (!copiados) {
    await fs.rm(destino, { recursive: true, force: true }).catch(() => {})
    return { ok: false, copiados, detalle: 'no habia archivos para respaldar' }
  }

  await fs.writeFile(path.join(destino, 'info.json'), JSON.stringify({ motivo, fecha: Date.now() }))
  await limpiar()
  return { ok: true, copiados, destino: sello }
}
