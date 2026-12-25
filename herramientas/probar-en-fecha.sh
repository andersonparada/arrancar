#!/usr/bin/env bash
# Corre pruebas con el reloj en otra fecha, en Node y en PostgreSQL, sin tocar el reloj de la máquina ni los contenedores
# de desarrollo, sin instalar nada ni usar sudo. Usa la biblioteca de `reloj-desfasado/` (compilada en un contenedor
# desechable) y un PostgreSQL propio con la configuración de `postgres-pruebas`.
#
# Uso: herramientas/probar-en-fecha.sh "<fecha de Guatemala>" ver|servidor|cliente [argumentos de vitest...]
#      herramientas/probar-en-fecha.sh bajar
# Ejemplo: BD_PRUEBAS=t_2027 herramientas/probar-en-fecha.sh "2027-01-05 09:00" servidor src/pruebas-api --maxWorkers=4
#
# El reloj avanza normalmente desde esa fecha: se suma a la hora real un desfase fijo, que se calcula al crear el
# PostgreSQL propio (queda en una etiqueta suya) y que Node toma de ahí, para que los dos vean lo mismo.
# No cambian las fechas de los archivos: una prueba que las compare con `Date.now()` las verá en el pasado.
# `bajar` borra ese PostgreSQL; hágalo al terminar.
set -euo pipefail

raiz=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
contenedor=${CONTENEDOR_EN_FECHA:-arrancar-pruebas-fecha}
puerto=${PUERTO_EN_FECHA:-5455}
imagen=postgres:16-alpine
fuente=$raiz/herramientas/reloj-desfasado/reloj-desfasado.c
cache=${XDG_CACHE_HOME:-$HOME/.cache}/arrancar/reloj
biblioteca=$cache/$(sha1sum "$fuente" | cut -c1-12).so

morir() {
  echo "$1" >&2
  exit 1
}

# En la máquina puede no haber compilador: se instala solo dentro de un contenedor que se borra al terminar.
compilar() {
  [ -s "$biblioteca" ] && return
  mkdir -p "$cache"
  docker run --rm -v "$fuente:/reloj.c:ro" "$imagen" sh -c 'apk add -q --no-cache gcc musl-dev >&2 &&
    gcc -shared -fPIC -O2 -fno-stack-protector -nostdlib -o /tmp/reloj.so /reloj.c >&2 && cat /tmp/reloj.so' \
    >"$biblioteca.nueva" || morir "No se pudo compilar el reloj desfasado."
  mv "$biblioteca.nueva" "$biblioteca"
}

etiqueta() {
  docker inspect -f "{{index .Config.Labels \"$1\"}}" "$contenedor" 2>/dev/null
}

levantar_postgres() {
  local desfase
  desfase=$(($(TZ=America/Guatemala date -d "$fecha" +%s) - $(date +%s)))
  docker run -d --name "$contenedor" --label "arrancar.fecha=$fecha" --label "arrancar.desfase=$desfase" \
    --shm-size=1g --tmpfs /var/lib/postgresql/data:rw,size=6g -p "127.0.0.1:$puerto:5432" \
    -v "$raiz/infra/postgres/init:/docker-entrypoint-initdb.d:ro" -v "$biblioteca:/reloj.so:ro" \
    -e LD_PRELOAD=/reloj.so -e "DESFASE_DEL_RELOJ=$desfase" \
    -e POSTGRES_DB=arrancar -e POSTGRES_USER=arrancar -e POSTGRES_PASSWORD=arrancar \
    -e ARRANCAR_APP_PASSWORD=arrancar_app "$imagen" \
    postgres -c max_locks_per_transaction=256 -c shared_buffers=512MB -c max_connections=300 -c fsync=off \
    -c full_page_writes=off -c synchronous_commit=off -c max_wal_size=1GB >/dev/null
}

preparar() {
  compilar
  docker inspect "$contenedor" >/dev/null 2>&1 || levantar_postgres
  [ "$(etiqueta arrancar.fecha)" = "$fecha" ] ||
    morir "$contenedor está en «$(etiqueta arrancar.fecha)»: bórrelo con «probar-en-fecha.sh bajar»."
  for _ in $(seq 1 60); do
    docker exec "$contenedor" pg_isready -q -h 127.0.0.1 -U arrancar 2>/dev/null && return
    [ "$(docker inspect -f '{{.State.Running}}' "$contenedor")" = true ] || break
    sleep 1
  done
  morir "El PostgreSQL de $contenedor no respondió (vea «docker logs $contenedor»)."
}

# Las variables que mueven el reloj de un proceso de la máquina (y de sus hijos).
reloj() {
  en_fecha=(env "LD_PRELOAD=$biblioteca" "DESFASE_DEL_RELOJ=$(etiqueta arrancar.desfase)"
    "SERVIDOR_BD_PRUEBAS=localhost:$puerto")
}

ver() {
  echo "Node:       $("${en_fecha[@]}" node -e 'console.log(new Date().toISOString())')"
  echo "PostgreSQL: $(docker exec "$contenedor" psql -h 127.0.0.1 -U arrancar -Atc "select now() at time zone 'UTC'") UTC"
}

# Por la cola de la máquina y sin perderse si quien llama deja de esperar, igual que `probar:cola`.
probar() {
  local proyecto=$1
  shift
  cd "$raiz/$proyecto"
  exec bash "$raiz/herramientas/seguir-solo.sh" "fecha-$proyecto-${BD_PRUEBAS:-$raiz}" \
    bash "$raiz/herramientas/en-cola.sh" "${en_fecha[@]}" npx --no-install --no-update-notifier vitest run "$@"
}

if [ "${1:-}" = bajar ]; then
  docker rm -f -v "$contenedor"
  exit
fi
[ $# -ge 2 ] || morir 'Uso: probar-en-fecha.sh "<fecha>" ver|servidor|cliente [argumentos] | bajar'
fecha=$1
accion=$2
shift 2
preparar
reloj
case $accion in
  ver) ver ;;
  servidor | cliente) probar "$accion" "$@" ;;
  *) morir "Acción desconocida: $accion" ;;
esac
