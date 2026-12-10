import { getPlugins } from '../lib/plugins.js'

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

export default {
  name: 'update',
  commands: ['reload', 'recargar', 'reiniciar'],
  category: 'owner',
  description: 'Recarga el Ki del bot y despierta nuevos poderes',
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

    const before = getPlugins().length

    try {
      await reply(
        [
          '🐉 *GOKU BOT — MODO ENTRENAMIENTO*',
          '',
          '⚡ Concentrando Ki...',
          '🔥 Elevando poder de pelea...',
          '📦 Absorbiendo nuevos movimientos...',
        ].join('\n')
      )

      if (typeof globalThis.reloadPlugins === 'function') {
        await globalThis.reloadPlugins()
      } else if (typeof globalThis.loadPlugins === 'function') {
        await globalThis.loadPlugins()
      }

      const after = getPlugins().length
      const diff = after - before

      await reply(
        [
          '💥 *¡KAIOKEN ACTIVADO!*',
          '',
          '✅ Poderes recargados con éxito.',
          `📚 Técnicas antes: *${before}*`,
          `📚 Técnicas ahora: *${after}*`,
          `✨ Nuevas técnicas: *${diff >= 0 ? '+' : ''}${diff}*`,
          '',
          '🕐 *Super Saiyan en 2s...*',
          '> Goku Bot volverá más fuerte que nunca. ⚡',
        ].join('\n')
      )

      setTimeout(() => {
        process.exit(0)
      }, 2000)
    } catch (err) {
      await reply(
        [
          '💀 *¡EL PODER DE PELEA COLAPSÓ!*',
          '',
          '❌ Algo salió mal en la Sala del Tiempo:',
          `\`\`\`${err.message}\`\`\``,
          '',
          '> Intenta de nuevo, Guerrero Z. 🐉',
        ].join('\n')
      )
    }
  },
}
