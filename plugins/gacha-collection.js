import {
  characterById,
  countCollected,
  RARITY_LABELS,
  RARITY_ORDER,
} from '../lib/gacha.js'

export const config = {
  name: 'gachacollection',
  alias: ['coleccion', 'cartas', 'inventario', 'gachas', 'miscartas'],
  category: 'gacha',
  desc: 'Muestra tus guerreros invocados',
  use: '.gachacollection',
  cooldown: 5,
}

export async function handler(m, { user }) {
  const cards = Array.isArray(user.gacha) ? [...new Set(user.gacha)] : []
  if (!cards.length) {
    return m.reply(
      `🎴 *Tu colección está vacía.*\n\n` +
        `> Usa .gacha para invocar tu primer guerrero.\n` +
        `🎁 Costo por invocación: ${global.gacha.rollCost} ${global.moneda}`
    )
  }

  const resumen = countCollected(cards)
  let text = `╭━━━「 🎴 *COLECCIÓN DE GUERREROS* 」━━━⬣\n`
  text += `┃ 📚 *Cartas únicas:* ${resumen.total}\n`
  text += `┃ 🔁 *Invocaciones:* ${user.gachaTotal || 0}\n`
  text += `╰━━━━━━━━━━━━━━━━━━━━━━━⬣\n\n`

  for (const rarity of RARITY_ORDER) {
    const grupo = cards.map(characterById).filter((card) => card?.rarity === rarity)
    if (!grupo.length) continue
    text += `*${RARITY_LABELS[rarity]}* (${grupo.length})\n`
    for (const card of grupo) text += `┃ ${card.icon} ${card.name} · ${card.ki} Ki\n`
    text += '\n'
  }

  text += `🐉 «Cada guerrero tiene su propio ki»`
  await m.reply(text)
}
