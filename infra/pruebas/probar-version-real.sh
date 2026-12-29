#!/usr/bin/env bash
# De punta a punta con Docker: arma versiones desde una copia del repositorio, instala la primera, mete datos, actualiza,
# vuelve atrás, provoca una migración que falla, comprueba los rechazos y el paso desde una instalación con git.
# Todo se llama `arrancar-inst9` (proyecto, imágenes, volúmenes; puertos 18089 y 18449) y se borra al terminar.
#   bash infra/pruebas/probar-version-real.sh        a mano y antes de entregar; tarda varios minutos
# Usa lo ya descargado (postgres:16-alpine, las bases de infra/caddy/Dockerfile y la caché de construcción): no baja
# imágenes base.
# Necesita Docker, git, ssh-keygen, curl y Node 22. No necesita root: solo se sustituye esa comprobación.
set -euo pipefail

REPO=$(cd "$(dirname "$0")/../.." && pwd)
PRUEBA=arrancar-inst9
T=$(mktemp -d "${TMPDIR:-/tmp}/$PRUEBA-XXXXXX")
export COMPOSE_PROJECT_NAME=$PRUEBA ARRANCAR_IMAGEN=$PRUEBA ARRANCAR_SIN_DESCARGAR=1 ARRANCAR_SALIDA="$T/usb"
export ARRANCAR_FIRMANTES="$T/etc/firmantes" LLAVE_DE_FIRMA="$T/llave" ARRANCAR_RAIZ="$T/opt"
export URL=https://localhost:18449
A=2099.01.01 B=2099.02.01 C=2099.03.01 D=2099.04.01

paso() { printf '\n== %s ==\n' "$1"; }
fallar() {
  echo "FALLA: $1" >&2
  [ ! -f "$T/salida" ] || tail -n 30 "$T/salida" >&2
  exit 1
}

if docker ps -a --format '{{.Names}}' | grep -q "^$PRUEBA-" || docker volume ls -q | grep -q "^${PRUEBA}_"; then
  echo "Ya hay contenedores o volúmenes «$PRUEBA»: otra corrida de esta prueba está en marcha o dejó restos." >&2
  exit 1
fi

compose() { (cd "$ARRANCAR_RAIZ" && docker compose "$@"); }

limpiar() {
  [ ! -f "$ARRANCAR_RAIZ/docker-compose.yml" ] || compose down --volumes --remove-orphans >/dev/null 2>&1 || true
  # Los respaldos quedan a nombre de root: se borran desde un contenedor.
  docker run --rm --name "$PRUEBA-limpieza" -v "${T:?}:/trabajo" postgres:16-alpine \
    sh -c 'rm -rf /trabajo/opt /trabajo/git' >/dev/null 2>&1 || true
  docker images --format '{{.Repository}}:{{.Tag}}' | grep -E "^$PRUEBA(-respaldo|-caddy|-postgres)?:" |
    xargs -r docker image rm >/dev/null 2>&1 || true
  rm -rf "${T:?}"
}
trap limpiar EXIT

# ---------------------------------------------------------------- versiones

git_de_prueba() { git -C "$T/repo" -c user.name=prueba -c user.email=prueba@localhost "$@"; }

# armar <versión>: desde el commit que tenga la copia.
armar() {
  bash "$T/repo/herramientas/version/armar.sh" "$1" >"$T/salida" 2>&1 || fallar "no se armó la $1"
  tail -n 2 "$T/salida"
}

# migracion <nombre> <sql>: una migración de prueba en la copia, con su entrada en el diario.
migracion() {
  local carpeta="$T/repo/servidor/src/modulos/empresas/migraciones"
  echo "$2" >"$carpeta/9999_$1.sql"
  node -e '
    const fs = require("fs"), [ruta, tag] = process.argv.slice(1);
    const diario = JSON.parse(fs.readFileSync(ruta, "utf8")), ultima = diario.entries.at(-1);
    diario.entries.push({ ...ultima, idx: ultima.idx + 1, when: Date.now(), tag });
    fs.writeFileSync(ruta, JSON.stringify(diario, null, 2));
  ' "$carpeta/meta/_journal.json" "9999_$1"
  git_de_prueba add -A
  git_de_prueba commit -qm "prueba: $1"
}

archivo_de() { echo "$T/usb/arrancar-$1-amd64.tar"; }

# ---------------------------------------------------------------- el servidor del cliente

# version.sh como si fuera root. $1: el guion que se corre (el instalado, salvo en la primera instalación).
con_guion() {
  local guion=$1
  shift
  bash -c 'source "$1"; shift; exigir_root() { :; }; es_de_root() { :; }; principal "$@"' -- "$guion" "$@" \
    >"$T/salida" 2>&1
}
version() { con_guion "$ARRANCAR_RAIZ/version.sh" "$@"; }
bien() {
  version "$@" || fallar "version.sh $* debía terminar bien"
  grep -E '^(Versión|Se volvió|Respaldo completado|Paquete correcto)' "$T/salida" || true
}
mal() {
  local texto=$1
  shift
  if version "$@"; then fallar "version.sh $* debía fallar"; fi
  grep -qF "$texto" "$T/salida" || fallar "version.sh $*: se esperaba «$texto»"
  grep '^ERROR' "$T/salida"
}

valor() { sed -n "s/^$1=//p" "$ARRANCAR_RAIZ/.env"; }
poner() {
  grep -q "^$1=" "$ARRANCAR_RAIZ/.env" || echo "$1=" >>"$ARRANCAR_RAIZ/.env"
  sed -i "s|^$1=.*|$1=$2|" "$ARRANCAR_RAIZ/.env"
}

completar_env() {
  poner DOMINIO localhost
  poner URL_PUBLICA "$URL"
  poner PUERTO_HTTP 18089
  poner PUERTO_HTTPS 18449
  local nombre
  for nombre in POSTGRES_PASSWORD ARRANCAR_DUENO_PASSWORD ARRANCAR_APP_PASSWORD; do
    poner "$nombre" "$(openssl rand -hex 16)"
  done
  poner SUPERACCESO_USUARIO soporteprueba
  poner SUPERACCESO_CONTRASENA "$(openssl rand -hex 12)"
}

esperar_la_app() {
  for _ in $(seq 1 90); do
    curl -ksf "$URL/api/salud" >/dev/null && return 0
    sleep 2
  done
  compose logs --tail 40 migrar app >&2
  fallar 'la aplicación no respondió'
}

sembrar_y_meter_datos() {
  esperar_la_app
  compose run --rm -T sembrar </dev/null >"$T/salida" 2>&1 || fallar 'no sembró'
  SOPORTE_USUARIO=$(valor SUPERACCESO_USUARIO)
  SOPORTE_CONTRASENA=$(valor SUPERACCESO_CONTRASENA)
  export SOPORTE_USUARIO SOPORTE_CONTRASENA
  node "$REPO/infra/pruebas/recorrido.mjs" crear "$T/estado.json" >"$T/salida" || fallar 'no se metieron los datos'
}

comprobar_datos() {
  esperar_la_app
  node "$REPO/infra/pruebas/recorrido.mjs" comprobar "$T/estado.json" >"$T/salida" || fallar 'faltan los datos'
  echo 'Los datos y el PDF siguen ahí.'
}

sql() { compose exec -T postgres psql -U postgres -d arrancar -Atc "$1" </dev/null; }
tabla_de_b() { sql "select to_regclass('empresas.prueba_inst9') is not null"; }
paquetes() { ls "$ARRANCAR_RAIZ/respaldos" | grep -c '^arrancar_'; }
sirviendo() { compose ps --status running --services | grep -qx app; }

# Lo que un rechazo no puede cambiar: contenedores, imágenes y archivos.
foto() {
  docker ps -a --filter "label=com.docker.compose.project=$PRUEBA" --format '{{.ID}} {{.Image}}' | sort
  docker images --format '{{.Repository}}:{{.Tag}} {{.ID}}' | grep "^$PRUEBA" | sort
  (cd "$ARRANCAR_RAIZ" && sha256sum .env docker-compose.yml version.sh Caddyfile && ls versiones)
}

# ---------------------------------------------------------------- pruebas

paso 'Llave desechable y dos versiones: la B trae una migración más'
mkdir -p "$T/etc" "$T/usb" "$T/entrada" && chmod 755 "$T/etc"
ssh-keygen -q -t ed25519 -N '' -C arrancar-version -f "$T/llave"
ssh-keygen -q -t ed25519 -N '' -C arrancar-version -f "$T/otra-llave"
echo "arrancar namespaces=\"arrancar-version\" $(cut -d' ' -f1,2 "$T/llave.pub")" >"$ARRANCAR_FIRMANTES"
chmod 644 "$ARRANCAR_FIRMANTES"
git clone -q "$REPO" "$T/repo"
git_de_prueba checkout -q --detach "$(git -C "$REPO" rev-parse HEAD)"
armar $A
migracion prueba_b 'create table empresas.prueba_inst9 (dato integer);'
armar $B

paso 'Instalar la A como dice la guía'
cp "$(archivo_de $A)" "$(archivo_de $A).sig" "$T/entrada/"
ssh-keygen -Y verify -f "$ARRANCAR_FIRMANTES" -I arrancar -n arrancar-version \
  -s "$T/entrada/arrancar-$A-amd64.tar.sig" <"$T/entrada/arrancar-$A-amd64.tar"
tar -xOf "$T/entrada/arrancar-$A-amd64.tar" version.sh >"$T/entrada/version.sh"
con_guion "$T/entrada/version.sh" abrir "$T/entrada/arrancar-$A-amd64.tar" || fallar 'no abrió la primera'
completar_env
compose up -d
sembrar_y_meter_datos

paso 'Alterado, sin firma, con otra llave: nada cambia'
antes=$(foto)
rechazado() {
  mal "$1" abrir "$T/entrada/arrancar-$B-amd64.tar"
  [ "$(foto)" = "$antes" ] || fallar "el rechazo «$1» cambió algo"
  sirviendo || fallar 'la aplicación dejó de servir'
}
copiar_b() { cp "$(archivo_de $B)" "$(archivo_de $B).sig" "$T/entrada/"; }
copiar_b
printf 'X' | dd of="$T/entrada/arrancar-$B-amd64.tar" bs=1 seek=5000000 conv=notrunc status=none
rechazado 'La firma no es válida'
copiar_b
rm -f "${T:?}/entrada/arrancar-$B-amd64.tar.sig"
rechazado 'Falta la firma'
copiar_b
rm -f "${T:?}/entrada/arrancar-$B-amd64.tar.sig"
ssh-keygen -q -Y sign -f "$T/otra-llave" -n arrancar-version "$T/entrada/arrancar-$B-amd64.tar"
rechazado 'La firma no es válida'

paso 'Actualizar a la B'
copiar_b
bien abrir "$T/entrada/arrancar-$B-amd64.tar"
[ "$(valor VERSION)" = $A ] || fallar 'abrir cambió la versión'
bien actualizar $B
comprobar_datos
[ "$(tabla_de_b)" = t ] || fallar 'no migró'
[ "$(valor VERSION)" = $B ] || fallar 'no anotó la B'

paso 'La A, ya más vieja, se rechaza'
antes=$(foto)
mal 'no es más nueva' abrir "$T/entrada/arrancar-$A-amd64.tar"
[ "$(foto)" = "$antes" ] || fallar 'la versión vieja cambió algo'

paso 'Volver a la A (con migraciones: restaura el respaldo previo)'
propios=$(grep -v '^VERSION=' "$ARRANCAR_RAIZ/.env" | sha256sum)
antes=$(foto)
mal 'No se escribió PERDER' volver </dev/null
[ "$(foto)" = "$antes" ] || fallar 'sin PERDER cambió algo'
bien volver <<<PERDER
comprobar_datos
[ "$(tabla_de_b)" = f ] || fallar 'quedó la tabla de la B'
[ "$(valor VERSION)" = $A ] || fallar 'no anotó la A'
[ "$(grep -v '^VERSION=' "$ARRANCAR_RAIZ/.env" | sha256sum)" = "$propios" ] || fallar 'tocó .env'

paso 'Otra vez a la B; la C no trae migraciones y volver de ella no borra nada'
bien actualizar $B
git_de_prueba commit -q --allow-empty -m 'prueba: sin migraciones'
armar $C
bien abrir "$(archivo_de $C)"
bien actualizar $C
[ ! -d "$ARRANCAR_RAIZ/versiones/$A" ] || fallar 'guardó más que la actual y la anterior'
sql 'insert into empresas.prueba_inst9 values (7)' >/dev/null
nacio=$(docker volume inspect -f '{{.CreatedAt}}' ${PRUEBA}_datos-postgres)
bien volver
comprobar_datos
[ "$(valor VERSION)" = $B ] && [ "$(sql 'select dato from empresas.prueba_inst9')" = 7 ] || fallar 'perdió datos'
[ "$(docker volume inspect -f '{{.CreatedAt}}' ${PRUEBA}_datos-postgres)" = "$nacio" ] || fallar 'borró el volumen'

paso 'Una migración que falla'
migracion prueba_d 'select 1/0;'
armar $D
bien abrir "$(archivo_de $D)"
mal 'no arrancó' actualizar $D
if sirviendo; then fallar 'la aplicación quedó abierta'; fi
hechos=$(paquetes)
mal 'no arrancó' actualizar $D
[ "$(paquetes)" = "$hechos" ] || fallar 'hizo otro respaldo con la base a medias'
bien volver <<<PERDER
comprobar_datos
[ "$(valor VERSION)" = $B ] && [ "$(sql 'select dato from empresas.prueba_inst9')" = 7 ] || fallar 'no volvió a la B'

paso 'Pasar de una instalación con git a los archivos de versión'
compose down --volumes --remove-orphans >/dev/null 2>&1
git clone -q "$REPO" "$T/git"
sed -i "s|image: arrancar\([:-]\)|image: $PRUEBA\1|" "$T/git/infra/docker-compose.yml"
export ARRANCAR_RAIZ="$T/git/infra"
cp "$ARRANCAR_RAIZ/.env.ejemplo" "$ARRANCAR_RAIZ/.env"
completar_env
# La de git corre la A (sin la migración de prueba); sus imágenes se sacan del archivo, porque ya se habían borrado.
tar -xOf "$(archivo_de $A)" imagenes.tar.gz | docker load -q >/dev/null
for imagen in $PRUEBA $PRUEBA-respaldo; do docker tag "$imagen:$A" "$imagen:actual"; done
compose up -d --no-build
sembrar_y_meter_datos
[ "$(tabla_de_b)" = f ] || fallar 'la de git ya traía la migración'
# Todavía no hay /opt/arrancar/version.sh: se usa el que viene en el archivo, ya comprobada su firma.
ssh-keygen -Y verify -f "$ARRANCAR_FIRMANTES" -I arrancar -n arrancar-version -s "$(archivo_de $B).sig" <"$(archivo_de $B)"
tar -xOf "$(archivo_de $B)" version.sh >"$T/entrada/version.sh"
con_guion "$T/entrada/version.sh" abrir "$(archivo_de $B)" || fallar 'no abrió sobre la de git'
con_guion "$T/entrada/version.sh" actualizar $B || fallar 'no actualizó desde la de git'
comprobar_datos
[ "$(tabla_de_b)" = t ] || fallar 'no migró desde la de git'
mal 'No hay una versión anterior guardada' volver

printf '\nVERSIONES COMPROBADAS DE PUNTA A PUNTA\n'
