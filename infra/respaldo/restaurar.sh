#!/bin/sh
# Restaura un paquete de respaldo en una instalación VACÍA (base sin tablas y sin archivos).
# Uso (desde infra/): docker compose up -d postgres
#                     docker compose run --rm restaurar arrancar_AAAA-MM-DD_HHMMSS.tar
#   Una copia externa (cifrada) necesita la llave privada, que se presta solo para esto:
#                     docker compose run --rm -v /ruta/llave.txt:/llave.txt:ro restaurar /externo/arrancar_...tar.age
#   Con RESPALDO_CLAVE_FIRMA, antes de abrirla se comprueba la firma que tiene al lado.
# Después: docker compose up -d   (migrar aplica lo pendiente antes de abrir la aplicación).
set -eu

CONEXION='-h postgres -U arrancar_dueno -d arrancar'
ORIGEN="${1:?Diga qué respaldo restaurar}"
[ -f "${ORIGEN}" ] || ORIGEN="/respaldos/$1"
[ -f "${ORIGEN}" ] || { echo "No existe el respaldo $1." >&2 && exit 1; }
BASE_CARGADA=no
FALLOS=''

exigir_instalacion_vacia() {
  tablas=$(psql ${CONEXION} -X -At -c \
    "select count(*) from pg_tables where schemaname not in ('pg_catalog', 'information_schema')")
  if [ "${tablas}" != 0 ] || [ -n "$(find /archivos -type f | head -n 1)" ]; then
    echo 'La instalación no está vacía: no se restaura encima de datos (docs/INSTALACION.md, «Restaurar»).' >&2
    exit 1
  fi
}

# Solo quien tiene la llave de firma pudo hacer la copia: se comprueba antes de ejecutar nada de lo que trae.
comprobar_firma() {
  if [ -z "${RESPALDO_CLAVE_FIRMA:-}" ]; then
    echo 'AVISO: sin RESPALDO_CLAVE_FIRMA no se comprueba quién hizo la copia.'
    return 0
  fi
  firma=$(openssl dgst -sha256 -hmac "${RESPALDO_CLAVE_FIRMA}" <"$1" | sed 's/^.*= *//')
  if [ ! -f "$1.firma" ] || [ "$(cat "$1.firma")" != "${firma}" ]; then
    echo 'ERROR: la copia no tiene una firma válida (archivo .firma). No se restaura.' >&2
    exit 1
  fi
  echo 'Firma de la copia comprobada.'
}

# La base entra en una sola transacción: si pg_restore falla, queda vacía. Sin --no-privileges: los permisos viajan en
# el respaldo.
restaurar_base() {
  pg_restore ${CONEXION} --no-owner --exit-on-error --single-transaction "$1/base.dump"
  BASE_CARGADA=si
}

# La copia no sabe qué facturas salieron después de hacerse: ninguna se envía hasta que alguien revise y reanude cada
# conexión. Un respaldo anterior a la facturación electrónica no trae la función.
detener_facturacion() {
  psql ${CONEXION} -X -q -v ON_ERROR_STOP=1 <<'SQL'
do $$
begin
  if to_regprocedure('facturacion_fel.detener_tras_restaurar()') is not null then
    perform facturacion_fel.detener_tras_restaurar();
  end if;
end $$;
SQL
}

comprobar_conteos() {
  psql ${CONEXION} -X -q -At -v ON_ERROR_STOP=1 -f /conteos.sql >"$1/conteos-restaurados.txt"
  if ! diff "$1/conteos.txt" "$1/conteos-restaurados.txt"; then
    FALLOS="${FALLOS} los conteos de la base no coinciden con los del respaldo;"
    return
  fi
  echo "Base restaurada: $(wc -l <"$1/conteos.txt") tablas, con los mismos conteos que al respaldar."
}

restaurar_archivos() {
  tar -xzf "$1/archivos.tar.gz" -C /archivos
  # El usuario `node` de la imagen de la aplicación.
  chown -R 1000:1000 /archivos
  if [ -s "$1/archivos.sha256" ]; then
    (cd /archivos && sha256sum -c "$1/archivos.sha256" 2>/dev/null) | grep -v ': OK$' >"$1/malos.txt" || true
    if [ -s "$1/malos.txt" ]; then
      echo 'Archivos que no coinciden con su huella (o que faltan):' >&2
      cat "$1/malos.txt" >&2
      FALLOS="${FALLOS} hay archivos que no coinciden;"
      return
    fi
  fi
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

# Con la base ya cargada, un segundo intento se negaría («no está vacía»): se dice cómo vaciarla.
al_salir() {
  estado=$?
  rm -rf "${trabajo}"
  [ "${estado}" != 0 ] && [ "${BASE_CARGADA}" = si ] || return 0
  cat >&2 <<'AVISO'
La restauración quedó INCOMPLETA: la base ya se cargó. Para repetirla, vacíe la instalación y empiece de nuevo:
  docker compose down
  docker volume rm "${COMPOSE_PROJECT_NAME:-arrancar}_datos-postgres" "${COMPOSE_PROJECT_NAME:-arrancar}_archivos"
  docker compose up -d postgres
AVISO
}

exigir_instalacion_vacia
trabajo=$(mktemp -d)
trap al_salir EXIT
case "${ORIGEN}" in
  *.age)
    [ -f /llave.txt ] || { echo 'Falta la llave privada en /llave.txt para descifrar la copia.' >&2 && exit 1; }
    comprobar_firma "${ORIGEN}"
    age -d -i /llave.txt -o "${trabajo}/paquete.tar" "${ORIGEN}"
    ORIGEN="${trabajo}/paquete.tar"
    ;;
esac
tar -xf "${ORIGEN}" -C "${trabajo}"
restaurar_base "${trabajo}"
detener_facturacion
comprobar_conteos "${trabajo}"
restaurar_archivos "${trabajo}"
restaurar_configuracion "${trabajo}"
if [ -n "${FALLOS}" ]; then
  echo "ERROR:${FALLOS} revise lo anterior antes de abrir la aplicación." >&2
  exit 1
fi
echo 'Restauración completa.'
