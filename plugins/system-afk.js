export const config = {
  name: 'afk',
  alias: ['ausente', 'ocupado'],
  category: 'system',
  desc: 'Marca tu estado como ausente',
  use: '.afk <motivo>',
  cooldown: 5,
}

export async function handler(m, { user, text }) {
  if (user.afk > 0) {
    user.afk = -1
    user.afkReason = ''
    global.markDatabaseModified?.()
    return m.reply('✅ *Volviste al campo de batalla.* Tu estado de ausente fue eliminado.')
  }

  user.afk = Date.now()
  user.afkReason = text || 'Entrenando en la cámara de gravedad'
  global.markDatabaseModified?.()

  await m.reply(
    `💤 *AUSENTE*\n\n` +
      `📝 *Motivo:* ${user.afkReason}\n\n` +
      `> Cuando alguien te mencione, Goku Bot avisará que estás ocupado.`
  )
}
