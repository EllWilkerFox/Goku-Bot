// Plugin "Cancelar": corta la descarga que esta en curso en este chat.
import { cancelarDescarga, descargaActiva } from '../lib/descargas-activas.js'

export default {
  name: 'cancelar',
  commands: ['cancelar', 'cancel'],
  category: 'download',
  description: 'Cancela la descarga en curso',

  async run({ chat, reply }) {
    if (!descargaActiva(chat)) return reply('No hay ninguna descarga en curso.')
    return reply(cancelarDescarga(chat) ? '⏹️ Descarga cancelada.' : 'La descarga ya habia terminado.')
  },
}
