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

**Qué ve el usuario.** Una tarjeta encima de «Lo de todos los días» en `PanelInicio.vue`:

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
- **Lista.** Cuando todos los pasos quedan hechos u omitidos, el grupo ya no sale en Inicio (ni se anuncia como paso
  nuevo); «Guía de inicio» del menú lo muestra abierto hasta que la persona sale de Inicio. Los avisos fiscales fijos
  siguen saliendo. *(Respuesta del representante del usuario, 2026-12-24, primer recorrido de la demo; antes se plegaba
  a una línea. La tarjeta va encima de «Lo de todos los días», que reemplazó a «Accesos rápidos».)*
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
5. **Localidades** (opcional).
6. **Usuarios** (si aplica).
7. **«Sus módulos y ajustes»** (informativo).

El contador sugirió poner Localidades antes de Usuarios, por la forma de trabajar y no por algo fiscal («al dar
acceso ya existe qué asignar»). El representante lo aceptó en la revisión de AY-4 (2026-12-21, abajo): el orden
vigente es el de esta lista.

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
| **AY-4**   | cliente               | Guía «Primeros pasos»: `ApiPuestaEnMarcha`, `juntar-pasos.ts` y `estado-de-la-guia.ts` con pruebas (ocultar por grupo, omitir con «Volver a mostrar», aviso de grupo nuevo), `usar-primeros-pasos.ts`, `GuiaDePrimerosPasos`/`PasoDeLaGuia`, montaje en `PanelInicio`, `BotonDeGuia` y el paso «Sus módulos y ajustes». Corregir de paso que `PanelInicio` llame a `construirMenu` sin `funcionEncendida`. | AY-1, AY-2, AY-3    | `representante-del-usuario` (orden en pantalla, incluida la sugerencia del contador sobre Localidades); `pruebas-qa` de punta a punta con propietario, empleado sin permisos y soporte.        | **Cliente hecho y revisado por el representante (2026-12-21; Localidades antes de Usuarios, con pruebas de la guía); falta el QA de punta a punta**    |
| **AY-5**   | cliente               | Textos de «Configurar la empresa» (§4): `core/ayuda.ts` y `empresas/ayuda.ts` en Elegir empresa, Empresas lista y ficha, Localidades, Departamentos, Inmuebles, Usuarios, Roles, Permisos de usuario y Mi contraseña; estados vacíos que faltan; etiqueta «Nombre o razón social»; prueba de cobertura de `ayuda` y de rutas internas.             | AY-3                | `representante-del-usuario` (tono); `pruebas-qa` en el navegador comprueba cada frase que describe la app.                                                                                     | Programado (2026-12-16); falta la comprobación de `pruebas-qa` en el navegador (escritorio y celular, en especial las frases de la llave y del escudo) |
| **AY-6**   | servidor + cliente    | Ayuda fiscal: NIT de la empresa (sin «CF»), tipo de persona, régimen de IVA, régimen de ISR y agente de retención en `SeccionFiscalDeEmpresa.vue` y en la ficha; términos fiscales del glosario; los textos de `libro-de-compras/textos.ts` de §4. Servidor: paso `libro-de-compras.datos-fiscales`, solo con Libro de compras activo; sin él, paso informativo sin casilla (§6, régimen sin Libro de compras); `contador-guatemala` valida su texto y se comprueba en el código qué supone cada módulo sin datos fiscales.                                                  | AY-1, AY-3          | **Antes:** `contador-guatemala` valida al 100 % cada texto (todos los regímenes, sin suponer agente retenedor), incluida la frase «ya no se puede mover libremente». Después: representante y Opus. | Servidor y cliente hechos y validados por el contador (2026-12-21, dos dictámenes); el paso informativo P3 y el aviso P6 ya están en la guía (tercera revisión) y salen en una franja fija sin ocultar ni plegar (cuarta revisión); pendientes: `AvanceDeUnPaso` con tipo casilla o aviso (`arquitecto-de-datos`, no bloquea), una sola fuente de los regímenes derogados (`programador-backend`), la confirmación del contador de los artículos y de la base del régimen pecuario, y las pruebas de `SeccionFiscalDeEmpresa.vue` (`pruebas-qa`) |
| **AY-7**   | cliente (y algo de servidor) | Correcciones que la ayuda no debe tapar (lista debajo).                                                                                                                                                                                                                                                                                       | – (independiente)   | Revisión de Opus; `pruebas-qa`; `seguridad` revisa `SinPermiso` (S-7).                                                                                                                         | Hecho (2026-12-15) |
| **AY-7b**  | cliente               | La pantalla Configuración envía el `motivo` de las 19 variables `auditada` (es un defecto de un control). *(Representante P10.)*                                                                                                                                                                                                                     | – (con AY-7)        | Revisión de Opus; `pruebas-qa`.                                                                                                                                                                | Hecho (2026-12-15)       |
| **AY-7c**  | servidor + cliente | Pantalla Configuración: control y opciones de cada variable desde su esquema Zod (69 de elegir una y 5 de marcar varias al 2026-12-22; la cifra de 39 era vieja). Agrupar por módulo, selector de módulo, buscador y `?modulo=` ya estaban hechos («Configuración por módulo»). *(Representante P10.)* | AY-7                | Revisión de Opus; `pruebas-qa`.                                                                                                                                                                | Hecho (2026-12-22), ver abajo; falta la revisión de Opus y `pruebas-qa` |
| **AY-8**   | cliente               | Generador: las plantillas `cliente-textos`, `lista`, `pagina` y `ficha` crean `ayuda.ts` con `para`, `pasos` y `vacio` a completar, y pasan `ayuda` al encabezado.                                                                                                                                                                                  | AY-3, AY-5          | Revisión de Opus                                                                                                                                                                               | **Hecho (2026-12-21)**: módulo nuevo → `ayuda.ts` con `AYUDA_<MOD>` y `VACIOS_<MOD>` (marcas `// generador: ayuda` y `vacios`); cada recurso crea ese archivo si falta (módulos anteriores) e inserta su borrador (`para`, `pasos` con marca «Completar», vacío con acción); lista y página pasan `ayuda` al encabezado y usan `propsDeVacio`; la ficha recibe `fichaDe<Entidad>`. (El formulario en página no se tocaba en la primera entrega; ahora sí, ver abajo.) Corrección de la revisión de Opus (2026-12-21): el botón del vacío generado dice «Crear el primero» o «Crear la primera» según el género (`o`), no «Nueva <entidad>»; la prueba revisa `accion` con un caso femenino y uno masculino. Respuesta del representante del usuario (2026-12-21), AY-8, botón del estado vacío generado: el estado vacío del generador sigue §2.3; si el usuario puede crear, el botón dice «Crear el primero» o «Crear la primera» según el género de la definición, igual que `core/ayuda.ts` y `empresas/ayuda.ts` de AY-5; si no puede, se muestra la frase de a quién pedirlo; se quita «Nueva <entidad>»; no es configurable (es texto de interfaz, no regla de negocio, contable ni fiscal) y un módulo que necesite otra frase la cambia en su propio `ayuda.ts`; todas las listas deben leerse igual. Dictamen: coincide, es corregir el generador para que cumpla §2.3 y no se escala al dueño. Corrección de la revisión de Opus (2026-12-21), volver a generar: si la llave (`<plural>`, `fichaDe<Entidad>`, `formularioDe<Entidad>`) ya existe en `AYUDA_<M>` o `VACIOS_<M>`, el generador no la toca y anota «ya-estaba» (`insertarLlaveEnMarca`); el recurso completo genera además el borrador `formularioDe<Entidad>` y lo pasa al encabezado del formulario; los borradores traen 3 pasos y el comentario «Completar» recuerda la regla de 3 a 6 (§2.2) y revisar el género; cada literal pasa por `literal()` (también `registrarTextos`); pruebas en `generador/src/cliente/ayuda-al-regenerar.prueba.ts`. *Respuesta del representante del usuario (2026-12-21), revisión de AY-8 (generador):*; **Volver a generar:** si la llave del recurso (`<plural>`, `fichaDe<Entidad>`, `formularioDe<Entidad>`) ya existe en `AYUDA_<M>` o en `VACIOS_<M>`, el generador no la toca y anota «ya-estaba». Nunca reemplaza ni mezcla un texto ya escrito, porque los de AY-5 están validados y no se cambia lo que ya está hecho. Se prueba generando sobre un `ayuda.ts` que ya tiene marcas y la llave con otro texto: el generador no crea el archivo de nuevo, inserta dentro de `AYUDA_`/`VACIOS_` y respeta lo que ya existía.; **Formulario en página:** entra en AY-8. El recurso completo también genera el borrador `formularioDe<Entidad>` (`para` y `pasos`) y lo pasa al encabezado del formulario, igual que FormularioDeInmueble y FormularioDeLocalidad de AY-5.; **Ayuda de campos (`CampoSelector`):** el generador no la produce. Queda para AY-10 en adelante, con la validación del especialista de cada tema.; **Borradores:** traen 3 pasos a completar, y el comentario «Completar» recuerda la regla de 3 a 6 pasos (§2.2). La prueba que rechaza «Completar» en módulos entregados llega con AY-10, antes del primer grupo. El género «un/una» lo revisa a mano quien completa el borrador.; **Textos de la definición:** cada literal se genera con un escapador único (`JSON.stringify` o una función `literal()` compartida con `registrarTextos` de textos.ts), para que un apóstrofo no rompa `ayuda.ts`. Dictamen de seguridad: es informativo y no una vulnerabilidad (CWE-94 en código generado por el desarrollador). No hay XSS: Vue escapa la interpolación y `vue/no-v-html` ya está activo como error. Los textos de ayuda nunca pasan por `v-html`. No frena la unión.; **Tamaño de `ayuda.ts`:** cuando pase de 200 líneas, se divide en `ayuda/<area>.ts` (§3.3).; **`sinAlcance`:** hoy no aplica. Un recurso con accesos por registro que se genere más adelante debe pasar el aviso de §2.3 «Lista vacía por alcance».; **Configurable:** nada, porque es una herramienta de desarrollo y no una regla de negocio.; **Dictámenes:** representante: los cuatro puntos de producto, decididos como arriba. Seguridad: solo le toca el escape de literales, que es informativo; sin preguntas para el dueño. **Pendiente:** ayuda de campos (`CampoSelector`) generada (AY-10 en adelante, con el especialista de cada tema), una prueba de cobertura que rechace el comentario «Completar» en módulos entregados (AY-10, antes del primer grupo), dividir `ayuda.ts` en `ayuda/<area>.ts` al pasar de 200 líneas y pasar `sinAlcance` si se genera un recurso con accesos por registro. |
| **AY-9**   | servidor + cliente    | Guía de soporte «Alta de un cliente» en Plataforma → Cuentas: por cuenta, lo que soporte debe dejar listo (módulos; configuración obligatoria vacía, como las tarifas de jornal de Cultivos; parámetros legales de Planilla; monedas; contacto de soporte de la cuenta). Con las condiciones de S-13.                                                  | AY-1                | Antes: `arquitecto-de-datos` y `seguridad` (lectura entre cuentas solo para superacceso).                                                                                                      | **Servidor y cliente hechos y corregidos (2026-12-16); 0041 confirmada por `arquitecto-de-datos`: se une cuando la suite completa pase en integración** |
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

**AY-4, programado en el cliente (2026-12-21).** La guía «Primeros pasos» de Inicio. Sin cambios en el servidor.

- Lógica pura en `core/ayuda/`: `juntar-pasos.ts` (módulos activos, permisos, orden, cruce con el avance del servidor y lo omitido; descarta toda ruta no interna; arma los grupos con su avance) y `estado-de-la-guia.ts` (ocultar por grupo, omitir con «Volver a mostrar», aviso de grupo nuevo; `localStorage` por usuario y empresa, con lo leído validado), con pruebas.
- `ApiPuestaEnMarcha` (`core/servicios/puesta-en-marcha.api.ts`), el almacén `guia-de-inicio` (lo comparten Inicio y el menú) y el composable `usar-primeros-pasos.ts` (`usarCarga`; si no hay ningún paso que el usuario pueda ver, o `core.ayuda.mostrar_primeros_pasos` es falso, no pide nada).
- Componentes: `GuiaDePrimerosPasos`, `PasoDeLaGuia` y `BotonDeGuia` («Guía de inicio» sobre el pie del menú, que la vuelve a abrir y lleva a Inicio). `PanelInicio` la monta y ahora pasa `funcionEncendida` a `construirMenu` (corrección pedida).
- Textos de los pasos en `core/primeros-pasos.ts`, `empresas/primeros-pasos.ts` y `libro-de-compras/primeros-pasos.ts` (no se agregan a `ayuda.ts`, que ya va en 169 líneas).

Decisiones de interfaz:

- **El paso de localidades pide en el cliente solo `empresas.localidades.ver`** (el de abrir la lista). Si el servidor no lo devuelve (faltan «ver todas» o «crear»), el cliente lo muestra como informativo, con enlace y sin casilla. La regla vale para cualquier paso: clave que el servidor no devolvió = paso informativo; el cliente nunca adivina si está hecho. Los demás pasos piden los mismos permisos que el servidor y, sin ellos, no se muestran.
- **NIT y nombre o razón social son una sola línea** (`empresas.datos`, con las dos claves): hecha solo si ambas lo están.
- **Los enlaces de datos de la empresa, datos fiscales y fecha de inicio llevan a la ficha de la empresa activa** (`/empresas/:empresaActiva`, el marcador se cambia por el id de la sesión, codificado), un clic menos que pasar por la lista.
- **Localidades es opcional:** no cuenta en «N de M listos» ni para dar la guía por lista.
- **Sin casilla:** un paso que el servidor no pudo calcular (`hecho: null`) o que no llegó se ve «No se pudo comprobar» (para lector de pantalla); no rompe Inicio. Mientras llega el avance no se muestra la guía, para que no cambie de forma.
- **«Sus módulos y ajustes»** lista los módulos activos con el nombre de su menú (sin Empresas ni el core) y dice «Esto lo activa soporte» con el contacto de la sesión (por interpolación, sin HTML). Si no queda ningún paso con casilla, tampoco aparece.
- **Ocultar** es por grupo; con la guía oculta, un grupo nuevo se anuncia en una línea («Hay pasos nuevos: …. Ver»); sin nada oculto, un grupo nuevo se ve como los demás. Un grupo listo se pliega a una línea con «Ver la guía».
- Accesibilidad: lista con texto del estado para lector de pantalla, barra de avance con `role="progressbar"`, «¿Por qué?» con `<details>`, acciones que bajan de línea en el celular.
- **Orden:** datos, fiscales, fecha, roles, localidades, usuarios, módulos (Localidades con `orden` 450, entre Roles 400 y Usuarios 500; ver la respuesta del representante del 2026-12-21). Cambiarlo es cambiar un número `orden` en cada archivo `primeros-pasos.ts`; una prueba fija el orden vigente.

*Respuesta del representante del usuario (2026-12-21), revisión de AY-4.*

**1. Orden de Localidades en «Primeros pasos»** (reemplaza la nota «Lo vuelve a mirar el representante en AY-4» de §4 y la línea de §6 sobre AY-4).
- **Localidades va antes de Usuarios**, como sugirió el contador. Así, al dar acceso a alguien ya existen los roles (qué puede hacer) y los lugares que se le asignan (dónde). Se evita el caso «le di acceso y no ve las localidades». En una finca se registran primero las fincas o parcelas y después se da acceso al caporal de cada una.
- **Orden vigente:** 1) datos de la empresa: NIT y nombre o razón social, 2) datos fiscales, 3) fecha de inicio, 4) Roles (si aplica), 5) Localidades (opcional), 6) Usuarios (si aplica), 7) «Sus módulos y ajustes» (informativo).
- Localidades sigue siendo opcional: no cuenta en «N de M listos» ni para dar la guía por lista.
- **No es configurable por empresa:** es el orden en pantalla de una guía de ayuda, no una regla de negocio. Se define con el número `orden` de cada `primeros-pasos.ts` (Localidades queda entre Roles 400 y Usuarios 500, por ejemplo 450). La prueba de orden fija el nuevo.
- Esto reemplaza el orden que el representante dio el 2026-12-15. No era una decisión del dueño, así que no se escaló. El dueño puede revisarlo.

**2. Pruebas de la guía en el cliente** (hallazgo de código, no de producto). Antes de unir hay que probar el composable, el botón y el almacén con la sesión simulada (o montando PanelInicio). La prueba debe fijar este comportamiento, ya decidido:
- Con `core.ayuda.mostrar_primeros_pasos` en falso no se pide /puesta-en-marcha y no se ven ni la guía ni el botón «Guía de inicio». El valor predeterminado es verdadero y lo cambia soporte.
- Sin pasos posibles no se pide el avance.
- Un grupo oculto desaparece y un grupo nuevo solo se anuncia («Hay pasos nuevos: … Ver»).
- El estado se vuelve a leer al cambiar de usuario o de empresa.
- Ocultar u omitir se guarda, y «Guía de inicio» vuelve a mostrar los grupos.

**Dictámenes considerados:** el contador sugirió Localidades antes de Usuarios por la forma de trabajar, no por algo fiscal. Se aceptó. La revisión de código pidió las pruebas del cliente. Se mantienen como requisito para unir.

*Hecho (2026-12-21):* `orden` de Localidades pasó a 450, la prueba de orden (`cobertura-de-ayuda.prueba.ts`) fija el nuevo, y hay pruebas de `usar-primeros-pasos.ts`, del almacén `guia-de-inicio.ts` y de `BotonDeGuia.vue`.

*Respuesta del representante del usuario (2026-12-21), segunda revisión de AY-4: guía con solo pasos opcionales.*

- La guía de inicio, su botón «Guía de inicio» del pie del menú y la petición del avance (`/api/puesta-en-marcha`) aparecen solo si el usuario tiene al menos un paso **con casilla y no opcional**. Localidades es opcional y no da la guía por sí sola, aunque el servidor pueda calcularla. Tampoco la dan los pasos informativos, incluida Localidades cuando el servidor no la calcula. Esos pasos se muestran junto a otros pasos.
- Un empleado que solo tiene `empresas.localidades.ver` (por ejemplo, un caporal con su localidad asignada) no ve el botón ni la guía, y el cliente no pide el avance. Llega a Localidades por el menú.
- Fundamento: §2.1 («si no queda ningún paso con casilla, la guía no aparece; un empleado sin permisos de administración no la ve»; el botón es parte de la guía) y §6 («Localidades es un paso opcional»; la respuesta del 2026-12-21 dice que no cuenta para dar la guía por lista ni en «N de M listos»). Un botón que lleva a Inicio sin guía confunde al operador, y la petición sobra.
- No es configurable: es la forma de mostrar una ayuda, no una regla de negocio ni una cifra de ley, y no depende del rubro ni del régimen. Es el mismo criterio con que el 2026-12-21 se decidió que el orden de los pasos tampoco es configurable.
- Arreglo: `hayPasosPosibles` (`cliente/src/modulos/core/ayuda/juntar-pasos.ts`) ignora los pasos opcionales y los informativos.
- Pruebas: en `BotonDeGuia.prueba.ts` y `usar-primeros-pasos.prueba.ts`, con solo `empresas.localidades.ver`, no se ve el botón y no se pide el avance; con un paso con casilla (Roles) más Localidades, sí aparecen el botón y la guía.
- Resumen del dictamen: el representante del usuario lo trató como un error de código. La parte de producto ya estaba decidida en el diseño. No hay pregunta nueva ni nada que escalar al dueño.

Pendiente de AY-4:

- `pruebas-qa` de punta a punta en el navegador con propietario, empleado sin permisos y soporte, y la revisión de accesibilidad.
- Las pruebas de componentes pintan en el servidor: los clics no se prueban en navegador, pero el composable, el almacén y el botón tienen pruebas con la sesión simulada (2026-12-21).
- El paso fiscal depende de que el servidor lo dé por hecho con la «vigencia base»; AY-6 revisa esa lectura con el contador.
- Si el servicio de la guía falla, `usarCarga` muestra un aviso con el mensaje del servidor además de dejar los pasos sin comprobar.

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

**Respuesta del representante del usuario (2026-12-15), AY-9: guía de soporte «Alta de un cliente»**

*Resumen del dictamen de `seguridad`:* el diseño de S-13 es correcto en lo esencial: `proteger({ soloSuperacceso: true })`, funciones `security definer` que exigen `core.transaccion_de_superacceso()`, solo booleanos y registro en la bitácora. Pero casi todo lo que revisa la guía está en tablas sin RLS: `core.cuenta_modulos`, `core.configuraciones` y el contacto. La única lectura entre cuentas que la base protege es la lista de empresas (`core.empresas`). Por eso el control de «solo booleanos» se pone en la base para la configuración por empresa y en el esquema de respuesta para el resto. Hallazgos:

- (1) Una sola función que nunca entregue valores.
- (2) Las consultas de Plataforma de hoy usan `bd` fuera de una transacción, donde la comprobación de superacceso da `false`.
- (3) Endurecer el `search_path`, porque el dueño de las funciones es superusuario.
- (4) Las funciones `todas_las_empresas`, `resumen_de_cuentas` y `nombres_de_empresas` no exigen superacceso (existe hoy, fuera de AY-9).
- (5) La bitácora se llena a demanda, por cuenta.
- (6) No existe la marca de «configuración obligatoria».
- (7) Errores, caché y validación.
- (8) Hay dos funciones de superacceso duplicadas.
- (9) y (10) Informativos.

**Decisión: se confirma el diseño de S-13 y se corrigen los puntos 1 a 7 antes de programar AY-9.**

1. **Una sola función** `core.estado_de_alta_de_la_cuenta(cuenta uuid, claves text[])`, en plpgsql:
   - Si no hay superacceso en la transacción, hace `RAISE … ERRCODE '42501'`; nunca devuelve vacío.
   - Devuelve solo `(empresa_id uuid, clave text, definida boolean)`, una fila por cada empresa **activa** de la cuenta.
   - `definida` es verdadero si la clave tiene valor en la empresa o en la cuenta. El nivel de instalación lo suma la aplicación.
   - La confirma `arquitecto-de-datos` antes de programar.
2. **Se lee dentro de `UnidadDeTrabajo.ejecutar(operadorDeSoporteDe(solicitud), …)`**, nunca con `bd` suelto.
3. **Endurecimiento:**
   - `SET search_path = pg_catalog, core, pg_temp`.
   - Objetos con esquema, `STABLE` y solo parámetros `uuid`/`text[]`, sin SQL dinámico ni `sql.raw`.
   - `REVOKE EXECUTE … FROM PUBLIC` y `GRANT … TO arrancar_app` en la misma migración.
4. **Una ruta por cuenta**, `GET /plataforma/cuentas/:cuentaId/estado-de-alta`:
   - Se pide a demanda (al abrir o desplegar la cuenta), nunca desde el listado.
   - Deja una entrada en `core.bitacora_superacceso` (`accion: 'plataforma.cuentas.estado_de_alta'`, `empresa_id` nulo, `detalle: { cuentaId }`, `direccionIp`) en la misma transacción que la lectura.
   - La respuesta usa un esquema Zod estricto, solo con booleanos, y lleva `Cache-Control: private, no-store`.
   - Los errores no traen texto de PostgreSQL. `cuentaId` inválido da 400; una cuenta inexistente da 404 genérico. `statement_timeout` como S-4.
5. **Marca `requeridaParaOperar` en `definirConfiguracion`:**
   - Cada módulo la declara en su código.
   - El servidor arma la lista de claves desde el registro, **solo con los módulos activos de esa cuenta**. El cliente nunca manda claves.
6. **La guía no escribe nada entre cuentas:** solo enlaza a «Entrar a la empresa» (que ya deja rastro en la bitácora) o a la pantalla de Plataforma que corresponda.

**Qué lleva la marca y qué muestra la guía:**

- **Configuración requerida:** solo las claves con predeterminado `null` que un cálculo necesita para operar (por ejemplo, `cultivos.jornales.tarifa_diaria`). No se supone rubro ni régimen: un módulo apagado no aporta claves.
- **Contacto de soporte de la cuenta: no lleva la marca.** Por la decisión anterior, si la cuenta no tiene contacto propio vale el de la instalación y, si tampoco hay, el texto «Comuníquese con quien le vendió el servicio». Se muestra como dato informativo («usa el contacto general» o «tiene contacto propio»), no como pendiente.
- **Módulos de la cuenta:** se muestran como booleanos.
- **Planilla y monedas:** se muestran como estado de la instalación («cifras de ley vigentes cargadas», «monedas activas»), sin leer entre cuentas. Planilla aparece solo si la cuenta tiene el módulo activo.
- **La guía avisa y no bloquea:** el riesgo es bajo, y el cálculo que necesita la clave ya se protege en su propio módulo.

**Valor predeterminado y qué se configura:**

- Los controles de seguridad **no se configuran** en ningún nivel: `soloSuperacceso`, la comprobación dentro de la función, solo booleanos y la bitácora. Hacerlos configurables daría una forma de quitar el control.
- `core.ayuda.guia_de_alta`: interruptor a nivel **instalación**, `true` por omisión. No va por empresa ni por cuenta porque la guía la usa soporte, no el cliente.
- Qué clave es requerida lo declara cada módulo en el código. El valor de cada empresa se pone entrando a la empresa, como hoy.

**Pruebas mínimas:**

- Usuario normal, con o sin acceso total: 403.
- La función da `42501` sin superacceso en la transacción y también con `bd` sin transacción.
- Solo devuelve empresas de la cuenta pedida, aunque la otra cuenta tenga las mismas claves definidas.
- La respuesta trae solo booleanos, y con un módulo apagado sus claves no aparecen.
- Cada llamada deja una fila en la bitácora con el `cuentaId`; si la lectura falla, no queda fila.
- La respuesta lleva `no-store`; un `cuentaId` inválido da 400 y uno inexistente da 404, sin texto de PostgreSQL.

**Fuera de AY-9, sin frenarlo:**

- (4) Que `core.todas_las_empresas()`, `core.resumen_de_cuentas()` y `core.nombres_de_empresas()` exijan el superacceso, pasando antes sus llamadas a una transacción con `app.usuario_id`. Paso aparte con `arquitecto-de-datos` y `seguridad`; AY-9 no las reutiliza.
- (8) Unificar `core.transaccion_de_superacceso()` y `core.es_superacceso_de_la_transaccion()` con una migración aparte. AY-9 usa la de 0039.
- Que un rol sin `SUPERUSER` sea el dueño de las funciones `security definer`: es infraestructura y lo planifica el coordinador con `seguridad`. Solo llega al dueño si cuesta dinero o cambia el despliegue en producción.
- (9) Se acepta como límite conocido: la frontera real es la aplicación.

*Por qué:* es lo que recomienda el especialista con argumentos y es lo conservador con un control; el superacceso no da atajos. Respeta la decisión anterior sobre el contacto de soporte (instalación y cuenta, con texto de respaldo). No supone rubro ni régimen, y avisa en vez de bloquear cuando el riesgo es bajo.

**Hecho en el servidor (2026-12-15): AY-9.** Migración `core/0041_estado_de_alta.sql`. Lo que quedó:

- Función `core.estado_de_alta_de_la_cuenta` (plpgsql, `security definer`, `STABLE`, `search_path` fijo; 42501 sin superacceso; un valor `null` o `""` cuenta como no definido).
- `GET /api/plataforma/cuentas/:cuentaId/estado-de-alta` (`core/cuentas`, `ConsultarEstadoDeAlta`): lee en `UnidadDeTrabajo.ejecutar(operadorDeSoporteDe)`, con `statement_timeout` de 2 s, y deja la entrada `plataforma.cuentas.estado_de_alta` en la misma transacción. Responde `{ modulos, empresas: [{ empresaId, requeridas: [{ clave, descripcion, definida }] }], contacto: { propio, general }, instalacion: [{ clave, descripcion, lista }] }` con esquema estricto y `no-store`. La guía apagada (`core.ayuda.guia_de_alta` en `false`) responde 404.
- Marca `requeridaParaOperar` en `DefinicionConfiguracion` (el registro exige `predeterminado: null`) y hook opcional `estadoDeLaInstalacion` en `DefinicionModulo`. Marcada: `cultivos.jornales.tarifa_diaria`. Estados de la instalación: `core.monedas_activas` (hay monedas extranjeras activas) y `planilla.cifras_vigentes`.
- Pruebas: `consultar-estado-de-alta.prueba.ts` y `plataforma-estado-de-alta.api.prueba.ts`.

**Decisiones al programar AY-9 (anotadas para el revisor):**

- **El contacto viaja en la misma función:** `core.ayuda.contacto_de_soporte` se pide como una clave más, no se marca como requerida y la respuesta solo dice si la cuenta tiene uno propio y si la instalación tiene el general.
- **Instalación de las claves requeridas:** la aplicación mira el nivel instalación con el `LectorDeConfiguracion` (si la variable lo permite) y lo suma a `definida`.
- **La respuesta no lleva nombres de empresa:** la función solo devuelve ids (decisión de seguridad); el cliente los cruza con la lista de empresas que ya tiene Plataforma.
- **Un estado de instalación que falla** se omite (punto de guardado), sin tumbar la guía.
- **Monedas:** «activas» se lee como «alguna distinta del quetzal», porque GTQ siempre está activa. *(Corregido en AY-9, 2026-12-16: las monedas son un dato informativo, ver la respuesta del representante más abajo.)*

**Hecho en el cliente (2026-12-16): AY-9.** Botón «Guía de alta» en cada tarjeta de Plataforma → Cuentas; abre `VentanaDeGuiaDeAlta`, que pide la ruta solo al abrir. Muestra un resumen («Faltan N datos… la cuenta puede trabajar mientras tanto» o «Todo está listo»), módulos contratados (con «Cambiar módulos»), por empresa los pendientes primero (nombres cruzados con `empresasDisponibles` de la sesión; con «Entrar y configurar», que cambia de empresa y lleva a Configuración), estado de la instalación y el contacto como dato informativo. 404/403/otros dan mensajes que dicen qué hacer. Lógica pura en `composables/plataforma/guia-de-alta.ts` con pruebas.

**Respuesta del representante del usuario (2026-12-16), revisión de AY-9**

*Resumen del dictamen de `seguridad`:* aprueba la función `core.estado_de_alta_de_la_cuenta` de la migración 0041. Cumple los puntos 1, 3, 4 y 7:
- Sin superacceso da 42501.
- Es `security definer` y `STABLE`, con `search_path = pg_catalog, core, pg_temp`, sin SQL dinámico, solo con parámetros `uuid`/`text[]` ligados, y con `REVOKE`/`GRANT` en la misma migración.
- Devuelve solo booleanos e ids de empresas activas de la cuenta pedida. Un `null` o `""` cuenta como no definido.
- La bitácora queda en la misma transacción.
- Lleva `no-store` y esquema estricto. Un id inválido da 400 y una cuenta inexistente 404, sin texto de PostgreSQL. Tiene `statement_timeout`.

Encuentra que no se cumple el punto 2: `cuentaExistente` (core.cuentas) y `modulosContratados` (core.cuenta_modulos) se leen con `bd` suelto mientras la transacción de soporte está abierta. La gravedad es baja, pero bloquea la unión: la respuesta y la bitácora pueden ser de momentos distintos, cada solicitud ocupa dos conexiones (CWE-400) y es un patrón peligroso si se copia. Observaciones que no bloquean:
- `core.transaccion_de_superacceso()` no revisa que el usuario esté activo.
- (9) La base confía en `app.usuario_id`.
- Los ganchos `estadoDeLaInstalacion` corren dentro de la transacción de superacceso.

*Revisión del código:* «monedas activas» cuenta como pendiente. Por eso, en una cuenta que trabaja solo en quetzales, la guía nunca dice «Todo está listo».

**Decisiones:**

1. **Monedas en la guía de alta.** Las monedas son un **dato informativo** y nunca suman a «Faltan N datos». Trabajar solo en quetzales es un estado completo. La guía muestra «Solo quetzales» o «Quetzales y N monedas extranjeras activas», sin ícono de pendiente.
   - Cada estado que devuelve `estadoDeLaInstalacion` declara si es `pendiente` o `informativo`, y la guía (`totalPendientes`) solo cuenta los pendientes.
   - `planilla.cifras_vigentes` es pendiente y solo aparece con Planilla activa. `core.monedas_activas` es informativo.
   - La marca la declara cada módulo en su código, igual que `requeridaParaOperar`. No lleva variable de configuración porque no bloquea ni avisa nada que se pueda elegir.
   - Un módulo que mañana necesite moneda extranjera para operar podrá declarar su estado como pendiente solo para las cuentas que lo tengan activo.
   - *Por qué:* la decisión del 2026-12-15 ya ponía planilla y monedas como estado de la instalación, con «avisa y no bloquea». Arrancar es para empresas de cualquier rubro y régimen, que en su mayoría operan solo en quetzales, y la guía debe poder decir «Todo está listo».

2. **Lecturas de la guía dentro de la transacción de soporte.** Se corrige según el punto 2 de la decisión del 2026-12-15:
   - Esta ruta usa su propio `RepositorioCuentasDrizzle` sobre la transacción en curso (`transaccionEnCurso()` o `ejecutorActual(bd)`), no el `() => bd` del panel.
   - Se agrega una prueba que falle si esas lecturas corren fuera de la transacción.
   - Se mantiene el comportamiento de hoy: una cuenta inexistente da 404 sin dejar entrada en la bitácora.
   - No se configura nada porque es un control de seguridad.

3. **Confirmaciones de especialistas.**
   - La revisión de `seguridad` queda **cumplida**, con resultado favorable.
   - La confirmación de `arquitecto-de-datos` sobre la función de 0041 sigue **pendiente**: firma, empresas activas, empresa o cuenta para `definida`, `STABLE`, `search_path`, sin SQL dinámico, y los tipos, índices y plan sobre `core.configuraciones`.
   - AY-9 **no se une a `main`** hasta que esa confirmación esté y la corrección 2 pase sus pruebas. Si pide cambios, se corrigen antes de unir y no se rehace el paso.
   - El coordinador anota aquí la respuesta del arquitecto y quita la línea correspondiente de «Pendiente de AY-9». AY-10 y los pasos siguientes no se frenan.

4. **Observaciones de `seguridad`:**
   - Revisar que el superacceso esté activo (`AND u.activo`) se suma a la unificación (8), en una migración aparte fuera de AY-9.
   - En el TSDoc de `DefinicionModulo.estadoDeLaInstalacion` se anota que el gancho solo lee datos de la instalación, nunca de cuentas ni de empresas, porque corre dentro de la transacción de superacceso.
   - (9) sigue aceptado como límite conocido.

*Por qué:* sigue lo que recomiendan los especialistas y la decisión del dueño de que la función la confirme `arquitecto-de-datos`. Es lo conservador con un control de superacceso. Nada está unido ni en producción, así que no hay gasto ni nada irreversible que escalar.

*Hecho (2026-12-16):* decisiones 1, 2 y 4 aplicadas en servidor y cliente, cada una con su prueba (`plataforma-estado-de-alta.api.prueba.ts`, `guia-de-alta.prueba.ts`). La respuesta de `instalacion` lleva ahora `tipo` (`pendiente` | `informativo`).


**Respuesta del representante del usuario (2026-12-16), segunda revisión de AY-9**

1. **Confirmación de `arquitecto-de-datos` sobre `core.estado_de_alta_de_la_cuenta` (migración 0041).**
   - La revisión del código encontró bien la función. Las columnas van calificadas frente a los OUT de `RETURNS TABLE`, y los índices únicos parciales por `(empresa_id, clave)` y `(cuenta_id, clave)` cubren el `EXISTS`. Aun así, no sustituye la confirmación del especialista que pidió el dueño.
   - AY-9 sigue sin unirse a `main` hasta que `arquitecto-de-datos` dé su dictamen sobre lo listado en el punto 3 de la decisión anterior: firma, empresas activas, si `definida` sale de la empresa o de la cuenta, `STABLE`, `search_path`, que no haya SQL dinámico, y tipos, índices y plan sobre `core.configuraciones`. El coordinador anota ese dictamen aquí, y con él la condición queda cumplida.
   - Si el arquitecto pide cambios, se corrigen antes de unir y no se rehace el paso. AY-10 y los siguientes no se frenan.
   - No hay nada configurable: es un control del proceso, no del producto.
   - *Por qué:* lo decidieron el 2026-12-15 (punto 1) y el 2026-12-16 (punto 3). Quitar el requisito cambiaría una decisión anterior, y es lo conservador con una función `security definer` de superacceso.

2. **Empresas sin claves requeridas en la guía de alta.**
   - La consulta del estado de alta devuelve **todas las empresas activas** de la cuenta, aunque sus módulos no tengan claves `requeridaParaOperar`, como pide el punto 1 del 2026-12-15. La función ya da una fila por empresa con la clave del contacto.
   - Una empresa sin claves requeridas aparece como completa, con «No hay nada requerido en sus módulos», y no suma a «Faltan N datos». Si no quedan otros pendientes, la cuenta muestra «Todo está listo».
   - «La cuenta no tiene empresas activas» solo sale cuando de verdad no hay ninguna. En ese caso cuenta como un pendiente y enlaza a la pantalla de Plataforma que corresponda, sin crear nada entre cuentas (punto 6).
   - La prueba de la API «con un módulo apagado sus claves no aparecen» espera la empresa con `requeridas: []`, no `empresas: []`.
   - No es configurable: es mostrar a soporte el estado real. La guía ya tiene su interruptor de instalación, `core.ayuda.guia_de_alta`.
   - *Por qué:* sin esta corrección, la guía le decía algo falso a soporte en el caso más común, que es toda cuenta sin Cultivos, y nada general debe suponer un rubro. Es lo mismo que la decisión de las monedas del 2026-12-16: un estado completo debe poder decir «Todo está listo».

*Hecho (2026-12-16):* punto 2 aplicado en servidor y cliente con sus pruebas (`consultar-estado-de-alta.prueba.ts`, `plataforma-estado-de-alta.api.prueba.ts`, `guia-de-alta.prueba.ts`). Pendiente: no existe hoy una pantalla de Plataforma para crear empresas de una cuenta, así que el pendiente «sin empresas activas» se muestra sin enlace; el enlace queda para cuando esa pantalla exista. El punto 1 sigue esperando el dictamen de `arquitecto-de-datos`.


**Respuesta del representante del usuario (2026-12-16), dictamen de `arquitecto-de-datos` sobre la función de 0041 (AY-9)**

*Resumen del dictamen:* `arquitecto-de-datos` confirma `core.estado_de_alta_de_la_cuenta` (migración core 0041) **sin cambios**. Revisó la migración, quien la llama (`lecturas-de-alta.drizzle.ts`), las tablas `core.configuraciones` y `core.empresas`, la 0039 y la base de desarrollo, solo con lecturas y `EXPLAIN`.
- **Firma:** `(cuenta uuid, claves text[]) RETURNS TABLE (empresa_id uuid, clave text, definida boolean)`. Los tipos coinciden con los de origen y con `FilaCruda`, y las columnas van calificadas frente a las salidas de la función. No debe ser `STRICT`, porque con un nulo daría cero filas y se saltaría la comprobación que da 42501.
- **Empresas:** solo las activas de la cuenta pedida (`e.cuenta_id = cuenta AND e.activa`, con el índice `empresas_cuenta_idx`). Da una fila por empresa y clave. Como siempre se pide la clave del contacto, toda empresa activa aparece.
- **`definida`:** es verdadera si hay una fila con nivel `empresa` de esa empresa o con nivel `cuenta` de esa cuenta. Cada lado del OR filtra por `nivel`, lo que evita que una empresa hermana la marque como definida. El nivel de instalación lo suma la aplicación. Un `null` o un `""` cuentan como no definidos.
- `STABLE` es correcto. El `search_path` es `pg_catalog, core, pg_temp` y todo va con su esquema. No hay SQL dinámico y los parámetros van ligados.
- **Plan:** una SubPlan con BitmapOr sobre los índices únicos parciales `configuraciones_por_empresa (empresa_id, clave)` y `configuraciones_por_cuenta (cuenta_id, clave)`. El plan genérico de plpgsql usa los mismos índices. No hace falta ningún índice nuevo.
- `REVOKE EXECUTE … FROM PUBLIC` y `GRANT … TO arrancar_app` están en la misma migración. Sin superacceso da 42501 antes de leer nada.
- **RLS:** `core.empresas` tiene RLS sin `FORCE`, y la función y la tabla tienen el mismo dueño. `core.configuraciones` no tiene RLS, así que el candado es la propia función.

**Decisiones:**

1. **Se confirma la función y se cumple la condición de los puntos 3 (2026-12-16) y 1 (segunda revisión).** Junto con la corrección 2 ya aplicada y probada, AY-9 puede unirse a `main` cuando la suite completa pase en integración. No se cambia nada en la función.
2. **Observaciones bajas:**
   - a) **Condición del paso aparte que quite `SUPERUSER` al dueño de las funciones `security definer`:** el dueño de esta función debe seguir siendo el mismo que el de `core.empresas`, y no se pone `FORCE ROW LEVEL SECURITY`. Además, ese paso debe pasar la prueba «solo devuelve empresas de la cuenta pedida» con una cuenta distinta a la de la transacción. Si no, la guía diría «sin empresas activas» sin dar error.
   - b) **Regla para los módulos:** el módulo que achique los `niveles` de una clave `requeridaParaOperar` borra en su propia migración las filas que queden huérfanas, con la auditoría de la regla de configuración. La firma no se cambia.
   - c) En una cuenta sin empresas activas, el contacto de la cuenta sale como no definido. Se acepta así por ahora, porque la guía ya muestra el pendiente «sin empresas activas». Si hace falta exactitud, se corrige más adelante en la aplicación, no en la función.
   - d) Agregar `pg_temp` al final del `search_path` de `core.transaccion_de_superacceso()` (0039) se suma a la unificación (8), junto con `AND u.activo`, en una migración aparte fuera de AY-9.
3. **«Pendiente de AY-9»:** se quita la primera línea. La confirmación del arquitecto queda dada aquí, y la revisión de `seguridad` ya se dio por cumplida el 2026-12-16 (punto 3). Quedan `requeridaParaOperar` en otros módulos y, fuera de AY-9, (4), (8) (con `AND u.activo` y `pg_temp` en 0039) y el dueño sin `SUPERUSER` (con la condición a).
4. **Configuración:** no hay nada configurable en la función. El superacceso, devolver solo booleanos y filtrar las empresas activas son controles de seguridad y de exactitud. Lo configurable ya existe: `core.ayuda.guia_de_alta` (instalación, `true` por omisión), qué es requerido (lo declara cada módulo con `requeridaParaOperar`) y el valor de cada clave según sus `niveles`. Nada supone un rubro ni un régimen.

*Por qué:* el dueño pidió que el especialista confirmara la función antes de unir (2026-12-15, punto 1, y 2026-12-16, punto 3). El especialista la confirma con argumentos y con el plan real, y lo recomendado por el especialista es lo que el dueño acepta. Las observaciones se mandan a los pasos donde corresponden, sin rehacer AY-9. No hay gasto ni nada irreversible, así que no se escala.

**Respuesta del representante del usuario (2026-12-16), observaciones bajas de la tercera revisión de AY-9**

*Resumen del dictamen de `seguridad`:* nada impide unir AY-9. Volvió a leer la 0041 y confirma que la función comprueba el superacceso antes de leer (da 42501, nunca una lista vacía en silencio), que solo devuelve booleanos, que el `search_path` es fijo con `pg_temp` al final, que no hay SQL dinámico y que `REVOKE`/`GRANT` están en la misma migración, como piden PostgreSQL y OWASP para `SECURITY DEFINER`. Está de acuerdo con que no sea `STRICT` y con la condición 2a, y pide que esa prueba también compruebe que sin superacceso sigue saliendo 42501. Nada es configurable: son controles fijos.

1. **Cifras de ley en la guía (`planilla.cifras_vigentes`).** Se corrige en AY-9: contar solo las claves de `CLAVES_DE_PARAMETROS` y tomar la vigencia con la fecha de Guatemala (`America/Guatemala`), no con la de la base (UTC). No es configurable: Arrancar es para Guatemala y la vigencia legal se cuenta con su fecha. *Por qué:* la guía no debe decir «cargadas» ni «Todo está listo» cuando falta una cifra vigente, el mismo criterio de las decisiones de monedas y empresas del 2026-12-16.
2. **Fallos de un gancho `estadoDeLaInstalacion`.** Se registran en pino con solo la clave del módulo y el SQLSTATE (como en S-5). En AY-10, la guía mostrará «No se pudo revisar <módulo>» como pendiente, para no decir «Todo está listo» sin haberlo revisado. No es configurable.
3. **Texto libre en `descripcion` del gancho.** Se mantiene el límite del TSDoc. Cuando un segundo módulo declare el gancho, se agrega una prueba con la lista de módulos que lo declaran, que se revisa con `seguridad`, o se limita `descripcion` a textos fijos del módulo.
4. **Se aceptan sin cambio:** el 404 sin entrada en la bitácora con la guía apagada (coherente con el 404 genérico) y el nombre «Empresa de la cuenta» para una empresa creada después de abrir la sesión, hasta que exista la pantalla de Plataforma para empresas de una cuenta.
5. **Correcciones de código en AY-9 (poco trabajo, no bloquean la decisión):** `usar-guia-de-alta.ts` descarta una respuesta que no sea de la cuenta pedida; `definidasEnLaInstalacion` lee la configuración de la instalación una sola vez; el `statement_timeout` de 2 s se fija antes de la primera lectura del caso de uso.
6. **Condición 2a, con lo que pide `seguridad`:** la prueba del paso que quite `SUPERUSER` comprueba también que sin superacceso sigue saliendo 42501.
7. **`definida` en 0041 sin revisar nivel ni esquema:** queda cubierto por la regla 2b del dictamen del arquitecto.

*Por qué:* se sigue lo que recomiendan `seguridad` y la revisión. Se dan avisos claros a soporte sin bloquear, se corrige ahora solo lo que es poco trabajo y evita un dato falso en la guía, y nada general supone un rubro ni un régimen. No hay gasto ni nada irreversible.

*Hecho (2026-12-16):* puntos 1, 2 y 5 aplicados con pruebas. Cifras: `cifras-de-ley-cargadas.ts` filtra por `CLAVES_DE_PARAMETROS` y por la fecha de Guatemala (`plataforma-alta-cifras-de-ley.api.prueba.ts`). Fallos: el catálogo lanza `FalloDeEstadoDeModulo` con la clave del módulo y `RegistroDeFallosDeAltaEnPino` escribe solo `modulo` y `codigo`. Cliente: `usar-guia-de-alta.prueba.ts`. `LectorDeConfiguracion.obtenerVarias` lee una vez; `LecturasDeAlta.fijarTiempos` corre antes de la primera lectura. Pendiente de otros pasos: «No se pudo revisar <módulo>» en la guía (AY-10, punto 2); la prueba de superacceso del paso que quite `SUPERUSER` (2a y 6); la regla 2b para los módulos que achiquen `niveles`.

**Pendiente de AY-9:**

- Marcar `requeridaParaOperar` en las claves de otros módulos cuando sus diseños lo pidan (hoy solo la tarifa de jornal de Cultivos).
- Fuera de AY-9: (4), (8) (con `AND u.activo` y `pg_temp` en 0039) y el dueño sin `SUPERUSER` (con la condición a).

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

**AY-5, programado (2026-12-16); falta la comprobación de `pruebas-qa` en el navegador.** Textos de «Configurar la empresa» en `core/ayuda.ts` y `empresas/ayuda.ts` (`AYUDA_*`,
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
- *Respuesta del representante del usuario (2026-12-21), revisión de AY-5 (con el dictamen del contador):*
  - **Estado vacío de Inmuebles** (hallazgo medio): `VACIOS_EMPRESAS.inmuebles.descripcion` dirá «Cree el primero con los datos de su inscripción en el Registro de la Propiedad (finca, folio y libro) o, si no está inscrito, de su documento de derechos posesorios.» Se toma el texto del contador.
    - Dictamen del contador: «documento de propiedad» como término único es inexacto para quien solo tiene derechos posesorios. Quien solo posee no es propietario inscrito, y en el área rural es muy común tener terrenos así. El contador citó de memoria el Código Civil (arts. 612, 620 y 1124) y la Ley de Titulación Supletoria (Decreto 49-79); conviene confirmar esas citas en el texto oficial antes de usarlas en la documentación.
    - El texto usa los mismos términos que el formulario. No nombra solo el «Registro General», porque en Quetzaltenango existe el Segundo Registro.
    - `empresas/ayuda.prueba.ts` revisa que traiga «Registro de la Propiedad» y «derechos posesorios», y que no traiga «documento de propiedad».
    - Se aplica lo decidido el 2026-12-16.
  - **Contraseña inicial:** `CAMPOS_CORE.contrasenaInicial` copia la frase del paso 2 de Usuarios: «Mínimo 10 caracteres. Entréguesela en persona o por un mensaje privado y pídale que la cambie al entrar, con el botón de la llave que verá junto a su nombre, al pie del menú (en el celular, abra primero el menú).» La prueba de cobertura exige que las dos frases coincidan en «que verá junto a su nombre» y en «en el celular, abra primero el menú».
  - **Usuario que no ve nada:** «Porque todavía no tiene un rol ni permisos. Asígnele un rol al crearlo o después con el botón del escudo en su tarjeta de Usuarios.» Se aplica el mismo criterio que con el botón de la llave: en la tarjeta, el botón es solo un icono, y «Roles y permisos» también es el nombre de la pantalla de Roles.
  - **Tono:** se aprueba el de `core/ayuda.ts` y `empresas/ayuda.ts` con estas tres correcciones.
    - La frase de la fecha de inicio sobre el IVA mensual la revisa el contador en AY-6.
    - Nota del contador para AY-6: si se agrega ayuda sobre la titularidad, aclarar que en un terreno de un tercero los datos son los del dueño o poseedor y que el arrendamiento es otro documento.
  - **Prueba de cobertura** (calidad, no producto): se recomienda validar que cada `permiso` de requisito exista entre los permisos declarados, y exigir al menos un `EncabezadoPagina` en cada página que no esté en `SIN_AYUDA_POR_AHORA`.
    - Hecho: el permiso se compara con los de las rutas de core y empresas; `IniciarSesion`, `PanelInicio` y `SinPermiso` (sin encabezado por diseño) están en `SIN_ENCABEZADO`.
  - **Estado de la fila AY-5:** «Programado (2026-12-16); falta la comprobación de pruebas-qa en el navegador». Pruebas-qa confirma en escritorio y en celular cada frase, en especial las de la llave y del escudo.
  - **Configurable:** nada, porque son textos de ayuda.
  - **Escalado al dueño:** nada.


**Respuesta del representante del usuario (2026-12-21), AY-6: textos de ayuda fiscal**

Resumen del dictamen de `contador-guatemala` (2026-12-21, base 241c4370): «correcto con ajustes». Están bien: el NIT sin «CF», el tipo de persona, el fondo de la ayuda del agente de ISR (art. 47), las etiquetas de los regímenes derogados, la ayuda del régimen general, la lectura «vigencia base» del paso fiscal y la fecha de inicio, salvo su última frase.

Hallazgos:
- H1: no es cierto que, sin Libro de compras, «Arrancar calcula como régimen general y se lo avisa». Inventarios sí supone el general y avisa. Cuentas por cobrar, Ventas y Ganadería (leche) suponen «no es el general» y no avisan. Multimoneda recibe `null`.
- H2: la casilla «Lleva contabilidad completa (agente de retención del ISR)» se queda corta. El art. 47 solo trata la retención al régimen opcional simplificado; la de los trabajadores y la de los no residentes son aparte.
- H3: exportar no basta para ser agente de retención del IVA (Decreto 20-2006, arts. 1, 2, 5 y 6).
- H4: la fecha de inicio sí se mueve, con condiciones.
- H5: si la vigencia de hoy tiene un régimen derogado, nada lo avisa.
- H6: una empresa nueva trae «general» y «utilidades» ya marcados.

Decisiones:
- **P1. Régimen de IVA de una empresa nueva:** sin valor y obligatorio, igual que el tipo de persona. Se quita «general» de `fiscalesDeEmpresaPorOmision`. Es la misma línea de R1-b y R1-f del dueño (2026-10-05): no se supone el régimen general.
- **P2. Casilla del ISR:** se cambian la etiqueta y la ayuda como dice §3.6 del dictamen. Es solo texto del cliente; también cambia la etiqueta en `detallesDeEmpresa`.
- **P3. Supuesto cuando faltan los datos fiscales:** es un defecto, no algo que se configure. Se encarga a `arquitecto-de-datos`, con `contador-guatemala`, que todos los módulos usen el mismo supuesto y siempre avisen. Se suma al pendiente de PLAN §3.11 (dónde viven los datos fiscales). Se resuelve antes de vender a una empresa sin Libro de compras, sin frenar AY-6, y no cambia ningún documento ni reporte ya registrado. Mientras tanto, el paso informativo dice: «Su régimen de IVA e ISR se registra en Libro de compras, que no está activo. Mientras no lo registre, algunos cálculos de IVA pueden no corresponder a su régimen. Si su empresa no es del régimen general, o si no está seguro, pida a soporte que active Libro de compras.» Reemplaza el texto que puse el 2026-12-15.
- **P4:** la ficha muestra «Nombre o razón social» y «Nombre comercial».
- **P5:** por ahora no se agrega la frase de los estados financieros auditados (criterio SAT 04-2025). Solo la respalda una fuente secundaria y la certeza es media. Se suma cuando el contador la confirme en la fuente oficial de la SAT.
- **P6:** si la vigencia fiscal de hoy tiene un régimen derogado, el paso muestra un aviso sin bloquear. No cambia la regla de «hecho».
- **Fecha de inicio:** se usa el texto de §3.2 del dictamen en lugar de «ya no se puede mover libremente». Versión larga: «Elíjala antes de cargar saldos. Mientras la carga inicial esté abierta puede corregirla, salvo que algún saldo o movimiento ya registrado deje de cuadrar con la fecha nueva (por ejemplo, el saldo del estado de cuenta de un banco o un mes ya cerrado); Arrancar le dice cuál. Cuando cierra la carga, la fecha queda fija: para cambiarla hay que reabrir la carga, con permiso y escribiendo el motivo, que queda registrado. Cambiarla en Arrancar no cambia nada de lo que ya declaró a la SAT.» Versión corta: «Elíjala antes de cargar saldos: después solo se mueve si nada deja de cuadrar, y con la carga cerrada hay que reabrirla.»
- **Textos finales:** los de §3.1, §3.3, §3.4, §3.5, §3.6, §3.7 y §3.8 del dictamen, con este ajuste obligatorio: **ningún texto de ayuda lleva cifras de ley**. Es el principio del dueño: las cifras de ley son parámetros que Soporte actualiza, nunca texto en el código, y las variables de instalación de Libro de compras no son públicas. Por eso:
  - régimen general: «Cobra IVA en sus ventas y descuenta el IVA de sus compras (crédito fiscal); declara cada mes.»
  - ISR sobre utilidades: «Paga un porcentaje sobre la utilidad del año, con pagos trimestrales a cuenta y declaración anual. Exige contabilidad completa.»
  - opcional simplificado: «Paga cada mes un porcentaje de sus ingresos (uno menor sobre el primer tramo de cada mes y otro sobre el resto), por retención de quien le compra o directamente.»
  - regímenes derogados: «Lo derogó el Decreto 31-2024: sirve solo para registrar períodos anteriores a su derogación.» No se pone el mes.
  - contabilidad completa, en `preguntaContabilidadAyuda` y en el glosario: «…un comerciante individual debe llevarla si su activo pasa del límite del Código de Comercio (art. 368)…», sin el monto.
  - en §3.6 y §3.8 los artículos se citan como los dio el contador. Antes de mostrar en pantalla un número de artículo con certeza media, el contador lo confirma en el texto oficial (§6 del dictamen).
- **Agente de retención del IVA:** el predeterminado es «Ninguno»; ser agente exige un acto de la SAT. Las etiquetas son las de §3.5: «Exportador (habitual inscrito en la SAT o del Decreto 29-89)», «Otro (autorizado o designado por la SAT)», sin «o con contabilidad completa».
- **Qué se configura:** los textos de ayuda no, porque la ley es igual para todas las empresas. Los datos fiscales ya se guardan por empresa y con vigencias. El supuesto cuando faltan datos se corrige, no se vuelve variable. No se crea ninguna variable nueva.

El dueño puede revisar y cambiar estas decisiones.

**Hecho en el servidor (2026-12-21): AY-6, textos fiscales y P1 y P6.** Commits «Ayuda AY-6:». Lo que quedó:

- **P1:** el esquema de la sección fiscal de Empresas (`esquemaSeccionFiscalDeEmpresa`) ya no pone `regimenIva` por omisión: sin él responde 400 en `secciones.libro-de-compras.regimenIva` con «Escoja el régimen de IVA.». Las pruebas y los escenarios que lo suponían ahora lo mandan. La respuesta de `GET /api/libro-de-compras/empresas/:id/datos-fiscales` de una empresa sin guardar (`guardado: false`) sigue trayendo `general`/`utilidades` como formulario vacío: **el cliente no debe usarlos** (con `guardado: false` parte de `fiscalesDeEmpresaPorOmision`, que ya no trae régimen).
- **P6:** paso nuevo `libro-de-compras.regimen-vigente` (mismos permisos y módulo que el paso fiscal), solo lectura: «hecho» es que la vigencia de hoy (la del primer día del mes en curso, igual que el repositorio del historial) **no** tiene `contribuyente_agropecuario` ni `pequeno_contribuyente_electronico`; sin vigencias, «hecho». No tiene casilla: el cliente lo usa solo como aviso cuando llega `hecho: false` y no cuenta como pendiente. La regla del paso `libro-de-compras.datos-fiscales` no cambió.
- **Decisión al programar:** el paso no lee la fecha de derogación de la variable de instalación (un paso solo hace `select exists`, sin configuración): da por derogados esos dos regímenes siempre. Hoy coincide (la derogación fue en 2025 y la fecha ya pasó).
- Pruebas: la de «régimen de IVA obligatorio» y la del aviso, en `libro-de-compras-datos-fiscales-de-empresa.api.prueba.ts` y `puesta-en-marcha-pasos.api.prueba.ts`.

**Hecho en el cliente (2026-12-21): AY-6.** Commits «Ayuda AY-6:». Lo que quedó:

- **P1:** el formulario fiscal de una empresa nueva parte sin régimen de IVA (`regimenIva: null`), sin ISR y con el agente de IVA en «Ninguno». Si el servidor responde `guardado: false`, el cliente no usa su «general» y «utilidades». Mientras no se escoge el régimen no se propone nada ni se pregunta por la contabilidad. El error del servidor («Escoja el régimen de IVA.») sale en el campo.
- **P2:** la casilla se llama «Lleva contabilidad completa (retiene ISR a proveedores del régimen opcional simplificado)» y su ayuda aclara que la retención a trabajadores y a no residentes es otra. Cambia también en la ficha.
- **P4:** la ficha de la empresa muestra «Nombre o razón social» y «Nombre comercial» justo después del NIT.
- **P6:** si el régimen de IVA que rige hoy está derogado, la ficha fiscal y el formulario muestran un aviso sin bloquear (`AvisoDeRegimenDerogado`).
- Textos (`libro-de-compras/textos.ts` y `ayuda.ts`): agente de IVA («Exportador (habitual inscrito en la SAT o del Decreto 29-89)», «Otro (autorizado o designado por la SAT)», ayuda con «Exportar no basta»), ayudas de régimen de IVA e ISR sin cifras de ley ni el mes de la derogación (también se quitaron el 5 % y el 65 % de las ayudas del proveedor), `isrNoAplicaAyuda`, y «Más información» con «Dónde lo encuentro» en tipo de persona, régimen de IVA, régimen de ISR y agente de retención. Las ayudas de campo usan la prop `ayuda` de `CampoSelector`.
- Fecha de inicio: texto largo y corto del dictamen (§6) en `empresas/ayuda.ts`, `datos-de-empresa.ts` y el glosario.
- Glosario: `nit`, `tipo-de-persona`, `regimen-de-iva`, `regimen-de-isr`, `agente-de-retencion` y `contabilidad-completa`, y la ayuda de la ficha de la empresa los lista. Pregunta nueva en la ficha: «¿Dónde escribo el régimen de IVA y el de ISR?».
- P3: el texto del paso informativo queda en `PASO_SIN_REGIMEN_FISCAL` (`empresas/ayuda.ts`) para que AY-4 lo muestre sin casilla cuando Libro de compras no esté activo; el texto de 2026-12-15 de arriba queda reemplazado por este.

**Decisiones al programar (para el revisor y el contador):**

- El texto del dictamen del contador (§3.x) no estaba en el repositorio: se escribió con lo que el representante dejó en sus decisiones. El contador debe revisar los textos nuevos, en especial las ayudas ampliadas, las definiciones del glosario y la etiqueta de la casilla del ISR.
- Se muestra «art. 47» (Decreto 10-2012), que el contador ya validó. El «art. 368» del Código de Comercio se quitó (2026-12-21, revisión de Opus): el texto dice «…si su activo pasa del límite que fija el Código de Comercio…» y el número vuelve cuando el contador lo confirme en el texto oficial.
- ~~La guía «Primeros pasos» (AY-4) todavía no existe en el cliente~~: ya existe (1f949e1e); el paso informativo P3 y el aviso P6 se conectaron en AY-6 (ver la tercera revisión).

**Respuesta del representante del usuario (2026-12-21), revisión de AY-6**

- **Art. 368 en pantalla:**
  - Se quita de `preguntaContabilidadAyuda` y de `GLOSARIO['contabilidad-completa']`. El texto queda «…si su activo pasa del límite que fija el Código de Comercio…», sin monto ni artículo.
  - Sigue fuera hasta que `contador-guatemala` lo confirme en el texto oficial. Si lo confirma antes de unir, vuelve en el mismo cambio de texto; si no, se une sin él y se agrega después.
  - El art. 47 del Decreto 10-2012 se queda, porque el contador ya lo validó.
  - Aplica mi regla del 2026-12-21: un artículo de certeza media no se muestra sin confirmarlo.
- **Validación de los textos fiscales:**
  - AY-6 no se une sin ella, porque la fila la exige.
  - Se hace una sola consulta a `contador-guatemala` sobre el worktree con todo lo pendiente:
    - las ayudas de `CAMPOS_FISCALES`;
    - las seis definiciones del glosario (`nit`, `tipo-de-persona`, `regimen-de-iva`, `regimen-de-isr`, `agente-de-retencion`, `contabilidad-completa`);
    - `AYUDA_DE_REGIMEN_DE_ISR_DE_EMPRESA.exento`;
    - `TEXTOS_DE_REGIMEN_DEROGADO`;
    - `agenteIvaAyuda`;
    - la etiqueta y la ayuda de la casilla del ISR;
    - `PASO_SIN_REGIMEN_FISCAL`;
    - el art. 368 y la frase de P5.
  - El contador responde con el texto final de cada uno.
  - Las correcciones se aplican de una vez, como cambio de solo texto. Bastan `revisar` y las pruebas del cliente de lo tocado; no hace falta la suite completa.
  - Un texto que quede en duda se deja en su forma más corta y segura, sin artículos ni afirmaciones dudosas, y AY-6 se une igual.
  - La frase de P5 sigue fuera hasta que el contador la confirme en la fuente oficial de la SAT.
  - Siguen mis reglas del 2026-12-21: sin cifras de ley, sin el mes de la derogación y agente de IVA «Ninguno» por omisión, con las etiquetas de §3.5.
  - Una sola consulta y cambios de solo texto evitan el cuello de botella que el dueño pidió no crear.
- **Paso `libro-de-compras.regimen-vigente` (P6):**
  - Solo mira la vigencia de hoy, la del primer día del mes en curso.
  - Las pruebas deben cubrir tres casos:
    - base derogada con una vigencia posterior ya vigente en el régimen general: no avisa (quien se pasó al general tras el Decreto 31-2024);
    - vigencia futura en un régimen derogado: no avisa hoy (registrar un régimen derogado para un período futuro le toca a la validación de Libro de compras, no a este aviso);
    - vigencia de hoy en un régimen derogado: avisa sin bloquear, y el paso fiscal no cambia su «hecho».
- **Qué se configura:** nada nuevo. Los textos de ley son iguales para todas las empresas, y los datos fiscales ya se guardan por empresa y con vigencias.
- **Escalado al dueño:** nada.

El dueño puede revisar y cambiar estas decisiones.

**Hecho tras la revisión (2026-12-21):** se quitó el art. 368 de los dos textos y las pruebas de API del paso P6 cubren los tres casos.

**Respuesta del representante del usuario (2026-12-21), segunda revisión de AY-6: validación del contador**

Resumen de los dictámenes: la revisión marcó en alto que faltaba la validación de `contador-guatemala` sobre los textos fiscales de AY-6. El representante ratificó su decisión anterior: el requisito sigue y la consulta la hace el coordinador una sola vez.

- **El requisito se mantiene.** AY-6 no se une sin la consulta a `contador-guatemala`. Se ratifica la respuesta del 2026-12-21 («Revisión de AY-6»). La fila del paso la exige, el §2 dice que todo texto fiscal lo valida el contador y validar lo fiscal le toca al contador, no al representante.
- **Quién la hace.** El coordinador, porque el worktree no tiene acceso al agente. Es una sola consulta sobre este worktree, con esta lista cerrada:
  - las ayudas de `CAMPOS_FISCALES` (`cliente/src/modulos/libro-de-compras/ayuda.ts`);
  - las seis definiciones del glosario: `nit`, `tipo-de-persona`, `regimen-de-iva`, `regimen-de-isr`, `agente-de-retencion` y `contabilidad-completa`;
  - `AYUDA_DE_REGIMEN_DE_ISR_DE_EMPRESA.exento`;
  - `TEXTOS_DE_REGIMEN_DEROGADO`;
  - `agenteIvaAyuda`;
  - la etiqueta y la ayuda de la casilla del ISR;
  - `PASO_SIN_REGIMEN_FISCAL` (`cliente/src/modulos/empresas/ayuda.ts`);
  - la confirmación del art. 368 del Código de Comercio, la frase de P5 (criterio SAT 04-2025) y los artículos de certeza media (§6 de su dictamen).

  No se repite lo que el contador ya validó: NIT sin «CF», tipo de persona, art. 47 del Decreto 10-2012, etiquetas de los regímenes derogados, ayuda del régimen general, lectura «vigencia base» y fecha de inicio.
- **Cómo se aplica.** Todo en un solo cambio de solo texto, con `revisar` y las pruebas del cliente de lo tocado. No hace falta la suite completa.
- **Textos en duda.** Si el contador deja alguno en duda, queda en su forma más corta y segura (sin artículos, montos ni afirmaciones dudosas) y AY-6 se une igual. Esta salida vale solo para lo que el contador deje en duda: no reemplaza la consulta, y sin consulta no se une.
- **Art. 368 y frase de P5.** El art. 368 entra solo si el contador lo confirma. La frase de P5 sigue fuera hasta que la confirme en la fuente oficial de la SAT. Ninguno de los dos impide unir.
- **Reglas que siguen del 2026-12-21.** Ningún texto lleva cifras de ley ni el mes de la derogación. El agente de IVA es «Ninguno» por omisión, con las etiquetas de §3.5.
- **Mientras tanto.** AY-6 espera para unirse y el trabajo sigue con los pasos que no dependen de él (AY-7c, AY-8…).
- **Qué se configura.** Nada nuevo: los textos de ley son iguales para todas las empresas, y los datos fiscales ya se guardan por empresa y con vigencias.
- **Escalado al dueño.** Nada.

El dueño puede revisar y cambiar estas decisiones.

**Hecho (2026-12-21): validación del contador de AY-6.** Cumplida con los dos dictámenes de `contador-guatemala` resumidos abajo, que sirven de constancia. El cambio de solo texto está aplicado (`libro-de-compras/ayuda.ts` y `textos.ts`, glosario, `empresas/ayuda.ts` y sus pruebas).

**Respuesta del representante del usuario (2026-12-21), AY-6: consulta única a `contador-guatemala` sobre los textos fiscales**

Resumen del dictamen («correcto con ajustes»):
- Un solo texto estaba mal: `PASO_SIN_REGIMEN_FISCAL`. Su condición «si su empresa no es del régimen general» contradice al código. Sin Libro de compras, Cuentas por cobrar (`entorno-y-configuracion-del-cobro.ts`), Ventas y Ganadería (leche) tratan a la empresa como si no fuera del general, así que el aviso callaba ante quien más arriesga.
- Los demás textos están bien en lo esencial, con ajustes de redacción:
  - `exento`: solo exime las rentas que la ley señala y la exención debe estar reconocida por la SAT;
  - agente de IVA: el exportador lo es por calificación de la SAT, y los operadores de tarjetas lo son por ley;
  - glosario `regimen-de-isr`: «exento» no es un régimen, es una condición;
  - ISR: el cambio entre utilidades y opcional simplificado rige desde el 1 de enero siguiente;
  - contabilidad completa: también la lleva quien está en el régimen sobre utilidades aunque no sea comerciante (productor agropecuario);
  - regímenes derogados: el traslado a otro régimen fue obligatorio.
- Ningún texto lleva cifras de ley ni el mes de la derogación.
- Artículos:
  - se confirma el art. 47 del Decreto 10-2012;
  - no se confirmaron en el texto oficial el art. 368 o 371 del Código de Comercio (las fuentes se contradicen), el numeral del art. 9, los artículos del Decreto 20-2006, los arts. 50 y 51 del Decreto 10-2012 ni el art. 20 del Decreto 31-2024;
  - P5 (criterio SAT 04-2025) lo respalda Deloitte, pero el portal de la SAT respondió 403.

Decisiones:
- **Textos finales:** se aplican los de §2 del dictamen, en un solo cambio de solo texto:
  - `CAMPOS_FISCALES`: los cuatro textos y el «dónde» del agente de IVA; los demás «dónde» quedan en `EN_EL_RTU`;
  - las seis definiciones del glosario;
  - `AYUDA_DE_REGIMEN_DE_ISR_DE_EMPRESA.exento` y `.opcional_simplificado`; `.utilidades` sin cambio;
  - `TEXTOS_DE_REGIMEN_DEROGADO.ficha` y `.formulario`;
  - `agenteIvaAyuda`, `agenteIsrAyuda` y `preguntaContabilidadAyuda`;
  - `PASO_SIN_REGIMEN_FISCAL`.

  Se verifica con `revisar` y las pruebas del cliente de lo tocado; si alguna prueba compara el texto anterior, se actualiza. Con eso AY-6 se une.
- **`PASO_SIN_REGIMEN_FISCAL`:** queda «Su régimen de IVA e ISR se registra en Libro de compras, que no está activo en su cuenta. Mientras no lo registre, Arrancar no conoce su régimen y algunos cálculos de IVA pueden no corresponder al suyo, cualquiera que sea, también si es del régimen general. Pida a soporte que active Libro de compras y regístrelo.» Reemplaza el texto de P3 de mi respuesta anterior del 2026-12-21.
- **Etiqueta de la casilla del ISR:** sin cambio. Si en el celular se corta, puede quedar «Lleva contabilidad completa» y el resto pasa a la ayuda.
- **Etiqueta `AGENTES_DE_RETENCION_DE_IVA.otro`:** pasa a «Otro (designado por la SAT o por la ley)». Reemplaza la que fijé en §3.5, porque la ley también nombra agentes.
- **Productor agropecuario:** se agrega la frase en `preguntaContabilidadAyuda` y en el glosario `contabilidad-completa`. Es el caso de la finca de referencia.
- **Ficha, «¿Cuándo está lista la empresa para registrar?»:** se agrega «y, si tiene Libro de compras, su régimen de IVA e ISR». Es solo texto; no cambia la regla de «hecho».
- **Extras de solo texto en el mismo cambio:**
  - `AYUDA_DE_REGIMEN_DE_IVA.primario_pecuario`: «Régimen especial del Decreto 31-2024 (primario o pecuario): paga un porcentaje de sus ventas en lugar de declarar IVA e ISR; sus facturas no dan crédito fiscal.»
  - `agenteIvaNoAplicaAyuda`: «En Arrancar, solo una empresa del régimen general se marca como agente de retención del IVA.» Así no afirma como ley lo que es una regla de la app.
- **Artículos en pantalla:**
  - solo se cita el art. 47 del Decreto 10-2012;
  - los de certeza media no se muestran: los textos quedan en su forma segura («el límite que fija el Código de Comercio», el cambio de ISR sin número de artículo);
  - la frase de P5 sigue fuera hasta que se confirme en la fuente oficial de la SAT. El texto listo está en §3 del dictamen.

  Ninguno impide unir.
- **Pendiente para `arquitecto-de-datos` con el contador (no bloquea AY-6):**
  - si el sector público puede ser agente de retención del IVA con cualquier régimen (hoy `problemasDelAgenteDeIva` lo limita al general);
  - un aviso sin bloqueo cuando el régimen de ISR cambia entre utilidades y opcional simplificado en un mes distinto de enero;
  - P3: un solo supuesto de «régimen desconocido» en todos los módulos, que siempre avise. Se resuelve antes de vender a una empresa sin Libro de compras.
- **Predeterminado:** la empresa nueva queda sin régimen de IVA ni de ISR y con el agente de retención del IVA en «Ninguno», sin régimen supuesto (P1, R1-b del dueño).
- **Qué se configura:** nada nuevo. Los textos de ley son iguales para todas las empresas, y los datos fiscales ya son por empresa y con vigencias. Lo que se supone cuando faltan datos es un defecto que se corrige, no una variable.
- **Escalado al dueño:** nada.

El dueño puede revisar y cambiar estas decisiones.

**Respuesta del representante del usuario (2026-12-21), AY-6: segundo dictamen del contador y hallazgos bajos de la revisión**

Resumen del segundo dictamen de `contador-guatemala` («correcto con ajustes»):
- La validación que exigía la fila AY-6 queda cumplida con este dictamen y con el anterior; sirve de constancia.
- Da por correctos:
  - el texto final de `PASO_SIN_REGIMEN_FISCAL`, que ahora también avisa a la empresa del régimen general (Decreto 27-92, débito y crédito; Decreto 20-2006, retenciones);
  - «Otro (designado por la SAT o por la ley)», `agenteIvaNoAplicaAyuda` y la frase de la ficha;
  - la frase del productor agropecuario, siempre que no cite el art. 9 del Código de Comercio;
  - `CAMPOS_FISCALES.regimenIsr`, que debe mantenerse igual a la tabla de regímenes.
- Su único ajuste nuevo es `primario_pecuario`. Decir «en lugar de declarar IVA e ISR», sin más, es demasiado amplio por dos razones: el intermediario de ganado bovino paga sobre utilidades, y quien tiene otras actividades tributa por ellas en el régimen general o en el de pequeño contribuyente. Certeza media: se basa en el resumen de Consortium Legal, porque el PDF de Deloitte no se dejó leer.
- Siguen fuera, sin impedir unir: el art. 368 o 371 del Código de Comercio y la frase de P5.

Decisiones:
- **`AYUDA_DE_REGIMEN_DE_IVA.primario_pecuario`:** reemplaza al texto de la decisión anterior y queda «Régimen especial del Decreto 31-2024 (primario o pecuario): por las ventas de ese régimen hace un pago definitivo en lugar de IVA e ISR; sus facturas no dan crédito fiscal.» Va en el mismo cambio de solo texto. Por qué: es la recomendación del especialista y la forma prudente; no afirma la base del cálculo mientras no se confirme en el texto oficial.
- **Validación del contador:** la nota «Pendiente (otro momento)… sigue siendo requisito para unir AY-6» pasa a «Hecho» y remite a estos dos dictámenes.
- **Prueba del glosario:** conserva su nombre («que validó el contador»), que ahora es cierto, y su lista de claves agrega `contabilidad-completa`.
- **Orden AY-4 / AY-6:** no se reabre. Este paso deja listos `PASO_SIN_REGIMEN_FISCAL` y el paso `libro-de-compras.regimen-vigente`, y AY-4 los muestra: el paso informativo sin casilla y el aviso P6 sin pendiente. Lo reviso en AY-4.
- **Pendientes que no bloquean:**
  - La lista de regímenes derogados y su fecha salen de una sola fuente en el servidor: el parámetro de instalación por vigencia que actualiza Soporte. El paso `regimen-vigente` deja de escribirla a mano en SQL y el cliente deja de repetirla. Lo hace `programador-backend` en el próximo paso que toque Libro de compras o en AY-4.
  - Antes de AY-4, `arquitecto-de-datos` hace que `AvanceDeUnPaso` diga si el paso es «casilla» o «aviso». Un aviso nunca cuenta como pendiente.
  - Las pruebas de `SeccionFiscalDeEmpresa.vue` (error en el campo y aviso con un régimen derogado) quedan para `pruebas-qa`.
  - Antes de que Ganadería calcule algo con el régimen pecuario, el contador confirma en el texto oficial del Decreto 31-2024 la base del pago definitivo, incluido el intermediario de bovinos.
  - También queda por confirmar en el texto oficial el art. 368 o 371 y el art. 9 del Código de Comercio, y la frase de P5 en el portal de la SAT.
- **Predeterminado:** sin cambio. La empresa nueva queda sin régimen de IVA ni de ISR y con el agente de IVA en «Ninguno».
- **Qué se configura:** nada nuevo por empresa. La fecha de derogación ya es un parámetro de instalación por vigencia.
- **Escalado al dueño:** nada.

El dueño puede revisar y cambiar estas decisiones.

**Pendiente de AY-6 (otros):**

- `contador-guatemala` confirma en el texto oficial los números de artículo de certeza media (§6 del dictamen) y la frase de P5.
- P3: `arquitecto-de-datos` con `contador-guatemala` unifican el supuesto sin datos fiscales en todos los módulos (PLAN §3.11).
- `pruebas-qa` comprueba en el navegador (escritorio y celular) la sección fiscal, la ficha y los avisos.

**AY-7c (servidor), hecho (2026-12-22).** `GET /api/configuracion` devuelve en cada variable `control`, deducido de su
esquema Zod (`core/configuracion/aplicacion/control-de-la-variable.ts`): `{ tipo: 'si_no' | 'numero' | 'texto' | 'otro' }` o
`{ tipo: 'opcion' | 'opciones', opciones: [{ valor, etiqueta }] }`. `opcion` es elegir una (enumeraciones y uniones de
literales) y `opciones`, marcar varias (listas de una enumeración). `valor` conserva su tipo (`30` número, `'reales'` texto).
Decisiones:

- Los **valores** salen solo del esquema. Los **nombres en pantalla** se declaran en el servidor, por módulo, en
  `<modulo>/etiquetas-de-configuracion.ts` (Planilla en dos archivos) y el `modulo.ts` los pone con `conEtiquetas`
  (`core/modulos-sistema/etiquetas-de-configuracion.ts`). Así el cliente no copia el catálogo. Una prueba
  (`modulos/etiquetas-de-configuracion.prueba.ts`) exige una etiqueta por opción y ninguna de más.
- Las etiquetas son texto de interfaz escrito a partir de la descripción de cada variable; no cambian ninguna regla.
- `control` va también en las variables numéricas que empiezan en `null`, para que el cliente envíe un número.

**AY-7c (cliente), hecho (2026-12-22).** La pantalla decide el control por `control.tipo`: interruptor, número, texto,
selector (`opcion`, por nombre) o casillas (`opciones`); «Valor actual» y «Heredado» usan las etiquetas. Decisiones:

- Mientras un nivel hereda, el control muestra lo heredado y «Guardar» queda apagado hasta cambiar algo (antes un
  interruptor heredado se veía apagado y un número vacío se habría guardado como cero). Intro también guarda.
- Las ocho variables `otro` que la pantalla deja cambiar tienen editor propio en su módulo (`editoresDeConfiguracion` y
  `formatosDeConfiguracion`): niveles de aprobación (Bancos), tramos de antigüedad (Ventas y cobros), días y meses por
  especie (Ganadería) y naturaleza de los avisos (Planilla). Una `otro` nueva sin editor sale de solo lectura.
- El editor de `cultivos.cosechas.subproducto_tras_cierre` toma sus opciones de `variable.control`.
- Cerrados los menores de «Configuración por módulo».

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
- ~~`representante-del-usuario` en AY-4: Localidades antes de Usuarios~~ Decidido (2026-12-21): Localidades antes de Usuarios.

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

**Respuesta del representante del usuario (2026-12-21), tercera revisión de AY-6: paso informativo P3 y aviso P6 en la guía**

Resumen de los dictámenes:
- **contador-guatemala.** Veredicto: correcto con ajustes. El texto de `PASO_SIN_REGIMEN_FISCAL` es correcto y no se toca. El paso P6 del servidor también está bien. Que el aviso no aparezca en ningún lado es un riesgo fiscal real: sin Libro de compras, Cuentas por cobrar, Ventas y Ganadería (leche) suponen que la empresa no es del régimen general, y sus documentos pueden salir sin el débito de IVA (Decreto 27-92, arts. 10 y 14). Recomienda conectarlo en AY-6. Pide que el aviso no se pueda ocultar a mano. Advierte que la guía sola no basta como red de seguridad: con `mostrar_primeros_pasos = false`, o sin pasos con casilla, el aviso no se ve.
- **representante-del-usuario (dictamen previo).** Conectarlo en AY-6 como requisito para unir. P6 entra en la guía si cabe en el cliente.

Decisiones:
- **Se conectan en AY-6.** AY-4 ya está en main (1f949e1e) y maneja pasos `informativo`. Por eso:
  - deja de valer la nota «La guía "Primeros pasos" (AY-4) todavía no existe en el cliente…»;
  - queda reemplazado el punto «Orden AY-4 / AY-6… AY-4 los muestra… Lo reviso en AY-4» de mi respuesta anterior del 2026-12-21.
- **P3, requisito para unir AY-6:**
  - `empresas/primeros-pasos.ts` agrega un paso `informativo` con `PASO_SIN_REGIMEN_FISCAL`: sin casilla, sin claves del servidor y sin contar como pendiente. No se puede ocultar a mano y deja de salir solo cuando se activa Libro de compras.
  - **Cuándo sale:** cuando Libro de compras no está activo y sí lo está Inventarios, Cuentas por cobrar y Ventas, Cultivos o Ganadería, como dice mi respuesta del 2026-12-15, confirmada por el contador. Si la guía no puede saber qué módulos están activos sin importar entre módulos, basta con «Libro de compras no está activo».
  - **Permisos:** `empresas.ver` y `empresas.editar`.
  - **Dónde va:** grupo `configurar-empresa`, orden 200, en lugar del paso de datos fiscales. Nunca salen los dos.
  - **Texto:** el validado por el contador, sin cambios.
  - **Prueba:** sale con Libro de compras apagado y uno de esos módulos activo. No sale con Libro de compras activo.
- **P6 en la guía:**
  - Es un paso de Libro de compras con la clave `libro-de-compras.regimen-vigente`, marcado como aviso.
  - Solo aparece con `hecho: false` y muestra `TEXTOS_DE_REGIMEN_DEROGADO.ficha`. Nunca tiene casilla, nunca cuenta como pendiente y no abre la guía por sí solo.
  - Si hace falta que el servidor distinga «casilla» de «aviso» (`AvanceDeUnPaso`, de `arquitecto-de-datos`), no bloquea la unión, porque la ficha y el formulario ya avisan con `AvisoDeRegimenDerogado`. En ese caso pasa al próximo paso que toque Libro de compras, junto con la fuente única de regímenes derogados.
- **Se suma al pendiente de P3 (PLAN §3.11):** las pantallas que calculan IVA sin datos fiscales (Cuentas por cobrar y Ventas, Ganadería) muestran ese mismo aviso siempre, sin depender de `core.ayuda.mostrar_primeros_pasos` ni de que la guía aparezca. Lo planifican `arquitecto-de-datos` y `contador-guatemala` junto con P3. No frena AY-6.

Por qué:
- Lo pidió el contador, y PLAN §3.11 lo asigna a AY-6.
- AY-4 se unió sin hacerlo. Si se deja para después, nadie se encarga, y la empresa sin Libro de compras, que es la que más arriesga (P3), se queda sin aviso.
- Es un aviso y no un bloqueo, porque el riesgo es de cálculo y no de dinero perdido de inmediato.

Qué se configura: nada nuevo. El paso depende de `core.ayuda.mostrar_primeros_pasos` y de los módulos activos de la cuenta. El texto es de ley y vale para todo régimen, también para el general.

Escalado al dueño: nada. El dueño puede revisar y cambiar estas decisiones.

**Hecho (2026-12-21):** `PasoDeGuia` suma el tipo `aviso` y las condiciones `sinModulo` y `conAlgunModulo` (la guía sí sabe los módulos activos por `moduloActivo`, sin importar entre módulos). P3 es `empresas.sin-regimen-fiscal` (clave propia, para no repetir la del servidor) y sale con Libro de compras apagado y Inventarios, Cuentas por cobrar (incluye Ventas), Cultivos o Ganadería activos. P6 es un paso de Libro de compras tipo `aviso`, orden 250, que solo se ve con `hecho: false`. Pendiente: el aviso permanente en las pantallas de IVA (arriba), que no depende de la guía.

**Respuesta del representante del usuario (2026-12-21), cuarta revisión de AY-6: los avisos no se ocultan ni se pliegan con su grupo**

- **Hallazgo (medio):** P3 (`empresas.sin-regimen-fiscal`) y P6 (`libro-de-compras.regimen-vigente`) estaban dentro del grupo `configurar-empresa`.
  - Ese grupo se puede ocultar (`repartirGrupos` en `usar-primeros-pasos.ts`).
  - `armarGrupo` (`juntar-pasos.ts`) no cuenta los pasos `informativo` ni `aviso`. Por eso el grupo se plegaba como «lista» cuando sus pasos con casilla estaban hechos u omitidos.
  - Resultado: el aviso de régimen desaparecía justo para la empresa que más arriesga, y la guía le decía «su empresa está lista». No había pruebas de esos casos.
- **Dictamen del contador-guatemala:** correcto con ajustes.
  - Un aviso fiscal visible no se pliega, no se oculta y no aparece junto a «está lista».
  - Recomienda la opción A, avisos fuera de los grupos: separa la tarea del riesgo fiscal y sirve de base para el aviso permanente en las pantallas de IVA (PLAN §3.11).
  - La opción B (el grupo no se pliega mientras tenga un aviso) le parece aceptable, pero un aviso nuevo en otro grupo podría volver a quedar oculto.
  - Nada se configura por empresa ni por régimen. Pide dos pruebas mínimas: grupo completo y grupo oculto.
  - Ley: Decreto 27-92, arts. 10 y 14.
- **Decisión:**
  - Los pasos `aviso` y el informativo fiscal P3 se muestran en una franja fija arriba de los grupos, sin «Ocultar» y sin plegado. También se ven con todos los grupos ocultos.
  - Cada aviso deja de salir solo por su condición: P3 al activar Libro de compras, P6 cuando la vigencia de hoy ya no está en un régimen derogado.
  - Mientras haya un aviso visible, la línea del grupo plegado dice «Pasos completos. Revise el aviso de arriba.». Ni el grupo ni la guía dicen «lista». «Su empresa está lista» solo sale sin avisos visibles.
  - Los pasos con casilla se siguen plegando, ocultando y omitiendo como preferencia de cada usuario.
  - Sin cambios en lo demás: los avisos siguen sin casilla y no cuentan como pendientes; P6 no abre la guía por sí solo; sigue la regla de §2.1, «sin pasos con casilla no hay guía»; el aviso permanente en las pantallas que calculan IVA sigue pendiente (PLAN §3.11).
- **Pruebas** (`juntar-pasos.prueba.ts` y `guia-de-primeros-pasos.prueba.ts`):
  - con Libro de compras apagado e Inventarios o Cuentas por cobrar activo, todos los pasos con casilla hechos y Roles omitido: P3 visible y sin «lista»;
  - el mismo caso con el grupo en `estado.ocultos`: P3 visible;
  - P6 con `hecho: false` y el grupo completo: igual que P3;
  - sin avisos y con todo hecho: «Su empresa está lista».
- **Por qué:**
  - Cumple la decisión anterior de que P3 «no se puede ocultar a mano», tomada a pedido del contador por el riesgo de IVA.
  - Evita un dato falso en la guía.
  - Es la opción recomendada por el especialista y no necesita piezas nuevas para los avisos de AY-10 en adelante.
  - Es aviso y no bloqueo porque el riesgo es de cálculo.
- **Qué se configura:** nada nuevo. Que un aviso fiscal no se pueda ocultar es un control fijo, igual en todas las empresas y regímenes. La guía sigue dependiendo de `core.ayuda.mostrar_primeros_pasos` y de los módulos activos.
- **Escalado al dueño:** nada. El dueño puede revisar y cambiar esta decisión.

**Hecho (2026-12-21):** `PasoDeGuia` suma `fijo`; `GrupoDeLaGuia.avisos` separa los avisos de `pasos`; `usarPrimerosPasos` expone `avisos` de todos los grupos (también los ocultos) y `GuiaDePrimerosPasos.vue` los pinta en una franja arriba. Las pruebas de los grupos y de las franjas están en `juntar-avisos-fijos.prueba.ts` y `guia-de-primeros-pasos.prueba.ts`. Solo cliente: el servidor no cambia.
