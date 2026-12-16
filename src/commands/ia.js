'use strict';

const { preguntar } = require('../ai');
const logger = require('../logger');
const config = require('../config');

module.exports = {
    nombre: 'ia',
    descripcion: 'Habla con L. Ejemplo: !ia ¿qué opinas de esto?',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        const pregunta = args.join(' ').trim();
        if (!pregunta) {
            await msg.reply(`Pregúntame algo. Ejemplo: ${config.prefijo}ia ¿cuál es la probabilidad de que llueva hoy?`);
            return;
        }

        const contacto = await msg.getContact().catch(() => null);
        const nombre = contacto?.pushname || contacto?.name || 'Alguien';

        try {
            const respuesta = await preguntar(msg.from, nombre, pregunta);
            await msg.reply(respuesta);
        } catch (err) {
            logger.error(`${config.nombre} (IA): ${err.message}`);
            if (err.message.includes('Falta la clave')) {
                await msg.reply('Mi cerebro de IA aún no está conectado. Felipe, pon la clave de Gemini en config.js.');
            } else {
                await msg.reply('Mi cerebro falló un momento. Inténtalo de nuevo.');
            }
        }
    }
};
