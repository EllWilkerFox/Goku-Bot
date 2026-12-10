import { comandoIA } from '../lib/ia.js'

export default {
  name: 'qwen',
  commands: ['qwen'],
  category: 'ia',
  description: 'Pregunta a Qwen',
  async run(ctx) {
    return comandoIA('qwen', ctx)
  },
}
