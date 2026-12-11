import test from 'node:test'
import assert from 'node:assert/strict'
import { claveCache } from '../lib/cache-media.js'

test('la clave es estable y distinta por enlace y por limite', () => {
  const a = claveCache('https://ejemplo.com/a.mp3', '100')
  assert.equal(a, claveCache('https://ejemplo.com/a.mp3', '100'))
  assert.notEqual(a, claveCache('https://ejemplo.com/b.mp3', '100'))
  assert.notEqual(a, claveCache('https://ejemplo.com/a.mp3', '200'))
  assert.match(a, /^[a-f0-9]{40}$/)
})
