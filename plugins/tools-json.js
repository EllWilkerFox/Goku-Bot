// Plugin "json": valida y formatea JSON.
//   .json {"a":1,"b":[2,3]}
export default {
  name: 'json',
  commands: ['json', 'formatjson'],
  category: 'tools',
  description: 'Valida y formatea un JSON',

  async run({ reply, args }) {
    const texto = (args || []).join(' ').trim()
    if (!texto) {
      return reply('🧾 Uso: *.json {"a":1,"b":[2,3]}*')
    }

    let dato
    try {
      dato = JSON.parse(texto)
    } catch (e) {
      return reply(['❌ *JSON INVALIDO*', '', `\`\`\`${e.message}\`\`\``].join('\n'))
    }

    const salida = JSON.stringify(dato, null, 2)
    if (salida.length > 3000) {
      return reply(`✅ El JSON es valido, pero es muy largo para mostrarlo (${salida.length} caracteres).`)
    }

    return reply(['✅ *JSON VALIDO*', '', `\`\`\`${salida}\`\`\``].join('\n'))
  },
}
