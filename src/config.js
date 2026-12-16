'use strict';

/**
 * Configuración central de L.
 * Edita aquí el comportamiento del bot sin tocar el resto del código.
 *
 * ⚠️ Tus datos privados (clave de Gemini, tu número, id del grupo,
 * frase secreta) NO van aquí: van en el archivo .env de la raíz,
 * que solo vive en tu compu/teléfono. El repositorio de GitHub es
 * PÚBLICO: nunca pegues tu clave ni tu número en GitHub.
 * Lo fácil: corre `npm run setup` y te pregunta todo paso a paso.
 */
require('./env'); // carga el .env local en process.env

/** "17205550123", "+1 720 555 0123" o "17205550123@c.us" -> "17205550123@c.us" */
function numeroWhatsApp(valor) {
    const digitos = String(valor || '').replace(/\D/g, '');
    return digitos ? `${digitos}@c.us` : 'TU_NUMERO@c.us';
}
module.exports = {
    // Nombre del bot
    nombre: 'L',

    // Prefijo de los comandos. Ejemplo: !ping, !ayuda, !apagar
    prefijo: '!',

    // Tu número de WhatsApp: se lee del .env (NUMERO_DUENO).
    // Solo este número puede usar comandos de administrador como !apagar.
    numeroDueno: numeroWhatsApp(process.env.NUMERO_DUENO),

    // Apagado automático al abrir: si lo pones en true, L se apaga solo
    // apenas conecta, después de los segundos indicados.
    // Viene en false para que L se quede encendido en el grupo hablando
    // con su IA. El apagado sigue disponible con !apagar y el archivo.
    apagadoAutomaticoAlAbrir: false,
    segundosAntesDeApagar: 3,

    // Archivo que también apaga a L si lo envía el dueño (como en tu código original)
    archivoDeApagado: 'apagar.js',

    // Seguridad: SOLO tú (numeroDueno, o mensajes desde la cuenta
    // donde corre L) puedes apagar a L. Nadie del grupo puede, ni
    // con comandos, ni diciéndole "apágate", ni con archivos, ni
    // haciéndose pasar por ti. L les responde con una broma, lo
    // registra y te avisa por privado.
    seguridad: {
        alertarDueno: true,     // avisar por privado cuando alguien lo intente
        alertaCadaMs: 300000    // máximo una alerta por persona cada 5 minutos
    },

    // Frase secreta OPCIONAL para apagar (del .env:
    // FRASE_SECRETA_APAGADO): si la pones, !apagar solo funciona
    // incluyéndola. Ejemplo: !apagar mi frase. Vacía = basta ser tú.
    fraseSecretaApagado: process.env.FRASE_SECRETA_APAGADO || '',

    // Tiempo de espera entre comandos por persona, en milisegundos (anti-spam)
    enfriamientoMs: 2000,

    // Reconexión automática si se cae la conexión
    reconectar: true,
    maxIntentosReconexion: 5,

    // Tamaño máximo de archivo que L lee con !leer (en MB)
    maxArchivoMB: 15,

    // Stickers: carpeta con imágenes tuyas que L puede mandar de vez
    // en cuando al responder. Probabilidad por respuesta (0 a 1).
    carpetaStickers: 'stickers',
    probabilidadSticker: 0.08,

    // Reacciones: L reacciona con 😂 a mensajes muy graciosos
    reaccionar: true,

    // Spam con cariño (!spam / "L envíale 67 veces 67 a Bianca"):
    // solo dentro del grupo y solo a integrantes del grupo, en un
    // solo mensaje con mención. Topes para no abusar ni arriesgar
    // el número ante WhatsApp.
    spam: {
        maxRepeticiones: 100,   // máximo de veces que repite el texto
        enfriamientoMs: 60000,  // espera entre spams por persona (60s)
        maxCaracteresTexto: 100 // largo máximo del texto a repetir
    },

    // Grupo donde L escribe cuando Felipe se lo ordena (!di, !escribe).
    // Se lee del .env (GRUPO_ID). Para saber el id: escribe
    // !idgrupo dentro del grupo y ponlo en tu .env.
    grupoId: process.env.GRUPO_ID || '',

    // Modo espontáneo: si Felipe lo activa con !espontaneo on, L
    // escribe solo en el grupo de vez en cuando (muy de vez en cuando).
    espontaneo: {
        activo: false,          // viene apagado; se enciende con !espontaneo on
        cadaHoras: 4,           // mínimo de horas entre mensajes espontáneos
        desdeHora: 9,           // solo de día: desde las 9am
        hastaHora: 21           // hasta las 9pm
    },

    // Voz propia de L (!audio, !voz, "L mándame un audio diciendo..."):
    // siempre la misma voz, joven y graciosa, en el idioma del texto.
    // Voces de Gemini para probar: 'Puck' (animada), 'Fenrir'
    // (emocionada), 'Aoede' (ligera), 'Kore' (firme).
    voz: {
        modelo: 'gemini-2.5-flash-preview-tts',
        nombre: 'Puck',
        estilo: 'Habla como un joven gracioso de un grupo de amigos: natural, con energía y humor, sin sonar a robot. Di exactamente el texto, en su mismo idioma.',
        // De vez en cuando L responde con nota de voz en vez de texto
        // cuando lo nombran (0 = nunca, 0.05 = 1 de cada 20 aprox.)
        probabilidadRespuestaAudio: 0.05
    },

    // Cerebro de IA de L (comando !ia y todo lo demás)
    ia: {
        // Clave gratuita de Gemini: se lee del .env (GEMINI_API_KEY).
        // Créala en https://aistudio.google.com/apikey y ponla con
        // `npm run setup`. Nunca la pegues en GitHub ni en el grupo.
        claveApi: process.env.GEMINI_API_KEY || 'TU_CLAVE_DE_GEMINI',
        // Conversación, archivos, traducción, canciones, chistes, resumen
        modelo: 'gemini-2.5-flash',
        // Generación de imágenes (!imagen), con la misma clave
        modeloImagen: 'gemini-2.5-flash-image',
        // Voz para cantar/leer la canción (!cancion), con la misma clave
        modeloVoz: 'gemini-2.5-flash-preview-tts',
        voz: 'Kore'
    }
};
