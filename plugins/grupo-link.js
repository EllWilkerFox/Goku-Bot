import { esAdmin } from '../lib/groups.js'

export default {
  name: 'linkgrupo',
  commands: ['linkgrupo', 'enlace', 'link'],
  category: 'grupo',
  description: 'Muestra el enlace de invitación del grupo',
  groupOnly: true,

  async run({ sock, chat, sender, isOwner, reply }) {
    if (!isOwner && !(await esAdmin(sock, chat, sender))) {
      return reply('👑 Solo el owner o un admin del grupo puede usar esto.')
    }

    try {
      const codigo = await sock.groupInviteCode(chat)
      if (!codigo) return reply('❌ No pude obtener el enlace. Revisa que soy admin.')

      return reply(
        [
          '🔗 *ENLACE DEL GRUPO*',
          '',
          `┃ https://chat.whatsapp.com/${codigo}`,
          '',
          '> Compártelo solo con quien quieras.',
        ].join('\n')
      )
    } catch {
      return reply('❌ No pude leer el enlace. Verifica que soy admin del grupo.')
    }
  },
}
