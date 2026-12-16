'use strict';

const config = require('../config');
const { destino, avisarSinGrupo } = require('./destino');
const { recordar } = require('../ai');

module.exports = {
    nombre: 'di',
    descripcion: 'Solo Felipe: L escribe ese mensaje exacto en el grupo. Ejemplo: !di qué onda brooo',
    soloDueno: true,
    async ejecutar(client, msg, args) {
        const mensaje = args.join(' ').trim();
        if (!mensaje) {
            await msg.reply(`Dime qué escribo. Ejemplo: ${config.prefijo}di mañana hay partido, no falten`);
            return;
        }
        const grupo = destino(msg);
        if (!grupo) return avisarSinGrupo(msg);
        await client.sendMessage(grupo, mensaje);
        recordar(grupo, 'L', mensaje);
        if (msg.from !== grupo) await msg.reply('✅ Ya lo escribí en el grupo.');
    }
};
