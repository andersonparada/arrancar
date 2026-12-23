# Para usar con `source`. Identifica el contenido de los archivos tal como están ahora, confirmados o no: dos veces el mismo
# código da el mismo árbol, aunque en medio se haya hecho un commit.

# Escribe el identificador del árbol de git con todo lo del directorio de trabajo. Usa un índice aparte: no toca el suyo.
arbol_de_trabajo() (
  cd "$(git rev-parse --show-toplevel)" || exit 1
  indice=$(mktemp)
  trap 'rm -f "$indice"' EXIT
  cp "$(git rev-parse --git-path index)" "$indice"
  export GIT_INDEX_FILE=$indice
  git add -A 2>/dev/null && git write-tree
)
