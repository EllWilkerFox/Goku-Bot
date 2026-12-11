import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import config from '../config.js'

const PLUGINS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'plugins')

const plugins = new Map()
const errors = []
let commandMap = new Map()

function rebuild() {
  commandMap = new Map()
  for (const p of plugins.values()) {
    for (const c of p.commands) commandMap.set(c.toLowerCase(), p)
  }
}

async function loadFile(file) {
  try {
    const mod = await import(`${pathToFileURL(path.join(PLUGINS_DIR, file)).href}?v=${Date.now()}`)
    const p = mod.default
    if (!p || typeof p.run !== 'function' || !Array.isArray(p.commands) || !p.commands.length) {
      throw new Error('debe exportar por defecto { commands: [...], run(ctx) }')
    }
    plugins.set(file, { category: 'general', description: '', ...p, name: p.name ?? file.replace(/\.js$/, '') })
    return true
  } catch (e) {
    plugins.delete(file)
    const msg = e.message
      .replace(/Cannot find package '([^']+)' imported from .*/s, 'falta el paquete $1')
      .split('\n')[0]
    errors.push(`${file}: ${msg}`)
    return false
  } finally {
    rebuild()
  }
}

function resumen() {
  const total = [...plugins.values()].reduce((n, p) => n + p.commands.length, 0)
  console.log('')
  console.log(`✅ Comandos cargados correctamente: ${plugins.size} (${total} en total)`)
  console.log(`❌ Errores: ${errors.length}`)
  for (const e of errors) console.log(`   ┃ ${e}`)
  console.log('')
}

export async function loadPlugins() {
  fs.mkdirSync(PLUGINS_DIR, { recursive: true })
  errors.length = 0
  for (const file of fs.readdirSync(PLUGINS_DIR).filter((f) => f.endsWith('.js'))) await loadFile(file)
  resumen()

  if (config.hotReloadPlugins) {
    const timers = new Map()
    fs.watch(PLUGINS_DIR, (_evt, file) => {
      if (!file?.endsWith('.js')) return
      clearTimeout(timers.get(file))
      timers.set(file, setTimeout(async () => {
        if (fs.existsSync(path.join(PLUGINS_DIR, file))) {
          errors.length = 0
          await loadFile(file)
          resumen()
        } else {
          plugins.delete(file)
          rebuild()
          console.log(`[plugins] eliminado ${file}`)
        }
      }, 300))
    })
  }
}

export async function reloadPlugins() {
  const files = fs.readdirSync(PLUGINS_DIR).filter((f) => f.endsWith('.js'))
  errors.length = 0
  for (const file of files) await loadFile(file)
  for (const file of [...plugins.keys()]) {
    if (!files.includes(file)) {
      plugins.delete(file)
      rebuild()
    }
  }
  return { archivos: files.length, cargados: plugins.size, errores: [...errors] }
}

export const findCommand = (cmd) => commandMap.get(cmd)
export const getPlugins = () => [...plugins.values()]
