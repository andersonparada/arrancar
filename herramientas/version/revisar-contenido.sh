#!/usr/bin/env bash
# Falla si en lo que se va a entregar hay código fuente, mapas, archivos de entorno o llaves privadas. Mira cada capa de
# cada imagen: lo borrado en una capa posterior sigue dentro.
#   bash herramientas/version/revisar-contenido.sh <imagenes.tar de «docker save»> <carpeta del archivo de versión>
set -euo pipefail

LLAVES='PRIVATE KEY-----|AGE-SECRET-KEY-1'
TRABAJO=$(mktemp -d)
trap 'rm -rf "${TRABAJO:?}"' EXIT
HALLADOS="$TRABAJO/hallados"
: >"$HALLADOS"

capas_de() {
  node -e 'for (const imagen of JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")))
    console.log(imagen.Layers.join("\n"));' "$1" | sort -u
}

# Rutas prohibidas de una lista: fuentes y mapas de la aplicación, y entornos o repositorios en cualquier parte.
rutas_prohibidas() {
  awk '
    /(^|\/)\.env(\.[^\/]*)?(\/|$)/ || /(^|\/)\.git(\/|$)/ { print; next }
    /^app\/(servidor|cliente)\// && !/(^|\/)node_modules\// && /(\.(map|ts|vue)|\.(soporte|prueba)\.js)$/ { print }
  ' "$1"
}

# Llaves privadas en lo que pusimos nosotros (no en las bibliotecas ni en el sistema).
llaves_en_la_capa() {
  local capa=$1 propios="$TRABAJO/propios"
  grep -E '^(\./)?(app|root|home|tmp|datos|nube)/' "$2" | grep -v -e '/$' -e '/node_modules/' >"$TRABAJO/lista-propia" || return 0
  rm -rf "${propios:?}" && mkdir "$propios"
  tar -xf "$capa" -C "$propios" --no-same-owner -T "$TRABAJO/lista-propia"
  grep -rlE -e "$LLAVES" "$propios" | sed "s|^$propios/||" || true
}

revisar_capa() {
  # Se listan con el nombre que tienen dentro (para extraerlos) y se comparan sin el «./» inicial.
  tar -tf "$1" >"$TRABAJO/lista"
  sed 's|^\./||' "$TRABAJO/lista" >"$TRABAJO/limpia"
  rutas_prohibidas "$TRABAJO/limpia" >>"$HALLADOS"
  llaves_en_la_capa "$1" "$TRABAJO/lista" >>"$HALLADOS"
}

revisar_imagenes() {
  local capas capa
  mkdir "$TRABAJO/imagen"
  tar -xf "$1" -C "$TRABAJO/imagen"
  capas=$(capas_de "$TRABAJO/imagen/manifest.json")
  [ -n "$capas" ]
  for capa in $capas; do
    revisar_capa "$TRABAJO/imagen/$capa"
  done
}

revisar_carpeta() {
  find "$1" -name '.env*' ! -name .env.ejemplo -printf '%P\n' >>"$HALLADOS"
  find "$1" -name .git -printf '%P\n' >>"$HALLADOS"
  (cd "$1" && grep -rlE -e "$LLAVES" --exclude=imagenes.tar.gz . | sed 's|^\./||') >>"$HALLADOS" || true
}

revisar_imagenes "${1:?Diga qué imágenes revisar}"
revisar_carpeta "${2:?Diga qué carpeta revisar}"
if [ -s "$HALLADOS" ]; then
  echo "ERROR: La imagen lleva archivos que no deben salir: $(sort -u "$HALLADOS" | head -n 20 | tr '\n' ' ')" >&2
  exit 1
fi
echo 'Contenido revisado: nada que no deba salir.'
