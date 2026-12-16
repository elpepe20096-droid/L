'use strict';

const { chiste } = require('../ai');
const { responderErrorIA } = require('../media');

module.exports = {
    nombre: 'chiste',
    descripcion: 'L cuenta un chiste. Ejemplo: !chiste de programadores',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        try {
            const resultado = await chiste(args.join(' ').trim());
            await msg.reply(resultado);
        } catch (err) {
            await responderErrorIA(msg, err);
        }
    }
};
