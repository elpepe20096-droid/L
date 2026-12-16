'use strict';

/**
 * Watchdog de L con PM2: si L se cae (crash, lo matan, se va la
 * conexión), PM2 lo levanta solo. Si Felipe lo apaga con !apagar
 * (salida limpia, código 0), PM2 NO lo revive: apagado es apagado.
 *
 * Uso (una sola vez):  npm install -g pm2
 * Arrancar:            pm2 start ecosystem.config.js
 * Ver registros:       pm2 logs L
 * Que arranque solo al encender la compu:  pm2 startup  (y luego pm2 save)
 */
module.exports = {
    apps: [{
        name: 'L',
        script: 'src/index.js',
        autorestart: true,
        stop_exit_codes: [0],       // !apagar del dueño = se queda apagado
        max_restarts: 50,
        min_uptime: '10s',
        restart_delay: 5000,
        exp_backoff_restart_delay: 1000,
        watch: false
    }]
};
