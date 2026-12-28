# Instalar, cuidar y recuperar Arrancar

Guía para un servidor con Linux (probada con Ubuntu 22.04), Docker y el plugin Compose. Todas las órdenes se corren en
`infra/`. Antes de confiar en un servidor o después de cambiar algo de `infra/` o del `Dockerfile`, corra la comprobación
de punta a punta en un equipo de desarrollo: `bash infra/pruebas/probar-instalacion.sh` (instala, entra, sube un PDF,
respalda cifrado, restaura en vacío y borra todo lo que creó). Las fallas del respaldo y de la restauración, provocadas
una por una: `bash infra/pruebas/probar-fallas-del-respaldo.sh`.

Los bloques de órdenes se pueden copiar enteros después de poner los valores de sus primeras líneas. Van encadenados con
`&&`: si un paso falla, los siguientes no corren.

## Qué se levanta

| Servicio | Para qué | Con qué rol de la base |
|---|---|---|
| `postgres` | La base de datos | `postgres` (superusuario, solo emergencias) |
| `migrar` | Aplica las migraciones y termina | `arrancar_dueno` (dueño, sin superusuario) |
| `app` | La aplicación; arranca solo si `migrar` terminó bien | `arrancar_app` |
| `caddy` | HTTPS con certificado automático | |
| `respaldo` | Respaldo diario y copia externa cifrada | `arrancar_dueno` |
| `sembrar`, `restaurar` | A mano, de un solo uso | `arrancar_dueno` |

La base está en una red interna, sin salida a internet y fuera del alcance de `caddy`.

La aplicación no recibe la contraseña del dueño ni la de soporte, y en producción no arranca si las recibe o si se
conecta como dueño de la base.

## Preparar el servidor

1. Un nombre de dominio que apunte a la IP del servidor. Sin él no hay certificado.
2. Actualizaciones de seguridad automáticas (`sudo apt install unattended-upgrades`).
3. SSH solo con llave: `PasswordAuthentication no` y `PermitRootLogin no`, y reinicie `ssh` sin cerrar la sesión abierta
   hasta comprobar que puede entrar en otra.
4. Cortafuegos con solo 22, 80 y 443 (`sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable`). Docker
   publica sus puertos saltándose `ufw`: este Compose solo publica el 80 y el 443; no agregue otros.
5. Quien esté en el grupo `docker` manda en todo el servidor: que sea solo usted.
6. La hora del servidor sincronizada (`timedatectl` debe decir `synchronized: yes`).

## Instalar

```bash
git clone <repositorio> arrancar && cd arrancar/infra
cp .env.ejemplo .env && chmod 600 .env
openssl rand -hex 24      # una vez por cada contraseña
nano .env                 # DOMINIO, las tres contraseñas, SUPERACCESO_CONTRASENA, CLAVE_SECRETOS y RESPALDO_CLAVE_FIRMA
docker compose up -d --build
docker compose ps         # postgres, app y respaldo «healthy»; migrar «Exited (0)»
```

`CLAVE_SECRETOS` (`openssl rand -base64 32`) cifra la contraseña del servidor de correo. Guarde una copia de **todo el
`.env`** en un gestor de contraseñas: no va en los respaldos.

Si `app` no arranca: `docker compose logs migrar app`.

### Usuario de soporte

Con `SUPERACCESO_USUARIO` (solo letras, de 3 a 30) y `SUPERACCESO_CONTRASENA` (12 caracteres o más, al azar) en `.env`.
Elija un nombre que no sea `supergod` ni otro que se adivine: ese usuario entra a todas las empresas y quien ataca empieza
por los nombres conocidos.

```bash
docker compose run --rm sembrar
```

Después:

1. **Borre el valor de `SUPERACCESO_CONTRASENA`** en `.env`.
2. Entre en `https://su-dominio` y cambie la contraseña con el botón «Mi contraseña». Guárdela en su gestor.
3. No comparta ese usuario ni lo use para el trabajo diario: entra a todas las empresas, y cada entrada queda en la
   bitácora. Revísela de vez en cuando.

**Si pierde la contraseña**, cree otro usuario de soporte con un nombre distinto (solo letras) y desactive el anterior.
La contraseña se escribe en `.env`, nunca en la orden: quedaría en el historial y a la vista en la lista de procesos.

```bash
nano .env                 # un SUPERACCESO_USUARIO nuevo y su SUPERACCESO_CONTRASENA
```

```bash
anterior=nombreanterior   # el usuario de soporte que se desactiva
docker compose run --rm sembrar &&
sed -i 's/^SUPERACCESO_CONTRASENA=.*/SUPERACCESO_CONTRASENA=/' .env &&
docker compose exec postgres psql -U postgres -d arrancar \
  -c "update core.usuarios set activo = false where usuario = '$anterior'"
```

Entre con el usuario nuevo y **cambie la contraseña** con «Mi contraseña». El usuario desactivado ya no entra, tampoco con
una sesión que tuviera abierta.

### Intentos de entrar

Además del tope de 10 intentos por minuto por dirección, cada nombre de usuario admite cinco fallos seguidos y después
pide esperar 1, 2, 4, 8, 16 y hasta 30 segundos entre intentos; no es un bloqueo. La dirección desde la que ese usuario ya
entró lleva su propia cuenta: los fallos de extraños no la frenan. Los contadores viven en la memoria de `app` y se borran
al reiniciarla.

Cada intento rechazado queda en el registro, con la dirección y el usuario (solo si existe; nunca la contraseña). Revíselo
de vez en cuando, y siempre **antes de actualizar**: al recrear el contenedor el registro anterior se pierde.

```bash
docker compose logs app | grep '"evento":"inicio_de_sesion'
```

### Cambiar las contraseñas de la base

Cambiarlas solo en `.env` no sirve: los roles se crean una única vez, cuando la base nace. Primero en la base, después en
`.env`. Genere cada una con `openssl rand -hex 24`.

```bash
docker compose stop app &&
docker compose exec postgres psql -U postgres -d arrancar
```

Dentro de `psql` (pide cada contraseña dos veces y no queda en ningún historial):

```
\password arrancar_app
\password arrancar_dueno
\password postgres
\q
```

```bash
nano .env                 # las mismas en ARRANCAR_APP_PASSWORD, ARRANCAR_DUENO_PASSWORD y POSTGRES_PASSWORD
```

```bash
docker compose up -d && docker compose ps
```

### Configuración propia del servidor (opcional)

Copie `config/instalacion.ejemplo.json` a `config/instalacion.json`, edítelo y ponga en `.env`
`RUTA_CONFIG_INSTALACION=/config/instalacion.json`; luego `docker compose up -d`.

- La ruta es la de dentro del contenedor (`/config/...`), no la del servidor.
- El archivo debe poder leerlo cualquiera (`chmod 644`): la aplicación no corre como root. No ponga secretos en él.
- Si no existe, no es JSON o nombra una variable que no existe o que no admite este nivel, la aplicación **no arranca** y
  el registro dice cuál (`docker compose logs app`).
- Vale para todas las cuentas del servidor que no hayan fijado otra cosa.

## Avisos del servidor

Al entrar, soporte ve, junto al aviso de respaldos, lo que anda mal en el servidor y qué hacer; en el inicio ve además
la versión instalada (`VERSION` de `.env`; con `actual` no se muestra). En una empresa, quien tenga el permiso «Ver si
los respaldos del servidor están al día y si el servidor necesita atención» solo ve que soporte tiene que revisarlo, con
el contacto de `core.ayuda.contacto_de_soporte` (llénelo al instalar), sin cifras, fechas ni versión, porque el servidor
puede ser compartido. El aviso de la hora sí le sale completo. La tabla dice cuándo sale cada aviso:

| Aviso | Cuándo sale | Variable en `config/instalacion.json` (valor de fábrica) |
|---|---|---|
| Disco | Desde 80 % ocupado; urgente desde 90 % | `core.servidor.disco_aviso_porcentaje` (80), `core.servidor.disco_urgente_porcentaje` (90) |
| Certificado | Faltan 14 días o menos para que venza, o ya venció | `core.servidor.certificado_dias_de_aviso` (14) |
| Hora | La del servidor y la del aparato difieren más de 5 minutos | `core.servidor.reloj_minutos_de_tolerancia` (5) |

- El disco que se mide es el de los volúmenes de Docker (base y archivos). Si los respaldos van en otro disco, ese no se
  mide: si se llena, lo dice el aviso de respaldos.
- El certificado se lee del que presenta Caddy (`CERTIFICADO_VIGILADO_EN`, ya en `docker-compose.yml`). Si no se puede
  leer, solo lo ve soporte.
- La hora se compara con la del aparato de quien entra, así funciona sin internet. Si solo ese aparato está mal, basta
  ponerle la hora automática.
- Solo se vigila en producción. Como el aviso de respaldos, solo se ve al entrar a la aplicación.

## Respaldos

`respaldo` hace cada día un paquete `respaldos/arrancar_<fecha>.tar` con la base (y cuántas filas tiene cada tabla), los
archivos subidos (con su huella) y `config/`. Se conservan `DIAS_RETENCION` días (14) y, en `respaldos/mensuales`, el
primero de cada mes que ya tenga cuentas, durante `MESES_RETENCION_MENSUAL` meses (60). Aunque estén vencidos, nunca se
borran los 14 más nuevos (ni los 60 mensuales más nuevos): si el respaldo lleva semanas fallando, los últimos buenos se
quedan. Son de `root` y sin cifrar: para verlos use `sudo`.

```bash
docker compose run --rm respaldo una-vez   # respaldar ahora
docker compose run --rm respaldo verificar arrancar_<fecha>.tar   # que un paquete se lee entero
docker compose ps respaldo                 # «unhealthy»: hace más de 26 horas que no sale bien
docker compose logs --tail 50 respaldo     # busque «ERROR»
```

### Aviso en la aplicación

`respaldo` deja cómo va en `/estado/respaldo.json` (un volumen que la aplicación solo lee): la fecha de la última copia
buena en el servidor y fuera, y la etapa del último fallo. Sin secretos ni rutas. Con eso, al entrar:

| Quién | Qué ve |
|---|---|
| Soporte | Solo si algo anda mal: qué copia, si falló (y en qué etapa), si nunca se hizo, si tiene más de 26 horas o si no hay copia externa, y la fecha de la última buena |
| Quien tenga el permiso «Ver si los respaldos del servidor están al día» (los roles con acceso total lo tienen) | En el inicio, «Los respaldos están al día»; si fallan, faltan o están viejos, «Avise a soporte». Si lo único que falta es configurar la copia externa, no ve ni aviso ni «están al día» |

- Sin copia externa configurada **no está al día**: el aviso lo ve soporte, que es quien puede configurarla (abajo).
- Una copia con fecha futura (reloj del servidor adelantado) también avisa, y el servicio vuelve a respaldar.
- La variable es `RUTA_ESTADO_DEL_RESPALDO` y ya viene en `docker-compose.yml`. Vacía (desarrollo y demo) no se vigila
  nada. Si el archivo falta o no se entiende, la aplicación funciona igual y avisa.
- Después de instalar o actualizar, entre como soporte y compruebe que el aviso dice lo que espera.
- **El aviso solo se ve al entrar a la aplicación.** Si el servidor está caído o nadie entra, no llega: una vez a la
  semana mire también `docker compose ps respaldo`.

**Para sumar avisos por correo o a un servicio externo (no está hecho):** una tarea diaria en la aplicación que use el
mismo caso de uso de la consulta de soporte y, si no está al día, encole un correo a soporte con la bandeja de
`core/correo` (necesita el servidor SMTP de Soporte → Correo). Eso no avisa si el servidor entero cae; para eso, que
`respaldo.sh` llame a un vigilante externo al terminar bien (avisa cuando deja de recibir la llamada), lo que pide dar
salida a internet a `respaldo`, hoy en una red sin ella.

### Copia externa

Un respaldo que solo está en el servidor no sirve si el servidor se pierde.

1. **Las llaves de cifrado, en su computadora y no en el servidor:**

   ```bash
   (umask 077 && docker run --rm postgres:16-alpine sh -c 'apk add -q age && age-keygen' > llave-arrancar.txt)
   ```

   Se genera con la misma base que usa el servidor, para que las versiones de `age` se entiendan. El archivo tiene la llave privada; su línea `public key: age1...` es la pública. Guarde la privada en dos lugares
   seguros (gestor de contraseñas y una memoria guardada aparte) y después **bórrela de la computadora**
   (`rm llave-arrancar.txt`). **Nunca junto a las copias ni en el servidor.** Si se pierde, las copias externas no se
   pueden abrir.
2. **La llave de firma:** `openssl rand -hex 32`, en `RESPALDO_CLAVE_FIRMA` del `.env` (y por eso en la copia del `.env`
   de su gestor). Cada copia lleva al lado un archivo `.firma`; al restaurar se comprueba antes de abrirla. Cifrar no
   dice quién hizo la copia: sin firma, quien pueda escribir en el destino podría dejar una falsa.
3. **El destino:** una carpeta que esté fuera del servidor (un disco externo, una carpeta de red de otro equipo o una
   carpeta que otro programa suba a la nube). Móntela en el servidor y cree dentro un archivo vacío `.destino-arrancar`:
   así, si el disco no está montado, el respaldo falla en vez de dejar la «copia externa» en el propio servidor. Elija
   uno que guarde versiones o no deje borrar, o tenga además una segunda copia desconectada (ver «Límites conocidos»).
4. En `.env`: `RESPALDO_CARPETA_EXTERNA=/mnt/copias/arrancar` y `RESPALDO_CLAVE_PUBLICA=age1...`; luego
   `docker compose up -d`.
5. Compruebe: `docker compose run --rm respaldo copiar` y revise que aparezcan archivos `.tar.age` y `.firma` en el
   destino.

Cada paquete sale cifrado y firmado. Lo que no se pudo copiar (destino caído) se copia en la siguiente hora; el respaldo
del servidor se hace igual. En el destino se aplican los mismos plazos de conservación.

**Si el disco se montó después de arrancar** y el registro dice que el destino no está disponible, el contenedor sigue
viendo la carpeta vacía: `docker compose restart respaldo`.

## Actualizar

La aplicación se detiene antes del respaldo: así no se anota nada que después se pueda perder. Anote primero la versión de
hoy (`git log --oneline -1` y `grep VERSION .env`).

`git pull` solo trae la aplicación. Los parches de Caddy, PostgreSQL, Node y qpdf llegan con `pull` y con
`build --pull --no-cache`; sin ellos `up` reutiliza lo que ya está descargado, y `unattended-upgrades` no entra en los
contenedores.

```bash
nueva=2027-01-15          # una etiqueta que no haya usado; no borre la imagen anterior
docker compose stop app &&
docker compose run --rm respaldo una-vez &&
git checkout main && git pull &&
sed -i "s/^VERSION=.*/VERSION=$nueva/" .env &&
docker compose pull postgres caddy &&
docker compose build --pull --no-cache &&
docker compose up -d &&
docker compose up -d --no-deps --force-recreate caddy
```

```bash
docker compose ps && docker compose logs --tail 20 migrar app caddy
```

La última orden del bloque recrea `caddy`: sin eso seguiría con el `Caddyfile` anterior, porque `up` no nota que el
archivo cambió.

Anote el nombre del paquete que dijo «Respaldo completado». Entre a la aplicación y abra un documento subido antes.

Si se detuvo **antes de `up`** (el respaldo, `git pull` o la descarga fallaron), nada cambió: `docker compose start app`. Si falló al
**construir** la imagen, vuelva como en el primer caso de «Volver atrás». Si falló `migrar`, la base puede haber quedado a
medias: siga el segundo caso.

## Cada mes

Aunque no haya versión nueva de la aplicación: Caddy atiende a internet y qpdf abre los PDF que suben los usuarios. La
aplicación solo se detiene mientras se respalda y se levanta; las imágenes se preparan antes.

```bash
nueva=2027-02-15          # una etiqueta que no haya usado
anterior=$(sed -n 's/^VERSION=//p' .env) &&
sed -i "s/^VERSION=.*/VERSION=$nueva/" .env &&
docker compose pull postgres caddy &&
docker compose build --pull --no-cache &&
docker compose stop app &&
docker compose run --rm respaldo una-vez &&
docker compose up -d &&
echo "Para volver atrás: VERSION=$anterior"
```

```bash
docker compose ps && docker compose logs --tail 20 migrar app
```

Si algo falla antes de `up`, ponga en `VERSION` la de antes y `docker compose start app`. Si la aplicación nueva no
funciona, vuelva como en el primer caso de «Volver atrás» (sin el `git checkout`): la imagen anterior sigue en el
servidor. Cuando todo ande, libere disco: `docker builder prune -f` y `docker image rm` de las etiquetas `arrancar` y
`arrancar-respaldo` más viejas que la anterior.

## Volver atrás

**Si la actualización no aplicó ninguna migración** (`git diff --name-only <versión anterior> main | grep /migraciones/`
no muestra nada):

```bash
anterior=abc1234          # la versión de antes (git log --oneline)
version=2026-12-24        # su VERSION
git checkout "$anterior" &&
sed -i "s/^VERSION=.*/VERSION=$version/" .env &&
docker compose up -d --no-build &&
docker compose up -d --no-deps --force-recreate caddy
```

**Si aplicó migraciones**, la versión vieja no entiende la base nueva: hay que volver también los datos al respaldo previo.
Se pierde lo registrado después de ese respaldo. El bloque detiene la aplicación, guarda un respaldo de rescate y
comprueba que el paquete previo se lee entero **antes** de borrar nada.

```bash
previo=arrancar_AAAA-MM-DD_HHMMSS.tar   # el respaldo de antes de actualizar
anterior=abc1234                        # la versión de antes (git log --oneline)
version=2026-12-24                      # su VERSION
docker compose stop app &&
docker compose run --rm respaldo una-vez &&
docker compose run --rm respaldo verificar "$previo" &&
docker compose down &&
docker volume rm "${COMPOSE_PROJECT_NAME:-arrancar}_datos-postgres" "${COMPOSE_PROJECT_NAME:-arrancar}_archivos" &&
git checkout "$anterior" &&
sed -i "s/^VERSION=.*/VERSION=$version/" .env &&
docker compose up -d postgres &&
docker compose run --rm restaurar "$previo" &&
docker compose exec -T postgres psql -U postgres -d arrancar -c "delete from core.sesiones" &&
docker compose up -d --no-build
```

Si se detuvo antes de `docker volume rm`, no se borró nada: `docker compose start app` (o `docker compose up -d` si ya
había hecho `down`).

Si llegó a restaurar, revise además los usuarios de soporte («Después de restaurar»).

## Restaurar

Solo en una instalación **vacía** (servidor nuevo, o volúmenes borrados como arriba). En un servidor nuevo: siga
«Instalar» hasta llenar `.env` **con la copia que guardó** (`CLAVE_SECRETOS`, `RESPALDO_CLAVE_FIRMA`, las llaves y
destinos; las contraseñas de la base pueden ser nuevas) y, **sin** `up -d` completo ni sembrar:

**Desde un paquete del servidor** (póngalo en `respaldos/`):

```bash
paquete=arrancar_AAAA-MM-DD_HHMMSS.tar
docker compose up -d postgres &&
docker compose run --rm restaurar "$paquete" &&
docker compose exec -T postgres psql -U postgres -d arrancar -c "delete from core.sesiones" &&
docker compose up -d --build
```

**Desde la copia externa** (monte el destino en `RESPALDO_CARPETA_EXTERNA` y **copie** la llave privada a una carpeta
temporal del servidor; `llave` apunta a esa copia, porque el bloque la borra apenas termina de restaurar, **también si
falla**: nunca a su memoria USB; para repetir, cópiela otra vez):

```bash
paquete=arrancar_AAAA-MM-DD_HHMMSS.tar.age    # o mensuales/arrancar_....tar.age
llave=/root/temporal/llave-arrancar.txt    # la copia, no el original
restaurado=no
if [ ! -f "$llave" ]; then
  echo "Copie primero la llave en $llave (si allí hay una carpeta con ese nombre, bórrela)."
elif docker compose up -d postgres &&
  docker compose run --rm -v "$llave:/llave.txt:ro" restaurar "/externo/$paquete"; then
  restaurado=si
fi
rm -f "$llave"
[ "$restaurado" = si ] &&
docker compose exec -T postgres psql -U postgres -d arrancar -c "delete from core.sesiones" &&
docker compose up -d --build
```

Si cortó el bloque antes de que terminara (Ctrl+C o se cayó la conexión), borre la llave a mano: `rm -f "$llave"`.

`restaurar` comprueba la firma, carga la base en una sola transacción, compara los conteos de cada tabla, comprueba la
huella de cada archivo y devuelve `config/*.json` si falta. Los usuarios y sus contraseñas vuelven con la base: no hay que
sembrar. Al terminar, entre y abra un documento.

- Si falla la carga de la base, queda vacía: corrija y repita.
- Si la base cargó pero algo no cuadra (conteos o archivos), dice qué y **queda incompleta**: para repetir hay que vaciar
  con `docker compose down`, `docker volume rm arrancar_datos-postgres arrancar_archivos` y volver a empezar. Si solo
  falló un archivo y prefiere trabajar así, anote cuál, borre las sesiones (la orden `delete from core.sesiones` de los
  bloques de arriba) y abra con `docker compose up -d --build`.
- Si la copia es anterior a la llave de firma, o esa llave se perdió, deje `RESPALDO_CLAVE_FIRMA` vacía **solo** si está
  seguro de dónde salió la copia.

### Después de restaurar

La copia trae las sesiones y los usuarios como estaban el día que se hizo. Los bloques de arriba borran las sesiones
(`core.sesiones`), para que nadie siga dentro con una vieja. Revise además los usuarios de soporte, que entran a todas
las empresas. Si alguno se dio de baja por estar comprometido, hágalo **antes** del último `docker compose up -d`, con la
aplicación todavía cerrada (la base ya está levantada):

```bash
docker compose exec postgres psql -U postgres -d arrancar \
  -c "select usuario, activo, ultimo_acceso_en from core.usuarios where es_superacceso"
```

Desactive el que no deba estar (uno que dio de baja después de esa copia vuelve activo) y cambie la contraseña del que
se quede: vuelve la de aquel día.

```bash
anterior=nombreanterior   # el usuario de soporte que se desactiva
docker compose exec postgres psql -U postgres -d arrancar \
  -c "update core.usuarios set activo = false where usuario = '$anterior'"
```

Debe responder `UPDATE 1`. Si dice `UPDATE 0`, el nombre está mal escrito y ese usuario sigue activo.

Pida también a quien administra cada empresa que revise sus usuarios: los que dio de baja y las contraseñas que cambió
después de esa copia vuelven a como estaban.

Si tiene que restaurar a mano con `pg_restore`: nunca con `--no-privileges` ni `-x` (las funciones quedarían abiertas y la
aplicación sin permisos), siempre como `arrancar_dueno` con `--no-owner`, y corra `migrar` antes de abrir la aplicación.
Restaurar **solo los datos** sobre una base ya migrada necesita `--disable-triggers` y el superusuario `postgres`.

Ensaye una restauración desde la copia externa cada tres meses, en otro equipo.

## Límites conocidos

- **La copia externa se puede borrar desde el servidor:** el destino está montado con escritura, así que quien tome el
  servidor (un programa que secuestra archivos, por ejemplo) puede borrar o dañar también las copias. La firma no lo
  impide, y quien tome el servidor también tiene la llave de firma. Proteja el destino por su lado: versiones o
  inmutabilidad en el servicio, o una segunda copia que se desconecte.
- La firma no distingue una copia vieja auténtica de la más nueva: fíjese en la fecha del nombre.
- Las instalaciones creadas antes de R-7 (dueño `arrancar` superusuario) no se convierten solas: respáldelas y restaure en
  una instalación nueva.
- El aviso de un respaldo fallido es solo dentro de la aplicación: no manda correos ni avisa si el servidor está caído.
- El destino externo es una carpeta; subir directo a un servicio en la nube queda para cuando se elija proveedor.
- Si la instalación tiene ciclos de Cultivos anteriores a la migración `0039` de ese módulo y su archivo fijaba
  `coproducto_aparte`, `subproducto_aparte` o `sin_produccion_esperada`, revise los ciclos rellenados. No aplica a una
  instalación nueva.
