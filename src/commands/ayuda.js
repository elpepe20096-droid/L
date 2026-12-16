'use strict';

const config = require('../config');

module.exports = {
    nombre: 'ayuda',
    descripcion: 'Muestra la lista de comandos disponibles.',
    soloDueno: false,
    async ejecutar(client, msg, args, contexto) {
        const lineas = [...new Set(contexto.comandos.values())] // sin duplicar alias (!voz = !audio)
            .filter((cmd) => !cmd.soloDueno || contexto.esDueno)
            .map((cmd) => `${config.prefijo}${cmd.nombre} — ${cmd.descripcion}`);
        await msg.reply(
            `Soy ${config.nombre}. Estos son mis comandos:\n\n${lineas.join('\n')}`
        );
    }
};
