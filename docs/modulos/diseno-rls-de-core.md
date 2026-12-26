# Diseño: defensa en profundidad para las tablas de `core` sin RLS

_Agente `arquitecto-de-datos`, 2026-11-18. Diseño corto pedido en `docs/DONDE-QUEDAMOS.md` («Pendiente de diseño
(seguridad, defensa en profundidad)»). No cambia reglas de producto: endurece la base para que un error de programación
no pueda mezclar cuentas. Preguntas al final (§9); se puede programar R-1 y R-2 con lo recomendado sin esperarlas._

## 0. Qué protege y qué no

- **Amenaza que cubre:** un error en el código de la aplicación (una consulta sin filtro, una `cuenta_id` equivocada, un
  `update` que arrastra columnas que no debía). Hoy `core.empresas` y otras 15 tablas dependen solo de que cada consulta
  filtre bien.
- **Lo que no cubre:** quien ejecuta SQL arbitrario como `arrancar_app` puede fijar `app.cuenta_id` a su gusto. Igual que
  la RLS de los módulos, esto es defensa contra errores, no contra una inyección de SQL (contra esa: consultas con
  parámetros, Drizzle, y que `arrancar_app` no tenga privilegios que no use).
- Por eso hay dos herramientas que se complementan: **privilegios** (lo que `arrancar_app` nunca debe hacer, ni con las
  variables bien puestas) y **RLS por cuenta** (lo que solo puede hacer dentro de la cuenta de la transacción).

## 1. Lo que hay hoy (revisado en el código y en la base de desarrollo, solo lectura)

**Tablas de `core` (19):** con RLS `archivos`, `auditoria`, `correlativos`; **sin RLS las otras 16**: `cuentas`,
`cuenta_modulos`, `empresas`, `empresa_usuarios`, `usuarios`, `sesiones`, `roles`, `rol_permisos`, `usuario_roles`,
`usuario_permisos`, `configuraciones`, `bitacora_superacceso`, `monedas`, `feriados`, `departamentos`, `municipios`.
Ninguna tiene disparadores. `relforcerowsecurity` está apagado en todas (el dueño es `arrancar`, superusuario).

**Privilegios:** `arrancar_app` tiene `select, insert, update, delete` sobre **las 19**, porque el migrador corre después de
cada módulo `grant select, insert, update, delete on all tables in schema <esquema>` (`core/base-datos/migrador.ts`,
`otorgarPermisosAplicacion`). **Consecuencia para este diseño:** un `revoke` dentro de una migración se deshace en la
siguiente corrida del migrador; las restricciones tienen que aplicarse **en el migrador, después del grant** (§3).

**Quién usa cada tabla y con qué conexión** (clave para saber si la RLS puede leer `app.cuenta_id`):

| Uso | Conexión | Variables `app.*` | Tablas |
|---|---|---|---|
| Inicio de sesión, cookie, cambio de empresa (`RepositorioSesionesDrizzle`, `EmpresasDeLaSesionDrizzle`) | `bd` directa | **ninguna** (aún no hay empresa activa) | `sesiones`, `usuarios`, `empresas`, `cuentas`, `empresa_usuarios`, `cuenta_modulos` |
| Permisos de la sesión (`PermisosDeUsuarioDrizzle`, `ConsultasRolesDrizzle`) | `bd` | ninguna | `roles`, `rol_permisos`, `usuario_roles`, `usuario_permisos` |
| Superacceso: lista de todas las empresas (`EmpresasDeLaSesionDrizzle.todas`) | `bd` | ninguna | `empresas`, `cuentas` |
| Soporte: cuentas (`ConsultasCuentasDrizzle`, `RepositorioCuentasDrizzle`), bitácora (`BitacoraDrizzle`) | `bd` | ninguna | `cuentas`, `cuenta_modulos`, `empresas`, `bitacora_superacceso`, `usuarios` |
| **Alta de cuenta** (`DarDeAltaCuenta` → `TransaccionDeAltaPostgres`) | transacción propia | **ninguna** | `cuentas`, `empresas`, `roles`, `rol_permisos`, `usuarios`, `empresa_usuarios`, `usuario_roles` |
| Configuración (`RepositorioConfiguracionesDrizzle`) | `bd` | ninguna | `configuraciones` |
| Usuarios de la cuenta (`ConsultasUsuariosDrizzle.listarDeCuenta`) | `bd` | ninguna | `usuarios`, `empresa_usuarios`, `empresas`, `usuario_roles`… |
| Empresas (registrar, editar, Excel), accesos de usuarios, roles, asignaciones | `UnidadDeTrabajo` | **sí** | `empresas`, `empresa_usuarios`, `roles`, `rol_permisos`, `usuario_roles`, `usuario_permisos`, `usuarios` |
| `ejecutarEnEmpresaNueva` (`exigirQueSeCreoAqui`) | punto de guardado de la UdT | sí (la cuenta del operador) | `empresas`, filtrando `id`, `cuenta_id = contexto.cuentaId` y `creado_en = now()` |
| Módulos (nombre y NIT en reportes, accesos, custodios) | `UnidadDeTrabajo` | sí | `empresas`, `empresa_usuarios`, `usuarios` (uniones) |
| Siembra (`sembrar.ts`) | `bd` (`arrancar_app`) | ninguna | `usuarios` (crea a `supergod` con `es_superacceso = true`) |
| ~20 andamios de pruebas (`escenario.soporte.ts`, `alcance-datos.soporte.ts`…) | `bd` (`arrancar_app`) | ninguna | `insert` en `cuentas`, `usuarios`, `empresas` |

**Escrituras reales de la aplicación** (lo que fija qué privilegios sobran):

| Tabla | insert | update (columnas) | delete |
|---|---|---|---|
| `empresas` | sí | `nombre, nit, direccion, telefono, correo, moneda_base, activa, actualizado_en, actualizado_por` | **nunca** |
| `cuentas` | sí (alta) | `nombre, activa, actualizado_en` | **nunca** |
| `cuenta_modulos` | sí | **nunca** | sí |
| `empresa_usuarios` | sí | **nunca** | sí |
| `usuarios` | sí | `correo, nombres, apellidos, hash_contrasena, activo, ultimo_acceso_en, actualizado_en` (el repositorio ya excluye `usuario` y `es_superacceso`) | **nunca** |
| `sesiones` | sí | `empresa_activa_id, expira_en` | sí |
| `roles` | sí | `nombre, descripcion, acceso_total, actualizado_en` | sí |
| `rol_permisos`, `usuario_roles`, `usuario_permisos` | sí | **nunca** | sí |
| `configuraciones` | sí | `valor, actualizado_por, actualizado_en` (upsert) | sí |
| `bitacora_superacceso` | sí | **nunca** | **nunca** |
| `feriados` | sí (soporte) | **nunca** | sí |
| `monedas`, `departamentos`, `municipios` | **nunca** (las siembra la migración) | **nunca** | **nunca** |
| `auditoria` (con RLS) | sí | nunca (RLS lo niega) | nunca (solo `core.depurar_auditoria`, `security definer`) |

**Hallazgos que el diseño debe respetar:**

1. **`usuarioDeLaCuenta` necesita ver todas las cuentas del usuario.** `RepositorioUsuariosDrizzle.cuentasDe` une
   `empresa_usuarios` con `empresas` sin filtro de cuenta y decide `soloEnEstaCuenta` (si el administrador puede cambiar
   nombre o contraseña de alguien que también trabaja en otra cuenta). Corre dentro de la unidad de trabajo: **si
   `core.empresas` filtrara la lectura por cuenta, `cuentasDe` siempre devolvería solo la cuenta actual** y un
   administrador podría cambiar la contraseña de un usuario compartido con otra cuenta. Cualquier RLS de lectura sobre
   `empresas` o `empresa_usuarios` exige antes una función `security definer` para esto (§5).
2. `exigirQueSeCreoAqui` filtra por `cuenta_id = contexto.cuentaId`, que es la misma `app.cuenta_id` de la transacción:
   **con RLS de lectura por cuenta sigue funcionando** (la empresa de otra cuenta tampoco se ve, que es lo que se quiere).
   El comentario que pide «una función `security definer` si algún día tiene RLS» sobra; la prueba
   «core.empresas no tiene seguridad por filas» se cambia por «una empresa de otra cuenta no es nueva» (§5).
3. Hoy un `update core.empresas set creado_en = now()` sobre una empresa vieja la haría pasar por «nueva» en
   `ejecutarEnEmpresaNueva`. Lo impide solo el código. Es el caso más delicado y lo cierra R-1.
4. El error `42501` se traduce siempre a `RecursoNoEncontrado` (`errores-de-postgres.ts`), sea RLS o privilegio negado.
   Un privilegio negado es siempre un error de programación: debe salir como fallo inesperado (500 y registro), no como
   un 404 silencioso que lo esconda (R-1).
5. La empresa inicial del alta queda hoy con `creado_por` nulo (la transacción del alta no fija `app.usuario_id`).

## 2. Opciones para `core.empresas`

| Opción | Qué es | A favor | En contra |
|---|---|---|---|
| A. Solo privilegios y disparador | Sin `delete`; `update` solo de las columnas editables; disparador que rechaza cambiar `id`, `cuenta_id`, `creado_en`, `creado_por` (también al dueño) | Ninguna consulta cambia; cierra el hallazgo 3 | No impide **insertar** con otra `cuenta_id` ni editar una empresa de otra cuenta |
| **B. A + RLS de escritura por cuenta** (lectura abierta) | Políticas `insert`/`update` con `cuenta_id = app.cuenta_id`; `select using (true)`; sin política de `delete` | Cierra insertar en otra cuenta y editar empresas ajenas; la sesión, el superacceso y soporte siguen leyendo igual; solo cambia el alta (fijar la cuenta) y los andamios de pruebas | La lectura entre cuentas sigue dependiendo del filtro de cada consulta |
| C. B + RLS de lectura por cuenta | `select` con `cuenta_id = app.cuenta_id`; lo que necesita ver todo pasa por funciones `security definer` | Un `join` olvidado en un módulo ya no puede mostrar nombre y NIT de otra cuenta | 5 funciones nuevas, 6 adaptadores que cambian, `ListarUsuarios` entra a una unidad de trabajo; hallazgo 1 obligatorio |

**Recomendación: B ahora (R-1 a R-3) y C como paso aparte (R-4), con revisión de `seguridad`.** B cierra todo lo que el
pendiente pide (insertar con otra cuenta, mover `cuenta_id`/`creado_en`, `delete`) con cambios chicos; C protege la
lectura, que es un riesgo menor (los módulos leen `core.empresas` dentro de la unidad de trabajo y casi siempre por el id
de la empresa activa) y cuesta más. Separarlas deja R-1 a R-3 sin riesgo para el inicio de sesión.

## 3. Privilegios: dónde viven y qué sobra (R-1)

**Opción elegida:** un mapa en TypeScript que el migrador aplica **en la misma consulta** que el `grant` (es atómica):
`core/base-datos/privilegios-restringidos.ts`, `RESTRICCIONES_DE_PRIVILEGIOS: Record<'<esquema>.<tabla>', { sin:
('insert'|'update'|'delete')[]; actualizarSolo?: readonly string[] }>`. Para cada entrada el migrador emite `revoke
<sin> on <tabla> from arrancar_app` y, si hay `actualizarSolo`, `revoke update on <tabla>` seguido de `grant update
(<columnas>) on <tabla>` (al quitar el `update` de la tabla, PostgreSQL quita también los de columna; así el orden es
idempotente). La alternativa (una función SQL `core.restringir_privilegios()` reemplazada en cada migración que agrega
una tabla) deja el historial en las migraciones pero obliga a reescribirla entera cada vez; el mapa es una sola fuente
que la prueba también lee. No necesita migración.

**Por qué no hay `actualizarSolo` en `insert`:** Drizzle escribe todas las columnas en el `insert` (con `default` las que
faltan) y PostgreSQL exige privilegio sobre cada columna nombrada aunque el valor sea `default`. Lo del `insert` se cuida
con RLS (§4) y con el disparador.

| Tabla | Quitar a `arrancar_app` | `update` solo de |
|---|---|---|
| `core.empresas` | `delete` | `nombre, nit, direccion, telefono, correo, moneda_base, activa, actualizado_en, actualizado_por` |
| `core.cuentas` | `delete` | `nombre, activa, actualizado_en` |
| `core.cuenta_modulos` | `update` | — |
| `core.empresa_usuarios` | `update` | — |
| `core.usuarios` | `delete` | `correo, nombres, apellidos, hash_contrasena, activo, ultimo_acceso_en, actualizado_en` (nunca `id`, `usuario`, `es_superacceso`, `creado_en`) |
| `core.sesiones` | — | `empresa_activa_id, expira_en` |
| `core.roles` | — | `nombre, descripcion, acceso_total, actualizado_en` (nunca `cuenta_id`) |
| `core.rol_permisos`, `core.usuario_roles`, `core.usuario_permisos` | `update` | — |
| `core.configuraciones` | — | `valor, actualizado_por, actualizado_en` (nunca `nivel`, `cuenta_id`, `empresa_id`, `clave`) |
| `core.bitacora_superacceso` | `update, delete` (solo crece, como la auditoría) | — |
| `core.auditoria` | `update, delete` (hoy lo niega la RLS; esto lo niega también sin RLS) | — |
| `core.feriados` | `update` | — |
| `core.departamentos`, `core.municipios` | `insert, update, delete` | — |
| `core.monedas` | `delete` (insertar y cambiar lo decide MM-1, que les da API) | — |
| `core.archivos`, `core.correlativos` | sin cambio | — |

Las tablas nuevas de EM-2 (`core.recursos_de_auditoria_permanente`: `insert, update, delete`), del correo y de
Multimoneda entran al mapa en su propio paso; la prueba de R-1 falla si una tabla de `core` no está clasificada.

**Disparador de `core.empresas`** (en la migración de R-1, `--custom`): `core.proteger_columnas_de_empresas()`,
`before update for each row`, `language plpgsql`, sin `security definer`: si `new.id`, `new.cuenta_id`, `new.creado_en` o
`new.creado_por` son `distinct from` los de `old`, `raise exception 'No se puede cambiar % de una empresa', <columna>
using errcode = 'check_violation', constraint = 'empresas_columnas_fijas'`. Corre también para el dueño: una migración de
datos que de verdad necesite mover una empresa tendría que desactivarlo a la vista (§9, P-2). Con el privilegio de
columna ya basta para `arrancar_app`; el disparador agrega el mensaje claro y cubre al dueño. Mismo disparador, misma
función genérica con la lista de columnas por argumento (`tg_argv`), para `core.roles` (`id`, `cuenta_id`, `creado_en`).

**Usuario de soporte** (P-3): disparador `core.proteger_superacceso()`, `before insert or update` en `core.usuarios`:
si `current_user = 'arrancar_app'` y `new.es_superacceso` (en `insert`, o en `update` con `old.es_superacceso` falso),
rechaza. Hoy el repositorio ya no actualiza esa columna (y el privilegio de columna lo impedirá), pero `insert` no tiene
privilegio por columna: sin este disparador, un error que cree un usuario con `es_superacceso = true` da acceso a todas
las cuentas. Exige que `sembrar.ts` cree a `supergod` con `DATABASE_URL_PROPIETARIO`.

**Errores** (hallazgo 4): `interpretarErrorDePostgres` traduce `42501` a `RecursoNoEncontrado` solo si el mensaje es de
política RLS (`new row violates row-level security policy…`); `permission denied for …` queda como error inesperado.

## 4. RLS de escritura por cuenta (R-3)

**Piezas nuevas en `core/base-datos/columnas.ts`** (junto a `politicaPorCuenta`):

- `politicasDeEscrituraPorCuenta()`: `leer_sin_filtro` (`for select using (true)`), `crear_en_la_cuenta` (`for insert
  with check (cuenta_id = <cuenta de la transacción>)`), `cambiar_en_la_cuenta` (`for update using (…) with check (…)`) y
  `borrar_en_la_cuenta` (`for delete using (…)`). Todas `to arrancar_app`.
- `politicasDeEscrituraPorCuentaDe(padre, llave)`: lo mismo para tablas sin `cuenta_id`, con la condición `exists (select
  1 from <padre> p where p.id = <llave> and p.cuenta_id = <cuenta de la transacción>)`. La subconsulta va a **otra**
  tabla (no hay recursión, a diferencia de las tablas de accesos), y su `select` está abierto (o filtrado por cuenta en
  R-4, que da el mismo resultado).

| Tabla | Políticas | Índice que la sirve | Notas |
|---|---|---|---|
| `core.empresas` | `politicasDeEscrituraPorCuenta()` | `empresas_cuenta_idx` (existe) | Sin política de `delete` (y sin privilegio): nadie borra empresas desde la aplicación |
| `core.empresa_usuarios` | `…De('core.empresas', 'empresa_id')` | PK de `empresas` | Un error que meta a un usuario en una empresa de otra cuenta le daría entrada a esa cuenta (`esMiembro`): es la escritura más peligrosa |
| `core.roles` | `politicasDeEscrituraPorCuenta()` | `roles_id_cuenta_unico` | |
| `core.rol_permisos` | `…De('core.roles', 'rol_id')` | PK de `roles` | |
| `core.usuario_roles` | `politicasDeEscrituraPorCuenta()` | PK `(cuenta_id, …)` | La llave compuesta ya ata el rol a la cuenta |
| `core.usuario_permisos` | `politicasDeEscrituraPorCuenta()` | PK `(cuenta_id, …)` | |

**Se quedan sin RLS** (se escriben o leen sin variables y el riesgo se cubre con privilegios): `cuentas` y
`cuenta_modulos` (solo soporte, por encima de las cuentas), `usuarios` (son de todo el servidor: el inicio de sesión busca
por nombre en todas), `sesiones` (se buscan por la huella del token antes de saber la empresa), `configuraciones` (se
escribe con `bd`; pasarla a la unidad de trabajo es otro paso, P-4), `bitacora_superacceso` (de soporte, solo crece),
`feriados`, `monedas`, `departamentos`, `municipios` (catálogos de la instalación). La prueba de R-1 deja escrito por qué.

**Lo que cambia en el código para que la RLS de escritura no rompa nada (R-2, antes que R-3):**

- **Alta de cuenta:** `TransaccionDeAltaPostgres.ejecutar` recibe la cuenta nueva (su id sale del dominio, `Cuenta.registrar`,
  antes de insertar) y el usuario de soporte, y fija `app.cuenta_id` y `app.usuario_id` (sin `app.empresa_id`) al abrir
  la transacción, con `fijarVariablesDeSeguridad` o una variante sin empresa. Arregla de paso el hallazgo 5 (`creado_por`
  de la empresa inicial). `sembrar --demo` pasa por el mismo caso de uso.
- **Andamios de pruebas:** los ~20 que insertan `cuentas`/`usuarios`/`empresas` con `bd` pasan a una pieza común
  (`core/base-datos/sembrado-de-prueba.soporte.ts`, por ejemplo `crearCuentasYEmpresas(...)`) que lo hace como dueño.
  Es mecánico; se puede hacer con `haiku`.
- `RegistrarEmpresa` y `ejecutarEnEmpresaNueva`: sin cambio de lógica (la empresa se inserta con la cuenta del operador,
  que es `app.cuenta_id`); se corrigen los comentarios que dicen «la tabla no tiene seguridad por filas».

## 5. RLS de lectura de `core.empresas` (R-4, opcional, P-1)

Política `leer_en_la_cuenta` (`for select using (cuenta_id = <cuenta de la transacción>)`) en lugar de `leer_sin_filtro`.
Lo que necesita ver más allá de la cuenta pasa por funciones `security definer` del dueño, `language sql stable`,
`set search_path = pg_catalog, core`, `revoke execute … from public` y `grant execute … to arrancar_app`, que devuelven
solo las columnas que el llamador usa hoy:

| Función | Reemplaza | Devuelve |
|---|---|---|
| `core.empresa_de_la_sesion(empresa uuid)` | `EmpresasDeLaSesionDrizzle.buscar` | `id, nombre, nit, cuenta_id, cuenta_nombre` |
| `core.empresas_del_usuario(usuario uuid)` | `disponiblesPara` y `esMiembro` (solo empresas y cuentas activas) | lo mismo, ordenado |
| `core.todas_las_empresas()` | `todas` (superacceso) | lo mismo |
| `core.pertenencia_del_usuario(usuario uuid, cuenta uuid)` | `RepositorioUsuariosDrizzle.cuentasDe` (hallazgo 1) | `en_la_cuenta boolean, otras_cuentas integer` (no revela cuáles) |
| `core.resumen_de_cuentas()` | `ConsultasCuentasDrizzle.listar` (conteo de empresas) | `cuenta_id, total_empresas` |
| `core.nombres_de_empresas(ids uuid[])` | unión de `BitacoraDrizzle.listar` | `id, nombre` |

Además, `ListarUsuarios` corre dentro de la unidad de trabajo del operador (hoy usa `bd`). Con eso, en `core.empresas`
ya no hay lectura del código fuera de RLS. La misma idea para `empresa_usuarios` **no** se recomienda: casi todos sus
lectores son de la sesión y ya irían por esas funciones; el riesgo restante es bajo.

## 6. Migración y datos existentes

- **Orden en el core:** EM-2 (`0024_auditoria_permanente`) → **esta** → correo (pasos 2 y 4) → Multimoneda (MM-1). Va
  pegada a EM-2 porque es corta y solo toca tablas que ya existen; el número es el siguiente libre al programar (`0025`
  si nada se adelanta). R-1 y R-3 tienen una migración cada uno (o una sola si se unen en el mismo paso); R-4, la suya.
- **R-1:** `bd:generar -w servidor -- core columnas_fijas_de_empresas --custom` (funciones y disparadores). Los privilegios
  no van en migración (§3).
- **R-3:** se generan desde los `*.tablas.ts` (`bd:generar -w servidor -- core rls_de_escritura_de_core`): drizzle-kit
  activa la RLS y crea las políticas.
- **Datos:** no hay que mover nada. La RLS y los disparadores no revisan filas existentes; las relaciones actuales ya son
  coherentes por construcción (llave compuesta de `usuario_roles`). Antes de desplegar R-3 en producción, consulta de
  control (solo lectura): `empresa_usuarios` cuyo usuario tenga `usuario_roles` en otra cuenta que la de la empresa no es
  un error (un usuario puede estar en varias cuentas); no hay invariante que verificar.
- **Llaves foráneas** desde los módulos hacia `core.empresas`: PostgreSQL las revisa sin RLS; el `on delete cascade` desde
  `core.cuentas` lo ejecuta el dueño (la baja de cliente). Nada cambia.
- Permisos de la aplicación, configuración, Excel y auditoría: **sin cambios** (no hay permisos ni variables nuevas; el
  Excel de Empresas pasa por `RegistrarEmpresa`; la bitácora de superacceso pasa a solo crecer, como la auditoría).

## 7. Pasos (un commit cada uno, con sus pruebas)

| Paso | Qué | Pruebas | Depende de |
|---|---|---|---|
| **R-1** (servidor, core) | Mapa `RESTRICCIONES_DE_PRIVILEGIOS` y su aplicación en `otorgarPermisosAplicacion`; migración `--custom` con `core.proteger_columnas()` en `empresas` y `roles` y `core.proteger_superacceso()` en `usuarios`; `sembrar.ts` crea a soporte como dueño; `42501` por privilegio ya no es 404 | `seguridad-de-core.prueba.ts`: cada tabla de `core` está en el mapa de lo esperado (RLS sí/no y privilegios de `arrancar_app` leídos de `information_schema.role_table_grants` y `column_privileges`), también tras migrar **dos veces**; como `arrancar_app`: `delete from core.empresas` → `42501`; `update … set cuenta_id`, `set creado_en = now()` → `42501`; editar nombre, nit, activa → bien; `update`/`delete` en `bitacora_superacceso` y `auditoria` → `42501`; `insert` en `departamentos` → `42501`; `insert` de usuario con `es_superacceso` → rechazo; como dueño: `update core.empresas set cuenta_id` → `empresas_columnas_fijas`; `ejecutarEnEmpresaNueva` sobre una empresa vieja sigue en `EmpresaNoEsNueva`; el error de privilegio llega como inesperado | EM-2.2 (por el número de migración) |
| **R-2** (servidor, core) | Alta de cuenta con `app.cuenta_id` y `app.usuario_id`; pieza común de sembrado como dueño en los andamios de pruebas | El alta deja `creado_por` = soporte en la empresa inicial; toda la batería pasa sin cambios de comportamiento | R-1 |
| **R-3** (servidor, core) | `politicasDeEscrituraPorCuenta` y `…De` en `columnas.ts`; políticas en `empresas`, `empresa_usuarios`, `roles`, `rol_permisos`, `usuario_roles`, `usuario_permisos`; migración generada; comentarios de `RegistrarEmpresa` y la unidad de trabajo | En una unidad de trabajo de la cuenta A: insertar empresa con cuenta B → rechazo RLS; `update` de una empresa de B → 0 filas; dar acceso a un usuario en una empresa de B → rechazo; quitarlo → 0 filas; crear rol en B, permiso a un rol de B, `usuario_roles`/`usuario_permisos` en B → rechazo; registrar empresa, Excel de Empresas, asignar empresas, roles y permisos en A → bien; inicio de sesión, cambio de empresa, superacceso y alta → bien (pruebas de API existentes) | R-2 |
| **R-4** (servidor, core; opcional) | Lectura por cuenta en `core.empresas`; las 6 funciones `security definer`; adaptadores de sesión, soporte, bitácora y `cuentasDe`; `ListarUsuarios` en la unidad de trabajo. **Revisión de `seguridad` antes de unirlo** | Leer `core.empresas` en una unidad de trabajo de A no muestra B; `usuarioDeLaCuenta` con un usuario compartido entre A y B sigue dando `soloEnEstaCuenta = false` (prueba que hoy no existe y protege el hallazgo 1); «una empresa de otra cuenta no es nueva» reemplaza a «core.empresas no tiene seguridad por filas»; funciones sin `execute` para `public` | R-3 |
| **R-5** (documentos) | `CLAUDE.md` (Multiempresa y seguridad: privilegios en el migrador, tablas de `core` con RLS de escritura), `docs/PLAN.md` (bitácora) y `docs/ARQUITECTURA.md` | — | R-3 (o R-4) |
| **R-6** (servidor, core; nuevo, 2026-12-23; **antes del primer cliente**; **hecho el 2026-12-23**, falta la revisión de `seguridad` del código y la suite completa antes de unir: «R-6: lo programado», al final) | Que nadie pueda correr código como el dueño de la base por medio de un tipo temporal. Lo demostró `seguridad` al revisar CXC-5: en una función `security definer` con `search_path = ''`, PostgreSQL busca los tipos primero en `pg_temp`; quien pueda ejecutar SQL como `arrancar_app` (inyección o credencial robada; por las rutas no se llega) crea un dominio `pg_temp.uuid` y su `check` corre como el dueño. (1) El migrador quita `temporary` a `public` en la base cada vez que corre, y la preparación de las bases de prueba lo hace en cada clon, porque ese privilegio no se copia de la plantilla. (2) Las funciones `security definer` quedan con `pg_temp` al final de su `search_path`, sin tocar migraciones ya escritas ni sumar una por módulo; el migrador se detiene si alguna da `execute` a `public`. (3) La prueba de inventario H-13 de la revisión del 2026-11-24 (VYC-S0 solo hizo la de las tablas): toda función `security definer` de los esquemas de la aplicación fija `search_path` terminado en `pg_temp`, no da `execute` a `public` y su permiso está declarado. (4) Dos migraciones cortas (`core` y `planilla`) fijan la ruta de los dos disparadores que no la tienen. **Diseñado y corregido el 2026-12-23** («R-6: diseño de datos», al final, con la respuesta del representante): la regla de la ruta alcanza también a las funciones corrientes que fijan su propio `search_path` y a **toda** función de disparador. Antes de unir: revisión de `seguridad` y suite completa | Como `arrancar_app`: `create temp table` y `create domain pg_temp.uuid` → `42501`, también en un clon y tras migrar dos veces; una función nueva que no cumpla hace fallar el inventario; lo que hoy usa tablas temporales (soporte de pruebas y Bancos `0011`) corre como el dueño | — |
| **R-7** (infraestructura; nuevo, 2026-12-23; **obligatorio antes del primer cliente**; **hecho el 2026-12-24**; los dos hallazgos de `seguridad` corregidos el 2026-12-26: «R-7: revisión de seguridad», al final, y `lista-primer-cliente-finca.md`, «Tanda 3: cómo quedó») | Que el dueño de la base no sea superusuario y que su credencial no llegue a la app: rol `arrancar_dueno`, migraciones en un servicio aparte de un solo uso, siembra de `supergod` fuera del proceso de la app y respaldo con el rol nuevo. Alcance completo en la respuesta del representante, al final («Paso nuevo R-7»). **Revisión de `seguridad` antes de unirlo** | Migrar desde cero con `arrancar_dueno`; restaurar un respaldo y migrarlo encima; `rolsuper` y `rolbypassrls` en falso; el respaldo sale completo; la app arranca sin `DATABASE_URL_PROPIETARIO` | R-6 |
| **SOP-1** (servidor, core y la clasificación de cada módulo; **hecho el 2026-12-23**, falta la revisión de `seguridad` del código y la parte de Ventas y cobros: «SOP-1: lo programado», al final) | Soporte consulta y configura, pero no registra, autoriza ni emite. Antes del primer cliente | Las del punto 10 de su diseño | — |
| **SOP-1b** (servidor, core, cuatro módulos y la pantalla de la bitácora; **hecho el 2026-12-24** salvo las dos variables de Planilla, falta la revisión de `seguridad` del código y la suite completa: «SOP-1b: lo programado», al final) | Rastro completo de soporte, variables auditadas y ficha anterior de las cuentas bancarias. Antes del primer cliente | Las de «SOP-1b: lo programado» | SOP-1 |
| **SOP-1c** (servidor, core, y las pantallas del cambio obligatorio, los avisos de la cuenta y la bitácora; **hecho el 2026-12-24**, falta la revisión de `seguridad` y la suite completa. Decisiones y pendientes: «SOP-1c: cierre del paso», al final) | Soporte no suplanta a nadie después del alta. Antes del primer cliente | «SOP-1c: lo programado» y «SOP-1c: cierre del paso» | SOP-1b |
| **SOP-1d** (servidor, core, las pantallas de Usuarios y Roles y los textos de CT-ORI-u; **hecho el 2026-12-24**, falta la revisión de `seguridad` y la suite completa: «SOP-1d: lo programado», al final) | Cierra lo que quedó de SOP-1c: la sesión abierta con la contraseña vieja, el tiempo del fin del alta, un tope a las escrituras de usuarios y que soporte no vea lo que se le va a negar. Antes del primer cliente | Las de «SOP-1d: lo programado» | SOP-1c |
| **SOP-1e** (servidor, core, cuatro rutas de accesos, y las pantallas de Usuarios, Bitácora y avisos; **hecho el 2026-12-24**, falta la revisión de `seguridad`, verlo en el navegador y la suite completa: «SOP-1e: lo programado», al final) | Cierra lo que se vio en pantalla y lo que quedó de la revisión de SOP-1d. Antes del primer cliente | Las de «SOP-1e: lo programado» | SOP-1d |

## 8. Convivencia con lo que está en curso

- **EM-2:** su tabla `core.recursos_de_auditoria_permanente` va al mapa de R-1 sin `insert, update, delete` para la
  aplicación (ya lo niega su RLS). Si R-1 se programa antes que EM-2.2 se une, la entrada se agrega en EM-2.2.
- **Correo y Multimoneda:** sus tablas nuevas de `core` tienen que entrar al mapa (la prueba lo obliga). MM-1 decide los
  privilegios de `core.monedas` (hoy solo se le quita `delete`).
- **Excel de Empresas y `ejecutarEnOtraEmpresa`:** trabajan dentro de la cuenta del operador; R-3 no los afecta.
- **Rendimiento:** las políticas leen `current_setting` y, en dos tablas, una subconsulta por la llave primaria; las
  escrituras de estas tablas son pocas.

## 9. Preguntas para el usuario

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| P-1 | ¿Hasta dónde llegamos con `core.empresas`? | (a) Solo privilegios y disparador (R-1); (b) además RLS de escritura por cuenta (R-1 a R-3); (c) además RLS de lectura con funciones `security definer` (R-4) | **(c) en dos tiempos:** R-1 a R-3 ya; R-4 después, con revisión de seguridad. (b) cierra todo lo pendiente; (c) protege también que un `join` olvidado muestre nombre y NIT de otra cuenta |
| P-2 | ¿Alguna vez se necesitará mover una empresa de una cuenta a otra (venta del negocio, unir dos suscriptores)? | (a) Nunca; (b) sí, por soporte, con un procedimiento propio | **(a) por ahora.** Si llega, es un procedimiento de soporte que corre como dueño, desactiva el disparador a la vista y deja auditoría en las dos cuentas; no se abre desde la aplicación |
| P-3 | ¿El usuario de soporte solo lo crea el dueño de la base (siembra con `DATABASE_URL_PROPIETARIO`)? | (a) Sí, y la aplicación nunca puede crear ni volver superacceso a nadie; (b) se deja como hoy | **(a)**: un superacceso creado por error ve todas las cuentas. Exige que en producción la siembra tenga la URL del dueño (ya la tiene el migrador) |
| P-4 | ¿`core.configuraciones` también lleva RLS (por cuenta y empresa, con el nivel instalación solo para soporte)? | (a) No por ahora: solo privilegios por columna; (b) sí, pasando el repositorio a la unidad de trabajo | **(a)**: el riesgo es menor (cada fila ya está atada a su nivel por un `check`) y (b) cambia la lectura de la configuración pública de la sesión, que hoy se hace sin empresa. Queda como pendiente |
| P-5 | ¿La bitácora de superacceso queda como la auditoría: solo crece, nunca se cambia ni se borra desde la aplicación? | (a) Sí; (b) se le define una conservación con depuración como la auditoría | **(a)** ahora; si después se quiere depurar, se hace con una función `security definer` como `core.depurar_auditoria` |

## Respuestas del usuario (2026-11-18)

Todas las recomendaciones: protección completa en dos tiempos (R-1 a R-3 ya; R-4, RLS de lectura por cuenta con funciones
`security definer`, después y con revisión de seguridad); una empresa **nunca** se mueve de cuenta por ahora (si hace falta,
procedimiento de soporte con el dueño de la base y auditoría en las dos cuentas); el superacceso **solo lo crea el dueño de
la base** (la siembra con `DATABASE_URL_PROPIETARIO`); `core.configuraciones` por ahora solo con privilegios por columna
(RLS pendiente); la bitácora de superacceso solo crece y la aplicación no la cambia ni la borra.

## R-6: diseño de datos (2026-12-23)

_Agente `arquitecto-de-datos`. Detalla la fila R-6 de §7 a partir del hallazgo H-1 de `seguridad` (revisión de CXC-5).
Comprobado en PostgreSQL 16 con una base propia del servidor de pruebas, migrada con `8bc953a0`. Sin tablas, columnas,
índices, políticas RLS, permisos de la aplicación, configuración, Excel, auditoría ni pantallas nuevas. Casi todo lo hace
el migrador, en cada corrida; además lleva **dos migraciones cortas**, una en `core` y otra en `planilla` (§3).
**Corregido el mismo día** con los dictámenes de `seguridad` (S-1 a S-3) y la respuesta del representante, al final._

### 1. Lo que hay hoy

| Dato | Valor |
|---|---|
| Funciones `security definer` | **168**, todas de `arrancar` (superusuario). 26 son de disparador y 142 no |
| Las que ya terminan en `pg_temp` | 9 (de `core`). A 159 les falta: 66 con `''` y 93 con esquemas propios (`pg_catalog, planilla`…) |
| `security definer` sin `search_path` | 0 |
| `security definer` con `execute` para `public` | 0 |
| Funciones **sin** `security definer` que fijan su propio `search_path` | **24, y ninguna termina en `pg_temp`** |
| Funciones de disparador que no fijan `search_path` | **2**, las dos corrientes: `core.correlativos_nunca_baja()` y `planilla.proteger_pago_de_recibo()` |
| Privilegio `temporary` | Lo tiene `public` en todas las bases (es lo que da PostgreSQL al crearlas) |
| Esquemas donde `arrancar_app` puede crear objetos | Ninguno |

**Hallazgo que amplía el paso.** Arreglar solo las `security definer` no alcanza. Una función corriente llamada desde una
`security definer` corre también como el dueño y, si fija su propia ruta sin `pg_temp`, esa ruta reemplaza a la segura de
quien la llamó. Demostrado con funciones de sonda y un dominio `pg_temp.uuid` creado como `arrancar_app`:

| Función llamada como `arrancar_app` | ¿El `check` del tipo falso corrió? |
|---|---|
| `security definer`, ruta `''` | **Sí, como `arrancar`** |
| `security definer`, ruta `pg_catalog, pg_temp` | No |
| La segunda, que llama a una corriente con ruta `pg_catalog` | **Sí, como `arrancar`** |
| La segunda, que llama a una corriente sin ruta propia | No (hereda la ruta segura) |
| Ninguna: `arrancar_app` borra una fila padre y la cascada dispara un `before delete` de la tabla hija, sin ruta o con ruta `pg_catalog` | **Sí, como `arrancar`** |
| Lo mismo, con el disparador en `pg_catalog, pg_temp` | No |

Por eso la regla vale para **toda función que fije `search_path`**, sea o no `security definer`: 192 funciones, de las que
el migrador cambia 183 la primera vez.

Las corrientes **sin** ruta propia pueden correr como el dueño por dos vías:

- **Llamadas desde una `security definer`:** heredan su ruta, que ya es segura. No se tocan.
- **Como disparadores de la tabla hija de una llave foránea** (S-1): PostgreSQL ejecuta la cascada (`on delete cascade`,
  `on delete set null`) como el dueño de esa tabla, y con ella sus disparadores `before`, aunque quien borre sea
  `arrancar_app`. Aquí la ruta heredada es la de la sesión, que busca los tipos primero en `pg_temp`.

Por eso **toda función de disparador fija su ruta**, sea o no `security definer`. Las dos que hoy no lo hacen están en
disparadores `before update` de `core.correlativos` y `planilla.pagos_de_recibos`, que ninguna cascada alcanza: se corrigen
para que una llave futura no abra la vía.

### 2. Decisiones

| # | Punto | Opciones | Decisión y por qué |
|---|---|---|---|
| D-1 | Quién arregla las funciones | (a) una migración por módulo; (b) el migrador, al final de cada corrida | **(b).** No choca con las ramas en curso y arregla también lo que ellas traigan. Un `create or replace` posterior vuelve a poner la ruta escrita en su migración, así que un arreglo de una sola vez no duraría |
| D-2 | Ruta que queda | (a) `pg_catalog, pg_temp` para todas; (b) la suya, con `pg_temp` al final | **(b).** Con (a) se romperían, al ejecutarse, las que nombran tablas sin esquema. La vacía pasa a `pg_catalog, pg_temp`: es equivalente, porque `pg_catalog` siempre se busca |
| D-3 | `security definer` sin `search_path` | (a) ponerle `pg_catalog, pg_temp`; (b) detenerse | **(b).** El migrador no sabe qué esquemas usa el cuerpo, y con (a) la función fallaría después, delante del usuario. Hoy no hay ninguna, tampoco en las ramas pendientes revisadas |
| D-4 | Qué funciones revisa el migrador | (a) solo las de los esquemas migrados; (b) todas, menos las del sistema y las de extensiones | **(b).** Una función del dueño en `public` o en `drizzle` es igual de peligrosa |
| D-5 | `temporary` | (a) `01-roles.sh`; (b) el migrador | **(b), al empezar cada corrida.** El script de inicio solo corre con el volumen vacío: no arregla una base existente ni una restaurada |
| D-6 | Permisos de ejecución | (a) que el migrador los aplique desde la declaración; (b) que la migración los dé y la prueba los compare | **(b).** Hoy están todos bien. Con (a) habría dos fuentes, y una firma declarada que aún no existe detendría el migrador |
| D-7 | Disparadores sin ruta (S-1) | (a) que el migrador se la ponga; (b) una migración corta en su módulo, y que el inventario lo exija | **(b)**, por lo mismo que D-3: el migrador no adivina la ruta. Lo vigila la prueba, no el migrador: `blindarFunciones` no se detiene por una corriente sin ruta |
| D-8 | `security definer` con `execute` para `public` (S-2) | (a) solo la prueba; (b) que el migrador lo quite; (c) que el migrador se detenga | **(c).** La prueba no ve una base de producción restaurada con `--no-privileges`. Quitarlo sin más dejaría a la aplicación sin los `grant` que también se perdieron, y eso fallaría delante del usuario |

Quitar `temporary` y ordenar la ruta son defensas independientes: cada una basta para detener el ataque demostrado.

### 3. Servidor: `core/base-datos/blindaje-de-funciones.ts` (nuevo)

`migrador.ts` solo gana dos llamadas dentro de `migrarModulos`: `quitarTablasTemporales(conexion)`, justo después de
conectar, y `blindarFunciones(conexion)`, al terminar el ciclo de los módulos. Van en archivo propio por los límites de
tamaño.

**`quitarTablasTemporales`.** Al principio, para que valga aunque después falle una migración:

1. Consulta `has_database_privilege('arrancar_app', current_database(), 'temporary')`. Si es falso, termina sin escribir
   (casi siempre; evita reescribir `pg_database` en cada archivo de pruebas).
2. `revoke temporary on database <current_database() citada> from public, arrancar_app`. Conserva `connect`.
3. Vuelve a consultar y, si aún lo tiene, se detiene. Hace falta porque, cuando quien migra no puede quitarlo, `revoke`
   solo da un aviso.

El dueño conserva el suyo: Bancos `0011` crea su tabla temporal en el migrador y sigue funcionando.

**`blindarFunciones`.** Lee las funciones, arregla en una sola consulta (atómica) las que puede y, si queda alguna que no
puede o que está abierta a `public`, se detiene nombrándolas todas:

```sql
select p.oid::regprocedure::text as funcion,
       (select substr(a, length('search_path=') + 1) from unnest(p.proconfig) a where a like 'search_path=%') as ruta,
       pg_has_role(p.proowner, 'usage') as "sePuedeCambiar",
       p.prosecdef and has_function_privilege('public', p.oid, 'execute') as "abiertaAPublic"
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname <> 'information_schema' and n.nspname !~ '^pg_' and p.prokind <> 'a'
   and not exists (select 1 from pg_depend d
                    where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
   and (p.prosecdef or exists (select 1 from unnest(p.proconfig) a where a like 'search_path=%'))
 order by 1;
-- esquemas en los que se puede confiar: existen y la aplicación no puede crear nada en ellos
select nspname as nombre from pg_namespace where not has_schema_privilege('arrancar_app', oid, 'create');
```

La ruta nueva la calcula una función pura, `rutaBlindada(ruta: string): string[]`: separa por comas, quita espacios y
comillas, descarta los elementos vacíos y todo `pg_temp`, pone `pg_catalog` si no quedó nada y agrega `pg_temp` al final.

| Ruta actual | Ruta que queda |
|---|---|
| `""` | `pg_catalog, pg_temp` |
| `pg_catalog` | `pg_catalog, pg_temp` |
| `pg_catalog, planilla` | `pg_catalog, planilla, pg_temp` |
| `pg_catalog, bancos, core` | `pg_catalog, bancos, core, pg_temp` |
| `core, pg_temp` | Sin cambio (`pg_catalog` se busca primero aunque no se nombre) |
| `pg_temp, core` | `core, pg_temp` |

Si `ruta.join(', ')` es igual a la actual no se emite nada: repetir no cambia nada. Si no, `alter routine <funcion> set
search_path = <elementos citados con pg.escapeIdentifier>;`. Se usa `alter routine` porque también sirve para
procedimientos. No toca `row_security`, el dueño, el cuerpo ni los permisos. Medido: 66 ms la primera vez (183 cambios) y
20 ms las siguientes.

**Cuándo se detiene.** Con un `Error` normal; `migrar.js` termina con error y el `CMD` del `Dockerfile` no arranca la app:

| Caso | Motivo en el mensaje |
|---|---|
| `security definer` sin `search_path` | «no fija search_path» |
| Un elemento de la ruta es `$user`, no existe o es un esquema donde `arrancar_app` puede crear | «su search_path nombra "<esquema>", que no existe o donde la aplicación puede crear objetos» |
| Hay que cambiarla y el usuario que migra no es su dueño | «es de otro dueño y no se puede cambiar» |
| `security definer` que da `execute` a `public`, también si es interna o de disparador | «la puede ejecutar cualquiera (public)» |

Una función con varios problemas sale una sola vez, con todos sus motivos separados por «; ».

> Hay funciones que el migrador no puede proteger:
> - `planilla.ejemplo(uuid)`: no fija search_path.
> - `planilla.otra(uuid)`: la puede ejecutar cualquiera (public).
>
> La ruta se corrige en una migración con `alter function … set search_path = pg_catalog, <esquemas que usa>, pg_temp`; el
> permiso, con `revoke execute on function … from public`. Si acaba de restaurar un respaldo con `--no-privileges` o `-x`,
> no las corrija a mano: restáurelo de nuevo sin esa opción, porque también faltan los demás permisos.

Las que sí se pueden arreglar quedan arregladas aunque otra lo detenga. Las migraciones ya aplicadas no se deshacen; la
corrección llega en una migración nueva y la siguiente corrida termina bien.

**Las dos migraciones cortas (S-1).** Se crean con `bd:generar … --custom`; hoy serían `core/0042` y `planilla/0095`. La de
Planilla choca de número con PL-8g y PL-CU: se renumera al unir la que llegue segunda. Cada una lleva solo su sentencia:

```sql
-- core: funciones_de_disparador_con_ruta
alter function core.correlativos_nunca_baja() set search_path = pg_catalog, pg_temp;
-- planilla: funciones_de_disparador_con_ruta
alter function planilla.proteger_pago_de_recibo() set search_path = pg_catalog, pg_temp;
```

Basta `pg_catalog`: sus cuerpos solo comparan `OLD` y `NEW`, sin nombrar tablas ni funciones de otro esquema. No cambian el
cuerpo, los disparadores ni los datos.

### 4. Permisos de ejecución declarados: `core/base-datos/ejecucion-de-funciones.ts` (nuevo)

Solo lo lee la prueba. Qué firma va en cada lista lo dice la «Regla para las firmas nuevas» de la respuesta del
representante; ante la duda, `FUNCIONES_INTERNAS`. Dos listas de firmas, tal como las escribe `oid::regprocedure::text`, en
orden alfabético (así dos ramas chocan menos):

- `FUNCIONES_DE_LA_APLICACION`: las `security definer` que ejecuta `arrancar_app` (hoy 134).
- `FUNCIONES_INTERNAS`: las que solo llaman otras funciones (hoy 8): `cultivos.anotar_ajuste_por_variacion`,
  `ciclo_con_movimientos`, `devolver_un_ajuste`, `diferencias_de_la_division`, `repartir_desde_variacion`,
  `repartir_en_divisiones`, `ve_la_localidad`, y `planilla.planilla_cerrada_de`.

Las `security definer` de disparador **no se declaran**: nadie las llama y su regla es fija, ni `public` ni `arrancar_app` las ejecutan (las 26
`security definer` de hoy cumplen). Por el límite de 200 líneas, las de Planilla y Cultivos van en `ejecucion-de-funciones-de-planilla.ts` y
`…-de-cultivos.ts`, junto a las `restricciones-de-*.ts`, y el archivo principal las une. Las listas iniciales salen de:

```sql
select p.oid::regprocedure::text as funcion, has_function_privilege('arrancar_app', p.oid, 'execute') as aplicacion
  from pg_proc p
 where p.prosecdef and p.prorettype <> 'trigger'::regtype and p.pronamespace <> 'pg_catalog'::regnamespace
 order by 2 desc, 1;
```

### 5. Bases de prueba

- **`preparar-bases-paralelas.ts`:** `crearBase` pasa a su propio archivo, `paralelo/crear-base.ts`, y agrega, junto al
  `grant connect`, `revoke temporary on database <base> from public`. Va aparte para que la prueba pueda importarla:
  importar `preparar-bases-paralelas.ts` desde una prueba cambiaría su `DATABASE_URL` por la del dueño y la plantilla. Un clon no hereda los privilegios de la base de su plantilla. Las bases conservadas de corridas
  anteriores no necesitan nada más: cada archivo que las usa las migra al empezar.
- **Tablas temporales en el código:** solo hay cuatro lugares y **los cuatro ya se conectan como el dueño**. No hay que
  pasar ninguno ni tocar lo que comprueban:

| Lugar | Conexión |
|---|---|
| `soporte/clonar-documentos.ts` | `DATABASE_URL_PROPIETARIO` |
| `soporte/volumen-de-reportes.ts` | `DATABASE_URL_PROPIETARIO` |
| `planilla-reportes-isr.api.prueba.ts` | `comoPropietario` |
| Bancos `0011` | El migrador |

- **Comprobado:** con las 183 funciones cambiadas y sin `temporary` en las tres bases de la corrida, pasaron 524 de 525
  pruebas en 50 archivos (núcleo, bitácora, Cultivos, Ventas y cobros, y las de Planilla, Inventarios, Contabilidad y
  reportes que usan estas funciones o tablas temporales). No se corrió la suite completa.
- **La que falla no es por este paso:** «el plan de R1» de `cuentas-por-pagar-reportes-rendimiento.api.prueba.ts` pasa en
  una base recién clonada y falla desde la segunda corrida en la misma base (PostgreSQL elige recorrer entera
  `aplicaciones_de_notas`). Se repitió tres veces en bases con el cambio y tres sin él, con el mismo resultado. Quien
  programe R-6 la verá fallar si reutiliza su prefijo: que la repita en una base recién creada. **Se arregla en un paso
  propio y pequeño, que no frena R-6:** `analizarTablasDelVolumen` (`soporte/volumen-de-reportes.ts`) hace `reindex table`
  de las tablas sembradas antes del `analyze`. Causa probable, sin confirmar en la prueba misma: el `vacuum` de
  `vaciarTablas` no encoge los índices. Se acepta con dos corridas seguidas en verde con el mismo prefijo.

### 6. Pruebas

**`blindaje-de-funciones.prueba.ts`.** Las funciones `security definer` de las pruebas 4 a 6 llevan su `revoke execute …
from public` al crearlas (salvo la que prueba ese caso); sin él, `blindarFunciones` se detiene por ese motivo.

1. `rutaBlindada`: cada fila de la tabla de §3, y aplicarla dos veces da lo mismo.
2. Con `temporary` devuelto a `public` y a `arrancar_app`, y comprobado que la aplicación puede crear objetos temporales,
   `migrarModulos` lo quita: `create temp table` y `create domain pg_temp.uuid` → `42501`, también al migrar otra vez, y
   `public` queda sin el privilegio.
3. En un clon: crear con `crearBase` la base `<base del worker>_clon` y, **sin migrarla**, comprobar que `public` no tiene
   `temporary` y que `arrancar_app` conserva `connect`; se borra en `finally`. Se crea sin plantilla: lo que se prueba es
   el privilegio, y clonar la del worker fallaría por tener conexiones abiertas.
4. Dentro de una transacción que se deshace, con funciones de prueba: `''` y `pg_catalog, core` quedan blindadas; una
   corriente con ruta propia, también; una segunda llamada no emite ningún `alter`; `row_security = off`, el dueño y
   los permisos (`proacl`) se conservan.
5. También en una transacción: una `security definer` sin ruta, una con `$user`, una con un esquema inexistente y
   una de disparador abierta a `public` hacen fallar `blindarFunciones`, y el mensaje nombra **las cuatro** con su motivo.
6. El ataque completo: el dueño devuelve `temporary` dentro de la prueba, `arrancar_app` crea el dominio con un `check` que
   anota `current_user`, y se prueban **tres variantes**: una `security definer` directa; una que llama a una corriente
   con ruta propia; y la cascada (`arrancar_app` borra una fila padre y la hija tiene un disparador `before delete`
   corriente con ruta `pg_catalog`). Las tres corren primero **sin blindar**, y el `check` debe anotar al dueño (si no, la
   prueba no demuestra nada); después de `blindarFunciones`, ninguna lo ejecuta. Cada intento usa una conexión nueva de
   `arrancar_app` y crea ahí su dominio, para no depender de lo que la sesión ya haya resuelto. Como intervienen varias
   conexiones, lo de la prueba va confirmado en un esquema propio; el `finally` borra ese esquema y vuelve a quitar el
   privilegio.

**`inventario-de-funciones.prueba.ts` (H-13).** Recorre `pg_proc` completo, sin filtrar por esquema; solo deja fuera las
funciones de extensiones y, en la regla de la ruta, las de `pg_catalog`. Una función `problemasDe(fila)` devuelve los
problemas y la prueba espera una lista vacía, de modo que el fallo muestra `<función>: <problema>`:

- toda `security definer` fija `search_path`, y toda ruta fijada termina en `pg_temp`, que aparece una sola vez;
- toda función de disparador (`prorettype = 'trigger'::regtype`), sea o no `security definer`, fija `search_path` terminado
  en `pg_temp` (S-1);
- ninguna `security definer` da `execute` a `public` ni a otro rol que no sea el dueño o `arrancar_app` (con `aclexplode`
  sobre `coalesce(proacl, acldefault('f', proowner))`, porque un `proacl` nulo significa abierta a `public`);
- toda `security definer` que no es de disparador está en **una** de las dos listas, y su permiso real coincide;
- ninguna `security definer` de disparador la ejecuta `arrancar_app` (las corrientes no entran: conservan el `execute` de
  `public`, como `core.correlativos_nunca_baja()`, y no se pueden llamar sueltas);
- las listas no nombran funciones que ya no existen.

Una prueba más comprueba que el inventario detecta: en una transacción que se deshace crea una función sin declarar, abierta
a `public` y sin ruta, y espera los tres problemas con su nombre; y una de disparador corriente sin ruta, y espera el suyo.

### 7. Producción e infraestructura

- **`infra/postgres/init/01-roles.sh`: no hace falta nada.** Entre ese script y la primera migración no existe ninguna
  función de la aplicación, y el migrador corre siempre antes que la app.
- **Restaurar un respaldo:** `pg_dump` sin `--create` no guarda los privilegios de la base, así que una base nueva vuelve a
  dar `temporary` a `public`. Se corrige sola con el migrador. Las rutas de las funciones sí van en el respaldo.
  - **Nunca con `--no-privileges` ni `-x`:** las funciones `security definer` quedarían abiertas a `public` y la aplicación
    perdería sus permisos de ejecución. El migrador se detiene y lo dice (§3); se restaura de nuevo sin esa opción.
  - **`arrancar_app` debe existir antes de restaurar;** si no, fallan los `grant` del respaldo.
  - **Después de restaurar, correr el migrador antes de abrir la app.** El contenedor `app` ya lo hace al arrancar.
- **Conexiones abiertas:** quitar el privilegio no borra lo que una sesión ya creó en su `pg_temp`. En un despliegue normal
  la app se detiene antes de migrar; si se corre `bd:migrar` con la app encendida, hay que reiniciarla.
- **Volver a la versión anterior:** no hay que deshacer nada; el código anterior funciona con las rutas nuevas.
- **Fuera de este paso, en R-7: que el dueño no sea `SUPERUSER`** (alcance en la respuesta del representante). Hoy, quien lograra correr código como el dueño controlaría todo
  el servidor de PostgreSQL. Comprobado en un contenedor desechable:
  - `arrancar` es el usuario con que nace el servidor: PostgreSQL no deja quitarle `SUPERUSER`, ni pasar sus objetos a otro
    con `reassign owned`. Hace falta un rol nuevo (p. ej. `arrancar_dueno`), una base suya y restaurar en ella con
    `pg_restore --no-owner --role=arrancar_dueno`; `DATABASE_URL_PROPIETARIO` pasa a ese rol.
  - Ese rol puede crear `pg_trgm` y `btree_gist` y conserva `temporary` por ser dueño de la base. Las funciones siguen
    leyendo sin RLS, porque ninguna tabla usa `force row level security`.
  - No puede usar `session_replication_role` (lo usan varias pruebas) ni `--disable-triggers` al restaurar solo datos: las
    pruebas y ese procedimiento seguirían con el superusuario.
  - Es **obligatorio antes del primer cliente**, cuando todavía no hay datos que mover.

### 8. Convivencia con las ramas en curso

- **Rutas:** las ramas revisadas traen `''`, `pg_catalog, planilla` o ya con `pg_temp`; el migrador las deja bien sin
  tocarlas. Ninguna trae una `security definer` ni un disparador
  sin ruta (vuelto a revisar el 2026-12-23, con las ramas sin unir).
- **Permisos:** cada función `security definer` nueva que no sea de disparador necesita su línea en §4. Las traen, al
  menos, PL-8g, PL-CU, CU-5de, CU-CT-c, CU-9d, CXC-5, VCJ-6 y QA-R2. Al unir la que llegue segunda, el inventario falla y
  dice la firma que falta: la agrega quien une, en el mismo commit de la unión, con la regla de la respuesta.
- **Pruebas existentes:** ninguna compara el `search_path` exacto. La que propone `seguridad` para CXC-5
  (`search_path=pg_catalog, pg_temp`) coincide con lo que deja el migrador.
- **Funciones nuevas:** se escriben ya con `pg_temp` al final; el migrador es la red, no la costumbre.

### 9. Orden de implementación

| Commit | Qué | Archivos |
|---|---|---|
| 1 | Quitar `temporary`, blindar las rutas y los clones, con sus pruebas | `blindaje-de-funciones.ts` y su prueba, `migrador.ts`, `paralelo/crear-base.ts`, `preparar-bases-paralelas.ts` |
| 2 | Ruta de los dos disparadores que no la fijan | Una migración `--custom` en `core` y otra en `planilla` |
| 3 | Permisos de ejecución declarados e inventario H-13 | `ejecucion-de-funciones*.ts`, `inventario-de-funciones.prueba.ts` |
| 4 | Documentos: regla en `CLAUDE.md` («Base de datos»), bitácora en `docs/PLAN.md` (la nota de restauración ya está), y la fila R-6 y H-13 (`diseno-ventas-y-caja.md`) como hechas | `docs/`, `CLAUDE.md` |

Antes de unirlo son obligatorias la revisión de `seguridad` (su lista está en la respuesta) y la suite completa del
coordinador. **Sin preguntas para el usuario:** no cambia nada que se vea ni ninguna decisión suya.

## Respuesta del representante del usuario (2026-12-23): R-6

Decidido en nombre del dueño, que puede cambiarlo después. **Nada se escala.** R-6 se programa ya, con las correcciones S-1 y S-2.

### Dictámenes

- **`seguridad`:** el diseño cierra el ataque de H-1 y se puede programar, con una corrección (S-1) y dos añadidos (S-2 y S-3). De acuerdo con D-1 a D-6 (D-6, con S-2). **No es el visto bueno para unir:** falta revisar el código.
  - **S-1 (media):** §1 dice que una función corriente sin ruta propia solo corre como el dueño dentro de una `security definer`. No es cierto: las cascadas de llaves foráneas también ejecutan como el dueño los disparadores `BEFORE` de la tabla hija. Demostrado con `on delete cascade` y `on delete set null`. Hoy los dos disparadores sin ruta no se alcanzan por esa vía.
  - **S-2 (baja):** una restauración con `--no-privileges` devuelve `execute` a `public`, y en producción nadie lo nota.
  - **S-3 (media):** el contenedor `app` recibe hoy la credencial del superusuario (`DATABASE_URL_PROPIETARIO`).
- **`arquitecto-de-datos`:** revisión de `seguridad` y suite completa, obligatorias. Las firmas se agregan al unir, y faltaba CU-9d. La prueba de R1 falla, probablemente, porque el `vacuum` de `vaciarTablas` no encoge los índices (visto en una tabla de sonda, no en la prueba misma). El dueño sin `SUPERUSER` es viable: comprobó la migración desde cero, la restauración y el `pg_dump` con `arrancar_dueno`.

Con estos dictámenes queda cumplida la consulta a los especialistas sobre el diseño. La revisión del código por `seguridad` sigue pendiente.

### Decisiones

| # | Punto | Decisión | Por qué |
|---|---|---|---|
| 1 | Revisión de `seguridad` y suite completa antes de unir | **Sí, las dos.** Sin ellas no se une | Si el migrador se detiene, la app no arranca, y R-6 cambia 183 funciones. El dueño ya pidió esa revisión para R-4 (2026-11-18) |
| 2 | S-1: funciones de disparador | **Toda función de disparador fija `search_path` terminado en `pg_temp`**, sea o no `security definer`; lo exige el inventario. `core.correlativos_nunca_baja()` y `planilla.proteger_pago_de_recibo()` se corrigen con `alter function … set search_path = pg_catalog, pg_temp`, en una migración corta de su módulo | Mismo criterio de D-3: el migrador no adivina la ruta de una función que no la fija |
| 3 | S-2: `execute` para `public` | `blindarFunciones` **se detiene** y nombra las `security definer` que lo den; no lo corrige | Es un control de acceso entre clientes. Respeta D-6: los permisos los sigue dando la migración |
| 4 | Firmas nuevas al unir ramas | Las agrega quien une, **en el mismo commit de la unión**. El inventario no se relaja ni se salta. **Predeterminado: `FUNCIONES_INTERNAS`** | Si está mal clasificada como interna, falla en pruebas; al revés, dejaría un permiso de más |
| 5 | «El plan de R1» de Cuentas por pagar | **Paso propio y pequeño:** `reindex table` de las tablas sembradas antes del `analyze`, en `soporte/volumen-de-reportes.ts`. No se quita la comprobación, no se toca `vaciarTablas` ni los índices de producción | Sigue vigilando lo mismo sin encarecer las demás pruebas. No frena R-6 |
| 6 | Dueño de la base sin `SUPERUSER`, con S-3 | **Paso R-7, obligatorio antes del primer cliente**, con revisión de `seguridad`. No bloquea R-6 | Hoy no hay datos de clientes que mover. R-6 cierra una vía; R-7 limita el daño de cualquier otra |

**Configurable:** nada por empresa ni por cuenta, ningún permiso asignable y ninguna variable para apagar el blindaje. Es el aislamiento entre clientes, no una elección de negocio, y es igual para todo rubro y régimen. Por instalación solo cambian las credenciales, en `infra/.env`.

### Cambios al diseño de R-6

1. **§1:** corregir la frase final. Las funciones corrientes sin ruta propia también corren como el dueño cuando son disparadores alcanzados por una cascada.
2. **Encabezado de R-6:** ya no es «sin migración». Lleva dos migraciones cortas, una en `core` y otra en `planilla`; si chocan de número con una rama en curso, se renumeran al unir.
3. **§3:** agregar a «Cuándo se detiene» el caso «da `execute` a `public`». Vale para toda `security definer`, incluidas las internas y las de disparador.
4. **§6, inventario:** toda función de disparador fija `search_path` terminado en `pg_temp`.
5. **§6, prueba 6:** con `temporary` devuelto, el ataque falla en **tres variantes**: directa, por una función corriente con ruta propia y por cascada.
6. **§7 y `docs/PLAN.md`:** nunca restaurar con `--no-privileges` ni `-x`; después de restaurar, correr el migrador antes de abrir la app.
7. **§8:** sumar CU-9d a las ramas que traen funciones nuevas.

### Lo que `seguridad` comprueba antes de unir R-6

1. `create temp table` y `create domain pg_temp.uuid` dan `42501` como `arrancar_app`: en una base migrada, tras migrar dos veces y en un clon sin migrar, partiendo de una base que sí tenía el privilegio.
2. Cada defensa detiene el ataque por separado: sin `temporary`, y con `temporary` devuelto pero con la ruta blindada (las tres variantes).
3. El migrador termina con error, y la app no arranca, si no pudo quitar `temporary` o si queda una función que no puede proteger.
4. `alter routine` no cambia `row_security`, el dueño ni los permisos.
5. El inventario detecta una función mala creada a propósito.

### Regla para las firmas nuevas

Una función pasa a `FUNCIONES_DE_LA_APLICACION` solo si el código del servidor la llama directamente y cumple todo esto:

- La empresa o la cuenta salen de `app.empresa_id` o `app.cuenta_id`, nunca solo de un parámetro; sin la variable no devuelve ni cambia nada.
- Filtra por empresa en cada unión y devuelve las columnas mínimas.
- El `revoke execute … from public` y el `grant` van en la misma migración que la crea.
- Una prueba comprueba que lo de otra empresa responde igual que lo inexistente.

Las excepciones entre cuentas o empresas (sesión, soporte, bitácora) se anotan con su motivo junto a la firma. Las internas no dan `execute` a `arrancar_app`. Si `seguridad` ya revisó la función en su paso, quien une agrega la línea; si no, `seguridad` la revisa antes de unir. Ramas conocidas: PL-8g, PL-CU, CU-5de, CU-CT-c, CU-9d, CXC-5, VCJ-6 y QA-R2. La lista definitiva es la que diga el inventario al unir.

### Paso nuevo R-7 (infraestructura; obligatorio antes del primer cliente)

- **Rol `arrancar_dueno`:** `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION`, con contraseña propia en `infra/.env`, dueño de la base y de sus objetos. En una instalación nueva lo crea `01-roles.sh` antes de la primera migración; una base con tablas se restaura con `pg_restore --no-owner --role=arrancar_dueno`, con `arrancar_app` ya creado.
- **Superusuario:** solo para crear el servidor, emergencias y pruebas. Su contraseña no llega al contenedor `app`. `session_replication_role` no se concede en producción.
- **Migraciones en un servicio aparte de un solo uso.** La app arranca solo si ese servicio terminó bien, y su proceso recibe solo `DATABASE_URL`. Hay que comprobar que arranca sin `DATABASE_URL_PROPIETARIO`: no se ha probado.
- **Siembra de `supergod`:** con la credencial del dueño y fuera del proceso de la app. Mantiene la respuesta del usuario del 2026-11-18: el superacceso solo lo crea el dueño de la base.
- **Respaldo:** pasa a `arrancar_dueno` y se comprueba que sale completo. No se activa `force row level security` sin rediseñar las funciones.
- **Para aceptarlo:** una comprobación repetible que migre desde cero con el dueño común; restaurar un respaldo y migrarlo encima, de punta a punta; `rolsuper` y `rolbypassrls` en falso; y el procedimiento de restauración actualizado en `docs/PLAN.md`, incluida la restauración de solo datos, cuyo `--disable-triggers` sigue pidiendo superusuario.

### Orden

1. R-6: programar, revisión de `seguridad`, suite completa y unir.
2. Agregar las firmas en cada unión posterior.
3. Arreglo de la prueba de R1, en cualquier momento, confirmado con dos corridas seguidas con el mismo prefijo. Mientras tanto, si falla en una base reutilizada, se repite en una recién creada antes de culpar a R-6.
4. R-7, antes del primer cliente. Agregar su fila a la tabla de §7 y anotarlo en `docs/DONDE-QUEDAMOS.md` y `docs/PLAN.md`.

**Para informar al dueño, sin que tenga que decidir:** R-7 entra en la lista de «obligatorio antes del primer cliente».

## R-6: lo programado (2026-12-23)

Hecho según el diseño de datos: `core/base-datos/blindaje-de-funciones.ts` (llamado por el migrador), `paralelo/crear-base.ts`,
las migraciones `core/0042` y `planilla/0095`, los permisos declarados (`ejecucion-de-funciones*.ts`: 142 de la aplicación y 9
internas) y las pruebas `blindaje-de-funciones.prueba.ts` e `inventario-de-funciones.prueba.ts` (H-13).

Decisiones al programar:

- `blindarFunciones` devuelve cuántas funciones cambió (así se prueba que repetirlo no emite ningún `alter`), y la regla de cada
  función es la pura `revisarFuncion`.
- La prueba del clon borra `<base del worker>_clon` **antes** de crearla (`drop database if exists … with (force)`):
  `bd:limpiar-pruebas` no reconoce ese nombre y una corrida cortada lo dejaría.
- La prueba del ataque comprueba además que el migrador se detiene si no puede quitar `temporary` o cambiar una función ajena.
- La prueba de que el migrador quita `temporary` parte de una base que sí lo tiene (lo devuelve a `public` y a
  `arrancar_app`): antes partía de un clon que ya nacía sin él y no fallaba aunque `migrarModulos` dejara de llamar a
  `quitarTablasTemporales`. Comprobado al corregirla: con esa llamada quitada por un momento, la prueba falla
  (`create temp table` no da `42501`); restaurada, pasa.
- Tablas temporales: no hubo que cambiar ninguna prueba; los tres lugares del soporte y de ISR ya corren como el dueño.
- `infra/postgres/init/01-roles.sh`: sin cambios (§7 del diseño de datos). El dueño sin `SUPERUSER` queda en R-7.

Pendiente:

- Revisión de `seguridad` del código (lista en la respuesta del representante) y suite completa, antes de unir.
- **Regla para `CLAUDE.md`** («Base de datos»): hecha el 2026-12-23, autorizada por el dueño.
- Al unir ramas con funciones `security definer` nuevas, quien une agrega su firma en el mismo commit (el inventario la nombra).
- R-7 y el arreglo de «el plan de R1» de Cuentas por pagar (aquí pasó, en bases recién creadas).

## Respuesta del representante del usuario (2026-12-23): R-6, prueba de que el migrador quita `temporary`

Decidido en nombre del dueño, que puede cambiarlo después. **Nada se escala.** Complementa la respuesta anterior de R-6 y no cambia ninguna de sus decisiones.

### Hallazgo

Ninguna prueba falla si `migrarModulos` deja de llamar a `quitarTablasTemporales` (`core/base-datos/migrador.ts`). La prueba «arrancar_app no crea tablas ni tipos temporales, tampoco tras migrar dos veces» parte de una base que ya nació sin el privilegio, porque `paralelo/crear-base.ts` lo quita al crearla. En producción solo lo quita el migrador.

### Dictamen

- **`seguridad`:** confirma el hallazgo, con gravedad **media**. Falta una prueba; no es una vulnerabilidad actual. El código es correcto: quita el privilegio a `public` y a `arrancar_app`, comprueba el resultado y se detiene si no pudo. No es alta porque la segunda defensa (`pg_temp` al final de `search_path`) sigue activa y tiene pruebas propias. Acepta el arreglo propuesto, con las precisiones de abajo, y no tiene preguntas para el usuario.

Con este dictamen queda cumplida la consulta a `seguridad` **sobre este hallazgo**. **No es el visto bueno para unir R-6:** siguen pendientes su revisión completa del código (los cinco puntos de «Lo que `seguridad` comprueba antes de unir R-6») y la suite completa del coordinador.

### Decisiones

| # | Punto | Decisión | Por qué |
|---|---|---|---|
| 1 | Cuándo se corrige | **En R-6, antes de unir.** No se abre otro paso | El punto (1) de R-6 es justamente quitar `temporary`, y ya se había decidido comprobar cada defensa por separado |
| 2 | Cómo se corrige | La prueba devuelve el privilegio, comprueba que el ataque es posible y exige que **el migrador** lo quite (abajo) | Sin ese control previo, la prueba puede pasar sin demostrar nada |
| 3 | Cómo se da por cerrado | Quien programa quita por un momento la llamada de `migrarModulos`, confirma que la prueba falla, la restaura y lo anota en «R-6: lo programado» | Es la única forma de saber que la prueba vigila lo que dice |
| 4 | `infra/postgres/init/01-roles.sh` | **Sin cambios** | Solo corre al crear el servidor; no cubre una base restaurada (D-5) |

### Lo que debe hacer la prueba

En `blindaje-de-funciones.prueba.ts`, grupo «objetos temporales»:

1. Como dueño, `grant temporary on database <base> to public, arrancar_app`: son dos permisos distintos y el `revoke` debe quitar los dos.
2. Comprobar que `arrancar_app` **sí** puede crear la tabla y el dominio temporales.
3. Correr `migrarModulos`, sin llamar antes a `quitarTablasTemporales` por separado, y exigir `42501` en los dos intentos.
4. Migrar otra vez **sin** devolver el privilegio y exigir lo mismo.
5. Comprobar que `public` quedó sin `temporary`, para que ningún otro rol lo herede.
6. En un `finally`, quitar el privilegio pase lo que pase, para no dejarlo en la base del worker. Aquí sí se puede llamar a `quitarTablasTemporales`, porque ya se comprobó el resultado.
7. Usar una conexión nueva de `arrancar_app` por intento (`comoAplicacion`).

Se conservan las demás pruebas del grupo: la del clon sin migrar y la de detenerse si no se puede quitar el privilegio.

### Predeterminado y configurable

- **Predeterminado:** `public` y `arrancar_app` sin `temporary` en toda base. El migrador lo revisa en cada corrida y, si no puede quitarlo, se detiene y la app no arranca.
- **Configurable:** nada por empresa, cuenta ni instalación, y ninguna variable para apagarlo. Es el aislamiento entre clientes, no una elección de negocio, y es igual para todo rubro y régimen.

### Cambios al diseño de R-6

1. **§6, prueba 2:** queda así: «Con `temporary` devuelto a `public` y a `arrancar_app`, y comprobado que la aplicación puede crear objetos temporales, `migrarModulos` lo quita: `create temp table` y `create domain pg_temp.uuid` → `42501`, también al migrar otra vez, y `public` queda sin el privilegio».
2. **«Lo que `seguridad` comprueba antes de unir R-6», punto 1:** agregar «partiendo de una base que sí tenía el privilegio».
3. **«R-6: lo programado»:** anotar el arreglo y el resultado de quitar la llamada por un momento.

### Orden

1. Corregir la prueba y cerrarla como dice la decisión 3.
2. Revisión completa del código por `seguridad`.
3. Suite completa del coordinador y unir.

## SOP-1: diseño (2026-12-23)

Soporte (el superacceso) consulta y configura, pero no registra, aprueba, autoriza ni emite lo que mueve dinero o mercadería. Sale del punto 33 de VCJ-8 y de la fila SOP-1 de `diseno-ventas-y-caja.md`, con el inventario de `seguridad`. **Ajustado el mismo día** con los dos dictámenes y la respuesta del representante (al final); el punto 14 dice qué cambió y qué se descartó.

**Resumen**

- La regla vive en `proteger()`: un guardia nuevo mira a soporte en toda escritura (lo que no es GET) y **niega por omisión**.
- Cada módulo clasifica sus permisos en un archivo propio. Una prueba falla si un permiso o una ruta queda sin clasificar.
- **SOP-1 no lleva migraciones ni toca datos.** Son tres commits. El cliente no cambia.
- **Es una barrera parcial hasta SOP-1c:** soporte todavía puede crear un usuario, o cambiar la contraseña de uno, y operar con él. **SOP-1b y SOP-1c bloquean al primer cliente.**
- Cuentas por pagar: `documentos.autorizar` queda abierto hasta que el dueño responda. Cerrarlo es mover dos palabras y ajustar una prueba.
- La siembra, las pruebas que llaman casos de uso y la configuración inicial siguen funcionando.

### 1. Lo que hay hoy (medido en el código)

Se armó la aplicación de `149e7080` en una copia desechable, sin base de datos, y se listaron sus rutas y permisos.

| Dato | Cantidad |
|---|---|
| Permisos declarados | 850 |
| Rutas de escritura | 861 |
| … con permiso en `proteger` | 827 |
| … con módulo y sin permiso (el permiso se revisa después) | 9 |
| … solo de soporte (`soloSuperacceso`) | 20 |
| … de la sesión y de archivos | 5 |

`ResolutorDeAcceso` da a soporte todos los permisos y `GuardiaPermiso` no lo distingue. Lo confirmado del dictamen: H-1 (la cadena registrar, autorizar y pagar), H-4 y las relecturas casuales de permisos.

**Precisiones al dictamen, tras leer el código:**

| Punto | Lo que hay | Efecto en el diseño |
|---|---|---|
| Saldos iniciales | Las rutas actuales de Bancos y las de Cuentas por pagar, Ventas y cobros, Planilla, Inventarios y Activos fijos ya rechazan crear, corregir y eliminar con la carga cerrada | No hace falta que el guardia pregunte por la carga: basta dejar abiertos esos permisos. La excepción son las heredadas de Bancos, abajo |
| `bancos.saldos-iniciales.anular` | Funciona también con la carga **cerrada** y crea el movimiento inverso | Se cierra: es un movimiento |
| `POST /bancos/saldos-iniciales` y `PUT` y `DELETE /bancos/saldos-iniciales/global/:movimientoId` (heredadas, `saldos-globales.rutas.ts`) | Ninguna mira si la carga está cerrada. Con ella cerrada, soporte podía poner, cambiar o quitar el saldo de una cuenta | Se cierran a soporte con `'nunca'`. El cliente ya no las usa: guarda con `PUT /bancos/saldos-iniciales/:cuentaBancariaId`, que sí exige la carga abierta |
| `cobros/apertura` y `pagos/apertura` | Las dos rebajan un saldo sin dinero y siguen funcionando con la carga cerrada | Se cierran |
| Saldo inicial de un ciclo de Cultivos | Sí exige la carga abierta. Soporte ya no puede hoy, por una relectura casual | Se cierra a propósito: no cambia el resultado y el mensaje pasa a ser claro |
| `inventarios.metodo-de-costeo.elegir` | Sin método elegido no se carga ningún saldo inicial de inventario | Queda abierto, aunque el dictamen lo cerraba. `cambiar` sí se cierra |
| `planilla.cuadrillas.editar` | Con `tarifaDesde`, `EditarCuadrilla` lleva la tarifa nueva a las jornadas ya hechas | Se cierra: cambia lo que se debe |
| `POST /contabilidad/periodos/:ejercicio/:mes/regenerar` | Usa `contabilidad.hechos.reprocesar`, pero anula las partidas automáticas del mes y las rehace con los enlaces de hoy | Se cierra la ruta con `'nunca'`; el permiso sigue abierto para `hechos/reprocesar`, que no anula nada |
| `bancos.cuentas-bancarias.editar` | Solo se audita el cambio de estado y el de moneda; cambiar el número o el banco no guarda el valor anterior | Se cierra. En SOP-1b se audita todo cambio de datos |
| Cuentas bancarias de proveedores | Las tablas de Terceros no guardan ninguna | No hay nada que cerrar. Las de trabajadores van con `trabajadores.*`, que se cierra |

### 2. Reglas exactas

**Quién:** todo usuario con `es_superacceso`, aunque sea miembro de la empresa o tenga un rol en la cuenta. **Cuándo:** en cualquier método distinto de GET y HEAD. La marca `'nunca'` rechaza en todos los métodos, también GET y HEAD.

| Clase del permiso | Cómo se declara | Soporte al escribir |
|---|---|---|
| **Consulta** | Sola: la clave termina en `.ver` o `.exportar` | Pasa |
| **Configura** | En la lista del módulo | Pasa |
| **Solo de la empresa** | En la lista del módulo | 403 `superacceso_no_opera` |
| **Sin clasificar** | — | 403 igual, y la prueba falla |

1. **Orden de los guardias:** sesión → superacceso → empresa → módulo → **soporte** → permiso. Un módulo apagado responde como hoy.
2. **Escritura con módulo y sin permiso:** se rechaza, salvo que la ruta diga lo contrario. Cubre 8 de las 9: pagar en Cuentas por pagar, solicitar y cancelar en Bancos y cinco de Ventas y cobros.
3. **Varios permisos en una ruta:** basta que uno sea solo de la empresa para rechazar.
4. **Permisos secundarios:** en una escritura permitida, el guardia deja en `contexto.permisos` los de consulta, los de configuración y, si la ruta lleva `'consulta'` o `'configura'`, **el permiso que esa misma guardia declara**; sin esto, `GuardiaPermiso` la rechazaría después. Así `documentos.autorizar-propios` (si se cierra), `bancos.solicitudes.aprobar` y cualquier otro que se lea del contexto cuentan como ausentes. Se arma un `Set` nuevo; el original no se modifica. En un GET no se quita nada: muchas pantallas leen con el permiso de escribir.
   - **Rutas con dos `proteger`:** cada uno vuelve a validar la sesión y rehace el contexto, así que cada uno recorta. La marca va en **los dos**; si no, el segundo rechaza. Es el caso de las dos `posibles-duplicados`.
   - **Prohibido** un `proteger()` sin permiso después de otro en una escritura: devolvería los permisos completos. Lo impide la prueba 10.2.
5. **Rutas sin permiso ni módulo** (sesión, contraseña propia, `POST /archivos`) y las de `soloSuperacceso`: no llevan este guardia.
6. **Mensaje:** «Soporte consulta y configura, pero no registra ni autoriza operaciones: debe hacerlo un usuario de la empresa.» Familia `AccesoDenegado`, 403.
7. **Sin interruptor.** Lo controlaría el mismo a quien limita (criterio del punto 32).

8. **Lo que el guardia no ve** se resuelve en su caso de uso (punto 7): el concepto de Bancos que no pide aprobación y la autoaprobación al apagar funciones de Ventas y cobros.

**Excepciones, escritas en la ruta** (opción nueva `soporte` de `proteger`; 19 rutas):

| Valor | Efecto | Rutas |
|---|---|---|
| `'consulta'` | Pasa: es un POST que solo calcula | 10: `bancos/notas/sugerir-concepto`, `bancos/cheques/sugerir-concepto`, `libro-de-compras/documentos/calcular`, `libro-de-compras/dte-recibidos/vista-previa` (siempre deshace), `cuentas-por-cobrar/lotes-vencidos/venta`, `…/entrega` y `…/descarga`, `cultivos/ciclos/:id/cierre/propuesta`, `planilla/jornadas-de-cuadrilla/:id/posibles-duplicados` y `planilla/dias-de-cuadrilla/posibles-duplicados` |
| `'configura'` | Pasa | 4: `PUT bancos/saldos-iniciales/:cuentaBancariaId` (no declara permiso; revisa crear o editar) y tres de la chequera, que dejan lista la impresión: `PATCH bancos/chequeras/:chequeraId/formato`, `POST …/probado` y `POST …/adoptar` |
| `'nunca'` | Rechaza siempre | 5: `GET planilla/pagos/:id/archivo-de-banca` (es el instrumento de pago, con las cuentas completas), las tres heredadas de saldo inicial de Bancos y `POST contabilidad/periodos/:ejercicio/:mes/regenerar` |

Se leyó el caso de uso de las diez y ninguno guarda (la vista previa crea y deshace; `cierre/propuesta` lo dice en su documentación). No se siguió cada dependencia hasta el SQL: quien programa lo confirma antes de poner la marca. `importar?ensayo=true` no se exceptúa: comparte ruta con el importar real.

**Resultado:** antes de estos ajustes se midieron 487 escrituras rechazadas y 374 permitidas, de 861. Con ellos suben las rechazadas. **Medido al programar (2026-12-23):** de las 866 escrituras (con las dos marcas de la revisión y las rutas de CXC-DG-B), soporte recibe 403 en 514 y pasa en 352 (con la marca 20 de R-6).

### 3. Clasificación de los 850 permisos

262 son de consulta, 263 configuran y 325 son solo de la empresa (mientras D-1 no se responda). La tabla da los que **configuran**; el resto que no termina en `.ver` ni `.exportar` es solo de la empresa. «CRUD» es crear, editar, eliminar e importar.

| Módulo | Consulta / configura / empresa | Configura |
|---|---|---|
| Núcleo | 4 / 14 / 0 | Todos: `usuarios`, `roles`, `correos`, `correo.servidor`, `configuracion` |
| Empresas | 11 / 23 / 2 | `empresas` (crear, editar, importar), `empresas.nit.corregir`, `tipos-de-localidad`, `departamentos` e `inmuebles` (CRUD), `localidades` (CRUD, asignar, ver-todas), `carga-inicial.ver-cierres` |
| Terceros | 4 / 12 / 0 | Todos |
| Bancos | 31 / 18 / 22 | `bancos` (crear, editar, importar), `cuentas-bancarias` y `chequeras` (crear, importar), `saldos-iniciales` y `conceptos` (CRUD), `formatos-de-cheque` (crear, editar, eliminar) |
| Libro de compras | 14 / 10 / 12 | `conceptos-de-gasto` y `combustibles` (crear, editar, importar), `vigencias-de-combustible` (CRUD) |
| Cuentas por pagar | 14 / 8 / 26 | `saldos-iniciales` (CRUD), `avisos-de-pago.configurar`, `condiciones.importar` y, **mientras responde el dueño**, `documentos.autorizar` y `documentos.autorizar-propios` |
| Caja chica | 3 / 2 / 17 | `fondos.asignar`, `fondos.ver-todos` |
| Cuentas por liquidar | 3 / 0 / 7 | — |
| Activos fijos | 10 / 8 / 24 | `clases` y `saldos-iniciales` (CRUD) |
| Inventarios | 21 / 26 / 30 | `unidades`, `categorias`, `articulos` y `saldos-iniciales` (CRUD), `bodegas` (CRUD, asignar, ver-todas), `metodo-de-costeo.elegir`, `autorizaciones-del-libro` (crear, editar, eliminar) |
| Multimoneda | 4 / 0 / 0 | — |
| Parcelas | 9 / 13 / 7 | `tipos-de-parcela` y `parcelas` (CRUD), `mediciones` (crear, anular), `usos` (crear, eliminar, importar) |
| Libro de ventas | 8 / 4 / 13 | `conceptos-de-ingreso` (CRUD) |
| Contabilidad | 11 / 7 / 14 | `cuentas` (CRUD), `enlaces` (editar, importar), `hechos.reprocesar` |
| Ventas y cobros | 29 / 39 / 53 | `cajas` (CRUD, asignar, ver-todas), `medios-de-pago`, `conceptos-de-caja` y `saldos-iniciales` (CRUD), `productos` (CRUD, vender-sin-control), `menus` (crear, editar, eliminar), `formas` (crear, editar, eliminar, configurar-control), `numeraciones` (crear, editar, eliminar, fijar-inicio), `controles.configurar`, `funciones.configurar`, `arqueos.ver-esperado`, `reportes-de-ventas` (ver-control, ver-faltantes-por-persona) |
| Ganadería | 28 / 19 / 37 | `fierros`, `razas` y `productos-sanitarios` (CRUD), `lotes` (crear, eliminar, importar), `establecimientos` (crear, editar, eliminar), `potreros.editar` |
| Cultivos | 24 / 25 / 23 | `rubros`, `tipos-de-labor`, `jornaleros`, `cultivos` y `plantaciones` (CRUD), `ciclos` (crear, eliminar, importar), `datos-de-insumos` (editar, importar) |
| Planilla | 34 / 35 / 38 | `datos-patronales.editar`, `conceptos` (CRUD, ajustar-afectaciones), `fiestas-locales`, `asuetos-de-empresa` y `puestos` (CRUD), `cuadrillas` (crear, eliminar, importar), `grupos-de-pago` (CRUD, asignar, ver-todos), `labores` (crear, editar, eliminar), `saldos-iniciales` (CRUD), `parametros.gestionar` |

- **Criterio para lo que no mueve dinero de forma directa** (pesajes, leche, reproducción, sanidad): también es de la empresa. Es la operación del día, no configuración; además, un parto da de alta un animal. Por eso se cierran `ganaderia.lotes.editar` (mueve animales) y `cultivos.ciclos.editar` (registra la siembra y lleva el presupuesto).
- **Aceptado a propósito:** `parcelas.usos.*` queda abierto, aunque abre y cierra períodos de uso. Es parte de dejar cargada la finca y no mueve dinero.
- **`contabilidad.hechos.reprocesar` queda abierto a propósito:** contabiliza lo que la empresa ya registró y quedó pendiente o con error.
- **Configuración inicial:** soporte puede dar de alta la cuenta, la empresa y sus usuarios, encender módulos, y cargar catálogos y saldos iniciales. Cerrar la carga, iniciar la contabilidad, registrar trabajadores e importar el hato lo hace el propietario, que existe desde el alta: `darDeAltaCuenta` lo exige.
- **Lo que no usan las rutas** (`ventas.importar`, `dte.*`, `regularizaciones.*`) ya queda clasificado como solo de la empresa.

### 4. Dónde vive

**Opciones**

| Opción | A favor | En contra |
|---|---|---|
| A. Un campo `soporte` en cada permiso | Todo en la misma línea | 588 líneas cambiadas en más de 30 archivos, que tocan varias ramas; muchos salen de funciones que arman permisos |
| **B. Una lista por módulo, en archivo nuevo (recomendada)** | Archivos nuevos, sin conflictos; se lee de una vez qué puede soporte; mover una palabra cambia la regla | Hay que mirar dos archivos al agregar un permiso; la prueba lo recuerda |
| C. Quitar los permisos en `ResolutorDeAcceso` | Una sola línea | Rompe las consultas que usan el permiso de escribir y el mostrador (punto 32) |
| D. Revisar en los casos de uso | Cubre llamadas sin HTTP | Es una regla por caso de uso; rompe las pruebas que siembran con `esSuperacceso: true`; el mediador ya arma operadores sin esa marca |
| E. Política en la base de datos | Última defensa | La regla es por acción, no por fila: habría que partir políticas en decenas de tablas. Se aplaza |

```ts
// core/modulos-sistema/definicion-modulo.ts
/** Acciones por recurso, con la clave completa del recurso: `{ 'bancos.conceptos': ['crear', 'editar'] }`. */
export type AccionesPorRecurso = Readonly<Record<string, readonly string[]>>;

export interface PermisosDeSoporte {
  configura: AccionesPorRecurso;
  soloEmpresa: AccionesPorRecurso;
}
// en DefinicionModulo:
permisosDeSoporte?: PermisosDeSoporte;

// core/compartido/http/guardias.ts, en OpcionesProteccion:
soporte?: 'consulta' | 'configura' | 'nunca';
```

- **Al arrancar** (`verificarDeclaracion`): falla si la lista nombra un permiso que el módulo no declara, uno que termina en `.ver` o `.exportar`, o uno repetido en las dos.
- **Lo que falta clasificar no detiene el arranque:** se niega a soporte y lo señala la prueba. Así un olvido nunca afecta a la empresa.
- **`RegistroModulos.soportePuede(permiso)`** responde sí o no; el mapa se arma una vez.
- **`proteccionDe(manejador)`** devuelve las opciones con que se armó una guardia (un `WeakMap` en `guardias.ts`). Solo lo usa la prueba que recorre las rutas.

### 5. Datos y migraciones

**SOP-1: ninguna.** No cambian tablas, RLS, índices, privilegios, roles guardados ni permisos asignados. Lo que soporte haya registrado antes se conserva con su autor.

| Paso | Migración | Número siguiente hoy |
|---|---|---|
| SOP-1 | Ninguna | — |
| SOP-1b, rastro | Ninguna: `core.bitacora_superacceso` ya tiene `accion`, `detalle`, `empresa_id` y `direccion_ip` | — |
| SOP-1b, variables | `insert` de `<módulo>.configuracion` en `core.recursos_de_auditoria_permanente`, solo donde falta. Bancos, Planilla, Inventarios y los libros de compras y de ventas ya lo tienen | Cuentas por pagar `0020`, Cuentas por liquidar `0004`, Activos fijos `0020` |
| SOP-1c | `core.usuarios.debe_cambiar_contrasena boolean not null default false` y `core.cuentas.alta_terminada_en timestamptz` nula (punto 12) | Core `0046` (columnas y llave de la bitácora) y `0047` (cuentas existentes y disparador) |

Quien une confirma el número contra la rama de integración.

### 6. Cuentas por pagar: listo para las dos respuestas

Está acordado que «Quien registra no autoriza, salvo Propietario y superacceso» (`cuentas-por-pagar.md`). Cambiarlo es del dueño.

| Respuesta | Cambio en `cuentas-por-pagar/permisos-de-soporte.ts` | Resultado |
|---|---|---|
| **Sin respuesta, o c) «sigue igual»** | Ninguno: las dos acciones están en `configura` | Soporte autoriza lo propio y lo ajeno, pero no registra, no paga y no anula |
| **a) «No autoriza» (recomendada)** | `autorizar` y `autorizar-propios` pasan a `soloEmpresa`; se corrige la decisión acordada | 403 `superacceso_no_opera` |
| b) «Solo lo ajeno» | Solo `autorizar-propios` pasa a `soloEmpresa` | Autoriza lo ajeno; lo propio responde como a quien no tiene ese permiso |

La cadena de H-1 ya queda cortada en los tres casos, porque registrar y pagar se cierran. El Propietario conserva su excepción.

### 7. Las reglas que ya existen

- **`superacceso_no_vende` y `superacceso_no_aprueba`** se conservan en sus casos de uso como segunda defensa, con sus pruebas unitarias. Por HTTP responde antes el guardia, así que el código que ve la pantalla pasa a ser `superacceso_no_opera`. El punto 32 cambia en eso; ningún archivo del cliente usa esos códigos.
- **Conciliaciones (H-4):** se quita la excepción de `Conciliacion.autorizar`. Quien elabora no autoriza, sea quien sea. `QuienAutoriza` deja de llevar `esSuperacceso`.
- **Rechazar solicitudes de Bancos:** usa `solicitudes.aprobar`, así que se cierra, como pedía A-7. `puedeRechazar`, `puedeCancelar` y `puedeRegistrarReferencia` responden `false` a soporte para no ofrecer el botón.
- **Conceptos de Bancos (Q-A9):** decidir si un concepto pide aprobación exige `solicitudes.aprobar`, que el recorte le quita a soporte. Al crear con `pideAprobacion: false`, o al cambiar ese valor en cualquier sentido, `exigirQuienAprueba` responde a soporte con `superacceso_no_opera` y «Decidir si un concepto pide aprobación le toca a un usuario de la empresa». A los demás les responde como hoy. Lo demás del concepto sí lo edita.
- **Funciones de Ventas y cobros:** `PUT /cuentas-por-cobrar/funciones` sigue abierta. En `PreparadorDeAutorizacion.resolver`, si quien pide es soporte y el resultado sería `autoaprobada`, se rechaza con `autorizacion_requerida`. El conteo queda a nombre de soporte (`contadoPor`), pero siempre autorizado por alguien de la empresa.
- **Separación de funciones de los abonos (Planilla):** no exime a soporte y se conserva como segunda defensa.
- **Relecturas casuales (H-6):** no se tocan; el guardia responde antes con un mensaje claro.

### 8. Archivos que cambian

| Archivo (`servidor/src/modulos/`) | Cambio |
|---|---|
| `core/modulos-sistema/definicion-modulo.ts` | Los dos tipos y `permisosDeSoporte` |
| `core/modulos-sistema/permisos-de-soporte.ts` (nuevo) | Clasificar una clave y validar las listas |
| `core/modulos-sistema/declaracion-de-modulos.ts`, `registro-modulos.ts` | Validar al arrancar; `soportePuede` |
| `core/compartido/http/guardias.ts` | Opción `soporte`, `GuardiaDeSoporte`, `proteccionDe` (si pasa de 200 líneas, el guardia va en archivo aparte) |
| `core/compartido/aplicacion/errores.ts` | `SuperaccesoNoOpera` |
| `<módulo>/permisos-de-soporte.ts` (17 nuevos: todos menos Multimoneda, que solo consulta) y una línea en cada `modulo.ts` | La clasificación del punto 3 |
| Archivos de rutas de Bancos, Libro de compras, Ventas y cobros, Cultivos, Planilla y Contabilidad | Las 19 marcas del punto 2 (nuevos frente al primer diseño: `saldos-globales.rutas.ts`, `chequeras.rutas.ts` y `periodos.rutas.ts`) |
| `bancos/dominio/conciliacion.ts`, `autorizar-conciliacion.ts`, `acciones-de-solicitud.ts`, `rechazar-solicitud.ts` (comentario) | Punto 7 |
| `bancos/aplicacion/casos-uso/conceptos/cambio-de-aprobacion.ts` y quienes lo llaman | Mensaje y código para soporte |
| `cuentas-por-cobrar/aplicacion/funciones/preparador-de-autorizacion.ts` | Soporte nunca queda como autoaprobado |
| `pruebas-api/soporte-no-opera.api.prueba.ts` y `core/modulos-sistema/permisos-de-soporte.prueba.ts` (nuevos) | Punto 10 |

El generador no cambia: al crear un recurso, la prueba nombra los permisos que faltan por clasificar.

### 9. Commits de SOP-1, en orden

1. **Núcleo: la regla y la clasificación.** Tipos, validación, guardia, las 17 listas, las 19 marcas, las pruebas de los puntos 10.1 a 10.4 y el ajuste de las cuatro pruebas de API del punto 10.5. Va junto: sin las listas, el guardia negaría también configurar.
2. **Soporte no se autoriza a sí mismo.** En Bancos: conciliación, botones de la solicitud y conceptos sin aprobación. En Ventas y cobros: apagar funciones. Con sus pruebas.
3. **Documentos:** bitácora de `PLAN.md`; `CLAUDE.md` («Multiempresa y seguridad»: un permiso nuevo se clasifica en `permisos-de-soporte.ts`); puntos 32 y 33 y fila SOP-1 de `diseno-ventas-y-caja.md`; `DONDE-QUEDAMOS.md`.

### 10. Pruebas

**1. Clasificación (unitaria, recorre `definicionesModulos`).** Todo permiso que no termine en `.ver` ni `.exportar` está en una de las dos listas, y solo en una. Con un permiso inventado `bancos.prueba.crear`, falla y lo nombra.

**2. Rutas (registra las de todos los módulos en un Fastify, como `planilla-montos-contrato.api.prueba.ts`).** Compara contra listas exactas, no contra totales, para que las ramas en curso no la rompan:
- las 19 rutas con marca `soporte`, cada una con su valor;
- las 5 sin permiso, módulo ni `soloSuperacceso`;
- las 3 escrituras con solo permisos `.ver`: `POST cuentas-por-pagar/contrasenas/:id/impresiones`, `POST cultivos/catalogos/aviso-de-ganado` y `POST planilla/conceptos/probar-formula`.

Una ruta nueva de esas clases falla hasta que alguien la decida. Además, en toda ruta con varios `proteger`: si uno lleva marca, la llevan todos con el mismo valor; y ninguna escritura tiene después de otro un `proteger()` sin permiso.

**3. Guardia (unitaria).** Soporte: GET pasa con permiso de la empresa; POST configura pasa; POST de la empresa, POST sin clasificar y POST con módulo y sin permiso dan `superacceso_no_opera`; `'nunca'` rechaza un GET; dos permisos con uno de la empresa se rechaza; `'nunca'` rechaza también un HEAD; en una escritura permitida `contexto.permisos` no trae `bancos.solicitudes.aprobar`, y el `Set` original queda igual; con `'configura'` y un permiso de la empresa pasa y conserva solo ese; con dos `proteger` seguidos el recorte se mantiene hasta el final. Un usuario de la empresa: todo como hoy. Módulo apagado: su mensaje de siempre.

**4. API, con cifras.** En cada caso, soporte recibe 403 con el código exacto y no quedan filas nuevas; después el propietario envía **el mismo cuerpo** y pasa.

| Módulo | Caso | Tras soporte | Tras el propietario |
|---|---|---|---|
| Cuentas por pagar (H-1) | Factura de Q1,120.00; la cuenta del banco tiene Q5,000.00 | Registrar el documento: 403, 0 documentos. Lo registra el propietario; soporte lo autoriza (sigue abierto) y paga: 403, saldo Q5,000.00 y deuda Q1,120.00 | Saldo Q3,880.00 y deuda Q0.00 |
| Bancos | Nota de débito de Q250.00 sobre Q5,000.00 | Q5,000.00 | Q4,750.00 |
| Bancos | Rechazar una solicitud de Q250.00 | Sigue `solicitada` | `rechazada` (otra persona) |
| Ventas y cobros | Abrir turno con fondo de Q200.00 | 0 turnos | 1 turno, Q200.00 |
| Caja chica | Fondo de Q1,000.00 | 0 fondos | 1 fondo |
| Contabilidad | Partida manual de Q500.00 al debe y al haber | 0 partidas | 1 partida |
| Inventarios | Entrada de 10 unidades a Q12.50 | Existencia 0 | 10 unidades, Q125.00 |
| Planilla | Descuento programado de Q100.00; `GET archivo-de-banca` de un pago | 0 descuentos; 403 sin archivo | 1 descuento; 200 |
| Bancos, carga cerrada | Saldo inicial heredado: `POST` de Q50,000.00 en una cuenta nueva; `PUT` y `DELETE` sobre uno de Q5,000.00 | 403 en las tres; la nueva sigue en Q0.00 y la otra en Q5,000.00 | No se compara: la limpieza de esas rutas va aparte (punto 14) |
| Bancos | Cambiar el número de una cuenta; inactivar una chequera | Mismo número; sigue activa | Número nuevo; inactiva |
| Planilla | Cuadrilla con 20 jornadas de una persona a Q100.00; tarifa Q150.00 con `tarifaDesde` del primer día | Siguen en Q100.00: Q2,000.00 | Q150.00: Q3,000.00 |
| Contabilidad | `regenerar` un mes abierto, después de cambiar un enlace | Las mismas partidas vigentes, con sus ids | Las anteriores anuladas y otras nuevas |
| Ganadería y Cultivos | Agregar un animal a un lote; registrar la siembra de un ciclo | 0 cambios | Cambia |
| Activos fijos y Ganadería | Venta de un activo y de un animal: solo el 403 y 0 filas | — | Ya lo prueban sus archivos |

**Lo que sigue pasando con soporte:** listar y exportar pagos (200); cambiar una variable (204); crear un concepto bancario (201); saldo inicial de Q5,000.00 con la carga abierta (pasa) y con la carga cerrada (el error de siempre del módulo, no `superacceso_no_opera`); alta de cuenta y siembra `--demo`. Y además:

- **Las diez rutas `'consulta'`, una por una:** 200 y las mismas filas antes y después en las tablas del módulo. Sirve también para ver si el recorte le quita a alguna un permiso que lee por dentro (por ejemplo, `libro-de-compras.retenciones.ajustar`).
- **`hechos/reprocesar`:** un hecho de Q500.00 con error por falta de enlace y otro ya contabilizado de Q300.00. Soporte enlaza y reprocesa: queda una partida nueva de Q500.00 y la de Q300.00 es la misma.
- **NIT:** soporte lo corrige con motivo y pasa, con su entrada en la auditoría; sin motivo, el 400 de siempre.
- **Concepto de Bancos:** crear uno que pide aprobación, 201. Con `pideAprobacion: false`, al crear o al cambiarlo, 403 `superacceso_no_opera` y sin cambio.
- **Chequera:** asignar el formato, marcarlo probado y adoptar versión pasan.

**Unitarias:** apagar una función como soporte sin nadie más que pueda autorizar da `autorizacion_requerida`; el Propietario solo sigue autoaprobando como hoy. `aplicarSeparacionDelAbono` con `esSuperacceso: true` y `bloquear` rechaza con `AbonaQuienRegistroOPago`.

**5. Pruebas actuales que cambian.** Se buscaron en `servidor/src` todas las escrituras hechas con la sesión de soporte:

| Archivo | Cambio |
|---|---|
| `cuentas-por-cobrar-ventas-superacceso.api.prueba.ts`, `cuentas-por-cobrar-ventas-fecha-de-inicio.api.prueba.ts`, `bancos-aprobaciones-aprobar.api.prueba.ts` | El código esperado pasa a `superacceso_no_opera` |
| `planilla-abonos-separacion.api.prueba.ts`, «el superacceso también se compara» | Ya no puede registrar el descuento: queda en que recibe 403. La regla pasa a la unitaria `separacion-del-abono.prueba.ts` |
| `casos-uso-de-conciliaciones.prueba.ts`, «el superacceso (soporte) sí puede autorizar» | Se invierte: rechaza con `AutorizaQuienElaboro` |

Las demás cambian de empresa, configuran, cargan cifras de ley o administran cuentas, y siguen pasando. Es una lectura del código: se confirma al correrlas. No se encontró ninguna que escriba como soporte en los permisos y rutas cerrados con este ajuste. Quien programa corre las cinco de la tabla, las nuevas y las de `configuracion`, `plataforma`, `roles-y-permisos` y `puesta-en-marcha`; la suite completa es del coordinador.

### 11. Convivencia con los pasos en curso

| Paso | Qué cuidar |
|---|---|
| **CXC-3b-R** (Ventas y cobros `0028` a `0031`) | **Ya unido a integración.** Marcó `auditada` las variables de Ventas y cobros. Quien une SOP-1 verifica que `/configuracion/:clave` pide el motivo en las que cubre «Controles de ventas y caja», y que la contraseña puesta por otra persona se revisa en toda autorización |
| **CT-ORI-h1** (Contabilidad `0032` y `0033`) | **Ya unido a integración.** Cambió `contabilidad/modulo.ts` e `inicio.rutas.ts`; ahí SOP-1 solo agrega la línea nueva del módulo |
| **PL-DIA-7b** (ya unido) y siguientes | Tocan `dias-de-cuadrilla.rutas.ts`: conservar la marca de `posibles-duplicados` en sus dos `proteger` |
| CXC-3e, 3f, 4d, 4e, 4g, 5d, 6d | Si agregan permisos o rutas, la prueba los nombra al unir; van en `soloEmpresa` |
| Empresas de ejemplo de la demo | Su carga se hace con el propietario de cada empresa, no con soporte. En la demo tampoco se opera con `supergod` |

Antes de programar, la rama de SOP-1 se pone al día con integración: este diseño se midió sobre `149e7080`, antes de esas uniones.

### 12. Lo que se aplaza

Nada de esto da cifras malas ni pierde datos, porque no hay clientes. **SOP-1b y SOP-1c bloquean al primer cliente:** sin ellos no se da de alta a ninguno.

| Paso | Qué lleva |
|---|---|
| **SOP-1b** (H-3 y H-5; **hecho el 2026-12-24**, salvo Planilla) | Rastro completo de soporte, variables auditadas y ficha anterior de las cuentas bancarias. Detalle abajo |
| **SOP-1c** (H-2, suplantación; **hecho el 2026-12-24**) | Después del alta, soporte solo recupera al propietario (R-2). Detalle abajo y en «SOP-1c: lo programado» |
| Sin paso | Ocultar a soporte los botones que recibirán 403 (el mensaje del servidor basta), una política en la base de datos y el autorizante propio de `funciones/segunda-persona.ts` |

**SOP-1b, detalle**

- **Qué se anota** en `core.bitacora_superacceso`: cada escritura de soporte, incluidas las `soloSuperacceso`; cada rechazo, incluidos los `GET` con `'nunca'`; y cada entrada a una empresa, **aunque soporte sea miembro** (hoy `cambiar-empresa-activa.ts` no la anota en ese caso).
- **Cómo:** primero el intento (`escritura`), antes de ejecutar; si no se puede anotar, no se ejecuta. Al responder, su resultado (`escritura_resultado`, con el código HTTP y el id del intento en `detalle`), porque el guardia corre antes de saber cómo termina. El rechazo es una sola entrada (`escritura_rechazada`). La bitácora solo se agrega: el intento no se actualiza. Un intento sin resultado significa que el proceso se cortó.
- **Qué lleva:** método, ruta, permiso e ids, **nunca el cuerpo**.
- **Pantalla:** «Bitácora» muestra 200 entradas. Se agregan los nombres nuevos y un filtro, para que las entradas a empresas no queden tapadas.
- **Variables que pasan a `auditada` y solo del nivel empresa:** `cuentas-por-pagar.ajustes.tope_diferencia_menor`, `.pagos.tope_diferencia` y `.diferencias.comparar_tope_en`, y `cuentas-por-liquidar.anticipos.bloquear_con_vencidos` y `.gastos_sin_documento.permitidos`. Estaban en AUD-2, «Después»; se adelantan porque hoy soporte las cambia sin motivo.
- **`planilla.calculo.dias_por_mes` pasa a `auditada`** en este paso, sin falta. Es el divisor del salario.
- **Otras siete, si no obligan a partir el paso** (si obligan, van justo después y antes del primer cliente): `planilla.pagos.permitir_cobro_al_custodio`, `libro-de-compras.retenciones_isr.incluye_idp`, `activos-fijos.depreciacion.primer_mes`, `inventarios.ajustes.destino_del_sobrante`, `inventarios.conteos.bloquear_bodega`, `cuentas-por-pagar.pagos.tarjeta_en_quetzales_con_deuda_extranjera` y `libro-de-ventas.destino.consumidor_final`.
- **Cuidado con el nivel instalación:** una variable `auditada` solo se cambia con empresa activa (`NivelNoPermitido`). `dias_por_mes` y cinco de las siete (todas menos las dos de Inventarios) hoy también se fijan para la instalación. El valor que ya tenga la instalación se sigue leyendo; no se borra ni se copia.
- **Cuentas bancarias:** todo cambio de datos deja una sola entrada `corregir` con la ficha anterior, lo haga quien lo haga. Un cambio de moneda no la duplica.

**SOP-1c, lo que debe resolver su diseño**

- **El alta no se deduce de `debe_cambiar_contrasena`.** Recuperar al propietario vuelve a encender esa marca y reabriría el alta: soporte podría crear usuarios otra vez. Por eso el fin del alta se guarda aparte, en `core.cuentas.alta_terminada_en`. Se llena una sola vez, cuando el propietario cambia la contraseña que le puso soporte, y nunca se vacía.
- **Datos existentes:** la migración pone `now()` en las cuentas que ya hay, para que ninguna quede con el alta abierta por descuido.
- **Privilegios:** la columna se suma a `actualizarSolo` de `core.cuentas` en `privilegios-restringidos.ts`. Un disparador impide cambiarla cuando ya tiene valor.
- **El primer ingreso no basta como control:** soporte conoce la contraseña y podría hacerlo él. El aviso al propietario por un medio que soporte no controle es parte del paso; `seguridad` define cuál y qué se hace si no hay correo.

### 13. Preguntas abiertas

**Para el dueño** (cambia una decisión suya; no frena SOP-1):

- **D-1.** En Cuentas por pagar usted acordó: «Quien registra no autoriza, salvo Propietario y superacceso». ¿Soporte deja de autorizar documentos por pagar?
  - **a) Sí, del todo (recomendada).** Autorizar aprueba una deuda para pago y eso le toca a la empresa. El Propietario conserva su excepción, así que un negocio de una sola persona sigue igual.
  - **b) Solo lo ajeno.** Soporte autoriza lo que registró otra persona, pero no lo propio.
  - **c) Sigue como hoy.** Soporte autoriza todo, aunque con SOP-1 ya no registra documentos nuevos ni los paga.
  - **Respuesta del dueño (2026-12-24): c), sigue como hoy.** Soporte autoriza y queda registrado; `documentos.autorizar` y `documentos.autorizar-propios` quedan en `configura`. D-1 cerrada: donde este documento la dé por pendiente, manda esta línea.

  Mientras no responda, vale c. El punto 6 dice qué cambia con cada respuesta.

**Para `representante-del-usuario`** (no frena SOP-1):

- **R-6.** `POST /cultivos/ciclos/:cicloId/presupuesto/importar` usa `cultivos.ciclos.importar`, que R-5 deja abierto. Así, soporte no puede cambiar el presupuesto a mano, pero sí traerlo de Excel, aunque R-5 cierra `ciclos.editar` porque «llevan el presupuesto». ¿Se cierra esa ruta con `'nunca'`? **Recomendación: sí,** por coherencia; importar ciclos sigue abierto. Serían 20 marcas. Mientras no responda, queda abierta, como dice R-5: no mueve dinero ni existencias.

**Respondidas:** R-1 a R-5, al final de esta sección.

**Para `seguridad`, antes de unir:** confirmar en el código las aperturas de `empresas.nit.corregir`, `parcelas.usos.*` y las tres rutas de la chequera.

### 14. Qué se hizo con cada observación

**Aceptadas y ya en los puntos 1 a 12**

| Observación | Dónde quedó |
|---|---|
| Tres rutas heredadas de saldo inicial de Bancos con la carga cerrada (las dos revisiones) | Puntos 1, 2 y 10.4 |
| `cuadrillas.editar` y `regenerar` | Puntos 1, 2, 3 y 10.4 |
| Editar cuentas bancarias y chequeras | Puntos 1 a 3; la auditoría de la ficha, en SOP-1b |
| `lotes.editar` y `ciclos.editar` | Punto 3 |
| NIT abierto; concepto sin aprobación cerrado, con mensaje propio | Puntos 3, 7 y 10 |
| Soporte nunca queda como autoaprobado | Punto 7 |
| `puedeRegistrarReferencia` | Punto 7 |
| Marca en los dos `proteger`, `Set` nuevo, HEAD, prueba de cada ruta `'consulta'` | Puntos 2 y 10 |
| Prueba unitaria de la separación del abono | Punto 10.5 |
| Rastro y variables de SOP-1b; suplantación en SOP-1c; las dos bloquean al primer cliente | Punto 12 |

**Descartadas o aplazadas, y por qué**

| Observación | Decisión | Motivo |
|---|---|---|
| Unir `'consulta'` y `'configura'` en un solo valor, porque las dos dejan pasar | Descartada | Prometen cosas distintas. `'consulta'` afirma que la ruta no guarda nada, y la prueba 10.4 lo exige para toda ruta que la lleve. Con un solo valor, esa promesa quedaría en un comentario que nadie comprueba |
| Cerrar todo `hechos.reprocesar` | Descartada (R-5) | Reprocesar solo contabiliza lo que la empresa ya registró. Lo peligroso era regenerar, que se cierra por ruta. Lleva prueba con cifras |
| Dejar abiertas la edición de cuentas y chequeras | Descartada (R-4) | Cambiar el número de una cuenta hoy no guarda el valor anterior |
| Dejar cerrado el NIT, con el campo de solo lectura para soporte | Descartada (R-5) | Estorba el alta; no mueve dinero, exige motivo y queda auditado |
| Cerrar `parcelas.usos.*` | Descartada (R-5) | Es carga de la finca y no mueve dinero |
| Que las rutas heredadas exijan la carga abierta a **todos** los usuarios | Aplazada | Cambia una regla de la empresa, no la de soporte. Con `'nunca'`, soporte ya queda fuera |

**Precisión a la respuesta R-1:** dice que lo de las rutas heredadas «queda anotado para BS-5», pero BS-5 ya se programó (2026-11-18), y por eso el cliente no las usa. Queda como **limpieza de Bancos, paso propio:** quitar las tres rutas y pasar a la ruta nueva las pruebas que las usen. Mientras tanto, un usuario de la empresa con el permiso todavía puede cambiar ese saldo con la carga cerrada si llama a la API directamente. Conviene hacerlo antes del primer cliente.

#### SOP-1: Respuesta del representante del usuario (2026-12-23)

_El dueño puede revisarla y cambiarla. D-1 no se responde aquí: es suya. Donde contradiga los puntos 1 a 13, manda esta respuesta._

**R-1. Saldos iniciales: sí, mientras la carga esté abierta.**
- La carga la cierra la empresa. Soporte no la cierra ni la reabre.
- `POST /bancos/saldos-iniciales` y `PUT` y `DELETE /bancos/saldos-iniciales/global/:movimientoId` llevan `soporte: 'nunca'`, porque no revisan si la carga está cerrada. El cliente actual no las usa. Se quita el «riesgo menor» del punto 1.
- Que esas rutas exijan la carga abierta a todos los usuarios, o se eliminen, queda anotado para BS-5.
- El saldo inicial de Cultivos sigue cerrado a soporte. En Planilla, la empresa registra antes a sus trabajadores.

**R-2. Usuarios y contraseñas: después del alta, soporte solo recupera al propietario (SOP-1c).**
- **Durante el alta:** soporte crea la cuenta, el propietario, los demás usuarios y sus roles.
- **El alta termina** cuando el propietario cambia la contraseña que le puso soporte. Desde ahí, la empresa crea usuarios, cambia contraseñas y asigna roles y permisos. Soporte ya no lo hace, ni para sí mismo.
- **Recuperar al propietario:** con motivo, auditoría y cambio obligatorio de la contraseña en el primer ingreso. Se le avisa por un medio que soporte no controle; `seguridad` define cuál y qué se hace si no tiene correo.
- No se agrega un interruptor.
- Hasta SOP-1c queda como hoy, porque no hay clientes. El resumen del diseño debe decir que, mientras tanto, SOP-1 es una barrera parcial.

**R-3. Soporte no rechaza solicitudes de pago de Bancos.**
- `puedeRechazar`, `puedeCancelar` y `puedeRegistrarReferencia` le responden `false`.

**R-4. Cuentas bancarias y chequeras: soporte las crea e importa, pero no las edita.**
- `bancos.cuentas-bancarias.editar` y `bancos.chequeras.editar` pasan a `soloEmpresa`. Si soporte se equivoca al crear una, la corrige el propietario.
- Tres rutas de la chequera llevan `soporte: 'configura'`: `PATCH …/formato`, `POST …/probado` y `POST …/adoptar`. Inactivar y reactivar quedan cerradas.
- En una ruta marcada así, el recorte de `contexto.permisos` conserva el permiso que la propia ruta declara. Si no, `GuardiaPermiso` la rechazaría después.
- En SOP-1b, todo cambio de datos de una cuenta bancaria guarda en la auditoría la ficha anterior, lo haga quien lo haga.

**R-5. Otros permisos que señalaron los especialistas.**

| Permiso o ruta | Decisión |
|---|---|
| `planilla.cuadrillas.editar` (incluye cerrar y reabrir) | `soloEmpresa`: puede cambiar la tarifa de jornadas ya hechas. Crear, importar y eliminar siguen abiertos |
| `POST /contabilidad/periodos/:ejercicio/:mes/regenerar` | `soporte: 'nunca'`: anula y rehace las partidas automáticas del mes |
| `POST /contabilidad/hechos/reprocesar` | Abierto a propósito: contabiliza lo que la empresa ya registró y quedó pendiente o con error, sin anular nada. Lleva prueba con cifras |
| `empresas.nit.corregir` | `configura`: exige motivo y queda auditado |
| Concepto de Bancos con `pideAprobacion: false`, al crear o editar | Cerrado a soporte, por Q-A9. Puede crear conceptos que sí piden aprobación. El rechazo dice que ese cambio lo hace la empresa |
| `ganaderia.lotes.editar` y `cultivos.ciclos.editar` | `soloEmpresa`: mueven animales, registran la siembra y llevan el presupuesto. Crear, importar y eliminar siguen como en el punto 3 |
| `parcelas.usos.*` | Siguen en `configura`: son parte de dejar cargada la finca y no mueven dinero |
| `PUT /cuentas-por-cobrar/funciones` | Sigue abierta, pero un cambio de soporte nunca queda `autoaprobada`: si nadie más de la empresa puede autorizar, se rechaza |

**Cifras por corregir en el diseño**
- La clasificación queda en 262 de consulta, 263 que configuran y 325 solo de la empresa, mientras D-1 no se responda.
- Las marcas de ruta pasan de 12 a 19: las tres heredadas, `regenerar` y las tres de la chequera.
- El reparto 487/374 se vuelve a medir al programar.

**Pruebas que se agregan**
1. Las tres rutas heredadas con la carga cerrada: 403 a soporte y saldo sin cambio.
2. Cambiar la tarifa con `tarifaDesde`: 403 a soporte y jornadas iguales. El propietario envía el mismo cuerpo y cambia.
3. `regenerar`: 403 y las mismas partidas vigentes. `reprocesar`: contabiliza lo pendiente y no toca lo demás.
4. Soporte corrige el NIT con motivo y pasa; sin motivo, el 400 de siempre.
5. Concepto con `pideAprobacion: false`: rechazado a soporte al crear y al editar.
6. Editar una cuenta bancaria e inactivar una chequera: 403. Asignar el formato: pasa.
7. Las diez rutas `'consulta'`: 200 y cero filas nuevas en cada una.
8. Rutas con dos `proteger`: el recorte se mantiene hasta el final, y ninguna escritura lleva después un `proteger()` sin permiso.
9. `aplicarSeparacionDelAbono` no exime a soporte (unitaria).

**SOP-1b y SOP-1c bloquean al primer cliente.** SOP-1b recoge estos ajustes:
- Anotar siempre, aunque soporte sea miembro de la empresa.
- Cubrir las escrituras `soloSuperacceso` y los `GET` rechazados.
- Anotar el intento y luego su resultado.
- Hacer `auditada` la variable `planilla.calculo.dias_por_mes`. Las otras siete que nombró `seguridad` también entran, si no exigen partir el paso; si lo exigen, van justo después y antes del primer cliente.

**Antes de unir:** `seguridad` confirma en su revisión del código las aperturas de `empresas.nit.corregir`, `parcelas.usos.*` y las tres rutas de la chequera.

**Queda para el dueño:** D-1. Mientras no responda, `documentos.autorizar` y `documentos.autorizar-propios` siguen en `configura`. No frena SOP-1.

## SOP-1: lo programado (2026-12-23)

Dos commits de código y este de documentos, sin migraciones y sin cambios en el cliente. Donde contradiga lo anterior de SOP-1, vale esto.

**Decisiones al programar**

- **R-6 (la decidió el coordinador):** `POST /cultivos/ciclos/:cicloId/presupuesto/importar` lleva `soporte: 'nunca'` en sus dos guardias. Las marcas quedaban en **20**; con las dos de la revisión son **22**: 10 de `consulta`, 4 de `configura` y 8 de `nunca`.
- **Dos guardias marcadas en la misma petición:** la segunda conserva también el permiso que declaró la primera. Sin esto, en `jornadas-de-cuadrilla/:id/posibles-duplicados` se perdía `jornadas-de-cuadrilla.repartir`.
- **Cuentas por pagar:** queda como hoy (D-1 sin respuesta): soporte autoriza, pero no registra, no paga y no anula.
- La clasificación quedó como el punto 3 con la respuesta R-5: 262 de consulta, 263 que configuran y 325 solo de la empresa.
- `bancos/modulo.ts` llegaba al límite de líneas: se quitó `dependeDe: []`, que es el predeterminado.
- De las pruebas que ya existían cambiaron las cinco del punto 10.5 y, tras la revisión, `estado-de-cuenta.prueba.ts` (solo un tipo) y las de devolución del dueño, producciones esperadas y funciones (ampliadas): las demás que escriben como soporte configuran, cargan cifras de ley o administran cuentas.
- Las pruebas nuevas son `soporte-en-las-rutas.prueba.ts`, `permisos-de-soporte.prueba.ts`, `guardia-de-soporte.prueba.ts` y los cinco archivos `pruebas-api/soporte-*`.

**Tras la revisión del código** (la rama ya está al día con `integracion-b`)

- **Producción esperada por Excel** (junto a R-6): `POST /cultivos/ciclos/:cicloId/producciones-esperadas/importar` lleva `soporte: 'nunca'`. Suma o corrige filas de un ciclo que ya existe y mueve el costo de las cosechas, lo mismo que R-5 cerró al editarlo. Importar ciclos nuevos sigue abierto.
- **Constancia de devolución** (ruta de CXC-DG-B): `POST /cuentas-por-cobrar/devoluciones/:id/constancia` pide solo `cobros.ver`, pero gasta el original; lleva `soporte: 'nunca'`. La pantalla todavía ofrece el botón a soporte y muestra el rechazo del servidor.
- **Funciones de Ventas y cobros** (punto 7 y R-5): `PreparadorDeAutorizacion.resolver` responde `autorizacion_requerida` si soporte quedaría autoaprobado.

**Pendientes**

1. **Ventas y cobros, punto 7 y respuesta R-5: hecho** (ver «Tras la revisión del código», arriba).
2. **`CLAUDE.md`, «Multiempresa y seguridad»** (lo pide el punto 9; no se editó porque lo debe autorizar el usuario). Texto propuesto: «**Soporte no opera:** un permiso nuevo que no termine en `.ver` ni `.exportar` se clasifica en `permisos-de-soporte.ts` de su módulo (`configura` o `soloEmpresa`); sin clasificar, soporte no lo usa y la prueba falla».
3. **`diseno-ventas-y-caja.md` (puntos 32 y 33 y fila SOP-1) y `DONDE-QUEDAMOS.md`:** se actualizan al unir. Por HTTP, soporte recibe ahora `superacceso_no_opera` en vez de `superacceso_no_vende` y `superacceso_no_aprueba`.
4. **Hecho:** `seguridad` leyó las 352 escrituras abiertas y confirmó `empresas.nit.corregir`, `parcelas.usos.*` y las tres rutas de la chequera. Falta una prueba en que soporte adopte de verdad una versión nueva.
   - Para SOP-1b: rechazar a soporte en `exigirPermisosDeSaldoInicial` (importar ciclos con costo al corte, si además tuviera un rol en la cuenta) y decidir si `POST /cuentas-por-pagar/contrasenas/:id/impresiones` lleva `'nunca'`, como la constancia de devolución.
   - Límite de la prueba de rutas: una importación nueva que cambie registros existentes con un permiso de `configura` no se detecta sola; se mira a mano.
5. Siguen SOP-1b y SOP-1c (bloquean al primer cliente), D-1 (del dueño) y la limpieza de las rutas heredadas de saldo inicial de Bancos.

## SOP-1b: lo programado (2026-12-24)

Rastro completo de soporte, variables auditadas y ficha anterior de las cuentas bancarias. Migraciones: Cuentas por pagar `0020`, Cuentas por liquidar `0004` y Activos fijos `0020`, las tres solo suman `<módulo>.configuracion` a `core.recursos_de_auditoria_permanente`. Donde contradiga el punto 12, vale esto.

**Rastro**

- **Intento:** lo anota un `preHandler` que `rastrearEscrituras` (`core/compartido/http/rastreo-de-escrituras.ts`) pone **después** de todas las guardias de cada ruta: solo lo lleva lo que se va a ejecutar. Si no se puede anotar, no se ejecuta.
- **Resultado:** se anota al armar la respuesta (`onSend`), antes de que salga. Si falla, la operación ya se hizo: se responde igual y el error va al registro.
- **Rechazo:** lo anota `GuardiaDeSoporte`, una sola entrada (`escritura_rechazada`), también en los `GET` con `'nunca'`.
- **Qué no deja rechazo:** lo que niega un caso de uso después del guardia (concepto sin aprobación, saldo inicial de Cultivos) queda como intento y resultado 403. Lo que se detiene antes del guardia o de ejecutar (datos mal formados, módulo apagado, sin permiso de la ruta) no se anota: no es un rechazo de la regla de soporte y no se ejecuta nada.
- **Qué lleva:** método, ruta declarada, permisos de la ruta, parámetros de la ruta, empresa activa e IP. Nunca el cuerpo ni la consulta.
- **Se anota toda escritura de soporte**, también los `POST` que solo calculan y los de la sesión con guardia (cambiar de empresa, su contraseña, subir un archivo). Cerrar sesión e iniciar sesión no llevan guardia y no se anotan.
- **Entradas a empresas:** se anotan siempre, aunque soporte sea miembro.
- **Pantalla:** «Bitácora» suma la columna «Detalle» y el filtro «Mostrar» (todo, entradas a empresas, operaciones y operaciones negadas; `GET /plataforma/bitacora?tipo=`). El filtro lo aplica el servidor, así las 200 entradas son del tipo pedido.

**Variables**

- Auditadas y **solo de empresa:** `cuentas-por-pagar.ajustes.tope_diferencia_menor`, `.pagos.tope_diferencia`, `.diferencias.comparar_tope_en`, `cuentas-por-liquidar.anticipos.bloquear_con_vencidos` y `.gastos_sin_documento.permitidos`. Si un archivo de instalación todavía trae alguna, el servidor no arranca y dice cuál quitar.
- Auditadas, con los niveles que tenían: `libro-de-compras.retenciones_isr.incluye_idp`, `activos-fijos.depreciacion.primer_mes`, `inventarios.ajustes.destino_del_sobrante`, `inventarios.conteos.bloquear_bodega`, `cuentas-por-pagar.pagos.tarjeta_en_quetzales_con_deuda_extranjera` y `libro-de-ventas.destino.consumidor_final` (seis de las «otras siete»).
- La pantalla de configuración ya pide el motivo a toda variable `auditada`; no cambió.

**Cuentas bancarias:** todo cambio de datos deja una sola entrada `corregir` con la ficha anterior (se comparan los datos sin el estado, el saldo ni el nombre del banco). Si además se inactiva o reactiva, queda también esa entrada.

**Lo que SOP-1 dejó para este paso**

- Cargar, corregir y quitar el saldo inicial de un ciclo rechazan a soporte aunque tenga un rol en la cuenta (`exigirQuienCargaSaldoInicial`), también al importar ciclos con costo al corte.
- `POST /cuentas-por-pagar/contrasenas/:id/impresiones` lleva `soporte: 'nunca'`, como la constancia de devolución: gasta el original. Son 23 marcas. La pantalla todavía ofrece el botón a soporte y muestra el rechazo.

**Pendientes**

1. **Planilla: hecho el 2026-12-24** (restos de PL-EMB-1). `planilla.calculo.dias_por_mes` y `planilla.pagos.permitir_cobro_al_custodio` son auditadas y solo de empresa; `planilla.configuracion` ya era permanente.
2. Revisión de `seguridad` del código y suite completa.
3. De SOP-1 sigue faltando la prueba en que soporte adopte de verdad una versión nueva de chequera.

## SOP-1c: lo programado (2026-12-24)

Soporte no suplanta a nadie después del alta. Migraciones: core `0046` (`usuarios.debe_cambiar_contrasena`, `cuentas.alta_terminada_en` y la llave de la bitácora con `restrict`) y `0047` (las cuentas que ya había quedan con el alta terminada; un disparador impide reabrirla). Donde contradiga el punto 12, vale esto.

**El alta**

- **Termina** cuando el propietario del alta cambia **él mismo** su contraseña; quien tenga acceso total, solo si la cuenta no tiene propietario del alta. Se anota una vez y no se reabre, tampoco al recuperarlo.
- **Propietario que ya era usuario** (de otra cuenta): el alta de la cuenta nueva le enciende el cambio obligatorio, para que solo él pueda terminarla.
- **Contraseña temporal:** toda la que pone soporte (alta, usuario nuevo o restablecimiento) obliga a cambiarla por una distinta. Mientras tanto solo responden `GET /sesion`, `PUT /sesion/empresa-activa` y `PUT /sesion/contrasena` (`403 debe_cambiar_la_contrasena` en lo demás). La que la empresa pone a sus usuarios no obliga.

**Después del alta**

- Soporte no crea ni edita usuarios, no asigna roles ni permisos y no crea, edita ni elimina roles (`403 soporte_solo_recupera_al_propietario`). Lo demás de SOP-1 no cambia.
- **Recuperar al propietario:** solo su contraseña, con motivo, auditoría (`recuperacion`, `avisadoPorCorreo`) y cambio obligatorio. A quién recupera: ver «SOP-1c: cierre del paso».
- **Aviso:** correo `core.aviso_de_contrasena` a la dirección que el propietario tenga registrada, al terminar el alta y en cada recuperación. Soporte no lo puede cancelar y, después del alta, no puede cambiar esa dirección. Sin dirección válida, se recupera igual y la auditoría dice que no se avisó.

**De la revisión de SOP-1b**

- La entrada a una empresa se anota **antes** de fijarla en la sesión.
- Borrar al usuario de soporte lo impide la base mientras tenga rastro.
- La escritura lleva `ensayo: true|false` cuando la consulta lo trae (es lo único que se anota de la consulta).
- La pantalla muestra los ids, el permiso, el número del intento y suma el filtro «Otras».
- Pruebas sobre las rutas reales: toda escritura con guardia lleva el rastro; `GET` con `'nunca'` deja su rechazo; soporte adopta una versión nueva de chequera.

**Decisiones al programar** (ninguna pasó por `seguridad` ni por el representante)

- El guardia no ve el alta: la regla vive en los casos de uso, así que ese rechazo queda en la bitácora como intento y resultado 403.
- Las pruebas de API dan por cambiada la contraseña temporal en `darDeAltaCuenta`, sin terminar el alta; el recorrido real está en `soporte-tras-el-alta.api.prueba.ts`. La carga de la demo sí la cambia como lo haría el propietario.
- La siembra `--demo` pasa por el mismo alta: el usuario `demo` cambia su contraseña la primera vez.

**Pendientes**

1. **`seguridad`:** confirmar el correo como medio y qué hacer sin dirección. Soporte configura el servidor de correo de la instalación, así que podría impedir que salga; y la dirección del propietario la escribe soporte durante el alta.
2. Resuelto en parte (ver abajo): soporte recupera a quien es propietario en todas sus cuentas.
3. Soporte conserva durante y después del alta las asignaciones de registros (localidades, bodegas, cajas) y la creación de empresas: no dan acceso a la sesión de nadie.
4. La pantalla de Usuarios y de Roles todavía ofrece a soporte los botones que recibirán 403 (como en SOP-1).
5. Siguen pendientes las dos variables de Planilla de SOP-1b.

### Correcciones de la revisión de SOP-1c (2026-12-24)

Donde contradigan lo anterior, valen. Migración: core `0048` (`cuentas.propietario_del_alta_id` y `propietario_ya_existia`, que la aplicación no puede cambiar).

- **Soporte no le quita el acceso total al propietario** durante el alta (`403 acceso_del_propietario_protegido`).
- **Contraseñas al terminar el alta.** En la misma transacción dejan de servir las de todos los demás usuarios de la cuenta, **aunque ya las hayan cambiado** (soporte pudo ser quien entró primero con la temporal), con auditoría `anuladaAlTerminarElAlta` y cierre de sus sesiones; la empresa les pone otra y el aviso al propietario lo dice. Desde el cierre del paso, sin excepción para quien trabaja en otra cuenta. Ninguna de las dos verificaciones de segunda persona acepta una temporal.
- **Dueño que soporte no recupera** (nombrado después del alta): lo restablece quien tenga acceso total en la cuenta, con motivo, auditoría (`deDuenoPorLaEmpresa`), aviso por correo y cambio obligatorio.
- **Propietario con varias cuentas.** Soporte lo recupera solo si es propietario en todas (y todas están activas), con aviso y auditoría en cada una. A quien ya era usuario, el cambio obligatorio se le pide solo al entrar a la cuenta nueva (`contrasenaPendienteSoloAqui`); en las demás sigue trabajando.

### Respuesta del representante del usuario (2026-12-24): SOP-1c

_El dueño puede revisarla y cambiarla. Donde contradiga lo anterior de SOP-1c, manda esta respuesta. Reemplaza «Caso sin salida que queda» y los dos «Riesgos que quedan para `seguridad`»._

- **Fin del alta.** Lo termina solo el propietario del alta al cambiar su contraseña; quien tenga acceso total, únicamente si la cuenta no tiene propietario del alta. Se anulan las contraseñas de todos los demás, sin plazo de vencimiento.
- **A quién recupera soporte.** Solo a quien hoy tiene acceso total y además es el propietario del alta, o recibió ese acceso de la empresa después del alta, o lo tenía desde el alta y alguien de la empresa con acceso total le puso contraseña después. A los demás, también a los dueños nombrados durante el alta, los restablece quien tenga acceso total en la cuenta, con motivo, auditoría, aviso y cambio obligatorio.
- **Avisos.** El fin del alta y cada recuperación se avisan por correo y dentro de la aplicación a todos los de acceso total, en cada cuenta afectada. El aviso queda hasta que cada uno marca «Entendido»; no bloquea, y soporte no lo oculta ni lo marca por otro. El de recuperación dice a quién, cuándo, el motivo, cuándo terminó el alta y la recuperación anterior.
- **Lista de personas.** El aviso de fin del alta muestra a quién se le abrió la cuenta, quiénes tienen acceso total y quiénes son dueños. No se confirma uno por uno: ponerle contraseña a alguien es confirmarlo.
- **Dos cuentas.** Un usuario existente solo puede ser propietario de una cuenta nueva si soporte lo puede recuperar en todas las que ya tiene; si no, se crea otro usuario. Si después queda como empleado en alguna, esa empresa le quita el acceso a su cuenta y, si sigue ahí, le crea otro usuario. Si una de sus cuentas está inactiva, soporte la reactiva para recuperarlo y el mensaje lo dice.
- **Sin interruptor:** es un control sobre soporte (R-2).
- **Queda para el dueño, E-1 (no frena SOP-1c):** qué se exige para devolver la cuenta cuando nadie de la empresa puede entrar y soporte no puede recuperar a nadie. Recomendación: un procedimiento fuera de la aplicación, a cargo del dueño del producto, con documentos que revise un abogado.

### SOP-1c: cierre del paso (2026-12-24)

Migraciones: core `0049` (`avisos_de_la_cuenta` y `contrasenas_puestas_por_la_empresa`) y `0050` (`core.soporte_puede_recuperar`, `core.puede_abrirsele_otra_cuenta` y sus disparadores).

**Decisiones al programar**

- **La regla de a quién recupera soporte** vive en `core.soporte_puede_recuperar`; la usan el restablecimiento y el alta de otra cuenta. Exige acceso total hoy.
- **«Alguien de la empresa le puso contraseña»** tiene tabla propia (`core.contrasenas_puestas_por_la_empresa`, por cuenta y usuario). La fecha y el autor los pone un disparador, que rechaza a soporte, a uno mismo y a quien no tenga acceso total.
- **Se anulan todos**, también quien trabaja en otra cuenta: con la comprobación del alta ese caso ya no puede nacer.
- **El usuario de soporte no puede ser propietario de una cuenta** (`422 soporte_no_es_propietario`): dejaba la cuenta sin propietario del alta y devolvía la puerta del usuario inventado con acceso total.
- **Cuenta inactiva al cambiar la contraseña:** queda con el alta abierta y se marca para pedir el cambio al entrar (`propietario_ya_existia`, que ahora la aplicación puede encender y la base no deja apagar).
- **Carrera del fin del alta:** la comprobación «alta abierta» lee la cuenta con `for share`.
- **Avisos:** el aviso dentro de la aplicación y el correo van a todos los de acceso total y al afectado. Lo que restablece la empresa se avisa como antes, solo al afectado y por correo. La lista de personas se calcula al mostrarla (incluye a quien se haya sumado después) y acompaña a los dos avisos. «Recuperación anterior» es la última de la cuenta.

**Caminos revisados como quien ataca con soporte.** Usuario inventado con acceso total (no termina el alta, se anula y no se recupera); dueño nombrado durante el alta (no se recupera); otra cuenta a nombre del usuario estrenado (se rechaza); cuenta a nombre de soporte (se rechaza); quitar al usuario de la empresa antes del fin del alta (no hay camino para devolverlo); anotar en la base la confirmación o marcar avisos (la base lo rechaza).

**Riesgos que quedan para `seguridad`**

- Soporte conoce la temporal del propietario antes que él: puede estrenarla, terminar el alta como si fuera él y crear desde esa sesión usuarios con acceso total. También puede volver a poner la temporal (el segundo cambio ya no es obligado) o entregar otra, así que no basta con que «la temporal deje de servir». La defensa es lo que se le dice al cliente: **«si al entrar la primera vez, o después de que soporte le restableció la contraseña, no se le pide cambiarla, alguien ya entró con ella: cámbiela y avise»** (ayuda, correo y aviso), más el aviso que sigue a la vista y la recuperación siguiente, que muestra cuándo terminó el alta y quién tiene acceso total.
- Después de recuperar al propietario, soporte puede entrar como él, marcar sus avisos o ponerle contraseña a otro, que queda recuperable. Marcarlos ya no los oculta (ver «SOP-1c: correcciones de la segunda revisión»).

### SOP-1c: correcciones de la segunda revisión (2026-12-24)

Donde contradigan lo anterior, valen. Sin migración.

- **Toda escritura de usuarios, roles y permisos**, sea quien sea el operador, toma la cuenta (`for share`) antes de leer y vuelve a comprobar que la contraseña de quien la pide siga vigente (`403 debe_cambiar_la_contrasena`). El cambio de la propia toma sus cuentas en exclusiva desde el principio. La fila que se va a escribir se lee bloqueada, editar un usuario no escribe la contraseña y el fin del alta se anota con la hora en que de verdad ocurre.
- **«Entendido» no hace desaparecer** el aviso del fin del alta ni el de una recuperación hasta 30 días después de ocurridos: queda en una línea con qué pasó, a quién, cuándo y cuándo se marcó. Los 30 días los propuso la revisión y **falta que los confirme el representante del usuario**. El plazo lo pone la consulta del servidor; el disparador ya fija la hora del «Entendido» una sola vez.
- **El correo nunca impide cambiar una contraseña:** sale en tandas de 10, en un punto de guardado; lo que no cabe en el cupo no se envía y la auditoría dice `avisadoPorCorreo: false`.

**Pendientes**

1. Revisión de `seguridad` (sobre todo la letra de la contraseña puesta por la empresa y las dos funciones nuevas) y suite completa.
2. E-1, del dueño. D-1 no cambia.
3. Las cuentas anteriores a SOP-1c no tienen propietario del alta: soporte solo recupera en ellas a quien cumpla las otras dos condiciones. No hay clientes.
4. Las pantallas de Usuarios y de Roles todavía ofrecen a soporte botones que responderán 403.
5. Siguen las dos variables de Planilla de SOP-1b. Ver en el navegador los avisos y el cambio obligatorio.

## SOP-1d: lo programado (2026-12-24)

Sin migraciones. Donde contradiga lo anterior de SOP-1c, vale esto.

**Decisiones al programar**

- **Sesión y cambio de contraseña a la vez.** `RepositorioSesiones.abrir` guarda la sesión solo si el usuario sigue activo y con el mismo hash que se comprobó, con un candado compartido sobre su fila: si el cambio va primero, espera y ya no encuentra el hash (401, mismo mensaje); si va después, el cambio espera y luego cierra esa sesión. Prueba contra PostgreSQL: `sesion-contrasena-cambiada.api.prueba.ts`.
- **Fin del alta.** Un solo hash inservible, calculado antes de abrir la transacción, para todos los anulados. Se calcula en todo cambio de la propia contraseña, termine o no un alta.
- **Dos cuentas.** `soporte-carrera-dos-cuentas.api.prueba.ts` cubre los dos órdenes (la escritura en la segunda va primero; el cambio del propietario va primero): ninguno se interbloquea.
- **Tope de escrituras de usuarios.** 60 por minuto por quien las hace, compartido entre crear, editar, permisos y contraseña de otro (`429 demasiados_cambios_de_usuarios`). No cuenta la propia contraseña ni las lecturas. Fijo.
- **Lo que se le dice a soporte.** `GET /usuarios/alta-de-la-cuenta` (solo superacceso) responde `altaTerminada` y `recuperables`. Los candidatos salen de `core.soporte_puede_recuperar` en una sola consulta; solo a quien además trabaja en otras cuentas se le comprueba cada una, con la misma función que usa el restablecimiento, para no ofrecer lo que este rechaza. El usuario de soporte es el único que la consulta.
- **Pantallas.** Lo que pide la respuesta de abajo. Además, «Roles y permisos» de un usuario (a la que se llega por la dirección aunque no haya botón) queda de solo lectura y lo explica. La ventana del restablecimiento se titula «Restablecer contraseña» y marca el motivo como obligatorio.
- **Aviso marcado.** Los 30 días cuentan desde `entendido_en`.

**Pendientes**

1. Revisión de `seguridad` y suite completa.
2. **Ver en el navegador** las pantallas de Usuarios, Roles y la ventana de restablecimiento como soporte, en celular y en modo oscuro: no se levantó la aplicación.
3. El tope no alcanza a las rutas de roles (`/roles`), que también toman la cuenta un momento.
4. E-1 y D-1 siguen siendo del dueño; siguen las dos variables de Planilla de SOP-1b.

### Respuesta del representante del usuario (2026-12-24): SOP-1c, avisos marcados y pantallas de soporte

_El dueño puede revisarla y cambiarla. Reemplaza lo dicho sobre los 30 días en «SOP-1c: correcciones de la segunda revisión» y resuelve su pendiente 4._

- **Aviso marcado «Entendido».** El del fin del alta y el de una recuperación siguen a la vista, en una línea, 30 días **desde que se marcaron** (no desde que ocurrieron): así, marcar tarde un aviso viejo no lo hace desaparecer en el acto. Sin marcar, quedan completos y sin plazo. El plazo es fijo a propósito: es un control sobre soporte, que administra la configuración de la instalación (R-2, sin interruptor).
- **Usuarios y Roles, para soporte con el alta terminada.** No se ofrecen los botones que el servidor rechazaría (crear y editar usuarios, roles y permisos; crear, editar y eliminar roles). Las listas se siguen viendo, con una sola explicación arriba: la empresa administra usuarios, roles y permisos. «Restablecer contraseña» sale solo en quien soporte puede recuperar; si no hay nadie, la pantalla lo dice. Es la misma regla de Bancos: lo que el servidor rechazaría no se ofrece y se explica.
- El servidor manda si el alta terminó y a quién se puede recuperar, con `core.soporte_puede_recuperar`; el cliente no repite la regla. El 403 se mantiene. Con el alta abierta y para los usuarios de la empresa, nada cambia.
- **Plazo:** antes del primer cliente; no frena la unión de SOP-1c.
- E-1 y D-1 siguen siendo del dueño.

## SOP-1e: lo programado (2026-12-24)

Los hallazgos en pantalla de SOP-1d y los bajos de su revisión que eran errores. Migración: core `0051` (`usuarios.sin_contrasena`). Donde contradiga lo anterior, vale esto.

**Decisiones al programar** (ninguna pasó por `seguridad` ni por el representante)

- **Cambio de empresa.** El selector navega a Inicio con `force`, para que las reglas de acceso corran aunque ya se esté allí. Además, con la contraseña pendiente no se monta ninguna página y la aplicación lleva sola al cambio obligatorio, venga de donde venga el cambio de sesión.
- **Cuenta suspendida.** `GET /usuarios/alta-de-la-cuenta` responde también `impedidos` (`usuarioId` y `motivo`): quien cumple en esta cuenta y otra de las suyas lo impide. La pantalla dice su nombre y el mismo mensaje que daría el restablecimiento, y ya no agrega «lo hace alguien de la empresa». Las otras cuentas se consultan fuera de la transacción.
- **La palabra «propietario».** Los textos a soporte dejan de usarla como regla (se confundía con el rol del mismo nombre): solo restablece a quien muestra el botón. Cambian los mensajes de `soporte_solo_recupera_al_propietario`, de `usuario_de_varias_cuentas` y del alta de otra cuenta; los códigos no cambian.
- **Sin contraseña.** `usuarios.sin_contrasena` se enciende al anularla el fin del alta y se apaga al ponerle cualquier otra. La lista de Usuarios muestra «Sin contraseña» en lugar de «Activo», y el paso «Usuarios» de la guía no cuenta a quien está así.
- **Ids de usuario.** `idDeUsuario` y `esquemaParamsDeUsuario` (`compartido/http/esquemas-comunes.ts`) pasan el UUID a minúsculas en inventarios, cuentas por cobrar, empresas y caja chica. `modulos/ids-de-usuario-en-las-rutas.prueba.ts` lo exige a toda ruta con `:usuarioId`.
- **Topes, por usuario y por minuto:** 10 cambios de la propia contraseña (`429 demasiadas_solicitudes`, acierte o no) y 60 escrituras de roles, aparte de las 60 de usuarios. Fijos.
- **Bitácora de soporte.** «Operaciones negadas» suma los resultados 403 y la pantalla los llama «Operación negada»; lo que se guarda no cambia. Bajo `lg` cada entrada es un bloque, sin desplazamiento horizontal.
- **Textos.** Los avisos cortan las palabras largas, la hora no deja «p. m..», el aviso del fin del alta dice «las contraseñas de los demás usuarios» y una cuenta con una empresa dice «1 empresa».

**Pendientes**

1. Revisión de `seguridad`, suite completa y **ver en el navegador** (360 px y modo oscuro): no se levantó la aplicación.
2. **Planilla** no se tocó: `planilla/http/accesos-a-grupos.http.ts` sigue sin pasar `:usuarioId` a minúsculas. Al corregirlo, quitar `/planilla/` de `PENDIENTES` en la prueba de ids.
3. Los ids de usuario que llegan en el cuerpo (custodio, beneficiario, «entregado a») tampoco se normalizan; no se revisó qué comparan.
4. Con el alta abierta, soporte sigue viendo «Cambiar contraseña» en quien trabaja en varias cuentas, aunque el servidor lo pueda rechazar («con el alta abierta nada cambia», respuesta del representante a SOP-1d).
5. Contabilidad no se tocó: en `hechos/generador-de-hecho.ts`, `esperaDe` quedó entre el TSDoc y la clase `GeneradorDeHecho`.
6. E-1 y D-1 siguen siendo del dueño; siguen las dos variables de Planilla de SOP-1b.

## R-7: revisión de seguridad (2026-12-26)

**Hecho.** Dos hallazgos medios, corregidos:

1. **Parches de los contenedores (CWE-1104).** `docs/INSTALACION.md`: «Actualizar» trae las imágenes base
   (`docker compose pull postgres caddy` y `build --pull --no-cache`) y hay un apartado «Cada mes» que hace lo mismo sin
   versión nueva de la aplicación, con otra etiqueta `VERSION` para volver atrás. `probar-instalacion.sh` corre esas órdenes.
2. **Inicio de sesión (CWE-307 y CWE-778).** Además del tope por dirección, cada nombre de usuario (exista o no) admite
   cinco fallos y después espera 1, 2, 4… hasta 30 segundos entre intentos; el intento se reserva antes de verificar. Cada
   intento fallido o frenado deja una línea en el registro con la dirección y el usuario solo si existe. La guía y
   `.env.ejemplo` ya no proponen `supergod` para producción (desarrollo y pruebas lo siguen usando).

**Decisiones.**

- Espera corta y no bloqueo: un extraño no puede dejar fuera a nadie por una hora.
- La dirección desde la que un usuario ya entró lleva su propia cuenta, para que los fallos de otras no lo frenen.
- Los contadores viven en la memoria del proceso (una sola réplica), con un máximo de 10,000 claves.

**Pendientes.**

- Mientras dure un ataque contra un nombre, quien entra desde una dirección nueva (o tras reiniciar `app`) puede recibir
  429 y tener que reintentar.
- No hay aviso dentro de la aplicación ni por correo de un ataque: hay que mirar el registro, que rota (50 MB) y se pierde
  al recrear el contenedor; una inundación de intentos puede desplazar líneas viejas.
- La contraseña de la segunda persona y la actual al cambiarla no cambian en este paso.

## Respuesta del representante del usuario (2026-12-26): espera al entrar (R-7)

- Se mantiene la espera de 1 a 30 **segundos** tras cinco fallos, sin bloqueo ni variable.
- Cambia el mensaje (DETALLES-6): «Van varios intentos con datos incorrectos. Espere {n} segundos y pruebe otra vez. Si
  no recuerda su contraseña, pida una nueva a quien administra los usuarios.» Con un segundo: «Espere 1 segundo». Es el
  mismo exista o no el usuario.

El dueño puede cambiarlas.
