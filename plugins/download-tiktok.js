import { downloadMedia } from '../lib/yosoyyo.js'

const API = 'https://api-wilker.onrender.com/api/download/tiktok'
const API_KEY = 'wilk_dvwilker2011v'

const MB = 1024 * 1024
const LIMITE = 100 * MB
const LIMITE_VIDEO = 60 * MB

const esTikTok = (s) =>
  /^https?:\/\/([a-z0-9-]+\.)*(tiktok\.com|douyin\.com)\//i.test(String(s).trim())

function normalizar(entrada) {
  const texto = String(entrada || '').trim()
  if (/^(vt|vm|www|m)\.tiktok\.com/i.test(texto)) return `https://${texto}`
  return texto
}

function nombreArchivo(titulo) {
  const limpio = String(titulo || 'tiktok')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
  return `${limpio || 'tiktok'}.mp4`
}

async function pedir(url) {
  const res = await fetch(`${API}?apikey=${API_KEY}&url=${encodeURIComponent(url)}`, {
    redirect: 'follow',
    signal: AbortSignal.timeout(60_000),
    headers: { 'user-agent': 'Mozilla/5.0', accept: 'application/json' },
  })

  const texto = await res.text()
  let data = null
  try {
    data = JSON.parse(texto)
  } catch {}

  if (!res.ok) throw new Error(data?.error || data?.message || `La API respondio HTTP ${res.status}.`)
  if (!data || data.status === false) {
    throw new Error(data?.error || data?.message || 'La API no devolvio datos de ese enlace.')
  }
  return data.result ?? data
}

async function bajarVideo(enlaces) {
  const errores = []
  for (const enlace of enlaces) {
    if (!enlace || enlace === 'null') continue
    try {
      return await downloadMedia(enlace, { maxBytes: LIMITE })
    } catch (e) {
      errores.push(e.message)
    }
  }
  throw new Error(`No se pudo descargar el video.${errores.length ? `\n${errores[0]}` : ''}`)
}

export default {
  name: 'tiktok',
  commands: ['tiktok', 'tt', 'ttdl'],
  category: 'download',
  description: 'Descarga un video de TikTok sin marca de agua',

  async run({ reply, text, prefix }) {
    const enlace = normalizar(text)

    if (!enlace) {
      return reply(
        [
          '🎵 *TIKTOK*',
          '',
          `Uso: *${prefix}tiktok <enlace>*`,
          'Ejemplo: *' + prefix + 'tt https://vt.tiktok.com/XXXXXX/*',
        ].join('\n')
      )
    }

    if (!esTikTok(enlace)) return reply('❌ Manda un enlace de TikTok valido.')

    await reply('⏳ Descargando de TikTok...')

    try {
      const info = await pedir(enlace)

      const titulo = String(info.title || '').trim()
      const autor = info.author?.username ? `@${info.author.username}` : ''
      const vistas = info.stats?.plays ? `${Number(info.stats.plays).toLocaleString('es')} vistas` : ''
      const duracion = info.duration ? `${Math.round(Number(info.duration) / 1000) || Number(info.duration)}s` : ''

      const caption = [
        '🎵 *TIKTOK*',
        /^tiktok$/i.test(titulo) || !titulo ? '' : `📝 ${titulo}`,
        autor ? `👤 ${autor}` : '',
        [vistas, duracion].filter(Boolean).join(' | '),
        enlace,
      ]
        .filter(Boolean)
        .join('\n')

      const media = await bajarVideo([
        info.video?.no_watermark,
        info.video?.hd,
        info.video?.watermark,
        ...(Array.isArray(info.video?.variants) ? info.video.variants.map((v) => v?.url) : []),
      ])

      try {
        if (media.size > LIMITE_VIDEO) {
          return await reply({
            document: { url: media.path },
            mimetype: media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4',
            fileName: nombreArchivo(titulo),
            caption: `${caption}\n📄 Pesa mas de ${Math.round(LIMITE_VIDEO / MB)} MB, va como documento.`,
          })
        }

        return await reply({
          video: { url: media.path },
          mimetype: media.mimetype.startsWith('video/') ? media.mimetype : 'video/mp4',
          caption,
        })
      } finally {
        await media.borrar()
      }
    } catch (e) {
      return reply(`❌ No se pudo descargar de TikTok.\n${e.message}`)
    }
  },
}
