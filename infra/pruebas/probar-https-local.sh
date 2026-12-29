#!/usr/bin/env bash
# HTTPS en la red local (MODO_TLS) con Docker y sin internet: un servidor de certificados (Pebble), un `acme-dns` y un
# DNS de prueba en una red sin salida, y el Caddy del Compose y del Caddyfile de verdad. Comprueba que el modo público
# no cambió, que en modo `dns` se emite y se renueva el certificado sin puertos abiertos, que la clave no queda guardada
# y que sin red se sigue sirviendo. La emisión real, con Let's Encrypt, solo se prueba en el equipo del piloto.
#   bash infra/pruebas/probar-https-local.sh
# Todo se llama `arrancar-inst9tls` y se borra al terminar. No publica puertos. Las llaves se generan en cada corrida.
# Antes, con internet, una sola vez: bajar las imágenes de abajo y construir infra/caddy.
set -euo pipefail

INFRA=$(cd "$(dirname "$0")/.." && pwd)
P=arrancar-inst9tls
IMAGEN=$P-caddy:prueba
OFICIAL=caddy:2-alpine
PEBBLE=ghcr.io/letsencrypt/pebble:2.8.0
COREDNS=coredns/coredns:1.12.0
ACMEDNS=joohoi/acme-dns:v1.0
RED=10.213.90
DNS=$RED.2 ACME_DNS=$RED.3 CA=$RED.4 CADDY=$RED.5
NOMBRE=c014.prueba.test
PUBLICO=publico.prueba.test
T=$(mktemp -d "${TMPDIR:-/tmp}/$P-XXXXXX")

paso() { printf '\n== %s ==\n' "$1"; }
fallar() {
  echo "FALLA: $1" >&2
  docker logs --tail 30 "$P-caddy-1" >&2 2>/dev/null || true
  exit 1
}

if docker ps -a --format '{{.Names}}' | grep -q "^$P-"; then
  echo "Ya hay contenedores «$P»: otra corrida está en marcha o dejó restos." >&2
  exit 1
fi

compose() { docker compose -p "$P" --env-file "$T/env" -f "$INFRA/docker-compose.yml" -f "$T/prueba.yml" "$@"; }

limpiar() {
  compose down --volumes >/dev/null 2>&1 || true
  docker rm -f -v "$P-dns" "$P-acme-dns" "$P-ca" "$P-app" >/dev/null 2>&1 || true
  docker network rm "$P" >/dev/null 2>&1 || true
  docker image rm "$IMAGEN" >/dev/null 2>&1 || true
  rm -rf "${T:?}"
}
trap limpiar EXIT

# ---------------------------------------------------------------- configuración sin levantar nada

# adaptar <imagen> <Caddyfile> <MODO_TLS>: el JSON que Caddy entiende de ese archivo.
adaptar() {
  docker run --rm --network none --name "$P-adaptar" -e DOMINIO=$NOMBRE -e MODO_TLS="$3" \
    -e ACMEDNS_URL=https://acme-dns -e ACMEDNS_USUARIO=usuario-x -e ACMEDNS_CLAVE=clave-que-no-debe-verse \
    -e ACMEDNS_SUBDOMINIO=sub-x -v "$2:/etc/caddy/Caddyfile:ro" -v "$INFRA/caddy/tls:/etc/caddy/tls:ro" \
    "$1" caddy "${4:-adapt}" --config /etc/caddy/Caddyfile --adapter caddyfile 2>"$T/avisos"
}

paso 'Construir la imagen de Caddy con acmedns'
docker build -q --label arrancar.version=prueba -t "$IMAGEN" "$INFRA/caddy" >/dev/null

paso 'El modo público queda igual que sin la línea «import», con la imagen nueva y con la oficial'
sed '/^\timport tls/d' "$INFRA/Caddyfile" >"$T/sin-import"
for imagen in "$IMAGEN" "$OFICIAL"; do
  antes=$(adaptar "$imagen" "$T/sin-import" publico)
  for modo in publico ''; do
    # Sin la variable o con «publico», lo mismo.
    [ "$(adaptar "$imagen" "$INFRA/Caddyfile" "${modo:-publico}")" = "$antes" ] || fallar "cambió el modo público ($imagen)"
  done
done

paso 'El modo dns usa acmedns y no escribe la clave; un modo mal escrito no arranca'
dns=$(adaptar "$IMAGEN" "$INFRA/Caddyfile" dns)
grep -q '"name":"acmedns"' <<<"$dns" || fallar 'no usa acmedns'
grep -qF '{env.ACMEDNS_CLAVE}' <<<"$dns" || fallar 'la clave no va como marcador'
if grep -q clave-que-no-debe-verse <<<"$dns"; then fallar 'la clave quedó en la configuración'; fi
adaptar "$IMAGEN" "$INFRA/Caddyfile" dns validate >/dev/null || fallar 'la configuración dns no es válida'
if adaptar "$IMAGEN" "$INFRA/Caddyfile" otro >/dev/null; then fallar 'aceptó un modo que no existe'; fi
if adaptar "$OFICIAL" "$INFRA/Caddyfile" dns validate >/dev/null; then fallar 'la imagen oficial no trae acmedns'; fi

# ---------------------------------------------------------------- servidores de prueba

certificados_de_prueba() {
  mkdir "$T/certs"
  openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 2 -subj '/CN=CA de prueba' \
    -keyout "$T/certs/ca.key" -out "$T/certs/ca.pem" 2>/dev/null
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -subj '/CN=servidores de prueba' \
    -keyout "$T/certs/hoja.key" -out "$T/certs/hoja.csr" 2>/dev/null
  printf 'subjectAltName=DNS:pebble,DNS:acme-dns,IP:%s,IP:%s\n' "$CA" "$ACME_DNS" >"$T/certs/ext"
  openssl x509 -req -days 2 -in "$T/certs/hoja.csr" -CA "$T/certs/ca.pem" -CAkey "$T/certs/ca.key" -CAcreateserial \
    -extfile "$T/certs/ext" -out "$T/certs/hoja.pem" 2>/dev/null
  chmod 755 "$T" "$T/certs" && chmod 644 "$T/certs"/*
}

servidor() {
  local nombre=$1 ip=$2
  shift 2
  docker run -d --pull never --name "$P-$nombre" --network "$P" --ip "$ip" --network-alias "$nombre" "$@" >/dev/null
}

levantar_acme_dns() {
  cat >"$T/acme-dns.cfg" <<FIN
[general]
listen = "0.0.0.0:53"
protocol = "both4"
domain = "auth.prueba.test"
nsname = "auth.prueba.test"
nsadmin = "admin.prueba.test"
records = ["auth.prueba.test. A $ACME_DNS", "auth.prueba.test. NS auth.prueba.test."]
[database]
engine = "sqlite3"
connection = "/var/lib/acme-dns/acme-dns.db"
[api]
ip = "0.0.0.0"
port = "443"
disable_registration = false
tls = "cert"
tls_cert_privkey = "/certs/hoja.key"
tls_cert_fullchain = "/certs/hoja.pem"
corsorigins = ["*"]
use_header = false
[logconfig]
loglevel = "warning"
logtype = "stdout"
logformat = "text"
FIN
  chmod 644 "$T/acme-dns.cfg"
  servidor acme-dns "$ACME_DNS" -v "$T/acme-dns.cfg:/etc/acme-dns/config.cfg:ro" -v "$T/certs:/certs:ro" "$ACMEDNS"
}

# Una cuenta de acme-dns como la de un cliente: deja USUARIO, CLAVE, SUBDOMINIO y DESTINO.
dar_de_alta() {
  local alta=''
  for _ in $(seq 1 30); do
    alta=$(curl -sf --cacert "$T/certs/ca.pem" -X POST "https://$ACME_DNS/register") && break
    sleep 1
  done
  [ -n "$alta" ] || fallar 'no se pudo dar de alta en acme-dns'
  dato() { sed -n "s/.*\"$1\":\"\([^\"]*\)\".*/\1/p" <<<"$alta"; }
  USUARIO=$(dato username) CLAVE=$(dato password) SUBDOMINIO=$(dato subdomain) DESTINO=$(dato fulldomain)
}

# El DNS del dominio: la A de cada nombre y el CNAME del reto hacia la cuenta del cliente.
levantar_dns() {
  cat >"$T/prueba.zona" <<FIN
\$ORIGIN prueba.test.
@ 60 IN SOA ns.prueba.test. admin.prueba.test. 1 60 60 600 60
@ 60 IN NS ns.prueba.test.
ns 60 IN A $DNS
c014 60 IN A $CADDY
publico 60 IN A $CADDY
_acme-challenge.c014 60 IN CNAME $DESTINO.
FIN
  cat >"$T/Corefile" <<FIN
auth.prueba.test:53 {
  forward . $ACME_DNS
}
prueba.test:53 {
  file /prueba.zona
}
FIN
  chmod 644 "$T/prueba.zona" "$T/Corefile"
  servidor dns "$DNS" -v "$T/Corefile:/Corefile:ro" -v "$T/prueba.zona:/prueba.zona:ro" "$COREDNS" -conf /Corefile
}

# $1: segundos que dura cada certificado que emite.
levantar_ca() {
  docker rm -f "$P-ca" >/dev/null 2>&1 || true
  cat >"$T/pebble.json" <<FIN
{"pebble":{"listenAddress":"0.0.0.0:14000","managementListenAddress":"0.0.0.0:15000","certificate":"/certs/hoja.pem",
"privateKey":"/certs/hoja.key","httpPort":80,"tlsPort":443,
"profiles":{"default":{"description":"prueba","validityPeriod":$1}}}}
FIN
  chmod 644 "$T/pebble.json"
  servidor ca "$CA" --network-alias pebble -e PEBBLE_VA_NOSLEEP=1 -e PEBBLE_AUTHZREUSE=0 -e PEBBLE_WFE_NONCEREJECT=0 \
    -v "$T/pebble.json:/pebble.json:ro" -v "$T/certs:/certs:ro" "$PEBBLE" -config /pebble.json -dnsserver "$DNS:53"
  for _ in $(seq 1 30); do
    curl -sf --cacert "$T/certs/ca.pem" "https://$CA:15000/roots/0" -o "$T/raiz.pem" && return 0
    sleep 1
  done
  fallar 'el servidor de certificados no respondió'
}

# Lo único que cambia respecto de producción: a quién se le piden los certificados y en qué red corre.
preparar_compose() {
  printf '{\n\tacme_ca https://pebble:14000/dir\n\tacme_ca_root /certs/ca.pem\n}\n' >"$T/Caddyfile"
  cat "$INFRA/Caddyfile" >>"$T/Caddyfile"
  chmod 644 "$T/Caddyfile"
  cat >"$T/prueba.yml" <<FIN
services:
  caddy:
    image: $IMAGEN
    pull_policy: never
    ports: !reset []
    networks: !override
      red: { ipv4_address: $CADDY }
    environment:
      SSL_CERT_FILE: /certs/ca.pem
    volumes:
      - $T/Caddyfile:/etc/caddy/Caddyfile:ro
      - $T/certs:/certs:ro
networks:
  red: { external: true, name: $P }
FIN
}

# $1: MODO_TLS; $2: dominio. Con «publico» no se le pasa nada más: como un .env de antes.
escribir_env() {
  {
    printf 'DOMINIO=%s\nPOSTGRES_PASSWORD=x\nARRANCAR_DUENO_PASSWORD=x\nARRANCAR_APP_PASSWORD=x\n' "$2"
    [ "$1" = publico ] || printf 'MODO_TLS=dns\nACMEDNS_URL=https://acme-dns\nACMEDNS_USUARIO=%s\nACMEDNS_CLAVE=%s\nACMEDNS_SUBDOMINIO=%s\nDNS_PUBLICOS=%s\n' \
      "$USUARIO" "$CLAVE" "$SUBDOMINIO" "$DNS"
  } >"$T/env"
}

caddy_arriba() { compose up -d --no-deps --force-recreate caddy >/dev/null 2>&1 || fallar 'Caddy no arrancó'; }

# Número de serie del certificado que Caddy presenta para $1.
serie() {
  openssl s_client -connect "$CADDY:443" -servername "$1" </dev/null 2>/dev/null |
    openssl x509 -noout -serial 2>/dev/null || true
}

# La aplicación responde por HTTPS con un certificado válido para $1.
responde() {
  curl -sf --max-time 5 --cacert "$T/raiz.pem" --resolve "$1:443:$CADDY" "https://$1/" 2>/dev/null | grep -qx 'aplicacion'
}

esperar() {
  local segundos=$1
  shift
  for _ in $(seq 1 "$segundos"); do
    "$@" && return 0
    sleep 1
  done
  return 1
}

serie_distinta() {
  local actual
  actual=$(serie "$NOMBRE")
  [ -n "$actual" ] && [ "$actual" != "$1" ]
}

# ---------------------------------------------------------------- pruebas

paso 'Red sin salida, servidor de certificados, acme-dns y DNS de prueba'
docker network create --internal --subnet "$RED.0/24" "$P" >/dev/null
certificados_de_prueba
levantar_acme_dns
dar_de_alta
levantar_dns
preparar_compose
servidor app "$RED.6" "$OFICIAL" caddy respond --listen :3100 aplicacion

paso 'Modo dns: emite validando por DNS y renueva solo'
levantar_ca 90
escribir_env dns "$NOMBRE"
caddy_arriba
esperar 90 responde "$NOMBRE" || fallar 'no emitió el certificado'
primera=$(serie "$NOMBRE")
docker logs "$P-caddy-1" 2>&1 | grep -q '"challenge_type":"dns-01"' || fallar 'no validó por DNS'
# Con menos de un tercio de vida, al arrancar lo renueva sin esperar a la revisión periódica.
sleep 65
compose restart caddy >/dev/null 2>&1
esperar 90 serie_distinta "$primera" || fallar 'no renovó'
echo 'Emitido y renovado.'
compose down --volumes >/dev/null 2>&1

paso 'La clave no queda en la configuración, en los volúmenes ni en los registros'
levantar_ca 86400
caddy_arriba
esperar 90 responde "$NOMBRE" || fallar 'no emitió el certificado'
docker exec "$P-caddy-1" wget -qO- http://127.0.0.1:2019/config/ >"$T/en-marcha"
grep -qF '{env.ACMEDNS_CLAVE}' "$T/en-marcha" || fallar 'no se leyó la configuración en marcha'
if grep -qF "$CLAVE" "$T/en-marcha"; then fallar 'la clave está en la configuración en marcha'; fi
if docker exec "$P-caddy-1" grep -rqF "$CLAVE" /config /data; then fallar 'la clave está en un volumen'; fi
docker logs "$P-caddy-1" >"$T/registros" 2>&1
if grep -qF "$CLAVE" "$T/registros"; then fallar 'la clave está en los registros'; fi

paso 'Sin certificados, sin acme-dns y sin DNS: al reiniciar sirve el mismo certificado'
guardada=$(serie "$NOMBRE")
docker stop "$P-ca" "$P-acme-dns" "$P-dns" >/dev/null
compose restart caddy >/dev/null 2>&1
esperar 30 responde "$NOMBRE" || fallar 'sin red no sirve'
[ "$(serie "$NOMBRE")" = "$guardada" ] || fallar 'cambió el certificado'

paso 'Lo mismo con el Caddyfile sin ningún cambio, como si el certificado fuera de Let’s Encrypt'
docker exec "$P-caddy-1" sh -c 'cd /data/caddy/certificates && cp -r pebble-14000-dir acme-v02.api.letsencrypt.org-directory && rm -r pebble-14000-dir'
cp "$INFRA/Caddyfile" "$T/Caddyfile"
caddy_arriba
esperar 30 responde "$NOMBRE" || fallar 'sin red no sirve con el Caddyfile de producción'
[ "$(serie "$NOMBRE")" = "$guardada" ] || fallar 'cambió el certificado'

paso 'Modo público (sin MODO_TLS en .env): emite como antes, comprobando por los puertos 80 y 443'
compose down --volumes >/dev/null 2>&1
docker start "$P-acme-dns" "$P-dns" >/dev/null
preparar_compose
levantar_ca 86400
escribir_env publico "$PUBLICO"
caddy_arriba
esperar 90 responde "$PUBLICO" || fallar 'el modo público no emitió'
docker logs "$P-caddy-1" 2>&1 | grep -qE '"challenge_type":"(http-01|tls-alpn-01)"' || fallar 'no validó por HTTP ni TLS'

printf '\nHTTPS LOCAL COMPROBADO\n'
