// lib/redes.js - respaldos para Instagram y Facebook.
// Se usan solo si la API principal falla: se leen las paginas publicas de
// embed y se sacan los enlaces de video que traen.
const TIMEOUT_MS = 25_000

const headers = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'accept-language': 'es-ES,es;q=0.9,en;q=0.8',
}

const desescapar = (texto) =>
  String(texto ?? '')
    .replace(/\\u0026/g, '&')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')

/** Junta los enlaces que aparecen con una clave JSON (video_url, display_url...). */
function enlacesDe(html, clave) {
  const salida = []
  const patron = new RegExp(`"${clave}"\\s*:\\s*"([^"]+)"`, 'g')
  let m
  while ((m = patron.exec(html))) {
    const url = desescapar(m[1])
    if (/^https?:\/\//i.test(url) && !salida.includes(url)) salida.push(url)
  }
  return salida
}

/** Cualquier enlace de publicacion/reel -> codigo corto */
function codigoInstagram(url) {
  const m = String(url).match(/instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i)
  return m?.[1] ?? ''
}

/** Respaldo de Instagram: lee la pagina de embed y saca fotos y videos. */
export async function instagramRespaldo(url) {
  const codigo = codigoInstagram(url)
  if (!codigo) return null

  try {
    const res = await fetch(`https://www.instagram.com/p/${codigo}/embed/captioned/`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) return null
    const html = await res.text()

    const videos = enlacesDe(html, 'video_url')
    const fotos = enlacesDe(html, 'display_url')
    const items = [
      ...videos.map((url) => ({ tipo: 'video', url })),
      ...fotos.filter((f) => !videos.includes(f)).map((url) => ({ tipo: 'imagen', url })),
    ]
    if (!items.length) return null

    const username = html.match(/"username"\s*:\s*"([^"]+)"/)?.[1] ?? ''
    return { items: items.slice(0, 4), username: desescapar(username), title: 'Instagram' }
  } catch {
    return null
  }
}

/** Respaldo de Facebook: lee el reproductor publico y saca hd_src y sd_src. */
export async function facebookRespaldo(url) {
  try {
    const destino = `https://www.facebook.com/plugins/video.php?show_text=0&href=${encodeURIComponent(url)}`
    const res = await fetch(destino, {
      headers: { ...headers, referer: 'https://www.facebook.com/' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) return null
    const html = await res.text()

    const enlaces = [...enlacesDe(html, 'hd_src'), ...enlacesDe(html, 'sd_src')]
    if (!enlaces.length) return null
    return { enlaces: [...new Set(enlaces)].slice(0, 3), title: 'Facebook' }
  } catch {
    return null
  }
}
