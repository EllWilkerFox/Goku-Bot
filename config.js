// -------------------------------------------------------------
//  config.js - todo lo configurable del bot vive aqui
// -------------------------------------------------------------
export default {
  // -- Identidad ----------------------------------------------
  botName: '🐉 Goku Bot 🐉',

  // Prefijos aceptados (el primero que coincida con el inicio del mensaje)
  prefixes: ['.', '!', '#', '/'],

  // Duenos: numero con codigo de pais, sin "+" ni espacios.
  // Si WhatsApp te identifica con LID, puedes poner tambien ese numero.
  owners: [
    '584125877491',
    '59163069329',
    '15414033148',
  ],

  // Si es true, el bot tambien responde a mensajes enviados desde su propia cuenta
  respondToSelf: false,

  // -- Menu ---------------------------------------------------
  menu: {
    // Link (URL) o ruta local del medio del menu (ej. './media/menu.mp4').
    // Se usa uno al azar. Acepta imagen o video: manda la extension.
    //   imagen -> .jpg .jpeg .png .webp .gif
    //   video  -> .mp4 .mov .webm .mkv .3gp
    // Dejalo vacio [] para enviar el menu solo en texto.
    media: ['https://files.catbox.moe/0t63c5.jpg'],
    footer: '(c) 🐉 Goku Bot 🐉',
  },

  // -- Bot principal ------------------------------------------
  // Siempre inicia con codigo de vinculacion (pairing code).
  // Si no hay sesion guardada, al encender te pregunta el numero en la consola.
  mainBot: {
    sessionDir: 'sessions/main',
  },

  // -- Subbots ------------------------------------------------
  subbots: {
    enabled: true,
    sessionsDir: 'sessions/subbots',
    max: 20,                              // maximo de subbots simultaneos
    pairingTimeoutMs: 120_000,            // tiempo para ingresar el codigo antes de cancelar
    allowSubbotsToCreateSubbots: false,   // false = .code solo funciona en el bot principal
    restoreOnStart: true,                 // reconectar subbots guardados al arrancar
    restoreDelayMs: 1500,                 // pausa entre cada subbot restaurado
  },

  // -- Reconexion ---------------------------------------------
  reconnect: {
    baseDelayMs: 2000,    // 2s, 4s, 8s... (backoff exponencial)
    maxDelayMs: 30_000,
    maxAttempts: { main: 0, subbot: 12 },   // 0 = infinitos
  },

  // -- Descargas ----------------------------------------------
  descargas: {
    maxPorUsuario: 10,    // descargas por persona en la ventana de abajo
    ventanaMinutos: 10,   // cada cuanto se reinicia ese contador
    maxSimultaneas: 2,    // descargas a la vez en todo el bot
    cacheMinutos: 30,     // cuanto dura un archivo ya bajado en data/cache
  },

  // -- Respaldos ----------------------------------------------
  respaldos: {
    cadaHoras: 6,         // copia automatica de base y sesion
    maximo: 5,            // copias que se conservan en ./backups
  },

  // -- Alertas al dueno ---------------------------------------
  alertas: {
    espacioLibreMB: 500,  // avisa si queda menos disco que esto
    erroresMaximos: 10,   // avisa si hay tantos errores entre revisiones
    cadaMinutos: 5,
  },

  // -- Varios -------------------------------------------------
  browser: 'Chrome',          // nombre del navegador que ve WhatsApp en "Dispositivos vinculados"
  hotReloadPlugins: true,     // recarga plugins al guardar el archivo

  messages: {
    error: 'Ocurrio un error ejecutando el comando.',
    ownerOnly: 'Solo el dueno puede usar este comando.',
    groupOnly: 'Este comando solo funciona en grupos.',
    privateOnly: 'Este comando solo funciona en chat privado.',
    mainOnly: 'Este comando solo esta disponible en el bot principal.',
  },
}