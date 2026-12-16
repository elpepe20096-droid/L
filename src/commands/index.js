'use strict';

const ping = require('./ping');
const ayuda = require('./ayuda');
const info = require('./info');
const estado = require('./estado');
const dado = require('./dado');
const apagar = require('./apagar');
const ia = require('./ia');
const leer = require('./leer');
const imagen = require('./imagen');
const cancion = require('./cancion');
const traducir = require('./traducir');
const sticker = require('./sticker');
const chiste = require('./chiste');
const resumen = require('./resumen');
const spam = require('./spam');
const di = require('./di');
const escribe = require('./escribe');
const idgrupo = require('./idgrupo');
const espontaneo = require('./espontaneo');
const audio = require('./audio');

/** Registro central de comandos: nombre -> comando. */
const comandos = new Map();
for (const comando of [
    ping, ayuda, info, estado, dado, ia,
    leer, imagen, cancion, traducir, sticker, chiste, resumen, spam,
    di, escribe, idgrupo, espontaneo, audio,
    apagar
]) {
    comandos.set(comando.nombre, comando);
}

// Alias: !voz es lo mismo que !audio
comandos.set('voz', audio);

module.exports = comandos;
