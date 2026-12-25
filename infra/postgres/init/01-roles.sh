#!/bin/sh
# Crea los roles de la base al nacer (solo corre con el volumen de datos vacío).
# - arrancar_app: con el que se conecta la aplicación. No es dueño de nada, así que las políticas de Row Level
#   Security siempre se le aplican. Los permisos sobre cada esquema se los da el migrador.
# - arrancar_dueno (solo en producción, con ARRANCAR_DUENO_PASSWORD): dueño de la base y de sus tablas, sin ser
#   superusuario. Con él corren las migraciones, la siembra, el respaldo y la restauración (R-7).
# Los permisos sobre cada esquema los otorga el migrador de la aplicación.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=clave="$ARRANCAR_APP_PASSWORD" --set=base="$POSTGRES_DB" <<-'EOSQL'
  CREATE ROLE arrancar_app LOGIN PASSWORD :'clave';
  GRANT CONNECT ON DATABASE :"base" TO arrancar_app;
EOSQL

if [ -n "${ARRANCAR_DUENO_PASSWORD:-}" ]; then
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    --set=clave="$ARRANCAR_DUENO_PASSWORD" --set=base="$POSTGRES_DB" <<-'EOSQL'
    CREATE ROLE arrancar_dueno
      LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION PASSWORD :'clave';
    ALTER DATABASE :"base" OWNER TO arrancar_dueno;
EOSQL
fi

if [ "${CREAR_BD_PRUEBAS:-no}" = "si" ]; then
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    CREATE DATABASE ${POSTGRES_DB}_pruebas OWNER ${POSTGRES_USER};
    GRANT CONNECT ON DATABASE ${POSTGRES_DB}_pruebas TO arrancar_app;
EOSQL
fi
