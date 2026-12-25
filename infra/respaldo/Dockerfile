# Las herramientas de PostgreSQL de la misma versión que el servidor, para respaldar y restaurar.
FROM postgres:16-alpine
# `age` cifra la copia que sale del servidor: con la llave pública se cifra y solo con la privada, que no está aquí,
# se descifra.
RUN apk add --no-cache age
