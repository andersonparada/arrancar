# Arrancar — Plan y decisiones

Documento vivo: aquí se registra lo acordado, lo que está en curso y lo que falta
planificar. Se actualiza en cada iteración (ver la bitácora al final).

## 1. Visión

Sistema administrativo y contable para empresas de Guatemala **de cualquier rubro**
(una concretera, una lotificadora, un comercio, un rancho…): dinero, compras, cuentas
por pagar y cobrar, inventario, maquinaria, trabajadores, clientes y proveedores, con un
panel de recordatorios diarios. Los módulos generales no asumen un rubro ni un régimen
fiscal (sirven a cualquier régimen de IVA e ISR, sea o no agente de retención); lo propio
de un rubro va en **módulos de rubro** activables (Ganado, Siembras…). Decisión del usuario
del 2026-10-05; nació para ranchos ganaderos y parcelas.

- Aplicación web instalable (PWA). **Solo funciona con internet**: el service
  worker guarda la estructura de la app, nunca los datos.
- Multiempresa: una cuenta tiene varias empresas; nadie ve los datos de otra
  cuenta. Un usuario puede tener acceso a 1 o N empresas.
- Pensada como **SaaS** (venderla a empresas de cualquier rubro) y también para instalarse
  en un servidor dedicado de un cliente.
- País: **Guatemala** (quetzales, con cuentas en dólares; NIT; FEL de la SAT).

## 2. Tecnologías

| Parte             | Elección                                                                      |
| ----------------- | ----------------------------------------------------------------------------- |
| Base de datos     | PostgreSQL 16                                                                 |
| Backend           | Node.js 22 + TypeScript + Fastify 5 + Drizzle ORM + Zod                       |
| Frontend          | Vue 3 + Vite + Tailwind 4 + Pinia + vue-router, PWA con vite-plugin-pwa       |
| Despliegue        | Docker Compose: Caddy (HTTPS automático) + app + PostgreSQL + respaldo diario |
| Servidor objetivo | VPS de 4–6 USD/mes (1–2 GB de RAM)                                            |
| Desarrollo        | WSL Ubuntu 22.04, PostgreSQL en Docker (5433; el de pruebas, en memoria, 5434) |

## 3. Arquitectura

### 3.1 Módulos

- Cada módulo vive en `servidor/src/modulos/<clave>/` y `cliente/src/modulos/<clave>/`.
- Carpetas por tipo: `esquemas/`, `migraciones/`, `repositorios/`, `servicios/`,
  `controladores/`, `rutas/`, `validaciones/`, `eventos/`, `estados/`.
- Todo módulo declara un `modulo.ts` (`DefinicionModulo`): clave, nombre,
  dependencias (`dependeDe`), permisos, recursos con alcance, configuración y rutas.
- Lo que usan todos los módulos va en **core**.
- Los módulos se **activan por cuenta** (SaaS). Un módulo solo se activa si sus
  dependencias están activas (p. ej. _Caja chica_ depende de _Bancos_); no se
  desactiva si otro activo depende de él. No hay submódulos: cada cosa es un
  módulo con indicador de dependencia.
- Los módulos no se llaman entre sí: se comunican con **eventos de dominio**
  (patrón Observer, `core/eventos/bus-eventos.ts`). Si el módulo que escucha no
  está activo, el que publica sigue funcionando.

### 3.2 Base de datos

- **Un esquema de PostgreSQL por módulo** (`core.usuarios`, `bancos.cuentas`,
  `contabilidad.cuentas`…): evita choques de nombres entre módulos.
- **Migraciones por módulo** en `modulos/<clave>/migraciones`, con su propia
  tabla de control (`drizzle.migraciones_<clave>`). Se aplican en orden de
  dependencias (core primero).
  - Generar: `npm run bd:generar -- <modulo> <nombre>` (con `--custom` para datos).
  - Aplicar: `npm run bd:migrar`.
- Dos roles de PostgreSQL: `arrancar` (dueño, solo migraciones) y
  `arrancar_app` (la aplicación, sin privilegios; las políticas RLS se aplican).
- Dinero en `numeric(14,2)`; en la API viaja como texto para no perder precisión.
- **Llaves foráneas entre esquemas (decisión del usuario, 2026-09-29):** una
  instalación crea las tablas de **todos** los módulos, se usen o no, así que una
  tabla puede apuntar con llave foránea (e índice) a la de otro módulo, siempre que
  ese módulo esté en su `dependeDe` (el migrador ya aplica en ese orden y una prueba
  lo comprueba). Da integridad en la base; la velocidad la dan los índices de esas
  columnas. El código solo importa los `*.tablas.js` del otro módulo y solo desde su
  `infraestructura/` (leer y referenciar; escribir en esas tablas solo lo hace su
  módulo). Una referencia a «un documento de cualquier módulo» (p. ej.
  `bancos.movimientos.documento_de_origen_id`) no puede llevar llave. La llave no
  sustituye la comprobación con RLS: PostgreSQL la revisa sin políticas.

### 3.3 Multiempresa y acceso a datos (a nivel de base de datos)

- Jerarquía: **Plataforma → Cuenta (suscriptor) → Empresas → Usuarios con permisos por cuenta y acceso por empresa**
  (`core.empresa_usuarios` solo dice en qué empresas entra; roles y permisos directos son de la cuenta).
- Cada petición corre en `ejecutarEnEmpresa(...)`, que fija `app.empresa_id`,
  `app.usuario_id`, `app.alcance_total`, `app.alcance_para_asignar` y `app.sin_asignar_al_crear`
  en la transacción.
- **Aislamiento por empresa**: toda tabla de negocio lleva `empresa_id` y la
  política `politicaPorEmpresa()`. PostgreSQL oculta filas de otras empresas aunque
  el código olvide filtrar (probado en `aislamiento-empresas.prueba.ts`).
- **Superacceso** (soporte): puede entrar a cualquier empresa; cada entrada a una
  empresa ajena queda en `core.bitacora_superacceso`. El usuario de soporte de
  cada instalación se llama `supergod`.

### 3.4 Usuarios e inicio de sesión

- Se inicia sesión con **nombre de usuario** (no con correo). El correo es
  opcional y solo sirve para enviar informes.
- El nombre de usuario lleva **solo letras** (a–z, de 3 a 30), es único en todo
  el servidor y **se genera a partir del nombre**, en este orden:
  1. Inicial del primer nombre + primer apellido: Juan López → `jlopez`.
  2. Si existe: iniciales de ambos nombres + primer apellido + inicial del
     segundo: Anderson Magdiel Parada Alvizures → `amparadaa`.
  3. Si también existe: variantes con más letras (`amparadaalvizures`,
     `andersonparada`…). Si todas están ocupadas, se escribe a mano.
- Se ignoran tildes (la ñ se convierte en n) y partículas como "de", "del", "la" o "los".
- Nombres y apellidos se guardan por separado (`core.usuarios.nombres`, `.apellidos`).
- Un dueño no puede "adoptar" un usuario de otra cuenta escribiendo su nombre.
  Solo soporte, al dar de alta una cuenta, puede reutilizar un usuario existente
  como propietario.
- Código: `core/utilidades/nombre-usuario.ts` (con pruebas) y
  `core/servicios/nombre-usuario.servicio.ts`.

### 3.5 Permisos (tres niveles)

**Principio (decisión del usuario, 2026-09-29):** toda acción importante exige un
**permiso**; lo que decide es el permiso, nunca el nombre ni el tipo del rol. Un rol
solo es un conjunto de permisos (`core.rol_permisos`: rol + clave). Por recurso hay
cuatro permisos básicos (`<modulo>.<plural>.ver`, `.crear`, `.editar`, `.eliminar`;
inactivar y reactivar van con `editar`) y las acciones especiales llevan el suyo en la
misma tabla (`.aprobar`, `.rechazar`, `.anular`, `.autorizar`, `.emitir`, `.importar`,
`.exportar`, `.reabrir`…). El permiso `gestionar`, que juntaba crear, editar e
inactivar/eliminar, se reemplaza por `crear` + `editar` + `eliminar` con una migración
que se los da a los roles que tenían `gestionar` (nadie pierde nada). Ninguna regla
dice «solo roles de acceso total»: `soloAccesoTotal` se elimina y
`empresas.carga-inicial.reabrir` pasa a ser un permiso asignable como cualquier otro.
El **acceso total** de un rol solo significa «todos los permisos asignables», y
`soloSuperacceso` se mantiene para la configuración de la instalación (no es de la
cuenta).

1. **Pantalla / módulo**: p. ej. `bancos.cuentas.administrar`.
2. **Acción / botón**: p. ej. `bancos.pagos.registrar`, `bancos.cheques.emitir`.
   El servidor valida con `proteger({ permiso })` y el cliente oculta el botón con
   `v-permiso`.
3. **Datos (alcance por registro)**: qué registros concretos puede usar el
   usuario (p. ej. solo las cuentas bancarias 1 y 3).
   - El módulo declara `recursosConAlcance` con un `AlcanceDeRegistros` y protege
     sus tablas con las políticas RLS restrictivas de `core/base-datos/alcance.ts`.
   - Las asignaciones viven en la tabla `<esquema>.accesos_a_<plural>` del propio
     módulo (`core.accesos_datos` se eliminó; ver
     `docs/modulos/diseno-accesos-por-modulo.md`).
   - Con el permiso "ver todos" del recurso, o con un rol de acceso total, se
     ven todos los registros.
   - **Ventana de asignación:** quien tiene el `permisoAsignar` del recurso ve todos
     los registros **solo** en los casos de uso que arman su operador con
     `operadorParaAsignar` (fija `app.alcance_para_asignar`): abre la lectura de la
     tabla protegida y la escritura de su tabla de accesos, nunca cambiar ni eliminar
     registros. Importar desde Excel no asigna al que importa (`sinAsignarAlCrear`).
   - Tener acceso a los datos de una cuenta **no** da acceso a las pantallas de
     administración (eso es el nivel 1).
   - Probado en `alcance-datos.prueba.ts`.

Roles por cuenta; un usuario puede tener varios roles y además permisos directos
(`core.usuario_roles`, `core.usuario_permisos`): los permisos efectivos son la unión,
válida en todas las empresas donde es miembro (`core.empresa_usuarios`, que ya no lleva
rol). El rol con **acceso total** recibe también los permisos de módulos que se activen
después. Siempre debe quedar al menos un rol con acceso total.

**Regla para migraciones de permisos:** «quien tenía X recibe Y» se escribe para
`core.rol_permisos` **y** `core.usuario_permisos` (con `(cuenta_id, usuario_id)`), y un
permiso que se elimina se borra de las dos.

Un permiso puede declararse `soloSuperacceso: true` (ver `DefinicionPermiso`): es
configuración de servidor/instalación, así que **solo** lo recibe el superacceso
(soporte); ningún rol de cuenta lo recibe, ni siquiera uno con acceso total o al
que se lo hayan asignado a mano, y el catálogo de permisos asignables (API y
pantalla de roles) no lo ofrece. Es el caso de `configuracion.ver` y
`configuracion.gestionar` (sección 3.6): la configuración la ve y la cambia solo
soporte, no el rol Propietario.

### 3.6 Configuración por niveles

Para que un cliente (o un servidor dedicado) tenga un comportamiento distinto sin
afectar a los demás. Orden de prioridad (gana el más específico):

1. **Empresa** (base de datos)
2. **Cuenta** (base de datos)
3. **Instalación**: archivo JSON propio de cada servidor, fuera del repositorio.
4. **Valor por defecto** declarado por el módulo.

Cada módulo declara sus variables (clave, descripción, esquema Zod, valor por
defecto, niveles permitidos). Cuando el comportamiento cambia de verdad, el
módulo elige una estrategia según la variable (patrón Strategy).
**Estado:** implementado en el core (ver sección 5). El nivel de instalación
tiene dos fuentes: lo que soporte guarda desde el panel (en `core.configuraciones`,
con prioridad) y el archivo JSON del servidor.

### 3.7 Apariencia por instalación

Cada servidor puede tener su propia identidad, sin afectar a las cuentas:
nombre de la aplicación, **logo** y **colores del menú, encabezados e inicio de
sesión** (color principal y de acento). Botones, avisos y formularios conservan
su color para que la app se entienda igual en todas las instalaciones.

- Panel **Soporte → Apariencia** (solo superacceso): vista previa en vivo,
  paletas sugeridas, colores sugeridos a partir del logo y aviso si el acento no
  contrasta.
- El texto sobre el color principal se elige solo (blanco u oscuro) según el
  contraste WCAG.
- `GET /api/apariencia` es público para que la pantalla de inicio de sesión ya
  salga con la marca. El logo se guarda como PNG de 512 px en
  `almacenamiento/instalacion/`.
- El navegador guarda la última apariencia para aplicarla sin parpadeo.
- Límite conocido: el ícono de la app instalada (PWA) se genera al compilar desde
  `cliente/public/logo.svg`; para cambiarlo por instalación hay que reemplazar
  ese archivo y recompilar la imagen.

### 3.8 Patrones (guía: refactoring.guru)

| Necesidad                                                                     | Patrón                   | Dónde                                     |
| ----------------------------------------------------------------------------- | ------------------------ | ----------------------------------------- |
| Verificación de cada petición (sesión → empresa → módulo → permiso)           | Chain of Responsibility  | `core/http/guardias.ts`                   |
| Alta de un suscriptor (cuenta + empresa + rol + usuario + módulos)            | Facade                   | `core/servicios/alta-cuenta.servicio.ts`  |
| Dónde se guardan los archivos (disco hoy, S3/R2 mañana)                       | Strategy                 | `core/almacenamiento/almacenamiento.ts`   |
| Comunicación entre módulos, después de confirmar                              | Observer                 | `core/eventos/bus-eventos.ts`             |
| Comunicación entre módulos, dentro de la misma transacción (órdenes y avisos) | Mediator                 | `core/mediador`                           |
| Registro único de módulos                                                     | Singleton                | `core/modulos-sistema/registro-global.ts` |
| Estados (siembra, animal, préstamo, tarea)                                    | State                    | pendiente                                 |
| Frecuencia de recordatorios                                                   | Strategy                 | pendiente                                 |
| Canales de notificación (push, correo, WhatsApp) y certificadores FEL         | Factory Method + Adapter | pendiente                                 |
| Reportes de rentabilidad                                                      | Template Method          | pendiente                                 |
| Terrenos (finca → potrero → parcela)                                          | Composite                | pendiente                                 |
| Duplicar siembra o plan sanitario                                             | Prototype                | pendiente                                 |

### 3.9 Convenciones de código

- Todo en español: nombres, mensajes y documentación.
- TSDoc en funciones públicas; sin comentarios que no aporten.
- Controladores delgados; reglas en servicios; SQL en repositorios.
- Validación de entrada con Zod en `validaciones/`.
- Respuestas de error uniformes: `{ error: { codigo, mensaje, detalles } }`.

### 3.10 Llave de secretos del correo (`CLAVE_SECRETOS`)

El envío de correo (aviso de pago al proveedor) guarda la contraseña del servidor SMTP cifrada en la base con
AES-256-GCM; la llave vive solo en el entorno, fuera de la base y de los respaldos. Pasos en producción:

1. Genérela una sola vez: `openssl rand -base64 32`, y póngala en `CLAVE_SECRETOS` de `infra/.env`
   (`docker-compose.yml` la pasa al contenedor `app`, igual que `CLAVE_SECRETOS_ANTERIOR`).
2. **Respáldela aparte** (gestor de contraseñas), nunca junto al respaldo de la base: quien tenga ambos lee la
   contraseña SMTP. Si se pierde no se pierde otro dato: Soporte vuelve a escribir la contraseña SMTP.
3. Sin ella la app arranca con el correo apagado; si ya hay un servidor guardado, lo dice como **error** en el registro
   (`docker compose logs app`) y los correos esperan en la bandeja.
4. Para rotarla: la vieja a `CLAVE_SECRETOS_ANTERIOR`, la nueva a `CLAVE_SECRETOS`, reiniciar y probar el servidor
   desde Soporte (se vuelve a cifrar con la vigente); después se borra `CLAVE_SECRETOS_ANTERIOR`.
5. Con la llave puesta, al arrancar se comprueba que abra la contraseña guardada; si no la abre (llave equivocada o rotada
   sin `CLAVE_SECRETOS_ANTERIOR`), el registro lo dice como **error** sin mostrar el secreto, y los envíos fallan.

### 3.11 Ayuda dentro de la app

Diseño aprobado por el dueño el 2026-12-15: `docs/modulos/diseno-ayuda.md` (pasos AY-0 a AY-10 en adelante).
Decisiones que rigen todo el código de ayuda:

- Cuatro piezas: guía «Primeros pasos» en Inicio, botón «¿Cómo se usa?» en cada pantalla, estados vacíos con el
  siguiente paso y ayuda ampliada en campos difíciles. Empieza por «Configurar la empresa».
- **El servidor solo dice «hecho / no hecho / desconocido» por clave de paso** (`GET /api/puesta-en-marcha`, solo
  lectura, con los permisos del usuario); **los textos viven en el cliente** (`<m>/ayuda.ts`), sin ayuda editable.
- Cada módulo aporta su ayuda sin importar a otros: `puestaEnMarcha` en el `modulo.ts` del servidor y
  `primerosPasos` en el del cliente, como `valoresDeSesion` y `secciones`.
- La ayuda solo ofrece lo que el usuario puede abrir (`sesion.puede()` y `sesion.moduloActivo()`); lo que hace
  soporte se dice así, con el contacto `core.ayuda.contacto_de_soporte`. La guía depende de los permisos, no del
  tipo de rol.
- Ocultar y omitir pasos son preferencias del usuario en `localStorage`; el servidor nunca confía en «omitido».
- Todo texto fiscal lo valida `contador-guatemala` (todo régimen, sin suponer agente retenedor), los de cada rubro
  su especialista, y cada frase que describe la app se comprueba contra el código y en el navegador.
- Condiciones de seguridad S-1 a S-13 (`diseno-ayuda.md` §3.4): obligatorias en AY-1 a AY-4, AY-7 y AY-9.
- La ayuda no tapa defectos: lo que confunde por un error se corrige aparte (AY-7, AY-7b).
- **Pendiente, fuera de este diseño (no frena ningún paso AY):** dónde vive el régimen de una empresa sin Libro de compras. Lo planifican `arquitecto-de-datos` y `contador-guatemala` antes de que una empresa sin ese módulo use Ventas o Inventarios con un régimen distinto del general; recomendado: pasar las vigencias fiscales (tipo de persona, régimen de IVA e ISR, agente de retención) a `empresas` o core, conservando vigencias y `foto_fiscal`. Pasa por la aprobación del dueño. Entre tanto, AY-6 muestra un paso informativo (`diseno-ayuda.md` §6). **Se suma (2026-12-21, AY-6, P3):** hoy cada módulo supone un régimen distinto cuando faltan los datos fiscales (Inventarios el general y avisa; Cuentas por cobrar, Ventas y Ganadería suponen «no es el general» y no avisan; Multimoneda recibe `null`). Es un defecto, no una variable: `arquitecto-de-datos` con `contador-guatemala` unifican el supuesto y el aviso en todos los módulos, antes de vender a una empresa sin Libro de compras y sin cambiar ningún documento ni reporte ya registrado. **Se suma (2026-12-21, tercera revisión de AY-6):** las pantallas que calculan IVA sin datos fiscales (Cuentas por cobrar y Ventas, Ganadería) muestran el mismo aviso siempre, sin depender de `core.ayuda.mostrar_primeros_pasos` ni de que la guía aparezca; el paso informativo y el aviso P6 de la guía ya están conectados en AY-6.

## 4. Estado de los módulos

| Módulo                                      | Estado                   | Notas                                                   |
| ------------------------------------------- | ------------------------ | ------------------------------------------------------- |
| **core**                                    | En construcción (fase 1) | Ver sección 5                                           |
| **empresas**                                | En construcción (fase 1) | Datos generales de ranchos y parcelas. Esencial.        |
| **terceros** (se muestra como **Clientes**) | En arquitectura limpia   | Clientes y proveedores; ver `docs/modulos/terceros.md`. |
| Resto                                       | **Por planificar**       | Ver sección 6. No se programa nada hasta acordarlo.     |

## 5. Fase 1 — Core (en curso)

Hecho:

- [x] Estructura del monorepo (servidor + cliente), PostgreSQL en Docker.
- [x] Esquema `core`: cuentas, módulos por cuenta, usuarios, sesiones, roles,
      permisos por rol, empresas, accesos usuario-empresa, monedas (GTQ, USD),
      archivos, accesos a datos, bitácora de superacceso.
- [x] Migraciones por módulo y esquemas por módulo.
- [x] Sesión con cookie HttpOnly (token aleatorio; en la base solo su hash SHA-256),
      contraseñas con Argon2id, límite de intentos de inicio de sesión.
- [x] Guardias por petición, verificación de origen (CSRF), cabeceras de seguridad.
- [x] RLS por empresa y alcance por registro, con pruebas contra PostgreSQL.
- [x] Registro de módulos con dependencias.
- [x] Plataforma (superacceso): alta de cuentas, activar o desactivar módulos, bitácora.
- [x] Usuarios y roles de la cuenta.
- [x] Subida de imágenes: se reducen y se convierten a WebP, con miniatura.
- [x] Validación de NIT guatemalteco (dígito verificador).
- [x] Empresas: listar, crear, editar (solo las que el usuario tiene asignadas).
- [x] Configuración por niveles: tabla `core.configuraciones`, archivo de
      instalación validado al arrancar, API y pantalla. Variables del core:
      `core.interfaz.nombre_aplicacion` y `core.regional.zona_horaria`.
- [x] Frontend del core: inicio de sesión, elegir empresa, menú según módulos y
      permisos, directiva `v-permiso`, empresas, usuarios, roles, configuración,
      plataforma (cuentas, módulos, bitácora). Modo claro y oscuro, adaptado a celular.
- [x] PWA instalable: manifiesto, íconos generados desde `cliente/public/logo.svg`,
      service worker que solo guarda la estructura de la app.
- [x] Docker de producción (Caddy + app + PostgreSQL + respaldo diario), probado:
      la app usa unos 72 MB de RAM. El tope de **20 MB por solicitud** (toda la instalación) está en
      `infra/Caddyfile` (`request_body { max_size 20MB }`); al pasarse responde 413 con el mensaje en el formato de la API.
- [x] `CLAUDE.md` del proyecto.
- [x] `app.cuenta_id` en `ejecutarEnEmpresa` (se fija junto a `app.empresa_id`, a partir
      de `cuentaId` en `ContextoEmpresa`) y `politicaPorCuenta()` en `columnas.ts`, para
      tablas compartidas por todas las empresas de una cuenta (usado por `terceros`).
- [x] Catálogo de departamentos y municipios de Guatemala (`core.departamentos`,
      `core.municipios`, códigos oficiales del INE) con rutas de solo lectura
      `GET /api/geografia/departamentos` y `GET /api/geografia/departamentos/:codigo/municipios`.
- [x] Validación de DPI (CUI) guatemalteco (`core/utilidades/dpi.ts`, `dpiOpcional`
      en `validaciones/comunes`), junto a la de NIT.

Pendiente en esta fase:

- [ ] Guía de instalación paso a paso en un VPS (`docs/INSTALACION.md`). Debe incluir: revisar los ciclos de Cultivos rellenados por la migración `0039` si el archivo de la instalación fijaba `coproducto_aparte`, `subproducto_aparte` o `sin_produccion_esperada` (respuesta del 2026-12-21).
- [ ] Lint y formato (ESLint + Prettier).
- [ ] Pruebas de API de las rutas del core (inyección con `app.inject`).
- [ ] Cambio de contraseña propia y perfil del usuario.
- [ ] Revisar con el usuario: roles sugeridos de fábrica, datos de la empresa para
      la FEL, política de contraseñas.

### Respaldos y copia fuera del servidor

El contenedor `respaldo` (`infra/respaldo.sh`) hace cada día un `pg_dump` y un
`tar.gz` de las fotos en `infra/respaldos/`:

- **Diarios**: se conservan `DIAS_RETENCION` días (14 por omisión).
- **Mensuales**: el respaldo del día 1 de cada mes (si ese día no se hizo, el primero
  del mes) se copia a `infra/respaldos/mensuales/` y se conserva
  `MESES_RETENCION_MENSUAL` meses (60 = 5 años, por omisión). Sirven para recuperarse
  de un desastre y como evidencia histórica; la auditoría de la app se conserva
  además 60 meses como mínimo en la base (`core.depurar_auditoria`), salvo los recursos de
  `core.recursos_de_auditoria_permanente`, que se conservan mientras exista la empresa.

Ambas variables van en `infra/.env` (ver `infra/.env.ejemplo`). **Un respaldo que solo
está en el servidor no sirve si el servidor se pierde**, así que los archivos deben
copiarse fuera. Lo mínimo es copiar `mensuales/` cada mes (los diarios, si se puede):

1. **Otro servidor de la red o VPS**, con `rsync` desde una tarea programada (cron)
   del anfitrión: `rsync -a --ignore-existing /ruta/infra/respaldos/mensuales/ usuario@otro-servidor:/copias/arrancar/`.
   Sin `--delete`, para que la copia externa conserve lo que el servidor ya depuró.
2. **Un disco externo o una carpeta de red** en la oficina: mismo `rsync` hacia el
   punto de montaje, o copiar la carpeta a mano cada mes.
3. **Un drive en la nube** (S3/R2, Drive, etc.) con `rclone copy /ruta/infra/respaldos/mensuales remoto:arrancar`
   desde cron; desde ahí el usuario los descarga y los graba en disco.

Cada cierto tiempo hay que **probar una restauración**
(`pg_restore -d <base> archivo.dump`) y comprobar que la copia externa abre.

**Nunca restaure con `--no-privileges` ni `-x`**: las funciones que corren como el dueño quedarían abiertas a cualquiera y la
aplicación perdería sus permisos. El rol `arrancar_app` debe existir antes de restaurar. **Después de restaurar, corra el
migrador antes de abrir la app** (el contenedor `app` lo hace al arrancar; `docs/modulos/diseno-rls-de-core.md`, R-6 §7).

**Restaurar solo los datos** en una base ya migrada (no un `pg_restore` completo) hace correr los disparadores: por
ejemplo `cuentas_por_cobrar.preparar_empresa` crearía la fila de funciones y la caja directa antes del `COPY` y este
chocaría con su llave primaria. Se hace como dueño de la base y con `pg_restore --data-only --disable-triggers`, o se
usa la restauración completa, que crea los disparadores después de cargar los datos.

La ubicación elegida por cliente queda pendiente de decidir con el usuario.

**Antes de restaurar una base más vieja que los archivos**, apague la limpieza de archivos
sueltos (`DEPURAR_HUERFANOS=false` y reinicie la app): una base vieja no conoce los archivos
nuevos y la tarea diaria los tomaría por huérfanos y los borraría. Vuelva a encenderla cuando
la restauración haya terminado y los archivos y la base coincidan.

## 6. Ideas por planificar (no programar todavía)

**Orden y detalle actualizados en `docs/HOJA-DE-RUTA.md`** (2026-09-28). Cómo quedó la
última sesión y qué sigue: `docs/DONDE-QUEDAMOS.md`.

Notas recogidas en las conversaciones. Cada módulo se planifica en detalle antes
de programarlo.

- **Ayuda dentro de la app** (**aprobado** por el dueño, 2026-12-15): guía «Primeros pasos» en Inicio, botón
  «¿Cómo se usa?» en cada pantalla, estados vacíos y ayuda de campos; empieza por «Configurar la empresa». Diseño
  y pasos AY-0 a AY-10+ en `docs/modulos/diseno-ayuda.md`.

- **Moneda extranjera**: habilita monedas distintas de la base y los tipos de
  cambio. Sin él todo funciona en GTQ.
- **Bancos**: catálogo de bancos (Banrural, BI, G&T…); un banco puede tener varias
  cuentas con distinta moneda (las cuentas en USD requieren _Moneda extranjera_).
  Alcance por usuario sobre las cuentas.
- **Caja chica**, **Cuentas por pagar**, **Cuentas por cobrar**, **Anticipos por
  liquidar**: módulos separados que dependen de _Bancos_. Segregación de funciones
  (registrar, aprobar y pagar) y permisos por botón (pagar, emitir cheque, emitir nota).
- **Contabilidad** (futuro): guarda sus propios enlaces (cuenta bancaria → cuenta
  contable) y genera partidas escuchando eventos de bancos.
- **Ganado**: identificación por arete numerado; **fierro por empresa** (tabla del
  módulo ganado, puede haber varios); vacas de cría y de ordeño; reproducción, ordeño,
  pesajes, sanidad y **planes de levante** (lotes con meta de peso y GDP). Aporta su
  sección a la ficha de la empresa solo si está activo.
- **Siembras**: cualquier cultivo (tabaco, milpa…), presupuesto de inversión,
  gastos, labores, cosecha y rentabilidad.
- **Planilla**: informal por ahora (jornales), preparada para prestaciones de
  Guatemala (bono incentivo, aguinaldo, bono 14, IGSS). Pendientes de descuentos: PL-8d (servidor: subtipo y constancia de
  `deuda_con_el_patrono`, abono y reintegro, vale del período, condonación; hecho al 2026-12-21 según §37.15, faltan
  entregas de anticipos y reportes) y PL-8dc (pantallas); ver `docs/modulos/diseno-planilla.md` §16 y §34.
- **Inventario**: consumibles con lote y vencimiento (alertas y gráficas; aviso
  por correo o WhatsApp) y **activos** que se **prestan** (motosierra, tractor) a
  empleados, amigos o clientes, y que también se pueden **vender**.
- **Maquinaria**: mantenimientos, horómetro, combustible.
- **Caja / ventas**: vende cosechas, ganado, inventario y maquinaria. Facturación
  electrónica FEL mediante un certificador autorizado (adaptador por certificador);
  evaluar si la SAT permite certificar directamente desde un sistema propio.
- **Tareas y recordatorios**: panel del día (agua, comida, plan veterinario);
  al principio solo para dueños; después delegar tareas a trabajadores.

## 7. Desarrollo local

Desde una terminal de WSL (Ubuntu 22.04):

```bash
cd ~/proyectos/arrancar
cp .env.ejemplo .env                    # solo la primera vez
npm install                             # solo la primera vez o si cambian dependencias
npm run bd:levantar                     # PostgreSQL en Docker (puerto 5433)
npm run bd:migrar -w servidor           # cuando haya migraciones nuevas
npm run bd:sembrar -w servidor -- --demo  # solo la primera vez
npm run dev                             # levanta API (:3100) y PWA (:5180); Ctrl+C para detener
```

Abrir http://localhost:5180 en el navegador de Windows. Documentación de la API:
http://localhost:3100/api/documentacion. Pruebas: `npm run probar`.

Usuarios de desarrollo: `supergod` (superacceso, contraseña en `.env`)
y `demo` / `demo-arrancar`.

## 8. Bitácora

- **2026-09-26**:
  - Se acuerdan las tecnologías (Node + Fastify + PostgreSQL + Vue PWA + Docker) y
    la arquitectura modular.
  - Esquema de PostgreSQL por módulo, migraciones por módulo y permisos en tres
    niveles, con el alcance de datos aplicado por RLS.
  - Configuración por niveles.
  - El fierro pasa al futuro módulo de ganado.
  - Se retira el módulo de terceros hasta planificarlo.
  - Se construye el core.
  - Apariencia por instalación: panel de soporte con nombre, logo y colores del
    menú y encabezados. El nombre de la app pasa a ser solo por instalación.
  - `npm run dev` levanta todo con un solo comando.
  - Inicio de sesión con nombre de usuario (solo letras, generado a partir del
    nombre); el correo pasa a ser opcional. Nombres y apellidos se guardan por
    separado. El usuario de soporte se llama `supergod`. Migraciones `0003` y
    `0004` del core. Mensajes de validación en español.
  - Se planifica el módulo de terceros (`docs/modulos/terceros.md`): por cuenta,
    papeles cliente, proveedor y trabajador; solo el nombre es obligatorio;
    clases de cliente directo, intermediario, empresa y subasta. Requiere
    `politicaPorCuenta()`, departamentos y municipios y validación de DPI en el core.
  - Se programa el módulo de terceros siguiendo el plan aprobado:
    - Core: `app.cuenta_id` en `ejecutarEnEmpresa` y `politicaPorCuenta()` en
      `columnas.ts` (análoga a `politicaPorEmpresa()`); catálogo de los 22
      departamentos y 340 municipios de Guatemala (`core.departamentos`,
      `core.municipios`, migración `0005`/`0006`) con rutas de solo lectura;
      validación de DPI (CUI) en `core/utilidades/dpi.ts` con su prueba, y
      `dpiOpcional` en `validaciones/comunes`.
    - Terceros (esquema `terceros`, migraciones `0000`/`0001`, `dependeDe: []`,
      no esencial): tablas `terceros`, `contactos`, `clientes`, `proveedores`,
      `categorias_proveedor` y `trabajadores`, todas con `cuenta_id` y
      `politicaPorCuenta()`; búsqueda por nombre/NIT/DPI/teléfono con `pg_trgm`
      sobre `nombre_mostrar` (índice GIN); aviso de posibles duplicados (mismo
      NIT, mismo DPI o nombre parecido, `similarity() > 0.5`) al crear o editar,
      con confirmación explícita (`confirmarDuplicado`) para guardar de todas
      formas; inactivar un tercero inactiva también sus papeles; DPI y teléfono
      del papel trabajador ocultos a quien no tiene `trabajadores.ver`. Prueba
      de integración de aislamiento entre cuentas
      (`terceros/aislamiento-cuentas.prueba.ts`).
    - Cliente: listado con búsqueda y filtros por papel y estado, ficha con
      datos generales, contactos y una pestaña por papel, y ventana de alta
      rápida reutilizable (`AltaRapidaTercero.vue`).
    - Decisiones no detalladas en el plan original: los códigos INE de
      departamento/municipio se tomaron de fuentes públicas (INE, Wikipedia)
      cruzadas para llegar a los 340 municipios vigentes; no se pudo verificar
      contra la tabla oficial del INE dentro de esta sesión, así que conviene
      revisarlos antes de depender de ellos para validar DPI reales en
      producción. Los campos `tipo`, `clase` de cliente y `categoría` de
      proveedor se validan con Zod (no con `CHECK` en la base de datos), igual
      que el resto de catálogos de texto libre del proyecto. El aviso de
      duplicados se implementó como `ErrorConflicto` (409) con la lista de
      posibles duplicados en `detalles`, en vez de un endpoint aparte.
  - Se aprueba la arquitectura limpia por módulo (dominio, aplicación,
    infraestructura, http) con POO e inyección por constructor, y el plan de
    refactor en fases (`docs/ARQUITECTURA.md`).
  - Fases 0 a 4 del refactor hechas (`docs/ARQUITECTURA.md`, sección "Avance"):
    pruebas de caracterización de la API, ESLint y Prettier con reglas de capas,
    núcleo compartido, y los módulos `empresas` y `terceros` migrados.
  - `terceros` se muestra como **Clientes**; el papel de trabajador sale del
    módulo y pasa al futuro módulo de planilla. Teléfonos y correos se guardan
    normalizados (empresas, terceros y contactos). El menú de cada módulo se
    organiza en **Operación**, **Administración** y **Reportes**.
  - Fases 5 a 8 hechas: core del servidor y del cliente con la arquitectura,
    generador de código (`npm run generar`) y cierre con las reglas de tamaño
    como error. **El refactor terminó**; lo siguiente es planificar los módulos
    de negocio. Pendiente a decidir entonces: en qué moneda está cada monto
    (existe `core.monedas`, pero el tipo `dinero` no apunta a ella).
- **2026-09-28**: B6 del módulo de bancos (`docs/modulos/bancos.md`, sección
  "B6 Separación de Movimientos"): la pantalla Movimientos, que mezclaba
  captura y consulta, se separa en **Notas** y **Transferencias** (operación,
  sin Excel, cada una con su pantalla y sus permisos propios), **Movimientos**
  (queda como reporte en Reportes: solo consulta, imprime y exporta con
  filtros) y **Saldo inicial** (se registra, corrige, anula, importa y
  exporta desde la ficha de la cuenta y la lista de cuentas, en
  Administración). Nuevos permisos con migración de datos que traduce los de
  los roles existentes; el core de intercambio (`core/intercambio`) gana un
  filtro opcional al exportar, reutilizable por cualquier reporte futuro.
  Commits `B6a` (servidor) y `B6b` (cliente y documentación).
- **2026-09-28**: La configuración (cuenta/empresa/instalación) pasa a verla y
  cambiarla solo el superacceso (soporte); ni el rol Propietario (acceso total)
  ni ningún otro rol, aunque se les asigne el permiso. Se agrega la marca
  `soloSuperacceso` a `DefinicionPermiso` (sección 3.5) y se pone en
  `configuracion.ver` y `configuracion.gestionar`: `ResolutorDeAcceso` ya no se
  los da a un rol con acceso total salvo al de soporte, y `CatalogoDePermisos`
  (API `/api/permisos` y la pantalla de roles) deja de ofrecerlos y rechaza
  asignarlos (`PermisoDesconocido`, 400). Migración de datos `0010` que borra
  esas claves de `core.rol_permisos`. El menú ya ocultaba "Configuración" a
  quien no tuviera el permiso, sin cambios en el cliente.
- **2026-09-28**: L0 del módulo `libro-de-compras` (`docs/modulos/libro-de-compras.md`):
  mediador entre módulos (patrón Mediator), solo el core, sin que ningún módulo de
  negocio lo use todavía. `core/mediador` (`Mediador` en `aplicacion/`, con
  `atender`/`enviar` para órdenes y `escuchar`/`avisar` para avisos) y
  `core/contratos/mediador.contratos.ts` con los mapas ampliables
  `OrdenesEntreModulos` y `AvisosEntreModulos` (como `EventosDominio` del bus).
  Antes de llamar a un manejador, el mediador comprueba con el puerto
  `ModulosActivosDeLaCuenta` que su módulo esté activo en la cuenta del operador
  (`ModuloNoDisponible` si no, o si nadie atiende la orden); su implementación
  (`infraestructura/modulos-activos-de-la-cuenta-en-registro.ts`) reutiliza
  `CatalogoDeModulos` y `RepositorioCuentas` de `cuentas` (import directo entre
  contextos del core, como ya hacían identidad/autorización/bitácora). Instancia
  única en `core/mediador/contexto.ts`. La unión de una unidad de trabajo anidada
  a la transacción en curso ya existía (`UnidadDeTrabajoPostgres`, fase 2 del
  refactor) y no necesitó cambios; se agregó una prueba de integración que la
  ejercita a través del mediador. ESLint ya permitía importar todo `core` desde
  cualquier módulo (`no-restricted-imports` solo prohíbe otros módulos de
  negocio), así que `core/contratos` y `core/mediador` no necesitaron una regla
  nueva; se comprobó con un archivo temporal que la prohibición entre módulos de
  negocio sigue funcionando. 13 pruebas nuevas (8 unitarias con dobles en memoria
  y 5 de integración contra PostgreSQL real, incluida la transacción anidada y el
  deshacer completo si una orden falla o un aviso es rechazado).
- 2026-09-28 (cierre): se recogen con el usuario los agregados de Cuentas por
  pagar (saldos iniciales, reportes), Bancos (aprobaciones, solicitudes, formato
  de cheques, saldos iniciales con notas y cheques, tarjeta de crédito, reportes,
  diferencial cambiario), Empresas (localidades, departamentos y accesos) y
  Multimoneda en `docs/HOJA-DE-RUTA.md`. El B7 quedó a medias en una rama y
  se terminó después (ver la entrada siguiente y `docs/DONDE-QUEDAMOS.md`).
- **2026-09-28** (B7): Bancos deja de sacar del saldo lo que se anula; anular crea el
  **movimiento inverso** enlazado y **eliminar** borra solo lo limpio
  (`docs/modulos/bancos.md`, sección B7). Notas y transferencias se anulan con la fecha
  que escribe el usuario (`bancos.anulaciones.misma_fecha` decide si se usa la del
  original mientras su mes esté abierto); un cheque de un mes abierto se anula sin
  inverso y fuera del saldo, y el de un mes conciliado con una nota de crédito inversa;
  **blanquear** devuelve un cheque emitido por error a disponible y elimina su
  movimiento. Permisos nuevos `bancos.notas.eliminar`, `bancos.transferencias.eliminar`
  y `bancos.cheques.blanquear`; el saldo inicial ya no se anula, se elimina si la cuenta
  nunca se concilió. En la conciliación, un original y su inverso que nunca pasaron por
  el banco arrancan marcados juntos. Los DTO informan `puedeAnular`, `puedeEliminar` y
  `puedeBlanquear` (reglas en `aplicacion/acciones-posibles.ts`). La migración `0011`
  convierte los anulados existentes en pares sin cambiar el saldo de ninguna cuenta
  (verificado en la base de desarrollo). Un inverso tampoco se corrige. Commits `B7a`
  (servidor) y `B7b` (cliente); la documentación va en el commit siguiente.
- **H5b pasos 1 y 2 (2026-09-29).** Alcance nuevo en el core (`alcance.ts`, disparador
  `core.asignar_registro_al_creador`, `core.accesos_datos` eliminada con su guarda, 42501 →
  no encontrado, acciones `asignar` y `quitar`) y excepción de ESLint del módulo base
  `empresas`. Detalle en `docs/modulos/diseno-accesos-por-modulo.md`.
- **2026-09-29**: Principio de permisos (sección 3.5): toda acción importante exige un
  permiso, sin importar el rol. `gestionar` se separa en `crear`, `editar` (incluye
  inactivar y reactivar) y `eliminar`, con migración de los roles existentes; las
  acciones especiales (aprobar, rechazar, anular…) siguen con permiso propio en
  `core.rol_permisos`. Se elimina `soloAccesoTotal`: `empresas.carga-inicial.reabrir`
  se vuelve asignable.
- **2026-09-29**: Llaves foráneas entre esquemas de módulos (sección 3.2): se permiten
  hacia los módulos de `dependeDe` (todas las tablas existen en toda instalación). La
  excepción de ESLint del módulo base `empresas` se generaliza a los `*.tablas.js` de
  cualquier módulo, solo desde `infraestructura/`, con una prueba que revisa que cada
  llave entre esquemas apunte a `core` o a un módulo de `dependeDe`.
- **2026-09-29 (implementación de los dos acuerdos anteriores)**: `gestionar` reemplazado por
  `crear`/`editar`/`eliminar` en core (usuarios, roles), empresas (empresas, tipos de localidad),
  terceros (terceros, clientes, proveedores) y bancos (bancos, cuentas, notas, transferencias,
  saldos iniciales, chequeras, conceptos); rutas, cliente y generador con las claves nuevas
  (`TarjetaDeRegistro` acepta `permisoEliminar`). Una migración de datos por módulo
  (`core 0015`, `empresas 0005`, `terceros 0005`, `bancos 0023`, todas `*_permisos_por_accion`),
  en cada módulo y no solo en core para que corra después de las migraciones anteriores del mismo
  módulo que aún asignan `gestionar` (el core se migra primero). `notas.eliminar` y
  `transferencias.eliminar`, que ya existían, no se reparten. `soloAccesoTotal` eliminado
  (`empresas.carga-inicial.reabrir` es asignable). Plantilla `usar<Plural>` del generador partida
  en dos funciones (cumple las 25 líneas sin `SIN_REGISTROS` parchado). ESLint: `MODULOS_BASE`
  pasa a `MODULOS_ESENCIALES` y todo módulo puede importar los `*.tablas.js` de otro desde su
  infraestructura; prueba `llaves-entre-esquemas.prueba.ts` sobre `pg_constraint`.
- **2026-09-29 (permisos por usuario, P1 y P2 del servidor)**: `docs/modulos/diseno-permisos-por-usuario.md`
  con las respuestas del usuario. Roles y permisos pasan de la empresa a la cuenta: tablas
  `core.usuario_roles` y `core.usuario_permisos` (sin RLS, fk compuesta `(rol_id, cuenta_id)`),
  migraciones `core 0016` (tablas y `rol_id` nulable) y `0017` (unión de roles, auditoría de quien
  tenía roles distintos, permiso `usuarios.asignar-permisos` para quien tenía `usuarios.crear` o
  `editar`). Resolutor con `permisosEfectivos` (unión de roles y directos, módulos activos, sin
  `soloSuperacceso`); la sesión trae `roles: string[]`. API: `empresaIds` en crear y editar usuario
  (`rolIds` y `permisos` opcionales al crear, solo con el permiso propio), `GET`/`PUT
/usuarios/:id/permisos` con el origen de cada permiso; quien tiene el permiso da cualquier permiso
  asignable, sin mínimo de acceso total. Se auditan roles, permisos directos y empresas de un usuario,
  y los permisos de un rol (`core.roles-de-usuario`, `core.permisos-de-usuario`,
  `core.empresas-de-usuario`, `core.permisos-de-rol`). P3 (cliente) hecho después.
- **2026-09-29 (permisos por usuario P4 y alcance «para asignar» L1)**: migración `core 0018` quita
  `core.empresa_usuarios.rol_id` (con guarda: aborta si algún rol de empresa no está en
  `usuario_roles`) y el código que lo leía. L1: `DefinicionRecursoConAlcance.permisoAsignar`,
  `RegistroModulos.recursosParaAsignar`, `recursosParaAsignar` en la sesión y `ContextoEmpresa`
  (vacío por omisión), `operadorParaAsignar` (`core/compartido/http`, lanza `AccesoDenegado` sin el
  permiso), variable `app.alcance_para_asignar`. Políticas de `alcance.ts`: `select` de la tabla
  protegida abierto en la ventana; la tabla de accesos solo se escribe en la ventana
  (`asignar/cambiar/quitar_para_asignar`), ya no por «lo que ve» ni por alcance total; cambiar y
  eliminar registros siguen cerrados. Migración `core 0019` hace que el disparador
  `core.asignar_registro_al_creador` respete `app.sin_asignar_al_crear` (`ContextoEmpresa.sinAsignarAlCrear`,
  para la importación de Excel del paso 5). Ver `docs/modulos/diseno-permisos-por-usuario.md`.

- **2026-09-29 (H5b/H5c cerrados, pasos 10 y 11).** Cliente de departamentos: selector opcional de
  localidad, eliminar con confirmación (409 en uso), aviso de código o nombre repetido, código en
  mayúsculas. Localidades muestran el nombre de departamento y municipio. Diseño cerrado en
  `docs/modulos/diseno-accesos-por-modulo.md` §17.

- **2026-09-29 (X1 y F1 de `docs/modulos/plan-archivos-y-h2.md`).** Excel: una fórmula sin valor
  calculado o con error se informa en su celda (`CeldaConProblema`). Fotos: el formato se decide por
  el contenido (solo JPEG, PNG y WebP; HEIC por su cabecera `ftyp` o compresión `hevc`, con la ayuda
  para convertirla), 100 MP (`LIMITE_DE_PIXELES`, también en el logo), una sola lectura con `clone()`,
  `Semaforo` de 2 trabajos, `sharp.concurrency(1)` y 30 subidas por minuto por usuario (429
  `demasiadas_subidas`). Se queda `failOn: 'error'`: no hubo 10 fotos reales de Android e iPhone
  para probar `'warning'`. El `accept` del cliente ya no ofrecía HEIC, AVIF ni GIF.

- **2026-09-29 (Libro de compras L1-5 y L1-6, cliente).** `SeccionesAportadas` en la ventana de
  Empresas (con `secciones` en el guardado) y en el formulario de Proveedores (solo cuando es o será
  proveedor y el usuario puede gestionar el papel); `SeccionesEnLaFicha` en la ficha del proveedor. El
  cliente de `libro-de-compras` aporta las secciones fiscales de empresa y proveedor (formulario y ficha)
  sin menú; la lógica de los valores por omisión y de lo que se propone según el régimen está en
  `composables/datos-fiscales-de-*.ts` con pruebas; si falla la lectura de lo guardado, la sección no se
  envía (no pisa datos). Pruebas: servidor 1286, cliente 343, generador 46.

- **2026-09-29 (Libro de compras L2-1 y L2-3, servidor).** Conceptos de gasto (catálogo por empresa, baja
  por inactivar con auditoría, `check` de activo fijo implica bien, permisos `ver/crear/editar/importar/exportar`,
  Excel) y Combustibles (catálogo, inactivar) con Vigencias de combustible (catálogo, baja `eliminar`).
  Migraciones `0002`, `0003` y `0004` (esta última `--custom`: `btree_gist` y la exclusión
  `vigencias_de_combustible_sin_traslape`). `interpretarErrorDePostgres` mapea `23P01` a `422 traslape`.
  Una vigencia nueva cierra la abierta el día anterior con el combustible bloqueado (`for update`); cambiar
  tasa, etanol o fechas se audita como `corregir`; `enUso` queda listo para L3 (hoy devuelve `null`).
  El generador de recursos no se tocó. Sin sembrar conceptos sugeridos (pendiente). Cliente de L2 (L2-2 y L2-4)
  sale del generador y está sin pulir. Pruebas: ver el commit.

- **2026-09-29 (Libro de compras L2-2 y L2-4, cliente).** Conceptos de gasto en Administración: etiquetas
  «Tipo por omisión», «Producto agropecuario» y «Activo fijo»; al marcar activo fijo el tipo pasa a Bien y se
  bloquea con su explicación; inactivar y reactivar con confirmación (`composables/comunes/`, compartido con
  Combustibles); estado vacío con acción; Excel. Combustibles con su historia de tasas: cada tarjeta muestra la
  tasa vigente y abre «Tasas de IDP» (IDP por galón, % de etanol, desde, hasta o «Vigente»), con registrar tasa
  nueva (avisa que cerrará la vigente el día anterior), corregir y eliminar con confirmación. Las vigencias
  **no tienen menú ni ruta propios**; su Excel (importar y exportar) está en la misma pantalla. Sin permiso de
  ver tasas no se piden ni se muestran. Pruebas: servidor 1391, cliente 368, generador 46.

- **2026-10-04 (Libro de compras, cierre de L2)**:
  - **Nombres únicos sin mayúsculas ni acentos** en conceptos de gasto y combustibles: los
    únicos de `nombre` pasan de `UNIQUE` a un índice sobre `core.nombre_normalizado(nombre)`,
    como Bancos y Empresas; migración `0005` con la guarda de duplicados.
  - **Semilla de conceptos de gasto sugeridos** (respuesta 11 del usuario): al abrir el
    catálogo vacío se siembra la lista sugerida (Combustibles, Insumos agrícolas, Alimento
    para ganado, Medicinas veterinarias, Reparaciones, Servicios profesionales, Energía
    eléctrica y Maquinaria y equipo como activo fijo), como los conceptos de Bancos (H3) y
    editable por el usuario. `SembrarConceptosDeGasto` en `ListarConceptosDeGasto`, con
    `hayAlguno` y `sembrar` en el repositorio. Pruebas: servidor 1393.

- **2026-10-04 (Libro de compras L3-1, servidor).** Tablas `documentos`, `lineas_de_documento` y `retenciones`
  (migraciones `0006_l3_documentos` y `0007_l3_documentos_nota_factura_fk`, esta última `--custom` porque
  drizzle-kit no escribe la llave autorreferente de la nota a su factura). Las restricciones de `documentos`
  viven en `documentos.restricciones.ts` (funciones por tema, por el tope de 25 líneas). Los tres únicos de
  documentos dan «Ese documento ya está registrado.». `documentos_del_proveedor_unico` lleva `empresa_id`:
  los desmarcados son únicos solo dentro de la empresa (respuesta 3). `RepositorioVigenciasDeCombustible.enUso`
  ya consulta las líneas: la fecha de emisión más reciente de los documentos vigentes que usan la vigencia;
  la FK sin acción impide eliminarla aunque el documento esté anulado. Pruebas de integración: RLS, cada
  `check`, llaves de la nota y del proveedor, unicidad entre empresas y cuentas. Pruebas: servidor 1475,
  cliente 368, generador 46.

- **2026-10-04 (Libro de compras L3-2, servidor, dominio).** Funciones puras en `libro-de-compras/dominio/`,
  todo en centavos enteros (con `bigint` en los productos intermedios): `calcularIdp` (exacto como el `check`
  `lineas_idp_calculado`), `calcularLineas` (IDP, gravado, IVA repartido por resto mayor con el IVA calculado
  sobre el total del documento, corrección de la FEL hasta Q0.05 en la línea de mayor gravado, IVA al costo),
  `totalesDelDocumento`, `determinarMotivoSinCredito`, el período (`periodoPropuesto`, `exigirPeriodoValido`,
  `esFueraDePlazo`, plazo del art. 20 de dos meses; la nota de crédito en su mes de recepción) y
  `calcularDocumento`, que las junta para `POST …/documentos/calcular` y `RegistrarDocumento` (L3-5). La
  configuración de la §8 (16 variables de instalación) está en `libro-de-compras/configuracion.ts`. `centavos.ts`
  se movió de Bancos a `core/compartido/dominio` (Bancos lo reexporta). Decisiones: la nota hereda el motivo de su
  factura, pero `fuera_de_plazo` (si la nota está reciente) y `exento` (si trae IVA) pasan a `no_vinculado` porque
  los `check` de §3.5 no aceptan otra cosa; el período propuesto es el mes de recepción. Sin tablas ni rutas.

- **2026-10-04 (Libro de compras L3-3, servidor, dominio).** Patrón Strategy en `libro-de-compras/dominio/`:
  `calcularRetenciones(entrada)` (`calculador-de-retenciones.ts`) recorre una estrategia por regla
  (`estrategias-de-retencion-de-iva.ts`, `estrategia-de-retencion-de-isr.ts`) y devuelve
  `{ impuesto, regla, base, porcentaje | null, montoPropuesto, origenDeLaFecha }` en centavos y centésimas;
  `configuracionDeRetenciones(valor)` convierte la configuración. Manda la validación del contador: mínimo del
  IVA de agentes `>=`, pequeño contribuyente `>` Q2,500.00, mínimo del ISR `>=` sobre `total − iva` (lo exento
  dentro), casilla SAT desmarcada y nota de crédito sin retenciones, IVA al costo también se retiene. Variable
  nueva de empresa `libro-de-compras.retenciones_isr.incluye_idp` (`true`). ISR por escalones redondeado una sola
  vez. Sin tablas ni rutas.
- **2026-10-04 (Libro de compras L3-2, ajustes del contador, servidor).** La nota de crédito hereda tal cual el
  motivo sin crédito de su factura (se quita `no_vinculado`; su antigüedad nunca le da motivo). Migración `0008`
  cambia `documentos_fuera_de_plazo_real` a `tipo = 'nota_de_credito' or …`. Nota con IVA contra factura
  `exento`: `NotaConIvaDeFacturaExenta`; Σ IVA de notas vigentes + la nueva `<=` IVA de la factura:
  `IvaDeNotasExcedeElDeLaFactura` (datos `ivaDeLaFactura` e `ivaRebajadoPorOtrasNotas`, los consulta L3-5).
  Tope de la corrección contra la FEL: `toleranciaDeIvaEnCentavos(líneas) = max(5, líneas)`. Avisos con
  `avisosDelPeriodo` (`mesActual` como dato): período anterior al mes actual y año de emisión anterior al del
  período, para todo documento. El período propuesto es el mes de recepción.

- **2026-10-04 · Cliente (terceros): secciones aportadas en la ventana del papel de proveedor.** `VentanaDePapel`
  (ficha del tercero) muestra, solo para proveedor, las secciones de los módulos activos (hoy «Datos fiscales»)
  bajo el papel, separadas por una línea; usa el id del proveedor si ya existe o `null`. Al guardar manda
  `secciones` (`seccionesParaEnviar`) y reparte los errores con prefijo `secciones.<módulo>.<campo>`.

- **2026-10-04 · Libro de compras L3-3, ajuste 4 del contador (servidor).** La retención del exportador al 65 % solo
  alcanza a la línea cuyo concepto es agropecuario **y** de tipo `bien`: `EntradaDeRetenciones.datosDeLineas`
  (`{ esProductoAgropecuario, tipo }` por línea, reemplaza a `lineasAgropecuarias: boolean[]`) y la función pura
  `esLineaAgropecuaria` (`retencion-propuesta.ts`) que usa la estrategia; una línea de servicio con concepto
  agropecuario retiene al 15 %. La semilla de conceptos deja «Insumos agrícolas», «Alimento para ganado» y
  «Medicinas veterinarias» con `esProductoAgropecuario = false` (industrializados); sin migración de datos.

- **2026-10-04 (Libro de compras L3-4, servidor).** Contratos del mediador: `libro-de-compras.contratos.ts` (órdenes
  `fechar_retencion`, `marcar_procesado`, `anular_documento`, `eliminar_documento`; avisos `documento_por_anular` y
  `documento_por_eliminar`; eventos del bus `documento_registrado`, `documento_anulado` y `documento_eliminado`;
  `DocumentoParaDestino` con el dinero en centavos) y `cuentas-por-pagar.contratos.ts` (solo
  `cuentas-por-pagar.recibir_documento`). Sus manejadores son de L3-5 y L3-6 y de CP1. Terceros atiende
  `terceros.completar_nit` (`CompletarNitDeProveedor`, el `proveedorId` es el id del papel): valida con `Nit`,
  rechaza CF, es idempotente con el mismo NIT, `ProveedorYaTieneOtroNit` si tiene otro y `NitYaRegistrado` si es de
  otro tercero de la cuenta. No se audita (no es baja ni corrección de dinero o fechas) ni publica eventos (correría
  antes de confirmar la transacción de quien llama). Pruebas: servidor 1488, cliente 368, generador 46.
- 2026-10-04 · Libro de compras (cliente), textos fiscales según el contador y el usuario: la casilla pasa a «Lleva
  contabilidad completa (agente de retención del ISR)», marcada por omisión, con ayuda (Decreto 10-2012, art. 47) y
  aviso no bloqueante al desmarcarla; el agente de retención del IVA aclara que lo califica la SAT; «Se le retiene el
  ISR» menciona «Sujeto a pago directo ISR»; «Producto agropecuario» explica qué cuenta como estado natural y que
  afecta el 65 % de los exportadores. Textos en `TEXTOS_FISCALES`.

- **2026-10-04 · Libro de compras L3-3, decisiones A1, B2 y A3 del usuario (servidor).** **A1:** la casilla «Se muestra
  en reportes SAT» solo se desmarca para documentos sin FEL a nombre de la empresa: columna
  `documentos.motivo_fuera_del_libro` (`sin_fel`, `fel_a_consumidor_final`, `fel_a_otro_nit`) y checks
  `muestra_segun_motivo`, `sin_fel_sin_autorizacion` y `fel_con_autorizacion`; la regla pura
  `evaluarFueraDelLibro` (`dominio/fuera-del-libro.ts`) da `FelAlNitDeLaEmpresaNoSeDesmarca` y
  `MotivoFueraDelLibroIncoherente`, y los avisos de gasto no deducible del ISR y de factura especial (Ley del IVA
  art. 52, persona individual sin NIT). **B2:** `es_agente_de_retencion_isr` vale `true` por omisión (tabla y
  `DatosFiscalesDeEmpresa.porOmision`). **A3:** la retención del 5 % a pequeño contribuyente se fecha con la
  recepción: `retenciones.fecha` es `not null`, sin `retenciones_por_fechar_idx` ni la orden `fechar_retencion`.
  Migración `0009` (con la reclasificación de filas existentes). Diseño actualizado (§3.1, 3.5, 3.7, 4.3, 7 y 13).

- **2026-10-04 · Libro de compras L3-5: registrar documentos (servidor).** Caso de uso `RegistrarDocumento` en una sola
  `UnidadDeTrabajo` (proveedor activo de la cuenta y NIT de la empresa; datos fiscales con `porOmision` si no hay fila;
  conceptos y vigencia de combustible a la fecha de emisión; factura de la nota con su IVA ya rebajado; `calcularDocumento`,
  `evaluarFueraDelLibro` y `calcularRetenciones` con la configuración de la empresa; ajustes de retenciones con
  motivo y auditoría `corregir`; búsqueda del repetido en la empresa; `terceros.completar_nit`; inserción;
  `<destino>.recibir_documento` por el mediador) y evento `libro-de-compras.documento_registrado` solo tras confirmar.
  La vista previa `POST …/documentos/calcular` comparte con él `PreparadorDeDocumento`. Rutas `POST /documentos/calcular`,
  `POST /documentos`, `GET /proveedores/:id/destino-sugerido` y `GET /destinos` (los cuatro con `documentos.crear`);
  permisos `documentos.ver`, `documentos.crear` y `retenciones.ajustar`. Decisiones: el tipo `recibo` se suma al contrato
  `DocumentoParaDestino`; el aviso de entero del ISR cuenta desde el mes de recepción; sin datos fiscales del proveedor se usan
  los valores por omisión con aviso (no se exigen); una FEL fuera del libro exige el NIT del receptor. Pruebas de API con
  un manejador falso de `cuentas-por-pagar.recibir_documento`.

- **2026-10-04 · Libro de compras L3-6: lista, ficha, anular y eliminar documentos (servidor).** Casos de uso
  `ListarDocumentos`, `ObtenerDocumento`, `AnularDocumento` (motivo de 1 a 300; aviso `documento_por_anular` antes de
  cambiar; estado `anulado` con fecha y usuario; libera el número por los índices parciales; auditoría `anular` con la
  ficha anterior; no se anula una factura con notas vigentes; evento `documento_anulado` tras confirmar),
  `EliminarDocumento` (solo lo vigente, sin procesar en el destino y sin notas; aviso `documento_por_eliminar`; auditoría
  `eliminar`; borrado en cascada; evento `documento_eliminado`) y `MarcarDocumentoProcesado`. Las tres órdenes
  (`marcar_procesado`, `anular_documento`, `eliminar_documento`) las atiende Libro de compras con esos mismos casos de
  uso; las dos bajas aceptan `origen` (el destino que pide no recibe su propio aviso). Rutas `GET /documentos` (filtros
  y paginación), `GET /documentos/:id`, `POST /documentos/:id/anular` y `DELETE /documentos/:id`; permisos nuevos
  `documentos.anular` y `documentos.eliminar`. La lista y la ficha informan `puedeAnular` y `puedeEliminar`. Decisiones:
  Bancos no pagina sus listas, así que la paginación (`pagina`, `limite`) es nueva; un documento anulado no se elimina;
  eliminar también revisa el período abierto. Pruebas de API con el destino falso (permisos, filtros, anular, eliminar,
  órdenes, auditoría, eventos tras confirmar y vigencia de combustible).
- **2026-10-05 · Calendario de feriados de Guatemala (core, servidor).** Contexto `core/calendario`. Los feriados fijos
  del Código de Trabajo art. 127 (1 de enero, 1 de mayo, 30 de junio, 15 de septiembre, 20 de octubre, 1 de noviembre,
  24 y 25 de diciembre, 31 de diciembre) y Jueves, Viernes y Sábado Santo (domingo de Pascua por Meeus/Jones/Butcher)
  **se calculan** (`dominio/feriados-calculados.ts`) y no se guardan; la tabla `core.feriados` (migración 0022; sin
  empresa ni cuenta, única por fecha) guarda solo los **asuetos** que soporte carga cuando la SAT o el gobierno los
  declaran (`origen` `asueto_sat`). `CalendarioLaboral` (`esHabil`, `sumarDiasHabiles`, `diaHabilNumero`) cuenta de
  lunes a viernes sin feriados ni asuetos; los medios días (24 y 31 de diciembre) cuentan como hábiles. Guarda en
  memoria las fechas no hábiles de cada año y las renueva al agregar o quitar un asueto; se obtiene de
  `core/calendario/contexto.ts` (`calendarioLaboral`). API: `GET /api/feriados?anio=` (cualquier sesión),
  `POST /api/feriados` y `DELETE /api/feriados/:id` con los permisos `configuracion.feriados.crear` y
  `configuracion.feriados.eliminar` (solo superacceso; por acción, como pide §3.5, en vez de `gestionar`). Quitar un
  asueto se audita. **Pendiente:** la pantalla en el panel de Soporte, y conectar el puerto de días hábiles en
  libro-de-compras. **Dudas legales** (no implementadas): el 15 de agosto (solo municipio de Guatemala) y el posible
  traslado de feriados que reformas recientes al art. 127 permitirían por acuerdo; no se verificó el texto vigente.

- **2026-10-05 · Libro de compras, ajustes de L3-5 y L3-6 (servidor).** Se aplican las decisiones del usuario sobre
  el veredicto del contador (`validacion-h7-h11-retenciones.md`, secciones de L3-5 y L3-6); el diseño
  (`diseno-datos-libro-de-compras.md`, secciones 4 y 5 y la nota de los pasos 15 y 16) quedó al día.
  - **Entero:** el plazo se cuenta siempre desde `retencion.fecha` (recepción en el IVA, fecha de la factura en el
    ISR, Decreto 10-2012 art. 48); se quitan `fechaBaseDelEntero` y `ContextoDeEntero.fechaDeRecepcion`. Los días
    hábiles van detrás del puerto `CalendarioLaboral.esHabil(fecha)` (`dominio/calendario-laboral.ts`, implementación
    `CalendarioDeLunesAViernes`; la tabla de feriados de `core` se conectará después).
  - **Avisos:** retención quitada **o rebajada** (Código Tributario art. 29 y Decreto 10-2012 art. 22); no domiciliado
    (ISR de no residentes); nota tardía de fecha a fecha; FEL a consumidor final de Q2,500.00 o más; cambio de
    régimen confirmado. Se quita el aviso de «proveedor sin datos».
  - **Proveedor sin datos fiscales (opción C):** `datosFiscalesDelProveedor { regimenIsr, esAgenteDeRetencionIva }`
    obligatorio en una factura del libro si la empresa es agente y no hay fila (error 422
    `faltan_datos_fiscales_del_proveedor` con `detalles.preguntas`, también al calcular); se guarda con el documento
    (`GuardarDatosFiscalesDeProveedor`, con su auditoría); la factura de pequeño contribuyente lo deduce de su tipo.
  - **Receptor:** `nitReceptor` acepta NIT o CUI; `sin_fel` lo deja `null`. **Cambio de régimen:**
    `confirmarCambioDeRegimen` deja pasar la factura con aviso y auditoría `corregir`.
  - **Bajas:** `causa_de_anulacion` (migración `0010`, con check y `documentos_anulacion_completa` ajustado; los
    anulados que ya existían quedan como `error_de_captura`); anular recibe `{ causa, motivo }`, responde
    `{ documento, avisos }` y audita `"<causa>: <motivo>"`; la orden `anular_documento` lleva `causa`. Anular y eliminar
    avisan si el período es anterior al mes actual; **eliminar responde 200 `{ avisos }`** (antes 204), para que las dos
    bajas avisen igual. La lista usa `estado=vigente` por omisión (`anulado` o `todos` para ver los demás).
  - **Retención doble:** al calcular y registrar se busca un anulado con la misma FEL (o NIT, tipo, serie y número)
    que retuvo algo; las mismas reglas se proponen en 0 con «Practicada en el documento anulado X» y un aviso con lo ya
    retenido; no exige `retenciones.ajustar` (lo hace el sistema; se audita), pero si el usuario lo cambia, sí.
  - Pruebas: servidor 1861, cliente 369, generador 46.
- **2026-10-05 (visión general).** El usuario pide que la app sirva a cualquier rubro (concreto, venta de terrenos…)
  y a cualquier régimen fiscal, no solo a ganaderos ni a agentes retenedores: visión (§1) y `CLAUDE.md` actualizados;
  semillas y textos de los módulos generales pasan a ser neutros; lo ganadero queda en módulos de rubro.

- **2026-10-05**:
  - **Textos y semilla neutros (Arrancar sirve a cualquier rubro).** La semilla de conceptos de gasto pasa a
    una lista general de 16 (12 gastos y 4 activos fijos, ninguno agropecuario); los textos de Empresas, el lema del inicio
    de sesión, la vista previa de apariencia y la empresa demo ya no hablan de ranchos ni parcelas. Sin cambios de lógica.

- **2026-10-05 (R1-3, dominio de documentos y feriados).** Motivo `empresa_sin_credito` en `libro-de-compras`:
  `calcularDocumento` recibe `empresaConCreditoFiscal` y `empresaConIsrSobreUtilidades`; el motivo va después de
  `exento` (y antes de `no_vinculado` y del art. 20); la nota lleva el de su factura y, si la factura dio crédito y
  la empresa ya no lo tiene, `empresa_sin_credito` con aviso. El IVA se calcula y va al costo de cada línea. Sin
  crédito no salen los avisos de fuera de plazo ni de rectificar (registrar, anular y eliminar); sin ISR sobre
  utilidades los avisos de deducibilidad quitan la parte del ISR (el de factura especial queda). Migración con
  los dos checks ampliados. Calendario: `CalendarioDeFeriados` (infraestructura) precarga del core los días no
  hábiles y el dominio sigue síncrono; el entero de septiembre de 2026 vence el 22 de octubre (el 20 es feriado).
  Pendiente de R1-1 a R1-4: renumerar migraciones al integrar, tabla con historial y régimen por período.

- **2026-10-18 (Libro de compras L3-7, cliente).** Pantalla «Ingreso de facturas» (menú Operación, permiso
  `documentos.ver`): lista en `/libro-de-compras/documentos` con filtros de período (mes; abre en el mes en curso),
  proveedor (selector con buscador), estado (vigentes por omisión), destino y tipo, tarjetas con emisor, fecha, total,
  retenido y neto, y paginación de 50; ficha en `/libro-de-compras/documentos/:documentoId` con encabezado, totales,
  líneas (con el nombre del concepto), retenciones (con el motivo del ajuste y si fueron quitadas o ajustadas), notas
  de crédito, estado, y el motivo sin crédito y el de fuera del libro con un texto por cada valor. «Anular el registro
  (no anula la factura en la SAT)» abre una ventana con el resumen, la causa (lista) y el motivo, y sugiere eliminar si
  `puedeEliminar`; eliminar pide confirmación; los `avisos` de las respuestas se muestran con `usarAvisos`. El botón
  «Registrar factura» queda deshabilitado hasta L3-8. Lógica pura con pruebas en `composables/documentos/`.
  Pruebas del cliente: 400.
- **2026-10-18 (R1-1 y R1-2, historial fiscal de la empresa).** `libro_de_compras.datos_fiscales_de_empresa` es un
  historial de escalones: PK `id`, `vigente_desde` (nulo = «desde el inicio», la base), `tipo_de_persona`, seis
  regímenes de IVA, `regimen_isr` nulo («no aplica») o con `exento`, y los checks del diseño; migración
  `0012_r1_regimen_de_empresa_con_vigencia` (a mano, tras la `0011` de R1-3). Dominio: `HistorialFiscalDeEmpresa`
  (`vigenteEn`, `aplicar`, `quitar`, `rangosAfectados`, `diferenciasCon`), `datosPropuestos` (tabla R1-e) y
  `FECHA_DE_DEROGACION_REGIMENES_DECRETO_7_2019` (por confirmar). La sección fiscal de Empresas lleva `tipoDePersona`
  (obligatorio) y `vigenteDesde`; `GuardarDatosFiscalesDeEmpresa` resuelve los siete casos con bloqueo `for update`,
  auditoría `corregir`/`eliminar` con el historial anterior y 409 `vigencia_fiscal_en_uso` si hay documentos vigentes
  en los meses afectados. `GET …/datos-fiscales` trae lo de hoy y el historial; `DELETE …/vigencias/:id` quita una
  vigencia. Sin datos fiscales, registrar o calcular un documento responde 422 `empresa_sin_datos_fiscales`; el
  cargador lee el régimen del período del documento. Pendiente: R1-4 (foto del régimen, `for share`), R1-5 a R1-7.
- **2026-10-18 (textos revisados por el contador).** Cambian solo los textos del cliente de Ingreso de facturas:
  motivos sin crédito (nuevos `contribuyente_agropecuario` con `FECHA_DE_DEROGACION_REGIMENES_DECRETO_7_2019` y
  `primario_pecuario`), motivos fuera del libro (`textoFueraDelLibro`, con la advertencia de ISR opcional), causas y
  ayuda de anular, etiquetas de retención (incluida «Agregada a mano» cuando la propuesta es 0) y reglas de retención
  (nuevas `iva_factura_especial` e `isr_factura_especial`). Pruebas del cliente: 407.

- **2026-10-18 (R1-5 y R1-6, cliente: sección fiscal de la empresa).** La sección de Empresas pide el tipo de persona
  (obligatorio, sin valor supuesto), los seis regímenes de IVA con una línea de ayuda (los dos derogados dicen «derogado
  en 2025, solo para períodos anteriores»), el ISR (bloqueado en «No aplica» fuera de general y no afiliado; «Exento»
  solo para jurídica) y el agente de IVA (bloqueado fuera de general). Los valores se proponen con
  `datosPropuestos` (réplica de la tabla R1-e, con pruebas) al cambiar régimen, persona o ISR; si la tabla no propone
  si lleva contabilidad completa, el interruptor pasa a ser la pregunta «¿Lleva contabilidad completa?» (Sí/No).
  «¿Desde cuándo rigen estos datos?» (solo si ya hay datos; la primera vez se explica que rigen desde el inicio):
  «Corregir lo registrado» (no manda fecha), «Cambió a partir de un mes» (propone el mes actual, o el siguiente si lo de
  hoy tiene facturas) y «Desde el inicio». `usarFormulario` ahora marca el campo de un conflicto con `detalles.campo`
  (409 `vigencia_fiscal_en_uso`) y además avisa. La ficha muestra el historial (desde, hasta o «vigente», régimen y
  persona) y «Quitar» con confirmación y resumen, solo si no es la base ni tiene documentos. Pendiente: R1-4 y R1-7;
  los textos del motivo `empresa_sin_credito` se agregan junto con L3-8.

- **2026-10-18 (R1-4, foto del régimen en los documentos).** `documentos.regimen_iva_de_la_empresa` (text not null sin
  valor por omisión, con check de los seis regímenes), copiada al registrar de la vigencia del período del documento;
  checks `empresa_sin_credito`, `empresa_sin_credito_real` y `sin_credito_sin_art_20` (en
  `documentos.restricciones-de-regimen.ts`). Migración `0013_r1_foto_del_regimen_en_documentos` (la columna se llena con
  la vigencia del período, o `general` sin filas, antes del `not null`). `CargadorDeContextoFiscal` bloquea el historial
  con `for share` al registrar (no en la vista previa), contra el `for update` del guardado. La ficha y la lista
  devuelven `regimenIvaDeLaEmpresa`; la factura de una nota trae su foto. Decisión: la nota de un período sin crédito
  con IVA lleva `empresa_sin_credito` aunque su factura tuviera otro motivo (si no, el check obligatorio la rechazaría),
  con aviso solo si su factura sí dio crédito.

- **2026-10-18 (Libro de compras L3-8, cliente: registrar factura).** Formulario en página
  `/libro-de-compras/documentos/nuevo` (permiso `documentos.crear`; habilita «Registrar factura» de L3-7), en dos
  columnas: a la izquierda datos del documento (tipo, proveedor con buscador, destino, factura que rebaja la nota,
  serie, número, fechas y período), FEL (casilla «Se muestra en reportes SAT» con su motivo, NIT del emisor,
  autorización y receptor), líneas (concepto que propone tipo y activo fijo, combustible con galones, total y exento) y
  «Más datos»; a la derecha la vista previa en vivo con lo que responde `POST …/documentos/calcular` (400 ms o al salir
  de un campo, sin repetir peticiones ni aceptar respuestas viejas): motivos, totales, costo, avisos y retenciones
  propuestas. Con `retenciones.ajustar` se puede «Ajustar el monto» o «No retener», con motivo obligatorio y el tope de
  la base; se explica que vale solo para esa factura y queda registrado. Los errores se explican dentro del formulario:
  `faltan_datos_fiscales_del_proveedor` muestra sus preguntas (se reenvía con `datosFiscalesDelProveedor` y se guardan
  en el proveedor), `tipo_no_corresponde_al_proveedor` pide confirmar (`confirmarCambioDeRegimen`), `empresa_sin_*`
  lleva a Empresas, `documento_repetido` enlaza a la ficha, el 403 explica cómo quitar el ajuste y los errores por campo
  se ponen junto a su campo o línea. Sin destinos activos (`GET /destinos` vacío) avisa «hace falta activar un destino»
  y no deja registrar, pero la vista previa funciona (el servidor no revisa el destino al calcular). Tras el 201 la
  ficha muestra los avisos del servidor completos (no como avisos que desaparecen). Un recibo queda siempre fuera del
  libro; una nota toma el destino de su factura. Enter en un campo no registra, y salir con lo escrito pide confirmar.
  El selector de tipo sale de `TIPOS_DE_DOCUMENTO` para crecer en R2-8. Lógica pura con pruebas en
  `composables/documentos/` (`edicion-de-documento`, `lineas-del-documento`, `ajustes-de-retenciones`,
  `preguntas-fiscales`, `errores-del-registro`, reglas del formulario y la vista previa). Pruebas del cliente: 499.
- **2026-10-18 (R2-1, régimen de IVA del proveedor, servidor).** `datos_fiscales_de_proveedor.es_pequeno_contribuyente`
  pasa a `regimen_iva` (text not null, `default 'general'`, ocho valores) y `regimen_isr` suma `exento`; checks
  `regimen_iva_valido`, `regimen_isr_valido`, `regimen_isr` (ISR solo en general y no domiciliado), `no_domiciliado`,
  `agente_solo_general` y los tres de retención por régimen. Migración
  `0014_r2_regimen_iva_del_proveedor` (`when` 1792383375345; convierte las filas con un `update` antes de borrar la
  columna). Dominio: `DatosFiscalesDeProveedor.porOmision` fuerza ISR «no aplica» y sin retenciones en los regímenes
  especiales (`regimenIsrPropuesto`); el 5 % solo al `pequeno_contribuyente` (la estrategia también lo comprueba);
  `exigirTipoDelProveedor` recibe el régimen. Opción C: `datosFiscalesDelProveedor` acepta `regimenIva` opcional (si no
  llega: `no_domiciliado` si el ISR lo es, `general` en los demás). Decisión: `factura` sigue aceptada para `general` y
  `no_domiciliado` (hoy lo era; evita pedir confirmación a quien ya funcionaba). Rompe la sección del cliente hasta R2-2.
- **2026-10-19 (R2-2, sección fiscal del proveedor, cliente).** `SeccionFiscalDeProveedor` y la ficha usan `regimenIva`
  (ya no `esPequenoContribuyente`). Selector de régimen de IVA en orden de nombre con una línea de ayuda por régimen; los
  derogados (pequeño contribuyente electrónico y contribuyente agropecuario) solo se ofrecen si el proveedor ya los
  tiene, con aviso. Propuestas replicadas del servidor en `datos-fiscales-de-proveedor.ts` (`regimenIsrPropuesto`,
  `retencionesPropuestas`, `conCambioDeRegimen`) con pruebas: al cambiar de régimen se reponen ISR, agente y retenciones;
  el ISR solo se escoge en el general (utilidades, opcional simplificado, exento) y el agente solo existe en el general;
  las retenciones que no aplican se muestran bloqueadas con su razón. Opción C (L3-8): `datosFiscalesContestados` envía
  `regimenIva` si el servidor lo pregunta y, con un régimen especial, no pide ISR ni agente (completa lo que el servidor
  exige y luego ignora). Pendiente de servidor: agregar la pregunta `regimenIva` en `preguntasDeDatosFiscales`.

- **2026-10-19 (R2-3, datos de documentos para las familias nuevas, servidor).** Migración
  `0015_r2_familias_y_tipo_dte` (`when` 1792399371292): `documentos.tipo_dte` (con el `update` de los documentos con FEL),
  `tipo` suma `factura_pequeno_contribuyente_electronico`, `factura_contribuyente_agropecuario`,
  `factura_primario_pecuario` y `factura_especial`; motivos nuevos `contribuyente_agropecuario` y `primario_pecuario`.
  Checks nuevos: `tipo_dte_valido`, `tipo_dte_con_fel`, `tipo_dte_de_la_familia`, `familia_sin_iva` y
  `motivo_de_la_familia` (reemplazan a `pequeno_contribuyente_sin_iva` y `pequeno_contribuyente`),
  `primario_pecuario_desde` (2025-04-09), `factura_especial_en_el_libro` y `factura_especial_vendedor`; se reemplazan
  `tipo_valido` y `motivo_sin_credito_valido`. Los SQL de familias y motivos salen de `tipos-de-documento.ts`
  (`CODIGOS_DTE_DE_LA_FAMILIA`, `TIPOS_DTE`, `FAMILIA_DEL_TIPO_DTE`, `MOTIVO_DE_LA_FAMILIA`); `factura_especifica`,
  `duca` e `ict` quedan fuera (R2-b). R2-a: la constante `FECHA_DE_DEROGACION_REGIMENES_DECRETO_7_2019` del servidor
  desaparece; la variable de instalación `libro-de-compras.regimenes.fecha_de_derogacion` (`'2025-07-09'`) llega en
  `ConfiguracionFiscal.fechaDeDerogacion` y `problemasDeLaDerogacion` la recibe como parámetro (la llama
  `GuardarDatosFiscalesDeEmpresa`, ya no `HistorialFiscalDeEmpresa.aplicar`); la base no la revisa. La constante del
  cliente sigue hasta su paso. Decisión provisional: hasta R2-4 el mapeador guarda como `tipo_dte` el primer código de
  la familia cuando el documento tiene FEL (`tipoDteProvisional`), para que el registro actual siga funcionando.

- **2026-10-19 (R2-7, textos de las familias nuevas, cliente).** `TIPOS_DE_DOCUMENTO` suma `factura_pequeno_contribuyente_electronico`
  («…electrónico (régimen derogado)»), `factura_contribuyente_agropecuario` («…agropecuario (régimen derogado)»),
  `factura_primario_pecuario` («Factura de productor primario o pecuario») y `factura_especial` («Factura especial (emitida por
  la empresa)»); el tipo TypeScript las incluye. Los filtros de la lista las ofrecen solos (orden por nombre). La ficha muestra
  «Código SAT» (`tipoDte`, opcional) y «Motivo de la factura» de una nota (`motivoDeLaFactura`, opcional, con el texto de
  `MOTIVOS_SIN_CREDITO`); se omiten si no vienen, porque el servidor aún no los envía en la lista y la ficha (R2-4).
  Los motivos `contribuyente_agropecuario` y `primario_pecuario` ya tenían texto y se verifican en las pruebas.
  Decisión de interfaz: el formulario de registro sigue ofreciendo solo las cuatro familias de hoy (`TIPOS_QUE_SE_REGISTRAN`);
  las nuevas entran en R2-8, con su propia regla de emisor y de régimen. Pruebas: `textos-de-documentos.prueba.ts` y
  `detalles-de-documento.prueba.ts` (nuevo).

- **2026-10-19 (R2-6, factura especial, servidor).** La FESP ya se registra (desaparece `factura_especial_no_disponible`).
  Encabezado (`dominio/factura-especial.ts`, `resolverFacturaEspecial`): `nit_emisor` es el NIT de la empresa (el
  `nitEmisor` del cuerpo se ignora) y el vendedor va en `nit_receptor` por NIT o CUI; no puede faltar, ser `CF` ni la
  propia empresa (`vendedor_de_factura_especial_invalido`, 400); debe coincidir con el NIT o el DPI del proveedor y, si no
  tiene ninguno, se le completa con `terceros.completar_nit` (si lo escrito pasa como NIT) o `terceros.completar_dpi` (si es
  CUI); con otro dato, `vendedor_no_coincide` (422). `nombre_emisor` es el nombre del proveedor (R2-d). Va siempre en el
  libro (`factura_especial_siempre_en_el_libro`, 422, si se manda un `motivoFueraDelLibro`) y exige serie y autorización.
  Da crédito como una factura, o `empresa_sin_credito` si la empresa no lo tiene. Si no llega `fechaRecepcion`, la FESP toma
  la de emisión. Opción C: sin datos fiscales guardados, el proveedor se guarda `sin_inscripcion`. Estrategias nuevas
  (`estrategias-de-factura-especial.ts`): `iva_factura_especial` (base el IVA del documento, 100 %) e
  `isr_factura_especial` (base `total − iva`, 5 % de `libro-de-compras.retenciones_isr.factura_especial`), con fecha de
  emisión, sin mínimo y sin mirar al proveedor ni si la empresa es agente. Plazo de entero por regla
  (`ULTIMO_DIA_HABIL` en `plazo-de-entero.ts`): IVA de la FESP, último día hábil del mes siguiente a la emisión con el
  calendario de feriados; ISR, `dias_habiles_entero_isr` (10); no se creó variable de días para la FESP. Avisos que no
  bloquean (`avisosDeLaFacturaEspecial`): sin contabilidad completa (`es_agente_de_retencion_isr = false`), empresa
  `no_afiliado`, proveedor inscrito en el IVA (art. 52) y siempre la mención de la FEPE. Nota de crédito sobre una FESP:
  `nota_sobre_factura_especial` (422) con el texto aprobado. Migración `0016_r2_retenciones_de_factura_especial`:
  `retenciones_regla_valida` con las dos reglas y `retenciones_iva_factura_especial_completa` (porcentaje 100). Nuevo
  puerto `CompletadorDeDpi` y `ProveedorParaDocumento.dpi`. **Para el cliente (R2-8):** la causa de anulación
  `fel_anulada_por_el_emisor` solo existe como texto del cliente (`CAUSAS_DE_ANULACION`, «El emisor anuló la FEL en la
  SAT»): en una FESP debe mostrarse «FESP anulada por la empresa»; el servidor no cambia el código. Pruebas: dominio
  (estrategias, plazos, encabezado, avisos, empresa sin crédito), casos de uso en memoria, `check`s de la migración y API
  (NIT, CUI, completar, CF rechazado, nota rechazada, retenciones con fecha, anulación y empresa sin crédito).

- **2026-10-19 (R2-5, orden `terceros.completar_dpi`, servidor).** Contrato `terceros.completar_dpi`
  (`{ proveedorId, dpi }`, sin respuesta) y caso de uso `CompletarDpiDeProveedor`, igual que `completar_nit`: valida con
  `Dpi`, se une a la transacción de quien llama, pone el DPI si falta, no hace nada si es el mismo, y rechaza con
  `ProveedorYaTieneOtroDpi` (`proveedor_con_otro_dpi`) si tiene otro o `DpiYaRegistrado` (`dpi_ya_registrado`) si es de
  otro tercero de la cuenta. `terceros` ya tenía el único `terceros_dpi_por_cuenta_idx` (cuenta, dpi); la consulta
  `nombreDelOtroConDpi` da el mensaje antes de chocar con él. Sin auditoría, como `completar_nit`. Pruebas unitarias y de API
  con el mediador real.

- **2026-10-19 (R2-4, dominio y registro de las familias sin crédito, servidor).** El cuerpo de calcular y registrar
  acepta `tipoDte` (código SAT) y `tipo` pasa a opcional: si llega `tipoDte`, la familia se deduce de él
  (`FAMILIA_DEL_TIPO_DTE`) y, si también llega `tipo`, deben coincidir (`tipo_dte_incoherente`, 400); con FEL `tipoDte`
  es obligatorio (`tipo_dte_obligatorio`) y sin FEL no se escribe (`tipo_dte_sin_fel`); sin ninguno,
  `tipo_de_documento_obligatorio`. Desaparece `tipoDteProvisional`; el DTO del documento, la ficha y la lista traen
  `tipoDte`. Dominio nuevo `familia-del-documento.ts`: `resolverTipoDeDocumento`, `exigirFechaDeLaFamilia` (derogadas
  antes de `fechaDeDerogacion`; primario y pecuario desde 2025-04-09; la nota mide la familia y la fecha de **su
  factura**) y el aviso del primario y pecuario. `motivo-sin-credito` y `cobraIva` usan `MOTIVO_DE_LA_FAMILIA`: IVA 0 y
  motivo propio en las cuatro familias sin IVA, y la nota sobre ellas tampoco cobra IVA. Las estrategias de retención no
  cambian: ninguna reconoce las tres familias nuevas, y una prueba lo comprueba con una empresa agente de todo
  (decisión provisional del contador: FARP, FCRP, FPEC y FCPC no retienen). `exigirTipoDelProveedor` usa la tabla de
  familia contra régimen del diseño (el no domiciliado sigue facturando como el general, como hoy). Opción C:
  `regimenDeducido` por familia y código (pequeño contribuyente, primario o pecuario se guardan; los derogados se
  calculan sin guardarse); `preguntasDeDatosFiscales` suma `regimenIva` (primero, con `general` y `no_domiciliado`).
  La auditoría del cambio de régimen guarda `anterior.regimenIvaSegunSusDatos` con el régimen guardado del proveedor
  (antes `esPequenoContribuyenteSegunSusDatos`, deducido del tipo). La ficha trae `motivoDeLaFactura` (solo en la
  nota; se lee de la factura, no se guarda). La factura especial responde `factura_especial_no_disponible` («estará
  disponible próximamente») hasta R2-6. El cliente debe enviar `tipoDte` en los documentos con FEL (el formulario es
  L3-8/R2-8).
- 2026-10-19 — **Libro de compras R2-8 (cliente), primera parte.** El formulario de registro manda `tipoDte` (código
  de la SAT) en todo documento con FEL; antes registrar fallaba con `tipo_dte_obligatorio`. El selector «Tipo de
  documento (como dice el encabezado de la factura)» lista los códigos agrupados por familia con buscador
  («FACT — Factura», «FARP — Factura contribuyente régimen primario»…), los derogados llevan «(régimen derogado, solo
  antes de julio de 2025)» y `FESP` aparece deshabilitada («próximamente»). La familia se deduce del código
  (`familiaDelCodigo`, con pruebas); el recibo es una opción aparte sin código y, sin FEL, solo se manda la familia
  (el servidor rechaza un código sin FEL). Los errores `tipo_dte_*`, `tipo_de_documento_obligatorio`,
  `familia_derogada`, `familia_aun_no_vigente` y `factura_especial_no_disponible` salen en el campo del código.
  `CampoSelector` acepta opciones con `grupo` y `deshabilitada`. El cliente no oculta derogados según la fecha de
  emisión ni propone el código según el régimen del proveedor (lo decide el servidor). Los nombres de los códigos
  nuevos siguen por confirmar con el contador (R2-f).
- 2026-10-19 — **Libro de compras R2-8 (cliente), segunda parte: factura especial en el formulario.** `FESP` ya se puede
  elegir. Al elegirla el bloque FEL muestra la ayuda («la emite su empresa en el certificador… se retiene todo el IVA y
  el 5 % de ISR»), el emisor fijo y de solo lectura («Su empresa (NIT …)», leído de `/empresas`; sin permiso se dice solo
  «Su empresa»), «Vendedor (NIT o CUI)» (va en `nitReceptor`, propuesto con el NIT o, si no hay, el DPI del proveedor),
  la casilla «Se muestra en reportes SAT» fija y marcada y la recepción igual a la emisión (la sigue mientras no se
  cambie). `nitEmisor` no se envía. Para registrar piden vendedor, serie y autorización. Los errores
  `vendedor_de_factura_especial_invalido`, `receptor_invalido` y `vendedor_no_coincide` salen en el vendedor y
  `factura_especial_siempre_en_el_libro` y `nota_sobre_factura_especial` en el tipo, con cómo corregir. La lista de
  facturas que una nota rebaja ya excluía la FESP. La causa `fel_anulada_por_el_emisor` de una FESP se lee «FESP anulada
  por la empresa» en la ficha y en la ventana de anular (`textoDeCausa`). Pruebas puras nuevas en reglas del formulario,
  edición, errores, textos y anulación.

- **2026-10-19 · Ficha de la empresa y correcciones del QA (cliente).** Nueva ficha `/empresas/:empresaId`
  (`FichaDeEmpresa`, `usarFichaDeEmpresa`): datos generales con `DatosDelRegistro` y debajo `SeccionesEnLaFicha
en="empresa"`, donde ya se ven la vigencia fiscal, su historial y «Quitar» (R1-6). La tarjeta de la lista lleva a la
  ficha; «Editar» (con `empresas.editar`) abre la ventana de siempre y la ficha trae «Empresas» para volver. Observación
  4 del QA: al cambiar el régimen de IVA con la persona ya escogida, el ISR vuelve a la propuesta de la tabla (jurídica
  de general a no afiliado propone «Exento») en vez de arrastrar la elección previa; con prueba. La lista de
  proveedores del registro ya toma `proveedor.id` del papel (`GET /terceros?papel=proveedor`), sin cambios.

- 2026-10-19 — Libro de compras: correcciones del servidor tras el QA (`informe-qa-2026-10-19.md`). **Error 2:** el listado
  `GET /api/terceros` trae el `id` del papel en `cliente.id` y `proveedor.id` (el del papel, no el del tercero), que el
  formulario de documentos usa. **Error 3:** `POST …/documentos/calcular` ya no exige destino: vacío o desconocido calcula
  igual (se arma con un destino de vista previa que no se guarda); conocido pero inactivo calcula y agrega un aviso; registrar
  sigue exigiéndolo (`OpcionesDePreparacion.exigirDestino`). **Vence la víspera:** `venceLaVispera(fecha, meses)` en
  `dominio/plazo-en-meses.ts` da el último día incluido del plazo (15/03 + 2 meses: hasta el 14/05; si el mes final no
  tiene ese número, vence su último día) y mide el aviso de la nota de crédito tardía; la nota de débito la reutilizará.
  **Bajas:** un proveedor con ISR `exento` no puede tener «se le retiene ISR» (dominio y check de la base, migración 0017,
  que corrige filas anteriores); el agropecuario con persona jurídica dice que el régimen es solo de persona individual
  (ya no pide la contabilidad) y el cambio de tipo de persona en el historial explica que es igual en todas las vigencias.
  Pendiente de cliente: error 1 (ficha de la empresa sin historial) y la baja 4 (propuesta de ISR exento al pasar a no afiliado).
- 2026-10-19 — **Libro de compras R3-1 y R3-2 (servidor): nota de débito del proveedor (NDEB), datos y dominio.** Migración
  `0018_r3_nota_de_debito` (`when` mayor que el de la `0017`; solo checks, sin datos que convertir):
  familia `nota_de_debito` con `tipo_dte = 'NDEB'`, `nota_con_factura` para las dos notas, `motivo_de_la_familia`, checks nuevos
  `nota_de_debito_en_el_libro`, `motivo_sin_iva` (cierra el hueco de la nota de crédito de una factura sin IVA) y
  `nota_de_debito_tardia_solo_en_la_nota`, y el motivo `nota_de_debito_tardia` (art. 17) en `iva_no_acreditable_por_motivo` y
  `sin_credito_sin_art_20`. Dominio: orden del motivo de la NDEB familia, exento, `empresa_sin_credito`, `no_vinculado`
  (el usuario puede agregarlo, no quitarlo si la factura lo traía), art. 17, art. 20; una factura registrada sin crédito
  no se hereda (da crédito, con aviso). `esNotaDeDebitoTardia` en `plazo-de-la-nota-de-debito.ts`, sobre `venceLaVispera` de `plazo-en-meses.ts`. Reglas de la NDEB: no anterior a su
  factura, sin IVA de la FEL sobre factura que no lo cobra, error de factura exenta con IVA («pida al proveedor que anule
  la nota y emita una factura por el cargo gravado»); sin retenciones (`esNota`) y con aviso a agentes de IVA o de ISR;
  avisos de la clase de cargo `intereses` (sin columna: el diseño no la prevé, llega en la solicitud de R3-3). Topes
  (`tope-de-notas.ts`): las notas de crédito caben en la factura más sus NDEB, en total y en IVA; también la regla para
  anular una NDEB (`NotaDeDebitoSostieneNotasDeCredito`, que R3-4 usa). La casilla SAT de las dos notas va atada a la de su
  factura (`factura-de-la-nota.ts`, R3-h). `FacturaParaNota` suma las sumas por familia de nota (una consulta agregada). La
  derogación se mide con la fecha de la factura, como ya se hacía con la nota de crédito. Falta R3-3 (solicitud, DTO,
  contrato del destino), R3-4 (bajas), el cliente y el QA.
- 2026-10-19 — **Libro de compras R3-6 (cliente): nota de débito del proveedor en la lista y la ficha.** Familia
  `nota_de_debito` en `TIPOS_DE_DOCUMENTO` con «Nota de débito del proveedor» (filtros, lista y ficha); la de crédito pasa a
  «Nota de crédito del proveedor» (R3-i, aprobado con las recomendaciones del 2026-10-19). Código `NDEB` («Nota de débito»,
  grupo «Notas de débito») en `tipos-de-documento-sat.ts`, visible pero deshabilitado con «(próximamente)» hasta R3-7.
  Motivo `nota_de_debito_tardia` con su texto (art. 17). La ficha agrupa las notas en «Notas de crédito (n)» y «Notas de
  débito (n)» (`gruposDeNotas`, `notas-de-la-factura.ts`); una nota sin `tipo` cuenta como de crédito mientras el DTO no lo
  trae (el tipo de `NotaDeFactura` es opcional). El enlace de una NDEB dice «Ver la factura que aumenta esta nota». Las
  explicaciones de anular y eliminar nombran «notas de crédito o de débito» según las notas. Pendiente: el total ajustado
  de la ficha (lo deriva el servidor en R3-3; el cliente no lo calcula) y la lista de notas con `tipo` del DTO (R3-3).

- 2026-10-19 — **Libro de compras R3-3 y R3-4 (servidor): registrar y dar de baja la nota de débito.** Solicitud: `tipoDte: "NDEB"`
  con `documentoAfectadoId` y `claseDeCargo` (`precio`, `intereses` u `otros`; opcional, no se guarda; con `intereses` sale el
  aviso de gasto financiero). Ficha: `notas[].tipo` (`nota_de_credito` o `nota_de_debito`) y `totalAjustado` (factura + notas de
  débito vigentes − notas de crédito vigentes; `null` si el documento no es una factura); la lista ya traía `tipo` y
  `puedeAnular`/`puedeEliminar` cuentan las dos familias de nota. Contrato del destino: `DocumentoParaDestino.tipo` acepta
  `nota_de_debito` (anotado en `cuentas-por-pagar.md` como pendiente de CP1: es un cargo). Bajas: la factura con una nota de
  débito vigente no se anula y con una anulada no se elimina (textos «de crédito o de débito»); anular o eliminar una nota de débito
  bloquea la factura (`for update`) y exige que las notas de crédito sigan cabiendo en total e IVA sin ella
  (`exigirQueLaBajaRespeteElTope`); si no, `NotaDeDebitoSostieneNotasDeCredito`, que responde **422** como las demás bajas
  (`ReglaDeNegocioInfringida`; el diseño decía 409). Auditoría con las acciones y el recurso de siempre. Aviso a agentes: «Verifique con su
  contador si debe retener sobre esta nota de débito.». `puedeAnular` de la ficha de una nota de débito no mira el tope (lo
  rechaza el servidor al anular). Falta R3-5 (retenciones, bloqueado por el contador), el cliente (R3-6, R3-7) y el QA.
- 2026-10-20 — **Libro de compras L4-4 (servidor, core/intercambio): lectura cruda y segura de archivos de filas.** Puerto
  `LectorDeFilas.leerFilas(archivo, encabezadosEsperados)` (implementa `LectorDeFilasDeArchivo`; se obtiene con
  `crearLectorDeFilas()` de `core/intercambio/contexto.ts`) y `LibroDeExcel.leerFilas` en exceljs. El formato se detecta por
  el contenido (`detectarFormato`): `PK\3\4` es xlsx (pasa por `ValidadorDeXlsx`), BIFF da `ExcelAntiguoNoAdmitido`, texto que
  empieza con `<` (HTML o XML) da `ArchivoDeTextoNoAdmitido`, NUL, UTF-16 o vacío dan `ArchivoNoEsExcel`, y el resto es CSV
  (UTF-8 o Windows-1252, BOM quitado). `LectorDeCsv` propio, sin dependencia nueva (RFC 4180, separador `,` `;` o tabulador por
  la primera línea). Topes: 5 MB, 10,000 filas, 200 columnas, 4,000 caracteres por celda. Las celdas salen como texto (fechas
  `aaaa-mm-dd`, fórmulas por su valor, sin valor o con error vacía) y los encabezados se buscan entre las 20 primeras filas
  (gana la fila con más coincidencias, comparadas sin tildes, mayúsculas ni `. : # ( )`); devuelve `reconocidos` y
  `noReconocidos`, o `EncabezadosNoEncontrados` con los esperados. Sin lógica de la SAT.

- 2026-10-20 — **Libro de compras L4-8 (servidor, terceros): orden `terceros.crear_proveedor_desde_dte`.** La atiende
  `CrearProveedorDesdeDte` (`terceros/aplicacion/casos-uso/papeles/`): `datos: { nit, nombre, tipoDePersona,
puedeCrearProveedores }`, respuesta `{ proveedorId, terceroId, creado }`. Busca por NIT en la cuenta (`buscarPorNit` en
  `RepositorioTerceros`): si no existe crea el tercero (jurídica: `razon_social`; individual: `nombres`) con papel de proveedor
  activo; si existe sin el papel se lo asigna; si ya es proveedor activo devuelve el suyo (`creado: false` en ambos); si el
  papel está inactivo, `proveedor_inactivo` (se reactiva en Proveedores). El mediador no lleva permisos, así que quien manda
  pasa `puedeCrearProveedores` (su usuario tiene `proveedores.crear`); en falso responde `sin_permiso` (403). Como el alta de
  proveedores, no audita (no es baja ni inactivación) y no publica eventos (la transacción es de quien llama). Sin datos
  fiscales: los guarda Libro de compras (opción C). Consumidor final se rechaza.

- 2026-10-20 — **Libro de compras R3-7 (cliente): nota de débito del proveedor en el formulario de registro.** `NDEB` se puede
  elegir (ya no dice «próximamente»). Pide «Factura que aumenta esta nota» (vigentes del proveedor, **solo las del libro** y sin la
  factura especial; el destino se toma de la factura) y «¿Por qué cobra más el proveedor?» (`claseDeCargo`: Diferencia de precio,
  Intereses, Otros cargos; opcional, con ayuda corta). Con «Intereses» la primera línea sin concepto se propone con el concepto
  activo de gasto financiero (nombre con «financier…» y si no «interés…»); si no existe, un aviso dice cómo seguir. La casilla
  «Se muestra en reportes SAT» queda marcada y deshabilitada con su explicación. Los errores `nota_con_iva_de_factura_exenta`,
  `nota_de_debito_con_iva_de_factura_sin_iva`, `nota_supera_la_factura`, `factura_no_sirve_para_la_nota` e
  `iva_de_notas_excede_el_de_la_factura` salen en el campo de la factura; `nota_de_debito_anterior_a_la_factura`, en la fecha de
  emisión. Los avisos (agentes, intereses) y el motivo `nota_de_debito_tardia` ya los mostraba la vista previa.

- **2026-10-20 — Libro de compras, L4-1 y L4-2 (otros impuestos e IDP escrito, vía a mano).** Migración `0019_l4_otros_impuestos_e_idp_escrito`
  (`when` 1792478380111): `otros_impuestos numeric(14,2) not null default 0` en documentos y líneas, `idp_escrito boolean` en la línea;
  `totales_cuadran` suma los otros impuestos en ambas tablas; `lineas_de_documento_idp_calculado` pasa a `idp_escrito or (sin vigencia
e idp = 0) or (con vigencia e idp = fórmula)` (antes, una línea sin combustible con IDP distinto de cero pasaba por el `null` de la
  fórmula; ahora se rechaza); check nuevo `idp_escrito_positivo`. Dominio: `LineaEscrita` suma `otrosImpuestos` e `idp`, `LineaCalculada`
  e `TotalesDelDocumento` suman `otrosImpuestos` (y `idpEscrito` en la línea); los otros impuestos se restan del gravado y quedan en el
  costo; el motivo `exento` exige `exento > 0` y `exento + otros = total`. Cuerpo de calcular y registrar: por línea `otrosImpuestos` y
  `idpEscrito` (monto, `null` o cero = se calcula de los galones); el DTO de línea trae `otrosImpuestos` e `idpEscrito` (booleano) y el
  de totales, `otrosImpuestos`. El combustible sin galones es error; con IDP escrito y galones se compara y, si difieren, aviso; sin
  tasa en la fecha, aviso y se guarda sin vigencia. **L4-2b no va:** la base del ISR sigue siendo `total − iva` (los otros impuestos
  quedan dentro) hasta que conteste el contador (L4-c1). Falta el cliente (L4-3) y la bandeja.
- **2026-10-20 — Libro de compras, decisiones del usuario sobre L4-c1 y L4-c3 (servidor).** Migración
  `0020_l4_recibo_fel_y_factura_especial_limpia`: el motivo `recibo_fel` entra en `documentos_motivo_fuera_del_libro_valido` y en
  `documentos_fel_con_autorizacion`; check nuevo `documentos_recibo_fel_de_la_familia` (`recibo_fel` solo con `tipo = 'recibo'` y
  `tipo_dte in ('RECI','RDON')`); check nuevo `documentos_factura_especial_sin_otros` (`tipo <> 'factura_especial' or (otros_impuestos = 0
and idp = 0)`). `tipo_dte_de_la_familia` y `muestra_segun_motivo` ya servían tal cual. Dominio: la regla A1 queda «toda **factura** FEL
  al NIT de la empresa va en el libro»; el recibo FEL es la excepción (`evaluarFueraDelLibro` valida tipo, código, autorización y NIT
  receptor, que si se escribe debe ser el de la empresa: `recibo_fel_incoherente`, 400; si se omite se guarda el de la empresa); queda
  fuera del libro, sin crédito ni retenciones, y el `RDON` avisa «Donación: deducible solo en el ISR sobre utilidades…». Una factura
  especial con otros impuestos o IDP (escrito o de galones) en alguna línea da `factura_especial_sin_otros_impuestos` (400, «Una factura
  especial no lleva otros impuestos ni IDP.»). Diseño §3.3b: el bloqueo `recibo_a_la_empresa` de la bandeja ya no aplica (el recibo entra
  `pendiente`). Falta en el cliente el motivo `recibo_fel` (selector y textos) y el aviso.

- **2026-10-20 — Libro de compras, L4-3 (cliente): otros impuestos e IDP escrito en el formulario, la ficha y la vista previa.** En cada
  línea, la sección plegable «Más montos de la factura» (se abre sola si trae un monto o un error) con «Otros impuestos (tasa municipal,
  turismo, timbre…)»; en combustible, «Escribir el IDP que dice la factura», con combustible y galones opcionales (juntos o ninguno; con
  ellos el aviso del servidor dice si no cuadra). La factura especial no los muestra ni los manda. Errores en su campo de la línea,
  también antes de enviar (negativos; exento + IDP + otros mayores que el total). Totales de la vista previa y de la ficha muestran
  «Otros impuestos» si no es cero; la línea de la ficha rotula «IDP (el de la factura)». La lista no cambia: el servidor no trae
  los otros impuestos en el listado.

- **2026-10-20 — Libro de compras, motivo `recibo_fel` en el cliente.** El motivo entra en `MotivoFueraDelLibro`, con su texto en
  `MOTIVOS_FUERA_DEL_LIBRO` («Recibo FEL emitido a la empresa (no es documento del IVA): se registra para respaldar el gasto o la
  donación, sin crédito fiscal.») y su nombre en el selector. Los códigos `RECI` («Recibo») y `RDON` («Recibo por donación») van en el
  grupo «Recibos» del selector de código SAT, antes de «Recibo (sin FEL)», que no cambia (`sin_fel`). Al elegir `RECI` o `RDON` el
  motivo se fija en `recibo_fel` (sin selector, con su explicación), el NIT receptor se propone con el de la empresa (si ya llegó; si
  no, al llegar) y la autorización de la FEL es obligatoria; el cuerpo manda el código de la SAT. Las reglas nuevas están en
  `reglas-del-formulario-de-documento.ts` y tienen pruebas. El aviso de donación (`RDON`) lo devuelve el servidor y se muestra por los
  avisos del registro que ya existen. Pendiente de decisión: un recibo `RECI` a otro NIT queda con el motivo fijo y el servidor lo
  rechaza (`recibo_fel_incoherente`); el usuario debe decidir si debe ofrecerse «otro NIT» en ese caso.

- **2026-10-20 — Libro de compras, L4-5 (servidor, datos de la bandeja de DTE recibidos).** Migración `0021_l4_bandeja_de_dte`
  (`lotes_de_dte` y `dte_recibidos` con todos los checks, llaves compuestas, únicos, índices y `politicaPorEmpresa()`; `...marcasDeTiempo`
  y `...autoria`) y migración custom `0022_l4_autorizacion_registrada_fuera` (función `security definer`, `stable`, con
  `search_path = pg_catalog, libro_de_compras`, sin permiso para el público y con `execute` solo para `arrancar_app`). Según la
  respuesta L4-c, la función dice sí solo si la autorización está vigente en **otra empresa de la misma cuenta** de la empresa
  activa; para otra cuenta, la propia empresa o una anulada dice no (sin avisar nada). Las migraciones se renumeraron respecto del diseño
  (la `0021` del diseño pasó a `0022`). Dominio mínimo: `estado-de-dte.ts` (estados, motivos de bloqueo y transiciones) y la entidad
  `DteRecibido` (registrar, devolver a pendiente, descartar con motivo, bloquear); `LoteDeDte`. Repositorios Drizzle de lotes y de
  filas con sus puertos. Pruebas: dominio y de integración (checks, llaves, único por empresa, RLS, función y repositorios). El enlace
  con lo registrado a mano (registrar enlaza, anular o eliminar devuelve a `pendiente`) **no** va aquí: el diseño lo asigna a L4-9.
- **2026-10-20 — Libro de compras L5-0 (servidor).** Decreto 22-2026: columna `iva_exento` en `vigencias_de_combustible`
  (migración `0023`), con DTO, esquema y Excel; en una línea de combustible con vigencia exenta se propone el exento
  `total − idp − otros` con IVA 0, y un exento distinto escrito se respeta con aviso. La vigencia del decreto no se siembra:
  la carga el usuario en Combustibles (ver el diseño). Recibo FEL (RECI/RDON) a otro NIT: se acepta como `fel_a_otro_nit`, fuera
  del libro. Pendiente del cliente: casilla «Exento de IVA» en la ventana de vigencias (sin ella un PUT la deja en `false`).

- **2026-10-20 — Libro de compras L5-1 (cliente, exención de IVA de la tasa de combustible).** La ventana de la tasa tiene la casilla
  «Exento de IVA en esta vigencia» (interruptor, con la ayuda del Decreto 22-2026) y la historia de tasas muestra la insignia «Exento de
  IVA» en las que lo son. El servicio manda y recibe `ivaExento`. Si documentos ya usan la tasa, el error del servidor marca en su campo
  lo que el cambio contradice (`conflicto-de-vigencia-de-combustible.ts`: exención, tasa, etanol o inicio; si solo cambió el cierre,
  «Vigente hasta»); el servidor no dice qué campo, así que el mensaje se reparte según lo que cambió el usuario. Con pruebas de la
  lógica pura. Pendiente: que el servidor mande el campo en `detalles` si se quiere una señal exacta.

- **2026-10-20 — Libro de compras L5-1a (servidor, libro del período).** `GET /api/libro-de-compras/libro?periodo=AAAA-MM`
  (permiso `libro.ver`) arma el libro con una sola consulta por período (documentos vigentes con `muestra_en_reportes_sat`,
  sumados por documento y categoría de línea: bien, servicio, combustible y activo fijo) y la función pura
  `dominio/libro/fila-del-libro.ts`, que reparte las columnas y pone el signo (nota de crédito negativa, nota de débito
  positiva, vendedor de la FESP, IDP aparte, «exento y no afecto» = exento + otros impuestos, regímenes sin IVA en su columna,
  IVA con y sin crédito con su motivo). Completo o simplificado según `regimen_iva_de_la_empresa` de los documentos (sin
  documentos, el régimen que rige en el período). Resumen mensual, avisos y, aparte, `GET …/libro/anulados`. Se declaran
  `libro.ver` y `libro.exportar`. Pendiente: Excel de tres hojas (`escribirVarias` en el core) y el PDF, en pasos siguientes.
- **2026-10-20 (L5-1b, cliente del libro):** página «Libro de compras» en Reportes (`libro-de-compras.libro.ver`): período
  (mes anterior por omisión), encabezado con empresa, NIT y tipo de libro, avisos, tabla completa o simplificada que se
  desplaza dentro de su contenedor en el celular, notas de crédito en rojo con enlace a la ficha, totales al pie, leyenda,
  resumen en tarjetas y pestaña «Anulados del período» (solo pantalla). Excel y «PDF con folios» quedan deshabilitados
  («próximamente») hasta que el servidor los ofrezca.
- **2026-10-20 (L5-3b, cliente del libro):** se activan «Exportar a Excel» (`libro.exportar`) y «Ver borrador (PDF)», este
  último con la nota de que no lleva folio ni gasta hojas. «Emitir con folios» (`libro.emitir`) abre una confirmación con
  el último folio, el folio en que empezará y el aviso de que gasta hojas; si el período ya se emitió pide el motivo.
  Al terminar descarga el PDF y avisa el rango de folios (si la descarga falla, dice que el libro sí se emitió). Sección
  «Emisiones del período» (fecha, rango de folios, vigente o sustituida, motivo y «Descargar copia») y «Corregir el último
  folio» (número y motivo). Errores 409, 400 y 422 con texto que dice cómo seguir. La lista de emisiones del servidor no
  devuelve quién emitió: queda pendiente agregarlo al DTO para mostrar «emitida por».
- **2026-10-20 — Libro de compras L5-1 (Excel) y L5-3a (PDF con folios), servidor.** `GET …/libro/exportar?periodo=` (`libro.exportar`)
  baja un `.xlsx` de tres hojas (Libro, Resumen, Anulados) con el dinero como número; el core suma `escribirVarias` al puerto
  `LibroDeExcel`. PDF con `pdfkit` en versión exacta 0.20.2 (más `@types/pdfkit` 0.17.6), fuente Noto Sans Regular y Bold
  (OFL) en `servidor/recursos/fuentes/` con su licencia (el `Dockerfile` la copia a la imagen) y `mem_limit: 1g` al servicio
  `app`. Paginación propia en el dominio (`paginarLibro`: 32 filas por hoja, «Vienen» y «Van», «Total del período» en la última;
  la hoja final es siempre el resumen mensual, así que un libro gasta `ceil(filas/32) + 1` folios, mínimo 2). Textos del usuario
  por `textoParaElPdf` (NFC, sin controles ni marcas de dirección, recorte a 60 con «…») y lo que la fuente no tiene sale como
  «?»; tope de 5,000 filas (422 `libro_con_demasiadas_filas`); una generación a la vez (`Semaforo`) y 5 emisiones o 10
  borradores por minuto por usuario. Migraciones `0024` (tablas `foliacion_del_libro` y `emisiones_del_libro`, esta de solo
  agregar con `politicasDeSoloAgregarPorEmpresa()`) y `0025` (exclusión de folios traslapados). Rutas: `POST …/libro/emisiones`
  (`libro.emitir`, consume los folios y guarda el PDF en `core.archivos` en la misma transacción; 409 `emision_sin_cambios`
  si nada cambió; motivo obligatorio al reemitir), `GET …/libro/emisiones` (lista y último folio), `GET …/libro/emisiones/:id/pdf`
  (copia), `GET …/libro/pdf` (borrador sin folio) y `PUT …/libro/foliacion` (corregir el último folio, con auditoría).
  Permiso nuevo `libro.emitir`. `npm audit fix` subió `sharp` a 0.35.5 (avisaba alta antes de este paso).
- **2026-10-20 — Libro de compras L5-4a, L5-5a y L5-6a (servidor, retenciones, constancias, por resolver y enteros).**
  Migraciones `0026_l5_retenciones_por_resolver` (cuatro columnas, cuatro checks e índice parcial en `retenciones`; pone
  `pendiente` a las retenciones con monto de documentos ya anulados) y `0027_l5_enteros_de_retenciones` (la tabla con sus
  checks, índice y RLS). El check `retenciones_resolucion_completa` es más estricto que el del diseño:
  sin resolver, la nota, la fecha y el autor deben ser nulos. Rutas en `/api/libro-de-compras/retenciones`: reporte del
  mes (`?mes=AAAA-MM&grupo=&constancia=con|sin|todas&documentos=vigentes|anulados|todos`, `retenciones.ver`) con los cuatro
  grupos de entero (`iva_agentes`, `isr_opcional`, `iva_factura_especial`, `isr_factura_especial`), su plazo con feriados,
  retenido, pagado, diferencia, estado (`sin_retenciones`, `pendiente`, `vencido`, `enterado`, `con_diferencia`) y aviso de
  vencido (apagado si hay pagos); `/exportar` (Excel, `.exportar`); `PUT :id/constancia`, `DELETE :id/constancia {motivo}`,
  `POST constancias` (lote de hasta 200, todo o nada, errores en `detalles.filas[{indice, campo, mensaje}]`) y
  `PUT :id/resolucion` (`.constancias`); `GET por-resolver?estado=pendiente|resueltas` con `accionSugerida`; enteros en
  `/enteros` (`GET ?anio=` con `.ver`; `POST`, `PUT :id`, `POST :id/anular` con `.enterar`, varios pagos por mes y grupo).
  Eliminar un documento con una retención con constancia o con su mes y grupo enterado queda bloqueado
  (`documento_con_constancia`, `documento_con_retencion_enterada`); anular deja sus retenciones con monto `pendiente` y
  avisa «Quedan N retenciones por resolver» y, si el mes se enteró, «Ese mes ya se enteró: rectifique el entero»; al
  registrar en un mes ya enterado el aviso de plazo vencido se cambia por «pague la diferencia». Las retenciones en cero
  salen marcadas (`enCero`) y no suman (el diseño decía que no salían). Pendiente: afinar el formato del número de
  constancia con un PDF real (L5-C4).
- **2026-10-20 — Libro de compras L5-4b (cliente, retenciones).** Tres páginas en Reportes (menú «Retenciones», permiso
  `retenciones.ver`) unidas por una navegación de pestañas con rutas propias, así cada una conserva su composable y sus
  120 líneas: `/libro-de-compras/retenciones` (mes), `…/por-resolver` y `…/enteros`. **Mes:** selector de mes (el anterior al
  abrir) y filtros de grupo, constancia y documentos; una tarjeta por grupo con retenido, pagado, lo que falta, plazo
  («Vence el» / «Venció el»), estado y aviso en rojo si está vencido, con atajo «Registrar pago»; tabla en pantallas
  anchas y tarjetas en el celular, con las retenciones en cero atenuadas y marcadas «En cero» (con lo propuesto y el
  motivo); selección múltiple de las que no tienen constancia, con «Marcar las N sin constancia» y una barra fija con el
  total; ventana de constancias en lote (número y fecha por fila, «Misma fecha para todas», los errores del servidor salen
  en su fila y en el campo) que sirve igual para anotar o corregir una; quitar constancia pide motivo y resume lo que
  pasa; los documentos anulados van en su propia tabla; Excel con los mismos filtros e Imprimir (`window.print()`).
  **Por resolver:** pendientes y resueltas, con la acción sugerida en lenguaje llano («Anule la constancia en
  Retenciones Web de la SAT.») y la ventana de resolución (la resolución sugerida queda escogida cuando solo hay una cosa
  por hacer; nota obligatoria salvo al volver a «pendiente»); la pestaña muestra cuántas hay pendientes. **Pagos a la
  SAT:** matriz del año (12 meses por 4 grupos) con estado y «pagado de retenido»; cada celda abre sus pagos (vigentes y
  anulados) y desde allí se registra, corrige o anula con motivo; la ventana del pago propone la fecha de hoy y lo que
  falta, y dice cómo quedaría el mes. Lógica pura con pruebas en `composables/retenciones/` (49 pruebas); textos en
  `textos-de-retenciones.ts`. Sin cambios en el servidor.
- **2026-10-20 — Libro de compras L5-7a y L5-8a (servidor, períodos: control, declarar, reabrir y rectificar).**
  Migración `0028_l5_periodos_y_declaraciones`: `periodos` (PK empresa y mes; abierto o declarado) y
  `declaraciones_de_periodos` (de solo agregar con `politicasDeSoloAgregarPorEmpresa()`; declaración, reapertura y
  rectificación con su foto de totales en jsonb y la diferencia). Cambios al diseño por lo que decidió el usuario: el
  número del formulario y la fecha de presentación son **opcionales** (sin fecha vale hoy; sin formulario se propone el del
  régimen del período) y el bloqueo es **por empresa**. **Dónde vive el ajuste:** en la configuración
  `libro-de-compras.periodos.control_de_declarados` (solo empresa, `auditada` desde AUD-1, 2026-12-23; pública): no hace
  falta una tabla más; quién y cuándo salen de `core.configuraciones`
  (`actualizado_por`/`actualizado_en`) y el motivo, de la auditoría `corregir`. `ControlDePeriodos` ya bloquea (`estadoDe(periodo,
'consultar' | 'bloquear')`, `bloqueados()`): registrar con el período pedido (también lo de la bandeja), anular, eliminar y
  cambiar o quitar una vigencia del régimen que cubra un período declarado (`vigencia_fiscal_en_periodo_declarado`) responden
  409 `periodo_declarado` con `detalles.periodoPropuesto` y `propuestaEnPlazo`; `bloquear` toma la fila con `for share` contra el
  `for update` de declarar. No bloquea constancias, enteros, «por resolver» ni una nota de crédito recibida en otro mes. La vista
  previa solo avisa. Sin período pedido, si el que corresponde está declarado y bloqueado se usa el primer período abierto
  (dentro del art. 20 si lo hay; si no, fuera de plazo y el IVA va al costo) con un aviso; la nota de crédito no tiene
  alternativa. Con el bloqueo apagado, el aviso genérico «puede estar declarado» se reemplaza por «se declaró el … (SAT-2237 nº …)».
  Rutas en `/api/libro-de-compras/periodos`: `GET ?anio=` (12 meses con estado, última declaración y `control`), `GET :periodo`
  (historial con foto y diferencia, `cambioDesdeLaDeclaracion` y `revision`), `POST :periodo/declarar` (`periodos.declarar`),
  `POST :periodo/reabrir {motivo}` (`periodos.reabrir`, auditoría `reabrir`), `POST control/encender {motivo}` (`periodos.declarar`) y
  `POST control/apagar {motivo}` (`periodos.reabrir`, auditoría `corregir`). Declarar funciona siempre; con el bloqueo
  apagado, declarar un período ya declarado es una rectificación sin reabrir. La foto es el resumen del libro (mismo código del
  libro) con la huella; los rubros del SAT-2237 se suman cuando exista L5-2a. Avisos al declarar: los DTE pendientes en la
  bandeja solo si hay lotes que toquen el período, y que los emisores pueden anular DTE hasta el vencimiento. Eventos
  `libro-de-compras.periodo_declarado` y `periodo_reabierto`. Pendiente: avisos de conciliación (esperan L4-10) y la página (L5-8b).

- **2026-10-20 — Libro de compras L5-2a (servidor, datos para el SAT-2237).** `GET /api/libro-de-compras/libro/sat-2237?periodo=AAAA-MM`
  (`libro.ver`) y `…/sat-2237/exportar` (`libro.exportar`, Excel de tres hojas: Rubros, Operaciones y Proveedores). Solo el
  régimen general (el del período: el de sus documentos o, sin ellos, el vigente) devuelve `{ aplica: true, formulario:
'SAT-2237', rubros, segmento9, proveedores, facturasEspeciales, casillas: null, avisos }`; el pequeño contribuyente recibe
  `{ aplica: false, formulario: 'SAT-2046', mensaje }` (las compras no se declaran) y los demás `formulario: null`; el Excel de
  estos responde 422 `sat_2237_no_aplica`. **Rubros** (nueve, siempre): combustibles, activos fijos, servicios, otras compras,
  importaciones (reservado, en cero), pequeño contribuyente, regímenes sin IVA, exento y no afecto y combustible exento por el
  Decreto 22-2026 (este último informativo, ya incluido en el exento); cada uno con base e IVA de facturas (y FESP), notas de
  débito, notas de crédito (en negativo) y neto; solo los documentos con crédito entran a los rubros del crédito.
  **Segmento 9:** cantidad y base (sin signo) de facturas, pequeño contribuyente, regímenes sin IVA, FESP, NCRE y NDEB del libro.
  **Proveedores:** por NIT, solo con crédito, notas neteadas en su proveedor (con aviso si queda en cero o negativo), del mayor
  al menor crédito, y la FESP aparte por NIT o CUI del vendedor, cada lista con su total. **Mapa de casillas:**
  `dominio/libro/casillas-del-sat-2237.ts`, todo «por confirmar» y sin versión (L5-2c espera la captura). Decisión: la FESP
  cuenta en «otras compras»/«servicios» según su línea. Pruebas: dominio (`datos-del-sat-2237.prueba.ts`) y API
  (`libro-de-compras-libro-sat-2237.api.prueba.ts`).
- **2026-10-20 — Libro de compras L5-2b (cliente, datos para el SAT-2237).** Página hermana del libro,
  `/libro-de-compras/libro/sat-2237` (menú Reportes «Datos para el SAT-2237», permiso `libro.ver`; el Excel pide
  `libro.exportar`), en vez de una pestaña: el libro ya está cerca de las 120 líneas, su pestaña es un interruptor
  libro/anulados y esta vista tiene su propio Excel y su propia respuesta (puede no aplicar). Lleva el mismo selector de
  período y un enlace «Libro de compras» para volver. Muestra la nota de que las casillas exactas se completan con la
  captura del formulario vigente, los avisos, los rubros (base e IVA de facturas, notas de débito, notas de crédito y
  neto; la nota de cada rubro bajo su nombre, visible también en el celular; los rubros sin movimiento van atenuados pero
  presentes), el segmento 9, el detalle de proveedores y las facturas especiales ordenados por crédito (con el aviso de
  neto en cero o negativo dentro de la fila). Si no aplica, explica el motivo y el formulario que corresponde (SAT-2046).
  Las tablas se desplazan dentro de su región, no la página. Lógica pura en `datos-del-sat-2237.ts` con pruebas.

- **2026-10-20 — Libro de compras L5-7b y L5-8b (cliente, períodos).** Página «Períodos» en Operación
  (`/libro-de-compras/periodos`, permiso `periodos.ver`) y su detalle (`…/periodos/AAAA-MM`). **Lista:** selector de año
  y una tarjeta por mes (declarado, abierto o sin terminar; última declaración, quién y formulario; toda la tarjeta lleva
  al período) y, arriba, el **bloqueo de períodos declarados** con lo que bloquea y lo que no, quién lo cambió y cuándo;
  encenderlo pide confirmar con resumen (`periodos.declarar`) y apagarlo pide motivo (`periodos.reabrir`). **Detalle:**
  revisión previa a declarar (avisos, nunca bloquean), «Cambios desde la declaración» (cifras declaradas contra hoy con el
  cambio, y las facturas registradas o anuladas después, con enlace a su ficha; si el libro cambió sin que lo expliquen
  altas ni anulaciones, remite a la auditoría), historial (declaraciones, rectificaciones y reaperturas) y las acciones
  Declarar o «Declarar de nuevo (rectificación)» (formulario, número y fecha opcionales; el resumen dice si queda
  bloqueado) y Reabrir (motivo y resumen). Declarar se ofrece con el mes terminado y, si está declarado, solo con el
  bloqueo apagado; los errores del servidor (`periodo_sin_terminar`, `periodo_ya_declarado`, fecha y número) salen en la
  ventana. **Registro de facturas:** el error `periodo_declarado` sale en el campo período y en el aviso del formulario con
  el botón «Usar <mes>» (aviso de que el IVA irá al costo si `propuestaEnPlazo` es falso; sin propuesta, explica que la
  nota de crédito va en su mes y lleva a Períodos). **Ficha:** anular o eliminar en un período bloqueado deja un aviso
  con el motivo y el enlace a Períodos. La bandeja (L4-9) aún no existe: su botón queda para cuando se programe. Lógica
  pura con pruebas en `composables/periodos/` y `errores-del-registro.prueba.ts`; textos en `textos-de-periodos.ts`. Sin
  cambios en el servidor.

- **2026-10-20 — Libro de compras L5-9a (servidor, análisis de compras).** Cinco análisis con permisos `libro-de-compras.analisis-de-compras.ver`
  y `.exportar` (un solo par). Todos reciben `?desde=AAAA-MM&hasta=AAAA-MM` (máximo 24 meses; si no, 400
  `rango_de_periodos_invalido`), cuentan solo documentos vigentes del libro, las notas de crédito restan y cada uno tiene su
  `GET /api/libro-de-compras/analisis/<ruta>` y `…/exportar` (Excel de una hoja, `<ruta>-AAAA-MM-a-AAAA-MM.xlsx`). Todas las
  respuestas empiezan con `desde` y `hasta` (primer día de mes) y llevan el dinero como texto. Rutas: `compras-por-proveedor`
  (`{ filas: [{ proveedorId, nit, nombre, documentos, total, base, ivaConCredito, ivaSinCredito, exentoYNoAfecto, idp, retenido,
neto }], total }`, con `incluirFueraDelLibro=true` entran también los documentos fuera del libro; NIT y nombre son los del
  documento más reciente), `compras-por-concepto` (`{ filas: [{ conceptoId, concepto, tipo, lineas, base, ivaConCredito,
ivaAlCosto, costo }], total }`, costo = `total − iva + iva_no_acreditable`), `iva-al-costo` (`{ motivos: [{ motivo, lineas: [{
documentoId, periodo, fecha, tipoDte, serie, numero, nitDelProveedor, proveedor, numeroDeLinea, concepto, ivaAlCosto }],
subtotal }], total }`), `activos-fijos` (`{ filas: [{ …documento, numeroDeLinea, concepto, descripcion, costo, ivaConCredito }],
total: { costo, ivaConCredito } }`) y `combustibles` (`{ combustibles: [{ combustible, meses: [{ periodo, galones, idp, base,
iva, exentoYNoAfecto, exentoPorDecreto, aviso }], subtotal }], total }`; galones con tres decimales; `combustible: null` y el
  aviso «IDP según la factura, sin galones» para el IDP escrito sin catálogo). Diseño: un caso de uso genérico
  (`ConsultarAnalisis` y `ExportarAnalisis`) parametrizado por una `DefinicionDeAnalisis` por reporte (Estrategia); las consultas
  agregan en SQL (`ConsultasDeAnalisisDrizzle`). Decisiones: el NIT y el nombre del proveedor salen del documento más reciente
  (no se lee `terceros`, para no cruzar módulos); lo retenido suma las retenciones practicadas del documento; la hoja de cada
  Excel lleva subtotales y total. Pruebas: dominio (`analisis.prueba.ts`) y API (`libro-de-compras-analisis-compras` y
  `-lineas`, con dos meses de compras).

- **2026-10-20 — Libro de compras L5-9b (cliente, análisis de compras).** Página «Análisis de compras» en Reportes
  (`/libro-de-compras/analisis`, permiso `analisis-de-compras.ver`; Excel con `.exportar`; imprimir con `window.print()`): rango
  desde-hasta (enero al mes en curso por omisión; avisa en la pantalla si va al revés o pasa de 24 meses, sin pedirlo al
  servidor) y cinco pestañas con teclado (flechas, Inicio y Fin). Cada una con su tabla, totales y Excel; «Por proveedor» con
  la casilla «Incluir documentos fuera del libro»; «IVA al costo» agrupa por motivo con los textos de `textos-de-documentos.ts`
  y su subtotal; «Combustibles» marca los meses exentos por el Decreto 22-2026 y muestra el aviso de IDP sin galones; los
  documentos llevan a su ficha. Los resultados se guardan por pestaña mientras no cambie el rango. En el celular las tablas
  se desplazan dentro de su marco, con la primera columna fija en proveedor y concepto. Pruebas: `datos-del-analisis.prueba.ts`.

- **2026-10-20 — Libro de compras, L4-9 (servidor): completar, confirmar y descartar filas de la bandeja de DTE recibidos, y enlace
  con lo registrado a mano.** Rutas bajo `/api/libro-de-compras/dte-recibidos`: `GET` (filtros `estado`, `desde`, `hasta`, `busqueda`,
  `tipoDte`, `loteId`, `conProveedor`, `pagina`, `limite`; permiso `documentos.importar`) responde `{ elementos, total, pagina, limite }`,
  cada fila con sus datos del DTE, `estado`, `borrador` y, si está pendiente, su `propuesta` (`proveedorId` por NIT, `conceptoId` del
  último documento del proveedor, `destino` sugerido, `fechaRecepcion` igual a la emisión con `recepcionObligatoria` si la empresa es
  agente de IVA, `periodo` según la regla de siempre y el control de períodos, y `avisoDelPeriodo`); `PATCH` (`{ ids, cambios,
aplicarPropuestas }`, `documentos.importar`, todo o nada, hasta 500 filas) responde `{ elementos }`: `cambios` escribe a mano
  (`null` deja sin completar) y `aplicarPropuestas` llena los campos pedidos con la propuesta de cada fila («Usar la fecha de
  emisión»); `POST …/vista-previa` y `POST …/confirmar` (`{ ids, datosFiscalesPorProveedor? }`, hasta 100, `documentos.crear`, 20 por minuto por
  usuario) responden `{ resultados: [{ id, documentoId, avisos } | { id, error: { codigo, mensaje, detalles } }] }` (la vista previa trae `documento`
  en vez de `documentoId`); `GET …/:dteId/solicitud` (`documentos.crear`) responde `{ solicitud, avisos }` para «Abrir en el
  formulario» (un IVA que no cuadra no es error ahí: sale sin deducir y con aviso); `POST …/descartar` (`{ ids, motivo }`) responde
  `{ elementos }` y `POST …/:dteId/restaurar` responde la fila, con el permiso nuevo `dte-recibidos.descartar` y la auditoría `descartar`
  (acción nueva de `AccionAuditada`) y `reactivar`. `documentos.importar` queda declarado aquí (L4-7 lo usará para subir el archivo).
  Confirmar procesa por fecha de emisión (facturas antes que sus notas), cada fila en su transacción (`ConfirmadorDeFila`: revisa
  y prepara, crea el proveedor nuevo con `terceros.crear_proveedor_desde_dte` y el tipo de persona según el nombre, y registra con el
  mismo `RegistrarDocumento` del formulario). Una fila con error responde el suyo y no frena a las demás. El exento deducido sigue
  L4-c4 (`montos-del-dte.ts`: tolerancia en el IVA de `max(5, líneas)` centavos, sin exento negativo, notas y familias sin IVA no
  deducen); una fila con monto distinto de cero en una columna que el mapa no conoce (`encabezados_no_reconocidos` de su lote) no se
  confirma en lote. Un DTE registrado en otra empresa de la misma cuenta deja la fila `bloqueado` (y se libera sola al anularse
  allá); en otra cuenta no se avisa nada y sale el mensaje genérico. Registrar a mano un documento con FEL pasa a `registrado` la fila
  (también una descartada); anular o eliminar el documento la devuelve a `pendiente`. Decisiones: la marca «montos del resumen de la
  SAT» va en las observaciones del documento y en los avisos; `bloqueado` puede pasar a `descartado` (el diseño lo pedía y la tabla de
  transiciones de L4-5 no); como el importador aún no existe, el bloqueo se detecta al confirmar y al restaurar; el proveedor nuevo
  queda creado aunque el registro de esa fila falle; las respuestas de datos fiscales se aceptan por id del proveedor o por NIT.
  Pruebas: dominio, casos de uso y API (46 pruebas en cinco archivos).

- **2026-10-20 — Cuentas por pagar CP1-1 (servidor, módulo y datos).** Módulo `cuentas-por-pagar` generado (`dependeDe`:
  `libro-de-compras` y `bancos`, respuesta U10), con seis permisos del recurso `documentos` (`ver`, `registrar`, `autorizar`,
  `autorizar-propios`, `anular`, `eliminar`; sin `crear` ni `gestionar`) y la variable
  `cuentas-por-pagar.vencimientos.meses_por_omision` (0 a 12, un mes por omisión, niveles instalación y empresa, no pública).
  Esquema `cuentas_por_pagar` con la migración `0001_cp1_documentos`: `documentos` (una sola tabla para todos los tipos,
  por empresa, con checks de estado, notas, vencimiento, separación de funciones y anulación; llave compuesta hacia
  `libro_de_compras.documentos` por `(id, empresa, proveedor, destino)` y llave autorreferente `documentos_factura_fk`
  escrita a mano), `aplicaciones_de_notas` (por empresa; la nota se borra en cascada) y `condiciones_de_proveedor` (por
  cuenta, días de crédito 0 a 365). Mensaje de unicidad `documentos_documento_unico`. Pruebas de integración de checks,
  llaves y RLS. Diseño: `docs/modulos/diseno-datos-cuentas-por-pagar.md` (respuestas del 2026-10-20). El módulo del cliente
  quedó generado y vacío (sin entradas de menú) para el paso CP1-8.
- **2026-10-20 — Cuentas por pagar CP1-2 (servidor, recibir documentos).** `RecibirDocumento` atiende
  `cuentas-por-pagar.recibir_documento` dentro de la transacción de Libro de compras: todo tipo de documento entra como
  `pendiente` (U2); a los cargos se les propone el vencimiento (emisión más los días de crédito del proveedor, por cuenta; sin
  dato, emisión más `meses_por_omision` meses calendario con el día ajustado a fin de mes: 31-ene a 28-feb; con 0 días,
  contado) y la nota de crédito (sin vencimiento) se aplica sola desde que se recibe (U7), con su factura bloqueada:
  primero a la factura, luego a las notas de débito de esa factura de la más antigua a la más nueva; lo que sobra queda como
  saldo libre (los saldos se calculan, U4: neto = total − retenciones − lo aplicado). La nota de débito es un cargo con su
  propio vencimiento. Dominio puro: `propuesta-de-vencimiento` y `reparto-de-nota-de-credito`.
  `Mediador.retirarManejadoresDe(modulo)` (solo para pruebas) deja que las pruebas de Libro de compras cambien al módulo real
  por su doble (`instalarDestinoFalso`). Pruebas de API a través de Libro de compras (`cuentas-por-pagar-recibir.api.prueba.ts`).
- **2026-10-20 — Cuentas por pagar CP1-3 (servidor, bajas por aviso) y regla U6 de Libro de compras.** Cuentas por pagar
  escucha `libro-de-compras.documento_por_anular` y `documento_por_eliminar` (`AnularPorAviso` y `EliminarPorAviso`), siempre
  idempotentes y solo para su destino. Las reglas que pueden rechazar la baja son una lista de funciones
  (`dominio/reglas-de-baja.ts`, `REGLAS_PARA_ANULAR` y `REGLAS_PARA_ELIMINAR`) que la composición arma, así que contraseñas (CP3)
  y pagos (CP4) suman las suyas sin tocar los casos de uso: hoy `noTenerNotasAplicadas` (un cargo que no es nota de débito, con
  notas de crédito aplicadas) y, solo para eliminar, `noEstarAutorizado`. Anular borra las aplicaciones de la nota de crédito (vuelven al
  saldo de sus cargos) o las que recibió una nota de débito (vuelven al saldo libre de esas notas), deja `anulado` con el motivo
  y `estaba_autorizado`, y audita `anular` con la ficha tal como estaba (con sus aplicaciones). Eliminar audita `eliminar` y
  borra su fila antes de que Libro de compras borre la suya. El evento `cuentas-por-pagar.documento_anulado` (con
  `estabaAutorizado`) se publica **tras confirmar la transacción de Libro de compras**: `despuesDeConfirmar` en la unidad de
  trabajo y `PublicadorEventosTrasConfirmar` (si la transacción se deshace, el evento se descarta). U6: Libro de compras rechaza
  anular y eliminar si el destino no está activo (`destino_inactivo`: «Active Cuentas por pagar para dar de baja este
  documento.»), salvo que el destino mismo pida la baja. Pruebas de API de las bajas a través de Libro de compras
  (`cuentas-por-pagar-bajas.api.prueba.ts`).
- **2026-10-20 — Libro de compras L4-10 (servidor, conciliación por período).** `GET /libro-de-compras/dte-recibidos/conciliacion`
  (`periodo` como `AAAA-MM` o `AAAA-MM-01`, permiso `documentos.importar`) cruza en el momento los documentos vigentes del período
  (con `muestra_en_reportes_sat`) con la bandeja, primero por autorización FEL y luego por NIT, serie y número, y responde
  `{ periodo, hayDatosDeLaSat, resumen, resultados }` con ocho listas: cuadra, con diferencias (campo, Arrancar, SAT; manda el
  DTE, también por centavos de IVA), en la SAT y no en Arrancar (con su estado en la bandeja, incluidas las bloqueadas),
  registrado en otro período, en Arrancar y no en la SAT, sin datos de la SAT (el mes no lo toca ningún lote `bandeja`),
  anulado en la SAT y vigente aquí, y descartado. Lógica pura en `dominio/conciliacion/` (`conciliar`, `emparejar`,
  `CoberturaDeLotes`); consulta con `ConsultasDeConciliacionDrizzle`, sin tablas ni migración. Pruebas de dominio y de API
  (`libro-de-compras-dte-recibidos-conciliacion.api.prueba.ts`). Queda la conciliación liviana (L4-13) y la pantalla (L4-12).
- **2026-10-20 — Libro de compras, decisión U15 (servidor): intereses de la nota de débito.** La clase de cargo de la NDEB (R3-3)
  llegaba en la solicitud solo para el aviso y no se guardaba; ahora se guarda en `documentos.clase_de_cargo` (migración `0029`,
  con el check `documentos_clase_de_cargo_valida`: solo en la nota de débito) y viaja en el documento, la ficha y la
  vista previa. La lista sugerida de conceptos de gasto suma «Intereses y recargos a proveedores» (servicio, neutral para
  cualquier rubro) y la migración `0030` lo agrega a las empresas que ya tenían catálogo (no a las vacías, que lo reciben al
  sembrarse). Los análisis de compras de L5-9a (por proveedor, por concepto y los demás) excluyen los documentos con clase
  `intereses` porque son gasto financiero y no compra. Pruebas de API (`libro-de-compras-nota-de-debito-intereses.api.prueba.ts`).
  El cliente ya proponía el concepto por nombre («financier» o «interes»); falta que muestre la clase en la ficha.
- **2026-10-20 — Cuentas por pagar CP1-4 (servidor, días de crédito) y U14 b.** Cuentas por pagar aporta su sección al formulario
  de Proveedores: escucha `terceros.proveedor_guardado`, valida `secciones.cuentas-por-pagar` (`diasDeCredito` entero 0 a 365
  o `null` para el plazo por omisión, y `contarDesdeLaRecepcion` booleano; lo que no llega se queda como estaba; un valor
  inválido deshace el formulario con el error en `secciones.cuentas-por-pagar.<campo>`) y hace el _upsert_ en
  `condiciones_de_proveedor`, sin auditoría. Lectura: `GET /api/cuentas-por-pagar/proveedores/:proveedorId/condiciones`
  (permiso `terceros.ver`; sin fila devuelve `diasDeCredito: null` y `contarDesdeLaRecepcion: false`). U14 b: migración `0002`
  agrega `contar_desde_la_recepcion boolean not null default false`; `RecibirDocumento` toma la fecha de recepción de
  `libro_de_compras.documentos` (`DocumentosDeCompraDrizzle`, solo lectura de infraestructura) y, si el proveedor así lo
  pactó, el plazo corre desde ella (`fechaBaseDelPlazo`; nunca antes de la emisión, para no violar
  `vencimiento >= fecha_emision`). U14 a (vencimiento desde los abonos de la FCAM) queda pendiente: los abonos no llegan en
  `DocumentoParaDestino`. La entidad `DocumentoPorPagar` suma `ingresadoPor` (`creado_por`), base de la separación de funciones.
- **2026-10-20 — Cuentas por pagar CP1-5 (servidor, consultas) y U13.** Rutas de solo lectura con `cuentas-por-pagar.documentos.ver`: `GET /api/cuentas-por-pagar/bandeja` (pendientes del más antiguo al más nuevo, hasta 500, con `total`), `GET /api/cuentas-por-pagar/documentos` (filtros `proveedorId`, `estado` = un estado, `vigente` por omisión o `todos`, `tipo`, `emitidosDesde`, `emitidosHasta`, `soloVencidos`, `pagina` y `limite`; responde `{ elementos, total, pagina, limite }`), `GET .../documentos/:documentoId` (la ficha: lo mismo más `notas` y `aplicaciones`) y `GET .../proveedores/:proveedorId/saldo`. Todo documento sale con serie, número y proveedor (de Libro de compras y Terceros), `neto`, `aplicado` y `saldo` calculados (U4; en una nota de crédito el saldo es su saldo libre; anulado, cero), `vencido`, `esPropio` (el usuario lo ingresó o lo completó) y las acciones calculadas en el servidor (`puedeRegistrar`, `puedeAutorizar`, `puedeDesautorizar`, `puedeCambiarVencimiento`, `puedeAnular`, `puedeEliminar`; reglas de §3.1 y §4.7, como guía: el caso de uso revisa de nuevo). Por U13 el saldo del proveedor separa `porPagar` y `vencido` de `saldosDeudores` (saldo libre de sus notas, con la lista `notasConSaldoLibre`) y nunca los resta. U13: el contrato de `cuentas-por-pagar.recibir_documento` ahora responde `{ avisos: string[] }` y Libro de compras los suma a los suyos; una nota de crédito que deja saldo libre devuelve «Esta nota deja Q… a favor de la empresa porque la retención ya se practicó. Compénselo en la próxima factura o pida el reintegro al proveedor.».
- **2026-11-01 — Cuentas por pagar CP1-6 (servidor, completar y autorizar).** Rutas con `{ tags: Cuentas por pagar }`: `POST /api/cuentas-por-pagar/documentos/registrar { documentos: [{ id, vencimiento? }] }` (completar en lote, máx. 100, todo o nada; `documentos.registrar`; sin vencimiento queda el propuesto al recibir, una nota de crédito no admite vencimiento), `POST .../documentos/autorizar { ids }` (lote de hasta 100, todo o nada; `documentos.autorizar`), `POST .../documentos/:documentoId/desautorizar { motivo }` (U5; `documentos.autorizar`) y `PATCH .../documentos/:documentoId { vencimiento }` (`documentos.registrar`, cargos `registrado` o `autorizado`, sin auditoría). Las de lote y las de un documento responden con los `DocumentoPorPagarDto` ya recalculados (un arreglo, o uno solo en desautorizar y en el PATCH). Autorizar (U12: «aprobado para pago», no provisiona) manda primero `libro-de-compras.marcar_procesado` y después bloquea la fila de aquí (orden de §4.7), recorre los ids ordenados y separa funciones: quien lo ingresó en Libro de compras o lo completó necesita `autorizar-propios` (el caso de uso lo recibe del controlador); sin él, 403 `autorizacion_de_lo_propio` con el documento en el mensaje; con él, `autorizacion_propia = true` y auditoría `autorizar` (acción nueva de `AccionAuditada`) con la ficha anterior. Desautorizar exige motivo (1 a 300), manda `marcar_procesado(false)`, audita `devolver` y deja una lista de reglas (`REGLAS_PARA_DESAUTORIZAR`, vacía hasta los pagos de CP4). Eventos al confirmar: `cuentas-por-pagar.documento_autorizado` (con `autorizacionPropia`) y `cuentas-por-pagar.documento_desautorizado`. Sin migraciones. De paso, `AnularPorAviso` comparte con la anulación de CP1-7 la función `anularLoGuardado`.
- **2026-11-01 — Cuentas por pagar CP1-7 (servidor, bajas desde aquí).** `POST /api/cuentas-por-pagar/documentos/:documentoId/anular { causa, motivo }` (permiso `documentos.anular`; causas `error_de_captura`, `fel_anulada_por_el_emisor` y `no_corresponde_a_la_empresa`; motivo de 1 a 300; responde el `DocumentoPorPagarDto` ya anulado) y `DELETE /api/cuentas-por-pagar/documentos/:documentoId` (permiso `documentos.eliminar`; responde 204). Ninguna pide el permiso de Libro de compras, aunque dan de baja también el registro de allá. Anular revisa sus reglas sin bloquear (`DocumentoYaAnulado`, `DocumentoConNotasVigentes`, y la lista `REGLAS_PARA_ANULAR`), manda `libro-de-compras.anular_documento` con `origen: 'cuentas-por-pagar'` (Libro de compras bloquea, revisa período, notas y retenciones y no devuelve el aviso), bloquea la fila de aquí, revisa de nuevo y hace lo mismo que el aviso de baja (`anularLoGuardado`: deshace aplicaciones, anula, audita la ficha como estaba y publica `documento_anulado` al confirmar). Eliminar solo vale para `pendiente` o `registrado` sin notas (ni anuladas): lee primero la fila de Libro de compras con `for update` (puerto `DocumentosDeCompra.bloquear`), bloquea la de aquí, revisa `REGLAS_PARA_ELIMINAR`, audita `eliminar`, borra la de aquí y después manda `libro-de-compras.eliminar_documento` (la llave obliga a ese orden); sin evento propio. Errores nuevos: `documento_ya_anulado`, `documento_con_notas_vigentes`, `documento_no_eliminable` (anulado), `documento_con_notas`, `motivo_invalido`. Sin migraciones. La orden de anular de Libro de compras responde `void`, así que la anulación no devuelve aún sus avisos de período declarado ni de retenciones por resolver.
- **2026-10-20 — Libro de compras, decisión U15 (cliente): clase de cargo en la ficha.** La ficha de una nota de débito muestra
  «Clase de cargo» (Diferencia de precio, Intereses u Otros cargos; se omite si el documento no la lleva). El formulario de la
  NDEB propone el concepto de intereses por nombre y ahora prefiere el de la lista sugerida, «Intereses y recargos a
  proveedores», sobre cualquier otro gasto financiero o de intereses (después sigue buscando «financier» e «interes»; no
  usa conceptos inactivos). Pruebas puras de ambas cosas.
- **2026-10-21 — Libro de compras L4-11 y L4-12 (cliente): pantalla «DTE de la SAT» con la bandeja y la conciliación.** Ruta
  `/libro-de-compras/dte-recibidos` (permiso `documentos.importar`, menú Operación). Cuatro pestañas por estado (pendientes,
  registrados, descartados, bloqueados) con filtros (búsqueda, tipo, proveedor nuevo o existente, fechas de emisión), 50 por
  página y marcas por página. Pendientes: «Completar» en lote (concepto, destino, fecha de recepción o «Usar la fecha de
  emisión», y la factura que corrige si se completa una sola nota), «Confirmar» con vista previa (neto a pagar y avisos por
  fila, proveedores nuevos que se crearán, preguntas fiscales del proveedor con «Volver a calcular») y resultados fila por fila
  (las que fallan quedan pendientes y marcadas, con el error y qué hacer), y «Descartar» con motivo; las descartadas se
  restauran y las registradas llevan a su factura. Quinta pestaña, «Conciliación»: selector de mes (por omisión el anterior),
  ocho tarjetas con su conteo, lista del grupo abierto con diferencias (campo, Arrancar, SAT) y acciones (abrir la factura,
  «Registrar» que pasa a Pendientes buscando el número, descartar y restaurar). «Ingreso de facturas» suma el botón «Importar de
  la SAT» y el aviso «N DTE pendientes de la SAT» solo a quien tiene el permiso y hay pendientes. El botón «Cargar el archivo de
  la SAT» está deshabilitado con «Disponible pronto» hasta L4-6/L4-7. Los proveedores nuevos se crean al confirmar (el servidor lo
  hace dentro de la confirmación; no hay endpoint aparte). Queda sin programar «Abrir en el formulario». Lógica pura con pruebas
  en `composables/bandeja/`.
- **2026-11-01 — Libro de compras L5-2c y Datos para el SAT-2046.** Servidor: rubro `compras_sin_credito` (base más el IVA que fue al costo de los documentos fuera de plazo, no vinculados, de empresa sin crédito y nota de débito tardía); mapa de rubros a casillas de varios a uno y de uno a varios (`mapa-de-casillas-del-sat-2237.ts`, `casillas-del-sat-2237.ts`) con los nombres de las guías de Declaraguate marcados «sin confirmar (versión hasta 2026-08)» y sin números; importaciones preparadas para repartirse en cuatro casillas con `partes`; `vista-del-formulario-sat-2237.ts` con las secciones 5, 6 (máximo 10 proveedores, ordenados por base) y 9; el DTO trae `comoEnElFormulario` en lugar de `casillas`. Cliente: pestaña «Como en el formulario» con aviso de nombres sin confirmar y el anexo de facturas especiales aparte; página «Datos para el SAT-2046» con la guía paso a paso (menú Reportes del Libro de compras). Informe del contador en `docs/modulos/investigacion-sat-2237-y-2046.md`. Pendiente: SAT-2241 del pequeño contribuyente electrónico.
- **2026-11-01 — Cuentas por pagar CP1-8 (cliente, módulo y días de crédito).** El módulo del cliente (`cliente/src/modulos/cuentas-por-pagar/`) tiene su servicio `ApiCuentasPorPagar` con todas las rutas de CP1 (condiciones, saldo, bandeja, lista, ficha, completar, autorizar, desautorizar, cambiar vencimiento, anular y eliminar), sus tipos y sus textos (tipos de documento, estados, causas de anulación). Aporta al formulario de Proveedores la sección «Cuentas por pagar» (`secciones['cuentas-por-pagar']`: días de crédito con la ayuda «vacío = un mes; 0 es de contado» y el interruptor «Contar el plazo desde la recepción», U14 b) y a la ficha del proveedor el plazo en palabras y, si el usuario tiene `documentos.ver`, lo que se le debe con la empresa activa (por pagar, vencido y, aparte, lo que tiene a favor la empresa por notas de crédito, U13). `usarLecturaDeSeccion` (y su prueba) pasó de Libro de compras a `core/composables` porque ahora la usan dos módulos. El menú del módulo se llena con las pantallas de CP1-9 y CP1-10.
- **2026-11-01 — Cuentas por pagar CP1-9 (cliente, bandeja).** Página de Operación «Bandeja de cuentas por pagar» (`/cuentas-por-pagar/bandeja`, permiso `documentos.ver`; primera entrada del menú del módulo): tarjetas de los pendientes, del más antiguo al más nuevo, cada una con sus datos, el vencimiento propuesto al recibir en un campo de fecha editable (las notas de crédito no vencen y no llevan campo) y el enlace «Ver en el libro de compras» (solo con `libro-de-compras.documentos.ver`). Quien tiene `documentos.registrar` marca documentos (casilla por tarjeta, «Marcar todos» de 100 en 100 como el tope U11) y «Completar» en la barra fija de abajo: antes de enviar marca en la tarjeta el vencimiento vacío o anterior a la emisión, pide confirmar con un resumen y envía el lote todo o nada; los errores del servidor salen como aviso. Si la bandeja tiene más de 500, avisa de que se ven los más antiguos. Lo puro (vencimientos, errores, cuerpo y resumen de completar, selección por lotes) tiene pruebas. El estado de la tarjeta lo manda el servidor (`puedeRegistrar`); el cliente solo oculta por permiso.
- **2026-11-01 — Cuentas por pagar CP1-10 (cliente, documentos).** Páginas de Operación «Documentos por pagar» (`/cuentas-por-pagar/documentos`) y su ficha (`/cuentas-por-pagar/documentos/:documentoId`), ambas con `documentos.ver`. La lista tiene filtros (proveedor, estado —vigentes por omisión, por completar, por autorizar, autorizados, anulados, todos—, tipo, emitidos desde y hasta, solo vencidos), paginación de 50 y tarjetas que llevan a la ficha con estado, «Vencido», vencimiento, neto y saldo (en una nota de crédito, «Saldo a favor»). Quien tiene `documentos.autorizar` marca documentos con casilla y «Autorizar» en la barra fija, con confirmación que resume cuánto se aprueba a pagar (lotes de 100). Lo que el usuario ingresó o completó (`esPropio`) solo tiene casilla si tiene `autorizar-propios`; si no, la tarjeta dice «lo autoriza otra persona»; si el servidor rechaza con 403 `autorizacion_de_lo_propio`, su mensaje (que nombra el documento) queda a la vista en un aviso que se cierra a mano. La ficha muestra datos, montos (total, retenciones, neto, aplicado, saldo), seguimiento, las notas que lo corrigen y las notas de crédito aplicadas (con enlaces), y el enlace al registro en el libro de compras. Sus botones salen según el DTO (`puedeAutorizar`, `puedeCambiarVencimiento`, `puedeDesautorizar`, `puedeAnular`, `puedeEliminar`) y el permiso del usuario: autorizar, cambiar vencimiento (ventana con fecha), desautorizar (ventana con motivo), anular (ventana con causa y motivo, que explica que se anula el registro y no la FEL) y eliminar (confirmación que dice qué se pierde). Lo puro (filtros, textos, reglas de ventanas, resumen de autorización, casillas) tiene pruebas. Pendiente para CP1-11 (QA): probarlo de punta a punta en el navegador con el servidor.
- **2026-11-01 — Libro de compras L4-4b (servidor, core/intercambio): lector de `.xls` (Excel 97-2003).** La SAT entrega los DTE recibidos como `.xls`, así que cambia la decisión L4-e (rechazarlo). `detectarFormato` da `'xls'` con la firma OLE2 y `LectorDeFilasDeArchivo` despacha a `LectorDeXls` (`infraestructura/lectura/`), un lector propio sin dependencias, con los controles de `docs/modulos/evaluacion-lectura-xls.md`: contenedor CFB (`xls/cabecera-de-cfb.ts`, `tablas-de-cfb.ts`, `directorio-de-cfb.ts`, `lector-de-cfb.ts`: firma, versión 3 o 4, cuentas de sectores que quepan, FAT/DIFAT/mini FAT sin ciclos ni sectores fuera de rango, directorio con lista blanca de 32 entradas, mini flujo) y libro BIFF8 (`registros-biff.ts`, `tabla-de-cadenas-biff.ts` con CONTINUE y su byte de banderas, `celdas-biff.ts` para LABELSST, LABEL, RSTRING, NUMBER, RK, MULRK, FORMULA por su valor guardado y valores lógicos, `rejilla-de-celdas.ts`, `lector-de-biff8.ts`). Rechaza FILEPASS (`ExcelCifrado`, nuevo), OBJ, MSODRAWING, TXO, hojas que no son de cálculo, BOF de gráficos o módulos y `Auto_Open`/`Auto_Close` (`ExcelConContenidoNoPermitido`); un BIFF5 da `ExcelAntiguoNoAdmitido` y cualquier otro error interno sale como `ArchivoNoLegible` sin traza. Solo lee la primera hoja; las fechas numéricas de Excel no se interpretan (la SAT las manda como texto). Pruebas con un escritor de prueba (`xls/cfb-de-prueba.ts`, `xls-de-prueba.ts`, datos inventados): lo básico, cortes de CONTINUE con cambio entre comprimido y UTF-16, 10,000 filas, topes, almacenes y flujos prohibidos, ciclos, truncados, macros, objetos y 500 mutaciones sin error propio de JavaScript. Medido: 10,000 filas (4.3 MB) se leen en unos 100 ms, así que no hace falta `worker_threads`. Verificado a mano con el archivo real de la SAT (33 columnas), sin copiarlo ni poner sus valores en pruebas.
- **2026-11-01 — Libro de compras L4-6 (servidor, lectura del DTE de la SAT).** Con el archivo real a la vista (`.xls`, 33 columnas), en `libro-de-compras/aplicacion/dte/`: `mapa-de-encabezados-sat.ts` (`VERSION_DEL_MAPA`, variantes reales como «Tipo de DTE (nombre)» —trae el código: FACT, FPEQ, RDON, NCRE—, «Número del DTE», «ID del receptor» —el NIT del receptor—, «Gran Total (Moneda Original)», «IVA (monto de este impuesto)» y **«Petróleo (monto de este impuesto)» = el IDP**; los otros impuestos por su nombre corto con o sin el sufijo), `encabezados-adicionales.ts` (variable de instalación `libro-de-compras.dte.encabezados_adicionales`, JSON con Zod que solo agrega variantes; inválido se ignora y se avisa), `valores-de-la-sat.ts` (fechas `aaaa-mm-ddThh:mm:ss[.mmm][±hh:mm]` con o sin zona, `dd/mm/aaaa` y `aaaa-mm-dd`: con zona se pasa al reloj de la empresa y sin zona manda la hora de la empresa; montos con `Q`, comas y signo, redondeados desde la mitad con aritmética de enteros; tipo por código o por nombre; autorización UUID en minúsculas; NIT sin guiones), `convertidor-de-fila-sat.ts` y `lector-de-dte-sat.ts` (`leerDteDeLaSat`: ubica columnas, exige las obligatorias o lanza `ArchivoDeLaSatNoReconocido` 422 con `faltan` y `encontrados`, convierte cada fila a `DatosDelDte` o la rechaza con motivo —`dato_ilegible`, `tipo_sin_familia`, `nit_receptor_distinto`, `moneda_no_admitida`, `total_en_cero`, `impuestos_exceden_total`, `autorizacion_repetida`—, junta repetidas idénticas aparte y devuelve avisos: moneda o receptor supuestos, montos en columnas desconocidas, IVA bajado unos centavos por redondeo). Anulación: estado «Anulado», marca «Si» o fecha de anulación; sin fecha legible se usa la de la carga. **Decimales:** los montos se redondean con `core.regional.decimales_montos` (2 a 4, nunca menos de 2) para compararlos con el gran total, y se guardan a dos decimales porque las columnas de la bandeja son `numeric(14,2)` y `aCentavos` trunca; si al pasar a dos decimales las partes pasan del total por hasta 3 centavos se baja el IVA y se avisa. Migración `0031_l4_formato_xls_del_lote` (el check `formato` de `lotes_de_dte` admite `'xls'`). `comparable` de `core/intercambio` se exporta. Pruebas puras con filas inventadas.
- **2026-11-01 — Libro de compras L4-7 (servidor, importar a la bandeja).** `POST /api/libro-de-compras/dte-recibidos/importar` (multipart con el archivo; permiso `libro-de-compras.documentos.importar`; `limitarImportaciones`, 10 solicitudes por minuto por usuario; 5 MB) acepta `.xls`, `.xlsx` y CSV y responde `{ lote, avisos }` (el `LoteDeDte` con `filasLeidas`, `filasNuevas`, `filasActualizadas`, `filasSinCambio`, `filasRechazadas`, `anuladasEnLaSat`, `rechazos` —`{ fila, autorizacion, motivo, detalle }`, hasta 1,000— y `encabezadosNoReconocidos`). `ImportarDteRecibidos` lee el archivo fuera de la transacción y después, en una sola (todo o nada): exige el NIT de la empresa (`EmpresaSinNit`), convierte con `leerDteDeLaSat`, y por cada fila válida decide con `clasificarCarga`: nueva `pendiente` con el proveedor activo del NIT, `registrado` si la autorización ya está vigente en el libro de la empresa, `bloqueado` (`registrado_en_otra_empresa`) si lo está en otra empresa de la misma cuenta (función `security definer`, una consulta por tanda de 1,000), actualizada si cambió algún dato de la SAT (lo normal: pasó a anulada; no toca el estado ni el borrador y audita `corregir` con el DTO anterior y «Lote del <fecha>: <campos>»), o sin cambio (solo cambia su último lote). Las repetidas idénticas dentro del archivo cuentan como sin cambio. Guarda el lote con su sha256, nombre, tamaño y versión del mapa (nunca el archivo) y avisa: archivo ya subido, moneda o receptor supuestos, montos en columnas desconocidas, IVA ajustado por redondeo, anuladas que ya estaban registradas y bloqueadas. Escritura en tandas de 500 (`RepositorioParaImportar`), consultas en lote (`ConsultasParaImportar`) y configuración de importación (`ConfiguracionDeImportacionEnConfiguracion`). Errores: `archivo_de_la_sat_no_reconocido` (400, con `faltan` y `encontrados`) más los de lectura del archivo. Pruebas de API con `.xls` sintéticos (carga, reimportar, pasar a anulada con auditoría, ya registrada a mano, `.csv`, permisos, objetos incrustados, HTML disfrazado, bomba zip) y del clasificador. Pendiente: `corregir` con muchas filas cambiadas audita una por una dentro de la misma transacción.
- **2026-11-01 — Libro de compras L4-7 (cliente): se habilita «Cargar el archivo de la SAT» en «DTE de la SAT».** `ApiDteRecibidos.importar(archivo)` sube el `.xls`, `.xlsx` o CSV a `POST /libro-de-compras/dte-recibidos/importar`. `usarImportarDeLaSat` (con `usarEleccionDelArchivo`) maneja la ventana: el archivo elegido se revisa por su extensión antes de subir (el servidor revisa el contenido), y al terminar bien recarga las pestañas de la página (clave `pestaña-recarga`), así que lo nuevo aparece en Pendientes aunque la ventana siga abierta. `VentanaDeImportarDeLaSat` muestra la instrucción, el selector de archivo, el titular («Se leyeron N filas: M DTE nuevos»), las cuentas del lote (nuevos, cambiaron, ya estaban, anulados, no entraron), los avisos y la lista de filas rechazadas con su motivo en palabras; se quitó la insignia «Disponible pronto». Lógica pura con pruebas en `datos-de-la-importacion.ts`. La página sigue en menos de 120 líneas.
- **2026-11-01 — Proveedor nuevo desde «DTE de la SAT» PN-1 (servidor): la orden `terceros.crear_proveedor_desde_dte` recibe la identidad ya partida.** Diseño en `docs/modulos/diseno-proveedor-nuevo-desde-dte.md`. `datos` pasa a `{ nit, tipoDePersona, nombres, apellidos, razonSocial, puedeCrearProveedores }` (sale `nombre`) y la respuesta suma `nombre` (el del tercero, nuevo o existente; si el NIT ya era de un tercero se ignora la identidad pedida). `ConfirmadorDeFila` sigue adivinando el tipo hasta PN-3. Pruebas: individual con nombres y apellidos, jurídica, individual sin nombres (`falta_el_nombre`) y tercero existente con su nombre.
- **2026-11-01 — Proveedor nuevo desde «DTE de la SAT» PN-2 (servidor): la propuesta de tipo, nombres y razón social.** `libro-de-compras/dominio/propuesta-de-proveedor-nuevo.ts`: `partirNombreDePersona` (regla sacada del archivo real de la SAT: formato del RTU con cuatro comas, una coma es `NOMBRES , APELLIDOS`, sin coma por palabras con las partículas `DE`, `DEL`, `LA`, `LAS`, `LOS`, `Y`, `VDA.` pegadas a la que sigue; se conserva la escritura del DTE) y `propuestaDeProveedorNuevo` (tipo, forma individual y forma jurídica). `tipoDePersonaDelNombre` reconoce también `FOUNDATION`, `INC`, `CORP`, `LLC` y `LTD`. Con otras cantidades de comas, o con un lado vacío, se parte por palabras. Pruebas con los nombres reales del diseño.
- **2026-11-01 — Proveedor nuevo desde «DTE de la SAT» PN-3 (servidor): confirmar crea el proveedor con lo que el usuario confirmó.** `POST …/dte-recibidos/confirmar` (y el mismo esquema de la vista previa) acepta `proveedoresNuevos`: por NIT del emisor, `{ tipoDePersona: 'individual', nombres, apellidos? }` o `{ tipoDePersona: 'juridica', razonSocial }`, con los límites de Terceros (80/80/150) y hasta 100 NIT. Clase nueva `ProveedorDeLaFila` (sale de `ConfirmadorDeFila`; ya no se adivina el tipo con `tipoDePersonaDelNombre` al confirmar): con proveedor ya decidido lo usa; sin `proveedores.crear` falla con `proveedor_nuevo_sin_permiso` (403, `detalles.nit`) antes de llamar a Terceros; sin `proveedoresNuevos[nit]` falla con `proveedor_nuevo_sin_confirmar` (422, `detalles.nit` y `campo`) y no crea nada; si no, manda la orden del mediador y asigna el proveedor a las filas pendientes del NIT. Los errores van por fila. `AccesoDenegado` acepta `detalles`. Pruebas de la clase, del esquema y de API (individual con nombres confirmados, sin confirmar, sin permiso, cliente que recibe el papel, nombre vacío).
- **2026-11-01 — Proveedor nuevo desde «DTE de la SAT» PN-4 (servidor): la vista previa ya no rechaza la fila sin proveedor.** `VistaPreviaDeDteRecibidos` corre cada fila en **una** transacción que siempre se deshace (`VistaPreviaTerminada`, el patrón de `EnsayoTerminado`): resuelve el proveedor con `ProveedorDeLaFila` (`exigirConfirmado: false`: sin lo pedido para el NIT usa la propuesta en su tipo), calcula con `PrevisualizarDocumento` y devuelve el documento con `proveedorNuevo` (`nit`, `nombreDelDte`, `accion` `crear` o `agregar_papel`, `nombreExistente`, `usado` y `propuesta` con las dos formas). Revisa NIT, nombre, tercero y proveedor inactivo con las mismas reglas de confirmar y no deja el tercero ni cambia la fila. El cuerpo es el mismo de confirmar (suma `proveedoresNuevos`) y el controlador pasa `puedeCrearProveedores`. Se borra `DteSinProveedor` (`dte_sin_proveedor`). El orden de los errores de la fila cambia: primero la recepción y el concepto, después el proveedor. Pruebas de API: propuesta sin dejar rastro, lo pedido, cliente que recibe el papel, proveedor inactivo, sin permiso, varias filas del mismo NIT y vista previa más confirmar de punta a punta.
- **2026-11-01 — Cuentas por pagar, error medio 2 del QA: autorizar lo ya autorizado.** `exigirRegistrado` elige el error por el estado: `autorizado` responde `documento_ya_autorizado` (422, «El documento B-105 ya está autorizado.», clase nueva `DocumentoYaAutorizado`), `anulado` responde `documento_ya_anulado` y `pendiente` sigue con `documento_no_registrado`. El lote sigue todo o nada. Se quitó el `it.fails` de `cuentas-por-pagar-qa-hallazgos.api.prueba.ts` y se sumó el caso del anulado. Pendiente del cliente: al recibir `documento_ya_autorizado`, avisar y recargar la lista.
- **2026-11-01 — Cuentas por pagar, error medio 3 del QA: los proveedores del filtro ya no dependen de Terceros.** Ruta nueva `GET /api/cuentas-por-pagar/proveedores` con `cuentas-por-pagar.documentos.ver`: responde `[{ id, nombre, activo }]` (el id es el del papel de proveedor, el que usan los documentos; `activo` es el del papel), solo de los proveedores con algún documento por pagar en la empresa activa (RLS), por nombre. Caso de uso `ListarProveedoresConDocumentos` y consulta Drizzle en `ConsultasDeSaldosDrizzle`. Pruebas de API: quien solo tiene `documentos.ver` la usa (200, sin proveedores sin documentos), inactivo marcado, orden por nombre y sin el permiso 403. Pendiente del cliente: `apiCuentasPorPagar.listarProveedores` debe usar la ruta nueva y avisar con `usarAvisos().error` si falla.
- **2026-11-01 — Proveedor nuevo al confirmar DTE (PN-5 y PN-6, cliente) y errores medios 2 y 3 (cliente).** La ventana «Confirmar los DTE marcados» tiene la sección «Proveedores nuevos» (`ProveedoresNuevosDelDte` y `TarjetaDeProveedorNuevo`, una por NIT): tipo de persona (Individual / Empresa), campos con la propuesta del servidor, cada tipo guarda su edición, aviso de revisar contra el RTU si es individual y el nombre del DTE no traía coma, y al intentar confirmar con un campo mal no se envía, se marca y el foco va al primero. Lógica pura en `datos-de-proveedores-nuevos.ts` y estado en `usar-proveedores-nuevos.ts`; la vista previa y confirmar mandan `proveedoresNuevos` (lo que tiene problemas se deja fuera de la vista previa). Las filas listas de proveedor nuevo llevan la marca «Proveedor nuevo»; el filtro dice «falta crearlo en Proveedores» sin `proveedores.crear`; `COMO_CORREGIR` suma `proveedor_inactivo` y `tercero_inactivo`. Se borró `datos-de-la-confirmacion-qa.prueba.ts` (el `it.fails` pasó a prueba normal). Error 2: ante `documento_ya_autorizado` o `documento_ya_anulado` al autorizar, se avisa y se recarga la lista. Error 3: el filtro de «Documentos por pagar» usa `GET /api/cuentas-por-pagar/proveedores` y avisa con `usarAvisos().error` si falla. Pendiente PN-7 (QA en el navegador).
- **2026-11-01 — Libro de compras E45-1 (servidor): se rechazan las fechas futuras de las constancias y de los pagos de retenciones (error 4 del QA).** La fecha de hoy sale del `Reloj` (hora de Guatemala de la empresa), pedida una vez por caso de uso dentro de la unidad de trabajo. `constanciaValida(constancia, fechaDeLaRetencion, hoy)` lanza `ConstanciaConFechaFutura` (`constancia_con_fecha_futura`, 400, campo `fecha`; en el lote sale por fila y no guarda ninguna) y `enteroValido(peticion, hoy)` lanza `FechaDePagoFutura` (`fecha_de_pago_futura`, 400, campo `fechaDePago`) al registrar y al corregir. Aviso (no bloquea) `avisoDeFechaDePago`: si el pago es anterior al último día del mes de las retenciones («La fecha de pago (15/03/2026) es anterior al cierre del mes de las retenciones (31/03/2026): …»); el último día y después no avisan. Sin estado «programado», por decisión del usuario con la validación del contador. Pruebas de dominio, de casos de uso con `RelojFijo` y de API.
- **2026-11-01 — Libro de compras E45-2 (servidor): la tabla de enteros separa el impuesto de los accesorios (error 5 del QA).** Migración `0032_l5_accesorios_del_entero` en `libro_de_compras`: `monto` pasa a `impuesto` (lo ya guardado era todo impuesto), se agregan `multa`, `intereses` y `mora` (`numeric(14,2) not null default 0`), y los checks `impuesto_positivo`, `multa_no_negativa`, `intereses_no_negativos` y `mora_no_negativa` reemplazan a `monto_positivo`. El total no se guarda. Se generó con `drizzle-kit` sin `--custom` (con `--custom` el snapshot no refleja las tablas) aceptando el renombre; el SQL coincide con el del plan. En el dominio `EnteroGuardado`, `DatosDelEntero`, mapeador, repositorio, DTO y cuerpo HTTP cambian `monto` por `impuesto` (más los tres accesorios, aún sin exponerse en la API); `pagadoDe` suma solo el impuesto; `MontoDelEnteroInvalido` pasa a `ImpuestoDelEnteroInvalido` (`impuesto_del_entero_invalido`, campo `impuesto`).
- **2026-11-01 — Libro de compras E45-3 (servidor): multa, intereses y mora del entero, con el total calculado (error 5 del QA).** `POST/PUT /libro-de-compras/retenciones/enteros` aceptan `impuesto` (obligatorio, > 0) y `multa`, `intereses`, `mora` (opcionales, ≥ 0, 0 si faltan; el PUT reemplaza todo). `enteroValido` los revisa (`AccesorioDelEnteroInvalido`, `accesorio_del_entero_invalido`, 400, con el campo que falló) y `totalDelEntero` suma los cuatro sin guardarlo. `EnteroDto` suma `total`; cada grupo del reporte y de la matriz anual suma `accesorios`, y `pagado` es el impuesto pagado. El estado «enterado» y el aviso de exceso comparan solo el impuesto: «El impuesto pagado en ese mes y grupo (Q…) pasa lo retenido (Q…) por Q…. La multa, los intereses y la mora van en sus casillas y no cuentan aquí: revise que no los sumó al impuesto.». Quedan fuera los pagos de solo accesorios (el impuesto sigue > 0). Pruebas de dominio y de API (`libro-de-compras-retenciones-accesorios.api.prueba.ts`). Actualizada la §3.9.6.4 de `diseno-datos-libro-de-compras.md`.
- **2026-11-01 — Enteros de retenciones con accesorios y fechas no futuras (E45-4 y E45-5, cliente).** `PagoDeEntero` y `DatosDelPago` llevan `impuesto`, `multa`, `intereses`, `mora` y `total` (ya no `monto`); `GrupoDelMes.accesorios`. `VentanaDePago`: «Impuesto enterado» y la sección plegable «Multa, intereses y mora» (abierta si tiene valores o errores) con el total de la boleta en vivo. Si el impuesto más lo ya pagado vigente pasa lo retenido, se pide `confirmar` recordando que los accesorios van en sus casillas; los avisos de la respuesta se muestran tras guardar. Fecha de pago y de constancia (una y en lote) con `max` = hoy en hora de Guatemala (`CampoTexto` gana `maximo`; `fechaDeHoy` ahora usa `America/Guatemala`). Los pagos muestran total y desglose; el grupo (`CifrasDelGrupo`, matriz del año) muestra «Impuesto pagado» y los accesorios aparte. Lógica pura con pruebas en `datos-de-pagos.prueba.ts`.
- **2026-11-01 — QA en el navegador, segunda ronda (PN-7, errores 2 y 3, E45-6).** Informe en `docs/modulos/informe-qa-2026-11-01-b.md`. Con el archivo real de la SAT el confirmar en lote fallaba por dos columnas con números que no son dinero (código de establecimiento, NIT del certificador): el servidor ya las ignora. Además: la lista de la bandeja ya no se desborda en celular y la confirmación de «El impuesto pasa lo retenido» queda sobre la ventana de corrección. Pendientes (medios): la vista previa no marca el DTE anulado en la SAT y el total del resumen de confirmar suma filas que no se registran.
- **2026-11-08 — «Confirmar los DTE marcados»: el resumen cuenta y suma solo lo que se registra (errores 6 y 8 del QA 2026-11-01-b, cliente).** `composables/bandeja/resumen-de-la-confirmacion.ts` (puro, con pruebas): cuenta las filas listas de la vista previa (incluidas las de proveedor nuevo con datos completos) y suma el total del documento, la NCRE restando y la NDEB sumando; el texto dice «N de M documentos» con desglose «facturas, notas» y, si ninguna se puede registrar, «Ninguno de los N marcados se puede registrar todavía.» sin monto. Una NCRE muestra «A favor Q …» en vez de «Neto a pagar». Botón y aviso final dicen «documentos».
- **2026-11-08 — Vista previa de la bandeja marca el DTE anulado en la SAT (error 3 del QA, servidor).** `POST /libro-de-compras/dte-recibidos/vista-previa` devuelve por fila `dte_anulado_en_la_sat` (mismo código y mensaje que confirmar) antes de armar la solicitud y de proponer proveedor nuevo, así que ya no sale su tarjeta. La regla se comparte en `exigirVigenteEnLaSat` (`dominio/confirmabilidad-del-dte.ts`), que usan `exigirConfirmable` y la vista previa. El contrato no cambia: solo un caso que antes respondía `documento` ahora responde `error`. El `it.fails` del hallazgo pasó a `it`.
- **2026-11-08 — Errores bajos del QA del 2026-11-01 que son solo del cliente.** Todas las listas y cuadrículas con columnas por tamaño de pantalla llevan ahora `grid-cols-1` de base (74 archivos; en celular la columna única ya no se ensancha con nombres largos). La burbuja nativa del navegador (en inglés en algunos) se cambia en `CampoTexto` por un texto en español (`utilidades/validacion-nativa.ts`, con pruebas): «Elija o escriba la fecha.», «La fecha no puede ser posterior al …». Las ventanas de cambiar vencimiento, pago de entero y constancias validan en la app (`novalidate`); pago y constancia avisan de la fecha futura con la fecha de hoy antes de enviar. La multa negativa ya se explica en la app («No puede ser negativo…»; prueba nueva). Bandeja de Cuentas por pagar: sin permiso de completar el vencimiento se ve como texto (no como campo) y el enlace al libro solo sale si el usuario puede ver el libro. El encabezado de página deja que los botones pasen a otra línea en vez de partir el título («Factura B-» / «104»). Las cifras del grupo de retenciones se acomodan al ancho de la tarjeta y ya no se pisan. La tabla del libro dice «octubre de 2026» en vez de la fecha cruda. **Para el servidor (no se tocó):** nombre del grupo `iva_agentes` («…pequeño contribuyente (5 %)» con filas al 15 %), hoja «Anulados» del Excel del libro (fecha en UTC y causa como código), causa/motivo/quién anuló en el DTO de la ficha de Cuentas por pagar, número del entero guardado en mayúsculas y sin espacios, mensaje de archivo vacío («por ejemplo la plantilla») en `core/intercambio/aplicacion/errores.ts` y «aún no existe» cuando el NIT ya es cliente (`libro-de-compras/aplicacion/errores.ts`).
- **2026-11-08 — Errores bajos del servidor de los QA del 2026-11-01 (ramas `bajos`).** (1) El grupo `iva_agentes` se llama «IVA retenido por agentes de retención y pequeños contribuyentes» (sin porcentaje: entran 5 %, 15 % y otras tasas). (2) La hoja «Anulados» del Excel del libro lleva la causa como texto y la anulación como `AAAA-MM-DD HH:mm` en la zona horaria de la empresa (`core.regional.zona_horaria`); `fechaYHoraLocalEn` en `core/compartido/dominio/fecha-local.ts`. (3) La ficha de Cuentas por pagar trae `anulacion: { causa, motivo, anuladoPor, anuladoEn } | null`, leído de Libro de compras por el mismo join de la consulta base (el cliente la mostrará después). (4) `documentoDePago` se guarda como lo escribió el usuario (solo se recortan los extremos); migración `0033_u16_documento_de_pago_como_se_escribio` cambia el check (sin espacios en los extremos en vez de sin espacios); nada usaba el valor para unicidad. (5) El error de archivo no legible o que no es Excel ya no menciona la plantilla. (6) `proveedor_nuevo_sin_permiso` lleva `detalles.accion` (`crear` o `agregar_papel`): Terceros, al rechazar por falta de permiso, dice si el NIT ya es de un tercero, y el mensaje pide el papel de proveedor en Proveedores. (7) La conciliación tiene un resultado nuevo, `noVaEnElLibro`: una fila del mes cuyo documento está fuera del libro (p. ej. el recibo `RDON`) ya no sale como «En otro período» (el diseño §3.3b.9 no tenía esa categoría; se añadió). (8) Al confirmar DTE, los avisos de cada fila salen sin repetidos. Sin hacer: unicidad del número de autorización entre empresas (necesita diseño); el cliente debe mostrar `noVaEnElLibro` y la `anulacion` de la ficha.
- **2026-11-08 — Cliente: «No va en el libro» en la conciliación de DTE y bloque «Anulación» en la ficha de Cuentas por pagar.** (1) `ClaveDeResultado` suma `noVaEnElLibro` (documento del mes fuera del libro, p. ej. un recibo por donación); tarjeta «No va en el libro» (tono neutro, no pide revisión, con explicación corta) tras «En otro período»; abre el documento si existe. (2) `FichaDelDocumento.anulacion` (`causa`, `motivo`, `anuladoPor`, `anuladoEn`); `detallesDeAnulacion` arma el bloque con `CAUSAS_DE_ANULACION` y `formatearFechaHora`; la ficha no mostraba `registradoPor`, así que `anuladoPor` se muestra como id, igual que en la tabla de anulados del libro (pendiente: resolver nombre de usuario si el servidor lo manda).
- **2026-11-08 — «Abrir en el formulario» desde la bandeja «DTE de la SAT» (cliente).** Cada fila pendiente lleva el botón «Abrir en el formulario» (permiso `libro-de-compras.documentos.crear`) que va a `…/documentos/nuevo?desdeDte=<id>`. El formulario de registro pide `GET …/dte-recibidos/:id/solicitud` (composable `usar-precarga-desde-dte.ts`), se llena con la conversión pura `edicion-desde-solicitud.ts` (con pruebas) y muestra arriba los avisos del servidor más lo que falta elegir (proveedor, destino, concepto). Sin proveedor queda vacío para elegirlo. Las reglas de «al elegir proveedor/tipo» no pisan lo traído (el primer cambio de la precarga se salta), un destino traído no se reemplaza por el sugerido, y lo precargado no cuenta como cambio al salir. «Volver» lleva a la bandeja, que se recarga al abrirse. Al registrar, el servidor enlaza la fila por la autorización. Los textos de error de la confirmación que mandaban a «registrarla a mano» ahora dicen «Abrir en el formulario». Los mensajes del servidor que dicen «ábralo en el formulario» (`errores-de-bandeja.ts`) ya son ciertos; no se tocó el servidor.
- **2026-11-08 — Avisos de período declarado y retenciones por resolver al anular desde Cuentas por pagar (error 8 del QA).** La orden `libro-de-compras.anular_documento` responde ahora `{ avisos: string[] }` (antes `void`), los mismos que da Libro de compras; `LibroDeCompras.anular` del puerto de Cuentas por pagar devuelve `string[]`. `POST /cuentas-por-pagar/documentos/:id/anular` responde el documento de siempre más `avisos` (se agregó a la forma plana para no romper a quien ya la usa). El cliente los muestra con `usarAvisos().info` tras el aviso de éxito. Pruebas: unitaria del caso de uso y de API (`cuentas-por-pagar-bajas-avisos`: retención constanciada → aviso; sin retenciones → vacío).
- **2026-11-08 — Libro de compras: la unicidad de los documentos de la SAT pasa de «toda la instalación» a «toda la cuenta» (decisión del usuario, opción B del análisis de `informe-qa-2026-11-01-b.md`).** Dos cuentas con empresas del mismo NIT no podían llevar sus libros: el índice global de `documentos` rechazaba al segundo suscriptor sin que pudiera verlo ni arreglarlo. Migración `0034_u17_documentos_unicos_por_cuenta`: `documentos_autorizacion_fel_unica` pasa a `(autorizacion_fel, cuenta_id)` y `documentos_sat_unico` a `(nit_emisor, tipo, serie, numero, cuenta_id)` (mismos nombres y filtros). Dentro de la cuenta sigue el bloqueo de L4-c; el `23505` responde «Ese documento ya está registrado en esta empresa o en otra empresa de su cuenta.». Se cierra el riesgo 13.1 del diseño. Actualizados `libro-de-compras.md` y `diseno-datos-libro-de-compras.md`.
- **2026-11-08 — Cuentas por pagar: la ficha de un documento anulado muestra el nombre de quien anuló, no su id.** `AnulacionDelDocumentoDto` gana `anuladoPorNombre` (nombres y apellidos; `null` si el usuario no se puede leer; `anuladoPor` se conserva). `ConsultaBaseDeDocumentos` lo trae con un `leftJoin` a `core.usuarios` (solo su `*.tablas.js`, desde infraestructura, igual que Bancos) dentro de la unidad de trabajo. El cliente muestra el nombre o «Usuario no disponible». Libro de compras: el anexo de anulados ya mostraba el nombre y su ficha no muestra «Anulado por», así que no tenía el problema.
- **2026-11-08 — Empresas: aviso (sin impedir) cuando otra empresa de la cuenta ya tiene el mismo NIT (decisión del usuario).** Como los documentos de la SAT son únicos por cuenta (migración 0034), un DTE registrado en una de dos empresas con el mismo NIT no se puede registrar en la otra; el aviso evita la sorpresa. `POST /empresas` (201) y `PUT /empresas/:id` (200) responden el DTO plano de siempre más `avisos: string[]` (vacío si no hay nada). El aviso es «Otra empresa de esta cuenta ya tiene el NIT <nit con guion> ...» y no nombra a la otra empresa (el usuario podría no tener acceso a ella). Cuenta empresas activas e inactivas, excluye a la propia, ignora NIT vacío y «CF» y nunca mira otras cuentas. Sin migración: `core.empresas` no tiene RLS (se filtra por `cuenta_id`, como el resto de sus consultas), así que basta `ConsultasEmpresas.nitRepetidoEnCuenta` (solo devuelve sí o no) dentro de la unidad de trabajo. El alta de la cuenta (empresa inicial) no aplica: una cuenta nueva no tiene otra empresa. Nuevo `Nit.formateado()`. Pruebas: unitarias del caso de uso y del `Nit`, y de API en `empresas.api.prueba.ts`.
- **2026-11-08 — Empresas (cliente): se muestran los avisos de NIT repetido.** `ApiEmpresas.crear/actualizar` devuelven `EmpresaGuardada` (la empresa más `avisos: string[]`). `usarEmpresas` (único lugar donde se crea o edita una empresa; la ficha lo reutiliza) muestra el éxito normal y luego cada aviso con `usarAvisos().info`. Los mensajes emergentes ahora duran según su largo (`duracionDeAviso`: 4.5 s mínimo, 70 ms por carácter, tope 20 s) para alcanzar a leer los avisos largos; ya tenían botón de cerrar y se ajustan al ancho del celular.
- **2026-11-08 — Core (archivos): correcciones D1 a D4 de `docs/modulos/diseno-h2-evidencia-de-conciliacion.md` (paso 1 de H2).** (D1) `DocumentosProtegidos` separa `revisar` (qpdf y optimizador, sin base ni disco, FUERA de la transacción para no retener conexiones del grupo) de `guardarRevisado` (disco y fila, dentro); `guardar` se conserva como la suma de ambos. `DocumentoRevisado` es opaco. La lógica de revisión pasó a `PreparadorDeDocumentos`. (D2) Puerto `TareasDeLaTransaccion` (`despuesDeConfirmar`, `siSeDeshace`) con su implementación `TareasDeLaTransaccionPostgres`; `UnidadDeTrabajoPostgres` corre la lista `alDeshacer` cuando la transacción más externa se deshace (error del caso de uso o del `commit`) y vuelve a lanzar el error; `guardarRevisado` registra el borrado del archivo ahí. (D3) `eliminar` borra la fila al momento y el archivo del disco solo al confirmar. (D4) `leerDocumentoDeSolicitud` (`core/archivos/http`) detecta la subida cortada (`truncated` o `FST_REQ_FILE_TOO_LARGE`) con 413 y dice «Adjunte el documento» (`FaltaElDocumento`). `DocumentoAbierto` gana `sha256` y `creadoEn`. Decisión: el Libro de compras sigue usando `guardar` (revisión dentro de su transacción) porque el PDF se dibuja con los folios que se bloquean dentro de la misma transacción, así que no se puede revisar antes de abrirla; sí gana D2 y D3. H2 (saldo y archivo de la conciliación) sigue pendiente en los pasos 2 en adelante.
- **2026-11-08 — Core (archivos): arreglos de la revisión de seguridad al paso 1 de H2 (S3 a S9 y S11).** `guardarRevisado` registra el borrado antes de escribir y borra si la escritura falla (S3); la unidad de trabajo registra (descripción = ruta relativa, nunca contenido) las tareas de «si se deshace» y de «después de confirmar» que fallan, corre todas y no cambia la respuesta (S4); solo se guarda lo que `revisar` produjo (`WeakSet`, objeto congelado) (S5); `revisar` falla con error de programación dentro de una transacción (`TareasDeLaTransaccion.hayTransaccion`), mientras `guardar` del Libro de compras sigue revisando por dentro (S6); `guardarRevisado` no recibe `nombre` (S7); el 413 de la subida dice «máximo 10 MB para PDF y 15 MB para fotos» (S8); `FST_FILES_LIMIT`, `FST_PARTS_LIMIT`, `FST_FIELDS_LIMIT` y el cierre prematuro se traducen a errores propios (S9); el nombre pierde caracteres de control y bidireccionales antes de truncarse (S11). S1 y S2 (cola de qpdf con tope) quedan para el paso 4.
- **2026-11-08** — Correcciones de QA en «Registrar factura» y la bandeja de la SAT:
  - El formulario usa consultas de contenedor de Tailwind 4 (`@container`, `@md:`, `@2xl:`, `@3xl:`) en la línea, el encabezado, la FEL y la factura especial: las columnas dependen del ancho de la tarjeta y no de la pantalla, así los interruptores y el selector de proveedor ya no se cortan.
  - «Abrir en el formulario» con un DTE anulado en la SAT: la solicitud trae el aviso «Este DTE está anulado en la SAT: no debería registrarse.» (`avisoDeAnuladoEnLaSat`, mismo criterio que `exigirVigenteEnLaSat`); el cliente lo muestra destacado y no bloquea el formulario.
  - Lo que falta elegir de la precarga («Elija el destino…», proveedor, conceptos) se calcula con lo escrito ahora (`pendientesDeLaPrecarga`) y desaparece al elegirlo. El título dice «Registrar nota de crédito / nota de débito / recibo» según el tipo.
  - Tras confirmar en la bandeja queda un solo aviso de éxito (el de la ventana, «Se registraron N documentos.») y los avisos se agrupan sin repetir, con los documentos de cada uno en un desplegable.
  - `formatearNit` en `utilidades/formato.ts`: el NIT se ve con guion en las fichas y listas de empresas y terceros.
  - Un archivo de 0 bytes en la bandeja de la SAT dice «El archivo está vacío. Suba un archivo de Excel (.xls o .xlsx) o un CSV con datos.» (`archivo_vacio`).
- **2026-11-08 — U8 aprobado por el usuario.** Acepta todas las recomendaciones de U8-a a U8-l con las precisiones del
  contador (U8-e indispensable, referencia del sistema anterior, U8-l antes de producción con una empresa con
  historia); retenciones pendientes al corte como columna informativa `retenciones_por_practicar` (opción B); fecha de
  inicio = primer día en Arrancar (día 1 de un mes recomendado) y aviso en Libro de compras para facturas anteriores;
  cuadre de la carga inicial que bloquea con salida auditada cuando exista Contabilidad; Cuentas por pagar solo en
  quetzales por ahora. Detalle en §11 de `docs/modulos/diseno-u8-saldos-iniciales-cuentas-por-pagar.md`.
- **2026-11-08 — «Anulado por» con nombre en Libro de compras.** La ficha del documento trae `anuladoPorNombre` (se lee
  del usuario en `RepositorioDeDocumentosGuardadosDrizzle`) y el cliente lo muestra en el bloque de anulación; si el
  usuario no se puede leer dice «Usuario no disponible», igual que Cuentas por pagar.
- **2026-11-08 — U8-1 (servidor, datos).** Migración `0003_u8_saldos_iniciales` de Cuentas por pagar: `origen`, `serie`, `numero` (rellenados desde el libro), `saldo_al_inicio`, `retenciones_por_practicar`, `referencia`, `documento_id` nulable, los checks del diseño, la llave `documentos_proveedor_por_pagar_fk` y el único `documentos_numero_por_proveedor_unico` (por familia de factura), con revisión previa que avisa en español. `DocumentoPorPagar` y el mapeador con los campos nuevos; `netoDe`/`saldoDe` usan el saldo al inicio; autorizar y desautorizar saltan `marcarProcesado` en un saldo inicial, anular y eliminar por Documentos lo rechazan (`EsUnSaldoInicial`); los eventos llevan `origen` y `documentoDeCompraId` nulable. `RecibirDocumento` ya copia serie y número (puerto `datosDeRecepcion`). Pruebas de tablas en `documentos-saldos-iniciales.prueba.ts`.
- **2026-11-08 — U8-2 (servidor, Cuentas por pagar con dos orígenes).** Las consultas leen el libro con `leftJoin` (como subconsulta `datos_del_libro`: Drizzle confunde la nulabilidad al unir otra tabla también llamada `documentos`); serie y número salen de la fila propia y `saldoDelCargo` y el saldo libre de las notas usan `coalesce(saldo_al_inicio, …)`. El DTO y la ficha traen `origen`, `fechaRecepcion` y `periodo` nulables, `saldoAlInicio`, `retencionesPorPracticar`, `referencia` y `anterioresAlInicio` (derivado en `anterioresAlInicioDe`); la ficha de auditoría ya no filtra centavos. Filtro `origen` en la lista; `accionesDelDocumento` recibe `origen` (un saldo inicial no se anula ni se elimina por Documentos). `OrigenDelDocumento` pasó a `DatosDelLibro` (`FilaDeDocumento.libro`); `documentoDelLibro` reemplaza las aserciones `!` de anular y eliminar. TSDoc de eventos: el saldo inicial no genera partida. Pruebas de API en `cuentas-por-pagar-saldos-iniciales.api.prueba.ts` (el saldo se siembra con `DocumentosPorPagarDePrueba.sembrarSaldoInicial`).
- **2026-11-08 — U8-3 (servidor, casos de uso de saldos iniciales).** Puertos `CargaInicial` (implementado con la orden `empresas.obtener_carga_inicial` en `CargaInicialEnMediador`), `ProveedoresParaSaldos` y `RepositorioDeSaldosIniciales`; dominio `saldo-inicial.ts` (validaciones de §5) y `REGLAS_PARA_CORREGIR_SALDO_INICIAL` (autorizado y con movimientos; sirven para corregir y eliminar); errores de §6.3 en `errores-de-saldos-iniciales.ts` (los de dato llevan `detalles.campo`). Casos de uso `CrearSaldoInicial`, `CorregirSaldoInicial` (audita `corregir`, deja `registrado_por` en quien corrige), `EliminarSaldoInicial` (motivo, audita `eliminar`), `ListarSaldosIniciales` y `ObtenerSaldoInicial`, con `SaldoInicialDto` y la lista con la carga. Se agregaron `proveedorNit` a `DatosDelLibro` y `creadoEn` a `FilaDeDocumento` (para el DTO) y `etiquetaDe` pasó al dominio. Sin rutas (U8-4). Pruebas puras, de casos de uso con dobles y de integración contra la base (`saldos-iniciales.prueba.ts`).
- **2026-11-08 — U8-4 (servidor, rutas y permisos de los saldos iniciales).** Seis permisos `cuentas-por-pagar.saldos-iniciales.{ver,crear,editar,eliminar,importar,exportar}` en `modulo.ts` (importar y exportar quedan declarados para U8-5). `composicion/saldos-iniciales.ts` arma los casos de uso con `CargaInicialEnMediador`, `ProveedoresParaSaldosDrizzle` y `RepositorioDeSaldosInicialesDrizzle`; `http/saldos-iniciales.{rutas,controlador,esquemas-http}.ts` ofrece `GET` (lista con `carga`) y `GET /:id` con `ver`, `POST` (201) con `crear`, `PUT` con `editar` y `DELETE` con motivo (204) con `eliminar`. Zod solo revisa la forma (dinero con dos decimales, fechas, tipo, uuid); las reglas son del dominio y responden 400 con `detalles.campo`; el único repetido responde 409 con el mensaje de §3.4 y la carga cerrada o sin fecha, 422. Sin Excel ni cuadre (U8-5, U8-7). Pruebas de API en `cuentas-por-pagar-saldos-iniciales-rutas.api.prueba.ts`.
- **2026-11-08 — CP2 y CP3 aprobados por el usuario.** Acepta las recomendaciones de los diseños con las correcciones
  del contador (`docs/modulos/dictamen-cp2-cp3-2026-11-08.md`). La causa de ajuste «liquidado fuera del sistema» se
  quita: el reintegro del proveedor va en CP4, que acepta también efectivo. Anular o eliminar un cargo que recibió
  aplicaciones manuales se rechaza con el mensaje «quite primero la aplicación de la nota N».
- **2026-11-08 — Diseños CP2 y CP3 listos para programar.** `diseno-cp2-notas-de-credito.md` y
  `diseno-cp3-contrasenas.md` pasan a «aprobado, listo para programar» con el dictamen aplicado. CP2: causas
  `no_recuperable`, `diferencia_menor` (tope por empresa `cuentas-por-pagar.ajustes.tope_diferencia_menor`) y
  `compensado_con_otra_cuenta` (con referencia obligatoria), con `efecto` `perdida`/`transitoria` en el evento;
  fechas mínimas por la recepción en el libro y la fecha de inicio; `referencia` del acuerdo en las aplicaciones
  manuales y aviso de bancarización (`cuentas-por-pagar.bancarizacion.umbral`, instalación, Q30,000); ajuste solo de
  notas registradas o autorizadas; regla `noTenerAplicacionesManualesRecibidas` (también para NDEB y por aviso del
  libro); migración `0004`. CP3: fecha de las aplicaciones de la contraseña = la mayor (contraseña, recepción de la
  nota y del cargo, o fecha de inicio); auditoría `corregir` con motivo al cambiar la fecha prometida; `impresa_en` y
  «REIMPRESIÓN» (vista previa `GET …/impresion`, marca con `POST …/impresiones`); original y copia; leyenda por
  omisión «recibido para revisión…»; columnas total, retenciones, rebajado y saldo; aviso de recuperar el original al
  anular; migración `0005`. Lo de CP4 (reintegro también en efectivo) y CP5 (reporte mensual de ajustes, pago
  prometido vencido) quedó anotado en `cuentas-por-pagar.md`.
- **2026-11-08 — U8-9 (cliente, Documentos de Cuentas por pagar con dos orígenes).** Los tipos traen `origen`, `documentoId`, `fechaRecepcion` y `periodo` nulables, `saldoAlInicio`, `retencionesPorPracticar`, `referencia` y `anterioresAlInicio`. La tarjeta lleva la etiqueta «Saldo inicial»; la lista, el filtro «Origen»; la ficha muestra origen, referencia, saldo al inicio, pagos y notas anteriores y retenciones por practicar (sin fecha de recepción), y oculta el enlace a Libro de compras si no hay `documentoId`. Anular y eliminar ya vienen en falso del servidor. Pendiente para U8-10: el enlace «Corregir en Saldos iniciales», porque la ruta aún no existe.
- **2026-11-08 — U8-8 (servidor, aviso en Libro de compras de emisión anterior a la fecha de inicio).** `ContextoFiscal.fechaDeInicio` se carga por el mediador (`empresas.obtener_carga_inicial`, puerto `DatosDeLaEmpresaParaDocumentos.fechaDeInicio`) y `avisosDeFechaDeInicio` (dominio) arma el aviso, que sale al calcular, registrar y confirmar desde la bandeja de la SAT; no bloquea, vale con la carga abierta o cerrada y sin fecha de inicio no hay aviso. Sin cambios de cliente: ya muestra los avisos del servidor. Pruebas: `libro-de-compras-documentos-fecha-de-inicio.api.prueba.ts` y `avisos-de-fecha-de-inicio.prueba.ts`.
- **2026-11-08 — U8-6 (servidor, cambio de la fecha de inicio).** `EstablecerFechaDeInicio`, cuando ya había carga y la fecha cambia, manda el aviso `empresas.fecha_de_inicio_por_cambiar { empresaId, fechaDeInicio }` por el mediador (puerto `AvisosDeFechaDeInicio`), dentro de su transacción. Cuentas por pagar lo escucha (`ValidarFechaDeInicio`, composición `fecha-de-inicio.ts`) y rechaza con `saldos_iniciales_posteriores_a_la_fecha` (422) si algún saldo inicial quedaría con emisión igual o posterior a la fecha nueva; la fecha no cambia. Con el módulo inactivo no se consulta. Bancos podrá escuchar el mismo aviso sin cambios en Empresas.
- **2026-11-08 — U8-7 (servidor, cuadre de los saldos iniciales).** `GET /cuentas-por-pagar/saldos-iniciales/cuadre` (`saldos-iniciales.ver`) devuelve la carga, una fila por proveedor y el total general, con cargos, notas a favor, neto (puede ser negativo), documentos y retenciones por practicar; suma `saldo_al_inicio` de los saldos vigentes, no el saldo de hoy. `/cuadre/exportar` (`saldos-iniciales.exportar`, `rutasDeIntercambio` sin importar) baja el `.xlsx` con una fila por proveedor y la del total. Todo en archivos propios (`ObtenerCuadreDeSaldosIniciales`, `ConsultasDeCuadreDrizzle`, `cuadre-de-saldos-iniciales.*`) y una línea en `modulo.ts`. Cerrar la carga sigue siendo solo confirmación; nada de Contabilidad.
- **2026-11-08 — U8-5 (servidor, Excel de saldos iniciales).** `http/saldos-iniciales.columnas.ts` (las doce columnas de §7.1; el proveedor se escribe por nombre o NIT con `tambienPorCodigo`; las retenciones vacías valen cero con un `z.preprocess` solo para el Excel), opciones en `OpcionesDeProveedoresDrizzle`, `composicion/saldos-iniciales-excel.ts` (`crearIntercambio`; cada fila pasa por `CrearSaldoInicial`; exportar recorre la lista de 200 en 200) y `http/saldos-iniciales.excel.rutas.ts` (`rutasDeIntercambio` con los permisos `importar` y `exportar`). El core ganó `notasDeInstrucciones` en `DatosDelRecurso` para los textos del contador al final de la hoja de instrucciones. Sin `sinAsignarAlCrear` (no hay alcance). Pruebas de API en `cuentas-por-pagar-saldos-iniciales-excel.api.prueba.ts`.
- **2026-11-12 — U8-11 (cliente, Empresas).** En la sección de carga inicial: ayuda de la fecha de inicio («Primer día que se registra en Arrancar; los saldos iniciales son los del cierre del día anterior»), aviso que no bloquea si la fecha no es día 1 de un mes (`avisoDeFechaDeInicio`, lógica pura en `datos-de-empresa.ts` con prueba), el error `saldos_iniciales_posteriores_a_la_fecha` queda marcado en el campo de la fecha además del aviso (`errorConCampoDeFecha`) y la confirmación de cerrar la carga añade el recordatorio de comparar el cuadre con el balance de apertura. Solo texto: los totales del cuadre al cerrar esperan la ruta `GET /api/cuentas-por-pagar/saldos-iniciales/cuadre` (U8-7).
- **2026-11-12 — U8-10 (cliente, ventana «Saldos iniciales» de Cuentas por pagar).** Página `SaldosIniciales.vue` en Administración (`/cuentas-por-pagar/saldos-iniciales`), hecha a mano como Bancos (no con el generador, §8): estado de la carga con enlace a la empresa, cuadre (totales generales siempre a la vista, cada uno por separado, y detalle por proveedor desplegable, con su Excel), filtro por proveedor, tarjetas con Corregir/Eliminar según `puedeCorregir`/`puedeEliminar` del servidor y el permiso, ventana `CamposDeSaldoInicial` (saldo pendiente propuesto como total menos retenciones mientras no se escriba; la nota de crédito oculta vencimiento y retenciones y las manda en cero), eliminación con motivo, `AccionesDeIntercambio` y `VentanaDeImportacion` (importar y nuevo solo con la carga abierta). Los textos del contador (§5/§7.1) están en `AvisoDeSaldosIniciales`, ayudas de cada campo y del cuadre. `VentanaDeImportacion` del core ganó el slot `aviso`. La ficha de un documento con origen `saldo_inicial` muestra «Corregir en Saldos iniciales» (`?corregir=<id>`, abre la ventana o explica por qué ya no se puede). Lógica pura con pruebas en `composables/saldos-iniciales/`.
- **2026-11-12 — U8-12 (QA de punta a punta de los saldos iniciales de Cuentas por pagar).** Recorrido completo en el navegador y la API (fecha de inicio, carga a mano y por Excel, corregir y eliminar con motivo, cuadre y exportación, Documentos, autorizar y desautorizar, rechazos de anular y eliminar, Libro de compras con 409 y aviso, cambio de la fecha, cerrar y reabrir la carga, permisos, celular y modo oscuro): sin errores de dinero ni de seguridad. Corregidos tres textos (cierre de carga, «el documento marcado», «el número»), con pruebas. Quedan observaciones menores en `docs/modulos/informe-qa-u8-2026-11-12.md` (total en la ventana de desautorizar, dinero sin formato en mensajes del servidor, tope de fecha antigua, ensayo del Excel por etapas, instrucciones de la plantilla).
- **2026-11-12 — CP2-1 (servidor, datos de las notas de crédito).** Migración `0004_cp2_notas_de_credito` de Cuentas por pagar: `aplicaciones_de_notas` gana `forma` (`automatica`/`manual`), `fecha` (rellenada con la recepción de la nota en el libro, y si no, `creado_en`) y `referencia`; el único `(nota, cargo)` pasa a índice parcial `aplicaciones_automatica_unica` (solo automáticas) más `aplicaciones_nota_idx`; tabla nueva `ajustes_de_saldo` (causa, motivo, referencia, estado vigente/anulado con anulación completa, cascada desde la nota, RLS por empresa; restricciones en `ajustes-de-saldo.restricciones.ts` por el tope de líneas). `dominio/ajustes.ts` con `CAUSAS_DE_AJUSTE` y `EFECTO_DE_LA_CAUSA`. `RepositorioDeAplicaciones.agregar` recibe `{ forma, fecha, referencia }` y `RecibirDocumento` guarda `automatica` con la fecha de recepción. Pruebas de tablas, del relleno (corre las sentencias de la migración) y del caso de uso. Sigue CP2-2 (saldos y bajas).
- **2026-11-12 — Pendientes de gravedad baja de la QA de U8 (H3, H5, H7 en parte, H8, H9).** Desautorizar muestra el saldo (en saldo inicial, el saldo al inicio) y no el total; dinero con formato en los mensajes del servidor de saldos iniciales; `VencimientoInvalido` (`vencimiento`) y el 409 del documento repetido (`numero`, por `CAMPOS_POR_RESTRICCION` en `errores-de-postgres.ts`) traen `detalles.campo`; el motor de Excel usa `detalles.campo` para dar la columna del problema y ganó `avisarDeFila` / `avisos` (opcionales) con los que el ensayo de saldos iniciales muestra el vencimiento propuesto; instrucciones del Excel (código = NIT, fecha con ejemplo); en Empresas, el error de una sección fiscal se repite junto a la fecha de inicio y la ficha muestra fecha de inicio y estado de la carga. Siguen para decidir: tope inferior de la fecha de emisión (H6) y ensayo del Excel por etapas (H7).
- **2026-11-12 — Decisiones del usuario (pendientes de U8 y CP2).** (1) La fecha de emisión de un saldo inicial no
  puede ser de más de **10 años** antes de la fecha de inicio (regla de dominio; error por campo). (2) El **ensayo de
  importación de Excel** muestra todos los errores en una sola pasada (formato y reglas de cada fila que se pudo leer),
  para todos los recursos. (3) **Adjuntos en CP2: más adelante**, en un diseño aparte sobre `core.archivos`; CP2 sale
  con la referencia escrita. (4) **P-U8-1:** los DTE de la bandeja de la SAT con emisión anterior a la fecha de inicio
  se **marcan** y quedan **fuera de la conciliación**; va en Libro de compras junto con U8-l (notas sobre facturas del
  sistema anterior), antes de producción con una empresa con historia.
- **2026-11-12 — Diseño de U8-l y P-U8-1 (propuesta, falta aprobar).** `docs/modulos/diseno-u8l-notas-sobre-facturas-anteriores.md`:
  tabla `libro_de_compras.facturas_anteriores` (una fila por factura del sistema anterior, compartida por sus notas, con
  total, IVA y motivo para los topes y la herencia del motivo) y `documentos.factura_anterior_id` (migración `0035`); en
  Cuentas por pagar, `documento_afectado_id` pasa a guardar el id propio (llave a `documentos.id`) y
  `factura_del_sistema_anterior` marca la nota (migración `0005`, después de CP2-4), que se aplica sola al saldo inicial
  si existe o queda libre / como cargo suelto si no; DTE anteriores a la fecha de inicio marcados al consultar (sin
  migración) y en un grupo aparte de la conciliación. Preguntas U8l-a a e, P1-a y b; validación fiscal C-U8l-1 a 10.
- **2026-11-12 — CP2-2 (servidor, saldos y bajas).** El saldo libre de una nota es `base − aplicado − ajustado` (`saldoDe` con `ajustadoCentavos`; SQL con la subconsulta `ajustado_de_la_nota` de ajustes vigentes, también en `notasConSaldoLibre`); el DTO gana `ajustado`, `puedeAplicar` y `puedeAjustar`, y las aplicaciones de la ficha, `id`, `forma`, `fecha`, `referencia` y `puedeQuitar` (solo las manuales). `AplicacionDeNota` trae `id`, `forma`, `fecha`, `referencia` y serie y número del otro documento; `DocumentoConAplicaciones` trae `ajustes` (la auditoría de baja los incluye). Reglas nuevas `noTenerAplicacionesManualesRecibidas` (`CargoConAplicacionesManuales`) y `noTenerAjustesVigentes` (`NotaConAjustes`) en anular y eliminar (también desde Libro de compras) y, la de ajustes, en `noTenerMovimientos` del saldo inicial; filtro `conSaldo` de la lista. **Hueco de CP2-1:** la migración `0005_cp2_anulacion_del_ajuste` rehace el check `ajustes_anulacion_completa` (en `vigente` los tres campos de anulación son nulos y en `anulado` están llenos), con su prueba de tabla. **CP3 pasa a la migración `0006_cp3_contrasenas`** (la `0005` ya está usada). Las aplicaciones manuales y los ajustes de las pruebas de API se siembran en la base (los casos de uso llegan en CP2-3 y CP2-4). Sigue CP2-3.
- **2026-11-12 — Tope de antigüedad en saldos iniciales y ensayo de Excel en una sola pasada.** Dominio de
  `saldo-inicial.ts`: la emisión no puede ser de más de 10 años antes de la fecha de inicio (`EmisionDemasiadoAntigua`,
  `emision_demasiado_antigua`, `detalles.campo = fechaEmision`, mensaje con la fecha mínima; el Excel lo detecta por la
  misma vía). Motor `core/intercambio`: el ensayo (y también importar de verdad) junta en una pasada los errores de
  formato de cada fila y los de reglas de las que se pudieron leer; cada fila corre en un punto de guardado
  (`UnidadDeTrabajo.aislar`, nuevo en el puerto) para que un error de la base de datos no aborte la transacción.
  Con cualquier error o en ensayo todo se deshace; el límite de 5,000 filas y la revisión del `.xlsx` no cambian.
  Corrige H6 y H7 del informe de QA de U8.
- **2026-11-12 — U8-l y P-U8-1 aprobados por el usuario** (diseño `docs/modulos/diseno-u8l-notas-sobre-facturas-anteriores.md`,
  dictamen `docs/modulos/dictamen-u8l-2026-11-12.md`, «correcto con ajustes»). Acepta las recomendaciones del diseño y
  todos los ajustes del contador; notas de débito anteriores a la fecha de inicio como **dato opcional** (total e IVA)
  que suma al tope; una nota con factura anterior **recibida antes de la fecha de inicio se rechaza** («es del sistema
  anterior: cárguela en Saldos iniciales») y se revisa también al mover la fecha de inicio.
- **2026-11-12 — CP2-3 (servidor, aplicar y quitar).** `AplicarNota` (varios cargos del mismo proveedor, todo o nada; pide `CargaInicial`, bloquea la nota y luego los cargos en orden de id; fecha por omisión hoy, no futura ni anterior a la recepción de la nota y de los cargos ni, con saldos iniciales, a la fecha de inicio; referencia opcional), `QuitarAplicacion` (solo manuales, motivo y auditoría `quitar` en `cuentas-por-pagar.aplicaciones-de-notas`; lista `REGLAS_PARA_QUITAR_APLICACION` vacía para CP3 y CP4) y `ListarCargosParaAplicar` (autorizados primero, luego por vencimiento; `propuesto`, `sobreUmbralDeBancarizacion`, `fechaMinima`). Dominio en `aplicacion-manual.ts`, errores en `errores-de-aplicaciones.ts`; puerto `FechasDeEntrada` (lee la recepción sin bloquear el libro) y variable `cuentas-por-pagar.bancarizacion.umbral` (instalación, Q30,000). Permiso `documentos.aplicar-notas`; rutas `GET …/documentos/:id/cargos-para-aplicar`, `POST …/documentos/:id/aplicaciones` (200, ficha de la nota) y `DELETE …/aplicaciones/:id`. El saldo de un saldo inicial pagado en parte se probó de punta a punta (total 5,000, saldo al inicio 3,000: tope de 3,000). Sigue CP2-4 (ajustes).
- **2026-11-12 — Diseño de U8-l y P-U8-1 listo para programar.** `docs/modulos/diseno-u8l-notas-sobre-facturas-anteriores.md`
  recibe todo lo aprobado: `facturas_anteriores` con `notas_de_debito_anteriores_total`/`_iva` (suman al tope), clave por
  familia factura (único sin `tipo`) y único parcial por autorización FEL; `otra_causa_sin_credito` también en
  `documentos.motivo_sin_credito` del libro (la nota de crédito hereda el motivo tal cual; IVA al costo, sigla «OC»),
  limitado por check a la nota de crédito con factura anterior; rechazo de la nota recibida antes de la fecha de inicio
  y revisión en los dos sentidos al mover la fecha; aviso desde 4 años; avisos de retención en Cuentas por pagar; aviso
  de notas posteriores libres al cargar un saldo inicial (en el DTO y en el cuadre, porque el Excel no lleva avisos);
  DTE anteriores con la salvedad de C-U8-1 y los de los dos meses anteriores al corte destacados; «Documento que
  modifica» en la ficha y en el Excel del libro. Migraciones: Libro de compras `0035`; Cuentas por pagar **`0007`**
  (la `0005` es de CP2-2 y la `0006` de CP3-1). Orden: P1-1, P1-2 y U8l-1 ya (solo Libro); U8l-2 y U8l-3 después de
  CP2-4 y CP3-1 y no en paralelo con CP3-2 a CP3-4; U8l-7 después de CP2-6; QA después de CP2-7. Pendientes P-U8l-1
  (frase FEL 9-22, contador) y P-U8l-2 (¿«otra causa» también en facturas del libro?, usuario).
- **2026-11-13 — Bancos H2: respuestas del usuario y arranque de H2a.** Mientras siguen Cuentas por pagar y Libro de
  compras (CP2, CP3, U8-l), se avanza Bancos H2, que no depende de ellos. Respuestas a
  `docs/modulos/diseno-h2-evidencia-de-conciliacion.md` §13: P1 A (columna `previa_al_saldo_transcrito`), P3 sí (las
  elaboradas sin archivo se autorizan), P4 no (adjunta solo quien elabora), P5 sí (ícono en la lista); P2 sin respuesta,
  se sigue con lo recomendado. Se programan los pasos 2 y 3 (H2a, saldo transcrito); el paso 4 espera S1, S2 y S10.
- **2026-11-13 — P-U8l-2 aprobado por el usuario.** «No dio crédito por otra causa» (`otra_causa_sin_credito`) también
  se puede marcar a mano en las **facturas** del libro, con **detalle obligatorio** y auditoría (se quita el check que
  lo limitaba a notas sobre factura anterior). Con los ajustes del contador (adenda del 2026-11-13 en
  `docs/modulos/dictamen-u8l-2026-11-12.md`): aviso si el neto de una casilla de la sección 5 del SAT-2237 queda
  negativo; la leyenda de «OC» sin «otro NIT» ni «rechazo de la SAT»; el IVA de una nota siempre se toma del DTE.
  P-U8l-1 (frase FEL 9-22) sigue abierto: necesita el documento oficial de la SAT.
- **2026-11-13 — Seguridad de H2b decidida (S1, S2 y S10).** Fila de revisión de PDF con tope (10 en espera, 60 s, 2
  por cuenta, 429), los PDF que genera la app con prioridad en la misma fila, y tarea diaria que borra los archivos
  huérfanos de más de 24 horas. Plan en `docs/modulos/plan-h2-cola-de-qpdf-y-huerfanos.md` (solo core; va antes del
  paso 4 de H2).

- **2026-11-13 — P1-1 (servidor, Libro de compras): DTE anteriores a la fecha de inicio.** La bandeja marca cada fila
  con `anteriorALaFechaDeInicio` y `enPlazoDeCredito` (calculadas al consultar con `empresas.obtener_carga_inicial`; sin
  fecha de inicio nada se marca), con el filtro `anteriores=incluir|ocultar|solo` y los campos `fechaDeInicio` y
  `anterioresOcultos` en la página. La conciliación suma el grupo informativo `anterioresALaFechaDeInicio` (solo filas
  sin documento en Arrancar; con documento se concilia como siempre) y `fechaDeInicio`; importar responde
  `anterioresALaFechaDeInicio` y un aviso con la salvedad de C-U8-1. Las marcas solo se calculan en la lista (las
  respuestas de completar, descartar y restaurar las traen en falso). Sin migraciones.
- **2026-11-13 — CP2-4 (servidor, ajustes).** `AjustarSaldo` (pide `CargaInicial`, bloquea la nota; solo registrada o autorizada; monto hasta el saldo libre; causa, referencia obligatoria al compensar, tope de «Diferencia menor»; fecha por omisión hoy, no futura ni anterior a la recepción o a la fecha de inicio; audita `ajustar` —acción nueva en `AccionAuditada`— con la ficha de la nota anterior y publica `ajuste_registrado` con `efecto`, serie y número) y `AnularAjuste` (motivo, audita `anular` con el ajuste anterior y publica `ajuste_anulado` con monto, efecto y la fecha de hoy). Reglas en `dominio/reglas-de-ajuste.ts`, errores en `errores-de-ajustes.ts`, eventos en `eventos-de-ajustes.ts` y en `core/contratos`. Variable `cuentas-por-pagar.ajustes.tope_diferencia_menor` (instalación y empresa, Q25; con 0 se apaga), permisos `ajustes.crear` y `ajustes.anular`, rutas `POST …/documentos/:id/ajustes` (201, ficha de la nota) y `POST …/ajustes/:id/anular`. La ficha de una nota trae `ajustes` (con `efecto`, quién y cuándo, anulación y `puedeAnular`), `fechaMinimaDeAjuste` y `topeDiferenciaMenor`; por eso `ObtenerDocumentoPorPagar` y `AplicarNota` leen la carga inicial y el tope. La ayuda de comisiones bancarias y el aviso de año anterior son del cliente (CP2-6). Sigue CP2-5 (cliente, pantalla).
- **2026-11-13 — Bancos H2a en `main` (pasos 2 y 3 del diseño de H2).** Servidor: migración de bancos `0030` (columnas
  `saldo_estado_de_cuenta` y `previa_al_saldo_transcrito`, tres `check`; las conciliaciones ya terminadas quedan
  previas), `PUT /api/bancos/conciliaciones/:id/saldo-del-estado-de-cuenta`, terminar y autorizar exigen el saldo y que
  coincida (`falta_el_saldo_del_estado_de_cuenta` 400, `saldo_del_estado_de_cuenta_no_coincide` 422), una elaborada
  previa se devuelve. Cliente: `SaldoTranscrito` (comparación en vivo en centavos), `AccionesDeConciliacion` (Terminar
  deshabilitado con lo que falta) e impresión con el saldo. Pruebas: servidor 3700, cliente 921. **Sin ver en el
  navegador.** Revisión de seguridad de la fila de PDF y de la limpieza de huérfanos: «se puede unir con arreglos»
  (la limpieza borraba el logo de la instalación); en corrección. Decidido por el usuario: interruptor
  `DEPURAR_HUERFANOS`, tope de 5 en espera para los PDF del sistema y rastro de borrados solo en el log.

- **2026-11-13 — P1-2 (cliente, Libro de compras): DTE anteriores a la fecha de inicio.** En Pendientes la bandeja pide
  `anteriores=ocultar` y muestra el aviso «N DTE son de antes de la fecha de inicio (dd/mm/aaaa) y no se muestran» con la
  ayuda del contador y «Mostrar N» (con ellos a la vista, «Ocultar»); las demás pestañas los incluyen. Cada fila anterior
  lleva la marca «Antes de la fecha de inicio» (las ya registradas no) y, si está en plazo de crédito, marca destacada,
  borde ámbar y la frase «revise que esté en el sistema anterior». Al completar la fila conserva las marcas de la lista
  (las respuestas las traen en falso). La conciliación suma el grupo plegado «DTE de antes de la fecha de inicio»
  (informativo: no cuenta como conciliado ni por revisar) con «Registrar aquí» (abre el formulario con el DTE),
  «Descartar» y «Restaurar». La nota sin factura suma «Si su factura es de antes de la fecha de inicio, regístrela desde
  el formulario» (tarjeta y error en lote). El aviso de importar ya lo muestra la ventana (avisos del servidor). Sin
  pruebas de navegador (pendiente de QA con U8l).
- **2026-11-13 — CP2-5 (cliente, pantalla «Notas de crédito»).** Página `NotasDeCredito.vue` (Operación, ruta `/cuentas-por-pagar/notas-de-credito`, permiso `documentos.ver`) con filtros propios (proveedor, estado, «Solo con saldo a favor» encendido por omisión, fechas de emisión), tarjetas con total, aplicado, ajustado y saldo a favor destacado, etiqueta «Saldo inicial» y «Se puede aplicar» (`puedeAplicar`), y resumen de saldo a favor por proveedor. Lógica pura en `composables/notas-de-credito.ts` con pruebas; `usarPeticionDeDocumentos` y `usarProveedoresDelFiltro` se comparten con Documentos por pagar. Tipos: `ajustado`, `puedeAplicar`, `puedeAjustar`, `conSaldo`. El resumen por proveedor solo se muestra cuando todas las notas caben en la página (si no, sumaría una parte). Las ventanas de aplicar y ajustar siguen en CP2-6.
- **2026-11-13 — U8l-1 (servidor, Libro de compras, datos).** Migración `0035_u8l_facturas_anteriores`: tabla
  `facturas_anteriores` (diseño §3.1, con las notas de débito anteriores, el único por proveedor + serie + número sin
  tipo y el único parcial por autorización FEL), `documentos.factura_anterior_id` con su llave e índice, el check
  `documentos_nota_con_factura` reemplazado (una sola factura) y `otra_causa_sin_credito` en `MOTIVOS_SIN_CREDITO`, en
  los checks de motivo y de IVA al costo, en el cálculo, el rubro «Compras sin derecho a crédito» del SAT-2237, el
  análisis y el libro (sigla «OC»). Por P-U8l-2 **no** existe `documentos_otra_causa_solo_en_nota_con_factura_anterior`;
  el detalle obligatorio reutiliza `documentos.observaciones` (check `documentos_otra_causa_con_detalle`, exige
  observaciones salvo en la nota de crédito, que hereda el motivo de su factura) y la factura anterior gana la columna
  `detalle_del_motivo` (check `facturas_anteriores_detalle_del_motivo`, 1 a 500 y obligatorio con «otra causa»). Sin
  casos de uso ni API nuevos: siguen U8l-2 a U8l-4.
- **2026-11-13 — Core (archivos): fila de revisión de PDF y limpieza de huérfanos en `main`** (plan y notas en
  `docs/modulos/plan-h2-cola-de-qpdf-y-huerfanos.md`). `FilaDeRevision` reemplaza al semáforo de `InspectorQpdf`: 10 de
  usuario en espera, 2 por cuenta, 60 s, 429 `revision_de_pdf_saturada` con `Retry-After: 30`; el origen `sistema`
  (`guardar`, libro foliado) pasa delante con tope propio de 5 en espera. `DocumentosProtegidos.revisar(operador,
contenido, nombre)` e `InspectorDePdf.inspeccionar(contenido, turno)`. Tarea diaria `DepurarArchivosHuerfanos`
  (al arrancar y cada 24 h): solo rutas con la forma de `RutasDeArchivo` (el logo de la instalación no se toca), más de
  24 h, 1,000 por corrida, cerrojo `pg_try_advisory_lock` entre instancias, se niega con una raíz insegura y se apaga
  con `DEPURAR_HUERFANOS=false` (antes de restaurar una base más vieja que los archivos). Migración de core `0023`
  (índices por ruta y función `core.rutas_de_archivos_registradas`, `security definer`, `row_security = off`).
  Revisado por el agente de seguridad («se puede unir con arreglos», los diez aplicados). Pruebas del servidor: 3797.
  En programación: H2b servidor (archivo del estado de cuenta).

- 2026-11-13 — **CP3-1 (servidor, datos de contraseñas)** (`diseno-cp3-contrasenas.md`): tablas `cuentas_por_pagar.contrasenas`
  (con `impresa_en`) y `contrasena_documentos` (llaves compuestas al proveedor, único parcial «una sola contraseña vigente»
  y cascada desde el documento), `aplicaciones_de_notas.contrasena_id` con la forma `contrasena` y su check; migración
  `0006_cp3_contrasenas` (CP2-2 tomó la 0005) y mensaje de `contrasena_documentos_vigente_unico`. Sin casos de uso ni API:
  siguen CP3-2 a CP3-5.
- **2026-11-13 — Diseño de CP4 (pagos a proveedores), propuesta para aprobar.** `docs/modulos/diseno-cp4-pagos.md`:
  tablas `pagos` (forma `cheque`, `nota_de_debito`, `nota_ligada` o `cuenta_de_apertura`; correlativo propio; llave a
  `bancos.movimientos`) y `aplicaciones_de_pagos` (llave a `contrasena_documentos`: solo se paga lo que está en la
  contraseña; único parcial que garantiza la retención en un solo pago vigente), `reintegros` (depósito o efectivo) y
  `ajustes_de_saldo.pago_id` (diferencias de centavos de un cargo); migración de Cuentas por pagar `0008` (después de
  CP3-1 `0006` y U8l-2 `0007`). En Bancos: contratos `bancos.*` (emitir cheque y registrar nota con origen, anular,
  medios de pago; aviso `movimiento_por_cambiar`), nota de débito marcada = concepto `pago_a_proveedor`, conceptos de
  sistema `pago_a_proveedor_de_activo` y `reintegro_de_proveedor`, desglose por concepto para el pago mixto (migración
  de Bancos `0032`, después de H2b `0031`). «Ligar al cheque o nota de saldo inicial de Bancos» espera a que Bancos
  tenga cheques en circulación al empezar. Preguntas CP4-a a m para el usuario y C-CP4-1 a 8 para el contador.

- **2026-11-13 — CP2-6 (cliente, ficha de la nota).** En la ficha de una nota de crédito: «Aplicar a otro documento» (`aplicar-notas`, `puedeAplicar`) abre `VentanaDeAplicacion` con los cargos del proveedor (autorizados primero, «Sin autorizar» marcados), monto propuesto editable por fila, «Todo lo que cabe», «Repartir de nuevo», total contra el saldo a favor, fecha (mínimo según los documentos elegidos) y referencia del acuerdo, con aviso de bancarización cuando se compensa contra un cargo sobre el umbral; «Ajustar saldo» (`ajustes.crear`, `puedeAjustar`) abre `VentanaDeAjuste` (aviso «corrija la nota en el Libro de compras», ayuda por causa con «no deducible» y «las comisiones bancarias no son diferencia menor», tope de diferencia menor, referencia obligatoria al compensar, aviso de año anterior sin bloquear). Nuevas secciones «Notas de crédito aplicadas» (forma, fecha, referencia, «Quitar» con motivo) y «Ajustes del saldo» (causa, efecto, estado, «Anular el ajuste» con motivo); el cargo con aplicaciones manuales explica «quite primero esas aplicaciones». Lógica pura en `aplicacion-de-nota.ts`, `ajuste-de-saldo.ts`, `aplicaciones-de-la-ficha.ts` y `dinero.ts`, con pruebas. **Pendiente de servidor:** la respuesta de `cargos-para-aplicar` no trae el umbral de bancarización (no es configuración pública), así que el aviso no dice la cifra; basta agregar `umbralDeBancarizacion` a esa respuesta para mostrarla. Sigue CP2-7 (QA).
- **2026-11-13 — CP4 (pagos) aprobado por el usuario** (diseño `docs/modulos/diseno-cp4-pagos.md`, dictamen
  `docs/modulos/dictamen-cp4-2026-11-13.md`, «correcto con ajustes»). Acepta todas las recomendaciones del diseño
  (CP4-a a m) con las correcciones del contador: se **quita** «ligar al cheque o nota de saldo inicial de Bancos»
  (forma `saldo_inicial_de_bancos`, su permiso y CP4-13); posfechado «comprometido» hasta su fecha y aviso de fondos en
  Bancos (el cheque se paga a la vista); «reaplicar pago»; centavos solo como residuo de un pago; fecha mínima del
  pago = emisión del DTE; cuenta de apertura con la fecha de inicio. **Cambia lo decidido antes:** (1) una contraseña
  con pagos se sigue editando y se quitan los documentos sin pagos; (2) con Cuentas por pagar inactivo, Bancos rechaza
  cambiar los movimientos que vinieron de un pago. **Desglose de la nota ligada por activo fijo (Inversión) en CP4**,
  no solo aviso.
- **2026-11-14 — Diseño de CP4 listo para programar** (`docs/modulos/diseno-cp4-pagos.md`, estado «aprobado, listo
  para programar»). Aplicados el dictamen y las decisiones del 2026-11-13: sin forma `saldo_inicial_de_bancos` (el
  cheque de apertura anulado que revive el pasivo queda en _Bancos, segunda parte_, `HOJA-DE-RUTA.md`); posfechado
  «comprometido» hasta su fecha (`estadoDePago` suma `comprometido`) y aviso de fondos en Bancos; fecha mínima del pago =
  emisión del DTE; beneficiario = nombre del NIT; texto nuevo de bancarización (cuentan las notas ligadas); desglose de
  la nota ligada por activo fijo con la orden nueva `bancos.fijar_desglose_de_conceptos`; centavos solo como residuo de
  un pago (check `ajustes_pago_solo_diferencia`, variable `cuentas-por-pagar.pagos.tope_diferencia`); «reaplicar pago»
  (`pagos.reaplicar`, auditoría `corregir`, evento `pago_reaplicado`); `pago_anulado` con `anulacionEnBancos` y
  `fechaOriginal`; concepto `reintegro_de_proveedor_de_activo`; recibo de reintegro y comprobante con leyenda «no es
  documento tributario». `diseno-cp3-contrasenas.md`: la contraseña con pagos se sigue editando (aviso de
  «REIMPRESIÓN») y la migración es la `0006` (P-CP4-1). Migraciones verificadas en `main`: Cuentas por pagar `0006`
  (CP3-1), `0007` reservada a U8l-2, `0008` de CP4; Bancos `0030`, `0031` de H2b, `0032` de CP4. Orden: CP4-B1 y B2a
  después de H2b servidor; CP4-B2b (avisos desde la conciliación) después de H2b completo; CP4-1 después de U8l-2;
  CP4-2 después de CP3-3 a CP3-5 y U8l-3; clientes después de CP3-7. Pendientes P-CP4-2 a P-CP4-5 (§14).
- **2026-11-14 — Detalles de CP4 confirmados por el usuario** (P-CP4-4 del diseño): la fecha de la contraseña ya no
  limita la fecha del pago (solo aviso); el aviso de fondos del posfechado sale también al emitirlo desde Bancos; la
  diferencia de centavos se salda también desde la ficha de un pago vigente; sin nombre fiscal del proveedor el pago se
  rechaza; reaplicar lleva su propio permiso. **P-CP4-2:** además del filtro por mes de Libro de compras → Retenciones,
  CP5 tendrá un reporte de **constancias pendientes de todos los meses**, con su plazo de entero. P-CP4-5: el aviso
  «al desmarcar» es la nota marcada que se desmarca desde la conciliación (CP4-B2b). Queda P-CP4-3 (tope de diferencia
  de pagos, Q25 por omisión) para el contador.
- 2026-11-14 — **CP3-2 (servidor, crear y consultar contraseñas)** (`diseno-cp3-contrasenas.md`): `CrearContrasena` (carga inicial,
  proveedor, bloqueo de documentos en orden de id, validaciones de §5.1 con la fecha no anterior a la fecha de inicio,
  reparto de las notas entre los cargos con forma `contrasena` y fecha «la mayor» de contraseña, recepción de la nota y del
  cargo, correlativo `cuentas-por-pagar.contrasenas` al final), `ListarContrasenas`, `ObtenerContrasena` y
  `DocumentosDisponibles`; permisos `contrasenas.ver` y `.crear`; rutas `GET/POST /cuentas-por-pagar/contrasenas`,
  `GET …/disponibles` y `GET …/:id`. Dominio en `contrasena.ts`, `reglas-de-contrasena.ts`, `reparto-de-contrasena.ts` y
  `errores-de-contrasenas.ts` (suma `DocumentosRepetidosEnContrasena` y `ObservacionesDeContrasenaInvalidas`). El reparto se
  guarda desde `RepositorioDeContrasenas.guardarReparto` (no desde `RepositorioDeAplicaciones`). `rebajado` de un saldo
  inicial incluye lo anterior al inicio. Aparte: `cargos-para-aplicar` (CP2-3) trae `umbralDeBancarizacion`.
  `noEstarEnContrasena` y `NotaEnContrasena` quedan para CP3-4. Siguen CP3-3 a CP3-5.
- 2026-11-14 — **CP3-3 (servidor, editar contraseñas)** (`diseno-cp3-contrasenas.md` §5.2): `EditarContrasena` (fecha prometida con
  motivo y auditoría `corregir` con `{ fechaDePago, observaciones }` como estaban; observaciones sin auditoría),
  `AgregarDocumentosAContrasena` y `QuitarDocumentoDeContrasena` (motivo, auditoría `quitar` con la contraseña como estaba y
  su lista de reglas `REGLAS_PARA_QUITAR_DE_CONTRASENA` vacía para CP4); permiso `contrasenas.editar`; rutas
  `PATCH …/contrasenas/:id`, `POST …/:id/documentos` y `DELETE …/:id/documentos/:documentoId`. Lo común (bloqueo en orden,
  validación y reparto) está en `documentos-de-la-contrasena.ts` y `rehacer-el-reparto.ts`; `RepositorioDeContrasenas` suma
  `borrarReparto`, `bloquear`, `actualizar`, `agregarDocumentos` y `quitarDocumento`. Rehacer el reparto borra y vuelve a
  guardar las aplicaciones `contrasena`; las fechas salen igual para las notas que no cambian. Agregar un documento emitido
  después de la fecha de la contraseña da `FechaDeContrasenaInvalida`. Nuevo error `ContrasenaAnulada`. El aviso de
  «REIMPRESIÓN» es de la pantalla. Siguen CP3-4 y CP3-5.
- 2026-11-14 — **CP3-4 (servidor, anular y reglas de baja)** (`diseno-cp3-contrasenas.md` §4, §5.3 y §5.4): `AnularContrasena`
  (motivo, auditoría `anular` con la contraseña como estaba, borra las aplicaciones de la contraseña, suelta los documentos con
  `vigente = false`; lista `REGLAS_PARA_ANULAR_CONTRASENA` vacía para CP4) y `POST …/contrasenas/:id/anular` con el permiso
  `contrasenas.anular`. `DocumentoConAplicaciones` trae `contrasenaVigente` y `contrasenas` (vigente y anuladas);
  `noEstarEnContrasena` va primero en `REGLAS_PARA_ANULAR`, `REGLAS_PARA_ELIMINAR` y `REGLAS_PARA_CORREGIR_SALDO_INICIAL`
  (no en desautorizar) y lanza `DocumentoEnContrasena`. Aplicar, ajustar y quitar una aplicación manual de una nota dentro de
  una contraseña vigente lanzan `NotaEnContrasena` (`dominio/nota-en-contrasena.ts`; la regla de quitar recibe ahora la nota).
  `FilaDeDocumento` y `DocumentoPorPagarDto` suman `contrasena: { id, numero } | null`, `accionesDelDocumento` suma
  `enContrasena` (cierra anular, eliminar, aplicar y ajustar) y la lista admite `sinContrasena=true`. La ficha de la
  auditoría (`FichaDelDocumentoDto`) suma `contrasenas`, para que quede el rastro al eliminar un documento que estuvo en
  contraseñas anuladas.
- 2026-11-14 — **CP3-5 (servidor, impresión)** (`diseno-cp3-contrasenas.md` §5.5): `GET …/contrasenas/:id/impresion` (vista
  previa, no cambia nada; ya dice «REIMPRESIÓN» si la contraseña se había impreso) y `POST …/contrasenas/:id/impresiones`
  (`RegistrarImpresion`: `update … set impresa_en = now() where impresa_en is null`, así de dos impresiones a la vez solo una es
  la primera), ambos con `contrasenas.ver` y sin auditoría. `ImpresionDeContrasenaDto` trae empresa (mediador,
  `empresas.obtener_datos_de_empresa`), contraseña, proveedor, las dos hojas, cargos con lo fijo y lo vivo, totales,
  compensaciones («Compensación con nota N (saldo a favor)»), retenciones por emitir (saldos iniciales, sin restarlas),
  leyenda de constancias solo si hay retenciones, `leyenda` de la empresa, `alDia`, `reimpresion` e `impresoPorNombre`. Variable
  `cuentas-por-pagar.contrasenas.leyenda` (instalación y empresa; vacía no se imprime). Sigue CP3-6.
- 2026-11-14 — **CP3-6 (cliente, lista y nueva contraseña)** (`diseno-cp3-contrasenas.md` §8): páginas `ListaDeContrasenas` (filtros de
  proveedor, estado, fechas y pago prometido; tarjetas con «Anulada» o «Pago vencido») y `NuevaContrasena` (proveedor, casillas
  con «Marcar todas», reparto de las notas y totales en vivo, fecha prometida propuesta con el mayor vencimiento hasta que se
  escribe, aviso de bancarización, confirmación con resumen); rutas `/cuentas-por-pagar/contrasenas` y `/nueva`, menú
  «Contraseñas» en Operación. Lógica pura en `composables/contrasenas/` (`edicion-de-contrasena`, `reparto-de-contrasena`,
  `filtros-de-contrasenas`) con pruebas. El aviso de bancarización no dice el monto del umbral porque `disponibles` no lo trae y no
  es variable pública (pendiente si se quiere con la cifra). Al crear vuelve a la lista con aviso; CP3-7 la llevará a la ficha y
  dará destino a las tarjetas. Sigue CP3-7.
- 2026-11-14 — **CP3-7 (cliente, ficha e impresión de la contraseña)** (`diseno-cp3-contrasenas.md` §5.2, §5.5 y §8): página
  `FichaDeContrasena` (`/cuentas-por-pagar/contrasenas/:id`): datos, facturas y notas con sus montos de hoy, totales, «Cambiar fecha
  de pago» (ventana con fecha, motivo solo si cambia la fecha y observaciones), «Agregar documentos» (reutiliza la selección de la
  nueva contraseña), «Quitar» por documento y «Anular» (ventanas de motivo con el resumen de lo que va a pasar); si la contraseña ya
  se imprimió, los avisos dicen «REIMPRESIÓN» (agregar además confirma) y anular «recupere el original que tiene el proveedor».
  Los botones salen con el permiso `contrasenas.*` y con `puedeEditar`/`puedeAnular` del servidor. `ImpresionDeContrasena`
  (`…/:id/imprimir`): una hoja blanca por cada elemento de `hojas` (original y copia, salto de página al imprimir, sin menú),
  con lo fijo, lo vivo «al dd/mm/aaaa», compensaciones, retención por emitir, leyendas, firmas y pie; «ANULADA» y «REIMPRESIÓN» son
  texto, no color. «Imprimir» llama `POST …/impresiones`, redibuja y abre `window.print()`; la vista previa no marca. Lo que dejó
  CP3-6: al crear va a la ficha, las tarjetas de la lista llevan a ella y `GET …/contrasenas/disponibles` trae
  `umbralDeBancarizacion` (texto con dos decimales) para que el aviso diga la cifra. Lógica pura con pruebas en
  `ficha-de-contrasena` e `impresion-de-contrasena`. Sin migración. Falta la etiqueta «Contraseña N» y el filtro «Sin contraseña»
  en Documentos por pagar (el servidor ya trae `contrasena` y `sinContrasena`). Sigue CP3-8 (QA).
- 2026-11-14 — **CP3-8 (QA de punta a punta de las contraseñas)**: informe `docs/modulos/informe-qa-cp3-2026-11-14.md`. Se programó lo que
  dejó CP3-7 (etiqueta «Contraseña N» en tarjeta y ficha, enlace a la contraseña, filtro «Sin contraseña»). Todos los flujos
  pasaron en celular y escritorio, claro y oscuro, y la impresión se lee en blanco y negro. Corregido: el resumen de «Nueva
  contraseña» no mostraba lo ya rebajado de un saldo inicial (no cuadraba), «Agregar documentos» no ofrecía notas si no había
  facturas, la ficha del documento no explicaba por qué no se anula ni elimina en una contraseña, y faltaba un espacio en la hoja
  impresa. Quedan observaciones menores (error del motivo que no se limpia al escribir, texto de «quitar el último cargo»).

- **2026-11-14 — CP2-7 (QA de punta a punta de las notas de crédito).** Informe `docs/modulos/informe-qa-cp2-2026-11-13.md`: flujos de aplicar, quitar, ajustar, anular, bajas desde Libro de compras, pantalla «Notas de crédito» y permisos probados en el navegador (escritorio y celular, claro y oscuro) con saldos cuadrados a mano. Corregido: **(E1, grave)** escribir un monto en las ventanas de aplicar y de ajustar rompía la ventana (el campo numérico entrega números y la lógica llamaba `.trim()`); la ficha se salía de la pantalla del celular con una referencia larga; faltaba «complétela antes de ajustar» en una nota pendiente. Quedan observaciones menores (umbral de bancarización sin cifra, mensaje con tope de diferencia menor en 0, texto de la fecha mínima, «Ajustado» fuera de los montos de la ficha).
- **2026-11-14 — CP2-8 (cliente, observaciones menores de la QA de notas de crédito).** Corregidas O1 a O4 y la referencia larga del informe `informe-qa-cp2-2026-11-13.md`: el aviso de bancarización dice la cifra (`umbralDeBancarizacion` de `cargos-para-aplicar`), «Diferencia menor» no se ofrece con tope 0 y se explica, el mensaje de fecha mínima dice si viene de la recepción del documento, de la nota o del inicio de la empresa, «Montos» de la ficha de una nota suma con «Ajustado», y `CampoTexto` (`contar`) muestra el contador de caracteres y el error en vez de cortar la referencia. Sin cambios de servidor.
- **2026-11-14 — Bancos H2b servidor en `main` (paso 4 del diseño de H2), con la revisión de seguridad aplicada.**
  Migración de bancos `0031` (`estado_de_cuenta_archivo_id`, `unique`, llave a `core.archivos`). Rutas
  `POST`/`DELETE`/`GET /api/bancos/conciliaciones/:id/estado-de-cuenta` (subir y quitar con `conciliar` y solo en
  proceso; ver con `ver`; el `GET` responde `application/pdf` o `image/webp`, `inline`, nombre armado por el servidor,
  `no-store`). Subida en tres tiempos (`revisar` fuera de la transacción, fila bloqueada al guardar). Variable
  `bancos.conciliaciones.exigir_estado_de_cuenta` (empresa e instalación, `true` por omisión, pública): solo se revisa
  al terminar (`falta_el_estado_de_cuenta` 400); autorizar no la revisa (P3). DTO con `estadoDeCuenta` (sin id ni ruta)
  y `tieneEstadoDeCuenta` en la lista (P5). Reemplazar, quitar y eliminar auditan con el `sha256`.
  **Arreglos de seguridad** (dictamen «se puede unir con arreglos»): (1) **core**: toda subida acepta un solo archivo y
  ningún campo de texto (`core/compartido/http/lectura-de-multipart.ts`, `leerUnSoloArchivo`; documentos, fotos y Excel;
  400 `subida_con_mas_de_un_archivo`): antes cabían ~1,000 campos de 1 MB en memoria por solicitud; (2) eliminar,
  autorizar y devolver bloquean la conciliación (`for update`); (3) las 30 subidas por minuto son comunes a fotos y
  estados de cuenta; (4) errores de multipart en español (`subida_no_es_de_archivo`, `subida_interrumpida`).
  Pruebas tras la unión con `main`: servidor 3900, cliente 972, `revisar` limpio. **Pendiente del usuario:** tope de
  tamaño de solicitud en Caddy (~20 MB, toda la instalación); qué hacer si un navegador no muestra el PDF en el
  `iframe` (CSP propia de esa respuesta o solo «Abrir en otra pestaña»; se sabrá en el QA); el `nombreOriginal` del
  archivo se conserva 60 meses en la auditoría (seguridad recomienda conservarlo). **Sigue:** paso 5 (cliente de H2b),
  paso 6 (documentación en `bancos.md`) y paso 7 (QA en el navegador de todo H2).

- **2026-11-14 — CP4-B1 (servidor, Bancos: datos y conceptos del diseño de CP4).** Migración de Bancos `0032_cp4_pagos_de_cuentas_por_pagar`: tabla `bancos.desglose_de_movimientos` (llave compuesta al concepto de la empresa, único por movimiento y concepto, monto positivo, cascada al borrar el movimiento, RLS por empresa) y tres conceptos de sistema nuevos (`pago_a_proveedor_de_activo`, `reintegro_de_proveedor`, `reintegro_de_proveedor_de_activo`) en `CONCEPTOS_DE_SISTEMA` y, en las empresas con catálogo, por `insert` (a un concepto sin clave con el mismo nombre se le pone la clave; repetible). Los totales por concepto (flujo de efectivo y movimientos por concepto) usan el desglose cuando existe y un inverso usa el de su original. Nada escribe todavía el desglose: llega con las órdenes de CP4-B2a.

- **2026-11-14 — U8l-2 (servidor, Cuentas por pagar: datos y sentido de la llave).** Migración
  `0007_u8l_notas_sobre_saldos_iniciales` (con `when` mayor que el de la `0006`): `documento_afectado_id` pasa a guardar
  el **id propio** de la factura (del libro o saldo inicial); `documentos_factura_fk` ahora va a
  `documentos_id_proveedor_unico (id, empresa_id, proveedor_id)` (a mano, con el `update` que convierte los ids viejos
  entre quitar y volver a poner la llave); columna `factura_del_sistema_anterior boolean not null default false`;
  `documentos_nota_con_factura` reemplazado, `documentos_factura_anterior_solo_en_notas` y el índice parcial
  `documentos_notas_del_sistema_anterior_libres_idx`. `RecibirDocumento` traduce el id del libro al propio
  (`buscarPorDocumentoDeCompra`); `paraAplicarUnaNota`, la consulta base (`notas_del_documento`) y `notasDe` buscan por
  `documentos.id` (ya sirven a un saldo inicial). La columna nueva queda solo en la tabla: la entidad y el DTO la
  recibirán en U8l-3 (que es quien la escribe). Pruebas nuevas en `documentos-factura-anterior.prueba.ts` (llave por id
  propio, checks, relleno de la migración 0007 sobre ids viejos) y ajustes a las de CP1, CP2 y CP3 que sembraban el id
  del libro. Sin cliente ni contrato: sigue U8l-3.
- **2026-11-14 — CP4-B2a (servidor, Bancos: contratos, órdenes y reglas fuera de la conciliación).** `core/contratos/bancos.contratos.ts` con las cinco órdenes (`medios_de_pago`, `emitir_cheque_de_origen`, `registrar_nota_de_origen`, `anular_movimiento_de_origen`, `fijar_desglose_de_conceptos`) y el aviso `movimiento_por_cambiar`; Bancos las atiende (`composicion/ordenes.ts`) con los mismos casos de uso de su pantalla (`EmitirCheque`, `CrearMovimiento`, `AnularCheque`, `AnularMovimiento`) y escribe el reparto por concepto (`DesgloseDeMovimientos`: suma exacta, claves del mismo tipo, concepto del movimiento = el de mayor monto, sin filas si todo va a ese concepto). El `RevisorDeCambios` manda el aviso antes de anular (con `formaDeAnulacion`), anular cheques caducos, eliminar, blanquear, corregir, reclasificar y desmarcar lo que tiene origen o es nota marcada; con Cuentas por pagar inactivo rechaza con `ModuloDeOrigenInactivo`. Lo que tiene origen no se corrige, elimina ni blanquea en Bancos (`MovimientoDeOtroModulo`). Marcar y desmarcar notas (`POST /bancos/notas/:id/marcar` y `/desmarcar`, `bancos.notas.editar`; también `marcarParaCuentasPorPagar` al registrar): la marca es el concepto `pago_a_proveedor`; se audita como `corregir` con el motivo. `MovimientoDto` gana `marcadaParaCuentasPorPagar`, `desglose`, `puedeMarcar` y `puedeDesmarcar`; emitir un cheque devuelve `avisos` con el de fondos de un posfechado (saldo de hoy menos posfechados vigentes menos el cheque, también por la orden). Sin migración. Pendiente: el aviso al desmarcar desde la conciliación (CP4-B2b) y el cliente (CP4-B3). Interpretaciones: la auditoría de marcar y desmarcar usa el recurso `bancos.movimientos` (como las demás de notas); `puedeMarcar` es estructural (el servidor exige además el módulo activo); corregir una nota marcada conserva su concepto; reclasificar una nota marcada manda el aviso `reclasificar` y, con reparto, se rechaza.

- **2026-11-14 — U8l-3 (servidor, Cuentas por pagar: recibir notas sobre facturas anteriores).** Contrato:
  `DocumentoParaDestino.facturaAnterior?` (`FacturaAnteriorDeLaNota`: tipo, serie, número y fecha), opcional al leerlo.
  `RecibirDocumento` busca (con `for update`) el saldo inicial vigente de la factura que cita la nota (mismo proveedor,
  serie y número; los seis tipos de factura cuentan como uno): si lo halla, la nota apunta a él, se marca
  `factura_del_sistema_anterior` y la de crédito se aplica sola (saldo inicial y luego sus notas de débito); si no, queda
  libre (crédito) o como cargo suelto (débito). Avisos: fecha distinta, saldo libre con «la factura pudo tener retención»,
  retenciones por practicar del saldo inicial y «no hay saldo inicial» (de crédito y de débito). La entidad y el DTO
  ganan `facturaDelSistemaAnterior`; la ficha, `facturaAnterior` (leída de Libro de compras). `noTenerMovimientos` cuenta
  las notas que corrigen al saldo inicial (también anuladas) con `notasQueLoCorrigen`, y `puedeCorregir`/`puedeEliminar`
  usan `notasEnTotal`. `SaldoInicialDto.notasPosteriores` y `saldosConNotasPosteriores` del cuadre (por proveedor y
  general) avisan de las notas libres que citan un saldo inicial cargado después (no se enlazan solas). La factura que no
  llegó a Cuentas por pagar lanza `FacturaDeLaNotaNoRecibida` en vez de un `Error`. Sin migración. Pruebas: unitarias de
  recibir, de dominio y de saldos iniciales, y de integración de las consultas SQL (`notas-del-sistema-anterior`). Sin
  cliente: sigue U8l-4 (Libro) y U8l-7.
- **2026-11-14 — CP4-1 (servidor, datos de pagos).** Migración `0008_cp4_pagos` de Cuentas por pagar (generada con
  `bd:generar`, sin editar a mano): tablas `pagos`, `aplicaciones_de_pagos`, `reintegros` y `aplicaciones_de_reintegros`
  con sus checks, únicos, llaves compuestas, la llave a `contrasena_documentos` y las dos a `bancos.movimientos`, y RLS por
  empresa; `ajustes_de_saldo.pago_id` con su llave, índice y check `ajustes_pago_solo_diferencia`. Los checks de estado y
  anulación comunes de `pagos` y `reintegros` viven en `anulacion.restricciones.ts`. Mensaje de
  `aplicaciones_de_pagos_retencion_una_vez` en `errores-de-postgres.ts`. Pruebas de tablas (`pagos.prueba.ts`,
  `reintegros.prueba.ts`) con un movimiento real de Bancos (`movimientos-de-bancos.soporte.ts`). Sin casos de uso ni
  permisos: siguen CP4-2 y siguientes.
- **2026-11-14 — Cambia CP4-k: pago en efectivo a varios proveedores, en CP4.** El usuario pide soportar sacar dinero
  del banco y pagar en efectivo a varios proveedores (y varias contraseñas) con ese retiro, sin esperar a Caja chica.
  El arquitecto escribe la adenda al diseño de CP4 (retiro marcado, forma `efectivo`, recibo, bancarización, anulación,
  contabilidad) y el contador la valida antes de programarla.
- **2026-11-14 — Adenda de CP4: pagos en efectivo con un retiro del banco (propuesta para aprobar)**
  (`docs/modulos/diseno-cp4-pagos-en-efectivo.md`). Retiro de efectivo creado desde Cuentas por pagar (tabla
  `retiros_de_efectivo`, cheque o nota de débito por orden a Bancos con origen = el retiro, custodio, liquidación con
  devolución por depósito y faltante con motivo), forma `efectivo` en `pagos` con `retiro_id` (un retiro cubre pagos de
  varios proveedores y contraseñas), recibo = comprobante del pago con leyenda no tributaria, bancarización con bloqueo
  salvo permiso y motivo (recomendado), conceptos de Bancos sin flujo `efectivo_para_pagos` y
  `devolucion_de_efectivo_para_pagos` (`0033`) y desglose del retiro para el flujo. Propone además **un pago para varias
  contraseñas del mismo proveedor** (quitar `pagos.contrasena_id`, migración `0009` antes de CP4-3). No cambia los saldos
  ni las reglas de CP4-2; le pide buscar los pagos de una contraseña por `aplicaciones_de_pagos.contrasena_id`. Preguntas
  CP4-E-a a h para el usuario; el contador valida bancarización, partidas, flujo y recibo antes de programar.
- **2026-11-14 — Pagos en efectivo aprobados por el usuario** (adenda `docs/modulos/diseno-cp4-pagos-en-efectivo.md`,
  dictamen `docs/modulos/dictamen-cp4-efectivo-2026-11-14.md`, «correcto con ajustes»). Acepta la adenda con las
  correcciones del contador, y precisa: **un solo retiro (un cheque o una nota de débito) paga a uno o varios
  proveedores**; no se hacen N cheques para pagar en efectivo. Cada proveedor firma su propio recibo (uno por proveedor,
  dictamen punto 5) y un pago puede cubrir varias contraseñas del mismo proveedor (M2). Bancarización: **bloqueo con
  permiso y motivo**, solo cuando la empresa pierde algo según su régimen (E-2). Retiro sin liquidar: **aviso a fin de
  mes** (sin bloqueo). Custodio: **texto con usuario opcional** (aviso si él mismo liquida).
- **2026-11-14 — Adenda de pagos en efectivo lista para programar** (`docs/modulos/diseno-cp4-pagos-en-efectivo.md`,
  estado «aprobado, listo para programar», y los cambios de M2 en `docs/modulos/diseno-cp4-pagos.md`). Aplicados los
  nueve cambios del dictamen y las respuestas del usuario. **Un retiro (un cheque o una nota de débito) paga a uno o
  varios proveedores**: la pantalla «Pagar en efectivo» reparte el retiro en una sola operación (`POST
/retiros/:id/pagos`, 1–20 pagos, todo o nada), un pago y un recibo por proveedor, cada uno con cargos de varias
  contraseñas. Bancarización: efecto fiscal por cargo según el régimen de IVA del documento y el de ISR de la empresa
  (`datos_fiscales_de_empresa`); bloqueo con permiso y motivo solo con efecto; el efectivo suma en el aviso de los pagos
  bancarios. Tabla `retiros_de_efectivo` con `custodio_usuario_id` opcional; cheque no negociable por omisión y nunca al
  portador; concepto `faltante_de_efectivo` (Operación) y leyenda en el flujo de Bancos; lista con fecha de corte. M2:
  sin `pagos.contrasena_id`, rutas por proveedor (`POST /pagos`, `/pagos/ligar`, `/pagos/apertura`, `GET
/proveedores/:id/para-pagar`). Migraciones reales: Cuentas por pagar **`0009_cp4_pago_de_varias_contrasenas`**
  (CP4-V1, después de CP4-2 y antes de CP4-3) y **`0010_cp4_pagos_en_efectivo`** (CP4-E1); Bancos
  **`0033_cp4_efectivo_para_pagos`** (CP4-EB). Quedan para decidir: N-1 (usuario: empresa sin datos fiscales, aviso
  recomendado), N-2 y N-3 (contador: tabla de efectos por régimen y vigencia del art. 27 del Decreto 4-2012); no frenan
  CP4-V1, CP4-EB ni CP4-E1.
- **2026-11-14 — Pendientes de la adenda de efectivo resueltos.** N-1 (usuario): empresa sin datos fiscales del libro →
  **solo aviso** al pagar en efectivo sobre el umbral (no se supone régimen). N-2 (contador): la tabla de efectos de
  §5.2 es correcta; usar `daCreditoFiscal()` (solo IVA `general`) y `tieneIsrSobreUtilidades()` (solo ISR
  `utilidades`) de Libro de compras; cuenta el régimen **del período del documento** (el mes del pago solo para la
  suma contra el umbral); un saldo inicial de empresa general se supone con crédito tomado (texto «si tomó el crédito
  fiscal»), sin casilla nueva. Ojo: `bajaDelPeriodo` del libro supone `?? true` y no debe «unificarse» con N-1 (N-1
  solo alcanza saldos iniciales y cargos que no vienen del libro). N-3 (contador): la Corte de Constitucionalidad
  (exp. 2836-2012, sentencia de dic. 2012) declaró **sin lugar** la inconstitucionalidad del art. 27 del Decreto 4-2012
  y revocó su suspensión: la bancarización (art. 20 del Decreto 20-2006) sigue vigente, umbral Q30,000, mes calendario
  y pago fraccionado; certeza alta.
- **2026-11-14 — CP4-2 (servidor, saldos y reglas de pagos).** El saldo calculado suma lo pagado, la diferencia menor del
  cargo y lo reintegrado (`saldoDe`; SQL con las subconsultas `pagado_al_cargo` y `reintegrado_de_la_nota`, sin migración).
  Lo pagado y lo comprometido (cheque posfechado, `fecha > hoy`) se separan en el dominio (`dominio/pagos.ts`) con el «hoy»
  de la empresa: la fila trae los pagos vigentes con su fecha, así ninguna consulta necesita la fecha. `estadoDePago`
  (`pendiente`, `en_parte`, `comprometido`, `pagado`; nulo en notas y anulados) y `pagado`, `comprometido`, `reintegrado` y
  `puedeReintegrar` en el DTO de documentos; la ficha trae `pagos` y `reintegros`, y la auditoría de una baja los guarda.
  Reglas: `noTenerPagosVigentes` (primera de anular, eliminar, desautorizar y corregir o eliminar saldo inicial, antes que la
  de la contraseña; quitar la aplicación de una nota de un cargo pagado) → `DocumentoConPagos`; `noTenerReintegrosVigentes`
  → `NotaConReintegros`; anular una contraseña → `ContrasenaConPagos`; quitar un documento con pagos, vigentes o anulados →
  `DocumentoConPagosEnLaContrasena`. Los pagos de una contraseña se buscan por `aplicaciones_de_pagos.contrasena_id` (no por
  `pagos.contrasena_id`) y los tipos no suponen que toda forma tenga movimiento en Bancos ni que el efectivo pueda ser
  futuro (adenda de efectivo). La contraseña con pagos se sigue editando; su DTO trae `pagado`, `comprometido`, `pagos` y
  `estadoDePago`, la impresión suma la columna «Pagado» y los cheques posfechados con su marca. Rendimiento con 20,000
  documentos y 30,000 pagos (`cuentas-por-pagar-pagos-rendimiento`): lista con saldo ~290 ms, saldo del proveedor ~90 ms,
  ficha ~20 ms y contraseña de 100 documentos ~110 ms: no hace falta guardar el saldo. Los pagos y reintegros de las pruebas
  se siembran en la base (los casos de uso llegan en CP4-3 y CP4-7).
- **2026-11-14 — U8l-4 (servidor, Libro de compras: registrar notas con factura anterior).** `facturaAnterior` en la
  solicitud (excluyente con `documentoAfectadoId`; esquema http `factura-anterior.esquemas-http.ts`) y `otraCausaSinCredito`
  a mano en facturas, con detalle obligatorio en `observaciones`. `ResolutorDeFactura` delega en
  `ResolutorDeFacturaAnterior`: revisa fechas (sin fecha de inicio, nota recibida antes, factura igual o posterior, más de
  10 años, aviso desde 4), que la factura no esté en el libro, busca primero por FEL y luego por proveedor + serie +
  número (familia factura) y decide crear, reutilizar o corregir (solo con notas anuladas, auditado como `corregir` en
  `libro-de-compras.facturas-anteriores`); la presenta como `FacturaParaNota` con las notas de débito anteriores
  sumadas. `RegistrarDocumento` guarda la fila antes de la nota, rechaza registrar una factura que una nota ya cita
  (`FacturaYaEsDelSistemaAnterior`) y manda `facturaAnterior` al destino. Aviso de NDEB tardía con la fecha de la factura
  anterior y texto del cambio de régimen con «el IVA va al costo». Nuevo puerto `RepositorioDeFacturasAnteriores`;
  `DocumentoDeCompra`/`DocumentoDto` ganan `facturaAnterior` (también al leer para las bajas). La carrera de dos notas que
  crean la misma factura se resuelve con `insert … on conflict do nothing` y un error propio (sin tocar el mapa de
  mensajes del core). El IVA de la nota sale de `ivaDeLaFel` como hasta hoy. Sin migración. Siguen U8l-5 (bajas, ficha,
  sugerencias, Excel y fecha de inicio), U8l-6 y U8l-7.
- **2026-11-14 — U8l-5 (servidor, Libro de compras: bajas, ficha, sugerencias, Excel y fecha de inicio).** El tope de la baja de una
  nota de débito (`tope-de-la-baja.ts`) también cubre la factura anterior (bloqueada `for update`, con sus notas de débito
  anteriores sumadas); eliminar una nota borra la fila de su factura anterior si ya nadie la cita
  (`borrarSiNoTieneNotas`; anular la deja) y la auditoría lleva `facturaAnterior` en el DTO. La ficha de toda nota trae
  `documentoQueModifica` (`libro` con id, o `sistema_anterior`) y su `motivoDeLaFactura` sale también de la factura anterior. El
  Excel del libro suma al final «Documento que modifica» (`SERIE-NÚMERO del dd/mm/aaaa`; el libro impreso y el SAT-2237 no
  cambian). Ruta nueva `GET /libro-de-compras/proveedores/:id/facturas-anteriores` (`documentos.crear`) con `usadas` y
  `deLaBandeja` (DTE de factura pendientes o descartados, vigentes en la SAT, anteriores a la fecha de inicio, sin repetir
  las ya usadas). Libro escucha `empresas.fecha_de_inicio_por_cambiar` y revisa los dos sentidos
  (`facturas_anteriores_posteriores_a_la_fecha` y `notas_recibidas_antes_de_la_fecha`, con hasta cinco notas en `detalles`).
  `MENSAJES_POR_RESTRICCION` ganó las dos únicas de `facturas_anteriores` (único cambio en el core). Sin migración; `corregidaEn` de
  `FacturaAnteriorDto` queda fuera (no hay columna para guardarlo). Siguen U8l-6 y U8l-7.
- **2026-11-14 — CP4-EB (servidor, Bancos: conceptos y leyenda del efectivo para pagos).** Migración de Bancos `0033_cp4_efectivo_para_pagos` (solo datos, SQL a mano como la `0032`, repetible): conceptos de sistema `efectivo_para_pagos` (débito, sin flujo), `devolucion_de_efectivo_para_pagos` (crédito, sin flujo) y `faltante_de_efectivo` (débito, Operación, grupo «Faltante de efectivo»), en `CONCEPTOS_DE_SISTEMA`, en `ClaveDeConceptoDeSistema` y, en las empresas con catálogo, por `update`/`insert`. El flujo de efectivo trae `leyenda` (nula si no aplica): sale cuando el período tiene `efectivo_para_pagos` o `faltante_de_efectivo` (en el concepto o en el desglose); va en la pantalla, la impresión (mismo bloque) y como fila «Nota» al final del Excel. Lo sin flujo cae en «Otros movimientos sin actividad», como el fondo de caja chica, y el control sigue cuadrando. Se tocó el cliente de Bancos solo para mostrar la leyenda.

- **2026-11-14 — U8l-6 (cliente, Libro de compras: notas sobre facturas anteriores).** En «Factura que corrige» del formulario de una nota
  aparece, si la empresa tiene fecha de inicio, «Una factura del sistema anterior (antes del dd/mm/aaaa)» y abre
  `CamposDeFacturaAnterior` (tipo, serie, número, fecha con tope el día anterior a la fecha de inicio, total, IVA, FEL opcional,
  «¿Dio crédito fiscal?» y «¿Por qué?» con detalle obligatorio en «otra causa», notas de débito anteriores plegadas y las dos
  ayudas). Las sugerencias (`GET …/proveedores/:id/facturas-anteriores`: `usadas` y `deLaBandeja`) son botones que llenan todo con un
  clic; sin permiso o sin fecha de inicio la opción no se ofrece. Lógica pura en `edicion-de-factura-anterior.ts`,
  `pendientes-del-registro.ts` y `documento-que-modifica.ts`. El cuerpo manda `facturaAnterior` (nunca junto a `documentoAfectadoId`) y
  no se calcula ni registra mientras esté a medias; «No dio crédito por otra causa» a mano en facturas (en «Más datos», con las
  observaciones obligatorias; no va en notas ni recibos). Errores de U8l-4 y U8l-5 en su campo; «la factura ya es del sistema
  anterior» se explica con el camino completo y un enlace a la nota que la cita. Los avisos (4 años, NDEB tardía, retención) son los del
  servidor, en la vista previa y en la ficha. La ficha de toda nota muestra «Documento que modifica» (con enlace si es del libro; si es del
  sistema anterior, sus datos, el crédito y las notas de débito anteriores). El motivo «otra causa» ya tiene texto y nombre corto. Los
  errores de fecha de inicio en Empresas ya salían en el campo «Fecha de inicio» (el mensaje no lista las notas). Fuera de alcance, sigue
  pendiente: la marca «Antes de la fecha de inicio» de la bandeja y la conciliación, y el texto de la confirmación en lote.
- **2026-11-14 (rendimiento de la lista de Cuentas por pagar, no reproducido en `main` 40e08f5).** La prueba `cuentas-por-pagar-pagos-rendimiento` (20,000 documentos, 30,000 pagos) dio, en base propia y corrida sola, lista 252 ms, saldo 89 ms, ficha 22 ms y contraseña 111 ms (tope 1,500 ms); la suite completa del servidor pasó (450 archivos, 4,249 pruebas) mientras otro agente corría la suya. U8l-4 y CP4-EB no tocan la consulta (solo agregan pruebas). La lentitud vista antes se atribuye a carga de la máquina (varias suites y PostgreSQL compartidos); no se cambió consulta, índice ni migración (la `0010` queda libre).
- **2026-11-15 (causa de la lista de rendimiento que se colgaba en la suite completa).** No era un bloqueo (sin esperas en `pg_locks`) sino un plan patológico: con `auto_explain` se vio que la lista tardaba 9 s o más porque `contrasenas` y `contrasena_documentos` (20,000 filas sembradas) no tenían estadísticas, y el plan, creyendo que tenían una fila, repetía por cada documento un recorrido de `contrasena_documentos`. La prueba solo hacía `analyze` de `documentos`, `aplicaciones_de_pagos` y `pagos`; si el autoanálisis de PostgreSQL llegaba antes, pasaba, y si no, pasaba de 30 s (por eso dependía de la base y de la carga). Arreglo: la prueba analiza también `contrasenas` y `contrasena_documentos`. No es un error de la app ni cambia consulta, índice ni migración.
- **2026-11-14 — CP4-V1 (servidor, un pago cubre varias contraseñas del proveedor, M2).** Migración
  `0009_cp4_pago_de_varias_contrasenas` (escrita a mano en el orden correcto): quita `pagos.contrasena_id`, `pagos_llave_unica`,
  `pagos_contrasena_fk` y `pagos_contrasena_idx`; agrega `pagos_id_proveedor_unico (id, empresa_id, proveedor_id)`,
  `pagos_proveedor_fk` a `terceros.proveedores` y el índice `pagos_proveedor_fecha_idx (proveedor_id, fecha)`; la llave
  `aplicaciones_de_pagos_pago_fk` pasa a `(pago_id, empresa_id, proveedor_id)`. La contraseña de cada línea sigue garantizada por
  `aplicaciones_de_pagos_en_la_contrasena_fk`. CP4-2 ya buscaba por la contraseña de la línea: sin cambios de código fuera de las
  tablas. Pruebas de tablas: líneas de dos contraseñas del mismo proveedor en un pago (pasa), de otro proveedor (falla), cargo
  fuera de su contraseña (falla), proveedor inexistente (falla).
- **2026-11-14 — CP4-E1 (servidor, datos de los pagos en efectivo).** Migración `0010_cp4_pagos_en_efectivo` de Cuentas por
  pagar: tabla `retiros_de_efectivo` (checks, únicos, llaves a `bancos.movimientos` y, con `set null`, a `core.usuarios`,
  RLS por empresa) y, en `pagos`, la forma `efectivo` con `retiro_id` (llave compuesta al retiro), `recibido_por`,
  `motivo_sin_bancarizar` y los checks de §3.2; `FormaDePago` suma `efectivo`. Desviación: `retiros_anulacion_completa` y
  `retiros_liquidacion_completa` exigen los tres campos todos nulos o todos llenos (la fórmula del diseño dejaba pasar un
  campo suelto en un retiro abierto). Pruebas de tablas para cada check, único, llave y RLS. Sin casos de uso.
- **2026-11-14 — U8l-7 (cliente, Cuentas por pagar: notas sobre facturas anteriores).** La ficha de una nota del libro con
  `facturaDelSistemaAnterior` muestra «Factura del sistema anterior» (`FacturaDelSistemaAnterior`): con enlace «Ver el saldo
  inicial» si corrige uno, o la serie, número y fecha citados y la ayuda («cárguela en Saldos iniciales y aplique la nota en Notas
  de crédito» / «cargo sin factura») si no lo tiene. Las notas del saldo inicial ya salen en «Notas que lo corrigen». En Saldos
  iniciales, `notasPosteriores` marca la tarjeta con el aviso («Hay N notas de crédito posteriores… con Q… de saldo a favor:
  aplíquelas en Notas de crédito», y las de débito como cargo sin factura), el guardado lo repite como aviso emergente y el cuadre
  muestra `saldosConNotasPosteriores`. El texto de la ventana cambió al acordado. Lógica pura en
  `notas-del-sistema-anterior.ts` con pruebas. Desviaciones: la ficha de la nota enlazada no nombra el número del saldo inicial
  (el servidor solo manda el id); los avisos de retención del saldo libre y de retenciones por practicar vienen en los avisos del
  servidor al recibir la nota y los muestra Libro de compras (U8l-6), sin pantalla propia aquí. Lo pendiente de U8l-6 en Libro (marca
  de la bandeja, filtro, conciliación y texto de la confirmación en lote) ya estaba en `main`.
- **2026-11-15 — CP5 (reportes) aprobado por el usuario** (diseño `docs/modulos/diseno-cp5-reportes.md`, dictamen
  `docs/modulos/dictamen-cp5-2026-11-15.md`, «correcto con ajustes»). Acepta CP5-a a CP5-i como se recomiendan
  (anulaciones con **fecha contable**, B) con todas las correcciones del contador. Además: (1) cuando exista
  Contabilidad, la factura se contabiliza **al registrarla**, no al autorizarla (corrige «autorizar = provisionar» de
  `cuentas-por-pagar.md`; autorizar queda como control de pago); (2) el reporte de saldos **agrupa por NIT**, con las
  fichas como subrenglones y aviso de NIT repetido; (3) el estado de cuenta para el proveedor muestra la retención como
  **abono** con su número de constancia.
- **2026-11-15 — CP4-3 (servidor, pagar con cheque y con nota de débito).** `RegistrarPago` (`POST /cuentas-por-pagar/pagos`,
  `pagos.emitir`; con `diferencias` pide además `ajustes.crear`): un pago es del proveedor y cubre hasta 100 cargos
  autorizados de una o varias contraseñas vigentes suyas (la contraseña de cada línea la pone el servidor). Orden: carga
  inicial, revisión sin bloquear (fecha, beneficiario, saldos), orden a Bancos por el mediador (`emitir_cheque_de_origen` o
  `registrar_nota_de_origen`, con el pago como origen y el reparto Operación/Inversión por activo fijo), bloqueo de
  contraseñas y cargos en orden de id con nueva revisión, retención en el primer pago vigente (nunca en un saldo inicial),
  correlativo `cuentas-por-pagar.pagos`, líneas y diferencias de centavos (ajuste del cargo con `pago_id`, auditoría
  `ajustar`, evento `ajuste_registrado` con efecto `ingreso`). Fecha mínima = emisión del DTE (y fecha de inicio con un saldo
  inicial); aviso, sin bloquear, si es anterior a la recepción o a la contraseña. Beneficiario = razón social del NIT (o
  nombres y apellidos; sin ella, el `nombre_emisor` del DTE más reciente; sin nada, `proveedor_sin_nombre_del_nit`). Cheque
  no negociable por omisión; posfechado = comprometido con el aviso de fondos de Bancos. Bancarización: la suma del mes
  cuenta cheques, notas de débito, notas ligadas y efectivo vigentes; el aviso solo sale si algún cargo tiene efecto fiscal
  (IVA: régimen general con IVA acreditable; ISR: régimen de utilidades en el período del documento o, en un saldo inicial,
  en la fecha de inicio), sin datos fiscales solo pide completarlos, y el cheque que hace llegar el mes al umbral avisa que
  el efectivo del mes deja de respaldar el costo o el crédito fiscal. Consultas: `GET /proveedores/:proveedorId/para-pagar`,
  `GET /pagos/proveedores-por-pagar`, `GET /pagos/medios`. Permisos nuevos `pagos.ver` y `pagos.emitir`; variable
  `cuentas-por-pagar.pagos.tope_diferencia` (Q1.00); evento `pago_registrado`. Sin migración. Desviaciones: Libro de compras
  no se puede importar (solo sus tablas), así que `daCreditoFiscal()` y `tieneIsrSobreUtilidades()` se replican en
  `DatosFiscalesDeLaEmpresaDrizzle` leyendo `datos_fiscales_de_empresa` y la copia del régimen del documento; el `PagoDto`
  de la respuesta es el mínimo (sin `puedeAnular`, conciliado ni `tieneMovimientos`: llegan en CP4-4, CP4-6 y CP4-8); la
  prueba del aviso del efectivo siembra el pago en efectivo en la base (el caso de uso llega en CP4-E3).
- **2026-11-15 — U8l-8 (QA de punta a punta de las notas sobre facturas anteriores y los DTE anteriores a la fecha de inicio).** Informe en `docs/modulos/informe-qa-u8l-2026-11-15.md`: todos los flujos del diseño (bandeja, conciliación, notas de crédito y de débito, avisos, rechazos, «otra causa», sugerencias, «Documento que modifica», eliminar, cambio de la fecha de inicio, roles) funcionan y el libro y el SAT-2237 cuadran a mano. Corregido: aviso de neto negativo en las casillas con crédito del SAT-2237 (adenda del dictamen) y concordancia de los mensajes al cambiar la fecha de inicio. Pendientes menores en el informe (vista previa de la confirmación en lote, textos de montos negativos, claves de motivo en el Excel y el PDF del libro).
- **2026-11-15 — CP5 (reportes) listo para programar.** `docs/modulos/diseno-cp5-reportes.md` pasa a «aprobado, listo
  para programar» con todos los cambios del dictamen aplicados: fecha de efecto = emisión (la fecha de inicio para los
  documentos del libro emitidos antes) y aviso de registros tardíos; posfechado cobrado antes de su fecha cuenta desde el
  fin del mes de su conciliación autorizada; R1 por NIT con % sobre cargos y conciliación con R11; R3 interno y para el
  proveedor (retención como abono con su constancia); R4 «Posible prescripción desde» (último movimiento + 5 años); R6
  «Registró el documento»; R8 sección 5 (anulados y desautorizados del mes); R9 por mes y por cargo, IVA completo, costo
  no deducible y 48 meses; R12 en Libro de compras con plazo de la constancia y enlace a las retenciones por practicar.
  Migraciones verificadas en `main`: Cuentas por pagar **`0011_cp5_fecha_de_anulacion`** (paso **CP5-1**, columna
  `fecha_de_anulacion` en `pagos`, `reintegros` y `retiros_de_efectivo`, **antes de CP4-4**), `0012_cp5_indices_de_corte`
  (CP5-2) y Libro de compras `0036_cp5_constancias_pendientes` (CP5-6). La llenan CP4-4, CP4-5, CP4-7, CP4-E2 y CP4-E3
  (escrito en `diseno-cp4-pagos.md` §5.9 y la adenda de efectivo §4.4 y §4.6). Orden: CP4-3 → CP5-1 → CP4-4 → … Anotado
  en `cuentas-por-pagar.md`, `diseno-datos-cuentas-por-pagar.md`, `libro-de-compras.md` y `HOJA-DE-RUTA.md`: con
  Contabilidad la factura se provisiona **al registrarla** (autorizar = «aprobado para pago»). Quedan para el contador,
  sin frenar CP5-1 a CP5-4: días hábiles o calendario en el plazo de la constancia de ISR y el monto del costo no
  deducible de R9 (§14 del diseño).
- **2026-11-15 — Aclaraciones de CP5.** Usuario: «contabilizar al registrar» = **al entrar al Libro de compras** (como
  U12), aunque en Cuentas por pagar siga en la bandeja. Contador (§14 del diseño de CP5): el plazo de la constancia de
  ISR son **5 días hábiles** (Código Tributario **art. 8 num. 4**, no art. 6; se corre al siguiente hábil y cuenta los
  días que la SAT declare inhábiles); en R9 el costo no deducible es **`total − (iva − iva_no_acreditable)`** con la
  marca solo en cargos con parte pagada en efectivo, más una columna informativa «pagado en efectivo»; el criterio por
  cargo usa el total con IVA antes de retenciones.
- **2026-11-15 — U8l-9 (observaciones menores de la QA de U8l-8).** Corregidos los puntos 3 a 7 del informe: la vista previa de la bandeja anticipa «la factura ya es del sistema anterior» (mismo chequeo que registrar), el mensaje de montos negativos dice «negativo», el Excel y el PDF del libro usan los nombres legibles de los motivos, el selector «Factura que corrige» pide primero el proveedor, eliminar una nota se titula «Eliminar nota», la vista previa del formulario avisa cuando el cálculo fue rechazado, la ficha no pide conceptos sin permiso y la tabla de rubros del SAT-2237 cabe en escritorio. Sin cambio: la regla de fechas futuras del libro (es general del libro, no de este paso).
- **2026-11-15 — CP5-1 (servidor, fecha contable de las anulaciones).** Migración `0011_cp5_fecha_de_anulacion` de Cuentas
  por pagar (generada con `bd:generar`; el relleno se agregó a mano antes de los checks): columna `fecha_de_anulacion` en
  `pagos`, `reintegros` y `retiros_de_efectivo`, los checks `<tabla>_fecha_de_anulacion_de_su_estado` (anulado si y solo si
  hay fecha) y `<tabla>_fecha_de_anulacion_valida` (no anterior a la fecha del registro) e índice `pagos_anulados_corte_idx`.
  El relleno de lo ya anulado: sin inverso en Bancos, la fecha del registro; con inverso, la fecha del inverso; sin
  movimiento (nota ligada, apertura, efectivo), el día de la anulación en Guatemala, nunca antes de la fecha del registro.
  Los checks comunes de `pagos` y `reintegros` viven en `anulacion.restricciones.ts` (`restriccionesDeFechaDeAnulacion`,
  que también usa el retiro). Sin casos de uso ni entidades nuevas (no existe aún el repositorio de anulación): los llenan
  CP4-4, CP4-5, CP4-7, CP4-E2 y CP4-E3. Pruebas: checks de las tres tablas y relleno con las sentencias reales del SQL
  (`fecha-de-anulacion-migracion.prueba.ts`, repetible).
- **2026-11-15 — CP5-2 (servidor, saldos al corte: R1 y R2).** `ConsultaDeSaldosAlCorte` (una sola consulta en SQL con
  expresiones de tabla, no la de la lista de documentos) y las reglas del dominio (`saldo-al-corte.ts`, `fechas-de-corte.ts`,
  `saldos-por-nit.ts`, `prescripcion-de-saldos.ts`): fecha de efecto = emisión (la fecha de inicio para los del libro emitidos
  antes), anulaciones por `fecha_de_anulacion` (pagos y reintegros) o por el día de `anulado_en` en Guatemala (documentos y
  ajustes), posfechado como comprometido y cheque cobrado antes de su fecha por la conciliación **autorizada** (rebaja desde el
  fin de ese mes; con la conciliación elaborada o en proceso, desde su fecha). R1 `GET /cuentas-por-pagar/reportes/saldos-por-proveedor`
  (por NIT, acreedores y deudores, tramos, porcentajes sobre cargos, avisos y leyendas) y R2 `…/documentos` (cargos al corte con
  los filtros de las vistas, totales de todo lo filtrado), cada uno con su Excel; permisos `reportes-de-saldos.ver/.exportar`;
  errores `corte_anterior_al_inicio` y `proveedor_del_reporte_no_existe`. Migración **`0012_cp5_indices_de_corte`** con solo
  los índices que el `EXPLAIN` confirmó (con dos empresas de 20,000 documentos cada una): `aplicaciones_de_notas_corte_idx` y
  `ajustes_corte_idx`; los de `aplicaciones_de_pagos` y `aplicaciones_de_reintegros` no se crean (el plan prefiere recorrer
  esas tablas enteras, que son el 50 % de cada empresa). Rendimiento medido: R1 ~150 ms, R2 página de 100 ~150 ms, Excel de
  20,000 filas ~2 s (tope 1.5 s y 8 s). Desviaciones: R2 lista solo cargos (las notas son de R4), sin vencimiento no existe en
  un cargo (la base exige vencimiento a todo cargo; la columna queda en cero); un saldo inicial no se puede anular (la base
  lo exige registrado o autorizado), así que la prueba de documento anulado usa uno del libro.
- **2026-11-15 — CP4-4 (servidor, anular un pago, reaplicarlo y saldar su diferencia).** `AnularPago`
  (`POST /cuentas-por-pagar/pagos/:id/anular`, `pagos.anular`, motivo y `fecha` opcional del inverso): bloquea el pago, corre
  `REGLAS_PARA_ANULAR_PAGO` (`noEstarCobrado`: el movimiento conciliado, leído de Bancos, se rechaza con `pago_cobrado`),
  ordena `bancos.anular_movimiento_de_origen` (cheque o nota; Bancos decide `sin_inverso` o `con_inverso`), deja el pago
  `anulado` con `fecha_de_anulacion` (sin inverso, la del pago; con inverso, la fecha del inverso **leída** de
  `bancos.movimientos` por `inversoId`; sin movimiento, `greatest(hoy, fecha del pago)`), pone sus líneas sin vigencia
  (la retención queda libre para el siguiente pago), anula sus ajustes de diferencia (auditoría `anular` de cada uno),
  audita `anular` con el `PagoDto` como estaba y publica `pago_anulado` (`anulacionEnBancos`, `fechaOriginal`, `efecto`).
  `AtenderMovimientoPorCambiar` escucha `bancos.movimiento_por_cambiar`: `anular` (también el lote de cheques caducos)
  anula el pago con la forma y la fecha del aviso sin volver a ordenar a Bancos; eliminar, blanquear, corregir y
  reclasificar lo que emitió un pago vigente se rechazan (`movimiento_de_cuentas_por_pagar`), todo cambio de una nota
  ligada también (`movimiento_ligado_a_pagos`) y eliminar lo que solo tiene pagos anulados
  (`movimiento_con_pagos_anulados`); es idempotente. `ReaplicarPago` (`POST …/:id/reaplicar`, `pagos.reaplicar`, motivo y
  cargos nuevos): bloquea pago, contraseñas y cargos de antes y de después en orden de id, revisa los cargos con el saldo
  sin contar este pago (cualquier contraseña vigente del proveedor), exige la misma suma, anula las diferencias, recalcula
  la retención sin contar la del propio pago, vuelve a fijar el desglose en Bancos si cambió lo de activo fijo, audita
  `corregir` y publica `pago_reaplicado`. `SaldarDiferenciaDelPago` (`POST …/:id/diferencias`, `ajustes.crear`): el
  residuo de un pago vigente, hasta el tope y el saldo, con fecha del pago a hoy. Los tres devuelven el `PagoDto`, que ahora
  admite `estado` anulado, `anulacion` y `movimiento` nulo; se arma con `LectorDelPago` desde el pago guardado. El
  registrar pago comparte `RegistradorDeDiferencias`. Sin migración. Desviaciones: la respuesta de reaplicar lleva `avisos`
  vacíos; la forma `efectivo` y el desglose de la nota ligada llegan con CP4-E3 y CP4-5 (el código ya trata a esas formas
  sin orden a Bancos); el motivo que Bancos recibe lleva el prefijo «Anulado desde Cuentas por pagar: ».
- **2026-11-15 — CP5-3 (servidor, estado de cuenta, saldos a favor y contraseñas: R3, R4 y R5).** Mismo `ConsultaDeSaldosAlCorte`
  (R4 y R5 reutilizan su CTE `saldosAlCorte`; el saldo anterior y el final de R3 salen de `saldosPorProveedor` del mismo corte, así
  que la invariante 2 se cumple por la misma fórmula). R3 `GET /cuentas-por-pagar/reportes/estado-de-cuenta`: los hechos del rango
  salen de una consulta propia (`movimientos-del-proveedor.sql.ts`, un `union all` por hecho con las mismas fechas de efecto y de
  anulación que R1): documentos y notas, pagos (con el cheque cobrado antes de su fecha), reintegros, bajas y diferencias menores,
  y la reversa en su fecha de un pago, reintegro, ajuste o documento anulado dentro del rango cuyo hecho original quedó antes; lo
  nacido y anulado dentro del rango no suma y solo sale con `mostrarAnulados`. Presentación interna (neto, con total, retenciones y
  «anteriores a la fecha de inicio») y `para_el_proveedor` (cargo por el total y cada retención de Libro de compras como abono con
  su constancia o «constancia pendiente»; lo que Libro no detalla va en un abono sin impuesto; sin comprometido, avisos ni
  leyendas internas). Sin rango: del primer día del mes de `hasta` a hoy; errores `rango_de_reporte_invalido`,
  `rango_de_reporte_muy_largo` (24 meses) y `estado_de_cuenta_con_demasiadas_lineas` (pantalla 2,000; Excel sin tope). R4
  `…/saldos-a-favor` (último movimiento = emisión, aplicaciones, ajustes y reintegros vigentes al corte; años cumplidos, tramo,
  «Posible prescripción desde» a 5 años, aparte lo posiblemente prescrito y las leyendas del dictamen 7). R5
  `…/contrasenas-por-pagar` (de hoy, por omisión pago prometido hasta ayer; saldo, autorizado, sin autorizar, comprometido, días
  de atraso). Los tres con Excel y los permisos `reportes-de-saldos.ver/.exportar` (sin permisos nuevos ni migración). Rendimiento
  medido con dos empresas de 20,000 documentos y un proveedor de 1,850 documentos: R3 ~90 ms, R3 para el proveedor ~40 ms, Excel
  ~240 ms, R4 ~150 ms, R5 ~120 ms. Desviaciones: el estado de cuenta rechaza un `desde` cuyo día anterior sea anterior al día
  antes de la fecha de inicio (`corte_anterior_al_inicio`, el saldo anterior no existe antes); la línea del pago lleva forma y
  referencia (cheque o recibo) pero no la cuenta bancaria; los saldos iniciales nunca aparecen como línea en un rango posterior a
  su emisión (entran en el saldo anterior). `nombres-de-tipos.ts` pasó de `http/` a `dominio/` porque el concepto de las líneas lo
  usa.
- **2026-11-15 — CP4-5 (servidor, pagar con una nota de débito ya registrada).** `LigarNotaDeDebito`
  (`POST /cuentas-por-pagar/pagos/ligar`, permiso nuevo `pagos.ligar-notas-de-debito`, y `ajustes.crear` si trae diferencias):
  paga cargos de una o varias contraseñas del proveedor con una nota de Bancos marcada, sin crear nada allá. Bloquea la nota
  primero (`NotasParaLigar`, lectura de `bancos.movimientos` con `for update`: de débito, suelta, vigente y marcada; si no,
  `movimiento_no_ligable`), revisa los cargos como cualquier pago, exige que el monto quepa en lo que le queda a la nota
  (`pago_mayor_que_la_nota`; disponible = monto menos los pagos vigentes que la ligan) y que la fecha no sea futura ni
  anterior a la nota ni a las mínimas del pago, guarda el pago con la nota como su movimiento y la referencia como recibo del
  proveedor, y con la nota bloqueada manda `bancos.fijar_desglose_de_conceptos` (sin origen) con el reparto absoluto: lo ligado a
  cargos de activo fijo en todos sus pagos vigentes a Inversión y el resto a Operación; la nota sigue marcada aunque toda quede
  en Inversión. El mismo reparto se vuelve a fijar al reaplicar (si cambió lo de activo fijo) y al anular un pago ligado
  (`DesgloseDelPago`); anular no toca el movimiento en Bancos y deja `fecha_de_anulacion` = hoy (no antes del pago). Orden de
  bloqueo: la nota, antes de las contraseñas y los cargos, también al anular y reaplicar. Avisos: retención no descontada («el
  banco debitó la nota sin descontar la retención…», con lo que le queda a la nota) y nota de un año anterior al de la
  aplicación; el evento `pago_registrado` lleva el efecto `transitoria_por_aplicar`. `GET /pagos/notas-para-ligar` (`pagos.ver`;
  `cuentaBancariaId`, `desde`, `hasta`, `soloConDisponible`, `limite`) lista las notas marcadas con `monto`, `aplicado` y
  `disponible`. Cambios compartidos: `RegistrarPago` usa `comunes-del-registro.ts`; `fijarDesglose` admite origen nulo. Sin
  migración (`pagos.referencia` y las formas ya existían). Desviaciones: el `PagoDto` no trae `referencia` (como en CP4-3, solo el
  mínimo); la lista de notas no pagina (hasta 200, las más nuevas); la nota ligada usa como beneficiario el de la nota y, si no
  tiene, el proveedor, sin exigir la razón social del NIT.
- **2026-11-15 — CP5-6 (servidor, Libro de compras: constancias de retención pendientes, R12).** Migración
  `0036_cp5_constancias_pendientes` (índice parcial `retenciones_sin_constancia_idx (empresa_id, fecha) where constancia_numero is
null and monto > 0`, generada con `bd:generar`). `ConsultarConstanciasPendientes` (filtros `hasta` = último mes, por omisión el
  en curso, `grupo?` y `proveedorId?`) junta las retenciones practicadas sin constancia de todos los meses: por fila, mes, grupo,
  `plazoDelGrupo` (entero, con el calendario de feriados), días para el plazo y si está vencido, si el mes y grupo está enterado,
  y `plazoDeLaConstancia` (ISR: 5.º día hábil del mes siguiente, Código Tributario art. 8 num. 4, con el mismo calendario; IVA:
  `null` con la nota «Sin plazo propio confirmado»), más totales por mes y grupo y total. Las de documentos anulados con
  resolución pendiente van en `anuladas`, sin sumar. Rutas `GET /libro-de-compras/retenciones/constancias-pendientes` y
  `…/exportar` (`retenciones.ver` y `.exportar`; sin permisos nuevos). Dominio nuevo: `plazo-de-la-constancia.ts`. Desviación:
  los días para el plazo son de calendario (negativos si ya pasó), no hábiles.
- **2026-11-15 — CP5-7 (cliente, reportes de saldos: R1 y R2).** Páginas `SaldosPorProveedor` y `DocumentosAUnaFecha`
  (`/cuentas-por-pagar/reportes/saldos-por-proveedor` y `…/documentos`, sección **Reportes** del menú, permiso
  `cuentas-por-pagar.reportes-de-saldos.ver`; Excel solo con `.exportar`, mediante `AccionesDeIntercambio`). Componentes comunes en
  `componentes/reportes/` (`EncabezadoDeImpresion`, `FiltroDeCorte`, `TotalesDelReporte`, `LeyendasDelReporte`,
  `AccionesDelReporte`). R1: acreedores y deudores en tarjetas (celular) o tabla (desde `lg` y en papel), NIT con fichas como
  subrenglones (cada ficha lleva a R2), porcentajes por tramo sobre cargos y avisos del servidor. R2: seis vistas que preajustan
  filtros editables (`aplicarVista`), «Más filtros», paginación de 50 e impresión que pide hasta 2,000 filas (con más avisa «Son N
  filas: acote el filtro o use Excel»). El corte se valida en el cliente contra la fecha de inicio que devuelve el servidor
  (solo para avisar antes; la regla sigue siendo del servidor). Lógica pura con pruebas en `composables/reportes/`.
- **2026-11-15 — CP4-6 (servidor, aplicar a la cuenta de apertura).** `AplicarACuentaDeApertura`
  (`POST /cuentas-por-pagar/pagos/apertura`, permiso nuevo `pagos.aplicar-a-apertura`): da por pagados saldos iniciales sin
  dinero, forma `cuenta_de_apertura`, con motivo obligatorio (1 a 300), referencia opcional y sin movimiento en Bancos. Todos los
  cargos deben ser saldos iniciales (`solo_saldos_iniciales`), autorizados y en una contraseña vigente. Con la carga abierta la
  fecha es siempre la de inicio (aunque se mande otra) y el saldo debe tener movimientos (notas aplicadas o que lo corrigen,
  ajustes o pagos vigentes); uno sin ellos, aunque esté autorizado, se rechaza con `corrija_el_saldo_inicial` (se quita de la
  contraseña, se desautoriza y se corrige en Saldos iniciales). Con la carga cerrada es una corrección de error: fecha hoy por
  omisión, ni futura ni anterior a la fecha de inicio (`fecha_de_pago_invalida`). Audita `ajustar` (recurso
  `cuentas-por-pagar.pagos`, las fichas de los cargos antes del pago y el motivo), publica `pago_registrado` con efecto
  `apertura` o `correccion_de_error`, no descuenta retenciones ni cuenta para la bancarización, y trae como primeros avisos los
  textos fijos del contador. El `PagoDto` gana `motivo` y `conCargaCerrada`. Anularlo ya dejaba `fecha_de_anulacion` =
  `greatest(hoy, fecha)` (CP4-4/CP5-1): queda probado. Sin migración. Desviaciones: la solicitud no admite `diferencias`
  (§5.3 no las menciona); en esta forma no se avisa la fecha anterior a la contraseña (la fecha de inicio siempre lo sería).
- **2026-11-15 — CP4-E2 (servidor, retiros de efectivo para pagos).** Sin migración (las tablas son de CP4-E1 y los conceptos
  de CP4-EB). `RegistrarRetiroDeEfectivo` (`POST /cuentas-por-pagar/retiros`, `retiros.crear`) ordena a Bancos el cheque (a
  nombre del custodio o de quien se escriba, nunca vacío ni «al portador» comparado sin mayúsculas, tildes ni signos; «no
  negociable» por omisión) o la nota de débito (boleta como referencia) con el retiro como origen y el concepto `efectivo_para_pagos`;
  fecha no futura, custodio texto o usuario activo de la empresa (`custodio_invalido` si no), número del correlativo
  `cuentas-por-pagar.retiros`, evento `retiro_registrado`. `AnularRetiro` (`retiros.anular`): bloquea los movimientos de Bancos
  y el retiro (en ese orden, también al llegar el aviso), rechaza con pagos vigentes, liquidado, ya anulado o cheque conciliado,
  ordena anular en Bancos y guarda `fecha_de_anulacion` (sin inverso la del retiro; con inverso la del inverso leída de Bancos),
  audita `anular` y publica `retiro_anulado`. `LiquidarRetiro` y `ReabrirRetiro` (`retiros.liquidar`, adelantados de CP4-E4 por
  pedido): el sobrante se devuelve en una nota de crédito (concepto `devolucion_de_efectivo_para_pagos`) o se declara faltante
  con motivo (auditoría `ajustar`); el cheque se redistribuye en Bancos (`DesgloseDelRetiro`: pagos a Operación o Inversión,
  `faltante_de_efectivo`, resto `efectivo_para_pagos`); aviso si el custodio liquida su retiro; reabrir anula el depósito y audita
  `reabrir`. `ListarRetiros` (estado, `corte`, `desde`, `hasta`, `soloConDisponible`, página; con corte, los retiros por
  liquidar a esa fecha con su disponible al corte y el total) y `ObtenerRetiro`; aviso de fin de mes en la ficha, la lista y al
  registrar otro. `AtenderMovimientoDeRetiroPorCambiar` (segundo escucha de `bancos.movimiento_por_cambiar`): anular el cheque o
  la nota anula el retiro (o se rechaza con pagos o liquidado), anular el depósito reabre el retiro, todo otro cambio se rechaza;
  idempotente. Permisos `retiros.ver/crear/liquidar/anular`. Desviaciones: el aviso de bancarización al registrar el retiro
  (§4.1 punto 4) queda para CP4-E3, que trae la lectura del régimen fiscal; sin pagos en efectivo todavía, las pruebas siembran
  los pagos con SQL; `fecha` del evento `retiro_reabierto` = fecha del inverso del depósito, la de la liquidación si «nunca
  existió», o la de hoy sin depósito.
- **2026-11-16 — CP4-B2b (servidor, Bancos: aviso desde la conciliación).** Sin migración. Nuevo
  `POST /bancos/conciliaciones/:conciliacionId/notas/:movimientoId/desmarcar` (`conciliar` y `bancos.notas.editar`): el caso de
  uso `DesmarcarNotaEnConciliacion` bloquea primero la conciliación (en proceso), comprueba que la nota sea candidata del mes y
  delega en `DesmarcarNota` (aviso `bancos.movimiento_por_cambiar` con `desmarcar`, concepto elegido, auditoría `corregir`
  con motivo), todo en la misma transacción: nota ligada, rechazo; sin ligar, pasa. Lo demás de la conciliación (marcar,
  terminar, subir, quitar, eliminar, autorizar, devolver) solo toca marcas de conciliado y no cambia movimientos, así que no
  avisa (P-CP4-5). Los manejadores de Cuentas por pagar (CP4-4, CP4-E2) ya cubren `desmarcar` y no se tocaron. Desviación:
  `candidatos` de la conciliación no trae `marcadaParaCuentasPorPagar`; el cliente (CP4-B3) puede cruzarla con la lista de notas.
- **2026-11-16 — Siguiente módulo: Bancos, segunda parte** (usuario). Se diseña en paralelo mientras se termina Cuentas
  por pagar (`docs/modulos/diseno-bancos-segunda-parte.md`, arquitecto; luego contador): saldos iniciales con cheques en
  circulación y depósitos en tránsito, cuadre con la primera conciliación, cheque de apertura que se anula (revive el
  pasivo), y los pasos de pagos en Bancos (CP4-B2b, CP4-B3). Coordinado con la otra sesión, que lleva Bancos H2.
- **2026-11-15 — CP5-10 (cliente, Libro de compras: R12, constancias pendientes).** Página `ConstanciasPendientes`
  (`/libro-de-compras/retenciones/constancias-pendientes`, cuarta pestaña de Retenciones y opción de **Reportes** del menú;
  `retenciones.ver`, Excel con `retenciones.exportar` y papel con `.ver`). Filtros: hasta el mes (por omisión el en curso),
  grupo y proveedor. Resumen (retenido sin constancia, cantidad, constancias vencidas, enteros vencidos sin pagar, anuladas),
  bloques por mes y grupo con su plazo de entero («Vencido hace N días»), si está enterado y el total del servidor, y por fila el
  «Plazo de la constancia» (ISR con fecha y estado; IVA «Sin plazo propio confirmado»). Las anuladas van en sección aparte que no
  suma. Enlace a la vista «Retenciones por practicar» de R2 (`?vista=retenciones_por_practicar`) solo con Cuentas por pagar activo
  y `reportes-de-saldos.ver`; Cuentas por pagar enlaza a R12 en su menú de Reportes. Se copiaron a `core/componentes/reportes/`
  `EncabezadoDeImpresion` y `TotalesDelReporte` (genérico); las de `cuentas-por-pagar/componentes/reportes/` quedan
  iguales y pueden migrarse a las de core después. Lógica pura con pruebas en `datos-de-constancias-pendientes.ts`.
- **2026-11-16 — Bancos, segunda parte aprobado por el usuario** (diseño `docs/modulos/diseno-bancos-segunda-parte.md`,
  dictamen `docs/modulos/dictamen-bancos-segunda-parte-2026-11-16.md`, «correcto con ajustes»). Acepta P-1 a P-15 como
  se recomiendan y todos los cambios del contador (partida `error_del_banco`, solo cheques entregados, aviso por
  antigüedad con la variable y el art. 508, aviso de depósito en tránsito de más de 30 días, Bancos y Sobregiros
  separados, cierre de la carga con diferencias = confirmación con motivo, aviso si la fecha de inicio no es día 1,
  opción C para el cheque de apertura anulado con beneficiarios no proveedores, sin aprobación para notas de cargos del
  banco). El **posfechado de una chequera no registrada** se carga desde Saldos iniciales en la chequera de apertura con
  su fecha real, solo con la carga abierta. La **evidencia de la apertura** (último estado de cuenta y conciliación del
  sistema anterior) es **opcional, con aviso** al cerrar la carga si falta.
- **2026-11-16 — Detalles de Bancos, segunda parte (§17 del diseño).** N-1: por ahora **no** se guarda ni muestra el
  sobregiro autorizado; el reporte aclara que el disponible no lo incluye. N-3: los 30 días del aviso de depósito en
  tránsito viejo quedan **fijos**. N-4 se decide en el diseño corto de EM-2. **Pendiente N-2** (va al diseño corto
  CP-AP, con el contador): cómo ligar el posfechado de apertura a la factura que paga en Cuentas por pagar; mientras
  tanto, «aplicar a la cuenta de apertura» con advertencia.
- **2026-11-16 — CP5-4 (servidor, reportes de pagos y control: R6, R7 y R8).** Rutas `GET /cuentas-por-pagar/reportes/pagos`
  (R6), `…/cheques-posfechados` (R7) y `…/ajustes-del-mes` (R8), cada una con su `…/exportar`; permisos nuevos
  `reportes-de-pagos.ver/.exportar` (R6, R7) y `reportes-de-control.ver/.exportar` (R8), sin migración ni índices nuevos. R6: una fila
  por línea de pago (rango por omisión, el mes en curso; máximo 24 meses; filtros proveedor, forma, cuenta bancaria, estado,
  posfechados y `mismaPersona`; paginado, y Excel con todo lo filtrado) con «registró el documento» (`documentos.creado_por`),
  «completó el documento» (`registrado_por`, solo si es otro), «autorizó» y «registró el pago» (`pagos.creado_por`); la marca
  «misma persona» es que quien registró el pago también creó, completó o autorizó el documento; totales por forma y estado,
  vigentes y anulados separados. R7: pagos de cheque vigentes al corte, entregados hasta el corte y con fecha posterior, con la
  misma fecha de efecto de R1 (`least(fecha, fin del mes de la conciliación autorizada)`): el cobrado antes de su fecha por una
  conciliación autorizada que termina hasta el corte no sale; el del mes del corte sale con «cobrado en mm/aaaa»; totales por
  cuenta, por semana de vencimiento (siete días desde el día siguiente al corte) y general, que una prueba compara con el
  «Comprometido» de R1. R8: las cinco secciones (ajustes del mes con efecto y aviso de año anterior, anulaciones del mes de
  ajustes de otras fechas, aplicaciones manuales, pagos a la cuenta de apertura y documentos anulados o desautorizados en el
  mes, estos leídos de `core.auditoria` acción `devolver`) con la marca «De un mes anterior: revise la rectificación del IVA»
  cuando la emisión es anterior al mes; mes por omisión, el anterior; totales por causa y efecto, anulados aparte y por sección.
  Dominio nuevo: `meses-de-reporte.ts`. Desviaciones: «de un mes anterior» se decide por la fecha de emisión del documento (el
  periodo del libro es de otro módulo); la diferencia de centavos de un cargo sale con efecto `ingreso`; el filtro de
  `mismaPersona` usa la misma marca completa (registró, completó o autorizó); R7 solo toma pagos de forma cheque (como el diseño).
- **2026-11-18 — CP5-5 (servidor, efectivo y cuenta transitoria: R9, R10, R11 y conciliación al pie de R1).** Rutas
  `GET /cuentas-por-pagar/reportes/bancarizacion` (R9, `reportes-de-control`), `…/retiros-por-liquidar` (R10) y
  `…/notas-sin-aplicar` (R11, ambos `reportes-de-pagos`), cada una con su `…/exportar`; sin permisos nuevos, sin migración ni
  índices. R9 en vivo: por proveedor y mes (rango `AAAA-MM`, por omisión los últimos 12, máximo 48) lista los meses cuya
  suma llega al umbral con pagos en efectivo, usando **la misma consulta de CP4** (`ConsultasDePagos.pagosDelMes`), y aparte
  los cargos de Q30,000 o más (`coalesce(saldo_al_inicio, total)`) con alguna línea de efectivo vigente en el rango, con todos
  sus pagos; cada cargo con el efecto de CP4-E3 (`DatosFiscalesDeLaEmpresa.efectoDe`): «Crédito fiscal en riesgo por
  bancarización» con el **IVA completo** (`iva − iva_no_acreditable`), «Costo no deducible» con el cargo **sin IVA** (en un
  saldo inicial, su neto y «IVA no conocido»); la excepción con permiso sale con su motivo; `soloConEfecto` (sí por omisión);
  totales por sección y total sin repetir cargos; leyendas E-6, art. 106 y «verifique el umbral vigente». R10 reutiliza
  `ConsultasDeRetiros.listar` con corte (le agrega el filtro `custodio`) y suma días abierto y «de un mes anterior» (respecto al
  corte). R11: notas de débito de Bancos marcadas (`pago_a_proveedor`), con fecha hasta el corte, no anuladas al corte (sin
  inverso con fecha hasta el corte y sin `anulado_en`), menos pagos `nota_ligada` vigentes al corte; solo las que tienen
  disponible; corte por omisión, fin del mes anterior. R1 trae `conciliacion` (saldo neto del auxiliar − R11 al mismo corte =
  Proveedores neto de pagos por aplicar) y su Excel, **solo** sin filtro de proveedor ni de autorización (la transitoria es de la
  empresa). Dominio nuevo: `rango-de-bancarizacion.ts` y `marcas-de-bancarizacion.ts`. Desviaciones: una nota de Bancos anulada
  sin inverso se trata como «nunca existió» (como los pagos); R9 hace una consulta de suma del mes por cada proveedor y mes con
  efectivo (pocos en la práctica) en vez de una agregación propia, para no tener otra fórmula; no se hizo prueba de volumen
  (el paso no la pide).
- **2026-11-15 — CP5-8 (cliente, estado de cuenta, saldos a favor y contraseñas: R3, R4 y R5).** Páginas
  `EstadoDeCuentaDelProveedor`, `SaldosAFavor` y `ContrasenasPorPagar` (`/cuentas-por-pagar/reportes/estado-de-cuenta`,
  `…/saldos-a-favor`, `…/contrasenas-por-pagar`; las cinco rutas y entradas de **Reportes** salen ahora de
  `reportes-del-modulo.ts`). R3: proveedor obligatorio (sin él, estado vacío «Elija un proveedor»), rango del mes a hoy, las dos
  presentaciones (interna con total, retenciones y neto; para el proveedor con la retención como abono y su constancia, tal
  como la devuelve el servidor), anulados en gris «(anulada)», saldo anterior y totales, comprometido y disponible solo en la
  interna; el acceso «Estado de cuenta» está en la sección de pago de la ficha del proveedor (`FichaCondicionesDePago`, con
  `v-permiso`) y abre R3 con `?proveedorId=`. R4: separa «Dentro del plazo» de «Posiblemente prescritas» (consulte a su contador),
  columnas «Último movimiento» y «Posible prescripción desde», leyendas del servidor. R5: pago prometido hasta ayer por omisión,
  días de atraso, autorizado y sin autorizar. Los tres: tarjetas en celular, tabla desde `lg` y en papel, Excel con `.exportar`.
  Desviaciones: el cliente solo valida que las fechas estén completas y `desde <= hasta`; el tope de 24 meses y de 2,000 líneas
  lo informa el servidor (su mensaje sale como aviso). R3 no enlaza todavía desde R1 y R2 (proveedor → R3).
- **2026-11-16 — CP4-8 (servidor, lista, ficha y comprobante de pagos).** Sin migración ni permisos nuevos (`pagos.ver`).
  `GET /cuentas-por-pagar/pagos` (`ListarPagos`: `proveedorId`, `contrasenaId` por las líneas, `retiroId`, `forma`, `estado`
  `vigente` por omisión, `posfechado`, `desde`, `hasta`, `cuentaBancariaId`, página; fila con proveedor, contraseñas, forma,
  cuenta y número del cheque o nota, retiro y custodio), `GET …/pagos/:id` (`ObtenerPago`: `FichaDePagoDto` = el `PagoDto` más
  el cheque o nota de Bancos con `conciliado` y `anulado`, `referencia`, `recibidoPor`, `retiro`, las líneas juntas por
  contraseña con `saldoDelDocumento`, `notasAplicadas`, `diferenciaOfrecible` y las retenciones del libro con constancia o
  `porEmitir`, `creadoPorNombre`, `creadoEn`, y `puedeAnular`, `puedeReaplicar` y `puedeSaldarDiferencia`; los dos primeros
  corren las mismas listas de reglas que anular y reaplicar, así que Contabilidad sumará la suya sin tocar la ficha) y
  `GET …/pagos/:id/comprobante` (`ObtenerComprobanteDePago`, sale de la ficha: empresa por el mediador
  `empresas.obtener_datos_de_empresa`, documentos por contraseña con su retención y sus constancias solo donde este pago la
  descuenta, total en números y en letras, leyendas «Las retenciones se documentan con su constancia.» y «Este comprobante no es un
  documento tributario.» («Este recibo…» en efectivo), `hojas` Original y Copia, firmas «Entregado por» y «Recibí conforme»; la forma
  `efectivo` es el «Recibo de pago en efectivo» con el retiro y el custodio que entrega y `recibido_por` como quien recibe). Reutiliza
  `montoEnLetras` del core (`core/compartido/dominio/monto-en-letras.ts`, de CP4-7) para el total en letras. Desviaciones: el
  comprobante de un pago anulado se puede pedir y sale marcado (`pago.estado`, `anulacion`); el saldo de cada documento es el de
  hoy, no el que quedó tras este pago; el pago en efectivo se probó con datos sembrados en la base (la lista y la ficha leen `retiro_id`, `recibido_por` y `referencia` de `pagos`); rutas, controlador y composición van en
  archivos propios (`consulta-de-pagos.*`) para no chocar con los pasos que tocan `pagos.controlador`.
- **2026-11-16 — CP4-E3 (servidor, repartir y pagar en efectivo).** Sin migración. `RegistrarPagosEnEfectivo`
  (`POST /cuentas-por-pagar/retiros/:id/pagos`, `pagos.pagar-en-efectivo`; con diferencias pide `ajustes.crear` y con
  `motivoSinBancarizar`, `pagos.efectivo-sin-bancarizar`): de 1 a 20 pagos, uno por proveedor y hasta 300 cargos, todo o nada,
  un pago y un recibo por proveedor (cada uno con varias contraseñas), retención en el primer pago, `recibido_por`. Bloquea el
  cheque o la nota del retiro, el retiro, la bancarización por proveedor (`pg_advisory_xact_lock`), las contraseñas y los
  cargos, y revisa otra vez con todo bloqueado. Fecha: hoy o pasada, sin preceder al retiro (`fecha_de_pago_invalida`).
  Bancarización por régimen y documento: si el pago llega al umbral (cargo, pago o mes con todas las formas) y la empresa
  perdería costo o crédito fiscal, rechaza con `efectivo_sobre_el_umbral` salvo permiso y motivo (`motivo_sin_bancarizar`,
  evento con `sinBancarizar`); sin datos fiscales solo avisa. Errores con `pagos.<i>.campo` y `detalles.pago`. Al final vuelve a
  fijar el desglose del retiro. Anular un pago en efectivo (regla `retiroAbierto`: con el retiro liquidado se rechaza) deja
  `fecha_de_anulacion = greatest(hoy, fecha)` y vuelve a fijar el desglose; reaplicar también. El aviso de bancarización al
  registrar el retiro (pendiente de CP4-E2) ya sale. `PagoDto` suma `retiroId`, `recibidoPor` y `motivoSinBancarizar`.
  Desviaciones: la respuesta del reparto lleva `retiro` como `RetiroDto` completo (no resumen); el efecto fiscal de un pago es
  `null` (solo aviso) si algún cargo no tiene datos fiscales, igual que el aviso de los cheques; un motivo sin el permiso
  se rechaza con 403 aunque la regla no se dispare.
- **2026-11-16 — CP4-7 (servidor, reintegros del proveedor).** Sin migración (tablas de CP4-1/CP5-1). `RegistrarReintegro`
  (`POST /cuentas-por-pagar/reintegros`, `reintegros.crear`): una o varias notas de crédito del mismo proveedor (registradas o
  autorizadas, fuera de contraseña, monto <= saldo libre, bloqueadas en orden de id), fecha no futura ni anterior a la recepción;
  depósito = orden `registrar_nota_de_origen` de crédito con `reintegro_de_proveedor` (o `..._de_activo` por lo de notas cuya
  factura es de activo fijo); efectivo = referencia obligatoria, sin movimiento, con el aviso de depositarlo. Correlativo propio
  `cuentas-por-pagar.reintegros`. `AnularReintegro` (`reintegros.anular`) y `AtenderReintegroPorCambiar` (tercer escucha de
  `bancos.movimiento_por_cambiar`): `fecha_de_anulacion` sin inverso = la del reintegro, con inverso = la leída del inverso, efectivo
  = `greatest(hoy, fecha)`; auditoría `anular`; eventos `reintegro_registrado`/`reintegro_anulado` con `efecto`. `GET /reintegros/:id`
  y `/recibo` (`documentos.ver`): «Recibo de reintegro» con total en letras (`montoEnLetras`, nuevo en `core/compartido/dominio`) y la
  leyenda de no ser documento tributario. Desviaciones: Bancos siempre anula una nota con inverso (también conciliada), así que
  «sin inverso» solo se prueba por aviso y `puedeAnular` no mira la conciliación; un movimiento con un reintegro anulado no se elimina
  en Bancos (`movimiento_con_reintegro_anulado`).
- **2026-11-16 — Bancos H2, paso 5 (cliente del estado de cuenta)**. En la conciliación: subir, reemplazar y quitar el
  PDF o foto (validado antes de subir: tipo, HEIC, tamaño), visor `iframe`/imagen con «Abrir en otra pestaña», dos
  columnas en pantallas grandes, ícono en la lista y motivo «falta el archivo» al terminar según
  `bancos.conciliaciones.exigir_estado_de_cuenta`. Si el servidor responde que ya no está en proceso, se recarga la
  conciliación.
- **2026-11-16 — CP4-B3a (cliente, Bancos: pagos fuera de la conciliación).** `Movimiento` gana `marcadaParaCuentasPorPagar`,
  `desglose`, `puedeMarcar` y `puedeDesmarcar`; `ApiNotas.marcar` y `desmarcar` (motivo y concepto). Lista de notas: casilla
  «Pago a proveedor para Cuentas por pagar» al registrar un débito (solo con el módulo activo; oculta el concepto y manda la marca),
  «Marcar» (confirmación con resumen) y «Desmarcar» (`VentanaDeDesmarcar`: concepto y motivo) según lo que dice el servidor,
  etiqueta «Para Cuentas por pagar», reparto por concepto en la tarjeta y en el reporte de movimientos, y en lo que generó otro
  módulo se oculta «Corregir» y se explica por qué. Al emitir un cheque, los avisos de la respuesta (fondos del posfechado) se
  muestran. Lógica pura en `marca-de-nota.ts` y `avisos-de-bancos.ts` con pruebas. Los rechazos `MovimientoDeOtroModulo` y
  `ModuloDeOrigenInactivo` se muestran tal como los manda el servidor. Pendiente: el enlace del origen a `/cuentas-por-pagar/pagos/:id`
  (la ruta no existe aún, CP4-10: hoy es texto) y CP4-B3b en la conciliación.
- **2026-11-16 — BS-1 (Bancos, segunda parte, datos).** Migración de Bancos `0034_saldos_iniciales_con_partidas`: tabla
  `bancos.saldos_iniciales` (cabecera por cuenta, con `evidencia_archivo_id`), `movimientos.parte_de_apertura` (siete
  partes) y `saldo_inicial_id` con sus checks e índices, `chequeras.de_apertura`,
  `conciliaciones.foto_total_cobrados_antes_de_su_fecha`, concepto de sistema `anulacion_de_apertura` y permisos
  `bancos.saldos-iniciales.ver` y `.anular` (por rol y por usuario). Los saldos iniciales existentes quedan como
  `saldo_global` sin cambiar ningún saldo ni conciliación (probado). Puente hasta BS-2: `RepositorioMovimientosDrizzle`
  crea la cabecera y marca `saldo_global` al agregar un saldo inicial, y la borra al eliminar el último. Los casos de uso,
  rutas y pantallas nuevos siguen en BS-2 a BS-9.
- **2026-11-18 — Bancos H2: documentación y QA en el navegador (pasos 6 y 7).** Sección H2 en `bancos.md` y remisiones en
  `plan-hallazgos-contables.md` y `plan-archivos-y-h2.md`. QA de punta a punta (`informe-qa-h2-2026-11-18.md`): saldo transcrito,
  archivo (subir, reemplazar, ver, quitar), terminar con y sin `exigir_estado_de_cuenta`, devolver, autorizar, previa elaborada,
  eliminar, permisos, celular, oscuro e impresión; el PDF se ve dentro del `iframe` en Chromium con la CSP global. Sin errores que
  bloqueen; 8 observaciones menores (el signo de «Difiere en», la huella que cambia en cada subida, la impresión en modo oscuro…).
  Firefox y Safari no se pudieron comprobar. Decisiones abiertas: tope de solicitud en Caddy, conservar 60 meses el
  `nombreOriginal`, CSP propia o «Abrir en otra pestaña» si Firefox o Safari no muestran el PDF, y qué huella mostrar.
- **2026-11-18 — CP4-E4 (servidor, liquidar y recibo): cierre de lo adelantado.** Sin migración ni código de producción nuevo:
  al revisar el paso contra `main` se encontró que `LiquidarRetiro`, `ReabrirRetiro`, el caso de la devolución del manejador de
  `bancos.movimiento_por_cambiar`, el permiso `retiros.liquidar` (nuevo, sin migración de permisos: ningún rol lo tenía antes),
  la auditoría (`ajustar` solo con faltante, `reabrir`), los eventos `retiro_liquidado` y `retiro_reabierto`, las rutas y el
  recibo de efectivo en `ComprobanteDePago` ya estaban hechos en CP4-E2, CP4-E3 y CP4-8. Lo que faltaba de la lista de pruebas
  del diseño se agregó: depósito de un mes conciliado (Bancos lo anula **con inverso** y el retiro se reabre; si el inverso cae
  en el mes conciliado Bancos lo rechaza y el retiro sigue liquidado) y el recibo de un reparto real (agrupado por contraseña,
  un recibo por proveedor, total en letras, leyenda). Aclaración del diseño: «depósito conciliado (no reabre)» solo ocurre si
  Bancos rechaza el inverso; una nota conciliada sí se anula con inverso.
- **2026-11-18 — CP4-9 (cliente, pagar).** Sin cambios en el servidor. Pantalla `NuevoPago`
  (`/cuentas-por-pagar/pagos/nuevo?proveedorId=&contrasenaId=`, entrada «Nuevo pago» en Operación, `pagos.ver`): se escoge el
  proveedor (selector de `pagos/proveedores-por-pagar`, por nombre con NIT y lo que se le debe), pestañas por forma según los
  permisos reales (`pagos.emitir` para cheque y transferencia o débito, `pagos.ligar-notas-de-debito`, `pagos.aplicar-a-apertura`
  solo si hay saldos iniciales), cargos autorizados **agrupados por contraseña** (M2: de la ficha se abre solo esa y «Agregar
  otra contraseña del proveedor» suma las demás; desde el menú entran todas), monto propuesto editable con casilla y «Todo»,
  retención que se descontará, no autorizados apagados con la razón, casilla de diferencia de centavos (con `ajustes.crear`,
  hasta el tope que manda el servidor), chequera con el siguiente número o cuenta con su saldo, notas ya registradas con lo que
  les queda, beneficiario de solo lectura, fecha (mínima, posfechado, fija en la apertura con la carga abierta), no negociable,
  referencia, motivo de la apertura y sus avisos fijos, avisos de §5.5 antes de confirmar, resumen de lo que va a pasar en la
  confirmación y, al registrar, los avisos de Cuentas por pagar y de Bancos tal como los responde el servidor. Barra pegada
  abajo con el total (celular). Lógica pura en `composables/pagos/` (`edicion-de-pago`, `fechas-del-pago`, `avisos-del-pago`,
  `errores-del-pago`, `resumen-del-pago`, `opciones-del-pago`, `grupos-del-pago`, `detalles-de-pago`) con pruebas; los
  errores del servidor (`aplicaciones.N.monto`, `chequeraId`…) vuelven a su documento o campo. Ficha de la contraseña: sección
  «Pagos» (con `pagos.ver`), botón «Registrar pago» (si el servidor dice que hay cargos autorizados con saldo y el usuario puede
  pagar de alguna forma), columna «Pagado» y «comprometido», etiqueta «Pagada / Pagada en parte / Comprometida» (también en la
  tarjeta de la lista), «Quitar» oculto en lo que tiene pagos; el aviso de «REIMPRESIÓN» al editar, quitar o agregar ya existía
  de CP3 y se mantiene con pagos. `CapaAvisos` respeta los saltos de línea del mensaje de confirmación. Desviaciones del diseño
  frente a la API real: `GET …/para-pagar` no trae `tieneMovimientos` (el servidor rechaza con `CorrijaElSaldoInicial` y el
  mensaje sale en el campo), `fechaMinima` solo cubre la contraseña abierta (la pantalla calcula la de lo que se paga con las
  emisiones y la fecha de inicio, y el servidor valida igual) y la bancarización se anticipa solo como «el mes llega al
  umbral» (el efecto fiscal lo decide el servidor al registrar). Sin enlace «Pagar en efectivo» ni a la ficha del pago (CP4-E5 y
  CP4-10).
- **2026-11-18 (decisiones del usuario).** Bancos H2: tope de **20 MB por solicitud en Caddy** (además de los topes de la
  app); el `nombreOriginal` del archivo se **conserva** los 60 meses de la auditoría (como hoy); la huella que se muestra es
  la **del archivo recibido** (estable, comparable con el archivo del usuario); **toda la app imprime siempre en claro**
  (`@media print` global: fondo blanco, texto negro, sin menú). El botón de desmarcar en la conciliación lo hace CP4-B3b.
  Libro de compras, bandeja de DTE (QA del 2026-11-08, informe en `docs/modulos/informe-qa-2026-11-08.md`): la barra de
  marcados usa **el criterio de «Confirmar»** («17 marcados: se registrarán 15 por Q…, 2 no se registran»); la selección
  **se conserva entre páginas** con «Marcar los N del filtro», y al confirmar se envía en **tandas de 100** con avance (cada
  tanda todo o nada; si una falla, se detiene y dice cuáles quedaron); tras confirmar, **un solo aviso** de éxito con las
  advertencias **agrupadas** (una vez cada una, con cuántos documentos y «Ver cuáles»). El coordinador hace el
  `git push origin main` después de cada unión en verde.
- **2026-11-18 — BS-2 (Bancos, segunda parte, servidor: saldos iniciales por partidas).** Puertos y casos de uso (`aplicacion/casos-uso/saldos-iniciales/`: listar, obtener, guardar, eliminar, agregar, corregir y eliminar partida, revisión de cierre y oyente de la fecha de inicio), cuadre con Bancos y Sobregiros sin compensar, hallazgos de cierre, chequera de apertura (§2.3), avisos (antigüedad con la variable y el art. 508, depósito de más de 30 días, sobregiro, posfechado sin fondos), auditoría, rutas y los dos Excel (`core/intercambio` gana `columnasSoloAlExportar`). Reemplaza el puente de BS-1 por `RepositorioDeMovimientosConSaldoGlobal`. Las rutas viejas siguen para el cliente actual hasta BS-5: `POST` y `GET ?cuentaBancariaId=` en la misma ruta y `PUT|DELETE` en `/global/:movimientoId`; el Excel viejo desaparece. Anular una partida (ruta y reglas) queda en BS-3. Detalle en `bancos.md`.
- **2026-11-18 — Bancos: textos legales y dos correcciones de BS-2.** Los textos con artículos (Código de Comercio 501 y 508, Código Penal 268) de `errores-de-apertura.ts` y `aviso-de-fondos-de-posfechados.ts` pasan a ser los «Texto para la app» del dictamen `dictamen-textos-legales-de-bancos-2026-11-18.md` (el 508 ya no dice «puede negarse»: «ya no está obligado a pagarlo»; el aviso de posfechados no dice «proveedor» ni «emitir»). Un saldo del estado de cuenta de **cero es válido**: se guarda la cabecera sin movimiento (el monto del movimiento sigue siendo mayor que cero) y la cuenta puede cargar sus partidas; el cuadre lo muestra como `0.00`; la fecha de inicio tampoco se cambia con una cuenta así. Un cheque de la carga inicial **no se blanquea** (`NoSeBlanqueaUnChequeDeApertura`, `puedeBlanquear` falso) y anularlo siempre crea su inverso.
- **2026-11-18 — BS-3 (Bancos, segunda parte, servidor: reglas transversales).** Movimientos antes del corte y antes de la fecha de inicio (§5.2, P-6, también en las órdenes de otros módulos, con la ayuda en el mensaje); `AnularPartidaDeApertura` y su ruta (§5.3: siempre con inverso, concepto `anulacion_de_apertura`, fecha posterior al corte, pagador del depósito; el posfechado se anula como cheque normal; no se blanquea); `OrigenDeCheque = 'apertura'` en caducos y lote; `parteDeApertura` en los DTO; evento `bancos.partida_de_apertura_anulada` con `pagador`. Decisión: las consultas por concepto cuentan el inverso de una partida de apertura con su propio concepto (si no, el flujo lo mandaba a «apertura»). Detalle en `bancos.md`.
- **2026-11-18 — BS-3, correcciones de la revisión.** P-6 también al corregir un movimiento posterior a la fecha de inicio (no puede pasar a una fecha anterior); la cabecera con saldo del banco en cero cuenta como saldo inicial (la ruta heredada ya no acepta un saldo global encima); el posfechado sale como origen «suelto» en caducos; leyenda del art. 501 ajustada. Pendiente BS-4/BS-5: lo que decida según `saldo_del_banco` debe mirar también la cabecera.

- **2026-11-18 — BS-4 (Bancos, segunda parte, servidor: conciliación).** Primera conciliación de una cuenta con saldo del banco (sale del saldo del estado de cuenta al corte; solo el mes de la fecha de inicio, `PrimeraConciliacionDeOtroMes`), el saldo del banco ya no es candidato, **cheques cobrados antes de su fecha** en todas las conciliaciones (grupo `posfechadosCandidatos`, partida `cobradosAntesDeSuFecha` que resta del saldo del estado de cuenta y su total en la foto), `deApertura`/`parteDeApertura` en las partidas, `saldoInicialDelBancoDeLaApertura` y `periodoSiguiente` en la lista de la cuenta (la ruta ahora responde `{ conciliaciones, periodoSiguiente }`; el cliente solo desenvuelve la lista hasta BS-7). Sin migración. Decisiones y detalle en `bancos.md`.
- **2026-11-18 — BS-4, correcciones de la revisión.** Un cheque cobrado antes de su fecha sigue restando del saldo del estado de cuenta en los meses siguientes hasta que llega su fecha (antes, febrero no cuadraba con un cheque de marzo cobrado en enero); anular un cheque marcado en una conciliación lleva nota inversa en vez de anularlo a la antigua; con el saldo del banco en cero y el corte a mitad de mes, la primera conciliación parte del corte (la fecha sale de `empresas.cargas_iniciales` con una lectura directa, porque la consulta no tiene operador para el mediador). Sin migración.
- **2026-11-18 — BS-4, segunda ronda de correcciones.** El punto de partida de la conciliación ya no lee `empresas.cargas_iniciales` con SQL: la fecha de inicio llega por el puerto `CargaInicial` (`documentoDeLaConciliacion` la pasa a `ConsultasConciliaciones.obtener`). `AnularCheque` anula con inverso por marca solo si la conciliación del movimiento está **autorizada** (`marcadoEnConciliacionAutorizada`). Corregida la contradicción de `bancos.md` sobre `saldoInicialDelBancoDeLaApertura` con saldo cero (`monto: '0.00'`). Sin migración.

- **2026-11-18 (respuestas del usuario a EM-2 e impresión de cheques).** Todas las recomendaciones del arquitecto, salvo
  las fotos de cheques: no habrá, las plantillas van con medidas aproximadas. Detalle al final de
  `docs/modulos/diseno-em2-cierre-de-la-carga.md` y `docs/modulos/diseno-impresion-de-cheques.md`. Falta el dictamen del
  contador sobre lo marcado para él antes de programar.
- **2026-11-18 (decisiones del usuario con el dictamen `dictamen-em2-cheques-y-posfechado-2026-11-18.md`).**
  *Posfechado en Cuentas por pagar:* las pantallas de operación muestran la **deuda** (la misma cifra de R1) con
  «comprometido con cheque N al dd/mm» y «Disponible para pagar» al lado; lo vencido cuenta lo comprometido, con su nota;
  **cinco estados de pago** iguales en lista, ficha y R2 (Pendiente, Pagado en parte, Comprometido en parte, Comprometido,
  Pagado). Sin migración: cambian DTO y presentación. *Impresión de cheques:* casilla «PARA ABONO EN CUENTA» (art. 521)
  por cheque, apagada por omisión (cruzado, después); relleno de asteriscos tras el beneficiario y en el primer renglón de
  las letras; confirmar que el formulario está en la empresa antes de inutilizarlo (si no, extraviado) y reporte de
  correlativos por chequera; «Aplicación contable» vacía en el comprobante. *EM-2:* las auditorías de cierre y reapertura de
  la carga se conservan **mientras exista la empresa**; tras cerrar se muestra «Cerrada el … por …, con N diferencias:
  motivo» y se guarda y exporta la revisión con las cifras del cuadre de cada módulo; adjunto opcional del balance de
  apertura firmado (PDF revisado con qpdf, auditoría); después de EM-2, paso de U8 para transcribir del balance el saldo de
  proveedores y el de anticipos (dos cifras) y tener «no cuadra» con motivo.
- **2026-11-18 — CP4-B3b (cliente, Bancos: notas marcadas en la conciliación).** Sin migración ni cambios de servidor.
  `ConciliarCuenta` gana `NotasMarcadasEnConciliacion` (solo en proceso, con Cuentas por pagar activo y los permisos
  `conciliar`, `bancos.notas.ver` y `bancos.notas.editar`): lista las notas marcadas para Cuentas por pagar que son candidatas
  del mes, con «Desmarcar» (ventana `VentanaDeDesmarcar` de Notas, con concepto y motivo, que el servidor exige) por
  `POST /bancos/conciliaciones/:id/notas/:movimientoId/desmarcar`; el rechazo por nota ligada a un pago sale como aviso con el
  mensaje del servidor. Como `candidatos` no trae la marca (desviación de CP4-B2b), el cliente cruza sus ids con la lista de
  notas de la cuenta hasta fin de mes y se queda con las que el servidor dice `puedeDesmarcar`. Quitar la marca no cambia
  montos: no se recarga la conciliación y las marcas sin guardar se conservan. Lógica pura en `notas-marcadas.ts`;
  `usarDesmarcado` de Notas se reutiliza con un envío propio. Pruebas del cliente: +6.
- **2026-11-18 — Observaciones menores de la QA de H2 (corregidas las que no esperan decisión).** «Difiere en» ya no muestra un
  monto negativo: dice el monto y si el estado de cuenta muestra más o menos que el calculado (`textoDeDiferencia`); el mensaje
  del servidor al terminar con diferencia escribe «Q 12,270.00» como la pantalla; un archivo que no se puede leer ni como foto
  (por ejemplo un texto llamado `.pdf`) responde `documento_ilegible` («El archivo no es un PDF ni una foto válidos, o está
  dañado…»); `demasiadas_subidas` pasa a usted; el cuadro «Según libros / Según banco» cabe en 380 px sin desplazarse; y «Ver»
  de la lista de conciliaciones se alinea con los demás botones. Siguen esperando al usuario la impresión en modo oscuro y la
  huella.
- 2026-11-18, Bancos CP4-B3b, correcciones de la revisión: la prueba de `comparacion-de-saldo` activa Pinia (las 2 fallidas
  pasan); el resumen de las notas marcadas ya no afirma que no están aplicadas («las que ya se ligaron a un pago no se pueden
  desmarcar»; saber cuáles están ligadas exigiría un dato de Cuentas por pagar y queda por acordar); la lista se vuelve a
  pedir cuando la conciliación pasa a «en proceso» en la misma pantalla; `enQuetzales` del servidor escribe «-Q 5.00» con
  saldo negativo; los mensajes de foto HEIC e imagen demasiado grande pasan a usted. Sin resolver: filtro `desde` y aviso
  de error al listar notas, y montos de 9+ cifras en el cuadro a 380 px.
- **2026-11-18 — CP5-9 (cliente), primera parte: R6, R7 y R8.** Páginas `PagosRealizados`, `ChequesPosfechados` y `AjustesDelMes`
  (`/cuentas-por-pagar/reportes/pagos`, `…/cheques-posfechados`, `…/ajustes-del-mes`) en `seccion: 'reportes'`, con los permisos
  `reportes-de-pagos.ver` (R6, R7) y `reportes-de-control.ver` (R8); Excel con `.exportar` de su grupo (`AccionesDelReporte` ahora
  recibe `recurso`). R6: filtros (rango del mes en curso, máximo 24 meses con mensaje que dice cómo corregirlo, proveedor, forma,
  estado, posfechados y «misma persona»), totales de todo lo filtrado y por forma, tabla con «Registró el documento», «Autorizó» y
  «Registró el pago», paginada de 50 en 50 e impresión de hasta 2,000 filas (`usarImpresionDeFilas`). R7: corte, totales por cuenta y
  por semana, marca «Cobrado». R8: mes escogido de una lista (por omisión el anterior), las seis secciones (5a anulados y 5b devueltos
  a revisión), estado vacío si no hay cambios. En celular, tarjetas (R6, R7) y tablas que se deslizan dentro de su tarjeta (R8). El
  nombre del proveedor lleva a R3 solo si el usuario puede abrirlo. Pendientes: la ficha del pago (CP4-10) y de la contraseña desde R6
  quedan como texto; el filtro por cuenta bancaria de R6 y R7 espera un listado de cuentas que Cuentas por pagar pueda leer sin
  importar Bancos. R9, R10, R11 y la conciliación de R1 siguen en espera de CP5-5.
- **2026-11-18 — CP5-9 (cliente), correcciones de la revisión.** R8: «Ajustes vigentes del mes» y su cantidad salen de la suma de `totales.porCausa` (el total de la sección incluye anulados); nuevo cuadro «por causa y efecto» (pérdida, transitoria, otros ingresos); el resumen suma anulaciones de otros meses y muestra monto de documentos anulados y devueltos; «Pagos a la apertura» aclara que suma vigentes y anulados. R6: el tope de 24 meses del cliente usa la misma regla que el servidor (`mesesEntre`). Sigue pendiente el filtro `cuentaBancariaId` de R6 y R7 (espera listado de cuentas legible sin importar Bancos).
- **2026-11-18 — CP4-10 (cliente, pagos).** Sin cambios en el servidor. Pantallas: **Pagos**
  (`/cuentas-por-pagar/pagos`, entrada «Pagos» en Operación, `pagos.ver`): tarjetas con número, proveedor, forma («Cheque 1523 ·
  Banco X», «Efectivo · Retiro N»), fecha, monto y contraseñas, marca «Anulado» o «Posfechado»; filtros de proveedor, forma,
  estado (vigentes por omisión), **cheques posfechados**, fechas y cuenta bancaria. **Ficha del pago**
  (`/pagos/:id`): datos, documento de Bancos (cheque o nota, conciliado o no), retiro y quien recibió si es efectivo, documentos
  que cubre con retención descontada y constancias (o «constancia por emitir»), lo que debe cada documento hoy, «Dar por saldada
  la diferencia de Qx» por línea (`puedeSaldarDiferencia` del servidor, `ajustes.crear`, con confirmación y el aviso de la
  retención), **Reaplicar** (ventana con los cargos de las contraseñas vigentes del proveedor, tope por cargo sin contar este
  pago, suma que dice cuánto falta o sobra, motivo, resumen de confirmación, errores del servidor al cargo que los causó y avisos
  de la respuesta), **Anular** (resumen de lo que pasará según la forma, motivo y fecha del inverso opcional si mueve dinero) y
  «Cobrado: reaplíquelo o registre un reintegro» cuando el movimiento está conciliado. **Comprobante**
  (`/pagos/:id/comprobante`, `window.print()`, original y copia, no registra nada): título, leyendas y monto en letras tal como
  los devuelve el servidor, documentos por contraseña con constancias, notas aplicadas, pagado y saldo, firmas. Enlaces: los pagos
  de la sección «Pagos» de la contraseña y el resultado de «Nuevo pago» (con «Imprimir el comprobante») llevan a la ficha; el
  «Origen: Cuentas por pagar» de Bancos (tabla de movimientos y tarjeta de nota) es enlace a la ficha del pago con `pagos.ver`.
  Lógica pura con pruebas en `composables/pagos/` (`lista-de-pagos`, `ficha-de-pago`, `reaplicacion`, `comprobante-de-pago`).
  Diferencias con el diseño: la reaplicación se hizo como ventana; el enlace al movimiento de Bancos de la ficha es texto (Bancos
  no tiene ficha de cheque ni de nota); el origen de Bancos solo guarda el id, así que si es de un reintegro o un retiro el enlace
  lleva a una ficha que dice «No se encontró este pago» (pendiente: campo de tipo de origen en Bancos). El efectivo (CP4-E5) no
  se programó: la lista y la ficha ya muestran un pago en efectivo si llega.
- **2026-11-18 — CP4-10 (correcciones de la revisión).** Bancos ya no enlaza a la ficha del pago las notas de crédito (los reintegros
  nacen en Cuentas por pagar sin ser pagos) y rotula «Ver en Cuentas por pagar»; las notas de débito de retiros siguen
  pendientes hasta que Bancos guarde el tipo del documento de origen. La lista de Pagos ya no pide los proveedores sin
  `documentos.ver` (el filtro queda con «Todos», sin aviso). El comprobante muestra estado vacío con enlace para volver y la
  sección de pagos de la contraseña solo enlaza con `pagos.ver`. Pendiente: tope de la reaplicación con diferencias saldadas
  (el cliente no suma esa diferencia) y enlace del movimiento de Bancos en la ficha.
- 2026-11-18 · **Cuentas por pagar CP4-11 (cliente, documentos, notas y reintegros).** Documentos por pagar: filtro «Estado de pago»
  (con «Comprometidos (cheque posfechado)»), etiqueta de estado en la tarjeta y «Pagado» y «Comprometido» en la tarjeta y la
  ficha; la ficha del cargo gana la sección «Pagos» (enlace a `/cuentas-por-pagar/pagos/:id`, «Posfechado», retención descontada
  y por qué no se anula) y la de la nota, «Reintegrado» y la sección «Reintegros» con «Recibo» y «Anular» (motivo). Notas de
  crédito: «Registrar reintegro» en la ficha y casillas en la lista (solo del mismo proveedor y solo lo que el servidor dice que
  se puede), `VentanaDeReintegro` (depósito o efectivo; referencia obligatoria en efectivo; resumen de lo que va a pasar; aviso
  del efectivo) que al registrar lleva al recibo, y `ReciboDeReintegro` (impresión con la leyenda no tributaria). Los avisos del
  pago con constancia sin emitir enlazan a «Constancias de retención pendientes» (R12). **Servidor (mínimo):** `GET /documentos`
  acepta `estadoDePago`, con la misma regla de `estadoDePagoDe` en SQL (`filtro-de-estado-de-pago.ts`, con prueba de integración).
  Diferencias con el diseño: la ficha de la nota trae solo el `estado` de cada reintegro (no `puedeAnular`), así que «Anular» se
  ofrece en los vigentes y el servidor decide; anular no pide la fecha del inverso (el servidor usa la de hoy); las cuentas del
  depósito salen de `GET /pagos/medios` (pide `pagos.ver`; sin ellas solo se ofrece el efectivo); el enlace a constancias no
  lleva el mes ni el filtro porque esa pantalla no lee parámetros de la ruta.
- **2026-11-18 (diseño de EM-2 actualizado con el dictamen).** `diseno-em2-cierre-de-la-carga.md` revisado: la auditoría
  de `empresas.cargas-iniciales` no se depura mientras la entrada tenga empresa (catálogo
  `core.recursos_de_auditoria_permanente` con RLS de solo lectura y excepción en `core.depurar_auditoria`, migración core
  `0024`); la revisión guardada lleva hallazgos y cifras del cuadre de cada módulo, con historial y Excel de tres hojas;
  `CargaInicialDto.ultimoCierre` para «Cerrada el … por …, con N diferencias: motivo»; balance de apertura en PDF
  (`cargas_iniciales.balance_de_apertura_archivo_id`); avisos nuevos (retenciones con el texto del dictamen, documentos del
  libro anteriores a la fecha de inicio, proveedores con saldo a favor, mes partido de Libro de compras); dos permisos
  nuevos (`empresas.carga-inicial.ver-cierres` y `.exportar`). Trece pasos (EM-2.1 a EM-2.13) y U8-B aparte. Preguntas
  P-6 a P-8 con recomendación.
- **2026-11-18 (EM-2.1 y EM-2.2, servidor del core).** Mediador: `preguntarATodos` y `responder` (`PreguntasEntreModulos`,
  `NombreDePregunta`); las respuestas `null` se omiten, un módulo inactivo se salta, si uno lanza el error se propaga y
  `retirarManejadoresDe` también quita las preguntas. Migración core `0024_auditoria_permanente`: catálogo
  `core.recursos_de_auditoria_permanente` (solo lectura para la app por RLS) y `core.depurar_auditoria` que no borra las
  entradas con empresa de esos recursos; el mínimo de 60 meses sigue.
- **2026-11-18 (EM-2.3, servidor de Empresas: revisar y cerrar).** Contrato `empresas.revisar_cierre_de_carga`
  (`RevisionDeCierreDeModulo`, `HallazgoDeCierre`, `CifraDelCuadre`, tope de 200 cifras por módulo). `GET
  …/carga-inicial/revision-de-cierre` (permiso de cerrar) junta los avisos propios de Empresas (fecha que no es día 1 y
  sin balance de apertura) con lo que respondan los módulos activos, más una huella sha256 de hallazgos y cifras. `POST
  …/cerrar` acepta `{ motivo?, huella? }`, vuelve a revisar con la carga bloqueada, pide motivo si hay diferencias,
  rechaza una huella vieja y audita `cerrar` (versión 1 con la revisión). Migración de Empresas `0011`: fila
  `empresas.cargas-iniciales` en el catálogo de auditoría permanente y los permisos `ver-cierres` y `exportar` para quien
  podía cerrar o reabrir.
- **2026-11-18 (EM-2.4 y EM-2.5, servidor de Empresas: lo que se ve después y el balance de apertura).** `CargaInicialDto` gana
  `ultimoCierre` (diferencias, avisos, motivo y `revisionGuardada`; una carga cerrada antes de EM-2 sale con `revisionGuardada` falso)
  y `balanceDeApertura`. Puerto `HistorialDeLaCarga` (lee `core.auditoria` desde infraestructura y rechaza una versión desconocida) y los
  casos de uso `ListarHistorialDeCargaInicial`, `ObtenerCierreDeCargaInicial` y `ExportarCierreDeCargaInicial` (Excel de tres hojas: Cierre,
  Hallazgos y Cifras, con los montos como número): rutas `GET …/historial`, `…/cierres/:cierreId` y `…/cierres/:cierreId/exportar`
  (permisos `ver-cierres` y `exportar`). Migración de Empresas `0012`: `cargas_iniciales.balance_de_apertura_archivo_id` (FK sin `on delete`
  a `core.archivos`, `unique`). `SubirBalanceDeApertura` en tres tiempos (solo PDF; una foto deshace la transacción y borra el archivo),
  `QuitarBalanceDeApertura` y `AbrirBalanceDeApertura`; con la carga cerrada solo se sube si falta (`balance_de_apertura_fijo`); reemplazar
  y quitar auditan `quitar`; el cierre guarda el sha256 del balance. Pendiente: la revisión del agente `seguridad` antes de unirlo.
- **2026-11-18 (EM-2.6 a EM-2.8, respuestas de los módulos).** Bancos responde la revisión con un adaptador sobre `ListarSaldosIniciales`
  (hallazgos de BS-2 con su nivel, `sin_saldos_iniciales`, totales sin compensar y cifras por cuenta; `activa` en el resumen de cuenta);
  Cuentas por pagar con `sin_saldos_iniciales`, `retenciones_por_practicar`, `documentos_del_libro_anteriores` y
  `proveedores_con_saldo_a_favor` más las cifras (saldo de proveedores y saldo a favor, sin compensar); Libro de compras con `mes_partido`
  (o `null` si la fecha es día 1). Sin migraciones de Bancos. Falta el cliente (EM-2.9 a EM-2.13) y U8-B.
- **2026-11-18 (EM-2.9 a EM-2.12, cliente de Empresas y piezas comunes).** Core: `DocumentoAdjunto` y `VisorDeDocumento`
  (`core/componentes/archivos/`) con `utilidades/documentos.ts` (tamaño, tope y tipo; Bancos no se tocó). Empresas: «Cerrar la
  carga inicial» abre una ventana con la revisión de cada módulo (diferencias en rojo y avisos en ámbar, con icono y texto, cifras del
  cuadre, «Revisar en <módulo>» solo si el usuario puede entrar a esa pantalla), motivo obligatorio solo si algún hallazgo lo pide
  (contador 0/500) y botón «Cerrar con N diferencias»; manda la huella y, si el servidor dice `revision_de_cierre_desactualizada`,
  muestra la revisión nueva con el aviso «Los saldos cambiaron mientras revisaba…» sin cerrar la ventana. Tras cerrar, la sección muestra
  «Cerrada el … por …, con N diferencias: motivo» (o «antes de que se guardara la revisión»), «Ver revisión», «Exportar revisión»
  (Excel) e «Historial» (cierres, reaperturas y balances quitados), con `ver-cierres` y `exportar`. Balance de apertura firmado: solo PDF,
  subir/reemplazar/quitar con la carga abierta, y con la carga cerrada solo subir si falta; verlo con `ver-cierres`. Lógica pura con
  pruebas (`revision-de-cierre`, `resumen-de-cierre`, `balance-de-apertura`, `documentos`) y del composable de cierre. Falta EM-2.13 (QA
  en el navegador y docs de Bancos y Cuentas por pagar) y U8-B.
- **2026-11-18 (EM-2, correcciones de la revisión).** Se trajo `integracion`: la `0010` de Empresas la tomó el Excel
  (`0010_permisos_de_excel_de_empresas`), así que las migraciones de EM-2 son `0011_em2_cierre_de_la_carga` y
  `0012_em2_balance_de_apertura` (con sus snapshots y el journal; la ruta de la prueba de API y el diseño se actualizaron).
  «Exportar revisión» solo se muestra a quien tiene también `ver-cierres` (el último cierre se busca en el historial).
  Decisiones que quedan por confirmar con el arquitecto: (1) Bancos, con más de 60 cuentas con saldo inicial, guarda solo
  los tres totales y no las cifras por cuenta (tope de 200 cifras del diseño §3.2); (2) subir el primer balance de apertura
  no deja entrada en `core.auditoria` (solo `core.archivos`), como dice el diseño §7.3.
- **2026-11-18 — Impresión de cheques: diseño final con el dictamen.** `diseno-impresion-de-cheques.md` queda aprobado y con
  los ajustes del contador: `movimientos.para_abono_en_cuenta` (falso por omisión; va con el pago al pasar a otro
  formulario), relleno tras el beneficiario y en el primer renglón de las letras, campos de la cara del cheque cerrados (sin
  anotaciones), `preimpreso` para «NO NEGOCIABLE» y «PARA ABONO EN CUENTA», fecha en texto o en casillas, causas de
  anulación `inutilizado` (con confirmación de custodia y del papel conservado) y `extraviado` (anulación con aviso al
  banco), reporte de correlativos por chequera con cuadro de conteo físico, comprobante con retenciones y «Aplicación
  contable» vacía. Pasos IC-1 a IC-11; empiezan cuando BS-3, BS-4 y BS-R1 estén en `main` (la migración toma la siguiente
  libre tras la `0035`). Falta cotejar la remisión del art. 495 antes de citarlo.
- **2026-11-18 (respuestas del usuario a Multimoneda, Caja chica y Cuentas por liquidar, y aviso de pago por correo).**
  Todas las recomendaciones, salvo en Caja chica: una factura con retención se rechaza **con permiso de excepción**
  (lo del contador, CC-f A′) y la bancarización solo **avisa y marca** (lo del arquitecto, CC-h A). Detalle al final de
  cada diseño. Los tres quedan **aprobados** para programar (orden de la hoja de ruta: Multimoneda antes que Caja chica).
- **2026-11-18 (correcciones de la revisión de CP4-9, solo cliente).** «Nuevo pago»: la pestaña «Cuenta de apertura» ya
  no depende de los cargos antes de elegir proveedor (solo del permiso; con proveedor, de que tenga saldos iniciales), y
  si el proveedor no los tiene se explica en vez de mostrar una interfaz sin pestañas. «Registrar pago» en la ficha de la
  contraseña pide `pagos.ver` (lo que exige la ruta) y cuenta la apertura solo si hay saldos iniciales por pagar. El
  selector de proveedores junta todas las páginas (antes cortaba en 200) y las notas por ligar piden el máximo del
  servidor (200) con aviso si se llega al tope, porque esa ruta no pagina. La suma del mes del proveedor sale de la fecha
  escrita y no se pisa con la de un proveedor anterior; el resumen de la apertura dice la fecha de inicio. Sin cambios en
  el servidor ni en rótulos de saldo o estados de pago.
- **2026-11-18 (segunda revisión de CP4-9).** «Nuevo pago»: el aviso del tope de notas ya no sale como emergente (ni al
  pagar con cheque ni en cada «Pagar otro»); en la pestaña «Nota ya registrada» hay filtros por cuenta bancaria y por
  fechas, que se mandan al servidor (`cuentaBancariaId`, `desde`, `hasta`), y al llegar al tope dice «Hay más notas:
  filtre por cuenta o por fechas». Si el filtro saca a la nota elegida, se suelta. La suma del mes usa un control de
  solicitudes propio (`control-de-suma.ts`): la respuesta solo vale si es la última y su proveedor y mes siguen vigentes,
  y si la fecha cambió de mes mientras cargaba el proveedor, se vuelve a pedir. El estado vacío de sin permiso sale por
  no tener ningún permiso de pago, aunque se entre con `?proveedorId=`; el texto de «solo apertura» queda para quien sí
  tiene ese permiso. Si la lista de proveedores llega al tope de 50 páginas, se avisa que está incompleta. Servidor:
  `proveedoresPorPagar` desempata por id (paginación estable), con prueba de API de proveedores con el mismo nombre.
- **2026-11-18, Cuentas por pagar: revisión de «Nuevo pago» (filtros de notas y proveedores).** Con la lista de proveedores
  incompleta (tope de 50 páginas), el selector busca en el servidor (`CampoSelector` con `busquedaEnServidor` y el evento
  `buscar`; retardo de 300 ms y respuestas viejas descartadas en `busqueda-escalonada.ts`) y el proveedor elegido no sale de
  las opciones aunque la búsqueda ya no lo traiga; la ruta busca solo por nombre, y el aviso lo dice. Las cuentas del filtro
  de notas se acumulan entre cargas (quien solo liga notas ya no ve encogerse el selector al filtrar). Con el rango de fechas
  al revés se limpia la lista de notas y se invalida el pedido en vuelo. `GET /pagos/notas-para-ligar` sigue con
  `pagos.ver`: el diseño de CP4 (§8, tabla de rutas) la asigna expresamente a ese permiso y la prueba de nota ligada fija
  200 para quien solo ve; `ligar-notas-de-debito` es de la acción de ligar (`POST /pagos/ligar`), que no cambia. Prueba de API
  de los filtros `cuentaBancariaId`, `desde` y `hasta`. La tarjeta del proveedor sale de la página a
  `SeleccionDeProveedorDelPago`.
- 2026-11-18 · Correcciones de la revisión del selector de proveedores del pago: el proveedor elegido ya no sale repetido
  (se compara por id en `conProveedorElegido`, con prueba); la búsqueda escalonada cancela su temporizador y descarta
  pedidos en vuelo al salir de la pantalla; `usarSelectorConBusqueda` reinicia la opción resaltada cuando llegan otras
  opciones mientras se busca. Queda pendiente (no es regresión): el texto del botón si se entra con `?proveedorId=` de un
  proveedor fuera de la carga inicial.
- 2026-11-18 · `GET /pagos/notas-para-ligar` exige `cuentas-por-pagar.pagos.ligar-notas-de-debito` (decisión del usuario; §8 de
  `diseno-cp4-pagos.md` actualizado): quien solo tiene `pagos.ver` recibe 403. El cliente ya no pide las notas sin ese permiso.
  `usarSelectorConBusqueda` reinicia la opción resaltada solo con `enServidor`, con prueba de que sin él no se reinicia.

- **2026-11-18 — CC-1 y CL-1 (Caja chica y Cuentas por liquidar, datos).** Dos módulos nuevos con el generador
  (`caja-chica`, icono `Wallet`, depende de Libro de compras y Bancos; `cuentas-por-liquidar`, icono `HandCoins`, suma
  Terceros). Esquemas `caja_chica` (migraciones `0000_esquema` y `0001_cc1_fondos_y_comprobantes`: fondos con alcance por
  fondo y su tabla de accesos, custodios, cambios de monto, comprobantes con bandeja, reposiciones y sus líneas con
  llaves al mismo fondo, arqueos, vales provisionales, y los disparadores `asignar_al_creador` y
  `asignar_fondo_al_custodio`) y `cuentas_por_liquidar` (`0000_esquema` y `0001_cl1_anticipos_y_gastos`). Permisos
  declarados, incluidos los de excepción de retención (`caja-chica.comprobantes.con-retencion` y
  `cuentas-por-liquidar.gastos.con-retencion`, CC-f A′); sin permiso de efectivo sin bancarizar (CC-h A). Ayudas comunes de
  restricciones en `core/base-datos/restricciones.ts`. Pruebas de tablas: cada check, llaves compuestas, únicos,
  RLS de otra empresa, fondo no asignado invisible, bandeja visible, disparador del custodio; `politicas-de-los-modulos` y
  `llaves-entre-esquemas` en verde. **Quedan para después** (anotado en los dos `docs/modulos/*.md`): la configuración
  (§9.5), todo el servidor y el cliente (CC-2 en adelante, CL-2 en adelante) y lo que depende de CCL-M (`preguntarATodos`),
  CCL-B1 (conceptos de sistema de Bancos, `0036`), CCL-L1 (referencia de destino del libro) y CCL-BZ (bancarización
  compartida, función `security definer` de la suma de Caja chica, que revisa `seguridad`, V-S1 y V-S2).
- **2026-11-18 — CC-1 y CL-1, correcciones de la revisión.** Migraciones `0002` de Caja chica y Cuentas por liquidar
  (la `0001` no se tocó). La excepción de CC-f (A′, factura con retención con permiso y motivo) ahora cabe en las
  tablas: `con_retencion`, `monto_retenido` y `motivo_con_retencion` en `comprobantes` y `gastos`; `monto` pasa a ser
  lo que salió del fondo o anticipo (el neto), así que la ecuación del fondo y la reposición no se inflan con la
  retención, que la entera la empresa. El documento del libro se liga con la llave compuesta
  `(id, empresa_id, proveedor_id, destino)` (columna fija `destino_del_documento`), como ya hace Cuentas por pagar.
  Se quitó `comprobantes.motivo_sin_bancarizar` (CC-h = A), se agregaron los índices de las llaves que cruzan de
  módulo y entre tablas, y el check `fecha_de_liquidacion >= fecha` en anticipos y vales provisionales.
- **2026-11-18 (MM-3a′, todas las monedas del Banguat en el cliente, sin base de datos).** En `core/monedas`, según la
  adenda del diseño de Multimoneda: el puerto `FuenteDeTiposDeCambio` suma `tiposDeLaMoneda` (`TipoCambioRangoMoneda`
  por código del Banguat) y `monedasDisponibles` (`VariablesDisponibles`); `tipoDelDia` lee también `CambioDia/Var` de
  las monedas pedidas. Se quitó el mapa fijo `2 → USD`: el extractor recibe las monedas pedidas e ignora otros códigos.
  `referenciaEscalada` (ahora en `valores-decimales.ts`) acepta notación científica y más de 8 decimales (redondea
  desde la mitad, con `bigint`, sin `number`; tope 99999999.99999999). `sin_referencia` pasó a `valor_ambiguo` con la
  moneda real; las publicaciones llevan `codigoBanguat` (y `compra`/`venta` en los rangos). Constantes nuevas
  `VARIACION_PARA_RECHAZAR_EN_PORCIENTO = 25`, `variacionSuperaElRechazo` y `cruceImplicito`; `fechasSinPublicacion`
  recibe un objeto con `diasEsperados` (el USD, todos; las demás, hábiles, que calcula quien llama con el
  calendario). `FuenteConReintentos` y el doble en memoria cubren lo nuevo. Pruebas con respuestas grabadas (no se
  llamó al Banguat real: **C-1 a C-4 de la adenda siguen pendientes**, así que `CODIGOS_DEL_BANGUAT_EXCLUIDOS` y la hora
  de la vuelta de noche quedan para MM-3b; la forma de `VariablesDisponibles` y de `TipoCambioRangoMoneda` se supuso
  igual a la del dictamen y debe confirmarse con la llamada real). Sigue para después de la migración del core: MM-1,
  MM-2 y MM-3b (bitácora, candado, vueltas, carga nocturna).
- **2026-11-18 (MM-3, primera parte: cliente del Banguat sin base de datos).** En `core/monedas`: puerto
  `FuenteDeTiposDeCambio` (`tipoDelDia`, `tiposDelRango`), `ClienteBanguat` (SOAP 1.1 con `fetch`, HTTPS obligatorio, 10 s,
  256 KB, sin seguir redirecciones, sin analizador XML: rechaza `<!DOCTYPE`/`<!ENTITY` y extrae solo lo esperado),
  validación de dominio (fecha real y no posterior a mañana, referencia `^\d{1,6}(\.\d{1,8})?$` y > 0, banda 5 a 15 del
  USD, variación de 3 % con enteros), `FuenteConReintentos` (decorador con esperas), huecos y rango de relleno de 45 días y
  el doble `FuenteDeTiposDeCambioEnMemoria`. Una llamada real cerró casi todo V-13 (ver el diseño). **Para después de
  MM-1/MM-2 (necesitan tablas):** bitácora `core.consultas_al_banguat`, candado `pg_try_advisory_lock`, horario y
  temporizador, relleno contra lo guardado, `principal.ts`, variables `URL_TIPO_DE_CAMBIO_BANGUAT` y
  `CARGAR_TIPOS_DE_CAMBIO`, `POST …/cargar`, y avisar la variación (usa `variacionSuperaElLimite`).
- **2026-11-18 (respuestas del usuario al plazo de crédito).** Todas las recomendaciones de
  `docs/modulos/diseno-plazo-de-credito-del-proveedor.md` (detalle al final del diseño). Aprobado para programar PC-1 a PC-6;
  PC-4 y PC-5 (Excel de plazos) van después de que el Excel de Terceros esté en `main`.
- **2026-11-18 (H2, tope en Caddy).** `infra/Caddyfile`: `request_body { max_size 20MB }` para todo el sitio y `handle_errors 413`
  que responde `SOLICITUD_DEMASIADO_GRANDE` en el formato de errores de la API. Configuración validada con `caddy validate`.
  Los topes de la app (PDF 10 MB, foto 15 MB, Excel 5 MB) siguen igual; para cambiar el de Caddy se edita ese archivo y se reinicia el contenedor.
- **2026-11-18 (H2, huella del archivo recibido).** La huella que se informa y se muestra del estado de cuenta es la sha256 **del archivo
  tal como llegó** (`sha256_recibido`), estable aunque qpdf reescriba el PDF y comparable con `sha256sum` del original. El gestor de
  documentos (`core/archivos`) la devuelve al guardar y al abrir (con respaldo a `sha256` si falta) y la consulta del estado de cuenta
  de bancos la lee de ahí. Sin migración ni datos que corregir: `sha256_recibido` ya se guardaba en cada documento (las filas de
  desarrollo anteriores a H2b que no la tengan siguen mostrando la huella guardada). La auditoría conserva el `nombreOriginal` igual.
  Pruebas: el mismo PDF dos veces da la misma huella y coincide con `createHash('sha256')` del original.
- **2026-11-18 (impresión siempre en claro).** `cliente/src/estilos.css`: regla `@media print` global (fuera de las capas de
  Tailwind, para ganarle a `dark:`): `html`/`body` con fondo blanco y texto negro, y con el modo oscuro puesto (`html.oscuro`) todo
  elemento pasa a fondo transparente, texto negro, bordes grises y sin sombras; el menú lateral no se imprime. Las hojas existentes
  (reportes de bancos y de cuentas por pagar, contraseña, conciliación) ya imprimían en claro con `print:*`; la regla solo cubre lo
  que `dark:` les cambiaba.
- **2026-11-18 — Libro de compras, bandeja de DTE (errores 4, 5 y 6 de la QA).** Solo cliente; no hizo falta ruta nueva en el
  servidor (para «Marcar los N del filtro» el cliente pide las páginas del filtro de a 200, el máximo del listado, y así
  tiene la fila completa que necesitan completar, confirmar y descartar). **4:** el criterio vive en
  `composables/bandeja/criterio-de-registro.ts` (anulado en la SAT fuera, nota de crédito resta, nota de débito suma) y lo
  usan la barra (`resumen-de-la-barra.ts`: «17 marcados: se registrarán 15 por Q…, 2 no se registran») y «Confirmar»
  (`resumen-de-la-confirmacion.ts`). **6:** la selección guarda la fila completa (`seleccion-entre-paginas.ts`) y se
  conserva entre páginas y filtros; «Marcar los N del filtro» (`MarcarEnLaBandeja.vue`); «Confirmar» envía en tandas de
  100 con avance (`confirmar-por-tandas.ts`). Una fila con error dentro de una tanda no detiene el envío (el servidor
  responde fila por fila y esa fila queda pendiente); si la **solicitud** de una tanda falla, se detiene y la ventana dice
  cuántas tandas y documentos quedaron registrados y cuáles no se confirmaron (los de esa tanda pueden haberse registrado en
  parte: el servidor no alcanzó a contestar). Lo registrado sale de la selección y lo demás sigue marcado. **5:** ya estaba
  en un solo aviso desde la corrección del 2026-11-08 (el resultado se ve una vez en la ventana); ahora cada advertencia
  agrupada lleva «N documentos. Ver cuáles».
- **2026-11-18 — Libro de compras, bandeja de DTE (correcciones de la revisión).** Solo cliente. **Topes:** completar y
  descartar parten lo marcado en solicitudes de 500 (el tope del servidor; antes «Marcar los N del filtro» podía pasarlo y
  daba 400); cada grupo hecho se refleja aunque otro falle, y descartar solo desmarca lo ya descartado. «Confirmar» lleva
  como máximo **500** documentos por ventana (la vista previa gasta 5 de las 20 solicitudes por minuto del servidor y el
  envío otras 5, con margen para recalcular); los demás siguen marcados y la ventana lo avisa. **Corte de una tanda:** el
  servidor confirma **fila por fila** (cada una en su transacción), así que «todo o nada por tanda» no se puede garantizar
  desde el cliente; para no adivinar, tras un corte el cliente le pregunta al servidor qué sigue pendiente
  (`comprobar-la-tanda-cortada.ts`), dice cuántos de esa tanda sí se registraron y los saca de la selección. **Pendiente de
  decidir con el usuario:** si se quiere de verdad «todo o nada» por tanda, hay que cambiar el servidor
  (`ConfirmarDteRecibidos`) a una sola transacción por solicitud, perdiendo el «una fila con error no frena a las demás».
  **Menores:** la barra de marcados sigue visible si hay marcadas aunque el filtro no traiga filas; «Marcar los N del
  filtro» toma el total de la respuesta del servidor (no del último listado); la ventana «Confirmar» no se cierra con
  Escape ni clic fuera mientras envía. Sin cambio: la barra cuenta como «se registrarán» lo no anulado (la letra de la
  decisión) y «Confirmar» descuenta además lo que la vista previa rechaza.
- **2026-11-18 (decisión del usuario, Multimoneda, cambia PU-4).** Se soportan **todas las monedas que publica el Banguat**:
  cada moneda guarda (opcional) su código del Banguat, la ventana de Monedas lo elige con un selector, y toda moneda con
  código actualiza su tipo de cambio **cada noche** de forma automática. El contador revisa qué tipo vale para documentos en
  monedas distintas del USD y el arquitecto escribe la adenda en `docs/modulos/diseno-multimoneda.md`.
- **2026-11-18 (decisiones del usuario).** *Caja chica y Cuentas por liquidar:* el permiso de excepción para una factura con
  retención y su motivo los pide **quien asigna la factura al fondo o al anticipo** (desde la ficha o desde la bandeja); sin
  el permiso, la factura queda pendiente en la bandeja y se registra quién la autorizó. *Cuentas por pagar:*
  `GET /pagos/notas-para-ligar` pasa a exigir `cuentas-por-pagar.pagos.ligar-notas-de-debito` (cambia §8 de
  `diseno-cp4-pagos.md`, que decía `pagos.ver`).
- **2026-11-18 — Pruebas del libro con qpdf opcional.** Sin qpdf 11+ (`RUTA_QPDF` apunta a un binario inexistente) se saltan las 8 pruebas del PDF del libro que emiten o revisan con qpdf (`it.skipIf(!hayQpdf)`); el Excel, el permiso de emitir y los límites siguen corriendo. Sin cambios de producto.

- **Excel de Clientes, Proveedores y Categorías de proveedor (servidor).** Rutas `GET /terceros/clientes|proveedores/exportar|plantilla`,
  `POST …/importar?ensayo=` y lo mismo en `/proveedores/categorias`. Permisos `terceros.clientes.*`, `terceros.proveedores.*` y
  `terceros.categorias-de-proveedor.*` (`importar`, `exportar`); la migración `0008_permisos_de_excel` da importar a quien tenía
  `clientes.crear` / `proveedores.crear` y exportar a quien tenía `terceros.ver`, en roles y permisos directos. Cada fila entra por
  `RegistrarTercero` (aviso de parecidos incluido: una fila parecida a un tercero existente se rechaza, sin confirmar duplicado),
  con el papel de la hoja; sin contactos ni secciones de otros módulos. La categoría se escribe por nombre. Cliente: botones de Excel en las listas de Clientes, Proveedores y Categorías de proveedor (`AccionesDeIntercambio`, `VentanaDeImportacion`, `usarIntercambio`).
- **Corrección de la revisión del Excel de terceros.** La migración `0008_permisos_de_excel` da `importar` de clientes y proveedores solo a quien tiene el papel `.crear` **y** `terceros.crear` (en el mismo rol, o en el mismo usuario de la cuenta), como pide el formulario; antes un rol con solo `clientes.crear` podía crear terceros por Excel. HOJA-DE-RUTA al día y la prueba de exportar proveedores revisa el contenido. Pendiente (bajo): la columna «Activo» exporta el estado del tercero, no el del papel.
- **2026-11-18 (respuestas del usuario a la adenda de Multimoneda).** Solo las monedas activas con código del Banguat se
  cargan solas, en tres vueltas (06:00 dólar, 09:30 las demás, noche); el selector excluye DEG, bolívares retirados y colón
  salvadoreño; lo demás según el contador (detalle al final de la adenda en `docs/modulos/diseno-multimoneda.md`).
- **2026-11-18 — Pruebas del servidor en paralelo (infraestructura).** La suite (~540 archivos, ~4900 pruebas) tardaba 26–29 min porque
  `fileParallelism` estaba apagado desde el primer commit: todos los archivos compartían la base `arrancar_pruebas`. Ahora cada worker de
  Vitest usa **su propia base** `${BD_PRUEBAS}_${VITEST_POOL_ID}`. `globalSetup` (`servidor/src/pruebas-api/paralelo/preparar-bases-paralelas.ts`)
  crea las que falten clonándolas de `${BD_PRUEBAS}_plantilla` (migrada con el migrador real, que da los GRANT a `arrancar_app`); las bases
  se **conservan entre corridas** (borrarlas fuerza un checkpoint de PostgreSQL que con la máquina cargada tardó más de 10 minutos) y cada
  archivo las migra y limpia al empezar, como antes. `setupFiles` (`entorno-por-worker.ts`) fija por worker `DATABASE_URL`,
  `DATABASE_URL_PROPIETARIO`, `RUTA_ALMACENAMIENTO` (`almacenamiento-pruebas/worker-<n>`), `TMPDIR` propio (la prueba de qpdf cuenta archivos
  temporales) y `PGOPTIONS=-c synchronous_commit=off`. Workers: `VITEST_MAX_WORKERS`, por omisión la mitad de los núcleos con tope de 8.
  `BD_PRUEBAS` sigue siendo el prefijo propio de cada agente. Los tiempos de espera suben (`testTimeout` 30 s, `hookTimeout` 60 s) porque las
  pruebas de imágenes de 20000 x 20000 y de 20,000 documentos pasaban de 5 s al compartir CPU. Limpieza: `BD_PRUEBAS=<prefijo> npm run
  bd:limpiar-pruebas -w servidor` borra solo `<prefijo>_plantilla` y `<prefijo>_<número>`. No correr dos corridas con el mismo prefijo a la vez.
  Medido con 8 workers y la máquina compartida (carga de 17 a 25): 360 s, 382 s y 373 s en tres corridas seguidas, todas en verde (544 archivos,
  4910 pruebas), contra 26–29 min en serie.
- **2026-11-18 — Pruebas en paralelo, correcciones de la revisión.** El prefijo `BD_PRUEBAS` se valida (`validarPrefijoDeBases`: `^[a-z][a-z0-9_]{0,40}$`,
  distinto de `arrancar`, error si viene vacío) desde `nombres-de-bases.ts`, usado por el `globalSetup`, la configuración y el script de limpieza; este
  último ya no usa expresiones regulares en SQL: lista las bases y filtra en JavaScript (`esBaseDePruebasDelPrefijo`: prefijo exacto más `_plantilla` o
  `_` y solo dígitos), con los identificadores escapados. El número de bases sigue al `maxWorkers` que Vitest resuelve (`setup(proyecto)` lee
  `proyecto.config.maxWorkers`: sirven `--maxWorkers` (admite `50%`: `npm run probar -w servidor -- --maxWorkers=50%`) y `VITEST_MAX_WORKERS`, que solo acepta un número entero porque Vitest la lee con `parseInt` (`50%` daría 50 workers); ambas rutas rechazan lo que no sea un entero positivo con un error claro; `vitest.config.ts` solo fija el valor por omisión si no hay variable).
  `globalSetup` compara el historial de `drizzle.migraciones_<modulo>` de la plantilla y de cada base de worker con el código (`historial-de-migraciones.ts`:
  hash aplicado que ya no existe, o migración pendiente con fecha anterior a la última aplicada, que drizzle saltaría); si no concuerda, borra y vuelve a
  crear las bases del prefijo. `RUTA_ALMACENAMIENTO` es por base (`almacenamiento-pruebas/<base>`). Borrar bases puede tardar mucho con la máquina
  cargada (correr `bd:limpiar-pruebas` en segundo plano) y no deben correr dos suites con el mismo prefijo.
- **2026-11-18 (PC-1, plazo de crédito: cambiar el vencimiento).** `CambiarVencimiento` rechaza un cargo sin saldo (pagado,
  compensado o ajustado del todo) con `VencimientoDeCargoSaldado` (`vencimiento_de_cargo_saldado`, regla de negocio) y audita
  la acción nueva `cambiar_vencimiento` (recurso `cuentas-por-pagar.documentos`) en la misma transacción: `anterior` es la
  ficha como estaba más `vencimientoNuevo`. `puedeCambiarVencimiento` exige saldo del cargo mayor que cero
  (`saldoDelCargoCentavos`). El ajuste de la auditoría no pide migración (la columna `accion` no tiene restricción).
- **2026-11-18 (PC-2, plazo de crédito: plazo por omisión en la lectura).** `GET /api/cuentas-por-pagar/proveedores/:id/condiciones`
  suma `mesesPorOmision` (de la empresa activa, por `PlazoPorOmision`) para que el cliente escriba el plazo real (PC-3). Prueba
  de regresión de API: cambiar los días del proveedor no cambia el vencimiento de sus documentos ya recibidos ni la fecha de
  sus retenciones en Libro de compras. Pendiente: PC-3 (cliente), PC-4 y PC-5 (Excel), PC-6 (QA y documentos).
- **2026-11-18 (PC-3, plazo de crédito: cliente).** El texto del plazo y el campo de días usan `mesesPorOmision` («Un mes», «2 meses»,
  «De contado» con 0; en un proveedor nuevo, aún sin leer, el campo dice «Vacío = el plazo por omisión»). La sección de
  condiciones de Proveedores dice «Vale para los documentos que se reciban desde ahora; los ya recibidos conservan su
  vencimiento». En la ficha del documento, un cargo registrado o autorizado sin saldo muestra «Cambiar vencimiento»
  deshabilitado con su motivo visible; en lo demás el botón sigue oculto si el servidor no lo permite. Lógica pura con pruebas.
  Pendiente: PC-4 y PC-5 (Excel), PC-6 (QA y documentos).
- **2026-11-18 (aviso de pago por correo, paso 1: dominio del correo en core).** Contexto `core/correo` con
  `DireccionDeEnvio` (estricta: ASCII, `atext`, sin comas, comillas, `<>`, CR/LF ni bidi; dominio a punycode), saneado
  de asuntos, nombres y adjuntos, `PlantillaDeCorreo` (marcadores cerrados; uno desconocido es error) y el diseño HTML
  fijo y escapado, sin enlaces ni imágenes. Sin tablas ni migraciones. Diseño: `docs/modulos/diseno-aviso-de-pago-por-correo.md`.
- **2026-11-18 (aviso de pago por correo, paso 3: transporte y prueba).** `nodemailer` 10.6.0 fijo (trae sus propios
  tipos; `npm audit` sin avisos de nodemailer), puerto `TransporteDeCorreo` con `TransporteNodemailer` (un transporte
  agrupado, TLS 1.2 mínimo y certificado válido, sin registros, `envelope` explícito, adjuntos solo en memoria, errores
  reducidos a código) y el doble `TransporteEnMemoria`. Mailpit en `infra/docker-compose.dev.yml` (SMTP 1025, web 8025).
  `redact` de pino para contraseñas, `auth` y cookies (`registro-seguro.ts`). `EnviarPrueba` queda para el paso 2
  (necesita el servidor guardado). El transporte admite `seguridad: 'ninguna'` solo para Mailpit; la tabla de Soporte
  no deberá permitirla en producción.
- **2026-11-18 (aviso de pago por correo, correcciones de la revisión de los pasos 1 y 3).** Mailpit en v1.34.0 y
  publicado solo en `127.0.0.1`. El transporte fija tiempos de espera (conexión 15 s, saludo 15 s, DNS 10 s, socket
  60 s), siempre menores que el arriendo `bloqueado_hasta` de 5 minutos. `seguridad: 'ninguna'` lanza error en
  producción y nunca manda `auth`; el check de la tabla del paso 2 solo admite `tls_directo` y `starttls`. Los errores
  `EENVELOPE`/`EMESSAGE` son permanentes y los de TLS/certificado no gastan intento. El saneado quita caracteres de
  ancho cero y corta por puntos de código; la plantilla rechaza `{ marcador }` con espacios; la redacción de pino cubre
- **2026-11-18 (aviso de pago por correo, paso 7: Terceros).** Migración `0009_avisos_de_pago_en_contactos`:
  `terceros.contactos.recibe_avisos_de_pago boolean NOT NULL DEFAULT false` y el check `contactos_aviso_con_correo`.
  El dominio (`Contacto`) quita la marca si no hay correo y rechaza (`correo_de_contacto_no_sirve_para_avisos`) la marca
  cuando el correo no pasa `DireccionDeEnvio`; el DTO y la API (`recibeAvisosDePago`, falso por omisión) la llevan.
  Cliente: interruptor «Recibe avisos de pago» en la ventana de contacto y en el alta, deshabilitado con el motivo
  cuando falta el correo o no sirve (`avisos-de-pago.ts`), y etiqueta en la lista de contactos de la ficha. El Excel de
  Terceros no maneja contactos y no cambia.
  dos niveles y más nombres de secretos.
- **2026-11-18 (aviso de pago por correo, paso 2: servidor de correo de la instalación).** `CLAVE_SECRETOS` (32 bytes en
  base64, opcional; si llega mal formada la app no arranca) y `CLAVE_SECRETOS_ANTERIOR` para rotar;
  `CORREO_PERMITIR_RED_INTERNA` (solo desarrollo; se rechaza en producción). `CifradorAesGcm` (AES-256-GCM, IV de 12
  bytes, el contexto como AAD, versión de llave = 15 bits de su huella). Tabla `core.servidor_de_correo` (migración
  0025; una fila; sin `empresa_id` ni RLS; checks: solo 465 con `tls_directo` o 587 con `starttls`, **no admite
  `ninguna`**, no se activa sin contraseña). Rutas de Soporte (`soloSuperacceso`) `GET`/`PUT /api/soporte/correo/servidor`
  y `POST /api/soporte/correo/prueba` (`EnviarPrueba`, 5 por hora por usuario). La contraseña solo se escribe: la API
  devuelve `contrasenaConfigurada`; al cambiar servidor, puerto o usuario hay que escribirla otra vez (así no se
  desvía la guardada); el servidor no puede ser de la red interna (C12). Cada guardado y cada prueba van a
  `core.bitacora_superacceso` en la misma transacción, sin contraseña. Decisión: las rutas usan `/api/soporte/…` como
  dice el diseño y no `/api/plataforma/…` como las demás de Soporte. Pendiente: re-cifrar con la llave nueva al rotar
  (hoy ocurre al volver a escribir la contraseña) y cómo apunta el desarrollo a Mailpit (puerto 1025, sin cifrado),
  que la tabla no admite.
- **2026-11-18 (aviso de pago por correo, paso 4: bandeja de salida).** Migración 0026: `core.correos_salientes`,
  `core.destinatarios_de_correos` y `core.intentos_de_correos`, con RLS por empresa y **sin política de borrado** (la
  app solo lee, inserta y, en los correos, actualiza para cancelar o reintentar; destinatarios e intentos no se
  actualizan). Checks: asunto y nombre sin controles, estados, arriendo solo en `enviando`, cancelación completa,
  `ultimo_error_codigo` y `codigo` solo con forma de código (nunca el texto del servidor), máximo 8 intentos.
  Funciones `security definer` con `row_security = off` y `EXECUTE` solo para `arrancar_app`:
  `reservar_cupo_de_correo` (candado por cuenta con `pg_advisory_xact_lock`; la cuenta sale de `app.cuenta_id`, máximo 10
  direcciones, el cupo por destinatario no distingue mayúsculas), `tomar_correos_pendientes` (`FOR UPDATE SKIP LOCKED`,
  arriendo de 1 a 30 minutos, no toma nada con el servidor apagado, y un arriendo vencido que ya gastó los 8 intentos
  queda `fallido`), `resolver_correo` (esperas 1 min, 5 min, 30 min, 2 h, 12 h, 24 h, 24 h con ±20 % de azar; autenticación
  o sin servidor no gastan intento y esperan 15 min; el número del intento es seguido aunque se devuelva el contador) y
  `depurar_correos` (contenido a los `dias` ≥ 7, filas terminadas a los `meses` ≥ 60; borra la fila de `core.archivos`
  del adjunto y conserva su huella). Decisión: el índice del cupo por destinatario es sobre `lower(direccion)`. Pruebas
  de RLS (otra empresa, otra cuenta, sin `delete`, sin escribir intentos) y de cada función, incluida la concurrencia.
- **2026-11-18 (aviso de pago por correo, paso 5: encolar, trabajador y depuración).** Puerto público
  `BandejaDeSalida` (en `DependenciasCompartidas.bandeja`, junto a `documentos`) con `encolar(operador, mensaje)`:
  valida cada dirección con `DireccionDeEnvio`, junta repetidas, exige 1 a 10 destinatarios con al menos un «para», arma
  asunto y cuerpos con la plantilla (el módulo da la lista cerrada de marcadores del asunto y del mensaje, y los
  valores), cuenta cupos con `core.reservar_cupo_de_correo` (candado por cuenta; 429 `cupo_de_correos_agotado` con el
  tope que se pasó), guarda el PDF (solo PDF generado por la app, hasta 5 MB) con `DocumentosProtegidos.guardar` dueño
  `core.correos_salientes`, inserta el correo y sus destinatarios en la misma transacción y despierta al trabajador al
  confirmarse. `ProcesarBandeja` (iniciado en `principal.ts`, con SIGTERM: deja de tomar, espera el lote en curso hasta
  20 s y cierra el transporte) revisa cada 30 s y cuando lo despiertan, nunca corre dos lotes a la vez y sigue mientras
  los lotes salgan llenos (10 por lote, arriendo de 5 minutos). `EnviarLoteDeCorreos` toma el lote, envía con el
  transporte de la instalación (un solo transporte, que se rearma si Soporte cambia la conexión), lee el PDF del
  almacenamiento y anota cada resultado con `core.resolver_correo`; un `autenticacion` detiene el lote y lo que falta
  vuelve sin gastar intento, y pasados 3 minutos del lote lo que falta también vuelve (para no pasarse del arriendo).
  Fallos propios: PDF perdido = permanente `ADJUNTO`, dirección guardada inservible = permanente `DIRECCION`, error
  inesperado = temporal `ERROR_INTERNO`. Sin `CLAVE_SECRETOS` el trabajador no arranca y `principal.ts` lo dice.
  Depuración diaria (`DepurarCorreos`): contenido a los `core.correo.dias_de_conservacion_del_contenido` (30, de 7 a
  365) y filas terminadas a los `core.auditoria.meses_de_conservacion` (60); el archivo en disco del PDF lo quita la
  depuración de huérfanos al día siguiente. Variables nuevas, solo de instalación: `core.correo.tope_por_hora_por_cuenta`
  (100), `tope_por_dia_por_cuenta` (500), `tope_por_dia_por_destinatario` (20), `tope_por_hora_de_la_instalacion`
  (1,000) y `dias_de_conservacion_del_contenido` (30). Pruebas con el doble de transporte y fallos simulados, y de
  integración contra la base (encolar, deshacer, concurrencia de cupos, reintentos, arriendo vencido, depuración).
- **2026-11-18 (aviso de pago por correo, paso 6: eventos).** `BusEventos.suscribirSinRomper(evento, suscriptor,
  descripcion)` atrapa el fallo del suscriptor, lo registra (evento, quién y el error, nunca los datos) y deja seguir a
  los demás: así un fallo después de confirmar un pago no responde 500 ni se pierde la notificación al resto. Todo
  suscriptor con efectos de negocio (correo, Contabilidad) debe usarlo; `suscribir` queda para las pruebas.
  `aplicacion.ts` apunta el registro del bus a pino (`BusEventos.usarRegistro`). `cuentas-por-pagar.pago_registrado` y
  `pago_anulado` suman `cuentaId` y `usuarioId` (cambio aditivo del contrato, en `eventos-de-pagos.ts` y
  `cuentas-por-pagar.contratos.ts`); Cuentas por pagar los llena desde el operador del caso de uso (registrar, todas las
  formas, y anular). Sin migración.
- **2026-11-18 (correo, correcciones de la revisión de seguridad).** Rotación de la llave completada: si el secreto del
  servidor no se cifró con `CLAVE_SECRETOS`, `ProveedorDeTransporte` y `EnviarPrueba` lo vuelven a cifrar con la vigente
  (`recifrarSiHaceFalta`; `CifradorDeSecretos.esVigente`, `ServidorDeCorreoRepositorio.recifrar` con `update … where`
  de la versión y el IV viejos) y anotan `correo.servidor.recifrar` en `core.bitacora_superacceso` a nombre de quien
  guardó el servidor (sin contraseña). `EnviarLoteDeCorreos` registra por qué no hay transporte (no cuando solo falta
  configurar el servidor). Rangos 192.0.0.0/24 y 198.18.0.0/15 rechazados como destino. Prueba de rotación A, A+B, B.
  Pendientes de bajo riesgo: permisos por columnas y llaves compuestas en la 0026, señal de parada del lote, ficha del
  arriendo en `resolver_correo`, bitácora de pruebas fallidas, DNS al conectar, y plazo de los correos pendientes.
- **2026-11-18 (aviso de pago por correo, paso 8: historial y Soporte).** `core/correo` suma el historial de la empresa:
  `GET /api/correos` (filtros `desde`, `hasta`, `estado`, `tipo`, paginado), `GET /api/correos/:id`, `POST
  /api/correos/:id/cancelar` (solo pendientes, motivo de 1 a 300, auditoría `anular` sin el cuerpo) y `POST
  /api/correos/:id/reintentar` (solo fallidos con el contenido sin depurar; vuelve a `pendiente` con intentos en cero,
  vuelve a comprobar los cupos, auditoría `reabrir` y despierta al trabajador). El resumen nunca lleva el cuerpo ni el
  código técnico del error. Permisos nuevos de core, sin migración de permisos (nadie los tenía): `correos.ver`,
  `correos.cancelar`, `correos.reintentar` y `correo.servidor.gestionar` (`soloSuperacceso`; las rutas de Soporte siguen
  protegidas con `soloSuperacceso` porque sin empresa activa la sesión no trae permisos). `GET
  /api/soporte/correo/bandeja` da los conteos por estado de toda la instalación, el pendiente más antiguo y los últimos
  50 fallidos (empresa, tipo, código; nunca direcciones ni textos) con dos funciones `security definer` de solo lectura:
  migración 0027 de core (`core.resumen_de_la_bandeja` y `core.correos_fallidos_recientes`). Los errores de estado
  responden 409 (`correo_no_pendiente`, `correo_no_reintentable`, `correo_sin_contenido`). El puerto `HistorialDeCorreos`
  ya trae `deOrigen` y `cancelarPendientesDe`, que usará Cuentas por pagar (paso 10).
- **2026-11-18 (aviso de pago por correo, paso 9: PDF del comprobante).** Cuentas por pagar genera el comprobante como
  PDF con pdfkit (`infraestructura/pdf/`, puerto `GeneradorDePdfDelComprobante`, `nombreDelPdfDelComprobante`) sobre el
  mismo `ComprobanteDePagoDto` que imprime la pantalla: una hoja carta por rótulo («Original» y «Copia»), con más
  páginas si hay muchos documentos. Separa lo que dice (`contenidoDelComprobante`, función pura probada: título, anulado,
  datos, tablas por contraseña con la constancia de cada retención o «constancia por emitir», cheque posfechado, totales,
  leyendas y firmas) de cómo se dibuja. Siempre lleva la leyenda «no es un documento tributario» (se agrega si la lista
  del comprobante viniera sin ella). Textos del usuario saneados (controles, marcas de dirección, glifos que Noto Sans no
  tiene), sin enlaces, scripts ni archivos incrustados, una generación a la vez (`Semaforo`). El saneado y el pincel se
  repiten en el módulo (no se importa de Libro de compras). Sin migración.
- **2026-11-18 (aviso de pago por correo, paso 10: aviso en Cuentas por pagar).** Permiso nuevo
  `cuentas-por-pagar.pagos.enviar-aviso` (enviar, reenviar y cancelar un aviso pendiente; ver el estado va con
  `pagos.ver`), sin migración de permisos (nadie lo tenía). Variables `cuentas-por-pagar.avisos_de_pago.*` (instalación y
  empresa): `envio` (`manual` por omisión, pública), `asunto`, `mensaje`, `adjuntar_comprobante` y `copia_a_la_empresa`;
  el asunto no admite `{monto}` ni `{documentos}` y un marcador que no existe se rechaza al guardar. Rutas: `GET
  /cuentas-por-pagar/pagos/:id/aviso` (`pagos.ver`: destinatarios registrados con `utilizable`, `preseleccionado` y su
  motivo, copia a la empresa, vista previa, avisos enviados y por qué no se puede enviar), `POST …/aviso` (201,
  destinatarios por id de contacto o de proveedor, 1 a 10, nunca direcciones; límite de 20 por minuto por usuario) y
  `POST …/aviso/:correoId/cancelar`. Casos de uso `PrepararAvisoDePago`, `EnviarAvisoDePago`, `CancelarAvisoDePago` sobre
  un `ArmadorDelAviso` común; el PDF sale de `GeneradorPdfkitDelComprobante`. Preselección: los contactos con la marca y,
  si no hay, el correo principal. Suscriptores (con `suscribirSinRomper`): `pago_registrado` manda el aviso solo si la
  empresa lo pasó a `automatico` (a los preseleccionados, con la copia que diga la configuración; sin destinatario
  utilizable no hace nada) y `pago_anulado` cancela los avisos pendientes con el motivo «Pago anulado» (auditado). Para
  armar el operador de quien registró el pago sin petición, core/identidad suma `operadorDeUsuario`
  (`ResolverOperadorDeUsuario`: usuario activo, su acceso a la empresa y sus recursos de alcance). Terceros atiende la
  orden nueva `terceros.obtener_correos_de_proveedor` (correo principal y contactos con su marca). `BandejaDeSalida` suma
  `cancelarPendientesDe`, `cancelar` y `deRegistro`. Errores: 409 `aviso_no_disponible` (anulado, cuenta de apertura,
  sin correo), 400 `direccion_no_utilizable`, 404 si el destinatario no es del proveedor del pago o es de otra cuenta, 429
  `cupo_de_correos_agotado` y `demasiados_avisos_de_pago`. Sin migración en este paso.
- **2026-11-18 (correo, camino de desarrollo hacia Mailpit).** Variables de entorno `CORREO_DESARROLLO_SERVIDOR` y
  `CORREO_DESARROLLO_PUERTO` (1025 por omisión), solo para desarrollo: con ellas `FabricaDeTransporteNodemailer` ignora el
  servidor guardado y manda sin cifrado ni credenciales al Mailpit del `docker-compose.dev.yml` (bandeja en
  `http://localhost:8025`). La app no arranca en producción con `CORREO_DESARROLLO_SERVIDOR` (validación del entorno, que
  se vuelve a comprobar al crear la fábrica, y el rechazo de `seguridad: 'ninguna'` del transporte). Soporte igual debe
  guardar y activar un servidor cualquiera (la tabla exige 465/587 y contraseña) y hace falta `CLAVE_SECRETOS`: así se
  prueba de punta a punta, también el trabajador, sin tocar la función de la bandeja. Prueba contra un SMTP mínimo local.
- **2026-11-18 (aviso de pago por correo, paso 11: cliente, Soporte → Correo).** Pantalla `/plataforma/correo` (solo
  superacceso, menú Soporte): formulario del servidor SMTP (servidor, puerto y cifrado en una sola lista: 587 con STARTTLS
  o 465 con TLS directo, sin opción sin cifrado; usuario; contraseña de solo escritura, vacía conserva la guardada;
  remitente; interruptor de enviar correos), aviso rojo si falta `CLAVE_SECRETOS`, tarjeta de prueba (única pantalla
  donde se escribe una dirección; usa lo guardado) y tarjeta de la bandeja global (conteos por estado, pendiente más
  antiguo y fallidos recientes con empresa, tipo y código). Lógica pura en `composables/correo/servidor-de-correo.ts` con
  pruebas; servicio `correo-de-soporte.api.ts`. Sin cambios en el servidor.
- **2026-11-18 (aviso de pago por correo, paso 12: cliente, Correos enviados).** Pantalla `/correos` (Administración,
  permiso `correos.ver`): lista de tarjetas con filtros (desde, hasta, estado, tipo), paginada de 50 en 50, y la ficha en
  una ventana (a quién con el resultado de cada dirección, remitente, «Responder a», adjunto, el texto enviado o el
  aviso de que ya se depuró, y el motivo si se canceló). Desde la ficha, «Cancelar envío» (solo pendientes, pide el motivo;
  `correos.cancelar`) y «Reintentar» (solo fallidos con contenido, con confirmación; `correos.reintentar`). Un pendiente que
  ya falló dice «Pendiente: se reintentará». La lógica pura (`estado-del-correo.ts`, `filtro-de-correos.ts`) tiene
  pruebas; `usarCancelacionDeCorreo` y `usarReintentoDeCorreo` y la ventana de cancelación quedan para reusarse en la
  ficha del pago (paso 13). Sin Excel (es una bitácora). Sin cambios en el servidor.
- **2026-11-18 (aviso de pago por correo, paso 13: cliente, aviso en la ficha del pago).** La ficha del pago suma la sección
  «Aviso por correo»: cómo va el último («Sin aviso», «Pendiente», «No se pudo enviar; se reintentará», «Enviado el … a …»,
  «Falló; avise a soporte», «Cancelado»), la lista de envíos con «Cancelar» en los pendientes (pide el motivo, reusa la
  ventana de core) y el botón «Enviar aviso» / «Reenviar aviso» (`cuentas-por-pagar.pagos.enviar-aviso`). La ventana
  `VentanaDeAvisoDePago` ofrece solo los correos registrados del proveedor (los contactos con la marca vienen
  marcados; uno que no sirve para enviar sale sin poder marcarse y con su motivo), la casilla «Copia a la empresa» con
  la dirección, la vista previa del asunto y del mensaje, el nombre del PDF y el aviso de que lleva montos, NIT y
  retenciones. La solicitud lleva ids, nunca direcciones. Si el pago se anula con el aviso ya enviado, la sección
  recuerda avisar al proveedor. Lógica pura en `composables/pagos/aviso-de-pago.ts` con pruebas. En la pantalla de
  configuración, un texto largo (más de 80 caracteres por omisión, como el mensaje del aviso) se edita en varias líneas
  (ajuste menor de §13 del diseño). Pendiente menor: `avisos_de_pago.envio` se escribe a mano (`manual` o `automatico`).
- **2026-11-18 — Caja chica y Cuentas por liquidar, diseño corregido tras la revisión de 670b81a4 (solo docs).**
  `docs/modulos/diseno-caja-chica-y-cuentas-por-liquidar.md`: una sola regla de CC-f (A′) en §5.4 g, sin restos de
  «rechazar sin excepción» (§2.5, §5.4 a, §7.2, §9.3, §13, §15, V-3 y V-4): recibir nunca rechaza por retención; la
  factura con retención queda en la bandeja del destino (también la que viene de «Agregar factura» con referencia o de la
  bandeja de DTE del libro) y solo entra al fondo o al anticipo al **asignarla** con `…con-retencion` y motivo; quien
  autorizó es `asignado_por` (sin columna aparte: es el mismo acto) más una auditoría `autorizar`. El motivo no viaja en
  la orden del libro. Bancarización: Caja chica y Cuentas por liquidar suman `monto + monto_retenido` (§5.4 h). Paso
  nuevo **CC-1c / CL-1c** (§4.10, migraciones `0003`): `cuenta_id` con `deLaTransaccion.cuenta()` (con relleno desde
  `core.empresas` para las bases con filas), llave `(proveedor_id, cuenta_id)` a `terceros.proveedores` e índices, y el
  check del motivo solo con el documento asignado. Para el contador: V-12 (nota de crédito en la suma de bancarización) y
  V-13 (check opcional que prohíba retención en una nota de crédito). Pendiente P-CCL-7 (cuenta coherente con la empresa
  y beneficiario por cuenta).
- **2026-11-18 (CC-1c y CL-1c, datos):** migración `0003_cl1c_cuenta_y_motivo_al_asignar` en Caja chica y en Cuentas por
  liquidar: `cuenta_id` (no nula, `default` de la transacción, FK a `core.cuentas` on delete cascade) en
  `caja_chica.comprobantes` y `cuentas_por_liquidar.gastos`, rellenada a mano desde `core.empresas` antes de pedirla no
  nula (sirve en bases con filas); llave `(proveedor_id, cuenta_id)` a `terceros.proveedores` (el único
  `proveedores_id_cuenta_unico` ya existía: sin migración de Terceros); índices `(proveedor_id, cuenta_id)` parcial y
  `(cuenta_id)`; y el check del motivo solo con el documento asignado. No hay columna nueva de quién autorizó: es
  `asignado_por` (diseño §5.4 g). Pruebas de tablas: proveedor de otra cuenta rechazado en vales de gasto, gastos sin
  documento y documentos; retención en la bandeja sin motivo, asignada sin motivo y motivo sin retención. Sin migraciones
  del core ni de Bancos. Pendientes: los casos de uso y mapeadores no escriben `cuenta_id` (lo pone la transacción);
  la prueba de la migración sobre una base con filas no está automatizada.
- **2026-11-18** (CC-1c / CL-1c, cierre): las descripciones de `caja-chica.comprobantes.con-retencion` y
  `cuentas-por-liquidar.gastos.con-retencion` pasan a «Asignar a un fondo / a un anticipo un documento con retención
  (excepción)…», porque con CC-f = A′ registrar no pide el permiso, lo pide quien asigna. Solo texto, sin migración. Las
  migraciones `0003` con `cuenta_id`, la llave `(proveedor_id, cuenta_id)` y los checks ya estaban en el commit anterior.
- 2026-11-18 — **Excel de Empresas (exportar e importar)**: `GET /empresas/exportar`, `GET /empresas/plantilla` y
  `POST /empresas/importar` con los permisos `empresas.exportar` y `empresas.importar` (migración `0010` en `empresas`: quien
  tenía `empresas.editar` recibe exportar y quien tenía `empresas.crear` recibe importar, en roles y permisos directos).
  Columnas: nombre, NIT, dirección, teléfono, correo y activa (las del formulario de crear). Fuera quedan los datos fiscales
  (`secciones` de Libro de compras) y la fecha de inicio, que se completan en la ficha de la empresa, y las empresas
  existentes (importar solo crea, no actualiza). Cada fila pasa por `RegistrarEmpresa` (acceso del creador, tipos de
  localidad iniciales y avisos a los módulos). Para que fuera todo o nada con una empresa distinta por fila,
  `UnidadDeTrabajo` gana `ejecutarEnEmpresaNueva` (punto de guardado dentro de la transacción en curso, solo para la misma
  cuenta y usuario, que devuelve la empresa anterior al terminar); `RegistrarEmpresa` la usa en vez de `ejecutar`. Pruebas
  de API (ensayo, semilla, todo o nada, 403) y de la unidad de trabajo.
- 2026-11-18 — **Excel de Empresas en el cliente**: la lista de Empresas muestra `AccionesDeIntercambio` y
  `VentanaDeImportacion` con `empresas.importar` y `empresas.exportar`; al importar se recarga la lista y la sesión (para que
  el selector de empresa vea las nuevas).
- 2026-11-18 — **Selector de empresa del encabezado con buscador**: `SelectorEmpresa` usa `CampoSelector` (buscador
  desde 8 empresas, teclado y panel flotante que cabe en celular). Las opciones salen de `opcionesDeEmpresa` (lógica pura
  con pruebas): ordenadas por nombre y agrupadas por cuenta solo si hay más de una. El cambio sigue siendo
  `sesion.cambiarEmpresa` y llevar al inicio; elegir la empresa ya activa no hace nada.
- 2026-11-18 — **Acotar el cambio de empresa de la unidad de trabajo**: `ejecutarEnOtraEmpresa` pasa a ser
  `ejecutarEnEmpresaNueva`: solo acepta una empresa que no existe aún en `core.empresas` ni se abrió antes en la misma
  transacción (si no, lanza `EmpresaNoEsNueva`, con o sin acceso del usuario); mantiene misma cuenta y mismo usuario y
  devuelve la empresa anterior al salir (el punto de guardado deshace también las variables si el trabajo falla). Así ningún
  caso de uso puede saltar a una empresa existente. Pruebas: dos empresas en un libro (todo o nada) y rechazos. Además,
  `SelectorEmpresa` recupera la apariencia de marca con `CampoSelector variante="marca"` y el texto «Elija una empresa».
- **Revisión de seguridad de `ejecutarEnEmpresaNueva`:** (1) firma acotada `ejecutarEnEmpresaNueva(empresaId, trabajo)`: el
  contexto sale de la transacción en curso (`{ ...contexto, empresaId }`), así no se cambia de cuenta, usuario ni alcance;
  sin transacción falla (`RegistrarEmpresa` abre la suya con `ejecutar`). (2) La comprobación de que el id no existe
  consulta `core.empresas`, que hoy no tiene RLS; queda documentado en TSDoc y una prueba falla si alguien se la pone. Sin
  migración; la alternativa si algún día se le pone RLS es una función `security definer` `core.empresa_existe(uuid)`.
  (3) Al salir se exige que la empresa exista con la `cuenta_id` del contexto y `creado_en = now()` (inicio de la
  transacción; `marcasDeTiempo` usa `defaultNow()`), si no, `EmpresaNoEsNueva`. (4) Pruebas: empresa de otra cuenta, usuario
  con acceso real a una empresa existente, trabajo que no crea la empresa, que la crea en otra cuenta, y sin transacción.
- **Defensa en profundidad de `ejecutarEnEmpresaNueva`:** (1) se comprueba **antes** de cambiar `app.empresa_id`: quien
  llama inserta la empresa en `core.empresas` con la empresa de afuera (la tabla no tiene RLS) y el método exige que exista
  con ese id, la `cuenta_id` del contexto y `creado_en = now()`; si no, `EmpresaNoEsNueva` y nunca se trabaja en una empresa
  no probada. `RegistrarEmpresa` agrega la empresa afuera y siembra acceso, tipos de localidad y secciones adentro. Si
  `core.empresas` llega a tener RLS, la consulta debe ir por una función `security definer`. (2) `creado_en` lo pone la base
  (`defaultNow()`), amarrado con pruebas de la tabla y del mapeador. (3) Una segunda empresa nueva mientras otra sigue
  abierta en la misma transacción se rechaza con `EmpresaNuevaYaEnCurso` (prueba con llamadas en paralelo). (4) Los dobles
  `UnidadDeTrabajoEnMemoria` y `UnidadQueDeshace` fallan como el real: sin transacción abierta lanzan y rechazan un id repetido.
  (5) `aislar` y `ejecutarEnEmpresaNueva` recortan las tareas de `despuesDeConfirmar` y `siSeDeshace` registradas dentro de
  un punto de guardado que se deshace (no corren).
- **2026-11-18, corrección a lo anterior (5): las compensaciones de `siSeDeshace` no se descartan.** Al deshacerse un
  punto de guardado (`aislar`, `ejecutarEnEmpresaNueva`) solo se recortan las tareas de `despuesDeConfirmar`; las de
  `siSeDeshace` (borrar un archivo ya escrito, `GestorDeDocumentos`) se sacan de la lista y **corren en ese momento**,
  después del rollback del punto, con el mismo manejo de errores (registrar y seguir), y no vuelven a correr si luego se
  deshace toda la transacción. Antes el archivo quedaba huérfano en disco si la transacción de afuera confirmaba. Pruebas:
  unidad de trabajo (orden, una sola vez, fallo registrado) y de punta a punta con `GestorDeDocumentos`.

- **2026-11-18 — Dependencias: avisos de `npm audit`.** Antes: 25 (2 bajas, 21 moderadas, 2 altas: zod < 4.6.6 y vite
  8.3.0–8.3.2). Después: 13, todas moderadas y solo de desarrollo, ninguna alta. Subidas dentro de la misma versión mayor:
  zod 4.6.5 → 4.6.7 (`servidor`), vite 8.3.1 → 8.3.8 (`cliente`), y en el `package-lock.json` fastify 5.12.8, vitest 5.1.1
  (con `@vitest/mocker`), fast-uri 3.1.9/4.x, ip-address y serialize-javascript. Sin cambios de código: las notas de zod 4.6.x
  y vite 8.3.x son solo correcciones. `npm audit fix` y `npm update` fallan con un error del propio npm 10.9.9
  (`edgesOut`), así que se instaló zod y vite con `npm install <paquete>@<versión> -w <workspace>` y se re-resolvieron las
  demás quitando sus entradas del lock. **Pendientes (versión mayor, no se hizo):** `minimatch` 10.2.6 (por eslint 10 y
  typescript-eslint; el parche es 11.0.9, mayor) y sus dependientes `glob`/`@eslint/config-array`; `esbuild` 0.18 dentro de
  `@esbuild-kit` (de drizzle-kit; `audit fix --force` bajaría drizzle-kit a 0.18.1, no se hace). Ambos solo en desarrollo.
- **2026-11-18 — CP5-9b (cliente, efectivo y transitoria: R9, R10, R11 y conciliación al pie de R1).** Sin cambios de contrato en el
  servidor; solo se corrige el Excel: la columna «Forma» de R9 (y la de R6, que tenía el mismo defecto) sale con su nombre («Nota de
  débito ligada», «Efectivo»…) desde `dominio/nombres-de-formas.ts`, con prueba. Pantallas en `seccion: 'reportes'`: **Pagos en
  efectivo sobre el umbral** (R9, `reportes-de-control`; desde y hasta como mes de una lista de 60, máximo 48 con el error dicho antes de
  pedir; «Solo con efecto fiscal» sí por omisión; una tarjeta por proveedor y mes con sus pagos y cargos, marcas de IVA en riesgo y
  costo no deducible, «IVA no conocido», la excepción con su motivo; sección propia de documentos sobre el umbral con todos sus pagos
  por forma; sin tablas, así que no hay desplazamiento horizontal), **Retiros de efectivo por liquidar** (R10, filtros de corte y
  custodio, «de un mes anterior») y **Notas de débito sin aplicar** (R11, corte por omisión al fin del mes anterior, cuenta bancaria;
  el selector de cuentas se arma con las cuentas que ya trajo el reporte, sin importar Bancos). R10 y R11 son de `reportes-de-pagos`;
  tarjetas en celular y tabla en pantalla grande. R1 gana al pie «Conciliación con pagos por aplicar» (auxiliar − R11 = Proveedores
  neto) solo cuando el servidor la manda, con enlace a R11 al mismo corte (visible con el permiso de pagos). Los rótulos de saldo y de
  estado de pago no se tocaron (adenda del posfechado). Pendiente: los retiros no tienen pantalla propia en Cuentas por pagar, así que
  R10 muestra su número como texto.

- **2026-11-18 — Correcciones de la QA intermedia** (`informe-qa-intermedia-2026-11-18.md`). Corregidos: error 1 (el concepto guardado de una
  nota marcada o con concepto inactivo ya no se borra al abrir la corrección; las dos `it.fails` pasaron a `it`); 3 (R3 con rango
  inválido limpia el reporte y deja el mensaje junto al campo «Desde»); 4 («Mostrar anulados» se apaga y se deshabilita en «Para el
  proveedor»); 5 (R2 dice con palabras lo que filtra desde «Más filtros»); 6 (NIT de la empresa en el encabezado impreso, que llega
  en `empresa.nit` de la sesión, y sin «Emitido por» en «Para el proveedor»); 7 (Excel de R12 con columna Sección, filas `Total` y
  `Nota` —mes, filtros y leyenda— y el documento como en pantalla); 8 y 9 (`moduloDeOrigen` en el cheque de Bancos: el diálogo de
  anular avisa que también se anula el pago de Cuentas por pagar y la tarjeta dice el origen); 10 (`montoLegible` en
  `core/compartido/dominio`: «Q 12,360.00» y «-Q 16,010.00» en el saldo insuficiente y en los avisos de saldos de CP5); 11 (una sola
  entrada del menú a las constancias pendientes: la de Libro de compras); 12 (Estado de cuenta lee `desde`, `hasta` y `presentacion`
  del enlace; la lista de Cheques lee `cuentaBancariaId`, `estado`, `desde` y `hasta`, y su «Hasta» queda vacío para que entren los
  posfechados); 13 (aviso de saldos proyectados con un corte futuro en R1); 14 (la explicación de la tarjeta de la nota se lee
  completa: `DetalleDeRegistro.largo`); 16 (columna «Acciones» pegada al borde en Movimientos; los Excel de reportes llevan una sola
  hoja, sin «Instrucciones», con `soloExportar`; nombre del proveedor más grande que el NIT al imprimir R1). Parcial: error 15 (con
  Cuentas por pagar apagado la tarjeta ya no ofrece lo que el servidor rechazaría). **Pendientes:** 15 (nota ligada a un pago: Bancos
  no sabe que está ligada, hace falta decidir cómo se lo dice Cuentas por pagar; sigue el `it.fails` de la API), 2 (adenda en cola) y
  el formato «Q 1,000.00» en el resto de los mensajes del servidor (~56 usos de `quetzales()` y los de Libro de compras: cambia
  muchas pruebas de otros pasos).
- 2026-11-18 · QA intermedia, segunda ronda de correcciones. Se recortó el archivo de pruebas de saldos de Cuentas por pagar al
  límite de ESLint; el concepto de una nota guardada se conserva al cambiar el tipo solo si sigue siendo compatible; el NIT del
  encabezado de impresión sale con guion (`formatearNit`) también en el encabezado de `core` (Constancias pendientes); el error
  del rango del estado de cuenta ya no mezcla fallos del servidor con las fechas.
- **2026-11-18 — CP4-E5 (cliente, pagos en efectivo).** Sin servidor ni migración. **Retiros** (`/cuentas-por-pagar/retiros`,
  menú «Retiros de efectivo», Operación): lista «por liquidar» con filtros de estado, **fecha de corte** (el disponible es el de ese
  día), «solo los que aún tienen efectivo», total disponible, antigüedad del efectivo y el aviso de fin de mes del servidor;
  `VentanaDeRetiro` (cheque o retiro en ventanilla/cajero, chequera o cuenta con su siguiente cheque, monto, fecha no futura, custodio
  escrito o usuario de Arrancar —solo con `usuarios.ver`—, beneficiario por omisión el custodio y sin «al portador», «no negociable»
  encendido, boleta, ayuda IVE-BA-03, resumen para confirmar) que al registrar muestra los avisos de bancarización y de Bancos y lleva
  a «Pagar en efectivo»; `FichaDeRetiro` (datos, liquidación, anulación, pagos con enlace y «Imprimir los recibos»), `VentanaDeLiquidacion`
  (sobrante calculado; lo devuelto y el faltante se completan entre sí para que siempre cuadren; motivo del faltante; cuenta y boleta del
  depósito; aviso si liquida el custodio), reabrir y anular con `VentanaDeCambioDeRetiro` (resumen, motivo y fecha opcional del movimiento
  en Bancos). **Reparto** (`/cuentas-por-pagar/retiros/:id/pagar`; desde la contraseña, «Pagar en efectivo» lleva a
  `/cuentas-por-pagar/pagos/efectivo`, que escoge el retiro o pasa directo si hay uno solo): retiro con «Disponible» y «Quedará» en vivo
  (rojo si se pasa), «Agregar un proveedor» (selector por nombre, solo los que aún no están), una sección plegable por proveedor que
  **reutiliza `CargosDelPago`/`FilaDeCargoDelPago` de CP4-9** (cargos por contraseña, varias contraseñas, montos propuestos, diferencias
  de centavos), quién recibe, recibo del proveedor y fecha (una para todos, cambiable por proveedor), resumen de confirmación con una
  línea por proveedor y un solo «Registrar los pagos» (todo o nada; límites de 20 proveedores y 300 documentos revisados antes). Los
  errores del servidor (`pagos.<i>.…`) vuelven a su proveedor y a su documento. **Bancarización:** el cliente no adivina la regla ni el
  régimen; solo anticipa con un aviso neutro que lo del mes llega al umbral (`sumaDelMesAlProveedor` + el pago); si el servidor bloquea
  (`efectivo_sobre_el_umbral`), el proveedor muestra el texto del bloqueo y, con `pagos.efectivo-sin-bancarizar`, pide el motivo (se
  reenvía), y sin el permiso dice que lo pague con cheque. Al terminar: pagos con su número, «Imprimir los recibos» (`/pagos/recibos?pagos=id,id`,
  `RecibosDeEfectivo`: original y copia de cada recibo con `HojaDelComprobante`; el que falle no impide imprimir los demás) y «Repartir otra
  vez». `ComprobanteDePago` titula «Recibo» y explica que el original firmado se queda en la empresa; anular un pago en efectivo dice
  que el efectivo vuelve al retiro (sin fecha de inverso). Lógica pura con pruebas: `edicion-de-retiro`, `liquidacion`, `retiros`
  (lista, ficha y opciones), `reparto-de-efectivo` (totales, errores, cuerpo, errores del servidor, resumen), `recibos-de-efectivo`.
  Diferencias con el diseño: `GET /proveedores/:id/para-pagar` aún no devuelve `efectoFiscal` ni `sinDatosFiscales` (el diseño §7.5 lo
  prometía), por eso el bloqueo se atiende cuando el servidor lo dice y no se anticipa por régimen; el ensayo de la fecha en el reparto
  usa el mes de la fecha de cada proveedor solo al agregarlo. Pendiente: cotejar el texto de la ayuda IVE-BA-03 con la Ley contra el
  Lavado de Dinero (E-9) y la prueba de punta a punta en navegador (CP4-12).
- **2026-11-18 — CP4-E5, correcciones de la revisión (cliente).** «A nombre de» del cheque toma el nombre del usuario elegido
  como custodio (ya no valida el texto viejo del custodio). Los errores generales de un proveedor del reparto
  (`general`, `sinDatos`, p. ej. más de 100 documentos por pago, que ahora se avisa antes de enviar) se muestran en su
  proveedor. Quien puede pagar sin bancarizar ve el texto legal (E-5: art. 20 del Decreto 20-2006, ISR/IVA, rectificar
  según el art. 106 del Código Tributario) junto al bloqueo; el anticipo cubre la factura de Q30,000 o más pagada por
  partes y la suma del mes se vuelve a traer cuando la fecha cambia de mes. En la ficha del retiro solo el enlace depende
  de `pagos.ver` (la lista se ve con `retiros.ver`) y se avisa si hay más de 20 recibos. Pendiente: ocultar «Retirar
  efectivo» y «Pagar en efectivo» a quien no tiene `pagos.ver` (los medios salen de `GET /pagos/medios`).
- **2026-11-18 (EM-2, revisión de seguridad y decisión del usuario).** Cada subida del balance de apertura se audita con la
  acción `adjuntar` en `empresas.cargas-iniciales` (también con la carga cerrada) y se ve en el historial; exportar un cierre
  exige en el servidor `empresas.carga-inicial.exportar` **y** `.ver-cierres`. *Decisión del usuario:* la línea «Cerrada el …
  por …, con N diferencias» la ve quien ve la empresa; **el texto del motivo y el detalle piden `ver-cierres`**.
- **2026-11-18 (EM-2, correcciones de la revisión de seguridad, hecho).** M-1: cada subida del balance deja la entrada
  `adjuntar` (acción nueva de `AccionAuditada`; `anterior` lleva el balance como quedó) y el historial de la carga la
  muestra («Balance de apertura adjuntado», servidor y cliente). B-1: la firma `%PDF` se comprueba antes de `revisar`, sin
  pasar una foto por sharp; el tipo se sigue comprobando después. B-2: exportar un cierre exige `exportar` y `ver-cierres`
  en la ruta. Decisión del usuario: `CargaInicialDto.ultimoCierre` sale con `motivo` y `avisos` en `null` para quien no
  tiene `ver-cierres` (`http/carga-segun-permiso.ts`, aplicado en todo lo que devuelve la carga); la línea con las
  diferencias se sigue viendo y el cliente no muestra avisos ni motivo cuando no llegan. B-4: la prueba de cabeceras del
  balance comprueba `nosniff` y la CSP.

- **2026-11-18 · PC-4 (servidor): Excel «Plazos de proveedores».** `GET/POST /api/cuentas-por-pagar/condiciones/{exportar,plantilla,importar}`
  con `core/intercambio`, permisos `cuentas-por-pagar.condiciones.importar` (migración `0013`: quien tenía
  `proveedores.editar`) y `.exportar` (quien tenía `terceros.ver`), en `core.rol_permisos` y `core.usuario_permisos`.
  Columnas NIT, Proveedor, Días de crédito y Contar desde la recepción; la validación reutiliza el esquema de la sección
  del formulario. El proveedor se halla por NIT o, sin NIT, por nombre exacto y único en la cuenta (nombre repetido,
  proveedor inexistente y proveedor repetido en el archivo son errores de fila); nunca se crean proveedores. Días vacíos
  vuelven al plazo por omisión y «contar desde la recepción» vacío es No. Todo o nada, con ensayo.
- **2026-11-18 (PC-5, plazos de proveedores: cliente).** Página «Plazos de proveedores» en Administración de Cuentas por
  pagar (`/cuentas-por-pagar/plazos`, permiso `terceros.ver`): tarjetas de solo lectura con proveedor, NIT, días de crédito
  («De contado», «Plazo por omisión de la empresa») y desde cuándo corren, búsqueda por nombre o NIT sin tildes y estados vacíos
  distintos (sin proveedores / sin coincidencias). `AccionesDeIntercambio` y `VentanaDeImportacion` con
  `cuentas-por-pagar.condiciones.importar` y `.exportar`; el texto de la página manda a Proveedores para editar uno por uno.
  El servidor suma `GET /api/cuentas-por-pagar/condiciones` (lista de la cuenta, mismo caso de uso del Excel, permiso
  `terceros.ver`); sin migración. Lógica pura con pruebas.
- **2026-11-18 (respuestas del usuario).** *Posfechado, A.7:* «Disponible para pagar» en R1 es igual que en la ficha
  (deuda de los cargos menos lo comprometido; lo que está a favor en su columna). *Caja chica:* factura especial sin permiso
  de excepción; «pagó el total y no retuvo» se asigna por el total con cuenta por cobrar; check sin retención en notas de
  crédito; V-12 sin cambio. *RLS del núcleo:* todas las recomendaciones de `diseno-rls-de-core.md` (R-1 a R-3 ya, R-4
  después). Detalle al final de cada diseño.
- **2026-11-18, CP4-D1, D3 y D4 (servidor): deuda, comprometido y disponible.** En los DTO de operación (ficha y lista de
  documentos, resumen del proveedor, contraseña con su lista e impresión, cargos para pagar y para aplicar, proveedores por
  pagar, ficha del pago y comprobante) `saldo` es la **deuda** (la cifra de R1) y van al lado `comprometido`, `disponible` y
  `comprometidoHasta`; `vencido` cuenta lo comprometido (el proveedor trae además `vencidoComprometido` y hasta 10
  `posfechados`). `SaldoDelDocumento` pasa a `deudaCentavos`, `comprometidoCentavos` y `disponibleCentavos`; lo que limita un
  pago, una nota o un ajuste sigue usando lo disponible, así que la protección contra el doble pago no cambia. **Cinco
  estados de pago** (`pendiente`, `en_parte`, `comprometido_en_parte`, `comprometido`, `pagado`) en un solo lugar
  (`estadoDePagoDe`, `dominio/pagos.ts`) y una sola expresión de SQL (`expresionDeEstadoDePago`) para R2 y el filtro de la
  lista; R2 ya no dice «Pagado en parte» con Pagado 0.00. `puedeCambiarVencimiento` y `cambiar-vencimiento` miran la deuda:
  un cargo comprometido entero aún se debe y su plazo se puede corregir. Los pagos de la ficha traen `numeroDeCheque`. Sin
  migración. Pendiente: D5 a D7 (cliente), D6 servidor (`disponible` en R2 y R1, a la espera de la respuesta a A.7).
- **2026-11-18, CP4-D5 y D7 (cliente): deuda, comprometido y disponible.** La ficha del proveedor dice «Por pagar Q…, de lo cual
  comprometido con cheque N al dd/mm Q…, Disponible para pagar Q…» y lo vencido con su nota (lo comprometido vencido sigue siendo
  deuda hasta que el cheque se cobre; si el servidor mandó solo 10 cheques, lo avisa). Lista y ficha del documento: Saldo (la deuda),
  «Comprometido — cheque al dd/mm/aaaa» (con varios cheques, cuántos y la fecha del último) y Disponible, este último solo si hay
  algo comprometido. Cinco estados con etiqueta y color (nuevo «Comprometida en parte») y el filtro de Documentos por pagar con los
  cinco. La contraseña (cargos y totales) muestra lo comprometido y lo disponible. NuevoPago, el reparto de efectivo y la
  reaplicación proponen y limitan por lo **disponible**; el error dice cuánto está disponible y cuánto ya está comprometido; el
  selector de proveedor agrega «(disponible Q…)» solo si difiere. Lógica pura en `composables/comprometido.ts` con pruebas.
  Pendiente: D6 (R2 y R1 con `disponible`, a la espera de A.7) y los reportes que no se tocaron.

- **2026-11-18, correcciones de la revisión de posfechado.** R2 (cliente) acepta el quinto estado `comprometido_en_parte`
  (tipo compartido con Pagos, texto, tono y filtro). «Registrar pago» y «Pagar en efectivo» de la contraseña filtran los cargos por
  `disponible > 0` y no por `saldo` (la deuda). En el selector de Nuevo pago, `porPagar` suma la deuda de todos los cargos
  autorizados del proveedor y `disponible` solo los cargos con algo disponible (`having bool_or(disponible > 0)`). Quedan
  pendientes, por menores: unificar en `textos.ts` los nombres de estado, «comprometido con cheque N al dd/mm» en la contraseña,
  columnas Pagado y Comprometido en la contraseña impresa, y actualizar la adenda A.4 (`hechosDe` usa la deuda, a propósito).
- **2026-11-18 — BS-R1 (Bancos, segunda parte, servidor: reportes).** «Saldos por cuenta» a una fecha de corte (`GET /api/bancos/saldos-por-cuenta`, Excel, permisos nuevos `bancos.saldos-por-cuenta.ver` y `.exportar` con la migración `0035`): libros, posfechados, disponible sin sobregiro autorizado (N-1 opción a), partidas en tránsito a la fecha (también las de la apertura y los errores del banco), saldo según el banco, última conciliación autorizada y cuenta atrasada, totales de Bancos y Sobregiros sin compensar y la nota de fondos retenidos. El reporte de Movimientos gana `conciliadoEn` por fila (y columna en su Excel). Rendimiento medido con 100,000 movimientos (`explain analyze`). Detalle en `bancos.md`. Decisiones: solo una conciliación autorizada cuenta como «vista por el banco»; «atrasada» ignora los movimientos de la carga inicial.
- **2026-11-18 — BS-5 (Bancos, segunda parte, cliente: pantalla de saldos iniciales).** Páginas `SaldosIniciales` (`/bancos/saldos-iniciales`, Administración: estado de la carga con fechas de inicio y corte, recuadro «Antes de cerrar la carga» con los hallazgos, **Bancos y Sobregiros** sin total neto, una tarjeta por cuenta con su fórmula del cuadre y los dos `AccionesDeIntercambio`, el de importar solo con la carga abierta) y `FichaDeSaldoInicial` (`/:cuentaBancariaId`: cuadre en grande, registrar, corregir, separar un saldo «de antes» en partidas y eliminar; cinco grupos de partidas con agregar, corregir, eliminar y anular según lo que diga el servidor y el permiso; insignias Conciliado, Anulado, Antiguo y Revisar con el texto del aviso a la vista). Lógica pura con pruebas (`cuadre-de-saldo-inicial`, `edicion-de-partida`, `edicion-de-saldo-inicial`, `edicion-de-anulacion`, `grupos-de-partidas`, `avisos-de-partida`, `detalles-de-saldos-iniciales`, `detalles-de-partida`, `textos-de-apertura`). Los artículos de ley salen solo de `textos-de-apertura.ts`, según el dictamen del 2026-11-18 (508: «ya no está obligado a pagarlo»; 408 y 410: la deuda sigue pendiente; 501 en el posfechado). **Limpieza:** el cliente pasa a las rutas nuevas y deja de usar las marcadas «HEREDADO» (`GET ?cuentaBancariaId` y `/global/:id`); se borran `VentanaDeSaldoInicial`, `CamposDeSaldoInicial`, `usar-formulario-de-saldo-inicial`, `usar-eliminacion-de-saldo-inicial`, `usar-saldo-inicial`, `edicion-de-saldo-inicial` y el segundo Excel de la lista de cuentas; la ficha de la cuenta muestra un resumen de solo lectura con enlace. **Pendiente para BS-3:** borrar el servidor heredado (`saldos-globales.*`, `saldos-globales-heredados.ts`, `eliminar-saldo-global.ts`, `repositorio-de-saldos-globales.drizzle.ts`) ahora que ningún cliente lo usa, y el texto del aviso de cheque antiguo y del posfechado de `errores-de-apertura.ts` y `aviso-de-fondos-de-posfechados.ts` (el cliente ya muestra el del dictamen). «Anular» solo sale con `puedeAnular`, que llega siempre falso hasta BS-3; la ruta `POST …/partidas/:movimientoId/anular` la define BS-3. La evidencia es BS-9. Detalle en `bancos.md`.
- **2026-11-18 — BS-5, correcciones de la revisión.** El aviso `cheque_posfechado_sin_fondos` ya se muestra con el texto del dictamen (arts. 501 y 268, sin «proveedor» y con «puede ser estafa») desde `textos-de-apertura.ts`; antes salía el del servidor. Con esto es cierto que el cliente muestra el del dictamen también en el posfechado; el servidor (`aviso-de-fondos-de-posfechados.ts`) sigue con su texto viejo para Cuentas por pagar. En el error del banco la descripción ya no es obligatoria en pantalla (basta la referencia, como en el servidor).
- **2026-11-18 (Inventarios aprobado).** Todas las recomendaciones de `docs/modulos/diseno-inventarios.md` (detalle al
  final del diseño). El préstamo de herramientas pasa a Activos fijos (corrige PLAN §6). Orden: INV-3 (motor puro) ya;
  INV-0 después de que la 0038 de CCL entre al libro; luego INV-1, INV-2, INV-4…
- **2026-11-18 — INV-3 (Inventarios, motor de costeo puro).** `servidor/src/modulos/inventarios/dominio/costeo/` (sin módulo
  registrado, tablas ni migraciones): `escalas` (BigInt: cantidades en diezmilésimas, costos unitarios en millonésimas,
  dinero en centavos; redondeo al más cercano con la mitad alejándose de cero), `orden` (fecha, entradas, valores, salidas,
  secuencia), `promedio` y `peps` (`recalcularPromedio` y `recalcularPeps` recorren una secuencia desde el saldo o las
  capas anteriores al primer movimiento afectado; `ExistenciaNegativa` en cualquier punto), `cantidades-por-clave`
  (línea del tiempo por bodega y lote), `diferencias` (para `inventarios.costo_recalculado`), `reparto` (reparto con
  último renglón y absorción de costos adicionales y rebajas, el resto a resultados) y `sobrante` (promedio vigente o
  última entrada; el faltante es una salida más). Los ejemplos de §7.6 son pruebas (25 en total). Decisiones: un
  movimiento de valor en PEPS lleva `capaId` y falla con `capa_no_disponible` si la capa ya no tiene existencia; en
  promedio, la rebaja se limita con el valor que queda que pasa quien llama.
- **2026-11-18 (Activos fijos aprobado).** Todas las respuestas al final de `docs/modulos/diseno-activos-fijos.md`. Cambio
  respecto al diseño: **sin alcance por localidad** (AF-P2 = a). El arquitecto incorpora el cambio y los ajustes del contador
  (A1 a A3, V-2 a V-12, auditoría permanente) antes de AF-1.
- **2026-11-18 · CP4-D6 y D7 (reportes, adenda del posfechado, respuesta a A.7).** «Disponible para pagar» en R1 es igual que
  en la ficha del proveedor: total de cargos menos comprometido (`cifrasDto`); lo que está a favor va en su columna y no resta
  (en la QA intermedia: cargo 2,240, a favor 336, posfechado por el total da 0.00, ya no −336.00). R2 (`documentos`) trae
  `disponible` por fila, en el total y en el Excel («Disponible para pagar»), igual a saldo menos comprometido. Cliente: columna
  en la tabla y línea en la tarjeta de R2, resumen de arriba de R1 y R2 con la cifra y rótulo «Disponible para pagar» en la
  tabla de R1. Prueba de API de la QA intermedia: 0.00 en R1, R2 y ficha, y la invariante 3 de CP5 §2.5 (lo disponible de R2 con
  corte de hoy es el de la lista). Pendiente: el estado de cuenta del proveedor (`alCorte.disponible`) sigue siendo neto menos
  comprometido; la adenda no lo menciona.
- **2026-11-18 · CP4-D6, corrección de la revisión (disponible del deudor).** `cifrasDto` calcula `disponible` (cargos menos
  comprometido) también en el bloque de deudores y en `totales.deudores`, ya no va `null`: un proveedor con cargo 100 y a favor
  500 muestra 100.00 como su ficha, y lo a favor nunca resta (A.7). Excepción que queda: el proveedor con neto exactamente 0 sigue
  fuera de R1 sin «incluir sin saldo» (y entra en acreedores con la opción). Prueba nueva en `reportes-de-saldos.prueba.ts`.

- **2026-11-18, CCL-L1: referencia de destino en el libro.** `POST /libro-de-compras/documentos` acepta `referenciaDeDestino` (uuid, opcional) y el libro la pasa tal cual en `DocumentoParaDestino` a `<destino>.recibir_documento` (no la guarda ni la valida; sin migración). Ingreso de facturas lee `?referencia=&etiqueta=&volver=` (`referencia-de-destino.ts`: la referencia debe ser uuid y la vuelta una ruta interna); la etiqueta se muestra como «Destino: …», `volver` pone el enlace «Volver» y la referencia viaja en el cuerpo de registrar. Sin la referencia todo queda igual. Decisión: el evento `documento_registrado` no la lleva (solo la orden al destino).

- **2026-11-18, CCL-BZ: bancarización compartida (Libro de compras y Cuentas por pagar, servidor).** Libro de compras atiende la orden `libro-de-compras.evaluar_bancarizacion` (`EvaluarBancarizacion`): toma primero el bloqueo `libro-de-compras.bancarizacion:<empresa>:<proveedor>`, pregunta `libro-de-compras.pagado_al_proveedor_en_el_mes` con `preguntarATodos` (suma efectivo + bancarizado de lo que respondan), mira el efecto fiscal por documento (régimen de IVA copiado y ISR del período) o, en un saldo inicial, el `efectoDeSaldoInicial` que trae quien llama, y responde `libre | avisar | bloquear` con mensaje, efecto y lo pagado. La regla pura (`bancarizacion-en-efectivo.ts` y su prueba) se mudó de Cuentas por pagar al libro; el texto dice «Arrancar solo suma los pagos registrados en Arrancar» (también el del cliente de Cuentas por pagar). El umbral es ahora `libro-de-compras.bancarizacion.umbral` (instalación, Q30,000) y Cuentas por pagar lo lee de ahí; migración de datos `0038_bancarizacion_compartida` (custom, repetible) copia la fila de instalación de la clave vieja; **el JSON de instalación (`RUTA_CONFIG_INSTALACION`) no se migra: soporte debe renombrar la clave a mano.** Cuentas por pagar responde la pregunta con sus pagos vigentes del mes (`ResponderPagadoAlProveedor`; etiquetas «Recibo N/AAAA»), su `EvaluadorDeBancarizacion` llama la orden en vez de sumar y su bloqueo usa la clave nueva. Caja chica y Cuentas por liquidar todavía no responden: solo queda el contrato. Decisiones: el aviso de bancarización de los pagos con cheque, nota de débito o nota ligada (`avisosDeBancarizacion`, CP4) y el reporte R9 siguen contando solo Cuentas por pagar (R9 hasta P-CCL-3); la orden evalúa solo efectivo. Pruebas: las de CP4-E3 sin cambios; nueva API con un destino de prueba que responde y hace que un pago de Cuentas por pagar llegue al umbral.

- **2026-11-18, Activos fijos AF-0 (Libro de compras).** Un servicio puede ser activo fijo (AF-P5 = b, dictamen E1). Migración
  `0037_af_servicio_capitalizable`: se quitan los checks `lineas_de_documento_activo_fijo_es_bien` y
  `conceptos_de_gasto_activo_fijo_es_bien` y se agrega el único `lineas_de_documento_llave_unica (id, documento_id, empresa_id)`,
  destino de la llave compuesta de `activos_fijos.costos`. Se quitaron la regla del dominio del concepto y la del resolutor de
  líneas (combustible e IDP siguen exigiendo bien). `categoriaSql` manda a la casilla de activos solo `es_activo_fijo and tipo =
  'bien'`; el servicio capitalizado queda en servicios del SAT-2237. El análisis «Activos fijos comprados» muestra todos y suma la
  columna «Es un» (bien o servicio, también en el Excel). Cliente: ya no se fuerza «Bien» al marcar activo fijo y el texto es
  «Activo fijo (se capitaliza)».
- **2026-11-18 (respuestas del usuario).** Integración de Activos fijos e Inventarios aprobada (detalle al final de
  `diseno-integracion-activos-fijos-e-inventarios.md`): el stock de bienes de uso vive en Activos fijos. *AF-P22:* la lista
  de activos muestra el nombre de la localidad aunque el usuario no tenga acceso a ella (consulta de Empresas solo con id y
  nombre, revisada por seguridad). Validación del contador de Inventarios guardada en
  `dictamen-inventarios-validacion-2026-11-18.md` (V-2: la fórmula de absorción con promedio del diseño es incorrecta).
- **2026-11-19 — AF-1 (Activos fijos, servidor).** Esqueleto del módulo `activos-fijos` (`dependeDe: ['libro-de-compras']`), esquema
  `activos_fijos` con `clases` (único por nombre normalizado, `check` de inciso, porcentaje 0 a 100, terrenos en 0 % y sin vida útil,
  vida 1 a 1200 meses y residual 0 a 99.99) y `clases_por_concepto` (llaves compuestas con la empresa; la del concepto en cascada),
  ambas con RLS solo por empresa. Migraciones `0000_af1_clases` y `0001_af1_auditoria_permanente` (inserta en
  `core.recursos_de_auditoria_permanente` los seis recursos del diseño con la cita de los arts. 112 «A» y 47 del Código Tributario).
  Configuración del módulo: los diez topes de ley `activos-fijos.isr.maximo.<inciso>` (solo instalación) y `primer_mes`, `umbral`,
  `codigos.prefijo` (pública) y `meses_de_aviso`; el dominio rechaza el porcentaje sobre el tope (`clase_con_porcentaje_sobre_el_maximo`).
  Casos de uso: crear, editar (inactivar y reactivar con auditoría), eliminar (`clase_en_uso` si tiene conceptos ligados; los activos
  se suman en AF-2), listar con la **semilla** de 14 clases al abrir el catálogo vacío (el tope de la instalación recorta la sugerida),
  y los conceptos de gasto que proponen la clase (`GET` y `PUT /activos-fijos/clases/:id/conceptos`; un concepto propone una sola
  clase y lo que se quita o se mueve queda en la auditoría como `quitar`). Excel de clases con `core/intercambio`. Permisos de clases:
  `ver`, `crear`, `editar`, `eliminar`, `importar` y `exportar`. Sin pantallas (AF-1c). Decisiones: la semilla es perezosa y no
  puede estar en el alta de la empresa (los módulos no se importan entre sí); la ayuda de «Programas y licencias» (V-2) queda como
  constante de dominio para el cliente; el esqueleto del cliente queda vacío para AF-1c.
- **2026-11-19 — AF-1c (Activos fijos, cliente).** Catálogo «Clases de activos» (`/activos-fijos/clases`, menú Administración del módulo)
  generado con `npm run generar -- recurso activos-fijos/clase` y completado a mano: lista por nombre con tarjeta propia, ventana de
  alta y edición, Inactivar o Reactivar con confirmación, Eliminar con confirmación (el servidor responde `clase_en_uso` si tiene
  conceptos o activos) y Excel (importar y exportar, con sus permisos). Al elegir «Terrenos» el porcentaje queda en 0 y se quita la vida
  útil (campos de solo lectura, como exige el servidor); el valor residual nuevo empieza en 0; «Programas y licencias» muestra la ayuda
  V-2. Lógica pura con pruebas en `reglas-de-clase.ts`. Pendiente: la ventana de conceptos de gasto que proponen la clase
  (`GET` y `PUT /activos-fijos/clases/:id/conceptos`), que el plan no lista en AF-1c.

- **2026-11-18** (correo 8 a 13, revisión):
  - Anular un pago cancela también los avisos `enviando` y `fallido` (no solo `pendiente`), con auditoría y motivo «Pago
    anulado»; un `fallido` cancelado ya no se puede reintentar (409). La migración core `0031_cancelacion_durante_el_envio`
    cambia `core.resolver_correo`: si el correo se canceló mientras se enviaba, anota el intento y lo deja `cancelado` (no
    vuelve a `pendiente`). Se quita `bloqueado_hasta` al cancelar (restricción de la tabla).
  - Integración: las ramas `f43-1` y `f43-10` también crean una migración core 0027; quien se una después debe regenerar (Hecho: la bandeja para Soporte quedó en 0030 y la cancelación en 0031, tras la RLS 0027-0028 y Multimoneda 0029.)
    la suya con el número siguiente y rehacer `_journal.json`, el snapshot y el `prevId` (nunca juntar dos entradas idx 27).
  - `correo.servidor.gestionar` queda declarado sin que lo exija ninguna ruta (Soporte usa `soloSuperacceso`); anotado en el diseño.
- **2026-11-18, RLS del núcleo R-1 (privilegios y disparadores de `core`).** `core/base-datos/privilegios-restringidos.ts`
  (`RESTRICCIONES_DE_PRIVILEGIOS`) clasifica las 24 tablas de `core` y el migrador, en la misma consulta del `grant`
  general (`otorgarPermisosAplicacion`), quita a `arrancar_app` lo que nunca usa: `delete` de empresas, cuentas y usuarios;
  `update` de las tablas de solo agregar o borrar; `update` por columna en empresas, cuentas, usuarios, sesiones, roles y
  configuraciones; bitácora de superacceso y auditoría solo crecen; geografía y el catálogo de auditoría permanente sin
  escritura; monedas sin `delete`. Migración `0027_columnas_fijas_y_superacceso` (custom): `core.proteger_columnas()` en
  `empresas` (id, cuenta, creación, creador) y `roles` (id, cuenta, creación), que vale también para el dueño, y
  `core.proteger_superacceso()` en `usuarios` (la aplicación no crea ni promueve superacceso; la siembra de `supergod` usa
  `DATABASE_URL_PROPIETARIO`). Un `42501` por privilegio negado ya no es «no encontrado» sino fallo inesperado (solo el de
  RLS lo es). Las pruebas de auditoría que esperaban 0 filas ahora esperan `permission denied`. Prueba nueva
  `seguridad-de-core.prueba.ts` (tabla clasificada, RLS esperada, privilegios por tabla y columna, también tras migrar dos
  veces, y cada caso del diseño). R-2 y R-3 siguen.

- **2026-11-18, RLS del núcleo R-2 (alta con cuenta y usuario; andamios como dueño).** El alta de cuenta fija
  `app.cuenta_id` y `app.usuario_id` (sin empresa) al abrir su transacción: `TransaccionDeAlta.ejecutar(origen, trabajo)`
  recibe la cuenta nueva (el caso de uso la crea con `Cuenta.registrar` antes de abrirla) y el usuario de soporte, que
  sale de la sesión en el controlador (la siembra no tiene usuario). Arregla de paso que la empresa inicial y los roles del
  alta quedaban con `creado_por` nulo. Los andamios de pruebas que sembraban empresas y accesos con `bd` pasan a
  `core/base-datos/sembrado-de-prueba.soporte.ts` (`bdPropietario`, conexión del dueño): así no dependen de las
  variables de la transacción cuando R-3 active la RLS de escritura. Prueba nueva en `plataforma.api.prueba.ts`.

- **2026-11-18, RLS del núcleo R-3 (RLS de escritura por cuenta).** `base-datos/columnas.ts` suma
  `politicasDeEscrituraPorCuenta({ sinBorrar })` y `politicasDeEscrituraPorCuentaDe(padre, llave)`: lectura abierta
  (`leer_sin_filtro`) y `insert`/`update`/`delete` solo si `cuenta_id` (o el de su padre) es `app.cuenta_id`. Migración
  `0028_rls_de_escritura_de_core` (generada) en `empresas` (sin política de `delete`), `empresa_usuarios` (por
  `core.empresas`), `roles`, `rol_permisos` (por `core.roles`), `usuario_roles` y `usuario_permisos`. `cuentas`,
  `cuenta_modulos`, `usuarios`, `sesiones`, `configuraciones`, `bitacora_superacceso`, `feriados`, `monedas` y geografía
  siguen sin RLS (solo privilegios). Comentarios corregidos en `ejecutarEnEmpresaNueva`, `RegistrarEmpresa` y los
  repositorios. Pruebas: `rls-de-escritura-de-core.prueba.ts` (A no escribe en B y sí en A) y, en
  `unidad-de-trabajo-empresa-nueva`, la empresa creada en otra cuenta y la empresa vieja que intenta pasar por nueva
  ahora las rechaza la base. Suite completa del servidor sin fallos. **Quedan:** R-4 (RLS de lectura, con revisión de
  `seguridad`) y R-5 (CLAUDE.md y ARQUITECTURA.md); las tablas nuevas de `core` deben clasificarse en
  `RESTRICCIONES_DE_PRIVILEGIOS` (la prueba lo exige).

- **2026-11-19, RLS del núcleo R-4 y R-5 (lectura por cuenta de `core.empresas`; documentos).** Migración
  `core/0035_rls_de_lectura_de_empresas` (política generada `leer_en_la_cuenta` en lugar de `leer_sin_filtro`, y a mano las
  seis funciones `security definer` `empresa_de_la_sesion`, `empresas_del_usuario`, `todas_las_empresas`,
  `pertenencia_del_usuario`, `resumen_de_cuentas` y `nombres_de_empresas`, con `execute` solo para `arrancar_app`; el
  número 0035 deja la 0033 a Multimoneda y la 0034 a los cupos del correo, por tener el `when` más alto: al unir, su entrada del diario va con idx 35 y el `prevId` del snapshot 0035 apunta al del 0034 de cupos; unir en orden de `when`, porque el migrador de drizzle salta sin error una migración con `when` menor que el de la última aplicada). Adaptadores: `EmpresasDeLaSesionDrizzle` (sesión, cambio de
  empresa, superacceso), `ConsultasCuentasDrizzle` (conteo), `BitacoraDrizzle` (nombre de empresa) y
  `RepositorioUsuariosDrizzle.pertenenciaEn` reemplaza a `cuentasDe`, que decide `soloEnEstaCuenta` sin revelar las otras
  cuentas; `ListarUsuarios` corre en la unidad de trabajo. Pruebas: `rls-de-lectura-de-empresas.prueba.ts` (A no ve B ni con
  una unión sin filtro, sin variables no se ve nada, las seis funciones, usuario compartido entre A y B con
  `soloEnEstaCuenta = false`, funciones sin `execute` para `public`) y `usuario-de-la-cuenta.prueba.ts`; la prueba «core.empresas
  tiene la lectura abierta» pasa a «una empresa de otra cuenta no se ve ni pasa por nueva». R-5: `CLAUDE.md` (privilegios en
  el migrador, tablas de `core` con RLS de escritura y de lectura) y `docs/ARQUITECTURA.md` §4.1.1. Revisión de `seguridad`
  antes de unir (lo pide el diseño). Pendiente: `core.configuraciones` con RLS (P-4) y las dos notas de Multimoneda
  (auditoría de `EditarMoneda` en la cuenta de soporte y revisión de código por ediciones simultáneas).

- **2026-11-18, Multimoneda MM-1 (datos del núcleo).** Migración `core/0029_multimoneda` (generada, con la semilla y el
  disparador a mano): `core.monedas` suma `activa` (`default false`), `codigo_banguat` (único, con llave a
  `core.monedas_del_banguat`), `letras_singular` y `letras_plural` y los checks de dos decimales, letras completas y
  quetzal sin código; semilla de la adenda A.4 (GTQ y USD activos con sus letras, el USD con el código 2; las demás
  monedas del Banguat inactivas y sin código). Tablas nuevas `core.monedas_del_banguat` (con la semilla del 2),
  `core.tipos_de_cambio` (versiones inmutables, únicos y checks de §6.1 y A.5) y `core.consultas_al_banguat` (una fila
  por llamada). Helper `politicasDeSoloAgregarEnLaInstalacion()` (`insert` y `select` abiertos, sin `update` ni `delete`)
  y las tres tablas clasificadas en `RESTRICCIONES_DE_PRIVILEGIOS` (las dos de solo agregar, además, sin `update` ni
  `delete`). Disparador `core.monedas_codigo_banguat_estable` (`check_violation` con la restricción del mismo nombre).
  Objeto de valor `TipoDeCambio` (`core/compartido/dominio/tipo-de-cambio.ts`, entero escalado × 10⁸, redondeo desde la
  mitad, tope de `numeric(14,2)`). Pruebas: `multimoneda-de-core`, `tipos-de-cambio-de-core` y `tipo-de-cambio`.
  **Pendiente:** la comprobación C-1 con el Banguat real puede agregar monedas a la semilla (migración de datos aparte).

- **2026-11-18, Multimoneda MM-2 (contexto `core/monedas`).** Servicio `TiposDeCambio` (`aplicacion/tipos-de-cambio.ts`,
  instancia única `tiposDeCambio` en `monedas/contexto.ts`, como `calendarioLaboral`): `vigente` (exacto, anterior de hasta
  7 días con `motivoDelAnterior` `falta_publicacion` o `dia_sin_calculo`, futura solo si está publicada; el quetzal es 1;
  lanza `TipoDeCambioNoDisponible` con `{ moneda, fecha, ultimaFechaPublicada }`), `consultar` (lo mismo sin lanzar, con
  `utilizable`), `delCierre`, `serie` e `invalidar`; guarda en memoria lo leído y lee con la transacción en curso si la hay.
  Regla pura en `dominio/tipo-vigente.ts` (`clasificarTipo`, 7 días); el dólar publica todos los días y las demás monedas
  no se calculan en fin de semana ni asueto (`dia_sin_calculo`, sin confirmación). Casos de uso `ListarMonedas`,
  `ListarMonedasDelBanguat`, `EditarMoneda` (reglas de A.4 y A.9: código ofrecido, libre, sin otra serie, quetzal sin código y
  siempre activo, solo dos decimales; audita `inactivar`, `reactivar` y `corregir` al quitar o cambiar el código),
  `ConsultarTipoVigente`, `ListarSerieDeTipos`, `ListarVersionesDeTipo` y `RegistrarTipoDeCambio` (versión manual nueva,
  nunca edita). Rutas: `GET /api/monedas`, `GET /api/monedas/banguat`, `PATCH /api/monedas/:codigo`,
  `GET /api/tipos-de-cambio` (máx. 366 días), `GET …/vigente`, `GET …/:moneda/:fecha/versiones` y `POST /api/tipos-de-cambio`.
  Permisos `soloSuperacceso` `configuracion.monedas.editar` y `configuracion.tipos-de-cambio.crear` en el `modulo.ts` del
  core. `CODIGOS_DEL_BANGUAT_EXCLUIDOS` queda vacío hasta la comprobación C-1. **Quedan para MM-3b:** `POST …/cargar`,
  `GET …/consultas`, `POST /api/monedas/banguat/actualizar` y `GET …/muestra`, la carga automática (que debe llamar a
  `tiposDeCambio.invalidar()` al agregar versiones) y el uso de `ClienteBanguat`.
- **2026-11-18, Multimoneda: correcciones de la revisión de MM-1 y MM-2.** La serie `GET /api/tipos-de-cambio` ya no
  devuelve `motivo` ni `registradoPor` (solo `versiones` y `POST`, de soporte), con prueba de API. El servicio
  `TiposDeCambio` guarda lo leído 60 s y no guarda una lectura que empezó antes de `invalidar` (generación). El código del
  Banguat tiene tope de 32767 (400 en vez de 500). `arrancar_app` solo actualiza `activa`, `codigo_banguat` y las letras
  de `core.monedas`. Pendiente para R-4: la auditoría de `EditarMoneda` queda en la cuenta de la empresa activa de
  soporte, y la revisión del código por dos ediciones simultáneas sale como violación genérica de la base.

- **2026-11-18, Inventarios INV-0 e INV-0c (Libro de compras).** Migración `0039_inv_marca_de_inventario`:
  `es_inventario boolean not null default false` en `lineas_de_documento` y en `conceptos_de_gasto`, con los checks
  `*_inventario_es_bien` (no es inventario o es bien) y `*_un_solo_destino_del_costo` (no es activo fijo e inventario a la vez).
  La llave única de líneas ya la trajo la 0037 de AF-0. Dominio: el concepto rechaza los dos destinos y el inventario de
  servicio (`ConceptoDeGastoInvalido`); el resolutor de líneas hereda la marca del concepto (la línea puede cambiarla) y lanza
  `linea_con_dos_destinos_del_costo` o `inventario_no_es_bien`. Zod, DTO, Excel de conceptos (columna «Es inventario»), definición
  del generador y bandeja de DTE (`esInventario: null`) al día. SAT-2237 y libro sin cambio: una línea de inventario es una compra
  de bienes. Cliente: casilla «Inventario (entra a una bodega)» en la línea y en el concepto, excluyente con «Activo fijo»
  (`elegirDestinoDelCosto`, `elegirDestinoDelCostoDelConcepto`); marcar inventario fija el tipo en «Bien». No hay Excel de líneas del
  libro, así que no se agregó esa columna.
- **2026-11-18 — Correcciones de la QA de CP4-12 (Cuentas por pagar).** Errores medios del informe `informe-qa-cp4-12-2026-11-18.md`: (1) un cheque posfechado anulado ya no cuenta como comprometido en R1, R2 ni en cheques posfechados al corte de hoy: `pagoCuentaAlCorte` (`saldos-al-corte.sql.ts`) usa `fecha_de_anulacion` y, mientras esa fecha (la del cheque) sea posterior al corte, el día real de la anulación (`anulado_en`), así un corte pasado conserva su cifra; (2) la hoja de la contraseña muestra Pagado, Comprometido y Saldo, la lista «Cheque N al dd/mm/aaaa» (en vez de «Pago N: cheque al…») y el disponible; el comprobante agrega Comprometido y Disponible por documento cuando hay posfechados; (3) `pagos` y el reparto en efectivo topan `referencia` (100) y `observaciones` (500) en el esquema Zod: 400 por campo y no 500. Bajo 4: los cinco nombres de estado de pago son los mismos, en masculino, en la lista, la ficha, la contraseña y R2. Siguen abiertos 5 (origen en cheques caducos, `it.fails`), 6, 7, 8 y 9.
- **2026-11-18 (AFI-0, docs del arquitecto).** La integración aprobada quedó en los dos diseños. `diseno-activos-fijos.md`
  (marcado AFI): `activos.en_bodega` y `alta_conjunta_id`, `traslados.a_bodega`, tablas `divisiones` y `boletas_firmadas`,
  división en `costos` y `tramos`, `acumuladaAl`, capitalizar en N unidades con el sobrante en el último, «Disponible para
  uso» por lote, traslado y baja con cantidad parcial (**AF-P10 cambia**: división automática), cantidad esperada y
  encontrada en el inventario físico, tres reportes (existencias de bienes de uso, en bodega, responsiva), dos variables
  de empresa y la orden `activos-fijos.obtener_umbral_de_capitalizacion`; pasos AFI-1 a AFI-9 encajados en AF-n.
  **AF-P22 = b**: Empresas da `empresas.nombres_de_localidades` y `empresas.nombres_de_departamentos` (`security definer`,
  solo id, código, nombre y activo de la empresa de la transacción; §6.13), **para revisión de `seguridad`** antes del
  paso AF-P22 (antes de AF-2c). `diseno-inventarios.md`: validación del contador aplicada — V-2 factor exacto
  `Π(1 − q/C)` y recálculo de los repartos; V-1 rige el 1 de enero del año siguiente a la autorización, con recálculo si
  se registra tarde y meses abiertos; V-3 débito solo en `general`; V-4 correspondencia tipo → clase de la SAT y
  «tránsito» = compras sin recibir; V-5 sobrante a la última entrada con costo real; V-6 `error_de_registro` referido a
  la salida que corrige; V-8 (P-2 a) descartar quita la marca en el libro con la orden
  `libro-de-compras.cambiar_marca_de_inventario`; V-10 donación con su valor razonable en el evento; kardex por bodega con
  su propio saldo; traslados neutros para el costeo y devolución con PEPS sobre su capa. Abiertas: P-1, P-3, INV-P14 e
  INV-A16 (usuario) y VC-1 a VC-4 (contador).
- **2026-11-18 — INV-3 ajustado a la validación del contador.** El motor (`dominio/costeo/`) ahora: (1) absorbe costos
  adicionales y rebajas por sí mismo: con promedio, factor exacto `Π (1 − q_s / C_s)` como fracción de enteros
  (`factores.ts`) y `absorbido = round(parte × f)`, el resto a resultados; con PEPS, `restante / inicial` de la capa en
  esa posición (`absorcion.ts`); un movimiento de valor con `reparto` se recalcula solo al recorrer de nuevo, y
  `diferenciasDeReparto` da lo que va en `repartos` del evento `inventarios.costo_recalculado`; (2) traslados neutros
  (tipos `traslado_de_entrada` y `traslado_de_salida`: no cambian `C`, `V` ni capas, costo informativo; orden 0 en el
  destino y 2 en el origen); (3) devolución con PEPS sobre su propia capa y el resto de las siguientes al mismo costo
  (`devolucion-peps.ts`), con el residuo de una capa vaciada a resultados (VC-1); con promedio, al costo de su
  entrada; (4) sobrante: promedio con existencia, y si no la última entrada con costo real al costo ajustado
  (`ultima-entrada.ts`). Pruebas con los dos contraejemplos del contador. Decisiones: el recálculo desde un punto recibe
  los factores de las entradas anteriores en `estado.factores` (`entradasSeguidas`); una donación con costo mayor
  que cero cuenta como costo real.
- **2026-11-18 (CCL-B1, Bancos)**: migración `0036_caja_chica_y_cuentas_por_liquidar` (la `0035` ya la ocupaba
  `saldos_por_cuenta_permisos`): nueve conceptos de sistema de Caja chica y Cuentas por liquidar (clave puesta a
  «Fondo de caja chica» y «Reintegro de caja chica» sin clave; repetible). `ClaveDeConceptoDeSistema` y
  `CONCEPTOS_DE_SISTEMA` los incluyen (los dos sugeridos pasan a sistema). `CONCEPTOS_RESERVADOS_POR_MODULO`
  (`dominio/conceptos-reservados.ts`) generaliza P3: un concepto reservado se elige a mano en un cheque o una nota solo
  si su módulo no está activo; activo, `ConceptoReservadoPorSuModulo` (reemplaza a `PagoAProveedoresLoFijaCuentasPorPagar`;
  «Pago a proveedores» sigue solo en cheques porque en una nota es la marca de Cuentas por pagar). `ModulosDeOrigen`
  (`estaActivo(operador, modulo)` y `activos(operador)`) reemplaza a `CuentasPorPagarActivo`; `RevisorDeCambios` rechaza
  cualquier movimiento con origen en un módulo inactivo (`ModuloDeOrigenInactivo` con el nombre del módulo). Leyendas del
  flujo de efectivo de caja chica y de anticipos (`aplicacion/leyendas-del-flujo.ts`; varias se unen en una sola nota).
- **2026-11-18 (CCL-B1, correcciones de la revisión, Bancos)**: quien ya tiene un concepto reservado por un módulo lo
  conserva al corregir la nota (`exigirConceptoElegible` con `yaAsignado` no lo rechaza, esté o no activo el módulo;
  «Sin clasificar» sigue sin poder elegirse) y `DesmarcarNota` ahora pasa los módulos activos. Migración
  `0037_conceptos_reservados_por_nombre_normalizado`: repara la `0036` comparando con `core.nombre_normalizado` (como el
  índice único), alinea la clasificación de §3.2 a y reactiva al concepto que recibe la clave y también a los nueve que la `0036`
  ya había marcado por `lower(nombre)`, e inserta lo que falte; repetible. Corregir una nota a otro concepto reservado
  ahora pasa los módulos activos (como crear). Cliente: `liberarReservados` (`opciones-de-concepto.ts`) devuelve a los selectores de notas, cheques,
  posfechado, desmarcar y bandeja los conceptos reservados cuyo módulo no está activo. `docs/modulos/bancos.md` ya
  cita `concepto_reservado_por_su_modulo` y `ModulosDeOrigen`.
- **2026-11-18 — BS-6 (Bancos, segunda parte, cliente: otras pantallas).** Lo de la carga inicial se ve en las pantallas de siempre (§9.2, sin tocar `ConciliarCuenta.vue` ni la ventana de saldos iniciales): insignia y dato «Origen: Carga inicial» (`parteDeApertura`) en Cheques, ficha de chequera, notas, reporte de movimientos y cheques caducos (origen `apertura`); la chequera de apertura se lista aparte («De la carga inicial», sin «Disponibles» ni «Inactivar», `ListaDeTarjetasDeChequeras`); la nota de la carga inicial no se corrige aquí (va en Saldos iniciales). **Anular** sigue la regla del servidor (`puedeAnular`) y, si es de la carga inicial, la `VentanaDeMotivo` explica el inverso con la fecha de corte y el texto del dictamen (arts. 408 y 410: la deuda sigue; depósito: la comisión es aparte), con ayuda de fecha propia; la fecha de corte se pide una vez a Saldos iniciales y, si el usuario no puede verlos, el texto nombra el corte sin fecha. La anulación en lote de caducos avisa cuántos cheques marcados son de la carga inicial. Lógica con pruebas: `de-apertura`, `insignia-de-cheque`, `grupos-de-chequeras`, `cantidadDeApertura`. **Pendiente para el contador:** cotejar el texto de la anulación en lote (`textoDeAnulacionEnLoteDeApertura`), que reutiliza las citas del dictamen.
- **2026-11-18 — BS-6, correcciones de la revisión (cliente).** El cheque posfechado ya no se trata como partida de la
  carga inicial al anular (§5.3): `esDeApertura` lo excluye (la insignia «Carga inicial» de la tarjeta sigue con
  `parteDeApertura !== null`), la anulación en lote cuenta solo `origen === 'apertura'` y la fila de cheques caducos
  usa el mismo origen que la columna. `usarCorteDeApertura` comprueba `bancos.saldos-iniciales.ver` antes de pedir el
  corte. Se quita `insigniaConApertura` (código muerto). Sin cambios: lógica de notas de apertura (inofensiva).
- **2026-11-18 · BS-7 (cliente de Bancos, conciliación).** `ConciliarCuenta.vue` muestra el saldo inicial del banco
  rotulado en el cuadro («Saldo anterior del estado de cuenta» si el corte es fin de mes; «Saldo del banco al
  dd/mm/aaaa (carga inicial)» si no), la insignia «De la carga inicial» en partidas y candidatos, el grupo «Cheques con
  fecha posterior (posfechados)» con su aviso por cheque (marcables como cualquier candidato) y la partida «Cheques
  cobrados antes de su fecha» (resta; sale en pantalla e impresión solo si tiene partidas). `ListaDeConciliaciones` usa
  `periodoSiguiente` del servidor (se borra `periodo-propuesto.ts`); sin periodo no se ofrece «Nueva conciliación».
  Lógica pura con pruebas en `textos-de-carga-inicial.ts`.
- **2026-11-18 — BS-9 (Bancos, segunda parte, servidor: evidencia de la apertura).** `PUT`, `GET` y `DELETE /bancos/saldos-iniciales/:cuentaBancariaId/evidencia`: se sube y se quita con `.editar` y la carga abierta (cerrada: 422 `carga_inicial_cerrada`, y qpdf ni se llama), se abre con `.ver`; la subida va en tres tiempos como el estado de cuenta de H2b (qpdf fuera de la transacción, tope de subidas por minuto, huella del archivo recibido) y el archivo tiene como dueño `bancos.saldos-iniciales` (no se sirve por `/archivos/:id`). Reemplazar o quitar borra el archivo anterior y audita `quitar` con sus datos (tipo, tamaño, nombre y huella); eliminar el saldo inicial borra también el archivo. La ficha trae `evidencia` (sin ruta ni id) y el hallazgo `sin_evidencia` desaparece al subirla, porque ya salía de `evidencia_archivo_id`. Sin migración (la columna nació en la `0034`). Subir sin saldo inicial en la cuenta responde 404. Pendiente: el cliente (segundo commit de BS-9).
- **2026-11-18 — BS-9 (Bancos, segunda parte, cliente: evidencia de la apertura).** La ficha de la cuenta (`FichaDeSaldoInicial`) muestra la tarjeta `EvidenciaDeLaApertura` cuando la cuenta ya tiene saldo: «Último estado de cuenta o última conciliación del sistema anterior, opcional», con nombre, tipo, páginas, tamaño, quién y cuándo la subió, huella corta y enlace «Abrir en otra pestaña»; subir, reemplazar y quitar (con confirmación) solo con la carga abierta y el permiso `bancos.saldos-iniciales.editar`. Reutiliza los tipos y topes del estado de cuenta de H2b (`problemaDelArchivo`); la lógica pura está en `evidencia-de-apertura.ts` con prueba y el envío en `usar-evidencia-de-apertura.ts`. `ClienteHttp` gana `subirParaReemplazar` (multipart con `PUT`). Con esto el hallazgo `sin_evidencia` se resuelve desde la pantalla. BS-9 queda completo.
- **2026-11-18 · Bancos BS-R2 (cliente):** páginas «Saldos por cuenta» (`/bancos/saldos-por-cuenta`, `bancos.saldos-por-cuenta.ver`/`.exportar`) y
  «Estado de cuenta» (`/bancos/estado-de-cuenta`, `bancos.movimientos.ver`/`.exportar`), en el menú Reportes, con imprimir y exportar.
  Saldos: fecha de corte y cuenta, tarjeta por cuenta (libros, posfechados, disponible, en tránsito, saldo según el banco, última
  conciliación y «atrasada», «Fondos insuficientes para los posfechados», detalle desplegable de partidas), totales Bancos y Sobregiros sin
  compensar y la nota de fondos retenidos. Estado de cuenta: cuenta obligatoria (no pide nada hasta elegirla), encabezado con empresa,
  banco, cuenta, periodo y la leyenda «Documento interno, no sustituye el estado de cuenta del banco», saldo anterior, movimientos con
  «Conciliado en mm/aaaa» o «Sin conciliar», saldo final y totales por tipo. `FilaDelReporte` gana `conciliadoEn`. Pruebas de lógica pura.
- **2026-11-18 (IC-1 a IC-7, Bancos, servidor: impresión de cheques y comprobante de egreso)**: según
  `diseno-impresion-de-cheques.md`. Migración `0038_impresion_de_cheques` (la siguiente libre tras la `0037` de CCL-B1):
  `formatos_de_cheque` (por cuenta, RLS `politicaPorCuenta`), `impresiones_de_cheques` (solo agrega; un `original` por cheque),
  `chequeras.formato_de_cheque_id` y `plantilla_de_cheque` (checks de uno solo y de apertura sin formato), `cheques.impreso_en`,
  causas `inutilizado` y `extraviado` (y `cheques_inutilizado_sin_movimiento`) y `movimientos.para_abono_en_cuenta`
  (solo cheques); permisos de §7 repartidos en `rol_permisos` y `usuario_permisos`; variable `bancos.cheques.lugar_de_emision`.
  Dominio: cuatro plantillas de fábrica con medidas aproximadas, `armarCheque` (fecha en texto y en casillas, relleno con
  asteriscos del beneficiario, de la cifra y de las letras en dos renglones, «NO NEGOCIABLE» y «PARA ABONO EN CUENTA» con sus
  avisos); `montoEnLetras` sin cambios (pruebas de 21, 21,000, 1,000,001, 1,500,000 y el máximo de `numeric(14,2)`: todas daban
  lo esperado). Aplicación: catálogo de formatos, prueba de alineación (`probado_en` se pierde al cambiar la base o los
  ajustes), formato por chequera (la nueva toma el de la última de su cuenta), vista previa, imprimir (lote de hasta 50 de
  una chequera, todo o nada), reimprimir con motivo, historia, bloqueo del blanqueo de un cheque impreso, corregir las
  condiciones de un cheque sin imprimir (`PATCH /bancos/cheques/:id/condiciones`), pasar a otro formulario (auditoría
  `inutilizar`) y anular como extraviado (con su aviso al banco), reporte de correlativos por chequera con su Excel.
  Cuentas por pagar atiende la orden `cuentas-por-pagar.detalle_para_comprobante_de_egreso` (pago, documentos, retenciones
  con constancia y total retenido). Decisiones: (1) el esquema Zod estricto del formato vive en `aplicacion/` y no en el
  dominio (ESLint prohíbe `zod` en el dominio); el dominio solo tiene los tipos; (2) las llaves del JSON de formatos van en
  camelCase (`anchoMm`, `montoEnLetras`); (3) `DELETE /bancos/formatos-de-cheque/:id` pide `motivo` (como conceptos); (4) las dos
  confirmaciones de custodia van en el `anterior` de la auditoría `inutilizar` (`pasoAOtroFormulario`), porque la auditoría no
  tiene columna de detalle; (5) al pasar el pago a otro formulario, la referencia automática («Cheque 5») toma el número
  nuevo y una escrita a mano no se toca; (6) `core/intercambio` gana `params` en `rutasDeIntercambio` para exportar un
  reporte cuya ruta lleva parámetros; (7) el comprobante sin detalle de origen dice «Pago de Cuentas por pagar»; (8) los
  «anulados» del resumen de correlativos no incluyen a los inutilizados (van aparte, así la suma da el total del rango).
- **2026-11-18 (IC-8 a IC-10, Bancos, cliente: impresión de cheques)**: según `diseno-impresion-de-cheques.md` §9 y §12.
  **Formatos (IC-8)**: Administración → «Formatos de cheque» (lista, ventana ancha con esquema a escala de los campos,
  modo de fecha texto o casillas, «Ya viene impreso en el formulario» en las dos leyendas, plantillas de fábrica como
  punto de partida), página de prueba de alineación (`/bancos/formatos-de-cheque/prueba?formato=<id>|plantilla=<clave>`,
  regla en milímetros y cruz en el origen, «La prueba quedó alineada» solo tras imprimir) y «Formato de impresión» en cada
  chequera (formato de la cuenta o plantilla de fábrica). **Imprimir (IC-9)**: página `/bancos/cheques/imprimir?ids=…`
  con `@page` del tamaño del papel del formato y campos en milímetros (`HojaDeCheque`), la vista previa no cambia nada y
  «Imprimir» registra y abre el diálogo; lote por selección en la lista (una chequera, hasta 50, orden de número, barra fija
  con resumen y aviso de huecos), «Reimprimir» (motivo y «Incluir el cheque»), historia de impresiones, «Pasar a otro
  formulario» (dos confirmaciones) o «Anular como extraviado», casillas «No negociable» y «Para abono en cuenta» en Bancos
  y en pagos y retiros de Cuentas por pagar (componente común `CondicionesDelCheque`), y enlace «Imprimir el cheque» tras
  emitir. **Reporte (IC-10)**: Reportes → «Correlativos de cheques» (resumen, detalle por número, filtro por estado,
  imprimir con el cuadro de «Conteo físico del papel en blanco» y Excel). Decisiones: (1) en el servidor, aditivas, el
  listado y la chequera de un cheque traen `puedeImprimir`, `puedeReimprimir` y `puedePasarAOtroFormulario` (el cliente no
  adivina reglas), el listado trae `chequeraId` y la vista de impresión trae `zonaDelComprobante`; (2) los ajustes de un formato
  que se guardan son solo la diferencia con la plantilla (si cambia el modo de la fecha, la fecha va completa); (3) cuando el
  formato no reserva zona para el comprobante, la pantalla ofrece dos botones (cheques / comprobantes en carta) porque un
  mismo trabajo de impresión no mezcla tamaños de papel; (4) imprimir de nuevo un cheque ya impreso desde la vista previa
  no se permite: obliga a «Reimprimir» (motivo y auditoría); la reimpresión ya registrada pasa a la pantalla de impresión en
  memoria; (5) «¿Dónde está el formulario?» se pide con dos opciones y no con una casilla de custodia premarcada; (6) la capa
  de avisos gana un enlace opcional (`EnlaceDeAviso`); (7) en Cuentas por pagar el enlace «Imprimir el cheque» lleva a la lista
  de cheques de la cuenta (la respuesta del pago no trae el id del cheque). Pendiente: IC-11 (QA en Chrome, Edge y Firefox, con
  papel real).
- **2026-11-18 — IC-9, correcciones de la revisión (pasar a otro formulario y extraviado):** (1) el destino de «Pasar a otro
  formulario» ya incluye los cheques disponibles de todas las chequeras activas de la misma cuenta bancaria (antes solo la del
  cheque, y el último papel de una chequera no tenía destino); el servidor sigue validando; (2) el servidor agrega
  `puedeDeclararExtraviado` (emitido en Arrancar e impreso, aunque su mes esté conciliado) aparte de `puedePasarAOtroFormulario`
  (que sigue exigiendo el movimiento limpio); la ventana se abre solo con la opción de extraviado cuando no se puede pasar, y el
  botón de la tarjeta dice «Papel extraviado». Sin migraciones.
- **2026-11-19 — AF-2 con AFI-1 y AF-P22 (Activos fijos y Empresas, servidor).** Tablas `activos_fijos.activos` (con ocioso y
  su motivo, matrícula y catastro, `en_bodega`, `alta_conjunta_id` e índices de §5.3) y `traslados` (fila del alta, `a_bodega`,
  boleta y anulación completas), migración `0002_af2_activos_y_traslados`; RLS solo por empresa (AF-P2 a), con prueba de aislamiento
  entre dos empresas de la misma cuenta. Casos de uso: alta manual sin costos (un activo del balance nace `en_construccion`; un bien
  de control o de terceros, `en_uso`; código propuesto con el correlativo `activos-fijos.activos` y el prefijo de la empresa),
  editar (clase, padre, cantidad, origen y fecha solo en construcción; matrícula y catastro mientras no haya libros), marcar y quitar
  ocioso (con motivo, `corregir` en la auditoría), eliminar (sin traslados ni componentes; `eliminar` en la auditoría), listar con
  filtros, ficha con el historial de ubicación y ubicaciones activas. La fecha de adquisición se compara con la fecha de inicio de
  la empresa por el mediador (`empresas.obtener_carga_inicial`). **AF-P22 b:** migración de Empresas `0013_nombres_de_ubicaciones`
  con `empresas.nombres_de_localidades(uuid[])` y `empresas.nombres_de_departamentos(uuid[])` (`security definer`, `search_path` fijo,
  solo la empresa de la transacción, `grant` solo a `arrancar_app`), **marcada para revisión de `seguridad`**; el nombre de la
  localidad y el departamento sale siempre de ellas. Decisiones: `GET /activos-fijos/ubicaciones` exige `activos.ver` (los permisos
  de traslados e inventarios llegan en pasos posteriores); sin `include` en `activos_existencias_idx` (drizzle no lo soporta aún);
  cambiar el tipo de registro no se permite al editar; el candado compartido del cierre y la regla de mes abierto entran con AF-5.
  Eliminar una clase ahora también revisa que no tenga activos.
- **2026-11-19 — AF-2c (Activos fijos, cliente).** Pantallas de activos en la sección Operación: lista con tarjetas y etiquetas
  («En construcción o en tránsito», «Ocioso», «En bodega», «De terceros», «Control», «Dado de baja») y filtros (texto con pausa al
  escribir, estado, tipo, clase y marca ocioso o en bodega), ficha con los datos (`DatosDelRegistro`) y el historial de ubicación
  (alta y traslados), y alta manual en página completa con `CamposDeActivo` (tipo de registro, clase, componente de, procedencia,
  matrícula y catastro solo en edificios, valor como ganado común solo en reproductores, ubicación con localidades y
  departamentos de `GET /activos-fijos/ubicaciones`, responsable, bodega y datos del bien). El nombre de la localidad se muestra
  siempre (AF-P22 b). Lógica pura con pruebas en `edicion-de-activo.ts`, `etiquetas-de-activo.ts` y `filtros-de-activos.ts`.
  Pendiente: editar, marcar ocioso y eliminar desde la ficha (el servidor ya los tiene) y las etiquetas «Depreciado contable» y
  «Depreciado fiscal», que dependen de las cuotas (AF-5).
- **2026-11-19 — Correcciones de la revisión de AF-2 (Activos fijos, servidor).** Editar un activo ya no exige clase activa si la
  clase no cambia (inactivar una clase no bloquea corregir sus activos). El código propuesto usa siempre el mismo contador
  (fecha fija), sin depender del reinicio anual ni de la fecha de adquisición; si no halla uno libre lanza
  `CodigoNoDisponible` (regla de negocio, no 500). La fecha de adquisición futura se rechaza. `marcarOcioso` sobre uno ya ocioso
  y `quitarOcioso` sobre uno que no lo es se rechazan. Quedan pendientes los bajos de cliente (casilla de bodega, mover
  `fechaDeHoyEn` a core, permisos de los selectores) y del índice `include` y el check de `recibido_por`.
- **2026-11-19 — INV-1 (Inventarios, servidor).** Esqueleto del módulo `inventarios` (`dependeDe: ['libro-de-compras']`),
  esquema `inventarios` con `unidades` (magnitud y factor a libra, galón, metro o metro cuadrado), `categorias`, `articulos`
  (tipo de inventario de la SAT según V-4, llaves compuestas con la empresa a categoría, unidad base y concepto de gasto del
  Libro de compras, únicos por código, nombre y código de barras), `conversiones` y `lotes`; todas con RLS solo por empresa.
  Migraciones `0000_inv1_catalogos`, `0001_inv1_auditoria_permanente` (`inventarios.metodos-de-costeo`, `.cierres` y
  `.ajustes` en `core.recursos_de_auditoria_permanente`, con ISR art. 41 y Código Tributario arts. 47 y 112) y
  `0002_inv1_busqueda_de_articulos` (índice `pg_trgm`). Semilla perezosa de 17 unidades al abrir el catálogo vacío. Casos de
  uso: CRUD de los tres catálogos con inactivar y eliminar auditados (la unidad o categoría en uso no se elimina), conversiones
  (`GET` y `PUT /inventarios/articulos/:id/conversiones`, lo que se quita queda en la auditoría), lotes (`GET` y `POST
  …/lotes`) y código propuesto (`GET /inventarios/articulos/codigo-propuesto`, prefijo `inventarios.codigos.prefijo` y
  correlativo). Las ocho variables de configuración de §10.4 (solo empresa e instalación). Excel de los tres catálogos
  (el artículo con categoría, unidad base y concepto de gasto por nombre). Decisiones: INV-1 lleva el catálogo en
  `0000` y la auditoría permanente en `0001` (el diseño las juntaba), como AF-1; eliminar un artículo se lleva sus
  conversiones y lotes y INV-4 agrega la guardia de movimientos; la unidad base y `maneja_lotes` no se bloquean todavía
  (no hay movimientos); no hay búsqueda por texto en la lista (solo el índice). Sin pantallas (INV-1c).
- **2026-11-19 — INV-1c (Inventarios, cliente).** Catálogos «Unidades de medida», «Categorías» y «Artículos» del módulo
  `inventarios`, generados con `npm run generar -- recurso inventarios/<entidad>` (definiciones en
  `generador/definiciones/inventarios/`) y completados a mano: Inactivar o Reactivar y Eliminar con confirmación y aviso
  (composable `usarAccionesDeCatalogo` y `TarjetaDeCatalogo` compartidos por los tres), Excel (importar y exportar con sus
  permisos), el factor de la unidad solo para masa, volumen, longitud y superficie, y en el artículo: búsqueda en la lista,
  código propuesto con el prefijo de la empresa, tipo de inventario que sigue a la categoría, lotes y vencimiento
  coherentes, concepto de gasto del Libro de compras (por el endpoint de Inventarios), ficha con las **conversiones**
  (ventana con la «para compras») y los **lotes** (ventana de alta). Lógica pura con pruebas (`edicion-de-*`,
  `reglas-de-articulo`, `textos-de-catalogo`, `cantidades`, `opciones-de-referencias`). Pendiente: la ficha sin kardex hasta
  INV-4c; las bodegas y su asignación son de INV-2c.
- 2026-11-18 — **INV-1, correcciones de revisión**: el código propuesto del artículo usa una fecha fija para que el correlativo no se reinicie por año aunque la empresa reinicie los suyos, y si no hay código libre responde el error esperado `sin_codigo_libre` (antes un 500). Los conceptos que ofrece el artículo son solo activos y que no sean de activo fijo. Pendientes bajos: conversiones con unidad inactiva, formato de factores, Docena y coherencia de lotes al llegar el kardex (INV-4).
- **2026-11-18, Multimoneda MM-3b (carga automática con tablas).** En `core/monedas`: bitácora por llamada
  (`CargasDeTiposDrizzle.guardar` deja la fila de `core.consultas_al_banguat` y los tipos nuevos en una sola transacción, sin
  duplicar ni reemplazar), candado de una sola carga (`CerrojoDeCargaPostgres`, `pg_try_advisory_lock` con la clave
  7301913002), `vueltaQueToca` (función pura del dominio, en la hora de `core.regional.zona_horaria` de la instalación:
  06:00 el dólar con reintentos a las 06:30, 07:00, 08:00, 09:30, 11:00, 13:00, 16:00 y 20:00 mientras falte, 09:30 las demás
  y 21:00 la noche, que adelanta el dólar de mañana y pide una vez las que aún no tienen el de hoy), `ConsultarAlBanguat` (una
  llamada: valida, compara con el valor anterior y deja la constancia; solo el dólar usa `FuenteConReintentos`),
  `VueltasDeCarga`, `CargarTiposDeCambio` (`siTocaAhora`, `alArrancar`, `cargarAhora`), `ActualizarMonedasDelBanguat`
  (la lista no se toca si viene vacía o con error) y `evaluarVariaciones` (más de 25 % en una moneda sin banda: no se guarda,
  `variacion_excesiva`; más de 3 %: se guarda con aviso en el detalle). **Solo se cargan las monedas activas con código** (la
  respuesta del usuario a D-1, que reemplaza a «todas con código» de A.6). El relleno revisa 45 días hasta ayer y solo
  pide si hay huecos (el dólar contra días calendario; las demás, contra días hábiles de `calendarioLaboral`).
  `POST /api/tipos-de-cambio/cargar` (`desde`/`hasta`, máximo 366 días, 409 `carga_del_banguat_en_curso`) y
  `POST /api/monedas/banguat/actualizar`, de soporte. `principal.ts` programa un temporizador de 15 minutos y el arranque; las
  variables `CARGAR_TIPOS_DE_CAMBIO` (apagada por omisión en todas partes hasta hacer C-1 a C-4; se enciende con `true`) y `URL_TIPO_DE_CAMBIO_BANGUAT`
  (`vitest.config.ts` la apunta a un puerto cerrado: las pruebas nunca llegan al Banguat). Sin migraciones.
  **Las comprobaciones reales C-1 a C-4 NO se pudieron hacer:** desde este entorno la conexión TCP a
  `www.banguat.gob.gt:443` abre pero el saludo TLS no responde (se probó con `curl` en TLS 1.2 y 1.3 y en las dos IP, con
  esperas de hasta 60 s), así que `CODIGOS_DEL_BANGUAT_EXCLUIDOS` sigue vacío, la hora de la noche sigue en 21:00 (C-4), los
  días esperados de las demás monedas siguen siendo los hábiles (C-2) y no se confirmó la unidad (C-3). Hay que repetirlas
  desde otra red. **Pendiente de MM-3b:** `GET …/consultas` (estado y aviso de 4 días hábiles de atraso), `GET …/muestra` con su
  límite, y el relleno inmediato al asignar un código (hoy lo cubre la vuelta de las 09:30 del día siguiente).
- **2026-11-18, Multimoneda MM-3b, corrección de la revisión.** La carga automática de tipos de cambio queda **apagada por
  omisión en todas partes** (`CARGAR_TIPOS_DE_CAMBIO` vacío = no) hasta hacer las comprobaciones C-1 a C-4 desde una red que
  alcance al Banguat; con ella encendida, el primer arranque llenaría la lista con el DEG, los bolívares y el colón contra la
  decisión D-2. **Decisión para el usuario:** cuándo y desde qué red se hacen C-1 a C-4 antes de encender `true` en
  producción. Además: la vuelta de noche no pide las demás monedas en día inhábil, y la bitácora de una moneda solo suma sus
  propios rechazos. Siguen pendientes (antes de MM-4): `GET …/consultas`, `GET …/muestra`, devolver la consulta en
  `POST …/banguat/actualizar`, el relleno al asignar un código, y que «Cargar ahora» no corra dentro de la solicitud HTTP.
- **2026-11-18, Multimoneda MM-5 (módulo `multimoneda`).** Creado con `npm run generar -- modulo multimoneda` (esqueleto del
  servidor y del cliente, registrado en los dos `indice.ts`, y `docs/modulos/multimoneda.md` completado). Sin tablas ni
  migraciones: lee las monedas y los tipos del núcleo por adaptadores en `infraestructura/nucleo-de-monedas.ts`
  (`core/monedas/contexto.ts` exporta `listarMonedas` para eso). Permisos `multimoneda.tipos-de-cambio.ver` y `.exportar`;
  configuración `multimoneda.diferencial.metodo` (`acumulativo` o `reversion`, niveles instalación y empresa, pública).
  Orden `multimoneda.monedas_disponibles` (`core/contratos/multimoneda.contratos.ts`) atendida por `MonedasDisponibles`
  (activas distintas de GTQ, con código, nombre, símbolo y decimales): con el módulo inactivo el mediador responde
  `ModuloNoDisponible`. Reporte «Tipos de cambio»: `GET /api/multimoneda/tipos-de-cambio?moneda=&desde=&hasta=` (mismo filtro y
  tope de 366 días que la serie del núcleo; lleva `fuente: 'Banco de Guatemala'` y el origen de cada fila, sin motivo ni
  usuario de soporte) y `…/exportar` a Excel (`soloExportar`, una columna «Fuente» por fila). Quedan para MM-6 el menú y las
  pantallas del cliente, y para los pasos siguientes el diferencial, el cierre y las demás órdenes.
- **2026-11-18 (correo, correcciones de la revisión de seguridad: tres hallazgos medios)**: (1) `infra/docker-compose.yml`
  pasa `CLAVE_SECRETOS` y `CLAVE_SECRETOS_ANTERIOR` al contenedor `app` (las de desarrollo del correo no, la app las
  rechaza); `infra/.env.ejemplo` y PLAN §3.10 «Llave de secretos del correo» explican cómo generarla y respaldarla;
  `DiagnosticarLlaveDeCorreo` hace que `principal.ts` registre como error (no solo aviso) que falta la llave si ya hay un
  servidor guardado. (2) Migración `0032_cupos_por_destinatarios` (core): `core.reservar_cupo_de_correo` cuenta filas de
  `destinatarios_de_correos` (para y copias) y `verificarCupos` suma las direcciones del correo nuevo, así 100/hora y
  500/día por cuenta y 1,000/hora la instalación (P12) son en destinatarios; el tope por destinatario no cambia.
  (3) El PDF del comprobante ya no copia `referencia`, `motivo` ni `observaciones` del pago (notas internas; el diseño no
  las incluye en lo que ve el proveedor, P6); sí el documento bancario. `AVISO_DEL_PDF` de la ventana dice qué lleva y que
  esas notas no. Decisión: la referencia también se omite porque el diseño no la autoriza.
- 2026-11-18 · Corrección de la QA CP5-11 (errores medios). (1) El posfechado ya cobrado (conciliación autorizada anterior a su
  fecha) rebaja desde el fin de ese mes también en la ficha del proveedor, la ficha del documento, la contraseña, Nuevo pago
  y la lista de pagos: la regla vive en `fechaDeEfectoDelPagoSql` (SQL, `fecha-de-efecto-del-pago.sql.ts`, unida por join, no
  subconsulta, por rendimiento) y en `estaPosfechado` (dominio, con `fechaDeEfecto`). (2) R2 impreso: `print:text-[8px]`,
  celdas con `px-1` y texto que se parte, para caber en carta horizontal. Bajos: el Excel de R1 y R2 lleva el corte en el
  nombre (`fechaDelNombre` en `rutasDeIntercambio`) y el doble clic en «Exportar» ya no baja dos archivos. Sin migraciones.
- **2026-11-18 (CC-2, Caja chica, fondos, servidor)**: abrir (`POST /api/caja-chica/fondos`, `fondos.crear`) con cheque no
  negociable (nunca al portador) o nota de débito, con el fondo como origen y el concepto `fondo_de_caja_chica`, y el
  primer custodio (texto o usuario activo de la empresa, que recibe el acceso por el disparador); ficha y lista (`fondos.ver`,
  solo los asignados, con monto, efectivo esperado, pendiente, vales, último arqueo); editar (`PATCH`, auditoría `corregir`
  solo si cambia el tope); cambiar de custodio (cierra el tramo, abre otro con motivo, `corregir`; el anterior conserva su
  acceso); aumentar (cheque o nota) y disminuir (nota de crédito `devolucion_de_fondo_de_caja_chica`, contra el efectivo
  esperado y sin dejar el fondo en cero, `ajustar`); anular la apertura de un fondo sin uso (`fondos.cerrar`, orden
  `anular_movimiento_de_origen`, deja el cambio anulado y **cierra el fondo con el motivo**, `anular`). Ventana de asignación
  `/api/caja-chica/accesos-a-fondos` (`fondos.asignar`, operador «para asignar», `asignar`/`quitar` auditados). Manejador del
  aviso `bancos.movimiento_por_cambiar`: anular la apertura o un aumento desde Bancos se rechaza si el fondo se usó (o tiene
  más cambios) y, si no, anula el cambio (y cierra el fondo si era la apertura); la disminución y todo lo que no sea anular se
  rechazan (`movimiento_de_caja_chica`); un movimiento que dice ser de Caja chica y que el usuario de Bancos no ve (fondo no
  asignado, RLS) también se rechaza, para no dejar un cambio sin respaldo. Eventos nuevos `caja-chica.fondo_abierto`,
  `monto_del_fondo_cambiado`, `cambio_de_monto_anulado` y `custodio_cambiado` (`core/contratos/caja-chica.contratos.ts`).
  Sin migración. Decisiones: anular la apertura no agrega un estado de fondo (queda `cerrado` y la ficha trae
  `aperturaAnulada`); el cambio de custodio no ofrece aún el arqueo de entrega (CC-5); un nombre de fondo anulado sigue
  ocupando el nombre (índice único no parcial de CC-1).
- **2026-11-18 (CC-2, correcciones de la revisión)**: aumentar y disminuir exigen `fecha >= fecha_de_apertura` (error
  `fecha_anterior_a_la_apertura`, campo `fecha`). Cuando Bancos anula un aumento, `AnuladorDeCambios.revisar` calcula el
  monto y el efectivo esperado sin ese aumento y rechaza si quedan <= 0 (`anulacion_deja_el_fondo_sin_monto`), de modo que
  no se puede anular un aumento ya «consumido» por disminuciones posteriores. Sin migración.
- **2026-11-18 (CL-2, Cuentas por liquidar, servidor):** anticipos sin migraciones nuevas (las tablas ya estaban en
  CL-1). `EntregarAnticipo` (`anticipos.crear`): el beneficiario es un tercero activo de la cuenta (el cheque va a su
  nombre, nunca al portador, no negociable por omisión; o nota de débito con la transferencia como referencia), con
  «es empleado», usuario opcional (de la empresa) y localidad opcional; ordena a Bancos con el anticipo como origen y el
  concepto `anticipo_por_liquidar`; fecha límite escrita o la entrega más `cuentas-por-liquidar.anticipos.dias_para_liquidar`
  (15 por omisión; empresa e instalación, pública); aviso C8 («Las facturas deben venir a nombre y NIT de la empresa.») si no
  es empleado; vencidos (CL-r): aviso, o con `cuentas-por-liquidar.anticipos.bloquear_con_vencidos` rechazo
  `BeneficiarioConVencidos` salvo el permiso `anticipos.con-vencidos` (lo lee el controlador) y un motivo, que se guarda.
  `AnularAnticipo` (`anticipos.anular`) y el manejador de `bancos.movimiento_por_cambiar`
  (`AtenderMovimientoDeAnticipoPorCambiar`): solo abierto, sin gastos vigentes y con el cheque sin cobrar; fecha contable
  de la anulación como CP5-a; auditoría `anular` con el `AnticipoDto`; cualquier otro cambio en Bancos de lo que registró
  este módulo se rechaza con `MovimientoDeCuentasPorLiquidar`. Lista (`GET /anticipos`) con `corte` (por justificar y
  antigüedad al corte, anulados después del corte incluidos), `estado`, `beneficiarioId` y `vencidos`, y ficha. Eventos
  `anticipo_entregado` y `anticipo_anulado` (`core/contratos/cuentas-por-liquidar.contratos.ts`; los demás llegan con sus
  pasos). Decisiones: los puertos y las órdenes a Bancos son propios del módulo (no se importa Cuentas por pagar); la
  devolución y el reembolso aún no existen, así que el aviso de Bancos sobre ellos se rechaza igual (CL-4 los reabrirá);
  `gastos_sin_documento.permitidos` se declara en CL-3, con su caso de uso.
- **2026-11-19 — AF-3 con AFI-2 (Activos fijos, servidor).** Migración `0003_af3_costos_y_descartes`: `activos_fijos.costos` (de
  línea del libro, manual con soporte o saldo inicial; monto con signo, `aplica_al_libro_fiscal` con motivo, `no_es_edificacion`,
  anulación completa y llave compuesta a `libro_de_compras.lineas_de_documento`) y `descartes_de_lineas`, ambas con RLS solo por
  empresa. **Bandeja «Por capitalizar»** (`GET /activos-fijos/bandeja`: líneas marcadas de documentos vigentes, o de notas de crédito
  de facturas ya capitalizadas, con costo `total − iva + iva no acreditable`, pendiente, clase propuesta por el concepto,
  «bajo el umbral», «anterior a la fecha de inicio» y activo sugerido en las notas), **capitalizar** (`POST …/capitalizar`, todo o
  nada: candado `pg_advisory_xact_lock` por línea, regla de la línea, total del activo nunca negativo con el activo `for update`)
  y **descartar y devolver** (auditoría `descartar` y `devolver`; aviso R-3). **AFI-2:** `unidades` (1 a 200 por operación) con el
  monto repartido en centavos (`floor` y el sobrante en el último), `cantidadPorActivo`, cuadrícula de códigos, series, placas,
  marca y modelo (códigos repetidos o usados: error por renglón antes de insertar; los propuestos salen de un solo bloque del
  correlativo), `alta_conjunta_id` compartido y destino `altaConjuntaId` (el flete se reparte entre sus activos vigentes). Costos
  manuales (`POST …/activos/:id/costos`, V-8), anular costo (`costos.anular`, auditoría `anular`), lista de costos del activo y
  `costo` en la ficha; eliminar un activo ahora revisa costos vigentes de líneas y deja sus costos en la auditoría. **Avisos del
  libro (R-1):** Activos fijos escucha `documento_por_anular` y `documento_por_eliminar` y los rechaza si hay costos vigentes
  (`documento_con_costos_capitalizados`); la llave `costos_linea_fk` se traduce en el libro a un mensaje claro. Eventos
  `activo_capitalizado` y `costo_anulado` (`core/contratos/activos-fijos.contratos.js`). Permisos nuevos: `bandeja.ver`,
  `bandeja.descartar`, `costos.crear` y `costos.anular`. Pruebas de concurrencia (dos capitalizaciones de la misma línea y dos
  notas de crédito sobre el mismo activo). Decisiones: el descarte se borra en cascada con su línea; un activo en uso con libros
  espera a AF-7 (`costo_posterior_no_disponible`); la ruta de subida del archivo del costo manual queda pendiente (revisión de
  `seguridad`); el índice `traslados_activo_fecha_idx` del esquema vuelve a ser descendente, como lo creó la migración 0002.
- **2026-11-19 — AF-3, corrección de la revisión (carrera con R-1).** Capitalizar leía el documento sin bloquearlo mientras `AnularDocumento` lo bloquea con FOR UPDATE y revisa los costos: podía quedar un documento anulado con costos vigentes. `LineasDelLibroDrizzle.buscar` toma ahora `FOR SHARE` de los documentos de las líneas, en orden por id, antes de leerlas, de modo que la anulación espera y ve los costos o la capitalización lee el documento ya anulado. Prueba nueva de concurrencia «capitalizar y anular el documento a la vez».

- **2026-11-19 — AF-4 (Activos fijos, servidor).** Migración `0004_af4_tramos`: `activos_fijos.tramos` (§5.8, sin `mejora_id` ni
  `division_id`, que llegan con AF-7 y AFI-5). Dominio puro de depreciación en `dominio/depreciacion/` (centavos enteros, mitad
  hacia arriba con BigInt): primer mes (§7.1), tramo contable con la última cuota que absorbe el redondeo (§7.2), tramo fiscal
  (§7.3), exceso de nota de crédito uno por libro (§7.4), base fiscal con el tope del inmueble (mayor de matrícula y catastro, 70 %
  si es inmueble completo, «no es edificación» aparte) y el reproductor sin su ganado común, y parámetros propuestos por la
  clase (vida = `round(1200 / %)` si la clase no la da; residual = ganado común en reproductores). Pruebas puras con los ejemplos
  de §7.5 (pick-up: 59 cuotas fiscales de 4,166.67 y la 60.ª de 4,166.47; diferencia temporaria de 4,166.70 en dic-2027). Casos de
  uso `PonerEnUso` (`POST …/:id/poner-en-uso`) y `QuitarDeUso` (`POST …/:id/quitar-de-uso`, auditoría `devolver` con la ficha y sus
  tramos), permiso `activos-fijos.activos.poner-en-uso`; la ficha trae `tramos`. Eliminar un activo en uso borra sus tramos y los
  deja en la auditoría. Decisiones: los cierres no existen hasta AF-5, así que el puerto `Cierres` (último mes cerrado y tramos
  usados) tiene una implementación `CierresDrizzle` que responde «nada cerrado» y AF-5 la reemplaza; terrenos se ponen en uso con
  porcentaje 0 y sin tramos ni costo; el máximo de ley se valida al poner en uso (el porcentaje de la clase puede ser menor).
  Pendiente: `QuitarDeUso` debe rechazar activos con tramos de otra causa (mejora, saldo inicial) cuando existan (AF-6, AF-7);
  ubicación y «En bodega de activos» al poner disponible son AFI-3.
- **2026-11-19 — AF-5 (Activos fijos, servidor).** Migración `0005_af5_cierres_y_cuotas`: `activos_fijos.cierres` (§5.9; PK
  `(empresa_id, periodo)`, nunca se borra) y `activos_fijos.cuotas` (§5.10; único parcial `cuotas_vigente_unica`, llaves
  compuestas con la empresa a cierre, activo, tramo y centro de costo) y el único `tramos_id_empresa_unico` que sus llaves
  necesitan. Dominio puro: `cuotaDelTramoEnElMes`, `tramoQueRige` y `calcularCierre` (con el ejemplo de §7.5 mes a mes: 60
  cuotas contables de 3,750.00 y 59 fiscales de 4,166.67 más la 60.ª de 4,166.47), y los hallazgos de §6.9
  (`hallazgosDelCierre`). Casos de uso `RevisarCierre`, `CerrarMes`, `ReabrirMes` y `ListarCierres` sobre un `ArmadorDelCierre`
  común (cerrar vuelve a calcular lo mismo que se revisó, dentro del candado); rutas `GET /activos-fijos/depreciacion`,
  `GET …/:periodo/revision`, `POST …/:periodo/cerrar` (con `huella` opcional, como EM-2) y `POST …/:periodo/reabrir`, permisos
  `activos-fijos.depreciacion.ver/.cerrar/.reabrir`. Eventos `activos-fijos.depreciacion_cerrada` y `…_reabierta` tras
  confirmar; auditoría `cerrar` y `reabrir` (con el cierre por clase y el motivo) en `activos-fijos.cierres`. `CierresDrizzle`
  ya lee los cierres reales: `PonerEnUso` y `QuitarDeUso` toman antes de nada el candado compartido del cierre y el cierre y la
  reapertura, el exclusivo (`pg_advisory_xact_lock` por empresa, en ese orden para no cruzarse con los candados de fila).
  Decisiones: (1) cerrar un mes ya cerrado se **rechaza** (`mes_cerrado`) en vez de devolver el cierre existente: el orden
  manda y el único parcial garantiza que nunca haya dos cuotas vigentes; (2) una cuota en cero (tramo agotado) no se guarda;
  (3) «tramos del mes con exceso» son los que **abren** ese mes; (4) un mes posterior al siguiente no se calcula: la revisión
  trae solo el bloqueo `mes_anterior_sin_cerrar`; (5) `QuitarDeUso` ya no borra los tramos que una cuota de un mes reabierto
  señala: los deja `vigente = false` (así se conserva lo informado), y `tieneMovimientos` cuenta cualquier cuota; (6) `acumuladaAl`
  vive en `acumulada-al.ts` (Σ de cuotas vigentes) y es donde AF-6 y AFI-5 sumarán saldo inicial y divisiones; (7) el centro de
  costo de la cuota es el del activo al cerrar (el historial de traslados llega con AF-8); (8) con `primer_mes = mes_siguiente`
  se deprecia también a los dados de baja en el mes (§3.6; las bajas llegan con AF-8). Pendientes: los hallazgos «inventario en
  curso» (AF-10) y «N bienes llevan más de X meses en bodega» (AFI-7, que trae `activos-fijos.bodega.meses_de_aviso`) y el
  bloqueo de «cerrar el primer mes» por saldos iniciales usa `activos.origen = 'saldo_inicial'` (con AF-6 sigue igual).
- **2026-11-19 — AF-5, corrección de revisión (Activos fijos).** No se puede cerrar un mes posterior al mes en curso (el de
  `reloj.hoy` de la empresa): la revisión devuelve solo el bloqueo `mes_por_llegar` (como con `mes_anterior_sin_cerrar`, sin
  calcular) y cerrar responde `422 mes_por_llegar` (`MesPorLlegar`); antes se podían congelar cuotas y publicar
  `depreciacion_cerrada` de meses que no han ocurrido, y luego poner en uso, bajas y traslados chocaban con `mes_cerrado`. Decisión
  por cuenta propia (lo mínimo pedido): el **mes en curso sí se puede cerrar**; si debe exigirse que haya terminado (como el
  Libro de compras) lo decide el usuario o el contador. Las pruebas de API usan septiembre y octubre de 2026.
- **2026-11-19 — AF-6 (Activos fijos, servidor): saldos iniciales.** Migración `0006_af6_saldos_iniciales`:
  `activos_fijos.saldos_iniciales` (§5.6; PK `activo_id`, llave compuesta con la empresa **on delete cascade**, checks de
  costo, acumuladas, base fiscal y vida restante, solo `politicaPorEmpresa()`). Dominio puro: `validarSaldoInicial` (terrenos y
  obras en construcción se normalizan sin depreciar), `tramosDeSaldoInicial` (los dos tramos `saldo_inicial` desde el mes de la
  fecha de inicio; el ejemplo del camión de 120,000 con 50,000 depreciados y 36 meses por delante da cuotas de 1,944.44 y, en el
  fiscal al 20 % con 72,000 depreciados, de 2,000.00), `crearActivoDeSaldoInicial` / `corregirActivoDeSaldoInicial` y
  `Costo.deSaldoInicial`. Casos de uso `GuardarSaldoInicial`, `CorregirSaldoInicial` (auditoría `corregir`),
  `EliminarSaldoInicial` (auditoría `eliminar`), `ListarSaldosIniciales` (estado de la carga, cuadre y por clase),
  `ObtenerSaldoInicial` y `GuardarSaldoInicialPorCodigo` (Excel: el padre por su código). Rutas `GET/POST /activos-fijos/saldos-iniciales`,
  `GET/PUT/DELETE …/:activoId`, `GET …/exportar`, `GET …/plantilla` y `POST …/importar` con permisos
  `activos-fijos.saldos-iniciales.ver/.crear/.editar/.eliminar/.importar/.exportar`. Solo se escribe con la carga abierta y
  sin ningún mes cerrado (`carga_inicial_cerrada`, `saldos_con_cierres`; se toma el candado compartido del cierre y se lee la
  carga con su bloqueo `for share`). **Pregunta de EM-2:** `RevisarCierreDeCargaEnActivosFijos` responde por el mediador
  (`empresas.revisar_cierre_de_carga`) con los avisos `sin_saldos_iniciales`, `vida_agotada_con_saldo`, `sin_ubicacion` y
  `en_construccion` y las cifras del cuadre (general y por clase); **aviso `empresas.fecha_de_inicio_por_cambiar`:**
  `ValidarFechaDeInicioEnActivosFijos` rechaza (`activos_con_fecha_fuera_de_la_carga`) si algún saldo quedaría con adquisición o
  uso desde la fecha nueva, si un activo de otro origen quedaría anterior a ella o si hay un cierre; si no, mueve `fecha_de_corte`,
  el `desde_periodo` de los tramos `saldo_inicial` y la fecha del costo. `acumuladasAntesDe` ya suma la acumulada del saldo
  inicial. Decisiones por cuenta propia: (1) el costo `saldo_inicial` queda con `aplica_al_libro_fiscal = true` (los checks de
  `costos` lo exigen fuera de lo manual) y el **costo fiscal real** vive en `saldos_iniciales.costo_fiscal`: la base fiscal y la
  venta (AF-7/AF-9) deben leerlo de ahí y no sumar ese costo al fiscal; (2) el inicio de uso no puede ser anterior a la adquisición (se
  reutiliza `ponerEnUso`); (3) la vida útil restante en 0 deja solo el tramo fiscal (hallazgo `vida_agotada_con_saldo`); (4) un
  activo de saldo inicial no se elimina ni se quita de uso por las rutas generales (`activo_de_saldo_inicial`) y su ficha no
  cambia clase, cantidad, origen ni fecha de adquisición; (5) corregir rehace el activo conservando su id, código y marca de
  ocio, y reescribe la fila de alta del historial; (6) las obras en construcción entran con acumuladas en 0 y sin tramos; (7) en
  Excel las filas se crean en orden, así que el padre va antes que su componente. Pendiente: la ficha del activo no muestra aún el
  saldo inicial (costo fiscal y acumuladas), que llega con AF-6c.
- **2026-11-19 — AF-6, correcciones de la revisión (Activos fijos, servidor).** (1) `PonerEnUso` de una obra de saldo inicial
  ya no abre el tramo fiscal sobre el costo contable: `baseFiscalDeUso` toma el costo fiscal de `saldos_iniciales` en lugar del
  monto del costo `saldo_inicial` y le resta lo que la carga dejó fuera de la base (costo fiscal menos base fiscal); los demás
  costos suman normal (puerto `RepositorioSaldosIniciales.fiscalDeActivo`). (2) `CorregirSaldoInicial` se rechaza con
  `saldo_con_movimientos_posteriores` si el activo tiene costos vigentes de otro origen o tramos de otra causa (p. ej.
  `inicio_de_uso`). (3) `QuitarDeUso` bloquea (`activo_de_saldo_inicial`) solo si los tramos son `saldo_inicial`: una obra cargada
  y puesta en uso se puede devolver. Sin migraciones. La decisión (1) de AF-6 nombra ahora también a AF-4.
- **2026-11-19 — INV-2 (Inventarios, servidor).** Bodegas con alcance de registros propio `inventarios.bodegas`: tablas
  `bodegas` y `accesos_a_bodegas` (migración `0003_inv2_bodegas_y_accesos`, con el disparador `asignar_al_creador` del core
  y `asignar_bodega_al_responsable`, que da acceso al responsable que es usuario de la empresa sin pedirle el permiso de
  asignar, como el custodio de Caja chica), permisos `ver`, `ver-todas`, `crear`, `editar`, `eliminar`, `asignar`,
  `importar` y `exportar`, y `recursosConAlcance`. CRUD (`GET/POST/PUT/DELETE /inventarios/bodegas`; inactivar con
  auditoría), ventana de asignación con `operadorParaAsignar` (`/inventarios/bodegas/accesos/...`, `asignar` y `quitar`
  auditados en `inventarios.accesos-a-bodegas`, también los del creador y el responsable) y Excel con `sinAsignarAlCrear`
  (localidad por nombre). Generada con `npm run generar -- recurso inventarios/bodega` (solo la parte del servidor; sus
  pantallas son de INV-2c). Pruebas: dominio y casos de uso, tablas (checks, únicos, RLS de alcance, disparadores,
  ventana) y API de aislamiento entre bodegueros. Decisiones: el número de migración es `0003` (el `0002` ya era la
  búsqueda de artículos); la regla «no se inactiva con existencias, conteos ni traslados en tránsito» y la guardia de
  eliminar con documentos llegan con las tablas de INV-4 (hoy eliminar solo lo impiden las llaves); el responsable con
  usuario no va en el Excel (se elige en el formulario); la lista de usuarios de una bodega exige `asignar`.
- **2026-11-19 — INV-4 (Inventarios, servidor): el kardex.** Migración `0004_inv4_kardex`: `metodos_de_costeo` (check de
  `desde` de V-1: 1 de enero del año siguiente a la autorización), `documentos` (alcance por bodega, nunca se borran),
  `movimientos` (el kardex, solo RLS de empresa: el recálculo toca todas las bodegas; con `tipo = 'traslado'` y
  `movimientos_bodega_idx`), `existencias` (alcance por bodega), `saldos_de_articulos`, `capas` y `consumos_de_capas`
  (derivados de PEPS, se regeneran) y `recalculos` (con las columnas de repartos). Casos de uso sobre el motor de INV-3:
  `RegistrarEntradaManual` (causa, soporte, costo escrito; donación recibida a costo cero con aviso y valor razonable en el
  evento, V-10), `RegistrarSalida` (por consumo a `gasto`, concepto propuesto por el artículo), `AnularDocumento` (entradas y
  salidas, con motivo, auditoría `anular` en `inventarios.entradas` o `.salidas` y recálculo), `ElegirMetodoDeCosteo` y
  `ObtenerPoliticaDeCosteo`, y las consultas de documentos, existencias y kardex. Candados de §6: el compartido del cierre y
  uno por artículo, ordenados por id. Cada documento recalcula el artículo (`RecalculadorDeArticulo`): recorre todo su
  historial con el motor (promedio o PEPS), revisa la existencia de la empresa y la de cada bodega y lote, y escribe solo las
  filas que cambian, más capas, saldo y `recalculos`; las existencias por bodega se mueven después, para que la existencia
  negativa salga como `existencia_negativa` con artículo y fecha y no como el check de la tabla. El kardex por bodega calcula
  su propio saldo y no devuelve los de la empresa a quien no ve todas las bodegas (`GET /inventarios/articulos/:id/kardex`;
  sin bodega, 403); sin `inventarios.costos.ver` los DTO llevan solo cantidades. Permisos: `existencias.ver`, `costos.ver`,
  `metodo-de-costeo.ver` y `.elegir`, `entradas.crear` y `.anular`, `salidas.crear` y `.anular`. Eventos
  `inventarios.entrada_registrada`, `salida_registrada`, `documento_anulado` y `costo_recalculado`. Rutas: `/inventarios/entradas`,
  `/inventarios/salidas` (con `…/:id/anular`), `/inventarios/documentos`, `/inventarios/existencias`,
  `/inventarios/metodo-de-costeo`. Pruebas: dominio (decimales, conversión de unidades, entrada y salida, cambios del
  recorrido), casos de uso con el kardex en memoria, tablas (checks), API del promedio (§7.6), PEPS, concurrencia, aislamiento con
  dos bodegueros (R-3), documentos, anulaciones y recálculo de 5,000 movimientos; todas cierran con el «Cuadre del kardex»
  (`soporte/cuadre-del-kardex.ts`: existencias, saldos y capas contra los movimientos). Decisiones: la primera fila del método
  rige desde `2000-01-01`; el método del recálculo es el del día del documento (una sola fila hasta que exista el cambio de
  método); los cierres no existen hasta INV-8 (el puerto `MesesCerrados` responde «ninguno cerrado», como Activos fijos); una
  salida a gasto sin concepto, cuyo artículo tampoco lo propone, falla; `consumos_de_capas.valor` admite cero (una capa de donación a costo
  cero); `documentos` lleva `bodega_id` obligatorio hasta que lleguen los de solo valor (INV-5). **Pendiente:**
  `CambiarMetodoDeCosteo` (con autorización de la SAT y recálculo desde el 1 de enero), `repartos_de_costo` y los costos
  adicionales (INV-5), el cierre mensual (INV-8), `estado_de_traslado` y `ajuste_id` en `documentos` (INV-6 e INV-9), el reporte
  «Cuadre del kardex» (INV-13: hoy solo está en las pruebas), el destino a Activos fijos y las salidas especiales (INV-AF y
  §6.6). Riesgo anotado: los candados de artículo mantienen una conexión del grupo (10) mientras esperan; con 10 documentos
  a la vez sobre un mismo artículo, quien tiene el candado puede no conseguir la conexión que necesita para leer la
  configuración (la prueba de concurrencia usa 8). Se corrigió también `bodegas.prueba.ts` (INV-2), que insertaba empresas con
  el rol de la aplicación y la RLS del núcleo R-3 ya no lo permite.
- **2026-11-19 — INV-4, correcciones de revisión.** Faltaban tres guardias que INV-1 e INV-2 dejaron para INV-4. (1) Un
  artículo con movimientos no cambia su unidad base ni `maneja_lotes` (`unidad_base_fija`); la revisión toma el candado del
  artículo del kardex, para que un movimiento en camino no se cuele. (2) Un artículo con existencias (suma de
  `saldos_de_articulos` mayor que cero) no se inactiva (`articulo_con_existencias`) y una bodega con existencias tampoco
  (`bodega_con_existencias`, error nuevo; el diseño solo nombraba el del artículo). Conteos y traslados en tránsito de la
  bodega llegan con INV-6 e INV-9. (3) Carrera del método de costeo: `ElegirMetodoDeCosteo` toma el candado
  `inventarios.metodo:<empresa>` y `MetodoDeLaEmpresa.usarParaMover` lo toma solo mientras la fila del día no esté fijada
  (con la fila fijada no bloquea a nadie), vuelve a leer y recién entonces crea o fija; además `cambiar` solo actualiza filas
  sin `fijado_en` y, si no tocó ninguna, responde `metodo_fijado`. Con esto dos primeros documentos de artículos distintos ya
  no chocan con `metodos_de_costeo_desde_unico`. Pruebas: casos de uso y API (`inventarios-guardias-de-catalogos`,
  `inventarios-guardias-de-metodo`). **Pendiente:** la guardia de bodega no toma candado, así que un movimiento simultáneo
  a la inactivación podría colarse (el registrador lo rechaza si ve la bodega inactiva ya confirmada).
- **2026-11-19 — INV-5 (Inventarios, servidor): bandeja por recibir, recepciones, devoluciones, rebajas y descartes.**
  Migración `0005_inv5_recepciones` (el diseño decía `0004_inv5`; el `0004` ya era el kardex): `repartos_de_costo`
  (`absorbido + a_resultados = monto`, derivados del recálculo) y `descartes_de_lineas` (con la columna extra
  `quito_la_marca`: solo si el descarte quitó la marca en el libro, devolverlo la vuelve a poner; una nota de crédito sin
  marca se descarta y devuelve sin tocar el libro); en `documentos`, `clase` admite `recepcion_de_compra`,
  `devolucion_a_proveedor` y `rebaja_de_costo`, `bodega_id` pasa a ser nulo solo en la rebaja
  (`documentos_bodega_segun_clase`) y las tres clases llevan su `documento_de_compra_id` (`documentos_compra_segun_clase`).
  **Libro de compras:** la orden `libro-de-compras.cambiar_marca_de_inventario` (V-8, P-2 a) con su caso de uso
  `CambiarMarcaDeInventario` (cambia solo `es_inventario` de una línea de un documento vigente, aunque el período esté
  cerrado; poner la marca exige un bien que no sea activo fijo; audita `corregir` con la línea antes y el motivo; sin cambio
  real no hace nada) y el mensaje de la llave `documentos_compra_fk` / `movimientos_linea_de_compra_fk` al eliminar un
  documento con movimientos (`errores-de-postgres.ts`, el paso INV-5 del diseño). **Inventarios:** `ListarPorRecibir`
  (`GET /inventarios/por-recibir`: líneas marcadas de documentos vigentes sin descarte con costo pendiente, y las notas de
  crédito de facturas con entradas aunque no estén marcadas, con el artículo que se recibió la última vez para ese concepto y
  proveedor), `RecibirLineas` (`POST /inventarios/recepciones`: un documento por documento del libro, candado de la línea y
  luego los de artículo, Σ de montos ≤ costo de la línea, lote nuevo al recibir), `RegistrarDevolucionAProveedor` (sale al
  costo unitario de su entrada, con PEPS de su propia capa; respalda una línea de nota de crédito de la factura que recibió;
  una sola bodega), `RegistrarRebajaDeCosto` (documento de solo valor sin bodega; reparte el monto, en negativo, entre las
  entradas de la factura por valor o cantidad con el último renglón absorbiendo el redondeo, y el motor decide lo absorbido y
  lo que va a resultados), `DescartarLinea` y `DevolverLineaALaBandeja` (con la orden al libro dentro de la misma
  transacción: si el libro rechaza, todo se deshace) y `AnularDocumento` para las tres clases nuevas (una recepción con
  devoluciones o rebajas vigentes no se anula: `recepcion_con_documentos_posteriores`). R-1: Inventarios escucha
  `documento_por_anular` y `documento_por_eliminar` del libro y lanza `documento_con_recepciones` con los números. **Motor:**
  el recálculo ahora lee `movimiento_de_origen_id` y el monto del reparto (`aMovimientosDeCosto`), así que las devoluciones y
  los repartos de INV-3 corren sobre lo guardado; el costo de una devolución y lo absorbido de un reparto se reescriben con
  cada recálculo (`cambios-del-recorrido`), `repartos_de_costo` se sincroniza con su movimiento de valor, y `recalculos`
  guarda `repartos_afectados` y `diferencia_a_resultados`; el evento `costo_recalculado` informa los repartos que cambiaron
  (una salida con fecha anterior cambia lo absorbido de una rebaja posterior). Permisos: `recepciones.ver`, `.crear` (también
  devoluciones y rebajas), `.anular` y `.descartar`. Eventos: `entrada_registrada` (recepción: `causa = 'compra'`, con
  `documentoDeCompraId` y la línea de cada renglón), `devolucion_a_proveedor` y `costo_ajustado`. Rutas: `/inventarios/recepciones`,
  `/inventarios/devoluciones-a-proveedor`, `/inventarios/rebajas-de-costo` (cada una con `…/:id/anular`) y
  `/inventarios/por-recibir/:lineaId/descartar` y `/devolver`. Pruebas: dominio (recepción, devolución, rebaja, el motor sobre
  lo guardado), casos de uso con el kardex y el libro en memoria, y API (bandeja, recepciones, devoluciones con promedio y
  PEPS, rebajas con su recálculo, descartes con la marca y su auditoría en los dos módulos, R-1, tablas, permisos, bodega
  ajena y otra cuenta); todas cierran con el «Cuadre del kardex». Decisiones: la bandeja y los montos de las líneas del libro
  se ven con `recepciones.ver` (no con `costos.ver`: sin el monto no se puede recibir), los DTO de los documentos sí se
  recortan sin `costos.ver`; una devolución exige la nota de crédito (línea) y no valida su costo contra el de la línea de la
  nota (sale al costo de su entrada); una rebaja reparte entre las entradas de todas las bodegas (lee `movimientos` sin pasar
  por los documentos), porque no tiene bodega. Se quitó de `bodegas.prueba.ts` una importación duplicada que el merge
  de INV-4 dejó y rompía `tsc`. **Pendiente:** los costos adicionales (`costo_adicional`, `POST /inventarios/costos-adicionales`
  y la base por peso o manual; el motor y `repartos_de_costo` ya los admiten), el aviso del umbral de Activos fijos en los
  renglones de `repuestos` y `suministros` (la orden `activos-fijos.obtener_umbral_de_capitalizacion` aún no existe: INV-AF),
  la ficha del documento del libro que marca «con recepciones» y el bloqueo del cierre por recepciones de un documento
  anulado con el módulo inactivo (INV-8), y la pantalla «Por recibir» (INV-5c). Riesgo anotado: R-1 solo ve por número los
  documentos de las bodegas que el usuario que anula en el libro tiene asignadas; los demás salen como «un documento de una
  bodega que no ve» (los movimientos, que no llevan alcance, sí bloquean).
- **2026-11-19 — Correcciones de la revisión de INV-5 (servidor).** La devolución a proveedor ahora cumple el §6.3: su costo
  estimado (la parte devuelta de cada entrada, al costo de la entrada, redondeado) más lo ya aplicado no pasa del costo de la
  línea de la nota (`LineaSobrerrecibida`; sustituye lo anotado arriba de que no se validaba), y su fecha no puede ser anterior
  a la de las entradas (`devolucion_antes_de_la_entrada`). `EntradaDevolvible` trae `fecha` y `costoCentavos`. Con promedio el
  costo real del motor puede diferir de la estimación por redondeos; la regla usa la estimación.
- **2026-11-23 — INV-6 (Inventarios, servidor): traslados entre bodegas, con y sin tránsito, y su boleta.**
  Migración `0006_inv6_traslados`: `documentos` admite las clases `salida_de_traslado` y `entrada_de_traslado` y gana
  `bodega_de_destino_id` (llave compuesta a `bodegas`, solo en la salida) y `estado_de_traslado` (`en_transito` o `recibido`,
  solo en la salida), con sus checks (`documentos_traslado_destino_segun_clase`, `…_estado_segun_clase`, `…_estado_valido`,
  `…_a_otra_bodega`, `documentos_recepcion_ligada`) y un único parcial: una salida tiene una sola recepción vigente. La política
  de alcance de `documentos` ahora también deja ver y escribir la fila a quien tiene asignada la bodega de **destino**
  (`politicaPorAlcanceOpcionalOEn` en `core/base-datos/alcance.ts`; el texto de las políticas con una sola columna no cambia):
  así el receptor ve «Por recibir» sin ver el origen. Como quien envía con tránsito solo ve el origen, la migración agrega
  la función `inventarios.nombres_de_bodegas(uuid[])` (`security definer`, solo id, nombre y estado de las bodegas de la empresa
  activa, sin `execute` para `public`; **para revisión de `seguridad`**, como `empresas.nombres_de_localidades`) con la que se
  valida el destino y se muestra su nombre. **Casos de uso:** `TrasladarArticulos` (`POST /inventarios/traslados`; sin
  tránsito, que es lo predeterminado, crea las dos mitades con la misma fecha y exige ver las dos bodegas, `bodega_fuera_de_alcance`;
  con `inventarios.traslados.con_transito = true` deja la salida `en_transito`), `RecibirTraslado` (`POST …/:id/recibir`, `traslados.recibir`,
  solo quien ve el destino; la entrada va completa, con fecha igual o posterior a la salida y hoy si no se escribe; no se
  recibe dos veces: `traslado_ya_recibido`), `AnularTraslado` (`POST …/:id/anular`; en tránsito anula la salida, recibido anula
  la entrada y luego la salida (sin reescribirla antes: la auditoría la guarda como estaba); exige ver el origen y, recibido, el destino; una auditoría `anular`
  `inventarios.traslados` por cada mitad) y `ObtenerBoleta` (`GET /inventarios/documentos/:id/boleta`, con la salida o la
  recepción: número, fecha, origen, destino, artículos, cantidades, quién entrega y quién recibe, **sin costos**). El kardex
  por bodega muestra el traslado con su cantidad y sin valor. **Neutros para el costeo:** las dos mitades son movimientos
  `traslado` (la de destino ligada a la de origen con `movimiento_de_origen_id`, orden 2 la salida y 0 la entrada), con costo
  unitario informativo que deja el recálculo (el motor de INV-3 ya los trataba así); no crean capas ni cambian `saldo_*`. Evento
  `inventarios.traslado_registrado` (sin dinero; `enTransito`, `recibido`). Permisos: `traslados.crear`, `.recibir`, `.anular`.
  `AnularDocumento` gana `anularEnLaTransaccion` (para anular las dos mitades en una sola transacción) y revierte las existencias
  con el signo de cada movimiento. Pruebas: dominio, casos de uso con el kardex en memoria (incluido PEPS: no cambia el orden de
  consumo ni crea capas y lo que viaja sigue en el valor) y API (`inventarios-traslados`, `-peps`, `-aislamiento`, `-tablas`);
  el «Cuadre del kardex» de las pruebas ahora revisa también Σ existencias + Σ en tránsito = saldo del artículo.
  Decisiones: la recepción se registra en la unidad base del artículo (no guarda cómo se escribió la salida); recibir una
  parte no existe (lo que faltó va a un ajuste, INV-9); no hay anulación de solo la recepción; la lista «Por recibir» es
  `GET /inventarios/documentos?estado=vigente&estadoDeTraslado=en_transito`. **Pendiente:** la pantalla de traslados (INV-6c),
  anular solo la recepción de un traslado si hiciera falta, y la revisión de `seguridad` de la función `nombres_de_bodegas`
  y de que el receptor pueda también escribir (no solo leer) la fila de la salida.
- **2026-11-23 — INV-6, correcciones de la revisión (servidor).** (1) `AnularTraslado` ya no devuelve la salida a `en_transito`
  antes de anularla: la guardia de la salida mira si su recepción sigue vigente, así que se anula la entrada y luego la salida,
  y la auditoría `anular` de la salida guarda `estadoDeTraslado: 'recibido'` y su `documentoRelacionadoId`, como estaba.
  (2) Inactivar una bodega que es origen o destino de un traslado `en_transito` vigente da 422 `bodega_con_traslados_en_transito`
  (`ConsultasDeUsoDelKardex.bodegaConTrasladosEnTransito`; la existencia de mercadería ya se revisaba). (3) Migración
  `0007_inv6_recepcion_de_traslado`: la función `inventarios.recepcion_de_traslado(salida_id)` (`security definer`, solo fecha y
  usuario de la recepción vigente de una salida de la empresa activa; sin `execute` para `public`; **para revisión de
  `seguridad`**, junto a `nombres_de_bodegas`) hace que la boleta del remitente, que no ve la entrada del destino, traiga
  `recibidoPor` y `fechaDeRecepcion`. (4) `GET /inventarios/traslados/destinos` (`traslados.crear`): id y nombre de las bodegas
  activas de la empresa, para que quien solo ve su origen elija el destino (`ListarDestinos`, lee `nombres_de_bodegas`). (5) El
  filtro `bodegaDeDestinoId` en `GET /inventarios/documentos` hace la lista «Por recibir» de una bodega:
  `?estadoDeTraslado=en_transito&estado=vigente&bodegaDeDestinoId=<bodega>`. (6) `bodegaNombre` de un documento usa
  `nombres_de_bodegas` cuando la bodega no se ve (el receptor ve de dónde viene el traslado). Pruebas: casos de uso y
  `inventarios-traslados-visibilidad.api.prueba.ts`.
- **2026-11-23 — INV-6, destinos según el tránsito.** `GET /inventarios/traslados/destinos` ahora mira
  `inventarios.traslados.con_transito`: con tránsito lista todas las bodegas activas (`nombres_de_bodegas`); sin tránsito, solo
  las activas que la seguridad por bodega deja ver al usuario (§3.5, §6.7), así no se revelan bodegas ajenas ni se ofrecen
  opciones que darían 422 `bodega_fuera_de_alcance`. Prueba de API para ambos modos.
- **2026-11-23 — INV-7 (Inventarios, servidor): saldos iniciales, pregunta de EM-2, aviso de la fecha de inicio y Excel.**
  Migraciones `0008_inv7_saldos_iniciales` (clase `saldo_inicial` en el `check` de documentos; `movimientos.fecha_de_capa`
  con su `check` `<= fecha` e índice parcial; único parcial `documentos_saldo_inicial_por_bodega_unico`: un documento vigente
  por bodega) y `0009_inv7_reubicar_saldos_iniciales` (función `security definer` **para revisión de seguridad**, ver abajo).
  **Rutas** `GET/POST /inventarios/saldos-iniciales`, `PUT/DELETE …/:movimientoId`, `GET …/exportar`, `…/plantilla`,
  `POST …/importar` con los permisos `inventarios.saldos-iniciales.ver/.crear/.editar/.eliminar/.importar/.exportar`.
  **Registrar** (`RegistrarSaldoInicial`): un renglón por llamada (artículo, bodega, lote, cantidad en cualquier unidad, costo
  total, fecha de la capa); solo con fecha de inicio, carga abierta, ningún cierre (`MesesCerrados.hayAlguno()`, hoy siempre falso
  hasta INV-8) y el método de costeo **ya elegido** (`metodo_de_costeo_sin_elegir`); va al documento `saldo_inicial` vigente de la
  bodega (se crea con el primero, fecha = día anterior al inicio, saltándose `fecha_anterior_al_inicio`) y reutiliza
  `RegistradorDeDocumento` (ahora acepta un documento existente y la causa del recálculo). El lote se elige por id o se escribe
  por código con su vencimiento (se busca y, si no existe, se crea; otro vencimiento = 400). Con PEPS la capa nace con la
  **fecha real de compra** (`fecha_de_capa`, que también reconoce un saldo inicial sin mirar el documento): el motor ordena las
  capas por ella (`MovimientoDeCosto.fechaDeCapa`), así una capa anotada después pero más antigua sale primero; sin fecha propia
  usa el día del documento. **Corregir y eliminar** (con la carga abierta): el movimiento deja de ser vigente
  (`desactivarMovimiento`; los renglones de un documento vigente muestran solo los vigentes), el costo se recalcula una vez con
  causa `saldo_inicial_corregido` (`existencia_negativa` si algo posterior lo consumió) y la auditoría guarda el renglón
  (`corregir` / `eliminar`); si un documento se queda sin renglones se anula (auditoría `anular` con su motivo fijo). Los dos
  candados del artículo se toman antes de releer el renglón. **Respuesta a `empresas.revisar_cierre_de_carga`**
  (`RevisarCierreDeCargaEnInventarios`): `sin_saldos_iniciales`, `existencias_sin_costo`, `lotes_vencidos` y
  `sin_conteo_de_respaldo` (todos avisos, nunca piden motivo), con las cifras de artículos con existencia, valor total, por tipo y
  por bodega (hasta 200); lee los movimientos **sin el alcance por bodega** (reconoce el saldo por `fecha_de_capa`) y los nombres
  de bodega con `nombres_de_bodegas`, así quien cierra sin ver todas las bodegas recibe lo de toda la empresa (prueba de API).
  **Aviso `empresas.fecha_de_inicio_por_cambiar`** (`ValidarFechaDeInicioEnInventarios`): rechaza con
  `inventario_con_fecha_fuera_de_la_carga` si hay un cierre, un movimiento vigente que no es saldo con fecha anterior a la nueva
  o una capa de saldo con fecha propia igual o posterior; si no, la función `inventarios.reubicar_saldos_iniciales(date)` mueve
  documentos y movimientos al nuevo día anterior. **PARA REVISIÓN DE SEGURIDAD:** la función es `security definer`, usa solo
  `app.empresa_id` (nunca un parámetro), no lee ni devuelve datos y existe porque los documentos llevan alcance por bodega y quien
  cambia la fecha puede no ver todas (un `UPDATE` normal dejaría sin mover las bodegas ajenas); sin `execute` para `public`.
  **Excel:** columnas Artículo (código), Bodega (código), Lote, Vencimiento del lote, Cantidad, Unidad, Costo total y Fecha de la
  capa; cada fila pasa por `RegistrarSaldoInicial` (todo o nada, ensayo, 5,000 filas del motor). **Decisiones del programador:**
  (1) un renglón por solicitud y el documento por bodega se agranda, en vez de mandar el documento entero; (2) el listado, la
  exportación y la API de saldos muestran los costos a quien tiene `saldos-iniciales.ver` / `.exportar` (son el dato que esa
  pantalla captura; `costos.ver` no aplica); (3) `hayConteos()` y `hayAlguno()` son constantes falsas hasta INV-9 e INV-8; (4) un
  cambio de fecha que mueve la capa por defecto se detecta porque su `fecha_de_capa` es igual a la del movimiento. **Pendiente:**
  el aviso del umbral de capitalización en cada renglón de `repuestos` y `suministros` (AFI-9, necesita la orden de Activos
  fijos), la pantalla (INV-7c) y que el cierre mensual (INV-8) lea los saldos. Pruebas: dominio y casos de uso en memoria
  (`saldo-inicial.prueba.ts`, `saldos-iniciales.prueba.ts`) y de API (`inventarios-saldos-iniciales*.api.prueba.ts`: registro,
  PEPS, corregir, eliminar, cuadre del kardex, cierre de la carga, fecha de inicio, Excel, alcance por bodega y reglas de la base).
- **2026-11-23 — INV-7 (Inventarios, servidor): correcciones de la revisión.** Migración
  `0010_inv7_saldo_inicial_sin_repetir`. (1) **Carrera al quitar el último renglón y agregar otro:** los candados eran por
  artículo y nada protegía el documento de la bodega; ahora `RepositorioDeDocumentos.bloquearSaldosInicialesDeBodegas` toma un
  `pg_advisory_xact_lock` por empresa y bodega (ordenado, después de los del artículo) antes de buscar el documento, de releer el
  renglón y de decidir anularlo (`RegistradorDeSaldos`, `RetiradorDeSaldos.tomar`, que en corregir también toma la bodega destino);
  prueba de API con borrar y agregar a la vez en 4 bodegas (falla sin el candado). (2) **Renglón repetido:** único parcial
  `movimientos_saldo_inicial_unico` (empresa, artículo, bodega, lote —nulo cuenta como uno— y fecha de la capa, solo vigentes) y,
  antes de él, `existeRenglon` en el caso de uso con el error `saldo_inicial_repetido` (422; por fila en Excel); se comprueba
  después de que la bodega se ve, para no revelar lo de una bodega ajena. (3) `conflictosConLaFechaDeInicio` solo cuenta capas
  vigentes. (4) `reubicar_saldos_iniciales` (reemplazada con `create or replace`, misma superficie de seguridad) mueve también
  `capas.fecha` a la fecha de capa de su movimiento. (5) **Costos:** sin `inventarios.costos.ver` la lista, el alta y la corrección
  llevan `costoTotal`, `costoUnitario` y `totales.valor` en `null` (`vista-de-saldos.ts`, recorte en el controlador) y el Excel de
  exportar da 403 (lleva el costo de cada renglón); se revoca la decisión (2) de arriba, que contradecía INV-A7. Importar sigue
  con `.importar`: el usuario escribe los costos. Pruebas nuevas: `inventarios-saldos-iniciales-revision.api.prueba.ts` y
  `saldos-iniciales-repetidos.prueba.ts`. **Pendiente:** la pantalla INV-7c debe pedir `costos.ver` para mostrar y capturar montos.
- **2026-11-23 — INV-7: la fecha de inicio ya no choca con el único de saldos.** Al adelantar la fecha de inicio,
  `reubicar_saldos_iniciales` podía llevar a la misma fecha de capa dos renglones de la misma llave (artículo, bodega,
  lote): uno con la capa por defecto y otro con capa propia igual al nuevo día anterior, y el único
  `movimientos_saldo_inicial_unico` respondía 409 sin decir qué corregir. `conflictosConLaFechaDeInicio` cuenta ahora
  esas llaves (`llavesQueSeJuntarian`, con la misma regla de la función) y el aviso se rechaza con
  `inventario_con_fecha_fuera_de_la_carga` y un mensaje que pide corregir la fecha de capa o eliminar los repetidos.
  Sin migración nueva. Pruebas: caso de uso en memoria y API (`inventarios-saldos-iniciales-carga`).
- **2026-11-23 — INV-8 (Inventarios, servidor): cierres mensuales y existencias al cierre.** Migración `0011_inv8_cierres`
  (`inventarios.cierres`, PK `(empresa_id, periodo)`, solo `politicaPorEmpresa`; `inventarios.existencias_al_cierre`, con llave
  al cierre, único parcial `(artículo, bodega, en_tránsito, período) where vigente` y `politicaPorAlcance(bodegas)`).
  **Rutas** `GET /inventarios/cierres`, `GET …/:periodo/revision`, `GET …/:periodo/existencias`, `POST …/:periodo/cerrar`
  (con la huella de la revisión, como Activos fijos) y `POST …/:periodo/reabrir`, con los permisos `inventarios.cierres.ver`,
  `.cerrar` y `.reabrir`; el período es siempre `aaaa-mm-01`. **Orden:** el mes siguiente al último cerrado; el primero, el de
  la fecha de inicio o el del primer movimiento; no se cierra un mes posterior al mes en curso (`mes_por_llegar`).
  **Foto** (`dominio/cierre/existencias-del-cierre.ts`, enteros y `BigInt`): se valúa al **último día del mes** con el saldo
  (cantidad y valor) del último movimiento vigente de cada artículo, aunque ya haya movimientos de meses posteriores; el
  valor del artículo se reparte entre sus bodegas y su renglón `en_transito_interno` según la cantidad, al costo del artículo en
  toda la empresa (§3.2), y el último renglón absorbe el redondeo (mitad hacia arriba; si con muchas partes la última quedara en
  negativo se reparte hacia abajo). Lo que viaja es la salida de un traslado vigente sin recepción vigente a esa fecha (se mira la
  fecha de la recepción, no el `estado_de_traslado` de hoy), así que recibirlo después no toca la foto. Si las bodegas no suman la
  cantidad del artículo, `foto_del_cierre_no_cuadra`. Se copian el tipo de inventario, el método que regía ese día y el
  régimen de ISR (`datos_fiscales_de_empresa`). **Revisar:** bloquea el mes anterior sin cerrar (o futuro), la carga inicial
  abierta con saldos iniciales y las recepciones vigentes de documentos del libro anulados (R-1); avisa de las líneas de la
  bandeja con fecha del mes o anterior, los traslados en tránsito y los lotes vencidos con existencia. **Pregunta a los demás
  módulos** (`preguntarATodos`, `inventarios.revisar_cierre_del_mes`, `{ empresaId, periodo }` → `{ nombreDelModulo,
  hallazgos: [{ codigo, nivel: bloquea|aviso, mensaje }] }`, declarada en `core/contratos/inventarios.contratos.ts`): lo que
  respondan entra a la revisión y a la huella; hoy nadie la responde. **Alcance:** revisar, cerrar y reabrir exigen ver todas las
  bodegas (`cierre_sin_alcance_total`, 422): la foto es de toda la empresa y reabrir actualiza todas sus filas (con alcance
  parcial la política dejaría algunas vigentes). **Candados:** cerrar y reabrir toman `pg_advisory_xact_lock` exclusivo de
  `inventarios.cierre:<empresa>`; los documentos ya lo tomaban compartido. `MesesCerradosEnLaBase` (reemplaza al puerto que
  decía «ninguno cerrado») toma el compartido **antes** de leer `cierres`, porque `exigirCargaAbierta` pregunta `hayAlguno()`
  antes de bloquear los artículos y un cierre en curso podía colarse. **Reabrir:** solo el último, con motivo; la foto queda
  `vigente = false` (no se borra); audita `reabrir` con el cierre y su valor por tipo; cerrar audita `cerrar`; ambos publican
  `inventarios.mes_cerrado` / `mes_reabierto` (`periodo`, `valorTotalCentavos`, `porTipo`). Sin `costos.ver` la foto lleva
  `costoUnitario` y `valor` en `null`; la lista, la revisión y los detalles de los rechazos recortan los montos igual
  (corregido el mismo día, ver la entrada siguiente). **Pruebas:** dominio (foto, redondeo, hallazgos, meses), casos de uso en memoria
  (`cierres.prueba.ts`), y de API: flujo con tránsito, huella y reapertura (`inventarios-cierres`), permisos, alcance, costos y
  aislamiento (`…-permisos`), hallazgos, pregunta a otros módulos, carga abierta y `saldos_con_cierres` (`…-hallazgos`) y
  **concurrencia** (`…-concurrencia`: cerrar a la vez que seis documentos del mismo mes —cada uno entra y está en la foto o se
  rechaza con `mes_cerrado`—, dos cierres del mismo mes, cerrar el siguiente contra reabrir el último, dos reaperturas).
  **Pendiente:** los avisos de ajustes por aprobar, conteos en curso, el conteo de diciembre (art. 42 num. 3) y deterioros sin
  revisar entran con INV-9, INV-10 e INV-12 (sus tablas no existen todavía); la pantalla INV-8c; el cambio de método
  (`CambiarMetodoDeCosteo`) que lee los meses cerrados.
- **2026-11-23 — INV-8, correcciones de la revisión.** (1) **Meses cerrados congelados:** `MesesCerrados.estaCerrado(periodo)`
  responde «período ≤ último mes cerrado» (antes solo miraba la fila de ese mes, y los meses anteriores al primer cierre
  contaban como abiertos): un documento fechado antes del primer cierre, o su anulación, da `mes_cerrado`. (2) **Sin montos
  a quien no los ve (§10.1, §5.10):** `ListarCierres`, `RevisarCierre`, `CerrarMes` y `ReabrirMes` reciben la vista; sin
  `costos.ver`, `valorTotal` va en `null` y `porTipo` vacío (en la lista, la revisión y los `detalles` de
  `cierre_con_bloqueos` y `revision_del_cierre_desactualizada`); sin alcance total, la lista también oculta
  `articulosConExistencia` y `valorTotal` (cifras de toda la empresa). La auditoría guarda el cierre completo. `cierres.ver`
  **no** es un permiso de contabilidad aparte: solo da lista y fechas. (3) **Aviso `lineas_por_recibir`:** cuenta las líneas
  de la bandeja con **fecha de emisión** hasta el último día del mes (filtro nuevo `emitidasHasta` de la consulta, sin
  tocar el `hasta` por período de la pantalla). Pruebas: casos de uso y API (fecha anterior al primer cierre, lista y
  revisión sin costos ni alcance, período del libro posterior a la emisión).
- **2026-11-23 — INV-8, interbloqueo entre cerrar un mes y cambiar la fecha de inicio.** El aviso
  `empresas.fecha_de_inicio_por_cambiar` llegaba con la fila de `cargas_iniciales` tomada `for update` y pedía el candado
  compartido del cierre (`hayAlguno()`); `CerrarMes` toma el candado exclusivo y luego esa fila `for share`: PostgreSQL
  abortaba una de las dos con 500. Ahora `MesesCerrados.hayAlgunoSinCandado()` (la misma consulta, sin candado) lo usa
  `ValidarFechaDeInicioEnInventarios`: la fila de la carga ya serializa ambos caminos. `exigirCargaAbierta` conserva
  `hayAlguno()` con candado. Prueba de API de concurrencia (`inventarios-cierres-fecha-de-inicio-concurrencia`): solo 200 o 422.
- **2026-11-24 — INV-9 (Inventarios, servidor): ajustes con aprobación, soportes, regla de IVA, error de registro y salidas
  especiales.** Migraciones `0012_inv9_ajustes_y_salidas_especiales` (tablas `ajustes` con alcance por bodega y
  `lineas_de_ajuste`; en `documentos`: clases `salida_especial` y `ajuste`, causas `retiro_del_dueno`/`donacion`/`muestra`,
  `serie_fel`, `numero_fel`, `autorizacion_fel`, `ajuste_id` único, soporte obligatorio también en la salida especial y checks
  por clase) y `0013_inv9_entradas_para_sobrantes` (función `security definer` `inventarios.entradas_del_articulo`, con
  `execute` solo para `arrancar_app`: el costo de un sobrante sale de las entradas de **todas** las bodegas aunque quien aprueba
  no las vea). **Dominio:** `regla-de-iva.ts` (`REGIMENES_DE_IVA_CON_DEBITO = ['general']`, V-3; sin datos fiscales asume el
  general y avisa), `ajuste.ts` (causas, signo, segregación de funciones), `correccion-de-salida.ts` (V-6, INV-A16),
  `costo-del-sobrante.ts` (V-5, sobre `costeo/sobrante.ts` y `ultima-entrada.ts`, que ya existían) y `salida-especial.ts` (avisos
  de V-7). **Casos de uso:** `RegistrarAjuste` (nace `por_aprobar`; con `requiere_aprobacion = false` aprueba en el mismo paso
  y exige también `ajustes.aprobar`, 403), `AprobarAjuste`/`RechazarAjuste`/`AnularAjuste`, `SubirSoporteDeAjuste` y
  `AbrirSoporteDeAjuste` (revisión fuera de la transacción, dueño `inventarios.ajustes`, solo mientras el ajuste espera),
  `RegistrarSalidaEspecial`, `AnotarFelDeSalidaEspecial` y la anulación de ambas con `AnularDocumento`. Un ajuste aprobado crea un
  solo documento `ajuste` con renglones que entran o salen (`RenglonDePlan.sentido`); el faltante sale al costo del método, el
  sobrante entra a costo fijo y el `error_de_registro` entra al costo de la salida que corrige, con `costo_del_metodo = false`.
  El soporte exceptúa del IVA un faltante solo con número **y** archivo. Eventos `inventarios.salida_especial` e
  `inventarios.ajuste_aprobado` (en los errores de registro lleva la salida corregida y su destino original, y no el destino del
  sobrante). Auditoría: aprobar = `autorizar`, rechazar = `descartar`, anular = `anular`, soporte = `adjuntar`, FEL = `corregir`.
  Rutas `/api/inventarios/ajustes…` y `/api/inventarios/salidas-especiales…`; permisos nuevos `ajustes.ver|crear|aprobar|anular`
  y `salidas-especiales.crear|editar|anular`. **Decisiones propias:** (1) no se anula una salida o un faltante que un error de
  registro vigente corrige (`documento_con_correcciones`): primero se anula la corrección; (2) el costo escrito de un sobrante sin
  referencia (§7.4 punto 4) se guarda en `lineas_de_ajuste.costo_total` mientras el ajuste espera, y al aprobar lo reemplaza el
  del movimiento; (3) `lineas_de_ajuste.orden` guarda el orden en que se escribieron las líneas; (4) `ajustes` aún no lleva
  `origen` ni `conteo_id` (llegan con INV-10); (5) el DTO de documento suma `serieFel`, `numeroFel`, `autorizacionFel` y
  `ajusteId`; (6) la revisión del cierre ya avisa de los ajustes por aprobar con fecha del mes o anterior (`ajustes_por_aprobar`,
  §6.11); (7) `destinoOriginal` de un error de registro sobre una salida especial o un faltante lleva `clase` y `destino: null`.
  Pendiente: INV-9c (pantallas) y los ajustes por conteo (INV-10). Pruebas: dominio, casos de uso en memoria y API (flujo, permisos y
  concurrencia, correcciones con mes cerrado, soportes, salidas especiales y tablas).
- **2026-11-24 — INV-9, correcciones de la revisión.** (1) Un `error_de_registro` solo corrige una salida de **la misma bodega** del
  ajuste (`SalidaCorregible.bodegaId`; si no, `error_de_registro_sin_salida`). (2) Con `inventarios.ajustes.requiere_aprobacion = false`
  ya no se aprueba al registrar un ajuste con un faltante de causa exceptuada (perecedero, caso fortuito, robo): como el archivo del
  soporte se sube después, queda `por_aprobar` hasta tenerlo y se aprueba con el soporte, y así no viaja con `requiere_factura`
  falso. **Decisión provisional por la más simple (el arquitecto no estaba disponible); confirmar con él.**
  (3) Con la aprobación apagada, `AprobarAjuste` deja aprobar lo propio (`permitido = aprobarLoPropio || !requiereAprobacion`), para que
  el faltante exceptuado no quede atascado en `por_aprobar` (§6.9). **Pendiente de decisión del arquitecto:** la FEL del faltante de
  un ajuste sin causa exceptuada (§0, §10.2, §13). Hoy el check `documentos_fel_de_salida_especial` solo la admite en la clase
  `salida_especial` y no hay caso de uso ni ruta `PUT …/fel` para un ajuste; el reporte de ajustes de INV-13 no podrá distinguir
  «FEL anotada» de «pendiente» hasta que se defina dónde se guarda (en el ajuste o en la línea) y su permiso.
- **2026-11-24 — INV-10 (Inventarios, servidor): inventario físico.** Migraciones `0014_inv10_conteos` (tablas `conteos`, con
  alcance por bodega y un solo conteo `en_curso` por bodega, y `lineas_de_conteo`; en `ajustes`, `origen` y `conteo_id` con
  FK compuesta, check `(origen = 'conteo') = (conteo_id is not null)` y único parcial: un ajuste por conteo) y
  `0015_inv10_bodega_en_conteo` (función `security definer` `inventarios.bodega_en_conteo(uuid)`, solo la empresa activa y
  solo «sí/no», con `execute` para `arrancar_app`: **PARA REVISIÓN DE SEGURIDAD**, porque el bloqueo debe alcanzar a quien no
  ve esa bodega). **Dominio:** `conteo.ts` (estados, `diferenciasDelConteo`: faltante `sin_causa_exceptuada`, sobrante
  `sobrante`, lo no contado cuenta cero) y `errores-de-conteo.ts` (`bodega_en_conteo`, `conteo_en_curso_en_la_bodega`,
  `conteo_no_en_curso`, `conteo_con_pendientes`, `conteo_invalido`, `bodega_con_conteo_en_curso`,
  `articulo_en_conteo_en_curso`). **Casos de uso:** `AbrirConteo` (copia las existencias de la bodega o de una categoría con
  `congelado_en = now()`; copia al conteo `bloquea_la_bodega` de `inventarios.conteos.bloquear_bodega`, para que lo pactado no
  cambie con la configuración), `ContarArticulo` (por id, código o código de barras, en cualquier unidad del artículo; gana la
  última lectura; un artículo fuera de la lista entra con teórica 0 y en un conteo parcial debe ser de la categoría),
  `CerrarConteo` (los no contados exigen `confirmarNoContados`; crea el ajuste `por_aprobar` con origen `conteo`, sin ajuste si no
  hay diferencias), `AnularConteo` (solo en curso; audita `anular` con lo contado), `ListarConteos`, `ObtenerConteo` y
  `ObtenerActaDeConteo` (con la nota de si la bodega siguió en movimiento) y, para lo que §6.10 pide («quien aprueba la cambia y
  adjunta el soporte»), `CorregirLineaDeAjuste` (`PUT /api/inventarios/ajustes/:id/lineas/:lineaId`, con `ajustes.aprobar`: causa,
  número del soporte y, en un sobrante, su costo; solo ajustes de conteo por aprobar). **Bloqueo:** `RegistradorDeDocumento` y
  `AnularDocumento` llaman a `BodegasEnConteo.exigirLibre`, que toma el candado compartido de la bodega (el conteo toma el
  exclusivo al abrir, así un movimiento en camino termina antes y uno posterior ve el conteo) y pregunta a la función. **Cierre
  del mes:** avisos `conteos_en_curso` y, en diciembre, `sin_conteo_en_el_ano` (art. 42 num. 3); `hayConteos` del cierre de la
  carga inicial ya mira los conteos cerrados. Inactivar una bodega o un artículo con un conteo en curso se rechaza. Rutas
  `/api/inventarios/conteos` (abrir, `:id/contar`, `:id/cerrar`, `:id/anular`, `GET`, `:id`, `:id/acta`); permisos `conteos.ver|crear|contar|cerrar|anular`.
  **Decisiones propias:** (1) la existencia «al cerrar» es la de la tabla `existencias` en ese momento (es lo mismo que la teórica
  más los movimientos registrados después de congelarla y no depende de reconstruirlos; sin bloqueo, el acta lo dice con
  `bloqueaLaBodega = false`); (2) el ajuste nace siempre `por_aprobar`, aunque la empresa apague la aprobación (§6.10); (3) el
  conteo guarda `bloquea_la_bodega` y `existencia_al_cerrar` por línea, columnas que el diseño no listaba; (4) el bloqueo también
  rechaza anular un documento de la bodega, incluido un ajuste aprobado; (5) el conteo toma `fecha` al abrirse (por omisión hoy);
  (6) el ajuste de un conteo no lleva el tope de 200 líneas del ajuste manual. Pruebas: dominio, casos de uso en memoria y API
  (flujo, bloqueo, permisos, alcance, aviso del cierre y carrera entre abrir y un movimiento). Pendiente: INV-10c (pantalla de
  conteo con lector) y el acta imprimible del cliente.
- **2026-11-24 — INV-10b (Inventarios): correcciones de la revisión del conteo.** (1) `AbrirConteo` exige el mes de la fecha
  abierto (`mes_cerrado`) y, con fecha pasada, que la bodega no tenga movimientos vigentes posteriores
  (`conteo_con_movimientos_posteriores`): la teórica es la de hoy y no sirve para una fecha anterior. (2) `CerrarConteo`, si hay
  diferencias, rechaza con `mes_cerrado` cuando el mes de la fecha del conteo se cerró mientras se contaba (no nace un ajuste que
  no se podría aprobar). (3) `RetiradorDeSaldos.tomar` llama a `exigirLibre`: eliminar o corregir un saldo inicial respeta el
  bloqueo de la bodega (INV-A8). (4) y (5) **Cambia la regla escrita en §6.10:** la existencia «al cerrar» de cada línea ya no es
  la de la tabla `existencias` filtrada por categoría, sino la teórica más los movimientos vigentes de la bodega, artículo y
  lote con `creado_en` entre `congelado_en` y `contado_en` (para la no contada, el cierre): lo que se mueve después de contar
  no es diferencia y un cambio de categoría no la inventa. Puerto `existenciaDeLasLineas`. **Pendiente:** que `contador-guatemala`
  confirme la regla; un movimiento anulado después de contado deja de verse (no se guarda cuándo se anuló), con lo que su efecto
  se trata como si nunca hubiera ocurrido; y `creado_en` es la hora de inicio de la transacción del movimiento.
- **2026-11-24 — INV-10c (Inventarios): horas de la base en el conteo sin bloqueo.** (1) La existencia «al cerrar» resta los
  movimientos ya incluidos en la teórica (`creado_en <= congelado_en`) cuyo documento se anuló entre `congelado_en` y
  `contado_en` (o el cierre), con `documentos.anulado_en`: anular durante el conteo una entrada que ya estaba en la teórica no
  crea un faltante falso. (2) `movimientos.creado_en` ahora es `clock_timestamp()` (migración 0016), `conteos.congelado_en` se
  toma con `clock_timestamp()` ya bajo el candado exclusivo de la bodega y `documentos.anulado_en` también; así un movimiento
  que empezó su transacción antes de abrir el conteo pero se registró después queda después de congelar. Pendiente: sin
  prueba de concurrencia real (solo se revisa el valor por omisión y la hora de congelado).
- **2026-11-24 — INV-11 (Inventarios, servidor): costos adicionales.** Migración `0017_inv11_costos_adicionales` (la clase
  `costo_adicional` en el `check` de clases; sin bodega; o factura del libro o soporte escrito, nunca los dos o ninguno).
  `POST /inventarios/costos-adicionales` (`inventarios.costos-adicionales.crear`) y `POST …/:id/anular` (`.anular`, con auditoría
  `inventarios.costos-adicionales`): el monto se reparte entre recepciones elegidas por valor, cantidad, peso (cantidad por
  `peso_kg_por_unidad_base`, en enteros) o a mano (las partes suman el monto); el motor existente de V-2 decide el absorbido (factor
  exacto con promedio, capa en su posición con PEPS) y lo demás va a resultados, y una salida anterior registrada o anulada después
  vuelve a repartir con su rastro en `recalculos` y en `costo_recalculado`. Con una línea de factura del libro (flete facturado, que
  debe estar marcada inventario) la línea queda aplicada por el monto: `aplicadoSql` suma los repartos y no se pasa de su costo;
  anular o eliminar esa factura en el libro se rechaza como con las recepciones (R-1). El evento `costo_ajustado` lleva ahora
  `documentoDeCompraId` nulo y `soporte` (en positivo para el costo adicional). Se corrigió un error de la lectura de movimientos:
  la subconsulta del monto del reparto comparaba una columna consigo misma y fallaba (más de una fila) cuando una entrada recibía
  dos repartos. Pendiente: INV-11c (pantalla «Costo adicional»).

- **2026-11-24 — INV-9c (Inventarios, cliente): pantallas de Ajustes y salida especial.** **Ajustes** (Operación, `inventarios.ajustes.ver`):
  lista (abre en «Por aprobar», filtros de estado, bodega y fechas, «Quitar filtros» muestra todos), formulario en página
  (`CamposDeAjuste`, `SeccionDeLineasDeAjuste`, `FilaDeLineaDeAjuste`) y ficha con aprobar (confirmación que dice qué cambia),
  rechazar y anular (con motivo) y, línea por línea, adjuntar o abrir el soporte (acta o denuncia, PDF o foto, solo mientras el
  ajuste espera). Cada línea elige «falta» o «sobra» (el cliente manda la cantidad con signo), la causa según el tipo (P-3 a: sin
  causa de merma normal), el número del acta y, en un `error_de_registro`, la salida que corrige (INV-A16 a: no se ofrecen las salidas
  a obra o uso propio); en un sobrante, el costo solo si se ve `costos.ver`. **Salida especial:** formulario en página
  (retiro del dueño, donación, muestra; soporte obligatorio, aviso del IVA según la causa con el texto de §6.6 y FEL opcional),
  botón «Salida especial» en Movimientos y, en la ficha del movimiento, «Anotar o corregir factura FEL» (`salidas-especiales.editar`)
  y la anulación con su propio permiso. El documento de un ajuste enlaza al ajuste y no ofrece «Anular» (se anula desde el ajuste).
  Lógica pura con pruebas: `edicion-de-ajuste`, `detalles-de-ajuste`, `opciones-de-salidas-corregibles`, `edicion-de-salida-especial` y
  `detalles-de-documento`. **Pendientes:** (1) el DTO del ajuste no dice si quien mira puede aprobarlo (aprobar lo propio): el botón
  «Aprobar» se ve con el permiso y el servidor responde por qué no; convendría un `puedeAprobar` en el DTO; (2) el selector de la
  salida que corrige no ofrece los faltantes de un ajuste (el DTO de documento no indica el sentido del renglón) ni sabe si el mes ya
  está cerrado: lo dice el servidor al guardar; (3) la FEL del faltante de un ajuste sigue pendiente de decisión (ver INV-9);
  (4) el bloque «Sin clase de la SAT» (INV-P14 c) es del reporte semestral de INV-13, no de esta pantalla.
  Corrección de la revisión: la ficha avisa (`avisosDeLaFicha`) de los faltantes de causa exceptuada sin número de acta, que el servidor grava con IVA aunque tengan archivo; el número no se agrega después (hay que rechazar y registrar de nuevo), y la ayuda del campo del formulario lo dice.

- **2026-11-24 — INV-10c (Inventarios, cliente): inventario físico desde el teléfono.** Pantallas `Inventario físico` (lista con
  filtros y «Abrir inventario físico»), conteo (`/inventarios/conteos/:conteoId`) y acta imprimible; menú de Operación, permisos
  `conteos.ver|crear|contar|cerrar|anular`. **Pieza compartida con AF-12c** en el core: `LectorDeCodigos.vue`,
  `usarLectorDeCodigos` y `utilidades/lector-de-codigos.ts` (códigos de barras y QR con la cámara trasera). **Decisión propia:**
  sin dependencia nueva, solo `BarcodeDetector` del navegador (Chrome y Android); donde no existe (Safari en iPhone, Firefox) o no hay
  https, la pantalla lo dice y se escribe el código o se usa un lector de mano (que teclea y envía Enter). Lo que Activos fijos
  decida sobre una librería de respaldo (revisada por `seguridad`) se agrega dentro de `usarLectorDeCodigos` sin tocar las pantallas.
  **Decisiones de interfaz:** se cuenta a ciegas (mientras está en curso no se ve la existencia esperada ni la diferencia; salen
  al cerrar y en el acta); un código con varios lotes pide elegir el lote; un código que no está en la lista se envía al servidor
  para que lo busque (código de barras) y lo agregue con existencia 0; volver a contar avisa que reemplaza lo anterior; cerrar
  muestra el resumen (contados, sin contar, faltantes, sobrantes, cuadran), exige confirmar los no contados y dice que el ajuste
  nace por aprobar. Cantidad contada en la unidad base. **Pendiente:** contar en otra unidad de medida; el selector de bodega de
  «Abrir» necesita `bodegas.ver`; la pantalla de ajustes (enlace desde el cierre) llega con su paso; sin prueba en navegador real
  de la cámara (la lógica pura tiene pruebas; el acceso a cámara no).
- **2026-11-25 — INV-10c (Inventarios, cliente): correcciones de la revisión.** La línea del conteo trae `articuloCodigoDeBarras` y la lectura la busca (antes solo el código interno, y el EAN de un artículo ya listado se tomaba por nuevo). La cantidad rechaza lo que parece un código (8 o más dígitos o igual al código leído). Tras anotar o cancelar el foco vuelve a «Código o nombre» (lector de mano). `usarLectorDeCodigos` acepta `pausado()` y `LectorDeCodigos` la prop `pausado`: la cámara no lee mientras hay una lectura sin anotar o en envío (reutilizable en AF-12c).
- **2026-11-25 — INV-10c (Inventarios, cliente): segunda ronda de correcciones.** Una cantidad válida ya no se bloquea: igualar el código leído o ser un entero de 8 dígitos o más es una advertencia (`advertenciaDeLaCantidad`) que se confirma pulsando Anotar otra vez, y solo se compara con lo que de verdad se leyó o escribió (no con el código que pone «Contar» de la tarjeta). Un artículo con lotes siempre pide el lote (aunque la lista tenga uno solo) y ofrece «Otro lote» (`SelectorDeLoteDeConteo`: lotes del artículo, filtro por código); un lote fuera de la lista se cuenta con existencia esperada 0. Un código fuera de la lista se reconoce con la lista de artículos y, si lleva lotes, pide el lote. Crear un lote nuevo desde el conteo no se hace: se registra antes en la ficha del artículo.
- **2026-11-18, Multimoneda MM-4 (Plataforma: monedas y tipos de cambio).** **Servidor (lo que MM-3b dejó):**
  `GET /api/tipos-de-cambio/consultas?limite=&moneda=` (soporte): `{ hoy, series, consultas }` con el estado de cada moneda
  con código (última fecha con tipo, días de atraso y `atrasada`: el dólar con más de 1 día de calendario, las demás con más de
  3 días hábiles, solo si están activas) y la bitácora reciente (sin quién la disparó, solo `aPedido`; tope de 200 filas).
  `GET /api/monedas/banguat/:codigo/muestra?moneda=` (soporte, 10 por minuto por usuario, 429 `demasiadas_muestras_del_banguat`):
  los últimos 7 días del código sin guardar nada y con su fila en la bitácora (`vuelta = 'muestra'`, con quién la pidió); un
  Banguat caído vuelve como `resultado: 'error'` y no como error HTTP; código fuera de la lista, retirado o excluido da 422.
  `POST /api/monedas/banguat/actualizar` ahora responde `{ consulta, lista }` (`consulta` = resultado, nuevas, no disponibles y
  hora). Relleno al unir un código: `EditarMoneda` avisa, ya confirmada la transacción, cuando la moneda queda **activa con
  código** (se le unió el código o se activó) y `CargarTiposDeCambio.rellenarMoneda` trae sus 45 días con huecos en segundo
  plano (si otra carga corre no hace nada: lo cubre el relleno diario); solo con `CARGAR_TIPOS_DE_CAMBIO=true`, porque la carga
  automática sigue apagada por omisión. **Cliente** (`modulos/core`, rutas `/plataforma/monedas` y `/plataforma/tipos-de-cambio`,
  menú Soporte): `PlataformaMonedas.vue` (tarjetas con filtros «Con código» y «Activas», aviso de atraso, ventana de edición
  con interruptor Activa deshabilitado con su porqué, selector «Moneda del Banguat» ordenado por nombre con las de otra moneda
  deshabilitadas, «Ver muestra», letras, confirmación al desactivar o quitar el código y «Actualizar lista del Banguat» con su
  última fecha) y `PlataformaTiposDeCambio.vue` (estado de cada serie, calendario del mes por moneda con origen por día y lista en
  el celular, ingresar o corregir con historial de versiones, resumen y variación contra el vigente antes de guardar, «Cargar
  ahora» con resultado por moneda y bitácora con vuelta, moneda, qué hacer ante cada resultado y los avisos de variación). Lógica
  pura con pruebas: `edicion-de-moneda.ts`, `lista-de-monedas.ts`, `calendario-de-tipos.ts`, `edicion-de-tipo-manual.ts`,
  `bitacora-del-banguat.ts`; `formatearTipoDeCambio` en `utilidades/formato.ts`. Las dos páginas piden empresa activa
  (las rutas del servidor la exigen para soporte, como el resto de `configuracion.*`). **Pendiente:** aviso de «cruce implícito»
  de A.7 (hoy solo se ven los avisos de más de 3 % que guarda la bitácora); que «Cargar ahora» no corra dentro de la
  solicitud HTTP; QA en el navegador con el servidor falso del Banguat; y C-1 a C-4 desde otra red antes de encender la carga.
- **2026-11-19 (CC-3, Caja chica, comprobantes, servidor)**: orden `caja-chica.recibir_documento` (la atiende el módulo en la
  transacción del libro): el documento **siempre** entra a la bandeja (`fondo_id` nulo) con `monto = total − retenciones`,
  `monto_retenido`, proveedor, activo fijo y, en la nota de crédito, el comprobante de su factura (si no está aquí,
  `factura_de_la_nota_no_recibida_en_caja_chica`; una factura del sistema anterior tampoco puede estar aquí). Con retención
  no se asigna nunca al recibir (aviso «Quedó en la bandeja de Caja chica: lleva retención de Q…»); sin retención y con
  `referenciaDeDestino` intenta asignarlo y, si no puede (referencia que no es uuid, fondo ajeno o cerrado, fecha, tope,
  efectivo), queda en la bandeja y el libro recibe el porqué como aviso. Rutas (`/api/caja-chica`): `GET /bandeja`
  (`fondos.ver`, filtros proveedor, fechas y `conRetencion`, con `puedeAsignarConRetencion`), `GET /fondos/:id/comprobantes`
  (`estado` pendiente | repuesto | anulado | todos, con totales), `POST /fondos/:id/comprobantes/documentos` (1–100 a la vez,
  todo o nada, las notas después de sus facturas), `POST /fondos/:id/vales-de-gasto`, `POST /comprobantes/:id/devolver-a-la-bandeja`
  (`comprobantes.crear`) y `POST /comprobantes/:id/anular` (`comprobantes.anular`, solo vales de gasto). Reglas al asignar: fecha
  no futura ni anterior a la apertura, la nota al fondo de su factura (`nota_en_otro_fondo`), tope (`fondo.tope` o
  `caja-chica.comprobantes.tope_por_omision`, cero = sin tope; lo que resta no pasa de tope) con `sobre-el-tope` y motivo,
  **excepción de retención** (§5.4 g: `retencion_sin_permiso` 403, `motivo_con_retencion_obligatorio`, un motivo sin retención
  es `motivo_con_retencion_sin_retencion`; `asignado_por` es quien autorizó y entra una auditoría `autorizar` con el
  comprobante de la bandeja y el motivo), que el efectivo esperado no quede negativo (`comprobantes_mayores_que_el_efectivo`,
  con el neto) y la bancarización con la orden del libro (con `bloquear` marca `sin_bancarizar` y avisa; con `avisar` solo
  avisa; la nota de crédito no se evalúa; va `monto + monto_retenido`). Devolver a la bandeja (auditoría `corregir`, limpia
  fondo, motivos y marcas y vuelve a la fecha de emisión; no si está repuesto, ni una factura con notas en el fondo, ni sacar una
  nota que deje el efectivo en negativo). Vales de gasto: número `caja-chica.vales`, no deducible, tope
  `caja-chica.vales_de_gasto.tope` con el mismo permiso de excepción, apagables con `caja-chica.vales_de_gasto.permitidos`
  (variables nuevas en `configuracion.ts`, niveles empresa e instalación). Avisos del libro `documento_por_anular` (anula el
  comprobante, auditoría `anular`) y `documento_por_eliminar` (audita `eliminar` y borra el comprobante); repuesto lo rechaza
  (`comprobante_repuesto`). Respuesta a `libro-de-compras.pagado_al_proveedor_en_el_mes`: migración `0004` de `caja_chica` con la
  función `security definer` `caja_chica.pagado_en_efectivo_al_proveedor` (toma la empresa de `app.empresa_id`, suma **todos**
  los fondos aunque el usuario no los vea, devuelve solo total y cantidad; comprobantes asignados, vigentes, que no restan,
  `monto + monto_retenido`). Eventos nuevos `caja-chica.comprobante_asignado` y `comprobante_quitado`. Decisiones:
  `documento_por_eliminar` **elimina** el comprobante (en vez de anularlo, como dice §5.9) porque la llave al libro es
  `no action` y borraría imposible; la etiqueta de la pregunta es genérica («Caja chica: N comprobantes») para no mostrar fondos
  que el usuario no ve; la lista de un fondo trae todos los de su estado, sin paginar ni `corte` (el corte es de CC-10);
  `DatoInvalido` del motivo sin retención responde 400. Corregido
  en la revisión (ver la entrada siguiente).
- **2026-11-19 (CC-3, corrección de la revisión, avisos del libro)**: si quien anula o elimina en Libro de compras no tiene
  asignado el fondo del comprobante, RLS lo oculta y el aviso lo tomaba por «no está aquí»: el libro anulaba el documento y el
  comprobante seguía vigente (o el DELETE chocaba con la llave `no action` y salía un 500). Como todo documento con destino
  `caja-chica` crea su comprobante al recibirse, no verlo se rechaza: error nuevo `ComprobanteEnFondoNoAsignado` (422,
  `comprobante_en_fondo_no_asignado`, «El documento está en un fondo de Caja chica que usted no tiene asignado…»), en
  `documento_por_anular` y en `documento_por_eliminar`; el libro no cambia nada. Decisión propia: se prefirió el error a abrir la
  lectura del alcance (habría que dejar a Libro de compras modificar comprobantes de fondos ajenos). Ya no es idempotente ante un
  comprobante que no existe (antes lo ignoraba); sí lo sigue siendo ante uno ya anulado. Prueba de API con un usuario del libro sin
  el fondo. Sin migraciones.
- **2026-11-19 (CC-4, Caja chica, reposiciones, servidor)**: reponer un fondo y anular la reposición, sin migraciones (las tablas
  `reposiciones` y `reposicion_comprobantes` ya venían de CC-1). Rutas (`/api/caja-chica`): `GET /fondos/:id/reposiciones` (lista
  sin líneas), `GET /fondos/:id/solicitud-de-reposicion` (lo pendiente con su total y su reparto, para presentarla antes de
  reponer), `GET /reposiciones/:id` (ficha con líneas y desglose, para imprimir), las tres con `fondos.ver`;
  `POST /fondos/:id/reposiciones` (`reposiciones.crear`) y `POST /reposiciones/:id/anular` (`reposiciones.anular`).
  *Reponer*: el fondo abierto y bloqueado, los comprobantes bloqueados por id (del fondo, vigentes, sin otra reposición:
  `comprobante_no_es_del_fondo`, `comprobante_ya_anulado`, `comprobante_repuesto`), total firmado mayor que cero
  (`reposicion_sin_monto`; las notas de crédito y los sobrantes restan), fecha no futura ni anterior a la apertura ni a un
  comprobante (`fecha_de_la_reposicion_invalida`). Desglose por concepto de Bancos (regla pura `desglosarLaReposicion`):
  `reintegro_de_caja_chica` (sin activo fijo, menos lo que resta), `reintegro_de_caja_chica_de_activo` y
  `faltante_de_efectivo`; si lo que resta deja una parte en negativo se rebaja de activo y luego de las otras; las partes en
  cero no se mandan. Orden `emitir_cheque_de_origen` (a nombre del custodio vigente u otro, nunca al portador, no negociable
  por omisión) o `registrar_nota_de_origen` (débito), con la reposición como origen (su `id` se genera antes); número
  `caja-chica.reposiciones`; `libro-de-compras.marcar_procesado(true)` por cada documento. Separación de funciones (CC-k):
  variable nueva `caja-chica.control.separacion_de_funciones` (`avisar` por omisión | `bloquear`; desde AUD-1, solo empresa y con motivo);
  si quien repone es el custodio vigente, `avisar` lo deja marcado (`la_hizo_el_custodio`) y lo avisa en la respuesta, y
  `bloquear` lo rechaza (`separacion_de_funciones`, 422). *Anular*: fondo abierto, reposición vigente y no la del cierre
  (`reposicion_ya_anulada`, `reposicion_del_cierre`), `reposicion_cobrada` si el movimiento está conciliado (se revisa en
  Caja chica, con su mensaje, antes de pedir nada a Bancos), que el efectivo alcance para lo que vuelve a pendientes
  (`comprobantes_mayores_que_el_efectivo`); orden `anular_movimiento_de_origen` y fecha contable como CP5-a (la del cheque sin
  inverso, la del inverso con él); líneas `vigente = false`, `marcar_procesado(false)` de los documentos, auditoría `anular` con la
  reposición como estaba (con líneas y desglose) y motivo. *Aviso de Bancos* `movimiento_por_cambiar`: el módulo lo escucha
  una sola vez, así que `composicion/avisos-de-bancos.ts` lo reparte: si el movimiento es de una reposición que el usuario ve,
  la anula con la forma y la fecha del aviso sin volver a ordenar a Bancos (cualquier otro cambio, `movimiento_de_caja_chica`);
  si no, lo atiende el manejador de los fondos de CC-2 (un usuario de Bancos sin el fondo asignado sigue recibiendo
  `movimiento_de_caja_chica`). Eventos `caja-chica.reposicion_registrada` y `reposicion_anulada` (líneas con documento,
  concepto del vale, activo fijo y deducible, y el desglose). Decisiones: (1) la solicitud no agrupa por concepto de gasto del
  libro (un documento puede tener varias líneas de concepto): agrupa por los tres conceptos de Bancos y lista los pendientes;
  (2) anular exige el fondo abierto (un fondo cerrado no recupera pendientes); (3) la reposición compensada del cierre (CC-7) no
  se anula desde aquí; (4) los vales provisionales abiertos (CC-6) no excluyen comprobantes: se escogen a mano por id.
- **2026-11-19 (CC-4, corrección de la revisión)**: la línea de una reposición anulada (`vigente = false`) sigue atando al
  comprobante por la llave `(comprobante_id, empresa_id, fondo_id)`, así que devolverlo a la bandeja (`fondo_id = null`) o
  borrarlo (aviso `documento_por_eliminar` del libro) fallaba con 23503. Decisión: se conserva el historial y se rechaza
  con el error propio `comprobante_con_reposicion_anulada` (422) en `DevolverALaBandeja` y `EliminarPorAviso`
  (puerto nuevo `tuvoReposicionAnulada`); lo que sí cabe es anular el documento. Sin migración. Pruebas de API de ambos flujos.
- **2026-11-19 (CC-5, Caja chica, arqueos, servidor)**: arqueos del fondo, sin migraciones (las tablas `arqueos` y el
  faltante/sobrante como comprobante ya venían de CC-1). Rutas (`/api/caja-chica`): `GET /fondos/:id/arqueos` (lista) y
  `GET /arqueos/:id` (acta: conteo por denominación con subtotales, cifras que decía el sistema, motivo, destino y el
  comprobante del ajuste), con `fondos.ver`; `GET /fondos/:id/arqueos/propuesta` (monto, pendiente, vales, efectivo
  esperado, denominaciones y pendientes por ver) y `POST /fondos/:id/arqueos` con `arqueos.crear`; `POST /arqueos/:id/anular`
  con `arqueos.anular`. *Registrar*: fondo abierto y bloqueado; conteo `[{ denominacionCentavos, cantidad }]` validado en el
  dominio (denominaciones de Q200 a Q0.01, sin repetir, cantidades enteras; `conteo_invalido`); `realizadoEn` opcional con zona,
  ni futuro ni anterior a la apertura (`fecha_del_arqueo_invalida`); `diferencia = contado + valoresPorCambiar - esperado`.
  Con diferencia: `motivoDeDiferencia` obligatorio y, con faltante, `destinoDelFaltante` (`perdida` o `cobrar_al_custodio`,
  C10); sin diferencia o con sobrante no se admiten motivo ni destino que no aplican (`dato_de_diferencia_que_no_aplica`).
  Con diferencia nace el comprobante `faltante` (monto positivo) o `sobrante` (resta) del mismo fondo con `arqueo_id`, y se
  audita `ajustar` (recurso `caja-chica.arqueos`, `anterior` = `FondoDto` antes del ajuste, motivo); sin diferencia no hay
  auditoría. Número `caja-chica.arqueos`. CC-k: si quien arquea es el custodio vigente, la variable
  `caja-chica.control.separacion_de_funciones` avisa (queda `lo_hizo_el_custodio`) o bloquea
  (`separacion_de_funciones_en_el_arqueo`). *Anular*: fondo abierto, arqueo vigente, su faltante o sobrante no repuesto
  (`arqueo_con_comprobante_repuesto`: primero se anula la reposición) y, si era un sobrante, el efectivo esperado no queda
  negativo; anula el arqueo y su comprobante, audita `anular` con el `ArqueoDto` y publica `arqueo_anulado`. Aviso «sin arqueo»
  (CC-l, opcional): variable nueva `caja-chica.arqueos.dias_para_avisar` (30; 0 = sin aviso; empresa e instalación); la lista,
  la ficha del fondo y la propuesta lo agregan a `avisos` si pasaron más días desde el último arqueo vigente (o desde la
  apertura si nunca se arqueó). Eventos `caja-chica.arqueo_registrado` (con diferencia y destino) y `arqueo_anulado`
  (contrato en `caja-chica.contratos.ts`). `Comprobante` y `ComprobanteDto` ganan `destinoDelFaltante`. Decisiones:
  (1) el día contable del arqueo es el de `realizadoEn` tal como se escribió (primeros diez caracteres), no el de UTC;
  (2) el arqueo no guarda el destino: vive solo en el comprobante del faltante; (3) el arqueo no pide `comprobantes.anular`
  para anular su ajuste: lo cubre `arqueos.anular` y su entrada de auditoría; (4) la propuesta pide `arqueos.crear`.
- **2026-11-19 (CC-5, corrección)**: el día contable de un conteo sale siempre de la zona horaria de la empresa
  (`fechaLocalEn` con `PoliticaDeZonaHoraria`, en `dia-del-arqueo.ts`), no de los caracteres de `realizadoEn` ni de UTC: una
  hora con `Z` ya no se rechaza como futura ni se fecha un día después, y la anulación de un arqueo cuadrado de la noche dice
  el mismo día que `arqueo_registrado`. `DependenciasDeArqueos` agrega `zonaHoraria`.
- **2026-11-19 (CC-6, Caja chica, vales provisionales, servidor)**: sin migraciones (la tabla `vales_provisionales` y la llave
  `vale_provisional_id` ya venían de CC-1). Rutas (`/api/caja-chica`): `GET /fondos/:id/vales-provisionales` (lista) y `GET
  /vales-provisionales/:id` (ficha con sus comprobantes, lo gastado y lo devuelto), con `fondos.ver`; `POST
  /fondos/:id/vales-provisionales` (`vales.crear`), `POST /vales-provisionales/:id/liquidar` (`vales.liquidar`) y `POST
  /vales-provisionales/:id/anular` (`vales.anular`). *Entregar*: fondo abierto y bloqueado; `entregadoA` (nombre) o
  `entregadoAUsuarioId` (usuario activo de la empresa, que da el nombre); monto positivo que no pase del efectivo esperado
  (`vale_mayor_que_el_efectivo`); fecha ni futura ni anterior a la apertura (`fecha_del_vale_invalida`); número del talonario
  `caja-chica.vales`, compartido con los vales de gasto; sin auditoría ni evento (no hay partida). *Liquidar*: un solo paso
  todo o nada con `documentos` de la bandeja y `valesDeGasto` nuevos (puede ir sin ninguno: se devuelve todo); el vale se libera
  primero y cada comprobante entra al fondo atado al vale con las reglas de siempre (tope, retención con su auditoría
  `autorizar`, bancarización y que el efectivo alcance; `AsignadorDeDocumentos` y `RegistradorDeValesDeGasto`, extraídos de
  `AsignarDocumentos` y `RegistrarValeDeGasto`); `devuelto = max(0, monto - gastado)` con las notas de crédito restando; fecha de
  liquidación entre la entrega y hoy. Publica `comprobante_asignado` por cada uno. *Anular*: vale abierto, sin comprobantes,
  fondo abierto; audita `anular` (recurso `caja-chica.vales-provisionales`, `anterior` = `ValeProvisionalDto`, motivo).
  Un comprobante con el que se liquidó un vale no vuelve a la bandeja (`comprobante_de_un_vale`). Aviso «vale viejo»: variable
  nueva `caja-chica.vales_provisionales.dias_para_avisar` (5; 0 = sin aviso; empresa e instalación); lo agregan a `avisos` la
  lista de vales, la ficha y la lista de fondos (`valeMasViejo` nuevo en `FondoResumenDto`) y la propuesta de arqueo.
  `Comprobante` y `ComprobanteDto` ganan `valeProvisionalId`. Decisiones: (1) liquidar es un paso y no se agrega
  `valeProvisionalId` a la ruta de vales de gasto (con comprobantes atados a un vale abierto el efectivo esperado contaría dos
  veces); (2) quien liquida no necesita `comprobantes.crear` (como abrir un fondo no pide permisos de Bancos); los permisos de
  excepción (`sobre-el-tope`, `con-retencion`) sí cuentan; (3) la anulación de un comprobante de un vale ya liquidado no cambia
  el `devuelto` (el arqueo lo absorbe); (4) `ConfiguracionDeArqueos` lleva también `diasParaAvisarDeVales` para no sumar una
  dependencia más a fondos y arqueos.
- **2026-11-19 (CC-6, corrección de la revisión)**: liquidar un vale cuyas notas de crédito superan lo gastado (la factura ya estaba
  en el fondo, no en el vale) daba `devuelto > monto` y un 500 por el check `vales_devuelto_valido`. Ahora se rechaza antes con
  `notas_de_credito_sin_gasto` (`exigirGastoNoNegativo`): la nota debe llegar con su factura en la misma liquidación.
- **2026-11-19 (CC-7, Caja chica, cierre del fondo, servidor):** sin migraciones (la forma `compensada_al_cerrar`, el cambio
  `cierre` y las columnas de cierre ya estaban en CC-1). `CerrarFondo` (`POST /caja-chica/fondos/:id/cerrar`, `fondos.cerrar`,
  cuerpo `{ motivo, fecha?, cuentaBancariaId?, referencia? }`, responde el `FondoDto`): fondo abierto y bloqueado; rechaza con
  vales provisionales abiertos (`fondo_con_vales_abiertos`) y con efectivo esperado negativo (`efectivo_negativo_al_cerrar`);
  `ReponedorAlCerrar` liquida todos los comprobantes pendientes en una reposición `compensada_al_cerrar` (sin movimiento,
  mismo correlativo `caja-chica.reposiciones`, documentos del libro a `marcar_procesado`); el efectivo esperado se deposita con
  una nota de crédito de `devolucion_de_fondo_de_caja_chica` (origen = el fondo; cuenta del cuerpo o la del fondo, si no
  `cuenta_del_deposito_obligatoria`) y el cambio `cierre` (`nota_de_credito`); sin efectivo, `sin_deposito` con monto 0 y sin
  nota. Deja el fondo `cerrado` con motivo y fecha, audita `cerrar` (`anterior` = `FondoDto`) en la misma transacción y publica
  `caja-chica.fondo_cerrado` (con el depósito y la reposición compensada: líneas y desglose). Decisiones: (1) «si hay diferencia
  con lo contado, se pide antes un arqueo» no se valida en el servidor (el cierre no recibe el conteo): el arqueo previo mete su
  faltante o sobrante en lo pendiente y el cliente (CC-9) lo sugiere; (2) si lo pendiente suma cero o menos (solo notas de crédito
  o sobrantes) no se crea reposición compensada (el check exige monto > 0), esos comprobantes quedan sin reponer y su efectivo
  entra al depósito; (3) un fondo cerrado rechaza todo con `fondo_no_disponible` (incluido anular la compensada o la apertura);
  el depósito del cierre se corrige solo desde Caja chica: Bancos rechaza `movimiento_de_caja_chica`.
- **2026-11-19 (CC-7, correcciones de la revisión, servidor):** (1) `AtenderMovimientoDeFondoPorCambiar` exige el fondo
  abierto: Bancos ya no anula el cheque o la nota de un aumento de un fondo cerrado (`fondo_no_disponible`, el depósito del
  cierre ya contó ese monto). (2) Lo pendiente que suma cero o menos al cerrar (caso mixto: factura y sobrante) sigue sin
  reposición compensada (el check `monto > 0` no cambia, sin migración); para que no se pierda el control, `AnularPorAviso` y
  `EliminarPorAviso` rechazan con `fondo_no_disponible` un comprobante vigente y sin reponer de un fondo cerrado, y la ficha de
  un fondo cerrado muestra `pendienteDeReponer` en 0. Queda para el contador y el arquitecto de datos decidir si esos
  comprobantes deben liquidarse (compensada con monto ≤ 0) y cómo los trata CC-R1.
- **2026-11-19 (CL-3, Cuentas por liquidar, servidor):** gastos de los anticipos, sin migraciones nuevas (la tabla `gastos` ya
  estaba en CL-1 y CL-1c). `RecibirDocumento` atiende `cuentas-por-liquidar.recibir_documento` (contrato nuevo): guarda el
  documento en la bandeja con `monto = total − retenciones` y `monto_retenido`; **no rechaza por retención** (queda en la
  bandeja con el aviso aunque traiga referencia); sin retención y con `referenciaDeDestino` (el anticipo) intenta asignarlo
  y, si no se puede, queda en la bandeja con el porqué. `AsignarGastos` (`gastos.crear`, 1 a 100, todo o nada) con la
  excepción de §7.2: sin `gastos.con-retencion` es 403 `retencion_sin_permiso` y nada de la tanda se asigna; con el permiso
  y sin motivo, `motivo_con_retencion_obligatorio`; con los dos, `asignado_por` es quien autorizó y se audita `autorizar`
  (recurso `cuentas-por-liquidar.gastos`, con el gasto como estaba en la bandeja); un motivo en un documento sin retención se
  rechaza. Bancarización con la orden del libro (`evaluar_bancarizacion`, por documento y con `monto + monto_retenido`; con
  `bloquear` marca `sin_bancarizar` y avisa, nunca bloquea; las notas de crédito no se evalúan) y respuesta a
  `libro-de-compras.pagado_al_proveedor_en_el_mes` (suma de los gastos de documento asignados, vigentes y que no restan,
  del proveedor y del mes). `RegistrarGastoSinDocumento` (`gastos.crear`, solo con la configuración nueva
  `cuentas-por-liquidar.gastos_sin_documento.permitidos`, `true` por omisión, empresa e instalación, pública): concepto de gasto
  activo, tratamiento `no_deducible` por omisión y `renta_del_trabajo` solo si el beneficiario es empleado. `QuitarGasto`
  (`gastos.anular`, solo con el anticipo abierto, con motivo): el documento vuelve a la bandeja con su fecha de emisión
  (`corregir`) y el gasto sin documento queda anulado (`anular`). Avisos de baja del libro (`AtenderBajaDeDocumento`, §7.5):
  anular o eliminar un documento anula o borra su gasto con auditoría; si está en un anticipo liquidado se rechaza.
  Rutas: `GET /bandeja` y `GET /anticipos/:id/gastos` (`anticipos.ver`), `POST /anticipos/:id/gastos/documentos`,
  `POST /anticipos/:id/gastos/sin-documento` y `POST /gastos/:id/quitar`. Eventos `gasto_asignado` y `gasto_quitado`.
  Decisiones: recibir con referencia no vuelve a pedir `gastos.crear` (lo exigió la ruta del libro, como en Cuentas por
  pagar); se agregó `GET /anticipos/:id/gastos` (la ficha lo necesita en CL-5); la fecha de un documento en la bandeja es la
  de emisión y al asignar se puede cambiar (no anterior a la entrega ni futura).
- **2026-11-19 (CL-4, Cuentas por liquidar, servidor):** liquidar y reabrir anticipos, sin migraciones (la liquidación ya estaba
  en las tablas de CL-1). `LiquidarAnticipo` (`anticipos.liquidar`): con el anticipo bloqueado (Bancos antes), lo que falta por
  justificar (`monto − gastos`, las notas de crédito restan) debe ser `devuelto + noLiquidado` (`liquidacion_no_cuadra`,
  400); lo devuelto es una nota de crédito en Bancos (concepto `devolucion_de_anticipo`, a la cuenta de la entrega o a otra);
  lo no liquidado pide destino (`cobrar` con 5 cuotas o más salvo `pagoVoluntario`, `renta_del_trabajo` solo de un empleado,
  `perdida`) y motivo; si se gastó de más, el reembolso (`gastado − monto`) se ordena a Bancos con cheque a nombre del
  beneficiario (no negociable por omisión) o nota de débito, con concepto `gasto_de_anticipo` o `…_de_activo`. Fija de nuevo
  el reparto de la entrega (`gasto_de_anticipo`/`…_de_activo` hasta el monto, `anticipo_no_liquidado`, `anticipo_por_liquidar`
  el resto), marca procesados los documentos en el libro, audita `ajustar` solo si hay no liquidado y publica
  `anticipo_liquidado`; avisa (E-8) si liquida el propio beneficiario. `ReabrirAnticipo`: con motivo, anula por orden el
  depósito o el reembolso (si Bancos rechaza, no se reabre), deja el anticipo abierto, vuelve a fijar la entrega como «por
  liquidar», devuelve los documentos a pendiente, audita `reabrir` y publica `anticipo_reabierto`. El aviso de Bancos sobre la
  devolución o el reembolso (`anular`) reabre el anticipo sin volver a ordenar; otros cambios se rechazan. Rutas
  `POST /anticipos/:id/liquidar` y `/reabrir` (`anticipos.liquidar`). Decisiones: `pagoVoluntario` es un dato de la petición
  (no se guarda: queda en el motivo y en la auditoría); cuotas hasta 120; la impresión «Liquidación del anticipo N» es del
  cliente (CL-5) con la ficha y `GET /anticipos/:id/gastos`, no hay endpoint de impresión; un gasto cuyo documento fue
  anulado ya salió del anticipo por el aviso del libro, así que no se marca; `LiquidacionNoCuadra` es 400 como en el retiro.

- **2026-11-19 (CL-6, Cuentas por liquidar, reportes, servidor y cliente):** CL-R1 y CL-R2, sin migraciones. Rutas
  `GET /cuentas-por-liquidar/reportes/anticipos-por-liquidar` (`corte?`, `beneficiarioId?`, `soloVencidos?`) y
  `/no-liquidado` (`desde?`, `hasta?`, `destino?`), cada una con su `…/exportar` (Excel): se ven con
  `cuentas-por-liquidar.reportes.ver` y se exportan con `.exportar`, permisos que ya estaban declarados. CL-R1 usa la misma
  lectura que la lista de anticipos con corte, agrupa por beneficiario (por nombre), da lo por justificar al corte, los días
  desde la entrega y de vencido, cinco tramos de antigüedad (dentro del plazo, 1–30, 31–60, 61–90, más de 90 días vencido) y
  lo por justificar de lo vencido. CL-R2 lista los anticipos liquidados con algo no liquidado por su fecha de liquidación (por
  omisión el mes de hoy hasta hoy; un anticipo reabierto deja de contar), siempre los tres destinos (o el pedido) con
  subtotal y total, y para «cobrar» el valor de la cuota (redondeado hacia abajo; la última lleva lo que sobre). Período
  invertido: 400 `periodo_invertido`. Cliente: las dos pantallas (filtros, totales, impresión y Excel) en la sección Reportes
  del menú de Cuentas por liquidar. Decisiones: el corte de CL-R1 no pasa por la fecha de inicio de la carga inicial (Cuentas
  por liquidar no tiene saldos iniciales todavía); el filtro por beneficiario solo está en la API (el cliente no lo ofrece
  hasta que exista el selector de terceros de CL-5); las piezas genéricas de reportes del cliente (petición, exportación,
  encabezado de impresión, totales) se copiaron en el módulo porque los módulos del cliente no se importan entre sí
  (pendiente: subirlas a `core`).

- **2026-11-19 (CL-5, Cuentas por liquidar, cliente):** las pantallas de §11 del diseño, sin migraciones. Menú «Cuentas por
  liquidar», sección Operación (sin Excel): `ListaDeAnticipos` (tarjetas con por justificar, fecha límite y aviso de vencido;
  filtros por estado, corte, beneficiario y vencidos), `VentanaDeAnticipo` (beneficiario con alta rápida de tercero, es
  empleado, usuario de Arrancar opcional, clase, monto, fechas, cheque o transferencia con saldo de la cuenta y siguiente
  cheque, motivo de entregar con vencidos solo con el permiso, confirmación con resumen), `FichaDeAnticipo` (entregado,
  gastado y por justificar a la vista; gastos con quitar; «Agregar factura», «Desde la bandeja», «Gasto sin documento»,
  liquidar, reabrir, anular, imprimir), `LiquidarAnticipo` (lo que falta se reparte entre lo devuelto y lo no liquidado con
  el cuadre en vivo; destino, cuotas y motivo; reembolso si se gastó de más; confirmación), `BandejaDeCuentasPorLiquidar`
  (marcar varios, total marcado, «Asignar a un anticipo», motivo único para los que llevan retención) e
  `ImpresionDeLiquidacion` (hoja blanca con gastos con y sin documento, cuadro, tres firmas y la autorización del descuento
  en cuotas). Cada acción se muestra con el permiso y lo que dicen `puedeAnular`, `puedeLiquidar`, `puedeReabrir` y
  `puedeAsignarConRetencion`. Servidor (lo mínimo para que las ventanas se llenen sin pedir permisos de Bancos ni del
  libro): `GET /cuentas-por-liquidar/medios-para-entregar` (`anticipos.crear`), `/medios-para-liquidar`
  (`anticipos.liquidar`; cuentas y chequeras activas con saldo a la fecha por la orden `bancos.medios_de_pago`) y
  `/conceptos-de-gasto` (`gastos.crear`; conceptos activos por nombre). Libro de compras: Ingreso de facturas lee también
  `destino` de la consulta (se escoge solo y no lo cambia la propuesta por proveedor), dice «Para: Anticipo N · Beneficiario»
  y, al registrar, vuelve a la ficha de origen mostrando los avisos del servidor. Decisiones: el tratamiento del gasto sin
  documento (`renta_del_trabajo`) no se ofrece hasta resolver V-6 (sale `no_deducible`, el valor por omisión del servidor);
  la autorización del descuento en cuotas de la hoja dice solo qué se autoriza, sin citar el artículo (texto legal por validar
  con el contador); el mínimo de cuotas y el resto de reglas finas las responde el servidor, el cliente solo orienta; los
  terceros se piden con `terceros.ver` y se crean con `terceros.crear` (sin ellos la ventana lo dice) porque los módulos del
  cliente no se importan entre sí.

- **2026-11-18** (correcciones de la QA del aviso de pago por correo, informe `docs/modulos/informe-qa-correo-2026-11-18.md`):
  (E1) como `configuracion.ver/gestionar` son `soloSuperacceso`, ningún usuario de la empresa podía pasar el envío a
  automático ni cambiar los textos: Cuentas por pagar tiene su pantalla «Avisos de pago» (`GET`/`PUT
  /cuentas-por-pagar/avisos-de-pago/ajustes`) con el permiso por acción `cuentas-por-pagar.avisos-de-pago.configurar`
  (asignable; sin migración de permisos porque es una acción nueva: los roles de acceso total lo reciben solos y el resto
  se asigna a mano). Guarda en el nivel empresa con el esquema de cada variable (`ESQUEMAS_DE_AVISOS`) y sin abrir
  `configuracion.gestionar`. (E5) el mensaje por omisión usa el marcador `{adjunto}` y no dice «Adjuntamos el comprobante»
  si no se adjunta. Bajos: el interruptor «Enviar correos» de Soporte muestra su estado real; el pie de la ventana del
  correo no sale si el usuario no puede usar ningún botón; sin doble punto en «Se anulará el pago … a Eco S.A.»; un aviso
  de éxito retira los errores que siguen a la vista; la ventana de aviso advierte si ya hay uno pendiente y la ficha muestra
  los últimos 3 avisos con «Ver todos». Sin migraciones de base de datos.
- **2026-11-19** (QA del correo, rastro de los ajustes del aviso): `GuardarAjustesDelAviso` lee los ajustes de antes y, si
  algo cambia, audita `configurar` (acción nueva de `AccionAuditada`) con `recurso` `cuentas-por-pagar.avisos-de-pago`,
  `registroId` la empresa y `anterior = { antes, despues }`, dentro de la unidad de trabajo y antes de guardar (la
  configuración usa su propia conexión, así que no comparte la transacción: si guardar falla, la auditoría se deshace).
  Por decisión de producto, y en coherencia con C9, el asunto y el mensaje rechazan `http:`, `www.`, `@` y dominios con
  terminación común (`.com`, `.gt`…); también rige para la configuración genérica de Soporte. Sin migraciones.
- **2026-11-19, Multimoneda MM-1b (cruces del Banguat, datos del núcleo).** Migración `core/0033_cruces_del_banguat`
  según la adenda B (B.4, B.7, B.8 y B.12; respuestas del usuario anotadas en `diseno-multimoneda.md`: P-B2 promedio como
  política contable sin cargar si pasa de 3 %, P-B3 A, P-B7 sí, Q-1 b y Q-2 a): `core.monedas_del_banguat.convencion`
  con los 40 códigos de C-1 (quetzales por unidad el 2; dólares por unidad el 9 y el 24; unidades por dólar los
  demás ofrecidos; nula en los 15 excluidos), que la app no puede escribir; `core.tipos_de_cambio` suma `convencion`,
  `dolar_usado_id` (llave a la misma tabla, `restrict`) y los checks de cruce (dólar, compra y venta con `venta >= compra`,
  convención obligatoria en `banguat`); `consultas_al_banguat.resultado` suma `sin_dolar_del_dia`, `convencion_dudosa` y
  `sin_convencion`; PLN inactivo; guarda que detiene la migración si hay filas `banguat` de otra moneda. Las filas del
  dólar existentes pasan a `quetzales_por_unidad`. `PublicacionDeTipoDeCambio` suma `convencion` y `dolarUsadoId`
  opcionales (la carga actual del dólar guarda `quetzales_por_unidad`). Las pruebas de base de datos y de API dejan de
  sembrar y borrar los códigos 28, 29 y 30 (ahora son parte de la semilla) y usan el 24, el 9 y el 3. **Pendiente:**
  MM-3a″ (dominio), MM-3c (carga), MM-4 (cliente: la bitácora y el selector traducen los resultados nuevos).

- **2026-11-19, Multimoneda MM-1b (corrección de la revisión).** `CargasDeTiposDrizzle.aFila` ya no pone
  `quetzales_por_unidad` a toda publicación: solo al dólar (código 2); las demás monedas sin convención llegan nulas y el
  check `tipos_de_cambio_banguat_con_convencion` las rechaza hasta MM-3c (así «Cargar ahora» no guarda un cruce crudo
  como referencia en quetzales). Prueba nueva de que un EUR sin convención no se guarda.

- **2026-11-19, Multimoneda MM-3a″ (dominio de los cruces, sin base).** En `core/monedas`: `CODIGOS_DEL_BANGUAT_EXCLUIDOS`
  con los 15 códigos de B.8 (el selector ya los esconde); `URL_BANGUAT_POR_OMISION` sin `www`; el euro es el 24 (y la
  libra el 9) en todo el código y las pruebas, servidor y cliente. Dominio nuevo `cruces-del-banguat.ts`:
  `promedioPublicado` (exacto, con un decimal más), `revisarCompraYVenta` (`venta >= compra > 0`, diferencial de hasta
  3 %), `normalizarAQuetzales` (`dólar × promedio` o `dólar ÷ promedio`, enteros y un solo redondeo a 8 decimales) e
  `inversionProbable` (B.6, comprobación 5). `validarPublicacion` ya no rechaza `compra ≠ venta`: toma el promedio y solo
  da `valor_ambiguo` si el diferencial pasa de 3 %; el dólar sigue exigiendo que sean iguales (una sola referencia). Se
  quitó `cruceImplicito`. `esDiaDePublicacionDeCruces` y `diasDePublicacionDeCruces`: lunes a viernes, también en
  asuetos. `valores-decimales.ts` generaliza la escala (9 decimales para lo publicado). Las grabaciones de prueba son
  recortes de las respuestas reales de B.1 y B.2. **Pendiente:** MM-3c conecta todo a la carga (hoy `referencia` de un
  cruce sale como el promedio publicado, sin normalizar, y la base lo rechaza sin convención).

- **2026-11-19, Multimoneda MM-3c (carga de los cruces del Banguat).** `ConsultarAlBanguat` normaliza cada moneda distinta
  del dólar con la fila `banguat` del dólar de la misma fecha (`normalizarPublicaciones`, `normalizarAQuetzales`) y guarda
  `convencion`, `dolar_usado_id` y lo publicado (`compra`, `venta`); las comprobaciones de B.6 corren en orden
  (`sin_convencion`, `sin_dolar_del_dia`, `convencion_dudosa` por inversión probable, `variacion_excesiva`, aviso de 3 %).
  `monedasACargar` solo trae monedas con convención y el dólar primero; días y atraso de lunes a viernes sin asuetos
  (`VueltasDeCarga`, `ConsultarEstadoDeLaCarga`, `TiposDeCambio` ya no reciben el calendario); `vigente` da
  `dia_sin_calculo` solo sábado y domingo; reintento del dólar de mañana a las 22:00 y 23:30 (`dolarDeManana`).
  `GET /api/monedas/banguat` suma `convencion` y `ofrecida`; `EditarMoneda` no deja quitarle el código al dólar mientras
  otra moneda tenga el suyo (`codigo_del_dolar_necesario`); la muestra devuelve lo publicado, el dólar del día y el valor en
  quetzales; la serie suma `convencion` y `dolarUsado`; el Excel del reporte suma «Compra publicada», «Venta publicada»,
  «Convención» y «Dólar usado» y la hoja «Notas» (fuente y política contable; corrección de revisión: los reportes de solo
  exportar no escribían `notasDeInstrucciones`, ahora van en una segunda hoja). Respuestas del usuario a la Adenda B anotadas en el
  diseño (P-B2 promedio con tope de 3 %, Q-1 sin clientes en CRC/DOP/HNL, Q-2 sin consulta a la SAT). La carga sigue
  apagada. **Pendiente:** MM-4 (la muestra y la bitácora del cliente usan la forma nueva; nota impresa del reporte) y MM-3d
  (C-5, `curl` desde producción y encender).
- **2026-11-19, Multimoneda MM-4 (pantallas de Plataforma con la convención).** El selector de monedas solo habilita las
  `ofrecida` y dice la convención («Euro (24) · USD por unidad»); la tarjeta de Monedas también. «Ver muestra» enseña lo
  publicado, el valor en quetzales y la cuenta del servidor («1.31645 USD por GBP × 7.64489 = Q 10.06411544»), con
  «Sin dólar de ese día» cuando falta. En Tipos de cambio, el historial del día muestra lo publicado, la convención y el
  dólar usado; la bitácora traduce `sin_dolar_del_dia`, `convencion_dudosa` y `sin_convencion`; la nota de la política
  contable (B.5) aparece en la muestra, en el detalle y bajo el calendario de las monedas distintas del USD. Lógica pura
  nueva: `convenciones-del-banguat.ts`. **Pendiente:** QA en el navegador con el servidor falso devolviendo cruces; la nota
  impresa y la página del reporte de tipos de cambio (MM-5); MM-3d.
- **2026-11-19 · Multimoneda MM-4b, corrección de la revisión.** `valor_ambiguo` ya no se traduce siempre como «compra y
  venta distintas»: en el dólar es compra distinta de venta y en las monedas cruzadas, un diferencial de más de 3 % (B.5,
  B.6 n.º 3). La bitácora (insignia «Compra y venta dudosas», qué hacer y motivo por línea según el código) y la muestra de
  `lista-de-monedas.ts` (según la moneda) lo dicen bien; pruebas ajustadas y nuevas.
- **2026-11-19 (CC-8, Caja chica, cliente)**: pantallas de `caja-chica` sobre la API de CC-2 a CC-4, sin cambios de servidor ni
  migraciones. **Lista de fondos** (`ListaDeFondos.vue`, filtro abiertos/cerrados/todos, tarjeta con monto, efectivo esperado,
  pendiente, último arqueo y el primer aviso del servidor), **ficha** (`FichaDeFondo.vue`: ecuación tal como la calculó el
  servidor, sin recalcular; facturas con retención de la bandeja con «Asignar con retención»; comprobantes con filtro por estado,
  «Agregar factura», «Desde la bandeja», «Vale de gasto», devolver a la bandeja y anular el vale; datos e historial plegado de
  custodios y cambios de monto), **bandeja** (`BandejaDeCajaChica.vue`: filtros por proveedor, fechas y retención, marcar hasta 100,
  barra fija con el fondo y «Asignar»; una factura con retención solo se marca con `comprobantes.con-retencion` y, si no, se
  explica por qué), **ventana de asignar** (resumen de lo que va a pasar; un solo motivo de retención para todas las facturas con
  retención, obligatorio; motivo del tope opcional para quien tiene `sobre-el-tope`, que el servidor ignora en lo que no pasa del
  tope), **abrir fondo**, **aumentar**, **disminuir**, **cambiar custodio**, **anular apertura** y **accesos a fondos**. Las acciones
  solo aparecen con el permiso y si `puede*` del servidor lo dice. **Ingreso de facturas** (libro): lee también `destino` de la
  consulta, deja ese destino fijo (la referencia solo la entiende su módulo) y, al registrar, vuelve al destino mostrando los avisos
  que dio (p. ej. «Quedó en la bandeja de Caja chica»). Lo demás de CC-8/CC-9 (reposición, arqueo, vales provisionales, cierre,
  impresiones) queda para sus pasos. Los catálogos se leen del endpoint propio de Caja chica (ver la entrada siguiente).
- **2026-11-19 (CC-8, correcciones de la revisión)**: (1) **Catálogos propios** — `GET /caja-chica/catalogos` (servidor:
  `aplicacion/casos-uso/catalogos`, `infraestructura/persistencia/consultas-de-catalogos.drizzle.ts`, `http/catalogos.rutas.ts`)
  devuelve cuentas y chequeras activas, localidades, usuarios de la empresa y conceptos de gasto, por nombre, sin pedir permisos
  de Bancos, Empresas, Libro de compras ni Usuarios (§9.1: abrir un fondo no pide permisos de Bancos). Exige `fondos.ver` y alguno
  de `fondos.crear`, `fondos.editar`, `fondos.cambiar-monto`, `comprobantes.crear` o `reposiciones.crear`; no se declaró un permiso
  nuevo. **No devuelve el saldo** de las cuentas (es de Bancos): las cuentas se ofrecen solo por nombre. Una sola petición llena
  todas las ventanas; si falla se avisa y se reintenta al abrir. Los textos de lista vacía ya no remiten a un acceso de Bancos que
  este usuario no tiene: piden que creen la chequera, cuenta o concepto. (2) **Editar el fondo** — acción «Editar» en la ficha
  (`caja-chica.fondos.editar` y `puedeEditar` del servidor, nuevo en el DTO), ventana con nombre, localidad, tope y cuenta que se
  propone al reponer; el motivo del tope solo se pide si el tope cambia. La ficha muestra la «Cuenta para reponer» con el nombre
  que ahora da el servidor (`cuentaBancariaNombre` en el DTO del fondo).
- **2026-11-19 (CC-9, Caja chica, cliente)**: reposición, arqueo, vales provisionales, cierre del fondo e impresiones sobre la
  API de CC-4 a CC-7, sin cambios de servidor ni migraciones. **Reponer** (`ReposicionDeFondo.vue`, ruta `fondos/:id/reponer`,
  `reposiciones.crear`): lista de lo pendiente con todo marcado por omisión y casilla por comprobante, resumen en vivo (total
  firmado, notas de crédito, faltantes) con el desglose por concepto del servidor solo cuando se repone todo, forma de salida
  (cheque o nota de débito, con `CamposDeEntrega` sin monto) y botón «Reponer Q…»; al terminar vuelve a la ficha con el enlace
  «Imprimir la reposición». **Arquear** (`ArqueoDeFondo.vue`, `arqueos.crear`): conteo por denominación que da el servidor,
  resultado en vivo con palabras (cuadra, falta, sobra) y la misma fórmula del servidor (contado + por cambiar − esperado);
  con diferencia pide el motivo y, con faltante, su destino (pérdida o cobrar al custodio); «¿comprobantes completos?» no
  tiene valor por omisión. **Vales provisionales**: «Entregar vale» (ventana), sección de vales en la ficha (abierta si hay
  abiertos, con «Abierto hace N días» y el aviso del servidor) y **liquidar** en una página (`LiquidacionDeVale.vue`, `vales.liquidar`):
  se marcan las facturas de la bandeja, se agregan gastos sin factura (validados en el cliente y enviados juntos), un solo
  juego de motivos de excepción, cuadro «gastado / regresa al fondo» y confirmación con resumen. **Cerrar el fondo**
  (`VentanaDeCierre.vue`, `fondos.cerrar`): dice qué pasa con lo pendiente, con el efectivo que se deposita y avisa si hay
  vales abiertos; el motivo es obligatorio y la cuenta del depósito, solo si se espera efectivo. **Anular** reposición, arqueo y
  vale con una sola ventana de motivo (la reposición pide fecha del inverso). **Impresiones** (carta, siempre en claro):
  solicitud de reposición (antes de reponer), reposición, acta de arqueo y vale provisional, con firmas. Las acciones que el
  DTO del fondo no trae como `puede*` (reponer, arquear, entregar, cerrar, anular movimientos) se muestran con el permiso y el
  fondo abierto; el servidor decide y explica el rechazo. Pruebas nuevas de la lógica pura en `composables/` (reposiciones,
  arqueos, vales, movimientos, dinero).
- **2026-11-19 (correo, pendientes bajos de la revisión de seguridad)**: migración `0034_cupos_con_reintentos` (core).
  (1) Índices `destinatarios_de_correos (cuenta_id, creado_en)` y `(creado_en)` para los conteos por hora y día de
  `core.reservar_cupo_de_correo`. EXPLAIN con 600,000 destinatarios: el conteo de la instalación pasó de
  un recorrido paralelo de la tabla (51 ms) a un recorrido por índice (1.4 ms) y el de la cuenta por día de 23 a 11 ms. (2) Tabla nueva `core.reintentos_de_correos` (una marca por destinatario, la app solo
  agrega y lee): `ReintentarCorreo` la llena (`marcarReintento`) cuando los cupos alcanzan y la función los suma a todos
  sus conteos, así un reintento gasta cupo otra vez. (3) `DiagnosticarLlaveDeCorreo.verificarContrasena`: con la llave
  puesta, `principal.ts` comprueba al arrancar que descifre la contraseña guardada y, si no, registra un error claro sin
  secreto ni causa. (4) Diseño del aviso §3.3, §3.3 bis y §3.5 al día; la sección de la llave de secretos pasó a §3.10
  (ya no está entre los respaldos).
- 2026-11-19 · Correo pendientes, correcciones de la revisión: `core.reintentos_de_correos` entra en
  `RESTRICCIONES_DE_PRIVILEGIOS` (`sin: update, delete`, como `core.auditoria`) y en `CON_RLS` de
  `seguridad-de-core.prueba.ts`. Pendiente del coordinador al integrar: la 0033 de Multimoneda tiene `when` menor que
  el de esta 0034 (el migrador la saltaría en bases que ya tienen la 0034) y los snapshots 0033 y 0034 apuntan ambos
  al 0032; unir Multimoneda antes o junto con esta rama, rehacer el snapshot de la 0034 con `prevId` = id de la 0033 y
  en la base de desarrollo aplicar la 0033 a mano o quitar la fila de la 0034 y volver a migrar.
- **2026-11-19** (BS-8, QA de la carga inicial de Bancos): recorrido de punta a punta en el navegador (escritorio claro y
  celular oscuro, impresión y Excel) con tres cuentas (con partidas, sin saldo, sobregirada), cierre y reapertura de la
  carga, primera conciliación de enero, anulación en febrero y permisos. Todo cuadra a mano. Errores abiertos: BS8-1
  (número de cheque negativo o enorme da 500; prueba `it.fails` en `bancos-qa-bs8-bordes.api.prueba.ts`) y BS8-2
  (conciliación con la carga se desborda en celular); el resto, de gravedad baja. Informe:
  `docs/modulos/informe-qa-bancos-carga-inicial-2026-11-19.md`. Sin cambios en el código de la app ni migraciones.
- **2026-11-19 — QA de punta a punta de Activos fijos e Inventarios (navegador y API).** Informe en `docs/modulos/informe-qa-activos-fijos-inventarios-2026-11-19.md`: clases, activos (alta manual, ficha, filtros), unidades, categorías, artículos con conversiones, lotes y Excel, bodegas y su ventana de asignación (solo API), permisos, aislamiento entre empresas y cuentas, bodegueros, celular y modo oscuro. Sin errores de gravedad alta ni media; cuatro bajos abiertos (valor como ganado común aceptado en clases que no son de reproductores, con prueba `it.fails` en `activos-fijos-qa-hallazgos.api.prueba.ts`; la ficha del ocioso no muestra fecha ni motivo; la ficha de un registro inexistente deja la pantalla en blanco; cambiar la unidad base con conversiones no avisa). Traslados, etiquetas imprimibles y movimientos de inventario aún no existen.
- **2026-11-19 (QA de Multimoneda MM-1 a MM-5 y MM-4, en el navegador con un Banguat falso):** informe en
  `docs/modulos/informe-qa-multimoneda-2026-11-19.md`. Sin errores graves; hallazgos: la muestra, el calendario y los textos
  dan por hecho «quetzales por unidad» y chocan con la Adenda B (cruce contra el dólar, euro = 24); el ingreso manual acepta
  fechas futuras (distorsiona «Último tipo») y compra mayor que venta; el mismo error de validación no vuelve a verse
  (`usarErrorDescartable`); «Actualizar lista» y «Cargar ahora» tardan hasta 48 s dentro de la solicitud con el Banguat
  lento; gramática («1 nuevos», «Noviembre De»). Pruebas `it.fails` agregadas; no se corrigió código de la aplicación.
- **2026-11-19 (corrección de la QA de Multimoneda, sobre la Adenda B ya programada):** E-1 estaba casi resuelto por MM-3c y
  MM-4b (la muestra convierte el cruce con el dólar de cada día y el reporte y el Excel rotulan lo publicado y lo convertido);
  quedaban los textos: la ayuda de la ventana de moneda (ya no promete «Q 8 a 9» sin decir que es lo convertido), la ayuda del
  ingreso manual (quetzales ya convertidos, no el cruce), el nombre accesible del día del calendario («Q 8.81 por unidad») y el
  euro en 24 en el diseño (decía 28 en tres lugares). E-2: `POST /api/tipos-de-cambio` rechaza una fecha posterior a hoy
  (`fecha_de_tipo_futura`, 400; la `it.fails` pasó a `it`). E-5: «Cargar ahora» y «Actualizar lista» responden **202** con
  `{ enCurso, iniciadaEn }` en cuanto toman el candado de la carga (409 si otra corre) y siguen en segundo plano
  (`iniciarSiLibre`); `GET /api/tipos-de-cambio/consultas` agrega `enCurso` (lee `pg_locks` de su propia base, vale con varias instancias) y la
  pantalla pregunta cada 2 segundos hasta que termine, muestra el avance en la ventana y toma el resultado de la bitácora. E-6:
  singular de «nuevo», «rechazado», «día con tipo» y «día hábil sin tipo»; «Noviembre de 2026» sin mayúscula de más. Sin
  migraciones. Siguen abiertos: E-3 (aviso contra el último tipo anterior), E-4 (`usarErrorDescartable`, del núcleo), E-7, E-8
  (compra mayor que venta; sigue la `it.fails`), E-9 (¿exportar sin ver?, decisión del usuario) y E-10 (códigos excluidos, C-1).
- **2026-11-19 (Libro de ventas y Cuentas por cobrar, respuestas y validación del contador):** el usuario aceptó todas las
  recomendaciones VC-P1 a VC-P24 de `docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §17; faltan sus datos de VC-P3
  (archivo real de «DTE emitidos»), VC-P4 (certificador FEL), VC-P22 (liquidación y constancia del tabaco) y VC-P24, que el
  contador reformuló porque el contribuyente agropecuario está derogado: «¿alguna empresa está o pasará al primario o
  pecuario (ICT)?». Dictamen del contador guardado en `dictamen-cuentas-por-cobrar-y-ventas-validacion-2026-11-19.md`
  («correcto con ajustes») e incorporado al diseño: la `FESP` recibida va fuera del débito y de las retenciones
  acreditables (y la bandeja de recibidos de compras la bloquea, migración `0040`); solo las retenciones con constancia
  entran en la declaración y el remanente de retenciones se guarda aparte del de crédito (VC-0c2, sin migración); los
  regímenes derogados se rechazan desde `libro-de-compras.regimenes.fecha_de_derogacion` (`regimen_derogado`) y el primario
  y pecuario lleva el ICT (`libro-de-ventas.ict.*`, cálculo en LV-7 si VC-P24 lo pide); la nota de crédito ajusta en
  proporción las retenciones esperadas y avisa pasados dos meses; la nota de débito no propone retención; el ISR mensual
  clasifica por la retención **vigente** (con la marca de mes pagado, `pagos_de_isr_mensual`); la retención de tarjeta es
  por liquidación (`documento_id` nulo con el origen reservado `liquidacion_de_tarjeta` desde la `0003`) y la comisión de
  la adquirente no es «exenta siempre»; la recuperación de un castigo solo es renta gravada si el castigo era de régimen
  sobre utilidades. Preguntas nuevas: VC-P25 (foliación del pequeño contribuyente y del primario y pecuario, choca con
  VC-P23 a, que rige mientras tanto), VC-P26 (valor por omisión de los anticipos en empresas de servicios, choca con el de
  VC-P13 a), VC-P27 (POS), VC-P28 (FESP recibidas) y VC-P29 (capturas del SAT-2237 y del SAT-1311); para el contador,
  V-13 y V-14. La tabla de pasos (§16) quedó lista para programar: CCL-B1 ya está en `main`, así que VC-0b no espera nada;
  el primer paso es **VC-0a** (Terceros, `0010_clientes_para_ventas`), en paralelo con VC-0b, VC-0c1 y VC-0d. Solo LV-4,
  LV-5b, LV-7, LV-8 y CXC-5t esperan datos del usuario. `docs/HOJA-DE-RUTA.md`: Cuentas por cobrar y Ventas, planificado.
- **2026-11-19 (Contabilidad, diseño validado y listo para programar).** El usuario aceptó todas las recomendaciones
  CT-P1 a CT-P18 de `docs/modulos/diseno-contabilidad.md` §16, y el contador validó §17 en
  `docs/modulos/dictamen-contabilidad-validacion-2026-11-19.md` («correcto con ajustes»). Incorporado al diseño: el pago
  `correccion_de_error` va a la transitoria `apertura_por_regularizar` y no a patrimonio (V-4); la reversa de un documento
  anulado en período cerrado manda el IVA a `iva_por_rectificar` si el período ya se declaró y los resultados a
  `ajustes_de_ejercicios_anteriores` si el ejercicio está cerrado (V-5); al asignar, Debe Documentos por asignar / Haber
  Caja chica, con la transitoria neta en el balance y su cuadratura y antigüedad en el cierre (V-2); `periodos` con
  `definitivo_por` en vez del check que dejaba el 13 siempre definitivo (E-1); la nota de crédito depende del ejercicio
  cerrado y no del régimen, y en activo fijo rebaja el costo (E-2); `isr_sobre_intereses` es gasto de rentas de capital
  (E-3); rubros y tratamientos fiscales completos (V-7); nombres legales de los libros («Libro de Inventarios»), firmantes en
  `inicios`, habilitación en `folios`, anexo del Diario resumido y constancia de la hoja anulada (V-6, CT-P14); marco
  contable con vigencia por ejercicio en la tabla `contabilidad.marcos` (CT-P9); «Revisar» el cierre reprocesa antes
  (CT-P16, sin contradecir CT-P13). La tabla de pasos (§15) tiene ahora «Espera» y «Pendiente»: CT-0a es el primer paso y
  no espera nada; CT-0a3 cubre los módulos que ya publican (Bancos, Caja chica, Cuentas por liquidar, Activos fijos); las
  plantillas pasan a CT-1p (esperan la plantilla del contador) para que CT-1 no espere. Quedan para el usuario P-1 a P-7
  (ninguna bloquea CT-0a ni CT-1 a CT-2) y para el contador la plantilla de cuentas, los artículos de la LAT sobre los
  intereses, el texto oficial del art. 382 y el canal vigente de la habilitación. Solo documentación.
- **2026-11-19 (CC-9, correcciones de la revisión, Caja chica)**: `GET /caja-chica/catalogos` también acepta `vales.crear`,
  `vales.liquidar` y `fondos.cerrar` (quien liquida un vale sin factura, lo entrega o cierra el fondo elige conceptos, cuentas y
  usuarios sin recibir 403; prueba nueva). «Imprimir solicitud de reposición» pasa a `AccionesDeMovimientos` (ficha, con
  `fondos.ver`): el custodio la imprime y firma sin tener `reposiciones.crear`; se conserva también en la página de reponer.
- **2026-11-19 (CC-10, Caja chica, reportes, servidor y cliente)**: CC-R1 a CC-R5 sin migraciones, solo lectura, bajo
  `/api/caja-chica/reportes/{pendientes-de-reponer,reposiciones,sin-documento-fiscal,estado-de-fondos,arqueos}` con su
  `…/exportar` (Excel) y los permisos `reportes.ver` y `reportes.exportar` ya declarados; la RLS por alcance de fondo limita
  cada reporte a los fondos que el usuario ve y `fondoId` los acota a uno. **CC-R1** y **CC-R4** son «al corte» (`corte`, hoy
  por omisión) y siguen §5.10: comprobante con `fecha <= corte`, vigente o anulado después del corte, y sin línea en una
  reposición con `fecha <= corte` no anulada al corte (también las compensadas al cerrar). R4 calcula con la misma regla el
  monto (cambios vigentes al corte), lo pendiente, los vales provisionales abiertos al corte, el custodio de ese día y el
  último arqueo vigente al corte con su diferencia; el efectivo esperado es `monto - pendiente - vales`. **CC-R2**, **CC-R3**
  y **CC-R5** son «del período» (`desde`/`hasta`, por omisión el mes de hoy; `periodo_invertido` si van al revés): R2 cuenta
  las reposiciones vigentes por la fecha de la reposición y reparte sus líneas por concepto de gasto en deducible y no
  deducible; R3 trae vales de gasto y documentos fuera del libro, vigentes, con su motivo; R5 cuenta los arqueos vigentes por
  el día de la zona horaria de la empresa, con diferencia, resultado y destino del faltante. Deducible = documento dentro del
  libro (`muestra_en_reportes_sat`); vale, faltante y sobrante nunca. Cliente: cinco pantallas en la sección Reportes
  (`MarcoDeReporte` común, filtros al corte o de período con selector de fondo, imprimir y Excel). Pruebas: dominio, casos de
  uso, API (alcance, otra empresa, Excel, permisos) y lógica pura del cliente. Decisiones: (1) el concepto de un documento sale
  de las líneas del libro: si tiene uno solo es ese, si tiene varios «Varios conceptos» (el monto del comprobante no se
  prorratea entre sus líneas), el vale usa el suyo y faltante y sobrante, «Faltante/Sobrante de arqueo»; (2) las reposiciones
  y arqueos anulados no cuentan en R2 ni R5 (sin columna de anulados); (3) el «cheque o nota» de R2 sale de la referencia o el
  número del movimiento de Bancos (nadie tiene todavía datos reales con que confirmar el formato); (4) los reportes de Caja
  chica copian los constructores de columnas y los composables de reporte de Cuentas por liquidar (los módulos no se importan).
- **2026-11-19 (CC-10, corrección de la revisión)**: CC-R4 contaba dos veces el efectivo de un vale provisional liquidado
  después del corte: el vale seguía abierto al corte y además sus comprobantes (con fecha de la factura, anterior al corte)
  entraban como pendientes. Ahora el pendiente al corte excluye los comprobantes de un vale que al corte seguía abierto
  (`sinContarEnUnValeAbierto`, con la misma regla de vale abierto que usa el total de vales). Prueba de API nueva
  `caja-chica-reportes-vale-liquidado` (falla sin la corrección). CC-R1 no cambia: el comprobante sí es pendiente de reponer
  una vez liquidado el vale; al corte anterior a la liquidación R1 sigue listándolo (decisión: solo R4 evita el doble conteo).
- **2026-11-19 (Bancos: aprobaciones, tarjeta y CP-AP, respuestas y validación del contador; docs):** el usuario aceptó
  todas las recomendaciones de §16 de `diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` (Q-A1 a Q-A9, Q-T2 a Q-T7, Q-N2,
  Q-N3, Q-AP1, Q-AP2 y Q-O1; §17). El contador validó el diseño
  (`dictamen-bancos-aprobaciones-tarjeta-validacion-2026-11-19.md`, «correcto con ajustes»; §18), incorporado con la marca
  **[contador 19/11]**: tipo de referencia del Banguat para los niveles; ayuda de `niveles` (CP lleva dos personas) y de
  las variables de tipo (los anticipos de Cuentas por liquidar no pasan por aprobación); cita de NIIF 7.18 corregida y
  ayuda del concepto del pago de la tarjeta; interés de las cuotas como cargo aparte y parte no corriente sin columna
  nueva; avisos de retención de la forma `tarjeta` separados por impuesto (IVA lo retiene el emisor); en la bandeja,
  `ya_pagada` liga el **movimiento del pago sustituto** (`movimiento_de_pago_id`, órdenes
  `bancos.ligar_/desligar_pago_sustituto_de_apertura`, concepto `pago_a_proveedor`) o el documento en efectivo, causa
  nueva `pagada_antes_del_corte`, columna `naturaleza`, prescripción sin plazos fijos y con fecha elegida, texto de
  `no_se_debe` sobre el IVA, aviso de NIT nulo desde Q30,000 y aviso del posfechado cobrado en la primera conciliación.
  Los datos de CP-AP se parten en AP-1 (pagos) y **AP-4a** (bandeja), con **AP-4b** (órdenes del pago sustituto en Bancos).
  Textos legales con la marca `pendienteDeCotejo` (V-14): no bloquean programar, sí terminar la QA. Ninguna corrección
  contradice una respuesta del usuario; quedan abiertas **P-1 a P-5** (§19), que solo esperan AP-4a, AP-4b, AP-4 y AP-6 (y
  textos de TC). **Primer paso programable: AP-0.** Pendiente para el contador: VC-AP1 (pago sustituto registrado por otro
  módulo).
- **2026-11-19 — Parcelas: respuestas del usuario y validación del contador (docs).** `diseno-parcelas.md`: el usuario
  aceptó todas las recomendaciones de PA-1 a PA-19 (sección «Respuestas del usuario (2026-11-19)»). El contador validó
  V-1 a V-7 en `dictamen-parcelas-validacion-2026-11-19.md` («correcto con ajustes») y quedó incorporado: caballería en
  645,816 varas² (no 64.58 mz); valores del inmueble en **dos series** (`empresas.valores_de_inmueble` con `fuente`
  matrícula fiscal o catastro municipal; el tope de Activos fijos sigue su §3.5.1, con el 70 % sin cultivos permanentes) y
  un valor usado en un mes cerrado no se borra (avisos del mediador `empresas.valor_de_inmueble_registrado` y
  `…_por_eliminar`); `uso_declarado` cambia a `categoria_iusi` (vivienda, residencial, mixto, comercial, otros; Decreto
  18-2026) por fecha en el valor de matrícula; el aviso de inscripción compara por fecha, sale siempre en el usufructo y
  pide escritura pública (art. 1576), con `tipo_de_documento` en el contrato; el aviso del INAB sale también desde
  plantación forestal y conservación, sin citar el art. 46 al pie de la letra; nota fiscal de la renta en especie; citas
  NIIF corregidas (Secciones 16 y 20 de la NIIF para las Pymes); mensaje de rentas vencidas por moneda y especie. La
  pregunta del inmueble para Activos fijos pasa a **AF-P23** (AF-P22 ya existía). Hallazgo: AF-2 ya creó
  `valor_de_matricula`, `valor_catastral` y `valores_del_inmueble_completo` en `activos_fijos.activos`, así que AF-P23
  necesita una migración nueva de Activos fijos (sin datos que convertir) antes de AF-5; y la `empresas/0013` ya está
  tomada, así que los inmuebles van en la `0014` y los valores en la `0015`. Tabla de pasos con dependencias: **PA-0a
  (inmuebles sin valores) se puede programar ya**; PA-0b espera PA-20 y PA-21, PA-1 espera PA-23 y los archivos van en
  PA-AR tras la revisión de `seguridad`. Preguntas nuevas PA-20 a PA-23 (§17.1, sin responder); pendientes P-1 a P-4
  (§18.1), ninguno bloquea un paso.
- **2026-11-19 (AF-3c y AFI-2c, Activos fijos, cliente):** bandeja «Por capitalizar» (`/activos-fijos/por-capitalizar`,
  permiso `activos-fijos.bandeja.ver`, sección Operación, sin Excel), pestaña Costos de la ficha del activo y ventana
  «Capitalizar» con unidades. Líneas agrupadas por documento con casillero por línea y por documento, búsqueda por texto,
  filtros de fechas y de propuesta de clase, barra fija con la cuenta y el total pendiente de lo elegido y el aviso de
  software y suscripciones (V-2) arriba. Descartar pide motivo y explica R-3; devolver (`bandeja.descartar`) se ofrece sobre
  las líneas descartadas **en la sesión**, porque el servidor no lista las descartadas. «Capitalizar»: cada línea elegida
  tiene una o más partes (monto sin signo; la nota de crédito resta sola) con destino activo nuevo, activo existente o
  compra conjunta; activo nuevo con unidades, cantidad por activo, costo por unidad con el sobrante del redondeo (solo
  muestra: el servidor reparte), campos del inciso (matrícula y catastro en edificios, valor como ganado común en
  reproductores, «no es edificación»), aviso de bien de control (I-5) y de programas y licencias, y la cuadrícula de código,
  serie y placa con los códigos repetidos marcados al escribir y los que el servidor rechaza puestos en su renglón. El
  resumen de abajo dice cuántos activos se crean y por cuánto antes de confirmar. La ficha gana las pestañas Datos y
  Costos: costos con su procedencia, registrar costo manual (V-8: motivo si queda fuera del libro fiscal) y anular con
  motivo y el efecto sobre el costo del activo y la línea. Catálogos de la ventana (clases, activos, ubicaciones) se traen
  al abrirla. Lógica pura con 57 pruebas nuevas; sin cambios de servidor.
- **2026-11-19 (correcciones de la revisión de AF-3c y AFI-2c, cliente):** valor como ganado común validado como número
  o texto (antes lanzaba TypeError); activos recargados al abrir «Capitalizar»; casilla «No es edificación» también
  para el activo que ya existe de clase Edificios; errores de validación del servidor traducidos a su campo y
  decimales validados en el cliente; costo manual exige monto mayor que cero; el texto del descarte aclara que
  devolver solo vale en la sesión. **Pendiente de decisión del usuario:** listar las descartadas en el servidor
  (filtro `descartadas` de la bandeja) para poder devolverlas tras recargar. **Respondido el 2026-12-22:** AF-3d e INV-5d.
- **2026-11-19 (AF-5c y AF-6c, cliente de Activos fijos):** pantalla **Cierre de depreciación** (Operación,
  `depreciacion.ver`): mes por cerrar con «Revisar y cerrar» (ventana con totales, hallazgos que bloquean y avisos, y el
  resumen de lo que va a pasar; cerrar solo si el servidor dice `puedeCerrar`, con su huella; si el cierre falla se
  vuelve a revisar) y lista de meses cerrados con «Reabrir» (motivo obligatorio) solo en el último cerrado. Pestaña
  **Depreciación** de la ficha con los tramos vigentes por libro (contable en meses, fiscal en porcentaje y base).
  Pantalla **Saldos iniciales de activos** (Administración, con Excel: importar y exportar): cuadre con totales y por clase,
  lista, formulario en página (alta y corrección) y aviso cuando la carga está cerrada o falta la fecha de inicio (se ocultan
  las acciones de escritura); la ficha de un activo de saldo inicial muestra su saldo. Pruebas puras nuevas.
  **Pendiente:** las cuotas por año y mes de la ficha necesitan una ruta del servidor (`GET /activos-fijos/activos/:id/cuotas`)
  que hoy no existe; la pestaña muestra los tramos.
  **Corrección (revisión):** al corregir un saldo inicial, el departamento ya no se borra si el saldo llega antes que las
  ubicaciones (el vigilante de coherencia no actúa mientras la lista de departamentos está vacía); prueba nueva.
- **2026-11-19 (CL-7, QA de Cuentas por liquidar):** recorrido en el navegador (escritorio y celular, claro y oscuro) de entregar, gastos con y sin
  documento, bandeja con retención, liquidar (devolución, reembolso, no liquidado), reabrir, anular, vencidos con bloqueo, CL-R1,
  CL-R2, permisos, impresión y Excel; las cuentas cuadran a mano (informe `docs/modulos/informe-qa-cuentas-por-liquidar-2026-11-19.md`).
  Corregido: aviso de vencidos repetido en la ficha, fecha límite propuesta en formato ISO y rótulo «Anulado desde…» repetido en Bancos
  (igual en Cuentas por pagar: pendiente). Prueba `it.fails`: CL-R1 suma con signo un anticipo gastado de más. **Pendiente de decisión
  del usuario:** el beneficiario sale de Clientes y pide `terceros.ver` (un rol con solo `anticipos.crear` no puede escoger a nadie).
- **2026-11-19 — VC-0a (servidor) hecho: Terceros listo para Libro de ventas y Cuentas por cobrar.** Migración
  `terceros/0010_clientes_para_ventas`: único `clientes_id_cuenta_unico (id, cuenta_id)` (sin datos que convertir). Aviso
  `terceros.cliente_guardado` `{ clienteId, terceroId, secciones }`, dentro de la misma transacción, al registrar con papel
  de cliente y al asignarlo o cambiarlo (`PUT /api/terceros/:id/cliente` y el alta aceptan `secciones`); el puerto
  `AvisosDeProveedor` pasó a `AvisosDePapeles` (con `proveedorGuardado` y `clienteGuardado`). Orden
  `terceros.crear_cliente_desde_dte` (`CrearClienteDesdeDte`): por NIT, sin duplicar, asigna el papel si el tercero ya
  existe, `puedeCrearClientes` (`clientes.crear`), `cliente_inactivo` si el papel está inactivo, y el NIT `CF` no crea nada y
  responde `null` (aun sin permiso). Decisiones: el cliente nuevo entra con clase `directo` (la clase es obligatoria y el DTE
  no la trae; se cambia después en Clientes); el `CF` se resuelve antes del permiso porque no hay nada que crear. Pruebas
  unitarias y de API (llave entre cuentas, aviso, orden). Queda VC-0a-c (formulario y ficha de Clientes con las secciones,
  frontend).
- **2026-11-19 (CT-0a, Contabilidad)**:
  - Core: `EventoDominio` gana `id` (uuid) y `version` (1 por omisión); tabla `core.registro_de_eventos` (migración
    `0036_registro_de_eventos`, de solo agregar con RLS por empresa, sin depuración, clasificada en
    `RESTRICCIONES_DE_PRIVILEGIOS` con `sin: ['update','delete']`); `PublicadorDeEventos` (guarda en el registro dentro
    de la transacción, avisa `core.eventos_registrados` por el mediador y difiere el bus; fuera de una unidad de
    trabajo lanza `PublicacionFueraDeLaTransaccion`), disponible en `DependenciasCompartidas.publicadorDeEventos` junto
    a `publicadorEventos` (la transición de §4.1 sigue en CT-0a2 y CT-0a3). Contratos `core/contratos/core.contratos.ts`
    y `core/contratos/contabilidad.contratos.ts` (roles de §3.9 y las cuatro preguntas). Nadie publica todavía por el
    publicador nuevo. Lo que solo un cliente puede confirmar: el volumen real del registro y el tamaño típico de
    `datos` (hoy se supone un evento por operación).
- **2026-11-19 — AP-0 programado (servidor y cliente).** Primer paso de `diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md`: los
  posfechados de apertura sin ligar (`parte_de_apertura = 'cheque_posfechado'`, sin `modulo_de_origen`, ni anulados, ni
  revertidos, ni inversos) ya se avisan. **Bancos:** `ConsultasDeSaldosIniciales.posfechadosSinLigar()` y el hallazgo
  `posfechados_sin_ligar` (aviso, sin motivo) en la respuesta de `empresas.revisar_cierre_de_carga`, solo si Cuentas por
  pagar está activo (`ModulosDeOrigen.estaActivo`). **Cuentas por pagar:** `chequesDeAperturaSinLigar {cantidad, total}` en
  el saldo del proveedor (ficha) y en `para-pagar` (ventana de pago); cuenta los que llevan el nombre del proveedor como
  beneficiario (`bancos.nombre_para_comparar`) o, si el proveedor tiene cargos de saldo inicial con deuda, todos. Lectura de
  `bancos.movimientos` desde la infraestructura de CP (`dependeDe: ['bancos']`). **Cliente:** aviso en la ficha del
  proveedor (condiciones de pago) y en «Nuevo pago», con el texto «…se podrán ligar pronto» hasta AP-3/AP-5. Sin migración.

- **2026-11-19 — Parcelas PA-0a y PA-0ac: inmuebles registrales en Empresas (servidor y cliente).** Migración
  `empresas/0014_inmuebles` (`empresas.inmuebles` sin valores ni escritura, con los checks del registro, del porcentaje de
  copropiedad, de la ubicación y de la cifra de la escritura; único del nombre y de la finca inscrita; llaves compuestas a
  localidades y municipios; `politicaPorEmpresa` más alcance opcional por localidad; y la entrada `empresas.inmuebles` en
  el catálogo de auditoría permanente con el motivo de C-9). Generado con `generar recurso empresas/inmueble` y
  completado a mano: dominio con las reglas del registro (`inmueble_registro_incompleto`), crear, editar, inactivar,
  reactivar (rutas `POST …/:id/inactivar` y `/reactivar`) y eliminar con auditoría (el 409 `inmueble_en_uso` sale de
  traducir la llave foránea en el repositorio), permisos `empresas.inmuebles.ver/.crear/.editar/.eliminar/.importar/.exportar`
  y Excel sin valores. Cliente: lista, formulario con campos según la situación registral, ficha con inactivar,
  reactivar y eliminar. Los archivos (escritura) siguen en PA-AR; la columna `escritura_archivo_id` se crea allí.
  Pendiente de cliente real: confirmar con quien lleve fincas si el libro admite otros caracteres (hoy letras, dígitos,
  espacio, punto, diagonal y guion) y si hace falta un aviso al repetir la matrícula fiscal en dos inmuebles.
- **PA-0a, corrección de revisión (códigos geográficos de inmuebles).** `departamentoRegistral`, `departamentoCodigo` y
  `municipioCodigo` usan ahora `codigoGeografico` (movido a `core/compartido/http/esquemas-comunes.ts`, compartido con
  localidades y terceros): un código mal escrito («1») da 400 en su campo. `exigirReferencias` comprueba que el
  departamento y el municipio (dentro de su departamento) existan y, si no, responde 400 `ubicacion_geografica_inexistente`
  en vez del 409 de la llave foránea. Prueba de API incluida. Localidades y terceros siguen sin comprobar la existencia.
- **2026-11-19 — AF-7 (Activos fijos, servidor): mejoras, costos posteriores, revisión de la estimación y cambio de
  matrícula.** Migración `0007_af7_mejoras`: tabla `activos_fijos.mejoras` (§5.7: correlativo `activos-fijos.mejoras`,
  `clase in ('mejora','costo_posterior')`, vida restante solo en mejora, `no_es_edificacion`, anulación completa; solo
  `politicaPorEmpresa()`; ya estaba en la auditoría permanente) y la columna `mejora_id` (con llave compuesta a la empresa) en
  `costos` y en `tramos`, con el check `(causa en mejora o costo_posterior) = (mejora_id no nulo)`. Dominio puro nuevo:
  `estado-de-los-libros.ts` (primer mes abierto, `acumuladaAntesDe` con proyección de los meses abiertos que van antes del tramo
  nuevo, meses que faltan, vida total) y `tramos-de-cambio.ts` (V-3: en una **mejora** el fiscal aplica el porcentaje sobre
  «saldo no depreciado + mejora»; en un **costo posterior** y en el **cambio de matrícula**, sobre la base fiscal total
  corregida **sin reiniciar la vida**; el contable sigue con los meses que quedaban o con la vida nueva; las notas de crédito dan
  `exceso_de_nota_de_credito` por libro, V-6). Casos de uso: `RegistrarMejora` (costos de líneas del libro con su candado y la
  regla de la línea, y costos manuales; `mejora_capitalizada`), `AnularMejora` (`costo_anulado` por costo, auditoría `anular`),
  `RevisarEstimacion` y `CambiarValorFiscalDelInmueble` (auditoría `corregir` con la ficha y los tramos de antes; `base_fiscal_cambiada`).
  Rutas: `POST /activos-fijos/mejoras`, `POST …/mejoras/:id/anular`, `GET …/activos/:id/mejoras`, `POST …/activos/:id/revisar-estimacion` y
  `…/valor-fiscal-del-inmueble`; permisos nuevos `activos-fijos.mejoras.crear`, `.anular` y `activos-fijos.activos.revisar-estimacion`
  (sin migración de permisos: son nuevos). Pruebas: 16 puras de los tramos y 24 de los casos de uso en memoria, y 11 de API
  (dos archivos). Decisiones tomadas por la programación: (1) un tramo nuevo que cae en el mismo mes y libro que uno vigente lo
  **sustituye** (el anterior queda `vigente = false`, nunca tuvo cuotas porque el mes está abierto) y anular la mejora **repone**
  ese tramo; (2) una mejora solo se anula si ningún cierre usó sus tramos (reabrir el mes) y **si es el último cambio de
  depreciación del activo** (`mejora_con_cambios_posteriores`), porque lo posterior parte de ella; (3) el tramo de la mejora
  empieza en el mes que dice la regla de la empresa sobre su fecha, nunca antes del primer mes abierto, y la acumulada que usa
  incluye lo que darían los meses abiertos anteriores con los tramos de hoy (se cerrarán así); la fecha no es futura ni anterior al
  uso ni de un mes cerrado, ni anterior al último tramo (`cambio_anterior_al_ultimo_tramo`); (4) la revisión y el cambio de matrícula
  empiezan en el primer mes abierto; sin cierres, el primer mes abierto es el del primer tramo del activo; (5) un terreno no recibe
  mejoras (no se deprecia); (6) `QuitarDeUso` rechaza `activo_con_mejoras` y `tieneMovimientos` cuenta las mejoras; (7) la revisión
  acepta `porcentajeFiscal` solo para constatar que no cambia: con un cierre previo da `porcentaje_fiscal_adoptado` (arts. 27 y 28) y
  sin cierres pide quitar de uso y volver a poner; (8) el activo guarda la vida útil **total** y el residual de la estimación vigente
  (se repone al anular). Lo que solo un cliente puede confirmar: si quieren corregir hacia atrás una estimación antes del primer
  cierre (hoy sustituye el tramo inicial) y si anular una mejora fuera de orden debe permitirse (hoy no).
- **2026-11-19 — AF-7, corrección de la revisión:** la vida útil contable que guarda el activo ya no se cuenta desde el
  inicio de uso sino desde el `desdePeriodo` de su primer tramo contable (respeta `primer_mes = mes_siguiente` y, en los
  saldos iniciales, sigue siendo la vida restante desde el saldo). `aplicarEstimacion` recibe los tramos vigentes, no
  reescribe el activo si la vida y el residual no cambian (anular un costo posterior ya no lo toca) y rechaza con
  `VidaUtilTotalExcedida` una vida guardada de más de 1,200 meses (antes era un 500 por el check de la tabla).
- **2026-11-19 — AF-8 (Activos fijos, servidor): traslados con boleta y anular.** Sin migración (la tabla `traslados`, con
  `grupo_id`, `numero`, `a_bodega` y la anulación completa, ya estaba en `0002`). Dominio: `Traslado` (renglón de una boleta; fecha no
  futura, quien recibe y motivo obligatorios, anular con motivo) y `Activo.moverA`. Casos de uso: `TrasladarActivos` (varios activos con
  una boleta numerada por el correlativo `activos-fijos.traslados`, uno por boleta; los componentes se mueven con su principal;
  `aBodega` copiado a `en_bodega`; `marcarOcioso` solo con `aBodega`, con la fecha y el motivo del traslado y auditoría `corregir`),
  `AnularTraslado` (anula **la boleta entera**: cada activo vuelve a la fila vigente anterior de su historial; auditoría `anular` con la
  boleta como estaba) y `ObtenerBoleta`. Rutas: `POST /activos-fijos/traslados`, `POST …/traslados/:grupoId/anular`,
  `GET …/traslados/:grupoId/boleta`; permisos nuevos `activos-fijos.traslados.crear` y `.anular` (la boleta se ve con `activos.ver`);
  variable de empresa `activos-fijos.documentos.nombre_de_responsiva` (pública, «Responsiva de bienes»); eventos
  `activo_trasladado` y `traslado_anulado`. Pruebas: 25 de dominio y casos de uso en memoria (más 2 de `Activo.moverA`) y 7 de API. Decisiones tomadas
  por la programación: (1) anular es por **boleta** (`:grupoId`), no por activo, porque la boleta es un solo documento numerado y
  «boleta anulada» es lo que impide subir la firmada; falla entera si algún activo ya tiene un traslado posterior
  (`traslado_no_es_el_ultimo`); (2) un componente no se traslada solo (`componente_se_traslada_con_su_principal`); el principal lo
  lleva y la boleta lo lista «componente de AF-xxxx»; (3) `cantidad` se acepta en el renglón pero solo si es la del activo entero
  (`traslado_parcial_no_disponible`): la división automática llega con AFI-5 y AFI-6; (4) el responsable del traslado es texto (el
  usuario responsable queda en nulo; pendiente un selector de usuarios si se quiere); (5) anular no quita la marca de ocioso que puso
  el traslado (se quita desde la ficha); (6) se agregó el evento `traslado_anulado`, que el diseño no listaba, para que quien
  escuche el centro de costo sepa que el activo volvió; (7) el traslado no entra en la auditoría permanente (el diseño solo
  lista activos, costos, mejoras, saldos, bajas, cierres y divisiones). Pendiente de AFI-4: subir y bajar el escaneo firmado
  (`00xx_af8_boletas_firmadas`), que espera la revisión de `seguridad` (archivos, qpdf, límite de subidas). Lo que solo un cliente
  puede confirmar: si anular por activo (no por boleta entera) les hace falta.
- **2026-11-19 — AF-8, corrección de la revisión (Activos fijos, servidor).** El historial de la ficha (`TrasladoDto`) no traía
  `grupoId`, `numero`, `anioDeNumero` ni `motivoDeAnulacion`, así que tras crear la boleta no había cómo reimprimirla ni anularla.
  Se agregaron al DTO, a la consulta y al tipo `Traslado` del cliente; la fila de alta los lleva en nulo. Prueba de API ampliada.
- **2026-11-19 — Bancos: corrección de los hallazgos de la QA BS-8.** BS8-1: el número de cheque de las partidas de la carga
  (pantalla y Excel) debe ir de 1 al máximo entero de la base (400 con mensaje, antes 500; la `it.fails` pasó a `it`). BS8-2:
  filas de la conciliación (candidatos y partidas) con fecha, descripción e insignia apiladas en celular y monto sin cortar.
  BS8-3: un cheque de la carga ya marcado en una conciliación no ofrece «Anular» (`puedeAnular` del servidor) y
  `AnularCheque` lo rechaza igual que desde Saldos iniciales; el mensaje de `movimiento_marcado_en_conciliacion` nombra la
  acción (anular, corregir o eliminar) y dice cómo salir. BS8-4/5: el Estado de cuenta no repite documento y concepto, imprime
  más ancho y, si trae partidas de la carga, rotula «Carga inicial» y avisa que el saldo corrido a su paso puede salir distinto
  del real (también en Movimientos con cuenta). BS8-6: el Excel de Movimientos trae «Estado» (Anulado, Revertido, Reversión)
  en lugar de «Anulado» sí/no; el de Saldos por cuenta deja vacías las cifras y «Atrasada» en la nota y en los totales; la
  revisión de cierre de Bancos lleva a Saldos iniciales. BS8-7: en el flujo de efectivo el inverso de una partida de la carga
  cuenta como un movimiento propio (entrada 100.00, cantidad 1) en vez de restar a su original; el control no cambia.
  Observaciones: la conciliación autorizada ya no repite «márquelo solo si el banco ya lo pagó»; el saldo inicial vacío dice
  cómo corregirse. **No se hizo:** el desplazamiento horizontal de Movimientos en celular (patrón común de tablas) ni cambiar
  «Fondos insuficientes» de Saldos por cuenta a una fecha anterior al corte (es consistente con las reglas). La verificación
  visual a 390 px no se repitió en navegador: queda para la QA de regreso.
- **2026-11-19 — QA de Activos fijos e Inventarios: hallazgos bajos corregidos.** `valorComoGanadoComun` solo en clases
  de reproductores (la `it.fails` pasó a `it`); un terreno no puede ser bien de control; la ficha del activo ocioso
  muestra fecha y motivo (ya estaba en `detallesDeFicha`, ahora con prueba); `FichaNoEncontrada` (core) da estado vacío
  con título y «Volver» en las fichas de activo y artículo; las conversiones con unidad de la misma magnitud que la base
  (con factor a la referencia) se rechazan; los únicos de artículos, bodegas, categorías, unidades, lotes y clases dicen
  qué columna choca (`unicos-de-catalogos.ts`, `detalles.campo`, que la importación ya usa). Eliminar un activo con
  costo manual vigente se deja como el diseño (§6.3) y ya tenía prueba. El cambio de unidad base lo cubre INV-4.
  Pendiente de un cliente real: si el contador quiere bloquear también los costos manuales.
- **2026-11-23**: VCJ-0a (Ventas y caja, paso 0a). `DefinicionModulo.usaTablasDe` declara los módulos a cuyas tablas apunta
  o que lee un módulo y que pueden estar apagados. Cuenta para el orden del migrador, para `verificarDeclaracion` (deben
  estar registrados) y para la prueba de llaves entre esquemas; `validarActivacion` y `validarDesactivacion` siguen
  leyendo solo `dependeDe`. Pruebas de orden, de ciclos, de verificación y de activación. Sin migración.
- **2026-11-23**: Ventas/Caja y Cuentas por cobrar pasan a ser un solo módulo, «Ventas y cobros» (clave `cuentas-por-cobrar`, sin
  reescribir migraciones), con Inventarios opcional y Libro de ventas aparte. Validado por contador y seguridad (30 hallazgos
  incorporados); respuestas VU-P1 a VU-P9 en `diseno-ventas-y-caja.md` §24.9. Inventarios: P-1, P-3 e INV-A16 = a.
- **2026-11-23 (CL-7, correcciones de la revisión):** (media) el total «por justificar» de la lista de anticipos suma `greatest(…, 0)`: un
  anticipo gastado de más aporta cero, igual que CL-R1, con y sin corte (prueba nueva de API). (media) `GET …/beneficiarios` entrega el
  catálogo completo (terceros activos con NIT) solo con `anticipos.crear`; con solo `anticipos.ver` devuelve únicamente a los
  beneficiarios que ya tienen anticipos en la empresa, sin NIT.
- **2026-11-23 (CL-7, correcciones de la QA de Cuentas por liquidar):** (media) el beneficiario ya no depende de `terceros.ver`: ruta
  nueva `GET /api/cuentas-por-liquidar/beneficiarios` (terceros activos por nombre; pide `anticipos.crear` o `anticipos.ver`), que
  usan la ventana de entregar y el filtro de la lista; se quitó el aviso de «pida el permiso Ver terceros». (media) CL-R1 ya no resta lo
  gastado de más: `porJustificar` nunca es negativo y lo de más va aparte como `aReembolsar` por anticipo, beneficiario y total, en
  pantalla (cifra «A reembolsar a beneficiarios» y nota por beneficiario), impresión y Excel (columna nueva «A reembolsar»); las `it.fails`
  pasaron a `it`. Bajos corregidos: cifra grande sin partirse en celular (6), cuenta de depósito preseleccionada si hay una sola (7),
  monto demasiado grande con mensaje propio (9), «Beneficiario: Juan» con espacio, «Cobrarlo en 6 cuotas», plurales del Excel y gasto
  vacío de un anticipo anulado (11). Siguen abiertos: «Es empleado» encendido en cada entrega (8, el tercero no lo recuerda), aviso rojo que no
  se limpia entre intentos (10, es del almacén de avisos del core) y alinear las tablas con y sin documento (11); y de decisión: terceros de
  tipo empresa en el selector, nota de débito sin referencia y corte futuro de CL-R1 (12).
- **2026-11-23 — Inventarios, cliente de INV-2c, INV-4c e INV-5c (tanda 9).** Sobre la API ya hecha, sin tocar el
  servidor. **Bodegas** (INV-2c): lista, formulario en página con localidad y usuario responsable, ficha con los usuarios
  con acceso, ventana de asignación (copia de la de Localidades) y Excel; las localidades y los usuarios del formulario
  solo se piden a quien tiene `empresas.localidades.ver` o `bodegas.asignar` (sin el permiso el campo no se ofrece y lo
  guardado se conserva). **Existencias y kardex** (INV-4c): tarjetas por artículo con total y por bodega (valor y costo solo si
  el servidor los manda), y una pantalla de kardex por artículo con existencias por bodega y lote; quien no ve todas las bodegas
  elige una (el servidor no le da el kardex de la empresa). **Movimientos:** lista con filtros, ficha imprimible con anulación
  (motivo obligatorio y resumen de lo que pasará) y formularios de entrada y salida con renglones, lote (FEFO propuesto en las
  salidas), unidad de empaque, lector de códigos de barras (el lector escribe y pulsa Intro; escanear dos veces suma la
  cantidad) y confirmación con resumen. **Política de costeo:** método vigente, historia y elegir método mientras ningún
  movimiento lo haya usado. **Por recibir** (INV-5c): líneas agrupadas por documento, recibir en lote lo marcado (bodega, lote
  existente o nuevo, cantidad con unidad, monto; «Repartir» divide una línea en varios artículos; el cliente revisa que lo
  recibido de una línea no pase de su pendiente), descartar con la advertencia de V-8, devolución a proveedor y rebaja de costo
  desde las notas de crédito. Formatos nuevos en el core: `formatearCantidadDeInventario` (2 a 4 decimales) y
  `formatearCostoUnitario` (2 a 6). **No se hizo / queda anotado:** la **salida a obra o mantenimiento de activos fijos**
  (la API no recibe `activoFijoId`); la bandeja no filtra por proveedor ni por período (la API lo permite, falta un selector
  de proveedores); el servidor no lista las líneas descartadas, así que «Devolver a la bandeja» solo está disponible para
  lo descartado en la visita actual (hace falta un `GET` de descartes para listarlas todas); «Cambiar método» con la autorización
  de la SAT, salidas especiales, traslados, ajustes, conteos, cierres y los reportes siguen sin pantalla (sus pasos).
- **2026-11-23 — Inventarios, correcciones de la revisión de INV-2c, INV-4c e INV-5c (tanda 9).** **Escanear** un artículo
  que ya está en otra unidad agrega un renglón nuevo y solo ese se inicializa (antes se reiniciaba la unidad del anterior y
  el error entraba al kardex sin aviso). **Recepción:** «Repartir» ya no copia «lote nuevo» y cambiar de artículo limpia
  unidad, lote y lote nuevo (`cambiarDeArticulo`), así no se exige ni se envía un lote que no se ve. **Notas de crédito:**
  las líneas de una nota también se pueden descartar (con `recepciones.descartar`) cuando no son mercadería. **Devolución:**
  servidor, aditivo: `GET /inventarios/recepciones?documentoDeCompraId=` (permiso `recepciones.crear`, caso de uso
  `ListarRecepcionesDeUnaFactura`) da las recepciones vigentes de la factura sin el tope de 500 de la lista de documentos y sin
  exigir `existencias.ver`; la lista de documentos también acepta el filtro `documentoDeCompraId`. **Permisos de referencias:**
  artículos, bodegas y conceptos de gasto de los formularios (entrada, salida, recepción) solo se piden con
  `articulos.ver` y `bodegas.ver`; sin ellos no hay avisos de error por 403 y el formulario dice qué permiso falta
  (`AvisoDeReferencias`). **Kardex:** sin `bodegas.ver` las bodegas salen de las existencias ya recortadas; sin bodega
  elegida la pantalla dice «Elija una bodega» en vez de «Sin movimientos». **Lote propuesto (FEFO):** en las salidas solo
  entre los lotes con existencia en la bodega elegida (`existencias.ver`; sin el permiso no se propone ninguno) y se
  recalcula al cambiar la bodega. **Salida:** al cambiar la localidad se quita el departamento que no es de la nueva.
  Queda anotado: el servidor no valida que el departamento pertenezca a la localidad (`exigirReferencias` solo revisa que
  exista); falta endpoint de existencias por lote con el permiso de salidas para quien no tiene `existencias.ver`.

- **2026-11-23 — Inventarios, segunda corrección de INV-2c, INV-4c e INV-5c (tanda 9).** **Cambio de bodega en una
  salida:** el lote elegido a mano se conserva si tiene existencia en la bodega nueva o si no se puede saber (sin
  `existencias.ver`); si ya no tiene, se propone otro y se avisa; el lote que puso el sistema se vuelve a proponer.
  **Lector de códigos:** `agregarLeido` suma a la cantidad del mismo renglón (sin copiarlo), así el lote propuesto de la
  primera lectura no se pierde con la segunda. **Descartar notas de crédito:** `LineaPorRecibirDto` suma `esInventario`
  (aditivo); para una nota sin marca la ventana y los avisos de éxito y de deshacer dicen que el Libro de compras no cambia.

- **2026-11-23 — AFI-3 (Activos fijos, servidor): «Disponible para uso» por lote.** Sin migración. `PonerEnUsoVarios`
  (`POST /activos-fijos/activos/poner-en-uso`, mismo permiso `activos.poner-en-uso`): `activoIds` (1 a 200, sin repetidos),
  una fecha, `ubicacion` común opcional y `ajustes` por activo (porcentaje fiscal, vida útil, residual; lo que falte lo
  propone la clase). Todo o nada, con el candado compartido del cierre. `PonerEnUso` y el lote comparten
  `ActivadorDeActivos`; la ficha única también acepta `ubicacion`. **Ubicación:** sin `enBodega` escrito, queda en la bodega de
  activos si no hay responsable (§3.3). Si el activo solo tiene su fila de alta, esa fila toma la ubicación (aún no hubo boleta);
  si ya tuvo traslados, el cambio es un traslado con boleta en la misma transacción (una boleta por lote, motivo «Disponible
  para uso», recibe el responsable o «Bodega de activos», valida mes abierto y fecha no anterior al último traslado) y publica
  `activo_trasladado`; los componentes se mueven con su principal; sin cambio de ubicación no se crea traslado. Error nuevo
  `poner_en_uso_varios_invalido`. `QuitarDeUso` ya no necesita los traslados ni los eventos (`DependenciasDeQuitarDeUso`).
  Decisiones: «solo tiene su fila de alta» = una sola fila vigente en el historial; los textos «Disponible para uso» son de
  pantalla (AF-4c y AFI-4c). Las pruebas con base de datos de esta sesión se corrieron por un reenvío local al
  PostgreSQL de Docker porque el puerto 5433 reseteaba conexiones desde el anfitrión.
- **2026-11-23 — AFI-3, correcciones de la revisión.** (1) La fila de alta solo se reescribe si el bien no tenía movimiento
  contable: lo que se pone en uso ahora o un componente aún en construcción; un componente que ya estaba en uso recibe
  traslado con boleta y valida mes abierto. (2) Con `ubicacion`, un componente cuyo principal no va en el lote se rechaza con
  `componente_se_traslada_con_su_principal`. (3) La fecha de uso debe caer en un mes abierto (`MesCerrado`) para todos los
  activos, aunque el primer mes de depreciación sea el siguiente.
- **2026-11-23 — AFI-3, segunda corrección de la revisión.** `UbicadorAlPonerEnUso` decide **por familia** (principal y sus
  componentes): si alguno necesita boleta, todos los que cambian de lugar van en la misma boleta y ninguna fila de alta se
  reescribe; solo si ninguno la necesita se mueve la alta. Así anular la boleta devuelve a la familia entera (§6.7). Pruebas
  de anulación de ambos casos en `poner-en-uso-componentes.prueba.ts`.
- **2026-11-23 — AFI-4 (Activos fijos, servidor): el escaneo firmado de la boleta (I-8 b).** Migración
  `0008_af8_boletas_firmadas` (§5.16): `activos_fijos.boletas_firmadas` (PK `(empresa_id, grupo_id)`, `archivo_id` único con
  llave a `core.archivos`, RLS por empresa; sin llave a `traslados`). `POST /activos-fijos/traslados/:grupoId/firmada` (multipart,
  `traslados.crear`, con `limitarSubidas`) guarda o reemplaza el escaneo (PDF revisado con qpdf o foto, `recurso_dueno =
  'activos-fijos.traslados'`) y `GET …/firmada` lo abre (`activos.ver`, cabeceras seguras, nombre armado por el servidor;
  `/archivos/:id` no lo sirve). `SubirBoletaFirmada` va en tres tiempos como la evidencia de Bancos (qpdf fuera de la
  transacción), toma un candado por boleta, borra el archivo anterior y audita `adjuntar` con el escaneo anterior (o `null`).
  La boleta (`GET …/boleta`) ahora trae `firmada` (datos del archivo, sin ruta ni id). Errores: `boleta_inexistente` (404; la
  boleta no existe o está anulada: qpdf ni corre) y `boleta_sin_firmada` (404). Decisiones: anular la boleta no borra el
  escaneo y aún se abre; no hay ruta de quitar (el diseño no la pide); el archivo se guarda en el módulo (no se importa de
  Bancos). La parte de `aBodega`, `marcarOcioso` y el título ya estaba hecha, con lo que AFI-4 queda completo en el servidor.
  Pruebas: 7 unitarias y 11 de API (permisos, archivo inválido, sin archivo, anulada, reemplazo, aislamiento). Las pruebas con
  base de datos se corrieron en un PostgreSQL propio (el puerto 5433 reseteaba conexiones).
- **2026-11-23 — AFI-4, corrección de la revisión (carrera subir/anular).** `SubirBoletaFirmada` leía los renglones sin
  bloquearlos y podía guardar un escaneo en una boleta que otra transacción acababa de anular. En la etapa final ahora los
  relee con `FOR SHARE` (`RepositorioTraslados.delGrupoBloqueando`): la anulación en curso gana y la subida responde
  `boleta_inexistente`; la subida en curso hace esperar a la anulación. Prueba de API con la intercalación (falla sin la
  corrección).
- **2026-11-23 — AF-9 (Activos fijos, servidor): bajas y ventas con acta, denuncia y resultados.** Migración `0009_af9_bajas`
  (§5.12): `activos_fijos.bajas` con las cifras congeladas (costo, costo fiscal, base fiscal, acumuladas, valor en libros, cuotas
  del mes), la venta (comprador, NIT, precio, IVA, FEL) y sus resultados contable y fiscal (A1), con los checks de §5.12 y una baja
  vigente por activo; RLS por empresa. `POST /activos-fijos/bajas` (`bajas.crear`; `DarDeBaja` o `RegistrarVenta` según la causa),
  `POST …/:id/anular` (`bajas.anular`), `GET …/:id`, y acta (`?tipoDeActa=administrativa|notarial`) y denuncia con subida y
  apertura (`limitarSubidas`, qpdf fuera de la transacción, `FOR UPDATE`, auditoría `adjuntar`). Los avisos (sin acta, sin
  denuncia, donación y faltante con IVA, componentes, IVA y ganancia o pérdida de capital en la venta, reproductor V-10 e inmueble de
  persona individual desde 2027) salen del dominio y se calculan al leer. Un principal se da de baja con sus componentes (una sola
  acta; en una venta el precio se reparte por costo). Eventos `activo_dado_de_baja`, `activo_vendido` y `baja_anulada`. **Cambios
  en el cierre**: `activosParaCerrar` incluye a los dados de baja después del mes (antes solo el mes de la baja), para que los
  meses abiertos anteriores sigan depreciándolos y la acumulada congelada coincida con las cuotas; `AnularMejora` rechaza un activo
  dado de baja. Decisiones: sin baja parcial (AFI-6); `faltante_de_inventario` sin `inventario_id` hasta AF-12; bienes de terceros
  solo se devuelven. Pruebas: 40 unitarias de los casos de uso, 13 del dominio y 24 de API (baja, venta, componentes, anular, acta y
  denuncia, permisos, aislamiento, cierres y concurrencia). Las pruebas con base de datos se corrieron en un PostgreSQL propio (el
  puerto 5433 reseteaba conexiones). Pendiente: AF-9c (pantallas) y AFI-6.
- **2026-11-23 — AF-9 (revisión): cinco correcciones.** (1) Vender un principal con un bien de control o de terceros ya no falla con
  `precio_no_repartible`: el precio y el IVA se reparten solo entre los activos con libros; el de control queda como baja «otra» sin
  precio y el de terceros como `devuelto_al_dueno` (**por validar con `contador-guatemala`**). (2) No se anula la baja de un
  componente mientras su principal esté dado de baja (`baja_de_componente_con_principal_dado_de_baja`). (3) El cierre toma lo que
  la baja congeló: en el mes de la baja incluye al activo solo si la baja vigente tiene `cuota_del_mes_* > 0`, no según el
  `primer_mes` de hoy (se quitó ese parámetro de `activosParaCerrar`). (4) Se rechaza la baja con fecha anterior a una mejora o costo
  posterior vigente (`baja_anterior_a_una_mejora`). (5) El acta y la denuncia son del acto: viven en la baja del principal y los
  componentes las leen de ahí (avisos, `tieneActa`, descarga); subir desde un componente las guarda en la del principal
  (`RepositorioBajas.portadoraDeDocumentos`). Sin migración. Pruebas nuevas: 10 unitarias y 6 de API.
- **2026-11-23 — AF-9 (revisión 2): cuatro correcciones.** (1) La baja anterior a una mejora compara contra la fecha de la
  mejora vigente (`consultasDeMejoras.deActivo`), no contra la fecha de emisión de la factura de sus líneas. (2) Un principal de
  terceros o de control ya no se vende aunque tenga un componente propio: el principal conserva lo pedido y el dominio lo rechaza
  (`causa_de_baja_no_permitida`); solo los componentes se convierten. (3) Un componente de terceros que va con un principal vendido,
  donado, obsoleto o faltante ya no se marca `devuelto_al_dueno`: se rechaza con `bien_de_terceros_sin_destino` hasta resolver su
  destino. (4) Un bien de control no se vende como activo (la venta con resultado contradecía §3.2 y §3.4). Los puntos 3 y 4
  quedan **pendientes del dictamen de `contador-guatemala`** (qué destino y qué registro les corresponde); mientras tanto se
  rechazan. Sin migración. Pruebas nuevas: 6 unitarias y 3 de API.
- **2026-11-23 — AFI-5 (Activos fijos, servidor): divisiones.** Migración `0010_afi5_divisiones`: tabla `divisiones` (§5.15),
  `division_id` en `costos` y `tramos`, origen `division` y clases `division_cedida` y `division_recibida`, y
  `activos-fijos.divisiones` en la auditoría permanente. `DividirActivo`, `SepararEnUnidades` (tope 200) y `AnularDivision`
  (`divisiones.crear` y `.anular`) sobre el servicio `DivisorDeActivos`: el activo nuevo se lleva `round(Q × k / n)` del costo, la
  acumulada contable y fiscal, el residual y la base del porcentaje, y los dos activos abren un tramo `division` por libro desde el
  mes de la división; las cuotas ya cerradas se quedan en el origen. `acumuladaAl` suma las acumuladas recibidas y resta las
  cedidas en el cierre, el historial (bajas, mejoras) y la ficha, que ahora trae `divisiones`. Anular exige mes abierto y ningún
  movimiento posterior (traslado, mejora, cambio de tramos, baja, cuotas u otra división), borra el activo nuevo y audita con los
  dos activos. Eventos `activo_dividido` y `division_anulada`. Decisiones: no se divide un saldo inicial con diferencias fiscales
  ni un activo con costos negativos; un activo con divisiones no se elimina, no cambia su cantidad a mano ni vuelve a
  construcción; la baja anterior a una división se rechaza. Pruebas: 15 y 27 del dominio, 16 de persistencia y 25 de API (cierre,
  baja, anular y separar con el centavo). Pendiente: AFI-6 (traslado y baja parciales), AFI-8 y AFI-6c (pantallas).
- **2026-11-23 — AFI-5, correcciones de la revisión.** `creado_en` de divisiones, tramos, costos, mejoras y traslados pasa a la hora
  real (`horaReal()`, `clock_timestamp()`): arregla que anular la última de «Separar en unidades» repusiera el tramo equivocado (todos
  compartían `now()`) y la carrera de un movimiento que esperó el candado del activo y quedaba con hora anterior a la división.
  Anular también se bloquea con costos vigentes posteriores en cualquiera de los dos activos, y compara el mes de la **fecha** de la
  división con el último cierre (no su `periodo`). Cambiar la fecha de inicio de la carga se rechaza si un saldo tiene divisiones
  vigentes. Pruebas: 3 de API nuevas (orden de anulaciones con cuotas, costo posterior, mes de la fecha) y 1 unitaria.
- **2026-11-23 — AFI-5, segunda ronda de correcciones.** (1) Anular una división ya no falla con `en_uso` si el activo nuevo
  dejó historial: las cuotas sin efecto (de un mes reabierto) se **borran** con el activo y quedan completas en la auditoría
  (`anterior.cuotasSinEfectoDelNuevo`); una mejora o una baja del activo nuevo, aunque esté anulada, es rastro que se conserva y
  rechaza la anulación con `division_con_movimientos_posteriores` y un mensaje claro (no se borra nada). (2) `AnularCosto`
  rechaza con `costo_anterior_a_division` un costo vigente que no viene de la división y es anterior a una división vigente de
  su activo (origen o nuevo): se anula primero la división. Pruebas: 4 de API nuevas (`activos-fijos-divisiones-rastro`).

- **2026-11-23 — AF-7c y AF-8c (cliente de Activos fijos).** Acciones en la ficha del activo: trasladar con boleta, mejora o costo
  posterior (pestaña Mejoras, con la sugerencia de componente de V-3 que lleva al alta con el principal ya elegido), revisar la
  estimación y cambiar matrícula o catastro; boleta de traslado imprimible (página propia, anulable) y enlace a ella desde el
  historial de ubicación. Sin cambios en el servidor. Pendientes anotados en `docs/modulos/diseno-activos-fijos.md`: mejora con
  líneas del libro, selección múltiple para trasladar desde la lista y subir la boleta firmada (AFI-4c).
- **2026-11-23 — Correcciones de la revisión de AF-7c y AF-8c.** El traslado desde la ficha parte de la localidad, el
  departamento y el responsable actuales (el servidor reemplaza la ubicación completa), y la confirmación dice qué queda
  («sin localidad», «sin responsable»); la pestaña Costos se vuelve a traer al registrar o anular una mejora; los avisos de
  mejora ya no prometen el mes de la depreciación (lo decide la regla `primer_mes` de la empresa y los cierres); la sugerencia de
  componente ya no dice que se traslada aparte.
- **2026-11-23 — Segunda corrección de AF-7c y AF-8c.** La primera apertura de la ventana de traslado ya no borra el
  departamento actual: el departamento solo se depura contra la localidad cuando las ubicaciones ya cargaron. El traslado
  de un solo activo conserva si está en la bodega (`enBodega` precarga `aBodega`) y la confirmación avisa si el bien sale de
  ella. Pruebas del composable con la carga pendiente.
- **2026-11-23 — VC-0b, correcciones de la revisión.** (1) La `0039` ya no adopta por nombre un «Cobros a clientes» con
  movimientos (ni en `movimientos` ni en `desglose_de_movimientos`): lo renombra «… (anterior)» y siembra el de sistema;
  así ninguna nota existente queda marcada para un módulo inexistente. (2) `cheque_rechazado` es reservado de
  `cuentas-por-cobrar` (servidor y cliente): se sigue eligiendo y corrigiendo a mano sin el módulo. (3)
  `CONCEPTO_QUE_MARCA_PARA_MODULO` incluye el tipo de nota y `moduloMarcado` lo exige (pago: débito; cobro: crédito).
- **2026-11-23 — VC-0b, segunda corrección de la revisión.** Si la empresa ya tenía «Cobros a clientes (anterior)», el
  renombrado de la `0039` se saltaba y el concepto con movimientos quedaba adoptado por la clave `cobro_a_cliente`
  (notas marcadas para un módulo posiblemente inexistente). Ahora siempre se renombra: «(anterior)» si está libre y, si
  no, «(anterior <id>)» (no choca con `conceptos_nombre_unico`); el INSERT siembra el de sistema. Prueba API con ambos.
- **2026-11-23 — VC-0a-c (cliente): secciones aportadas en Clientes.** `DondeSeAporta` suma `'cliente'`; el formulario de
  Clientes (alta y edición), la ventana «Papel de cliente» de la ficha y la ficha misma muestran y guardan las secciones de
  los módulos activos igual que en Proveedores (`secciones` viaja en el alta y en `PUT /api/terceros/:id/cliente`;
  `asignarCliente` acepta `secciones`). `altaCompleta` envía las secciones con cualquier papel. `VentanaDePapel` recibe
  `papelId` en vez de `proveedorId`. Aún ningún módulo aporta una sección a `cliente` (llegan con LV-1c y CXC); sin
  secciones, las pantallas no cambian. Pruebas: alta con secciones y filtro de `seccionesDe` por `cliente`.
- **2026-11-23 — VC-0b y VC-0b-c: Bancos listo para Cuentas por cobrar.** Migración `0039_cobros_a_clientes` (como la
  `0037`: por nombre normalizado, alinea, reactiva, inserta y es repetible) con los conceptos de sistema `cobro_a_cliente`,
  `cobro_a_cliente_de_activo`, `devolucion_a_cliente` y `cheque_rechazado` (este ya existía como sugerido y pasa a
  sistema; conserva su bandera de cargo bancario). Nota marcada por módulo: `CONCEPTO_QUE_MARCA_PARA_MODULO`
  (`pago_a_proveedor` → `cuentas-por-pagar`, `cobro_a_cliente` → `cuentas-por-cobrar`); `marcadaParaCuentasPorPagar`
  pasa a `marcadaParaModulo: string | null` (servidor y cliente); los hechos del movimiento traen la clave del concepto en
  vez de `conceptoEsDePago`; `RevisorDeCambios` lee el mapa; una nota de crédito suelta también puede estar marcada
  (`desmarcar` y corregir respetan su tipo). Reservados de `cuentas-por-cobrar`: `cobro_a_cliente_de_activo` y
  `devolucion_a_cliente`. **Decisión:** `cobro_a_cliente` no se elige a mano en una nota aunque Cuentas por cobrar esté
  inactivo (como `pago_a_proveedor`): al ser la marca, la nota quedaría sin módulo activo que revise sus cambios; se pone
  solo al marcarla. Cliente: etiqueta «Para Cuentas por cobrar», bloqueo por el módulo marcado inactivo, y la lista de
  notas marcadas de la conciliación sigue siendo solo de Cuentas por pagar. La ventana de desmarcar ofrece
  conceptos del tipo de la nota. Pendiente para CXC-3: el marcado de una nota de crédito (`marcar`).

- **2026-11-23, AP-1 (datos de Cuentas por pagar para cheques de apertura).** Migración `0014_cp_ap_cheques_de_apertura`:
  `pagos.forma` suma `cheque_de_apertura` (se reemplaza `pagos_forma_valida`), único parcial
  `pagos_cheque_de_apertura_vigente_unico` (un posfechado, un pago vigente; anulado + vigente pasa),
  `cheque_de_apertura_referido_id` (FK a `bancos.movimientos`, check `pagos_referido_solo_en_apertura`, índice parcial) y los
  permisos `pagos.ligar-cheques-de-apertura` y `pagos.desligar-cheques-de-apertura` (repartidos en `rol_permisos` y
  `usuario_permisos` a quien tenía `pagos.aplicar-a-apertura`, repetibles). El tipo `FormaDePago` suma la forma nueva con sus
  textos (título, nombre y texto del aviso); su efecto contable provisional es `banco` y no manda aviso: AP-3 lo decide al
  programar la forma. Pruebas de checks, único y referido en `pagos.prueba.ts`; la del reparto en
  `pruebas-api/cuentas-por-pagar-migracion-de-permisos-de-cheques-de-apertura.api.prueba.ts`. Sin cambios en Bancos. Corrección de la revisión: esa prueba ahora siembra también un permiso directo `aplicar-a-apertura` y otro ajeno, y comprueba que solo el primero recibe ligar y desligar en `usuario_permisos` (sin duplicados al correr dos veces); además se corrigió el usuario (31 letras, pasaba del máximo de 30) y se activan los módulos de los que depende.

- **2026-11-23, AP-2 (corrección tras la revisión).** Faltaba cumplir §2.7 al corregir y eliminar un posfechado ligado:
  `Movimiento.exigirSinOrigen` ahora es público y lo llaman `CorregirPartidaDeApertura`, `EliminarPartidaDeApertura` y `EliminarSaldoInicial`
  (esta revisa todas las partidas antes de borrar); rechazan con `movimiento_de_otro_modulo`. Carrera Ligar/Anular:
  `movimientoExistente` (usado por todo caso de uso que lee un movimiento para cambiarlo: anular cheque, reclasificar,
  corregir/eliminar partida, blanquear, etc.) ahora lee con `repositorio.bloquear` (`for update`), así la lectura ve el origen que
  otro ligó y no lo pisa al guardar. La prueba de API «después de ligado…» manda solicitudes válidas y afirma el código y que
  monto, fecha y número no cambian (también el saldo inicial completo); nueva prueba de concurrencia anular/ligar (10 intentos).

- **2026-11-23, AP-2 (órdenes de Bancos para cheques de apertura, sin migración).** Órdenes `bancos.ligar_cheque_de_apertura`
  y `bancos.desligar_cheque_de_apertura` (`core/contratos/bancos.contratos.ts`; casos de uso `LigarChequeDeApertura` y
  `DesligarChequeDeApertura`, atendidas en `composicion/ordenes.ts`). Ligar bloquea el movimiento (`RepositorioMovimientos.bloquear`,
  `for update`), exige módulo de origen activo, que sea un posfechado de apertura vigente y sin origen
  (`ChequeDeAperturaNoLigable`) y el monto exacto (`MontoDistintoDelCheque`); pone origen, concepto de mayor monto y desglose, y
  audita `corregir` en `bancos.cheques` con el movimiento como estaba. Avisos que no bloquean: `beneficiario_distinto`
  (`bancos.nombre_para_comparar`) y `posfechado_cobrado_pronto` (marcado en la primera conciliación de la cuenta, con la fecha
  del corte). Desligar quita origen y desglose, deja `sin_clasificar`, exige el origen que pide (`OrigenDelMovimientoNoCoincide`)
  y motivo, y audita `corregir`. El aviso también sale al marcar un posfechado de apertura por primera vez en la primera
  conciliación (`MarcarMovimientos` devuelve `avisos` en el documento; `ConsultasConciliaciones.hayAnteriorA`). Después de ligado,
  el `RevisorDeCambios` y `exigirSinOrigen` ya impiden corregir, eliminar y blanquear. Pruebas: dominio
  (`ligadura-de-cheque-de-apertura.prueba.ts`) y API (`bancos-ordenes-cheque-de-apertura*.api.prueba.ts`). Decisiones del programador:
  el motivo de la auditoría usa el id del documento («Ligado al pago <id> de Cuentas por pagar») porque la orden no trae el número
  del pago; desligar rechaza uno anulado o revertido; el aviso de la conciliación solo sale al marcar por primera vez (no en cada
  guardado).

- **2026-11-23, AP-3 (forma `cheque_de_apertura` en Cuentas por pagar, sin migración).** Caso de uso
  `RegistrarPagoConChequeDeApertura` (`POST /api/cuentas-por-pagar/pagos/cheque-de-apertura`, permiso
  `pagos.ligar-cheques-de-apertura`): revisa los cargos sin bloquear (solo saldos iniciales, mismo proveedor, autorizados y en
  contraseña), ordena a Bancos `ligar_cheque_de_apertura` (que bloquea el cheque primero y rechaza un monto distinto), bloquea
  contraseñas y cargos y guarda; la fecha del pago es la del cheque (comprometido hasta ella, pagado en ella), sin retención
  descontada ni diferencias, con la carga abierta o cerrada; publica `pago_registrado` (`efecto banco`). `DesligarChequeDeApertura`
  (`POST …/pagos/:id/desligar`, permiso `pagos.desligar-cheques-de-apertura`) bloquea el cheque y después el pago, ordena
  `desligar_cheque_de_apertura`, deja el pago `anulado` con `fecha_de_anulacion = pagos.fecha` y audita `anular` (`AnuladorDelPago`
  acepta `fechaContable`); `pago_anulado` sale con `anulacionEnBancos = null`. `creoSuMovimiento` incluye la forma nueva: anular el
  pago (o el cheque desde Bancos, y el lote de caducos) la trata como un cheque (`PagoCobrado` si está conciliado, sin bandeja);
  `exigirSoloSaldosInicialesEnLaApertura` cubre las dos formas de apertura. La cuenta de apertura acepta
  `chequeDeAperturaReferidoId` (informativo, validado contra los cheques en circulación vigentes de la empresa con RLS; error
  `cheque_de_apertura_referido_invalido`) y el pago lo devuelve. Cuenta para la bancarización del mes del cheque
  (`FORMAS_DEL_MES`), los reportes de cheques posfechados y de cheques cobrados antes, y los filtros por forma. La ficha trae
  `puedeDesligar`. Pruebas: unitarias de dominio y de `DesligarChequeDeApertura`; API en
  `cuentas-por-pagar-pagos-cheque-de-apertura(-baja).api.prueba.ts`. Decisiones del programador: ruta propia en vez de
  `POST /pagos` con la forma (cada forma especial tiene la suya y su permiso: nota ligada, apertura), el pago de apertura no manda
  aviso de pago al proveedor, y las listas de cheques para elegir (posfechados sin ligar y en circulación) quedan para AP-5.
  **Verificado (2026-11-23):** las dos suites de API corren contra PostgreSQL real (23 pruebas en verde). Al correrlas se
  corrigieron cuatro errores de las pruebas, no del código: un cheque con un solo concepto no guarda desglose, cerrar la carga
  pide motivo (y su prueba va al final porque cierra la empresa para las demás), un cargo de otro proveedor responde 400
  `cargo_no_disponible`, y el cheque en circulación de la referencia necesita el saldo de su cuenta.
- **2026-11-23, AP-3 (revisión: verificación independiente de las pruebas de API).** Las dos suites
  `cuentas-por-pagar-pagos-cheque-de-apertura(-baja).api.prueba.ts` se corrieron de nuevo con
  `BD_PRUEBAS=arrancar_pruebas_t9_ap3r VITEST_MAX_WORKERS=2`: 2 archivos y 23 pruebas en verde. En el PostgreSQL de
  desarrollo del 5433 la conexión desde Node daba `ECONNRESET` (el puerto abría pero rechazaba el protocolo), así que se
  corrió contra un contenedor temporal en el 5499 con el mismo `infra/postgres/init`, cambiando el puerto de
  `nombres-de-bases.ts` solo en el equipo (sin commit); contenedor y cambio retirados. No hubo cambios de código.
- **2026-11-23 — Parcelas PA-0b y PA-0bc: valores del inmueble en dos series (Empresas, servidor y cliente).** Migración
  `empresas/0015_valores_de_inmueble` (§5.2 del diseño): `empresas.valores_de_inmueble` con la fuente (`matricula_fiscal` o
  `catastro_municipal`), origen, fecha de vigencia, terreno, construcciones y cultivos permanentes, total, categoría del IUSI
  (solo con la matrícula fiscal, por fecha: PA-21 a), documento y `archivo_id` (la FK existe; PA-AR lo usará). Llave compuesta
  al inmueble con `on delete cascade`, únicos `(id, empresa_id)` y `(inmueble_id, fuente, vigente_desde)`, checks de las partes
  y del total en centavos, solo `politicaPorEmpresa()`. Dominio `ValorDeInmueble` (no se edita), casos `RegistrarValorDeInmueble`,
  `EliminarValorDeInmueble` (audita `eliminar` con recurso `empresas.inmuebles`, corregido tras la revisión) y `ListarValoresDeInmueble`; rutas
  `GET/POST /empresas/inmuebles/:id/valores` y `DELETE …/:valorId` (ver con `empresas.inmuebles.ver`; registrar y eliminar con
  `.editar`). Avisos del mediador `empresas.valor_de_inmueble_registrado` y `empresas.valor_de_inmueble_por_eliminar` en
  `core/contratos/empresas.contratos.ts` (el segundo dentro de la transacción: si Activos fijos lanza
  `valor_de_inmueble_usado_en_cierre` el valor sigue y no queda rastro; probado con un escucha falso). El Excel de inmuebles
  trae al final el valor vigente hoy de cada fuente (fecha, origen, terreno, construcciones, cultivos, total, documento y, en la
  matrícula, la categoría del IUSI); al importar, una serie con algún dato exige fecha, origen y total, y la fila crea el
  inmueble y sus valores en una sola transacción. Cliente: la ficha del inmueble gana la sección «Valores» (una lista por
  fuente con «Vigente hoy», ventana para registrar y eliminar con confirmación). **Pendiente:** confirmar con el contador la
  vigencia del Decreto 18-2026 y la ayuda de la categoría (§5.2); sin QA en el navegador; AF-P23 debe escuchar los dos avisos
  (el rechazo real llega con AF-5). Corrección tras la revisión (§10.2): eliminar un valor audita con el recurso permanente
  `empresas.inmuebles` (su `anterior` trae `inmuebleId`); eliminar, inactivar y reactivar un inmueble dejan en `anterior` el
  DTO con sus valores (las dos series), leídos antes de borrar.
- **2026-11-23 — Parcelas PA-1: módulo `parcelas` (servidor).** Esqueleto con el generador (`dependeDe: ['terceros']`) y
  una sola migración `parcelas/0000_pa1_parcelas` (el generador no crea una `0000_esquema` aparte): `tipos_de_parcela`
  (único normalizado, semilla perezosa al listar, Excel y eliminar), `parcelas` (§5.3: árbol con llave compuesta madre-localidad,
  nivel, tenencia, superficies como copia de la medición vigente, punto y colindancias; `politicaPorEmpresa` más
  `politicaPorAlcance(ALCANCE_DE_LOCALIDADES)`, que se importa de `accesos-a-localidades.tablas.js`),
  `mediciones` (§5.5: cifra y unidad originales, varas de la cuerda, anulación completa, `archivo_id` ya creado para PA-AR) y
  `parcelas_de_inmuebles` (N:M con la porción; la FK al inmueble es `no action`, así que eliminar un inmueble ligado da
  `inmueble_en_uso`). La misma migración registra `parcelas.contratos` en `core.recursos_de_auditoria_permanente`. Configuración de §10.4
  en `configuracion.ts` (la caballería en 645,816 varas²: PA-23 a). Dominio puro `superficie.ts` con `BigInt` (exacto, redondeo al
  centésimo, mitad hacia arriba), `Parcela` y `Medicion`. Casos de uso: crear (con primera medición e inmuebles), editar (quitar un
  inmueble audita `quitar`), inactivar y reactivar (hijas activas, madre activa, aviso a los módulos de rubro), eliminar (sin hijas ni
  mediciones vigentes; las anuladas se van con ella; audita con la ficha), listar con filtros y como árbol, registrar y anular
  mediciones (anular recalcula la superficie y audita), Excel de parcelas (madre por código, inmuebles por nombre separados con «;»,
  medición inicial en cifra y unidad, la útil en la misma unidad). Mediador (`core/contratos/parcelas.contratos.ts`): la orden
  `parcelas.obtener_parcela_en_fecha` (superficie que regía ese día; uso `null` y `cedidaATerceros` falso hasta PA-2) y los avisos
  `parcela_por_inactivar` y `parcela_por_eliminar` (probados con un escucha que rechaza). Permisos `parcelas.tipos-de-parcela.*`,
  `parcelas.parcelas.*` y `parcelas.mediciones.crear|anular`. El generador también dejó el catálogo de tipos de parcela del cliente
  (PA-1c lo completa con árbol, formulario y ficha). **Pendiente:** eventos §9.2 y avisos `superficie_por_cambiar` y `parcela_guardada`
  (llegan con PA-2 y los módulos de rubro), la suma de hijas contra la madre y de porciones contra el inmueble (avisos de §3.2 y §5.6),
  el aviso de «Parcelas sin inmueble o sin medición» (PA-5) y la unidad de la útil distinta de la de la total.
- **2026-11-23 — Parcelas PA-1: correcciones de la revisión.** (1) El Excel de parcelas lleva la columna «Varas por lado de la
  cuerda»: se exporta la de la medición y, al importar, la celda manda y la configuración de la empresa solo se usa si está vacía
  (en otra unidad que no sea la cuerda, escribirla es un error por fila). (2) La útil exportada es la cifra original si es igual a
  la total y, si el redondeo la hiciera pasar de la total, se deja igual a ella: el archivo exportado siempre se puede reimportar.
  (3) `CrearParcela` rechaza una localidad inactiva (`localidad_inactiva`; también por el Excel). (4) `buscarBloqueando`
  (`FOR UPDATE`) en editar, inactivar, reactivar, eliminar, registrar y anular mediciones, y al crear una hija se bloquea la madre;
  anular una medición bloquea la parcela antes de leer la medición. (5) Un inmueble repetido se rechaza en el esquema Zod (400), en
  `inmueblesDe` (todos los casos de uso) y en `inmueblesPorNombre` (el Excel informa por fila). (6) Las varas por lado de la
  cuerda van de 1 a 100 y la superficie no pasa de lo que cabe en `numeric(14,2)`: `SuperficieInvalida` en vez de un 500. (7) Una
  medición con fecha futura se rechaza (`medicion_con_fecha_futura`): no hay proceso que active mediciones al llegar su fecha, y
  así la ficha y `obtener_parcela_en_fecha` ven las mismas cifras. Pruebas: dominio, casos de uso y
  `parcelas-limites-y-bloqueos.api.prueba.ts` (el bloqueo se prueba reteniendo la fila desde otra transacción).
- **2026-11-23 — Parcelas PA-1: útil del Excel con cuatro decimales.** La útil exportada ya no usa los decimales de pantalla (la
  cuerda muestra 2): se calcula con los cuatro que admite la importación, y si queda en cero o no se puede reimportar se usa la
  cifra original, así una útil de 0.001 cuerdas ya no impide exportar todas las parcelas. Prueba nueva del caso de uso.
- **2026-11-23 — Parcelas PA-1c: pantallas de Parcelas (cliente).** El catálogo de tipos de parcela ya lo había dejado el
  generador (lista y ventana, con Excel); este paso hace Parcelas: **lista en árbol** por localidad (`ListaDeParcelas`: grupos con
  su cantidad y su superficie total, tarjetas con sangría de hasta 4 niveles para que no desborde en el celular, botón para
  esconder o mostrar las subparcelas con `aria-expanded`, filtros de localidad, texto con pausa y «mostrar inactivas», estados
  vacíos distintos para «no hay parcelas» y «ninguna coincide», Excel de administración), **formulario en página**
  (`CamposDeParcela`: localidad y madre al crear y fijas al editar, tipo, tenencia, primera medición opcional, punto en el mapa,
  colindancias e inmuebles con su porción) y **ficha con pestañas** (Datos con los avisos del servidor, el enlace al mapa y las
  subparcelas con «Agregar subparcela», que abre el formulario ya con localidad y madre; Mediciones con «Rige hoy», registrar y
  anular con motivo; Inmuebles). La **calculadora de superficie** (`CamposDeMedicion` y `CalculadoraDeSuperficie`) convierte lo
  escrito (cifra, unidad y varas de la cuerda) a m², ha y mz en vivo con `edicion-de-superficie.ts`, copia exacta del dominio del
  servidor (mismos `BigInt` y mismas pruebas, V-1 incluida) y los factores de la sesión (`parcelas.unidades.*`); avisa antes de
  guardar si la útil pasa de la total. Las superficies se muestran en la unidad de la empresa
  (`parcelas.unidades.unidad_para_mostrar`) con los decimales de la unidad: `formatearCantidad` admite un tercer parámetro de
  decimales. Cambio en el servidor: `GET /parcelas/catalogos` (las localidades activas que el operador ve y los inmuebles activos,
  por nombre; exige `parcelas.parcelas.ver` y poder crear o editar) para que quien registra parcelas no necesite permisos de
  Empresas; las localidades del filtro de la lista salen de la propia lista. Pruebas: 59 del módulo en el cliente (conversión,
  vista previa, árbol, formulario, mediciones, detalles, pestañas) y 3 de API del catálogo. **Pendiente:** QA en el navegador
  (PA-QA); las pestañas Usos y Contratos y la etiqueta «Cedida» (PA-2c y PA-3c); la unidad del uso vigente en la tarjeta; el
  aviso de la suma de hijas contra la madre (el servidor aún no lo manda); los tipos de parcela siguen pidiendo
  `parcelas.tipos-de-parcela.ver` para elegirse en el formulario (resuelto en la corrección siguiente).
- **2026-11-23 — Parcelas PA-1c: correcciones de la revisión.** (1) La tarjeta de una madre sin medición muestra la suma de
  sus subparcelas activas y la etiqueta lo dice («Superficie total (suma de subparcelas)»). (2) Las parcelas inactivas ya no
  suman ni en la madre ni en el total de la localidad (reorganizar es inactivar y crear otra: contarlas duplicaba); la tarjeta
  de la inactiva sigue mostrando su propia medición. (3) Los errores `inmuebles.<n>.<campo>` del servidor se reparten a cada
  fila del editor de inmuebles y la porción acepta solo 2 decimales (`paso 0.01`). (4) `GET /parcelas/catalogos` incluye ahora
  los tipos de parcela (con `activo`, por nombre, y la siembra perezosa de la lista sugerida), así que quien solo tiene
  `parcelas.parcelas.ver` y `.crear` ya puede registrar parcelas; el tipo inactivo que la parcela tiene se conserva. (5) La
  ficha de una parcela inactiva no ofrece «Agregar subparcela»; si la madre de la dirección no se puede usar se avisa y se
  quita, y si falla la carga de la lista no se toca. (6) El selector de madre va en orden de árbol (`ordenarComoArbol`).
- **2026-11-23 — Parcelas PA-1c: segunda ronda de correcciones.** (1) El error de una fila de inmuebles se busca con el
  índice que el servidor vio (`indiceEnviado`: solo cuentan las filas con inmueble) y no con el de la pantalla. (2) La ficha
  trae el árbol activo completo de su localidad y de ahí sale la suma de subparcelas (a toda profundidad) de la parcela y de
  sus tarjetas de subparcelas, con la misma etiqueta que la lista. (3) Con texto de búsqueda el árbol llega incompleto: ni las
  madres ni la localidad muestran sumas (aviso en la lista); sin texto, como antes. Decisión: cálculo en el cliente sobre el
  árbol completo en vez de un campo nuevo del servidor; si el árbol de una localidad crece mucho, mover la suma al servidor.
- **2026-11-23**: VCJ-0d (Ventas y caja, paso 0d). **A-9:** únicos `core.empresas (id, cuenta_id)`, `core.archivos (id, empresa_id)`
  (migración core `0037`) y `bancos.movimientos (id, empresa_id)` (Bancos `0040`), para las llaves compuestas de Ventas.
  **A-10:** permiso `empresas.nit.corregir`; `ActualizarEmpresa` audita todo cambio de NIT (`empresas.empresas:corregir`, con el
  registro de antes más `nitNuevo`), y quitar o reemplazar el NIT exige el permiso y un motivo (`motivoDelNit` en el cuerpo del
  PUT). Agregar un NIT a una empresa sin NIT no pide nada, pero también queda en la auditoría. No se dio el permiso a quien ya
  tenía `empresas.editar`: se asigna a mano (el acceso total lo recibe). **Inscrita (§3.9):** `estaInscrita` y
  `situacionDeInscripcion` en `core/compartido/dominio/inscripcion-fiscal.ts` (regla pura; `CF` no cuenta). Quien la use leerá
  el historial de `libro_de_compras.datos_fiscales_de_empresa` con `usaTablasDe` (lo hace VCJ-1).
- **2026-11-23**: VCJ-0d, correcciones de la revisión. `RepositorioEmpresas.buscarEnCuenta` bloquea la fila (`for no key update`: serializa a dos editores sin chocar con el `for key share` de las inserciones con llave foránea a la empresa; el acceso a la empresa se valida antes de bloquear): ya no se
  puede deshacer una corrección de NIT con una edición simultánea sin permiso, motivo ni rastro (prueba de concurrencia). Las pruebas de API del NIT ahora dan al editor acceso a las empresas que crean (antes daban 404).
  **Orden de unión:** Bancos `0040` se regeneró sobre la `0039` de VC-0b (`prevId` 9fc19450…, `when` posterior); **VC-0b (`0039`) se une antes que VCJ-0d**: sin ella `0040` no encadena (en esta rama `drizzle-kit` solo cuadra con la `0039` presente). Se agrega el paso VCJ-0e (cliente de Empresas con el motivo del NIT).
- **2026-11-24**: AF-10 y AFI-7 (servidor de Activos fijos), reportes de §13. Permisos `activos-fijos.reportes.ver` y `.exportar`; diez reportes en
  `GET /activos-fijos/reportes/<reporte>` y `…/exportar` (registro, depreciación del período, cuadro fiscal y contable con el activo neto contable
  del cierre del año anterior para el ISO y la cuota fiscal de ociosos aparte, por localidad y responsable, movimientos, totalmente depreciados,
  obras, existencias de bienes de uso, en bodega o sin asignar y responsiva). Los de corte exigen un mes cerrado (422). Nueva configuración
  `activos-fijos.bodega.meses_de_aviso` (6) y hallazgo `bodega_antigua` en la revisión del cierre. Sin migración. Detalle en
  `docs/modulos/diseno-activos-fijos.md` (notas de AF-10).
  Corrección de la revisión: al corte las divisiones del mes siguiente no cuentan (ni el activo nuevo), el estado se deduce al corte (no el de hoy)
  y un corte anterior al primer mes cerrado da 422 (`reporte_corte_anterior_al_primer_cierre`); el ISO queda en `null` si diciembre es anterior al primer cierre.
  Segunda corrección de la revisión: la depreciación fiscal del año del cuadro es el total deducible (V-4) y la cuota de los ociosos va aparte como «de la cual»; los bienes de control salen con valor en libros 0 en bodega, existencias y revisión; y el mes de la carga inicial vale como corte (y para el ISO del primer año) cuando es el anterior al primer cierre.
  Tercera corrección: «En bodega o sin asignar» y el hallazgo `bodega_antigua` cuentan desde que el bien quedó disponible (la fila de alta usa `greatest(fecha, inicio de uso)`), no desde la adquisición.
- **2026-11-24 — AF-10c y AFI-7c (cliente de Activos fijos):** sección Reportes del menú con nueve reportes de una sola página
  genérica (`ReporteDeActivos.vue`, armada por definiciones en `composables/reportes/definiciones.ts`; cada reporte convierte su
  respuesta en tablas con `armado-de-*.ts`, puro y con pruebas) y la **responsiva por responsable** con hoja imprimible por persona
  (`ResponsivaPorResponsable.vue`, una hoja por página al imprimir, con firmas de quien entrega y quien recibe). Filtros: cortes y
  meses solo de meses cerrados, clases y localidades por nombre; cada pantalla imprime (encabezado con empresa y filtros) y exporta
  a Excel con el mismo filtro. Sin dependencias nuevas. Pendiente: etiquetas y actas (otros pasos).
- **2026-11-23 — VC-0d (servidor) hecho: piezas del PDF y foliación genérica en `core/impresion/pdf`.** Se mudaron con
  `git mv` `pincel-del-pdf`, `monto-del-pdf`, `texto-para-el-pdf` (y su prueba); `tabla-del-pdf` quedó genérica
  (`ColumnaDeTabla<F, M>`: cada columna dice cómo leer su texto o monto) y las columnas del libro de compras
  pasaron a `libro-de-compras/infraestructura/pdf/columnas-de-la-tabla.ts`. La paginación con «Vienen»/«Van» y
  `foliosQueGasta` son ahora `paginarConSubtotales` (core, con su prueba); `paginarLibro` de compras es un envoltorio
  con las mismas firmas. El PDF del libro de compras no cambia (sus pruebas pasan sin tocarse). Libro de ventas (LV-5)
  ya puede emitir con folios sin importar a compras.
  Corrección de la revisión: también subieron a `core/impresion/pdf/hoja-con-folio.ts` el tamaño de hoja, el cálculo del
  folio por hoja, el sello «Folio N» / «BORRADOR — sin folio» y el pie «Hoja N de M» (sin cambiar los bytes del PDF), y se
  agregó una prueba de caracterización de la tabla con un pincel doble (columnas de ambos libros, Vienen/Van/Total,
  ceros omitidos en filas y visibles en subtotales).
- **2026-11-23 — LV-1 (servidor) hecho: esqueleto del módulo `libro-de-ventas`.** Módulo generado con
  `dependeDe: ['libro-de-compras']` (trae Terceros). Migraciones `0000_conceptos_de_ingreso` (esquema y tabla, del
  generador) y `0001_lv1_conceptos_y_datos_de_cliente` (clave de sistema, único por nombre normalizado, `check`s, llave
  `(id, empresa_id)`, tabla `datos_fiscales_de_cliente` por cuenta con llave compuesta a `terceros.clientes` y la
  auditoría permanente de `libro-de-ventas.documentos` y `.retenciones` con el motivo corregido). Conceptos de ingreso
  (recurso generado, con semilla perezosa de cuatro conceptos —uno de sistema, `venta_de_activo_fijo`, que no se edita,
  inactiva ni elimina—, eliminar con auditoría y Excel). Datos fiscales de cliente: escucha de
  `terceros.cliente_guardado`, sección `libro-de-ventas` validada por campo, auditoría `corregir` al cambiar y
  `GET /api/libro-de-ventas/clientes/:clienteId/datos-fiscales` (`terceros.ver`). Configuración declarada: las tres
  `ict.*`, `pequeno_contribuyente.limites_anuales`, `destino.consumidor_final` y `anticipos.tratamiento` (las de la
  tarjeta se declaran en CXC-5). Pruebas de tablas (RLS, `check`s, llave compuesta, auditoría permanente), dominio, casos
  de uso, módulo/configuración y API (permisos, aislamiento entre cuentas, módulo apagado). Pendiente: el eliminar del
  concepto revisa «líneas de documentos» recién en LV-2 (`enUso` devuelve falso mientras no exista la tabla); el cliente
  generado de conceptos de ingreso (lista y ventana) ya está; LV-1c le suma el eliminar y la sección «Datos fiscales
  (ventas)» de Clientes.
- **2026-11-23 — LV-1: corrección de la semilla de conceptos de ingreso.** El concepto de sistema
  `venta_de_activo_fijo` ya no depende de que alguien liste primero: `AsegurarConceptosDeSistema` lo deja en la empresa
  al crear o importar (que no exigen `.ver`) y al listar con el catálogo ya sembrado. Si la empresa traía un concepto
  manual con ese nombre normalizado, este cede el nombre y pasa a «… (manual)». La lista sugerida sigue sembrándose solo
  con el catálogo vacío. Pruebas: casos de uso (crear antes de listar, renombrado) y API (crear antes de abrir; datos
  heredados).
- **2026-11-23 — LV-2 (servidor) hecho: documentos de venta y sus líneas (registrar, anular, eliminar).** Migración
  `0002_lv2_documentos_y_lineas` de `libro-de-ventas`: `documentos` (receptor, régimen del mes copiado, totales por
  columna del libro, nota que corrige una factura del libro o del sistema anterior, destino, anulación completa, moneda
  en quetzales con las columnas de Multimoneda) y `lineas_de_documento` (clase fiscal; solo la gravada lleva IVA), con
  RLS por empresa, llaves compuestas (cliente por cuenta; factura corregida, localidad y concepto por empresa) y los
  `check` de la forma. Casos de uso `RegistrarDocumentoDeVenta`, `AnularDocumentoDeVenta`, `EliminarDocumentoDeVenta`,
  `ListarDocumentosDeVenta`, `ObtenerDocumentoDeVenta` y la orden `libro-de-ventas.marcar_procesado`; el armado fiscal es
  dominio puro (`armarDocumentoDeVenta`). Reglas de §7.1 y §7.2 con la validación del contador: régimen **del mes del
  documento** (con `for share` del historial), `regimen_derogado` (régimen o familia derogados desde la variable
  `libro-de-compras.regimenes.fecha_de_derogacion`; antes vale como histórico), fecha de inicio (rechazo y aviso de mes
  incompleto), período declarado (rechazo con el control encendido, aviso apagado; lee `libro_de_compras.periodos`), notas
  (factura del libro o del sistema anterior, mismo cliente, tope de total e IVA con las notas de débito, plazo de dos
  meses con aviso, `nota_sobre_factura_especial`, aviso de la nota de abono sin IVA), factura especial recibida con aviso
  de empresa inscrita, plazo de anulación en la SAT (vencimiento de la declaración corrido al día hábil, solo aviso) y
  avisos a la cartera (`documento_por_anular` / `_por_eliminar`, `cuentas-por-cobrar.recibir_documento`; sin escucha
  todavía, la cartera llega en CXC-1). Contratos nuevos `core/contratos/libro-de-ventas.contratos.ts` y
  `cuentas-por-cobrar.contratos.ts`. Auditoría `anular` y `eliminar` con la ficha anterior (recurso permanente de la
  `0001`). El eliminar de conceptos de ingreso ya revisa las líneas (`enUso`). Pruebas: dominio, casos de uso con dobles,
  tablas (RLS, `check`s, únicos, llaves) y API (registro, consultas, permisos, aislamiento, régimen del mes, fecha de
  inicio, períodos declarados, notas, cartera falsa). Decisiones de LV-2 en `docs/modulos/libro-de-ventas.md`.
  Pendiente: las retenciones esperadas, el ajuste proporcional por nota de crédito y la comprobación de «constancias» al
  eliminar llegan en LV-3; la bandeja (`dte_emitido_id`, el origen `bandeja_sat` y «anulado en la SAT») en LV-4; las
  pantallas en LV-2c.
- **2026-11-23 — LV-2: correcciones de la revisión.** (1) El IVA de un documento sale de su **familia**, no del régimen
  del mes (`cobraIva({ regimen, tipo, tipoDeLaFactura })`): llevan IVA la factura, la cambiaria y la especial; no la
  de pequeño contribuyente, agropecuario o primario, el recibo ni la nota de abono. Un tipo que no corresponde al
  régimen solo avisa y respeta el IVA del DTE. (2) La nota de crédito o de débito hereda el tratamiento de la factura
  del libro que corrige; si la factura es del sistema anterior (no se conoce su familia) se usa el régimen del mes
  (pendiente de validar con `contador-guatemala`). (3) La nota de crédito que agota el total de la factura tolera hasta
  Q0.05 de IVA de más por el redondeo de cada documento; si no agota el total, el tope del IVA es exacto. (4) Un cliente
  con NIT `CF` se factura como consumidor final por omisión (tipo `cf`), también con solo `tipoDeIdentificacion: 'cf'`
  o `nitReceptor: 'CF'`. Con pruebas de dominio y de API.
- **2026-11-23 — LV-2: segunda ronda de correcciones.** (1) La nota sobre una factura del **sistema anterior** ya no
  toma el IVA del régimen del mes de la nota: manda el IVA del DTE (`ivaDelDte`; con aviso si no concuerda con el
  régimen de la empresa en el mes de la factura); sin él, decide el régimen del historial en `facturaAnterior.fecha`
  (solo el general carga IVA, `ContextoDelArmado.regimenDeLaFacturaAnterior`); sin historial de ese mes se usa el de la
  nota con aviso (`tratamientoDeLaNotaSobreFacturaAnterior`; ver la corrección del 2026-11-24: sin historial se pide
  el IVA). (2) y (3) El tope de las notas de crédito es una sola regla (`dominio/tope-de-notas.ts`,
  `medirElTopeDeNotasDeCredito`) que comparten registrar una nota y anular o eliminar una nota de débito: dos topes
  absolutos e independientes (total acumulado ≤ total de la factura más sus notas de débito; IVA acumulado ≤ su IVA más
  `max(Q0.05, Q0.01 por nota de crédito vigente, contando la nueva)`); no hay tope proporcional. Validado por el
  contador el 2026-11-24.
- **2026-11-24 — Libro de ventas: dictamen del contador y correcciones de la revisión (servidor).** (1) Dictamen:
  los dos topes absolutos y la tolerancia son correctos (el libro refleja el DTE tal como se emitió, Ley del IVA art. 37;
  la tolerancia del registro cuenta líneas y la del tope cuenta notas, no se unifican sin criterio); la nota de crédito
  que pasa del total se bloquea con el mensaje de anular el DTE en la SAT y consultar al contador. (2) **Número y
  autorización FEL**: los ocupan lo vigente y lo anulado en la SAT; lo anulado por `error_de_captura` o
  `no_corresponde_a_la_empresa` es un registro interno equivocado y no los ocupa (e8a32cee se conserva). Diseño,
  `libro-de-ventas.md` y el TSDoc de `AnularDocumentoDeVenta` corregidos. Al volver a registrar un DTE con un registro
  anulado por error interno sale el aviso «confirme en la Agencia Virtual que sigue vigente». **Regla para LV-3 y
  `arquitecto-de-datos`:** el libro y los reportes para la SAT filtran `estado = 'vigente' or causa_de_anulacion =
  'fel_anulada_en_la_sat'`. (3) **IVA de la nota sobre factura anterior** (respuesta del usuario): sin IVA en el DTE y sin
  historial del mes de la factura ya no se presume el régimen de la nota: se rechaza con `iva_de_la_nota_requerido` y se
  pide el IVA (0 es válido). La nota de abono nunca carga IVA (b18b640d) y la fecha de la SAT al anular es obligatoria
  en el servidor. (4) Prueba inestable de `documentos-restricciones.prueba.ts` arreglada (cada inserción se espera por
  turno). **Pendiente del usuario:** si `no_corresponde_a_la_empresa` libera el número (hoy sí, con aviso), cómo
  anular una factura de papel anulada en el talonario, si el aviso de nuevo registro exige confirmar, y a futuro (LV-4)
  cruzar con la bandeja de DTE emitidos.
- **2026-11-24 — Libro de ventas: IVA de la nota pedido en el formulario (cliente).** Si el servidor responde
  `iva_de_la_nota_requerido`, el formulario muestra «IVA que dice la nota» dentro del bloque de la factura anterior
  (con ayuda «escriba 0 si no lleva»), lo vuelve obligatorio (`pendientesDelIvaDeLaNota`) y esconde el mismo campo de
  «Más datos». El aviso de nuevo registro llega por los avisos del servidor, sin cambios en el cliente.
- **2026-11-23 — LV-1c y LV-2c (cliente de Libro de ventas) hechos.** (1) **Clientes recibe secciones de otros módulos**
  como Proveedores: `DondeSeAporta` suma `'cliente'`; el formulario en página, la ventana del papel y la ficha de
  Clientes muestran las secciones activas y las envían en `secciones` (alta y edición; `asignarCliente` las acepta).
  (2) **«Datos fiscales (ventas)»** (`SeccionFiscalDeCliente` y su ficha): agente de retención del IVA (por nombre),
  exporta productos agropecuarios, retiene ISR y retiene IVA a pequeños contribuyentes; lo que no cabe se apaga solo
  (sin agente no hay retención de pequeño contribuyente; solo un exportador exporta) y una nota explica qué se
  propondrá al vender sin calcular nada en el cliente. (3) **Conceptos de ingreso** completos: orden por nombre,
  inactivar/reactivar y eliminar con confirmación, concepto de sistema solo lectura. (4) **Documentos de venta**: lista
  con filtros (período, cliente, tipo, destino, estado, búsqueda) y páginas; formulario en página con líneas (concepto,
  total con IVA, clase fiscal), receptor, FEL, nota con la factura que corrige (o factura anterior), destino si hay
  cartera, «Registrar y seguir con otro» y aviso al salir con cambios; ficha con totales por columna, líneas, notas,
  anular (causa y motivo) y eliminar según `puedeAnular`/`puedeEliminar` del servidor. Los motivos de rechazo del
  servidor quedan a la vista con foco. Pruebas de cliente: lógica pura de datos fiscales, filtros, líneas, edición,
  baja, detalles y avisos. **Pendientes:** la etiqueta «Con retención» y las retenciones en la ficha llegan con LV-3
  (el servidor aún no las envía); localidad del DTE y IVA calculado en vivo no se ofrecen (no hay endpoint de vista
  previa en LV-2); probar de punta a punta en el navegador (`pruebas-qa`).
- **2026-11-23 — Correcciones de la revisión de LV-1c y LV-2c.** (1) **Notas a consumidor final**: la lista del
  servidor acepta `sinCliente=true` (`cliente_id is null`, combinable con `texto`, `estado`, etc.); el selector de
  «Factura que corrige» ya no exige cliente: sin cliente busca las facturas de consumidor final. (2) **Búsqueda de la
  factura**: campo «Buscar la factura» por serie o número (en el servidor, con espera de 300 ms), 50 por búsqueda con
  aviso si hay más, conserva la factura ya elegida, y un fallo de lectura se dice (con «Reintentar») en vez de pasar
  por «sin facturas». (3) **Anular con la causa «Se anuló en la SAT»** pide la fecha del DTE (hoy por omisión, entre la
  emisión y hoy) y la envía como `fechaDeAnulacion`; el error sale en su campo. Pruebas: `busqueda-de-facturas`,
  `reglas-de-baja-de-documento` y la API de consultas (`sinCliente`).
- **2026-11-23 — Segunda ronda de correcciones de LV-1c y LV-2c.** (1) La fecha de la SAT al anular ya no empieza en
  hoy: la ventana la abre vacía y obliga a escribirla (una fecha de hoy por descuido viajaba en `documento_anulado`
  hacia el reverso contable). (2) La búsqueda de documentos (lista y selector de «Factura que corrige») también
  compara `serie-numero` (`concat_ws('-', serie, numero)`), así «A-123» encuentra la factura como se muestra. Pruebas:
  `reglas-de-baja-de-documento` y la API de consultas («LISTA-2»).
- **2026-11-24 — Libro de ventas (servidor): correcciones de la revisión del IVA de la nota y del mensaje del tope.**
  (1) La nota sobre una factura del sistema anterior sin IVA del DTE ya no presume el régimen de la fila base del
  historial (`vigente_desde` nulo, «rige desde el inicio»): para meses anteriores a la fecha de inicio de la empresa
  solo cuenta una vigencia con fecha (`regimenConVigenciaEn`); sin ella se pide el IVA de la nota (0 es válido,
  `iva_de_la_nota_requerido`). Prueba de API del rechazo y del registro con IVA 0. (2) `NotaExcedeLaFactura` dice ahora
  qué hacer («anúlelo en la SAT dentro del plazo y emita el correcto; consulte a su contador») y la anulación de una
  nota de débito que sostiene notas de crédito tiene su propio texto; con pruebas. **Pendiente del usuario (pregunta 4
  del contador):** ¿se mantiene el bloqueo de la nota que pasa del total o se registra con aviso fuerte y un motivo?
  Quedan también las preguntas 1 a 3 del dictamen (liberar `no_corresponde_a_la_empresa`, texto de la causa para el
  talonario y aviso que solo informa o exige confirmar).

- **2026-11-23 (CT-0e y CT-0f, Contabilidad)**:
  - CT-0e (Empresas, sin migración): avisos `empresas.carga_por_cerrar` y `empresas.carga_por_reabrir`
    (`{ empresaId, fechaDeInicio }`) declarados en `core/contratos/empresas.contratos.ts`. Puerto nuevo `AvisosDeLaCarga`
    (`empresas/aplicacion/puertos/avisos-de-empresa.ts`), implementado por `AvisosDeEmpresaEnMediador`. `CerrarCargaInicial`
    avisa después de guardar el cierre y antes de auditar, y `ReabrirCargaInicial` después de guardar la reapertura, los dos
    dentro de la transacción, con el operador de la empresa de la carga: un error del que escucha deshace todo (veto del
    período cerrado). Pruebas unitarias (`avisos-de-la-carga.prueba.ts`) y de API
    (`pruebas-api/empresas-avisos-de-la-carga.api.prueba.ts`). Nadie escucha todavía: Contabilidad lo hará en CT-6.
  - CT-0f (documentación): `diseno-cp5-reportes.md` §2.3 corregido: un documento eliminado sí estaba provisionado y
    eliminarlo cancela su partida. Corregido en la revisión: eliminar un documento sí cambia el saldo neto y el total de
    los cortes pasados; hoy solo se elimina un documento no autorizado y con el Libro de compras abierto, y «período
    contable abierto» es regla futura con Contabilidad. Leyenda nueva en `LEYENDAS_DE_SALDOS` («Un documento eliminado
    después del corte ya no aparece…»), por validar con el contador. La prueba de API de CT-0e no se pudo correr aquí
    (ECONNRESET a PostgreSQL :5433 desde el entorno del agente): correrla antes de unir.

- **2026-11-23 (CT-1, Contabilidad: esqueleto, inicio y nomenclatura)**:
  - Módulo `contabilidad` (`dependeDe: ['terceros']`) creado con el generador y registrado en `modulos/indice.ts`; la
    cuenta salió de `generador/definiciones/contabilidad/cuenta.ts` y se completó a mano (el cliente generado se quitó:
    las pantallas son de CT-1c). Migraciones `0000_ct1_cuentas_e_inicios` (tablas `inicios` y `cuentas`, RLS por empresa,
    únicos, `check`, árbol con llave compuesta) y `0001_ct1_hoja_de_detalle_y_auditoria` (disparador
    `cuentas_hoja_de_detalle` y auditoría permanente de `contabilidad.cuentas` y `contabilidad.inicio`).
  - Dominio: `MascaraDeCuentas`, `Cuenta` (la cuenta superior y el nivel salen del código; rubros completos de §5.2 en
    `rubros.ts`), `InicioContable`. Casos de uso: `GuardarInicio` y `ObtenerInicio`; `CrearCuenta`, `ActualizarCuenta`
    (inactivar y reactivar con auditoría), `EliminarCuenta` (auditoría `eliminar`), `ListarCuentas` y `ObtenerCuenta`. API:
    `GET/PUT /contabilidad/inicio` y `/contabilidad/cuentas` con Excel (exportar, plantilla e importar todo o nada). La
    carga inicial se consulta por el mediador (`empresas.obtener_carga_inicial`).
  - Decisiones: `activo` en vez de `activa`; el código de una cuenta no cambia; `corriente` no nulo; `moneda_codigo`
    (`char(3)`, FK a `core.monedas`) solo como columna; lo que revisa tablas que aún no existen (saldo cero, enlaces,
    líneas, partidas contabilizadas) queda para CT-2 y CT-3. Detalle en `diseno-contabilidad.md` §5.2. Sin plantillas
    (CT-1p espera la del contador).
  - Pruebas: 101 de Contabilidad (dominio, casos de uso, tablas y disparador contra PostgreSQL, API de inicio y de
    cuentas con Excel) y 80 de seguridad y registro de módulos. Nota del entorno: desde el entorno del agente el puerto
    publicado :5433 responde `ECONNRESET`; las pruebas se corrieron en un contenedor que comparte la red de la base de
    desarrollo (`docker run --network container:arrancar-dev-postgres-1 …` con un reenviador :5433 a :5432).
  - Corrección de la revisión de CT-1 (migración `0002_bloqueo_del_padre_en_hoja_de_detalle`): (1) `GuardarInicio` solo
    valida la fecha y el caso contra la carga al crear el inicio o cuando cambian; los firmantes se cambian siempre.
    (2) El disparador `cuentas_hoja_de_detalle` bloquea la cuenta superior (`FOR SHARE`) antes de revisar si es de detalle
    (prueba con dos conexiones). (3) `RepositorioInicios.obtener(bloqueo)`: `exclusivo` al guardar el inicio y
    `compartido` al crear cuentas, para que una máscara nueva y la primera cuenta no se crucen sin verse. Pendiente de
    decisión: qué pasa con `inicios.fecha` cuando la empresa cambia su fecha de inicio (hoy queda distinta sin aviso y
    solo se detecta al cambiar la fecha del inicio; opciones: vetar el cambio o avisar por el mediador).
  - Segunda corrección de la revisión de CT-1: la regla «`tipo` igual al del padre» tenía la misma carrera. `ActualizarCuenta`
    lee la cuenta con `buscarParaCambiar` (`FOR NO KEY UPDATE`) antes de `tieneHijas`, y al crear se lee al padre con
    `buscarPorCodigoParaCompartir` (`FOR SHARE`), que choca con el bloqueo del otro lado. Pruebas con dos conexiones.
- **2026-11-23 (CT-2, Contabilidad: enlaces de roles y llaves)**:
  - Tabla `contabilidad.enlaces` (migración `0003_ct2_enlaces`: RLS por empresa, único `(empresa_id, rol, coalesce(llave, ''))`,
    llave compuesta con la cuenta, `check` del rol y de la llave) y `0004_ct2_auditoria_permanente_de_enlaces` (`--custom`).
    Catálogo de roles con metadatos en `dominio/roles-de-enlace.ts`; entidad `Enlace` (cuenta de detalle y activa, llave solo
    en roles que la llevan).
  - Casos de uso: `ListarEnlaces` (roles de los módulos activos), `ListarLlavesDeEnlace`, `GuardarEnlace` (crea o cambia la
    cuenta; audita `corregir`; marca de control la cuenta de un rol de auxiliar), `QuitarEnlace` (audita `quitar`) y las dos
    piezas del Excel. API `GET/PUT/DELETE /contabilidad/enlaces…` con Excel y permisos `ver`, `editar`, `importar`, `exportar`.
  - Pregunta `contabilidad.llaves_de_enlace` respondida por Bancos (cuentas y conceptos), Libro de compras (reglas de
    retención y conceptos de gasto) y Cuentas por pagar (categorías de proveedor). Los nombres de las reglas pasaron a
    `dominio/nombres-de-reglas-de-retencion.ts` (los usa también el Excel de retenciones).
  - Se cerró lo de CT-1 sobre enlaces: una cuenta enlazada no se inactiva ni se vuelve de mayor (`cuenta_con_enlaces`).
    Detalle y decisiones en `diseno-contabilidad.md` §5.3.
  - Pruebas: 47 nuevas (dominio y catálogo, casos de uso, tabla contra PostgreSQL, API con Excel y permisos, y las tres
    respuestas); 369 en las carpetas tocadas, en verde. Nota del entorno: el puerto :5433 sigue respondiendo `ECONNRESET`
    al agente; las pruebas se corrieron en un contenedor propio con `SERVIDOR` de `nombres-de-bases.ts` apuntando a su
    puerto, cambio local que no se confirmó.
- **2026-11-23 (CT-2, segunda ronda de correcciones)**:
  - `QuitarEnlace` lee el enlace con `for update` por id (`buscarParaQuitar`): si otra transacción lo cambia o lo quita, espera
    y audita lo que de verdad borra (antes podía dejar `anterior` viejo o un segundo `quitar` falso). Pruebas de dos
    conexiones en `enlace-concurrente.prueba.ts` (cambio de cuenta contra quitar; dos quitar a la vez; ambas fallan sin el cambio).
  - `retencion_por_pagar` es rol de auxiliar (§5.3 y prueba del conjunto): el dictamen del contador
    (`dictamen-contabilidad-2026-11-18.md` §8: «Retenciones por pagar: mayor = constancias pendientes»; cuentas de control) y §4.4
    (Cuentas por pagar responde las retenciones pendientes de saldo inicial) la ponen entre las cuentas que cuadran con un auxiliar.
    Decisión del programador con ese dictamen ya vigente: no se pudo consultar de nuevo a `contador-guatemala` desde este paso.
    **Pendiente para el contador:** si `iva_credito_fiscal` (cuadra con el libro) y los puentes
    (`puente_compras_de_activos`, `puente_de_apertura`), que el §8 de su dictamen también cuadra, deben ser de control.
- **2026-11-23 (CT-2, correcciones de la revisión)**:
  - `GuardarEnlace` lee la cuenta con `for no key update` (`buscarParaCambiar`): quien la renombra o inactiva espera y ya no
    se pierde su cambio ni queda un enlace a una cuenta inactiva. Prueba de dos conexiones en
    `infraestructura/persistencia/enlace-concurrente.prueba.ts`.
  - Importar enlaces rechaza en su fila el par rol + llave repetido dentro del archivo (gana la última sin aviso era un
    error de datos): gancho opcional `revisarLote` del motor de intercambio (sin estado entre solicitudes), con pruebas
    unitarias y de API.
  - `saldos_por_regularizar` es rol de auxiliar (§5.3 y prueba del conjunto). Pendiente: que `contador-guatemala` valide la
    lista de auxiliares, incluido si `retencion_por_pagar` lo es por las retenciones pendientes de saldo inicial (§4.4);
    por ahora no lo es.
  - Entorno: el puerto :5433 sigue sin responder al agente; las pruebas corrieron en un contenedor propio (ya borrado).
- **2026-11-23 (CT-1c y CT-2c, Contabilidad: pantallas de Inicio, Nomenclatura y Enlaces contables)**:
  - Tres pantallas de Administración en `cliente/src/modulos/contabilidad/`: **Inicio de la contabilidad** (caso con su
    explicación, fecha, máscara con ejemplo del código, firmantes; la máscara queda fija si ya hay cuentas; cambiar fecha o caso
    pide confirmación), **Nomenclatura** (árbol plegable con búsqueda por código o nombre sin tildes, ver u ocultar inactivas,
    abrir y plegar todo, «agregar cuenta inferior» con el código siguiente propuesto y naturaleza y tipo heredados, ventana
    `CamposDeCuenta` que muestra solo lo que aplica a la cuenta, eliminar con confirmación, Excel de importar y exportar) y
    **Enlaces contables** (roles agrupados por módulo, resumen de lo que falta con interruptor «solo lo que falta», un selector
    de cuenta por fila que guarda al instante, confirmación al cambiar o quitar, enlaces huérfanos señalados, Excel).
  - Sin vista previa del caso b (de CT-6). El campo «plantilla» del inicio no se edita aún: se conserva lo guardado hasta CT-1p.
  - Quitar la marca de «cuenta de control» a una cuenta que es la de un rol de auxiliar pide confirmación con los roles afectados
    (el aviso al desmarcar que dejó pendiente CT-2).
  - Lógica pura con pruebas (37 en el módulo): máscara y código propuesto, árbol y filtro, filas y faltantes de enlaces, inicio.
    Sin cambios en el servidor.
  - Pendiente de cliente: la lista de cuentas se trae completa (sin paginar); está bien hasta unos miles de cuentas.
  - **Correcciones de la revisión (2026-11-23)**: (1) la Nomenclatura ya no pide `inicio.ver`: nuevo `GET /contabilidad/cuentas/mascara`
    (`cuentas.ver`) devuelve `{ mascara }`, nulo si no se ha iniciado; el árbol carga con solo ver cuentas. (2) Un fallo al cargar
    (500, red) ya no se confunde con «sin iniciar»: Inicio y Nomenclatura muestran un estado de error con «Reintentar» y sin
    formulario editable (así no se pisa lo guardado). (3) Un rol con llave sin cuenta general y sin registros conocidos cuenta como
    faltante. (4) El catálogo de roles trae `opcional` (hoy solo `iva_no_acreditable`): no cuenta como faltante y la tarjeta explica
    que sin cuenta va al costo de la línea. (5) Si fallan las llaves de un rol, se distinguen de «ninguna»: se avisa y no se marca
    ningún enlace como huérfano. Pruebas: cliente 29 → 37 en el módulo, servidor con casos de máscara y `opcional`.
  - **Segunda corrección (2026-11-23)**: (1) Enlaces usa `marcarFalloDeCarga`: un fallo al cargar muestra un estado de error con
    «Reintentar», sin el resumen de faltantes ni «Todos los roles tienen su cuenta». (2) Un rol con llave sin cuenta general falta
    si no se conocen sus registros (`null`) o si ningún registro conocido tiene enlace: un enlace huérfano no cubre el rol y un
    enlace en un solo registro sin conocer los demás sigue faltando, así «solo lo que falta» no lo oculta. (3) «Quitar el enlace»
    explica la consecuencia real (`consecuenciaDeQuitar`, función pura): opcional va al costo de cada línea, con cuenta general
    el registro pasa a usarla, sin respaldo queda por contabilizar con error. Pruebas del módulo: 37 → 42.
- **2026-11-24 (Contabilidad, servidor: retenciones de apertura)**: el usuario eligió la opción A. Rol nuevo
  `retenciones_de_apertura` (Cuentas por pagar; de balance, sin auxiliar, sin llave; obligatorio de enlazar al principio, corregido abajo) en el contrato,
  en el catálogo de roles, en el CHECK `enlaces_rol_valido` (migración 0003 y snapshots, sin cambiar sus id) y en §5.3. Queda
  fijado para CT-3: el cierre da `pide_motivo` mientras tenga saldo y Cuentas por pagar responde `retenciones_por_practicar`
  solo con `proposito = apertura`; hoy nadie responde `saldos_de_auxiliares` ni hay cierre contable. Los dos hallazgos de
  `edicion-de-enlaces.ts` son del cliente y no se tocaron aquí.
- **2026-11-24 (Contabilidad, cliente: Enlaces)**: (1) `sinElegirSegunOperacion` y `totalSegunOperacionSinElegir` reciben las
  llaves: un rol «según la operación» con llave y sin cuenta general queda «sin elegir» si no se pudo traer la lista de
  registros o si queda alguno activo sin enlace (un huérfano no cubre), sin sumarlo a los faltantes obligatorios; así
  `retencion_por_pagar` con un enlace solo en la regla r1 ya no sale en verde ni se oculta con «solo lo que falta».
  (2) `consecuenciaDeQuitar` cubre el registro sin cuenta general: lo de ese registro queda por contabilizar con error y los
  demás siguen igual. El rol `retenciones_de_apertura` llega por la API y es obligatorio de enlazar; no requirió código propio.
  Cuatro pruebas nuevas en el archivo (29 en total).
- **2026-11-24 (Contabilidad, servidor: corrección de `retenciones_de_apertura`)**: el rol era obligatorio de enlazar sin que lo
  decidiera el usuario ni lo validara el contador; contradecía a `retencion_por_pagar` y el criterio de no asumir agente
  retenedor (una empresa que nunca retuvo veía un faltante imposible de resolver). Ahora es `segunOperacion` (se exige al llegar
  el primer hecho). Prueba de `enlace.prueba.ts` ajustada y §5.3 corregida.
- **2026-11-24**: VCJ-0d, cliente. La ventana de empresas pide el motivo al quitar o cambiar un NIT existente (no al agregarlo por primera vez) y manda `motivoDelNit`; sin `empresas.nit.corregir` el campo NIT queda de solo lectura con la explicación. El 400 `motivo_del_cambio_de_nit_requerido` se marca en el campo del motivo y el 403 sale como aviso. Pruebas en `edicion-de-empresa.prueba.ts`.
- **2026-11-23 (CC-11, QA de Caja chica):** recorrido en el navegador (escritorio y celular, claro y oscuro, impresión y Excel) de abrir con
  cheque no negociable, factura desde la ficha, factura con retención (bandeja; asignada con permiso y motivo), vale sobre el tope, reponer
  con desglose en Bancos, arqueo con faltante, custodio que repone (aviso), usuario sin el fondo asignado, bancarización con un cheque de
  Cuentas por pagar y una factura de caja chica del mismo proveedor, vales provisionales, anular reposición y arqueo, cerrar, accesos y
  los reportes CC-R1 a CC-R5; todo cuadra a mano (informe `docs/modulos/informe-qa-caja-chica-2026-11-23.md`). Errores: (media) se puede
  anular el gasto sin factura de un vale liquidado, o su factura desde el libro, y el vale deja de cuadrar (dos `it.fails`); (baja) el acta
  de arqueo imprime el uuid de quien arqueó (`it.fails`), la ficha repite cinco avisos si el fondo no se ve, el mensaje de un monto negativo
  habla de decimales, la etiqueta del aviso de bancarización («Caja chica, A-1»). Corregidos: la ficha de un fondo cerrado ya no ofrece
  «Asignar con retención» y «Cheque Cheque 3» del reporte de reposiciones. Prueba nueva de la bancarización compartida (cheque de Cuentas
  por pagar más factura de caja chica). Observaciones para decidir: tope por comprobante mayor que el monto del fondo y rótulo del faltante.
  **Corrección posterior:** el error medio ya no existe: el anulador compartido rechaza (`comprobante_de_un_vale_no_se_anula`, 422) el comprobante
  de un vale provisional, tanto desde «Anular vale» como desde el aviso de anulación del libro; la ficha oculta el botón en esos gastos y las dos
  pruebas pasaron de `it.fails` a normales (el efectivo esperado tras liquidar es Q2,650.00, no Q2,800.00).
  **Segunda corrección (revisión):** `EliminarPorAviso` también rechaza (`comprobante_de_un_vale_no_se_anula`) la factura de un vale liquidado cuando el
  libro la elimina (antes respondía 200 y el efectivo esperado subía de Q2,650.00 a Q2,950.00); prueba nueva. Queda **pendiente de decidir con
  `contador-guatemala`** el camino para una factura de un vale liquidado que el emisor anula en la SAT (hoy el libro responde 422 y la factura sigue
  vigente): por ejemplo reabrir o revertir la liquidación del vale con auditoría. Se corrigió el informe, que decía que anular el vale era la salida.
  Entorno: el puerto 5433 del PostgreSQL de desarrollo no se alcanzaba desde el equipo (puente de Docker viejo con la misma red 172.19.0.0/16
  que `arrancar-dev_default`): la QA usó un PostgreSQL propio y desechable.

- **2026-11-24 (CC-11, servidor: factura anulada por el emisor, disputa y tope):** con el dictamen del contador sobre la regla del
  usuario. Se **cambió** «anular el movimiento bancario y volver la liquidación a guardada» por «Reemplazar el documento anulado»:
  la caja, el banco, el vale y la reposición no se tocan, solo cambia la clasificación del gasto. Con la FEL anulada por el emisor, un
  comprobante que está en un fondo (también uno vigente sin reponer: antes se anulaba y el efectivo esperado subía, dando un faltante
  falso) queda vigente y «por resolver»; la auditoría ahora dice `corregir`. Corregido el hallazgo alto: CC-R1, CC-R2, CC-R3 y los eventos
  de reposición lo tratan como no deducible (CC-R3 lo trae con su motivo). Migración `0007` (situación, salida, factura anulada,
  monto y destino de la salida, disputa). Rutas nuevas con el permiso `caja-chica.comprobantes.resolver`:
  `POST /caja-chica/comprobantes/:id/documento-anulado/{resolver,reemplazar,disputa,retirar-disputa}`; resolver audita `ajustar`
  (devolución, cobro o sin recuperación; monto y destino, sin pasar de lo gastado), el reemplazo exige la FEL nueva en la bandeja, del
  mismo proveedor, monto y clase (otro monto se resuelve con devolución o cobro) y marca la nueva como procesada si ya estaba repuesto;
  la disputa lleva motivo, prueba de pago y fecha límite de dos meses. Un fondo con documentos por resolver o en disputa no se cierra
  sin el permiso nuevo `caja-chica.fondos.cerrar-con-documentos-por-resolver` (la excepción queda en el motivo de la auditoría); la
  ficha trae `documentosPorResolver` y un aviso. El tope por comprobante mayor que el fondo se acepta con el aviso «el tope es mayor
  que el fondo y no tendrá efecto». Evento nuevo `caja-chica.documento_anulado_resuelto` (nadie lo escucha todavía). Corregida la
  prueba en rojo de `causa` en el libro y el fallo de CC-R4 (la prueba sembraba el vale con la fecha de la base en UTC, no la de
  Guatemala). Sin hacer, por decisión o por ser de otra parte: la marca de disputa en el documento del Libro de compras, la prueba de
  pago como PDF adjunto, las partidas de Contabilidad, el aviso en el arqueo y todo el cliente.
- **2026-11-24 (CC-11, cliente: factura anulada por el emisor, disputa y tope):** la ficha del fondo muestra en cada comprobante con
  documento anulado su estado (por resolver, en disputa con la fecha límite y si venció, o resuelto) y, con el permiso
  `caja-chica.comprobantes.resolver`, «Resolver» (una ventana con reemplazo por una FEL nueva de la bandeja del mismo proveedor y
  monto, devolución, cobro o no se recupera, con resumen de que el efectivo no cambia), «No reconozco la anulación» (motivo y prueba
  de pago) y «Retirar la disputa»; funciona también en un fondo cerrado. Vista nueva «Facturas anuladas por resolver» y un enlace
  desde el aviso. La ventana de cierre avisa de los pendientes y, sin el permiso de excepción, bloquea el botón. El arqueo avisa de
  ellos (servidor). Al escribir un tope mayor que el monto del fondo (alta y edición) se avisa antes de guardar. El faltante y el
  sobrante dejan de verse como «Faltante · —»: llevan el arqueo y el destino. Sin hacer: el motivo de la diferencia del arqueo en la
  hoja (el comprobante no lo trae), la salida del gasto sin factura de un vale liquidado y el botón «Anular vale» de ese caso.

- **2026-11-25 (CC-12, servidor: la anulación en disputa pasa al Libro de compras):** según la adenda de
  `diseno-caja-chica-y-cuentas-por-liquidar.md` (AD-1 a AD-8). Tabla nueva `libro_de_compras.disputas_de_anulacion` (migración
  `0041`, con el único `documentos_anulado_por_causa_unico` que exige por llave que solo se dispute lo anulado por su emisor; una
  abierta por documento; cierre `retirada`/`aclarada` con el documento nuevo; la historia no se borra). El documento sigue
  `anulado`: no se tocó ninguna consulta del libro. `periodo_limite` por período (emisión más dos meses, como el check del libro).
  Casos de uso `AbrirDisputa` y `CerrarDisputa` (audita `corregir` sobre el documento, publica `disputa_abierta` y
  `disputa_cerrada`), rutas `POST /libro-de-compras/documentos/:id/disputa[/retirar|/aclarar]` con el permiso nuevo
  `libro-de-compras.documentos.disputar` (migración `0042`: quien anulaba lo recibe) y órdenes `abrir_disputa` y `cerrar_disputa`.
  Desde el libro no se aclara lo de Caja chica (`disputa_se_aclara_en_el_destino`). Caja chica (migración `0008`): copia sus
  disputas abiertas al libro, quita `motivo_de_la_disputa`, `prueba_de_pago` y `disputa_hasta`, y «en disputa» se calcula al leer
  (join a la disputa abierta; `hasta` es el último día del período límite). `PonerEnDisputa`, `QuitarDeDisputa`, resolver con salida
  y reemplazar llaman a las órdenes en su misma transacción (retirada, o aclarada con la FEL nueva); la API de Caja chica no cambia
  de forma. Sin hacer: el archivo de la prueba de pago (DA-3), avisos de vencimiento, filtro y columnas de exportación (DA-4), el
  aviso en `DeclararPeriodo`, la acción al anular desde la importación de DTE, el cliente (DA-6) y las partidas de Contabilidad
  (DA-7, espera el dictamen CD-1 a CD-3).

- **2026-11-24** (Caja chica, QA CC-11): el reemplazo del documento anulado por una FEL de otro monto sigue sin permitirse, pero el mensaje ya no manda a una devolución o cobro (camino que dejaba la FEL suelta en la bandeja y el comprobante sin respaldo fiscal). Pendiente de decisión del usuario (pregunta 2 del dictamen): aceptar un monto menor y registrar la diferencia como devolución o cobro en la misma operación, sin cambiar la reposición.
- **2026-11-23**:
  - VC-0c1 (Libro de compras para Ventas): pregunta `libro-de-compras.cifras_para_la_declaracion` (`core/contratos`) y
    `foto.ventas` en `DeclararPeriodo` (la declaración y la rectificación; la diferencia y el aviso «cambió después de
    declarar» comparan también las cifras de ventas; sin módulo de ventas activo la foto sale como antes). Migración
    `0040_factura_especial_de_venta`: motivo de bloqueo nuevo y bloqueo de las `FESP` pendientes de la bandeja. Toda `FESP`
    recibida es una venta: entra bloqueada en la carga, no se confirma (`dte_es_una_venta`) y vuelve bloqueada al
    restaurarla o soltarla de su documento. La `FESP` ya registrada como compra no se toca: el cuadre de compras la lista
    aparte («factura especial de venta registrada como compra», por revisar) y las `FESP` bloqueadas no salen como
    faltantes de la SAT. Falta: VC-0c2 (remanentes) y VC-0c-c (pantallas).

- **2026-11-23 — VC-0c1, correcciones de revisión.** (1) La conciliación ya no pone en «anteriores a la fecha de inicio»
  las facturas especiales bloqueadas como venta (`factura_especial_de_venta`), y la bandeja no las marca como anteriores
  ni «en plazo de crédito»: una venta no es una compra con crédito fiscal posible. (2) `diferenciaDeFotos` compara las
  cifras de ventas de un módulo solo si las dos fotos traen respuesta de ese módulo; sin respuesta no hay punto de
  comparación (antes se tomaba como cero y desactivar Libro de ventas inventaba «cambió después de declarar»).
  Pendiente: informar aparte en la pantalla que un módulo de ventas no tiene punto de comparación.
- **2026-11-23 — VC-0c1, segunda corrección de revisión.** La exclusión de la factura especial (FESP) en la conciliación
  y en las marcas de la bandeja se decide por `tipoDte === 'FESP'` y no por el motivo de bloqueo: descartar limpia el
  motivo y un bloqueo previo `registrado_en_otra_empresa` tampoco lo tenía, y así una venta salía como compra con crédito
  posible. Una FESP descartada sigue en el grupo `descartado` para poder restaurarla. Con pruebas de ambos casos.
- **2026-11-23 — VC-0c2 y VC-0c-c (remanente de retenciones y pantallas).** Sin migración: todo vive en el `jsonb` de la
  foto. `foto.remanentes` (`formulario`, `retencionesDelPeriodo`, `remanenteAnterior`, `impuestoDelMes`, `impuestoAPagar`,
  `remanenteAlSiguiente`) lo calcula Libro de compras con `calcularRemanentesDeRetenciones` (dominio puro, centavos): SAT-2237,
  máx(0, retenciones + anterior − (débito − crédito fiscal)); SAT-2046, lo mismo con las constancias y el 5 % de los ingresos.
  Las cifras de ventas que lee son las de la respuesta `ventas`: `debito`, `retenciones_de_iva` e `ingresos` (contrato para
  Libro de ventas, LV-5). El anterior sale de la foto del mes previo (del mismo formulario); sin ella, del campo
  `remanenteDeRetencionesAnterior` de `POST …/declarar` (primer mes); sin él, del que ya traía la última declaración del
  mismo período (rectificar no lo pierde) o 0. La diferencia de la rectificación y el «cambió después de declarar» comparan
  el remanente solo si las dos fotos lo traen. `GET …/libro/sat-2237` trae `ventas` y `remanentes` (también para el
  SAT-2046). Cliente: `SeccionDeVentas` en «Datos para el SAT-2237» y en la página del SAT-2046 (con selector de período) y
  el campo del remanente anterior en la ventana de declarar. La casilla exacta del SAT-2237 sigue por confirmar con una
  captura (VC-P29): no bloquea. Pendiente: sumar la sección de ventas al Excel del SAT-2237; el remanente del crédito
  fiscal anterior no se rastrea (lo llena la SAT), así que el impuesto del mes lo ignora; las pruebas de API nuevas
  (`libro-de-compras-periodos-remanentes`) no pudieron correrse en el entorno del agente (la base rechazaba la conexión:
  ECONNRESET): correr con la base de desarrollo levantada.
- **2026-11-23 — Correcciones de la revisión de VC-0c2 y VC-0c.** (1) El remanente del crédito fiscal sí se rastrea ahora:
  `foto.remanentes` suma `creditoAnterior` y `creditoAlSiguiente`; el impuesto del SAT-2237 es máx(0, débito − crédito −
  remanente de crédito anterior) y lo que sobra pasa al mes siguiente (antes se descartaba). El valor inicial del primer mes
  se escribe en `remanenteDeCreditoAnterior` de `POST …/declarar`. Las fotos viejas sin esos campos cuentan como 0.
  (2) El impuesto del SAT-2046 no baja de cero (ingresos netos negativos ya no crean saldo a favor). (3) «Cambió después de
  declarar» recalcula con el remanente vigente del mes previo, no con el de su propia foto: al rectificar un mes, el
  siguiente ya declarado muestra `remanentes.remanenteAnterior` cambiado. Solo avisa un mes de distancia: el mes de después
  se avisa cuando se rectifica el intermedio. (4) Sin respuesta de ventas la foto guarda `saldosIniciales` (formulario,
  retenciones y crédito escritos), y una rectificación con ventas los recupera. (5) Página del SAT-2046: el selector de
  período siempre se ve, con aviso si el mes no es del SAT-2046 o sin ventas. (6) El pequeño contribuyente electrónico
  (derogado, SAT-2241) no lleva cálculo de remanentes, ni en pantalla ni en la foto (`llevaCalculoDeRemanente`). Las
  pruebas de API corrieron con una base propia (la 5433 compartida rechazaba conexiones).
- **2026-11-23 — Segunda corrección de la revisión de VC-0c2 y VC-0c.** (1) Un mes declarado sin ventas ya no pierde sus
  saldos: el mes siguiente toma los `saldosIniciales` del previo (mismo formulario) tal cual, sin sumarles el crédito del
  mes, porque sin ventas no hay débito conocido; también en el detalle (`remanentesVigentes`). Queda por confirmar con
  `contador-guatemala` si el crédito de un mes sin ventas debe pasar al siguiente; no bloquea. (2) Al declarar, cada saldo
  que el usuario deja vacío conserva el de la declaración anterior del mismo período (antes el vacío pasaba a 0). (3) La
  tabla «cambió después de declarar» nombra las cifras `remanentes.*` en español y, con el SAT-2046, habla de constancias.
- **2026-11-24 — Tercera corrección de la revisión de VC-0c2 y VC-0c.** Respuesta del usuario a la consulta del contador: un
  mes sin débito conocido deja su saldo al siguiente «sin determinar» y el saldo se escribe en el mes siguiente con los
  campos de «remanente del mes anterior» (opción A); mientras falte, ese mes muestra sus cifras por confirmar. Ya estaba
  programado. Falta cerrar un camino: el cero del primer mes en Arrancar (sin declaraciones anteriores) se guardaba como
  dato y una rectificación posterior, ya con un mes previo declarado, lo reutilizaba sin aviso. Ahora ese cero se marca
  como supuesto (`supuestos` en `remanentes`; en `saldosIniciales` se guarda `null`), se usa solo al calcular y la
  rectificación lo vuelve a evaluar: con un mes previo queda sin dato con el aviso. La marca no entra en la tabla de
  cambios. Sin migración.
- **2026-11-24 — Parte de cliente de la tercera corrección de VC-0c2 y VC-0c.** Las pantallas de datos del SAT-2237 y del
  SAT-2046 reciben `avisoDeSaldos` y, cuando falta el saldo del mes anterior (el remanente no se calcula), muestran el
  aviso y «Por confirmar» en el impuesto por pagar y en lo que pasa al mes siguiente, con la indicación de escribir el saldo
  del formulario presentado en «Remanente del mes anterior» al declarar. Opción A del contador (captura en el mes
  siguiente), sin campos nuevos. Pendiente del servidor: exponer el saldo vigente en el detalle del período para
  mostrarlo en la ventana de rectificar.
- **2026-11-24 — Libro de compras: un cierre nacido de un cero supuesto no pasa al mes siguiente.** Si el mes previo se
  calculó con un saldo supuesto en cero y ya hay declaraciones anteriores a él, el mes siguiente queda sin dato con un
  aviso que pide rectificar el previo o escribir el saldo (`remanentes-del-periodo.ts`); con prueba de tres meses.
- **2026-11-24 — AF-9b (Activos fijos, servidor): venta de bienes de control.** Según las respuestas del usuario y el dictamen
  de `contador-guatemala`, un bien de control se vende con su resultado: valor en libros cero, `resultado_contable = precio` (a
  otros ingresos) y `costo_fiscal` por el criterio de «lleva contabilidad completa» (casilla de los datos fiscales, no el
  régimen): cero si la lleva; el costo documentado de sus costos de referencia si no; cero sin documento; o el que escriba el
  contador con el permiso nuevo `activos-fijos.bajas.costo-fiscal-manual`, con motivo y rastro `corregir` en la auditoría.
  Migración `0011_af9b_costo_fiscal_de_venta` (columnas `origen_del_costo_fiscal` y `motivo_del_costo_fiscal`, tres checks y
  relleno `en_libros`). Avisos propios de IVA (general y pequeño contribuyente) e ISR (utilidades, simplificado, pequeño). Se
  ajustan §3.2, §3.4, §5.12 y §6.8 del diseño. Pendiente AF-9c (ventana).
- **2026-11-24 — AF-9b (Activos fijos, cliente): ventana de baja y venta.** Botón «Dar de baja o vender» en la ficha, con la causa,
  los datos de la venta (IVA 0.00 para el pequeño contribuyente), el costo fiscal del contador solo con su permiso, confirmación con
  resumen y ventana de resultado con el origen del costo fiscal y los avisos de IVA e ISR. Quedan para AF-9c el acta y la denuncia
  (subir, abrir, imprimir) y anular la baja desde la pantalla.
- **2026-11-24 — AF-9b (Activos fijos, servidor): correcciones de la revisión.** Un principal de control con componentes con
  libros se vende: el precio y el IVA se reparten entre los componentes y el principal se va como «otra» causa, sin costo fiscal
  propio (`vendeControl` exige que el principal reciba la venta). Con régimen de IVA de pequeño contribuyente a la fecha, el
  servidor rechaza `iva > 0` con `BajaInvalida` en el campo `venta.iva`; la ayuda de la ventana lo explica.

- **2026-11-29, AP-4a (datos de Cuentas por pagar para la bandeja de cheques de apertura anulados).** El usuario respondió
  P-3, P-4 y P-5 con la opción (b) (anotado en §19 del diseño). Migración `0015_cp_ap_bandeja_de_anulados`: `documentos.origen`
  suma `cheque_de_apertura_anulado` (sin documento del libro, sin retenciones, no nota de crédito, número libre de 1 a 50, se
  puede anular); tabla `cheques_de_apertura_anulados` con la decisión (`reconocida` o `descartada` con las cuatro causas, incluida
  `pagada_antes_del_corte`), `naturaleza` (P-5), `movimiento_de_pago_id` o `modulo_del_pago` + `documento_del_pago_id` (P-3),
  únicos vigentes por cheque y por pago sustituto, llave del cargo con proveedor, estado `vigente`/`deshecha` y RLS por empresa;
  permisos `cheques-de-apertura-anulados.ver` (repartido a quien tenía `documentos.ver`) y `.decidir` (a quien tenía
  `pagos.aplicar-a-apertura`), por rol y por usuario, repetibles. Sin cambios en Bancos. Pruebas: tabla y origen en
  `cheques-de-apertura-anulados.prueba.ts`; reparto en `pruebas-api/cuentas-por-pagar-migracion-de-permisos-de-bandeja-de-anulados.api.prueba.ts`.
  Siguen AP-4b (Bancos) y AP-4 (casos de uso de la bandeja).

- 2026-11-29 · **AP-4b (CP-AP, Bancos, sin migración):** órdenes `bancos.ligar_pago_sustituto_de_apertura` y
  `bancos.desligar_pago_sustituto_de_apertura` (§2.7, respuestas P-3 = b). Ligar exige un débito (cheque o nota) vigente, sin
  origen (`pago_sustituto_con_origen`), fuera de la carga inicial y con fecha desde el inicio de la empresa
  (`pago_sustituto_no_ligable`); pone el origen y el concepto `pago_a_proveedor`, deja auditoría `corregir` en
  `bancos.cheques` y avisa (`monto_distinto_del_pago_sustituto`) si el monto no es el esperado. Desligar quita el origen,
  deja `sin_clasificar`, con motivo y auditoría; reusa `desligarDelOrigen`, que ahora acepta también el movimiento sin
  parte de apertura. Pruebas: `ligadura-de-pago-sustituto.prueba.ts` y
  `pruebas-api/bancos-ordenes-pago-sustituto-de-apertura.api.prueba.ts`. Sigue AP-4 (casos de uso de la bandeja).
- 2026-11-29 · **AP-4b, correcciones de la revisión:** `ligar_pago_sustituto_de_apertura` rechaza con
  `PagoSustitutoMarcado` (`pago_sustituto_marcado`) una nota marcada para Cuentas por pagar (la marca es el concepto
  `pago_a_proveedor`, no el origen), para no contabilizar dos veces; ligar y desligar quitan el desglose del movimiento
  (`desglose.quitar`), como los de cheque de apertura. Sin migración. Pruebas en
  `pruebas-api/bancos-ordenes-pago-sustituto-de-apertura.api.prueba.ts`.
- 2026-11-29 · **AP-4 (CP-AP, Cuentas por pagar, sin migración):** la bandeja «Cheques de apertura anulados»
  (`/api/cuentas-por-pagar/cheques-de-apertura-anulados`): listar pendientes (cheque de la carga inicial revertido sin decisión
  vigente, con los pagos de «cuenta de apertura» que lo refieren) y decididos; `reconocer` (crea el cargo
  `cheque_de_apertura_anulado` por el monto del cheque, con la fecha del inverso, fuera del Libro de compras, y guarda la
  `naturaleza`; aviso sin bloqueo de NIT nulo desde Q30,000); `descartar` con las cuatro causas (`ya_pagada` con el movimiento de
  Bancos —liga la orden de AP-4b— o con el documento de otro módulo en efectivo, `pagada_antes_del_corte`, `no_se_debe`,
  `prescrita` con la fecha que elige el usuario, desde el inverso y hasta hoy, sin plazos fijos); `deshacer` (anula el cargo si
  no tiene movimientos, o desliga el pago sustituto; audita `anular`); `GET …/:movimientoId/pagos-sustitutos` (débitos
  posibles, los del mismo beneficiario primero). Eventos `cheque_de_apertura_anulado_decidido` y `_deshecho` (contratos en
  `core/contratos`). El aviso `bancos.movimiento_por_cambiar` rechaza cambiar el pago sustituto de una decisión vigente.
  Decisiones: el proveedor ya debe existir (la pantalla lo crea antes en Terceros con su NIT opcional); las observaciones van
  solo en el motivo de la decisión (`documentos.referencia` es solo de saldos iniciales); el efectivo exige fecha desde el
  inicio de operaciones y no acepta el módulo `cuentas-por-pagar`. Pruebas: `dominio/descarte-de-cheque-anulado.prueba.ts`,
  `dominio/reconocer-deuda-de-cheque.prueba.ts`, `casos-uso/cheques-anulados/cheques-anulados.prueba.ts` y
  `pruebas-api/cuentas-por-pagar-cheques-anulados-{reconocer,descartar}.api.prueba.ts`. Sigue AP-6 (pantalla).
- 2026-11-29 · **AP-5 (CP-AP, cliente de Cuentas por pagar y conciliación de Bancos; una ruta de lectura nueva en el servidor, sin
  migración):** «Nuevo pago» suma la forma «Cheque de apertura» (elige entre los posfechados de la carga inicial sin ligar, los
  del nombre del proveedor primero; monto y fecha son los del cheque, la ventana dice cuánto falta o sobra y avisa si está a
  nombre de otra persona o cómo queda según su fecha; solo toma saldos iniciales, sin diferencias ni retención) y, en la
  «Cuenta de apertura», el campo opcional «Cheque de apertura con que se pagó» (cheques en circulación, solo informativo). La
  ficha del pago trae «Desligar del cheque» (con motivo, solo si el servidor dice `puedeDesligar` y con el permiso) y el texto
  de anular distingue anular de desligar. El aviso de posfechados sin ligar del proveedor ya manda a «Cheque de apertura». La
  conciliación de Bancos muestra, en un panel que se queda, el aviso «posfechado cobrado pronto» que el servidor devuelve al
  guardar marcas. Servidor: AP-3 dejó para AP-5 las listas, así que se agregaron `GET /api/cuentas-por-pagar/cheques-de-apertura`
  (`pagos.ligar-cheques-de-apertura`) y `…/cheques-de-apertura/en-circulacion` (`pagos.aplicar-a-apertura`), solo lectura de
  Bancos con RLS. Pruebas: lógica pura en `cheques-de-apertura.prueba.ts` y las de forma, ficha y opciones; API en
  `cuentas-por-pagar-cheques-de-apertura-sin-ligar.api.prueba.ts`. Sigue AP-6 (pantalla de la bandeja).
- 2026-11-29 · **AP-6 (CP-AP, cliente de Cuentas por pagar):** pantalla «Cheques de apertura anulados»
  (`/cuentas-por-pagar/cheques-de-apertura-anulados`, menú Operación, permisos `…ver` y `…decidir`). Dos pestañas (Pendientes,
  Ya decididos); tarjetas con «Reconocer deuda» y «No se debe pagar» (decididos: «Deshacer»). Ventanas: reconocer (proveedor, naturaleza
  proveedor/acreedor vario/remuneración/socio, tipo y número del documento, resumen de la cuenta por pagar que se creará),
  descartar (causa; `ya_pagada` con selector de pagos de Bancos, los del mismo beneficiario primero y aviso de monto distinto,
  o efectivo con módulo, documento y fecha; `pagada_antes_del_corte` con proveedor y naturaleza; `prescrita` con la fecha entre el
  inverso y hoy y el texto de P-4 sin plazos fijos) y deshacer (reusa `VentanaDeMotivo`). Textos en
  `textos-de-cheques-de-apertura.ts` con `pendienteDeCotejo` y una prueba que los lista. Los avisos del servidor (NIT nulo desde
  Q30,000) se muestran tras reconocer. La ruta y el menú de Plazos pasaron a `plazos-del-modulo.ts` para que `modulo.ts` no pase de 200
  líneas. Pruebas: `composables/cheques-anulados/edicion-de-decision.prueba.ts`. Pendiente: AP-7 (QA).
- 2026-11-29 · AP-6 (corrección): la vía «Ya se pagó» en efectivo pide un código (UUID) que ninguna ficha muestra. Ahora la ayuda del campo dice, por módulo, de dónde copiarlo (final de la dirección de la página; en Caja chica, del fondo, reposición o vale) y avisa que en la app instalada la dirección no se ve. **Pendiente para AP-7:** mostrar y copiar el código en las fichas e impresos de Caja chica, Cuentas por liquidar, Activos fijos e Inventarios.
- **2026-11-29 — CC-13 (Caja chica, servidor): avisos de «por resolver».** El arqueo (propuesta y registrado) avisa de los
  documentos anulados por su emisor sin resolver; la ficha y la lista del fondo suman `disputasVencidas` y avisan de las
  disputas abiertas con el período límite vencido; CC-R1/CC-R3 traen `porResolver` por grupo y total, y la situación y la
  columna «Documento anulado por el emisor» (Excel) por fila. Si el libro bloquea el período declarado al anular con causa
  `fel_anulada_por_el_emisor`, el rechazo `periodo_declarado` explica cómo seguir (reabrir, anular, rectificar).
- **2026-11-29 — CC-13c (Caja chica, cliente): lo que faltaba de «por resolver».** Los reportes CC-R1 y CC-R3 muestran por fila la
  situación de la factura anulada por el emisor, por fondo cuántos esperan resolverse y una cifra en el resumen; la ficha del fondo
  suma las disputas con el plazo vencido; los avisos emergentes iguales a uno que sigue a la vista no se repiten (un fondo sin acceso
  ya no lanza cinco). Ya estaban desde CC-13b: seguimiento y motivo en la ficha, resolver, reemplazar y disputa, «Anular vale»
  oculto en el vale de un provisional, el aviso del tope mayor que el fondo y el faltante rotulado con arqueo y destino. Sin
  hacer, por falta de dato del servidor: el motivo del faltante en la hoja de reposición (el comprobante no lo trae) y saber si un
  vale provisional tiene comprobantes para ocultar «Anular» (hoy lo valida el servidor).
- **2026-11-24**: AB-1 (Bancos, aprobaciones, paso 1, datos). Migración Bancos `0041_aprobaciones`: `bancos.solicitudes`
  (checks por tipo y por estado, único por empresa/año/número, índices de la bandeja, el acumulado y la referencia
  pendiente), `bancos.aprobaciones_de_solicitudes` (PK `(solicitud_id, usuario_id)`, solo agregar y leer por empresa) y
  `bancos.conceptos.pide_aprobacion` (por omisión `true`; la migración la pone en `false` donde `es_cargo_bancario` o hay
  clave de sistema, y `RepositorioConceptosDrizzle.sembrar` aplica la misma regla a las empresas nuevas con
  `pideAprobacionPorOmision`). Permisos `bancos.solicitudes.ver/aprobar/registrar-referencia/exportar` (`aprobaciones.modulo.ts`):
  `ver` ← `movimientos.ver`, `registrar-referencia` ← `notas.crear` o `transferencias.crear`, `exportar` ←
  `movimientos.exportar` (rol y usuario); `aprobar` no se reparte. Solo datos: el concepto y su DTO todavía no exponen
  `pide_aprobacion` (el mapeador lo deja fuera; entra con AB-2 junto con el permiso `aprobar` para cambiarlo) y no hay
  rutas ni casos de uso. Se agregó `CLAVE_DE_SOLICITUDES` y su nombre al listado de correlativos, sin fuente de huecos
  (las solicitudes no se eliminan; el reporte de correlativos la mostrará cuando AB-3 numere).
- **2026-11-24**: AB-2 (Bancos, aprobaciones, paso 2, servidor). Evaluador en `bancos/dominio/aprobaciones/` (niveles de uno o dos,
  período por día o semana ISO, `EvaluadorDeAprobacion` puro) y `PuertaDeAprobacion` (aplicación): `EmitirCheque`,
  `CrearMovimiento` (solo notas de débito de un usuario) y `RegistrarTransferencia` llaman `exigirQueNoPida` y lanzan
  `RequiereAprobacion` (409, `detalles: { aprobadores, acumulado, nivel }`); lo de otro módulo (`origen`), el saldo inicial y lo
  que trae `desdeSolicitud` no se evalúa. El acumulado suma movimientos vigentes (cheques y débitos con concepto que pide
  aprobación, sin anulados, revertidos, inversos, transferencias ni apertura) y solicitudes `solicitada` del mismo
  beneficiario normalizado; en transferencias, la cuenta destino. En quetzales directo (hasta MM-B). `SolicitarMovimiento` +
  `POST /bancos/solicitudes` (permiso de la acción según el tipo, revisado en la ruta): valida lo mismo que registrar menos
  fondos y número, congela `aprobaciones_requeridas` y `acumulado_al_solicitar`, numera con `bancos.solicitudes`; lo que no
  pide aprobación se rechaza con `no_requiere_aprobacion` (422). Corregir una nota de débito (`ActualizarMovimiento`) que
  sube el monto, cambia de beneficiario o pasa de crédito a débito y quedaría pidiendo aprobación se rechaza con
  `correccion_requiere_aprobacion` (422). El concepto expone `pideAprobacion`: nace en `true` (los cargos del banco y los de
  sistema sembrados, en `false`); cambiarlo exige `bancos.solicitudes.aprobar` (403 si no) y deja `corregir` en
  `bancos.conceptos`; editar sin mandarlo lo conserva. Variables `bancos.aprobaciones.{cheques,notas_de_debito,transferencias,
  niveles,acumular_por,dias_sin_referencia}` con la ayuda de §3.9 (`textos-de-aprobaciones.ts`). Sin migración. Queda para
  AB-3: aprobar, rechazar, cancelar, bandeja, referencia, aviso A-9 y reporte; para AB-4: la orden `evaluar_aprobacion`.
- **2026-11-24**: AB-3 (Bancos, aprobaciones, paso 3, servidor). `AprobarSolicitud` bloquea la solicitud (`for update`), revisa
  a quien aprueba (`control-de-aprobacion.ts`: no superacceso, no quien la pidió, no quien ya aprobó; ningún permiso lo salta),
  agrega su aprobación (tabla solo-agregar) y, con la última, ejecuta en la misma transacción `EmitirCheque` (siguiente cheque
  de la chequera), `CrearMovimiento` o `RegistrarTransferencia` con `desdeSolicitud` (`EjecutorDeSolicitud`); la fecha es hoy
  (Guatemala) salvo una futura, que se conserva (A-5). Si el registro falla (fondos, mes conciliado), todo se deshace y el
  aprobador ve el error. `RechazarSolicitud` (`solicitudes.aprobar`, también tras una aprobación parcial) y `CancelarSolicitud`
  (solo el solicitante y con el permiso de la acción) piden motivo (1–300) y auditan `anular` en `bancos.solicitudes` con la
  solicitud como estaba. `RegistrarReferenciaDeEjecucion` (`solicitudes.registrar-referencia`) escribe la referencia del banco
  en la nota, o en la transferencia y sus dos notas, y anota quién y cuándo; si cambia una referencia que ya había, audita
  `corregir` en `bancos.movimientos` o `bancos.transferencias` (el diseño decía `bancos.notas`; el código audita las notas
  como `bancos.movimientos`). Errores: `solicitud_ya_resuelta` y `ya_aprobada` (409), `aprobador_es_el_solicitante`,
  `superacceso_no_aprueba` y `solo_el_solicitante_cancela` (403). Rutas: `GET /bancos/solicitudes` (filtros y `pagina`, 50 por
  página, con las acciones de cada una y el aviso de referencias pendientes de `dias_sin_referencia`), `GET …/:id`,
  `POST …/:id/{aprobar,rechazar,cancelar,referencia}` y `GET …/reporte` (+ `…/reporte/exportar` para Excel, como el resto de
  reportes; el diseño decía `?formato=xlsx`). Aviso A-9 en la respuesta de solicitar (`avisos`): cuenta a los usuarios
  activos de la empresa con el permiso (rol, acceso total o directo), sin el solicitante ni el superacceso; la bandeja lo repite (`aprobadores_insuficientes`, uno por pendiente de la página, sin contar a su solicitante). Sin migración.
  Queda: AB-4 (orden `evaluar_aprobacion`), AB-5 (cliente), AB-6 (firmas del comprobante) y AB-7. Pendiente de decidir: una
  nota cuyo concepto pide datos de intereses no puede aprobarse (la solicitud no los guarda).
  Correcciones de revisión: el siguiente cheque de la chequera se bloquea (`for update skip locked`) y `buscar` del cheque
  también, así dos aprobaciones a la vez no emiten el mismo cheque; lo anulado o revertido ya no cuenta como «sin referencia».
- **2026-11-24**: AB-5 (Bancos, aprobaciones, paso 5, cliente). Bandeja `/bancos/solicitudes` (Operación, `bancos.solicitudes.ver`)
  con pestañas Pendientes (las que el usuario puede aprobar, primero), Mías, Aprobadas sin referencia y Todas, paginada de a
  50, con los avisos del servidor (referencias vencidas y A-9) arriba y la ayuda «no sustituye las firmas registradas en el
  banco»; tarjeta con tipo, monto, cuenta, quién la pidió, acumulado y «Pendiente 1 de 2»; acciones Aprobar (confirma con el
  resumen de lo que pasará: si es la última aprobación, se registra el pago), Rechazar y Cancelar (piden motivo), Registrar o
  Corregir referencia del banco, y «Ver historia» (ventana con quién aprobó y cuándo). Cada botón sale solo si el servidor lo
  permite en el DTO. Flujo del 409 `requiere_aprobacion` en las ventanas de cheque, nota y transferencia: la ventana no se
  cierra ni muestra error; explica cuántas personas aprueban y cuánto suma, y el botón pasa a «Enviar como solicitud»
  (mismos datos, `POST /bancos/solicitudes`); cualquier cambio en la ventana vuelve a la validación normal. Lógica pura con
  pruebas (`edicion-de-solicitud`, `pestanas-de-solicitudes`, `detalles-de-solicitud`). Pendientes: una nota con intereses o
  marcada para Cuentas por pagar no puede enviarse como solicitud (la solicitud no guarda esos datos; la ventana lo dice); el
  aviso en Inicio de referencias sin confirmar y el reporte «Solicitudes de pago» (servidor listo) no tienen pantalla todavía.
- **2026-11-25 — AFI-6 (Activos fijos, servidor): traslado y baja con cantidad parcial.** Un renglón de traslado o una baja o
  venta con `cantidad` menor que la del grupo lo divide en la misma transacción (causa `traslado` o `baja`, motivo con el número
  de la boleta o del acta) y opera sobre el activo nuevo; con la cantidad entera no divide, y una mayor responde
  `traslado_invalido` o `baja_invalida`. Puerto `SeparadorDePartes` con `SeparadorDePartesDeActivo` (usa `DivisorDeActivos` y audita
  `ajustar` en las divisiones); basta el permiso de la acción. Sin migración. Pendiente de decisión: la división de un traslado
  parcial no se puede anular después (la regla de AFI-5 cuenta el traslado del activo nuevo aunque esté anulado). Faltan las
  pantallas (AFI-6c). Corrección: la división reparte también lo respaldado con documento (costo `division_cedida` y
  `division_recibida` con soporte «Respaldo heredado…», en proporción al costo), para que la venta parcial de un bien de control sin
  contabilidad completa lleve su costo fiscal documentado y el resto conserve lo que queda. Por validar con contador-guatemala.
- **2026-11-29 — AFI-6c (Activos fijos, cliente): dividir y separar en la ficha; cantidad en traslados y bajas.** La ficha de un
  activo de más de una pieza ofrece «Dividir» (cuántas piezas, fecha, motivo y código opcional) y «Separar en unidades» (fecha,
  motivo y códigos escritos uno por renglón; los que faltan se proponen), cada uno con confirmación que dice qué queda en el original
  y que el costo, la depreciación y el residual se reparten. La pestaña Datos lista las divisiones con el enlace al activo nuevo y
  «Anular» (con motivo). La ventana de traslado de un solo activo y la de baja piden «Piezas» (por omisión todas): si son menos, el
  resumen avisa que el grupo se divide y el resultado de la baja dice qué activo nuevo quedó dado de baja. Con varios activos en una
  boleta no se pide cantidad. Sin cambios de servidor. La ficha de un activo cuya división fue de un traslado o baja parcial no se
  puede anular después (pendiente de decisión de AFI-6): el servidor lo dice al intentarlo.
- **2026-11-29 — VYC-P (conexiones, corrección general).** El grupo de conexiones tiene `connectionTimeoutMillis` de 10 s y cada
  transacción fija `lock_timeout` de 5 s e `idle_in_transaction_session_timeout` de 60 s (`core/base-datos/tiempos-de-espera.ts`,
  junto con las variables de seguridad). `ModulosActivosDeLaCuentaEnRegistro` y las lecturas de `RepositorioConfiguracionesDrizzle`
  usan la transacción en curso (`core/compartido/infraestructura/ejecutor-actual.ts`, que la de monedas reexporta): antes cada
  transacción tomaba una segunda conexión para el mediador y 10 a la vez agotaban el grupo (la prueba de 12 transacciones lo
  reproducía: «timeout exceeded when trying to connect»). Los SQLSTATE `55P03` y `40P01` salen como 409 `operacion_ocupada`
  (`OperacionOcupada`).
- **2026-11-29 — NUM-0 (core): `proximo` y `fijarProximo` en `Correlativos`.** `proximo` lee sin bloquear (1 si no hay fila) y
  `fijarProximo` fija el próximo número de 1 a 9 999 999 y solo hacia arriba (`NumeroDeCorrelativoFueraDeRango`,
  `CorrelativoNoPuedeBajar`), en Postgres y en el doble. `core.correlativos` queda sin `delete` y con `update` solo en `siguiente`;
  la migración `--custom` 0038 agrega el disparador `correlativos_nunca_baja` (SQLSTATE `AR001`). El doble de Inventarios
  ahora reutiliza el compartido (§25.11 de `diseno-ventas-y-caja.md`).
- **2026-11-29 — VYC-S0 (core): el mapa de privilegios acepta tablas de módulo.** Opción A de §24.10-S3: `RESTRICCIONES_DE_PRIVILEGIOS`
  puede clasificar `<modulo>.<tabla>` (el migrador ya filtraba por esquema). La prueba `seguridad-de-core.prueba.ts` revisa los
  privilegios de las tablas de módulo del mapa y exige que un módulo con alguna entrada las tenga todas. Sin tablas nuevas.
- **2026-11-29 — AF-11c (Activos fijos, cliente): etiquetas con QR.** Pantalla «Etiquetas con QR» (Operación) y botón
  «Imprimir etiqueta» en la ficha: se eligen activos, se escoge hoja carta (30 o 10 por hoja) o rollo de 50 × 30 mm y se
  imprime con el navegador. El QR lleva solo `<origen>/activos-fijos/activos/<id>`. Dependencia nueva del cliente: `uqr`
  0.1.3 (MIT, sin dependencias, sin red ni rastreo, de unjs, mantenida; solo se usa `encode` y el SVG se dibuja a mano, sin
  `v-html`). Queda pendiente la revisión de `seguridad` (§18) y la lectura de QR del inventario (AF-12). No se programó
  `GET /activos-fijos/etiquetas` del servidor: el cliente arma las etiquetas con la lista de activos.
- **2026-11-29 — MM-6 (Multimoneda, cliente): menú, reporte y piezas comunes.** Menú Multimoneda → Reportes → «Tipos de
  cambio» (`/multimoneda/tipos-de-cambio`, permiso `.ver`; Excel con `.exportar`; imprime). El reporte arranca en dólares
  (o la primera moneda disponible) con los últimos 30 días, valida el rango (máximo 366 días) antes de pedir, muestra tarjetas
  en celular y tabla desde `sm`, y lleva «Fuente: Banco de Guatemala». Piezas del core: `almacenes/monedas.ts`
  (`usarMonedas`: catálogo una vez por sesión, `multimonedaActivo`, `disponibles`, `opciones`, `simbolo`), `CampoDeMoneda`
  (no aparece con el módulo inactivo; si el registro ya está en otra moneda se ve bloqueado), `TipoDeCambioDeLaOperacion`
  (lectura o `acordado` con referencia y diferencia en %; casilla `confirmarTipoAnterior` solo cuando faltó la publicación,
  no en un día sin cálculo), `usarTipoVigente`, `ApiTiposDeCambio.vigente` y la lógica pura `conversion-de-montos.ts`,
  `tipo-de-la-operacion.ts` y `opciones-de-moneda.ts`, con pruebas. El reparto por mayor residuo desempata a favor de la
  primera parte; debe revisarse contra el del servidor cuando MM-L2 lo programe.
- **2026-11-25 — INV-12 (Inventarios, servidor): deterioro a valor neto realizable (INV-P10 a, manual al cierre).** Migración
  `0018_inv12_deterioros` (tabla `inventarios.deterioros`, §5.20, con RLS por empresa, `numero` correlativo, checks de monto, cantidad,
  VNR, clase, estado y anulación completa). Casos de uso `RegistrarDeterioro`, `AnularDeterioro`, `ListarDeterioros` y
  `ObtenerDeterioro`; permisos `inventarios.deterioros.ver`, `.crear` y `.anular`; rutas `GET/POST /inventarios/deterioros`,
  `GET …/:id` y `POST …/:id/anular`. La fecha es el último día de un mes abierto (no futuro, no anterior al inicio). Sin monto,
  el servidor propone `max(0, valor del kardex − cantidad × VNR) − estimación vigente` (deterioro si falta, reversión si sobra);
  con monto se pide la clase. La estimación vigente (Σ deterioros − Σ reversiones) queda entre 0 y el valor del artículo en el
  kardex a la fecha (`deterioro_mayor_que_el_valor`, `reversion_mayor_que_la_estimacion`), con candado por artículo; anular
  aplica la misma regla a lo que quedaría y audita `anular` con el DTO anterior. Eventos `deterioro_registrado`,
  `deterioro_revertido` y `deterioro_anulado` con `noDeducible: true`. No toca `movimientos` ni `saldos_de_articulos`. Pendiente:
  INV-12c (pantalla) y el aviso de «deterioros sin revisar» del cierre de diciembre (§6.11), que el diseño no define con precisión.
- **2026-11-25 — INV-12 (corrección de revisión).** La cantidad evaluada debe ser toda la existencia de la empresa a la
  fecha (`cantidad_evaluada_distinta_de_la_existencia`; se lee `saldo_cantidad` del kardex). La estimación vigente se calcula
  hasta la fecha del registro y no se registra ni se anula con deterioros vigentes en fechas posteriores
  (`deterioro_posterior_vigente`). Registrar y anular exigen alcance total de bodegas y `costos.ver`
  (`deterioro_sin_vision_completa`); listar y obtener devuelven `monto` y `valorNetoRealizableUnitario` en `null` y sin
  `estimacionVigente` sin `costos.ver`.
- **2026-11-25 — INV-12 (segunda corrección de revisión).** Un artículo sin existencia ya puede revertir lo estimado:
  `cantidadEvaluada` admite 0 (el check de la base pasó a `deterioros_cantidad_no_negativa`, migración 0019) y el artículo
  inactivo solo se rechaza cuando el registro sería un deterioro, no una reversión. Listar y obtener, sin alcance a todas
  las bodegas, devuelven `cantidadEvaluada`, `monto` y `valorNetoRealizableUnitario` en `null` y sin `estimacionVigente`
  (la existencia y el valor son de la empresa entera).
- **2026-11-25 — INV-14 (Inventarios, servidor y pantalla): cambio de método con autorización de la SAT.** Caso de uso
  `CambiarMetodoDeCosteo` (`POST /inventarios/metodo-de-costeo/cambiar`, permiso nuevo `inventarios.metodo-de-costeo.cambiar`).
  `desde` lo calcula el dominio (`desdeDelCambio`: 1 de enero del año siguiente a la autorización, V-1), nunca llega del cliente;
  la autorización (número y fecha, no futura) es obligatoria. Con movimientos desde esa fecha exige meses abiertos y costea de
  nuevo cada artículo (causa `cambio_de_metodo`, fila en `recalculos` con `metodo_de_costeo_id`); con algún mes cerrado responde
  `cambio_de_metodo_con_meses_cerrados` con la lista de meses por reabrir (puerto `MesesCerrados.cerradosDesde`). Sin ajuste de
  valor (P-1 = a): la existencia pasa con el mismo valor (promedio a PEPS: una sola capa de apertura al costo promedio, con el id
  de la última entrada anterior; PEPS a promedio: valor de las capas entre su cantidad) y el aviso de la pantalla remite al
  contador. Motor: `recalcularPorTramos` (`dominio/costeo/tramos-de-metodo.ts`); `RecalculadorDeArticulo` ahora lee la historia
  del método, así que todo recálculo (registro con fecha anterior, anulación, saldo inicial) respeta los cambios. Auditoría
  `cambiar_metodo` con la fila anterior; eventos `inventarios.metodo_cambiado` y `costo_recalculado` (su `documentoId` pasa a
  poder ser nulo). Pantalla: «Cambiar método» en Política de costeo, con «Rige desde el 1 de enero de AAAA». Pendientes: el archivo
  adjunto de la autorización (la tabla aún no tiene la columna) y los repartos de costo con entrada anterior al cambio en un
  tramo de promedio posterior a PEPS (fallan con `factor_inicial_faltante`).
- **2026-11-29 — INV-12, correcciones del cambio de método.** (1) Al pasar de PEPS a promedio el motor siembra el factor de cada capa viva
  (`restante/inicial`, 0 si se agotó) y lo conserva si vuelve a PEPS y otra vez a promedio (lo anterior a una apertura apunta a ella):
  el flete o DAI de una recepción anterior al cambio ya no falla con `factor_inicial_faltante` (se cierra el pendiente anterior).
  (2) El cambio de método toma primero el candado del kardex entero (`AlmacenDelKardex.bloquearTodoElKardex`, el del cierre en
  modo exclusivo; quien registra lo toma compartido en `bloquear`) y luego el de la política: ningún registro en curso puede costear
  con el método viejo un artículo que el cambio no vio. Pendiente: el «cuadre de capas» de las pruebas de API no entiende que tras
  pasar a promedio las capas quedan en cero por diseño.
- 2026-11-29 · Inventarios, cambio de método: al pasar de promedio a PEPS, un costo adicional posterior sobre una entrada anterior
  al cambio ya no pierde el factor que la entrada traía del promedio. El recorrido por tramos guarda ese factor por entrada
  (`factorPrevio` en el reparto) y PEPS y promedio lo multiplican por la fracción restante de la apertura. Pruebas de dominio y de API.
- **2026-11-29 — INV-13 (Inventarios, servidor): reportes de §13 y autorizaciones del libro.** Migraciones `0020_inv13_autorizaciones_del_libro`
  (tabla con `check` de folios `1 <= desde <= hasta`) y `0021_inv13_folios_sin_traslape` (exclusión con `btree_gist`, mensaje en
  `errores-de-postgres.ts`); recurso `autorizaciones-del-libro` generado (sin Excel: se definió en `operacion`; el cliente generado se
  descartó, es de INV-13c). Permisos nuevos `inventarios.reportes.ver` y `.exportar` y `inventarios.autorizaciones-del-libro.*`.
  Nueve reportes con una sola forma (`ReporteDto`: encabezado, avisos, columnas, filas con grupo y totales, firmas) en
  `GET /inventarios/reportes/<reporte>` y `…/exportar` (un Excel de una hoja que sale del mismo DTO): kardex, existencias valuadas
  (de la foto del cierre si el corte es el último día de un mes cerrado, y si no de los movimientos, con el tránsito interno para quien ve
  todas), semestral, detalle del Libro de inventarios, por vencer, rotación, consumos por destino, ajustes y faltantes, y cuadre. Sin
  `costos.ver` el servidor quita las columnas de montos; semestral, libro y cuadre exigen alcance total; los demás respetan la bodega
  del usuario y lo dicen. Dominio: `CLASE_SAT_POR_TIPO` (V-4; suministros y repuestos en «Sin clase de la SAT», INV-P14 = c) y el corte
  del semestre. «Mercadería en tránsito» = líneas del libro marcadas como inventario, de facturas vigentes emitidas hasta el corte, sin
  entrada vigente a esa fecha ni descarte; sale aparte y no suma al total. Pendientes: las columnas definitivas del semestral (INV-P8)
  y su clasificación final esperan la plantilla de la SAT (revisar con el primer cliente); el activo fijo de los consumos por destino
  espera INV-AF; la pantalla es INV-13c.
- **2026-11-29 — INV-13, correcciones de revisión.** La «mercadería en tránsito» muestra el costo pendiente de cada línea
  (costo menos entradas y repartos de costo adicional vigentes hasta el corte), así que respeta la recepción en partes y no
  mantiene en tránsito los fletes ya repartidos. La rotación de quien no ve todas las bodegas se limita a las bodegas que ve
  (unión con `inventarios.bodegas`), para que un traslado recibido no reste lo que salió de la bodega ajena. Pruebas en
  `inventarios-reportes-en-transito` e `inventarios-reportes-aislamiento`.
- **2026-11-29 — INV-13, apertura del Libro de inventarios.** Los saldos iniciales llevan la fecha del día anterior al inicio,
  así que la apertura de un año los toma por la fecha más un día (con inicio el 1 de enero salían vacíos). Si la apertura
  queda sin renglones, el detalle lo avisa. Prueba en `inventarios-reportes.api.prueba.ts` con inicio el 2025-01-01.

- **2026-11-24 — INV-6c (Inventarios, cliente): pantalla de Traslados con y sin tránsito, y boleta imprimible.** Rutas
  `/inventarios/traslados` (lista), `…/nuevo` (formulario en página) y `…/:documentoId` (ficha = boleta), con la entrada
  «Traslados» en Operación. **Lista:** una tarjeta por traslado (su salida), abre en «En tránsito (por recibir)»; filtros de
  situación (en tránsito, recibidos, anulados, todos), «Sale de», «Va a» y fechas (usa `estadoDeTraslado` y `bodegaDeDestinoId` de
  `GET /inventarios/documentos`); cada tarjeta ofrece «Ver boleta» y, si el traslado está vigente y en tránsito y el usuario
  tiene `traslados.recibir`, «Recibir» sin salir de la lista (ventana con fecha de hoy, nota y el resumen: entra completo; lo que
  faltó se ajusta, INV-9). **Formulario:** fecha, «Sale de la bodega» (las que el usuario ve), «Va a la bodega» (de
  `GET /inventarios/traslados/destinos`, sin la de origen y por nombre), «Lo lleva», observaciones y renglones con lector de
  código y lote propuesto desde el origen; confirma con un resumen que explica los dos caminos (con tránsito o sin él), que el
  costo no cambia y que se puede anular, y lleva a la boleta. **Boleta:** hoja carta siempre blanca (como el recibo de
  reintegro), con la empresa, número, fecha, origen, destino, artículos y cantidades **sin costos**, estado escrito, quién
  entrega y quién recibió (o «Pendiente de recibir») y líneas de firma; botones Recibir, Imprimir y Anular (con motivo, y el aviso
  de que un traslado recibido se anula completo). Se puede abrir con el id de la salida o de la recepción (la boleta devuelve
  siempre el de la salida, que es el que recibe y anula). En «Movimientos» los traslados se ven como «Traslado» y «Recepción
  de traslado», con «Hacia <destino>», y llevan a la boleta. Sin Excel (es operación). Pruebas: 4 archivos nuevos o ampliados
  (edición, filtros, boleta, destino de la ficha): 27 pruebas entre esos archivos; cliente completo 2531 verdes.
  **Pendiente / para el coordinador:** (1) `inventarios.traslados.con_transito` no es pública, así que el cliente no puede
  decir de antemano si el traslado quedará en tránsito: el resumen explica ambos casos y la ficha muestra en cuál quedó; si se
  quiere un texto exacto, basta marcarla `publica: true` en el servidor. (2) Ni el documento ni la boleta traen un indicador
  «puede recibir» (que el usuario vea el destino): «Recibir» se muestra con el permiso y el estado, y si el usuario no ve el
  destino el servidor responde con su mensaje. (3) No hay anular solo la recepción (decisión de INV-6) y el ajuste por
  diferencia es INV-9.

- **2026-11-24 — Inventarios, cliente de INV-7c: «Saldos iniciales de inventario».** Pantalla de Administración
  (`/inventarios/saldos-iniciales`, permiso `inventarios.saldos-iniciales.ver`; ruta y menú en `rutas-de-saldos-iniciales.ts`
  para no pasar de 200 líneas `modulo.ts`) sobre la API de INV-7, sin tocar el servidor. **Lista:** un panel con el día del saldo
  (fecha de inicio menos un día), el método de costeo y el resumen («N renglones de M artículos por Q x»), y los renglones
  **agrupados por bodega** (por nombre, con su valor), con búsqueda por artículo, código, lote o bodega. **Estado de la carga**
  (`estadoDeLaCarga`, solo ordena lo que se explica; lo decide el servidor): sin fecha de inicio, cerrada (todo en lectura), sin
  método (se ofrece elegirlo ahí mismo con `ElegirMetodoDeCosteo`, confirmación incluida, con `metodo-de-costeo.elegir`) o
  abierta. **Ventana de renglón** (agregar, corregir, «Guardar y agregar otro» que conserva la bodega): artículo y bodega por
  nombre, lote por código (si el artículo maneja lotes; propone el vencimiento de un lote que ya existe y lista los existentes),
  vencimiento (si lo maneja), cantidad con su unidad, costo total y, solo con PEPS, la fecha de la compra con tope en el día del
  saldo; corregir y eliminar confirman diciendo que el costo se recalcula si el artículo ya tuvo movimientos. Los errores del
  servidor caen en su campo. **Excel** con `AccionesDeIntercambio` y `VentanaDeImportacion` (exportar con `.exportar` y
  `costos.ver`; importar con `.importar`, `costos.ver` y la carga abierta). **Decisión de interfaz sobre costos (pendiente de INV-7
  atendido):** sin `inventarios.costos.ver` la pantalla muestra cantidades, no agrega, corrige ni importa (cada renglón lleva su
  costo) y solo deja eliminar; el servidor sigue siendo quien valida. Los artículos `repuestos` y `suministros` llevan en la ventana
  la ayuda fija de que lo permanente va a los saldos iniciales de Activos fijos. **Pendiente:** el aviso con el monto del umbral de
  capitalización (AFI-9, necesita la orden de Activos fijos) y la pregunta del contador sobre la plantilla oficial (INV-P14) no
  afecta a esta pantalla. Pruebas: `edicion-de-saldo`, `agrupar-saldos` y `textos-de-saldos` (21 pruebas nuevas).
- **2026-11-24 — Inventarios, INV-7c, corrección de revisión:** el vencimiento propuesto para un lote existente se quita cuando el código deja de coincidir (L-1 / L-12); lo que escribe la persona no se toca. Lógica pura `vencimientoPropuesto` con 2 pruebas nuevas en `edicion-de-saldo.prueba.ts`.

- **2026-11-24 — INV-8c (Inventarios, cliente): pantalla de Cierre de inventario.** Ruta `/inventarios/cierres` (sección Operación, `inventarios.cierres.ver`):
  tarjeta del siguiente mes por cerrar con «Revisar y cerrar» (`cierres.cerrar`), lista de meses con su valor, método y quién cerró, «Ver existencias»
  en los cerrados y «Reabrir» (`cierres.reabrir`) solo en el último cerrado, con motivo y el resumen de lo que pasa (la foto deja de ser vigente).
  La ventana de revisión (como la de Activos fijos) muestra valor, artículos y valor por tipo, los hallazgos (bloqueos en rojo y avisos en ámbar,
  con lo afectado) y la frase de lo que se guardará; «Cerrar el mes» solo aparece si el servidor dice `puedeCerrar`, manda la huella y, si algo cambió,
  vuelve a revisar. Ruta `/inventarios/cierres/:periodo`: existencias al cierre por tipo de inventario con búsqueda y bodega; el renglón «En tránsito
  interno» lleva su marca y «Sale de <bodega>». Sin `costos.ver` no se muestra dinero y sin alcance total no se muestra el conteo de la empresa.
  Archivos nuevos: `servicios/cierres.api.ts`, `composables/cierres/` (`logica-de-cierre`, `existencias-al-cierre`, `usar-*`), `componentes/cierres/`,
  `cierres-del-modulo.ts` (rutas y menú aparte porque `modulo.ts` llegó al límite de 200 líneas). 20 pruebas nuevas de lógica pura.
  **Pendiente:** el DTO de existencias al cierre no trae el nombre de la unidad base ni la clase de la SAT (INV-P14 = c: el bloque «Sin clase de la SAT»
  entra con los reportes); los avisos de ajustes, conteos y deterioros llegan con INV-9, INV-10 e INV-12 y la pantalla los muestra sola.
- **2026-11-24 — INV-8c, correcciones de la revisión.** (1) `CierreDto` trae `cerradoPorNombre` y `reabiertoPorNombre` (join a `core.usuarios` en
  `RepositorioDeCierresDrizzle`, nulos si no se resuelven); la tarjeta muestra «por <nombre>» y, sin nombre, solo la fecha, nunca el id. (2) `usarCarga`
  expone `fallo`; Cierre de inventario y Existencias al cierre muestran un estado de error con «Reintentar» en vez de «sin existencias» o «no hay mes por cerrar».
  **Pendiente:** Depreciación de activos fijos tiene el mismo defecto del id en «Cerrado por» (`cerradoPor`/`reabiertoPor`); no se tocó aquí.

- **2026-11-29 — INV-10c (correcciones de la revisión): cantidad del conteo y permiso de lotes.** La cantidad se escribe en un
  campo de texto con teclado decimal (antes `type=number` entregaba un número y `trim()` fallaba al anotar; además se perdían los
  ceros a la izquierda al comparar con el código). «Otro lote» y su búsqueda necesitan `inventarios.articulos.ver` (las rutas de
  lotes y artículos lo exigen): sin él se ocultan y se explica que solo valen los lotes de la lista. Pendiente: servir los lotes
  del artículo desde una ruta del conteo con `conteos.contar` (y no cargar todo el catálogo en el teléfono), junto con el
  pendiente de `bodegas.ver`.

- **2026-11-25 — INV-11c (Inventarios, cliente): pantalla «Costo adicional».** Página `FormularioDeCostoAdicional`
  (`/inventarios/movimientos/costo-adicional`, permiso `inventarios.costos-adicionales.crear`; botón en Movimientos). Origen:
  línea de factura del libro (bandeja «Por recibir», sin notas de crédito, ordenadas por nombre; al elegirla el monto propone
  su pendiente) u otro documento escrito (DUCA). Base de reparto (valor, cantidad, peso, a mano) y lista de entradas de las
  recepciones vigentes (por omisión, últimos 90 días) con búsqueda sin tildes, «marcar las que se ven» y, a mano, la parte de
  cada entrada con «falta repartir / sobran». Confirma con el resumen (cuánto sube el valor, lo que ya salió va a resultados,
  no mueve cantidades). La ficha del movimiento ya la anula con `costos-adicionales.anular` y no muestra cantidades en cero.
  Pruebas del cliente de la edición, las partes a mano y la selección.

- **2026-11-25 — INV-12c (pantalla de Deterioro).** Cliente de Inventarios, sección Operación: lista de deterioros y
  reversiones con filtros (artículo, estado, fechas), ventana «Registrar» (artículo, fecha de cierre propuesta como el último
  día del mes anterior, cantidad evaluada propuesta con la existencia actual, VNR unitario y motivo; el monto y la clase los
  calcula el servidor y se informan al guardar con la estimación vigente) y «Anular» con motivo. Sin `costos.ver` no se
  muestran montos ni VNR; sin alcance total, tampoco la cantidad. No se ofrece escribir el monto a mano (el servidor lo
  admite): queda para cuando el contador lo pida.

- **2026-11-29 — INV-13c (Inventarios, cliente): pantallas de reportes.** Una sola página (`ReporteDeInventarios`, ruta
  `/inventarios/reportes/:ruta`) arma los nueve reportes de §13 desde `DEFINICIONES_DE_REPORTES` (filtros de cada uno, validación y
  consulta, con pruebas) y el `ReporteDto` del servidor: filtros con «Ver reporte» (Enter), errores que dicen cómo corregir, aviso del
  servidor si el reporte no se puede armar (alcance), tabla en pantallas anchas y tarjetas en el celular, avisos y encabezado, firmas e
  impresión con empresa y NIT (`EncabezadoDeImpresion`), y Excel con los filtros del reporte a la vista (`reportes.exportar`; la sección
  Reportes imprime y exporta, no importa). El kardex pide artículo (acepta `?articuloId=`), y sin alcance total elige una bodega suya
  (no ofrece «Toda la empresa»); los selectores van por nombre y un catálogo sin permiso de ver no ofrece su filtro. Se agregó el
  catálogo «Autorizaciones del libro» (generado, sin Excel, en Administración). Pendientes: el kardex de quien no puede listar bodegas
  no tiene qué elegir (la pantalla de Existencias sí lo resuelve con las existencias del artículo); las columnas del semestral siguen
  esperando la plantilla de la SAT (revisar con el primer cliente).
- **2026-11-24 — Parcelas PA-2: usos de la parcela (servidor).** Tabla `parcelas.usos` (§5.7) en la migración `0001_pa2_usos` y la
  exclusión `usos_sin_traslape` (`gist` sobre `parcela_id` y `daterange(desde, hasta, '[]')`; `hasta` nulo = sin fin) en
  `0002_pa2_usos_sin_traslape` (`--custom`): **los números son 0001 y 0002, no 0002 y 0003 como decía el diseño**, porque el generador
  no creó una `0000_esquema` aparte (PA-1 quedó en una sola `0000`). `contrato_id` ya existe sin llave: PA-3 se la pone. Dominio:
  `Uso`, `periodos-de-uso.ts` (traslape con extremos incluidos, víspera, qué vigente se cierra al abrir) y `avisos-de-uso.ts`.
  Casos de uso: `AbrirUso` (si queda sin fecha final cierra el vigente la víspera; un período histórico con fecha final no cierra
  nada; la parcela se bloquea, así que dos aperturas a la vez se atienden una tras otra y la segunda ve el traslape con
  `usos_traslapados`), `CerrarUso` (cerrar uno ya cerrado con otra fecha audita `corregir`; la misma fecha no hace nada),
  `EliminarUso` (audita `eliminar` con el DTO) y `AbrirUsoDeExcel` (usos históricos: la parcela por su código; solo plantilla e
  importar, `parcelas.usos.importar`). La ficha de la parcela trae `usos` (el más reciente primero) y cada uno lleva `avisos`:
  **aviso del INAB** al pasar de bosque, plantación forestal o conservación a un uso que no es de bosque (texto sin cita del artículo,
  V-5; no se repite si se anotó la `licenciaInab`) y, desde una plantación forestal, el de los incentivos PROBOSQUE y PINPEP; nunca
  bloquea. Inactivar la parcela termina su uso vigente en la fecha de la baja; eliminarla exige que no tenga usos
  (`parcela_con_registros`). `obtener_parcela_en_fecha` ya devuelve `uso`, `detalleDeUso` y `cedidaATerceros`. Mediador:
  avisos nuevos `parcelas.uso_por_cerrar` (al cerrar, adelantar el cierre, eliminar el vigente o reemplazarlo; Cultivos puede
  rechazar) y `parcelas.superficie_por_cambiar` (al registrar o anular una medición que baja la útil). Evento
  `parcelas.uso_cambiado` (abrir, cerrar, eliminar, inactivar), que se publica con `publicadorDeEventos` **dentro de la unidad de
  trabajo** (queda en `core.registro_de_eventos` y el ensayo de la importación no deja nada). Permisos `parcelas.usos.crear`
  (abrir y cerrar), `.eliminar` e `.importar`. Pruebas: dominio, casos de uso y tres de API (`parcelas-usos`, `-tablas` con la
  exclusión, los checks, la concurrencia y el Excel, y `-permisos`). **Pendiente:** la pestaña de Usos (PA-2c), que el formulario de
  crear parcela traiga su primer uso (§6.2), el filtro de la lista por «uso vigente» (§11), que el uso de un contrato otorgado no
  se corrija a mano (PA-3) y el cálculo de superficie por uso solo en hojas (reportes).

- **2026-11-24 — Parcelas PA-3: contratos de tenencia (servidor).** Migración `0003_pa3_contratos` (**el número es 0003, no
  0004 como decía el diseño**, porque las anteriores son 0000 a 0002): `parcelas.contratos` (§5.8, con `tipo_de_documento`; sin
  `archivo_id`, que llega con PA-AR), `parcelas.parcelas_de_contratos` (§5.9; la parcela es de la localidad del contrato por
  llave compuesta, y la parcela con contratos no se elimina: `parcela_con_registros`) y la llave `usos_contrato_fk`. Checks de la
  renta con `coalesce` para que no se salten cuando no hay forma de renta (el SQL del diseño lo dejaba pasar: `null = bool` es
  nulo). RLS por empresa y por localidad en `contratos`. Dominio: `Contrato` (registrar, corregir, terminar, anular),
  `renta-de-contrato.ts` (coherencia con la clase: el comodato no lleva renta; el arrendamiento y la aparcería la necesitan; solo
  los campos de su forma), `aviso-de-inscripcion.ts` (**por fecha**, `>=` 36 meses y anticipo `> 12`; usufructo siempre;
  escritura pública art. 1576; `sumarMeses` como PostgreSQL; el aviso suave de PA-22 para indefinidos y prórrogas **no** está
  programado: espera la respuesta) y
  `notas-de-contrato.ts` (nota fiscal V-7/C-10, arrendador sin FEL R-5 y la del IUSI por pacto). Casos de uso: registrar
  (correlativo `parcelas.contratos`, nombre de la contraparte congelado, parcelas de la localidad, uso `cedida_a_terceros` en los
  otorgados desde el inicio y sin fin: se cierra al terminar), editar (la localidad, la clase y el lado no cambian; si abrió el uso cedido, tampoco las parcelas ni el inicio: `contrato_cambio_descuadra_el_uso_cedido`; audita
  `corregir`), terminar (audita `cerrar`; cierra el uso cedido), anular (quita el uso cedido; audita `anular`), eliminar (solo
  vigente; audita `eliminar`), listar y obtener (ficha con avisos y notas), y Excel (una fila por contrato: contraparte por NIT o
  nombre, parcelas por código con «;», sin abrir el uso cedido). El uso abierto por un contrato no se cierra ni se elimina a mano
  (`uso_de_un_contrato`). Avisos de ficha: inscripción y otro contrato recibido vigente sobre la misma parcela. Eventos
  `parcelas.contrato_registrado` (con `cuotas: []` hasta PA-4), `contrato_terminado` y `contrato_anulado`, dentro de la unidad de
  trabajo. Permisos `parcelas.contratos.ver, .crear, .editar, .terminar, .anular, .eliminar, .importar, .exportar`. Pruebas:
  dominio (aviso con los casos del diseño, renta y ciclo de vida), casos de uso con dobles y cuatro de API (`parcelas-contratos`,
  `-permisos` con el alcance por localidad, `-tablas` con los checks y las llaves, y `-excel`). **Pendiente:** el calendario de
  cuotas y su generación al registrar, editar o terminar (PA-4); el documento adjunto (PA-AR); la pestaña de Contratos en la ficha
  de la parcela, el aviso «arrendada sin contrato» y el de contratos vigentes al inactivar (PA-3c); el aviso suave de inscripción
  (PA-22, sin responder); el aviso de contratos sin inscribir en la carga inicial (PA-18).
- **2026-11-24 — Parcelas PA-4: calendario de rentas (servidor).** Migración `0004_pa4_cuotas_de_renta` (el diseño decía `0005`: las
  anteriores llegan a `0003`): `parcelas.cuotas_de_renta` (§5.10) con llave compuesta al contrato (`on delete cascade`),
  `(contrato_id, numero)` único, los dos índices y los checks (una sola medida, marca completa, referencia solo documentada, motivo solo
  omitida); RLS por empresa y, para leer, siempre unida al contrato, que filtra por localidad. Dominio puro:
  `calendario-de-renta.ts` (vencimientos por periodicidad desde el inicio, día del inicio conservado con fin de mes, período cubierto,
  última cuota sin prorratear, `por_cosecha` y `unica` en una sola cuota, tope de 1,200 cuotas), `calendario-del-contrato.ts` (horizonte
  de 24 meses para indefinidos o con prórroga, y `cuotasQueFaltan` para regenerar o extender sin duplicar lo ya cubierto) y `CuotaDeRenta`
  (marcar, desmarcar, omitir). Registrar genera las cuotas y el evento `contrato_registrado` ya las lleva; editar reemplaza solo las
  pendientes que vencen desde hoy (la auditoría `corregir` guarda el contrato con sus cuotas); terminar omite las pendientes que empiezan
  después de la fecha («Contrato terminado»); anular omite todas las pendientes y se rechaza con una documentada
  (`contrato_con_cuotas_documentadas`); eliminar se rechaza con documentadas o vencidas sin documentar (`contrato_con_cuotas_vencidas`, PA-17 b);
  listar contratos extiende de 24 en 24 meses el calendario de los indefinidos o con prórroga al quedarles menos de 12 (idempotente).
  Casos de uso `MarcarCuota`, `DesmarcarCuota` (audita `devolver`), `OmitirCuota` (audita `anular`) y `ListarCuotas`; evento nuevo
  `parcelas.cuota_marcada`. Rutas `GET /parcelas/rentas` y `POST /parcelas/rentas/:id/marcar|desmarcar|omitir`; la ficha del contrato trae
  `cuotas`. Permisos `parcelas.rentas.ver` y `.marcar`. **Decisiones:** una cuota omitida no se desmarca (solo la documentada); si el
  día de vencimiento ya pasó dentro del primer período, vence el mes siguiente; sin día, vence el primer día de lo que cubre. **Pendiente:**
  la respuesta a `empresas.revisar_cierre_de_carga` con los mensajes de C-7 (PA-18); un evento al extender el calendario;
  las pantallas (PA-4c).
- **2026-11-24 — Parcelas PA-AR: archivos del inmueble, del valor, de la medición y del contrato (servidor).** Pieza común nueva en
  `core/compartido`: `AdjuntadorDeDocumento` (tres tiempos: falla rápido, `revisar` con qpdf fuera de toda transacción, y una unidad que
  bloquea el registro, guarda con `guardarRevisado`, borra el archivo anterior y audita `adjuntar` con `habiaArchivo`),
  `abrirDocumentoAdjunto`, `enviarDocumento` (cabeceras seguras, nombre armado por el servidor) y el doble `DocumentosEnMemoria`. Cada
  archivo es del recurso de su dueño (`recurso_dueno`) y solo se abre por la ruta del módulo, con `limitarSubidas` al subir. **Empresas**
  (migración `0016_pa_ar_escritura_del_inmueble`): `inmuebles.escritura_archivo_id` con único parcial; `POST|GET
  /empresas/inmuebles/:id/escritura` y `POST|GET /empresas/inmuebles/:id/valores/:valorId/documento` (el valor no se edita: solo se le
  adjunta su documento; la columna ya existía de PA-0b); subir pide `empresas.inmuebles.editar`, abrir `.ver`; eliminar el valor o el
  inmueble borra sus archivos. **Parcelas** (migración `0005_pa_ar_documento_del_contrato`): `contratos.archivo_id` con único parcial;
  `POST|GET /parcelas/mediciones/:id/archivo` (sube `mediciones.crear`, abre `parcelas.ver`) y `POST|GET /parcelas/contratos/:id/documento`
  (sube `contratos.editar`, abre `contratos.ver`); eliminar un contrato vigente o una parcela con mediciones anuladas borra sus archivos
  (`eliminarAnuladasDe` ahora devuelve los ids). **Decisiones:** la medición anulada conserva su plano pero no recibe otro
  (`medicion_ya_anulada`); el contrato terminado todavía admite su documento y el anulado no (`contrato_no_vigente`), porque el diseño no
  lo dice; no hay ruta para quitar un archivo, solo reemplazarlo; los DTO traen el id del archivo (no sirve fuera de la ruta del dueño).
  **Pendiente:** la revisión de `seguridad` (§18) y las pantallas (PA-ARc).
- **2026-11-25 — Parcelas PA-5: reportes de §13 (servidor).** Seis reportes de solo lectura bajo `/parcelas/reportes/<reporte>` y su Excel
  en `…/<reporte>/exportar` (mismo filtro que la pantalla, sin importar): `superficie-por-localidad-y-uso`, `historial-de-usos`,
  `contratos-de-tenencia`, `calendario-de-rentas`, `inmuebles-y-valores` (las dos series, la antigüedad del avalúo en meses completos, la
  categoría del IUSI del valor de matrícula vigente y quién paga el IUSI según los contratos que rigen) y `parcelas-incompletas`. Permisos
  nuevos `parcelas.reportes.ver` y `.exportar`. Sin migración: lecturas con SQL directo (`LecturasDeReportesDeParcelas` y `…DeTenencia`) dentro de
  la transacción, así que el alcance por localidad (RLS) ya limita lo que sale, y cada respuesta trae `soloLocalidadesAsignadas`
  (lee `app.alcance_total`); el Excel lo anota al final con «Solo las localidades asignadas». Dominio puro con pruebas:
  `superficie-por-localidad-y-uso.ts` (suma en centésimas de m² y convierte a ha y mz con los factores de la instalación; cuenta solo
  parcelas hoja activas para no sumar dos veces), `totales-de-renta.ts` (centavos para dinero y milésimas para especie, por moneda y por producto
  con su unidad) y `vigencia-de-contrato.ts` (rige entre inicio y fin o terminación; «vence pronto» a 90 días). **Decisiones:** los reportes de
  contratos y de rentas exigen además `parcelas.contratos.ver` y `parcelas.rentas.ver`, y el de inmuebles `empresas.inmuebles.ver` (ver
  reportes no abre las rentas ni los valores que la pantalla de origen protege); el reporte de contratos no extiende calendarios (solo lee);
  las parcelas sin uso a la fecha se agrupan como «sin_uso»; el reporte solo trae inmuebles activos. **Pendiente:** las pantallas (PA-5c).
- **2026-11-29 — Parcelas PA-4/PA-5: la cuota guarda su moneda y producto, y los totales separan lo que se paga de lo que se cobra.**
  `parcelas.cuotas_de_renta` lleva ahora `moneda`, `producto` y `unidad_de_especie` (migración `0006_pa_cuotas_con_su_moneda_y_producto`, con
  relleno desde el contrato): la lista de rentas, el calendario y el evento `parcelas.contrato_registrado` (cada cuota con su moneda, producto y
  unidad) usan lo pactado al generar la cuota, así que editar un contrato a otra moneda ya no reetiqueta las cuotas documentadas o vencidas que se
  conservan. Los totales del calendario (`totales-de-renta.ts` y su Excel) se agrupan también por `lado` (recibido: se paga; otorgado: se cobra).
- **2026-11-29 — Parcelas PA-4/PA-5: la cuota también guarda la forma de renta y el porcentaje de la cosecha.**
  La misma migración `0006` suma `forma_de_renta` (obligatoria, con relleno desde el contrato) y `porcentaje_de_cosecha` a
  `cuotas_de_renta`; `CuotaDeRenta.desdeElCalendario` los toma y la lista de rentas, el calendario de la ficha, el reporte del calendario y su Excel
  los leen de la cuota, no del contrato de hoy. El mensaje C-7 (cuotas en porcentaje de la cosecha) debe contarlas por `forma_de_renta` de la cuota.

- **2026-11-24 — Parcelas PA-2c: pestaña Usos de la ficha (cliente).** Pestaña «Usos» entre Mediciones e Inmuebles: línea de
  tiempo del período más reciente al más antiguo (punto verde y «Vigente» en el abierto; avisos del INAB que manda el servidor
  en cada período), «Cambiar uso» (uso por lista ordenada por nombre con «Otro» al final y su detalle obligatorio, desde hoy,
  «Hasta» solo para períodos del pasado, licencia del INAB, observaciones) que antes de guardar dice cuál uso vigente se cerrará
  y qué día, «Cerrar» o «Corregir cierre» (ventana de último día), «Quitar» con confirmación que explica que es solo para
  corregir errores, e importar usos históricos (`parcelas.usos.importar`; sin exportar). Los avisos del servidor al abrir salen
  también como mensaje. Acciones con `v-permiso`; el servidor decide los traslapes. Pruebas de la lógica pura (víspera, línea de
  tiempo, resumen, avisos, detalles). **Pendiente:** el primer uso en el formulario de crear parcela, el filtro de la lista por
  uso vigente y el uso vigente en la tarjeta (unidad), que dependen de lo que PA-1c/PA-QA decidan.


- **2026-11-24 — Parcelas PA-3c: contratos de tenencia (cliente).** Lista (`/parcelas/contratos`, con Excel de administración),
  formulario en página (`CamposDeContrato`, `CamposDeRenta`, `CamposDelDocumentoDeContrato`, `EditorDeParcelasDelContrato`) y ficha
  (datos, parcelas, avisos del servidor, notas fiscales fijas, Terminar, Anular y Eliminar con resumen y motivo), más la pestaña
  **Contratos** de la ficha de la parcela (solo con `parcelas.contratos.ver`; registrar desde ahí abre el formulario con la parcela
  marcada). La lista abre en «Vigentes»; etiquetas «Debe inscribirse» (la calcula el servidor), «Vence en N días» (60) y «Plazo
  vencido»; filtro «por vencer» mandado como fecha tope. La renta se pregunta según la clase (el comodato no lleva; arrendamiento y
  aparcería la exigen; usufructo y «otro» pueden ser gratuitos). Servidor, un añadido: `GET /parcelas/contratos/catalogos`
  (localidades y terceros activos por nombre; pide `contratos.ver` y `crear` o `editar`) para elegir la contraparte sin pedir
  `terceros.ver`. **Pendiente:** el calendario de cuotas en la ficha (PA-4c), el documento adjunto (PA-AR), el aviso «arrendada sin
  contrato» y el de contratos vigentes al inactivar la parcela (el servidor aún no los manda), el aviso suave de PA-22 (sin
  responder) y la pestaña de Usos (PA-2c, otro paso).

- **2026-11-24 · Parcelas PA-4c (cliente: Rentas).** Pantalla **Rentas** (operación, sin Excel, `parcelas.rentas.ver`): cuotas por mes de
  vencimiento (por omisión las pendientes), filtros de estado, lado, localidad y «solo las vencidas», tarjetas con «Venció hace N
  días / Vence en N días» y acciones **Ya llegó la factura / Ya se cobró** (referencia opcional), **Omitir** (motivo obligatorio) y
  **Devolver a pendiente** (con confirmación que dice qué se pierde), solo con `parcelas.rentas.marcar` y según el estado de la cuota.
  Componente `CalendarioDeRentas` (recibe `contratoId`) listo para la ficha del contrato. Pruebas puras de `edicion-de-rentas.ts`.
  **Pendiente:** montar `CalendarioDeRentas` en la ficha del contrato (no existe: PA-3c no está programado); «por vencer» usa 15 días
  fijos porque `parcelas.contratos.dias_de_aviso_de_renta` no es pública; PA-20 a PA-23 sin programar.

- **2026-11-25 — Parcelas PA-ARc: subir y ver los archivos en las fichas (cliente).** Piezas comunes nuevas en `core`:
  `BotonesDeDocumento` (abrir en otra pestaña y subir o reemplazar, con `v-permiso`), `usarSubidaDeDocumento` (revisa tipo y tamaño
  antes de enviar, un envío a la vez, avisa con el mensaje del servidor y vuelve a leer) y las reglas `PDF_O_FOTO` (PDF 10 MB, foto
  15 MB, sin HEIC) en `utilidades/documentos.ts`. **Pantallas:** la escritura en la ficha del inmueble (sección propia), el documento en
  cada tarjeta de valor y el plano en cada tarjeta de medición de la ficha de la parcela. **Decisiones:** como el DTO solo trae el id del
  archivo (sin nombre, tamaño ni huella), se ofrece «Ver» en otra pestaña y no el visor con metadatos; no hay «Quitar» porque el servidor
  no lo tiene; el plano solo se ofrece en mediciones vigentes (el servidor rechaza las anuladas con `medicion_ya_anulada`); los errores
  salen como aviso. **Pendiente:** la pestaña de Contratos de la ficha no existe aún en el cliente (PA-5c), así que el documento del
  contrato se conecta allí con los mismos `BotonesDeDocumento` y `usarSubidaDeDocumento`.

- **2026-11-25 — Parcelas PA-5c: pantallas de reportes (cliente).** Seis reportes en la sección Reportes del menú de Parcelas
  (`/parcelas/reportes/<reporte>`), todos con la misma página `ReporteDeParcelas.vue` y una definición por reporte
  (`definiciones-de-reportes.ts`: filtros, vista y permiso). Filtros por fecha, intervalo, localidad (por nombre) y listas cerradas;
  un intervalo al revés se avisa en el campo y no consulta; se recarga al cambiar cada filtro y se descarta la respuesta vieja.
  Imprimir con encabezado (empresa, NIT, filtros, quién y cuándo), Excel con los mismos filtros (`parcelas.reportes.exportar`), aviso
  «Solo las localidades asignadas» cuando el servidor lo dice. Contratos, calendario de rentas e inmuebles aparecen solo con el permiso
  de su pantalla de origen además de `parcelas.reportes.ver` (el menú y la ruta piden el de origen; la página avisa si falta el de
  reportes). Las cifras de superficie y las cantidades en especie pasan por `Formatos.cantidad` (separador de miles y decimales de la empresa: m² 2, ha y mz 4); «Inmuebles y valores» desglosa cada valor vigente (terreno, construcciones, cultivos permanentes) y trae matrícula fiscal y código catastral. Sin PA-20 a PA-23.
- **2026-11-25 — AF-9c (Activos fijos, cliente): actas de baja y venta.** Pantalla `ActaDeBaja` (`/activos-fijos/bajas/:bajaId/acta`)
  con la hoja imprimible (bien, causa, cifras al día de la baja, venta con factura, costo fiscal y su origen, firmas), botón
  Imprimir, «Anular baja» (`bajas.anular`, con motivo y lo que pasará), los avisos del servidor y los documentos: acta firmada con su
  tipo (administrativa o notarial, a elegir antes de subir) y denuncia (se ofrece en robo y extravío o si ya hay número), PDF o foto
  sin HEIC, abiertos en otra pestaña; una baja anulada no admite subidas. La ficha del activo dado de baja muestra el panel de la
  baja con el enlace al acta, y la ventana de resultado enlaza al acta y recuerda registrar el cobro en Bancos. Con esto AF-9c queda
  completo; la baja parcial y la cantidad en bajas siguen en AFI-6c.
  Corrección de revisión: el DTO de la baja trae `acto` (causa del acto, totales de costo, depreciación, valor en libros y costo
  fiscal, y precio, IVA y resultados de todas las bajas del mismo número de acta y estado); el acta, el panel y la ventana de
  resultado lo imprimen en vez de la parte de una sola fila (venta con componentes) y la baja «otra» de un componente de una venta
  se rotula como venta. Una subida rechazada con detalles en arreglo (PDF con formularios) ahora dice el motivo en la tarjeta.
  Un principal de control con componente con libros no llega a registrarse (el servidor lo rechaza), así que ese caso no ocurre.
- **2026-11-25 — LV-3 (Libro de ventas, servidor): retenciones recibidas y constancias.** Migración `0003_lv3_retenciones_y_constancias`
  (`constancias_recibidas` y `retenciones_recibidas`, con RLS por empresa, llaves compuestas al cliente y al documento, únicos
  parciales por vigente y el `documento_id` abierto a `saldo_inicial` y `liquidacion_de_tarjeta`). Dominio puro en
  `dominio/retenciones/` con §7.3: IVA de agente (15 %, 25 %, 65 % agropecuario), 5 % al pequeño contribuyente y ISR del opcional
  simplificado, con el régimen de la empresa en el mes (la empresa agente de IVA no sufre retención de IVA; se agregó
  `esAgenteDeRetencionIva` a `RegimenDelMes`); las dos de la factura especial recibida con su constancia (el propio documento;
  ahora **exige cliente**); informadas con la marca de indebida y el aviso provisional de V-3; **ajuste proporcional por nota de
  crédito** (al registrar, anular o eliminar la nota) con la columna nueva `monto_antes_de_notas`; período de aplicación (mes de
  la constancia en las de IVA, mes de la factura en el ISR) con `periodo_de_aplicacion_declarado` y la elección a mano con motivo
  (auditoría `corregir`); constancias con archivo (PDF o foto, dueño `libro-de-ventas.constancias`, subida y apertura como la
  boleta de Activos fijos). Anular un documento anula sus retenciones y deja «por resolver» la que tiene constancia; eliminar se
  rechaza si alguna la tiene. Permisos nuevos `retenciones.ver|crear|ajustar|anular|constancias`. Órdenes
  `registrar_retencion_recibida` (con `fecha` para el saldo inicial y `baseCentavos`), `marcar_retencion_descontada` y
  `retenciones_del_cliente`; aviso `retencion_por_anular`. Además, la causa `fel_anulada_en_la_sat` se lee ahora «Anulado por el
  emisor (SAT o talonario)» (respuesta del usuario; servidor y cliente). Pendiente: revisión de `seguridad` del archivo de
  constancias antes de unir, y la ISR con `>` frente al `>=` de compras (confirmar con el contador). Pantallas: LV-3c.
  Correcciones de revisión: la constancia del ISR no revisa el bloqueo del período (no cambia); el ajuste manual con notas
  de crédito vigentes guarda el monto equivalente sin notas; solo se informa retención sobre facturas y notas de débito
  (`documento_no_admite_retenciones`).
  Segunda revisión: lo informado sobre una factura con notas de crédito guarda el monto equivalente sin notas
  (`montoSinNotas`, compartido con el ajuste a mano); el ajuste por notas **no toca** una retención de un período ya
  declarado (queda como se declaró y sale el aviso «rectifique su declaración»). Pendiente: confirmar con
  `contador-guatemala` si con el control encendido debe rechazarse en vez de avisar.
- **2026-11-29 — LV-3, tercera revisión.** El IVA de un agente sin constancia ya no se bloquea por el mes de la factura
  (solo es con el que nace; se aplica en el mes de la constancia): ajustar, anular, cambiar período, informar y el
  ajuste por notas lo dejan pasar (`periodoQueBloquea`); ISR, factura especial y las que ya tienen constancia siguen
  bloqueadas. `AjustarRetencion` bloquea la factura antes que la retención y `delDocumento(…, true)` bloquea por id,
  como `RegistrarConstancia` (sin interbloqueos). El ajuste por notas conserva `monto_propuesto` y guarda el motivo
  manual detrás del de las notas (`motivo-del-ajuste-por-notas.ts`) para devolverlo al quitarlas.
- **2026-11-29 — LV-4 (Libro de ventas, servidor): bandeja de DTE emitidos de la SAT.** Migración `0004_lv4_bandeja_de_dte`
  (`lotes_de_dte`, `dte_emitidos`, `documentos.dte_emitido_id` y la función `security definer` `autorizacion_registrada_fuera`
  con la misma regla de «ocupa su número»: vigente o anulado en la SAT). Lector con el del core (`.xls`, `.xlsx`, CSV): los valores
  de la SAT pasaron a `core/intercambio/aplicacion/valores-de-la-sat.ts` y el mapa de «DTE emitidos» es un **supuesto** (no hay
  archivo real; **revisar con el primer cliente**). Casos de uso: importar (lote todo o nada, auditoría `corregir`), listar con
  propuesta (cliente por NIT, concepto del último documento, clase por IVA, localidad por establecimiento), completar, registrar
  (una transacción por fila, con `RegistrarDocumentoDeVenta`; cliente nuevo con la orden de Terceros), descartar y restaurar
  (auditan). Bloqueos: `factura_especial_de_compra`, `registrado_en_otra_empresa` y `anterior_a_la_fecha_de_inicio`; los DTE
  anulados en la SAT no se registran. Las bajas devuelven la fila a `pendiente` salvo la anulación por el emisor (SAT o
  talonario); el número de lo anulado por error o por no ser de la empresa queda libre. Permisos `documentos.importar` y
  `dte-emitidos.descartar`. Pendiente: pantallas (LV-4c), cuadre SAT contra libro (LV-5b), filtro de anteriores y la clase
  `exportacion` desde la columna «Exportación».
- **2026-11-29 — LV-4, correcciones de revisión.** Eliminar una factura limpia suelta la factura afectada de los borradores de
  nota de la bandeja que la apuntan (`soltarFacturaAfectada`, misma transacción). La bandeja propone y admite la clase `gravada`
  con IVA 0 en las familias que nunca llevan IVA (pequeño contribuyente, primario y pecuario…; `elTipoDeDteNoLlevaIva`); en
  una nota (hereda de la factura) se mantiene `exenta`. Pendiente: que `contador-guatemala` confirme la regla.
- **2026-11-29 — LV-4, nota sobre factura de la bandeja.** La clase fiscal de una nota de crédito o de débito con IVA 0 se
  decide por la familia de la factura que corrige (`ConsultasDeLaBandeja.tipoDelDocumento`): sobre pequeño contribuyente o
  primario y pecuario es `gravada`; sobre factura con IVA, `exenta`; sin factura asignada se mantiene `exenta`. Lo aplican la
  propuesta, `exigirBorradorValido` (al completar) y el confirmar (que usa la propuesta).
- **2026-11-29 — LV-5 (Libro de ventas, servidor): libro del período, PDF con folios, cifras para la declaración e ISR
  mensual.** Migraciones `0005_lv5_folios` (`foliacion_del_libro` y `emisiones_del_libro`, propias de ventas y con la
  exclusión de traslapes agregada a mano; la emisión guarda el `regimen_iva` del período) y `0006_lv5_isr_mensual`
  (`pagos_de_isr_mensual`). **Libro** (`GET /libro-de-ventas/libro/:periodo`, `/exportar`, `/pdf`, `POST …/emitir`,
  `GET …/emisiones`, `PUT …/foliacion`): tres tipos de columnas según el régimen (general con débito; de ingresos para
  pequeño contribuyente, no afiliado y derogados; primario y pecuario con ventas locales y exportaciones), título
  «Libro de ventas y servicios prestados» en el general y «Auxiliar…» en pequeño contribuyente y primario y pecuario
  (V-10, rige VC-P23 a mientras no se responda VC-P25). Las notas de crédito restan, las de débito suman; las **notas de abono
  (NABN)** van al final como anexo, en su columna y fuera de totales y operaciones; la **FESP** va en su columna
  («IVA retenido en su totalidad») con la base sin IVA, fuera del débito y de las operaciones. Los anulados «por el emisor
  (SAT o talonario)» (`fel_anulada_en_la_sat`) salen en cero con ese texto; los anulados por error de captura o por no ser
  de la empresa no salen (su número queda libre). Excel de tres hojas (Libro, Anexo de notas de abono, Resumen). PDF con las
  piezas de `core/impresion/pdf` (paginación con «Vienen» y «Van», folios, borrador, copia sin gastar folios, motivo al
  reemitir, huella con régimen y anulaciones). Permisos nuevos `libro.ver`, `.exportar`, `.emitir` e `isr-mensual.pagar`.
  **Cifras para la declaración:** Libro de ventas responde `libro-de-compras.cifras_para_la_declaracion` con `debito`,
  `ventas_gravadas_bienes`, `ventas_gravadas_servicios`, `ventas_exentas`, `exportaciones`, `ventas_locales`, `ingresos`,
  `cantidad_de_operaciones`, `monto_de_operaciones` y `retenciones_de_iva` (con constancia, sin FESP); un mes sin ventas
  da `0.00`, y `null` solo antes de la fecha de inicio de la empresa. **ISR mensual** (`GET /libro-de-ventas/isr-mensual/:periodo`,
  `POST …/pagado` y `…/pagado/anular`): regla de V-6 (sujeta a retención si hay retención de ISR vigente y la base pasa del
  mínimo; la nota sigue a su factura), impuesto del pago directo con el mismo cálculo por escalones de la retención sobre el
  total del mes, vencimiento al décimo día hábil del mes siguiente, avisos de retención sin constancia (mes cerrado) y de
  posible pago doble (con la marca de pagado; anular la marca se audita). **Límite del pequeño contribuyente:** aviso del
  80 % y del 100 % en el libro. Pendiente: pantallas (LV-5c), aviso del límite en la lista de documentos, cuadre SAT contra
  libro (LV-5b), reportes (LV-6); que `contador-guatemala` confirme que la FESP va por su base sin IVA, que las
  ventas exentas de IVA del ISR mensual son solo informativas (no restan de la base) y el tramo mensual (VC-P29); revisar
  con el primer cliente el formato real del PDF y de la bandeja.
- **2026-11-29 — LV-5, correcciones de la revisión.** El libro de ventas, el límite anual y el ISR mensual dejan fuera
  los documentos que no van en los reportes de la SAT (el recibo), como hace Libro de compras (`muestra_en_reportes_sat`).
  Los otros impuestos que se cobran de paso (INGUAT, timbre, IDP) ya no entran en `ingresos`, `ventas_locales` ni
  `exento_y_no_afecto` (solo en el total), igual que en el ISR mensual y en `ventasDelAnioHasta`. Pendiente: que
  `contador-guatemala` confirme la regla y si el libro de ingresos del no afiliado (§3.4, RECI) debe llevar los recibos
  (hoy no); y si los otros impuestos merecen una columna aparte (hoy solo suman al total).
- **2026-11-29 — LV-5, el recibo del no afiliado.** Corrige la exclusión anterior: en una empresa cuyo régimen de IVA
  copiado al documento es `no_afiliado` el recibo sí entra al libro de ingresos, a las cifras de la declaración
  (`ingresos`) y a la base del ISR mensual y del límite anual (§3.4, V-4); en los demás regímenes sigue fuera
  (`documentoCuentaEnReportes`). Se mantiene que el recibo no cuenta en `cantidad_de_operaciones` (pendiente de
  `contador-guatemala` si en el no afiliado debe contarse).
- **2026-11-29 — LV-5b (Libro de ventas): cuadre SAT contra libro, servidor y pantalla.** `GET /libro-de-ventas/cuadre/:periodo`
  (`libro.ver`, sin migración) compara la bandeja de DTE emitidos con los documentos del mes en cuatro listas (hasta 500
  filas y el total de cada una): DTE vigentes en la SAT sin registrar (pendientes o descartados), anulados en la SAT y
  vigentes en el libro (con `rectificar` y el aviso «rectifique ese mes» si el mes ya se declaró, V-11), montos distintos
  (total o IVA) y documentos vigentes con FEL que ninguna fila de la bandeja tiene. Sin nada importado del mes no compara
  (pide subir el archivo); un archivo subido el día del vencimiento de la declaración del IVA o antes se avisa como no
  definitivo (como L4 en compras). Pantalla «Cuadre con la SAT» (menú de reportes). El mapa de columnas del archivo sigue
  siendo supuesto: **revisar con el primer cliente**. Pendiente: que el cuadre también liste lo anulado en el libro por
  la SAT pero vigente en el archivo (el diseño no lo pide) y ofrecer ahí el enlace a la bandeja cuando exista LV-4c.
- **2026-11-29 — LV-5b, correcciones del cuadre.** `sinRegistrar` también lista el DTE vigente en la SAT cuyo registro
  del libro está anulado (p. ej. «Anulado por el emisor (SAT o talonario)» sin que la SAT lo haya anulado): ya no da
  «cuadra». `documentosSinDte` excluye los documentos en moneda extranjera (la bandeja solo recibe quetzales; avisarlos
  aparte queda pendiente). Pruebas de API para ambos. Revisar con el primer cliente.
- **2026-11-29 — LV-5b, segunda ronda del cuadre.** Cada fila de `sinRegistrar` trae `razon` (`por_registrar`,
  `anulado_en_el_libro`, `en_otro_periodo`), `documentoId` y `periodoDelLibro`: el DTE registrado en el libro de otro mes
  (error de captura de fecha) ya no deja «cuadra» y sale de `montosDistintos`. La pantalla dice «Registrado, anulado en el
  libro» con su texto propio y enlaza al documento. `usarCuadre` borra el resultado al cambiar de mes, descarta
  respuestas viejas y muestra el fallo en vez del mes anterior. Pruebas de dominio, API y cliente. Revisar con el primer
  cliente.
- **2026-11-29 — LV-6 (Libro de ventas): reportes de §14.1, servidor.** `GET /libro-de-ventas/reportes/<reporte>` y
  `…/exportar` (permisos nuevos `libro-de-ventas.reportes.ver` y `.exportar`; rango `desde`/`hasta` `AAAA-MM`, hasta 24
  meses; el corte `AAAA-MM-DD` y el año `AAAA` por omisión son los de hoy). Siete reportes con la misma forma
  (`DefinicionDeReporte`, como los análisis de compras): `debito-fiscal` (un renglón por mes, también sin ventas; bases por
  rubro, IVA de facturas, notas de débito y de crédito; el mes cuadra con el resumen del libro),
  `retenciones-recibidas` (vigentes por cliente, regla y mes de aplicación, con constancia o sin ella),
  `retenciones-sin-constancia` (por cliente y antigüedad desde `descontada_en`, tramos fijos 30/60/90 días),
  `ventas-por-cliente`, `ventas-por-concepto` (notas de crédito restando), `ventas-de-activos-fijos` (líneas del concepto
  de sistema, con si ya llegaron a su destino) y `ventas-del-anio-del-pequeno-contribuyente` (12 meses contra el límite
  de la instalación, con los avisos del 80 % y el 100 %). Cuentan los mismos documentos que el libro: vigentes, de los
  reportes de la SAT, sin abonos ni factura especial recibida. El libro del período (primer renglón de §14.1) ya existía
  (LV-5). Sin migración. La respuesta del número libre tras «no corresponde a la empresa» y el texto «Anulado por el emisor
  (SAT o talonario)» ya venían de pasos anteriores. Pendiente: pantallas (LV-6c); el IVA por rubro (hoy solo la base por
  rubro), tramos configurables de la antigüedad y si la factura especial recibida debe verse en ventas por cliente (hoy
  fuera, como en el libro) los valida `contador-guatemala`; `rango-de-periodos` y `dineroEnTexto` están copiados de
  Libro de compras (candidatos a `core`).
- 2026-11-29: LV-6, corrección del reporte «Retenciones recibidas»: los totales van por grupo (IVA, ISR y factura
  especial, cada uno con y sin constancia) para que el IVA con constancia coincida con el crédito del libro; el Excel
  suma la columna «Impuesto». La fila del reporte trae `origen`.
- **2026-11-29 — LV-6c (Libro de ventas): pantalla «Reportes de ventas».** Una página con siete pestañas (débito fiscal,
  retenciones recibidas, sin constancia, por cliente, por concepto, activos fijos y año del pequeño contribuyente) en
  Reportes del menú (`/libro-de-ventas/reportes`, permiso `libro-de-ventas.reportes.ver`). Cada pestaña pide solo su
  parámetro (meses desde/hasta con tope de 24 y mensaje de cómo corregirlo, fecha de corte o año), muestra cifras
  destacadas y una tabla genérica que se desplaza dentro de su marco (sin desplazamiento horizontal de la página), con
  estado vacío útil; Excel (`reportes.exportar`) e Imprimir con el encabezado de empresa, NIT, parámetros y quién emitió.
  Lógica pura con pruebas (`datos-del-reporte`, `tablas-de-reportes`). El libro del período con su PDF y los datos para
  la declaración siguen en LV-5c.
- **2026-11-29 — LV-3c (Libro de ventas, cliente): retenciones recibidas y constancias.** Dos pantallas con pestañas
  (`/libro-de-ventas/retenciones` y `/constancias`, sección Operación, permiso `retenciones.ver`). Retenciones: tarjetas
  con filtros (cliente, período en que cuentan, con o sin constancia, estado; por omisión todo lo vigente), estado en
  insignia (esperada, informada, con constancia, descontada, anulada) y marca de indebida; acciones ajustar monto,
  cambiar período y anular en una sola ventana con motivo y resumen de lo que va a pasar; «Informar retención» de una
  venta registrada o de un saldo inicial. Constancias en lote: se marcan retenciones (solo caben las del mismo cliente e
  impuesto, con el porqué a la vista), la barra fija muestra cuántas y cuánto suman, y la ventana trae el total ya sumado,
  avisa la diferencia si el papel dice otra cosa, deja adjuntar PDF o foto y, si el servidor responde
  `periodo_de_aplicacion_declarado`, abre sola la elección de otro período con su motivo. Constancias: lista, detalle con
  sus retenciones, ver/subir/reemplazar archivo y anular con motivo (suelta sus retenciones). La causa de anulación
  `no_corresponde_a_la_empresa` avisa que su número queda libre (respuesta del usuario, 2026-11-24); el texto «Anulado por
  el emisor (SAT o talonario)» ya estaba. Pruebas del cliente: validaciones, selección, filtros y textos. Pendiente: el DTE de
  retenciones solo trae `documentoId` y `clienteId` (el cliente se nombra con el catálogo y el documento se abre con
  enlace; pedir `serie`/`numero` al servidor mejoraría la lista); las acciones se ocultan por el `estadoVisible` y no por
  banderas `puedeAjustar`/`puedeAnular` del servidor; el archivo de la constancia se probó solo con datos de prueba
  (revisar con el primer cliente).
- 2026-11-29 · LV-3c, corrección: la retención «descontada sin constancia» ya se puede marcar para una constancia (antes solo
  esperada e informada); ajustar y anular siguen solo para esperada e informada. El filtro «Sin constancia» ya la incluye (el
  servidor filtra por `constancia_id` nulo); un filtro propio «Descontadas sin constancia» y usarlo por omisión quedan como
  desviación del diseño, pendiente de decidir (pedirá un valor nuevo en el filtro del servidor).
- **2026-11-29 — LV-4c (Libro de ventas, cliente): bandeja «DTE emitidos (SAT)».** Pantalla en `/libro-de-ventas/dte-emitidos`
  (sección Operación, permiso `documentos.importar`; cuatro pestañas: Pendientes, Registrados, Descartados y Bloqueados).
  Cargar el archivo (resumen del lote con rechazos y avisos), filtros (texto, tipo, estado en la SAT y fechas), marcar la
  página o todo el filtro (se conserva entre páginas), barra fija con lo que se registraría y por cuánto (la nota de crédito
  resta; los anulados en la SAT no cuentan), «Completar» en lote (concepto, bien o servicio, clase, cartera si el módulo
  está activo, y «usar la propuesta» de concepto y clase; cliente y factura de la nota solo con una fila), «Registrar» con
  resumen previo (documentos, total, IVA, clientes nuevos por NIT que el usuario confirma como persona o empresa; sin
  `clientes.crear` se dejan fuera con el motivo), envío en tandas de 100 con avance, resultados por fila con el camino para
  corregir cada error, descartar con motivo y restaurar. Los bloqueos se explican en palabras. No hay vista previa ni
  «abrir en el formulario» (el servidor no los ofrece): lo que falta se dice en la tarjeta y el servidor decide al
  registrar. Anular desde la ficha usa el texto «Anulado por el emisor (SAT o talonario)» (ya estaba). 7 archivos de
  pruebas nuevos de la lógica pura. Pendiente: filtro «ocultar anteriores» y cuadre contra el libro (LV-5b, servidor aún
  sin hacer), y **revisar con el primer cliente** el mapa de columnas del archivo (supuesto del servidor).
- **2026-11-29 — LV-5c (Libro de ventas, pantallas): libro del período y datos para el ISR mensual.** Dos pantallas nuevas
  en Operación, ambas con `libro.ver`: **Libro de ventas** (`/libro-de-ventas/libro`: tabla con las columnas que manda el
  servidor según el régimen del mes, notas de crédito en rojo, anulados por el emisor en cero con el texto «Anulado por el
  emisor (SAT o talonario)», anexo de notas de abono al final, avisos del servidor, resumen con débito fiscal u ingresos,
  operaciones y documentos por tipo; Excel con `libro.exportar`; borrador PDF; emisión con folios y corrección del último
  folio con `libro.emitir`, con el resumen de folios y el motivo al reemitir; emisiones del período con su copia) y **Datos
  para el ISR mensual** (`/libro-de-ventas/isr-mensual`: cifras del SAT-1311, ISR por pagar, vencimiento con los días que
  faltan, facturas con su clasificación y estado de retención en pestañas, avisos del servidor, marcar el mes como pagado
  con fecha y número de formulario y quitar la marca con motivo, con `isr-mensual.pagar`; si la empresa no está en el
  opcional simplificado dice por qué no aplica). El resumen del libro enlaza a «Datos para el SAT-2237» de Libro de compras
  solo si ese módulo está activo y el usuario puede verlo. Sin Excel de importación (operación). Un mes con `aplica = false`
  no ofrece la marca de pagado; con impuesto en cero tampoco. Las piezas de emisión con folios se copiaron de Libro de
  compras (los módulos no se importan entre sí). Pendiente: el aviso del límite anual ya llega en los avisos del libro, pero
  falta en la lista de documentos; cuadre SAT contra libro (LV-5b); reportes (LV-6); revisar con el primer cliente el
  formato real del PDF y la bandeja.
- **2026-11-29 — MM-D1 (Multimoneda, servidor): calculadora del diferencial cambiario B y C, reporte y lista por revisar.**
  `preguntarATodos` ya existía (EM-2). Contrato en `core/contratos/multimoneda.contratos.ts`: preguntas
  `multimoneda.partidas_en_moneda_extranjera` y `multimoneda.operaciones_con_tipo_por_revisar` (`PartidaEnMonedaExtranjera`,
  `OperacionConTipoPorRevisar`) y, en `libro-de-compras.contratos.ts`, la orden `libro-de-compras.regimen_en_la_fecha` (solo el
  tipo: la atiende MM-L2). Dominio de `multimoneda` (`dominio/`): `calcularDiferencial` con dos estrategias (`MetodoAcumulativo`
  y `MetodoConReversion`, fondo, partida y realizado puntual), `sugerirTratoFiscal` (cuadro del dictamen §5), totales por
  naturaleza y `revisarOperacion`. Casos de uso `ReporteDelDiferencial` y `OperacionesPorRevisar` sobre puertos; rutas
  `GET /api/multimoneda/diferencial`, `…/exportar` y `…/por-revisar` con los permisos nuevos `multimoneda.diferencial.ver` y
  `.exportar`. Decisiones: lo realizado se mide contra el valor en libros de la partida repartido en proporción a lo liquidado
  (la última liquidación se lleva el resto, sin residuo de redondeo); el método C reparte el valor original igual, por saldo
  acumulado; una partida con hechos que no cuadran (`PartidaIncoherente`) o sin tipo de cierre (`TipoDeCierreFaltante`) corta
  el reporte con 422; sin Libro de compras o sin régimen el reporte dice «sin régimen, no se sugiere». Pruebas: unidad del
  dominio con 300 escenarios al azar por sentido (invariantes de §8.3 y cruce de año), de los casos de uso y de API con módulos
  de prueba que responden por el mediador. Pendiente: MM-B5 y MM-C6 (respuestas reales), MM-D2 (cliente).
- **2026-11-29 — MM-D1, correcciones de revisión.** (1) Con el método C el reporte contaba el no realizado acumulado como
  efecto del mes: ahora cada línea trae `reversionCentavos` (el no realizado del cierre anterior, valor original contra el
  tipo de inicio, con signo de efecto; cero con B y en partidas nacidas en el mes), `resultadoCentavos` es realizado + no
  realizado + reversión, los totales la suman, la sugerencia fiscal del no realizado usa el efecto del mes y el Excel tiene su
  columna; la suma mensual del resultado de C es lo realizado (prueba de invariantes). (2) `tipo_anterior` solo si el tipo
  vigente hoy es de una fecha posterior a la del tipo usado (`revisarOperacion` recibe fecha y tipo; sin vigente no se marca
  nada); así un pago de sábado con el tipo del viernes ya no sale por revisar. Diseño §8.6 ajustado. Pendiente: el cliente
  (MM-D2) debe mostrar la columna de reversión con el método C.
- **2026-11-29 — MM-D1, corrección en cuentas bancarias con C.** La reversión del no realizado del cierre anterior se calculaba como cero con saldo cero al inicio aunque el costo histórico dejara residuo (se contaba dos veces); ahora se calcula siempre salvo que la cuenta nazca en el mes (con saldo cero el valor al inicio es 0). Prueba de invariantes de fondos B = C con meses en saldo cero.
- **2026-11-29 — MM-D2 (Multimoneda, cliente): reportes «Diferencial cambiario» y «Operaciones por revisar».** Menú Multimoneda →
  Reportes, ambos con `multimoneda.diferencial.ver`; el Excel del diferencial con `.exportar`. Diferencial: filtro de mes (campo
  `month`, nuevo tipo de `CampoTexto`) y moneda (por nombre, «Todas»); cifras (realizado, no realizado, reversión solo con el método C,
  ganancias, pérdidas y resultado), resultado por naturaleza, tarjetas en celular y tabla desde `xl` y en papel, la sugerencia fiscal
  bajo cada partida, avisos, tipos de cierre, fuente y leyenda fiscal al pie; imprime con el encabezado común. Ganancia y pérdida llevan
  texto además del color. Por revisar: rango de fechas (90 días por omisión), tarjetas con tipo usado, vigente, diferencia en quetzales
  y motivo en palabras; no corrige nada y enlaza a la operación. Lógica pura con pruebas (`filtros-del-diferencial`,
  `etiquetas-del-diferencial`, `filtros-por-revisar`, `etiquetas-por-revisar`, `cargador-de-consulta`).
  Corrección: la diferencia de «por revisar» sale con signo neutro («+Q 50.00 más en quetzales», sin color de ganancia o pérdida, porque
  depende de si la operación es activo o pasivo); el diferencial muestra por naturaleza realizado, no realizado, reversión (método C),
  ganancias, pérdidas y resultado. Pendiente: el Excel del diferencial no trae los totales por naturaleza (servidor).
- **2026-11-25 — CT-3 (Contabilidad, servidor): períodos, partidas y líneas.** Migraciones `0005_ct3_periodos_y_partidas` y
  `0006_ct3_disparadores_y_auditoria` (disparadores `lineas_solo_en_borrador`, `partida_al_contabilizar`, `partida_inmutable`,
  `partida_solo_se_borra_en_borrador` y `periodo_al_cambiar`, y auditoría permanente de partidas y períodos). Partidas
  manuales con borrador, envío, aprobación opcional (`contabilidad.partidas.requieren_aprobacion`), contabilizar con número
  correlativo por año, anular (período abierto) y reversar (otra partida `correccion` con líneas inversas), respaldo
  (archivo o referencia escrita) y los permisos de §9.1. Pruebas de los disparadores con SQL directo. Decisiones y
  diferencias con el diseño en §5.5 del diseño; pendiente la regla de P-1 (respaldo obligatorio en `diario`) y el cliente
  (CT-3c).
  Correcciones de la revisión: la cuenta con líneas no cambia de naturaleza, tipo ni deja de ser de detalle y con saldo no
  se inactiva (`cuenta_con_movimientos`, 422); la fecha de inicio no cambia con partidas contabilizadas
  (`inicio_con_partidas`, 422); la reversa no lleva fecha anterior a la original (`fecha_anterior_a_la_original`, 400).
  Se dejaron de versionar los archivos de `almacenamiento-pruebas/` de la raíz.

  Contabilizar y aprobar vuelven a revisar las líneas con el estado actual de las cuentas (auxiliares, cuentas de
  control con permiso) y recalculan `es_conciliatoria`; la reversa copia el valor de la original.

  Carreras con las cuentas y el inicio: las cuentas de las líneas se leen con `for share` (por id) al crear, editar,
  contabilizar, aprobar y reversar; contabilizar y aprobar leen el inicio con bloqueo compartido y revisan de nuevo la
  fecha (no anterior al inicio; la apertura, en el inicio). Una partida manual no lleva fecha anterior al inicio ni la
  reversa (`fecha_anterior_al_inicio`, 400); si el contador permite lo contrario, se decide en §5.5 del diseño.

- **2026-11-29 — CT-3: anular y reversar piden `en-cuentas-de-control`.** `AnularPartida` y `ReversarPartida` reciben los
  permisos de quien opera y, si alguna línea cae en una cuenta de control (con el estado actual de las cuentas), exigen
  `contabilidad.partidas.en-cuentas-de-control` (`cuenta_de_control_sin_permiso`). Las partidas de tipo `automatica` se
  rechazan en ambas (`partida_automatica_no_se_cambia_a_mano`, 422): las cancela o reversa su hecho (CT-4). La reversa
  no revisa auxiliares nuevos de las cuentas (copia las líneas de la original). Pruebas de casos de uso y de API.

- **2026-11-29 — CT-4 (Contabilidad, servidor): hechos, procesamiento por el aviso y reglas de Libro de compras y Cuentas por
  pagar.** Migración `0007_ct4_hechos` (tabla `hechos` con RLS de leer, agregar y cambiar, y la llave foránea de
  `partidas.hecho_evento_id`). Contabilidad escucha `core.eventos_registrados` dentro de la transacción de quien publica:
  anota el hecho, arma la partida automática en un punto de guardado (`aislar`) y, si falla con un error esperado, deja el
  hecho `con_error` sin romper la operación; cancelar algo de un período cerrado es veto (`periodo_contable_cerrado`) y el
  reproceso (`POST /contabilidad/hechos/reprocesar`, `GET /contabilidad/hechos`) convierte esos vetos en reversas. Reglas puras
  (Strategy) de `documento_registrado` v2 (con E-2), `documento_anulado` v2 y `documento_eliminado` v2 (con V-5), y de Cuentas
  por pagar (pagos con V-4, ajustes, reintegros, retiros; autorizar y desautorizar sin partida). Prerrequisitos hechos aquí:
  **CT-0a2** en Libro de compras y Cuentas por pagar (publican con `publicadorDeEventos` dentro de la transacción; en Cuentas
  por pagar con `ejecutarYPublicar`) y **CT-0b** (los tres eventos de Libro de compras en versión 2). Pendiente: **CT-0d**
  (destino del faltante: la liquidación con faltante queda `con_error: destino_del_faltante_desconocido`), la cuenta
  bancaria del depósito en `reintegro_registrado` (usa el enlace general, revisar con el primer cliente) y la contradicción
  §3.2/§3.6 sobre lo anterior al inicio (se siguió §3.2; decidir al programar CT-6). La lista de partidas acepta
  `origenDocumentoId`. Pruebas: reglas, casos de uso con dobles, API de punta a punta (registrar, eliminar, anular, veto,
  falta de enlace y reproceso, pagos, aislamiento, permisos) y medición de R-3: 5,000 documentos del libro en una sola transacción, ≈ 130 s (26 ms cada uno). Detalle en §5.7 del diseño.
  Correcciones de la revisión: E-2 con la emisión real de la factura anterior al inicio; candado por evento contra dos reprocesos
  a la vez; `cuentaBancariaId` en `retiro_liquidado` y `reintegro_registrado`; y anotado en §5.7 el pendiente de la categoría del
  proveedor (la llave sale de la categoría al contabilizar, decidir con el arquitecto y el contador).
  Segunda revisión de CT-4: candado por empresa («contabilizar») antes de tocar períodos o correlativo, contra el interbloqueo
  entre un reproceso y una operación en línea; una baja que llega antes que su alta queda `con_error: alta_por_contabilizar`
  y se reprocesa tras el alta (cierra el pendiente 3 de §5.7); el reintegro en efectivo usa `efectivo_para_pagos` en vez de
  `caja_chica` (pendiente: el contador decide si hace falta un rol propio).
- **2026-11-29 — CT-6 (Contabilidad, servidor): apertura de la contabilidad.** Bancos y Cuentas por pagar responden
  `contabilidad.saldos_de_auxiliares` (Bancos: saldo en libros por cuenta bancaria; Cuentas por pagar: Proveedores neto por
  tercero y categoría con las reglas de los reportes y, solo con `proposito = apertura`, las retenciones por practicar como
  `retenciones_de_apertura`). Contabilidad pregunta siempre al día anterior al inicio contable y arma una partida `apertura`
  contabilizada por módulo contra la puente (sin migración: `origen_modulo` = módulo, `origen_documento_id` = la empresa); responde
  `empresas.revisar_cierre_de_carga` con lo que quedaría en la puente (`puente_de_apertura_no_cuadra` pide motivo,
  `sin_partida_de_apertura` avisa) y atiende `carga_por_cerrar` (arma) y `carga_por_reabrir` (anula con rastro; veto si el mes
  está cerrado). Caso b al iniciar o al cambiar la fecha o el caso, con vista previa
  (`GET /contabilidad/inicio/vista-previa-de-aperturas`) y `POST /contabilidad/inicio/aperturas` para armarlas cuando aún faltaban
  las cuentas y los enlaces (el inicio no falla por eso). Excel de la partida del contador en `/contabilidad/inicio/apertura/…`
  (cada fila una línea de una sola partida en borrador; permisos `inicio.importar` e `inicio.exportar`). Las aperturas de los
  módulos no se anulan ni se reversan a mano. Pendiente: lo anterior al inicio registrado tarde (§3.2 contra §3.6, decide el
  contador), pagos por aplicar y efectivo para pagos en las respuestas, y el cierre mensual con `retenciones_de_apertura` con
  saldo (CT-7). Detalle al final de §3.6 del diseño.
- 2026-11-29 · Corrección de CT-6: (1) el inicio leído con bloqueo exclusivo toma antes el candado de contabilizar de la
  empresa, igual que quien contabiliza (se evita el interbloqueo 40P01 con un pago); (2) la apertura de Cuentas por pagar
  solo asienta las retenciones de saldos iniciales con saldo al corte, y avisa como pendiente las de los ya pagados; (3) lo
  anterior al inicio registrado tarde se contabiliza con fecha = inicio cuando la apertura ya está armada. (2) y (3) son
  decisiones provisionales: confirmar con el contador.
- 2026-11-29 · Corrección de CT-6 (ronda 2): (1) un módulo sin saldos pero con pendientes (p. ej. Cuentas por pagar con todo
  pagado al corte y retenciones por practicar) ya no pierde su aviso: queda en la apertura con `lineas` vacías, no arma
  partida y sale en la vista previa y en la revisión del cierre; (2) al cancelar las aperturas (reapertura de la carga o cambio
  del inicio) se anulan también las partidas de hechos anteriores al inicio registrados tarde (con fecha = inicio) y esos hechos
  quedan `anterior_al_inicio`, para no contarlos dos veces al volver a armar con los saldos al corte.
- 2026-11-29 · CT-6c (Contabilidad, cliente): Inicio con vista previa de aperturas. La pantalla Inicio muestra el panel
  «Apertura de los módulos» (`PanelDeAperturas`): con la fecha del formulario pide `GET …/inicio/vista-previa-de-aperturas`
  (espera 400 ms a que termine de escribirse; gana la última pedida) y lista por módulo sus líneas (debe o haber), el saldo
  neto y la diferencia de la puente, con avisos (enlaces que faltan por nombre de rol, pendientes de cada módulo, partida
  del contador ausente o puente descuadrada). Si el inicio está guardado y el servidor no ha puesto `iniciadaEn`, con
  `contabilidad.inicio.editar` y la fecha del formulario sin cambios sobre lo guardado, ofrece «Armar las aperturas»
  (`POST …/inicio/aperturas`) con confirmación que resume los módulos; si no, muestra «Armada». Nada de reglas en el
  cliente: todo sale de la respuesta. Corrección menor: el formulario ya no arrastra `iniciadaEn`/`iniciadaPor` al guardar.

- **2026-11-29 — CT-3c (Contabilidad, cliente): Partidas (lista, nueva, ficha).** Rutas `/contabilidad/partidas`, `…/nueva`,
  `…/:partidaId` y `…/:partidaId/editar` (sección Operación, sin Excel). Lista con filtros (texto, tipo, estado, fechas) y «ver
  más»; formulario con líneas, cuadre en vivo, «Agregar línea» que trae lo que falta y salidas «Guardar borrador», «Guardar y
  enviar a aprobar» o «Guardar y contabilizar» según `requieren_aprobacion` y permisos, con resumen de confirmación; ficha con
  acciones por estado, motivo al anular o reversar (con fecha), respaldo adjunto y enlaces entre original y reversa. Pruebas de
  la lógica pura (montos, cuadre, acciones, filtros, opciones). Sin cambios de servidor. Decisiones y pendientes: el selector
  de tercero de las líneas llama a `GET /terceros` con un servicio propio de Contabilidad (`terceros-para-partidas.api.ts`)
  porque los módulos no se importan: **revisar si conviene un selector de terceros en el core**; las cuentas se ordenan por
  código; la regla P-1 (respaldo obligatorio en `diario`) no se programó en servidor, así que el cliente no la anticipa;
  `GET …/por-documento` sigue pendiente (CT-5c); los errores por línea del servidor se muestran juntos sobre el cuadre.
- **2026-11-29 — LV-5r (Libro de ventas): foliación según el régimen (VC-P25 = c; VC-P24 = No).** Solo el régimen general emite el
  libro con folios. En primario y pecuario y en el pequeño contribuyente el libro es un auxiliar: emitir responde 422
  `libro_auxiliar_sin_folios` sin gastar folios ni crear emisión, el libro del período informa `auxiliar` y `nota`, y el PDF (ruta
  del borrador, archivo `...-auxiliar.pdf`) lleva el sello «AUXILIAR — sin folios»; el del pequeño contribuyente, la nota «Su libro
  habilitado es uno solo de compras y ventas». Libro de compras hace lo mismo solo para el pequeño contribuyente (sin tocar sus
  migraciones). Sin migraciones: el sello y la nota viven en `core/impresion`. LV-8 descartado; LV-7 sin programar hasta el primer
  cliente agropecuario. Diseño `diseno-cuentas-por-cobrar-y-ventas.md` con las dos respuestas. Pendiente: la pantalla (LV-5c) debe
  ocultar «Emitir» cuando `auxiliar` y ofrecer «Bajar PDF auxiliar».

- **2026-11-29 — LV-5r (hallazgo de revisión): el libro de compras informa que es auxiliar.** `LibroDto` de compras gana `auxiliar`
  y `nota` (desde `armado.auxiliar`, igual que ventas) y el borrador del pequeño contribuyente se baja como
  `libro-de-compras-AAAA-MM-auxiliar.pdf`. Pruebas de API en `libro-de-compras-libro-auxiliar`. Pendiente: la pantalla de compras
  (`SalidasDelLibro.vue`) debe ocultar «Emitir» y «Corregir último folio» cuando `auxiliar` y ofrecer «Bajar PDF auxiliar».

- **2026-11-30 — VYC-Fc (Ventas y cobros, cliente): «Funciones de Ventas y cobros» y menú según interruptores.** Pantalla `/cuentas-por-cobrar/funciones` (permiso `funciones.configurar`, sección Administración): cuatro interruptores con su ayuda; apagar la cartera apaga el crédito a la vista y el crédito se bloquea sin cartera (el servidor valida igual). Al cambiar aparece «Lo que va a pasar» (qué se enciende, qué se apaga y qué implica) y el motivo; guardar pide confirmación con el mismo resumen. El conteo valuado y la segunda persona **no se adivinan**: aparecen solo cuando el servidor responde `existencias_sin_conteo` o `autorizacion_requerida`. Al guardar se recarga la sesión para que el menú cambie al instante. Core: `EntradaMenu.requiereFuncion` y `RouteMeta.requiereFuncion` (clave de configuración booleana, p. ej. `cuentas-por-cobrar.funciones.caja`) ocultan la entrada y mandan la ruta a «sin permiso»; `sesion.funcionEncendida(clave)`. Los otros carriles solo ponen `requiereFuncion` en sus entradas y rutas.
- **2026-11-30 — VYC-0 (y LV-C): ajustes a lo ya programado.** Nombre visible «Ventas y cobros» en Bancos y en Libro de ventas
  (§24.6-A). Libro de ventas con la cartera apagada (§24.6-B, §24.8-A): orden `cuentas-por-cobrar.admite_documentos_nuevos`,
  `DestinosDeVenta.admitenNuevos`, sin destino automático, `cartera_apagada` si se pide a mano y la nota conserva el destino de
  su factura (con el módulo desactivado se registra sin enviarse). El cliente usa `usarCarteraEncendida`. LV-C: migración
  `0007_lv_c_identidad_fel` con el único `documentos_identidad_fel_unica` y su prueba. Pendientes: la traducción
  `documento_con_venta` al eliminar un documento ligado espera a la llave de `ventas` (VYC-E1); el ajuste de Bancos
  (§24.6-C) es de VYC-F.

- **2026-11-30 — LV-C completo: `documento_con_venta`.** Eliminar en Libro de ventas un documento al que apunta una llave
  (la de `ventas` o la de `certificaciones_fel`, VYC-E1) deja de dar «en uso» genérico: el repositorio traduce la violación
  de llave foránea a `DocumentoConVenta` (`documento_con_venta`, 422). Prueba de API con una tabla de apoyo que hace de llave.
- **2026-11-29 — VYC-E1 (Ventas y cobros, servidor): las tablas del primer bloque.** Módulo `cuentas-por-cobrar` («Ventas y
  cobros», esquema `cuentas_por_cobrar`, `dependeDe: ['terceros']` y `usaTablasDe` de Inventarios, Libro de ventas, Libro de
  compras y Bancos), con permisos y configuración declarados. Migración `0000`: cajas y accesos, medios, conceptos, formas
  de venta, numeraciones de control, productos, combos, menús, funciones de la empresa, inventarios periódicos, turnos,
  arqueos, autorizaciones, movimientos de caja, lotes de importación, certificaciones FEL, ventas, líneas y pagos
  (sin las llaves a la cartera ni `regularizaciones`: E2 y E3). Migración `0001` (`--custom`): `preparar_empresa` (fila de
  funciones, caja directa y numeraciones `RC` y `RP`, también para las empresas que ya existían), disparadores de las cajas
  y de las certificaciones (SQLSTATE `AR002` = 409 `certificacion_fel_inmutable`) y la auditoría permanente. RLS por caja con
  `politicaPorAlcanceOSi` (core): en la directa cada vendedor ve solo lo suyo. Todas las tablas clasificadas en
  `RESTRICCIONES_DE_PRIVILEGIOS` (`cajas` en `null`: la protegen disparadores). Pruebas de checks, RLS, disparadores y alta.
- **2026-11-29 — VYC-E2 (Ventas y cobros, servidor): las tablas de la cartera.** Migración `0003_vyc_e2_cartera` (la numeración
  del diseño corrió un lugar: la `0002` ya era de E1): `documentos` (origen `libro_de_ventas`, `saldo_inicial`,
  `venta_de_control` y `sin_auxiliar`; estado `sustituido`; contraseña del cliente), `cobros` (formas `caja`, `directo`, `tarjeta`;
  recibo numerado con `documento_de_recibo` generado y llave a la numeración; llaves a la caja en una sola dirección con el tipo
  del movimiento; rechazo sin movimiento si nunca lo tuvo; anticipos con fecha pactada y DTE por autorización, serie y número),
  `aplicaciones_de_cobros` (con `trasladada_de_id` y `cruce_id`), `aplicaciones_de_abonos`, `retenciones_aplicadas`,
  `retenciones_de_venta` (RLS por caja, con la directa por `creado_por`), `cruces_de_saldo`, `devoluciones` y
  `devoluciones_de_saldo`, `ajustes_de_saldo`, `castigos` y `recuperaciones`, `condiciones_de_cliente` (por cuenta: trabajador y
  autorización) y `condiciones_de_credito` (por empresa, VU-P9 = a). Las llaves entre ventas y cartera quedan puestas
  (`ventas.cargo_id`, `documentos.venta_id`, con sus únicos nuevos). Migración `0004` (`--custom`): auditoría permanente
  (`cobros`, `castigos`, `documentos`, `devoluciones`, `ajustes`, `cruces`) y las dos funciones `security definer`
  `numeracion_en_uso` y `continuidad_de_numeracion` (SEG-NC4 a). Los permisos y la configuración de la cartera quedan
  declarados en `modulo.ts`. Todas las tablas nuevas están en `RESTRICCIONES_DE_PRIVILEGIOS`. **Pendientes:** los montos en
  quetzales de Multimoneda y sus llaves con moneda (hoy `moneda` y `tipo_de_cambio` con el check `solo quetzales`), y las
  llaves de `retenciones_aplicadas` y `retenciones_de_venta` hacia `libro_de_ventas.retenciones_recibidas`, que llegan con LV-3.
- **2026-11-29 — VYC-E3 (Ventas y cobros, servidor): las tablas de las regularizaciones.** Migración `0006_regularizaciones`
  (la numeración real sigue a la de E2, no a la de §24.4): `regularizaciones` (caja única, forma formal por llave con la clase,
  `certificacion_id` y `origen_de_certificacion` no nulos, únicos por certificación y por número, anulación completa con su
  fecha, alcance por caja) y `regularizacion_ventas` (llave a la regularización y a la venta por la misma caja; único parcial de
  venta vigente). Sin `dte_de_ventas`: lo absorbe `certificaciones_fel`. La base impide que una regularización tome la
  certificación de una venta formal (H3); ni la certificación ni su origen se actualizan. Ambas tablas están en
  `RESTRICCIONES_DE_PRIVILEGIOS` (sin `delete`). **Quedan al dominio** (VCJ-9): que la suma de montos cuadre con el total, que la
  venta sea de control y del mismo cliente, y que la venta de control con DTE externo reuse su certificación.
- **2026-11-29 — AF-12 y AFI-8 (Activos fijos, servidor): inventario físico.** Migración `0012_af12_inventarios` con `inventarios`,
  `inventario_lineas` e `inventario_sobrantes`, y las llaves de `bajas.inventario_id` y `traslados.inventario_id`. Abrir copia la lista
  esperada (con la cantidad de cada activo), contar por id (QR) o código con cantidad encontrada en los grupos, sobrantes, cerrar
  con confirmación de pendientes y anular (audita). Al cerrar se proponen, sin guardarlas, la baja del faltante (dividiendo el grupo:
  2 de 50 sillas) y el traslado de lo hallado en otra localidad; las hacen `bajas` y `traslados` con `inventarioId` y exigen un
  inventario cerrado que las proponga. La baja por faltante ya exige su inventario. Permisos `activos-fijos.inventarios.*`. Pruebas:
  44 de dominio y casos de uso, y 9 de API; pendientes el hallazgo del cierre, el acta y la foto del sobrante, y AF-12c (pantallas).
- 2026-11-29: **AF-12c** (cliente de Activos fijos): «Inventario físico» en el menú de operación. Lista con filtro por estado y
  ventana para abrir (localidad o toda la empresa, quiénes cuentan). Pantalla de conteo para el teléfono con el lector de códigos
  del core (`usarLectorDeCodigos`, que suelta la cámara si la pantalla se cierra antes de que llegue el permiso) y escritura con
  Enter: el QR trae la URL de la ficha y de ahí sale el id. Una pieza se anota de una vez; un grupo pide las unidades encontradas
  (avisa si son más de las esperadas); «Está aquí / En otra localidad / No lo encontré»; lo que no es de la lista se confirma antes
  de anotarlo como sobrante. Cierre con resumen y confirmación de pendientes; anulación con motivo. Ya cerrado, las propuestas:
  dar de baja los faltantes elegidos con una sola fecha, descripción y autorización (una baja con acta por cada uno, ligadas al
  inventario) y un traslado con boleta por localidad de destino (reusa la ventana de traslado). Pruebas: 25 nuevas de lógica pura.
  Pendiente: acta imprimible, foto y regularización del sobrante, y que `GET …/ubicaciones` admita `inventarios.crear` (hoy exige
  `activos.ver`: quien abre o cuenta sin ese permiso ve el inventario como de toda la empresa y sin localidades).


- **2026-11-29, TC-1 (datos de Bancos para la tarjeta de crédito).** Migración Bancos `0042_tarjetas_de_credito` (§4.2 del diseño):
  `cuentas_bancarias.tipo` admite `tarjeta_de_credito` con `limite_de_credito`, `dia_de_corte`, `dias_para_pagar`, `ultimos_4` (obligatorio
  en tarjeta) y `tarjeta_principal_id`, con sus checks (los checks viven en `restricciones-de-tarjeta.ts`); tablas `cortes_de_tarjeta` y
  `cuotas_de_tarjeta` (cuotas en cascada con su cargo); `conciliaciones` suma `hasta` (relleno con el último día del mes, luego `not null`),
  `corte_id` único y `foto_total_cuotas_por_facturar`; `transferencias.concepto_id` con llave compuesta; parte de apertura
  `compra_en_cuotas` (débito); tres conceptos de sistema (`pago_de_tarjeta_de_credito`, `adelanto_de_tarjeta_de_credito`,
  `consumo_por_documentar`, ninguno pide aprobación) y permisos `bancos.consumos-por-documentar.ver` y `.exportar` repartidos por rol y por
  usuario. Sin casos de uso ni pantallas: `tipo` sigue siendo `monetaria | ahorro` en el dominio hasta TC-2, el mapeador de cuentas deja
  fuera las columnas nuevas y el de conciliaciones escribe `hasta` = fin de mes. Las ayudas P-1 y P-2 (sin respuesta) no aplican a este paso.
  Pruebas: `pruebas-api/bancos-tarjetas-tablas.api.prueba.ts` y `bancos-tarjetas-migracion.api.prueba.ts`. Sigue TC-2.
- **2026-11-29, TC-2 (cuenta tarjeta de crédito y reglas de sus movimientos, servidor).** `tipo` admite `tarjeta_de_credito` con límite, día de
  corte, días para pagar, últimos 4 (obligatorios en tarjeta) y tarjeta principal (mismo emisor, otra tarjeta, no secundaria de otra);
  `NumeroDeTarjetaCompleto` rechaza 13 a 19 dígitos que pasan Luhn en el número de cuenta (también al importar el Excel, que suma las columnas de
  tarjeta menos la principal); cambiar el tipo desde o hacia tarjeta con movimientos se rechaza (`TipoDeCuentaConMovimientos`) y una cuenta con
  chequeras no pasa a tarjeta. Movimientos (§4.3): sin chequeras ni cheques (`TarjetaSinCheques`), sin revisión de sobregiro, aviso
  `cargo_pasa_el_limite_de_la_tarjeta` (no bloquea; `avisos` solo viene si hay), cargos sin aprobación y sin intereses con ISR retenido.
  Transferencias con concepto (§4.5): `conceptoId` opcional (también en la solicitud de aprobación); pago = concepto elegido (propuesto «Pago de
  tarjetas de crédito») en la pata monetaria y el de pago en la tarjeta; adelanto = el elegido (propuesto «Adelantos de efectivo») en las dos patas,
  que debe ser «ambos»; tarjeta con tarjeta y concepto entre cuentas de depósito se rechazan. El flujo de efectivo deja fuera las tarjetas;
  Saldos por cuenta suma las tarjetas aparte (`tarjetas` = saldo por pagar y `tarjetasConSaldoAFavor`, sin compensar y sin contar como sobregiro) y
  los medios de pago no ofrecen tarjetas (TC-5). **Texto P-1 (b) provisional** (ayuda del concepto «Operación si la tarjeta se paga de contado cada
  mes; Financiamiento si se usa como crédito…»): es del cliente (TC-6), este paso no lo guarda. **Pendiente:** la otra moneda de la bimonetaria (Bancos
  aún no tiene moneda; llega con Multimoneda en Bancos), el aviso «Pago de contado del último corte» (necesita los cortes, TC-3), el rótulo «Saldo
  por pagar» del estado de cuenta (cliente) y revisar con el primer cliente la importación de tarjetas. Pruebas: unitarias de dominio, cuentas, notas,
  cheques, transferencias y saldos; `pruebas-api/bancos-tarjetas-reglas.api.prueba.ts`. Sigue TC-3.
- **2026-11-29, TC-3 (cortes, conciliación por corte, cuotas y consumos por documentar, servidor).** Sin migración nueva (las tablas son de
  TC-1). **Cortes** (`cortes_de_tarjeta`): registrar, corregir, listar, obtener y eliminar (con motivo y auditoría `bancos.cortes-de-tarjeta`);
  verlos usa `conciliaciones.ver` y el resto `conciliaciones.conciliar`; un corte por mes (`CorteRepetidoEnElMes`), fecha límite no anterior al
  corte, cualquier día de la semana; con conciliación, la fecha y el saldo quedan fijos y el corte no se elimina. **Conciliación por corte:**
  `POST /bancos/conciliaciones` recibe `corteId` en una tarjeta (el mes sigue en las demás); el período va del día siguiente al corte anterior
  hasta la fecha de corte, el corte debe haber llegado y ser el siguiente al último conciliado (y este autorizado); el saldo del estado de
  cuenta se toma del corte con el signo de los libros (`−saldo_al_corte`; al transcribirlo de nuevo se escribe con el signo del emisor y se
  guarda negado); `hasta` manda en el período conciliado, los candidatos y el punto de partida (en las cuentas comunes es el fin de mes, sin
  cambio). La lista de conciliaciones de una tarjeta trae `corteSiguiente` en vez de `periodoSiguiente`. **Cuotas:** una nota de débito de una
  tarjeta admite `cuotas` (2 a 60; la última absorbe el redondeo; el interés va en otro cargo); el cargo deja de ser candidato y lo son sus
  cuotas (`cuotasCandidatas`, `PUT …/marcas` acepta `cuotaIds`); las cuotas sin marcar salen como partida «cuotas por facturar» que se suma al
  saldo del emisor, la foto guarda `foto_total_cuotas_por_facturar`, y el cargo queda conciliado en la conciliación de su última cuota. Con
  alguna cuota marcada el cargo no se corrige, anula ni elimina (`CuotasYaFacturadas`); anular uno sin marcar quita sus cuotas; corregir lo
  rehace según `cuotas` (sin él, deja de estar en cuotas). **Consumos por documentar:** `consumo_por_documentar` pasa a ser el único
  concepto de sistema que se elige a mano en una nota (cualquier cuenta; el reporte filtra por concepto); `GET /bancos/consumos-por-documentar`
  y `…/exportar` (permisos de TC-1). **Pendientes / decisiones:** el archivo del estado de cuenta del corte (`archivo_id`) no se sube todavía
  (la conciliación sí adjunta el suyo); la fecha límite se manda siempre (proponerla con los días para pagar es del cliente, TC-7); la
  primera conciliación de una tarjeta con saldo inicial no revisa la regla del mes de inicio (TC-4); `condiciones-en-transito` (saldos
  iniciales) sigue por mes; el aviso «Pago de contado del último corte» (§4.5) se arma en el cliente con el primer corte de
  `GET /bancos/cuentas-bancarias/:id/cortes`, y el «último corte» dentro de Saldos por cuenta (§4.7) queda sin hacer. Pruebas: unitarias de `corte-de-tarjeta`, `cuotas-de-tarjeta`, `conciliacion-de-tarjeta` y
  `calculo-de-conciliacion-de-tarjeta`; API `pruebas-api/bancos-tarjetas-cortes.api.prueba.ts` y `bancos-tarjetas-cuotas.api.prueba.ts`. Sigue TC-4.
- 2026-11-30 · TC-3 (corrección de revisión): el concepto de sistema «Consumos de tarjeta por documentar» solo se elige en
  tarjetas de crédito (diseño de Bancos §4.2): al crear, corregir, desmarcar, reclasificar y en solicitudes de notas se
  rechaza en cuentas que no son tarjeta (`concepto_solo_de_tarjeta`), y siempre en cheques. Las sugerencias no revisan la
  cuenta (no la conocen); si ofrecen el concepto en una cuenta que no es tarjeta, elegirlo igual se rechaza.
- 2026-11-30 · TC-4 (servidor): saldo inicial de una tarjeta de crédito (diseño de Bancos §4.4). Mismo mecanismo de
  `bancos.saldos_iniciales`, con el signo del pasivo: el saldo según el emisor se escribe como lo dice el estado de cuenta
  (positivo = se debe, entra como débito; negativo = saldo a favor, entra como crédito). Partes admitidas: `saldo_del_banco`,
  `debito_en_transito` (consumos que el emisor aún no cobró), `deposito_en_transito` («pago en tránsito»), `error_del_banco` y
  la nueva `compra_en_cuotas` (débito por lo que falta facturar, con `cuotas` de 1 a 60 numeradas desde 1; la última absorbe el
  redondeo; sus cuotas son candidatas de la primera conciliación del corte y no se corrigen ni eliminan si alguna ya se
  facturó, `cuotas_ya_facturadas`). Rechazadas: cheque en circulación, posfechado y saldo global (`parte_no_admitida_en_tarjeta`,
  422); la compra en cuotas en una cuenta que no es tarjeta (`compra_en_cuotas_solo_en_tarjeta`). El cuadre de una tarjeta
  (`calcularCuadreDeTarjeta`) se dice todo como «saldo por pagar» (saldo en libros = emisor + consumos + cuotas − pagos ±
  errores) y se compara con el saldo por pagar de los libros anteriores; el DTO trae `esTarjeta`, `totalComprasEnCuotas` y por
  partida `cuotas`. La lista de saldos iniciales y la revisión del cierre traen `totalTarjetas` / cifra `total_tarjetas`,
  aparte de `total_bancos` y `total_sobregiros` (nunca se compensan); una tarjeta no da el hallazgo de sobregiro. Excel de
  partidas: clase «Compra en cuotas» y columna «Cuotas por facturar». Cierra el pendiente de TC-3: con saldo inicial, la
  primera conciliación de una tarjeta es la del primer corte posterior al corte de la carga (los cortes anteriores no cuentan,
  `conciliadoHastaDeLaTarjeta`; vale también para `corteSiguiente`). Sin migración. **Pendientes:** la compra en cuotas del
  saldo inicial no se anula con inverso después de cerrar la carga (se corrige o elimina con la carga abierta); las cuotas
  pendientes se numeran desde 1 (no el número original de la compra); el cliente (TC-6/TC-7) no muestra aún las cifras de
  tarjeta. Aparte: `modulo.ts` de Bancos pasó de 200 líneas al unir TC-3 con aprobaciones y se movió la configuración de
  sugerencias a `sugerencias.modulo.ts`. Pruebas: `saldo-inicial-de-tarjeta.prueba.ts` y
  `pruebas-api/bancos-saldos-iniciales-tarjeta.api.prueba.ts`.
- 2026-11-30 · TC-4, correcciones de revisión. (1) `totalesDeTarjetas` ya no compensa: `totalTarjetas` suma solo los saldos por
  pagar positivos y el saldo a favor de las tarjetas sale aparte en `totalTarjetasAFavor` / cifra `total_tarjetas_a_favor`
  (NIIF para las Pymes 2.52). (2) La compra en cuotas del saldo inicial entra en `PARTES_QUE_SE_ANULAN`: se anula con inverso con
  la carga abierta o cerrada; `AnularMovimiento` ya exigía cuotas sin facturar y las quita, y con una cuota facturada responde
  `cuotas_ya_facturadas`. Con esto se resuelve el pendiente de anular la compra en cuotas. Pruebas en
  `saldo-inicial-de-tarjeta.prueba.ts` y `pruebas-api/bancos-saldos-iniciales-tarjeta.api.prueba.ts`.
- 2026-11-30 · TC-4, signo del error del emisor en el Excel de partidas. El Excel daba el error con el signo de una cuenta de
  banco, al revés en una tarjeta (saldo por pagar). Dos clases nuevas, «Error del emisor que aumenta / reduce el saldo por
  pagar» (aumenta = débito guardado, reduce = crédito), solo de tarjetas; en una tarjeta «Error del banco que suma / resta» se
  rechaza por fila (`clase_de_error_no_corresponde_a_la_cuenta`) y viceversa; el exportado usa la clase de su tipo de cuenta.
  Las notas de ambos Excel explican el signo en tarjetas. Prueba: `pruebas-api/bancos-saldos-iniciales-tarjeta-excel.api.prueba.ts`.
- **2026-11-29, TC-6 (cliente de Bancos para la tarjeta de crédito).** Cuentas bancarias: tipo «Tarjeta de crédito» con límite, día de corte,
  días para pagar, últimos 4 y tarjeta principal (mismo emisor, sin secundarias, por nombre; `CamposDeTarjeta`), ayuda del número («no escriba
  el número completo»), saldo rotulado «Saldo por pagar»/«Saldo a favor» con el disponible de crédito (`SaldoDeLaCuenta`) y sin chequeras en la
  ficha. Transferencia: con una tarjeta en una de las dos cuentas aparece el concepto (propuesto elegido, solo opciones que el servidor acepta,
  actividad del flujo y la ayuda de **P-1 b, texto provisional** en `textos-de-tarjeta.ts`); también viaja en la solicitud de aprobación.
  Reportes: Saldos por cuenta con las cifras de tarjeta y los totales «Tarjetas de crédito» (y con saldo a favor) sin compensar; estado de
  cuenta con «Cargos», «Abonos» y «Saldo por pagar»; leyenda en el flujo de efectivo. Lógica pura con pruebas (`tarjeta-de-credito`,
  `concepto-de-transferencia`, `reparto-de-cuotas`, cifras de saldos, edición de cuenta y transferencia). **Pendiente:** la casilla «En cuotas»
  (`CuotasDeLaNota`, con la ayuda del interés de V-10 y la vista del reparto) está hecha y probada pero **no montada** en la ventana de la nota
  hasta que TC-3 reciba las cuotas en el servidor (hoy no existe el campo); revisar el reparto contra el del servidor; falta mostrar el nombre del
  concepto en la ficha de la transferencia (el DTO solo trae el id); la lista de cuentas del filtro del flujo aún ofrece tarjetas; el Excel
  de cuentas con tarjetas se revisa con el primer cliente.
- **2026-11-30, TC-7 (cliente de Bancos: cortes y conciliación por corte).** En Conciliaciones, al elegir una tarjeta de crédito aparece
  la sección «Cortes de la tarjeta» (`SeccionDeCortes`, `PanelDeCortes`, `VentanaDeCorte`): registrar, corregir y eliminar con motivo el estado
  de cuenta del emisor (la fecha de corte propone el mismo día del mes siguiente al último corte y la fecha límite suma los días para
  pagar de la tarjeta, ambas editables; el usuario manda el saldo como lo dice el emisor) y «Conciliar» en el corte que toca
  (`corteSiguiente`), con confirmación que resume el corte y paso directo a la conciliación. La conciliación de una tarjeta muestra los datos
  del corte, el saldo calculado y el transcrito como «saldo por pagar» con el signo del emisor (el servidor los guarda con el de los libros;
  `saldo-de-tarjeta.ts`), las cuotas candidatas con casilla (`PUT …/marcas` manda `cuotaIds` solo en tarjetas) y la partida «Cuotas por
  facturar del emisor»; el texto de diferencia dice si el emisor pide más o menos. La página `ConciliarCuenta` pasó parte de su armado a
  `ColumnaDeLosLibros`. Lógica pura con pruebas: `edicion-de-corte`, `detalles-de-corte`, `saldo-de-tarjeta`, `usar-marcado-de-cuotas`.
  **Pendientes:** el archivo del estado de cuenta del corte (`archivo_id`) no se sube aún (la conciliación sí lo adjunta); el selector de
  cuenta de Conciliaciones ofrece todas las cuentas y el tipo `tarjeta_de_credito` se agregó al tipo de `CuentaBancaria` (TC-6 completa el
  formulario de cuentas); la impresión de la conciliación de tarjeta usa la misma pantalla, sin formato propio; la lista de cortes
  no avisa «Pago de contado del último corte» (es de TC-6); revisar con el primer cliente el flujo con un estado de cuenta real.
  Servidor: `permisos-de-partes.ts` junta los permisos de las partes de Bancos para que `modulo.ts` no pase de 200 líneas.

- **2026-11-29 · MM-L1 (migración de §6.4 en Libro de compras).** `0043_multimoneda`: `documentos` con `moneda`, `tipo_de_cambio`, `fecha_del_tipo_de_cambio` y `total_en_moneda` (más sus tres `check` y el índice parcial `documentos_moneda_idx`); `lineas_de_documento.total_en_moneda`; `dte_recibidos.moneda`. Las filas existentes se rellenan con `total`. Los montos fiscales siguen en quetzales. El mapeador escribe `total_en_moneda = total` mientras MM-L2 no lleve la moneda al dominio; el de la bandeja descarta `moneda` al rehidratar. Sin cambios en `retenciones` ni `facturas_anteriores`.
- **2026-11-29 · MM-L2 (Multimoneda, Libro de compras, reglas de §7.3).** El documento acepta `moneda` (y `confirmarTipoAnterior`): `ResolutorDeMoneda` exige la moneda en `multimoneda.monedas_disponibles` (con el módulo apagado solo GTQ; `MonedaNoDisponible`), toma el tipo de la fecha de emisión del servicio `tiposDeCambio` (anterior por falta de publicación pide confirmación: `TipoAnteriorSinConfirmar`; sábado y domingo no) y convierte las líneas a quetzales por mayor residuo (`conversion-de-moneda.ts`: total, exento, otros impuestos e IDP escrito; la suma da `aQuetzales(Σ)` al centavo) antes del cálculo fiscal de siempre. El IVA de la FEL también se pasa a quetzales. Combustible en moneda extranjera: `CombustibleEnMonedaExtranjera`. Nota sobre factura: misma moneda (`MonedaDistintaALaFactura`; la factura del sistema anterior cuenta como GTQ). Se guardan `moneda`, `tipo_de_cambio`, `fecha_del_tipo_de_cambio`, `total_en_moneda` (documento y línea); el DTO, la ficha y la lista los traen. `DocumentoParaDestino` y el evento suman `moneda`, `tipoDeCambio`, `fechaDelTipoDeCambio`, `totalEnMonedaCentavos` y `retencionesEnMonedaCentavos` (opcionales; `totalCentavos` y `retencionesCentavos` siguen en GTQ). Bandeja: el archivo acepta filas en las monedas disponibles (`DatosDelDte.moneda`) y al confirmar se registran en esa moneda; los montos del archivo se suponen en la moneda original (encabezado «Gran Total (Moneda Original)»): **revisar con el primer cliente (V-2)** qué columnas trae la SAT en moneda original y si convierte el IVA por su lado. Orden nueva `libro-de-compras.regimen_en_la_fecha` (`{ fecha }` → `{ regimenIva, regimenIsr } | null`, por el historial fiscal). CxP aún no usa los campos nuevos (MM-C2); cliente en MM-L3.
- **2026-11-29 · MM-L2, correcciones de la revisión.** (1) `convertirLineasAQuetzales` deja exento, otros impuestos e IDP de cada línea con tope en lo que queda de su total convertido (antes el redondeo por separado podía pasarlo y rechazar una factura válida con un renglón exento). (2) El tope de las notas de crédito en moneda extranjera se mide en la moneda de la factura: `FacturaParaNota`/`FacturaConNotas` suman `enMoneda` (total y notas vigentes en esa moneda, de `total_en_moneda`) y la nota aporta su `totalEnMoneda`; el tope del IVA solo se mide en facturas de quetzales (el IVA no se guarda en la moneda y cada nota tiene su tipo). Pendiente: anular o eliminar una nota de débito en moneda extranjera (`exigirQueLasNotasDeCreditoSigaCabiendo`) aún compara quetzales.
- **2026-11-29 · MM-L2, segunda revisión.** (1) La tolerancia del IVA de la FEL en otra moneda se mide en la moneda de la factura (`max(5, líneas)` centavos pasados a quetzales con el tipo, más un centavo del redondeo; `OpcionesDeCalculo.toleranciaDeIva` y `CorreccionDeIva` de `repartirIva`), así la bandeja y el formulario aceptan el IVA tal como viene; el aviso del exento deducido nombra la moneda del DTE. (2) La conciliación compara en otra moneda solo el total, contra `total_en_moneda` del documento (`DocumentoConciliable.moneda`/`totalEnMoneda`, `FilaConciliable.moneda`); IVA, IDP y otros impuestos solo se comparan en quetzales; monedas distintas se informan en el total con su moneda. (3) Anular o eliminar una nota de débito en moneda extranjera mide el tope de las notas de crédito en la moneda de la factura y sin tope de IVA (cierra el pendiente anterior).

- **2026-11-29 · MM-L3 (Multimoneda, Libro de compras, cliente §15).** Formulario del documento: `MonedaDelDocumento` (`CampoDeMoneda` + `TipoDeCambioDeLaOperacion` con el tipo de la fecha de emisión; aparece solo con Multimoneda activo). Una nota sobre una factura del libro toma la moneda de la factura y no se cambia; sobre una del sistema anterior es siempre GTQ. Los montos de las líneas, el exento, otros impuestos y el IVA de la FEL se rotulan con la moneda (`Q` o `USD`). No se puede registrar sin tipo utilizable ni, si es de un día anterior por falta de publicación, sin confirmarlo (`pendientesDeMoneda`); en quetzales no se manda `moneda`. Errores del servidor de moneda salen en el campo Moneda. La vista previa y la ficha muestran `ResumenDeMoneda` (total en moneda = quetzales, tipo y fecha, línea por línea); la lista y la ficha traen moneda y total en moneda. Bandeja: montos con su moneda, insignia «En USD», y la barra de marcados no suma en quetzales lo que viene en otra moneda (lo avisa). Lógica pura con pruebas (`moneda-del-documento`, barra). Pendientes: la conciliación no muestra moneda (su DTO no la trae); la vista previa pide el tipo anterior confirmado antes de calcular (si no, el servidor la rechaza hasta marcar la casilla); revisar con el primer cliente un DTE real en dólares (V-2).

- **2026-11-29 · MM-L3, correcciones de revisión.** (1) La nota toma la moneda de su factura solo cuando el operador la elige a mano (`monedaAlElegirLaFactura` en el selector de `CamposDelEncabezado`); `MonedaDelDocumento` ya no la pone sola, así una nota precargada de la bandeja conserva su moneda y, si no coincide con la de la factura, se muestra un aviso y el servidor la rechaza (`monedaDistintaALaFactura`). (2) La conciliación lleva la moneda: `ItemDeConciliacion` suma `moneda` y `monedaDelIva` (en el documento, el total va en la moneda del documento y el IVA en quetzales) y la diferencia por monedas distintas manda `monedaArrancar`/`monedaSat` con valores numéricos en vez de texto con el código pegado; el cliente los escribe con `textoDeLaDiferencia`. Nota: `vue-tsc` del cliente falla en activos-fijos por el paquete `uqr` sin instalar en este árbol (ajeno a este cambio).
- **2026-11-29 — CT-7 (Contabilidad, servidor): cierre mensual.** Respuestas del usuario P-1 a P-7 anotadas en el diseño (P-3 = b,
  P-5 = solo aviso). Migraciones `0008_ct7_saldos_de_periodo_y_numero_de_diario` (tabla `saldos_de_periodo` con RLS y
  `partidas.numero_de_diario` único por ejercicio) y `0009_ct7_numero_de_diario_en_el_disparador` (`partida_inmutable` deja
  poner y quitar ese número). API: `GET /contabilidad/periodos`, `GET …/:ejercicio/:mes/revision` (reprocesa antes, lista de
  control de §3.7 con huella: hechos sin partida, borradores, cuadraturas contra los módulos, puente de apertura, apertura por
  regularizar, reversas de ejercicios cerrados, registros tardíos, pendientes de los módulos y meses abiertos atrasados),
  `POST …/cerrar` (huella y motivo si hay hallazgos que lo piden; guarda saldos y numera el Diario en orden de fecha),
  `POST …/reabrir` (solo el último, con motivo) y `POST …/regenerar` (anula las automáticas del mes y reprocesa). Permisos
  nuevos `contabilidad.periodos.ver`, `.cerrar` y `.reabrir`. Pruebas: dominio (`dominio/cierre/*.prueba.ts`), casos de uso
  (`aplicacion/casos-uso/cierre/casos-uso-de-cierre.prueba.ts`), disparador (`partidas-disparadores.prueba.ts`) y API
  (`pruebas-api/contabilidad-cierre-mensual*.api.prueba.ts`). **Pendiente:** cierre anual (§3.8), aviso de atraso de la
  impresión (CT-10), regla P-1 en servidor y pantallas (CT-7c). Decisiones en el diseño, «CT-7 programado».

- **2026-11-29 — CT-7, correcciones de la revisión.** «Hechos sin partida» cuenta los hechos `pendiente` o `con_error` de cualquier
  fecha hasta el fin del mes (antes solo los del mes, y perdía los de meses cerrados). Nuevo hallazgo
  `retenciones_de_apertura_con_saldo` (`pide_motivo`), como `apertura_por_regularizar`.

- **2026-11-29 — CT-8 (Contabilidad, servidor): reportes.** Siete reportes de lectura bajo `/contabilidad/reportes/` con el permiso
  nuevo `contabilidad.reportes.ver`: Diario (apertura primero, V-1, con el número de Diario de P-3 b), Mayor, Balance de comprobación,
  auxiliar por tercero, hechos sin partida, partidas por origen y cuadraturas al vuelo (comparten con el cierre el `EnlazadorDeSaldos`).
  El saldo inicial arrastra todo lo anterior al `desde`, también en las cuentas de resultados, hasta que su ejercicio se cierre (entonces quedan en cero); corregido en el diseño y el TSDoc. Los totales del Balance suman por separado la columna deudora y la acreedora de las cuentas de detalle. Quedan para CT-8c y CT-10: exportar (`reportes.exportar`), encabezado
  de la empresa, Diario resumido y pantallas. Decisiones en el diseño, «Lo que se programó en CT-8».

- **2026-11-30 — CT-8c (Contabilidad, cliente): pantallas de los siete reportes.** Un grupo de siete entradas en la sección Reportes del
  menú (`contabilidad.reportes.ver`): Libro Diario, Libro Mayor, Balance de comprobación, Auxiliar por tercero, Hechos sin partida, Partidas por
  origen y Cuadraturas. Todas comparten `MarcoDeReporte` (filtros con Enter o «Ver reporte», estados de carga y fallo, encabezado de papel con
  la empresa y su NIT) y `usarReporte` (valida antes de pedir, descarta respuestas atrasadas, «Ver más» por páginas). Los saldos con signo salen
  como «1,200.00 D» o «80.00 A». El número de Diario (P-3 b) se muestra en cada partida y, mientras el mes no se cierra, dice «mes sin cerrar».
  Imprimir sí; **Excel no**: espera el permiso `contabilidad.reportes.exportar` y su ruta del servidor (CT-10).
- **2026-11-29 — CT-7c (Contabilidad, cliente): Cierre de mes.** Ruta `/contabilidad/cierre` (menú Operación, permiso
  `contabilidad.periodos.ver`). La pantalla muestra el siguiente mes por cerrar y los períodos por ejercicio (el 13 se llama
  «Cierre del ejercicio»). «Revisar y cerrar» abre la lista de control (cifras, hallazgos con texto además del color, el
  reproceso previo) y pide el motivo solo si algún hallazgo lo exige; envía la huella y, si algo cambió o falló, vuelve a
  revisar. «Reabrir» solo en el último cerrado no definitivo (motivo obligatorio, con lo que se deshace) y «Regenerar» en meses
  abiertos (confirma con resumen y avisa lo anulado y contabilizado). Lógica pura con pruebas en `logica-de-cierre.ts`.
  **Pendiente:** el cierre anual («Cerrar ejercicio» en el 13) y el aviso del Diario impreso (CT-10); el servidor solo envía el
  id de quien cerró, por eso la tarjeta muestra cuándo y no quién.
- **2026-11-29 — VCJ-0b (Inventarios, servidor): sin dependencia de Libro de compras.** `inventarios` pasa a `dependeDe: []` con
  `usaTablasDe: ['libro-de-compras']`. La bandeja «Por recibir», las recepciones, las devoluciones a proveedor y las rebajas
  responden 422 `requiere_libro_de_compras` (`exigirLibroDeCompras`, después del permiso) si el libro está apagado. Destino nuevo
  `consumo_interno` (migración `0022_vcj0b_consumo_interno`, solo el `check` de destinos): sin concepto, y solo con el libro
  apagado (con él, `DocumentoInvalido`); el puerto `LibroDeComprasActivo` lo dice. El cierre mensual no revisa la bandeja sin el
  libro. Prueba de API `inventarios-sin-libro-de-compras` (catálogo, entrada, consumo interno, traslado, conteo, cierre).
  Pendiente para VCJ-0c (cliente): ocultar bandeja y concepto, ofrecer el destino nuevo.

- **2026-11-29 — VCJ-0c (Inventarios, cliente): con el Libro de compras apagado.** `EntradaMenu` y `RouteMeta` ganan
  `requiereModulo`: «Por recibir» y «Autorizaciones del libro» salen del menú y su ruta lleva a «sin permiso». El artículo no
  muestra ni pide el concepto de gasto (formulario, tarjeta y ficha). La salida por consumo nace con destino `consumo_interno`,
  sin concepto y con un texto que explica el destino; con el libro activo sigue el gasto con su concepto.
- **2026-11-30 — CT-9 (Contabilidad, servidor): estados financieros, Libro de Inventarios y marcos.** Respuesta P-6 = sí: tabla
  `contabilidad.marcos` (migraciones `0010_ct9_marcos` y `0011_ct9_auditoria_permanente_de_marcos`) con el marco por ejercicio
  (NIIF Pymes con su edición o base fiscal), `GET /contabilidad/marcos` y `PUT …/:ejercicio` (`inicio.ver` / `inicio.editar`;
  `marco_con_partidas_en_el_ejercicio`; la fila cambiada se audita `corregir`); variable de instalación
  `contabilidad.marco_por_omision`. Estados bajo `/contabilidad/reportes/` con `reportes.ver`: `balance-general`,
  `estado-de-resultados`, `flujo-de-efectivo` (indirecto), `cambios-en-el-patrimonio` y `libro-de-inventarios`, cada uno con el
  rótulo del marco del ejercicio y los firmantes del inicio; los tres primeros con el comparativo del año anterior. Mientras el
  cierre anual no exista, el balance suma él el resultado sin cerrar al patrimonio. Pruebas: dominio
  (`dominio/estados`, `dominio/marcos`), casos de uso (`casos-uso/estados`, `casos-uso/marcos`) y API
  (`pruebas-api/contabilidad-estados` y `contabilidad-marcos`). **Pendiente:** pantallas (CT-9c), impresión con folios (CT-10),
  cierre anual, exportar a Excel, notas a los estados y el encabezado con NIT y razón social. Decisiones en el diseño, «CT-9
  programado».
  Correcciones de la revisión: la apertura es saldo inicial y no un movimiento (flujo de efectivo y cambios en el patrimonio
  la cuentan como efectivo y patrimonio iniciales, `saldosAlInicio`); al iniciar la contabilidad se fija la fila del marco del
  ejercicio con el marco por omisión de ese momento (`FijarMarcoDelEjercicio`). **Pendiente:** las empresas con inicio previo
  a este cambio siguen sin fila hasta que alguien fije su marco.
  Correcciones tras el dictamen del contador: la edición 2015 se rechaza desde 2027, la 2025 puede aplicarse antes (rótulo
  «aplicada anticipadamente») y no se vuelve de ella a la 2015; los resultados de una apertura a mitad de año son del ejercicio y
  los de una apertura al 1 de enero, de ejercicios anteriores (detalle en el diseño, «CT-9 programado»).

- **2026-11-30 — CT-10 (Contabilidad, servidor): impresión con folios.** Migraciones `0012_ct10_impresiones` (tablas `folios` con la
  habilitación e `impresiones` con anexo y constancia, y la llave `periodos_impresion_fk`) y `0013_ct10_auditoria_permanente_de_impresiones`.
  API bajo `/contabilidad/impresiones` y `/contabilidad/folios/:libro` con los permisos nuevos `impresiones.ver`, `.imprimir` y `.anular`:
  copia sin validez de folio, impresión en definitivo de Diario (detallado o resumido con su anexo), Mayor, Inventarios y Estados
  Financieros (una hoja de 32 líneas es un folio; folio y resolución en cada hoja; firmas en los dos últimos), anulación con constancia
  en PDF y auditoría permanente, y registro de la habilitación. Reglas: P-7 = a (`folios_habilitados_insuficientes`), P-4 = sí
  (`puente_de_apertura_sin_cuadrar`) y P-5 solo aviso (libros atrasados en `GET impresiones`). Decisiones propias: solo se imprime en
  definitivo lo cerrado (los meses quedan `definitivo`), los mismos meses no se imprimen dos veces mientras la impresión vigente exista y
  Inventarios se imprime por ejercicio completo. **Pendiente:** pantallas (CT-10c), aviso en el inicio del módulo, texto oficial del
  art. 382 y canal de la habilitación (del contador). Decisiones en el diseño, «CT-10 programado».
- 2026-11-30 — Contabilidad CT-10, correcciones de la revisión: el Libro de Estados Financieros corta el estado de cambios en el
  patrimonio en el último mes pedido; el Mayor impreso lee por período (el 13 no se mezcla con diciembre; `RangoDeFechas.porPeriodo`);
  el Diario resumido agrupa por el mes de la partida (`PartidaDelDiarioDto.mes`); y los libros se imprimen en orden cronológico
  (`impresion_con_hueco`: la solicitud no puede empezar después del primer mes sin imprimir; Inventarios, anual, queda fuera), con el
  aviso de P-5 apuntando al primer mes sin imprimir y no al siguiente al último impreso.
- 2026-11-30 — Contabilidad CT-10, segunda ronda de correcciones: los textos largos de los libros se parten en filas de
  continuación (con tope de 12 renglones por celda) y cuentan para las hojas; al seguir una tabla en otra hoja se repite su título con
  «(continúa)» y ninguna hoja termina en un título o encabezado sin filas; y los Estados Financieros (acumulados) ya no exigen no
  cruzar meses ni orden entre impresiones. **Pendiente:** esta última es decisión del programador, validarla con `contador-guatemala`.
- **2026-11-30 — CT-10c (Contabilidad, cliente): impresión de libros.** Pantalla «Impresión de libros» (operación, `contabilidad.impresiones.ver`,
  `/contabilidad/impresion-de-libros`): libro (selector por nombre), ejercicio, meses con su estado (si el usuario ve períodos) y modo del Diario;
  «Ver copia de prueba» (PDF sin folio, sin gastar nada) e «Imprimir en definitivo» con confirmación que resume libro, rango, folio de inicio,
  habilitación y que los meses quedan definitivos; al imprimir se baja el PDF. Tarjetas de folios por libro (siguiente, que quedan, resolución)
  con ventana para registrar, cambiar o quitar la habilitación; historial de impresiones con PDF, anexo y constancia, y anular con motivo (baja la
  constancia). Avisos de libros atrasados (P-5) y de pocos folios en la pantalla y en el inicio de la contabilidad. El Libro de Inventarios fija
  los meses 1 a 13 en el formulario (regla del servidor, que la valida igual). Lógica pura con 20 pruebas (`edicion-de-impresion`).
  **Pendiente:** exportar a Excel y el aviso en el inicio solo ve las impresiones si el usuario tiene `impresiones.ver`.
- **2026-11-30 — CT-9c (Contabilidad, cliente): pantallas de los estados y marco por ejercicio.** Cinco pantallas en la sección
  Reportes del menú (`contabilidad.reportes.ver`): Balance general, Estado de resultados, Flujo de efectivo, Cambios en el
  patrimonio y Libro de Inventarios, todas sobre un mismo marco (`MarcoDeEstado`: filtros de corte, rango o ejercicio que
  consultan solos al cambiar, rótulo del marco, comparativo del año anterior, avisos si el servidor dice que no cuadra o que hay
  cuentas sin clase de flujo, espacios de firma y encabezado de impresión; imprimir con el navegador). En Inicio de la
  contabilidad, panel «Marco contable por ejercicio» (lista con vigencias y formulario con confirmación; el servidor explica por
  qué rechaza un cambio). Lógica pura con pruebas (`estados-de-pantalla`, `armado-de-estados`, `edicion-de-marco`).
  **Pendiente:** exportar a Excel (el servidor aún no lo ofrece), aviso de libros atrasados (P-5, con CT-10) y la impresión con
  folios (CT-10).

- **2026-11-30 · Parcelas, avisos que faltaron según la QA.** E1: la ficha de la parcela avisa (sin bloquear) si las porciones ligadas a un inmueble, sumadas entre todas las parcelas que el operador ve, pasan su superficie registral, y si las porciones de la parcela no suman su superficie total (no se compara sin medición ni con alguna porción sin escribir). E2: aviso de «madre con subparcelas activas y uso vigente». Todo en `dominio/avisos-de-porciones.ts`, armado en `fichaDeParcela`. E3: el reporte «Superficie por localidad y uso» trae `notas` (también en el Excel y en la pantalla) con las madres medidas cuyas subparcelas hoja no tienen medición, y el calendario de rentas deja fuera las cuotas de contratos anulados (`sinContratosAnulados`). Pruebas de la QA sin `.fails` (`parcelas-avisos-de-ficha`) y una por cada error. Sin migraciones.

- **2026-11-30 — AB-4 (Bancos, Cuentas por pagar y Caja chica, servidor): quien autorizó no paga.** Orden nueva
  `bancos.evaluar_aprobacion` (`EvaluarAprobacion`, sin migración): responde `{ aplica, aprobadores }` con el mismo
  `PuertaDeAprobacion` de la pantalla (el concepto de una orden siempre pide aprobación) y no crea nada. Cuentas por pagar:
  `RevisorDeAutorizador` en `RegistrarPago` (cheque y nota de débito) y en `LigarNotaDeDebito`; solo pregunta a Bancos si quien
  paga autorizó algún cargo; rechazo `AutorizadorNoPaga` (403, `autorizador_no_paga`) con la regla igual para uno y dos
  aprobadores. En la nota ligada la regla corre solo si quien paga registró la nota (`NotaParaLigar.creadoPor`; si otra persona
  la registró ya hay dos personas) y la evalúa con el monto y la fecha de la nota, sin sumarla a sí misma
  (`excluirMovimientoId`). Caja chica: `separacionDeLaReposicion` vuelve «bloquear» la separación de funciones del custodio
  cuando Bancos dice que la reposición pide aprobación (mismo error `SeparacionDeFunciones`). Interpretaciones: la orden recibe
  `cuentaBancariaId` opcional (un cheque se pide por su chequera y el evaluador no mira la cuenta); el pago con cheque de apertura
  (posfechado que ya estaba en Bancos), el efectivo y los reintegros no pasan por la regla. Pendiente: la forma `tarjeta` de
  TC-5 debe llamar al mismo `RevisorDeAutorizador`. La prueba de QA `cuentas-por-pagar-autorizador-no-paga` ya no lleva `it.fails`.
- **2026-11-30 — VYC-0B: Bancos.** `bancos.cuentas_bancarias` suma el único `(id, empresa_id)` (`cuentas_bancarias_id_empresa_unico`)
  en la migración aditiva `0042_unico_de_cuentas_bancarias`, para que las llaves compuestas de Ventas y cobros (VYC-0L) apunten a ella.
- **2026-11-30 — VYC-0L: liquidaciones de documentos sin destino (Libro de ventas).** Migración aditiva `0008_lv_l_liquidaciones_y_bajas`:
  `liquidaciones_de_documento` (clases de cargo y de abono según §24.10-L2, `momento` registro/anulación, cuenta bancaria con llave
  compuesta a Bancos, `motivo_sin_contraprestacion` con las cinco opciones de la lista cerrada), `bajas_sin_cartera` (solo la
  tabla: la escribe CXC-1s) y `documentos.anulacion_pendiente_en_destino_en`. `usaTablasDe: ['bancos']`; todo el esquema
  `libro_de_ventas` entra al mapa de privilegios (`liquidaciones_de_documento` sin `update` ni `delete`; `bajas_sin_cartera` sin
  `delete`). El registro acepta `liquidacion` (valida clase por tipo, Σ + retenciones = total, cuenta de la empresa, rebaja de
  notas contra el saldo de «Clientes sin auxiliar» y la FESP con sus retenciones); anular escribe la contrapartida (L6: la
  devolución la fija el dominio, lo sin dinero va con la misma clase, lo por cobrar sin cartera por su saldo, y sin elección queda
  «por clasificar»). Los eventos `documento_registrado` y `documento_anulado` llevan `liquidacion`. Nueva acción «Reflejar anulación de la
  SAT» (`libro-de-ventas.documentos.reflejar-anulacion-sat`) y permiso `…liquidar-sin-dinero`. En la pantalla del libro del
  período, un libro auxiliar oculta «Emitir» y ofrece «Bajar PDF auxiliar». Pendiente: `permutas_ligadas`, clasificar lo «por
  clasificar», reportes de L7, `retenciones_recibidas.por_anular_por_el_agente` (LV-3b), liquidación en Excel y en la bandeja, y
  la pantalla de liquidación del formulario de documentos.
- **2026-11-30 — VYC-0L (correcciones de revisión).** Factura especial recibida por una empresa persona jurídica: si el régimen
  del mes del documento dice `tipo_de_persona = 'juridica'`, el registro se rechaza con `fesp_a_persona_juridica` (422) hasta que
  llegue `confirmar: { motivo }` (1–300); entonces se registra y se audita (`libro-de-ventas.documentos`, acción nueva `confirmar`).
  Anular a mano un documento cobrado de contado exige `liquidacion` (`destino_del_dinero_requerido`, campo `liquidacion`): ya no
  queda «por clasificar» desde la ventana; esa clase de anulación queda solo para la bandeja de la SAT y la FESP que anula el
  comprador. La ventana de anulación quita la opción vacía y marca el campo como obligatorio.
- **2026-11-30 — VYC-0L (segunda corrección de revisión).** Anular una nota con `saldo_a_favor_sin_cartera` ya no escribe
  `por_cobrar_sin_cartera`: se cancela con la misma clase y `momento = 'anulacion'` (como lo sin dinero), para que Contabilidad
  baje el pasivo y la conciliación 2 de L7 cuadre. El botón «Reflejar anulación de la SAT» se ofrece solo si el **módulo** del
  destino está desactivado (no basta la cartera apagada). **Pendiente acordado:** el registro manual sigue aceptando un documento
  sin liquidación porque el formulario de liquidación del cliente y la acción de clasificar después (`clasificar-liquidacion`) aún
  no existen; exigirla en el servidor dejaría sin poder registrar desde la pantalla. Se cierra al sumar esa pantalla (paso
  posterior de VYC-0L/VYC-1): entonces el registro de un documento sin destino que se liquida exige `liquidacion`.
- **2026-11-30 — VYC-F (Ventas y cobros, servidor): `CambiarFunciones` y el guardia de funciones.** `PUT/GET
  /cuentas-por-cobrar/funciones` con `funciones.configurar` (10 cambios por minuto por usuario). `CambiarFunciones` toma el
  candado consultivo exclusivo por empresa con espera acotada (2 s; `funciones_ocupadas`, 409), relee la fila, valida (el
  crédito exige la cartera: `credito_sin_cartera`; la **caja** no se apaga con turnos abiertos, efectivo en tránsito ni efectivo
  contado en el último cierre; la **cartera** no con ningún saldo por cobrar o a favor, anticipos incluidos:
  `cartera_con_saldos`; el **crédito** siempre; el **control de existencias** no con descargas pendientes y, con mercadería,
  pide el conteo valuado a hoy y lo deja en `inventarios_periodicos` como `cambio_de_control`), exige segunda persona para
  apagar caja o existencias (autoaprobada si en la empresa nadie más tiene el permiso; la contraseña se verifica **antes** de
  abrir la transacción y no abre sesión), guarda y audita `configurar` (antes, después, apagadas, encendidas) y `autorizar`.
  Como caja y ventas se limitan por caja, apagar caja o existencias exige que quien configura vea todas las cajas
  (`requiere_ver_todas_las_cajas`), para que la revisión no falle abierta. **Guardia §24.10-S2:** `GuardiaDeFunciones` y la
  base `CasoDeUsoConFuncion` (cada caso de uso, manejador del mediador, suscriptor, importación o trabajo programado declara
  `requiere('<función>')` o `exento('<razón>')`; la unidad de trabajo lo ejecuta primero: candado compartido y después lectura
  de la fila, y sin fila falla cerrado con `funciones_sin_configurar`). Una prueba recorre `aplicacion/casos-uso`, `manejadores`,
  `suscriptores`, `importaciones` y `trabajos` y falla si una clase no lo declara; otra, con dos conexiones, prueba que A apaga el
  crédito y B, que esperaba el candado, recibe `credito_no_disponible`. **Sesión:** `DefinicionModulo.valoresDeSesion(contexto)`
  corre dentro de una unidad de trabajo con la empresa activa (con la empresa A no se ven los valores de B) y entrega
  `cuentas-por-cobrar.funciones.*`. **§24.6-C:** el módulo atiende `cuentas-por-cobrar.admite_documentos_nuevos` (la cartera
  encendida) y `activos()` de Bancos deja fuera a Ventas y cobros con la cartera apagada (`estaActivo()` no cambia).
  **Pendientes:** la parte de cliente de §24.6-C (`liberarReservados`) y la pantalla (VYC-Fc); la bandeja «Por cobrar sin cartera»
  (CXC-1s); el límite de intentos de la credencial de la segunda persona es el del propio `PUT` (A-13 y `autorizaciones_de_caja`
  completas llegan con VCJ-3b, que reemplazará `PersonasDeLaEmpresaEnIdentidad`); `cartera_con_saldos` calcula los saldos con una
  consulta propia hasta que CXC-2 traiga los saldos derivados.
- **2026-11-30 — VYC-F, revisión de seguridad: la credencial de la segunda persona.** `CambiarFunciones` verifica la credencial
  solo si, según una lectura previa sin candado, el cambio apaga caja o existencias (y tras validar la coherencia); dentro de la
  transacción se vuelve a comprobar y, si ya no hace falta, se ignora (sin cambios, la contraseña buena y la mala responden
  igual). Cada fallo se audita en su propia transacción (`cuentas-por-cobrar.autorizaciones`, `autorizar_fallida`, quién pide y
  usuario intentado, nunca la contraseña) y hay un límite de 5 fallos en 15 minutos por usuario intentado
  (`demasiados_intentos_de_autorizacion`, 429; en la memoria del proceso). **§24.8-M.4:** la autoaprobación se bloquea
  (`autoaprobacion_bloqueada`) si en los últimos 30 días la auditoría de la cuenta muestra un rol o permiso quitado, un usuario
  inactivado o una empresa quitada (criterio conservador: a nivel de cuenta). **Pendiente:** si hay una sola persona y hubo una
  pérdida reciente, no hay quien autorice hasta pasados los 30 días; VCJ-3b decide si soporte puede levantarlo.
- **2026-11-30 — VYC-F, la segunda persona no se fabrica.** `CambiarContrasena` deja en la auditoría (`core.usuarios`,
  `cambiar_contrasena`, sin el hash; el autor es quien la puso) cada cambio de contraseña. Quien autoriza con credencial es
  rechazado (`autorizacion_invalida`, auditada como `autorizar_fallida`) si en los últimos 30 días fue creado, recibió un rol o
  permiso directo, o un rol ganó `funciones.configurar` o el acceso total (criterio conservador: cuenta para todos), o su
  contraseña fue puesta por otra persona y él no la ha cambiado después (`NovedadesDeAccesoDrizzle`). Sin credencial, esa
  persona sigue contando como «otra», así que no hay autoaprobación. Efecto: un usuario nuevo con el permiso no sirve de segunda
  persona durante 30 días. **Pendiente:** A-13/VCJ-3b, que reemplaza `PersonasDeLaEmpresaEnIdentidad`, debe conservar la regla.

- **2026-12-02 — CXC-3d (Ventas y cobros): depósito del efectivo cobrado directo** (`diseno-ventas-y-caja.md` §24.8-E, decisión del
  usuario del 2026-12-02). El efectivo cobrado **directo** (sin caja) nace **pendiente de depósito** y se liga al depositarlo:
  «Depositar efectivo» elige uno o varios recibos directos en efectivo pendientes (de la empresa, misma moneda), ordena a Bancos la
  nota de crédito (`bancos.registrar_nota_de_origen`, origen = el depósito) y los liga. Lo depositado cuadra con la suma de los
  recibos o lleva su **diferencia** con motivo (check `diferencia = depositado − recibos`). Tablas: `depositos_de_efectivo` y
  `cobros.deposito_de_efectivo_id` (migración `0007`; la `0008` agrega la auditoría permanente). **Concurrencia:** los recibos se
  bloquean `for update` en orden de id y solo se liga el que sigue pendiente (si no se ligan todos, se deshace). **Anular** el
  depósito anula la nota en Bancos con su inverso (`bancos.anular_movimiento_de_origen`), devuelve los recibos a pendientes y deja
  rastro `anular`; la nota de un depósito no se corrige, elimina ni anula desde Bancos (aviso `movimiento_por_cambiar`).
  Permisos nuevos: `cobros.depositar-efectivo` y `cobros.anular-deposito-de-efectivo`. Reporte **«Efectivo sin depositar»** con
  antigüedad y tramos, y «Cobrado sin caja ni banco» ya no cuenta como por depositar lo depositado a la fecha. Pantalla: botón
  «Depositar efectivo» en Cobros (ventana con tarjetas para el celular), marca «Por depositar» y lista «Depósitos de efectivo».
  **Con Bancos apagado no hay a dónde depositar:** por VU-P2 el cobro directo en efectivo sigue existiendo y queda como efectivo
  por depositar sin acción de depósito (la decisión del usuario se aplica con Bancos activo). **Pendientes:** segunda persona para
  anular un depósito, y que `AnularCobro` rechace un recibo ya depositado.
- **2026-12-02 — CXC-3d, correcciones de revisión (Ventas y cobros).** (1) Concepto propio de Bancos `deposito_de_efectivo_cobrado`
  para la nota del depósito (migración `bancos/0043`; reservado a Ventas y cobros; no marca la nota): con `cobro_a_cliente` el cliente
  quedaría acreditado dos veces al pasar los conceptos a Contabilidad. (2) Tabla `depositos_de_efectivo_recibos` (solo se agrega;
  migración `cuentas-por-cobrar/0009`, clasificada en `restricciones-de-ventas-y-cobros.ts`): el depósito anulado conserva sus recibos
  y el corte de «Cobrado sin caja ni banco» a una fecha intermedia ya no cuenta dos veces el efectivo depositado entre el depósito y su
  anulación (usa `fecha_de_anulacion`). (3) Cliente: lista de depósitos paginada, ficha del depósito (cuenta, boleta, recibos, anular)
  y, en la ficha del cobro, en qué cuenta se depositó. Detalle en `diseno-ventas-y-caja.md` §24.8-E.
- **2026-12-02 — Diseños de Ganadería y Cultivos (módulos de rubro).** `docs/modulos/diseno-ganaderia.md` y `diseno-cultivos.md`,
  con dictamen del contador, validación del contador y revisión de seguridad aplicadas (§20 de cada uno). El usuario aceptó todas
  las recomendaciones y respondió su operación: hay ganado ajeno (GP-13 a), los cuatro rubros ganaderos pesan igual, hay
  plantaciones (CU-P13 a), renta en especie o aparcería (CU-P14 a), jornaleros con IGSS (CU-P15 a) y ventas con anticipos de
  habilitación (CU-P11 fase 2 con diseño propio). Respuestas en §21 de cada diseño.
- **2026-12-08 — VCJ-10 (Ventas y cobros): depósito de turno con Bancos** (`diseno-ventas-y-caja.md` §24.10-Z.5). Con Bancos activo, el
  depósito en tránsito de la caja se confirma registrando la nota de crédito en la cuenta que lo recibió o ligando una nota de Bancos que ya
  existe (mismo monto, vigente, sin otro uso); queda guardada en `movimientos_de_caja.movimiento_de_banco_id`, ahora única
  (migración `0011_vcj_10_nota_de_bancos_unica`). Esa nota no se anula ni se elimina desde Bancos. Ruta nueva
  `GET …/movimientos/:id/notas-para-confirmar` y ventana «Confirmar el depósito» en la pantalla Caja. **Pendiente:** probarla de punta a
  punta en el navegador; la anulación de un depósito ya confirmado sigue sin existir (se rechaza solo mientras está en tránsito).
- **2026-12-02 — VYC-F2 (corrección): el servidor hace cumplir «la caja exige Bancos».** Abrir turno, registrar movimientos y confirmar
  (depósito o traslado) exigen la función `caja` encendida de la empresa (`caja_no_disponible`, `exigirCajaEncendida`, puerto
  `FuncionesDeEmpresa.cajaEncendida`). Como `caja` solo se enciende con Bancos (o ya estaba encendida «de antes»), una cuenta nueva sin Bancos
  no abre turnos, no deposita ni confirma. La confirmación sin Bancos queda solo para esa caja encendida de antes. Crear cajas (catálogo sin
  movimiento de dinero) y rechazar/anular no se bloquean. Pendiente aparte: migrar el resto de casos de uso a `CasoDeUsoConFuncion`
  (`declaracion-de-funciones.prueba.ts` ya fallaba).
- **2026-12-02 — VYC-F2 (corrección): el depósito con Bancos queda en tránsito hasta VCJ-10.** En la caja, con Bancos activo, solo los traslados muestran «Aceptar»; el depósito explica que se confirmará en Bancos y «Rechazar» sirve solo si el dinero nunca llegó al banco (vuelve a la caja como ingreso, con rastro). Mientras VCJ-10 no exista, esos depósitos siguen en tránsito (impiden apagar la caja). Documentado en `diseno-ventas-y-caja.md` §24.10-Z.5.
- **2026-12-02 — VYC-F2 (Ventas y cobros): la caja exige Bancos** (`diseno-ventas-y-caja.md` §24.10-Z.5). Encender la caja sin Bancos
  activo: `caja_sin_bancos`. Bancos no se desactiva con la caja encendida en alguna empresa de la cuenta: nuevo gancho genérico
  `DefinicionModulo.impedimentosAlDesactivar` (core) y función `security definer` `cuentas_por_cobrar.empresas_con_caja_encendida`
  (migración `0007_vyc_f2_caja_exige_bancos`, sin tablas nuevas). Con Bancos activo, el depósito de caja ya no lo confirma una segunda persona
  (`deposito_se_confirma_en_bancos`; queda a la espera de VCJ-10). Lo existente no se rompe: la caja ya encendida sin Bancos y sus depósitos
  siguen funcionando. Pantalla de Funciones: la caja explica por qué no se enciende. Fiar, crédito y cartera siguen sin Bancos.
- **2026-12-02 — CXC-2c (Ventas y cobros, cliente): «Aplicar nota de crédito».** Pantalla con el mismo trazo que «Cobrar» (cliente, nota con
  saldo libre, facturas y montos parciales, «Repartir desde la más vieja», barra con lo que rebaja y lo que queda libre, confirmación con
  resumen) y la lista de lo ya aplicado con «Quitar» y motivo. Accesos desde el menú, la ficha de la nota y el estado de cuenta, con
  `cobros.aplicar`. Servidor sin migración: `deControl` en los saldos y `automatica` en las aplicaciones (el cliente no adivina esas reglas;
  el servidor las sigue exigiendo). Detalle en `diseno-ventas-y-caja.md` (CXC-2c). **Pendiente:** probarla de punta a punta en el navegador.
  Corrección (revisión): la nota elegida se conserva aunque se agote (`notaTrasRecargar`: solo se elige sola si no había ninguna), la sección «Lo que esta nota ya rebajó» se muestra con cualquier nota elegida (con o sin saldo libre) y cada aplicación dice su nota.
- **2026-12-02 — VYC-F (Ventas y cobros): decisiones del usuario sobre apagar funciones** (`diseno-ventas-y-caja.md` §24.10-Z). (1) Apagar la
  caja también cuenta los cheques del último arqueo de cierre («efectivo o cheques»). (2) La segunda persona no tiene ventana de 30 días:
  `CrearUsuario` audita la contraseña inicial como `cambiar_contrasena` con su autor y quien la recibió de otro no autoriza hasta cambiarla él
  mismo. (3) Apagar caja o existencias exige ver todas las cajas (`requiere_ver_todas_las_cajas`), documentado. (4) Un segundo conteo
  periódico del mismo día anula el anterior (auditado) y vale el nuevo.
- **2026-12-02 — REC-2 (Inventarios para Producción y Cultivos, servidor).** Migración `0024_rec2_clases_de_produccion`: suma
  `salida_a_produccion` (salida al costo del método) y `entrada_de_produccion` (entrada al costo fijo que calcula el origen) al
  `check` de clases y al de origen (`documentos_origen_segun_clase`, ahora con cuatro clases con origen). Dos órdenes del mediador
  (`core/contratos/inventarios-produccion.contratos.ts`), `inventarios.registrar_salida_a_produccion` y
  `registrar_entrada_de_produccion`, sin ruta ni permiso propio, idempotentes por `origen: { modulo, documentoId }` y respondiendo
  `{ documentoId, numero, costoCentavos, porLinea }`; se anulan con `inventarios.anular_documento_de_origen` (A-14: solo desde su
  origen). Se factorizó `RegistroConOrigen` (`aplicacion/kardex`) con lo común de las cuatro órdenes con origen y
  `salida-con-origen.ts` en el dominio. Pruebas unitarias y de API (`inventarios-ordenes-de-produccion`). **Pendiente:** REC-3
  (órdenes de producción) y CU-0a las conectan.

- **2026-12-02 — VCJ-3 (Inventarios para Ventas y cobros, servidor).** Migración `0023_vcj3_origen_de_ventas`. Clases nuevas
  `salida_por_venta` (salida, costo del método) y `devolucion_de_venta` (**entrada** con `movimiento_de_origen_id` a la salida, costo
  que sigue el de su salida); columnas `modulo_de_origen` y `documento_de_origen_id` (sin llave) con el único parcial
  `documentos_origen_unico (empresa_id, clase, modulo_de_origen, documento_de_origen_id) where modulo_de_origen is not null and estado =
  'vigente'` y checks (las dos clases exigen origen, las demás lo dejan nulo; las dos columnas juntas). Tres órdenes del mediador
  (`core/contratos/inventarios.contratos.ts`, sin ruta ni permiso propio): `inventarios.registrar_salida_por_venta`,
  `registrar_devolucion_de_venta` (responden `{ documentoId, numero, costoCentavos, porLinea }`) y `anular_documento_de_origen`. Son
  **idempotentes por origen**: toman los candados de los artículos y luego buscan el documento vigente del origen, así dos órdenes
  iguales a la vez dejan uno solo. **A-14:** un documento con `modulo_de_origen` solo se anula con ese módulo
  (`AnularDocumento` rechaza con `documento_de_otro_modulo` desde la ruta de Inventarios; la regla vive en Inventarios, no en un aviso),
  y la salida con devoluciones vigentes no se anula (`salida_con_devoluciones`). **A-15 (CV-7):** `CostosDeSalidas` anota lo que
  costó cada salida en el recorrido (compartido entre los tramos de método) y la entrada de una devolución de venta vale la parte
  del costo **ya recalculado** de su salida, con promedio y con PEPS (una capa nueva a ese valor); el recálculo le guarda el costo
  y el unitario. Prueba obligatoria (unitaria y de API): venta, compra con fecha anterior, devolución; el saldo queda como si la venta
  nunca hubiera salido. **Decisiones:** (1) la devolución de venta es una entrada, pero dentro del día se ordena **con las salidas**
  (`orden_del_dia = 2`, `enOrdenDeSalida` en el motor), para que una devolución del mismo día vaya después de su venta y el
  motor no dependa de un costo que aún no calculó; (2) el motor distingue la devolución de venta de la entrada con origen de un
  `error_de_registro` por `costo_del_metodo = true` en una entrada (ninguna otra lo tiene) y no la toma como devolución a
  proveedor (esa es una **salida** con origen); (3) las órdenes llevan `origen: { modulo, documentoId }` (como Bancos) en vez de
  `ventaId`, y el origen de una devolución es la devolución del otro módulo, no la venta, para poder devolver en partes; (4) no se
  publican eventos nuevos de Inventarios: salen `documento_anulado` y `costo_recalculado`, y Ventas y cobros publica el costo en
  sus propios eventos (§13.3). **Pendientes:** el `costo_recalculado` no lista los cambios de costo de las devoluciones de venta
  (solo los de salidas); VCJ-4i debe conectar la venta de Ventas y cobros a estas órdenes (la descarga posterior usa como origen
  la línea, §24.2) y guardar el `movimientoId` de cada renglón; Producción (REC-2) suma sus dos clases al mismo `check`
  (`CLASES_CON_ORIGEN`); la conciliación del libro (VCJ-8) aplica A-14 a Libro y Cartera. Cliente: las dos clases se nombran en
  pantalla y no tienen botón de anular.

- **2026-12-03 — Unión de los carriles de Ventas y cobros: el guardia de funciones llega a todos los casos de uso.** Al unir
  caja, catálogo y venta, y cartera con VYC-F, la prueba de §24.10-S2 señaló unas 125 clases sin declarar su función. Ahora cada
  caso de uso de `cuentas-por-cobrar` extiende `CasoDeUsoConFuncion` y declara `requiere('caja')` (turnos,
  arqueos y movimientos que escriben), `requiere('cartera')` (aplicar y quitar abonos, cambiar vencimiento, contraseñas y
  cobros) o `exento('razón')` (lecturas, catálogos de configuración, cajas y sus accesos, y autorizaciones) o
  `segunLaOperacion('razón')` (ventas y su anulación, `recibir_documento` por §24.8-A y la anulación por aviso: no exigen una
  función fija, pero toman el candado compartido antes de leerlas; `declaracion-de-funciones.prueba.ts` acepta los tres tipos).
  Las cajas y sus accesos no exigen la caja: crear una caja no enciende la función (§24.8-K, VU-P1) y la directa se asigna y se quita con la caja apagada (§24.8-M). `segunLaOperacion` queda anotado en §24.10-S2 del diseño. Las dependencias piden `guardia` en vez de `unidadDeTrabajo`; las clases de apoyo (dependencias,
  armadores, resolutores) salieron de `casos-uso/` a `aplicacion/apoyo/<área>/` porque la prueba revisa toda esa carpeta. Lo que
  se hacía antes de abrir la transacción (revisar el comprobante, leer permisos, hallar quién ve el traslado) va en
  `antesDeAbrir`; la base ganó `contextoDe` para abrir la transacción con otro operador (traslados). Los casos de uso con tres
  parámetros (reabrir turno, anular arqueo y movimiento, confirmar y rechazar movimiento, guardar condiciones, listar
  documentos) reciben un objeto. Las pruebas de API que usan cajas encienden la función con `darDeAltaCuenta(..., { conCaja:
  true })` (la caja nace apagada). Dos pruebas viejas estaban mal: las de Libro de ventas registraban factura especial de una
  persona jurídica sin confirmar (ahora envían la confirmación), y las de constancias de Cuentas por pagar buscaban la
  retención en el mes de emisión, pero la fecha la fija Libro de compras (IVA, la de recepción; ISR y factura especial, la de emisión), así que ahora la buscan en el mes de su propia fecha (fallaban solo cerca del cambio de mes).
- **2026-11-30 — VCJ-1, correcciones de revisión (Ventas y cobros).** `tieneVentas` de productos ya no depende de las cajas
  que ve quien pregunta: lee las líneas con el alcance de cajas abierto solo en esa consulta (sin migración, por la regla de los
  carriles; **pendiente:** pasarlo a una función `security definer` como `numeracion_en_uso` cuando se pueda migrar el módulo).
  Un producto que ya es componente de un combo no puede volverse combo (`ActualizarProducto`), para que el combo siga de un nivel.
- **2026-11-30 — VCJ-1 y VCJ-1n (Ventas y cobros, servidor): catálogos de venta, formas de control y numeraciones.** Sin
  migraciones: las tablas ya existían. **Medios de pago** (los cuatro de sistema se siembran al primer listado o alta; no se
  inactivan, no cambian si son efectivo ni se eliminan), **conceptos de caja** (lista inicial sin rubro) y **productos**
  (artículo, platillo, servicio, bien sin existencia y combo con sus componentes; el artículo debe existir y un platillo apunta a
  un «producto terminado»; con ventas ya no cambian tipo, artículo ni descarga; **todo cambio de precio queda en la auditoría
  como `corregir`** con el antes y el después) con Excel de importar y exportar (todo o nada, artículo por código o nombre; un
  combo no entra por Excel). `repartirCombo` (dominio, centavos enteros): un centavo a cada componente, el resto en proporción a
  su valor y el residuo al de mayor valor. **Formas de venta (solo control):** alcance explícito, título de lista cerrada,
  nombre sin palabras de documento tributario, prefijo con la lista de §25.6 y su normalización de dígitos; en una empresa
  inscrita (§3.9) crear, cambiar o eliminar exige `formas.configurar-control`; cada cambio audita `configurar` con el antes y el
  después; solo se exportan. **Numeraciones de control:** crear (la general nace con la forma), cambiar, inactivar, reactivar,
  reemplazar, eliminar y fijar el número inicial (`numeraciones.fijar-inicio`, solo antes del primer documento y hacia arriba),
  con `numeracion_en_uso` bajo `for update`, el alcance de caja en cada acción y el próximo número oculto para las cajas
  ajenas; solo se exportan. **Controles de la empresa:** ruta propia con `controles.configurar` que audita `configurar`. Nuevo
  permiso `formas.exportar`. **Pendientes:** `Correlativos` aún no asigna números (lo hace VCJ-4 con el `for share` y volver a
  elegir); la foto del producto y el menú del día (VCJ-6); pasar un producto a «vender sin control de existencia» y «vincular a
  un artículo»; que «producto con ventas» no dependa de la seguridad por caja pide una función `security definer` en una
  migración de Ventas y cobros; el aviso de «se queda sin numeración» al inactivar es de la pantalla.
- **2026-11-30 — VCJ-2 (Ventas y cobros, servidor): cajas con alcance, caja directa y turnos.** Cajas (`/api/cuentas-por-cobrar/cajas`):
  alta, lectura, edición, inactivar y reactivar, eliminar y Excel, con alcance por `accesos_a_cajas` (la ventana de accesos copia
  la de Inventarios: `cajas.asignar`, con auditoría de cada `asignar` y `quitar`). La caja directa la ven todos y es intocable
  (`caja_directa_intocable`: ni se edita, ni se inactiva, ni se elimina; no abre turnos, `caja_sin_turnos`). Una caja con turno
  abierto no se inactiva: la fila se bloquea con `for update` al cambiarla y con `for share` al abrir turno, para que no se crucen.
  Turnos (`/api/cuentas-por-cobrar/turnos`): abrir, listar y obtener; el correlativo es `cuentas-por-cobrar.turnos` (con el reinicio
  anual de la empresa), la fecha de operación sale del reloj de la empresa y el fondo viaja en centavos enteros. Abrir a nombre de
  otra persona exige que ella use la caja y que haya aceptado (`aceptar_turno`): la aceptación se gasta con un solo `update`
  condicionado a caja, personas, hash y vigencia. El hash es sha-256 de `aceptar_turno|caja|responsable|centavos del fondo`.
  Pruebas de RLS con dos cajeros (cada uno ve su caja y la directa; el turno ajeno responde 404; quitar el acceso lo oculta) y de
  carrera (tres aperturas a la vez en una caja: una sola gana). **Quedan para otros pasos:** cerrar y reabrir turno, con arqueo
  (VCJ-5); crear la aceptación con credencial (VCJ-3b: debe usar el hash de arriba); el aviso `usuario_sin_bodega_de_la_caja` al
  asignar (VCJ-4); y las pantallas (VCJ-2c).
- **2026-11-30 — VCJ-3b (Ventas y cobros, servidor): credencial de una segunda persona y autorizaciones de caja.** A-13 en el core:
  `VerificarCredencial` (`core/identidad`, exportado como `verificadorDeCredencial`) comprueba usuario y contraseña de otra persona
  **sin abrir sesión**, con la misma respuesta (`credencial_incorrecta`) sea cual sea el dato que falle (también si está inactiva o es de
  soporte). Límite de intentos por usuario y caja: 5 fallos en 10 minutos (429 `demasiados_intentos_de_credencial` con `Retry-After`),
  en la memoria del proceso (`LimiteDeIntentosEnMemoria`; un reinicio lo borra). En Ventas y cobros: `POST /api/cuentas-por-cobrar/autorizaciones`
  (sesión, empresa y módulo; no pide permiso a quien pide: la caja la limita la RLS y el permiso lo debe tener quien autoriza; 20
  solicitudes por minuto por usuario). Guarda una fila de `autorizaciones_de_caja` de un solo uso, ligada a acción, operación (hash) y monto,
  que vence a los 2 minutos medidos por la base. Cada acción exige a quien autoriza su permiso (`REGLAS_DE_ACCION`; `retrofechar_a_anio_cerrado`,
  SEG-NC3, exige `ventas.retrofechar`) y usar la caja (en la directa basta trabajar en la empresa). `aceptar_turno` calcula el hash en el
  servidor con `hashDeAceptacionDeTurno`, así que ya se puede abrir un turno a nombre de otra persona de punta a punta. Autoaprobación:
  solo si no hay otra persona activa con el permiso y la caja (VJ-P12), nunca en `aceptar_turno` ni `devolver_saldo_directo`, y se bloquea
  30 días si en ese plazo se quitó el acceso a otra persona que aún tiene el permiso (VU-P8, leído de la auditoría de accesos a cajas).
  Cada intento queda en `core.auditoria` (`cuentas-por-cobrar.autorizaciones`, `autorizar`), concedido o rechazado, sin contraseñas.
  `AutorizacionesDeCaja.consumir` (un `update` condicionado a acción, caja, solicitante, hash y monto) queda listo para VCJ-4.
  Sin migraciones. **Quedan:** `aceptar_devolucion` (no se ofrece: el diseño no dice su permiso); que la anulación de un turno cerrado
  exija `anular-turno-cerrado` en quien autoriza (VCJ-4); el límite de intentos en la base si algún día hay varios procesos; y la pantalla
  de autorización del Mostrador (VCJ-4c).
- **2026-11-30 — VCJ-4 (Ventas y cobros, servidor): `RegistrarVenta` de contado de control sin descarga y `AnularVenta`.** `POST
  /api/cuentas-por-cobrar/ventas` registra una venta de contado con una forma de control, de servicios, bienes sin existencia y combos de
  ellos, con turno abierto o en la caja directa. **El servidor pone todo:** precios (el cliente manda producto, cantidad y descuento),
  centavos enteros con medio centavo hacia arriba, reparto del combo entre sus componentes, número (numeración elegida con `for share`
  y vuelta a elegir en otra sentencia, §25.4; error `numeracion_cambiada`), `numero_impreso`, `vendida_en` y fecha. Idempotencia por
  `(caja, vendedor, clave)` con hash sha-256 del contenido: mismo contenido responde la venta ya creada, otro contenido es 409
  `clave_de_idempotencia_reutilizada`, y la carrera se resuelve con `on conflict do nothing` y deshaciendo la transacción (el número
  también). Reglas: permisos `ventas.vender-control` y, en la directa, `ventas.vender-sin-turno`; caja encendida (con turno) o apagada
  (directa); turno abierto con `for share`; forma activa y permitida a la caja y al usuario; descuento por línea (monto o porcentaje) hasta
  el tope sin permiso, y sobre él `ventas.descontar` o la autorización de un encargado (`descuento`, ligada a la venta y al monto del
  descuento) a cuyo nombre queda, sin pasar nunca del máximo ni dejar la línea en cero; pagos que suman exactamente el total, con vuelto,
  referencia y banco del cheque; motivo de control obligatorio en empresa inscrita; retrofecha con `ventas.retrofechar`, motivo y
  auditoría `ajustar`, y a un año anterior con reinicio anual la autorización `retrofechar_a_anio_cerrado`; máximo 500 líneas (NC-P12).
  `POST …/ventas/:id/anular` (con `ventas.anular`) exige la autorización de una segunda persona (`anular_venta`, ligada a la venta y a su
  total), el motivo, y deja la venta anulada con su número, sus pagos no vigentes, la auditoría `anular` con la venta como estaba y el
  evento `venta_anulada`; rechaza ventas formales, con cargo, regularizadas o ya anuladas. Eventos `venta_registrada` y `venta_anulada`
  (`core/contratos/cuentas-por-cobrar-ventas.contratos.ts`). Sin migraciones. Los permisos se leen **antes** de abrir la transacción
  porque `PermisosDeUsuario` usa su propia conexión del grupo y 20 ventas a la vez agotaban las 10 conexiones. **Quedan:** descuento por
  total; `articulo`, `platillo` y combos con descarga (VCJ-4i); anular de un turno cerrado o de un día anterior (falta el movimiento de
  devolución, VCJ-5; hoy responde `anulacion_de_turno_cerrado_no_disponible` tras comprobar el permiso); crédito, mixto y pedidos
  (VCJ-8); `fel_externa` y `consolidar_al_cierre` como motivos; `exigirFuncion` en lugar de la lectura simple de las funciones (VYC-F);
  la prueba de dos transacciones cruzadas con los recibos (CXC-3); y la pantalla (VCJ-4c). **Caja directa (§24.8-E):** con Bancos contratado solo admite efectivo (`cobro_directo_no_disponible`); sobre `cobros.tope_directo` (0 por omisión) pide la autorización `cobro_directo_sobre_tope` de una segunda persona; y toda venta directa deja auditoría con monto, medios, cliente y quién autorizó. Faltan el reporte «Cobrado sin caja ni banco» y el cobro `directo` en sí (CXC-3).
- **2026-11-30 — VCJ-4 (correcciones): foto fiscal completa y segunda persona en la anulación del pasado.** La venta copia al venderse
  el NIT y el nombre de la empresa (en `foto_fiscal.empresa`) y el régimen de IVA e ISR del mes de su fecha (`ventas.regimen_iva` y
  `regimen_isr`; nulos si no hay historial fiscal), leídos con `ConsultasParaVender.fotoFiscalDeLaEmpresa` sobre las tablas de Libro de
  compras (`usaTablasDe`). Anular una venta de un turno cerrado o directa de un día anterior exige `ventas.anular-turno-cerrado` también a
  quien autoriza: `reglaDeLaSolicitud` usa esa regla si la solicitud trae `delPasado: true` (cuenta para la autoaprobación) y `AnularVenta`
  lo revisa de nuevo al gastar la autorización (`autorizador_sin_permiso`), sin migración (la acción sigue siendo `anular_venta`).
- **2026-11-30 — VCJ-4c (Ventas y cobros, cliente): Mostrador, comprobante de control, autorización de encargado, bloqueo y cambio de
  usuario.** Rutas `/ventas-y-cobros/mostrador` (permiso `ventas.crear`) y `/ventas-y-cobros/ventas/:ventaId` (ficha y reimpresión,
  `ventas.ver`); entrada «Mostrador» en el menú de Operación. **Mostrador:** caja y forma arriba (con la etiqueta «Control» y el turno), buscador
  por nombre o código sin tildes, categorías, lector de códigos con la cámara, un botón por producto y el carrito (cantidad con + y −
  o escrita, descuento por línea en monto o porcentaje, quitar). En el celular el carrito va en una barra fija abajo (total y Cobrar) y una hoja
  «Venta en curso»; en pantalla ancha, a la derecha. Cobrar abre una ventana con un pago en efectivo por el total (venta de dos toques), billetes
  sugeridos y vuelto; «Agregar otro medio» reparte el cobro (mixto); tarjeta y transferencia piden referencia y el cheque, su banco. **El precio
  nunca se manda:** la lógica pura (`edicion-de-venta.ts`, `edicion-de-cobro.ts`) solo estima el total con los mismos enteros que el servidor
  para llenar el pago, y el servidor vuelve a calcular. **El servidor decide y el mostrador reacciona:** `descuento_sin_permiso` y
  `autorizacion_requerida` en la caja directa abren la ventana de autorización (usuario y contraseña de quien autoriza, sin abrir su sesión; el
  hash `accion|caja|referencia|centavos` es el del servidor, `hash-de-autorizacion.ts`) y repiten el mismo cobro; `motivo_de_control_obligatorio`
  muestra el motivo de control. La clave de idempotencia se conserva mientras el contenido no cambie y se renueva si cambia
  (`cobro-en-curso.ts`). **Comprobante** con leyenda fija, título de la forma y «No. …»; sin NIT, IVA ni saldos; Imprimir con el papel de la
  forma y Compartir con la Web Share API (sin ella copia el texto); la ficha lo muestra como «Reimpresión» y, si la venta es de control, de
  contado y vigente, ofrece **Anular** con resumen, motivo y autorización de otra persona (`delPasado` si la fecha es anterior a hoy). **Bloqueo**
  por `mostrador.minutos_de_bloqueo` (ahora `publica: true`, único cambio de servidor) que tapa la venta sin perderla; volver pide la
  contraseña y «Cambiar de usuario» pide usuario y contraseña, vacía el carrito y recarga el catálogo. Entra con un `ClienteHttp` aparte para que un 401 por
  contraseña mala no cierre la sesión. Pruebas del cliente: 29 (carrito, cobro, comprobante y sus palabras prohibidas, reglas, hash). Pendiente de servidor
  (no se hizo para no tocar el carril): ruta `GET /cuentas-por-cobrar/mostrador/:cajaId` del diseño §1360, para que quien solo vende no necesite
  los permisos `.ver` de cajas, formas, productos y medios; PDF del comprobante en servidor (hoy se imprime del navegador y se comparte como texto);
  búsqueda y alta de cliente en el mostrador (VCJ-8); existencias y bodega (VCJ-4i).
  **Corrección del bloqueo (2026-11-30):** la marca pasa de `sessionStorage` a `localStorage` (la comparten las pestañas nuevas y sobrevive al cierre de la PWA) y una guardia global del enrutador (`desvioPorBloqueo`) manda al mostrador cualquier ruta mientras la sesión esté bloqueada. Sigue pendiente que el servidor marque la sesión como bloqueada.
- **2026-11-30 — VCJ-4c, correcciones de la revisión.** (1) **Bloqueo del mostrador:** la marca de bloqueo se guarda en la pestaña
  (`sessionStorage`, `estado-de-bloqueo.ts`) y se revisa al montar el mostrador; mientras dura, todo el documento menos la pantalla de bloqueo
  queda `inert` (`aislar-pantalla.ts`, también las ventanas de cobro y autorización que van fuera de la página) y salir de la ruta se
  cancela. Recargar, Atrás o volver a entrar ya no lo saltan. Lo ideal sigue pendiente: que el servidor marque la sesión como bloqueada.
  (2) **Cambio de usuario:** al entrar de nuevo se vuelve a fijar la empresa en que se vendía (`cambio-de-usuario.ts`), así el mostrador no se
  reinicia ni cambia de empresa; si quien entra no tiene acceso a ella se cierra su sesión y se avisa. `POST /autenticacion/iniciar-sesion`
  cierra la sesión que traía la cookie (no se acumulan sesiones de 30 días). (3) **Comprobante:** `VentaDto.vendidaPorUsuario` (nombre de
  usuario) en vez del uuid en «Atendió». (4) **Anulación del pasado:** el cliente manda `delPasado` solo si la venta es de la caja directa
  (sin turno) de un día anterior (`anulacion-del-pasado.ts`), como decide el servidor. (5) **Servidor:** `AnularVenta` vuelve a comprobar toda
  autoaprobación con la regla que corresponde a la venta real (permiso común o del pasado, otras personas activas con acceso a la caja):
  un `delPasado` falso o inexacto de la solicitud ya no abre una autoaprobación que la venta no permitía.
  **Pendiente que bloquea la publicación:** (6) la ruta `GET /cuentas-por-cobrar/mostrador/:cajaId` (`ventas.crear`, §15.5) no existe: el
  mostrador sigue leyendo cajas, formas, productos, medios y turnos con sus permisos `.ver`, y un cajero con solo `ventas.crear` no puede
  abrirlo. Es una ruta de servidor nueva (carril de ventas); hasta entonces el rol del cajero necesita esos `.ver`. Pendiente menor: que
  `SolicitarAutorizacion` deduzca `delPasado` de la venta (hoy la solicitud no lleva `ventaId`, solo el hash).
- **2026-11-30 — VCJ-1c (Ventas y cobros, cliente): Formas, Productos, Medios, Conceptos, Numeraciones y Controles.** Medios de pago y
  conceptos de caja salen del generador (solo el lado del cliente, porque las tablas y el servidor ya existían) y se completaron a
  mano: eliminar con confirmación, estado vacío con acción, y los cuatro medios de sistema se ven con sus interruptores bloqueados
  (los dice el servidor con `claveDeSistema`). **Productos** (lista, formulario y ficha): el formulario cambia según el tipo
  (artículo y platillo piden artículo de Inventarios; el platillo, además, la descarga; el combo, sus componentes con cantidad), la
  lista tiene búsqueda por nombre, código y categoría, filtro por tipo y por activos, y los selectores van por nombre. **Formas
  de venta**: ventana con título de lista cerrada, papel, prefijo al crear, cajas (con «se ofrece» y «primera») y usuarios con
  casillas, y sus numeraciones a la vista con enlace. **Numeraciones de control**: lista y ventana, y por tarjeta «Reemplazar»,
  «Empezar en…», inactivar o reactivar y eliminar, cada una con el resumen de lo que va a pasar; el próximo número solo se ve si
  el servidor lo manda. **Controles de ventas y caja**: una pantalla con los ocho controles agrupados por lo que cuidan. Excel:
  medios, conceptos y productos importan y exportan; formas y numeraciones solo exportan. **Pendientes:** las cajas se leen de
  `GET /cuentas-por-cobrar/cajas` (VCJ-2): mientras no exista la pantalla lo explica y la forma se ofrece en todas; la tarjeta de la
  numeración no sabe si ya se usó (el servidor responde `numeracion_en_uso` con su mensaje), conviene que el DTO traiga `enUso`;
  la sección de numeraciones dentro del formulario de la forma queda como lista con enlace, no editable; `npm run revisar` falla
  en dos archivos de prueba del servidor de VCJ-1 (`casos-uso-de-productos.prueba.ts` por tamaño y `repositorio-productos.prueba.ts`
  por `tx` sin usar), no tocados aquí.
- **2026-11-30 · VCJ-3b, correcciones de la revisión de seguridad.** La credencial de la segunda persona (`VerificarCredencial`)
  ahora recibe quién pide y si el usuario trabaja en la empresa: quien no es de la empresa responde `credencial_incorrecta` y cuenta
  como fallo (sin pistas de contraseñas de otras cuentas). Además del límite por caja y usuario (5 en 10 minutos) hay un límite
  global por usuario y otro por solicitante (20 por hora cada uno). El intento se reserva antes de verificar (`LimiteDeIntentos.reservar`,
  síncrono por dentro) y se devuelve al acertar, así una ráfaga no se salta el límite. El bloqueo de 30 días de VU-P8 cuenta también,
  según la auditoría, inactivar al usuario, sacarlo de la empresa, quitarle el rol o el permiso y quitar el permiso a un rol (sin saber
  a quién: bloquea, por seguridad), aunque ya no esté activo ni tenga el permiso, también en la caja directa. Sin migraciones.
- **2026-11-30 — VCJ-5 (Ventas y cobros, servidor): movimientos de caja, arqueos, cierre y reabrir.** Movimientos
  (`/api/cuentas-por-cobrar/movimientos`): ingreso, gasto, compra de inventario, retiro, depósito y traslado; una sola ruta que pide la
  sesión y el módulo y el caso de uso exige el permiso de su tipo (`ingresar`, `gastar`, `comprar`, `retirar`, `depositar`,
  `trasladar`). El retiro exige la autorización de otra persona desde el primer centavo y el gasto o la compra sobre
  `movimientos.tope_de_gasto` (por omisión Q0), con la foto del comprobante; el hash de la autorización es
  `sha256(accion|cajaId|turnoId|medioId|montoEnCentavos)`. Doble toque con `claveDeIdempotencia`. Depósitos y traslados salen de la
  caja desde que se registran y quedan «en tránsito»: los confirma otra persona (`movimientos.confirmar`; en un negocio de una sola
  persona, quien los registró), el traslado lo acepta quien indica su turno abierto en otra caja (nace un ingreso ligado con el concepto
  de sistema «Efectivo en tránsito») y al rechazarlos el dinero vuelve como ingreso al turno abierto de la caja de origen. Anular
  (`movimientos.anular`, con motivo y auditoría) solo vale para lo que no es de tránsito ni compra. Arqueos
  (`/turnos/:id/arqueos`, `/arqueos`): conteo por denominación y cheques uno por uno; el servidor recalcula contado, esperado
  (`esperadoDelTurno`, §5.2: pagos de venta efectivo y cheque aparte, ingresos, abonos, gastos, retiros, depósitos, traslados y
  devoluciones) y diferencias; fuera de la tolerancia exige motivo. Con el arqueo ciego (`arqueo_ciego`) la API no devuelve esperado
  ni diferencias a quien no tiene `arqueos.ver-esperado` (tampoco en el resumen del turno). Anular un arqueo exige la autorización de otra
  persona (`anular_arqueo`, hash `sha256(anular_arqueo|cajaId|arqueoId)`). Cerrar (`/turnos/:id/cerrar`) toma el bloqueo para
  actualizar el turno, exige el arqueo de cierre vigente y que lo esperado no haya cambiado desde el arqueo (si cambió,
  `arqueo_desactualizado`), y deja la foto de los totales en `turnos.foto_de_cierre` y en la auditoría. Reabrir (`turnos.reabrir`, con
  motivo) solo el último turno de la caja; anula su arqueo de cierre en la misma transacción. La compra de inventario desde la caja solo se
  ofrece con `controla_existencias`, pero la orden `inventarios.registrar_compra_sin_factura` la atiende VCJ-3 (aún sin unir):
  mientras, `ComprasDeInventarioPendiente` responde `compra_sin_factura_no_disponible` sin registrar nada. Sin migraciones ni eventos
  (`turno_cerrado`, `movimiento_de_caja_registrado`… quedan para Contabilidad, VCJ-12). Pruebas: dominio, casos de uso, API (tres archivos)
  y la consulta de partidas contra PostgreSQL.
- **2026-11-30 — VCJ-5c (Ventas y cobros, cliente): pantalla Caja.** Ruta `/cuentas-por-cobrar/caja` (sección Operación, permiso
  `turnos.ver`): elegir la caja (por nombre; sola si es una), ver el turno abierto con su fondo, el efectivo y los cheques esperados y lo
  movido por origen (con arqueo ciego solo aparece el aviso, nada de totales), registrar ingreso, gasto, retiro, depósito y traslado
  (cada botón con su permiso), hacer arqueos parciales, contar y cerrar (arqueo de cierre, confirmación con resumen y cierre; si el conteo ya
  está hecho, solo «Cerrar el turno»), anular movimientos y arqueos con motivo, reabrir el último turno cerrado y aceptar o rechazar el
  dinero en tránsito (el traslado pide el turno que lo recibe). El cliente no adivina cuándo hace falta una segunda persona: intenta, y si
  el servidor responde `autorizacion_requerida` abre la ventana de usuario y contraseña de quien autoriza (sin abrir su sesión), calcula en el
  navegador el sha-256 de la operación (`hash-de-operacion.ts`, probado con vectores fijos) y repite con la autorización; el doble toque
  se evita con `claveDeIdempotencia`. Comprobante o boleta por foto o PDF (`POST /movimientos/comprobantes`). Sin migraciones. Falta:
  la compra de inventario desde la caja (espera el selector de artículos y VCJ-3), abrir turnos (VCJ-2c) y los catálogos de medios y
  conceptos de caja (VCJ-1: la pantalla ya pide `GET /medios-de-pago` y `/conceptos-de-caja`). Pruebas: 15 nuevas del cliente.
- **2026-11-30 — VCJ-5c, correcciones de revisión.** El arqueo se abre aunque falle el catálogo de medios (sin «otros medios»); si los catálogos faltan, la pantalla explica que los movimientos aún no se pueden registrar en vez de dejar botones que fallan. Si fallan las cajas, la pantalla muestra el error (no «no tiene caja») y «Reintentar» vuelve a pedirlas. Rechazar un traslado sin `movimientos.confirmar` envía el turno propio del receptor, y los destinos se filtran a los turnos que responde la persona. **Pendiente (servidor/VCJ-1):** exponer `GET /medios-de-pago` y `GET /conceptos-de-caja` (con `.ver`), y un listado de traslados por recibir que incluya los de cajas que el receptor no ve (hoy `GET /movimientos?confirmacion=en_transito` no los devuelve).
- 2026-11-30: **VCJ-2c** (cliente de Ventas y cobros): «Cajas» en administración y «Turnos de caja» en operación. Cajas: lista con
  Excel (importar y exportar), formulario en página (nombre, localidad, bodega solo si Inventarios está activo y se ve), ficha con
  los usuarios con acceso y la ventana «Accesos» (copia la de bodegas: elegir usuario, marcar cajas, resumen de cambios, aviso si
  se asigna a sí mismo; la caja de venta directa no se lista porque la ven todos). La caja directa lleva su insignia y no ofrece
  editar ni eliminar (lo que dice `clase`). Turnos: lista con «Abiertos» por omisión y filtro por caja, y la ventana «Abrir turno»:
  caja (ya elegida si hay una sola; no se ofrecen las inactivas ni las que ya tienen turno), fondo con teclado decimal, revisión
  del monto con el mensaje de cómo corregirlo y una frase de lo que va a pasar. Pruebas: 16 de lógica pura. **Pendiente:** abrir a
  nombre de otra persona (necesita VCJ-3b para crear la aceptación; hoy responde quien abre), cerrar y arqueo (VCJ-5) y ficha del turno.
- **2026-11-30 — CXC-1 (Ventas y cobros, servidor): documentos por cobrar y condiciones de crédito.** Sin migraciones (las tablas
  son de VYC-E2). Orden `cuentas-por-cobrar.recibir_documento` (`RecibirDocumento`): idempotente por `documentoId`, cargo con
  vencimiento = emisión + días de crédito del cliente **en la empresa** (o los meses por omisión; contado vence el mismo día) y
  abono sin vencimiento, ligado a su factura (la del libro o el saldo inicial que cita); aviso, sin bloquear, si el cliente pasa su
  límite; solo quetzales por ahora. **Cartera apagada (§24.8-A, VU-P5):** una factura nueva se rechaza (`cartera_apagada`: el
  libro ya no la manda), pero la nota sobre una factura que ya estaba se acepta como excepción con la alerta «Hay saldo a
  favor…». Condiciones de crédito por empresa (VU-P9): `GET`/`PUT /cuentas-por-cobrar/clientes/:clienteId/condiciones-de-credito`
  con `condiciones-de-credito.editar` y auditoría `corregir` (antes y después). Documentos: lista y ficha con saldo calculado
  (`documentos.ver`), `PUT …/documentos/:id/vencimiento` (auditoría `corregir`, aviso si ya está saldado) y
  `PUT …/documentos/contrasena-del-cliente` (varias facturas del mismo cliente a la vez; corregir una existente se audita).
  Avisos de Libro de ventas: `documento_por_anular` anula el cargo y lo audita (rechaza con cobros, notas aplicadas, castigos o
  ajustes vigentes; un abono suelta sus aplicaciones) y `documento_por_eliminar` **siempre rechaza** un documento que ya está
  aquí (`documento_en_cartera`): las tablas no admiten `delete` y la llave hacia el libro lo impediría, así que solo se anula.
  **Pendientes:** las notas recibidas no se aplican solas a su factura (CXC-2); el saldo del aviso del límite es provisional
  (cargos menos abonos y cobros aplicados, sin castigos ni ajustes) hasta los saldos derivados de CXC-2; `admite_documentos_nuevos`
  sigue sin quien lo responda (VYC-F); falta la prueba de RLS entre dos empresas de una cuenta (S8) para los documentos y las condiciones.
- **2026-11-30 — CXC-2 (Ventas y cobros, servidor): abonos, aplicaciones y saldos derivados.** Sin migraciones. Una nota de
  crédito o de abono recibida se **aplica sola** a su factura (`AplicarAbonoRecibido`, dentro de `recibir_documento`) hasta lo que
  falta cobrar; lo que sobra queda libre con un aviso, y la primera aplicación marca el cargo como procesado en Libro de ventas
  (`marcar_procesado`). A mano: `POST /cuentas-por-cobrar/abonos/:id/aplicar` (todo o nada, bloqueando el abono y luego los cargos
  por id; fecha no futura ni anterior a las emisiones) y `POST /cuentas-por-cobrar/aplicaciones-de-abonos/:id/quitar` (motivo,
  auditoría `quitar`, la aplicación queda no vigente), ambos con `cobros.aplicar`. Lecturas con `documentos.ver`:
  `GET …/documentos/:id/aplicaciones` y `GET …/clientes/:clienteId/saldos?corte=` (deuda, saldo a favor y neto con el detalle).
  **Saldo derivado** en `saldos.sql.ts`: cargo = base − cobros − notas − retenciones − ajustes − castigos + recuperaciones; abono =
  total − aplicado − devuelto; con corte cada movimiento cuenta desde su fecha y hasta el día en que se anuló o desactivó (los
  documentos anulados o sustituidos, igual). La lista y la ficha de documentos y el aviso del límite usan ya esta misma fórmula.
  **Pendientes:** las aplicaciones y las retenciones aplicadas no guardan la fecha de baja: con corte se toma el día de su
  `actualizado_en` (si algún día se actualizan por otra razón, un corte pasado se desviaría; lo limpio sería una columna
  `desactivada_en`, que pide una migración); las aplicaciones de abonos no distinguen automáticas de manuales, así que cualquiera
  se puede quitar con motivo; el aviso «Hay saldo a favor…» de la cartera apagada se mantiene aunque ahora la nota se aplique
  sola a su factura; falta la ruta de «cargos propuestos para aplicar» (el cliente usa `documentos?conSaldo=true&clase=cargo`);
  la ruta de quitar es `/aplicaciones-de-abonos/:id/quitar` (no `/aplicaciones/:id/quitar`) para no chocar con las de cobros de CXC-3.
- Cartera, corte por fecha de baja del cobro: el saldo a una fecha de corte da de baja la aplicación de un cobro por
  `coalesce(fecha_de_rechazo, fecha_de_anulacion, día de actualizado_en)` y la retención aplicada por
  `coalesce(fecha_de_anulacion, día de actualizado_en)` (en el rechazo la retención se queda, V-7), no por el día en que
  se registró la acción; pruebas de corte en `saldos-al-corte.prueba.ts`.
- **2026-11-30 — CXC-2, ronda 2 (Ventas y cobros, servidor).** Sin migraciones. `AplicarAbono` avisa con
  `CargoYaAplicadoPorEsteAbono` (campo `aplicaciones.N.cargoId`) si el abono ya tiene una aplicación vigente al mismo
  cargo, en vez de dejar que la base responda 23505; para quitar y reaplicar con el total, se quita la anterior. En
  `saldos.sql.ts` la baja de una aplicación de cobro o retención usa `least(fecha del cobro, día de actualizado_en)`: una
  aplicación quitada antes de que el cobro se anule o se rechace da de baja el día en que se quitó (ya no cuenta dos
  veces al reaplicar). Pruebas en `aplicaciones.prueba.ts` y `saldos-al-corte-quitada.prueba.ts`.
- **2026-11-30 — CXC-2, ronda 3 (Ventas y cobros, servidor).** Sin migraciones. `QuitarAplicacionDeAbono` rechaza con
  `AplicacionAutomaticaNoSeQuita` la aplicación de una nota a la factura que corrige (`documentoAfectadoId` = cargo), como
  `AplicacionNoSeQuita` de cuentas por pagar. `exigirCargoDisponible` rechaza con `ClasesDistintasSinCruce` aplicar un
  abono fiscal a un cargo `venta_de_control` o al revés (solo un documento de cruce los une, §24.8-I).
- **2026-11-30 — CXC-3 (Ventas y cobros, servidor).** Sin migraciones en `cuentas-por-cobrar`: usa las tablas de VYC-E2.
  `POST /cuentas-por-cobrar/cobros` registra, todo o nada, un cobro con cuatro formas: `deposito` (ordena a Bancos la nota
  de crédito «Cobros a clientes» con `bancos.registrar_nota_de_origen`; `cobro_a_cliente` se suma a
  `ClaveDeConceptoDeSistema`), `nota_ligada` (nota de crédito ya marcada, por su monto completo y un solo cobro),
  `solo_retenciones` (baja el saldo sin dinero) y `directo` (§24.8-E: medios por caja y Bancos, referencia, cheque con banco,
  segunda persona sobre `cobros.tope_directo` —con 0, todos— consumiendo `autorizaciones_de_caja` con el hash de
  `hashDelCobroDirecto`, auditoría `crear` y reporte «Cobrado sin caja ni banco»). Retenciones: las ya registradas en Libro
  de ventas (por id) y las que se informan al cobrar (`retencionesNuevas`); cada una baja su cargo y queda descontada.
  Anticipos (VU-P6 b, §24.10-F): sin cargos el cobro es anticipo y dice si es bien o servicio; servicio lleva fecha pactada;
  recibo de anticipo por autorización, serie y número (único); `factura_obligatoria` rechaza el de un bien; aviso de dos ramas
  y la de eventos solo con régimen general. Recibo de cobro `RC-000123` desde la numeración activa (`for share` y reelección,
  §25.4) y `GET …/cobros/:id/recibo`. Evento `cuentas-por-cobrar.cobro_registrado`. `AccionAuditada` suma `crear`.
  Pendiente: anular y rechazar cobros, diferencia menor, aplicar saldo a favor (CXC-4), partir el cobro entre
  `cobro_a_cliente` y `cobro_a_cliente_de_activo`, marcar una nota de crédito en Bancos, emitir autorizaciones (VCJ-3b),
  depositar «Valores por depositar» y el conteo mensual del efectivo, y la pantalla (CXC-3c).
  Corrección de revisión: Ventas y cobros escucha `bancos.movimiento_por_cambiar` y rechaza (`movimiento_de_un_cobro`)
  corregir, eliminar, reclasificar, desmarcar y anular la nota de un cobro vigente o rechazado (con solo cobros anulados,
  únicamente eliminar); al existir «anular cobros» (CXC-4) la anulación desde Bancos pedirá anular el cobro. Nuevo
  `GET /cuentas-por-cobrar/reportes/anticipos-de-servicio-vencidos` (permiso `reportes-de-cartera.ver`, §24.10-F3):
  anticipos de servicio vigentes con fecha pactada pasada y saldo a favor.
- **2026-11-30** (CXC-3c, frontend de Ventas y cobros): pantallas «Cobrar» (`/cuentas-por-cobrar/cobros/nuevo`),
  «Cobros» (lista con filtros, ficha) y recibo de cobro imprimible (original para el cliente y copia para la empresa;
  retenciones en línea aparte, «Ampara el pago de…» y la leyenda del servidor). «Cobrar» ofrece depósito (solo con
  Bancos activo), cobro directo (solo con `cobros.directo`) y solo retenciones; reparte desde la factura más vieja,
  informa retenciones, pide la naturaleza del anticipo cuando el dinero no cubre facturas y confirma con un resumen.
  Quedan para el servidor: ligar una nota ya marcada en Bancos (falta la lista de notas por ligar), anular un cobro
  (falta la ruta) y un catálogo de lo que admite cada empresa para el cobro directo.
  - Pendiente (hallazgo de revisión): el «Cobro directo» no se ofrece en «Cobrar» porque el servidor aún no emite la autorización de una segunda persona (`autorizaciones_de_caja`, VCJ-3b) y `tope_directo` vale 0 por omisión (todo directo se rechazaría). Al existir la emisión, el entorno manda `hayAutorizacionDeCaja` y la pantalla suma su paso y el `autorizacionId`.
- **2026-11-30 — CXC-1c (Ventas y cobros, cliente): Por cobrar, estado de cuenta y sección del cliente.** Pantallas sobre lo que
  CXC-1 ya expone, sin tocar el servidor. «Por cobrar» (`/cuentas-por-cobrar/documentos`): tarjetas de documentos con filtros
  (cargos o notas a favor, estado, solo con saldo —por omisión—, solo vencidos, sin contraseña), paginación y **contraseña del
  cliente en lote** (casillas solo en cargos vigentes y de un mismo cliente, barra fija, ventana con resumen de lo que va a pasar
  y aviso si reemplaza una anterior). Ficha del documento con datos, montos, contraseña y «Cambiar vencimiento» (muestra los
  avisos del servidor). **Estado de cuenta** del cliente (`/cuentas-por-cobrar/clientes/:clienteId/estado-de-cuenta`): sus
  documentos y tres totales (por cobrar, vencido, notas a favor sin aplicar) que suman lo que el servidor ya calculó; solo se
  muestran con los filtros habituales y si caben todos los documentos (hasta 200), para no dar una suma parcial. Sección «Crédito
  y cobro» en la ficha y el formulario de Clientes: días y límite de crédito con «Cambiar condiciones» (se guardan aparte, con su
  propio botón, porque son de la empresa activa) y enlace al estado de cuenta. **Pendientes:** un resumen por cliente (saldo,
  vencido, a favor, próximo vencimiento) y un selector de cliente para filtrar «Por cobrar» necesitan un endpoint de CXC (hoy
  la lista de Clientes no trae el id del cliente); el servidor no escucha `terceros.cliente_guardado`, así que las condiciones
  no viajan en `secciones` del formulario; los documentos no traen qué acciones permite el servidor (el cliente muestra
  «Cambiar vencimiento» a cargos vigentes y el servidor rechaza el resto); movimientos con saldo corrido, cobros y recibos
  llegan con CXC-2/CXC-3.

- **2026-12-02 — CT-0a3 (Bancos, Caja chica, Cuentas por liquidar y Activos fijos, servidor): publican dentro de la transacción.** Los
  casos de uso de esos cuatro módulos mueven `publicadorEventos.publicar(...)` **dentro** del callback de `unidadDeTrabajo.ejecutar`
  y sus composiciones reciben `publicadorDeEventos` (queda en `core.registro_de_eventos`; si se deshace, no queda). Se quita
  `PublicadorEventosTrasConfirmar` (clase y prueba; Caja chica lo usaba en comprobantes, arqueos y reposiciones, ahora sus avisos
  publican dentro de la transacción del que avisa). `AnularCheque.anularSinPublicar` sigue para la anulación en lote de caducos y
  de partidas de apertura, que publican al final **dentro** de su transacción. `PublicadorEventosEnBus` no se quita de las
  compartidas: es el bus que usa `PublicadorDeEventos`, y el campo `publicadorEventos` sigue para Terceros, Empresas, Inventarios
  y Libro de ventas (ver el diseño de Contabilidad, CT-0a3). Sin migraciones.
- **2026-12-09 — CT-0a3 (Inventarios y Libro de ventas, servidor): publican dentro de la transacción.** Todos los casos de uso de
  Inventarios (deterioros, cierres, entradas, salidas, salidas especiales, recepciones, devoluciones, rebajas, costos adicionales,
  traslados, ajustes, anulaciones, saldos iniciales, método de costeo, órdenes con origen y ajuste de costo de origen) y los de Libro
  de ventas (registrar, eliminar, anular y reflejar la anulación de la SAT) mueven `publicadorEventos.publicar(...)` dentro del
  callback de `unidadDeTrabajo.ejecutar`, y sus composiciones reciben `publicadorDeEventos`. Quedan fuera Terceros y Empresas (sus
  eventos nacen sin empresa activa o a nivel de cuenta, y `core.registro_de_eventos` exige empresa): siguen con el bus de después de
  confirmar hasta que algo los contabilice. Lo mismo hace la bandeja de cheques anulados de Cuentas por pagar (reconocer, descartar y deshacer; su composición recibe
  `publicadorDeEventos`). Pruebas nuevas: `inventarios-eventos-en-la-transaccion.api.prueba.ts` y
  `ventas-y-cheques-anulados-eventos-en-la-transaccion.api.prueba.ts` (si la publicación falla no se guarda nada; al confirmar el
  evento queda en el registro). Sin migraciones.
- **2026-12-02 — CT-0d (Cuentas por pagar, servidor y cliente): destino del faltante de los retiros.** Migración
  `0016_ct0d_destino_del_faltante`: columna `destino_del_faltante` con check `(faltante > 0) = (destino is not null)` y valores
  `cuenta_por_cobrar_al_custodio` / `perdida` (los liquidados con faltante toman `perdida` y se auditan como `ajustar`). Liquidar exige el
  destino con faltante (`destino_del_faltante_obligatorio`); `retiro_liquidado` y `retiro_reabierto` lo llevan en el evento y el DTO lo
  muestra. Cliente: selector con la nota de CT-P8 en la ventana de liquidar y «Destino del faltante» en la ficha. Se anotó que
  `retencionDescontadaCentavos` es informativa. Revisión de Opus: `ReglaDeRetiroLiquidado` de Contabilidad ya lee el destino y arma la línea del faltante (con prueba); un evento anterior sin destino sigue `con_error`. Decisiones en
  `docs/modulos/diseno-contabilidad.md` («CT-0d programado»).
- **2026-12-02 — CT-12 (Contabilidad, servidor y cliente): aviso al desactivar el módulo en Plataforma.** `DefinicionModulo.avisoAlDesactivar` (opcional) llega en el estado de cada módulo (`avisoAlDesactivar`) y la ventana de módulos de la cuenta lo muestra en una confirmación antes de apagarlo; Contabilidad declara el texto de R-1 (art. 94 num. 4 del Código Tributario, reactivar contabiliza lo pendiente). Sin migraciones. Pruebas del catálogo y del composable.

- **2026-12-02 — CT-0c (Bancos, servidor): los 7 eventos de movimientos para Contabilidad.** `bancos.movimiento_registrado`,
  `transferencia_registrada`, `movimiento_anulado`, `transferencia_anulada`, `movimiento_eliminado`, `movimiento_corregido` y
  `movimiento_reclasificado` (contrato en `core/contratos/bancos-movimientos.contratos.ts`) se publican dentro de la transacción
  de cada caso de uso con `EventosDeMovimientos`, solo para movimientos **sin origen** y fuera de la carga inicial y del saldo
  inicial (esa carga sigue con `partida_de_apertura_anulada`). Cada concepto viaja con su `claveDeSistema` y `actividadDeFlujo`; el
  dinero, en centavos. Eliminar una transferencia publica un `movimiento_eliminado` por nota (con `transferenciaId`) porque §4.3 no
  define un evento propio: pendiente de llevarlo al contador. Los cheques no publican `movimiento_corregido` (no cambian monto ni
  fecha). Pruebas por tipo en `eventos-de-movimientos.prueba.ts`, `eventos-de-transferencias.prueba.ts` y
  `eventos-de-cheques.prueba.ts`. Sin migraciones ni tablas nuevas.
  Corrección de la revisión de Opus: `MarcarNota` y `DesmarcarNota` también publican `movimiento_reclasificado` (conceptos antes y
  después, `fecha` = hoy), porque la marca cambia la cuenta contable de la nota.

- **2026-12-02 — CT-11 (Contabilidad, servidor): reglas de Caja chica, Cuentas por liquidar, Activos fijos y Multimoneda, y sus respuestas.**
  Sin migración. Reglas nuevas en `contabilidad/dominio/hechos/reglas/` (V-2: el gasto de caja chica y de anticipos se reconoce al asignar el
  comprobante o el gasto, contra `documentos_por_asignar`; la reposición solo devuelve el efectivo): fondos, comprobantes, reposiciones y arqueos
  de Caja chica; anticipos, gastos y liquidación de Cuentas por liquidar; costos, puesta en uso, mejoras, bajas, ventas y depreciación de Activos
  fijos (el cierre de depreciación usa un uuid calculado de la empresa y el mes como origen); y el cierre cambiario de Multimoneda. Eventos que
  faltaban: Activos fijos publica `activo_puesto_en_uso` y `activo_devuelto_a_construccion` y trae `enConstruccion` en `activo_capitalizado` y
  `costo_anulado`; `anticipo_liquidado` trae las cuentas bancarias de la devolución y el reembolso; el contrato del cierre cambiario de Multimoneda
  (MM-E) quedó declarado pero nadie lo publica. Respuestas: Caja chica y Cuentas por liquidar dan sus saldos (`caja_chica` por fondo,
  `anticipos_por_liquidar`, y siempre `documentos_por_asignar`, con los de más de 30 días en `pendientes`); Caja chica sin alcance total sobre los
  fondos no informa las líneas por fondo; Activos fijos da las clases como llave de sus tres roles, los saldos iniciales para la apertura, el aviso
  de la depreciación del mes sin cerrar y las bases contable y fiscal (CT-P18). Decisiones conservadoras y lo pendiente (renta del trabajo sin regla,
  cuadratura de la puente de activos, costos manuales contra la puente, `documento_anulado_resuelto` sin partida, sin tercero en anticipos), en el
  diseño de Contabilidad, «CT-11 programado».
- **2026-12-02 — CT-11, correcciones tras la revisión de Opus.** `EliminarActivo` rechaza (`activo_con_movimientos`) todo activo con algún costo
  vigente, también manual: sus partidas ya están contabilizadas y se anulan primero con `costo_anulado` (un activo puesto en uso siempre tiene costos).
  Activos fijos responde ahora la cuadratura: por clase el costo en uso y la depreciación acumulada contable, y las construcciones en curso, siempre una
  línea por clase aunque esté en cero. La puente de compras de activos sigue diferida (anotado en «lo pendiente» del diseño).
- **2026-12-02 — CT-11, segunda corrección tras la revisión de Opus.** Los eventos `activo_capitalizado` y `costo_anulado` traen `tipoDeRegistro`: un bien de
  control no lleva partida (no va al balance; la puente conserva el costo hasta que el contador decida su gasto). La cuadratura de Activos fijos cuenta los
  costos de compra y manuales por el día en que se capitalizaron y anularon (`fechasDeCostos: 'del_asiento'`), no por la fecha del documento; los reportes no
  cambian. Prueba de API nueva con la revisión del mes anterior (`contabilidad-hechos-activos-fijos-cuadratura`). Pendientes en `diseno-contabilidad.md` (11 y 12).
- **2026-12-02 — CT-5 (Contabilidad, Bancos y Libro de compras, servidor): reglas de Bancos y pregunta `estado_de_la_fecha`.**
  Contabilidad contabiliza los 7 eventos de Bancos (§7, con E-3): nota o cheque sin origen (banco contra el concepto de cada
  parte; intereses con el ISR retenido como gasto en `isr_sobre_intereses` y el ingreso por el bruto; lo marcado para Cuentas por
  pagar a `pagos_por_aplicar`), transferencia (una partida con origen `bancos.transferencias`), anular, eliminar, corregir
  (anula o reversa la partida y arma la nueva: plan nuevo `correccion`) y reclasificar (partida de hoy entre las cuentas de los
  conceptos; si caen en la misma cuenta no hay partida). La pregunta `contabilidad.estado_de_la_fecha` ya la responde
  Contabilidad (sin crear el mes). Bancos la usa para que el cheque de un mes cerrado se anule siempre con inverso y para no
  eliminar ni blanquear lo de un mes cerrado (`movimiento_en_periodo_contable_cerrado`); el Libro de compras, para no eliminar un
  documento cuyo mes de efecto cerró (`documento_contabilizado_en_periodo_cerrado`). El evento `movimiento_reclasificado` ganó
  `tipo`, `marcadoAntes`, `marcadoDespues` y `revertido` (un movimiento ya revertido no se reclasifica en Contabilidad:
  su partida y su reversa se compensan, `sin_partida`). Sin migraciones. Revisión de Opus corregida: reclasificar solo contabiliza si
  el origen tiene partidas vigentes (`soloConPartidaVigente`: un cheque anulado sin inverso o un movimiento anterior al inicio
  quedan `sin_partida`), y la regla `comision_con_factura` (CT-P15) ya existe: el concepto del evento trae `admiteFactura` y la
  variable de empresa `contabilidad.bancos.comisiones_con_factura` (por omisión `por_libro_de_compras`) decide. Pendiente: llevar
  al contador la eliminación de transferencias. Detalle en `docs/modulos/diseno-contabilidad.md` (CT-5 hecho).

- **2026-12-02 — IC-12 (Bancos y core, servidor, datos): las bases de cheque en capas.** Migraciones `core/0039_transaccion_de_superacceso`
  (`core.transaccion_de_superacceso()`, `security definer`, sin `execute` para `public`) y `bancos/0043_plantillas_de_cheque_en_capas`:
  tablas `plantillas_de_cheque`, `versiones_de_plantillas_de_cheque` y `retiros_de_versiones_de_cheque` (P-13.12 = sí), todas de solo
  agregar por superacceso (`politicasDeSoloAgregarPorSuperacceso()` en `core/base-datos/columnas.ts`; sin `update` ni `delete`), con
  disparadores que imponen `creada_por`/`creada_en` (y `creado_*` en los retiros); semilla de la versión 1 de las cuatro bases con
  JSON y huella literales. `formatos_de_cheque` gana `version_de_base` (llave compuesta), `huella_probada`, `probado_por` y los checks;
  `chequeras` gana `version_de_plantilla`, `ajuste_de_formato`, `huella_probada`, `probado_por` y `probado_en`;
  `impresiones_de_cheques` gana `huella` y `formato_probado`. Desaparecen `PLANTILLAS_EN_SQL` y los dos checks de lista cerrada;
  `plantillas.ts` pasó a `semilla-de-plantillas.ts` y `ClaveDePlantilla` es un texto (`clave-de-plantilla.ts`). Funciones
  `bancos.uso_de_plantillas_de_cheque()` y `bancos.ajustes_que_dependen_del_formato(uuid)`. `huella-del-formato.ts` (JCS, `v1:`)
  se adelantó mínima porque la semilla la necesita; IC-13 la completa con las pruebas de la RFC. 23 pruebas de API nuevas y 5 del
  dominio. **Puentes hasta IC-15** (el dominio aún no sabe de versiones ni huellas): los mapeadores fijan `version_de_base` y
  `version_de_plantilla` en 1, y «probado» guarda una huella provisional (`v1:` y ceros) con `probado_por` del contexto.


- **2026-12-02 — IC-16 (Bancos, cliente: lógica pura del editor de formatos de cheque).** Según `diseno-impresion-de-cheques.md`
  §13.7 y §13.11. Archivos nuevos en `cliente/src/modulos/bancos/composables/formatos-de-cheque/` con sus pruebas (las pruebas de la carpeta suman 118): `movimiento-de-campos` (píxeles a mm, redondeo a 0,5, flechas,
  arrastre, ancho mínimo 1 mm, medida escrita a un decimal, anuncio para `aria-live`), `limites-del-papel` (alto
  `tamanoPt × 0,3528 × 1,2`, topes con el desplazamiento, campos fuera del papel, campos encimados), `historial-de-edicion`
  (deshacer y rehacer de 50 pasos, juntar pulsaciones de menos de 1 s), `capas-del-formato` (resolver tres capas, huérfanos,
  capa de cada hoja, quitar una hoja, ajuste mínimo de cuenta y de chequera, fantasma) y `teclas-del-editor`. Sin pantallas
  todavía (IC-17). Interpretaciones conservadoras anotadas en el diseño: `Alt`+`Mayús`+←/→ cambia el ancho 5 mm;
  `tamanoPt` de la chequera se aplica si el campo existe aunque la base no lo traiga.
- **2026-12-02 — IC-16, correcciones de la revisión de Opus.** El arrastre redondea el recorrido a 0,5 mm y lo suma al origen (un clic ya no mueve una medida escrita a 0,1 mm); `ponerPosicion` redondea a un decimal (sin restos de coma flotante); el tope izquierdo y el de arriba son `max(0, −desplazamiento)` porque el servidor rechaza posiciones negativas, y `camposFueraDelPapel` marca también la posición negativa. Con prueba cada una.
- **2026-12-02 — IC-13 (Bancos, servidor, dominio): formatos de cheque en tres capas.** Resolución versión → cuenta → chequera con cada capa
  validada antes de mezclar (`esquemaDeAjustesDeCuenta`, `esquemaDeAjusteDeChequera`), `fundir` sin prototipos, ajustes huérfanos, límites
  del papel solo al guardar (`CampoFueraDelPapel`), medidas de ajustes con un decimal y huella JCS con los ejemplos de la RFC 8785.
  Sin migración. Detalle y pendientes en `docs/modulos/diseno-impresion-de-cheques.md` §13.15.
  Corrección de la revisión: `segundaLinea` del monto en letras también se revisa contra el papel; pruebas de caso de uso y de API
  de «solo al guardar» y de «el formato viejo se sigue leyendo».
  Segunda corrección: el decimal de las medidas se exige solo al guardar (`exigirUnDecimal`); un formato guardado con 30.25 se lee sin quedar dañado.

- **2026-12-02 — IC-14 (Bancos, servidor, soporte): las bases de cheque de la instalación.** Casos de uso y rutas de soporte bajo
  `/bancos/plantillas-de-cheque` (listar con uso, crear o copiar, historia y versión, publicar con `basadaEn`, inactivar, reactivar,
  «de fábrica» y hoja de prueba de una versión) con `proteger({ soloSuperacceso: true })` sin empresa, `bodyLimit` de 32 KB y una
  transacción que solo fija `app.usuario_id` (`operadorDeSoporteDe`). `GET …/formatos-de-cheque/plantillas` ya sale de la base: la última
  versión activa de cada clave, sin autor ni uso. Sin migración. Detalle y pendientes en `docs/modulos/diseno-impresion-de-cheques.md` §13.16.
- **2026-12-08 — IC-15 (Bancos, servidor): adoptar versiones, ajuste fino y prueba por huella.** Adoptar la última versión activa (revisando chequeras de todas las empresas de la cuenta, auditado), ajuste fino por chequera, `probado` con huella, `GET …/chequeras/:id/formato` y su prueba, impresiones con huella. Sin migración. Detalle y pendientes en `docs/modulos/diseno-impresion-de-cheques.md` §13.20. Corrección: el cliente manda la huella al marcar «probado».
- **2026-12-02 — IC-18 (Bancos, cliente, soporte): Soporte → Plantillas de cheque.** Lista de bases con su versión vigente y uso, historia por
  base con uso por versión, publicar versión nueva (con la advertencia de que el motivo lo leen todas las cuentas), inactivar, reactivar, volver a la
  de fábrica con motivo y resumen de a quién afecta, base nueva copiando otra y hoja de prueba por versión. Rutas bajo `/plataforma/plantillas-de-cheque`
  (`soloSuperacceso`, sin empresa). Las medidas se editan con `CamposDeMedidasDelFormato`, extraído del formato de la cuenta. Detalle en
  `docs/modulos/diseno-impresion-de-cheques.md` §13.17.
- **2026-12-02 — IC-18 (corrección de la revisión de Opus): uso de la base.** La lista y la confirmación de estado de Soporte → Plantillas de cheque mostraban el uso de la última versión (casi siempre «Nadie la usa» tras publicar). Ahora suman el de todas las versiones (`usoDeLaBase` en servidor y cliente, con pruebas); la historia sigue por versión.

- **2026-12-02 — IC-17, corrección de la revisión:** el `v-model` del editor en `CamposDeFormatoDeCheque` era un `computed` de solo lectura (nada llegaba a `edicion.formato`); ahora es escribible (`formatoEditable`) y tiene prueba.
- **2026-12-02 — IC-17 (Bancos, cliente): el editor visual de formatos de cheque.** `EditorDeFormatoDeCheque` en Administración → Formatos
  de cheque (capa de la cuenta; ya acepta `capa`, `deAbajo` y `soloLectura` para IC-18 e IC-19): papel a escala con reglas y cuadrícula,
  arrastre y tirador de ancho con ratón o lápiz, flechas (0,5 mm; `Mayús` 5 mm; `Alt`+←/→ ancho), medidas escritas con «Usar el de la base»,
  deshacer y rehacer (un arrastre es un paso), fantasma de la capa de abajo, leyenda de capas en texto, `aria-live`, cruz de flechas en el celular
  y «Ver y adoptar» la versión nueva de la plantilla (compara y avisa que queda sin probar). Cerrar con cambios pide confirmar. Un formato en una
  versión vieja se abre solo para ver hasta adoptar (el cliente no tiene esa versión). Sin migración. Detalle y pendientes en
  `docs/modulos/diseno-impresion-de-cheques.md` §13.18.
- **2026-12-02 — IC-19 (Bancos, cliente): ajuste fino, prueba y avisos de la chequera.** La ventana «Formato de impresión» de la chequera suma «Ajuste fino» (mover toda la hoja con flechas de 0,5 o 5 mm y mover un dato; guarda solo posiciones que difieren de la capa de abajo) y el estado de la prueba con el camino a imprimirla; la hoja de prueba acepta `?chequera=` y confirma «La prueba quedó alineada» sobre la chequera con la huella impresa. La vista previa de impresión ordena los avisos (sin probar primero, luego los de la base de soporte). Corrección de la revisión: la primera impresión con formato sin probar pide «Imprimir de todos modos» (P-13.8) y el 409 de la prueba la recarga. Sin editor visual (IC-17 sigue pendiente). Detalle y pendientes en `docs/modulos/diseno-impresion-de-cheques.md` §13.19.
- **2026-12-02 — GAN-1a (Ganadería, core): políticas para tablas hijas y traslados.** `politicaPorPadreConAlcance` (la fila
  solo se ve y se escribe si su padre es visible; `opcional` deja pasar el nulo; una política por columna) y
  `politicasDeDosLocalidades` (`select` con origen o destino, escritura con las dos) en `core/base-datos/alcance.ts`, con
  pruebas de aislamiento sobre tablas de prueba (lectura directa, `insert` con padre o localidad ajenos sin dejar filas,
  actualizar y borrar). El padre se pasa con esquema. Sin migraciones. Sigue GAN-1. Correcciones de la revisión: la columna de la hija va calificada con su tabla (un padre con columna homónima no la tapa) y la política usa `exists` correlacionado sobre la llave primaria en vez de `in (select …)` (0.7 ms contra 30 ms con 50,000 padres); el ayudante recibe `{ padre, hija, columna, opcional }`.
- **2026-12-02 — GAN-1 (Ganadería, servidor): esqueleto y catálogos.** Módulo `ganaderia` (`dependeDe: ['parcelas']`,
  `usaTablasDe: ['libro-de-compras', 'inventarios']`), configuración por niveles (§11.4 y §22.4.2: umbrales como registros por
  especie, `especies.habilitadas`), `dominio/especies.ts` (nueve especies, solo bovino y búfalo habilitados; categorías de las dos;
  `parametroDeEspecie`), cuatro catálogos que salieron del generador y se completaron a mano: `establecimientos` (finca,
  CUE, MAGA, tenencia, titular de Terceros, especies; RLS por empresa y por alcance de localidades; solo exporta), `fierros`
  (sin archivos), `razas` (semilla perezosa por especie habilitada) y `productos_sanitarios` (con `articulo_id` a Inventarios).
  Migración `0000_gan1_catalogos`, `RESTRICCIONES_DE_GANADERIA` (las cuatro tablas clasificadas), contratos vacíos, `enSql`
  movido a `core/base-datos/restricciones.ts` (Inventarios lo importa de ahí), permisos por acción (con `.eliminar` en los tres
  catálogos que se inactivan) y mensajes de unicidad. Pruebas: dominio de especies, configuración, módulo, casos de uso de los
  cuatro recursos, API de cada uno (permisos, auditoría, Excel, alcance por finca, referencias ajenas) y reglas de las tablas.
  Las pantallas (GAN-1c) quedan para su paso: el cliente solo tiene el esqueleto. Detalle y decisiones en
  `docs/modulos/diseno-ganaderia.md`. Sigue GAN-1c y GAN-2.
- **2026-12-02 — CU-0b (Activos fijos para Cultivos, servidor): el activo con origen.** Migración `activos-fijos/0013_cu_0b_origen`:
  columnas `modulo_de_origen` y `origen_id` en `activos` (únicas por empresa, las dos o ninguna) y origen de costo
  `de_otro_modulo`. Cuatro órdenes del mediador (`core/contratos/activos-fijos-origen.contratos.ts`): `recibir_activo_de_origen`
  (alta con un costo y «disponible para uso», idempotente), `anular_activo_de_origen` (borra con auditoría `anular`; solo sin
  depreciación cerrada ni movimientos), `dar_de_baja` (mismo acta de Activos fijos, sin venta) y `depreciacion_del_mes`
  (cuotas contables vigentes; mes sin cerrar responde `cerrada: false` y cero). Todo se busca por módulo y origen juntos
  (falla cerrada, `no_encontrado`); Activos fijos no elimina, no anula costos, no da de baja ni vende un activo ajeno
  (`activo_de_otro_modulo`). El evento `activo_capitalizado` lleva `moduloDeOrigen`. Decisiones en `diseno-cultivos.md` §4.2.
  Pendiente: `activo_dado_de_baja` y `costo_anulado` aún no llevan `moduloDeOrigen` (Contabilidad lo pedirá en CU-CT); Activos fijos
  sigue en el publicador del bus hasta CT-0a.
- **2026-12-02 — CU-0b, corrección tras la revisión:** `EliminarSaldoInicial` ya no borra un activo de otro módulo
  (`activo_de_otro_modulo`; exige origen `saldo_inicial`); la ficha del activo expone `moduloDeOrigen` y `origenId` (van a la auditoría
  `anular`) y el evento `activo_capitalizado` lleva `origenId`. Pendiente: el acta de baja aún no lleva el origen.

- **2026-12-02 — CU-0c (Contabilidad, servidor): lo que Cultivos necesita de Contabilidad.** Diez roles de cuenta nuevos
  (`cultivos_en_proceso`, `plantaciones_en_formacion`, `jornales_por_pagar`, `costos_agricolas_por_distribuir`,
  `perdidas_agricolas`, `variacion_de_produccion_agricola`, `costos_agricolas_no_absorbidos`, `cargas_laborales_por_pagar`,
  `ingresos_por_produccion_en_formacion`, `renta_en_especie_por_pagar`) con los nombres NIIF del contador; migración
  `contabilidad/0014_cu0c_roles_de_cultivos`. Regla general: un documento de Inventarios o de Activos fijos con
  `moduloDeOrigen` queda sin partida (lo contabiliza su origen). La revisión del cierre avisa, en diciembre y en el
  período 13, de la bolsa agrícola con saldo y de la cosecha al costo con el marco NIIF. Pruebas de roles, de la regla, de los
  avisos y de la API de enlaces. Pendiente: los nombres NIIF van a la plantilla de cuentas cuando exista CT-1p.

- **2026-12-02 — CU-0d (Libro de compras y Bancos, servidor y formularios): marca `no_asignable_a_produccion`.** Columna
  booleana (falso por omisión) en `libro_de_compras.conceptos_de_gasto` y `bancos.conceptos` (migraciones `0044` y `0043`), en
  el DTO, el Zod, el Excel, las definiciones del generador y los formularios de ambos conceptos. La semilla y la migración solo
  marcan «Intereses y recargos a proveedores» y «Comisiones bancarias» (intereses y cargos son gasto, NIIF 25.2); publicidad,
  administración y otros los marca la empresa. Cultivos la leerá en CU-5 (`concepto_no_asignable`). Sin tablas nuevas, así que
  no cambia la clasificación de privilegios.
- **2026-12-08 — GAN-2 (Ganadería, servidor): animales y su historia.** Tablas `animales` (con copias de lo vigente para la
  lista del hato), `categorias_de_animales`, `ubicaciones`, `propiedades_de_animales` (GP-13 = a), `fierros_de_animales` y
  `cambios_de_identificacion` (la aplicación solo la agrega). Migraciones `0001_gan2_animales` y
  `0002_gan2_historiales_sin_traslape` (`btree_gist` con tres exclusiones de períodos, índices de trigramas en arete y nombre,
  y el recurso permanente `ganaderia.animales`). Políticas de padre en cada historial; únicos parciales del arete y del DIIO
  en el hato (el mensaje no nombra al otro animal). Dominio: `Animal`, `categoria-propuesta.ts` por tabla de reglas por
  especie (bovino y búfalo), identificación, propiedad y fierro. Casos de uso: alta (con aviso de DIIO que ya existió y de
  potrero sin pastoreo), edición (auditoría `corregir` de lo que fija la categoría), cambio de identificación,
  reclasificación, `RegistrarFierro`, cambio de propiedad y eliminación (solo sin historia, con auditoría). Eventos con
  `especie`, `cabezas` y `animalId` opcional (§22.4). Excel de inventario inicial: el origen va fijo y la raza, el fierro y
  los padres se buscan por nombre o arete. Pruebas: dominio, casos de uso, API (alta, copias, únicos, permisos, aislamiento
  por finca, Excel de ida y vuelta) y reglas de las tablas. Revisión de Opus: la categoría propuesta al
  alta usa la edad a la fecha de alta; prueba de aislamiento por tabla (`ganaderia-tablas-aislamiento`: lectura, cambio e inserción
  con el animal de otra finca en cada historial, `cambios_de_identificacion` sin update ni delete, par especie y categoría).
  Excel medido: 5,000 filas de inventario inicial en ensayo tardan unos 47 s en una sola transacción (unos 9 ms por fila); la
  base no fija `statement_timeout` (vale 0) y Fastify espera hasta 300 s, así que cabe sin insertar por lotes. Para ahorrar
  consultas, razas y fierros se leen una vez por importación y el alta de Excel no arma la ficha (`registrar`). Si el ensayo
  se acerca a esos límites, se insertará por lotes. Pendiente: el peso al alta (GAN-5), la columna de lote (GAN-4) y las pantallas (GAN-2c).
- **2026-12-08 — CU-1 (Cultivos, servidor): esqueleto y catálogos.** Módulo `cultivos` (`dependeDe: parcelas, inventarios`;
  `usaTablasDe: libro-de-compras, bancos, activos-fijos, cuentas-por-cobrar`), migración `0000_cu1_catalogos` con ocho tablas
  (cultivos con `tratamiento_de_siembra` y los tiempos sugeridos de §22.11, variedades, productos de cultivo con destino,
  `cuenta_en_produccion` y merma, rubros, tipos de labor, destinos, jornaleros y datos de insumos). Configuración de §10.4 y §22.1,
  permisos por recurso, Excel de seis recursos, semilla perezosa de catálogos y `restricciones-de-cultivos.ts`. Decisiones en
  `diseno-cultivos.md` (final): solo inactivar (eliminar espera a CU-2/CU-3), semilla al listar y no al encender el módulo,
  destinos con permisos propios. Sin pantallas (CU-1c).


- 2026-12-09 — Core, calendario: el asueto del 30 de junio se traslada según el Decreto 42-2010 reformado por el 19-2018
  (martes o miércoles, lunes anterior; jueves a domingo, lunes siguiente; lunes se queda; en 2026, lunes 29 de junio) en
  `diaGozadoDel30DeJunio` de `feriados-calculados.ts`. El 1 de mayo y el 20 de octubre no se trasladan (CC 2020). Los días
  hábiles, plazos de anulación del libro de ventas y Planilla lo reciben solos por `DiasHabiles`. Pruebas de 2024 a 2030.

- **2026-12-09, Ganadería GAN-4 (servidor).** `lotes` (especie y finca fijas; no cierra ni elimina con animales), `animales_en_lotes` (`--custom`, sin traslape por animal), `traslados` (interno o entre fincas, numerados por correlativo, un solo evento `ganaderia.animales_trasladados`; anular restituye las ubicaciones y solo el último traslado de cada animal), `jornadas` (abrir, cerrar, eliminar con la auditoría de sus eventos). `traslados` usa `politicasDeDosLocalidades` y su auditoría es permanente. Límites: 1,000 animales por solicitud y 30 series por minuto. Al anular un traslado los animales vuelven a su lote (`volverAlLote`). Pendientes: evento al anular un traslado, fuentes de eventos de jornadas (GAN-5 en adelante) y pantallas (GAN-4c).
  Corrección de revisión: el alta de animales y el Excel (columna «Lote», por código) aceptan `loteId`: `ponerEnLoteAlDarDeAlta` revisa el lote con `exigirQuePuedanEntrar` (finca, especie, abierto, inicio no posterior al alta), crea la pertenencia desde la fecha de alta y copia `animales.lote_id`, todo en la transacción del alta.

- **2026-12-09, Ganadería GAN-5 (servidor).** `pesajes` (un pesaje por animal y día; `clave_de_captura` única por empresa para que el reintento no duplique) y `pesajes_de_lote` (`cabezas_pesadas`: todas o una muestra; el promedio sale de ellas), migración `0007_gan5_pesajes`, ambas con política de padre (finca del animal y del lote). `ganancia-diaria.ts` (GDP entre dos pesajes con mínimo de 7 días, ganancia reciente que salta los pesajes cercanos y proyección a la meta de peso). Casos de uso: registrar uno o la serie de una jornada (hasta 1,000, todo o nada, 30 series por minuto), corregir (auditoría `corregir`) y eliminar (auditoría `eliminar`), historial del animal y del lote con su avance contra las metas del plan de levante. Idempotencia: la misma clave y el mismo contenido (y la misma persona) devuelve el pesaje ya creado con 200; otro contenido, 409 `clave_de_captura_reutilizada`. Eliminar una jornada ya lleva sus pesajes con su rastro (`PesajesDeJornadaDrizzle` es la primera fuente de eventos de jornada). Cierra los pendientes de GAN-2 y GAN-3: el alta acepta `pesoAlAltaKg` (crea el primer pesaje, publica `pesoKg` en el evento y se va con el animal si se elimina; con pesajes de otro día el animal ya no se elimina ni cambia su fecha de alta) y la carga animal usa el peso del último pesaje de cada animal (el típico solo para los que nunca se pesaron). Excel de inventario: columna «Peso al alta (kg)». Decisiones: los pesajes de lote comparten los permisos `ganaderia.pesajes.*` y el recurso de auditoría `ganaderia.pesajes`; un animal dado de baja no se pesa hasta que GAN-9 guarde la fecha de baja; el peso al alta sin método es `estimado`. Pendientes: pantallas (GAN-5c), `es_al_destete` lo llena GAN-6.
- **2026-12-09, Ganadería GAN-6 (servidor).** Reproducción: `servicios`, `diagnosticos`, `partos` y `lactancias` (migraciones `0009_gan6_reproduccion` y `0010_gan6_lactancias_sin_traslape`, esta a mano: `EXCLUDE` gist que impide lactancias traslapadas de una hembra y alta de `ganaderia.reproduccion` en `core.recursos_de_auditoria_permanente`). Las cuatro cuelgan de la hembra con política de padre (finca del animal); `partos` no se borra (solo se actualizan las columnas de anulación) y `animales.parto_id` enlaza cada cría con su parto (`animales_origen_valido` admite `nacimiento`). Dominio: `estado-reproductivo.ts` (vacía, servida, preñada, parida, seca; derivado, no guardado), `indicadores-reproductivos.ts` (días abiertos, intervalo entre partos, servicios por concepción, edad al primer parto, duración de la lactancia, natalidad) y `fecha-probable-de-parto.ts`, todos con la gestación de la especie. Casos de uso: servicio, diagnóstico (con fecha probable), parto (crea una cría por cada viva con origen `nacimiento`, la especie, finca, propiedad y lote de la madre y el padre del servicio ligado; abre la lactancia si la especie ordeña y la hembra es de leche o doble propósito; avisa si viene muy seguido; propone `vaca` a la novilla), anular parto (elimina las crías sin historia y la lactancia; rastro permanente `anular` y `eliminar` por cría), secado, destete (reclasifica y deja el peso «al destete»), eliminar servicios y diagnósticos (auditados; eliminar una jornada los lleva con su rastro) y la ficha de reproducción de la hembra. Permisos: `ganaderia.reproduccion.ver`, `.crear`, `.eliminar` y `.anular`. Clave de captura para servicios y diagnósticos como en pesajes. Decisiones: un aborto no abre lactancia ni cuenta como parto para la categoría; un animal nacido en el hato no se elimina directamente (se anula su parto); la anulación del parto se publica en `POST /ganaderia/partos/:id/anulacion`. Pruebas: dominio, casos de uso con dobles en memoria, API (`ganaderia-reproduccion`) y reglas de las tablas.

- **2026-12-09, Ganadería GAN-7 (servidor).** `aplicaciones` (migración `0008_gan7_aplicaciones`, política de padre por la finca del animal, `clave_de_captura` única por empresa, `documento_de_inventario_id` sin llave para GAN-10) con `retiro.ts` (días ya resueltos: los del producto o los de la etiqueta; el retiro dura hasta el último día inclusive; sin días no hay retiro). Casos de uso: registrar una o la serie de una jornada (hasta 1,000, todo o nada, mismas reglas de idempotencia que los pesajes), anular (solo las que descargaron inventario, con motivo y auditoría `anular` bajo `ganaderia.sanidad`), eliminar (las demás, auditoría `eliminar`), sanidad del animal con sus retiros y lista «En retiro» por clase. Permisos `ganaderia.sanidad.*` (sin `editar`: una aplicación no se corrige, se elimina o se anula) y `ganaderia.retiros.forzar`; `ganaderia.retiros` queda como recurso de auditoría permanente (migración). Eliminar una jornada lleva sus aplicaciones con su rastro (segunda fuente de eventos de jornada). Decisiones: la llave al animal no borra en cascada y el animal con aplicaciones cuenta como con historia; la tabla solo actualiza las columnas de su anulación (`RESTRICCIONES_DE_GANADERIA`); sin `retiros_por_especie` hasta GAN-E2. Pendientes: la regla del retiro de carne y de leche (forzar con motivo) se aplica en GAN-9 y GAN-8, la descarga de inventario y la anulación de su salida en GAN-10, y las pantallas (GAN-7c).
- **2026-12-09, Ganadería GAN-8 (servidor).** `ordenos` (único por finca, día, turno y especie; los destinos suman el total y la merma es el resto), `entregas_de_leche` (comprador con tercero o con nombre) y `controles_lecheros` (por hembra, con `retiro_forzado`), migración `0012_gan8_leche`, con RLS por la finca. Casos de uso: registrar, corregir y eliminar ordeño (auditoría `ganaderia.leche`), controles sueltos y en serie (todo o nada, con claves de captura), forzar la leche en retiro con `ganaderia.retiros.forzar` y un motivo (auditoría permanente `autorizar` bajo `ganaderia.retiros`), avisos de consumo gravado con `regimen_en_la_fecha` y balance de leche (por mes, finca y especie; entregas por comprador y quincena o mes; control contra tanque). El control por hembra va apagado (`ganaderia.leche.control_por_vaca`, niveles empresa e instalación). Permisos `ganaderia.leche.ver/crear/editar/eliminar`. Pendientes: pantallas (GAN-8c) y la revisión del cierre sobre el ordeño (GAN-9a).
- **2026-12-09, Ganadería GAN-9 (servidor).** `compras`, `lineas_de_compras`, `ventas`, `bajas` (listas para las bajas de lote) y `documentos_de_respaldo` (sin archivos), migraciones `0015` a `0017` (la última amplía el origen del animal con `compra`) y `ganaderia.compras/ventas/bajas/documentos` como recursos de auditoría permanente; funciones `security definer` `compra_vigente_del_documento` y `marcar_documento_de_venta_anulado`. Casos de uso: registrar compra (da de alta a los animales con el mismo alta, con su `compra_id`, y liga líneas del Libro de compras), ligar y quitar líneas, anular (elimina a los animales con auditoría `eliminar` cada uno); registrar venta (una baja por animal; sin documento hasta ligarlo, aviso desde el día siguiente y rojo a `ganaderia.ventas.dias_para_ligar_documento`), ligar y desligar su documento (Libro de ventas por autorización FEL, Ventas y cobros por número y fecha, vía mediador) y anular; bajas por muerte, robo, extravío, consumo interno, donación y devolución al propietario, con soporte (`soporte-de-baja.ts`), avisos fiscales (IVA por faltante y donación solo en régimen general) y retiro de carne con forzado (`ganaderia.retiros.forzar`, auditoría `autorizar`); documentos de respaldo con auditoría `quitar`. Todo revisa el cierre de Ganadería y el servidor quita precios a quien no tiene `.ver` de ventas o compras. Escuchas por el mediador: el Libro de compras no anula ni elimina un documento ligado a una compra vigente (salvo `fel_anulada_por_el_emisor`; el número solo se muestra si el operador ve esa finca) y el Libro de ventas marca la venta con «documento anulado». **Corrección tras la revisión:** el Libro de ventas avisa `documento_por_anular` y `documento_por_eliminar` siempre, también con `destino` nulo (la factura FEL registrada directo en el libro es la que se liga; los destinos ignoran el aviso sin destino), y Ventas y cobros avisa `cuentas-por-cobrar.venta_por_anular` (aviso del mediador dentro de su transacción, no el evento del bus) para que Ganadería marque su venta. Pruebas de API de retiro forzado, cierre, alcance por finca, precios, ligas con ambos módulos y escuchas con un operador sin finca. Órdenes nuevas atendidas en `libro-de-ventas` (`buscar_autorizacion`) y `cuentas-por-cobrar` (`obtener_venta`). **Corrección tras la revisión de Opus:** registrar, ligar, desligar y anular una venta, y registrar, ligar y quitar líneas y anular una compra, devuelven la ficha sin precios a quien no tiene `.ver` (la auditoría conserva la ficha completa); `Venta.ligar/desligar` rechazan una venta anulada (`cambio_sin_efecto`); la orden `cuentas-por-cobrar.obtener_venta` responde `venta_ambigua` si dos ventas coinciden con el número y la fecha. Pendientes: archivos de los documentos (GAN-AR), bajas de lote (GAN-12), prellenado del reproductor ligado (GP-7) y las pantallas (GAN-9c).
- **2026-12-09, Ganadería GAN-9a (servidor).** Cierre propio de Ganadería (GP-14 = a): `ganaderia.cierres` (historial que solo se agrega; la vigente es la última fila; migración `0014_gan9a_cierres`, con `ganaderia.periodos` como recurso de auditoría permanente), `dominio/cierre.ts` (`exigirFueraDelCierre`, `cerrar`, `reabrir`) y los casos de uso `ConsultarCierre`, `CerrarGanaderia` y `ReabrirGanaderia` (auditoría `cerrar` y `reabrir`, esta con motivo de 10 a 300 caracteres). Rutas `GET /ganaderia/cierre`, `POST …/cerrar` y `POST …/reabrir`; permisos `ganaderia.periodos.ver/cerrar/reabrir`. `RevisorDelCierre` rechaza con `periodo_cerrado_en_ganaderia` (422) lo que cambie existencias con fecha dentro del cierre: alta (también la de Excel y las crías, que pasan por el alta), reclasificación, cambio de propiedad, edición de lo que fija la categoría, eliminación de un animal, traslado entre fincas y su anulación, parto y su anulación, y ordeño con sus entregas (registrar, corregir con la fecha de antes y la nueva, y eliminar). Los traslados internos, pesajes, sanidad y servicios no se bloquean. Decisión: el cierre de Contabilidad (opción b de GP-14) no se programa. Pendientes: compras, ventas, bajas y conteos revisarán el cierre cuando se programen (GAN-9, GAN-12) y Pendientes sugerirá cerrar tras el 30-06 y el 31-12 (GAN-9c).
- **2026-12-09, Ganadería GAN-4c (cliente).** Pantallas de Lotes y planes de levante (Operación y Administración con Excel), ficha del lote (agregar, sacar, cerrar, reabrir, mover), Mover (animales sueltos o lote, con resumen y guía solo entre fincas), Traslados (con anulación) y Potreros (con carga animal y edición). `GET /ganaderia/catalogos` también da fincas y potreros a quien maneja lotes o traslada. Decisiones en `diseno-ganaderia.md` (GAN-4c). Pendiente: avance real del plan de levante con pesajes (GAN-5c).
- **2026-12-02 · MM-B1 (Multimoneda, Bancos, servidor): datos.** Migración `bancos/0046_multimoneda` con §6.3: moneda de la cuenta
  (FK a `core.monedas`), moneda, tipo, equivalente en quetzales y fecha del tipo en los movimientos, equivalente en el desglose,
  monedas, monto destino y diferencial en las transferencias, las llaves compuestas con la moneda de la cuenta (la base impide
  cambiar la moneda de una cuenta con movimientos o transferencias, con mensaje propio) y los `check`. Rellenos: GTQ, tipo 1,
  equivalente = monto. Un disparador completa el equivalente solo cuando se deriva (quetzales o misma moneda) para que lo que no
  conoce la multimoneda siga insertando hasta MM-B2; en moneda extranjera no adivina. Sin cambios de API ni de reglas. Detalle en
  `docs/modulos/diseno-multimoneda.md` («MM-B1: lo programado»).
- **2026-12-02 · MM-B2 (Multimoneda, Bancos, servidor): reglas.** `ConversionDeMoneda` decide la moneda de cada movimiento (la de su Corrección de la revisión de Opus: una transferencia entre monedas distintas no se puede solicitar para aprobación (la solicitud no guarda `montoDestino` ni `confirmarDiferencia`, así que al aprobar fallaba sin salida); `ValidadorDeSolicitud` la rechaza con `transferencia_entre_monedas_no_se_solicita` (422). Pendiente: llevar esos dos datos en la solicitud si se quieren aprobar conversiones.
  cuenta) y su equivalente en quetzales: referencia del día, tipo anterior de hasta 7 días con confirmación, o lo acordado por el
  módulo de origen. La cuenta bancaria suma `moneda` (solo con Multimoneda activo; cambia sin movimientos y queda auditada; con
  movimientos, `moneda_de_cuenta_con_movimientos`, 409). Notas, cheques, saldo inicial y partidas de apertura (al tipo del corte)
  guardan tipo y equivalente; el cheque posfechado en moneda extranjera se rechaza; corregir fecha o monto recalcula; el inverso copia
  el valor del original. Transferencias entre monedas: `montoDestino`, patas a la referencia, diferencial, confirmación si lo
  escrito se aleja más del 2 %. Las órdenes de Bancos reciben `monedaEsperada` (por omisión GTQ), tipo y quetzales acordados y
  responden la moneda; `medios_de_pago` suma `moneda`. El cuadre del saldo inicial compara el equivalente en quetzales y los totales
  de la empresa suman quetzales. Detalle y decisiones en `docs/modulos/diseno-multimoneda.md` («MM-B2: lo programado»). Pendientes:
  V-5, V-7 y V-9 siguen sin dictamen del contador (se aplicó lo conservador del diseño); falta el umbral de aprobaciones en
  quetzales y la regla de la tarjeta bimonetaria.
- **2026-12-02 · MM-B3 (Multimoneda, Bancos, servidor): reportes por moneda.** Ningún reporte de Bancos suma ya monedas distintas.
  «Saldos por cuenta»: cada cuenta lleva su `moneda` y los totales sin compensar van por moneda (`porMoneda`; los de nivel superior
  son los de quetzales); su Excel suma la columna Moneda y un total por moneda. «Flujo de efectivo» y «Movimientos por concepto»
  van en quetzales (equivalente de cada movimiento y reparto del desglose); el flujo lleva a los saldos de apertura y cierre en
  moneda extranjera al tipo del día anterior al inicio y del final, muestra «Efecto de las variaciones en el tipo de cambio» y
  cuadra. «Cheques caducos» (también la anulación en lote) suma equivalentes y trae totales por moneda; «Intereses y retenciones»
  lleva el ISR en quetzales al tipo de la nota (V-11); el resumen de «Sin clasificar» de Movimientos va en quetzales. Excel de
  cuentas bancarias con la columna Moneda; los reportes exportan moneda, tipo y equivalente. El monto en letras usa las letras del
  catálogo («MIL DÓLARES CON 25/100», «UN DÓLAR», V-10) y la moneda sin letras no se imprime (`moneda_sin_letras`, 422). Detalle y
  decisiones en `docs/modulos/diseno-multimoneda.md` («MM-B3: lo programado»). Pendientes: V-10 y V-11 sin dictamen del contador
  (se aplicó lo conservador); el cliente (MM-B4) debe adaptarse a los nuevos campos. Corrección de la revisión de Opus: importar la plantilla con «Moneda» vacía fallaba («se esperaba texto, recibido nulo»); el esquema toma celda vacía como quetzales y hay pruebas de API (vacía y USD sin Multimoneda).

- **2026-12-02 · MM-B4 (Multimoneda, Bancos, cliente): pantallas con moneda.** La cuenta bancaria lleva el campo Moneda; notas, cheques,
  saldo inicial y partidas de apertura muestran el tipo de cambio de la fecha (con aviso y confirmación del tipo anterior) y el equivalente
  en quetzales; la transferencia entre monedas pide «Sale» y «Entra», muestra el tipo real y su diferencia con la referencia y, si el
  servidor lo advierte, pide confirmar los montos. Saldos por cuenta, Flujo de efectivo (con el efecto del tipo de cambio), Movimientos,
  por concepto, cheques caducos, intereses, estado de cuenta y conciliación muestran cada monto en su moneda y nunca suman monedas
  distintas. Nada de reglas en el cliente (la moneda de una cuenta con movimientos la rechaza el servidor). Detalle y decisiones en
  `docs/modulos/diseno-multimoneda.md` («MM-B4: lo programado»). Pendientes: moneda en el listado de cheques y en correlativos de cheques
  del servidor, solicitudes y sugerencias aún en quetzales, y QA en el navegador. Corrección de la revisión de Opus (2026-12-08): las
  opciones de cuenta de la transferencia no llevaban la moneda (no salían «Sale/Entra»); se corrigió, se limpia «Entra» al dejar de cruzar
  monedas y el flujo muestra el efecto del tipo de cambio como línea del reporte. Pendiente: bloquear Moneda si la cuenta tiene movimientos
  (requiere que el DTO lo informe). Segunda corrección (2026-12-08): las solicitudes de aprobación (tarjeta, ficha, resumen de aprobar)
  y los correlativos de cheques muestran el monto en la moneda de la cuenta; queda pendiente la moneda del «Acumulado del beneficiario».

- **2026-12-02 · MM-B5 (Multimoneda, Bancos, servidor): respuestas a Multimoneda.** Bancos responde por el mediador
  `multimoneda.partidas_en_moneda_extranjera` (cada cuenta en moneda extranjera como fondo, con saldos y equivalentes en quetzales del
  mes, y cada transferencia entre monedas con diferencial como realizado puntual) y `multimoneda.operaciones_con_tipo_por_revisar`
  (movimientos con tipo de referencia). Solo informa hechos; el diferencial es de Multimoneda. Sin permisos, rutas ni migraciones.
  Detalle en `docs/modulos/diseno-multimoneda.md` («MM-B5: lo programado»). Pendiente: V-7 (saldos iniciales en dólares) sigue sin
  dictamen del contador.
  Corrección de la revisión de Opus: una transferencia anulada ya no desaparece de todos los meses; si sus inversos caen en otro mes,
  informa el realizado en el mes de la transferencia y el contrario en el de los inversos (mismo mes: no se informa). Pendiente del
  contador: confirmar ese tratamiento por mes.
  Segunda corrección: las partidas de apertura entran al fondo con la fecha del corte (no la de su cheque o depósito) y no salen en
  «operaciones por revisar» (V-7: usaron el tipo del corte a propósito). Con prueba de API.

- 2026-12-02 · TC-5 (servidor, Cuentas por pagar): forma de pago `tarjeta` (diseño de Bancos y tarjeta §4.6). Migración
  `0017_pago_con_tarjeta`: `pagos_forma_valida` suma `'tarjeta'`, `pagos_movimiento_creado_unico` la suma a su filtro y
  el permiso `cuentas-por-pagar.pagos.pagar-con-tarjeta` lo reciben, por rol y por usuario, quienes tenían `pagos.emitir`.
  `POST /api/cuentas-por-pagar/pagos` con `forma: 'tarjeta'` y `cuentaBancariaId` crea por `registrar_nota_de_origen` un cargo
  (nota de débito con el pago como origen, concepto `pago_a_proveedor` o con desglose de activo) en la tarjeta; la ruta
  exige `pagar-con-tarjeta` para esa forma y `emitir` para las demás. Reglas: la cuenta debe ser tarjeta
  (`cuenta_del_pago_no_es_tarjeta`, 400); la nota de débito de siempre rechaza una tarjeta (`use_la_forma_tarjeta`, 422); la
  fecha es la del consumo y no puede ser futura (`fecha_de_consumo_futura`, 400) ni anterior a las mínimas de CP4; el pago
  **no descuenta retenciones** (`retencionDescontada = 0`, también al reaplicar, vía `retencionDelPago`). Avisos de
  retención separados por impuesto (P-2 b, texto provisional hasta cotejar el reglamento del Decreto 20-2006): uno de IVA
  («la retiene el emisor, no la registre») y uno de ISR del régimen opcional simplificado («no descuenta retenciones»),
  cada uno una sola vez por pago, el de IVA primero; salen de las retenciones que Libro de compras fijó al cargo
  (`regla`), no de la factura especial (esa retención es de la empresa). Cuenta para la bancarización como medio bancario
  (`FORMAS_DEL_MES`). Quien autorizó no paga: la forma se evalúa como `nota_de_debito` en `bancos.evaluar_aprobacion`
  (cierra el pendiente de TC-4). Anular: igual que la nota de débito (`anular_movimiento_de_origen`). Eventos
  `pago_registrado` y `pago_anulado` con `forma: 'tarjeta'` y `efecto: 'tarjeta'` (Debe Proveedores / Haber la tarjeta;
  Contabilidad toma por ahora la cuenta de la tarjeta como el banco: su cuenta contable de pasivo la fija la tarjeta).
  `bancos.medios_de_pago` suma `conTarjetas` (por omisión no salen) y cada cuenta trae `tipo`, `limiteDeCreditoCentavos` y
  `saldoPorPagarCentavos`; `GET /cuentas-por-pagar/pagos/medios?conTarjetas=true` lo pide para TC-8.
  `registrar_nota_de_origen` ya devuelve el aviso de límite de la tarjeta. Aviso de pago al proveedor y comprobante
  admiten la forma.
- 2026-12-02 · TC-5, corrección de la revisión de Opus: prueba de API de la bancarización con tarjeta
  (`cuentas-por-pagar-pagos-tarjeta-bancarizacion`): lo pagado con tarjeta cuenta en el umbral del mes y bloquea el efectivo
  que lo pasa (422 `efectivo_sobre_el_umbral`); quitar `tarjeta` de `FORMAS_DEL_MES` la hace fallar. Sin cambios de código.
- 2026-12-02 · TC-8 (cliente, Cuentas por pagar): forma «Tarjeta de crédito» en «Nuevo pago». Pestaña con su permiso
  (`pagar-con-tarjeta`), selector de tarjeta por nombre con lo por pagar y el disponible (el servidor las manda con
  `conTarjetas`), fecha del consumo sin futuro, resumen que dice que no descuenta retenciones, y la forma en filtros, ficha
  (anular como nota de débito), reportes y detalle. Cheque, nota de débito y filtros de notas nunca ofrecen una tarjeta. Textos
  en `textos-de-tarjeta.ts` (el de retención, P-2 b, `pendienteDeCotejo`: Decreto 20-2006). Antes de confirmar se avisa de
  retención solo si algún documento la tiene, sin adivinar el impuesto: el aviso exacto por IVA o ISR lo da el servidor al
  registrar. Pruebas: `pago-con-tarjeta.prueba.ts`.
- 2026-12-02 · TC-8, corrección de la revisión de Opus: con tarjeta la barra del total y la fila del cargo ya no dicen que
  se descuenta una retención (`retencionDeLaVista` y `descuentaRetencion` en `vista-del-pago.ts`; el servidor fuerza 0). El
  aviso previo pasó a un texto neutro: no habla de IVA ni pide quitar retenciones, porque `para-pagar` no entrega por
  cargo el impuesto (IVA, ISR del régimen opcional simplificado o factura especial, que hace la empresa). Pendiente (en
  «pendientes»): que `para-pagar` entregue por cargo el impuesto de sus retenciones para mostrar los dos avisos del §4.6
  antes de confirmar; mientras, lo conservador es el texto neutro. Pruebas en `pago-con-tarjeta.prueba.ts`.
- 2026-12-02 · TC-8, segunda corrección de la revisión de Opus (opción a): el aviso previo ya no manda esperar al
  servidor. Es condicional («si alguna retención es de IVA, la practica el emisor: corríjala en Libro de compras antes de
  registrar este pago») y dice el cargo neto que quedará en la tarjeta (total menos retenciones, como lo calcula el
  servidor) y que el estado de cuenta puede traer otro monto; el resumen previo repite la corrección. Pruebas en
  `pago-con-tarjeta.prueba.ts` (fallan si el aviso no lleva a corregir antes de registrar). Sigue pendiente la opción (b).
- 2026-12-02 · MM-C1 (migración de §6.5 en Cuentas por pagar). `0018_multimoneda`: moneda, tipo y equivalentes en quetzales
  en documentos, contraseñas, notas, pagos y sus líneas, ajustes y reintegros; llaves compuestas con moneda (contraseña y
  documento, nota y cargo, línea y cargo, línea y pago con `moneda_de_los_cargos`, ajuste y reintegro con su nota); checks
  de «quetzales sin cambio», de cruces solo con cheque o nota de débito y de efectivo solo en GTQ. Lo existente se rellena
  en GTQ. Un disparador transitorio completa el equivalente de lo escrito solo en quetzales; MM-C2 y MM-C3 los escriben
  explícitos. Sin cambios de comportamiento. Detalle y decisiones en `docs/modulos/diseno-multimoneda.md` («MM-C1: lo
  programado»).
- 2026-12-02 · MM-C1, corrección de la revisión de Opus: `0018_multimoneda` (el check ya sale corregido en la unión con main, sin migración aparte) deja cruzar monedas también a la
  forma `tarjeta`; el snapshot de 0017 con el nombre correcto del check de `aplicaciones_de_pagos`.
- **2026-12-02 — AB-5 completo (Bancos, cliente): reporte «Solicitudes de pago» y ayuda de §3.9.** La bandeja, el flujo del 409 y
  la referencia ya estaban desde el 2026-11-24; faltaban el reporte y la ayuda. Pantalla `/bancos/solicitudes-de-pago` (sección
  Reportes, `bancos.solicitudes.ver`; imprime y exporta a Excel con `bancos.solicitudes.exportar`, ruta
  `…/solicitudes/reporte/exportar`): filtros por cuenta, tipo, estado y fechas (por omisión del primero del mes a hoy), totales
  por estado y tabla con quién pidió, quién aprobó, motivo y cuánto tardó («Pendiente», «5 h», «2 d 4 h»); la tabla se desliza
  dentro de su tarjeta en el celular. La bandeja suma un «Cómo funcionan las aprobaciones» (con las dos frases fijas de §3.9: dos
  aprobadores y anticipos de Cuentas por liquidar fuera, más el recordatorio de la referencia del banco). Lógica pura con pruebas
  (`filtros-del-reporte-de-solicitudes`). Pendientes: el aviso en Inicio de referencias sin confirmar (Inicio no tiene todavía un
  mecanismo de avisos por módulo; el aviso sigue en la bandeja) y la nota con intereses o ligada a Cuentas por pagar, que no se
  puede enviar como solicitud.
- **2026-12-02 — AB-6 (Bancos, servidor y cliente): firmas del comprobante de egreso (A-6).** Sin migración. La consulta de
  impresión (`ConsultasDeImpresionDeChequesDrizzle`) lee la solicitud por `movimiento_id` y sus aprobaciones (lectura interna de
  Bancos) y `ChequeParaImprimir.movimiento.solicitud` trae `{ solicitante, aprobadores }`. Con solicitud: «Elaboró» es quien la pidió,
  hay una firma «Autorizó» por cada aprobador (en el orden en que aprobaron) y la leyenda del comprobante agrega «La aprobación en
  Arrancar no sustituye las firmas registradas en el banco». Sin solicitud: «Elaboró» sigue siendo quien emitió el cheque (IC-5) y
  «Autorizó» queda en blanco para firmar a mano. Cliente: `ComprobanteDeEgreso.vue` usa llave por posición (dos «Autorizó»).
  Pruebas: `comprobante-de-egreso.prueba.ts` y `bancos-aprobaciones-firmas-del-comprobante.api.prueba.ts`.

- **2026-12-02 — INV-AF y AFI-9 (Inventarios y Activos fijos, servidor y cliente): salidas a obra y mantenimiento, costo al
  activo y aviso del umbral.** Activos fijos atiende por el mediador `obtener_umbral_de_capitalizacion` (`null` si es 0),
  `obtener_activo` y `recibir_costo_de_inventario`, y escucha `inventarios.salida_por_anular`. Migración `0014_costos_de_inventario`
  de Activos fijos: `costos.referencia_de_origen` (sin llave), origen `inventario` en el `check` y `costos_de_inventario_completo`.
  Inventarios ofrece `obra_de_activo_fijo` («Obra o uso propio (activo en construcción)») y `mantenimiento_de_activo_fijo` solo con
  Activos fijos activo: a obra exige un activo del balance en construcción, manda el costo (suma de los movimientos, centavos) en la
  misma transacción y, al anular la salida, avisa para que Activos fijos anule el costo o rechace
  (`salida_de_obra_no_anulable` si el activo ya está en uso; la salida sigue vigente); a mantenimiento exige concepto de gasto y el
  activo no dado de baja, y no suma costo. El aviso «¿es un bien de uso?» (repuestos y suministros con costo por unidad mayor que el
  umbral, NIIF 17.5) sale en la recepción, la entrada manual y el saldo inicial; solo aviso. Cliente: selector de destino y de activo
  en la salida, ayuda fija en el artículo de tipo repuestos, avisos al guardar y origen «Salida de Inventarios» en los costos del
  activo (sin «Anular»). **Decisiones conservadoras:** el costo `inventario` no se anula a mano en Activos fijos (INV-A16 decía «se
  corrige en Activos fijos»: así el kardex y el activo no se descuadran); clase de costo `construccion`, siempre al libro fiscal;
  una salida a obra de costo cero no manda costo; mantenimiento requiere Libro de compras (su concepto es obligatorio).
  **Pendiente:** un recálculo posterior del costo de la salida no actualiza el costo en Activos fijos; la ficha del movimiento no
  muestra el código del activo; la ayuda de las casillas del libro (INV-0c) no está hecha; el reporte de consumos por destino no
  distingue activos.
  **Revisión de Opus (2026-12-02):** (1) anular la salida también se rechaza (`salida_de_obra_no_anulable`) si su costo es
  anterior a una división vigente del activo, igual que `AnularCosto`: se anula primero la división; (2) `activo_capitalizado` y
  `costo_anulado` de las órdenes de Inventarios se publican con `PublicadorEventosTrasConfirmar` (si la transacción de la salida
  se deshace, el bus no los entrega). **Decisión pendiente del arquitecto:** el recálculo (§7 de Inventarios) que cambie el costo
  de una salida ya enviada sigue sin sincronizarse con el activo; opciones: reenviar la diferencia como costo de ajuste, bloquear
  recálculos que toquen una salida a obra de un activo ya en uso, o rechazar entradas con fecha anterior. Mientras tanto no se
  cambia nada (lo conservador).

- **2026-12-02 — Correcciones de la revisión de Opus de INV-AF y AFI-9.** Eliminar un activo con costos vigentes de origen
  `inventario` se rechaza (`activo_con_movimientos`); el recálculo del kardex rechaza (`recalculo_cambia_salida_de_obra`) todo registro
  que cambiaría el costo de una salida a obra ya enviada al activo (anular la salida, registrar y volver a registrarla). Decisión
  conservadora de la bitácora «pendiente del arquitecto»; reenviar la diferencia como ajuste queda como mejora. Con pruebas de caso de
  uso y de API.
- **2026-12-02, AFI-4c (cliente de Activos fijos: entregar y devolver, completo).** Selección múltiple en la lista de activos con
  barra pegada («Seleccionar todos», conteo, «Trasladar») que abre la ventana de traslado con una sola boleta, y subir o reemplazar el
  escaneo firmado en la pantalla de la boleta (PDF o foto, revisado antes de subir). Solo cliente: sin migración ni cambios del servidor.
  Un activo dado de baja o un componente no se marca y la selección topa en 200 (máximo por boleta; revisión de Opus, 2026-12-02: al llegar al tope las casillas sin marcar se desactivan y la barra de selección va pegada abajo); las demás reglas las dice el servidor. Detalle en `docs/modulos/diseno-activos-fijos.md`.
- **2026-12-09, Ganadería GAN-4c (cliente).** Pantallas de Lotes y planes de levante (Operación y Administración con Excel), ficha del lote (agregar, sacar, cerrar, reabrir, mover), Mover (animales sueltos o lote, con resumen y guía solo entre fincas), Traslados (con anulación) y Potreros (con carga animal y edición). `GET /ganaderia/catalogos` también da fincas y potreros a quien maneja lotes o traslada. Decisiones en `diseno-ganaderia.md` (GAN-4c). Pendiente: avance real del plan de levante con pesajes (GAN-5c).
- **2026-12-09, Ganadería GAN-5c (cliente).** Manga de pesaje (`/ganaderia/manga`: preparar, pesar en serie con arete, peso y «Siguiente», terminar con resumen; retoma la jornada tras recargar), pestaña Pesos de la ficha del animal (gráfica SVG, ganancia diaria, pesar, corregir y eliminar) y «Pesos del lote» con el avance real del plan de levante y pesaje de lote. Sin cambios en el servidor. Decisiones en `diseno-ganaderia.md` (GAN-5c).
- **2026-12-09, Ganadería GAN-6c (cliente).** La Manga elige actividad (pesar, servicios, palpación, destete, aretear; solo las que permiten los permisos del usuario; la ruta pide `jornadas.crear`) con captura en serie común: se escribe el arete de la hembra o se toca una cría de la lista de la finca o del lote, se llena lo propio de cada actividad y «Siguiente» guarda con clave de captura; «Deshacer» en servicios y palpaciones. Pestaña Reproducción en la ficha de las hembras (Servicio, Palpar, Parto con una fila por cría, Secar solo si hay lactancia vigente; historia con eliminar y anular parto con motivo; la categoría que propone el servidor para la madre se pregunta, no se cambia sola), botón Destetar en la ficha de las crías y pantalla Pendientes (por palpar, próximos partos, por secar, crías por destetar y crías sin arete, con la acción en la misma fila). Solo cliente: sin migración. Pendiente anotado en el diseño: el servidor debería dar «por destetar» con los días de destete por especie (GAN-6d); mientras tanto la lista muestra las crías por edad.
- **2026-12-09, Ganadería GAN-7c (cliente).** Manga de sanidad (`/ganaderia/manga/sanidad`, Operación, mismas jornadas con actividad `sanidad`): el producto se elige una vez (propone su dosis y dice los días de retiro), cada arete se aplica con Intro o tocando al animal, y con un lote «Aplicar a todo el lote» confirma con resumen (qué, a cuántos, retiro) y manda una serie todo o nada; claves de captura por animal que no cambian mientras no cambie lo aplicado, «Deshacer» (`sanidad.eliminar`; las que descargaron inventario se anulan en la ficha), retoma tras recargar y resumen con el retiro más largo. Pestaña Sanidad de la ficha (retiro vigente en alerta, aplicar, eliminar o anular con motivo según si descargó inventario) y lista «En retiro» (Operación, filtros por clase y finca, lleva a la ficha). Ajuste de servidor: `GET /ganaderia/catalogos` devuelve `productosSanitarios` (activos, con retiros y dosis sugerida) a quien tiene `sanidad.crear`, para que el vaquero no necesite ver el catálogo; prueba de API nueva. Las pantallas de Manga comparten estado, cierre y retoma (`usar-estado-de-la-manga.ts`). Pendiente: `retiro_forzado`, el bloqueo de venta y las pantallas de Pendientes llegan con GAN-9c y la lista de Pendientes.
- 2026-12-02 · MM-C2 (documentos de Cuentas por pagar con moneda). Recibir con moneda (deuda en la moneda del documento y
  su equivalente fiscal en quetzales), saldos iniciales en moneda extranjera al tipo de la fecha de corte (formulario y
  Excel, y el cuadre suma los equivalentes), contraseñas de una sola moneda, notas y ajustes con su moneda, tipo y
  equivalente, aplicación manual solo entre cargos de la misma moneda. Decisión: un reintegro en moneda extranjera se
  rechaza hasta que Bancos distinga monedas (MM-C3/MM-B2). Los pagos siguen en quetzales: no pagar un documento en
  dólares hasta MM-C3. Detalle en `docs/modulos/diseno-multimoneda.md` («MM-C2: lo programado»).
- 2026-12-02 · MM-C2, corrección de la revisión de Opus: la ficha de una nota da el tope de «Diferencia menor» en la
  moneda del documento (antes en quetzales) y los avisos y errores de saldos, ajustes, aplicaciones y saldos iniciales
  nombran la moneda del documento (`montoEnMoneda`) en vez de poner «Q» a dólares. Pruebas unitarias y de API.
- 2026-12-02 · MM-C2, segunda corrección de la revisión de Opus: corregir un saldo inicial sin `moneda` conserva la moneda
  guardada (antes lo pasaba a quetzales sin avisar); para pasarlo a quetzales hay que mandar `moneda: 'GTQ'`.
- 2026-12-02 · MM-C3 (pagos de Cuentas por pagar con moneda, servidor). Un pago cubre cargos de una sola moneda y sale de
  una cuenta: misma moneda (en dólares guarda el tipo y el equivalente que fijó Bancos), deuda en dólares con cuenta en
  quetzales y deuda en quetzales con cuenta en dólares (tipo acordado, `tipoDeCambio` opcional; por omisión la
  referencia). `pagos.monto` queda en la moneda de la deuda; las líneas guardan `monto_pagado` (moneda de la cuenta) y
  `monto_en_quetzales`. La retención se descuenta en la moneda del cargo, la diferencia de centavos guarda moneda y tipo
  (el tope se compara en la moneda del cargo), la bancarización compara con quetzales, la nota ligada exige su misma
  moneda, la cuenta de apertura liquida al tipo del documento, el efectivo y el cheque de apertura solo pagan quetzales
  (el cheque de apertura no cruza: queda decidido), reaplicar solo a cargos de la misma moneda y los eventos de pagos
  llevan moneda, tipo y equivalente. Sin migración. Pendientes: deducir la deuda a partir de los quetzales escritos,
  mostrar el diferencial antes de confirmar (MM-D1), V-12 sin dictamen (se usa lo conservador), reintegros en moneda
  extranjera y reportes por moneda (MM-C4). Detalle en `docs/modulos/diseno-multimoneda.md` («MM-C3: lo programado»).

- 2026-12-02 · MM-C4 (Multimoneda, Cuentas por pagar, servidor): reportes por moneda. R1, R2, R4, R5, R6 y R11 traen las cifras de
  quetzales de siempre y una sección por moneda extranjera con su equivalente al tipo del corte (aviso si falta el tipo); R3 es uno
  por moneda; R7 y R8 suman en quetzales; R9 y R10 solo quetzales; ficha del proveedor con `porMoneda`; Contabilidad recibe cada
  documento al tipo de su entrada. Excel con columna Moneda. Pendiente: dictamen V-12 y el cliente (MM-C5). Detalle en
  `docs/modulos/diseno-multimoneda.md` («MM-C4: lo programado»).

- 2026-12-02 · MM-C4 (corrección de la revisión, Cuentas por pagar): equivalente en quetzales por fila. Las filas extranjeras de R1,
  R2, R4, R5 y R11 traen `tipoDeCambio` y `equivalenteEnQuetzales`; sus Excel suman las columnas «Tipo de cambio» y «Equivalente en
  quetzales» y agrupan las filas por moneda. El equivalente de cada fila se redondea aparte (la suma puede diferir centavos del
  del total). Detalle en `docs/modulos/diseno-multimoneda.md` («MM-C4: lo programado»).
- 2026-12-02 · MM-C3, corrección de la revisión de Opus. Contabilidad asienta los pagos y ajustes en quetzales
  (`montoEnQuetzalesCentavos` en `pago_registrado` y `ajuste_registrado`); una línea que se redondea a cero (Q0.03 desde una cuenta en
  dólares) se rechaza por campo (`monto_sin_equivalente_en_el_pago`) en vez de dar 500; el comprobante, su PDF y el aviso al proveedor
  llevan la moneda de los cargos (letras con el código de la moneda, pendiente el nombre largo); y los pagos aceptan
  `confirmarTipoAnterior` (PU-10) cuando la referencia de la fecha es el tipo anterior por falta de publicación.
- **2026-12-02 · MM-B1 (Multimoneda, Bancos, servidor): datos.** Migración `bancos/0043_multimoneda` con §6.3: moneda de la cuenta
  (FK a `core.monedas`), moneda, tipo, equivalente en quetzales y fecha del tipo en los movimientos, equivalente en el desglose,
  monedas, monto destino y diferencial en las transferencias, las llaves compuestas con la moneda de la cuenta (la base impide
  cambiar la moneda de una cuenta con movimientos o transferencias, con mensaje propio) y los `check`. Rellenos: GTQ, tipo 1,
  equivalente = monto. Un disparador completa el equivalente solo cuando se deriva (quetzales o misma moneda) para que lo que no
  conoce la multimoneda siga insertando hasta MM-B2; en moneda extranjera no adivina. Sin cambios de API ni de reglas. Detalle en
  `docs/modulos/diseno-multimoneda.md` («MM-B1: lo programado»).
- **2026-12-02 · MM-B2 (Multimoneda, Bancos, servidor): reglas.** `ConversionDeMoneda` decide la moneda de cada movimiento (la de su Corrección de la revisión de Opus: una transferencia entre monedas distintas no se puede solicitar para aprobación (la solicitud no guarda `montoDestino` ni `confirmarDiferencia`, así que al aprobar fallaba sin salida); `ValidadorDeSolicitud` la rechaza con `transferencia_entre_monedas_no_se_solicita` (422). Pendiente: llevar esos dos datos en la solicitud si se quieren aprobar conversiones.
  cuenta) y su equivalente en quetzales: referencia del día, tipo anterior de hasta 7 días con confirmación, o lo acordado por el
  módulo de origen. La cuenta bancaria suma `moneda` (solo con Multimoneda activo; cambia sin movimientos y queda auditada; con
  movimientos, `moneda_de_cuenta_con_movimientos`, 409). Notas, cheques, saldo inicial y partidas de apertura (al tipo del corte)
  guardan tipo y equivalente; el cheque posfechado en moneda extranjera se rechaza; corregir fecha o monto recalcula; el inverso copia
  el valor del original. Transferencias entre monedas: `montoDestino`, patas a la referencia, diferencial, confirmación si lo
  escrito se aleja más del 2 %. Las órdenes de Bancos reciben `monedaEsperada` (por omisión GTQ), tipo y quetzales acordados y
  responden la moneda; `medios_de_pago` suma `moneda`. El cuadre del saldo inicial compara el equivalente en quetzales y los totales
  de la empresa suman quetzales. Detalle y decisiones en `docs/modulos/diseno-multimoneda.md` («MM-B2: lo programado»). Pendientes:
  V-5, V-7 y V-9 siguen sin dictamen del contador (se aplicó lo conservador del diseño); falta el umbral de aprobaciones en
  quetzales y la regla de la tarjeta bimonetaria.

- **2026-12-02 · MM-C6 (Multimoneda, Cuentas por pagar, servidor): respuestas a las preguntas de §9.2.** Cuentas por pagar responde
  `multimoneda.partidas_en_moneda_extranjera` (cada cargo y nota en moneda extranjera con valor original sin retención, saldos al inicio y
  al final y liquidaciones de pagos, notas, ajustes y apertura, que cuadran por construcción con el saldo al corte; los saldos iniciales
  nacen en la fecha de corte) y `multimoneda.operaciones_con_tipo_por_revisar` (saldos iniciales, pagos de la misma moneda, aplicaciones de
  notas y ajustes con el tipo guardado). Sin migración. Al unir la rama con main se renumeraron las migraciones por el cruce con
  `0043_plantillas_de_cheque_en_capas` de Bancos (`0043_multimoneda` pasó a `0044_multimoneda`) y `0016_ct0d_destino_del_faltante` de
  Cuentas por pagar (`0016_pago_con_tarjeta`, `0017_multimoneda` y `0018_tarjeta_cruza_monedas` pasaron a `0017`, `0018` y `0019`; sus
  instantáneas se rehicieron sumando lo de CT-0d). Pendientes: documentos anulados dentro del mes con saldo extranjero, y la fecha del
  tipo que no guardan pagos, notas y ajustes. Detalle en `docs/modulos/diseno-multimoneda.md` (MM-C6: lo programado).

- **2026-12-02 · MM-C6, corrección de la revisión.** Un pago de un mes anterior anulado en el mes y sustituido por otro con fecha
  anterior a la anulación dejaba una reapertura posterior a la nueva liquidación y `calcularDiferencial` lanzaba `PartidaIncoherente`
  para todo el reporte. Ahora las reaperturas se fechan el primer día del mes y van primero (y Multimoneda ordena las negativas primero a
  igual fecha). Prueba de API con nota de débito anulada con inverso y sustituta, y prueba unitaria del orden.

- **2026-12-02 · MM-C6, segunda corrección de la revisión.** `operaciones_con_tipo_por_revisar` daba avisos falsos de «tipo distinto
  del vigente» con los pagos de nota ligada (guardan el tipo de la nota) y con las diferencias menores ligadas a un pago (heredan su
  tipo). Ahora se excluyen ambos. Prueba de API que falla sin la corrección.

- **2026-12-02 · MM-C5 (Multimoneda, Cuentas por pagar, cliente), primera parte.** Documentos, notas, ajustes, aplicaciones,
  contraseñas y «Nuevo pago» muestran y manejan la moneda de cada documento sin sumar monedas distintas; el pago que cruza monedas
  pide el tipo acordado (el servidor valida). El servidor suma `moneda` a los DTO que el cliente leía. Quedan saldos iniciales,
  reportes por moneda, comprobante del pago y QA en el navegador (ver `docs/modulos/diseno-multimoneda.md`, «MM-C5: lo programado»).
- **2026-12-02 · MM-C5, corrección de la revisión.** El pago en la misma moneda ofrece confirmar el tipo anterior (antes quedaba
  bloqueado sin publicación del Banguat); hoja de la contraseña, notas por ligar y reaplicación en su moneda; R2 y R6 por moneda; la
  cantidad en letras del comprobante usa el catálogo («dólares»). Siguen pendientes: saldos iniciales con moneda, R1/R3/R4/R5/R7 a
  R12 y estado de cuenta por moneda en el cliente, diferencial estimado y QA en el navegador (alcance de §15 incompleto, anotado).
- **2026-12-02 · MM-C5, segunda corrección de la revisión.** El resumen de confirmar y el equivalente del pago salen en la moneda
  correcta y con formato; saldos iniciales con Moneda; R1, R3, R4, R5, R7 a R12 y el estado de cuenta por moneda en el cliente;
  `dtoDelComprobante` bajo el límite de ESLint. Pendiente: diferencial realizado estimado por cargo (necesita un servicio del servidor
  porque depende del método de la empresa) y QA en el navegador.
- **2026-12-09 · MM-C5, tercera corrección de la revisión.** «Agregar otra contraseña» no ofrece (muestra apagadas, con la razón) las
  de otra moneda; el aviso de bancarización compara el pago en quetzales; el tope de la diferencia de centavos viene por cargo en su
  moneda. **Pasos nuevos en la tabla de Multimoneda:** MM-C7 (servicio del servidor y cliente del diferencial realizado estimado por
  cargo en Nuevo pago, depende de MM-D1 y V-6) y el QA en el navegador de MM-C5 dentro de MM-QA; MM-C5 queda hecho sin ellos.
- **2026-12-09, Ganadería GAN-5c (cliente).** Manga de pesaje (`/ganaderia/manga`: preparar, pesar en serie con arete, peso y «Siguiente», terminar con resumen; retoma la jornada tras recargar), pestaña Pesos de la ficha del animal (gráfica SVG, ganancia diaria, pesar, corregir y eliminar) y «Pesos del lote» con el avance real del plan de levante y pesaje de lote. Sin cambios en el servidor. Decisiones en `diseno-ganaderia.md` (GAN-5c).
- **2026-12-09, Ganadería GAN-7c (cliente).** Manga de sanidad (`/ganaderia/manga/sanidad`, Operación, mismas jornadas con actividad `sanidad`): el producto se elige una vez (propone su dosis y dice los días de retiro), cada arete se aplica con Intro o tocando al animal, y con un lote «Aplicar a todo el lote» confirma con resumen (qué, a cuántos, retiro) y manda una serie todo o nada; claves de captura por animal que no cambian mientras no cambie lo aplicado, «Deshacer» (`sanidad.eliminar`; las que descargaron inventario se anulan en la ficha), retoma tras recargar y resumen con el retiro más largo. Pestaña Sanidad de la ficha (retiro vigente en alerta, aplicar, eliminar o anular con motivo según si descargó inventario) y lista «En retiro» (Operación, filtros por clase y finca, lleva a la ficha). Ajuste de servidor: `GET /ganaderia/catalogos` devuelve `productosSanitarios` (activos, con retiros y dosis sugerida) a quien tiene `sanidad.crear`, para que el vaquero no necesite ver el catálogo; prueba de API nueva. Las pantallas de Manga comparten estado, cierre y retoma (`usar-estado-de-la-manga.ts`). Pendiente: `retiro_forzado`, el bloqueo de venta y las pantallas de Pendientes llegan con GAN-9c y la lista de Pendientes.
- **2026-12-14, Ganadería INV-GA (servidor).** Inventarios atiende `inventarios.registrar_salida_para_otro_modulo` (salida por consumo con destino `otro_modulo`, al costo del método, idempotente por origen, publica `salida_registrada` con `moduloDeDestino` y `referenciaDeDestino` dentro de la transacción) y `anular_documento_de_origen` admite la clase `salida_por_consumo`. Migración `inventarios/0028_inv_ga_salida_para_otro_modulo` (solo tres `check` de `documentos`, sin columnas nuevas: el módulo y la referencia de destino son `modulo_de_origen` y `documento_de_origen_id`). El concepto de gasto es opcional en ese destino; la ruta de Inventarios no anula ni acepta a mano esas salidas, y un `error_de_registro` tampoco las corrige. Detalle en `diseno-ganaderia.md` «INV-GA hecho». GAN-10 puede empezar.
- **2026-12-14, Ganadería INV-GA (servidor).** Inventarios atiende `inventarios.registrar_salida_para_otro_modulo` (salida por consumo con destino `otro_modulo`, al costo del método, idempotente por origen, publica `salida_registrada` con `moduloDeDestino` y `referenciaDeDestino` dentro de la transacción) y `anular_documento_de_origen` admite la clase `salida_por_consumo`. Migración `inventarios/0026_inv_ga_salida_para_otro_modulo` (solo tres `check` de `documentos`, sin columnas nuevas: el módulo y la referencia de destino son `modulo_de_origen` y `documento_de_origen_id`). El concepto de gasto es opcional en ese destino; la ruta de Inventarios no anula ni acepta a mano esas salidas, y un `error_de_registro` tampoco las corrige. Detalle en `diseno-ganaderia.md` «INV-GA hecho». GAN-10 puede empezar.
- **2026-12-14, Ganadería GAN-10 (servidor).** Descarga de medicinas y alimento por la orden de INV-GA: la aplicación sanitaria admite `descarga` (bodega, cantidad y concepto de gasto opcional; el producto debe estar ligado a un artículo) y anularla anula su salida de bodega; nuevo recurso `ganaderia.suministros` (alimento al lote, con `kilos`, siempre descarga, se anula y no se borra; permisos `ganaderia.suministros.ver/crear/anular`; migración `ganaderia/0015_gan10_suministros`). Detalle y pendientes en `diseno-ganaderia.md` «GAN-10 hecho». Falta GAN-10c (cliente).
- **2026-12-16, Ayuda AY-3 (cliente), programado.** Piezas base de la ayuda (ventana «¿Cómo se usa?», requisitos, glosario,
  estado vacío estándar). Corregida la revisión de Opus: el contacto de soporte sale de la sesión en las tres piezas,
  «Acceso total» del glosario sin prometer lo de soporte, la ventana se cierra al seguir un enlace, los enlaces dicen
  su destino, la trampa de Tab cuenta solo lo visible y habilitado y `esRutaInterna` rechaza espacios y controles.
  Estado: «Programado; falta la revisión de accesibilidad de `pruebas-qa`» (se hace junto con AY-5); con su visto bueno, AY-3 pasa a «Hecho».
- **2026-12-15, Ayuda AY-0 (documentación).** El dueño aprueba el diseño de la ayuda dentro de la app. Se anotan las
  decisiones en §3.11, el contrato (`puestaEnMarcha`, `primerosPasos`, `<m>/ayuda.ts`) en `docs/ARQUITECTURA.md` §5 y
  la nota «Textos». Orden: AY-0, luego AY-1, AY-3, AY-7 y AY-7b en paralelo, AY-2, AY-5, AY-4, AY-6, AY-7c, AY-8,
  AY-9 y AY-10 en adelante. Pendiente del dueño (no frena): el contacto de soporte; mientras tanto se usa «Comuníquese con quien le vendió el servicio». Pendiente aparte (§3.11): dónde vive el régimen sin Libro de compras.
- **2026-12-21, tiempo de las pruebas (decisión del usuario).** El cuello de botella era la revisión completa (Prettier,
  ESLint y tipos de unos 15,000 archivos, ≈ 6.5 min) que cada agente corría varias veces, y muchas corridas de pruebas a la
  vez contra un solo PostgreSQL («out of shared memory», reinicios). Se acuerda: `npm run revisar:rapido` para los agentes
  (solo lo cambiado desde `main` y tipos con caché, ≈ 20 s); `npm run probar:cola -w servidor` (`herramientas/en-cola.sh`,
  como máximo 3 corridas a la vez en la máquina); PostgreSQL de desarrollo con `max_locks_per_transaction=256`,
  `shared_buffers=512MB` y `max_connections=200`; un prefijo de bases por paso; los revisores no corren pruebas y la suite
  completa la corre el coordinador una vez al integrar.
- **2026-12-21 — CU-CT-a (Cultivos y Contabilidad, servidor).** CU-CT se parte en tres (respuesta del representante, dictamen
  del `contador-guatemala`): CU-CT-a (hecho), CT-INV (paso nuevo de Contabilidad: roles `inventario` y `costo_de_ventas` con llave
  por tipo, `salida_por_venta`, salida a gasto, faltantes y ajuste de costo) y CU-CT-b (después de CT-INV y CU-8). CU-CT-a trae
  14 reglas de Contabilidad (jornales con prestaciones y cuotas patronales por pagar, depreciación, costo asignado con
  partición del IVA no acreditable y regla del ejercicio cerrado, reparto de la bolsa, renta en especie con el arrendador,
  pérdidas con llave `con_acta`/`sin_acta` y ajustes de división), cuatro roles nuevos (`prestaciones_por_pagar`,
  `cuotas_patronales_por_pagar`, `otros_ingresos_de_subproductos`, `deterioro_de_produccion_agricola`; se quitó
  `cargas_laborales_por_pagar`) y migraciones `contabilidad/0019` y `cultivos/0056`. Corrige CU-7f: la cuenta de otros ingresos
  de los subproductos de un ciclo cerrado deja de guardarse en Cultivos y pasa al enlace de un rol. Detalle en
  `docs/modulos/diseno-cultivos.md` («CU-CT: respuesta del representante» y «CU-CT-a hecho»).
- **2026-12-22, revisiones pesadas por turno.** Con varios agentes a la vez, el sistema mató tres veces a `tsc` por falta de memoria
  (la máquina tiene 15 GB y `tsc` del servidor sin caché ocupa casi 5). `herramientas/con-memoria.sh` corre ESLint y los tipos de uno
  en uno en toda la máquina y espera a que haya 5.5 GB libres; lo usan `revisar` y `revisar:rapido`.
- **2026-12-23, PL-8g: quinta revisión (`diseno-planilla.md` §37.31 y §37.32).** Pruebas que faltaban; corregir un anticipo
  anterior al inicio contable antes del primer reproceso ya deja las dos partidas; «Devolverlo con el finiquito» también
  para la persona recontratada. Falta `pruebas-qa`.
- **2026-12-22, PL-8g: tercera y cuarta revisión (`diseno-planilla.md` §37.27 a §37.30).** Tope y separación de funciones al
  asignar y entregar, finiquito con reintegro por pagar, anulación con su propia fecha y sus dos partidas o ninguna,
  bancarización y reportes. Dictamen de `seguridad` recibido; falta `pruebas-qa`.
- **2026-12-22, PL-8g: segunda revisión (`diseno-planilla.md` §37.25 y §37.26).** Anticipo anterior al inicio contable (partida
  automática o pendiente que el contador marca resuelto, permiso `contabilidad.hechos.resolver`), tope del monto del anticipo
  correcto, reporte de novedades en dos secciones y cuota del IGSS sin cifra en el texto. Sigue faltando `seguridad`.
- **2026-12-22, PL-8g: hallazgos de la revisión y preguntas PG-1 a PG-8 (`diseno-planilla.md` §37.23 y §37.24).** Programado en
  servidor y pantallas. Faltan la revisión de `seguridad` y `pruebas-qa`; filas nuevas PL-8g-D y PL-8g-R, antes del primer
  cliente.
- **2026-12-22, PL-8d: hallazgos de la revisión (`diseno-planilla.md` §37.18 y §37.19).** Las condonaciones y reintegros sin tomar
  siguen a la persona al terminar; lo que cerró un finiquito solo se reabre anulándolo (no existe la causa `finiquito`);
  la cuota laboral que no cabe en el finiquito la asume el patrono (y no rebaja el embargo); la deuda por daños lleva el plazo
  mínimo del anticipo (CT art. 99). Lo que falta de PL-8d pasa a la fila **PL-8g**, cuya
  parte A debe estar en `main` antes de que una empresa real use Planilla. Migraciones: Planilla 0077 a 0083, Contabilidad 0021.
- **2026-12-22, CT-ORI (protección del origen contable): diseño de datos.** Un documento, un movimiento o un mes de depreciación con costo
  vigente en Cultivos no se anula, cambia ni reabre aunque Cultivos esté apagado: lo impiden disparadores en la base, sin tablas nuevas.
  Tampoco se reabre un mes de depreciación que recogió la apertura. Falta la validación de `contador-guatemala` y dos confirmaciones del
  representante. Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI: diseño de datos (2026-12-22)».
- **2026-12-22, CT-ORI programado (servidor).** Disparadores en la base (Cultivos `0057` y `0058`, Contabilidad `0020`), error
  `AR011`, aviso al apagar Cultivos y la segunda defensa en Contabilidad (`origen_con_costo_asignado`). Siguen pendientes la
  validación de `contador-guatemala` y las confirmaciones P-1 y P-2 del representante («CT-ORI hecho», mismo documento).
- **2026-12-22, CT-ORI: ajustes de la revisión (servidor).** El representante cerró P-1, P-2, C-1 y C-2 y `contador-guatemala`
  validó el diseño. La referencia del banco ya no se veta; marcar una nota y ligar un pago sustituto de apertura con costo
  asignado se rechazan siempre; mensajes nuevos. Queda CT-ORI-b (apertura de Activos fijos con el auxiliar completo),
  obligatorio antes del primer cliente en producción. Detalle en `docs/modulos/diseno-contabilidad.md`.

- **2026-12-22, Ganadería GAN-12d (servidor).** El conteo físico guarda su alcance (`finca` o `potrero`) y por potrero el ganado sin
  potrero es el corte «Sin potrero» (foto, faltantes, cierre y reporte). Configuración `ganaderia.conteos.alcance_predeterminado`;
  migraciones `ganaderia/0025` y `0026`. El cliente quedó hecho el mismo día (`diseno-ganaderia.md`, «GAN-12d hecho»).
- **2026-12-22, Ganadería GAN-12d (prueba de la `0026`).** La migración que deduce el alcance de los conteos guardados tiene prueba
  de API. El paso queda «programado; falta la revisión de migraciones» del `arquitecto-de-datos`, que se hace antes de unir a `main`
  (`diseno-ganaderia.md`, «GAN-12d, respuesta del representante del usuario»).
- **2026-12-22, pruebas más rápidas (decisión del dueño).** Las bases de pruebas pasan a un PostgreSQL propio en memoria
  (`postgres-pruebas`, 5434). Medido con 24 archivos y la máquina libre: de 80 s (6 workers, disco) a 45 s (12 workers, memoria), y
  borrar las bases, de 12 s a 1 s. Los agentes ya no limpian bases ni esperan durmiendo, y se integra en lotes de 4 a 6 pasos.
- **2026-12-22, Ayuda AY-7c (servidor).** La Configuración recibe de cada variable su `control` y sus opciones, deducidos del
  esquema Zod; cada módulo nombra las opciones en `etiquetas-de-configuracion.ts`. Falta el cliente
  (`docs/modulos/diseno-ayuda.md`, «AY-7c (servidor), hecho»).
- **2026-12-22, Ayuda AY-7c (cliente).** La pantalla Configuración edita cada variable según su `control` (selector,
  casillas, interruptor, número o texto) y las ocho variables de objetos o listas tienen editor propio en su módulo
  (`docs/modulos/diseno-ayuda.md`, «AY-7c (cliente), hecho»).
- **2026-12-22, Ganadería GAN-12d (servidor).** El conteo físico guarda su alcance (`finca` o `potrero`) y por potrero el ganado sin
  potrero es el corte «Sin potrero» (foto, faltantes, cierre y reporte). Configuración `ganaderia.conteos.alcance_predeterminado`;
  migraciones `ganaderia/0025` y `0026`. El cliente quedó hecho el mismo día (`diseno-ganaderia.md`, «GAN-12d hecho»).
- **2026-12-22, Ganadería GAN-12d (prueba de la `0026`).** La migración que deduce el alcance de los conteos guardados tiene prueba
  de API. El paso queda «programado; falta la revisión de migraciones» del `arquitecto-de-datos`, que se hace antes de unir a `main`
  (`diseno-ganaderia.md`, «GAN-12d, respuesta del representante del usuario»).
- **2026-12-22, Ganadería GAN-12e (servidor).** Configuración `ganaderia.ubicacion.potrero_obligatorio` (apagada por omisión): el
  alta, la compra, el Excel y el traslado sin potrero se rechazan. El parto no se bloquea. Faltan las pantallas, en especial el
  potrero en el formulario de compras (`diseno-ganaderia.md`, «GAN-12e hecho»).
- **2026-12-22, Ganadería GAN-12e (cliente).** El potrero se marca como obligatorio en el alta y en «Mover», y la compra tiene
  ahora «Potrero que los recibe» (uno para todos los animales). Con esto el paso queda completo.
- **2026-12-22, CT-INV: diseño de datos (Contabilidad; sin código).** Respuesta del representante con el dictamen del `contador-guatemala`
  y diseño en `docs/modulos/diseno-contabilidad.md` («CT-INV: diseño de datos»). La compra de inventario pasa por un puente y no por
  gasto; el costo de ventas sale solo de Inventarios; las reglas rigen hacia adelante por versión del evento; la venta espera a VCJ-12.
  Se parte en CT-INV-a, CT-INV-b (los dos antes del primer cliente con Inventarios y Contabilidad) y CT-INV-c. Falta que el
  contador valide el diseño (preguntas C-1 a C-8).
- **2026-12-22, CT-INV-a (Inventarios y Contabilidad, servidor).** La compra marcada como inventario va al puente, la recepción la
  pasa al inventario y las salidas, faltantes, sobrantes, deterioros y anulaciones se contabilizan solos; la venta y su devolución
  quedan visibles en espera hasta VCJ-12. Se programó sin la validación de `contador-guatemala`, con las respuestas recomendadas de
  C-1 a C-7: falta validarlo. CT-INV-b sigue pendiente y es obligatorio antes del primer cliente con Inventarios y Contabilidad.
  Detalle en `docs/modulos/diseno-contabilidad.md` («CT-INV-a: hecho»).
- **2026-12-22, CT-INV-a: correcciones de la revisión.** `contador-guatemala` validó el diseño (C-1 a C-8). Se abona lo que se
  cargó (IVA no acreditable, cambio de marca y devolución con nota sin marca, que además avisa), la existencia inicial va por
  omisión a `apertura_por_regularizar`, las entradas sin compra admiten rubros por causa, corregir un retiro del dueño ya no
  crea un ingreso y el puente a una fecha usa la historia de descartes (Inventarios `0031`). Detalle en
  `docs/modulos/diseno-contabilidad.md` («CT-INV-a: respuesta del representante a los hallazgos de la revisión»).
- **2026-12-22, CT-INV-a: segunda revisión.** El puente se corta por la fecha de efecto, una compra anulada no deja saldo en ninguna
  cuenta sin importar el orden, el cierre compara las cuentas de Inventarios aun con el auxiliar en cero y quedó probado el todo o
  nada de varias partidas. La migración de roles de Contabilidad pasó a la `0021`. Detalle en
  `docs/modulos/diseno-contabilidad.md` («CT-INV-a: respuesta del representante a la segunda revisión»).
- **2026-12-22, CT-INV-b: diseño de datos (Contabilidad e Inventarios; sin código).** Cuánto de un flete, una rebaja o un recálculo toca
  a cada salida ya hecha (`inventarios.repartos_por_salida`), con su partida según el destino; soporte de un faltante que llega
  después; anular tras cambiar el tipo del artículo, con un arrastre entre tipos; puentes con saldo y el módulo apagado visibles en
  el cierre; `recuperacion_de_costos`. Se encontró que quien ve una sola bodega se salta el rechazo de recalcular una salida a obra:
  se corrige en este paso. Preguntas B-P1 a B-P7 al contador y al representante. Detalle en `docs/modulos/diseno-contabilidad.md`
  («CT-INV-b: diseño de datos»).
- **2026-12-22, CU-CT-b (Cultivos y Contabilidad, servidor), en parte.** Se contabilizan los insumos aplicados y su anulación, la
  cosecha en sus tres valuaciones, la plantación en producción y el ajuste de la renta al cerrar; el cierre y los recálculos
  quedan visibles en espera hasta CT-INV-b (paso nuevo CU-CT-c). La hoja de costo suma «Deterioro del cierre»; «Otros ingresos»
  solo admite cuentas de ingreso. Migración `cultivos/0059`. Detalle en `docs/modulos/diseno-cultivos.md` («CU-CT-b hecho»).
- **2026-12-22, CU-CT-b, correcciones de la revisión.** Al reabrir un ciclo salido de una división vuelve lo que estaba en
  variación; mientras CU-CT-c no resuelva el caso inverso, esa aplicación no se anula; un cierre con diferencia 0 y ajustes
  queda en espera; la renta sin arrendador no se asienta. Migraciones `cultivos/0060` y `0061`.
- **2026-12-22, CU-CT-b, segunda revisión.** Lo que un ciclo recibió desde variación ya no se descuenta de lo que su origen
  le debe después; el aviso de la reapertura dice si el costo subió, bajó o no cambió; y la puesta en uso de un activo
  entregado por otro módulo ya no lleva partida (la plantación en producción se asentaba dos veces).

- **2026-12-22, CT-INV-ac (pantallas).** Enlaces filtra las cuentas por rubro y causa, el ajuste dice «con soporte» o «sin soporte»,
  el artículo marca el tipo que no se puede cambiar, la carga inicial de Inventarios trae sus ayudas y el reporte de hechos sin
  partida muestra la marca de una compra anulada con su motivo. Detalle en `docs/modulos/diseno-contabilidad.md`
  («CT-INV-ac: hecho»).
- **2026-12-22, CT-ORI-b (apertura de Activos fijos con el auxiliar completo): diseño de datos.** La apertura usa la misma regla que la
  cuadratura, y la depreciación de un mes cuenta desde su último día. Al cancelar la apertura se anulan todas las partidas registradas
  tarde, también las que pasaron a otro mes. Sin tablas nuevas: un índice único y la función del disparador de CT-ORI (Contabilidad
  `0023` y `0024`). Falta la validación de `contador-guatemala`. Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI-b: diseño de
  datos (2026-12-22)».
- **2026-12-22, CT-ORI-b programado (servidor).** La apertura de Activos fijos trae el auxiliar completo, al cancelarla se anulan
  todas las partidas tardías, la vista previa separa la carga inicial y el mes que la apertura incluye tiene su propio mensaje.
  Faltan la pantalla de la vista previa y la validación de `contador-guatemala` («CT-ORI-b hecho», mismo documento).
- **2026-12-22, CT-ORI-b programado (pantalla).** La vista previa del inicio muestra, por cuenta, carga inicial, movimientos
  posteriores y total a la apertura (tabla, o bloques en el teléfono). Falta la validación de `contador-guatemala`.
- **2026-12-22, CT-ORI-b: hallazgos de la revisión.** `contador-guatemala` validó el paso (correcto con ajustes): tres textos
  nuevos, dos avisos si el inicio es a mitad de mes, la prueba 7 y la fecha de inicio propuesta. Pasos nuevos, obligatorios antes
  del primer cliente: **CT-ORI-c** (no se deshace lo que recogió la apertura), **CT-ORI-d** (la apertura informa las compras de
  activos por capitalizar) y **CT-ORI-e** (el exceso de una nota de crédito se mide contra cero y rebaja la acumulada). Detalle en
  `docs/modulos/diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-b».
- **2026-12-22, CT-ORI-b: divisiones en el corte.** La apertura, la cuadratura y los reportes al corte cuentan una división por su
  fecha (no por el `periodo` de sus cuotas) y el costo de una división anulada no cuenta en ningún corte: antes el origen perdía
  costo que nadie recibía. Se agregaron las pruebas 6 y 8 por la API. Detalle en el mismo documento, «CT-ORI-b, divisiones en el
  corte y pruebas 6 y 8».
- **2026-12-22 — VCJ-4i (Ventas y cobros, servidor): venta con descarga de Inventarios.** Se venden artículos, platillos y combos
  con existencia; la venta ordena la salida a Inventarios (sin escribir sus tablas), deja «por descargar» lo que no alcanza o la
  bloquea según la empresa, y al anular pregunta si volvió la mercadería. Existencias para el mostrador, «vender sin control» y
  «vincular a un artículo». A la caja directa ahora se le asigna bodega. Sin migraciones. Decisiones y pendientes en
  `diseno-ventas-y-caja.md` (nota «VCJ-4i» al final de §24.5).
- **2026-12-22 — VCJ-4i (Ventas y cobros, cliente).** Existencias, lotes y avisos en el Mostrador; «¿volvió la mercadería?» al anular;
  «Vender sin control de existencia» en lote y «Vincular a un artículo»; bodega de la caja directa (nota «VCJ-4i: pantallas» en
  `diseno-ventas-y-caja.md` §24.5). Pendiente del servidor: aviso `usuario_sin_bodega_de_la_caja` al asignar y la ruta del mostrador para
  quien solo tiene `ventas.crear`.
- **2026-12-22 — VCJ-4i, correcciones de la revisión.** Lote vencido: no se preselecciona ni se vende (`lote_vencido`). Anular sin que
  vuelva la mercadería pide la causa concreta y avisa que la salida por venta sigue en Inventarios hasta **VCJ-4j** (nuevo; antes de la
  primera empresa en producción). Se corrigió la devolución de quien no ve la bodega (`usuario_sin_bodega_de_la_caja`). Respuesta del
  representante del usuario en `diseno-ventas-y-caja.md` §24.5.
- **2026-12-22 — CXC-3b (Ventas y cobros, servidor): pago en caja, recibo de pago y traslado de deuda.** Rutas
  `/cuentas-por-cobrar/pagos` (permiso `pagos.recibir`), recibos por clase agrupados por pago, y `sustituyeCargos` al
  recibir un documento. Migración `0013_cxc_3b_pago_en_caja`. Decisiones y pendientes en `diseno-ventas-y-caja.md`,
  «CXC-3b, decisiones y pendientes». Las pantallas (cobro en caja y recibos) se programaron el mismo día.
- **2026-12-22 — CXC-3b, correcciones de la revisión.** El recibo se reimprime como se entregó aunque la deuda se haya
  trasladado; los ajustes de diferencia menor se trasladan (solo el castigo vigente lo impide); la idempotencia del pago
  compara el contenido; el anticipo de oficina exige la clase del recibo; el límite de consultas deja auditoría. Se
  regeneró la `0013` (no estaba en `main`). Respuesta del representante en `diseno-ventas-y-caja.md`, §24.5.
- **2026-12-22, CT-ORI-e (exceso contable de una nota de crédito): diseño de datos.** El exceso se mide contra cero, rebaja la acumulada
  contable mientras la nota esté vigente y se devuelve al anularla, con el evento nuevo `activos-fijos.mejora_anulada`. Sin tablas ni
  columnas nuevas: índices y `check` en Activos fijos (`0016`). Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI-e: diseño de datos (2026-12-22)».

- **2026-12-22, CT-ORI-e: servidor hecho.** La nota de crédito rebaja la acumulada contable del auxiliar (nunca hay valor en libros negativo por el
  exceso, salvo las desviaciones aceptadas), su anulación lo devuelve con el evento `activos-fijos.mejora_anulada` y una nota no se fecha antes de una
  mejora que suma. Migración de Activos fijos `0016`. Detalle en el mismo documento.
- **2026-12-22, CT-ORI-e: hallazgos de la revisión.** `contador-guatemala` validó C-1 a C-4 (correcto con ajustes) y el representante decidió P-1
  (se rechaza la nota anterior a una mejora, con mensaje nuevo) y P-2 (se permite anular, con aviso en el paso 6). Se completó la prueba 13 y se
  agregó la del remedio de P-2. Pendiente, antes del primer cliente en producción: el paso 6 (pantalla).
- **2026-12-22, CT-ORI-e: C-6 respondida y programada.** Una mejora que suma no se fecha antes de una nota de crédito vigente con exceso
  contable o fiscal (`mejora_anterior_a_una_nota`); sin exceso, con la misma fecha o con la nota anulada, se acepta. Sin migración ni
  configuración. Pendiente, antes del primer cliente en producción: el paso 6 (pantalla, con la nota de ayuda de C-6).
- **2026-12-22, CT-ORI-d (compras de activos por capitalizar en la apertura): diseño de datos.** Activos fijos informa en la apertura el saldo de
  `puente_compras_de_activos`, contando cada costo y cada capitalización por la fecha de su partida, y la compra y su nota cargan la puente por el costo
  completo. Sin tablas nuevas: un índice en Libro de compras (`0046`). Quedan C-1 a C-3 para `contador-guatemala` y P-1 y P-2 para el representante.
  Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI-d: diseño de datos (2026-12-22)».
- **2026-12-22, CT-ORI-d: programado.** La apertura de Activos fijos informa las compras de activos por capitalizar, la compra y su nota
  cargan la puente por el costo completo y devolver una línea descartada antes del inicio avisa que quedó fuera de la puente (también en la
  bandeja). Migración `0046` de Libro de compras. Falta `contador-guatemala` (C-1 a C-3); quedan C-2, P-1 y P-2 como pasos propios.

- **2026-12-22, CT-INV-bc (pantallas de CT-INV-b).** Completar el soporte de un faltante aprobado, aviso y ayuda del costo de una
  obra en uso, cuentas que admiten «Otros ingresos» y la recuperación de costos, ayuda de `ajuste_de_lo_salido` y aviso de
  «sigue trabajando». Sin migraciones. Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-INV-bc: hecho».
- **2026-12-22, CT-INV-b (Contabilidad e Inventarios, servidor).** Reparto por salida de fletes, rebajas y recálculos, soporte
  posterior de un faltante, arrastre al cambiar el tipo del artículo, llave `recuperacion_de_costos` y puentes con el módulo
  apagado. El representante respondió B-P1 a B-P7. Quedan CT-INV-bc (pantallas) y CU-CT-c, que va **antes del primer
  cliente que use Cultivos, Inventarios y Contabilidad**. Detalle en `docs/modulos/diseno-contabilidad.md`.
- **2026-12-22, CT-ORI-c: correcciones de la revisión y respuesta del representante.** El alta de origen lleva su propio mensaje
  (P-1 = b); la excepción del costo posterior al corte exige además que no haya depreciación acumulada recogida (C-1, validada
  por `contador-guatemala`; C-2 sin cambios); pruebas de C-1 y de concurrencia. P-2, P-3 y P-4 (nueva) van en el paso nuevo
  **CT-ORI-f**, obligatorio antes del primer cliente. Detalle en `diseno-contabilidad.md`, «Respuesta del representante del
  usuario (2026-12-22): CT-ORI-c».
- **2026-12-22, CT-ORI-c hecho (servidor).** Programado el diseño de abajo, con las respuestas recomendadas de C-1 y C-2; faltan la
  validación de `contador-guatemala` y las respuestas del representante a P-1, P-2 y P-3. Detalle en `diseno-contabilidad.md`,
  «CT-ORI-c hecho».
- **2026-12-22, CT-ORI-c (no se deshace lo que recogió la apertura): diseño de datos.** Tres disparadores de Contabilidad sobre las bajas
  y los activos de Activos fijos (migración `0027`), sin tablas nuevas, que valen con Contabilidad apagada. Además, al rearmar la
  apertura se anula la reversa de una puesta en uso registrada tarde, que hoy descuadra. Falta la validación de
  `contador-guatemala`. Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI-c: diseño de datos (2026-12-22)».
- **2026-12-22, CXC-4 y CXC-4c (Ventas y cobros, servidor y pantallas).** Saldo a favor (aplicar, quitar y cruzar entre clases), devolución
  con su medio y quién recibe, diferencia menor al cobrar o desde la factura, y anular un cobro de oficina. Un cobro directo se anula o se
  devuelve con la autorización de otra persona; anular nunca cambia los saldos de fechas anteriores. Migraciones `0014` a `0016`. Al unir con
  CXC-3b, el saldo nuevo del recibo descuenta también lo perdonado. La devolución en efectivo desde un turno abierto pasa a **CXC-3b-R**.
  Detalle en `diseno-ventas-y-caja.md`, «CXC-4: decisiones» y «CXC-4c: pantallas».
- **2026-12-22, CT-ORI-ec hecho (cliente).** La pestaña Mejoras de Activos fijos muestra el exceso sobre el valor en libros, avisa al
  anular una nota de crédito y trae la ayuda de C-1 a C-4 y C-6; se agregó la prueba del texto del exceso en el reporte de movimientos.
  Falta probarlo en el navegador. Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI-ec hecho».
- **2026-12-22, CXC-7 (Ventas y cobros, servidor).** Reportes de cartera a una fecha de corte, con la columna «Clase» y Excel: antigüedad,
  saldos por cliente, estado de cuenta, documentos por vencer, cobros realizados, saldos a favor y castigos. La devolución ya no admite una
  fecha anterior al día en que su saldo quedó libre. Faltan las pantallas (CXC-7c). Detalle en `diseno-ventas-y-caja.md`, «CXC-7».
- **2026-12-22, CXC-7c (Ventas y cobros, cliente).** Pantallas de los siete reportes de cartera en la sección Reportes, con filtros,
  tarjetas en el celular, imprimir y «Exportar a Excel». Falta probarlas en el navegador. Detalle en `diseno-ventas-y-caja.md`, «CXC-7c: pantallas».
- **2026-12-22, revisión de CXC-7 y CXC-7c (Ventas y cobros).** Los reportes filtran por la clase del cargo pagado (con el par «Cruce de
  saldo» en el estado de cuenta), no ocultan saldos negativos, dicen sus filtros y lo excluido, y sale el octavo: anticipos con servicio
  vencido sin factura. Aplicar, cruzar o aplicar una nota ya no admite una fecha anterior a la liberación del dinero; índices completos por
  cargo (`0019`). Detalle en `diseno-ventas-y-caja.md`, «revisión de CXC-7 y CXC-7c».
- **2026-12-22, CXC-1s (bandeja «Por cobrar sin cartera»), correcciones de la revisión.** La anulación revierte solo lo no
  ingresado; lo ingresado cuenta desde el día en que entra; anular una factura cobrada deja el dinero a favor con su rastro;
  la bandeja dice lo que deja fuera y lo pagado con la cartera apagada, y se publica el evento del ingreso. Pasos nuevos antes
  del primer cliente: VYC-0Lb, CXC-1n y CXC-1d. Detalle en `diseno-ventas-y-caja.md`, «CXC-1s: Respuesta del representante».
- **2026-12-22, CT-ORI-d: respuesta del representante (P-1, P-2, C-1 a C-3 y desviaciones) y ajustes programados.** Los descartes y
  bienes de control cuentan como estén al armar la apertura, el aviso al devolver depende de cuándo se armó, la vista previa gana dos
  textos y la puente solo admite dos rubros. `contador-guatemala`: correcto con ajustes. Pasos nuevos: **CT-ORI-g** (la puente se salda
  sola) y **CT-ORI-h** (anular lo que recogió la apertura lleva partida), obligatorios antes del primer cliente; **AF-3d** e **INV-5d**
  (lista de lo descartado). Detalle en `docs/modulos/diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22):
  CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones».
- **2026-12-22, CT-ORI-d: prueba de la fecha de efecto y compras anteriores al inicio de la empresa (respuesta del representante).** Se agrega la
  prueba con la empresa y la contabilidad desde el mismo día. La compra anterior se capitalizará desde la bandeja (**AF-3d**) y al descartarla se
  preguntará la causa («Ya está en los saldos iniciales», propuesta, a la transitoria; o «Es un gasto»: **CT-ORI-g** e **INV-5d**). Lo hecho
  antes de armar la apertura no lleva partida solo si ella recogió la compra. Detalle en `docs/modulos/diseno-contabilidad.md`, «Respuesta del
  representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa».
- **2026-12-22, QA-R (tres errores viejos de las QA de Bancos, Cuentas por pagar y Multimoneda).** Bancos no ofrece en una nota
  ligada lo que otro módulo rechazaría (pregunta `bancos.movimientos_ligados` del mediador, que con
  `preguntarATodosLosInstalados` alcanza también a los módulos apagados); el tipo de cambio manual no acepta una compra mayor que la
  venta; y cheques caducos dice qué módulo emitió cada cheque. Sin migraciones.
- **2026-12-22, QA-R: correcciones de la revisión y respuesta del representante.** La pantalla tampoco ofrece «Editar» ni «Anular»
  en lo ligado y dice qué módulo lo tiene ligado y cómo salir; las listas aguantan más de 65,535 movimientos; la ficha del pago con
  nota ligada ya no dice «Cobrado» y el lote de caducos avisa lo que anula en otros módulos. Quedan **QA-R2** (antes del primer
  cliente) y **QA-R3**. Detalle en `docs/modulos/bancos.md`, «QA-R».
- **2026-12-22, QA-R: la nota que sigue marcada con todo anulado.** Con el módulo apagado la tarjeta ya no dice «se puede
  anular»: avisa una sola vez que sigue marcada y que se pida a soporte activarlo; las notas anuladas o revertidas no
  llevan esos avisos. Se suman a **QA-R2** los cheques y notas de un módulo no activo y los textos que mandan a activar un
  módulo. Detalle en `docs/modulos/bancos.md`, «Nota que sigue marcada».
- **2026-12-23, Cultivos: gasto de una compra emitida antes del inicio de la empresa (respuesta del representante, con `contador-guatemala` y
  `arquitecto-de-datos`).** Entra al ciclo con la fecha de efecto del Libro de compras y, si el ciclo trae saldo inicial, se pregunta si ya está
  contado ahí. Los pagos, labores y rentas de antes del inicio se rechazan por su fecha real. Pasos nuevos **CU-5f**, **CU-5g** (la partida del
  «Sí, ya está contado») y **CU-9d** (corregir el saldo inicial de un ciclo con cargos), antes del primer cliente que use Cultivos. Detalle al
  final de `docs/modulos/diseno-cultivos.md`.
- **2026-12-23, Ventas y cobros y Bancos: visto bueno del contador y de seguridad a las devoluciones de saldos.** Pasos nuevos **CXC-4d** (constancia
  firmada y conteo mensual) y **AB-8** (motivo al cambiar las aprobaciones de Bancos), antes del primer cliente. Queda una pregunta para el
  dueño. Detalle al final de `docs/modulos/diseno-ventas-y-caja.md`.
- **2026-12-23, Bancos AB-8 (servidor).** Las variables de aprobación de Bancos, el sobregiro, el estado de cuenta obligatorio y la fecha de las
  anulaciones son solo de la empresa, se cambian con motivo y su rastro es permanente. En el núcleo, el rastro de toda variable auditada guarda ahora el
  valor que regía (también el de omisión o el de otro nivel). Falta la pantalla. Detalle en `docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md`.
- **2026-12-23, Bancos AB-8 (cliente): paso completo.** La bandeja de Solicitudes muestra a quien puede aprobar el último cambio de cada control
  de las aprobaciones (abierto y en ámbar si alguno quedó desactivado). La pantalla de Configuración ya enviaba el motivo, también con el editor de
  niveles y al volver a heredar.
- **2026-12-23, Bancos AB-8: correcciones de la revisión y respuesta del representante.** Quien aprueba ve el último cambio que modificó lo que rige
  (volver a guardar lo mismo ya no lo tapa) y solo los de la empresa activa; los montos de los niveles se guardan sin ceros a la izquierda y en
  Configuración un doble clic no guarda dos veces. Paso nuevo **AB-9** (reducciones recientes de los controles de aprobación, con desde y hasta
  cuándo, quién y por qué), obligatorio antes del primer cliente. Pendientes: el aviso en Inicio y la separación por empresa de `core.auditoria` en la
  base. Detalle en `docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md`.
- **2026-12-23, Libro de ventas: en qué mes se resta la retención de IVA que le hacen al vendedor (dos dictámenes de `contador-guatemala` y respuesta del
  representante).** Con clientes privados la ley pide el mes de la factura (Decreto 20-2006, art. 8, leído en el Diario Oficial), no el de la constancia,
  como decía VC-P8; el Estado y el 5 % siguen en el de la constancia. El paso **LV-9** deja elegirlo por empresa y se programa sin esperar al dueño, a quien
  solo le queda el valor por omisión. Detalle al final de `docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md`.
- **2026-12-23, AUD-1: motivo al cambiar los controles (servidor y pantallas).** Las variables de control de Inventarios, Caja chica,
  Contabilidad y Libro de compras de la primera fila son `auditada`, solo del nivel empresa y con rastro permanente. Detalle y
  pendientes en `docs/modulos/diseno-ventas-y-caja.md`, «AUD-1: decisiones y pendientes». En pantalla, «Períodos» pide el motivo
  también al encender el bloqueo.
- **2026-12-23, pruebas y revisiones más rápidas.** (1) Las 1,136 pruebas que cargan la aplicación entera la toman ya empaquetada en un solo archivo
  (`pruebas-api/empaquetado/`): cargarla baja de decenas de segundos a unos 3. (2) Las demás no preparan bases de datos. (3) `vaciarTablas` reemplaza al `truncate`
  en cascada. (4) `probar:cola` y `revisar:rapido` siguen solos si pasan de 9 minutos y se retoman con el mismo comando. (5) La revisión rápida usa
  TypeScript 7 (`herramientas/tipos`) en el servidor: 12 segundos en lugar de hasta 3 minutos; al construir y en la revisión completa sigue mandando el 5.9.
- **2026-12-22, CT-INV-bc: correcciones de la revisión y respuesta del representante.** Los avisos del IVA del faltante tienen un
  texto para cada momento y hablan de la marca «Requiere factura»; la ventana del soporte avisa que no se puede corregir.
  Paso nuevo **INV-SF / INV-SFc** («Soporte y factura del faltante»), antes de la primera empresa en producción con
  Inventarios: recoge la factura del faltante emitida afuera, pendiente desde INV-9 e INV-9c. Detalle en
  `docs/modulos/diseno-contabilidad.md`, «CT-INV-bc: respuesta del representante (2026-12-22)».
- **2026-12-23 — CXC-6, segunda revisión: nace CXC-3f (cobro directo en «Cobrar»), que recoge el pendiente del «Cobro directo» de CXC-3c.** En CXC-6: «Solo retenciones» pide Libro de ventas, «Cobrar» avisa sin Bancos, una sola tabla de nombres de documentos y anular un cobro con retenciones sin Libro de ventas responde `libro_de_ventas_necesario` (`diseno-ventas-y-caja.md`, «segunda revisión de CXC-6»).

- **2026-12-22, CT-ORI-f (la carga inicial, los costos anulados y los módulos apagados frente a la apertura): diseño de datos.** Un disparador
  diferido de Contabilidad (`0028`) impide reabrir la carga inicial con la apertura armada y el módulo apagado; no se elimina un activo si un costo
  suyo se anuló en otra fecha; y la apertura no se cancela con un módulo apagado que tiene saldos en ella. Además, avisos cuando falta armarla.
  Sin tablas nuevas ni pantallas. Quedan P-5 a P-8 para el representante (P-5 a P-7 las ve antes `contador-guatemala`); ninguna frena el paso.
  Detalle en `docs/modulos/diseno-contabilidad.md`, «CT-ORI-f: diseño de datos (2026-12-22)».
- **2026-12-22, CT-ORI-f hecho (servidor).** Pasos 1 a 4 y 6 a 8 del diseño (migración `0028` de Contabilidad). El paso 5
  (P-5: la regla de los costos anulados al eliminar un saldo inicial y al anular una división) queda sin programar hasta
  que se responda; P-6 a P-8 se programaron como recomienda el diseño. Detalle en `docs/modulos/diseno-contabilidad.md`,
  «CT-ORI-f hecho».
- **2026-12-22, CT-ORI-f: respuesta del representante a P-5 a P-8.** P-5, P-6 y P-7 = a; P-8 aprobado con textos corregidos (el módulo se
  pide a soporte y las fechas van dd/mm/aaaa). No se elimina un saldo inicial ni se anula una división con un costo anulado en otra fecha.
  Tres pasos nuevos: **AF-3e** (fichas que quedan solo por su historial; antes del primer cliente con Activos fijos), **CT-ORI-i** (sin
  apertura armada no se imprime ningún libro en definitivo, y dos avisos de módulos apagados; antes del primer cliente en producción) y
  **CT-ORI-j** (salida de Inventarios a una obra anulada en otro mes; antes del primer cliente con Inventarios, Activos fijos y
  Contabilidad). Detalle en `docs/modulos/diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8».
- **2026-12-22, CT-ORI-f: paso 5 y textos programados (servidor).** Revisión de Opus corregida; sin migración nueva.
- **2026-12-23, CXC-7 (Ventas y cobros).** Unido con la base de CXC-6: los índices por cargo quedan en la migración `0019`. Sin filtros, el
  estado de cuenta y los cobros realizados ya no dicen «Fuera de los filtros: Q0.00»; el estado de cuenta usa los índices por cliente. `arquitecto-de-datos`
  confirmó los índices con 50,000 cargos. Detalle en `diseno-ventas-y-caja.md`, «CXC-7».
- **2026-12-23, CXC-7: la cuenta de apertura y la prescripción (respuesta del representante, con `contador-guatemala`).** Lo aplicado a la
  cuenta de apertura no es cobrado: «Cobros realizados» lo pone en su propia sección (y hoja de Excel) con su cifra. Para el aviso de
  prescripción solo cuenta el dinero que entregó el cliente, en la fecha del recibo (no la apertura, ni aplicar o cruzar un saldo), y los años
  admiten de 1 a 5. Sigue pendiente el dictamen de `arquitecto-de-datos` antes de unir. Detalle en `diseno-ventas-y-caja.md`.
- **2026-12-23 — VCJ-4j, hallazgos de la revisión:** el ajuste y la salida especial de una venta anulada se anulan desde Inventarios (segunda excepción a S-21) y nadie anula solo un ajuste que registró; nacen VCJ-4k e INV-PD. Detalle en `docs/modulos/diseno-ventas-y-caja.md`.
- **2026-12-23 — VCJ-4j, segunda revisión:** los avisos de la muestra y de la donación ya no citan la ley (en la venta anulada y en la pantalla de salidas especiales), la instrucción de Ventas pide la factura con base no menor que el costo, y quedan las pruebas de las partidas y de «con una corrección vigente no se anula». Las demás citas de la pantalla pasan a INV-SF. Detalle en `docs/modulos/diseno-ventas-y-caja.md`.
- **2026-12-23 — CU-JOR:** mientras no exista el enlace con Planilla (PL-11), la variable `cultivos.jornales.origen` no se lista ni se puede fijar (ofrecía «De Planilla» sin que nada la leyera) y un `planilla` ya guardado rige como «De Cultivos». La clave se conserva. Detalle en `docs/modulos/diseno-cultivos.md` §16.
- **2026-12-23 — Núcleo R-6, diseño corregido; nace R-7.** R-6 (que un tipo temporal no pueda correr código como el dueño de la base) queda listo para programar: toda función
  de disparador fija su ruta (dos migraciones cortas, `core` y `planilla`), el migrador se detiene si una función `security definer` está abierta a `public`, y nunca se
  restaura con `--no-privileges`. Paso nuevo **R-7**, obligatorio antes del primer cliente: el dueño de la base deja de ser superusuario y su credencial no llega a la app.
  Aparte, un paso pequeño para la prueba «el plan de R1» de Cuentas por pagar. Detalle en `docs/modulos/diseno-rls-de-core.md`, «Respuesta del representante del usuario
  (2026-12-23): R-6».
- **2026-12-23 — Núcleo R-6 programado.** La aplicación ya no puede crear tablas ni tipos temporales, el migrador deja en cada
  corrida toda ruta de función terminada en `pg_temp` (y se detiene, sin arrancar la app, si no puede) y una prueba de inventario
  nombra la función que no cumpla o cuyo permiso no esté declarado. Migraciones: `core/0042` y `planilla/0095`. Antes de unir:
  revisión de `seguridad` y suite completa (`docs/modulos/diseno-rls-de-core.md`, «R-6: lo programado»).
