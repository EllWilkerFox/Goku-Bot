import { comandoIA } from '../lib/ia.js'

export default {
  name: 'llama',
  commands: ['llama'],
  category: 'ia',
  description: 'Pregunta a Llama',
  async run(ctx) {
    return comandoIA('llama', ctx)
  },
}
