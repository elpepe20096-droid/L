'use strict';

const config = require('../config');
const logger = require('../logger');
const { letraCancion, textoAVoz } = require('../ai');
const { enviarMedia, responderErrorIA } = require('../media');

module.exports = {
    nombre: 'cancion',
    descripcion: 'Crea una canción original (letra y voz). Ejemplo: !cancion reggaetón sobre el grupo boblox',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        const tema = args.join(' ').trim();
        if (!tema) {
            await msg.reply(`Dime el tema o estilo. Ejemplo: ${config.prefijo}cancion balada sobre un detective que nunca duerme`);
            return;
        }
        await msg.reply('🎵 Componiendo tu canción...');
        let letra;
        try {
            letra = await letraCancion(tema);
            await msg.reply(letra);
        } catch (err) {
            await responderErrorIA(msg, err);
            return;
        }
        // Audio con la voz de Gemini, misma clave. Si el modelo de voz
        // no está disponible, la letra ya quedó enviada y avisamos claro.
        try {
            const audio = await textoAVoz(letra, { estilo: 'Lee esto con ritmo y energía, como cantando suave, en el idioma del texto:', filename: 'cancion-de-L.wav' });
            await enviarMedia(msg, audio, { caption: '🎤 L cantando (voz de IA)' });
        } catch (err) {
            logger.warn(`${config.nombre} (canción): sin audio: ${err.message}`);
            await msg.reply('La letra está lista 🎵. El audio cantado necesita que el modelo de voz de Gemini esté disponible para tu clave; por ahora no pude generarlo, pero la canción es tuya.');
        }
    }
};
