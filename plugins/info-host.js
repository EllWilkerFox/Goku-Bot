// Plugin "infohost": datos reales del servidor y del panel donde corre el bot.
import os from 'node:os'
import { formatUptime } from '../lib/utils.js'
import { startedAt, detectHost, distroName, memoryInfo } from '../lib/host.js'

export default {
  name: 'infohost',
  commands: ['infohost', 'hostinfo', 'servidor'],
  category: 'info',
  description: 'Muestra los datos del servidor y del panel',

  async run({ reply, config }) {
    const mb = (n) => `${(n / 1048576).toFixed(0)} MB`
    const ram = memoryInfo()
    const host = detectHost(config.host)
    const fecha = new Date(startedAt).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })

    const lineas = [
      '🖥️ *SERVIDOR*',
      '',
      `┃ 🏠 Host: *${host.name}*`,
      `┃ 🎛️ Panel: *${host.panel}*`,
      `┃ 🗄️ Servidor: *${host.server}*`,
    ]
    if (host.region) lineas.push(`┃ 📍 Region: *${host.region}*`)
    if (host.ip) lineas.push(`┃ 🌐 IP: *${host.ip}*`)
    lineas.push(
      `┃ 💻 Sistema: *${distroName()}*`,
      `┃ 🧩 Arquitectura: *${os.arch()}*`,
      `┃ ⚙️ Nucleos: *${os.cpus().length}*`,
      `┃ 🧠 RAM en uso: *${mb(ram.used)} (${ram.pct.toFixed(1)}%)*`,
      `┃ 🟩 RAM libre: *${mb(ram.free)}*`,
      `┃ 📦 RAM total: *${mb(ram.limit)}*`,
      `┃ 🟢 Node: *${process.version}*`,
      '',
      `┃ ⏰ Bot encendido: *${fecha}*`,
      `┃ ⏱️ Activo hace: *${formatUptime((Date.now() - startedAt) / 1000)}*`,
      `┃ 🖧 Maquina encendida hace: *${formatUptime(os.uptime())}*`,
      `┃ 📂 Carpeta: *${process.cwd()}*`
    )

    return reply(lineas.join('\n'))
  },
}
