'use strict';

module.exports = {
    nombre: 'idgrupo',
    descripcion: 'Solo Felipe: muestra el id de este chat, para ponerlo en config.js (grupoId).',
    soloDueno: true,
    async ejecutar(client, msg) {
        await msg.reply(
            `El id de este chat es:\n${msg.from}\n\n` +
            'Pégalo en src/config.js donde dice grupoId y L sabrá a qué grupo escribir con !di y !escribe.'
        );
    }
};
