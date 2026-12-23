#!/usr/bin/env bash
# Corre un comando pesado en memoria (tsc, vue-tsc, ESLint de todo) cuando cabe: como máximo dos a la vez en toda la máquina, y
# el segundo solo si alcanza para los dos. tsc del servidor sin caché ocupa casi 5 GB; sin este control, con las pruebas
# corriendo, el sistema mata procesos. Atiende por orden de llegada. Si en 10 minutos no se libera memoria, corre de todos
# modos en cuanto no haya otro.
# Uso: herramientas/con-memoria.sh <comando> [argumentos...]   (MEMORIA_LIBRE_MB: lo que ocupa; 5500 por omisión)
set -uo pipefail
necesaria=${MEMORIA_LIBRE_MB:-5500}
candados=${CANDADOS_DE_MEMORIA:-/tmp/arrancar-memoria}
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=6144}"
command -v flock >/dev/null || exec "$@"

libre() { awk '/^MemAvailable/ { print int($2 / 1024) }' /proc/meminfo 2>/dev/null || echo 99999; }

# Lo que todavía puede crecer la revisión del otro puesto, si hay una.
reservada() { # <candado del otro puesto>
  if flock -n "$1" true 2>/dev/null; then echo 0; else cat "$1.necesaria" 2>/dev/null || echo 5500; fi
}

exec {turno}>"$candados-turno.lock"
flock -n "$turno" || { echo "Hay otras revisiones pesadas antes: esperando turno…"; flock "$turno"; }
SECONDS=0
while :; do
  for puesto in "$candados.lock" "$candados-2.lock"; do
    otro=$candados-2.lock
    [ "$puesto" = "$otro" ] && otro=$candados.lock
    exec {candado}>>"$puesto"
    if flock -n "$candado"; then
      ocupada=$(reservada "$otro")
      if [ "$(libre)" -ge $((necesaria + ocupada)) ] || { [ "$ocupada" = 0 ] && [ "$SECONDS" -ge "${ESPERA_MAXIMA:-600}" ]; }; then
        echo "$necesaria" >"$puesto.necesaria"
        exec {turno}>&- # pasa el siguiente de la fila; el puesto se libera al terminar
        "$@"
        exit $?
      fi
    fi
    exec {candado}>&-
  done
  sleep 2
done
