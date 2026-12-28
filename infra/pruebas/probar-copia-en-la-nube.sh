#!/usr/bin/env bash
# La copia en la nube de punta a punta contra un almacenamiento S3 local (versitygw, con usuarios, permisos, versiones y
# bloqueo de objetos): instala, sube lo cifrado con una credencial que solo agrega, corta la subida y la retoma, borra el
# «servidor» y lo recupera en uno nuevo siguiendo docs/INSTALACION.md. Usa proyectos de Compose, red, puertos y carpetas
# propios (`arrancar-nube-*`, puertos 8089 y 8444) y borra todo lo suyo al terminar.
#   bash infra/pruebas/probar-copia-en-la-nube.sh
# Necesita Docker, openssl, curl y Node 22. Las claves se generan en cada corrida y no quedan en el repositorio.
set -euo pipefail

INFRA="$(cd "$(dirname "$0")/.." && pwd)"
NOMBRE=arrancar-nube-$$
ETIQUETA=prueba-nube-$$
RED=$NOMBRE-salida
ALMACEN=$NOMBRE-s3
BUCKET=copias-de-prueba
TRABAJO="$(mktemp -d)"
export URL=https://localhost:8444
PROYECTO=$NOMBRE-viejo

azar() { openssl rand -hex 16; }
paso() { printf '\n== %s ==\n' "$1"; }
fallar() { echo "FALLA: $1" >&2; exit 1; }

RAIZ_ID=raiz$(openssl rand -hex 6) RAIZ_CLAVE=$(azar)
ESCRITOR_ID=escribe$(openssl rand -hex 6) ESCRITOR_CLAVE=$(azar)
LECTOR_ID=lee$(openssl rand -hex 6) LECTOR_CLAVE=$(azar)

limpiar() {
  for proyecto in "$NOMBRE-viejo" "$NOMBRE-nuevo"; do
    PROYECTO=$proyecto compose --profile herramientas down --volumes --remove-orphans >/dev/null 2>&1 || true
  done
  docker rm -fv "$ALMACEN" "$NOMBRE-subida" >/dev/null 2>&1 || true
  docker network rm "$RED" >/dev/null 2>&1 || true
  docker run --rm -v "$TRABAJO:/t" postgres:16-alpine sh -c 'rm -rf /t/*' >/dev/null 2>&1 || true
  docker image rm "arrancar:$ETIQUETA" "arrancar-respaldo:$ETIQUETA" >/dev/null 2>&1 || true
  rm -rf "$TRABAJO"
}
trap limpiar EXIT

compose() {
  docker compose -p "$PROYECTO" --env-file "$TRABAJO/env" -f "$INFRA/docker-compose.yml" -f "$TRABAJO/red.yml" "$@"
}
valor() { sed -n "s/^$1=//p" "$TRABAJO/env"; }
# La carpeta de la espera va aparte de infra/ y la red de salida es la del almacenamiento de prueba.
preparar_servidor() {
  mkdir -p "$TRABAJO/$1/externo" "$TRABAJO/$1/respaldos"
  cat >"$TRABAJO/red.yml" <<FIN
services:
  respaldo: { volumes: ['$TRABAJO/$1/externo:/externo'] }
  restaurar: { volumes: ['$TRABAJO/$1/externo:/externo:ro'] }
  nube: { volumes: ['$TRABAJO/$1/externo:/externo:ro'] }
  descargar: { volumes: ['$TRABAJO/$1/externo:/externo'] }
networks:
  salida: { name: $RED, external: true }
FIN
  cat >"$TRABAJO/env" <<FIN
DOMINIO=localhost
VERSION=$ETIQUETA
URL_PUBLICA=$URL
PUERTO_HTTP=8089
PUERTO_HTTPS=8444
POSTGRES_PASSWORD=$(azar)
ARRANCAR_DUENO_PASSWORD=$(azar)
ARRANCAR_APP_PASSWORD=$(azar)
SUPERACCESO_USUARIO=soporteprueba
SUPERACCESO_CONTRASENA=$SOPORTE_CONTRASENA
RESPALDO_CARPETA_LOCAL=$TRABAJO/$1/respaldos
RESPALDO_CLAVE_PUBLICA=$PUBLICA
RESPALDO_CLAVE_FIRMA=$FIRMA
RESPALDO_NUBE_URL=http://almacen:7070
RESPALDO_NUBE_PERMITIR_HTTP=si
RESPALDO_NUBE_BUCKET=$BUCKET
RESPALDO_NUBE_PREFIJO=finca
RESPALDO_NUBE_CLAVE_ID=$ESCRITOR_ID
RESPALDO_NUBE_CLAVE_SECRETA=$ESCRITOR_CLAVE
FIN
}
aws() {
  docker run --rm --network "$RED" -e AWS_ACCESS_KEY_ID="${COMO_ID:-$RAIZ_ID}" \
    -e AWS_SECRET_ACCESS_KEY="${COMO_CLAVE:-$RAIZ_CLAVE}" -e AWS_DEFAULT_REGION=us-east-1 \
    amazon/aws-cli --endpoint-url http://almacen:7070 "$@"
}
esperar_la_app() {
  for _ in $(seq 1 90); do
    curl -ksf "$URL/api/salud" >/dev/null && return 0
    sleep 2
  done
  compose logs --tail 40 migrar app >&2
  fallar 'la aplicación no respondió'
}
recorrido() { node "$INFRA/pruebas/recorrido.mjs" "$@"; }
en_la_espera() { find "$TRABAJO/$1/externo" -name '*.tar.age' | wc -l; }

paso 'Almacenamiento S3 local: bucket con versiones y bloqueo, una credencial que solo agrega y otra que solo lee'
docker network create "$RED" >/dev/null
# Con la subida frenada a 25 MiB/s, cortarla a la mitad no depende de la suerte.
docker run -d --name "$ALMACEN" --network "$RED" --network-alias almacen -e ROOT_ACCESS_KEY_ID="$RAIZ_ID" \
  -e ROOT_SECRET_ACCESS_KEY="$RAIZ_CLAVE" -e VGW_INGRESS_BANDWIDTH_LIMIT=25MiB --entrypoint sh \
  versity/versitygw:latest -c \
  'mkdir -p /s3/datos /s3/versiones /s3/iam && exec versitygw --port :7070 --iam-dir /s3/iam posix --versioning-dir /s3/versiones /s3/datos' >/dev/null
sleep 3
for usuario in "$ESCRITOR_ID $ESCRITOR_CLAVE" "$LECTOR_ID $LECTOR_CLAVE"; do
  read -r id clave <<<"$usuario"
  docker exec "$ALMACEN" versitygw admin --access "$RAIZ_ID" --secret "$RAIZ_CLAVE" --endpoint-url http://127.0.0.1:7070 \
    create-user --access "$id" --secret "$clave" --role user >/dev/null
done
aws s3api create-bucket --bucket "$BUCKET" --object-lock-enabled-for-bucket >/dev/null
aws s3api put-object-lock-configuration --bucket "$BUCKET" --object-lock-configuration \
  '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"GOVERNANCE","Days":1}}}'
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "{\"Version\":\"2012-10-17\",\"Statement\":[
 {\"Effect\":\"Allow\",\"Principal\":\"$ESCRITOR_ID\",\"Action\":\"s3:PutObject\",\"Resource\":\"arn:aws:s3:::$BUCKET/finca/*\"},
 {\"Effect\":\"Allow\",\"Principal\":\"$LECTOR_ID\",\"Action\":\"s3:GetObject\",\"Resource\":\"arn:aws:s3:::$BUCKET/*\"},
 {\"Effect\":\"Allow\",\"Principal\":\"$LECTOR_ID\",\"Action\":\"s3:ListBucket\",\"Resource\":\"arn:aws:s3:::$BUCKET\"}]}"

paso 'Instalar el primer servidor'
SOPORTE_USUARIO=soporteprueba SOPORTE_CONTRASENA=$(azar)
export SOPORTE_USUARIO SOPORTE_CONTRASENA
docker build -q -t "arrancar-respaldo:$ETIQUETA" "$INFRA/respaldo" >/dev/null
docker run --rm "arrancar-respaldo:$ETIQUETA" age-keygen 2>/dev/null >"$TRABAJO/llave.txt"
PUBLICA=$(sed -n 's/^# public key: //p' "$TRABAJO/llave.txt")
FIRMA=$(openssl rand -hex 32)
preparar_servidor viejo
compose up -d --build
compose run --rm sembrar
esperar_la_app
recorrido crear "$TRABAJO/estado.json"
compose stop nube

paso 'El servicio de la nube no alcanza la base ni recibe sus contraseñas'
compose run --rm --no-deps --entrypoint sh nube -c 'env | grep -q -e PASSWORD -e DATABASE -e PGPASS' &&
  fallar 'la nube recibe secretos de la base'
compose run --rm --no-deps --entrypoint node nube -e \
  "require('node:dns').lookup('postgres',(e)=>process.exit(e?0:1))" || fallar 'la nube ve la base'
compose run --rm --no-deps --entrypoint sh nube -c 'touch /externo/x 2>/dev/null' && fallar 'la nube puede escribir las copias'

paso 'La credencial del servidor agrega y nada más'
compose run --rm nube comprobar | tee "$TRABAJO/permisos"
for linea in 'agregar: sí' 'listar: no' 'leer: no' 'borrar: no'; do
  grep -qx "$linea" "$TRABAJO/permisos" || fallar "la credencial: se esperaba «$linea»"
done

paso 'Con una credencial mala no sube, y la aplicación avisa'
compose exec -T app node -e \
  "const f=require('node:fs');f.writeFileSync('/datos/archivos/grande.bin',require('node:crypto').randomBytes(150e6))"
compose run --rm respaldo una-vez
[ "$(en_la_espera viejo)" -ge 1 ] || fallar 'no quedó nada esperando subir'
compose run --rm -e RESPALDO_NUBE_CLAVE_SECRETA=equivocada nube una-vez && fallar 'subió con una clave mala'
recorrido respaldo con-aviso

paso 'La subida se corta a la mitad y se retoma'
compose run -d --name "$NOMBRE-subida" nube una-vez >/dev/null
for _ in $(seq 1 200); do
  partes=$(docker exec "$NOMBRE-subida" sh -c 'cat /nube/avances/arrancar_* 2>/dev/null' | grep -oE '[0-9a-f]{32}"' | wc -l || true)
  [ "$partes" -ge 3 ] && break
  sleep 0.2
done
[ "$partes" -ge 3 ] || fallar 'no se llegó a cortar la subida a la mitad'
docker kill "$NOMBRE-subida" >/dev/null
docker rm "$NOMBRE-subida" >/dev/null
compose run --rm nube una-vez | tee "$TRABAJO/subida"
grep -q 'Se retoma' "$TRABAJO/subida" || fallar 'empezó de cero'
recorrido respaldo al-dia

paso 'Lo ya subido se retira de la espera y no se vuelve a cifrar'
compose run --rm respaldo copiar
[ "$(en_la_espera viejo)" = 0 ] || fallar 'la espera sigue ocupando disco'
compose run --rm respaldo copiar
[ "$(en_la_espera viejo)" = 0 ] || fallar 'volvió a cifrar lo que ya está en la nube'
recorrido respaldo al-dia

paso 'Lo subido no se puede borrar con lo que hay en el servidor, ni su versión antes del plazo'
copia=$(aws s3api list-objects-v2 --bucket "$BUCKET" --prefix finca/diarios/ --query 'Contents[].Key' --output text |
  tr '\t' '\n' | grep '\.tar\.age$' | sort | tail -n 1)
[ -n "$copia" ] || fallar 'no hay copia diaria en el destino'
COMO_ID=$ESCRITOR_ID COMO_CLAVE=$ESCRITOR_CLAVE aws s3api delete-object --bucket "$BUCKET" --key "$copia" \
  >/dev/null 2>&1 && fallar 'la credencial del servidor borró'
version=$(aws s3api list-object-versions --bucket "$BUCKET" --prefix "$copia" \
  --query "Versions[?Key=='$copia'].VersionId | [0]" --output text)
aws s3api delete-object --bucket "$BUCKET" --key "$copia" --version-id "$version" >/dev/null 2>&1 &&
  fallar 'se borró una versión bloqueada'

paso 'El servicio corriendo solo: sube lo nuevo'
sleep 1
compose run --rm respaldo una-vez
compose start nube
for _ in $(seq 1 60); do
  compose logs nube 2>&1 | grep -q 'Copia subida y comprobada' && break
  sleep 2
done
compose logs nube 2>&1 | grep -q 'Copia subida y comprobada' || { compose logs nube; fallar 'el servicio no subió'; }
recorrido respaldo al-dia
compose logs --no-color 2>&1 | grep -qF -e "$ESCRITOR_CLAVE" -e "$FIRMA" && fallar 'un secreto quedó en los registros'

paso 'Se pierde el servidor entero'
compose down --volumes
docker run --rm -v "$TRABAJO:/t" postgres:16-alpine rm -rf /t/viejo

paso 'Servidor nuevo: bajar la copia con la credencial de lectura (docs/INSTALACION.md, «Recuperar desde la nube»)'
PROYECTO=$NOMBRE-nuevo
preparar_servidor nuevo
compose build -q app respaldo
export RESPALDO_NUBE_LECTURA_CLAVE_ID=$LECTOR_ID RESPALDO_NUBE_LECTURA_CLAVE_SECRETA=$LECTOR_CLAVE
compose run --rm descargar listar | tee "$TRABAJO/lista"
clave=$(grep -oE 'diarios/arrancar_[0-9_-]+\.tar\.age$' "$TRABAJO/lista" | sort | tail -n 1)
compose run --rm descargar bajar "$clave"
unset RESPALDO_NUBE_LECTURA_CLAVE_ID RESPALDO_NUBE_LECTURA_CLAVE_SECRETA
paquete=recuperado/$(basename "$clave")
compose up -d postgres
compose run --rm -v "$TRABAJO/llave.txt:/llave.txt:ro" restaurar "/externo/$paquete"
compose exec -T postgres psql -U postgres -d arrancar -c 'delete from core.sesiones'
compose up -d
esperar_la_app
recorrido comprobar "$TRABAJO/estado.json"
compose exec -T app sh -c 'test "$(stat -c %s /datos/archivos/grande.bin)" = 150000000' || fallar 'falta el archivo grande'
printf '\nCOPIA EN LA NUBE COMPROBADA\n'
