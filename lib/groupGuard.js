import { getGroup, esAdmin } from './groups.js'

const ENLACE = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|whatsapp\.com\/channel\/)/i
const VENTANA = 10000
const LIMITE = 6

const mensajes = new Map()
const avisos = new Map()

const numero = (jid) => String(jid || '').split('@')[0].split(':')[0]

function esSpam(chat, sender) {
  const clave = `${chat}|${sender}`
  const ahora = Date.now()
  const previos = (mensajes.get(clave) || []).filter((t) => ahora - t < VENTANA)
  previos.push(ahora)
  mensajes.set(clave, previos)
  return previos.length >= LIMITE
}

function puedeAvisar(clave) {
  const ahora = Date.now()
  if (ahora - (avisos.get(clave) || 0) < 15000) return false
  avisos.set(clave, ahora)
  return true
}

export async function revisarGrupo({ sock, m, chat, text, sender, isOwner }) {
  const ajustes = getGroup(chat)
  if (!ajustes.antilink && !ajustes.antispam) return false
  if (isOwner) return false
  if (await esAdmin(sock, chat, sender)) return false

  const borrar = () => sock.sendMessage(chat, { delete: m.key }).catch(() => {})
  const clave = `${chat}|${sender}`

  if (ajustes.antilink && ENLACE.test(text)) {
    await borrar()
    if (puedeAvisar(clave)) {
      await sock
        .sendMessage(
          chat,
          {
            text: `🚫 @${numero(sender)} no se permiten enlaces en este grupo.`,
            mentions: [sender],
          },
          { quoted: m }
        )
        .catch(() => {})
    }
    return true
  }

  if (ajustes.antispam && esSpam(chat, sender)) {
    await borrar()
    if (puedeAvisar(clave)) {
      await sock
        .sendMessage(
          chat,
          {
            text: `⏳ @${numero(sender)} baja la velocidad, estas escribiendo muy rapido.`,
            mentions: [sender],
          },
          { quoted: m }
        )
        .catch(() => {})
    }
    return true
  }

  return false
}
