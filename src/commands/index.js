'use strict';

const ping = require('./ping');
const ayuda = require('./ayuda');
const info = require('./info');
const estado = require('./estado');
const dado = require('./dado');
const apagar = require('./apagar');
const ia = require('./ia');

/** Registro central de comandos: nombre -> comando. */
const comandos = new Map();
for (const comando of [ping, ayuda, info, estado, dado, apagar, ia]) {
    comandos.set(comando.nombre, comando);
}

module.exports = comandos;
