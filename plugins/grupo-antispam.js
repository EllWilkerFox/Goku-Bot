import { getGroup, setGroup, esAdmin } from '../lib/groups.js'

const ON = ['on', '1', 'si', 'activar', 'encender']
const OFF = ['off', '0', 'no', 'desactivar', 'apagar']

export default {
  name: 'antispam',
  commands: ['antispam'],
  category: 'grupo',
  description: 'Frena a quien escribe muy rapido en el grupo',
  groupOnly: true,

  async run({ sock, chat, sender, isOwner, args, reply, prefix }) {
    if (!isOwner && !(await esAdmin(sock, chat, sender))) {
      return reply('👑 Solo el owner o un admin del grupo puede usar esto.')
    }

    const opcion = (args?.[0] || '').toLowerCase()
    const actual = getGroup(chat).antispam

    if (!opcion) {
      return reply(
        [
          `⏳ Antispam: *${actual ? 'ACTIVADO' : 'APAGADO'}*`,
          '',
          `> Usa *${prefix}antispam on* para activar`,
          `> Usa *${prefix}antispam off* para apagar`,
        ].join('\n')
      )
    }

    if (!ON.includes(opcion) && !OFF.includes(opcion)) {
      return reply(`❌ Opcion no valida. Usa *${prefix}antispam on* u *off*.`)
    }

    const activo = ON.includes(opcion)
    setGroup(chat, { antispam: activo })
    return reply(
      activo
        ? '🛡️ Antispam activado. Borro las rafagas de 6 mensajes en 10 segundos.'
        : '✅ Antispam desactivado. Todos escriben a su ritmo.'
    )
  },
}
