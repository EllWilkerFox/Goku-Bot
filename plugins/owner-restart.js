export const config = {
  name: 'restart',
  alias: ['reiniciar', 'reset'],
  category: 'owner',
  owner: true,
  desc: 'Reinicia el proceso de Goku Bot',
  use: '.restart',
  cooldown: 30,
}

export async function handler(m) {
  await m.reply(
    `🔄 *REINICIANDO GOKU BOT*\n\n` +
      `⚡ *«Vuelvo en un instante, el ki nunca se apaga»*\n\n` +
      `> Si usas pm2 el bot volverá solo.`
  )
  setTimeout(() => {
    process.exit(0)
  }, 2000)
}
