'use strict';

const config = require('../config');
const logger = require('../logger');
const comandos = require('../commands');
const { preguntar } = require('../ai');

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

/**
 * Procesa cada mensaje entrante:
 * - Archivo de apagado enviado por el dueño -> apagado seguro.
 * - Comandos con prefijo -> se ejecutan con permisos y anti-spam.
 * Todo lo demás se ignora en silencio.
 */
async function manejarMensaje(client, msg, apagado) {
    if (apagado.estaApagando) return;
    // De la propia cuenta solo se aceptan comandos (!apagar, !ping...).
    // Así L no se responde a sí mismo ni entra en bucle con su IA.
    if (msg.fromMe && !(msg.body || '').trim().startsWith(config.prefijo)
        && !msg.hasMedia) return;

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

    const texto = (msg.body || '').trim();

    // Como Alonzo/Fredi: si en el grupo nombran a L, L responde con su IA.
    // Ejemplos: "L, ¿qué opinas?", "oye L", "pregúntale a L".
    const nombranAL = /(^|[\s,;:¡!¿?@])L(?=$|[\s,;:¡!¿?.])/i.test(texto);
    if (!msg.fromMe && !texto.startsWith(config.prefijo) && nombranAL) {
        const remitente = remitenteDe(msg);
        const ahora = Date.now();
        const anterior = ultimoUso.get(remitente) || 0;
        if (ahora - anterior < config.enfriamientoMs) return;
        ultimoUso.set(remitente, ahora);
        const contacto = await msg.getContact().catch(() => null);
        const nombre = contacto?.pushname || contacto?.name || 'Alguien';
        try {
            const respuesta = await preguntar(msg.from, nombre, texto);
            await msg.reply(respuesta);
        } catch (err) {
            logger.error(`${config.nombre} (IA): ${err.message}`);
            if (err.message.includes('Falta la clave')) {
                await msg.reply('Mi cerebro de IA aún no está conectado. Felipe, pon la clave de Gemini en config.js.');
            } else {
                await msg.reply('Mi cerebro falló un momento. Inténtalo de nuevo.');
            }
        }
        return;
    }

    if (!texto.startsWith(config.prefijo)) return;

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
    const ahora = Date.now();
    const anterior = ultimoUso.get(remitente) || 0;
    if (ahora - anterior < config.enfriamientoMs) return;
    ultimoUso.set(remitente, ahora);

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
