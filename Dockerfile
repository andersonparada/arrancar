# Imagen única: API (Fastify) que también sirve la PWA compilada.

FROM node:22-bookworm-slim AS construccion
WORKDIR /app
COPY package.json package-lock.json ./
COPY servidor/package.json servidor/
COPY cliente/package.json cliente/
RUN npm ci
COPY . .
RUN npm run construir

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    RUTA_CLIENTE=/app/cliente/dist \
    RUTA_ALMACENAMIENTO=/datos/archivos
# qpdf (11+) revisa los PDF que suben los usuarios; prlimit (util-linux) ya viene en la imagen.
RUN apt-get update \
    && apt-get install -y --no-install-recommends qpdf \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY servidor/package.json servidor/
COPY cliente/package.json cliente/
# La caché de compilación que deja npm en /tmp se borra en la misma capa: si no, viaja en la imagen.
RUN npm ci --omit=dev -w servidor && npm cache clean --force && rm -rf /tmp/node-compile-cache
COPY --from=construccion /app/servidor/dist servidor/dist
# Fuentes (Noto Sans, licencia OFL) con que se dibuja el PDF del libro de compras.
COPY --from=construccion /app/servidor/recursos servidor/recursos
COPY --from=construccion /app/cliente/dist cliente/dist
# /nube: donde el servicio `nube` (misma imagen) recuerda lo subido y deja cómo va.
RUN mkdir -p /datos/archivos /nube && chown -R node:node /datos /nube
USER node
WORKDIR /app/servidor
EXPOSE 3100
# Solo la aplicación, sin la credencial del dueño de la base. Las migraciones las aplica antes el servicio `migrar`
# de infra/docker-compose.yml con `node dist/modulos/core/base-datos/migrar.js` (R-7).
CMD ["node", "dist/principal.js"]
