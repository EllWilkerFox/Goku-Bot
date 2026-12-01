export const config = {
  name: 'ping',
  alias: ['p', 'velocidad', 'latencia'],
  category: 'main',
  desc: 'Mide la velocidad de respuesta del bot',
  use: '.ping',
  cooldown: 2,
}

export async function handler(m, { conn }) {
  const start = Date.now()
  const sent = await m.reply('⚡ *Midiendo tu ki...*')
  const speed = Date.now() - start
  const server = m.messageTimestamp ? Math.max(0, Date.now() - m.messageTimestamp * 1000) : 0

  const text =
    `⚡ *GOKU BOT — TEST DE PODER*\n\n` +
    `🚀 *Respuesta:* ${speed} ms\n` +
    `📡 *Servidor:* ${server} ms\n` +
    `🐉 *Estado:* Listo para pelear\n\n` +
    `「 *¡Mi poder no tiene límites!* 」`

  try {
    await conn.sendMessage(m.chat, { text, edit: sent.key })
  } catch {
    await m.reply(text)
  }
}
