import { comandoIA } from '../lib/ia.js'

export default {
  name: 'simi',
  commands: ['simi', 'simsimi'],
  category: 'ia',
  description: 'Habla con Simi, simpatica y respetuosa',
  async run(ctx) {
    return comandoIA('simi', ctx)
  },
}
