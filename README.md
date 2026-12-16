# L — Bot de WhatsApp grado profesional

Bot de WhatsApp con estructura de proyecto real: sistema de comandos,
permisos de dueño, anti-spam, registro de actividad en archivo,
reconexión automática y apagado seguro por etapas.

## Cómo correrlo

1. Instala las dependencias (solo la primera vez):

   npm install

2. Abre `src/config.js` y pon tu número en `numeroDueno`
   (código de país + número, sin el +, seguido de `@c.us`).
   Ejemplo: `'17205550123@c.us'`

3. Arranca el bot:

   npm start

4. La primera vez te muestra un código QR en la terminal:
   escanéalo con tu WhatsApp (Dispositivos vinculados).
   La sesión se guarda, así que las próximas veces conecta solo.

## Comandos

- `!ping` — comprueba que L está vivo y mide la respuesta.
- `!ayuda` — lista de comandos.
- `!info` — información sobre L.
- `!estado` — tiempo encendido, memoria y comandos ejecutados.
- `!dado` / `!dado 20` — lanza un dado.
- `!ia <pregunta>` — habla con L: responde con su personalidad
  y recuerda la conversación reciente del chat.
- `!apagar` — apaga a L de forma segura. **Solo el dueño.**

También se apaga si el dueño le envía un archivo llamado `apagar.js`,
como en tu código original, pero ahora protegido: si lo envía otra
persona, L lo ignora.

## Cerebro de IA (!ia)

L responde con IA usando la API gratuita de Gemini:

1. Entra a https://aistudio.google.com/apikey con tu cuenta de Google
   y crea una clave (es gratis).
2. Pégala en `src/config.js`, en `ia.claveApi`.
   Nunca la compartas en el grupo ni en capturas.
3. En el chat escribe `!ia` seguido de tu pregunta.

L habla con su personalidad (calmado, deductivo, con probabilidades)
y recuerda los últimos mensajes de cada chat.

## Apagado automático al abrir

En `src/config.js` puedes activar `apagadoAutomaticoAlAbrir: true`
para que L se apague solo apenas conecte, después de los segundos
que pongas en `segundosAntesDeApagar`.

## Estructura del proyecto

- `src/index.js` — punto de entrada y señales del sistema.
- `src/config.js` — toda la configuración en un solo lugar.
- `src/client.js` — conexión de WhatsApp y sus eventos.
- `src/logger.js` — registro con hora, en pantalla y en `logs/l-bot.log`.
- `src/ai.js` — cerebro de IA de L: personalidad y memoria por chat.
- `src/commands/` — un archivo por comando, fácil de agregar más.
- `src/handlers/messageHandler.js` — permisos, anti-spam y rutas de comandos.
- `src/handlers/shutdown.js` — apagado profesional por etapas.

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

En esta versión el apagado automático al abrir viene **desactivado**
(`apagadoAutomaticoAlAbrir: false`), para que L se quede encendido
en el grupo. Si lo quieres de vuelta, ponlo en `true`.
