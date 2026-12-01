export const config = {
  name: 'owner',
  alias: ['dueño', 'dueno', 'creador', 'contacto'],
  category: 'main',
  desc: 'Muestra los contactos de los dueños de Goku Bot',
  use: '.owner',
  cooldown: 5,
}

export async function handler(m, { conn }) {
  const contacts = global.owner.map(([numero, nombre]) => ({
    vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${nombre || 'Owner'}\nORG:${global.botName}\nTEL;type=CELL;type=VOICE;waid=${numero}:+${numero}\nEND:VCARD`,
  }))

  await conn.sendMessage(
    m.chat,
    {
      text:
        `👑 *OWNERS DE ${global.botName}*\n\n` +
        global.owner.map(([numero, nombre]) => `🐉 *${nombre}* → wa.me/${numero}`).join('\n') +
        `\n\n⚡ Si Goku Bot falla, avísale a alguno de ellos.`,
    },
    { quoted: m }
  )

  await conn.sendMessage(m.chat, { contacts: { displayName: 'Owners de Goku Bot', contacts } }, { quoted: m })
}
