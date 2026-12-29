#!/usr/bin/env bash
# Abre, instala y deshace versiones de Arrancar en el servidor del cliente (docs/INSTALACION.md).
#   sudo ./version.sh abrir /media/usb/arrancar-AAAA.MM.DD-amd64.tar    comprueba la firma y la deja lista
#   sudo ./version.sh actualizar AAAA.MM.DD                            respalda e instala la que se abrió
#   sudo ./version.sh volver                                           regresa a la anterior
# Se corre siempre el instalado en /opt/arrancar, nunca el que venga en una memoria USB.
set -euo pipefail
umask 077

RAIZ=${ARRANCAR_RAIZ:-/opt/arrancar}
FIRMANTES=${ARRANCAR_FIRMANTES:-/etc/arrancar/firmantes}
# Prefijo de las imágenes y segundos que se espera a la aplicación: se cambian solo para probar.
IMAGEN=${ARRANCAR_IMAGEN:-arrancar}
ESPERA=${ARRANCAR_ESPERA:-300}
VERSIONES=$RAIZ/versiones
ESTADO=$RAIZ/actualizacion.estado
PATRON='^[0-9]{4}\.[0-9]{2}\.[0-9]{2}(\.[0-9]+)?$'
ARCHIVOS=(docker-compose.yml Caddyfile postgres/init/01-roles.sh respaldo/respaldo.sh respaldo/restaurar.sh
  respaldo/conteos.sql config/instalacion.ejemplo.json .env.ejemplo version.sh INSTALACION.md)
# La versión y el modo de HTTPS salen siempre de .env, no de la terminal.
unset VERSION COMPOSE_FILE MODO_TLS ACMEDNS_URL ACMEDNS_USUARIO ACMEDNS_CLAVE ACMEDNS_SUBDOMINIO DNS_PUBLICOS
# De la actualización en curso: versión anterior, versión nueva y respaldo previo.
DE='' A='' PAQUETE=''

morir() {
  echo "ERROR: $*" >&2
  exit 1
}

# El valor de la clave $2 en el archivo $1; se lee como texto, nunca se ejecuta.
leer() {
  [ ! -f "$1" ] || sed -n "s/^$2=//p" "$1" | head -n 1
}

# El valor de la clave $1 de .env como lo entiende Compose: manda la última línea, sin comillas ni espacios alrededor y sin
# el « # comentario» del final. Si el valor está vacío, Compose NO quita el comentario: aquí también sale, empezando con #.
del_env() {
  sed -n "s/^$1=//p" "$RAIZ/.env" | tail -n 1 |
    sed -e 's/\r$//' -e 's/^[[:space:]]*//' -e '/^["'\'']/!s/ #.*$//' -e 's/[[:space:]]*$//' \
      -e 's/^"\([^"]*\)".*$/\1/' -e "s/^'\([^']*\)'.*$/\1/"
}

compose() {
  (cd "$RAIZ" && docker compose "$@")
}

# ---------------------------------------------------------------- comprobaciones

exigir_root() {
  [ "$(id -u)" = 0 ] || morir 'Córralo como root: sudo ./version.sh ...'
}

es_de_root() {
  [ "$(stat -c %u "$1")" = 0 ]
}

# De root y sin permiso de escritura para nadie más.
protegido() {
  [ -e "$1" ] && es_de_root "$1" && [ $((8#$(stat -c %a "$1") & 8#022)) -eq 0 ]
}

comprobar_firmantes() {
  { protegido "$(dirname "$FIRMANTES")" && protegido "$FIRMANTES"; } ||
    morir "Falta $FIRMANTES, o alguien más que root puede cambiarlo. No se abre ninguna versión."
}

# $1: bytes que se necesitan; $2: la carpeta donde se escribirán.
exigir_espacio() {
  local libres
  libres=$(($(df -Pk "$2" | awk 'NR == 2 { print $4 }') * 1024))
  [ "$libres" -ge "$1" ] ||
    morir "No hay espacio: se necesitan $((($1 >> 30) + 1)) GB en «$2» y quedan $((libres >> 30))."
}

tiene_sse42() {
  grep -qw sse4_2 /proc/cpuinfo
}

# Una versión con guiones (instalaciones de antes) se compara con puntos; lo que no es fecha es lo más viejo.
comparable() {
  local version=${1//-/.}
  if [[ $version =~ $PATRON ]]; then echo "$version"; else echo 0; fi
}

es_mas_nueva() {
  local a b
  a=$(comparable "$1")
  b=$(comparable "$2")
  [ "$a" != "$b" ] && [ "$(printf '%s\n%s\n' "$a" "$b" | sort -V | tail -n 1)" = "$a" ]
}

version_instalada() {
  leer "$RAIZ/.env" VERSION
}

exigir_mas_nueva() {
  es_mas_nueva "$1" "$(version_instalada)" ||
    morir "La versión $1 no es más nueva que la instalada ($(version_instalada))." \
      'Para regresar a la anterior use «version.sh volver».'
}

comprobar_sumas() {
  local malas
  malas=$(cd "$1" && sha256sum --strict --quiet -c SUMAS 2>/dev/null) ||
    morir "El archivo se dañó en este disco: no coinciden las sumas de: $(sed 's/: .*//' <<<"$malas" | tr '\n' ' ')"
}

comprobar_arquitectura() {
  local paquete servidor
  paquete=$(leer "$1/MANIFIESTO" arquitectura)
  servidor=$(docker version --format '{{.Server.Arch}}')
  [ "$paquete" = "$servidor" ] || morir "Esta versión es para «$paquete» y este servidor es «$servidor»."
  [ "$paquete" != amd64 ] || tiene_sse42 ||
    morir 'El procesador de este equipo es demasiado antiguo para Arrancar (le falta SSE4.2).'
}

# ---------------------------------------------------------------- imágenes

imagenes_de() {
  printf '%s\n' "$IMAGEN:$1" "$IMAGEN-respaldo:$1" "$IMAGEN-caddy:$1" "$IMAGEN-postgres:$1"
}

# Las cuatro están y son de este procesador; las tres construidas dicen además de qué versión son.
imagenes_correctas() {
  local version=$1 nombre datos arquitectura
  arquitectura=$(leer "$VERSIONES/$version/MANIFIESTO" arquitectura)
  for nombre in $(imagenes_de "$version"); do
    datos=$(docker image inspect -f '{{.Architecture}} {{index .Config.Labels "arrancar.version"}}' "$nombre" 2>/dev/null) ||
      return 1
    case "$nombre" in
      "$IMAGEN-postgres:"*) [ "${datos%% *}" = "$arquitectura" ] || return 1 ;;
      *) [ "$datos" = "$arquitectura $version" ] || return 1 ;;
    esac
  done
}

cargar_imagenes() {
  docker load -i "$VERSIONES/$1/imagenes.tar.gz" >/dev/null && imagenes_correctas "$1" ||
    morir "No se pudieron cargar las imágenes de la versión $1."
}

# Una versión ya abierta: está, sus sumas cuadran y sus imágenes están (o se vuelven a cargar).
comprobar_abierta() {
  [ -f "$VERSIONES/$1/SUMAS" ] || morir "Primero abra la versión: version.sh abrir <archivo>."
  comprobar_sumas "$VERSIONES/$1"
  imagenes_correctas "$1" || cargar_imagenes "$1"
}

# ---------------------------------------------------------------- colocar los archivos

# $1.nuevo, ya en disco, pasa a ser $1: tras un corte de luz queda el archivo viejo o el nuevo, nunca uno a medias.
reemplazar() {
  sync -f "$1.nuevo" && mv -f "$1.nuevo" "$1"
}

# Al renombrar queda un archivo nuevo y no uno sobrescrito: así no se daña un guion que esté corriendo.
copiar_archivo() {
  local origen=$1 destino=$2 modo=644
  [ ! -x "$origen" ] || modo=755
  # Se usa también dentro de cadenas `&&`, donde `set -e` no detiene: cada paso responde por sí mismo.
  mkdir -p "$(dirname "$destino")" || return 1
  [ "$(dirname "$destino")" = "$RAIZ" ] || chmod 755 "$(dirname "$destino")" || return 1
  cp --remove-destination "$origen" "$destino.nuevo" && chmod "$modo" "$destino.nuevo" && reemplazar "$destino"
}

# .env no se toca salvo VERSION (si no lo hay, sale del ejemplo), y va al final: es lo que dice qué versión quedó.
poner_version() {
  local env=$RAIZ/.env nuevo=$RAIZ/.env.nuevo
  if [ -f "$env" ]; then
    cp -p "$env" "$nuevo" || return 1
  else
    install -m 600 "$VERSIONES/$1/.env.ejemplo" "$nuevo" || return 1
  fi
  if grep -q '^VERSION=' "$nuevo"; then
    sed -i "s/^VERSION=.*/VERSION=$1/" "$nuevo" || return 1
  else
    printf '\nVERSION=%s\n' "$1" >>"$nuevo" || return 1
  fi
  reemplazar "$env" && sync -f "$RAIZ"
}

colocar() {
  local carpeta=$VERSIONES/$1 archivo
  for archivo in "${ARCHIVOS[@]}" $(cd "$carpeta" && ls caddy/tls/*.caddy 2>/dev/null || true); do
    copiar_archivo "$carpeta/$archivo" "$RAIZ/$archivo" || return 1
  done
  poner_version "$1"
}

# Con algo a medias, antes de la primera orden de Compose vuelve el archivo de la versión que dice .env: con uno
# dañado no corre ninguna. Una instalación que venía de git no tiene esa carpeta y conserva el suyo.
reponer_compose() {
  local origen
  origen=$VERSIONES/$(version_instalada)/docker-compose.yml
  case "$(leer "$ESTADO" estado)" in
    empezada | restaurando | restaurada)
      [ ! -f "$origen" ] || copiar_archivo "$origen" "$RAIZ/docker-compose.yml"
      ;;
  esac
}

# ---------------------------------------------------------------- abrir

# Se copia a una carpeta de root, y se comprueba y se abre la copia: la de la USB puede cambiar entre tanto.
copiar_y_comprobar_firma() {
  local archivo=$1 copia=$VERSIONES/.paquete.tar
  cp "$archivo" "$copia"
  cp "$archivo.sig" "$copia.sig"
  ssh-keygen -Y verify -f "$FIRMANTES" -I arrancar -n arrancar-version -s "$copia.sig" <"$copia" >/dev/null 2>&1 ||
    morir 'La firma no es válida: el archivo está dañado o no lo hizo Arrancar. No se abrió.' \
      'Vuelva a copiarlo; si se repite, llame a soporte.'
}

# Extrae la copia ya comprobada y deja en `version` la que trae.
extraer() {
  local entrante=$VERSIONES/.entrante
  mkdir "$entrante"
  tar --no-same-owner -xf "$VERSIONES/.paquete.tar" -C "$entrante" 2>/dev/null || true
  version=$(leer "$entrante/MANIFIESTO" version)
  [ "$(leer "$entrante/MANIFIESTO" producto)" = arrancar ] && [ "$(leer "$entrante/MANIFIESTO" formato)" = 1 ] &&
    [[ $version =~ $PATRON ]] || morir 'Este archivo no es una versión de Arrancar que este servidor sepa abrir.'
}

limpiar_entrante() {
  rm -rf "${VERSIONES:?}/.entrante" "${VERSIONES:?}/.paquete.tar" "${VERSIONES:?}/.paquete.tar.sig"
}

guardar_version() {
  rm -rf "${VERSIONES:?}/$1"
  mv "$VERSIONES/.entrante" "$VERSIONES/$1"
  cargar_imagenes "$1"
}

abrir() {
  local archivo=$1 version
  comprobar_firmantes
  [ -f "$archivo" ] || morir "No existe el archivo «$archivo»."
  [ -f "$archivo.sig" ] || morir "Falta la firma: copie también «$(basename "$archivo").sig» junto al archivo."
  mkdir -p "$VERSIONES"
  limpiar_entrante
  exigir_espacio $(($(stat -Lc %s "$archivo") * 3)) "$VERSIONES"
  trap limpiar_entrante EXIT
  copiar_y_comprobar_firma "$archivo"
  extraer
  comprobar_arquitectura "$VERSIONES/.entrante"
  exigir_mas_nueva "$version"
  comprobar_sumas "$VERSIONES/.entrante"
  guardar_version "$version"
  # .env es lo último que se coloca: sin él, la primera instalación no se ha hecho o quedó a medias.
  if [ -f "$RAIZ/.env" ] && [ -f "$RAIZ/docker-compose.yml" ]; then
    echo "Versión $version abierta; no se ha cambiado nada. Para instalarla: ./version.sh actualizar $version"
  else
    colocar "$version"
    echo "Versión $version lista para la primera instalación. Complete $RAIZ/.env y corra: docker compose up -d"
  fi
}

# ---------------------------------------------------------------- estado y servicios

# `sync -f` y no `sync` a secas: un disco externo o una carpeta de red que no responde dejaría colgada la orden.
anotar() {
  printf 'de=%s\na=%s\npaquete=%s\nestado=%s\n' "$DE" "$A" "$PAQUETE" "$1" >"$ESTADO.nuevo"
  sync -f "$RAIZ"
  mv "$ESTADO.nuevo" "$ESTADO"
  sync -f "$RAIZ"
}

cargar_estado() {
  DE=$(leer "$ESTADO" de)
  A=$(leer "$ESTADO" a)
  PAQUETE=$(leer "$ESTADO" paquete)
}

salud_de() {
  local contenedor
  contenedor=$(compose ps -q "$1")
  [ -n "$contenedor" ] && docker inspect -f '{{.State.Health.Status}}' "$contenedor"
}

# `up` no basta: la aplicación puede caerse al arrancar.
esperar_la_app() {
  local fin=$((SECONDS + ESPERA))
  while true; do
    [ "$(salud_de app || true)" != healthy ] || return 0
    [ "$SECONDS" -lt "$fin" ] || return 1
    sleep 2
  done
}

levantar() {
  compose up -d </dev/null && esperar_la_app
}

detener() {
  compose stop app respaldo </dev/null
  # `nube` no existe en las instalaciones más viejas.
  compose stop nube </dev/null 2>/dev/null || true
}

reanudar() {
  compose start app respaldo </dev/null || true
  compose start nube </dev/null 2>/dev/null || true
}

# Deja en PAQUETE el respaldo recién hecho y comprobado.
respaldar() {
  local salida
  salida=$(compose run --rm -T respaldo una-vez </dev/null) || return 1
  echo "$salida"
  PAQUETE=$(sed -n 's/^Respaldo completado: //p' <<<"$salida")
  [ -n "$PAQUETE" ] && compose run --rm -T --no-deps respaldo verificar "$PAQUETE" </dev/null
}

carpeta_de_respaldos() {
  local carpeta
  carpeta=$(leer "$RAIZ/.env" RESPALDO_CARPETA_LOCAL)
  carpeta=${carpeta:-./respaldos}
  case "$carpeta" in
    /*) echo "$carpeta" ;;
    *) echo "$RAIZ/${carpeta#./}" ;;
  esac
}

# ---------------------------------------------------------------- actualizar

# Tres veces el último respaldo más 2 GB.
exigir_espacio_para_respaldar() {
  local carpeta ultimo=0 paquete
  carpeta=$(carpeta_de_respaldos)
  for paquete in "$carpeta"/arrancar_*.tar; do
    [ ! -f "$paquete" ] || ultimo=$(stat -c %s "$paquete")
  done
  [ -d "$carpeta" ] || carpeta=$RAIZ
  exigir_espacio $((ultimo * 3 + (2 << 30))) "$carpeta"
}

# Con un HTTPS mal puesto Caddy no arranca, o no puede renovar y se nota semanas después. Nunca se muestran los valores.
comprobar_modo_tls() {
  local modo clave faltan=()
  modo=$(del_env MODO_TLS)
  case "${modo:-publico}" in
    publico) return 0 ;;
    dns) ;;
    *) morir "MODO_TLS debe ser «publico» o «dns»; dice «$modo»." ;;
  esac
  for clave in ACMEDNS_URL ACMEDNS_USUARIO ACMEDNS_CLAVE ACMEDNS_SUBDOMINIO DNS_PUBLICOS; do
    [[ $(del_env "$clave") != '#'* ]] ||
      morir "En .env, $clave tiene un comentario en lugar del valor: ponga los comentarios en su propia línea."
  done
  for clave in ACMEDNS_URL ACMEDNS_USUARIO ACMEDNS_CLAVE ACMEDNS_SUBDOMINIO; do
    [ -n "$(del_env "$clave")" ] || faltan+=("$clave")
  done
  [ ${#faltan[@]} -eq 0 ] || morir "Con MODO_TLS=dns falta en .env: ${faltan[*]}."
  [[ $(del_env ACMEDNS_URL) == https://* ]] || morir 'ACMEDNS_URL debe empezar con https://.'
}

# Todo lo que se puede saber antes de detener nada.
comprobar_antes() {
  comprobar_abierta "$1"
  exigir_mas_nueva "$1"
  comprobar_modo_tls
  compose --project-directory "$RAIZ" --env-file "$RAIZ/.env" -f "$VERSIONES/$1/docker-compose.yml" config -q ||
    morir "El .env no le basta a la versión $1. No se cambió nada."
  [ "$(salud_de postgres || true)" = healthy ] ||
    morir 'La base de datos no está sana: vea «docker compose ps». No se cambió nada.'
  exigir_espacio_para_respaldar
}

# Borra las versiones más viejas que la anterior, con sus imágenes.
conservar() {
  local carpeta version
  for carpeta in "$VERSIONES"/*/; do
    version=$(basename "$carpeta")
    { [ "$version" != "$A" ] && [ "$version" != "$DE" ] && es_mas_nueva "$A" "$version"; } || continue
    docker image rm $(imagenes_de "$version") >/dev/null 2>&1 || true
    rm -rf "${carpeta:?}"
  done
}

aplicar() {
  colocar "$A"
  if ! levantar; then
    compose stop app </dev/null || true
    morir "La versión $A no arrancó. La aplicación quedó cerrada para no perder datos." \
      'Vea «docker compose logs migrar app caddy» y corra «version.sh volver».'
  fi
  anotar terminada
  conservar
  echo "Versión $A instalada."
}

preparar_y_aplicar() {
  comprobar_antes "$1"
  DE=$(version_instalada)
  A=$1
  detener
  if ! respaldar; then
    reanudar
    morir "El respaldo previo falló. No se actualizó nada y la aplicación sigue en la versión $DE."
  fi
  anotar empezada
  aplicar
}

# Con una actualización a medias solo se admite repetirla (o volver).
retomar() {
  local nueva=$1
  cargar_estado
  [ "$A" = "$nueva" ] ||
    morir "Hay una actualización a $A sin terminar: repita «version.sh actualizar $A» o corra «version.sh volver»."
  # Si .env ya dice la nueva, la base puede estar a medias: no se hace otro respaldo, el bueno es el anotado.
  if [ "$(version_instalada)" = "$nueva" ]; then
    comprobar_abierta "$nueva"
    aplicar
  else
    preparar_y_aplicar "$nueva"
  fi
}

actualizar() {
  [[ $1 =~ $PATRON ]] || morir 'Primero abra la versión: version.sh abrir <archivo>.'
  reponer_compose
  case "$(leer "$ESTADO" estado)" in
    empezada) retomar "$1" ;;
    restaurando | restaurada) morir 'Hay una vuelta atrás sin terminar: repita «version.sh volver».' ;;
    *) preparar_y_aplicar "$1" ;;
  esac
}

# ---------------------------------------------------------------- volver

# Sin migraciones de por medio solo cambian imágenes y guiones: no se pierde nada.
volver_sin_datos() {
  compose stop app </dev/null
  colocar "$DE"
  if ! levantar; then
    compose stop app </dev/null || true
    morir "La versión $DE no arrancó. Vea «docker compose logs migrar app caddy» y repita «version.sh volver»."
  fi
  rm -f "$ESTADO"
  echo "Se volvió a la versión $DE. No se perdió ningún dato."
}

pedir_confirmacion() {
  local respuesta=''
  echo "La versión $A cambió la base de datos: para volver a $DE se restaura el respaldo previo, $PAQUETE."
  echo 'SE PIERDE TODO LO REGISTRADO DESPUÉS DE ESE RESPALDO.'
  echo 'Escriba PERDER para seguir:'
  read -r respuesta || true
  [ "$respuesta" = PERDER ] || morir 'No se escribió PERDER: no se cambió nada.'
}

# Si algo falla antes de borrar, la aplicación vuelve a como estaba (cerrada si la actualización quedó a medias).
abortar_vuelta() {
  [ "$(leer "$ESTADO" estado)" != terminada ] || reanudar
  morir "$1 No se borró nada."
}

rescatar_y_verificar() {
  local previo=$PAQUETE
  detener
  respaldar || abortar_vuelta 'El respaldo de rescate falló.'
  PAQUETE=$previo
  compose run --rm -T --no-deps respaldo verificar "$PAQUETE" </dev/null ||
    abortar_vuelta "El respaldo previo «$PAQUETE» no está o no se puede leer."
}

borrar_datos() {
  local proyecto volumen
  compose down --remove-orphans </dev/null || return 1
  proyecto=$(compose config | sed -n 's/^name: *//p' | head -n 1)
  [ -n "$proyecto" ] || return 1
  for volumen in "${proyecto}_datos-postgres" "${proyecto}_archivos"; do
    ! docker volume inspect "$volumen" >/dev/null 2>&1 || docker volume rm "$volumen" >/dev/null || return 1
  done
}

restaurar_previo() {
  borrar_datos && colocar "$DE" &&
    compose up -d postgres </dev/null &&
    compose run --rm -T restaurar "$PAQUETE" </dev/null &&
    compose exec -T postgres psql -U postgres -d arrancar -c 'delete from core.sesiones' </dev/null
}

# Con los datos ya restaurados no se vuelven a borrar: repetir solo levanta la aplicación.
abrir_restaurada() {
  colocar "$DE"
  if ! levantar; then
    compose stop app </dev/null || true
    morir "La versión $DE no arrancó con los datos restaurados. Vea «docker compose logs migrar app» y repita «version.sh volver»."
  fi
  rm -f "$ESTADO"
  echo "Se volvió a la versión $DE con el respaldo $PAQUETE."
  echo 'Revise los usuarios de soporte (guía, «Después de restaurar»).'
}

volver_con_datos() {
  if [ "$(leer "$ESTADO" estado)" != restaurando ]; then
    [ -f "$(carpeta_de_respaldos)/$PAQUETE" ] ||
      morir "El respaldo previo «$PAQUETE» no está o no se puede leer. No se borró nada."
    pedir_confirmacion
    rescatar_y_verificar
    anotar restaurando
  fi
  restaurar_previo ||
    morir 'La vuelta atrás quedó sin terminar: corrija lo que dice arriba y repita «version.sh volver».'
  anotar restaurada
  abrir_restaurada
}

migraciones_iguales() {
  [ -f "$VERSIONES/$A/MIGRACIONES" ] && cmp -s "$VERSIONES/$DE/MIGRACIONES" "$VERSIONES/$A/MIGRACIONES"
}

volver() {
  cargar_estado
  { [ -n "$DE" ] && [ -f "$VERSIONES/$DE/SUMAS" ]; } || morir 'No hay una versión anterior guardada a la cual volver.'
  comprobar_abierta "$DE"
  reponer_compose
  case "$(leer "$ESTADO" estado)" in
    restaurada) abrir_restaurada ;;
    restaurando) volver_con_datos ;;
    *) if migraciones_iguales; then volver_sin_datos; else volver_con_datos; fi ;;
  esac
}

principal() {
  exigir_root
  mkdir -p "$RAIZ"
  exec 9>"$RAIZ/.version.candado"
  flock -n 9 || morir 'Ya hay otra orden de versión corriendo.'
  case "${1:-}" in
    abrir) abrir "$(realpath -m "${2:?Diga qué archivo abrir}")" ;;
    actualizar) actualizar "${2:?Diga a qué versión actualizar}" ;;
    volver) volver ;;
    *)
      echo 'Uso: version.sh abrir <archivo.tar> | actualizar <versión> | volver' >&2
      exit 2
      ;;
  esac
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then principal "$@"; fi
