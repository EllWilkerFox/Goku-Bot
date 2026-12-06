// Plugin "Restart": reinicia el bot completo (bot principal y subbots).
//   .restart -> cierra todo y vuelve a arrancar
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Variables que delatan un gestor de procesos: el gestor relanza el bot
// cuando el proceso termina, asi que no hay que lanzar otro a mano.
const SUPERVISOR_ENV = [
  'pm_id', 'PM2_HOME',        // pm2
  'INVOCATION_ID',            // systemd
  'P_SERVER_UUID',            // panel tipo Pterodactyl
  'FLY_APP_NAME', 'RENDER', 'RAILWAY_ENVIRONMENT', // hosting en la nube
]

/** Vuelve a ejecutar este mismo proceso (solo si nadie mas lo vigila). */
function relaunch() {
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

export default {
  name: 'restart',
  commands: ['restart', 'reiniciar'],
  category: 'owner',
  description: 'Reinicia el bot',
  ownerOnly: true,
  mainOnly: true,

  async run({ reply, config }) {
    await reply(`♻️ Reiniciando Goku Bot 🐉 *${config.botName}*...\nVuelvo en unos segundos.`)
    // Pequena espera para que el mensaje salga antes de cerrar la conexion
    setTimeout(() => {
      console.log('[restart] Reinicio pedido por el dueno')
      relaunch()
      process.exit(0)
    }, 800)
  },
}