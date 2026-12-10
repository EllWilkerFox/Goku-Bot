import { getUser, removeCoins, addCoins, formatZenis } from '../lib/economy.js'

const OPTIONS = {
  piedra: '🪨',
  papel: '📄',
  tijera: '✂️',
}

const BEATS = {
  piedra: 'tijera',
  papel: 'piedra',
  tijera: 'papel',
}

export default {
  name: 'rps',
  commands: ['rps', 'ppt', 'piedrapapeltijera'],
  category: 'diversion',
  description: 'Piedra, papel o tijera',

  async run({ m, reply, args }) {
    const sender = m.sender || m.key.participant || m.key.remoteJid
    const user = await getUser(sender)
    if (!user) return reply('⚠️ Regístrate primero con *.reg <nombre>*.')

    const choice = (args?.[0] || '').toLowerCase()
    const bet = parseInt(args?.[1], 10) || 0

    if (!OPTIONS[choice]) {
      return reply(
        [
          '✊ *PIEDRA, PAPEL O TIJERA*',
          '',
          'Uso: *.rps <piedra|papel|tijera> [apuesta]*',
          'Ejemplo: *.rps piedra 100*',
        ].join('\n')
      )
    }

    if (bet > 0 && user.coins < bet) {
      return reply(`❌ No tienes *${formatZenis(bet)}* Zenis.`)
    }

    if (bet > 0) await removeCoins(sender, bet)

    const keys = Object.keys(OPTIONS)
    const bot = keys[Math.floor(Math.random() * keys.length)]

    let result = 'empate'
    if (BEATS[choice] === bot) result = 'ganaste'
    else if (BEATS[bot] === choice) result = 'perdiste'

    const lines = [
      '✊ *PIEDRA, PAPEL O TIJERA*',
      '',
      `┃ Tú: ${OPTIONS[choice]} *${choice}*`,
      `┃ Bot: ${OPTIONS[bot]} *${bot}*`,
      '',
    ]

    if (result === 'empate') {
      if (bet > 0) await addCoins(sender, bet)
      lines.push('🤝 *EMPATE*')
      if (bet > 0) lines.push(`\n💰 Recuperas: *${formatZenis(bet)} Zenis*`)
    } else if (result === 'ganaste') {
      if (bet > 0) await addCoins(sender, bet * 2)
      lines.push('🎉 *¡GANASTE!*')
      if (bet > 0) lines.push(`\n💰 Ganaste: *+${formatZenis(bet)} Zenis*`)
    } else {
      lines.push('💀 *¡PERDISTE!*')
      if (bet > 0) lines.push(`\n💸 Perdiste: *-${formatZenis(bet)} Zenis*`)
    }

    return reply(lines.join('\n'))
  },
}
