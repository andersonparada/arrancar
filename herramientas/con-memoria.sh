#!/usr/bin/env bash
# Corre un comando pesado en memoria (tsc, vue-tsc, ESLint de todo) cuando cabe: como máximo dos a la vez en toda la máquina, y
# el segundo solo si alcanza para los dos. tsc del servidor sin caché ocupa casi 5 GB; sin este control, con las pruebas
# corriendo, el sistema mata procesos, y no siempre los de este proyecto. Atiende por orden de llegada. Nunca corre sin
# memoria: si en una hora no se libera, termina con error.
# Uso: herramientas/con-memoria.sh <comando> [argumentos...]
# MEMORIA_LIBRE_MB: lo que llega a ocupar más un margen, porque las pruebas de al lado también crecen (5500 por omisión).
set -uo pipefail
necesaria=${MEMORIA_LIBRE_MB:-5500}
candados=${CANDADOS_DE_MEMORIA:-/tmp/arrancar-memoria}
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=6144}"
command -v flock >/dev/null || exec "$@"
[ -n "${CON_TURNO_DE_MEMORIA:-}" ] && exec "$@" # ya lo tiene quien llamó: pedirlo otra vez sería esperarse a sí mismo
export CON_TURNO_DE_MEMORIA=1

libre() { awk '/^MemAvailable/ { print int($2 / 1024) }' /proc/meminfo 2>/dev/null || echo 99999; }

# Lo que todavía puede crecer la revisión del otro puesto, si hay una.
reservada() { # <candado del otro puesto>
  if flock -n "$1" true 2>/dev/null; then echo 0; else cat "$1.necesaria" 2>/dev/null || echo 5500; fi
}

exec {turno}>"$candados-turno.lock"
flock -n "$turno" || { echo "Hay otras revisiones pesadas antes: esperando turno…"; flock "$turno"; }
SECONDS=0
while [ "$SECONDS" -le "${ESPERA_MAXIMA:-3600}" ]; do
  for puesto in "$candados.lock" "$candados-2.lock"; do
    otro=$candados-2.lock
    [ "$puesto" = "$otro" ] && otro=$candados.lock
    exec {candado}>>"$puesto"
    if flock -n "$candado"; then
      ocupada=$(reservada "$otro")
      if [ "$(libre)" -ge $((necesaria + ocupada)) ]; then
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
echo "No hubo ${necesaria} MB libres en $((SECONDS / 60)) minutos: no se corrió «$*». Avise al coordinador." >&2
exit 75
