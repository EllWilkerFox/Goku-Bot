// lib/host.js - datos reales de la maquina y del panel donde corre el bot.
import fs from 'node:fs'
import os from 'node:os'

/** Momento exacto en que arranco este proceso (se carga al inicio del bot). */
export const startedAt = Date.now()

const env = (...keys) => {
  for (const k of keys) {
    const v = process.env[k]
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return ''
}

const readFile = (file) => {
  try {
    return fs.readFileSync(file, 'utf8').trim()
  } catch {
    return ''
  }
}

/** Nombre real del sistema (ej. Ubuntu 22.04.4 LTS) */
export function distroName() {
  const txt = readFile('/etc/os-release')
  const m = txt.match(/^PRETTY_NAME="?([^"\n]+)"?/m)
  return m ? m[1] : `${os.type()} ${os.release()}`
}

/** Limite de RAM real del plan (cgroup / Docker / Pterodactyl), no la del host. */
export function memoryLimit() {
  const plan = Number(env('SERVER_MEMORY'))
  if (Number.isFinite(plan) && plan > 0) return plan * 1048576

  const max = readFile('/sys/fs/cgroup/memory.max')
  if (max && max !== 'max' && Number.isFinite(Number(max))) return Number(max)

  const v1 = Number(readFile('/sys/fs/cgroup/memory/memory.limit_in_bytes'))
  if (Number.isFinite(v1) && v1 > 0 && v1 < os.totalmem()) return v1

  return os.totalmem()
}

/**
 * Memoria real: uso y libre del plan (cgroup), no la del host.
 * Resta la cache (inactive_file) igual que docker stats.
 */
export function memoryInfo() {
  const limit = memoryLimit()
  let used = 0

  const actual = Number(readFile('/sys/fs/cgroup/memory.current'))
  if (Number.isFinite(actual) && actual > 0) {
    used = actual
    const stat = readFile('/sys/fs/cgroup/memory.stat')
    const cache = Number((stat.match(/^inactive_file\s+(\d+)/m) ?? [])[1])
    if (Number.isFinite(cache) && cache > 0 && cache < used) used -= cache
  } else {
    const v1 = Number(readFile('/sys/fs/cgroup/memory/memory.usage_in_bytes'))
    if (Number.isFinite(v1) && v1 > 0) used = v1
  }

  if (!used) used = Math.max(limit - os.freemem(), 0)

  const free = Math.max(limit - used, 0)
  const pct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0
  return { used, free, limit, pct }
}

/** IP local del servidor (la primera IPv4 que no sea interna) */
export function localIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) return net.address
    }
  }
  return ''
}

/**
 * Detecta el panel y el servidor por las variables de entorno que publican
 * los paneles conocidos. Lo que falte se toma de config.host.
 */
export function detectHost(hostConfig = {}) {
  const panel =
    env('HOST_PANEL', 'PANEL_NAME') ||
    (env('P_SERVER_UUID', 'PTERODACTYL', 'P_SERVER_LOCATION') && 'Pterodactyl') ||
    (env('RAILWAY_ENVIRONMENT', 'RAILWAY_SERVICE_NAME') && 'Railway') ||
    (env('RENDER_SERVICE_NAME', 'RENDER') && 'Render') ||
    (env('FLY_APP_NAME') && 'Fly.io') ||
    (env('KOYEB_APP_NAME', 'KOYEB_REGION') && 'Koyeb') ||
    (env('DYNO') && 'Heroku') ||
    (env('REPL_ID', 'REPL_SLUG') && 'Replit') ||
    (env('NORTHFLANK_WORKLOAD_ID') && 'Northflank') ||
    (env('TERMUX_VERSION') || env('PREFIX').includes('com.termux') ? 'Termux' : '') ||
    ''

  const name =
    env('HOST_NAME', 'HOSTNAME_PANEL', 'SERVER_NAME') ||
    env('P_SERVER_NAME', 'RAILWAY_SERVICE_NAME', 'RENDER_SERVICE_NAME') ||
    env('FLY_APP_NAME', 'KOYEB_APP_NAME', 'REPL_SLUG', 'DYNO') ||
    os.hostname()

  const server =
    env('HOST_SERVER', 'SERVER_NODO') ||
    env('P_SERVER_UUID', 'RAILWAY_SERVICE_NAME', 'KOYEB_SERVICE_NAME') ||
    os.hostname()

  const region =
    env('HOST_REGION', 'REGION') ||
    env('P_SERVER_LOCATION', 'RAILWAY_REGION', 'FLY_REGION', 'KOYEB_REGION', 'VERCEL_REGION') ||
    ''

  return {
    panel: hostConfig.panel || panel || 'No detectado',
    name: hostConfig.nombre || name || 'No detectado',
    server: hostConfig.servidor || server || 'No detectado',
    region: hostConfig.region || region,
    ip: env('SERVER_IP', 'HOST_IP') || localIp(),
  }
}
