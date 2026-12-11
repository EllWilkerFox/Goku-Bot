export default {
  name: 'eval',
  commands: ['eval', 'ev'],
  category: 'owner',
  description: 'Ejecuta codigo JavaScript (solo el dueno)',
  ownerOnly: true,

  async run({ reply, args }) {
    const codigo = (args || []).join(' ').trim()

    if (!codigo) {
      return reply('🧪 Uso: *.eval <codigo>*\nEjemplo: *.eval 2 + 2*')
    }

    let salida
    try {
      const resultado = await eval(`(async () => { return (${codigo}) })()`)
      salida = typeof resultado === 'string' ? resultado : JSON.stringify(resultado, null, 2)
      if (salida === undefined) salida = 'undefined'
    } catch (e) {
      return reply(`❌ *ERROR*\n\n> ${e.message}`)
    }

    return reply(['🧪 *RESULTADO*', '', `┃ ${salida}`].join('\n'))
  },
}
