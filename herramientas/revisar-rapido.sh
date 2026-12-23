#!/usr/bin/env bash
# Revisión rápida para quien trabaja en una rama: Prettier y ESLint solo sobre los archivos que cambiaron desde que la
# rama salió de `main` (con los que aún no están confirmados), y los tipos de los proyectos que cambiaron, con caché.
# Revisa lo mismo que `npm run revisar` para lo que usted tocó; la revisión completa la corre el coordinador al integrar.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
source herramientas/arbol.sh

base=$(git merge-base HEAD "${BASE_DE_REVISION:-main}")
mapfile -t cambiados < <(
  { git -c core.quotePath=false diff --name-only --diff-filter=ACMR "$base"; git -c core.quotePath=false ls-files --others --exclude-standard; } | sort -u |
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

# TypeScript 7 (compilador nativo) revisa el servidor en 12 segundos y 3 GB; el 5.9 tarda hasta 3 minutos y pide 4.2 GB. Vive
# aparte, en herramientas/tipos, porque el 5.9 manda al construir y en la revisión completa, y vue-tsc todavía lo necesita.
principal=$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")
nativo=$principal/herramientas/tipos/node_modules/.bin/tsc
if [ ! -x "$nativo" ] && [ -f "$principal/herramientas/tipos/package-lock.json" ]; then
  # De uno en uno: dos instalaciones a la vez se dañan entre sí.
  mkdir -p "$principal/$cache"
  (
    flock 9
    [ -x "$nativo" ] ||
      npm ci --silent --ignore-scripts --no-audit --no-fund --workspaces=false --prefix "$principal/herramientas/tipos"
  ) 9>"$principal/$cache/instalar-tipos.lock" || true
fi

# Los archivos que amplían módulos ajenos (`declare module 'fastify'`): la caché del compilador no vuelve a revisar a quienes
# dependen de ellos, así que al cambiar uno se empieza sin caché.
ampliaciones() {
  { git grep -lE 'declare (module|global)' "$arbol" -- "$1" || true; } | cut -d: -f2- |
    xargs -r -d '\n' git ls-tree "$arbol" -- | sha1sum | cut -c1-8
}

# Los proyectos no se importan entre sí. Si la rama no tocó uno, sus tipos son los de `main`, ya revisados; y si no cambió
# desde su última revisión en verde, repetirla daría lo mismo.
revisar_tipos() { # <proyecto> <memoria libre que pide, en MB> <compilador...>
  local proyecto=$1 memoria=$2 ahora verde=$cache/$1.verde info semilla
  shift 2
  ahora=$(contenido "$arbol" "$proyecto")
  if [ "$ahora" = "$(contenido "$base" "$proyecto")" ]; then
    echo "Tipos de $proyecto: esta rama no lo cambia"
  elif [ "$ahora" = "$(cat "$verde" 2>/dev/null)" ]; then
    echo "Tipos de $proyecto: sin cambios desde su última revisión en verde"
  else
    # Un worktree nuevo parte de lo que dejó la última revisión en verde de otro: el compilador compara el contenido de cada
    # archivo y revisa solo lo distinto (cliente: 53 segundos y 2.5 GB en lugar de 2 minutos y 3.6 GB).
    info=$cache/$proyecto-$(basename "$2")-$(ampliaciones "$proyecto").tsbuildinfo
    semilla=$principal/$cache/semilla/$(basename "$info")
    [ -f "$info" ] || cp "$semilla" "$info" 2>/dev/null || true
    MEMORIA_LIBRE_MB=$memoria bash herramientas/con-memoria.sh \
      "$@" --noEmit -p "$proyecto" --incremental --tsBuildInfoFile "$info"
    mkdir -p "$(dirname "$semilla")" && cp "$info" "$semilla.$$" && mv "$semilla.$$" "$semilla"
    [ "$(arbol_de_trabajo)" = "$arbol" ] || { echo "El código cambió durante la revisión (error): repita el comando."; exit 1; }
    echo "$ahora" >"$verde"
  fi
}
if [ -x "$nativo" ]; then
  revisar_tipos servidor 4300 env "$nativo"
  revisar_tipos generador 1000 env "$nativo"
else
  revisar_tipos servidor 5500 npx tsc
  revisar_tipos generador 1000 npx tsc
fi
revisar_tipos cliente 4500 npx vue-tsc
echo "Revisión rápida en verde"
