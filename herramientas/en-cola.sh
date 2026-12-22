#!/usr/bin/env bash
# Corre un comando cuando hay un puesto libre en la cola de pruebas de la máquina: como máximo PUESTOS_DE_PRUEBAS (3 por
# omisión) corridas de pruebas con PostgreSQL a la vez, sumando todos los agentes y worktrees. Las demás esperan su
# turno en lugar de saturar la base (candados, memoria compartida) y los núcleos.
# Uso: herramientas/en-cola.sh <comando> [argumentos...]
set -uo pipefail
puestos=${PUESTOS_DE_PRUEBAS:-3}
carpeta=${CARPETA_DE_LA_COLA:-/tmp/arrancar-cola-de-pruebas}
mkdir -p "$carpeta"
# Pocos workers por corrida: hay hasta tres a la vez, además de la suite del coordinador.
export VITEST_MAX_WORKERS=${VITEST_MAX_WORKERS:-3}

avisado=0
while :; do
  for puesto in $(seq 1 "$puestos"); do
    exec {candado}>"$carpeta/$puesto.lock"
    if flock -n "$candado"; then
      [ "$avisado" = 1 ] && echo "Turno conseguido (puesto $puesto)."
      "$@"
      exit $?
    fi
    exec {candado}>&-
  done
  if [ "$avisado" = 0 ]; then
    echo "La cola de pruebas está llena ($puestos corridas a la vez): esperando turno…"
    avisado=1
  fi
  sleep 5
done
