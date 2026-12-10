// Plugin "infogrupo": datos del grupo actual.
export default {
  name: 'infogrupo',
  commands: ['infogrupo', 'grupinfo', 'datosgrupo'],
  category: 'info',
  description: 'Muestra los datos del grupo',
  groupOnly: true,

  async run({ sock, chat, reply }) {
    let meta
    try {
      meta = await sock.groupMetadata(chat)
    } catch {
      return reply('❌ No se pudo leer la informacion del grupo.')
    }

    const admins = (meta.participants || []).filter(
      (p) => p.admin === 'admin' || p.admin === 'superadmin'
    )

    return reply(
      [
        `👥 *${meta.subject}*`,
        '',
        `┃ 🆔 ID: \`${meta.id}\``,
        `┃ 🧑 Miembros: *${(meta.participants || []).length}*`,
        `┃ 👑 Admins: *${admins.length}*`,
        `┃ 📅 Creado: *${meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('es-ES') : 'no disponible'}*`,
        `┃ 📝 Descripcion: ${meta.desc || 'sin descripcion'}`,
      ].join('\n')
    )
  },
}
