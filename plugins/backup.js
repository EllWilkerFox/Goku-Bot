// Plugin "Backup": copia la base de datos y la sesion principal a ./backups.
import { respaldar } from '../lib/respaldo.js'

export default {
  name: 'backup',
  commands: ['backup', 'respaldo'],
  category: 'owner',
  description: 'Copia la base de datos y la sesion',
  ownerOnly: true,

  async run({ reply }) {
    const res = await respaldar('comando')
    if (!res.ok) return reply(`⚠️ No se pudo respaldar: ${res.detalle}`)
    return reply(
      [
        '💾 *Respaldo hecho*',
        '',
        `📁 Carpeta: *${res.destino}*`,
        `📄 Archivos: *${res.copiados}*`,
        '',
        '> Se guardan las ultimas 5 copias.',
      ].join('\n'),
    )
  },
}
