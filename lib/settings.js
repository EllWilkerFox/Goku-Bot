import fs from 'node:fs'
import path from 'node:path'

const DIR = path.resolve('./database')
const FILE = path.join(DIR, 'settings.json')

export function readSettings() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'))
  } catch {
    return {}
  }
}

export function writeSettings(patch = {}) {
  const data = { ...readSettings(), ...patch }
  try {
    fs.mkdirSync(DIR, { recursive: true })
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2), 'utf8')
  } catch (e) {
    console.log('[settings] No se pudo guardar:', e.message)
  }
  return data
}

export function applySettings(config) {
  const s = readSettings()
  if (Array.isArray(s.prefixes) && s.prefixes.length) config.prefixes = s.prefixes
  if (typeof s.botName === 'string' && s.botName.trim()) config.botName = s.botName
  return s
}
