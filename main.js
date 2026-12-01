import fs from 'fs'
import path, { join } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { platform } from 'process'
import * as ws from 'ws'
import { readdirSync, statSync, unlinkSync, existsSync, readFileSync, watch, mkdirSync, rmSync } from 'fs'
import yargs from 'yargs'
import chalk from 'chalk'
import syntaxerror from 'syntax-error'
import { tmpdir } from 'os'
import { format } from 'util'
import pino from 'pino'
import { Boom } from '@hapi/boom'
import { makeWASocket, protoType, serialize } from './lib/simple.js'
import { socketOptions } from './lib/socket.js'
import { Low, JSONFile } from 'lowdb'
import lodash from 'lodash'
import readline from 'readline'
import qrcode from 'qrcode-terminal'
import QRCode from 'qrcode'
import { spawn } from 'child_process'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const databaseDir = path.join(rootDir, 'database')
const storageDir = path.join(rootDir, 'storage', 'databases')
const tempDir = path.join(rootDir, 'tmp')
const jadiBotDir = path.join(rootDir, 'JadiBots')
const sessionsDir = path.join(rootDir, 'sessions')

for (const dir of [databaseDir, storageDir, tempDir, jadiBotDir, sessionsDir]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

const logFile = path.join(databaseDir, 'logs.txt')
const errorFile = path.join(databaseDir, 'errores.txt')

const originalLog = console.log
const originalError = console.error

console.log = function (...args) {
  const msg = args
    .map((a) => {
      if (typeof a === 'object') {
        try {
          return JSON.stringify(a)
        } catch {
          return String(a)
        }
      }
      return String(a)
    })
    .join(' ')
  try {
    fs.appendFileSync(logFile, `[LOG] ${new Date().toISOString()} - ${msg}\n`)
  } catch {}
  originalLog.apply(console, args)
}

console.error = function (...args) {
  const msg = args
    .map((a) => {
      if (typeof a === 'object') {
        try {
          return JSON.stringify(a)
        } catch {
          return String(a)
        }
      }
      return String(a)
    })
    .join(' ')
  try {
    fs.appendFileSync(errorFile, `[ERROR] ${new Date().toISOString()} - ${msg}\n`)
  } catch {}
  originalError.apply(console, args)
}

process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = '1'
process.env.TMPDIR = tempDir

import './config.js'
import { createRequire } from 'module'

const {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
} = await import('@whiskeysockets/baileys')

protoType()
serialize()

global.__filename = function filename(pathURL = import.meta.url, rmPrefix = platform !== 'win32') {
  return rmPrefix
    ? /file:\/\/\//.test(pathURL)
      ? fileURLToPath(pathURL)
      : pathURL
    : pathToFileURL(pathURL).toString()
}
global.__dirname = function dirname(pathURL) {
  return path.dirname(global.__filename(pathURL, true))
}
global.__require = function require(dir = import.meta.url) {
  return createRequire(dir)
}

global.API = (name, path = '/', query = {}, apikeyqueryname) =>
  (name in global.APIs ? global.APIs[name] : name) +
  path +
  (query || apikeyqueryname
    ? '?' +
      new URLSearchParams(
        Object.entries({
          ...query,
          ...(apikeyqueryname
            ? { [apikeyqueryname]: global.APIKeys?.[name in global.APIs ? global.APIs[name] : name] }
            : {}),
        })
      )
    : '')

global.timestamp = { start: new Date() }
global.APIs = global.APIs || {}
global.APIKeys = global.APIKeys || {}

const __dirname = global.__dirname(import.meta.url)

console.log(chalk.bold.cyan('\n' + '═'.repeat(62)))
console.log(chalk.bold.yellow('        ⚡🐉  G O K U   B O T  🐉⚡'))
console.log(chalk.bold.cyan('═'.repeat(62)))
console.log(chalk.magenta('   「 ¡Hola! Soy Goku. ¿Listo para entrenar hoy? 」'))
console.log(chalk.bold.cyan('═'.repeat(62) + '\n'))

global.opts = new Object(yargs(process.argv.slice(2)).exitProcess(false).parse())
global.prefixSource = String(global.opts['prefix'] || global.defaultPrefix || '.')

const escapeClass = (text) => text.replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&')
global.buildPrefix = (prefix = global.prefixSource) => new RegExp('^[' + escapeClass(prefix) + ']')
global.prefix = global.buildPrefix()

global.db = new Low(new JSONFile(path.join(storageDir, 'database.json')))

global.isDatabaseModified = false
global.markDatabaseModified = () => {
  global.isDatabaseModified = true
}

global.DATABASE = global.db
global.loadDatabase = async function loadDatabase() {
  if (global.db.READ)
    return new Promise((resolve) =>
      setInterval(async function () {
        if (!global.db.READ) {
          clearInterval(this)
          resolve(global.db.data == null ? global.loadDatabase() : global.db.data)
        }
      }, 1 * 1000)
    )
  if (global.db.data !== null) return
  global.db.READ = true
  await global.db.read().catch(console.error)
  global.db.READ = null
  global.db.data = {
    users: {},
    chats: {},
    stats: {},
    msgs: {},
    sticker: {},
    settings: {},
    ...(global.db.data || {}),
  }
  global.db.chain = lodash.chain(global.db.data)

  const originalSet = global.db.chain.set.bind(global.db.chain)
  global.db.chain.set = (...args) => {
    const result = originalSet(...args)
    global.markDatabaseModified()
    return result
  }
}

global.authFile = sessionsDir
const { state, saveCreds } = await useMultiFileAuthState(global.authFile)
const { version } = await fetchLatestBaileysVersion()

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const question = (texto) => new Promise((resolver) => rl.question(texto, resolver))

const logger = pino({
  timestamp: () => `,"time":"${new Date().toJSON()}"`,
}).child({ class: 'client' })
logger.level = 'fatal'

const connectionOptions = socketOptions({ version, logger, state })

global.conn = makeWASocket(connectionOptions)
global.conns = global.conns || []
global.subBots = global.subBots || {}
let conn = global.conn

let handler
try {
  const handlerModule = await import('./handler.js')
  handler = handlerModule.handler
  console.log(chalk.green('✅ Handler de Goku Bot cargado'))
} catch (e) {
  console.error(chalk.red('💥 No se pudo cargar handler.js:'), e)
  process.exit(1)
}

async function reconnectSubBot(botPath) {
  const botName = path.basename(botPath)
  console.log(chalk.yellow(`🌀 Despertando sub-bot: ${botName}`))
  try {
    const { state: subBotState, saveCreds: saveSubBotCreds } = await useMultiFileAuthState(botPath)

    if (!subBotState.creds.registered) {
      console.warn(chalk.yellow(`⚠️ El sub-bot ${botName} no está registrado`))
      return
    }

    const subBotConn = makeWASocket(socketOptions({ version, logger, state: subBotState }))

    subBotConn.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect } = update
      if (connection === 'open') {
        console.log(chalk.green(`✨ Sub-bot conectado: ${botName}`))
        const yaExiste = global.conns.some((c) => c.user?.jid === subBotConn.user?.jid)
        if (!yaExiste) {
          global.conns.push(subBotConn)
          global.subBots[botName] = subBotConn
          console.log(chalk.green(`⚡ Ki fusionado: ${subBotConn.user?.jid}`))
        }
      } else if (connection === 'close') {
        const reason = new Boom(lastDisconnect?.error)?.output?.statusCode
        console.error(chalk.red(`💥 Sub-bot ${botName} desconectado. Razón: ${reason}`))
        if (reason === DisconnectReason.loggedOut || reason === 401) {
          console.log(chalk.red(`❌ Sesión cerrada. Eliminando sub-bot ${botName}`))
          global.conns = global.conns.filter((c) => c.user?.jid !== subBotConn.user?.jid)
          delete global.subBots[botName]
          try {
            rmSync(botPath, { recursive: true, force: true })
            console.log(chalk.green(`✅ Sub-bot eliminado: ${botName}`))
          } catch (e) {
            console.error(chalk.red(`❌ No se pudo eliminar ${botName}: ${e}`))
          }
        }
      }
    })

    subBotConn.ev.on('creds.update', saveSubBotCreds)
    subBotConn.handler = handler.bind(subBotConn)
    subBotConn.ev.on('messages.upsert', subBotConn.handler)
    global.subBots[botName] = subBotConn

    if (!subBotConn.user && subBotConn.authState?.creds?.me) {
      subBotConn.user = subBotConn.authState.creds.me
    }
  } catch (e) {
    console.error(chalk.red(`💥 Error al despertar el sub-bot ${botName}:`), e)
  }
}

async function startSubBots() {
  if (!existsSync(jadiBotDir)) mkdirSync(jadiBotDir, { recursive: true })

  const readJadiBot = readdirSync(jadiBotDir).filter(
    (entry) => !entry.startsWith('.') && statSync(join(jadiBotDir, entry)).isDirectory()
  )
  if (!readJadiBot.length) {
    console.log(chalk.gray('🌙 No hay sub-bots guardados todavía'))
    return
  }

  console.log(chalk.magenta(`🌀 Revisando sub-bots guardados: ${readJadiBot.length}`))
  for (const subBotDir of readJadiBot) {
    const botPath = join(jadiBotDir, subBotDir)
    if (!statSync(botPath).isDirectory()) continue
    const readBotPath = readdirSync(botPath)
    if (readBotPath.includes('creds.json')) {
      console.log(chalk.magenta(`⚡ Sub-bot detectado: ${subBotDir}`))
      await reconnectSubBot(botPath)
    } else {
      console.log(chalk.yellow(`⚠️ Sub-bot incompleto (sin creds.json): ${subBotDir}`))
    }
  }
  console.log(chalk.magenta('✅ Sub-bots revisados'))
}

await startSubBots()

async function handleLogin() {
  if (conn.authState.creds.registered) {
    console.log(chalk.green('✅ El número principal ya está registrado'))
    return
  }

  let loginMethod = await question(
    chalk.green(
      `\n` +
        `╔════════════════════════════════════╗\n` +
        `║        🐉 GOKU BOT LOGIN 🐉        ║\n` +
        `╠════════════════════════════════════╣\n` +
        `║ ¿Cómo quieres conectar el bot?     ║\n` +
        `║                                    ║\n` +
        `║ 📱 Escribe "code" para código de   ║\n` +
        `║    emparejamiento                  ║\n` +
        `║                                    ║\n` +
        `║ 🔳 Presiona Enter para usar QR     ║\n` +
        `╚════════════════════════════════════╝\n` +
        `\n` +
        `> `
    )
  )

  loginMethod = loginMethod.toLowerCase().trim()

  if (loginMethod === 'code') {
    let phoneNumber = await question(
      chalk.cyan('📱 Escribe el número de WhatsApp con código de país (ej: 584125877491):\n> ')
    )
    phoneNumber = phoneNumber.replace(/\D/g, '')

    if (typeof conn.requestPairingCode === 'function') {
      try {
        console.log(chalk.yellow('🌀 Conectando con WhatsApp...'))
        await waitSocketOpen(conn)
        console.log(chalk.yellow('🌀 Generando código de emparejamiento...'))
        let code = await requestPairing(conn, phoneNumber)
        code = code?.match(/.{1,4}/g)?.join('-') || code
        console.log(chalk.bold.green('\n════════════════════════════════════'))
        console.log(chalk.bold.yellow('   🔐 CÓDIGO DE EMPAREJAMIENTO:'))
        console.log(chalk.bold.cyan(`      ${code}`))
        console.log(chalk.bold.green('════════════════════════════════════\n'))
      } catch (e) {
        console.log(chalk.red('❌ Error al pedir el código de emparejamiento:'), e.message || e)
        console.log(chalk.yellow('💡 Reinicia el bot y elige QR si sigue fallando.'))
      }
    } else {
      console.log(chalk.red('❌ Tu versión de Baileys no soporta emparejamiento por código.'))
    }
  } else {
    console.log(chalk.yellow('🔳 Generando código QR, escanéalo desde WhatsApp...\n'))
    conn.ev.on('connection.update', async ({ qr }) => {
      if (qr) {
        console.log(chalk.green('📱 ESCANEA ESTE CÓDIGO QR:'))
        qrcode.generate(qr, { small: true })
        try {
          const qrFile = path.join(sessionsDir, 'qr.png')
          await QRCode.toFile(qrFile, qr, { width: 600, margin: 2 })
          console.log(chalk.gray(`🖼️ QR guardado en ${qrFile}`))
        } catch {}
        console.log(chalk.yellow('\n⏳ Esperando escaneo...\n'))
      }
    })
  }
}

function isSocketOpen(conn) {
  return Boolean(conn?.ws?.isOpen || conn?.ws?.readyState === ws.OPEN || conn?.ws?.socket)
}

function waitSocketOpen(conn, timeout = 30000) {
  return new Promise((resolve) => {
    if (isSocketOpen(conn)) return resolve(true)
    let timer
    const poll = setInterval(() => {
      if (isSocketOpen(conn)) finish(true)
    }, 400)
    const listener = ({ connection }) => {
      if (connection === 'open' || isSocketOpen(conn)) finish(true)
      else if (connection === 'close') finish(false)
    }
    const finish = (opened) => {
      clearInterval(poll)
      clearTimeout(timer)
      conn.ev.off('connection.update', listener)
      resolve(opened)
    }
    timer = setTimeout(() => finish(isSocketOpen(conn)), timeout)
    conn.ev.on('connection.update', listener)
  })
}

async function requestPairing(conn, phoneNumber, attempts = 3) {
  let lastError
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await conn.requestPairingCode(phoneNumber)
    } catch (error) {
      lastError = error
      if (attempt < attempts) {
        console.log(chalk.gray(`↻ Reintentando código (${attempt}/${attempts - 1})...`))
        await new Promise((resolve) => setTimeout(resolve, 2500))
        await waitSocketOpen(conn, 15000)
      }
    }
  }
  throw lastError
}

await handleLogin()

conn.isInit = false
conn.well = false

if (!global.opts['test']) {
  if (global.db) {
    setInterval(async () => {
      if (global.db.data && global.isDatabaseModified) {
        await global.db.write()
        global.isDatabaseModified = false
        console.log(chalk.gray('💾 [GOKU] Base de datos guardada'))
      }
      if (global.opts['autocleartmp']) {
        const tmp = [tmpdir(), 'tmp', 'serbot']
        tmp.forEach((filename) => {
          spawn('find', [filename, '-amin', '3', '-type', 'f', '-delete'])
        })
      }
    }, 30 * 1000)
  }
}

function clearTmp() {
  try {
    const filenames = readdirSync(tempDir)
      .filter((file) => !file.startsWith('.'))
      .map((file) => join(tempDir, file))
    for (const file of filenames) {
      const stats = statSync(file)
      if (stats.isFile() && Date.now() - stats.mtimeMs >= 60 * 1000) unlinkSync(file)
    }
  } catch {}
}

setInterval(() => {
  if (global.stopped === 'close' || !conn || !conn.user) return
  clearTmp()
}, 180000)

if (typeof global.gc === 'function') {
  setInterval(() => {
    global.gc()
  }, 180000)
} else {
  console.log(chalk.yellow('⚠️ Para optimizar memoria ejecuta con --expose-gc (npm start)'))
}

async function connectionUpdate(update) {
  const { connection, lastDisconnect, isNewLogin } = update
  global.stopped = connection

  if (isNewLogin) {
    conn.isInit = true
    console.log(chalk.green('✅ Nuevo inicio de sesión detectado'))
  }

  const code =
    lastDisconnect?.error?.output?.statusCode || lastDisconnect?.error?.output?.payload?.statusCode

  if (code && code !== DisconnectReason.loggedOut && conn?.ws?.socket == null) {
    await global.reloadHandler(true).catch(console.error)
    global.timestamp.connect = new Date()
  }

  if (global.db.data == null) await loadDatabase()

  if (connection === 'open') {
    console.log(chalk.bold.green('\n════════════════════════════════════'))
    console.log(chalk.bold.yellow('   🐉 GOKU BOT ESTÁ EN LÍNEA 🐉'))
    console.log(chalk.bold.cyan(`   👤 Usuario: ${conn.user?.name || 'Goku'} `))
    console.log(chalk.bold.cyan(`   📱 Número: ${conn.user?.id?.split(':')[0] || 'Desconocido'} `))
    console.log(chalk.bold.green('════════════════════════════════════\n'))
  }

  const reason = new Boom(lastDisconnect?.error)?.output?.statusCode

  if (reason === 405) {
    if (conn.authState?.creds?.registered && existsSync(path.join(sessionsDir, 'creds.json'))) {
      unlinkSync(path.join(sessionsDir, 'creds.json'))
      console.log(chalk.bold.redBright('⚠️ Conexión reemplazada, sesión eliminada'))
    } else {
      console.log(chalk.bold.redBright('⚠️ WhatsApp rechazó la conexión (405), reintentando...'))
    }
    process.send?.('reset')
  }

  if (connection === 'close') {
    switch (reason) {
      case DisconnectReason.badSession:
        conn.logger.error(`❌ Sesión incorrecta, elimina la carpeta ${global.authFile}`)
        break
      case DisconnectReason.connectionClosed:
      case DisconnectReason.connectionLost:
      case DisconnectReason.timedOut:
        conn.logger.warn('⚠️ Conexión perdida, reconectando...')
        await global.reloadHandler(true).catch(console.error)
        break
      case DisconnectReason.connectionReplaced:
        conn.logger.error('⚠️ Conexión reemplazada, se abrió otra sesión')
        break
      case DisconnectReason.loggedOut:
        conn.logger.error(`❌ Sesión cerrada, elimina la carpeta ${global.authFile}`)
        break
      case DisconnectReason.restartRequired:
        conn.logger.info('🔄 Reinicio necesario')
        await global.reloadHandler(true).catch(console.error)
        break
      default:
        conn.logger.warn(`❓ Desconexión desconocida: ${reason || ''}`)
        await global.reloadHandler(true).catch(console.error)
        break
    }
  }
}

process.on('uncaughtException', (err) => {
  console.error(chalk.red('💥 [GOKU] Error no capturado:'), err)
})
process.on('unhandledRejection', (err) => {
  console.error(chalk.red('💥 [GOKU] Promesa rechazada:'), err)
})

let isInit = true

global.reloadHandler = async function (restartConn) {
  try {
    const Handler = await import(`./handler.js?update=${Date.now()}`).catch(console.error)
    if (Handler?.handler) handler = Handler.handler
  } catch (e) {
    console.error(`💥 Fallo al recargar handler.js: ${e}`)
  }

  if (restartConn) {
    try {
      if (global.conn.ws) global.conn.ws.close()
    } catch {}
    global.conn.ev.removeAllListeners()
    global.conn = makeWASocket(connectionOptions)
    conn = global.conn
    isInit = true
  }

  if (!isInit) {
    conn.ev.off('messages.upsert', conn.handler)
    conn.ev.off('connection.update', conn.connectionUpdate)
    conn.ev.off('creds.update', conn.credsUpdate)
  }

  conn.handler = handler.bind(global.conn)
  conn.connectionUpdate = connectionUpdate.bind(global.conn)
  conn.credsUpdate = saveCreds.bind(global.conn, true)

  conn.ev.on('messages.upsert', conn.handler)
  conn.ev.on('connection.update', conn.connectionUpdate)
  conn.ev.on('creds.update', conn.credsUpdate)

  isInit = false
  return true
}

const pluginFolder = path.join(rootDir, 'plugins')
const pluginFilter = (filename) => /\.js$/.test(filename)
global.plugins = {}

async function filesInit() {
  console.log(chalk.blue('📂 Cargando técnicas de Goku Bot (plugins)...'))
  let loaded = 0
  for (const filename of readdirSync(pluginFolder).filter(pluginFilter).sort()) {
    try {
      const file = global.__filename(join(pluginFolder, filename))
      const module = await import(file)
      global.plugins[filename] = module.default || module
      loaded++
    } catch (e) {
      conn.logger.error(`Error al cargar el plugin '${filename}': ${e}`)
      delete global.plugins[filename]
    }
  }
  console.log(chalk.green(`✅ ${loaded} plugins cargados`))
}

await filesInit()

global.reload = async (_ev, filename) => {
  if (!pluginFilter(filename)) return
  const dir = global.__filename(join(pluginFolder, filename), true)
  if (filename in global.plugins) {
    if (existsSync(dir)) conn.logger.info(`🔄 Plugin actualizado - '${filename}'`)
    else {
      conn.logger.warn(`🗑️ Plugin eliminado - '${filename}'`)
      return delete global.plugins[filename]
    }
  } else conn.logger.info(`✨ Nuevo plugin - '${filename}'`)

  const err = syntaxerror(readFileSync(dir), filename, {
    sourceType: 'module',
    allowAwaitOutsideFunction: true,
  })
  if (err) conn.logger.error(`❌ Error de sintaxis en '${filename}':\n${format(err)}`)
  else {
    try {
      const module = await import(`${global.__filename(dir)}?update=${Date.now()}`)
      global.plugins[filename] = module.default || module
    } catch (e) {
      conn.logger.error(`❌ Error al cargar el plugin '${filename}':\n${format(e)}`)
    } finally {
      global.plugins = Object.fromEntries(Object.entries(global.plugins).sort(([a], [b]) => a.localeCompare(b)))
    }
  }
}
Object.freeze(global.reload)

watch(pluginFolder, global.reload)
await global.reloadHandler()

console.log(chalk.bold.magenta('\n' + '⭐'.repeat(30)))
console.log(chalk.bold.yellow('   🐉 GOKU BOT - LISTO PARA PELEAR 🐉'))
console.log(chalk.bold.cyan('   「 El poder de un Saiyajin no tiene límites 」'))
console.log(chalk.bold.magenta('⭐'.repeat(30) + '\n'))

process.on('SIGINT', () => {
  try {
    rl.close()
  } catch {}
  process.exit(0)
})
