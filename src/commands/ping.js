'use strict';

module.exports = {
    nombre: 'ping',
    descripcion: 'Comprueba que L está vivo y mide la velocidad de respuesta.',
    soloDueno: false,
    async ejecutar(client, msg) {
        const inicio = Date.now();
        const respuesta = await msg.reply('¡Pong! 🏓');
        const ms = Date.now() - inicio;
        await respuesta.edit(`¡Pong! 🏓 (${ms} ms)`);
    }
};
