// Plugin "Grupo": herramientas de administracion de grupos.
//   .gadd <numero>       -> agrega a alguien
//   .gkick @usuario      -> lo saca (tambien sirve respondiendo a su mensaje)
//   .gpromote @usuario   -> lo hace administrador
//   .gdemote @usuario    -> le quita el administrador
//   .gtag <texto>        -> menciona a todos
//   .glink               -> enlace de invitacion
//   .gname <texto>       -> cambia el nombre del grupo
//   .gdesc <texto>       -> cambia la descripcion
//   .gclose / .gopen     -> cierra o abre el grupo
import { jidNormalizedUser } from '@whiskeysockets/baileys'
import { onlyDigits } from '../lib/utils.js'

const AYUDA = [
  '👥 *GRUPO*',
  '',
  'Comandos (necesito ser admin):',
  '  *.gadd <numero>*      → agrega a alguien',
  '  *.gkick @usuario*     → lo saca del grupo',
  '  *.gpromote @usuario*  → lo hace admin',
  '  *.gdemote @usuario*   → le quita admin',
  '  *.gtag <texto>*       → menciona a todos',
  '  *.glink*              → enlace de invitacion',
  '  *.gname <texto>*      → nombre del grupo',
  '  *.gdesc <texto>*      → descripcion',
  '  *.gclose* / *.gopen*  → cierra o abre el grupo',
  '',
  'Para @usuario puedes responder a su mensaje o escribir su numero.',
].join('\n')

const esAdmin = (participante) =>
  participante?.admin === 'admin' || participante?.admin === 'superadmin'

export default {
  name: 'grupo',
  commands: ['grupo', 'gadd', 'gkick', 'gpromote', 'gdemote', 'gtag', 'glink', 'gname', 'gdesc', 'gclose', 'gopen'],
  category: 'grupo',
  groupOnly: true,
  descriptions: {
    grupo: 'ayuda de administracion de grupos',
    gadd: 'agrega un numero al grupo',
    gkick: 'saca a un usuario del grupo',
    gpromote: 'hace admin a un usuario',
    gdemote: 'le quita admin a un usuario',
    gtag: 'menciona a todos',
    glink: 'enlace de invitacion',
    gname: 'cambia el nombre del grupo',
    gdesc: 'cambia la descripcion',
    gclose: 'cierra el grupo (solo admins escriben)',
    gopen: 'abre el grupo',
  },

  async run(ctx) {
    const { command, sock, chat, m, reply, text } = ctx
    if (command === 'grupo') return reply(AYUDA)

    const metadata = await sock.groupMetadata(chat)
    const participantes = metadata?.participants ?? []
    const yo = jidNormalizedUser(sock.user?.id ?? '')
    const miFicha = participantes.find((p) => jidNormalizedUser(p.id) === yo)

    if (!esAdmin(miFicha)) return reply('⚠️ Necesito ser administrador del grupo para hacer eso.')

    // El objetivo: mencion, mensaje citado o numero escrito
    const mencion = m.mentionedJid?.[0]
    const numero = onlyDigits(text)
    const objetivo = mencion || (numero.length >= 8 ? `${numero}@s.whatsapp.net` : '')

    try {
      if (command === 'gadd') {
        if (!objetivo) return reply('Uso: *.gadd <numero>*')
        await sock.groupParticipantsUpdate(chat, [objetivo], 'add')
        return reply('✅ Pedido de ingreso enviado.')
      }

      if (command === 'gkick') {
        if (!objetivo) return reply('Uso: *.gkick @usuario* o responde a su mensaje.')
        await sock.groupParticipantsUpdate(chat, [objetivo], 'remove')
        return reply('✅ Usuario sacado del grupo.')
      }

      if (command === 'gpromote') {
        if (!objetivo) return reply('Uso: *.gpromote @usuario* o responde a su mensaje.')
        await sock.groupParticipantsUpdate(chat, [objetivo], 'promote')
        return reply('✅ Ahora es administrador.')
      }

      if (command === 'gdemote') {
        if (!objetivo) return reply('Uso: *.gdemote @usuario* o responde a su mensaje.')
        await sock.groupParticipantsUpdate(chat, [objetivo], 'demote')
        return reply('✅ Ya no es administrador.')
      }

      if (command === 'gtag') {
        if (!participantes.length) return reply('No pude leer los participantes.')
        const menciones = participantes
          .map((p) => `@${onlyDigits(p.id.split('@')[0])}`)
          .join(' ')
        return sock.sendMessage(chat, {
          text: [`📢 ${text || 'Atencion'}`.trim(), '', menciones].join('\n'),
          mentions: participantes.map((p) => p.id),
        })
      }

      if (command === 'glink') {
        const codigo = await sock.groupInviteCode(chat)
        return reply(`🔗 *Enlace del grupo*\nhttps://chat.whatsapp.com/${codigo}`)
      }

      if (command === 'gname') {
        if (!text) return reply('Uso: *.gname <nuevo nombre>*')
        await sock.groupUpdateSubject(chat, text.slice(0, 100))
        return reply('✅ Nombre del grupo actualizado.')
      }

      if (command === 'gdesc') {
        if (!text) return reply('Uso: *.gdesc <nueva descripcion>*')
        await sock.groupUpdateDescription(chat, text.slice(0, 500))
        return reply('✅ Descripcion actualizada.')
      }

      if (command === 'gclose') {
        await sock.groupSettingUpdate(chat, 'announcement')
        return reply('🔒 Grupo cerrado: solo los administradores pueden escribir.')
      }

      if (command === 'gopen') {
        await sock.groupSettingUpdate(chat, 'not_announcement')
        return reply('🔓 Grupo abierto: todos pueden escribir.')
      }
    } catch (e) {
      return reply(`❌ No se pudo hacer: ${e.message}`)
    }
  },
}
