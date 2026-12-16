'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseEnv, cargarEnv } = require('../src/env');
const { numeroValido, claveValida, grupoValido, enmascarar, contenidoEnv } = require('../setup');

test('parseEnv lee claves, ignora comentarios y quita comillas', () => {
    const v = parseEnv('# comentario\nNUMERO_DUENO=17205550123\nGEMINI_API_KEY="AIzaEjemplo123"\nGRUPO_ID=\nlinea mala\n');
    assert.strictEqual(v.NUMERO_DUENO, '17205550123');
    assert.strictEqual(v.GEMINI_API_KEY, 'AIzaEjemplo123');
    assert.strictEqual(v.GRUPO_ID, '');
});

test('cargarEnv no pisa variables que ya existen', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'l-env-'));
    const ruta = path.join(dir, '.env');
    fs.writeFileSync(ruta, 'L_PRUEBA_NUEVA=hola\nL_PRUEBA_EXISTENTE=del-archivo\n');
    process.env.L_PRUEBA_EXISTENTE = 'del-sistema';
    cargarEnv(ruta);
    assert.strictEqual(process.env.L_PRUEBA_NUEVA, 'hola');
    assert.strictEqual(process.env.L_PRUEBA_EXISTENTE, 'del-sistema');
    delete process.env.L_PRUEBA_NUEVA;
    delete process.env.L_PRUEBA_EXISTENTE;
});

test('validación del setup: número, clave y grupo', () => {
    assert.strictEqual(numeroValido('+1 (720) 555-0123'), '17205550123');
    assert.strictEqual(numeroValido('5550123'), null);
    assert.strictEqual(claveValida('AIzaSyEjemploDeClave123456'), 'AIzaSyEjemploDeClave123456');
    assert.strictEqual(claveValida('corta'), null);
    assert.strictEqual(claveValida('con espacios en la clave 123'), null);
    assert.strictEqual(grupoValido(''), null);
    assert.strictEqual(grupoValido('120363012345678901@g.us'), '120363012345678901@g.us');
    assert.strictEqual(grupoValido('no-es-un-id'), undefined);
});

test('la clave se enmascara y el .env se genera completo', () => {
    assert.strictEqual(enmascarar('AIzaSyEjemplo123456x9'), 'AIza…x9');
    const env = contenidoEnv({ numero: '17205550123', clave: 'AIzaEjemplo', grupoId: '', frase: '' });
    assert.ok(env.includes('NUMERO_DUENO=17205550123'));
    assert.ok(env.includes('GEMINI_API_KEY=AIzaEjemplo'));
    assert.ok(env.includes('GRUPO_ID='));
});
