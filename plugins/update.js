// Plugin "Update": actualiza el bot desde el repositorio con git pull.
//   .update -> git pull en la carpeta del proyecto y reinicio si hubo cambios
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { reiniciar } from '../lib/reinicio.js'

const exec = promisify(execFile)
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const MAX_OUTPUT = 2500

export default {
  name: 'update',
  commands: ['update', 'actualizar'],
  category: 'owner',
  description: 'Actualiza el bot con git pull',
  ownerOnly: true,
  mainOnly: true,

  async run({ reply }) {
    await reply('Buscando actualizaciones...')

    let stdout = ''
    let stderr = ''
    try {
      const res = await exec('git', ['pull'], { cwd: ROOT, timeout: 60_000 })
      stdout = res.stdout
      stderr = res.stderr
    } catch (e) {
      const detail = (e.stderr || e.stdout || e.message || 'Error desconocido').trim()
      return reply(`*No se pudo actualizar.*\n\n\`\`\`${detail.slice(0, MAX_OUTPUT)}\`\`\``)
    }

    const out = [stdout, stderr].filter(Boolean).join('\n').trim()
    const upToDate = /already up[- ]to[- ]date|ya est[aá] actualizado/i.test(out)

    await reply(
      [
        upToDate
          ? '*Sin cambios.* Ya estas en la ultima version.'
          : '*Actualizado.* Reiniciando para aplicar los cambios... 🐉',
        '',
        `\`\`\`${(out || 'git pull no devolvio salida').slice(0, MAX_OUTPUT)}\`\`\``,
      ].join('\n'),
    )

    // Sin cambios no hace falta reiniciar
    if (!upToDate) reiniciar('Actualizacion aplicada', { espera: 1500 })
  },
}
