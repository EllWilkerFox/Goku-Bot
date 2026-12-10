// Plugin "infobot": resumen del estado del bot.
import { getPlugins } from '../lib/plugins.js'
import { countSubbots } from '../lib/subbots.js'
import { formatUptime } from '../lib/utils.js'

export default {
  name: 'infobot',
  commands: ['infobot', 'botinfo', 'estado'],
  category: 'info',
  description: 'Muestra el estado y los datos del bot',

  async run({ reply, config, isSubbot }) {
    const plugins = getPlugins()
    const comandos = plugins.reduce((n, p) => n + p.commands.length, 0)

    return reply(
      [
        `🤖 *${config.botName}*`,
        '',
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        `┃ 🔑 Prefijo: *${config.prefixes.join(' ')}*`,
        `┃ ⏱️ Activo: *${formatUptime(process.uptime())}*`,
        `┃ 🧠 RAM: *${(process.memoryUsage().rss / 1048576).toFixed(0)} MB*`,
        `┃ 🧩 Plugins: *${plugins.length}*`,
        `┃ 📚 Comandos: *${comandos}*`,
        `┃ 👥 Subbots: *${countSubbots()}*`,
        `┃ 🔌 Sesion: *${isSubbot ? 'Subbot' : 'Bot principal'}*`,
        '╰━━━━━━━━━━━━━━━━━━━⬣',
      ].join('\n')
    )
  },
}
