'use strict';

const config = require('../config');
const { analizarArchivo } = require('../ai');
const { nombreDe, obtenerMedia, tamanoMB, responderErrorIA } = require('../media');

module.exports = {
    nombre: 'leer',
    descripcion: 'Lee un archivo (foto, PDF, audio, texto). Mándalo con !leer o responde a uno con !leer <pregunta>.',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        const encontrado = await obtenerMedia(msg);
        if (!encontrado) {
            await msg.reply(`Mándame un archivo con ${config.prefijo}leer en el texto, o responde a un archivo con ${config.prefijo}leer y tu pregunta. Yo lo leo, pero nunca lo ejecuto.`);
            return;
        }
        const { media } = encontrado;
        if (tamanoMB(media) > config.maxArchivoMB) {
            await msg.reply(`Ese archivo pesa más de ${config.maxArchivoMB} MB. Mándame uno más ligero y lo leo al instante.`);
            return;
        }
        const pregunta = args.join(' ').trim();
        await msg.reply('📂 Leyendo tu archivo...');
        try {
            const nombre = await nombreDe(msg);
            const respuesta = await analizarArchivo(msg.from, nombre, media, pregunta);
            await msg.reply(respuesta);
        } catch (err) {
            await responderErrorIA(msg, err);
        }
    }
};
