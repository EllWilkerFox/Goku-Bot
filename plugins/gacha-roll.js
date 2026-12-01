import { countCollected, RARITY_LABELS, rollCharacter } from '../lib/gacha.js'
import { formatNumber } from '../lib/functions.js'

export const config = {
  name: 'gacha',
  alias: ['roll', 'invocar', 'gachapon', 'girar'],
  category: 'gacha',
  desc: 'Invoca un guerrero de Dragon Ball al azar',
  use: '.gacha',
  cooldown: 5,
}

export async function handler(m, { user }) {
  const cost = global.gacha.rollCost
  if ((user.money || 0) < cost) {
    return m.reply(
      `💸 *No tienes suficiente Zeni.*\n\n` +
        `🎴 Invocar cuesta *${formatNumber(cost)} ${global.moneda}*\n` +
        `💰 Tienes: *${formatNumber(user.money)} ${global.moneda}*\n\n` +
        `> Usa .daily o .work para conseguir más.`
    )
  }

  user.money -= cost
  user.gacha = Array.isArray(user.gacha) ? user.gacha : []
  user.gachaTotal = (user.gachaTotal || 0) + 1

  const card = rollCharacter()
  const owned = user.gacha.includes(card.id)
  const cards = countCollected(user.gacha)

  let extra = ''
  if (owned) {
    user.money += global.gacha.duplicateReward
    extra = `\n♻️ *Carta repetida:* +${formatNumber(global.gacha.duplicateReward)} ${global.moneda} de compensación`
  } else {
    user.gacha.push(card.id)
  }
  global.markDatabaseModified?.()

  const totales = countCollected(user.gacha)
  await m.reply(
    `🎴 *INVOCACIÓN SAIYAJIN*\n\n` +
      `${card.icon} *${card.name}*\n` +
      `🎖️ *Rareza:* ${RARITY_LABELS[card.rarity] || card.rarity}\n` +
      `⚡ *Ki:* ${formatNumber(card.ki)}\n` +
      `🆔 *ID:* ${card.id}\n` +
      `${extra}\n\n` +
      `💰 *Zeni restante:* ${formatNumber(user.money)}\n` +
      `📚 *Colección:* ${totales.total} cartas\n\n` +
      `「 ¡Nuevo guerrero en tu equipo! 」`
  )
}
