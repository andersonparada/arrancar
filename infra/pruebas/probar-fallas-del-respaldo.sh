#!/usr/bin/env bash
# Provoca, una por una, las fallas del respaldo y de la restauración, con una base de juguete en contenedores propios
# (`arrancar-fallas-*`, sin puertos publicados) que se borran al terminar. Dura un par de minutos y no toca nada más.
#   bash infra/pruebas/probar-fallas-del-respaldo.sh
set -euo pipefail

INFRA="$(cd "$(dirname "$0")/.." && pwd)"
NOMBRE=arrancar-fallas-$$
IMAGEN=arrancar-respaldo:fallas
TRABAJO="$(mktemp -d)"
CLAVE=prueba
FIRMA=$(openssl rand -hex 32)

paso() { printf '\n== %s ==\n' "$1"; }
fallar() { echo "FALLA: $1" >&2; exit 1; }
limpiar() {
  docker rm -fv "$NOMBRE-pg" >/dev/null 2>&1 || true
  docker network rm "$NOMBRE" >/dev/null 2>&1 || true
  docker run --rm -v "$TRABAJO:/t" postgres:16-alpine sh -c 'rm -rf /t/*' >/dev/null 2>&1 || true
  docker image rm "$IMAGEN" >/dev/null 2>&1 || true
  rm -rf "$TRABAJO"
}
trap limpiar EXIT

# Corre una orden en un contenedor de respaldo con las carpetas de la prueba. Antes de `--`, opciones de docker.
en_respaldo() {
  local opciones=()
  while [ "$1" != -- ]; do opciones+=("$1"); shift; done
  shift
  docker run --rm --network "$NOMBRE" -e PGPASSWORD=$CLAVE -e RESPALDO_CLAVE_PUBLICA="${PUBLICA:-}" \
    -e RESPALDO_CLAVE_FIRMA="$FIRMA" -e DIAS_RETENCION=3 -e MESES_RETENCION_MENSUAL=2 \
    -v "$TRABAJO/respaldos:/respaldos" -v "${ESPERA:-$TRABAJO/externo}:/externo${SOLO_LECTURA:-}" -v "$TRABAJO/archivos:/archivos" \
    -v "$TRABAJO/config:/config" -v "$TRABAJO/estado:/estado" -v "$INFRA/respaldo/respaldo.sh:/respaldo.sh:ro" \
    -v "$INFRA/respaldo/restaurar.sh:/restaurar.sh:ro" -v "$INFRA/respaldo/conteos.sql:/conteos.sql:ro" \
    "${opciones[@]}" "$IMAGEN" "$@"
}
respaldo() { en_respaldo -- sh /respaldo.sh "$@"; }
restaurar() { en_respaldo -- sh /restaurar.sh "$@"; }
sql() { docker exec -i "$NOMBRE-pg" psql -U "${2:-arrancar_dueno}" -d arrancar -X -q -At -v ON_ERROR_STOP=1 -c "$1"; }
# Lo que la aplicación lee para avisar (`/estado/respaldo.json`) debe tener este texto.
estado_con() {
  grep -qE "$1" "$TRABAJO/estado/respaldo.json" || { cat "$TRABAJO/estado/respaldo.json"; fallar "el estado no dice $1"; }
}
# Debe fallar y decir por qué: fallo_con <texto> <orden...>
fallo_con() {
  local texto=$1
  shift
  if "$@" >"$TRABAJO/salida" 2>&1; then cat "$TRABAJO/salida"; fallar "no falló: $*"; fi
  grep -qiF "$texto" "$TRABAJO/salida" || { cat "$TRABAJO/salida"; fallar "no dijo «$texto»"; }
  echo "  bien: $texto"
}
cuantos() { listar "$1" | grep -cE "$2" || true; }
listar() { en_respaldo -- ls -1 "$1"; }
envejecer() { en_respaldo -- sh -c "touch -d \"\$(date -d @\$((\$(date +%s) - $2 * 86400)) '+%Y-%m-%d %H:%M:%S')\" $1"; }
vaciar_base() {
  docker exec "$NOMBRE-pg" psql -U postgres -d arrancar -q -c 'drop schema if exists core cascade'
  en_respaldo -- sh -c 'rm -rf /archivos/* /config/*'
}

paso 'Preparar'
mkdir "$TRABAJO"/{respaldos,externo,archivos,config,estado}
touch "$TRABAJO/externo/.destino-arrancar"
docker build -q -t "$IMAGEN" "$INFRA/respaldo" >/dev/null
docker run --rm "$IMAGEN" age-keygen 2>/dev/null >"$TRABAJO/llave.txt"
PUBLICA=$(sed -n 's/^# public key: //p' "$TRABAJO/llave.txt")
docker network create "$NOMBRE" >/dev/null
docker run -d --name "$NOMBRE-pg" --network "$NOMBRE" --network-alias postgres -e POSTGRES_DB=arrancar \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=$CLAVE -e ARRANCAR_APP_PASSWORD=$CLAVE \
  -e ARRANCAR_DUENO_PASSWORD=$CLAVE -v "$INFRA/postgres/init:/docker-entrypoint-initdb.d:ro" postgres:16-alpine >/dev/null
for _ in $(seq 1 60); do docker exec "$NOMBRE-pg" pg_isready -h 127.0.0.1 -q && break; sleep 1; done
sql 'create schema core; create table core.cuentas (id int primary key)'
echo 'un documento' >"$TRABAJO/archivos/a.pdf"
echo '{}' >"$TRABAJO/config/instalacion.json"

paso 'Instalación sin cuentas: hay respaldo, pero no mensual'
respaldo una-vez
[ "$(cuantos /respaldos/mensuales '^arrancar_')" = 0 ] || fallar 'guardó un mensual vacío'
sql 'insert into core.cuentas values (1)'
sleep 1
respaldo una-vez
[ "$(cuantos /respaldos/mensuales '^arrancar_')" = 1 ] || fallar 'no guardó el mensual'
[ "$(cuantos /externo '\.firma$')" = 2 ] || fallar 'las copias no llevan firma'
paquete=$(listar /respaldos | grep '^arrancar_' | tail -n 1)
respaldo verificar "$paquete"
estado_con '"ultimo_local":"20[0-9-]+T[0-9:]+Z","ultimo_externo":"20'
estado_con '"externo_configurado":true,"error_local":null,"error_externo":null'
[ "$(stat -c %a "$TRABAJO/estado/respaldo.json")" = 644 ] || fallar 'la aplicación no podría leer el estado'

paso 'Los archivos cambian mientras se respalda: las huellas son de lo empaquetado'
(while :; do echo mas >>"$TRABAJO/archivos/creciendo.bin"; done) &
escritor=$!
sleep 1
respaldo una-vez >/dev/null
kill "$escritor"
wait "$escritor" 2>/dev/null || true
respaldo verificar "$(listar /respaldos | grep '^arrancar_' | tail -n 1)"
rm "$TRABAJO/archivos/creciendo.bin"

paso 'Paquete dañado'
en_respaldo -- sh -c "head -c 4000 /respaldos/$paquete >/respaldos/roto.tar"
fallo_con 'tar' respaldo verificar roto.tar

paso 'El respaldo lleva semanas fallando: no se borran las copias más nuevas'
for n in 1 2 3 4 5; do
  en_respaldo -- sh -c "echo x >/externo/arrancar_2000-01-0${n}_000000.tar.age; echo x >/externo/arrancar_2000-01-0${n}_000000.tar.age.firma"
  envejecer "/externo/arrancar_2000-01-0${n}_000000.tar.age" 40
done
en_respaldo -- sh -c 'for f in /respaldos/arrancar_*.tar /externo/arrancar_*.age; do touch -d "2000-01-01 00:00" "$f"; done'
docker stop "$NOMBRE-pg" >/dev/null
antes=$(listar /respaldos | grep -c '^arrancar_')
fallo_con 'could not' respaldo una-vez
estado_con '"error_local":\{"en":"20[^"]+","motivo":"base"\}'
[ "$(listar /respaldos | grep -c '^arrancar_')" = "$antes" ] || fallar 'borró paquetes locales sin respaldar'
[ "$(cuantos /respaldos '^\.trabajo')" = 0 ] || fallar 'dejó su carpeta de trabajo'
respaldo copiar >/dev/null
[ "$(cuantos /externo '\.age$')" = 3 ] || fallar 'no conservó las 3 copias más nuevas en el destino'
[ "$(cuantos /externo '2000-01.*\.firma$')" = 0 ] || fallar 'dejó firmas de copias borradas'
docker start "$NOMBRE-pg" >/dev/null
for _ in $(seq 1 60); do docker exec "$NOMBRE-pg" pg_isready -h 127.0.0.1 -q && break; sleep 1; done

paso 'Destino externo sin montar, de solo lectura y lleno'
respaldo una-vez >/dev/null
mv "$TRABAJO/externo" "$TRABAJO/destino" && mkdir "$TRABAJO/externo"
fallo_con 'el destino externo no está disponible' respaldo copiar
estado_con '"error_externo":\{"en":"20[^"]+","motivo":"destino"\}'
respaldo una-vez >"$TRABAJO/salida" 2>&1 || fallar 'un destino caído hizo fallar el respaldo local'
grep -qF 'la copia externa falló' "$TRABAJO/salida" || fallar 'no avisó de la copia externa'
rmdir "$TRABAJO/externo" && mv "$TRABAJO/destino" "$TRABAJO/externo"
sleep 1
respaldo una-vez >/dev/null
estado_con '"error_local":null,"error_externo":null'
en_respaldo -- sh -c 'rm -rf /externo/arrancar_* /externo/mensuales'
SOLO_LECTURA=:ro fallo_con 'Read-only' respaldo copiar
estado_con '"error_externo":\{"en":"20[^"]+","motivo":"copia"\}'
# Un disco de 64 KB con el destino, y un archivo que no cabe.
head -c 200000 /dev/urandom >"$TRABAJO/archivos/grande.bin"
respaldo una-vez >/dev/null
fallo_con 'No space left' en_respaldo --tmpfs /lleno:size=64k -- sh -c \
  'touch /lleno/.destino-arrancar; sed "s#^EXTERNO=/externo#EXTERNO=/lleno#" /respaldo.sh >/tmp/r.sh; sh /tmp/r.sh copiar; e=$?; ls /lleno | grep parcial && echo QUEDARON-PEDAZOS; exit $e'
grep -q QUEDARON "$TRABAJO/salida" && fallar 'dejó pedazos en el destino lleno'
fallo_con 'No space left' en_respaldo --tmpfs /corto:size=64k -- sh -c \
  'sed "s#^CARPETA=/respaldos#CARPETA=/corto#" /respaldo.sh >/tmp/r.sh; sh /tmp/r.sh una-vez; e=$?; ls -A /corto | grep -E "arrancar|trabajo" && echo QUEDARON-RESTOS; exit $e'
grep -q QUEDARON "$TRABAJO/salida" && fallar 'dejó restos en el disco lleno'

paso 'Cabe el paquete diario pero no su copia mensual: no queda un mensual a medias y el siguiente intento lo guarda'
# Un disco de 1 MB con un relleno que deja 500 KB: armar el paquete ocupa 400 KB y el mensual pediría otros 200.
cat >"$TRABAJO/mensual-sin-espacio.sh" <<'PRUEBA'
set -e
sed "s#^CARPETA=/respaldos#CARPETA=/justo#" /respaldo.sh >/tmp/r.sh
export RESPALDO_CLAVE_PUBLICA=
dd if=/dev/zero of=/justo/relleno bs=1k count=524 2>/dev/null
if sh /tmp/r.sh una-vez; then echo NO-FALLO; fi
ls /justo/arrancar_*.tar >/dev/null && echo HAY-DIARIO
[ -z "$(ls -A /justo/mensuales)" ] || echo QUEDO-MENSUAL-A-MEDIAS
[ ! -f /justo/ultimo_correcto ] || echo SE-DIO-POR-BUENO
rm /justo/relleno
sleep 1
sh /tmp/r.sh una-vez
sh /tmp/r.sh verificar "$(ls /justo/mensuales/arrancar_*.tar)"
PRUEBA
en_respaldo --tmpfs /justo:size=1m -v "$TRABAJO/mensual-sin-espacio.sh:/prueba.sh:ro" -- sh /prueba.sh \
  >"$TRABAJO/salida" 2>&1 || { cat "$TRABAJO/salida"; fallar 'no se recuperó al volver a haber espacio'; }
for texto in 'No space left' HAY-DIARIO 'Paquete correcto'; do
  grep -qF "$texto" "$TRABAJO/salida" || { cat "$TRABAJO/salida"; fallar "no dijo «$texto»"; }
done
grep -qE 'NO-FALLO|QUEDO-MENSUAL|SE-DIO' "$TRABAJO/salida" && { cat "$TRABAJO/salida"; fallar 'dejó un mensual a medias'; }
rm "$TRABAJO/archivos/grande.bin"

paso 'Restaurar: copias falsas, sin firma o sin llave'
respaldo una-vez >/dev/null
copia=$(listar /externo | grep '\.age$' | tail -n 1)
vaciar_base
fallo_con 'Falta la llave privada' restaurar "/externo/$copia"
con_llave() { en_respaldo -v "$TRABAJO/llave.txt:/llave.txt:ro" -- sh /restaurar.sh "$@"; }
en_respaldo -- sh -c "cp /externo/$copia /externo/falsa.tar.age"
fallo_con 'no tiene una firma válida' con_llave /externo/falsa.tar.age
en_respaldo -- sh -c "echo 0000 >/externo/falsa.tar.age.firma"
fallo_con 'no tiene una firma válida' con_llave /externo/falsa.tar.age
[ -z "$(sql "select 1 from pg_tables where schemaname = 'core'")" ] || fallar 'una copia falsa tocó la base'
con_llave "/externo/$copia"
fallo_con 'no está vacía' con_llave "/externo/$copia"

paso 'Restaurar un paquete cuyos archivos o conteos no cuadran: se dice cuáles y cómo repetir'
paquete=$(listar /respaldos | grep '^arrancar_' | tail -n 1)
en_respaldo -- sh -c "mkdir /tmp/p && cd /tmp/p && tar -xf /respaldos/$paquete && sed -i 's/^[0-9a-f]\{8\}/00000000/' archivos.sha256 &&
  echo 'core.sobra 1' >>conteos.txt && tar -cf /respaldos/malo.tar ."
vaciar_base
fallo_con './a.pdf: FAILED' restaurar malo.tar
grep -qF 'los conteos de la base no coinciden' "$TRABAJO/salida" || fallar 'no dijo lo de los conteos'
grep -qF 'quedó INCOMPLETA' "$TRABAJO/salida" || fallar 'no dijo cómo repetir'
grep -qF 'Configuración restaurada' "$TRABAJO/salida" || fallar 'no siguió con la configuración'

paso 'Restaurar una base dañada: queda vacía'
en_respaldo -- sh -c "mkdir /tmp/p && cd /tmp/p && tar -xf /respaldos/$paquete && head -c 100 base.dump >x && mv x base.dump &&
  tar -cf /respaldos/danado.tar ."
vaciar_base
fallo_con 'pg_restore' restaurar danado.tar
[ -z "$(sql "select 1 from pg_tables where schemaname = 'core'")" ] || fallar 'quedó algo de la base'
grep -q INCOMPLETA "$TRABAJO/salida" && fallar 'dijo que la base se cargó'
restaurar "$paquete"

paso 'Con la nube y sin carpeta externa: es solo la espera, y lo ya subido se retira sin volver a cifrarlo'
mkdir "$TRABAJO/nube" "$TRABAJO/espera"
a_la_nube() {
  ESPERA="$TRABAJO/espera" en_respaldo -e RESPALDO_NUBE_URL=https://almacen.ejemplo.test \
    -v "$TRABAJO/nube:/nube:ro" -- sh /respaldo.sh "$@"
}
esperando() { find "$TRABAJO/espera" -name '*.age' | wc -l; }
sql 'insert into core.cuentas values (1) on conflict do nothing'
a_la_nube copiar >/dev/null
[ "$(esperando)" -ge 1 ] || fallar 'no dejó nada esperando (ni marcó la carpeta)'
estado_con '"externo_configurado":false,.*"error_externo":null,"nube_configurada":true'
# Al quitar la nube, la carpeta de espera está en este mismo servidor: no vale como copia externa.
ESPERA="$TRABAJO/espera" fallo_con 'el destino externo no está disponible' respaldo copiar
mkdir -p "$TRABAJO/nube/recibos/mensuales"
(cd "$TRABAJO/espera" && find . -name '*.age') | while IFS= read -r copia; do : >"$TRABAJO/nube/recibos/$copia"; done
a_la_nube copiar >/dev/null
[ "$(esperando)" = 0 ] || fallar 'no retiró lo ya subido'
a_la_nube copiar >"$TRABAJO/salida" 2>&1
grep -q 'Copia externa:' "$TRABAJO/salida" && fallar 'volvió a cifrar lo ya subido'
PUBLICA='' fallo_con 'falta RESPALDO_CLAVE_PUBLICA' a_la_nube copiar
estado_con '"error_externo":\{"en":"20[^"]+","motivo":"llave"\},"nube_configurada":true'
printf '\nFALLAS DEL RESPALDO COMPROBADAS\n'
