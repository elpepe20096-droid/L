'use strict';

const config = require('../config');
const logger = require('../logger');
const { fraseCorrecta } = require('../seguridad');

module.exports = {
    nombre: 'apagar',
    descripcion: 'Apaga a L de forma segura. Solo el dueño.',
    soloDueno: true,
    async ejecutar(client, msg, args, contexto) {
        // Si Felipe configuró una frase secreta, hay que incluirla:
        //   !apagar <frase secreta>
        // Sin frase configurada, basta ser el dueño (verificado por
        // número en el handler; nadie más llega hasta aquí).
        if (!fraseCorrecta((args || []).join(' '))) {
            logger.warn(`${config.nombre} (seguridad): !apagar del dueño sin la frase secreta.`);
            await msg.reply('Casi, bro 🔒 Te falta la frase secreta: escribe !apagar seguido de tu frase.');
            return;
        }
        logger.info(`${config.nombre}: apagado solicitado por el dueño.`);
        await msg.reply(`Entendido. ${config.nombre} se apaga ahora. 👋`);
        await contexto.apagado.apagar('comando del dueño');
    }
};
