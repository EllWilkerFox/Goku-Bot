// lib/alertas.js - avisa a los duenos cuando algo va mal (poco disco o muchos
// errores seguidos). No manda el mismo aviso mas de una vez cada 30 minutos.
import { espacioLibre } from './cola.js'
import { resumen } from './estadisticas.js'

const MB = 1024 * 1024
const ESPERA_AVISO_MS = 30 * 60 * 1000

let ultimoAviso = 0
let erroresVistos = null

/**
 * @param {object}   opts
 * @param {Function} opts.obtenerSock  () => socket principal (puede ser null)
 * @param {string[]} opts.owners       numeros de los duenos
 * @param {number}   [opts.espacioMinimoMB]
 * @param {number}   [opts.erroresMaximos]  errores nuevos en una revision
 * @param {Function} [opts.registrar]  (texto) => void, para la consola
 */
export function iniciarAlertas({
  obtenerSock,
  owners = [],
  espacioMinimoMB = 500,
  erroresMaximos = 10,
  intervaloMs = 5 * 60 * 1000,
  registrar = (texto) => console.log('[alertas]', texto),
} = {}) {
  const revisar = async () => {
    const motivos = []

    const libre = await espacioLibre('.')
    if (libre !== null && libre < espacioMinimoMB * MB) {
      motivos.push(`Queda poco espacio en disco: ${(libre / MB).toFixed(0)} MB libres.`)
    }

    const { errores } = resumen()
    if (erroresVistos === null) erroresVistos = errores
    const nuevos = errores - erroresVistos
    erroresVistos = errores
    if (nuevos >= erroresMaximos) motivos.push(`Hubo ${nuevos} errores en los ultimos minutos.`)

    if (!motivos.length) return
    if (Date.now() - ultimoAviso < ESPERA_AVISO_MS) return
    ultimoAviso = Date.now()

    const texto = ['⚠️ *Aviso del bot*', '', ...motivos.map((m) => `• ${m}`)].join('\n')
    registrar(motivos.join(' '))

    const sock = obtenerSock?.()
    const destino = owners[0]
    if (!sock || !destino) return
    const jid = `${String(destino).replace(/\D/g, '')}@s.whatsapp.net`
    await sock.sendMessage(jid, { text: texto }).catch(() => {})
  }

  const temporizador = setInterval(revisar, intervaloMs)
  temporizador.unref?.()
  return () => clearInterval(temporizador)
}
