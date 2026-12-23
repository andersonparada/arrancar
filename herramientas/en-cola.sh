#!/usr/bin/env bash
# Corre un comando cuando hay un puesto libre en la cola de pruebas de la máquina: como máximo PUESTOS_DE_PRUEBAS (3 por
# omisión) corridas de pruebas con PostgreSQL a la vez, sumando todos los agentes y worktrees. Las demás esperan su
# turno en lugar de saturar la base (candados, memoria compartida) y los núcleos.
# Atiende por orden de llegada: solo quien tiene el candado `turno.lock` busca puesto; los demás hacen fila detrás.
# Uso: herramientas/en-cola.sh <comando> [argumentos...]
set -uo pipefail
puestos=${PUESTOS_DE_PRUEBAS:-3}
carpeta=${CARPETA_DE_LA_COLA:-/tmp/arrancar-cola-de-pruebas}
mkdir -p "$carpeta"
# Pocos workers por corrida: hay hasta tres a la vez, además de la suite del coordinador.
export VITEST_MAX_WORKERS=${VITEST_MAX_WORKERS:-3}

avisado=0
avisar() {
  [ "$avisado" = 1 ] || echo "La cola de pruebas está llena ($puestos corridas a la vez): esperando turno…"
  avisado=1
}

exec {turno}>"$carpeta/turno.lock"
flock -n "$turno" || { avisar; flock "$turno"; }
while :; do
  for puesto in $(seq 1 "$puestos"); do
    exec {candado}>"$carpeta/$puesto.lock"
    if flock -n "$candado"; then
      # Deja pasar al siguiente de la fila antes de correr; el puesto se libera al terminar.
      exec {turno}>&-
      [ "$avisado" = 1 ] && echo "Turno conseguido (puesto $puesto)."
      "$@"
      exit $?
    fi
    exec {candado}>&-
  done
  avisar
  sleep 1
done
