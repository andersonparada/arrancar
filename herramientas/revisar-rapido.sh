#!/usr/bin/env bash
# Revisión rápida para quien trabaja en una rama: Prettier y ESLint solo sobre los archivos que cambiaron desde que la
# rama salió de `main` (con los que aún no están confirmados), y los tipos de los proyectos que cambiaron, con caché.
# Revisa lo mismo que `npm run revisar` para lo que usted tocó; la revisión completa la corre el coordinador al integrar.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
source herramientas/arbol.sh

base=$(git merge-base HEAD "${BASE_DE_REVISION:-main}")
mapfile -t cambiados < <(
  { git diff --name-only --diff-filter=ACMR "$base"; git ls-files --others --exclude-standard; } | sort -u |
    while read -r archivo; do [ -f "$archivo" ] && echo "$archivo"; done
)

cache=node_modules/.cache/arrancar
mkdir -p "$cache"

if [ ${#cambiados[@]} -gt 0 ]; then
  echo "Prettier y ESLint sobre ${#cambiados[@]} archivos cambiados desde ${base:0:8}"
  npx prettier --check --ignore-unknown "${cambiados[@]}"
  mapfile -t codigo < <(printf '%s\n' "${cambiados[@]}" | grep -E '\.(ts|js|vue|mjs|cjs)$' || true)
  if [ ${#codigo[@]} -gt 0 ]; then
    # Las reglas no usan los tipos: pide menos de 1 GB y no hace fila en `con-memoria.sh`.
    npx eslint --cache --cache-location "$cache/eslint/" --no-warn-ignored "${codigo[@]}"
  fi
else
  echo "Sin archivos cambiados desde ${base:0:8}"
fi

arbol=$(arbol_de_trabajo)
contenido() { git rev-parse "$1:$2" "$1:package.json" "$1:package-lock.json" | tr '\n' ' '; }

# Los proyectos no se importan entre sí. Si la rama no tocó uno, sus tipos son los de `main`, ya revisados; y si no cambió
# desde su última revisión en verde, repetirla daría lo mismo.
revisar_tipos() { # <proyecto> <tsc | vue-tsc> <memoria que llega a ocupar, en MB>
  local ahora verde=$cache/$1.verde
  ahora=$(contenido "$arbol" "$1")
  if [ "$ahora" = "$(contenido "$base" "$1")" ]; then
    echo "Tipos de $1: esta rama no lo cambia"
  elif [ "$ahora" = "$(cat "$verde" 2>/dev/null)" ]; then
    echo "Tipos de $1: sin cambios desde su última revisión en verde"
  else
    MEMORIA_LIBRE_MB=$3 bash herramientas/con-memoria.sh npx "$2" --noEmit -p "$1" --incremental --tsBuildInfoFile "$cache/$1.tsbuildinfo"
    echo "$ahora" >"$verde"
  fi
}
revisar_tipos servidor tsc 4300
revisar_tipos cliente vue-tsc 2200
revisar_tipos generador tsc 200
echo "Revisión rápida en verde"
