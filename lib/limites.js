// lib/limites.js - limite de pedidos por usuario en una ventana de tiempo.
// Evita que una sola persona acapare las descargas del bot.
const usos = new Map()

export const LIMITE_DESCARGAS = { max: 10, ventanaMs: 10 * 60 * 1000 }

/**
 * Anota un pedido y dice si se permite.
 * Devuelve { permitido, restantes, esperarMs }.
 */
export function revisarLimite(clave, { max = 10, ventanaMs = 10 * 60 * 1000, ahora = Date.now() } = {}) {
  const lista = (usos.get(clave) ?? []).filter((t) => ahora - t < ventanaMs)

  if (lista.length >= max) {
    usos.set(clave, lista)
    return { permitido: false, restantes: 0, esperarMs: lista[0] + ventanaMs - ahora }
  }

  lista.push(ahora)
  usos.set(clave, lista)
  return { permitido: true, restantes: max - lista.length, esperarMs: 0 }
}

export function limpiarLimites(ventanaMs = 60 * 60 * 1000, ahora = Date.now()) {
  for (const [clave, lista] of usos) {
    const vigentes = lista.filter((t) => ahora - t < ventanaMs)
    if (vigentes.length) usos.set(clave, vigentes)
    else usos.delete(clave)
  }
}

export function reiniciarLimites() {
  usos.clear()
}
