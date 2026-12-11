import { createHash } from 'node:crypto'

const ALGOS = ['md5', 'sha1', 'sha256', 'sha512']

export default {
  name: 'hash',
  commands: ['hash', 'encriptar'],
  category: 'tools',
  description: 'Calcula md5, sha1, sha256 o sha512 de un texto',

  async run({ reply, args }) {
    const primero = (args?.[0] || '').toLowerCase()
    const algo = ALGOS.includes(primero) ? primero : 'sha256'
    const texto = (ALGOS.includes(primero) ? args.slice(1) : args || []).join(' ').trim()

    if (!texto) {
      return reply(
        [
          '🧬 *HASH DE TEXTO*',
          '',
          'Uso: *.hash <texto>*  → sha256',
          'Uso: *.hash <md5|sha1|sha256|sha512> <texto>*',
          'Ejemplo: *.hash md5 goku',
        ].join('\n')
      )
    }

    const salida = createHash(algo).update(texto).digest('hex')

    return reply(
      [
        '🧬 *HASH DE TEXTO*',
        '',
        `┃ Algoritmo: *${algo}*`,
        `┃ Texto: ${texto.slice(0, 80)}`,
        `┃ Hash:`,
        `\`${salida}\``,
      ].join('\n')
    )
  },
}
