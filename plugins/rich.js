// Plugin "rich": catalogo de TODOS los tipos de mensaje de WhatsApp.
//   .rich        -> lista de estilos disponibles
//   .rich <n>    -> envia el estilo n (ej: .rich 10)
import crypto from 'node:crypto'
import * as WA from '@whiskeysockets/baileys'
import { countSubbots } from '../lib/subbots.js'
import { formatUptime } from '../lib/utils.js'
import { getImage, getVideo, getAudio, getPdf } from '../lib/media.js'

const TICK = '```'

const json = (o) => JSON.stringify(o)

/** Clase del fork (Button, Carousel, AIRich...); si no existe, error claro. */
function need(name) {
  const C = WA[name]
  if (!C) throw new Error(`Tu version de Baileys no trae "${name}". Actualiza el paquete.`)
  return C
}

/** Variables que usan todos los estilos. */
function vars(ctx) {
  return {
    bot: ctx.config.botName,
    user: ctx.pushName,
    prefix: ctx.prefix,
    subbots: countSubbots(),
    uptime: formatUptime(process.uptime()),
  }
}

/** Envia contenido crudo (proto) citando el mensaje y esperando el upload. */
async function relay(ctx, content) {
  const generate = WA.generateWAMessageFromContent
  if (typeof generate !== 'function') throw new Error('Tu version de Baileys no exporta generateWAMessageFromContent')
  const msg = generate(ctx.chat, content, {
    userJid: WA.jidNormalizedUser?.(ctx.sock.user?.id ?? ctx.chat) ?? ctx.chat,
    quoted: ctx.m,
    upload: ctx.sock.waUploadToServer,
  })
  await ctx.sock.relayMessage(ctx.chat, msg.message, { messageId: msg.key.id })
  return msg
}

/** Envia un mensaje con medios; si WhatsApp rechaza la subida, reintenta una vez. */
async function sendMedia(ctx, content) {
  try {
    return await ctx.reply(content)
  } catch (e) {
    if (!/upload failed|Media upload failed/i.test(e?.message ?? '')) throw e
    await ctx.sock.refreshMediaConn?.(true)
    await new Promise((r) => setTimeout(r, 1500))
    return ctx.reply(content)
  }
}

/**
 * Mensaje interactivo en el formato que entiende este fork:
 * `title` es el texto del cuerpo, `header` el titulo, `footer` el pie y
 * `buttons` la lista de botones (quick_reply, single_select, cta_*).
 */
function interactive(ctx, { header, title, buttons }) {
  return ctx.reply({
    interactiveMessage: {
      title,
      header,
      footer: ctx.config.menu.footer,
      buttons,
    },
  })
}

const STYLES = [
  // ---------------------------------------------------------------- basicos
  {
    id: 1,
    group: 'Basicos',
    name: 'Texto con formato',
    desc: 'Negrita, cursiva, tachado, monoespaciado y cita.',
    async run(ctx) {
      const v = vars(ctx)
      await ctx.reply([
        `*${v.bot}* — texto con formato`,
        '',
        `Hola *${v.user}*, esto es _cursiva_, esto ~tachado~ y esto ${TICK}monoespaciado${TICK}.`,
        '> Una cita dentro del mensaje',
        '',
        `Prefijo *${v.prefix}* · Subbots *${v.subbots}* · Activo *${v.uptime}*`,
      ].join('\n'))
    },
  },
  {
    id: 2,
    group: 'Basicos',
    name: 'Texto con caja unicode',
    desc: 'Bordes y numeros unicode para menus.',
    async run(ctx) {
      const v = vars(ctx)
      await ctx.reply([
        '╭━━━━━━━━━━━━━━━━━━━━╮',
        `┃ 🤖 *${v.bot}*`,
        `┃ 👤 ${v.user}`,
        `┃ 🔑 Prefijo: *${v.prefix}*`,
        `┃ ⏱️ Activo: *${v.uptime}*`,
        '╰━━━━━━━━━━━━━━━━━━━━╯',
        '',
        '1️⃣ uno   2️⃣ dos   3️⃣ tres',
      ].join('\n'))
    },
  },
  {
    id: 3,
    group: 'Basicos',
    name: 'Imagen',
    desc: 'Foto con caption.',
    async run(ctx) {
      const v = vars(ctx)
      const img = await getImage(1)
      await sendMedia(ctx, {
        image: img.buffer,
        mimetype: img.mimetype,
        caption: `🖼️ Imagen enviada por *${v.bot}* a pedido de *${v.user}*.`,
      })
    },
  },
  {
    id: 4,
    group: 'Basicos',
    name: 'Video',
    desc: 'Video con caption y mimetype.',
    async run(ctx) {
      const v = vars(ctx)
      const video = await getVideo()
      await sendMedia(ctx, {
        video: video.buffer,
        mimetype: video.mimetype,
        caption: `🎬 Video de *${v.bot}* · pedido por *${v.user}*`,
      })
    },
  },
  {
    id: 5,
    group: 'Basicos',
    name: 'Documento',
    desc: 'PDF con nombre de archivo.',
    async run(ctx) {
      const v = vars(ctx)
      const pdf = await getPdf()
      await sendMedia(ctx, {
        document: pdf.buffer,
        mimetype: pdf.mimetype,
        fileName: `${v.bot}-demo.pdf`,
        caption: `📄 Documento de ejemplo de *${v.bot}*`,
      })
    },
  },
  {
    id: 6,
    group: 'Basicos',
    name: 'Audio',
    desc: 'Audio normal (no nota de voz).',
    async run(ctx) {
      const v = vars(ctx)
      const audio = await getAudio()
      await sendMedia(ctx, { audio: audio.buffer, mimetype: audio.mimetype, ptt: false })
      await ctx.reply(`🔊 Audio de ejemplo de *${v.bot}*`)
    },
  },
  {
    id: 7,
    group: 'Basicos',
    name: 'Ubicacion',
    desc: 'Pin con nombre y direccion.',
    async run(ctx) {
      const v = vars(ctx)
      await ctx.reply({
        location: { degreesLatitude: -12.0464, degreesLongitude: -77.0428, name: `📍 ${v.bot}`, address: 'Plaza de Armas, Lima, Peru' },
      })
    },
  },
  {
    id: 8,
    group: 'Basicos',
    name: 'Contacto',
    desc: 'Tarjeta vCard.',
    async run(ctx) {
      const v = vars(ctx)
      const vcard = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${v.bot}`,
        `ORG:${v.bot};`,
        'TEL;type=CELL:+573000000000',
        'END:VCARD',
      ].join('\n')
      await ctx.reply({ contacts: { displayName: v.bot, contacts: [{ vcard }] } })
    },
  },
  {
    id: 9,
    group: 'Basicos',
    name: 'Encuesta',
    desc: 'Poll de una sola opcion.',
    async run(ctx) {
      const v = vars(ctx)
      await ctx.reply({
        poll: { name: `¿Que estilo prefiere ${v.user}?`, values: ['Botones', 'Lista', 'Carrusel', 'Tabla'], selectableCount: 1 },
      })
    },
  },

  // ------------------------------------------------------------ interactivos
  {
    id: 10,
    group: 'Interactivos',
    name: 'Botones quick_reply',
    desc: 'Tres botones que ejecutan comandos.',
    async run(ctx) {
      const v = vars(ctx)
      await interactive(ctx, {
        header: 'Botones quick_reply',
        title: `Elige una opcion, *${v.user}*:`,
        buttons: [
          { name: 'quick_reply', buttonParamsJson: json({ display_text: '📋 Menu', id: `${v.prefix}menu` }) },
          { name: 'quick_reply', buttonParamsJson: json({ display_text: '🏓 Ping', id: `${v.prefix}ping` }) },
          { name: 'quick_reply', buttonParamsJson: json({ display_text: '🤖 Bots', id: `${v.prefix}bots` }) },
        ],
      })
    },
  },
  {
    id: 11,
    group: 'Interactivos',
    name: 'Lista single_select',
    desc: 'Desplegable con secciones y filas.',
    async run(ctx) {
      const v = vars(ctx)
      await interactive(ctx, {
        header: 'Lista de comandos',
        title: `📋 Abre el menu, *${v.user}*.`,
        buttons: [
          {
            name: 'single_select',
            buttonParamsJson: json({
              title: '📂 Abrir menu',
              sections: [
                {
                  title: '🎮 General',
                  rows: [
                    { title: 'menu', description: 'Todos los comandos', id: `${v.prefix}menu` },
                    { title: 'ping', description: 'Latencia del bot', id: `${v.prefix}ping` },
                  ],
                },
                {
                  title: '🛠️ Sistema',
                  rows: [
                    { title: 'bots', description: 'Subbots activos', id: `${v.prefix}bots` },
                    { title: 'rich', description: 'Este catalogo', id: `${v.prefix}rich` },
                  ],
                },
              ],
            }),
          },
        ],
      })
    },
  },
  {
    id: 12,
    group: 'Interactivos',
    name: 'Boton copiar (cta_copy)',
    desc: 'Copia un texto al portapapeles.',
    async run(ctx) {
      const v = vars(ctx)
      await interactive(ctx, {
        header: 'Boton copiar (cta_copy)',
        title: `📋 Toca para copiar el comando de *${v.bot}*.`,
        buttons: [
          { name: 'cta_copy', buttonParamsJson: json({ display_text: '📋 Copiar comando', copy_code: `${v.prefix}rich 12` }) },
          { name: 'cta_copy', buttonParamsJson: json({ display_text: '📋 Copiar repo', copy_code: 'https://github.com/EllWilkerFox/Goku-Bot' }) },
        ],
      })
    },
  },
  {
    id: 13,
    group: 'Interactivos',
    name: 'Boton llamar (cta_call)',
    desc: 'Inicia una llamada al numero indicado.',
    async run(ctx) {
      const v = vars(ctx)
      const phone = String(ctx.config.owners[0] ?? '573000000000')
      await interactive(ctx, {
        header: 'Boton llamar (cta_call)',
        title: `📞 Toca el boton para llamar al dueno de *${v.bot}*.`,
        buttons: [{ name: 'cta_call', buttonParamsJson: json({ display_text: '📞 Llamar', phone_number: `+${phone}` }) }],
      })
    },
  },
  {
    id: 14,
    group: 'Interactivos',
    name: 'Boton URL (cta_url)',
    desc: 'Abre un enlace en el navegador.',
    async run(ctx) {
      const v = vars(ctx)
      await interactive(ctx, {
        header: 'Boton URL (cta_url)',
        title: `🔗 Enlaces de *${v.bot}*, enviados a *${v.user}*.`,
        buttons: [
          { name: 'cta_url', buttonParamsJson: json({ display_text: '🌐 GitHub', url: 'https://github.com/EllWilkerFox/Goku-Bot' }) },
          { name: 'cta_url', buttonParamsJson: json({ display_text: '📱 WhatsApp', url: 'https://whatsapp.com' }) },
        ],
      })
    },
  },

  // --------------------------------------------------------------- especiales
  {
    id: 15,
    group: 'Especiales',
    name: 'Tarjeta de producto',
    desc: 'Foto, precio y botones de compra.',
    async run(ctx) {
      const v = vars(ctx)
      const img = await getImage(6)
      const nombre = `${v.bot} Premium`
      const precio = 'USD 50.00'

      await sendMedia(ctx, {
        image: img.buffer,
        caption: [
          `🛍️ *${nombre}*`,
          '',
          'Producto de demostracion del catalogo.',
          `💵 Precio: *${precio}*`,
          '📦 Codigo: *GOKU-001*',
          '',
          `Pedido por *${v.user}*`,
        ].join('\n'),
      })

      await interactive(ctx, {
        header: 'Producto',
        title: `🛍️ *${nombre}* — ${precio}\n\nToca un boton para verlo o pedirlo.`,
        buttons: [
          { name: 'cta_url', buttonParamsJson: json({ display_text: '🌐 Ver producto', url: 'https://github.com/EllWilkerFox/Goku-Bot' }) },
          { name: 'quick_reply', buttonParamsJson: json({ display_text: '🛒 Pedir', id: 'producto_pedir' }) },
        ],
      })
    },
  },
  {
    id: 16,
    group: 'Especiales',
    name: 'Tabla (sendTable)',
    desc: 'Tabla nativa con encabezados.',
    async run(ctx) {
      const v = vars(ctx)
      if (typeof ctx.sock.sendTable !== 'function') throw new Error('Tu Baileys no tiene sendTable')
      await ctx.sock.sendTable(
        ctx.chat,
        `📊 ${v.bot}`,
        ['Dato', 'Valor'],
        [
          ['Usuario', v.user],
          ['Subbots', String(v.subbots)],
          ['Activo', v.uptime],
          ['Prefijo', v.prefix],
        ],
        ctx.m,
      )
    },
  },
  {
    id: 17,
    group: 'Especiales',
    name: 'Bloque de codigo',
    desc: 'Codigo resaltado con boton de copiar.',
    async run(ctx) {
      const v = vars(ctx)
      if (typeof ctx.sock.sendCodeBlock !== 'function') throw new Error('Tu Baileys no tiene sendCodeBlock')
      const code = [
        `// ${v.bot}`,
        'const bot = {',
        `  nombre: "${v.bot}",`,
        `  prefijo: "${v.prefix}",`,
        `  subbots: ${v.subbots},`,
        '}',
        'console.log(bot.nombre)',
      ].join('\n')
      await ctx.sock.sendCodeBlock(ctx.chat, code, ctx.m, { language: 'javascript' })
    },
  },
  {
    id: 18,
    group: 'Especiales',
    name: 'Carrusel de tarjetas',
    desc: 'Tarjetas deslizables con imagen y boton.',
    async run(ctx) {
      const v = vars(ctx)
      const Carousel = need('Carousel')
      const carousel = new Carousel(ctx.sock)
      carousel.setTitle(`🎠 ${v.bot}`)
      for (let i = 1; i <= 3; i++) {
        const img = await getImage(20 + i)
        carousel.card((card) => {
          card.image(img.buffer)
          card.title(`Tarjeta ${i}`)
          card.text(`Carrusel de *${v.bot}*\nPedido por *${v.user}*`)
          card.button('👍 Like', `like_${i}`)
        })
      }
      await carousel.send(ctx.chat)
    },
  },
  {
    id: 19,
    group: 'Especiales',
    name: 'Video nota (PTV)',
    desc: 'Video circular de una sola vez.',
    async run(ctx) {
      const v = vars(ctx)
      const video = await getVideo()
      await sendMedia(ctx, { video: video.buffer, ptv: true, mimetype: video.mimetype })
      await ctx.reply(`⭕ Video nota de *${v.bot}*`)
    },
  },
  {
    id: 20,
    group: 'Especiales',
    name: 'Reaccion',
    desc: 'Reacciona con un emoji a un mensaje.',
    async run(ctx) {
      const v = vars(ctx)
      const sent = await ctx.reply(`👆 *${v.bot}* va a reaccionar a este mensaje`)
      await ctx.sock.sendMessage(ctx.chat, { react: { key: sent.key, text: '🔥' } })
    },
  },
  {
    id: 21,
    group: 'Especiales',
    name: 'Evento',
    desc: 'Invitacion a evento con fecha.',
    async run(ctx) {
      const v = vars(ctx)
      await ctx.reply({
        event: {
          name: `🎉 Evento de ${v.bot}`,
          description: `Demostracion enviada por ${v.user}`,
          startDate: new Date(Date.now() + 86_400_000),
          call: 'video',
        },
      })
    },
  },
  {
    id: 22,
    group: 'Especiales',
    name: 'Ver una vez',
    desc: 'Imagen que se abre una sola vez.',
    async run(ctx) {
      const v = vars(ctx)
      const img = await getImage(3)
      await sendMedia(ctx, {
        image: img.buffer,
        mimetype: img.mimetype,
        caption: `👁️ Solo una vez, de *${v.bot}*`,
        viewOnce: true,
      })
    },
  },
  {
    id: 23,
    group: 'Especiales',
    name: 'Formulario (Flow)',
    desc: 'Flow de WhatsApp; necesita un flow_id real.',
    async run(ctx) {
      const v = vars(ctx)
      await relay(ctx, {
        viewOnceMessage: {
          message: {
            messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            interactiveMessage: {
              body: { text: `📝 Formulario de *${v.bot}*` },
              footer: { text: ctx.config.menu.footer },
              header: { title: 'Formulario', hasMediaAttachment: false },
              nativeFlowMessage: {
                buttons: [
                  {
                    name: 'galaxy_message',
                    buttonParamsJson: json({
                      mode: 'published',
                      flow_message_version: '3',
                      flow_token: `demo-${Date.now()}`,
                      flow_id: '0',
                      flow_cta: '📋 Abrir',
                      flow_action: 'navigate',
                      flow_action_payload: { screen: 'DATA_FORM', data: {} },
                    }),
                  },
                ],
                messageParamsJson: '{}',
                messageVersion: 1,
              },
            },
          },
        },
      })
    },
  },
  {
    id: 24,
    group: 'Especiales',
    name: 'Album de imagenes',
    desc: 'Tres fotos agrupadas en un album.',
    async run(ctx) {
      const v = vars(ctx)
      const generate = WA.generateWAMessage
      const jid = ctx.chat
      if (typeof generate !== 'function') throw new Error('Tu Baileys no exporta generateWAMessage')
      const upload = ctx.sock.waUploadToServer
      const userJid = WA.jidNormalizedUser?.(ctx.sock.user?.id ?? jid) ?? jid
      const images = [await getImage(31), await getImage(32), await getImage(33)]
      const opener = WA.generateWAMessageFromContent(
        jid,
        {
          messageContextInfo: { messageSecret: crypto.randomBytes(32) },
          albumMessage: { expectedImageCount: images.length, expectedVideoCount: 0 },
        },
        { userJid, quoted: ctx.m, upload },
      )
      await ctx.sock.relayMessage(jid, opener.message, { messageId: opener.key.id })
      for (const [i, img] of images.entries()) {
        const child = await generate(
          jid,
          { image: img.buffer, mimetype: img.mimetype, caption: `📸 *${v.bot}* ${i + 1}/${images.length}` },
          { upload },
        )
        child.message.messageContextInfo = {
          messageSecret: crypto.randomBytes(32),
          messageAssociation: { associationType: 1, parentMessageKey: opener.key },
        }
        await ctx.sock.relayMessage(jid, child.message, { messageId: child.key.id })
      }
    },
  },
  {
    id: 25,
    group: 'Especiales',
    name: 'Album de videos',
    desc: 'Dos videos agrupados en un album.',
    async run(ctx) {
      const v = vars(ctx)
      const generate = WA.generateWAMessage
      const jid = ctx.chat
      if (typeof generate !== 'function') throw new Error('Tu Baileys no exporta generateWAMessage')
      const upload = ctx.sock.waUploadToServer
      const userJid = WA.jidNormalizedUser?.(ctx.sock.user?.id ?? jid) ?? jid
      const video = await getVideo()
      const videos = [video, video]
      const opener = WA.generateWAMessageFromContent(
        jid,
        {
          messageContextInfo: { messageSecret: crypto.randomBytes(32) },
          albumMessage: { expectedImageCount: 0, expectedVideoCount: videos.length },
        },
        { userJid, quoted: ctx.m, upload },
      )
      await ctx.sock.relayMessage(jid, opener.message, { messageId: opener.key.id })
      for (const [i, vid] of videos.entries()) {
        const child = await generate(
          jid,
          { video: vid.buffer, mimetype: vid.mimetype, caption: `🎬 *${v.bot}* ${i + 1}/${videos.length}` },
          { upload },
        )
        child.message.messageContextInfo = {
          messageSecret: crypto.randomBytes(32),
          messageAssociation: { associationType: 1, parentMessageKey: opener.key },
        }
        await ctx.sock.relayMessage(jid, child.message, { messageId: child.key.id })
      }
    },
  },
  {
    id: 26,
    group: 'Especiales',
    name: 'Mapa con botones',
    desc: 'buttonsMessage con ubicacion de cabecera.',
    async run(ctx) {
      const v = vars(ctx)
      await relay(ctx, {
        buttonsMessage: {
          contentText: `📍 *${v.bot}* — mensaje con mapa`,
          footerText: ctx.config.menu.footer,
          headerType: 6,
          locationMessage: { degreesLatitude: -12.0464, degreesLongitude: -77.0428, name: `📍 ${v.bot}`, address: 'Plaza de Armas, Lima, Peru' },
          buttons: [
            { buttonId: `${v.prefix}menu`, buttonText: { displayText: '📋 Menu' }, type: 1 },
            { buttonId: `${v.prefix}rich 1`, buttonText: { displayText: '🎨 Estilo 1' }, type: 1 },
          ],
        },
      })
    },
  },
  {
    id: 27,
    group: 'Especiales',
    name: 'Documento con botones',
    desc: 'Documento de cabecera + botones clasicos.',
    async run(ctx) {
      const v = vars(ctx)
      const prepare = WA.prepareWAMessageMedia
      if (typeof prepare !== 'function') throw new Error('Tu Baileys no exporta prepareWAMessageMedia')
      const pdf = await getPdf()
      const media = await prepare(
        { document: pdf.buffer, mimetype: pdf.mimetype, fileName: `${v.bot}.pdf` },
        { upload: ctx.sock.waUploadToServer },
      )
      await relay(ctx, {
        buttonsMessage: {
          contentText: `📄 Documento de *${v.bot}* enviado a *${v.user}*`,
          footerText: ctx.config.menu.footer,
          headerType: 3,
          documentMessage: media.documentMessage,
          buttons: [
            { buttonId: `${v.prefix}menu`, buttonText: { displayText: '📋 Menu' }, type: 1 },
            { buttonId: `${v.prefix}rich`, buttonText: { displayText: '🎨 Estilos' }, type: 1 },
          ],
        },
      })
    },
  },

  // ------------------------------------------------------------------ modded
  {
    id: 28,
    group: 'Modded (fork)',
    name: 'Boton nativo (clase Button)',
    desc: 'Reply + URL + copiar + llamar en un mensaje.',
    async run(ctx) {
      const v = vars(ctx)
      const Button = need('Button')
      const phone = String(ctx.config.owners[0] ?? '573000000000')
      const btn = new Button(ctx.sock)
      btn.setTitle(`🧪 ${v.bot} — boton nativo`)
      btn.setBody(`Clase *Button* del fork, usada por *${v.user}*.`)
      btn.setFooter(ctx.config.menu.footer)
      btn.addReply('📋 Menu', `${v.prefix}menu`)
      btn.addUrl('🌐 GitHub', 'https://github.com/EllWilkerFox/Goku-Bot')
      btn.addCopy('📋 Copiar estilo', `${v.prefix}rich 28`)
      btn.addCall('📞 Llamar', `+${phone}`)
      await btn.send(ctx.chat)
    },
  },
  {
    id: 29,
    group: 'Modded (fork)',
    name: 'AIRich',
    desc: 'Respuesta enriquecida: texto, codigo, tabla y sugerencias.',
    async run(ctx) {
      const v = vars(ctx)
      const AIRich = need('AIRich')
      const rich = new AIRich(ctx.sock)
      rich.addText(`🤖 *AIRich* — respuesta enriquecida de *${v.bot}*\nPedida por *${v.user}*.`)
      rich.addCode('javascript', `const bot = "${v.bot}"\nconsole.log(bot)`)
      rich.addTable([
        ['Tipo', 'Estado'],
        ['Texto', '✅'],
        ['Codigo', '✅'],
        ['Tabla', '✅'],
      ])
      rich.addTip(`Prueba ${v.prefix}rich 30 para ver ORich`)
      rich.addSuggest(['Siguiente', 'Ver menu'])
      await rich.send(ctx.chat)
    },
  },
  {
    id: 30,
    group: 'Modded (fork)',
    name: 'ORich',
    desc: 'Alias de AIRich con imagen, fuentes y sugerencias.',
    async run(ctx) {
      const v = vars(ctx)
      const ORich = need('ORich')
      const rich = new ORich(ctx.sock)
      rich.addText(`✨ *ORich* — alias de AIRich\nEnviado por *${v.bot}* a *${v.user}*.`)
      rich.addImage((await getImage(4)).buffer)
      rich.addSource([{ sourceTitle: 'Goku-Bot', sourceQuery: 'https://github.com/EllWilkerFox/Goku-Bot' }])
      rich.addSuggest(['Mas info', 'Cancelar'])
      await rich.send(ctx.chat)
    },
  },
  {
    id: 31,
    group: 'Modded (fork)',
    name: 'Tabla estilo AI',
    desc: 'Tabla nativa con datos del bot.',
    async run(ctx) {
      const v = vars(ctx)
      if (typeof ctx.sock.sendTable !== 'function') throw new Error('Tu Baileys no tiene sendTable')
      await ctx.sock.sendTable(
        ctx.chat,
        `🤖 AI — ${v.bot}`,
        ['Bot', 'Subbots', 'Activo', 'Prefijo'],
        [[v.bot, String(v.subbots), v.uptime, v.prefix]],
        ctx.m,
      )
    },
  },
]

function listText(ctx) {
  const v = vars(ctx)
  const groups = [...new Set(STYLES.map((s) => s.group))]
  const lines = [
    `🎨 *${v.bot}* — estilos de mensaje`,
    '',
    `Elige uno con *${v.prefix}rich <numero>*`,
    '',
  ]
  for (const g of groups) {
    lines.push(`*${g}*`)
    for (const s of STYLES.filter((x) => x.group === g)) {
      lines.push(`  *${s.id}.* ${s.name} — ${s.desc}`)
    }
    lines.push('')
  }
  lines.push(`> Total: ${STYLES.length} estilos`)
  return lines.join('\n')
}

export default {
  name: 'rich',
  commands: ['rich', 'tipos'],
  category: 'general',
  description: 'Catalogo de tipos de mensaje',

  async run(ctx) {
    const arg = (ctx.args[0] ?? '').toLowerCase()
    if (!arg) return ctx.reply(listText(ctx))

    const style = STYLES.find((s) => String(s.id) === arg || s.name.toLowerCase() === arg)
    if (!style) {
      return ctx.reply(`❌ No existe el estilo *${arg}*.\nUsa *${ctx.prefix}rich* para ver los ${STYLES.length} disponibles.`)
    }

    try {
      await style.run(ctx)
    } catch (e) {
      const hint = /Media upload failed/i.test(e?.message ?? '')
        ? '\n\nWhatsApp no pudo subir el archivo. Si pasa en TODOS los estilos con medios, falta el paquete *axios*: ejecuta *npm install* y reinicia. Si no, revisa la salida del servidor a mmg.whatsapp.net (puerto 443).'
        : ''
      await ctx.reply(`❌ El estilo *${style.id}. ${style.name}* fallo:\n${e.message}${hint}`)
    }
  },
}
