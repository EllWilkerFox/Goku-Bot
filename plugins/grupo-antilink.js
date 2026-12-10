import { getGroup, setGroup, esAdmin } from '../lib/groups.js'

const ON = ['on', '1', 'si', 'activar', 'encender']
const OFF = ['off', '0', 'no', 'desactivar', 'apagar']

export default {
  name: 'antilink',
  commands: ['antilink', 'antienlaces'],
  category: 'grupo',
  description: 'Bloquea o permite enlaces en el grupo',
  groupOnly: true,

  async run({ sock, chat, sender, isOwner, args, reply, prefix }) {
    if (!isOwner && !(await esAdmin(sock, chat, sender))) {
      return reply('👑 Solo el owner o un admin del grupo puede usar esto.')
    }

    const opcion = (args?.[0] || '').toLowerCase()
    const actual = getGroup(chat).antilink

    if (!opcion) {
      return reply(
        [
          `🔗 Antilink: *${actual ? 'ACTIVADO' : 'APAGADO'}*`,
          '',
          `> Usa *${prefix}antilink on* para activar`,
          `> Usa *${prefix}antilink off* para apagar`,
        ].join('\n')
      )
    }

    if (!ON.includes(opcion) && !OFF.includes(opcion)) {
      return reply(`❌ Opcion no valida. Usa *${prefix}antilink on* u *off*.`)
    }

    const activo = ON.includes(opcion)
    setGroup(chat, { antilink: activo })
    return reply(
      activo
        ? '🚫 Antilink activado. Borro los enlaces de los miembros y aviso.'
        : '✅ Antilink desactivado. Los enlaces ya se permiten.'
    )
  },
}
