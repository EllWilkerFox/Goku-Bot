// Plugin "Borrar cache": borra las descargas del bot (la musica de .playcall
// queda en data/cache) y apaga el motor de llamadas para recuperar su RAM.
import fsp from 'node:fs/promises'
import path from 'node:path'
import { CARPETA_CACHE } from '../lib/cache-media.js'
import { limpiarTemporales } from '../lib/yosoyyo.js'
import { liberarMotor } from '../lib/motor-llamadas.js'

const MB = 1024 * 1024

/** Borra los archivos y las fichas .json del cache. */
async function vaciarCache() {
  let archivos = 0
  let bytes = 0
  try {
    for (const nombre of await fsp.readdir(CARPETA_CACHE)) {
      if (nombre.endsWith('.json')) continue
      const ruta = path.join(CARPETA_CACHE, nombre)
      const info = await fsp.stat(ruta).catch(() => null)
      if (!info?.isFile()) continue
      await fsp.rm(ruta, { force: true })
      await fsp.rm(`${ruta}.json`, { force: true })
      archivos++
      bytes += info.size
    }
  } catch {
    // sin carpeta de cache no hay nada que borrar
  }
  return { archivos, bytes }
}

export default {
  name: 'borrarcache',
  commands: ['borrarcache', 'clearcache', 'limpiarcache'],
  category: 'owner',
  description: 'Borra la musica descargada y libera la RAM de .playcall',
  ownerOnly: true,
  mainOnly: true,

  async run({ reply }) {
    const aviso = await reply('🧹 Borrando cache y liberando RAM...')

    const { archivos, bytes } = await vaciarCache()
    // Restos de descargas que quedaron en data/tmp (mas de 5 minutos)
    await limpiarTemporales(5 * 60_000)
    const ram = await liberarMotor()

    await reply(
      [
        '🧹 *CACHE BORRADO*',
        '',
        `📁 Archivos borrados: *${archivos}*`,
        `💾 Disco libre: *${(bytes / MB).toFixed(1)} MB*`,
        ram
          ? `🧠 RAM del motor de llamadas: *${ram.antes} MB -> ${ram.despues} MB*`
          : '🧠 Motor de llamadas: no estaba encendido',
      ].join('\n'),
    )

    // El aviso de "borrando" se deja tal cual: el resultado va en otro mensaje
    void aviso
  },
}
