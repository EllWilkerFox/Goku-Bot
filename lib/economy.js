import { loadDB, saveDB } from './database.js'

export const STARTING_ZENIS = 500
export const STARTING_BANK = 0

function normalizeJid(jid = '') {
  return jid.split('@')[0].split(':')[0].replace(/\D/g, '')
}

export async function getUser(jid) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  return db.users[id] || null
}

export async function isRegistered(jid) {
  return (await getUser(jid)) !== null
}

export async function registerUser(jid, name) {
  const db = await loadDB()
  const id = normalizeJid(jid)

  if (db.users[id]) {
    return { ok: false, reason: 'already', user: db.users[id] }
  }

  const nameTaken = Object.values(db.users).some(
    (u) => u.name.toLowerCase() === name.toLowerCase()
  )
  if (nameTaken) {
    return { ok: false, reason: 'name_taken' }
  }

  const user = {
    id,
    name,
    coins: STARTING_ZENIS,
    bank: STARTING_BANK,
    level: 1,
    xp: 0,
    streak: 0,
    lastDaily: 0,
    lastWork: 0,
    lastRob: 0,
    inventory: [],
    totalEarned: STARTING_ZENIS,
    totalRobbed: 0,
    registeredAt: Date.now(),
  }

  db.users[id] = user
  await saveDB(db)
  return { ok: true, user }
}

export async function unregisterUser(jid) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  if (!db.users[id]) return { ok: false, reason: 'not_found' }
  const name = db.users[id].name
  delete db.users[id]
  await saveDB(db)
  return { ok: true, name }
}

export async function addCoins(jid, amount) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  user.coins += amount
  user.totalEarned += Math.max(0, amount)
  await saveDB(db)
  return { ok: true, user }
}

export async function removeCoins(jid, amount) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  if (user.coins < amount) return { ok: false, reason: 'insufficient' }
  user.coins -= amount
  await saveDB(db)
  return { ok: true, user }
}

export async function setCoins(jid, amount) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  user.coins = amount
  await saveDB(db)
  return { ok: true, user }
}

export async function deposit(jid, amount) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  if (user.coins < amount) return { ok: false, reason: 'insufficient' }
  user.coins -= amount
  user.bank += amount
  await saveDB(db)
  return { ok: true, user }
}

export async function withdraw(jid, amount) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  if (user.bank < amount) return { ok: false, reason: 'insufficient' }
  user.bank -= amount
  user.coins += amount
  await saveDB(db)
  return { ok: true, user }
}

export async function addXp(jid, amount) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  user.xp += amount
  const needed = user.level * 100
  if (user.xp >= needed) {
    user.xp -= needed
    user.level += 1
    await saveDB(db)
    return { ok: true, user, leveledUp: true }
  }
  await saveDB(db)
  return { ok: true, user, leveledUp: false }
}

export async function getTop(limit = 10) {
  const db = await loadDB()
  return Object.values(db.users)
    .sort((a, b) => b.coins + b.bank - (a.coins + a.bank))
    .slice(0, limit)
}

export async function updateUser(jid, patch = {}) {
  const db = await loadDB()
  const id = normalizeJid(jid)
  const user = db.users[id]
  if (!user) return { ok: false, reason: 'not_found' }
  Object.assign(user, patch)
  await saveDB(db)
  return { ok: true, user }
}

export function formatZenis(n) {
  return Number(n || 0).toLocaleString('es-ES')
}
