'use strict';

/**
 * Configuración central de L.
 * Edita aquí el comportamiento del bot sin tocar el resto del código.
 */
module.exports = {
    // Nombre del bot
    nombre: 'L',

    // Prefijo de los comandos. Ejemplo: !ping, !ayuda, !apagar
    prefijo: '!',

    // Tu número de WhatsApp con código de país, sin el +, seguido de @c.us
    // Ejemplo: '17205550123@c.us'
    // Solo este número puede usar comandos de administrador como !apagar.
    numeroDueno: 'TU_NUMERO@c.us',

    // Apagado automático al abrir: si lo pones en true, L se apaga solo
    // apenas conecta, después de los segundos indicados.
    // Viene en false para que L se quede encendido en el grupo hablando
    // con su IA. El apagado sigue disponible con !apagar y el archivo.
    apagadoAutomaticoAlAbrir: false,
    segundosAntesDeApagar: 3,

    // Archivo que también apaga a L si lo envía el dueño (como en tu código original)
    archivoDeApagado: 'apagar.js',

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

    // Cerebro de IA de L (comando !ia y todo lo demás)
    ia: {
        // Clave gratuita de Gemini: créala en https://aistudio.google.com/apikey
        // Pégala aquí o usa la variable de entorno GEMINI_API_KEY.
        // Nunca la compartas en el grupo.
        claveApi: 'TU_CLAVE_DE_GEMINI',
        // Conversación, archivos, traducción, canciones, chistes, resumen
        modelo: 'gemini-2.5-flash',
        // Generación de imágenes (!imagen), con la misma clave
        modeloImagen: 'gemini-2.5-flash-image',
        // Voz para cantar/leer la canción (!cancion), con la misma clave
        modeloVoz: 'gemini-2.5-flash-preview-tts',
        voz: 'Kore'
    }
};
