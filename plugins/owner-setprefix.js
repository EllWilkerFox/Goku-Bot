export const config = {
  name: 'setprefix',
  alias: ['prefix', 'prefijo'],
  category: 'owner',
  owner: true,
  desc: 'Cambia el prefijo de los comandos',
  use: '.setprefix <símbolo>',
  cooldown: 5,
}

export async function handler(m, { settings, text, usedPrefix }) {
  const nuevo = String(text || '').trim()

  if (!nuevo) {
    return m.reply(
      `🌀 *PREFIJO ACTUAL:* ${settings.prefix || global.prefixSource}\n\n` +
        `> Ejemplo: ${usedPrefix}setprefix !`
    )
  }

  if (nuevo.length > 3) {
    return m.reply('🌀 *El prefijo debe tener máximo 3 caracteres.*')
  }

  settings.prefix = nuevo
  global.prefix = global.buildPrefix(nuevo)
  global.markDatabaseModified?.()

  await m.reply(
    `✅ *PREFIJO ACTUALIZADO*\n\n` +
      `🌀 *Nuevo prefijo:* ${nuevo}\n` +
      `> Ejemplo: ${nuevo}menu`
  )
}
