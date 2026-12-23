# CLAUDE.md

Guía para trabajar en este repositorio. El plan, las decisiones y lo pendiente
están en `docs/PLAN.md`: léelo antes de empezar y actualízalo (incluida la
bitácora) cuando cambie algo acordado.

## Proyecto

Arrancar: PWA multiempresa administrativa y contable para empresas de Guatemala
**de cualquier rubro y régimen fiscal** (nació para ranchos; lo ganadero y agrícola va en
módulos de rubro). SaaS con cuentas suscriptoras, empresas por cuenta y módulos
activables. Los módulos generales no asumen rubro, régimen de IVA/ISR ni que la empresa
sea agente de retención. Solo funciona con conexión: el service worker no guarda datos.

- `servidor/`: Node 22 + TypeScript + Fastify 5 + Drizzle ORM + Zod + PostgreSQL 16.
- `cliente/`: Vue 3 + Vite + Tailwind 4 + Pinia + vue-router + vite-plugin-pwa.
- `infra/`: Docker Compose de desarrollo (solo PostgreSQL) y de producción
  (Caddy + app + PostgreSQL + respaldo).

**Se programa solo lo que ya está acordado en `docs/PLAN.md`.** Los módulos de
negocio (ganado, siembras, bancos…) se planifican con el usuario antes de escribir código.

## Comandos (dentro de WSL, en la raíz del proyecto)

```bash
npm run dev                               # PostgreSQL + API (:3100) + PWA (:5180) juntos
npm run bd:levantar                       # PostgreSQL de desarrollo (5433) y el de pruebas, en memoria (5434)
npm run bd:migrar -w servidor             # aplica migraciones de todos los módulos
npm run bd:sembrar -w servidor -- --demo  # usuario de soporte + cuenta demo
npm run dev:servidor                      # API en :3100, documentación en /api/documentacion
npm run dev:cliente                       # PWA en :5180 (proxy de /api al :3100)
npm run probar                            # pruebas del servidor (en paralelo, bases arrancar_pruebas_<n>) y del cliente
npm run verificar                         # tsc del servidor y vue-tsc del cliente
npm run revisar                           # Prettier + ESLint + verificar de todo (≈ 6 min): el coordinador, al integrar
npm run revisar:rapido                    # lo mismo solo en lo cambiado desde main, tipos con caché (≈ 20 s): agentes, antes de cada commit
npm run probar:cola -w servidor -- <archivos>  # pruebas del servidor esperando turno en la cola de la máquina (3 a la vez)
npm run formatear                         # aplica Prettier y las correcciones automáticas de ESLint
npm run bd:generar -w servidor -- <modulo> <nombre> [--custom]
npm run generar -- modulo <clave> [--nombre "..."] [--descripcion "..."] [--icono Beef]
npm run generar -- definicion <modulo>/<entidad>   # crea generador/definiciones/<modulo>/<entidad>.ts para completar
npm run generar -- recurso <modulo>/<entidad>      # genera el recurso desde su definición, y su migración
```

Los PDF subidos se revisan con **qpdf 11+** (`RUTA_QPDF`, `/usr/bin/qpdf` por omisión; en producción lo instala el
`Dockerfile` y la app no arranca sin él). Si `apt` da la 10, baje el binario oficial de
`github.com/qpdf/qpdf/releases` (verifique su sha256). Sin qpdf se saltan las pruebas que lo necesitan.

Las pruebas de integración usan PostgreSQL real, pero no el de desarrollo: `postgres-pruebas` (puerto 5434, datos en memoria y
`fsync=off`; otro con `SERVIDOR_BD_PRUEBAS`), que levanta `bd:levantar`. **Los agentes corren sus pruebas con `probar:cola`** (`herramientas/en-cola.sh`: como máximo
`PUESTOS_DE_PRUEBAS`, 3 por omisión, corridas a la vez en toda la máquina; las demás esperan turno) y solo las de lo que
tocaron; los revisores no corren pruebas: la suite completa la corre el coordinador una vez al integrar (decisión del
usuario, 2026-12-21, para quitar el cuello de botella de PostgreSQL y de los núcleos). Los tipos (sin caché, casi 5 GB) pasan por
`herramientas/con-memoria.sh`, que espera a que haya memoria libre en la máquina; ya va dentro de `revisar` y `revisar:rapido`, que además
se salta los proyectos que la rama no tocó o que no cambiaron desde su última revisión en verde y revisa los tipos del servidor con
TypeScript 7 (`herramientas/tipos`; se instala solo, en la carpeta principal del repositorio; sin él usa el 5.9, que manda al construir): no corra
`tsc` ni `vue-tsc` sueltos.
Llame a los dos con el límite de 10 minutos de su herramienta. **Si responden «SIGUE CORRIENDO»** (a los 9 minutos, contando la fila), no es un
fallo: repita el mismo comando sin cambiar el código (los documentos sí puede) y verá el resultado; la corrida no se pierde
(`herramientas/seguir-solo.sh`). Use un solo prefijo por paso. **Corren en paralelo**: cada worker de Vitest tiene su propia base
`${BD_PRUEBAS}_${VITEST_POOL_ID}` (por omisión `arrancar_pruebas_1`, `_2`…), clonada de
`${BD_PRUEBAS}_plantilla` por `globalSetup` y conservada entre corridas; también tiene su carpeta
de archivos (`almacenamiento-pruebas/<base>`) y su `TMPDIR`
(`servidor/src/pruebas-api/paralelo/`). Cada agente usa su prefijo con `BD_PRUEBAS=<prefijo>` (se valida: minúsculas, dígitos y `_`, hasta 41
caracteres, nunca `arrancar`; basta elegirlo, las bases se crean solas) y no corre dos suites a la vez con el mismo.
Si el historial de migraciones de las bases no concuerda con el código, `globalSetup` las vuelve a crear. Workers: `--maxWorkers` o `VITEST_MAX_WORKERS` (esta solo acepta un número entero; para un porcentaje: `npm run probar -w servidor -- --maxWorkers=50%`; por omisión la mitad de los
núcleos, máximo 8); se crean tantas bases como workers. **Las bases de cada prefijo las borra el
coordinador** cuando termina el paso (`BD_PRUEBAS=<prefijo> npm run bd:limpiar-pruebas -w servidor`, un segundo); los agentes no
limpian ni se quedan durmiendo a la espera: corren `probar:cola` una vez, en primer plano, y siguen con el resultado. Una prueba nueva no debe depender de
datos de otro archivo ni de recursos globales (puertos, carpetas fijas), y para empezar sin datos usa `vaciarTablas`
(`core/base-datos/vaciar-tablas.soporte.ts`), nunca `truncate … cascade`, que tarda unos segundos por archivo. No corra `npx vitest` suelto en el
servidor: se salta la cola y crea bases sin prefijo.

**Cómo corren las pruebas del servidor** (`vitest.config.ts` las reparte solo, por lo que cada archivo importa): las que cargan la aplicación
entera o usan PostgreSQL toman la aplicación **ya empaquetada en un solo archivo** (`pruebas-api/empaquetado/`; se arma en unos segundos y se
reutiliza mientras el código no cambie); las que sustituyen un módulo con `vi.mock`, los fuentes, y por eso tardan alrededor de un minuto: prefiera
pasar el doble por el constructor; y las demás, los fuentes y ninguna base. No cambie el código del servidor mientras corren: si cambia al
empezar, la corrida se detiene y lo dice. `vitest` sin `run` (modo de espera) no ve los cambios del código.

## Arquitectura

**Todo el código sigue `docs/ARQUITECTURA.md`.** La plantilla del servidor es
`empresas` y la del cliente, `terceros` (pantallas de Clientes); copiar su forma.

### Servidor
- Cada módulo (`servidor/src/modulos/<clave>/`) y cada contexto del core
  (`core/identidad`, `core/autorizacion`, `core/configuracion`…) tiene las capas
  `dominio/` (entidades, objetos de valor, errores), `aplicacion/` (un caso de uso
  por clase, puertos, DTO), `infraestructura/` (Drizzle, tablas en
  `persistencia/*.tablas.ts`) y `http/` (controlador, rutas, esquemas Zod). La raíz
  de composición es `modulo.ts` (o `contexto.ts` en el core); la inyección es por
  constructor.
- Lo común está en `core/compartido/`: `UnidadDeTrabajo` (una transacción por caso
  de uso, con RLS de la empresa del contexto), `ErrorEsperado` y sus familias,
  objetos de valor (`Nit`, `Dpi`, `Correo`, `Telefono`), guardias http y dobles de
  prueba.

### Cliente
- Cada módulo (`cliente/src/modulos/<clave>/`) tiene `servicios/` (una clase
  `Api*` sobre `ClienteHttp` y su instancia), `composables/`, `componentes/`,
  `paginas/`, `textos.ts` (nombres de ventanas y menú) y `modulo.ts` (rutas y
  menú). En el core, cada área tiene su subcarpeta (`usuarios/`, `roles/`…).
- La página solo arma: pide un composable (`usar<Pantalla>`) y pasa datos a
  componentes. Las páginas no pasan de 120 líneas.
- Los composables hablan con la API; la lógica pura va en archivos sin Vue
  (`edicion-de-<entidad>.ts`) y tiene pruebas `*.prueba.ts`. Base: `usarCarga`
  (traer datos al abrir) y `usarFormulario` (enviar y repartir errores por campo).
- Los componentes no importan servicios (solo `import type`). Las ventanas de
  edición reciben el objeto con `v-model` (`defineModel`) y emiten `guardar` y
  `cerrar`. Para volver atrás, `EncabezadoPagina` acepta `volver`.
- Piezas comunes para que todas las pantallas se vean igual: `TarjetaDeRegistro`
  (tarjeta de una lista; con `destino` lleva a la ficha), `DatosDelRegistro`
  (datos de una ficha), `utilidades/edicion.ts` (formulario ↔ API, opciones de
  selectores) y los formatos de `utilidades/formato.ts`. Un recurso nuevo se
  genera con `npm run generar -- recurso` en vez de escribirse a mano: de
  catálogo (lista y ventana) o completo (lista, formulario en página y ficha);
  sus campos viven en un solo componente `CamposDe<Entidad>`.
- Avisos y confirmaciones con `usarAvisos()` (`exito`, `error`, `confirmar`);
  `alert`/`confirm` del navegador están prohibidos por ESLint. Fechas y números se
  muestran solo con `utilidades/formato.ts`.

### Módulos
- Cada módulo tiene un `modulo.ts` en el servidor y otro en el cliente, que se
  registran en `modulos/indice.ts`.
- Lo que usan todos los módulos va en `core`. `empresas` es esencial (siempre activo).
- `DefinicionModulo` declara: `dependeDe`, `usaTablasDe` (tablas de módulos que pueden estar apagados; solo orden del migrador y llaves), `permisos`, `recursosConAlcance`,
  `configuracion`, `rutas` y, opcional, `valoresDeSesion(contexto)` (valores de solo lectura que se suman a la sesión; corre dentro de una unidad de
  trabajo con la empresa activa). El registro valida las dependencias al arrancar.
- Lo que solo sirve con otro módulo (permiso, variable, menú, ruta) lo declara con `requiereModulo` o `conAlgunModulo`
  y no se ofrece con él apagado; nunca un `.ver` con datos ni un «ver todos» (`docs/ARQUITECTURA.md` §4.9).
- Los módulos no se importan entre sí para colaborar (salvo los `*.tablas.js` de otro
  módulo, solo desde `infraestructura`, para leer y poner llaves foráneas entre esquemas
  hacia `core`, su `dependeDe` o su `usaTablasDe`, que una prueba revisa; `docs/PLAN.md` §3.2): usan eventos
  (`core/eventos/bus-eventos.ts`). Un módulo sí puede importar de `core`.

### Importar y exportar (Excel)
- Motor en `core/intercambio` (servidor): cada recurso da sus columnas
  (`http/<plural>.columnas.ts`, tipo `Columna`), cómo validar (`validadorDeZod`
  con el esquema del formulario), listar y crear; `crearIntercambio` pone el resto
  y `rutasDeIntercambio` registra `GET …/exportar`, `GET …/plantilla` y
  `POST …/importar?ensayo=true|false`.
- Importar es **todo o nada**, en una sola transacción, con máximo 5,000 filas:
  cada fila pasa por el mismo caso de uso que el formulario y los problemas se
  informan por fila y columna. El ensayo crea todo y lo deshace (así también
  revisa los datos repetidos). Las referencias se escriben por su nombre.
- Seguridad del `.xlsx` importado: máximo 5 MB, 10 solicitudes por minuto por usuario, es decir 5 importaciones con su ensayo (429) y
  `ValidadorDeXlsx` (`infraestructura/zip/`) revisa el zip antes de exceljs: firma, máximo 100 entradas,
  sin macros, `externalLinks` ni `embeddings`, e infla con tope (25 MB por parte, 50 MB en total); a
  exceljs solo le llega un zip nuevo sin compresión con lo ya revisado.
- Permisos propios: `<modulo>.<plural>.importar` (también para bajar la
  plantilla) y `<modulo>.<plural>.exportar`. Ver una lista no da derecho a
  llevársela entera.
- Cliente: `AccionesDeIntercambio` (botones) y `VentanaDeImportacion` (revisar y
  confirmar), con `usarIntercambio` y `intercambioDe(ruta)`. El generador lo
  incluye en cada recurso.

### Base de datos
- **Un esquema de PostgreSQL por módulo** (`pgSchema('<clave>')`); las tablas de
  core viven en `core.*`.
- **Migraciones por módulo** en `modulos/<clave>/migraciones`, generadas con
  `bd:generar`; nunca editar una migración ya aplicada en producción. Las tablas
  viven en `infraestructura/persistencia/*.tablas.ts` (en el core, dentro de cada
  contexto: empresas en `cuentas`, monedas en `monedas`); drizzle-kit solo lee esos.
- La app se conecta como `arrancar_app` (sin privilegios). Las migraciones usan
  `DATABASE_URL_PROPIETARIO`. El migrador da los permisos (GRANT) por esquema y, **en la misma consulta**,
  quita lo que la aplicación nunca debe hacer: `core/base-datos/privilegios-restringidos.ts`
  (`RESTRICCIONES_DE_PRIVILEGIOS`) lista por tabla (de `core` y de los módulos que lo necesiten, `<esquema>.<tabla>`) los privilegios que sobran (`insert`, `update`,
  `delete`) y las columnas que sí se pueden actualizar. Un `revoke` dentro de una migración no sirve: la
  siguiente corrida del migrador lo deshace con el `grant`. **Toda tabla nueva de `core` se clasifica ahí** (una
  prueba falla si falta); un módulo que clasifica una tabla clasifica todas las suyas. Un `42501` por privilegio negado sale como fallo inesperado (500); solo el de RLS es
  «no encontrado».
- `casing: 'snake_case'`: en la base las columnas van en snake_case (`creado_por`) y en
  TypeScript en camelCase (`creadoPor`); Drizzle convierte solo.
- Toda tabla de negocio lleva `...marcasDeTiempo` y `...autoria` (`creado_por`,
  `actualizado_por`), que se llenan solos con el usuario de la transacción. Los
  mapeadores los dejan fuera de la entidad y del DTO.
- **Funciones de la base (R-6):** la aplicación no crea objetos temporales. Toda función de disparador, y toda
  `security definer`, fija `search_path` terminado en `pg_temp`; el migrador lo completa y se detiene si no puede. Una
  `security definer` nueva que no sea de disparador se declara en `core/base-datos/ejecucion-de-funciones*.ts` y hace
  `revoke execute … from public`; una prueba falla si falta.
- Dinero: `numeric(14,2)`, viaja como texto en la API.

### Multiempresa y seguridad (no romper)
- Toda tabla de negocio lleva `empresa_id` y `politicaPorEmpresa()`.
- Toda consulta a esas tablas corre dentro de `UnidadDeTrabajo.ejecutar(contexto, ...)`
  con la transacción en curso; así RLS limita a la empresa activa.
- **Tablas de `core` con RLS por cuenta** (`docs/modulos/diseno-rls-de-core.md`): `core.empresas`,
  `empresa_usuarios`, `roles`, `rol_permisos`, `usuario_roles` y `usuario_permisos` solo se escriben dentro de la cuenta
  de la transacción (`politicasDeEscrituraPorCuenta` y `…De(padre, llave)`; la alta de cuenta fija `app.cuenta_id` y
  `app.usuario_id` al abrir su transacción). `core.empresas` también se **lee** solo dentro de la cuenta: lo que la
  sesión, soporte y la bitácora ven más allá (empresa de la sesión, empresas del usuario, todas, pertenencia del
  usuario a otras cuentas, conteo por cuenta, nombres por id) pasa por seis funciones `security definer`
  (`core.empresa_de_la_sesion`, `empresas_del_usuario`, `todas_las_empresas`, `pertenencia_del_usuario`,
  `resumen_de_cuentas`, `nombres_de_empresas`; sin `execute` para `public`). Una consulta nueva que necesite
  empresas de otra cuenta se suma como función, no abriendo la política. El superacceso solo lo crea el dueño de la
  base (la siembra usa `DATABASE_URL_PROPIETARIO`; un disparador lo impide a `arrancar_app`). Las pruebas que siembran
  cuentas y empresas usan `bdPropietario` (`core/base-datos/sembrado-de-prueba.soporte.ts`).
- Para tablas compartidas por **todas las empresas de una cuenta** (p. ej. `terceros`):
  llevan `cuenta_id` y `politicaPorCuenta()` en vez de `empresa_id`/`politicaPorEmpresa()`.
  La unidad de trabajo también fija `app.cuenta_id`, que siempre sale de la empresa activa.
- Permisos de datos por registro: cada módulo guarda las asignaciones en su propia
  tabla `<esquema>.accesos_a_<plural>` y declara un `AlcanceDeRegistros`
  (`core/base-datos/alcance.ts`) en `recursosConAlcance`; con él construye las
  políticas (`politicasDelRegistroConAlcance`, `politicaPorAlcance`,
  `politicaPorAlcanceOpcional`, `politicasDeTablaDeAccesos`). Una tabla de accesos
  nunca lleva política de `select` con subconsulta (recursión). El disparador
  `core.asignar_registro_al_creador` asigna el registro nuevo a quien lo crea.
  Diseño: `docs/modulos/diseno-accesos-por-modulo.md`.
  La ventana de asignación abre lectura de la tabla protegida y escritura de sus accesos
  solo con `operadorParaAsignar(solicitud, recurso)` (`app.alcance_para_asignar`, exige el
  `permisoAsignar` del recurso); importar desde Excel usa `sinAsignarAlCrear` para no asignar.
- Roles y permisos directos son de la cuenta (`core.usuario_roles`, `core.usuario_permisos`);
  `core.empresa_usuarios` solo dice en qué empresas entra el usuario. Una migración de permisos
  («quien tenía X recibe Y») cubre `core.rol_permisos` **y** `core.usuario_permisos`.
- Cada ruta usa `proteger({ permiso })` (cadena de guardias: sesión → empresa →
  módulo → permiso). El permiso debe estar declarado por un módulo.
- **Permisos por acción** (`docs/PLAN.md` §3.5): cada recurso declara `<modulo>.<plural>.ver`,
  `.crear`, `.editar` (incluye inactivar y reactivar) y `.eliminar` (solo si se puede eliminar);
  cada ruta exige el de su acción real. No existe `gestionar` (salvo `configuracion.gestionar`).
  Las acciones especiales (`.anular`, `.emitir`, `.importar`…) llevan su propio permiso. Nada
  depende del tipo de rol: el acceso total solo significa «todos los permisos asignables».
- Un permiso de configuración de servidor/instalación se declara con
  `soloSuperacceso: true` (`DefinicionPermiso`): ningún rol de cuenta lo recibe,
  ni con acceso total ni asignado a mano (`ResolutorDeAcceso`), y el catálogo de
  permisos asignables no lo ofrece (`configuracion.ver`/`configuracion.gestionar`).
- En el cliente, `v-permiso` y `sesion.puede()` solo ocultan; el servidor valida siempre.
- Superacceso: puede entrar a cualquier empresa; se registra en `core.bitacora_superacceso`.
- **Recursos de auditoría sensibles:** un módulo declara `recursosSensibles` (`recurso` + `permisoParaVer`) en su
  `modulo.ts`; todo lector de `core.auditoria` pasa sus entradas por `filtroDeAuditoria.filtrar(entradas, permisos)`
  (`core/bitacora/filtro-de-auditoria.ts`), que deja `anterior` en `null` sin ese permiso. Una prueba
  (`lectores-de-auditoria.prueba.ts`) obliga a que cada lector nuevo lo use o figure como lector de recursos abiertos.
- **Lecturas reservadas en Contabilidad (P-14):** una línea contable puede llevar `permiso_de_lectura` y `referencia_reservada`
  (el módulo la marca con `reserva` en el evento; hoy, el beneficiario de un embargo con `planilla.embargos.ver`). La unidad de
  trabajo fija `app.lecturas_reservadas` con los permisos de `PERMISOS_DE_LECTURA_RESERVADA` (`core/contratos/contabilidad.contratos.ts`)
  que tiene el usuario; sin ellos, todo lector del tercero de una línea usa las expresiones de `lectura-reservada.ts`
  (`terceroVisible`, `claveDelAuxiliar`…) y muestra la referencia. Una prueba obliga a que un lector nuevo las use.
- **Registros (pino):** `registro-seguro.ts` oculta contraseñas, cuentas bancarias, DPI, documentos y campos de dinero.
- **Auditoría:** todo caso de uso que elimine, inactive, reactive o anule un registro
  llama a `auditoria.registrar` (o `auditarCambioDeEstado`) dentro de su unidad de
  trabajo, con `recurso` `<modulo>.<plural>` y el registro como estaba antes (el
  DTO, nunca contraseñas). `core.auditoria` solo se agrega y se lee (RLS); la
  depura una vez al día `core.depurar_auditoria` según
  `core.auditoria.meses_de_conservacion` (60 por omisión, mínimo 60), salvo los recursos de
  `core.recursos_de_auditoria_permanente` (catálogo que llenan las migraciones de cada módulo): sus entradas no se
  depuran mientras exista la empresa.

### Usuarios
Inicio de sesión con nombre de usuario (solo letras, único en el servidor), no
con correo. Se genera con `NombreDeUsuario` (`core/identidad/dominio/nombre-de-usuario.ts`)
a partir de `nombres` y `apellidos`, que se guardan por separado. El correo es
opcional (solo para informes). Usuario de soporte: `supergod`.

### Configuración por niveles
Empresa → cuenta → instalación (JSON en `RUTA_CONFIG_INSTALACION`) → predeterminado.
Las variables se declaran en el módulo con `definirConfiguracion` (clave
`<modulo>.<grupo>.<nombre>`, esquema Zod, niveles). Se leen con
`LectorDeConfiguracion.obtener(clave, destino)` (`core/configuracion/contexto.ts`);
las `publica: true` llegan al cliente en la sesión (`sesion.config(clave, predeterminado)`).
Las `auditada: true` exigen `motivo` al cambiarlas o restablecerlas y el core deja en la misma transacción una entrada
`configurar` en `<modulo>.configuracion` (valor anterior y nuevo); el módulo que las usa agrega ese recurso a
`core.recursos_de_auditoria_permanente` en una migración suya. Solo se cambian con empresa activa (nivel cuenta o empresa).

### Apariencia
Colores de marca por instalación (panel Soporte → Apariencia). En el cliente
se usan las utilidades `bg-marca`, `text-marca-texto`, `bg-marca-oscuro`,
`bg-acento`, `text-acento-texto`, que se sobrescriben en tiempo de ejecución
(`almacenes/apariencia.ts`). Úsalas solo para la estructura (menú, encabezados,
inicio de sesión); botones y formularios usan la paleta fija (`campo`, `tierra`, `trigo`).

## Convenciones

- Todo en español: código, mensajes, documentación y respuestas.
- Patrones de refactoring.guru cuando aporten (ver tabla en `docs/PLAN.md`);
  no forzarlos.
- TSDoc en funciones públicas; sin comentarios obvios.
- Controladores delgados; reglas en el dominio; orquestación en casos de uso;
  consultas en infraestructura.
- Errores: subclases de las familias de `core/compartido` (`DatoInvalido`,
  `RecursoNoEncontrado`, `ReglaDeNegocioInfringida`…), con código propio; la API
  responde `{ error: { codigo, mensaje, detalles } }`.
- Funciones de hasta 25 líneas, complejidad hasta 8, hasta 3 parámetros y
  archivos de hasta 200 líneas (páginas, 120): ESLint lo marca como error.
- Pruebas junto al código como `*.prueba.ts`.

## Agentes del proyecto (`.claude/agents/`)

| Agente | Modelo | Para |
|---|---|---|
| `contador-guatemala` | Opus | Investigar y validar al 100 % lo contable y fiscal (no escribe código) |
| `arquitecto-de-datos` | Opus | Planificar tablas, RLS, índices y migraciones (no escribe código) |
| `seguridad` | Opus | Planificar y revisar seguridad: archivos, permisos, OWASP (no escribe código) |
| `programador-backend` | Sonnet | Programar el servidor de un paso aprobado |
| `programador-frontend` | Sonnet | Programar las pantallas de un paso aprobado, con buena experiencia de usuario |
| `pruebas-qa` | Sonnet | Probar de punta a punta en el navegador y escribir las pruebas que falten |
| `representante-del-usuario` | Opus | Decidir en nombre del dueño las preguntas de producto, con su criterio anterior; escala solo lo que es suyo (no escribe código) |
| `abogado-laboral-guatemala` | Opus | Validar lo laboral y de seguridad social: Planilla, IGSS, embargos, contratos (no escribe código) |
| `experto-ganadero` | Opus | Validar Ganadería con la práctica real de una finca (no escribe código) |
| `agronomo-guatemala` | Opus | Validar Cultivos y Parcelas con la práctica real de una siembra (no escribe código) |

Regla: **el código lo escribe Sonnet; las decisiones y la planificación, Opus**.
Las preguntas que surjan al diseñar o programar van primero al especialista del tema y luego al
`representante-del-usuario`; al dueño solo llega lo que ese agente escala (dinero, irreversible, cambiar una decisión
suya, riesgo legal serio o la identidad del producto). Cada respuesta del representante se anota en el diseño como
«Respuesta del representante del usuario (fecha)» para que el dueño pueda revisarla.
