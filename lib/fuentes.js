// lib/fuentes.js - memoria de que fuentes y scrapers responden bien.
// Cada fallo baja la prioridad y, con 3 fallos seguidos, la fuente se manda al
// fondo para que el bot use primero las que si funcionan. Se guarda en disco.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ARCHIVO = path.join(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  'data',
  'fuentes.json',
)

let datos = null
let pendiente = null

function cargar() {
  if (datos) return datos
  try {
    datos = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'))
  } catch {
    datos = {}
  }
  if (!datos || typeof datos !== 'object') datos = {}
  return datos
}

function guardar() {
  clearTimeout(pendiente)
  pendiente = setTimeout(() => {
    try {
      fs.mkdirSync(path.dirname(ARCHIVO), { recursive: true })
      fs.writeFileSync(ARCHIVO, JSON.stringify(datos, null, 2))
    } catch {
      // si no se puede guardar, el aprendizaje sigue en memoria
    }
  }, 400)
  pendiente.unref?.()
}

const registro = (nombre) => {
  const d = cargar()
  if (!d[nombre]) d[nombre] = { ok: 0, fallos: 0, racha: 0 }
  return d[nombre]
}

/** Cuanto mas alto, mejor. Las que acumulan fallos seguidos caen al fondo. */
function puntaje(nombre) {
  const e = cargar()[nombre]
  if (!e) return 0
  if (e.racha >= 3) return -1000 - e.racha
  const total = e.ok + e.fallos
  return (total ? e.ok / total : 0) - e.racha * 0.5
}

/** Ordena los nombres de mejor a peor conservando el orden original en empates. */
export function ordenar(nombres) {
  return [...nombres]
    .map((n, i) => ({ n, i, p: puntaje(n) }))
    .sort((a, b) => b.p - a.p || a.i - b.i)
    .map((x) => x.n)
}

export function anotarExito(nombre) {
  const e = registro(nombre)
  e.ok++
  e.racha = 0
  guardar()
}

export function anotarFallo(nombre) {
  const e = registro(nombre)
  e.fallos++
  e.racha++
  guardar()
}

/** Datos para depurar desde consola. */
export const estadoFuentes = () => JSON.parse(JSON.stringify(cargar()))
