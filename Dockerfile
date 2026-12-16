# L en la nube (Render): Node + Chromium del sistema para whatsapp-web.js
FROM node:20-slim

# Chromium y las librerías que Puppeteer necesita
RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    fonts-liberation \
    fonts-noto-color-emoji \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Usar el Chromium del sistema, no descargar otro con Puppeteer
ENV PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium \
    NODE_ENV=production

WORKDIR /app

# Dependencias primero (aprovecha la caché de Docker)
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Código de L
COPY . .

# Carpetas donde L guarda sesión y registros
RUN mkdir -p /app/.wwebjs_auth /app/.wwebjs_cache /app/logs \
    && chown -R node:node /app
USER node

CMD ["npm", "start"]
