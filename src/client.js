'use strict';

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const config = require('./config');
const logger = require('./logger');
const GestorApagado = require('./handlers/shutdown');
const { manejarMensaje } = require('./handlers/messageHandler');
const espontaneo = require('./espontaneo');

/**
 * Crea el cliente de WhatsApp de L y conecta todos sus eventos:
 * QR, autenticación, listo, desconexión (con reconexión) y mensajes.
 */
function crearCliente() {
    const client = new Client({
        authStrategy: new LocalAuth({ clientId: 'l-bot' }),
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    const apagado = new GestorApagado(client);
    let intentosReconexion = 0;

    client.on('qr', (qr) => {
        qrcode.generate(qr, { small: true });
        logger.info(`${config.nombre}: escanea el código QR con tu WhatsApp.`);
    });

    client.on('authenticated', () => {
        intentosReconexion = 0;
        logger.info(`${config.nombre}: sesión autenticada.`);
    });

    client.on('auth_failure', (msg) => {
        logger.error(`${config.nombre}: falló la autenticación: ${msg}`);
        apagado.apagar('error de autenticación');
    });

    client.on('ready', () => {
        logger.info(`${config.nombre} conectado y listo. Prefijo de comandos: ${config.prefijo}`);
        espontaneo.iniciar(client);

        if (config.apagadoAutomaticoAlAbrir) {
            logger.info(`${config.nombre}: apagado automático activado, se apaga en ${config.segundosAntesDeApagar} segundos.`);
            setTimeout(
                () => apagado.apagar('apagado automático al abrir'),
                config.segundosAntesDeApagar * 1000
            );
        }
    });

    client.on('disconnected', async (reason) => {
        logger.warn(`${config.nombre} desconectado: ${reason}`);

        if (!config.reconectar || apagado.estaApagando) {
            await apagado.apagar('desconexión', 1);
            return;
        }

        intentosReconexion++;
        if (intentosReconexion > config.maxIntentosReconexion) {
            logger.error(`${config.nombre}: se acabaron los intentos de reconexión.`);
            await apagado.apagar('sin reconexión', 1);
            return;
        }

        const esperaSegundos = Math.min(5 * intentosReconexion, 30);
        logger.info(`${config.nombre}: reconectando en ${esperaSegundos} segundos (intento ${intentosReconexion}/${config.maxIntentosReconexion})...`);
        setTimeout(() => {
            client.initialize().catch((err) => {
                logger.error(`${config.nombre}: error al reconectar: ${err.message}`);
            });
        }, esperaSegundos * 1000);
    });

    // 'message' = mensajes de otros. 'message_create' incluye los
    // tuyos (fromMe), necesarios para que tu !apagar funcione si L
    // corre en tu propio número.
    client.on('message_create', (msg) => {
        if (!msg.fromMe) return;
        manejarMensaje(client, msg, apagado).catch((err) => {
            logger.error(`${config.nombre}: error procesando un mensaje propio: ${err.message}`);
        });
    });

    client.on('message', (msg) => {
        manejarMensaje(client, msg, apagado).catch((err) => {
            logger.error(`${config.nombre}: error procesando un mensaje: ${err.message}`);
        });
    });

    return { client, apagado };
}

module.exports = { crearCliente };
