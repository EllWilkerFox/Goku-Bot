// lib/cola.js - cola de trabajos y revision de espacio en disco.
// Las descargas pasan por aqui para no saturar la conexion ni la RAM.
import fsp from 'node:fs/promises'
import config from '../config.js'

/**
 * Cola con un maximo de trabajos a la vez. Los demas esperan su turno.
 * `run(fn)` devuelve lo mismo que devuelve `fn`.
 */
export function crearCola(max = 2) {
  let activos = 0
  const espera = []

  const siguiente = () => {
    if (activos >= max || !espera.length) return
    activos++
    const { fn, resolver, rechazar } = espera.shift()
    Promise.resolve()
      .then(fn)
      .then(resolver, rechazar)
      .finally(() => {
        activos--
        siguiente()
      })
  }

  return {
    run(fn) {
      return new Promise((resolver, rechazar) => {
        espera.push({ fn, resolver, rechazar })
        siguiente()
      })
    },
    get activos() {
      return activos
    },
    get pendientes() {
      return espera.length
    },
  }
}

/** Espacio libre en bytes, o null si el sistema no lo informa. */
export async function espacioLibre(dir = '.') {
  try {
    const info = await fsp.statfs(dir)
    return Number(info.bavail) * Number(info.bsize)
  } catch {
    return null
  }
}

/** Hay al menos `bytes` libres? Si no se puede saber, deja pasar. */
export async function hayEspacio(bytes, dir = '.') {
  const libre = await espacioLibre(dir)
  return libre === null || libre >= bytes
}

export const MB = 1024 * 1024
export const GB = 1024 * MB

// Por defecto dos descargas a la vez: mas solo gasta datos y disco sin ir mas
// rapido. Se puede cambiar en config.descargas.maxSimultaneas.
export const colaDescargas = crearCola(config.descargas?.maxSimultaneas ?? 2)
