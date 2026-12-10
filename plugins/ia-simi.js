import { comandoIA } from '../lib/ia.js'

export default {
  name: 'simi',
  commands: ['simi', 'simsimi'],
  category: 'ia',
  description: 'Habla con Simi (chatbot tipo SimSimi)',
  async run(ctx) {
    return comandoIA('simi', ctx)
  },
}
