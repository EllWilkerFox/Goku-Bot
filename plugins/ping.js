import { formatUptime } from '../lib/utils.js'

export default {
  name: 'ping',
  commands: ['ping', 'p'],
  category: 'general',
  description: 'Muestra la latencia del bot',

  async run({ sock, chat, reply, isSubbot }) {
    const t0 = Date.now()
    const sent = await reply('Calculando...')
    const ms = Date.now() - t0

    const text = [
      '*Pong!*',
      `Latencia: *${ms} ms*`,
      `Activo: *${formatUptime(process.uptime())}*`,
      `RAM: *${(process.memoryUsage().rss / 1048576).toFixed(0)} MB*`,
      `Sesion: *${isSubbot ? 'Subbot' : 'Bot principal'}*`,
    ].join('\n')

    // Edita el mensaje "Calculando..."; si falla, manda uno nuevo
    await sock.sendMessage(chat, { text, edit: sent.key }).catch(() => reply(text))
  },
}
