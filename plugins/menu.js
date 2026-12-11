import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPlugins } from '../lib/plugins.js'
import { countSubbots } from '../lib/subbots.js'
import { formatUptime, pick } from '../lib/utils.js'

const BOT_IMAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'goku.jpg')
const cache = new Map()

async function cargarMedia(src) {
  const guardado = cache.get(src)
  if (guardado) return guardado

  let bytes
  if (/^https?:\/\//i.test(src)) {
    const res = await fetch(src, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error('no se pudo descargar el medio')
    bytes = Buffer.from(await res.arrayBuffer())
  } else {
    bytes = fs.readFileSync(path.resolve(src))
  }

  cache.set(src, bytes)
  return bytes
}

const CATEGORY_ORDER = [
  'general',
  'grupo',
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
  grupo: '👥',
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

    if (fs.existsSync(BOT_IMAGE)) {
      try {
        return await reply({ image: await cargarMedia(BOT_IMAGE), caption })
      } catch {
        return reply(caption)
      }
    }

    const media = config.menu?.media ?? []
    if (!media.length) return reply(caption)

    const src = pick(media)
    const ext = String(src).split('?')[0].split('.').pop().toLowerCase()
    const isVideo = ['mp4', 'mov', 'webm', 'mkv', '3gp'].includes(ext)
    try {
      const bytes = await cargarMedia(src)
      await reply(isVideo ? { video: bytes, caption } : { image: bytes, caption })
    } catch {
      await reply(caption)
    }
  },
}
