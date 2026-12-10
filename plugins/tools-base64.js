// Plugin "b64": codifica o decodifica texto en base64.
//   .b64 codificar hola   -> aG9sYQ==
//   .b64 decodificar aG9sYQ==  -> hola
export default {
  name: 'b64',
  commands: ['b64', 'base64'],
  category: 'tools',
  description: 'Codifica o decodifica texto en base64',

  async run({ reply, args }) {
    const modo = (args?.[0] || '').toLowerCase()
    const texto = (args || []).slice(1).join(' ').trim()

    if (!['codificar', 'encode', 'decodificar', 'decode'].includes(modo) || !texto) {
      return reply(
        [
          '🔡 *BASE64*',
          '',
          'Uso: *.b64 codificar <texto>*',
          'Uso: *.b64 decodificar <base64>*',
        ].join('\n')
      )
    }

    if (modo === 'codificar' || modo === 'encode') {
      const salida = Buffer.from(texto, 'utf8').toString('base64')
      return reply(['🔡 *CODIFICADO*', '', `\`\`\`${salida}\`\`\``].join('\n'))
    }

    try {
      const salida = Buffer.from(texto, 'base64').toString('utf8')
      if (!salida) throw new Error('vacio')
      return reply(['🔡 *DECODIFICADO*', '', `\`\`\`${salida}\`\`\``].join('\n'))
    } catch {
      return reply('❌ Ese texto no es base64 valido.')
    }
  },
}
