import fs from 'fs'
import path from 'path'

export const config = {
  name: 'report',
  alias: ['reporte', 'bug', 'error', 'sugerencia'],
  category: 'system',
  desc: 'Envía un reporte o sugerencia a los owners',
  use: '.report <mensaje>',
  cooldown: 30,
}

export async function handler(m, { conn, text, usedPrefix, senderNumber }) {
  if (!text) return m.reply(`📩 *Escribe tu reporte.*\n\n> Ejemplo: ${usedPrefix}report el comando sticker falla con videos`)

  const fecha = new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas' })
  const line = `[${fecha}] ${m.pushName || 'Usuario'} (+${senderNumber}) en ${m.chat}: ${text}\n`

  try {
    const dir = path.join(global.rootDir, 'database')
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    fs.appendFileSync(path.join(dir, 'reportes.txt'), line)
  } catch {}

  for (const [numero] of global.owner) {
    await conn
      .sendMessage(`${numero}@s.whatsapp.net`, {
        text:
          `📩 *NUEVO REPORTE — ${global.botName}*\n\n` +
          `👤 *De:* ${m.pushName || 'Usuario'} (+${senderNumber})\n` +
          `💬 *Chat:* ${m.chat}\n` +
          `🕒 *Fecha:* ${fecha}\n\n` +
          `📝 *Mensaje:*\n${text}`,
      })
      .catch(() => {})
  }

  m.reply('✅ *Reporte enviado a los owners.* Gracias por ayudar a mejorar Goku Bot.')
}
