// Plugin "contar": cuenta letras, palabras y lineas de un texto.
//   .contar Hola mundo
export default {
  name: 'contar',
  commands: ['contar', 'count'],
  category: 'tools',
  description: 'Cuenta letras, palabras y lineas',

  async run({ reply, text }) {
    const cuerpo = (text || '').trim()
    if (!cuerpo) return reply('🔢 Uso: *.contar <texto>*')

    const lineas = cuerpo.split('\n').length
    const palabras = cuerpo.split(/\s+/).filter(Boolean).length
    const sinEspacios = cuerpo.replace(/\s/g, '').length

    return reply(
      [
        '🔢 *CONTEO*',
        '',
        `┃ Caracteres: *${cuerpo.length}*`,
        `┃ Sin espacios: *${sinEspacios}*`,
        `┃ Palabras: *${palabras}*`,
        `┃ Lineas: *${lineas}*`,
      ].join('\n')
    )
  },
}
