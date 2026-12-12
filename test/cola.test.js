import test from 'node:test'
import assert from 'node:assert/strict'
import { crearCola } from '../lib/cola.js'

const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

test('no pasa de maximo trabajos a la vez', async () => {
  const cola = crearCola(2)
  let activos = 0
  let maximo = 0

  await Promise.all(
    Array.from({ length: 5 }, () =>
      cola.run(async () => {
        activos++
        maximo = Math.max(maximo, activos)
        await esperar(15)
        activos--
      }),
    ),
  )

  assert.equal(maximo, 2)
  assert.equal(activos, 0)
  assert.equal(cola.pendientes, 0)
})

test('devuelve el resultado de cada trabajo y propaga errores', async () => {
  const cola = crearCola(1)
  assert.equal(await cola.run(async () => 7), 7)
  await assert.rejects(() => cola.run(async () => { throw new Error('fallo') }), /fallo/)
})
