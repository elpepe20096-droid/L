'use strict';

const config = require('../config');
const { destino, avisarSinGrupo } = require('./destino');
const { redactar, recordar } = require('../ai');
const { responderErrorIA } = require('../media');

module.exports = {
    nombre: 'escribe',
    descripcion: 'Solo Felipe: L inventa y escribe un mensaje en el grupo sobre un tema. Ejemplo: !escribe saluda y pregunta por el partido',
    soloDueno: true,
    async ejecutar(client, msg, args) {
        const tema = args.join(' ').trim();
        if (!tema) {
            await msg.reply(`Dime sobre qué escribo. Ejemplo: ${config.prefijo}escribe pregunta quién va a jugar hoy`);
            return;
        }
        const grupo = destino(msg);
        if (!grupo) return avisarSinGrupo(msg);
        try {
            const mensaje = await redactar(tema);
            await client.sendMessage(grupo, mensaje);
            recordar(grupo, 'L', mensaje);
            if (msg.from !== grupo) await msg.reply(`✅ Ya escribí en el grupo: "${mensaje}"`);
        } catch (err) {
            await responderErrorIA(msg, err);
        }
    }
};
