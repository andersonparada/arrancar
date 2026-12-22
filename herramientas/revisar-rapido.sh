#!/usr/bin/env bash
# Revisión rápida para quien trabaja en una rama: Prettier y ESLint solo sobre los archivos que cambiaron desde que la
# rama salió de `main` (con los que aún no están confirmados), y los tipos de los tres proyectos con caché incremental.
# Revisa lo mismo que `npm run revisar` para lo que usted tocó; la revisión completa la corre el coordinador al integrar.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

# Sin caché, tsc y ESLint pasan de los 4 GB que Node usa por omisión.
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=8192}"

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
    npx eslint --cache --cache-location "$cache/eslint/" --no-warn-ignored "${codigo[@]}"
  fi
else
  echo "Sin archivos cambiados desde ${base:0:8}: solo se revisan los tipos"
fi

(cd servidor && npx tsc --noEmit --incremental --tsBuildInfoFile "../$cache/servidor.tsbuildinfo")
(cd cliente && npx vue-tsc --noEmit --incremental --tsBuildInfoFile "../$cache/cliente.tsbuildinfo")
(cd generador && npx tsc --noEmit --incremental --tsBuildInfoFile "../$cache/generador.tsbuildinfo")
echo "Revisión rápida en verde"
