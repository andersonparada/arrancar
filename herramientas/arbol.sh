# Para usar con `source`. Identifica el código tal como está ahora, confirmado o no: dos veces el mismo código da el mismo
# árbol, aunque en medio se haya hecho un commit o cambiado un documento (ninguna prueba ni compilador lee los `.md`).

# Escribe el identificador del árbol de git con el código del directorio de trabajo. Usa un índice aparte: no toca el suyo.
arbol_de_trabajo() (
  cd "$(git rev-parse --show-toplevel)" || exit 1
  indice=$(mktemp)
  trap 'rm -f "$indice"' EXIT
  # Con `-p`: si la copia fuera más nueva, git no vería un cambio del mismo tamaño hecho en el mismo segundo.
  cp -p "$(git rev-parse --git-path index)" "$indice"
  export GIT_INDEX_FILE=$indice
  git rm -rqf --cached --ignore-unmatch docs '*.md' && git add -A -- . ':!docs' ':!*.md' 2>/dev/null && git write-tree
)
