import chalk from 'chalk'
import { jidNormalizedUser } from '@whiskeysockets/baileys'
import { smsg } from './lib/simple.js'
import {
  clockString,
  formatNumber,
  getSenderNumber,
  jidToNumber,
  numberToJid,
} from './lib/functions.js'

const groupCache = new Map()
global.cooldowns = global.cooldowns || new Map()

function defaultUser(name = '') {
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

function defaultChat() {
  return { banned: false }
}

async function getGroupMetadata(conn, chat) {
  const cached = groupCache.get(chat)
  if (cached && Date.now() - cached.time < (global.groupCacheTime || 60000)) return cached.data
  try {
    const data = await conn.groupMetadata(chat)
    groupCache.set(chat, { data, time: Date.now() })
    return data
  } catch {
    return cached?.data || null
  }
}

function isParticipantAdmin(participants, jid) {
  if (!Array.isArray(participants)) return false
  const number = jidToNumber(jid)
  return participants.some((participant) => {
    if (!participant) return false
    const ids = [participant.id, participant.phoneNumber, participant.lid].filter(Boolean)
    return ids.some((id) => id === jid) || (number && ids.some((id) => jidToNumber(id) === number))
  })
}

function findPlugin(command) {
  for (const plugin of Object.values(global.plugins || {})) {
    const config = plugin?.config
    if (!config) continue
    const names = [config.name, ...(config.alias || [])].filter(Boolean).map((name) => name.toLowerCase())
    if (names.includes(command)) return plugin
  }
  return null
}

function truncate(text = '', size = 26) {
  const value = String(text)
  return value.length > size ? `${value.slice(0, size - 1)}…` : value
}

export async function handler(chatUpdate) {
  const conn = this
  if (!chatUpdate?.messages?.length) return
  if (chatUpdate.type && chatUpdate.type !== 'notify') return
  if (!global.db) return
  if (!global.db.data) await global.loadDatabase()

  const db = global.db.data
  db.users = db.users || {}
  db.chats = db.chats || {}
  db.settings = db.settings || {}

  const selfJid = jidNormalizedUser(conn.user?.id || '')
  const settings = db.settings[selfJid] || (db.settings[selfJid] = {
    self: false,
    prefix: global.prefixSource,
  })

  for (const raw of chatUpdate.messages) {
    try {
      const m = smsg(conn, raw)
      if (!m?.message || !m.mtype) continue
      if (m.isStatus || m.isNewsletter) continue
      if (m.key?.remoteJid === 'status@broadcast') continue
      if (!m.chat) continue

      const userKey = m.sender || m.chat
      if (!db.users[userKey]) {
        db.users[userKey] = defaultUser(m.pushName)
        global.markDatabaseModified?.()
      } else if (m.pushName && db.users[userKey].name !== m.pushName) {
        db.users[userKey].name = m.pushName
      }
      if (!db.chats[m.chat]) {
        db.chats[m.chat] = defaultChat()
        global.markDatabaseModified?.()
      }

      const user = db.users[userKey]
      if (user.banned) {
        if (!m.fromMe && (m.body || '').trim()) m.reply(global.mess.banned)
        continue
      }

      const senderNumber = getSenderNumber(m) || jidToNumber(userKey)
      const isROwner = global.ownerNumber.includes(senderNumber)
      const isMods = (global.mods || []).some((mod) => jidToNumber(mod) === senderNumber)
      const isPrems = (global.prems || []).some((prem) => jidToNumber(prem) === senderNumber) || !!user.premium
      const isOwner = isROwner || isMods

      if (m.fromMe && !isOwner) continue
      if (settings.self && !isOwner) continue

      if (Array.isArray(m.mentionedJid) && m.mentionedJid.length) {
        for (const jid of m.mentionedJid) {
          if (jidToNumber(jid) === jidToNumber(selfJid)) continue
          const target = db.users[jid]
          if (target && target.afk > 0) {
            m.reply(
              `💤 *${target.name || 'Ese guerrero'}* está ausente hace ${clockString(Date.now() - target.afk)}.\n` +
                `📝 Motivo: ${target.afkReason || 'entrenando'}`
            )
          }
        }
      }

      const body = String(m.body || '').trim()
      if (!body) continue
      const prefixSource = settings.prefix || global.prefixSource
      const usedPrefix = (body.match(global.buildPrefix(prefixSource)) || [])[0] || ''
      if (!usedPrefix) continue

      const rest = body.slice(usedPrefix.length).trim()
      if (!rest) continue

      const parts = rest.split(/\s+/)
      const command = parts.shift().toLowerCase()
      const args = parts
      const text = args.join(' ')

      if (user.afk > 0 && command !== 'afk') {
        const tiempo = clockString(Date.now() - user.afk)
        user.afk = -1
        user.afkReason = ''
        global.markDatabaseModified?.()
        m.reply(`👋 *${user.name || 'Saiyajin'}* volvió del entrenamiento. Estuvo ausente ${tiempo}.`)
      }

      const plugin = findPlugin(command)
      if (!plugin) {
        m.reply(global.mess.notFound)
        continue
      }

      const pluginConfig = plugin.config || {}
      let groupMetadata = null
      let participants = []
      if (m.isGroup) {
        groupMetadata = await getGroupMetadata(conn, m.chat)
        participants = groupMetadata?.participants || []
      }
      const isAdmin = m.isGroup ? isParticipantAdmin(participants, m.sender) : false
      const isBotAdmin = m.isGroup ? isParticipantAdmin(participants, selfJid) : false

      if (pluginConfig.owner && !isOwner) {
        m.reply(global.mess.owner)
        continue
      }
      if (pluginConfig.group && !m.isGroup) {
        m.reply(global.mess.group)
        continue
      }
      if (pluginConfig.private && m.isGroup) {
        m.reply(global.mess.private)
        continue
      }
      if (pluginConfig.admin && !isAdmin && !isOwner) {
        m.reply(global.mess.admin)
        continue
      }
      if (pluginConfig.botAdmin && !isBotAdmin) {
        m.reply(global.mess.botAdmin)
        continue
      }

      if (pluginConfig.cooldown) {
        const cooldownKey = `${userKey}:${pluginConfig.name || command}`
        const lastUse = global.cooldowns.get(cooldownKey) || 0
        const remaining = pluginConfig.cooldown * 1000 - (Date.now() - lastUse)
        if (remaining > 0) {
          m.reply(global.mess.cooldown(Math.ceil(remaining / 1000)))
          continue
        }
        global.cooldowns.set(cooldownKey, Date.now())
      }

      const tipo = m.isGroup ? `GRUPO ${chalk.gray('»')} ${chalk.gray(truncate(groupMetadata?.subject || 'sin nombre'))}` : 'PRIVADO'
      console.log(
        `${chalk.cyan('⚡')} ${chalk.bold.yellow('GOKU BOT')} ${chalk.gray('»')} ` +
          `${chalk.green(usedPrefix + command)} ${chalk.gray('|')} ` +
          `${chalk.white(m.pushName || 'Saiyajin')} ${chalk.gray(`(${senderNumber})`)} ${chalk.gray('|')} ${chalk.magenta(tipo)}`
      )

      const context = {
        conn,
        m,
        command,
        args,
        text,
        usedPrefix,
        prefix: usedPrefix,
        isOwner,
        isROwner,
        isMods,
        isPrems,
        isAdmin,
        isBotAdmin,
        isGroup: m.isGroup,
        groupMetadata,
        participants,
        selfJid,
        senderNumber,
        users: db.users,
        chats: db.chats,
        settings,
        db,
        plugins: global.plugins,
        user,
        formatNumber,
        clockString,
        numberToJid,
        reply: (content, options) => m.reply(content, options),
      }

      try {
        await plugin.handler(m, context)
      } catch (error) {
        console.error(chalk.red(`💥 Error en el comando "${command}":`), error)
        m.reply(`${global.mess.error}\n\n> \`${String(error?.message || error).slice(0, 300)}\``)
      }

      user.commands = (user.commands || 0) + 1
      user.exp = (user.exp || 0) + global.economy.xpPerCommand
      const needed = global.economy.levelBase * (user.level || 1)
      if (user.exp >= needed) {
        user.exp -= needed
        user.level = (user.level || 1) + 1
        const reward = global.economy.levelReward * user.level
        user.money = (user.money || 0) + reward
        m.reply(
          `🌟 *¡NIVEL ${user.level}!* Tu ki aumenta.\n` +
            `🪙 Recompensa: *${formatNumber(reward)} ${global.moneda}*`
        )
      }
      global.markDatabaseModified?.()
    } catch (error) {
      console.error(chalk.red('💥 Error procesando mensaje:'), error)
    }
  }
}
