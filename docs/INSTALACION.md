# Instalar, cuidar y recuperar Arrancar

Guía para un servidor con Linux (probada con Ubuntu 22.04), Docker y el plugin Compose. Todas las órdenes se corren en
`infra/`. Antes de confiar en un servidor o después de cambiar algo de `infra/` o del `Dockerfile`, corra la comprobación
de punta a punta en un equipo de desarrollo: `bash infra/pruebas/probar-instalacion.sh` (instala, entra, sube un PDF,
respalda cifrado, restaura en vacío y borra todo lo que creó).

## Qué se levanta

| Servicio | Para qué | Con qué rol de la base |
|---|---|---|
| `postgres` | La base de datos | `postgres` (superusuario, solo emergencias) |
| `migrar` | Aplica las migraciones y termina | `arrancar_dueno` (dueño, sin superusuario) |
| `app` | La aplicación; arranca solo si `migrar` terminó bien | `arrancar_app` |
| `caddy` | HTTPS con certificado automático | |
| `respaldo` | Respaldo diario y copia externa cifrada | `arrancar_dueno` |
| `sembrar`, `restaurar` | A mano, de un solo uso | `arrancar_dueno` |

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
nano .env                 # DOMINIO, las tres contraseñas, SUPERACCESO_CONTRASENA y CLAVE_SECRETOS
docker compose up -d --build
docker compose ps         # postgres, app y respaldo «healthy»; migrar «Exited (0)»
```

`CLAVE_SECRETOS` (`openssl rand -base64 32`) cifra la contraseña del servidor de correo. Guarde una copia de **todo el
`.env`** en un gestor de contraseñas: no va en los respaldos.

Si `app` no arranca: `docker compose logs migrar app`.

### Usuario de soporte

Con `SUPERACCESO_USUARIO` y `SUPERACCESO_CONTRASENA` (12 caracteres o más, al azar) en `.env`:

```bash
docker compose run --rm sembrar
```

Después:

1. **Borre el valor de `SUPERACCESO_CONTRASENA`** en `.env`.
2. Entre en `https://su-dominio` y cambie la contraseña con el botón «Mi contraseña». Guárdela en su gestor.
3. No comparta ese usuario ni lo use para el trabajo diario: entra a todas las empresas, y cada entrada queda en la
   bitácora. Revísela de vez en cuando.

Si pierde la contraseña, cree otro usuario de soporte con un nombre distinto (solo letras), y desactive el anterior:

```bash
docker compose run --rm -e SUPERACCESO_USUARIO=soportedos -e SUPERACCESO_CONTRASENA='<otra, larga>' sembrar
docker compose exec postgres psql -U postgres -d arrancar \
  -c "update core.usuarios set activo = false where usuario = 'supergod'"
```

### Configuración propia del servidor (opcional)

Copie `config/instalacion.ejemplo.json` a `config/instalacion.json`, edítelo y ponga en `.env`
`RUTA_CONFIG_INSTALACION=/config/instalacion.json`; luego `docker compose up -d`.

- La ruta es la de dentro del contenedor (`/config/...`), no la del servidor.
- El archivo debe poder leerlo cualquiera (`chmod 644`): la aplicación no corre como root. No ponga secretos en él.
- Si no existe, no es JSON o nombra una variable que no existe o que no admite este nivel, la aplicación **no arranca** y
  el registro dice cuál (`docker compose logs app`).
- Vale para todas las cuentas del servidor que no hayan fijado otra cosa.

## Respaldos

`respaldo` hace cada día un paquete `respaldos/arrancar_<fecha>.tar` con la base (y cuántas filas tiene cada tabla), los
archivos subidos (con su huella) y `config/`. Se conservan `DIAS_RETENCION` días (14) y el primero de cada mes en
`respaldos/mensuales` durante `MESES_RETENCION_MENSUAL` meses (60). Son de `root` y sin cifrar: para verlos use `sudo`.

```bash
docker compose run --rm respaldo una-vez   # respaldar ahora
docker compose ps respaldo                 # «unhealthy»: hace más de 26 horas que no sale bien
docker compose logs --tail 50 respaldo     # busque «ERROR»
```

Mientras no haya aviso automático, **mírelo cada día**.

### Copia externa

Un respaldo que solo está en el servidor no sirve si el servidor se pierde.

1. **Las llaves, en su computadora y no en el servidor:**

   ```bash
   docker run --rm alpine sh -c 'apk add -q age && age-keygen' > llave-arrancar.txt
   ```

   El archivo tiene la llave privada; su línea `public key: age1...` es la pública. Guarde la privada en dos lugares
   seguros (gestor de contraseñas y una memoria guardada aparte). **Nunca junto a las copias ni en el servidor.** Si se
   pierde, las copias externas no se pueden abrir.
2. **El destino:** una carpeta que esté fuera del servidor (un disco externo, una carpeta de red de otro equipo o una
   carpeta que otro programa suba a la nube). Móntela en el servidor y cree dentro un archivo vacío `.destino-arrancar`:
   así, si el disco no está montado, el respaldo falla en vez de dejar la «copia externa» en el propio servidor.
3. En `.env`: `RESPALDO_CARPETA_EXTERNA=/mnt/copias/arrancar` y `RESPALDO_CLAVE_PUBLICA=age1...`; luego
   `docker compose up -d`.
4. Compruebe: `docker compose run --rm respaldo copiar` y revise que aparezcan archivos `.tar.age` en el destino.

Cada paquete sale cifrado. Lo que no se pudo copiar (destino caído) se copia en la siguiente hora. En el destino se
aplican los mismos plazos de conservación.

## Actualizar

Siempre con un respaldo recién hecho, y **antes** de cambiar `VERSION`:

```bash
docker compose run --rm respaldo una-vez     # anote el nombre del paquete
git log --oneline -1                         # anote la versión de hoy
git pull
nano .env                                    # VERSION=2027-01-15 (una etiqueta nueva; no borre la anterior)
docker compose up -d --build
docker compose ps && docker compose logs --tail 20 migrar app
```

Entre a la aplicación y abra un documento subido antes.

## Volver atrás

**Si la actualización no aplicó ninguna migración** (`git diff <versión anterior> --stat` no toca carpetas
`migraciones`): `git checkout <versión anterior>`, ponga en `.env` la `VERSION` anterior y
`docker compose up -d --no-build`.

**Si aplicó migraciones**, la versión vieja no entiende la base nueva: hay que volver también los datos al respaldo previo.
Se pierde lo registrado después de ese respaldo, así que decida rápido.

```bash
docker compose run --rm respaldo una-vez     # por si hay que rescatar algo de lo nuevo
docker compose down
docker volume rm arrancar_datos-postgres arrancar_archivos   # borra los datos; los respaldos siguen en su carpeta
git checkout <versión anterior>
nano .env                                    # la VERSION anterior
docker compose up -d postgres
docker compose run --rm restaurar arrancar_<el del respaldo previo>.tar
docker compose up -d
```

## Restaurar

Solo en una instalación **vacía** (servidor nuevo, o volúmenes borrados como arriba). En un servidor nuevo: instale
hasta llenar `.env` (con el `CLAVE_SECRETOS` guardado) y, **sin** `up -d` completo ni sembrar:

```bash
docker compose up -d postgres
docker compose run --rm restaurar arrancar_<fecha>.tar                 # desde respaldos/
docker compose run --rm -v /ruta/llave-arrancar.txt:/llave.txt:ro \
  restaurar /externo/arrancar_<fecha>.tar.age                          # desde la copia externa
docker compose up -d --build
```

`restaurar` es todo o nada en la base, compara los conteos de cada tabla con los del respaldo, comprueba la huella de cada
archivo y devuelve `config/*.json` si falta. Los usuarios y sus contraseñas vuelven con la base: no hay que sembrar. Al
terminar, entre, abra un documento y **borre la llave privada del servidor**.

Si tiene que restaurar a mano con `pg_restore`: nunca con `--no-privileges` ni `-x` (las funciones quedarían abiertas y la
aplicación sin permisos), siempre como `arrancar_dueno` con `--no-owner`, y corra `migrar` antes de abrir la aplicación.
Restaurar **solo los datos** sobre una base ya migrada necesita `--disable-triggers` y el superusuario `postgres`.

Ensaye una restauración desde la copia externa cada tres meses, en otro equipo.

## Límites conocidos

- Las instalaciones creadas antes de R-7 (dueño `arrancar` superusuario) no se convierten solas: respáldelas y restaure en
  una instalación nueva.
- El aviso automático de un respaldo fallido está pendiente (INST-5).
- El destino externo es una carpeta; subir directo a un servicio en la nube queda para cuando se elija proveedor.
- Si la instalación tiene ciclos de Cultivos anteriores a la migración `0039` de ese módulo y su archivo fijaba
  `coproducto_aparte`, `subproducto_aparte` o `sin_produccion_esperada`, revise los ciclos rellenados. No aplica a una
  instalación nueva.
