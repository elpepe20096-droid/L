'use strict';

const { resumen } = require('../ai');
const { responderErrorIA } = require('../media');

module.exports = {
    nombre: 'resumen',
    descripcion: 'Resume la conversación reciente del chat.',
    soloDueno: false,
    async ejecutar(client, msg) {
        try {
            const resultado = await resumen(msg.from);
            await msg.reply(resultado || 'Todavía no hay suficiente conversación para resumir. Hablen un poco y me preguntan de nuevo.');
        } catch (err) {
            await responderErrorIA(msg, err);
        }
    }
};
