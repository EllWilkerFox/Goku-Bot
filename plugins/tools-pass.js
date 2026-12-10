// Plugin "pass": genera una contrasena aleatoria.
//   .pass      -> 16 caracteres
//   .pass 24   -> 24 caracteres
import crypto from 'node:crypto'

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*?'

export default {
  name: 'pass',
  commands: ['pass', 'password', 'clave'],
  category: 'tools',
  description: 'Genera una contrasena segura',

  async run({ reply, args }) {
    const largo = Math.min(Math.max(parseInt(args?.[0], 10) || 16, 6), 64)
    const bytes = crypto.randomBytes(largo)
    let pass = ''
    for (let i = 0; i < largo; i++) pass += CHARS[bytes[i] % CHARS.length]

    return reply(
      [
        '🔐 *CONTRASENA GENERADA*',
        '',
        `\`\`\`${pass}\`\`\``,
        '',
        `┃ Largo: *${largo}*`,
        '> No la compartas con nadie.',
      ].join('\n')
    )
  },
}
