'use strict';

const config = require('../config');
const logger = require('../logger');

/**
 * Spam con cariño, solo dentro del grupo:
 *   "L envíale 67 veces 67 a Bianca"
 *   "L spam 67 67 a Bianca"
 *   "!spam 67 67 @Bianca"
 * L manda UN solo mensaje con el texto repetido y menciona a la
 * persona (así le llega la notificación y no parece spam de verdad
 * ante WhatsApp). La persona tiene que ser integrante del grupo:
 * nunca manda a gente de fuera ni por privado.
 */

// Último spam por persona y grupo, para el enfriamiento largo
const ultimoSpam = new Map();

const UNIDADES = {
    cero: 0, uno: 1, una: 1, un: 1, dos: 2, tres: 3, cuatro: 4,
    cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
    once: 11, doce: 12, trece: 13, catorce: 14, quince: 15,
    dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23,
    veinticuatro: 24, veinticinco: 25, veintiseis: 26,
    veintisiete: 27, veintiocho: 28, veintinueve: 29
};
const DECENAS = {
    treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60,
    setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100
};

/** Quita acentos y pasa a minúsculas, para comparar nombres. */
function normalizar(texto) {
    return (texto || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

/** "67", "sesenta y siete", "cien" -> número. NaN si no entiende. */
function numeroDe(texto) {
    const limpio = normalizar(texto);
    if (/^\d+$/.test(limpio)) return parseInt(limpio, 10);
    if (UNIDADES[limpio] !== undefined) return UNIDADES[limpio];
    if (DECENAS[limpio] !== undefined) return DECENAS[limpio];
    const partes = limpio.split(/\s+y\s+/);
    if (partes.length === 2
        && DECENAS[partes[0]] !== undefined
        && UNIDADES[partes[1]] !== undefined) {
        return DECENAS[partes[0]] + UNIDADES[partes[1]];
    }
    return NaN;
}

// Un número en dígitos o en palabras: 67 / sesenta y siete / cien
const NUMERO = String.raw`(\d+|(?:treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)(?:\s+y\s+(?:uno|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?|cero|uno|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciséis|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiuno|veintidós|veintidos|veintitrés|veintitres|veinticuatro|veinticinco|veintiséis|veintiseis|veintisiete|veintiocho|veintinueve|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento)`;
const VERBO = String.raw`(?:envíale|enviale|mándale|mandale|envía|envia|manda|spameale|spamea|spam)`;

const PATRONES = [
    // "envíale 67 veces 67 a Bianca" / "spam 67 veces 67 a Bianca"
    new RegExp(String.raw`\b${VERBO}\s+${NUMERO}\s+veces\s+(.+?)\s+a\s+@?(.+?)\s*[.!]*$`, 'i'),
    // "envíale a Bianca 67 veces 67"
    new RegExp(String.raw`\b${VERBO}\s+a\s+@?(.+?)\s+${NUMERO}\s+veces\s+(.+?)\s*[.!]*$`, 'i'),
    // "spam 67 67 a Bianca" / "envíale 67 67 a Bianca" (sin "veces")
    new RegExp(String.raw`\b${VERBO}\s+${NUMERO}\s+(.+?)\s+a\s+@?(.+?)\s*[.!]*$`, 'i'),
    // "!spam 67 67 @Bianca" / "!spam 67 veces 67 @Bianca"
    new RegExp(String.raw`\b${VERBO}\s+${NUMERO}\s+(?:veces\s+)?(.+?)\s+@(.+?)\s*[.!]*$`, 'i')
];

/**
 * Lee una orden de spam en lenguaje natural.
 * Devuelve { veces, texto, nombreObjetivo } o null si no es una orden.
 */
function parsearOrdenSpam(textoCrudo) {
    const texto = (textoCrudo || '').trim();
    for (let i = 0; i < PATRONES.length; i++) {
        const m = texto.match(PATRONES[i]);
        if (!m) continue;
        let veces;
        let repetido;
        let objetivo;
        if (i === 1) {
            objetivo = m[1];
            veces = numeroDe(m[2]);
            repetido = m[3];
        } else {
            veces = numeroDe(m[1]);
            repetido = m[2];
            objetivo = m[3];
        }
        repetido = repetido.trim().replace(/^["“]|["”]$/g, '').trim();
        objetivo = objetivo.trim().replace(/@\d{5,}/g, '').trim();
        if (!Number.isFinite(veces) || veces < 1 || !repetido) continue;
        return { veces, texto: repetido, nombreObjetivo: objetivo };
    }
    return null;
}

/** Nombre visible de un contacto del grupo. */
async function nombreParticipante(client, participante) {
    const contacto = await client
        .getContactById(participante.id._serialized)
        .catch(() => null);
    return contacto?.pushname || contacto?.name || contacto?.shortName || '';
}

/**
 * Busca a la persona entre los integrantes del grupo.
 * Devuelve { participante, nombre } o { error: 'no-esta' | 'ambiguo', nombres }.
 */
async function buscarObjetivo(client, msg, chat, nombreObjetivo) {
    const participantes = chat.participants || [];

    // Si la orden trae una mención real (@Bianca tocando su nombre),
    // esa manda: es la persona exacta, si está en el grupo.
    const mencionados = (msg.mentionedIds || [])
        .map((id) => (typeof id === 'string' ? id : id?._serialized))
        .filter(Boolean);
    if (mencionados.length === 1) {
        const participante = participantes.find(
            (p) => p.id._serialized === mencionados[0]
        );
        if (participante) {
            return {
                participante,
                nombre: await nombreParticipante(client, participante)
            };
        }
        return { error: 'no-esta', nombres: [] };
    }

    const buscado = normalizar(nombreObjetivo);
    if (!buscado) return { error: 'no-esta', nombres: [] };

    const conNombre = [];
    for (const participante of participantes) {
        const nombre = await nombreParticipante(client, participante);
        if (nombre) conNombre.push({ participante, nombre });
    }

    const exactos = conNombre.filter((c) => normalizar(c.nombre) === buscado);
    const parciales = exactos.length
        ? exactos
        : conNombre.filter((c) => {
            const n = normalizar(c.nombre);
            return n.startsWith(buscado) || n.includes(buscado)
                || buscado.includes(n);
        });

    if (parciales.length === 1) return parciales[0];
    if (parciales.length > 1) {
        return { error: 'ambiguo', nombres: parciales.map((c) => c.nombre) };
    }
    return { error: 'no-esta', nombres: [] };
}

/**
 * Ejecuta la orden de spam: solo en grupo, solo a integrantes,
 * un solo mensaje con mención, con tope y enfriamiento.
 */
async function ejecutarSpam(client, msg, orden) {
    const limites = config.spam || {};
    const maxRepeticiones = limites.maxRepeticiones || 100;
    const enfriamientoMs = limites.enfriamientoMs ?? 60000;
    const maxCaracteres = limites.maxCaracteresTexto || 100;

    if (!msg.from.endsWith('@g.us')) {
        await msg.reply(
            'Eso solo lo hago dentro del grupo, bro, y solo a gente del grupo. 😅'
        );
        return;
    }

    if (orden.texto.length > maxCaracteres) {
        await msg.reply(
            `Ese texto está muy largo para repetirlo (máximo ${maxCaracteres} caracteres).`
        );
        return;
    }

    const remitente = msg.author || msg.from;
    const clave = `${msg.from}|${remitente}`;
    const ahora = Date.now();
    const anterior = ultimoSpam.get(clave) || 0;
    if (ahora - anterior < enfriamientoMs) {
        const faltan = Math.ceil((enfriamientoMs - (ahora - anterior)) / 1000);
        await msg.reply(
            `Calma, bro 😂 Espera ${faltan} segundos antes de pedir otro spam.`
        );
        return;
    }

    const chat = await msg.getChat().catch(() => null);
    if (!chat || !chat.isGroup) {
        await msg.reply('Eso solo lo hago dentro del grupo, bro. 😅');
        return;
    }

    const objetivo = await buscarObjetivo(client, msg, chat, orden.nombreObjetivo);
    if (objetivo.error === 'ambiguo') {
        await msg.reply(
            `Hay más de uno que se parece a "${orden.nombreObjetivo}": ` +
            `${objetivo.nombres.join(', ')}. ¿A cuál de ellos?`
        );
        return;
    }
    if (objetivo.error) {
        await msg.reply(
            `"${orden.nombreObjetivo}" no está en este grupo, bro. ` +
            'Solo le mando spam a integrantes del grupo.'
        );
        return;
    }

    const idObjetivo = objetivo.participante.id._serialized;
    const numeroObjetivo = objetivo.participante.id.user;
    if (client.info?.wid?._serialized === idObjetivo) {
        await msg.reply('¿Spam a mí mismo? Jaja, paso. 😂');
        return;
    }

    const veces = Math.min(orden.veces, maxRepeticiones);
    const lineas = [`@${numeroObjetivo}`];
    for (let i = 0; i < veces; i++) lineas.push(orden.texto);
    if (orden.veces > maxRepeticiones) {
        lineas.push(`(te lo dejo en ${maxRepeticiones}, que es el máximo, bro 😅)`);
    }

    await client.sendMessage(msg.from, lineas.join('\n'), {
        mentions: [idObjetivo]
    });
    ultimoSpam.set(clave, ahora);
    logger.info(
        `${config.nombre}: spam de ${veces} x "${orden.texto}" ` +
        `para ${objetivo.nombre || idObjetivo} en ${msg.from}.`
    );
}

module.exports = {
    nombre: 'spam',
    descripcion:
        `Repite un texto mencionando a alguien del grupo (máx. ` +
        `${(config.spam && config.spam.maxRepeticiones) || 100}). ` +
        'Ejemplo: !spam 67 67 @Bianca — o di: "L envíale 67 veces 67 a Bianca"',
    soloDueno: false,
    parsearOrdenSpam,
    ejecutarSpam,
    async ejecutar(client, msg, args) {
        // !spam 67 67 @Bianca  /  !spam 67 veces 67 a Bianca
        const resto = args.join(' ').trim();
        const orden = parsearOrdenSpam(`spam ${resto}`)
            || parsearOrdenSpam(`envíale ${resto}`);
        if (!orden) {
            await msg.reply(
                'Úsalo así: !spam 67 67 @Bianca\n' +
                'O dime: "L envíale 67 veces 67 a Bianca". ' +
                'Solo funciona en el grupo y con gente del grupo.'
            );
            return;
        }
        await ejecutarSpam(client, msg, orden);
    }
};
