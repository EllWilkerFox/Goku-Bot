// Plugin "prefijo": muestra el prefijo actual y como usarlo.
export default {
  name: 'prefijo',
  commands: ['prefijo', 'prefijos'],
  category: 'info',
  description: 'Muestra el prefijo y un ejemplo de uso',

  async run({ reply, config }) {
    const prefijo = config.prefixes[0]
    return reply(
      [
        '🔑 *PREFIJO*',
        '',
        `┃ Aceptados: *${config.prefixes.join(' ')}*`,
        '',
        `> Ejemplo: *${prefijo}menu*`,
        `> Ejemplo: *${prefijo}ping*`,
      ].join('\n')
    )
  },
}
