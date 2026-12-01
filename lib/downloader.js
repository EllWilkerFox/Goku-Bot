import { fetchBuffer, fetchJson, extractUrl } from './functions.js'

const enc = encodeURIComponent

function providers(kind) {
  return global.apis?.providers?.[kind] || []
}

export function youtubeId(url = '') {
  const text = String(url)
  const patterns = [
    /[?&]v=([\w-]{11})/,
    /youtu\.be\/([\w-]{11})/,
    /shorts\/([\w-]{11})/,
    /embed\/([\w-]{11})/,
    /^([\w-]{11})$/,
  ]
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match) return match[1]
  }
  return ''
}

function collectUrls(value, result = [], depth = 0) {
  if (!value || depth > 7 || result.length > 60) return result
  if (typeof value === 'string') {
    if (/^https?:\/\//i.test(value)) result.push(value)
    return result
  }
  if (Array.isArray(value)) {
    for (const item of value) collectUrls(item, result, depth + 1)
    return result
  }
  if (typeof value === 'object') {
    for (const item of Object.values(value)) collectUrls(item, result, depth + 1)
  }
  return result
}

function pickUrl(urls, pattern) {
  return urls.find((url) => pattern.test(url)) || urls[0] || ''
}

async function streamToBuffer(stream, maxSize) {
  const chunks = []
  let total = 0
  if (typeof stream?.getReader === 'function') {
    const reader = stream.getReader()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value?.length || 0
      if (total > maxSize) {
        await reader.cancel().catch(() => {})
        throw new Error('El archivo es demasiado grande')
      }
      chunks.push(Buffer.from(value))
    }
  } else {
    for await (const chunk of stream) {
      total += chunk?.length || 0
      if (total > maxSize) throw new Error('El archivo es demasiado grande')
      chunks.push(Buffer.from(chunk))
    }
  }
  return Buffer.concat(chunks)
}

let ytClientPromise = null

async function getYouTube() {
  if (!ytClientPromise) {
    ytClientPromise = (async () => {
      const { Innertube } = await import('youtubei.js')
      return Innertube.create({ lang: 'es', location: 'US' })
    })()
  }
  try {
    return await ytClientPromise
  } catch (error) {
    ytClientPromise = null
    throw error
  }
}

async function localYouTube(videoId, type) {
  const youtube = await getYouTube()
  const info = await youtube.getInfo(videoId)
  const stream = await info.download({
    type,
    quality: type === 'audio' ? 'best' : '720p',
  })
  const maxSize = type === 'audio' ? global.maxAudio : global.maxDownload
  const buffer = await streamToBuffer(stream, maxSize)
  if (!buffer.length) throw new Error('La descarga llegó vacía')
  return {
    title: info.basic_info?.title || 'Audio',
    author: info.basic_info?.author || '',
    duration: Number(info.basic_info?.duration) || 0,
    buffer,
  }
}

async function apiYouTube(videoId, type) {
  const link = enc(`https://youtu.be/${videoId}`)
  let lastError = null

  for (const template of providers(type === 'audio' ? 'ytmp3' : 'ytmp4')) {
    try {
      const data = await fetchJson(template.replace('{url}', link), {}, 45000)
      const urls = collectUrls(data)
      const media = pickUrl(
        urls,
        type === 'audio' ? /(\.mp3|\.m4a|audio|mime=audio)/i : /(\.mp4|video)/i
      )
      if (!media) continue
      const buffer = await fetchBuffer(media, {
        maxSize: type === 'audio' ? global.maxAudio : global.maxDownload,
      })
      if (!buffer.length) continue
      return {
        title: data?.result?.title || data?.title || 'YouTube',
        author: data?.result?.author || data?.author || '',
        duration: Number(data?.result?.duration) || 0,
        buffer,
      }
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('La API de descarga no devolvió un archivo válido')
}

async function youtube(input, type) {
  const id = youtubeId(input)
  if (!id) throw new Error('Enlace de YouTube inválido')
  try {
    return await localYouTube(id, type)
  } catch {}
  return apiYouTube(id, type)
}

export async function youtubeAudio(input) {
  try {
    return await youtube(input, 'audio')
  } catch (error) {
    throw new Error(`No pude descargar el audio de YouTube.\n> ${error.message}`)
  }
}

export async function youtubeVideo(input) {
  try {
    return await youtube(input, 'video')
  } catch (error) {
    throw new Error(`No pude descargar el video de YouTube.\n> ${error.message}`)
  }
}

export async function searchYouTube(query) {
  const results = []

  for (const template of providers('ytsearch')) {
    try {
      const response = await fetchJson(template.replace('{query}', enc(query)))
      const list = response?.data || response?.result
      if (!Array.isArray(list)) continue
      for (const item of list) {
        const videoId = item.videoId || item.id || youtubeId(item.url)
        if (!videoId) continue
        results.push({
          title: item.title || '',
          videoId,
          url: `https://youtu.be/${videoId}`,
          thumbnail: item.image || item.thumbnail || '',
          duration: item.timestamp || item.duration || '',
        })
      }
      if (results.length) break
    } catch {}
  }

  return results
}

export async function tiktok(input) {
  const link = extractUrl(input) || input
  let data = null
  let lastError = null

  for (const template of providers('tiktok')) {
    try {
      const response = await fetchJson(template.replace('{url}', enc(link)), {}, 45000)
      const candidate = response?.data || response?.result
      if (candidate) {
        data = candidate
        break
      }
    } catch (error) {
      lastError = error
    }
  }

  if (!data) throw lastError || new Error('No pude obtener el video de TikTok')

  const medias = []
  const images = Array.isArray(data.images) ? data.images : []
  const video =
    typeof data.video === 'string'
      ? data.video
      : data.video?.url || data.video?.download || data.video?.downloadAddr || ''

  if (images.length) {
    for (const image of images) {
      const url = typeof image === 'string' ? image : image?.url || image?.download
      if (url) medias.push({ type: 'image', url })
    }
  } else if (video) {
    medias.push({ type: 'video', url: video })
  } else {
    for (const url of collectUrls(data)) {
      if (/(\.mp4|\.jpeg|\.jpg|\.webp)/i.test(url)) {
        medias.push({ type: /\.mp4/i.test(url) ? 'video' : 'image', url })
      }
    }
  }

  if (!medias.length) throw new Error('No encontré archivos en ese enlace de TikTok')

  return {
    title: data.description || data.title || 'TikTok',
    author: data.author || data.username || '',
    cover: data.cover || '',
    medias: medias.slice(0, 10),
  }
}

async function downloadFromProviders(kind, link, pattern) {
  let lastError = null
  for (const template of providers(kind)) {
    try {
      const data = await fetchJson(template.replace('{url}', enc(link)), {}, 45000)
      const urls = collectUrls(data).filter((url) => pattern.test(url))
      if (urls.length) return urls
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('No pude obtener el contenido del enlace')
}

export async function instagram(input) {
  const link = extractUrl(input) || input
  const urls = await downloadFromProviders('instagram', link, /(\.mp4|\.jpg|\.jpeg|\.png|\.webp|video|image)/i)
  return urls.slice(0, 10).map((url) => ({
    type: /\.(mp4|mov)/i.test(url) ? 'video' : 'image',
    url,
  }))
}

export async function facebook(input) {
  const link = extractUrl(input) || input
  const urls = await downloadFromProviders('facebook', link, /\.mp4/i)
  return urls.slice(0, 5).map((url) => ({ type: 'video', url }))
}
