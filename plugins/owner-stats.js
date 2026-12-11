// Plugin "Stats": estado del bot para el dueno.
import { countSubbots } from '../lib/subbots.js'
import { resumen } from '../lib/estadisticas.js'
import { espacioLibre } from '../lib/cola.js'
import { formatUptime } from '../lib/utils.js'

const MB = 1024 * 1024
const GB = 1024 * MB

export default {
  name: 'stats',
  commands: ['stats', 'estado'],
  category: 'owner',
  description: 'Estado y contadores del bot',
  ownerOnly: true,

  async run({ reply }) {
    const datos = resumen()
    const ram = process.memoryUsage().rss
    const libre = await espacioLibre('.')
    const desde = datos.inicio ? formatUptime((Date.now() - datos.inicio) / 1000) : '-'

    return reply([
      '📊 *ESTADO DEL BOT*',
      '',
      `⏱️ Activo: *${formatUptime(process.uptime())}*`,
      `📈 Contando desde: *${desde}*`,
      `👥 Subbots: *${countSubbots()}*`,
      '',
      '╭━━━━━━━━━━━━━━━━━━━⬣',
      `┃ 💬 Mensajes: *${datos.mensajes}*`,
      `┃ ⌨️ Comandos: *${datos.comandos}*`,
      `┃ 📥 Descargas: *${datos.descargas}*`,
      `┃ ❌ Errores: *${datos.errores}*`,
      '╰━━━━━━━━━━━━━━━━━━━⬣',
      '',
      `🧠 RAM: *${(ram / MB).toFixed(0)} MB*`,
      libre === null
        ? '💾 Disco: *sin datos*'
        : `💾 Disco libre: *${(libre / GB).toFixed(2)} GB*`,
    ].join('\n'))
  },
}
