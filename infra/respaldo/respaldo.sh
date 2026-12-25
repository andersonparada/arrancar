#!/bin/sh
# Respaldo diario de la base de datos y de los archivos, en un solo paquete `arrancar_<fecha>.tar`.
# - Diarios: los últimos DIAS_RETENCION días en /respaldos.
# - Mensuales: el primero de cada mes se copia a /respaldos/mensuales y se conserva MESES_RETENCION_MENSUAL meses.
# - Fuera del servidor: con RESPALDO_CLAVE_PUBLICA, cada paquete se cifra y se copia a /externo (una carpeta de otro
#   equipo o disco, con el archivo `.destino-arrancar`). Lo que no se haya podido copiar se copia después.
# Uso: respaldo.sh            (servicio: respalda cada día)
#      respaldo.sh copiar     (lleva ahora al destino externo lo que falte)
#      respaldo.sh una-vez    (ahora mismo; p. ej. antes de actualizar)
#      respaldo.sh salud      (termina con error si no hay un respaldo correcto de las últimas 26 horas)
set -eu
umask 077

DIAS_RETENCION="${DIAS_RETENCION:-14}"
MESES_RETENCION_MENSUAL="${MESES_RETENCION_MENSUAL:-60}"
CARPETA=/respaldos
MARCA="${CARPETA}/ultimo_correcto"
EXTERNO=/externo
MARCA_EXTERNA="${CARPETA}/ultimo_externo_correcto"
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
  [ -n "${RESPALDO_CLAVE_PUBLICA:-}" ] || echo 'AVISO: sin copia fuera del servidor (RESPALDO_CLAVE_PUBLICA vacía).'
}

# Cifra un paquete hacia el destino, si aún no está. Conserva su fecha, con la que se depura.
cifrar_y_copiar() {
  destino="$2/$(basename "$1").age"
  [ ! -f "${destino}" ] || return 0
  age -r "${RESPALDO_CLAVE_PUBLICA}" -o "${destino}.parcial" "$1"
  touch -r "$1" "${destino}.parcial"
  mv "${destino}.parcial" "${destino}"
  echo "Copia externa: $(basename "${destino}")"
}

copiar_fuera() {
  [ -n "${RESPALDO_CLAVE_PUBLICA:-}" ] || return 0
  # Sin este archivo, un disco sin montar pasaría por el destino y la «copia externa» quedaría en el servidor.
  if [ ! -f "${EXTERNO}/.destino-arrancar" ]; then
    echo "ERROR: el destino externo no está disponible (falta su archivo .destino-arrancar)." >&2
    return 1
  fi
  mkdir -p "${EXTERNO}/mensuales"
  for paquete in "${CARPETA}"/arrancar_*.tar; do
    [ ! -f "${paquete}" ] || cifrar_y_copiar "${paquete}" "${EXTERNO}"
  done
  for paquete in "${CARPETA}"/mensuales/arrancar_*.tar; do
    [ ! -f "${paquete}" ] || cifrar_y_copiar "${paquete}" "${EXTERNO}/mensuales"
  done
  depurar "${EXTERNO}"
  touch "${MARCA_EXTERNA}"
}

reciente() {
  [ -n "$(find "$1" -mmin "-$2" 2>/dev/null)" ]
}

# 26 horas: el respaldo es diario y se deja un margen. La copia externa cuenta solo si está configurada.
al_dia() {
  reciente "${MARCA}" 1560 && { [ -z "${RESPALDO_CLAVE_PUBLICA:-}" ] || reciente "${MARCA_EXTERNA}" 1560; }
}

# Cada paso corre en su propio proceso: así un fallo lo detiene entero, sin detener el servicio.
servir() {
  while true; do
    if ! reciente "${MARCA}" 1440; then
      sh "$0" una-vez || echo 'ERROR: el respaldo falló; se reintenta en una hora.' >&2
    fi
    sh "$0" copiar || echo 'ERROR: la copia externa falló; se reintenta en una hora.' >&2
    sleep 3600
  done
}

case "${1:-servicio}" in
  servicio) servir ;;
  una-vez)
    respaldar
    copiar_fuera
    ;;
  copiar) copiar_fuera ;;
  salud) al_dia ;;
  *) echo "Orden desconocida: $1" >&2 && exit 2 ;;
esac
