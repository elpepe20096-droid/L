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
        // La nube gratuita es lenta: sin esto la espera de inicio
        // vence a los 30s ("Waiting failed: 30000ms exceeded").
        authTimeoutMs: 180000,
        qrMaxRetries: 0,
        puppeteer: {
            headless: true,
            protocolTimeout: 180000,
            timeout: 120000,
            // En la nube (Render/Docker) se usa el Chromium del sistema
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-gpu',
                '--no-first-run'
            ]
        }
    });

    const apagado = new GestorApagado(client);
    let intentosReconexion = 0;

    let codigoPedido = false;
    client.on('qr', async (qr) => {
        qrcode.generate(qr, { small: true });
        logger.info(`${config.nombre}: escanea el código QR con tu WhatsApp.`);

        // Vinculación con código: ideal si solo tienes el teléfono
        // (no puedes escanear un QR que está en tu propia pantalla).
        // En WhatsApp: Dispositivos vinculados -> Vincular dispositivo
        // -> Vincular con el número de teléfono, y escribes el código.
        const usarCodigo = process.env.VINCULAR_CON_CODIGO === '1';
        const numero = (config.numeroDueno || '').replace('@c.us', '');
        if (usarCodigo && !codigoPedido && /^\d{10,15}$/.test(numero)
            && typeof client.requestPairingCode === 'function') {
            codigoPedido = true;
            try {
                // WhatsApp rechaza pedir el código demasiado seguido
                // o justo al salir el QR: esperar y pedir una vez.
                await new Promise((r) => setTimeout(r, 5000));
                const codigo = await client.requestPairingCode(numero, true);
                logger.info('==================================================');
                logger.info(`${config.nombre}: TU CÓDIGO DE VINCULACIÓN ES: ${codigo}`);
                logger.info('En WhatsApp: Dispositivos vinculados -> Vincular');
                logger.info('dispositivo -> Vincular con el número de teléfono.');
                logger.info('==================================================');
            } catch (err) {
                logger.warn(`${config.nombre}: no se pudo pedir el código de vinculación: ${err && err.message ? err.message : err}`);
                // Reintentar recién en un QR posterior, no en cada ciclo.
                setTimeout(() => { codigoPedido = false; }, 90000);
            }
        }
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
