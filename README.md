# 🐉 Goku Bot

Bot de WhatsApp con temática de Dragon Ball (Goku), hecho con **Baileys**. Trae menú temático, economía, gacha de personajes, stickers (incluidos stickers con audio), descargas, comandos de owner y sub-bots.

Usa el motor **Baileys actualizado** de [`Andresv27728/baileys-beta`](https://github.com/Andresv27728/baileys-beta), que corrige el error `Connection Closed` al pedir el código de emparejamiento y soporta las funciones nuevas de WhatsApp.

---

## 📋 Requisitos

- Un número de WhatsApp dedicado al bot (puede ser un número extra).
- Node.js 20 o superior.
- `ffmpeg` instalado (para stickers de video y stickers con audio).
- Git.

---

## 📱 Instalación en Termux (paso a paso)

> Usa Termux instalado desde **F-Droid** (https://f-droid.org/packages/com.termux/). La versión de Play Store está abandonada y falla con Node.

### 1. Actualizar Termux

```bash
pkg update -y && pkg upgrade -y
```

### 2. Instalar lo necesario

```bash
pkg install -y nodejs git ffmpeg
```

Comprueba que quedaron bien:

```bash
node -v      # debe mostrar v20 o superior
ffmpeg -version
git --version
```

### 3. Dar acceso al almacenamiento (opcional pero recomendado)

```bash
termux-setup-storage
```

Acepta el permiso que aparece en pantalla.

### 4. Descargar Goku Bot

```bash
cd ~
git clone https://github.com/EllWilkerFox/Goku-Bot.git
cd Goku-Bot
```

### 5. Instalar dependencias

```bash
npm install --omit=optional --omit=peer
```

> `--omit=optional` evita bajar el ffmpeg empaquetado (usaremos el de Termux) y `--omit=peer` evita `sharp`, que no tiene binarios para Android. El bot no lo necesita.
>
> El motor Baileys (y su dependencia `libsignal`) se descargan directo de GitHub, así que este paso necesita `git` (ya lo instalaste) e internet. Puede tardar uno o dos minutos.

### 6. Iniciar el bot

```bash
npm start
```

La primera vez te preguntará cómo conectar:

- Escribe **`code`** y luego tu número con código de país (ej. `584125877491`) para recibir un **código de 8 dígitos**. En WhatsApp del número del bot: **Dispositivos vinculados → Vincular un dispositivo → Vincular con número de teléfono** e introduce el código. El bot espera a que la conexión esté lista y reintenta solo si WhatsApp cierra el intento.
- O presiona **Enter** para mostrar un **QR** y escanéalo desde WhatsApp. Además de mostrarse en la terminal, el QR se guarda como imagen en `sessions/qr.png` (útil en Termux para abrirlo desde el celular).

Cuando veas `🐉 GOKU BOT ESTÁ EN LÍNEA`, ya puedes escribirle `.menu`.

### 7. Dejarlo corriendo 24/7 en Termux

Evita que Android cierre Termux:

```bash
termux-wake-lock
```

Y usa `tmux` para que el bot siga vivo aunque cierres la sesión:

```bash
pkg install -y tmux
tmux new -s goku
npm start
```

Para salir de tmux sin apagar el bot: `Ctrl + B`, luego `D`.
Para volver: `tmux attach -t goku`.

Además, en los ajustes de Android desactiva la optimización de batería para Termux.

---

## 💻 Instalación en VPS / Linux (alternativa)

```bash
sudo apt update && sudo apt install -y git ffmpeg
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
git clone https://github.com/EllWilkerFox/Goku-Bot.git
cd Goku-Bot
npm install
npm start
```

Para mantenerlo activo:

```bash
npm install -g pm2
pm2 start main.js --name goku-bot -- --expose-gc
pm2 save && pm2 startup
```

---

## ⚙️ Configuración

### Owners

Edita `config.js`:

```js
global.owner = [
  ['584125877491', 'Kakaroto', true],
  ['584162060060', 'Saiyajin', true],
]
```

Los owners pueden usar `.botmode`, `.setprefix`, `.restart`, `.broadcast`, `.addmoney`, `.ban`, `.jadibot`, `.stopbot`, entre otros.

### Otras opciones en `config.js`

- `global.defaultPrefix`: prefijo por defecto (`.`).
- `global.economy`: montos de `.daily`, `.work`, cooldowns y XP.
- `global.gacha`: costo de invocación y compensación por carta repetida.
- `global.rates`: probabilidades de cada rareza.
- `global.apis.providers`: endpoints de descarga (YouTube, TikTok, Instagram, Facebook). Puedes agregar los tuyos usando `{url}` o `{query}` como marcador.

---

## 🎮 Comandos

**Principal:** `.menu`, `.ping`, `.info`, `.owner`

**Economía:** `.daily`, `.work`, `.balance`, `.deposit`, `.withdraw`, `.pay`, `.rob`, `.top`

**Gacha:** `.gacha`, `.gachacollection`, `.gachatop`, `.gachainfo`

**Stickers:**
- `.sticker` — responde a una imagen o video.
- `.stickerwm <texto>` — sticker con pack/autor en los metadatos.
- `.sa` — sticker con audio (responde a un video con sonido; función nueva de WhatsApp).

**Descargas:** `.play`, `.ytmp3`, `.ytmp4`, `.tiktok`, `.instagram`, `.facebook`

**Sistema:** `.afk`, `.report`

**Sub-bots:** `.jadibot <número>`, `.subbots`, `.stopbot <número>`

---

## 🤖 Sub-bots

1. `.jadibot 584125877491` (solo owners).
2. El bot responde con un código de emparejamiento.
3. En el WhatsApp de ese número: **Dispositivos vinculados → Vincular con número de teléfono** e introduce el código.
4. Verifica con `.subbots`.

Las sesiones quedan en `JadiBots/` y se reconectan solas al reiniciar.

---

## 🧰 Solución de problemas

**`npm install` falla con `sharp`**
Usa `npm install --omit=peer` (Android no tiene binarios de sharp y el bot no lo necesita).

**“ffmpeg: not found” al crear stickers**
Instala ffmpeg: `pkg install ffmpeg`. Si usas un ffmpeg en otra ruta: `FFMPEG_PATH=/ruta/ffmpeg npm start`.

**El bot pide QR otra vez / sesión cerrada**
Borra la sesión y vuelve a vincular: `rm -rf sessions` y `npm start`.

**Error `Connection Closed` al pedir el código**
Asegúrate de tener el Baileys de este repo (no lo cambies por el de npm): `rm -rf node_modules package-lock.json && npm install --omit=optional --omit=peer`. Si sigue, usa el método QR.

**El QR no se ve bien en Termux**
Abre la imagen guardada: `sessions/qr.png`, o amplía la letra con `Ctrl +` en el teclado de Termux.

**Se desconecta cuando cierro Termux**
Activa `termux-wake-lock`, usa `tmux` y quita la optimización de batería para Termux.

**`.play` / `.ytmp4` no descargan**
Las APIs públicas de descarga cambian seguido. El bot intenta primero extracción local y luego los proveedores de `global.apis.providers` en `config.js`; agrega uno que funcione en tu red.

**Los stickers con audio no suenan en WhatsApp viejo**
La función es nueva de WhatsApp: en clientes que no la soportan, el sticker se ve como animado normal.

---

## ⚠️ Aviso

Este proyecto es de código abierto con fines educativos. Usar bots no oficiales puede ir contra los términos de servicio de WhatsApp; úsalo bajo tu responsabilidad y con un número que puedas permitirte perder.

---

Hecho con 🐉 por **Goku Bot** — 「El poder de un Saiyajin no tiene límites」
