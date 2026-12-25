#!/bin/sh
# Restaura un paquete de respaldo en una instalación VACÍA (base sin tablas y sin archivos).
# Uso (desde infra/): docker compose up -d postgres
#                     docker compose run --rm restaurar arrancar_AAAA-MM-DD_HHMMSS.tar
#   Una copia externa (cifrada) necesita la llave privada, que se presta solo para esto:
#                     docker compose run --rm -v /ruta/llave.txt:/llave.txt:ro restaurar /externo/arrancar_...tar.age
# Después: docker compose up -d   (migrar aplica lo pendiente antes de abrir la aplicación).
set -eu

CONEXION='-h postgres -U arrancar_dueno -d arrancar'
ORIGEN="${1:?Diga qué respaldo restaurar}"
[ -f "${ORIGEN}" ] || ORIGEN="/respaldos/$1"
[ -f "${ORIGEN}" ] || { echo "No existe el respaldo $1." >&2 && exit 1; }

exigir_instalacion_vacia() {
  tablas=$(psql ${CONEXION} -X -At -c \
    "select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema')")
  if [ "${tablas}" != 0 ] || [ -n "$(find /archivos -type f | head -n 1)" ]; then
    echo 'La instalación no está vacía: no se restaura encima de datos (docs/INSTALACION.md, «Restaurar»).' >&2
    exit 1
  fi
}

# Todo o nada: si algo falla, la base queda vacía. Sin --no-privileges: los permisos viajan en el respaldo.
restaurar_base() {
  pg_restore ${CONEXION} --no-owner --exit-on-error --single-transaction "$1/base.dump"
  psql ${CONEXION} -X -q -At -v ON_ERROR_STOP=1 -f /conteos.sql >"$1/conteos-restaurados.txt"
  if ! diff "$1/conteos.txt" "$1/conteos-restaurados.txt"; then
    echo 'ERROR: los conteos de la base restaurada no coinciden con los del respaldo.' >&2
    exit 1
  fi
  echo "Base restaurada: $(wc -l <"$1/conteos.txt") tablas, con los mismos conteos que al respaldar."
}

restaurar_archivos() {
  tar -xzf "$1/archivos.tar.gz" -C /archivos
  if [ -s "$1/archivos.sha256" ]; then
    (cd /archivos && sha256sum -c "$1/archivos.sha256" >/dev/null)
  fi
  # El usuario `node` de la imagen de la aplicación.
  chown -R 1000:1000 /archivos
  echo "Archivos restaurados: $(wc -l <"$1/archivos.sha256"), comprobados uno a uno."
}

# La configuración de la instalación vuelve solo si falta: nunca se pisa la que ya esté puesta.
restaurar_configuracion() {
  mkdir "$1/config"
  tar -xzf "$1/config.tar.gz" -C "$1/config"
  for archivo in "$1"/config/*.json; do
    [ -f "${archivo}" ] && [ ! -e "/config/$(basename "${archivo}")" ] || continue
    cp "${archivo}" /config/
    chmod 644 "/config/$(basename "${archivo}")"
    echo "Configuración restaurada: $(basename "${archivo}")"
  done
}

exigir_instalacion_vacia
trabajo=$(mktemp -d)
trap 'rm -rf "${trabajo}"' EXIT
case "${ORIGEN}" in
  *.age)
    [ -f /llave.txt ] || { echo 'Falta la llave privada en /llave.txt para descifrar la copia.' >&2 && exit 1; }
    age -d -i /llave.txt -o "${trabajo}/paquete.tar" "${ORIGEN}"
    ORIGEN="${trabajo}/paquete.tar"
    ;;
esac
tar -xf "${ORIGEN}" -C "${trabajo}"
restaurar_base "${trabajo}"
restaurar_archivos "${trabajo}"
restaurar_configuracion "${trabajo}"
