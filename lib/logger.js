// lib/logger.js - Muestra mensajes y errores en la consola dentro de cajas.
// No depende de baileys: recibe datos simples y los dibuja.

const WIDTH = 52
const TOP = `┌${'─'.repeat(WIDTH + 2)}┐`
const MID = `├${'─'.repeat(WIDTH + 2)}┤`
const BOTTOM = `└${'─'.repeat(WIDTH + 2)}┘`

const segmenter = typeof Intl?.Segmenter === 'function'
  ? new Intl.Segmenter('es', { granularity: 'grapheme' })
  : null

const graphemes = (s) =>
  segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s)

// Marcas que no ocupan columna (tildes combinadas, selectores, ZWJ)
const ZERO = /^[\u0300-\u036F\u200B-\u200F\u2060-\u2064\uFE00-\uFE0F\uFEFF]$/
// Rangos de ancho doble (CJK, coreano, formas)
const WIDE = /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA000-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]/

function charWidth(ch) {
  if (ZERO.test(ch) || ch === '\u200D') return 0
  const cp = ch.codePointAt(0)
  if (cp >= 0x1F000) return 2 // emoji fuera del BMP
  return WIDE.test(ch) ? 2 : 1
}

/** Ancho visible de un texto en la terminal */
function width(text) {
  let w = 0
  for (const g of graphemes(String(text ?? ''))) {
    let gw = 0
    for (const ch of g) gw = Math.max(gw, charWidth(ch))
    w += gw
  }
  return w
}

const pad = (text, size = WIDTH) => {
  const t = String(text ?? '')
  const lack = size - width(t)
  return lack > 0 ? t + ' '.repeat(lack) : t
}

/** Corta un texto al ancho visible indicado */
function cut(text, size) {
  let out = ''
  let w = 0
  for (const g of graphemes(text)) {
    let gw = 0
    for (const ch of g) gw = Math.max(gw, charWidth(ch))
    if (w + gw > size) break
    out += g
    w += gw
  }
  return out
}

/** Ajusta un texto al ancho del recuadro respetando palabras y saltos de linea */
function wrap(text, size) {
  const lines = []
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    if (!raw) {
      lines.push('')
      continue
    }
    let line = ''
    for (const word of raw.split(' ')) {
      const candidate = line ? `${line} ${word}` : word
      if (width(candidate) <= size) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      let rest = word
      while (width(rest) > size) {
        const part = cut(rest, size)
        lines.push(part)
        rest = rest.slice(part.length)
      }
      line = rest
    }
    lines.push(line)
  }
  return lines
}

/** Fila con algo a la izquierda y algo a la derecha */
function row(left, right) {
  const gap = Math.max(1, WIDTH - width(left) - width(right))
  return `${left}${' '.repeat(gap)}${right}`
}

const clock = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/** Dibuja una caja; un null dentro de `lines` pinta un separador */
function render(lines) {
  const out = [TOP]
  for (const l of lines) out.push(l === null ? MID : `│ ${pad(l)} │`)
  out.push(BOTTOM)
  console.log(out.join('\n'))
}

const fit = (rows) => rows.flatMap((r) => wrap(r, WIDTH))

/** Log de un mensaje entrante */
export function logMessage({ id = 'bot', pushName, number, type, chat, text } = {}) {
  const body = String(text ?? '').trim().slice(0, 1200)
  render([
    row('🤖  NUEVO MENSAJE', clock()),
    null,
    ...fit([
      `🧩 Bot:    ${id}`,
      `👤 Nombre: ${pushName || 'usuario'}`,
      `📱 Número: ${number ? `+${number}` : 'no visible'}`,
      `💬 Tipo:   ${type || 'desconocido'}`,
      `👥 Chat:   ${chat || 'Privado'}`,
    ]),
    null,
    '📩 Mensaje:',
    ...wrap(body || '(sin texto)', WIDTH),
  ])
}

/** Log de un error */
export function logError({ id = 'bot', where = 'bot', error } = {}) {
  const e = error instanceof Error ? error : new Error(String(error ?? 'Error desconocido'))
  const detail = String(e.message || 'sin detalle').replace(/\s+/g, ' ').trim()
  const stack = String(e.stack ?? '')
    .split('\n')
    .filter((l) => l.trim().startsWith('at '))
    .filter((l) => !l.includes('node:internal'))
    .slice(0, 4)
    // ruta larga del proyecto -> camino relativo para que quepa en el recuadro
    .map((l) => cut(l.trim().replace(/file:\/\/[^\s)]*\/(?=[^/)\s]+:\d)/, ''), WIDTH))

  render([
    row('❌  ERROR', clock()),
    null,
    ...fit([
      `🧩 Bot:     ${id}`,
      `📍 Donde:   ${where}`,
      `🗂️  Tipo:    ${e.name || 'Error'}`,
      `📩 Detalle: ${detail}`,
    ]),
    ...(stack.length ? [null, ...stack] : []),
  ])
}
