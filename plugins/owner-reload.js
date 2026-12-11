import { reloadPlugins } from '../lib/plugins.js'

export default {
  name: 'reload',
  commands: ['reloadplugins', 'recargarplugins', 'rplugins'],
  category: 'owner',
  description: 'Recarga los plugins sin reiniciar el bot',
  ownerOnly: true,

  async run({ reply }) {
    const r = await reloadPlugins()
    const lineas = [
      '♻️ *PLUGINS RECARGADOS*',
      '',
      `┃ ✅ Cargados: *${r.cargados}*`,
      `┃ ❌ Errores: *${r.errores.length}*`,
    ]
    if (r.errores.length) {
      lineas.push('')
      for (const e of r.errores.slice(0, 10)) lineas.push(`┃ ${e}`)
      if (r.errores.length > 10) lineas.push(`┃ ... y ${r.errores.length - 10} mas`)
    }
    lineas.push('', '> Los cambios de plugins ya estan activos.')
    return reply(lineas.join('\n'))
  },
}
