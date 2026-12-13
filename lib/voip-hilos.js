// lib/voip-hilos.js - limite de memoria del motor de llamadas del Baileys.
//
// El motor VoIP (WASM) levanta 20 hilos worker. Medido en la VM: 20 hilos
// gastan ~1,3 GB de RAM, y con 1 hilo ya son ~775 MB. En un servidor de 1 GB
// el proceso muere con "Killed" al crear la llamada, antes de que suene.
//
// El Baileys lee el numero de hilos al cargarse, asi que hay que parchear su
// archivo antes de importarlo: por eso este modulo se importa primero en
// index.js. El parche se repite solo si `npm install` deja el Baileys nuevo.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

/** Hilos del motor: CALL_PTHREAD_POOL manda. Por defecto 4 (como un movil). */
export const HILOS_VOIP = Math.max(1, Math.min(20, Number(process.env.CALL_PTHREAD_POOL) || 4))

const BUSCADO = 'const PTHREAD_POOL_SIZE ='
const NUEVO = `${BUSCADO} Math.max(1, Math.min(20, Number(process.env.CALL_PTHREAD_POOL) || ${HILOS_VOIP}));`

/** Ruta de wasm-engine.js dentro del Baileys instalado. */
function rutaMotor() {
  const candidatos = []
  try {
    candidatos.push(path.join(path.dirname(require.resolve('@whiskeysockets/baileys')), 'VoIP', 'wasm-engine.js'))
  } catch {
    // sin resolver: se prueba la ruta normal
  }
  candidatos.push(
    path.join(process.cwd(), 'node_modules', '@whiskeysockets', 'baileys', 'lib', 'VoIP', 'wasm-engine.js'),
  )
  return candidatos.find((ruta) => fs.existsSync(ruta)) ?? null
}

/**
 * Deja el motor con HILOS_VOIP hilos. Se puede llamar varias veces: si el
 * archivo ya esta parcheado no hace nada. `avisar(texto)` cuenta el resultado.
 */
export function limitarMotorVoip(avisar = () => {}) {
  process.env.CALL_PTHREAD_POOL = String(HILOS_VOIP)

  const ruta = rutaMotor()
  if (!ruta) return avisar('no encontre wasm-engine.js del Baileys: siguen los 20 hilos')

  let codigo
  try {
    codigo = fs.readFileSync(ruta, 'utf8')
  } catch (e) {
    return avisar(`no pude leer wasm-engine.js (${e.message}): siguen los 20 hilos`)
  }

  if (codigo.includes('CALL_PTHREAD_POOL')) return avisar(`hilos del motor VoIP ya en ${HILOS_VOIP}`)

  const parche = codigo.replace(/const PTHREAD_POOL_SIZE = \d+;/, NUEVO)
  if (parche === codigo) return avisar('el Baileys cambio el motor: siguen los 20 hilos')

  try {
    fs.writeFileSync(ruta, parche)
    avisar(`hilos del motor VoIP: 20 -> ${HILOS_VOIP} (ahorra ~500 MB de RAM)`)
  } catch (e) {
    avisar(`no pude escribir wasm-engine.js (${e.message}): siguen los 20 hilos`)
  }
}

// Antes de que ningun otro modulo importe el Baileys.
limitarMotorVoip((texto) => console.log(`🎧 ${texto}`))
