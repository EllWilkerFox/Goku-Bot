// index.js - arranque: plugins -> bot principal -> subbots guardados.
import fs from 'node:fs'
import readline from 'node:readline/promises'
import config from './config.js'
import { createConnection, log } from './lib/connection.js'
import { loadPlugins } from './lib/plugins.js'
import { restoreSubbots, stopAllSubbots } from './lib/subbots.js'
import { isLinked, onlyDigits } from './lib/utils.js'
import { logError } from './lib/logger.js'
import { respaldar } from './lib/respaldo.js'
import { iniciarAlertas } from './lib/alertas.js'
import { handler } from './handler.js'

process.on('unhandledRejection', (e) => logError({ id: 'main', where: 'unhandledRejection', error: e }))
process.on('uncaughtException', (e) => logError({ id: 'main', where: 'uncaughtException', error: e }))

/** Pregunta el numero por consola hasta que sea valido */
async function promptPhone() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  try {
    while (true) {
      const n = onlyDigits(await rl.question('Numero del bot (con codigo de pais, sin +): '))
      if (n.length >= 8 && n.length <= 15) return n
      console.log('Numero invalido. Ejemplo: 573001234567')
    }
  } finally {
    rl.close()
  }
}

/**
 * Baileys sube los medios con axios, pero su paquete no lo declara.
 * Sin esa dependencia cualquier medio falla con "Media upload failed on all hosts".
 */
async function checkMediaDeps() {
  try {
    await import('axios')
  } catch {
    console.log('⚠️  Falta el paquete axios (Baileys lo usa para subir imagenes, videos y documentos).')
    console.log('    Ejecuta:  npm install    y vuelve a iniciar el bot.')
  }
}

/** Al encender: si ya hay sesion vinculada no pregunta nada */
async function phoneForBoot() {
  const { sessionDir } = config.mainBot
  if (isLinked(sessionDir)) return ''
  fs.rmSync(sessionDir, { recursive: true, force: true }) // vinculacion a medias -> empezar de cero
  return promptPhone()
}

async function main() {
  await loadPlugins()
  await checkMediaDeps()

  const bot = createConnection({
    id: 'main',
    sessionDir: config.mainBot.sessionDir,
    isSubbot: false,
    loginMethod: 'code',
    phoneNumber: await phoneForBoot(),
    askPhone: promptPhone,
    onMessage: handler,
    onClosed: (reason) => log('main', `Bot principal detenido: ${reason}`),
  })
  await bot.start()

  // Los subbots guardados arrancan en paralelo, sin esperar al principal
  restoreSubbots().catch((e) => log('subbots', 'Error al restaurar:', e.message))

  // Respaldo de base y sesion: uno al arrancar y luego cada tantas horas
  respaldar('arranque').catch(() => {})
  const horas = config.respaldos?.cadaHoras ?? 6
  const respaldoPeriodico = setInterval(() => respaldar('programado').catch(() => {}), horas * 3600_000)
  respaldoPeriodico.unref?.()

  // Avisa al dueno si queda poco disco o si hay muchos errores
  iniciarAlertas({
    obtenerSock: () => bot.sock,
    owners: config.owners,
    espacioMinimoMB: config.alertas?.espacioLibreMB ?? 500,
    erroresMaximos: config.alertas?.erroresMaximos ?? 10,
    intervaloMs: (config.alertas?.cadaMinutos ?? 5) * 60_000,
  })

  const shutdown = () => {
    log('main', 'Cerrando...')
    stopAllSubbots() // conserva sesiones
    bot.stop('shutdown')
    setTimeout(() => process.exit(0), 500)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((e) => {
  logError({ id: 'main', where: 'arranque', error: e })
  process.exit(1)
})
