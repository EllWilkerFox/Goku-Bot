export default {
  name: 'join',
  commands: ['join', 'entrar'],
  category: 'owner',
  description: 'Hace que el bot entre a un grupo con su link',
  ownerOnly: true,
  mainOnly: true,

  async run({ sock, reply, args }) {
    const link = (args[0] || '').trim()

    if (!link) {
      return reply('📥 Uso: *.join <link del grupo>*\nEjemplo: *.join https://chat.whatsapp.com/XXXX*')
    }

    const code = link.split('chat.whatsapp.com/')[1]?.split(/[\s?]/)[0]

    if (!code || code.length < 10) {
      return reply('❌ Ese link no es valido. Copia el link completo del grupo.')
    }

    try {
      const jid = await sock.groupAcceptInvite(code)
      return reply(
        [
          '✅ *GRUPO UNIDO*',
          '',
          `┃ Grupo: *${jid}*`,
          '',
          '> Ya puedes usar los comandos ahi.',
        ].join('\n')
      )
    } catch (e) {
      return reply(`❌ No pude entrar al grupo.\n> ${e.message}`)
    }
  },
}
