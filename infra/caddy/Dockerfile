# Caddy con el módulo `acmedns`, para pedir el certificado validando por DNS (MODO_TLS=dns) en un servidor sin puertos
# abiertos. Solo lo usa el archivo de versión; quien instala con git sigue con la imagen oficial `caddy:2-alpine`.
# Las versiones van fijas y se suben a mano en cada entrega (revisar las fallas publicadas de Caddy y del módulo).
FROM caddy:2.11.9-builder AS construccion
RUN xcaddy build --with github.com/caddy-dns/acmedns@v0.7.0

FROM caddy:2.11.9-alpine
COPY --from=construccion /usr/bin/caddy /usr/bin/caddy
RUN caddy list-modules | grep -qx dns.providers.acmedns
