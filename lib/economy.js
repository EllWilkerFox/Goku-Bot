export function defaultUserData(name = '') {
  return {
    name,
    money: global.economy.startMoney,
    bank: 0,
    exp: 0,
    level: 1,
    limit: 20,
    premium: false,
    banned: false,
    afk: -1,
    afkReason: '',
    lastDaily: 0,
    lastWork: 0,
    lastRob: 0,
    gacha: [],
    commands: 0,
  }
}

export function ensureUser(users, jid, name = '') {
  if (!users[jid]) {
    users[jid] = defaultUserData(name)
    global.markDatabaseModified?.()
  }
  return users[jid]
}

export function parseAmount(value, balance) {
  if (!value) return 0
  const text = String(value).toLowerCase().trim()
  if (['all', 'todo', 'max'].includes(text)) return Math.floor(balance)
  const number = Math.floor(Number(String(value).replace(/[^\d]/g, '')))
  return Number.isFinite(number) ? number : 0
}

export const WORK_JOBS = [
  'entrenaste con el Maestro Roshi en la playa',
  'ayudaste a Bulma con sus inventos en la Capsule Corp',
  'repartiste leche en el planeta Namek',
  'cosechaste semillas del ermitaño',
  'cuidaste la torre de Korin',
  'entregaste comida al Torneo de Artes Marciales',
  'entrenaste en la cámara de gravedad 100 veces',
  'vendiste un auto usado en Ciudad Satán',
  'limpiaste la nave de Freezer (con cuidado)',
  'hiciste de sparring para Vegeta',
]
