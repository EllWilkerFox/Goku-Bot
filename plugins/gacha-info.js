import {
  characters,
  charactersByRarity,
  findCharacter,
  RARITY_LABELS,
  RARITY_ORDER,
} from '../lib/gacha.js'

export const config = {
  name: 'gachainfo',
  alias: ['infocarta', 'carta', 'rates'],
  category: 'gacha',
  desc: 'Muestra la información de una carta o las probabilidades',
  use: '.gachainfo <nombre>',
  cooldown: 4,
}

export async function handler(m, { text }) {
  const card = findCharacter(text)

  if (card) {
    return m.reply(
      `${card.icon} *${card.name}*\n\n` +
        `🆔 *ID:* ${card.id}\n` +
        `🎖️ *Rareza:* ${RARITY_LABELS[card.rarity] || card.rarity}\n` +
        `⚡ *Ki:* ${card.ki}\n` +
        `🎲 *Probabilidad:* ${global.rates[card.rarity]}% de rareza\n\n` +
        `> Invócalo con .gacha`
    )
  }

  let text2 = `╭━━━「 🎲 *PROBABILIDADES GACHA* 」━━━⬣\n`
  for (const rarity of RARITY_ORDER) {
    const pool = charactersByRarity(rarity).length
    text2 += `┃ ${RARITY_LABELS[rarity]}: *${global.rates[rarity]}%* (${pool} cartas)\n`
  }
  text2 += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n`
  text2 += `🎴 *Cartas totales:* ${characters.length}\n`
  text2 += `💰 *Costo por invocación:* ${global.gacha.rollCost} ${global.moneda}\n`
  text2 += `♻️ *Compensación por repetida:* ${global.gacha.duplicateReward} ${global.moneda}\n\n`
  text2 += `> Usa .gachainfo <nombre> para ver una carta.`

  await m.reply(text2)
}
