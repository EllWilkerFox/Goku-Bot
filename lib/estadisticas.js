// lib/estadisticas.js - contadores del bot (mensajes, comandos, descargas,
// errores). Se guardan en disco cada poco para no perderlos al reiniciar.
import fs from 'node:fs'
import path from 'node:path'

const ARCHIVO = path.resolve('./data/estadisticas.json')

let datos = null
let guardado = null

function cargar() {
  if (datos) return datos
  try {
    datos = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'))
  } catch {
    datos = null
  }
  datos = {
    mensajes: 0,
    comandos: 0,
    descargas: 0,
    errores: 0,
    inicio: Date.now(),
    ...(datos && typeof datos === 'object' ? datos : {}),
  }
  return datos
}

function guardar() {
  clearTimeout(guardado)
  guardado = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(ARCHIVO), { recursive: true })
      fs.writeFileSync(ARCHIVO, JSON.stringify(cargar(), null, 2))
    } catch {
      // sin disco no se guardan, pero los contadores siguen en memoria
    }
  }, 1500)
  guardado.unref?.()
}

const sumar = (campo) => {
  cargar()[campo]++
  guardar()
}

export const contarMensaje = () => sumar('mensajes')
export const contarComando = () => sumar('comandos')
export const contarDescarga = () => sumar('descargas')
export const contarError = () => sumar('errores')

/** Copia de los contadores para mostrar o guardar. */
export function resumen() {
  return { ...cargar() }
}
