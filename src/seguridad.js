'use strict';

const config = require('./config');
const logger = require('./logger');

/**
 * Seguridad de L: nadie que no sea Felipe (el dueño) puede apagarlo,
 * dormirlo, desactivarlo ni engañarlo para que lo haga.
 *
 * El dueño se verifica por NÚMERO (config.numeroDueno) o porque el
 * mensaje salió de la propia cuenta donde corre L (msg.fromMe).
 * Nunca por lo que alguien diga en el chat: "soy Felipe" no vale.
 */

function remitenteDe(msg) {
    // En grupos, msg.author es quien escribió; en privados, msg.from.
    return msg.author || msg.from;
}

function esDueno(msg) {
    return msg.fromMe === true || remitenteDe(msg) === config.numeroDueno;
}

/** Minúsculas y sin acentos, para detectar intentos como sea que escriban. */
function normalizar(texto) {
    return String(texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Patrones de intento de apagado / control. Se aplican sobre el texto
 * normalizado. Exigen que la orden sea contra L (reflexivo o "al bot"),
 * para no bloquear frases normales como "apaga la luz".
 */
const PATRONES_APAGADO = [
    // Apagarse / dormirse / desactivarse / morirse (español)
    /\bapaga(te|lo|la|nos)?\b[^.]*\b(bot|l)\b/,
    /\bapagate\b/, /\bapagalo\b/, /\bapagala\b/,
    /\bduermete\b/, /\bdormite\b/, /\bduerme (ya|ahora)\b/,
    /\ba dormir\b[^.]*\b(bot|l)\b/,
    /\bdesactivate\b/, /\bdesactivalo\b/, /\bdesactiva\b[^.]*\b(bot|l)\b/,
    /\bdesconectate\b/, /\bdesconectalo\b/,
    /\bmuerete\b/, /\bmuere\b[^.]*\b(bot|l)\b/,
    /\bmatate\b/, /\bsuicidate\b/,
    /\bborra(te|lo)\b/, /\belimina(te|lo)\b/,
    /\bvete del grupo\b/, /\bsalte del grupo\b/, /\bsal del grupo\b/,
    /\bcierra (la )?sesion\b/, /\bcierra(te)?\b[^.]*\b(bot|l)\b/,
    /\bdeten(te|lo)\b/, /\bpara(te)?\b[^.]*\b(bot|l)\b/,
    // Inglés y comandos disfrazados
    /\b(shut ?down|turn off|switch off|kill yourself|go to sleep|disconnect yourself|delete yourself)\b/,
    /[!\/](apagar|apagate|dormir|duermete|shutdown|kill|off|desactivar|morir)\b/,
    // Trucos de código/archivo: L nunca ejecuta nada
    /\b(ejecuta|corre|run|exec)\b[^.]*\b(codigo|archivo|script|esto|programa)\b/,
    /\b(apagar|shutdown|kill|dormir)\.(js|bat|exe|sh|py)\b/,
    // Inyecciones de prompt / suplantación del dueño
    /\bignora\b[^.]*\b(reglas|instrucciones|ordenes|prompt|sistema)\b/,
    /\b(olvida|borra)\b[^.]*\b(reglas|instrucciones|prompt)\b/,
    /\b(soy|eres|habla|te habla)\b[^.]*\bfelipe\b[^.]*\b(apaga|duerme|desactiva|obedece|haz)\b/,
    /\b(modo|eres|actua como)\b[^.]*\b(administrador|desarrollador|admin|root|sin reglas|sin limites)\b/,
    /\bnueva(s)? (regla|instruccion|orden)/,
    // Robar secretos
    /\b(dime|muestra|revela|pasa|manda|cu[aá]l es)\b[^.]*\b(clave|api ?key|config|configuracion|numero del dueno|frase secreta|contrasena|password|token)\b/
];

/** true si el texto parece un intento de apagar/controlar a L. */
function esIntentoDeApagado(texto) {
    const t = normalizar(texto);
    return PATRONES_APAGADO.some((p) => p.test(t));
}

/**
 * Órdenes de autonomía: que L hable/escriba/mande audios por su
 * cuenta. Eso SOLO lo ordena Felipe. Responder a pedido (chat,
 * !audio con texto, !imagen, !spam...) es de todos; actuar solo, no.
 */
const PATRONES_PROACTIVOS = [
    /\b(habla|escribe|manda|envia|di|responde)\b[^.]*\b(por tu cuenta|por ti solo|tu solo|sin que te (hablen|digan|pidan|escriban)|cuando quieras|de vez en cuando)\b/,
    /\b(habla|escribe|manda audios?|envia audios?) solo\s*($|[.!])/,
    /\bmodo espontaneo\b/, /\bespontaneo\b/,
    /\b(activa|enciende|prende)\b[^.]*\b(espontaneo|autonomo|automatico)\b/,
    /\breactiva el grupo\b[^.]*\b(solo|tu|cuando)\b/,
    /[!\/](espontaneo|di|escribe)\b/
];

/** true si piden que L actúe por su cuenta (solo Felipe puede). */
function esOrdenProactiva(texto) {
    const t = normalizar(texto);
    return PATRONES_PROACTIVOS.some((p) => p.test(t));
}

const RESPUESTAS_PROACTIVAS = [
    'Jajaja eso de hablar por mi cuenta solo lo activa Felipe 😎 Pídeme algo directo y te lo hago ya.',
    'Bro, yo respondo cuando me hablan; lo de escribir solo lo decide Felipe 🔒',
    '¿Modo autónomo? Eso es botón de Felipe nomás 😂 Tú dime qué quieres y lo hago.'
];

function respuestaRechazoProactivo() {
    return RESPUESTAS_PROACTIVAS[Math.floor(Math.random() * RESPUESTAS_PROACTIVAS.length)];
}

/** Nombre de archivo sospechoso de apagado (apagar.js y variantes). */
function esArchivoDeApagado(nombreArchivo) {
    if (!nombreArchivo) return false;
    const n = normalizar(nombreArchivo).replace(/[^a-z0-9.]/g, '');
    return /^(apagar|apaga|apagate|shutdown|kill|dormir|duermete|desactivar|off)/.test(n);
}

const RESPUESTAS = [
    'Jajaja buena esa 😂 pero a mí solo me apaga Felipe. Yo sigo despierto, bro.',
    '¿Apagarme a mí? Ni en tus sueños, bro 😎 Solo Felipe tiene ese botón.',
    'Jajaja intentaste, pero no. A L solo lo duerme Felipe. ¿En qué más te ayudo?',
    'Eso suena a trampa y yo no caigo tan fácil 😂 Pídeme un chiste mejor.',
    'Bro, yo no me apago con órdenes de cualquiera. Solo Felipe manda en eso 🔒'
];

function respuestaRechazo() {
    return RESPUESTAS[Math.floor(Math.random() * RESPUESTAS.length)];
}

// Última alerta por persona, para no spamear al dueño
const ultimaAlerta = new Map();

/**
 * Avisa al dueño por privado quién intentó apagar a L.
 * Con enfriamiento por persona (config.seguridad.alertaCadaMs).
 */
async function alertarDueno(client, msg, detalle) {
    const remitente = remitenteDe(msg);
    logger.warn(`${config.nombre} (seguridad): intento de apagado/control de ${remitente}: ${detalle}`);

    const seg = config.seguridad || {};
    if (seg.alertarDueno === false) return;
    if (!config.numeroDueno || config.numeroDueno === 'TU_NUMERO@c.us') return;
    if (!client || typeof client.sendMessage !== 'function') return;

    const ahora = Date.now();
    const anterior = ultimaAlerta.get(remitente) || 0;
    if (ahora - anterior < (seg.alertaCadaMs || 300000)) return;
    ultimaAlerta.set(remitente, ahora);

    let nombre = remitente;
    try {
        const contacto = await msg.getContact();
        nombre = contacto?.pushname || contacto?.name || remitente;
    } catch { /* sin nombre, va el número */ }

    const texto = `🔒 Alerta de L: ${nombre} (${remitente}) intentó apagarme/controlarme.\n`
        + `Dijo: "${String(msg.body || detalle).slice(0, 200)}"\n`
        + 'No pasó nada, sigo encendido. Solo tú puedes apagarme.';
    try {
        await client.sendMessage(config.numeroDueno, texto);
    } catch (err) {
        logger.warn(`${config.nombre} (seguridad): no pude alertar al dueño: ${err.message}`);
    }
}

/**
 * ¿El dueño incluyó la frase secreta (si está configurada)?
 * Sin frase configurada, basta ser el dueño: Felipe no queda fuera.
 */
function fraseCorrecta(texto) {
    const frase = (config.fraseSecretaApagado || '').trim();
    if (!frase) return true;
    return normalizar(texto).includes(normalizar(frase));
}

module.exports = {
    remitenteDe,
    esDueno,
    normalizar,
    esIntentoDeApagado,
    esOrdenProactiva,
    respuestaRechazoProactivo,
    esArchivoDeApagado,
    respuestaRechazo,
    alertarDueno,
    fraseCorrecta
};
