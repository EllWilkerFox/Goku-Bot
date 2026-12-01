import path from 'path'
import { fileURLToPath } from 'url'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

global.rootDir = rootDir
global.timestamp = { start: new Date() }
global.botName = 'Goku Bot'
global.botVersion = '1.0.0'
global.botDeveloper = 'Goku Bot'
global.defaultPrefix = '.'
global.moneda = 'Zeni'

global.owner = [
  ['584125877491', 'Kakaroto', true],
  ['584162060060', 'Saiyajin', true],
]
global.mods = []
global.prems = []

global.ownerNumber = global.owner.map(([numero]) => String(numero).replace(/\D/g, ''))
global.prefixSource = global.defaultPrefix

global.buildPrefix = (prefix = global.prefixSource || global.defaultPrefix) =>
  new RegExp('^[' + String(prefix).replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&') + ']')

global.packname = 'Goku Bot'
global.author = 'Goku Bot'
global.botLink = 'https://wa.me/584125877491'

global.mess = {
  wait: '⏳ *Cargando ki...*',
  error: '💥 *Algo explotó como el planeta Vegeta. Intenta de nuevo.*',
  owner: '🔒 *Ese poder solo lo domina un maestro Saiyajin (owner).*',
  admin: '🛡️ *Este comando es solo para admins del grupo.*',
  botAdmin: '⚡ *Necesito ser admin del grupo para usar ese poder.*',
  group: '🐉 *Este comando solo funciona en grupos.*',
  private: '🌀 *Este comando solo funciona en el chat privado.*',
  notFound: '❌ *Ese comando no existe. Escribe .menu para ver mis poderes.*',
  banned: '🚫 *Estás baneado. No puedes usar Goku Bot.*',
  cooldown: (segundos) => `⏳ *Espera ${segundos} segundo(s) antes de volver a usar ese poder.*`,
  url: '🔗 *Necesitas enviar un enlace válido.*',
}

global.economy = {
  startMoney: 1000,
  dailyAmount: 2500,
  dailyBonus: 500,
  dailyCooldown: 24 * 60 * 60 * 1000,
  workMin: 350,
  workMax: 900,
  workCooldown: 45 * 60 * 1000,
  robCooldown: 2 * 60 * 60 * 1000,
  robSuccess: 0.45,
  robPenalty: 400,
  xpPerCommand: 15,
  levelBase: 500,
  levelReward: 150,
}

global.gacha = {
  rollCost: 500,
  duplicateReward: 150,
}

global.rates = {
  Comun: 55,
  Raro: 25,
  Epico: 13,
  Legendario: 6,
  Mitico: 1,
}

global.apis = {
  nexray: 'https://api.nexray.eu.cc',
  siputzx: 'https://api.siputzx.my.id',
  timeout: 30000,
  providers: {
    ytmp3: [
      'https://api.nexray.eu.cc/downloader/ytmp3?url={url}',
      'https://api.siputzx.my.id/api/d/ytmp3?url={url}',
    ],
    ytmp4: [
      'https://api.nexray.eu.cc/downloader/ytmp4?url={url}',
      'https://api.siputzx.my.id/api/d/ytmp4?url={url}',
    ],
    ytsearch: [
      'https://api.siputzx.my.id/api/s/youtube?query={query}',
      'https://api.nexray.eu.cc/search/youtube?q={query}',
    ],
    tiktok: [
      'https://api.siputzx.my.id/api/d/tiktok?url={url}',
      'https://api.nexray.eu.cc/downloader/tiktok?url={url}',
    ],
    instagram: [
      'https://api.nexray.eu.cc/downloader/instagram?url={url}',
      'https://api.nexray.eu.cc/downloader/igdl?url={url}',
    ],
    facebook: [
      'https://api.nexray.eu.cc/downloader/facebook?url={url}',
      'https://api.nexray.eu.cc/downloader/fbdl?url={url}',
    ],
  },
}

global.maxDownload = 64 * 1024 * 1024
global.maxAudio = 32 * 1024 * 1024
global.groupCacheTime = 60 * 1000
