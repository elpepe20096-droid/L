'use strict';

const config = require('./config');
const logger = require('./logger');
const { mensajeEspontaneo, recordar } = require('./ai');

/**
 * Modo espontáneo: cuando Felipe lo activa (!espontaneo on), L
 * escribe solo en el grupo de vez en cuando, como un amigo más.
 * Ritmo muy bajo y solo de día, para no ser spam.
 * Viene apagado por defecto.
 */

let activo = config.espontaneo?.activo === true;
let ultimoMensaje = 0;
let temporizador = null;

function estaActivo() {
    return activo;
}

function activar(valor) {
    activo = valor === true;
    logger.info(`${config.nombre}: modo espontáneo ${activo ? 'activado' : 'desactivado'}.`);
    return activo;
}

/** Grupo destino: el configurado, o null si falta configurarlo. */
function grupoDestino() {
    return config.grupoId || null;
}

async function quizasEscribir(client) {
    try {
        if (!activo) return;
        const grupo = grupoDestino();
        if (!grupo) return;
        const ahora = new Date();
        const hora = ahora.getHours();
        const { desdeHora = 9, hastaHora = 21, cadaHoras = 4 } = config.espontaneo || {};
        if (hora < desdeHora || hora >= hastaHora) return;
        if (Date.now() - ultimoMensaje < cadaHoras * 60 * 60 * 1000) return;
        // Aunque toque, no siempre: que se sienta natural, no un reloj.
        if (Math.random() < 0.5) return;

        const mensaje = await mensajeEspontaneo(grupo);
        await client.sendMessage(grupo, mensaje);
        recordar(grupo, 'L', mensaje);
        ultimoMensaje = Date.now();
        logger.info(`${config.nombre}: mensaje espontáneo en el grupo.`);
    } catch (err) {
        logger.warn(`${config.nombre}: mensaje espontáneo falló: ${err.message}`);
    }
}

/** Arranca la revisión periódica (cada 30 minutos). */
function iniciar(client) {
    if (temporizador) return;
    temporizador = setInterval(() => quizasEscribir(client), 30 * 60 * 1000);
    if (temporizador.unref) temporizador.unref();
}

module.exports = { iniciar, activar, estaActivo, grupoDestino };
