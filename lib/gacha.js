const c = (id, name, rarity, ki, icon = '🐲') => ({ id, name, rarity, ki, icon })

export const RARITY_ORDER = ['Comun', 'Raro', 'Epico', 'Legendario', 'Mitico']

export const RARITY_LABELS = {
  Comun: '⚪ Común',
  Raro: '🔵 Raro',
  Epico: '🟣 Épico',
  Legendario: '🟠 Legendario',
  Mitico: '🔴 Mítico',
}

export const characters = [
  c('krillin', 'Krilin', 'Comun', 1200, '🥚'),
  c('yamcha', 'Yamcha', 'Comun', 900, '🐺'),
  c('chiaotzu', 'Chiaotzu', 'Comun', 700, '🧊'),
  c('ten', 'Ten Shin Han', 'Comun', 1600, '👁️'),
  c('roshi', 'Maestro Roshi', 'Comun', 1100, '🕶️'),
  c('bulma', 'Bulma', 'Comun', 200, '🔧'),
  c('chichi', 'Chi-Chi', 'Comun', 600, '🥷'),
  c('videl', 'Videl', 'Comun', 800, '🥋'),
  c('satan', 'Mr. Satan', 'Comun', 300, '🏆'),
  c('oolong', 'Oolong', 'Comun', 150, '🐷'),
  c('puar', 'Puar', 'Comun', 150, '🐈'),
  c('launch', 'Launch', 'Comun', 400, '💥'),
  c('oxking', 'Ox-King', 'Comun', 1000, '🪓'),
  c('korin', 'Korin', 'Comun', 990, '🐱'),
  c('yajirobe', 'Yajirobe', 'Comun', 650, '🍙'),
  c('bora', 'Bora', 'Comun', 700, '🏹'),
  c('piccolo', 'Piccolo', 'Raro', 3200, '🟩'),
  c('gohan', 'Gohan', 'Raro', 4000, '📚'),
  c('trunks', 'Trunks', 'Raro', 3800, '🗡️'),
  c('goten', 'Goten', 'Raro', 3000, '🧒'),
  c('android18', 'Androide 18', 'Raro', 3600, '💣'),
  c('android17', 'Androide 17', 'Raro', 3500, '🛡️'),
  c('android16', 'Androide 16', 'Raro', 3300, '🤖'),
  c('nappa', 'Nappa', 'Raro', 2800, '🦲'),
  c('raditz', 'Raditz', 'Raro', 2400, '💀'),
  c('zarbon', 'Zarbon', 'Raro', 2300, '🦎'),
  c('dodoria', 'Dodoria', 'Raro', 2200, '🦔'),
  c('guldo', 'Guldo', 'Raro', 1500, '🕰️'),
  c('recoome', 'Recoome', 'Raro', 2600, '💪'),
  c('burter', 'Burter', 'Raro', 2500, '💨'),
  c('jeice', 'Jeice', 'Raro', 2450, '🔴'),
  c('ginyu', 'Capitán Ginyu', 'Raro', 3000, '🔄'),
  c('bardock', 'Bardock', 'Raro', 3400, '🌠'),
  c('kingkai', 'Kaio-Sama', 'Raro', 1000, '🪐'),
  c('gero', 'Dr. Gero', 'Raro', 2100, '🧠'),
  c('android19', 'Androide 19', 'Raro', 2000, '🕷️'),
  c('tao', 'Tao Pai Pai', 'Raro', 1400, '☠️'),
  c('uub', 'Uub', 'Raro', 3900, '🌍'),
  c('pan', 'Pan', 'Raro', 2600, '👧'),
  c('saiyaman', 'Great Saiyaman', 'Raro', 3100, '🦸'),
  c('frieza', 'Freezer', 'Epico', 6000, '🧊'),
  c('cell', 'Cell', 'Epico', 6500, '🦗'),
  c('majinbuu', 'Majin Buu', 'Epico', 7000, '🍬'),
  c('dabura', 'Dabura', 'Epico', 4800, '👿'),
  c('cooler', 'Cooler', 'Epico', 5800, '❄️'),
  c('broly', 'Broly', 'Epico', 7800, '💢'),
  c('gokublack', 'Goku Black', 'Epico', 7500, '🖤'),
  c('zamasu', 'Zamasu', 'Epico', 6900, '🕊️'),
  c('hit', 'Hit', 'Epico', 7200, '⏱️'),
  c('toppo', 'Toppo', 'Epico', 6300, '⚖️'),
  c('caulifla', 'Caulifla', 'Epico', 5500, '💫'),
  c('kale', 'Kale', 'Epico', 5600, '🧿'),
  c('kefla', 'Kefla', 'Epico', 6100, '🌟'),
  c('cabba', 'Cabba', 'Epico', 5000, '🌱'),
  c('turles', 'Turles', 'Epico', 4600, '🌳'),
  c('slug', 'Lord Slug', 'Epico', 4200, '🐌'),
  c('janemba', 'Janemba', 'Epico', 6600, '👹'),
  c('goku', 'Goku', 'Legendario', 9000, '🐉'),
  c('vegeta', 'Vegeta', 'Legendario', 8800, '👑'),
  c('gohanbeast', 'Gohan Bestia', 'Legendario', 9500, '🦁'),
  c('trunksfuturo', 'Trunks del Futuro', 'Legendario', 8200, '⚔️'),
  c('gotenks', 'Gotenks', 'Legendario', 8000, '🌀'),
  c('gogeta', 'Gogeta', 'Legendario', 9800, '🔷'),
  c('vegito', 'Vegito', 'Legendario', 9700, '🔶'),
  c('beerus', 'Beerus', 'Legendario', 9600, '🐈‍⬛'),
  c('whis', 'Whis', 'Legendario', 9900, '🍮'),
  c('jiren', 'Jiren', 'Legendario', 9400, '🩶'),
  c('gokuui', 'Goku Ultra Instinto', 'Mitico', 12000, '🥋'),
  c('vegetaue', 'Vegeta Ultra Ego', 'Mitico', 11800, '😈'),
  c('zeno', 'Zeno-Sama', 'Mitico', 15000, '👑'),
  c('grandpriest', 'Gran Sacerdote', 'Mitico', 14000, '🧙'),
  c('shenron', 'Shenron', 'Mitico', 13000, '🐲'),
]

export function findCharacter(query = '') {
  const value = String(query).toLowerCase().trim()
  if (!value) return null
  return (
    characters.find((character) => character.id === value) ||
    characters.find((character) => character.name.toLowerCase() === value) ||
    characters.find((character) => character.name.toLowerCase().includes(value)) ||
    null
  )
}

export function characterById(id) {
  return characters.find((character) => character.id === id) || null
}

export function charactersByRarity(rarity) {
  return characters.filter((character) => character.rarity === rarity)
}

export function pickRarity() {
  const entries = Object.entries(global.rates)
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
  let random = Math.random() * total
  for (const [rarity, weight] of entries) {
    random -= weight
    if (random <= 0) return rarity
  }
  return entries[0][0]
}

export function rollCharacter() {
  const rarity = pickRarity()
  const pool = charactersByRarity(rarity)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function countCollected(cards = []) {
  const unique = [...new Set(cards)]
  const byRarity = {}
  for (const rarity of RARITY_ORDER) {
    byRarity[rarity] = unique.filter((id) => characterById(id)?.rarity === rarity).length
  }
  return { total: unique.length, byRarity }
}
