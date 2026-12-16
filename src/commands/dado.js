'use strict';

module.exports = {
    nombre: 'dado',
    descripcion: 'Lanza un dado. Ejemplo: !dado o !dado 20',
    soloDueno: false,
    async ejecutar(client, msg, args) {
        const caras = Math.min(Math.max(parseInt(args[0], 10) || 6, 2), 1000);
        const resultado = Math.floor(Math.random() * caras) + 1;
        await msg.reply(`🎲 Salió un ${resultado} (dado de ${caras} caras).`);
    }
};
