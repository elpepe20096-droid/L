# L en la nube (Render): Node liviano con Baileys (sin Chromium).
# Baileys habla directo con WhatsApp por WebSocket, así que no hace
# falta navegador: la imagen es pequeña y arranca rápido, ideal para
# el plan gratuito.
FROM node:20-slim

ENV NODE_ENV=production

WORKDIR /app

# Dependencias primero (aprovecha la caché de Docker)
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

# Código de L
COPY . .

# Carpetas donde L guarda sesión y registros
RUN mkdir -p /app/.baileys_auth /app/logs \
    && chown -R node:node /app
USER node

CMD ["npm", "start"]
