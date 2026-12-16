'use strict';

const config = require('../config');
const logger = require('../logger');
const { generarImagen } = require('../ai');
const { enviarMedia, nombreDe } = require('../media');

/** Genera y envía una imagen; también lo usa el handler por lenguaje natural. */
async function enviarImagenGenerada(msg, descripcion) {
    await msg.reply('🎨 Generando tu imagen...');
    const media = await generarImagen(descripcion);
    await enviarMedia(msg, media, { caption: `🎨 ${descripcion}` });
}

module.exports = {
    nombre: 'imagen',
    descripcion: 'Genera y manda una imagen. Ejemplo: !imagen un gato detective con sombrero',
    soloDueno: false,
    enviarImagenGenerada,
    async ejecutar(client, msg, args) {
        const descripcion = args.join(' ').trim();
        if (!descripcion) {
            await msg.reply(`Dime qué imagen quieres. Ejemplo: ${config.prefijo}imagen un robot tomando café en la luna`);
            return;
        }
        try {
            await enviarImagenGenerada(msg, descripcion);
        } catch (err) {
            logger.error(`${config.nombre} (imagen): ${err.message}`);
            if (err.message.includes('Falta la clave')) {
                await msg.reply('Mi cerebro de IA aún no está conectado. Felipe, pon la clave de Gemini en src/config.js (ia.claveApi).');
            } else {
                await msg.reply('No pude generar esa imagen. Puede que el modelo de imágenes no esté disponible para esta clave todavía, o que la descripción no se permita. Prueba con otra descripción.');
            }
        }
    }
};
