import fs from 'fs'
import path from 'path'
import chalk from 'chalk'
import pino from 'pino'
import { Boom } from '@hapi/boom'
import {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys'
import { makeWASocket } from './simple.js'
import { socketOptions } from './socket.js'

const logger = pino({ timestamp: () => `,"time":"${new Date().toJSON()}"` }).child({ class: 'subbot' })
logger.level = 'fatal'

const subBotFolder = () => path.join(global.rootDir || process.cwd(), 'JadiBots')

function subBotPath(number) {
  return path.join(subBotFolder(), String(number))
}

function formatCode(code = '') {
  return String(code).match(/.{1,4}/g)?.join('-') || String(code)
}

async function waitForSocket(socket, timeout = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (socket.ws?.readyState === 1) return true
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return false
}

export async function createSubBot(number, parentConn = null) {
  const clean = String(number).replace(/\D/g, '')
  if (!clean || clean.length < 8) throw new Error('Número inválido, usa el formato con código de país')

  const current = global.subBots?.[clean]
  if (current?.user) {
    return { code: null, number: clean, already: true, user: current.user }
  }

  const botPath = subBotPath(clean)
  fs.mkdirSync(botPath, { recursive: true })

  const { state, saveCreds } = await useMultiFileAuthState(botPath)
  const { version } = await fetchLatestBaileysVersion()
  const socket = makeWASocket(socketOptions({ version, logger, state }))

  socket.ev.on('creds.update', saveCreds)

  const { handler } = await import('../handler.js')
  socket.handler = handler.bind(socket)
  socket.ev.on('messages.upsert', socket.handler)

  socket.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update
    if (connection === 'open') {
      console.log(chalk.green(`✨ Sub-bot conectado: ${clean}`))
      if (socket.user && !global.conns.some((conn) => conn.user?.jid === socket.user.jid)) {
        global.conns.push(socket)
      }
      global.subBots[clean] = socket
      if (parentConn) {
        parentConn
          .sendMessage(`${clean}@s.whatsapp.net`, { text: `✅ *Sub-bot ${clean} conectado.*` })
          .catch(() => {})
      }
    }
    if (connection === 'close') {
      const reason = new Boom(lastDisconnect?.error)?.output?.statusCode
      console.log(chalk.red(`💥 Sub-bot ${clean} cerrado. Razón: ${reason}`))
      if (reason === DisconnectReason.loggedOut || reason === 401) {
        delete global.subBots[clean]
        global.conns = global.conns.filter((conn) => conn.user?.jid !== socket.user?.jid)
        try {
          fs.rmSync(botPath, { recursive: true, force: true })
        } catch {}
      }
    }
  })

  global.subBots[clean] = socket

  if (state.creds.registered) {
    return { code: null, number: clean, already: true }
  }

  const ready = await waitForSocket(socket)
  if (!ready) throw new Error('No se pudo abrir la conexión para generar el código')

  const code = await socket.requestPairingCode(clean)
  return { code: formatCode(code), number: clean, already: false }
}

export async function stopSubBot(target = '') {
  const value = String(target).replace(/\D/g, '')
  const entry = Object.entries(global.subBots || {}).find(
    ([key, socket]) =>
      key === value ||
      socket.user?.id?.split(':')[0] === value ||
      socket.user?.jid?.startsWith(value)
  )
  if (!entry) return false

  const [key, socket] = entry
  try {
    await socket.logout().catch(() => {})
  } catch {}
  try {
    socket.ws?.close()
  } catch {}
  try {
    socket.ev.removeAllListeners()
  } catch {}

  delete global.subBots[key]
  global.conns = global.conns.filter((conn) => conn.user?.jid !== socket.user?.jid)

  try {
    fs.rmSync(subBotPath(key), { recursive: true, force: true })
  } catch {}

  return true
}

export function listSubBots() {
  return Object.entries(global.subBots || {}).map(([key, socket]) => ({
    number: key,
    jid: socket.user?.jid || `${key}@s.whatsapp.net`,
    name: socket.user?.name || '',
    connected: !!socket.user,
  }))
}

export function subBotCount() {
  return Object.keys(global.subBots || {}).length
}
