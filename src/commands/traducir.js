'use strict';

const config = require('../config');
const { traducir } = require('../ai');
const { responderErrorIA } = require('../media');

module.exports = {
    nombre: 'traducir',
    descripcion: 'Traduce a cualquier idioma. Ejemplo: !traducir inglés hola, ¿cómo estás?',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        const [idioma, ...resto] = args;
        let texto = resto.join(' ').trim();
        // También sirve responder a un mensaje: !traducir inglés
        if (!texto && msg.hasQuotedMsg) {
            const citado = await msg.getQuotedMessage().catch(() => null);
            texto = (citado?.body || '').trim();
        }
        if (!idioma || !texto) {
            await msg.reply(`Uso: ${config.prefijo}traducir <idioma> <texto>. Ejemplo: ${config.prefijo}traducir japonés gracias por todo`);
            return;
        }
        try {
            const resultado = await traducir(idioma, texto);
            await msg.reply(resultado);
        } catch (err) {
            await responderErrorIA(msg, err);
        }
    }
};
