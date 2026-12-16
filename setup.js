'use strict';

/**
 * Setup de L: te pregunta tus datos uno por uno y los guarda en
 * el archivo .env de esta carpeta (solo en tu compu/teléfono).
 *
 *   npm run setup
 *
 * ⚠️ El repositorio de GitHub es PÚBLICO: tu clave de Gemini y tu
 * número nunca se pegan en GitHub. El .env no se sube a ningún lado.
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

/** Deja solo dígitos: "+1 (720) 555-0123" -> "17205550123". */
function limpiarNumero(texto) {
    return String(texto || '').replace(/\D/g, '');
}

/** Número válido: código de país + número, 10 a 15 dígitos. */
function numeroValido(texto) {
    const digitos = limpiarNumero(texto);
    return digitos.length >= 10 && digitos.length <= 15 ? digitos : null;
}

/** Clave válida: sin espacios y con largo razonable. */
function claveValida(texto) {
    const clave = String(texto || '').trim();
    return clave.length >= 20 && !/\s/.test(clave) ? clave : null;
}

/** Id de grupo válido: dígitos@g.us. Vacío = saltar (null). */
function grupoValido(texto) {
    const id = String(texto || '').trim();
    if (!id) return null;
    return /^\d+@g\.us$/.test(id) ? id : undefined; // undefined = mal escrito
}

/** Para mostrar la clave sin enseñarla: "AIza…x9" */
function enmascarar(clave) {
    const c = String(clave || '');
    if (c.length <= 6) return '•••';
    return `${c.slice(0, 4)}…${c.slice(-2)}`;
}

function contenidoEnv({ numero, clave, grupoId, frase }) {
    return [
        '# Datos privados de L — solo en tu compu/teléfono.',
        '# ⚠️ NUNCA subas este archivo a GitHub: el repo es público.',
        '',
        '# Tu número de WhatsApp con código de país, sin el +.',
        `NUMERO_DUENO=${numero}`,
        '',
        '# Tu clave gratuita de Gemini (https://aistudio.google.com/apikey).',
        `GEMINI_API_KEY=${clave}`,
        '',
        '# Id del grupo (opcional; sácalo con !idgrupo dentro del grupo).',
        `GRUPO_ID=${grupoId || ''}`,
        '',
        '# Frase secreta opcional para !apagar <frase>.',
        `FRASE_SECRETA_APAGADO=${frase || ''}`,
        ''
    ].join('\n');
}

async function main() {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    // Iterador de líneas: funciona igual tecleando o pegando respuestas.
    const lineas = rl[Symbol.asyncIterator]();
    const preguntar = async (texto) => {
        process.stdout.write(texto);
        const { value, done } = await lineas.next();
        return done ? '' : value;
    };

    console.log('\n🤖 Setup de L — vamos paso a paso, son 4 preguntas.\n');
    console.log('Tus datos se guardan en el archivo .env de esta carpeta,');
    console.log('solo en tu compu/teléfono. Nunca se suben a GitHub.\n');

    const rutaEnv = path.join(__dirname, '.env');
    if (fs.existsSync(rutaEnv)) {
        const respuesta = (await preguntar('Ya tienes un .env guardado. ¿Lo reemplazo? (s/n): ')).trim().toLowerCase();
        if (respuesta !== 's' && respuesta !== 'si' && respuesta !== 'sí') {
            console.log('\nVale, no toco nada. Tu .env queda como estaba. 👋');
            rl.close();
            return;
        }
        console.log('');
    }

    // 1) Número
    let numero = null;
    while (!numero) {
        const texto = await preguntar('1) Tu número de WhatsApp con código de país, sin el +\n   Ejemplo (EE. UU.): 17205550123\n   Tu número: ');
        numero = numeroValido(texto);
        if (!numero) console.log('   ⚠️ Eso no parece un número completo. Revisa el código de país e inténtalo otra vez.\n');
    }

    // 2) Clave de Gemini
    console.log('\n2) Tu clave gratuita de Gemini.');
    console.log('   Si no tienes una: entra a https://aistudio.google.com/apikey');
    console.log('   con tu cuenta de Google, crea la clave y cópiala.');
    let clave = null;
    while (!clave) {
        const texto = await preguntar('   Pega tu clave aquí: ');
        clave = claveValida(texto);
        if (!clave) console.log('   ⚠️ Esa clave se ve incompleta. Cópiala completa, sin espacios.\n');
    }
    console.log(`   ✔ Clave guardada (${enmascarar(clave)}). No la compartas con nadie.`);

    // 3) Id del grupo (opcional)
    console.log('\n3) Id del grupo donde L va a escribir cuando se lo ordenes.');
    console.log('   Si no lo sabes, dale Enter para saltarlo: luego, ya con L');
    console.log('   encendido, escribes !idgrupo dentro del grupo y te lo dice.');
    let grupoId = null;
    for (;;) {
        const texto = await preguntar('   Id del grupo (Enter para saltar): ');
        const resultado = grupoValido(texto);
        if (resultado === undefined) {
            console.log('   ⚠️ Debe verse así: 120363012345678901@g.us — o dale Enter para saltarlo.\n');
            continue;
        }
        grupoId = resultado;
        break;
    }

    // 4) Frase secreta (opcional)
    const frase = (await preguntar('\n4) Frase secreta para apagar a L (opcional, Enter para saltar): ')).trim();

    fs.writeFileSync(rutaEnv, contenidoEnv({ numero, clave, grupoId, frase }), { mode: 0o600 });
    rl.close();

    console.log('\n✅ ¡Listo! Tus datos quedaron guardados en .env (solo aquí).');
    console.log('\nAhora:');
    console.log('   1. Si es la primera vez, instala las dependencias:  npm install');
    console.log('   2. Enciende a L:                                    npm start');
    console.log('   3. Escanea el código QR con tu WhatsApp');
    console.log('      (WhatsApp > Dispositivos vinculados > Vincular dispositivo).');
    if (!grupoId) {
        console.log('\n   Cuando L esté en el grupo, escribe !idgrupo ahí dentro');
        console.log('   y corre `npm run setup` otra vez para guardar el id.');
    }
    console.log('\n⚠️ Recuerda: tu clave y tu número nunca van en GitHub.\n');
}

if (require.main === module) {
    main().catch((err) => {
        console.error(`Algo salió mal en el setup: ${err.message}`);
        process.exit(1);
    });
}

module.exports = { limpiarNumero, numeroValido, claveValida, grupoValido, enmascarar, contenidoEnv };
