import { getPlugins } from '../lib/plugins.js'
import { countSubbots } from '../lib/subbots.js'
import { formatUptime, pick, toMedia } from '../lib/utils.js'

const CATEGORY_ORDER = [
  'general',
  'info',
  'tools',
  'download',
  'imagen',
  'sticker',
  'grupo',
  'subbots',
  'economia',
  'gacha',
  'diversion',
  'anime',
  'nsfw',
  'ia',
  'busqueda',
  'owner',
]

const CATEGORY_ICONS = {
  general: '📌',
  info: 'ℹ️',
  tools: '🧰',
  download: '📥',
  imagen: '🖼️',
  sticker: '🧩',
  grupo: '👥',
  subbots: '🤖',
  economia: '💰',
  gacha: '🎴',
  diversion: '🎉',
  anime: '🌸',
  nsfw: '🔞',
  ia: '🤖',
  busqueda: '🔎',
  owner: '👑',
}

export default {
  name: 'menu',
  commands: ['menu', 'help', 'ayuda'],
  category: 'general',
  description: 'Muestra este menu',

  async run({ sock, chat, m, reply, prefix, pushName, config, args }) {
    const byCategory = new Map()
    for (const p of getPlugins()) {
      if (p.hidden) continue
      const cat = (p.category || '').toLowerCase()
      if (!cat) continue
      if (!byCategory.has(cat)) byCategory.set(cat, [])
      byCategory.get(cat).push(p)
    }

    // Las categorias nuevas que no estan en la lista van al final, no se pierden
    const orden = (cat) => {
      const i = CATEGORY_ORDER.indexOf(cat)
      return i === -1 ? CATEGORY_ORDER.length : i
    }
    const sortedCats = [...byCategory.keys()].sort(
      (a, b) => orden(a) - orden(b) || a.localeCompare(b)
    )

    const filter = (args?.[0] || '').toLowerCase()
    const catsToShow = filter
      ? sortedCats.filter((c) => c === filter || c.startsWith(filter))
      : sortedCats

    if (!catsToShow.length) {
      return reply(
        `❌ No existe la categoría *${filter}*.\nCategorías: ${sortedCats.join(', ')}`
      )
    }

    const sections = catsToShow.map((cat) => {
      const list = byCategory.get(cat)
      const icon = CATEGORY_ICONS[cat] || '📁'
      const rows = list
        .sort((a, b) => a.commands[0].localeCompare(b.commands[0]))
        .flatMap((p) => {
          // Si el plugin trae una descripcion por comando, cada comando va en
          // su propia linea con su texto. Si no, se listan juntos como antes.
          const propias = p.descriptions ?? {}
          const tienePropias = p.commands.some((c) => propias[c])
          if (tienePropias) {
            return p.commands.map((c) => {
              const desc = propias[c] ?? p.description
              return `│ ➜ *${prefix}${c}*${desc ? ` » ${desc}` : ''}`
            })
          }
          const cmds = p.commands.map((c) => `${prefix}${c}`).join(', ')
          const desc = p.description ? ` » ${p.description}` : ''
          return [`│ ➜ *${cmds}*${desc}`]
        })
      return [
        `┏━━━━━━━━━━━━━━━━━━`,
        `┃ ${icon} *${cat.toUpperCase()}* (${list.length})`,
        `┗━━━━━━━━━━━━━━━━━━`,
        ...rows,
      ].join('\n')
    })

    const totalCmds = [...byCategory.values()].reduce(
      (a, l) => a + l.reduce((n, p) => n + p.commands.length, 0),
      0
    )
    const header = [
      `╭━━━━━━━━━━━━━━━━━━━⬣`,
      `┃ 🤖 *${config.botName}*`,
      `┃ 👋 Hola, *${pushName}*`,
      `┃ 🔑 Prefijo: *${prefix}*`,
      `┃ ⏱️ Activo: *${formatUptime(process.uptime())}*`,
      `┃ 👥 Subbots: *${countSubbots()}*`,
      `┃ 📚 Comandos: *${totalCmds}* en *${byCategory.size}* categorías`,
      `╰━━━━━━━━━━━━━━━━━━━⬣`,
    ].join('\n')

    const caption = [
      header,
      '',
      sections.join('\n\n'),
      '',
      `> Usa *${prefix}menu <categoría>* para filtrar`,
      config.menu.footer,
    ].join('\n')

    const media = config.menu?.media ?? []
    if (!media.length) return reply(caption)

    const src = pick(media)
    const ext = String(src).split('?')[0].split('.').pop().toLowerCase()
    const isVideo = ['mp4', 'mov', 'webm', 'mkv', '3gp'].includes(ext)
    try {
      await reply(isVideo ? { video: toMedia(src), caption } : { image: toMedia(src), caption })
    } catch {
      await reply(caption)
    }
  },
}