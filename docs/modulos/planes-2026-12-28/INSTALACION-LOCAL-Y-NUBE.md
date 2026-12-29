# Instalar en el servidor del cliente o en la nube (28-12-2026)

El dueño: «la mayoría de fincas utilizan sus propios servers en una intranet, y otros van a preferir uno en la nube».

## Respuestas del dueño (28-12-2026)

- **La finca de su papá va en la nube.**
- **Contrato:** con su papá no; con los demás clientes sí, revisado por un abogado y firmado antes de instalar.
- **Pleito con servidor propio:** no ayudar a ninguna parte ni entrar hasta que haya acuerdo firmado u orden de juez.
- Pendiente suyo: comprar un dominio, contratar el servidor y un almacenamiento aparte para las copias.

## Decisión del representante

# Instalación en servidor propio y en la nube: decisión del representante (2026-12-28)

**En corto:** un solo sistema y dos formas de instalarlo, que cambian solo en `.env`. El cliente elige y Arrancar recomienda con cuatro preguntas. No probé nada en un servidor; lo marcado «por probar» se confirma en el piloto. `docs/PLAN.md` §1 ya prevé las dos formas, así que no cambia el rumbo.

## Decidido
| Tema | Decisión | Por qué |
|---|---|---|
| **Qué se recomienda** | **Nube:** oficinas contables, comercios, varias sedes, o si alguien trabaja a diario fuera del wifi (dueño, contador, caporal). **Servidor propio:** fincas que trabajan desde el casco, con internet que falla, equipo dedicado y un responsable con nombre. Si se cumplen las dos cosas: nube, con datos móviles de reserva. | El dueño pidió ofrecer ambas. Con servidor propio, un celular con datos no llega. |
| **Cuatro preguntas del alta** | ¿Quién entra desde fuera del wifi? ¿Qué equipo hay? ¿Cuánto se van la luz y el internet? ¿Quién cuida el equipo? | Se elige bien desde el inicio: el respaldo es de la instalación entera y no pasa una sola cuenta de la nube compartida a un servidor propio. |
| **Nube** | Una sola instalación compartida, con una cuenta por cliente. Instalación aparte solo si se paga. | El sistema ya separa las cuentas, y es un solo servidor que atender. |
| **HTTPS local** | Un nombre neutro por cliente (`c014.<dominio>`) que apunta a la IP fija de su red. Certificado normal validado por DNS, con credencial propia de ese cliente (`acme-dns`). El nombre se registra también en el DNS de la red. Nunca comodín, autoridad propia ni puertos abiertos. | No se instala nada en los celulares, sigue sin internet mientras el certificado esté vigente y un cliente no puede afectar a otro. |
| **Sistema operativo** | Solo Ubuntu Server 24.04 LTS, en equipo dedicado o en máquina virtual de Windows Server. Sin Docker Desktop ni la PC de la oficina. 4 GB de memoria mínimo, 8 recomendados y SSD (por medir). La guía se probó en 22.04: falta probar 24.04. | Una sola versión que atender. |
| **Mínimos locales** | UPS que alimente también el router, lugar cerrado, IP fija, wifi de visitas aparte, copia fuera de la finca y responsable. Sin esto no se instala. | Se bloquea donde se pierden datos. |
| **Disco cifrado** | Sí. De fábrica arranca solo (chip TPM, por probar) y el equipo queda bajo llave. Opción por instalación: clave al encender; obligatoria si no hay TPM. | Tras un apagón de madrugada debe volver solo. |
| **Respaldo local** | El diario actual más **dos discos USB que se turnan cada semana**, uno siempre fuera de la finca. Avisa si pasan 8 días sin cambio (plazo configurable). Subir a la nube, después y opcional. | No depende del internet ni cuesta cada mes. |
| **Respaldo en la nube** | Subida diaria, ya cifrada, a otro proveedor, y aviso si falla. | Un solo proveedor no basta. |
| **Llave de los respaldos** | Servidor propio: la guarda el cliente; Arrancar tiene copia sellada solo si él lo autoriza por escrito. Nube compartida: solo Arrancar, en dos lugares, porque abre los datos de todos. | Los datos son del cliente. |
| **Actualizaciones** | Se entrega un **archivo firmado por versión**, ya construido, por USB o conexión de soporte. Nunca el código fuente. Primero prueba, luego nube, luego un local y al final los demás. Nube cada mes; local cada tres meses, más urgencias de seguridad y cambios de ley. Las cifras de ley van en el archivo. | Todos con la misma versión, sin pagar un registro de imágenes. |
| **Quién cuida el equipo local** | Arrancar: sistema operativo y aplicación. Cliente: luz, lugar, router y cambio de discos. La clave del equipo es suya y se le entrega en sobre cerrado. | Es su equipo; el personal de finca no usa consola. |
| **Acceso de soporte** | Usuario, contraseña y secretos **distintos en cada instalación**, en un gestor. Usuario de soporte apagado entre visitas, también en la nube. En local, primero en persona; después, conexión privada (WireGuard) que abre el responsable, se cierra a las 4 horas (configurable) y no comunica a un cliente con otro. | Robar un servidor no debe abrir los demás. El segundo factor sigue **después** de tener clientes, como decidió el dueño; será lo primero tras el primer cliente en la nube. |
| **Licencia** | Ninguna en el programa: ni bloqueo ni apagado remoto. Sin contrato vigente no hay soporte ni versiones nuevas, pero el sistema sigue funcionando y exportando. | Quien administra la máquina puede quitarla, y un error detendría una planilla. |
| **Sin señal en el campo** | Hoja de papel, pasada el mismo día y nunca el día de pago. No se ofrece VPN a los usuarios: si la necesitan a diario, les toca nube. | Nadie en la finca sabría arreglarla. |

**Límite que se dice al vender:** en servidor propio, quien administra el equipo puede leer y cambiar todo, incluida la auditoría.

## Pasos para programar
**Antes del primer cliente, si su servidor es local**
1. **INST-9:** archivo de versión firmado, con imágenes, Compose y guiones, sin código. Guía nueva para instalar, actualizar y volver atrás con él.
2. **INST-10:** HTTPS local: Caddy con validación por DNS y modo `publico` o `dns` en `.env`.
3. **INST-11:** avisos de disco (80 % y 90 %), certificado (14 días), reloj y versión instalada.
4. **INST-12:** discos que se turnan: reconocer cada disco, avisar si no se cambia y no tener que reiniciar al conectarlo.
5. **INST-13:** guía «Servidor en la red del cliente» y hoja para el responsable.
6. **INST-14:** piloto en el equipo real: Android, apagón, un día sin internet, renovación del certificado, restauración y medición de memoria y disco.

**Si el primero va en la nube:** solo INST-11 e INST-12 en su forma de subida diaria; la guía actual sirve porque el servidor es de Arrancar. **Se empieza ya** por INST-11 e INST-9.

**Después**
- **Antes del segundo local:** INST-15, órdenes `arrancar instalar`, `actualizar` y `volver`; INST-16, conexión de soporte (sube a «antes» si el primero queda lejos).
- **Con tres o más:** INST-17, tablero con versión, salud y fechas de cada instalación, sin datos del negocio.
- **Sin fecha:** segundo factor de soporte (primero, si hay nube), aviso que distinga «sin servidor» de «sin internet», respaldos más livianos (antes de que crezcan las fotos), botón para autorizar soporte y subida a la nube desde el servidor local.

### Pasos hechos

| Paso | Estado | Decisiones | Pendiente |
|---|---|---|---|
| INST-9 | **Hecho (2026-12-28)**, infra y guía | Archivo `arrancar-AAAA.MM.DD-amd64.tar` y su firma `.sig` (`ssh-keygen -Y`, Ed25519, espacio `arrancar-version`), armado desde un commit limpio (`npm run version:armar`); revisión de cada capa de cada imagen; `version.sh` con `abrir`, `actualizar` y `volver` (se adelantó de INST-15, que queda con `instalar` y la orden global); guía «Con el archivo de versión»; `npm run probar:version` (sin Docker) y `infra/pruebas/probar-version-real.sh` (con Docker). Respecto del diseño: estado `restaurada` para que repetir `volver` no borre datos ya restaurados; la imagen de Caddy sale de `infra/caddy/Dockerfile` (desde INST-10); las versiones viejas se borran con sus imágenes; la imagen ya no lleva la caché de compilación de npm; `ARRANCAR_IMAGEN` y `ARRANCAR_ESPERA` existen solo para probar | **Antes de la primera entrega:** generar la llave de firma y poner la pública en `infra/version/firmantes` (hoy no hay ninguna: sin ella no se arma). Probar en Ubuntu 24.04, en el equipo real y como `root` de verdad (la prueba sustituye esa comprobación); armar con `--pull --no-cache` (la prueba usa lo ya descargado); medir el espacio (tampoco se mide el disco de Docker); revisión de `seguridad`. Visto al probar INST-10: `respaldo.sh` usa `sync` a secas y, con un sistema de archivos que no responde, queda colgado y Docker no puede detener el contenedor; `actualizar` sale entonces con el error de Docker y la aplicación detenida (usar `sync -f` y avisar y reanudar si `detener` falla) |
| INST-10 | **Hecho (2026-12-28)**, infra y guía | `MODO_TLS` `publico` (por omisión, igual que antes) o `dns` con `acme-dns`; la imagen de Caddy con `acmedns` sale solo en el archivo de versión; `version.sh` revisa `.env` antes de detener nada. Ver «INST-10 (cómo quedó)» | Comprobar con el proveedor real en el piloto; dominio y máquina de `acme-dns` (dueño); revisión de `seguridad` |
| INST-11 | Hecho (2026-12-28), servidor y pantallas | Contexto `core/vigilancia`, aparte del respaldo, con la misma forma del aviso: soporte sin empresa y, en la empresa, el permiso `respaldos.ver` (sin permisos ni migraciones nuevas). La empresa solo sabe que soporte tiene que revisar el servidor (sin cifras, fecha ni versión), más el aviso de la hora de su aparato; el detalle es de soporte. Solo se vigila en producción. Disco del volumen de archivos (80 % aviso, 90 % urgente). Certificado: el que presenta `caddy:443` (14 días); si no se puede leer, solo lo ve soporte. Reloj: se compara con la hora del aparato que consulta (5 minutos), sin depender de internet. Versión: `VERSION` de `.env`, en el inicio de soporte; `actual` no se muestra. Los cuatro umbrales son de instalación (`core.servidor.*`); «a quién llamar» es `core.ayuda.contacto_de_soporte` | No se mide un disco de respaldos aparte; no avisa con el servidor caído ni por correo; un reloj malo solo se nota cuando alguien entra; una instalación de prueba con `localhost` siempre avisa del certificado (el de Caddy dura horas); el permiso conserva su nombre de respaldos; revisión de `seguridad`; verlo en el servidor real |
| INST-12n (INST-12 en su forma de nube) | **Hecho (2026-12-28)** | Servicio `nube` aparte, con la imagen de la aplicación y sin dependencias nuevas (firma S3 propia). Sube lo que `respaldo` ya cifra; solo necesita `s3:PutObject`. Por partes de 16 MiB, se retoma, y comprueba con MD5 y la etiqueta devuelta, sin leer. Sin carpeta externa propia, la local es solo la espera y se vacía al subir. La retención la pone el bucket (ciclo de vida, versiones y bloqueo). El aviso mira la fecha de la copia más nueva comprobada en la nube; plazo por instalación en `.env` (`RESPALDO_NUBE_HORAS`, 26 a 744). Basta la nube o la carpeta externa; si están las dos, se vigilan las dos. Recuperación con `descargar` y una credencial de lectura que no se guarda. | Contratar el almacenamiento (dueño) y probar con ese proveedor la credencial que solo agrega, el bloqueo y el ciclo de vida; ensayar la recuperación en el servidor real. La prueba usa `versity/versitygw` (las imágenes de MinIO ya no se pudieron bajar). |

## Diseño de INST-9 e INST-10 (resumen, 28-12-2026)

### Decisiones

| Tema | Decisión | Por qué |
|---|---|---|
| Forma | `arrancar-AAAA.MM.DD[.N]-amd64.tar` y, al lado, `.tar.sig` | La firma cubre el archivo entero: no se abre nada sin comprobarla |
| Firma | `ssh-keygen -Y sign/verify` (Ed25519), espacio `arrancar-version` | Viene con OpenSSH y funciona sin internet |
| Construcción | Desde `git archive` de un commit limpio | Un `.env` o un archivo sin confirmar no puede entrar |
| Carpeta del cliente | `/opt/arrancar`, con la forma de `infra/`; cada versión en `versiones/<v>/` | Siguen sirviendo las órdenes de la guía |
| Volver atrás | Migraciones iguales (`MIGRACIONES`): solo imágenes y guiones. Distintas: se restaura el respaldo previo | La regla de siempre, sin depender de git |

### Amenazas y correcciones

Archivo alterado en la USB (firma antes de extraer; nunca se corre un guion sin comprobar) · robo de la llave de firma
(con frase, fuera del repositorio y de todo servidor) · llave pública que viaja junto al archivo falso (se instala una vez
en `/etc/arrancar/firmantes` y se compara su huella por otro medio) · cambio del archivo entre comprobarlo y abrirlo (se
copia a una carpeta de root y se abre la copia) · versión vieja auténtica (se rechaza toda igual o menor) · migración a
medias o apagón (respaldo verificado, `actualizacion.estado` y `app` detenida) · código o mapas en la imagen (sin
`sourceMap` ni comentarios, sin `*.soporte.ts` ni `pruebas/`, y revisión de capas) · imagen que falta y se busca fuera
(`pull_policy: never` en todo). **Límites:** el JavaScript de la imagen se lee; quien es `root` puede saltarse todo; la
firma no avisa de que hay una versión más nueva.

### Contenido del archivo (lista cerrada)

`MANIFIESTO` (formato, producto, versión, arquitectura, commit y huellas de las bases; se lee como texto, nunca con
`source`), `SUMAS`, `MIGRACIONES`, `imagenes.tar.gz` (aplicación, respaldo, Caddy y PostgreSQL con la etiqueta de la
versión), `docker-compose.yml` (el del repositorio, transformado: sin `build` y con `pull_policy: never`), `Caddyfile`,
`caddy/tls/` cuando exista, `postgres/init/01-roles.sh`, `respaldo/`, `config/instalacion.ejemplo.json`, `.env.ejemplo`,
`version.sh` e `INSTALACION.md`. El detalle de `version.sh` y sus mensajes está en el propio guion y en la guía.

### La llave de firma

- Se crea una vez: `ssh-keygen -t ed25519 -C arrancar-version -f <ruta>`, con frase larga.
- Vive en una memoria aparte que se conecta solo para firmar, con permisos solo suyos (`ssh-keygen` rechaza una llave que
  otros puedan leer); segunda copia en otro lugar y la frase en el gestor.
- Firma una persona: la frase nunca va en una variable, en `ssh-agent` ni al alcance de los agentes.
- La pública va en `infra/version/firmantes` (una línea:
  `arrancar namespaces="arrancar-version" ssh-ed25519 AAAA...`) y en cada servidor, en `/etc/arrancar/firmantes` (de
  root, carpeta 755 y archivo 644). Huella para la hoja de entrega: `cut -d' ' -f3- firmantes | ssh-keygen -lf -`.
- Cambio de llave: se agrega la nueva a mano en cada servidor y se quita la vieja; si la robaron, de inmediato.
- Armar y firmar: `LLAVE_DE_FIRMA=<ruta> npm run version:armar -- 2027.01.15`; queda en `versiones/`.

### INST-10 (cómo quedó)

- `infra/caddy/Dockerfile`: Caddy 2.11.9 con `caddy-dns/acmedns` v0.7.0 (compilan juntos). Solo lo usa el archivo de
  versión; quien instala con git sigue con `caddy:2-alpine` y no puede usar `dns`.
- `Caddyfile`: `import tls/{$MODO_TLS:publico}.caddy`, con `tls/publico.caddy` (solo comentario) y `tls/dns.caddy`. El
  JSON del modo público es idéntico al de antes, con la imagen nueva y con la oficial.
- Compose: monta `./caddy/tls` y pasa `MODO_TLS`, `ACMEDNS_*` y `DNS_PUBLICOS`.
- `version.sh actualizar` revisa antes de detener nada lo de `MODO_TLS`, sin mostrar valores. Manda la última línea de
  cada clave en `.env`, como en Compose, y no cuenta lo exportado en la terminal.
- Alta y uso, en `docs/INSTALACION.md`, «HTTPS en la red local».
- `infra/pruebas/probar-https-local.sh` (Docker, red sin salida, Pebble, `acme-dns` y CoreDNS): emite y renueva por DNS;
  la clave no queda en la configuración, los volúmenes ni los registros; sin red sirve el mismo certificado, también con
  el Caddyfile sin cambios; el modo público emite por HTTP o TLS.
- **Para el piloto (INST-14), porque pide el proveedor real:** emitir con el entorno de pruebas de Let's Encrypt y luego
  el real, con el `acme-dns` de Arrancar en internet y el `CNAME` en el proveedor del dominio; renovación real; que la red
  del cliente deje consultar `DNS_PUBLICOS` y alcanzar `acme-dns` y Let's Encrypt; el DNS de la red hacia la IP privada;
  Android (también con «DNS privado») e iPhone; y un día sin internet.
- **Pendiente:** dominio y máquina pequeña para `acme-dns` (su instalación y su respaldo no están en el repositorio);
  revisión de `seguridad`; `caddy` no tiene comprobación de salud, así que si no arrancara, `actualizar` no lo nota.
- La prueba de punta a punta de las versiones (`probar-version-real.sh`) pasó con la imagen y el Compose nuevos; en la
  máquina de desarrollo hubo que cambiar en la copia de prueba el `sync` de `respaldo.sh` (ver el pendiente de INST-9).

### Para el dueño

1. Quién firma las versiones y dónde guarda las dos copias de la llave. Se recomienda que firme él.
2. Sigue pendiente el dominio y la máquina pequeña para `acme-dns` (no frena programar).

## Escalar al dueño
1. **¿La finca de su papá usará servidor propio o la nube?** Recomiendo **nube** si en la oficina hay internet aceptable: usted y el contador entran desde cualquier lugar y se arranca antes. Servidor propio si el internet falla seguido, casi todos trabajan en el casco y hay quien cuide el equipo.
2. **¿Compra un dominio y contrata una máquina pequeña en internet?** El dominio hace falta en los dos casos; escoja un nombre que no sea de ningún cliente. La máquina pequeña es para los certificados y el soporte de los servidores locales; si el primero va en la nube, puede esperar. Recomiendo que sí.
3. **¿Encarga a un abogado el contrato, con una hoja extra para servidor propio?** Diría quién responde por el equipo y los respaldos, que no se copia ni se revende, cuándo entra soporte y si hay cuota de mantenimiento. Recomiendo que sí, firmado antes de instalar. El precio lo pone usted.
4. **En un pleito entre socios con servidor propio, los datos ya están en manos de quien tiene la máquina.** ¿Está de acuerdo en no ayudar a ninguna parte ni entrar hasta que haya acuerdo firmado u orden de juez? Recomiendo que sí: es su regla del 25 de diciembre, hasta donde se puede cumplir aquí.

## Texto para pegar
> **Respuesta del representante del usuario (2026-12-28): servidor propio y nube.** Un solo sistema; cambia solo `.env`. El cliente elige: se recomienda nube si alguien trabaja a diario fuera del wifi, y servidor propio a la finca que trabaja desde el casco y cumple los mínimos (equipo dedicado con Ubuntu Server 24.04, UPS, lugar cerrado, copia fuera y responsable). La nube es una instalación compartida. HTTPS local: un nombre neutro por cliente hacia su IP fija, certificado validado por DNS con credencial propia, y DNS de la red; sin comodín, autoridad propia ni puertos abiertos. Respaldo local en dos discos que se turnan, con aviso a los 8 días; en la nube, subida cifrada a otro proveedor. La llave la guarda el cliente en local, y Arrancar en la nube. Las versiones se entregan en un archivo firmado, sin código fuente: nube cada mes, local cada tres. Soporte usa credenciales distintas por instalación y queda apagado entre visitas; el segundo factor sigue después de tener clientes. Sin licencia en el programa: contrato, soporte y versiones. Si el primer cliente es local, antes van INST-9 a INST-14; si es nube, INST-11 e INST-12. Se empieza por INST-11 e INST-9. Plazos, forma de desbloqueo y duración del acceso son configurables por instalación; lo fijo es no compartir credenciales ni entregar el código. Escalado al dueño: cuál usará la finca de su papá, dominio y máquina pequeña, contrato y regla en caso de pleito. El dueño puede revertirlo.

**Dónde pegarlo:** `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/lista-primer-cliente-finca.md`, Tanda 3. La regla de pleito, cuando el dueño conteste, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/propuesta-devolver-una-cuenta.md`.

## Instalación

**Instalación en el servidor propio del cliente (estudio de solo lectura, 2026-12-28).** No probé nada en un servidor. [R] = visto en el repositorio; [D] = documentación oficial; [I] = criterio o inferencia mía.

**Recomendación.** Subdominio público neutro por cliente (`c014.<dominio>`), que apunta a la IP privada fija; certificado de Let's Encrypt por DNS-01 en Caddy; el mismo nombre también en el DNS de la red local; Ubuntu Server LTS (en equipo propio o máquina virtual); imágenes ya construidas desde un registro privado; y VPN solo entre el servidor y soporte.
**Pregunta previa a cada cliente:** ¿se usará fuera del alcance del wifi de la finca? Con IP privada, un celular con datos móviles en el campo no llega al servidor. Si la respuesta es sí: nube, túnel o wifi en esos puntos.

**1. HTTPS válido**
| Opción | ¿Instalar algo en cada celular? | Sin internet | Veredicto |
|---|---|---|---|
| Subdominio a IP privada + DNS-01 | No | Funciona con DNS local y certificado vigente | **Elegida** |
| Autoridad local de Caddy | Sí: sin su raíz, el navegador da error de seguridad [D1] | Funciona | Descartada |
| Túnel (p. ej. Cloudflare) | No | Se detiene: hasta quien está junto al servidor pasa por internet [I] | Solo si hay uso fuera de la finca y buen internet |
| VPN | Sí, el cliente de VPN [I] | Depende del producto | Solo para soporte y, si acaso, el dueño de la finca |
- DNS-01 no pide puertos abiertos [D1] y sirve para servidores no expuestos [D2]. Solo necesita salida a internet.
- **No ponga en la finca la llave de su DNS:** Let's Encrypt advierte que agrava un ataque [D2]; con una llave compartida, un cliente podría pedir certificados de otro. Use `acme-dns` en su máquina de nube, con `_acme-challenge` delegado por CNAME: cada credencial solo cambia su propio registro TXT [D3]. Existe el complemento de Caddy [D4]; hay que compilarlo con `xcaddy` [D5].
- **Renovar sin internet:** los certificados bajan de 90 a 64 días el 10-feb-2027 y a 45 el 16-feb-2028 [D6]. Caddy renueva cuando queda un tercio [D7]: margen de unos 21 días, luego 15. Reintenta hasta 30 días, con 1 día como máximo entre intentos [D1].
- **Si vence:** los celulares muestran error, y HSTS (que `helmet` pone por omisión) no deja saltárselo [I]. Remedio: compartir internet de un celular al servidor unos minutos. Hay que avisar desde que falten 14 días.
- **Routers que quitan respuestas privadas:** pfSense lo hace y permite exceptuar un dominio [D8]; dnsmasq tiene opciones equivalentes. **El registro local es obligatorio, no un arreglo:** resuelve el bloqueo y además, sin internet, el nombre público no se podría consultar.
- Dónde va: entrada estática en el router (en MikroTik hay que permitir consultas de la red; viene apagado [D9]) o, si el router no deja, un DNS pequeño en el servidor anunciado por DHCP. Sin DNS público secundario: algunos equipos lo usarían y fallarían [I].
- Android: «DNS privado» en Automático usa el DNS de la red [D10]; con un proveedor fijo, no [I]. Algunos pasan solos a datos móviles si el wifi no tiene internet [D11]: se apaga ese ajuste. Es configuración, no instalación.
- El nombre queda en registros públicos de certificados: que no lleve el del cliente. Límite: 50 certificados nuevos por dominio cada 7 días; las renovaciones no gastan ese cupo [D12].

**2. Sistema y equipo**
- **Exigir Linux para Arrancar, no para el cliente.** Docker Desktop no se admite en Windows Server y en Windows 10/11 pide Pro, Enterprise o Education para WSL 2 y Hyper-V [D13]. No lo recomiendo para producción.
  - Windows Server 2016 a 2025: máquina virtual Hyper-V con Ubuntu 22.04 o 24.04, con soporte de Microsoft [D14].
  - PC con Windows: mejor un mini-PC dedicado con Ubuntu; una PC de oficina se apaga, se suspende y se reinicia por actualizaciones.
  - Linux o Proxmox: Ubuntu directo o en máquina virtual. Docker admite 22.04, 24.04 y 26.04 LTS [D15]; la guía está probada en 22.04 [R].
- **Menor trabajo:** llevar el equipo ya preparado (o una máquina virtual exportada) y en la finca fijar solo IP, DNS y respaldo. Secretos nuevos por cliente, nunca clonados.
- **Mínimos:** el repositorio solo declara `mem_limit: 1g` para `app`. No hay medición de producción; una imagen vieja (hace 3 meses) pesa 361 MB. Propuesta [I], por medir: 2 núcleos, 4 GB (mejor 8), SSD de 256 GB. **No construir en la finca:** hoy la guía clona el código y compila allí; eso pide más memoria e internet y entrega el código fuente.
- **El disco lo deciden los respaldos:** cada paquete lleva todos los archivos y se guardan 14 diarios + 60 mensuales = hasta 74 copias completas [R]. Con 5 GB de fotos y PDF serían unos 370 GB, más el espacio temporal de cada respaldo.

**3. Fallas del lugar**
- **Apagón:** `unless-stopped` levanta los contenedores al volver la luz, salvo los detenidos a mano [D16]; si la luz se va durante «Actualizar» (con `app` detenida), `app` no vuelve sola. PostgreSQL advierte que muchos SSD tienen caché que se pierde sin corriente [D17]. UPS obligatorio con apagado ordenado (NUT), encendido automático en el BIOS y, si se puede, SSD con protección.
- **Reloj:** sin internet no hay hora de red. Pila del BIOS en buen estado y NTP del router si lo ofrece. El respaldo ya tolera marcas con fecha futura [R]; no vi un aviso de reloj desviado en la aplicación. Un reloj malo daña fechas contables, sesiones y certificados.
- **Disco lleno:** nada mide el espacio libre [R]. PostgreSQL y los respaldos comparten disco por omisión: separarlos y avisar al 80 % y al 90 %.
- **IP que cambia:** reserva DHCP o IP fija. Si cambia la red, se corrigen el DNS local y el público; el certificado no cambia, porque va por nombre.

**4. Respaldos**
- Ya hay [R]: paquete diario verificable, cifrado `age`, firma, marca `.destino-arrancar`, reintento cada hora y aviso dentro de la aplicación.
- **Falta un segundo destino:** solo se admite uno. Si es un USB conectado en la finca, la aplicación dirá «al día» aunque un robo o incendio se lleve todo.
- Propuesta: (a) USB o NAS siempre conectado; (b) copia fuera, subida de noche y reanudable. Con mal internet, dos USB que se turnan: uno siempre fuera de la finca, cambio semanal y aviso si el último cambio pasa de 8 días.
- USB en ext4, montado por UUID con `nofail`. Hoy, si se monta después de arrancar, hay que reiniciar `respaldo` [R], porque Docker monta con `rprivate`; `rslave` debería evitarlo [D18], por probar.
- `respaldo` está en una red sin salida [R]: la subida debe ir en otro servicio que solo lea lo ya cifrado.
- La llave privada: una copia el cliente y otra soporte, con acuerdo escrito. Si solo la tiene uno, el otro no puede recuperar los datos.

**5. Actualizar muchas instalaciones**
- Construir una vez, etiquetar (`2027.01.15`), probar y publicar `arrancar`, `arrancar-respaldo` y Caddy en un registro privado, fijados por huella (`sha256`). Cada servidor **descarga** con credencial de solo lectura propia; nadie entra desde afuera.
- Hoy no se puede: `migrar` y `sembrar` usan `pull_policy: never`, y Compose monta scripts y Caddyfile desde el código clonado [R]. Hace falta un paquete pequeño por versión con Compose, scripts y huellas.
- Una orden `arrancar actualizar`: revisa espacio, reloj y versión de origen; descarga **antes** de detener; respalda y verifica; migra; comprueba salud; deja constancia. Ventana acordada con el cliente, por anillos: prueba, una finca, el resto.
- **Vuelta atrás:** sin migraciones, imagen anterior. Con migraciones, restaurar el respaldo previo y perder lo registrado después [R]; por eso la orden decide antes de reabrir. Las migraciones van módulo por módulo, así que una falla puede dejar la base a medias [R]. A futuro, migraciones compatibles con la versión anterior (agregar primero, quitar en la siguiente).
- Sin internet: el mismo paquete en USB con `docker save` / `docker load`, firmado.
- Soporte: VPN solo en el servidor, con permiso del cliente y un usuario de soporte y contraseña distintos por instalación. **Límite real:** quien administra el servidor puede leer la base y el `.env`, y crear o cambiar usuarios de soporte. Debe decirlo el contrato.

**6. Qué necesita internet**
| Función | Sin internet |
|---|---|
| Uso diario en la red | Funciona con DNS local y certificado vigente |
| Tipo de cambio del Banguat | Falla la consulta y, al volver, la carga revisa los huecos [R]. Hoy está apagada por omisión; confirmar que se puede escribir a mano |
| Correo | Los mensajes esperan en la bandeja [R]; falta comprobar cuánto antes de darse por fallidos. En producción no admite un servidor de correo de la red interna [R] |
| WhatsApp y mapa | Son enlaces externos [R]: no abren |
| Certificado, actualizaciones, copia en la nube, hora, soporte remoto | Se detienen; el certificado tiene plazo |
- No encontré otras llamadas externas en el código (tampoco a un certificador FEL); fue una búsqueda de texto, no una prueba con la red cortada.
- El aviso «Sin conexión a internet…» usa `navigator.onLine` [R], que suele dar verdadero en una red local sin internet [D19]: no detecta que el servidor esté caído, y su texto confunde en una instalación local.

**7. Qué falta, en orden** (una sola imagen; nube y local cambian solo en `.env`)
1. Publicar imágenes con versión y huella; que Compose descargue en vez de construir.
2. Imagen de Caddy con `acmedns` y `MODO_TLS=publico|dns` en `.env`; montar `acme-dns` y ensayar con el entorno de pruebas de Let's Encrypt.
3. Guía «Servidor en la red del cliente»: IP fija, DNS local, Android, UPS, BIOS, Hyper-V. Hoy la guía exige un dominio que apunte al servidor.
4. Prueba piloto real: red sin internet, router que filtra, Android, apagón. Medir memoria y disco para fijar los mínimos.
5. Respaldo a dos destinos, con aviso separado de «copia local» y «copia fuera de la finca», y `rslave`.
6. Avisos de disco, vencimiento del certificado, reloj y versión instalada (mismo patrón de `/estado`).
7. Reducir el peso de los respaldos (archivos sin repetir entre copias).
8. `instalar.sh`: revisa requisitos, genera secretos y siembra soporte.
9. `arrancar actualizar` y `volver`, con versión en USB y prueba automática de ambos.
10. VPN de soporte y vigilante externo (solo versión, salud y fechas; ningún dato del negocio).
11. Indicador de conexión que consulte `/api/salud` y distinga «sin servidor» de «sin internet».
Para la primera finca con servidor propio: 1 a 6. Antes de la segunda: 8 a 10. El 7, antes de que crezcan las fotos.
**Depende del dueño:** el dominio, el registro privado y la máquina de nube (dinero), el acuerdo de acceso y llaves, y saber si la finca de referencia será local o nube.

**Fuentes.** D1 caddyserver.com/docs/automatic-https · D2 letsencrypt.org/docs/challenge-types · D3 github.com/joohoi/acme-dns · D4 github.com/caddy-dns/acmedns · D5 hub.docker.com/_/caddy · D6 letsencrypt.org/2026/10/07/64-day-certs y /upcoming-features · D7 caddyserver.com/docs/caddyfile/directives/tls · D8 docs.netgate.com (DNS rebinding) · D9 manual.mikrotik.com (ip/dns; visto en el buscador) · D10 developers.google.com/speed/public-dns/docs/using · D11 support.google.com/android (visto en el buscador; varía por marca) · D12 letsencrypt.org/docs/rate-limits · D13 docs.docker.com (Desktop en Windows) · D14 learn.microsoft.com (Ubuntu en Hyper-V) · D15 docs.docker.com/engine/install/ubuntu · D16 docs.docker.com (start-containers-automatically) · D17 postgresql.org/docs/16/wal-reliability.html · D18 docs.docker.com/engine/storage/bind-mounts · D19 developer.mozilla.org (Navigator.onLine)
**Archivos leídos** (en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`): `docs/INSTALACION.md`, `infra/docker-compose.yml`, `infra/Caddyfile`, `infra/.env.ejemplo`, `infra/respaldo/respaldo.sh`, `Dockerfile`, `servidor/src/principal.ts`, `cliente/src/modulos/core/componentes/IndicadorConexion.vue`.

## Seguridad

# Seguridad y control del negocio con el servidor del cliente (2026-12-28)

**En una línea:** quien administra la máquina puede leer y cambiar todo; ahí el sistema protege contra empleados, ladrones y extraños, no contra el dueño del servidor. El código, la licencia y la auditoría frente a él se defienden con contrato. Lo que sí debe impedirse es que un cliente comprometido abra la puerta a los demás.
Leí código, `infra/` y guías; no probé nada. **(I)** = inferencia mía, sin fuente leída.

## Qué puede hacer quien administra la máquina
| Acción | ¿Puede? | Qué se logra de verdad |
|---|---|---|
| Leer la base, los PDF y el `.env` | Sí. RLS no lo frena: tiene las claves de `postgres` y del dueño de la base, y los respaldos locales van sin cifrar | Nada técnico: PostgreSQL dice que, si no se confía en el administrador, hay que cifrar en el cliente [1], y eso impediría reportes y cálculos **(I)** |
| Cambiar o borrar auditoría y bitácora de soporte | Sí. `privilegios-restringidos.ts` solo limita a `arrancar_app` | Detectarlo, no impedirlo: huella encadenada enviada fuera de la máquina |
| Crearse un usuario de soporte, o reactivar o cambiar el nuestro | Sí (`sembrar` o SQL) | Nada; por eso soporte debe ser distinto en cada cliente |
| Restaurar un respaldo viejo para borrar hechos | Sí, y tiene la llave de firma en `.env` | Detectarlo con copias o huellas externas |
| Copiar el código | Sí. Hoy es peor: la guía hace `git clone` y entrega fuentes, historial y 199 archivos de `docs/` | Entregar solo imágenes. Reduce, no impide: la imagen lleva JavaScript legible |
| Quitar una licencia | Sí, editando el programa [2] | Solo contrato |

## Hallazgos
| # | Gravedad | Escenario | Corrección |
|---|---|---|---|
| S1 | Crítica | Misma contraseña de soporte, llave SSH o secreto en dos clientes: quien saca uno entra a todos | Usuario, contraseña al azar y **todos** los secretos de `.env` únicos por cliente, en un gestor |
| S2 | Crítica | Para tener HTTPS en la intranet se deja en el servidor la credencial del DNS: el cliente podría cambiar el dominio o emitir certificados de otros. Let's Encrypt advierte de ese riesgo [3] | Un nombre por cliente, **nunca comodín compartido**. Validar por DNS-01 (sirve sin exponer el servidor [3]) con credencial limitada a la zona `_acme-challenge` de ese cliente, delegada por CNAME |
| S3 | Alta | `git clone` y `build` en el servidor del cliente (arriba); una credencial del repositorio también quedaría ahí **(I)** | Construir en equipo propio; entregar imágenes por versión con huella firmada. `build: ..` y las órdenes de actualizar deben cambiar |
| S4 | Alta | Roban el equipo: base, respaldos locales y `.env` se leen | Cifrar el disco completo (LUKS): protege apagado, no encendido [1] |
| S5 | Alta | Soporte no tiene segundo factor (no lo hay en el código) y ve todas las empresas. Desactivarlo exige SQL | Soporte **desactivado entre visitas**; el segundo factor (F2) sigue después, como decidió el dueño, si no se publica a internet |
| S6 | Alta | Abrir puertos o usar un escritorio remoto permanente: entrada desde internet a la intranet | VPN de salida (abajo) |
| S7 | Alta | Sin internet unas semanas, el certificado vence. La app envía HSTS (helmet por omisión), así que el navegador no deja continuar **(I)**. Los certificados bajan a 64 días el 10-feb-2027 y a 45 el 16-feb-2028 [4] | Renovar a dos tercios de la vida [4], avisar con 15 días y tener un modo manual de cargarlo |
| S8 | Media | Wi-Fi compartida: HTTPS protege lo que viaja, pero visitas y equipos infectados alcanzan el servidor | Red de visitas aparte; solo 443 (y 80) para la red de trabajo; SSH solo por la VPN; clave del router cambiada. No instalar una autoridad propia en los celulares: si se filtra, permite suplantar otros sitios **(I)** |
| S9 | Media | Celular perdido: la sesión dura 30 días y se renueva con el uso | Bloqueo de pantalla obligatorio; al perderlo, desactivar al usuario. Valorar 7 días |
| S10 | Media | El respaldo externo admite **una** llave pública. Si la privada es solo nuestra, el cliente no recupera; si es solo suya y la pierde, nadie | Que la tenga el cliente y, si lo autoriza por escrito, un sobre sellado o segunda llave nuestra (`age` lo admite **(I)**; `respaldo.sh`, línea 204, hoy no) |

## Soporte y acceso remoto
- VPN tipo Tailscale o WireGuard: normalmente no exige abrir puertos en el router del cliente [5]; WireGuard propio pide un servidor público nuestro.
- **Una red por cliente**, o equipos compartidos: el equipo compartido recibe conexiones, pero no las inicia [6]. Así un cliente no llega a otro ni a la oficina.
- Servicio **apagado por omisión**: el cliente lo enciende, se anota quién, cuándo y por qué, y se apaga solo a las pocas horas. Se puede exigir reautenticación en cada conexión [7].
- Usuario del sistema propio de soporte, con llave protegida. Entrar por SSH permite ver la base sin dejar rastro en la bitácora de la app: decirlo en el contrato.

## Disco cifrado: hay que elegir
- **Clave al encender:** protege también si se llevan el equipo entero, pero tras cada apagón alguien debe escribirla.
- **Desbloqueo por chip (TPM):** arranca solo, pero protege sobre todo si se llevan solo el disco **(I)**. Guardar siempre la frase de recuperación.
- Recomiendo clave al encender si hay una persona fija en la finca; si no, TPM y equipo bajo llave. En ambos, batería (UPS) y copia externa fuera del edificio.

## Licencia y vencimiento
- **No hace falta para el primer cliente.** No poner bloqueo, apagado remoto ni «llamada a casa» obligatoria: se evita con facilidad, falla sin internet y podría parar la planilla.
- Más adelante, un archivo firmado (cliente, módulos, soporte hasta tal fecha), verificado sin internet. Al vencer: solo aviso y **sin actualizaciones ni soporte**. Nunca impide entrar, registrar, exportar ni respaldar. Eso respeta «ni entregar ni suspender».
- **Límite de esa decisión aquí:** en un pleito, quien tiene la máquina ya tiene los datos; no podemos impedirlo. Solo podemos no ayudar a ninguna parte, no entrar y conservar lo que ya tengamos. Debe agregarse a `propuesta-devolver-una-cuenta.md`.

## Qué va por contrato (lo revisa un abogado)
Licencia de uso sin copiar, revender ni modificar; confidencialidad; quién responde por el equipo, respaldos, parches y daños si el cliente toca la base; que esa auditoría no prueba nada frente a quien administra el servidor; permiso y registro del acceso de soporte; datos del cliente siempre suyos y exportables; qué pasa al terminar o en pleito. En Guatemala el derecho de autor no depende del registro, que es declarativo [8]; conviene valorar inscribir el programa. No leí los artículos de la ley sobre programas.

## Obligatorio antes de instalar el primero
1. Contrato firmado con esos puntos.
2. Secretos y usuario de soporte únicos (S1), y soporte desactivado al terminar.
3. HTTPS de intranet sin credencial amplia de DNS (S2), con aviso de vencimiento (S7). Requiere programar: la imagen `caddy:2-alpine` no trae proveedores de DNS **(I)** y el `Caddyfile` no lo contempla.
4. Entrega por imágenes, sin repositorio (S3).
5. Disco cifrado, UPS, equipo bajo llave y Wi-Fi separada (S4, S8).
6. Copia externa cifrada, llave privada guardada según lo acordado y **una restauración ensayada en ese equipo** (S10).
7. Acceso remoto por VPN apagada por omisión, o soporte solo presencial (S6).

**Puede esperar:** segundo factor de soporte, botón del cliente para autorizar soporte, archivo de licencia, huella externa de la auditoría, varias llaves de respaldo y sesión más corta. **En la nube nuestra** cambian dos cosas: el control es nuestro, y el segundo factor sube a prioritario porque la entrada queda en internet.

## Preguntas para el dueño
1. ¿Quién guarda la llave de los respaldos? Recomiendo el cliente, y nosotros una copia sellada solo si lo autoriza.
2. ¿Clave al encender o arranque automático? Depende de los apagones y de quién esté en la finca.
3. ¿Acepta que en servidor propio la licencia sea solo contrato y actualizaciones? Recomiendo que sí.
4. ¿Quién administra el equipo: el cliente, su técnico o usted? Define quién responde.

**Fuentes:** [1] postgresql.org/docs/16/encryption-options.html · [2] cwe.mitre.org/data/definitions/602 (principio análogo) y docs.licensegate.io/security-considerations, leídas en el resumen del buscador · [3] letsencrypt.org/docs/challenge-types · [4] letsencrypt.org/2025/12/02/from-90-to-45 (resumen) · [5] tailscale.com/kb/1082/firewall-ports (resumen) · [6] tailscale.com/kb/1084/sharing · [7] tailscale.com/kb/1193/tailscale-ssh · [8] wipo.int/wipolex/es/text/493788, reglamento, arts. 3, 11 y 12.
**Código** (en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`): `infra/docker-compose.yml`, `infra/Caddyfile`, `infra/respaldo/respaldo.sh`, `docs/INSTALACION.md`, `Dockerfile`, `servidor/src/aplicacion.ts`, `servidor/src/configuracion.ts`, `servidor/src/modulos/core/base-datos/privilegios-restringidos.ts`.

## Campo

**Veredicto: correcto con ajustes.** El servidor en la finca es viable si hay oficina con luz y alguien que lo cuide. No resuelve el campo ni a los de lejos. Para finca pequeña o mediana recomiendo la nube por omisión y el servidor propio como opción con requisitos.

**Lo que sé (repositorio y fuentes)**
- La app exige conexión al servidor, no a internet: con servidor local y Wi-Fi, la oficina sigue trabajando aunque se caiga el internet. Es su ventaja real.
- La instalación de hoy pide un dominio que apunte al servidor y puertos 80 y 443 (`docs/INSTALACION.md`, `infra/Caddyfile`). Así como está no sirve para una intranet cerrada: falta resolver el certificado que acepten los celulares.
- Ya existe la hoja semanal en blanco, con la gente en el orden de la pantalla (`/planilla/dia/hoja`, PL-DIA-12). «Regla y hoja de papel sin señal» sigue en la lista del primer cliente, entre lo que no lleva código.
- El aviso de respaldo no llega si el servidor está caído, y la guía pide mantenimiento mensual por consola. Eso no lo hace el personal de una finca.
- El 95 % de la población vive con cobertura móvil, pero el 49 % no usa internet (GSMA, citado por [E&N, ago. 2026](https://www.revistaeyn.com/empresasymanagement/dilema-digital-en-guatemala-mas-redes-5g-pero-millones-aun-no-se-conectan-PP31850395)). Es dato nacional: no dice si hay señal dentro de la siembra.
- No encontré cifra oficial de fincas con servidor propio ni de horas de corte rural.

**Lo que supongo (criterio de campo; confirmar con cada finca)**

| Quién | Dónde está | Servidor en la finca | Nube |
|---|---|---|---|
| Planillero u oficina | Casco | Bien, aun sin internet | Depende del internet; tener datos móviles de reserva |
| Bodeguero | Bodega, a menudo sin Wi-Fi | Wi-Fi o cable hasta allí | Datos o Wi-Fi |
| Caporal | Campo, con o sin señal | Solo donde llegue el Wi-Fi, o con VPN | Donde haya señal |
| Dueño | Pueblo, capital o de viaje | No entra sin VPN o acceso publicado | Entra directo |
| Contador externo | Su oficina, con varios clientes | Igual; una VPN por cliente le estorba | Entra directo |

**Caporal sin señal, en orden de preferencia**
1. **Papel y pasarlo el mismo día** (buena práctica): anota en la hoja y la pasa él en el casco, o la oficina por él. Sirve con cualquier servidor. Regla: antes del día siguiente y nunca el día de pago; la hoja firmada se archiva.
2. **Wi-Fi donde se pasa lista o se entrega la tarea** (casco, bodega, galera de curado): barato y suficiente. No intentar cubrir la siembra.
3. **Datos móviles con VPN:** para dueño, contador y quizá un caporal con teléfono de la finca. No para todos: se apaga, gasta saldo y nadie sabe arreglarla. Necesita internet estable en la finca.

**Servidor propio, luz y quien lo cuide**
- Pequeña: casi nunca; hay celular y quizá una computadora. Mediana: suele haber computadora de oficina, que a veces llaman «servidor», pero rara vez un equipo dedicado con técnico. Grande o agroexportadora: sí es común. Si el dueño ya vio servidores en sus fincas, su dato vale más que mi suposición; conviene preguntar qué equipo es.
- La luz rural falla más en época de lluvia. Mínimo para aceptar servidor propio: equipo dedicado, UPS que también alimente el router y el Wi-Fi, protección contra rayos, lugar cerrado sin polvo ni calor, copia fuera de la finca, un responsable con nombre y acceso remoto de soporte autorizado.

**Preguntas para el representante:** (1) ¿Qué se ofrece primero? Recomiendo nube, y local solo si cumple el mínimo. (2) ¿Quién mantiene el servidor local? Recomiendo soporte de Arrancar, con cuota y acceso remoto pactado. (3) En el alta, preguntar: ¿dónde hay señal?, ¿qué equipo tienen?, ¿cuántas veces se va la luz?, ¿quién entra desde fuera?
