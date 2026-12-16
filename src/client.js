'use strict';

/**
 * Transporte de WhatsApp de L con Baileys (@whiskeysockets/baileys).
 *
 * Antes L usaba whatsapp-web.js, que abre un Chromium completo; en el
 * plan gratuito de Render eso se quedaba colgado cargando. Baileys
 * habla directo con WhatsApp por WebSocket: sin navegador, liviano.
 *
 * Este archivo es un adaptador: expone la misma interfaz que el resto
 * de L ya conoce (eventos message/message_create/ready/authenticated/
 * disconnected, client.sendMessage, msg.reply/react/downloadMedia/
 * getQuotedMessage/getContact/getChat, ids tipo 123@c.us y grupos
 * 123@g.us), así comandos y handlers no cambian.
 */

const { EventEmitter } = require('events');
const path = require('path');

const config = require('./config');
const logger = require('./logger');
const GestorApagado = require('./handlers/shutdown');
const { manejarMensaje } = require('./handlers/messageHandler');
const espontaneo = require('./espontaneo');

/* ------------------------------------------------------------------ */
/* Conversión de ids                                                    */
/* Baileys: 123@s.whatsapp.net / 123@g.us / 123@lid                     */
/* L (clásico): 123@c.us / 123@g.us                                     */
/* ------------------------------------------------------------------ */

/** Id clásico de L -> JID de Baileys. */
function aJidBaileys(id) {
    const s = String(id || '');
    if (s.endsWith('@c.us')) return `${s.slice(0, -5)}@s.whatsapp.net`;
    return s; // @g.us, @lid, @s.whatsapp.net ya están bien
}

/** JID de Baileys -> id clásico de L (@c.us). @lid se queda @lid. */
function aIdClasico(jid) {
    const s = String(jid || '');
    if (s.endsWith('@s.whatsapp.net')) {
        // Quitar el sufijo de dispositivo: 123:4@s.whatsapp.net
        return `${s.slice(0, -15).split(':')[0]}@c.us`;
    }
    return s;
}

/** Usuario (número) de un id clásico o JID, sin servidor ni dispositivo. */
function usuarioDe(id) {
    return String(id || '').split('@')[0].split(':')[0];
}

/**
 * Id clásico del remitente/chat prefiriendo el número de teléfono:
 * si Baileys manda un @lid pero trae el alterno (remoteJidAlt /
 * participantAlt / phoneNumber), se usa el número. Así la detección
 * del dueño por número sigue funcionando con LIDs.
 */
function idClasicoPreferido(jid, alterno) {
    if (alterno && String(alterno).endsWith('@s.whatsapp.net')) {
        return aIdClasico(alterno);
    }
    return aIdClasico(jid);
}

/* ------------------------------------------------------------------ */
/* Extracción de contenido de un mensaje de Baileys                     */
/* ------------------------------------------------------------------ */

const ENVOLTORIOS = [
    'ephemeralMessage',
    'viewOnceMessage',
    'viewOnceMessageV2',
    'viewOnceMessageV2Extension',
    'documentWithCaptionMessage',
    'editedMessage'
];

/** Desenvuelve mensajes efímeros / de una sola vista / editados. */
function desenvolver(mensaje) {
    let actual = mensaje || {};
    for (let i = 0; i < 5; i++) {
        const clave = ENVOLTORIOS.find((k) => actual[k]?.message);
        if (!clave) break;
        actual = actual[clave].message;
    }
    return actual;
}

const TIPOS_MEDIA = {
    imageMessage: 'image',
    videoMessage: 'video',
    audioMessage: 'audio',
    documentMessage: 'document',
    stickerMessage: 'sticker'
};

/**
 * Lee un proto.Message y devuelve lo que L necesita:
 * { tipo, cuerpo, media (nodo proto o null), contexto }
 * tipo sigue los nombres de whatsapp-web.js: chat, image, video,
 * audio, ptt, document, sticker, location, contact_card, unknown.
 */
function extraerContenido(mensajeCrudo) {
    const mensaje = desenvolver(mensajeCrudo);
    const claves = Object.keys(mensaje);

    for (const [clave, tipo] of Object.entries(TIPOS_MEDIA)) {
        if (mensaje[clave]) {
            const nodo = mensaje[clave];
            return {
                tipo: clave === 'audioMessage' && nodo.ptt ? 'ptt' : tipo,
                cuerpo: nodo.caption || '',
                media: nodo,
                claveMedia: clave,
                contexto: nodo.contextInfo || null
            };
        }
    }
    if (typeof mensaje.conversation === 'string') {
        return { tipo: 'chat', cuerpo: mensaje.conversation, media: null, contexto: null };
    }
    if (mensaje.extendedTextMessage) {
        const nodo = mensaje.extendedTextMessage;
        return {
            tipo: 'chat',
            cuerpo: nodo.text || '',
            media: null,
            contexto: nodo.contextInfo || null
        };
    }
    if (mensaje.locationMessage || mensaje.liveLocationMessage) {
        const nodo = mensaje.locationMessage || mensaje.liveLocationMessage;
        return { tipo: 'location', cuerpo: nodo.name || nodo.address || '', media: null, contexto: nodo.contextInfo || null };
    }
    if (mensaje.contactMessage || mensaje.contactsArrayMessage) {
        const nodo = mensaje.contactMessage || mensaje.contactsArrayMessage;
        return { tipo: 'contact_card', cuerpo: nodo.displayName || '', media: null, contexto: nodo.contextInfo || null };
    }
    // Reacciones, protocolos, encuestas, etc.: sin cuerpo útil para L.
    return { tipo: 'unknown', cuerpo: '', media: null, contexto: null, claves };
}

/** Extensión típica según mimetype, para nombrar descargas. */
function extensionDe(mimetype) {
    const mapa = {
        'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
        'image/gif': 'gif', 'video/mp4': 'mp4', 'audio/ogg': 'ogg',
        'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav',
        'application/pdf': 'pdf', 'text/plain': 'txt'
    };
    if (mapa[mimetype]) return mapa[mimetype];
    const sub = String(mimetype || '').split('/')[1] || 'bin';
    return sub.replace(/[^a-z0-9]/gi, '') || 'bin';
}

/* ------------------------------------------------------------------ */
/* Cliente adaptador                                                    */
/* ------------------------------------------------------------------ */

class ClienteBaileys extends EventEmitter {
    constructor() {
        super();
        this.sock = null;
        this.info = null; // { wid: { user, _serialized }, pushname }
        this.contactos = new Map(); // id clásico/@lid -> contacto clásico
        this.vistos = new Set(); // claves de mensajes ya procesados
        this.conectando = false;
        this.destruido = false;
        this.codigoPedido = false;
    }

    /* ---------------- contactos ---------------- */

    guardarContacto(jid, datos = {}) {
        if (!jid) return;
        const clasico = idClasicoPreferido(jid, datos.phoneNumber || datos.alterno);
        const anterior = this.contactos.get(clasico) || {};
        const contacto = {
            ...anterior,
            pushname: datos.notify || datos.pushname || anterior.pushname || '',
            name: datos.name || anterior.name || '',
            shortName: datos.verifiedName || anterior.shortName || '',
            number: usuarioDe(clasico),
            id: { user: usuarioDe(clasico), _serialized: clasico }
        };
        this.contactos.set(clasico, contacto);
        if (datos.lid) this.contactos.set(datos.lid, contacto);
        if (String(jid).endsWith('@lid')) this.contactos.set(jid, contacto);
        return contacto;
    }

    async getContactById(id) {
        const clasico = aIdClasico(id);
        return this.contactos.get(clasico) || this.contactos.get(id) || {
            pushname: '',
            name: '',
            shortName: '',
            number: usuarioDe(clasico),
            id: { user: usuarioDe(clasico), _serialized: clasico }
        };
    }

    /* ---------------- envío ---------------- */

    /**
     * client.sendMessage(chatId, contenido, opciones)
     * contenido: texto o media { mimetype, data (base64), filename }.
     * opciones: { mentions: [ids clásicos], caption, sendAudioAsVoice,
     *             sendMediaAsSticker }
     * Devuelve un mensaje enviado con .edit(texto) (lo usa !ping).
     */
    async sendMessage(chatId, contenido, opciones = {}) {
        if (!this.sock) throw new Error('L aún no está conectado a WhatsApp.');
        const jid = aJidBaileys(chatId);
        const menciones = (opciones.mentions || []).map(aJidBaileys);
        let carga;

        if (typeof contenido === 'string') {
            carga = { text: contenido };
            if (menciones.length) carga.mentions = menciones;
        } else if (contenido && typeof contenido === 'object' && contenido.data) {
            const buffer = Buffer.from(contenido.data, 'base64');
            const mimetype = contenido.mimetype || 'application/octet-stream';
            if (opciones.sendMediaAsSticker) {
                carga = { sticker: buffer };
            } else if (mimetype.startsWith('image/')) {
                carga = { image: buffer, mimetype, caption: opciones.caption || undefined };
            } else if (mimetype.startsWith('video/')) {
                carga = { video: buffer, mimetype, caption: opciones.caption || undefined };
            } else if (mimetype.startsWith('audio/')) {
                carga = {
                    audio: buffer,
                    mimetype,
                    ptt: opciones.sendAudioAsVoice === true
                };
                // Baileys no manda caption en audios; si la hay, va aparte.
                if (opciones.caption) {
                    const enviado = await this.sock.sendMessage(jid, carga, opciones._baileys || {});
                    await this.sock.sendMessage(jid, { text: opciones.caption }).catch(() => {});
                    return this.envolverEnviado(jid, enviado);
                }
            } else {
                carga = {
                    document: buffer,
                    mimetype,
                    fileName: contenido.filename || `archivo.${extensionDe(mimetype)}`,
                    caption: opciones.caption || undefined
                };
            }
            if (menciones.length) carga.mentions = menciones;
        } else {
            throw new Error('Contenido no soportado para enviar.');
        }

        const enviado = await this.sock.sendMessage(jid, carga, opciones._baileys || {});
        return this.envolverEnviado(jid, enviado);
    }

    envolverEnviado(jid, enviado) {
        const cliente = this;
        return {
            id: enviado?.key?.id,
            async edit(texto) {
                if (!enviado?.key) throw new Error('No se puede editar este mensaje.');
                return cliente.sock.sendMessage(jid, { text: texto, edit: enviado.key });
            }
        };
    }

    /* ---------------- mensajes entrantes ---------------- */

    /** Convierte un mensaje crudo de Baileys al formato que L conoce. */
    adaptarMensaje(crudo) {
        const cliente = this;
        const clave = crudo.key || {};
        const esGrupo = String(clave.remoteJid || '').endsWith('@g.us');
        const from = idClasicoPreferido(clave.remoteJid, clave.remoteJidAlt);
        const author = esGrupo
            ? idClasicoPreferido(clave.participant, clave.participantAlt)
            : undefined;
        const contenido = extraerContenido(crudo.message);
        const contexto = contenido.contexto || {};
        const citadoCrudo = contexto.quotedMessage || null;

        if (crudo.pushName && (author || from)) {
            this.guardarContacto(author || from, { notify: crudo.pushName });
        }

        const msg = {
            body: contenido.cuerpo || '',
            from,
            author,
            fromMe: clave.fromMe === true,
            hasMedia: contenido.media !== null,
            type: contenido.tipo,
            hasQuotedMsg: citadoCrudo !== null,
            mentionedIds: (contexto.mentionedJid || []).map((j) => aIdClasico(j)),
            timestamp: Number(crudo.messageTimestamp) || Math.floor(Date.now() / 1000),
            pushName: crudo.pushName || '',
            _crudo: crudo,

            async reply(respuesta, chatId, opciones = {}) {
                return cliente.sendMessage(chatId || from, respuesta, {
                    ...opciones,
                    _baileys: { quoted: crudo }
                });
            },

            async react(emoji) {
                if (!cliente.sock) throw new Error('L aún no está conectado.');
                return cliente.sock.sendMessage(aJidBaileys(from), {
                    react: { text: emoji, key: clave }
                });
            },

            async downloadMedia() {
                if (!contenido.media) return null;
                const { downloadMediaMessage } = require('@whiskeysockets/baileys');
                const buffer = await downloadMediaMessage(
                    crudo,
                    'buffer',
                    {},
                    {
                        logger: undefined,
                        reuploadRequest: cliente.sock
                            ? cliente.sock.updateMediaMessage.bind(cliente.sock)
                            : undefined
                    }
                );
                const mimetype = contenido.media.mimetype || 'application/octet-stream';
                return {
                    mimetype,
                    data: Buffer.from(buffer).toString('base64'),
                    filename: contenido.media.fileName
                        || `archivo.${extensionDe(mimetype)}`
                };
            },

            async getQuotedMessage() {
                if (!citadoCrudo) return null;
                const participante = contexto.participant || clave.participant;
                return cliente.adaptarMensaje({
                    key: {
                        remoteJid: clave.remoteJid,
                        remoteJidAlt: clave.remoteJidAlt,
                        id: contexto.stanzaId,
                        participant: participante,
                        participantAlt: contexto.participantAlt,
                        fromMe: cliente.info
                            ? usuarioDe(participante) === cliente.info.wid.user
                            : false
                    },
                    message: citadoCrudo,
                    messageTimestamp: crudo.messageTimestamp
                });
            },

            async getContact() {
                const id = author || from;
                const contacto = await cliente.getContactById(id);
                if (!contacto.pushname && crudo.pushName) {
                    contacto.pushname = crudo.pushName;
                }
                return contacto;
            },

            async getChat() {
                if (!esGrupo) {
                    return { isGroup: false, id: { _serialized: from }, participants: [] };
                }
                if (!cliente.sock) throw new Error('L aún no está conectado.');
                const meta = await cliente.sock.groupMetadata(clave.remoteJid);
                const participants = (meta.participants || []).map((p) => {
                    const clasico = idClasicoPreferido(p.id, p.phoneNumber);
                    // Guardar nombre para que getContactById lo encuentre
                    // (el comando de spam busca integrantes por nombre).
                    cliente.guardarContacto(clasico, {
                        notify: p.notify,
                        name: p.name,
                        verifiedName: p.verifiedName,
                        lid: p.lid
                    });
                    return {
                        id: { user: usuarioDe(clasico), _serialized: clasico },
                        isAdmin: p.admin === 'admin' || p.admin === 'superadmin' || p.isAdmin === true,
                        isSuperAdmin: p.admin === 'superadmin' || p.isSuperAdmin === true
                    };
                });
                return {
                    isGroup: true,
                    id: { _serialized: from },
                    name: meta.subject || '',
                    participants
                };
            }
        };
        return msg;
    }

    procesarEntrantes(evento) {
        if (evento.type !== 'notify') return; // ignorar historial (append)
        for (const crudo of evento.messages || []) {
            try {
                const clave = crudo.key || {};
                const jid = clave.remoteJid || '';
                if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) continue;
                if (!crudo.message) continue;
                const huella = `${jid}|${clave.id}`;
                if (clave.id && this.vistos.has(huella)) continue;
                if (clave.id) {
                    this.vistos.add(huella);
                    if (this.vistos.size > 500) {
                        this.vistos.delete(this.vistos.values().next().value);
                    }
                }
                const msg = this.adaptarMensaje(crudo);
                // Reacciones/protocolos sin cuerpo ni media no le sirven a L
                if (msg.type === 'unknown' && !msg.body && !msg.hasMedia) continue;
                this.emit(msg.fromMe ? 'message_create' : 'message', msg);
            } catch (err) {
                logger.warn(`${config.nombre}: mensaje entrante no procesado: ${err.message}`);
            }
        }
    }

    /* ---------------- conexión ---------------- */

    async initialize() {
        if (this.sock || this.conectando) return;
        this.conectando = true;
        this.destruido = false;
        this.codigoPedido = false;
        try {
            const baileys = require('@whiskeysockets/baileys');
            const makeWASocket = baileys.default || baileys.makeWASocket;
            const { useMultiFileAuthState, DisconnectReason } = baileys;

            const carpetaAuth = path.join(process.cwd(), '.baileys_auth');
            const { state, saveCreds } = await useMultiFileAuthState(carpetaAuth);

            let version;
            try {
                ({ version } = await baileys.fetchLatestBaileysVersion());
            } catch { /* sin red para eso: Baileys usa su versión incluida */ }

            const sock = makeWASocket({
                auth: state,
                version,
                printQRInTerminal: false,
                browser: ['L', 'Chrome', '1.0'],
                syncFullHistory: false,
                markOnlineOnConnect: false,
                getMessage: async () => undefined
            });
            this.sock = sock;

            sock.ev.on('creds.update', saveCreds);

            sock.ev.on('contacts.upsert', (contactos) => {
                for (const c of contactos || []) this.guardarContacto(c.id, c);
            });
            sock.ev.on('contacts.update', (contactos) => {
                for (const c of contactos || []) {
                    if (c.id) this.guardarContacto(c.id, c);
                }
            });

            sock.ev.on('messages.upsert', (evento) => this.procesarEntrantes(evento));

            sock.ev.on('connection.update', async (actualizacion) => {
                const { connection, lastDisconnect, qr } = actualizacion;

                if (qr) {
                    this.emit('qr', qr);
                    await this.pedirCodigoVinculacion(sock, state);
                }

                if (connection === 'open') {
                    const yo = sock.user || {};
                    const numero = usuarioDe(yo.id);
                    this.info = {
                        wid: { user: numero, _serialized: `${numero}@c.us` },
                        pushname: yo.name || yo.notify || ''
                    };
                    this.emit('authenticated');
                    this.emit('ready');
                }

                if (connection === 'close') {
                    const codigo = lastDisconnect?.error?.output?.statusCode;
                    const razon = codigo === DisconnectReason.loggedOut
                        ? 'LOGOUT'
                        : `código ${codigo || 'desconocido'}`;
                    if (this.sock === sock) this.sock = null;
                    this.conectando = false;
                    if (!this.destruido) this.emit('disconnected', razon);
                }
            });
        } finally {
            if (!this.sock) this.conectando = false;
            else this.conectando = false;
        }
    }

    /** Código de vinculación de 8 caracteres, una vez por conexión. */
    async pedirCodigoVinculacion(sock, state) {
        const numero = (config.numeroDueno || '').replace('@c.us', '');
        const usarCodigo = process.env.VINCULAR_CON_CODIGO === '1'
            && /^\d{10,15}$/.test(numero);
        logger.info(`${config.nombre}: escanea el código QR con tu WhatsApp.`);
        if (!usarCodigo || this.codigoPedido || state.creds.registered) return;
        this.codigoPedido = true;
        try {
            const codigo = await sock.requestPairingCode(numero);
            logger.info('==================================================');
            logger.info(`${config.nombre}: TU CÓDIGO DE VINCULACIÓN ES: ${codigo}`);
            logger.info('En WhatsApp: Dispositivos vinculados -> Vincular');
            logger.info('dispositivo -> Vincular con el número de teléfono.');
            logger.info('==================================================');
            this.emit('code', codigo);
        } catch (err) {
            logger.warn(`${config.nombre}: no se pudo pedir el código de vinculación: ${err.message}`);
        }
    }

    async destroy() {
        this.destruido = true;
        const sock = this.sock;
        this.sock = null;
        if (sock) {
            try { sock.ev.removeAllListeners(); } catch { /* ya cerrado */ }
            try { sock.end(undefined); } catch { /* ya cerrado */ }
        }
    }
}

/**
 * Crea el cliente de L y conecta todos sus eventos:
 * QR/código, autenticación, listo, desconexión (con reconexión) y
 * mensajes. Misma lógica de antes; solo cambió el transporte.
 */
function crearCliente() {
    const client = new ClienteBaileys();
    const apagado = new GestorApagado(client);
    let intentosReconexion = 0;

    client.on('authenticated', () => {
        intentosReconexion = 0;
        logger.info(`${config.nombre}: sesión autenticada.`);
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

        // Sesión cerrada desde el teléfono: no reconectar en bucle.
        if (reason === 'LOGOUT') {
            logger.error(`${config.nombre}: sesión cerrada (LOGOUT). Borra la carpeta .baileys_auth y vuelve a vincular.`);
            await apagado.apagar('sesión cerrada', 1);
            return;
        }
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

module.exports = {
    crearCliente,
    ClienteBaileys,
    // Funciones puras, para pruebas
    aJidBaileys,
    aIdClasico,
    idClasicoPreferido,
    extraerContenido,
    desenvolver
};
