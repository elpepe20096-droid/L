'use strict';

/**
 * L — Bot de WhatsApp grado profesional.
 * Punto de entrada: crea el cliente, maneja señales del sistema
 * (Ctrl+C, cierre del servidor) y arranca la conexión.
 */

const config = require('./config');
const logger = require('./logger');
const { crearCliente } = require('./client');
const { iniciarServidorSalud } = require('./salud');

async function main() {
    logger.info(`Iniciando a ${config.nombre}...`);

    if (config.numeroDueno === 'TU_NUMERO@c.us') {
        logger.warn('Falta tu número: corre `npm run setup` para guardar tus datos en el .env local.');
    }

    iniciarServidorSalud();

    const { client, apagado } = crearCliente();

    // Apagado limpio si cierras la terminal o el servidor detiene el proceso
    process.on('SIGINT', () => apagado.apagar('Ctrl+C'));
    process.on('SIGTERM', () => apagado.apagar('señal del sistema'));

    // Que un error inesperado no deje el proceso colgado
    process.on('unhandledRejection', (err) => {
        logger.error(`Error no controlado: ${err && err.message ? err.message : err}`);
    });

    await client.initialize();
    logger.info(`${config.nombre}: conexión en curso, esperando el QR o la sesión guardada.`);
}

main().catch((err) => {
    logger.error(`Error fatal al iniciar: ${err.message}`);
    process.exit(1);
});
