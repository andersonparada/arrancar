#!/usr/bin/env bash
# Arma y firma el archivo de una versión, desde el último commit (nunca desde la carpeta de trabajo).
#   LLAVE_DE_FIRMA=/ruta/a/la/llave npm run version:armar -- 2027.01.15
# Deja versiones/arrancar-<versión>-amd64.tar y su firma .sig. La frase de la llave la pide ssh-keygen: firma una persona.
# Para probar: ARRANCAR_SIN_DESCARGAR=1 usa lo ya descargado; ARRANCAR_IMAGEN, ARRANCAR_SALIDA y ARRANCAR_FIRMANTES
# cambian el prefijo de las imágenes, la carpeta de salida y con qué llave pública se comprueba.
set -euo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
IMAGEN=${ARRANCAR_IMAGEN:-arrancar}
SALIDA=${ARRANCAR_SALIDA:-$REPO/versiones}
PATRON='^[0-9]{4}\.[0-9]{2}\.[0-9]{2}(\.[0-9]+)?$'

morir() {
  echo "ERROR: $*" >&2
  exit 1
}

comprobar_antes() {
  [[ $1 =~ $PATRON ]] || morir 'La versión va como AAAA.MM.DD, con un .N opcional (2027.01.15.1).'
  [ -z "$(git -C "$REPO" status --porcelain)" ] || morir 'Hay cambios sin confirmar en git.'
  [ -f "${LLAVE_DE_FIRMA:-}" ] || morir 'Falta la llave de firma (LLAVE_DE_FIRMA).'
  [ ! -e "$SALIDA/arrancar-$1-amd64.tar" ] || morir "Ya existe $SALIDA/arrancar-$1-amd64.tar."
}

# $1: etiqueta; $2: versión; lo demás, el contexto y sus opciones.
construir_imagen() {
  local etiqueta=$1 version=$2 frescas=(--pull --no-cache)
  shift 2
  [ -z "${ARRANCAR_SIN_DESCARGAR:-}" ] || frescas=()
  docker build --platform linux/amd64 "${frescas[@]}" --provenance=false --sbom=false \
    --label "arrancar.version=$version" -t "$etiqueta" "$@"
}

construir() {
  local arbol=$1 version=$2
  construir_imagen "$IMAGEN:$version" "$version" "$arbol"
  construir_imagen "$IMAGEN-respaldo:$version" "$version" "$arbol/infra/respaldo"
  if [ -f "$arbol/infra/caddy/Dockerfile" ]; then
    construir_imagen "$IMAGEN-caddy:$version" "$version" "$arbol/infra/caddy"
  else
    echo 'FROM caddy:2-alpine' | construir_imagen "$IMAGEN-caddy:$version" "$version" -
  fi
  [ -n "${ARRANCAR_SIN_DESCARGAR:-}" ] || docker pull --platform linux/amd64 postgres:16-alpine
  docker tag postgres:16-alpine "$IMAGEN-postgres:$version"
}

# El Compose sale del mismo del repositorio, para no mantener dos: sin construir nada y sin buscar imágenes afuera.
# $1: el del repositorio; $2: dónde dejarlo.
transformar_compose() {
  sed -e 's|^    build:.*|    pull_policy: never|' \
    -e 's|^    image: postgres:16-alpine$|    image: arrancar-postgres:${VERSION:-actual}\n    pull_policy: never|' \
    -e 's|^    image: caddy:2-alpine$|    image: arrancar-caddy:${VERSION:-actual}\n    pull_policy: never|' \
    "$1" | sed "s|^    image: arrancar\([:-]\)|    image: $IMAGEN\1|" >"$2"
  comprobar_compose "$2" || morir 'El Compose de la versión construiría o descargaría algo: revise infra/docker-compose.yml.'
}

# Cada servicio: una imagen nuestra, `pull_policy: never` y nada que construir.
comprobar_compose() {
  awk -v nuestra="$IMAGEN" '
    function cerrar() { if (servicio != "" && (!imagen || !nunca)) mal = 1; imagen = nunca = 0; servicio = "" }
    /^[^ #]/ { cerrar(); dentro = ($0 == "services:"); next }
    !dentro { next }
    /^  [^ #]/ { cerrar(); servicio = $1; next }
    /^    build:/ { mal = 1 }
    /^    image:/ { imagen = (index($2, nuestra ":") == 1 || index($2, nuestra "-") == 1); if (!imagen) mal = 1 }
    /^    pull_policy: never$/ { nunca = 1 }
    END { cerrar(); exit mal }
  ' "$1"
}

# La lista cerrada de lo que viaja, además de las imágenes.
copiar_contenido() {
  local arbol=$1 destino=$2 archivo
  mkdir -p "$destino"/{postgres/init,respaldo,config}
  for archivo in Caddyfile postgres/init/01-roles.sh respaldo/respaldo.sh respaldo/restaurar.sh respaldo/conteos.sql \
    config/instalacion.ejemplo.json .env.ejemplo; do
    cp "$arbol/infra/$archivo" "$destino/$archivo"
  done
  if [ -d "$arbol/infra/caddy/tls" ]; then
    mkdir -p "$destino/caddy/tls"
    cp "$arbol"/infra/caddy/tls/*.caddy "$destino/caddy/tls/"
  fi
  cp "$arbol/infra/version/version.sh" "$destino/version.sh"
  cp "$arbol/docs/INSTALACION.md" "$destino/INSTALACION.md"
  transformar_compose "$arbol/infra/docker-compose.yml" "$destino/docker-compose.yml"
}

huella_de_base() {
  docker image inspect -f '{{if .RepoDigests}}{{index .RepoDigests 0}}{{end}}' "$1" 2>/dev/null || true
}

escribir_listas() {
  local destino=$1 version=$2 commit
  commit=$(git -C "$REPO" rev-parse HEAD)
  printf 'formato=1\nproducto=arrancar\nversion=%s\narquitectura=amd64\ncommit=%s\nbase_postgres=%s\nbase_caddy=%s\n' \
    "$version" "$commit" "$(huella_de_base postgres:16-alpine)" "$(huella_de_base caddy:2-alpine)" >"$destino/MANIFIESTO"
  # Si no cambian entre dos versiones, se puede volver atrás sin restaurar la base.
  git -C "$REPO" ls-tree -r "$commit" -- servidor/src/modulos |
    awk '$4 ~ /\/migraciones\/[^\/]*\.sql$/ { print $3 " " $4 }' >"$destino/MIGRACIONES"
  [ -s "$destino/MIGRACIONES" ] || morir 'No se encontraron las migraciones.'
}

empaquetar() {
  local destino=$1 salida=$2
  (cd "$destino" && find . -type f ! -name SUMAS -printf '%P\0' | LC_ALL=C sort -z | xargs -0 sha256sum >SUMAS)
  # Sin «./» delante: la primera instalación saca `version.sh` por su nombre.
  (cd "$destino" && tar --owner=0 --group=0 --numeric-owner --sort=name -cf "$salida" -- $(ls -A))
}

# Firma y comprueba con la llave pública que se instala en los servidores; si no coinciden, no queda nada.
firmar() {
  local parcial=$1 firmantes=$2
  env -u SSH_AUTH_SOCK ssh-keygen -q -Y sign -f "$LLAVE_DE_FIRMA" -n arrancar-version "$parcial" ||
    morir 'No se pudo firmar.'
  ssh-keygen -Y verify -f "$firmantes" -I arrancar -n arrancar-version -s "$parcial.sig" <"$parcial" >/dev/null 2>&1 ||
    morir 'La firma no corresponde a infra/version/firmantes.'
}

principal() {
  local version=${1:?Uso: npm run version:armar -- AAAA.MM.DD} trabajo nombre parcial
  comprobar_antes "$version"
  nombre=arrancar-$version-amd64.tar
  mkdir -p "$SALIDA"
  parcial=$SALIDA/.$nombre.parcial
  trabajo=$(mktemp -d)
  trap "rm -rf '${trabajo:?}' '${parcial:?}' '${parcial:?}.sig'" EXIT
  mkdir "$trabajo/arbol" "$trabajo/paquete"
  git -C "$REPO" archive HEAD | tar -x -C "$trabajo/arbol"
  construir "$trabajo/arbol" "$version"
  docker save -o "$trabajo/imagenes.tar" \
    "$IMAGEN:$version" "$IMAGEN-respaldo:$version" "$IMAGEN-caddy:$version" "$IMAGEN-postgres:$version"
  copiar_contenido "$trabajo/arbol" "$trabajo/paquete"
  bash "$trabajo/arbol/herramientas/version/revisar-contenido.sh" "$trabajo/imagenes.tar" "$trabajo/paquete"
  gzip -n -c "$trabajo/imagenes.tar" >"$trabajo/paquete/imagenes.tar.gz"
  rm "$trabajo/imagenes.tar"
  escribir_listas "$trabajo/paquete" "$version"
  empaquetar "$trabajo/paquete" "$parcial"
  firmar "$parcial" "${ARRANCAR_FIRMANTES:-$trabajo/arbol/infra/version/firmantes}"
  mv "$parcial.sig" "$SALIDA/$nombre.sig"
  mv "$parcial" "$SALIDA/$nombre"
  echo "Versión armada y firmada: $SALIDA/$nombre (y $nombre.sig)."
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then principal "$@"; fi
