// Plugin "setname": cambia el nombre del bot (solo el dueno).
//   .setname Goku Bot  -> el menu y otros textos usan el nuevo nombre
import { writeSettings } from '../lib/settings.js'

export default {
  name: 'setname',
  commands: ['setname', 'setbotname', 'setnombre'],
  category: 'owner',
  description: 'Cambia el nombre del bot',
  ownerOnly: true,

  async run({ reply, args, config, prefix }) {
    const nuevo = (args || []).join(' ').trim()

    if (!nuevo) {
      return reply(
        [
          '📛 *NOMBRE ACTUAL*',
          '',
          `┃ ${config.botName}`,
          '',
          `> Uso: *${prefix}setname <nombre>*`,
        ].join('\n')
      )
    }

    if (nuevo.length > 40) {
      return reply('❌ El nombre es muy largo. Maximo 40 caracteres.')
    }

    config.botName = nuevo
    writeSettings({ botName: nuevo })

    return reply(
      [
        '✅ *NOMBRE CAMBIADO*',
        '',
        `┃ Nuevo nombre: *${nuevo}*`,
        '',
        `> Se guardo y se mantiene al reiniciar.`,
      ].join('\n')
    )
  },
}
