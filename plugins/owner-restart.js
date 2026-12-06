import { getPlugins } from '../lib/plugins.js'
import fs from 'node:fs/promises'
import path from 'node:path'

const OWNERS = (process.env.OWNERS ?? '')
  .split(',')
  .map((n) => n.replace(/\D/g, ''))
  .filter(Boolean)

function isOwner(m, config) {
  const sender = (m?.sender || m?.key?.participant || m?.key?.remoteJid || '')
    .split('@')[0]
    .replace(/\D/g, '')
  const fromConfig = (config?.owners ?? []).map((n) => String(n).replace(/\D/g, ''))
  return [...OWNERS, ...fromConfig].includes(sender)
}

const STATE_FILE = path.resolve('./.restart-state.json')

export default {
  name: 'restart',
  commands: ['restart', 'reiniciar'],
  category: 'owner',
  description: 'Reinicia el bot y edita el mensaje con el tiempo tardado',
  ownerOnly: true,

  async run({ sock, m, reply, config }) {
    if (!isOwner(m, config)) {
      return reply(
        [
          '🐉 *GOKU BOT — ACCESO DENEGADO*',
          '',
          '⚠️ Tu nivel de Ki no es suficiente...',
          '🔒 Solo los *Guardianes de la Tierra* pueden usar este poder.',
        ].join('\n')
      )
    }

    const start = Date.now()

    const sent = await sock.sendMessage(
      m.chat,
      {
        text: [
          '🐉 *GOKU BOT — REINICIANDO SERVIDOR*',
          '',
          '⚡ Concentrando Ki...',
          '🔄 Reiniciando el servidor...',
          '🕐 Esperando a que vuelva...',
        ].join('\n'),
      },
      { quoted: m }
    )

    try {
      await fs.writeFile(
        STATE_FILE,
        JSON.stringify({
          chat: m.chat,
          messageId: sent.key.id,
          start,
        }),
        'utf8'
      )
    } catch {}

    setTimeout(() => {
      process.exit(0)
    }, 1500)
  },
}