// lib/esperas.js - espera la proxima respuesta de un usuario en un chat.
// Lo usa .buscar para que el usuario elija entre varios resultados.
const pendientes = new Map()

const clave = (chat, sender) => `${chat}:${sender}`

/** Espera un texto de ese usuario. Resuelve con null si se acaba el tiempo. */
export function esperarRespuesta(chat, sender, { timeoutMs = 60_000 } = {}) {
  const k = clave(chat, sender)
  cancelarEspera(chat, sender)
  return new Promise((resolver) => {
    const temporizador = setTimeout(() => {
      pendientes.delete(k)
      resolver(null)
    }, timeoutMs)
    temporizador.unref?.()
    pendientes.set(k, { resolver, temporizador })
  })
}

/** Entrega el texto a la espera activa. Devuelve true si habia una. */
export function resolverEspera(chat, sender, texto) {
  const k = clave(chat, sender)
  const espera = pendientes.get(k)
  if (!espera) return false
  clearTimeout(espera.temporizador)
  pendientes.delete(k)
  espera.resolver(String(texto ?? ''))
  return true
}

/** Cancela la espera (resuelve null) sin dejar el temporizador vivo. */
export function cancelarEspera(chat, sender) {
  const k = clave(chat, sender)
  const espera = pendientes.get(k)
  if (!espera) return false
  clearTimeout(espera.temporizador)
  pendientes.delete(k)
  espera.resolver(null)
  return true
}

export const hayEspera = (chat, sender) => pendientes.has(clave(chat, sender))
