# Ayuda dentro de la app: diseño (empieza por «Configurar la empresa»)

**Estado: aprobado por el dueño (2026-12-15); AY-0 hecho.** Versión final del 2026-12-15, con las revisiones de
`representante-del-usuario`, `contador-guatemala` y `seguridad` ya aplicadas. Es un diseño: no se tocó código.

Lo pidió el dueño al abrir la app en el navegador («me da muchas dudas de cómo utilizarla»). Decidió (2026-12-15)
que se haga **ayuda dentro de la app**, para él y para sus futuros clientes, y empezar por «Configurar la empresa»
(empresa, usuarios, roles, módulos y configuración). Hoy no existe ninguna guía de uso.

Lo comprobado en el código para escribirlo:

- El contrato `DefinicionModulo`: `servidor/src/modulos/core/modulos-sistema/definicion-modulo.ts`.
- `proteger()` sin permiso ya existe (sesión + empresa activa; la guardia de módulo solo se suma con `permiso` o
  `modulo`): `servidor/src/modulos/core/compartido/http/guardias.ts`; se usa en `usuarios.rutas.ts`.
- Dónde vive cada dato de «Configurar la empresa» (§3.1, tabla de pasos):
  - el **NIT** y el nombre están en `core.empresas` y se editan en la ventana «Editar empresa»;
  - la **razón social** y el nombre comercial están en `empresas.datos_fiscales` (sección «Datos fiscales» de la
    ficha; `PUT /empresas/:id/datos-fiscales` con `empresas.editar`, lectura con `empresas.ver`);
  - la **fecha de inicio** está en `empresas.cargas_iniciales` (sección «Carga inicial» de la ficha;
    `PUT /empresas/:id/carga-inicial` con `empresas.editar`, lectura con `empresas.ver`). El permiso `empresas.editar`
    se declara como «Editar empresas, sus datos fiscales y su fecha de inicio». Por eso el paso de la fecha **sí** usa
    `empresas.editar` (más `empresas.ver`); los permisos `empresas.carga-inicial.*` son para cerrar, reabrir y ver
    cierres, no para fijar la fecha. Esto corrige una observación de la revisión del representante;
  - los **regímenes de IVA e ISR** están en `libro-de-compras` (`/libro-de-compras/empresas/:id/datos-fiscales`, con
    `modulo: 'libro-de-compras'` y permisos `empresas.ver` / `empresas.editar`).

---

## 1. Principios

1. **La ayuda dice lo que el usuario puede hacer.**
   - Ningún paso, enlace ni texto manda a una pantalla que la persona no puede abrir: se filtra por `sesion.puede()`
     y `sesion.moduloActivo()` (en el cliente solo oculta; el servidor valida siempre).
   - Lo que solo hace soporte se dice así: «Esto lo activa soporte», con el contacto de soporte. Eso incluye activar
     módulos, la pantalla Configuración, monedas y parámetros legales.
2. **Lenguaje de negocio, no técnico.**
   - Se trata de «usted», como ya hace la app («Pida…», «Indique…»).
   - Sin claves técnicas (`usuarios.ver`), sin «RLS», sin «módulo esencial».
   - Frases cortas, con un verbo al inicio de cada paso.
3. **Nada supone un rubro ni un régimen.**
   - Los ejemplos son variados: «sucursal, finca, bodega, oficina», «tienda, taller, finca».
   - Lo fiscal se escribe en condicional: «Si su empresa retiene IVA…».
   - Todo texto fiscal lo valida `contador-guatemala` antes de programarlo.
4. **Lo que se marca solo se calcula en el servidor con los datos reales. Los textos viven en el cliente.**
   - El servidor solo responde «hecho / no hecho / desconocido» por clave de paso.
   - Los textos viajan en el paquete del cliente: no hay llamadas extra. Es coherente con «solo con conexión».
5. **Cada módulo aporta su ayuda sin importar a otros.** Es el mismo patrón de `secciones` (cliente) y
   `valoresDeSesion` (servidor); el core junta lo que aportan los módulos activos.
6. **La ayuda no tapa defectos.** Lo que hoy confunde por un error se corrige aparte (AY-7, AY-7b), no se explica.
7. **Cada frase que describe lo que hace la app se comprueba contra el código** antes de escribirla, y `pruebas-qa`
   la confirma en el navegador. Si una frase no es cierta, se corrige el texto, no el código. *(Respuesta del
   representante del usuario, 2026-12-15.)*

---

## 2. Las cuatro piezas de ayuda

### 2.1 Guía «Primeros pasos» en Inicio

**Qué ve el usuario.** Una tarjeta encima de «Accesos rápidos» en `PanelInicio.vue`:

```
Ponga en marcha su empresa                                  3 de 6 listos  [Ocultar]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Configurar la empresa
 ✔ Datos de la empresa: NIT y nombre o razón social
 ✔ Datos fiscales: tipo de persona, régimen de IVA e ISR y si retiene impuestos
 ○ Fecha de inicio                        ¿Por qué? ▾             [Ir a la empresa →]
 ○ Roles: qué puede hacer cada puesto     [No lo necesito]        [Ir a Roles →]
 ○ Usuarios: dé acceso a su equipo        [No lo necesito]        [Ir a Usuarios →]
 – Localidades (opcional): sucursales, fincas, bodegas…            [Ir a Localidades →]
 Sus módulos: Clientes, Libro de compras, Bancos…  ¿Necesita otro o cambiar un ajuste? Soporte: <contacto>
```

(«Datos fiscales» solo aparece si Libro de compras está activo.)

**Tres tipos de paso:**

| Tipo          | Cómo se marca                                                                  | Ejemplo                                            |
| ------------- | ------------------------------------------------------------------------------ | -------------------------------------------------- |
| `automatico`  | Lo calcula el servidor con los datos reales.                                   | NIT registrado; fecha de inicio guardada.          |
| `si-aplica`   | Automático, más un botón «No lo necesito» que lo marca como omitido.           | Roles y usuarios (quien trabaja solo no los usa).  |
| `informativo` | No tiene casilla; solo explica.                                                | «Sus módulos y ajustes».                           |

**Comportamiento:**

- **Filtro.** Solo se muestran los pasos de módulos activos cuyos permisos tiene el usuario.
  - Si no queda ningún paso con casilla, la guía no aparece (tampoco el paso informativo «Sus módulos y ajustes»,
    que solo se muestra junto a otros pasos visibles). Un empleado sin permisos de administración no la ve.
  - Así no hace falta preguntar «¿a quién se le muestra?»: depende de los permisos, no del tipo de rol (PLAN §3.5).
    El superacceso la ve como cualquier usuario con todos los permisos, sin atajos ni pantalla especial. *(Respuesta
    del representante del usuario, 2026-12-15.)*
- **Ocultar, por grupo.** El botón «Ocultar» esconde el grupo. «Guía de inicio» en el pie del menú la vuelve a
  abrir. Si después aparece un grupo nuevo (por ejemplo «Saldos iniciales»), la guía oculta muestra una sola línea:
  «Hay pasos nuevos: Saldos iniciales. Ver». *(Respuesta del representante del usuario, 2026-12-15.)*
- **Omitir no esconde para siempre.** Un paso omitido con «No lo necesito» se ve tachado y con «Volver a mostrar».
  *(Respuesta del representante del usuario, 2026-12-15.)*
- **Lista.** Cuando todos los pasos quedan hechos u omitidos, el grupo se pliega solo a una línea: «Su empresa está
  lista. Ver la guía».
- **Grupos.** Por ahora solo «Configurar la empresa». Los siguientes («Saldos iniciales y cierre de carga»,
  «Bancos», «Contabilidad»…) se suman en AY-10 en adelante, sin cambiar la pieza.
- **Expandible.** Cada paso pendiente se abre con «¿Por qué?», con 1 o 2 frases y la palabra del glosario si aplica.
- **Si el servidor falla** (paso con `hecho: null`), el paso se muestra sin casilla y no se rompe Inicio.
- **Apagado por soporte.** Si `core.ayuda.mostrar_primeros_pasos` es `false`, la guía no aparece (§3.2).

### 2.2 Ayuda en cada pantalla

Se agrega un botón «¿Cómo se usa?» (icono `CircleHelp` + texto, no solo icono) junto al título, en
`EncabezadoPagina.vue`, con una prop nueva `ayuda?: AyudaDePantalla`. Abre `VentanaDeAyuda.vue`, montada sobre
`VentanaModal`.

Contenido fijo, en este orden y omitiendo las secciones vacías:

1. **Para qué sirve.** Una o dos frases.
2. **Antes de empezar.** Requisitos, cada uno con enlace a su pantalla si el usuario puede abrirla. Si no puede:
   «pídalo a quien administra la cuenta» o «a soporte».
3. **Cómo se hace.** De 3 a 6 pasos numerados.
4. **Preguntas frecuentes.** Pregunta y respuesta, plegables.
5. **Palabras que conviene saber.** Términos del glosario central.

El glosario se escribe una sola vez en `cliente/src/modulos/core/ayuda/glosario.ts`. Términos iniciales:

- **empresa** («una empresa es un NIT; varias fincas o tiendas del mismo NIT son localidades»);
- empresa activa;
- desactivar;
- carga inicial;
- fecha de inicio;
- **balance de apertura** («en Arrancar: el balance con el que empieza a usar el sistema; no es un trámite nuevo ante
  la SAT ni ante el Registro Mercantil»; texto del contador, §4);
- rol;
- permiso directo;
- acceso total;
- «ver todos» (alcance);
- soporte.

Los términos fiscales (NIT, régimen de IVA, régimen de ISR, agente de retención, tipo de persona) se suman en AY-6,
validados por el contador.

### 2.3 Estados vacíos que llevan al siguiente paso

**Lista vacía.** `EstadoVacio` ya tiene `titulo`, `descripcion` y un slot.

- Se estandariza que cada lista pase `descripcion` y una acción, ambas desde el archivo de ayuda: «Crear el primero»
  si `puede(<crear>)`; si no, una frase de a quién pedirlo.
- Se agrega estado vacío donde falta: Roles, Empresas, Usuarios y Configuración.

**Falta un requisito.** Pieza nueva `AvisoDeRequisito.vue`, presentacional, con `mensaje`, `ruta?`,
`textoDelEnlace?` y `quienLoHace?`. Ejemplo: «Para emitir un cheque primero necesita una cuenta bancaria con
chequera. [Crear cuenta bancaria →]».

- Un enlace a otro módulo va por ruta (texto). No hay importación, así que se cumple `prohibirOtrosModulos`.
- El composable decide si se muestra el enlace con `moduloActivo` y `puede`.
- `ruta` es siempre **interna**: empieza con `/` y no con `//`, y se pinta con `RouterLink` (S-9, §3.4).

**Lista vacía por alcance.** Localidades, bodegas, cajas, fondos y grupos de pago se ven vacíos si nada está
asignado al usuario. Si el usuario no tiene «ver todos», el vacío lo dice: «Puede que existan registros que no le
han asignado. Pida a quien administra la cuenta que se los asigne».

### 2.4 Ayuda en campos difíciles

- Lo breve sigue en la prop `ayuda` (una línea). Se agrega `ayuda` a `CampoSelector.vue`, que hoy no la tiene.
- Pieza nueva `AyudaAmpliada.vue`: un enlace «Más información» bajo el campo.
  - Despliega un párrafo **en la misma página**, no un tooltip (en el celular no hay «pasar el mouse»).
  - Lleva `aria-expanded` y `aria-controls`.
  - Puede traer «Dónde lo encuentro» (por ejemplo, la constancia del RTU, que se descarga en Agencia Virtual SAT).
- Primeros campos:
  - **Empresa:** NIT, «Nombre o razón social» frente a nombre comercial, fecha de inicio, «Empresa activa».
  - **Usuario:** usuario para iniciar sesión, contraseña inicial, empresas a las que entra.
  - **Rol:** acceso total.
  - **Fiscales (AY-6):** tipo de persona, régimen de IVA, régimen de ISR, agente de retención.
  - Los roles de enlace contables quedan para el grupo Contabilidad (AY-14).

---

## 3. Qué hace el servidor y qué hace el cliente

### 3.1 Servidor: el avance de la puesta en marcha

**Contrato nuevo** en `DefinicionModulo`, opcional, junto a `valoresDeSesion`. Por la revisión de seguridad (S-1) un
paso exige **varios** permisos: el de **leer** el dato que consulta y el de la **acción** a la que lleva.

```ts
/** Paso de la guía «Primeros pasos» cuyo estado se calcula con los datos de la empresa activa. */
export interface DefinicionPasoDePuestaEnMarcha {
  /** `<modulo>.<paso>`, p. ej. `empresas.nit`. La misma clave usa el cliente para sus textos. */
  clave: string;
  /**
   * Permisos que se exigen **todos**: al menos el `.ver` del dato consultado y el de la acción a la que lleva.
   * Sin ellos el paso no se calcula ni se devuelve.
   */
  permisos: readonly string[];
  /**
   * Corre dentro de la unidad de trabajo (de solo lectura) de la empresa activa, bajo RLS.
   * Es un `select exists(...)` sobre tablas de su módulo o de `core`: no usa el mediador, ni `for share` o
   * `for update`, ni `nextval`; nunca escribe ni devuelve conteos.
   */
  hecho(contexto: ContextoEmpresa): Promise<boolean>;
}
// en DefinicionModulo:
puestaEnMarcha?: readonly DefinicionPasoDePuestaEnMarcha[];
```

**Validaciones del registro de módulos al arrancar:**

- la clave empieza con la clave del módulo y no se repite;
- cada permiso está declarado;
- cada permiso es del propio módulo, de `core`, de un módulo esencial (`empresas`) o de su `dependeDe` (S-3). Así el
  paso fiscal de `libro-de-compras` puede pedir `empresas.ver` y `empresas.editar`;
- la lista tiene al menos un permiso `.ver` (o el revisor de Opus justifica la excepción en el código).

**Endpoint** `GET /api/puesta-en-marcha`, en un contexto nuevo `core/puesta-en-marcha/` con sus capas.

- `proteger()` sin permiso: sesión + empresa activa. Queda abierto a cualquier miembro con empresa activa, y está
  bien así: solo devuelve lo que ese usuario ya puede leer.
- Límite: 30 solicitudes por minuto por usuario (`app.rateLimit`, como en `cuentas-por-cobrar/http/funciones.rutas.ts`)
  (S-4).
- Cabecera `Cache-Control: private, no-store` en la ruta (S-6). Se confirma que el service worker no la guarda.
- Caso de uso `ConsultarAvanceDePuestaEnMarcha`:
  1. toma los pasos de los módulos **activos** de la cuenta (`solicitud.contexto.modulosActivos`), **antes** de mirar
     permisos (S-3);
  2. filtra por los permisos efectivos **ya resueltos** de la solicitud (`solicitud.contexto.permisos`); no vuelve a
     llamar a `ResolutorDeAcceso` (S-12);
  3. ejecuta los `hecho` con `UnidadDeTrabajo.consultar(contexto, trabajo)`: una transacción de **solo lectura desde el
     `BEGIN`** (`begin read only`), con RLS de la empresa activa, `statement_timeout` de 2 s y `lock_timeout` de 1 s
     fijados con `set_config(..., true)` en el mismo `select` de las variables de seguridad (S-4). Lanza un error de
     programación si ya hay una unidad de trabajo en curso. Abrirla no escribe nada (la bitácora de superacceso solo se
     escribe al cambiar de empresa). Hay además un **presupuesto total de 5 s** por solicitud: los pasos que no alcanzan
     a empezar dan `hecho: null`;
  4. corre los pasos **en serie**, uno tras otro (nunca con `Promise.all`: comparten una conexión) y aísla cada uno con un **punto de guardado (savepoint**, `UnidadDeTrabajo.aislar()`**)**: si un `hecho` falla, ese paso da `hecho: null` y los
     demás siguen (sin savepoint, PostgreSQL deja abortada la transacción entera);
  5. responde `{ pasos: [{ clave, hecho: boolean | null }] }`.
- **Errores y registros (S-5).** Al cliente solo `{ clave, hecho: null }`, sin texto del error. En pino: `clave`,
  `empresaId` y el código de PostgreSQL que da `codigoDePostgres(error)` (`errores-de-postgres.ts`; lee `cause.code` del
  `DrizzleQueryError` sin el mensaje, que trae la consulta y los parámetros), pasando por `registro-seguro.ts`.
- **Límites (constantes junto a `tiempos-de-espera.ts`, no configurables):** `statement_timeout` 2 s, `lock_timeout` 1 s,
  presupuesto de la solicitud 5 s y 30 solicitudes por minuto por usuario.
- **Sin fugas.** Solo booleanos de la empresa activa, solo de pasos cuyos permisos (todos) tiene el usuario. Nunca
  conteos.
- **Por qué no va en `valoresDeSesion`:** la sesión se carga una vez y el avance cambia mientras el usuario trabaja.
  Inicio vuelve a pedir el avance cada vez que se abre.

**Localidades (S-2): sin función `security definer`.** La propuesta del borrador
(`empresas.empresa_tiene_localidades()`) se descarta por recomendación de `seguridad`: con `crear` y sin `ver-todas`
diría si existen localidades que no le asignaron. En su lugar:

- el paso se calcula con una consulta normal bajo RLS y se ofrece solo a quien tiene `empresas.localidades.ver`,
  `empresas.localidades.ver-todas` **y** `empresas.localidades.crear` (con `ver-todas`, `ResolutorDeAcceso` da alcance
  total y RLS devuelve todas las localidades de la empresa: no hay «pendiente» falso; `.ver` se suma para que el enlace
  no lleve a una lista que la persona no puede abrir);
- para los demás, el paso queda `informativo`.

Lo confirmó `arquitecto-de-datos` (2026-12-15). El representante ya había decidido que, sin la función, el paso queda
informativo para quien no puede calcularlo. *(Respuesta del representante del usuario, 2026-12-15.)*

**Pasos del servidor para «Configurar la empresa»:**

| Clave                             | Módulo           | Permisos (todos)                                         | Hecho cuando                                                                                       |
| --------------------------------- | ---------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `empresas.nit`                    | empresas         | `empresas.ver`, `empresas.editar`                        | La empresa activa tiene NIT y no es «CF».                                                          |
| `empresas.razon-social`           | empresas         | `empresas.ver`, `empresas.editar`                        | Tiene «nombre o razón social» en `empresas.datos_fiscales`.                                        |
| `empresas.fecha-de-inicio`        | empresas         | `empresas.ver`, `empresas.editar`                        | Tiene fecha de inicio en `empresas.cargas_iniciales`.                                              |
| `empresas.localidades`            | empresas         | `empresas.localidades.ver`, `empresas.localidades.ver-todas`, `empresas.localidades.crear` | Existe al menos una localidad activa (consulta normal bajo RLS).                             |
| `core.roles`                      | core             | `roles.ver`, `roles.crear`                               | La cuenta tiene más de un rol (filtro escrito por cuenta: lectura sin RLS).                        |
| `core.usuarios`                   | core             | `usuarios.ver`, `usuarios.crear`                         | La empresa activa tiene más de un miembro activo (filtro escrito por empresa: lectura sin RLS).   |
| `libro-de-compras.datos-fiscales` | libro-de-compras | `empresas.ver`, `empresas.editar`                        | Tiene la vigencia base (`vigente_desde` nulo) en `libro_de_compras.datos_fiscales_de_empresa`.     |

En pantalla, `empresas.nit` y `empresas.razon-social` son **una sola línea** («Datos de la empresa: NIT y nombre o
razón social»): hecha cuando las dos claves lo están. *(Respuesta del representante del usuario, 2026-12-15.)* La
regla de `core.roles` queda simple («más de un rol»), también por decisión del representante.

### 3.2 Configuración (`definirConfiguracion`, en el core)

| Clave                                | Esquema                                                        | Niveles                      | Pública | Para qué                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------- | ---------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------ |
| `core.ayuda.mostrar_primeros_pasos`  | booleano, `true`                                               | instalación, cuenta, empresa | sí      | Que soporte apague la guía, por ejemplo a un cliente que migra acompañado.                                         |
| `core.ayuda.contacto_de_soporte`     | texto de hasta 200 caracteres, sin saltos de línea ni caracteres de control; vacío por omisión | instalación, cuenta | sí | Lo que dice «Soporte: …» en la guía, en `SinPermiso` y en las ayudas. Vacío: «Comuníquese con quien le vendió el servicio». |

- `contacto_de_soporte` va a nivel **instalación y cuenta**, para que soporte ponga otro contacto a una cuenta que
  atiende un asesor o distribuidor. *(Respuesta del representante del usuario, 2026-12-15.)* Seguridad pedía solo
  instalación (S-8); se acepta el nivel cuenta porque `configuracion.gestionar` es `soloSuperacceso`: ningún rol de
  cuenta puede escribir ese valor en ningún nivel.
- El contacto se muestra **siempre con interpolación** `{{ }}`, nunca con `v-html`; se agrega la regla de ESLint
  `vue/no-v-html` si falta. Si algún día se vuelve enlace, solo con `https:`, `tel:` o `mailto:` (S-8).

**Ocultar y omitir pasos son preferencias de cada usuario**, no configuración (el usuario no ve la pantalla
Configuración, que es solo de soporte). *(Respuesta del representante del usuario, 2026-12-15: aprobado para esta
etapa.)*

- Primera etapa: `localStorage`, con la clave `arrancar.guia.<usuarioId>.<empresaId>` y el patrón protegido
  (try/catch) de `usar-plegables-abiertos.ts`. Guarda los grupos ocultos y los pasos omitidos.
- Perderlas solo vuelve a mostrar la guía: lo hecho se recalcula.
- El servidor nunca lee ni confía en «omitido» (S-11). Si más adelante se quiere recordar entre equipos, va una tabla
  `core.preferencias_de_usuario` (escritura con CSRF, RLS por usuario y clasificada en
  `RESTRICCIONES_DE_PRIVILEGIOS`). No se hace ahora.

### 3.3 Cliente: dónde vive cada cosa

**Tipos** (`cliente/src/modulos/core/tipos.ts`):

```ts
interface AyudaDePantalla {
  para: string;
  antes?: RequisitoDeAyuda[];          // { texto, ruta?, permiso?, modulo?, quien?: 'cuenta' | 'soporte' }
  pasos?: string[];
  preguntas?: { pregunta: string; respuesta: string }[];
  terminos?: ClaveDeGlosario[];
}
interface PasoDeGuia {
  clave: string;                       // nombre del paso en el cliente
  clavesDelServidor?: string[];        // hecho si todas lo están; null si alguna es null; sin claves = 'informativo'
  grupo: 'configurar-empresa';         // crece con cada AY de módulo
  orden: number;                       // centenas por módulo (ver §4, orden de los pasos)
  tipo: 'automatico' | 'si-aplica' | 'informativo';
  titulo: string; porQue: string;
  ruta?: RutaInterna; permisos?: string[]; opcional?: boolean;
}
// DefinicionModuloCliente:
primerosPasos?: PasoDeGuia[];
```

`RutaInterna` es un texto que empieza con `/` y no con `//` (S-9).

**Textos:** en un archivo nuevo por módulo, `cliente/src/modulos/<m>/ayuda.ts` (no en `textos.ts`, que pasaría de
200 líneas). *(Respuesta del representante del usuario, 2026-12-15: textos en el cliente, estado en el servidor, sin
ayuda editable.)*

- Exporta las ayudas de pantalla (`AYUDA_CORE.usuarios`…), los vacíos (`VACIOS_CORE.usuarios`) y los
  `primerosPasos`. Si crece, se divide en `ayuda/<area>.ts`.
- Las descripciones que llegan del servidor (permisos, variables, módulos) siguen siendo fuente única; solo se revisa
  su redacción.

**Piezas nuevas de `core/componentes/`** (presentacionales, sin servicios): `VentanaDeAyuda.vue`,
`AyudaAmpliada.vue`, `AvisoDeRequisito.vue`, `GuiaDePrimerosPasos.vue` y `PasoDeLaGuia.vue`, y `BotonDeGuia.vue` para
el pie del menú (`DisenoPrincipal.vue` ya va en 152 de 200 líneas).

**Lógica pura** en `core/ayuda/`, con sus pruebas `*.prueba.ts`:

- `juntar-pasos.ts`: junta los pasos de los módulos activos, filtra por `puede`, ordena, cruza con el estado del
  servidor y lo omitido, y descarta toda `ruta` que no sea interna;
- `estado-de-la-guia.ts`: lee y guarda en `localStorage` (grupos ocultos, pasos omitidos);
- `glosario.ts`.

**Composable** `core/composables/usar-primeros-pasos.ts`: usa `usarCarga` para traer `/puesta-en-marcha` con
`ApiPuestaEnMarcha` (en `core/servicios/`). Se monta en `PanelInicio.vue` (hoy 46 líneas).

**Pruebas de cobertura:**

- recorre las páginas de `core` y `empresas` y falla si un `EncabezadoPagina` no recibe `ayuda` (se extiende módulo
  por módulo);
- recorre todas las ayudas y pasos y falla si una `ruta` no es interna (S-9).

### 3.4 Resumen de las condiciones de seguridad

Todas vienen de la revisión de `seguridad` (2026-12-15) y son obligatorias en AY-1 a AY-4 y AY-7:

| #    | Condición                                                                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------- |
| S-1  | `permisos` en lista, todos exigidos: el `.ver` del dato y la acción.                                             |
| S-2  | Localidades sin `security definer`: solo con `ver-todas` + `crear`; para los demás, informativo.                |
| S-3  | Filtrar primero por módulo activo; permisos de un paso solo del propio módulo, `core`, esencial o `dependeDe`. |
| S-4  | Unidad de trabajo de solo lectura, `statement_timeout` 2 s, `lock_timeout`, savepoint por paso, 30 por minuto.  |
| S-5  | Sin texto del error en la respuesta; en pino solo `clave`, `empresaId` y `code`.                                 |
| S-6  | `Cache-Control: private, no-store`; el service worker no la guarda.                                              |
| S-7  | `SinPermiso`: `motivo` de lista cerrada (`modulo` / `permiso`); el nombre del módulo sale del registro por clave validada; el contacto, solo de la sesión. |
| S-8  | Contacto con interpolación, nunca `v-html`; Zod sin saltos ni caracteres de control.                             |
| S-9  | Rutas de ayuda solo internas, con `RouterLink`, y prueba de cobertura.                                           |
| S-10 | «Sus módulos y ajustes» solo junto a otros pasos visibles.                                                       |
| S-11 | El servidor nunca confía en «omitido».                                                                           |
| S-12 | Permisos y módulos de `solicitud.contexto`; sin volver a resolver.                                               |
| S-13 | AY-9 (guía de soporte): `proteger({ soloSuperacceso: true })`, funciones `security definer` que exigen `core.transaccion_de_superacceso()`, solo booleanos, registro en `core.bitacora_superacceso`; revisión de seguridad antes. |

**Pruebas mínimas de AY-1 y AY-2:**

1. Usuario sin ningún permiso de los pasos: `200` con `{ pasos: [] }`.
2. Rol con solo `usuarios.crear`: no recibe `core.usuarios` (S-1).
3. Libro de compras apagado con permisos de empresas: no hay paso fiscal y su `hecho` no se llama (espía) (S-3).
4. Dos empresas de cuentas distintas, y dos de la misma cuenta: el dato de B no cambia el estado de A.
5. Un paso que lanza error: los demás responden; el que falló da `null` sin texto del error (S-4, S-5).
6. Un `hecho` que intenta `insert` falla y da `null` (transacción de solo lectura).
7. Cabecera `Cache-Control: private, no-store` y 429 al pasar el límite.
8. Sin sesión: `401`. Sin empresa activa: el error de `FaltaLaEmpresaActiva`.
9. Soporte en una empresa ajena: recibe los pasos y no lee fuera de esa empresa.
10. Localidades: con `crear` sin `ver-todas` (o sin `ver`) no recibe `empresas.localidades`.
11. Roles y usuarios: dos cuentas distintas; los roles y miembros de la otra no cambian el estado (filtro escrito, lectura sin RLS).

---

## 4. Textos de «Configurar la empresa»

El tono lo aprobó el representante (usted, verbo al inicio, frases cortas) y lo fiscal y contable lo corrigió el
contador (2026-12-15). Antes de programarlos se comprueban contra el código (principio 7).

### Orden de los pasos de la guía

*(Respuesta del representante del usuario, 2026-12-15.)*

1. **Datos de la empresa: NIT y nombre o razón social** (un paso; las dos claves del servidor).
2. **Datos fiscales: tipo de persona, régimen de IVA e ISR y si retiene impuestos** (solo con Libro de compras; nombre
   corregido por el contador, 2.6).
3. **Fecha de inicio.**
4. **Roles** (si aplica).
5. **Usuarios** (si aplica).
6. **Localidades** (opcional).
7. **«Sus módulos y ajustes»** (informativo).

El contador sugiere poner Localidades antes de Usuarios, por la forma de trabajar y no por algo fiscal («al dar
acceso ya existe qué asignar»). Lo vuelve a mirar el representante en AY-4, cuando revisa el orden en pantalla.

**Con Contabilidad activa** (contador, 2.8), la puesta en marcha completa sigue este orden, y **«Cerrar la carga» es
siempre el último paso**: datos y fecha de inicio → saldos iniciales por módulo → inicio contable → nomenclatura →
roles de enlace → partida de apertura del contador → revisar → cerrar la carga. Sin Contabilidad, el orden de los
grupos de AY-10 en adelante sirve tal cual. Se resuelve con `orden` y con `AvisoDeRequisito`, sin una pieza nueva.

### Inicio, cabeza de la guía

«Ponga en marcha su empresa. Siga estos pasos en orden; se marcan solos cuando los completa.»

### Elegir empresa

«Todo lo que registre queda en la empresa activa, la que eligió aquí. Si administra varias, cambie de empresa en el
menú lateral antes de registrar.»

### Empresas (lista)

- Para: «Aquí están las empresas de su cuenta. Cada una lleva su propia contabilidad, bancos y documentos; los
  clientes y proveedores se comparten entre todas.»
- Pasos:
  1. Pulse Editar en su empresa y complete el NIT.
  2. Abra su empresa y, en «Datos fiscales», complete el nombre o razón social; en «Carga inicial», la fecha de
     inicio.
  3. **Cree una empresa por cada NIT.** Si su NIT tiene varias fincas, tiendas o establecimientos, no cree otra
     empresa: regístrelos como Localidades. Si tiene otra empresa (otro NIT), créela con «Nueva empresa» y luego
     elíjala en el menú. *(Contador 2.1 y representante P12.)*
- Pregunta: «¿Por qué dice “Activa ahora” y “Desactivada”? “Activa ahora” es la empresa con la que está trabajando.
  “Desactivada” es una empresa que ya no usa: no aparece en el menú, pero sus datos se conservan.»
- **Aviso al crear una empresa:** «Empresa creada. Recuerde: una empresa por NIT. Siguiente paso: elíjala en el menú y
  complete sus datos fiscales y su fecha de inicio. Usted ya entra a ella; las demás personas no, hasta que les dé
  acceso en Usuarios.»
  - Comprobado en el código: `RegistrarEmpresa.darAccesoAlCreador` da acceso al creador solo si es miembro de la
    empresa activa; soporte con superacceso no queda como miembro. Por eso el aviso dice «Usted ya entra» solo cuando
    quien la crea es miembro; para soporte se omite esa frase. `pruebas-qa` lo confirma en el navegador.

### Ficha de la empresa

- Para: «Datos con los que su empresa aparece en documentos y reportes.»
- **NIT** (ayuda breve): «Su NIT, tal como aparece en el RTU.» Nada de «CF» aquí: «CF» es solo para compradores
  consumidores finales y va en la ayuda de clientes y ventas (contador 2.7).
- **Nombre o razón social** (etiqueta y ayuda ampliada; contador 2.2): «Nombre o razón social tal como aparece en su
  constancia del RTU. Si es persona individual, su nombre completo. El nombre comercial es el de su negocio o
  establecimiento y puede ser distinto.» Dónde lo encuentro: «En su constancia del RTU, que se descarga en Agencia
  Virtual SAT.»
- **Fecha de inicio** (ayuda ampliada; contador 2.3 y 2.4, representante P4): «Es el día desde el que va a registrar
  todo en Arrancar. No es la fecha en que se fundó la empresa ni la de su inscripción en la SAT. Lo mejor es el 1 de
  enero, porque el año fiscal empieza ese día. Si no, el primer día de un trimestre (enero, abril, julio u octubre)
  o, como mínimo, el primer día de un mes, porque el IVA se declara por mes. Lo anterior entra como saldos iniciales
  al cierre del día anterior: bancos y caja, facturas que le deben y que usted debe (una por una), inventario,
  activos, impuestos pendientes y, si lo tiene, su crédito fiscal de IVA. Su contador los saca de su último balance.
  Elíjala con cuidado: después de cargar saldos o cerrar meses ya no se puede mover libremente.» (La última frase la
  confirma el contador en AY-6.)
- **Carga inicial** (contador 2.5): «Mientras está abierta puede cargar y corregir saldos iniciales. Ciérrela cuando
  haya cargado todos sus saldos y los haya revisado. Si lleva contabilidad, los saldos deben cuadrar con el balance
  general al día anterior a su fecha de inicio, firmado por su contador. Puede adjuntarlo, pero no es obligatorio.»
- El grupo completo se explica en la guía «Saldos iniciales» (AY-10).

### Localidades

- Para: «Los lugares donde opera su empresa: sucursales, fincas, bodegas, oficinas, tiendas. Otros módulos los usan
  para separar sus registros. Varias fincas o tiendas del mismo NIT son localidades de una misma empresa.»
- Vacío: «Todavía no hay localidades. Si su empresa opera en un solo lugar, cree una con ese nombre.» Botón «Crear la
  primera».

### Roles

- Para: «Un rol es un puesto de trabajo (por ejemplo Contador, Cajero, Encargado) con lo que ese puesto puede ver y
  hacer. Cree los roles una vez y asígnelos a las personas.»
- Pasos:
  1. Pulse «Nuevo rol» y póngale el nombre del puesto.
  2. Marque lo que puede ver y hacer.
  3. Asigne el rol en Usuarios.
- Preguntas:
  - «¿Rol o permiso directo? El rol sirve para varias personas; el permiso directo es una excepción para una sola
    persona.»
  - «¿Por qué no puedo eliminar un rol? Porque alguien lo tiene asignado: quíteselo primero.» (Comprobado:
    `RolAsignadoAUsuarios`, «El rol está asignado a usuarios; reasígnelos antes de eliminarlo».)
- Acceso total (ayuda ampliada): «Un rol con todos los permisos que se pueden asignar en la cuenta, incluso los de
  módulos que se activen después. No incluye lo que solo hace soporte (activar módulos, ajustes del servicio). Debe
  existir al menos un rol así.» (Comprobado: `SeNecesitaUnRolConAccesoTotal`.)

### Usuarios

- Para: «Las personas que entran a su cuenta. Para cada una decide a qué empresas entra y, con sus roles, qué puede
  hacer.»
- Antes: «Cree primero los roles» (enlace a Roles).
- Pasos:
  1. «Nuevo usuario»: escriba nombre y apellidos; el usuario para iniciar sesión se sugiere solo.
  2. Ponga una contraseña inicial y entréguesela en persona o por un mensaje privado; pídale que la cambie al
     entrar, con el botón de la llave que verá junto a su nombre, al pie del menú (en el celular, abra primero el menú).
     *(Representante P12; botón descrito el 2026-12-16. En el código no hay cambio obligatorio al primer ingreso, así
     que la segunda parte va; `pruebas-qa` lo confirma.)*
  3. Marque las empresas a las que entra y asígnele un rol.
- Aviso al guardar sin roles ni permisos (en el cliente): «Este usuario todavía no podrá ver nada: asígnele un rol.»
- Pregunta: «Le di acceso y no ve las localidades. Algunos registros se asignan uno por uno: asígneselos desde
  Localidades o dele el permiso de ver todas.»

### Permisos de un usuario

«Lo que la persona puede hacer es la suma de sus roles y sus permisos directos. Use permisos directos solo para
excepciones.»

### Paso informativo «Sus módulos y ajustes»

«Su cuenta tiene estos módulos: … Para activar otro o cambiar un ajuste (formato de fecha, tarifas, etc.)
comuníquese con soporte: <contacto>.»

### Textos que el contador deja para grupos posteriores

- **AY-14, inicio contable** (2.9): «La fecha de inicio contable es igual o posterior a la de la empresa. Si empieza a
  mitad de año, su contador incluye en la partida de apertura los ingresos y gastos que lleva el año, no solo el
  balance.»
- **AY-14, nomenclatura** (2.10): «Use la plantilla o la de su contador; la ley no impone un catálogo de cuentas. Sí
  debe llevarse por partida doble y con orden.»
- **AY-14, roles de enlace** (2.11): cada rol lleva un «Úselo si…», por ejemplo «Si su empresa retiene IVA o ISR,
  enlace aquí la cuenta de retenciones por pagar; si no retiene, déjelo sin cuenta.»
- Antes de citar en la app los artículos 374 y 377 del Código de Comercio, se comprueba su numeración en el texto
  oficial (las fuentes secundarias no coinciden).

### Textos ya programados que AY-6 revisa (`libro-de-compras/textos.ts`)

| Texto                                                                         | Acción                                                                                                                                       |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENTES_DE_RETENCION_DE_IVA.otro`: «Otro (designado por la SAT o con contabilidad completa)». | Quitar «o con contabilidad completa» (llevar contabilidad completa no hace agente de retención del IVA; Decreto 20-2006).        |
| `agenteIvaAyuda`: «el agente de retención del IVA lo califica la SAT».        | «Lo es si la SAT lo calificó (contribuyente especial) o por ley (exportador, sector público). Si duda, consulte su constancia del RTU.»       |
| `isrNoAplicaAyuda`: «Con este régimen de IVA el ISR no aplica».               | Verificar la base legal de cada régimen. Mientras tanto: «Con este régimen no se elige régimen de ISR aparte; consulte a su contador si tiene dudas». |
| `agenteIsrAyuda` (Decreto 10-2012, art. 47).                                  | Correcto; sin cambios.                                                                                                                       |

---

## 5. Pasos de trabajo

Revisión de siempre: el código lo escribe Sonnet y Opus lo revisa. Cada paso corre `npm run revisar` y las pruebas
de lo tocado, y borra sus bases de prueba.

**Estado: aprobado por el dueño (2026-12-15).**

**Respuestas del dueño (2026-12-15):**
- Aprueba el diseño completo y que se programe por pasos.
- Contacto de soporte: lo define después; mientras tanto, «Comuníquese con quien le vendió el servicio».
- Pantallas que le dieron más dudas: **todas** (Configurar la empresa, Contabilidad, Compras-pagos-bancos y Finca-planilla).
  Por eso AY-10 en adelante cubre todos los módulos en el orden sugerido, sin saltarse ninguno.
- Aparte, pidió (2026-12-15) que la pantalla Configuración se ordene **por módulo** para encontrar más fácil cada
  variable: eso (agrupar por módulo y grupo, selector de módulo, buscador, enlace `?modulo=`) se programa ya, fuera de
  esta tanda; AY-7c queda solo con los selectores de opciones fijas, sobre esa pantalla ya agrupada.

| Paso       | Lado                  | Qué                                                                                                                                                                                                                                                                                                                                                  | Depende de          | Quién decide o revisa antes / después                                                                                                                                                         | Estado                   |
| ---------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| **AY-0**   | docs                  | Anotar en `docs/PLAN.md` la sección «Ayuda dentro de la app» (decisiones y bitácora), el contrato en `docs/ARQUITECTURA.md` §5 y la nota «Textos» (`<m>/ayuda.ts`).                                                                                                                                                                                  | Aprobación del dueño | Coordinador (Opus)                                                                                                                                                                            | **Hecho (2026-12-15)**   |
| **AY-1**   | servidor              | Contrato `puestaEnMarcha` (con `permisos` en lista), validaciones del registro (S-1, S-3), contexto `core/puesta-en-marcha` (caso de uso, `GET /api/puesta-en-marcha` con `proteger()`, esquema Zod, solo lectura, tiempos máximos, savepoint por paso, límite de 30/min, `Cache-Control`) y las variables `core.ayuda.*`. Pruebas de §3.4. **Pendiente (2026-12-16):** el esquema de `core.ayuda.contacto_de_soporte` rechaza `\p{Cc}` y `\p{Cf}`; la variable nunca pasa a nivel empresa; prueba de que un rol con acceso total no puede cambiarla.            | AY-0                | Antes: `arquitecto-de-datos` (solo lectura, savepoint, tiempos) y `seguridad` confirma lo aplicado. Después: revisión de Opus.                                                                  | **Hecho (2026-12-15)**    |
| **AY-2**   | servidor              | Pasos de core (`core.roles`, `core.usuarios`) y de empresas (`nit`, `razon-social`, `fecha-de-inicio`, `localidades` sin `security definer`).                                                                                                                                                                                                       | AY-1                | Antes: `arquitecto-de-datos` confirma localidades sin función (S-2). Después: revisión de Opus.                                                                                                | **Hecho (2026-12-15)**    |
| **AY-3**   | cliente               | Piezas base: tipos, prop `ayuda` en `EncabezadoPagina`, `VentanaDeAyuda`, `AyudaAmpliada`, `AvisoDeRequisito` (rutas internas), `ayuda` en `CampoSelector`, acción estándar en `EstadoVacio`, `glosario.ts` (sin términos fiscales), regla `vue/no-v-html`. Pruebas de componentes.                                                                    | AY-0 (en paralelo con AY-1) | Revisión de Opus; `pruebas-qa` revisa la accesibilidad (teclado, lector de pantalla, celular).                                                                                         | Programado; falta la revisión de accesibilidad de `pruebas-qa` (junto con AY-5)   |
| **AY-4**   | cliente               | Guía «Primeros pasos»: `ApiPuestaEnMarcha`, `juntar-pasos.ts` y `estado-de-la-guia.ts` con pruebas (ocultar por grupo, omitir con «Volver a mostrar», aviso de grupo nuevo), `usar-primeros-pasos.ts`, `GuiaDePrimerosPasos`/`PasoDeLaGuia`, montaje en `PanelInicio`, `BotonDeGuia` y el paso «Sus módulos y ajustes». Corregir de paso que `PanelInicio` llame a `construirMenu` sin `funcionEncendida`. | AY-1, AY-2, AY-3    | `representante-del-usuario` (orden en pantalla, incluida la sugerencia del contador sobre Localidades); `pruebas-qa` de punta a punta con propietario, empleado sin permisos y soporte.        | Aprobado (2026-12-15)    |
| **AY-5**   | cliente               | Textos de «Configurar la empresa» (§4): `core/ayuda.ts` y `empresas/ayuda.ts` en Elegir empresa, Empresas lista y ficha, Localidades, Departamentos, Inmuebles, Usuarios, Roles, Permisos de usuario y Mi contraseña; estados vacíos que faltan; etiqueta «Nombre o razón social»; prueba de cobertura de `ayuda` y de rutas internas.             | AY-3                | `representante-del-usuario` (tono); `pruebas-qa` en el navegador comprueba cada frase que describe la app.                                                                                     | **Hecho (2026-12-16)**   |
| **AY-6**   | servidor + cliente    | Ayuda fiscal: NIT de la empresa (sin «CF»), tipo de persona, régimen de IVA, régimen de ISR y agente de retención en `SeccionFiscalDeEmpresa.vue` y en la ficha; términos fiscales del glosario; los textos de `libro-de-compras/textos.ts` de §4. Servidor: paso `libro-de-compras.datos-fiscales`, solo con Libro de compras activo; sin él, paso informativo sin casilla (§6, régimen sin Libro de compras); `contador-guatemala` valida su texto y se comprueba en el código qué supone cada módulo sin datos fiscales.                                                  | AY-1, AY-3          | **Antes:** `contador-guatemala` valida al 100 % cada texto (todos los regímenes, sin suponer agente retenedor), incluida la frase «ya no se puede mover libremente». Después: representante y Opus. | Servidor hecho (2026-12-15); falta el cliente    |
| **AY-7**   | cliente (y algo de servidor) | Correcciones que la ayuda no debe tapar (lista debajo).                                                                                                                                                                                                                                                                                       | – (independiente)   | Revisión de Opus; `pruebas-qa`; `seguridad` revisa `SinPermiso` (S-7).                                                                                                                         | Hecho (2026-12-15) |
| **AY-7b**  | cliente               | La pantalla Configuración envía el `motivo` de las 19 variables `auditada` (es un defecto de un control). *(Representante P10.)*                                                                                                                                                                                                                     | – (con AY-7)        | Revisión de Opus; `pruebas-qa`.                                                                                                                                                                | Hecho (2026-12-15)       |
| **AY-7c**  | cliente               | Pantalla Configuración: selector con las opciones del esquema Zod para las 39 variables de opciones fijas, buscador y agrupar por módulo. *(Representante P10.)*                                                                                                                                                                                       | AY-7                | Revisión de Opus; `pruebas-qa`.                                                                                                                                                                | Aprobado (2026-12-15)    |
| **AY-8**   | cliente               | Generador: las plantillas `cliente-textos`, `lista`, `pagina` y `ficha` crean `ayuda.ts` con `para`, `pasos` y `vacio` a completar, y pasan `ayuda` al encabezado.                                                                                                                                                                                  | AY-3, AY-5          | Revisión de Opus                                                                                                                                                                               | Aprobado (2026-12-15)    |
| **AY-9**   | servidor + cliente    | Guía de soporte «Alta de un cliente» en Plataforma → Cuentas: por cuenta, lo que soporte debe dejar listo (módulos; configuración obligatoria vacía, como las tarifas de jornal de Cultivos; parámetros legales de Planilla; monedas; contacto de soporte de la cuenta). Con las condiciones de S-13.                                                  | AY-1                | Antes: `arquitecto-de-datos` y `seguridad` (lectura entre cuentas solo para superacceso).                                                                                                      | Aprobado (2026-12-15)    |
| **AY-10 en adelante** | ambos      | Un paso por grupo o módulo: pasos de guía, ayuda de pantallas, vacíos con `AvisoDeRequisito` y ayuda de campos. Orden sugerido: (10) Saldos iniciales y cierre de carga («Cerrar la carga» siempre al final; con Contabilidad, después de AY-14); (11) Clientes y proveedores; (12) Bancos; (13) Libro de compras y de ventas; (14) Contabilidad (inicio → nomenclatura → ayuda de cada rol de enlace → apertura → hechos con error); (15) Inventarios; (16) Ventas y cobros; (17) Planilla; (18) Cuentas por pagar, Caja chica y Cuentas por liquidar; (19) Activos fijos y Multimoneda; (20) Parcelas, Ganadería y Cultivos. El dueño respondió «todas» (2026-12-15): se siguen todos los grupos en el orden sugerido, sin saltarse ninguno. | AY-4, AY-5, AY-8 | El especialista de cada tema valida los textos: contador (fiscal y contable), `abogado-laboral-guatemala` (Planilla), `experto-ganadero`, `agronomo-guatemala`. Luego el representante. | Aprobado (2026-12-15)    |

**Respuesta del representante del usuario (2026-12-15): revisión del arquitecto de datos antes de AY-1 y AY-2.**

**Resumen del dictamen de `arquitecto-de-datos`.** Revisó la base c9b4aebd y confirma el diseño:
- Abrir la unidad de trabajo no escribe nada: la bitácora de superacceso se escribe solo al cambiar de empresa.
- Ya existe un punto de guardado por paso (`UnidadDeTrabajo.aislar()`).
- Alcanzan los índices actuales.
- Localidades no necesita una función `security definer` (S-2). Con `ver-todas`, `ResolutorDeAcceso` da alcance total y la RLS devuelve todas las localidades de la empresa, así que nunca aparece un «pendiente» falso.
- No hacen falta tablas, migraciones, cambios de privilegios, auditoría ni Excel.

**Se aprueba con estas correcciones obligatorias (decidido):**

1. **Roles y usuarios: filtro escrito en la consulta.** `core.roles` y `core.empresa_usuarios` tienen la política de lectura `leer_sin_filtro`, así que la RLS no los limita. Por eso:
   - `core.roles` filtra con `cuenta_id = contexto.cuentaId`;
   - `core.usuarios` filtra con `empresa_id = contexto.empresaId`.

   Cada regla es un `exists(... limit 1 offset 1)`. Lo cubre la prueba con dos cuentas.
2. **Paso fiscal (`libro-de-compras.datos-fiscales`).** No lee la fecha de inicio por el mediador: `obtener_carga_inicial` hace `FOR SHARE` y en una transacción de solo lectura falla con el error 25006.
   - Regla nueva: hecho cuando existe una fila en `libro_de_compras.datos_fiscales_de_empresa` de la empresa activa con `vigente_desde is null`, que es la vigencia base.
   - El dominio obliga a que el historial empiece por esa vigencia y que no se pueda quitar, y ella cubre cualquier fecha de inicio. Por eso da el mismo resultado que la regla anterior en cualquier régimen.
   - Si el contador quiere otra lectura, se revisa en AY-6.
3. **Localidades.** Permisos del paso: `empresas.localidades.ver`, `empresas.localidades.ver-todas` y `empresas.localidades.crear`. Se suma `.ver` para que el enlace no lleve a una lista que la persona no puede abrir. «Hecho» sigue siendo «al menos una localidad activa». Para quien no tenga los tres permisos, el paso queda informativo.
4. **Solo lectura desde el `BEGIN`.** Nuevo método `UnidadDeTrabajo.consultar(contexto, trabajo)`:
   - usa `transaction(..., { accessMode: 'read only' })`;
   - fija `statement_timeout` y `lock_timeout` con `set_config(..., true)` en el mismo `select` de las variables de seguridad;
   - lanza un error de programación si ya hay una unidad de trabajo en curso.

   Reemplaza el `set local transaction_read_only` de §3.1, punto 3.
5. **Pasos en serie, uno tras otro, con un punto de guardado cada uno.** Nunca con `Promise.all`, porque todos comparten una conexión. En pino solo va el código de PostgreSQL: se exporta `codigoDePostgres(error)` a partir de `errores-de-postgres.ts`, que lee `cause.code` del `DrizzleQueryError` sin el mensaje, que trae la consulta y los parámetros.

**Regla del contrato (TSDoc y revisión de Opus).** `hecho` es un `select exists(...)` sobre tablas de su módulo o de `core`. No usa el mediador, ni `for share` o `for update`, ni `nextval`.

**Pregunta resuelta: «Usuarios» cuenta solo a los miembros activos.** Se une `empresa_usuarios` con `core.usuarios` y se toman los que tienen `activo`, porque un usuario inactivo no es parte del equipo con acceso.

**Límites (constantes en el código, junto a `tiempos-de-espera.ts`).** No son configurables porque son límites de seguridad del servidor, no interpretaciones de negocio:

| Límite | Valor |
|---|---|
| `statement_timeout` | 2 s por consulta |
| `lock_timeout` | 1 s |
| Presupuesto de la solicitud | 5 s; los pasos que no alcanzan a empezar dan `hecho: null` |
| Solicitudes | 30 por minuto por usuario |

**Configuración.** No se agrega ninguna variable nueva. Sigue `core.ayuda.mostrar_primeros_pasos` (instalación, cuenta y empresa), y cada usuario puede marcar «No lo necesito». Si más adelante una empresa necesita esconder «Roles» o «Usuarios», se agrega una variable de empresa.

**Correcciones al diseño:**
- §3.1, punto 3: usar `consultar` con `begin read only` y agregar el presupuesto total.
- §3.1, tabla de pasos:
  - roles y usuarios: «filtro escrito por cuenta o empresa (lectura sin RLS)»;
  - usuarios: «miembros activos»;
  - localidades: sumar `empresas.localidades.ver`;
  - paso fiscal: «tiene la vigencia base (`vigente_desde` nulo)».
- §3.1, contrato: la regla de arriba.

**Orden (un commit cada uno):**
1. `consultar`, con pruebas: un `insert` da 25006, `pg_sleep(3)` da 57014 y el rechazo dentro de una transacción en curso.
2. `codigoDePostgres`.
3. Contrato `puestaEnMarcha` y las validaciones S-1 y S-3.
4. Contexto `core/puesta-en-marcha`, con las pruebas 1 a 9.
5. AY-2: pasos de `core` y `empresas`, con la prueba 10 y la prueba de dos cuentas.
6. AY-6: paso fiscal.

**Por qué:**
- Aplico el criterio del dueño de aceptar la recomendación argumentada del especialista cuando protege un control. Aquí evita contar roles de otras cuentas y un paso fiscal que fallaría siempre, y cumple S-2 y S-4, ya aprobados.
- La regla fiscal es equivalente a la aprobada, no cambia una decisión del dueño y no supone ningún régimen.

**Hecho en el servidor (2026-12-15): AY-1, AY-2 y el paso fiscal de AY-6.** Commits «Ayuda AY-1/AY-2/AY-6». Lo que quedó:

- `UnidadDeTrabajo.consultar` (solo lectura desde el `BEGIN`, `statement_timeout` 2 s y `lock_timeout` 1 s en el mismo `select` de las variables de seguridad), con pruebas de `25006`, `57014` y de rechazo dentro de una unidad en curso; `codigoDePostgres` en `errores-de-postgres.ts`.
- Contrato `puestaEnMarcha` (`definicion-paso-de-puesta-en-marcha.ts`) y validaciones del registro (S-1 y S-3: clave del módulo, sin repetir, permisos declarados y del propio módulo, `core`, esenciales o `dependeDe`, al menos un `.ver`).
- Contexto `core/puesta-en-marcha` (`GET /api/puesta-en-marcha`, `proteger()` sin permiso, 30 por minuto, `Cache-Control: private, no-store`, presupuesto de 5 s, pasos en serie con punto de guardado) y las variables `core.ayuda.mostrar_primeros_pasos` y `core.ayuda.contacto_de_soporte`.
- Pasos: `core.roles`, `core.usuarios` (filtro escrito por cuenta o empresa, miembros activos), `empresas.nit`, `empresas.razon-social`, `empresas.fecha-de-inicio`, `empresas.localidades` (con `ver`, `ver-todas` y `crear`) y `libro-de-compras.datos-fiscales` (vigencia base).
- Pruebas de §3.4: 1 a 10 y la de dos cuentas, en `puesta-en-marcha.api.prueba.ts` (con pasos de prueba inyectados en el core y en Bancos) y `puesta-en-marcha-pasos.api.prueba.ts` (con los pasos reales).

**Decisiones al programar (anotadas para el revisor):**

- **El campo del registro se llama `paso`, no `clave`:** `registro-seguro.ts` censura `clave` (es un campo secreto), así que `{ clave, … }` saldría como `[Redacted]`. Se escribe `{ paso, empresaId, codigo }`.
- **El caso de uso no toca la infraestructura:** recibe un puerto `RegistroDeFallosDeLaGuia` con el error tal cual; el adaptador de pino es quien llama a `codigoDePostgres` y escribe solo el código.
- **Sin pasos, sin transacción:** si el usuario no tiene permisos de ningún paso, responde `{ pasos: [] }` sin abrir la unidad de trabajo.
- **El paso de localidades para quien no tiene los tres permisos** no llega del servidor: el cliente (AY-4) lo muestra como informativo.
- **`existe(consulta)`** (`core/puesta-en-marcha/infraestructura/existe.ts`) es el único modo de preguntar de un paso: devuelve un booleano de un `select exists(...)`.

**Pendiente (no se hizo en este paso):**

- AY-6 cliente y textos fiscales (`SeccionFiscalDeEmpresa.vue`, glosario, textos del contador), y que el contador valide la lectura «vigencia base» del paso fiscal.
- AY-4: que el cliente trate como informativo el paso de localidades cuando faltan sus permisos, y que junte `empresas.nit` con `empresas.razon-social` en una línea.
- Revisión de Opus de AY-1 y AY-2 y confirmación de `seguridad` de lo aplicado (S-1 a S-6), según la tabla de pasos.
- S-6 (service worker): `vite.config.ts` excluye `/api/` del `navigateFallback` y no define `runtimeCaching`, así que el service worker no guarda la ruta; si AY-4 cambia esa configuración, se revisa de nuevo.

**Lista de correcciones de AY-7:**

- `SinPermiso.vue` distingue la causa: la regla `exigeModulo` pasa `?motivo=modulo` y el texto pasa a ser «Este
  módulo no está activo en su cuenta. Para activarlo comuníquese con soporte: <contacto>». `motivo` es una lista
  cerrada; cualquier otro valor cae al texto genérico; nada de lo que trae la URL se muestra (S-7).
- `usar-ficha-de-empresa.ts` maneja el error y usa `FichaNoEncontrada`; hoy se queda en «Cargando…».
- En el alta de cuenta, la ayuda de «Contraseña inicial» dice el mínimo de 10 caracteres.
- El botón Eliminar rol deshabilitado lleva el motivo visible.
- El aviso al crear una empresa sugiere el siguiente paso (texto de §4).
- El aviso al guardar un usuario sin roles.
- **El NIT de la empresa acepta hoy «CF».** `nitOpcional` (`core/compartido/http/esquemas-comunes.ts`) usa
  `esNitValido`, que acepta «CF» (consumidor final). El contador dictó que «CF» nunca es válido como NIT de la empresa
  (2.7): se rechaza en el esquema de empresas (no en el común, que usan clientes y ventas), con prueba.

**AY-0, hecho (2026-12-15).** Solo documentación. Se anotó la sección 3.11 «Ayuda dentro de la app» y la bitácora en
`docs/PLAN.md`, el contrato (`puestaEnMarcha`, `primerosPasos`, `AyudaDePantalla`) en `docs/ARQUITECTURA.md` §5 y la
nota «Textos» (`<m>/ayuda.ts`). Decisiones: el contrato se describe en §5 (cliente) porque ahí está la nota de
textos, con el lado del servidor en el mismo apartado; no se tocó código ni migraciones. Pendiente, sin frenar nada:
el contacto de soporte (§7) y dónde vive el régimen sin Libro de compras (se planifica aparte, PLAN §3.11); la confirmación de `arquitecto-de-datos`
antes de AY-1 y AY-2 (§6); y que `PLAN.md` §4 (estado de módulos) no lista aún el avance de la ayuda, que no es un
módulo.

**AY-3, programado (2026-12-15); falta la revisión de accesibilidad de `pruebas-qa`, que se hace junto con AY-5.** Piezas base del cliente, sin textos de módulos todavía.

- `core/tipos.ts`: `RutaInterna`, `RequisitoDeAyuda`, `AyudaDePantalla`, `PasoDeGuia` y `primerosPasos?` en
  `DefinicionModuloCliente`.
- `core/ayuda/`: `glosario.ts` (11 términos, sin fiscales) y `ayuda-de-pantalla.ts` (lógica pura: `esRutaInterna`,
  `resolverRequisitos`, `contactoDeSoporte`), con pruebas.
- Componentes: `VentanaDeAyuda` (sobre `VentanaModal`, lee la sesión para filtrar enlaces), `ContenidoDeAyuda`
  (solo presenta, para poder probarlo), `AyudaAmpliada`, `AvisoDeRequisito`; `EncabezadoPagina` con la prop `ayuda`
  (botón «¿Cómo se usa?» con texto); `CampoSelector` con `ayuda` y `aria-describedby`; `EstadoVacio` con la acción
  estándar (`accion` + evento `accion`, o `pedirA` si el usuario no tiene permiso).
- ESLint: `vue/no-v-html` como error en todo el cliente.
- Pruebas de componentes: no hay navegador simulado, así que se pintan con `vue/server-renderer`
  (`componentes/ayuda.soporte.ts`); `document` y `window` se simulan en la prueba.

Decisiones: un requisito sin permiso o con módulo apagado pierde el enlace y dice a quién pedirlo (ver la respuesta del
representante más abajo); una ruta que no sea interna nunca se pinta, aunque tenga permisos. «Soporte: <contacto>» sale
de `core.ayuda.contacto_de_soporte` con interpolación (todavía no existe la variable: AY-1; sin ella, se muestra
«Comuníquese con quien le vendió el servicio»).

Pendiente: la revisión de accesibilidad de `pruebas-qa` en el navegador (teclado, lector de pantalla, celular; el foco
al abrir, el atrapado de Tab y su regreso al cerrar solo tienen prueba de lógica y de marcado, no de navegador). `AyudaAmpliada` y `AvisoDeRequisito` quedan sin usar hasta AY-5 y AY-10; el encabezado aún no recibe `ayuda`
en ninguna página (AY-5).

*Respuesta del representante del usuario (2026-12-15), paso AY-3. Reemplaza «por omisión, quien administra la cuenta»:*

- **Requisitos en «Antes de empezar».**
  - Un requisito sin ruta solo informa. Se muestra como texto, sin enlace y sin «Pídalo a…», para todos los usuarios.
  - Una ruta que no es interna nunca se pinta (S-9) y tampoco genera «Pídalo a…»: es un error del archivo de ayuda.
  - Si el requisito falla porque su módulo está apagado, se pide **a soporte**, con el contacto de `core.ayuda.contacto_de_soporte`, aunque también falte el permiso.
  - Si el módulo está activo y solo falta el permiso, se pide **a quien administra la cuenta**.
  - El `quien` del requisito, cuando viene escrito, manda sobre ambos casos.
  - Pruebas: requisito informativo, módulo apagado sin `quien`, y ruta externa sin «Pídalo a…» (se corrige la prueba actual «ignora una ruta externa»).
  - Motivo: principio 1 y §2.2, aprobados por el dueño. La ayuda no manda a pedir lo que no hace falta pedir, y los módulos los activa soporte.
  - No se agrega configuración nueva. Que los módulos los active soporte es cómo funciona Arrancar. Lo que varía ya se configura: el contacto de soporte (instalación y cuenta) y el `quien` de cada requisito.
- **Foco en la ventana «¿Cómo se usa?».**
  - Al abrir, el foco entra a la ventana o a su título, no a «Entendido», para que un Enter de más no la cierre sin leerla.
  - Tab no sale del diálogo mientras está abierto.
  - Al cerrar, el foco vuelve al botón «¿Cómo se usa?».
  - Lleva prueba. El modo de programarlo (VentanaDeAyuda o ampliar VentanaModal) lo elige el programador.
- **Resumen de dictámenes.**
  - El representante-del-usuario, en su dictamen previo, propuso lo mismo en los dos hallazgos.
  - No hacía falta consultar a otro especialista: no hay tema fiscal, laboral ni de rubro.

*Corrección (2026-12-15):* `VentanaModal` gana la prop `enfocarTitulo` (la usa `VentanaDeAyuda`), atrapa Tab con
`utilidades/foco.ts` (`destinoDeTab`, con pruebas) y devuelve el foco al elemento que lo tenía al abrir. Vale para todas
las ventanas.

*Respuesta del representante del usuario (2026-12-16), revisión de AY-3:*

- **Contacto de soporte en las tres piezas** (hallazgo medio; se corrige antes de unir).
  - `AvisoDeRequisito`, `EstadoVacio` y `ContenidoDeAyuda` dicen lo mismo y lo sacan de `contactoDeSoporte(sesion.config('core.ayuda.contacto_de_soporte', ''))`. Lo toman de la sesión, no de una prop de cada página.
  - Con contacto: «Esto lo activa soporte. Soporte: {{ contacto }}». Sin contacto: «Esto lo activa soporte. Comuníquese con quien le vendió el servicio». Nunca «Soporte: » vacío.
  - Siempre con interpolación. Nunca `v-html` y nunca enlace (`href`, `tel:`, `wa.me`) armado con ese valor.
  - Pruebas en `ayuda.prueba.ts` de las tres piezas: con contacto, sin contacto, y con `<img src=x onerror=alert(1)>`, que debe salir como texto.
  - Motivo: principio 1, §3.2 y la respuesta del 2026-12-15 sobre AY-3.
  - No hay configuración nueva: la variable sigue a nivel instalación y cuenta, vacía por omisión, y solo la cambia soporte.
  - Para AY-1:
    - El esquema rechaza `\p{Cc}` y `\p{Cf}` (caracteres de control y bidireccionales, CWE-1007).
    - La variable nunca se abre a nivel empresa ni a roles de cuenta.
    - Una prueba demuestra que un rol con acceso total no puede cambiarla.
  - Que el contacto se pueda pulsar (WhatsApp o teléfono) sería un paso futuro, con un campo validado aparte.
- **Glosario, «Acceso total».**
  - Texto nuevo: «Un rol con todos los permisos que se pueden asignar en la cuenta, incluso los de módulos que se activen después. No incluye lo que solo hace soporte (activar módulos, ajustes del servicio). Debe existir al menos un rol así.» La ayuda ampliada de §4 se cambia igual.
  - Motivo: `soloSuperacceso` no se asigna a ningún rol, y una ayuda que promete de más genera llamadas a soporte.
  - Las frases de «carga inicial» y «fecha de inicio» las confirma `pruebas-qa` en AY-5.
- **Estado de AY-3.**
  - Se une con lo anterior corregido, como «Programado; falta la revisión de accesibilidad de `pruebas-qa`».
  - Esa revisión se hace junto con AY-5: teclado, lector de pantalla, celular, modo claro y oscuro, y Tab desde el buscador de un selector dentro de una ventana. Con su visto bueno, AY-3 pasa a «Hecho».
  - Se anota en la bitácora de `docs/PLAN.md`.
- **Ventana de ayuda.**
  - Se cierra al seguir un enlace interno, aunque lleve a la misma página.
  - Cada requisito dice su destino («Ir a …» o `aria-label`), no «Ir allí».
- **Correcciones de código bajas.**
  - Se corrigen ahora, porque la respuesta del 2026-12-15 dice que Tab no sale del diálogo y que el foco vuelve al botón:
    - La trampa de Tab de `VentanaModal` solo cuenta elementos visibles y sin `disabled`, incluidos los de `tabindex="0"`.
    - El foco vuelve también cuando la ventana se desmonta con `v-if`.
  - `esRutaInterna` rechaza espacios y caracteres de control en toda la ruta (S-9, CWE-601), con pruebas de `"/\t/x"`, `"/\n/x"` y `"/\\x"`.
  - Ids con `useId` y keys sin repetir: recomendado, a criterio del programador.
- **Resumen de dictámenes.**
  - Representante del usuario: las mismas correcciones de contacto, glosario, estado y enlaces; nada que escalar.
  - Seguridad:
    - De acuerdo con el contacto tomado de la sesión, con interpolación y sin enlace.
    - Pide para AY-1 el rechazo de `\p{Cc}`/`\p{Cf}`, que la variable no pase a nivel empresa y la prueba de que el acceso total no la cambia.
    - Pide el texto preciso de «Acceso total» y reforzar `esRutaInterna`.
    - No ve otros riesgos ni preguntas para el dueño.

Hecho: `FraseDeQuien.vue` (lee el contacto de la sesión; lo usan las tres piezas); `contactoDeSoporte` devuelve «Soporte: …» o el texto por omisión; `RequisitoDeAyuda.destino` (opcional) da «Ir a <destino>» con `aria-label`; `ContenidoDeAyuda` emite `navegar` y `VentanaDeAyuda` se cierra; ids con `useId` y keys por posición; `soloEnfocables` en `utilidades/foco.ts` y foco devuelto al desmontar `VentanaModal`; `esRutaInterna` más estricta.
Pendiente en otros pasos: AY-1 (rechazo de `\p{Cc}`/`\p{Cf}`, variable solo a nivel instalación y cuenta, prueba del acceso total; anotado como pendiente en la fila de AY-1); AY-5, que cada requisito de las pantallas lleve su `destino`; la revisión de `pruebas-qa` de AY-5 (incluye Tab desde el buscador de un selector, que el panel va al `body` con Teleport, y las frases de «carga inicial» y «fecha de inicio»); la prueba del regreso del foco al desmontar la ventana no es posible sin navegador y queda para `pruebas-qa`.

**AY-7 (servidor) y AY-7b, hechos (2026-12-15).** Servidor: `nitDeEmpresaOpcional` (`core/compartido/http/esquemas-comunes.ts`)
rechaza «CF» y se usa en el esquema de empresas y en el alta de cuenta (la empresa inicial); `nitOpcional` queda igual
para clientes y ventas; prueba en `empresas.api.prueba.ts`. AY-7b: `VariableConfiguracion.auditada` (el servidor ya la
enviaba); `TarjetaDeVariable.vue` muestra un campo «Motivo del cambio» por variable auditada (un motivo por variable,
guardado en el borrador con la llave `<clave>:motivo`) y `usarCambiosDeConfiguracion` lo manda al guardar (cuerpo) y al
quitar (consulta). Se partió `usar-configuracion.ts` para respetar las 25 líneas. Pendiente: las demás correcciones de
la lista son del cliente (`SinPermiso` con `?motivo=`, `usar-ficha-de-empresa.ts`, textos de contraseña, Eliminar rol,
avisos de empresa y de usuario sin roles) y las hace el programador del cliente; la tabla sigue en «cliente pendiente».

**AY-7 (cliente), hecho (2026-12-15).** `SinPermiso.vue` lee `?motivo=` con `motivoDeSinPermiso` (lista cerrada, `core/acceso/motivo-sin-permiso.ts`);
`exigeModulo` lo manda y el contacto sale de `core.ayuda.contacto_de_soporte` de la sesión (aún no existe la variable: mientras
tanto, «Comuníquese con quien le vendió el servicio.»). La ficha de empresa distingue cargando, fallo (con «Reintentar») y
no encontrada (`estado-de-ficha-de-empresa.ts`). «Contraseña inicial» del alta de cuenta dice 10 caracteres. La tarjeta de
rol deshabilitada muestra el motivo (`motivoParaNoEliminarRol`, con `aria-describedby`). Aviso de empresa creada
(`avisoDeEmpresaCreada`; sin «Usted ya entra» para superacceso) y aviso de usuario creado sin rol ni permisos
(solo si puede asignarlos). Pruebas unitarias de cada lógica pura.

**Respuesta del representante del usuario (2026-12-15), AY-7, revisión de la rama:**

1. **SinPermiso cuando el módulo está apagado.** Si la ruta es de un módulo apagado, `SinPermiso` muestra el texto de módulo no activo (`?motivo=modulo`): «Este módulo no está activo en su cuenta. Para activarlo comuníquese con soporte: <contacto>». Lo muestra aunque al usuario también le falte el permiso. El texto de pedir el permiso queda solo para los módulos activos.
   - **Orden de las reglas:** `exigeSesion` → `exigeSuperacceso` → `exigeEmpresa` → regla de módulo → `exigePermiso` / `exigeFuncion`.
   - **Cómo se deduce el módulo:** sale de `meta.requiereModulo` o, si no hay, del prefijo de `meta.permiso`. Solo cuentan las claves del registro de módulos del cliente; un prefijo desconocido o de core sigue la regla de permiso.
   - **La regla de módulo nunca deja pasar:** siempre desvía a `sin-permiso`, igual que hoy.
   - **Razón:** asignar el permiso no abre un módulo apagado, porque el servidor solo da los permisos de los módulos activos. Mandar al usuario a pedirlo repite la confusión que AY-7 corrige (§1.6). Con este orden el cliente sigue el mismo de las guardias del servidor.
   - **Dictamen de `seguridad`:** sin objeción. No revela nada nuevo, porque el cliente ya conoce los módulos activos por la sesión, y el servidor sigue validando. `motivo` es una lista cerrada: la página elige entre textos fijos y nunca muestra el valor de la URL ni usa `v-html` (S-7, CWE-79).
   - **Pruebas obligatorias:** (a) una ruta con permiso de un módulo apagado (`ganaderia.*.ver`) lleva a `sin-permiso?motivo=modulo`; (b) una ruta de un módulo activo sin el permiso lleva a `sin-permiso` sin `motivo`; (c) `?motivo=<script>` muestra el texto genérico.
   - **Configurable:** nada; es la causa real del bloqueo, no una elección de negocio. El contacto sigue en `core.ayuda.contacto_de_soporte` (§7).

2. **`auditada` obligatoria y la prueba `agrupacion-de-configuracion.prueba.ts` de integracion.** No es de producto. Al unir, se agrega `auditada: false` al ayudante `variable()` de esa prueba, o se rebasa la rama sobre integracion. `npm run verificar` tiene que quedar en verde antes de unir.

Hecho: la regla de módulo va antes de `exigePermiso` (`resolverAcceso` recibe las claves de `modulosCliente`), con pruebas (a), (b), (c); la rama se rebasó sobre integracion y se agregó `auditada: false` a la prueba de agrupación.

**AY-5, hecho (2026-12-16).** Textos de «Configurar la empresa» en `core/ayuda.ts` y `empresas/ayuda.ts` (`AYUDA_*`,
`VACIOS_*` y `CAMPOS_*`), pasados al encabezado de cada pantalla con la prop `ayuda`.

- **Pantallas con «¿Cómo se usa?»:** Elegir empresa (su título pasó a `EncabezadoPagina`), Usuarios, Roles, Permisos de un
  usuario, y en Empresas: lista, ficha, Localidades (lista, ficha y formulario), Tipos de localidad, Departamentos e
  Inmuebles (lista, ficha y formulario). Quedan sin ayuda, por ahora y a propósito, Configuración, Correos enviados y
  las pantallas de Plataforma (soporte): su texto llega con AY-7c y AY-9. Están en una lista con ese motivo en la
  prueba de cobertura.
- **Estados vacíos:** pieza común `propsDeVacio(vacio, puedeCrear, sinAlcance)` (`core/ayuda/vacio-de-lista.ts`, con
  prueba): con permiso de crear lleva «Crear el primero/la primera»; sin él, «Pídalo a quien administra la cuenta».
  Nuevos vacíos en Roles (con `cargando` en `usarRoles`, para no parpadear) y Empresas; los de Usuarios, Localidades,
  Tipos de localidad, Departamentos e Inmuebles pasaron a la misma pieza. Localidades agrega el aviso de alcance
  («Puede que existan registros que no le han asignado…») cuando el usuario no tiene `empresas.localidades.ver-todas`.
  «No tiene empresas asignadas» pasó a «Todavía no tiene acceso a ninguna empresa» y manda a quien administra la cuenta.
- **Campos:** etiqueta «Nombre o razón social» (antes «Razón social») con «Más información» y «Dónde lo encuentro»;
  «Fecha de inicio» y «Carga inicial» con ayuda ampliada propia; NIT con «Su NIT, tal como aparece en el RTU»
  (sin «CF»); «Empresa activa» con la frase de desactivar; usuario: contraseña inicial (entréguesela en persona o por un
  mensaje privado y que la cambie con el botón de la llave junto a su nombre) y empresas a las que entra; rol: «¿Qué es el acceso total?».
- **Pruebas:** `cobertura-de-ayuda.prueba.ts` (cada `EncabezadoPagina` de las páginas de `core` y `empresas` recibe
  `ayuda`; cada requisito lleva ruta interna que existe en las rutas de la app y su permiso; máximo seis pasos; sin «CF»
  en el NIT) y `vacio-de-lista.prueba.ts`. Cliente completo: 769 archivos, 5,515 pruebas.

*Decisiones al programar (comprobadas contra el código, principio 7):*

- **Lista de empresas, paso 1:** el texto decía «Pulse Editar en su empresa»; en la lista toda la tarjeta lleva a la
  ficha y «Editar» está allí. Dice: «Abra su empresa (pulse su tarjeta), pulse Editar y complete el NIT». Los campos
  «Datos fiscales» y «Fecha de inicio y carga inicial» solo aparecen al editar una empresa que ya existe, y así se dice.
- **Fecha de inicio, última frase:** la del representante («después de cargar saldos o cerrar meses ya no se puede
  mover libremente») no concuerda con lo que hace la app (la fecha se corrige mientras la carga inicial está abierta y
  queda fija al cerrarla; reabrir la carga la libera). Se escribió lo que la app hace. El contador confirma o cambia la
  frase en AY-6.
- **Localidades, «Antes de empezar»:** el tipo de localidad es obligatorio al crear una localidad, así que lleva un
  requisito con enlace a Tipos de localidad (solo si el usuario puede verlos). No estaba en §4.
- **Textos que §4 no traía** (Tipos de localidad, Departamentos, Inmuebles, fichas y formularios) se escribieron
  solo con lo que muestran los campos de hoy; sin afirmar nada fiscal.
- **Ya estaban hechos en AY-7** y se dejaron: el aviso al crear una empresa y el aviso de usuario sin roles.

**Pendiente de AY-5:**

- `pruebas-qa` en el navegador: comprobar cada frase que describe la app (pasos, nombres de botones, el botón de la llave de «Mi contraseña»,
  empresa creada sin ser miembro) y la ayuda en el celular.
- Revisión de tono del representante.
- *Respuesta del representante del usuario (2026-12-16), paso AY-5, ventana «Mi contraseña».*
  - **Sin ayuda propia.** `VentanaDeContrasena` no lleva «¿Cómo se usa?» ni ayuda ampliada. Tiene dos campos y ya avisa
    «Se cerrarán sus sesiones abiertas», que se mantiene.
  - **Una frase cuando quien administra pone la contraseña de otro usuario** (sin `pideLaActual`, desde «Cambiar
    contraseña» en la tarjeta de Usuarios): «Entréguesela en persona o por un mensaje privado y pídale que la cambie al
    entrar.» Es el mismo criterio de P12. Cuando el usuario cambia la suya, el texto no cambia.
  - **Dónde está el botón.** `CAMPOS_CORE.contrasenaInicial` y el paso 2 de `AYUDA_CORE.usuarios` dicen: «pídale que la
    cambie al entrar, con el botón de la llave que verá junto a su nombre, al pie del menú (en el celular, abra primero
    el menú)». Motivo (principio 7): en `DisenoPrincipal.vue` el botón es solo un icono `KeyRound` con `title`/`aria-label`
    «Mi contraseña»; en el celular queda dentro del menú y nadie ve ese nombre. No se agrega etiqueta visible.
  - **Comprobación.** `pruebas-qa` confirma en escritorio y celular que ambas frases calzan con lo que se ve, junto con
    las demás frases de AY-5.
  - **Configuración:** no lleva. Es texto de ayuda, no una regla de negocio ni una cifra de ley.
  - **Resumen:** nada se escala al dueño: no hay dinero, nada irreversible, ninguna decisión suya cambia y no hay riesgo legal.
- *Respuesta del representante del usuario (2026-12-16), AY-5, textos de Inmuebles (`cliente/src/modulos/empresas/ayuda.ts`):* se acepta el hallazgo de la revisión. Por el principio 7 se corrige el texto, no el formulario.
  - **Paso 2 del formulario (`formularioDeInmueble.pasos[1]`):** primero se elige la situación registral, inscrito o con derechos posesorios. Si es inscrito: Registro, número de finca, folio, libro y departamento del libro. Si es posesorio: el documento de derechos posesorios (ejemplo: número y fecha de la escritura y el notario). Después se elige la titularidad. La superficie es opcional. Se quita «Complete lo que conozca».
  - **`inmuebles.para`, `inmuebles.pasos[1]` y `formularioDeInmueble.para`:** nombran los dos casos, inscrito en el Registro de la Propiedad (finca, folio y libro) o con derechos posesorios, sin inscribir. Ya no usan «documento de propiedad» como término único (para el caso posesorio es legalmente inexacto, dictamen del contador).
  - **Registro:** «Registro de la Propiedad» en general, porque hay más de uno. **Titularidad:** con las etiquetas de `CamposDeInmueble.vue`. **Ejemplos:** sin suponer rubro (principio 3). **Sin consejos legales.**
  - **Configurable:** nada. Se mantiene «inscrito» como predeterminado del formulario.
  - **Dictámenes:** representante: corregir con los dos casos y sin consejos legales. Contador-guatemala: correcto con ajustes (distinguir posesión de dominio; la ayuda no cita artículos).
  - **Pendiente fuera de AY-5:** la posesión no equivale a la propiedad para garantías o avalúos, si otro módulo (préstamos, activos fijos) usa estos datos.
- El texto de la ficha de empresa no muestra «Nombre o razón social» entre sus datos (la ficha solo lista NIT, moneda,
  dirección, teléfono, correo y estado): se decide en AY-6, junto con los datos fiscales de la ficha.

**Orden de trabajo** *(Respuesta del representante del usuario, 2026-12-15)*: AY-0 → (AY-1 ∥ AY-3 ∥ AY-7 ∥ AY-7b) →
AY-2 → AY-5 → AY-4 → AY-6 → AY-7c → AY-8 → AY-9 → AY-10 en adelante. Con AY-3 + AY-5 + AY-7 el dueño ya ve ayuda en
cada pantalla de configuración, antes de que exista la guía.

**Fuera de este diseño** (se propone aparte): un `onSend` global que ponga `Cache-Control: private, no-store` en todas
las respuestas de `/api/*` (hoy cada controlador lo pone por su cuenta; S-6, pregunta 4 de seguridad). Es un cambio
transversal: lo decide el coordinador con `seguridad`.

---

## 6. Decisiones

**Respuesta del representante del usuario (2026-12-15)**

- **Contacto de soporte:** queda para el dueño; se recomienda un WhatsApp con su horario. Mientras tanto se muestra
  «Comuníquese con quien le vendió el servicio». `core.ayuda.contacto_de_soporte` va a nivel instalación y cuenta.
- **Roles y Usuarios** son pasos «si aplica» con «No lo necesito»; lo omitido se puede volver a mostrar. La regla de
  `core.roles` es «más de un rol en la cuenta».
- **Orden de los pasos** de «Configurar la empresa»: el de §4.
- **Fecha de inicio:** se agrega «Elíjala con cuidado: después de cargar saldos o cerrar meses ya no se puede mover
  libremente» (la valida el contador en AY-6).
- **Ocultar y omitir** en `localStorage` por ahora; ocultar vale por grupo y un grupo nuevo se anuncia en una línea.
- **Se aprueban como están:** `core.ayuda.mostrar_primeros_pasos` (instalación, cuenta y empresa; pública; `true`),
  que la guía se vea según los permisos y no según el tipo de rol, y los textos en el cliente sin ayuda editable.
- **Endpoint sin permiso y localidades:** se aprueban si `seguridad` y `arquitecto-de-datos` los revisan antes.
  Seguridad ya los revisó (§3.4); el arquitecto confirma antes de AY-1 y AY-2. Sin la función, el paso de
  localidades queda informativo para quien no tiene «ver todas».
- **Pantalla Configuración:** AY-7b (enviar el `motivo` de las auditadas) va con AY-7; AY-7c (selectores, buscador y
  agrupar) después.
- **Comprobar los textos** contra el código y en QA (principio 7).
- **Tono:** «entréguesela en persona o por un mensaje privado»; empresas: una por NIT.
- **Orden de trabajo:** el de §5.

**Otras decisiones de este diseño**

- **Ningún módulo nuevo:** el core y cada módulo aportan lo suyo.
- **Localidades es un paso opcional** en «Configurar la empresa»; Parcelas, Ganadería y Cultivos la marcarán como
  requisito en su propio paso.
- **Fecha de inicio con `empresas.ver` + `empresas.editar`**, no con los permisos de la carga inicial (comprobado en
  `datos-de-empresa.rutas.ts`; corrige una observación del representante).
- **Contacto de soporte a nivel cuenta** a pesar de S-8, porque solo superacceso escribe la configuración.

**Preguntas que quedan para otros agentes (no para el dueño)**

- `arquitecto-de-datos`: confirmar localidades sin `security definer` (S-2), la unidad de trabajo de solo lectura y
  el savepoint por paso (antes de AY-1 y AY-2).
- **Respuesta del representante del usuario (2026-12-15): régimen sin Libro de compras (contador, pregunta 2).**
  En AY-6, el paso `libro-de-compras.datos-fiscales` solo aparece con Libro de compras activo, porque ahí viven hoy los
  datos fiscales (`/libro-de-compras/empresas/:id/datos-fiscales`). Libro de ventas, Activos fijos, Cuentas por pagar,
  Caja chica y Cuentas por liquidar dependen de ese módulo.

  Si Libro de compras está apagado y la empresa tiene activo un módulo que lee sus tablas sin depender de él
  (Inventarios, Cuentas por cobrar y Ventas, Cultivos o Ganadería), la guía muestra un paso informativo, sin casilla de
  hecho: «Su régimen de IVA e ISR se registra en Libro de compras. Mientras no esté activo, Arrancar calcula como
  régimen general y se lo avisa. Si su empresa es pequeño contribuyente u otro régimen, pida a soporte que active Libro
  de compras». Antes de fijar ese texto se comprueba en el código qué supone cada uno de esos módulos sin datos
  fiscales, y `contador-guatemala` lo valida en AY-6.

  No se crea ninguna variable nueva: la guía ya depende de `core.ayuda.mostrar_primeros_pasos`; que salga el aviso
  depende de los módulos activos de la cuenta; el régimen que se supone sin datos lo fija cada módulo con su aviso.

  Dónde debe vivir el régimen se planifica aparte: queda pendiente en PLAN §3.11, «fuera de este diseño», sin frenar
  ningún paso AY. Lo planifican `arquitecto-de-datos` y `contador-guatemala` antes de que una empresa sin Libro de
  compras use Ventas o Inventarios con un régimen distinto del general. La opción recomendada es pasar las vigencias
  fiscales de la empresa (tipo de persona, régimen de IVA e ISR, agente de retención) a `empresas` o core y que Libro
  de compras las lea. La migración conserva las vigencias y no cambia ningún documento ni reporte ya registrado; las
  ventas mantienen su `foto_fiscal`. Ese diseño pasa por la aprobación normal del dueño.

  Fundamento: todo rubro y todo régimen; con un supuesto fiscal se avisa en vez de callar; no se cambian registros ya
  hechos.
- `representante-del-usuario` en AY-4: Localidades antes de Usuarios, como sugiere el contador.

---

## 7. Preguntas para el dueño

1. **Aprobar este diseño.** Respondida (2026-12-15): aprobado completo, por pasos.
2. **¿Qué contacto de soporte se muestra a los clientes?** WhatsApp, teléfono, correo u horario; es la cara del
   servicio. El representante recomienda un WhatsApp con su horario (por ejemplo «WhatsApp 5555-5555, lunes a viernes
   de 8 a 17 h»). Se pone en `core.ayuda.contacto_de_soporte` y se cambia después sin programar; mientras no lo
   defina se muestra «Comuníquese con quien le vendió el servicio». No frena nada.
3. **¿Qué pantallas le dieron más dudas?** Respondida (2026-12-15): todas. Se siguen todos los grupos de AY-10 en
   adelante en el orden sugerido.

## Archivos de referencia

- `servidor/src/modulos/core/modulos-sistema/definicion-modulo.ts`: dónde va `puestaEnMarcha`.
- `servidor/src/modulos/core/compartido/http/guardias.ts`: `proteger()` sin permiso.
- `servidor/src/modulos/empresas/http/datos-de-empresa.rutas.ts`: permisos de datos fiscales y fecha de inicio.
- `servidor/src/modulos/empresas/aplicacion/casos-uso/registrar-empresa.ts`: acceso del creador a la empresa nueva.
- `servidor/src/modulos/core/autorizacion/dominio/errores.ts`: «al menos un rol con acceso total» y «rol asignado».
- `servidor/src/modulos/core/compartido/http/esquemas-comunes.ts` y `.../dominio/objetos-valor/nit.ts`: el NIT y «CF».
- `servidor/src/modulos/core/migraciones/0039_transaccion_de_superacceso.sql`: patrón de `security definer` (para AY-9).
- `cliente/src/modulos/core/tipos.ts`: `DefinicionModuloCliente`, donde va `primerosPasos`.
- `cliente/src/modulos/core/componentes/EncabezadoPagina.vue`, `EstadoVacio.vue`, `CampoSelector.vue`,
  `paginas/PanelInicio.vue` y `paginas/SinPermiso.vue`.
- `cliente/src/modulos/empresas/componentes/SeccionDeDatosFiscales.vue` y `SeccionDeCargaInicial.vue`.
- `cliente/src/modulos/libro-de-compras/componentes/SeccionFiscalDeEmpresa.vue` y `libro-de-compras/textos.ts`: AY-6.
