// lib/descargas-activas.js - descargas en curso por chat.
// Permite mostrar progreso y cancelar con .cancelar.
const activas = new Map() // chat -> { control, inicio }

/** Registra una descarga y devuelve su AbortController. */
export function iniciarDescarga(chat) {
  // Si habia otra descarga en ese chat, se corta: una conversacion, una descarga
  activas.get(chat)?.control.abort()
  const control = new AbortController()
  activas.set(chat, { control, inicio: Date.now() })
  return control
}

export function terminarDescarga(chat) {
  activas.delete(chat)
}

/** Cancela la descarga del chat. Devuelve false si no habia ninguna. */
export function cancelarDescarga(chat) {
  const activa = activas.get(chat)
  if (!activa) return false
  activa.control.abort()
  activas.delete(chat)
  return true
}

export const descargaActiva = (chat) => Boolean(activas.get(chat))

export const senalDe = (chat) => activas.get(chat)?.control.signal

export const inicioDe = (chat) => activas.get(chat)?.inicio ?? 0
