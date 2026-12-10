// Plugin "misdatos": datos del usuario que escribe el comando.
export default {
  name: 'misdatos',
  commands: ['misdatos', 'yo', 'mydata'],
  category: 'info',
  description: 'Muestra tus datos en el chat',

  async run({ reply, sender, senderNumber, pushName, isOwner, isGroup }) {
    return reply(
      [
        '👤 *TUS DATOS*',
        '',
        `┃ 📛 Nombre: *${pushName}*`,
        `┃ 📱 Numero: *${senderNumber || 'desconocido'}*`,
        `┃ 🆔 JID: \`${sender}\``,
        `┃ 👑 Dueno: *${isOwner ? 'Si' : 'No'}*`,
        `┃ 💬 Chat: *${isGroup ? 'Grupo' : 'Privado'}*`,
      ].join('\n')
    )
  },
}
