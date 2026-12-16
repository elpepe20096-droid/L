# L — Bot de WhatsApp con IA

L es un bot de WhatsApp con cerebro de IA (Gemini, gratis): conversa
como un amigo más del grupo — gracioso, natural, con Spanglish y
memes — y responde en el idioma en que
le escriban, lee archivos, genera y manda imágenes, crea canciones,
traduce, hace stickers, cuenta chistes y resume la conversación.
Además: permisos de dueño, anti-spam, registro de actividad,
reconexión automática y apagado seguro por etapas.

## Cómo correrlo

1. Instala las dependencias (solo la primera vez):

   npm install

2. Abre `src/config.js` y pon:
   - Tu número en `numeroDueno` (código de país + número, sin el +,
     seguido de `@c.us`). Ejemplo: `'17205550123@c.us'`
   - Tu clave gratuita de Gemini en `ia.claveApi`
     (créala en https://aistudio.google.com/apikey).
     Nunca la compartas en el grupo ni en capturas.

3. Arranca el bot:

   npm start

4. La primera vez te muestra un código QR en la terminal:
   escanéalo con tu WhatsApp (Dispositivos vinculados).
   La sesión se guarda, así que las próximas veces conecta solo.

## Hablar con L (sin comandos)

- Si en el grupo nombran a L, responde con su IA, con humor y en el
  idioma de quien le escribió: "L, ¿qué opinas?", "oye L".
- "L, mándame una imagen de un gato detective" — genera y manda la imagen.
- "L envíale 67 veces 67 a Bianca" — L repite el texto esa cantidad
  de veces mencionando a Bianca, en un solo mensaje. Cualquiera del
  grupo puede pedirlo, pero solo funciona dentro del grupo y solo
  con integrantes del grupo (nunca a gente de fuera ni por privado).
  Tope: 100 repeticiones y 60 segundos de espera por persona entre
  spams (ajustable en `src/config.js`, sección `spam`).
- Manda una foto, PDF o audio con texto que nombre a L
  ("L, ¿qué dice aquí?") y L lo lee y responde.
- L reacciona 😂 a mensajes muy graciosos y de vez en cuando
  acompaña su respuesta con un sticker de la carpeta `stickers/`.
- Y si Felipe se lo ordena (`!di`, `!escribe`), L escribe en el
  grupo por su cuenta, no solo responde.

## Comandos

- `!ping` — comprueba que L está vivo y mide la respuesta.
- `!ayuda` — lista de comandos.
- `!info` — información sobre L.
- `!estado` — tiempo encendido, memoria y comandos ejecutados.
- `!dado` / `!dado 20` — lanza un dado.
- `!ia <pregunta>` — habla con L: personalidad, humor, cualquier
  idioma y memoria de la conversación reciente.
- `!leer` — lee un archivo: mándalo con `!leer` en el texto, o
  responde a una foto/PDF/audio/texto con `!leer <pregunta>`.
  L lo describe, resume o transcribe. Nunca ejecuta archivos.
  Máximo 15 MB (configurable en `src/config.js`).
- `!imagen <descripción>` — genera una imagen con IA y la manda al chat.
- `!cancion <tema/estilo>` — crea una canción original: letra completa
  y, si el modelo de voz de Gemini está disponible para tu clave,
  también el audio cantado con voz de IA.
- `!traducir <idioma> <texto>` — traduce a cualquier idioma.
  También sirve respondiendo a un mensaje: `!traducir inglés`.
- `!sticker` — convierte una imagen en sticker (enviada o citada),
  o crea un sticker de texto: `!sticker qué buena jugada`.
- `!chiste` / `!chiste de programadores` — L cuenta un chiste.
- `!resumen` — resume la conversación reciente del chat.
- `!spam 67 67 @Bianca` — repite un texto mencionando a alguien del
  grupo, en un solo mensaje. También en lenguaje natural:
  "L envíale 67 veces 67 a Bianca" o "L spam 67 67 a Bianca".
  Solo en el grupo y solo a integrantes; máximo 100 repeticiones y
  60 segundos de espera por persona (configurable en `src/config.js`).
- `!di <mensaje>` — **solo Felipe:** L escribe ese mensaje exacto en
  el grupo. Úsalo desde un chat privado con el número del bot.
- `!escribe <tema>` — **solo Felipe:** L inventa un mensaje sobre el
  tema y lo escribe en el grupo.
- `!idgrupo` — **solo Felipe:** muestra el id del chat; pégalo en
  `src/config.js` (`grupoId`) para que `!di` y `!escribe` sepan a
  qué grupo escribir.
- `!espontaneo on/off` — **solo Felipe:** con `on`, L escribe solo en
  el grupo de vez en cuando (cada varias horas, solo de día, como un
  amigo más). Viene apagado.
- `!apagar` — apaga a L de forma segura. **Solo el dueño.**

También se apaga si el dueño le envía un archivo llamado `apagar.js`,
como en tu código original, pero protegido: si lo envía otra
persona, L lo ignora.

## Stickers propios

Pon imágenes `.png`, `.jpg` o `.webp` tuyas (o libres de derechos)
en la carpeta `stickers/` y L elegirá una de vez en cuando al
responder. La probabilidad se ajusta en `src/config.js`
(`probabilidadSticker`).

## Cerebro de IA (Gemini)

Todo usa la misma clave gratuita de Gemini:

1. Entra a https://aistudio.google.com/apikey con tu cuenta de Google
   y crea una clave (es gratis).
2. Pégala en `src/config.js`, en `ia.claveApi`
   (o usa la variable de entorno `GEMINI_API_KEY`).

Modelos (en `src/config.js`): `gemini-2.5-flash` para conversar y
leer archivos, `gemini-2.5-flash-image` para imágenes y
`gemini-2.5-flash-preview-tts` para la voz de las canciones.
Si tu clave todavía no tiene acceso a imágenes o voz, L avisa con un
mensaje claro y el resto sigue funcionando.

## Apagado automático al abrir

En `src/config.js` puedes activar `apagadoAutomaticoAlAbrir: true`
para que L se apague solo apenas conecte, después de los segundos
que pongas en `segundosAntesDeApagar`. Viene **desactivado** para
que L se quede encendido en el grupo.

## Estructura del proyecto

- `src/index.js` — punto de entrada y señales del sistema.
- `src/config.js` — toda la configuración en un solo lugar.
- `src/client.js` — conexión de WhatsApp y sus eventos.
- `src/logger.js` — registro con hora, en pantalla y en `logs/l-bot.log`.
- `src/ai.js` — cerebro de IA: personalidad, memoria, archivos,
  imágenes, canciones, traducción, chistes y resúmenes.
- `src/media.js` — descargar archivos, enviar media y stickers.
- `src/espontaneo.js` — modo espontáneo: L escribe solo de vez en cuando.
- `src/commands/` — un archivo por comando, fácil de agregar más.
- `src/handlers/messageHandler.js` — permisos, anti-spam, respuestas
  cuando nombran a L, lectura de archivos y reacciones.
- `src/handlers/shutdown.js` — apagado profesional por etapas.
- `stickers/` — tus imágenes para stickers espontáneos de L.

## Agregar un comando nuevo

Crea un archivo en `src/commands/` con esta forma y regístralo en
`src/commands/index.js`:

    module.exports = {
        nombre: 'hola',
        descripcion: 'Saluda.',
        soloDueno: false,
        async ejecutar(client, msg, args, contexto) {
            await msg.reply('Hola, soy L.');
        }
    };

## Importante: ¿con qué número corre L?

L corre en la cuenta de WhatsApp que escanee el QR. Si escaneas con
tu número, L eres tú: sus respuestas salen con tu nombre y tu foto,
no como un miembro aparte tipo Alonzo. Para que L sea un miembro
separado del grupo necesitas otro número (otro teléfono o eSIM) en
el grupo, y escanear el QR con ese número. En ese caso pon tu número
personal en `numeroDueno` para que solo tú puedas usar `!apagar`.

Nota: whatsapp-web.js es una librería no oficial; WhatsApp puede
limitar o banear el número del bot si se usa para spam. Úsalo con
tu grupo de amigos y sin abusar.
