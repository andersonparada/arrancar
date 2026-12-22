#!/usr/bin/env bash
# Corre un comando pesado en memoria (tsc, vue-tsc, ESLint de todo) de uno en uno en toda la máquina y solo cuando hay
# memoria libre: tsc del servidor sin caché ocupa casi 5 GB y dos a la vez, con las pruebas, hacen que el sistema mate
# procesos. Espera como máximo 10 minutos a que se libere; después corre de todos modos.
# Uso: herramientas/con-memoria.sh <comando> [argumentos...]   (MEMORIA_LIBRE_MB: 5500 por omisión)
set -uo pipefail
necesaria=${MEMORIA_LIBRE_MB:-5500}
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=6144}"

libre() { awk '/^MemAvailable/ { print int($2 / 1024) }' /proc/meminfo 2>/dev/null || echo "$necesaria"; }

if command -v flock >/dev/null; then
  exec {candado}>"${CANDADO_DE_MEMORIA:-/tmp/arrancar-memoria.lock}"
  flock -n "$candado" || { echo "Otra revisión pesada está corriendo: esperando turno…"; flock "$candado"; }
fi
for _ in $(seq 1 120); do
  [ "$(libre)" -ge "$necesaria" ] && break
  sleep 5
done
"$@"
