'use strict';

const config = require('../config');
const logger = require('../logger');
const { textoAVoz } = require('../ai');
const { enviarAudioVoz, responderErrorIA } = require('../media');
const { esIntentoDeApagado, respuestaRechazo, normalizar } = require('../seguridad');

/**
 * Voz propia de L: !audio <texto> / !voz <texto>, o en lenguaje
 * natural: "L, mándame un audio diciendo hola grupo".
 * Cualquiera del grupo puede pedirlo. La voz es siempre la misma
 * (config.voz), joven y graciosa, en el idioma del texto.
 */

/** Genera y manda la nota de voz. Lanza error si el TTS no está. */
async function enviarAudioDiciendo(msg, texto) {
    const audio = await textoAVoz(texto);
    await enviarAudioVoz(msg, audio);
}

/**
 * Detecta pedidos naturales de audio y extrae qué debe decir.
 * Devuelve el texto, '' si pide audio sin decir qué, o null.
 */
function parsearPedidoAudio(textoCrudo) {
    const t = normalizar(textoCrudo);
    const pideAudio = /\b(audio|nota de voz|mensaje de voz)\b/.test(t)
        || /\bdilo en audio\b/.test(t)
        || /\b(habla|dilo) con tu voz\b/.test(t);
    if (!pideAudio) return null;
    // "...diciendo <texto>" / "...que diga <texto>" / "...di <texto>"
    const m = textoCrudo.match(/\b(?:diciendo|que diga|di|dime)(?:\s+|:\s*|"\s*)(.+)$/i);
    if (m && !/^(un|una|el|la)\s+(audio|nota)/i.test(m[1].trim())) {
        return m[1].replace(/^["“]|["”]$/g, '').trim();
    }
    return '';
}

module.exports = {
    nombre: 'audio',
    descripcion: 'L manda una nota de voz con su voz. Ejemplo: !audio hola grupo, ya llegué (también !voz)',
    soloDueno: false,
    parsearPedidoAudio,
    enviarAudioDiciendo,
    async ejecutar(client, msg, args, contexto) {
        let texto = args.join(' ').trim();
        if (!texto && msg.hasQuotedMsg) {
            const citado = await msg.getQuotedMessage().catch(() => null);
            texto = (citado?.body || '').trim();
        }
        if (!texto) {
            await msg.reply(`Dime qué digo. Ejemplo: ${config.prefijo}audio hola grupo, ya llegué 🎙️`);
            return;
        }
        // Nadie usa la voz de L para trucos de apagado
        if (!contexto.esDueno && esIntentoDeApagado(texto)) {
            await msg.reply(respuestaRechazo());
            return;
        }
        try {
            await enviarAudioDiciendo(msg, texto.slice(0, 600));
        } catch (err) {
            logger.warn(`${config.nombre} (audio): ${err.message}`);
            if (err.message.includes('Falta la clave')) {
                await responderErrorIA(msg, err);
            } else {
                await msg.reply('Mi voz no está disponible ahorita 🎙️ Puede que el modelo de voz de Gemini no esté activo para la clave. Te lo escribo: ' + texto.slice(0, 300));
            }
        }
    }
};
