import { comandoIA } from '../lib/ia.js'

export default {
  name: 'deepseek',
  commands: ['deepseek'],
  category: 'ia',
  description: 'Pregunta a DeepSeek',
  async run(ctx) {
    return comandoIA('deepseek', ctx)
  },
}
