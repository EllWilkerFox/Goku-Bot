import { createSubBot } from '../lib/subbot.js'

export const config = {
  name: 'jadibot',
  alias: ['subbot', 'serbot', 'createsubbot', 'vincularbot'],
  category: 'subbot',
  owner: true,
  desc: 'Convierte un número en sub-bot de Goku Bot con código de emparejamiento',
  use: '.jadibot <número con código de país>',
  cooldown: 60,
}

export async function handler(m, { conn, text, usedPrefix }) {
  const numero = String(text || '').replace(/\D/g, '')
  if (!numero || numero.length < 8) {
    return m.reply(`🤖 *Escribe el número del sub-bot.*\n\n> Ejemplo: ${usedPrefix}jadibot 584125877491`)
  }

  const aviso = await m.reply('🌀 *Preparando el poder de un nuevo Saiyajin...*')

  try {
    const result = await createSubBot(numero, conn)

    if (result.already) {
      return m.reply(
        `✅ *El sub-bot +${numero} ya está conectado.*\n\n` +
          `> Puedes verlo con ${usedPrefix}subbots`
      )
    }

    await m.reply(
      `🤖 *SUB-BOT LISTO PARA VINCULAR*\n\n` +
        `📱 *Número:* +${numero}\n` +
        `🔐 *Código:* ${result.code}\n\n` +
        `📖 *Cómo vincularlo:*\n` +
        `1️⃣ Abre WhatsApp en ese número\n` +
        `2️⃣ Ve a *Dispositivos vinculados*\n` +
        `3️⃣ Toca *Vincular un dispositivo*\n` +
        `4️⃣ Elige *Vincular con número de teléfono*\n` +
        `5️⃣ Escribe el código de arriba\n\n` +
        `⏳ El código caduca en unos minutos.`
    )
  } catch (error) {
    await m.reply(`💥 *No pude crear el sub-bot.*\n\n> ${error.message}`)
  } finally {
    if (aviso?.key) conn.sendMessage(m.chat, { delete: aviso.key }).catch(() => {})
  }
}
