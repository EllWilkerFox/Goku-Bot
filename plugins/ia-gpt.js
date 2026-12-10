import { comandoIA } from '../lib/ia.js'

export default {
  name: 'gpt',
  commands: ['gpt', 'chatgpt'],
  category: 'ia',
  description: 'Pregunta a GPT',
  async run(ctx) {
    return comandoIA('gpt', ctx)
  },
}
