export const config = {
  name: 'botmode',
  alias: ['self', 'publico', 'privado', 'modo'],
  category: 'owner',
  owner: true,
  desc: 'Cambia entre modo privado (solo owners) y público',
  use: '.botmode <self|public>',
  cooldown: 5,
}

export async function handler(m, { settings, args, command, usedPrefix }) {
  const valor = String(args[0] || '').toLowerCase()
  let modo = null

  if (command === 'self' || ['self', 'privado', 'on', 'true'].includes(valor)) modo = 'self'
  if (command === 'publico' || ['public', 'publico', 'off', 'false'].includes(valor)) modo = 'public'

  if (!modo) {
    return m.reply(
      `🔐 *MODO ACTUAL:* ${settings.self ? 'Privado 🔒' : 'Público 🌐'}\n\n` +
        `> ${usedPrefix}botmode self — solo owners\n` +
        `> ${usedPrefix}botmode public — todos`
    )
  }

  settings.self = modo === 'self'
  global.markDatabaseModified?.()

  await m.reply(
    settings.self
      ? '🔒 *MODO PRIVADO ACTIVADO*\n\nSolo los owners pueden usar Goku Bot.'
      : '🌐 *MODO PÚBLICO ACTIVADO*\n\nTodos los guerreros pueden usar Goku Bot.'
  )
}
