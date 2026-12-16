'use strict';

const fs = require('fs');
const path = require('path');

const carpetaLogs = path.join(__dirname, '..', 'logs');
const archivoLog = path.join(carpetaLogs, 'l-bot.log');

if (!fs.existsSync(carpetaLogs)) {
    fs.mkdirSync(carpetaLogs, { recursive: true });
}

function marcaDeTiempo() {
    return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function escribir(nivel, mensaje) {
    const linea = `[${marcaDeTiempo()}] [${nivel}] ${mensaje}`;
    console.log(linea);
    fs.appendFile(archivoLog, linea + '\n', () => {});
}

module.exports = {
    info: (mensaje) => escribir('INFO', mensaje),
    warn: (mensaje) => escribir('WARN', mensaje),
    error: (mensaje) => escribir('ERROR', mensaje)
};
