// Plugin "setprefix": cambia el prefijo del bot (solo el dueno).
//   .setprefix !   -> todos los comandos pasan a usar "!"
//   .setprefix     -> muestra el prefijo actual
import { writeSettings } from '../lib/settings.js'

const VALIDO = /^[^\w\s]{1,3}$/

export default {
  name: 'setprefix',
  commands: ['setprefix', 'setprefijo', 'prefix'],
  category: 'owner',
  description: 'Cambia el prefijo de los comandos',
  ownerOnly: true,

  async run({ reply, args, config }) {
    const nuevo = (args?.[0] || '').trim()

    if (!nuevo) {
      return reply(
        [
          '🔑 *PREFIJO ACTUAL*',
          '',
          `┃ Prefijos: *${config.prefixes.join(' ')}*`,
          '',
          `> Uso: *.setprefix <nuevo>*`,
          '> Ejemplo: *.setprefix !*',
        ].join('\n')
      )
    }

    if (!VALIDO.test(nuevo)) {
      return reply(
        [
          '❌ *PREFIJO INVALIDO*',
          '',
          'Debe ser de 1 a 3 simbolos, sin letras, numeros ni espacios.',
          'Ejemplos: *!*  *#*  */*  *..*',
        ].join('\n')
      )
    }

    config.prefixes = [nuevo]
    writeSettings({ prefixes: [nuevo] })

    return reply(
      [
        '✅ *PREFIJO CAMBIADO*',
        '',
        `┃ Nuevo prefijo: *${nuevo}*`,
        '',
        `> Prueba con *${nuevo}menu*`,
      ].join('\n')
    )
  },
}
