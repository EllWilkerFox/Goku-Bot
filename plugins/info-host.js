// Plugin "infohost": datos del servidor donde corre el bot.
import os from 'node:os'
import { formatUptime } from '../lib/utils.js'

export default {
  name: 'infohost',
  commands: ['infohost', 'hostinfo', 'servidor'],
  category: 'info',
  description: 'Muestra los datos del servidor',

  async run({ reply }) {
    const mb = (n) => `${(n / 1048576).toFixed(0)} MB`
    const libre = os.freemem()
    const total = os.totalmem()

    return reply(
      [
        '🖥️ *SERVIDOR*',
        '',
        `┃ 💻 Sistema: *${os.type()} ${os.release()}*`,
        `┃ 🧩 Arquitectura: *${os.arch()}*`,
        `┃ ⚙️ Nucleos: *${os.cpus().length}*`,
        `┃ 🧠 RAM: *${mb(total - libre)} / ${mb(total)}*`,
        `┃ 🟢 Node: *${process.version}*`,
        `┃ ⏱️ Encendido: *${formatUptime(os.uptime())}*`,
        `┃ 📂 Carpeta: *${process.cwd()}*`,
      ].join('\n')
    )
  },
}
