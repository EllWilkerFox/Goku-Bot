// Administrador de subbots: crea, restaura, lista y detiene conexiones secundarias.
import fs from 'node:fs'
import path from 'node:path'
import config from '../config.js'
import { createConnection, log } from './connection.js'
import { handler } from '../handler.js'
import { isLinked, onlyDigits, sleep } from './utils.js'

const subbots = new Map() // numero -> ctrl

export const listSubbots = () => [...subbots.values()].map((c) => ({ id: c.id, status: c.status }))
export const countSubbots = () => subbots.size

function spawn(number, extra = {}) {
  const sessionDir = path.join(config.subbots.sessionsDir, number)
  const ctrl = createConnection({
    id: number,
    sessionDir,
    isSubbot: true,
    loginMethod: 'code',
    phoneNumber: number,
    onMessage: handler,
    ...extra,
    onClosed: (reason) => {
      subbots.delete(number)
      extra.onClosed?.(reason)
    },
  })
  subbots.set(number, ctrl)
  ctrl.start().catch((e) => {
    log(number, 'No se pudo iniciar:', e.message)
    ctrl.destroy('start-error')
  })
  return ctrl
}

/**
 * Crea un subbot. Resuelve con:
 *   { status: 'pairing', code }  -> hay que ingresar el codigo en WhatsApp
 *   { status: 'connected' }      -> ya estaba vinculado y se reconecto
 * `notify({ type: 'open' | 'closed', reason })` avisa de eventos posteriores.
 */
export function createSubbot({ number, notify }) {
  number = onlyDigits(number)
  const cfg = config.subbots
  if (!cfg.enabled) throw new Error('Los subbots estan desactivados.')
  if (number.length < 8 || number.length > 15) throw new Error('Numero invalido. Usa codigo de pais, sin + ni espacios.')
  if (subbots.has(number)) throw new Error('Ya hay un subbot activo con ese numero.')
  if (subbots.size >= cfg.max) throw new Error(`Se alcanzo el limite de ${cfg.max} subbots.`)

  return new Promise((resolve, reject) => {
    let settled = false
    let announced = false
    let pairingTimer = null
    const settle = (fn, v) => { if (!settled) { settled = true; fn(v) } }

    spawn(number, {
      onPairingCode: (code) => {
        settle(resolve, { status: 'pairing', code })
        pairingTimer = setTimeout(() => {
          if (subbots.get(number)?.status !== 'open') subbots.get(number)?.destroy('pairing-timeout')
        }, cfg.pairingTimeoutMs)
      },
      onOpen: () => {
        clearTimeout(pairingTimer)
        settle(resolve, { status: 'connected' })
        if (!announced) { announced = true; notify?.({ type: 'open' }) }
      },
      onClosed: (reason) => {
        clearTimeout(pairingTimer)
        settle(reject, new Error('No se pudo generar el codigo. Intenta de nuevo en unos segundos.'))
        notify?.({ type: 'closed', reason })
      },
    })
  })
}

/** Detiene un subbot. wipe=true borra tambien su sesion. */
export function stopSubbot(number, { wipe = true } = {}) {
  number = onlyDigits(number)
  const ctrl = subbots.get(number)
  if (ctrl) { wipe ? ctrl.destroy('removed') : ctrl.stop('stopped'); return true }
  const dir = path.join(config.subbots.sessionsDir, number)
  if (wipe && fs.existsSync(dir)) { fs.rmSync(dir, { recursive: true, force: true }); return true }
  return false
}

export function stopAllSubbots() {
  for (const c of [...subbots.values()]) c.stop('shutdown')
}

/** Al arrancar: reconecta los subbots guardados */
export async function restoreSubbots() {
  const cfg = config.subbots
  if (!cfg.enabled || !cfg.restoreOnStart || !fs.existsSync(cfg.sessionsDir)) return
  for (const number of fs.readdirSync(cfg.sessionsDir)) {
    const dir = path.join(cfg.sessionsDir, number)
    if (!fs.statSync(dir).isDirectory() || subbots.has(number)) continue
    if (!isLinked(dir)) { fs.rmSync(dir, { recursive: true, force: true }); continue } // vinculacion a medias
    log('subbots', `Restaurando ${number}`)
    spawn(number)
    await sleep(cfg.restoreDelayMs)
  }
}
