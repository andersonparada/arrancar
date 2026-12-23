#!/usr/bin/env bash
# Corre un comando largo sin perderlo cuando quien lo llama deja de esperar: los agentes cortan a los 10 minutos, y ahí
# cuenta también la fila de las colas. Si en SEGUNDOS_EN_PRIMER_PLANO (540 por omisión) no terminó, esta llamada sale con el
# código 75 y el comando sigue solo; al repetir la misma llamada se retoma y se ve su resultado completo.
# Si mientras tanto cambió el código o el comando, lo que quedó solo se detiene y empieza de nuevo.
# Uso: herramientas/seguir-solo.sh <clave> <comando> [argumentos...]
#      <clave>: lo que no debe correr dos veces a la vez (el prefijo de las bases de prueba, la revisión de un worktree).
set -uo pipefail
clave=${1//[^a-zA-Z0-9_-]/_}
shift
source "$(dirname "${BASH_SOURCE[0]}")/arbol.sh"
command -v flock >/dev/null && command -v setsid >/dev/null || exec "$@"
export ARRANCAR_CORRIDA=${CARPETA_DE_CORRIDAS:-/tmp/arrancar-corridas}/$clave
carpeta=$ARRANCAR_CORRIDA
mkdir -p "$carpeta"

# El comando y el código tal como están ahora: con otra huella, el resultado anterior ya no sirve.
huella() {
  {
    printf '%s\0' "$PWD" "$@"
    env | grep -E '^(BD_PRUEBAS|SERVIDOR_BD_PRUEBAS|RUTA_QPDF|BASE_DE_REVISION|VITEST_)' | sort
    echo "${arbol:-$$ $RANDOM}"
  } | sha1sum | cut -d' ' -f1
}

# Lo que sigue vivo de la corrida. Se reconoce por su entorno: el número de un proceso terminado se vuelve a usar.
procesos() {
  local pid
  [ -f "$carpeta/pid" ] || return 0
  for pid in $(pgrep -s "$(cat "$carpeta/pid")"); do
    grep -qzxF "ARRANCAR_CORRIDA=$carpeta" "/proc/$pid/environ" 2>/dev/null && echo "$pid"
  done
}

detener() {
  local senal
  for senal in TERM KILL; do
    procesos | xargs -r kill "-$senal" 2>/dev/null
    for _ in $(seq 1 50); do
      [ -z "$(procesos)" ] && return
      sleep 0.2
    done
  done
}

exec {turno}>"$carpeta/turno.lock"
flock "$turno" # otra llamada con la misma clave, todavía en primer plano, va antes
arbol=$(arbol_de_trabajo) || arbol=
ahora=$(huella "$@")
if [ -f "$carpeta/pid" ] && [ "$(cat "$carpeta/huella")" != "$ahora" ]; then
  [ -z "$(procesos)" ] || echo "Cambió el código o el comando: se detiene la corrida anterior y empieza otra."
  detener
  rm -f "$carpeta/pid"
fi
# Murió sin terminar y nadie lo vio: no hay resultado que retomar.
[ -s "$carpeta/codigo" ] || [ -n "$(procesos)" ] || rm -f "$carpeta/pid"
if [ -f "$carpeta/pid" ]; then
  echo "Se retoma la corrida anterior: mismo comando y mismo código."
else
  rm -f "$carpeta/codigo"
  echo "$ahora" >"$carpeta/huella"
  echo "$arbol" >"$carpeta/arbol"
  setsid bash -c '"${@:2}"; echo $? >"$1/codigo"' seguir-solo "$carpeta" "$@" \
    >"$carpeta/salida" 2>&1 </dev/null {turno}>&- &
  echo $! >"$carpeta/pid"
fi
trap 'detener; rm -f "$carpeta/pid"; exit 130' INT

timeout --foreground "${SEGUNDOS_EN_PRIMER_PLANO:-540}" tail -n +1 -f --pid="$(cat "$carpeta/pid")" "$carpeta/salida" {turno}>&-
if [ $? = 124 ]; then
  echo
  echo "Test Files  sin resultado todavía: SIGUE CORRIENDO. No es un FAIL ni un error: repita el mismo comando, sin cambiar el código (los documentos sí), y verá el resultado."
  exit 75
fi
# Se cortó la lectura (por ejemplo, con `| head`) y la corrida sigue: se conserva `pid` para no empezar otra encima.
if [ ! -s "$carpeta/codigo" ] && [ -n "$(procesos)" ]; then exit 75; fi
rm -f "$carpeta/pid"
if [ -n "$arbol" ] && [ "$(arbol_de_trabajo)" != "$arbol" ]; then
  echo "El código cambió mientras corría (error): este resultado no vale, repita el comando."
  exit 1
fi
cat "$carpeta/codigo" >/dev/null 2>&1 || { echo "La corrida se detuvo sin terminar (error)."; exit 1; }
exit "$(cat "$carpeta/codigo")"
