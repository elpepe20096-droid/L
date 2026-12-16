'use strict';

const logger = require('../logger');
const config = require('../config');

/**
 * Apagado profesional por etapas:
 * 1. Deja de aceptar comandos nuevos.
 * 2. Cierra la sesión del navegador de forma limpia.
 * 3. Termina el proceso con código 0.
 * Si algo se cuelga, fuerza la salida después de 10 segundos.
 */
class GestorApagado {
    constructor(client) {
        this.client = client;
        this.apagando = false;
    }

    get estaApagando() {
        return this.apagando;
    }

    // codigo 0 = apagado intencional (dueño): el watchdog NO revive a L.
    // codigo 1 = caída: el watchdog (PM2 / iniciar.sh) lo levanta de nuevo.
    async apagar(motivo, codigo = 0) {
        if (this.apagando) return;
        this.apagando = true;

        logger.info(`${config.nombre}: iniciando apagado (${motivo}).`);

        // Red de seguridad: si el cierre limpio se cuelga, salir a la fuerza.
        const salidaForzada = setTimeout(() => {
            logger.error(`${config.nombre}: el cierre tardó demasiado, salida forzada.`);
            process.exit(1);
        }, 10000);
        salidaForzada.unref();

        try {
            await this.client.destroy();
            logger.info(`${config.nombre}: sesión cerrada limpiamente.`);
        } catch (err) {
            logger.error(`${config.nombre}: error al cerrar la sesión: ${err.message}`);
        }

        clearTimeout(salidaForzada);
        logger.info(`${config.nombre}: apagado completo.`);
        process.exit(codigo);
    }
}

module.exports = GestorApagado;
