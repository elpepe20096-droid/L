'use strict';

const config = require('../config');

module.exports = {
    nombre: 'info',
    descripcion: 'Información sobre L.',
    soloDueno: false,
    async ejecutar(client, msg) {
        await msg.reply(
            `Soy ${config.nombre}, un bot de WhatsApp grado profesional.\n` +
            `Escribe ${config.prefijo}ayuda para ver lo que puedo hacer.`
        );
    }
};
