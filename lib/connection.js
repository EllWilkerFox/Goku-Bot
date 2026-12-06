// Conexion generica: sirve para el bot principal y para cada subbot.
// Se encarga de login (QR / codigo), eventos y RECONEXION automatica.
import makeWASocket, {
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  fetchLatestBaileysVersion,
  DisconnectReason,
  Browsers,
} from '@whiskeysockets/baileys'
import pino from 'pino'
import qrcode from 'qrcode-terminal'
import fs from 'node:fs'
import config from '../config.js'
import { logError } from './logger.js'

const logger = pino({ level: 'silent' })
export const log = (id, ...args) => console.log(`[${id}]`, ...args)

/**
 * @param {object}   opts
 * @param {string}   opts.id             'main' o el numero del subbot
 * @param {string}   opts.sessionDir     carpeta de la sesion
 * @param {boolean}  [opts.isSubbot]
 * @param {'qr'|'code'} [opts.loginMethod]
 * @param {string}   [opts.phoneNumber]  numero para el codigo de vinculacion
 * @param {Function} [opts.askPhone]     () => Promise<string>  pide el numero si hace falta (bot principal)
 * @param {Function} [opts.onMessage]    (sock, m) => Promise
 * @param {Function} [opts.onPairingCode](code)
 * @param {Function} [opts.onOpen]       (sock) cada vez que conecta
 * @param {Function} [opts.onClosed]     (reason) solo cuando se cierra de forma DEFINITIVA
 */
export function createConnection(opts) {
  const {
    id, sessionDir, isSubbot = false,
    loginMethod = 'qr', phoneNumber = '', askPhone,
    onMessage, onPairingCode, onOpen, onClosed,
  } = opts

  const maxAttempts = isSubbot ? config.reconnect.maxAttempts.subbot : config.reconnect.maxAttempts.main

  let sock = null
  let stopped = false
  let starting = false
  let attempts = 0
  let retryTimer = null
  let phone = phoneNumber

  const ctrl = {
    id, isSubbot, sessionDir,
    status: 'idle', // idle | connecting | open | closed
    get sock() { return sock },
    start, stop, destroy,
  }

  const wipeSession = () => fs.rmSync(sessionDir, { recursive: true, force: true })

  async function start() {
    if (stopped || starting) return
    starting = true
    try {
      clearTimeout(retryTimer)
      ctrl.status = 'connecting'
      fs.mkdirSync(sessionDir, { recursive: true })

      const { state, saveCreds } = await useMultiFileAuthState(sessionDir)
      const { version } = await fetchLatestBaileysVersion().catch(() => ({}))

      const s = makeWASocket({
        ...(version ? { version } : {}),
        logger,
        auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
        browser: Browsers.ubuntu(config.browser),
        markOnlineOnConnect: false,
        syncFullHistory: false,
      })
      sock = s
      s.botId = id
      s.isSubbot = isSubbot
      s.ctrl = ctrl

      let pairingAsked = false

      s.ev.on('creds.update', saveCreds)

      s.ev.on('messages.upsert', ({ messages, type }) => {
        if (type !== 'notify') return
        for (const m of messages) {
          Promise.resolve(onMessage?.(s, m)).catch((e) => logError({ id, where: 'messages.upsert', error: e }))
        }
      })

      s.ev.on('connection.update', async (update) => {
        if (s !== sock) return // evento de un socket viejo
        const { connection, lastDisconnect, qr } = update
        try {
          // -- Login: llego un QR -> el socket esta listo para vincular --
          if (qr) {
            if (loginMethod === 'code' && phone) {
              if (!pairingAsked) {
                pairingAsked = true
                const raw = await s.requestPairingCode(phone.replace(/\D/g, ''))
                const code = raw.match(/.{1,4}/g)?.join('-') ?? raw
                log(id, 'CODIGO DE VINCULACION:', code)
                onPairingCode?.(code)
              }
            } else if (!isSubbot) {
              log(id, 'Escanea el QR (WhatsApp -> Dispositivos vinculados):')
              qrcode.generate(qr, { small: true })
            }
          }

          if (connection === 'open') {
            attempts = 0
            ctrl.status = 'open'
            log(id, 'Conectado OK')
            onOpen?.(s)
          }

          if (connection === 'close') await handleClose(lastDisconnect?.error, s)
        } catch (e) {
          logError({ id, where: 'connection.update', error: e })
        }
      })
    } finally {
      starting = false
    }
  }

  // -- RECONEXION ---------------------------------------------
  async function handleClose(error, s) {
    ctrl.status = 'closed'
    const code = error?.output?.statusCode
    log(id, `Conexion cerrada (${code ?? '?'}): ${error?.message ?? 'sin detalle'}`)
    if (stopped) return

    // 1) Cerraron la sesion desde el telefono (o la cuenta fue limitada)
    if (code === DisconnectReason.loggedOut || code === DisconnectReason.forbidden) {
      log(id, 'Sesion cerrada/revocada.')
      if (isSubbot) return destroy('logged-out')
      // Bot principal: borra la sesion y vuelve a pedir login
      ctrl.status = 'closed'
      setTimeout(async () => {
        wipeSession()
        if (loginMethod === 'code' && !phone && askPhone) phone = await askPhone()
        start()
      }, 2000)
      return
    }

    // 2) La misma sesion se abrio en otro lado -> no pelear por ella
    if (code === DisconnectReason.connectionReplaced) {
      log(id, 'Sesion abierta en otro lugar. No se reconecta (evita bucles).')
      return stop('replaced')
    }

    // 3) Reinicio requerido (ocurre justo despues de vincular) -> reconectar YA
    if (code === DisconnectReason.restartRequired) {
      log(id, 'Reinicio requerido. Reconectando...')
      return start()
    }

    // 4) Subbot que nunca termino de vincularse: no insistir
    if (isSubbot && !s.authState.creds.account) return destroy('pairing-failed')

    // 5) Cualquier otro motivo -> reintento con backoff exponencial
    attempts++
    if (maxAttempts && attempts > maxAttempts) {
      log(id, `${maxAttempts} reintentos fallidos. Me rindo (la sesion se conserva).`)
      return stop('max-attempts')
    }
    const wait = Math.min(config.reconnect.baseDelayMs * 2 ** (attempts - 1), config.reconnect.maxDelayMs)
    log(id, `Reintento #${attempts} en ${Math.round(wait / 1000)}s...`)
    retryTimer = setTimeout(start, wait)
  }

  function shutdown(reason, wipe) {
    if (stopped) return
    stopped = true
    clearTimeout(retryTimer)
    ctrl.status = 'closed'
    try { sock?.end(undefined) } catch {}
    if (wipe) setTimeout(wipeSession, 2000) // espera a que terminen de escribirse las creds
    onClosed?.(reason)
  }

  /** Cierra y CONSERVA la sesion (se restaura al reiniciar) */
  function stop(reason = 'stopped') { shutdown(reason, false) }
  /** Cierra y BORRA la sesion */
  function destroy(reason = 'destroyed') { shutdown(reason, true) }

  return ctrl
}
