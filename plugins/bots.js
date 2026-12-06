// Plugin "Bots": cuantos subbots hay y en que estado estan.
//   .bots -> lista de subbots activos
import { listSubbots, countSubbots } from '../lib/subbots.js'

const STATUS = {
  idle: '⏸️ inactivo',
  connecting: '🔄 conectando',
  open: '✅ conectado',
  closed: '⚪ cerrado',
}

export default {
  name: 'bots',
  commands: ['bots', 'subbots'],
  category: 'owner',
  description: 'Cuantos subbots hay y su estado',
  ownerOnly: true,

  async run({ reply, config }) {
    const list = listSubbots()
    const activos = list.filter((s) => s.status === 'open').length
    const max = config.subbots.max

    if (!list.length) {
      return reply(`No hay subbots activos.\nMaximo permitido: *${max}*\nCrea uno con *${config.prefixes[0]}code*`)
    }

    const lines = list
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((s) => `│ ➜ *${s.id}* — ${STATUS[s.status] ?? s.status}`)

    await reply(
      [
        '╭━━━━━━━━━━━━━━━━━━━⬣',
        `┃ 🤖 *Subbots de ${config.botName}*`,
        `┃ 👥 ${list.length}/${max} en total`,
        `┃ ✅ ${activos} conectado${activos === 1 ? '' : 's'}`,
        '╰━━━━━━━━━━━━━━━━━━━⬣',
        '',
        ...lines,
      ].join('\n'),
    )
  },
}
