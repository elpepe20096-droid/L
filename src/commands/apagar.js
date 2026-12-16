'use strict';

const config = require('../config');
const logger = require('../logger');

module.exports = {
    nombre: 'apagar',
    descripcion: 'Apaga a L de forma segura. Solo el dueño.',
    soloDueno: true,
    async ejecutar(client, msg, args, contexto) {
        logger.info(`${config.nombre}: apagado solicitado por el dueño.`);
        await msg.reply(`Entendido. ${config.nombre} se apaga ahora. 👋`);
        await contexto.apagado.apagar('comando del dueño');
    }
};
