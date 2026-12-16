'use strict';

const config = require('../config');
const espontaneo = require('../espontaneo');

module.exports = {
    nombre: 'espontaneo',
    descripcion: 'Solo Felipe: !espontaneo on/off — L escribe solo en el grupo de vez en cuando.',
    soloDueno: true,
    async ejecutar(client, msg, args) {
        const opcion = (args[0] || '').toLowerCase();
        if (opcion === 'on') {
            espontaneo.activar(true);
            await msg.reply(
                `✅ Modo espontáneo activado. Escribiré en el grupo de vez en cuando ` +
                `(cada ${config.espontaneo.cadaHoras} horas como mínimo, solo de día). ` +
                `Apágalo con ${config.prefijo}espontaneo off.`
            );
        } else if (opcion === 'off') {
            espontaneo.activar(false);
            await msg.reply('✅ Modo espontáneo desactivado. Solo escribo cuando me lo ordenes.');
        } else {
            await msg.reply(
                `Modo espontáneo: ${espontaneo.estaActivo() ? 'activado' : 'desactivado'}. ` +
                `Usa ${config.prefijo}espontaneo on o ${config.prefijo}espontaneo off.`
            );
        }
    }
};
