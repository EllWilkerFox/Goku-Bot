// Plugin "Restart": reinicia el bot completo (bot principal y subbots).
//   .restart -> cierra todo y vuelve a arrancar
import { reiniciar } from '../lib/reinicio.js'

export default {
  name: 'restart',
  commands: ['restart', 'reiniciar'],
  category: 'owner',
  description: 'Reinicia el bot',
  ownerOnly: true,
  mainOnly: true,

  async run({ reply, config }) {
    await reply(`♻️ Reiniciando *${config.botName}*...\nVuelvo en unos segundos 🐉.`)
    // Pequena espera para que el mensaje salga antes de cerrar la conexion
    reiniciar('Reinicio pedido por el dueno')
  },
}
