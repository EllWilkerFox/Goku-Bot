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
    reiniciar('Reinicio pedido por el dueno')
  },
}
