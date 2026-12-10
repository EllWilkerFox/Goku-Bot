import { reloadPlugins } from '../lib/plugins.js'

export default {
  name: 'reload',
  commands: ['reloadplugins', 'recargarplugins', 'rplugins'],
  category: 'owner',
  description: 'Recarga los plugins sin reiniciar el bot',
  ownerOnly: true,

  async run({ reply }) {
    const r = await reloadPlugins()
    return reply(
      [
        '♻️ *PLUGINS RECARGADOS*',
        '',
        `┃ Archivos: *${r.archivos}*`,
        `┃ Cargados: *${r.cargados}*`,
        '',
        '> Los cambios de plugins ya estan activos.',
      ].join('\n')
    )
  },
}
