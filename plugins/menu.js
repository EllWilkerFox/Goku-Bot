import { getPlugins } from '../lib/plugins.js'
import { countSubbots } from '../lib/subbots.js'
import { formatUptime, pick, toMedia } from '../lib/utils.js'

// El medio del menu (imagen o video) se configura en config.menu.media
const VIDEO_EXT = /\.(mp4|mov|webm|mkv|3gp|m4v)([?#].*)?$/i
const isVideo = (src) => typeof src === 'string' && VIDEO_EXT.test(src)

const CATEGORY_ORDER = [
  'general',
  'info',
  'tools',
  'download',
  'imagen',
  'sticker',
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
      if (!cat || !CATEGORY_ORDER.includes(cat)) continue
      if (!byCategory.has(cat)) byCategory.set(cat, [])
      byCategory.get(cat).push(p)
    }

    const sortedCats = [...byCategory.keys()].sort(
      (a, b) => CATEGORY_ORDER.indexOf(a) - CATEGORY_ORDER.indexOf(b)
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
        .map((p) => {
          const cmd = `${prefix}${p.commands[0]}`
          const desc = p.description ? ` » ${p.description}` : ''
          return `│ ➜ *${cmd}*${desc}`
        })
      return [
        `┏━━━━━━━━━━━━━━━━━━`,
        `┃ ${icon} *${cat.toUpperCase()}* (${list.length})`,
        `┗━━━━━━━━━━━━━━━━━━`,
        ...rows,
      ].join('\n')
    })

    const totalCmds = [...byCategory.values()].reduce((a, l) => a + l.length, 0)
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

    const media = config.menu.media ?? []
    if (!media.length) return reply(caption)

    const src = pick(media)
    const file = toMedia(src)
    try {
      await reply(isVideo(src) ? { video: file, caption } : { image: file, caption })
    } catch {
      await reply(caption)
    }
  },
}