import { pick } from '../lib/utils.js'

const CHISTES = [
  '¿Por qué Goku nunca pierde el wi-fi? Porque siempre tiene el Kaio-ken conectado. 📶',
  '¿Qué le dice un saiyajin a otro cuando se va? ¡Nos vemos en la próxima transformación! ⚡',
  '¿Cómo se despide Freezer de un grupo de WhatsApp? Con un "volveré". ❄️',
  '—Doctor, me duele aquí. —Pues no se toque ahí. 🩺',
  '¿Qué hace una abeja en el gimnasio? Zumba. 🐝',
  '¿Cómo se llama el campeón de buceo en Japón? Tokofondo. 🌊',
  '—Camarero, hay una mosca en mi sopa. —Tranquilo, no le cobramos la comida. 🍜',
  '¿Qué le dice el cero al ocho? ¡Bonito cinturón! 🔢',
  '¿Por qué el libro de matemáticas estaba triste? Porque tenía muchos problemas. 📘',
  '¿Qué le dice un semáforo a otro? No me mires, me estoy cambiando. 🚦',
  'Un saiyajin llega tarde al trabajo. Su jefe: "¿Otra vez entrenando?" Él: "No, otra vez salvando el mundo". 🌍',
  '¿Cuál es el colmo de un gato? Que su vida sea un desastre y aun así caer de pie. 🐱',
]

export default {
  name: 'chiste',
  commands: ['chiste', 'broma', 'joke'],
  category: 'diversion',
  description: 'Cuenta un chiste limpio',

  async run({ reply }) {
    return reply(
      [
        '😂 *CHISTE*',
        '',
        `┃ ${pick(CHISTES)}`,
        '',
        '> Usa *.chiste* otra vez para otro.',
      ].join('\n')
    )
  },
}
