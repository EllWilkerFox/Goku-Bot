import { responderGoku, mensajeCreador } from '../lib/goku-ia.js'

export default {
  name: 'goku',
  commands: ['goku', 'gokuia'],
  category: 'ia',
  description: 'Habla con Goku IA, el saiyajin del bot',
  async run({ reply, text, config, sock }) {
    const limpio = (text || '').trim()
    if (/\bwilker\b/i.test(limpio)) return reply(mensajeCreador(config))
    return responderGoku({ texto: limpio, config, reply, sock })
  },
}
