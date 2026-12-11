import test from 'node:test'
import assert from 'node:assert/strict'
import { revisarLimite, reiniciarLimites } from '../lib/limites.js'

test('permite hasta el maximo y despues bloquea', () => {
  reiniciarLimites()
  const ahora = Date.now()

  for (let i = 0; i < 3; i++) {
    assert.equal(revisarLimite('usuario', { max: 3, ventanaMs: 60_000, ahora }).permitido, true)
  }

  const bloqueo = revisarLimite('usuario', { max: 3, ventanaMs: 60_000, ahora })
  assert.equal(bloqueo.permitido, false)
  assert.equal(bloqueo.restantes, 0)
  assert.ok(bloqueo.esperarMs > 0)
})

test('cada usuario tiene su propio contador', () => {
  reiniciarLimites()
  assert.equal(revisarLimite('uno', { max: 1, ventanaMs: 60_000 }).permitido, true)
  assert.equal(revisarLimite('dos', { max: 1, ventanaMs: 60_000 }).permitido, true)
  assert.equal(revisarLimite('uno', { max: 1, ventanaMs: 60_000 }).permitido, false)
})

test('vuelve a permitir cuando pasa la ventana', () => {
  reiniciarLimites()
  const ahora = Date.now()
  assert.equal(revisarLimite('u', { max: 1, ventanaMs: 1000, ahora }).permitido, true)
  assert.equal(revisarLimite('u', { max: 1, ventanaMs: 1000, ahora: ahora + 500 }).permitido, false)
  assert.equal(revisarLimite('u', { max: 1, ventanaMs: 1000, ahora: ahora + 1500 }).permitido, true)
})
