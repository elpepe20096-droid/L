'use strict';

const test = require('node:test');
const assert = require('node:assert');

const {
    ClienteBaileys, aJidBaileys, aIdClasico, idClasicoPreferido, extraerContenido
} = require('../src/client');
const { MessageMedia } = require('../src/media');

test('conversión de ids clásico <-> Baileys', () => {
    assert.strictEqual(aJidBaileys('17205550123@c.us'), '17205550123@s.whatsapp.net');
    assert.strictEqual(aJidBaileys('120363000000000000@g.us'), '120363000000000000@g.us');
    assert.strictEqual(aIdClasico('17205550123@s.whatsapp.net'), '17205550123@c.us');
    assert.strictEqual(aIdClasico('17205550123:4@s.whatsapp.net'), '17205550123@c.us');
    assert.strictEqual(aIdClasico('123456@lid'), '123456@lid');
    // LID con alterno de teléfono: manda el número (dueño detectable)
    assert.strictEqual(
        idClasicoPreferido('999888@lid', '17205550123@s.whatsapp.net'),
        '17205550123@c.us'
    );
    assert.strictEqual(idClasicoPreferido('999888@lid', undefined), '999888@lid');
});

test('extraerContenido: texto, media con caption, efímero, citado', () => {
    assert.deepStrictEqual(
        extraerContenido({ conversation: 'hola' }).cuerpo, 'hola');
    const img = extraerContenido({
        imageMessage: { caption: 'L mira esto', mimetype: 'image/jpeg' }
    });
    assert.strictEqual(img.tipo, 'image');
    assert.strictEqual(img.cuerpo, 'L mira esto');
    const doc = extraerContenido({
        ephemeralMessage: {
            message: { documentMessage: { fileName: 'apagar.js', mimetype: 'text/javascript' } }
        }
    });
    assert.strictEqual(doc.tipo, 'document');
    const voz = extraerContenido({ audioMessage: { ptt: true, mimetype: 'audio/ogg' } });
    assert.strictEqual(voz.tipo, 'ptt');
});

test('adaptarMensaje: grupo con LID, menciones, citado y contacto', async () => {
    const cliente = new ClienteBaileys();
    const enviados = [];
    cliente.sock = {
        async sendMessage(jid, carga, opciones) {
            enviados.push({ jid, carga, opciones });
            return { key: { id: 'ABC', remoteJid: jid } };
        },
        async groupMetadata() {
            return {
                subject: 'boblox',
                participants: [
                    { id: '111@lid', phoneNumber: '17205550123@s.whatsapp.net', notify: 'Felipe', admin: 'admin' },
                    { id: '19998887777@s.whatsapp.net', notify: 'Bianca' }
                ]
            };
        }
    };

    const msg = cliente.adaptarMensaje({
        key: {
            remoteJid: '120363000000000000@g.us',
            participant: '111@lid',
            participantAlt: '17205550123@s.whatsapp.net',
            id: 'M1',
            fromMe: false
        },
        pushName: 'Felipe',
        message: {
            extendedTextMessage: {
                text: 'L envíale 67 veces 67 a @19998887777',
                contextInfo: {
                    mentionedJid: ['19998887777@s.whatsapp.net'],
                    stanzaId: 'M0',
                    participant: '19998887777@s.whatsapp.net',
                    quotedMessage: { conversation: 'mensaje citado' }
                }
            }
        }
    });

    assert.strictEqual(msg.from, '120363000000000000@g.us');
    assert.strictEqual(msg.author, '17205550123@c.us'); // LID -> número
    assert.deepStrictEqual(msg.mentionedIds, ['19998887777@c.us']);
    assert.strictEqual(msg.hasQuotedMsg, true);
    const citado = await msg.getQuotedMessage();
    assert.strictEqual(citado.body, 'mensaje citado');
    assert.strictEqual(citado.author, '19998887777@c.us');

    const contacto = await msg.getContact();
    assert.strictEqual(contacto.pushname, 'Felipe');
    assert.strictEqual(contacto.number, '17205550123');

    const chat = await msg.getChat();
    assert.strictEqual(chat.isGroup, true);
    assert.strictEqual(chat.participants[0].id._serialized, '17205550123@c.us');
    assert.strictEqual(chat.participants[0].isAdmin, true);
    // Nombre del participante queda guardado para buscar por nombre
    const bianca = await cliente.getContactById('19998887777@c.us');
    assert.strictEqual(bianca.pushname, 'Bianca');

    await msg.reply('hola');
    assert.strictEqual(enviados[0].jid, '120363000000000000@g.us');
    assert.strictEqual(enviados[0].carga.text, 'hola');
    assert.ok(enviados[0].opciones.quoted);

    await msg.react('😂');
    assert.strictEqual(enviados[1].carga.react.text, '😂');
});

test('sendMessage: texto con mención, imagen con caption, voz y sticker', async () => {
    const cliente = new ClienteBaileys();
    const enviados = [];
    cliente.sock = {
        async sendMessage(jid, carga) {
            enviados.push({ jid, carga });
            return { key: { id: 'X', remoteJid: jid } };
        }
    };

    await cliente.sendMessage('120363000000000000@g.us', '@19998887777\n67', {
        mentions: ['19998887777@c.us']
    });
    assert.deepStrictEqual(enviados[0].carga.mentions, ['19998887777@s.whatsapp.net']);

    const img = new MessageMedia('image/png', Buffer.from('x').toString('base64'), 'a.png');
    await cliente.sendMessage('17205550123@c.us', img, { caption: '🎨 gato' });
    assert.strictEqual(enviados[1].jid, '17205550123@s.whatsapp.net');
    assert.ok(Buffer.isBuffer(enviados[1].carga.image));
    assert.strictEqual(enviados[1].carga.caption, '🎨 gato');

    const voz = new MessageMedia('audio/wav', Buffer.from('x').toString('base64'), 'v.wav');
    await cliente.sendMessage('17205550123@c.us', voz, { sendAudioAsVoice: true });
    assert.strictEqual(enviados[2].carga.ptt, true);

    await cliente.sendMessage('17205550123@c.us', img, { sendMediaAsSticker: true });
    assert.ok(Buffer.isBuffer(enviados[3].carga.sticker));

    // !ping edita su propio mensaje
    const enviado = await cliente.sendMessage('17205550123@c.us', '¡Pong! 🏓');
    await enviado.edit('¡Pong! 🏓 (12 ms)');
    assert.strictEqual(enviados[5].carga.text, '¡Pong! 🏓 (12 ms)');
    assert.ok(enviados[5].carga.edit);
});
