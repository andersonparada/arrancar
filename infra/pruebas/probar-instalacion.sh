#!/usr/bin/env bash
# Comprobación repetible de la instalación de producción, de punta a punta, en un proyecto de Compose propio
# (`arrancar-prueba`, puertos 8088 y 8443) que se borra con sus volúmenes al terminar. No toca nada más.
#   bash infra/pruebas/probar-instalacion.sh
# Las fallas del respaldo, una por una, están en probar-fallas-del-respaldo.sh.
# Necesita Docker, openssl y Node 22. Las contraseñas se generan en cada corrida y no quedan en el repositorio.
set -euo pipefail

INFRA="$(cd "$(dirname "$0")/.." && pwd)"
PROYECTO=arrancar-prueba
TRABAJO="$(mktemp -d)"
export URL=https://localhost:8443

cat > "$TRABAJO/env" <<FIN
DOMINIO=localhost
VERSION=prueba-instalacion
URL_PUBLICA=$URL
PUERTO_HTTP=8088
PUERTO_HTTPS=8443
RUTA_CONFIG_INSTALACION=/config/instalacion.ejemplo.json
POSTGRES_PASSWORD=$(openssl rand -hex 16)
ARRANCAR_DUENO_PASSWORD=$(openssl rand -hex 16)
ARRANCAR_APP_PASSWORD=$(openssl rand -hex 16)
SUPERACCESO_USUARIO=soporteprueba
SUPERACCESO_CONTRASENA=$(openssl rand -hex 12)
RESPALDO_CARPETA_LOCAL=$TRABAJO/respaldos
RESPALDO_CARPETA_EXTERNA=$TRABAJO/externo
RESPALDO_CLAVE_FIRMA=$(openssl rand -hex 32)
FIN

compose() { docker compose -p "$PROYECTO" --env-file "$TRABAJO/env" -f "$INFRA/docker-compose.yml" "$@"; }
valor() { sed -n "s/^$1=//p" "$TRABAJO/env"; }
paso() { printf '\n== %s ==\n' "$1"; }
fallar() { echo "FALLA: $1" >&2; exit 1; }

limpiar() {
  compose down --volumes --remove-orphans >/dev/null 2>&1 || true
  # Los respaldos quedan a nombre de root: se borran desde un contenedor.
  docker run --rm -v "$TRABAJO:/trabajo" postgres:16-alpine rm -rf /trabajo/respaldos /trabajo/externo >/dev/null 2>&1 || true
  docker image rm arrancar:prueba-instalacion arrancar-respaldo:prueba-instalacion \
    arrancar:prueba-actualizada arrancar-respaldo:prueba-actualizada >/dev/null 2>&1 || true
  rm -rf "$TRABAJO"
}
trap limpiar EXIT

SOPORTE_USUARIO="$(valor SUPERACCESO_USUARIO)"
SOPORTE_CONTRASENA="$(valor SUPERACCESO_CONTRASENA)"
export SOPORTE_USUARIO SOPORTE_CONTRASENA

# Espera a que la aplicación responda por https.
esperar_la_app() {
  for _ in $(seq 1 60); do
    curl -ksf "$URL/api/salud" >/dev/null && return 0
    sleep 2
  done
  compose logs --tail 40 migrar app >&2
  fallar 'la aplicación no respondió'
}

# R-7: la aplicación no recibe la credencial del dueño y, si la recibe, no arranca.
comprobar_credenciales() {
  compose exec -T app sh -c 'env | grep -q -e PROPIETARIO -e SUPERACCESO -e DUENO' && fallar 'la app tiene secretos ajenos'
  compose run --rm --no-deps -e DATABASE_URL_PROPIETARIO=postgres://x:y@postgres/arrancar app >"$TRABAJO/inseguro" 2>&1 &&
    fallar 'la app arrancó con la credencial del dueño'
  grep -q 'no debe recibir DATABASE_URL_PROPIETARIO' "$TRABAJO/inseguro" || fallar 'no dijo por qué se detuvo'
  local roles
  roles=$(compose exec -T postgres psql -U postgres -d arrancar -Atc \
    "select rolname from pg_roles where rolname like 'arrancar%' and (rolsuper or rolbypassrls)")
  [ -z "$roles" ] || fallar "con superusuario o bypassrls: $roles"
}

# Un intento fallido queda en el registro con el usuario, sin la contraseña ni el texto de un usuario inexistente.
comprobar_intentos_en_el_registro() {
  local usuario registros
  for usuario in "$SOPORTE_USUARIO" textoquenoesusuario; do
    curl -ks -o /dev/null -H 'content-type: application/json' "$URL/api/autenticacion/iniciar-sesion" \
      -d "{\"usuario\":\"$usuario\",\"contrasena\":\"clave-equivocada-de-prueba\"}"
  done
  registros=$(compose logs --no-color app 2>&1)
  grep '"evento":"inicio_de_sesion_fallido"' <<<"$registros" | grep -q "\"usuario\":\"$SOPORTE_USUARIO\"" ||
    fallar 'el intento fallido no quedó en el registro'
  grep -q -e clave-equivocada-de-prueba -e textoquenoesusuario <<<"$registros" && fallar 'el registro guarda lo escrito'
  return 0
}

comprobar_registros() {
  local registros
  registros=$(compose logs --no-color 2>&1)
  for nombre in POSTGRES_PASSWORD ARRANCAR_DUENO_PASSWORD ARRANCAR_APP_PASSWORD SUPERACCESO_CONTRASENA RESPALDO_CLAVE_FIRMA; do
    grep -qF "$(valor "$nombre")" <<<"$registros" && fallar "$nombre aparece en los registros"
  done
  return 0
}

paso 'Llave de la copia externa: la privada queda fuera de lo que ve el servidor'
mkdir "$TRABAJO/externo" && touch "$TRABAJO/externo/.destino-arrancar"
docker build -q -t arrancar-respaldo:prueba-instalacion "$INFRA/respaldo" >/dev/null
docker run --rm arrancar-respaldo:prueba-instalacion age-keygen 2>/dev/null >"$TRABAJO/llave.txt"
chmod 600 "$TRABAJO/llave.txt"
echo "RESPALDO_CLAVE_PUBLICA=$(sed -n 's/^# public key: //p' "$TRABAJO/llave.txt")" >>"$TRABAJO/env"

paso 'Construir y levantar (migrar corre antes que la app)'
compose up -d --build
esperar_la_app
paso 'Sembrar el usuario de soporte'
compose run --rm sembrar
paso 'Entrar, dar de alta y subir un PDF'
node "$INFRA/pruebas/recorrido.mjs" crear "$TRABAJO/estado.json"
curl -ksf "$URL/" | grep -q '<div id="app"' || fallar 'no se sirve la aplicación web'
paso 'Credenciales'
comprobar_credenciales
paso 'Red: Caddy no alcanza la base; candados para restaurar'
compose exec -T caddy sh -c 'nc -z -w 3 postgres 5432' && fallar 'Caddy alcanza PostgreSQL'
[ "$(compose exec -T postgres psql -U postgres -Atc 'show max_locks_per_transaction')" = 256 ] || fallar 'faltan candados'
paso 'Actualizar como dice la guía: imágenes base nuevas, etiqueta nueva; vuelve a migrar y conserva los datos'
sed -i 's/^VERSION=.*/VERSION=prueba-actualizada/' "$TRABAJO/env"
compose pull postgres caddy
compose build --pull --no-cache
compose up -d
esperar_la_app
node "$INFRA/pruebas/recorrido.mjs" comprobar "$TRABAJO/estado.json"
paso 'Intentos de entrar en el registro'
comprobar_intentos_en_el_registro
paso 'Registros sin secretos'
comprobar_registros

paso 'Respaldar ahora'
compose run --rm respaldo una-vez
paquete=$(compose exec -T respaldo sh -c 'ls /externo/arrancar_*.tar.age | tail -n 1')
compose exec -T respaldo sh -c "head -n 1 $paquete | grep -q '^age-encryption.org'" || fallar 'la copia no va cifrada'
compose run --rm respaldo verificar "$(compose exec -T respaldo sh -c 'ls /respaldos | grep ^arrancar_ | tail -n 1')"
compose exec -T respaldo sh /respaldo.sh salud || fallar 'el respaldo no quedó al día'
node "$INFRA/pruebas/recorrido.mjs" respaldo al-dia
# Un destino que no está (disco sin montar) se avisa, no se da por copiado.
mv "$TRABAJO/externo/.destino-arrancar" "$TRABAJO/marca"
compose exec -T respaldo sh /respaldo.sh copiar && fallar 'copió a un destino sin marca'
node "$INFRA/pruebas/recorrido.mjs" respaldo con-aviso
mv "$TRABAJO/marca" "$TRABAJO/externo/.destino-arrancar"
paso 'Instalación vacía: sin base ni archivos'
compose down --volumes
compose up -d postgres
paso 'Restaurar desde la copia externa cifrada'
compose run --rm restaurar "$paquete" >"$TRABAJO/sin-llave" 2>&1 && fallar 'descifró sin la llave privada'
compose run --rm -v "$TRABAJO/llave.txt:/llave.txt:ro" restaurar "$paquete"
compose run --rm restaurar "$paquete" >"$TRABAJO/segunda" 2>&1 && fallar 'restauró encima de datos'
grep -q 'no está vacía' "$TRABAJO/segunda" || fallar 'no dijo por qué no restauró'
paso 'Abrir la aplicación restaurada: entrar y abrir el PDF'
compose up -d
esperar_la_app
node "$INFRA/pruebas/recorrido.mjs" comprobar "$TRABAJO/estado.json"
comprobar_credenciales
comprobar_registros
printf '\nINSTALACIÓN COMPROBADA\n'
