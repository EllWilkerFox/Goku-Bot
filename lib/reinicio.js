import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const SUPERVISOR_ENV = [
  'pm_id', 'PM2_HOME',
  'INVOCATION_ID',
  'P_SERVER_UUID',
  'FLY_APP_NAME', 'RENDER', 'RAILWAY_ENVIRONMENT',
]

export function relanzar() {
  const supervised = SUPERVISOR_ENV.some((v) => process.env[v])
  if (supervised) return
  try {
    spawn(process.execPath, process.argv.slice(1), {
      cwd: ROOT,
      detached: true,
      stdio: 'inherit',
      env: process.env,
    }).unref()
  } catch (e) {
    console.log('[restart] No se pudo relanzar Goku Bot:', e.message)
  }
}

export function reiniciar(motivo, { espera = 800 } = {}) {
  console.log(`[restart] ${motivo}`)
  setTimeout(() => {
    relanzar()
    process.exit(0)
  }, espera)
}
