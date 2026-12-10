export default {
  name: 'leave',
  commands: ['leave', 'salir'],
  category: 'owner',
  description: 'Hace que el bot salga del grupo actual',
  ownerOnly: true,
  groupOnly: true,

  async run({ sock, reply, chat, prefix }) {
    try {
      await reply(`👋 Saliendo de este grupo. Vuelve a invitarme con *${prefix}join* si me necesitas.`)
    } catch {}
    await sock.groupLeave(chat)
  },
}
