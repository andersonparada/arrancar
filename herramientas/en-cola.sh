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
source "$(dirname "${BASH_SOURCE[0]}")/arbol.sh"

# Si el código cambió mientras hacía fila, el resultado sería de otro código que el que se pidió probar.
mismo_codigo() {
  local pedido
  pedido=$(cat "${ARRANCAR_CORRIDA:-}/arbol" 2>/dev/null)
  [ -z "$pedido" ] || [ "$pedido" = "$(arbol_de_trabajo)" ] && return
  echo "El código cambió mientras esperaba turno (error): no se corrió nada, repita el comando."
  return 1
}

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
      mismo_codigo || exit 1
      # Con tope: ya nadie corta una corrida que se quedó dando vueltas, y conservaría el puesto.
      timeout -k 30 "${LIMITE_DE_CORRIDA:-3600}" "$@"
      codigo=$?
      [ $codigo = 124 ] && echo "La corrida pasó del límite de tiempo y se detuvo (error)."
      exit $codigo
    fi
    exec {candado}>&-
  done
  avisar
  sleep 1
done
