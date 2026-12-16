'use strict';

const config = require('../config');
const { grupoDestino } = require('../espontaneo');

/**
 * A dónde escribe L por orden de Felipe: el grupo configurado en
 * config.js (grupoId) o, si el comando se usa dentro de un grupo,
 * ese mismo grupo.
 */
function destino(msg) {
    return grupoDestino() || (msg.from.endsWith('@g.us') ? msg.from : null);
}

async function avisarSinGrupo(msg) {
    await msg.reply(
        'Todavía no sé a qué grupo escribir. Entra al grupo y escribe ' +
        `${config.prefijo}idgrupo, luego pega ese id en src/config.js donde dice grupoId.`
    );
}

module.exports = { destino, avisarSinGrupo };
