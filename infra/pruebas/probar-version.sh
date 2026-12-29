#!/usr/bin/env bash
# Las reglas de `version.sh` y del armado, sin Docker ni internet: con un `docker` simulado, una llave desechable y
# archivos mínimos. Tarda segundos. Con Docker de verdad: probar-version-real.sh.
#   npm run probar:version
set -euo pipefail

REPO=$(cd "$(dirname "$0")/../.." && pwd)
T=$(mktemp -d)
trap 'rm -rf "${T:?}"' EXIT
export FALSO="$T/falso" RAIZ="$T/raiz" VERSION_SH="$REPO/infra/version/version.sh"
CASOS=0

paso() { printf '== %s\n' "$1"; }
fallar() {
  echo "FALLA: $1" >&2
  [ ! -f "$T/salida" ] || cat "$T/salida" >&2
  exit 1
}

# ---------------------------------------------------------------- docker simulado

mkdir -p "$T/bin" "$FALSO/fallas"
cat >"$T/bin/docker" <<'FIN'
#!/usr/bin/env bash
echo "$*" >>"$FALSO/llamadas"
falla() { [ -f "$FALSO/fallas/$1" ]; }
case "$1 $2" in
  'version --format') if falla arm64; then echo arm64; else echo amd64; fi ;;
  'image inspect')
    nombre=${@: -1}
    echo "amd64 ${nombre##*:}" ;;
  'inspect -f') echo healthy ;;
  compose*)
    shift
    archivo=docker-compose.yml
    while [[ ${1:-} == --* || ${1:-} == -f ]]; do
      [ "$1" != -f ] || archivo=$2
      shift 2
    done
    # Como el de verdad: con el archivo vacío o ausente no corre ninguna orden.
    [ -s "$archivo" ] || { echo 'empty compose file' >&2; exit 1; }
    case "$1" in
      config) [ "${2:-}" = -q ] || echo 'name: falso' ;;
      ps) echo "id-$3" ;;
      up) ! falla up || [ "${3:-}" = postgres ] || exit 1 ;;
      run)
        case "$*" in
          *' respaldo una-vez')
            falla respaldo && exit 1
            nombre="arrancar_$(date +%F)_$(date +%H%M%S%N).tar"
            mkdir -p respaldos && echo datos >"respaldos/$nombre"
            echo "Respaldo completado: $nombre" ;;
          *' respaldo verificar '*) ! falla verificar && [ -f "respaldos/${@: -1}" ] ;;
          *' restaurar '*) ! falla restaurar ;;
        esac ;;
    esac ;;
esac
FIN
chmod +x "$T/bin/docker"
# `cp` que, con la falla `corte`, deja vacío el Compose que estaba escribiendo, como un corte de luz.
cat >"$T/bin/cp" <<'FIN'
#!/usr/bin/env bash
destino=${@: -1}
if [ -f "$FALSO/fallas/corte" ] && [[ $destino == "$RAIZ"/docker-compose.yml* ]]; then
  : >"$destino"
  exit 1
fi
exec /bin/cp "$@"
FIN
chmod +x "$T/bin/cp"
export PATH="$T/bin:$PATH"

con_falla() { touch "$FALSO/fallas/$1"; }
sin_falla() { rm -f "${FALSO:?}/fallas/${1:?}"; }

# ---------------------------------------------------------------- archivos de versión mínimos

ssh-keygen -q -t ed25519 -N '' -C arrancar-version -f "$T/llave"
ssh-keygen -q -t ed25519 -N '' -C arrancar-version -f "$T/otra-llave"
export ARRANCAR_FIRMANTES="$T/etc/firmantes" ARRANCAR_RAIZ="$RAIZ" ARRANCAR_ESPERA=3
mkdir -p "$T/etc" && chmod 755 "$T/etc"
echo "arrancar namespaces=\"arrancar-version\" $(cut -d' ' -f1,2 "$T/llave.pub")" >"$ARRANCAR_FIRMANTES"
chmod 644 "$ARRANCAR_FIRMANTES"

# shellcheck source=/dev/null
source "$REPO/herramientas/version/armar.sh"

# paquete <versión> [migración] [ajuste]: arma y firma un archivo; el ajuste cambia la carpeta antes de las sumas.
paquete() {
  local version=$1 migracion=${2:-base} ajuste=${3:-true} carpeta="$T/p-$1"
  rm -rf "${carpeta:?}" && mkdir -p "$carpeta"
  copiar_contenido "$REPO" "$carpeta"
  echo "imagenes $version" >"$carpeta/imagenes.tar.gz"
  printf 'formato=1\nproducto=arrancar\nversion=%s\narquitectura=amd64\n' "$version" >"$carpeta/MANIFIESTO"
  echo "$migracion servidor/src/modulos/x/migraciones/0000.sql" >"$carpeta/MIGRACIONES"
  eval "$ajuste"
  (cd "$carpeta" && find . -type f ! -name SUMAS -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum >SUMAS)
  [ -z "${DANAR:-}" ] || echo 'dañado' >>"$carpeta/Caddyfile"
  archivo="$T/arrancar-$version-amd64.tar"
  (cd "$carpeta" && tar -cf "$archivo" -- $(ls -A))
  rm -f "${archivo:?}.sig"
  ssh-keygen -q -Y sign -f "$T/${CON_LLAVE:-llave}" -n "${ESPACIO:-arrancar-version}" "$archivo"
}

# Corre version.sh como si fuera root: solo se sustituye la comprobación de root.
version() {
  bash -c 'source "$VERSION_SH"; exigir_root() { :; }; es_de_root() { :; }; principal "$@"' -- "$@" >"$T/salida" 2>&1
}

bien() {
  CASOS=$((CASOS + 1))
  version "$@" || fallar "version.sh $* debía terminar bien"
}

# mal <texto del error> <orden…>
mal() {
  local texto=$1
  shift
  CASOS=$((CASOS + 1))
  if version "$@"; then fallar "version.sh $* debía fallar"; fi
  grep -qF "$texto" "$T/salida" || fallar "version.sh $*: se esperaba «$texto»"
}

llamado() { grep -qE -e "$1" "$FALSO/llamadas"; }
no_llamado() { if llamado "$1"; then fallar "$2"; fi; }
veces() { grep -cE -e "$1" "$FALSO/llamadas" || true; }
limpiar_llamadas() { : >"$FALSO/llamadas"; }
instalada() { sed -n 's/^VERSION=//p' "$RAIZ/.env"; }
# Todo lo de la instalación, para comprobar que un rechazo no toca nada.
foto() { (cd "$RAIZ" && find . -type f ! -name .version.candado -exec sha256sum {} + | sort -k2); }
archivo_de() { echo "$T/arrancar-$1-amd64.tar"; }

# Una instalación nueva con la versión A, ya con datos propios.
instalacion() {
  rm -rf "${RAIZ:?}" "${FALSO:?}/fallas"
  mkdir -p "$RAIZ" "$FALSO/fallas"
  paquete 2027.01.15 a
  bien abrir "$(archivo_de 2027.01.15)"
  echo 'DOMINIO=finca.example' >>"$RAIZ/.env"
  echo '{"propio":1}' >"$RAIZ/config/instalacion.json"
  mkdir -p "$RAIZ/respaldos" && echo viejo >"$RAIZ/respaldos/arrancar_2027-01-01_000000.tar"
  limpiar_llamadas
}

propios() {
  (cd "$RAIZ" && grep -v '^VERSION=' .env && cat config/instalacion.json respaldos/arrancar_2027-01-01_000000.tar)
}

# ---------------------------------------------------------------- abrir

paso 'Primera instalación'
instalacion
[ "$(instalada)" = 2027.01.15 ] || fallar 'no anotó la versión'
[ "$(stat -c %a "$RAIZ/.env")" = 600 ] || fallar '.env no quedó 600'
[ "$(stat -c %a "$RAIZ/Caddyfile")" = 644 ] && [ "$(stat -c %a "$RAIZ/postgres/init")" = 755 ] || fallar 'permisos'
[ -x "$RAIZ/version.sh" ] || fallar 'version.sh no quedó instalado'

paso 'Un archivo bueno se abre sin detener nada'
paquete 2027.02.15 a
bien abrir "$(archivo_de 2027.02.15)"
no_llamado 'compose stop|compose up' 'abrir tocó los servicios'
[ "$(instalada)" = 2027.01.15 ] && [ -f "$RAIZ/versiones/2027.02.15/SUMAS" ] || fallar 'no quedó abierta'
[ ! -e "$RAIZ/versiones/.entrante" ] && [ ! -e "$RAIZ/versiones/.paquete.tar" ] || fallar 'quedaron restos'

paso 'Alterado, sin firma, con otra llave u otro espacio: no se extrae ni se carga nada'
instalacion
antes=$(foto)
rechazado() {
  mal "$1" abrir "$(archivo_de 2027.03.15)"
  [ "$(foto)" = "$antes" ] || fallar "el rechazo «$1» cambió la instalación"
  no_llamado '^load|compose' "el rechazo «$1» llamó a docker"
}
paquete 2027.03.15
printf 'X' | dd of="$(archivo_de 2027.03.15)" bs=1 seek=1000 conv=notrunc status=none
rechazado 'La firma no es válida'
paquete 2027.03.15
rm -f "${T:?}/arrancar-2027.03.15-amd64.tar.sig"
rechazado 'Falta la firma'
CON_LLAVE=otra-llave paquete 2027.03.15
rechazado 'La firma no es válida'
ESPACIO=otro-uso paquete 2027.03.15
rechazado 'La firma no es válida'
paquete 2027.03.15
chmod 666 "$ARRANCAR_FIRMANTES"
rechazado 'alguien más que root'
chmod 644 "$ARRANCAR_FIRMANTES"

paso 'Versión igual, menor o mayor'
mal 'no es más nueva' abrir "$(archivo_de 2027.01.15)"
paquete 2027.01.14
mal 'no es más nueva' abrir "$(archivo_de 2027.01.14)"
paquete 2027.01.15.1
bien abrir "$(archivo_de 2027.01.15.1)"

paso 'Otra arquitectura, otro producto, una suma mala bien firmada'
paquete 2027.03.15
con_falla arm64
mal 'es para «amd64» y este servidor es «arm64»' abrir "$(archivo_de 2027.03.15)"
sin_falla arm64
paquete 2027.03.15 base 'sed -i s/^producto=.*/producto=otro/ "$carpeta/MANIFIESTO"'
mal 'no es una versión de Arrancar' abrir "$(archivo_de 2027.03.15)"
DANAR=si paquete 2027.03.15
mal 'no coinciden las sumas de: Caddyfile' abrir "$(archivo_de 2027.03.15)"
[ ! -e "$RAIZ/versiones/2027.03.15" ] || fallar 'guardó una versión rechazada'

# ---------------------------------------------------------------- actualizar

abrir_b() {
  instalacion
  paquete 2027.02.15 "$1"
  bien abrir "$(archivo_de 2027.02.15)"
  propios >"$T/propios"
  limpiar_llamadas
}

paso 'Si el respaldo o su verificación fallan, no se actualiza'
for falla in respaldo verificar; do
  abrir_b b
  con_falla "$falla"
  mal 'El respaldo previo falló' actualizar 2027.02.15
  [ "$(instalada)" = 2027.01.15 ] && [ ! -e "$RAIZ/actualizacion.estado" ] || fallar "$falla: cambió algo"
  llamado 'compose start app' || fallar "$falla: la aplicación no volvió"
  no_llamado 'compose up' "$falla: levantó la nueva"
done

paso 'Sin abrir, o que no sea más nueva'
abrir_b b
mal 'Primero abra la versión' actualizar 2027.09.15
mal 'no es más nueva' actualizar 2027.01.15

paso 'Si la nueva no arranca, la aplicación queda detenida y repetir no hace otro respaldo'
con_falla up
mal 'no arrancó' actualizar 2027.02.15
tail -n 1 "$FALSO/llamadas" | grep -q 'compose stop app' || fallar 'no detuvo la aplicación'
paquete 2027.04.15
bien abrir "$(archivo_de 2027.04.15)"
mal 'sin terminar' actualizar 2027.04.15
limpiar_llamadas
mal 'no arrancó' actualizar 2027.02.15
sin_falla up
bien actualizar 2027.02.15
no_llamado 'una-vez' 'hizo otro respaldo con la base a medias'
grep -qx 'estado=terminada' "$RAIZ/actualizacion.estado" || fallar 'no quedó terminada'
propios | cmp -s - "$T/propios" || fallar 'actualizar tocó lo del servidor'

paso 'Un HTTPS mal puesto en .env se avisa antes de detener nada, sin mostrar los valores'
# modo_tls <línea de .env…>: instalación lista para actualizar, con esas líneas de más.
modo_tls() {
  abrir_b b
  printf '%s\n' "$@" >>"$RAIZ/.env"
}
rechazado_tls() {
  mal "$1" actualizar 2027.02.15
  [ "$(instalada)" = 2027.01.15 ] && [ ! -e "$RAIZ/actualizacion.estado" ] || fallar "«$1»: cambió algo"
  no_llamado 'compose (stop|up|run)' "«$1»: tocó los servicios"
  if grep -q secreto-largo "$T/salida"; then fallar "«$1»: mostró la clave"; fi
}
DATOS=(ACMEDNS_URL=https://acme.example ACMEDNS_USUARIO=u ACMEDNS_CLAVE=secreto-largo ACMEDNS_SUBDOMINIO=s)
modo_tls MODO_TLS=privado
rechazado_tls 'MODO_TLS debe ser «publico» o «dns»; dice «privado».'
modo_tls MODO_TLS=dns ACMEDNS_URL=https://acme.example ACMEDNS_CLAVE=secreto-largo
rechazado_tls 'Con MODO_TLS=dns falta en .env: ACMEDNS_USUARIO ACMEDNS_SUBDOMINIO.'
modo_tls MODO_TLS=dns "${DATOS[@]/#ACMEDNS_URL=*/ACMEDNS_URL=http://acme.example}"
rechazado_tls 'ACMEDNS_URL debe empezar con https://.'
# Con el valor vacío, Compose toma como valor el comentario que va detrás.
for clave in ACMEDNS_URL ACMEDNS_USUARIO ACMEDNS_CLAVE ACMEDNS_SUBDOMINIO DNS_PUBLICOS; do
  modo_tls MODO_TLS=dns "${DATOS[@]}" "$clave=      # secreto-largo"
  rechazado_tls "En .env, $clave tiene un comentario en lugar del valor"
done
# Con valor, el comentario del final se quita, como Compose.
modo_tls 'MODO_TLS=dns   # red local' "${DATOS[@]/%/   # nota}" 'DNS_PUBLICOS="9.9.9.9" # otro'
bien actualizar 2027.02.15
# Entre comillas vale lo mismo que para Compose; lo exportado en la terminal no cuenta.
modo_tls 'MODO_TLS="dns"' "${DATOS[@]}"
MODO_TLS=otro bien actualizar 2027.02.15
[ -f "$RAIZ/caddy/tls/dns.caddy" ] && [ -f "$RAIZ/caddy/tls/publico.caddy" ] || fallar 'no colocó caddy/tls'

# ---------------------------------------------------------------- volver

paso 'Sin versión anterior'
instalacion
mal 'No hay una versión anterior guardada' volver

paso 'Volver con las mismas migraciones: no se borra nada'
abrir_b a
bien actualizar 2027.02.15
limpiar_llamadas
bien volver
[ "$(instalada)" = 2027.01.15 ] && [ ! -e "$RAIZ/actualizacion.estado" ] || fallar 'no volvió'
no_llamado 'volume rm|compose down|restaurar' 'borró datos sin necesidad'
propios | cmp -s - "$T/propios" || fallar 'volver tocó lo del servidor'
mal 'No hay una versión anterior guardada' volver

paso 'Volver con migraciones distintas pide PERDER'
abrir_b b
bien actualizar 2027.02.15
limpiar_llamadas
mal 'no se cambió nada' volver <<<'si'
no_llamado 'volume rm|compose down|compose stop' 'tocó algo sin PERDER'

paso 'Con el respaldo previo perdido o dañado no se borra nada'
con_falla verificar
mal 'No se borró nada' volver <<<PERDER
no_llamado 'volume rm|compose down' 'borró con el paquete dañado'
[ "$(instalada)" = 2027.02.15 ] || fallar 'cambió la versión'
sin_falla verificar
previo=$(sed -n 's/^paquete=//p' "$RAIZ/actualizacion.estado")
mv "$RAIZ/respaldos/$previo" "$T/previo"
limpiar_llamadas
mal 'No se borró nada' volver <<<PERDER
no_llamado 'volume rm|compose down' 'borró sin el paquete'
mv "$T/previo" "$RAIZ/respaldos/$previo"

paso 'Rescate y verificación antes de borrar; un corte se retoma sin otro rescate'
con_falla restaurar
limpiar_llamadas
mal 'sin terminar' volver <<<PERDER
rescate=$(grep -n 'una-vez' "$FALSO/llamadas" | head -n 1 | cut -d: -f1)
comprobado=$(grep -n "verificar $previo" "$FALSO/llamadas" | head -n 1 | cut -d: -f1)
borrado=$(grep -n 'volume rm' "$FALSO/llamadas" | head -n 1 | cut -d: -f1)
[ "$rescate" -lt "$borrado" ] && [ "$comprobado" -lt "$borrado" ] || fallar 'borró antes de rescatar y verificar'
mal 'Hay una vuelta atrás sin terminar' actualizar 2027.02.15
sin_falla restaurar
limpiar_llamadas
bien volver </dev/null
no_llamado 'una-vez' 'hizo otro rescate'
[ "$(veces 'volume rm')" = 2 ] && llamado "restaurar $previo" && llamado 'delete from core.sesiones' || fallar 'no restauró'
[ "$(instalada)" = 2027.01.15 ] && [ ! -e "$RAIZ/actualizacion.estado" ] || fallar 'no volvió'
propios | cmp -s - "$T/propios" || fallar 'volver tocó lo del servidor'

paso 'Ya restaurada, repetir no vuelve a borrar'
abrir_b b
bien actualizar 2027.02.15
con_falla up
mal 'no arrancó con los datos restaurados' volver <<<PERDER
sin_falla up
limpiar_llamadas
bien volver </dev/null
no_llamado 'volume rm|run .*restaurar' 'volvió a borrar datos ya restaurados'

# ---------------------------------------------------------------- cortes de luz

paso 'Un corte mientras copia no deja el Compose a medias'
abrir_b a
con_falla corte
CASOS=$((CASOS + 1))
if version actualizar 2027.02.15; then fallar 'el corte no detuvo la actualización'; fi
cmp -s "$RAIZ/docker-compose.yml" "$RAIZ/versiones/2027.01.15/docker-compose.yml" || fallar 'quedó a medias'
[ "$(instalada)" = 2027.01.15 ] || fallar 'anotó la versión sin terminar de copiar'
sin_falla corte
bien actualizar 2027.02.15

# cortada_al_colocar <migración>: actualización empezada, con .env todavía en la anterior y el Compose vacío.
cortada_al_colocar() {
  abrir_b "$1"
  con_falla up
  mal 'no arrancó' actualizar 2027.02.15
  sin_falla up
  sed -i 's/^VERSION=.*/VERSION=2027.01.15/' "$RAIZ/.env"
  : >"$RAIZ/docker-compose.yml"
}

paso 'Con el Compose vacío y la actualización empezada, se puede repetir o volver'
cortada_al_colocar b
bien actualizar 2027.02.15
[ "$(instalada)" = 2027.02.15 ] && [ -s "$RAIZ/docker-compose.yml" ] || fallar 'no terminó'
for migracion in a b; do
  cortada_al_colocar "$migracion"
  bien volver <<<PERDER
  [ "$(instalada)" = 2027.01.15 ] && [ ! -e "$RAIZ/actualizacion.estado" ] || fallar "$migracion: no volvió"
  propios | cmp -s - "$T/propios" || fallar "$migracion: tocó lo del servidor"
done

paso 'Con el Compose vacío y los datos a medio restaurar, volver termina'
abrir_b b
bien actualizar 2027.02.15
con_falla restaurar
mal 'sin terminar' volver <<<PERDER
sin_falla restaurar
: >"$RAIZ/docker-compose.yml"
limpiar_llamadas
bien volver </dev/null
llamado 'run .*restaurar' && [ "$(instalada)" = 2027.01.15 ] || fallar 'no restauró'

paso 'Una primera instalación a medias se repite con abrir'
instalacion
rm "${RAIZ:?}/.env"
: >"$RAIZ/docker-compose.yml"
bien abrir "$(archivo_de 2027.01.15)"
[ "$(instalada)" = 2027.01.15 ] && [ -s "$RAIZ/docker-compose.yml" ] && [ "$(stat -c %a "$RAIZ/.env")" = 600 ] ||
  fallar 'no completó la instalación'

# ---------------------------------------------------------------- Compose y contenido

paso 'El Compose de la versión no construye ni descarga'
CASOS=$((CASOS + 2))
transformar_compose "$REPO/infra/docker-compose.yml" "$T/compose.yml"
if grep -q 'build:' "$T/compose.yml"; then fallar 'quedó un build'; fi
[ "$(grep -c '^    image: arrancar' "$T/compose.yml")" = "$(grep -c '^    pull_policy: never$' "$T/compose.yml")" ] ||
  fallar 'falta pull_policy'
if grep -E '^    image:' "$T/compose.yml" | grep -qv 'image: arrancar'; then fallar 'hay una imagen ajena'; fi
printf 'services:\n  otro:\n    image: nginx\n    pull_policy: never\n' >"$T/malo.yml"
if comprobar_compose "$T/malo.yml"; then fallar 'aceptó una imagen ajena'; fi

paso 'El contenido prohibido se detecta aunque otra capa lo borre'
# contenido <ruta> [texto]: arma una imagen de dos capas; la segunda «borra» lo de la primera.
contenido() {
  local c="$T/contenido"
  rm -rf "${c:?}" && mkdir -p "$c/uno/$(dirname "$1")" "$c/dos/$(dirname "$1")" "$c/imagen" "$c/carpeta"
  echo "${2:-texto}" >"$c/uno/$1"
  touch "$c/dos/$(dirname "$1")/.wh.$(basename "$1")"
  tar -C "$c/uno" -cf "$c/imagen/uno.tar" .
  tar -C "$c/dos" -cf "$c/imagen/dos.tar" .
  echo '[{"Layers":["uno.tar","dos.tar"]}]' >"$c/imagen/manifest.json"
  tar -C "$c/imagen" -cf "$c/imagenes.tar" .
  echo x >"$c/carpeta/.env.ejemplo"
  CASOS=$((CASOS + 1))
  bash "$REPO/herramientas/version/revisar-contenido.sh" "$c/imagenes.tar" "$c/carpeta" >"$T/salida" 2>&1
}
detectado() {
  if contenido "$@"; then fallar "no detectó $1"; fi
  grep -qF "$1" "$T/salida" || fallar "no nombró $1"
}
contenido app/servidor/dist/principal.js || fallar 'rechazó contenido limpio'
contenido app/node_modules/paquete/indice.ts || fallar 'rechazó una biblioteca'
for ruta in app/servidor/dist/x.js.map app/servidor/src/x.ts app/cliente/src/x.vue app/servidor/dist/x.soporte.js \
  app/.env srv/x/.env.produccion app/.git/config; do
  detectado "$ruta"
done
detectado app/servidor/dist/llave.js '-----BEGIN OPENSSH PRIVATE KEY-----'
detectado app/servidor/dist/llave.js 'AGE-SECRET-KEY-1QQQ'

printf '\nVERSIONES COMPROBADAS: %s casos\n' "$CASOS"
