'use strict';

const config = require('../config');
const logger = require('../logger');
const comandos = require('../commands');
const { preguntar, analizarArchivo, recordar } = require('../ai');
const { nombreDe, tamanoMB, quizasSticker, responderErrorIA } = require('../media');
const { enviarImagenGenerada } = require('../commands/imagen');
const { parsearOrdenSpam, ejecutarSpam } = require('../commands/spam');

// Último comando por persona, para el anti-spam
const ultimoUso = new Map();

let contadorComandos = 0;

function remitenteDe(msg) {
    // En grupos, msg.author es quien escribió; en chats privados, msg.from.
    return msg.author || msg.from;
}

function esDueno(msg) {
    // msg.fromMe = escrito desde la cuenta donde corre L (tu propio
    // número si escaneaste el QR con tu WhatsApp). Sin esto, tu
    // !apagar nunca llegaba: el handler ignoraba tus mensajes.
    return msg.fromMe === true || remitenteDe(msg) === config.numeroDueno;
}

/** Anti-spam: true si la persona puede usar a L ahora. */
function puedeUsar(msg) {
    const remitente = remitenteDe(msg);
    const ahora = Date.now();
    const anterior = ultimoUso.get(remitente) || 0;
    if (ahora - anterior < config.enfriamientoMs) return false;
    ultimoUso.set(remitente, ahora);
    return true;
}

const NOMBRAN_A_L = /(^|[\s,;:¡!¿?@])L(?=$|[\s,;:¡!¿?.])/i;
// "L, mándame una imagen de un gato" / "L dibuja un robot"
const PIDE_IMAGEN = /\b(imagen|foto|dibujo|dibuja|dibújame|genera|mándame|mandame|envíame|enviame|hazme|crea)\b[^.]*\b(imagen|foto|dibujo)\b|\bdibuja\b/i;

/**
 * Procesa cada mensaje entrante:
 * - Archivo de apagado enviado por el dueño -> apagado seguro.
 * - Archivo con texto que nombra a L -> L lo lee (nunca lo ejecuta).
 * - Si nombran a L -> responde con su IA (o manda una imagen si la piden).
 * - Comandos con prefijo -> se ejecutan con permisos y anti-spam.
 * - Reacciona 😂 a mensajes muy graciosos.
 */
async function manejarMensaje(client, msg, apagado) {
    if (apagado.estaApagando) return;
    // De la propia cuenta solo se aceptan comandos (!apagar, !ping...).
    // Así L no se responde a sí mismo ni entra en bucle con su IA.
    if (msg.fromMe && !(msg.body || '').trim().startsWith(config.prefijo)
        && !msg.hasMedia) return;

    const texto = (msg.body || '').trim();

    // Archivo de apagado (solo si lo envía el dueño)
    if (msg.hasMedia && esDueno(msg)) {
        try {
            const media = await msg.downloadMedia();
            if (media && media.filename === config.archivoDeApagado) {
                logger.info(`${config.nombre}: archivo de apagado recibido del dueño.`);
                await msg.reply(`Archivo ${config.archivoDeApagado} detectado. ${config.nombre} se apaga. 👋`);
                await apagado.apagar('archivo de apagado del dueño');
                return;
            }
        } catch (err) {
            logger.warn(`${config.nombre}: no se pudo descargar el archivo: ${err.message}`);
        }
    }

    // Archivo acompañado de texto que nombra a L (y no es un comando):
    // L lo abre y lo lee. Ejemplo: foto con texto "L, ¿qué dice aquí?"
    if (msg.hasMedia && !msg.fromMe && !texto.startsWith(config.prefijo) && NOMBRAN_A_L.test(texto)) {
        if (!puedeUsar(msg)) return;
        try {
            const media = await msg.downloadMedia();
            if (!media) return;
            if (tamanoMB(media) > config.maxArchivoMB) {
                await msg.reply(`Ese archivo pesa más de ${config.maxArchivoMB} MB. Mándame uno más ligero y lo leo al instante.`);
                return;
            }
            const nombre = await nombreDe(msg);
            const respuesta = await analizarArchivo(msg.from, nombre, media, texto);
            await msg.reply(respuesta);
        } catch (err) {
            await responderErrorIA(msg, err);
        }
        return;
    }

    // Como Alonzo/Fredi: si en el grupo nombran a L, L responde con su IA.
    // Ejemplos: "L, ¿qué opinas?", "oye L", "L, mándame una imagen de un gato".
    if (!msg.fromMe && !texto.startsWith(config.prefijo) && NOMBRAN_A_L.test(texto)) {
        if (!puedeUsar(msg)) return;
        try {
            // Orden de spam: "L envíale 67 veces 67 a Bianca".
            // Cualquiera del grupo puede pedirlo; solo a integrantes.
            const ordenSpam = parsearOrdenSpam(texto);
            if (ordenSpam) {
                await ejecutarSpam(client, msg, ordenSpam);
                return;
            }
            if (PIDE_IMAGEN.test(texto)) {
                const descripcion = texto
                    .replace(NOMBRAN_A_L, ' ')
                    .replace(/\b(mándame|mandame|envíame|enviame|hazme|genera|crea|dibuja|dibújame|una|un|imagen|foto|dibujo|de)\b/gi, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();
                await enviarImagenGenerada(msg, descripcion || texto);
                return;
            }
            const nombre = await nombreDe(msg);
            const respuesta = await preguntar(msg.from, nombre, texto);
            await msg.reply(respuesta);
            await quizasSticker(msg);
        } catch (err) {
            await responderErrorIA(msg, err);
        }
        return;
    }

    if (!texto.startsWith(config.prefijo)) {
        // Memoria para contexto y !resumen + reacción a lo gracioso.
        if (!msg.fromMe && texto) {
            const nombre = await nombreDe(msg).catch(() => 'Alguien');
            recordar(msg.from, 'usuario', `${nombre}: ${texto}`);
            if (config.reaccionar && /(😂|🤣|jajaja|jsjsjs)/i.test(texto) && Math.random() < 0.5) {
                await msg.react('😂').catch(() => {});
            }
        }
        return;
    }

    const [nombreCrudo, ...args] = texto.slice(config.prefijo.length).split(/\s+/);
    const comando = comandos.get((nombreCrudo || '').toLowerCase());
    if (!comando) return;

    const remitente = remitenteDe(msg);
    const dueno = esDueno(msg);

    if (comando.soloDueno && !dueno) {
        logger.warn(`${config.nombre}: ${remitente} intentó usar ${config.prefijo}${comando.nombre} sin permiso.`);
        await msg.reply('Ese comando es solo para mi dueño. 🔒');
        return;
    }

    // Anti-spam: un comando cada cierto tiempo por persona
    if (!puedeUsar(msg)) return;

    contadorComandos++;
    logger.info(`${config.nombre}: comando ${config.prefijo}${comando.nombre} de ${remitente}.`);

    try {
        await comando.ejecutar(client, msg, args, {
            comandos,
            esDueno: dueno,
            apagado,
            contadorComandos
        });
    } catch (err) {
        logger.error(`${config.nombre}: error en ${config.prefijo}${comando.nombre}: ${err.message}`);
        await msg.reply('Algo salió mal ejecutando ese comando. Inténtalo de nuevo.').catch(() => {});
    }
}

module.exports = { manejarMensaje };
