const OVH = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions'
const POLLI = 'https://text.pollinations.ai/openai/chat/completions'
const BLOCK = 'https://blockrun.ai/api/v1/chat/completions'

const SISTEMA = 'Eres un asistente util. Responde en espanol, claro y sin rodeos.'

const CADENAS = {
  gpt: [
    { url: OVH, modelo: 'gpt-oss-20b', etiqueta: 'GPT-OSS 20B' },
    { url: OVH, modelo: 'gpt-oss-120b', etiqueta: 'GPT-OSS 120B' },
    { url: POLLI, modelo: 'openai-fast', etiqueta: 'GPT (Pollinations)' },
    { url: BLOCK, modelo: 'nvidia/nemotron-3.5-lightning', etiqueta: 'Nemotron' },
  ],
  llama: [
    { url: OVH, modelo: 'Meta-Llama-3_3-70B-Instruct', etiqueta: 'Llama 3.3 70B' },
    { url: OVH, modelo: 'nemotron3-nano-30b', etiqueta: 'Nemotron Nano 30B' },
    { url: BLOCK, modelo: 'nvidia/nemotron-3.5-lightning', etiqueta: 'Nemotron' },
    { url: POLLI, modelo: 'openai-fast', etiqueta: 'GPT (Pollinations)' },
  ],
  mistral: [
    { url: OVH, modelo: 'Mistral-Small-3.2-24B-Instruct-2506', etiqueta: 'Mistral Small 24B' },
    { url: OVH, modelo: 'Qwen3.8-27B', etiqueta: 'Qwen 3.8 27B' },
    { url: POLLI, modelo: 'openai-fast', etiqueta: 'GPT (Pollinations)' },
  ],
  deepseek: [
    { url: OVH, modelo: 'DeepSeek-V4.1-Flash-1017', etiqueta: 'DeepSeek V4.1 Flash' },
    { url: OVH, modelo: 'Qwen3.6-27B', etiqueta: 'Qwen 3.6 27B' },
    { url: POLLI, modelo: 'openai-fast', etiqueta: 'GPT (Pollinations)' },
  ],
  qwen: [
    { url: OVH, modelo: 'Qwen3.5-397B-A17B', etiqueta: 'Qwen 3.5 397B' },
    { url: OVH, modelo: 'Qwen3.6-35b-a3b', etiqueta: 'Qwen 3.6 35B' },
    { url: POLLI, modelo: 'openai-fast', etiqueta: 'GPT (Pollinations)' },
  ],
  simi: [
    { url: OVH, modelo: 'gpt-oss-20b', etiqueta: 'Simi (GPT-OSS 20B)' },
    { url: OVH, modelo: 'Qwen3.8-27B', etiqueta: 'Simi (Qwen 3.8 27B)' },
    { url: POLLI, modelo: 'openai-fast', etiqueta: 'Simi (GPT)' },
  ],
}

const RESPALDO = [
  { url: OVH, modelo: 'gpt-oss-20b' },
  { url: OVH, modelo: 'Qwen3.8-27B' },
  { url: OVH, modelo: 'DeepSeek-V4.1-Flash-1017' },
  { url: BLOCK, modelo: 'nvidia/nemotron-3.5-lightning' },
  { url: POLLI, modelo: 'openai-fast' },
]

export const NOMBRES = {
  simi: 'Simi',
  gpt: 'GPT',
  llama: 'Llama',
  mistral: 'Mistral',
  deepseek: 'DeepSeek',
  qwen: 'Qwen',
}

const SIMI_CHAR = 'Eres Simi, un chatbot bromista parecido a SimSimi. Responde corto (maximo 2 frases), con humor y en espanol.'

async function chatMensajes(url, modelo, mensajes, maxTokens = 800) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelo, messages: mensajes, max_tokens: maxTokens }),
    signal: AbortSignal.timeout(45000),
  })
  if (!res.ok) return ''
  const data = await res.json().catch(() => null)
  return (data?.choices?.[0]?.message?.content || '').trim()
}

export async function completar(mensajes, maxTokens = 800) {
  for (const p of RESPALDO) {
    try {
      const r = await chatMensajes(p.url, p.modelo, mensajes, maxTokens)
      if (r) return r
    } catch {}
  }
  return ''
}

export async function simsimi(texto, lc = 'es') {
  try {
    const res = await fetch('https://api.simsimi.vn/v1/simtalk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ text: texto, lc, key: '' }),
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) return ''
    const data = await res.json().catch(() => null)
    return (data?.message || data?.atext || '').trim()
  } catch {
    return ''
  }
}

export async function preguntarIA(ia, texto) {
  const sistema = ia === 'simi' ? SIMI_CHAR : SISTEMA
  for (const p of CADENAS[ia]) {
    try {
      const r = await chatMensajes(p.url, p.modelo, [
        { role: 'system', content: sistema },
        { role: 'user', content: texto },
      ])
      if (r) return { texto: r, modelo: p.etiqueta }
    } catch {}
  }
  return null
}

export async function comandoIA(ia, { reply, text, prefix }) {
  const pregunta = (text || '').trim()
  if (!pregunta) {
    return reply(`🤖 Uso: *${prefix}${ia} <pregunta>*\nEjemplo: *${prefix}${ia} que es la fotosintesis*`)
  }

  if (ia === 'simi') {
    const suya = await simsimi(pregunta)
    if (suya) return reply(`🐤 *Simi*\n\n${suya}`)
  }

  const r = await preguntarIA(ia, pregunta)
  if (!r) {
    return reply('❌ La IA no respondio ahora. Intenta de nuevo en un minuto.')
  }

  const corte = r.texto.length > 1500 ? `${r.texto.slice(0, 1500)}...` : r.texto
  return reply(`🤖 *${r.modelo}*\n\n${corte}`)
}
