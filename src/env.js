'use strict';

/**
 * Cargador mínimo de .env (sin dependencias).
 * Lee el archivo .env de la raíz del proyecto y pone cada
 * CLAVE=valor en process.env, sin pisar variables que ya existan.
 * Ahí van los secretos (clave de Gemini, tu número): el .env es
 * solo tuyo, nunca se sube a GitHub (está en .gitignore).
 */

const fs = require('fs');
const path = require('path');

function parseEnv(contenido) {
    const valores = {};
    for (const lineaCruda of String(contenido || '').split(/\r?\n/)) {
        const linea = lineaCruda.trim();
        if (!linea || linea.startsWith('#')) continue;
        const igual = linea.indexOf('=');
        if (igual <= 0) continue;
        const clave = linea.slice(0, igual).trim().replace(/^export\s+/, '');
        let valor = linea.slice(igual + 1).trim();
        if ((valor.startsWith('"') && valor.endsWith('"'))
            || (valor.startsWith("'") && valor.endsWith("'"))) {
            valor = valor.slice(1, -1);
        }
        if (clave) valores[clave] = valor;
    }
    return valores;
}

function cargarEnv(ruta) {
    const archivo = ruta || path.join(__dirname, '..', '.env');
    let contenido;
    try {
        contenido = fs.readFileSync(archivo, 'utf8');
    } catch {
        return {}; // sin .env no pasa nada: se usan los valores de config.js
    }
    const valores = parseEnv(contenido);
    for (const [clave, valor] of Object.entries(valores)) {
        if (process.env[clave] === undefined) process.env[clave] = valor;
    }
    return valores;
}

cargarEnv();

module.exports = { parseEnv, cargarEnv };
