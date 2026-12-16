'use strict';

const config = require('../config');

function formatoDuracion(segundos) {
    const h = Math.floor(segundos / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    const s = Math.floor(segundos % 60);
    return `${h}h ${m}m ${s}s`;
}

module.exports = {
    nombre: 'estado',
    descripcion: 'Muestra el estado de L: tiempo encendido y memoria en uso.',
    soloDueno: false,
    async ejecutar(client, msg, args, contexto) {
        const memoriaMB = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
        await msg.reply(
            `Estado de ${config.nombre}:\n` +
            `• Tiempo encendido: ${formatoDuracion(process.uptime())}\n` +
            `• Memoria en uso: ${memoriaMB} MB\n` +
            `• Comandos ejecutados: ${contexto.contadorComandos}`
        );
    }
};
