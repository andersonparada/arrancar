# Instalar, cuidar y recuperar Arrancar

Guía para un servidor con Linux (probada con Ubuntu 22.04), Docker y el plugin Compose.

Hay dos formas de instalar, y cada servidor usa una sola:

| Forma | Para quién | Dónde se corren las órdenes |
|---|---|---|
| **Con el archivo de versión** | El servidor de un cliente. No lleva el código ni descarga nada | `/opt/arrancar`, como `root` (`sudo -i`) |
| **Con git** | El servidor de Arrancar y los equipos de desarrollo | `infra/` |

Con el archivo de versión siga «Con el archivo de versión» para instalar, actualizar y volver atrás. Lo demás de la guía
(usuario de soporte, contraseñas, avisos, respaldos, restaurar) sirve igual: donde diga `infra/` es `/opt/arrancar`, y
quite `--build` de las órdenes y salte `docker compose build`, porque no hay nada que construir. No use las secciones «Instalar», «Actualizar», «Cada
mes» ni «Volver atrás», que son de git.

Antes de confiar en un servidor o después de cambiar algo de `infra/` o del `Dockerfile`, corra la comprobación
de punta a punta en un equipo de desarrollo: `bash infra/pruebas/probar-instalacion.sh` (instala, entra, sube un PDF,
respalda cifrado, restaura en vacío y borra todo lo que creó). Las fallas del respaldo y de la restauración, provocadas
una por una: `bash infra/pruebas/probar-fallas-del-respaldo.sh`. La copia en la nube, contra un almacenamiento S3 local
(subir, cortar y retomar, perder el servidor y recuperarlo en uno nuevo):
`bash infra/pruebas/probar-copia-en-la-nube.sh`. El certificado en la red local (`MODO_TLS`), sin internet:
`bash infra/pruebas/probar-https-local.sh` (antes hay que bajar, una vez, las imágenes que nombra).

Los bloques de órdenes se pueden copiar enteros después de poner los valores de sus primeras líneas. Van encadenados con
`&&`: si un paso falla, los siguientes no corren.

## Qué se levanta

| Servicio | Para qué | Con qué rol de la base |
|---|---|---|
| `postgres` | La base de datos | `postgres` (superusuario, solo emergencias) |
| `migrar` | Aplica las migraciones y termina | `arrancar_dueno` (dueño, sin superusuario) |
| `app` | La aplicación; arranca solo si `migrar` terminó bien | `arrancar_app` |
| `caddy` | HTTPS con certificado automático (`MODO_TLS`) | |
| `respaldo` | Respaldo diario y copia externa cifrada | `arrancar_dueno` |
| `nube` | Sube a otro proveedor lo ya cifrado (sin configurar, no hace nada) | ninguno: no ve la base |
| `sembrar`, `restaurar` | A mano, de un solo uso | `arrancar_dueno` |
| `descargar` | A mano: trae una copia de la nube | ninguno |

La base está en una red interna, sin salida a internet y fuera del alcance de `caddy`.

La aplicación no recibe la contraseña del dueño ni la de soporte, y en producción no arranca si las recibe o si se
conecta como dueño de la base.

## Preparar el servidor

1. Un nombre de dominio que apunte a la IP del servidor. Sin él no hay certificado. Si el servidor está en la red del
   cliente y no se abre ningún puerto a internet, siga además «HTTPS en la red local».
2. Actualizaciones de seguridad automáticas (`sudo apt install unattended-upgrades`).
3. SSH solo con llave: `PasswordAuthentication no` y `PermitRootLogin no`, y reinicie `ssh` sin cerrar la sesión abierta
   hasta comprobar que puede entrar en otra.
4. Cortafuegos con solo 22, 80 y 443 (`sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable`). Docker
   publica sus puertos saltándose `ufw`: este Compose solo publica el 80 y el 443; no agregue otros.
5. Quien esté en el grupo `docker` manda en todo el servidor: que sea solo usted.
6. La hora del servidor sincronizada (`timedatectl` debe decir `synchronized: yes`).

## Con el archivo de versión

Cada versión son **dos archivos** que van juntos: `arrancar-AAAA.MM.DD-amd64.tar` y su firma,
`arrancar-AAAA.MM.DD-amd64.tar.sig`. La firma demuestra que los hizo Arrancar y que nadie los cambió. Si un archivo está
alterado, sin firma, firmado por otro o es más viejo que el instalado, se rechaza sin tocar nada. No hace falta internet
para instalar ni para actualizar.

El equipo necesita un procesador de 64 bits (`amd64`) con SSE4.2, Docker con el plugin Compose ya instalado y «Preparar
el servidor» (arriba) hecho.

### La llave con que se comprueban (una sola vez, la pone Arrancar)

El archivo `/etc/arrancar/firmantes` tiene la llave **pública** de Arrancar. Se pone en la primera instalación, desde una
copia que lleva Arrancar aparte (nunca la que venga junto al archivo de versión):

```bash
sudo install -d -m 755 /etc/arrancar &&
sudo install -m 644 -o root -g root /media/usb-de-arrancar/firmantes /etc/arrancar/firmantes &&
cut -d' ' -f3- /etc/arrancar/firmantes | ssh-keygen -lf -
```

La última orden muestra la huella (`SHA256:...`). **Compárela con la de la hoja de entrega impresa.** Si no es igual, no
siga y llame a soporte.

### Instalar por primera vez

Conecte la memoria USB. Cambie la primera línea por el nombre del archivo:

```bash
archivo=/media/usb/arrancar-2027.01.15-amd64.tar
sudo install -d -m 700 /opt/arrancar /root/entrada &&
sudo cp "$archivo" "$archivo.sig" /root/entrada/ &&
sudo -i
```

La última orden abre una terminal de `root`. En ella:

```bash
cd /root/entrada && archivo=$(ls arrancar-*.tar) &&
ssh-keygen -Y verify -f /etc/arrancar/firmantes -I arrancar -n arrancar-version -s "$archivo.sig" < "$archivo" &&
tar -xOf "$archivo" version.sh > version.sh &&
bash version.sh abrir "$archivo" &&
cd /opt/arrancar
```

Debe decir `Good "arrancar-version" signature` y «lista para la primera instalación». Si la comprobación falla, la
segunda orden no sigue: no ejecute nada de ese archivo. Si ya había otro `.tar` en `/root/entrada`, bórrelo antes.

Luego complete `.env` (ver «Qué poner en `.env`» abajo) y levante:

```bash
nano .env
```

```bash
docker compose up -d
docker compose ps          # postgres, app y respaldo «healthy»; migrar «Exited (0)»
docker compose run --rm sembrar
```

**Qué poner en `.env`:** `DOMINIO`; las tres contraseñas (`openssl rand -hex 24`, una distinta para cada una);
`SUPERACCESO_USUARIO` y `SUPERACCESO_CONTRASENA` (ver «Usuario de soporte»); `CLAVE_SECRETOS`
(`openssl rand -base64 32`) y `RESPALDO_CLAVE_FIRMA` (`openssl rand -hex 32`); en un servidor de la red local, también lo de
«HTTPS en la red local». **No cambie `VERSION`.** Guarde una copia de
todo el `.env` en un gestor de contraseñas: no va en los respaldos. Después de sembrar, borre el valor de
`SUPERACCESO_CONTRASENA` y configure las copias («Copia externa» o «Copia en la nube»).

Si `app` no arranca: `docker compose logs migrar app`. Si se fue la luz antes de ver «lista para la primera instalación»,
repita las órdenes desde `cd /root/entrada`.

### Actualizar

Elija una hora en que nadie esté trabajando: la aplicación se detiene unos minutos. Antes, mire los intentos de entrar
(«Intentos de entrar»), porque ese registro se pierde. Copie los dos archivos de la memoria a cualquier carpeta.

```bash
sudo -i
```

```bash
/opt/arrancar/version.sh abrir /media/usb/arrancar-2027.02.15-amd64.tar
```

`abrir` comprueba la firma y prepara la versión **sin tocar lo que está funcionando**; puede hacerlo de día. Luego:

```bash
/opt/arrancar/version.sh actualizar 2027.02.15
```

`actualizar` detiene la aplicación, hace un respaldo y comprueba que se puede leer, instala la nueva y espera a que
responda. Debe terminar con «Versión 2027.02.15 instalada». Entre y abra un documento subido antes. No hay forma de
saltarse el respaldo.

Use siempre el `/opt/arrancar/version.sh` instalado, **nunca** un guion que venga en la memoria USB.

Se guardan solo la versión actual y la anterior; las más viejas se borran solas.

### Volver atrás

Solo se puede volver **a la versión anterior**:

```bash
sudo -i
```

```bash
/opt/arrancar/version.sh volver
```

- Si la versión nueva no cambió la base de datos, vuelve enseguida y **no se pierde nada**.
- Si la cambió, avisa la fecha del respaldo que se hizo antes de actualizar y que **se pierde todo lo registrado después**.
  Para seguir hay que escribir `PERDER`; con cualquier otra cosa no hace nada. Antes de borrar guarda un respaldo de
  rescate y comprueba que el anterior se puede leer. Al terminar, revise los usuarios de soporte («Después de
  restaurar»).
- El respaldo anterior se conserva como los demás (`DIAS_RETENCION`, y al menos los 14 más nuevos): no deje para semanas
  después la decisión de volver.

### Si algo falla

El mensaje empieza por `ERROR:` y dice qué pasó.

| Lo que dice | Qué hacer |
|---|---|
| La firma no es válida / Falta la firma | Vuelva a copiar **los dos** archivos. Si se repite, no use esa memoria y llame a soporte |
| Falta /etc/arrancar/firmantes, o alguien más que root puede cambiarlo | Póngalo como en «La llave con que se comprueban» |
| No es más nueva que la instalada | Ese archivo es viejo. Para regresar a la anterior es `volver` |
| Es para «amd64» y este servidor es «arm64» / procesador demasiado antiguo | Ese equipo no sirve para Arrancar |
| No coinciden las sumas / No se pudieron cargar las imágenes | El disco o la copia fallaron: repita `abrir`; revise el disco |
| No hay espacio | Libere disco (respaldos viejos en otro equipo, no los borre sin copia) y repita |
| La base de datos no está sana | `docker compose ps` y `docker compose logs postgres`, en `/opt/arrancar` |
| MODO_TLS debe ser «publico» o «dns» / falta en .env / ACMEDNS_URL debe empezar con https:// / tiene un comentario en lugar del valor | No cambió nada. Corrija `.env` («HTTPS en la red local») y repita |
| El respaldo previo falló | No cambió nada. `docker compose logs --tail 50 respaldo` |
| La versión X no arrancó | La aplicación queda cerrada a propósito. Vea `docker compose logs migrar app caddy` y corra `volver` |
| Hay una actualización a X sin terminar | Repita `actualizar X` o corra `volver`. Pasa si se fue la luz |
| Hay una vuelta atrás sin terminar | Repita `volver` |
| El respaldo previo no está o no se puede leer | No se borró nada. Llame a soporte |

Si la versión que no arrancó ya no tiene remedio, `volver` deja el servidor como antes de actualizar.

### Pasar de git a los archivos de versión

Para un servidor que ya se instaló con git. Primero ponga la llave (arriba). Desde la carpeta del repositorio:

```bash
archivo=/media/usb/arrancar-2027.01.15-amd64.tar
cd infra && docker compose stop app respaldo nube &&
sudo install -d -m 700 /opt/arrancar /root/entrada &&
sudo cp -a ./. /opt/arrancar/ &&
sudo chown root:root /opt/arrancar /opt/arrancar/.env &&
sudo chmod 700 /opt/arrancar &&
sudo cp "$archivo" "$archivo.sig" /root/entrada/ &&
sudo -i
```

```bash
cd /root/entrada && archivo=$(ls arrancar-*.tar) &&
ssh-keygen -Y verify -f /etc/arrancar/firmantes -I arrancar -n arrancar-version -s "$archivo.sig" < "$archivo" &&
tar -xOf "$archivo" version.sh > version.sh &&
bash version.sh abrir "$archivo"
```

```bash
bash /root/entrada/version.sh actualizar 2027.01.15     # la versión del archivo
```

El proyecto se sigue llamando `arrancar`, así que usa la misma base y los mismos archivos. Los respaldos de antes quedan
copiados en `/opt/arrancar/respaldos`. Si en `.env` las carpetas de respaldo tienen rutas relativas propias, revíselas.
**Esa primera vez `volver` no sirve**, porque no hay una versión anterior guardada: si algo sale mal se vuelve con «Volver
atrás» de git, desde la carpeta del repositorio. No borre esa carpeta hasta haber usado la nueva unos días.

### Restaurar en un servidor nuevo

Instale la misma versión del respaldo o una más nueva («Instalar por primera vez», hasta llenar `.env` con la copia que
guardó, **sin** `up -d` ni sembrar) y siga «Restaurar». Un cambio de versión mayor de PostgreSQL no se hace por esta vía.

## HTTPS en la red local (`MODO_TLS`)

`MODO_TLS` en `.env` dice cómo pide Caddy el certificado:

| Valor | Cuándo | Qué hace falta |
|---|---|---|
| `publico` (por omisión) | El servidor se ve desde internet | El dominio apunta a él y los puertos 80 y 443 están abiertos |
| `dns` | Servidor en la red del cliente, sin ningún puerto abierto a internet | Una cuenta de `acme-dns` propia y salida a internet para pedir y renovar |

Con `dns` el dominio se comprueba con un registro TXT en un servidor `acme-dns` de Arrancar. El certificado es de Let's
Encrypt: celulares y computadoras lo aceptan sin instalarles nada. **Solo funciona con el archivo de versión** (su Caddy
trae el módulo `acmedns`; el de una instalación con git no, y con `MODO_TLS=dns` no arranca).

### Dar de alta un cliente (lo hace Arrancar)

Cada instalación tiene **su propia cuenta** de `acme-dns`, que solo puede cambiar su TXT. Nunca se pone en el servidor del
cliente la llave del DNS del dominio. El `acme-dns` de Arrancar tiene `disable_registration = true`; se abre solo mientras
se da de alta.

1. Nombre neutro, que no diga de quién es (`c014.<dominio>`): los certificados se publican en listas que cualquiera lee.
2. `curl -X POST https://<acme-dns>/register`. Los cuatro datos (`username`, `password`, `subdomain`, `fulldomain`) van al
   gestor de contraseñas; los tres primeros, además, al `.env` de ese cliente.
3. En el DNS del dominio: un registro `A` de `c014.<dominio>` a la **IP privada fija** del servidor, y un `CNAME` de
   `_acme-challenge.c014.<dominio>` al `fulldomain` recibido. Sin comodín (`*`).
4. En el DNS de la red del cliente (el router o el que use): `c014.<dominio>` a la misma IP, para que se entre sin
   internet.
5. Compruebe: `dig +short CNAME _acme-challenge.c014.<dominio> @1.1.1.1` devuelve el `fulldomain`.

Si roban los datos de esa cuenta, con ellos solo se pueden pedir certificados de ese nombre: se registra otra cuenta, se
mueve el `CNAME`, se cambia el `.env` y se borra la cuenta vieja del `acme-dns`.

### En el `.env` del servidor

```bash
DOMINIO=c014.midominio.com
MODO_TLS=dns
# Siempre https://: por aquí viaja la clave.
ACMEDNS_URL=https://acme.midominio.com
# Después de cada =, lo que devolvió el alta: username, password y subdomain.
ACMEDNS_USUARIO=
ACMEDNS_CLAVE=
ACMEDNS_SUBDOMINIO=
# Vacío usa 1.1.1.1 8.8.8.8.
DNS_PUBLICOS=
```

Los comentarios van **en su propia línea**: detrás de un valor vacío, Docker Compose toma el comentario como valor y Caddy
no arranca.

Antes de levantar (o después de cambiar algo), en `/opt/arrancar`:

```bash
docker compose run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile
```

Debe decir `Valid configuration`. No comprueba los datos de la cuenta, y con `ACMEDNS_CLAVE` vacía **tampoco avisa**. Luego
`docker compose up -d` y vea que se emitió: `docker compose logs caddy | grep -i certificate` debe decir
`certificate obtained successfully`. `actualizar` revisa estas líneas antes de detener nada.

### Sin internet

- **La primera emisión necesita internet:** hágala antes de llevar el equipo al cliente.
- El certificado queda guardado y se sirve aunque no haya internet, incluso después de reiniciar. Se renueva solo cuando
  le queda un tercio de su vida; si no hay internet, sigue intentando. El aviso «Certificado» («Avisos del servidor») sale
  14 días antes de que venza: hay ese margen para devolver la conexión.
- **Nunca `docker compose down --volumes`:** borra el certificado (y todos los datos). `version.sh volver` no lo toca.
- Si la red del cliente no deja consultar un DNS de fuera, ponga en `DNS_PUBLICOS` uno que sí se pueda (que sea de
  internet, no el de la red local).

## Instalar con git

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

- Sin copia fuera del servidor (ni carpeta externa ni nube) **no está al día**: el aviso lo ve soporte, que es quien
  puede configurarla (abajo).
- Con la nube configurada se vigila además la fecha de la copia más nueva que se comprobó allá: avisa si falla o si
  tiene más de `RESPALDO_NUBE_HORAS` (26), también si el servicio `nube` o el cifrado están detenidos.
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

### Copia en la nube

Sube cada copia, **ya cifrada**, a un bucket compatible con S3 de un proveedor **distinto** del que aloja el servidor.
No se ata a ninguno. Puede usarse sola (lo normal con el servidor en la nube) o además de la carpeta externa.

**1. Las llaves de cifrado y de firma**, como en los pasos 1 y 2 de «Copia externa». Sin `RESPALDO_CLAVE_PUBLICA` no sube
nada.

**2. El destino.** En el proveedor:

- Un bucket privado, solo para estas copias.
- **Versiones activadas** y **bloqueo de objetos** (*Object Lock*) con retención por omisión de 30 días. El bloqueo suele
  poder activarse solo al crear el bucket. En modo *compliance* nadie puede borrar antes del plazo, tampoco usted; en
  *governance*, quien administra la cuenta sí.
- Dos credenciales:

| Credencial | Qué puede | Dónde se guarda |
|---|---|---|
| La que sube | **Solo agregar** (`s3:PutObject`) en `bucket/prefijo/*`. Ni listar, ni leer, ni borrar | En el `.env` del servidor |
| La que recupera | Listar y leer | En su gestor de contraseñas, **nunca en el servidor** |

  No todos los proveedores permiten una credencial que solo agregue. Si el suyo no lo permite, use uno que sí, o sepa que
  el bloqueo de objetos es lo único que protege las copias.

- **Cuánto se conserva** lo decide el bucket con reglas de ciclo de vida (la credencial del servidor no borra nada):

| Qué | Regla recomendada |
|---|---|
| `prefijo/diarios/` | Vence a los 30 días (no menos que el bloqueo) |
| `prefijo/mensuales/` | Vence a los 1,830 días (5 años) |
| Versiones anteriores | Se borran 30 días después de reemplazadas |
| Subidas por partes sin terminar | Se abandonan a los 7 días |

  Las reglas borran por antigüedad aunque dejen de llegar copias: si el respaldo lleva semanas fallando, las diarias se
  acaban y quedan las mensuales. **No deje pasar el aviso.** Cada copia lleva todos los archivos: 30 diarias y 60
  mensuales son hasta 90 veces el tamaño del paquete. Revise el costo y ponga una alerta de gasto en el proveedor.

**3. En `.env`** (las variables y sus valores por omisión están en `.env.ejemplo`):

```bash
# La dirección S3 del proveedor, con https.
RESPALDO_NUBE_URL=https://...
RESPALDO_NUBE_BUCKET=...
RESPALDO_NUBE_REGION=...
# La credencial que solo agrega.
RESPALDO_NUBE_CLAVE_ID=...
RESPALDO_NUBE_CLAVE_SECRETA=...
# Opcional; debe coincidir con la regla de la credencial.
RESPALDO_NUBE_PREFIJO=...
```

Si el proveedor pide el bucket en el nombre del servidor (`bucket.proveedor.com`), ponga `RESPALDO_NUBE_ESTILO=dominio`.

**4. Encienda y compruebe:**

```bash
docker compose up -d &&
docker compose run --rm nube comprobar      # debe decir: agregar sí; listar, leer y borrar no
docker compose run --rm respaldo una-vez &&
docker compose run --rm nube una-vez        # «Copia subida y comprobada: ...»
```

`comprobar` deja en el bucket un archivo pequeño, `comprobacion/prueba.txt`. Después entre como soporte: no debe haber
aviso de respaldos.

**Cómo trabaja.** `respaldo` cifra y firma; `nube` revisa cada 10 minutos y sube lo nuevo, la diaria más reciente
primero. Las grandes van por partes: si se corta la red o se reinicia el servidor, sigue desde la última parte que llegó.
Cada parte viaja con su huella MD5 y se compara con la etiqueta que devuelve el proveedor (con cifrado del lado del
proveedor con llaves propias, `SSE-KMS`, las etiquetas no son MD5 y todo se daría por fallido: use el cifrado normal). El
servicio `nube` es el único de los dos con salida a internet: no está en la red de la base, no recibe sus contraseñas y
solo puede leer lo cifrado.

**El disco.** Con `RESPALDO_CARPETA_EXTERNA` vacía, `respaldos-externos/` es solo la espera: lo ya subido se retira y no
ocupa disco dos veces. Si la nube falla, lo pendiente se acumula ahí, como máximo lo que se conserva en `respaldos/`.

**Si algo falla:** `docker compose logs --tail 50 nube`. El aviso de la aplicación dice el motivo (red, credencial, reloj
desajustado…). Si cambia de bucket, de dirección o de prefijo, todo lo que haya en el servidor vuelve a subirse.

## Actualizar (con git)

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

## Volver atrás (con git)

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
la instalación (con git o con el archivo de versión) hasta llenar `.env` **con la copia que guardó** (`CLAVE_SECRETOS`, `RESPALDO_CLAVE_FIRMA`, las llaves y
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

### Recuperar desde la nube

En un servidor nuevo: siga la instalación hasta llenar `.env` **con la copia que guardó** (aquí importan `RESPALDO_CLAVE_FIRMA`,
`CLAVE_SECRETOS` y las variables `RESPALDO_NUBE_*`), sin `up -d` ni sembrar. La credencial **que recupera** se escribe en
la terminal, no en `.env` (`read -rs` no la muestra ni la deja en el historial):

```bash
read -rp 'Id de la credencial que lee: ' RESPALDO_NUBE_LECTURA_CLAVE_ID &&
read -rsp 'Clave secreta: ' RESPALDO_NUBE_LECTURA_CLAVE_SECRETA &&
export RESPALDO_NUBE_LECTURA_CLAVE_ID RESPALDO_NUBE_LECTURA_CLAVE_SECRETA &&
docker compose build &&
docker compose run --rm descargar listar
```

Elija la copia (la fecha va en el nombre) y bájela; queda con su firma en `respaldos-externos/recuperado/` (o en
`recuperado/` dentro de su carpeta externa). Puede tardar horas: solo se corta si deja de llegar. Si se corta, repita la
misma orden y sigue; la credencial se borra de la terminal cuando la descarga termina bien. Si cerró la terminal, vuelva
a escribirla con el bloque anterior.

```bash
docker compose run --rm descargar bajar diarios/arrancar_AAAA-MM-DD_HHMMSS.tar.age &&
unset RESPALDO_NUBE_LECTURA_CLAVE_ID RESPALDO_NUBE_LECTURA_CLAVE_SECRETA
```

Luego siga el bloque **«Desde la copia externa»** de arriba, con `paquete=recuperado/arrancar_AAAA-MM-DD_HHMMSS.tar.age`.
Al terminar, borre `recuperado/` (`sudo rm -r respaldos-externos/recuperado`) y, si creó una credencial de lectura solo
para esto, anúlela en el proveedor.

Si alguien sobrescribió o borró copias con la credencial del servidor, las versiones anteriores siguen en el bucket
mientras dure el bloqueo: recupérelas desde la consola del proveedor, con su archivo `.firma`.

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

**Facturación electrónica.** `restaurar` deja detenidas todas las conexiones de facturación: ninguna factura sale sola.
Antes de reanudar una, su administrador compara en el portal del certificador o de la SAT lo emitido **después de la fecha
de la copia**: esas ventas ya no están en el sistema y, si se vuelven a registrar y facturar, saldrían dobles. Luego la
reanuda (permiso «Activar y retirar conexiones», con el motivo). En un servidor que no deba facturar (un ensayo), deje
`FEL_ENVIO_HABILITADO=false`.

Pida también a quien administra cada empresa que revise sus usuarios: los que dio de baja y las contraseñas que cambió
después de esa copia vuelven a como estaban.

Si tiene que restaurar a mano con `pg_restore`: nunca con `--no-privileges` ni `-x` (las funciones quedarían abiertas y la
aplicación sin permisos), siempre como `arrancar_dueno` con `--no-owner`, y corra `migrar` antes de abrir la aplicación.
Restaurar **solo los datos** sobre una base ya migrada necesita `--disable-triggers` y el superusuario `postgres`.

Con `pg_restore` nadie detiene la facturación por usted. **Antes de abrir la aplicación** deje
`FEL_ENVIO_HABILITADO=false` en el `.env` (la copia del `.env` puede traerlo en `true`) y, después de `migrar`, detenga
las conexiones y marque lo pendiente como dudoso:

```bash
docker compose exec postgres psql -U arrancar_dueno -d arrancar -v ON_ERROR_STOP=1 \
  -c "select facturacion_fel.detener_tras_restaurar()"
```

Sin ese paso se volvería a mandar sin consultar lo que ya había salido después de la copia, y podría salir doble. Ponga
`FEL_ENVIO_HABILITADO=true` solo cuando haya terminado de comparar con el portal del certificador o de la SAT.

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
- Quien tome el servidor tiene la credencial que sube y la llave de firma: no puede leer ni borrar lo anterior, pero sí
  agregar copias falsas o gastar espacio. Contra lo primero, las versiones y el bloqueo del bucket; contra lo segundo, la
  alerta de gasto.
- El modo `dns` se probó con un servidor de certificados, un `acme-dns` y un DNS de prueba. La emisión y la renovación con
  Let's Encrypt y el `acme-dns` real, el DNS del cliente y los celulares se comprueban en el equipo del piloto. Las
  versiones de Caddy y de `acmedns` están fijas (`infra/caddy/Dockerfile`): revise en cada entrega si tienen fallas
  publicadas.
- La copia en la nube se probó contra un almacenamiento S3 local; falta probarla con el proveedor que se contrate (que la
  credencial solo agregue, el bloqueo y las reglas de ciclo de vida son propios de cada uno).
- Si la instalación tiene ciclos de Cultivos anteriores a la migración `0039` de ese módulo y su archivo fijaba
  `coproducto_aparte`, `subproducto_aparte` o `sin_produccion_esperada`, revise los ciclos rellenados. No aplica a una
  instalación nueva.
