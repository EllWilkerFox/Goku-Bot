import test from 'node:test'
import assert from 'node:assert/strict'
import { contarMensaje, contarComando, contarDescarga, contarError, resumen } from '../lib/estadisticas.js'

test('los contadores suman uno por llamada', () => {
  const antes = resumen()

  contarMensaje()
  contarMensaje()
  contarComando()
  contarDescarga()
  contarError()

  const despues = resumen()
  assert.equal(despues.mensajes, antes.mensajes + 2)
  assert.equal(despues.comandos, antes.comandos + 1)
  assert.equal(despues.descargas, antes.descargas + 1)
  assert.equal(despues.errores, antes.errores + 1)
})
