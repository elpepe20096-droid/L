'use strict';

const config = require('../config');
const logger = require('../logger');
const { obtenerMedia, enviarSticker, stickerDeTexto } = require('../media');

module.exports = {
    nombre: 'sticker',
    descripcion: 'Convierte una imagen en sticker, o crea uno de texto: !sticker qué buena jugada',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        const texto = args.join(' ').trim();
        try {
            // 1) Imagen enviada o citada -> sticker
            const encontrado = await obtenerMedia(msg);
            if (encontrado && (encontrado.media.mimetype || '').startsWith('image/')) {
                await enviarSticker(msg, encontrado.media);
                return;
            }
            // 2) Texto -> sticker de texto
            if (texto) {
                const media = await stickerDeTexto(texto);
                await enviarSticker(msg, media);
                return;
            }
            await msg.reply(`Mándame una imagen con ${config.prefijo}sticker, responde a una imagen con ${config.prefijo}sticker, o escribe ${config.prefijo}sticker <texto> y te hago uno de texto.`);
        } catch (err) {
            logger.error(`${config.nombre} (sticker): ${err.message}`);
            await msg.reply(err.message.includes('sharp')
                ? 'Para stickers de texto falta instalar una dependencia: corre npm install en la carpeta de L y vuelve a intentar.'
                : 'No pude crear ese sticker. Prueba con otra imagen.');
        }
    }
};
