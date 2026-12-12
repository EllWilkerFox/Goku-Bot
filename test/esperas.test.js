import test from 'node:test'
import assert from 'node:assert/strict'
import { esperarRespuesta, resolverEspera, cancelarEspera } from '../lib/esperas.js'

test('resuelve con el texto que escribe el usuario', async () => {
  const promesa = esperarRespuesta('chat', 'user', { timeoutMs: 5000 })
  assert.equal(resolverEspera('chat', 'user', '2 video'), true)
  assert.equal(await promesa, '2 video')
})

test('sin respuesta resuelve null al vencer el tiempo', async () => {
  const promesa = esperarRespuesta('chat', 'otro', { timeoutMs: 30 })
  assert.equal(await promesa, null)
})

test('cancelar resuelve null', async () => {
  const promesa = esperarRespuesta('chat', 'tercero', { timeoutMs: 5000 })
  assert.equal(cancelarEspera('chat', 'tercero'), true)
  assert.equal(await promesa, null)
})

test('otro usuario del mismo chat no consume la espera', async () => {
  const promesa = esperarRespuesta('chat', 'cuarto', { timeoutMs: 5000 })
  assert.equal(resolverEspera('chat', 'intruso', '1'), false)
  resolverEspera('chat', 'cuarto', '1')
  assert.equal(await promesa, '1')
})
