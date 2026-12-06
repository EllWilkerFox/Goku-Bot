// Plugin "Code": conviertete en subbot con un codigo de vinculacion de 8 caracteres.
//   .code              -> subbot con TU numero
//   .code 573001234567 -> subbot con ese numero
//   .code stop [num]   -> desvincula y borra el subbot
//   .code list         -> (dueno) lista los subbots activos
import { createSubbot, stopSubbot, listSubbots } from '../lib/subbots.js'
import { onlyDigits } from '../lib/utils.js'

const CLOSED_MSG = {
  'pairing-timeout': 'El codigo expiro sin vincularse. Escribe el comando otra vez para generar uno nuevo.',
  'pairing-failed': 'No se completo la vinculacion. Intenta de nuevo.',
  'logged-out': 'Cerraste la sesion desde tu telefono. El subbot fue eliminado.',
  replaced: 'Esa sesion se abrio en otro lugar y el subbot se detuvo.',
  'max-attempts': 'El subbot no pudo reconectarse tras varios intentos. Se reanudara al reiniciar el bot.',
}

export default {
  name: 'code',
  commands: ['code', 'serbot', 'subbot'],
  category: 'subbots',
  description: 'Hazte subbot con un codigo',

  async run({ sock, chat, reply, args, prefix, senderNumber, isOwner, isSubbot, config }) {
    if (isSubbot && !config.subbots.allowSubbotsToCreateSubbots) return reply(config.messages.mainOnly)
    if (!config.subbots.enabled) return reply('Los subbots estan desactivados.')

    const sub = args[0]?.toLowerCase()

    // -- .code list --
    if (sub === 'list') {
      if (!isOwner) return reply(config.messages.ownerOnly)
      const list = listSubbots()
      if (!list.length) return reply('No hay subbots activos.')
      return reply(`*Subbots (${list.length})*\n` + list.map((s) => `- ${s.id} - ${s.status}`).join('\n'))
    }

    // -- .code stop [numero] --
    if (sub === 'stop') {
      const target = onlyDigits(args[1]) || senderNumber
      if (!target) return reply(`Indica el numero: ${prefix}code stop 573001234567`)
      if (target !== senderNumber && !isOwner) return reply(config.messages.ownerOnly)
      return reply(stopSubbot(target) ? `Subbot *${target}* eliminado.` : 'No encontre un subbot con ese numero.')
    }

    // -- .code [numero] --
    const target = onlyDigits(args[0]) || senderNumber
    if (!target) return reply(`No pude detectar tu numero. Usa: ${prefix}code 573001234567`)

    // El socket principal puede reconectarse; siempre se pide el actual a traves de ctrl
    const say = (text) => sock.ctrl.sock?.sendMessage(chat, { text }).catch(() => {})

    await reply('Generando tu codigo...')
    try {
      const res = await createSubbot({
        number: target,
        notify: (ev) => {
          if (ev.type === 'open') say('*Subbot conectado!* Ya puedes usar el bot desde ese numero.')
          if (ev.type === 'closed' && CLOSED_MSG[ev.reason]) say(CLOSED_MSG[ev.reason])
        },
      })

      if (res.status === 'connected') return reply('Ese numero ya estaba vinculado, el subbot se reconecto.')

      const secs = Math.round(config.subbots.pairingTimeoutMs / 1000)
      await reply(
        [
          `*Vincula ${target} como subbot*`,
          '',
          '1. Abre WhatsApp en ese numero',
          '2. Ajustes -> Dispositivos vinculados -> Vincular dispositivo',
          '3. Toca *Vincular con el numero de telefono*',
          '4. Escribe el codigo que te mando abajo:',
          '',
          `Tienes ${secs} segundos.`,
        ].join('\n'),
      )
      await sock.sendMessage(chat, { text: res.code })
    } catch (e) {
      await reply(`Error: ${e.message}`)
    }
  },
}
