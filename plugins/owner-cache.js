// Plugin "Cache": borra las descargas guardadas (musica de las llamadas, audios, videos).
// Sirve para dejar disco libre y hacer una llamada atras de otra.
import { vaciarCache, tamanoCache } from '../lib/cache-media.js'
import { limpiarTemporales } from '../lib/yosoyyo.js'

const MB = 1024 * 1024

export default {
  name: 'cache',
  commands: ['clearcache', 'borrarcache', 'limpiarcache'],
  category: 'owner',
  description: 'Borra todas las descargas guardadas en cache',
  ownerOnly: true,
  mainOnly: true,

  async run({ reply }) {
    const antes = await tamanoCache()
    const { archivos, bytes, enUso } = await vaciarCache()

    // Los restos de descargas que quedaron en data/tmp (mas de 5 minutos)
    await limpiarTemporales(5 * 60_000)

    return reply(
      [
        '🧹 *CACHE BORRADO*',
        '',
        `📁 Archivos borrados: *${archivos}*`,
        `💾 Espacio libre: *${(bytes / MB).toFixed(1)} MB*`,
        `📦 Cache antes: *${(antes / MB).toFixed(1)} MB*`,
        enUso
          ? `⚠️ ${enUso} archivo(s) en uso por una llamada: se borran al colgar.`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  },
}
