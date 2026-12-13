// lib/motor-llamadas.js - guarda el motor de llamadas del Baileys.
//
// El motor (WASM) gasta ~850 MB de RAM y no se apaga solo. Este modulo lo
// guarda para no levantarlo dos veces y para poder apagarlo con .borrarcache,
// que devuelve esa RAM al servidor.
let motor = null // { sock, voip }

const memoriaMb = () => Math.round(process.memoryUsage().rss / 1048576)

/** Motor ya listo para este socket, o null. */
export function obtenerMotor(sock) {
  return motor?.sock === sock ? motor.voip : null
}

export function guardarMotor(sock, voip) {
  motor = { sock, voip }
}

/**
 * Apaga el motor de llamadas y libera su RAM.
 * Devuelve { habia, antes, despues } en MB, o null si no habia motor.
 */
export async function liberarMotor() {
  if (!motor) return null
  const antes = memoriaMb()
  const { voip } = motor
  motor = null
  try {
    // Corta la llamada en curso (si hay) y destruye el motor WASM
    voip.disconnect?.()
  } catch {}
  await new Promise((r) => setTimeout(r, 1200))
  return { habia: true, antes, despues: memoriaMb() }
}
