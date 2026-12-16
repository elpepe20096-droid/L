'use strict';

const http = require('http');
const logger = require('./logger');

/**
 * Servidor mínimo de salud para la nube (Render exige un puerto HTTP).
 * Solo arranca si existe process.env.PORT; en tu compu no hace nada.
 * No expone el QR ni ningún dato: solo responde que L está vivo.
 */
function iniciarServidorSalud() {
    const puerto = process.env.PORT;
    if (!puerto) return null;

    const servidor = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('L está vivo 🤙\n');
    });

    servidor.listen(puerto, () => {
        logger.info(`Servidor de salud escuchando en el puerto ${puerto}.`);
    });
    servidor.on('error', (err) => {
        logger.warn(`Servidor de salud: ${err.message}`);
    });
    return servidor;
}

module.exports = { iniciarServidorSalud };
