import { esAdmin } from '../lib/groups.js'

export default {
  name: 'mute',
  commands: ['mute', 'unmute'],
  category: 'grupo',
  description: 'Cierra o abre el grupo',
  groupOnly: true,
  descriptions: {
    mute: 'Cierra el grupo: solo admins escriben',
    unmute: 'Abre el grupo para todos',
  },

  async run({ sock, chat, sender, isOwner, command, reply }) {
    if (!isOwner && !(await esAdmin(sock, chat, sender))) {
      return reply('👑 Solo el owner o un admin del grupo puede usar esto.')
    }

    const cerrar = command === 'mute'

    try {
      await sock.groupSettingUpdate(chat, cerrar ? 'announcement' : 'not_announcement')
    } catch {
      return reply('❌ No pude cambiarlo. Hazme admin del grupo e intenta otra vez.')
    }

    return reply(
      cerrar
        ? '🔇 Grupo cerrado. Solo los admins pueden escribir.'
        : '🔊 Grupo abierto. Todos pueden escribir.'
    )
  },
}
