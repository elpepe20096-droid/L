'use strict';

const fs = require('fs');
const path = require('path');
const config = require('./config');
const logger = require('./logger');

/**
 * Utilidades de archivos y stickers de L.
 * L lee archivos, pero NUNCA los ejecuta.
 */

/**
 * Media listo para enviar: { mimetype, data (base64), filename }.
 * Antes venía de whatsapp-web.js; ahora es una clase local con la
 * misma forma, que el adaptador de Baileys sabe enviar.
 */
class MessageMedia {
    constructor(mimetype, data, filename) {
        this.mimetype = mimetype;
        this.data = data;
        this.filename = filename;
    }

    static fromFilePath(ruta) {
        const ext = path.extname(ruta).toLowerCase();
        const mimetypes = {
            '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
            '.webp': 'image/webp', '.gif': 'image/gif', '.mp4': 'video/mp4',
            '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
            '.pdf': 'application/pdf', '.txt': 'text/plain'
        };
        return new MessageMedia(
            mimetypes[ext] || 'application/octet-stream',
            fs.readFileSync(ruta).toString('base64'),
            path.basename(ruta)
        );
    }
}

/** Nombre visible de quien escribió, para hablarle por su nombre. */
async function nombreDe(msg) {
    const contacto = await msg.getContact().catch(() => null);
    return contacto?.pushname || contacto?.name || 'Alguien';
}

/**
 * Descarga el archivo del mensaje o del mensaje citado (reply).
 * Devuelve { media, mensaje } o null si no hay archivo.
 */
async function obtenerMedia(msg) {
    if (msg.hasMedia) {
        const media = await msg.downloadMedia().catch(() => null);
        if (media) return { media, mensaje: msg };
    }
    if (msg.hasQuotedMsg) {
        const citado = await msg.getQuotedMessage().catch(() => null);
        if (citado && citado.hasMedia) {
            const media = await citado.downloadMedia().catch(() => null);
            if (media) return { media, mensaje: citado };
        }
    }
    return null;
}

/** Tamaño aproximado en MB de un media en base64. */
function tamanoMB(media) {
    return (media.data.length * 3) / 4 / (1024 * 1024);
}

/** Envía un media {data, mimetype, filename} como respuesta. */
async function enviarMedia(msg, media, opciones = {}) {
    const adjunto = new MessageMedia(media.mimetype, media.data, media.filename);
    return msg.reply(adjunto, undefined, opciones);
}

/** Envía un audio como nota de voz (PTT); si WhatsApp no lo acepta
 *  en ese formato, lo manda como archivo de audio normal. */
async function enviarAudioVoz(msg, media) {
    const adjunto = new MessageMedia(media.mimetype, media.data, media.filename);
    try {
        return await msg.reply(adjunto, undefined, { sendAudioAsVoice: true });
    } catch (err) {
        logger.warn(`${config.nombre}: nota de voz rechazada (${err.message}), va como audio.`);
        return msg.reply(adjunto);
    }
}

/** Envía una imagen como sticker de WhatsApp. */
async function enviarSticker(msg, media) {
    const adjunto = new MessageMedia(media.mimetype, media.data, media.filename);
    return msg.reply(adjunto, undefined, {
        sendMediaAsSticker: true,
        stickerAuthor: 'L',
        stickerName: 'L'
    });
}

/**
 * Sticker de texto: dibuja el texto en un SVG y lo convierte a PNG
 * con sharp (dependencia opcional). Si sharp no está instalado,
 * lanza un error claro.
 */
async function stickerDeTexto(texto) {
    let sharp;
    try {
        sharp = require('sharp');
    } catch {
        throw new Error('Falta la dependencia sharp. Corre: npm install');
    }
    const limpio = texto.slice(0, 60);
    const palabras = limpio.split(/\s+/);
    const lineas = [];
    let linea = '';
    for (const palabra of palabras) {
        if ((linea + ' ' + palabra).trim().length > 14 && linea) {
            lineas.push(linea.trim());
            linea = palabra;
        } else {
            linea += ' ' + palabra;
        }
    }
    if (linea.trim()) lineas.push(linea.trim());
    const visibles = lineas.slice(0, 5);
    const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const tspans = visibles
        .map((l, i) => `<tspan x="256" dy="${i === 0 ? 0 : 64}">${escapar(l)}</tspan>`)
        .join('');
    const yInicial = 256 - ((visibles.length - 1) * 64) / 2;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
  <rect width="512" height="512" rx="64" fill="#111827"/>
  <text x="256" y="${yInicial}" font-family="DejaVu Sans, Arial, sans-serif" font-size="52" font-weight="bold" fill="#f9fafb" text-anchor="middle" dominant-baseline="middle">${tspans}</text>
  <text x="256" y="468" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" fill="#9ca3af" text-anchor="middle">— L</text>
</svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    return { data: png.toString('base64'), mimetype: 'image/png', filename: 'sticker-L.png' };
}

/**
 * De vez en cuando, L acompaña su respuesta con un sticker elegido
 * de la carpeta stickers/ (imágenes tuyas). Si la carpeta está
 * vacía, no hace nada.
 */
async function quizasSticker(msg) {
    try {
        if (Math.random() > config.probabilidadSticker) return;
        const carpeta = path.join(process.cwd(), config.carpetaStickers);
        if (!fs.existsSync(carpeta)) return;
        const archivos = fs.readdirSync(carpeta)
            .filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
        if (!archivos.length) return;
        const elegido = archivos[Math.floor(Math.random() * archivos.length)];
        const media = MessageMedia.fromFilePath(path.join(carpeta, elegido));
        await msg.reply(media, undefined, {
            sendMediaAsSticker: true,
            stickerAuthor: 'L',
            stickerName: 'L'
        });
    } catch (err) {
        logger.warn(`${config.nombre}: no se pudo mandar sticker: ${err.message}`);
    }
}

/** Mensaje amable cuando falta la clave o la IA falla. */
async function responderErrorIA(msg, err) {
    logger.error(`${config.nombre} (IA): ${err.message}`);
    if (err.message.includes('Falta la clave')) {
        await msg.reply('Mi cerebro de IA aún no está conectado. Felipe, pon la clave de Gemini en src/config.js (ia.claveApi).');
    } else {
        await msg.reply('Mi cerebro falló un momento. Inténtalo de nuevo en un momento.');
    }
}

module.exports = {
    MessageMedia,
    nombreDe,
    obtenerMedia,
    tamanoMB,
    enviarMedia,
    enviarAudioVoz,
    enviarSticker,
    stickerDeTexto,
    quizasSticker,
    responderErrorIA
};
