# Goku-Bot

Repo ofc de Goku Bot

Bot de WhatsApp con Baileys. Se puede correr en un servidor (Pterodactyl, VPS) o en un telefono con Termux.

---

## Como iniciar el bot (normal)

1. Instala Node.js 20 o nuevo: `node -v`
2. Clona el repo: `git clone https://github.com/EllWilkerFox/Goku-Bot.git`
3. Entra a la carpeta: `cd Goku-Bot`
4. Instala los paquetes: `npm install`
5. Arranca el bot: `npm start`
6. Escribe el numero del bot con el codigo del pais, sin `+`. Ejemplo: `584125877491`
7. Copia el codigo de 8 digitos que sale en la consola.
8. En el WhatsApp del bot: *Dispositivos vinculados* -> *Vincular con numero de telefono* -> escribe el codigo.

---

## Como iniciar el bot en Termux (paso 1 x 1)

Termux es una app de Android que da una terminal Linux. Sirve para correr el bot en el telefono.

### Paso 1. Instalar Termux

1. Baja Termux desde F-Droid: https://f-droid.org/packages/com.termux/
2. No uses la version de Play Store: esta vieja y falla.
3. Abre Termux.

### Paso 2. Dar permiso de almacenamiento

1. Escribe esto y toca Enter:
   ```bash
   termux-setup-storage
   ```
2. Acepta el permiso que pide Android.

### Paso 3. Actualizar Termux

1. Escribe y espera a que termine:
   ```bash
   pkg update -y && pkg upgrade -y
   ```
2. Si pregunta algo, toca `y` y Enter.

### Paso 4. Instalar lo que el bot necesita

1. Escribe esta linea completa:
   ```bash
   pkg install -y nodejs git ffmpeg python make clang build-essential
   ```
2. Revisa la version de Node:
   ```bash
   node -v
   ```
3. Tiene que decir `v20` o mas nuevo. Si dice menos, actualiza Termux (paso 3) y prueba otra vez.

### Paso 5. Bajar el bot

1. Escribe:
   ```bash
   cd ~
   git clone https://github.com/EllWilkerFox/Goku-Bot.git
   cd Goku-Bot
   ```

### Paso 6. Instalar los paquetes del bot

1. Escribe:
   ```bash
   npm install
   ```
2. Tarda varios minutos. No cierres Termux.
3. Si falla algo con `wrtc`, el bot igual arranca, pero las llamadas de `.playcall` no van a sonar.

### Paso 7. Arrancar el bot

1. Escribe:
   ```bash
   npm start
   ```
2. Escribe el numero del bot, sin `+`. Ejemplo: `584125877491`
3. Copia el codigo de 8 digitos.
4. En el WhatsApp del bot: *Dispositivos vinculados* -> *Vincular con numero de telefono* -> escribe el codigo.
5. Cuando diga que el bot esta listo, ya responde en WhatsApp.

### Paso 8. Que el bot no se apague

1. Deja que Termux no sea cerrado por Android:
   ```bash
   termux-wake-lock
   ```
2. En los ajustes de Android, quita la optimizacion de bateria a Termux.
3. Si cierras Termux, el bot se apaga.

### Paso 9. Volver a arrancar el bot otro dia

1. Abre Termux.
2. Escribe:
   ```bash
   cd ~/Goku-Bot
   npm start
   ```
3. Ya queda la sesion guardada: no pide el codigo otra vez.

### Paso 10. Actualizar el bot

1. Escribe:
   ```bash
   cd ~/Goku-Bot
   git pull
   npm install
   npm start
   ```

---

## Comando para limpiar el cache

El bot guarda la musica y los archivos que descarga en `data/cache`.

Para borrar todo y liberar la RAM de las llamadas, el dueno escribe:

```
.borrarcache
```

El bot responde cuantos archivos borro, cuanto disco libero y cuanta RAM bajo.
