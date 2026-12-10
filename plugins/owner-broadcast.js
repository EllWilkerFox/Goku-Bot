// Plugin "broadcast": manda un aviso a todos los grupos donde esta el bot.
//   .broadcast <texto>  -> solo el dueno
import { sleep } from '../lib/utils.js'

export default {
  name: 'broadcast',
  commands: ['broadcast', 'bc', 'difundir'],
  category: 'owner',
  description: 'Envia un mensaje a todos los grupos',
  ownerOnly: true,
  mainOnly: true,

  async run({ sock, reply, args, config }) {
    const texto = (args || []).join(' ').trim()
    if (!texto) {
      return reply('📢 Uso: *.broadcast <texto>*')
    }

    await reply(`📢 Enviando el aviso a todos los grupos...`)

    let grupos = {}
    try {
      grupos = await sock.groupFetchAllParticipating()
    } catch {
      return reply('❌ No se pudieron leer los grupos.')
    }

    const jids = Object.keys(grupos || {})
    let ok = 0
    let fallos = 0

    for (const jid of jids) {
      try {
        await sock.sendMessage(jid, { text: `📢 *AVISO* — ${config.botName}\n\n${texto}` })
        ok++
      } catch {
        fallos++
      }
      await sleep(1200) // pausa para no saturar WhatsApp
    }

    return reply(
      [
        '✅ *DIFUSION TERMINADA*',
        '',
        `┃ Enviados: *${ok}*`,
        `┃ Fallidos: *${fallos}*`,
        `┃ Total de grupos: *${jids.length}*`,
      ].join('\n')
    )
  },
}
