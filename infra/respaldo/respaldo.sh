#!/bin/sh
# Respaldo diario de la base de datos y de los archivos, en un solo paquete `arrancar_<fecha>.tar`.
# - Diarios: los últimos DIAS_RETENCION días en /respaldos.
# - Mensuales: el primero de cada mes se copia a /respaldos/mensuales y se conserva MESES_RETENCION_MENSUAL meses.
# Uso: respaldo.sh            (servicio: respalda cada día)
#      respaldo.sh una-vez    (ahora mismo; p. ej. antes de actualizar)
#      respaldo.sh salud      (termina con error si no hay un respaldo correcto de las últimas 26 horas)
set -eu
umask 077

DIAS_RETENCION="${DIAS_RETENCION:-14}"
MESES_RETENCION_MENSUAL="${MESES_RETENCION_MENSUAL:-60}"
CARPETA=/respaldos
MARCA="${CARPETA}/ultimo_correcto"
CONEXION='-h postgres -U arrancar_dueno -d arrancar'

# El volcado y los conteos salen de la misma foto de la base, así que deben coincidir al restaurar.
volcar_base() {
  psql ${CONEXION} -X -q -At -v ON_ERROR_STOP=1 -v carpeta="$1" <<'SQL'
begin isolation level repeatable read;
select pg_export_snapshot() as foto \gset
\setenv FOTO :foto
\setenv CARPETA :carpeta
\! pg_dump -h postgres -U arrancar_dueno -d arrancar -Fc --snapshot="$FOTO" -f "$CARPETA/base.dump" && touch "$CARPETA/volcado-completo"
\o :carpeta/conteos.txt
\i /conteos.sql
commit;
SQL
  [ -f "$1/volcado-completo" ]
}

armar_paquete() {
  trabajo="$1"
  volcar_base "${trabajo}"
  (cd /archivos && find . -type f -exec sha256sum {} +) >"${trabajo}/archivos.sha256"
  tar -czf "${trabajo}/archivos.tar.gz" -C /archivos .
  tar -czf "${trabajo}/config.tar.gz" -C /config .
  tar -cf "$2" -C "${trabajo}" base.dump conteos.txt archivos.tar.gz archivos.sha256 config.tar.gz
}

guardar_mensual() {
  mes=$(date +%Y-%m)
  mkdir -p "${CARPETA}/mensuales"
  if ls "${CARPETA}/mensuales/arrancar_${mes}"-* >/dev/null 2>&1; then
    return
  fi
  cp -p "$1" "${CARPETA}/mensuales/"
  echo "Respaldo mensual ${mes} guardado"
}

# Borra los vencidos de una carpeta de respaldos y de su subcarpeta mensual.
depurar() {
  find "$1" -maxdepth 1 -type f -name 'arrancar_*' -mtime +"${DIAS_RETENCION}" -delete
  if [ -d "$1/mensuales" ]; then
    find "$1/mensuales" -type f -name 'arrancar_*' -mtime +$((MESES_RETENCION_MENSUAL * 31)) -delete
  fi
}

respaldar() {
  nombre="arrancar_$(date +%Y-%m-%d_%H%M%S).tar"
  trabajo=$(mktemp -d "${CARPETA}/.trabajo.XXXXXX")
  trap 'rm -rf "${trabajo}"' EXIT
  armar_paquete "${trabajo}" "${trabajo}/paquete.tar"
  # Con el cambio de nombre al final, nunca queda a la vista un respaldo a medias.
  mv "${trabajo}/paquete.tar" "${CARPETA}/${nombre}"
  guardar_mensual "${CARPETA}/${nombre}"
  depurar "${CARPETA}"
  touch "${MARCA}"
  echo "Respaldo completado: ${nombre}"
}

reciente() {
  [ -n "$(find "$1" -mmin "-$2" 2>/dev/null)" ]
}

# Cada paso corre en su propio proceso: así un fallo lo detiene entero, sin detener el servicio.
servir() {
  while true; do
    if ! reciente "${MARCA}" 1440; then
      sh "$0" una-vez || echo 'ERROR: el respaldo falló; se reintenta en una hora.' >&2
    fi
    sleep 3600
  done
}

case "${1:-servicio}" in
  servicio) servir ;;
  una-vez) respaldar ;;
  salud) reciente "${MARCA}" 1560 ;;
  *) echo "Orden desconocida: $1" >&2 && exit 2 ;;
esac
