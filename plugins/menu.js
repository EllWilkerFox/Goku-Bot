import { getPlugins } from '../lib/plugins.js'
import { countSubbots } from '../lib/subbots.js'
import { formatUptime, pick, toMedia } from '../lib/utils.js'

export default {
  name: 'menu',
  commands: ['menu', 'help', 'ayuda'],
  category: 'general',
  description: 'Muestra este menu',

  async run({ sock, chat, m, reply, prefix, pushName, config }) {
    // Agrupa los plugins por categoria
    const byCategory = new Map()
    for (const p of getPlugins()) {
      if (p.hidden) continue
      if (!byCategory.has(p.category)) byCategory.set(p.category, [])
      byCategory.get(p.category).push(p)
    }

    const sections = [...byCategory].map(([cat, list]) => {
      const rows = list.map((p) => `| > ${prefix}${p.commands[0]}${p.description ? ` - ${p.description}` : ''}`)
      return [`+--[ ${cat.toUpperCase()} ]`, ...rows, '+------------'].join('\n')
    })

    const caption = [
      `+---[ ${config.botName} ]---`,
      `| Hola, *${pushName}*`,
      `| Prefijo: *${prefix}*`,
      `| Activo: *${formatUptime(process.uptime())}*`,
      `| Subbots: *${countSubbots()}*`,
      '+---------------',
      '',
      sections.join('\n\n'),
      '',
      config.menu.footer,
    ].join('\n')

    const images = config.menu.images ?? []
    if (!images.length) return reply(caption)
    try {
      await reply({ image: toMedia(pick(images)), caption })
    } catch {
      await reply(caption) // si la imagen falla, manda solo el texto
    }
  },
}
