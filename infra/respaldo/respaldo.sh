#!/bin/sh
# Respaldo diario de la base de datos y de los archivos, en un solo paquete `arrancar_<fecha>.tar`.
# - Diarios: los últimos DIAS_RETENCION días en /respaldos.
# - Mensuales: el primer respaldo de cada mes que ya tenga cuentas se copia a /respaldos/mensuales y se conserva
#   MESES_RETENCION_MENSUAL meses.
# - Fuera del servidor: con RESPALDO_CLAVE_PUBLICA, cada paquete se cifra y se copia a /externo (una carpeta de otro
#   equipo o disco, con el archivo `.destino-arrancar`). Con RESPALDO_CLAVE_FIRMA, cada copia lleva al lado su firma.
#   Lo que no se haya podido copiar se copia después.
# Lo vencido se borra, pero nunca las copias más nuevas: si el respaldo lleva tiempo fallando, no se queda sin ninguna.
# Uso: respaldo.sh                     (servicio: respalda cada día)
#      respaldo.sh una-vez             (ahora mismo; p. ej. antes de actualizar)
#      respaldo.sh verificar <paquete> (comprueba que un paquete se puede leer entero)
#      respaldo.sh copiar              (lleva ahora al destino externo lo que falte)
#      respaldo.sh salud               (termina con error si no hay un respaldo correcto de las últimas 26 horas)
# - En la nube: con RESPALDO_NUBE_URL, el servicio `nube` sube lo cifrado de /externo y deja un recibo en /nube/recibos.
#   Sin carpeta externa propia (RESPALDO_CARPETA_PROPIA vacía), /externo es solo la espera: lo ya subido se retira.
# Deja en /estado/respaldo.json cómo va el respaldo, para que la aplicación avise: fechas y un código de error, sin
# secretos ni rutas.
set -eu
umask 077

DIAS_RETENCION="${DIAS_RETENCION:-14}"
MESES_RETENCION_MENSUAL="${MESES_RETENCION_MENSUAL:-60}"
CARPETA=/respaldos
MARCA="${CARPETA}/ultimo_correcto"
EXTERNO=/externo
MARCA_EXTERNA="${CARPETA}/ultimo_externo_correcto"
ERROR_LOCAL="${CARPETA}/error_local"
ERROR_EXTERNO="${CARPETA}/error_externo"
ESTADO=/estado
RECIBOS=/nube/recibos
MARCA_DE_ESPERA=espera-de-la-nube
CONEXION='-h postgres -U arrancar_dueno -d arrancar'

# La fecha de una marca como texto JSON, o null si nunca se ha escrito.
fecha_de() {
  if [ -f "$1" ]; then printf '"%s"' "$(date -u -r "$1" +%Y-%m-%dT%H:%M:%SZ)"; else printf 'null'; fi
}

# El último fallo anotado en el archivo $1 («fecha código») como JSON, o null.
error_de() {
  en='' motivo=''
  [ ! -f "$1" ] || read -r en motivo <"$1" || true
  if [ -n "${motivo}" ]; then printf '{"en":"%s","motivo":"%s"}' "${en}" "${motivo}"; else printf 'null'; fi
}

# Con el disco lleno puede no quedar anotado: la aplicación igual avisa al ver vieja la última copia buena.
anotar_error() {
  echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $2" >"$1" || true
}

hay_nube() {
  [ -n "${RESPALDO_NUBE_URL:-}" ]
}

solo_nube() {
  hay_nube && [ -z "${RESPALDO_CARPETA_PROPIA:-}" ]
}

escribir_estado() {
  externo=false nube=false
  [ -z "${RESPALDO_CLAVE_PUBLICA:-}" ] || solo_nube || externo=true
  ! hay_nube || nube=true
  formato='{"ultimo_local":%s,"ultimo_externo":%s,"externo_configurado":%s,"error_local":%s,"error_externo":%s'
  printf "${formato},\"nube_configurada\":%s}\n" \
    "$(fecha_de "${MARCA}")" "$(fecha_de "${MARCA_EXTERNA}")" "${externo}" \
    "$(error_de "${ERROR_LOCAL}")" "$(error_de "${ERROR_EXTERNO}")" "${nube}" >"$1"
}

# Lo lee la aplicación, que no corre como root. Con cambio de nombre: nunca se lee a medias. Nunca detiene un respaldo.
publicar_estado() {
  [ -d "${ESTADO}" ] || return 0
  nuevo=$(mktemp "${ESTADO}/.respaldo.XXXXXX") || {
    echo 'AVISO: no se pudo dejar el estado del respaldo para la aplicación.' >&2
    return 0
  }
  { escribir_estado "${nuevo}" && chmod 644 "${nuevo}" && mv "${nuevo}" "${ESTADO}/respaldo.json"; } || {
    rm -f "${nuevo}"
    echo 'AVISO: no se pudo dejar el estado del respaldo para la aplicación.' >&2
  }
}

# Al salir de un respaldo o de una copia: si terminó mal, se anota en $2 la etapa en que iba.
al_salir() {
  salida=$1
  [ -z "${trabajo:-}" ] || rm -rf "${trabajo}"
  [ "${salida}" = 0 ] || {
    anotar_error "$2" "${etapa}"
    publicar_estado
  }
}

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

# Las huellas se calculan sobre lo que quedó empaquetado, no sobre la carpeta: la aplicación sigue escribiendo en ella.
huellas_de_lo_empaquetado() {
  mkdir "$1/copia"
  tar -xzf "$1/archivos.tar.gz" -C "$1/copia"
  (cd "$1/copia" && find . -type f -exec sha256sum {} +) >"$1/archivos.sha256"
  rm -rf "$1/copia"
}

armar_paquete() {
  trabajo="$1"
  etapa=base
  volcar_base "${trabajo}"
  etapa=archivos
  tar -czf "${trabajo}/archivos.tar.gz" -C /archivos .
  huellas_de_lo_empaquetado "${trabajo}"
  tar -czf "${trabajo}/config.tar.gz" -C /config .
  tar -cf "$2" -C "${trabajo}" base.dump conteos.txt archivos.tar.gz archivos.sha256 config.tar.gz
}

# Un mensual de una instalación todavía vacía no serviría y ocuparía el lugar del mes.
guardar_mensual() {
  mes=$(date +%Y-%m)
  mkdir -p "${CARPETA}/mensuales"
  find "${CARPETA}/mensuales" -name '.parcial.*' -mmin +1440 -delete
  if ! grep -q '^core\.cuentas [1-9]' "$2"; then
    echo 'Aún no hay cuentas: no se guarda respaldo mensual.'
    return
  fi
  if ls "${CARPETA}/mensuales/arrancar_${mes}"-* >/dev/null 2>&1; then
    return
  fi
  # Se copia a un nombre aparte: un mensual cortado (disco lleno, apagón) pasaría por el del mes.
  parcial=$(mktemp "${CARPETA}/mensuales/.parcial.XXXXXX")
  cp -p "$1" "${parcial}" || { rm -f "${parcial}"; return 1; }
  sync -f "${CARPETA}"
  mv "${parcial}" "${CARPETA}/mensuales/$(basename "$1")"
  echo "Respaldo mensual ${mes} guardado"
}

# Borra los paquetes de la carpeta $1 con más de $2 días, salvo los $3 más nuevos. El nombre lleva la fecha, así que
# el orden alfabético es el del tiempo.
borrar_vencidos() {
  ls -1 "$1" | grep -E '^arrancar_.*\.tar(\.age)?$' | sort -r | tail -n "+$(($3 + 1))" |
    while IFS= read -r nombre; do
      [ -z "$(find "$1/${nombre}" -mtime "+$2")" ] || rm -f "$1/${nombre}" "$1/${nombre}.firma"
    done
}

depurar() {
  borrar_vencidos "$1" "${DIAS_RETENCION}" "${DIAS_RETENCION}"
  [ ! -d "$1/mensuales" ] ||
    borrar_vencidos "$1/mensuales" $((MESES_RETENCION_MENSUAL * 31)) "${MESES_RETENCION_MENSUAL}"
}

respaldar() {
  nombre="arrancar_$(date +%Y-%m-%d_%H%M%S).tar"
  # Restos de un respaldo cortado a la mitad (apagón, contenedor detenido).
  find "${CARPETA}" -maxdepth 1 -name '.trabajo.*' -mmin +1440 -exec rm -rf {} +
  trabajo='' etapa=guardar
  trap 'al_salir $? "${ERROR_LOCAL}"' EXIT
  trabajo=$(mktemp -d "${CARPETA}/.trabajo.XXXXXX")
  armar_paquete "${trabajo}" "${trabajo}/paquete.tar"
  etapa=guardar
  # Con el cambio de nombre al final, y lo escrito ya en el disco, nunca queda a la vista un respaldo a medias.
  # `sync -f` y no `sync` a secas: otro disco o una carpeta de red que no responda dejaría colgado el respaldo.
  sync -f "${CARPETA}"
  mv "${trabajo}/paquete.tar" "${CARPETA}/${nombre}"
  # Se depura antes del mensual: con el disco justo, lo vencido le deja lugar.
  depurar "${CARPETA}"
  guardar_mensual "${CARPETA}/${nombre}" "${trabajo}/conteos.txt"
  touch "${MARCA}"
  rm -f "${ERROR_LOCAL}"
  publicar_estado
  echo "Respaldo completado: ${nombre}"
  [ -n "${RESPALDO_CLAVE_PUBLICA:-}" ] || echo 'AVISO: sin copia fuera del servidor (RESPALDO_CLAVE_PUBLICA vacía).'
}

# Lee el paquete entero: la base, los archivos y sus huellas.
verificar() {
  paquete="$1"
  [ -f "${paquete}" ] || paquete="${CARPETA}/$1"
  trabajo=$(mktemp -d)
  trap 'rm -rf "${trabajo}"' EXIT
  tar -xf "${paquete}" -C "${trabajo}"
  pg_restore -f /dev/null "${trabajo}/base.dump"
  huellas_de_lo_empaquetado_coinciden "${trabajo}"
  tar -tzf "${trabajo}/config.tar.gz" >/dev/null
  [ -s "${trabajo}/conteos.txt" ]
  echo "Paquete correcto: $(basename "${paquete}")"
}

huellas_de_lo_empaquetado_coinciden() {
  mv "$1/archivos.sha256" "$1/esperadas"
  huellas_de_lo_empaquetado "$1"
  sort "$1/esperadas" >"$1/esperadas.ordenadas"
  sort "$1/archivos.sha256" | cmp -s - "$1/esperadas.ordenadas" || {
    echo 'ERROR: los archivos del paquete no coinciden con sus huellas.' >&2
    return 1
  }
}

firma_de() {
  openssl dgst -sha256 -hmac "${RESPALDO_CLAVE_FIRMA}" <"$1" | sed 's/^.*= *//'
}

# Cifra un paquete hacia el destino, si aún no está. Conserva su fecha, con la que se depura.
cifrar_y_copiar() {
  destino="$2/$(basename "$1").age"
  [ ! -f "${destino}" ] || return 0
  # Lo que ya está en la nube y se retiró de la espera no se vuelve a cifrar.
  ! solo_nube || [ ! -f "${RECIBOS}/${destino#"${EXTERNO}"/}" ] || return 0
  parcial=$(mktemp "${destino}.parcial.XXXXXX")
  # Si no cabe o el destino falla, no quedan pedazos que llenen el disco en cada reintento.
  age -r "${RESPALDO_CLAVE_PUBLICA}" -o "${parcial}" "$1" || { rm -f "${parcial}"; return 1; }
  # La firma se escribe antes: ninguna copia queda a la vista sin ella.
  if [ -n "${RESPALDO_CLAVE_FIRMA:-}" ]; then
    firma_de "${parcial}" >"${destino}.firma" || { rm -f "${parcial}" "${destino}.firma"; return 1; }
  fi
  touch -r "$1" "${parcial}"
  # Van cifradas: cualquiera puede leerlas, para que otro programa las pueda subir o copiar sin ser root.
  chmod 644 "${parcial}"
  [ ! -f "${destino}.firma" ] || chmod 644 "${destino}.firma"
  mv "${parcial}" "${destino}"
  echo "Copia externa: $(basename "${destino}")"
}

# En la espera para la nube, lo que ya se comprobó allá solo ocuparía disco.
retirar_subidas() {
  for copia in "${EXTERNO}"/arrancar_*.age "${EXTERNO}"/mensuales/arrancar_*.age; do
    [ ! -f "${RECIBOS}/${copia#"${EXTERNO}"/}" ] || rm -f "${copia}" "${copia}.firma"
  done
}

copiar_fuera() {
  if [ -z "${RESPALDO_CLAVE_PUBLICA:-}" ]; then
    rm -f "${ERROR_EXTERNO}"
    ! hay_nube || anotar_error "${ERROR_EXTERNO}" llave
    publicar_estado
    hay_nube || return 0
    echo 'ERROR: para subir a la nube falta RESPALDO_CLAVE_PUBLICA: solo sale lo cifrado.' >&2
    return 1
  fi
  etapa=destino
  trap 'al_salir $? "${ERROR_EXTERNO}"' EXIT
  # La marca de la espera lo dice: si luego se quita la nube, esa carpeta del servidor no pasa por copia de fuera.
  ! solo_nube || echo "${MARCA_DE_ESPERA}" >"${EXTERNO}/.destino-arrancar"
  # Sin este archivo, un disco sin montar pasaría por el destino y la «copia externa» quedaría en el servidor.
  if [ ! -f "${EXTERNO}/.destino-arrancar" ] ||
    { ! solo_nube && grep -qx "${MARCA_DE_ESPERA}" "${EXTERNO}/.destino-arrancar"; }; then
    echo "ERROR: el destino externo no está disponible (falta su archivo .destino-arrancar)." >&2
    return 1
  fi
  etapa=copia
  [ -n "${RESPALDO_CLAVE_FIRMA:-}" ] || echo 'AVISO: copias sin firma (RESPALDO_CLAVE_FIRMA vacía).'
  mkdir -p "${EXTERNO}/mensuales"
  chmod 755 "${EXTERNO}/mensuales"
  find "${EXTERNO}" -name '*.parcial.*' -mmin +1440 -delete
  for paquete in "${CARPETA}"/arrancar_*.tar; do
    [ ! -f "${paquete}" ] || cifrar_y_copiar "${paquete}" "${EXTERNO}"
  done
  for paquete in "${CARPETA}"/mensuales/arrancar_*.tar; do
    [ ! -f "${paquete}" ] || cifrar_y_copiar "${paquete}" "${EXTERNO}/mensuales"
  done
  ! solo_nube || retirar_subidas
  depurar "${EXTERNO}"
  touch "${MARCA_EXTERNA}"
  rm -f "${ERROR_EXTERNO}"
  publicar_estado
}

# Una marca con fecha futura (reloj adelantado y luego corregido) no cuenta: detendría el respaldo hasta esa fecha.
reciente() {
  [ -n "$(find "$1" -mmin "-$2" 2>/dev/null)" ] && [ "$(date -r "$1" +%s)" -le $(($(date +%s) + 300)) ]
}

# 26 horas: el respaldo es diario y se deja un margen. La copia externa cuenta solo si está configurada.
al_dia() {
  reciente "${MARCA}" 1560 && { [ -z "${RESPALDO_CLAVE_PUBLICA:-}" ] || reciente "${MARCA_EXTERNA}" 1560; }
}

# Cada paso corre en su propio proceso: así un fallo lo detiene entero, sin detener el servicio.
servir() {
  publicar_estado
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
    # Un destino externo caído no invalida el respaldo recién hecho: no debe frenar «Actualizar» ni «Volver atrás».
    sh "$0" copiar || echo 'ERROR: el respaldo quedó en el servidor, pero la copia externa falló.' >&2
    ;;
  verificar) verificar "${2:?Diga qué paquete verificar}" ;;
  copiar) copiar_fuera ;;
  salud) al_dia ;;
  *) echo "Orden desconocida: $1" >&2 && exit 2 ;;
esac
