import { comandoIA } from '../lib/ia.js'

export default {
  name: 'mistral',
  commands: ['mistral'],
  category: 'ia',
  description: 'Pregunta a Mistral',
  async run(ctx) {
    return comandoIA('mistral', ctx)
  },
}
