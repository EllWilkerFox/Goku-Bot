import { esAdmin } from '../lib/groups.js'

export default {
  name: 'tag',
  commands: ['tag', 'todos', 'tagall'],
  category: 'grupo',
  description: 'Menciona a todos los miembros del grupo',
  groupOnly: true,

  async run({ sock, chat, sender, isOwner, reply, prefix, text }) {
    if (!isOwner && !(await esAdmin(sock, chat, sender))) {
      return reply('👑 Solo el owner o un admin del grupo puede usar esto.')
    }

    try {
      const meta = await sock.groupMetadata(chat)
      const participantes = (meta.participants || []).map((p) => p.id)
      if (!participantes.length) return reply('❌ No pude leer los miembros del grupo.')

      const aviso = (text || '').trim() || `Atención a todos, aviso del grupo.`

      return reply({
        text: [
          '📢 *MENCIÓN GENERAL*',
          '',
          `┃ ${aviso}`,
          '',
          `> ${participantes.length} miembros | ${prefix}tag <mensaje>`,
          participantes.map((p) => `@${p.split('@')[0]}`).join(' '),
        ].join('\n'),
        mentions: participantes,
      })
    } catch {
      return reply('❌ No pude mencionar al grupo. Verifica que soy admin.')
    }
  },
}
