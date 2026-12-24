# Diseño de Ventas y caja (por formas de venta), Recetas y Producción — arquitecto de datos, 2026-11-23

_Agente `arquitecto-de-datos`. Base contable y fiscal: `dictamen-ventas-y-caja-2026-11-23.md` (contador-guatemala, «correcto
con ajustes»). Aterriza «Caja / ventas» de `docs/PLAN.md` §6. Lo que el arquitecto no comparte del dictamen, o que el código
ya resolvió de otra forma, va marcado **[corrige el dictamen]** y pasa a §22 para que lo valide el contador._

**Estado (2026-11-23): propuesta, con la validación del contador y la revisión de seguridad ya incorporadas. Nada de esto se
programa hasta que el usuario responda §21.** En este documento, **CV-n** es la corrección n del contador y **S-nn** el hallazgo
nn de seguridad; §22 dice dónde quedó cada uno. Los diseños aprobados no se reescriben: lo que este diseño les pide cambiar está en las **adendas de §18**, y ninguna contradice lo ya programado ni los
pasos LV-1, LV-2 y VC-0x en curso.

**Actualización (2026-11-23): Ventas/Caja y Cuentas por cobrar son un solo módulo, «Ventas y cobros» (clave `cuentas-por-cobrar`), e Inventarios es opcional.
**§24 manda sobre el resto de este documento**: clave y esquema, Inventarios apagado, interruptores de caja, crédito y cartera, y la tabla de pasos unificada.

Sirve a empresas de **cualquier rubro y régimen**, y a negocios **sin NIT**: nada aquí supone ganado, fincas, comida, régimen
de IVA o ISR, ni que la empresa sea agente de retención.

**Ya decidido por el usuario y que no se vuelve a preguntar:**

| Tema | Decisión | Fuente |
|---|---|---|
| Sin módulo Caseta | Lo resuelve el módulo general de ventas y caja | Usuario, 2026-11-23 |
| **Formas de venta** | «Si la forma tiene configuración FEL, es formal la venta; si no, es solo para control y es informal; puedo tener ambas a la vez». Se elige la forma en cada venta. **No existe un modo de la empresa** | Usuario, 2026-11-23 |
| Quién paga | Todas las ventas llevan el control de quién debe y quién pagó, con **recibos de pago** | Usuario, 2026-11-23 |
| Recetas y producción | Entran (ejemplo: desayunos), como función general | Usuario, 2026-11-23 |
| Existencias negativas | Nunca | INV-P4 |
| Costo por artículo y empresa; recálculo hacia adelante | Sin cambio | INV-A4, INV-A5 |
| Libro fiscal aparte de la cartera; un destino por documento | Sin cambio | VC-P5, VC-P7 |
| Recibo de cobro del documento fiscal | Sin cambio («Este recibo no sustituye la factura») | VC-P12 |

## 0. La propuesta en una página

- **Dos módulos** (actualizado por §24):
  - **«Ventas y cobros»** (clave `cuentas-por-cobrar`, esquema `cuentas_por_cobrar`), `dependeDe: ['terceros']`, con Inventarios
    **opcional**: formas de venta, catálogo de lo que se vende, mostrador, cajas, turnos, arqueos, comprobante interno, paso de
    control a formal, **crédito, cartera y recibos**. Caja, crédito y cartera se encienden por empresa (§24.3).
  - **`produccion`** (esquema `produccion`), `dependeDe: ['inventarios']`: recetas con versiones, órdenes de producción, real
    contra teórico. Es activable: quien solo revende no lo ve.
- **La forma de venta es el centro** (§3): un catálogo por empresa. Con configuración FEL, la venta es **formal**; sin ella,
  es **de control**. Conviven en la misma caja, turno, cartera, inventario y reportes. Cada venta guarda su forma y una **foto
  de lo fiscal**: cambiar la forma no altera el pasado.
- **Una sola cartera por cliente** (§6), **dentro del mismo módulo** (§24): un cargo de origen «venta de control» y un cobro en
  caja, sin exigir Libro de ventas ni Bancos. Los abonos a ventas de control dan un
  **recibo de pago**; los de documentos fiscales, el **recibo de cobro** ya aprobado.
- **Cada módulo puede faltar** (§2). La pieza que lo permite es un campo nuevo en la definición del módulo, **`usaTablasDe`**:
  separa «necesito sus tablas para mis llaves» (siempre existen en toda instalación, PLAN §3.2) de «debe estar activo»
  (`dependeDe`). Con él, `inventarios` deja de exigir Libro de compras **sin mover ninguna tabla ni llave**.

| Lo que quiere el negocio | Módulos activos (funciones por empresa en §24.3) |
|---|---|
| Servicios: facturar y cobrar, sin existencias ni caja | `cuentas-por-cobrar`, `terceros` (+ `libro-de-ventas` si factura con FEL) |
| Vender de contado, solo control, sin NIT | `cuentas-por-cobrar`, `terceros`, con `inventarios` si lleva existencias |
| Además, fiar y cobrar abonos | Encender crédito y cartera (sin Bancos ni libros) |
| Además, recetas y producción | + `inventarios`, `produccion` |
| Ventas formales | + `libro-de-ventas` (trae `libro-de-compras`) y, para certificar desde Arrancar, el futuro `facturacion-fel` |
| Depositar la caja al banco | + `bancos` |
| Partidas | + `contabilidad` |

- **Pasar de control a formal** (§3.7): un DTE cubre uno o varios comprobantes; el comprobante queda enlazado y no se
  reescribe, y en la cartera **la deuda y sus abonos se trasladan** al cargo del DTE sin duplicarse.
- **Salvaguardas del dictamen** (§3.8): motivo en empresa inscrita, correlativo sin huecos, reporte que no se apaga,
  conciliación mensual, permisos propios y **un solo juego de registros**: no hay forma de sacar una venta de control del
  inventario, de los reportes ni de Contabilidad.
- **Controles contra fraude de caja** (§4.8, §5, §9.0): segunda persona para anular y retirar, ventas y pagos inmutables en la
  base, alcance por caja que falla cerrado y auditoría que el dueño puede leer.
- **Fuera de v1:** emitir FEL (módulo `facturacion-fel`, con diseño aparte; aquí queda su puerto), mesas y comandas de cocina,
  listas de precios por cliente, promociones automáticas, trabajar sin conexión (PLAN: la app solo funciona con conexión).

## 1. Lo encontrado en el código y la base (verificado contra `main` el 2026-11-23)

1. **Dependencias hoy**: `inventarios`, `activos-fijos` → `libro-de-compras`; `libro-de-compras` → `terceros`; `bancos`,
   `terceros`, `multimoneda` → nada. Tres piezas leen `dependeDe`: `RegistroModulos.validarActivacion` y
   `validarDesactivacion` (no cambian), `dependenciasDeMigracion` (orden del migrador) y la prueba `llaves-entre-esquemas`,
   que solo admite llaves hacia `core`, esenciales y `dependeDe` transitivo (estas dos cambian, §2.3).
2. **El acoplamiento real de Inventarios con el libro** son **cuatro llaves** y lecturas, todas sobre columnas **nulas**:
   `articulos.concepto_de_gasto_id`, `documentos.concepto_de_gasto_id`, `documentos.documento_de_compra_id`,
   `movimientos (linea_de_documento_de_compra_id, documento_de_compra_id)`, más `descartes_de_lineas` (solo de la bandeja) y
   una orden (`libro-de-compras.cambiar_marca_de_inventario`). No usa `terceros`. **Por tanto se puede soltar la dependencia
   sin migrar datos.**
3. **Un bloqueo que no es de llaves**: el check `documentos_concepto_segun_destino` exige concepto de gasto en toda salida
   `gasto`, y ese catálogo es del libro (INV-A10). **Sin Libro de compras no se podría registrar ningún consumo.** §7.2 lo
   resuelve con un destino nuevo, sin tocar INV-A10.
4. **`ReglaDeIva` (§6.8 de Inventarios) aún no está programada** (es INV-9). «Se asume régimen general» se puede corregir antes
   de que exista.
5. **Clases del kardex**: `CLASES_DE_DOCUMENTO` en el dominio y su check. `salida_por_venta`, `devolucion_de_venta` y
   `entrada_de_produccion` estaban **reservadas** (§3.6 de Inventarios), con órdenes reservadas en su §9.
6. **Trampa del motor de costeo**: `esDevolucion(m)` es `tipo = 'salida' y movimiento_de_origen_id no nulo`. Una salida nueva
   que use `movimiento_de_origen_id` se costearía **como devolución a proveedor**. Las clases de este diseño no lo usan en
   salidas (§7.1).
7. **Trampa del recálculo**: las entradas conservan su costo y solo se recalculan las salidas. Si una compra con fecha anterior
   cambia el costo de un insumo, cambia la salida a producción **pero no** la entrada del producto terminado (§8.5).
8. **Correlativos** (`core.correlativos`): por empresa, clave y año, dentro de la transacción: si se deshace, no queda hueco.
   La clave admite una por forma (`ventas-y-caja.formas.<id>`). El reinicio anual es **de la empresa**
   (`core.correlativos.reinicio_anual`).
9. **Clientes**: `terceros.terceros` admite persona con solo el nombre (NIT y DPI nulos), `clientes` ya tiene el único
   `(id, cuenta_id)` (VC-0a). Sirve para «doña Marta, sin NIT».
10. **NIT de la empresa**: `core.empresas.nit` es **nulo** en 2 de las 4 empresas de desarrollo. Una empresa sin NIT ya es un
    caso real del modelo.
11. **Libro de compras**: `documentos.destino` es **`not null`** con tres valores. Un gasto de caja con factura no tiene destino
    hoy (§5.5).
12. **Normativa FEL [corrige el dictamen]**: el dictamen dice que el Acuerdo 13-2018 «aún se cita en 8 documentos». Buscado en
    `docs/`: aparece en **2**, ambos dictámenes históricos (`dictamen-cp2-cp3-2026-11-08.md` y
    `dictamen-cuentas-por-cobrar-y-ventas-2026-11-18.md`). Ningún diseño ni regla depende de él, y un dictamen fechado no se
    reescribe: basta una nota (§18, A-7).
13. **En curso** (tanda 9, ramas sin unir): INV-6 ya ocupa la migración `0006` de Inventarios y agrega clases de traslado; VC-0b
    ocupa la `0039` de Bancos. **Todo número de migración aquí es «el siguiente libre» al programar.**
14. **Base de desarrollo** (solo leída): `inventarios.documentos` y `articulos` con 0 filas; no existen `libro_de_ventas`,
    `cuentas_por_cobrar`, `ventas_y_caja` ni `produccion`. **No hay datos que convertir.**

15. **Privilegios** (verificado para S-03): `sentenciasDeRestriccion` filtra por prefijo de esquema, así que
    `RESTRICCIONES_DE_PRIVILEGIOS` **ya sirve** para `ventas_y_caja.*` sin cambiar el migrador. Solo su prueba y su TSDoc hablan
    únicamente de `core`.
16. **La auditoría se lee por cuenta, no por empresa**: la política `leer_en_la_cuenta` de `core.auditoria` filtra `cuenta_id`, y
    solo hay índices `(cuenta_id, creado_en)` y `(recurso, registro_id)`. Una pantalla para la empresa (S-06) **debe filtrar
    `empresa_id` explícitamente** o mostraría lo de las demás empresas de la cuenta.
17. **Faltan únicos para las llaves compuestas de S-25**: `core.empresas (id, cuenta_id)`, `core.archivos (id, empresa_id)` y
    `bancos.movimientos (id, empresa_id)` no existen (solo su PK). Se agregan en la adenda A-9.
18. **Una llave a `core.empresa_usuarios` no sirve para la autoría**: quitar a un usuario de la empresa borra su fila, y esa llave
    impediría retirarlo o dejaría ventas sin autor. Quién vendió sigue con llave a `core.usuarios` y su pertenencia se valida al
    escribir (§9.0).
19. **El motor conserva el costo de toda entrada** (`costoRecalculado`): `devolucion_de_venta` necesita un cambio explícito (§7.1).
20. **Precedente para configurar con auditoría**: `GuardarAjustesDelAviso` (Cuentas por pagar) audita `configurar` con antes y
    después, con un permiso de cuenta propio. Ventas lo copia (§14.4).

## 2. Fronteras y dependencias

### 2.1 Qué es de cada módulo

| Pieza | Módulo dueño | Lo que hacen los demás |
|---|---|---|
| Forma de venta, venta, líneas, comprobante interno, foto fiscal | `ventas-y-caja` | Nadie más escribe |
| Caja, turno, arqueo, efectivo, gastos de caja | `ventas-y-caja` | Bancos recibe el depósito por orden |
| Catálogo de lo que se vende (precio, combo, menú) | `ventas-y-caja` | Apunta al artículo de Inventarios; no copia existencias ni costo |
| Artículo, bodega, kardex, costo, existencias | `inventarios` | Ventas y Producción **ordenan** salidas y entradas; nunca escriben el kardex |
| Compra sin factura | `inventarios` (entrada manual, §7.3) | Caja puede pagarla |
| Receta, orden de producción, real contra teórico | `produccion` | Ventas pide la receta por orden |
| Cliente | `terceros` | Llave compuesta, alta rápida |
| Deuda, abonos, saldo a favor, recibos, antigüedad, estado de cuenta, castigo | `cuentas-por-cobrar` | **Única cartera**: Ventas no guarda saldos |
| Documento fiscal, débito, retenciones, libro, declaración | `libro-de-ventas` | Recibe **solo** lo formal |
| Certificar, firmar, anular en la SAT, credenciales, XML | `facturacion-fel` (futuro) | Ventas lo llama por puerto (§16) |
| Depósitos y cuentas | `bancos` | Ventas y cartera por órdenes |
| Partidas | `contabilidad` | Escucha los eventos (§17) |

**Diferencia con Caja chica:** la caja de ventas **recibe** dinero y se vacía al depositar; el fondo de caja chica es un monto
**fijo** para gastos menores y se repone. No se comparten tablas ni se reutiliza `caja_chica.arqueos` (su ecuación es la del
fondo fijo). Se reutiliza la **forma del arqueo** (conteo por denominación en `jsonb`, diferencia con motivo).

### 2.2 Dependencias propuestas

| Módulo | `dependeDe` (debe estar activo) | `usaTablasDe` (llaves y lectura; puede estar apagado) |
|---|---|---|
| `inventarios` | **`[]`** (hoy `['libro-de-compras']`) | `['libro-de-compras']` |
| **`cuentas-por-cobrar`** («Ventas y cobros», §24.1) | **`['terceros']`** | **`['inventarios', 'libro-de-ventas', 'libro-de-compras', 'bancos']`** |
| `produccion` | `['inventarios']` | — |
| `libro-de-ventas` | `['libro-de-compras']` (sin cambio) | — |

Orden del migrador resultante, sin ciclos: `terceros` → `libro-de-compras` → `inventarios`, `libro-de-ventas`; `bancos` →
`cuentas-por-cobrar`; `inventarios` → `produccion`.

Quien solo vende de contado apaga la **cartera** en la configuración de la empresa (§24.3). Sin ella, las formas no ofrecen crédito.

### 2.3 El campo `usaTablasDe` (paso VCJ-0a)

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| A. Activar Libro de compras «oculto» | El negocio sin NIT lo tiene activo sin verlo | No toca el core | Permisos y menú de un módulo fiscal en un negocio que no lo usa; lógica de «oculto» en todas partes; arrastra `terceros` y datos fiscales |
| **B. `usaTablasDe`** | Campo nuevo: cuenta para el orden del migrador y para la prueba de llaves; **no** para activar ni desactivar | Refleja lo que ya decidió PLAN §3.2 (toda instalación crea todas las tablas); cero cambios de datos | Toca el core en 4 lugares pequeños |
| C. Quitar las llaves hacia el libro | Sin llave, con la columna suelta | Sin campo nuevo | **Pierde integridad** en la base; prohibido por el espíritu de §3.2 |
| D. Mudar conceptos de gasto a `empresas` | Catálogo común | Limpio a largo plazo | Toca tablas en producción de 5 módulos |

**Recomendado: B.** Cambios:

| Dónde | Cambio |
|---|---|
| `DefinicionModulo` | `usaTablasDe?: readonly string[]`, con TSDoc: «Módulos a cuyas tablas apunta o que lee, y que pueden estar inactivos. Quien lo declara debe comportarse bien si no lo están» |
| `dependenciasDeMigracion` | Suma `usaTablasDe` |
| `verificarDependencias` | Revisa también que estén registrados |
| Prueba `llaves-entre-esquemas` | `dependenciasTransitivas` recorre `dependeDe` y `usaTablasDe` |
| `validarActivacion` / `validarDesactivacion` | **Sin cambio**: siguen leyendo solo `dependeDe` |

Regla para quien lo declara: **leer** una tabla de un módulo apagado es seguro (existe y RLS la limita); **enviarle una orden**
lanza `ModuloNoDisponible`. Por eso, antes de ofrecer una función que necesite otro módulo, el caso de uso pregunta si está
activo (puerto `ModulosActivosDeLaCuenta`, que ya existe) y responde un error claro.

## 3. Formas de venta

### 3.1 Qué es una forma

Una forma de venta es **cómo se documenta** una venta. Ejemplos de una misma empresa: «Factura electrónica», «Factura cambiaria
a crédito», «Mostrador (control)», «Pedido (control)».

| | **Formal** | **De control** |
|---|---|---|
| Qué la define | Tiene configuración FEL | No la tiene |
| Documento | DTE aceptado por la SAT | Comprobante interno |
| Libro de ventas | **Entra** | **No entra** |
| Inventario, caja, cartera, reportes, Contabilidad | Igual | Igual |
| Requiere | `libro-de-ventas` activo, NIT, establecimiento | Nada |

La clase **no se elige**: se deduce de la configuración FEL (columna generada, §9.3), exactamente como lo dijo el usuario.

### 3.2 Configuración FEL de la forma

| Dato | Para qué |
|---|---|
| `modo_fel` | `certificador` (emite por el adaptador, §16) o `transcrito` (el DTE se emite afuera y se escribe aquí; sirve mientras no exista el módulo FEL; pregunta VJ-P2). Nulo = forma de control |
| `conexion_fel_id` | La conexión con el certificador, del futuro `facturacion-fel`. **Sin atarse a ninguno**: la forma solo guarda el id; el certificador concreto vive detrás del puerto |
| `tipo_dte` | `FACT`, `FCAM`, `FPEQ`, `FCAP`… Se valida contra el régimen del mes **al vender** (§3.5) |
| `localidad_id` | El establecimiento: la localidad con `codigo_establecimiento_sat` |

### 3.3 A quién aplica

- **El alcance se guarda explícito en la forma (S-05):** `aplica_a_todas_las_cajas` y `aplica_a_todos_los_usuarios`. Con la marca
  apagada, solo las filas de `formas_por_caja` y `formas_por_usuario` dan acceso: **sin filas = nadie**. Nunca se deduce «todas» de
  una consulta vacía, porque la RLS puede ocultar filas y la regla fallaría abierta. Se deben cumplir las dos condiciones, y lo valida
  el servidor al vender. Prueba obligatoria: forma limitada a la caja A, cajero de la caja B, rechazo.
- Una forma por caja puede ser la **predeterminada** (`formas_por_caja.predeterminada`, una por caja): el cajero no elige si no
  quiere. **[decisión del arquitecto]** La predeterminada no se fija por rol ni por empresa: sería el «modo» que el usuario
  descartó. Una forma con `aplica_a_todas_las_cajas` que sea predeterminada también lleva su fila en `formas_por_caja`.

### 3.4 Qué se puede cambiar de una forma

- Nombre, plantilla, si admite crédito, cajas y usuarios: **sí**, sin afectar ventas pasadas (tienen su foto).
- **Pasar de control a formal o al revés, con ventas ya hechas: no** (`forma_con_ventas`). Se crea otra forma y se inactiva la
  anterior. **[decisión del arquitecto]** Así un correlativo nunca mezcla comprobantes y DTE, y un reporte por forma significa
  una sola cosa. Una forma sin ventas sí se puede cambiar.
- **La base lo garantiza (S-03):** `ventas (forma_id, empresa_id, clase)` es llave compuesta hacia el único
  `formas_de_venta (id, empresa_id, clase)`. Como `clase` es generada, cambiar `modo_fel` en una forma con ventas viola la llave, aun
  con una venta simultánea. El error `forma_con_ventas` es el mensaje amable de esa misma regla.
- No se elimina si tiene ventas; se inactiva, con auditoría.
- Toda creación o cambio de forma se audita con antes y después, incluidos título, prefijo, cajas y usuarios (S-07).

### 3.5 Validaciones al vender con una forma formal

1. `libro-de-ventas` activo y la empresa con NIT; si no, `forma_formal_sin_libro`.
2. Historial fiscal del mes: el `tipo_dte` corresponde al régimen; si no, `dte_no_corresponde_al_regimen`. **Aquí se bloquea**
   (en Libro de ventas solo se avisa, porque allá el DTE ya existe; aquí todavía no se ha emitido y el certificador lo
   rechazaría).
3. Régimen derogado: `regimen_derogado`, la misma regla de LV-2.
4. Con el IVA suspendido no se puede facturar (Res. SAT-DSI-1793-2026, art. 13, M): es dato de la SAT; el adaptador devolverá
   el rechazo.
5. **Consumidor final (CV-3):** desde `ventas-y-caja.fel.tope_consumidor_final` (Q2,500.00, Reglamento del IVA art. 30 num. 9, Ac.
   245-2022) la venta exige identificar al receptor: `cf_sobre_el_limite`. Vale en toda venta formal y en toda regularización.
6. **Pedido de bienes (CV-19):** el DTE se emite **al entregar**, no al registrar el pedido (§4.5).

### 3.6 La foto de cada venta

Cada venta copia al guardarse: forma (id y nombre), clase, `tipo_dte`, establecimiento, modo, NIT y nombre del negocio, régimen
de IVA e ISR del mes (si hay), plantilla del comprobante, condición de inscrita (§3.9). Va en columnas las que se filtran y en
`foto_fiscal jsonb` el resto. **La venta nunca relee la forma.** Cada línea copia **siempre** su clase fiscal y su concepto de ingreso,
también en control (CV-5): sin ellos no se podría armar el DTE al regularizar y el IVA pendiente se calcularía sobre lo exento.

### 3.7 Pasar una venta de control a formal (regularizar)

Caso de uso `RegularizarVentas` (permiso `regularizaciones.crear`):

1. Se eligen comprobantes de control vigentes, **entregados** y sin regularizar. La suma debe ser **exactamente** el total del DTE
   (`regularizacion_no_cuadra`). No se regulariza una parte de un comprobante. Qué se puede agrupar en un DTE (CV-3):

   | Caso | Un DTE cubre |
   |---|---|
   | Cliente identificado | Uno o varios comprobantes **de ese cliente, de una misma caja** (`regularizacion_de_cajas_distintas`; con ventas en dos cajas, un DTE por caja) |
   | Cliente de mostrador | **Uno solo**, salvo el caso siguiente |
   | Factura diaria de **pequeño contribuyente** (Ley del IVA art. 49; Reglamento art. 55) | Varias ventas del **mismo día**, cada una **menor de Q50**, con régimen de pequeño contribuyente ese mes (`consolidacion_no_permitida` si no). Si el cliente pidió factura, la suya va individual |

2. Se valida el tope de consumidor final (§3.5, paso 5). **Ventas de antes de inscribirse** (`inscrita_al_vender = false`): según
   VJ-P11, no entran por este flujo (`regularizacion_anterior_a_inscripcion`) y se remiten al contador.
3. La forma formal de destino da el tipo de DTE. Se emite (certificador) o se transcribe, con las reglas de `dte_de_ventas` (§9.11).
4. En la misma transacción (con el DTE ya aceptado):
   - `libro-de-ventas.registrar_documento` (§13.1) crea el documento, con `sustituyeCargos` si había deuda y con
     **`origenDeRegularizacion: true`**: Contabilidad asienta **solo** IVA pendiente contra IVA débito (§17, CV-1).
   - La cartera crea el cargo del DTE, **traslada** las aplicaciones vigentes de los cargos de control y los marca
     `sustituido` (§6.4). El saldo del cliente no cambia ni un centavo.
   - Se guarda `regularizaciones` y `regularizacion_ventas`. **El comprobante no se reescribe.**
5. **Fechas:** se conservan la **fecha real de entrega** y la **fecha del DTE**; nunca se retrofecha. Si caen en meses distintos,
   aviso: «La entrega fue en {mes}: revise con su contador si debe rectificar ese mes». El texto **no** dice que la emisión tardía
   corrija la infracción (dictamen §2.4).
6. Inventario no se toca: la mercadería ya salió.

**Un DTE de la bandeja que ya estaba en una venta de control (CV-2).** `fel_externa` guarda la autorización como **uuid**. Si al
importar la bandeja de DTE emitidos aparece esa autorización en una venta de control, el Libro **no crea otro documento**: la fila se
marca «Corresponde a una venta de control» y se resuelve con `RegularizarVentas`. Así no nacen un segundo cargo ni un segundo ingreso.

### 3.8 Salvaguardas (dictamen §2.2)

| Salvaguarda | Cómo queda |
|---|---|
| Nada se borra | Las ventas no se eliminan; correlativo por forma en la transacción; anular con motivo; auditoría **permanente** |
| Motivo (VJ-P1) | En empresa inscrita, cada venta de control lleva `motivo_de_control`: `pedido_sin_entrega` (**solo** con `entrega = 'pendiente'`, CV-4), `fel_externa` (exige la autorización), `consolidar_al_cierre` (solo pequeño contribuyente y venta menor de Q50, CV-3 y S-27), `contingencia`, `pendiente_de_fel`, `otro` (con texto). Un toque. **No se preselecciona ninguno** (S-27): el motivo es una declaración |
| Reporte | «Ventas de control» siempre disponible: sin configuración que lo apague, con motivo, antigüedad y estado |
| Conciliación | §15.2: ventas totales = Libro de ventas + control, con las diferencias a la vista |
| Permisos | `formas.configurar-control` (CV-20: CLAUDE.md prohíbe `gestionar`), `ventas.vender-control`, `reportes.ver-control`. El último se puede dar **solo** al contador externo |
| Aviso | Al crear la forma, siempre. Al vender, una línea discreta en empresa inscrita: «Si entrega el bien, esta venta requiere factura». No es ventana ni pide confirmar |
| Un solo juego de registros | **No existe** ninguna columna, permiso o configuración para excluir una venta de inventario, reportes o Contabilidad, ni para ocultarla por rol. El permiso de ver reportes da todas las ventas de la caja que el usuario ve |
| Reporte parcial o filtrado (S-12, CV-20) | Quien no tiene `cajas.ver-todas` ve **«PARCIAL: n cajas de m»** en pantalla, PDF y Excel. Todo reporte filtrado imprime el filtro y **el total excluido**: una exportación «solo formales» no puede pasar por el total de ventas |
| Pequeño contribuyente (CV-20) | Acumulado anual (formal + control) contra el techo de Q500,285, a la vista en Ventas de control y Conciliación |

**Lo que el sistema no hace:** no decide si una venta de control es legítima ni la bloquea por eso. Registra, avisa y deja la
evidencia, igual que `ReglaDeIva` en Inventarios.

**Casos que el dictamen dice que no son venta de control:**

| Caso | Dónde va en Arrancar |
|---|---|
| Consumo interno del negocio | Salida por consumo de Inventarios (no es venta) |
| Cortesía, donación, muestra, retiro del dueño | Salida especial de Inventarios, con su aviso de IVA (§6.6 de Inventarios) |
| Negocio de **otro dueño** (otro NIT o persona) | Debe ser otra empresa en la cuenta; si le pasan mercadería, es una venta. El aviso de la forma lo dice |

### 3.9 Empresa inscrita (sin crear un «modo»)

El dictamen pide un estado fiscal «sin inscripción». **[corrige el dictamen]** No se agrega estado ni columna: se **deduce** de datos
que ya existen. Con la corrección CV-11 y S-04, quitar el NIT **ya no apaga** las salvaguardas:

```
inscrita = (core.empresas.nit es válido y distinto de 'CF')
           o (la empresa tiene alguna fila en libro_de_compras.datos_fiscales_de_empresa)
```

`CF` no cuenta porque el objeto `Nit` lo acepta como válido. El historial se lee aunque Libro de compras esté apagado (`usaTablasDe`).

| Situación | Salvaguardas de §3.8 | Avisos de IVA en Inventarios |
|---|---|---|
| Sin NIT, o `CF`, y sin historial fiscal | Sin motivo; sin aviso al vender. Una nota fija con el texto del dictamen §1 en la ayuda de Formas | **Ninguno** |
| Con NIT y datos fiscales | Todas | Según el régimen del mes |
| Con NIT, sin datos fiscales | Todas | Aviso genérico: «Registre su régimen para saber si esto genera IVA». **Ya no se asume régimen general** en silencio (§7.5) |
| **Sin NIT, con historial fiscal** (lo quitaron) | **Todas** | Según el régimen guardado |

- Agregar un NIT después no cambia las ventas anteriores: cada una guardó `inscrita_al_vender`. Se confirma en VJ-P3.
- **Cambiar el NIT (A-10):** `ActualizarEmpresa` audita todo cambio con valor anterior y nuevo, aparte de `auditarCambioDeEstado`
  (que sale sin registrar si `activa` no cambió). Quitarlo o reemplazarlo exige `empresas.nit.corregir` y motivo (VJ-P14). La regla vive
  en `empresas`, sin preguntar a Ventas, y funciona aunque Ventas esté apagado.
- La conciliación muestra los períodos en que la empresa estuvo sin NIT.

## 4. Venta de mostrador

### 4.1 Flujo en el celular

Pantalla única, pensada para una mano. Arriba, caja y forma (se cambia con un toque; la clase se ve con una etiqueta **Formal** o
**Control**). En medio, buscador, categorías, lector de código de barras y «Menú de hoy». Abajo, el carrito con el total y
**Cobrar**.

1. Tocar productos (cantidad con + y −).
2. **Cobrar**: Efectivo (con «recibe» y «vuelto»), otro medio, **Mixto** o **Al crédito** (exige cliente; alta rápida con solo el
   nombre).
3. Listo: pantalla con **Imprimir** y **Compartir** (WhatsApp o PDF) y **Nueva venta**.

Una venta común no debe pasar de **tres toques** después de elegir productos.

### 4.2 Qué se vende (`productos`)

| Tipo | Ejemplo | Qué descarga |
|---|---|---|
| `articulo` | Gaseosa | El artículo de Inventarios |
| `platillo` | Desayuno típico | Según `descarga`: el terminado (lote ya producido) o su **receta al vender** |
| `servicio` | Corte de cabello, flete | Nada |
| `combo` | Desayuno + café | Sus componentes, cada uno según su tipo |

Un **platillo siempre apunta a un artículo** (tipo `producto_terminado`), aunque no se guarde en existencia: es lo que une la venta
con la receta sin que Ventas dependa de Producción.

### 4.3 Precios, combos, menú y descuentos

- **Precio**: uno por producto, **con IVA incluido** si aplica; se copia a la línea. Una sola lista en v1 **[decisión del
  arquitecto]**: precios distintos por forma serían un incentivo a mover ventas hacia control. **El servidor calcula todos los
  precios (S-09):** el cliente manda producto, cantidad y el descuento pedido, nunca un precio.
- **Combo (CV-15):** tiene su propio precio. **Solo la línea padre suma** a la venta; los componentes reparten ese total en
  proporción a su precio individual, en centavos, y **el residuo va al componente de mayor valor**. Check: la suma de los componentes =
  total del padre (dominio y prueba). Si el total no alcanza para un centavo por componente, se rechaza (`combo_sin_reparto`).
- **Menú del día**: por fecha, lista de productos con precio opcional del día (`> 0`, auditado, S-09) y **cupo** opcional (quedan 12).
  Agotar el cupo avisa; no bloquea, salvo que la existencia lo haga.
- **Descuentos**: por línea o por total, en monto o porcentaje. Hasta `ventas-y-caja.descuentos.tope_sin_permiso` los da cualquier
  vendedor; más arriba exige `ventas.descontar` **y no pasa de** `ventas-y-caja.descuentos.tope_maximo`. Sobre el tope sin permiso, si
  quien vende no tiene el permiso, autoriza un encargado (§4.8). Quedan en la línea con quién los dio. Un descuento por total se reparte
  entre las líneas.
- **Precio cero (CV-10, S-09):** se rechaza **por línea** (`linea_sin_precio`), con check `total > 0` en cada una. Una cortesía no es una
  venta con descuento del 100 %: es una salida especial (dictamen §2.1). Una venta **bajo el costo** se permite, con aviso y en el
  reporte de Descuentos y anulaciones.

### 4.4 Contado, crédito y mixto

| Condición | Qué pasa |
|---|---|
| Contado | `pagos_de_venta` cubre el total. No toca la cartera aunque tenga cliente, salvo que un pago sea con cheque y la cartera esté encendida (CXC-5v) |
| Crédito | Exige cliente, forma que admite crédito y `cuentas-por-cobrar` activo. Crea el cargo |
| Mixto | Pago parcial más crédito. El cargo es **por el total** y el pago entra como su primer abono, con recibo: el estado de cuenta muestra la venta completa |

### 4.5 Pedidos y apartados (entrega pendiente)

Es el caso legítimo principal del dictamen, y obliga a una distinción que el resto del diseño respeta:

- `entrega = 'pendiente'`: **no** descarga inventario, **no** es ingreso, **no** crea cargo. Lo pagado es **anticipo**: un cobro sin
  aplicar en la cartera (saldo a favor), y por eso exige cliente y `cuentas-por-cobrar` activo si hay pago. Su recibo dice
  **«Anticipo»** (CV-17).
- **Crear un pedido en empresa inscrita** exige `ventas.crear-pedido` (S-13), y sale en la conciliación y en una alerta por antigüedad.
- **Fecha de la venta:** nunca anterior a la fecha de inicio, salvo un pedido sin anticipo (VCJ-8, punto 27).
- `EntregarVenta` pone `entregada_en`: descarga, crea el cargo y aplica el anticipo. Solo entonces hay venta para Contabilidad.
- **Al entregar con forma de control en empresa inscrita (CV-4):** `pedido_sin_entrega` ya no es válido, y un check lo impide. El caso
  de uso exige un motivo nuevo (normalmente `pendiente_de_fel`) y audita el cambio: la obligación de facturar nace al entregar (Ley del
  IVA art. 34).
- En una forma **formal**, el DTE de bienes se emite **al entregar**. **Anticipo de servicios en empresa inscrita: aviso y datos de §24.8-F** (Criterio SAT 1-2023; corrige lo que aquí decía).
- **Con `libro-de-ventas.anticipos.tratamiento = factura_obligatoria` (CV-17):** rechaza el cobro sin cargos de **bienes** (`anticipo_sin_factura`). En **servicios** queda como aviso hasta cotejar el criterio (§24.8-F, VU-P6).
  `factura_obligatoria` es una política de la empresa, no una obligación que el sistema afirme. En esa empresa, un pedido solo admite pago si ya tiene documento.

### 4.6 Comprobante interno e impresión

Con los datos, la leyenda y las prohibiciones del dictamen §3, **fijas en el código** y no editables por plantilla:

- Leyenda: «Documento de control interno. No es factura ni documento tributario. No genera crédito fiscal.»
- **No lleva**: las palabras factura, serie, DTE, autorización o certificación; IVA desglosado; NIT del emisor.
- **Título de lista cerrada (S-22, CV-18):** «Comprobante de venta», «Nota de venta», «Ticket», «Comprobante de pedido». No hay texto libre.
- **`prefijo` y nombre de la forma se validan** si se imprimen, normalizando acentos, mayúsculas y sustituciones (`F4CTURA`):
  `titulo_no_permitido`. Una forma de control **no** se puede llamar «Factura». El recibo de pago lleva las mismas prohibiciones.
- **Sin saldos por omisión (S-26):** el comprobante que se comparte por WhatsApp no muestra lo que debe el cliente.
- Anulado: marca visible. Reimpresión: dice «Reimpresión» y, si la venta se regularizó, **muestra el comprobante original** (CV-17).

Plantillas: `ticket_58`, `ticket_80`, `media_carta`. PDF con `core/impresion/pdf` (VC-0d). «Compartir» genera el PDF con la Web Share
API; sin ella, descarga.

### 4.7 Doble toque y conexión inestable

En un mostrador con mala señal, el reintento es lo normal. Cada venta lleva `clave_de_idempotencia` (uuid generado por el cliente al
abrir la venta). Con S-20:

1. **Primero se autoriza** (sesión, permiso, caja), y solo después se busca la clave.
2. La clave es única por `(empresa_id, caja_id, vendida_por, clave)`, y se guarda `hash_del_contenido` (sha-256 de lo pedido, en forma
   canónica). Igual contenido: responde la venta ya creada. **Distinto: 409** `clave_de_idempotencia_reutilizada`.
3. La carrera `23505` responde igual que un reintento normal, sin revelar ventas de otra caja o usuario.

Vale también para pagos en caja. **Las fechas las pone el servidor (S-24):** `vendida_en` y `fecha` nunca vienen del cliente. Registrar con
otra fecha exige `ventas.retrofechar`, motivo y auditoría.

### 4.8 Autorización de una segunda persona (S-11)

La sesión dura 30 días y se renueva con el uso, en un celular que suele ser compartido: «pedir permiso» no puede ser que el encargado
tenga su sesión abierta.

- **Autorización puntual:** el encargado escribe su usuario y contraseña en el momento. El servidor verifica con el cifrador de
  `core/identidad` (A-13), comprueba que tenga el permiso y la caja, y guarda una fila en `autorizaciones_de_caja` (§9.0): **un solo uso**,
  ligada a acción, operación y monto, y vence en 2 minutos. Límite de intentos por usuario y caja; **no abre sesión**.
- **Exige segunda persona:** anular (VJ-P12), retirar (VJ-P13), gasto sobre el tope, descuento sobre el tope, exceder límite de crédito
  (VJ-P7), devolver por otro medio.
- **Negocio de una sola persona:** si no existe otro usuario activo con el permiso y acceso a la caja, se permite y queda
  **`autoaprobada`**, visible en el reporte de Descuentos y anulaciones.
- **Aceptar una devolución (`aceptar_devolucion`, VCJ-8):** sigue la regla de `aceptar_turno`: la da el responsable del turno de donde sale
  el dinero, con solo su credencial y sin autoaprobación.
- **En Mostrador:** bloqueo por inactividad (`ventas-y-caja.mostrador.minutos_de_bloqueo`) y **cambio rápido de usuario**, para que
  `vendida_por` y `descuento_dado_por` sigan probando quién fue.

## 5. Caja

### 5.1 Cajas y turnos

- **Caja**: punto de cobro de una localidad, con **una bodega** de la que descarga. Recurso **con alcance** propio
  (`accesos_a_cajas`), como los fondos: el cajero solo ve la suya.
- **Turno**: una apertura y un cierre. **Un solo turno abierto por caja** (único parcial). Toda venta y todo movimiento de efectivo
  caen en un turno abierto.
- Tiene un **responsable**, quien responde por el arqueo; quienes tengan acceso a la caja pueden vender en él (VJ-P8).
- **El responsable es quien abre** (S-19). Abrir a nombre de otro exige que esa persona **acepte** con su credencial (§4.8) y tenga acceso
  a la caja: nadie carga un faltante sobre un compañero.

```
abrir (fondo inicial)              cerrar (arqueo)
───────────────────► abierto ─────────────────────► cerrado ──(reabrir con permiso y motivo)──► abierto
```

### 5.2 La ecuación del turno

```
efectivo_esperado = fondo_inicial
                  + Σ pagos en efectivo de ventas
                  + Σ abonos en efectivo a la cartera
                  + Σ ingresos de caja
                  − Σ gastos y retiros de caja
                  − Σ depósitos al banco y traslados que salen (desde que salen)
                  + Σ traslados recibidos (desde que se aceptan)
                  − Σ devoluciones en efectivo
diferencia = efectivo_contado − efectivo_esperado        (negativa = faltante)
```

Los medios que no son efectivo (tarjeta, transferencia) se suman **por medio** y se comparan con lo que el cajero declara, sin
entrar a la ecuación.

**Cheques (§24.10-A4, 2026-11-29).** El cheque recibido en el turno va en la caja (`contado_caja`), pero **no** entra en `efectivo_esperado`:

```
cheques_esperados  = Σ cheques recibidos (ventas y abonos a la cartera)
                   − Σ cheques depositados o trasladados (desde que salen)
                   + Σ cheques recibidos por traslado (desde que se aceptan)
                   − Σ cheques rechazados o devueltos al cliente
diferencia_de_cheques = cheques_contados − cheques_esperados
```

El arqueo los cuenta **uno por uno** (número, banco y monto) y el depósito se separa por medio: un movimiento `deposito` para el efectivo y otro
para los cheques, cada uno con su `medio_id`. Un cheque esperado que no aparece en el conteo sale con su número en la diferencia.

### 5.3 Arqueo y cierre

- **Arqueo**: conteo por denominación (billetes y monedas, como Caja chica). Se puede hacer a media jornada (`parcial`) sin cerrar.
- **Cierre** (`turnos.cerrar`): exige un arqueo `de_cierre`. Con diferencia, motivo obligatorio. Deja una **foto** de los totales.
  Después del cierre, el turno no recibe nada.
- **Ciego** (`ventas-y-caja.cierre.arqueo_ciego`, VJ-P16): con `segun_usuarios`, se enciende si más de una persona tiene acceso a la
  caja. **Se oculta en la API, no solo en pantalla (S-18):** sin `arqueos.ver-esperado`, las respuestas no traen esperado, diferencia ni
  totales de efectivo del turno, y el arqueo parcial tampoco. Un arqueo anulado **se conserva** y lo anula **otra persona** (§4.8): no se
  puede probar conteos hasta cuadrar.
- **Reabrir**: solo el último turno de la caja, con permiso, motivo y auditoría.

### 5.4 Faltantes y sobrantes

Se registran en el arqueo y viajan en el evento. **No se descuentan solos a nadie**: un descuento de salario tiene sus límites
legales (dictamen §4). `ventas-y-caja.cierre.tolerancia` define hasta cuánto no pide motivo (por omisión, Q0.00).

### 5.5 Movimientos de caja

| Tipo | Qué es | Permiso (S-02) | Control |
|---|---|---|---|
| `ingreso` | Dinero que entra y no es venta (cambio, aporte) | `movimientos.ingresar` | Concepto |
| `gasto` | Se paga algo con la caja | `movimientos.gastar` | Concepto. **Comprobante obligatorio** y segunda persona sobre `ventas-y-caja.movimientos.tope_de_gasto` |
| `compra_de_inventario` | Se compra mercadería con la caja | `movimientos.comprar` | Orden a Inventarios (§7.3); mismo tope y comprobante que el gasto |
| `retiro` | El dueño saca dinero | `movimientos.retirar` | Segunda persona desde Q0 (VJ-P13). Queda como retiro, no como gasto |
| `deposito` | Se lleva al banco | `movimientos.depositar` | Queda **en tránsito** hasta confirmarse |
| `traslado` | Pasa a otra caja | `movimientos.trasladar` | Queda **en tránsito** hasta que quien recibe acepte (§5.6) |

**Depósito (S-02):** con Bancos, se confirma al ligarse con `bancos.registrar_nota_de_origen`. Sin Bancos, lo confirma **otra persona**
(`movimientos.confirmar`) con la boleta adjunta. El reporte «Efectivo en tránsito» muestra lo no confirmado, con antigüedad: un depósito
inventado queda ahí a la vista.

**Gasto de caja con factura en empresa inscrita:** el libro exige un `destino` (§1.11). V1 **no** agrega uno nuevo: se registra el
gasto en caja y un aviso sugiere registrar la factura en Libro de compras. El destino `ventas-y-caja` queda como paso VCJ-16,
porque toca un `check` de compras y a Contabilidad.

### 5.6 Varias cajas

Cada una con su turno, bodega y accesos. **Mover efectivo entre cajas (S-02)** tiene dos pasos: un `traslado` sale de la caja A y queda
en tránsito; cuando el responsable de la caja B **acepta**, nace un `ingreso` en su turno abierto, ligado con
`movimiento_relacionado_id`. Si lo rechaza, un contramovimiento lo devuelve al turno abierto de A. Hasta aceptar, el dinero no está en
ninguna de las dos cajas y se ve en «Efectivo en tránsito».

## 6. Clientes y crédito (una sola cartera)

### 6.1 La decisión

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **A. Extender `cuentas-por-cobrar`** | Cargo de origen `venta_de_control`, cobro `caja`, sin exigir Libro ni Bancos | **Una sola cartera** por cliente; reutiliza saldos derivados, antigüedad, estado de cuenta, saldo a favor y castigos; aún no está programado, así que cuesta poco | Hay que ajustar su diseño antes de CXC-1 |
| B. Cartera propia en Ventas | Tablas `ventas_y_caja.creditos` | Sin tocar CxC | **Dos carteras**: un cliente con factura y comprobante tendría dos saldos. Lo que el usuario pidió evitar |
| C. Toda venta de control entra a Libro de ventas con una marca | Una sola tabla de documentos | Sin cargo nuevo | **Mete documentos no fiscales en el libro legal**. Descartada |

**Recomendado: A.** Detalle en §18 (A-2).

### 6.2 Qué agrega a la cartera

- `documentos.origen` suma `venta_de_control`: `documento_id` (del libro) queda nulo y se guarda `referencia_de_origen_id` (la venta,
  sin llave, porque Ventas apunta a la cartera y no al revés). `tipo = 'comprobante_interno'`. El vencimiento sale de los días de
  crédito del cliente, como cualquier cargo.
- `cobros.forma` suma `caja`: dinero recibido en un turno, **sin** movimiento de Bancos. Atiende lo que VC-P10 dejó para después:
  «efectivo que se deposita después». El dinero llega a Bancos con el depósito del turno, no por cada cobro.
- El **saldo del cliente** suma todo: fiscal y de control. Filtro «formal / control» en las pantallas y reportes.

### 6.3 Recibos

| Lo que se abona | Documento | Numeración |
|---|---|---|
| Solo comprobantes de control | **Recibo de pago**, con la leyenda del dictamen §3 | Correlativo `cuentas-por-cobrar.recibos-de-pago` |
| Solo documentos fiscales | **Recibo de cobro** (VC-P12, sin cambio) | Correlativo `cuentas-por-cobrar.cobros` |
| **Las dos clases en un mismo pago** | **Dos recibos**, uno de cada clase, unidos por `grupo_de_pago_id`, en una transacción | Cada uno el suyo |

**[decisión del arquitecto]** Se separan porque cada uno lleva una leyenda distinta y un recibo de control no debe listar DTE. El
cajero ve **un solo pago**, con un botón que imprime los dos.

Contenido del recibo de pago: número, fecha, recibí de, monto en cifras y letras, medio, comprobantes abonados, saldo anterior y
nuevo, quién recibe y firma. Un abono **sin cargos** dice «Anticipo» (CV-17). **Cada recibo interrumpe la prescripción** (dictamen §4),
así que se conserva y no se borra. Lleva las prohibiciones del comprobante (CV-18).

**Anular un recibo (S-08):**

| Situación | Qué pasa |
|---|---|
| Quién | La misma regla de §4.8: otra persona autoriza; en negocio de una sola persona, `autoaprobada` |
| Turno abierto | Revierte el movimiento y las aplicaciones |
| Turno cerrado | Exige `pagos.anular-turno-cerrado`; el dinero sale con un contramovimiento en el **turno abierto de hoy**. El turno cerrado no se toca |
| Recibo de un `grupo_de_pago_id` | Se anula **el grupo completo**: fue un solo pago |
| Control | Reporte de **recibos anulados** y de **abonos aplicados fuera de antigüedad** (para detectar jineteo) |

### 6.4 Trasladar la deuda al pasar a FEL

Al regularizar con deuda (§3.7), en una sola transacción:

1. Se bloquean los cargos de control (`for update`, en orden de id).
2. Se crea el cargo del DTE, con el **vencimiento más antiguo** de los sustituidos (regularizar no le da más plazo al cliente) y
   conservando la **fecha del cargo original** de cada uno, para la prescripción (CV-13).
3. Cada aplicación vigente de cobro o abono pasa a `vigente = false` en el cargo viejo y nace igual en el cargo nuevo, con su **fecha
   original**.
4. Los cargos viejos pasan a `estado = 'sustituido'`, con `sustituido_por_id` y `sustituido_el`.
5. Una prueba exige: saldo del cliente antes = saldo después, a cualquier fecha de corte.

**Reportes a una fecha de corte:** un cargo sustituido cuenta hasta `sustituido_el` (exclusive) y el nuevo desde esa fecha. Una
aplicación trasladada se lee en el cargo que estaba vivo en el corte.

### 6.5 Límite, antigüedad y estado de cuenta

- **Límite de crédito**: `condiciones_de_cliente.limite_de_credito`, que ya existe y hoy «solo avisa». Comportamiento en caja según
  VJ-P7.
- **Antigüedad y estado de cuenta**: los de CXC-7, con la columna «Clase». Un cliente sin NIT sale por su nombre.
- **Prescripción** (dictamen §4, CV-13): se cuenta **por cargo**, desde su vencimiento o la fecha del último recibo con dinero del cliente, lo que sea posterior (no reinician el plazo la cuenta de apertura, las notas, los ajustes, los cruces ni la regularización). Aviso a los **2 años**
  (configurable): «Esta deuda podría estar prescrita si el cliente lo alega». **Regularizar no es reconocimiento del deudor y no reinicia
  el plazo.** **Nunca cancela el saldo.** El castigo ya aprobado tiene la causa `prescripcion`.
- **Reconocimiento de deuda**: documento imprimible opcional con el saldo, para firma (y legalización, dictamen §4). Paso VCJ-15.

### 6.6 Intereses y trabajadores

- **Interés** (VJ-P5): por omisión no hay. Si se aprueba, simple, pactado por cliente, **nunca compuesto**, y nunca a trabajadores.
- **Trabajadores** (VJ-P6): `condiciones_de_cliente.es_trabajador` y la autorización escrita (archivo). V1 solo la registra y registra
  los pagos. **Arrancar no descuenta del salario**: Planilla no existe. Cuando exista, aplicará `descuento ≤ menor(35 % del salario,
  salario − salario mínimo)`; quien gana el mínimo, Q0.

## 7. Inventarios (adenda)

### 7.1 Clases y órdenes nuevas

| Clase | Movimiento | Costo | La pide |
|---|---|---|---|
| `salida_por_venta` | Salida | Del método (`costo_del_metodo = true`) | Ventas |
| `devolucion_de_venta` | **Entrada**, con `movimiento_de_origen_id` a la salida | **Sigue el costo vigente de su salida** (CV-7) | Ventas |
| `salida_a_produccion` | Salida | Del método | Producción |
| `entrada_de_produccion` | Entrada | Lo que calcula Producción (§8.4), fijo | Producción |

**Ninguna salida nueva usa `movimiento_de_origen_id`** (§1.6): se ligan a su origen con dos columnas nuevas en `documentos`:
`modulo_de_origen` y `documento_de_origen_id` (sin llave, como `bancos.movimientos`), con el único parcial
`(empresa_id, clase, modulo_de_origen, documento_de_origen_id) where estado = 'vigente'`, que hace **idempotente** la orden. Check:
las cuatro clases nuevas exigen las dos columnas, y las demás las dejan nulas.

**Cambio en el motor (CV-7):** `costoRecalculado` hoy conserva el costo de toda entrada. Para `devolucion_de_venta`, el recorrido toma el
costo unitario **ya recalculado** de su salida de origen, que siempre va antes en el kardex. Prueba obligatoria: venta, compra con fecha
anterior, devolución; el saldo y el costo de ventas deben quedar como si la venta nunca hubiera salido.

Órdenes en `core/contratos/inventarios.contratos.ts`, las reservadas en §9 de Inventarios más dos:
`registrar_salida_por_venta`, `registrar_devolucion_de_venta`, `registrar_salida_a_produccion`, `registrar_entrada_de_produccion`,
`anular_documento_de_origen` y la pregunta `existencias_para_vender`. Responden el costo; el cajero no lo ve (§14.1).

### 7.2 Soltar la dependencia de Libro de compras (paso VCJ-0b)

| Tema | Con Libro de compras apagado |
|---|---|
| Llaves y columnas | Sin cambio; quedan nulas |
| Bandeja «Por recibir», devoluciones, rebajas | No se ofrecen. La bandeja responde `requiere_libro_de_compras`; lo demás, 403, porque sus permisos declaran `requiereModulo` (MOD-VIS-4) |
| Conceptos de gasto en el artículo | No se muestra |
| Salida por consumo | Destino nuevo **`consumo_interno`**, sin concepto (`documentos_concepto_segun_destino` ya lo admite: solo exige concepto en `gasto` y `mantenimiento_de_activo_fijo`; basta sumar el valor a `documentos_destino_valido`). **Solo se ofrece con el libro apagado**: con el libro activo sigue valiendo INV-A10 |
| Cierre mensual | No revisa la bandeja |
| Avisos de anular o eliminar del libro | No llegan; tampoco hay documentos que anular |

- **Si se apaga el libro con recepciones ya hechas**: las recepciones quedan, las llaves las protegen y el kardex no cambia.
- **Si se enciende después**: las salidas `consumo_interno` anteriores quedan como están y Contabilidad las lleva a un rol propio.
- **`activos-fijos` sigue** con su dependencia (no es objeto de este diseño).
- Pruebas: una cuenta con Inventarios activo y Libro apagado recorre catálogo → entrada → salida → traslado → conteo → cierre.

### 7.3 Compras sin factura

Se resuelven con la **entrada manual** que ya existe:

- `CAUSAS_DE_ENTRADA` suma `compra_sin_factura`.
- `documentos.proveedor_libre` (text 1–150, nulo; solo con esa causa) y `documentos.foto_archivo_id` (FK `core.archivos`,
  `recurso_dueno = 'inventarios.compras-sin-factura'`, imagen o PDF). Texto libre porque quien vende en el mercado no es un proveedor
  registrado, e Inventarios ya no exige Terceros.
- El `soporte` (obligatorio por check) se propone: «Compra sin factura».
- **Desde caja**, la controla §5.5 (permiso, tope y comprobante, S-02). Una compra **con fecha anterior** exige
  `inventarios.documentos.retrofechar`, motivo y auditoría (S-24): puede tapar merma y recalcula costos.
- Aviso **solo en empresa inscrita**: «Sin factura este costo puede no ser deducible (ISR art. 21) y no da crédito fiscal. Si el
  vendedor no está inscrito, puede emitirle una factura especial desde Libro de compras».

### 7.4 Sin existencia al vender

INV-P4 (nunca negativas) **no se toca**. Pero en un mostrador, muchas veces lo vendido no se ha ingresado todavía. Opciones en VJ-P4.
La recomendada es **descarga pendiente**: la venta se guarda con `estado_de_descarga = 'pendiente'` en esa línea, el kardex no se
mueve, y queda en la bandeja **«Por descargar»**, con antigüedad (S-24). El cierre del mes de Inventarios **bloquea** con descargas
pendientes de ese mes o de meses anteriores, según la fecha de la venta o de la entrega, la que sea posterior: no se puede cerrar con
ventas sin costo. La primera salida (registrar lo que faltaba) vale también para una cosecha o una producción sin registrar, con su fecha
real.

**La descarga puede ser imposible (CV-6):** el motor recorre todo el kardex y falla con `existencia_negativa` si en algún punto no alcanza.
Una compra con fecha **posterior** a la venta no la cubre. La bandeja ofrece tres salidas, y solo tres:

| Salida | Cuándo |
|---|---|
| Registrar la **compra real**, con su fecha real anterior o igual a la venta | La mercadería ya estaba y faltó ingresarla |
| **Entrada por ajuste o conteo**, con causa y soporte | La existencia real era mayor a la registrada |
| **Anular la venta** (§11.2) | La venta fue un error |

**Nunca se cambia la fecha de una compra para que cuadre.** La pantalla lo dice y el error explica cuál fecha falta cubrir.

### 7.5 `ReglaDeIva` (cambio a §6.8 de Inventarios, antes de INV-9)

Se quita «si la empresa no tiene datos fiscales, se asume régimen general». Con CV-11, la regla usa el **régimen guardado aunque Libro de
compras esté apagado** y aunque se haya quitado el NIT:

| Situación | `requiere_factura` | Aviso |
|---|---|---|
| No inscrita (§3.9) | `false` | Ninguno |
| Con régimen guardado que genera débito | Según la tabla actual | El actual |
| Con régimen guardado sin débito | `false` | Ninguno |
| Inscrita, sin régimen guardado | `false` | «Registre su régimen para saber si esto genera IVA» |

El dato se lee de `libro_de_compras.datos_fiscales_de_empresa` con `usaTablasDe` (la tabla existe aunque el módulo esté apagado).

## 8. Recetas y producción (módulo `produccion`)

### 8.1 Por qué un módulo aparte

| Opción | A favor | En contra |
|---|---|---|
| Dentro de Inventarios | Menos módulos | Crece un módulo ya grande; todos ven pantallas que no usan |
| **Módulo `produccion`** | Activable; general (panadería, carpintería, abono, desayunos); Inventarios no cambia | Una dependencia más |
| Dentro de Ventas | Cerca del platillo | Quien produce sin vender en mostrador tendría que activar Ventas |

**Recomendado: módulo aparte.** Inventarios ya lo previó («Producción y costeo de transformación: módulo de Producción»). Nada de
cocina en los nombres: receta = **fórmula** de cualquier producto.

### 8.2 Recetas con versiones

- Una **receta** produce **un artículo**. Una **versión** tiene rendimiento, merma, ingredientes y sustitutos.
- Una versión **usada no se edita**: se crea otra (`Duplicar y editar`). Solo una vigente por receta a una fecha.
- **Rendimiento**: cuánto sale de una tanda (10 desayunos). **Merma normal**: porcentaje por ingrediente, dentro del rendimiento
  (NIIF 13.13). **La `cantidad` del ingrediente es neta**, lo que queda útil. Lo que hay que sacar de bodega es
  `cantidad_bruta = cantidad ÷ (1 − merma)` (CV-9): 100 g útiles con 20 % de merma son **125 g**, no 120.
- **Sustitutos**: cada ingrediente puede tener otros artículos con un **factor** (1 lb de A = 0.9 lb de B) y prioridad. Se usan **solo**
  si se elige o, al vender, si el principal no alcanza.
- **Subrecetas**: un ingrediente puede ser un artículo que tiene su propia receta (salsa). Se consume **como existencia**, no se
  explota en cascada, y se rechaza un ciclo directo o indirecto (`receta_circular`).

**Costo teórico de una porción:**

```
costo_porcion = ( Σ (cantidad_neta ÷ (1 − merma)) × costo_vigente + mano_de_obra + indirectos ) ÷ rendimiento
```

Con un margen sugerido contra el precio de venta, si Ventas está activo. Mano de obra e indirectos son **opcionales** y por omisión 0
en un negocio de control; en una empresa formal, el aviso de la NIIF 13.8-13.11 recuerda incluirlos.

### 8.3 Dos formas de producir (VJ-P9)

| | **Por lote** | **Al vender** |
|---|---|---|
| Ejemplo | 50 desayunos a las 5 a. m. | Plato a pedido |
| Inventario | Consume insumos y crea terminado **antes** de vender | Descarga los ingredientes **con la venta** |
| Producto de venta | `descarga = 'existencia'` | `descarga = 'receta'` |
| Control | Real contra teórico por orden | Exige conteos físicos periódicos: lo teórico nunca «se entera» de lo que se desperdició |

### 8.4 Orden de producción

```
              producir (consume y entra)           
abierta ───────────────────────────────► terminada ───(anular, mes abierto)───► anulada
```

1. **Abrir**: receta (usa la versión vigente), cantidad planeada, bodega de insumos y de terminado. Propone el consumo teórico.
2. **Registrar lo real**: cantidades reales por ingrediente (precargadas con la teórica, con sustitutos y lote), cantidad **producida**.
3. **Terminar**, en una transacción: `salida_a_produccion` por lo consumido, y `entrada_de_produccion` con
   `costo = Σ costo de lo consumido + mano de obra + indirectos`, repartido en lo producido.
4. **Real contra teórico** se guarda: por ingrediente (`teorico`, `real`, diferencia en cantidad y en valor) y el rendimiento real.
5. **Sobrantes al final del día** (desayunos que no se vendieron): quedan como existencia. Sacarlos usa lo que ya existe: ajuste con causa
   `perecedero_o_vencimiento` si se botan, salida por consumo si los comen en el negocio y salida especial si se regalan o los lleva el
   dueño (dictamen §5). No se crea un destino nuevo.
6. **Anular**: mes abierto; primero la entrada y luego la salida. Si el terminado ya se vendió, no alcanza y falla con
   `existencia_negativa`.

### 8.5 Compra con fecha anterior que cambia el costo de un insumo

Es el problema de §1.7. Opciones:

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **A. La entrada queda fija y la diferencia va a variación** | El recálculo cambia la salida a producción; `inventarios.costo_recalculado` ya publica la diferencia; Producción la guarda en `variaciones_de_orden`; Contabilidad la lleva a un rol «Variación de producción» | No toca el motor; sin cascadas; consistente con VC-4 (costo fijo al aprobar) | El costo del terminado queda levemente desviado |
| B. Recalcular en cascada | Insumo → orden → terminado → sus ventas | Costo exacto | Recálculo entre artículos, con ciclos posibles, bloqueos largos y reescritura de costos ya vendidos en cadena |

**Recomendado: A, validado por el contador con este ajuste:** si la variación es **inmaterial**, va a costo de ventas; si es **material**,
se reparte entre la existencia que queda y lo vendido (NIIF Pymes 13.16: el estándar debe aproximarse al real). El umbral es
`produccion.variaciones.umbral_de_materialidad`; **su valor por omisión lo fija el contador antes de REC-4**.

### 8.6 Venta directa de un platillo (al vender)

Ventas pide `produccion.consumo_para_venta { articuloId, cantidad, ventaId }`. Producción responde los renglones (cantidad neta del ingrediente × cantidad vendida ÷
rendimiento ÷ (1 − merma), con sustitutos si el principal no alcanza) y anota `consumos_por_venta` con la versión usada. Ventas manda
**una sola** orden `registrar_salida_por_venta` con todos los renglones de la venta.

Sin Producción activa, un producto con `descarga = 'receta'` responde `requiere_produccion` y la pantalla de Productos no ofrece esa
opción.

## 9. Datos de Ventas y caja (esquema `ventas_y_caja`)

_Actualizado por §24: las tablas viven en el esquema `cuentas_por_cobrar`; `cajas.bodega_id` y el `turno_id` de ventas y pagos pasan a nulos, con caja directa (§24.2, §24.3)._

Toda tabla lleva `empresa_id` (FK `core.empresas` on delete cascade), `politicaPorEmpresa()`, `...marcasDeTiempo` y `...autoria`. Llaves
compuestas con `empresa_id` hacia el único `<tabla>_id_empresa_unico (id, empresa_id)`, **un índice por llave**, `no action` salvo donde se
dice. Dinero `numeric(14,2)`; cantidades `numeric(14,4)` en la unidad del producto. Anulación completa = `estado`, `anulado_en`,
`anulado_por`, `motivo_de_anulacion` (1–300), con el check `(estado = 'anulada') = (los tres no nulos)`.

**RLS con alcance por caja (S-15):** `cajas` usa `politicasDelRegistroConAlcance`; `accesos_a_cajas`, `politicasDeTablaDeAccesos`; `turnos`, `arqueos`,
`movimientos_de_caja`, `ventas`, **`lineas_de_venta`**, `pagos_de_venta`, **`regularizaciones`**, `autorizaciones_de_caja`, con `politicaPorAlcance`
sobre su propio `caja_id`. Una regularización cubre ventas de **una sola caja** (§3.7), para que su alcance nunca dependa de una columna nula. **`formas_por_caja` queda solo por
empresa**: su alcance ya no decide nada por ausencia de filas (§3.3). Los catálogos, solo por empresa.

### 9.0 Inmutabilidad, llaves y autorizaciones

**Privilegios (S-03).** `RESTRICCIONES_DE_PRIVILEGIOS` suma estas tablas (un `revoke` dentro de una migración se desharía). El permiso por
columna hace el trabajo que un disparador duplicaría: **no se agrega disparador**.

| Tabla | Sin | `update` solo en (más `actualizado_en` y `actualizado_por`) |
|---|---|---|
| `ventas` | `delete` | `entrega`, `entregada_en`, `motivo_de_control`, `motivo_de_control_texto`, `autorizacion_externa`, `estado_fiscal`, `autorizacion_fel`, `serie_dte`, `numero_dte`, `fecha_dte`, `documento_de_libro_id`, `cargo_id`, `documento_de_inventario_id`, `costo_al_registrar`, `estado`, `anulado_en`, `anulado_por`, `motivo_de_anulacion`, `fecha_de_anulacion`, `autorizacion_de_anulacion_id` |
| `lineas_de_venta` | `delete` | `estado_de_descarga`, `costo_al_registrar` |
| `pagos_de_venta` | `delete` | `vigente` |
| `movimientos_de_caja` | `delete` | `confirmacion`, `confirmado_por`, `confirmado_en`, `movimiento_de_banco_id`, `movimiento_relacionado_id`, `estado` y anulación |
| `arqueos` | `delete` | `estado` y anulación |
| `turnos` | `delete` | `estado`, `cerrado_en`, `foto_de_cierre` |
| `regularizaciones`, `regularizacion_ventas` | `delete` | `estado` y anulación; `vigente` |
| `autorizaciones_de_caja`, `dte_de_ventas` | `delete` | `usada_en`; `verificacion`, `verificado_por`, `verificado_en` |

`select … for update` sigue funcionando, porque PostgreSQL solo exige `update` en alguna columna. La prueba que clasifica las tablas de
`core` se extiende a estas.

**Llaves compuestas (S-15, S-25).**

| Llave | Hacia | Evita |
|---|---|---|
| `(turno_id, caja_id, empresa_id)` en ventas, pagos, movimientos y arqueos | Único nuevo `turnos (id, caja_id, empresa_id)` | Fila con caja propia y turno ajeno |
| `(venta_id, caja_id, empresa_id)` en líneas y pagos | Único nuevo `ventas (id, caja_id, empresa_id)` | Línea visible desde otra caja |
| `(forma_id, empresa_id, clase)` en ventas | Único nuevo `formas_de_venta (id, empresa_id, clase)` | Cambiar la clase de una forma con ventas |
| `(empresa_id, cuenta_id)` en ventas | `core.empresas (id, cuenta_id)` (A-9) | Cuenta que no es la de la empresa |
| `(cargo_id, empresa_id)`, `(cobro_id, empresa_id)` | Únicos de la cartera (A-2) | Id de otra empresa, porque las llaves evitan la RLS |
| `(movimiento_de_banco_id, empresa_id)` | `bancos.movimientos (id, empresa_id)` (A-9) | Igual |
| `(…_archivo_id, empresa_id)` | `core.archivos (id, empresa_id)` (A-9) | Igual; además se verifica `recurso_dueno` antes de enlazar |

Las columnas de **usuario** (`vendida_por`, `responsable_id`, etc.) siguen con llave simple a `core.usuarios` (§1.18); el caso de uso valida
pertenencia y acceso a la caja al escribir.

**`autorizaciones_de_caja`** (§4.8):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `caja_id` | uuid | no | FK compuesta |
| `accion` | text | no | `in ('anular_venta', 'anular_recibo', 'anular_arqueo', 'retiro', 'gasto', 'descuento', 'exceder_limite', 'devolver_otro_medio', 'aceptar_turno', 'aceptar_devolucion')` |
| `hash_de_operacion` | text | no | sha-256 de la operación |
| `monto` | numeric(14,2) | sí | `>= 0` |
| `solicitada_por`, `autorizada_por` | uuid | no | FK `core.usuarios` |
| `autoaprobada` | boolean | no | Check `autoaprobada = (autorizada_por = solicitada_por)` |
| `expira_en`, `usada_en` | timestamptz | no, sí | Se consume con `update … where usada_en is null and expira_en > now()` |

Índices: `(caja_id, creado_en)`, `(autorizada_por)`, `(empresa_id, autoaprobada, creado_en)`.

### 9.1 `cajas` y `accesos_a_cajas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `nombre` | text | no | 1–80; único `(empresa_id, nombre normalizado)` |
| `localidad_id` | uuid | sí | FK compuesta a `empresas.localidades` |
| `bodega_id` | uuid | no | FK compuesta a `inventarios.bodegas`. Índice |
| `activa` | boolean | no | `default true`; no se inactiva con turno abierto |

`accesos_a_cajas`: la forma estándar (`caja_id`, `usuario_id`, `empresa_id`). Ojo: dar acceso a la caja **no** da acceso a su bodega, y la orden al
kardex corre con la RLS del cajero. Al asignar, si el usuario no tiene la bodega, aviso `usuario_sin_bodega_de_la_caja`; al vender, error claro.

### 9.2 `medios_de_pago` y `conceptos_de_caja`

`medios_de_pago`: `nombre`, `clave_de_sistema in ('efectivo', 'tarjeta', 'transferencia', 'cheque')` nula, `es_efectivo boolean`, `pide_referencia boolean`,
`activo`. Semilla perezosa con los cuatro. `conceptos_de_caja`: `nombre`, `tipo in ('ingreso', 'gasto')`, `activo`; semilla con «Compras menores», «Servicios»,
«Otros». Sin rubro.

### 9.3 `formas_de_venta`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `nombre` | text | no | 1–80; único `(empresa_id, nombre normalizado)` |
| `activa` | boolean | no | `default true` |
| `modo_fel` | text | sí | `in ('certificador', 'transcrito')`; nulo = control |
| `clase` | text | no | **Generada**: `case when modo_fel is null then 'control' else 'formal' end` stored |
| `conexion_fel_id` | uuid | sí | Sin llave hasta que exista `facturacion-fel`. Check `(modo_fel = 'certificador') = (conexion_fel_id is not null)` con `coalesce` |
| `tipo_dte` | text | sí | `in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI')` (sin los de regímenes derogados: una forma es para vender de hoy en adelante); check `(modo_fel is null) = (tipo_dte is null)` |
| `localidad_id` | uuid | sí | FK compuesta a `empresas.localidades`; check `(modo_fel is null) = (localidad_id is null)` |
| `titulo_del_comprobante` | text | no | `default 'Comprobante de venta'`; check con la lista cerrada de §4.6 |
| `aplica_a_todas_las_cajas`, `aplica_a_todos_los_usuarios` | boolean | no | `default true`. §3.3: apagadas, sin filas = nadie |
| `plantilla` | text | no | `in ('ticket_58', 'ticket_80', 'media_carta')` |
| `admite_credito` | boolean | no | `default false` |
| `prefijo` | text | sí | 1–6, `^[A-Z0-9-]+$`; solo para mostrar el correlativo interno |

El correlativo vive en `core.correlativos` con la clave `ventas-y-caja.formas.<id>` (sin huecos). Índice `(empresa_id, activa)`. Único
`formas_de_venta_id_empresa_clase_unico (id, empresa_id, clase)` (§9.0).

`formas_por_caja` (`forma_id`, `caja_id`, `predeterminada`; PK de las dos; único parcial `(caja_id) where predeterminada`). `formas_por_usuario` (`forma_id`,
`usuario_id` FK `core.usuarios`; PK de las dos). Índice por la segunda columna de cada una.

### 9.4 `productos`, `componentes_de_combo`, `menus_del_dia`, `renglones_de_menu`

**`productos`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `nombre` | uuid, text | no | Nombre 1–120; único normalizado por empresa; índice trigram para el buscador |
| `codigo` | text | sí | Único parcial por empresa |
| `tipo` | text | no | `in ('articulo', 'platillo', 'servicio', 'combo')` |
| `articulo_id` | uuid | sí | FK compuesta a `inventarios.articulos`. Check: no nulo en `articulo` y `platillo`; nulo en `servicio` y `combo` |
| `descarga` | text | no | `in ('existencia', 'receta', 'ninguna')`. Check: `articulo` → `existencia`; `platillo` → `existencia` o `receta`; `servicio` y `combo` → `ninguna` (el combo descarga por sus componentes) |
| `precio` | numeric(14,2) | no | `> 0`; con IVA incluido si aplica |
| `categoria_de_venta` | text | sí | 1–40, para las pestañas del mostrador |
| `concepto_de_ingreso_id` | uuid | sí | FK compuesta a `libro_de_ventas.conceptos_de_ingreso`. Obligatorio solo al vender con forma formal (dominio) |
| `clase_fiscal` | text | no | `default 'gravada'`; `in ('gravada', 'exenta')`. Se copia a toda línea, formal o de control (CV-5) |
| `foto_archivo_id` | uuid | sí | FK `core.archivos` |
| `activo` | boolean | no | `default true` |

`componentes_de_combo`: `combo_id`, `producto_id` (FK compuestas; check distintos), `cantidad > 0`; un componente no puede ser combo (dominio).
`menus_del_dia`: `fecha`, `nombre`, `activo`; único `(empresa_id, fecha, nombre)`. `renglones_de_menu`: `menu_id`, `producto_id`, `precio_del_dia` nulo o `> 0` (check, S-09), `cupo` nulo o `>= 0`.

### 9.5 `turnos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `caja_id` | uuid | no | FK compuesta |
| `numero`, `anio_de_numero` | integer | no | Correlativo `ventas-y-caja.turnos` |
| `responsable_id` | uuid | no | FK `core.usuarios`; quien abre, o quien aceptó (§5.1) |
| `abierto_en`, `cerrado_en` | timestamptz | no, sí | |
| `fecha_de_operacion` | date | no | En la zona de la empresa, al abrir |
| `fondo_inicial` | numeric(14,2) | no | `>= 0` |
| `estado` | text | no | `in ('abierto', 'cerrado')`; `(estado = 'cerrado') = (cerrado_en is not null)` |
| `foto_de_cierre` | jsonb | sí | Totales por medio, forma y clase; `(estado = 'cerrado') = (no nula)` |

Único `(id, caja_id, empresa_id)`. Único parcial `turnos_uno_abierto (caja_id) where estado = 'abierto'`. Índice `(empresa_id, fecha_de_operacion)`.

**Concurrencia:** registrar una venta toma `for share` del turno y cerrar toma `for update`; así ninguna venta entra a un turno que se está cerrando.

### 9.6 `arqueos`

Como `caja_chica.arqueos`: `turno_id`, **`caja_id`** (S-15), `clase in ('parcial', 'de_cierre')`, `realizado_en`, `arqueado_por`, `conteo jsonb` (array, hasta 40 denominaciones; **el servidor recalcula** `efectivo_contado`, S-27), `efectivo_contado`, `efectivo_esperado`,
`diferencia` con check `= contado − esperado`, `otros_medios jsonb` (validado, hasta 20 entradas), **`cheques jsonb`** (§24.10-A4: array de
`{ numero, banco, monto }`, hasta 200 entradas, validado; **el servidor recalcula** `cheques_contados`), `cheques_contados`, `cheques_esperados` y
`diferencia_de_cheques` (numeric(14,2), no nulas, `default 0`; check `diferencia_de_cheques = cheques_contados − cheques_esperados`), `motivo_de_diferencia` (obligatorio fuera de la tolerancia: dominio), `era_ciego boolean`, anulación completa.
Único parcial `(turno_id) where clase = 'de_cierre' and estado = 'vigente'`.

### 9.7 `movimientos_de_caja`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `turno_id`, `caja_id` | uuid | no | FK compuestas; el `caja_id` para RLS |
| `numero`, `anio_de_numero` | integer | no | Correlativo `ventas-y-caja.movimientos` |
| `tipo` | text | no | `in ('ingreso', 'gasto', 'compra_de_inventario', 'retiro', 'deposito', 'traslado', 'abono_de_cartera', 'devolucion')` |
| `confirmacion` | text | no | `in ('no_aplica', 'en_transito', 'confirmado', 'rechazado')`; check: `deposito` y `traslado` ⇔ distinto de `no_aplica` |
| `confirmado_por`, `confirmado_en` | uuid, timestamptz | sí | Check: los dos con `confirmado` o `rechazado`. En un traslado, o en un depósito sin Bancos, distinto de `creado_por` (dominio; en negocio de una persona, autoaprobado) |
| `autorizacion_id` | uuid | sí | FK compuesta a `autorizaciones_de_caja`; obligatoria en dominio según §5.5 |
| `medio_id` | uuid | no | FK compuesta |
| `monto` | numeric(14,2) | no | `> 0`; el signo lo da el tipo |
| `concepto_id` | uuid | sí | FK compuesta; obligatorio en `ingreso` y `gasto` |
| `descripcion`, `referencia` | text | sí | 1–200, 1–60 |
| `foto_archivo_id` | uuid | sí | FK compuesta a `core.archivos`, `recurso_dueno = 'ventas-y-caja.movimientos'`; obligatoria sobre el tope (§5.5) |
| `movimiento_de_banco_id` | uuid | sí | FK compuesta a `bancos.movimientos`; solo en `deposito` |
| `cobro_id` | uuid | sí | FK compuesta a `cuentas_por_cobrar.cobros`; `(tipo = 'abono_de_cartera') = (no nulo)` |
| `documento_de_inventario_id` | uuid | sí | FK compuesta a `inventarios.documentos`; solo en `compra_de_inventario` |
| `movimiento_relacionado_id` | uuid | sí | Autorreferencia (entre cajas, reverso) |
| `clave_de_idempotencia` | uuid | sí | Único parcial por empresa |
| `estado` + anulación completa | | | `vigente`/`anulado` |

Índices: `(turno_id, tipo)`, `(empresa_id, creado_en)`, `(empresa_id, confirmacion, creado_en) where confirmacion = 'en_transito'`. El pago inicial de una venta mixta **no** crea movimiento `abono_de_cartera`: ya está en `pagos_de_venta`, y contarlo en los dos descuadraría el turno.

### 9.8 `ventas`

_Con §25.17: `autorizacion_externa`, `autorizacion_fel`, `serie_dte`, `numero_dte`, `fecha_dte` y `documento_de_libro_id` salen de esta tabla; los
reemplaza `certificacion_id` hacia `certificaciones_fel`._

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK; `ventas_id_empresa_unico`; único `(id, caja_id, empresa_id)` |
| `clave_de_idempotencia` | uuid | no | Único `(empresa_id, caja_id, vendida_por, clave_de_idempotencia)` (§4.7) |
| `hash_del_contenido` | text | no | sha-256 de lo pedido |
| `caja_id`, `turno_id` | uuid | no | FK compuesta `(turno_id, caja_id, empresa_id)` |
| `forma_id` | uuid | no | FK compuesta `(forma_id, empresa_id, clase)` |
| `clase` | text | no | `in ('formal', 'control')`; copiada, **y la llave impide que difiera de la forma** |
| `numero`, `anio_de_numero` | integer | no | Correlativo de la forma; único `(empresa_id, forma_id, anio_de_numero, numero)` |
| `vendida_en` | timestamptz | no | |
| `fecha` | date | no | En la zona de la empresa |
| `entrega` | text | no | `in ('entregada', 'pendiente')` |
| `entregada_en` | timestamptz | sí | `(entrega = 'entregada') = (no nula)`: la **fecha real de entrega** |
| `cuenta_id` | uuid | no | `default deLaTransaccion.cuenta()`; FK `(empresa_id, cuenta_id)` a `core.empresas`; para la llave del cliente |
| `cliente_id` | uuid | sí | FK compuesta a `terceros.clientes (id, cuenta_id)`. Nulo = «Cliente de mostrador» |
| `nombre_del_cliente` | text | no | Copiado; `'Cliente de mostrador'` sin cliente |
| `nit_receptor` | text | sí | Solo en formal |
| `condicion` | text | no | `in ('contado', 'credito', 'mixto')`; check: `credito` y `mixto` exigen `cliente_id` |
| `subtotal`, `descuento`, `total` | numeric(14,2) | no | `total = subtotal − descuento`; `total > 0`; `descuento >= 0` |
| `costo_al_registrar` | numeric(14,2) | sí | Lo que respondió Inventarios; nulo sin descarga. **Es una foto**: un recálculo lo deja viejo, y los reportes de margen leen el kardex (CV-14) |
| `moneda`, `tipo_de_cambio` | char(3), numeric(16,8) | no | FK `core.monedas`, `default 'GTQ'`, 1. Check GTQ en v1 (`solo_quetzales_por_ahora`) |
| `inscrita_al_vender` | boolean | no | Foto de §3.9 |
| `motivo_de_control` | text | sí | Lista de §3.8; check `clase = 'control' or nulo`. Con VJ-P1 a: `not (clase = 'control' and inscrita_al_vender and motivo is null)`. Check (CV-4): `motivo <> 'pedido_sin_entrega' or entrega = 'pendiente'` |
| `motivo_de_control_texto` | text | sí | 1–200; obligatorio con `otro` |
| `autorizacion_externa` | uuid | sí | Obligatoria con `fel_externa` (CV-2, S-14); registrada en `dte_de_ventas` |
| `regimen_iva`, `regimen_isr` | text | sí | Copiados del mes |
| `foto_fiscal` | jsonb | no | §3.6; check `jsonb_typeof = 'object'` y hasta 8 KB |
| `estado_fiscal` | text | no | `in ('no_aplica', 'por_certificar', 'en_contingencia', 'certificado', 'aceptado', 'transcrito', 'importado', 'rechazado')` (`importado`: §25.20); check: `clase = 'control'` ⇔ `no_aplica` |
| `autorizacion_fel` | uuid | sí | Único parcial por empresa; registrada en `dte_de_ventas` |
| `serie_dte`, `numero_dte` | text | sí | Del DTE |
| `fecha_dte` | date | sí | Fecha del DTE, separada de la entrega |
| `documento_de_libro_id` | uuid | sí | FK compuesta a `libro_de_ventas.documentos`; solo `formal` |
| `cargo_id` | uuid | sí | FK compuesta a `cuentas_por_cobrar.documentos`; el cargo vigente **original** de la venta |
| `autorizacion_de_anulacion_id` | uuid | sí | FK compuesta a `autorizaciones_de_caja` (§4.8) |
| `documento_de_inventario_id` | uuid | sí | FK compuesta a `inventarios.documentos` |
| `vendida_por` | uuid | no | FK `core.usuarios` |
| `estado` + anulación completa + `fecha_de_anulacion` | | | `vigente`/`anulada` |

Índices: `(empresa_id, fecha, clase)`, `(turno_id)`, `(empresa_id, cliente_id, fecha)`, `(empresa_id, estado_fiscal) where estado_fiscal in ('por_certificar', 'en_contingencia', 'rechazado')`,
`(empresa_id, entrega) where entrega = 'pendiente'` y `(empresa_id, motivo_de_control, fecha) where clase = 'control'`.

### 9.9 `lineas_de_venta`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `venta_id`, `caja_id` | uuid | no | FK compuesta `(venta_id, caja_id, empresa_id)`, **on delete no action** (no se borran) |
| `orden` | smallint | no | Único `(venta_id, orden)` |
| `producto_id` | uuid | no | FK compuesta |
| `linea_de_combo_id` | uuid | sí | Autorreferencia: el componente apunta a la línea del combo |
| `descripcion` | text | no | Copiada |
| `tipo`, `descarga` | text | no | Copiados del producto |
| `articulo_id` | uuid | sí | FK compuesta a `inventarios.articulos`; copiado |
| `cantidad` | numeric(14,4) | no | `> 0` |
| `precio_unitario`, `descuento`, `total` | numeric(14,2) | no | Checks: `total > 0`; `0 <= descuento <= round(cantidad × precio, 2)`; y **sin padre de combo** `total = round(cantidad × precio, 2) − descuento`. En un componente, `total` es su parte del combo (§4.3) y `precio_unitario` es informativo |
| `descuento_dado_por` | uuid | sí | Con `descuento > 0` |
| `clase_fiscal`, `concepto_de_ingreso_id` | text, uuid | no, sí | Copiados **siempre** (CV-5). El concepto es obligatorio al pasar a formal |
| `costo_al_registrar` | numeric(14,2) | sí | Foto (CV-14); solo con `ventas-y-caja.costos.ver` en el DTO |
| `estado_de_descarga` | text | no | `in ('no_aplica', 'pendiente', 'hecha', 'revertida')` |

Índices: `(producto_id)`, `(empresa_id, estado_de_descarga) where estado_de_descarga = 'pendiente'`, `(articulo_id) where articulo_id is not null`.

Desde VCJ-6: `menu_id` (uuid, nulo), `documento_de_inventario_id` (uuid, nulo; check `lineas_de_venta_salida_con_documento`: obligatorio en las
líneas `hecha` y `revertida`) y la tabla `lotes_de_linea_de_venta` (`linea_id`, `lote_id`, `cantidad > 0`, único por línea y lote, con la RLS de la
línea), que guarda de qué lote se vendió o entregó.

### 9.10 `pagos_de_venta`

`venta_id`, `caja_id`, `turno_id` (FK compuestas de §9.0), `medio_id`, `monto > 0`, `recibido` (efectivo entregado), `vuelto` (check `vuelto = recibido − monto` y `>= 0` si hay `recibido`), `referencia`, **`banco_del_cheque`** (text 1–60, nula; con un medio de clase cheque, el dominio exige `referencia` con el número y el banco: §24.10-A4), `cobro_id` (FK compuesta a `cuentas_por_cobrar.cobros`, en
mixto o anticipo), `vigente`. Índices `(venta_id)`, `(turno_id, medio_id) where vigente`.

### 9.11 `regularizaciones` y `regularizacion_ventas`

`regularizaciones`: `numero`, `anio_de_numero`, `caja_id` (FK compuesta, no nula), `forma_id` (la formal), `fecha`, `documento_de_libro_id` (FK compuesta, **único**), `total`, `autorizacion_fel`, anulación completa.
`regularizacion_ventas`: `regularizacion_id`, `venta_id`, `caja_id`, `monto`; único parcial `(venta_id) where vigente`. Check en dominio: `Σ monto = total`.

_Con §25.17, `dte_de_ventas` **no se crea**: la reemplaza `certificaciones_fel`, y `regularizaciones` cambia `autorizacion_fel` y
`documento_de_libro_id` por `certificacion_id`._

**`dte_de_ventas` (CV-2, S-14)**: un solo lugar para que una autorización no se use dos veces entre ventas, regularizaciones y libro.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id`, `autorizacion` | uuid | no | **PK**. Valida el formato uuid |
| `origen` | text | no | `in ('venta_formal', 'fel_externa', 'regularizacion')` |
| `venta_id`, `regularizacion_id` | uuid | sí | FK compuestas; exactamente una |
| `documento_de_libro_id` | uuid | sí | FK compuesta |
| `verificacion` | text | no | `in ('sin_verificar', 'verificado', 'no_encontrado')`, `default 'sin_verificar'` |
| `verificado_por`, `verificado_en` | uuid, timestamptz | sí | Juntos; `verificado` llega al cruzar con la bandeja |

Antes de registrar, se pregunta al libro si ya tiene esa autorización. Si está y no está ligada: `dte_ya_en_el_libro` con el camino para
ligarla (A-8). **Transcribir exige `dte.transcribir`**, un permiso separado de vender. Índice `(empresa_id, verificacion)`.

### 9.12 Migraciones

`npm run generar -- modulo ventas-y-caja --nombre "Ventas y caja" --icono ShoppingCart` crea el esqueleto. `0001_vcj1_catalogos` (con auditoría permanente), `0002_vcj2_cajas_y_turnos`,
`0003_vcj4_ventas_y_autorizaciones`, `0004_vcj5_movimientos_de_caja`, `0005_vcj8_credito` (las llaves a la cartera), `0006_vcj9_regularizaciones_y_dte`. **Sin datos que convertir.** Auditoría permanente (S-07):
`ventas-y-caja.ventas`, `.turnos`, `.arqueos`, `.formas`, `.regularizaciones`, **`.movimientos`, `.cajas`, `.productos`**, y en la migración de la cartera, **sus cobros y recibos**, con el motivo «Conservación de libros y documentos (Código de Comercio art. 382; Código Tributario, por confirmar)».

## 10. Datos de Producción (esquema `produccion`)

Mismas convenciones. RLS por empresa. **Las órdenes llevan además la política de alcance por bodega** (`politicaPorAlcanceOpcional(ALCANCE_DE_BODEGAS, 'bodega_de_insumos_id')`): el bodeguero no produce con una bodega que no ve.

| Tabla | Columnas principales | Reglas |
|---|---|---|
| `recetas` | `nombre`, `articulo_id` (FK compuesta a `inventarios.articulos`), `activa` | Único parcial `(empresa_id, articulo_id) where activa` |
| `versiones_de_receta` | `receta_id`, `version int`, `estado in ('borrador', 'vigente', 'reemplazada')`, `vigente_desde date`, `rendimiento numeric(14,4) > 0`, `unidad_de_rendimiento_id`, `mano_de_obra`, `indirectos` (numeric(14,2) `default 0`), `notas` | Único `(receta_id, version)`; único parcial `(receta_id) where estado = 'vigente'`; no se edita si tiene usos |
| `ingredientes` | `version_id`, `orden`, `articulo_id`, `cantidad numeric(14,4) > 0` (**neta**, CV-9), `unidad_id`, `cantidad_base` (en la unidad base del artículo), `merma_porcentaje numeric(5,2)` 0–99.99, `opcional boolean` | Único `(version_id, articulo_id)`; el artículo no es el producido |
| `sustitutos` | `ingrediente_id`, `articulo_id`, `factor numeric(10,4) > 0`, `prioridad smallint` | Único `(ingrediente_id, articulo_id)` |
| `ordenes` | `numero`, `anio_de_numero`, `version_id`, `fecha`, `bodega_de_insumos_id`, `bodega_de_terminado_id`, `cantidad_planeada`, `cantidad_producida`, `mano_de_obra`, `indirectos`, `costo_total`, `documento_de_consumo_id`, `documento_de_entrada_id` (FK compuestas a `inventarios.documentos`), `estado in ('abierta', 'terminada', 'anulada')` + anulación | `(estado = 'terminada') = (producida y los dos documentos no nulos)`. Índice `(empresa_id, fecha, estado)` |
| `consumos_de_orden` | `orden_id`, `ingrediente_id` (nulo si se agregó), `articulo_id`, `es_sustituto`, `cantidad_teorica`, `cantidad_real`, `costo` | Único `(orden_id, articulo_id)` |
| `variaciones_de_orden` | `orden_id`, `documento_id`, `diferencia` numeric(14,2), `causa`, `registrada_en` | Solo se agrega; la llena la escucha de `costo_recalculado` |
| `consumos_por_venta` | `venta_id` (**sin llave**: Ventas no es dependencia), `linea_de_venta_id`, `version_id`, `cantidad`, `vigente` | Único parcial `(linea_de_venta_id) where vigente` |

Migraciones: `0001_rec1_recetas`, `0002_rec3_ordenes`, `0003_rec5_consumos_por_venta`. Auditoría permanente: `produccion.ordenes`.

## 11. Reglas principales (un caso de uso por acción)

### 11.1 Registrar una venta (`RegistrarVenta`, `ventas.crear`)

En una transacción:

1. **Autoriza** (permiso y caja) y después revisa la idempotencia (§4.7). El superacceso se rechaza aquí, con cualquier forma, y también al entregar un pedido (VCJ-8, punto 32).
2. Turno abierto de la caja (`for share`); forma activa y permitida para esa caja y usuario (§3.3); con forma de control, además `ventas.vender-control`.
3. Reglas de la forma (§3.5) y del motivo (§3.8); **el servidor calcula** precios y descuentos (§4.3); condición (§4.4), límite de crédito (§6.5).
4. Correlativo de la forma. Guarda venta, líneas, pagos y foto.
5. Si `entrega = 'entregada'`: arma los renglones (existencia, receta o componentes), manda `inventarios.registrar_salida_por_venta` y guarda el costo. Sin existencia: según VJ-P4.
6. Si es a **crédito o mixto, de control**: `cuentas-por-cobrar.recibir_venta_de_control`; lo pagado va como cobro `caja`, con su recibo de pago.
7. **Formal:** se hace **cuando nace la obligación** (CV-19). En bienes, al entregar; si es un pedido, este paso lo hace `EntregarVenta`. Con `transcrito`, valida el DTE y manda `libro-de-ventas.registrar_documento` en esta misma transacción, y queda `sin_verificar` (§9.11). Con `certificador`, queda `por_certificar` (§16.2).
8. **Formal a crédito o mixto (CV-19):** el cargo **no** lo crea Ventas: nace de `libro-de-ventas.registrar_documento` con destino `cuentas-por-cobrar`. El pago inicial entra como cobro `caja` aplicado a ese cargo. Con `certificador`, ambos ocurren en la transacción 2 (§16.2); mientras tanto, el pago queda como anticipo.
9. Publica `ventas-y-caja.venta_registrada` dentro de la unidad de trabajo (`PublicadorDeEventos`).

### 11.2 Anular una venta (`AnularVenta`, `ventas.anular`)

**Siempre se pregunta «¿Volvió la mercadería?»** (CV-8, S-01). La anulación **no** revierte el kardex por omisión.

| Situación | Qué pasa |
|---|---|
| **Quién** | Nadie anula su propia venta si existe otro usuario con el permiso y la caja: autoriza esa persona (§4.8, VJ-P12). En negocio de una sola persona, `autoaprobada` |
| **Volvió** | Revierte el kardex (`anular_documento_de_origen`) o, con el mes cerrado, `devolucion_de_venta` con fecha de hoy |
| **No volvió** | Se debe elegir la causa: **error de registro sin entrega real** (revierte, con constancia de que nunca salió); **merma con soporte** (salida por ajuste); **salida especial** (cortesía o retiro, con su aviso de IVA art. 3: retiro, num. 6; merma o faltante, num. 7; donación, cortesía o muestra, num. 9; según el régimen de la empresa). Si el cliente simplemente no pagó, **no se anula**: se gestiona como incobrable en la cartera |
| Turno **abierto**, sin abonos posteriores | Anula con motivo y revierte pagos, cargo y receta. El efectivo sale del esperado |
| Turno **cerrado** | Exige `ventas.anular-turno-cerrado`. El dinero devuelto es un movimiento `devolucion` en el **turno abierto** de hoy: **el turno cerrado no se toca**. Si el turno es de otra persona, su responsable **acepta** (S-10) |
| **Medio de devolución (S-10)** | Por el **medio original**. Otro medio exige autorización (§4.8) |
| Con abonos a su cargo | Rechaza (`venta_con_abonos`, con los recibos): primero se anulan los recibos (§6.3) |
| **Con Cartera apagada y cargo (S-21)** | Falla cerrado (`requiere_cuentas_por_cobrar`): no se anula dejando viva la deuda |
| **Formal** | No se anula aquí sola. Va al adaptador (anulación firmada, art. 9) o, si está fuera de plazo, pide **nota de crédito** (V-11 de ventas). Anula en Libro con `documento_por_anular` |
| Ya **regularizada** | Rechaza: se anula primero la regularización |

### 11.3 Otros casos de uso

- **Anular regularización**: anula el documento del libro (con su regla) y **deshace el traslado** de la cartera (§6.4 al revés). Rechaza si el cargo del DTE recibió abonos después.
- **Devolución parcial** (VCJ-14): `devoluciones_de_venta` con sus líneas. En formal exige nota de crédito.
- **Buscar cliente en Mostrador (S-17)**: ruta propia, no `terceros.ver`. Mínimo 3 caracteres, hasta 10 resultados, solo nombre e identificador parcial, con límite de solicitudes. El saldo se pide **solo del cliente elegido**.
- **Cerrar turno**: `for update`; pagos, gastos y arqueo. Rechaza con ventas `por_certificar` del turno **solo si** llevan más que el plazo configurado; si no, avisa.
- **Procesar descargas pendientes** (`ventas.descargar-pendientes`): por línea o todas; con la fecha de la venta y las tres salidas de §7.4.
- **Recibir un abono en caja** (`pagos.recibir`): movimiento `abono_de_cartera` + orden `cuentas-por-cobrar.registrar_cobro_de_caja`; aplicado **a lo más viejo por omisión**; aplicarlo a otro cargo queda en el reporte de §6.3 (S-08). Un cajero **no necesita** `cuentas-por-cobrar.cobros.crear`: el permiso lo exige la ruta de origen (ARQUITECTURA §4.8).

## 12. Adenda a la cartera: tablas

Antes de CXC-1, en las tablas del diseño aprobado (§6.2, §6.3 de ese diseño):

| Tabla | Cambio |
|---|---|
| `documentos.origen` | Suma `venta_de_control` |
| `documentos.tipo` | Suma `comprobante_interno` |
| `documentos.referencia_de_origen_id` (uuid, nula) | `(origen = 'venta_de_control') = (no nula)`; único parcial `(empresa_id, referencia_de_origen_id) where estado = 'vigente'` |
| `documentos.estado` | Suma `sustituido` |
| `documentos.sustituido_por_id`, `sustituido_el` | Autorreferencia compuesta y fecha; `(estado = 'sustituido') = (los dos no nulos)`. Índice parcial |
| `cobros.forma` | Suma `caja`, con `medio` obligatorio y sin `movimiento_id` |
| `cobros.clase_de_recibo` (text, no nula) | `in ('cobro', 'pago_de_control')`. El único pasa a `(empresa_id, clase_de_recibo, anio_de_numero, numero)` |
| `cobros.grupo_de_pago_id` (uuid, nula) | §6.3; índice parcial |
| `cobros.referencia_de_caja_id` (uuid, nula) | El movimiento de caja o el pago de la venta (mixto o anticipo), sin llave; `(forma = 'caja') = (no nula)` |
| `aplicaciones_de_cobros` y `aplicaciones_de_abonos` | `trasladada_de_id` (autorreferencia, nula): de qué aplicación viene |
| `condiciones_de_cliente` | `es_trabajador boolean default false`, `autorizacion_de_descuento_archivo_id` (FK compuesta a `core.archivos`, nula). Se sube **solo** por `DocumentosProtegidos` con `recurso_dueno = 'cuentas-por-cobrar.autorizaciones-de-descuento'` y ruta con permiso propio (S-16): `GET /archivos/:id` solo exige sesión para imágenes sin dueño |
| `documentos`, `cobros` | Único `(id, empresa_id)`, destino de las llaves compuestas de Ventas (§9.0) |

**Regla sobre anular cobros `caja`:** `AnularCobro` directo los rechaza (`cobro_de_caja`, «Anúlelo desde Caja»), para que el efectivo del turno y la cartera no se desencuadren. Ventas lo anula con la orden `cuentas-por-cobrar.anular_cobro_de_caja`.

**Regla en el dueño del dato (S-21):** los avisos del mediador no llegan a módulos apagados, así que la protección no puede depender de ellos. Un documento de Inventarios, Libro o Cartera con `modulo_de_origen` **solo se anula por la orden del origen**, con Ventas encendido o apagado. **Dos excepciones:** «Reflejar anulación de la SAT» en Libro de ventas (§24.8-A) y, desde el 2026-12-23, anular desde Inventarios el `ajuste` o la `salida_especial` que dejó una venta anulada (J-P1 = a, VCJ-4j).

**Sin Bancos:** las formas `deposito`, `nota_ligada` y `tarjeta` no se ofrecen. **Sin Libro de ventas:** `RecibirDocumento` nunca se llama; retenciones y cuadre no se muestran.

## 13. Contratos entre módulos

### 13.1 Órdenes (dentro de la transacción)

| Orden | Atiende | Datos → respuesta |
|---|---|---|
| `inventarios.registrar_salida_por_venta` | Inventarios | `{ ventaId, bodegaId, fecha, renglones }` → `{ documentoId, costoCentavos, porLinea }` |
| `inventarios.registrar_devolucion_de_venta` | Inventarios | `{ ventaId, renglones con movimiento de origen }` → `{ documentoId }` |
| `inventarios.registrar_salida_a_produccion` / `registrar_entrada_de_produccion` | Inventarios | Orden, bodega, renglones (y costo fijo en la entrada) → `{ documentoId, costoCentavos }` |
| `inventarios.registrar_compra_sin_factura` | Inventarios | Bodega, renglones, `proveedorLibre`, foto → `{ documentoId }` |
| `inventarios.anular_documento_de_origen` | Inventarios | `{ modulo, documentoDeOrigenId, clase, motivo }` |
| `produccion.consumo_para_venta` / `produccion.anular_consumo_de_venta` | Producción | §8.6 |
| `cuentas-por-cobrar.recibir_venta_de_control` | Cartera | `{ ventaId, clienteId, fecha, totalCentavos, pagoInicial? }` → `{ cargoId, cobroId?, recibo? }` |
| `cuentas-por-cobrar.registrar_cobro_de_caja` / `anular_cobro_de_caja` | Cartera | Cliente, monto, medio, aplicaciones, `referenciaDeCaja` → recibos |
| `cuentas-por-cobrar.anular_cargo_de_venta` | Cartera | Rechaza con abonos |
| `libro-de-ventas.registrar_documento` | Libro de ventas | La orden que §20 de ese diseño dejó «a definir»: tipo, DTE, cliente, líneas, `destino`, `sustituyeCargos?`, **`origenDeRegularizacion?`** → `{ documentoId }` |
| `libro-de-ventas.buscar_autorizacion` | Libro de ventas | `{ autorizacion }` → `{ documentoId?, ligado }` (§9.11) |
| `bancos.registrar_nota_de_origen` | Bancos | Ya existe: depósito del turno |

`DocumentoDeVentaParaDestino` suma el opcional `sustituyeCargos: string[]`: `RecibirDocumento` aplica §6.4 si viene.

### 13.2 Avisos y preguntas

| Mensaje | Quién | Para qué |
|---|---|---|
| `libro-de-ventas.documento_por_anular` / `_por_eliminar` | Ventas escucha | Rechaza si el documento viene de una venta vigente («Anúlelo desde Ventas») |
| `bancos.movimiento_por_cambiar` | Ventas escucha | Rechaza cambios a un depósito del turno |
| `inventarios.documento_por_anular` (nuevo) | Ventas y Producción escuchan | Mensaje claro. **La regla no depende de este aviso** (§12, S-21) |
| `empresas.revisar_cierre_de_carga` | Ventas responde | Turnos abiertos antes de la fecha de corte |
| `inventarios.revisar_cierre_del_mes` (pregunta nueva) | Ventas responde | **Bloquea** con descargas pendientes del mes (§7.4) |

### 13.3 Eventos (dinero en centavos; por `PublicadorDeEventos`)

| Evento | Datos propios |
|---|---|
| `ventas-y-caja.venta_registrada` | Clase, forma, condición, `entrega`, líneas, medios, cliente, `cargoId` (nulo sin cargo), régimen, inscrita, motivo |
| `ventas-y-caja.venta_entregada` | `ventaId`, fecha, clase, condición, líneas (clase fiscal, concepto, monto, costo), anticipo aplicado, régimen (CV-16) |
| `ventas-y-caja.venta_anulada` | Lo que revierte, `clienteId` y `cargoId` (nulos si no aplican; VCJ-8, punto 29), `fechaDeAnulacion`; los campos completos de estos eventos están en el punto 13 de «VCJ-8: Respuesta del representante» (§24.5) |
| `ventas-y-caja.venta_regularizada` / `regularizacion_anulada` | Ventas, documento del libro, IVA pendiente que se traslada |
| `ventas-y-caja.movimiento_de_caja_registrado` / `_anulado` | Tipo, medio, concepto, monto |
| `ventas-y-caja.turno_cerrado` / `turno_reabierto` | Totales, diferencia |
| `produccion.orden_terminada` / `orden_anulada` | Consumos, entrada, mano de obra, indirectos |
| `produccion.variacion_registrada` | Orden, diferencia |

## 14. Permisos, auditoría, errores y configuración

### 14.1 Permisos (PLAN §3.5; ninguno `soloSuperacceso`)

| Recurso | Permisos |
|---|---|
| Formas | `ventas-y-caja.formas.ver`, `.crear`, `.editar`, `.eliminar`, **`.configurar-control`** (crear o editar formas sin FEL en empresa inscrita, VJ-P10) |
| Productos | `ventas-y-caja.productos.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Menú del día | `ventas-y-caja.menus.ver`, `.crear`, `.editar`, `.eliminar` |
| Medios y conceptos | `ventas-y-caja.medios-de-pago.*`, `ventas-y-caja.conceptos-de-caja.*` (`ver`, `crear`, `editar`, `eliminar`, `importar`, `exportar`) |
| Cajas | `ventas-y-caja.cajas.ver`, `.ver-todas`, `.crear`, `.editar`, `.eliminar`, `.asignar`, `.importar`, `.exportar` |
| Turnos | `ventas-y-caja.turnos.ver`, `.abrir`, `.cerrar`, `.reabrir` |
| Arqueos | `ventas-y-caja.arqueos.ver`, `.ver-esperado`, `.crear`, `.anular` |
| Movimientos de caja (S-02) | `ventas-y-caja.movimientos.ver`, `.ingresar`, `.gastar`, `.comprar`, `.retirar`, `.depositar`, `.trasladar`, `.confirmar`, `.anular` |
| Ventas | `ventas-y-caja.ventas.ver`, `.crear`, **`.crear-pedido`**, **`.vender-control`**, `.credito`, `.descontar`, `.exceder-limite`, `.retrofechar`, `.anular`, `.anular-turno-cerrado`, `.descargar-pendientes` |
| DTE (S-14) | `ventas-y-caja.dte.transcribir`, `.verificar` |
| Controles (S-23) | `ventas-y-caja.controles.configurar` |
| Auditoría (S-06) | `ventas-y-caja.auditoria.ver` |
| Costos | `ventas-y-caja.costos.ver` |
| Pagos en caja | `ventas-y-caja.pagos.recibir`, `.anular`, `.anular-turno-cerrado` |
| Regularización | `ventas-y-caja.regularizaciones.ver`, `.crear`, `.anular` |
| Reportes | `ventas-y-caja.reportes.ver`, **`.ver-control`**, `.ver-faltantes-por-persona` (S-26), `.exportar` |
| Recetas | `produccion.recetas.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Órdenes | `produccion.ordenes.ver`, `.crear`, `.terminar`, `.anular` |
| Costos y reportes | `produccion.costos.ver`, `produccion.reportes.ver`, `.exportar` |

- `recursosConAlcance`: `ventas-y-caja.cajas` (`ALCANCE_DE_CAJAS`, `.ver-todas`, `.asignar`).
- Un permiso propio de costos porque el módulo no puede depender de que `inventarios.costos.ver` signifique lo mismo: sin él, los DTO **no** traen costo ni margen.
- **`reportes.ver-control` no se puede quitar para ocultar**: las ventas de control siguen en todos los totales. Sirve para dar el detalle a un contador externo sin darle más.
- **Contador externo y RLS por caja (S-12):** `reportes.ver-control` no abre cajas por sí solo. Para ver la conciliación completa necesita `cajas.ver-todas`; sin él, sale marcada **PARCIAL**.
- Un rol «Cajero» de fábrica no se crea: PLAN §3.5 no depende de tipos de rol.

### 14.2 Auditoría (en la unidad de trabajo; `core.auditoria` solo se agrega)

| Caso de uso | `recurso` | `accion` | `anterior` |
|---|---|---|---|
| Inactivar, reactivar, eliminar catálogos | `ventas-y-caja.<plural>`, `produccion.recetas` | `inactivar` / `reactivar` / `eliminar` | DTO |
| **Crear** o cambiar una forma: FEL, crédito, título, prefijo, cajas, usuarios (S-07) | `ventas-y-caja.formas` | `configurar` | Antes y después |
| **Cambiar precio** de producto o precio del día (S-07, S-09) | `ventas-y-caja.productos` / `.menus` | `corregir` | Antes y después |
| **Cambiar controles** de §14.4 (S-23) | `ventas-y-caja.controles` | `configurar` | Antes y después |
| **Cambiar el NIT** (S-04) | `empresas.empresas` | `corregir` | Valor anterior, nuevo y motivo |
| Autorización de segunda persona, usada o fallida (S-11) | `ventas-y-caja.autorizaciones` | `autorizar` | Acción, monto, quién pide y quién autoriza |
| Entregar con cambio de motivo (CV-4) | `ventas-y-caja.ventas` | `corregir` | Motivo anterior y nuevo |
| Registrar con otra fecha (S-24) | `ventas-y-caja.ventas` | `ajustar` | Fecha real y fecha registrada |
| Anular venta o devolución | `ventas-y-caja.ventas` | `anular` | DTO con líneas, pagos y foto |
| Reimprimir comprobante o recibo | `ventas-y-caja.ventas` | `reimprimir` | Número y usuario |
| Descuento sobre el tope | `ventas-y-caja.ventas` | `ajustar` | Precio antes y quién |
| Exceder el límite de crédito | `ventas-y-caja.ventas` | `ajustar` | Límite, saldo y monto |
| Regularizar y anularla | `ventas-y-caja.regularizaciones` | `corregir` / `anular` | Ventas y cargos antes |
| Cerrar y reabrir turno | `ventas-y-caja.turnos` | `cerrar` / `reabrir` | Foto de cierre; motivo |
| Anular arqueo o movimiento de caja | `ventas-y-caja.arqueos` / `.movimientos` | `anular` | DTO |
| Cambiar acceso a una caja | `ventas-y-caja.cajas` | `asignar` / `quitar` | Usuario y caja |
| Publicar versión de receta; anular orden | `produccion.recetas` / `.ordenes` | `corregir` / `anular` | DTO |
| Sustituir cargos (cartera) | `cuentas-por-cobrar.documentos` | `corregir` | Cargos y aplicaciones antes |

**Datos personales en auditoría permanente (S-26):** se guarda el **id** del cliente y su identificador, sin dirección, teléfono ni correo.

**Quién la lee (S-06):** pantalla «Auditoría de Ventas», con `ventas-y-caja.auditoria.ver`, filtros por usuario, caja, acción y fechas. La consulta
**filtra siempre `empresa_id` de la sesión**, porque la política de `core.auditoria` solo limita por cuenta (§1.16), y se apoya en un índice nuevo (A-12). Quien
no tiene `cajas.ver-todas` solo ve lo de sus cajas, con la marca PARCIAL.

### 14.3 Errores nuevos (código propio, familias del core)

`forma_no_permitida`, `forma_inactiva`, `forma_con_ventas`, `forma_formal_sin_libro`, `dte_no_corresponde_al_regimen`, `motivo_de_control_obligatorio`, `autorizacion_externa_obligatoria`, `titulo_no_permitido`, `turno_no_abierto`,
`turno_ya_abierto`, `turno_con_arqueo_pendiente`, `solo_se_reabre_el_ultimo_turno`, `venta_repetida`, `venta_sin_precio`, `venta_con_abonos`, `venta_regularizada`, `venta_no_entregada`, `credito_sin_cliente`, `credito_no_disponible`,
`limite_de_credito_excedido`, `descuento_sin_permiso`, `pago_no_cuadra`, `regularizacion_no_cuadra`, `regularizacion_de_clientes_distintos`, `usuario_sin_bodega_de_la_caja`, `requiere_libro_de_compras`, `requiere_produccion`,
`producto_sin_concepto`, `cobro_de_caja`, `receta_circular`, `version_en_uso`, `orden_no_abierta`, `linea_sin_precio`, `combo_sin_reparto`, `cf_sobre_el_limite`,
`consolidacion_no_permitida`, `regularizacion_anterior_a_inscripcion`, `motivo_no_corresponde_a_la_entrega`, `mercaderia_sin_definir`, `clave_de_idempotencia_reutilizada`,
`autorizacion_requerida`, `autorizacion_invalida`, `autoanulacion_no_permitida`, `medio_de_devolucion_no_permitido`, `movimiento_sin_comprobante`, `movimiento_ya_confirmado`,
`dte_ya_usado`, `dte_ya_en_el_libro`, `regularizacion_de_cajas_distintas`, `requiere_cuentas_por_cobrar`, `anulacion_solo_desde_el_origen`, `descuento_sobre_el_maximo`.

### 14.4 Configuración (solo `instalacion` y `empresa`)

| Clave | Nivel | Por omisión | Para qué |
|---|---|---|---|
| `ventas-y-caja.descuentos.tope_sin_permiso` | empresa | `0` | Porcentaje que cualquiera puede descontar. Zod: 0–100 |
| `ventas-y-caja.descuentos.tope_maximo` | empresa | `100` | Máximo aun con permiso (S-09). Zod: 0–100, y una línea nunca llega a total 0 |
| `ventas-y-caja.movimientos.tope_de_gasto` | empresa | `0` (VJ-P13) | Sobre este monto, comprobante y segunda persona |
| `ventas-y-caja.mostrador.minutos_de_bloqueo` | empresa | `5` | Bloqueo por inactividad. Zod: 1–60 |
| `ventas-y-caja.inventario.sin_existencia` | empresa | Según VJ-P4 | `bloquear` o `descarga_pendiente` |
| `ventas-y-caja.credito.al_exceder_limite` | empresa | Según VJ-P7 | `avisar`, `pedir_permiso` o `bloquear` |
| `ventas-y-caja.cierre.arqueo_ciego` | empresa | `segun_usuarios` (VJ-P16) | `segun_usuarios`, `siempre` o `nunca` (§5.3) |
| `ventas-y-caja.cierre.tolerancia` | empresa | `0.00` | Diferencia sin motivo. Zod: máximo Q100 (S-23) |
| `ventas-y-caja.fel.tope_consumidor_final` | instalación | `2500` | §3.5 paso 5 (CV-3) |
| `ventas-y-caja.control.techo_pequeno_contribuyente` | instalación | `500285` | Acumulado anual (CV-20) |
| `ventas-y-caja.control.tope_de_venta_menor` | instalación | `50` | Motivo `consolidar_al_cierre`: ventas menores a este monto en pequeño contribuyente (Ley del IVA art. 49) |
| `ventas-y-caja.fel.horas_de_contingencia` | instalación | `null` | **No se programa fijo** (dictamen §2.4); se llena al confirmar la Documentación Técnica FEL. Con `null`, el sistema avisa y no calcula vencimiento |
| `cuentas-por-cobrar.prescripcion.anios_de_aviso` | empresa, instalación | `2` | §6.5 |
| `cuentas-por-cobrar.saldos_iniciales.anios_maximos` | empresa, instalación | `10` | Antigüedad máxima de un saldo inicial de clientes. Zod: 1–50 (CXC-FE) |
| `libro-de-ventas.emision.anios_de_aviso` | empresa, instalación | `4` | Aviso de año improbable en un documento de venta. Zod: 1–50 (CXC-FE) |
| `produccion.recetas.incluir_mano_de_obra` | empresa | `false` | Muestra los campos de mano de obra e indirectos |
| `produccion.variaciones.umbral_de_materialidad` | empresa, instalación | Lo fija el contador antes de REC-4 | §8.5 |

**Quién cambia las claves de empresa (S-23):** `configuracion.gestionar` es solo de superacceso y `EstablecerValor` no audita. Ventas sigue el precedente de
`GuardarAjustesDelAviso`: una ruta propia con `ventas-y-caja.controles.configurar`, que audita `configurar` con antes y después. Las claves de instalación siguen siendo de soporte.

## 15. Reportes y Excel

### 15.1 Reportes (sección Reportes: imprimir y exportar)

| Módulo | Reporte | Contenido |
|---|---|---|
| Ventas | **Ventas del período** | Por día, forma, clase, caja, vendedor; filtro **formal / control / todas** |
| Ventas | **Ventas de control** | Motivo, antigüedad, estado (pendiente, regularizada, FEL externa); no se puede apagar |
| Ventas | **Conciliación con el Libro de ventas** | §15.2 |
| Ventas | **Ventas por producto** | Cantidad, ingreso, costo y margen (con `costos.ver`) |
| Ventas | **Cierres de caja** | Por turno: esperado, contado, diferencia, por medio |
| Ventas | **Faltantes y sobrantes** | Por caja; por persona solo con `reportes.ver-faltantes-por-persona` (S-26) |
| Ventas | **Movimientos de caja** | Gastos, retiros, depósitos |
| Ventas | **Por descargar** y **Pedidos sin entregar** | Antigüedad |
| Ventas | **Descuentos y anulaciones** | Quién, cuánto y por qué, autoaprobadas y bajo el costo: es el control antifraude del mostrador |
| Ventas | **Efectivo en tránsito** | Depósitos y traslados sin confirmar, con antigüedad (S-02) |
| Ventas | **Recibos anulados y abonos fuera de antigüedad** | §6.3 (S-08) |
| Ventas | **Autorizaciones repetidas o sin verificar** | DTE usados dos veces o sin cruzar con la bandeja (S-14) |
| Cartera | **Antigüedad, saldos, estado de cuenta, cobros** | Los de CXC-7, con la columna «Clase» y el aviso de prescripción |
| Producción | **Costo de recetas** | Costo por porción y margen |
| Producción | **Real contra teórico** | Por orden, ingrediente y período; con las ventas al vender, contra el conteo físico |
| Producción | **Rendimiento y variaciones** | Producido contra planeado |

### 15.2 Conciliación mensual

Se cuadra **por mes de entrega y por mes del DTE** (CV-12), con la marca PARCIAL si no se ven todas las cajas (S-12):

```
Ventas registradas del mes (entregadas)
  = A. Formales aceptadas                        → en el libro
  + A2. Formales por certificar o rechazadas     → NO están en el libro: se listan
  + B. De control ya regularizadas               → en el libro, por su DTE
  + C. De control con FEL externa                → se cruza por autorización con el libro
  + D. De control pendientes                     → NO están en el libro: se listan
Informativo, fuera de la suma:
  E. Documentos del libro sin venta en Ventas    (facturas manuales o de la bandeja)
  F. Ventas anuladas del mes
  G. DTE con fecha de otro mes
  H. Pedidos sin entregar con anticipo, por antigüedad (S-13)
  I. Autorizaciones transcritas sin verificar (S-14)
  J. Períodos en que la empresa estuvo sin NIT (S-04)
```

Diferencias a la vista: montos que no coinciden, DTE externo que no aparece en el libro y regularizaciones con fecha de otro mes. **Con Libro de ventas apagado** solo se muestra el total y D, sin la palabra «diferencia».

### 15.3 Excel (según la sección del menú)

| Pantalla | Sección | Importar | Exportar |
|---|---|---|---|
| Productos | Administración | Sí: nombre, tipo, artículo por código, precio, categoría; todo o nada, ensayo, 5,000 filas | Sí |
| Medios de pago, Conceptos de caja, Cajas | Administración | Sí | Sí |
| Formas de venta | Administración | **No** (excepción, como Política de costeo en Inventarios): son pocas y llevan configuración fiscal y permisos propios | Sí |
| Recetas | Administración | Sí: una fila por ingrediente, agrupadas por receta; crea **borradores** | Sí |
| Mostrador, menú del día, turnos, arqueos, movimientos, regularizar, órdenes | Operación | No | No |
| Reportes | Reportes | No | Sí |

### 15.4 Pantallas (`cliente/src/modulos/ventas-y-caja/` y `produccion/`)

| Sección | Pantalla | Forma |
|---|---|---|
| Operación | **Mostrador** | §4.1, a pantalla completa en el celular; `usarMostrador`, lógica pura en `edicion-de-venta.ts` (totales, descuentos, vuelto, reparto del combo) con pruebas |
| Operación | **Caja** | Turno actual: abrir, totales, movimientos, arqueo, cerrar |
| Operación | **Ventas** | Lista con filtro formal / control → ficha con comprobante, pagos, entrega, anular y regularizar |
| Operación | **Recibir pago** | Cliente (búsqueda de §11.3) → qué debe → monto («a lo más viejo») → recibo(s) |
| Reportes | **Auditoría de Ventas** | §14.2 (S-06) |
| Operación | **Pedidos**, **Por descargar**, **Por certificar** | Bandejas; la última solo con formas `certificador` |
| Operación | **Menú del día** | Por fecha, copiar el de ayer |
| Administración | **Formas de venta** | Formulario en página: datos, «Factura electrónica (FEL)» con interruptor, crédito, cajas y usuarios, con la etiqueta Formal o Control y los avisos de §3.8 |
| Administración | **Productos**, **Cajas**, **Medios de pago**, **Conceptos de caja** | Catálogos con Excel |
| Reportes | §15.1 | Imprimir y exportar |
| Producción, Operación | **Órdenes de producción** | Abrir → consumo real → terminar, usable en el celular |
| Producción, Administración | **Recetas** | Lista → ficha con versiones, ingredientes, sustitutos y costo por porción |

`v-permiso` y `sesion` solo ocultan; el servidor valida. Toda opción que requiera otro módulo (crédito, FEL, depósito, receta) se oculta si no está activo.

### 15.5 API (todas con `proteger({ permiso })`; dinero como texto)

| Método y ruta | Permiso |
|---|---|
| `GET/POST /ventas-y-caja/formas`, `PUT …/:id`, `POST …/:id/inactivar` y `/reactivar`, `DELETE …/:id`, `GET …/exportar` | `formas.*` (`.configurar-control` si queda sin FEL y la empresa está inscrita, §3.9) |
| CRUD de `/productos`, `/medios-de-pago`, `/conceptos-de-caja`, `/cajas`, `/menus`, con Excel | Los de cada recurso; accesos con `cajas.asignar` |
| `GET /ventas-y-caja/mostrador/:cajaId` (formas, productos, menú, turno) | `ventas.crear` |
| `GET /ventas-y-caja/mostrador/:cajaId/clientes?q=` y `…/clientes/:id/saldo` (§11.3, con límite de solicitudes) | `ventas.crear` o `pagos.recibir` |
| `POST /ventas-y-caja/autorizaciones` (§4.8, con límite de intentos) | La sesión de quien pide; se valida el permiso de quien autoriza |
| `GET/PUT /ventas-y-caja/controles` | `controles.configurar` |
| `GET /ventas-y-caja/auditoria` | `auditoria.ver` |
| `POST /ventas-y-caja/movimientos/:id/confirmar` y `/rechazar` | `movimientos.confirmar`, o el responsable del turno destino |
| `POST /ventas-y-caja/dte/:autorizacion/verificar` | `dte.verificar` |
| `GET/POST /ventas-y-caja/ventas`, `GET …/:id`, `GET …/:id/comprobante`, `POST …/:id/entregar`, `POST …/:id/anular` | `ventas.*` |
| `POST /ventas-y-caja/ventas/descargar-pendientes` | `ventas.descargar-pendientes` |
| `POST /ventas-y-caja/pagos`, `POST …/:id/anular` | `pagos.*` |
| `GET/POST /ventas-y-caja/turnos`, `POST …/:id/cerrar`, `/reabrir`, `GET/POST …/:id/arqueos`, `POST /ventas-y-caja/arqueos/:id/anular` | `turnos.*`, `arqueos.*` |
| `GET/POST /ventas-y-caja/movimientos`, `POST …/:id/anular`, `POST …/:id/foto` | `movimientos.*`, **según el tipo** |
| `GET/POST /ventas-y-caja/regularizaciones`, `POST …/:id/anular` | `regularizaciones.*` |
| `GET /ventas-y-caja/reportes/<reporte>` y `…/exportar` | `reportes.*` (`.ver-control` para el detalle de control) |
| CRUD de `/produccion/recetas`, `POST …/:id/versiones`, `POST /produccion/versiones/:id/publicar`; `GET/POST /produccion/ordenes`, `POST …/:id/terminar`, `/anular`; `GET /produccion/reportes/<reporte>` | `recetas.*`, `ordenes.*`, `reportes.*` |

## 16. Integración futura con FEL

### 16.1 Puerto (Strategy + Adapter)

_Con §25.17.7, la respuesta de `emitir` y de `anular` se guarda en `cuentas_por_cobrar.certificaciones_fel`; `facturacion-fel` no escribe en este
esquema._

El módulo `facturacion-fel` (diseño aparte) registra un adaptador por certificador. Ventas conoce solo órdenes del mediador; **ningún nombre de certificador aparece en Ventas**:

| Orden | Responde |
|---|---|
| `facturacion-fel.emitir` | `{ estado, autorizacion?, serie?, numero?, fecha?, motivoDeRechazo? }` |
| `facturacion-fel.consultar` | El estado por `ventaId` (idempotencia) |
| `facturacion-fel.anular` | Transacción firmada (Res. SAT-DSI-1793-2026, art. 9) |

Credenciales cifradas con `CLAVE_SECRETOS`, XML conservado durante la prescripción (art. 24) y revisión de `seguridad`: son de ese módulo.

### 16.2 Nunca una llamada externa dentro de la transacción

Una llamada al certificador tarda segundos y puede fallar. Mantener abierta la transacción dejaría bloqueado el kardex. Por eso:

1. **Transacción 1**: la venta queda `por_certificar`, con inventario y caja.
2. **Fuera de la transacción**: se llama al adaptador con el `ventaId` como **clave idempotente**. Si se corta, se consulta antes de reintentar: nunca dos DTE.
3. **Transacción 2**: con la respuesta. Solo `aceptado` registra en el Libro y crea la cartera formal. `rechazado` queda en la bandeja «Por certificar», para corregir o anular. Hasta entonces **no se imprime nada que parezca factura**.

**Transcrito no prueba aceptación (CV-19):** se muestra **«Sin verificar con la SAT»** hasta cruzarlo con la bandeja de DTE emitidos (§9.11).

`certificado` **no es estado final**: el DTE solo vale si la SAT lo acepta (art. 7, M). La **contingencia** (`en_contingencia`) guarda la prueba de la falla (arts. 2 lit. g y 5); su plazo es configuración (§14.4).

## 17. Integración futura con Contabilidad

Contabilidad escucha los eventos de §13.3 con el mecanismo CT-0 (registro de eventos). Roles nuevos en su catálogo: `ingresos_por_ventas` (por concepto o tipo de producto), `costo_de_ventas` (tipo de inventario), `clientes` (ya previsto con la cartera),
`anticipos_de_clientes`, **`iva_pendiente_de_documentar`** (pasivo), **`ventas_por_certificar`** (transitoria), `caja_de_ventas` (por caja), `faltantes_de_caja`, `sobrantes_de_caja`, `variacion_de_produccion`, `consumo_sin_concepto`, `produccion_absorbida`.

**Una sola fuente por cada parte (CV-1).** `libro-de-ventas.documento_registrado` ya asienta Clientes o Caja contra Ventas + IVA débito (§10.3 de la cartera):

| Parte | Venta de control | Venta formal | Regularización |
|---|---|---|---|
| Ingreso | Ventas | **Libro** | No se mueve |
| IVA | Ventas (pendiente) | **Libro** (débito) | **Solo** IVA pendiente → IVA débito |
| Caja o Clientes | Ventas | **Libro** | No se mueve |
| Costo | Inventarios (CT-INV) | Inventarios (CT-INV) | No se mueve |

| Hecho | Debe | Haber |
|---|---|---|
| Control **entregada**, bienes, régimen con débito | Caja o Clientes | Ingresos por `gravado ÷ 1.12` + exento + **IVA pendiente** por `gravado ÷ 1.12 × 0.12` (solo sobre lo gravado, CV-5) |
| Control, **servicios**, régimen con débito (CV-16) | Caja o Clientes | Al contado, como bienes. **A crédito**, con la cuenta `iva_no_exigible_de_servicios` (§24.8-H, P-4) |
| Control, **todo régimen distinto de `general`** y empresa no inscrita (§24.8-H) | Caja o Clientes | Ingresos por el total |
| Control, **régimen desconocido** (CV-16) | Caja o Clientes | Ingresos por el total, con **alerta** de revisión; se corrige al registrar el régimen |
| Formal aceptada | La hace `documento_registrado` | (no se duplica) |
| **Formal por certificar** (CV-16) | Caja | Ventas por certificar; al aceptarse, se cancela contra el asiento del Libro |
| Regularizar (evento con `origenDeRegularizacion`) | IVA pendiente | IVA débito |
| Costo, al entregar | Costo de ventas | Inventario |
| Pedido con anticipo | Caja | Anticipos de clientes |
| **Entregar con anticipo** (CV-16) | Anticipos de clientes | Clientes |
| Faltante / sobrante | Faltantes / Caja | Caja / Sobrantes |
| Orden terminada | Inventario (terminado) | Inventario (insumos) + Producción absorbida |

**Pruebas obligatorias:** una venta formal y una regularización producen **un solo** ingreso, un solo IVA y una sola entrada de caja o clientes. El importe de la venta y del IVA nunca sale de dos eventos.

## 18. Adendas a los diseños aprobados

| # | Diseño | Qué cambia | Contradice lo programado | Antes de |
|---|---|---|---|---|
| A-1 | Core | `usaTablasDe` (§2.3) | No: campo opcional | VCJ-0b |
| A-2 | `diseno-cuentas-por-cobrar-y-ventas.md` §0, §6, §8 | `dependeDe: ['terceros']`, `usaTablasDe: ['libro-de-ventas', 'bancos']`; tablas de §12 de este diseño; formas de cobro según módulos activos | No: **CXC-1 no se ha programado** | **CXC-1** |
| A-3 | Mismo, §10.1 | `sustituyeCargos` opcional en `DocumentoDeVentaParaDestino`; orden `libro-de-ventas.registrar_documento` | No: se suma a LV-2 sin cambiar nada | VCJ-9 |
| A-4 | `diseno-inventarios.md` §0, INV-A1 | `dependeDe: []`; §7.2. **Cambia una respuesta del usuario (INV-A1)**, que él mismo pidió al decir que un negocio informal debe funcionar sin libros | No: sin migración de datos | VCJ-0b |
| A-5 | Mismo, §3.6, §3.7, §9 | Clases, destino `consumo_interno`, causa `compra_sin_factura`, columnas de origen, proveedor libre y foto | No: solo agrega valores. **Coordinar** con INV-6 a INV-8, en curso (mismo `check`) | VCJ-0b, VCJ-3 y VCJ-5, cada uno lo suyo |
| A-6 | Mismo, §6.8 | `ReglaDeIva` de §7.5 | No: es INV-9, sin programar | **INV-9** |
| A-7 | Normativa FEL | Nota en `HOJA-DE-RUTA.md`: la Res. SAT-DSI-1793-2026 sustituyó al Acuerdo 13-2018. Los dos dictámenes históricos no se editan | No | `facturacion-fel` |
| A-8 | Mismo diseño de ventas, §7.4 | Al importar la bandeja: un DTE **transcrito desde Ventas** se liga al documento existente y pasa a `verificado`, en vez de dar `documento_repetido`. Si la autorización está en una **venta de control** (`fel_externa`), no crea documento y remite a `RegularizarVentas` (CV-2). Orden `buscar_autorizacion` | No | LV-4 |
| A-9 | Core y Bancos | Únicos `core.empresas (id, cuenta_id)`, `core.archivos (id, empresa_id)`, `bancos.movimientos (id, empresa_id)` (§1.17). Una migración por módulo | No: solo agrega | VCJ-1 |
| A-10 | `empresas` | Auditar todo cambio de NIT; permiso `empresas.nit.corregir` y motivo para quitarlo o reemplazarlo (§3.9) | **Sí, en conducta**: hoy lo hace `empresas.editar` sin rastro | VCJ-1 |
| A-11 | Core, privilegios | Clasificar las tablas de `ventas_y_caja` en `RESTRICCIONES_DE_PRIVILEGIOS` y extender su prueba y su TSDoc (§9.0). El migrador no cambia | No | VCJ-2 |
| A-12 | Core, auditoría | Índice `(empresa_id, recurso, creado_en)` en `core.auditoria` (§14.2) | No | VCJ-7 |
| A-13 | Core, identidad | Puerto para verificar la contraseña de otro usuario **sin abrir sesión**, con límite de intentos (§4.8) | No | VCJ-4 |
| A-14 | Inventarios, Libro, Cartera | Un documento con origen en otro módulo solo se anula por la orden de ese origen, aunque el módulo esté apagado (§12, S-21). Excepciones: «Reflejar anulación de la SAT» y el ajuste o la salida especial de una venta anulada (VCJ-4j) | No | VCJ-3 (**hecho**, Inventarios) y VCJ-8 |
| A-15 | `diseno-inventarios.md`, motor de costeo | `devolucion_de_venta` sigue el costo recalculado de su salida (§7.1, CV-7) | No: clase nueva | VCJ-3 (**hecho**) |

## 19. Convivencia y riesgos

| # | Riesgo | Qué se hace |
|---|---|---|
| R-1 | Mover ventas a control para no facturar | No se impide; se deja **a la vista**: motivo, reporte, conciliación, permisos propios, auditoría permanente, IVA pendiente en Contabilidad. El sistema no ofrece ninguna forma de ocultarlas |
| R-2 | Un comprobante que parezca factura (CT art. 85) | Leyenda y prohibiciones fijas en código; título validado; sin NIT ni IVA |
| R-3 | Doble deuda al regularizar | Traslado en una transacción, prueba de saldo igual a cualquier corte |
| R-4 | Doble DTE por reintento | Clave idempotente y consulta antes de reintentar |
| R-5 | Doble venta por mala señal | `clave_de_idempotencia` |
| R-6 | Doble partida de lo formal | §17 y su prueba |
| R-7 | Bloqueos en hora pico | Candados por artículo (ya existen), en orden de id; **la transacción de venta no llama a servicios externos**. Prueba de carga: 20 ventas simultáneas del mismo artículo |
| R-8 | Recálculo pesado por descargas con fecha anterior | Se procesan por artículo, en tandas, con aviso de cuántas salidas recalculará |
| R-9 | Volumen | Una caseta con 150 ventas al día = 55,000 ventas y unas 165,000 líneas al año por empresa. Índices por `(empresa_id, fecha)`; reportes por rango; turno con foto de totales |
| R-10 | Cajero sin acceso a la bodega | Aviso al asignar y error claro al vender (§9.1) |
| R-11 | Costos a la vista del cajero | Permiso propio; el DTO no los trae |
| R-12 | Función o módulo apagado con datos | Las tablas y los saldos quedan siempre. La **cartera** no se apaga con saldos (`cartera_con_saldos`); apagar el **crédito** no afecta lo ya prestado. Soporte no puede desactivar el módulo completo con ventas por descargar; sin ellas, los saldos se conservan y vuelven al reactivarlo (S-21). Detalle en §24.3 |
| R-13 | Teórico que nunca se compara con lo real (al vender) | Reporte de real contra teórico con los conteos; aviso si pasan N días sin conteo de los ingredientes |
| R-14 | Reimpresión usada para engañar | Dice «Reimpresión» y queda en auditoría |
| R-15 | Recursos de auditoría permanente | Declarados en las migraciones de cada módulo |
| R-16 | Cajero anula, se queda el dinero y la existencia sube (S-01) | Segunda persona, «¿volvió la mercadería?» y reporte de autoaprobadas |
| R-17 | Faltante tapado con gasto o depósito inventado (S-02) | Permiso por tipo, tope, comprobante, efectivo en tránsito |
| R-18 | Una consulta vacía por RLS se lee como «todas las cajas» (S-05) | Alcance explícito en la forma; prueba con dos cajeros |
| R-19 | La pantalla de auditoría muestra otra empresa de la cuenta (§1.16) | Filtro obligatorio por `empresa_id`, con prueba de dos empresas en una cuenta |
| R-20 | Doble ingreso, IVA o deuda (CV-1, CV-2) | Una fuente por parte (§17), `dte_de_ventas`, pruebas obligatorias |
| R-21 | La autorización con contraseña es lenta en hora pico | Solo aparece en excepciones. Si estorba en la práctica, se evalúa un PIN con diseño de `seguridad` (§23) |

## 20. Pasos (un commit cada uno; servidor y cliente por separado, con pruebas)

_**La tabla vigente de VCJ-\* y CXC-\* está en §24.5.** Esta se conserva por trazabilidad; de ella siguen vigentes los pasos `REC-*` (REC-5 depende de VCJ-4i)._

**Se puede empezar sin esperar a Cuentas por cobrar:** VCJ-0a a VCJ-7 y todo REC. Solo el crédito (VCJ-8) y lo que viene después esperan a CXC-3b.

**Tras la validación:** VCJ-0a, VCJ-0b y VCJ-0c no cambian y no esperan ninguna respuesta de fondo. Lo demás se programa **ya con las correcciones de este documento**, una vez respondida §21.

| Paso | Qué | Quién | Depende de | Espera del usuario |
|---|---|---|---|---|
| **VCJ-0a** | **Hecho (2026-11-23).** Core: `usaTablasDe` en la definición, migrador, verificación y prueba de llaves; pruebas de orden y de activación | backend | — | — |
| **VCJ-0b** | Inventarios sin `dependeDe`: rutas de recepción con `requiere_libro_de_compras`, destino `consumo_interno` y su migración, prueba de punta a punta con el libro apagado | backend | VCJ-0a, INV-8 unido | VJ-P3 no bloquea |
| VCJ-0c | Cliente de Inventarios con el libro apagado (ocultar bandeja y concepto, destino nuevo) | frontend | VCJ-0b, INV-5c | — |
| **VCJ-0d** | **Hecho (2026-11-23).** Adendas A-9 (únicos) y A-10 (NIT auditado, permiso y motivo); `inscrita` de §3.9 (regla pura en core; el lector con `usaTablasDe` lo arma VCJ-1) | backend | VCJ-0a | VJ-P3, VJ-P14 |
| **VCJ-0e** | Cliente de Empresas para A-10: campo «motivo» al quitar o reemplazar el NIT (`motivoDelNit` en el PUT, error por campo), NIT de solo lectura sin `empresas.nit.corregir`, y que el servidor ya lo exige: unir antes de publicar VCJ-0d | frontend | VCJ-0d | — |
| **VCJ-1** | Esqueleto, `0001`, configuración, formas de venta (solo control) con **alcance explícito, llave de clase, títulos de lista cerrada y validación de prefijo y nombre**, medios, conceptos, productos con combos y Excel; precios auditados; controles con permiso y auditoría; pruebas de checks | backend | VCJ-0b, VCJ-0d | VJ-P10 |
| VCJ-1c | Formas, Productos, Medios, Conceptos | frontend | VCJ-1 | — |
| **VCJ-2** | Cajas con alcance, accesos, turnos, abrir y cerrar, responsable con aceptación; privilegios (A-11); llaves `(turno, caja, empresa)`; pruebas de RLS con dos cajeros y de un solo turno abierto | backend | VCJ-1 | VJ-P8 |
| VCJ-2c | Cajas, abrir turno | frontend | VCJ-2 | — |
| **VCJ-3** | Inventarios: clases de venta, columnas de origen, órdenes de salida, devolución y anulación, idempotencia, **costo de la devolución (A-15)** y **anular solo desde el origen (A-14)**; prueba de que el motor no las toma como devolución a proveedor y prueba venta → compra anterior → devolución | backend — **hecho** (2026-12-02, migración `0023_vcj3_origen_de_ventas` de Inventarios; decisiones y pendientes en la bitácora de `PLAN.md`) | VCJ-0b | — |
| **VCJ-3b** | Core: verificar credencial sin abrir sesión (A-13); `autorizaciones_de_caja` y su caso de uso (§4.8) | backend | VCJ-2 | VJ-P12 |
| **VCJ-4** | `RegistrarVenta` de contado de control: idempotencia con hash, correlativo, precios del servidor, checks por línea, combo, motivo, foto, fechas del servidor; `AnularVenta` con segunda persona y «¿volvió?»; pruebas de concurrencia | backend | VCJ-2, VCJ-3, VCJ-3b | VJ-P1, VJ-P3, VJ-P4, VJ-P12 |
| VCJ-4c | **Mostrador** en celular, comprobante, compartir, autorización de encargado, bloqueo y cambio de usuario | frontend | VCJ-4 | — |
| **VCJ-5** | Movimientos con permiso por tipo, tope, comprobante y **efectivo en tránsito**; arqueos con ciego en la API; cierre, reabrir; compra sin factura (causa, proveedor libre, foto; revisión de `seguridad` del archivo) | backend | VCJ-4 | VJ-P13, VJ-P16 |
| VCJ-5c | Caja: movimientos, arqueo, cierre | frontend | VCJ-5 | — |
| **VCJ-6** | Menú del día; bandeja «Por descargar» **con sus tres salidas** y la pregunta al cierre de Inventarios | backend + frontend | VCJ-4, INV-8 | VJ-P4 |
| **VCJ-7** | Reportes de ventas, caja y ventas de control, con marca PARCIAL y total excluido; **Auditoría de Ventas** con índice (A-12) y filtro por empresa | backend + frontend | VCJ-5 | VJ-P15 |
| **CXC-A** | Adenda A-2 **dentro** de CXC-1 a CXC-3 (dependencias, origen `venta_de_control`, forma `caja`, recibo de pago, `sustituido`); se llama **CXC-3b** lo que completa cobro en caja y recibo | backend | CXC-1 a CXC-3 | — |
| **VCJ-8** | Crédito y mixto, abonos en caja, recibos de pago **y su anulación por grupo**, pedidos con anticipo y entrega con cambio de motivo; búsqueda de clientes de Mostrador | backend + frontend | CXC-3b, VCJ-5 | VJ-P7, VJ-P17 |
| **VCJ-9** | Forma formal `transcrito`, `dte_de_ventas`, tope de CF, `registrar_documento`, regularización con sus reglas de agrupación y traslado de deuda; conciliación completa | backend + frontend | VCJ-8, LV-3, LV-4, CXC-4 | VJ-P2, VJ-P11 |
| **VCJ-10** | Depósito de turno con Bancos | backend + frontend | VCJ-5, VC-0b | — |
| **CXC-FE** | **Pendiente.** Fechas improbables (puntos 3 y 4 de «segunda revisión de CXC-8»): tope de antigüedad de un saldo inicial de clientes (`cuentas-por-cobrar.saldos_iniciales.anios_maximos`) y aviso en Libro de ventas (`libro-de-ventas.emision.anios_de_aviso`), con pruebas de los límites justos, del Excel y de otro valor configurado. Sin migración ni permisos. Después de la demo y antes de la primera empresa en producción. **Después:** hacer configurable el tope de los saldos iniciales de Cuentas por pagar | backend + frontend | CXC-6 | — | — |
| **VCJ-11** | Avisos de prescripción y estado de cuenta con clase | backend + frontend | VCJ-8, CXC-7 | — |
| VCJ-12 | Eventos y reglas de Contabilidad, una fuente por parte (§17); servicios por definir con el contador. **De CXC-1s:** depende también de VYC-0Lb, CXC-1n y CXC-1d; el cobro anterior al ingreso entra como saldo a favor y pasa a Clientes en la fecha de la aplicación; anular lo cobrado son dos asientos de la misma fecha; un documento sin filas de anulación pero con bajas no está «Por clasificar»; la fecha si la SAT anuló antes la define con `contador-guatemala`. De la segunda revisión (2026-12-23): `contador-guatemala` define la contrapartida de la retención entre la fecha del cobro y la del ingreso; la reversa de una aplicación no queda antes que la aplicación; decidir si al cierre se avisa y se presenta neto por cliente el saldo que está a la vez en Clientes y a favor | backend | VCJ-9, CT-3 | Contador (§22) |
| VCJ-13 | Trabajadores (autorización como documento protegido, marca) | backend + frontend | VCJ-8 | VJ-P6 |
| VCJ-14 | Devolución parcial | backend + frontend | VCJ-9 | — |
| VCJ-15 | Reconocimiento de deuda imprimible; intereses (si VJ-P5 = a) | backend + frontend | VCJ-8 | VJ-P5 |
| VCJ-16 | (Después) Destino `ventas-y-caja` en Libro de compras para gastos de caja con factura | backend + frontend | VCJ-5 | — |
| VCJ-17 | (Después) Forma con `certificador` y bandeja «Por certificar», cuando exista `facturacion-fel` | backend + frontend | Módulo FEL | VC-P4 (certificador) |
| VCJ-QA | Punta a punta: negocio sin NIT → venta de control → fiado → abono con recibo; empresa inscrita con las dos formas en la misma caja → regularizar con abono → conciliación | pruebas-qa | VCJ-9 | — |
| **REC-1** | Esqueleto de `produccion`, recetas, versiones, ingredientes (cantidad neta), sustitutos, costo teórico con `÷ (1 − merma)`; Excel | backend | VCJ-0b | VJ-P9 |
| REC-1c | Recetas y costo por porción | frontend | REC-1 | — |
| **REC-2** | Inventarios: clases `salida_a_produccion` y `entrada_de_produccion`, sus órdenes | backend — **hecho** (2026-12-02, migración `0024_rec2_clases_de_produccion` de Inventarios) | VCJ-3 | — |
| **REC-3** | Órdenes de producción: consumo, entrada, real contra teórico, anular | backend | REC-1, REC-2 | — |
| REC-3c | Órdenes en el celular | frontend | REC-3 | — |
| **REC-4** | Variaciones por `costo_recalculado`, con umbral de materialidad | backend | REC-3 | Umbral del contador (§22) |
| **REC-5** | Venta con receta: `consumo_para_venta`, sustitutos, anular | backend | REC-1, VCJ-4 | VJ-P9 |
| **REC-6** | Reportes: costo, real contra teórico, rendimiento | backend + frontend | REC-4, REC-5 | — |
| REC-QA | Lote de 50 desayunos → ventas → sobrantes → conteo → real contra teórico; plato al vender con sustituto | pruebas-qa | REC-6 | — |

**En paralelo:** VCJ-0a no choca con nada. REC-1 y VCJ-1 van a la par después de VCJ-0b. **Dos migraciones del mismo módulo no van en paralelo**: VCJ-3 y REC-2 tocan el mismo `check` de `inventarios.documentos`, en fila y detrás de INV-8.

## 21. Preguntas para el usuario

**La primera opción de cada pregunta es la recomendada.**

| # | Pregunta | Opciones (la primera es la recomendada) | Por qué se recomienda |
|---|---|---|---|
| **VJ-P1** | En una empresa **con NIT**, ¿cada venta de control debe decir por qué no lleva factura? | a) Sí, obligatorio (un toque); b) opcional | Es lo que hace defendible la venta de control ante la SAT. Un negocio no inscrito nunca lo ve |
| **VJ-P2** | Todavía no existe la emisión FEL desde Arrancar. ¿Qué hacen las formas formales mientras tanto? | a) **Transcribir**: emite el DTE en su certificador, escribe aquí la autorización, entra al Libro y queda «sin verificar» hasta cruzarlo con la bandeja; b) esperar al módulo FEL y usar solo control; c) programar primero el módulo FEL | Da ventas formales ya, y el adaptador se suma después sin cambiar tablas |
| **VJ-P3** | ¿Cómo sabe Arrancar que un negocio **no** está inscrito? | a) Se deduce: no tiene un NIT válido (distinto de CF) **ni** historial fiscal; b) una casilla nueva «No inscrito en la SAT» | No agrega un modo de empresa, y quitar el NIT ya no apaga las salvaguardas |
| **VJ-P4** | Si se vende **sin existencia registrada** | a) Se vende y queda «por descargar»; para cerrar el mes hay que registrar la compra real, ajustar con soporte o anular; b) bloquear la venta | El mostrador no se detiene y el inventario sigue sin negativos |
| **VJ-P5** | ¿Se cobra **interés** en el crédito informal? | a) Simple, pactado por cliente, apagado por omisión, nunca compuesto y nunca a trabajadores; b) sin interés | Lo recomienda el contador. Si nadie lo va a usar pronto, b ahorra un paso |
| **VJ-P6** | ¿**Descuento a trabajadores** en v1? | a) Solo registrar su autorización y sus pagos; b) esperar a Planilla para todo | Arrancar no descuenta del salario hasta que exista Planilla, y quien gana el mínimo no puede tener descuento |
| **VJ-P7** | Cuando un cliente **pasa su límite de crédito** en caja | a) Autoriza un encargado con su credencial; b) solo avisar; c) bloquear | Un límite que no frena no sirve, y bloquear del todo molesta con el cliente de siempre. Configurable por empresa |
| **VJ-P8** | ¿Cómo se reparte la responsabilidad del **turno**? | a) Un responsable por turno y varios pueden vender en él; b) un turno por persona en la misma caja | Es como trabaja una caseta o tienda. La b exige contar el dinero en cada cambio de persona. Ser responsable **no autoriza descontarle** un faltante |
| **VJ-P9** | ¿Qué **producción** entra en v1? | a) Por lote y al vender; b) solo por lote; c) solo al vender | Comparten recetas y solo cambia cuándo se descarga |
| **VJ-P10** | En una empresa **con NIT**, ¿quién puede crear formas **sin FEL**? | a) Solo quien tenga un permiso propio; b) cualquier administrador | Separa quién configura de quién vende |
| **VJ-P11** | ¿Se pueden pasar a FEL ventas hechas **antes de inscribirse**? | a) No desde el flujo normal: se remite al contador; b) sí, con aviso | Un DTE de hoy no documenta bien una operación anterior a la inscripción; el contador lo define caso por caso |
| **VJ-P12** | ¿Quién puede **anular** una venta o un recibo? | a) En efectivo, siempre otra persona si existe otro usuario con el permiso; en negocio de una persona se permite y queda marcado; b) otra persona solo sobre un monto; c) quien tenga el permiso, aunque sea su propia venta | Anular la venta propia es la forma más simple de quedarse con el efectivo sin que la caja descuadre |
| **VJ-P13** | ¿Qué tope sin aprobación tienen **gastos y retiros**? | a) Retiros: Q0, siempre con segunda persona; gastos: el tope que fije cada empresa, Q0 hasta que lo configure; b) un mismo tope para ambos; c) sin tope | Un retiro no tiene comprobante externo; el gasto sí puede tenerlo, y cada negocio maneja montos distintos |
| **VJ-P14** | ¿Se puede **quitar o cambiar el NIT** con ventas ya hechas? | a) Sí, con permiso propio y motivo, auditado, y las salvaguardas siguen; b) bloquearlo | Permite corregir errores de captura sin abrir una forma de apagar los controles |
| **VJ-P15** | ¿El **dueño de la cuenta** puede ver la auditoría de Ventas? | a) Sí, con permiso propio; b) solo soporte | Sin esto, reimpresiones, anulaciones y cambios de acceso quedan registrados pero nadie del negocio los ve |
| **VJ-P16** | ¿**Arqueo ciego** por omisión? | a) Encendido cuando varias personas usan la caja; b) apagado, que cada empresa lo encienda | Es el control más barato contra faltantes, y en un negocio de una persona no estorba |
| **VJ-P17** | ¿Qué se hace con los **datos personales** de clientes de mostrador? | a) Guardar lo mínimo, conservar solo lo que exige la ley y publicar un aviso de privacidad revisado por un abogado; b) guardar lo mínimo, sin aviso por ahora | No hay una ley general vigente clara, pero sí jurisprudencia de hábeas data y una iniciativa en trámite: conviene la opinión de un abogado |

## 22. Validaciones

**Contador: «correcto con ajustes». Seguridad: «aprobado con cambios obligatorios».** Ambas revisaron el commit `3e2f0971`. Sus 20 correcciones y 27 hallazgos
quedan incorporados así. Ninguna revisión ejecutó el módulo, porque aún no existe: **cada corrección se comprueba con su prueba al programarse**.

| Corrección del contador | Dónde | Corrección del contador | Dónde |
|---|---|---|---|
| CV-1 Una fuente por parte | §3.7, §17 | CV-11 Inscrita y `ReglaDeIva` | §3.9, §7.5 |
| CV-2 `fel_externa` | §3.7, §9.11, A-8 | CV-12 Conciliación | §15.2 |
| CV-3 Consolidar y CF | §3.5, §3.7, §3.8 | CV-13 Prescripción | §6.4, §6.5 |
| CV-4 Pedido entregado | §4.5, §9.8 | CV-14 Costo viejo | §9.8, §9.9 |
| CV-5 Clase fiscal siempre | §3.6, §9.9, §17 | CV-15 Combo | §4.3, §9.9 |
| CV-6 Descarga imposible | §7.4 | CV-16 Partidas | §13.3, §17 |
| CV-7 Costo de la devolución | §7.1, A-15 | CV-17 Anticipos | §4.5, §4.6, §6.3 |
| CV-8 ¿Volvió la mercadería? | §11.2 | CV-18 Prefijo y nombre | §4.6, §6.3 |
| CV-9 Merma | §8.2, §8.6 | CV-19 Transcrito, entrega, crédito formal | §3.5, §11.1, §16.2 |
| CV-10 Total por línea | §4.3, §9.9 | CV-20 Techo, permiso, filtro, VJ-P8 | §3.8, §14.1, §14.4, §21 |

| Hallazgo | Dónde | Hallazgo | Dónde | Hallazgo | Dónde |
|---|---|---|---|---|---|
| S-01 | §4.8, §11.2 | S-10 | §11.2 | S-19 | §5.1, §9.5 |
| S-02 | §5.5, §5.6, §9.7 | S-11 | §4.8, §9.0, A-13 | S-20 | §4.7, §9.8 |
| S-03 | §3.4, §9.0, A-11 | S-12 | §3.8, §14.1, §15.2 | S-21 | §11.2, §12, A-14 |
| S-04 | §3.9, §14.2, A-10 | S-13 | §4.5, §15.2 | S-22 | §4.6 |
| S-05 | §3.3, §9.3 | S-14 | §9.11, §14.1, §15.1 | S-23 | §14.1, §14.4 |
| S-06 | §14.2, §15.4, A-12 | S-15 | §9, §9.0, §9.6 | S-24 | §4.7, §7.3, §7.4 |
| S-07 | §3.4, §9.12, §14.2 | S-16 | §12 | S-25 | §9.0, A-9 |
| S-08 | §6.3, §11.3 | S-17 | §11.3, §15.5 | S-26 | §4.6, §14.1, §14.2, §15.1 |
| S-09 | §4.3, §9.4, §9.9 | S-18 | §5.3 | S-27 | §3.8, §9.6, §9.9 |

**Dos ajustes del arquitecto a lo que propuso seguridad:**

- **S-03:** no se agrega el disparador de columnas, porque el privilegio por columna ya lo impide en la base y un segundo mecanismo se desincronizaría.
- **S-25:** las columnas de usuario **no** llevan llave a `core.empresa_usuarios` (§1.18); se validan al escribir.

**Sigue pendiente con `contador-guatemala`:**

| # | Punto | Antes de |
|---|---|---|
| P-1 | Texto oficial de la Res. SAT-DSI-1793-2026: **plazo de contingencia**. No se programa ningún plazo fijo | VCJ-17 |
| P-2 | CT arts. 85, 86 y 94 tras el Decreto 31-2024, C. Penal art. 358 B, C. de Trabajo arts. 62, 96 y 99, Ley del IVA arts. 2 y 34. **Ningún monto de multa se muestra en pantalla** | VCJ-1c (textos) |
| P-3 | Valor por omisión del umbral de materialidad de producción (§8.5) | REC-4 |
| P-4 | Partida de una venta de control de **servicios** a crédito: cómo nace el IVA pendiente al cobrar (§17) | VCJ-12 |
| P-5 | Confirmar el techo de Q500,285 y los topes de Q50 y Q2,500 contra texto oficial: el contador los citó de copias o de firmas que los mencionan | VCJ-4 |
| P-6 | **Anulación de una FEL a consumidor final** (de CT-ORI-g, 2026-12-23): confirmar si solo se puede anular el mismo día o el siguiente. Hoy solo lo dicen dos fuentes de terceros que no se pudieron abrir. Si se confirma, el plazo va como parámetro con vigencia | Programar la anulación de una venta con FEL |

## 23. Pendientes que este diseño deja anotados

- Módulo `facturacion-fel` (diseño aparte): adaptadores, credenciales, XML, contingencia y la Res. SAT-DSI-1793-2026.
- Mesas, comandas y pantalla de cocina; listas de precios por cliente; promociones automáticas.
- Destino `ventas-y-caja` en Libro de compras (VCJ-16).
- Descuento en Planilla, y el trato de la **comida gratis a trabajadores** (dictamen §5, abierto: prestación o transferencia gratuita).
- Tarjeta (POS) en caja con su retención: se une a CXC-5t cuando alguien la use (VC-P27).
- Multimoneda en mostrador (hoy solo quetzales).
- PIN de encargado en vez de contraseña, si la autorización estorba en la práctica (R-21), con diseño de `seguridad`.
- Política de retención de datos de clientes y aviso de privacidad, según VJ-P17 y la opinión de un abogado.
- `docs/PLAN.md` §6 y `docs/HOJA-DE-RUTA.md`: anotar este diseño y sus adendas cuando el usuario lo apruebe.

## Respuestas del usuario (2026-11-23)

Regla del módulo, dicha por el usuario: «formas de ventas: si la forma tiene configuración FEL, es formal la venta; si no, es solo
para control y es informal; puedo tener ambas a la vez». No hay módulo Caseta.

El usuario aceptó la **opción recomendada (a) de VJ-P1 a VJ-P17**:

- **VJ-P2:** transcribir la autorización del DTE hasta que exista la emisión FEL.
- **Mostrador:** VJ-P4, VJ-P7, VJ-P8, VJ-P9 y VJ-P16.
- **Controles:** VJ-P10, VJ-P12, VJ-P13, VJ-P14 y VJ-P15.
- **Fiscal y crédito:** VJ-P1, VJ-P3, VJ-P5, VJ-P6, VJ-P11 y VJ-P17.

Antes de VCJ-4 sigue pendiente confirmar contra texto oficial las citas de IVA (Q50, Q2,500) y el techo de Q500,285. No se programa
ningún plazo de contingencia ni monto de multa mientras no se lea la Res. SAT-DSI-1793-2026. El aviso de privacidad lo revisa un
abogado antes de publicarse.

## 24. Adenda: módulo único «Ventas y cobros» (2026-11-23)

_Decisión del usuario, que no se reabre: Ventas/Caja y Cuentas por cobrar son **un solo módulo**, con formas de venta, caja, crédito, cartera y
recibos. **Inventarios es opcional** para él: una empresa de servicios que solo factura y cobra no debe necesitarlo. Caja y crédito se usan según
configuración y permisos. Libro de ventas sigue aparte por ser fiscal, y Producción sigue aparte y depende de Inventarios._

**Esta sección manda sobre el resto del documento** y sobre `diseno-cuentas-por-cobrar-y-ventas.md` donde se contradigan; dentro de ella, **§24.8 (revisión del contador y de seguridad) manda sobre §24.1 a §24.7**, y **§24.10 (revisiones del 2026-11-24) manda sobre §24.8**. Verificado contra `main`
(`48b8dad9`), `integracion` (`9c8c4440`), la rama de VCJ-0d (`worktree-wf_05a0b7b8-de7-3`) y las ramas de la tanda 9.

### 24.1 Clave, esquema y dependencias

**Dónde está escrita hoy la clave `cuentas-por-cobrar`:**

| Lugar | Estado | Tipo de dato |
|---|---|---|
| `libro_de_ventas.documentos_destino_valido` (migración `0002_lv2`, y su snapshot) | Ramas `-77` y `-111` | **`check` en una migración** |
| `DestinoDeDocumentoDeVenta`, `DESTINOS_DE_DOCUMENTO`, orden `cuentas-por-cobrar.recibir_documento`, doble de pruebas | Ramas `-77` y `-111` | Contrato entre módulos |
| `MODULO_CUENTAS_POR_COBRAR`, conceptos reservados, nota marcada | Ramas `-6` y `-61` (VC-0b) | Quedará en `bancos.movimientos.modulo_de_origen` |
| `origen-y-causa.ts` (nombre visible) y un comentario de `terceros.contratos.ts` | `main` | Texto |

La clave `ventas-y-caja` **no aparece en ningún código** (solo en documentos). `cuentas_por_cobrar` en Contabilidad (`rubros`, `roles-de-enlace`) es un
**rubro del catálogo de cuentas**, no la clave del módulo: no se relaciona con esta decisión.

| Opción | Migraciones ya escritas | A favor | En contra |
|---|---|---|---|
| **A. Conservar `cuentas-por-cobrar`**, con nombre visible «Ventas y cobros» | **Ninguna cambia** | Cero datos que convertir; contratos y checks siguen válidos | La clave técnica dice menos de lo que hace el módulo (solo se ve en permisos y URL) |
| B. Clave nueva `ventas-y-cobros` antes de unir la tanda 9 | Reescribir `0002_lv2` y su snapshot en dos ramas ya revisadas | Nombre exacto | Rehacer y volver a probar LV-2 y VC-0b |
| C. Clave nueva y migración que cambie el `check` | Una más en Libro de ventas | Sin reescribir | Dos valores válidos a la vez o conversión de datos, por un nombre interno |
| D. Clave nueva con alias de la vieja | Ninguna | Nombre exacto | Un mecanismo de alias en el core, el mediador y Bancos para siempre |

**Decisión: A.** Queda así:

| Dato | Valor |
|---|---|
| `clave` | **`cuentas-por-cobrar`** |
| `nombre` (lo que ve el usuario) | **«Ventas y cobros»** |
| Esquema | **`cuentas_por_cobrar`**: aquí viven también las tablas de §9. **No se crea `ventas_y_caja`** |
| Carpetas | `servidor/src/modulos/cuentas-por-cobrar/`, `cliente/src/modulos/cuentas-por-cobrar/` |
| `dependeDe` | **`['terceros']`** |
| `usaTablasDe` | **`['inventarios', 'libro-de-ventas', 'libro-de-compras', 'bancos']`** |
| Generador | `npm run generar -- modulo cuentas-por-cobrar --nombre "Ventas y cobros" --icono ShoppingCart` |

| Módulo | `dependeDe` | `usaTablasDe` |
|---|---|---|
| `inventarios` | `[]` (con VCJ-0b) | `['libro-de-compras']` |
| **`cuentas-por-cobrar`** | **`['terceros']`** | **`['inventarios', 'libro-de-ventas', 'libro-de-compras', 'bancos']`** |
| `produccion` | `['inventarios']` | — |
| `libro-de-ventas` | `['libro-de-compras']` (sin cambio) | — |

- **Sin ciclos.** Libro de ventas no tiene llave hacia la cartera (`retenciones_recibidas.cobro_id` va sin llave, §5.7 de ese diseño), Inventarios guarda el
  origen sin llave y `produccion.consumos_por_venta.venta_id` también. Orden del migrador: `terceros` → `libro-de-compras` → `inventarios`, `libro-de-ventas`;
  `bancos` → `cuentas-por-cobrar`; `inventarios` → `produccion`.
- **`libro-de-compras` se declara** aunque ya llegue de forma transitiva, porque el módulo lee directamente `datos_fiscales_de_empresa` (§3.9).
- **Una empresa con FEL sigue necesitando `libro-de-ventas`** (§3.5). Sin él, el módulo funciona solo con formas de control.

**Cómo leer el resto del documento:**

| Donde dice | Se lee |
|---|---|
| Módulo, permiso, evento, correlativo, configuración o recurso de auditoría `ventas-y-caja.<x>` | `cuentas-por-cobrar.<x>` |
| Esquema `ventas_y_caja.<tabla>` | `cuentas_por_cobrar.<tabla>` (ningún nombre de tabla choca: revisadas las de §6 de cartera y §9) |
| Rutas `/ventas-y-caja/…` | `/cuentas-por-cobrar/…` |
| `ventas-y-caja.reportes.*` y `cuentas-por-cobrar.reportes.*` | **Es el único choque de claves.** Pasan a `cuentas-por-cobrar.reportes-de-ventas.*` y `cuentas-por-cobrar.reportes-de-cartera.*` |
| «Cuentas por cobrar» como módulo | «Ventas y cobros». Como función sigue siendo **la cartera** |
| Condiciones de crédito, cartera y anticipo; `requiere_cuentas_por_cobrar`; `cobro_id` en caja | Ver la tabla de §24.8-R |

### 24.2 Con Inventarios apagado

**Hay dos niveles, y el segundo era un vacío del diseño.** Los módulos se activan **por cuenta** (`core.cuenta_modulos`), pero una cuenta puede tener una empresa con
bodegas y otra de servicios. Por eso «esta empresa controla existencias» no se puede deducir de que el módulo esté activo, y **tampoco de si se ven bodegas**:
`inventarios.bodegas` tiene RLS por alcance, así que un cajero sin bodegas asignadas vería cero filas y la regla fallaría abierta (el mismo error de S-05). Se guarda
explícito:

```
controla_existencias = (módulo inventarios activo en la cuenta)
                       y (cuentas-por-cobrar.funciones.control_de_existencias de la empresa)
```

**Catálogo.** `servicio` no basta para quien vende un bien sin llevar inventario: bien y servicio tienen **distinto nacimiento del IVA** (al entregar o al percibir, §4.5 y
CV-16). Se agrega un tipo:

| `productos.tipo` | `articulo_id` | `descarga` | Con `controla_existencias` | Sin `controla_existencias` |
|---|---|---|---|---|
| `articulo` | Obligatorio | `existencia` | Se vende y descarga | **No se ofrece**; `requiere_inventarios` |
| `platillo` | Obligatorio | `existencia` o `receta` | Se vende y descarga | **No se ofrece**; `requiere_inventarios` |
| `servicio` | Nulo | `ninguna` | Se vende | Se vende |
| **`bien_sin_existencia`** (nuevo) | Nulo | `ninguna` | **No se vende** (`producto_por_vincular`; VU-P3) | Se vende, sin kardex, como **inventario periódico** (§24.8-D) |
| `combo` | Nulo | `ninguna` | Por sus componentes | Solo si todos sus componentes se pueden vender |

**Cambios de tablas** (entran en VYC-E1, antes de que exista ninguna fila):

| Tabla | Cambio |
|---|---|
| `productos.tipo` | Suma `bien_sin_existencia`. Check: `articulo_id` no nulo ⇔ `tipo in ('articulo', 'platillo')`; `descarga = 'ninguna'` en `servicio`, `combo` y `bien_sin_existencia` |
| `productos.articulo_id` | Sigue con su FK compuesta a `inventarios.articulos`: la tabla existe en toda instalación (PLAN §3.2) y queda nula |
| `cajas.bodega_id` | Pasa a **nula**. Es obligatoria en dominio solo para vender algo con `descarga <> 'ninguna'`: sin bodega, `caja_sin_bodega` |
| `lineas_de_venta` | Sin columna nueva: `tipo` y `descarga` copiados distinguen bien de servicio, y `estado_de_descarga = 'no_aplica'` |

**Lectura.** Con Inventarios apagado **no se envía ninguna orden** (`existencias_para_vender` lanzaría `ModuloNoDisponible`): el caso de uso consulta antes `controla_existencias`.
Las lecturas de `articulos` para mostrar un nombre son seguras. El costo queda nulo y el margen dice «sin costo registrado».

**Qué se oculta sin `controla_existencias`:** existencias y bodega en Mostrador, «Por descargar», selector de artículo, compra de inventario desde caja (§5.5), recetas, costo y
margen por producto. **Sigue visible** el reporte «Ventas de bienes sin descarga», que no se puede apagar.

**Apagar y encender:**

| Situación | Qué pasa |
|---|---|
| Apagar el interruptor de la empresa con líneas `pendiente` o pedidos sin entregar que descargan | Se rechaza (`existencias_con_pendientes`) hasta resolverlos |
| Apagarlo **con existencias** | Exige conteo a la fecha y segunda persona; el saldo sigue como inventario periódico (§24.8-D, VU-P7) |
| Soporte desactiva el **módulo** Inventarios | Se impide (`ModuloEnUso`) mientras alguna empresa de la cuenta tenga ventas por descargar o pedidos con mercadería sin entregar. **Nunca se marca entregado sin descargar** |
| Seguir vendiendo lo que antes llevaba existencia | Acción explícita **«Vender sin control de existencia»**: pasa los productos elegidos a `bien_sin_existencia`, con **`productos.vender-sin-control`** y auditoría `corregir` |
| Encender Inventarios después | Acción **«Vincular a un artículo»** (`bien_sin_existencia` → `articulo`), que exige `controla_existencias`. **Las ventas pasadas no se descargan**: la existencia inicial entra por saldo inicial o conteo, contra Compras o Costo del ejercicio, **nunca como ingreso** |

Son las **únicas** transiciones de `tipo` en un producto con ventas; cada línea ya guardó su copia, así que el pasado no cambia.

**Regla de que nada se descuenta dos veces, con Inventarios activo:**

1. **Una sola puerta.** Solo `RegistrarVenta` y `EntregarVenta` (y la bandeja «Por descargar») ordenan una salida. **Libro de ventas nunca toca el kardex**, ni al registrar, ni desde la
   bandeja de DTE, ni al regularizar (§3.7, paso 6).
2. **Idempotencia en la base.** El único parcial `(empresa_id, clase, modulo_de_origen, documento_de_origen_id) where estado = 'vigente'` (§7.1), con `modulo_de_origen = 'cuentas-por-cobrar'`.
3. **[corrige §7.1 y §7.4]** Con ese único y el id de la venta como origen, **una venta con una línea pendiente no podría descargarse después** (sería un segundo documento de la misma
   venta). Por eso: la descarga inicial usa como origen **la venta**, y la descarga posterior usa como origen **la línea** (`lineas_de_venta.id`), con la línea bloqueada `for update` y solo la
   transición `pendiente → hecha`.
4. **Decisión fijada al vender.** `descarga` se copia a la línea. Vincular un producto o encender Inventarios no reprocesa líneas `no_aplica`.
5. **Combo:** descargan solo los componentes; la línea padre lleva `ninguna`. **Receta:** una sola orden con todos los renglones (§8.6).
6. **Entrega única:** `EntregarVenta` exige `entrega = 'pendiente'` con la fila bloqueada.

### 24.3 Encender y apagar caja, crédito y cartera (reemplaza R-12 y las filas de §0 y §2.2)

**Por empresa**, en la tabla **`cuentas_por_cobrar.funciones_de_empresa`** y **no** como variables de configuración (§24.8-K). El cliente los recibe en la sesión, de solo lectura, para ocultar el menú; **la regla la aplica siempre el servidor**:

| Función (se lee como `cuentas-por-cobrar.funciones.<x>`) | Al crear la fila (VU-P1) | Qué enciende |
|---|---|---|
| `cuentas-por-cobrar.funciones.caja` | `false` | Cajas con turno, arqueos, movimientos de efectivo, cierre |
| `cuentas-por-cobrar.funciones.credito` | `true` | Vender con condición `credito` o `mixto`. Exige `cartera` |
| `cuentas-por-cobrar.funciones.cartera` | `true` | Recibir cargos, cobros, recibos, saldo a favor, estado de cuenta |
| `cuentas-por-cobrar.funciones.control_de_existencias` | `true` | §24.2 |

**Configuración y permisos son dos llaves distintas:** el interruptor dice si **la empresa** usa la función; el permiso, si **esa persona** puede. Se necesitan las dos. Apagar una función no
quita permisos, así que al encenderla de nuevo no hay que reasignar nada.

- Se cambian por `PUT /cuentas-por-cobrar/funciones` con **`cuentas-por-cobrar.funciones.configurar`**, con motivo, y se **auditan** (`configurar`, antes y después). Apagar caja o existencias exige segunda persona (§24.8-K).
- **Carrera:** `CambiarFunciones` toma un candado consultivo exclusivo por empresa, y **todo** caso de uso que escriba en caja, crédito, cartera o descarga pasa por el guardia `exigirFuncion`, que lo toma compartido y **después** lee la fila con la transacción en curso (§24.8-K; precedente del candado: `activos-fijos/infraestructura/persistencia/cierres.drizzle.ts`).
  `activos-fijos/infraestructura/persistencia/cierres.drizzle.ts`). Así ninguna venta a crédito entra mientras se apaga la cartera.

**Vender sin caja: la «caja directa».** Hoy `ventas.caja_id` y `turno_id` son obligatorios, y sobre `caja_id` descansan la RLS (S-15) y la idempotencia.

| Opción | A favor | En contra |
|---|---|---|
| A. `caja_id` nula | Simple a primera vista | **Rompe la RLS por caja** y el único de idempotencia (los nulos no chocan: volverían las ventas dobles) |
| **B. Una caja de sistema `directa` por empresa, sin turnos** | RLS, llaves, idempotencia y autorizaciones quedan iguales; solo `turno_id` pasa a nula | Una fila de sistema |
| C. Tabla aparte de ventas sin caja | Sin nulos | Dos juegos de ventas: contradice «un solo juego de registros» (§3.8) |

**Recomendado y adoptado: B.**

| Tabla | Cambio |
|---|---|
| `cajas` | `clase text not null default 'con_turno'`, `in ('con_turno', 'directa')`. Único parcial `(empresa_id) where clase = 'directa'`. Único `(id, empresa_id, clase)`. La crea `preparar_empresa` (§24.8-K y M), **sin semilla perezosa ni asignación al creador**. No se edita su clase ni se inactiva |
| `ventas`, `pagos_de_venta` | `turno_id` **nula**; `clase_de_caja text not null`, con FK compuesta `(caja_id, empresa_id, clase_de_caja)` a ese único. Check `(clase_de_caja = 'con_turno') = (turno_id is not null)`. Con `turno_id` nulo la FK de §9.0 no se evalúa, y es lo correcto |
| `turnos` | `clase_de_caja text not null default 'con_turno'`, check `= 'con_turno'`, misma FK: **la base impide abrir un turno en la caja directa** |
| `arqueos`, `movimientos_de_caja` | Sin cambio: siempre tienen turno |
| `cobros.forma` | Suma **`directo`**: cobro recibido sin caja ni banco, con `medio` obligatorio y sin `movimiento_id` ni referencia de caja. Permiso propio `cobros.directo`. **Medios y condiciones en §24.8-E** |

**Uso de la caja directa:**

| `funciones.caja` | Qué se puede registrar en la directa |
|---|---|
| Apagada | Contado (según VU-P2), crédito y mixto |
| Encendida | **Solo crédito sin pago** (también un pedido sin anticipo), con `ventas.vender-sin-turno`. Excepción (VCJ-8, punto 4): los pedidos de contado o mixtos que ya estaban en la directa se terminan allí. Si no, sería una salida para que el efectivo no pase por el arqueo. **El cobro `directo` en efectivo también se rechaza** (§24.8-E) |

Con la caja encendida o apagada, vender en la directa y cobrar al entregar uno de sus pedidos piden `ventas.vender-sin-turno`; entregar sin recibir dinero, no (VCJ-8, punto 26).

Anular una venta o un cobro `directo` sigue exigiendo segunda persona (§4.8), con las reglas de §24.8-M; `autorizaciones_de_caja` usa el id de la caja directa. El reporte **«Cobrado sin caja ni banco»** no se puede apagar.

**Apagar y encender:**

| Función | Al apagar | Con datos | Al encender |
|---|---|---|---|
| **Caja** | Rechaza con turno abierto (`caja_con_turno_abierto`), efectivo en tránsito (`caja_con_efectivo_en_transito`) o efectivo contado en el último cierre (`caja_con_efectivo_sin_retirar`): primero se deposita o se retira | Turnos y arqueos quedan de solo lectura en reportes | Hay que crear una caja y abrir turno |
| **Crédito** | **Siempre se puede.** Solo impide ventas nuevas a crédito (`credito_no_disponible`) | **Los saldos siguen vivos** y se siguen cobrando | Inmediato |
| **Cartera** | Rechaza con **cualquier saldo** por cobrar o a favor, incluidos anticipos de pedidos (`cartera_con_saldos`, con cuánto y de cuántos clientes). Exige apagar crédito en el mismo cambio (`credito_sin_cartera`) | Estado de cuenta, recibos y reportes quedan **de solo lectura**. Se sale de los saldos cobrando, acreditando o, **si de verdad es incobrable**, castigando con su respaldo: **nunca se borran** | Los documentos registrados mientras estuvo apagada no entran solos (R-1 de la cartera). Se revisan las notas de Bancos del período (§24.8-Q) |

**Reemplazo de R-12** (ya aplicado en §19):

> **R-12. Función o módulo apagado con datos.** Las tablas y los saldos quedan siempre. La **cartera** no se apaga con saldos (`cartera_con_saldos`); apagar el **crédito** no afecta lo ya
> prestado. Soporte no puede desactivar el módulo completo con ventas por descargar; sin ellas, los saldos se
> conservan y vuelven al reactivarlo, Libro de ventas registra sin destino y lo que dependa del módulo **falla cerrado** (S-21).

**Libro de ventas con la cartera apagada.** Hoy el destino sale de «módulo activo en la cuenta», y ya no alcanza: una empresa con el módulo activo y la cartera apagada vería cada factura como
deuda. El cambio exacto está en §24.6:

- Un documento nuevo se registra **sin destino y con su liquidación** (§24.8-B): «sin destino» ya no significa contado.
- **Anular o eliminar** un documento viejo sigue funcionando: el módulo está activo y atiende el aviso.
- Una **nota sobre una factura que pasó por la cartera siempre se registra**, y su efecto entra en la cartera como excepción, con alerta (§24.8-A). **Ningún interruptor impide registrar un hecho fiscal.**

**Combinaciones:**

| Negocio | Caja | Crédito | Cartera | Existencias | Otros módulos |
|---|---|---|---|---|---|
| Servicios: factura y cobra | No | Sí | Sí | No | `libro-de-ventas` si factura con FEL; `bancos` si deposita |
| Tienda de contado sin NIT | Sí | No | No | Sí | `inventarios` |
| Tienda que fía | Sí | Sí | Sí | Sí | `inventarios` |
| Solo cobra facturas del Libro | No | No | Sí | No | `libro-de-ventas` |
| Restaurante | Sí | Opcional | Opcional | Sí | `inventarios`, `produccion` |

### 24.4 Lo que deja de ser entre módulos

**Órdenes que pasan a ser casos de uso internos** (misma unidad de trabajo, sin mediador y sin contrato en `core/contratos`):

| Antes | Ahora |
|---|---|
| `cuentas-por-cobrar.recibir_venta_de_control` | Servicio interno `CargosDeVenta` |
| `cuentas-por-cobrar.registrar_cobro_de_caja` / `anular_cobro_de_caja` | Casos de uso internos. `AnularCobro` sigue rechazando un cobro `caja` directo (`cobro_de_caja`) |
| `cuentas-por-cobrar.anular_cargo_de_venta` | Servicio interno |
| Preguntar a `ModulosActivosDeLaCuenta` si hay cartera | Lectura de `funciones.cartera` |
| Error `requiere_cuentas_por_cobrar` | `cartera_apagada` |

**Siguen por el mediador** (son de otros módulos): `cuentas-por-cobrar.recibir_documento`, las órdenes a `libro-de-ventas`, `inventarios`, `produccion` y `bancos`. **Nueva:**
`cuentas-por-cobrar.admite_documentos_nuevos` → `{ admite }`.

**Un manejador por mensaje.** Para el mediador ahora es un solo módulo: responder dos veces la misma pregunta **lanza** `ManejadorDuplicadoParaLaPregunta` al arrancar, y dos escuchas de un aviso dejarían la regla partida y dependiente del orden de registro. Se unen:

| Mensaje | Une |
|---|---|
| `empresas.revisar_cierre_de_carga` (pregunta) | Turnos abiertos (§13.2) + saldos iniciales de clientes (§8.9 de cartera) |
| `libro-de-ventas.documento_por_anular` / `_por_eliminar` | «Viene de una venta» + reglas del cargo (§8.8 de cartera). Primero la venta |
| `bancos.movimiento_por_cambiar` | Depósito de turno + cobro. Distingue por el id del movimiento en `movimientos_de_caja` y `cobros` |

**Tablas.** Las llaves de `ventas`, `pagos_de_venta` y `movimientos_de_caja` hacia `documentos` y `cobros` ya son **dentro del esquema**. Las referencias que iban sin llave porque cruzaban módulos **ganan llave compuesta**:

| Antes (§12) | Ahora |
|---|---|
| `documentos.referencia_de_origen_id` | **`documentos.venta_id`** (uuid, nula), FK compuesta a `ventas`; `(origen = 'venta_de_control') = (venta_id is not null)`; único parcial `(empresa_id, venta_id) where estado = 'vigente'` |
| `cobros.referencia_de_caja_id` | **`cobros.movimiento_de_caja_id`**, **`cobros.pago_de_venta_id`**, `caja_id` y `tipo_de_movimiento_de_caja`, con las llaves y el check de **§24.8-L**. Se quitan `movimientos_de_caja.cobro_id` y `pagos_de_venta.cobro_id` |

**Permisos.** Se conservan separados `pagos.*` (cajero, en turno) y `cobros.*` (cartera, en oficina): un cajero sigue sin poder hacer un cobro por banco. **Nuevos:** `ventas.vender-sin-turno`, `cobros.directo`, `cobros.cruzar-clases`, `funciones.configurar`, `pagos.registrar-retencion`, `productos.vender-sin-control`, `condiciones-de-credito.editar`. **Renombrados:**
`reportes-de-ventas.*`, `reportes-de-cartera.*`. Recursos de auditoría permanente, con el prefijo `cuentas-por-cobrar.`: `ventas`, `turnos`, `arqueos`, `formas`, `regularizaciones`, `movimientos`, `cajas`, `productos`, `cobros`, `castigos`, y los de **§24.8-P**.

**Eventos** (Contabilidad aún no escucha ninguno de estos): `ventas-y-caja.*` pasa a `cuentas-por-cobrar.*`, sin choques con los de §10.3 de cartera. **La regla de una sola fuente por parte (§17) no cambia.**

**Una sola numeración de migraciones.** Antes eran dos series (`0001…0006` de Ventas, `0001…0007` de cartera). Como **dos migraciones del mismo módulo no van en paralelo**, juntar los módulos crearía una fila india. Para evitarla, las tablas entran **por bloques, antes
que la lógica**:

| Migración | Paso | Contenido |
|---|---|---|
| `0000_vyc_e1_ventas_y_caja` | VYC-E1 | Catálogos, formas, productos, menús, cajas y accesos, **`funciones_de_empresa`**, **`inventarios_periodicos`**, turnos, arqueos, autorizaciones, movimientos, ventas, líneas, pagos (sin las FK a cartera) |
| `0001_vyc_e1_funciones_y_auditoria` (`--custom`) | VYC-E1 | Función de disparador `preparar_empresa()` y su disparador, relleno de empresas existentes con `insert … select`, `proteger_columnas` y candado de la caja directa en `cajas`, y recursos permanentes de ventas y caja (forma exacta en §24.10-S1) |
| `0002_vyc_e2_cartera` | VYC-E2 | Tablas de §6 de cartera con §12, §24.3 y §24.8 (**`retenciones_de_venta`**, **`cruces_de_saldo`**, **`condiciones_de_credito`**), y las FK entre ventas y cartera |
| `0003_vyc_e2_auditoria_permanente` (`--custom`) | VYC-E2 | `cobros`, `castigos` y los de §24.8-P |
| `0004_vyc_e3_regularizaciones_y_dte` | VYC-E3 | `regularizaciones`, `regularizacion_ventas`, `dte_de_ventas` |
| Siguiente libre | VCJ-14, CXC-5t, CXC-9 | Solo lo que nazca después (`devoluciones_de_venta`, tarjeta, estimaciones) |

Los pasos E declaran **todos** los permisos y la configuración en `modulo.ts`, para que los pasos de lógica no choquen en ese archivo. Reemplaza las listas de §9.12 y de §6.12 de cartera. A-11 (privilegios) entra en VYC-E1 y VYC-E2.

### 24.5 Tabla de pasos unificada (reemplaza §20 y, de cartera, los pasos CXC-*)

Se conservan las claves. Los pasos `LV-*`, `VC-0*` y `VC-10/11` siguen en la tabla de `diseno-cuentas-por-cobrar-y-ventas.md` §16; los `REC-*`, en §20 de este documento, con el único cambio de que **REC-5 depende de VCJ-4i**. **CXC-A desaparece:** su contenido entra en VYC-E2 y CXC-3b.

**Lo que destraba esta decisión:** VCJ-1 ya **no espera a INV-8**, porque el módulo no depende de Inventarios. Solo la descarga (VCJ-3 y VCJ-4i) sigue detrás de VCJ-0b.

| Paso | Qué | Quién | Depende de | Va en paralelo con | Espera del usuario |
|---|---|---|---|---|---|
| **VCJ-0a** | **Hecho** (en `integracion`) | backend | — | — | — |
| **VCJ-0d** | **Hecho** (en la rama `worktree-wf_05a0b7b8-de7-3`, falta unir) | backend | VCJ-0a | — | — |
| VCJ-0e | Cliente de Empresas para A-10; unir antes de publicar VCJ-0d | frontend | VCJ-0d | Todo lo demás | — |
| **VCJ-0b** | Inventarios sin `dependeDe` | backend | VCJ-0a, **INV-8** | VYC-E1, VCJ-1, VCJ-2 | — |
| VCJ-0c | Cliente de Inventarios con el libro apagado | frontend | VCJ-0b, INV-5c | Cualquiera | — |
| **VYC-P** (nuevo) | Conexiones: tiempos de espera, lecturas del mediador y de configuración con la transacción en curso, prueba de 10+ transacciones (§24.8-K). **Corrige un riesgo que ya existe en `main`** | backend | — | Todo lo demás | — |
| **VYC-0** | Ajustes a lo ya programado (§24.6, grupos A y B), con la regla de §24.8-A | backend + frontend | Tanda 9 unida (LV-2, VC-0b) | VYC-E1 | — |
| **VYC-0B** (nuevo, §24.10-L3) | Bancos: único `(id, empresa_id)` en `cuentas_bancarias` (migración aditiva de Bancos) | backend | — | Todo lo demás | — |
| **VYC-0L** (nuevo) | Libro: `liquidaciones_de_documento` **y `bajas_sin_cartera` según §24.10-L**, `anulacion_pendiente_en_destino_en`, «Reflejar anulación de la SAT», evento con `liquidacion` (§24.8-A y B) | backend + frontend | VYC-0, **VYC-0B**, **VYC-S0** | VYC-E1 | P-L2, P-L3 (§24.10) |
| **VYC-S0** (nuevo, §24.10-S3 y S5) | Core: el mapa de privilegios acepta tablas de módulo (prueba ampliada, `CLAUDE.md` y `ARQUITECTURA.md`) y prueba de inventario de funciones `security definer` | backend | — | Todo lo demás | — |
| **VYC-E1** | Esqueleto, permisos, tablas de ventas y caja, **`funciones_de_empresa` con `preparar_empresa`** (forma de §24.10-S1), caja directa, `bien_sin_existencia`, `inventarios_periodicos` y checks; pruebas de checks, de RLS (dos vendedores en la directa) y del alta (§24.10-S1) | backend | VCJ-0a, VCJ-0d, **VYC-S0** | VCJ-0b, VYC-0 | P-S1 (§24.10; no frena: nace con la recomendada) |
| **VYC-E2** | Tablas de cartera con §12, §24.3 y §24.8 (llaves L, retenciones C, cruces I, condiciones O); privilegios; pruebas de checks | backend | VYC-E1, **LV-2** | Lógica de VCJ-1 y VCJ-2 | VU-P9 |
| **VYC-E3** | Regularizaciones y `dte_de_ventas` | backend | VYC-E2 | Lógica | — |
| **VYC-F** | `CambiarFunciones`: reglas de §24.2, §24.3 y §24.8-D/K, guardia `exigirFuncion` **declarado en el caso de uso, con la prueba de §24.10-S2**, candado con espera acotada, segunda persona, `valoresDeSesion` **dentro de la unidad de trabajo**, auditoría, `admite_documentos_nuevos` y §24.6 grupo C | backend | VYC-E2, VYC-0, **VYC-P** | CXC-1, VCJ-2 | — (VU-P1, VU-P4 y VU-P7 respondidas) |
| VYC-Fc | Pantalla «Funciones de Ventas y cobros» y menú según interruptores | frontend | VYC-F | Cualquier `c` | — |
| **VCJ-1** | Formas (solo control), medios, conceptos, productos con combos y Excel; precios auditados | backend | VYC-E1 | VCJ-2, CXC-1 | — |
| VCJ-1c | Formas, Productos, Medios, Conceptos | frontend | VCJ-1 | VCJ-2 | — |
| **VCJ-2** | Cajas con alcance, **caja directa**, turnos, responsable; pruebas de RLS con dos cajeros | backend | VYC-E1 | VCJ-1, CXC-1 | — |
| VCJ-2c | Cajas, abrir turno | frontend | VCJ-2 | CXC-1c | — |
| **VCJ-3** | Inventarios: clases de venta, órdenes, idempotencia, A-14, A-15, **origen por línea** (§24.2) | backend — **hecho** (2026-12-02; el origen por línea es un `documentoDeOrigenId` distinto con la misma clase y módulo, que VCJ-4i usa en la descarga posterior) | VCJ-0b | VCJ-3b, VCJ-4 | — |
| **VCJ-3b** | Verificar credencial sin abrir sesión (A-13); autorizaciones | backend | VCJ-2 | VCJ-3 | — |
| **VCJ-4** | `RegistrarVenta` de contado de control **sin descarga** (`servicio`, `bien_sin_existencia`), con turno o en caja directa; `AnularVenta` con §24.8-M; concurrencia. La regla de retenciones (§24.8-C) entra con la primera venta formal (VCJ-9) | backend | VCJ-1, VCJ-2, VCJ-3b | VCJ-3, CXC-2 | VU-P2, VU-P8 |
| **VCJ-4i** (nuevo) | Venta con descarga: `articulo`, `platillo`, combo; «¿volvió la mercadería?» con kardex; acciones de §24.2 | backend + pantallas — **hecho** (2026-12-22; decisiones y pendientes en la nota «VCJ-4i» al final de §24.5) | VCJ-3, VCJ-4 | VCJ-5 | VU-P3 |
| **VCJ-4j** (nuevo) | Anular con «no volvió»: reclasificar la salida por venta a ajuste o salida especial (§11.2), completar el soporte de un ajuste aprobado (ya lo hizo CT-INV-b), `destino_de_la_mercaderia` y sus pantallas. **Antes de la primera empresa en producción** | backend y pantallas **hechos** (2026-12-22 y 2026-12-23; ver «VCJ-4j: servidor, decisiones y pendientes» y «VCJ-4j: pantallas») | VCJ-4i | VCJ-5 | J-P1 y J-P2 (respondidas 2026-12-23) |
| **VCJ-4k** (nuevo) | La salida especial de una venta anulada guarda quién autorizó y sigue la regla de «nadie anula solo»; `inventarios.salidas-especiales` en la auditoría permanente (si INV-SF no lo hizo); `aprobar_lo_propio` y `requiere_aprobacion` desde una pantalla de la empresa con permiso propio y motivo; aviso al anular una salida especial con factura anotada. **Antes de la primera empresa en producción** | backend + frontend — pendiente | VCJ-4j, AUD-1 | — | `arquitecto-de-datos` diseña; `seguridad` y `contador-guatemala` revisan |
| VCJ-4c | Mostrador, comprobante, autorización, bloqueo | frontend | VCJ-4 (lo de existencia, con VCJ-4i) | VCJ-5 | — |
| **VCJ-5** | Movimientos, arqueos, cierre, reabrir; compra sin factura solo con `controla_existencias` | backend | VCJ-4 | VCJ-4i, CXC-3 | — |
| VCJ-5c | Caja: movimientos, arqueo, cierre | frontend | VCJ-5 | — | — |
| **VCJ-6** | Menú del día; «Por descargar» con sus tres salidas y pregunta al cierre; lote vencido en la descarga posterior (contra la fecha de la venta o la de entrega, la posterior) y `inventario.lote_vencido` con `autorizar`; líneas que pasaron a `no_aplica` a la vista | backend + frontend — **hecho** (2026-12-22; decisiones en las notas «VCJ-6» al final de §24.5). **Pendiente del `contador-guatemala`** (no detiene el paso): cotejar las leyes con el Diario de Centro América antes de citarlas en pantalla, y confirmar ahí su interpretación sobre alimento para animales, reproceso y reciclaje y si alimentos, medicinas o agroquímicos tienen normas propias | VCJ-4i, INV-8 | VCJ-7 | — |
| **VCJ-6b** (nuevo) | Vender y entregar de varios lotes en una línea, con el reparto propuesto; combos con artículos que llevan lote; «El lote no está en la lista»; `inventarios.movimientos.linea_de_origen_id` (punto 6 de la respuesta de VCJ-6). **Obligatorio antes del primer cliente que venda artículos con lotes** | backend + frontend | VCJ-6, VCJ-8 | VCJ-7 | — |
| **VCJ-7** | **Hecho (2026-12-23): servidor y pantallas** (ver «VCJ-7: decisiones y pendientes del servidor» y «VCJ-7: pantallas», al final; falta probarlas en el navegador). Reportes de ventas y caja, «Ventas de bienes sin descarga», «Cobrado sin caja ni banco» (**pendiente de CXC-4:** pantalla, impresión y Excel con la sección «Devoluciones», la de «Anulados de períodos anteriores» y el cuadre con «Anulado de recibos anteriores»; «depositado» desde los depósitos reales con «Diferencia por revisar»; lo anulado de devoluciones y depósitos anteriores, aparte; y lo que pide el **punto 18** del visto bueno del 2026-12-22, al final: quién cobró, recibió, registró y autorizó cada devolución, y aparte lo autoaprobado, los faltantes al depositar y las devoluciones sin constancia), Auditoría (A-12). **De VCJ-8:** usa `ventas.fecha_de_entrega`; suma a «Cobrado sin caja ni banco» el contado directo desde `pagos_de_venta`; filtra también por el estado de la venta; una venta anulada después del período sigue contando y resta en la fecha de la anulación. También la lista de los documentos «por venta anulada» que se anularon después, con quién, cuándo y por qué, y si no se registró otro (VCJ-4j). **Obligatorio antes del primer cliente**; de CXC-5: la línea «Rechazado de recibos anteriores» y la sección «Rechazados de períodos anteriores» (nombre, fecha y motivo), y un pago que ya tiene recibo no se suma otra vez desde `pagos_de_venta`. **Obligatorio antes del primer cliente**; lo que se lee de `pagos_de_venta` siempre pide un período y, si quien lo ve no tiene `cajas.ver-todas` ni la directa asignada, la pantalla dice que el total es parcial. **Pendiente de CXC-7:** impresión y Excel de «Efectivo sin depositar» **De VCJ-6:** los vencidos autorizados van en «Descuentos y anulaciones»; «Ventas de bienes sin descarga» incluye lo anulado que nunca salió. Índice `(empresa_id, solicitada_por, creado_en)` en `cuentas_por_cobrar.autorizaciones_de_caja`, en la primera migración que toque esa tabla (las 0025 a 0027 no se rehacen). | backend + frontend | VCJ-5, VCJ-4j, VCJ-8 | CXC-7 | — |
| **INV-SF** (paso de Inventarios; su alcance completo en `diseno-inventarios.md` y `diseno-contabilidad.md`) | Soporte y factura del faltante. De VCJ-4j: quitar las citas que quedan en la pantalla de salidas especiales (la frase general de `avisosDeSalidaEspecial` en el servidor y la de `avisoDeIvaDeSalidaEspecial` en el cliente; texto sugerido: «Requiere factura, con base no menor que el costo{ de Q …}. Emítala y anote su número aquí.») y resolver con una persona la marca de una donación entre familiares. **Antes de la primera empresa en producción** | backend + frontend — pendiente | VCJ-4j | — | `contador-guatemala` |
| **CXC-1** | Condiciones, `recibir_documento` (rechaza con cartera apagada), documentos, vencimiento, contraseña, avisos | backend | VYC-E2, LV-2 | VCJ-1, VCJ-2 | — |
| **CXC-1s** (nuevo, §24.10-L1) | Bandeja «Por cobrar sin cartera» al encender la cartera: ingresa cada documento con su saldo como cargo, y cada saldo a favor sin cartera como saldo a favor (excepción a R-1); orden a Libro de ventas que registra la baja | backend + frontend — programado con las correcciones de la revisión en su rama, **pendiente de unir** (ver «CXC-1s: decisiones y pendientes» y las dos «Respuestas del representante» al final de §24.5; la segunda revisión, del 2026-12-23, ya está programada). No tiene qué ingresar hasta VYC-0Lb; las notas de Bancos y deshacer un ingreso van en CXC-1n y CXC-1d | CXC-1, VYC-F, VYC-0L | CXC-2 | P-L1 |
| **VYC-0Lb** (nuevo) | «Decir cómo se cobró»: capturarlo sin valor por omisión, «Clasificar» en lote, reporte «Clientes sin auxiliar» y salida para lo que no puede entrar a la cartera. Obligatorio antes del primer cliente. **De CXC-1s:** clasifica también la nota de débito y la de abono, y su filtro en la lista muestra lo mismo que cuenta la bandeja. | backend + frontend (se puede partir) | VYC-0L | CXC-1n | — |
| **CXC-1n** (nuevo) | «Pagos que ya están en Bancos»: revisar y ligar las notas de crédito sueltas del tiempo apagado y avisar el depósito parecido. Obligatorio antes del primer cliente | backend + frontend | CXC-1s, CXC-3c; se coordina con CXC-5 | VYC-0Lb | — |
| **CXC-1d** (nuevo) | «Deshacer un ingreso», solo sin movimientos ni notas posteriores, con permiso propio, motivo y auditoría. Obligatorio antes del primer cliente | backend + frontend | CXC-1s | VYC-0Lb, CXC-1n | — |
| CXC-1c | Por cobrar, estado de cuenta, sección del cliente | frontend | CXC-1 | VCJ-2c | — |
| **CXC-2** | Abonos, aplicaciones, saldos derivados con fechas de corte | backend | CXC-1 | VCJ-4 | — |
| **CXC-3** | Cobros: depósito, nota ligada, solo retenciones y **`directo` con §24.8-E**; anticipos con §24.8-F **corregida en §24.10-F** (aviso de dos ramas, régimen, fecha pactada, reporte de vencidos; **tras cotejar S-a y S-b**); recibo, anular, escucha de Bancos unida | backend | CXC-2, LV-3, VC-0b | VCJ-5 | P-L4 (VU-P2 y VU-P6 respondidas) |
| CXC-3c | Cobrar, cobros, recibo | frontend | CXC-3 | — | — |
| **CXC-3b** | Cobro `caja`, recibo de pago, `grupo_de_pago_id`, `sustituido` | backend y cliente — **hecho** (2026-12-22, migración `0013_cxc_3b_pago_en_caja`; ver «CXC-3b, decisiones y pendientes») | CXC-3, VCJ-5 | CXC-4, CXC-5 | — |
| CXC-3b-R | **Pendiente.** Lo menor de la revisión de CXC-3b (lista en `docs/DONDE-QUEDAMOS.md`, «Menor de CXC-3b»): primero, que un 401 o 403 en el reintento de un pago sin respuesta no desbloquee la pantalla; después, la marca «Reimpresión», el anticipo con recibo FEL en un recibo de control, la clase del sobrante por la API, la lista de pagos del turno y el orden de los candados. **Pendiente de CXC-4:** la devolución en efectivo desde un turno abierto (hoy se rechaza con `devolucion_en_efectivo_requiere_turno`) y lo menor de su revisión (lista en `docs/DONDE-QUEDAMOS.md`, «Menor de CXC-4»); **de VCJ-8:** «Dejar a favor» y devolver por otro medio al anular, reutilizando `aceptar_devolucion` y la revisión del efectivo. **Aprobaciones de Bancos en las devoluciones:** otra persona autoriza cuando la aprobación aplica, puntos 11 a 16 de la respuesta del representante, ya corregidos con el visto bueno del contador y de seguridad (al final); el servidor calcula la huella y el monto. Con él, la regla de la contraseña puesta por otro en toda autorización de Ventas y cobros, revisar de nuevo la autoaprobación al usar `anular_cobro_directo`, el motivo en «Controles de ventas y caja», la migración del check de acciones y `cuentas-por-cobrar.configuracion` en la auditoría permanente. **Anotado en LV-9:** `cobros.esquemas-http.ts` acepta `iva_tarjeta` y las dos reglas de factura especial, que Libro de ventas rechaza después; limitar ese esquema a las siete informables (la pantalla no las ofrece y no se guarda nada equivocado). **No espera al dueño** (punto 17); **de la segunda revisión de VCJ-8 (punto 16):** la entrada propia para deshacer la devolución de un saldo a favor y su texto en la tarjeta del movimiento. **Pendiente de CXC-7:** al registrar un cobro, o al aplicar o cruzar un saldo, con fecha anterior a la anulación de otro pago del mismo documento, avisar; variable `cuentas-por-cobrar.cobros.fecha_anterior_a_una_anulacion` (`avisar` por omisión o `bloquear`, empresa e instalación). Antes, `arquitecto-de-datos` y `contador-guatemala` definen «Cheques que quedan en la caja al cerrar» (punto 10 del cierre de CXC-5) **De VCJ-6:** `cuentas-por-cobrar.inventario.lote_vencido` pasa a `auditada` (con motivo) y la regla de la contraseña puesta por otra persona vale también al autorizar un vencido. | empresa e instalación). **De la revisión de CXC-8 (punto 1):** un movimiento sobre un saldo reabierto cuenta desde el día en que cabe, en cobros, retenciones, notas, cruces y diferencias, con su aviso (antes, dictamen de `arquitecto-de-datos` sobre la fecha de las retenciones); el aviso de la variable rige solo el cobro; `SubirComprobanteDeMovimiento` comprueba la caja antes de revisar el archivo. **Se termina antes de la demo y de VCJ-12** | backend + frontend | VCJ-8 (toca los mismos archivos) | — | — |
| **CXC-3f** (nuevo, 2026-12-23) | Cobro directo en «Cobrar»: el servidor dice qué formas y medios admite la empresa (§24.8-E), y la pantalla pide ahí mismo a la otra persona cuando el cobro pasa del tope («CXC-6», segunda revisión, punto 11). **Pendiente; se programa como CXC-DG-B. Antes de la primera empresa en producción** | backend + frontend | CXC-6, CXC-3b-R | — | — |
| **CXC-4** / CXC-4c | Saldo a favor, devolución, diferencia menor, anular cobro. **CXC-4 hecho** (servidor, 2026-12-22; ver «CXC-4: decisiones» al final); **CXC-4c hecho** (pantallas, 2026-12-22; ver «CXC-4c: pantallas») | backend / frontend | CXC-3 | CXC-5, CXC-6, CXC-8 | — |
| **CXC-4d** | **Pendiente; obligatorio antes del primer cliente. Se programa como CXC-DG-B y CXC-DG-C (ver «CXC-DG: diseño (2026-12-23)»).** Constancia de devolución para firmar, con foto en las autoaprobadas en efectivo; conteo mensual del efectivo y los cheques guardados; otra persona al depositar de menos, configurable y apagada (punto 19); plazo del bloqueo de VU-P8 configurable, mínimo 30 días (punto 20); y, según responda el dueño, `devoluciones.misma_persona` (punto 17). Ver el visto bueno del 2026-12-22, al final. Lo diseñan antes `arquitecto-de-datos`, `contador-guatemala` y `seguridad`, porque guarda el DPI de un tercero | backend + frontend | CXC-3b-R, VCJ-7 | — | Punto 17 (dueño) |
| **CXC-DG-A** (nuevo, 2026-12-23) | **Pendiente.** CXC-3e: saldo único del dinero sin caja ni banco, depósito con las ventas de contado en un solo monto, «Corregir depósito» y con qué se regresó el dinero de una venta anulada. Absorbe VCJ-8b. Ver «CXC-DG: diseño (2026-12-23)», al final. **Antes de cualquier cliente** | backend + frontend | CXC-3b-R (unido) | CXC-DG-B, salvo su reporte | `seguridad` y `contador-guatemala` releen los apartados 3 a 5 |
| **CXC-DG-B** (nuevo, 2026-12-23) | **Pendiente; se puede programar.** CXC-3f con clave de idempotencia, constancia para firmar (CXC-4d) y el dueño devuelve sin otra persona (CXC-4f). Ver «CXC-DG: diseño (2026-12-23)», al final. **Antes de cualquier cliente** | backend + frontend | CXC-3b-R (unido); el reporte, CXC-DG-A | CXC-DG-A | — |
| **CXC-DG-C** (nuevo, 2026-12-23) | **Pendiente.** CXC-4g (salidas) y CXC-4e (conteo y su ajuste) en «Dinero guardado». Ver «CXC-DG: diseño (2026-12-23)», al final. **Antes de la primera empresa que reciba efectivo o cheques sin caja, tenga o no Bancos;** se pregunta en la guía de alta y se programa enseguida después de A y B. La demo no lo espera | backend + frontend | CXC-DG-A | — | `seguridad` y `contador-guatemala` revisan el apartado 9 |
| **CXC-DG-D** (nombre propuesto, 2026-12-23) | **Pendiente; primero, su diseño** (`arquitecto-de-datos` y `contador-guatemala`). Pagar jornales con lo cobrado cuando hay Bancos: hoy Planilla rechaza `efectivo_sin_banco`. **Antes del primer cliente que lo haga** | backend + frontend | CXC-DG-C | — | Diseño |
| **CXC-DG-E** (nombre propuesto, 2026-12-23) | **Pendiente.** Al anular una venta de contado sin caja, devolver con cheque o nota de débito de Bancos. **Antes de la primera empresa con Bancos que venda de contado sin caja** | backend + frontend | CXC-DG-A | — | — |
| **CXC-5** / CXC-5c | Cheque rechazado. Incluye quitar una retención aplicada, la pregunta por el cheque del turno abierto, los rechazados en «Cobrado sin caja ni banco», el mensaje de la devolución vigente y el evento completo (puntos 1, 3, 4, 5 y 6 de la respuesta); usa la función de fecha mínima de CXC-6 (se comprueba al unir); y el cierre del 2026-12-23 (puntos 9, 11 y 13); y la respuesta «CXC-5: la diferencia menor en el estado de cuenta de CXC-7» (2026-12-23) | backend y cliente — **hecho** (2026-12-22; unido con VCJ-8 y revisado el 2026-12-23; ver «CXC-5, decisiones y pendientes» y «CXC-5: reglas de unión con VCJ-8, programadas») | CXC-3 | CXC-4, CXC-6, CXC-8 | — |
| **CXC-5v** | **Pendiente.** Venta de contado pagada con cheque y salida del cheque de un turno abierto (puntos 2 y 3 de la respuesta); revisa `seguridad`. **Antes del primer cliente que reciba cheques en caja o mostrador**. Suma el punto 10 del cierre de CXC-5 (turno abierto de la caja donde está el cheque, con su candado) | backend + frontend | CXC-5, VCJ-8, VCJ-8a y la definición de «Cheques que quedan en la caja al cerrar» | — | `arquitecto-de-datos`, `seguridad` |
| **CXC-5d** | **Pendiente.** Rechazo con una devolución ya entregada (punto 5 de la respuesta). **Antes del primer cliente** | backend + frontend | CXC-5 | — | `arquitecto-de-datos` |
| CXC-5t | Tarjeta (solo si VC-P27 dice que sí). **Obligatorio antes de la primera empresa en producción que cobre con tarjeta y esté en el régimen general del IVA**; alcance en `diseno-cuentas-por-cobrar-y-ventas.md`, «LV-9, revisión», punto 3 (caso 26 completo, base sobre el bruto, retención esperada del cliente agente, tasas por instalación y mes de las liquidaciones) | backend + frontend | CXC-5 | — | VC-P27 |
| **CXC-6** / CXC-6c | Saldos iniciales, cuenta de apertura, pregunta de EM-2 **unida con turnos**. **CXC-6 hecho** (servidor, 2026-12-22; ver «CXC-6: decisiones» al final); **CXC-6c hecho** (pantallas, 2026-12-22; ver «CXC-6c: pantallas») | backend / frontend | CXC-3 | CXC-4, CXC-5, CXC-8 | — |
| CXC-6d | «Otro cargo» es una deuda sin factura (recibo de control, sin retención) y, en el saldo a favor inicial, si es anticipo de un servicio y su fecha pactada («CXC-6», respuesta del representante, puntos 5, 8 y 12). **De VCJ-8:** el punto 28 (mover la fecha de inicio con ventas ya registradas) y esta ayuda en el saldo a favor inicial: «Si es el anticipo de un pedido que falta entregar, tome el pedido al crédito y sin anticipo, y al entregarlo aplíquele este saldo». **Pendiente; antes de la primera empresa en producción** | backend + frontend | CXC-6, VCJ-8 | — | — |
| **CXC-7** / CXC-7c | Reportes de cartera con «Clase»; excluir los ajustes anulados por traslado (pendiente de CXC-3b). **De CXC-1s:** usa el día de entrada y la `fecha` de cada aplicación, necesita el saldo libre de un cobro a una fecha y al pie dice «No incluye Q x en Clientes sin auxiliar» (S-12). **CXC-7 hecho** (servidor, 2026-12-22; ver «CXC-7: decisiones y pendientes» al final). **CXC-7c hecho** (pantallas, 2026-12-22; ver «CXC-7c: pantallas»). **Revisión corregida** (2026-12-22; ver «revisión de CXC-7 y CXC-7c»). **Cuenta de apertura y prescripción corregidas** (2026-12-23). `arquitecto-de-datos` confirmó los índices (`0019`) y el filtro por cliente (2026-12-23). **Pendiente:** probar las pantallas en el navegador | backend / frontend | CXC-4 | VCJ-7 | — |
| **CXC-8** / CXC-8c | Castigos y recuperaciones; usan la función de fecha mínima de CXC-6 (se comprueba al unir). **De CXC-1s:** el castigo no puede ser anterior al día de entrada y repite la prueba «un castigo impide anular» con su caso de uso (hoy la fila se siembra). **CXC-8 hecho** (servidor, 2026-12-23; ver «CXC-8: decisiones» al final); **CXC-8c hecho** (pantallas, 2026-12-23; ver «CXC-8c: pantallas»). **Revisión corregida** (2026-12-23; ver «revisión de CXC-8 y CXC-8c»). **Segunda revisión corregida** (2026-12-23; ver «segunda revisión de CXC-8»: aviso de ISR según la fecha, cabida por fechas de cambio, tope de 2 s y 60 propuestas por minuto). Falta probar las pantallas en el navegador | backend / frontend | CXC-3 | CXC-4, CXC-5, CXC-6 | — |
| **VCJ-8** | Crédito y mixto, abonos en caja, recibos y anulación por grupo, pedidos con anticipo, búsqueda de clientes; **pendiente de CXC-3b:** anular el cobro de origen anula el ajuste trasladado e idempotencia por contenido en `RegistrarMovimiento`; **al unirse con CXC-5** (2026-12-23, **hecho** por ese paso, salvo la forma de `cobro_anulado`; los cheques que quedan en la caja al cerrar siguen en CXC-3b-R y CXC-5v): el mismo cheque es el del mismo pago con igual número y banco; al anular la venta, el pago con recibo rechazado no se devuelve ni pierde vigencia; el cheque de un anticipo reservado se puede rechazar y al entregar se cobra completo (prueba 11). Cheques que quedan en la caja al cerrar: anular una venta o un recibo pagado con cheque en un turno cerrado lo saca de un turno que no lo esperaba y daría un sobrante falso. A esos cheques se suman la regla del punto 10 del cierre de CXC-5 y la caja sin turno abierto. Regla 5 de unión (punto 12): `ventaDe` lee `cobros.venta_id`, con su prueba de quien rechaza sin esa caja. Del cierre de la revisión de CXC-5: cuando `cobro_anulado` diga lo que revierte (punto 13), sigue los puntos 2 y 3; y todo lo que aplique un cobro después de registrado (como el anticipo al entregar) publica su `saldo_a_favor_aplicado`; **el superacceso no vende ni entrega** (punto 32 y sus pruebas) | backend + frontend — **hecho, salvo VCJ-8a y VCJ-8b** (2026-12-23, con la segunda revisión aplicada, el visto bueno de `seguridad` y el punto 26 y los puntos 27, 29 y 30 con sus pruebas; ver «VCJ-8: Respuesta del representante del usuario») | CXC-3b, VCJ-5 | CXC-7 | — |
| **VCJ-9** | Forma formal `transcrito`, **retenciones en venta formal (§24.8-C)**, regularización con traslado de deuda y `regularizacion_con_castigo`, conciliación con cartera (§24.8-J); **pendiente de CXC-3b:** enviar `sustituyeCargos`, copiar al trasladar el historial de anulaciones posteriores a la emisión y no enviar al DTE el vencimiento heredado; **pendiente de CXC-4:** (a) quitar una aplicación trasladada anula solo la diferencia perdonada de su mismo comprobante, no todas las de ese cobro en la factura (`quitar-aplicacion-de-cobro.ts`: CV-1 de Q600 y CV-2 de Q400 pagados con Q0.50 perdonados en cada uno; al quitar la de Q599.50 la factura debe quedar debiendo Q600.00, no Q600.50); (b) el traslado bloquea por id los cobros con aplicaciones vigentes antes que los cargos, y vuelve a leerlas, para no cruzarse con aplicar, quitar o anular; (c) al trasladar una aplicación que vino de un cruce, cerrar o trasladar también el cruce; **pendiente de CXC-6 (punto 8):** llave compuesta hacia `libro_de_ventas.retenciones_recibidas` en `retenciones_aplicadas` y `retenciones_de_venta`, y dictamen del contador sobre cómo se factura una deuda inicial sin factura; **de VCJ-8 (seguridad, 2026-12-23), obligatorio:** quien vendió en la directa ve la regularización de su venta (leer con la venta; crear y cambiar solo con la caja: políticas `_ver`, `_crear` y `_cambiar` en `regularizaciones`); hoy `estaRegularizada` le respondería «no» y se podría anular una venta que ya tiene factura (afecta también el reporte de lotes de Cultivos); **de VCJ-8 (punto 31):** una venta formal sigue también el punto 27 (nada anterior a la fecha de inicio); las facturas del mes de inicio anteriores a esa fecha van solo al libro (LV-I); la venta formal conserva el rechazo al superacceso, con su prueba (VCJ-8, punto 32); **pendiente de CXC-7:** repetir los casos A, B y C de su revisión con el traslado real desde Libro de ventas, también cuando cierra un cruce | backend + frontend | VYC-E3, VCJ-8, LV-3, LV-4, CXC-4 | VCJ-10, VCJ-11 | — |
| **VCJ-10** | Depósito de turno con Bancos | backend + frontend | VCJ-5, VC-0b | VCJ-8 | — |
| **VCJ-11** | Avisos de prescripción y estado de cuenta con clase. **Pendiente de CXC-7:** avisar de los documentos, cobros, rechazos y anulaciones con fecha hasta el corte que se registraron después (como en CP5-b); cotejar con el texto oficial los arts. 1506, 1507, 1508 y 1514 del Código Civil y el art. 9 del Código de Comercio; **de la revisión de CXC-8:** cotejar el numeral de incobrables del art. 21 (las compilaciones coinciden en el 20; falta el texto oficial y revisar la inconstitucionalidad 293-2013) y preguntar a `contador-guatemala` si el archivo reemplazado de un castigo debe conservarse | backend + frontend | VCJ-8, CXC-7 | VCJ-9 | — |
| VCJ-12 | Eventos y reglas de Contabilidad, con los roles de §24.8-B, D, E y H; **pendiente de CXC-4:** el asiento de la anulación de un cobro usa la `fechaDeAnulacion` del evento; la retención sobre un saldo inicial abona Clientes por el total y carga Bancos (neto) e «IVA retenido por compensar»; su ISR va a «ISR por pagar» o a «ISR pagado en exceso» (CXC-6, punto 8); **de VCJ-8:** un pedido pendiente no asienta venta; el pago con `cobroId` lo asienta solo `cobro_registrado`; el costo, solo Inventarios; del combo, solo la línea padre; la `devolucion` de una anulación no lleva asiento propio; lo que se revierte sale de `aplicaciones` y `saldoAFavorCentavos`, nunca de `esAnticipo` (punto 29). **Condición (VCJ-4j):** `cuentas-por-cobrar` nunca entra en `MODULOS_QUE_ASIENTAN_SU_SALIDA`; la venta se activa con `REGLA_DE_VENTA_ACTIVA`; **de CXC-5:** asientos según el punto 8 de su respuesta, y preguntar al contador qué cuenta usa un cheque que ya salió de la caja sin débito y confirmar el IVA «no exigible» de un servicio de control sin factura; del cierre de la revisión de CXC-5: en qué período entra el asiento si el rechazo cae en un mes contable ya cerrado (sin cambiar reportes cerrados), y la conciliación contempla el rechazo con fecha anterior al día en que se quitó una aplicación **De VCJ-6:** la descarga posterior llega con la **línea** como origen, no con la venta; el cierre de Contabilidad también muestra las ventas sin costo. | backend | VCJ-9, CT-3, VCJ-4j, CXC-5v, CXC-5d | — | Contador (S-e, S-f) |
| **VCJ-8a** | Alta rápida de cliente en el mostrador (`cuentas-por-cobrar.clientes.alta-rapida`) y límite de crédito de cliente nuevo (`credito.limite_de_cliente_nuevo`, Q0.00) | backend + frontend; revisa `seguridad` | VCJ-8 | — | Antes del primer cliente |
| **VCJ-8b** | **Absorbido por CXC-DG-A.** Depositar el efectivo de las ventas directas de contado (hoy solo queda en `pagos_de_venta`); lo diseña `arquitecto-de-datos`; lo que se lee de `pagos_de_venta` siempre pide un período y, sin `cajas.ver-todas` ni la directa asignada, el total se marca PARCIAL | backend + frontend | VCJ-8 | — | Antes del primer cliente |
| **SOP-1** | Soporte solo consulta y configura en lo que mueve dinero (VCJ-8, punto 33): inventario de `seguridad`, regla común del core y pruebas. **De CXC-DG:** `seguridad` revisa si un administrador puede hacerse pasar por otra persona restableciendo su contraseña (volver a poner un plazo le toca al dueño). **Antes del primer cliente** | backend | VCJ-8 | — | — |
| VCJ-13 | Trabajadores | backend + frontend | VCJ-8 | VCJ-14, VCJ-15 | — |
| VCJ-14 | Devolución parcial (migración propia) | backend + frontend | VCJ-9, VCJ-6b | VCJ-13 | — |
| VCJ-15 | Reconocimiento de deuda; intereses | backend + frontend | VCJ-8 | VCJ-13 | — |
| VCJ-16 | (Después) Destino en Libro de compras para gastos de caja. **El valor del destino será `cuentas-por-cobrar`** | backend + frontend | VCJ-5 | — | — |
| VCJ-17 | (Después) Forma con `certificador` | backend + frontend | Módulo FEL | — | VC-P4 |
| CXC-9 | (Después) Estimación de incobrables; **de la revisión de CXC-8:** exigir el archivo del castigo, por empresa, apagado por omisión | backend + frontend | CXC-8 | — | — |
| VC-QA | Punta a punta del Libro y la cartera, **también con la cartera apagada**. **De CXC-1s:** apagar y encender la cartera con pagos en medio | pruebas-qa | LV-*, CXC-1 a CXC-8 | — | — |
| VCJ-QA | Punta a punta (depende además de VCJ-8a, VCJ-8b y CXC-3b-R): **empresa de servicios sin Inventarios ni caja** que factura y cobra; negocio sin NIT que fía; empresa inscrita con dos formas; apagar y encender cada función | pruebas-qa | VCJ-9, VYC-Fc | — | — |

**Carriles en paralelo** (tocan carpetas distintas y, tras los pasos E, no generan migraciones):

| Carril | Pasos |
|---|---|
| Catálogo y venta | VCJ-1 → VCJ-4 → VCJ-4i |
| Caja | VCJ-2 → VCJ-3b → VCJ-5 |
| Cartera | CXC-1 → CXC-2 → CXC-3 → CXC-4, CXC-5, CXC-6, CXC-8 |
| Inventarios (otro módulo) | VCJ-0b → VCJ-3 |
| Pantallas | Cada `c` detrás de su paso |

**En fila:** VYC-E1 → VYC-E2 → VYC-E3 entre sí, y VCJ-3 con REC-2, porque tocan el mismo `check` de `inventarios.documentos`.

#### CXC-1s: decisiones y pendientes (2026-12-22, servidor)

**API.** `GET /api/cuentas-por-cobrar/sin-cartera` (la bandeja) y `POST /api/cuentas-por-cobrar/sin-cartera/ingresar` con
`{ documentos: [{ documentoId, clase }] }` (todo o nada, a lo sumo 200), las dos con
`cuentas-por-cobrar.documentos.ingresar-sin-auxiliar`; ingresar exige la cartera encendida. Cada renglón trae `documentoId`,
`clase` (`por_cobrar_sin_cartera` o `saldo_a_favor_sin_cartera`), `tipo`, `serie`, `numero`, `clienteId`, `clienteNombre`,
`fechaEmision`, `total`, `saldo` e `impedimento` (texto si no puede entrar: sin cliente, factura especial o recibo). Los dos
módulos se hablan por las órdenes `libro-de-ventas.por_cobrar_sin_cartera` y `libro-de-ventas.dar_baja_sin_cartera`.

**Decisiones** (cambian o completan L1; lo más simple que respeta la intención):

1. **Al ingresar, el documento del libro queda con `destino = 'cuentas-por-cobrar'`** y el de la cartera guarda su
   `documento_id` con origen `sin_auxiliar`. Así, sin reglas aparte, las notas posteriores van a la cartera, la anulación y la
   eliminación avisan (y exigen el módulo activo), las retenciones se cobran allá y «Reflejar anulación de la SAT» sirve.
2. **Sin único de una baja por documento** (se quitó `bajas_sin_cartera_ingreso_vigente_unico` y se sumó la columna `clase`,
   migración `libro-de-ventas/0009`): anular una nota o una retención anterior puede devolver saldo a «sin auxiliar», y un
   documento anulado de contado puede dejar saldo a favor después de haber ingresado lo por cobrar. Contra el doble ingreso: la
   fila del documento bloqueada y el saldo recalculado en la transacción. En la cartera, `documentos_documento_unico` solo
   cuenta para el origen `libro_de_ventas` (migración `cuentas-por-cobrar/0019`).
3. El saldo a favor entra como **abono libre** (no se aplica solo), con el tipo del documento de origen.
4. El cargo vence desde la emisión original con las condiciones del cliente, así que puede entrar ya vencido. En los cortes,
   un documento `sin_auxiliar` cuenta **desde el día en que se ingresó**: antes estaba en «Clientes sin auxiliar».
5. Las retenciones anteriores al primer ingreso ya rebajaron el saldo y la cartera no las ofrece; las posteriores son de la
   cartera y no bajan «sin auxiliar».
6. Al anular en el libro un documento ya ingresado, lo cobrado y las notas aplicadas al cargo se sueltan y quedan a favor del
   cliente (L6). Con retenciones aplicadas, castigos o ajustes se rechaza como en cualquier cargo.

**Pendientes** (actualizados con la «Respuesta del representante del usuario» de abajo, ya programada):

- El reporte **«Clientes sin auxiliar»** de L7 (y sus permisos) pasa a **VYC-0Lb**.
- Registrar el cobro en Bancos sin encender la cartera (`cobro_sin_auxiliar`) sigue fuera (P-L1 a).
- Las notas de Bancos cobradas con la cartera apagada van en **CXC-1n** y deshacer un ingreso en **CXC-1d**.

**Lo programado de la respuesta** (correcciones de la revisión): la anulación revierte solo lo no ingresado y las
retenciones cuentan con su signo (`libro-de-ventas/0009`: `clase` en las bajas y `baja_sin_cartera_id` en las retenciones);
el documento guarda `ingresado_el` (`cuentas-por-cobrar/0019`); anular una factura ingresada y cobrada suelta cada
aplicación con su rastro (contesta por `resultado` del aviso `libro-de-ventas.documento_por_anular`); la bandeja muestra lo
que falta aclarar (`GET /api/cuentas-por-cobrar/sin-cartera/por-aclarar`, orden `libro-de-ventas.sin_aclarar`), el aviso de
lo pagado con la cartera apagada y el de límite de crédito, publica `cuentas-por-cobrar.documento_ingresado_sin_auxiliar` y
pide el módulo Libro de ventas. Al cuadro de lo que deja fuera se le puso además el singular y el plural de cada grupo.

**Pantallas** (2026-12-22). «Por cobrar sin cartera» (`/cuentas-por-cobrar/sin-cartera`, Operación; pide el permiso de
ingresar y la cartera encendida): tarjetas ordenadas por cliente con búsqueda por cliente o número y filtro de clase,
marcar uno o todo lo que se ve (a lo sumo 200), totales de lo marcado y confirmación con el resumen. Lo que tiene
impedimento no tiene casilla y dice por qué; con permiso, cada tarjeta abre el documento en Libro de ventas. Al
encender la cartera en «Funciones», el aviso de éxito enlaza a la bandeja. No tiene Excel (sección Operación).

#### CXC-1s: Respuesta del representante del usuario (2026-12-22)

_Completa las decisiones 2, 4, 5 y 6 de «CXC-1s: decisiones y pendientes», corrige la regla de la suma de §24.10-L6 y precisa §24.3, §24.6-C y §24.8-Q. Respeta P-L1 a, VU-P4 a, VU-P5 a y VU-P9 a. Nada se escala al dueño, que puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. Ingresar a la cartera solo reclasifica cuentas de Clientes: no tiene efecto fiscal en ningún régimen. Confirma como fallas reales la nota que se revierte dos veces, lo cobrado que se suelta sin rastro, la fecha de las aplicaciones y el tope de las retenciones. Lo de Bancos es más grave de lo señalado: hoy no hay forma de ligar un depósito que ya está registrado. El límite de crédito se avisa y no bloquea. Pide publicar ya el evento del ingreso y poder deshacerlo. No cotejó el texto vigente de la Ley del IVA ni leyó el Decreto 20-2006: en pantalla no se cita ningún artículo |
| `arquitecto-de-datos` | Todo cabe en las dos migraciones del paso (`libro-de-ventas/0009` y `cuentas-por-cobrar/0019`), que se regeneran porque no están unidas. Suma `documentos.ingresado_el` y `retenciones_recibidas.baja_sin_cartera_id`. Quitar el único de una baja por documento es correcto, pero obliga a probar los ingresos simultáneos. Propone los pasos para las notas de Bancos y para deshacer un ingreso |
| `representante-del-usuario` | Conforme con ambos. Donde no coinciden, en lo contable manda el contador: el evento se publica ya, y la factura de contado cuya retención se anuló sale «Por clasificar» y no como deuda |

Con estos dictámenes quedan cumplidas las dos validaciones que VYC-0L dejó pendientes: la suma de la anulación y las retenciones posteriores al registro.

Los hallazgos 1, 2, 3, 5, 8, 9, 10 y 11 se comprobaron leyendo el código; no se corrieron pruebas. En el 4 y el 12, una premisa no es cierta: «Cobros a clientes» no se puede elegir a mano en Bancos (`asignacion-de-concepto.ts`). El riesgo que señalan sí existe (punto 4).

**1. Desde cuándo cuenta lo ingresado (hallazgo 3).** El **día de entrada** de un documento a la cartera es su emisión o, si vino de la bandeja, el día en que se ingresó. El ingreso siempre lleva la fecha de hoy.

| Qué | Con qué fecha cuenta |
|---|---|
| El cobro | La real: la del recibo y la de Bancos |
| Lo que nace de un cobro o de una nota recibida: su aplicación y la diferencia perdonada al cobrar | La más reciente entre la del hecho y el día de entrada de cada documento. Hasta entonces ese dinero es saldo a favor. Ni se rechaza ni se pregunta |
| Lo que el usuario fecha aparte: aplicar un saldo a favor o una nota, cruzar, devolver un saldo ingresado, perdonar una diferencia y castigar (CXC-8) | No antes del día de entrada. Se rechaza y el mensaje dice por qué: «la factura entró a la cartera el 05/01/2027» |
| La retención descontada en un cobro | La del cobro. No lleva fecha propia: su cargo no está en ningún corte anterior al ingreso, así que el saldo sale bien |
| Mora, intereses y días de cobro | La del cobro: quien pagó a tiempo no sale atrasado |

- **Ejemplo:** factura de Q1,120 del 1 de diciembre, pagada el 10 e ingresada el 5 de enero. Al 31 de diciembre hay Q1,120 en «Clientes sin auxiliar» y Q1,120 a favor en la cartera: el cliente no debe nada. Desde el 5 de enero las dos quedan en cero.
- **Datos:** columna `cuentas_por_cobrar.documentos.ingresado_el` (la misma fecha de la baja en el libro; solo la llevan los de origen `sin_auxiliar`, con su restricción), que reemplaza al día deducido de `creado_en`. La fecha de efecto se guarda en la columna `fecha` que la aplicación y el ajuste ya tienen, para que cortes, eventos y CXC-7 usen la misma.
- **En pantalla:** la ficha dice «Ingresado a la cartera el dd/mm/aaaa».
- **Configurable:** nada. Es la exactitud de un saldo histórico, igual para todo rubro y régimen (mismo criterio de CXC-4, puntos 6 y 10).
- **Por qué:** prohibir la fecha real pondría una fecha falsa en el recibo y en el banco, y contar la factura desde su emisión cambiaría cortes ya entregados.

**2. Nota o factura ingresada y luego anulada (hallazgos 1 y 10).** El libro revierte solo lo que no se ingresó; lo ingresado lo anula la cartera. Si da cero no se escribe fila, y eso no es «Por clasificar». La regla de la suma de L6 queda así y se comprueba al anular, porque las filas no se pueden corregir y de ellas sale el asiento:

| Documento | Lo que revierte el libro |
|---|---|
| Factura, su parte por cobrar sin cartera | Lo registrado − bajas vigentes − rebajas de notas vigentes − (retenciones vigentes que bajaron «sin auxiliar» − las que ya había al registrar). El último término solo cuenta si algo quedó por cobrar sin cartera |
| Nota | Cada fila registrada − las bajas vigentes de su misma clase |
| Contado sin destino elegido | Sigue «Por clasificar» y no entra en la comprobación |

«Reflejar anulación de la SAT» usa la misma regla: hoy manda siempre la liquidación vacía y dejaría abierto el saldo que haya vuelto a quedar sin cartera. **Configurable:** nada; es la cuadratura de dos cuentas.

**3. Factura ingresada, cobrada y anulada (hallazgos 2 y 11).** Se mantiene L6: la anulación procede, porque el libro refleja lo que ya pasó en la SAT (§24.8-A), y lo cobrado queda a favor del cliente.

- Por cada cobro aplicado se reutiliza «Quitar aplicación»: auditoría `quitar`, cruce anulado, diferencia menor de ese cobro anulada y evento `saldo_a_favor_desaplicado`. Soltar una nota también se audita.
- **Lo que sí impide anular:** un castigo vigente, una diferencia perdonada aparte (no la perdonada al cobrar) y una retención descontada en un cobro. Esto último solo hasta LV-3b, que debe cumplir L6. Reemplaza la segunda parte de la decisión 6.
- Un cargo normal con cobros se sigue rechazando.
- **Candados:** primero los cobros, por id; después el cargo; y se vuelve a leer.

| Dónde | Texto |
|---|---|
| Ventana de anular, documento ingresado desde la bandeja | «Su cargo en la cartera también se anula. Lo que ya se cobró queda a favor del cliente, para aplicarlo a otra factura o devolverlo. Si tiene retenciones descontadas, un castigo o una diferencia perdonada aparte, primero deshágalos. Si la venta sí se hizo, emita la factura que sustituye a esta» |
| Ventana de anular, los demás con cargo | «Su cargo en la cartera también se anula. Si ya tiene cobros, primero quítelos o anúlelos» |
| Al terminar, si quedó dinero libre | «Quedaron Q x a favor de {cliente}: aplíquelos a otra factura o devuélvalos», con enlace a «Saldos a favor». Con la cartera apagada, la alerta de §24.8-A |

El aviso entre los dos módulos hoy no devuelve nada; si traer el monto complica el contrato, el último texto va sin monto y con el enlace. **Configurable:** nada; ese dinero es del cliente.

**4. Pagos recibidos con la cartera apagada (hallazgos 4 y 12).** Aviso ahora y un paso propio, **CXC-1n**, obligatorio antes de la primera empresa en producción.

- **Precisión:** además de no poder elegir «Cobros a clientes» a mano, todavía no se puede marcar una nota de crédito. Nada se liga hoy sin revisar; el riesgo es cobrar dos veces o registrar dos veces el depósito.
- **Aviso en la bandeja, en la confirmación y al encender la cartera:** «El saldo no descuenta lo que el cliente pagó mientras la cartera estuvo apagada. Si ya pagó, ingrese la factura y registre el cobro con la fecha en que pagó. Si usted ya le devolvió un saldo a favor, no lo ingrese».
- **Con Bancos activo se agrega:** «Si ese pago ya está en Bancos, no registre otro depósito: el dinero quedaría dos veces. Si ese mes no está conciliado, elimine esa nota en Bancos (o anúlela con su misma fecha) y registre el cobro con la misma fecha, cuenta y referencia. Si ya está conciliado, no ingrese todavía esa factura». Dice «con su misma fecha» porque Bancos anula con fecha de hoy por omisión (`bancos.anulaciones.misma_fecha`), y el depósito saldría doble hasta ese día.
- **Las notas no se cuentan todavía.** Contar solo las de conceptos reservados daría casi siempre cero, porque el depósito de un cliente suele quedar como «Depósito de ventas»: repetiría el error del hallazgo 8.
- **Por qué:** el dueño quiere un control donde se puede perder dinero; sin clientes todavía, el paso aparte no perjudica a nadie si va antes de producción.

**5. Sin Libro de ventas (hallazgo 5).** No hay nada que ingresar: la ruta, el menú y el enlace de «Funciones» piden también ese módulo.

**6. Límite de crédito (hallazgo 6).** Se avisa y nunca se bloquea, diga lo que diga `cuentas-por-cobrar.credito.al_exceder_limite`, que rige las ventas nuevas: la deuda ya existe, e impedir su ingreso solo la esconde (§8.1 de cartera). Un aviso por cliente, con su saldo final después de ingresar todo: «{Cliente} debe Q{saldo} y pasa su límite de crédito de Q{límite}». La respuesta suma `avisos` y la pantalla los muestra junto al éxito. **Predeterminado:** sin límite, sin aviso. **Configurable:** el límite, por cliente y empresa, como hoy (VU-P9); sin variable nueva.

**7. Lo que no dice cómo se cobró (hallazgo 8).** La bandeja deja de afirmar que todo está en la cartera: cuenta lo que falta aclarar y enlaza al Libro de ventas. Clasificar no se hace en la bandeja.

| Se cuenta, con cantidad y monto | No da alarma |
|---|---|
| Facturas y, aparte, notas de crédito vigentes, de un tipo que va a la cartera, sin destino, con cliente y sin decir cómo se cobraron. La factura cambiaria cuenta aunque le falte el cliente | Ventas a consumidor final: van en una línea aparte. Si la empresa las manda a la cartera (`libro-de-ventas.destino.consumidor_final`; por omisión `sin_cartera`), cuentan con las demás |
| Factura de contado cuya retención esperada se anuló o bajó, por la diferencia: no se sabe si se cobró o se debe | Recibos y factura especial |
| Documentos de contado anulados sin decir si el dinero se devolvió | |

| Caso | Texto |
|---|---|
| Nada por ingresar ni por aclarar | «No hay nada pendiente de ingresar» |
| Hay documentos por aclarar, con la lista vacía o no | «Hay N facturas por Q x que no dicen cómo se cobraron. Arrancar no sabe si se deben: mientras no se aclare, no salen aquí ni en el estado de cuenta». Enlace «Ver en Libro de ventas» o, sin permiso, «Pida a quien lleva el Libro de ventas que las revise» |

- **Por qué:** todo total dice lo que deja fuera (S-12) y la liquidación no tiene valor por omisión (§24.8-B). Hoy ninguna pantalla manda ese dato: **la bandeja no tiene qué mostrar hasta VYC-0Lb**, y sin ese paso VU-P5 y P-L1 no se cumplen en pantalla.
- **Configurable:** solo lo de consumidor final, que ya existe.

**8. Retenciones que cambian (hallazgo 9).** Entra lo que el cliente debe de verdad: la diferencia entre la retención de hoy y la del registro va con su signo, sin tope. Factura de Q11,200 con retención esperada de Q180 y Q11,020 por cobrar:

| Caso | Debe |
|---|---|
| No retuvo y se anula la retención | Q11,200 |
| Nota de Q1,120; la retención baja a Q162 | Q9,918 |
| Nota por el total, sin constancia | Q0 (hoy se rechaza) |
| Nota por el total, con constancia | Q0, y Q180 a favor |

- El tope de la rebaja de una nota se compara con la retención ya ajustada por esa nota.
- `libro_de_ventas.retenciones_recibidas.baja_sin_cartera_id` marca las retenciones que ya descontó el primer ingreso; deja de deducirse de la hora de creación.
- **Si cambia después del ingreso,** la diferencia vuelve a la bandeja y la ingresa una persona, no el sistema, porque la retención pudo anularse por error. Quien hizo el cambio ve «Quedan Q x por ingresar en Por cobrar sin cartera».
- **Si el saldo queda negativo,** se muestra: «La cartera tiene Q x de más de esta factura». No se corrige con un ajuste, que registraría una pérdida que no existe: se deshace ese ingreso (CXC-1d).
- **Subir una retención que ya se descontó al ingresar** se rechaza y el mensaje da el camino: anularla, ingresar lo que vuelve a la bandeja e informarla de nuevo. Con CXC-1d, primero ofrece deshacer el ingreso si no tiene cobros.
- Una retención de un período ya declarado no se toca sola: se avisa, como hoy.
- **Configurable:** nada nuevo; las tasas y los mínimos ya lo son.

**9. Deshacer un ingreso.** Sí, en el paso nuevo **CXC-1d**. Se ingresan hasta 200 documentos a la vez y hoy la única forma de sacar uno es anular la factura. Solo si el cargo o el saldo a favor no tiene movimientos ni notas posteriores. Anula con fecha de hoy el documento de la cartera y su baja, y lo devuelve a la bandeja. Lleva permiso propio, motivo y auditoría; no pide otra persona, porque no mueve dinero.

**10. Evento del ingreso.** Se publica desde ahora, dentro de la transacción, con documento, clase, monto, fecha e id en la cartera. `libro-de-ventas.documento_anulado` suma cuánto resuelve la cartera. El arquitecto podía esperar a VCJ-12; manda el contador, porque lo ingresado antes quedaría sin asiento, y CXC-4 ya publica eventos que todavía no tienen regla contable.

**11. Dos cargos de un mismo documento.** Puede pasar (decisión 2). Una nota posterior rebaja primero el cargo más antiguo y sigue con los demás; lo que sobre queda a favor.

**Pasos nuevos** (los tres antes de la primera empresa en producción y de VCJ-12)

| Paso | Qué lleva | Quién | Depende de |
|---|---|---|---|
| **VYC-0Lb** «Decir cómo se cobró» | (a) Capturarlo, sin valor por omisión, en el formulario, en la bandeja de la SAT y en Excel; cuando las tres entradas lo manden, el servidor lo exige. (b) «Clasificar» hasta 200 documentos por cliente y fechas («Quedó debiendo», «Ya se cobró»), con `libro-de-ventas.documentos.clasificar-liquidacion`, auditoría `corregir` y filtro en la lista; incluye lo anulado «Por clasificar» y el contado del punto 7. (c) Reporte «Clientes sin auxiliar» de L7, con sus permisos y los saldos negativos a la vista. (d) Una salida para lo que no puede entrar a la cartera: poner el cliente que falta y definir con `contador-guatemala` la factura especial por cobrar | backend + frontend; se puede partir | VYC-0L |
| **CXC-1n** «Pagos que ya están en Bancos» | Lo que sigue a esta tabla | backend de Bancos y de Ventas y cobros + frontend | CXC-1s, CXC-3c; se coordina con CXC-5 |
| **CXC-1d** «Deshacer un ingreso» | Punto 9 | backend + frontend | CXC-1s |

**CXC-1n:**
- Lista toda nota de crédito vigente y sin usar, con cualquier concepto, desde la emisión más antigua de lo pendiente hasta el día en que se encendió la cartera. Primero las del grupo «Cobros a clientes», como «Depósito de ventas»; las demás, a pedido. Las salidas por devolución a cliente y por cheque rechazado van aparte.
- Cada una se resuelve como «Es pago de un cliente» o «No es de la cartera» (con motivo), o queda pendiente, con cantidad y monto a la vista. No frena el ingreso de facturas, pero una nota del apagado sin revisar no se puede ligar (§24.8-Q).
- «Cobrar» ofrece ligar el depósito. Ligarlo no crea otro movimiento en el banco: solo pasa de la cuenta de su concepto a Clientes o a saldo a favor.
- Al cobrar con «Depósito», avisa sin bloquear si ya hay un crédito suelto de la misma cuenta y monto a pocos días: `cuentas-por-cobrar.cobros.dias_para_buscar_deposito` (empresa e instalación), predeterminado `7`; `0` lo apaga.
- Permiso propio, como en Cuentas por pagar (decisión del usuario, 2026-11-18), y auditoría de cada revisión.
- La parte de pantalla de §24.6-C: con la cartera apagada, Bancos todavía esconde «Cheque rechazado» y «Devoluciones a clientes», que el servidor sí acepta.
- Las tablas (propuestas: `revisiones_de_notas` y `funciones_de_empresa.cartera_encendida_en`) las cierra `arquitecto-de-datos` al diseñarlo. Sin Bancos, nada de esto aparece.

**Qué elige cada empresa y qué queda fijo**

| Regla | Cómo queda | Por omisión |
|---|---|---|
| Límite de crédito | Configurable por cliente y empresa (ya existe) | Sin límite, sin aviso |
| Consumidor final en la cartera | Configurable (ya existe) | `sin_cartera`: no va a la cartera |
| Vencimiento de lo ingresado | Condiciones del cliente (ya existe) | Contado desde la emisión |
| Aviso de depósito parecido | Configurable (CXC-1n) | 7 días; 0 lo apaga |
| Fechas, saldos, reversas, rastro y avisos de este paso | Fijo | Es exactitud de saldos y dinero del cliente: ninguna empresa debe poder apagarlo |

**Pruebas antes de unir** (PostgreSQL real; incluyen las siete de la revisión)

| # | Prueba | Resultado |
|---|---|---|
| 1 | Factura del 1-dic por Q1,120 ingresada el 5-ene | Al 31-dic: cartera 0 y sin cartera 1,120. Al 5-ene: al revés. La suma no cambia |
| 2 | La misma, pagada el 10-dic | Al 31-dic, neto 0: 1,120 sin cartera y 1,120 a favor |
| 3 | Cargo normal del 15-dic por Q1,000 y saldo a favor de Q300 ingresado el 5-ene | Aplicarlo con fecha de diciembre se rechaza; al 31-dic, neto 700 |
| 4 | Factura del 1-dic por Q1,120 y nota del 20-dic por Q112 registrada después del ingreso | Se aplica sola desde el día del ingreso; al 31-dic, neto 1,008 |
| 5 | Factura de Q1,120 con nota previa de Q112; se ingresa y se anula la nota. Aparte, la misma factura con una retención esperada de Q100 informada antes del ingreso y anulada después | Ingresa 1,008 y reaparecen 112, que entran como segundo cargo. Aparte: ingresa 1,020 y reaparecen 100 |
| 6 | Nota de Q300 ingresada y anulada | Registro 300, baja 300 y ninguna fila de anulación; las dos cuentas puente en cero |
| 7 | Factura de Q1,120 ingresada con Q500 cobrados, y anulada; también con un cruce y con una diferencia menor perdonada al cobrar | Q500 a favor, auditoría, evento, cruce y diferencia anulados |
| 8 | Anular con castigo, con diferencia perdonada aparte y con retención descontada | Se rechaza |
| 9 | Los cuatro casos del punto 8, antes y después del ingreso; el contado con la retención anulada; subir una retención ya descontada; anular la nota después de ingresar los Q18 que reaparecieron | Los montos de esa tabla; sale por aclarar por Q180; se rechaza; se muestra −Q18 |
| 10 | Uno de los elegidos falla; dos ingresos a la vez; documentos de otra empresa; anular el cobro mientras se anula la factura | Todo o nada; entra una sola vez; ni se ven ni se ingresan; una sola auditoría y un solo evento |
| 11 | Límite de crédito con cargos y saldos a favor en el mismo ingreso | Un aviso por cliente; sin límite, ninguno; nunca bloquea |
| 12 | El conteo del punto 7 con cada caso que cuenta y que no; textos con y sin Bancos y con y sin permiso en el libro | Lo que dicen las tablas |
| 13 | Cuenta sin Libro de ventas | Sin ruta, sin menú y sin enlace |
| 14 | Nota posterior sobre un documento con dos cargos; «Reflejar anulación de la SAT» de un documento ingresado al que le volvió saldo; evento del ingreso | Reparte del más antiguo al más nuevo; escribe su contrapartida; lleva los cinco datos |

**Orden sugerido, un commit cada uno:** (1) Libro de ventas: puntos 2 y 8, con la `0009`; (2) cartera: punto 1, con la `0019`; (3) punto 3 y su prueba de concurrencia; (4) bandeja: puntos 4 a 7, 10 y 11; (5) documentos.

**Cambios en la tabla de §24.5 y en otros documentos**
- **Fila CXC-1s:** no dice «hecho» hasta unir estas correcciones. Declara que no tiene qué ingresar hasta VYC-0Lb y que las notas de Bancos y deshacer el ingreso van en CXC-1n y CXC-1d.
- **Filas nuevas:** VYC-0Lb, CXC-1n y CXC-1d.
- **LV-3b:** al anular un documento ingresado, la retención con constancia pasa a «por anular por el agente» y lo cobrado queda a favor; se quita el rechazo provisional.
- **CXC-6:** una factura no entra dos veces, por saldo inicial y por la bandeja. A la empresa con mucha historia se le sugieren saldos iniciales a una fecha.
- **CXC-7** (se programa en la misma tanda; revisarlo al unir): usa el día de entrada y la `fecha` de cada aplicación, necesita el saldo libre de un cobro a una fecha, que hoy no existe, y al pie dice «No incluye Q x en Clientes sin auxiliar» (S-12).
- **CXC-8:** el castigo no puede ser anterior al día de entrada.
- **VCJ-12:** depende también de VYC-0Lb, CXC-1n y CXC-1d. El cobro anterior al ingreso entra como saldo a favor en su fecha y pasa a Clientes en la fecha de la aplicación. Anular lo cobrado son dos asientos con la misma fecha: la reversa de la venta contra Clientes, y de Clientes a saldo a favor. Un documento sin filas de anulación pero con bajas no está «Por clasificar». Si la SAT anuló antes, libro y cartera usan la misma fecha; la define con `contador-guatemala`.
- **VC-QA:** apagar y encender la cartera con pagos en medio.
- **§24.3, §24.6-C y §24.8-Q:** donde dicen «notas con conceptos reservados», se lee «toda nota de crédito vigente y sin usar» (CXC-1n).
- **«CXC-1s: decisiones y pendientes»:** se quitan los pendientes de la fecha, del límite y del evento; el reporte pasa a VYC-0Lb; `cobro_sin_auxiliar` sigue fuera (P-L1 a).
- **`pendientes-ventas-y-cobros-2026-11-30.md`:** la línea 19 y la parte de Bancos de la 18 pasan a CXC-1n; la 200, a VYC-0Lb; la 201 y la 202 quedan respondidas aquí.
- **`docs/DONDE-QUEDAMOS.md`, «Obligatorio antes del primer cliente»:** se suman VYC-0Lb, CXC-1n y CXC-1d.

#### CXC-1s: Respuesta del representante del usuario (2026-12-23), segunda revisión

_Va después de la respuesta del 2026-12-22 y precisa sus puntos 1, 7, 8 y 11. Nada se escala al dueño, que puede revisar y cambiar estas respuestas. No hay variables de configuración ni migraciones nuevas: la `cuentas-por-cobrar/0019` y la `libro-de-ventas/0009` quedan como están._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. La retención es de la factura, no de un cargo. Las notas de débito y de abono sin aclarar se cuentan. El evento del cobro lleva la fecha de efecto en cada aplicación y también en cada retención; si no, el mayor de Clientes no cuadra con la cartera al cierre. Sin efecto fiscal. Confirma los montos de las pruebas 3, 4, 5, 6 y 9. No pudo leer el texto del Decreto 27-92: en pantalla no se cita ningún artículo |
| `arquitecto-de-datos` | Sin migración nueva. La retención no se parte entre cargos, porque `retenciones_aplicadas_retencion_unica` permite una sola fila vigente por retención. Las notas de crédito sin cliente se suman hoy por error como ventas a consumidor final. La tabla `castigos` ya existe, así que ese rechazo se prueba con PostgreSQL |
| `representante-del-usuario` | Conforme con ambos. Donde no coinciden: no se reparte la retención (arquitecto) y las notas de débito y de abono van cada una en su propio grupo |

Los hallazgos 1, 2, 5 y 6 se comprobaron leyendo el código; no se corrieron pruebas.

**1. Retención del libro con dos cargos de la misma factura (hallazgos 1 y 5).** Se descuenta de cualquier cargo vigente de ese documento del libro y de ese cliente.

| Caso | Qué hace el servidor |
|---|---|
| Viene `cargoId` | Lo acepta si es un cargo vigente del mismo documento y cliente. Si no, `RetencionDeOtroCargo` |
| No viene (**predeterminado**) | El cargo más antiguo donde quepa entera: su saldo menos lo que ese mismo cobro ya le aplica en dinero, otras retenciones y diferencias perdonadas. Primero se ubican las retenciones que sí traen `cargoId` |
| No cabe en ninguno, pero sí en la suma de los cargos | Se rechaza y el mensaje da la salida: «La retención de Q x no cabe completa en ninguno de los cargos de esta factura. Quite parte de lo cobrado de uno y aplíquelo al otro para dejarle lugar» |
| No cabe ni en la suma | Se rechaza con `RetencionMayorQueElSaldo`, como hoy |

- **No se parte entre cargos:** se descuenta una sola vez y tiene una sola constancia.
- **Consulta:** una lectura propia de los cargos vigentes del documento con su saldo, sin bloquear. `buscarPorDocumentoDeLibro` no cambia, porque tiene otros usos. Con los cargos ya bloqueados se confirma que cabe.
- **Pantalla:** con un solo cargo con saldo no pregunta nada. Con dos o más, aparece escogido el propuesto y se puede cambiar. Siempre manda `cargoId`. `diferencia-menor.ts` resta la retención solo en el cargo escogido: restarla en los dos propone una diferencia equivocada, y lo perdonado es un gasto.
- **Configurable:** nada. Es la exactitud del saldo, y el usuario elige en cada cobro.
- **Por qué:** el punto 8 manda anular la retención, ingresar lo que vuelve e informarla de nuevo; ese camino tiene que terminar. El orden sigue el punto 11.

**2. Notas de débito y de abono sin decir cómo se cobraron (hallazgo 2).** Cuentan las dos. La condición es `tieneCartera(tipo)`, no la lista de facturas que admiten nota. Reemplaza la primera fila de la tabla del punto 7; siguen fuera los recibos y la factura especial.

| Grupo | Texto (con su singular) |
|---|---|
| Facturas | El de hoy |
| Notas de débito (nuevo) | «Hay N notas de débito por Q x que no dicen cómo se cobraron» |
| Notas de crédito | «Hay N notas de crédito por Q x que no dicen cómo se liquidaron» (se corrige el plural: hoy dice «se liquidó») |
| Notas de abono (nuevo) | «Hay N notas de abono por Q x que no dicen cómo se liquidaron» |

- Los grupos no se suman ni se restan entre sí: unos suben la deuda y otros la bajan. «No hay nada pendiente de ingresar» sale solo si no hay nada por ingresar y todos los grupos con alarma están en cero.
- **Sin cliente, con `sin_cartera`:** la nota de débito va a la línea de consumidor final, como la factura. Las de crédito y abono dejan de sumarse como ventas y van en un grupo informativo propio, sin alarma: «Además hay N documentos de venta a consumidor final por Q x que no van a la cartera, y M notas que los rebajan por Q y». Si solo hay notas, sale solo esa parte.
- **Sin cliente, si la empresa manda el consumidor final a la cartera:** cada tipo cuenta en su grupo. La factura cambiaria sigue contando siempre.
- **VYC-0Lb** clasifica también estos dos tipos, y su filtro en la lista debe mostrar lo mismo que aquí se contó.
- **Configurable:** solo `libro-de-ventas.destino.consumidor_final`, que ya existe (por omisión, `sin_cartera`).
- **Por qué:** todo total dice lo que deja fuera (S-12), y §24.10-L2 ya pone la nota de débito entre lo que carga y la de abono entre lo que abona. Omitirlas no estaba decidido.

**3. Fecha de efecto en `cuentas-por-cobrar.cobro_registrado` (hallazgo 6).** Se corrige en este paso; hoy nadie escucha el evento y no hay compatibilidad que cuidar.

| Dato del evento | Fecha |
|---|---|
| El cobro | La real, la del recibo (no cambia) |
| Cada aplicación: `fecha`, obligatoria | La misma que se guarda en su columna. Se calcula una sola vez para la fila y el evento |
| Cada retención: `fecha`, obligatoria | Su fecha de efecto en Clientes: la más reciente entre la del cobro y el día de entrada del cargo. No se guarda, porque se deduce |

- **Precisa el punto 1:** en la cartera, la retención conserva la fecha del cobro y los cortes no cambian. En el mayor sí hacía falta: una retención descontada el 10 de diciembre abonaría Clientes en diciembre por un cargo que entra el 5 de enero.
- **`saldoAFavorCentavos`** conserva su significado: lo que sobra después de aplicar todo. El TSDoc del contrato debe decir que el saldo a favor en la fecha del cobro es ese sobrante más las aplicaciones con `fecha` posterior.
- Lo cumplen todos los que publican el evento. En los pagos en caja, las fechas son la del cobro.
- **Configurable:** nada. Es la cuadratura entre la cartera y el mayor, igual para todo régimen.

**4. Pruebas (hallazgos 3 y 4).** Se escriben antes de unir, con PostgreSQL real. No hay excepción para el castigo: se siembra la fila con `bdPropietario`, y la diferencia perdonada aparte se registra o se siembra. CXC-8 repite la del castigo con su caso de uso.

| Tema | Pruebas |
|---|---|
| Tabla del 2026-12-22 | Lo que falta de la 3 a la 9 y de la 14. Montos confirmados por el contador: 700; 1,008; ingresa 1,020 y reaparecen 100; cuentas puente en cero; 9,918; −18 |
| Reglas de Libro de ventas | Rechazo `retencion_descontada_al_ingresar`; aviso «Quedan Q x por ingresar…» al anular o ajustar una retención y al registrar una nota; «Reflejar anulación de la SAT» con su contrapartida; `resueltoPorLaCartera` en `libro-de-ventas.documento_anulado` |
| Retención con dos cargos | Primer cargo en cero y segundo de Q180, con y sin `cargoId`; los dos con saldo; dos retenciones en un cobro; `cargoId` de otra factura, de otro cliente y de un cargo anulado; no cabe entera en ninguno; la diferencia menor la resta una sola vez |
| Por aclarar | Cada tipo en su grupo; sin cliente, con las dos opciones de consumidor final; bandeja vacía con una sola nota de débito por aclarar |
| Evento del cobro | Factura del 1-dic pagada el 10 e ingresada el 5-ene, con y sin retención: cobro del 10-dic, aplicación y retención del 5-ene, y la de la aplicación igual a la fila guardada. Un cobro con un cargo normal y uno ingresado: dos fechas. Cargo normal y pago en caja: todas iguales |

**Se anota en VCJ-12** (no frena este paso):
- `contador-guatemala` define la contrapartida de la retención entre la fecha del cobro y la del ingreso.
- La reversa de una aplicación no puede quedar antes que la aplicación: si se anula con fecha 10-dic un cobro aplicado el 5-ene, esa aplicación se revierte el 5-ene o después.
- Al cierre, un cliente puede tener saldo a la vez en Clientes y en saldos a favor por una factura ya pagada. El contador propone avisarlo y presentarlo neto por cliente; se decide al diseñar ese paso.

**Fila CXC-1s de §24.5:** no dice «hecho» hasta unir estas correcciones y sus pruebas.

#### VCJ-4i: decisiones y pendientes (2026-12-22, servidor)

**Venta.** `RegistrarVenta` ordena **una sola** `inventarios.registrar_salida_por_venta` (origen = la venta) con las líneas de
`descarga = 'existencia'` (artículo, platillo por existencia y componentes de combo), antes de tomar el número (§25.4), y guarda en la venta
`documento_de_inventario_id` y `costo_al_registrar`, y en cada línea `estado_de_descarga` y su costo. La respuesta nunca lleva costos. Sin
migraciones.

1. **Sin existencia** (`inventario.sin_existencia`): la orden corre en un punto de guardado. Con `descarga_pendiente` se apartan las líneas del
   artículo que no alcanzó (quedan `pendiente`) y se reintenta con las demás; con `bloquear`, error `sin_existencia` y no se guarda nada. Solo la
   existencia deja pendiente: mes cerrado, bodega en conteo, fecha anterior al inicio o lote sin elegir rechazan la venta.
2. **Sin control de existencias** (función apagada o sin Inventarios): `requiere_inventarios`. **Receta:** `requiere_produccion` hasta REC-5.
3. **Bodega:** `caja_sin_bodega` y `usuario_sin_bodega_de_la_caja`. **A la caja directa ahora se le puede cambiar la bodega y la localidad**
   (nombre y estado siguen fijos, `caja_directa_intocable`): sin eso, una empresa sin caja no podía vender mercadería. §24.3 solo prohíbe
   cambiar su clase e inactivarla.
4. **Lotes:** la línea pedida admite `loteId`. Desde VCJ-6 la venta guarda el lote elegido (`lotes_de_linea_de_venta`). Un combo con un componente con lotes no se puede
   vender (`lote_obligatorio`).
5. **Mostrador:** `GET /cuentas-por-cobrar/mostrador/:cajaId/existencias` (`ventas.crear`): control, `sinExistencia`, `problema`, bodega y,
   por artículo, disponible en la unidad base, si maneja lotes y sus lotes. Sin costos.

**Anular (§11.2).** Si la venta lleva mercadería (líneas `hecha` o `pendiente`) la solicitud exige `mercaderia: { volvio, causa }`
(`falta_saber_si_volvio`); `causa` es `error_de_registro`, `merma` o `salida_especial`, y con las dos últimas va `causaConcreta` (ver la
respuesta del representante, abajo). Volvió o nunca salió: se anula la salida desde su origen;
con el mes cerrado, `devolucion_de_venta` con fecha de hoy. Las líneas quedan `revertida` (lo pendiente, `no_aplica`). Para devolver hay que ver
la bodega; con Inventarios desactivado se rechaza (`requiere_inventarios`).

- **Merma y salida especial: la salida de la venta se queda en el kardex** (con aviso, y el de IVA en la especial) en vez de revertirla y crear
  otro documento. Así no queda existencia fantasma (S-01). La respuesta queda en la auditoría de la anulación.

**Acciones de §24.2.** `POST …/productos/vender-sin-control` (`productos.vender-sin-control`; solo con el control apagado,
`control_de_existencias_encendido`) y `POST …/productos/:id/vincular-articulo` (`productos.editar`; exige el control). Ambas auditan `corregir`
y son las únicas que cambian el tipo de un producto con ventas.

**Pendiente:**

- **VCJ-6:** bandeja «Por descargar» y `inventarios.revisar_cierre_del_mes`: **hoy el mes del inventario se puede cerrar con descargas
  pendientes**. La descarga posterior usa como origen la línea, así que `AnularVenta` deberá anular también esas salidas.
- **VCJ-4j:** reclasificar la salida de una venta anulada por merma o salida especial al documento de Inventarios que corresponda. El dictamen de
  `contador-guatemala` ya está dado (respuesta del representante, abajo).
- **VCJ-14:** el movimiento de cada línea no se guarda; se lee del documento de la salida, en el orden de las líneas que descargan.
- Aviso `usuario_sin_bodega_de_la_caja` al asignar una caja, y la ruta del mostrador para quien solo tiene `ventas.crear` (pendiente de VCJ-4c).

#### VCJ-4i: pantallas (2026-12-22, cliente)

- **Mostrador:** cada producto dice cuánto hay en la bodega de la caja; lo que no se puede vender se ve apagado y explica qué hacer; con
  `descarga_pendiente` avisa que quedará por descargar. La línea elige el lote (primero el que vence antes entre los no vencidos) y advierte si no alcanza o está por vencer;
  los vencidos se ven apagados y no cuentan como disponibles. Con el
  control apagado, lo que descarga existencia no se ofrece.
- **Anulación:** «¿Volvió la mercadería?», la causa si no volvió y qué pasará con el inventario. La ficha muestra lo que falta descargar y los
  avisos del servidor.
- **Productos:** acción en lote «Vender sin control de existencia» (vienen todos marcados) y «Vincular a un artículo» en la ficha.
- **Cajas:** la caja directa se edita solo en bodega y localidad; la ventana de accesos recuerda que falta el acceso a la bodega.
- **Sigue pendiente del servidor:** el aviso `usuario_sin_bodega_de_la_caja` al asignar y la ruta del mostrador para quien solo tiene
  `ventas.crear`.

**Correcciones de la revisión (2026-12-22).** Un lote vencido lo rechaza el servidor con `lote_vencido` antes de ordenar la salida. La
respuesta de existencias del mostrador suma `hoy` y `diasDeAviso`. Para devolver la mercadería, la salida se lee junto con sus bodegas a la
vista: antes, quien no veía la bodega recibía `no_encontrado` en vez de `usuario_sin_bodega_de_la_caja`. **Pendiente:** VCJ-4j (reclasificar)
y VCJ-6 (lote vencido en la descarga posterior y opción `autorizar`; hasta entonces todas las empresas bloquean).

#### VCJ-4i: Respuesta del representante del usuario (2026-12-22)

Respondida con los dictámenes de `contador-guatemala` y `arquitecto-de-datos` de la misma fecha. El dueño puede revisarla y cambiarla.

**Resumen de los dictámenes**

- **`contador-guatemala`:**
  - Una venta anulada no puede conservar costo de ventas: el hecho es una pérdida, un retiro o una donación. §11.2 es correcto, salvo sus numerales de la Ley del IVA (art. 3): **retiro, num. 6; faltante o merma, num. 7; donación, cortesía o muestra, num. 9**.
  - El IVA del faltante nace al descubrirlo; por eso el documento lleva la fecha de la anulación. El ajuste nace aprobado, y la falta de soporte se avisa y no bloquea.
  - Vender al público producto vencido está prohibido (Decreto 006-2003, art. 16 e; multa en el art. 70 a): se bloquea en el servidor.
  - Prefería reclasificar en este paso. Aceptó un paso propio con cuatro condiciones, que se adoptan abajo.
- **`arquitecto-de-datos`:**
  - Se mantiene §11.2 y se implementa en un paso propio antes de VCJ-12, con una orden nueva de Inventarios y migraciones. Hoy no hay asientos malos, porque la regla `inventarios.salida_por_venta` responde `en_espera`.
  - Proponía dejar la merma `por_aprobar` con la salida de venta vigente hasta aprobarla, y fechar con la venta si el mes está abierto. En ambos puntos prevalece el contador.
  - Los lotes vencidos se corrigen en VCJ-4i, sin migración. Su opción `avisar` se descarta: pidió retirarla si se confirmaba una prohibición general, y el contador la confirmó.

**1. Anular con «no volvió» por merma o salida especial**

**Decisión:** §11.2 sigue vigente, con los numerales corregidos. Dejar la `salida_por_venta` en el kardex es una **desviación provisional**, que resuelve el paso nuevo **VCJ-4j**.

*Ahora, en VCJ-4i:*

- Las dos causas se siguen ofreciendo; quitarlas empujaría a contestar en falso «volvió» o «error de registro».
- Se pide también la causa concreta, y se guarda con la respuesta en la auditoría de la anulación:
  - merma: `perecedero_o_vencimiento`, `caso_fortuito`, `robo_o_hurto` o `sin_causa_exceptuada` (predeterminada);
  - salida especial: `retiro_del_dueno`, `donacion` o `muestra`, sin predeterminado. En pantalla: «se lo llevó el dueño», «se regaló o fue cortesía», «fue muestra».
- El aviso dice que la causa quedó anotada, que la venta anulada todavía figura en Inventarios como salida por venta y que, mientras se clasifica, no se registre otra salida (se descontaría dos veces).
- El aviso de IVA no supone régimen general: «Según el régimen de IVA de la empresa, este hecho puede requerir factura». No cita artículos de ley (respuesta del 2026-12-23, VCJ-4j, punto 4).
- Ayuda de la pregunta: «Si volvió dañada, márquela como volvió y registre después el ajuste». Si el cliente tiene la mercadería y no pagó, la venta no se anula.

*En VCJ-4j:*

1. **Una sola transacción:** se quita la `salida_por_venta` y se registra el documento correcto en la misma bodega, artículo, lote y cantidad. Si algo falla, no se anula nada. Con el mes abierto se anula la salida desde su origen; con el mes cerrado, `devolucion_de_venta` de hoy al costo de la salida original.
2. **Fecha del documento nuevo:** la de la anulación. Sale al costo del método a esa fecha; una diferencia pequeña con el costo original se acepta.
3. **Merma:** `ajuste` de faltante **ya aprobado**. Nunca queda `por_aprobar`, porque la existencia volvería a aparecer (S-01).
   - Lo registra quien anula y lo aprueba quien autoriza la anulación (VJ-P12), que debe tener `inventarios.ajustes.aprobar`. Si no lo tiene, se rechaza y el mensaje dice qué permiso falta.
   - En un negocio de una sola persona se permite y queda `autoaprobada`: en este flujo manda VJ-P12 sobre `inventarios.ajustes.aprobar_lo_propio`.
   - El reporte de ajustes lo marca «por venta anulada», con quién autorizó.
4. **Soporte de la merma:** número y archivo se piden y su falta **se avisa, no bloquea**. Como el acta o la denuncia puede tardar, se podrá **completar el soporte de un ajuste ya aprobado**, con `inventarios.ajustes.aprobar` y auditoría. Con el mes abierto se recalcula `requiere_factura` y se informa a Contabilidad; con el mes cerrado el soporte solo se archiva y se avisa al contador. El `arquitecto-de-datos` define el mecanismo.
   - *Reemplazada (respuesta del representante a CT-INV-bc, 2026-12-22, en `diseno-contabilidad.md`):* número y archivo se
     piden, y su falta se avisa sin bloquear. El soporte se completa después con la ruta de CT-INV-b, con el mes abierto o
     cerrado. La marca «Requiere factura» no cambia sola: la resuelve una persona (INV-SF). Contabilidad sigue §CT-INV-b.9.
     J-P2 = a. La orden usa el texto de «Aprobar» de su decisión 1; la ayuda al anular (J.11) es: «Si ya la tiene, adjúntela
     ahora. También puede completarla después en Inventarios. En el régimen general del IVA, el faltante queda marcado
     «Requiere factura» aunque la complete después.» Al unir VCJ-4j, ajustar J.5, J.10 y J.11, y quitar
     `AVISO_DE_MERMA_SIN_SOPORTE` y su sustitución.
5. **Salida especial:** `salida_especial` inmediata. El soporte escrito es obligatorio, como ya lo es en Inventarios. Quien anula o quien autoriza debe tener el permiso de Inventarios para registrarla.
6. **IVA:** `requiere_factura` y el aviso salen de `ReglaDeIva` (§6.8 de Inventarios), según el régimen vigente a la fecha del hecho. Una venta de control anulada por merma sin soporte sí la requiere en el régimen general.
7. **Falla cerrado** si quien anula no ve la bodega o Inventarios está desactivado, igual que con «volvió».
8. **Líneas `pendiente`:** nunca salieron, así que no se reclasifican. Pasan a `no_aplica` con su aviso.
9. **Venta formal:** anular el DTE no sustituye la factura del retiro, la donación o el faltante.
10. **Datos:** orden nueva en Inventarios (`inventarios.reclasificar_salida_por_venta`), idempotente, con la anulación como origen; renglones y lotes salen de la salida original. La venta guarda `destino_de_la_mercaderia` y la causa concreta. El arquitecto ajusta su propuesta de tablas a que el ajuste nace aprobado y revisa los `check` de origen.
11. **Contabilidad:** sin regla nueva; se usan los eventos `ajuste_aprobado` y `salida_especial`.

**Configurable por empresa:** nada nuevo; bastan el régimen de IVA y los permisos existentes.
**Fijo:** que una venta anulada no conserve su salida por venta como destino final y que se indique la causa, porque es el registro correcto del hecho y no una preferencia. También que este ajuste nazca aprobado, para no crear existencia fantasma.

**Por qué:** aplica VJ-P12, CV-8, S-01 e INV-A6, ya acordados. El dueño prefiere lo correcto en lo contable y no tocar meses cerrados. Sin clientes todavía, el paso aparte no perjudica a nadie si va antes de reportes, contabilidad y producción.

**2. Lotes vencidos en el mostrador**

**Decisión:** un lote vencido nunca se preselecciona y, por omisión, no se puede vender. Lo valida el servidor; la pantalla solo ayuda. Entra en VCJ-4i.

1. **Vencido:** fecha de vencimiento **anterior** a la fecha de la venta. El día del vencimiento todavía se vende; un lote sin fecha no se considera vencido. En la descarga posterior (VCJ-6) se compara con la fecha de la venta o la de entrega, la que sea posterior.
2. **Preselección:** el primer lote no vencido con existencia, por fecha de vencimiento; los lotes sin fecha, al final.
3. **En la lista:** los vencidos se ven apagados con «Vencido el dd/mm/aaaa» y no cuentan como disponibles.
4. **Solo quedan vencidos:** no se preselecciona ninguno y se dice «Solo queda producto vencido». El mensaje remite a Inventarios para devolverlo al proveedor, darlo de baja con un ajuste `perecedero_o_vencimiento` y su acta, o corregir la fecha si se digitó mal.
5. **Servidor:** rechaza con `lote_vencido`. **Nunca pasa a `descarga_pendiente`**: no falta existencia, está vencida.
6. **Por vencer** dentro de `inventarios.vencimientos.dias_de_aviso`: solo aviso.

**Configurable por empresa:** `cuentas-por-cobrar.inventario.lote_vencido`.

- `bloquear`: **predeterminado**.
- `autorizar`: segunda persona, permiso propio, motivo y auditoría, con las autorizaciones de §4.8. Para qué sirve quedó en el punto 5 de «VCJ-6: Respuesta del representante del usuario» (alimento para animales, reproceso o reciclaje). Entra con **VCJ-6**; la variable se declara entonces, cuando existan los dos valores. Hasta ese paso, todas las empresas bloquean.
- No existe «solo avisar»: facilitaría lo que la ley prohíbe.

**Por qué:** el dueño quiere avisos cuando el riesgo es bajo y bloqueos cuando es alto. Vender medicina o alimento vencido daña al comprador y está prohibido. No se encontró una respuesta anterior suya sobre esto.

**3. Pruebas**

- **En VCJ-4i, las seis de la revisión:** combo y platillo por existencia que descarguen, con el mismo artículo suelto y dentro del combo; artículo con lotes, `lote_obligatorio` y lotes en la respuesta del mostrador; anular con `error_de_registro`; anular con líneas `pendiente`; reintento ante `SinExistencia` que responde con la venta que ganó; anular con «volvió» sin ver la bodega o con Inventarios desactivado.
- **En VCJ-4i, las de lotes vencidos:** preselección del no vencido; lote que vence hoy (se vende) y que venció ayer (se rechaza); venta con fecha anterior al vencimiento; solo lotes vencidos; `descarga_pendiente` con un lote vencido (rechaza y no deja pendiente).
- **En VCJ-4j:** merma y salida especial con el mes abierto y cerrado; existencia igual antes y después; ninguna `salida_por_venta` vigente sin compensar; autorizador sin `inventarios.ajustes.aprobar`; negocio de una sola persona; `requiere_factura` con y sin débito fiscal; completar el soporte después; repetir la orden no duplica.

**Cambios en la tabla de §24.5**

| Paso | Contenido | Agente | Depende de | En paralelo con | Preguntas |
|---|---|---|---|---|---|
| **VCJ-4j** (nuevo) | Anular con «no volvió»: reclasificar la salida por venta a ajuste o salida especial (§11.2), completar el soporte de un ajuste aprobado, `destino_de_la_mercaderia` y sus pantallas. **Antes de la primera empresa en producción** **De VCJ-6:** reclasificar una venta que tiene varias salidas (prueba: anular con el mes cerrado una salida y otra en mes abierto). | backend + frontend | VCJ-4i | VCJ-5 | — (respondidas 2026-12-22) |

- **VCJ-7** y **VCJ-12** suman **VCJ-4j** a sus dependencias.
- **VCJ-6** suma la validación de lote vencido en la descarga posterior y la opción `autorizar`; debe dejar visibles las líneas que pasaron a `no_aplica`.
- En la fila «No volvió» de §11.2, «art. 3 nums. 7 y 9» se cambia por «art. 3: retiro, num. 6; merma o faltante, num. 7; donación, cortesía o muestra, num. 9; según el régimen de la empresa».
- En la nota de VCJ-4i, el pendiente «Reclasificar…» queda asignado a VCJ-4j, y la confirmación de `contador-guatemala` se da por cumplida con su dictamen.

#### VCJ-4j: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para «VCJ-4i: Respuesta del representante del usuario» (punto 1, «En VCJ-4j», y punto 3) y §11.2. No cambia lo
respondido. Quedan dos preguntas, en J.10, que no frenan el paso. «J.n» es una parte de esta sección.

**J.0 En resumen**

- Al anular con «no volvió» por merma o salida especial, Ventas manda **una** orden nueva a Inventarios,
  `inventarios.reclasificar_salida_por_venta`, dentro de la transacción de la anulación. Inventarios quita la `salida_por_venta` y registra, con
  fecha de hoy, el documento correcto: un `ajuste` de faltante **ya aprobado** o una `salida_especial`. Si algo falla, la venta sigue vigente.
- **Tablas nuevas:** ninguna. Inventarios cambia restricciones e índices, sin columnas. Ventas suma dos columnas a `ventas`.
- **Permisos, configuración, RLS y reglas contables nuevas:** ninguna.
- Completar el soporte después **ya existe** (CT-INV-b) y se reutiliza. Lo nuevo es poder adjuntarlo al anular.
- La base de desarrollo tiene 0 ventas y 0 documentos de Inventarios. Los `check`, el relleno y el control de J.6 se probaron con consultas de
  solo lectura.

**J.1 Qué pasa en cada caso**

| Respuesta | La `salida_por_venta` | Documento nuevo | Líneas de la venta |
|---|---|---|---|
| Volvió, o error de registro | Como hoy: se anula; con su mes cerrado, `devolucion_de_venta` de hoy | Ninguno | `hecha` → `revertida` |
| Merma | Lo mismo | `ajuste` aprobado (faltante), con fecha de hoy | `hecha` → `revertida` |
| Salida especial | Lo mismo | `salida_especial`, con fecha de hoy | `hecha` → `revertida` |
| Cualquiera, en las líneas `pendiente` | No hay | Ninguno | `pendiente` → `no_aplica`, con su aviso |

- «Su mes» es el de la salida en Inventarios. `revertida` significa que la salida por venta de la línea ya no cuenta, también si la reemplazó otro
  documento.
- Con merma o salida especial, la existencia queda igual antes y después. El documento nuevo sale al costo del método de hoy; la diferencia con el
  costo original se acepta (respuesta, n.º 2).
- La solicitud sigue mandando `volvio`, `causa` y `causaConcreta`. Al guardar, el destino es `volvio` o la `causa`, y la causa del destino es la
  `causaConcreta`.

**J.2 Inventarios: restricciones e índices** (migración `0035`; la genera `bd:generar`, sin SQL a mano ni relleno)

| Objeto | Hoy | Queda | Para qué |
|---|---|---|---|
| `documentos_origen_segun_clase` (check) | Origen opcional solo en `costo_adicional` y `rebaja_de_costo` | Opcional en cuatro clases: esas dos, `ajuste` y `salida_especial` (lista nueva `CLASES_CON_ORIGEN_OPCIONAL` en `dominio/documento.ts`); el resto, igual | Decir qué módulo lo ordenó |
| `documentos_reclasificacion_ligada` (check nuevo) | — | `clase not in ('ajuste','salida_especial') or (modulo_de_origen is null) = (documento_relacionado_id is null)` | Con origen, siempre dice qué salida reemplaza |
| `documentos_reclasificacion_unica` (único parcial nuevo) | — | `(empresa_id, modulo_de_origen, documento_de_origen_id) where clase in ('ajuste','salida_especial') and modulo_de_origen is not null and estado = 'vigente'` | `documentos_origen_unico` es por clase: no impediría un ajuste **y** una salida especial del mismo origen |
| `ajustes_origen` (check) | `manual`, `conteo` | Suma `venta_anulada` (`ORIGENES_DE_AJUSTE`) | Lo marca el reporte |
| `ajustes_venta_anulada_aprobado` (check nuevo) | — | `origen <> 'venta_anulada' or estado in ('aprobado','anulado')` | La base garantiza que nunca queda `por_aprobar` (S-01) |
| `lineas_de_ajuste_soporte_unico` (único parcial) | `where soporte_archivo_id is not null` | `where soporte_archivo_id is not null and con_soporte is not true` | Todas las líneas del ajuste llevan la misma acta (J.4) |
| `lineas_de_ajuste_soporte_idx` (índice nuevo) | — | `(soporte_archivo_id) where soporte_archivo_id is not null` | La llave a `core.archivos` sigue con índice |

- `CLASES_CON_ORIGEN` **no se amplía**: esas clases llevan origen siempre, y una prueba compara la lista entera.
- Revise que el SQL generado quite y vuelva a crear los dos `check` y el índice que cambian.
- Datos existentes: ninguna fila lo incumple. RLS igual (empresa y bodega; el documento nuevo lleva la misma bodega). Privilegios: sin cambio.

Qué se guarda:

| Dónde | Valor |
|---|---|
| `documentos.fecha`, `bodega_id` | Hoy (la fecha de la anulación) y la bodega de la salida original |
| `modulo_de_origen`, `documento_de_origen_id` | `cuentas-por-cobrar` y el mismo origen de la salida que reemplaza: la venta (desde VCJ-6, también la línea descargada después) |
| `documento_relacionado_id` | La salida original |
| `causa`, `soporte`, `entregado_a` | Solo en `salida_especial` |
| `observaciones` (también en `ajustes`) | «Venta CV-000123 anulada: {motivo}»; cabe en 500 |
| `requiere_factura` | `reglaDeIva` con el régimen de hoy (J.5) |
| `ajustes` | `origen = 'venta_anulada'`; `estado = 'aprobado'` **desde el `insert`**; `aprobado_por` = quien autorizó; `aprobado_en` = ahora; `creado_por` = quien anula |
| `lineas_de_ajuste` | Una por movimiento de la salida, sin juntar: artículo, lote, cantidad negativa, causa y soporte. Costo, `movimiento_id` y marcas los completa el aprobador |

- **«La anulación como origen»:** la anulación no es una fila; su identidad es la venta.
- **Un documento nuevo por cada salida:** conserva su bodega y nunca pasa de 200 renglones, porque la salida tampoco.

Descartado: ligar solo con `documento_relacionado_id` (no dice quién lo ordenó ni da idempotencia); una columna `venta_id` en Inventarios (ciclo entre
módulos); cambiarle la clase a la salida (reescribe el kardex y no sirve con el mes cerrado); insertar `por_aprobar` y aprobar enseguida (la base no
podría prohibir el estado intermedio).

**J.3 La orden `inventarios.reclasificar_salida_por_venta`**

Contrato en `core/contratos/inventarios-ordenes.contratos.ts`; la atiende `composicion/ventas.ts` de Inventarios.

| Dato | Tipo | Regla |
|---|---|---|
| `modulo` | texto | `cuentas-por-cobrar` |
| `origenes` | uuid[] | El origen de cada salida vigente de la venta; mínimo uno, sin repetir |
| `fecha` | fecha | Hoy |
| `motivo`, `referencia` | texto ≤ 300 y ≤ 100 | El motivo de la anulación y «Venta CV-000123» |
| `autorizadoPor` | uuid | De la autorización **consumida**; nunca de la solicitud |
| `hecho` | objeto | `{ tipo: 'merma', causa, soporteNumero, soporteArchivoId }` o `{ tipo: 'salida_especial', causa, soporte, entregadoA }`, con las causas que ya usa Inventarios |

Respuesta: `{ documentos: [{ origenId, documentoId, clase, numero, ajusteId, numeroDeAjuste }], requiereFactura, avisos }`. **Nunca lleva costos.**

Pasos de `ReclasificarSalidaPorVenta` (`aplicacion/casos-uso/ventas/`):

1. **Permisos** (abajo), antes de tomar candados de Inventarios: `PermisosDeUsuario.enCuenta` usa otra conexión.
2. **Idempotencia**, por origen: si ya tiene un documento vigente de la misma clase y causa (en la merma, la de sus líneas), responde con él y no
   publica nada; si es otra, `salida_ya_reclasificada`.
3. Busca la `salida_por_venta` vigente de cada origen. Si falta o no se ve su bodega, `no_encontrado`.
4. En merma, reclama el archivo (J.4) y toma el correlativo `inventarios.ajustes`, uno por salida, **antes** de los artículos: es el orden de
   `RegistrarAjuste` cuando aprueba en el mismo paso.
5. Bloquea **de una vez** los artículos de todas las salidas y vuelve a leer. Aquí se sabe si cada mes está cerrado.
6. Quita cada salida. Mes abierto: `AnularDocumento('salida_por_venta', sinDevoluciones)` con `moduloDelOrigen`. Mes cerrado:
   `devolucion_de_venta` de hoy, con el mismo origen, por la cantidad menos lo ya devuelto; se arma desde los movimientos y sin
   `ResolutorDeRenglones`, para que un artículo inactivo no lo impida.
7. **Después** registra el documento nuevo, por la misma cantidad que se acaba de quitar. El orden importa: la devolución se ordena dentro del día
   con las salidas y manda la secuencia; al revés, la existencia pasaría por negativo.
8. Publica en orden: `documento_anulado` o `devolucion_de_venta`, `costo_recalculado` si hubo, y `ajuste_aprobado` o `salida_especial`.

- Es una orden con varios orígenes, y no una por salida: la segunda tomaría el correlativo con artículos ya bloqueados y dos anulaciones podrían
  esperarse en círculo.
- Dos órdenes a la vez del mismo origen no ocurren (la venta está bloqueada `for update`); si ocurrieran, el único parcial rechaza la segunda.
- Bodega inactiva o en conteo, o el mes de hoy cerrado: falla todo, con el mensaje de Inventarios.

Permisos:

| Caso | Quién | Permiso |
|---|---|---|
| Merma | Quien autoriza | `inventarios.ajustes.aprobar` |
| Salida especial | Quien anula **o** quien autoriza | `inventarios.salidas-especiales.crear` |

- Los comprueba **Inventarios**, que es el dueño: `aprobado_por` afirma que esa persona podía aprobar, y así vale también para quien mande la orden
  mañana (VCJ-9, VCJ-14). Es la única excepción a «las órdenes no piden permiso» (ARQUITECTURA §4.8); se anota allí en el paso 10. La otra opción,
  que lo revise Ventas, no toca esa regla, pero deja que otro módulo escriba un aprobador sin que Inventarios lo compruebe.
- No se exige `inventarios.ajustes.crear` ni se consultan `requiere_aprobacion` y `aprobar_lo_propio`: aquí manda VJ-P12. Si anula y autoriza la
  misma persona, también necesita el permiso y queda `autoaprobada`.
- No se exige que quien autoriza vea la bodega: la respuesta solo lo pide de quien anula, y quien autoriza ya debe usar la caja.
- Superacceso: como en `AnularVenta`, cuentan los roles y los permisos directos de la cuenta.

| Error | HTTP | Cuándo y mensaje |
|---|---|---|
| `falta_permiso_para_reclasificar` | 422 | Con `detalles.permiso`. Merma: «Quien autoriza también aprueba el faltante y le falta el permiso «Aprobar o rechazar los ajustes de faltantes y sobrantes». Pida que autorice alguien que lo tenga». Salida especial: «Usted o quien autoriza necesita el permiso «Registrar salidas especiales de mercadería»» |
| `salida_ya_reclasificada` | 422 | La salida ya tiene otro documento vigente |
| `soporte_no_valido` | 400 | El archivo no existe, es de otro dueño o ya se usó |
| `soporte_sin_numero` | 400 | Vino el archivo sin el número del acta (J.4). La pantalla lo pide antes |

**Lo que se reutiliza.** `AprobadorDeAjuste.aprobar` recibe un tercer dato opcional (`aprobadoPor`, `origen`, `documentoRelacionadoId`, `referencia`);
sin él, todo sigue igual. `AjusteGuardado` suma la aprobación y cada línea `conSoporte`, opcionales y solo para el `insert`; si ya nació aprobado, no se
llama a `ajustes.aprobar`. La salida especial usa `planDeSalidaEspecial` y `RegistradorDeDocumento`. Hay que exportar `dependenciasDeAjustes()` y
sacar a una pieza común la función `tiene` de `composicion/contabilidad.ts`.

**J.4 Soporte de la merma**

1. La ventana pide el número (≤ 60) y el archivo (PDF o foto). Son opcionales y su falta se avisa.
2. **El archivo se sube antes**, como los comprobantes de los movimientos: `POST /cuentas-por-cobrar/ventas/soportes-de-merma` (`multipart`,
   `limitarSubidas`, permiso `cuentas-por-cobrar.ventas.anular`) responde `{ archivoId }`. Se guarda con `recurso_dueno = 'inventarios.ajustes'`
   (constante del contrato), para abrirlo por la ruta de Inventarios. La anulación manda `soporteArchivoId`. Si al final no se anula, el archivo
   queda guardado sin uso, como hoy un comprobante.
3. Inventarios lo **reclama** con `select … for update` (`clase = 'documento'`, ese dueño y sin usar en otra línea), como
   `ComprobantesDeMovimientosDrizzle.exigirNuevo`, y lo pone en todas las líneas.
4. **El archivo solo vale con su número**; si falta, `soporte_sin_numero`. Así las líneas que lo comparten nacen `con_soporte = true`. Desde
   INV-SF una línea **puede cambiar de archivo** (corregir o dejar sin soporte, con motivo), sola o junto con las que lo comparten; el archivo
   compartido **no se borra**: las demás lo conservan, y el que se desliga queda guardado en `inventarios.archivos_desligados` y no se vuelve a ligar.
   El reclamo del punto 3 usa desde entonces la regla de INV-SF G.2: además, lo subió **quien anula** (no quien autoriza) y nunca fue desligado.
5. El número sin archivo se guarda; la línea queda `con_soporte = false` y se completa después.

**Completarlo después:** `POST /inventarios/ajustes/:ajusteId/lineas/:lineaId/soporte-posterior` (CT-INV-b; `inventarios.ajustes.aprobar`; audita
`corregir`), línea por línea y sin cambios. Sus pantallas son CT-INV-bc. Completar todas las líneas a la vez es una mejora posterior.

**Por qué adjuntarlo al anular:** el IVA se calcula al aprobar, con número y archivo. Si el archivo solo pudiera llegar después, un faltante con acta
nacería con `requiere_factura = true`, y completarlo no la quita (J-P2). Descartado: mandar el archivo dentro de la anulación (revisar un PDF es
lento y tendría la venta bloqueada) y copiar el archivo por línea.

**J.5 IVA y avisos**

- `requiere_factura` y los avisos salen de `reglaDeIva(régimen de hoy, hecho)`. Sin datos fiscales se asume el general, con su aviso.
- Los avisos propios de la donación y la muestra se separan de `avisosDeSalidaEspecial`: su frase «anote su número aquí» no sirve en la venta.
  Los textos, iguales en la venta anulada y en la pantalla de salidas especiales y sin citar la ley (segunda revisión, 2026-12-23): muestra,
  «La muestra se entrega gratis, pero se trata como una donación: también requiere factura.»; donación, «Algunas donaciones entre familiares
  pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.»; el retiro no tiene aviso propio.
- La orden muestra los avisos de «Aprobar» de la regla (`avisosAlAprobar`): completar el soporte después no quita la marca (J-P2 = a).
- Ventas dice solo dónde quedó, sin citar la ley: merma, «Quedó en el ajuste 12 de Inventarios, marcado «Requiere factura»» (sin marca, hasta
  «Inventarios»); salida especial, «Requiere factura, con base no menor que su costo. Emítala y anote su número en la salida especial 8 de
  Inventarios».
- `avisoDeIva` («puede requerir factura») queda para cuando no hubo orden, porque todo estaba `pendiente`. `AVISO_DE_SALIDA_SIN_CLASIFICAR` se quita.

**J.6 Ventas y cobros: columnas** (migración `0017` o la siguiente libre)

`cuentas_por_cobrar.ventas`:

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `destino_de_la_mercaderia` | text | sí | `volvio`, `error_de_registro`, `merma` o `salida_especial`. Nulo: vigente, anulada sin mercadería o anterior sin el dato |
| `causa_del_destino` | text | sí | La causa concreta: obligatoria con `merma` y `salida_especial`; nula en lo demás |

Checks, en `restriccionesDeAnulacionDeVenta`:

- `ventas_destino_de_la_mercaderia_valido`: `destino is null or destino in (…)`.
- `ventas_destino_solo_en_anulada`: `destino is null or estado = 'anulada'`.
- `ventas_causa_segun_el_destino`: `coalesce(destino in ('merma','salida_especial'), false) = (causa is not null)`.
- `ventas_causa_valida_para_el_destino`: `causa is null or (destino = 'merma' and causa in (…)) or (destino = 'salida_especial' and causa in (…))`.

Las listas salen de `dominio/descarga-de-venta.ts` (`CAUSAS_DE_MERMA` y `CAUSAS_DE_SALIDA_ESPECIAL`).

- **Privilegios:** sumar las dos columnas a `actualizarSolo` de `cuentas_por_cobrar.ventas` (`core/base-datos/restricciones-de-ventas-y-cobros.ts`).
- RLS igual. Sin índice: lo decide VCJ-7 con sus reportes. Sin columna hacia el documento nuevo: se lee por `documento_relacionado_id`, que ya
  tiene índice.
- «Anulada con mercadería lleva destino» depende de las líneas: lo cuidan el dominio y una prueba.

**Relleno**, a mano en la misma migración, entre las columnas y los `check` (como `0014_cxc_4_medio_de_la_devolucion.sql`):

```sql
with respuesta as (
  select distinct on (a.registro_id) a.registro_id, a.anterior->'mercaderia' as m
    from core.auditoria a
   where a.recurso = 'cuentas-por-cobrar.ventas' and a.accion = 'anular'
     and jsonb_typeof(a.anterior->'mercaderia') = 'object'
   order by a.registro_id, a.creado_en desc)
update cuentas_por_cobrar.ventas v
   set destino_de_la_mercaderia = case when (r.m->>'volvio')::boolean then 'volvio' else r.m->>'causa' end,
       causa_del_destino = case
         when (r.m->>'volvio')::boolean then null
         when r.m->>'causa' = 'merma' then coalesce(r.m->>'causaConcreta', 'sin_causa_exceptuada')
         when r.m->>'causa' = 'salida_especial' then r.m->>'causaConcreta' end
  from respuesta r
 where r.registro_id = v.id::text and v.estado = 'anulada'
   and ((r.m->>'volvio')::boolean or r.m->>'causa' in ('error_de_registro', 'merma')
        or (r.m->>'causa' = 'salida_especial' and r.m->>'causaConcreta' is not null));
```

Una salida especial sin causa concreta queda sin destino: no se inventa.

**Control.** La migración no corrige el kardex de lo ya anulado. Esta consulta debe dar 0 filas antes de la primera empresa en producción, y la usan las
pruebas. Desde VCJ-6, el origen también puede ser una línea de la venta.

```sql
select v.id, v.numero_impreso, d.numero as salida, d.fecha
  from cuentas_por_cobrar.ventas v
  join inventarios.documentos d
    on d.empresa_id = v.empresa_id and d.clase = 'salida_por_venta' and d.estado = 'vigente'
   and d.modulo_de_origen = 'cuentas-por-cobrar' and (d.documento_de_origen_id = v.id or d.documento_de_origen_id in
   (select l.id from cuentas_por_cobrar.lineas_de_venta l where l.venta_id = v.id))
 where v.estado = 'anulada'
   and exists (
     select 1 from inventarios.movimientos m
      where m.documento_id = d.id and m.vigente and m.tipo = 'salida'
        and -m.cantidad > coalesce((select sum(e.cantidad) from inventarios.movimientos e
                                     where e.movimiento_de_origen_id = m.id and e.vigente and e.tipo = 'entrada'), 0));
```

**J.7 Ventas y cobros: la anulación**

Piezas propias:

- `aplicacion/puertos/puertos-de-reclasificacion.ts`: la orden y la lectura de los documentos que reemplazaron una salida, cada una con su
  implementación en `infraestructura/`. La de la orden convierte `ModuloNoDisponible` en `requiere_inventarios`, como `OrdenesDeVentaEnMediador`.
- `aplicacion/apoyo/ventas/reclasificacion-de-mercaderia.ts`: revisa que quien anula vea la bodega de cada salida, manda la orden y arma los avisos.
- `aplicacion/casos-uso/ventas/subir-soporte-de-merma.ts`, con su ruta. Su requisito de función es `exento(…)`: solo guarda el archivo.

Cambios mínimos en lo compartido:

1. `autorizar` devuelve la autorización consumida (desde VCJ-8, `autorizarAnulacion`), y `autorizadaPor` pasa a la reversión.
2. `ReversionDeDescarga.revertir` llama a la pieza nueva con merma o salida especial y líneas `hecha`. Toda línea `hecha` pasa a `revertida`:
   `revertirLoHecho` sobraba y se quitó al unir con VCJ-6.
3. `ventas.anular` guarda el destino y la causa en el mismo `update`.
4. **Huella de la autorización:** con merma o salida especial, a `accion|cajaId|referencia|monto` se le agrega `|destino|causa`, en el servidor y en
   la pantalla. Quien autoriza también aprueba el faltante: la causa no puede cambiar después. Las demás huellas no cambian.

- **Solicitud:** `mercaderia` suma `soporteNumero` (≤ 60), `soporteArchivoId`, `soporte` (≤ 150) y `entregadoA` (≤ 150). `soporte` es obligatorio en
  la salida especial con líneas `hecha` (`falta_el_soporte`, 400). Lo que no corresponde a la causa se ignora, como hoy la causa si volvió.
- **Respuesta y ficha:** `VentaDto` suma `destinoDeLaMercaderia`, `causaDelDestino` y
  `documentosDeInventario: [{ documentoId, clase, numero, estado, ajusteId, requiereFactura }]` (`numero` es el del ajuste, si lo hay). Incluye los
  anulados, respeta la RLS de la bodega (quien no la ve recibe la lista vacía) y nunca lleva costos.
- **Falla cerrado:** `usuario_sin_bodega_de_la_caja` si quien anula no ve la bodega y `requiere_inventarios` con el módulo desactivado. No lo impiden las
  funciones apagadas (caja, crédito, cartera, control de existencias) ni Contabilidad, Bancos o los libros apagados.
- **Solo líneas `pendiente`:** no manda la orden ni pide soporte ni permiso de Inventarios; guarda el destino y avisa.
- El evento `venta_anulada` no cambia.

**J.8 Auditoría, permisos, Excel y configuración**

- **Auditoría** (nada la borra): `anular` de `cuentas-por-cobrar.ventas` con `mercaderia` completa (respuesta, soporte, quién autorizó y documentos que
  dejó, sin costos); `anular` de `inventarios.salidas-por-venta` con el mes abierto (`AnularDocumento` ya lo hace); `autorizar` de
  `inventarios.ajustes` con quién autorizó y la venta, porque el usuario de esa entrada es quien anuló. Ventas y ajustes son recursos permanentes.
- **Permisos y configuración:** nada nuevo.
- **Excel:** nada en operación. El reporte «Ajustes y faltantes» suma «Origen» («Manual», «Inventario físico», «Por venta anulada») y «Autorizó»
  (quien aprobó; «(autoaprobada)» si una sola persona anuló y autorizó la venta, es decir, `aprobado_por = creado_por`); ya imprime y exporta.
  Revisar que quepa al imprimir.
- **DTO del ajuste:** ya trae `origen`; suma `aprobadoPorNombre` y `autoaprobada`. El nombre se lee como en `repositorio-de-cierres.drizzle.ts`.

**J.9 Convivencia**

| Con | Qué |
|---|---|
| Contabilidad | `ajuste_aprobado` y `salida_especial` **no llevan `moduloDeOrigen`**, como hoy: con él, `ReglaQueDejaAlOrigen` los dejaría `sin_partida`. `cuentas-por-cobrar` no entra en `MODULOS_QUE_ASIENTAN_SU_SALIDA`: si entrara, no se asentarían los recálculos de estos documentos. Una prueba cuida las dos cosas. La salida por venta y su devolución siguen `en_espera` hasta VCJ-12 |
| `error_de_registro` | Corrige estos documentos con el mes ya cerrado, como a cualquier ajuste o salida especial |
| VCJ-6 | Suma a `origenes` cada `lineaId` de `salidasPosteriores` y revisa la bodega de cada una |
| VCJ-8 | `autorizarAnulacion` devuelve la autorización; `cartera.revertir` va después de la mercadería |
| VCJ-7 | Reporta por `destino_de_la_mercaderia` y lista los documentos «por venta anulada» que se anularon después; no cuenta solo por la columna |
| VCJ-9 | Usa la misma pieza y agrega «Anular la factura de la venta no sustituye la factura de este hecho» |
| VCJ-14 | Con devoluciones parciales y el mes abierto, primero se anulan ellas (`salida_con_devoluciones`). Con el mes cerrado se reclasifica lo que falta devolver, y una salida ya devuelta por completo no deja documento |
| REC-5 | El consumo por receta tendrá la misma pregunta; se diseña allí |
| CT-INV-bc | También toca la ficha del ajuste y rehace los `snapshot` de las migraciones de Inventarios: coordinar los pasos 1 y 9 |

**J.10 Preguntas para el `representante-del-usuario`**

| N.º | Pregunta | Opciones | Recomendación | Mientras tanto |
|---|---|---|---|---|
| J-P1 | ¿Se puede anular **desde Inventarios** el ajuste o la salida especial que dejó una venta anulada? | (a) Sí, con `inventarios.ajustes.anular` o `inventarios.salidas-especiales.anular`, motivo y auditoría; (b) no | (a). La venta ya terminó y no mandará otra orden. Sin esto, una causa equivocada no tiene arreglo hasta cerrar el mes, porque `error_de_registro` solo sirve en meses cerrados. Es una excepción a S-21 solo para esas dos clases; la revisa `seguridad` | **Respondida (2026-12-23): (a).** Ver la respuesta del representante |
| J-P2 | Completar el soporte después, ¿cambia `requiere_factura`? Dos respuestas del 2026-12-22 se contradicen. La de VCJ-4i (n.º 4), que entró después, la recalcula con el mes abierto y con el mes cerrado solo archiva. La de CT-INV-b (B-P5), con dictamen de `contador-guatemala`, no la cambia nunca, y asienta el cambio de cuenta si el faltante es del mismo ejercicio | (a) Rige CT-INV-b; (b) rige VCJ-4i | (a). Es la específica del tema y ya está programada. También es reversible: `con_soporte` y `soporte_completado_el` permiten recalcular cuando se coteje el art. 14 del AG 213-2013 | **Respondida: (a)** (CT-INV-bc, decisión 6) |

**Fuera de alcance:**

- Contestar distinto por línea (una parte volvió y otra no). Hoy se contesta «volvió» y se registra después el ajuste, como dice la ayuda.
- **Anotar la factura de un faltante.** El diseño de Inventarios la prevé (§10.2, INV-P7), pero la base solo la admite en la salida especial
  (`documentos_fel_de_salida_especial`): en «Ajustes y faltantes», un faltante que requiere factura sale siempre como «Pendiente». Ya pasa hoy con
  cualquier ajuste, y con este paso será más frecuente. Conviene un paso pequeño de Inventarios.

**J.11 Pasos** (un commit cada uno)

| N.º | Qué | Quién |
|---|---|---|
| 1 | Inventarios: listas del dominio, `check`, índices y migración `0035`; pruebas de tablas | backend |
| 2 | Inventarios: `AprobadorDeAjuste` con aprobador, origen y documento relacionado, sin cambiar lo actual | backend |
| 3 | Inventarios: contrato y orden (permisos, mes abierto y cerrado, idempotencia, archivo, eventos); pruebas por el mediador | backend |
| 4 | Inventarios: DTO y reporte de ajustes; anular desde Inventarios (J-P1 = a) | backend |
| 5 | Ventas: columnas, relleno, `check`, privilegios y DTO | backend |
| 6 | Ventas: reclasificar al anular, huella, avisos y auditoría; pruebas por API | backend |
| 7 | Ventas: subir el soporte de la merma | backend |
| 8 | Pantallas de Ventas | frontend |
| 9 | Pantallas de Inventarios: origen y quién autorizó, en la lista y la ficha del ajuste; «Anular» también en los de una venta anulada (J-P1 = a) | frontend |
| 10 | Documentos: `diseno-inventarios.md` (§5.9, §5.17, §6.6, §6.9 y §9), ARQUITECTURA §4.8 y esta sección | backend |

Los pasos 1 a 4 no tocan archivos de VCJ-6 ni de VCJ-8. Conviene empezar el 5 con esas ramas ya unidas; si no lo están, al unir se renumera la
migración detrás de las suyas conservando su SQL (el relleno está escrito a mano). El 8 cambia la ventana de anulación y la ficha, que VCJ-8 también cambia.

**Pantallas de Ventas (paso 8):**

- Con merma: número y archivo del acta o la denuncia. Ayuda: «Si ya la tiene, adjúntela ahora. También puede completarla después en Inventarios.
  En el régimen general del IVA, el faltante queda marcado «Requiere factura» aunque la complete después.»
- Con salida especial: «Soporte» (obligatorio) y «Entregado a».
- Resumen: «La salida por venta se cambia por un ajuste de faltante con fecha de hoy, aprobado por quien autoriza», o «… por una salida especial con
  fecha de hoy».
- Junto a quien autoriza, con merma: «Quien autoriza también aprueba el faltante y necesita ese permiso. Si la otra persona no lo tiene, que anule
  ella y autorice usted».
- El archivo se sube **antes** de pedir la autorización, que vence en 120 segundos. Si la anulación falla, el reintento usa el archivo ya subido.
- Ficha: qué pasó con la mercadería, la causa y el enlace al ajuste o a la salida especial, si el usuario puede verlos.

**J.12 Pruebas**

*Del representante:* merma y salida especial con el mes abierto y cerrado; existencia igual antes y después; el control de J.6 en 0; quien autoriza sin
`inventarios.ajustes.aprobar` (la venta sigue vigente y la autorización sin gastar); negocio de una sola persona; `requiere_factura` con y sin débito
fiscal; completar el soporte después; repetir la orden no duplica.

*Además:*

- **Tablas:** cada `check` nuevo; un ajuste y una salida especial del mismo origen no conviven; dos líneas del mismo ajuste con la misma acta; privilegios de
  las dos columnas; relleno con las respuestas posibles; otra empresa no ve nada.
- **Orden:** artículo repetido en varias líneas, con lotes e inactivo; existencia en 0 con el mes cerrado; bodega inactiva, en conteo o no visible; mes de
  hoy cerrado; dos anulaciones a la vez; una anulación y un `RegistrarAjuste` a la vez; `cuadreDelKardex` sin diferencias.
- **Permisos:** salida especial con el permiso solo en quien anula, solo en quien autoriza y en ninguno.
- **Archivo:** sin número, ya usado, de otro dueño y de otra empresa.
- **Venta:** Inventarios desactivado; solo líneas `pendiente` y mezcladas con `hecha`; una huella pedida con otra causa se rechaza; la respuesta no
  lleva costos.
- **Contabilidad:** los dos eventos salen sin `moduloDeOrigen` y con partida; un recálculo posterior de esos documentos se asienta.

*Cambian porque ahora se reclasifica:* `cuentas-por-cobrar-ventas-descarga.api.prueba.ts` («una merma no regresa la existencia»),
`cuentas-por-cobrar-ventas-lotes.api.prueba.ts` (donación sin soporte), `venta-con-descarga.prueba.ts` y, en el cliente, `mercaderia-de-anulacion.prueba.ts`.

#### VCJ-4j: servidor, decisiones y pendientes (2026-12-22)

Hechos los pasos 1 a 7 y 10 de J.11 (migraciones `0035` de Inventarios y `0017` de Ventas).

**Decisiones.**
- J-P1 = (a) (respondida 2026-12-23): el ajuste y la salida especial de una venta anulada se anulan desde Inventarios.
- J-P2: completar el soporte después sigue las reglas de CT-INV-b, ya programadas; no cambia `requiere_factura`.
- `autoaprobada` solo se marca en los ajustes `venta_anulada`.
- `documentosDeInventario` de la venta busca por el identificador de la venta y el de sus líneas, y respeta la RLS por bodega, sin costos.
- El acta se sube antes (`POST /cuentas-por-cobrar/ventas/soportes-de-merma`, permiso `ventas.anular`).
- Si con el mes cerrado ya se había devuelto toda la mercadería, el número de ajuste reservado queda sin usar.

**Pendiente.**
- Pantallas (pasos 8 y 9): hechas. La huella de la autorización, con merma o salida especial, agrega `|causa|causaConcreta`
  (`hashes-de-venta.ts`): sin eso el servidor la rechaza. `mercaderia-de-anulacion.prueba.ts` cambia con la ventana.
- **Hecho al unir VCJ-6 (2026-12-23):** `origenes` lleva la venta (si alguna línea salió con ella) y cada línea descargada
  después, se revisa la bodega de cada salida, `documentosDeInventario` las incluye y ya no existe `revertirLoHecho`. Coordinar `anular-venta.ts` con VCJ-8 y el paso 9 con CT-INV-bc.
- Un faltante que requiere factura no tiene dónde anotarla.
- Antes de la primera empresa en producción, el control de J.6 debe dar 0 filas: la migración no corrige el kardex de
  ventas ya anuladas.

#### VCJ-4j: pantallas (2026-12-23)

Pasos 8 y 9 de J.11.

- **Anular:** con merma se piden el número y el archivo del acta o la denuncia (opcionales; con archivo, el número es obligatorio) y con salida especial, el soporte (obligatorio) y «Entregado a». Solo se piden si había mercadería ya descargada. El archivo se sube al elegirlo, antes de la autorización, y un reintento lo reutiliza. Junto a quien autoriza se dice qué permiso hace falta. La huella agrega `|causa|causaConcreta`.
- **Ficha de la venta:** «Qué pasó con la mercadería» con la causa y el enlace al ajuste o a la salida especial, según el permiso.
- **Inventarios:** la lista y la ficha del ajuste muestran el origen y quién autorizó; el de una venta anulada ofrece «Anular», con su aviso (J-P1 = a, 2026-12-23). La salida especial de una venta anulada dice su origen y también se anula.
- La ayuda del soporte es la de la respuesta del 2026-12-23: se puede completar después en Inventarios sin que cambie la marca.

#### Respuesta del representante del usuario (2026-12-23): VCJ-4j, hallazgos de la revisión

*El dueño puede revisarla y cambiarla. Nada se le escala: no hay gasto ni nada irreversible, no cambia una decisión suya y los especialistas coinciden en lo fiscal. No se encontró una respuesta anterior suya sobre J-P1. Con los dictámenes de abajo quedan cumplidas las consultas a `contador-guatemala`, `arquitecto-de-datos` y `seguridad` que pedía J.10.*

**Resumen de los dictámenes**

- **`contador-guatemala`: correcto con ajustes.**
  - J-P1 = (a), con siete condiciones. No dejar corregir un error conocido hasta cerrar el mes va contra la regla de salvar los errores al advertirlos (Código de Comercio, art. 373) y puede hacer facturar un faltante que no existió.
  - J-P2 = (a). Los textos no deben presentar un límite del sistema como si fuera la ley.
  - Da las partidas esperadas y confirma el criterio del relleno. No cotejó los artículos con la publicación oficial.
- **`arquitecto-de-datos`:** J-P1 = (a), sin migración: el esquema ya la admite y Contabilidad ya deshace la partida. Confirma los cuatro `check` y el relleno. Advierte que las migraciones deben renumerarse al unir. Opinaba que bastaba el permiso, sin exigir otra persona; en ese punto prevalece `seguridad`.
- **`seguridad`: aprobar con condiciones.** La excepción a S-21 se limita a dos clases. Recomienda que nadie anule solo un ajuste que registró, en todos los ajustes. Deja cuatro puntos para antes de la primera empresa y dos para otros pasos.
- **`representante-del-usuario`, dictamen previo:** J-P1 = (a), con otra persona solo en lo que dejó una venta. Se amplía a todos los ajustes, y se corrige para que el negocio de una sola persona no quede bloqueado.

**1. J-P1 = (a): el ajuste o la salida especial que dejó una venta anulada se puede anular desde Inventarios.** Va en VCJ-4j (pasos 4 y 9 de J.11), antes de unir.

1. **Alcance.** `AnularDocumento` lo permite solo si la clase es `ajuste` o `salida_especial`, `modulo_de_origen` es `cuentas-por-cobrar` y la petición viene sin `moduloDelOrigen`. Lo demás sigue con `documento_de_otro_modulo`; `salida_por_venta` y `devolucion_de_venta`, siempre. Funciona con Ventas y cobros encendido o apagado; con Inventarios apagado, no.
2. **Controles.** `inventarios.ajustes.anular` o `inventarios.salidas-especiales.anular`, motivo, auditoría, bodega a la vista y sin conteo, mes abierto y sin correcciones vigentes. Con el mes cerrado se corrige con `error_de_registro`, como hoy.
3. **Aviso antes de confirmar, y también en `avisos`:** «Al anularlo, la mercadería vuelve a contar como existencia en {bodega}. Hágalo solo si apareció, si nunca se perdió o si la causa está equivocada. Si no está en la bodega, registre enseguida el ajuste o la salida especial que corresponde, con fecha {fecha del documento}. Si ya emitió su factura, anúlela en su certificador o consulte a su contador. La venta sigue anulada.» Al terminar, la pantalla ofrece registrar el documento correcto, con sus permisos, soporte y aprobación de siempre.
4. **La venta no cambia.** Conserva `destino_de_la_mercaderia` y la causa, que son lo que se contestó al anularla. Su ficha muestra el documento «(anulado)» y dice «Se anuló después en Inventarios».
5. **Un documento anulado no pide factura.** La ficha de la venta deja de decir «Requiere factura», y el reporte «Ajustes y faltantes» dice «No aplica (anulado)» en vez de «Pendiente». Se corrige en este paso; INV-SF lo conserva.
6. **Textos de las fichas.** Ajuste: «Lo creó la anulación de una venta. Si la causa está equivocada, anúlelo y registre el documento que corresponde.» Origen de la salida especial: «Por venta anulada».

**2. Nadie anula solo un ajuste que registró, en TODOS los ajustes. En VCJ-4j.**

- **Regla:** quien registró un ajuste aprobado no lo anula; se rechaza con `anular_lo_propio`. Vale para los manuales, los de un conteo y los de una venta anulada. En estos últimos, quien registró es quien anuló la venta; quien la autorizó, si es otra persona, sí puede anularlo.
- **Se permite** si `inventarios.ajustes.aprobar_lo_propio = true`, si `inventarios.ajustes.requiere_aprobacion = false`, o si lo registró y lo aprobó la misma persona (`aprobado_por = creado_por`). Así no se bloquea el negocio de una sola persona.
- **Mensaje:** «Usted registró este ajuste: otra persona con permiso para anular ajustes debe anularlo. Si trabaja solo, pida a soporte que lo habilite.» En el de una venta: «Usted anuló esa venta: otra persona con permiso para anular ajustes debe anular este ajuste. Si trabaja solo, pida a soporte que lo habilite.»
- **No cambia** rechazar un ajuste por aprobar: no mueve existencias, y quien lo registró puede retirarlo.
- **Salida especial de una venta anulada:** hoy no guarda quién autorizó. Hasta VCJ-4k bastan el permiso, el motivo y la auditoría; con VCJ-4k sigue esta misma regla.
- **Predeterminado:** otra persona. **Configurable por empresa:** las dos variables que ya existen; no se crea ninguna. Se ajustan sus descripciones para decir que también rigen al anular, coordinado con AUD-1, que toca las mismas líneas.

**3. J-P2 = (a), ya respondida (CT-INV-bc, decisión 6, 2026-12-22).** Completar el soporte después no quita la marca «Requiere factura»; la resuelve una persona (INV-SF). Antes de unir:

- Se quitan `AVISO_DE_MERMA_SIN_SOPORTE` y su sustitución. La orden muestra lo que devuelve `avisosAlAprobar`, con los textos de «Aprobar» de la decisión 1 de CT-INV-bc.
- Ayuda del soporte al anular: «Si ya la tiene, adjúntela ahora. También puede completarla después en Inventarios. En el régimen general del IVA, el faltante queda marcado «Requiere factura» aunque la complete después.»
- Aviso de la ventana sin acta (`avisoDeSoporte`): «En el régimen general del IVA, sin el número y el archivo del acta o de la certificación de la denuncia ratificada, el faltante quedará marcado «Requiere factura».»
- Aviso de Ventas en una merma, una sola vez: «Quedó en el ajuste {n} de Inventarios, marcado «Requiere factura».» Sin marca: «Quedó en el ajuste {n} de Inventarios.»

**4. Los mensajes al operador no citan artículos de ley.** Resuelve la diferencia entre VCJ-4i, que lo permitía, y CT-INV-bc, que no.

*El texto de la instrucción y los avisos de la muestra y de la donación cambiaron: ver «VCJ-4j, segunda revisión».*

- La salida especial dice: «Requiere factura. Emítala y anote su número en la salida especial {n} de Inventarios.»
- La ayuda y los reportes podrán citar el artículo cuando se coteje con el texto oficial.
- Se aplica a los textos de este paso; los de otras pantallas se corrigen cuando se toquen.

**5. «Corregir qué pasó con la mercadería» en un solo paso, desde la venta anulada (opción c).** Se anota como mejora posterior, sin fecha y sin frenar nada. Es mejor para el usuario, pero pide orden, autorización y pantallas nuevas para un caso raro. Se agenda si el listado de VCJ-7 muestra que ocurre seguido.

**6. Contabilidad (hallazgo 3).** `cuentas-por-cobrar` nunca entra en `MODULOS_QUE_ASIENTAN_SU_SALIDA`; se anota como condición de la fila VCJ-12, que activa la venta con `REGLA_DE_VENTA_ACTIVA`. Partidas que comprueba la prueba:

| Documento | Debe | Haber |
|---|---|---|
| Merma con soporte | `faltantes_de_inventario` / `con_soporte` | `inventario` del tipo |
| Merma sin soporte | `faltantes_de_inventario` / `sin_soporte`; sin cuenta propia, `perdidas_no_deducibles` | `inventario` del tipo |
| Retiro del dueño | `retiros_del_propietario`, nunca gasto | `inventario` del tipo |
| Donación o muestra | `donaciones_y_muestras` / su causa | `inventario` del tipo |

Nada va a `costo_de_ventas`, y `costo_recalculado` usa la misma cuenta del documento.

*Con la precisión de «VCJ-4j, segunda revisión», punto 2: el reparto de un costo o una rebaja posterior sigue CT-INV-b.6.*

**7. Relleno y migraciones (hallazgo 5).**

- Se confirma el relleno: una merma sin causa concreta queda `sin_causa_exceptuada`; una salida especial sin causa queda sin destino, porque inventarla sería un registro falso.
- Al unir, las migraciones de VCJ-4j (hoy `0036` de Inventarios y `0020` de Ventas y cobros, unidas el 2026-12-23) se renumeran con fecha nueva y **conservan su SQL**. Se corrige la frase de J.11 «se vuelve a generar la migración»: así se perdería el relleno, escrito a mano. En `main`, Ventas y cobros ya usa `0017` y `0018` (CXC-6).
- La prueba del relleno ejecuta el archivo real y lo busca por su nombre (`*_vcj_4j_destino_de_la_mercaderia.sql`), no por su número.

**8. Pruebas que son condición para unir**

- **Anular desde Inventarios:** el ajuste y la salida especial de una venta anulada. Sube la existencia, la partida se revierte, la venta no cambia, su ficha dice «(anulado)», queda la auditoría y el control de J.6 sigue en 0. Después se registra el documento correcto.
- **Siguen rechazados:** `salida_por_venta`, `devolucion_de_venta` y un ajuste con otro módulo de origen. También sin permiso, sin motivo, con bodega ajena o en conteo, con el mes cerrado o con una corrección vigente.
- **Módulos:** con Ventas y cobros apagado se puede; con Inventarios apagado, no.
- **`anular_lo_propio`:** lo recibe quien anuló la venta y quien registró un sobrante manual. Pasan otra persona, cada una de las dos variables y el autoaprobado.
- **VCJ-4i, punto 3:**
  - salida especial con el mes de la venta cerrado;
  - una sola persona que anula y autoriza, con el ajuste `autoaprobada`;
  - quien autoriza sin `inventarios.ajustes.aprobar`: `falta_permiso_para_reclasificar`, la venta sigue vigente y la autorización queda sin gastar.
- **Las demás de J.12:**
  - bodega no visible, inactiva o en conteo; artículo con lotes e inactivo (la pérdida sí se registra);
  - líneas `hecha` y `pendiente` mezcladas; mes de hoy cerrado (se rechaza todo);
  - dos anulaciones a la vez, y una anulación con un `RegistrarAjuste` a la vez;
  - archivo de otro dueño y de otra empresa.
- **Contabilidad:** los dos documentos quedan con su partida, y un `costo_recalculado` con `moduloDeOrigen = 'cuentas-por-cobrar'` también se asienta en las dos clases.
- **Tablas:** los cuatro `check` de la venta y el relleno con cada respuesta posible.
- `cuentas-por-cobrar-ventas-reclasificacion.api.prueba.ts`, que hoy espera el rechazo, se invierte.

**9. Lo que pasa a otros pasos**

| Paso | Qué lleva | Cuándo |
|---|---|---|
| **VCJ-4k** (nuevo) | La salida especial de una venta anulada guarda quién autorizó y sigue la regla del punto 2. `inventarios.salidas-especiales` entra en la auditoría permanente, si INV-SF no lo hizo ya. `aprobar_lo_propio` y `requiere_aprobacion` se cambian desde una pantalla de la empresa con permiso propio y motivo (AUD-1 ya agrega el motivo; mientras tanto las cambia soporte). Aviso al anular cualquier salida especial con su factura anotada: anularla aquí no anula la factura. Lo diseña `arquitecto-de-datos`; lo revisa `seguridad`, y el aviso, `contador-guatemala` | Antes de la primera empresa en producción |
| VCJ-7 | Lista de los documentos «por venta anulada» que se anularon después, con quién, cuándo y por qué, y si no se registró otro. No cuenta solo por `destino_de_la_mercaderia` | Antes de la primera empresa en producción |
| INV-SF | Qué se avisa al anular un ajuste con la factura ya anotada. Un faltante anulado, o corregido por completo con `error_de_registro`, queda en «No aplica». «Dejar sin soporte» vacía `soporte_archivo_id` en el mismo cambio y ajusta el disparador `lineas_de_ajuste_soporte_firme` | En su paso |
| Paso propio de Inventarios (nuevo) | Quitar a la aplicación el privilegio `delete` en documentos, ajustes y movimientos | No frena; se recomienda antes de producción |

**Configurable por empresa:** quién tiene cada permiso, `inventarios.ajustes.aprobar_lo_propio`, `inventarios.ajustes.requiere_aprobacion` y el régimen de IVA por vigencia.
**Fijo:** el motivo, la auditoría, el mes abierto y que la excepción sea solo para esas dos clases, porque son el control y la prueba ante una revisión; y las causas exceptuadas con sus documentos, porque son de ley.

**Por qué**

- Sin J-P1 = (a), una causa equivocada (se anotó «robo» y se lo llevó el dueño) deja mal los reportes, el IVA y la contabilidad mientras el mes siga abierto. S-21 cuida documentos cuyo origen sigue vivo; aquí la venta ya terminó y no mandará otra orden.
- INV-A6 = b ya pide otra persona para aprobar un ajuste. Si quien lo registró pudiera anularlo solo, desharía sin control lo que otro aprobó. Es la misma regla, con las mismas variables, y VJ-P12 ya admite el negocio de una sola persona con su marca.
- El dueño prefiere bloquear donde se rompe un control, avisar donde el riesgo es bajo y no tocar meses cerrados.

**Al anotar esto**

- En este documento:
  - §12 (S-21), la fila A-14 y §24.8-A: S-21 pasa a tener **dos** excepciones, «Reflejar anulación de la SAT» y esta.
  - §24.5: en la fila VCJ-4j, J-P1 y J-P2 pasan a «respondidas 2026-12-23»; fila nueva VCJ-4k; VCJ-7 y VCJ-12 con lo suyo.
  - VCJ-4i, punto 1: la frase «Si cita la ley, usa los numerales corregidos» queda reemplazada por el punto 4.
  - J.5, J.9 (fila VCJ-7), J.10 y J.11 (pasos 4 y 9, ayuda del soporte y frase de la migración).
  - Las notas «servidor, decisiones y pendientes» y «pantallas» de VCJ-4j.
- `diseno-inventarios.md`: §5.17, §6.6, §6.9 (anular lo propio), R-13, y en §10.4 el alcance de las dos variables.
- `docs/PLAN.md`: la bitácora. `docs/DONDE-QUEDAMOS.md`: VCJ-4k en «Obligatorio antes del primer cliente».

#### VCJ-4j: hallazgos de la revisión, corregidos (2026-12-23)

- Hecho lo de los puntos 1 a 8 de la respuesta anterior, con la base `8bc953a0` unida. Las migraciones quedaron como `0035` de Inventarios y `0019` de Ventas y cobros, con el mismo SQL y fecha nueva.
- La orden de anular desde Inventarios no escribe en la venta: su ficha lee el estado del documento.
- Además de la ficha de la venta y el reporte, las fichas y la tarjeta de Inventarios tampoco dicen «Requiere factura» en un documento anulado.
- «Con una corrección vigente» lo cubre la guardia de siempre (`sinCorrecciones`), sin cambio.
- El rechazo de `salida_por_venta`, `devolucion_de_venta` y de otro módulo de origen se prueba en el dominio (`quedoDeUnaVentaAnulada`).
- Pendiente, en la tabla de pasos: VCJ-4k, lo que suman VCJ-7, VCJ-12 e INV-SF, e INV-PD.

#### Respuesta del representante del usuario (2026-12-23): VCJ-4j, segunda revisión

*El dueño puede revisarla y cambiarla. Nada se le escala: no hay gasto ni nada irreversible, no cambia una decisión suya y la regla fiscal sigue igual. Con el dictamen de `contador-guatemala` queda cumplida la confirmación contable de este paso.*

**Resumen de los dictámenes**

- **`contador-guatemala`: correcto con ajustes.** La regla fiscal está bien; fallan los textos, también el de la donación, que nombra el Decreto 6-2026 y dice «exentaría». Confirma las partidas del punto 6, con una excepción ya acordada (CT-INV-b.6), y el rechazo con una corrección vigente. Certeza alta en los arts. 3 y 13 de la Ley del IVA, sin cotejo con el diario oficial; media en el Decreto 6-2026, por fuentes secundarias. Tratar la muestra como donación es criterio prudente, no texto de ley.
- **`representante-del-usuario`, dictamen previo:** quitar la cita en el propio `AVISO_DE_MUESTRA` y mantener las pruebas como condición para unir. Proponía conservar el aviso del Decreto 6-2026 en la donación; en ese punto prevalece `contador-guatemala`.

**1. Los avisos de la salida especial de una venta anulada no citan la ley.** Aplica el punto 4 de la respuesta anterior y corrige J.5 («con el mismo texto»). Antes de unir:

| Dónde | Texto |
|---|---|
| Muestra (`AVISO_DE_MUESTRA`) | «La muestra se entrega gratis, pero se trata como una donación: también requiere factura.» |
| Donación (reemplaza `AVISO_DE_DECRETO_6_2026`; la constante cambia de nombre) | «Algunas donaciones entre familiares pueden estar exentas del IVA: consulte a su contador antes de emitir la factura.» |
| Retiro del dueño | Sin aviso propio |
| Instrucción de Ventas, para las tres causas | «Requiere factura, con base no menor que su costo. Emítala y anote su número en la salida especial {n} de Inventarios.» |

- Los avisos de la muestra y de la donación son uno solo para la venta anulada y para la pantalla de salidas especiales; no se crea una segunda versión.
- La instrucción de Ventas reemplaza la del punto 4 de la respuesta anterior. La base mínima evita facturar en Q0.00. No se dice el monto: quien anula puede no tener permiso para ver costos.
- La marca no se quita sola por parentesco: exenta no quiere decir sin documento. Lo resuelve el contador con una persona (INV-SF).
- **Pasa a INV-SF, sin frenar la unión:** quitar las demás citas de la pantalla de salidas especiales, que son la frase general de `avisosDeSalidaEspecial` en el servidor y `avisoDeIvaDeSalidaEspecial` en el cliente. Texto sugerido: «Requiere factura, con base no menor que el costo{ de Q …}. Emítala y anote su número aquí.»
- **Pruebas:**
  - Por API, anular una venta con muestra, con donación y con retiro. En régimen general, la marca queda encendida, la instrucción de Ventas sale una sola vez y ningún aviso contiene «art.», «Ley del» ni «Decreto».
  - En un régimen sin débito fiscal, sin marca, sin instrucción de factura y sin aviso propio.
  - La prueba unitaria usa los avisos reales, no un doble con `avisos: []`.
  - Se ajustan las pruebas de salidas especiales que hoy esperan «Decreto 6-2026» en el servidor.

**2. Pruebas de Contabilidad: siguen siendo condición para unir.** No se aplazan a VCJ-12, porque protegen que `cuentas-por-cobrar` no entre en `MODULOS_QUE_ASIENTAN_SU_SALIDA`. Faltan, nacidas de una venta anulada:

| Prueba | Debe | Haber |
|---|---|---|
| Merma con soporte | `faltantes_de_inventario` / `con_soporte` | `inventario` del tipo |
| Muestra | `donaciones_y_muestras` / `muestra` | `inventario` del tipo |
| `costo_recalculado` de la salida especial, con retiro del dueño, si el costo sube | `retiros_del_propietario`, por la diferencia; nunca gasto | `inventario` del tipo |

- Si el costo baja, la partida es la inversa. Se usa el retiro porque ahí un error haría más daño: convertiría un retiro en gasto. El recálculo de la muestra se agrega si es barato.
- Se comprueban la cuenta, el monto y que no haya ninguna línea en `costo_de_ventas`; no basta con que exista una partida.
- **Precisión al punto 6 de la respuesta anterior.** «Nada va a `costo_de_ventas`» vale para la partida original y para el cambio del costo propio de la salida. El reparto de un costo o una rebaja posterior sigue CT-INV-b.6: si la empresa eligió `contabilidad.inventarios.ajuste_de_lo_salido = costo_de_ventas`, la merma con soporte y la muestra van a costo de ventas; el retiro, la donación y la merma sin soporte, no. Las pruebas usan el predeterminado, `segun_destino`.

**3. Con una corrección vigente no se anula: prueba propia en las dos clases, condición para unir.** Anular desde Inventarios el ajuste o la salida especial de una venta anulada, con un `error_de_registro` vigente, se rechaza con `documento_con_correcciones`. Si se permitiera, la misma mercadería entraría dos veces.

- **Escenario:**
  1. Anular la venta con merma o con salida especial.
  2. Cerrar el mes.
  3. Registrar y aprobar la corrección en el mes siguiente.
  4. Reabrir el mes; si no, el rechazo podría venir del mes cerrado.
  5. Intentar anular el documento: se rechaza, y no cambian la existencia, el documento, su partida ni la venta.
  6. Anular la corrección y repetir: ahora sí se anula, y la existencia queda aumentada una sola vez, por la cantidad original.
- **Controles en las dos clases:** sin permiso, sin motivo, bodega ajena, en conteo y mes cerrado se prueban también en el ajuste, que va por `AnularAjuste`.
- En los casos del ajuste anula una persona distinta de la que anuló la venta, para que el rechazo venga del control que se prueba y no de `anular_lo_propio`. Esa regla llega a la salida especial con VCJ-4k.

**Predeterminado:** régimen general del IVA si faltan los datos fiscales, con su aviso; `segun_destino` para lo ya salido; otra persona anula el ajuste.
**Configurable por empresa:** el régimen de IVA por vigencia, quién tiene cada permiso, las cuentas de cada rol, `contabilidad.inventarios.ajuste_de_lo_salido`, `inventarios.ajustes.aprobar_lo_propio` e `inventarios.ajustes.requiere_aprobacion`. No se crea ninguna variable.
**Fijo:**
- El motivo, la auditoría, el mes abierto y no anular con correcciones vigentes, porque son el control y evitan contar dos veces la mercadería.
- Que el retiro nunca sea gasto.
- Que las tres causas pidan factura en el régimen general: apagarlo dejaría a la empresa sin respaldo ante una obligación probable.

**Por qué:** los puntos 4, 6 y 8 de la respuesta anterior ya lo pedían. El dueño prefiere el criterio del especialista en lo fiscal, avisos claros para quien opera y bloqueos donde se rompe un control.

**Al anotar esto**

- En este documento:
  - J.5: los textos nuevos, en lugar de «con el mismo texto» y de la instrucción de Ventas.
  - Respuesta anterior: en los puntos 4 y 6, una referencia a esta.
  - «VCJ-4j: hallazgos de la revisión, corregidos»: quitar «no tiene una prueba propia para estos documentos» cuando exista la prueba.
  - Fila INV-SF de §24.5: sumar las citas que faltan en la pantalla de salidas especiales.
- `diseno-inventarios.md` §6.6: los textos nuevos de la muestra y de la donación, en lugar de la frase del Decreto 6-2026. En V-7, el aviso de la donación ya no nombra el decreto; el criterio no cambia.
- `docs/PLAN.md`: la bitácora.

#### VCJ-4j: segunda revisión, corregida (2026-12-23)

- Hechos los puntos 1 a 3. Las pruebas nuevas son `…-reclasificacion-avisos` y `…-reclasificacion-correcciones` (API), y
  `salida-especial-por-venta-anulada.prueba.ts` (los avisos reales de Inventarios).
- En el cliente, `avisoDeIvaDeSalidaEspecial` ya usa los textos nuevos de la muestra y de la donación, porque son uno solo;
  su frase general, que cita el art. 3 en el retiro y en la donación, queda para INV-SF.
- La prueba de la corrección adelanta el reloj del servidor al día 1 del mes siguiente, para poder cerrar el mes de la venta.

#### CXC-3b, decisiones y pendientes (2026-12-22)

**Pago en caja.** Rutas con `cuentas-por-cobrar.pagos.recibir`, bajo `/cuentas-por-cobrar/pagos`: `GET opciones` (turnos abiertos a la vista y medios), `GET clientes?buscar=` (S-17: mínimo 3 letras, 10 clientes activos, final del NIT), `GET clientes/:clienteId/cargos` (saldo y cargos, `formal` o `control`), `POST` (registrar), `GET ?turnoId=` y `GET :cobroId/recibos` (reimpresión; se resuelve por el movimiento, bajo la RLS de la caja). Registrar exige cartera y caja encendidas y un turno abierto. Las dos consultas de clientes admiten 60 por minuto por usuario; al superarlo queda rastro en la auditoría (recurso `cuentas-por-cobrar.consultas-de-clientes`, acción `limite_superado`). `POST /cobros` acepta `claseDelSaldoAFavor` y `GET /cobros/clase-sugerida` (permiso `cobros.crear`) da la que viene marcada.

**Decisiones.**
- Un pago que abona fiscal y control sale en **dos** cobros y dos movimientos `abono_de_cartera`, unidos por `grupo_de_pago_id`. Lo que sobra va a la única clase abonada; con dos clases o en un anticipo se exige `claseDelSaldoAFavor`.
- El cobro de oficina (`POST /cobros`) ya acepta cargos de control y sale con recibo de pago; no mezcla las dos clases (`recibos_de_dos_clases`), porque un movimiento de Bancos no sirve a dos cobros. Su anticipo exige elegir la clase del recibo (§24.8-I).
- Numeración por clase; la de la caja gana sobre la general. El recibo guarda la deuda de su clase antes y después (`cobros.saldo_anterior` y `saldo_nuevo`) y devuelve título, leyenda, monto en letras y quién recibió.
- El movimiento `abono_de_cartera` ya no se anula desde Caja: se anulará desde su recibo.
- **Traslado de deuda (`sustituido`):** la orden `recibir_documento` acepta `sustituyeCargos` (cargos de control vigentes del mismo cliente que suman exactamente el total). La factura hereda el vencimiento más antiguo (`documentos.hereda_vencimiento`), las aplicaciones pasan con su fecha (`trasladada_de_id`) y los comprobantes quedan `sustituido` con auditoría `corregir`. Con castigo vigente se rechaza; los ajustes de diferencia menor se trasladan (§24.8-G). Una factura que regularizó no se anula mientras no exista deshacer el traslado.

**Pendientes.**
- **VCJ-8:** anular el cobro de origen anula también el ajuste trasladado; la idempotencia por contenido en `RegistrarMovimiento`, con `movimientos_de_caja.hash_del_contenido`; anular recibos (uno o por grupo); crédito y abonos en Mostrador, reutilizando la búsqueda de clientes; aplicar a lo más viejo por omisión y el reporte de abonos fuera de antigüedad; poblar cargos de control desde la venta.
- **VCJ-9:** enviar `sustituyeCargos` desde Libro de ventas; deshacer el traslado; retenciones en caja (`pagos.registrar-retencion`) con el reporte «Retenciones en caja sin constancia»; como requisito de cierre, que el traslado copie el historial de castigos, ajustes y cobros anulados después de la fecha de emisión de la factura, para que los cortes intermedios no cambien; no enviar al DTE el vencimiento heredado (`hereda_vencimiento`).
- **CXC-4 y CXC-7:** los reportes de ajustes anulados excluyen los trasladados.
- **VCJ-7:** las consultas de clientes que superaron el límite se ven en Auditoría de Ventas, con su permiso (VJ-P15).

**Cliente (2026-12-22).**
- «Cobro en caja» (`/cuentas-por-cobrar/cobro-en-caja`, permiso `pagos.recibir`; el menú pide la cartera encendida y la pantalla explica si la caja o la cartera están apagadas). Se entra también desde Caja. Orden: cliente, dinero y medio, lo que abona, y confirmación con resumen. La caja (si es una) y el efectivo vienen elegidos.
- Si el envío no tiene respuesta definitiva (sin conexión, tiempo agotado, fallo 5xx, `operacion_ocupada` o 429), se conservan la solicitud y la clave: la pantalla se bloquea y «Reintentar el pago» reenvía exactamente lo mismo; la deuda solo se vuelve a pedir ante un rechazo, y los pagos del turno después de cualquier envío. «Dejarlo así» pide confirmación. Lo guardado vive en la pantalla: si se recarga o se sale, el cajero revisa los pagos del turno.
- El sobrante pide la clase del recibo solo cuando no se puede deducir; sin abonos pide los datos del anticipo.
- Recibos: se imprimen juntos los de un mismo pago (original y copia) y se reimprimen desde los pagos del turno. La hoja es la misma de la oficina, con monto en letras, saldo anterior y nuevo y quién recibió; el recibo de pago no lleva el NIT del emisor y cita la venta solo por su número.
- En Caja, el movimiento `abono_de_cartera` ya no ofrece «Anular».

**Respuesta del representante del usuario (2026-12-22), CXC-3b.** Nada se escala al dueño, que puede revisar y cambiar cualquiera de estas respuestas. Todo se hace en este paso, salvo lo que se asigna a otro.

**Resumen de los dictámenes**
- **`contador-guatemala`:** el diseño es correcto y lo programado necesita ajustes. El recibo emitido no se reescribe, porque prueba el abono que interrumpe la prescripción (Código Civil, arts. 1506 y 1507; certeza media, sin cotejar el texto oficial). El ajuste se traslada y no reduce la base ni el IVA de la factura, que va por el total de la venta. La clase del anticipo se deduce o se exige, y no cambia la obligación de facturar. No recomienda una variable de «clase por omisión».
- **`arquitecto-de-datos`:** el recibo sube por `trasladada_de_id` hasta la primera aplicación, sin migración. El ajuste trasladado necesita un índice. La idempotencia necesita `hash_del_contenido`. La `0013` se regenera en vez de crear una 0014, porque no está en `main`.
- **`representante-del-usuario`:** coincide en lo de fondo. Retira su propuesta de la variable `cuentas-por-cobrar.recibos.clase_de_anticipo` y acepta el criterio de los dos especialistas.

**1. Recibo después de un traslado de deuda**
- Se reimprime como se entregó: mismo número, fecha, comprobantes («No. CV-…»), montos y saldos anterior y nuevo. Dos comprobantes son dos renglones, aunque hoy los cubra una sola factura.
- No cita la factura, su serie ni su autorización, ni lleva una nota de regularización. La única diferencia admitida es la marca «Reimpresión».
- Cada aplicación se muestra con el cargo de su aplicación original, siguiendo `trasladada_de_id` hasta la raíz y no un solo salto. Fichas, saldos y reportes usan la vigente. La ficha del cobro sí muestra a qué factura pasó el abono. **[Desde la unión con CXC-4, 2026-12-22]** el recibo toma las líneas que nacieron con el cobro, sin subir por los traslados: ver «Unión de CXC-4 con CXC-3b».
- El traslado no es un cruce de clases y no exige `cruces_de_saldo`.
- **Por qué:** §4.6, §6.3, §24.8-I y §25.6; no se cambian registros ya hechos. **Configurable:** no; la copia de la empresa debe coincidir con la del cliente.

**2. Ajustes y castigos al regularizar**
- Se confirma §24.8-G. El ajuste de diferencia menor vigente **se traslada**; solo el **castigo vigente** se rechaza (`regularizacion_con_castigo`). Un castigo o ajuste ya anulado no impide trasladar.
- El ajuste nuevo queda en la factura con igual monto, fecha original, causa, motivo y `cobro_id`, más `trasladado_de_id`. El anterior queda `anulado` con el motivo «Trasladado a la factura que regulariza el comprobante».
- Se agrega el índice parcial sobre `ajustes_de_saldo.trasladado_de_id`. Auditoría: una entrada `corregir` por ajuste en `cuentas-por-cobrar.ajustes`. No se publica evento contable.
- Mensaje del rechazo: «Anule primero el castigo, con su motivo». No menciona ajustes.
- **CXC-4 y CXC-7:** los reportes de ajustes anulados excluyen los trasladados. **VCJ-8:** anular el cobro de origen anula también el ajuste trasladado.
- **Requisito de cierre de VCJ-9:** si un castigo, ajuste o cobro se anuló después de la fecha de emisión de la factura, el traslado copia ese historial, para que los cortes intermedios no cambien.
- **Para VCJ-9:** el vencimiento heredado (`hereda_vencimiento`) sirve para la antigüedad de la cartera y no se envía al DTE.
- **Configurable:** la regla no, porque protege los saldos a cada corte. El tope ya lo es (`cuentas-por-cobrar.ajustes.tope_diferencia_menor`, predeterminado Q1.00).

**3. Idempotencia del pago en caja**
- Se cumple §4.7 completo, también en anticipos. `movimientos_de_caja` suma `hash_del_contenido` (nulo): solo existe si hay clave, y es obligatorio en un `abono_de_cartera` con clave.
- El hash cubre turno, cliente, medio, monto, referencia, banco del cheque, aplicaciones ordenadas por cargo, clase del saldo a favor y datos del anticipo.
- Mismo contenido y mismo usuario: se devuelven los recibos ya emitidos, sin error, aunque los dos toques lleguen a la vez. La carrera deshace toda la transacción, con sus números, y relee.
- Cualquier otro caso: 409 `clave_de_idempotencia_reutilizada`, sin revelar el pago anterior. Mensaje: «Este pago ya se registró con otros datos. Revise los pagos del turno antes de cobrar de nuevo».
- **VCJ-8:** `RegistrarMovimiento` tiene la misma falta y se corrige allí con esta columna.
- **Por qué:** con mala señal el reintento es normal, y un error sobre un pago que sí entró invita a cobrar dos veces. **Configurable:** no; protege el dinero.

**4. Efectivo que pide referencia**
- Si el medio tiene `pideReferencia`, el campo se muestra y se exige, sea efectivo o no. En efectivo, la etiqueta y el error dicen «Número de referencia», no «cheque o boleta».
- **Configurable:** ya lo es, por medio de pago. **Predeterminado:** el Efectivo de sistema no la pide.

**5. Auditoría al superar el límite de consultas (§24.8-N.2)**
- Se registra la primera vez que se supera y, si sigue, como máximo **una entrada por usuario y empresa cada 15 minutos**, para que quien abuse no llene la bitácora.
- Va en `core.auditoria`, con el recurso propio `cuentas-por-cobrar.consultas-de-clientes`, la acción nueva `limite_superado` y el usuario como registro. No usa `cuentas-por-cobrar.controles`, que es permanente: esta entrada tiene **conservación normal**.
- Guarda qué consulta fue, el límite y la ventana. Nunca el texto buscado, clientes ni saldos.
- Se escribe en su propia transacción. Si falla, se registra el error y el 429 sale igual.
- Se verá en Auditoría de Ventas (VCJ-7), con su permiso (VJ-P15).
- **Predeterminado:** 60 consultas por minuto por usuario. **Configurable:** no por empresa; es una protección contra copiar la lista de clientes, y la podría aflojar la misma persona que se vigila.

**6. Clase del recibo de un anticipo en la oficina (§24.8-I)**
- `POST /cobros` y la pantalla Cobrar aceptan `claseDelSaldoAFavor`, igual que la caja:

| Caso | Clase del recibo |
|---|---|
| Con pedido (desde VCJ-8) | La de la forma de venta del pedido |
| Abona cargos de una sola clase y sobra dinero | La de esos cargos, sin preguntar |
| Sin cargos ni pedido | **Elección obligatoria**; si falta, se rechaza con el mismo error de la caja |
| Cargos de las dos clases | Se sigue rechazando (`recibos_de_dos_clases`) |

- El servidor nunca supone «cobro», y el valor por omisión de la columna no debe tapar la falta.
- **Predeterminado en pantalla, en oficina y en caja:** si la empresa solo tiene activas formas de venta de una clase, esa opción viene marcada, a la vista y se puede cambiar. Si tiene de las dos, o ninguna, no viene nada marcado.
- **Configurable:** depende de las formas de venta activas de cada empresa. No se crea otra variable, para que el recibo de control no salga en automático sin que nadie lo decida.
- Textos: «¿Qué documento entregará por la venta?», con «Factura (recibo de cobro)» y «Comprobante de control (recibo de pago)». Ayuda: «El recibo no sustituye la factura cuando la ley la exige».
- La clase no quita los avisos ni rechazos de anticipos de §24.8-F y §24.10-F. Una vez emitido el recibo no se edita: se anula o se cruza.

**7. Pruebas obligatorias antes de integrar**
- Recibo idéntico antes y después del traslado, con uno y con dos comprobantes.
- Mismo saldo a cualquier corte con cobro, abono, ajuste y un castigo anulado antes de la emisión de la factura. Con castigo vigente se rechaza y nada cambia.
- Factura con ajuste trasladado: el total y el IVA no cambian; solo baja el saldo.
- `RecibirDocumento` con `sustituyeCargos` de punta a punta, y rechazo real al anular una factura que regularizó.
- `hereda_vencimiento` contra PostgreSQL: acepta un vencimiento anterior a la emisión solo con la marca, y rechaza la marca si el origen no es `libro_de_ventas`.
- `NumeradorDeRecibosDrizzle`: la numeración de la caja gana sobre la general y cada clase usa la suya.
- Misma clave con otro contenido: 409. Doble toque de un anticipo: un solo cobro, los mismos recibos y sin hueco en la numeración.
- Dos pagos simultáneos al mismo cargo: el segundo se rechaza por saldo. Un pago con dos recibos cruzado con una venta: sin interbloqueo (§25.4).
- Anticipo de oficina sin clase: se rechaza. Con cada clase: título, leyenda y numeración correctos.
- Efectivo con `pideReferencia`: el campo aparece y se puede cobrar.
- Límite superado varias veces en 15 minutos: una sola entrada, sin datos de clientes.

**Migración:** el índice del punto 2 y la columna del punto 3 entran regenerando `0013_cxc_3b_pago_en_caja`, mientras no esté en `main`.

**Correcciones a «CXC-3b, decisiones y pendientes»**
- En «Traslado de deuda», cambiar «Con castigo o ajuste vigente se rechaza» por «Con castigo vigente se rechaza; los ajustes de diferencia menor se trasladan (§24.8-G)».
- En el cobro de oficina, cambiar «Su anticipo sigue saliendo con recibo de cobro» por «Su anticipo exige elegir la clase del recibo (§24.8-I)».
- Quitar de «Pendientes» los ajustes de CXC-4, la clase del anticipo en la oficina y la auditoría del límite.
- Agregar a «Pendientes» lo asignado arriba a VCJ-8, VCJ-9, CXC-4 y CXC-7.

#### CXC-5, decisiones y pendientes (2026-12-22, servidor)

**Acción.** `POST /cuentas-por-cobrar/cobros/:id/rechazar` (`cobros.rechazar`, cartera encendida) con `motivo` (1–300), `fecha` (la del banco; hoy
si falta, no futura ni anterior al cobro), `cuentaBancariaId` y `sinDebitoEnElBanco`. Responde el cobro con `rechazo` (`fecha`, `motivo`,
`movimientoId`) y `avisos`. Todo en una transacción: débito «Cheque rechazado», aplicaciones de dinero sin vigencia (las retenciones se quedan,
V-7), recibo `rechazado`, auditoría `anular` con `causa: rechazo`, Libro de ventas (`marcar_procesado` falso solo si el cargo quedó sin
movimientos) y evento `cuentas-por-cobrar.cobro_rechazado`.

**Decisiones.**

1. **Débito en Bancos.** Depósito o nota ligada: en la misma cuenta del movimiento, sin elegirla (`debito_del_rechazo_ya_definido`); con
   Bancos apagado se rechaza (`bancos_no_disponible`). Cheque recibido en **caja** o **directo** (sin movimiento): con Bancos activo hay que
   mandar `cuentaBancariaId` o `sinDebitoEnElBanco: true` (`debito_del_rechazo_sin_indicar`), porque el concepto está reservado y no se podría
   poner a mano después. Por eso la `0021` relaja el check `cobros_movimiento_de_rechazo`: esos dos pueden llevar débito aunque no tengan
   `movimiento_id`.
2. **Un cheque, varios recibos.** Si el pago en caja salió en dos recibos (`grupo_de_pago_id`), se rechazan los dos, con un solo débito por la suma.
3. **Lo concedido por el cobro.** Sus ajustes de diferencia menor y cruces vigentes se anulan con el mismo motivo, con su auditoría y
   su evento; con una devolución vigente de su saldo a favor se rechaza (`cobro_con_devoluciones`; el caso de la devolución ya entregada
   es CXC-5d).
4. **El recibo entregado no se reescribe:** se reimprime con sus renglones y saldos, y estado `rechazado`.
5. «Valores por depositar» a una fecha anterior al rechazo sigue contando el cheque directo.
6. El recargo es una nota de débito aparte en Libro de ventas (VC-P11); la comisión del banco se registra en Bancos.

**Pendiente.**

- **CXC-5c (pantallas), hecho (2026-12-22):** botón «Cheque rechazado» en la ficha de un cobro vigente con cheque (`cobros.rechazar`,
  cartera encendida). Una sola ventana pide fecha y motivo, pregunta si el banco lo debitó (sin respuesta marcada, solo cuando no entró por
  Bancos y Bancos está activo) y resume lo que va a pasar; su botón rojo confirma. Los avisos quedan en la ficha; la ficha, la lista y el
  recibo dicen «Rechazado» con fecha y motivo (el DTO del recibo ganó `rechazo`).
- **Venta de contado pagada con cheque:** punto 2 de la respuesta del representante de abajo (CXC-5v).
- **Caja:** punto 3 de la misma respuesta (la pregunta, en CXC-5; la salida del cheque del turno, en CXC-5v).
- **VCJ-12:** asiento de `cobro_rechazado` (reverso contra Bancos o Valores por depositar según `movimientoDeRechazoId` y `destinoDelDinero`).

**Cómo quedó programado lo de la respuesta (2026-12-22).**

- Acciones nuevas: `GET /cuentas-por-cobrar/cobros/:id/rechazo` (`cobros.rechazar`; dice si hay que preguntar por la caja y quién
  responde por el turno) y `POST /cuentas-por-cobrar/retenciones-de-cobros/:retencionAplicadaId/quitar` (`cobros.aplicar`). El rechazo
  acepta `yaSalioDeLaCaja`. Migraciones `0021` (check y llaves hacia las retenciones recibidas) y `0022` (función
  `turno_con_el_cheque` y auditoría permanente).
- `destinoDelDinero` del rechazo no vale todavía `caja`: en CXC-5 un cheque de la caja solo se rechaza si ya salió, y sin débito queda
  `sin_identificar`. `caja` llega con CXC-5v.
- Las reglas de unión 1 a 3 y la prueba 11 quedan para VCJ-8, que no está unido en esta rama; la 4 ya está. La prueba 10 se hizo con
  dos pagos distintos, porque el cobro en caja admite un solo medio por pago.
- La pantalla de «Cobrado sin caja ni banco» es de VCJ-7; el servidor ya entrega la línea, la sección y el cuadre.
- Cierre (2026-12-23): se pregunta por el cheque siempre que el turno del recibo siga abierto, la auditoría guarda
  `yaSalioDeLaCaja` cuando se preguntó, y el reporte de Movimientos de Bancos dice «cuyo cheque fue rechazado». La regla
  5 de unión (`ventaDe` por `cobros.venta_id`) queda para VCJ-8. Ver «cierre de CXC-5».

> **Revisión de seguridad (2026-12-23).** `seguridad` revisó `cuentas_por_cobrar.turno_con_el_cheque(uuid[])` y dio el visto bueno para unir CXC-5. La empresa sale de `app.empresa_id`; sin ella no devuelve nada, un cobro ajeno responde igual que uno inexistente y las llaves compuestas impiden filas de otra empresa. La ruta exige `cobros.rechazar` y que el cobro sea de la empresa activa. Solo entrega el nombre de quien responde por el turno, que no queda en auditoría ni en eventos, y su respuesta no cambia débitos, montos ni el turno. Sus recomendaciones para este paso se aceptaron (puntos 9, 11 y 13). **Condiciones para CXC-5v:** preguntar siempre que el turno esté abierto (resuelto en el punto 9), bloquear el turno antes de sacar el cheque y la regla del turno posterior (punto 10). Lo general queda en R-6: `pg_temp` al final en las demás funciones `security definer`, quitar `temporary` a `public`, la prueba de inventario H-13 y que el dueño de esas funciones no sea `SUPERUSER`.


#### CXC-5: reglas de unión con VCJ-8, programadas (2026-12-23)

- **Mismo cheque:** mismo pago, número y banco, sin espacios sobrantes ni mayúsculas. `GET …/cobros/:id/rechazo` dice en cuántos `recibos` salió.
- **Cheque rechazado:** su pago no se devuelve, no pierde vigencia ni cuenta como anticipado (tampoco al apagar la caja). El recibo directo no apunta a su
  pago: se reconoce por venta, número y banco. La ficha de la venta lo dice (`chequeRechazado`). Sin migración.
- **Anticipo al entregar:** publica `saldo_a_favor_aplicado`. **VCJ-12** lo contabiliza por ese aviso o por `venta_entregada.anticiposAplicados`, no por
  los dos.
- **Recibo rechazado:** «Anular» responde `recibo_con_cheque_rechazado`.
- **Por decidir antes de VCJ-12:** «cierre de CXC-5» pide que `cobro_anulado` separe, como el rechazo, lo aplicado después (con su propio
  `saldo_a_favor_desaplicado`); la tabla de pruebas del punto 29 de VCJ-8 pide el anticipo aplicado dentro de `aplicaciones`. Se dejó como el punto 29:
  los eventos suman igual de las dos formas y todavía ningún módulo los escucha.

#### Respuesta del representante del usuario (2026-12-22): revisión de CXC-5

_Responde las dos preguntas de producto de la revisión de CXC-5 (la venta de contado pagada con cheque y el cheque que sigue en la caja) y los puntos que agregaron los dictámenes. Reemplaza los pendientes «Venta de contado pagada con cheque», «Caja» y «AnularCobro» de «CXC-5, decisiones y pendientes», y cambia un renglón de §4.4 que ninguna pregunta al dueño había tratado. La consulta a `contador-guatemala` que pedía esa nota queda cumplida con su dictamen. Nada se escala: ninguna respuesta cambia una decisión del dueño, gasta dinero ni toca datos reales. El dueño puede revisarlas y cambiarlas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. El rechazo no cambia la venta ni sus impuestos: el cliente vuelve a deber. Corrige su V-7: la retención se queda por omisión, pero la acción para quitarla no existía y hace falta, también en recibos vigentes y con constancia. En una venta de contado se debe el monto del cheque, vencido desde el día de la venta, y recomienda exigir el cliente. No se puede suponer que el cheque ya salió de la caja. Sin su propia línea, un cheque directo rechazado sale en el reporte como depositado. Caso nuevo: pedir que se anule una devolución ya pagada falsea el banco |
| `arquitecto-de-datos` | Quitar una retención no pide tablas. El contado con cheque pasa por la cartera desde que se vende, como la venta mixta de VCJ-8, sin tablas ni migración. Con el turno abierto hay que preguntar, porque el depósito guarda montos y no qué cheques lleva. El evento debe decir dónde estaba el dinero al rebotar. Da dos reglas para unir con VCJ-8 |
| `representante-del-usuario` | Conforme con ambos. Donde no coinciden, sigue al contador en las retenciones con constancia (punto 1) y al arquitecto en la cartera apagada (punto 2). Retira lo que proponía en su dictamen anterior: quitar retenciones solo en recibos rechazados, solo avisar cuando falta el cliente, crear un cargo aparte al rechazar y sacar el cheque de la caja con una acción separada. En el punto 6 precisa una regla de unión y agrega dos, vistas al leer el código de VCJ-8, sin correr pruebas |

**1. Quitar una retención ya aplicada (CXC-5, después de unir CXC-4).** Ejemplo: factura de Q11,200, pagada con un cheque de Q10,700 y una retención de ISR de Q500. El cheque rebota y el cliente, que al final no retuvo, paga los Q11,200. Sin esta acción quedan Q500 a favor que nadie debe, y la factura no se puede anular.

- **Predeterminado:** al rechazar, las retenciones se quedan (V-7) y el cliente debe solo el neto. Nunca se quitan solas.
- **Acción «Quitar»** en cada retención de la ficha del cobro, en recibos rechazados y vigentes. Pide motivo (1 a 300), `cobros.aplicar` (el permiso de quitar una aplicación) y la cartera encendida. No pide segunda persona, porque no sale dinero.
- **Por qué también en vigentes:** si el cliente descontó y nunca dio constancia, hoy hay que anular el cobro entero, y con él un depósito real.
- **Efecto:** la factura vuelve a deber ese monto desde hoy; los saldos de fechas anteriores y el recibo no cambian. Se anula también la diferencia menor que ese recibo perdonó en la misma factura, como al quitar una aplicación.
- **La factura** sigue procesada y no se anula mientras tenga una retención aplicada. Cuando se queda sin movimientos, vuelve a pendiente.
- **En Libro de ventas** la retención vuelve a estar pendiente. Si el cliente no va a retener, se anula allá: la ventana lo dice y lleva a ella. Mientras siga vigente, el próximo cobro la vuelve a ofrecer y «ISR mensual» no cuenta la factura como pago directo (§7.6 de cartera).
- **Con constancia** también se puede, con una confirmación: «El cliente ya le retuvo Q[monto] con la constancia [número]. Si le cobra ese monto, se lo estaría cobrando dos veces». La constancia no cambia. El arquitecto prefería bloquearlo y dejó la decisión al contador; bloquear dejaría atrapada una factura cuyo DTE ya se anuló.
- **Recibo de solo retenciones:** la última no se quita; se anula el recibo.
- **Rastro:** auditoría permanente `quitar` en `cuentas-por-cobrar.retenciones-aplicadas` y evento `cuentas-por-cobrar.retencion_desaplicada`, con el día en que se quitó.
- **Configurable:** nada. Depende de cada cliente y de cada factura; quién puede hacerlo lo dan los permisos.

| Cuándo | Aviso |
|---|---|
| Al rechazar, sin constancia | «Las retenciones se mantienen: el cliente debe solo el neto. Si no le va a retener, quítelas en la ficha de este recibo» |
| Al rechazar, con constancia | «El cliente ya le retuvo Q[monto]: debe solo el neto» |
| Al quitar una de ISR del régimen opcional simplificado | «Si el cliente no le va a retener, usted debe pagar ese ISR (con multa e intereses si ya venció). Anule la retención en Libro de ventas» |
| «ISR mensual», en un mes marcado como pagado | «Falta pagar: una factura que contaba con retención ahora es de pago directo» |

Los textos no llevan plazos, tasas ni artículos: las cifras de ley son parámetros. Si el mes ya se declaró y el control de períodos está encendido, el aviso agrega que primero hay que reabrirlo.

**2. Venta de contado pagada con cheque (paso nuevo CXC-5v).**

- **Regla:** la venta no se anula (§11.2). No cambian la entrega, el comprobante, la factura, el IVA ni el inventario. El cliente vuelve a deber el monto del cheque, vencido desde el día de la venta, y esa deuda cuenta en los saldos desde la fecha del rechazo.
- **Cómo, con la cartera encendida:** la venta de contado con algún pago en cheque pasa por la cartera al venderse, como la mixta de VCJ-8. Nacen un cargo por el total, que vence ese mismo día (en un pedido, el de la entrega) sin usar los días de crédito del cliente, y un recibo por cada pago. El saldo queda en cero. Si el cheque rebota, se usa la acción de CXC-5 en su recibo.
- **Por qué así y no creando el cargo al rechazar:** no pide tablas ni migración, deja una sola acción de rechazo y sirve igual para la venta formal (VCJ-9, con el cargo que nace del documento; CV-19).
- **Sigue siendo de contado:** no pide la función ni el permiso de crédito, no mira el límite y el recibo no se imprime solo. Efectivo, tarjeta y transferencia siguen sin tocar la cartera y sin sumar un toque.
- **Cliente:** `cuentas-por-cobrar.mostrador.cliente_en_pago_con_cheque` (empresa e instalación; en «Controles de ventas y caja», con su auditoría).

| Valor | Qué hace |
|---|---|
| `obligatorio` (predeterminado) | No cobra con cheque sin cliente: «Elija al cliente: si el cheque se rechaza, lo necesitará para cobrarle» |
| `aviso` | Deja vender y avisa. Si el cheque rebota, el cliente se pide al rechazar y entonces la venta pasa por la cartera, sin cambiar los saldos anteriores |

- **Por qué obligatorio:** sin nombre no hay a quién cobrarle, y ese dinero se pierde. El cliente se crea ahí mismo con solo el nombre (alta rápida, VCJ-8a). Debe quien compró, aunque el cheque sea de otra persona.
- **Cartera apagada:** nada cambia ni se pide cliente; el débito se anota en Bancos con «Cheque rechazado» (§24.6-C). El contador quería también ahí una lista de cheques por cobrar. No se agrega, porque llevar esa deuda es lo que hace la cartera, y la empresa puede encenderla.
- **Por definir antes de programar (`arquitecto-de-datos`):** cómo entra a la cartera una venta ya hecha. Debe servir con `aviso` y para una venta hecha con la cartera apagada, sin repetir el débito que ya se anotó a mano (§24.8-Q).
- **Recibir cheques o no** ya es configurable (medio de pago «Cheque»).
- **Urgencia:** con la cartera encendida, Bancos reserva el concepto «Cheque rechazado», así que hasta CXC-5v el rechazo de un cheque de contado no se puede registrar con su concepto. Por eso va antes del primer cliente que reciba cheques en caja o mostrador.

**3. Cheque que sigue en un turno abierto.** No se supone que ya salió: se pregunta.

- **Cuándo:** ver el punto 9 (cierre de CXC-5): siempre que el turno del recibo siga abierto, sin comparar montos.
- **Pregunta, sin respuesta marcada:** «¿Este cheque ya salió de la caja con un depósito o un traslado registrado?». Sin respuesta se rechaza con código propio.
- **«Sí»:** se registra el rechazo y el turno no cambia.
- **«No», en CXC-5:** no se acepta, con código propio: «Si ya lo depositó, registre primero el depósito del turno. Si el banco no se lo recibió, cierre el turno contándolo y después registre el rechazo».
- **«No», desde CXC-5v:** el cheque sale del turno en el mismo acto, con una `devolucion` de medio cheque ligada a su pago, una sola vez. Ya no se pregunta por el débito del banco ni se admite: si el banco lo debitó, faltó registrar el depósito. Desde qué turno sale lo dice el punto 10 (cierre de CXC-5).
- **Quién acepta esa salida:** si el turno es de otra persona, su responsable (`aceptar_devolucion`, como en VCJ-8). En el turno propio basta `cobros.rechazar`, porque no sale efectivo y el cliente vuelve a deber; `seguridad` lo confirma antes de programar CXC-5v.
- **Turno cerrado:** no se toca; de dónde sale el cheque, en el punto 10 (cierre de CXC-5).
- **Quien no ve esa caja** recibe la pregunta y el nombre de quien responde por el turno, sin ningún monto. La función `security definer` que responde sí o no la revisa `seguridad`.
- **Ayuda:** «Guarde el cheque con la razón del banco. Entrégueselo al cliente solo cuando pague». Si el cheque nunca se llevó al banco no es un rechazo: se anula el recibo.
- **Configurable:** nada. Es la exactitud del arqueo, igual para todo negocio.

**4. «Cobrado sin caja ni banco» (CXC-5; pantalla, impresión y Excel en VCJ-7).** Sigue el criterio al corte del punto 10 de CXC-4.

Cuadre: saldo anterior + efectivo y cheques cobrados − anulado de recibos anteriores − **rechazado de recibos anteriores** − devuelto en efectivo − depositado = «Valores por depositar» a la fecha.

| Caso | Lista | Cuadre |
|---|---|---|
| Cobrado en el período y rechazado después del `hasta` | Marcado «Rechazado el <fecha>» | Suma en «cobrado» |
| Cobrado y rechazado dentro del período | Marcado | No suma ni resta |
| Cobrado antes y rechazado dentro del período | En la sección «Rechazados de períodos anteriores» | Resta en «Rechazado de recibos anteriores» |
| Cobrado y rechazado antes del período | No aparece | Ya descontado en el saldo anterior |

- La línea se muestra si no es cero. Detalle: número, fecha, fecha y motivo del rechazo, monto y quién lo registró.
- Un cheque que ya había salido de «Valores por depositar» no resta otra vez. Hoy la base no permite ligar un cheque directo a un depósito, así que ese caso se prueba en el dominio.
- Lo que se responda sobre el débito del banco no cambia el cuadre.
- **Configurable:** nada; este reporte no se apaga (VU-P2).

**5. Devolución ya entregada al cliente (paso nuevo CXC-5d, antes del primer cliente).** Ejemplo: cheque de Q12,000 para una factura de Q10,000. El negocio devolvió los Q2,000 que sobraban y después el cheque rebotó: el cliente debe Q12,000.

- **Problema:** hoy se pide anular la devolución. Si el dinero ya salió, anularla borra una salida real. Pagar de más con un cheque sin fondos y pedir la diferencia es, además, un fraude conocido.
- **Desde CXC-5** el mensaje dice: «De este cobro ya se devolvió dinero al cliente. Anule la devolución solo si el dinero no salió. Si ya salió, este caso todavía no se puede registrar».
- **En CXC-5d** el rechazo se registra, la devolución queda vigente y nace un cargo por lo devuelto, que cita el cheque y la devolución. No es una venta: no lleva IVA, DTE ni inventario, y no entra al libro ni a los reportes de ventas. `arquitecto-de-datos` define ese cargo y su lugar en la conciliación (§24.10-L7).
- **Por qué un paso aparte:** necesita un cargo nuevo y no debe retrasar CXC-5. El contador lo acepta si queda antes del primer cliente.
- **Configurable:** nada; es lo que el cliente debe.

**6. Evento, unión con VCJ-8 y migración (CXC-5).**

- **Evento:** `cobro_rechazado` dice dónde estaba el dinero al rebotar (banco, caja, valores por depositar o sin identificar) y suma medio, venta, saldo a favor y si era anticipo, como `cobro_anulado` (VCJ-8, punto 13). Sale uno por recibo, con el mismo movimiento de rechazo. Cada diferencia menor y cada cruce que se anula publica también su evento. Se completa ahora porque lo publicado no se corrige después.
- **Cheque directo con Bancos activo:** la ventana aclara «Elija la cuenta solo si este cheque ya está en Bancos o en su saldo inicial».
- **Reglas de unión** (las aplica el paso que se una segundo):
  1. El mismo cheque es el del mismo pago con igual número y banco. Dos cheques distintos de un mismo pago se rechazan por separado.
  2. Al anular la venta, el pago cuyo recibo está rechazado no se devuelve ni pierde vigencia. Ese cheque ya salió de la caja, y restarlo otra vez descuadraría el turno.
  3. El cheque de un anticipo se puede rechazar aunque el anticipo esté reservado. El pedido sigue vigente, ese pago deja de contar y al entregar se cobra completo. Hoy VCJ-8 lo seguiría contando como pagado, porque suma `pagos_de_venta`.
  4. La reimpresión de un recibo rechazado lleva la marca «Rechazado» con su fecha, igual que «Anulado» (completa el punto 10 de VCJ-8).
- **Migración:** la `0014` se regenera con el siguiente número libre. Suma a la auditoría permanente `cuentas-por-cobrar.retenciones-aplicadas`, `…aplicaciones` y `…aplicaciones-de-abonos`. Agrega la llave compuesta y el índice de `retenciones_aplicadas` y `retenciones_de_venta` hacia `libro_de_ventas.retenciones_recibidas (id, empresa_id)`.

**7. Pruebas para cerrar los pasos (PostgreSQL real)**

CXC-5:
1. El ejemplo del punto 1 completo: rechazar, comprobar que la factura sigue procesada y no se anula, quitar la retención, anularla en Libro de ventas, cobrar Q11,200 sin sobrante y ver la factura en «pago directo».
2. Quitar una retención con constancia y aplicarla en otro recibo, una sola vez.
3. Quitar en un recibo vigente. Se rechaza quitar la última de un recibo de solo retenciones. Un corte anterior y la reimpresión no cambian.
4. Rechazar un cheque que perdonó una diferencia y cruzó clases: ambos quedan anulados, auditados y con evento.
5. Con una devolución vigente se rechaza con el mensaje del punto 5.
6. Un cargo que se queda sin movimientos vuelve a pendiente en Libro de ventas.
7. Cheque directo rechazado sin Bancos, de punta a punta, con «Valores por depositar» antes y después. Cada fila de la tabla del punto 4, y un directo con débito que baja una sola vez.
8. Contenido del evento, y dos recibos del mismo cheque.
9. Turno abierto sin respuesta, con «Sí» y con «No»; usuario que no ve la caja; turno cerrado.
10. Dos cheques distintos en un mismo pago: se rechaza solo uno.
11. Anular la venta después del rechazo no devuelve ni resta otra vez el cheque. Un pedido con el anticipo rechazado cobra el total al entregar.
12. «Falta pagar» en un mes ya marcado como pagado.

CXC-5v:
1. Venta de Q500, con Q200 en efectivo y Q300 en cheque: saldo cero. Tras el rechazo debe Q300, vencidos desde el día de la venta, y el turno cerrado no cambia.
2. No pide crédito ni límite. Una venta de contado en efectivo no toca la cartera.
3. `obligatorio`, `aviso` y cartera apagada.
4. El cheque sale del turno en el mismo acto: una sola vez, con aceptación si el turno es ajeno y sin débito del banco a la vez.
5. En la venta directa sin Bancos, el cheque cuenta una sola vez en el reporte.

CXC-5d: el ejemplo de Q12,000, con la devolución vigente y sin tocar su movimiento.

**8. Cambios en los documentos y los pasos**

| Dónde | Cambio |
|---|---|
| Nota «CXC-5, decisiones y pendientes» | «Venta de contado» remite al punto 2 y «Caja», al punto 3. Se borra «AnularCobro sigue sin programarse»: lo hizo CXC-4 |
| §4.4, fila Contado | «No toca la cartera aunque tenga cliente, salvo que un pago sea con cheque y la cartera esté encendida (CXC-5v)» |
| §5.2, ecuación de cheques | «Σ cheques rechazados o devueltos al cliente» |
| §8.5 de cartera y V-7 del dictamen del 2026-11-19 | Donde dice «con la acción que ya existe», va «con «Quitar», en la ficha del recibo (CXC-5)» |
| §24.5, CXC-5 | Suma los puntos 1, 3 (la pregunta), 4, 5 (el mensaje) y 6 |
| §24.5, **CXC-5v** (nuevo) | Contado con cheque y salida del cheque de un turno abierto (puntos 2 y 3). Backend y frontend; depende de CXC-5, VCJ-8 y VCJ-8a; revisa `seguridad`. **Antes del primer cliente que reciba cheques en caja o mostrador** |
| §24.5, **CXC-5d** (nuevo) | Rechazo con una devolución ya entregada (punto 5). Backend y frontend; depende de CXC-5 y del diseño de `arquitecto-de-datos`. **Antes del primer cliente** |
| §24.5, VCJ-7 | Suma la línea «Rechazado de recibos anteriores» y la sección «Rechazados de períodos anteriores». Un pago que ya tiene recibo no se suma otra vez desde `pagos_de_venta` |
| §24.5, VCJ-9 | El contado formal pagado con cheque sigue el punto 2 |
| §24.5, VCJ-12 | Depende también de CXC-5v y CXC-5d. Contra Clientes, según el contador: Bancos si hubo débito; Caja si el cheque seguía en la caja; Valores por depositar si era directo; la diferencia menor, en la cuenta donde se perdonó; la retención quitada, en la cuenta que se cargó al aplicarla. La `devolucion` de un cheque rechazado no lleva partida propia. Falta preguntarle qué cuenta usa un cheque que ya salió de la caja y el banco no debitó, y confirmar su opinión de que el IVA de un servicio de control sin factura vuelve a «no exigible» |
| VCJ-8, pendiente «Cheques que quedan en la caja al cerrar» | Suma: anular una venta o un recibo pagado con cheque en un turno cerrado lo saca hoy de un turno que no lo esperaba, y daría un sobrante falso |
| `docs/DONDE-QUEDAMOS.md` | CXC-5v y CXC-5d entran en «Obligatorio antes del primer cliente», CXC-5v con su condición. En «Menor de CXC-4» se quita que las aplicaciones no están en la auditoría permanente: lo hace CXC-5 |

#### Respuesta del representante del usuario (2026-12-23): cierre de CXC-5

_Sigue la numeración de la respuesta del 2026-12-22 y manda sobre ella donde se contradigan: cambia el «Cuándo» del punto 3 y amplía los puntos 6 y 7. Nada se escala: ninguna respuesta cambia una decisión del dueño, gasta dinero ni toca datos reales. El dueño puede revisarlas y cambiarlas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `seguridad` | Visto bueno para unir CXC-5. `turno_con_el_cheque` toma la empresa de `app.empresa_id`, no entrega montos y responde igual por un cobro ajeno que por uno inexistente. Pide ajustes en la misma migración (H-1, H-2 y H-7), dejar en la auditoría que se declaró «ya salió» (H-5) y pruebas (H-6). Propone preguntar siempre que el turno esté abierto (H-3 y H-4) y pone condiciones para CXC-5v |
| `arquitecto-de-datos` | La función está bien en datos y RLS. Ejecutó con PostgreSQL real, con datos sembrados por SQL, las consultas de los hallazgos 1 y 2, y respondieron como dice el diseño; el cheque directo con débito en Bancos solo lo revisó leyendo el código. Comprobó dos casos en que la función calla aunque el cheque siga en la caja. Encontró que, al unir con VCJ-8, el evento del rechazo saldría sin su venta si quien rechaza no ve la caja. Las migraciones se renumeran |
| `contador-guatemala` | Nada de su materia en estos hallazgos. Sigue vigente su dictamen del 2026-12-22 |
| `representante-del-usuario` | Conforme con ambos. Donde no coinciden (cuándo preguntar), sigue a `seguridad`. Retira su regla anterior de callar cuando los cheques esperados no alcanzan el monto |

La revisión de `seguridad` que exigía el punto 3 para `turno_con_el_cheque` queda cumplida con su dictamen.

**9. Cuándo se pregunta por el cheque (P-1; reemplaza el «Cuándo» del punto 3).** Siempre que el turno del recibo siga abierto, sin comparar montos.

- **Predeterminado:** se pregunta, sin respuesta marcada. «Sí» registra el rechazo y no toca el turno. «No» sigue sin aceptarse hasta CXC-5v, con el mismo mensaje.
- **No se pregunta** si el turno del recibo ya cerró, ni por un cobro directo o por banco.
- **Por qué:** comparar montos falla. Si en ese turno se depositan o devuelven cheques de un turno anterior, la cuenta no alcanza y el sistema calla, aunque el cheque siga en la gaveta. Responder «Sí» cuesta un toque; callar descuadra la caja. Además, así nadie deduce cuánto se espera en cheques cuando el arqueo es ciego (S-18), y la ecuación del turno no queda escrita dos veces.
- **Ayuda bajo la pregunta:** «Si ya registró el depósito o el traslado de este cheque, responda «Sí»».
- **Configurable:** nada. Es la exactitud del arqueo, igual para todo rubro y régimen.

**10. De qué turno sale el cheque (P-2; se programa en CXC-5v).** Sale del turno abierto de la caja donde está hoy el cheque. Nunca del turno cerrado que lo recibió.

| Dónde está el cheque | Qué pasa al rechazarlo |
|---|---|
| En el turno que lo recibió, todavía abierto | Sale de ese turno (punto 3) |
| En la misma caja, con un turno posterior abierto | Sale del turno abierto. El cerrado no cambia |
| En otra caja que aceptó su traslado | Sale del turno abierto de esa caja |
| En un traslado que nadie ha aceptado | Primero se acepta o se rechaza el traslado; el mensaje lo dice |
| En una caja sin turno abierto | El rechazo se registra igual. El último cierre no cambia y el cheque no pasa a la siguiente apertura |
| Ya depositado | No sale de ninguna caja |

- **Quién acepta:** el responsable del turno de donde sale, si no es quien rechaza. En el turno propio basta `cobros.rechazar`. Sin turno abierto no se pide a nadie. `seguridad` confirma los dos últimos casos antes de programar CXC-5v.
- **Pregunta en CXC-5v:** se hace también cuando el turno del recibo ya cerró y la caja donde puede estar el cheque tiene otro abierto. Como el depósito y el traslado guardan montos y no qué cheques llevan, el sistema propone dónde está y la persona lo confirma.
- **Condición:** la ecuación de §5.2 todavía no pasa al turno siguiente los cheques que quedan al cerrar. Sin eso, sacar un cheque del turno posterior dejaría un esperado negativo. `arquitecto-de-datos` y `contador-guatemala` lo definen antes de CXC-3b-R («Cheques que quedan en la caja al cerrar») y CXC-5v lo usa. Esa definición también cubre la caja sin turno abierto y la revisión «caja con valores sin retirar» (§24.10-Z.1), para que un cheque ya rechazado no impida apagar la caja.
- **Candado:** en CXC-5v se bloquea el turno antes de sacar el cheque, en el orden único del módulo.
- **Mientras tanto, en CXC-5:** el rechazo no toca ningún turno y la deuda del cliente queda bien.
- **Por qué:** lo cerrado no cambia, y el cheque se descuenta donde de verdad se cuenta.
- **Configurable:** nada, por la misma razón del punto 9.

**11. Ajustes de `seguridad` que entran en CXC-5.**

- **Función (en su misma migración, que todavía no está en `main`):** cuerpo corto, que solo mira si el turno está abierto; `search_path = pg_catalog, pg_temp`; la empresa en cada unión, y «otra persona» cuando el responsable no tiene nombre, en vez de su nombre de usuario. Se corrige también el comentario que la encabeza.
- **Auditoría:** cuando se preguntó y se respondió «Sí», la entrada del rechazo guarda `yaSalioDeLaCaja: true`. Si después falta un cheque en el arqueo, se sabe quién declaró que ya había salido.
- **Fuera de este paso:** el arreglo general de los tipos temporales es R-6 (`diseno-rls-de-core.md`), que ya es obligatorio antes del primer cliente.

**12. Uniones (amplía el punto 6).**

- **Regla 5, con VCJ-8:** `ventaDe` lee `cobros.venta_id`, sin pasar por `pagos_de_venta`, que solo se ve con acceso a la caja. Lleva una prueba en la que rechaza un usuario sin esa caja y el evento `cobro_rechazado` sale con su venta. La aplica el paso que se una segundo.
- **Migraciones:** las de CXC-5 toman los siguientes números libres al unir, después de las de CXC-6 (`0017` y `0018`, ya en `main`), con snapshot nuevo y fecha posterior a la última aplicada. Si se vuelve a escribir la función, se usa `create or replace`: con `drop` y `create` quedaría abierta a todos los roles.

**13. Pruebas que faltan para cerrar CXC-5 (PostgreSQL real; completan el punto 7).**

1. **Devolución vigente:** cobrar con cheque más de lo que debe la factura, devolver el sobrante e intentar rechazar. Se comprueba el código `cobro_con_devoluciones`, el mensaje del punto 5, que Bancos no recibe débito y que el cobro sigue vigente.
2. **Cheque directo, las tres filas que faltan de la tabla del punto 4:**
   - rechazado después del `hasta`;
   - cobrado antes y rechazado dentro del período;
   - cobrado y rechazado antes del período.
3. **Cheque directo con Bancos activo y débito:** baja una sola vez.
4. **Turno abierto con un depósito o un traslado registrado por ese monto:** sigue preguntando; «Sí» rechaza sin cambiar el turno y «No» no se acepta. Usa su propia caja y su propio turno. Reemplaza la prueba que esperaba que dejara de preguntar.
5. **Depósito de un cheque de un turno anterior desde el turno abierto:** se sigue preguntando por el cheque que está en la gaveta (H-3).
6. **Otra empresa, de la misma cuenta y de otra:** la función no devuelve nada, y con la empresa correcta sí responde. La ruta da el mismo 404 que con un id inexistente.
7. **Privilegios de la función:** corre como el dueño con sus ajustes fijos, `public` no la ejecuta y `arrancar_app` sí.
8. **Auditoría:** guarda `yaSalioDeLaCaja` solo cuando se preguntó.

La comparación con `esperadoDelTurno` que recomendaba `arquitecto-de-datos` ya no hace falta, porque la función deja de calcular lo esperado.

**14. Cambios en los documentos y los pasos**

| Dónde | Cambio |
|---|---|
| Punto 3 de la respuesta del 2026-12-22 | El «Cuándo» remite al punto 9; «No, desde CXC-5v» y «Turno cerrado», al punto 10 |
| «Cómo quedó programado lo de la respuesta» | Se quita «que falta que revise `seguridad`» y se agrega el párrafo de su revisión, de abajo |
| §24.5, CXC-5v | Suma el punto 10. Depende también de la definición de «Cheques que quedan en la caja al cerrar» |
| VCJ-8, pendiente «Cheques que quedan en la caja al cerrar» | Suma la regla del punto 10 y la caja sin turno abierto |
| `docs/DONDE-QUEDAMOS.md` | En «Al unir CXC-5» se agregan la regla 5 y la numeración de las migraciones (punto 12) |

> **Revisión de seguridad (2026-12-23).** `seguridad` revisó `cuentas_por_cobrar.turno_con_el_cheque(uuid[])` y dio el visto bueno para unir CXC-5. La empresa sale de `app.empresa_id`; sin ella no devuelve nada, un cobro ajeno responde igual que uno inexistente y las llaves compuestas impiden filas de otra empresa. La ruta exige `cobros.rechazar` y que el cobro sea de la empresa activa. Solo entrega el nombre de quien responde por el turno, que no queda en auditoría ni en eventos, y su respuesta no cambia débitos, montos ni el turno. Sus recomendaciones para este paso se aceptaron (puntos 9, 11 y 13). **Condiciones para CXC-5v:** preguntar siempre que el turno esté abierto (resuelto en el punto 9), bloquear el turno antes de sacar el cheque y la regla del turno posterior (punto 10). Lo general queda en R-6: `pg_temp` al final en las demás funciones `security definer`, quitar `temporary` a `public`, la prueba de inventario H-13 y que el dueño de esas funciones no sea `SUPERUSER`.

**Respuesta del representante del usuario (2026-12-23), CXC-5: saldo a una fecha y eventos del rechazo.** Nada se escala al dueño, que puede revisar y cambiar cualquiera de estas respuestas. Los puntos 1 a 4 se hacen en CXC-5, antes de unirlo.

**Resumen de los dictámenes**
- **`contador-guatemala`:** correcto con ajustes; proceden los dos hallazgos. La diferencia perdonada vuelve el mismo día que el pago: la fecha del rechazo en el banco. Cada evento revierte solo lo que registró su evento de origen, y ninguna reversa sale antes de lo que revierte. No cambian el IVA, la factura ni las retenciones.
- **`arquitecto-de-datos`:** proceden los dos hallazgos, sin migración. La baja del ajuste se deriva en la consulta, y son dos las consultas por corregir. Propone separar las aplicaciones por `nacioConElCobro`, no por `cruceId`.
- **Diferencia entre ambos:** la deuda trasladada a una factura. Se sigue al contador (punto 2).

Con estos dictámenes queda cumplida la confirmación de los especialistas sobre estos dos hallazgos.

**1. Diferencia menor de un cheque rechazado, a una fecha de corte**
- La baja de un ajuste con `cobro_id` vale desde la menor de estas fechas: `cobros.fecha_de_rechazo`, `cobros.fecha_de_anulacion` y el día de `anulado_en`. Un ajuste sin cobro sigue solo con `anulado_en`.
- `anulado_en` no se retrocede: dice cuándo se registró la anulación.
- Se corrige en `movimientosDeUnCargo` (`saldos.sql.ts`), en `bajasSobreIniciales` (`movimientos-antes-del-inicio.sql.ts`), en `ajustes` (`hechos-del-cliente.sql.ts`), en `ajustesTrasladados` (`pares-entre-clases.sql.ts`) y en cualquier otra consulta que cuente ajustes a una fecha. La unión con `cobros` es externa, para no perder los ajustes sin cobro.
- Ejemplo: factura de Q101.00, cheque de Q100.00 y Q1.00 perdonado el 1-dic; el banco rechaza el 15-dic y se registra el 22-dic.

| Corte | El cliente debe |
|---|---|
| 14-dic | Q0.00 |
| 15-dic en adelante | Q101.00 |

- **Por qué:** los saldos «a una fecha de corte» usan la fecha de cada hecho (diseño de cartera). **Configurable:** nada; es exactitud del saldo. El tope de la diferencia menor ya se configura y no cambia.

**2. Qué revierte cada evento del rechazo**

| Qué se revierte | Dónde va |
|---|---|
| Aplicación vigente que nació con el cobro, aunque después se haya trasladado a una factura | `cobro_rechazado.aplicaciones` |
| El resto del recibo (monto menos lo anterior) | `cobro_rechazado.saldoAFavorCentavos` |
| Cada aplicación vigente hecha después con saldo a favor, con cruce o sin él, aunque luego se haya trasladado | Su propio `saldo_a_favor_desaplicado` |

- **Criterio:** si la aplicación original publicó `saldo_a_favor_aplicado`. En lo trasladado se sigue `trasladada_de_id` hasta la raíz. El traslado no publica ese evento, así que por sí solo no convierte una aplicación en saldo a favor. El evento cita el cargo vigente (la factura), que es donde vuelve la deuda.
- **`nacioConElCobro` no basta y no se cambia:** da falso en todo lo trasladado y lo usa la reimpresión del recibo. Se agrega un dato aparte para este fin.
- **Texto del contrato** (`cuentas-por-cobrar.contratos.ts` y §10.3 de cartera): «`aplicaciones`: lo que nació con el cobro y sigue vigente, en su cargo actual. `saldoAFavorCentavos`: el resto del recibo, incluido lo que después se aplicó o cruzó. Cada una de esas aplicaciones vuelve en su propio `saldo_a_favor_desaplicado`. Las aplicaciones y `saldoAFavorCentavos` suman siempre `montoCentavos`».
- La auditoría no cambia: guarda todas las aplicaciones vigentes del recibo.
- Ejemplo (cheque de Q150: Q100 a la factura y Q50 cruzados después):

| Evento | Clientes | Anticipos de clientes | Bancos |
|---|---|---|---|
| `cobro_rechazado` | cargo Q100 | cargo Q50 | abono Q150 |
| `saldo_a_favor_desaplicado` | cargo Q50 | abono Q50 | |
| **Resultado** | **cargo Q150** | **Q0** | **abono Q150** |

- **Por qué:** punto 6 de la respuesta del 2026-12-22, lo publicado no se corrige después. **Configurable:** nada; es el contrato entre módulos. Las cuentas contables las define cada empresa en Contabilidad (VCJ-12).

**3. Fecha de las reversas**
- `saldo_a_favor_desaplicado` sale con la mayor entre la fecha del rechazo y la de esa aplicación. `ajuste_anulado` sigue la misma regla con la fecha del ajuste.
- Ejemplo: el banco rechaza el 15-dic y el saldo se aplicó el 20-dic. La reversa sale el 20-dic.
- `cobro_rechazado` conserva siempre la fecha del banco. **Configurable:** nada.

**4. Quitar una aplicación (corrección de CXC-4, se hace en este paso)**
- `QuitarAplicacionDeCobro` publica `saldo_a_favor_desaplicado` con el día en que se quitó, no con la fecha en que se aplicó. Es la misma fecha que ya usa para el ajuste ligado.
- Ejemplo: aplicado el 5-nov y quitado el 10-dic. La reversa es de diciembre y noviembre no cambia.
- **Por qué:** es el mismo evento y contrato, y así coincide con el saldo al corte. Se quita de los pendientes de VCJ-12 en `docs/DONDE-QUEDAMOS.md`. **Configurable:** nada.

**5. Pruebas para cerrar CXC-5 (PostgreSQL real)**
1. El ejemplo del punto 1, con cortes al 14, 15, 17 y 22-dic.
2. Cambio de mes: rechazo del 30-nov registrado el 5-dic, con corte al 30-nov.
3. Un ajuste sin cobro anulado el 22-dic sigue contando al 17-dic.
4. El mismo rechazo sobre un saldo inicial (segunda consulta).
5. Los eventos del rechazo sumados juntos, en cuatro casos: saldo cruzado, saldo aplicado sin cruce, aplicación nacida con el cobro y trasladada a una factura, y saldo aplicado después y luego trasladado. En todos, Clientes sube y Bancos baja por el monto del cheque, y Anticipos queda en cero.
6. Una aplicación con fecha posterior al rechazo: la fecha de su evento, y los eventos contra el saldo de la cartera en cada corte.
7. Quitar una aplicación un mes después: el evento lleva el día en que se quitó.

**6. Queda anotado para otros pasos**
- **VCJ-8:** cuando `cobro_anulado` diga lo que revierte (punto 13), sigue las reglas de los puntos 2 y 3. Todo lo que aplique un cobro después de registrado, como el anticipo al entregar, publica su `saldo_a_favor_aplicado`; si no, el rechazo no sabría por dónde revertirlo.
- **VCJ-12:** definir en qué período entra el asiento si el rechazo cae en un mes contable ya cerrado, sin cambiar reportes cerrados. La conciliación debe contemplar el rechazo registrado con fecha anterior al día en que se quitó una aplicación: la cartera la descuenta desde el rechazo, pero los eventos ya publicados llevan otra fecha.

**Respuesta del representante del usuario (2026-12-23), CXC-5: la diferencia menor en el estado de cuenta de CXC-7.** Nada se escala al dueño, que puede revisar y cambiar esta respuesta. Completa el punto 1 de la respuesta «CXC-5: saldo a una fecha y eventos del rechazo» y se hace en CXC-5, antes de unirlo.

**Resumen de los dictámenes**
- **`contador-guatemala`:** correcto con ajustes; el hallazgo procede. La diferencia se perdonó para cerrar un pago que no se hizo efectivo, así que vuelve el mismo día que el pago. Ajuste: la baja nunca sale antes de la fecha del propio ajuste. No cambian la factura, el IVA ni las retenciones. No conoce una norma que fije la fecha de este renglón. No pudo leer el art. 1394 del Código Civil en el texto oficial: no se cita en pantallas ni en la ayuda sin cotejarlo.
- **`arquitecto-de-datos`:** el hallazgo procede y la regla ya estaba decidida. Son dos las consultas por corregir, sin migración, índices ni datos por cambiar. Pide una sola expresión compartida y comparar por clase, no solo «Todas».
- **Diferencia entre ambos:** ninguna de fondo. Se suma el ajuste del contador (punto 2).

Con estos dictámenes queda cumplida la confirmación de los especialistas sobre este hallazgo.

**1. Desde cuándo deja de contar**

| Ajuste | Deja de contar desde |
|---|---|
| Nació de un cobro | La menor entre `cobros.fecha_de_rechazo`, `cobros.fecha_de_anulacion` y el día de Guatemala de `anulado_en` |
| Sin cobro | El día de Guatemala de `anulado_en` |
| Trasladado a una factura | La misma regla, con el `cobro_id` que conserva el ajuste nuevo. En el par entre clases manda también la baja del cargo, si es anterior |

- La baja sigue condicionada a `estado = 'anulado'`, y `anulado_en` no se retrocede: dice cuándo se registró la anulación.
- **Por qué:** el estado de cuenta ya da de baja el cobro en la fecha del banco. Con la diferencia esperando al registro, un mismo rechazo queda partido en dos fechas y el reporte no cuadra con la antigüedad ni con los saldos.

**2. Nunca antes de su propia fecha**
- En el estado de cuenta la baja es un renglón aparte. Lleva la mayor entre la fecha del ajuste y la del punto 1; si no, la deuda saldría inflada entre las dos fechas. Es la regla que ya siguen `paresEntreClases` y el evento `ajuste_anulado`.

**3. Dónde se corrige**
- Función `ajustes` de `hechos-del-cliente.sql.ts` y función `ajustesTrasladados` de `pares-entre-clases.sql.ts`. En las dos, unión externa con `cobros` por el `cobro_id` del propio ajuste, para no perder los que no tienen cobro.
- La fecha de baja se escribe una sola vez, se exporta desde `saldos.sql.ts` y la usan la antigüedad, los saldos y el estado de cuenta.
- Primero se une `integracion-b` en la rama de CXC-5. En `saldos.sql.ts` deben quedar `diaDeGuatemala` exportada y `documentoCuentaAlCorte` aceptando también una expresión SQL, que vienen de CXC-7.
- **No cambian:** `saldos-de-la-cartera.consulta.ts`, que solo cuenta lo vigente hoy, ni las retenciones, que siguen aplicadas aunque el cheque se rechace (V-7).

**Predeterminados y configuración**

| Qué | Predeterminado | Configurable |
|---|---|---|
| Fecha de baja de la diferencia menor | La de los puntos 1 y 2 | No: es la exactitud de un saldo, igual en todo rubro y régimen. Si se pudiera cambiar, dos reportes de la misma empresa no cuadrarían |
| Tope de la diferencia menor | Q1.00 | Sí, como hoy: `cuentas-por-cobrar.ajustes.tope_diferencia_menor` |

**4. Pruebas para cerrar (PostgreSQL real)**

Deuda de Q101.00 del 1-dic; cheque de Q100.00 y Q1.00 perdonado el 2-dic; el banco rechaza el 10-dic y se registra el 15-dic. En cada corte, el saldo final del estado de cuenta debe ser igual al de «Saldos por cliente» con «Todas», «Solo formales» y «Solo de control».

| Caso | Corte | Formal | Control | Todas |
|---|---|---|---|---|
| A. Factura, sin traslado | 9-dic | 0.00 | 0.00 | 0.00 |
| | 10, 12, 14 y 15-dic | 101.00 | 0.00 | 101.00 |
| B. Comprobante de control, facturado con fecha 5-dic | 4 y 9-dic | 0.00 | 0.00 | 0.00 |
| | 10, 12 y 15-dic | 101.00 | 0.00 | 101.00 |
| C. Comprobante de control, facturado el 12-dic, antes de registrar el rechazo | 9-dic | 0.00 | 0.00 | 0.00 |
| | 10 y 11-dic | 0.00 | 101.00 | 101.00 |
| | 12 y 15-dic | 101.00 | 0.00 | 101.00 |

1. Los casos A, B y C, comparados por clase. Si se olvida `ajustesTrasladados`, «Todas» sale bien, pero al 12-dic el caso C daría formal Q100.00 y control Q1.00. Si el sistema no permite el traslado del caso C, se deja una prueba de que lo impide.
2. Cambio de mes: rechazo del 30-nov registrado el 5-dic. El saldo final de noviembre es igual al saldo anterior de diciembre.
3. Un ajuste sin cobro, anulado después, cuenta hasta el día anterior a su anulación.
4. Un ajuste con fecha posterior al rechazo no altera el saldo de ningún corte.
5. Un cheque rechazado con una retención aplicada: la retención sigue restando en los dos reportes.

**5. Queda anotado para VCJ-11 (no frena CXC-5)**
- Un estado de cuenta con corte al 12-dic impreso antes de registrar el rechazo mostraba Q0.00; impreso después muestra Q101.00. Es lo correcto y ya ocurre con el cobro: el cheque rebotó el 10 y registrarlo el 15 corrige una omisión.
- El aviso pendiente de lo registrado después del corte incluye también los **rechazos y anulaciones**, no solo documentos y cobros. Ejemplo: «El cheque del recibo 12 fue rechazado el 10 y se registró el 15». Solo avisa, no bloquea.
- El asiento de un rechazo que cae en un mes contable ya cerrado sigue en VCJ-12.

**Textos por corregir**

| Dónde | Cambio |
|---|---|
| Punto 1 de la respuesta «CXC-5: saldo a una fecha y eventos del rechazo» | A las consultas por corregir se suman `ajustes` (`hechos-del-cliente.sql.ts`) y `ajustesTrasladados` (`pares-entre-clases.sql.ts`) |
| §24.5, CXC-5 | Suma esta respuesta |
| §24.5, VCJ-11, y el pendiente de VCJ-11 en CXC-7 | «documentos y cobros» pasa a «documentos, cobros, rechazos y anulaciones» |
| `docs/DONDE-QUEDAMOS.md`, «Al unir CXC-5» | «Unir antes `integracion-b` en la rama y corregir la baja de la diferencia menor en el estado de cuenta de CXC-7; git no avisa de este choque» |


#### VCJ-6: decisiones y pendientes (2026-12-22, servidor)

**Menú del día** (`/cuentas-por-cobrar/menus`, permisos `menus.ver|crear|editar|eliminar`; `GET ?fecha=`).

1. La línea de venta lleva `menuId`: el servidor exige que el menú esté activo, sea de la fecha de la venta y ofrezca el producto
   (`producto_fuera_del_menu`), y cobra el precio del día. Sin `menuId` se cobra el precio del producto.
2. La línea guarda `menu_id`. El cupo cuenta lo vendido en todas las cajas y **avisa, no bloquea** (queda en negativo). Un menú con ventas no se
   elimina ni cambia de fecha (`menu_con_ventas`).
3. «Copiar el de ayer» lo hace la pantalla: `GET ?fecha=` y `POST` con la fecha de hoy. No tiene ruta propia.

**Por descargar** (`GET /cuentas-por-cobrar/por-descargar?estado=pendiente|sin_descargar` con `ventas.ver`; `POST` en la misma ruta con
`ventas.descargar-pendientes`, hasta 200 líneas `{lineaId, lotes: [{loteId, cantidad}], autorizacionDeLoteVencidoId?, motivoDeLoteVencido?,
motivoDeLoteVencidoTexto?}`).

4. Cada línea sale sola (un punto de guardado) y la respuesta dice por línea si se descargó y por qué no. El origen en el kardex es **la línea**, que
   guarda `documento_de_inventario_id`. Anular la venta devuelve también esas salidas.
5. Fecha de la salida: `ventas.fecha_de_entrega` (la de la venta o la de entrega, la posterior). `sin_descargar` muestra lo que estaba pendiente en
   ventas anuladas que sí se habían entregado.
6. De las tres salidas de §7.4, la compra real y el ajuste se registran en Inventarios y luego se descarga desde la bandeja; anular es la anulación
   de la venta. La pantalla pone los enlaces y el aviso de no cambiar la fecha de una compra.
7. El cierre del mes pregunta por las líneas pendientes con fecha hasta fin de ese mes, de todas las cajas, y **bloquea** (`descargas_pendientes`).

**Lote vencido.** `inventario.lote_vencido` = `bloquear` (por omisión) | `autorizar`, nivel empresa. Con `autorizar`: otra persona (nunca
autoaprobada) con `ventas.autorizar-vencido`, motivo y auditoría (`ajustar` en `ventas`), tanto al vender (`autorizacionDeLoteVencidoId`,
`motivoDeLoteVencido`) como al descargar. La autorización se pide con la acción `vender_lote_vencido` mandando lo que sale (`vencidos`): el servidor
calcula la huella (lotes y cantidades, cliente, motivo y la clave de la venta, el pedido o la línea) y el monto. Antes se consulta con
`POST /cuentas-por-cobrar/lotes-vencidos/{venta,entrega,descarga}`. `PUT` de controles y el mostrador de existencias ahora llevan `loteVencido`.

**Lo menor de VCJ-4i, recogido:** un `loteId` en algo que no sale por existencia se rechaza; los lotes del mostrador se agrupan en una pasada;
`GET /cuentas-por-cobrar/mostrador` y `GET …/mostrador/menu` sirven con solo `ventas.crear`; `GET …/cajas/accesos/:usuarioId/avisos` da
`usuario_sin_bodega_de_la_caja`.

Migraciones de Ventas y cobros (renumeradas al unir; eran `0020` a `0022`): `0025` (menú, documento de salida por línea y lotes de la línea),
`0026` (llena el documento de las líneas anteriores y crea las funciones `security definer` de pendientes, ventas de un menú y lo que impide
desactivar los módulos) y `0027` (el check del documento en las líneas que salieron).

**Pruebas del punto 12.** Las pide la respuesta del representante. Un combo no puede llevar artículos con lotes (hasta VCJ-6b), así que lo
cosechado solo se prueba suelto en los reportes de Cultivos.

**VCJ-4j ya está unido** (2026-12-23): con merma o salida especial se reclasifica la salida de la venta y la de cada línea
descargada después, cada una por su origen. No queda pendiente; lo demás de la revisión quedó resuelto (ver «VCJ-6: Respuesta del representante del usuario»).

#### VCJ-6: pantallas (2026-12-22, cliente)

- **Menú del día** (Operación): por fecha, con «Copiar el de ayer» (crea los menús del día anterior que falten por nombre).
- **Por descargar** (Operación, solo con control de existencias): pestañas «Pendientes» y «Anuladas sin descargar»; se marca en lote, cada
  línea se reparte entre varios lotes (primero el vendido y luego los que vencen antes, nunca vencidos), cada lote vencido pide su autorización y lo que falla dice por qué en su línea. Las tres salidas enlazan a la entrada, al
  ajuste y a la venta.
- **Mostrador:** un producto que está en un menú de hoy se muestra y se vende con el precio del día; si está en varios, manda el menú
  elegido arriba (o el primero por nombre). Elegir un menú muestra solo sus productos. El cupo se avisa y no bloquea. Lee el catálogo por
  `GET /mostrador`, así basta `ventas.crear`.
- **Lotes vencidos:** con `autorizar` se pueden elegir (nunca se proponen), con el aviso de que no son para venta al público, y piden el
  motivo y la autorización de otra persona.
- Vender o entregar dos lotes del mismo artículo en una línea pasa a **VCJ-6b**.

#### VCJ-6: Respuesta del representante del usuario (2026-12-22)

_Responde los once hallazgos de la revisión de VCJ-6 y las siete preguntas de los especialistas. Nada espera al dueño, que puede revisar y cambiar cualquier punto. **VCJ-6 no se une hasta cumplir los puntos 1 a 10 y las pruebas del 12.**_

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes; no conviene unir VCJ-6 sin ellos. Un mes no se cierra con ventas sin costo, esté el módulo encendido o apagado. El ingreso y el costo de lo vendido entran juntos, con la fecha de la salida. Si el lote vencido no alcanza, se rechaza la venta. Botar un lote o usarlo en la empresa no es venderlo, y la autorización no hace legal venderlo al público. No hace falta configuración nueva. Leyó las leyes en copias: no se citan en pantalla hasta cotejarlas con el Diario de Centro América |
| `arquitecto-de-datos` | Se corrige dentro de VCJ-6, antes de unirlo. Cada línea guarda con qué documento salió y de qué lotes. Una sola fecha para todo, la de entrega que trae VCJ-8. Los módulos no se desactivan con ventas por descargar. Una orden nueva de Inventarios cierra la carrera con el cierre del mes. Vender de varios lotes en el mostrador va aparte, en VCJ-6b. En desarrollo no hay ventas, así que rehacer las migraciones no toca datos |
| `representante-del-usuario` (borrador) | Coincidía en casi todo. Dejaba para VCJ-6b el módulo desactivado y la carrera con el cierre; los dos pasan a VCJ-6, como piden los especialistas, porque sin ellos un mes se puede cerrar con ventas sin costo |

Con estos dictámenes quedan cumplidas las confirmaciones del contador y del arquitecto. La huella de la autorización (punto 4) sigue la regla que `seguridad` ya aprobó para las devoluciones (punto 15 de esa respuesta) y se comprueba al revisar el código.

**Qué se respondió a cada hallazgo**

| Hallazgo | Respuesta | Punto |
|---|---|---|
| 1. «Por descargar» a la vista sin control de existencias | Se oculta | 1 |
| 2 y 10. Cultivos no ve lo que se descargó después | Se corrige en VCJ-6, con aviso de lo que falta | 2 |
| 3. Lote vencido autorizado que no alcanza | Se rechaza la operación completa | 3 |
| 4. Se autoriza a ciegas | Quien autoriza ve todo, y la autorización vale solo para eso | 4 y 5 |
| 5. Una línea no puede salir de varios lotes | En la bandeja, ahora; al vender y al entregar, en VCJ-6b | 6 |
| 6 y 11. Pedidos entregados después | Una sola fecha: la de la venta o la de la entrega, la que sea posterior | 7 |
| 7. El menú del día pide permiso de vender | Lee su propia lista de productos | 10 |
| 8. Pruebas que faltan | Son condición para unir | 12 |
| 9. Módulo desactivado y carrera con el cierre | No se desactiva con ventas por descargar, y ninguna venta entra en un mes ya cerrado | 8 y 9 |

En las siete preguntas de los especialistas se tomó la opción (a), la que recomendaban. Contador: 1 (punto 4), 2 (punto 6), 3 (punto 5) y 4 (punto 2). Arquitecto: 1 (punto 8), 2 (punto 6, con un agregado) y 3 (punto 6).

**1. «Por descargar» solo con control de existencias.** La entrada del menú y la pantalla exigen Inventarios activo y la función `control_de_existencias` de la empresa (`requiereModulo` y `requiereFuncion`). Ya estaba decidido en §15.4 y §24.2. Ocultarla no esconde nada pendiente, porque ni la función ni el módulo se apagan con ventas por descargar (punto 8). «Menú del día» no depende de Inventarios.

**2. Los reportes de Cultivos cuentan también lo que se descargó después.** Son la rentabilidad, el ajuste del cierre y las ventas de control sin regularizar.

- Toda línea que salió guarda su `documento_de_inventario_id`, también la que salió al vender o al entregar. La base lo exige en las líneas `hecha` y `revertida`, y la migración llena las anteriores. Los tres reportes se unen por ese documento, nunca por el de la venta, y calculan el neto por documento y artículo.
- El ingreso y el costo entran juntos, con la fecha de la salida. Cada línea cuenta una sola vez, en un combo cuentan los componentes y una venta de control sale una sola vez en su reporte.
- Lo pendiente no se estima. Siempre que lo haya, el reporte avisa: «Faltan 2 ventas por Q850.00 que están por descargar. Entrarán aquí cuando se registre su mercadería». Las reconoce por el lote guardado en la línea o, si no tiene, por el artículo. Cuenta solo las cajas que el usuario ve (CU-P26 a).
- **Por qué:** en una finca se vende el maíz el mismo día y la cosecha se registra después. Hoy esa venta no aparecería nunca en la rentabilidad de la siembra.

**3. Un lote vencido sale completo o no sale.** Nunca queda por descargar (ya decidido en VCJ-4i).

- Si no alcanza, al vender o entregar se rechaza la operación completa. En la bandeja, la línea queda como estaba.
- La autorización no se gasta, y la auditoría anota solo lo que salió, con lote y cantidad.
- Las demás líneas siguen su regla: si les falta existencia, sí pueden quedar por descargar.
- Mensaje: «Del lote L-12, vencido el 10/12/2026, solo hay 3 lb. Baje la cantidad o quite el producto». La pantalla lo revisa antes de pedir la contraseña.

**4. Quien autoriza ve todo, y autoriza solo eso.** Lo que sale tiene que ser lo que se autorizó (Q-A8 a).

- Antes de escribir su contraseña ve lo que calcula el servidor: producto, lote, vencimiento, cantidad con su unidad, monto, cliente, quién lo pide y el motivo.
- Basta una autorización por venta o por entrega, con la lista de todos los lotes vencidos. En la bandeja es una por línea, porque cada línea se descarga sola.
- Sirve una vez y durante dos minutos. Si cambia un lote, una cantidad, el monto, el cliente o el motivo, se pide otra.
- El navegador manda las líneas; el servidor calcula la huella y el monto, y los compara al usarla. La huella lleva la lista ordenada de lotes con su cantidad, en un objeto con versión y nombres fijos. El monto es el total de esas líneas y nunca va vacío.
- La auditoría guarda además quién vendió y quién autorizó. VCJ-7 lo lista en «Descuentos y anulaciones».
- La ventana no ofrece «escriba los suyos» en ninguna acción que exija otra persona. Si nadie más tiene el permiso, dice: «Nadie más puede autorizarlo. Dé ese permiso a alguien de confianza o dé de baja el lote en Inventarios».

**5. Para qué sirve `autorizar`.** Corrige la respuesta de VCJ-4i, que hablaba de «desecho, reproceso o uso interno»: botar un lote o usarlo en la empresa no es una venta.

| Qué se hace con el lote vencido | Dónde se registra |
|---|---|
| Venderlo como alimento para animales, para reproceso o para reciclaje | Venta con autorización, si la empresa eligió `autorizar` |
| Botarlo o destruirlo | Inventarios, ajuste «Perecedero o vencido», con su acta |
| Usarlo en la empresa | Inventarios, salida |
| Venderlo al público | No se puede: la autorización no lo permite |

- El motivo se elige de una lista, sin nada marcado: alimento para animales, reproceso, reciclaje u otro. La lista es fija porque «otro» cubre lo demás y pide explicarlo.
- Texto de la ventana: «Un lote vencido no se vende al público, ni con autorización. Solo puede venderse como alimento para animales, para reproceso o para reciclaje. Si se va a botar o lo usará la empresa, regístrelo en Inventarios».
- El mismo cambio va en la descripción de la variable (servidor y cliente), el permiso `ventas.autorizar-vencido`, los dos mensajes de `errores-de-descarga.ts` y «Controles de ventas y caja».

**6. Una línea puede salir de varios lotes.**

*En VCJ-6, al descargar desde la bandeja:*

- Cada línea acepta varios lotes con su cantidad (`lotes: [{ loteId, cantidad }]`, en la unidad del inventario). La suma debe dar exactamente lo vendido; no hay descargas parciales. Sale un solo documento, con un renglón por lote.
- La pantalla propone primero el lote que se vendió y luego los que vencen antes; los que no tienen vencimiento, al final. Los vencidos nunca se proponen. Ejemplo: 8 lb vendidas, con dos lotes de 5 lb: propone 5 y 3.
- La venta guarda el lote que eligió el vendedor, aunque quede por descargar (tabla nueva `lotes_de_linea_de_venta`, con la RLS de la línea). Quien descarga puede cambiarlo sin dar motivo; la auditoría guarda el vendido y el que salió.

*En VCJ-6b, al vender y al entregar:*

- Una sola línea con el reparto ya propuesto, que el vendedor puede cambiar antes de cobrar. El comprobante muestra un solo renglón, con el mismo precio. El servidor no reparte por su cuenta.
- También en combos con artículos que llevan lote, que hoy no se pueden vender.
- Opción «El lote no está en la lista», solo con `descarga_pendiente`: la venta queda por descargar y el lote se elige después en la bandeja.
  - El arquitecto la recomendó para cuando ningún lote tiene existencia.
  - Se ofrece también si hay otros lotes vigentes, para la cosecha de hoy que aún no se registró. Si no, el vendedor elegiría el lote de ayer y el ingreso iría a otra siembra.
  - No se ofrece si solo quedan lotes vencidos, porque serviría para vender uno sin autorización. El mensaje pide registrar la entrada del lote nuevo o dar de baja el vencido.

*Mientras tanto:* con `descarga_pendiente`, lo que no alcanza en un lote queda por descargar y se reparte en la bandeja; con `bloquear`, hay que hacer dos ventas. Un artículo con lotes y ninguno con existencia no se puede vender. Por eso VCJ-6b es obligatorio antes del primer cliente que venda artículos con lotes.

**7. Una sola fecha: la de la venta o la de la entrega, la que sea posterior.** Es `ventas.fecha_de_entrega`, que trae VCJ-8.

- Con ella se decide la fecha de la salida, si el lote estaba vencido, la antigüedad en la bandeja, el mes que no se puede cerrar y el período en Cultivos. Se quita la zona horaria fija de `pendientes-de-descarga.drizzle.ts`.
- Un pedido sin entregar no aparece en la bandeja ni detiene el cierre. Uno pedido en noviembre y entregado en diciembre sin existencia detiene el cierre de diciembre.
- «Anuladas sin descargar» muestra solo ventas anuladas que sí se habían entregado.
- Toda venta entregada lleva esa fecha y ninguna otra la lleva; la base lo exige.
- **VCJ-6 se une después de VCJ-8.** Antes de corregirlo se trae VCJ-8 a su rama, y sus migraciones se generan de nuevo con los números que sigan. Como `EntregarVenta` llega con VCJ-8, VCJ-6 le agrega el documento por línea, la revisión de lotes vencidos y el mes abierto (punto 9). Si VCJ-6 tuviera que unirse antes, usa `ventas.fecha` en esos lugares y VCJ-8 la cambia.

**8. No se desactiva un módulo con ventas por descargar.**

| Soporte quiere desactivar | Se impide si alguna empresa de la cuenta tiene |
|---|---|
| Ventas y cobros | Ventas por descargar |
| Inventarios | Ventas por descargar o pedidos con mercadería sin entregar |

- Es lo que el dueño decidió para Bancos con la caja (§24.10-Z.5) y usa lo mismo: `impedimentosAlDesactivar`, con una función que solo devuelve un número. El contador prefería avisar a soporte sin impedirlo. Se sigue el precedente del dueño, que además cumple lo que el contador sí exige: que nunca se cierre un mes con ventas sin costo.
- Cuenta también las empresas inactivas, como en Bancos, porque la cuenta puede reactivarlas cuando quiera. El arquitecto proponía contar solo las activas.
- Tampoco entra una venta con mercadería mientras soporte desactiva: toma antes el candado compartido de los módulos de la cuenta, como al encender la caja, y vuelve a leer que los dos sigan activos. El arquitecto confirma su lugar en el orden de §25.4.
- Mensajes: «No se puede desactivar Ventas y cobros: hay ventas por descargar en 2 empresas de la cuenta. Hay que descargarlas o anularlas antes». «No se puede desactivar Inventarios: hay ventas por descargar o pedidos con mercadería sin entregar en 2 empresas de la cuenta».
- Al cliente que deja de pagar se le suspende la cuenta; no hace falta desactivarle el módulo.

**9. Ninguna venta entra en un mes ya cerrado.** Si el cierre termina primero, la venta con mercadería se rechaza, como cualquier otra en un mes cerrado. Si la venta termina primero, el cierre la ve y se detiene. Vale igual al entregar.

- Se hace con la orden `inventarios.exigir_mes_abierto { fecha }`, que mantiene hasta el final de la venta el candado que hoy se suelta cuando algo queda por descargar. No lleva migración.
- Nunca se cambia la fecha de una venta o de una compra para salir del paso (§7.4): se reabre el mes con su motivo o se anula la venta.

**10. El menú del día tiene su propia lista de productos:** nombre, precio normal y si está activo, sin costos, existencias ni cajas. Se lee con `menus.ver`, que la pantalla ya exige; crear y editar siguen con su permiso. No se resuelve dando `ventas.crear`, porque quien arma el menú no tiene por qué poder vender.

**11. Qué elige cada empresa y qué queda fijo.** No hay variables nuevas.

| Regla | Cómo queda | Por omisión |
|---|---|---|
| Vender sin existencia registrada | `cuentas-por-cobrar.inventario.sin_existencia`: dejar por descargar o bloquear | Dejar por descargar (VJ-P4 a) |
| Lote vencido | `cuentas-por-cobrar.inventario.lote_vencido`: bloquear o autorizar. Con CXC-3b-R, cambiarla pide motivo | Bloquear |
| Llevar control de existencias | Función de cada empresa | Encendida |
| Quién descarga, autoriza un vencido o arma el menú | Permisos `ventas.descargar-pendientes`, `ventas.autorizar-vencido` y `menus.*` | Según cada rol |
| No cerrar el mes ni desactivar los módulos con ventas por descargar | Fijo: lo primero lo decidió el dueño (VJ-P4), lo segundo sigue su decisión sobre Bancos, y el costo va en el mismo período que la venta | — |
| Que otra persona autorice, y exactamente lo que sale | Fijo: si no, no hay control, y el producto vencido no puede venderse al público | — |
| El aviso de ventas por descargar en Cultivos | Fijo: sin él, el reporte parece completo | — |

**12. Pruebas que deben pasar antes de unir VCJ-6.** Las seis que pidió la revisión dicen «(revisión)».

1. Vender con `autorizar`: se rechaza sin autorización, sin motivo y con la de otra venta; pasa con la correcta y deja su rastro (revisión). También se rechaza si cambia el lote, la cantidad, el monto, el cliente o el motivo, y si se usa dos veces.
2. Lote vencido por más de lo que hay, al vender, al entregar y en la bandeja: no se gasta la autorización y la auditoría no dice que salió. Otra línea de la misma venta sin existencia sí queda por descargar.
3. Bandeja: 8 lb con dos lotes de 5; una suma distinta se rechaza; se propone primero el lote vendido y cambiarlo deja rastro.
4. Dos descargas a la vez de la misma línea, y descargar mientras se anula la venta (revisión).
5. Anular con el mes cerrado lo que se descargó después (revisión), y una venta con una salida en un mes cerrado y otra en uno abierto.
6. Cierre del mes y cupo del menú con un usuario que no ve todas las cajas (revisión).
7. Pedido de noviembre entregado en diciembre sin existencia: detiene diciembre y no noviembre. Un pedido sin entregar, vigente o anulado, no sale en ninguna de las dos pestañas.
8. Venta sin existencia y cierre del mes a la vez, con dos conexiones y en los dos órdenes; igual al entregar.
9. Desactivar cada módulo con ventas por descargar, también en una empresa inactiva y con una venta en curso; Inventarios con un pedido sin entregar; y sin nada pendiente, que sí se puede.
10. Maíz vendido antes de registrar la cosecha y descargado después, suelto y en combo: los tres reportes cuadran con Inventarios. Una venta con una línea descargada al vender y otra después cuenta una sola vez. El aviso aparece y desaparece.
11. El menú del día se crea y se edita sin `ventas.crear`, y su lista no trae costos ni existencias.
12. Aviso `usuario_sin_bodega_de_la_caja` cuando de verdad falta la bodega (revisión).
13. Pantallas: `CobroEnCurso` con un lote vencido, con lo que se autoriza, el motivo y la referencia (revisión); «Por descargar» oculta sin control de existencias, también al abrir su dirección; y las dos que dejó VCJ-4i, la respuesta de otra caja y el producto bloqueado.

En VCJ-6b: el reparto al vender y al entregar, los combos con lotes, y «El lote no está en la lista» con otros lotes, sin ninguno, con solo vencidos y con `bloquear`.

**13. Pasos**

| Paso | Qué cambia |
|---|---|
| VCJ-6 | Puntos 1 a 5, 7 a 10 y la bandeja del 6. Orden sugerido: traer VCJ-8, documento por línea, Cultivos, fecha de entrega, lotes y bandeja, mes abierto, desactivación y textos |
| VCJ-7 | Vencidos autorizados en «Descuentos y anulaciones». «Ventas de bienes sin descarga» incluye lo anulado que nunca salió, para que se vea aunque se apague el control de existencias |
| VCJ-4j | Reclasificar una venta que tiene varias salidas, con la prueba 5 (**hecho** al unirlos, 2026-12-23) |
| CXC-3b-R | `inventario.lote_vencido` pasa a `auditada`, con motivo. La regla de la contraseña puesta por otra persona vale también al autorizar un vencido |
| VCJ-12 | La descarga posterior llega con la **línea** como origen, no con la venta. El cierre de Contabilidad también muestra las ventas sin costo |
| VCJ-14 | Depende además de VCJ-6b |

Fila nueva para la tabla de §24.5:

| Paso | Qué | Quién | Depende de | Va en paralelo con | Espera del usuario |
|---|---|---|---|---|---|
| **VCJ-6b** (nuevo) | Vender y entregar de varios lotes en una línea, con el reparto propuesto; combos con artículos que llevan lote; «El lote no está en la lista»; `inventarios.movimientos.linea_de_origen_id` (punto 6 de la respuesta de VCJ-6). **Obligatorio antes del primer cliente que venda artículos con lotes** | backend + frontend | VCJ-6, VCJ-8 | VCJ-7 | — |

**14. Textos que se corrigen**

| Dónde | Cambio |
|---|---|
| §7.4 | «de ese mes» pasa a «de ese mes o de meses anteriores, según la fecha de la venta o de la entrega, la que sea posterior». La primera salida vale también para una cosecha o una producción que faltaba registrar, con su fecha real |
| §9.9 | Sumar `menu_id`, `documento_de_inventario_id` con su check, y la tabla `lotes_de_linea_de_venta` |
| §24.2, fila «Soporte desactiva el módulo Inventarios» | «Se impide (`ModuloEnUso`) mientras alguna empresa de la cuenta tenga ventas por descargar o pedidos con mercadería sin entregar. Nunca se marca entregado sin descargar» |
| R-12, en §19 y en §24.3 | «Soporte no puede desactivar el módulo completo con ventas por descargar; sin ellas, los saldos se conservan y vuelven al reactivarlo» |
| §24.5 | La fila de VCJ-6b y la dependencia nueva de VCJ-14 |
| «VCJ-4i: decisiones», punto 4 | «No se guarda en la venta» deja de valer: desde VCJ-6 la venta guarda el lote elegido |
| «VCJ-4i: Respuesta del representante», lote vencido | Remitir al punto 5 de esta respuesta |
| «VCJ-6: decisiones y pendientes» | Quitar los dos «Pendiente» que resuelven los puntos 8 y 9; cambiar «monto nulo» y `loteId?` por lo que dicen los puntos 4 y 6 |
| «VCJ-6: pantallas» | Vender dos lotes del mismo artículo en una venta pasa a VCJ-6b |
| «Variables de control que hoy se cambian sin motivo» | Sumar `inventario.lote_vencido` a la primera fila |
| `DONDE-QUEDAMOS.md`, «Obligatorio antes del primer cliente» | Sumar VCJ-6b, antes del primero que venda artículos con lotes |
| Comentario de `impedimentosAlDesactivar` en `definicion-modulo.ts` | Dice que solo se consulta con el módulo activo; se consulta a todos los instalados |

#### VCJ-6: Respuesta del representante del usuario (2026-12-23)

_Responde los tres hallazgos de la segunda revisión de VCJ-6. Precisa los puntos 4 y 5 de la respuesta del 2026-12-22, sin cambiarlos. Nada espera al dueño, que puede revisar y cambiar cualquier punto. **VCJ-6 no se une hasta cumplir los puntos 1 y 2 y las pruebas del 4.**_

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. El texto de `autorizar` presenta como venta dos cosas que no lo son: botar un lote y usarlo en la empresa. «Quién lo pide» es control interno, no lo exige una ley, y debe salir de la sesión. No hace falta configuración nueva, y el texto no debe mencionar el IVA ni citar artículos. Que vender para animales, reproceso o reciclaje quede fuera de «venta al público» es su interpretación, no una excepción escrita en la ley. No revisó las normas sanitarias propias de alimentos, medicinas o agroquímicos |
| `arquitecto-de-datos` | Sin tablas, columnas, migraciones ni variables nuevas. Los valores guardados (`bloquear` y `autorizar`) no cambian. La autorización ya guarda `solicitada_por` y solo la puede usar esa persona: falta mostrarlo. La huella no cambia. Aparte, propone un índice para esa columna |
| `representante-del-usuario` (borrador) | Los tres hallazgos incumplen puntos ya decididos y se corrigen antes de unir |

Con estos dictámenes quedan cumplidas las confirmaciones del contador y del arquitecto.

| Hallazgo | Respuesta | Punto |
|---|---|---|
| 1 y 3 (son el mismo). La opción `autorizar` habla de «desecho, reproceso o uso interno» | Se corrige el texto | 1 |
| 2. Quien autoriza no ve quién lo pide | Se agrega | 2 |

**1. Textos de «Lotes vencidos» (precisa el punto 5 del 2026-12-22).** Este control solo rige las ventas. Con cualquiera de las dos opciones, el lote se da de baja o se usa desde Inventarios.

| Dónde | Texto |
|---|---|
| Opción `bloquear` (`edicion-de-controles.ts`) | «No dejar vender lotes vencidos» |
| Opción `autorizar` (`edicion-de-controles.ts`) | «Dejar venderlos con la autorización de otra persona (alimento para animales, reproceso o reciclaje; nunca al público)» |
| Ayuda del campo (`CamposDeControles.vue`) | Se conserva y agrega al final: «Si se va a botar o lo usará la empresa, regístrelo en Inventarios.» |
| Descripción de la variable (`configuracion.ts`) | «bloquearlo, o dejarlo salir con la autorización…» pasa a «no dejar venderlo, o dejar venderlo con la autorización de otra persona». Lo demás queda igual |
| Comentario de `loteVencido` (`dominio/controles-de-ventas.ts`) | «Vender producto vencido al público está prohibido: `autorizar` es solo para venderlo como alimento para animales, para reproceso o para reciclaje. Botarlo o usarlo en la empresa va en Inventarios.» |

- El permiso `ventas.autorizar-vencido`, los mensajes de `errores-de-descarga.ts` y la ventana de autorización ya están bien.
- **Por qué:** con el texto anterior, el administrador creería que botar un lote se registra como venta autorizada. Quedaría un ingreso que no existe, y la destrucción, sin su ajuste ni su acta.
- **Precisión del contador a «Usarlo en la empresa»:** el consumo en la operación (por ejemplo, dárselo a sus propios animales) y el retiro del dueño para uso personal o de su familia son distintos. Inventarios ya los separa, y aquí no cambia nada. La pantalla no dice que todo uso interno paga IVA.

**2. «Quién lo pide» (precisa el punto 4 del 2026-12-22).** Quien autoriza lo ve antes de escribir su contraseña, al vender, al entregar y al descargar.

- **Quién es:** la persona con la sesión abierta que pide la autorización en ese momento. No es quien vendió: en una entrega o una descarga puede ser otra persona y otro día. No se usa `ventas.vendida_por`.
- **Cómo se ve:** «Lo pide: Juan Pérez (jperez)», en `ResumenDeLoVencido.vue`, junto al monto y al cliente. Es el formato que ya usa «Accesos a cajas», y distingue a dos personas con el mismo nombre. Si no hay nombres ni apellidos, se muestra solo el nombre de usuario. Al usuario de soporte también se le muestra su nombre.
- **De dónde sale:** el servidor lo busca en `core.usuarios` con el usuario de la sesión, por un puerto y en la misma unidad de trabajo. Va como `solicitante` (texto obligatorio) en `VistaDeLotesVencidosDto` y en el tipo del cliente, sin el id interno. Si el navegador manda un solicitante, no se usa.
- **La huella no cambia:** la autorización ya guarda `solicitada_por` y solo le sirve a esa persona.
- **Por qué:** en una caja compartida, quien autoriza debe saber a nombre de quién queda. Si la sesión abierta es de otro cajero, lo nota ahí.
- **«Vendió: …» no entra en esta ventana.** El contador lo sugirió como opcional. La auditoría ya lo guarda y VCJ-7 lo lista en «Descuentos y anulaciones».

**3. Qué elige cada empresa y qué queda fijo.** No hay variables nuevas.

| Regla | Cómo queda | Por omisión |
|---|---|---|
| Lote vencido | `cuentas-por-cobrar.inventario.lote_vencido`, por empresa: bloquear o autorizar | Bloquear |
| Quién autoriza | Permiso `ventas.autorizar-vencido` | Según cada rol |
| No vender al público, ni con autorización | Fijo: lo prohíbe la ley, según el contador | — |
| Que autorice otra persona, y que vea quién lo pide | Fijo: si se pudiera ocultar, el control perdería valor | — |
| Lista de motivos | Fija: «otro» cubre lo demás y pide explicarlo (punto 5 del 2026-12-22) | — |

**4. Pruebas que deben pasar antes de unir** (se suman a las del punto 12 del 2026-12-22)

1. La vista trae a quien tiene la sesión en los tres casos: venta, entrega y descarga. En la entrega y la descarga, con un usuario distinto de quien vendió.
2. Un solicitante mandado en el cuerpo de la petición no cambia lo que se muestra.
3. `ResumenDeLoVencido` muestra «Lo pide: …».
4. Los textos de las dos opciones son los del punto 1.

**5. Queda anotado para después**

| Paso | Qué |
|---|---|
| VCJ-7 | Índice `(empresa_id, solicitada_por, creado_en)` en `cuentas_por_cobrar.autorizaciones_de_caja`, en la primera migración que toque esa tabla. No se rehacen las migraciones 0025 a 0027 |
| `contador-guatemala` | Las leyes siguen sin citarse en pantalla hasta cotejarlas con el Diario de Centro América. En ese cotejo se confirma también su interpretación sobre alimento para animales, reproceso y reciclaje, y si alimentos, medicinas o agroquímicos tienen normas propias. No detiene VCJ-6, porque todas las empresas empiezan con `bloquear` |
#### VCJ-8: servidor, decisiones y pendientes (2026-12-22)

Programado sin migraciones. Rutas nuevas (todas bajo `/api/cuentas-por-cobrar`):

| Ruta | Permiso | Qué hace |
|---|---|---|
| `POST /ventas` (cambia) | `ventas.crear` | Acepta `condicion` (contado, credito, mixto), `entrega` (entregada, pendiente), `anticipo` y `autorizacionDeLimiteId`; `pagos` puede ir vacío. Responde `recibos` si los hubo |
| `GET /ventas/:ventaId/recibos` | `ventas.ver` | Recibos del pago inicial o del anticipo |
| `POST /ventas/:ventaId/entregar` | `ventas.crear` | `pagos`, `motivoDeControl`, `lotes` (`lineaId`, `loteId`), `autorizacionDeLimiteId` |
| `POST /pagos/:cobroId/anular` | `pagos.anular` | `motivo`, `autorizacionId`, `turnoId` (solo si el turno del pago ya cerró); 204 |
| `GET /mostrador/clientes?buscar=` | `ventas.crear` | Búsqueda de clientes, con el mismo límite de consultas de los pagos en caja |
| `GET /mostrador/clientes/:clienteId/credito` | `ventas.credito` | `saldo`, `limite`, `disponible`, `diasDeCredito` |

**Decisiones tomadas al programar** (las de producto quedan para que las revise el representante del usuario):

- El crédito y el mixto piden las funciones crédito y cartera, el permiso `ventas.credito`, una forma que admita crédito y
  cliente. Un pedido con anticipo pide cartera. En una empresa inscrita un pedido pide además `ventas.crear-pedido`.
- El pago inicial y el anticipo dejan un recibo de pago por medio (cobro `caja` ligado a `pagos_de_venta`, unidos por
  `grupo_de_pago_id`). No crean movimiento de caja: el dinero cuenta en el turno como pago de la venta.
- El límite de crédito compara el saldo del cliente en la empresa más lo que se va a fiar. La autorización
  `exceder_limite` va ligada a la clave de idempotencia (al vender) o a la venta (al entregar), por el monto fiado.
- Un pedido no reserva ni descarga existencia; los precios son los del pedido y los lotes se escogen al entregar. Al
  entregar nace el cargo (con fecha de la entrega) si hubo anticipo o queda algo fiado. «Pedido sin entrega» exige un
  motivo nuevo en una empresa inscrita. La entrega no lleva clave de idempotencia: repetirla responde
  `pedido_no_entregable` y el cliente debe volver a leer la venta y sus recibos.
- Eventos nuevos: `venta_entregada` y `cobro_anulado`. Un pedido publica `venta_registrada` con `entrega: pendiente`;
  Contabilidad (VCJ-12) debe reconocer la venta con `venta_entregada`.
- Anular una venta anula sus recibos y su cargo. Con abonos, notas, castigos o ajustes posteriores responde
  `venta_con_abonos`; con la cartera apagada, `requiere_cuentas_por_cobrar`.
- Un recibo se anula con todo su grupo, exige cartera encendida y una autorización `anular_recibo` (segunda persona, o
  autoaprobación donde se permite). El de una venta no se anula solo (`recibo_de_una_venta`). Con el turno cerrado pide
  `pagos.anular-turno-cerrado` y `turnoId` de un turno abierto de la misma caja, donde queda la devolución. Anula también
  los ajustes por diferencia menor de ese cobro, incluidos los trasladados (pendiente de CXC-3b).
- `RegistrarMovimiento`: la clave guarda la huella del contenido; con otro contenido u otra persona se rechaza
  (pendiente de CXC-3b).

**Pendiente**

- Anular cobros de oficina (`recibo_sin_caja`): CXC-3 y CXC-4.
- Reporte de recibos anulados y de abonos fuera de antigüedad: VCJ-7 y CXC-7.
- Pedidos formales: VCJ-9.

#### VCJ-8: pantallas (2026-12-22)

- **Mostrador:** la ventana de cobro sigue siendo de un toque (contado, efectivo, «Cliente de mostrador»). Ahí mismo se
  elige cliente, «Contado / Crédito / Mixto», «Es un pedido» y el anticipo; el crédito muestra saldo, límite y
  disponible, y el botón dice lo que va a pasar.
- **Pedidos por entregar** (operación), entrega con lotes (preselecciona el que vence antes), cobro de lo que falta,
  cambio de motivo y autorización del límite.
- **Recibos** de la venta, y **anular el pago** desde la hoja de sus recibos (con su grupo).
- **Cobro en caja:** al escribir lo recibido se abona solo a lo más viejo; lo que el cajero cambia a mano se respeta.
- Lecturas nuevas: `GET /mostrador/pedidos` (`ventas.crear`) y `GET /pagos/:cobroId/anulacion` (`pagos.anular`). El
  error `limite_de_credito_excedido` lleva `detalles.autorizable` cuando una autorización lo resuelve.

#### VCJ-8: Respuesta del representante del usuario (2026-12-22)

_Respondida con los dictámenes de `contador-guatemala` y `arquitecto-de-datos` de la misma fecha. Nada se escala: ninguna respuesta cambia una decisión del dueño, gasta dinero ni toca datos reales. El dueño puede revisarlas y cambiarlas. Todo se hace en VCJ-8, salvo lo que el punto 14 asigna a otro paso._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. Un pedido no es venta, el cargo nace al entregar y cada pago deja su recibo. Anular es un hecho nuevo con fecha de hoy: el turno cerrado no cambia y cada pago se trata por separado. Ingreso, costo, régimen e inscripción van a la fecha de entrega. El recibo entregado no se reescribe. Eventos y auditoría se completan ahora, porque después no se pueden corregir. Hallazgos nuevos: el contado de la venta directa no sale en ningún control (A) y el aviso del anticipo de un bien cita mal la ley (B). Sin cotejar: leyó copias de las leyes, no el Diario de Centro América, y no pudo leer el reglamento del IVA |
| `arquitecto-de-datos` | Una sola migración aditiva (la siguiente libre al unir `integracion`, hoy `0017`) y un orden único de candados. El recibo original se reconoce sin columna nueva. Hallazgos nuevos: al unir con CXC-4, el anticipo de un pedido se podría gastar dos veces; y un pedido tomado antes de inscribirse se entrega sin pedir motivo |
| `representante-del-usuario` | Conforme con lo de fondo. Se aparta en parte de un especialista en los puntos 1, 4 y 8, y ahí dice por qué |

**1. Anular lo de un turno ya cerrado (hallazgo 2; tercera pregunta del 11).** Se permite desde este paso, como pide §11.2. El rechazo era provisional, hasta que existiera el movimiento `devolucion`.

| Qué se anula | Quién | ¿Turno abierto? |
|---|---|---|
| Pedido sin entregar y sin pagos | `ventas.anular`, con segunda persona | No |
| Venta al crédito sin pagos, de un turno cerrado (en la directa, de un día anterior) | `ventas.anular-turno-cerrado` en quien anula y en quien autoriza | No |
| Venta o pedido con dinero en un turno cerrado | Lo mismo | Sí, uno de la misma caja |

- **Cuándo pide el permiso especial:**
  - una venta entregada al vender, si su turno ya cerró;
  - un pedido, si alguno de sus pagos está en un turno cerrado o si se entregó un día anterior;
  - una venta directa, si la entrega o un pago es de un día anterior (§24.8-M).
- **Pedido sin pagos:** los dos especialistas pedían también el permiso especial. No se exige, porque todavía no es venta (§4.5) y no tocó el dinero de ningún turno. La segunda persona sí: entregarlo sin registrarlo y luego anularlo escondería una venta.
- **Va por pago, no por venta:** el anticipo y el resto pueden estar en turnos distintos. El pago de un turno abierto deja de contar en él. El de un turno cerrado sigue vigente, y el dinero sale como `devolucion` en el turno abierto de hoy, con el mismo medio y monto, ligada a su pago. Quitarlo del turno cerrado y además devolverlo lo restaría dos veces.
- **Efectivo suficiente:** se exige con el turno bloqueado, al anular una venta y al anular un recibo. Si no alcanza, primero se registra un ingreso. El mensaje no dice cuánto hay, por el arqueo ciego.
- **Cheque, tarjeta o transferencia:** se anota la referencia de la devolución (mismo criterio de CXC-4, punto 2). De un cheque se entrega el mismo que se recibió; si ya se depositó, hace falta otro medio (CXC-3b-R) y la pantalla lo dice.
- **Acepta el responsable (S-10, `aceptar_devolucion`):** el del turno abierto de hoy, porque el dinero sale de su arqueo. Basta su credencial: no lleva permiso propio ni autoaprobación, como `aceptar_turno`. La huella incluye turno, venta o recibo, medio y monto. No se pide si es quien anula o quien autoriza. Vale igual en `AnularRecibo`, y CXC-3b-R la reutiliza.
- **Venta directa:** no toca turnos. Se guardan el medio, la referencia (obligatoria si no es efectivo) y quién recibió el dinero (§24.8-M.2). Hoy no se guardan.
- **No se anula** si algo de sus recibos ya se devolvió, se aplicó a otra factura o se depositó: primero se deshace eso.
- **La ficha lo dice antes** de pedir el motivo y las credenciales: qué permiso falta, si hace falta un turno abierto (y encender la caja, si se apagó) y quién debe aceptar. Después muestra qué pasó con cada pago: anulado, o devuelto, cuándo y en qué turno.
- **Predeterminado:** nadie recibe permisos nuevos. **Configurable:** quién puede, con los permisos. **Fijo:** un turno cerrado no se toca y siempre hay segunda persona, salvo en un negocio de una sola (VJ-P12).

**2. Devolver el dinero o dejarlo a favor (primera pregunta del contador).** Al anular se pregunta, con «Devolver» por omisión.
- **En VCJ-8** solo se devuelve, y por el medio original. Mientras tanto, si el cliente quiere dejarlo a cuenta, se le devuelve y se recibe de nuevo como anticipo: la caja no descuadra.
- **En CXC-3b-R** se agregan «Dejar a favor del cliente» y devolver por otro medio (`devolver_otro_medio`, con segunda persona), porque ese paso ya arma la devolución desde un turno. Solo se deja a favor dinero que tenga recibo: el recibo sigue vigente, se quita su aplicación, termina la reserva del punto 9 y no sale dinero de ningún turno.
- No se ofrece que el negocio se quede el anticipo: según el contador, solo cabe con arras pactadas (Código Civil, art. 1442).
- **Configurable:** nada; lo elige quien anula en cada caso.

**3. Venta directa (hallazgo 3; primera pregunta del 11).** Vale §24.3 y se corrige el código. Se retira la regla «en la venta directa un pedido es solo al crédito».

| Función caja | Qué admite la venta directa |
|---|---|
| Apagada | Contado, crédito, mixto, pedido con o sin anticipo y cobro al entregar |
| Encendida | Solo crédito sin pago, también como pedido sin anticipo |

- **Por qué:** el dueño aceptó recibir efectivo sin caja (VU-P2 a) y la caja nace apagada (VU-P1 a). Con el código actual, una empresa nueva no puede recibir un pago inicial ni un anticipo al vender.
- **Condiciones de §24.8-E, al vender y al entregar:** con Bancos, solo efectivo; sin Bancos, referencia en lo que no es efectivo; auditoría; y segunda persona sobre `cobros.tope_directo`. El tope, la autorización y la auditoría usan **lo recibido**, no el total de la venta.
- **Cómo se guarda:** el recibo nace con `forma = 'directo'` y `cobros.venta_id`. Así sale en «Cobrado sin caja ni banco» y en «Efectivo sin depositar», y se puede depositar. No se anula por separado (`recibo_de_una_venta`).
- **Tarjeta o transferencia, con Bancos:** se vende o se toma el pedido al crédito, y el dinero se registra en Cobrar. La pantalla lo explica.
- **Quién lo ve:** un pago o una retención de la directa se ve si se ve su venta, aunque lo haya cobrado otra persona. `seguridad` revisa antes de unir esta política y la regla de `aceptar_devolucion`.
- **Predeterminado:** caja apagada y tope de Q0.00, es decir, siempre con segunda persona. **Configurable:** la función, el tope y los permisos, que ya existen. **Fijo:** con la caja encendida, el efectivo de una venta nueva pasa por el arqueo; si no, el arqueo no controlaría nada. Quien cobra al entregar necesita `ventas.vender-sin-turno` (punto 26).

**4. Encender o apagar la caja con pedidos pendientes.** Aquí los especialistas no coincidían.
- **Al encender** (opción del contador): los pedidos de contado o mixtos que ya estaban en la venta directa se terminan ahí, con las condiciones del punto 3. Es una excepción a §24.3 solo para ellos; con la caja encendida no se pueden tomar más.
- **Por qué:** encender una función cambia lo que viene, no lo ya tomado, igual que al apagar el crédito (§24.3). Bloquear el cambio dejaría sin caja a un negocio que siempre tiene pedidos. Convertir lo que falta en deuda, como proponía el arquitecto, exige cliente y cartera para alguien que paga en el momento.
- **El reparo del arquitecto** es que ese efectivo no pasa por el arqueo. Se cubre con la segunda persona sobre el tope y con el reporte que no se apaga. La pantalla avisa: «Guarde este efectivo aparte: no es del turno».
- **Al apagar:** se avisa cuántos pedidos por cobrar hay en cajas con turno. No se bloquea, pero para cobrarlos habrá que encender la caja y abrir un turno.
- **Configurable:** nada; es un caso de transición. Quien cobra al entregar necesita `ventas.vender-sin-turno` (punto 26).

**5. Pedido desde el inicio (hallazgo 5).**
- «Es un pedido» se marca sobre el carrito o en la ventana de cobro. Al tocar un producto sin existencia se ofrece «Tomarlo como pedido».
- Mientras sea pedido, la existencia y el lote solo informan. Al desmarcarlo se revisa todo de nuevo. La existencia, el lote y su vencimiento se exigen al entregar, según `inventario.sin_existencia`.
- Sigue bloqueado lo que tampoco se podría entregar: producto sin vincular a un artículo, receta y combo con artículos de lotes.
- La venta común no suma ningún toque (§4.1).
- **Configurable:** `cuentas-por-cobrar.pedidos.habilitados` (pública; empresa e instalación). **Predeterminado:** `true`. Con `false` no se ofrece y el servidor rechaza pedidos nuevos, pero los pendientes se entregan o se anulan. En una empresa inscrita sigue pidiendo `ventas.crear-pedido`.
- **Por qué:** un pedido es casi siempre de algo que todavía no hay, como el maíz antes de la cosecha.

**6. Fecha, régimen e inscripción de un pedido entregado (hallazgo 9).** Manda el día de la **entrega** (§4.5, CV-4 y CV-12). La confirmación que se pedía a `contador-guatemala` queda cumplida con su dictamen.
- **`ventas.fecha_de_entrega`:** igual a `fecha` si se entregó al vender; en un pedido, el día de Guatemala en que se entregó. No se usa `entregada_en`: en una venta con fecha anterior guarda la hora en que se digitó.
- **Quién la usa:** Cultivos (ingreso, costo y días de «sin regularizar») y VCJ-7. Los reportes de caja y de cobros usan la fecha del dinero.
- **Ganadería** sigue buscando la venta por `ventas.fecha`, que es la impresa. Un pedido no se liga a una venta de ganado hasta entregarlo; hoy se puede.
- **Al entregar** se toman de ese día el régimen de IVA e ISR, la inscripción, la foto fiscal y el motivo. Si la empresa se inscribió después del pedido, se exige el motivo. Lo anterior queda en la auditoría. El comprobante no imprime esos datos, así que no cambia por esto.
- **Venta anulada después (contador; CXC-4, punto 10):** no desaparece del mes en que se entregó. Sigue contando en él y resta en su fecha de anulación. Hoy desaparece de la rentabilidad de Cultivos. Se corrige en VCJ-7 (punto 14).
- Quien declara por lo percibido lo ajusta con su contador; el reporte de gestión no cambia.
- **Configurable:** nada. Según el contador, el ingreso se reconoce con la entrega (Ley del IVA, arts. 4 y 34; Decreto 10-2012, art. 52). El régimen sale de los datos de cada empresa.

**7. Crédito al pedir y al entregar (hallazgo 6; quinto ajuste del contador).**
- Al tomar un pedido al crédito que pasaría el límite solo se avisa, porque todavía no hay deuda. Al entregar decide `credito.al_exceder_limite` (VJ-P7; predeterminado `pedir_permiso`).
- La entrega muestra antes de confirmar el saldo, el límite, lo disponible, lo que quedará fiado y el saldo a favor sin aplicar. Después muestra los avisos del servidor.
- La función crédito, `ventas.credito` y el límite se exigen por lo que **quede fiado**, no por la condición del pedido. Con el crédito apagado, un pedido mixto que se paga completo se entrega; si quedara algo fiado, se rechaza con `credito_no_disponible`.

**8. Alta rápida de cliente (hallazgo 10): paso nuevo VCJ-8a, antes del primer cliente.** No frena VCJ-8: necesita una orden a Terceros (precedente: PL-0f) y revisión de `seguridad`. Mientras tanto el cliente se crea en Terceros.
- Ventana dentro del mostrador, sin perder el carrito. Solo el nombre es obligatorio, sin exigir apellido («Don Chepe», «Comedor Lupita»). Teléfono y NIT o DPI se sugieren (VJ-P17).
- Si el NIT o el DPI ya existe, se propone ese cliente. Un nombre parecido avisa y no bloquea; muestra solo el nombre y el final del NIT (S-17).
- Permiso propio `cuentas-por-cobrar.clientes.alta-rapida`, con auditoría. No se usa `terceros.crear`, como proponía el arquitecto: es el permiso de todo el directorio de la cuenta, y su aviso de parecidos muestra NIT y DPI completos.
- **Límite de crédito del cliente nuevo:** `cuentas-por-cobrar.credito.limite_de_cliente_nuevo` (nivel empresa, con la ruta y la auditoría de los demás controles, §14.4). Rige hasta que alguien con `condiciones-de-credito.editar` revise su crédito.
  - **Predeterminado:** Q0.00, es decir, todo fiado pasa por `credito.al_exceder_limite`. Con un monto, se le fía hasta ahí sin permiso; vacío, sin límite y con aviso.
  - **Por qué no vacío, como recomendaba el contador:** él mismo advierte que un cliente sin límite tiene crédito sin tope, y un vendedor podría inventar un cliente para llevarse mercadería.
  - `arquitecto-de-datos` define cómo se guarda: hoy `condiciones_de_credito` no admite un límite de cero.

**9. El anticipo queda reservado para su pedido.** Mientras el pedido siga vigente y sin entregar, el recibo de su anticipo no se aplica a otra factura, no se cruza, no se devuelve ni se anula solo. «Saldos a favor» lo muestra como «Anticipo del pedido <número>». Se libera al entregar o al anular el pedido.
- **Por qué:** al unir con CXC-4, el mismo dinero se podría gastar dos veces, y la mercadería saldría con una deuda que nadie ve.
- Se comprueba solo con tablas de la cartera (§24.8-N.3). Va en VCJ-8, después de unir `integracion`.
- **Configurable:** nada; protege el dinero del cliente y del negocio.

**10. Recibo como se emitió (hallazgo 13).** Confirmado (CXC-3b, punto 1, y §24.8-I). Vale para todo recibo, no solo el de un anticipo.
- La hoja muestra las aplicaciones con que nació (las creadas en la misma transacción que el cobro), aunque después se quiten, crucen, trasladen o anulen. «A favor» es el monto menos ellas, y dice «Anticipo» si no hubo ninguna. La diferencia perdonada en el mismo cobro sí puede ir, porque es de ese momento.
- Las únicas marcas nuevas son «Anulado» y «Reimpresión» (esta la pone CXC-3b-R). Lo que pasó después se ve en la ficha, los saldos y los reportes.
- **Configurable:** nada; la copia de la empresa debe coincidir con la del cliente.

**11. Aviso del anticipo de un bien (hallazgo B del contador).** Se corrige aquí, porque con este paso sale en todo pedido con anticipo.
- **Empresa inscrita:** «La factura de un bien se emite al entregarlo (Ley del IVA, art. 34). Este recibo no es factura. Si quiere facturar el anticipo, consulte a su contador».
- **No inscrita:** sin aviso fiscal.
- **`anticipo_sin_factura`:** «Su empresa pide factura para recibir el anticipo de un bien. Emítala primero o tome el pedido sin anticipo». Es política de la empresa, no obligación de ley.
- **Configurable:** `libro-de-ventas.anticipos.tratamiento`, que ya existe y no cambia (predeterminado `aviso`, VC-P13 a). El aviso de servicios sigue como en §24.10-F.

**12. Decisiones tomadas al programar (segunda pregunta del 11).** Se confirman con seis cambios:
- La regla de la venta directa se reemplaza por el punto 3.
- Régimen, inscripción y motivo se toman al entregar (punto 6).
- El límite avisa al pedir y decide al entregar, y el crédito se exige por lo que quede fiado (punto 7).
- Anular un recibo de un turno cerrado exige efectivo suficiente y la aceptación del responsable (punto 1).
- Anular una venta anula sus recibos; desde CXC-3b-R, salvo que el dinero quede a favor (punto 2).
- `requiere_cuentas_por_cobrar` pasa a `cartera_apagada` (§24.8-R).

Quedan igual:
- las funciones, los permisos y el cliente que piden el crédito y el pedido;
- un recibo por medio, unidos por grupo y sin movimiento de caja;
- el límite por empresa (VU-P9 a) y la autorización ligada a la operación, por el monto fiado;
- el motivo nuevo al entregar (CV-4) y la entrega sin clave de idempotencia, porque la protege su estado;
- un pedido no reserva existencia y conserva sus precios.

**13. Lo que el diseño ya resuelve (hallazgos 1, 4, 7, 8 y 14).** Se cumple tal cual y sin configuración, porque son integridad de los datos y evidencia.
- **Candados:** al anular se bloquean los recibos y el cargo antes de buscar abonos ajenos. Orden único del módulo: funciones, venta, recibos por id, cargos por id, turno, crédito del cliente, Inventarios, numeraciones y correlativos. Se corrigen `anular-venta.ts`, `anular-recibo.ts` y `cartera-al-entregar.ts`.
- **Ficha del cobro:** los recibos se buscan por `pagos_de_venta` o `movimientos_de_caja` (§24.8-N.1). Si el recibo es de una venta, la ficha explica que se anula anulando la venta y lleva a ella.
- **Auditoría (§14.2), en dos entradas:**
  - `ajustar`: límite, saldo antes, monto fiado, exceso, modo, quién autorizó y si fue autoaprobado; también con `avisar`, al vender y al entregar.
  - `corregir`: motivo y texto, anteriores y nuevos.
  - Del cliente, solo su id (S-26).
- **Eventos (§13.3).** Se completan ahora, porque lo publicado no se corrige después:
  - `venta_entregada`: clase, forma, condición, cliente, fechas del pedido y de la entrega, inscripción, motivo y régimen a la entrega, total, descuento, `cargoId`, lo que queda por cobrar, anticipo aplicado por recibo, pagos (medio, destino del dinero y `cobroId`) y líneas (tipo, clase fiscal, concepto, monto, costo informativo y si es componente de combo).
  - `venta_registrada` suma régimen, destino del dinero y `cobroId`. `cobro_registrado` suma `ventaId`.
  - `cobro_anulado`: una sola declaración, la de CXC-4 con `fechaDeAnulacion`. Sale uno por recibo, con `ventaId` y lo que revierte: aplicaciones, saldo a favor, si era anticipo, medio y destino.
  - `venta_anulada`: si estaba entregada, su régimen, los recibos anulados y los pagos sin recibo.

**14. Cambios en los documentos y los pasos**

| Dónde | Cambio |
|---|---|
| §24.5, VCJ-8 | «Hecho, salvo VCJ-8a y VCJ-8b», cuando lo demás esté corregido |
| §24.5, **VCJ-8a** (nuevo) | Alta rápida de cliente en el mostrador y límite del cliente nuevo (punto 8). Backend y frontend; depende de VCJ-8; revisa `seguridad`. **Antes del primer cliente** |
| §24.5, **VCJ-8b** (nuevo) | Depositar el efectivo de las ventas directas de contado (hallazgo A, anterior a este paso; VU-P2): hoy ese dinero está solo en `pagos_de_venta`. Backend y frontend; depende de VCJ-8; diseña `arquitecto-de-datos`. **Antes del primer cliente** |
| §24.5, CXC-3b-R (ya existe) | Suma «Dejar a favor del cliente» y devolver por otro medio (punto 2). Reutiliza `aceptar_devolucion` y la revisión de efectivo suficiente (punto 1). **Antes del primer cliente** |
| §24.5, VCJ-7 | **Depende también de VCJ-8**, porque usa `fecha_de_entrega`. Suma el contado de la directa a «Cobrado sin caja ni banco» desde `pagos_de_venta`. Filtra también por el estado de la venta, porque el pago de una venta anulada de un turno cerrado sigue vigente. Una venta anulada después del período sigue contando en él y resta en su fecha de anulación (CXC-4, punto 10). Lo mismo en la rentabilidad de Cultivos, con una excepción: si la mercadería volvió y ese mes seguía abierto en Inventarios, ingreso y costo salen juntos de la fecha de entrega |
| §24.5, VCJ-12 | Un pedido pendiente no lleva partida de venta. Un pago con `cobroId` lo asienta solo `cobro_registrado`; el costo, solo Inventarios; de un combo suma solo la línea padre. La `devolucion` nacida de una anulación no lleva partida propia |
| §24.5, VCJ-QA | Depende también de VCJ-8a, VCJ-8b y CXC-3b-R |
| §24.3 | Nota con la excepción del punto 4 |
| §4.8 | `aceptar_devolucion` sigue la regla de `aceptar_turno` (punto 1) |
| §4.5 y §24.8-F | Se aclara que `factura_obligatoria` es política de la empresa (punto 11). En §4.5 se borran los renglones sobrantes de una versión anterior, y se conserva «En esa empresa, un pedido solo admite pago si ya tiene documento» |
| Notas de VCJ-8 | Se quitan la regla de la venta directa, la «Regla nueva» de pantallas y los pendientes de turno cerrado y alta rápida |
| `docs/PLAN.md`, entrada VCJ-8 (pantallas) | Se quita que en la venta directa un pedido es solo al crédito |
| `docs/DONDE-QUEDAMOS.md` | VCJ-8a, VCJ-8b y CXC-3b-R entran en «Obligatorio antes del primer cliente». En «Menor de CXC-4» se quitan dos puntos: que el recibo impreso no dice lo devuelto (punto 10) y que `cobro_anulado` no dice lo que revierte (punto 13) |

**Migración** (una, aditiva, la siguiente libre tras unir `integracion`; no agrega permisos ni cambia el Excel):

| Tabla | Cambio |
|---|---|
| `cobros` | `venta_id uuid null`. Llave `(venta_id, empresa_id, cliente_id)` a `ventas_id_empresa_cliente_unico` e índice parcial. Checks: con `pago_de_venta_id` es obligatoria, y solo se admite en `caja` o `directo`. No actualizable. Se rellena desde `pagos_de_venta` |
| `movimientos_de_caja` | `pago_de_venta_id uuid null`. Llave `(pago_de_venta_id, caja_id, empresa_id)`. Check: solo en `devolucion`. Único parcial entre los vigentes. No actualizable |
| `ventas` | `fecha_de_entrega date null`. Checks: con valor solo si está entregada, y no antes de `fecha`. Índice `(empresa_id, fecha_de_entrega, clase)`. Actualizable. Se rellena con `fecha` en las entregadas. Régimen de IVA e ISR, inscripción y foto fiscal pasan a ser actualizables |
| `pagos_de_venta`, `retenciones_de_venta` | Política de la directa: «se ve si se ve su venta» |
| `pagos_de_venta` | `referencia_de_devolucion` y `recibio_la_devolucion`, más las restricciones del punto 22 (migración `0019`) |

**Orden (un commit cada uno):**
1. Unir `integracion`, unificar `cobro_anulado` y reutilizar `DeshacerElCobro` en `ReversionDeCartera` y `AnularRecibo`.
2. Migración, con pruebas de checks y RLS.
3. Candados y reserva del anticipo.
4. Venta directa.
5. Turno cerrado y `aceptar_devolucion`.
6. Entrega: crédito, régimen, inscripción y motivo.
7. Eventos y auditoría.
8. Recibo como se emitió y aviso del anticipo de un bien.
9. Cultivos por fecha de entrega y liga con Ganadería.
10. Pantallas.

**15. Pruebas para cerrar el paso** (las del hallazgo 12 y las que fijan estas decisiones)
1. Anular lo de un turno cerrado en los tres casos, con y sin aceptación del responsable y con y sin efectivo suficiente. El esperado y los totales por medio del turno cerrado son iguales antes y después, también al reabrirlo.
2. Pedido con anticipo en un turno cerrado y resto en el abierto: solo el anticipo sale como devolución. Un pago con dos recibos se anula por grupo.
3. Dos transacciones a la vez: pago contra anular la venta; pago contra anular un recibo de turno cerrado; usar el saldo contra entregar; dos fiados cerca del límite.
4. Venta directa con la caja apagada (mixto, anticipo, pedido de contado y cobro al entregar), con y sin Bancos y con el tope sobre lo recibido: el dinero con recibo sale en los dos reportes y se deposita. Con la caja encendida se rechaza, salvo el crédito sin pago y terminar un pedido ya tomado. Dos vendedores: quien vendió ve el pago que cobró otro.
5. Pedido desde el mostrador de un artículo sin existencia y de uno con lotes: no descarga al pedir y sí al entregar; al desmarcarlo vuelve a bloquear. Con pedidos deshabilitados se rechaza uno nuevo y se entrega uno pendiente.
6. Pedido de enero entregado en febrero: ingreso y costo solo en febrero. Venta con fecha de enero registrada en febrero: solo en enero. Un pedido sin entregar no se liga a una venta de ganado.
7. Empresa inscrita: tomar un pedido exige `ventas.crear-pedido`. Si el régimen o la inscripción cambian antes de entregar, valen los de la entrega y se pide motivo; número, líneas, precios y total no cambian.
8. Límite con `avisar`, `pedir_permiso` y `bloquear`; crédito o cartera apagados al vender y al entregar; mixto pagado completo con el crédito apagado; saldo, límite y `venta_con_abonos` con abonos de otra caja.
9. Recibo idéntico antes y después de entregar el mismo día, quitar, cruzar, trasladar, devolver y anular, salvo «Reimpresión» y «Anulado».
10. El anticipo de un pedido pendiente no se aplica, no se cruza, no se devuelve y su recibo no se anula solo.
11. Eventos y auditoría con todos sus campos; con ellos, anular y devolver deja todo en cero.
12. Aviso del anticipo de un bien en empresa inscrita, no inscrita y con `factura_obligatoria`.
13. En el cliente: entrega (autorización, motivo y respuesta perdida) y anulación de recibo.

Cambian las pruebas que hoy fijan lo contrario: la que espera `anulacion_de_turno_cerrado_no_disponible` (`servidor/src/pruebas-api/cuentas-por-cobrar-ventas-anular.api.prueba.ts`) y las del dominio con la regla anterior de la venta directa.

**Pendientes anotados (no son de VCJ-8)**
- **Cheques que quedan en la caja al cerrar:** la ecuación de §5.2 no los pasa al turno siguiente, así que el próximo arqueo daría un sobrante de cheques que no existe. Se vio leyendo el código, sin probarlo. Lo revisan `contador-guatemala` y `arquitecto-de-datos` antes de CXC-3b-R.
- El cotejo del Reglamento del IVA sobre el anticipo de un bien quedó cumplido (punto 23 de la segunda revisión).
- **Nota 9 de `seguridad` (2026-12-23):** Respondida: punto 26 de VCJ-8.

#### VCJ-8: Respuesta del representante del usuario (2026-12-22): segunda revisión

_Escrita el 2026-12-23. Responde los nueve hallazgos de la segunda revisión, comprobados leyendo el código, sin correr pruebas. Sigue la numeración de la respuesta anterior de VCJ-8 y amplía sus puntos 1, 3, 4, 7, 10, 14 y 15. Nada se escala: ninguna respuesta cambia una decisión del dueño, gasta dinero ni toca datos reales. El dueño puede revisarlas y cambiarlas. Todo se hace en VCJ-8, antes de unirlo, salvo lo que el punto 25 asigna a otro paso._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes; ninguno cambia una decisión ya tomada. La devolución que nace de una anulación solo se deshace desde el documento que la creó. Cada recibo anulado guarda quién lo autorizó. Lo que pasó con cada pago va en la ficha y no en la hoja impresa. Un pedido mixto se entrega sin proponer cobro: es práctica de caja, no ley. El Reglamento del IVA no obliga a facturar el anticipo de un bien; lo leyó completo, en una sola copia no oficial. Dio las cifras que deben fijar las pruebas |
| `arquitecto-de-datos` | La referencia y quién recibió el dinero se quedan en `pagos_de_venta`. La política de la venta directa es correcta en lo que toca a los datos y no cambia: la probó en una base desechable. Pide cuatro restricciones en la migración del paso, que todavía no está en `main`, y más pruebas. Igual que el contador, vio que el movimiento `devolucion` tampoco guarda quién lo aceptó |
| `representante-del-usuario` | Conforme con los dos. Retira lo que decía de no tocar la migración. A la pregunta del contador responde que sí: el comprobante de venta sigue la misma regla que el recibo (punto 18) |
| `seguridad` | Falta su dictamen sobre la política de la venta directa. Se pide antes de unir (punto 23) |

**16. La devolución que nace de una anulación no se anula desde Caja (hallazgos 2 y 9; amplía el punto 1).**

- Solo la deshace el documento que la creó, si ese documento lo permite. Una venta o un recibo anulados no se reactivan, así que la suya queda firme, también con segunda persona.
- Lo rechazan el servidor y la base de datos (punto 22). Mensaje: «Esta devolución nació al anular una venta o un recibo: no se anula aparte. Si el dinero no salió de la caja, registre de nuevo la venta o el pago del cliente».
- La tarjeta del movimiento no ofrece «Anular». En su lugar dice: «Nació al anular una venta o un recibo: no se anula desde Caja».
- **Si hubo un error,** se registra un hecho nuevo y la caja cuadra. Si la venta se anuló por equivocación, se hace otra con su pago. Si el cliente dejó el dinero, se recibe de nuevo como anticipo en «Cobro en caja» (punto 2).
- **Por qué:** anularla sola pide un motivo y nada más, y desharía lo que exigió segunda persona y la aceptación del responsable. El turno esperaría dinero que ya se entregó y le saldría un faltante falso. El pago de un cliente (`abono_de_cartera`) ya funciona así.
- **Pasos siguientes:** la devolución de un saldo a favor sí se deshace desde su propia ficha (CXC-4, punto 1). CXC-3b-R le pone una entrada aparte, como `anularDesdeElRecibo()`, y su propio texto en la tarjeta.
- **Predeterminado:** bloqueado. **Configurable:** nada; es la integridad del arqueo. Quién puede anular ventas y recibos sigue en los permisos.

**17. Entregar un pedido mixto (hallazgo 6; amplía el punto 7).**

| Pedido | Qué propone la entrega | Botón |
|---|---|---|
| De contado, con algo por cobrar | Todo lo que falta, en efectivo; se cobra exacto | «Entregar y cobrar Q60.00» |
| Mixto, con algo por cobrar | El monto vacío; se escribe solo lo que el cliente paga hoy | «Entregar sin cobrar» y, al escribir un monto, «Entregar y cobrar Q20.00» |
| Al crédito, o ya pagado | Nada que cobrar | «Entregar el pedido» |

- Se conserva «El cliente quedará debiendo Q…», que ya sale antes del botón.
- **Por qué:** es lo que la pantalla dijo al tomar el pedido («Al entregar quedará debiendo Q…») y lo que ya hace una venta mixta. Proponer el cobro completo puede registrar dinero que no entró: el turno queda con un faltante y la deuda del cliente no nace. Olvidar un pago, en cambio, deja un sobrante y la deuda a la vista.
- **Predeterminado:** vacío en mixto. **Configurable:** sin variable nueva, porque ya se elige en cada pedido: «Contado» con anticipo si el resto se cobra al entregar, y «Mixto» si se fía.

**18. Ficha y comprobante de una venta anulada (hallazgo 5; amplía los puntos 1 y 10).** La ficha lleva una sección «Qué pasó con el dinero», con la fecha y el motivo de la anulación y una línea por pago, con su medio y su monto:

| Pago | Qué dice |
|---|---|
| De un turno que seguía abierto | «Anulado el [fecha]: ya no cuenta en el Turno 15/2026» |
| De un turno ya cerrado | «Devuelto el [fecha] en el Turno 16/2026» y, si no fue efectivo, la referencia |
| De la venta directa | «Devuelto el [fecha] a [quien recibió]» y, si no fue efectivo, la referencia |

- Sin pagos, solo la fecha y el motivo. Si un dato no se guardó, no se escribe.
- El servidor entrega lo que hoy guarda y nadie lee: la referencia, quién recibió y el número del turno.
- La sección no se imprime ni se comparte, porque lleva el nombre de un tercero. La ve quien puede ver la venta, sin permiso nuevo.
- **El comprobante y el texto que se comparte siguen la regla del recibo:** salen con todos los pagos como se recibieron, y en un pedido entregado también con lo cobrado al entregar. La anulación solo agrega «ANULADO»; «Reimpresión» sigue igual. «Devuelto el…» deja de ir ahí y los pagos anulados dejan de desaparecer.
- **Por qué:** la copia de la empresa debe coincidir con la del cliente.
- **Predeterminado:** siempre. **Configurable:** nada; es el rastro del dinero.

**19. Aviso al apagar la caja (hallazgo 4; precisa el punto 4).** El texto de hoy dice que ese dinero «se recibirá sin turno», y es al revés.

| Cuándo | Texto |
|---|---|
| Antes de confirmar, en lo que va a pasar | Se agrega: «Si quedan pedidos por cobrar tomados con turno, tendrá que encenderla otra vez para cobrarlos» |
| Al guardar, con uno | «Queda 1 pedido por cobrar de una caja con turno. Para cobrarlo tendrá que encender la caja y abrir un turno» |
| Al guardar, con varios | «Quedan 3 pedidos por cobrar de cajas con turno. Para cobrarlos tendrá que encender la caja y abrir un turno» |
| Al cobrar uno con la caja apagada | «Este pedido se tomó con turno y la caja está apagada: para cobrarlo hay que encenderla y abrir un turno» |

- Un pedido mixto sí se puede entregar sin cobrar, si el crédito está encendido: lo que falta queda debiendo.
- **Predeterminado:** avisa y no bloquea, porque no se pierde dinero. **Configurable:** nada; es un caso de transición.

**20. Autorizar lo que se recibe en la venta directa (hallazgo 1; precisa el punto 3).**

- Se autoriza la suma de los pagos, sin contar el vuelto, al vender y al entregar. Ejemplo: en una venta de Q100.00 con un pago de Q30.00 se autorizan Q30.00. Es lo mismo que el servidor compara con el tope, gasta y audita.
- Si una autorización ya no sirve (venció, se usó o cambió el monto), la pantalla la descarta y la vuelve a pedir sin perder lo escrito. Vale para todas las de la venta y de la entrega: tope, límite y descuento.
- **Por qué:** al vender, la pantalla pide autorizar el total y el servidor espera lo recibido, así que la rechaza. Con los valores predeterminados (caja apagada y tope de Q0.00), una empresa nueva no puede registrar una venta mixta ni un pedido con anticipo.
- **Predeterminado:** tope de Q0.00, siempre con segunda persona. **Configurable:** `cuentas-por-cobrar.cobros.tope_directo`, que ya existe.

**21. Quién autorizó (hallazgo 3).**

- Cada recibo anulado guarda la autorización con que se anuló, también si fue autoaprobada: al anular la venta, al anular el recibo y en todos los recibos del mismo pago. La auditoría del cobro la dice y «Cobrado sin caja ni banco» la muestra (CXC-4, punto 10).
- El movimiento `devolucion` guarda la aceptación del responsable, que hoy se pierde. Queda vacía solo si no hizo falta pedirla, porque el responsable es quien anula o quien autoriza (punto 1).
- No pide migración: las dos columnas ya existen. Se corrige el comentario de `cobros.autorizacion_de_anulacion_id`, que dice que es solo del cobro directo.
- **Predeterminado:** siempre. **Configurable:** nada; sin ese dato la segunda persona no deja rastro.

**22. Migración del paso.** Se genera de nuevo con estos cambios, que son de integridad de los datos. No hace falta otra.

| Tabla | Cambio | Por qué |
|---|---|---|
| `pagos_de_venta` | Check `num_nonnulls(referencia_de_devolucion, recibio_la_devolucion) = 0 or (clase_de_caja = 'directa' and not vigente)` | Esos datos solo describen un pago directo ya devuelto |
| `movimientos_de_caja` | Check `tipo <> 'devolucion' or estado = 'vigente' or num_nonnulls(pago_de_venta_id, movimiento_relacionado_id) = 0` | La devolución de una venta o de un recibo no se anula. La de un saldo a favor sí, y por eso CXC-3b-R no le pone ninguno de esos dos enlaces |
| `movimientos_de_caja` | Único `(movimiento_relacionado_id) where tipo = 'devolucion' and estado = 'vigente'` | El dinero de un recibo no se devuelve dos veces; el de una venta ya estaba protegido |
| `ventas` | `ventas_fecha_de_entrega_de_lo_entregado` en los dos sentidos: `(entrega = 'entregada') = (fecha_de_entrega is not null)`. Se agrega después de rellenar las fechas | Hoy admite una venta entregada sin fecha, que desaparece de los reportes |
| `cobros` | Opcional: índice parcial sobre `autorizacion_de_anulacion_id` | Igual que en `ventas` |

- Toma el siguiente número libre al unir: en la integración, CXC-6 ya usa la `0017` y la `0018`.
- La referencia de una devolución directa se guarda solo en los pagos que no son en efectivo. Hoy se copia en todos.
- **Configurable:** nada; son datos que no pueden contradecirse.

**23. Confirmaciones que el diseño pedía a los especialistas (hallazgo 7).**

| Confirmación | Estado |
|---|---|
| `contador-guatemala`: que el Reglamento del IVA (Acuerdo Gubernativo 5-2013) no obligue a facturar el anticipo de un bien | **Cumplida.** No menciona anticipos ni pagos adelantados. Certeza media-alta: una copia no oficial, con reformas hasta 2023. Los textos del punto 11 y el predeterminado `aviso` no cambian. Falta compararlo con el Diario de Centro América, sin bloquear |
| `arquitecto-de-datos`: dónde se guardan la referencia y quién recibió (punto 14) | **Cumplida:** en `pagos_de_venta` |
| `seguridad`: la regla de `aceptar_devolucion` | **Cumplida** (CXC-4, puntos 14 y 15; `d670aa43`). El código la sigue |
| `seguridad`: la política de la venta directa en `pagos_de_venta` y `retenciones_de_venta` | **Pendiente, y frena la unión.** Se revisa con la migración del punto 22 ya generada. El dictamen del arquitecto le sirve de apoyo, pero no la reemplaza. Su visto bueno se escribe aquí |

**24. Pruebas para cerrar el paso (hallazgo 8).** Siguen siendo obligatorias todas las del punto 15; ninguna pasa a otro paso. Estas usan las cifras del contador:

| Prueba del punto 15 | Caso | Resultado |
|---|---|---|
| 1 | Turno A con fondo de Q200 y una venta en efectivo de Q100; se cierra. La venta se anula desde el turno B, con fondo de Q200 | A sigue con Q300 esperados y Q100 de ventas en efectivo, también al reabrirlo. B queda con Q100 |
| 4 | Venta directa mixta de Q100 con Q30 en efectivo | Tope, autorización, auditoría, recibo y los dos reportes dicen Q30. El cargo es de Q100 y el saldo, de Q70 |
| 6 | Pedido del 15 de enero por Q100, con anticipo de Q40, entregado el 10 de febrero | Enero: ingreso y costo en cero; los Q40 son saldo a favor. Febrero: ingreso de Q100 y su costo |
| 7 | Pedido tomado sin inscripción; la empresa se inscribe antes de entregar | Valen el régimen y la inscripción del día de la entrega y se pide motivo. Número, líneas, precios y total no cambian |
| 8 | Límite de Q500, saldo de Q450 y venta de Q100 | Con un pago de Q60 queda en Q490 y pasa; con Q50 queda en Q500 y pasa; con Q40 excede en Q10 |
| 11 | Venta mixta de Q100 con Q30, anulada con su turno cerrado | Sumados los eventos, clientes, ingreso y dinero quedan en cero, con la fecha de la anulación. La `devolucion` no lleva asiento propio: el dinero lo revierte `cobro_anulado` o, sin recibo, `venta_anulada` |
| 12 | Anticipo de un bien | Inscrita: aviso del punto 11, igual en régimen general y en pequeño contribuyente. No inscrita: sin aviso. Con `factura_obligatoria`: `anticipo_sin_factura`, y no quedan pedido ni recibo |

Se agregan:

1. **Devolución:** anular una venta de un turno cerrado e intentar anular su devolución desde Caja: se rechaza, el esperado del turno no cambia y la tarjeta no ofrece «Anular». Lo mismo con la de un recibo.
2. **Entrega:** un mixto entregado sin tocar nada no cobra, deja la deuda por lo que falta y no cambia el turno. Uno de contado propone todo lo que falta. El texto del botón en cada caso.
3. **Ficha:** una venta anulada con un pago de cada clase del punto 18, y una sin pagos. El comprobante y el texto compartido son iguales a los emitidos, más las marcas.
4. **Apagar la caja:** con cero, uno y varios pedidos, y el mensaje al cobrar uno con la caja apagada.
5. **Venta directa con tope de Q0.00, por la API y en la pantalla:** mixta, pedido con anticipo y cobro al entregar. Una autorización que ya no sirve se vuelve a pedir y la venta pasa. Cambia `cobro-con-credito.prueba.ts`, que hoy fija el total, y el comentario de `hashes-de-venta.ts`.
6. **Quién autorizó:** al anular una venta con dos recibos, y un recibo con su grupo, todos guardan la autorización; el reporte y la auditoría la dicen. La `devolucion` guarda la aceptación.
7. **Pedido ya tomado que se termina en la venta directa con la caja encendida:** sale «Guarde este efectivo aparte: no es del turno».
8. **Política de la venta directa, con PostgreSQL:** en una venta de A con un pago que cobró B, A lo ve y puede anularlo; igual en `retenciones_de_venta`. Un tercer vendedor no lo ve, no lo cambia ni agrega pagos en ella. B, sin la directa asignada, deja de verlo. Con turno la excepción no vale, y otra empresa no ve nada. Por la API: B entrega y cobra el pedido directo de A, A lo anula y no queda ningún pago ni recibo vigente.
9. **Migración:** un caso válido y uno inválido de cada restricción: las del punto 22, `cobros_venta_fk`, `cobros_venta_con_pago`, `cobros_venta_segun_forma`, `movimientos_de_caja_pago_solo_en_devolucion`, `movimientos_de_caja_devolucion_de_pago_unica`, `movimientos_de_caja_pago_de_venta_fk` y los largos de las dos columnas de devolución. `ventaDeControl`, en `escenario.soporte.ts`, pasa a llenar la fecha de entrega.

**25. Cambios en los documentos y los pasos**

| Dónde | Cambio |
|---|---|
| Punto 14, tabla de la migración, fila «Por definir» | «`pagos_de_venta`: `referencia_de_devolucion` y `recibio_la_devolucion`», más los cambios del punto 22 |
| «Pendientes anotados (no son de VCJ-8)» | Se quita el del Reglamento del IVA: cumplido (punto 23) |
| §24.8-M, «Ventas directas» | «`ventas` usa `vendida_por`; `pagos_de_venta` y `retenciones_de_venta` siguen a su venta; solo `lineas_de_venta` usa `creado_por`» |
| §24.5, VCJ-8 | El «hecho» vale cuando estén corregidos los puntos 16 a 24 y conste el visto bueno de `seguridad` |
| §24.5, VCJ-7 y VCJ-8b | Lo que se lee de `pagos_de_venta` siempre pide un período. Si quien lo ve no tiene `cajas.ver-todas` ni la directa asignada, la pantalla dice que el total es parcial (S-12) |
| §24.5, CXC-3b-R | Suma la entrada propia para deshacer la devolución de un saldo a favor y su texto en la tarjeta (punto 16) |
| Libro de ventas, descripción de `libro-de-ventas.anticipos.tratamiento` | «Qué pasa al recibir el anticipo de un bien: `aviso` (se recuerda que la factura se emite al entregarlo) o `factura_obligatoria` (no se recibe sin factura; es política de la empresa). El de un servicio siempre lleva aviso». No cambia lo que hace |
| `docs/PLAN.md`, bitácora | Entrada nueva: «2026-12-23 — VCJ-8, segunda revisión: la devolución de una anulación no se anula desde Caja, la entrega de un mixto no propone cobro, la ficha dice qué pasó con el dinero, la venta directa autoriza lo recibido y la migración suma restricciones» |
| `docs/DONDE-QUEDAMOS.md` | VCJ-8 espera el visto bueno de `seguridad` para unirse. VCJ-6 ya había traído la migración de VCJ-8: la trae de nuevo y vuelve a generar las suyas |

> **Revisión de seguridad (2026-12-23).** `seguridad` revisó la política de la venta directa en `pagos_de_venta` y `retenciones_de_venta` (migración de VCJ-8) y da el visto bueno para unirla. Un pago o una retención de la directa se ve y se escribe si se ve su venta: quien la hizo, quien tiene la caja directa asignada o quien ve todas las cajas. Reemplaza la regla anterior, que seguía a quien cobró (`creado_por`) y permitía, en la base, agregar un pago a la venta directa de otro vendedor. Se comprobó como `arrancar_app`, con cuatro usuarios y tres empresas: no se ven, crean ni cambian pagos de ventas ajenas, de otra caja ni de otra empresa; `clase_de_caja` no se puede falsear, porque dos llaves compuestas la atan a la caja y a la venta; no hay recursión y `with check` es igual a `using`. Condiciones: (1) al unir con `integracion`, regenerar la migración con un `when` posterior al de CXC-6, porque si no el migrador la salta; (2) agregar la prueba de dos vendedores (punto 15, prueba 4). Recomendado en este paso: que `lineas_de_venta` siga también a su venta. Obligatorio en VCJ-9: que quien vendió en la directa vea la regularización de su venta; hoy `estaRegularizada` le respondería que no.

Al unirla se cumplieron las condiciones: la migración es la `0022_vcj_8_venta_del_recibo_y_entrega` (posterior a la `0021` de CXC-1s), la prueba de dos vendedores está en
`ventas.prueba.ts` y `lineas_de_venta` sigue también a su venta. Se agregó además la política restrictiva `firma_propia` en `pagos_de_venta` y `retenciones_de_venta`: al crear
un renglón, `creado_por` es el usuario de la transacción.

#### VCJ-8: Respuesta del representante del usuario (2026-12-23): cobrar un pedido en la venta directa

_Responde la nota 9 de `seguridad`. Se comprobó leyendo el código, sin correr pruebas. No se escala: aplica §24.3 y no cambia una decisión del dueño, que puede revisarla y cambiarla. Sigue la numeración de VCJ-8 y se hace en este paso._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | El código actual es incorrecto como control interno: quien no puede vender sin turno sí puede cobrar al entregar. Recomienda pedir el permiso solo si se recibe dinero. No encontró norma que lo regule; no cambia el IVA, el ISR ni el día en que se reconoce el ingreso. La autorización de la segunda persona no sustituye el permiso de quien recibe el dinero |
| `arquitecto-de-datos` | Misma recomendación. En la directa, el permiso ocupa el lugar del turno abierto. La RLS no cubre este caso y su política no cambia. Sin tablas ni migración, porque el permiso ya existe. Se revisa en el revisor de la entrega, no en la ruta |
| `representante-del-usuario` | Conforme con los dos |

**26. Permiso para cobrar al entregar en la venta directa (precisa los puntos 3 y 4).**

| Entrega de un pedido de la venta directa | Qué permisos pide |
|---|---|
| Se recibe dinero, por cualquier medio | `ventas.crear` y `ventas.vender-sin-turno` |
| No se recibe dinero y ya estaba pagado | `ventas.crear` |
| No se recibe dinero y queda algo fiado | `ventas.crear` y `ventas.credito`, como hoy |

- Vale con la caja encendida o apagada, también para los pedidos ya tomados del punto 4. Se conserva el aviso «Guarde este efectivo aparte: no es del turno». Un pedido de una caja con turno no cambia.
- El permiso se suma a las condiciones del punto 3 y no reemplaza ninguna: tope o segunda persona, medios admitidos, referencia y auditoría.
- **Servidor:** `RevisorDeEntrega` responde `AccesoDenegado` (403) si la caja es directa, hay pagos y falta el permiso. Lo revisa después de comprobar que el pedido se ve (si no, sigue el 404) y antes de resolver el crédito y el cobro directo. No cambian el pedido, los pagos, los recibos ni la existencia, y no se gasta ninguna autorización, ni la del tope ni la del límite.
- **Mensaje:** «Cobrar este pedido en la venta directa, sin turno, exige un permiso especial. Pida a alguien con ese permiso que lo entregue y lo cobre».
- **Pantalla:** lo dice al abrir la entrega, antes de pedir montos o a la segunda persona. En un pedido mixto deja «Entregar sin cobrar», si el crédito lo permite. En uno de contado con saldo no deja confirmar. Reconoce el pedido directo porque su `turnoId` es nulo (`ventas_turno_segun_la_caja`).
- **Código:** `PERMISO_VENDER_SIN_TURNO` pasa de `registrar-venta.ts` a `aplicacion/apoyo/ventas/`, para que el apoyo no importe un caso de uso. El permiso se describe como «Vender y cobrar pedidos en la caja directa, sin turno».
- **Por qué:** §24.3 pone la venta directa bajo ese permiso, y el dueño aceptó recibir efectivo sin caja solo con condiciones (VU-P2 a). Es el criterio de la caja con turno, que exige turno abierto solo si se cobra. Quien solo despacha no necesita un permiso para manejar dinero. La segunda persona autoriza un monto y, con un tope mayor que cero, puede no intervenir.
- **Predeterminado:** se exige; nadie recibe el permiso de forma automática. **Configurable:** quién lo tiene (roles y permisos directos de la cuenta), quién tiene asignada la caja directa y, por empresa, la función caja y `cuentas-por-cobrar.cobros.tope_directo`. Sin variable nueva: un interruptor duplicaría el permiso. Vale para todo rubro y régimen.

**Pruebas de API para cerrarlo.** El usuario tiene `ventas.crear` y la caja directa asignada; los casos 1 y 2 difieren solo en el permiso.

| # | Caso | Sin el permiso | Con el permiso |
|---|---|---|---|
| 1 | Pedido de contado de Q100.00 con anticipo de Q40.00; se cobran Q60.00 con una autorización válida | 403. Sigue pendiente, sin pago ni recibo nuevo, y la autorización sigue sin usarse | 200, con recibo directo de Q60.00 |
| 2 | El mismo, con el tope en Q500.00 y sin autorización | 403 | 200 |
| 3 | Pedido ya pagado con el anticipo | 200 | 200 |
| 4 | Mixto entregado sin cobrar, con `ventas.credito` | 200, y nace la deuda | 200, y nace la deuda |
| 5 | El mismo mixto, cobrando una parte | 403 | 200 |
| 6 | Pedido ya tomado en la directa, con la caja encendida, cobrando | 403 | 200, con el aviso |
| 7 | Pedido de una caja con turno abierto y asignada al usuario, cobrando | 200 | 200 |

En el cliente se prueba, sin el permiso, un pedido de contado con saldo (no deja confirmar) y uno mixto (deja «Entregar sin cobrar»).

**Cambios en los documentos**

| Dónde | Cambio |
|---|---|
| «Pendientes anotados (no son de VCJ-8)», viñeta de la nota 9 de `seguridad` | «Respondida: punto 26 de VCJ-8» |
| §24.3, tabla de uso de la caja directa | Agregar debajo: «Con la caja encendida o apagada, vender en la directa y cobrar al entregar uno de sus pedidos piden `ventas.vender-sin-turno`; entregar sin recibir dinero, no (VCJ-8, punto 26)» |
| VCJ-8, puntos 3 y 4 | Agregar «Quien cobra al entregar necesita `ventas.vender-sin-turno` (punto 26)» |
| §24.5, VCJ-8 | El «hecho» incluye el punto 26 y sus pruebas |
| `docs/PLAN.md`, bitácora | «2026-12-23 — VCJ-8: cobrar un pedido en la venta directa pide `ventas.vender-sin-turno`; entregarlo sin recibir dinero, no» |

#### VCJ-8: Respuesta del representante del usuario (2026-12-23): ventas anteriores a la fecha de inicio y pruebas que faltan

_Responde los cuatro hallazgos de la tercera revisión, comprobados leyendo el código, sin correr pruebas. Nada se escala: ninguna respuesta cambia una decisión del dueño, gasta dinero ni toca datos reales. El dueño puede revisarlas y cambiarlas. Sigue la numeración de VCJ-8. Todo se hace en este paso, antes de unirlo, salvo lo que el punto 31 asigna a CXC-6d y a VCJ-12. No pide migración, permisos ni variables nuevas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. El anticipo anterior al inicio se rechaza: ya está en el saldo de caja o banco y en el saldo a favor de apertura. Halló el mismo hueco en toda venta entregada y recomienda rechazarla. Confirma las reglas del anticipo reservado, la devolución única y la fecha de entrega. Dio las partidas que deben sumar cero al anular. No encontró norma que regule la fecha de inicio de un sistema: es control interno y práctica contable |
| `arquitecto-de-datos` | Los cuatro hallazgos proceden, sin migración, tabla ni política nueva. El cargo de una venta fiada tiene el mismo hueco y pesa más que el anticipo; recomienda rechazar también la de contado. Los eventos alcanzan para sumar cero, y conviene agregarles el cliente y el cargo. Confirma el índice único, la política de retenciones y `fecha_de_entrega` |
| `representante-del-usuario` | Conforme con los dos. Retira su respuesta anterior, que solo rechazaba el anticipo. Se aparta en parte del contador en el punto 28 |

**27. No se registra una venta anterior a la fecha de inicio (amplía CXC-6, punto 3).**

| Con fecha anterior al inicio | Qué pasa |
|---|---|
| Venta entregada de contado, al crédito o mixta | Se rechaza |
| Pedido con anticipo | Se rechaza |
| Pedido sin anticipo | Se acepta: no recibe dinero y todavía no es venta |
| Entregar un pedido cuando hoy es anterior al inicio (fecha de inicio futura) | Se rechaza |

- Rige en la caja con turno y en la venta directa, con cualquier medio y con la carga abierta o cerrada. El propio día de inicio se acepta. Sin fecha de inicio no hay límite.
- **Error:** `fecha_anterior_al_inicio`, en el campo `fecha`, con la misma función de dominio de CXC-6 (`exigirFechaDesdeElInicio`). La importación conserva su código propio (§25.20.2).
- **Cuándo se revisa:** al preparar la venta o la entrega, después de buscar la clave de idempotencia y antes de escribir. Un reintento de una venta ya creada la sigue devolviendo. Al rechazar no quedan venta, pago, recibo, cargo ni evento, y no se gasta ningún número ni autorización. La pantalla conserva lo escrito.
- `ventas.retrofechar` no exime; tampoco una segunda persona. El superacceso no registra ni entrega ventas, con ninguna fecha ni forma: se le rechaza antes, con `superacceso_no_vende` (403, punto 32).

| Caso | Mensaje |
|---|---|
| Pedido con anticipo | El que ya existe: «El dinero recibido antes del [01/12/2026] (fecha de inicio) se carga en Saldos iniciales como saldo a favor» |
| Venta al crédito o mixta | «Lo vendido antes del [01/12/2026] (fecha de inicio) no se registra como venta: lo que el cliente quedó debiendo se carga en Saldos iniciales» |
| Venta de contado | «Lo vendido antes del [01/12/2026] (fecha de inicio) no se registra como venta: ese dinero ya es parte de los saldos con que empezó la empresa» |
| Cualquiera de los anteriores, o una entrega, si hoy es anterior al inicio | «Su empresa empieza en Arrancar el [01/01/2027] (fecha de inicio): antes de ese día no se registran ventas ni entregas. Si ya empezó, corrija la fecha de inicio en los datos de la empresa» |

En los dos primeros, con la carga cerrada se agrega «Para cargarlo hay que reabrir la carga inicial». En el último, «Para corregirla hay que reabrir la carga inicial».

- **Por qué:** el dueño ya aceptó rechazar las ventas anteriores al inicio cuando se importan (I-2 a, 2026-11-29). Si se registran a mano, el efecto es el mismo: la deuda, el ingreso o el dinero se cuentan dos veces. Inventarios y Libro de ventas ya lo rechazan, y el diseño de cartera no admite un cargo anterior al inicio (`documentos.fecha_emision`).
- **Predeterminado:** se rechaza. **Configurable:** sin variable nueva, porque protege el balance de apertura. La fecha de inicio la elige cada empresa y se corrige mientras la carga esté abierta. Vale para todo rubro y régimen.

**Si un cliente dejó dinero antes del inicio por algo sin entregar:**
1. Ese dinero se carga en Saldos iniciales como saldo a favor, con clase «Comprobante de control».
2. El pedido se toma al crédito y sin anticipo.
3. Al entregarlo nace la deuda por el total y se le aplica el saldo a favor.

Límites de ese camino: necesita la función crédito y `ventas.credito`, y el saldo no queda reservado para el pedido. No se crea un paso para ligarlos, porque es un caso de transición. Se explica en la ayuda (punto 31).

**28. Mover la fecha de inicio con ventas ya registradas (CXC-6d, no frena VCJ-8).** Hoy el cambio no revisa las ventas de control.

| Al nuevo corte hay | Qué pasa |
|---|---|
| Una venta fiada vigente con saldo | Se rechaza con `movimiento_anterior_al_nuevo_inicio`, como hoy con el dinero a favor. El mensaje dice la fecha de la primera y que se puede elegir esa o una anterior |
| Ventas entregadas y ya pagadas | Se permite. Al revisar el cierre de la carga se avisa cuántas son y que no deben estar también en los saldos iniciales |

- **Por qué no se rechazan las pagadas, como pedía el contador:** se registraron cuando eran válidas y ya no deben nada. Bloquear impediría que un negocio que ya vendía en Arrancar elija después su fecha de inicio. `contador-guatemala` lo confirma al diseñar CXC-6d.
- **Predeterminado:** lo de la tabla. **Configurable:** nada.

**29. Eventos al anular (precisa el punto 13).** Se completan ahora, porque lo publicado no se corrige después y todavía ningún módulo los escucha.

- `venta_registrada` suma `cargoId`. `venta_anulada` suma `clienteId` y `cargoId`. Los tres son nulos si no aplican. Del cliente va solo el id (S-26).
- El dinero de un pago con `cobroId` se cuenta solo en `cobro_registrado`, no otra vez en `venta_registrada` ni en `venta_entregada`.
- Un pago sale en `recibosAnulados` o en `pagosSinRecibo`, nunca en los dos.
- `cobro_anulado.fechaDeAnulacion` y `venta_anulada.fecha` son el día de la anulación. `fechaDeLaVenta` conserva la original.
- **Regla para VCJ-12:** lo que se revierte sale de `aplicaciones` (Clientes) y `saldoAFavorCentavos` (Anticipos de clientes), nunca de `esAnticipo`, que solo dice cómo nació el recibo.
- **Predeterminado:** se publican siempre completos. **Configurable:** nada en los eventos. Las cuentas contables las elige cada empresa en VCJ-12.

**30. Pruebas que faltan.** Se confirma el punto 24: son obligatorias en VCJ-8 y ninguna pasa a otro paso. Las reglas que protegen no cambian y no son configurables.

**a) Fecha de inicio (inicio el 01/12/2026)**

| Caso | Resultado |
|---|---|
| Pedido del 28/11/2026 con anticipo de Q40.00, en caja con turno y en la directa | Rechazado y sin rastro |
| Venta del 28/11/2026 de Q100.00: de contado, al crédito y mixta con Q30.00 | Rechazadas y sin rastro, cada una con su mensaje |
| Pedido del 28/11/2026 sin anticipo | Aceptado |
| Los mismos casos con fecha 01/12/2026, o en una empresa sin fecha de inicio | Aceptados |
| Con la carga cerrada | El mensaje agrega que hay que reabrirla (crédito, mixta y anticipo) |
| Con `ventas.retrofechar` | Rechazado igual, con `fecha_anterior_al_inicio` |
| Superacceso, con fecha anterior o de hoy, al vender y al entregar | 403 `superacceso_no_vende`, sin rastro (punto 32) |
| Fecha de inicio futura: vender hoy y entregar un pedido | Rechazado, con el mensaje de inicio futuro |

**b) Eventos.** Sumados por `ventaId` y `cobroId`, Clientes, Anticipos de clientes, ingreso y dinero quedan en cero. Las anulaciones llevan la fecha del día en que se hicieron. La prueba revisa el contenido, no solo los nombres.

| Caso | Qué se comprueba |
|---|---|
| Mixta de Q100.00 con Q30.00, anulada con su turno cerrado | `cobro_anulado`: aplicaciones por Q30.00, a favor Q0.00, medio, destino y `ventaId`. `venta_anulada`: entregada, su régimen, un recibo anulado y ningún pago sin recibo. La `devolucion` no publica asiento |
| Contado de Q100.00 sin recibo | `pagosSinRecibo` por Q100.00 con su destino; `recibosAnulados` vacío |
| Pedido con anticipo de Q40.00, anulado sin entregar | `entregada: false`, sin ingreso que revertir. `cobro_anulado`: sin aplicaciones, a favor Q40.00, `esAnticipo: true` |
| Pedido de Q100.00 con anticipo de Q40.00, entregado cobrando Q60.00 y luego anulado | Dos `cobro_anulado`. El del anticipo: aplicaciones por Q40.00, a favor Q0.00 y `esAnticipo: true` |
| Recibo de «Cobro en caja», sin venta, anulado solo | `cobro_anulado` completo, con `ventaId` nulo |

**c) Anticipo reservado (pedido pendiente con Q40.00)**

- Dominio: `exigirCobroConSaldo` con `reservadoPara` responde `anticipo_reservado`.
- API: aplicarlo a otra deuda, cruzarlo y devolverlo responden `anticipo_reservado`. Anular solo su recibo responde `recibo_de_una_venta`. Siguen Q40.00 a favor.
- Se rechaza también a un usuario que no tiene asignada la caja del pedido.
- Al entregar se aplica a su propio cargo y termina la reserva; si sobra algo, queda libre. Al anular el pedido se devuelve.

**d) Base de datos**

- **Devolución única (`movimientos_de_caja_devolucion_de_recibo_unica`):** la segunda devolución vigente del mismo recibo falla. Pasan dos devoluciones sin enlace y un ingreso de traslado con el mismo enlace. Un pago con dos recibos del mismo grupo se devuelve una sola vez, por el total.
- **`retenciones_de_venta`, venta directa de A con la retención registrada por B:**

| Quién | Ve | Cambia `vigente` | Agrega |
|---|---|---|---|
| A, que vendió | Sí | Sí | Sí, a su nombre |
| B, ya sin la caja directa | No | No | No |
| Un tercer vendedor | No | No | No |
| Otra empresa, aunque vea todas sus cajas | No | No | No |

- El caso de la otra empresa se prueba también en `pagos_de_venta`. Una retención firmada a nombre de otro falla por `firma_propia`.

**e) Venta de Q100.00 entregada el 20 de enero y registrada el 10 de febrero**

- Se registra por la API con `ventas.retrofechar`, no cambiando fechas en la base. La empresa no tiene fecha de inicio, o la tiene antes de esa venta.
- `fecha` y `fecha_de_entrega` son del 20 de enero; `entregada_en`, del 10 de febrero.
- En Cultivos, el ingreso y el costo cuentan en enero, y en febrero son cero.
- Si descarga existencias y enero está cerrado en Inventarios, se rechaza.

**31. Cambios en los documentos y los pasos**

| Dónde | Cambio |
|---|---|
| CXC-6, punto 3 | Agregar: «Tampoco se registra una venta entregada ni un pedido con anticipo de antes del inicio (VCJ-8, punto 27)» |
| §4.5, fecha de la venta | Agregar: «Nunca anterior a la fecha de inicio, salvo un pedido sin anticipo (VCJ-8, punto 27)» |
| §13.3 | `cargoId` en `venta_registrada`; `clienteId` y `cargoId` en `venta_anulada` (punto 29) |
| §24.5, VCJ-8 | El «hecho» incluye los puntos 27, 29 y 30 |
| §24.5, CXC-6d | Suma el punto 28 y esta ayuda en el saldo a favor inicial: «Si es el anticipo de un pedido que falta entregar, tome el pedido al crédito y sin anticipo, y al entregarlo aplíquele este saldo» |
| §24.5, VCJ-9 | Una venta formal sigue también el punto 27. Las facturas del mes de inicio anteriores a esa fecha van solo al libro (LV-I) |
| §24.5, VCJ-12 | Suma la regla sobre `esAnticipo` (punto 29) |
| `docs/PLAN.md`, bitácora | «2026-12-23 — VCJ-8, tercera revisión: no se registran ventas entregadas ni anticipos anteriores a la fecha de inicio; los eventos de venta llevan cliente y cargo; se completan las pruebas de anulación, anticipo reservado y venta directa» |
| `docs/DONDE-QUEDAMOS.md` | CXC-6d suma el punto 28. Sigue en «Obligatorio antes del primer cliente» |

**Cómo quedó programado (2026-12-23):**

- La revisión de la fecha está en `ResolutorDeFecha` (venta) y `RevisorDeEntrega` (entrega), con `FechaAnteriorAlInicio`. Las pantallas no cambian: ya muestran el mensaje del servidor y conservan lo escrito.
- Revisado con `seguridad` (2026-12-23): el superacceso no vende ni entrega. La regla es explícita y va antes de los permisos y de la fecha (punto 32).
- Un pago con dos recibos de un turno cerrado se devuelve en una sola anulación, por el total, con un contramovimiento por el movimiento de cada recibo (así el índice único protege a los dos).

#### VCJ-8: Respuesta del representante del usuario (2026-12-23): el superacceso no vende ni entrega

_Responde el pendiente de «Cómo quedó programado (2026-12-23)». Se comprobó leyendo el código, sin correr pruebas. No se escala: aplica un criterio ya usado y no cambia una decisión del dueño, que puede revisarla y cambiarla. Sigue la numeración de VCJ-8. El punto 32 se hace en este paso, antes de unirlo; el 33 va aparte. No pide migración, permisos ni variables nuevas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `seguridad` | El superacceso no debe registrar ventas, con ninguna forma. El 403 es correcto, pero sale por casualidad: `RegistrarVenta` vuelve a leer los permisos de la cuenta y ahí soporte normalmente no tiene filas. Halló un hueco de gravedad media: soporte sí puede **entregar y cobrar un pedido** de contado, o ya pagado, en una caja con turno, y ahí nace la venta. Pide una regla explícita en los dos casos de uso, con código propio, y pruebas que miren el código del error y el rastro. Se apoya en OWASP (privilegio mínimo) y NIST SP 800-53, AC-5 y AC-6(2) |
| `representante-del-usuario` | Conforme. Se confirmó en el código que `EntregarVenta` no revisa permisos en ese caso. La extensión a todo lo que mueve dinero va en un paso aparte (punto 33) |

**32. El superacceso no registra ventas ni entrega pedidos.**

| Quién | Qué intenta | Resultado |
|---|---|---|
| Superacceso | Registrar una venta o un pedido: cualquier forma, condición, caja y fecha | 403 `superacceso_no_vende`, sin rastro |
| Superacceso | Entregar un pedido, cobre o no | 403 `superacceso_no_vende`; el pedido sigue pendiente |
| Superacceso | Ver ventas y pedidos, y cambiar la configuración | Como hoy |
| Usuario de la empresa | Vender o entregar | Como hoy, según sus permisos |

- **Mensaje:** «Soporte no registra ni entrega ventas: debe hacerlo un usuario de la empresa».
- **Dónde se revisa:** al empezar los dos casos de uso (`antesDeAbrir`), antes de leer permisos, abrir la transacción, buscar la caja, el pedido o la clave de idempotencia, y revisar la fecha. Es una sola función en `aplicacion/apoyo/ventas/` que mira `operador.esSuperacceso`, con un error de la familia `AccesoDenegado`.
- **No depende de los permisos:** se rechaza aunque ese usuario tenga un rol en la cuenta. No cambian `enCuenta` ni `ResolutorDeAcceso`, que usa toda la aplicación.
- **Pantallas:** no cambian. Muestran el mensaje del servidor y conservan lo escrito. Soporte puede seguir abriendo el mostrador para guiar a un cliente.
- **Por qué:** el superacceso no da atajos (punto 20 de la respuesta sobre devoluciones) y Bancos ya responde `superacceso_no_aprueba`. Quien vende responde por el dinero, el número y la mercadería, y soporte no trabaja en la empresa. `core.bitacora_superacceso` anota que entró, no cada venta.
- **Es una regla nueva:** el punto 20 trataba del bloqueo de 30 días y la otra respuesta, de autorizar devoluciones. Ninguno decía si soporte puede registrar ventas.
- **Predeterminado:** se rechaza siempre. **Configurable:** no. La configuración solo la cambia soporte, así que el interruptor quedaría en manos de quien la regla limita. No es una exigencia de ley, sino un control. Quien deba vender usa su propio usuario de la empresa, con sus permisos. Vale para todo rubro y régimen.
- **Riesgo que queda:** soporte administra usuarios, así que podría crear uno en la empresa y vender con él. Esta regla no lo impide; se revisa en el punto 33.

**Pruebas para cerrarlo**

| # | Caso | Qué se comprueba |
|---|---|---|
| 1 | API: soporte vende de contado con fecha 28/11/2026 y con fecha de hoy, en la caja con turno y en la directa. Reemplaza «el superacceso tampoco la registra» y su comentario en `cuentas-por-cobrar-ventas-fecha-de-inicio.api.prueba.ts` | 403, código `superacceso_no_vende` y `rastro()` igual antes y después. La fecha de hoy demuestra que no depende de la fecha |
| 2 | API: soporte toma un pedido sin anticipo | El mismo 403, sin rastro |
| 3 | API: el dueño toma un pedido de contado sin anticipo en una caja con turno abierto, y soporte intenta entregarlo y cobrarlo | El mismo 403; sigue `pendiente` y no hay pago, recibo ni evento nuevo. Después el dueño lo entrega con el mismo cuerpo y pasa. **Se escribe primero:** según el código, hoy falla |
| 4 | API: soporte entrega un pedido ya pagado con el anticipo, sin cobrar | El mismo 403; sigue `pendiente` |
| 5 | Unidad, en `RegistrarVenta` y `EntregarVenta`: operador con `esSuperacceso: true` y un rol de acceso total | Se rechaza igual |

**33. Soporte y lo demás que mueve dinero (paso nuevo SOP-1; no frena VCJ-8).**

- **Criterio para Ventas y cobros:** soporte consulta y configura, pero no registra, entrega, cobra, devuelve, anula, deposita ni abre o cierra turnos. Hoy es desigual: los movimientos de caja le dan 403 por la misma casualidad. En cambio, `seguridad` no vio en el código nada que le impida cobrar, abrir un turno a su nombre o anular una venta del día si otra persona la autoriza.
- **Primero, el inventario:** `seguridad` lista qué puede hacer hoy el superacceso con dinero en cada módulo, incluidas las ventas de Ganadería y de Activos fijos, y propone una sola regla del core en vez de una por caso de uso. Revisa también la carga de saldos iniciales, por si soporte la hace al dar de alta una empresa, y la creación de usuarios.
- **Dos puntos por revisar:** en Bancos, soporte puede autorizar una conciliación que él mismo elaboró (`bancos/dominio/conciliacion.ts`, `autorizar`). En Cuentas por pagar, una decisión acordada dice «Quien registra no autoriza, salvo Propietario y superacceso».
- **Lo que se preguntará al dueño, ya con el inventario:** si cambia esa decisión de Cuentas por pagar. Recomendación: que soporte tampoco autorice ahí. Mientras no responda, Cuentas por pagar queda como está.
- **Cuándo:** antes del primer cliente.

**34. Cambios en los documentos**

| Dónde | Cambio |
|---|---|
| Punto 27, viñeta de `ventas.retrofechar` | «`ventas.retrofechar` no exime; tampoco una segunda persona. El superacceso no registra ni entrega ventas, con ninguna fecha ni forma: se le rechaza antes, con `superacceso_no_vende` (403, punto 32)» |
| Punto 30a, fila «Con `ventas.retrofechar` y con el superacceso» | Se parte en dos: «Con `ventas.retrofechar`: rechazado igual, con `fecha_anterior_al_inicio`» y «Superacceso, con fecha anterior o de hoy, al vender y al entregar: 403 `superacceso_no_vende`, sin rastro (punto 32)» |
| «Cómo quedó programado (2026-12-23)», viñeta del superacceso | «Revisado con `seguridad` (2026-12-23): el superacceso no vende ni entrega. La regla es explícita y va antes de los permisos y de la fecha (punto 32)» |
| §11.1, paso 1 | Agregar: «El superacceso se rechaza aquí, con cualquier forma, y también al entregar un pedido (VCJ-8, punto 32)» |
| §24.5, VCJ-8 | El «hecho» incluye el punto 32 y sus pruebas |
| §24.5, VCJ-9 | Agregar: «La venta formal conserva el rechazo al superacceso, con su prueba (VCJ-8, punto 32)» |
| §24.5, fila nueva SOP-1 | «Soporte solo consulta y configura en lo que mueve dinero (VCJ-8, punto 33): inventario de `seguridad`, regla común del core y pruebas. Antes del primer cliente» |
| `docs/PLAN.md`, bitácora | «2026-12-23 — VCJ-8: el superacceso no registra ventas ni entrega pedidos (`superacceso_no_vende`); SOP-1 revisa lo demás que mueve dinero» |
| `docs/DONDE-QUEDAMOS.md` | SOP-1 se suma a lo obligatorio antes del primer cliente, con la pregunta pendiente sobre Cuentas por pagar |

### 24.6 Cambios exactos a código ya programado

**No cambia ninguna migración ya escrita ni ningún dato.** Libro de ventas solo **suma** una migración nueva (VYC-0L, §24.8-B). Quedan intactos: `0002_lv2` y su snapshot, `0039_cobros_a_clientes`, `DestinoDeDocumentoDeVenta`, `DESTINOS_DE_DOCUMENTO`, `MODULO_CUENTAS_POR_COBRAR`, los conceptos reservados y
`terceros.contratos.ts`. A `core/contratos/cuentas-por-cobrar.contratos.ts` solo se le **suma** una orden. Todo se hace **después de unir la tanda 9**: no hay que reabrir sus ramas. Los números de línea son los de las ramas indicadas.

**A. Nombre visible, en VYC-0** (sin esto, la app pediría «Active Cuentas por cobrar», un módulo que ya no se llama así):

| Archivo | Dónde está | Cambio |
|---|---|---|
| `cliente/src/modulos/bancos/composables/movimientos/origen-y-causa.ts:5` | `main` | `'Ventas y cobros'` |
| `cliente/src/modulos/bancos/composables/notas/marca-de-nota.prueba.ts:28` | `-6`, `-61` | Espera `'Para Ventas y cobros'` |
| `servidor/src/modulos/bancos/dominio/conceptos-reservados.ts:14` | `-6`, `-61` | `'Ventas y cobros'` |
| `servidor/src/modulos/bancos/dominio/asignacion-de-concepto.prueba.ts:145,160` | `-6`, `-61` | Espera `/Ventas y cobros/` |
| `servidor/src/modulos/libro-de-ventas/aplicacion/casos-uso/documentos/bajas-con-el-destino.ts:13` | `-77`, `-111` | `'Ventas y cobros'` |
| `servidor/src/modulos/libro-de-ventas/dominio/destino-del-documento.ts:33,56` | `-77`, `-111` | `DestinoInactivo('Ventas y cobros')` |

**Se quedan como están**, porque describen la función y no el módulo: «no puede ir a Cuentas por cobrar» y «Para ir a Cuentas por cobrar» (`destino-del-documento.ts:29,32`), «saldo inicial en Cuentas por cobrar» (`errores-de-documento.ts:27`), «En cuentas por cobrar»
(`textos-de-documentos.ts:49`) y el valor `cuentas_por_cobrar` de `libro-de-ventas.destino.consumidor_final`.

**B. Libro de ventas con la cartera apagada, en VYC-0** (código de las ramas `-77` y `-111`; rutas bajo `servidor/src/modulos/` salvo donde se indica):

| Archivo | Cambio |
|---|---|
| `core/contratos/cuentas-por-cobrar.contratos.ts` | Suma la orden `cuentas-por-cobrar.admite_documentos_nuevos` → `{ admite: boolean }` |
| `libro-de-ventas/aplicacion/puertos/puertos-de-documentos.ts` | `DestinosDeVenta.admitenNuevos(operador)` |
| `libro-de-ventas/infraestructura/vecinos-en-mediador.ts` | Lo implementa: si el módulo no está activo, `false`; si lo está, manda la orden. **`activos()` no cambia**, porque también protege anular y eliminar |
| `libro-de-ventas/aplicacion/casos-uso/documentos/cargador-de-contexto.ts:59` | Carga `admiteDocumentosNuevos` |
| `libro-de-ventas/dominio/armado-del-documento.ts` (`:66`, `:130`) | Pasa el dato a `resolverDestino` |
| `libro-de-ventas/dominio/destino-del-documento.ts` | `destinoAutomatico` devuelve `null` si no admite. Lo pedido a mano se rechaza con `cartera_apagada`. **`destinoDeLaNota` ya no lanza `DestinoInactivo`**: la nota conserva el destino de su factura (§24.8-A) |
| `libro-de-ventas/aplicacion/casos-uso/documentos/bajas-con-el-destino.ts` | `exigirDestinoActivo` sigue para anular y eliminar, **salvo** la acción «Reflejar anulación de la SAT» (VYC-0L) |
| `libro-de-ventas/pruebas/vecinos-de-ventas-en-memoria.soporte.ts` y `servidor/src/pruebas-api/soporte/escenario-de-ventas.ts` | El doble responde la orden nueva |
| `libro-de-ventas/dominio/destino-del-documento.prueba.ts` | Caso nuevo: cartera apagada, sin destino automático |
| `cliente/src/modulos/libro-de-ventas/composables/documentos/usar-catalogos-del-registro.ts:71` | `conCartera` = módulo activo **y** `sesion.config('cuentas-por-cobrar.funciones.cartera', false)` |

Hasta que exista el módulo, la orden no tiene quien la atienda, pero tampoco se envía: `DESTINOS_DE_DOCUMENTO` solo cuenta módulos activos.

**C. Bancos con la cartera apagada, en VYC-F.** Con el módulo activo, Bancos reserva `cobro_a_cliente`, `cobro_a_cliente_de_activo`, `devolucion_a_cliente` y `cheque_rechazado`. En una empresa con la cartera apagada **nadie los registraría, y tampoco se podrían elegir a mano**: no podría clasificar un cheque devuelto.

| Archivo (ramas `-6`, `-61`) | Cambio |
|---|---|
| `servidor/src/modulos/bancos/infraestructura/modulos-de-origen-en-modulos-activos.ts` | `activos()` deja fuera `cuentas-por-cobrar` si `admite_documentos_nuevos` es falso. **`estaActivo()` pasa a leer directo los módulos de la cuenta**: `RevisorDeCambios` debe seguir avisando al módulo |
| `cliente/src/modulos/bancos/composables/conceptos/opciones-de-concepto.ts` (`liberarReservados`) | Recibe una función que considera el interruptor; sus 6 llamados pasan a usarla. `moduloInactivoQueEspera` **no cambia** |
| Cartera, al encender | Lista toda nota de crédito vigente y sin usar (CXC-1n; antes: «con conceptos reservados», §24.8-Q) |

**Comentario desactualizado** (se corrige al pasar): `vecinos-en-mediador.ts` dice que el destino «es un módulo que depende de este»; desde A-2 no es así.

### 24.7 Preguntas y validaciones
**Para el usuario** (la primera opción es la recomendada). Ninguna frena VYC-E1, VCJ-1 ni VCJ-2:

| # | Pregunta | Opciones | Por qué | Antes de |
|---|---|---|---|---|
| **VU-P1** | Al activar Ventas y cobros en una empresa, ¿qué viene encendido? | a) Crédito, cartera y control de existencias, con **caja apagada**; b) todo encendido; c) todo apagado | Una empresa de servicios empieza a facturar y cobrar sin abrir turnos. Crear una caja **no** enciende la función: el sistema la ofrece a quien tenga el permiso | VYC-F |
| **VU-P2** | Sin caja, ¿se puede registrar un pago **en efectivo**? | a) Sí, con las condiciones de §24.8-E: cuenta «Efectivo por depositar», segunda persona sobre un tope y para devolver, conteo mensual y reporte que no se apaga; b) no: solo banco, tarjeta o cheque | Sin esto, un profesional sin Bancos no podría dar recibo de lo que le pagan en efectivo. Contador y seguridad aceptan la **a** solo con esas condiciones | VCJ-4, CXC-3 |
| **VU-P3** | Si la empresa **sí** controla existencias, ¿se puede vender un bien sin ligarlo a un artículo? | a) No, hay que vincularlo; b) sí, y sale en un reporte | Con b habría una forma simple de sacar ventas del inventario, justo lo que prohíbe §3.8 | VCJ-4i |
| **VU-P4** | ¿Se puede apagar la cartera con **saldos pendientes**? | a) No: primero se cobra, se acredita o, si es incobrable, se castiga; mientras tanto se puede apagar solo el crédito; b) sí, quedando de solo lectura | Con b quedarían deudas sin pantalla para cobrarlas | VYC-F |
| **VU-P5** | Con la cartera apagada, ¿se pueden registrar **facturas a crédito**? | a) Sí, en «Clientes sin auxiliar», con alerta; b) no | El libro no puede rechazar un DTE que ya existe en la SAT | VYC-0L |
| **VU-P6** | ¿Alguna empresa recibe **anticipos por servicios futuros con contrato**? (reabre VC-P26) | a) Sí: se prioriza el flujo de Recibo de Anticipo, tras cotejar el criterio; b) no por ahora: queda solo el aviso | El criterio de la SAT cambia lo que se había validado | CXC-3 |
| **VU-P7** | ¿Se puede apagar el control de existencias **con mercadería en existencia**? | a) Sí, solo con conteo **a la fecha del cambio** y segunda persona; el saldo sigue como inventario periódico; b) no, hasta que la existencia sea cero; c) sí, con conteo al cierre del mes | Con b, la única salida sería dar de baja mercadería que sigue ahí, y eso puede parecer faltante. Seguridad prefería b; el contador acepta a. Con c queda un mes sin respaldo | VYC-F |
| **VU-P8** | ¿Cuánto tiempo se bloquea la autoaprobación después de quitarle el acceso a otro usuario con el permiso? | a) 30 días; b) 90 días; c) no bloquear, solo reportar | Evita que alguien se deje solo en la caja para aprobarse su propia anulación | VCJ-4 |
| **VU-P9** | ¿El límite de crédito es **por empresa** o compartido por toda la cuenta? | a) Por empresa; b) compartido, con saldo consolidado | Hoy el límite es de la cuenta y el saldo de cada empresa: con tres empresas, el cliente podría deber el triple. Con b, además, un usuario de una empresa cambiaría el límite de otra | VYC-E2 |

**Para `contador-guatemala`.** VU-C1, VU-C2 y VU-C3 quedaron **respondidas** (§24.8-D y E). Sigue pendiente el cotejo de §24.8-S. La tabla de liquidaciones de §24.8-B **quedó validada con ajustes** (dictamen del 2026-11-24, incorporado en §24.10); quedan para él las validaciones V-L1 a V-L4 de §24.10.

**Para `seguridad`.** Lo pedido quedó en §24.8-E, K, L, M, N, O y P. El disparador de `preparar_empresa` y el guardia `exigirFuncion` **quedaron revisados** (revisión del 2026-11-24, incorporada en §24.10-S).

### 24.8 Revisión del contador y de seguridad (2026-11-23)

**Esta subsección manda sobre §24.1 a §24.7 y sobre el resto de este documento; §24.10 manda sobre ella.** Se incorporaron todos los hallazgos; seis con un ajuste, explicado en la letra T. Lo fiscal lleva la certeza que dio el contador y lo que falta cotejar está en la letra S. Las preguntas están en §24.7.

**Verificado en código y en la base (solo lectura):** `RepositorioConfiguracionesDrizzle` usa la conexión directa, igual que `ModulosActivosDeLaCuentaEnRegistro`; `grupoConexiones` tiene `max: 10` sin `connectionTimeoutMillis`; `lock_timeout`, `statement_timeout` e `idle_in_transaction_session_timeout` valen 0; `DefinicionModulo` **no tiene** gancho de activación; en la rama `-111`, `destinoDeLaNota` y `avisarAnulacion` lanzan `DestinoInactivo` con el módulo apagado; el check de la letra L se evaluó en PostgreSQL 16.

#### A. Ningún interruptor impide registrar un hecho fiscal

**Regla: Libro de ventas siempre registra lo que ya ocurrió en la SAT.** Reemplaza la viñeta que rechazaba la nota con `cartera_apagada`.

| Situación | Qué pasa en el Libro | Qué pasa en la cartera |
|---|---|---|
| Nota sobre factura con destino, **interruptor** apagado | Se registra con el destino de su factura | `recibir_documento` la acepta como **excepción**. Alerta: «Hay saldo a favor: encienda la cartera para devolverlo o aplicarlo» |
| Nota sobre factura con destino, **módulo** desactivado | Se registra con `destino` y sin `procesado_en_destino_en`: ya no lanza `DestinoInactivo` | Al reactivar, la bandeja «Documentos por recibir» la ingresa. Nada se aplica solo |
| Documento nuevo con cartera apagada | Sin destino, con su liquidación (letra B) | No entra |
| Pedir a mano el destino con la cartera apagada | Se rechaza con `cartera_apagada`: no es un hecho fiscal, es una elección | — |
| DTE anulado en la SAT, módulo activo | Flujo normal, con los avisos | Reglas de §8.8 de cartera |
| DTE anulado en la SAT, **módulo desactivado** | Acción **«Reflejar anulación de la SAT»** | Queda pendiente hasta reactivar |

**«Reflejar anulación de la SAT»** (`libro-de-ventas.documentos.reflejar-anulacion-sat`, auditoría `anular`, recurso permanente): solo si la bandeja trae **ese** DTE como anulado por autorización, y fija `causa_de_anulacion = 'fel_anulada_en_la_sat'` con la fecha de la SAT. Es una de las **dos excepciones a S-21** (la otra, desde el 2026-12-23: anular desde Inventarios el ajuste o la salida especial de una venta anulada, VCJ-4j). No toca venta, cargo ni kardex. Pone `anulacion_pendiente_en_destino_en`. Al reactivar, la bandeja «Anulaciones por resolver» obliga a resolver lo operativo, y mientras tanto ese cargo **no admite cobros** (`cargo_con_anulacion_pendiente`).

#### B. Cómo se liquidó un documento sin destino

«Sin destino» ya no significa contado. Tabla nueva en Libro de ventas (migración aditiva, paso VYC-0L):

**`libro_de_ventas.liquidaciones_de_documento`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `empresa_id` | uuid | no | FK a `core.empresas`; RLS `politicaPorEmpresa()` |
| `documento_id` | uuid | no | FK compuesta `(documento_id, empresa_id)` a `documentos`; `on delete cascade` (solo se elimina con su documento) |
| `clase` | text | no | **Reemplazada en §24.10-L** (lista de cargo y de abono, según el tipo de documento) |
| `monto` | numeric(14,2) | no | `> 0` |
| marcas y autoría | | | Estándar |

Único `(documento_id, clase)`, índice `(empresa_id, clase)`. **Columnas, único e índices definitivos en §24.10-L** (suma `momento`, `cuenta_bancaria_id`, `referencia` y `motivo`).

- **Regla (dominio, con filas bloqueadas):** en un documento de tipo cartera con `destino` nulo, `Σ monto + Σ retenciones registradas en esa transacción = total`. Una retención posterior sobre `por_cobrar_sin_cartera` baja «Clientes sin auxiliar».
- **De una venta:** la arma `RegistrarVenta` desde sus pagos, **con el reparto por medio de §24.10-L4** (cheques y tarjeta ya no son `contado_banco`).
- **Manual o bandeja, con la cartera apagada:** una FCAM o un documento sin confirmar como contado **exige elegir**, con aviso. No hay valor por omisión.
- **Datos existentes:** ninguno en producción. Una fila anterior sin liquidación sale como **«Por clasificar»** en la conciliación y Contabilidad no la asienta hasta clasificarla.

El evento `libro-de-ventas.documento_registrado` suma `liquidacion: [{ clase, montoCentavos }]`. Roles contables nuevos: **`clientes_sin_auxiliar`** (visible en la conciliación) y **`efectivo_por_depositar`**. _(Renombrado `valores_por_depositar`, §24.10-L4.)_

#### C. Retenciones recibidas fuera del cobro de oficina

**Regla única, en venta formal:** `total = Σ pagos + Σ retenciones`, en contado, mixto, caja, `directo` y con la cartera apagada. El débito sigue completo (V-2 y V-7).

- La retención siempre se registra en Libro de ventas (`registrar_retencion_recibida`) y sigue su ciclo de constancia.
- En el recibo va en línea aparte y **nunca como descuento**.
- **Venta de control: se rechaza** (`retencion_en_venta_de_control`): sin DTE no hay retención acreditable.
- **Pago mixto de dos clases:** la retención solo baja cargos fiscales.
- **Pedido con anticipo:** el anticipo entra **por lo recibido**; la retención se registra al facturar, cuando ya hay documento. Si el anticipo ya cubre el total, la retención deja saldo a favor del cliente (§24.10-L8).

Crédito y mixto usan `retenciones_aplicadas`, que exige cargo. El contado no tiene cargo, así que se agrega (VYC-E2):

**`cuentas_por_cobrar.retenciones_de_venta`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id`, `empresa_id` | uuid | no | PK; RLS **por caja**, como `pagos_de_venta` |
| `venta_id`, `caja_id` | uuid | no | FK compuesta `(venta_id, caja_id, empresa_id)` |
| `retencion_recibida_id` | uuid | no | FK compuesta `(retencion_recibida_id, empresa_id)` a `libro_de_ventas.retenciones_recibidas` |
| `monto` | numeric(14,2) | no | `> 0`; copiado |
| `vigente` | boolean | no | `default true` |

Único parcial `(retencion_recibida_id) where vigente`; índice `(venta_id)`. Sin `delete`; `update` solo en `vigente`.

**Añadido del arquitecto:** una retención en caja **baja el efectivo esperado del turno**, así que un cajero podría declarar una retención falsa y quedarse el dinero. Por eso: permiso propio `pagos.registrar-retencion`, y reporte **«Retenciones en caja sin constancia»**, con quién la registró, que no se puede apagar.

#### D. `bien_sin_existencia` es inventario periódico

Respuesta del contador a VU-C1 y VU-C3: «ingreso sin costo y compra en gasto» **no** es aceptable como regla general (NIIF Pymes 13.20; Decreto 10-2012 art. 41; C. de Comercio art. 368).

- **Empresa inscrita:** se permite, con aviso. Las compras van a la cuenta **«Compras»** (no a gasto), y al cierre `costo = inventario inicial + compras − inventario final`, con conteo valuado. Pendiente de cierre: **«Registrar inventario final»**.
- **No inscrita:** sin partida.

**Tabla nueva `cuentas_por_cobrar.inventarios_periodicos`** (VYC-E1): `id`; `empresa_id`; `fecha date not null`; `tipo text not null in ('cambio_de_control', 'cierre')`; `valor numeric(14,2) not null >= 0`; `detalle_archivo_id uuid null` (FK compuesta a `core.archivos`); `contado_por`, `autorizado_por uuid not null` (FK `core.usuarios`); `motivo text not null` (1–500); anulación completa. Único parcial `(empresa_id, fecha, tipo) where estado = 'vigente'`. RLS: empresa. Sin `delete`.

**Apagar `control_de_existencias` con existencias** (une la respuesta del contador con la de seguridad; decisión en **VU-P7**):

1. Exige un **conteo a la fecha del cambio**, valuado. Sin él: `existencias_sin_conteo`.
2. Exige **segunda persona** (letra K).
3. El saldo **sigue como inventario periódico**: sin salida ni baja, porque podría parecer faltante (Ley del IVA art. 3 num. 7).
4. Queda auditado y el reporte «Ventas de bienes sin descarga» no se apaga.

**Al encender Inventarios:** la existencia inicial se carga contra Compras o Costo del ejercicio, **nunca como ingreso**. «Vincular a un artículo» exige `controla_existencias`. «Vender sin control de existencia» pasa a un permiso propio: `productos.vender-sin-control`.

#### E. Cobro `directo` y efectivo sin caja

Une los hallazgos del contador y de seguridad. **Medios que admite `directo`:**

| | Bancos activo | Sin Bancos |
|---|---|---|
| **Caja apagada** | Solo **efectivo** | Efectivo, cheque, transferencia, tarjeta |
| **Caja encendida** | **Ninguno**: se usa la caja, `deposito` o `nota_ligada` (`cobro_directo_no_disponible`) | Cheque, transferencia, tarjeta |

Condiciones, todas obligatorias (VU-P2):

1. **Referencia** obligatoria en todo medio distinto de efectivo (`cobros` check: `forma <> 'directo' or medio = 'efectivo' or referencia is not null`).
2. **Segunda persona sobre un tope:** `cuentas-por-cobrar.cobros.tope_directo` (empresa, por omisión `0`, como `tope_de_gasto`).
3. **Devolver un saldo a favor nacido de un cobro `directo`** exige siempre una segunda persona distinta de quien registró el cobro, sin autoaprobación.
4. **Auditar la creación** del cobro `directo`, con monto, medio, cliente y usuario.
5. **Reporte «Cobrado sin caja ni banco»:** quién cobró, quién vendió, clase (formal o control), devoluciones ligadas y saldo de «Efectivo por depositar». Se pide un **conteo al cierre de mes**.

**Contabilidad (VU-C2):** Debe `efectivo_por_depositar` / Haber Clientes o Ventas. Al depositar: Bancos / `efectivo_por_depositar`, con un **concepto propio** en Bancos que no sea `cobro_a_cliente`, para que no parezca un segundo cobro. _(Renombrado `valores_por_depositar`, §24.10-L4.)_

**Cheque `directo` rechazado, sin Bancos:** se admite el rechazo sin movimiento. El check de §6.3 de cartera pasa a exigir `movimiento_de_rechazo_id` **solo si el cobro tenía `movimiento_id`**.

**Depósito del efectivo directo (decisión del usuario, 2026-12-02; CXC-3d).** El cobro `directo` en efectivo nace **pendiente de
depósito** y se liga al depositarlo. Acción «Depositar efectivo» (`cobros.depositar-efectivo`, solo con Bancos activo): elige uno o
varios recibos directos en efectivo, vigentes y sin depósito, de la empresa y de una misma moneda (hasta 200), y ordena a Bancos la
nota de crédito (`bancos.registrar_nota_de_origen`, origen = el depósito, concepto propio `deposito_de_efectivo_cobrado`, ver abajo). Lo depositado
debe **cuadrar** con la suma de los recibos o llevar la **diferencia** (`depositado − recibos`) con su motivo; la fecha no es futura
ni anterior al recibo más reciente. Datos: `depositos_de_efectivo` (cuenta, movimiento, totales, diferencia, estado y anulación) y
`cobros.deposito_de_efectivo_id` (solo efectivo directo). **Concurrencia:** los recibos se bloquean `for update` en orden de id y
solo se liga el que sigue pendiente. **Anular** (`cobros.anular-deposito-de-efectivo`, con motivo): anula la nota en Bancos con su
inverso y los recibos vuelven a pendientes; todo en la misma transacción y con rastro (`crear` y `anular`, recurso
`cuentas-por-cobrar.depositos-de-efectivo`, auditoría permanente). Bancos no deja corregir, eliminar ni anular la nota de un depósito
vigente. **Reporte «Efectivo sin depositar»** (`reportes-de-cartera.ver`): recibos pendientes con días y tramo (hasta 2, 3 a 7, 8 a 30,
más de 30 días); el saldo de «Valores por depositar» de «Cobrado sin caja ni banco» solo cuenta lo no depositado a la fecha. Sin
Bancos no hay a dónde depositar: el cobro directo en efectivo se conserva (VU-P2) y queda como efectivo por depositar sin acción de
depósito. Pendientes: segunda persona para anular un depósito y que `AnularCobro` rechace un recibo
depositado.

*Correcciones de revisión (2026-12-02).* (1) **Concepto propio de Bancos** `deposito_de_efectivo_cobrado` («Depósito de efectivo
cobrado», crédito, operación «Cobros a clientes»; migración `bancos/0043`, `conceptos-iniciales.ts`, reservado a Ventas y cobros en
`conceptos-reservados.ts`; **no marca** la nota para el módulo): el cobro directo ya acreditó a Clientes contra «Valores por
depositar», y con el concepto `cobro_a_cliente` Contabilidad habría acreditado al cliente dos veces. (2) **Liga histórica**
`depositos_de_efectivo_recibos` (depósito, recibo y monto; solo se agrega; migración `0009`, con relleno de los depósitos vigentes):
`cobros.deposito_de_efectivo_id` solo dice dónde está hoy el recibo y queda nulo al anular, pero el depósito anulado conserva sus
recibos (`recibosDe`, `cobroIds`, la auditoría). El corte de «Efectivo sin depositar» a la fecha `f` cuenta un recibo como depositado
si algún depósito suyo es de `f` o antes y era vigente a `f` o se anuló después de `f` (`fecha_de_anulacion > f`); así el dinero que
Bancos ya tenía entre el depósito y su inverso no se cuenta dos veces. (3) **Pantalla:** la lista de depósitos se pagina y cada
tarjeta lleva a la **ficha del depósito** (`/cuentas-por-cobrar/depositos-de-efectivo/:id`: cuenta donde se depositó, boleta,
diferencia, anulación y los recibos con su enlace; ahí se anula); la ficha del cobro dice «Depositado el <fecha> en <cuenta>» con
enlace al depósito, o «Por depositar».

#### F. Anticipos de servicios (corrige un criterio anterior)

El **Criterio SAT 1-2023** concluye, para servicios futuros (en particular eventos), que el anticipo aún no es remuneración, **no se factura al recibirlo** y se documenta con un DTE «Recibo de Anticipo»; al prestar el servicio se factura y se liquida. Exige contrato, subcuenta por evento y liquidación detallada. **Falta leer el texto oficial** (letra S).

- **Aviso nuevo,** que reemplaza el de §4.5 y §8.3 de cartera. **Reemplazado por el aviso de dos ramas y por régimen de §24.10-F1/F2.**
- **`factura_obligatoria`** (política de la empresa, VCJ-8) sigue rechazando anticipos de **bienes**. En **servicios** queda como aviso hasta cotejar el criterio y el tipo de DTE.
- **VC-P26 se reabre** con este dato (VU-P6).
- **Columnas en `cobros`** (VYC-E2, todas nulas): **reemplazadas en §24.10-F** (`numero_de_dte_de_anticipo` se cambia por la autorización, serie y número del DTE, y se suma `fecha_pactada_de_prestacion`). La liquidación es la aplicación al cargo facturado.

#### G. Regularizar con castigo o ajuste; avisos de castigo

- `RegularizarVentas` **rechaza** un cargo con castigo vigente (`regularizacion_con_castigo`): primero se anula el castigo, con motivo.
- Los **ajustes de diferencia menor se trasladan** igual que las aplicaciones (`ajustes_de_saldo.trasladado_de_id`, autorreferencia nula).
- **Prueba obligatoria ampliada:** saldo igual, a cualquier corte, con cobro, abono, ajuste y castigo.

**Aviso del castigo, según la clase del cargo:**

| Cargo | Aviso |
|---|---|
| Fiscal | El actual (§8.7 de cartera) |
| Control, empresa inscrita | «No lo trate como deducible mientras la venta no esté documentada y declarada; consulte a su contador» |
| Control, no inscrita | «Solo control» |

El mensaje de `cartera_con_saldos` dice: «Cobre, acredite o, si de verdad es incobrable, castigue con su respaldo». Una recuperación con la cartera apagada exige encenderla.

#### H. Servicio de control a crédito (P-4) y regímenes

Partida propuesta por el contador [Opinión profesional], para el régimen con débito. **Rol nuevo: `iva_no_exigible_de_servicios`.**

| Hecho | Debe | Haber |
|---|---|---|
| Prestar a crédito | Clientes (total) | Ingresos (total ÷ 1.12) + IVA no exigible (total ÷ 1.12 × 0.12) |
| Cobrar, en proporción | IVA no exigible | IVA pendiente de documentar |
| Castigar lo no cobrado | IVA no exigible (su parte) + gasto o estimación | Clientes |
| Regularizar | IVA no exigible + IVA pendiente | IVA débito |

**Regímenes:** la regla es **«todo régimen distinto de `general` no separa IVA»**, sin lista cerrada: cubre `primario_pecuario` y `no_afiliado`. El total anual o mensual formal + control se muestra también en primario y pecuario, **como dato para el contador**, sin calcular impuesto sobre lo de control.

#### I. Recibos: anticipos y saldo a favor entre clases

- **Clase del anticipo:** la da la forma del pedido; sin pedido, una **elección obligatoria**.
- **Un recibo de control no paga un DTE, ni al revés,** salvo con un **documento de aplicación** propio, numerado y auditado. El recibo original no se reescribe.

**`cuentas_por_cobrar.cruces_de_saldo`** (VYC-E2): `id`; `empresa_id`; `numero`, `anio_de_numero` (correlativo `cuentas-por-cobrar.cruces`); `cliente_id`; `cobro_id` (FK compuesta `(cobro_id, empresa_id, cliente_id)`); `cargo_id` (igual, a `documentos`); `monto > 0`; `fecha`; `motivo` 1–300; anulación completa. Índices `(cobro_id)`, `(cargo_id)`. RLS: empresa. Sin `delete`. Permiso `cobros.cruzar-clases`. `aplicaciones_de_cobros` suma `cruce_id` (nula, FK compuesta), y un check de dominio exige el cruce si las clases difieren.

**Reportes:** lo cobrado se clasifica **por la clase del cargo aplicado**; lo no aplicado va en la línea **«Saldo a favor por clase de recibo»**.

#### J. Conciliación de la cartera

Se agrega a §15.2 (**corregido en §24.10-L7: son dos conciliaciones separadas**):

```
Saldo de cartera = fiscal + control + saldos iniciales
  contra el mayor de Clientes (si existe Contabilidad)
  y contra «Clientes sin auxiliar»
```

A una fecha de corte, la clase es la del **cargo vivo en ese corte** (§6.4). «Cobrado sin caja ni banco» separa formal y control. Todo total filtrado imprime lo excluido (S-12).

#### K. Interruptores: dónde viven, candado y permisos

**No son variables de configuración.** `PUT` y `DELETE /configuracion/:clave` se saltarían las reglas, el candado y la auditoría, y escribirían fuera de la transacción.

**`cuentas_por_cobrar.funciones_de_empresa`** (VYC-E1)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id` | uuid | no | PK; FK a `core.empresas`, `on delete cascade` (como las demás) |
| `caja`, `credito`, `cartera`, `control_de_existencias` | boolean | no | **Sin default en la tabla**; check `not credito or cartera` |
| marcas y autoría | | | Estándar |

RLS `politicaPorEmpresa()`. **Sin `insert` ni `delete`** para `arrancar_app`; `update` solo en las cuatro columnas y `actualizado_*` (en `RESTRICCIONES_DE_PRIVILEGIOS`, con la prueba ampliada de §24.10-S3, paso VYC-S0).

**Fila siempre presente.** Como no hay gancho de activación, y toda instalación tiene las tablas de todos los módulos (PLAN §3.2):

- **Función de disparador** `cuentas_por_cobrar.preparar_empresa() returns trigger` (sin parámetros; forma exacta en §24.10-S1), `security definer`, `search_path = ''`, SQL estático, `revoke all … from public` y **sin `grant` a nadie**: crea la fila con los valores de VU-P1 y la caja directa, y hace fallar el alta si alguna de las dos no queda.
- Disparador `cuentas_por_cobrar_preparar_empresa`, `after insert on core.empresas for each row`. El relleno de las empresas existentes va en la misma migración `--custom` de VYC-E1 como `insert … select … from core.empresas`, no como llamada a una función.
- **VU-P1 no frena VYC-E1:** la función nace con la opción recomendada (a). Si el usuario elige otra antes de VYC-F, una migración `--custom` reemplaza la función; las filas ya creadas no cambian solas.
- **Si la fila falta, las operaciones de dinero se rechazan** (`funciones_sin_configurar`): nunca se asume un valor.
- **Crear una caja NO enciende la función:** el sistema solo ofrece encenderla a quien tenga el permiso.

**Sesión.** Se agrega a `DefinicionModulo` un campo opcional `valoresDeSesion(contexto)`, de solo lectura, que se une a los valores públicos. Las claves `cuentas-por-cobrar.funciones.*` se siguen leyendo con `sesion.config`, y **el valor por omisión en el cliente pasa a `false`**. La autoridad sigue siendo el servidor.

**Guardia único `exigirFuncion('<funcion>')`.** Como **primera** operación de la transacción: toma `pg_advisory_xact_lock_shared` por empresa y **después** lee la fila **con la transacción en curso**. `CambiarFunciones` toma el exclusivo, relee, valida, escribe y audita en la misma transacción.

| Función | Casos de uso que deben declararla |
|---|---|
| `caja` | Abrir, aceptar, cerrar y **reabrir** turno; movimientos; confirmar traslados y depósitos; vender y anular con turno |
| `credito` | Vender a crédito o mixto |
| `cartera` | Cobros, recibos, aplicaciones, cruces, saldo a favor, devoluciones, ajustes, castigos, recuperaciones, **saldos iniciales**, **regularizar**, **anticipos**, `EntregarVenta` cuando crea cargo. `recibir_documento` la lee con la excepción de la letra A |
| `control_de_existencias` | `RegistrarVenta`, `EntregarVenta` y descargas |

**Prueba nueva:** **reemplazada en §24.10-S2**: la función se declara en el caso de uso (no en la ruta) y la prueba recorre los casos de uso de escritura, los manejadores del mediador, los suscriptores de eventos, la importación y los trabajos programados.

**Conexiones (paso VYC-P, corrección general; el riesgo ya existe en `main`).** Análisis de código, no reproducido bajo carga:

- Definir `connectionTimeoutMillis` en `grupoConexiones`, y `lock_timeout` e `idle_in_transaction_session_timeout` en la transacción. Los valores los fija `programador-backend` con la prueba, cuidando que una importación de 5,000 filas no se corte.
- `ModulosActivosDeLaCuentaEnRegistro` y las **lecturas** de `RepositorioConfiguracionesDrizzle` usan la transacción en curso si la hay. El patrón ya existe: `monedas/infraestructura/persistencia/ejecutor-actual.ts`.
- Prueba con **10 o más transacciones simultáneas** que usen el mediador.

**Permisos y ventanas.** `funciones.configurar` es propio, separado de `controles.configurar`. Apagar **caja** o **existencias** exige segunda persona (§4.8) si hay más de un usuario con ese permiso. Auditoría de Ventas muestra un **historial de ventanas**: cuándo se apagó, quién autorizó y qué se vendió en cada una.

#### L. Llaves entre cobros, movimientos y pagos

Reemplaza la fila de `cobros.referencia_de_caja_id` de §24.4 y **quita** `movimientos_de_caja.cobro_id` y `pagos_de_venta.cobro_id`: **una sola dirección**, de `cobros` hacia el movimiento o el pago. Así no hay referencia circular ni hace falta abrir privilegios.

| Columna en `cobros` | Tipo | Nulo | Regla |
|---|---|---|---|
| `movimiento_de_caja_id` | uuid | sí | FK compuesta `(movimiento_de_caja_id, caja_id, empresa_id, tipo_de_movimiento_de_caja)` a un único nuevo de `movimientos_de_caja (id, caja_id, empresa_id, tipo)` |
| `tipo_de_movimiento_de_caja` | text | sí | Check `= 'abono_de_cartera'`; `(movimiento_de_caja_id is null) = (tipo_de_movimiento_de_caja is null)`. **Sin esto, un cobro podría apuntar a un gasto** |
| `pago_de_venta_id` | uuid | sí | FK compuesta `(pago_de_venta_id, caja_id, empresa_id)` a un único nuevo de `pagos_de_venta (id, caja_id, empresa_id)` |
| `caja_id` | uuid | sí | `(forma = 'caja') = (caja_id is not null)`. Sin esto, las llaves con `MATCH SIMPLE` no se evaluarían |

```sql
check (case when forma = 'caja'
            then num_nonnulls(movimiento_de_caja_id, pago_de_venta_id) = 1
            else num_nonnulls(movimiento_de_caja_id, pago_de_venta_id) = 0 end)
```

- **Un movimiento o pago por recibo.** Un pago de dos clases crea dos movimientos, uno por recibo, unidos por `cobros.grupo_de_pago_id`.
- **Únicos parciales** sobre `movimiento_de_caja_id` y sobre `pago_de_venta_id`, `where estado in ('vigente', 'rechazado')`.
- **Que el monto del cobro sea igual al de su movimiento o pago** lo cuida el dominio, con prueba.
- **Orden de escritura:** primero el movimiento o pago, después el cobro.

**Llaves heredadas (VYC-E2):**

| Columna | Llave |
|---|---|
| `cobros.movimiento_id` | `(movimiento_id, empresa_id)` a `bancos.movimientos` |
| `cobros.movimiento_de_rechazo_id` | `(movimiento_de_rechazo_id, empresa_id)` |
| `documentos.documento_afectado_id` | `(documento_afectado_id, empresa_id, cliente_id)` |
| `ventas.cargo_id` | `(cargo_id, empresa_id, cliente_id)`, con check `cargo_id is null or cliente_id is not null` |
| `documentos.venta_id` | `(venta_id, empresa_id, cliente_id)`, a un único nuevo de `ventas (id, empresa_id, cliente_id)` |

La prueba de llaves entre esquemas suma: toda FK **de este módulo** hacia una tabla con `empresa_id` la incluye.

#### M. Caja directa: anulación y alcance

**Anulación:**

1. Toda venta o cobro directo de **un día anterior** se trata como «turno cerrado» y exige `ventas.anular-turno-cerrado` o `pagos.anular-turno-cerrado`.
2. **Devolución en la directa:** registra medio, referencia y persona, y **no toca ningún turno**. Sale en «Cobrado sin caja ni banco».
3. **«Negocio de una sola persona»** se calcula con los **usuarios activos de la empresa que tengan el permiso**, sin mirar el acceso a la caja. Los cambios de acceso a la directa se auditan.
4. **La autoaprobación se bloquea** si en los últimos **30 días** se quitó acceso a otro usuario con ese permiso (el plazo es **VU-P8**).

`autorizaciones_de_caja.accion` suma `anular_cobro_directo`, `cobro_directo_sobre_tope`, `devolver_saldo_directo`, `apagar_funcion`.

**Alcance:**

- La caja directa la crea `preparar_empresa` (letra K), sin semilla perezosa. El disparador `asignar_al_creador` de `cajas` lleva `when (new.clase = 'con_turno')`.
- Política de `cajas`: se ve con alcance **o** si `clase = 'directa'`. Solo expone un nombre.
- **Ventas directas:** quien tenga la directa asignada o `cajas.ver-todas` las ve todas; **los demás, solo las suyas**. `ventas` usa `vendida_por`; `pagos_de_venta`, `retenciones_de_venta` y `lineas_de_venta` siguen a su venta: se ven y se escriben si se ve la venta, aunque las haya creado otra persona.
- **Prueba de RLS obligatoria** con dos vendedores en la directa.
- `cajas` **no** entra a `RESTRICCIONES_DE_PRIVILEGIOS` (§24.10-S4): lleva `core.proteger_columnas('id', 'empresa_id', 'clase', 'creado_en', 'creado_por')` y un disparador que impide borrar o inactivar la fila `directa`.

#### N. RLS de cartera frente a RLS por caja

1. **Recibo en caja:** ruta propia que resuelve por `pagos_de_venta` o `movimientos_de_caja` bajo la RLS de la caja. Al cajero **no** se le da `cobros.ver`.
2. **Saldo en Mostrador:** respuesta mínima, con límite de solicitudes por usuario. Se audita **al superar el límite**, no en cada lectura.
3. **Saldos, límite y «venta con abonos» se calculan solo con tablas de cartera**, nunca con JOIN a tablas con alcance: si no, el límite de crédito **fallaría abierto**. Prueba con dos cajeros.
4. El esquema Zod de `POST /cobros` **excluye `caja`**, y `directo` exige `cobros.directo` en el caso de uso.

#### O. Límite de crédito

Hoy el límite es por **cuenta** y el saldo por **empresa**: con tres empresas y Q5,000 de límite, un cliente podría deber Q15,000. Recomendación (**VU-P9 = a**), y así se diseña salvo que el usuario diga otra cosa:

**`cuentas_por_cobrar.condiciones_de_credito`** (VYC-E2): `empresa_id`, `cliente_id` (PK compuesta); `cuenta_id` (`default deLaTransaccion.cuenta()`, FK `(empresa_id, cuenta_id)` a `core.empresas`); FK `(cliente_id, cuenta_id)` a `terceros.clientes`; `dias_de_credito smallint null` (0–365); `limite_de_credito numeric(14,2) null` (`> 0`); marcas y autoría. RLS: empresa. Sin `delete`. Índice `(cuenta_id, cliente_id)`.

`condiciones_de_cliente` conserva lo que es de la persona (`es_trabajador` y su autorización). Permiso propio **`condiciones-de-credito.editar`**, distinto de `clientes.editar`, con auditoría `corregir` (antes y después).

#### P. Auditoría permanente

Se suman, en las migraciones `--custom` de VYC-E1 y VYC-E2, con el prefijo `cuentas-por-cobrar.`: `controles`, `funciones`, `autorizaciones`, `documentos`, `devoluciones`, `ajustes`, `cruces`, `inventarios-periodicos`. En Libro, la acción de la letra A. Cada cambio de función guarda **motivo y quién autorizó**. «Vender sin control de existencia» y «Vincular a un artículo» se registran en el recurso `productos`, con una acción que permite agruparlas.

#### Q. Bancos con la cartera apagada

Al **encender** la cartera, se lista toda nota de crédito vigente y sin usar (CXC-1n; CXC-1s), y hay que **revisarlas antes de poder ligarlas**. Prueba: `estaActivo()` y `activos()` difieren con la cartera apagada, y un movimiento histórico sigue protegido.

#### R. Cómo leer los textos anteriores

| Donde dice | Se lee |
|---|---|
| «`cuentas-por-cobrar` activo» como condición de **crédito** (§4.4) | `funciones.credito` |
| Lo mismo para **cartera o anticipo** (§4.5) | `funciones.cartera` |
| `requiere_cuentas_por_cobrar` (§11.2, §14.3) | `cartera_apagada` |
| `cobro_id` en `movimientos_de_caja` y `pagos_de_venta` (§9.0, §9.7, §9.10) | Ya no existe (letra L) |
| `limite_de_credito`, `dias_de_credito` en `condiciones_de_cliente` | `condiciones_de_credito` (letra O) |
| `cuentas-por-cobrar.funciones.*` como variable de configuración | Fila de `funciones_de_empresa` (letra K) |
| `controles.configurar` para cambiar funciones | `funciones.configurar` |

#### S. Por cotejar contra texto oficial

El contador **no pudo leer** el texto oficial (la SAT respondió 403 y no se extrajo el texto de dos PDF). Nada de esto se programa como definitivo sin cotejarlo:

| # | Qué | Antes de |
|---|---|---|
| a | Criterio SAT 1-2023 completo: vigencia y si alcanza a servicios que no son eventos | CXC-3 |
| b | Tipo exacto del DTE «Recibo de Anticipo» en el catálogo FEL y frente a la Res. SAT-DSI-1793-2026 | CXC-3 |
| c | Numeral de incobrables: Prensa Libre cita art. 21 num. 20; La Hora, num. 25 | CXC-8 |
| d | Tope del 3 % de la reserva | CXC-9 |
| e | Ley del IVA arts. 17, 29 y 37, y C. de Comercio art. 368 (tomados de dictámenes previos, certeza M) | VCJ-12 |
| f | Decreto 10-2012 art. 41 (solo por resumen de PwC y referencias académicas) | VCJ-12 |

Fuentes que dio el contador: [Criterio 1-2023, Vesco](https://vescco.tax/blog/criterio-sat-guatemala-1-2023/); [Deloitte, julio 2023](https://www2.deloitte.com/content/dam/Deloitte/cr/Documents/tax/boletin/2023/CA-TaxNews-Julio2023.pdf); [Ley del IVA art. 4, vLex](https://gt.vlex.com/vid/ley-impuesto-valor-agregado-1075701258); [Hecho generador, Vesco](https://vescco.tax/blog/que-es-el-hecho-generador-del-iva/); [Incobrables, Prensa Libre](https://www.prensalibre.com/?p=13214994); [La Hora](https://lahora.gt/?p=85752); [Inventarios, PwC](https://taxsummaries.pwc.com/guatemala/corporate/income-determination); [Código de Comercio, ICNL](https://www.icnl.org/resources/library/codigo-de-comercio).

#### T. Trazabilidad y ajustes

**Hallazgos del contador (C) y de seguridad (S):**

| # | Hallazgo | Queda en | Antes de |
|---|---|---|---|
| C1 | Interruptor frente al hecho fiscal | A | VYC-0 |
| C2 | «Sin destino» cargaba Caja | B (ajustado) | VYC-0, VCJ-12 |
| C3 | Retenciones en contado, caja y directo | C | VYC-E1/E2, VCJ-4, CXC-3 |
| C4 | Costo sin Inventarios | D | VYC-F, VCJ-12 |
| C5 | Cobro `directo` | E | VYC-E2, CXC-3 |
| C6 | Anticipos de servicios | F | CXC-3, VCJ-8 |
| C7 | Regularizar con castigo o ajuste | G | VCJ-9 |
| C8 | Castigos de control | G | CXC-8 |
| C9 | P-4, servicio a crédito | H | VCJ-12 |
| C10 | Anticipo y saldo a favor entre clases | I | CXC-4 |
| C11 | Conciliación de cartera | J | CXC-7, VCJ-9 |
| C12 | Cualquier régimen | H | VCJ-7, VCJ-12 |
| C13 | Textos que quedaron atrás | R | Ya |
| C14 | Lo validado | Sin cambios | — |
| C15 | Lo no verificado | S | Según la tabla |
| C16 | Opinión sobre las preguntas | §24.7 | — |
| S1 | `directo` esquiva el arqueo | E | CXC-3 |
| S2 | Candado y agotamiento del pool | K | VYC-F |
| S3 | Ruta genérica de configuración | K | VYC-E1 |
| S4 | Llaves de cobros | L | VYC-E2 |
| S5 | Anulación en la directa | M | VCJ-4 |
| S6 | Ventana sin control | D, K | VYC-F |
| S7 | Caja directa y alcance | M (ajustado) | VYC-E1, VCJ-2 |
| S8 | RLS de cartera | N | CXC-1, CXC-3, VCJ-8 |
| S9 | Límite de crédito | O | VYC-E2 |
| S10 | Carrera al apagar | K | VYC-F |
| S11 | Auditoría permanente | P | VYC-E1, VYC-E2 |
| S12 | Llaves heredadas | L (ajustado) | VYC-E2 |
| S13 | Bancos con cartera apagada | Q | VYC-F |
| S14 | Valores por omisión | K (ajustado) | VYC-E1 |

**Lo que se ajustó, con su razón** (ninguno se rechazó):

| Hallazgo | Ajuste | Razón |
|---|---|---|
| C2 | Filas por clase, con una cuarta clase `efectivo_por_depositar`, en vez de un valor único | Una venta de contado puede pagarse con dos medios, y el efectivo sin caja (C5) no es Caja ni Banco. _(Renombrado `valores_por_depositar`, §24.10-L4.)_ |
| S4 | El único parcial también cubre `rechazado`, y la llave del movimiento incluye su `tipo` | Con solo `vigente`, un cobro rechazado liberaría su movimiento para otro cobro; sin el tipo, un cobro podría apuntar a un gasto |
| S6 | No se bloquea apagar existencias con stock: se exige conteo y segunda persona (**VU-P7**, decisión del usuario) | Un bloqueo total obligaría a dar de baja la existencia, y el contador advierte que eso puede parecer faltante |
| S7 | El permiso es `cajas.ver-todas` | `ventas.ver-todas` no existe en §14.1 |
| S12 | La verificación de llaves se limita a este módulo | Extenderla a todos podría romper módulos ya aprobados, sin relación con este cambio |
| S14 | La fila se crea con un disparador sobre `core.empresas`, no «al activar el módulo» | `DefinicionModulo` no tiene gancho de activación, y una empresa creada después tampoco lo dispararía. **No hay precedente de un disparador de módulo sobre `core.empresas`**: `seguridad` debe revisarlo en VYC-E1 |

### 24.9 Respuestas del usuario (2026-11-23)

Mandan sobre las preguntas de §24.7.

| # | Respuesta |
|---|---|
| VU-P1 | a) Al activar vienen encendidos crédito, cartera y control de existencias; la caja, apagada |
| VU-P2 | a) Sin caja se acepta efectivo, con «Efectivo por depositar», segunda persona sobre un tope y para devolver, conteo mensual y reporte que no se apaga |
| VU-P3 | «Se puede vender con inventario y servicios»: una venta puede mezclar artículos de inventario y servicios. Confirmado por el usuario: con control de existencias, un bien se liga a su artículo; un servicio no lleva artículo |
| VU-P4 | a) La cartera no se apaga con saldos: primero se cobra, se acredita o se castiga; mientras tanto se puede apagar solo el crédito |
| VU-P5 | a) Con la cartera apagada, la factura a crédito se registra en «Clientes sin auxiliar», con alerta |
| VU-P7 | a) Se puede apagar el control de existencias con mercadería, con conteo a la fecha del cambio y segunda persona; el saldo sigue como inventario periódico |
| VU-P8 | a) 30 días de bloqueo de autoaprobación |
| VU-P9 | a) Límite de crédito por empresa |

**Sin preguntar al usuario:** VU-P6 queda en b) (solo el aviso de anticipos) porque aún no hay clientes; se reabre con el primero que
reciba anticipos por servicios futuros. INV-P14 sigue abierta con la recomendación c), hasta ver la plantilla oficial.

### 24.10 Revisiones del 2026-11-24

**Manda sobre §24.8 y sobre el resto del documento.** Incorpora dos revisiones, sin rechazar ningún hallazgo:

_Actualizado el 2026-11-29 con la verificación de `contador-guatemala` (ajustes A1 a A5, «correcto con ajustes») y con su dictamen de V-L1 a
V-L4 («correcto con ajustes» en los cuatro). Los cambios están en su lugar y resumidos en las letras **A** y **V** al final de esta sección._

- Contador: `docs/modulos/dictamen-ventas-y-cobros-liquidaciones-2026-11-24.md`. Veredicto: «correcto con ajustes». Revisa las liquidaciones de §24.8-B y los anticipos de §24.8-F frente al Criterio SAT 1-2023.
- Seguridad: `docs/modulos/revision-seguridad-preparar-empresa-2026-11-24.md`. Revisa el disparador `preparar_empresa` y el guardia `exigirFuncion`.

Verificado en el código (solo lectura):
- `bancos.cuentas_bancarias` **no tiene** único `(id, empresa_id)`; `bancos.movimientos` sí (`movimientos_id_empresa_unico`).
- Ningún módulo pone hoy una llave hacia `cuentas_bancarias` desde otro esquema.
- `libro-de-ventas` no declara `usaTablasDe`.
- `bancos` no declara `dependeDe` ni `usaTablasDe`, así que no hay ciclo.
- `TIPOS_DE_DOCUMENTO` y `CODIGOS_DTE_DE_LA_FAMILIA` (`libro-de-ventas/dominio/tipos-de-documento.ts`) no traen el recibo de anticipo.
- `seguridad-de-core.prueba.ts` compara el mapa de privilegios **por igualdad** con las tablas de `core`.
- `core.proteger_columnas(...)` existe (`0027`).

#### L. Liquidaciones de documentos sin destino (reemplaza la tabla de §24.8-B)

**L2. Qué se liquida.** La regla `Σ = total` de §24.8-B solo servía para documentos que cargan. Ahora se distinguen dos clases de documento:

| Documento sin destino | Se liquida con | Clases |
|---|---|---|
| **Cargan:** `factura`, `factura_cambiaria`, `factura_pequeno_contribuyente`, `factura_pequeno_contribuyente_electronico`, `factura_contribuyente_agropecuario`, `factura_primario_pecuario`, `nota_de_debito` y **`factura_especial_recibida`** (V-L1, regla propia abajo) | Lo recibido o lo que queda por cobrar | `contado_caja`, `valores_por_depositar`, `contado_banco`, `tarjeta_por_liquidar`, `por_cobrar_sin_cartera` y, si P-L3 lo suma, `compensacion`, `en_especie`, `sin_contraprestacion` |
| **Abonan:** `nota_de_credito`, `nota_de_abono` | Lo devuelto o lo que rebaja | `devuelto_caja` (solo con turno), **`devuelto_valores_por_depositar`** (sin turno; A3 y V-L2), `devuelto_banco`, **`reverso_tarjeta_por_liquidar`** (A3), `rebaja_por_cobrar_sin_cartera` (exige que la factura afectada tenga esa clase y saldo suficiente), `saldo_a_favor_sin_cartera` |
| `recibo` (`RECI`, `RDON`) y el futuro recibo de anticipo | **No se liquidan** | — |

**Factura especial recibida (V-L1).** La emite el comprador, pero para la empresa es una venta (Ley del IVA art. 52): carga, con las mismas
clases. Regla propia, en el dominio y con la fila bloqueada: `Σ liquidaciones + IVA retenido (100 %) + ISR retenido = total`, y las dos
retenciones de `origen = 'factura_especial'` son **obligatorias en la misma transacción** que el registro (`fesp_sin_sus_retenciones`). La
propia FESP es su constancia (`constancias_recibidas.es_el_documento`): nunca quedan esperadas ni tienen ciclo aparte, y V-L3 no se les aplica.
Contabilidad (VCJ-12): el IVA retenido va al rol **`iva_de_factura_especial`**, que se compensa con el IVA del documento y queda en cero (no es
crédito fiscal ni débito; el ingreso es solo la base); el ISR, a **`isr_retenido_definitivo`** (persona individual no inscrita) o, si la empresa
está en el régimen sobre utilidades, a `isr_retenido_por_acreditar`, **por confirmar** (V-1). La anulación la hace el comprador: llega por la
bandeja de recibidos y entra «Por clasificar» (L6), y sus retenciones se anulan con el documento. Sigue el aviso de V-1: una empresa inscrita en el
IVA debe emitir su propia factura.
**Empresa persona jurídica (§25.23, C6):** el art. 52 es para ventas de **personas individuales** que no emiten factura; una sociedad no puede ser
el vendedor de una FESP. Si `tipo_de_persona = 'juridica'` en el régimen vigente de la empresa a la fecha de emisión, el dominio da la
advertencia **`fesp_a_persona_juridica`**, que exige confirmación expresa con motivo y se audita (pregunta **I-16**; la otra opción es rechazar).
Con el régimen sobre utilidades, el ISR va a `isr_retenido_por_acreditar` como **provisional**, con aviso «Consulte con su contador» (V-L6,
certeza B): no es la regla normal.

Por qué: una NCRE sin destino también mueve algo (dinero devuelto, rebaja de una cuenta por cobrar o saldo a favor). Sin clase, Contabilidad no sabe contra qué cuenta asentarla.

**L4. Reparto por medio** (reemplaza la viñeta «De una venta» de §24.8-B):

| Medio | En turno | Sin turno (caja directa, cobro `directo`, registro manual) |
|---|---|---|
| Efectivo | `contado_caja` | `valores_por_depositar` |
| Cheque | `contado_caja`: va en la caja y en el depósito del turno, **contado aparte del efectivo** (A4, §5.2) | `valores_por_depositar` |
| Tarjeta | `tarjeta_por_liquidar` | `tarjeta_por_liquidar` |
| Transferencia o depósito directo | `contado_banco` | `contado_banco` |

Por qué:
- Un cheque contado como banco al vender **se duplica** al depositar el turno.
- La tarjeta se acredita días después y ya sin la comisión, así que el banco nunca muestra el total.
- `efectivo_por_depositar` (§24.8-B y E) **se renombra `valores_por_depositar`**, porque también guarda cheques. La clase y el rol contable cambian de nombre; lo que el usuario aprobó en VU-P2 no cambia. Nombre visible: «Valores por depositar (efectivo y cheques)».
- `tarjeta_por_liquidar` se cierra con la acreditación y la comisión en Bancos (CXC-5t). Hasta entonces, su saldo sale en la conciliación.
- **Cheques en el turno (A4).** Si el depósito del turno lleva cheques y se resta de `efectivo_esperado`, el arqueo da sobrante; si no se resta,
  nada controla el cheque que está en la caja. Por eso §5.2 suma una línea de cheques, el arqueo los cuenta uno por uno y el depósito se separa por
  medio (un movimiento `deposito` por medio; `movimientos_de_caja.medio_id` ya existe). La cuenta contable «Caja» puede incluir cheques sin
  depositar (NIIF para las PYMES, sec. 7), pero el arqueo los separa.
- **Retención que llega después en un contado** (observación del contador): lo recibido va en la clase de contado y la retención esperada en
  `por_cobrar_sin_cartera`, que baja con la «retención posterior». La pantalla lo propone sola cuando lo recibido es menor que el total.

**Depende de P-L2.** Si el usuario elige b), se queda la tabla de §24.8-B.

**L5. Liquidaciones sin dinero** (solo si P-L3 lo suma):
- `compensacion`: el cliente también es proveedor.
- `en_especie`.
- `sin_contraprestacion`: retiros del dueño o socios, autoconsumo, muestras y promoción, y donaciones (Ley del IVA art. 3 núm. 6; base: el
  costo, art. 12; numerales por cotejar). **Las bonificaciones dentro de una venta (un 2x1) no son de esta clase**: son una línea o un descuento
  en la misma factura (V-L4).

Las tres exigen el permiso propio `libro-de-ventas.documentos.liquidar-sin-dinero`. En v1, la compensación lleva `referencia` de texto al documento por pagar, **sin llave**: Libro de ventas no declara `cuentas-por-pagar` y no conviene abrir esa dependencia por un dato de consulta.

**Contra qué cuentas van (V-L4, roles para VCJ-12):**

| Clase | Qué es | Rol contable | Cómo se cierra |
|---|---|---|---|
| `compensacion` | El cliente también es proveedor | Cuentas por pagar del mismo tercero (ya estaba) | Con la referencia al documento por pagar |
| `en_especie` | **Permuta**: cada parte vende (art. 3 núm. 1). El cliente debe facturar, o la empresa emitirle FESP, por lo que entrega | Puente **`permutas_por_liquidar`**. Lo recibido **no** se asienta desde la venta a Inventario o Gasto: se saltaría el Libro de compras y el crédito fiscal | Al registrar en Libro de compras la factura del cliente, que abona el mismo puente, y ligarla aquí (`permutas_ligadas`, abajo). Reporte «Permutas por liquidar» con los saldos abiertos |
| `sin_contraprestacion` | Retiro, autoconsumo, muestras, donación o, si I-13 = a, faltante de inventario | **No es ingreso** (NIIF para las PYMES, sec. 23). Débito según `motivo_sin_contraprestacion`: `retiro_de_propietario` → retiros o cuenta corriente de socios; `autoconsumo` → gasto según su naturaleza; `muestras_y_promocion` → publicidad; `donacion` → donaciones (deducible en ISR solo con los requisitos de la ley, Decreto 10-2012 arts. 21 y 23); `faltante_de_inventario` (I-13 = a) → pérdida. Crédito: IVA débito (el costo no se repite: con Inventarios activo ya lo asentó la salida o el ajuste; CT-INV, 2026-12-22). El IVA débito de autoconsumo, muestras, donación y faltante es gasto (su deducibilidad en el ISR la confirma el contador en VCJ-12). **Muestras y promoción** no tiene numeral propio: fiscalmente es retiro (art. 3 núm. 6) o donación (núm. 9), y la pantalla lo dice. Con Inventarios activo, la pantalla sugiere el costo como base (§25.23, C1) | Se cierra solo |

**Para VCJ-12:** con `sin_contraprestacion`, la contrapartida del documento **no es Ventas**: asentar «Ventas» y además un gasto por el mismo monto
inflaría a la vez ingresos y gastos. Que la base del documento sea el costo lo cuida quien lo emite; el libro no la recalcula (anotado para
`contador-guatemala`).

**Tabla `libro_de_ventas.permutas_ligadas`** (VYC-0L; solo si P-L3 suma `en_especie`). Libro de ventas ya depende de `libro-de-compras`, así que
la llave hacia sus documentos está permitida:

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `empresa_id` | uuid | no | FK a `core.empresas`, `on delete cascade`; RLS `politicaPorEmpresa()` |
| `liquidacion_id` | uuid | no | FK compuesta `(liquidacion_id, empresa_id)` a `liquidaciones_de_documento (id, empresa_id)` (único nuevo), sin cascade. El dominio exige `clase = 'en_especie'` y `momento = 'registro'` |
| `documento_de_compra_id` | uuid | no | FK compuesta `(documento_de_compra_id, empresa_id)` a `libro_de_compras.documentos (id, empresa_id)` (`documentos_id_empresa_unico`, ya existe), sin acción al borrar; índice |
| `monto` | numeric(14,2) | no | `> 0`; `Σ monto vigente ≤ monto de la liquidación` (dominio, con la liquidación bloqueada) y `monto ≤ total de la compra`. Si la compra vale más, el excedente **no** se liga: es deuda en dinero y va por pagar en Libro de compras (§25.23, C2) |
| `estado` + anulación completa | | | `vigente`/`anulada` |
| marcas y autoría | | | Estándar |

Único parcial `(liquidacion_id, documento_de_compra_id) where estado = 'vigente'`. Sin `delete` para `arrancar_app`; `update` solo en las
columnas de anulación y `actualizado_*`. Permiso `libro-de-ventas.documentos.liquidar-sin-dinero`; ligar audita `crear` y desligar, `anular`,
en `libro-de-ventas.documentos` (permanente). **Para el diseño de Libro de compras** (§25.23, C2): la compra de una permuta puede ir **en parte** liquidada por la permuta (lo ligado, que abona
el puente) y **en parte** por pagar (el excedente, deuda real en Cuentas por pagar); nunca «toda sin destino de pago». Si la compra es una FESP
que emite la empresa, sus retenciones se pagan a la SAT en dinero aunque al cliente se le pague en especie (Ley del IVA art. 52). Al desligar
(por ejemplo, porque se anula la venta), la parte ligada de la compra pasa a por pagar: la compra sigue vigente y ahora es deuda en dinero.
Si la compra vale menos, el saldo deudor del puente se cobra en dinero; lo correcto es que la venta lleve `en_especie` solo por lo que se
recibirá y una clase de dinero por la diferencia (L2 ya lo permite). El reporte «Permutas por liquidar» muestra la diferencia en los dos sentidos:
lo que falta recibir y lo que de la compra quedó por pagar.

**Tabla `libro_de_ventas.liquidaciones_de_documento`** (definitiva; entra en VYC-0L, ningún dato existente):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `empresa_id` | uuid | no | FK a `core.empresas`, `on delete cascade`; RLS `politicaPorEmpresa()` |
| `documento_id` | uuid | no | FK compuesta `(documento_id, empresa_id)` a `documentos`, `on delete cascade` |
| `momento` | text | no | `default 'registro'`, `in ('registro', 'anulacion')` (L6) |
| `clase` | text | no | `in` la lista completa de L2 (las de L5 solo si P-L3 las suma) |
| `monto` | numeric(14,2) | no | `> 0` |
| `cuenta_bancaria_id` | uuid | sí | FK compuesta `(cuenta_bancaria_id, empresa_id)` a `bancos.cuentas_bancarias (id, empresa_id)`, sin acción al borrar. Check: `cuenta_bancaria_id is null or clase in ('contado_banco', 'devuelto_banco')` |
| `referencia` | text | sí | 1–100 |
| `motivo_sin_contraprestacion` | text | sí | `in ('retiro_de_propietario', 'autoconsumo', 'muestras_y_promocion', 'donacion')`, más `'faltante_de_inventario'` si I-13 = a (V-L4, lista cerrada; I-5 de §25.19; §25.23, C1). Con el faltante, aviso fijo «Se factura salvo las excepciones del art. 3 núm. 7: perecederos, caso fortuito o fuerza mayor y delitos contra el patrimonio». Check: `(clase = 'sin_contraprestacion') = (motivo_sin_contraprestacion is not null)` |
| `motivo` | text | sí | 1–300, texto libre. Check: no nulo si `clase in ('compensacion', 'en_especie')`; opcional en `sin_contraprestacion` |
| marcas y autoría | | | Estándar |

Restricciones e índices:
- Único `(documento_id, momento, clase, cuenta_bancaria_id) nulls not distinct`. Reemplaza `(documento_id, clase)`, porque una venta puede caer en dos cuentas bancarias.
- Único `(id, empresa_id)`, destino de la llave de `permutas_ligadas`.
- Índice `(empresa_id, clase)`.
- Índice parcial `(cuenta_bancaria_id) where cuenta_bancaria_id is not null`, para la llave.

Reglas de negocio:
- **Bancos activo** (L3): `contado_banco` y `devuelto_banco` exigen la cuenta en el dominio. La cuenta se lee bajo RLS, así que debe ser de la empresa. **Sin Bancos**, la cuenta queda nula y Contabilidad usa el rol nuevo `bancos_por_identificar`.
- **Correspondencia entre clase y tipo de documento** (L2): la cuida el dominio, con la fila del documento bloqueada y una prueba. No va en un check, porque necesitaría el tipo, que vive en `documentos`.
- **Suma, por documento y momento:** en `registro`, `Σ monto + Σ retenciones registradas en esa transacción = total` (en valor absoluto en las notas). En la FESP, las dos retenciones son obligatorias (V-L1).
- **La clase de devolución la elige el dominio, no el usuario** (A3, V-L2): con turno, `devuelto_caja`; sin turno (caja directa, cobro `directo`, registro manual), `devuelto_valores_por_depositar`; un pago con tarjeta que no se ha acreditado, `reverso_tarjeta_por_liquidar`; cheque de la empresa o transferencia, `devuelto_banco` con su cuenta. Si el saldo de «Valores por depositar» o de «Tarjeta por liquidar» quedara negativo: **aviso, no bloqueo** (es un control contable, no una regla de la ley).
- **Privilegios:** sin `update` ni `delete` para `arrancar_app`. Va en `RESTRICCIONES_DE_PRIVILEGIOS` con la opción A de S3. La baja con su documento la hace el `on delete cascade`, y una prueba lo comprueba. Corregir una liquidación es anular el documento: no se edita.

**L3. Llave hacia Bancos.**
- `libro-de-ventas` suma `usaTablasDe: ['bancos']`. Orden del migrador: `bancos` antes de `libro-de-ventas`, sin ciclo.
- Bancos suma, en su propia migración aditiva (paso **VYC-0B**), `unique('cuentas_bancarias_id_empresa_unico').on(id, empresa_id)`, como ya tiene `movimientos`.

Por qué la llave compuesta y no una simple a `id`: una llave simple deja pasar una cuenta de otra empresa si el dominio falla, y §24.8-L ya fijó la regla de llaves compuestas hacia tablas con `empresa_id`.

**L6. Anular un documento sin destino.** Anular escribe filas con `momento = 'anulacion'` y el evento `libro-de-ventas.documento_anulado` las lleva en `liquidacion`. En la anulación, la clase de cada fila es la contraria de la que tenía al registrarse:

| Lo que tenía al registrarse | Al anular |
|---|---|
| `por_cobrar_sin_cartera` | `rebaja_por_cobrar_sin_cartera` por el saldo pendiente (sale solo). **Lo que ya se dio de baja con `ingreso_a_cartera` (L1) no se elige aquí** (A2): ese saldo ya vive en la cartera como cargo de origen `sin_auxiliar`, y el evento `libro-de-ventas.documento_anulado` hace que la cartera anule o rebaje ese cargo; si ya estaba cobrado, deja saldo a favor **en la cartera** (§24.8-I). Regresarlo a «saldo a favor sin cartera» revivía una cuenta puente ya conciliada en cero |
| Contado (`contado_caja`, `valores_por_depositar`, `contado_banco`, `tarjeta_por_liquidar`) | **Se elige** entre devolver (la clase `devuelto_*` o `reverso_tarjeta_por_liquidar` la fija el dominio según el medio y si hubo turno, regla de arriba) y `saldo_a_favor_sin_cartera`, **sin valor por omisión**; con `devuelto_banco`, la cuenta. Si no se elige (anulación desde la bandeja de la SAT, o una FESP que anuló el comprador), el documento queda anulado y su anulación sale **«Por clasificar»** hasta clasificarla; Contabilidad no la asienta |
| Sin dinero (`compensacion`, `en_especie`, `sin_contraprestacion`) | La **misma clase** con `momento = 'anulacion'` (Contabilidad reversa el asiento); no se elige nada. `en_especie` con `permutas_ligadas` vigentes: primero se desligan (`permuta_ligada`). Por confirmar con `contador-guatemala` (V-L5) |
| Una nota (abono) | Las clases de cargo equivalentes |
| Venta de Ventas y cobros | La arma `AnularVenta` desde su devolución |

- Regla: `Σ monto de la anulación = total − Σ retenciones vigentes`, que es lo que se devuelve en dinero (V-L3: correcta). Cuentan todas las retenciones que rebajaron el pago al registrarse, con constancia o esperadas.
- **Las retenciones del documento anulado (V-L3).** Anular la constancia y rectificar le toca **al agente**; la empresa no puede anular la constancia de otro. Por eso, en la misma transacción de la anulación:
  - la retención **esperada** (sin constancia) se anula con el documento;
  - la retención **con constancia** pasa a **`por_anular_por_el_agente`**: sale de las cifras de la declaración, va a la lista que no se apaga **«Retenciones de documentos anulados»** y Contabilidad la lleva al rol puente **`retenciones_por_regularizar`**;
  - si ya se aplicó en un SAT-2237 presentado: aviso «Rectifique el período o decida con su contador», y la diferencia va a `iva_por_rectificar` (V-5; mismo criterio de V-2, ajuste 2). **Lo mismo con el ISR** (§25.23, C7): si la retención es de ISR y ya se aplicó en su declaración, el mismo aviso, y la diferencia va al rol nuevo **`isr_por_rectificar`** (VCJ-12);
  - la FESP queda fuera: sus retenciones mueren con el documento (V-L1).

  Asiento orientativo al anular: Débito Ventas e IVA débito / Crédito Caja, Banco o Valores por depositar por el neto / Crédito Retenciones por
  regularizar por la retención. Cuando el agente anula la constancia: Débito Retenciones por regularizar / Crédito IVA o ISR retenido por acreditar.

**Cambio a `libro_de_ventas.retenciones_recibidas`** (diseño de cartera §5.7; va en la migración de LV-3 si aún no está unido, o en una aditiva
**LV-3b** si ya lo está):

| Qué | Regla |
|---|---|
| `estado` | `in ('vigente', 'por_anular_por_el_agente', 'anulada')`. Transiciones (dominio y prueba): `vigente → anulada` (esperada, o anulación normal); `vigente → por_anular_por_el_agente` (solo con `constancia_id` y al anular su documento); `por_anular_por_el_agente → anulada` (al anotar la anulación de la constancia) |
| `anulacion_del_agente_fecha` | date, nula. La exige el dominio al pasar de `por_anular_por_el_agente` a `anulada` (no va en un check: la anulación normal de una retención con constancia no la lleva). Check: `anulacion_del_agente_fecha is null or estado = 'anulada'` |
| Únicos e índices | El único parcial `(documento_id, regla) where estado = 'vigente'` no cambia. Índice nuevo `(empresa_id, creado_en) where estado = 'por_anular_por_el_agente'`, para la lista. Las cifras de la declaración y del período ya filtran `estado = 'vigente'` |
| Constancia | Caso de uso **«Anotar la anulación de la constancia»** (`libro-de-ventas.retenciones.anular`): pide fecha y, si la hay, la constancia nueva del agente; las retenciones `por_anular_por_el_agente` de esa constancia pasan a `anulada`, y las demás vigentes de la misma constancia quedan **sin constancia** (esperando la nueva) con aviso. Audita `anular` en `libro-de-ventas.retenciones` con la retención antes |
| Cartera | Si la retención ya estaba descontada en un cobro, la cartera la trata al anular el cargo (§24.8-I): igual pasa a `por_anular_por_el_agente`, y lo cobrado en dinero queda como saldo a favor |
- **Permiso:** el de anular (`libro-de-ventas.documentos.anular`). La clasificación posterior de lo «Por clasificar» usa el permiso nuevo `libro-de-ventas.documentos.clasificar-liquidacion`.
- **Auditoría:** la anulación ya se audita. La clasificación posterior se audita con `corregir` en `libro-de-ventas.documentos`, que es recurso permanente.

**L1. Cómo baja «Clientes sin auxiliar» cuando el cliente paga** (P-L1). Diseño de la opción recomendada b), con la tabla nueva **`libro_de_ventas.bajas_sin_cartera`**. Entra en la migración de VYC-0L y no la escribe nadie hasta CXC-1s.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `empresa_id` | uuid | no | FK a `core.empresas`, `on delete cascade`; RLS `politicaPorEmpresa()` |
| `documento_id` | uuid | no | FK compuesta `(documento_id, empresa_id)` a `documentos`, **sin cascade** (un documento con bajas no se elimina) |
| `forma` | text | no | `in ('ingreso_a_cartera')`. Si P-L1 suma a), se agrega `'cobro_sin_auxiliar'` con `movimiento_id` |
| `monto` | numeric(14,2) | no | `> 0` |
| `fecha` | date | no | |
| `referencia_en_destino_id` | uuid | sí | Id del cargo o del saldo a favor en la cartera, **sin llave** (como `retenciones_recibidas.cobro_id`: Libro de ventas no depende de la cartera) |
| `estado`, `anulado_en`, `anulado_por`, `motivo_de_anulacion` | | | Anulación completa, como en las demás tablas del módulo |
| marcas y autoría | | | Estándar |

- Único parcial `(documento_id) where forma = 'ingreso_a_cartera' and estado = 'vigente'`; índice `(empresa_id, documento_id)`.
- Sin `delete` para `arrancar_app`; `update` solo en las columnas de anulación y en `actualizado_*`.
- **Saldo de «Clientes sin auxiliar» por documento** (se calcula, no se guarda): `por_cobrar_sin_cartera − retenciones posteriores − rebajas de notas − rebaja al anular − bajas vigentes`. El saldo a favor sin cartera se calcula igual, con sus propias filas.

**Paso CXC-1s** (al encender la cartera):
- La bandeja **«Por cobrar sin cartera»** pregunta a Libro de ventas por el mediador (`libro-de-ventas.por_cobrar_sin_cartera`).
- Cada documento con saldo entra como cargo con `documentos.origen = 'sin_auxiliar'`. Ese valor se suma al check de origen de la cartera en VYC-E2, porque la tabla aún no existe. El cargo es por el saldo, no por el total. Cada `saldo_a_favor_sin_cartera` entra como saldo a favor.
- Después, la orden `libro-de-ventas.dar_baja_sin_cartera` escribe la baja en la misma transacción.
- Es **la única excepción a R-1**: ya hay una liquidación que respalda el cargo.
- Contabilidad: Clientes / Clientes sin auxiliar.
- Permiso nuevo: `cuentas-por-cobrar.documentos.ingresar-sin-auxiliar`, con auditoría `crear` en `cuentas-por-cobrar.documentos`, que es recurso permanente.

**L7. Dos conciliaciones** (reemplaza el bloque de §24.8-J):

```
1. Cartera = fiscal + control + saldos iniciales + ingresados sin auxiliar (A5)   contra el mayor de Clientes
2. Clientes sin auxiliar = Σ saldos por documento (L1)                              contra el mayor de «Clientes sin auxiliar»
```

«Ingresados sin auxiliar» son los cargos de origen `sin_auxiliar` que entran con CXC-1s: sin ellos, la fórmula 1 no cuadra.

La segunda sale con detalle por cliente y documento, y sirve de **auxiliar mínimo**. Es un reporte nuevo de Libro de ventas, **«Clientes sin auxiliar»** (sección Reportes: imprime y exporta), con los permisos `libro-de-ventas.clientes-sin-auxiliar.ver` y `.exportar`.

**L8.** La viñeta «Pedido con anticipo» de §24.8-C ya quedó corregida: el anticipo entra por lo recibido y la retención nace con la factura.

**Excel.** Si Libro de ventas importa documentos, cada fila de un documento que carga y va sin destino lleva:
- la columna **«Liquidación»**, con una sola clase;
- **«Cuenta bancaria»**, por su nombre.

Un documento con varias clases o sin dinero se registra en el formulario. La exportación saca una fila por liquidación.

#### F. Anticipos de servicios (corrige §24.8-F; queda en CXC-3)

VU-P6 sigue en b): solo el aviso, sin flujo de Recibo de Anticipo. Aun así, en servicios el aviso deja registrar un anticipo sin factura. Por eso lo que sigue entra igual en CXC-3:

| # | Cambio | Razón |
|---|---|---|
| F1 | **Aviso de dos ramas.** *Eventos* (comidas y bebidas, salones, mobiliario, congresos): «Si su servicio es de eventos y tiene contrato, el anticipo puede documentarse con Recibo de Anticipo en vez de factura (Criterio SAT 1-2023)». *Otros servicios:* «La ley pide factura al recibir la remuneración (Ley del IVA art. 34). El Criterio 1-2023 solo trata eventos. Consulte a su contador antes de no facturar» | El criterio trata eventos. Extenderlo a otros servicios es doctrina, no criterio de la SAT |
| F2 | La rama de eventos **solo se ofrece si el régimen del mes es `general`** (dato de `libro-de-compras.datos_fiscales_de_empresa`, ya declarado en `usaTablasDe`). En los demás regímenes, solo la rama de «otros servicios» | El recibo de anticipo es del Régimen General |
| F3 | `cobros.fecha_pactada_de_prestacion` y reporte **«Anticipos con servicio vencido sin factura»** (Reportes de cartera; no se puede apagar) | Es el abuso que persigue la SAT: un anticipo ya prestado y sin factura |
| F4 | En v1, `referencia_de_contrato` de texto más la fecha pactada (**P-L4**). El catálogo de contratos queda para cuando se reabra VU-P6 | VU-P6 = b, y no hay clientes con anticipos |
| F5 | El DTE se guarda por su **autorización, serie y número**, no como texto libre | Sin la autorización no se puede cotejar con la SAT |
| F6 | Al cancelar un anticipo que el contrato retiene como penalidad, o al cobrar una multa: aviso «Se factura» | Las multas pactadas sí se facturan (certeza B) |
| F7 | El recibo de anticipo **nunca entra al libro como venta, ni crea débito ni cargo** | Hoy `documentos.tipo` no tiene ese tipo, y la bandeja podría registrarlo con destino |
| F8 | Del lado de compras, un recibo de anticipo recibido **no da crédito fiscal** | Queda anotado para Libro de compras, fuera de estos pasos |

Lo que la bandeja hace con un recibo de anticipo (F7):
- **Mientras no se confirme el código (S-b):** lo muestra como «Fuera del libro: recibo de anticipo», **sin registrarlo**. `RANT` no va en ningún check.
- **Al confirmarse**, una migración de Libro de ventas suma la familia `recibo_de_anticipo`, con estos checks:
  - `(tipo in ('recibo', 'recibo_de_anticipo')) = (not muestra_en_reportes_sat)`, que reemplaza `documentos_recibo_fuera_de_los_reportes`;
  - `tipo <> 'recibo_de_anticipo' or destino is null`;
  - el recibo de anticipo sin liquidación (L2).
- Con la cartera encendida, se propone ligarlo al cobro de anticipo por `autorizacion_fel_de_anticipo`.

**Columnas de anticipo en `cuentas_por_cobrar.cobros`** (VYC-E2; reemplaza la viñeta de §24.8-F):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `naturaleza_de_anticipo` | text | sí | `in ('bien', 'servicio')` |
| `referencia_de_contrato` | text | sí | 1–100 |
| `fecha_pactada_de_prestacion` | date | sí | |
| `autorizacion_fel_de_anticipo` | uuid | sí | |
| `serie_de_anticipo` | text | sí | 1–30 |
| `numero_de_anticipo` | text | sí | 1–30 |

Checks:
- `num_nulls(autorizacion_fel_de_anticipo, serie_de_anticipo, numero_de_anticipo) in (0, 3)`;
- `autorizacion_fel_de_anticipo is null or naturaleza_de_anticipo = 'servicio'`;
- `naturaleza_de_anticipo <> 'servicio' or fecha_pactada_de_prestacion is not null` (A1): la fecha pactada es obligatoria en **todo** anticipo de servicio, con recibo o sin él. Con VU-P6 = b, el caso más común y más riesgoso es el anticipo de servicio sin factura ni recibo, y sin la fecha no saldría en «Anticipos con servicio vencido sin factura».

Índices:
- Único parcial `(empresa_id, autorizacion_fel_de_anticipo) where autorizacion_fel_de_anticipo is not null and estado in ('vigente', 'rechazado')`.
- Índice parcial `(empresa_id, fecha_pactada_de_prestacion) where naturaleza_de_anticipo = 'servicio'`, para el reporte de F3.

`numero_de_dte_de_anticipo` **desaparece**. No hay datos que convertir: la tabla nace en VYC-E2.

#### S. Disparador `preparar_empresa` y guardia `exigirFuncion` (corrige §24.8-K y M)

**S1. Forma del disparador** (H-1, H-2, H-5, H-10 y H-11). Va en la migración `--custom` de VYC-E1:

```sql
create function cuentas_por_cobrar.preparar_empresa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- No depende de app.empresa_id: en RegistrarEmpresa sigue siendo la del operador y en el alta de cuenta no existe.
  insert into cuentas_por_cobrar.funciones_de_empresa (empresa_id, caja, credito, cartera, control_de_existencias)
  values (new.id, false, true, true, true)
  on conflict (empresa_id) do nothing;
  insert into cuentas_por_cobrar.cajas (empresa_id, nombre, clase)
  values (new.id, 'Venta directa', 'directa')
  on conflict (empresa_id) where clase = 'directa' do nothing;
  perform 1 from cuentas_por_cobrar.funciones_de_empresa where empresa_id = new.id;
  if not found then raise exception 'preparar_empresa: falta la fila de funciones'; end if;
  perform 1 from cuentas_por_cobrar.cajas where empresa_id = new.id and clase = 'directa';
  if not found then raise exception 'preparar_empresa: falta la caja directa'; end if;
  return null;
end $$;
revoke all on function cuentas_por_cobrar.preparar_empresa() from public;
create trigger cuentas_por_cobrar_preparar_empresa after insert on core.empresas
  for each row execute function cuentas_por_cobrar.preparar_empresa();
```

Reglas de la función:
- **SQL estático:** sin `execute`, `format` ni `tg_argv`, todo con el esquema escrito y usando solo `new.id`.
- **Sin `grant` a nadie.** Una función de disparador no se puede llamar fuera de un disparador, así que no queda nada que invocar entre cuentas. Precedente: `0014`.
- El prefijo del nombre fija el orden alfabético entre disparadores.
- El `on conflict` apunta a su único: si apuntara a cualquiera, un choque de nombre dejaría la empresa sin caja directa sin que nadie se entere.
- Los valores fijos cumplen los checks (`credito → cartera`).
- `creado_por` sale de `app.usuario_id`: es soporte en el alta de cuenta, y nulo en la siembra con `bdPropietario`.

El relleno de las empresas existentes va en la misma migración como `insert … select … from core.empresas … on conflict … do nothing`, **no** como llamada a una función.

Pruebas obligatorias en VYC-E1:
1. El alta de cuenta y `RegistrarEmpresa` (formulario y Excel, también en ensayo) crean exactamente una fila de funciones y una caja directa, con el `creado_por` esperado.
2. Un error del disparador sale como fallo inesperado (500), **nunca** como `DatoInvalido` con el nombre de una restricción.
3. `arrancar_app` no tiene `execute` sobre la función.

Aviso para `pruebas-qa` y `programador-backend` (H-11): toda empresa sembrada ya trae su caja directa, así que las pruebas que cuentan cajas la descuentan.

**S2. Guardia `exigirFuncion` en el caso de uso** (H-8 y H-9; reemplaza la «prueba nueva» de §24.8-K):
- Cada caso de uso de escritura declara su función, o una exención con razón, en un metadato que la unidad de trabajo ejecuta **primero**. La ruta no la declara.
- La prueba recorre:
  - el registro de casos de uso de escritura del módulo;
  - los manejadores del mediador (`recibir_documento`, con la exención de §24.8-A, `bancos.movimiento_por_cambiar` y las órdenes nuevas de L1);
  - los suscriptores del bus de eventos;
  - las importaciones de `rutasDeIntercambio` (saldos iniciales);
  - los trabajos programados.
- Falla si alguno no declara nada. Sigue **fallando cerrado**: sin fila visible, `funciones_sin_configurar`.
- El guardia afirma que es la primera consulta de la transacción. Un comentario prohíbe subir el aislamiento de `READ COMMITTED` sin revisar esto.
- Prueba con dos conexiones: A apaga el crédito y espera; B vende a crédito y recibe `credito_no_disponible`.
- **Decisión de la unión (2026-12-03):** la declaración tiene un tercer tipo, `segunLaOperacion('razón')`, para lo que depende de la operación y no de una función fija: la venta y su anulación, `recibir_documento` (§24.8-A) y la anulación por aviso. No van como `exento` ni como `requiere` fijo; toman el candado compartido antes de leer las funciones y el caso de uso exige la que corresponde. `declaracion-de-funciones.prueba.ts` acepta los tres tipos. Crear, editar y eliminar cajas, y sus accesos, son `exento` (catálogo de configuración, §24.8-K y VU-P1: crear una caja no enciende la función).

**S3. Mapa de privilegios con tablas de módulo** (H-3; paso **VYC-S0**, antes de VYC-E1). Se adopta la **opción A**. Es una decisión técnica: la confirma el coordinador y no va al usuario.
- `RESTRICCIONES_DE_PRIVILEGIOS` acepta claves `<esquema>.<tabla>` de módulos.
- La prueba compara por igualdad **solo** las claves `core.*`. Para las demás, verifica que la tabla exista y que sus privilegios reales (`role_table_grants`, `column_privileges`) sean los del mapa.
- Se actualizan `CLAUDE.md` («toda tabla nueva de `core` se clasifica ahí; una de módulo puede clasificarse») y `docs/ARQUITECTURA.md`.

Entradas que nacen con esta adenda:

| Tabla | Paso | Sobra | `update` solo en |
|---|---|---|---|
| `cuentas_por_cobrar.funciones_de_empresa` | VYC-E1 | `insert`, `delete` | `caja`, `credito`, `cartera`, `control_de_existencias`, `actualizado_en`, `actualizado_por` |
| `libro_de_ventas.liquidaciones_de_documento` | VYC-0L | `update`, `delete` | — |
| `libro_de_ventas.bajas_sin_cartera` | VYC-0L | `delete` | `estado`, `anulado_en`, `anulado_por`, `motivo_de_anulacion`, `actualizado_en`, `actualizado_por` |

Por qué A y no B: con la opción B (políticas por comando), un `delete` devuelve cero filas en silencio y una inserción rechazada sale como 404. Con A, el error se ve como 500 y la regla vive en un solo lugar.

**S4. `cajas`** (H-4): sale del mapa y lleva `core.proteger_columnas('id', 'empresa_id', 'clase', 'creado_en', 'creado_por')`, más el disparador que impide borrar o inactivar la fila `directa`. Así no hay que enumerar las columnas editables cada vez que se agregue una.

**S5. Otros (H-6, H-7, H-12 y H-13):**

| # | Cambio | Paso |
|---|---|---|
| H-6 | `valoresDeSesion(contexto)` corre dentro de `UnidadDeTrabajo.ejecutar` con la empresa activa ya validada. **Prohibido** crear una función `definer` con parámetro de empresa para esto. Prueba: con A activa, la sesión no ve los valores de B | VYC-F |
| H-7 | En `CambiarFunciones`, `set local lock_timeout` corto (o `pg_try_advisory_xact_lock` con un reintento acotado) antes del exclusivo, y el error esperado nuevo `funciones_ocupadas` («Hay operaciones en curso; intente de nuevo»). Clave: `hashtextextended('cuentas-por-cobrar.funciones:' \|\| current_setting('app.empresa_id', true), 0)`. El valor lo fija `programador-backend` con la prueba de VYC-P | VYC-F |
| H-12 | En el procedimiento de respaldo de `infra/`: una restauración solo de datos usa `--disable-triggers` como dueño | VYC-E1 (documento) |
| H-13 | Prueba de inventario: toda función con `prosecdef` tiene `search_path` en `proconfig`, no tiene `execute` para `PUBLIC` y su lista de `grant` está declarada | VYC-S0 (hizo solo la de tablas). **Hecha en Núcleo R-6 (2026-12-23):** `inventario-de-funciones.prueba.ts` |

#### Pasos (resumen de lo que cambia en §24.5)

| Paso | Cambio |
|---|---|
| **VYC-0B** (nuevo) | Bancos: único `(id, empresa_id)` en `cuentas_bancarias`. Sin dependencias |
| **VYC-S0** (nuevo) | Mapa de privilegios con tablas de módulo y su prueba (S3), y la prueba de funciones `definer` (H-13). Sin dependencias; va antes de VYC-E1 y de VYC-0L |
| VYC-0L | Suma L1 a L8 (las dos tablas, `usaTablasDe: ['bancos']`, anulación, reporte «Clientes sin auxiliar» y permisos). Depende además de VYC-0B y VYC-S0. Espera P-L2 y P-L3 |
| VYC-E1 | Forma S1, `cajas` según S4 y pruebas de S1. Depende además de VYC-S0 |
| VYC-E2 | Columnas de anticipo (F) y `documentos.origen` con `'sin_auxiliar'` (L1) |
| VYC-F | S2, H-6 y H-7 |
| **CXC-1s** (nuevo) | Bandeja «Por cobrar sin cartera». Espera P-L1 |
| CXC-3 | F1 a F7. Espera P-L4 y el cotejo de S-a y S-b |
| VCJ-4 y VCJ-8 | Reparto por medio de L4 al armar la liquidación de una venta; cheques del turno de A4 (línea de §5.2, conteo por cheque, depósito por medio) |
| VYC-0L (amplía, 2026-11-29) | FESP que carga (V-L1), clases de A3, anulación de A2 y de las sin dinero, `motivo_sin_contraprestacion`, `permutas_ligadas` y los dos reportes de V |
| **LV-3b** (nuevo, o dentro de LV-3 si no está unido) | `retenciones_recibidas.estado` con `por_anular_por_el_agente`, su columna, su índice y «Anotar la anulación de la constancia» (V-L3). **De CXC-1s:** al anular un documento ingresado, la retención con constancia pasa a «por anular por el agente», lo cobrado queda a favor y se quita el rechazo provisional |
| VCJ-12 | Roles `iva_de_factura_especial`, `isr_retenido_definitivo`, `retenciones_por_regularizar`, `permutas_por_liquidar`, `isr_por_rectificar` (C7) y la contrapartida de `sin_contraprestacion` según el motivo |

Orden sugerido de commits: VYC-S0 → VYC-0B → VYC-0L → VYC-E1 → VYC-E2 → VYC-F → CXC-1s. VYC-S0 y VYC-0B pueden ir en paralelo.

#### Preguntas para el usuario (la primera opción es la recomendada)

| # | Pregunta | Opciones | Recomendación y razón | Antes de |
|---|---|---|---|---|
| **P-L1** | Con la cartera apagada, ¿cómo deja de deberse una factura a crédito cuando el cliente paga? | a) Al encender la cartera, una bandeja la ingresa con su saldo; mientras tanto sigue en «Clientes sin auxiliar»; b) además, registrar el cobro en Bancos con un concepto propio, sin encender la cartera | **a)** Es el caso raro de VU-P5 y no exige otro concepto reservado en Bancos. La b) se puede sumar después, sin rehacer nada (la tabla ya tiene `forma`) | CXC-1s |
| **P-L2** | ¿Cheques y tarjeta se separan de «banco» al vender? | a) Sí: cheques y efectivo sin turno en «Valores por depositar», y tarjeta en «Tarjeta por liquidar»; b) dejarlos como banco | **a)** Con b), el cheque se cuenta dos veces al depositar el turno y la tarjeta nunca cuadra con el banco | VYC-0L |
| **P-L3** | ¿Se pueden registrar ventas que se pagan **sin dinero**? | a) Las tres: compensación con lo que se le debe al cliente, pago en especie y retiros o regalos facturados; b) solo compensación; c) ninguna por ahora | **a)** En el campo son frecuentes. Sin ellas, el usuario elegiría «caja» y aparecería un faltante | VYC-0L |
| **P-L4** | Anticipos por servicios: ¿se lleva un catálogo de contratos o basta una referencia? | a) Referencia de texto con fecha pactada, por ahora; b) catálogo de contratos con adjunto | **a)** Coincide con VU-P6 = b: no hay clientes con anticipos. El catálogo entra al reabrir VU-P6 | CXC-3 |
| **P-S1** | ¿Está bien que **toda** empresa tenga una caja «Venta directa» y su fila de funciones, aunque su cuenta nunca active Ventas y cobros? | a) Sí: no se ve sin el módulo y garantiza que nunca falte; b) no: crearla al activar el módulo | **a)** Con b) haría falta un gancho de activación que no existe, y una empresa creada después quedaría sin la caja. Ninguna de las alternativas revisadas lo resuelve | VYC-E1 (nace con a) |

**Sin preguntar al usuario:** H-3 se resuelve con la opción A (S3, decisión técnica del coordinador). El tiempo de espera de H-7 lo fija `programador-backend` («pocos segundos»).

#### Para `contador-guatemala`

| # | Qué validar | Antes de | Estado |
|---|---|---|---|
| V-L1 | Si la FESP se liquida como documento que carga, y contra qué cuenta va la retención | VYC-0L | **Respondida** (2026-11-29): carga, retenciones obligatorias en el mismo registro, IVA en `iva_de_factura_especial` con saldo cero, ISR según el régimen (el del régimen sobre utilidades sigue por confirmar, V-1) |
| V-L2 | Devolución en efectivo desde la caja directa | VYC-0L | **Respondida** (A3 y dictamen): `devuelto_valores_por_depositar`, elegida por el dominio |
| V-L3 | Anular un documento con retención recibida | VYC-0L | **Respondida:** la regla de la suma está bien; la retención con constancia pasa a `por_anular_por_el_agente` |
| V-L4 | Cuentas de `en_especie` y `sin_contraprestacion` | VCJ-12 | **Respondida:** puente `permutas_por_liquidar`; sin contraprestación no es ingreso, cargo según el motivo |
| **V-L5** (nueva) | Que la anulación de una liquidación sin dinero use la misma clase con `momento = 'anulacion'`, y que la base del documento de un retiro sea el costo | VYC-0L | **Respondida** (§25.23): correcto; la base de costo de un retiro (art. 12) sigue en certeza M hasta cotejar el texto |
| **V-L6** (nueva) | Con el régimen sobre utilidades, si el ISR retenido en una FESP es `isr_retenido_por_acreditar` | VCJ-12 | **Opinión, certeza B** (§25.23, C6): una empresa inscrita en el ISR no debería recibir FESP; si pasa, `isr_retenido_por_acreditar` como provisional, con aviso de consultar. No es regla normal |

Límite que declaró el contador: no pudo leer el texto vigente del Acuerdo de Directorio SAT 13-2018 ni la Documentación Técnica FEL; los numerales
de los artículos 3 y 12 de la Ley del IVA quedan en certeza M y se cotejan antes de programar VYC-0L.

#### A. Ajustes de la verificación de §24.10 (`contador-guatemala`, 2026-11-29)

Veredicto: **correcto con ajustes**. §24.10 recoge L1 a L8, F1 a F8, S-a, S-b y P-L1 a P-L4 sin cambiar su sentido. Los cinco ajustes ya están en
su lugar:

| # | Gravedad | Qué cambia | Dónde | Paso |
|---|---|---|---|---|
| A1 | Media | La fecha pactada es obligatoria en **todo** anticipo de servicio, con recibo o sin él | Checks de `cobros` (F) | VYC-E2 (bloquea CXC-3) |
| A2 | Media | Lo dado de baja con `ingreso_a_cartera` no se elige al anular: lo resuelve la cartera con el evento | L6 | VYC-0L |
| A3 | Media | Clases `devuelto_valores_por_depositar` y `reverso_tarjeta_por_liquidar`; la clase de devolución la fija el dominio | L2, L6 | VYC-0L |
| A4 | Media | Cheques del turno: línea propia en §5.2, conteo por cheque en el arqueo, depósito separado por medio | L4, §5.2, §9.6, §9.10 (y `cobros` con medio cheque: número y banco, VYC-E2) | VYC-E1 (columnas), VCJ-4 y VCJ-8 (reglas) |
| A5 | Baja | Fórmula 1 de L7 con los ingresados sin auxiliar; notas del nombre viejo `efectivo_por_depositar` en §24.8 | L7, §24.8 | VYC-0L (reporte) |

#### V. Dictamen de V-L1 a V-L4 (`contador-guatemala`, 2026-11-29)

Veredicto: **correcto con ajustes** en los cuatro. Resumen de lo que entró:

| # | Qué entró | Dónde |
|---|---|---|
| V-L1 | FESP en «Cargan»; regla `Σ liquidaciones + IVA retenido + ISR retenido = total` con retenciones obligatorias (`fesp_sin_sus_retenciones`); roles `iva_de_factura_especial` (saldo cero), `isr_retenido_definitivo` / `isr_retenido_por_acreditar`; anulación por la bandeja, «Por clasificar» | L2 |
| V-L2 | `devuelto_valores_por_depositar`, elegida por el dominio; saldo negativo, solo aviso | L2, L6 |
| V-L3 | Estado `por_anular_por_el_agente`, rol `retenciones_por_regularizar`, lista «Retenciones de documentos anulados», mes declarado con `iva_por_rectificar` | L6, cambio a `retenciones_recibidas` |
| V-L4 | Puente `permutas_por_liquidar` y tabla `permutas_ligadas`; `motivo_sin_contraprestacion` con cuatro valores; sin contraprestación no es ingreso (VCJ-12 cambia la contrapartida); las bonificaciones dentro de una venta salen de la clase | L5, tabla de liquidaciones |

**Errores nuevos** (código propio, familias del core): `fesp_sin_sus_retenciones` (`ReglaDeNegocioInfringida`), `permuta_ligada` (al anular una
liquidación `en_especie` con compras ligadas), `liquidacion_no_es_permuta` (`DatoInvalido`, al ligar).
**Permisos:** ninguno nuevo. «Anotar la anulación de la constancia» usa `libro-de-ventas.retenciones.anular`, que ya existe. Ligar
permutas usa `libro-de-ventas.documentos.liquidar-sin-dinero`. Reportes nuevos de Libro de ventas (sección Reportes, imprimen y exportan, no se
apagan): «Retenciones de documentos anulados» y «Permutas por liquidar», con `libro-de-ventas.clientes-sin-auxiliar.ver` y `.exportar` (mismo
público que el otro reporte de conciliación).

#### Z. Decisiones del usuario del 2026-12-02 sobre apagar funciones (corrigen §24.8-K y §24.3)

1. **Cheques también cuentan al apagar la caja.** La revisión «caja con valores sin retirar» mira el último arqueo de cierre de cada caja:
   `efectivo_contado > 0` **o** `cheques_contados > 0` (§24.10-A4: los cheques se quedan en la caja y se cuentan aparte). Error
   `caja_con_efectivo_sin_retirar`, con el mensaje «…cerraron con efectivo o cheques. Deposítelos o retírelos antes de apagar la caja».
2. **Segunda persona: sin ventana de tiempo.** Se quita el plazo de 30 días de la contraseña puesta por otro. `CrearUsuario` deja la contraseña
   inicial en la auditoría como `cambiar_contrasena` (recurso `core.usuarios`, con su autor, nunca el hash). La regla mira el **último** cambio
   de contraseña: si lo hizo otra persona (el administrador al crearlo o al reiniciarla), ese usuario no autoriza con su credencial hasta que
   la cambie él mismo; sigue contando como «otra persona», así que tampoco hay autoaprobación. Lo de «usuario creado hace poco» y «permiso
   recién dado» conserva su ventana de días (§24.8-M.4). Los usuarios anteriores a este cambio no tienen el registro inicial: se les aplica la
   ventana de creación como antes.
3. **Apagar la caja o el control de existencias exige ver todas las cajas.** Se deja como está: quien configura sin `cajas.ver-todas` recibe
   `requiere_ver_todas_las_cajas` (`ReglaDeNegocioInfringida`), porque con la seguridad por caja la revisión vería cero filas y fallaría abierta.
4. **Un segundo conteo periódico el mismo día reemplaza al anterior.** El conteo vigente del día y tipo se anula (estado `anulada`, motivo
   «Reemplazado por un conteo posterior del mismo día») en la misma transacción, con `auditoria.registrar` (`cuentas-por-cobrar.inventarios-periodicos`,
   acción `anular`, con el conteo como estaba) y vale el nuevo. Ya no hay error de unicidad genérico.

5. **La función Caja exige el módulo Bancos (VYC-F2).** Encender la caja en una cuenta sin Bancos activo se rechaza con `caja_sin_bancos`
   (`RevisorAlEncender`, dentro de `CambiarFunciones`, con el candado tomado). **Bancos no se desactiva** mientras alguna empresa de la
   cuenta tenga la caja encendida: `ModuloEnUso` con el número de empresas. Mecanismo: `DefinicionModulo.impedimentosAlDesactivar`
   (la clave es el módulo a desactivar; solo se consulta con el módulo que lo declara activo) y, en Ventas y cobros, la función
   `security definer` `cuentas_por_cobrar.empresas_con_caja_encendida(cuenta)` (migración `0007`), que devuelve solo un conteo. Fiar,
   crédito y cartera siguen sin Bancos. En la pantalla de Funciones el interruptor de la caja queda deshabilitado, con la explicación, si
   Bancos no está activo (una caja ya encendida de antes sí se puede apagar).
   **Caminos «sin Bancos» que se quitan:** con Bancos activo, `ConfirmarMovimiento` rechaza un **depósito** con
   `deposito_se_confirma_en_bancos`: ya no lo confirma una segunda persona sin la nota de Bancos (solo se puede rechazar); se confirmará al
   ligar la nota de Bancos (VCJ-10, programado el 2026-12-08: ver más abajo). **Datos existentes:** una empresa con la caja encendida antes de esta decisión en
   una cuenta sin Bancos conserva su caja y sigue confirmando depósitos con segunda persona (no se rompe nada ni se apaga sola); el cobro
   `directo` sin Bancos con la caja encendida sigue admitiendo cheque, transferencia y tarjeta por la misma razón. Esos dos caminos solo
   existen para esos datos y se pueden retirar cuando no quede ninguno.
   **Depósito en tránsito hasta VCJ-10:** con Bancos activo la pantalla de la caja no ofrece «Confirmar depósito» (solo «Aceptar traslado» en los
   traslados) y explica que el depósito se confirmará en Bancos. El depósito queda en tránsito hasta VCJ-10 (impide apagar la caja,
   `caja_con_efectivo_en_transito`); «Rechazar» sirve solo si el dinero no llegó al banco, porque devuelve el monto a la caja como ingreso.
   **VCJ-10 (2026-12-08): el depósito de turno se confirma con Bancos.** `ConfirmarMovimiento` (permiso `movimientos.confirmar`, otra persona
   salvo en un negocio de una sola) recibe, con Bancos activo, **una de dos cosas**: `cuentaBancariaId` (con `fecha` y `referencia`
   opcionales; se registra la nota de crédito con `bancos.registrar_nota_de_origen`, origen = el movimiento de caja, concepto
   `deposito_de_efectivo_cobrado`, y la fecha por omisión es hoy) o `movimientoDeBancoId` (se liga una nota que ya existe). Las dos juntas:
   `datos_de_bancos_contradictorios`; ninguna: `deposito_se_confirma_en_bancos`. La nota existente debe ser un **crédito vigente del mismo
   monto, sin origen en otro documento (ni transferencia, inverso o saldo inicial) y que ningún otro depósito de caja, cobro o depósito de
   efectivo use** (`nota_de_bancos_no_sirve` con el motivo). El depósito guarda `movimiento_de_banco_id` (columna que ya existía) y la
   migración `0011_vcj_10_nota_de_bancos_unica` la vuelve **única** (una nota confirma a lo más un depósito; cierra la carrera). La nota
   que confirmó un depósito **no se anula, elimina ni corrige desde Bancos** (`bancos.movimiento_por_cambiar` → `movimiento_de_un_deposito_de_caja`).
   Nuevo `GET /cuentas-por-cobrar/movimientos/:id/notas-para-confirmar` (`movimientos.confirmar`): las notas candidatas (hasta 50). Sin Bancos
   (caja encendida desde antes) todo sigue como estaba: confirma otra persona, sin nota; pedir datos de Bancos da `bancos_no_disponible`.
   Pantalla de Caja: «Confirmar depósito» abre una ventana con las dos opciones (cuenta, fecha y boleta, o elegir la nota).
   **El servidor hace cumplir la regla (corrección):** `AbrirTurno`, `RegistrarMovimiento` y `ConfirmarMovimiento` exigen la función `caja`
   encendida de la empresa (`exigirCajaEncendida`, `caja_no_disponible`; puerto `FuncionesDeEmpresa.cajaEncendida`). Como `caja` solo se
   enciende con Bancos, una cuenta nueva sin Bancos no abre turnos, no deposita ni confirma; la confirmación sin Bancos queda solo para la caja
   encendida desde antes de la decisión. No se bloquean crear cajas (catálogo sin dinero) ni rechazar o anular. Migrar el resto de casos de uso
   a `CasoDeUsoConFuncion` sigue pendiente (`declaracion-de-funciones.prueba.ts` ya fallaba antes).

## 25. Numeración por resoluciones y serie FEL al certificar (2026-11-29)

_Pedido del usuario (2026-11-25): «sobre las series y números, sería bueno que se hicieran digamos resoluciones pero solo cuando no son facturas
FEL; si son FEL no mostrarlas hasta que se certifique se podrá ver». Aclaración del mismo día: «ojo, la verdad no debería tener rango ni vigencia,
solo es para control»._

Base fiscal: el dictamen de `contador-guatemala` del 2026-11-25, **«correcto con ajustes»**, que manda en lo fiscal. Esta sección manda sobre §3,
§4.6, §6.3, §9.3, §9.8, §12, §14 y §15 donde se contradigan, y respeta §24 (clave `cuentas-por-cobrar`, esquema `cuentas_por_cobrar`, funciones por
empresa, caja directa). **Ninguna tabla de Ventas y cobros existe todavía** (VYC-E1 no empezó; verificado contra `integracion` `e13e045c`). Por eso
nada de esto convierte datos ni reescribe migraciones. La única migración nueva es una `--custom` pequeña de core (§25.11).

### 25.0 La propuesta en una página

- **Documentos sin FEL** (ventas de control, recibos de pago y recibos de cobro): se numeran con una **numeración de control**. El nombre visible
  depende de NC-P1: el contador desaconseja «resolución», porque en Guatemala es el acto con que la SAT autoriza documentos. Cada numeración tiene
  **prefijo, correlativo, a qué documento o forma aplica, la caja (opcional) y si está activa**. **No tiene rango del/al, vigencia ni avisos de
  agotamiento o vencimiento**, como pidió el usuario. No es una resolución de la SAT y no debe parecerlo.
- El correlativo sigue en **`core.correlativos`** (sin huecos, con bloqueo de fila hasta el fin de la transacción). Su clave es
  `cuentas-por-cobrar.numeraciones.<id>`: una por numeración, no por forma. Desde NUM-0 la base impide borrar o bajar un correlativo (§25.11).
- **Documentos FEL:** no llevan serie ni número propios. Hasta que el certificador los asigne (o se transcriban, mientras no exista
  `facturacion-fel`), la venta se ve como **«Pendiente de certificar»** con su **«Ref. interna»**. Los datos del DTE viven en una **tabla propia,
  `certificaciones_fel`** (§25.17, pedido del usuario del 2026-11-29); la venta solo apunta a su certificación, y **la base impide** que una venta
  certificada no la tenga o que una pendiente la tenga. Arrancar **no genera** una representación gráfica de un DTE.
- **Libro de ventas no cambia:** las ventas de control nunca entran en él. Los documentos de papel siguen siendo facturas que la SAT autorizó: se
  escriben a mano y Arrancar no los imprime (§25.8).
- **Las salvaguardas del contador se mantienen:** leyenda fija, prohibición de imprimir la palabra «serie», `motivo_de_control` y el reporte de
  ventas de control que no se apaga (§3.8, §4.6). Se agregan dos: el rechazo de prefijos que imiten documentos de la SAT y el **reporte de
  continuidad**.

### 25.1 Qué se numera con una numeración de control y qué no

| Documento | Numeración | Clave en `core.correlativos` | Antes |
|---|---|---|---|
| Venta de control (comprobante, nota de venta, ticket, comprobante de pedido) | **De control**, por forma (y, si se quiere, por caja) | `cuentas-por-cobrar.numeraciones.<id>` | `ventas-y-caja.formas.<id>` |
| Recibo de pago (abono a comprobantes de control, §6.3) | **De control** | `cuentas-por-cobrar.numeraciones.<id>` | `cuentas-por-cobrar.recibos-de-pago` |
| Recibo de cobro (abono a documentos fiscales, VC-P12) | **De control**: el recibo no es documento tributario | `cuentas-por-cobrar.numeraciones.<id>` | `cuentas-por-cobrar.cobros` |
| Venta formal (FEL) | **Ninguna**: solo una referencia interna (NC-P7) | `cuentas-por-cobrar.ventas-formales` | El correlativo de su forma |
| Cobros `saldo_inicial` y `cuenta_de_apertura` (no se entregan a nadie) | Ninguna | `cuentas-por-cobrar.cobros-internos` | `cuentas-por-cobrar.cobros` |
| Turnos, movimientos de caja, arqueos, regularizaciones, devoluciones, castigos | Ninguna: son registros internos y no tienen pantalla de numeración (NC-P5) | Las suyas | Sin cambio |

**[decisión del arquitecto]** Solo llevan numeración de control los documentos **que se entregan a un tercero**. Los internos no la necesitan, y
sumarlos llenaría la pantalla de filas que nadie va a configurar.

### 25.2 Tabla `cuentas_por_cobrar.numeraciones_de_control`

Como toda tabla de §9, lleva `empresa_id` (FK a `core.empresas`, on delete cascade), `politicaPorEmpresa()`, `...marcasDeTiempo` y `...autoria`.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK. Únicos `(id, empresa_id)`, `(id, empresa_id, forma_id)` y `(id, empresa_id, documento)`, destinos de las llaves de §25.3 |
| `nombre` | text | no | 1–80; único `(empresa_id, nombre normalizado)` |
| `documento` | text | no | `in ('venta', 'recibo_de_pago', 'recibo_de_cobro')` |
| `forma_id` | uuid | sí | Check `(documento = 'venta') = (forma_id is not null)` |
| `clase_de_forma` | text | sí | Checks `clase_de_forma = 'control'` y `(forma_id is null) = (clase_de_forma is null)`. FK compuesta `(forma_id, empresa_id, clase_de_forma)` → `formas_de_venta (id, empresa_id, clase)` (único ya previsto en §9.0), `no action`. Índice `(forma_id)` |
| `caja_id` | uuid | sí | FK compuesta `(caja_id, empresa_id)` → `cajas`, `no action`. Nulo = todas las cajas y también sin caja. Índice parcial `where caja_id is not null` |
| `prefijo` | text | no | Check `^[A-Z0-9]{2,6}$` (SEG-NC2 a; sin guion: lo pone el formato). Único `(empresa_id, prefijo)` **entre todas las numeraciones, activas o no y de cualquier documento**: así un número impreso nunca se repite en la empresa. Lista prohibida en §25.6 |
| `activa` | boolean | no | `default true` |

**Una sola activa por destino:** el único parcial `numeraciones_una_activa`, **`nulls not distinct`** (PostgreSQL 15+), sobre
`(empresa_id, documento, forma_id, caja_id) where activa`. Pueden convivir la numeración general de una forma (`caja_id` nulo) y una por caja: en esa
caja **gana la propia** (§25.4). Índice `(empresa_id, activa)`.

**Lo que no lleva, a propósito:** rango, vigencia, fecha o número de resolución, avisos ni número inicial. Si NC-P4 aprueba el número inicial, se
escribe directo en `core.correlativos` (§25.11) para no guardarlo en dos lugares.

**RLS solo por empresa, sin alcance por caja.** **[decisión del arquitecto]** La regla «la de la caja; si no hay, la general» decide por la ausencia
de una fila. Si la RLS ocultara la numeración de una caja, la venta usaría la general sin avisar. Es el mismo error de S-05 que evitó §3.3. Por eso la
tabla se ve completa en toda la empresa, como `formas_por_caja`.

**Privilegios (§9.0, `RESTRICCIONES_DE_PRIVILEGIOS`):** `update` solo en `nombre`, `activa`, `prefijo` y `caja_id` (más `actualizado_*`). `documento`,
`forma_id` y `clase_de_forma` **no se actualizan nunca**. `delete` sí se permite: las llaves de ventas y cobros (`no action`) impiden borrar una
numeración con documentos, y los documentos no tienen `delete`.

**«Tiene documentos» no depende de la RLS del usuario (revisión de `seguridad`, H1).** `ventas` y `cobros` tienen RLS por caja (S-15) y, en la
caja directa, por `vendida_por` (§24.8-M). Si el caso de uso contara los documentos con la RLS del usuario, quien no ve la caja B vería «0
documentos» en una numeración usada en B, y podría cambiarle el prefijo (otro número impreso repetido), fijarle el inicio (un hueco o una
numeración inservible) o cambiarle la caja. Eliminar ya está protegido, porque la llave foránea ignora la RLS; las demás acciones no. Por eso:

- Función `cuentas_por_cobrar.numeracion_en_uso(p_id uuid) returns boolean`, `security definer`, `search_path = ''`, nombres calificados, sin
  `execute` para `public` y con `execute` solo para `arrancar_app`. Devuelve **solo el booleano**: si existe una venta o un cobro con ese
  `numeracion_id` **en la empresa de `app.empresa_id`** (la función filtra por ella; un id de otra empresa da `false` y no revela nada). Va en la
  migración `--custom` de VYC-E2 (`0003`), porque necesita `cobros`.
- Se llama **bajo el `for update`** de la numeración, después de bloquearla. Así ninguna venta en curso queda fuera del conteo: la venta tiene
  el `for share` hasta su `commit`.
- **Se descarta** usar como prueba de uso la fila de `core.correlativos`: `fijarProximo` (NC-P4) crea esa fila antes del primer documento, y
  entonces «tiene fila» no significa «tiene documentos».
- Prueba obligatoria: un usuario sin acceso a la caja B no puede cambiar el prefijo ni la caja, ni fijar el inicio, de una numeración cuyas
  ventas están solo en B (`numeracion_en_uso`).

**Semillas:**

| Cuándo | Qué se crea | Dónde |
|---|---|---|
| Al crear una forma de control | Su numeración general, con el prefijo que se escribe en el mismo formulario | `CrearForma`, en la misma transacción |
| Al crear la empresa | «Recibos de cobro» (`RC`) y «Recibos de pago» (`RP`), generales | `cuentas_por_cobrar.preparar_empresa` (§24.8-K), idempotente, con el relleno de las empresas existentes |

No hay semilla perezosa: dos primeros recibos simultáneos chocarían en el único parcial y uno de los dos fallaría.

**`preparar_empresa` y la semilla (revisión de `seguridad`, H14):** sin `execute` para `public` **ni para `arrancar_app`**. Ajuste del arquitecto a la propuesta: lo
que dice `seguridad` (PostgreSQL exige `EXECUTE` sobre la función del disparador solo a quien crea el disparador) vale para la **función del
disparador**, no para otra que esta llame: una llamada interna se revisa con los privilegios de quien la ejecuta. Por eso la función del disparador
(`returns trigger`) es ella misma `security definer`, con `search_path = ''`, y toma el `empresa_id` de `new.id`, nunca de un parámetro. La versión
con `uuid` queda solo para el relleno de empresas existentes, que corre en la migración como propietario, y tampoco tiene `execute` para la app. La
semilla usa `on conflict do nothing` **sin destino**, para cubrir los tres únicos (`prefijo`, `nombre` y `numeraciones_una_activa`) y que la alta de
una empresa nunca falle por una semilla repetida. Prueba: `arrancar_app` recibe `42501` al llamar `preparar_empresa`.

### 25.3 Cambios a tablas ya diseñadas

| Tabla (sección) | Cambio |
|---|---|
| `formas_de_venta` (§9.3) | **Se quita `prefijo`**, que pasa a la numeración, y la frase del correlativo `ventas-y-caja.formas.<id>` |
| `ventas` (§9.8) | `numeracion_id` uuid **nulo**, con FK compuesta `(numeracion_id, empresa_id, forma_id)` → `numeraciones_de_control (id, empresa_id, forma_id)`: **la base impide** numerar con la numeración de otra forma. Índice `(numeracion_id)` |
| `ventas` | Check `(clase = 'control') = (numeracion_id is not null)` |
| `ventas` | `numero_impreso` text nulo, 1–30: la **foto** del número tal como se imprimió (`CV-000123` o `CV-2026-000123`). Check `(numeracion_id is null) = (numero_impreso is null)`. Cambiar después el prefijo no altera el pasado (§3.6) |
| `ventas` | `numero` y `anio_de_numero` siguen sin nulos. El único `(empresa_id, forma_id, anio_de_numero, numero)` se reemplaza por dos parciales: `(empresa_id, numeracion_id, anio_de_numero, numero) where numeracion_id is not null` (el que pidió el contador) y `(empresa_id, anio_de_numero, numero) where numeracion_id is null` (la referencia interna de las formales) |
| `ventas` | Índice para buscar: `(empresa_id, numero_impreso) where numero_impreso is not null`. La búsqueda por serie, número o autorización del DTE va por `certificaciones_fel` (§25.17) |
| `ventas` | `certificacion_id` y sus checks, en lugar de las columnas del DTE (§25.17.5) |
| `ventas` y `cobros` (H12 de `seguridad`) | `numero_impreso` atado al número en la base: check `numero_impreso ~ '^[A-Z0-9]{2,6}-([0-9]{4}-)?[0-9]{6,}$'`, y check `right(numero_impreso, greatest(6, length(numero::text))) = lpad(numero::text, greatest(6, length(numero::text)), '0')` (se usa `greatest` porque `lpad` corta un número de más de 6 dígitos). Con `anio_de_numero <> 0`, check `numero_impreso like '%-' \|\| anio_de_numero \|\| '-%'`. Sigue fuera de la lista de `update`. La reimpresión usa siempre `numero_impreso`, nunca el prefijo ni el reinicio anual de hoy |
| `ventas` (H9 de `seguridad`) | Sin columna nueva: la referencia interna de una venta formal sigue en `numero`, pero **el DTO y las plantillas** la entregan en un campo propio, `referenciaInterna`, y en una venta formal no entregan `numero` ni `numeroImpreso`. Así ninguna plantilla puede imprimirla como número de documento. Se descarta una columna `referencia_interna`, que guardaría el mismo dato dos veces |
| `cobros` (§12, §24.8-L) | `numeracion_id` uuid nulo, y `documento_de_recibo` text **generada** (`case clase_de_recibo when 'cobro' then 'recibo_de_cobro' else 'recibo_de_pago' end stored`). FK compuesta `(numeracion_id, empresa_id, documento_de_recibo)` → `numeraciones_de_control (id, empresa_id, documento)`: un recibo de pago nunca toma el número de la numeración de cobro |
| `cobros` | Check `(forma in ('saldo_inicial', 'cuenta_de_apertura')) = (numeracion_id is null)`; `numero_impreso`, con el mismo check que en ventas |
| `cobros` | El único `(empresa_id, clase_de_recibo, anio_de_numero, numero)` se reemplaza por `(empresa_id, numeracion_id, anio_de_numero, numero) where numeracion_id is not null` y `(empresa_id, anio_de_numero, numero) where numeracion_id is null` |

Que la caja de la numeración sea la del documento (o nula) lo valida el dominio, porque una llave no puede expresar «igual o nula». Prueba
obligatoria: con una numeración de la caja A, una venta en la caja B se rechaza con `numeracion_de_otra_caja`.

**Pasar a formal una forma de control sin ventas** (§3.4 lo permite): la llave con `clase_de_forma` lo impediría mientras la forma tenga numeración.
Por eso el caso de uso **elimina sus numeraciones sin uso** en la misma transacción, con auditoría. Lo mismo hace al eliminar una forma sin ventas.

### 25.4 Asignar el número: sin huecos y con varias cajas a la vez

**Qué numeración usa un documento.** Dentro de la unidad de trabajo:

```sql
select id, prefijo from cuentas_por_cobrar.numeraciones_de_control
 where documento = $1 and forma_id is not distinct from $2 and activa
   and (caja_id = $3 or caja_id is null)
 order by caja_id nulls last
 limit 1
   for share;
```

Si no hay fila, el error es `numeracion_no_disponible` («La forma X no tiene numeración activa para esta caja»). El `for share` choca con el
`for update` de editar, inactivar o reemplazar. Así, **ninguna venta toma número de una numeración que se está inactivando**, y ningún cambio de
prefijo se cruza con una venta en curso.

**Volver a elegir después del bloqueo (revisión de `seguridad`, H3).** En READ COMMITTED, una fila que se bloqueó y cambió después de la foto de
la sentencia **no se devuelve** si ya no cumple el `where`, y una fila nueva no se ve en esa misma sentencia. Si alguien «reemplaza» la
numeración de la caja B mientras se vende en B, la venta esperaría a la vieja, la descartaría al despertar, no vería la nueva y **caería sin
avisar en la general**: el mismo error de S-05 por otro camino. Por eso la elección es **bloquear y volver a elegir**:

1. La consulta de arriba, con `for share`.
2. La misma consulta otra vez, en una **sentencia nueva** (foto nueva), también con `for share`.
3. Si las dos devuelven el mismo `id`, esa es la numeración. Si difieren, o la primera no devolvió nada y la segunda sí, se repite el par **una
   vez**. Si siguen sin coincidir: `numeracion_cambiada` (409, «La numeración cambió mientras se guardaba; intente de nuevo»). Si las dos no
   devuelven nada: `numeracion_no_disponible`.

Se descarta la otra opción de `seguridad` (bloquear primero una fila padre, la forma o la caja): los recibos no siempre tienen caja, y obligaría a
Formas y Cajas a bloquearse en cada edición de una numeración. Prueba de concurrencia obligatoria: «Reemplazar» la numeración de la caja B a la
vez que se vende en B; la venta toma la nueva o falla con `numeracion_cambiada`, nunca la general.

**Sin huecos.** `Correlativos.siguiente(clave, fecha)` no cambia: el `insert … on conflict do update … returning` deja la fila bloqueada hasta el
`commit`, y si la venta se deshace, el número también. Así funciona ya en Bancos, Caja chica y Activos fijos.

**Varias cajas al mismo tiempo (dictamen §4).**

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **A. Una numeración compartida** | Todas las cajas toman de la general | Una sola serie, fácil de explicar | Las ventas de todas las cajas esperan su turno en la misma fila de `core.correlativos`, y los números de las cajas se intercalan |
| **B. Una por caja** | Cada caja tiene su prefijo | Las cajas no se esperan entre sí, y cada caja cuadra con su serie | Una fila más por caja |
| C. Reservar bloques por caja (por ejemplo, de 50 números) | Cada caja toma un bloque | Sin espera | **Deja huecos** y números fuera de orden, lo contrario de un control sin huecos. Se descarta |

**Recomendación (NC-P2): se permiten A y B a la vez.** Cada forma nace con su numeración general (A). Quien tenga varias cajas físicas agrega una por
caja (B), y esa caja deja de usar la general. La regla dura vale en las dos: **nunca se toma un número sin el bloqueo de la fila**.

**Que la espera dure poco.** El número se pide **lo más tarde posible**: después de validar y de dar las órdenes a Inventarios y a la cartera (que
guardan el origen sin llave, §24.1), justo antes de insertar la venta. Es el mismo criterio de `numerarSiCorresponde` en Bancos.

**VYC-P es dependencia dura (revisión de `seguridad`, H5).** Hoy `lock_timeout` vale 0 y el grupo tiene `max: 10` sin `connectionTimeoutMillis`
(§24.8-K). Con una numeración compartida, todas las ventas de la empresa esperan en la misma fila de `core.correlativos`; una sola transacción lenta
basta para que 10 esperen, se agote el grupo y **la app se caiga para todas las empresas**. Por eso VCJ-4, CXC-3 y CXC-3b no empiezan sin VYC-P
(§25.12), y VYC-P suma: los SQLSTATE `55P03` (`lock_timeout`) y `40P01` (bloqueo en cruz) salen como **409 `operacion_ocupada`** («Otra operación
está usando la misma numeración; intente de nuevo»), sin detalle de SQL, y no como 500. Tope de trabajo después de tomar el número: el número se
toma después de procesar las líneas, y el diseño todavía no les pone máximo. VCJ-4 lo pone en el esquema Zod de la venta: 500 líneas como
punto de partida, que se confirma con la prueba de carga (NC-P12).

**Orden global de bloqueos (revisión de `seguridad`, H6).** El orden fijo de los tres documentos no basta: en la misma transacción también se
toman el `for share` de cada numeración, los correlativos `ventas-formales` y `cobros-internos` y los de Inventarios. La regla para todo caso de uso
de `cuentas-por-cobrar`:

1. Primero **Inventarios** (sus órdenes por el mediador, con sus propios correlativos). Ningún caso de uso pide algo a Inventarios después de
   tomar un número de `cuentas-por-cobrar`.
2. Después, el `for share` de las numeraciones, en el orden `venta` → `recibo_de_cobro` → `recibo_de_pago`. Las acciones de administración
   (editar, inactivar, reemplazar, eliminar, fijar el inicio) bloquean **una sola** numeración con `for update`, así que no pueden cruzarse con
   ellas.
3. Al final, las claves de `core.correlativos` de `cuentas-por-cobrar`, en este orden fijo: la de la venta (`numeraciones.<id>` o
   `ventas-formales`), la del recibo de cobro, la del recibo de pago y `cobros-internos`.

Se descarta ordenar por `id` como proponía `seguridad`: exigiría leer las numeraciones sin bloqueo para conocer sus ids, y el orden por documento
ya es total porque una transacción toma a lo sumo una numeración de cada documento. Un bloqueo en cruz que igual ocurra sale como
`operacion_ocupada`, no como corrupción. Prueba con dos transacciones cruzadas (un pago con recibos de cobro y de pago, y una venta con su recibo).

**Año.** `anio_de_numero` depende de `core.correlativos.reinicio_anual` de la empresa, que ya existe (por omisión es `false`: numeración continua).
Si la empresa reinicia, el año **sale en el número** (`CV-2026-000123`), como pidió el contador. Una venta con fecha del año anterior
(`ventas.retrofechar`) sigue la serie de ese año; si ese año ya se cerró, lo que se exige lo decide SEG-NC3.

**Pruebas:** dos cajas con la misma numeración y 50 ventas simultáneas, sin números repetidos ni faltantes; dos cajas con numeración propia, sin
esperarse entre sí.

### 25.5 Anulados, inactivar y cambiar de numeración

- **Anular** un documento conserva su número, con la marca «Anulado», el motivo, quién y cuándo (§9, anulación completa). **Un número nunca se borra
  ni se reutiliza:** los documentos no tienen `delete`, el correlativo solo sube y el único lo impide en la base.
- **Inactivar** (`numeraciones.editar`) toma el `for update` de la fila. La numeración queda de solo lectura con su último número. Si con eso alguna
  forma activa se queda sin numeración en alguna caja, se avisa antes de confirmar: «No se podrá vender con la forma X en la caja Y».
- **Reactivar** solo se puede si no hay otra activa para el mismo destino (lo cuida el único parcial). **Sigue desde su último número** y nunca
  retrocede, porque el correlativo no se edita.
- **Reemplazar** (cambiar el prefijo cuando ya hay documentos) inactiva la vieja y crea la nueva **en una sola transacción**. Es la única forma de
  cambiar el prefijo de una numeración usada.
- **Con documentos, el dominio solo deja cambiar `nombre` y `activa`.** Para cambiar `prefijo` o `caja_id`, la numeración no debe tener documentos.
  Se revisa bajo el `for update`, que espera a que terminen las ventas en curso, **con la función `numeracion_en_uso`** (§25.2), que no depende
  de la RLS del usuario. Si tiene: `numeracion_en_uso`.
- **Fijar el número inicial** (NC-P4) sigue la misma regla, y además **solo sube**: el disparador de `core.correlativos` rechaza bajar
  `siguiente` (§25.11). Si alguien escribió 500 en vez de 350 antes del primer documento, la salida es **eliminar** esa numeración (no tiene uso)
  y crear otra: su clave de correlativo es nueva y empieza donde se diga. Por eso el prefijo queda libre al eliminar.
- **Eliminar** solo se puede sin documentos (lo garantiza la llave), y queda en la auditoría. La fila de `core.correlativos` de esa numeración
  queda huérfana y sin uso: la app no tiene `delete` sobre esa tabla (§25.11), y una clave con el `id` de una numeración borrada nunca se vuelve
  a pedir.

### 25.6 Formato impreso y validación del prefijo

| Dónde | Qué se ve |
|---|---|
| Comprobante, recibo de pago y recibo de cobro | **«No. CV-000123»** (6 dígitos; si pasa de 999999, crece) o, con reinicio anual, **«No. CV-2026-000123»**. **Nunca la palabra «serie»** (§4.6) |
| Pantallas del sistema | «Prefijo» y «Numeración de control» (o el nombre que se elija en NC-P1). Tampoco dice «serie», para que nadie la copie al papel |
| Leyenda | La de §4.6, fija. El recibo de cobro conserva «Este recibo no sustituye la factura» (VC-P12) |

**El prefijo pasa por la validación de `titulo_no_permitido`** (§4.6), que normaliza acentos, mayúsculas y sustituciones. Lista revisada con
`contador-guatemala` (H2) y `seguridad` (H11):

| Regla | Palabras | Por qué |
|---|---|---|
| Se rechaza si **contiene** | `FAC`, `FEL`, `DTE`, `SAT`, `SERIE`, `UUID` | `FAC` cubre `FACT`, `FACE` (la antigua factura electrónica) y `FACA`; es la abreviatura más común de «factura» |
| Se rechaza si **es igual o empieza con** | `FE`, `RES`, `AUT`, `NIT`, `IVA`, `NC`, `ND` y los códigos de tipo de DTE: `FCAM`, `FPEQ`, `FCAP`, `FESP`, `FCCA`, `NABN`, `NCRE`, `NDEB`, `RDON`, `RECI` | «Empieza» y no «contiene» para no rechazar prefijos legítimos (`PRESTA`, `PAUTA`, `DIVA`). `RECI` es el DTE «Recibo»: un recibo de control con ese prefijo parecería un DTE. `FE` puede rechazar `FERR` (ferretería); se acepta ese costo |

- **Normalización antes de comparar:** mayúsculas, sin acentos, y dígitos que imitan letras (0→O, 1→I y L, 3→E, 4→A, 5→S, 7→T, 8→B). Se compara
  el valor normalizado (`F4C` = `FAC`), pero se guarda el que escribió el usuario, ya validado.
- **Largo máximo de 6** (ya en el check), menor que los 8 hexadecimales de la serie FEL: un prefijo nunca puede imitar una serie FEL. Queda
  escrito como requisito, con su prueba. El mínimo lo decide SEG-NC2 (se recomienda 2, para que un prefijo `A` no parezca la «Serie A» del papel).
- **Los códigos de tipo de DTE vienen de fuentes secundarias** que no coinciden entre sí (certeza B). `contador-guatemala` los coteja con el
  catálogo oficial antes de VCJ-1n; la lista vive en un solo archivo del dominio, con sus pruebas, para corregirla sin tocar nada más.
- `RC` y `RP`, las semillas de §25.2, pasan la lista. El nombre de la numeración no se imprime, así que no se valida.

**El recibo cita lo que ampara (`contador-guatemala`, H4 a).** El recibo de cobro imprime «Ampara el pago de: [tipo de DTE] [serie]-[número],
Aut. [UUID]» por cada documento fiscal que abona, y el recibo de pago, «Ampara el pago de: No. CV-000123» por cada venta de control. Los datos salen
de las aplicaciones del cobro, ya guardadas; no hace falta columna nueva.

### 25.7 Un documento FEL antes y después de certificar

_Revisado el 2026-11-29 con las respuestas del usuario (§25.16): los datos del DTE ya no son columnas de `ventas` ni de `regularizaciones`, sino
filas de `cuentas_por_cobrar.certificaciones_fel` (§25.17). Lo que sigue se lee con esa tabla._

**Lo garantiza la base**, con dos checks en `ventas` sobre `certificacion_id` (detalle en §25.17.5): una venta formal tiene certificación **si y
solo si** su `estado_fiscal` es `certificado`, `aceptado` o `transcrito`, y la llave compuesta impide que una venta `transcrito` apunte a una
certificación que dice venir del certificador, o al revés. Así **no puede existir** una venta «por certificar» con serie y número, y la API no
tiene nada que mostrar antes de tiempo. Que un certificador devuelva `certificado_en` y el NIT del certificador lo exige un check de la propia
`certificaciones_fel` (`seguridad`, H8.5); en una transcripción se piden en el formulario, pero no se exigen en la base.

**Anular no borra el DTE (`contador-guatemala`, H3).** La anulación de la venta va en `estado`, y `estado_fiscal` se queda en `certificado`,
`aceptado` o `transcrito`. La certificación **no se borra nunca** (sin `delete`) y la venta sigue apuntando a ella: la anulación ante la SAT se
anota en la misma fila (§25.17.9), porque el número existió y el libro y el auditor lo piden. Prueba obligatoria: anular una venta formal
certificada deja intactos `certificacion_id` y la identidad del DTE.

**Formato de serie y número (`seguridad`, H8.4; `contador-guatemala`, F7 de §25.18):** en una **transcripción**, `serie ~ '^[0-9A-F]{8}$'` y
`numero ~ '^[0-9]{1,10}$'` son un **aviso** del dominio. Con `medio = 'certificador'` pasan a **check**, pero el check entra con la migración de
VCJ-17 y solo después de cotejar la Documentación Técnica FEL vigente: un check que rechace la respuesta de un DTE que la SAT ya certificó dejaría
el DTE vigente sin registro en Arrancar, que es peor que un formato raro.

**Los datos del certificador y el PDF** (`certificado_en`, NIT y nombre del certificador, PDF revisado con qpdf) son columnas de
`certificaciones_fel` (§25.17.3), no de `ventas`.

| `estado_fiscal` | Se ve en pantalla | No se ve | Impresión |
|---|---|---|---|
| `por_certificar` | La etiqueta **«Pendiente de certificar»**, **«Ref. interna 000123»**, el cliente y los totales | Serie, número, «Factura No.» | Nada con forma de factura. «Imprimir» queda deshabilitado, con el texto «Se podrá ver al certificarse» |
| `rechazado` | **«Rechazado»** y el motivo del certificador | Lo mismo | Lo mismo |
| `en_contingencia` | Estado, fecha y hora de la falla, prueba guardada | Lo mismo | **No se programa** hasta cotejar la Documentación Técnica FEL y la Res. SAT-DSI-1793-2026 (P-1) |
| `certificado` | Autorización (UUID); **serie y número tal como los devolvió el certificador**; fechas de emisión y de certificación; certificador, emisor, receptor (o CF), establecimiento y tipo de DTE. Etiqueta «Certificado» (NC-P10 a) | — | El PDF del certificador (VCJ-17) |
| `aceptado` | Lo mismo, con la etiqueta «Aceptado» | — | El PDF del certificador |
| `transcrito` | Los datos escritos, el rótulo que corresponda a su verificación (tabla de rótulos de §25.17.11: **«Transcrito: sin verificar con la SAT»**, «con diferencias», «no encontrado en la SAT» o «verificado con la SAT»; nunca la palabra «Certificado»), quién lo transcribió y el PDF adjunto, si lo subieron | — | **Solo el PDF adjunto**, con el mismo rótulo en la pantalla de descarga y en el nombre del archivo (`seguridad`, H8). Arrancar no arma la representación gráfica de un DTE que no certificó |
| Venta formal **anulada** (`estado`), con cualquiera de los tres anteriores | Autorización, serie y número, con la marca **«Anulado (DTE anulado el …)»** y la prueba de la anulación ante el certificador (o, con `transcrito`, el documento de anulación adjunto) | — | El PDF del DTE con la marca «Anulado» en pantalla; Arrancar no imprime nada nuevo |

**Una sola regla para `certificado` (`contador-guatemala`, H1).** §16.2 dice «solo `aceptado` registra en el Libro y crea la cartera formal», y
esta tabla entregaba el PDF ya en `certificado`. Si se siguiera §16.2, una factura ya entregada al cliente podría quedar fuera del Libro de ventas y
de la cartera, y el débito fiscal (Ley del IVA, arts. 4 y 34) quedaría corto. Se decide con **NC-P10**, y la regla vale igual en §16.2 y aquí.
**El usuario respondió a (2026-11-29, §25.16).** Las dos opciones eran:

- a) **La certificación basta** (recomendada por el contador): `certificado` registra en el libro, crea el cargo y entrega el PDF; `aceptado`
  solo cambia la etiqueta.
- b) **Hace falta la aceptación:** en `certificado` no se entrega el PDF ni se presenta como factura vigente; libro y cargo esperan a `aceptado`.

Esto **solo toca VCJ-17** (modo `certificador`, con el módulo FEL). Con `transcrito` (VCJ-9) nada cambia: el libro recibe el documento al
transcribir (§11.1, paso 7). Antes de VCJ-17 hay que cotejar la Res. SAT-DSI-1793-2026, art. 7, que nadie pudo leer todavía; si dice otra cosa,
manda ella.

**El servidor decide qué se imprime (`seguridad`, H9).** El cliente solo oculta. El servidor **rechaza** generar cualquier representación de una
venta `clase = 'formal'`: solo sirve el `pdf_archivo_id` de la certificación a la que apunta la venta, y únicamente si `certificacion_id` no es
nulo (NC-P10 a: basta `certificado`). Error: `venta_formal_sin_documento` (409). Prueba de API por cada estado de la tabla.

**La descarga pasa por la venta (`seguridad`, H10).** La RLS de `core.archivos` es por empresa, no por caja. Por eso el PDF del DTE se descarga
**solo** por la ruta de la venta (`GET …/ventas/:id/dte`), que carga primero la venta con su RLS de caja y de ella el archivo; nunca por una ruta
genérica por id de archivo. La llave de `pdf_archivo_id` es `(pdf_archivo_id, empresa_id)` → `core.archivos (id, empresa_id)`; `core.archivos` no tiene un único con
`recurso_dueno`, así que el caso de uso verifica `recurso_dueno = 'cuentas-por-cobrar.certificaciones-fel'` antes de enlazar, como en §9.0. Prueba: un usuario de la caja A no baja
el PDF de una venta de la caja B. **Eso no basta solo** (`seguridad`, H1 de §25.18): como el `recurso_dueno` es el mismo en todas las
certificaciones, el archivo tiene que ser de **una sola** certificación (únicos de §25.17.4), subido por quien lo enlaza y nunca enlazado antes
(§25.17.7); y los ids de archivo no viajan en ningún DTO ni reporte. Prueba: la caja A no puede enlazar ni bajar un archivo de la caja B.

- **La serie y el número no se calculan** a partir del UUID: se guardan los que devuelve el certificador o los que se transcriben. Al transcribir, si
  la serie no coincide con los 8 primeros caracteres del UUID, o el número con los 8 siguientes pasados a decimal, se muestra un **aviso, no un
  bloqueo** (`serie_no_coincide_con_la_autorizacion`), porque el contador da esa regla con certeza B.
- **Bandeja «Por certificar»** (§15.4): suma las formas `transcrito`, con la acción «Transcribir autorización» (`dte.transcribir`). Una transcripción
  solo se corrige mientras `certificaciones_fel.verificacion <> 'verificado'` (lo impone un disparador, §25.17.6), y la corrección se audita como
  `corregir`, con antes y después.
- **La primera transcripción también se audita** (`seguridad`, H8.2): `accion = 'transcribir'`, en el recurso permanente
  `cuentas-por-cobrar.certificaciones-fel`, con los datos escritos. Un UUID inventado con un PDF falso deja así rastro de quién lo subió.
- **Quien transcribe no verifica** (`seguridad`, H8.3; SEG-NC5): respondida a: check en `certificaciones_fel`
  `verificado_por is null or verificado_por <> escrita_por` (§25.17.4). La verificación llega al cruzar con la bandeja de DTE emitidos
  (§25.17.8), y quien la hace no puede ser quien escribió por última vez los datos del DTE **ni quien importó el lote** con que se verifica
  (`seguridad`, H7). `verificado_por` lo fija el disparador con el usuario de la transacción (H4), no el caso de uso.
- **La bandeja «Por certificar» no se apaga** (`contador-guatemala`, H7): una venta con la entrega hecha y sin DTE es un bien entregado sin
  factura (CT art. 85 num. 1). La alerta por antigüedad que propone el contador (opinión, no ley) queda como pregunta (NC-P13).
- **Lista de ventas:** las formales pendientes se muestran con su etiqueta y su referencia interna. La búsqueda compara el texto con `numero_impreso`,
  la referencia interna, la serie y el número del DTE y la autorización. La presentación vive en lógica pura (`presentacion-de-venta.ts`), con
  pruebas por estado.
- **Cartera y Libro:** la venta formal **no llega al libro ni crea cargo** mientras no tenga certificación (ya era así: §15.2, renglón A2). En la
  conciliación sigue saliendo en A2, sin serie. Con NC-P10 a, el libro y el cargo nacen en la transacción que registra la certificación.

### 25.8 Libro de ventas y documentos de papel

- **La numeración de control nunca llega al libro.** Las ventas de control no entran en él (§3.1) y el libro no lee `numeraciones_de_control`. No hay
  llave ni orden nueva entre los módulos.
- **Las ventas formales** entran con la serie y el número del DTE. El único `(empresa_id, tipo_dte, serie, numero)` del libro (§5.3 de ese diseño) no
  cambia.
- **Los documentos de papel del libro** (`tipo_dte` nulo, ya programado en LV-2) son facturas que **la SAT autorizó** a imprimir, con su propio rango y
  correlativo. Se registran a mano, con la serie y el número del papel. **No son** numeraciones de control, y Arrancar **no los imprime** (dictamen
  §1, aviso). Por eso no se modela aquí una «resolución de la SAT» con rango y vigencia: el usuario no la quiere y casi todos los contribuyentes están
  obligados a FEL. Si alguna empresa la necesitara, sería un diseño aparte en Libro de ventas (NC-P9).
- **Sin migración ni cambio en el libro.**

### 25.9 Permisos, auditoría, errores y configuración

**Permisos** (§14.1, con el prefijo `cuentas-por-cobrar.`; ninguno es `soloSuperacceso`):

| Recurso | Permisos |
|---|---|
| Numeraciones de control | `numeraciones.ver`, `.crear`, `.editar` (incluye inactivar y reactivar), `.eliminar`, `.exportar` y, con SEG-NC1 a, **`numeraciones.fijar-inicio`** (la única acción que pone un número a mano). **Reemplazar** exige `.crear` y `.editar` |
| Reporte de continuidad | `reportes-de-ventas.ver` y `.exportar`, que ya existen |

Crear una forma de control ya exige `formas.crear`. Su numeración general nace con ese mismo permiso, porque es parte de la forma. Para crear una
numeración por caja, el usuario debe además ver esa caja (`cajas.ver` y su acceso): nadie configura una caja que no ve.

**Alcance de caja en todas las acciones (`seguridad`, H4).** La tabla no tiene RLS por caja (§25.2), así que el permiso de caja lo revisa el caso de
uso, en **toda** acción y no solo al crear:

| Numeración | Editar, inactivar, reactivar, reemplazar, eliminar o fijar el inicio exige |
|---|---|
| De una caja | Acceso a esa caja (asignación en `accesos_a_cajas`) o `cajas.ver-todas`. Sin él: `caja_no_encontrada`, como cualquier caja que no se ve |
| General (sin caja) | `cajas.ver-todas`, porque afecta a todas las cajas. Inactivarla muestra antes la lista de cajas que se quedan sin numeración |
| General que nace con la forma | `formas.crear`, como hasta ahora: la forma recién creada no tiene ventas |

Cambiar solo el `nombre` sigue con `.editar`, en cualquiera de las dos: no cambia nada de lo que se imprime.

**Auditoría.** El recurso **`cuentas-por-cobrar.numeraciones`** se suma a la auditoría permanente en la migración `--custom` de VYC-E1, con el motivo
de §9.12.

| Caso de uso | `accion` | `anterior` |
|---|---|---|
| Crear (también la que nace con la forma) o editar | `configurar` | Antes y después |
| Inactivar o reactivar | `inactivar` / `reactivar` (`auditarCambioDeEstado`) | DTO |
| Reemplazar | `configurar` en las dos | La vieja y la nueva |
| Eliminar (sola, o al cambiar o borrar la forma) | `eliminar` | DTO |
| Fijar el número inicial (NC-P4) | `ajustar` | El próximo número antes y después |
| Transcribir un DTE (la primera vez, H8 de `seguridad`) | `transcribir`, en el recurso `cuentas-por-cobrar.certificaciones-fel` (§25.17.11) | Los datos escritos (no hay antes) |
| Corregir una transcripción de DTE | `corregir`, en el recurso `cuentas-por-cobrar.certificaciones-fel` | La certificación antes y después |

**Errores nuevos:** `numeracion_no_disponible`, `numeracion_de_otra_caja`, `numeracion_en_uso`, `numeracion_activa_repetida`, `prefijo_repetido`,
`numeracion_de_forma_formal`, `numero_inicial_no_permitido` (también fuera de 1 a 9 999 999 o por debajo del actual), `numeracion_cambiada` (409,
§25.4), `operacion_ocupada` (409, de VYC-P), `venta_formal_sin_documento` (409, §25.7), y el aviso `serie_no_coincide_con_la_autorizacion`. Un prefijo prohibido usa
`titulo_no_permitido`, que ya existe. Cada 23505 de los únicos se traduce al error de su nombre.

**Configuración: ninguna variable nueva.** El reinicio anual es `core.correlativos.reinicio_anual` (niveles instalación y empresa), que ya existe y vale
para todos los correlativos de la empresa. Dar a cada numeración su propio reinicio obligaría a cambiar el puerto `Correlativos` para todos los
módulos, por algo que el usuario no pidió (NC-P3).

### 25.10 Excel, pantallas y reporte de continuidad

| Pantalla | Sección | Importar | Exportar |
|---|---|---|---|
| Numeraciones de control | Administración | **No** (NC-P6). Es una excepción, como Formas de venta (§15.3): son pocas, dependen de formas y cajas, y una importación masiva podría crear prefijos que luego se imprimen | Sí |
| Continuidad de numeración | Reportes | — | Sí, y se imprime |

**Pantallas** (`cliente/src/modulos/cuentas-por-cobrar/`):
- **Administración → «Numeraciones de control»**: catálogo de lista y ventana, hecho con el generador (`CamposDeNumeracion`). Campos: nombre,
  documento, forma (solo con `venta`, y solo formas de control), caja y prefijo. Muestra una **vista previa** del número («Así se imprimirá: No.
  CV-000124») y el **próximo número**: el de una numeración de caja solo a quien tiene acceso a esa caja o `cajas.ver-todas`; a los demás, solo
  nombre, prefijo y estado, también en la exportación (`seguridad`, H15). El de la general se muestra a todos con `numeraciones.ver`, porque
  cualquier vendedor ya ve esos números en sus propios comprobantes. Acciones: inactivar, reactivar, reemplazar, eliminar si no tiene uso y, con NC-P4, «Empezar en…» antes del primer
  documento.
- **Formulario de la forma de venta:** si es de control, lleva el campo «Prefijo» (que crea la numeración general) y la lista de sus numeraciones, con
  un enlace al catálogo. Si es formal, no muestra nada de numeración, solo: «La serie y el número los da el certificador al certificar».
- **Mostrador y comprobante:** el número aparece después de guardar, nunca antes, porque sale del correlativo dentro de la transacción.

**Reporte «Continuidad de numeración».** El auditor lo pide aunque no sea obligatorio (dictamen §4). Por numeración y año muestra el primero, el
último, los emitidos, vigentes y anulados, y los **faltantes** (`último − primero + 1 − emitidos`, que debe dar 0). Tiene un precedente: el reporte
de correlativos de Bancos (`/bancos/correlativos`).

**Completo o PARCIAL (`seguridad`, H7; SEG-NC4).** Con la RLS por caja (S-15), quien no ve todas las cajas vería faltantes falsos en una numeración
compartida. Y no basta con «ve la caja»: la **caja directa** la ven todos (§24.8-M), pero sus ventas solo quien la tiene asignada o tiene
`cajas.ver-todas`. Un vendedor sin la directa asignada vería faltantes falsos, sin marca, y eso puede llevar a acusar a alguien sin razón.

- **Opción a (recomendada):** función `cuentas_por_cobrar.continuidad_de_numeracion(p_numeracion uuid, p_anio int)`, `security definer`,
  `search_path = ''`, `execute` solo para `arrancar_app`, que filtra por `app.empresa_id` y devuelve **solo agregados**: primero, último, emitidos,
  vigentes, anulados y la lista de números faltantes. No devuelve clientes, montos ni cajas. El caso de uso la llama solo con
  `reportes-de-ventas.ver`, y si la numeración es de una caja exige además el acceso a esa caja (como en §25.9). Así el reporte de control
  **siempre es completo** y no hace falta PARCIAL. El detalle de cada documento (quién, cuándo, cuánto) se sigue leyendo con la RLS normal.
- **Opción b:** sin función; el reporte se decide por **alcance efectivo** (asignación de la caja o `cajas.ver-todas`), no por «ve la caja». En
  una numeración general sin `ver-todas`, o en la directa sin tenerla asignada, sale **PARCIAL** y los faltantes dicen «No disponible» (S-12).

**Columnas que pidieron el contador (H5, H6) y `seguridad` (H13):**

| Columna o marca | Para qué |
|---|---|
| «Número inicial configurado» (NC-P4) | Que el auditor sepa por qué la serie no empieza en 1 |
| «Reemplaza a» y «Reemplazada por» | Seguir la cadena de prefijos sin abrir la auditoría (se lee de la auditoría permanente de `configurar` de §25.9) |
| «Fecha anterior a la del número previo» | Una venta retrofechada recibe un número mayor que ventas de fechas posteriores; no es ilegal en un documento interno, pero el auditor lo marca. El listado se ordena por número y muestra la fecha |
| «Registrado después del cierre del año» | Con reinicio anual, `ventas.retrofechar` puede agregar `CV-2026-000501` en enero de 2027, cuando el auditor ya recibió la continuidad de 2026 |

El cambio de `core.correlativos.reinicio_anual` a mitad de año abre una serie nueva. Es configuración del core, y hoy el core **no audita** los cambios
de configuración (verificado en `core/configuracion`, sin llamadas a la auditoría). Auditarlos es un pendiente general del core, para todas las
variables, y se deja anotado como tal, fuera de este módulo. **Se rechaza** la otra parte de H13 (avisar en esa pantalla si ya hay numeraciones
usadas): obligaría al core a conocer este módulo. El reporte de continuidad ya deja el cambio a la vista, porque el año aparece en el número.

### 25.11 Cambio en el core (una migración `--custom` pequeña)

El puerto `Correlativos` (`core/compartido/aplicacion/correlativos.ts`) suma dos métodos, sin tocar el método `siguiente`:

| Método | Qué hace | Para qué |
|---|---|---|
| `proximo(clave, fecha)` | Lee el siguiente número sin bloquear ni consumir (1 si no hay fila) | La vista previa y el «próximo número» en pantalla |
| `fijarProximo(clave, fecha, numero)` | `insert … on conflict do update set siguiente = $numero` | NC-P4. El caso de uso solo lo llama si `numeracion_en_uso` da `false` (§25.2), bajo su `for update`. El número va **de 1 a 9 999 999** (dominio y esquema Zod, para no acercarse al tope de `integer`) y **solo sube** desde el actual. Con reinicio anual afecta solo el año de la fecha, y los años siguientes empiezan en 1 |

**`core.correlativos` deja de estar sin protección (`seguridad`, H2).** Hoy vale `null` en `RESTRICCIONES_DE_PRIVILEGIOS`: `arrancar_app` puede
borrar filas y poner `siguiente` en cualquier valor. «El correlativo solo sube» lo garantizaba solo la aplicación, y `fijarProximo` agrega el primer
`set siguiente = $numero` arbitrario. Un error de programación en cualquier módulo reiniciaría una serie y repetiría números impresos. Cambios:

1. `RESTRICCIONES_DE_PRIVILEGIOS['core.correlativos'] = { sin: ['delete'], actualizarSolo: ['siguiente'] }`. La tabla no tiene marcas de tiempo
   ni autoría, así que no hay más columnas que abrir. El borrado en cascada al eliminar una empresa no lo hace `arrancar_app`.
2. Disparador `before update` `core.correlativos_nunca_baja`: rechaza `new.siguiente < old.siguiente` (SQLSTATE propio, que sale como
   `numero_inicial_no_permitido` en este módulo y como fallo inesperado en los demás). Vale para todos los módulos; **ninguno baja hoy** (revisado
   con grep por `seguridad`: fuera del upsert no hay `update` ni `delete` de esa tabla). Va en una migración `--custom` de core.
3. Pruebas: en `correlativos-postgres.prueba.ts` (sube, no baja, `arrancar_app` sin `delete`) y en el doble en memoria, que imita las mismas reglas.

Por esto **NUM-0 ya no es «sin migración»**: lleva esa migración `--custom` de core. Bajar un número por error antes del primer documento se
resuelve eliminando la numeración y creando otra (§25.5), sin abrir una excepción en el disparador.

### 25.12 Pasos y su lugar en §24.5

| Paso | Qué | Quién | Depende de | Va en paralelo con | Espera del usuario |
|---|---|---|---|---|---|
| **NUM-0** (nuevo) | Core: `proximo` y `fijarProximo` (con rango y solo hacia arriba) en `Correlativos`, en Postgres y en el doble; `core.correlativos` sin `delete` y con `update` solo en `siguiente`; migración `--custom` de core con el disparador `correlativos_nunca_baja`; pruebas (§25.11) | backend | — | Todo | — |
| **VYC-E1** (amplía) | `numeraciones_de_control` con sus checks, únicos y la llave a formas. En `ventas`: `numeracion_id`, `numero_impreso`, los únicos parciales y `certificacion_id` con sus checks; la tabla `certificaciones_fel` (§25.3, §25.17). `formas_de_venta` sin `prefijo`. Checks de `numero_impreso`. Privilegios, recurso permanente y la semilla de los dos recibos en `preparar_empresa` (función del disparador `security definer`, sin `execute` para la app, `on conflict do nothing` sin destino). Pruebas de checks: numeración de otra forma, forma formal, serie sin autorización, `numero_impreso` que no corresponde, anular sin borrar el DTE, `42501` al llamar `preparar_empresa` | backend | Lo de §24.5 | Lo de §24.5 | NC-P5 |
| **VYC-E2** (amplía) | En `cobros`: `numeracion_id`, `documento_de_recibo`, `numero_impreso`, con sus únicos y checks. En su `--custom` (`0003`): `numeracion_en_uso` y, con SEG-NC4 a, `continuidad_de_numeracion`, las dos `security definer` | backend | VYC-E1 | Lo de §24.5 | SEG-NC4 |
| **VCJ-1n** (nuevo) | Casos de uso de numeraciones (crear, editar, inactivar, reactivar, reemplazar, eliminar, número inicial) con `numeracion_en_uso` y el alcance de caja en cada acción (§25.9); validación del prefijo con la lista revisada y la normalización (§25.6). `CrearForma` crea la general; pasar a formal y eliminar la forma borran las que no tienen uso. Exportar (sin «próximo número» de las cajas sin acceso) y auditoría. Prueba con caja oculta | backend | VYC-E2, NUM-0, VCJ-1 | VCJ-2, CXC-1 | NC-P1, NC-P4, NC-P6, SEG-NC1, SEG-NC2; lista de códigos de DTE cotejada por el contador |
| **VCJ-1nc** (nuevo) | Pantalla de numeraciones y sección en la forma (§25.10) | frontend | VCJ-1n, VCJ-1c | VCJ-2c | — |
| **VCJ-4** (amplía) | Elegir la numeración (§25.4) con `for share` y volver a elegir, pedir el número al final, `numero_impreso`, orden global de bloqueos, `referenciaInterna` en el DTO de las formales, tope de líneas; pruebas de concurrencia con dos cajas, con «Reemplazar» a la vez y con dos transacciones cruzadas | backend | VCJ-1n, **VYC-P** | Lo de §24.5 | NC-P2, NC-P7, NC-P12 |
| **VCJ-4c** (amplía) | Comprobante con «No. …»; lista y ficha con la etiqueta fiscal (§25.7) | frontend | VCJ-4 | — | — |
| **CXC-3** / **CXC-3b** (amplían) | Recibos de cobro y de pago con su numeración; «Ampara el pago de…» en cada recibo (§25.6); `cobros-internos` para saldo inicial y apertura; orden global de bloqueos en `grupo_de_pago_id` | backend | VYC-E2, VCJ-1n, **VYC-P** | Lo de §24.5 | NC-P11 antes de usar el recibo en operaciones no afectas |
| **VCJ-7** (amplía) | Reporte de continuidad: completo con la función (SEG-NC4 a) o PARCIAL por alcance efectivo (b); columnas de número inicial, reemplazos, fecha anterior y registro después del cierre (§25.10) | backend + frontend | VCJ-4, CXC-3b | CXC-7 | SEG-NC4 |
| **VCJ-9** (amplía) | Transcribir con los datos del certificador y el PDF; aviso de serie y UUID y de formato; primera transcripción y corrección auditadas; rótulo «Transcrito: sin verificar con la SAT»; check de quien verifica (SEG-NC5); el servidor no genera nada de una venta formal; descarga solo por la ruta de la venta; bandeja «Por certificar» que no se apaga; venta formal anulada con su DTE; presentación por estado | backend + frontend | Lo de §24.5 | Lo de §24.5 | SEG-NC5, NC-P13 |
| VCJ-17 (amplía) | PDF del certificador; momento del libro, el cargo y la entrega del PDF según NC-P10, que alinea §16.2; si NC-P8 queda en b, la constancia de pago de una venta formal pendiente | backend + frontend | Módulo FEL; cotejo de la Res. SAT-DSI-1793-2026 | — | NC-P8, NC-P10 |

**Migraciones:** lo de Ventas y cobros entra en las de VYC-E1 (`0000` y `0001`) y VYC-E2 (`0002` y `0003`) de §24.4, porque esas tablas aún no
existen. La única migración nueva es la `--custom` de core de NUM-0 (el disparador de `core.correlativos`), que no convierte datos: ninguna fila
actual tiene `siguiente` por bajar. NUM-0 avanza en paralelo con todo. VCJ-1n ahora depende de VYC-E2, porque `numeracion_en_uso` lee `cobros`.

**Con §25.17** se suman LV-C (una migración pequeña de Libro de ventas) y los cambios de VYC-E1, VYC-E3, VCJ-9, VCJ-17 y LV-4 de §25.17.12,
que mandan sobre esta tabla donde se contradigan.

### 25.13 Cómo leer las secciones anteriores

| Donde dice | Se lee |
|---|---|
| Correlativo `ventas-y-caja.formas.<id>` (§9.3) o «correlativo de la forma» (§3.4, §9.8) | La numeración de control de la forma y la caja (§25.4) |
| `formas_de_venta.prefijo` (§4.6, §9.3, §14.2) | `numeraciones_de_control.prefijo` |
| Correlativos `cuentas-por-cobrar.recibos-de-pago` y `cuentas-por-cobrar.cobros` (§6.3, y §6.3 del diseño de cartera) | Numeraciones `recibo_de_pago` y `recibo_de_cobro`, y `cobros-internos` para saldo inicial y apertura |
| Único de `cobros` con `clase_de_recibo` (§12) | Los dos parciales de §25.3 |
| «Solo `aceptado` registra en el Libro y crea la cartera formal» y «`certificado` no es estado final» (§16.2) | **`certificado` registra en el Libro, crea el cargo y entrega el PDF**; `aceptado` solo cambia la etiqueta (NC-P10 a) |
| `autorizacion_fel`, `serie_dte`, `numero_dte`, `fecha_dte`, `autorizacion_externa`, `documento_de_libro_id` de `ventas`; `autorizacion_fel` y `documento_de_libro_id` de `regularizaciones`; la tabla `dte_de_ventas` (§9.0, §9.8, §9.11, §24.4) | `certificaciones_fel` y el `certificacion_id` de cada documento (§25.17.10) |
| «Correlativo sin huecos» (§0, §3.8) | Sin cambio: lo sigue dando `core.correlativos` |

### 25.14 Preguntas para el usuario (la primera opción es la recomendada)

| # | Pregunta | Opciones | Por qué | Antes de |
|---|---|---|---|---|
| **NC-P1** | ¿Cómo se llama en pantalla? | a) **«Numeración de control»**; b) «Talonario de control»; c) «Resolución» | El contador desaconseja «resolución»: un fiscal que lea «Resolución No. 3» supondrá que la SAT la autorizó. Lo pedido (prefijo, correlativo, a qué aplica y si está activa) queda completo; solo cambia el nombre | VCJ-1n |
| **NC-P2** | Con varias cajas, ¿la numeración se comparte o va una por caja? | a) **Las dos**: cada forma nace con una general y se agrega una por caja cuando se quiera; b) solo compartida; c) siempre una por caja | Con una caja basta la compartida. Con varias, la propia evita esperas y cada caja cuadra con su serie. La a sirve a los dos negocios sin decidir por ellos | VCJ-4 |
| **NC-P3** | ¿El número se reinicia cada año? | a) **Lo que ya diga la empresa** en `core.correlativos.reinicio_anual` (por omisión, continuo); si reinicia, el año sale en el número; b) un ajuste propio en cada numeración | La a no agrega nada nuevo y vale igual para Bancos y los demás módulos. La b cambia el core para todos | VCJ-4 |
| **NC-P4** | ¿Se puede fijar el número con que empieza (por ejemplo, para seguir un talonario que ya tenían)? | a) **Sí, solo antes del primer documento**, con auditoría; b) no, siempre empieza en 1 | Quien ya iba en el 350 de su talonario no quiere volver al 1. Después del primer documento, nunca: sería un hueco a propósito | VCJ-1n |
| **NC-P5** | ¿Qué documentos llevan numeración de control? | a) **Los que se entregan a un tercero**: comprobantes de venta de control, recibos de pago y recibos de cobro; b) también los internos (turnos, movimientos, devoluciones, castigos) | Los internos no se entregan a nadie y no necesitan prefijo ni pantalla | VYC-E1 |
| **NC-P6** | ¿Las numeraciones se importan desde Excel? | a) **No**, solo se exportan, como Formas de venta; b) sí | Son pocas, se imprimen y dependen de formas y cajas. Importarlas no ahorra trabajo y facilita poner mal un prefijo | VCJ-1n |
| **NC-P7** | ¿Cómo se identifica en pantalla una venta FEL **antes de certificarla**? | a) **«Ref. interna 000123»**, de un correlativo propio de las ventas formales, que nunca se imprime como número de factura; b) sin número: solo cliente, fecha y total | Sin una referencia, el cajero no puede buscar ni nombrar una venta pendiente. El contador acepta la a si se rotula «Ref. interna» | VCJ-4 |
| **NC-P8** | Si el cliente ya pagó una venta FEL que aún no se certifica, ¿se le entrega algo impreso? | a) **Nada por ahora**: con `transcrito` el cliente recibe el PDF del certificador, y se decide con el módulo FEL (VCJ-17), cuando la contingencia sea real; b) desde ya, una «constancia de pago» de control que diga «la factura se entregará al certificarse» | La b necesita su propia numeración y su tabla, y hoy no hay clientes ni certificador. El contador la acepta como recibo de control cuando haga falta | VCJ-17 |
| **NC-P9** | ¿Alguna de sus empresas factura todavía **en papel autorizado por la SAT**? | a) **No**: el papel se registra a mano en el Libro de ventas, como ya está; b) sí: se diseña aparte en Libro de ventas, con rango y autorización de la SAT | Es algo distinto de la numeración de control, y el usuario no quiere rango ni vigencia en esta | — |
| **NC-P10** | Cuando el certificador devuelve la autorización, ¿la factura ya se entrega y se registra en el libro, o se espera una «aceptación» posterior? | a) **Ya vale al certificarse**: `certificado` registra en el libro, crea el cargo y se entrega el PDF; b) se espera `aceptado` para todo | El contador recomienda la a (AD 13-2018: el DTE vale al certificarse, certeza B), salvo que la Res. SAT-DSI-1793-2026, art. 7, diga otra cosa. Con la b, una factura ya entregada podría quedar fuera del libro | VCJ-17 |
| **NC-P11** | ¿Alguna empresa cobra por operaciones **exentas o no afectas** al IVA y entrega recibo? | a) **No por ahora**: el recibo no calcula timbres, y se revisa con el contador antes de usarlo en esas operaciones; b) sí: el contador revisa antes de CXC-3 si el recibo paga timbre fiscal (Decreto 37-92, arts. 2 y 11, sin leer todavía) | Los documentos de actos afectos al IVA están exentos de timbre; un recibo de algo no afecto podría pagar el 3 % | CXC-3 |
| **NC-P12** | ¿Cuántas líneas como máximo puede tener una venta? | a) **500**, a confirmar en la prueba de carga; b) otro número | Después de tomar el número, la venta sigue trabajando con la fila bloqueada; un tope acota esa espera (§25.4) | VCJ-4 |
| **NC-P13** | ¿La bandeja «Por certificar» avisa por antigüedad? | a) **No por ahora**: la bandeja no se apaga y se ordena por antigüedad; b) sí: un aviso después de N horas, con N en configuración de empresa | Un bien entregado sin factura es una infracción (CT art. 85 num. 1). El contador lo propone como opinión, no como ley | VCJ-9 |
| **SEG-NC1** | ¿Fijar el número inicial (NC-P4) exige algo más que editar? | a) **Permiso propio `numeraciones.fijar-inicio`**, con auditoría; b) autorización de segunda persona (§4.8); c) basta con `.editar` | Es la única acción que pone un número a mano | VCJ-1n |
| **SEG-NC2** | ¿El prefijo puede tener una sola letra? | a) **Mínimo 2 caracteres**; b) de 1 a 6, como está | «No. A-000123» se parece a la «Serie A» de las facturas de papel | VCJ-1n |
| **SEG-NC3** | ¿Se puede retrofechar una venta de control hacia un año ya cerrado? | a) **Con segunda persona** (§4.8) y marcada en el reporte de continuidad; b) solo con `ventas.retrofechar`, como hoy; c) prohibido | Con reinicio anual agrega números a una serie que el auditor ya recibió | VCJ-4 |
| **SEG-NC4** | ¿El reporte de continuidad se calcula con una función que ve todas las cajas y devuelve solo totales? | a) **Sí**: siempre completo, sin mostrar documentos ajenos; b) no: sale PARCIAL según el alcance efectivo | Los faltantes no son datos sensibles, y un reporte PARCIAL no sirve como control | VYC-E2, VCJ-7 |
| **SEG-NC5** | ¿Quien transcribe un DTE puede ser quien lo verifica? | a) **No**, tiene que ser otra persona (check en la base); b) sí | Separa funciones ante un UUID inventado con un PDF falso. En una empresa de una sola persona, con la a el DTE se queda «sin verificar» | VCJ-9 |

### 25.15 Revisión de `contador-guatemala` y `seguridad` (2026-11-29)

Veredictos: contador, **«correcto con ajustes»** (H1 a H7); `seguridad`, **sólido en lo principal**, con 2 hallazgos altos (H1 a H16). Lo que se
incorporó y lo que no:

| Origen | Hallazgo | Qué se hizo | Dónde |
|---|---|---|---|
| Contador H1 | `certificado` distinto en §16.2 y §25.7 | Una sola regla, que decide el usuario (NC-P10); solo toca VCJ-17 | §25.7, §25.13 |
| Contador H2, `seguridad` H11 | Prefijos que faltan | Lista unificada: «contiene» y «empieza», códigos de DTE, normalización de dígitos, máximo 6 como requisito. Ajuste: `IVA` va en «empieza» (lo pedía `seguridad`) y no en «contiene» (lo pedía el contador), para no rechazar `DIVA` o `VIVA` | §25.6 |
| Contador H3 | DTE anulado | Se conserva y se muestra con la marca «Anulado», con prueba | §25.7 |
| Contador H4 | Recibo que ampara y timbres | «Ampara el pago de…» en los dos recibos; timbres como pregunta (NC-P11), sin programar | §25.6, §25.14 |
| Contador H5, H6 | Reporte de continuidad | Columnas de número inicial, reemplazos y fecha anterior | §25.10 |
| Contador H7 | Bandeja «Por certificar» | No se apaga; la alerta queda como pregunta (NC-P13) | §25.7 |
| `seguridad` H1 | «Sin documentos» bajo la RLS del usuario | Función `numeracion_en_uso` `security definer`. **Se rechaza** la otra opción (la fila de `core.correlativos`), porque `fijarProximo` la crea antes del primer documento | §25.2, §25.5 |
| `seguridad` H2 | `core.correlativos` sin protección | Sin `delete`, `update` solo en `siguiente`, disparador «nunca baja», rango en `fijarProximo`. NUM-0 suma una migración de core. **Se rechaza** abrir una excepción para bajar antes del primer documento: basta eliminar y crear otra | §25.11, §25.5 |
| `seguridad` H3 | Carrera al elegir la numeración | Bloquear y volver a elegir, con un reintento y `numeracion_cambiada`. **Se rechaza** bloquear una fila padre: los recibos no siempre tienen caja | §25.4 |
| `seguridad` H4 | Permisos por caja | Alcance de caja en toda acción; `cajas.ver-todas` para la general; `fijar-inicio` propio (SEG-NC1) | §25.9 |
| `seguridad` H5 | Esperas sin `lock_timeout` | VYC-P dependencia dura de VCJ-4, CXC-3 y CXC-3b; `operacion_ocupada`; tope de líneas (NC-P12) | §25.4, §25.12 |
| `seguridad` H6 | Orden global de bloqueos | Inventarios → numeraciones por documento → correlativos en orden fijo. **Se rechaza** ordenar por `id`: exigiría leer sin bloqueo primero, y el orden por documento ya es total | §25.4 |
| `seguridad` H7 | Continuidad en la caja directa | Alcance efectivo, o función de agregados (SEG-NC4) | §25.10 |
| `seguridad` H8 | `transcrito` presentado como certificado | Rótulo «sin verificar», auditar la primera transcripción, check de quien verifica (SEG-NC5), check del certificador. Los checks de formato quedan como aviso hasta que el contador los confirme | §25.7, §25.9 |
| `seguridad` H9 | Imprimir lo decide el cliente | El servidor rechaza; `referenciaInterna` en el DTO. **Se rechaza** la columna `referencia_interna`: duplicaría `numero` | §25.3, §25.7 |
| `seguridad` H10 | PDF por id de archivo | Descarga solo por la ruta de la venta | §25.7 |
| `seguridad` H12 | `numero_impreso` libre | Checks de formato y de que termine en el número (con `greatest`, porque `lpad` corta) | §25.3 |
| `seguridad` H13 | Reinicio anual y retrofechar | Marcas en el reporte; segunda persona como pregunta (SEG-NC3). **Se rechaza** el aviso en la pantalla de configuración del core, que tendría que conocer este módulo. Auditar los cambios de configuración queda como pendiente general del core (hoy no se auditan) | §25.10 |
| `seguridad` H14 | `preparar_empresa` | Sin `execute` para la app; `on conflict do nothing` sin destino. **Ajuste:** la que es `security definer` es la función del disparador, porque una función llamada desde otra se revisa con los privilegios de quien la ejecuta | §25.2 |
| `seguridad` H15 | «Próximo número» de otras cajas | Oculto para las cajas sin acceso, también al exportar. **Se acepta en parte:** el de la general se sigue mostrando, porque cualquier vendedor ve esos números en sus comprobantes | §25.10 |
| `seguridad` H16 | Espera en la «Ref. interna» | Se queda en `core.correlativos` por coherencia; se cambia a una secuencia solo si la prueba de carga muestra espera | — |

**Queda pendiente de otros:**
- **`contador-guatemala`:** cotejar con el catálogo oficial de la SAT los códigos de tipo de DTE (§25.6) y los formatos de serie y número (§25.7)
  antes de VCJ-1n y VCJ-9; la regla de serie a partir del UUID; la Res. SAT-DSI-1793-2026, art. 7, antes de VCJ-17 (NC-P10); los arts. 2 y 11 de
  la Ley de Timbres antes de usar el recibo en operaciones no afectas (NC-P11).
- **`seguridad`:** revisar en VYC-E1 y VYC-E2 las tres funciones `security definer` nuevas (`numeracion_en_uso`, `continuidad_de_numeracion` y la
  del disparador de `preparar_empresa`) y, en NUM-0, el disparador de `core.correlativos`.

### 25.16 Respuestas del usuario (2026-11-29)

Mandan sobre las preguntas de §25.14.

| # | Respuesta | Qué fija |
|---|---|---|
| NC-P1 | a) **«Numeración de control»** | Nombre en pantallas, menú, permisos y errores. Nunca «resolución» ni «serie» |
| NC-P2 | a) **Una general y, si se quiere, una por caja** | §25.4 tal como está: cada forma nace con su general; la de una caja gana en esa caja |
| NC-P3 | a) El reinicio anual de `core.correlativos.reinicio_anual` | Sin variable nueva (§25.9) |
| NC-P4 | a) Número inicial solo antes del primer documento, con auditoría | `fijarProximo` (§25.11) |
| NC-P5 | a) Solo los documentos que se entregan a un tercero | §25.1 |
| NC-P6 | a) Las numeraciones no se importan, solo se exportan | §25.10 |
| NC-P7 | a) «Ref. interna 000123» antes de certificar | `referenciaInterna` en el DTO (§25.3) |
| NC-P8 | a) Nada impreso por ahora; se decide con `facturacion-fel` | VCJ-17 |
| NC-P9 | a) El papel autorizado por la SAT se registra a mano en el Libro de ventas | §25.8, sin cambio |
| NC-P10 | a) **La factura vale al certificarse**: `certificado` registra en el libro, crea el cargo y entrega el PDF; `aceptado` solo cambia la etiqueta. El usuario agregó, textual: **«pensaba guardar las firmas FEL en otra tabla para poder identificarlas bien»** | §25.7 y §16.2 con una sola regla (§25.13). Los datos de la certificación van en una tabla propia: **§25.17**. Sigue en pie el cotejo de la Res. SAT-DSI-1793-2026, art. 7, antes de VCJ-17: si dice otra cosa, manda ella |
| NC-P11 | a) El recibo no calcula timbres; se revisa con el contador antes de usarlo en operaciones no afectas | CXC-3 |
| NC-P12 | a) 500 líneas como máximo, a confirmar con la prueba de carga | Esquema Zod de la venta (VCJ-4) |
| NC-P13 | a) Sin aviso por antigüedad; la bandeja «Por certificar» no se apaga y se ordena por antigüedad | VCJ-9 |
| SEG-NC1 | a) Permiso propio `numeraciones.fijar-inicio` | §25.9 |
| SEG-NC2 | a) Prefijo de 2 a 6 caracteres | Checks `^[A-Z0-9]{2,6}$` en `numeraciones_de_control.prefijo` y en `numero_impreso` (§25.2, §25.3, ya corregidos) |
| SEG-NC3 | a) Retrofechar una venta de control a un año anterior al de hoy, con reinicio anual, exige **segunda persona** y queda marcada en el reporte de continuidad | `autorizaciones_de_caja.accion` suma `'retrofechar_a_anio_cerrado'` (§9.0), en VYC-E1; el caso de uso la pide en VCJ-4 |
| SEG-NC4 | a) El reporte de continuidad usa la función `continuidad_de_numeracion` y siempre sale completo | VYC-E2 y VCJ-7 |
| SEG-NC5 | a) Quien transcribe un DTE no lo verifica | Check en `certificaciones_fel` (§25.17.4) |

### 25.17 Certificaciones FEL en una tabla propia (2026-11-29)

**Pedido.** El usuario quiere los datos de cada certificación FEL en **su propia tabla**, «para poder identificarlas bien», y no como columnas
sueltas de la venta. Este diseño lo resuelve con **`cuentas_por_cobrar.certificaciones_fel`**: una fila por DTE que este módulo emitió o registró,
con su autorización, serie, número, fechas, certificador, tipo de DTE, estado ante la SAT, archivos, y quién y cómo la registró. La tabla
**absorbe `dte_de_ventas`** (§9.11), que ya existía para que una autorización no se usara dos veces. Ninguna de estas tablas existe todavía, así que
**no hay datos que convertir**; lo único que se toca de lo ya programado es un único nuevo en Libro de ventas (§25.17.8).

#### 25.17.1 Dónde vive la tabla y quién es su dueño (FEL-P1)

| Opción | Esquema | A favor | En contra |
|---|---|---|---|
| **A. Ventas y cobros** | `cuentas_por_cobrar.certificaciones_fel` | Los documentos que se certifican (venta formal, venta de control con DTE externo, regularización; después, nota de crédito y recibo de anticipo) son de este módulo. La transcripción funciona **sin** `facturacion-fel`. La venta puede tener llave hacia la tabla, y la base garantiza el estado fiscal | `facturacion-fel` no escribe aquí: devuelve sus datos por el mediador y Ventas los guarda (§25.17.7) |
| B. Libro de ventas | `libro_de_ventas.certificaciones_fel` | Lo fiscal en el módulo fiscal | El libro ya guarda el DTE en `documentos` (LV-2) y en `dte_emitidos`: sería una tercera copia. Una venta «por certificar» o una venta de control con DTE externo no tienen documento en el libro, y el libro no puede tener llave hacia la venta (no depende de la cartera) |
| C. Facturación FEL | `facturacion_fel.certificaciones` | El dueño natural de lo que responde el certificador | El módulo no existe. La transcripción (VCJ-9) lo exigiría encendido, y Ventas tendría que poner llave hacia un módulo que no está en su `dependeDe` ni en su `usaTablasDe` |

**Recomendación: A.** El libro conserva sus propias columnas (son el registro fiscal y también cubren el papel y lo que llega de la bandeja sin
venta), y la certificación se ata a él con una llave que obliga a que digan lo mismo (§25.17.8). `facturacion-fel` guardará en su propio esquema lo
técnico (solicitudes, XML firmado y bitácora con el certificador, §16.1); `certificaciones_fel` es el registro de negocio.

#### 25.17.2 Qué documentos tienen certificación

| `origen` | Documento que la usa | Cómo nace | Desde |
|---|---|---|---|
| `venta_formal` | `ventas` de `clase = 'formal'` | Transcripción (VCJ-9) o respuesta del certificador (VCJ-17) | VYC-E1 |
| `venta_de_control` | `ventas` de control con `motivo_de_control = 'fel_externa'` (antes `autorizacion_externa`, CV-2) | Transcripción | VYC-E1 |
| `regularizacion` | `regularizaciones` | Transcripción o certificador | VYC-E1 la tabla; VYC-E3 la llave |
| `devolucion` (después) | `devoluciones_de_venta`, con su nota de crédito | Igual | VCJ-14, con una migración que amplía el check |
| `recibo_de_anticipo` (después) | `cobros` de anticipo (dictamen 2026-11-24, F5) | Igual | Cuando se reabra VU-P6 y el contador confirme el código del DTE (§24.8, letra b). Reemplaza la columna `numero_de_dte_de_anticipo`, que no se programa |

Una regularización de una venta de control con DTE externo **reusa** la certificación de esa venta (§3.7, «Un DTE de la bandeja que ya estaba en
una venta de control»): por eso la certificación no apunta a un dueño único, sino que cada documento apunta a ella (§25.17.5).

**Recibo de anticipo, cuando se reabra** (`contador-guatemala`, §25.18): su certificación **no** lleva `documento_de_libro_id` como venta ni crea
cargo (dictamen 2026-11-24, F7). Si el libro lo registra fuera del libro (`muestra_en_reportes_sat = false`), la llave de identidad de §25.17.8
sirve igual.

**Venta de control con DTE externo** (`contador-guatemala`, §25.18): el DTE ya existe en la SAT, así que el débito nace en el mes en que se emitió.
La fila «Corresponde a una venta de control» de la bandeja debe **frenar o avisar al cerrar el período del IVA** mientras no se regularice. Es del
diseño de §3.7, no de esta tabla: queda anotado para VYC-E3 y VCJ-9.

#### 25.17.3 Tabla `cuentas_por_cobrar.certificaciones_fel`

Lleva `empresa_id` (FK `core.empresas`, on delete cascade), `politicaPorEmpresa()`, `...marcasDeTiempo` y `...autoria` (`creado_por` es quien la
registró).

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK. Únicos `(id, empresa_id)`, `(id, empresa_id, origen)` (regularizaciones, H3) y `(id, empresa_id, origen, medio)` (ventas), destinos de las llaves de §25.17.5 |
| `origen` | text | no | `in ('venta_formal', 'venta_de_control', 'regularizacion')` (§25.17.2). No se actualiza |
| `medio` | text | no | Cómo se registró: `in ('certificador', 'transcripcion', 'importacion')` (`importacion`: §25.20). Check `origen <> 'venta_de_control' or medio = 'transcripcion'`; `medio <> 'importacion' or origen = 'venta_formal'`. No se actualiza |
| `subtipo_de_importacion` | text | sí | `in ('xml', 'excel')`; check `(medio = 'importacion') = (subtipo_de_importacion is not null)`. No se actualiza (§25.20) |
| `importacion_id` | uuid | sí | El lote (§25.20.3). FK compuesta `(importacion_id, empresa_id)` → `importaciones_de_ventas (id, empresa_id)`, `no action`; índice parcial. Check `(medio = 'importacion') = (importacion_id is not null)`. No se actualiza |
| `autorizacion` | uuid | no | El número de autorización (UUID) del DTE. **Único `(empresa_id, autorizacion)`, total**: ni anulada se repite en la empresa |
| `tipo_dte` | text | no | `in ('FACT', 'FCAM', 'FPEQ', 'FCAP', 'FARP', 'FCRP', 'FPEC', 'FCPC', 'RECI')`, la lista de `formas_de_venta.tipo_dte` (§9.3); VCJ-14 suma las notas. **Sin los códigos derogados** (FAPE, FCPE, FACA, FCCA, FAAE, FCAE) mientras el usuario no conteste FEL-P6: lo recomendado es que esos históricos vayan solo al Libro de ventas. Falta cotejar la lista con la Documentación Técnica FEL vigente |
| `serie` | text | no | 1–20, tal como la dio el certificador o se transcribió. Formato `^[0-9A-F]{8}$`: aviso en la transcripción; check con `medio = 'certificador'` desde VCJ-17 (§25.7) |
| `numero` | text | no | 1–20; formato `^[0-9]{1,10}$`, igual que la serie. Único `(empresa_id, tipo_dte, serie, numero)`, el mismo criterio que el libro |
| `fecha_de_emision` | date | no | La fecha del DTE (antes `fecha_dte`), separada de la entrega. **Es la fecha de Guatemala** de `emitido_en` cuando esta existe (check de §25.17.4, F1): el XML lleva la hora con huso, y tomar la fecha en UTC corre al día siguiente lo emitido después de las 18:00 (y al mes siguiente lo del último día) |
| `emitido_en` | timestamptz | sí | Fecha y hora de emisión (`FechaHoraEmision`). **Obligatoria con `medio = 'certificador'`** (check, F5); en una transcripción el formulario la pide y la base admite nulo |
| `certificado_en` | timestamptz | sí | Fecha y hora de certificación |
| `nit_del_emisor` | text | no | 1–20; el NIT de la empresa al registrar, copiado (el DTE lo lleva y la bandeja lo cruza). El disparador `before insert` lo compara con `core.empresas.nit` de la empresa (H12). No se actualiza |
| `codigo_de_establecimiento` | integer | sí | `> 0`; el establecimiento del DTE (`CodigoEstablecimiento`). Obligatorio con `medio = 'certificador'` (check, F5); en una transcripción, lo pide el formulario |
| `nit_del_certificador` | text | sí | 1–20 |
| `nombre_del_certificador` | text | sí | 1–200 |
| `pdf_archivo_id` | uuid | sí | FK compuesta `(pdf_archivo_id, empresa_id)` → `core.archivos (id, empresa_id)`, `no action`. **Único parcial** `where pdf_archivo_id is not null` (sirve de índice; H1). El caso de uso exige `recurso_dueno = 'cuentas-por-cobrar.certificaciones-fel'`, `subido_por` = usuario de la transacción, que el archivo no esté en ninguna de las tres columnas de otra fila, PDF subido por `DocumentosProtegidos` y revisado con qpdf |
| `xml_archivo_id` | uuid | sí | Igual que el PDF, con su único parcial. Solo con `medio = 'certificador'` o con una importación `xml`, y **siempre** con esos dos (checks; FEL-P3, H5 y §25.20): el XML firmado es la prueba de que la SAT lo certificó. La clase `xml` de `core.archivos` llega con **ARC-X** (§25.20.9), antes de VCJ-17 (H11) |
| `documento_de_libro_id` | uuid | sí | Llave de identidad hacia el libro (§25.17.8). Único parcial `where documento_de_libro_id is not null` (sirve de índice) |
| `verificacion` | text | no | `in ('sin_verificar', 'verificado', 'con_diferencias', 'no_encontrado')`. Transiciones en §25.17.6 |
| `campos_con_diferencias` | text[] | sí | Lo que no coincidió en el último cruce (F2): subconjunto de `{tipo_dte, serie, numero, fecha_de_emision, nit_del_emisor, codigo_de_establecimiento, total, nit_del_receptor}`. Check `campos_con_diferencias <@ array[…]` y `(verificacion = 'con_diferencias') = (campos_con_diferencias is not null and cardinality(campos_con_diferencias) > 0)` |
| `verificado_por` | uuid | sí | FK `core.usuarios`; índice parcial. **Lo fija el disparador** con `app.usuario_id` (H4) |
| `verificado_en` | timestamptz | sí | Lo fija el disparador con `now()` |
| `verificado_con_lote_id` | uuid | sí | El lote de la bandeja con que se verificó (H7). FK compuesta `(verificado_con_lote_id, empresa_id)` → `libro_de_ventas.lotes_de_dte (id, empresa_id)`, `no action`; índice parcial. **Entra con la migración de VCJ-9**, porque la tabla de lotes nace con LV-4 |
| `escrita_por` | uuid | no | FK `core.usuarios`. Quien escribió **por última vez** los datos del DTE (al registrar y en cada corrección). La fija el disparador de §25.17.6, no el cliente |
| `estado_sat` | text | no | `in ('vigente', 'anulado')`, `default 'vigente'` |
| `anulado_en_la_sat_en` | timestamptz | sí | Fecha y hora de la anulación en la SAT (`FechaHoraAnulacion`; F6). Antes era `anulado_en_la_sat_el date` |
| `fecha_de_anulacion_sat` | date | sí | **Generada** `stored`: `(anulado_en_la_sat_en at time zone 'America/Guatemala')::date` (la función `timezone(text, timestamptz)` es inmutable). Es la que usan las listas y el período |
| `motivo_de_anulacion_sat` | text | sí | 1–255, el que va en la anulación |
| `medio_de_anulacion` | text | sí | `in ('certificador', 'transcripcion')` |
| `anulacion_registrada_por`, `anulacion_registrada_en` | uuid, timestamptz | sí | FK `core.usuarios`. Las fija el disparador (H4) |
| `anulacion_archivo_id` | uuid | sí | La constancia de la anulación (PDF), como `pdf_archivo_id`, con su único parcial. Se puede agregar **después** de anotar la anulación, una sola vez (de nulo a un valor; H12) |

**Contingencia (F9):** un DTE emitido en contingencia lleva el **número de acceso** del emisor hasta certificarse. La columna
`numero_de_acceso` entra cuando se programe `en_contingencia` (P-1); no ahora.

**Lo que no lleva, a propósito:** montos, cliente, NIT ni nombre del receptor. Están en el documento dueño (la venta o la regularización), que tiene
RLS por caja; repetirlos aquí los dejaría a la vista de toda la empresa (§25.17.6). La verificación los compara leyendo el dueño.

#### 25.17.4 Checks e índices

```sql
-- Del certificador o importada desde su XML: los datos obligatorios del XML y el XML mismo (seguridad H8.5 y H5;
-- contador F5; importación, §25.20)
check ((medio <> 'certificador' and subtipo_de_importacion is distinct from 'xml')
       or (num_nonnulls(certificado_en, nit_del_certificador, emitido_en, codigo_de_establecimiento, xml_archivo_id) = 5))
check (xml_archivo_id is null or medio = 'certificador' or subtipo_de_importacion = 'xml')
check ((medio = 'importacion') = (subtipo_de_importacion is not null))
check ((medio = 'importacion') = (importacion_id is not null))
check (medio <> 'importacion' or origen = 'venta_formal')
-- La fecha del DTE es la de Guatemala (contador F1)
check (emitido_en is null or fecha_de_emision = (emitido_en at time zone 'America/Guatemala')::date)
-- Un archivo, un solo papel en la fila (seguridad H1)
check (pdf_archivo_id is null or xml_archivo_id is null or pdf_archivo_id <> xml_archivo_id)
check (pdf_archivo_id is null or anulacion_archivo_id is null or pdf_archivo_id <> anulacion_archivo_id)
check (xml_archivo_id is null or anulacion_archivo_id is null or xml_archivo_id <> anulacion_archivo_id)
-- Verificación (seguridad H4 y H5)
check ((verificacion = 'sin_verificar') = (verificado_en is null))
-- Nacen sin verificar solo la transcripción y la importación desde Excel (§25.20)
check (verificacion <> 'sin_verificar' or medio = 'transcripcion' or subtipo_de_importacion = 'excel')
-- Verificado sin persona: solo la prueba criptográfica (certificador o XML importado)
check (verificacion = 'sin_verificar' or verificado_por is not null
       or (verificacion = 'verificado' and (medio = 'certificador' or subtipo_de_importacion = 'xml')))
check (verificado_por is null or verificado_por <> escrita_por)       -- SEG-NC5 a, sin excepción para el Excel (I-1 b recomendada, §25.23 H-I1); solo con I-1 a sumaría «or subtipo_de_importacion = 'excel'»
check (verificado_por is null or verificado_con_lote_id is not null)       -- H7, desde VCJ-9: toda verificación de una persona cita su lote
-- Anulación (contador F6)
check ((estado_sat = 'anulado') = (num_nonnulls(anulado_en_la_sat_en, motivo_de_anulacion_sat,
       medio_de_anulacion, anulacion_registrada_por, anulacion_registrada_en) = 5))
check (anulacion_archivo_id is null or estado_sat = 'anulado')
-- Formato, solo del certificador y solo desde VCJ-17, tras cotejar la Documentación Técnica FEL (contador F7)
check (medio <> 'certificador' or (serie ~ '^[0-9A-F]{8}$' and numero ~ '^[0-9]{1,10}$'))
```

El check del lote (H7) entra con la migración de VCJ-9, junto con su columna; el de formato, con la de VCJ-17. Los demás van en la `0000` de
VYC-E1.

- **Una certificación del certificador nace verificada** (`verificado_en = certificado_en`, `verificado_por` nulo): la respuesta firmada del
  certificador, con su XML guardado, es la prueba. **Pero se vuelve a cruzar** con la bandeja (H5, §25.17.8): si no coincide pasa a
  `con_diferencias` o `no_encontrado`, con `verificado_por` de quien corrió el cruce. La que se transcribe nace `sin_verificar` y se verifica contra la
  bandeja.
- **Únicos de archivo (H1):** `certificaciones_fel_pdf_unico (pdf_archivo_id) where pdf_archivo_id is not null`, y lo mismo para
  `xml_archivo_id` y `anulacion_archivo_id`, como `bancos` (conciliaciones y saldos iniciales) y `activos-fijos` (`boletas_firmadas_archivo_unico`).
  Que un archivo no esté en **otra columna** de otra fila (el PDF de una como XML de otra) no lo puede decir un único: lo cuida el caso de uso
  (§25.17.7), y lo respalda que el archivo deba estar subido por el mismo usuario.
- **Índices:** los de los únicos; `(empresa_id, verificacion) where verificacion <> 'verificado'` (la lista «Por verificar», que también
  sirve a «Transcritas no encontradas en la SAT»); `(empresa_id, estado_sat, fecha_de_emision)`; `(empresa_id, fecha_de_emision)` para el reporte;
  `(verificado_con_lote_id) where verificado_con_lote_id is not null` (FK).
- **Dos empresas con el mismo NIT** en una cuenta podrían transcribir el mismo UUID, cada una en la suya (el único es por empresa, como el del libro).
  Lo detecta la bandeja del libro con `registrado_en_otra_empresa` (§7.4 de ese diseño), sin cambio.

#### 25.17.5 Cómo la usan la venta y la regularización

Cada documento **apunta** a su certificación. La certificación se inserta primero y el documento después (o se actualiza, en la transacción 2 del
certificador), siempre en la misma transacción.

| Tabla | Columna y llave | Checks |
|---|---|---|
| `ventas` | `certificacion_id` uuid nulo. Dos columnas **generadas**: `origen_de_certificacion` (`case clase when 'formal' then 'venta_formal' else 'venta_de_control' end`) y `medio_de_certificacion` (`case when estado_fiscal in ('certificado', 'aceptado') then 'certificador' when estado_fiscal = 'importado' then 'importacion' else 'transcripcion' end`; §25.20). FK compuesta `(certificacion_id, empresa_id, origen_de_certificacion, medio_de_certificacion)` → `certificaciones_fel (id, empresa_id, origen, medio)`, `no action`. **Único `(certificacion_id)`** | `clase <> 'formal' or (estado_fiscal in ('certificado', 'aceptado', 'transcrito', 'importado')) = (certificacion_id is not null)` y `clase <> 'control' or (motivo_de_control is not distinct from 'fel_externa') = (certificacion_id is not null)` |
| `regularizaciones` | `certificacion_id` uuid **no nulo** (la regularización nace con el DTE, §3.7 paso 4) y `origen_de_certificacion` text **no nulo**, columna normal (H3). FK compuesta `(certificacion_id, empresa_id, origen_de_certificacion)` → único nuevo `certificaciones_fel (id, empresa_id, origen)`, `no action`. **Único `(certificacion_id)`**. Ninguna de las dos se actualiza (fuera de la lista de `update`) | `origen_de_certificacion in ('regularizacion', 'venta_de_control')`: la base impide que una regularización tome la certificación de una venta formal. Que la venta de control esté incluida en esa misma regularización sigue en el dominio |

Así la base garantiza tres cosas que antes daban los checks de §25.7: una venta formal certificada siempre tiene su DTE, una pendiente nunca lo
tiene, y una venta `transcrito` **no puede** apuntar a una certificación que diga venir del certificador (ni al revés), porque `medio` entra en la
llave. Una certificación nunca sirve a dos ventas ni a dos regularizaciones (únicos). Que una venta de control y otra formal no compartan
certificación lo cuida `origen` en la llave.

**Pasar de `certificado` a `aceptado`** no cambia `medio_de_certificacion`, así que la llave se sostiene. **Corregir una transcripción** cambia la
fila de la certificación, no el `certificacion_id` de la venta (§25.17.7).

**La venta no suelta ni cambia su certificación (`seguridad`, H2).** Los checks aceptan el par (`por_certificar`, nulo), así que sin más una
venta `transcrito` podría volver a «pendiente» y dejar su certificación huérfana, con el documento del libro vivo, para que otra la tome.
Disparador `before update` **`cuentas_por_cobrar.proteger_certificacion_de_venta`** en `ventas` (segunda excepción a §9.0, por la misma razón: el
privilegio por columna no mira el valor anterior), en la `0001` de VYC-E1:

1. `certificacion_id` solo pasa **de nulo a un valor**; nunca a nulo ni a otro valor.
2. `estado_fiscal` no sale de {`certificado`, `aceptado`, `transcrito`, `importado`}, salvo `certificado` → `aceptado`; y nunca **entra** a
   `importado` por un `update` (solo nace así, §25.20).

Mismo SQLSTATE y mismo error que el de la certificación (`certificacion_fel_inmutable`). En `regularizaciones` no hace falta disparador: las dos
columnas quedan fuera de la lista de `update`. Pruebas de API y con SQL directo como `arrancar_app`: soltar la certificación, cambiarla por otra,
volver de `transcrito` a `por_certificar`. Y una prueba de que la llave compuesta **se revisa de nuevo** al cambiar `estado_fiscal` (la columna
generada cambia y la llave la sigue), como pidió `seguridad`. La lista «Certificaciones sin documento» de §25.17.9 es el control de que nada se
escapó.

#### 25.17.6 RLS, privilegios y disparador

**RLS solo por empresa, sin alcance por caja.** **[decisión del arquitecto]** Quien verifica contra la bandeja (normalmente el contador, que usa el
Libro de ventas con RLS por empresa) tiene que ver todas las certificaciones, y el único por autorización no debe depender de lo que el usuario
ve. La tabla no tiene montos ni clientes (§25.17.3), y **sus archivos solo se bajan por la ruta del documento dueño** (`GET …/ventas/:id/dte`,
`GET …/regularizaciones/:id/dte`), que primero carga el dueño con su RLS de caja (H10 de `seguridad`). No hay ruta genérica por id de certificación
ni de archivo. El DTO de la certificación viaja solo dentro del DTO del dueño, salvo en el reporte de FEL-P4, y **nunca lleva ids de archivo**
(`pdf_archivo_id`, `xml_archivo_id`, `anulacion_archivo_id`): dice solo si hay PDF, XML o constancia (`seguridad`, H1). Esta decisión vale con H1,
H6 y H9 corregidos; si alguno se cae, se revisa.

**Privilegios (`RESTRICCIONES_DE_PRIVILEGIOS`, §9.0):** sin `delete`. `update` solo en `tipo_dte`, `autorizacion`, `serie`, `numero`,
`fecha_de_emision`, `emitido_en`, `certificado_en`, `codigo_de_establecimiento`, `nit_del_certificador`, `nombre_del_certificador`, `pdf_archivo_id`,
`documento_de_libro_id`, `verificacion`, `campos_con_diferencias`, `verificado_por`, `verificado_en`, `verificado_con_lote_id`, `escrita_por`,
`estado_sat` y las seis de la anulación (`anulado_en_la_sat_en`, `motivo_de_anulacion_sat`, `medio_de_anulacion`, `anulacion_registrada_por`,
`anulacion_registrada_en`, `anulacion_archivo_id`), más `actualizado_*`. **Nunca** `id`, `empresa_id`, `origen`, `medio`, `nit_del_emisor`,
`xml_archivo_id`, `subtipo_de_importacion`, `importacion_id` ni `creado_*`. **Sobre el migrador** (pregunta de `seguridad`): `sentenciasDeRestriccion(esquema, rol)`
(`core/base-datos/privilegios-restringidos.ts`) filtra por el prefijo `<esquema>.` y `otorgarPermisosAplicacion` la llama en cada esquema, así que
una entrada `'cuentas_por_cobrar.certificaciones_fel'` **sí se aplica**. Lo que hay que cambiar es el comentario del archivo, que dice «tablas de
`core`», y la prueba que clasifica las tablas, para que también exija clasificar las de los módulos que entran ahí (§9.0). Es parte de VYC-E1.

**Disparadores de `certificaciones_fel`.** Son una excepción a «no se agrega disparador» de §9.0, porque el permiso por columna no distingue
filas ni valores anteriores. Los dos van en la migración `--custom` `0001` de VYC-E1, pertenecen al propietario, son **`security invoker`** (no
`security definer`) y llevan `set search_path = ''`. Si `app.usuario_id` está vacío, **fallan cerrados** (`seguridad`, H4 y H12).

**`before insert` `cuentas_por_cobrar.preparar_certificacion_fel`:**

1. Fija `escrita_por` con `app.usuario_id` (ya no lo pone el caso de uso; si viene otro valor, lo rechaza).
2. `nit_del_emisor` debe ser igual a `core.empresas.nit` de `new.empresa_id`, comparados ya normalizados (la RLS de `core.empresas` deja leer las
   de la cuenta). Empresa sin NIT: falla.
3. Con `medio = 'transcripcion'` o una importación `excel`: `verificacion = 'sin_verificar'`, `verificado_*` y `campos_con_diferencias` nulos,
   `estado_sat = 'vigente'` y las columnas de la anulación nulas. Una transcripción **no puede nacer verificada** con el id de un compañero.
4. Con `medio = 'certificador'`: `verificacion = 'verificado'`, `verificado_por` nulo, `verificado_en = certificado_en`. Con una importación
   `xml`: igual, con `verificado_en = now()` (el momento en que se validó la firma; §25.20.6).
5. Con `medio = 'importacion'`: el lote (`importacion_id`) existe, es de la empresa y su `subtipo` es el de la fila; su `creado_por` es
   `app.usuario_id` (solo quien importa el lote escribe sus filas), y el lote se creó **en la misma transacción**
   (`creado_en = transaction_timestamp()`): ninguna certificación se cuelga después de un lote viejo (`seguridad` H-I13).

**`before update` `cuentas_por_cobrar.proteger_certificacion_fel`:**

1. **Inmutables siempre** (además del privilegio): `id`, `empresa_id`, `origen`, `medio`, `subtipo_de_importacion`, `importacion_id`,
   `nit_del_emisor`, `xml_archivo_id`, `creado_*`.
2. Los **datos del DTE** (`tipo_dte` a `pdf_archivo_id` de la lista de arriba) solo cambian si `old.medio = 'transcripcion'` o
   `old.subtipo_de_importacion = 'excel'` (§25.20),
   `old.verificacion in ('sin_verificar', 'con_diferencias', 'no_encontrado')` y `old.estado_sat = 'vigente'`. Cuando cambian, **el disparador**
   fija `new.escrita_por` con `app.usuario_id`, `new.verificacion = 'sin_verificar'` y anula `verificado_*` y `campos_con_diferencias`, aunque la
   sentencia diga otra cosa: lo corregido se vuelve a verificar. Mira `new`, no solo `old`, así que corregir y dejar `verificado` en la misma
   sentencia no pasa.
3. `escrita_por` no cambia por otro camino.
4. Si cambia `verificacion` (sin la regla 2), el disparador fija `verificado_por` con `app.usuario_id` y `verificado_en` con `now()`, y la
   transición tiene que estar en la tabla de abajo. Con `verificado_con_lote_id` (desde VCJ-9), comprueba que el `creado_por` del lote
   (`libro_de_ventas.lotes_de_dte`) **no sea** `escrita_por` (H7) **ni** el `creado_por` del lote de importación (`importaciones_de_ventas`), en
   todos los medios y sin excepción para el Excel (`seguridad` H-I1).
5. `estado_sat` solo pasa de `vigente` a `anulado`; al pasar, fija `anulacion_registrada_por` y `anulacion_registrada_en`. Las columnas de la
   anulación no cambian una vez escritas, salvo `anulacion_archivo_id`, que puede pasar **una vez** de nulo a un valor (la constancia llega
   después).
6. `documento_de_libro_id` solo pasa de nulo a un valor, o cambia junto con una corrección de la regla 2 (el libro anula el documento viejo y crea
   otro, §25.17.7).

**Transiciones de `verificacion`** (todo lo que no está, se rechaza):

| Medio | De | A | Quién o qué |
|---|---|---|---|
| `transcripcion` | `sin_verificar` | `verificado`, `con_diferencias` | El cruce con un lote (`VerificarCertificaciones`), por alguien que no es `escrita_por` ni importó el lote |
| `transcripcion` | `sin_verificar` | `no_encontrado` | A mano, quien verifica, citando un lote que cubre el mes de `fecha_de_emision` (el dominio revisa `emision_desde`/`emision_hasta`) |
| `transcripcion` | `no_encontrado` | `verificado`, `con_diferencias` | Un cruce posterior que sí lo encuentra (la bandeja del mes llegó incompleta) |
| `transcripcion` | `con_diferencias`, `no_encontrado` | `sin_verificar` | Solo la corrección (regla 2) |
| `transcripcion` | `verificado` | — | Final |
| `certificador` | `verificado` | `con_diferencias`, `no_encontrado` | El cruce (H5); no se corrige: lo resuelve la anulación o soporte |
| `certificador` | `con_diferencias`, `no_encontrado` | `verificado` | Un cruce posterior que coincide |
| `importacion` `xml` | Las mismas tres filas que `certificador` | | Nace verificada de forma provisional (firma validada) y el cruce la revisa; no se corrige (§25.20.6) |
| `importacion` `excel` | Las mismas cinco filas que `transcripcion` | | Con I-1 b (recomendada), igual que la transcripción: quien importó no la verifica, ni por el cruce ni con un lote de la bandeja que haya subido él (§25.20.6). Con I-1 a, el cruce la verificaría aunque lo corra quien importó |

El SQLSTATE propio (un código de la clase `P0` reservado para Arrancar, que el traductor de errores conoce) sale como
`certificacion_fel_inmutable` (409) **sin el texto de PostgreSQL**; nunca cae en el manejo de `42501`. Pruebas con SQL directo como `arrancar_app`
para cada regla y cada transición prohibida.

#### 25.17.7 Quién escribe

| Acción | Caso de uso (permiso) | Qué escribe |
|---|---|---|
| **Transcribir** una venta formal `transcrito` (VCJ-9) | `RegistrarVenta`, `EntregarVenta` o «Transcribir autorización» de la bandeja (`dte.transcribir`) | Inserta la certificación (`medio = 'transcripcion'`, `sin_verificar`), con PDF si lo suben; ordena `libro-de-ventas.registrar_documento` en la misma transacción y guarda `documento_de_libro_id`; la venta pasa a `transcrito` con su `certificacion_id`. Audita `transcribir` |
| Transcribir el DTE externo de una venta de control | `RegistrarVenta` con `fel_externa` (`ventas.vender-control`) | Inserta la certificación (`venta_de_control`), sin documento en el libro (§3.7) |
| **Certificar** con el certificador (VCJ-17) | Transacción 2 de §16.2 | Con la respuesta de `facturacion-fel.emitir` inserta la certificación (`medio = 'certificador'`, verificada, con su XML) y, por NC-P10 a, registra en el libro y crea el cargo; la venta pasa a `certificado`. **`facturacion-fel` no escribe en este esquema**: el módulo no se importa ni tiene tablas en `usaTablasDe`, y su respuesta es un dato del mediador. **Los datos de la fila salen del XML certificado**, no de campos sueltos de la respuesta (H5; lo cumple el diseño de `facturacion-fel`). Audita `certificar` con la venta y quién lo pidió (H13) |
| **Corregir** una transcripción | `CorregirTranscripcion` (`dte.transcribir`; quien corrige debe **ver el documento dueño** con su RLS de caja, como en H6) | Solo sin verificar, con diferencias o no encontrada, y vigente (disparador). **Solo corrige la identidad del DTE**, nunca el monto ni el receptor del dueño (F2, abajo). Si cambia lo que el libro guarda, ordena al libro anular el documento con `error_de_captura` (no ocupa el número) y registrar el bueno, y actualiza la fila y `documento_de_libro_id` **en una sola sentencia**, para que la llave de identidad se revise al final. **Período declarado (F4):** hereda las reglas del libro para anular y registrar en un mes ya presentado en el SAT-2237 (con el control de períodos encendido, el libro lo frena y la corrección falla con su error; apagado, avisa que hay que rectificar la declaración, y la contabilidad lleva la diferencia a `iva_por_rectificar`, V-5). La corrección no se salta ese control. Audita `corregir` con antes y después |
| **Verificar** | `VerificarCertificaciones` (`dte.verificar`, ya declarado en §14.1) | §25.17.8 |
| **Anular en la SAT** | `AnularVenta` (`ventas.anular`), `AnularRegularizacion` (`regularizaciones.anular`) | §25.17.9 |

**Contrato con `facturacion-fel`** (amplía §16.1; lo confirma el diseño de ese módulo): `emitir` responde, además de lo que ya decía,
`tipoDte`, `fechaDeEmision`, `emitidoEn`, `certificadoEn`, `nitDelCertificador`, `nombreDelCertificador`, `codigoDeEstablecimiento`,
`pdfArchivoId` y `xmlArchivoId` (archivos de la empresa con `recurso_dueno = 'cuentas-por-cobrar.certificaciones-fel'`); `anular` responde
`anuladoEn` (fecha y hora, F6), `motivo` y `constanciaArchivoId`.

**Enlazar un archivo (`seguridad`, H1).** Todo caso de uso que pone `pdf_archivo_id`, `xml_archivo_id` o `anulacion_archivo_id` exige, en la misma
transacción: `recurso_dueno = 'cuentas-por-cobrar.certificaciones-fel'`; `subido_por` = usuario de la transacción (en VCJ-17, quien pidió la
certificación, porque `facturacion-fel` sube el archivo en su nombre); y que el archivo **no esté** en ninguna de las tres columnas de otra
certificación (consulta previa; los únicos parciales de §25.17.4 son el respaldo). Si falla: `archivo_no_disponible` (409), sin decir de quién es.

**Diferencia en el documento dueño (`contador-guatemala`, F2).** Si el cruce encuentra el DTE con la misma identidad (tipo, serie, número,
fecha, NIT del emisor) pero **otro total o NIT del receptor**, la que está mal es la venta (o la regularización), no la certificación: manda el
DTE, que es el documento fiscal. Esas diferencias quedan en `campos_con_diferencias` (`total`, `nit_del_receptor`), y `CorregirTranscripcion`
con una corrección que **no cambia** ningún dato de identidad responde **`diferencia_en_el_documento`** (409): «La diferencia está en la venta, no
en el DTE. Anule la venta y regístrela bien, o anule el DTE en la SAT y emita otro (o una nota de crédito)». **Nunca se edita el monto.** Si la
identidad también difiere (por ejemplo, se transcribió el UUID de otra venta, H10), corregir la identidad sí procede.

#### 25.17.8 Libro de ventas y bandeja de DTE emitidos

**El libro conserva sus columnas.** `libro_de_ventas.documentos.autorizacion_fel`, `tipo_dte`, `serie`, `numero` y `fecha_emision` (LV-2, ya
programado) **se quedan**: son el registro fiscal, sirven también para el papel y para lo que se registra desde la bandeja sin venta, y el libro no
puede leer este esquema. `dte_emitidos` también conserva las suyas: es la fila de la SAT tal como llegó.

**Que digan lo mismo lo garantiza una llave de identidad.** LV-C suma al libro el único `documentos_identidad_fel_unica (id, empresa_id,
autorizacion_fel, tipo_dte, serie, numero, fecha_emision)`; como `id` es la PK, no puede fallar con datos existentes. `certificaciones_fel` pone la
FK compuesta `(documento_de_libro_id, empresa_id, autorizacion, tipo_dte, serie, numero, fecha_de_emision)` → ese único, `no action`. Así **la base
impide ligar una certificación con un documento del libro de otra autorización, serie, número o fecha**. Eliminar en el libro un documento ligado
falla por la llave, como ya pasaba con `ventas.documento_de_libro_id`: el libro lo traduce a `documento_con_venta`.

| Caso | Qué pasa |
|---|---|
| Venta formal (transcrita o certificada) | El libro recibe el documento por `registrar_documento` (§13.1) y la certificación guarda `documento_de_libro_id` |
| La bandeja trae un DTE que ya está en el libro por una venta | A-8 sin cambio: el libro liga la fila de `dte_emitidos` al documento existente, en vez de dar `documento_repetido` |
| La bandeja trae un DTE de una **venta de control** (`fel_externa`) | El libro pregunta por el mediador `cuentas-por-cobrar.certificaciones_por_autorizacion({ autorizaciones })` → `[{ autorizacion, origen, ligadaAlLibro }]`, solo si Ventas y cobros está activo. Con `venta_de_control` sin libro, la fila queda «Corresponde a una venta de control» y se resuelve con `RegularizarVentas` (§3.7). Con el módulo apagado, el libro sigue como hoy |
| La bandeja trae un DTE que no está en ninguna parte | El libro lo registra como hoy; no nace certificación: la tabla es solo de lo que emitió o registró Ventas y cobros |

**Verificar** (`VerificarCertificaciones`, `dte.verificar`; en la bandeja «Por verificar» y después de importar un lote): Ventas y cobros **lee**
`libro_de_ventas.dte_emitidos` (permitido por `usaTablasDe`, solo desde `infraestructura`) por `(empresa_id, autorizacion)` y compara tipo, serie,
número, fecha, NIT del emisor, establecimiento y, del documento dueño, total y NIT del receptor. Todo igual: `verificado`. Algo distinto:
`con_diferencias`, con `campos_con_diferencias` y la lista en la pantalla. `no_encontrado` lo marca a mano quien verifica, citando un lote que ya
cubre ese mes. `verificado_por` lo fija el disparador y, por SEG-NC5 a, no puede ser `escrita_por` (check). **No hace falta evento nuevo del
libro.** Con los hallazgos de §25.18:

- **También cruza las del certificador** (H5): una fila `medio = 'certificador'` que no está en la bandeja de un mes cubierto, o que difiere, pasa
  a `no_encontrado` o `con_diferencias` (transiciones de §25.17.6) y sale en la lista que no se apaga «Del certificador y no están en la bandeja o
  tienen diferencias». No se corrige: se investiga con el certificador y, si el DTE no existe, se anula la venta.
- **Sin acceso al dueño no se verifica** (H6): si el documento dueño no es visible para quien verifica (RLS de caja, sin `cajas.ver-todas`), la
  fila **no cambia** y sale como «Sin acceso al documento» en la lista, con la marca **PARCIAL** de S-12. Un dueño nulo por RLS nunca cuenta como
  «todo igual», y la RLS de la caja no se abre para esto (nada `security definer`). Prueba: un verificador sin la caja B no puede verificar la
  certificación de B.
- **El lote queda citado** (H7): `verificado_con_lote_id` guarda el lote de `libro_de_ventas.lotes_de_dte` contra el que se cruzó, y quien
  importó ese lote (`creado_por`) no puede ser `escrita_por` (disparador). La auditoría de `verificar` lleva el estado anterior, el lote y el
  `sha256` del archivo de ese lote.

#### 25.17.9 Anulación en la SAT

La anulación de un DTE **se anota en su misma fila**: no nace otra certificación ni se borra nada.

| Medio | Cómo | Qué queda |
|---|---|---|
| Certificador (VCJ-17) | `AnularVenta` valida y, **fuera de la transacción**, pide `facturacion-fel.anular` (anulación firmada, art. 9); en la transacción siguiente escribe la anulación con `medio_de_anulacion = 'certificador'`, ordena al libro anular el documento con `fel_anulada_en_la_sat` y anula la venta con sus efectos (§11.2) | La constancia que devuelva el certificador |
| Transcripción (VCJ-9) | La empresa anuló el DTE en el portal de la SAT o con su certificador. `AnularVenta` (o `AnularRegularizacion`) pide la fecha y el motivo de la SAT y la constancia en PDF, y hace lo mismo en una sola transacción, con `medio_de_anulacion = 'transcripcion'` | La constancia subida, si la hay |
| Fuera de plazo | No se anula: nota de crédito (§11.2, VCJ-14), que tendrá su propia certificación (`devolucion`) | — |

La transcripción pide **fecha y hora** de la anulación (`FechaHoraAnulacion` de la constancia, F6); el período lo da `fecha_de_anulacion_sat`, que
es la de Guatemala. La constancia se puede subir después, una vez (§25.17.6, regla 5).

**Listas de control que no se apagan** (en la bandeja «Por certificar», ordenadas por antigüedad, con la marca PARCIAL si quien mira no ve todas
las cajas):

| Lista | Qué muestra | De |
|---|---|---|
| **Anulados en la SAT y vigentes en Ventas** | `dte_emitidos.estado_sat = 'anulado'` con certificación vigente. No se anula solo: la anulación de la venta toca inventario y caja | Ya estaba |
| **Anulados en Ventas y vigentes en la SAT** | Lo contrario | Ya estaba |
| **Transcritas no encontradas en la SAT** | `medio = 'transcripcion'` y `verificacion = 'no_encontrado'`. El libro declara una factura que la SAT no tiene y el cliente no tiene documento válido (CT art. 85, núm. 1) | `contador-guatemala`, F3 |
| **Del certificador y no están en la bandeja o tienen diferencias** | `medio = 'certificador'` y `verificacion in ('con_diferencias', 'no_encontrado')` | `seguridad`, H5 |
| **Certificaciones sin documento** | Certificaciones a las que no apunta ninguna venta ni regularización (no debería haber: el control de H2) | `seguridad`, H2 |
| **Sin acceso al documento** | Las que quien verifica no pudo cruzar por la RLS de caja | `seguridad`, H6 |

Auditoría: `anular`, en `cuentas-por-cobrar.certificaciones-fel`, con la certificación antes; la venta audita su propia anulación como ya estaba
(§14.2).

#### 25.17.10 Columnas que salen de otras tablas, y las que se quedan

| Tabla | Sale | Por qué |
|---|---|---|
| `ventas` (§9.8, §25.7) | `autorizacion_externa`, `autorizacion_fel`, `serie_dte`, `numero_dte`, `fecha_dte`, `certificado_en`, `nit_del_certificador`, `nombre_del_certificador`, `dte_archivo_id`, `documento_de_libro_id`; el índice `(empresa_id, serie_dte, numero_dte)` y los tres checks del DTE de §25.7 | Pasan a `certificaciones_fel`. `documento_de_libro_id` también: el documento del libro es el registro del DTE, y tenerlo en un solo lugar permite corregir una transcripción en una sentencia |
| `ventas`, privilegios (§9.0) | De la lista de `update` salen esas columnas | Entra `certificacion_id` |
| `regularizaciones` (§9.11) | `autorizacion_fel` y `documento_de_libro_id` (con su único) | Igual; entran `certificacion_id` y `origen_de_certificacion` (H3), **fuera** de la lista de `update` |
| `dte_de_ventas` (§9.11, §9.0, §24.4) | **La tabla entera** | La reemplaza `certificaciones_fel`, con el mismo fin (una autorización, un solo uso) y más datos |
| `cobros` (§24.8, letra F) | `numero_de_dte_de_anticipo`, que no se programa con VU-P6 en b | Cuando se reabra, el recibo de anticipo usa `certificaciones_fel` (dictamen F5) |

| Se queda | Dónde | Por qué |
|---|---|---|
| `estado_fiscal` | `ventas` | Es el estado del proceso de la venta: `por_certificar`, `en_contingencia` y `rechazado` no tienen certificación |
| `tipo_dte`, `modo_fel`, `conexion_fel_id` | `formas_de_venta` | Configuración: qué DTE emitirá la forma, no un DTE emitido |
| `autorizacion_fel`, `tipo_dte`, `serie`, `numero`, `fecha_emision` | `libro_de_ventas.documentos`, `dte_emitidos` | Registro fiscal y fila de la SAT (§25.17.8), atados por la llave de identidad |
| `serie_fel`, `numero_fel`, `autorizacion_fel` | Inventarios y Activos fijos | Son DTE que esos módulos registran por su cuenta, fuera de este diseño. Si el usuario quiere el mismo trato allí, es un diseño aparte |

#### 25.17.11 Permisos, auditoría, errores, Excel y pantallas

- **Permisos:** ninguno nuevo. Transcribir y corregir: `dte.transcribir`; verificar: `dte.verificar` (§14.1); anular: el de la anulación del
  documento dueño; el reporte de FEL-P4: `reportes-de-ventas.ver` y `.exportar`.
- **Auditoría permanente:** el recurso **`cuentas-por-cobrar.certificaciones-fel`** se suma a `core.recursos_de_auditoria_permanente` en la
  migración `0001` de VYC-E1, con el motivo de §9.12. Acciones: `transcribir` (datos escritos), `corregir` (antes y después, también el
  `documento_de_libro_id` viejo y el nuevo), `verificar` (estado anterior, lote y `sha256` del archivo del lote, H7), `anular` (la certificación
  antes) y **`certificar`** (la respuesta del certificador, con la venta y quién lo pidió; H13: es barato y la fila es permanente).  Como el DTO, la entrada no lleva ids de archivo (H1).
- **Errores nuevos:** `autorizacion_ya_registrada` (23505 del único por autorización; reemplaza el uso repetido de `dte_de_ventas`) con un
  **mensaje genérico** que no nombra la venta ni la caja dueña (H9): «Esa autorización ya está registrada en la empresa. Si es suya, pida a quien
  verifica los DTE que lo revise»; `dte_repetido` (23505 de tipo, serie y número, igual de genérico); `certificacion_fel_inmutable` (409,
  disparadores, sin el texto de PostgreSQL); `certificacion_no_coincide_con_el_libro` (23503 de la llave de identidad: un fallo de programación, no
  del usuario); `certificacion_de_otro_documento` (dominio, §25.17.5); **`diferencia_en_el_documento`** (409, F2); **`archivo_no_disponible`**
  (409, H1). `dte_ya_en_el_libro` sigue igual.
- **Autorización apartada por otro (H10):** quien choca con `autorizacion_ya_registrada` no puede seguir, y la otra fila saldrá `con_diferencias`
  al cruzar (su total no es el del DTE). Quien verifica la encuentra buscando la autorización en «Por verificar» y la corrige quien ve su dueño
  (corregir la identidad libera el UUID, porque cambia en la misma sentencia). **No** se guarda el intento fallido como fila: el único lo rechaza y
  la transacción se deshace; guardarlo exigiría escribir fuera de ella. La auditoría permanente de la fila apartada dice quién la escribió.
- **Excel:** _cambiado el 2026-11-29 (respuesta del usuario a FEL-P5)._ Las certificaciones no se importan solas: se importan **ventas ya
  certificadas en otro sistema**, desde su XML o desde Excel, y cada una nace con su venta y su certificación `medio = 'importacion'` (§25.20).
  Las autorizaciones sueltas siguen entrando por la bandeja del libro. Sin exportación propia de certificaciones salvo el reporte de FEL-P4.
- **Rótulos (H8),** en `presentacion-de-certificacion.ts`, con una prueba por combinación. «Anulado en la SAT» se antepone a cualquiera:

| `medio` | `verificacion` | Rótulo |
|---|---|---|
| `certificador` | `verificado` | «Certificado» (o «Aceptado», según la venta) |
| `certificador` | `con_diferencias` | «Certificado: con diferencias con la SAT» |
| `certificador` | `no_encontrado` | «Certificado: no aparece en la SAT» |
| `transcripcion` | `sin_verificar` | «Transcrito: sin verificar con la SAT» |
| `transcripcion` | `con_diferencias` | «Transcrito: con diferencias con la SAT» |
| `transcripcion` | `no_encontrado` | «Transcrito: no encontrado en la SAT» |
| `transcripcion` | `verificado` | «Transcrito y verificado con la SAT» (nunca solo «Certificado») |
| `importacion` `xml` | `verificado` | «Importado de otro sistema (XML firmado)» |
| `importacion` `xml` | `con_diferencias`, `no_encontrado` | «Importado (XML): con diferencias con la SAT» / «… no aparece en la SAT» |
| `importacion` `excel` | `sin_verificar` | «Importado de otro sistema: sin verificar con la SAT» |
| `importacion` `excel` | `verificado` | «Importado de otro sistema y verificado con la SAT» |
| `importacion` `excel` | `con_diferencias`, `no_encontrado` | «Importado (Excel): con diferencias con la SAT» / «… no encontrado en la SAT» |
| cualquiera, con `estado_sat = 'anulado'` | — | «Anulado en la SAT el …» y el rótulo de arriba |

- **Descarga del PDF transcrito (H8):** `Content-Disposition: attachment` con un nombre que lleva el estado (por ejemplo
  `dte-transcrito-sin-verificar-<serie>-<numero>.pdf`), `X-Content-Type-Options: nosniff` y `Content-Security-Policy: sandbox`. El PDF que subió el
  usuario puede decir «Certificado»; fuera de la pantalla, el nombre del archivo es el aviso. El XML (VCJ-17) se sirve igual, solo como `attachment`
  y por la ruta del dueño (H11).
- **Reporte de FEL-P4 (H9):** siempre muestra medio y verificación; **la referencia del documento** solo si su dueño es visible (unión con la RLS de
  la venta o la regularización); si no, «Documento de otra caja», con la marca PARCIAL de S-12. Sin ids de archivo. Quién lo ve, FEL-P8.
- **Pantallas:** en la ficha de la venta y de la regularización, un bloque «Certificación FEL» (`DatosDelRegistro`) con todo lo de §25.17.3, el
  rótulo y la descarga por la ruta del dueño. La bandeja «Por certificar» suma la pestaña **«Por verificar»** (sin verificar, con diferencias y no
  encontradas), y las listas de §25.17.9. Una venta con diferencias en el documento muestra el texto de `diferencia_en_el_documento` con las dos
  salidas. La presentación vive en `presentacion-de-venta.ts` y suma `presentacion-de-certificacion.ts`, con pruebas.

#### 25.17.12 Pasos (un commit cada uno; mandan sobre §25.12 y §24.5 donde se contradigan)

| Paso | Qué | Quién | Depende de | Va en paralelo con | Espera del usuario |
|---|---|---|---|---|---|
| **LV-C** (nuevo) | Libro de ventas: migración con el único `documentos_identidad_fel_unica` y su prueba; `documento_con_venta` al eliminar un documento ligado | backend | LV-2 unido | Todo | — |
| **VYC-E1** (amplía) | `certificaciones_fel` con checks, únicos (también los tres de archivo), llaves (también la de identidad al libro), la columna generada `fecha_de_anulacion_sat` e índices; en `ventas`, `certificacion_id`, las dos columnas generadas, la llave y los dos checks, sin las columnas de §25.17.10; privilegios, con la prueba de clasificación extendida a los módulos; en la `0001`, los disparadores `preparar_certificacion_fel`, `proteger_certificacion_fel` y `proteger_certificacion_de_venta`, el SQLSTATE propio y el recurso permanente; `autorizaciones_de_caja.accion` con `retrofechar_a_anio_cerrado` (SEG-NC3). Pruebas: venta formal sin certificación, transcrita que apunta a una del certificador, dos ventas con la misma, UUID repetido, corregir una verificada o una del certificador, corregir y dejar `verificado` en la misma sentencia, transcripción que nace verificada, cada transición prohibida, `verificado_por = escrita_por`, `nit_del_emisor` distinto del de la empresa, sin `app.usuario_id`, del certificador sin XML, `emitido_en` de las 19:00 con la fecha del día siguiente, el mismo archivo en dos filas o en dos columnas, venta que suelta o cambia su certificación o vuelve a `por_certificar`, la llave revisada al cambiar `estado_fiscal`, llave de identidad con otra serie, `arrancar_app` sin `delete`; todas también con SQL directo | backend | Lo de §24.5, **LV-C** | Lo de §24.5 | FEL-P1, FEL-P3, FEL-P6 |
| **VYC-E3** (cambia) | `regularizaciones` con `certificacion_id` y `origen_de_certificacion` (H3), fuera de la lista de `update`; **sin `dte_de_ventas`** (la migración pasa a `0004_vyc_e3_regularizaciones`). Prueba: regularización con la certificación de una venta formal | backend | VYC-E2 | Lógica | — |
| **VCJ-9** (amplía) | Migración con `verificado_con_lote_id`, su llave a `libro_de_ventas.lotes_de_dte`, su índice, su check y la regla del lote en el disparador (H7). Transcribir, corregir (con el libro, el período declarado y `diferencia_en_el_documento`), verificar contra `dte_emitidos` (también las del certificador; sin acceso al dueño no se verifica), anular transcrito con fecha y hora, listas de §25.17.9, enlazar archivos con sus reglas, mensajes genéricos, la pregunta `certificaciones_por_autorizacion`, descarga por la ruta del dueño con sus encabezados, rótulos, ficha y pestaña «Por verificar». Pruebas: la caja A no enlaza ni baja un archivo de la caja B; un verificador sin la caja B no verifica la de B; quien importó el lote no verifica; corregir la fecha de un mes declarado | backend + frontend | Lo de §24.5, LV-4 para verificar | Lo de §24.5 | FEL-P2, FEL-P5, FEL-P7 |
| **LV-4** (amplía) | La bandeja hace la pregunta `cuentas-por-cobrar.certificaciones_por_autorizacion` si el módulo está activo | backend | LV-2 | — | — |
| **VCJ-17** (amplía) | Certificación con `medio = 'certificador'` desde el XML certificado; clase `xml` en `core.archivos` (tope de tamaño, lectura sin DTD ni entidades, H11); migración con el check de formato de serie y número (F7), después de cotejar la Documentación Técnica FEL; anulación con el certificador; auditoría de `certificar`; contrato de §25.17.7 | backend + frontend | Módulo FEL | — | — |
| **VCJ-7** (amplía, con FEL-P4 a) | Reporte «Certificaciones FEL»: por mes, autorización, tipo, serie, número, fechas, medio, verificación, estado ante la SAT, origen y referencia del documento (solo si el dueño es visible); sin montos, clientes ni ids de archivo; se imprime y se exporta | backend + frontend | VCJ-9 | CXC-7 | FEL-P4, FEL-P8 |

**Migraciones:** `certificaciones_fel` entra en la `0000` de VYC-E1 y sus disparadores en la `0001`; VCJ-9 suma `verificado_con_lote_id` y VCJ-17
el check de formato. Ninguna convierte datos porque nada existe. La de LV-C
es la única sobre una tabla con datos, y solo agrega un único que contiene la PK. Orden del migrador: `libro-de-ventas` ya va antes que
`cuentas-por-cobrar` (§24.1).

#### 25.17.13 Preguntas para el usuario (la primera opción es la recomendada)

| # | Pregunta | Opciones | Por qué | Antes de |
|---|---|---|---|---|
| **FEL-P1** | ¿Dónde se guardan las certificaciones? | a) **En Ventas y cobros**, ligadas a cada venta o regularización, y atadas al Libro de ventas; b) en el Libro de ventas; c) en el futuro módulo de facturación FEL | Con la a, transcribir funciona sin el módulo FEL y la base garantiza que una venta certificada tenga su certificación. La b sería una tercera copia del DTE en el libro; la c exige un módulo que no existe | VYC-E1 |
| **FEL-P2** | Si alguien se equivocó al transcribir, ¿cómo se corrige? | a) **Se corrige la misma certificación** mientras no esté verificada, con su historial en la auditoría (el libro anula y vuelve a registrar su documento); b) se descarta y se crea otra | La a deja una sola certificación por documento y el rastro completo en la auditoría permanente; la b deja filas descartadas que hay que explicar en cada reporte | VCJ-9 |
| **FEL-P3** | Al transcribir, ¿se puede subir también el XML del DTE? | a) **Solo el PDF**; el XML lo guarda el módulo FEL cuando certifique; b) también el XML | El XML es la prueba técnica, pero subirlo pide revisarlo como archivo nuevo (seguridad) y por ahora nadie lo leería. El PDF ya tiene su revisión con qpdf | VYC-E1 |
| **FEL-P4** | ¿Quiere un reporte con todas las certificaciones del mes? | a) **Sí**, en Reportes, con los datos de identidad y sin montos ni clientes; b) no, se ven en la ficha de cada venta | Es la forma más directa de «identificarlas bien» y de entregarlas al auditor; sin montos ni clientes no muestra ventas de cajas ajenas | VCJ-7 |
| **FEL-P5** | En una empresa donde la misma persona transcribe e importa la bandeja (por ejemplo, un solo usuario), ¿cómo se verifica? | a) **Se deja así**: sus transcripciones quedan «Transcrito: sin verificar con la SAT»; el rótulo avisa y no frena el libro ni la cartera; se revisa con el primer cliente; b) el cruce automático completo verifica sin segunda persona, con el lote como prueba (`verificado_con_lote_id`), y la segunda persona se exige solo para marcar `no_encontrado` a mano; c) verifica una persona de fuera (el contador externo o soporte) | La a no debilita SEG-NC5 ni H7 y no bloquea nada; la b es práctica pero quien inventa la transcripción también sube el lote que la «confirma»; la c exige dar acceso a un tercero. Lo plantean `contador-guatemala` (F10) y `seguridad` | VCJ-9 |
| **FEL-P6** | ¿Ventas y cobros acepta transcribir DTE de regímenes ya derogados (FAPE, FCPE, FACA, FCCA, FAAE, FCAE), de meses anteriores? | a) **No**: esos históricos se registran solo en el Libro de ventas, que ya los admite con su límite de fecha; b) sí, con el mismo límite de fecha que el libro | Ventas registra lo que se vende ahora; un histórico no tiene caja ni entrega. La b suma reglas de fecha por régimen a la tabla. Lo recomienda `contador-guatemala` (F8) | VYC-E1 |
| **FEL-P7** | Una venta con su DTE «no encontrado en la SAT» o «con diferencias», ¿sigue en el libro y en la cartera como está, o se bloquea algo más (cobrarla, entregar el PDF)? | a) **Sigue como está**, con el rótulo y en su lista que no se apaga; b) se bloquea entregar el PDF mientras no se resuelva; c) también se bloquea cobrarla | El cliente debe el dinero igual, y bloquear el cobro no corrige el DTE; el PDF ya lleva el rótulo en su nombre. **Pasa antes por `contador-guatemala`**: la recomendación a es provisional | VCJ-9 |
| **FEL-P8** | ¿Quién ve el reporte de FEL-P4? | a) **Cualquiera con `reportes-de-ventas.ver`**, con la referencia del documento solo si ve su caja y la marca PARCIAL; b) solo quien además tiene `cajas.ver-todas` | Con la a la referencia ya se oculta (H9) y el reporte no tiene montos ni clientes; la b deja sin reporte a un supervisor de una caja. Lo pregunta `seguridad` | VCJ-7 |

**Revisión hecha** el 2026-11-29 por `contador-guatemala` y `seguridad`: §25.18. **Respuestas del usuario:** §25.19 (FEL-P7 sigue abierta como I-4).

### 25.18 Revisión de §25.17 por `contador-guatemala` y `seguridad` (2026-11-29)

**Veredictos.** Contador: **correcto con ajustes** (cuatro medios, seis bajos, ninguno alto). Seguridad: **conforme con cambios** (un alto, seis
medios), sobre el commit `a0724cbc`. Ninguno se rechaza entero; se ajustan cuatro (F7, H5, H10, H12) y la razón queda escrita. Límite que declara
el contador: no pudo leer la Documentación Técnica FEL ni la Res. SAT-DSI-1793-2026; siguen pendientes el catálogo de tipos de DTE, los formatos
de serie y número, y el art. 7 antes de VCJ-17.

| # | Gravedad | Hallazgo | Decisión | Dónde |
|---|---|---|---|---|
| F1 | Media | La fecha del DTE puede salir corrida un día si se saca de `emitido_en` en UTC | **Aceptado:** check `emitido_en is null or fecha_de_emision = (emitido_en at time zone 'America/Guatemala')::date` | §25.17.3, §25.17.4 |
| F2 | Media | Diferencia en el documento dueño (total, NIT del receptor) | **Aceptado:** `campos_con_diferencias`; nunca se edita el monto; error `diferencia_en_el_documento` con las dos salidas | §25.17.3, §25.17.7 |
| F3 | Media | `no_encontrado` no estaba en ninguna lista que no se apague | **Aceptado:** lista «Transcritas no encontradas en la SAT», por antigüedad | §25.17.9 |
| F4 | Media | Corregir una transcripción de un período declarado | **Aceptado:** `CorregirTranscripcion` hereda el control de períodos del libro y el aviso de rectificar (V-5, `iva_por_rectificar`). Prueba con un mes declarado | §25.17.7 |
| F5 | Baja | `codigo_de_establecimiento` y `emitido_en` nulos aun del certificador | **Aceptado:** obligatorios con `medio = 'certificador'`; en la transcripción, los pide el formulario | §25.17.3, §25.17.4 |
| F6 | Baja | `anulado_en_la_sat_el` era `date` | **Aceptado:** `anulado_en_la_sat_en timestamptz` y `fecha_de_anulacion_sat` generada con la fecha de Guatemala | §25.17.3, §25.17.9 |
| F7 | Baja | Formato de serie y número como aviso para todo | **Ajustado:** check solo con `medio = 'certificador'`, pero **en la migración de VCJ-17 y tras cotejar la Documentación Técnica FEL**, no en VYC-E1. Razón: el check rechazaría la respuesta de un DTE que la SAT ya certificó, y la venta quedaría sin registro con el DTE vigente. En la transcripción sigue como aviso | §25.7, §25.17.4 |
| F8 | Baja | Faltan los códigos de DTE derogados | **A decidir por el usuario (FEL-P6);** se recomienda no sumarlos. La lista queda como está | §25.17.3 |
| F9 | Baja | Contingencia sin columna | **Aceptado como nota:** `numero_de_acceso` entra con `en_contingencia` (P-1) | §25.17.3 |
| F10 | Baja | SEG-NC5 en empresas de una sola persona | **A decidir por el usuario (FEL-P5),** junto con la pregunta 1 de `seguridad` | §25.17.13 |
| Nota | — | Recibo de anticipo sin libro ni cargo; venta de control con DTE externo frena o avisa al cerrar el IVA | **Aceptadas como notas;** la segunda es de §3.7 (VYC-E3, VCJ-9) | §25.17.2 |
| H1 | **Alta** | El PDF de otra caja se baja por la ruta de la venta propia (CWE-639) | **Aceptado entero:** únicos parciales por columna, tres checks de distintos en la fila, `subido_por` y «no enlazado» en el caso de uso (`archivo_no_disponible`), sin ids de archivo en DTO, auditoría ni reporte, prueba A contra B | §25.7, §25.17.3, §25.17.4, §25.17.6, §25.17.7 |
| H2 | Media | La venta puede soltar o cambiar su certificación (CWE-841) | **Aceptado:** disparador `proteger_certificacion_de_venta` en `ventas`; en `regularizaciones`, sin `update` de las columnas (no hace falta disparador); lista «Certificaciones sin documento» | §25.17.5, §25.17.9 |
| H3 | Media/Baja | La regularización puede apuntar a la certificación de una venta formal | **Aceptado:** `origen_de_certificacion` con check y llave a `(id, empresa_id, origen)` | §25.17.3, §25.17.5 |
| H4 | Media | La verificación no la fija la base | **Aceptado:** `before insert` (transcripción nace sin verificar) y `before update` (corregir fuerza `sin_verificar`; `verificado_*` y la anulación los fija el disparador), tabla de transiciones, falla cerrado sin usuario | §25.17.6 |
| H5 | Media | Una fila «del certificador» sin prueba, que nunca se vuelve a cruzar (CWE-345) | **Ajustado:** XML obligatorio con ese medio; el cruce también las revisa, **relajando el check** (pueden pasar a `con_diferencias` o `no_encontrado`, nunca a `sin_verificar`) en vez de una columna aparte, para que un solo campo dé el rótulo; lista propia; datos desde el XML | §25.17.4, §25.17.6, §25.17.8, §25.17.9 |
| H6 | Media | Verificar contra un dueño que el verificador no ve | **Aceptado:** no se verifica; «Sin acceso al documento» con la marca PARCIAL; sin `security definer` | §25.17.8 |
| H7 | Media | La fuente de la verificación la sube un usuario | **Aceptado:** `verificado_con_lote_id` (entra en VCJ-9, porque la tabla de lotes nace con LV-4); quien importó el lote no verifica (disparador); auditoría con el lote y su `sha256` | §25.17.3, §25.17.6, §25.17.8 |
| H8 | Media | Faltan rótulos y el PDF sale sin aviso fuera de la pantalla | **Aceptado:** tabla de rótulos por combinación con pruebas; descarga como `attachment` con el estado en el nombre, `nosniff` y `CSP: sandbox` | §25.7, §25.17.11 |
| H9 | Baja | El reporte y los errores dejan ver datos de otras cajas | **Aceptado:** referencia solo con el dueño visible; mensajes genéricos; quién ve el reporte, FEL-P8 | §25.17.11 |
| H10 | Baja | Apartar una autorización ajena | **Ajustado:** el camino es la búsqueda en «Por verificar» y la corrección de la fila apartada por quien ve su dueño. **No** se crea la lista «Autorizaciones en conflicto» con los intentos: el único los rechaza y la transacción se deshace, y guardarlos exigiría escribir fuera de ella. La fila apartada sale `con_diferencias` al cruzar | §25.17.11 |
| H11 | Baja | No hay validación para XML | **Aceptado para VCJ-17:** clase `xml` con tope y lectura sin DTD ni entidades; solo `attachment`. Mientras tanto, FEL-P3 a | §25.17.3, §25.17.12 |
| H12 | Baja | Detalles del disparador | **Aceptado**, con un ajuste: la regla 3 permitía nunca agregar la constancia; ahora `anulacion_archivo_id` pasa una vez de nulo a un valor. El NIT del emisor se compara con el de la empresa en el `before insert`. Sobre el migrador: `sentenciasDeRestriccion` ya filtra por esquema, así que las tablas de módulos sí se restringen; se corrige el comentario y se extiende la prueba | §25.17.3, §25.17.6 |
| H13 | Info | La respuesta del certificador no se audita | **Aceptado:** acción `certificar`. Los cambios de `documento_de_libro_id` quedan en `corregir` | §25.17.7, §25.17.11 |

**Preguntas nuevas:** FEL-P5 (verificar con una sola persona; contador F10 y seguridad 1), FEL-P6 (códigos derogados; contador F8), FEL-P7
(qué se bloquea con un DTE no encontrado o con diferencias; seguridad 2, **pasa antes por `contador-guatemala`**) y FEL-P8 (quién ve el reporte;
seguridad 3). Están en §25.17.13.

### 25.19 Respuestas del usuario y dictamen del contador (2026-11-29)

Mandan sobre §25.17.13.

| # | Respuesta | Qué fija |
|---|---|---|
| FEL-P1 | a) En Ventas y cobros | §25.17.1 tal como está |
| FEL-P2 | a) Se corrige la misma certificación mientras no esté verificada | §25.17.6 y §25.17.7 |
| FEL-P3 | a) Al transcribir, solo el PDF | La transcripción no sube XML. El XML entra solo con el certificador (VCJ-17) o con una importación `xml` (§25.20) |
| FEL-P4 | a) Reporte «Certificaciones FEL» | VCJ-7 |
| FEL-P5 | **a) para la transcripción a mano** (queda «sin verificar» y no frena el libro ni la cartera). Además, textual: «si por ejemplo son ventas de otro sistema y quieren importarlas al sistema, si es por xml o por excel (lo más seguro), se guarda la firma en la tabla y ya queda como si se hubiera emitido dentro del sistema» | La transcripción no cambia. La importación es un diseño nuevo: **§25.20** |
| FEL-P6 | a) Los códigos derogados solo en el Libro de ventas | La lista de `tipo_dte` no cambia; tampoco se importan (§25.20.2) |
| FEL-P7 | **Sin respuesta.** Pasó por `contador-guatemala`, que dice que la a) **es incorrecta como está** y recomienda una opción nueva, la **d)** | §25.21; vuelve al usuario como **I-4** |
| FEL-P8 | a) Cualquiera con `reportes-de-ventas.ver`, con la referencia solo si ve su caja | VCJ-7 |

**Dictamen del contador** (2026-11-29; certeza A, M o B por punto): V-L1 a V-L4 «correcto con ajustes», ya llevados a §24.10; la importación,
«correcto con ajustes»; FEL-P7, la d). El contador **corrige al usuario en dos cosas**, y este diseño las sigue:

1. **El Excel no es «lo más seguro»: es lo más cómodo y lo menos seguro.** Una «firma» copiada en una celda no prueba nada si nadie la valida; se
   puede inventar o pegar de otro documento. El XML firmado sí prueba, **siempre que el sistema valide la firma**.
2. **«Como si se hubiera emitido dentro» no puede ser `medio = 'certificador'`.** Ese medio dice que Arrancar pidió la certificación y que hay rastro
   de la solicitud (H13); mezclarlos engaña al auditor. Va un medio nuevo, **`importacion`**, con subtipo `xml` o `excel` y su propio rótulo. En
   lo operativo sí se trata como lo emitido dentro: libro, cartera, caja o banco, inventario y PDF.

### 25.20 Importación de ventas ya certificadas en otro sistema (2026-11-29)

**Para qué.** Una empresa que facturó en otro programa (el anterior a Arrancar, una sucursal con otro punto de venta, el facturador del
certificador) quiere esas ventas en Arrancar con todos sus efectos. La validez fiscal de un DTE no depende del programa que lo emitió, sino de que
esté certificado y la SAT tenga su autorización (AD SAT 13-2018): importarlas es legítimo (contador, certeza M).

**Ninguna tabla existe todavía** (VYC-E1 no empezó), así que nada convierte datos: lo de esta sección entra en las migraciones de VYC-E1 y en pasos
nuevos (§25.22).

#### 25.20.1 Qué crea cada documento importado

| Opción | Qué crea | A favor | En contra |
|---|---|---|---|
| **A. Una venta completa** | `ventas` formal en la caja directa, con sus líneas, sus pagos o su cargo, el documento del libro (con destino, como toda venta formal), la descarga de Inventarios y la certificación `medio = 'importacion'` | Es lo que pidió el usuario («como si se hubiera emitido dentro»). Reusa todo: la venta es el dueño de la certificación (§25.17.5), la RLS por caja, la ficha, el PDF, la anulación con sus efectos y el cruce con la bandeja. Ninguna tabla nueva salvo el lote | Cada línea necesita su producto (§25.20.4), y una fila pasa por todas las reglas de la venta |
| B. Solo el libro y la certificación | El documento del Libro de ventas (sin destino, con su liquidación) y una certificación sin venta | Más simple: el libro ya tiene líneas y bandeja | La certificación quedaría sin dueño (rompe «Certificaciones sin documento», H2) y sin RLS de caja; no hay ficha de venta, ni cargo con cliente, ni inventario. No es «como emitida dentro» |

**Recomendación: A.** La B no cumple lo pedido y deja la certificación fuera de las llaves que la protegen.

#### 25.20.2 Qué se importa y qué no (v1)

| Caso | Qué pasa | Por qué |
|---|---|---|
| Venta formal **posterior** a la fecha de inicio, vigente en la SAT, con el NIT de la empresa como emisor | Se importa con todos sus efectos | Control 8 del contador |
| **Anterior a la fecha de inicio** de la empresa | **Se rechaza la fila** (`venta_anterior_a_la_fecha_de_inicio`: «Está en los saldos iniciales de la cartera, de caja y de inventario») | **Corrige I-2 del contador:** su opción a) decía «solo el libro y el historial», pero el Libro de ventas **ya rechaza** todo documento anterior a la fecha de inicio (`documento_anterior_a_la_fecha_de_inicio`, LV-2). Contarlas en la cartera o el inventario duplicaría los saldos iniciales. Un «historial» sin libro sería una tabla nueva sin efecto: se deja para cuando alguien lo pida (I-2 reformulada). **Fecha de inicio a mitad de mes** (contador, C4): el libro de ese mes quedaría incompleto para la declaración (Ley del IVA art. 37); lo resuelve **I-2 c)** en el Libro de ventas, no la importación, que sigue rechazando la fila con el consejo de registrarla en el libro |
| NIT del emisor distinto del de la empresa | Se rechaza la fila | Control 1; el disparador H12 ya lo impide |
| **Anulado en la SAT** | Se rechaza la fila (`dte_anulado_en_la_sat`: «Regístrelo desde la bandeja de DTE emitidos del Libro de ventas») | Control 5: nunca entra como vigente. Un anulado no tiene efecto comercial y el libro ya lo recibe desde la bandeja. Importarlo como venta anulada exigiría crear y anular inventario y cartera en la misma fila. **Pregunta I-8** |
| El DTE **ya está en el Libro de ventas** (bandeja o registro a mano) | Se rechaza la fila (`dte_ya_en_el_libro`, el error de §9.11) | **Ajuste al control 3 del contador** («se liga y no se vuelve a registrar»): ese documento ya tiene su destino o su liquidación (L2) y sus efectos. Ligarlo a una venta que crea su propio cargo, pago y descarga los contaría dos veces; deshacer lo del libro primero es otro diseño. Consejo en la pantalla: **importar las ventas antes de cargar la bandeja de ese mes**; la bandeja después las liga sola (A-8). **Pregunta I-9** |
| Ya importado en Ventas (misma autorización, o el mismo archivo) | Se rechaza (`autorizacion_ya_registrada`, o `importacion_repetida` por el `sha256` del archivo) | Control 3 |
| Notas de crédito o débito emitidas en el otro sistema | **No en VCJ-9i.** Pregunta **I-12** (contador, C5): a) se importan con el mismo motor en **VCJ-9n**, ligadas a su venta importada; b) la bandeja liga la nota a la venta importada y rebaja su cargo | Hoy, desde la bandeja entrarían sin destino y `rebaja_por_cobrar_sin_cartera` no aplica (la factura importada tiene destino en la cartera): la cartera quedaría inflada sin forma de corregirla. Mientras no exista la solución elegida, la bandeja manda la nota emitida sobre una venta importada a la lista que no se apaga **«Notas sin efecto en la cartera»** |
| FESP, recibos, códigos derogados, ventas de control | No se importan | La FESP la emite el comprador (va por la bandeja de recibidos); los derogados, FEL-P6 a; la venta de control no tiene DTE propio |
| Pago mixto o abono parcial | Se importa como crédito y el abono se registra después como cobro | El Excel lleva un solo medio por documento (como §24.10, «Excel») |

#### 25.20.3 Tabla `cuentas_por_cobrar.importaciones_de_ventas` (el lote)

Lleva `empresa_id` (FK `core.empresas`, on delete cascade), `politicaPorEmpresa()`, `...marcasDeTiempo` y `...autoria` (`creado_por` es quien
importó).

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK; único `(id, empresa_id)` (destino de las llaves de `certificaciones_fel` y `ventas`) |
| `subtipo` | text | no | `in ('xml', 'excel')` |
| `sha256` | text | no | De los bytes **originales** recibidos (el `.xlsx`, o el `.zip` o el XML suelto), antes de sanearlos. Check `^[0-9a-f]{64}$`. **Único `(empresa_id, sha256)`**: el mismo archivo no se importa dos veces (`importacion_repetida`). Es una **comodidad**, no el control de duplicados: basta cambiar un byte; el control 3 descansa en el único por autorización de `certificaciones_fel` (`seguridad` H-I11) |
| `nombre_del_archivo` | text | no | 1–200, **normalizado** (sin caracteres de control ni bidi, como U+202E; `seguridad` H-I15). Solo se muestra |
| `archivo_id` | uuid | sí | El archivo original en `core.archivos` (`recurso_dueno = 'cuentas-por-cobrar.importaciones-de-ventas'`), FK compuesta `(archivo_id, empresa_id)`, `no action`, único parcial. Obligatorio con `excel` (check; el `.xlsx` es el rastro de lo transcrito). Con `xml` es nulo: cada XML queda en su certificación (`xml_archivo_id`). Clase `xlsx` de `core.archivos` (ARC-X). **Este recurso acepta solo `.xlsx`** (`seguridad` H-I10: el motor también lee CSV y `.xls`, que aquí se rechazan antes de leer), y el original ya revisado se sirve solo como `attachment`, con `nosniff` y `CSP: sandbox` |
| `fecha_de_inicio` | date | no | La fecha de inicio de la empresa al importar (foto del corte que se aplicó) |
| `documentos` | integer | no | `> 0`; cuántas ventas creó |
| `lineas` | integer | no | `>= documentos` |
| `total` | numeric(14,2) | no | `> 0`; Σ de los totales |
| `emision_desde`, `emision_hasta` | date | no | Fechas de emisión mínima y máxima; check `emision_desde <= emision_hasta` |
| `parametros` | jsonb | no | Los parámetros del lote ya validados (forma de venta por tipo, condición, medio, cuenta bancaria, «ya depositado en la cuenta X», producto para lo no reconocido), por id. Solo rastro: la regla vive en el caso de uso |

Índices: los de los únicos; `(empresa_id, creado_en)`. Sin `update` ni `delete` para `arrancar_app` (va en `RESTRICCIONES_DE_PRIVILEGIOS`, §9.0):
el lote es solo rastro. Una venta importada se anula sola, como cualquier venta (§11.2); el lote no se anula. Como no hay `update`, `documentos`,
`lineas`, `total` y las fechas se calculan **antes** de insertar el lote, y al final de la transacción el caso de uso compara con Σ de las ventas
creadas; si no cuadra, todo se deshace (`seguridad` H-I13).

**Conservación (control 11):** los XML y el `.xlsx` se conservan al menos 5 años (Código de Comercio art. 382; prescripción de 4 años, Código
Tributario art. 47). `core.archivos` no borra un archivo enlazado y la depuración de huérfanos solo toca los que no tienen dueño; la auditoría
del lote es permanente.

#### 25.20.4 Cambios a `ventas` y `lineas_de_venta`

| Tabla | Cambio | Regla |
|---|---|---|
| `ventas` | `estado_fiscal` suma **`'importado'`** | Solo nace así; el disparador `proteger_certificacion_de_venta` no deja entrar ni salir (regla 2 de §25.17.5). La columna generada `medio_de_certificacion` da `'importacion'` (§25.17.5) |
| `ventas` | `importacion_id` uuid **nulo** | FK compuesta `(importacion_id, empresa_id)` → `importaciones_de_ventas`, `no action`; índice parcial. Check `(estado_fiscal = 'importado') = (importacion_id is not null)`. Fuera de la lista de `update` |
| `ventas` | Lo que la fila no trae | `caja_id` = la caja directa (sin turno; §24.3). `vendida_por` = quien importa. `vendida_en` = `emitido_en` del XML, o la fecha y hora del Excel (sin hora, las 12:00 de Guatemala). `entrega = 'entregada'`, `entregada_en = vendida_en`. `clave_de_idempotencia` = uuid v5 del lote y la autorización (determinista). `numero` = el correlativo de la forma («Ref. interna», NC-P7). Régimen, `inscrita_al_vender` y `foto_fiscal` del **mes de emisión** (control 6) |
| `ventas` | Cliente | Por NIT del receptor en Terceros. Contado sin cliente registrado: `cliente_id` nulo, con el NIT y el nombre del DTE copiados (`nit_receptor`, `nombre_del_cliente`; el dominio admite ese nombre en la venta importada en vez de «Cliente de mostrador»). Crédito: el cliente **debe existir** (`cliente_no_encontrado`: «Créelo o impórtelo antes en Clientes»). No se crean clientes al importar |
| `lineas_de_venta` | Producto | `producto_id` sigue **obligatorio**: sin él no hay concepto de ingreso, ni clase fiscal, ni descarga. En Excel, por código o nombre del producto. En XML (la línea no trae código), por su `Descripcion` igual al nombre o al código del producto, sin tildes ni mayúsculas; lo que no se reconozca va al **«Producto para lo no reconocido»** que elige quien importa, **solo si la línea es servicio** (`BienOServicio = 'S'`) y el producto es de tipo servicio. Un bien sin producto es error de la fila. **Pregunta I-6** |
| `lineas_de_venta` | Montos | Los del DTE: `cantidad`, `precio_unitario`, `descuento`, `total`; los checks de §9.9 se cumplen. `Σ líneas = total del DTE`, o error de la fila (no se redondea a la fuerza) |

**Pagos y cargo** (el reparto de L4 sin turno, §24.10):

| Condición en la fila | Qué nace |
|---|---|
| Crédito (FCAM, siempre) | Cargo en la cartera, con su vencimiento; con la cartera apagada, «Clientes sin auxiliar» (VU-P5) |
| Contado en efectivo o cheque | `pagos_de_venta` sin turno, clase `valores_por_depositar`. **Con la caja encendida**, la caja directa solo acepta crédito (§24.3): **pregunta I-7** (recomendada b). Si el lote lleva el parámetro **«Ya depositado en la cuenta X»** (contador, C8), va a `contado_banco` con esa cuenta, con la caja encendida o no: el dinero ya está en Bancos o en los saldos iniciales y el puente nunca se cerraría |
| Contado con tarjeta | `tarjeta_por_liquidar` |
| Contado por transferencia o depósito | `contado_banco`, con la cuenta bancaria (obligatoria con Bancos activo) |
| Retenciones | IVA o ISR recibidos, por monto, con número y fecha de su constancia si la hay (control 9); sin número, quedan **esperadas**. Se cumple `total = Σ pagos + Σ retenciones` (§24.8, regla única) |

**Inventarios:** con el control de existencias, cada línea con artículo se descarga **en la fecha de la venta**, con las reglas de §7.4 sin
excepción; la recalculación hacia adelante de Inventarios ya cubre una fecha anterior.

**PDF:** el XML no trae el PDF. Se puede subir **después**, una vez, **solo con `medio in ('importacion', 'transcripcion')`**: `pdf_archivo_id`
pasa de nulo a un valor sin volver a «sin verificar» (cambio a la regla 2 del disparador de §25.17.6, como la regla 5 con
`anulacion_archivo_id`). Con `certificador` el PDF lo da solo `facturacion-fel`. En una importación `xml`, nadie coteja el PDF subido con el XML:
se guarda y se baja con el rótulo y el nombre «pdf-subido-por-el-usuario», y conviene que el PDF para el cliente se genere del XML (NC-P8,
`facturacion-fel`). Siempre con H1 (`subido_por`, `recurso_dueno`, qpdf, una sola vez) y se audita **`adjuntar_pdf`** en
`cuentas-por-cobrar.certificaciones-fel` (`seguridad` H-I8).

#### 25.20.5 Cómo se lee: Excel y XML sobre el mismo motor

**Una venta tiene líneas** y el motor de `core/intercambio` crea un registro por fila. Se le suma, en un paso pequeño del core (**INT-1**), un gancho
opcional **`agruparFilas`** en `DatosDelRecurso`: junta las filas validadas en una solicitud por documento (aquí, por autorización) antes de
`crear`, y devuelve los errores con el número de **cada** fila. Lo demás no cambia: todo o nada en una transacción, máximo **5,000 filas**, ensayo
que crea y deshace, problemas por fila y columna, referencias por nombre, `ValidadorDeXlsx`, 5 MB y 10 solicitudes por minuto. Sirve también para
otros documentos con líneas (Libro de compras, saldos iniciales con detalle).

**Excel** (una fila por línea; las columnas del documento se repiten y **deben coincidir** dentro de la misma autorización, o error
`documento_con_filas_distintas`):

| Grupo | Columnas |
|---|---|
| Documento | Autorización, Tipo de DTE, Serie, Número, Fecha de emisión, Hora de emisión (opcional), Establecimiento, NIT del certificador, Certificador, Fecha y hora de certificación (las tres opcionales), NIT del receptor, Nombre del receptor, Cliente (opcional; por NIT o nombre), Forma de venta (por nombre; opcional si hay una sola forma formal activa con ese tipo de DTE), Condición (Contado o Crédito), Vencimiento (crédito), Medio de pago (por nombre), Cuenta bancaria (por nombre), Total del documento |
| Retenciones | Retención de IVA, Constancia de IVA (número), Fecha de constancia de IVA; lo mismo para ISR |
| Línea | Producto (código o nombre), Descripción, Cantidad, Precio unitario, Descuento, Total de la línea |

**No hay columna «Firma».** Lo que se copie en una celda no prueba nada (dictamen), así que no se guarda. Si el usuario insiste, **I-10**.

**XML** (subtipo `xml`): **un solo archivo por solicitud**, un `.zip` con un DTE por entrada o un XML suelto; nunca varios archivos en el
multipart (`files: 1`; `seguridad` H-I5). Un **lector propio** (adaptador del puerto `LectorDeFilas`, **solo después de validar la firma**,
control 2) convierte cada DTE en filas con las mismas columnas del Excel: **los datos salen del XML**, nunca de columnas sueltas (H5), y el lector
recibe un objeto **`DteVerificado`** armado solo con lo firmado, nunca el XML crudo (H-I3). Lo que el XML no trae (condición si no es FCAM, medio, cuenta, producto para lo no
reconocido, forma de venta si hay varias) va en **parámetros del lote** que se eligen en la ventana de importación y valen para todo el archivo.
Para variar por documento, se usa el Excel o se registra el cobro después.

**INT-1 amplía el contrato del motor** (`seguridad` H-I12): `importar` recibe, además de `contenido` y `ensayo`, el nombre del archivo, el
`sha256` de los bytes originales y los **`parametros`** del lote, validados con Zod y resueltos **dentro** de la transacción con RLS: el producto
para lo no reconocido es de servicio y está activo; la cuenta bancaria es visible; la forma de venta es formal, activa y con el `tipo_dte` de la
fila. La ruta del XML usa el mismo `proteger({ permiso })` y `limitarImportaciones`. La confirmación revalida todo y no confía en el ensayo.
En el Excel y en la transcripción, `serie` y `numero` se validan con `^[A-Za-z0-9-]{1,20}$`, y el nombre del PDF en `Content-Disposition` va con
`filename*` (RFC 5987) (H-I15).

#### 25.20.6 Verificación y rótulo

| Subtipo | Nace | Después | Corrección |
|---|---|---|---|
| `xml` | **Verificada de forma provisional** (`verificado_por` nulo, `verificado_en = now()`), como el certificador, porque la firma se validó (control 2) | El cruce con la bandeja la revisa siempre (control 4): `con_diferencias` o `no_encontrado` si no cuadra | No se corrige: los datos son los del XML firmado. Se investiga y, si hace falta, se anula la venta |
| `excel` | **Sin verificar**: es una transcripción en lote | Solo pasa a verificada con el cruce de la bandeja | Como la transcripción (`CorregirTranscripcion`, FEL-P2 a), con las mismas reglas |

**Quién puede verificar una importación `excel` (I-1).** El contador recomienda que el cruce con la bandeja la verifique **aunque lo corra la misma
persona que importó**, solo en importaciones (opción a). **Opinión del arquitecto, para que el usuario decida con las dos caras:** el riesgo es el
mismo por el que se descartó la opción b) de FEL-P5: quien inventa las filas del Excel también puede subir el lote de la bandeja que las
«confirma». La diferencia es de grado (una importación suele ser de la contabilidad, no de la caja). Con la a), el check SEG-NC5 suma
`or subtipo_de_importacion = 'excel'` y el disparador no exige que el lote lo haya importado otro; con la b), queda como la transcripción
(«sin verificar», sin frenar nada, FEL-P5 a). **`seguridad` lo revisó (§25.23, H-I1) y recomienda la b):** la bandeja es un archivo sin firma
que sube el usuario. El contador acepta la a) solo con dos condiciones (C9: marca «por cruce, mismo usuario» en el reporte y revisión de
`seguridad`), y la segunda no se cumple. **Recomendación del arquitecto: b)**, con H-I2: lo que siga sin verificar en un mes con bandeja cargada
cuenta para el cierre del período. Una prueba que no dependa de personas solo la da la c) (solo XML).

**Rótulo (I-3):** «Importado de otro sistema», nunca «Certificado» (tabla de §25.17.11). Con la b) de I-3 diría «Certificado» y se perdería la
diferencia con lo que pidió Arrancar.

#### 25.20.7 Los doce controles del contador, dónde quedan

| # | Control | Dónde |
|---|---|---|
| 1 | NIT del emisor = el de la empresa | Disparador `preparar_certificacion_fel` (H12); error de la fila |
| 2 | Firma y esquema del XML; certificador autorizado | `VerificadorDeDteFirmado` (§25.20.9), antes de leer los datos |
| 3 | Duplicados | Únicos de `certificaciones_fel` (autorización; tipo, serie y número), `importaciones_de_ventas.sha256`, y la pregunta al libro (`dte_ya_en_el_libro`, I-9). Otra empresa con el mismo NIT: la bandeja lo marca `registrado_en_otra_empresa` |
| 4 | Cruce obligatorio con la bandeja | `VerificarCertificaciones` (§25.17.8) también las revisa; pestaña «Por verificar» |
| 5 | Estado en la SAT | Anulados: se rechazan (I-8). Un DTE anulado después de importar sale en «Anulados en la SAT y vigentes en Ventas» (§25.17.9) |
| 6 | Régimen del mes | El libro, al registrar (familia contra régimen, `regimen_derogado`, LV-2) y la foto fiscal del mes en la venta |
| 7 | Período declarado | El libro, al registrar: con el control de períodos encendido, frena (`periodo_declarado`); apagado, aviso de rectificar y `iva_por_rectificar` (como F4) |
| 8 | Fecha de corte | `venta_anterior_a_la_fecha_de_inicio` (§25.20.2) |
| 9 | Liquidación y retenciones | Pagos, cargo y retenciones de §25.20.4 |
| 10 | Fecha de Guatemala | Check de §25.17.4 (`fecha_de_emision` de `emitido_en`); en el Excel, la fecha y la hora se leen en la hora de Guatemala |
| 11 | Rastro | `importaciones_de_ventas` con `sha256`, archivo, quién y cuándo; XML en cada certificación; auditoría permanente `importar` |
| 12 | Todo o nada | Motor de `core/intercambio`, con ensayo |

#### 25.20.8 El caso de uso

**`ImportarVentasCertificadas`** (`cuentas-por-cobrar.ventas.importar`), una sola transacción para todo el archivo:

1. Fuera de la transacción: tope de tamaño, `ValidadorDeXlsx` o el validador del `.zip`, y, en XML, la firma de cada DTE (control 2). Nada de esto
   escribe. La validación de firmas corre en `worker_threads` (o con un semáforo global de 1 o 2), nunca en el hilo principal (`seguridad` H-I9).
2. En la transacción: `exigirFuncion` (S2) declara la exención «importación de ventas certificadas» con su razón, y exige la caja directa visible
   para quien importa (RLS de caja; si no la ve, `caja_no_disponible`). Toma un **candado consultivo por empresa** (una sola importación de ventas
   a la vez; la otra recibe `importacion_en_curso`, 409) y fija un `statement_timeout` propio (H-I9).
3. Inserta el lote y, por cada documento: la certificación (`medio = 'importacion'`), la venta con sus líneas, pagos o cargo, retenciones y
   descarga (**el mismo dominio que `RegistrarVenta`**, con la política de «venta importada»: sin turno, con su fecha, sin segunda persona por
   retrofechar porque es formal), y la orden `libro-de-ventas.registrar_documento`, que guarda `documento_de_libro_id`.
4. **Ensayo:** todo lo anterior y se deshace, como el motor. **En el ensayo no se guardan archivos** (no hay rollback en disco). Al confirmar, los
   XML y el `.xlsx` se guardan con `DocumentosProtegidos` antes de la transacción; si esta falla, quedan huérfanos y los borra
   `depurar-archivos-huerfanos`.

**Qué reglas de `RegistrarVenta` siguen y cuáles no** (`seguridad` H-I7):

| Siguen | No aplican, y por qué |
|---|---|
| Producto activo y de la empresa, clase fiscal, reglas de existencias de §7.4, `total = Σ pagos + Σ retenciones`, cliente existente en crédito, foto fiscal del mes, cuenta bancaria visible, forma de venta formal y activa, checks de §9.9 | Turno y arqueo (el dinero no pasó por una caja de Arrancar); precio de lista y tope de descuento (manda el DTE); límite de crédito (la venta ya ocurrió: aviso en el ensayo, no error); segunda persona por retrofechar en el mismo año (es formal y la fecha es la del DTE) |

**Fechas** (H-I7): la fecha de emisión no pasa de hoy en Guatemala, y `emitido_en <= certificado_en <= now()` cuando vienen. **Año cerrado:** el
Excel se **rechaza** (`venta_importada_en_anio_cerrado`); el XML, con la firma validada, da aviso. **Mes declarado:** con el control de períodos
encendido, el libro frena (control 7) en los dos subtipos; apagado, el Excel exige el parámetro del lote «Incluye meses ya declarados» con
motivo, que se audita con el lote y deja el aviso de rectificar (pregunta **I-15**; `seguridad` pedía rechazo duro).

**Topes y carga:** 5,000 filas es el tope del motor, pero cada documento toca cartera, libro e inventario. `programador-backend` lo mide con una
prueba de carga y, si no cabe en un tiempo razonable, propone un tope menor de documentos por lote (variable de instalación, abajo), que nunca pasa
de un **techo fijo de 1,000 documentos** en el código (H-I5 y H-I9). Los XML guardados cuentan para la cuota de almacenamiento de la empresa.

**Ensayo obligatorio:** la pantalla no ofrece confirmar sin haber corrido antes el ensayo del mismo archivo (H-I11). Volver a importar un DTE cuya
venta importada se anuló por un error de importación: hoy no se puede (el único por autorización lo deja «quemado»); pregunta **I-14**.

**Lo que el ensayo deja saber** (H-I14): `autorizacion_ya_registrada` y `dte_ya_en_el_libro` dicen si un UUID existe en la empresa aunque quien
importa no vea el libro ni esa caja. Se acepta: los mensajes son genéricos (H9) y `ventas.importar` es de administración; **no se da a roles de
operación** (va en la ayuda del permiso).

#### 25.20.9 Seguridad del XML y de los archivos (revisada por `seguridad`, §25.23)

**ARC-X: clase `xml` de `core.archivos`** (H-I4). Antes de leer: solo UTF-8 (se rechaza el BOM UTF-16 y toda `encoding` distinta de UTF-8,
para que un filtro de bytes no se salte); se rechaza todo `<!DOCTYPE`, `<!ENTITY` e instrucción de proceso que no sea la declaración XML. El
analizador no resuelve entidades ni XInclude (nunca `libxmljs` con `noent`). Topes antes de leer: 1 MB por XML inflado, profundidad, cantidad de
elementos y largo del texto (los fija `programador-backend` con `seguridad`). `@xmldom/xmldom` y `xml-crypto` se revisan con `npm audit` en CI.
Solo `attachment` al bajar (H11). VCJ-17 la reutiliza.

**ARC-X: el `.zip` de XML** (H-I5). Reutiliza `LectorDeZip` y el inflado con tope que ya existe. Topes: zip de 5 MB, entradas hasta
`documentos_por_lote` con techo fijo de 1,000, 1 MB por XML inflado y 50 MB en total. Solo entradas `.xml`. Se rechazan las entradas cifradas, los
zip anidados, los nombres repetidos y los nombres con `..`, absolutos, con `\`, NUL o caracteres de control o bidi. El nombre de la entrada se
normaliza antes de mostrarlo en un error.

**ARC-X: clase `xlsx`** (H-I10). Solo `.xlsx` (el CSV y el `.xls` del motor se rechazan para este recurso); el archivo ya pasó `ValidadorDeXlsx`;
el `sha256` es de los bytes originales; se sirve solo como `attachment`, con `nosniff` y `CSP: sandbox`.

**VCJ-9x: `VerificadorDeDteFirmado`** (puerto en `aplicacion`, adaptador en `infraestructura`; H-I3, **crítico si se programa mal**):

1. `xml-crypto` **6.0.1 o posterior** (CVE-2024-32962, CVE-2025-29774, CVE-2025-29775), con `getCertFromKeyInfo: () => null`: la clave pública
   sale **solo** del almacén de confianza de la instalación (`certificadores_autorizados`), nunca del `KeyInfo` del documento.
2. La cadena del certificado se revisa con `node:crypto` `X509Certificate` (`checkIssued`, `verify`, vigencia a la fecha de `certificado_en`), y
   el sujeto del certificado debe corresponder al `NITCertificador` del XML.
3. Lista blanca de algoritmos: RSA-SHA256 (SHA-1 solo si la SAT lo usa, tras cotejar), digest SHA-256, c14n o exc-c14n; la única transformación
   permitida es `enveloped-signature`. Se rechazan HMAC, XSLT y XPath.
4. Exactamente las firmas esperadas (emisor y certificador), en su lugar del esquema. Cada `Reference` apunta a un `Id` que aparece **una sola
   vez** en el documento, y la del certificador cubre `Certificacion` y `DatosEmision` (contra la envoltura de firma, XSW).
5. Los datos se leen **solo de lo firmado** (`getSignedReferences()`), y el lector recibe un `DteVerificado`, nunca el XML crudo.
6. Se rechaza `GTAnulacionDocumento` y todo tipo fuera de la lista (`tipo_de_dte_no_importable`).
7. Revisa la versión del esquema de la SAT. Sin red dentro de la transacción; si algo externo hace falta, va antes (§16.2).
8. Pruebas: un XSW, un `KeyInfo` propio, un comentario en el digest, un `Id` duplicado, un certificado vencido y un certificador fuera de la lista.

**Por cotejar** con la Documentación Técnica FEL (Res. SAT-DSI-458-2018 y reformas) antes de VCJ-9x: estructura de las firmas y certificados de
confianza. **Un DTE anulado después sigue con la firma válida:** por eso el cruce con la bandeja es obligatorio (control 4).

#### 25.20.10 Permisos, auditoría, errores, configuración, Excel y pantallas

- **Permisos nuevos:** `cuentas-por-cobrar.ventas.importar` (importar y bajar la plantilla, XML y Excel) y `cuentas-por-cobrar.ventas.exportar`
  (exportar las ventas importadas, una fila por línea), más `cuentas-por-cobrar.importaciones-de-ventas.ver` (lista de lotes). Ninguno
  `soloSuperacceso`. Importar no da `dte.verificar`. Si se quiere separar el Excel (más débil) del XML: `ventas.importar-excel` (opción, no
  recomendada: el rótulo y la verificación ya los distinguen).
- **Auditoría permanente:** recurso nuevo **`cuentas-por-cobrar.importaciones-de-ventas`** en `core.recursos_de_auditoria_permanente` (migración
  `0001` de VYC-E1), acción `importar` con el lote (subtipo, `sha256`, nombre, documentos, total, fechas, parámetros elegidos; sin ids de archivo,
  H1). Cada certificación audita `importar` en `cuentas-por-cobrar.certificaciones-fel` con el id del lote. El ensayo no audita.
- **Errores nuevos** (código propio): `venta_anterior_a_la_fecha_de_inicio`, `dte_anulado_en_la_sat`, `importacion_repetida` (23505 del
  `sha256`), `documento_con_filas_distintas`, `linea_sin_producto`, `suma_de_lineas_distinta_del_total`, `firma_del_dte_no_valida` (sin decir qué
  falló por dentro), `certificador_no_autorizado`, `tipo_de_dte_no_importable`, `caja_no_disponible`. Se reusan `autorizacion_ya_registrada`,
  `dte_repetido`, `dte_ya_en_el_libro`, `cliente_no_encontrado`, `periodo_declarado`. Más (§25.23): `importacion_en_curso` (409, candado),
  `venta_importada_en_anio_cerrado`, `fecha_de_emision_futura`, `formato_de_archivo_no_admitido` (CSV o `.xls`), `xml_no_admitido` (DTD,
  entidades, codificación; sin detalle), `zip_no_admitido`.
- **Configuración** (declarada en el `modulo.ts`, solo instalación): `cuentas-por-cobrar.fel.certificadores_autorizados` (lista de NIT, con su
  certificado de confianza). Es el **ancla de confianza** del XML (`seguridad` H-I6): `niveles: ['instalacion']` y ningún otro, la edita solo un
  permiso `soloSuperacceso` (`configuracion.gestionar`), cada cambio se audita de forma permanente y una prueba comprueba que una cuenta no la
  puede cambiar ni pisar y `cuentas-por-cobrar.importacion.documentos_por_lote` (entero, por omisión el que salga de la
  prueba de carga).
- **Excel según la sección:** las ventas son de **operación**, que no importa ni exporta. Por eso la pantalla va en **Administración: «Ventas de
  otro sistema»**, como «Saldos iniciales de clientes»: importa (Excel y XML) y exporta. La lista y la ficha de ventas de operación no cambian,
  salvo el rótulo.
- **Pantallas:** «Ventas de otro sistema» con `AccionesDeIntercambio` (plantilla, importar, exportar) y un botón «Importar XML»; la
  `VentanaDeImportacion` muestra el ensayo por fila y los parámetros del lote (forma de venta por tipo, condición, medio, cuenta, producto para lo no
  reconocido). Lista de lotes (fecha, quién, subtipo, documentos, total, `sha256` abreviado) y ficha del lote con sus ventas. Aviso fijo:
  «Importe las ventas antes de cargar la bandeja de DTE de esos meses». La presentación, en `presentacion-de-importacion.ts`, con pruebas.

### 25.21 FEL-P7: qué se frena con un DTE «no encontrado» o «con diferencias» (opción d, por confirmar: I-4)

Dictamen del contador: bloquear el cobro **no tiene fundamento** (la deuda nace del contrato, no de la factura) y daña la caja; la a) **es
incorrecta** porque deja entregar el PDF de un DTE que la SAT no tiene, y le daría al cliente un crédito fiscal que no existe (Ley del IVA arts. 16
a 18 y 29 y 30; Código Tributario arts. 85 y 94). Diseño de la **d)**, para todos los medios (también `importacion`):

| Situación | Cobro | PDF al cliente | Notas sobre ese DTE | Cierre del período del IVA |
|---|---|---|---|---|
| `no_encontrado` | Sigue. En una FCAM, aviso: «Sin DTE no sirve como título de crédito» (Código de Comercio arts. 386 y 591) | **Se bloquea** entregarlo o enviarlo (`dte_no_entregable`, 409). Dentro de la empresa se baja con el rótulo en el nombre (§25.17.11) | Se bloquean (`dte_sin_confirmar_en_la_sat`, VCJ-14): el certificador las rechazaría | Aviso fuerte; con el control de períodos encendido, **confirmación expresa con motivo y auditoría** (sin bloqueo duro, §25.23 C3) |
| `con_diferencias` de identidad: algo de {`tipo_dte`, `serie`, `numero`, `fecha_de_emision`, `nit_del_emisor`} | Sigue | Se bloquea, como arriba (puede ser el DTE de otra venta, H10) | Se bloquean | Igual |
| `con_diferencias` solo en `total`, `nit_del_receptor` o `codigo_de_establecimiento` | Sigue, con **aviso al cobrar**: «El DTE dice otro monto» | **No** se bloquea: el PDF es el DTE real; la que está mal es la venta (F2) | Se permiten (la nota es la salida de F2) | Aviso; con el control encendido, la misma confirmación expresa |
| `sin_verificar` | Sigue | No se bloquea (FEL-P5 a) | Se permiten | Sin aviso, **salvo** una importación `excel` o una transcripción que siga sin verificar y no aparezca en una bandeja que ya cubre su mes: cuenta como por resolver, igual que `no_encontrado` (`seguridad` H-I2) |

- **Dónde vive la regla:** una función pura `queFrenaLaCertificacion(certificacion)` en el dominio de Ventas y cobros, con una prueba por fila.
  La usan la ruta del PDF **para el cliente** (impresión de la venta con su DTE y, cuando exista, el envío por correo), los avisos del cobro y VCJ-14.
  La descarga interna (`GET …/ventas/:id/dte`) no cambia.
- **Cierre del período:** Libro de ventas, al **marcar el mes como declarado** y al **emitir el libro** del mes, pregunta por el mediador
  `cuentas-por-cobrar.certificaciones_por_resolver({ mes })` → `{ noEncontradas, conDiferencias, importadasSinVerificarEnMesCubierto,
  ventasDeControlSinRegularizar }`, solo si Ventas y cobros está activo. **Nunca bloquea sin salida** (contador, C3): la declaración vence en el
  plazo de la ley (Ley del IVA art. 40) y lo correcto es declarar a tiempo y rectificar después. Con el control de períodos encendido, la primera
  solicitud responde `periodo_con_dte_por_resolver` (409, con los conteos) y la segunda la acepta solo con `confirmar = true` y un **motivo**
  (1–300), que se audita en el recurso del período del Libro de ventas (permanente) con los conteos; apagado, el mismo aviso con una confirmación
  simple. El bloqueo duro queda solo en el PDF al cliente y en las notas. Las importadas sin verificar salen además en la lista que no se apaga
  **«Importadas sin verificar con bandeja cargada»** (H-I2). Que pasen solas a `no_encontrado` al cargar la bandeja: pregunta **I-17**. Suma la nota de §25.17.2 sobre la venta de control con DTE externo. Paso **LV-D** en el libro y la pregunta en VCJ-9.
- Si el usuario elige otra opción, cambia solo la tabla de arriba y la función.

### 25.22 Pasos, preguntas y lo que falta validar

**Pasos nuevos o que cambian** (un commit cada uno; mandan sobre §25.17.12 donde se contradigan; actualizados con §25.23):

| Paso | Qué | Quién | Depende de | Espera |
|---|---|---|---|---|
| VYC-E1 (amplía) | En `certificaciones_fel`: `medio` con `importacion`, `subtipo_de_importacion`, `importacion_id` y los checks de §25.17.4 (SEG-NC5 **sin** excepción para el Excel, H-I1); reglas 3 a 5 del disparador de inserción (la 5 con el lote de la misma transacción, H-I13), regla 2 con el Excel y el PDF que se agrega una vez solo en `importacion` y `transcripcion` (H-I8), regla 4 con el creador del lote de importación (H-I1); transiciones de la importación. `importaciones_de_ventas` con `parametros` y sus privilegios. En `ventas`: `estado_fiscal` con `importado`, `importacion_id`, la columna generada y el disparador. En `arqueos` y `pagos_de_venta`: las columnas de cheques (A4). Recurso permanente `cuentas-por-cobrar.importaciones-de-ventas`. Pruebas con SQL directo: importación sin lote, lote de otra transacción, `excel` con XML, `xml` sin XML, `excel` que nace verificada, verificar un `excel` con un lote de la bandeja subido por quien importó, venta que pasa a `importado` por un `update`, lote con `update`, PDF agregado a una certificación `certificador` | backend | §25.17.12 | I-1 |
| VYC-0L (amplía) | `faltante_de_inventario` si I-13 = a (C1); `permutas_ligadas` con `monto ≤ total de la compra` (C2); advertencia `fesp_a_persona_juridica` (C6, I-16) | backend | §24.10 | I-13, I-16; base de costo (art. 12) cotejada |
| LV-3b (amplía) | Aviso de rectificar también para el ISR, rol `isr_por_rectificar` (C7) | backend | — | — |
| **LV-I** (nuevo, si I-2 = c) | Libro de ventas: documentos del mes de la fecha de inicio anteriores a ella, solo en el libro, con la clase `en_saldos_iniciales` (sin asiento) | backend | LV-2 | I-2 |
| **INT-1** (nuevo) | `core/intercambio`: gancho `agruparFilas` con errores por cada fila del grupo; contrato con nombre, `sha256` de los bytes originales y `parametros` validados con Zod y resueltos en la transacción (H-I12); sus pruebas | backend | — | — |
| **ARC-X** (nuevo) | `core.archivos`: clase `xml` (UTF-8, sin DTD ni entidades, topes; H-I4), clase `xlsx` solo `.xlsx` (H-I10), validador del `.zip` de XML (H-I5); lo revisa `seguridad` | backend | — | `seguridad` |
| **VCJ-9i** (nuevo) | Importación desde Excel: caso de uso con las reglas de `RegistrarVenta` de §25.20.8, fechas y año cerrado (H-I7), candado por empresa, parámetro «Ya depositado en la cuenta X» (C8), ensayo obligatorio (H-I11), `serie`/`numero` y `filename*` (H-I15), lote, auditoría, pantalla «Ventas de otro sistema» y lista de lotes | backend + frontend | VCJ-9, INT-1, ARC-X (clase `xlsx`) | I-1 a I-3, I-6 a I-11, I-12, I-14, I-15 |
| **VCJ-9n** (nuevo, si I-12 = a) | Importar las notas de crédito y débito del otro sistema, ligadas a su venta importada, con el dominio de las notas | backend + frontend | VCJ-9i, VCJ-14 | I-12 |
| **VCJ-9x** (nuevo) | Importación desde XML: `VerificadorDeDteFirmado` con los ocho puntos de §25.20.9 (H-I3), en `worker_threads` (H-I9), lector de XML, parámetros del lote, configuración de certificadores solo de instalación y `soloSuperacceso` (H-I6) | backend + frontend | VCJ-9i, ARC-X | Cotejo de la Documentación Técnica FEL; `seguridad` |
| VCJ-9 (amplía) | `queFrenaLaCertificacion` (§25.21), PDF para el cliente, avisos al cobrar, `certificaciones_por_resolver` con `importadasSinVerificarEnMesCubierto` y la lista «Importadas sin verificar con bandeja cargada» (H-I2), `adjuntar_pdf` con su rótulo y auditoría (H-I8); la bandeja manda a «Notas sin efecto en la cartera» las notas sobre ventas importadas (C5) | backend + frontend | — | I-4, I-17 |
| **LV-D** (nuevo) | Libro de ventas: pregunta al marcar el mes como declarado y al emitir el libro; confirmación expresa con motivo y auditoría, sin bloqueo duro (C3) | backend | LV-2 | I-4 |

Orden sugerido: INT-1 y ARC-X en paralelo con lo de §24.5 → VYC-E1 → … → VCJ-9 → VCJ-9i → (VCJ-14) → VCJ-9n → VCJ-9x. La pantalla de VCJ-9i no
se publica en el menú hasta que exista la solución de I-12 (VCJ-9n, o la de la bandeja), para no dejar la cartera inflada (C5). VCJ-17 reutiliza
ARC-X y el verificador de firmas.

**Preguntas para el usuario** (la primera opción es la recomendada; I-1 a I-5 vienen del contador, I-6 a I-10 del arquitecto, I-11 a I-17 de la
revisión de §25.23):

| # | Pregunta | Opciones | Por qué | Antes de |
|---|---|---|---|---|
| **I-1** | ¿Cómo se verifica una importación desde Excel? | b) **Igual que la transcripción a mano**: quien importó no la verifica, ni con un lote de la bandeja que haya subido él; queda «Importado: sin verificar» y cuenta para el cierre del mes si no aparece (H-I2); a) el cruce con la bandeja la verifica aunque lo haga la misma persona; c) no aceptar Excel, solo XML | **Cambia la recomendación a b)**: `seguridad` (H-I1) muestra que con la a) una sola persona inventa las filas y sube la bandeja que las «confirma»; el contador aceptaba la a) solo si `seguridad` la aprobaba | VYC-E1 |
| **I-2** | Ventas anteriores a la fecha de inicio en Arrancar | a) **Se rechazan** al importar y, si la fecha de inicio no es día 1, el Libro de ventas acepta las del mismo mes anteriores a la fecha **solo en el libro**, sin cartera, caja ni inventario (clase `en_saldos_iniciales`, paso LV-I); b) se rechazan y solo se avisa al fijar una fecha de inicio que no sea día 1; c) se pide que la fecha de inicio sea siempre día 1 | El libro debe cubrir el mes completo (Ley del IVA art. 37, contador C4); la a) lo logra sin duplicar los saldos iniciales y no obliga a cambiar la fecha de inicio de los demás módulos | VCJ-9i, LV-I |
| **I-3** | ¿Las importadas se rotulan «Importado de otro sistema» y no «Certificado»? | a) Sí; b) que digan «Certificado» | Contador y `seguridad` coinciden en a): el auditor distingue lo que pidió Arrancar de lo que vino de fuera | VCJ-9i |
| **I-4** | FEL-P7: con un DTE no encontrado o con diferencias | d) Sigue el cobro; se bloquea entregar el PDF al cliente con «no encontrado» o con diferencias de identidad; se bloquean las notas sobre ese DTE; el cierre del IVA pide confirmación expresa con motivo y auditoría, **sin bloqueo duro** (§25.21); a) sigue todo como está; b) solo se bloquea el PDF; c) también se bloquea el cobro | El contador dice que a) es incorrecta, c) no tiene fundamento y que frenar el cierre sin salida tampoco (C3) | VCJ-9, LV-D |
| **I-5** | Motivos de «sin contraprestación» | a) Lista cerrada: retiro del dueño, autoconsumo, muestras y promoción, donación (y faltante, según I-13), con texto libre opcional; b) solo texto libre | Con a) Contabilidad sabe a qué cuenta cargar | VYC-0L |
| **I-6** | En el XML, una línea cuya descripción no coincide con ningún producto | a) Error de la fila, salvo los servicios, que pueden ir a un «producto para lo no reconocido» elegido al importar; b) aceptar cualquier línea sin producto | Sin producto no hay concepto de ingreso ni descarga | VCJ-9x |
| **I-7** | Con la caja encendida, ¿se importan ventas de contado en efectivo o cheque? | b) **No** a «Valores por depositar»: con la caja encendida, solo crédito, tarjeta, transferencia o efectivo marcado «Ya depositado en la cuenta X» (va a banco); a) sí, a «Valores por depositar», con reporte por antigüedad que no se apaga y saldado por otra persona | **Cambia la recomendación a b)** (`seguridad` H-I7); con el parámetro del contador (C8) el efectivo histórico ya depositado entra sin abrir un puente que nunca se cierra | VCJ-9i |
| **I-8** | DTE ya anulados en la SAT | a) Se rechazan y se registran desde la bandeja del Libro de ventas; b) se importan como ventas anuladas | Contador y `seguridad` coinciden en a) | VCJ-9i |
| **I-9** | El DTE ya está en el Libro de ventas | a) Se rechaza la fila, con el consejo de importar las ventas antes de cargar la bandeja; b) ligarlo (exige deshacer antes lo que ese documento ya movió) | El contador aceptó la corrección; `seguridad` coincide | VCJ-9i |
| **I-10** | «Guardar la firma en la tabla» | a) Del XML se guarda el XML firmado completo; del Excel, ninguna «firma»; b) guardar también una «firma» escrita en el Excel como texto | Contador y `seguridad`: la firma copiada en una celda da una seguridad que no existe | VCJ-9i |
| **I-11** | ¿Un lote del Excel lo aprueba una segunda persona (`ventas.aprobar-importacion`) antes de tener efectos? | a) **No en v1**: con I-1 b el Excel queda sin verificar, el lote se audita para siempre y lo pendiente cuenta para el cierre; b) sí: el lote nace «por aprobar» y sus efectos entran al aprobarlo | La b) baja H-I1 y H-I7, pero cambia el lote (hoy sin `update`) y frena a las empresas de una sola persona; si se quiere, conviene decidirlo **antes de VYC-E1** | VYC-E1 |
| **I-12** | Notas de crédito y débito emitidas en el otro sistema sobre facturas importadas | a) **Se importan** con el mismo motor (VCJ-9n), ligadas a su venta importada, con el dominio de las notas de VCJ-14; b) la bandeja liga la nota a la venta importada y rebaja su cargo | La a) da a la nota sus efectos completos (devolución al inventario, saldo a favor) con el mismo dominio; la b) solo rebaja el cargo. Sin una de las dos, la cartera queda inflada (C5) | VCJ-9i (publicarlo) |
| **I-13** | El faltante de inventario (Ley del IVA art. 3 núm. 7) | a) **Motivo `faltante_de_inventario`** de «sin contraprestación», con débito a pérdida y el aviso de las excepciones; b) lo resuelve Inventarios, con el aviso «Se factura salvo las excepciones del art. 3 núm. 7» | El documento y su liquidación son los mismos que los de un retiro; con la b) Inventarios tendría que emitir o pedir el documento del libro por otra vía (C1) | VYC-0L |
| **I-14** | Una venta importada que se anuló por un error de importación, ¿se puede volver a importar? | a) **No**: se registra a mano o se transcribe (el UUID ya se usó y la anulación queda como rastro); b) sí: el único por autorización solo cuenta las vigentes y el anulado queda ligado al nuevo | La b) cambia el control 3 y deja dos certificaciones con el mismo UUID; es decisión de producto (H-I11) | VYC-E1 |
| **I-15** | Importar del Excel en un mes ya declarado con el control de períodos apagado | a) **Se permite** solo con el parámetro «Incluye meses ya declarados» con motivo, auditado, y el aviso de rectificar; b) se rechaza siempre, como pide `seguridad` (H-I7) | Esas ventas existieron y faltan en la declaración: lo correcto es rectificar (contador, C3), no impedir registrarlas; el año cerrado sí se rechaza siempre | VCJ-9i |
| **I-16** | Factura especial recibida por una empresa persona jurídica | a) **Advertencia** `fesp_a_persona_juridica` con confirmación expresa, motivo y auditoría; b) se rechaza | El documento existe en la SAT y sus retenciones se descontaron: rechazarlo deja ese dinero fuera de los libros. El contador acepta las dos (C6) | VYC-0L |
| **I-17** | Al cargar una bandeja que cubre el mes, lo importado del Excel que no aparece | a) **Queda «sin verificar»** y cuenta para el cierre y en la lista que no se apaga (H-I2); b) pasa solo a `no_encontrado`, con todos sus frenos | La a) no marca nada sin que una persona lo revise y ya cuenta para el cierre; la b) es más dura y puede marcar de más si la bandeja llegó incompleta | VCJ-9 |

**Para `contador-guatemala`:** la base de costo de los retiros y de las donaciones (Ley del IVA art. 12) y la redacción del art. 52 reformado por
el Decreto 4-2012, antes de VYC-0L; la deducibilidad en el ISR del IVA débito de autoconsumo, muestras, donación y faltante, en VCJ-12; la clase
`en_saldos_iniciales` de I-2 a. **Para `seguridad`:** ARC-X, VCJ-9x (con la Documentación Técnica FEL) y, si I-11 = b, el estado del lote.

### 25.23 Revisión de §24.10 y §25.19 a §25.22 por `contador-guatemala` y `seguridad` (2026-11-29)

**Contador:** «correcto con ajustes» (10 hallazgos: 6 medios, 4 bajos); V-L5 respondida («correcto»). **Seguridad:** «conforme con cambios»
(2 altos, 7 medios, 6 bajos; ninguno crítico si VCJ-9x cumple H-I3). Todo entró en su lugar; esta tabla dice dónde y qué se ajustó.

**Contador**

| # | Gravedad | Hallazgo | Qué se hizo | Dónde |
|---|---|---|---|---|
| C1 | Media | Falta el faltante de inventario (art. 3 núm. 7); muestras es retiro o donación | **Aceptado.** Motivo `faltante_de_inventario` como opción recomendada (pregunta I-13), aviso de las excepciones, muestras rotulada como retiro o donación, IVA débito como gasto, costo sugerido con Inventarios | Tablas de clases y de liquidaciones de §24.10 |
| C2 | Media | La permuta solo cuadra si la compra vale lo mismo o menos | **Aceptado con una diferencia:** el contador pide «ligar por el total de la compra». Se liga **hasta** el saldo de la liquidación y hasta el total de la compra; el excedente de la compra va **por pagar** en Libro de compras. Ligar el total dejaría la deuda en un puente contable, sin vencimiento ni auxiliar del proveedor. Retenciones de la FESP en dinero, desligar pasa la parte a por pagar, reporte en los dos sentidos | `permutas_ligadas` y su nota para Libro de compras |
| C3 | Media | El cierre del período no se frena sin salida | **Aceptado.** Confirmación expresa con motivo y auditoría; el bloqueo duro solo en el PDF al cliente y en las notas. Manda también sobre H-I2 (abajo) | §25.21, LV-D |
| C4 | Media | Fecha de inicio a mitad de mes | **Aceptado**, dentro de I-2 (opción a, con clase `en_saldos_iniciales` en el libro y paso LV-I) | §25.20.2, I-2 |
| C5 | Media | Notas del otro sistema sobre facturas importadas | **Aceptado:** pregunta I-12; mientras tanto la lista «Notas sin efecto en la cartera» y la pantalla de VCJ-9i no se publica sin la solución | §25.20.2, §25.22 |
| C6 | Media | FESP recibida con una empresa persona jurídica; V-L6 | **Aceptado:** advertencia `fesp_a_persona_juridica` (pregunta I-16); V-L6 anotada con certeza B | V-L1 de §24.10 |
| C7 | Baja | V-L3 solo trata el IVA | **Aceptado:** mismo aviso para el ISR y rol `isr_por_rectificar` | L6 de §24.10, VCJ-12, LV-3b |
| C8 | Baja | Contado histórico ya depositado | **Aceptado:** parámetro del lote «Ya depositado en la cuenta X» → `contado_banco` | §25.20.4, I-7 |
| C9 | Baja | I-1 es control interno; a) con condiciones | Las condiciones no se cumplen (`seguridad` no aprueba la a): la recomendación pasa a b) | §25.20.6, I-1 |
| C10 | Baja | Errata en la tabla de §24.10 | **Corregida** | §24.10 |

**Seguridad**

| # | Gravedad | Hallazgo | Qué se hizo | Dónde |
|---|---|---|---|---|
| H-I1 | Alta | Con I-1 a, una persona fabrica la certificación y su verificación | **Aceptado:** recomendación I-1 b; SEG-NC5 sin excepción; la regla 4 exige que el lote de la bandeja no lo haya subido quien escribió ni quien importó | §25.17.4, §25.17.6, §25.20.6 |
| H-I2 | Alta | El Excel sin verificar no frena nada | **Aceptado en parte:** cuenta en `certificaciones_por_resolver` y sale en una lista que no se apaga; **no frena con bloqueo duro** el «declarado», sino con la confirmación expresa de C3: el contador muestra que frenar sin salida es incorrecto (Ley del IVA art. 40), y la confirmación con motivo deja el rastro que busca `seguridad`. Que pasen solas a `no_encontrado`: I-17 | §25.21 |
| H-I3 | Media (crítica si se programa mal) | Validación de la firma XML | **Aceptado** tal cual, en ocho puntos | §25.20.9, VCJ-9x |
| H-I4 | Media | XXE y bombas de entidades | **Aceptado** | §25.20.9, ARC-X |
| H-I5 | Media | El `.zip` de XML | **Aceptado**, con un solo archivo por solicitud y techo de 1,000 | §25.20.5, §25.20.9 |
| H-I6 | Media | `certificadores_autorizados` es el ancla de confianza | **Aceptado** | §25.20.10 |
| H-I7 | Media | La importación pasa por encima de controles de caja | **Aceptado en parte:** fechas, año cerrado rechazado en el Excel, I-7 b recomendada y la lista de reglas de `RegistrarVenta`. **Diferencia:** en un mes declarado con el control apagado no se rechaza el Excel sin salida, se exige parámetro con motivo auditado (pregunta I-15), por la misma razón de C3 | §25.20.8 |
| H-I8 | Media | PDF subido después a una certificación verificada | **Aceptado** | §25.20.4 |
| H-I9 | Media | Disponibilidad | **Aceptado:** `worker_threads`, candado por empresa, `statement_timeout`, techo fijo, cuota | §25.20.8 |
| H-I10 | Baja | El motor acepta CSV y `.xls` | **Aceptado:** este recurso solo `.xlsx`; `sha256` de los bytes originales | §25.20.3, §25.20.9 |
| H-I11 | Baja | El `sha256` no protege contra duplicados; UUID «quemado» | **Aceptado:** el control 3 descansa en el único por autorización; ensayo obligatorio; pregunta I-14 | §25.20.3, §25.20.8 |
| H-I12 | Baja | INT-1 le queda corto al motor | **Aceptado** | §25.20.5, INT-1 |
| H-I13 | Baja | La regla 5 acepta un lote viejo | **Aceptado:** lote de la misma transacción; contadores calculados antes y comparados al final | §25.17.6, §25.20.3 |
| H-I14 | Baja | El ensayo deja sondear UUID | **Aceptado como riesgo documentado**; `ventas.importar` no va a roles de operación | §25.20.8 |
| H-I15 | Baja | Nombres de archivo en `Content-Disposition` | **Aceptado** | §25.20.3, §25.20.5 |

**Pendiente de validar:** la base de costo de los retiros y donaciones (art. 12) y el art. 52 reformado, antes de VYC-0L; la Documentación Técnica
FEL (estructura de las firmas y certificados de confianza), antes de VCJ-9x.

### 25.24 Respuestas del usuario (2026-11-29, tarde)

- **I-1 = b:** lo importado por **XML firmado** queda verificado al importar; lo importado por **Excel** se registra y funciona igual, pero
  queda «sin verificar» hasta cruzarlo con la bandeja de la SAT, y quien lo importó no lo verifica. Sustituye la lectura literal de FEL-P5
  («queda como si se hubiera emitido dentro del sistema») solo para el Excel, por el riesgo de que un Excel alterado cuele una certificación.
- **I-11 = a:** sin aprobación de una segunda persona por lote en v1.
- **Todas las demás** (I-2 a I-10, I-12 a I-17, P-L1 a P-L4 y P-S1) = la opción recomendada de §24.10 y §25.23.

### CXC-2c: pantalla «Aplicar nota de crédito» (2026-12-02)

Cliente de CXC-2 (`AplicarAbono` y `QuitarAplicacionDeAbono`, ya en el servidor). Se ve igual que «Cobrar»: **cliente → nota → facturas → montos**,
con la barra pegada abajo (cuánto rebaja, cuánto le queda libre a la nota), «Repartir desde la más vieja» y confirmación con resumen.

- **Ruta y permisos:** `/cuentas-por-cobrar/notas/aplicar` (acepta `clienteId` y `notaId`), con `cobros.aplicar`; ver las notas y facturas del cliente usa
  `documentos.ver`. Accesos: menú (operación), ficha de la nota (botón «Aplicar a facturas» si es una nota vigente con saldo libre) y estado de cuenta
  del cliente (botón «Aplicar una nota» si hay notas con saldo libre).
- **Sin ruta nueva de «notas con saldo»:** `GET /clientes/:id/saldos` ya trae las notas (`abonos`) y las facturas (`cargos`) con saldo.
- **Dos campos nuevos en el servidor, sin migración:** `deControl` en cada documento de los saldos y `automatica` en cada aplicación listada.
  El servidor sigue siendo quien rechaza cruzar control con fiscal y quitar la aplicación automática; el cliente solo los usa para no ofrecer lo que el
  servidor va a rechazar (las facturas del otro tipo se listan aparte con la explicación, y la aplicación automática no muestra «Quitar»).
- **Montos parciales:** una o varias facturas, sin pasar el saldo de la nota ni el de cada factura (se avisa antes de enviar y el servidor revalida; sus errores
  `aplicaciones.N.monto|cargoId` vuelven a la fila de su factura). La fecha es hoy (el servidor la acepta distinta, la pantalla no la pide).
- **Quitar:** ventana con motivo obligatorio que dice qué va a pasar; queda en la auditoría (`quitar`).
- **Corrección de revisión:** tras aplicar y agotar una nota, la pantalla no suelta la nota elegida. El selector sigue mostrando solo las notas con saldo, pero «Lo que esta nota ya rebajó» (con «Quitar») queda a la vista para cualquier nota elegida, y cada fila dice «nota → factura». Una nota se elige sola únicamente si no había ninguna y queda una (`notaTrasRecargar`).

### CXC-4: decisiones (servidor, 2026-12-22)

| Tema | Cómo quedó |
|---|---|
| Aplicar y quitar | `POST /cobros/:id/aplicar` y `POST /aplicaciones-de-cobros/:id/quitar`. Quitar deja la aplicación sin vigencia, anula con ella su cruce y la diferencia menor que ese cobro perdonó en el mismo cargo, y avisa a Libro de ventas si el cargo quedó sin movimientos. Un recibo sin nada libre responde `cobro_sin_saldo_a_favor` |
| Cruce entre clases | `POST /cobros/:id/cruzar` con `cobros.cruzar-clases`; entre la misma clase responde `cruce_innecesario` |
| Devolver | De recibos con sobrante y de notas sin aplicar. Cada una lleva medio, referencia y quién recibe (ver la respuesta del representante). Con Bancos, cheque o nota de débito con el concepto `devolucion_a_cliente`; el resto queda sin movimiento. Lo de un cobro `directo` pide la autorización de **otra** persona (`devolver_saldo_directo`) |
| Efectivo devuelto de la mano | Solo lo devuelto **en efectivo** baja «Valores por depositar»: de su recibo directo en efectivo si no se había depositado (también de los pendientes y del depósito), y si no, de la línea «Devuelto en efectivo sin recibo por depositar». Un recibo devuelto por completo ya no se puede depositar |
| Diferencia menor | Al cobrar (`diferenciasMenores`, con `ajustes.crear`) o sola (`POST /ajustes`). El tope de `ajustes.tope_diferencia_menor` es **por documento**, sumando las que ya tiene. Solo la causa `diferencia_menor` |
| Anular cobro | `POST /cobros/:id/anular` (§8.4 de cartera): no si es de caja, de carga inicial o de un grupo, si ya se depositó o si de él se devolvió algo. Un `directo` pide la autorización `anular_cobro_directo` y, si es de un día anterior, `pagos.anular-turno-cerrado` |
| Bancos | El aviso `bancos.movimiento_por_cambiar` rechaza cambiar el cheque o la nota de una devolución vigente (`movimiento_de_una_devolucion`) |
| Funciones | Todo lo que escribe pide `cartera`; las lecturas están exentas. No pide caja, Inventarios, Bancos ni Contabilidad |
| Migraciones | `0014` (medio, referencia, quién recibe y autorización de `devoluciones`, con su relleno), `0015` (función `autorizadora_de_operacion`, para que el reporte diga quién autorizó sin ver la caja) y `0016` (con qué autorización se anuló el cobro) |

**Unión de CXC-4 con CXC-3b (2026-12-22).** Cada paso se aprobó por separado; al juntarlos se corrigió lo que solo fallaba combinado:

- **El recibo se reimprime como se entregó.** Muestra las aplicaciones, las retenciones y lo perdonado que **nacieron con el cobro**: las que se
  registraron en su misma transacción (`creado_en` igual al del cobro) y no vienen de un traslado ni de un cruce. Aplicar, cruzar, quitar, devolver o
  anular después no cambia sus documentos, sus montos, «a favor» ni «Anticipo»; solo su estado. Lo que hoy cubre el cobro se ve en su ficha.
- **Lo devuelto no va en el recibo:** ocurrió después y tiene su propio documento. **Lo perdonado al cobrar sí:** sin ese renglón, el saldo nuevo no
  cuadra con lo pagado. El saldo nuevo ya lo descuenta.
- **Un cobro que entró por la caja todavía no se anula:** lo trae VCJ-8. Mientras tanto el mensaje dice qué sí se puede hacer.

**Huellas para autorizar** (la pantalla calcula el mismo sha-256 en hexadecimal, con las partes unidas por `|`):
devolver = `devolver_saldo_directo|clienteId|fecha|totalEnCentavos|medio|id:centavos…` (orígenes ordenados); anular =
`anular_cobro_directo|cobroId`.

**Pendiente:**

1. ~~**CXC-4c** (pantallas)~~ Hecho: ver «CXC-4c: pantallas».
2. ~~Caja encendida, medio de la devolución sin Bancos y devolución anulada tras un depósito~~ Resueltos: ver la respuesta del representante del usuario, abajo.
3. **CXC-3b-R** (era de CXC-3b, que se unió sin ella): la devolución en efectivo desde un turno abierto (punto 1 de la respuesta).
4. **VCJ-7:** la pantalla, la impresión y el Excel de «Cobrado sin caja ni banco» con su sección «Devoluciones» y el cuadre (punto 4). El servidor ya entrega los datos.
5. La causa `baja_de_abono` de `ajustes_de_saldo` (§6.8 de cartera) no tiene todavía caso de uso.
6. Los eventos nuevos (`saldo_a_favor_aplicado` y `_desaplicado`, `ajuste_registrado` y `_anulado`, `devolucion_registrada` y `_anulada`, `cobro_anulado`) no tienen regla contable: entran con VCJ-12.
7. CXC-5 (cheque rechazado) debe tratar lo ya devuelto y las diferencias menores del cobro; «Saldo a favor por clase de recibo» es de CXC-7.

#### Respuesta del representante del usuario (2026-12-22): revisión de CXC-4

_Reemplaza los pendientes 2, 3 y 4 de «CXC-4: decisiones» y corrige sus filas «Devolver», «Efectivo devuelto de la mano» y «Migraciones», y la huella de devolver. El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. La devolución se acredita al lugar de donde **salió** el dinero; «sin movimiento de Bancos» no significa «en efectivo». Rechazar ahora el efectivo que saldría de la caja y completarlo en CXC-3b. Devolver un pago de más no cambia la venta ni lleva nota de crédito; si se anuló o rebajó la venta, o era un anticipo ya facturado, primero va la nota. El saldo histórico alterado es un error contable de prioridad alta. A su criterio (opinión profesional, no ley), la bancarización no prohíbe devolver en efectivo un pago de más. Sin cotejar: texto literal de los arts. 17 y 29 de la Ley del IVA y vigencia del reglamento consultado; no se citan en pantalla |
| `arquitecto-de-datos` | Migración pequeña sobre `devoluciones` (medio, referencia, autorización, restricciones e índice por fecha). `devueltoSinBancos` tiene el mismo defecto de corte que las aplicaciones. El hallazgo 6 no pide migración. La liga con el movimiento de caja es de CXC-3b |
| `representante-del-usuario` | Conforme con ambos. Nada se escala |

**1. Caja encendida y devolución en efectivo.** El efectivo que sale de la caja es siempre un movimiento `devolucion` en el turno abierto de hoy (§11.2, S-10).

- **En CXC-4:** con la caja encendida se rechaza (`devolucion_en_efectivo_requiere_turno`) toda devolución en efectivo que no salga **solo** de recibos directos en efectivo por depositar. Mensaje: «Con la caja encendida, el efectivo se devuelve desde un turno abierto y esa opción todavía no está disponible. Devuélvalo por otro medio o aplíquelo a otra factura». En el caso admitido, la pantalla avisa: «Entréguelo del efectivo guardado, no de la caja».
- **En CXC-3b-R (era de CXC-3b; también con Bancos activo):**
  - Exige turno abierto y efectivo suficiente, y crea el movimiento en la misma transacción, ligado desde la devolución. Un turno cerrado no se toca.
  - Si el turno es de otra persona, su responsable acepta.
  - Al anular, el movimiento se revierte si el turno sigue abierto. Si ya cerró, exige `pagos.anular-turno-cerrado` y el dinero entra en el turno abierto de hoy.
- **Configurable:** nada; es la integridad del arqueo.

**2. Medio, referencia y persona de la devolución (§24.8-M.2, §24.10-L2 y L3).** El medio es obligatorio y cada devolución lleva uno solo. Si los orígenes no lo admiten todos, se hacen dos devoluciones y la pantalla lo explica.

| Situación | Medios |
|---|---|
| Bancos activo y todos los orígenes son recibos directos en efectivo, vigentes y sin depositar | Efectivo (hasta lo que quede por depositar de cada recibo), cheque o nota de débito |
| Bancos activo, cualquier otro origen | Cheque o nota de débito |
| Sin Bancos, caja apagada | Efectivo, cheque, transferencia o tarjeta |
| Sin Bancos, caja encendida | Los mismos, con el efectivo limitado por el punto 1 |

- **Referencia:** obligatoria en cheque, transferencia o tarjeta sin movimiento de Bancos; opcional en efectivo. Con movimiento vale la del cheque o la nota. Ningún dato que llegue se descarta sin aviso.
- **Persona:** se guarda quién la registró, quién la autorizó y quién recibió el dinero (`recibido_por`: se propone el nombre del cliente y se puede cambiar).
- **Segunda persona:** obligatoria en todo lo nacido de un cobro directo, con cualquier medio y sin autoaprobación (VU-P2). La huella incluye el medio en servidor y cliente: autorizar una transferencia no autoriza efectivo.
- **Predeterminado en pantalla:** el medio original, si está disponible (S-10); si no lo hay o no se admite, el usuario elige.
- **Ayuda:** entregar al cliente su mismo cheque no es una devolución; es anular el cobro.
- **Configurable:** nada nuevo. Los medios dependen de las funciones y módulos que enciende cada empresa.

**Migración de `devoluciones`:**
- Columnas: `medio` (no nula: `efectivo`, `cheque`, `nota_de_debito`, `transferencia`, `tarjeta`), `referencia` (hasta 100 caracteres), `recibido_por` y `autorizacion_id` (nulas; la autorización, con llave compuesta que incluye `empresa_id`). El dominio exige `recibido_por` en las devoluciones nuevas.
- Restricciones: solo cheque y nota de débito llevan movimiento; la nota de débito siempre lo lleva; sin movimiento y sin ser efectivo, la referencia es obligatoria.
- Índice `(empresa_id, fecha)`.
- Relleno: con movimiento, su tipo en Bancos; sin movimiento, `efectivo`, como ya se contaban. No cambia ningún saldo.
- El DTO y el evento `devolucion_registrada` llevan `medio` y `referencia` para que VCJ-12 elija la cuenta.

**3. «Valores por depositar» solo resta lo devuelto en efectivo.**
- Lo devuelto por otro medio no lo baja; sin Bancos va a `bancos_por_identificar`.
- Sin Bancos, el efectivo devuelto que no salió de un recibo por depositar (por ejemplo, una nota de crédito) baja el saldo general en una línea propia, «Devuelto en efectivo sin recibo por depositar», y no se resta de ningún recibo.
- Si el saldo queda negativo, se avisa y no se bloquea (V-L2).
- No se anula una devolución en efectivo si su recibo se depositó **después** de ella por el resto (`devolucion_de_recibo_depositado`): primero se anula el depósito. Si el recibo ya estaba depositado antes de devolver, sí se puede anular y se revierte la línea general.

**4. Reporte «Cobrado sin caja ni banco» (§24.8-E.5).** Lleva una sección «Devoluciones» en pantalla, impresión y Excel.
- **Columnas:** fecha, número, cliente, recibo de origen y su fecha, clase (formal o control), medio, referencia, monto, quién registró y quién autorizó. Si una devolución sale de varios recibos, cada línea muestra la parte del suyo.
- **Fecha:** la de la **devolución**, no la del recibo.
- **Cuadre visible:** saldo anterior + efectivo y cheques cobrados − devuelto en efectivo − depositado = «Valores por depositar» a la fecha. Lo devuelto por otros medios lleva total aparte, con la nota «no baja el efectivo».
- **Anuladas:** se marcan y cuentan hasta su fecha de anulación, igual que los depósitos.
- **Celular:** tarjetas, con los totales arriba.
- **Configurable:** nada; este reporte no se puede apagar.

**5. Texto al anular un cobro.** `deposito`: «El movimiento que este cobro creó en Bancos también se anula». `nota_ligada`: «La nota de crédito sigue en Bancos y el saldo del banco no cambia. Queda libre para ligarla a otro cobro». Los demás no mencionan Bancos. Lleva prueba.

**6. Saldos a una fecha de corte (prioridad alta; se corrige primero).** Anular un cobro solo da de baja las aplicaciones y retenciones aplicadas que seguían vigentes; no cambia la fecha de baja de las ya quitadas. `devueltoSinBancos` cuenta al corte la devolución vigente o anulada después de esa fecha. La prueba aplica, quita, anula con el repositorio y lee un corte intermedio. Una columna propia de fecha de baja queda como mejora posterior.

**7. Aviso por devolución grande en efectivo.** Al devolver en efectivo desde cierto monto, la pantalla sugiere cheque o transferencia. Solo avisa y no cita ley, porque es una buena práctica de control. Configuración `cuentas-por-cobrar.devoluciones.aviso_de_efectivo_desde` (empresa, cuenta e instalación), predeterminado `30000.00`; `0` lo apaga. Es independiente del umbral legal de bancarización de Libro de compras.

**8. Pruebas que faltan para cerrar el paso.**
- Anular un cobro con retenciones: la constancia **no** se anula ni cambia su número, fecha o período; vuelve a pendiente y se puede usar en otro cobro una sola vez.
- Devolver con cheque y anular esa devolución.
- El cruce entre clases que sí procede, por la API y con PostgreSQL: crear, saldo, quitar y anular.
- Volver a ligar una nota de Bancos después de anular el cobro que la usaba.
- Devolver en efectivo lo directo con Bancos activo, sin alterar datos por SQL.

**Pendientes anotados (no son de CXC-4), como opciones por empresa:**
- Devolver en efectivo, con Bancos activo y sin pasar por la caja, saldos que no nacieron de un recibo directo en efectivo. Apagada por omisión.
- Tope de devolución en efectivo. Sin tope por omisión; se programa si un cliente lo pide.

**Cómo quedó programado (2026-12-22):** el aviso de efectivo grande se declaró en los niveles **empresa e instalación** y no en el de la cuenta, por la regla del proyecto (la configuración de Ventas y cobros nunca va en la cuenta). «Recibo directo en efectivo por depositar» cuenta solo los de efectivo: de un recibo directo con cheque, lo devuelto en efectivo va a la línea general. El cruce por la API usa un cargo de control sembrado en la base, porque todavía ningún caso de uso crea ese cargo (VCJ-8). Quedan anotados como opciones por empresa, sin programar, los dos pendientes del final de la respuesta.

### CXC-4c: pantallas (2026-12-22)

| Pantalla | Cómo quedó |
|---|---|
| Saldos a favor (`/cuentas-por-cobrar/saldos-a-favor`, menú y estado de cuenta) | Cliente → total, recibos y notas. Cada uno con «Aplicar a facturas» (recibo: en la misma pantalla, con «Repartir desde la más vieja»; nota: lleva a «Aplicar nota de crédito»), «Cruzar» (solo si hay facturas del otro tipo) y «Devolver» |
| Devolver (`/cuentas-por-cobrar/devoluciones/nueva`) | Varios orígenes a la vez con «Todo», total siempre a la vista, resumen antes de confirmar. Solo ofrece los medios que admiten los saldos marcados (propone el original), pide referencia y quién recibe, y avisa de la caja y del efectivo grande. Si sale de un cobro directo pide a otra persona |
| Devoluciones | Lista con filtros de cliente y estado, ficha con de qué saldo salió y «Anular» con motivo |
| Ficha del cobro | «Anular cobro» (dice qué hay que deshacer antes si no se puede; un directo pide a otra persona), «Quitar» en cada factura cubierta, las diferencias perdonadas con «Anular» y el enlace al saldo a favor |
| Cobrar | Casilla «Perdonar los Q x que faltan» en la factura cuando lo que falta cabe en el tope de la empresa |
| Ficha del documento | Diferencias menores: verlas, «Perdonar diferencia» y anular |

- Cada acción pide su permiso y la función `cartera` encendida; el menú de saldos y devoluciones solo aparece con ella. Las lecturas
  siguen abiertas por dirección.
- Cambios pequeños en el servidor, sin migración: `GET /cuentas-por-cobrar/autorizaciones/caja` (la venta directa, para armar las dos
  autorizaciones sin el permiso de ver cajas) y `ajustes.tope_diferencia_menor` pasa a ser `publica` para ofrecer el perdón solo cuando cabe.

#### Respuesta del representante del usuario (2026-12-22): segunda revisión de CXC-4

_Amplía los puntos 4 y 6 de la respuesta anterior y reemplaza la fórmula del cuadre del punto 4. El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. La anulación surte efecto en su propia fecha, nunca hacia atrás; el defecto es real y de prioridad alta. El mismo corte vale para los cheques rechazados y los totales por medio, y la lista incluye los recibos anteriores anulados en el período. Anular no es devolver. Recomienda calcular «depositado» desde los depósitos reales (puede ir en VCJ-7). Leyó los arts. 373 y 376 del Código de Comercio solo en resumen, y aplicarlos a este auxiliar es interpretación suya: no se citan en pantalla. Sin objeción sobre el tope |
| `arquitecto-de-datos` | Se corrige en CXC-4 sin migración, índices ni cambios de RLS: las fechas de anulación y de rechazo ya existen y son obligatorias en su estado. Un solo criterio de «contaba al corte», escrito una vez. «Efectivo sin depositar» no se toca |
| `representante-del-usuario` | Conforme con ambos, con una precisión sobre los cheques rechazados ya depositados (punto 10). Nada se escala |

**9. Tope de la diferencia menor en la pantalla.** `cuentas-por-cobrar.ajustes.tope_diferencia_menor` es `publica`; `vencimientos.meses_por_omision` deja de serlo, porque el cliente no la usa.
- **Predeterminado:** `1.00` por documento, sumando lo ya perdonado.
- **Configurable:** por empresa e instalación, como ya estaba. Con `0` no se ofrece «Perdonar» ni al cobrar ni en la ficha del documento. El servidor sigue validando.
- **Prueba:** el tope cambiado por la empresa llega en la sesión.

**10. Cobro directo anulado y saldos a una fecha (prioridad alta).** Anular un cobro no cambia los saldos de fechas anteriores.
- **Criterio único al corte `f`:** cuenta el cobro con `fecha <= f` que siga vigente o cuya fecha de baja (`fecha_de_anulacion` o `fecha_de_rechazo`) sea posterior a `f`. El día de la baja ya no cuenta. Se escribe una sola vez y lo usan «Valores por depositar», lo devuelto, la lista, los totales por medio y «cobrado».
- **Fecha de anulación:** siempre la del día; no se puede retrofechar.
- **Cuadre (reemplaza la fórmula del punto 4):** saldo anterior + efectivo y cheques cobrados − anulado de recibos anteriores − devuelto en efectivo − depositado = «Valores por depositar» a la fecha.
- **«Anulado de recibos anteriores»:** solo efectivo y cheques, de recibos con fecha anterior a `desde` y anulados entre `desde` y `hasta`. Se muestra si no es cero.

| Caso | Lista | Cuadre |
|---|---|---|
| Cobrado en el período y anulado después del `hasta` | Marcado «Anulado el <fecha>» | Suma en «cobrado» |
| Cobrado y anulado dentro del período | Marcado | No suma ni resta |
| Cobrado antes y anulado dentro del período | En la sección «Anulados de períodos anteriores» | Resta en «Anulado de recibos anteriores» |
| Cobrado y anulado antes del período | No aparece | Ya descontado en el saldo anterior |

- **Detalle de cada anulado:** número, fecha, fecha de anulación, motivo, medio, monto, quién lo registró, quién lo anuló y quién lo autorizó. El servidor lo entrega desde ahora.
- **Tarjeta y transferencia:** sus anulados se marcan en la lista, pero no bajan «Valores por depositar».
- **Cheques rechazados:** el criterio al corte queda listo ahora. CXC-5 agrega su línea y sus pruebas. Un cheque que ya estaba depositado cuando lo rechazan no se resta como anulado de recibos anteriores, porque ya había salido de «Valores por depositar».
- **«Efectivo sin depositar»:** no cambia; muestra lo pendiente a hoy.
- **Ayuda en «Anular cobro»:** «Si recibió el dinero y se lo regresa al cliente, use Devolver». Entregarle su mismo cheque sí es anular (punto 2).
- **Configurable:** nada. Es la exactitud de un saldo histórico y la base del conteo mensual (VU-P2), igual para todo rubro y régimen. Siguen iguales la segunda persona y `pagos.anular-turno-cerrado` para cobros de un día anterior.

**Pruebas para cerrar el paso (PostgreSQL real):**
1. Cobro en efectivo de Q1,000 del 31 de enero, anulado el 2 de febrero. Enero da Q1,000 por depositar y conserva su recibo, antes y después de anular. Febrero abre con Q1,000, muestra Q1,000 en «Anulado de recibos anteriores», Q0 en «depositado» y cierra en Q0.
2. Cobro hecho y anulado en el mismo período: aparece marcado y no suma ni resta.
3. Cobro depositado, con el depósito anulado y luego el cobro anulado: se lee un corte en cada tramo.
4. Cobro con una devolución en efectivo anulada y luego anulado él: se lee un corte antes de cada anulación.
5. Cobro con tarjeta o transferencia anulado al mes siguiente: no mueve «Valores por depositar».
6. En un período sin depósitos anulados, «depositado» coincide con la suma real de `depositos_de_efectivo_recibos.monto`.

**Pendientes anotados (no bloquean CXC-4):**
- **VCJ-7:** la línea y la sección nuevas van en pantalla, impresión y Excel. «Depositado» se calcula desde los depósitos reales, por el monto de los recibos ligados, y si no cierra se muestra «Diferencia por revisar». Lo anulado en el período de devoluciones y depósitos anteriores se muestra aparte, para que «devuelto» y «depositado» no salgan en negativo.
- **CXC-5:** cheque directo rechazado, depositado y sin depositar, en el cuadre.
- **VCJ-12:** el asiento de la anulación usa la `fechaDeAnulacion` del evento, para que el auxiliar coincida con el mayor.

**Cómo quedó programado (2026-12-22):** el criterio al corte vive en `vigencia-al-corte.sql.ts`. El reporte entrega `anulacion` en cada cobro, la sección `anuladosDePeriodosAnteriores` y `cuadre.anuladoDeRecibosAnteriores`. Para poder decir quién autorizó la anulación hizo falta una migración, contra lo previsto por `arquitecto-de-datos`: `0016` agrega `cobros.autorizacion_de_anulacion_id` (nula, solo en anulados), igual que la devolución guarda su autorización; no cambia índices ni RLS. La prueba 4 fija las fechas de la devolución como el dueño de la base.

### CXC-7: decisiones y pendientes (servidor, 2026-12-22)

**Rutas.** `GET /cuentas-por-cobrar/reportes/<reporte>` (`reportes-de-cartera.ver`, 30 consultas por minuto por usuario) y
`…/<reporte>/exportar` (`reportes-de-cartera.exportar`, 10 por minuto). Solo leen: quedan disponibles con la cartera apagada. Dinero como texto.

| Reporte | Filtros | Qué entrega |
|---|---|---|
| `antiguedad` | `corte`, `clienteId`, `clase`, `por` (`vencimiento` o `emision`) | `tramos`, filas por cliente y clase con `porTramo`, `total`, `aFavor` y lo que podría estar prescrito; `avisoDePrescripcion` |
| `saldos-por-cliente` | `corte`, `clienteId`, `clase` | Por cobrar, vencido, a favor, neto y posición (`deudor` o `acreedor`); totales con deudores, acreedores y lo que viene de saldos iniciales |
| `estado-de-cuenta` | `clienteId` (obligatorio), `desde`, `hasta`, `clase`, `mostrarAnulados` | Saldo anterior, líneas con saldo corrido y saldo final |
| `documentos-por-vencer` | `corte`, `clienteId`, `clase`, `dias` (30; hasta 365) | Cargos que vencen, con contraseña del cliente y fecha probable de pago |
| `cobros-realizados` | `desde`, `hasta`, `clienteId`, `clase`, `forma`, `medio`, `cuentaBancariaId` | Cobros, `anulados` (anulados y rechazados en el período) y totales por forma, medio, cuenta y clase |
| `saldos-a-favor` | `corte`, `clienteId`, `clase` | Anticipos, pagos de más y notas sin aplicar, con días; total por clase de recibo |
| `castigos` | `desde`, `hasta`, `clienteId`, `clase` | Castigos y recuperaciones con causa y régimen de ISR |

**Decisiones.**

| Tema | Cómo quedó |
|---|---|
| Clase | `control` es lo que nace de una venta de control (y el recibo de pago); lo demás, `formal`, también los saldos iniciales, que se totalizan aparte para conciliar (§24.8-J). Todo total filtrado imprime lo excluido |
| Al corte | Las piezas de `saldos.sql.ts` y `vigencia-al-corte.sql.ts`. Un recibo cuenta solo la aplicación del cargo que estaba vivo en el corte (§6.4). La suma del estado de cuenta hasta una fecha es el saldo a esa fecha, también en cada clase: el recibo que paga de la otra clase agrega un par de renglones, y un saldo negativo cuenta como a favor (con prueba) |
| Ajustes trasladados | El ajuste que se trasladó a una factura no sale en el estado de cuenta; cuenta el nuevo, con su fecha original. Es de control desde esa fecha y pasa a formal el día de la factura |
| Anulados | En el estado de cuenta, un hecho y su anulación dentro del rango se ocultan si no se pide `mostrarAnulados`. En cobros, lo anulado después del `hasta` sigue contando |
| Prescripción | Por cargo, desde su vencimiento o la fecha del último recibo con dinero del cliente, lo que sea posterior. No reinician el plazo la cuenta de apertura, las notas, los ajustes, los cruces ni la regularización. Aviso a los `prescripcion.anios_de_aviso` |
| Topes | Períodos de hasta 24 meses (por omisión, el mes en curso). La pantalla admite 2,000 líneas en estado de cuenta y cobros; Excel no tiene tope |
| Excel | Antigüedad lleva una columna por tramo de la configuración; las notas (corte, excluido, aviso) van en la hoja «Notas» |
| Devolución (pendiente de CXC-4) | Ya no admite una fecha anterior al día en que se quitó la última aplicación, o se anuló la última devolución, de sus recibos y notas (`fecha_de_aplicacion_invalida`) |

**Pendientes.**

1. ~~**CXC-7c:** las pantallas, con imprimir y «Exportar a Excel».~~ Hecho (abajo).
2. ~~`POST /cobros/:id/aplicar` y `/cruzar` admiten una fecha anterior al día en que el dinero quedó libre.~~ Corregido, también al aplicar una nota (punto 4 de la revisión).
3. La conciliación contra el mayor de Clientes y contra «Clientes sin auxiliar» (§24.8-J, C11) no está: va con VCJ-7 y VCJ-9.
4. El estado de cuenta por correo (VC-P21) queda para después; el aviso de prescripción en el estado de cuenta es de **VCJ-11**.
5. El reporte «Efectivo sin depositar» (CXC-3) sigue sin impresión ni Excel (**VCJ-7**). El de anticipos ya los tiene (punto 7 de la revisión).
6. **CXC-5, CXC-6 y CXC-8:** los reportes leen las tablas; cada paso agrega su prueba de que su hecho sale en ellos (rechazo, saldo inicial, castigo y recuperación). Un cheque rechazado ya cuenta hasta su `fecha_de_rechazo`.

### CXC-7c: pantallas (2026-12-22)

- Los ocho reportes (eran siete antes de la revisión) salen en la sección **Reportes** del menú con `reportes-de-cartera.ver`, en una sola página
  (`/cuentas-por-cobrar/reportes/<reporte>`). No piden la cartera encendida: apagada, quedan de solo lectura.
- Se arman solos al abrir (hoy como corte, el mes en curso como período); el estado de cuenta espera al cliente. Desde el
  estado de cuenta de Por cobrar, «Imprimir o exportar» abre el reporte con el cliente ya elegido.
- Imprimir y «Exportar a Excel» (`reportes-de-cartera.exportar`) usan los filtros del reporte a la vista. Si el reporte no
  cabe en pantalla (más de 2,000 líneas), queda el botón de Excel junto al mensaje.
- Lo que un filtro de clase deja fuera y el aviso de prescripción se ven arriba de las filas y en el papel.
- Sin `terceros.ver` no se puede escoger el cliente. **Falta** probarlo en el navegador (celular, modo oscuro e impresión
  de «Cobros realizados», que es la tabla más ancha).

#### Respuesta del representante del usuario (2026-12-22): revisión de CXC-7 y CXC-7c
  
  _Va después de «CXC-7c: pantallas». Corrige las filas «Al corte» y «Ajustes trasladados» de «CXC-7: decisiones y pendientes» y cierra su pendiente 2 y la parte de anticipos del 5. Nada se escala al dueño, que puede revisar y cambiar estas respuestas._
  
  **Resumen de los dictámenes**
  
  | Especialista | Dictamen |
  |---|---|
  | `contador-guatemala` | **Correcto con ajustes.** El saldo al corte, la clase por cargo vivo y el aviso de prescripción están bien planteados. Mientras no se corrijan los puntos 1, 2 y 3, un reporte filtrado por clase o a una fecha pasada no sirve para entregarlo a un cliente ni para cerrar un mes. El recibo no se reparte entre clases: se agrega un par de renglones. Un saldo negativo nunca se oculta. Encontró tres faltas que la revisión no vio: la fecha al aplicar una nota, los anticipos aplicados a un comprobante de control y dos textos que citan mal la ley en anticipos de bienes. Leyó las leyes en transcripciones, y el Criterio SAT 1-2023 solo por terceros |
  | `representante-del-usuario` | **Conforme con el contador.** Donde su dictamen era distinto vale el del contador: el nombre del par, los recibos anulados, el origen «Cobrado de más a esta fecha» y la casilla del reporte de anticipos. Corrige un error suyo: con «Todas», la suma de los meses tampoco da siempre el total del rango (punto 2) |
  
  Los índices (punto 9) son técnicos: `arquitecto-de-datos` los confirmó el 2026-12-23 (dictamen en «CXC-7», apartado de los índices).
  
  **Respuestas a las preguntas de `contador-guatemala`**
  
  | # | Pregunta | Respuesta |
  |---|---|---|
  | 1 | Con «Todas», ¿el par se oculta en pantalla y papel, con el saldo por clase al pie, y va en Excel? | Sí. El pie sale solo si el cliente tiene movimientos de las dos clases (punto 1) |
  | 2 | ¿Lo aplicado a un comprobante de control cuenta como «sin factura» en el reporte de anticipos? | Sí, en columna aparte. En una empresa no inscrita cuenta como liquidado, porque no emite factura (punto 7) |
  | 3 | ¿Ese reporte lleva la casilla «Incluir los que aún no llegan a su fecha», apagada por omisión? | Sí. Apagada, una línea dice cuántos son y por cuánto (punto 7) |
  | 4 | ¿Se corrigen ahora los dos textos de anticipos de bienes? | Sí, y también la descripción de la variable que los rige (punto 8) |
  
  **1. Estado de cuenta por clase.** El recibo (o la nota) sale una vez, completo y con la clase con que se entregó: no se reparte.
  - Si su dinero paga un documento de la otra clase, se agrega un **par de renglones** por ese monto: uno sube el saldo de la clase de donde sale y el otro baja el de la clase adonde entra.
  - **Fecha:** la de la aplicación o, si es posterior, la de emisión del documento que paga. El par existe mientras esa aplicación cuenta en el corte, con las mismas condiciones del saldo (`vigenteAlCorte` y `documentoCuentaAlCorte`). Se deshace el día en que se quita la aplicación, se anula o rechaza el recibo, o una factura sustituye al comprobante que pagaba.
  - **Nombre:** «Cruce de saldo», con su número y el del recibo. En una regularización, «Abono trasladado del comprobante», porque el traslado no es un cruce (CXC-3b, respuesta 1).
  - **Diferencia menor trasladada:** es de control desde su fecha y pasa a formal el día de la factura.
  - **Con «Todas»:** el par no sale en pantalla ni en papel, y no suma en «Cargos» ni «Abonos». Al pie va «Saldo final: formal Q…, control Q…», solo si el cliente tiene movimientos de las dos clases. En Excel sí van los dos renglones, para que quien sume por la columna «Clase» llegue al saldo correcto, y la hoja «Notas» dice que no son dinero nuevo.
  - «Mostrar anulados» vale igual para un par hecho y deshecho dentro del rango.
  - **Debe cumplirse en cada clase y a cualquier fecha:** saldo final = neto de «Saldos por cliente»; saldo anterior = saldo final del período anterior; formal + control = «Todas».
  - **Por qué:** si se repartiera el recibo, un estado de cuenta ya entregado cambiaría al llegar la factura, y un corte pasado no cambia (CP5-a, respuesta del dueño; CXC-4, punto 10).
  
  **2. Cobros realizados por clase (§24.8-I).**
  - **Cobrado de una clase** = lo aplicado a documentos de esa clase al último día del período + lo no aplicado y lo devuelto de los recibos de esa clase. Formal + control = «Todas». Aplicado, devuelto y a favor siguen la misma regla, para que sigan sumando lo cobrado.
  - Un recibo que pagó de las dos clases sale en los dos filtros, cada uno con su parte. Al filtrar por clase se ven «Monto del recibo» y «De la clase elegida»; «Cobrado» y los totales por forma, medio y cuenta suman la parte.
  - «Retenido» es siempre formal (§24.8-C): con «Solo de control» da Q0.00. Un recibo de solo retenciones, que no trae dinero, sale en «Solo formales».
  - **Anulados y rechazados:** salen con la parte que tenían en cada clase el día antes de su baja; si no tenían nada aplicado, en la clase del recibo. No suman en lo cobrado.
  - **Aviso al filtrar por clase:** «Para conciliar con el banco o la caja use «Todas»: un depósito puede pagar documentos de las dos clases».
  - **Efecto aceptado, que la ayuda explica:** la suma de los meses puede no dar el total del rango. Por clase, porque un cruce o una factura posterior cambia la clase de lo cobrado. Con «Todas», solo por un recibo de un mes anulado o rechazado en otro, que sale en «Anulados y rechazados en el período». El mes ya entregado no cambia.
  
  **3. Saldos negativos a una fecha de corte.** Cuenta todo saldo distinto de cero. Antigüedad, saldos por cliente, saldos a favor y estado de cuenta deben coincidir.
  - **Documento cobrado de más:** va en «A favor», con la clase del documento y el origen propio «Cobrado de más a esta fecha» («Pago de más» ya es el sobrante de un recibo). No resta en los tramos, lo vencido, lo por vencer, lo de saldos iniciales ni lo que podría estar prescrito.
  - **Recibo o nota en negativo:** se muestra con su signo en «A favor», con la marca «Por revisar». Con el punto 4 no deberían nacer más.
  - **Aviso en pantalla, papel y Excel:** «A esta fecha hay N documentos cobrados de más por Q X. Pasa cuando un cobro se anuló después y se registró otro con fecha anterior. Revise sus cobros; no es dinero por devolver». (Reemplazado por el texto del punto 1 de «revisión de CXC-8 y CXC-8c».)
  - **Detalle en «Saldos a favor de clientes»:** «Al 28/02, la factura A-1 aparece cobrada de más en Q100.00: cuenta el recibo 12, anulado el 03/03, y el que lo reemplazó». Los totales por clase de ese reporte ya no dicen «de recibo», porque también incluyen documentos.
  - No se bloquea registrar otra vez el cobro con su fecha real, porque es la del depósito.
  - **Por qué:** anular no cambia el pasado (CXC-4, punto 10), el mayor tendrá ese mismo saldo a esa fecha (VCJ-12) y lo que deben los clientes no se compensa con lo que se les debe (§14.2 de cartera).
  
  **4. Fecha al aplicar o cruzar un saldo a favor.** Se corrige en este paso en tres lugares: aplicar un saldo a favor, cruzarlo y aplicar una nota de crédito o de abono.
  - Usan la misma consulta de la devolución (`LiberacionesDeSaldo.ultima`). La fecha no puede ser futura ni anterior al recibo o la nota, a la emisión del documento o al último día en que se liberó dinero de ese recibo o nota. Ese mismo día sí se acepta.
  - Vale la última liberación aunque otra parte del recibo estuviera libre antes: es la regla simple que ya tiene la devolución.
  - Mensaje: «Ese dinero quedó libre el {fecha}. Use esa fecha o una posterior».
  - Cuando Contabilidad cierre períodos, ese cierre también manda.
  - **Por qué:** el mismo dinero no puede contar dos veces en un corte.
  
  **5. Filtros en pantalla, papel y Excel (S-12, CV-20).**
  - Una línea siempre visible nombra los filtros de cada reporte, también los que están en «todos»: «Cliente: todos · Clase: formales y de control · Forma: cheque · Medio: todos · Cuenta: todas». «Incluye anulados» sale solo si se pidió, y la cuenta, solo con Bancos. En Excel va en la hoja «Notas».
  - Los filtros y sus nombres vienen en la respuesta del servidor. En pantalla se ven junto al resultado y son los que lo armaron, aunque el formulario haya cambiado; imprimir y Excel usan esos.
  - «Solo formales» agrega «incluye saldos iniciales», que pueden no tener factura.
  - **«Fuera de los filtros: Q X»** es una sola cifra para clase, forma, medio y cuenta. Con uno de esos filtros activo se muestra siempre, aunque sea Q0.00. El tope de 2,000 líneas en pantalla se sigue contando después de filtrar.
  - **El cliente solo se nombra.** Ese papel muchas veces se le entrega: no debe decir lo que deben los demás. Lo excluido por los otros filtros se calcula dentro de ese cliente.
  - **Antigüedad por emisión:** «Días contados desde la emisión; no indica que esté vencido», y los tramos se titulan «0 a 30 días de emitido».
  
  **6. Cómo se mide lo excluido.** Igual que el total del reporte (S-12):
  
  | Reporte | Excluido |
  |---|---|
  | Antigüedad y saldos por cliente | Por cobrar y a favor |
  | Documentos por vencer | Solo lo que vence en el mismo plazo, sin lo vencido, lo de después ni lo a favor |
  | Saldos a favor | Solo lo a favor |
  | Estado de cuenta | Saldo final |
  | Cobros realizados | Cobrado |
  | Castigos | Castigado y recuperado |
  
  **7. «Anticipos con servicio vencido sin factura» (§24.10-F3).** Es el octavo reporte de cartera y entra en este paso con pantalla, impresión y Excel.
  - **Qué lista:** los anticipos de servicio vigentes con la fecha pactada antes de hoy y algo sin factura. **Sin factura = monto − aplicado a documentos formales − devuelto.** Lo aplicado a un comprobante de control no lo saca de la lista hasta que se regularice; hoy el servidor lo esconde (`anticiposDeServicioVencidos`, en `consultas-de-cobros.drizzle.ts`).
  - **Empresa no inscrita (§3.9):** se titula «Anticipos por liquidar», no cita ley, y lo aplicado a un comprobante de control también se resta.
  - Es a hoy y sin más filtros que la casilla: es una lista de control que debería estar vacía.
  - **Casilla «Incluir los que aún no llegan a su fecha»**, apagada por omisión. Apagada, una línea dice «Además hay N anticipos por Q X que aún no llegan a su fecha». Encendida, el papel y el Excel lo dicen. Importa porque, en servicios, la obligación de facturar nace al cobrar y no en la fecha pactada.
  - **Columnas:** cliente, recibo, clase, fecha del cobro, contrato, fecha pactada, días pasados, monto, facturado, solo con control, devuelto, sin factura y recibo de anticipo (DTE). Primero lo más atrasado; arriba, el total y «Al {hoy}». En el celular, tarjetas.
  - **Acceso:** `reportes-de-cartera.ver` y `.exportar`, con los mismos límites de consultas de los otros siete. Está siempre en el menú, también con la cartera apagada.
  - **Texto en empresa inscrita:** «Ya pasó la fecha pactada. Si el servicio se prestó, emita la factura (Ley del IVA, arts. 4 y 34) y aplíquele el anticipo. Si no se va a prestar, devuelva el dinero. Consulte a su contador». **No inscrita:** «Ya pasó la fecha pactada. Aplique el anticipo a la venta o devuelva el dinero».
  
  **8. Textos de anticipos de bienes.** En bienes, la ley pide la factura al entregar, no al recibir el anticipo (Ley del IVA, art. 34; §24.2 ya distingue el IVA del bien y el del servicio).
  
  | Dónde | Texto nuevo |
  |---|---|
  | `anticipos.ts`, aviso de un bien | «En bienes, la ley pide la factura al entregar (Ley del IVA, art. 34). Si su empresa prefiere facturar el anticipo, adelanta el impuesto a la fecha de esa factura. Consulte a su contador.» |
  | `errores-de-anticipos.ts`, `anticipo_sin_factura` | «Su empresa pide facturar los anticipos por bienes antes de cobrarlos: registre primero la factura y cobre sobre ella.» |
  | `libro-de-ventas/configuracion.ts`, descripción de `libro-de-ventas.anticipos.tratamiento` | «Qué pasa con un cobro sin cargos (anticipo): `aviso` (solo se avisa) o `factura_obligatoria` (se rechaza el de un bien; el de un servicio solo se avisa).» |
  
  _Al unir VCJ-8 (2026-12-23) quedaron en el sistema los textos de su punto 11 y de su punto 25, posteriores a estos: dicen lo mismo de la ley y agregan que el recibo no es factura._
  
  La tercera fila no la pidió el contador: la descripción actual dice que el cobro se rechaza, sin aclarar que solo pasa con bienes. Se ajusta `cobros.prueba.ts` (espera «se factura al recibirlo») y el paso 3 de §8.3 de cartera («lo prudente es facturarlo»). La política de la empresa no cambia.
  
  **9. Índices.** Los índices por `cargo_id` de `aplicaciones_de_cobros`, `aplicaciones_de_abonos` y `retenciones_aplicadas` son parciales (`where vigente`) y un reporte a una fecha no los puede usar. Se corrige en este paso, con la siguiente migración libre del módulo e índices completos por `cargo_id`. Se sigue el precedente de CP5-2: se mide el plan con volumen (20,000 documentos y 30,000 pagos, dos empresas) y solo se crean los que el plan use.
  
  **Predeterminados y configuración**
  
  | Qué | Predeterminado | Configurable |
  |---|---|---|
  | Clase | Todas | Filtro en pantalla |
  | Base de la antigüedad | Vencimiento | Filtro en pantalla |
  | Tramos | 30, 60 y 90 días | Por empresa, `cuentas-por-cobrar.antiguedad.tramos` (ya existe) |
  | Plazo de «por vencer» | 30 días (1 a 365) | Filtro en pantalla |
  | Fecha al aplicar o cruzar | Hoy | Las pantallas usan hoy; la API admite otra dentro de la regla del punto 4 |
  | Anticipos que aún no llegan a su fecha | No se incluyen, pero se dice cuántos son | Casilla en pantalla |
  | Anticipos por bienes | `aviso` | Por empresa, `libro-de-ventas.anticipos.tratamiento` (ya existe) |
  | Cobro con fecha anterior a la anulación de otro del mismo documento | `avisar` | Por empresa e instalación (CXC-3b-R; rige solo el cobro y toda reapertura: «revisión de CXC-8 y CXC-8c», punto 1) |
  | Puntos 1 a 6, y que el reporte de anticipos no se apague | Fijo | No: es la exactitud de un saldo y un control, igual en todo rubro y régimen |
  
  **Pruebas para cerrar el paso** (PostgreSQL real; antigüedad, saldos por cliente y estado de cuenta, con «Todas», «Solo formales» y «Solo de control»; negativo = a favor)
  
  | Caso | Corte | Formal | Control | Todas |
  |---|---|---|---|---|
  | A. Anticipo de control Q1,000 (10-ene), factura Q1,000 (20-ene), cruce (5-feb) | 15-ene | 0 | −1,000 | −1,000 |
  | | 31-ene | 1,000 | −1,000 | 0 |
  | | 5-feb | 0 | 0 | 0 |
  | A, si el cruce se quita el 1-mar | 28-feb | 0 | 0 | 0 |
  | | 1-mar | 1,000 | −1,000 | 0 |
  | B. Recibo formal Q50 sin aplicar, comprobante de control Q50, cruce (5-feb) | 31-ene | −50 | 50 | 0 |
  | | 5-feb | 0 | 0 | 0 |
  | C. Datos de `traslados-de-deuda.prueba.ts`, con recibos de pago | 20-ene | 0 | 200.00 | 200.00 |
  | | 15-feb | 0 | 104.25 | 104.25 |
  | | 25-feb | 0 | 124.25 | 124.25 |
  | | 1-mar | 124.25 | 0 | 124.25 |
  | D. Factura Q100; recibo del 28-feb anulado el 3-mar y registrado otra vez con fecha 28-feb | 28-feb | −100 (por cobrar 0, a favor 100) | 0 | −100 |
  | | 3-mar | 0 | 0 | 0 |
  
  1. **B, y el comprobante se factura el 20-feb:** Q0 en las dos clases desde el 5-feb. Con «Todas», el par no sale en pantalla y sí en Excel.
  2. **Cobros realizados.** A: enero, formal 0 y control 1,000; enero a febrero, formal 1,000 y control 0. C: febrero, control 65; febrero a marzo, formal 65. D: febrero, 200; marzo, cobrado 0 y un anulado de 100; febrero a marzo, 100.
  3. **Solo retenciones:** con «Solo formales» sale con Q0.00 cobrado y su retención; con «Solo de control» no sale.
  4. **Fecha:** recibo de Q100 quitado de la factura A el 5-feb. Aplicarlo a la B con fecha 20-ene se rechaza; con 5-feb se acepta. Igual al cruzar y con una nota de crédito.
  5. **Por vencer, «Solo formales», 30 días:** formal Q500 a 10 días; de control, Q300 a 5 días, Q200 ya vencido, Q400 a 60 días y Q50 a favor. Vence en el plazo Q500; fuera de los filtros, Q300.
  6. **Filtros:** cobros por cheque; papel y Excel nombran el filtro, y cobrado + excluido = total sin filtros. La antigüedad por emisión lo dice.
  7. **Anticipos:** Q1,000 de servicio con la fecha pasada y Q400 aplicados a un comprobante de control. Empresa inscrita: «Solo con control» Q400 y «Sin factura» Q1,000; al regularizarlo, «Facturado» Q400 y «Sin factura» Q600. No inscrita: por liquidar, Q600. Con y sin la casilla; pantalla, impresión y Excel; sin `.exportar`, 403.
  8. Lo mismo por la API, con datos de las dos clases, no solo con objetos en memoria.
  
  **Pendientes anotados (no frenan CXC-7)**
  - **CXC-3b-R:** al registrar un cobro, o al aplicar o cruzar un saldo, con fecha anterior a la anulación de otro pago del mismo documento, avisar: «Ese día el documento ya estaba pagado con el recibo X, anulado el {fecha}. Entre esas fechas saldrá cobrado de más». Variable `cuentas-por-cobrar.cobros.fecha_anterior_a_una_anulacion`: `avisar` (predeterminado) o `bloquear`, en empresa e instalación. **Cambiado por «revisión de CXC-8 y CXC-8c», punto 1:** la variable rige solo el cobro; aplicar y cruzar se rechazan.
  - **VCJ-7:** impresión y Excel de «Efectivo sin depositar».
  - **VCJ-9:** repetir los casos A, B y C con el traslado real desde Libro de ventas, también cuando el traslado cierra un cruce.
  - **VCJ-11:** avisar de los documentos, cobros, rechazos y anulaciones con fecha hasta el corte que se registraron después, como en Cuentas por pagar (CP5-b).
  
  **Textos por corregir**
  - «CXC-7: decisiones y pendientes»: la igualdad de saldos vale también por clase; pendientes 2 y 5.
  - «CXC-7c: pantallas»: los siete reportes son ocho.
  - §4.5: sobran dos restos de la versión anterior, «servicios en empresa inscrita, aviso» y «cobro sin cargos, de bienes o de servicios (`anticipo_sin_factura`)». El segundo contradice la regla vigente.
  - `docs/PLAN.md`: una entrada nueva en la bitácora; la de CXC-7c no se reescribe.
  - `docs/DONDE-QUEDAMOS.md`: la nota de CXC-7, que hoy solo menciona la devolución.

**Cómo quedó programado (2026-12-22).** Los pares entre clases salen de `pares-entre-clases.sql.ts`. Los reportes devuelven `filtros` y
`notas`, que usan la pantalla, el papel y el Excel; `excluido` es nulo si no se filtró nada que deje fuera. El octavo reporte conserva la ruta
`…/reportes/anticipos-de-servicio-vencidos` (ahora con `/exportar`). Índices: `0019` deja completos los tres por `cargo_id`; con 20,000
documentos, 30,000 cobros y dos empresas, sobre tablas temporales, los parciales obligaban a recorrer la tabla por cada documento (998 ms para
400 documentos) y los completos se usan (344 ms para 10,000). **Falta** que `arquitecto-de-datos` los confirme (condición para unir el paso) y
probar las pantallas en el navegador.

**Corregido tras la revisión de Opus (2026-12-23).** Sin filtros, `excluido` llegaba como `0.00` en el estado de cuenta y en cobros
realizados; ahora llega nulo. El estado de cuenta filtra el cliente en el recibo, el documento o la devolución, que tienen índice por cliente,
y ya no en las tablas que cuelgan de ellos, sin índices nuevos: con 200,000 documentos, 300,000 cobros y dos empresas, con RLS, pasó de unos
80 ms y 13,000 bloques a 23 ms y 1,000, salvo en clientes con mucho movimiento y en `castigos`, donde PostgreSQL prefiere recorrer enteras algunas tablas.

> **Dictamen de `arquitecto-de-datos` (2026-12-23): confirmado, sin cambios.** Se midió con 50,000 cargos, 99,805 aplicaciones de cobros y 14,954 retenciones en 3 empresas, como `arrancar_app` y con la RLS activa. Los tres índices completos por `cargo_id` de `0019` se usan y ninguno sobra: la cartera al corte de un cliente grande pasó de 23.3 s y 5.5 millones de bloques a 0.5 s y 45,000, y la de una empresa entera, que con los parciales no terminaba en 55 s, tarda de 6 a 12 s. Basta `(cargo_id)`: hay unas dos filas por cargo y la RLS las filtra. Reemplazan a los parciales, sirven también al saldo de hoy y no falta otro índice. El filtro por cliente del estado de cuenta es correcto, porque las llaves compuestas incluyen `cliente_id`, y entra por los índices `(empresa_id, cliente_id…)` de documentos, cobros y devoluciones: 4.5 ms y 596 bloques para un cliente medio, y entre 107 y 166 ms para uno con 3,405 hechos, donde PostgreSQL prefiere recorrer enteras algunas tablas que cuelgan. En 40 clientes y dos cortes, la suma del estado de cuenta fue igual al saldo de la cartera (sin cruces ni traslados, que cubren las pruebas del paso). **Para después, sin frenar CXC-7:** medir y decidir si se apaga el JIT de PostgreSQL para la aplicación (más de la mitad del tiempo en los reportes de empresa entera) y calcular el saldo una sola vez por documento en `documentosConSaldoAl`.

**Unión con CXC-6 (2026-12-23).** La migración de los índices pasó a `0019_cxc_7_indices_por_cargo`. Decidido abajo: no cuenta como cobrado y va en su propia sección.

#### Respuesta del representante del usuario (2026-12-23): la cuenta de apertura y la prescripción en los reportes de cartera

_Va después de «Unión con CXC-6 (2026-12-23)» y cierra su «Por decidir». Completa los puntos 2 y 5 de la respuesta del 2026-12-22 y la fila «Prescripción» de «CXC-7: decisiones y pendientes». Nada se escala al dueño, que puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | **Correcto con ajustes.** Lo aplicado a la cuenta de apertura no es cobrado: va en sección y cifra aparte. Es criterio contable y buena práctica; no conoce una norma tributaria que lo fije. Tampoco reinicia el plazo de prescripción. Halló dos faltas más: aplicar o cruzar un saldo a favor reinicia el plazo, y la variable de años no admite el plazo general de cinco. Leyó el Código Civil (arts. 1506, 1507, 1508 y 1514) en una transcripción, por extracto automático; falta cotejarlo con el texto oficial. Citó de memoria las NIIF para las PYMES y el art. 9 del Código de Comercio |
| `representante-del-usuario` | **Conforme con el contador.** Había dejado para VCJ-11 el saldo a favor aplicado, hasta que el contador lo confirmara. Ya lo confirmó, así que entra en este paso (punto 3) |
| `arquitecto-de-datos` | **Sin dictamen todavía** (punto 5) |

**1. «Cobros realizados»: la cuenta de apertura no es dinero cobrado.**
- No suma en «Cobrado», en lo aplicado formal o de control, en los totales por forma, medio y cuenta, ni en «Fuera de los filtros».
- Va en una sección propia al final, con su cifra: **«Dado por cobrado con la cuenta de apertura (sin dinero): Q X»**. Es igual en pantalla, papel y Excel, y solo sale si hubo aplicaciones o anulaciones de esa forma en el período. En Excel no se mezcla con las filas de lo cobrado.
- **Columnas:** fecha, número interno, cliente, documentos, clase, monto, motivo, quién la registró y estado.
- **Ayuda:** «No es dinero recibido en este período: son saldos iniciales que ya estaban cobrados antes de empezar en Arrancar. No lo busque en el banco ni en la caja».
- **Anuladas en el período:** salen marcadas en esta sección, sin sumar, y no en «Anulados y rechazados». Una anulada después del `hasta` sigue contando, como los demás cobros.
- **Filtros:** le aplican el período, el cliente y la clase. La forma, el medio y la cuenta no; si uno está activo, la sección dice «No la limitan los filtros de forma, medio ni cuenta».
- **Con filtro de clase:** suma la parte de esa clase y dice cuánto quedó en la otra. Formal + control = «Todas».
- El filtro «Forma» de este reporte ya no ofrece ni acepta «Cuenta de apertura». El de la lista de Cobros la conserva.
- Sus filas cuentan en el tope de 2,000 líneas de la pantalla.
- **No cambia:** la aplicación sigue bajando lo que debe el cliente en antigüedad, saldos por cliente y estado de cuenta. «Solo retenciones» sigue con Q0.00 cobrado y su retención aparte.
- **Por qué:** el evento ya la marca `sin_dinero`, «Cobrado» debe conciliar con el banco y la caja, y Cuentas por pagar ya la muestra aparte (R8, sección 4). No se oculta porque es una excepción con permiso propio, y va en el mismo reporte porque ahí la busca quien pregunta por qué bajó la deuda.

**2. Prescripción: la cuenta de apertura no reinicia el plazo.**
- `ultimoAbono` deja fuera la forma `cuenta_de_apertura`. Si no hay otro abono, el plazo corre desde el vencimiento (o la emisión, si no tiene).
- **Por qué:** es una corrección de la empresa; el cliente no pagó ni reconoció nada ese día. Es la regla de §6.5 para la regularización. Como el aviso no bloquea ni cancela, es peor callarlo en las deudas viejas.

**3. Prescripción: un saldo a favor aplicado o cruzado cuenta desde la fecha del recibo.**
- `ultimoAbono` usa la fecha del recibo (`c.fecha`), no la de la aplicación. La aplicación solo cuenta si estaba vigente al corte, como hoy.
- Si el recibo es anterior al vencimiento, manda el vencimiento (`podriaEstarPrescrita` ya toma el posterior).
- El saldo a favor inicial no necesita excepción: ya guarda la fecha en que se recibió.
- **Por qué:** la empresa puede aplicar o cruzar sola; el acto del cliente fue entregar el dinero. En un cobro normal no cambia nada.

**4. Años para el aviso: de 1 a 5.**
- `cuentas-por-cobrar.prescripcion.anios_de_aviso` admite hasta 5 (hoy, 4). El predeterminado sigue en 2, que avisa antes.
- **Ayuda de la variable y del aviso:** «Es una alerta para consultar a su abogado, no una declaración de que la deuda prescribió. Arrancar no conoce las demandas notificadas ni los reconocimientos de deuda firmados, que también interrumpen el plazo».
- **Por qué:** el plazo general es de cinco años (Código Civil, art. 1508, según el contador), y a quien no es comerciante podría no aplicarle el de dos. Arrancar es para cualquier rubro.

**5. Índices de `0019` y filtro por cliente del estado de cuenta: cumplido el 2026-12-23** (dictamen más arriba; lo que sigue es la condición como se pidió). `arquitecto-de-datos` debe dar su dictamen antes de unir. Que la revisión de código los vea correctos no lo reemplaza. Con su visto bueno se anota aquí y se quita el pendiente de la fila CXC-7 de §24.5, de «Cómo quedó programado» y de la bitácora de `docs/PLAN.md`, sin otra consulta al representante.

**Predeterminados y configuración**

| Qué | Predeterminado | Configurable |
|---|---|---|
| Cuenta de apertura fuera de «Cobrado» y en su sección | Siempre | No: es la exactitud de un total que se concilia, igual en todo rubro y régimen |
| Qué reinicia el plazo del aviso | Solo dinero entregado por el cliente, en la fecha del recibo | No: un acto propio de la empresa no es un pago ni un reconocimiento del deudor |
| Años para el aviso de prescripción | 2 | Sí, de 1 a 5, por empresa e instalación: `cuentas-por-cobrar.prescripcion.anios_de_aviso` |
| Efecto del aviso | Solo avisa; nunca cancela el saldo | No (§6.5) |

**Pruebas para cerrar el paso** (por la API, con PostgreSQL real)
1. En enero, Q5,000.00 por banco y Q11,200.00 a la cuenta de apertura: «Cobrado» Q5,000.00 y sección de apertura Q11,200.00. «Sin dinero» y «Sin cuenta bancaria» no incluyen los Q11,200.00. El Excel da lo mismo.
2. Los mismos datos con el filtro de esa cuenta bancaria: «Fuera de los filtros» Q0.00 y la sección sigue visible.
3. Los mismos datos con «Solo de control»: los Q11,200.00 formales no suman, y la sección dice que quedaron en la otra clase.
4. Apertura de enero anulada en febrero: enero no cambia; en febrero sale marcada en su sección, sin sumar, y «Cobrado» no cambia. Si se anula dentro de enero, la cifra de enero es Q0.00 con su fila marcada.
5. Factura inicial vencida el 15/03/2023, con Q200.00 a la cuenta de apertura el 01/01/2026 y aviso a 2 años: al 01/01/2026 sale en «Podría estar prescrito». Con un cobro real del cliente fechado ese día, no sale.
6. Factura vencida el 01/02/2024 y sobrante de un recibo del 10/03/2024, aplicado en parte el 01/12/2026: al 01/12/2026 sale en «Podría estar prescrito». Igual si se cruza. Con un cobro nuevo fechado el 01/12/2026, no sale.
7. La variable acepta 5 y rechaza 6.

**Pendiente anotado (no frena CXC-7), para VCJ-11:** cotejar con el texto oficial los arts. 1506, 1507, 1508 y 1514 del Código Civil y el art. 9 del Código de Comercio. Mientras tanto, el aviso conserva «podría» y las pantallas no citan artículos.

**Textos por corregir**
- «Unión con CXC-6 (2026-12-23)»: «**Por decidir:** …» pasa a «Decidido abajo: no cuenta como cobrado y va en su propia sección».
- §6.5 y la fila «Prescripción» de «CXC-7: decisiones y pendientes»: «Por cargo, desde su vencimiento o la fecha del último recibo con dinero del cliente, lo que sea posterior. No reinician el plazo la cuenta de apertura, las notas, los ajustes, los cruces ni la regularización».
- `docs/PLAN.md`: una entrada nueva en la bitácora.
- `docs/DONDE-QUEDAMOS.md`: CXC-7 espera estas correcciones y el dictamen de `arquitecto-de-datos`.

**Cómo quedó programado (2026-12-23).** La sección sale de `cuenta-de-apertura.ts`; en Excel es la hoja «Cuenta de apertura» (el intercambio admite
`hojasAdicionales` en los reportes que solo se exportan). La ayuda del aviso va dentro del propio aviso y de la descripción de la variable.
Pruebas en `cuentas-por-cobrar-reportes-apertura.api.prueba.ts`. **Sigue pendiente** el dictamen de `arquitecto-de-datos` (punto 5).

#### Respuesta del representante del usuario (2026-12-22): aprobaciones de Bancos en las devoluciones

_Cierra el «Para decidir» de «Menor de CXC-4» (`DONDE-QUEDAMOS.md`). Lo programa CXC-3b-R. Sigue la numeración de las dos respuestas anteriores: completa el punto 1 (efectivo de la caja) y amplía la huella del punto 2. Ya lleva las correcciones del contador y de `seguridad`; la respuesta siguiente explica cada una. El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Con la aprobación de Bancos encendida, una sola persona puede devolver con cheque o nota de débito un saldo que no nació de un cobro directo. Recomienda exigir otra persona cuando la aprobación aplica, por control interno. La alternativa que dio es aceptar el hueco y decirlo en la ayuda, como en los anticipos de Cuentas por liquidar. Su dictamen de aprobaciones del 2026-11-18 ya aclara que es control interno y no una obligación legal |
| `representante-del-usuario` | Conforme con exigirla. Los puntos 13, 14 y 15 los agregó él. El contador y `seguridad` los revisaron después y los confirmaron con los cambios que explica la respuesta siguiente |

**11. Otra persona cuando Bancos pide aprobación.** Antes de emitir el cheque o la nota de débito, la devolución consulta `bancos.evaluar_aprobacion`. Si aplica, otra persona la autoriza, sin importar de qué recibo o nota salió el saldo. Sin Bancos no se consulta nada.

**Para que nadie parta un monto y quede bajo el nivel** (con la aprobación de ese medio encendida):

- Lo pagado a cualquiera de los nombres del cliente se suma junto: el que se muestra, la razón social, el comercial y sus nombres y apellidos, comparados como en Bancos, sin tildes ni mayúsculas.
- Se pide siempre, sin mirar el monto, si la devolución lleva una fecha anterior a hoy o si el cheque o la nota va a nombre de alguien que no es el cliente.
- Con `acumular_por` en `no`, ninguna de las dos aplica: esa empresa ya eligió ver cada pago por separado.

**Cómo funciona:**

- Sin autorización se rechaza con código propio (p. ej. `devolucion_requiere_otra_persona`, 422) y no se crea nada: ni movimiento ni número.
- La consulta a Bancos, el uso de la autorización y el movimiento van en la misma transacción. Se consulta con el nombre que de verdad se imprime: el escrito o, si está vacío, el del cliente.
- La pantalla intenta la devolución; si el servidor responde ese código, abre la ventana de autorización y la reenvía sin perder lo escrito. Lo hace `conAutorizacion`, que hoy solo reacciona a `autorizacion_requerida` y debe aceptar también el código nuevo.
- No pasa por la bandeja de solicitudes de Bancos: la otra persona autoriza al momento.
- Si Bancos pide dos aprobadores, basta una autorización, porque quien registra y quien autoriza ya son dos personas (Q-A7 a). En ese caso autoriza alguien con `bancos.solicitudes.aprobar` (punto 13).
- **Por qué:** el dueño aceptó que la separación se encienda sola con la aprobación de Bancos, porque sin ella la aprobación se salta pagando desde otro módulo (Q-A3 a). El hueco de Cuentas por liquidar se aceptó porque cerrarlo cambiaba un flujo ya aprobado (Q-A6 c); aquí la autorización de otra persona ya existe.

**12. Configuración: la de Bancos, sin variable propia** (§3.8 de aprobaciones de Bancos).

| Variable | Por omisión | Qué decide |
|---|---|---|
| `bancos.aprobaciones.cheques` y `.notas_de_debito` | Apagadas | Si se pide otra persona, cada medio por separado |
| `bancos.aprobaciones.niveles` | Desde Q0.00 | Desde qué monto |
| `bancos.aprobaciones.acumular_por` | Por día | Cómo se suma lo pagado al mismo beneficiario |

Con los valores por omisión se devuelve como hoy. Estas variables y `bancos.aprobaciones.transferencias` pasan a ser `auditada` y solo del nivel empresa antes del primer cliente (paso AB-8): hoy se apagan sin dejar motivo ni valor anterior, y ahora también deciden las devoluciones. No se puede eximir solo a las devoluciones: para Bancos, la orden de otro módulo siempre pide aprobación, igual que en Cuentas por pagar, Caja chica y Planilla.

**13. Quién autoriza.** Alguien distinto de quien registra, que trabaje en la empresa y tenga `cuentas-por-cobrar.devoluciones.crear` o `bancos.solicitudes.aprobar`. El segundo es el permiso de quien la empresa ya designó para aprobar cheques, y es el único que sirve en dos casos: desde el monto en que Bancos pide dos aprobadores y cuando el cheque o la nota va a nombre de alguien que no es el cliente. Si no, dos cajeros podrían autorizarse entre sí cualquier monto. La regla de una acción admite hoy un solo permiso: la acción nueva acepta cualquiera de los dos y `devolver_saldo_directo` sigue solo con `devoluciones.crear`.

- Nadie se autoaprueba cuando la autorización la pide Bancos, ni con acceso total ni siendo el único usuario. Cuando solo la pide VU-P2, hoy tampoco; para un negocio de una sola persona falta la respuesta del dueño (punto 17). El servidor lo revisa al conceder la autorización y otra vez al usarla.
- El superacceso tampoco autoriza. Ya queda fuera de forma expresa: la verificación de la contraseña lo rechaza y la lista de personas de la empresa no lo incluye. Falta la prueba.
- Tampoco autoriza quien usa una contraseña que le puso otra persona, hasta que él mismo la cambie (§24.10-Z.2, decisión del dueño). Rige en toda autorización de Ventas y cobros, también al autoaprobarse; hoy solo se revisa al apagar funciones. A un usuario recién creado no se le bloquea, porque darle el permiso a alguien de confianza es la salida que ofrece el mensaje: el reporte muestra desde cuándo es usuario y quién lo dio de alta.
- Si el saldo también nació de un cobro directo, rige además VU-P2: quien autoriza tiene `devoluciones.crear` y no cobró ese recibo. Basta una persona que cumpla las dos reglas; en los dos casos de arriba, alguien con los dos permisos.
- Quien cobró no autoriza, pero sí puede registrar la devolución para que la otra persona la autorice. Si los recibos los cobraron personas distintas y nadie queda libre, se hace una devolución por cada una. El servidor lo revisa antes de conceder la autorización y el mensaje lo explica; hoy acepta la contraseña y rechaza la devolución después.
- La ficha de la devolución dice quién la registró, quién la autorizó, con qué permiso y por qué se pidió.
- **Si nadie más puede autorizar,** se rechaza y el mensaje da las salidas (punto 16). Le pasa a la empresa que encendió la aprobación sin tener quién apruebe, que tampoco puede emitir ese cheque desde Bancos, y al negocio de dos personas cuando el saldo nació de un cobro directo y la otra fue quien cobró. En este segundo caso la salida es cambiar los papeles: registra quien cobró y autoriza la otra.
- **Fijo:** la empresa decide si enciende el control; encendido, si alguien pudiera autorizarse a sí mismo no habría control.

**14. Efectivo y anulación.** La aprobación de Bancos no mira el efectivo. El que sale de la caja lleva el control de la caja, esté o no encendida esa aprobación; si no, sería la forma de saltársela.

| Turno de donde sale | Quién más interviene |
|---|---|
| De otra persona | Su responsable acepta, por cualquier monto (punto 1). Esa aceptación es la segunda persona. Así queda definida `aceptar_devolucion`: sin permiso propio, solo el responsable de ese turno y nunca autoaprobada |
| De quien devuelve | Otra persona con `devoluciones.crear` y acceso a la caja (§4.8, VJ-P12). Si no existe otra, se permite y queda `autoaprobada`, con el bloqueo de 30 días de VU-P8 |
| Cualquiera, si el saldo nació de un cobro directo | Rige además VU-P2: quien acepta o autoriza tiene `devoluciones.crear` y no cobró ese recibo. Si el responsable del turno no cumple, la devolución no sale de ese turno: se hace desde otro o por otro medio |

- **Configurable:** `cuentas-por-cobrar.devoluciones.tope_de_caja_sin_autorizacion` (nombre propuesto; solo del nivel empresa, como `cobros.tope_directo`, y `auditada`). Sobre ese monto se pide otra persona en el turno propio. Cuenta junto lo que esa persona ya devolvió hoy sin autorización, a cualquier cliente y desde cualquier turno, según el día en que se registra y no la fecha escrita. Por omisión `0`: siempre se pide. Se cambia en «Controles de ventas y caja», junto al tope de gasto, y esa pantalla pasa a pedir el motivo. Lo devuelto bajo el tope también sale en el reporte. No es el tope máximo de devolución en efectivo que quedó pendiente en la primera respuesta.
- **Saldo nacido de un recibo directo, con cualquier medio:** no cambia; siempre pide otra persona, distinta de quien cobró (VU-P2). Para un negocio de una sola persona falta la respuesta del dueño (punto 17).
- **Devolución autoaprobada desde el turno propio:** sale marcada en el reporte y lleva constancia firmada (punto 18). El arqueo no descubre una devolución inventada, porque baja a la vez lo esperado y lo contado. Mientras no existan el reporte y la constancia, la marca se ve en la ficha y en la lista.
- **Anular una devolución** no pide otra persona, con ningún medio: no saca dinero ese día (§3.5 de Bancos). Siguen el permiso, el motivo y la auditoría.
  - Revive un saldo que quizá ya se pagó, así que solo se anula si el dinero o el cheque volvió. La ventana lo dice, el reporte muestra quién la anuló y por qué, y quien autorice una nueva devolución de ese saldo ve la anterior.
  - Exige `pagos.anular-turno-cerrado` si el turno ya cerró y también si es una devolución sin caja ni Bancos de un día anterior, como en §24.8-M.1. Esto último hoy no se revisa.
  - Si el efectivo vuelve al turno abierto de otra persona, su responsable lo acepta.
  - Volver a devolver pide otra autorización.

**15. Qué cubre la autorización (fijo).** El servidor calcula la huella y el monto con los datos de la devolución, como ya hace en `aceptar_turno`, y los guarda con la autorización; el navegador deja de mandarlos. La huella suma el beneficiario que de verdad se imprime, la cuenta o chequera, si el cheque es no negociable, quién recibe, la referencia y el motivo; en la caja, también el turno y su responsable. Se arma como un objeto con versión y nombres fijos, nunca uniendo textos con un separador. Se corrige también en `devolver_saldo_directo`. Antes de escribir su contraseña, quien autoriza ve lo que devuelve el servidor: monto, medio, cuenta o chequera, beneficiario, quién recibe, cliente, de qué recibos sale, con su fecha y quién los cobró, y el motivo. Un aviso señala si quien recibe o el beneficiario no es el cliente. No es configurable: lo que se paga tiene que ser lo que se autorizó (Q-A8 a).

Las autorizaciones que pide Bancos y las del turno propio llevan acciones nuevas, que piden migrar el check de `autorizaciones_de_caja` (`aceptar_devolucion` ya está en él). No se reutiliza otra acción, porque la auditoría diría que se autorizó otra cosa. Los nombres y la migración los define `arquitecto-de-datos`. Al usar `aceptar_devolucion` se comprueba que aceptó el responsable de ese turno y que el turno sigue abierto.

**16. Textos de ayuda**

| Dónde | Texto |
|---|---|
| Devolver, con cheque o nota de débito y la aprobación de ese medio encendida | «Su empresa pide aprobación para este medio. Según el monto, la fecha o a nombre de quién vaya, otra persona tendrá que autorizar la devolución» |
| Ventana de autorización, por Bancos | «Para devolver Q[monto] con [medio] de [cuenta] a nombre de [beneficiario], otra persona debe autorizarlo con su usuario y contraseña. Puede hacerlo quien tenga permiso para devolver saldos a favor o para aprobar solicitudes en Bancos». Si en ese caso solo sirve el segundo permiso (punto 13), nombra solo ese |
| Nadie más puede autorizar, por Bancos | «Su empresa pide que otra persona autorice este medio, y ahora nadie más puede hacerlo. Dé a alguien de confianza el permiso de devolver saldos a favor o el de aprobar solicitudes de Bancos, o aplique el saldo a otra factura. Si usted le pone la contraseña, esa persona debe cambiarla antes de autorizar». Nombra solo el permiso que sirva en ese caso. No sugiere apagar la aprobación ni pagar en efectivo para evitarla |
| Nadie más puede autorizar, saldo de un cobro directo | «Este dinero se recibió sin caja ni banco, y para devolverlo hace falta otra persona. Dé a alguien de confianza el permiso de devolver saldos a favor: solo tendrá que escribir aquí su usuario y contraseña. También puede aplicar el saldo a otra factura. Si usted le pone la contraseña, esa persona debe cambiarla antes de autorizar» |
| La otra persona fue quien cobró | «[Nombre] recibió este dinero y no puede autorizar su devolución. Que [Nombre] la registre con su usuario y autorícela usted» |
| Quien autoriza usa una contraseña que le puso otra persona | «[Nombre] todavía usa la contraseña que le pusieron. Debe entrar con su usuario y cambiarla antes de autorizar». Solo se muestra si la contraseña escrita es la correcta |
| Ventana de autorización, turno propio | «Para devolver Q[monto] en efectivo de la caja a [quien recibe], otra persona debe autorizarlo. Si usted es la única persona con este permiso, escriba su usuario y contraseña: quedará marcada como autoaprobada en el reporte» |
| Autoaprobación bloqueada (VU-P8) | «No puede autorizarla usted hasta el [fecha], porque hace poco se le quitó el acceso a otra persona con este permiso. Dé el permiso a alguien de confianza o espere a esa fecha» |
| Turno de otra persona | «Este dinero sale del turno de [responsable]: esa persona debe aceptarlo con su usuario y contraseña» |
| Anular una devolución | «Anule solo si el dinero o el cheque volvió a sus manos. Si vuelve a devolverlo, habrá que autorizarlo de nuevo». Si el dinero vuelve al turno abierto de otra persona, agrega: «[Responsable] debe aceptarlo con su usuario y contraseña» |
| Configuración: `bancos.aprobaciones.cheques` y `.notas_de_debito` | «Las devoluciones a clientes no crean una solicitud: otra persona las autoriza al momento en Ventas y cobros. El efectivo de la caja lleva su propio control» |
| Configuración: `bancos.aprobaciones.niveles` | «Las devoluciones a clientes también llevan dos personas: una la registra y otra la autoriza. Con fecha anterior a hoy, o a nombre de alguien que no es el cliente, se pide siempre, sin mirar el monto, salvo que elija “Sin sumar”» |
| Controles de ventas y caja: tope de devolución en efectivo | «Cuánto puede devolver una persona en un día, en efectivo de su caja, sin que otra lo autorice. Con 0, siempre se pide otra persona» |

**Pruebas del paso** (además de las que ya lista «Menor de CXC-4»):

1. Con la aprobación apagada, una sola persona devuelve con cheque y con nota de débito. Sin Bancos no se consulta la aprobación.
2. Encendida y sin autorización: responde el código propio y no queda movimiento, número ni devolución. Encender solo los cheques no afecta a las notas de débito, ni al revés.
3. Bajo el monto no se pide. Si dos devoluciones del mismo día al mismo beneficiario lo pasan juntas, la segunda pide autorización; con `acumular_por` en `no`, no la pide. Lo mismo si una va al nombre que se muestra del cliente y la otra a su razón social. Con fecha anterior a hoy, o a nombre de alguien que no es el cliente, se pide aunque no llegue al monto, salvo con `acumular_por` en `no`. Con dos aprobadores basta una autorización, de alguien con `bancos.solicitudes.aprobar`.
4. Autoriza otra persona con `devoluciones.crear`, y también otra con solo `bancos.solicitudes.aprobar`. No sirven quien registra, quien no tiene ninguno de los dos, alguien de otra empresa ni el superacceso. Tampoco quien usa una contraseña que le puso otra persona, hasta que la cambie. Desde el monto de dos aprobadores, o a nombre de alguien que no es el cliente, no sirve quien solo tiene `devoluciones.crear`.
5. Empresa sin nadie más que pueda autorizar: el mensaje da las salidas y no sugiere apagar la aprobación ni usar la caja. La devolución pasa al dar el permiso a otra persona, al subir el monto y al apagar la aprobación.
6. Saldo de un cobro directo con la aprobación encendida: basta una autorización; no sirve quien cobró ni quien solo tiene `bancos.solicitudes.aprobar`. Con dos personas, a quien cobró se le rechaza antes de conceder la autorización, y la devolución pasa cuando quien cobró la registra y la otra la autoriza.
7. La autorización no sirve si cambia el cliente, la fecha, el monto, el medio, los saldos de origen o un dato del punto 15; tampoco dos veces, ni con dos usos a la vez, ni vencida. El navegador no manda huella ni monto: los calcula el servidor, también con textos que llevan separadores y tildes.
8. Efectivo del turno propio: pide otra persona con la aprobación de Bancos encendida y apagada, y respeta el tope, también con dos devoluciones del mismo día que juntas lo pasan, aunque una lleve otra fecha escrita. En un negocio de una sola persona queda `autoaprobada`, salvo en los 30 días del bloqueo, y se revisa de nuevo al usar la autorización; igual en `anular_cobro_directo`, que hoy no lo hace.
9. Efectivo del turno de otra persona: acepta su responsable y no se pide a nadie más; otro usuario no puede aceptar por él. Si el saldo nació de un cobro directo, no puede aceptarla un responsable sin `devoluciones.crear` o que cobró ese recibo.
10. Anular una devolución con cheque, con nota y en efectivo no pide otra persona. La ficha conserva quién autorizó, y volver a devolver pide otra autorización. Una devolución sin caja ni Bancos de un día anterior exige `pagos.anular-turno-cerrado` para anularse, y la que vuelve al turno abierto de otra persona, que su responsable la acepte.
11. Pantalla: al pedir la autorización no se pierde lo escrito; quien autoriza ve los datos del punto 15; la ficha dice quién registró, quién autorizó y por qué.
12. Las frases de ayuda de las variables son iguales en servidor y cliente.

**Pendientes anotados (no bloquean CXC-3b-R):**

- **Pregunta al dueño sobre VU-P2:** el contador y `seguridad` ya la revisaron; su forma final está en la respuesta siguiente (punto 17). Mientras no responda, sigue como hoy: siempre otra persona.
- **Autorizar a distancia:** hoy la otra persona escribe su contraseña en el mismo aparato. Sube de prioridad: es lo que necesita el dueño que no está en el negocio, y evita que su contraseña quede guardada en un navegador ajeno. Es la «solicitud de origen» de Q-A6 (a).
- **Bancos (paso AB-8, antes del primer cliente):** `cheques`, `notas_de_debito`, `transferencias`, `niveles` y `acumular_por` pasan a ser `auditada` y solo del nivel empresa, con `bancos.configuracion` en la auditoría permanente. Lo revisó `seguridad`; el detalle está en la respuesta siguiente.

#### Respuesta del representante del usuario (2026-12-22): visto bueno del contador y de seguridad a los puntos 11 a 16

_Corrige los puntos 11 a 16 y manda sobre ellos donde se contradigan. Sigue la misma numeración. **CXC-3b-R se programa sin esperar al dueño:** mientras no responda la pregunta del punto 17, devolver un saldo nacido de un cobro directo sigue pidiendo siempre otra persona. El dueño puede revisar y cambiar lo demás._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Puntos 11 a 16 correctos, con ajustes. «Siempre otra persona» no funciona en un negocio de una sola: no se puede cumplir, no detiene el dinero (esa persona sí puede anular sola el recibo y hacer otro) y empuja a inventar un segundo usuario. Recomienda que cada empresa elija y que la opción nazca apagada, como P-6 de Planilla, porque el sistema no sabe si su único usuario es el dueño o un empleado. Con dos o más personas no cambia nada. Es control interno: no conoce una ley de Guatemala que exija dos firmas. La ley sí pide devolver lo pagado de más y documentarlo; ningún artículo se cita en pantalla hasta cotejarlo con el texto oficial |
| `seguridad` | Puntos 13, 14 y 15 confirmados, con correcciones. El «no» de hoy no protege: la misma persona puede anular el recibo, depositar menos con solo escribir un motivo o crear en minutos a la «otra persona». Recomienda permitirlo siempre, con marca. Encontró además que el monto autorizado lo declara el navegador, que la marca `autoaprobada` no sale en ningún reporte y que las aprobaciones de Bancos se apagan sin dejar motivo ni valor anterior |
| `representante-del-usuario` | Acepta las correcciones de los dos, con los ajustes que se indican. Ambos quitarían la condición 3 de VU-P2 (§24.8-E) en un negocio de una sola persona y solo difieren en cómo empieza cada empresa. Cambiarla le toca al dueño |

**Qué cambió en los puntos 11 a 16, y por qué**

| Punto | Cambio | Por qué |
|---|---|---|
| 11 | Con la aprobación encendida, lo pagado a cualquiera de los nombres del cliente se suma junto. Además se pide siempre otra persona si la fecha es anterior a hoy o si el cheque o la nota va a nombre de alguien que no es el cliente. Con `acumular_por` en `no`, nada de esto aplica. Cómo se suman los nombres lo define `arquitecto-de-datos` | Bancos suma por la fecha escrita y por un solo nombre: cambiar uno de los dos bastaba para quedar bajo el nivel. Une lo que pidió el contador (sumar por cliente) y lo que pidió `seguridad` (la fecha) |
| 11 | La consulta a Bancos, el uso de la autorización y el movimiento van en la misma transacción. `conAutorizacion` acepta el código nuevo | Lo pagado tiene que ser lo que se consultó. Hoy `conAutorizacion` solo reacciona a `autorizacion_requerida` |
| 12 | Las variables de aprobación de Bancos pasan a ser `auditada` y solo del nivel empresa (paso AB-8) | Hoy se apagan sin motivo, y el archivo de la instalación cambia el control de todas las empresas a la vez |
| 13 | Desde el monto de dos aprobadores, o a nombre de alguien que no es el cliente, solo sirve `bancos.solicitudes.aprobar` | Dos cajeros podían autorizarse entre sí cualquier monto |
| 13 | No autoriza quien usa una contraseña que le puso otra persona, en toda autorización de Ventas y cobros. Al usuario recién creado no se le bloquea: el reporte lo muestra | Es decisión del dueño (§24.10-Z.2) y hoy solo se revisa al apagar funciones. Bloquear al recién creado cerraría la salida que ofrece el mensaje |
| 13 | Quien cobró no autoriza, pero puede registrar la devolución para que la otra persona la autorice. Se revisa antes de conceder la autorización | Un negocio de dos personas quedaba sin salida. Hoy se acepta la contraseña y la devolución se rechaza después |
| 14 | Un saldo de cobro directo pagado desde un turno necesita una persona que cumpla las dos reglas. Si el responsable del turno no puede, no sale de ese turno | Es más simple que pedir dos autorizaciones y controla lo mismo |
| 14 | `tope_de_caja_sin_autorizacion` queda solo del nivel empresa, `auditada`, y cuenta junto lo que la persona devolvió en el día | Sin sumar, el tope se salta con varias devoluciones pequeñas |
| 14 | Una devolución solo se anula si el dinero o el cheque volvió. Si es sin caja ni Bancos y de un día anterior, exige `pagos.anular-turno-cerrado`; si el efectivo vuelve al turno de otra persona, ella lo acepta | Anular revive un saldo que quizá ya se pagó, y permitiría pagarlo dos veces |
| 15 | El servidor calcula la huella y el monto. Quien autoriza ve también de qué recibos sale el dinero y quién los cobró | Hoy el monto lo manda el navegador y al pagar no se compara |
| 15 | Acciones nuevas en vez de reutilizar otra | La auditoría diría que se autorizó otra cosa |
| 16 | Un mensaje por cada causa. Ninguno sugiere apagar la aprobación ni usar la caja para evitarla | Un mensaje no debe enseñar a saltarse el control |

Las pruebas 3 a 10 se ampliaron con estas reglas.

**Qué elige cada empresa y qué queda fijo**

| Regla | Cómo queda | Por omisión |
|---|---|---|
| Otra persona con cheque o nota de débito | Configurable en Bancos, por medio y por monto | Apagada |
| Sumar lo pagado y mirar la fecha y el nombre | Configurable con `acumular_por`; «Sin sumar» lo apaga | Por día |
| Devolver en efectivo de la caja sin otra persona | Configurable con el tope del punto 14 | `0`: siempre se pide |
| Otra persona al depositar menos de lo cobrado | Configurable (punto 19) | Apagada: basta el motivo |
| Plazo del bloqueo de VU-P8 | Configurable, solo para alargarlo (punto 20) | 30 días |
| Negocio de una sola persona | Espera al dueño (punto 17) | Como hoy: siempre otra persona |
| Contraseña puesta por otro, autorizar exactamente lo que se paga y reporte que no se apaga | Fijo: ya lo decidió el dueño (§24.10-Z.2, Q-A8 y VU-P2) | — |

**17. Negocio de una sola persona (espera al dueño; cambiaría la condición 3 de VU-P2).** Una sola variable sirve para las dos recomendaciones: `cuentas-por-cobrar.devoluciones.misma_persona` (nombre propuesto; solo del nivel empresa, `auditada`). El dueño decide si nace en «no», como pide el contador, o en «sí», como pide `seguridad`. Si elige «No, como hoy», no se crea.

- **Quién la cambia:** soporte, con un motivo que diga qué dueño o representante legal lo pidió. No va en «Controles de ventas y caja», donde podría encenderla el mismo empleado.
- **Cuándo vale:** si nadie más activo en la empresa tiene `devoluciones.crear` (§24.8-M.3), sin el bloqueo de VU-P8 y si Bancos no pide aprobación para esa devolución. Quien cobró y tiene el permiso cuenta como otra persona. Se revisa al conceder la autorización y al usarla.
- **Qué deja:** la marca `autoaprobada` en la ficha, la lista, la constancia y el reporte, con cantidad y total.
- **Desde cuándo:** cuando existan la constancia y la pantalla del reporte (punto 18).
- **Textos:** apagada, el mensaje «Nadie más puede autorizar» agrega «Si usted es el dueño y trabaja solo, pida a soporte que lo habilite». Encendida: «Nadie más puede autorizar esta devolución. Escriba su usuario y contraseña: quedará marcada como autoaprobada en el reporte. Imprima la constancia y pida a quien recibe que la firme».
- **Pruebas:** apagada, rechaza a la única persona; encendida, pasa y queda marcada. No pasa si otra persona tiene el permiso, durante el bloqueo de VU-P8 ni si Bancos pide aprobación. Cambiarla sin motivo se rechaza.
- **No cambia:** anular a solas un recibo sigue permitido (VJ-P12) y sale en el mismo reporte.

**18. Reporte, constancia y conteo (no dependen de la respuesta).** El reporte y el conteo mensual ya eran condición de VU-P2 y siguen a medias: el reporte existe solo en el servidor, sin pantalla, y el conteo no tenía paso. Los tres pasan a ser obligatorios antes del primer cliente.

- **Reporte «Cobrado sin caja ni banco» (VCJ-7).** De cada devolución dice quién cobró, quién recibió el dinero, el motivo, quién la registró y quién la autorizó. De quien autorizó dice desde cuándo es usuario, quién lo dio de alta y si otra persona le puso la contraseña en los últimos 30 días. Aparte, con cantidad y total: devoluciones autoaprobadas, recibos anulados sin otra persona, devoluciones anuladas, faltantes y sobrantes al depositar, y devoluciones sin constancia firmada. No se apaga. El contador externo puede verlo con un usuario de solo lectura, que no cuenta como «otra persona».
- **Constancia de devolución (CXC-4d).** Se imprime en cualquier devolución: número, cliente, recibo de origen y su fecha, monto en cifras y letras, medio y referencia, motivo, quién entrega, y nombre y firma de quien recibe, o su huella con un testigo. Si recibe alguien que no es el cliente, lleva su DPI y en calidad de qué recibe. Dice «Constancia de control interno. No es factura ni nota de crédito». En una devolución autoaprobada en efectivo se adjunta la foto de la constancia firmada; si falta, el sistema avisa y no bloquea. Con cheque o transferencia a nombre del cliente basta el comprobante del banco.
- **Conteo mensual (CXC-4d).** Guarda lo que debería haber, lo contado en efectivo y en cheques, la diferencia con su motivo, quién contó y quién guarda el dinero. No se edita: se anula y se hace otro. Si el único usuario es un empleado, cuenta el dueño o el contador. Por omisión solo se avisa si falta; si una empresa quiere exigirlo, se define al diseñar CXC-4d.

**19. Depositar menos de lo cobrado.** `seguridad` recomienda que pida otra persona. El dueño decidió el 2026-12-02 que basta un motivo (CXC-3d), así que por omisión no cambia.

- El faltante pasa a verse en el reporte. Hoy no se ve, porque «depositado» se calcula por diferencia.
- Cada empresa podrá pedir otra persona desde un monto, con una variable `auditada` que nace apagada. Si no hay otra persona, queda `autoaprobada`, como en VJ-P12. El contador lo confirma al diseñar CXC-4d.

**20. Bloqueo de 30 días de VU-P8.** Cierra lo que quedó pendiente en `PLAN.md`: si soporte puede levantarlo. No lo levanta, porque el superacceso no da atajos. La salida es dar el permiso a alguien de confianza, y el mensaje dice hasta qué día dura. Cada empresa podrá alargar el plazo con una variable `auditada`; 30 días es el valor por omisión y el mínimo, porque es lo que decidió el dueño.

**Pasos**

| Paso | Qué lleva | Cuándo |
|---|---|---|
| CXC-3b-R | Puntos 11 a 16 corregidos. También la regla de la contraseña en toda autorización de Ventas y cobros, revisar de nuevo la autoaprobación al usar `anular_cobro_directo`, el motivo en «Controles de ventas y caja», la migración del check de acciones y `cuentas-por-cobrar.configuracion` en la auditoría permanente | Tras VCJ-8, sin esperar al dueño |
| VCJ-7 | El reporte del punto 18 en pantalla, impresión y Excel. Si VCJ-7 ya empezó o se unió sin esto, va en CXC-4d | Antes del primer cliente |
| CXC-4d (nuevo) | Constancia con foto, conteo mensual, puntos 19 y 20 y, según la respuesta del dueño, el 17. Lo diseñan antes `arquitecto-de-datos`, `contador-guatemala` y `seguridad`, porque guarda el DPI de un tercero. La foto puede seguir el patrón de la constancia firmada de Planilla | Antes del primer cliente |
| AB-8 (nuevo, Bancos) **[HECHO 2026-12-23: servidor y cliente]** | `cheques`, `notas_de_debito`, `transferencias`, `niveles` y `acumular_por` de `bancos.aprobaciones` pasan a ser `auditada` y solo del nivel empresa, y `bancos.configuracion` entra en la auditoría permanente. El rastro guarda el valor que regía, también cuando era el de omisión (hoy guarda vacío). Quien tenga `bancos.solicitudes.aprobar` ve el último cambio. Las pruebas que cambian estas variables pasan a dar un motivo. Antes hay que revisar que ninguna instalación traiga esas claves en su archivo, porque el servidor no arrancaría. `dias_sin_referencia` queda igual | Antes del primer cliente |
| **AUD-1** (hecho 2026-12-23) | De la primera fila de la tabla siguiente, las de Inventarios, Caja chica, Contabilidad y Libro de compras: son `auditada` y solo del nivel empresa, con `<módulo>.configuracion` en la auditoría permanente (migraciones de Inventarios 0035, Caja chica 0009 y Libro de compras 0047; Contabilidad ya la tenía desde 0025). `POST …/periodos/control/encender` y `…/apagar` piden `{motivo}`. Las de Bancos quedan para AB-8 | Antes del primer cliente que use ese módulo |
| **AUD-1b** (nuevo, Caja chica) | `PATCH /fondos/:id` rechaza el cambio de `topePorComprobante` sin `motivo`, con el error en ese campo. Editar nombre, localidad o cuenta sigue sin pedirlo, y enviar el mismo tope no cuenta como cambio. En «Editar el fondo», «Por qué cambia el tope» pasa a ser requerido y su ayuda dice «Queda en la auditoría». Pruebas: subir, bajar y quitar el tope sin motivo se rechaza; con motivo queda en `corregir` de `caja-chica.fondos`; cambiar solo el nombre no lo pide. Al revisarlo, `seguridad` dice si `caja-chica.fondos` debe entrar en la auditoría permanente, porque el rastro del tope de la empresa ya es permanente y el del fondo no | Antes del primer cliente que use Caja chica |
| CXC-3b-R | Además de lo suyo, las cinco variables de Ventas y cobros de esa primera fila: comparten la pantalla «Controles de ventas y caja», que ese paso cambia | Antes del primer cliente |
| AUD-2 (nuevo) | Las de la segunda fila | Después |

**AUD-1: decisiones y pendientes (2026-12-23).**

- **Encender el bloqueo de períodos declarados también pide motivo.** Antes solo apagarlo; una variable `auditada` no se guarda sin motivo. El motivo queda en `corregir` de `libro-de-compras.periodos` y en `configurar` de `libro-de-compras.configuracion`.
- **Sin nivel instalación.** Salió de las cuatro variables de Caja chica y de `control_de_declarados`. El repositorio no trae archivos ni ejemplos de instalación con esas claves. **Antes de desplegar**, soporte revisa que el archivo de `RUTA_CONFIG_INSTALACION` no traiga `caja-chica.comprobantes.tope_por_omision`, `caja-chica.vales_de_gasto.permitidos`, `caja-chica.vales_de_gasto.tope`, `caja-chica.control.separacion_de_funciones` ni `libro-de-compras.periodos.control_de_declarados`. Si el archivo trae alguna de esas claves, soporte anota su valor antes de quitarla y lo fija después en cada empresa, con motivo. Al quitarla, toda empresa sin valor propio vuelve al de omisión sin aviso: por ejemplo, la separación de funciones de Caja chica pasaría de «bloquear» a «avisar».
- **Bancos:** sus tres variables (`cuentas.permitir_sobregiro`, `conciliaciones.exigir_estado_de_cuenta` y `anulaciones.misma_fecha`) las cubre AB-8, también solo del nivel empresa.
- **Cambiar una variable `auditada` desde un caso de uso:** el rastro se une a la transacción en curso solo con cuenta, empresa y usuario. Si el caso de uso abre la suya con el operador completo (con alcances), responde 500. `CambiarControlDePeriodos` la abre con esos tres datos. Cualquier otra pantalla que cambie una variable `auditada` desde un caso de uso propio (la de «Controles de ventas y caja», de CXC-3b-R) debe hacer lo mismo, o se corrige en el núcleo.
- **Pantallas (hecho).** «Períodos» de Libro de compras pide el motivo al encender y al apagar, en una ventana con el resumen de lo que va a pasar. Las demás variables se cambian en «Configuración», que ya pide el motivo de toda variable `auditada` (ahora con tope de 500 caracteres).
- El valor anterior vacío cuando regía el de omisión lo corrige AB-8 en el núcleo.

### AUD-1: Respuesta del representante del usuario (2026-12-23)

Nada de esto espera al dueño, que puede cambiarlo después. Los valores por omisión de las ocho variables de AUD-1 no cambian.

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `seguridad` | «Bancos, por confirmar» se cierra: `permitir_sobregiro`, `exigir_estado_de_cuenta` y `misma_fecha` ya piden motivo en la rama de AB-8, son solo del nivel empresa y su rastro es permanente. El motivo al encender el bloqueo de períodos se mantiene, porque alguien podría apagarlo, cambiar un documento declarado y volver a encenderlo. Confirma quitar el nivel instalación. Ninguna otra pantalla ni migración cambia las ocho variables sin motivo. Encontró aparte que el tope propio de un fondo de caja chica manda sobre `tope_por_omision` y se cambia con motivo opcional: recomienda hacerlo obligatorio. Nada frena la unión |
| `representante-del-usuario` | Al hallazgo de la prueba de Inventarios contestó «nada de mi materia»: es una corrección de código |

La confirmación de seguridad que pedía este paso queda cumplida con ese dictamen.

**Decisiones**

| # | Pregunta | Decisión | Por qué |
|---|---|---|---|
| 1 | ¿Encender el bloqueo de períodos declarados también pide motivo? | **Sí**, igual que apagarlo. Se corrige la prueba de CXC-6; el servidor no se afloja | Queda quién lo reactivó y por qué. Solo agrega una línea al guardar |
| 2 | ¿Quién lleva las tres variables de Bancos? | **AB-8**. AUD-1 no las toca | Ya están hechas y probadas en su rama |
| 3 | ¿Se quita el nivel instalación de las cinco variables que lo tenían? | **Sí**, solo nivel empresa | El archivo cambia el control de todas las empresas a la vez y no deja rastro. Es lo mismo que se decidió para AB-8 |
| 4 | ¿El motivo es obligatorio al cambiar el tope propio de un fondo de caja chica? | **Sí**, al subirlo, bajarlo o quitarlo. Va en el paso AUD-1b, antes del primer cliente que use Caja chica | Hoy se puede subir el tope, asignar un comprobante que lo pasaba y volver a bajarlo sin explicación. Cambiar de custodio, en la misma ficha, ya exige motivo |

**Qué elige cada empresa y qué queda fijo**

| Regla | Cómo queda | Por omisión |
|---|---|---|
| Bloqueo de períodos declarados | Configurable por empresa | Apagado |
| Aprobar los ajustes de inventario / aprobar lo propio | Configurable por empresa | Sí / no |
| Aprobar las partidas manuales de Contabilidad | Configurable por empresa | No |
| Separación de funciones en Caja chica | Configurable por empresa: avisar o bloquear | Avisar |
| Tope por comprobante de Caja chica | Configurable por empresa y por fondo (`0` en la empresa = sin tope) | Q2,000 |
| Vales de gasto y su tope | Configurable por empresa | Permitidos, Q200 |
| Motivo al cambiar o restablecer estas variables, rastro permanente y nivel empresa | **Fijo** | — |
| Motivo al cambiar el tope de un fondo | **Fijo** (AUD-1b) | — |

El motivo no es configurable por control interno, no porque lo pida una ley: si se pudiera apagar, el cambio que más interesa explicar quedaría sin explicación.

**Paso nuevo (agregar a la tabla de pasos)**

| Paso | Qué lleva | Cuándo |
|---|---|---|
| **AUD-1b** (nuevo, Caja chica) | `PATCH /fondos/:id` rechaza el cambio de `topePorComprobante` sin `motivo`, con el error en ese campo. Editar nombre, localidad o cuenta sigue sin pedirlo, y enviar el mismo tope no cuenta como cambio. En «Editar el fondo», «Por qué cambia el tope» pasa a ser requerido y su ayuda dice «Queda en la auditoría». Pruebas: subir, bajar y quitar el tope sin motivo se rechaza; con motivo queda en `corregir` de `caja-chica.fondos`; cambiar solo el nombre no lo pide. Al revisarlo, `seguridad` dice si `caja-chica.fondos` debe entrar en la auditoría permanente, porque el rastro del tope de la empresa ya es permanente y el del fondo no | Antes del primer cliente que use Caja chica |

**Antes de unir AUD-1**

- En `servidor/src/modulos/inventarios/infraestructura/persistencia/catalogos.prueba.ts`, agregar `'inventarios.configuracion'` entre `'inventarios.cierres'` e `'inventarios.metodos-de-costeo'`, y quitar «tres» del nombre de la prueba.

**Al unir AUD-1**

- En `servidor/src/pruebas-api/cuentas-por-cobrar-retenciones-iniciales.api.prueba.ts` (línea 129, ya en `main`), enviar `{ motivo: '…' }` en vez de `{}`.
- Si otra rama entra antes con la migración 0035 de Inventarios (también la traen INV-SF y VCJ-4j), volver a generar la de AUD-1 detrás y corregir el número en la fila AUD-1.
- Si se une junto con AB-8, conservar la fila AUD-1 de su rama y la fila AB-8 de la suya. Si AUD-1 entra primero, las tres variables de Bancos siguen sin motivo hasta que entre AB-8.

**Textos que se cambian en «AUD-1: decisiones y pendientes»**

- La viñeta «Bancos, por confirmar» se reemplaza por: «**Bancos:** sus tres variables (`cuentas.permitir_sobregiro`, `conciliaciones.exigir_estado_de_cuenta` y `anulaciones.misma_fecha`) las cubre AB-8, también solo del nivel empresa.»
- A la viñeta «Sin nivel instalación» se le agrega: «Si el archivo trae alguna de esas claves, soporte anota su valor antes de quitarla y lo fija después en cada empresa, con motivo. Al quitarla, toda empresa sin valor propio vuelve al de omisión sin aviso: por ejemplo, la separación de funciones de Caja chica pasaría de «bloquear» a «avisar».»

**Otros documentos por ajustar**

- `diseno-caja-chica-y-cuentas-por-liquidar.md`: en §5.3, §9.2 y §10, el motivo del cambio de tope es obligatorio desde AUD-1b.
- `DONDE-QUEDAMOS.md`: agregar AUD-1b a lo obligatorio antes del primer cliente que use Caja chica.

**Variables de control que hoy se cambian sin motivo.** Las encontró `seguridad`; en el código existen y ninguna es `auditada`.

| Cuándo | Variables |
|---|---|
| Antes del primer cliente que use ese módulo | Ventas y cobros: `cobros.tope_directo`, `descuentos.tope_sin_permiso`, `descuentos.tope_maximo`, `movimientos.tope_de_gasto`, `credito.al_exceder_limite`. Inventarios: `ajustes.requiere_aprobacion`, `ajustes.aprobar_lo_propio`. Caja chica: `control.separacion_de_funciones`, `comprobantes.tope_por_omision`, `vales_de_gasto.permitidos`, `vales_de_gasto.tope`. Contabilidad: `partidas.requieren_aprobacion`. Bancos: `cuentas.permitir_sobregiro`, `conciliaciones.exigir_estado_de_cuenta`, `anulaciones.misma_fecha`. Libro de compras: `periodos.control_de_declarados` |
| Después | Ventas y cobros: `ajustes.tope_diferencia_menor`, `cierre.arqueo_ciego`, `cierre.tolerancia`, `inventario.sin_existencia`, `mostrador.minutos_de_bloqueo`. Cuentas por pagar: `ajustes.tope_diferencia_menor`, `pagos.tope_diferencia`, `diferencias.comparar_tope_en`. Cuentas por liquidar: `anticipos.bloquear_con_vencidos`, `gastos_sin_documento.permitidos`. Inventarios: `conteos.bloquear_bodega`. Planilla: `pagos.dias_de_cuenta_reciente` |

Las ocho que guarda «Controles de ventas y caja» ya dejan el valor anterior y el nuevo en la auditoría permanente: les falta el motivo. Al marcarlas, esa pantalla y la que cambia `control_de_declarados` tienen que enviarlo, porque sin motivo una variable `auditada` no se guarda.

**Pendientes anotados (no bloquean CXC-3b-R)**

- **Para el dueño, sin prisa:** si pedir otra persona al depositar menos de lo cobrado (punto 19) debe nacer encendido. `seguridad` lo recomienda; él decidió que basta el motivo.
- **Alta de una empresa con un solo usuario:** la guía de alta recuerda a soporte preguntar si ese usuario es el dueño. Si es un empleado, propone crear otro para el dueño o el contador, con `devoluciones.crear`, `cobros.anular` y `ventas.anular`.
- **Reporte por correo:** enviarlo cada mes al dueño o al contador externo, como pide el contador.
- **Nota de crédito primero:** si el saldo viene de una venta facturada que se anuló o rebajó, o de un anticipo ya facturado, el contador pide emitir antes la nota de crédito. Se revisa en VCJ-9.
- **Control más estricto:** `seguridad` propuso una opción que exija siempre otra persona, también al anular recibos. No se agrega por ahora: VJ-P12 ya cubre el caso con la marca. Se suma si un cliente la pide.
- **Textos por ajustar en otros documentos:** §3.8 y §3.9 de `diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md` (dos aprobadores, niveles y `auditada`); `aceptar_devolucion` en `pendientes-ventas-y-cobros-2026-11-30.md` (con un saldo de cobro directo, el responsable del turno también necesita `devoluciones.crear`); las filas de los pasos en §24.5, y «Obligatorio antes del primer cliente» en `DONDE-QUEDAMOS.md`.

**Pregunta para el dueño (forma final)**

> En un negocio donde una sola persona usa el sistema, ¿puede ella sola registrar que le devolvió dinero a un cliente, si ese dinero lo había recibido sin caja ni banco? Ejemplo: el cliente debía Q800, pagó Q1,000 en efectivo y se le devuelven Q200. Hoy el sistema siempre pide que otra persona lo autorice, y en ese negocio no hay otra.

| Opción | Qué pasa |
|---|---|
| **Cada empresa elige** (recomendada) | Empieza en «no», y el dueño que trabaja solo pide a soporte que lo encienda (es lo que recomienda el contador). Cada devolución hecha así queda marcada en un reporte que no se puede apagar, y quien recibe el dinero firma una constancia |
| **Sí, y queda marcado** | Cualquier negocio de una sola persona puede hacerlo desde el primer día, con la misma marca y la misma constancia, salvo que pida apagarlo (es lo que recomienda `seguridad`). Si esa persona es un empleado, el dueño solo se entera cuando lee el reporte |
| **No, como hoy** | Hay que crear un usuario para alguien de confianza que lo autorice. Si no hay nadie, al negocio le queda anular el recibo de Q1,000 y hacer otro de Q800, y entonces no se ve que hubo una devolución |

**Respuesta del dueño (2026-12-23), con sus palabras: «si es el dueño puede hacerlo sin problema.»**

- El dueño de la empresa puede registrar él solo esa devolución, sin segunda persona. No escogió ninguna de las tres opciones: puso como condición quién es la persona, no cuántos usuarios hay.
- Un empleado, aunque sea el único usuario, sigue necesitando a otra persona, como hoy.
- La marca en el reporte que no se apaga y la constancia firmada venían en la pregunta y el dueño no las objetó: se conservan.
- **Por diseñar en CXC-4f:** cómo sabe el sistema quién es el dueño (hoy no lo distingue; el rol de acceso total no basta, porque puede tenerlo un empleado), quién lo designa y con qué rastro. Lo proponen
  `seguridad` y `arquitecto-de-datos` y lo decide `representante-del-usuario`. Mientras CXC-4f no exista, rige lo de hoy: siempre otra persona.
- **CXC-4f** deja de esperar al dueño; se programa después de CXC-4d y VCJ-7.

**Por qué se recomienda la primera:** le sirve al dueño que trabaja solo sin darle el mismo poder a un empleado que es el único usuario. Es lo mismo que él eligió para aprobar planillas (P-6).

## CXC-6: decisiones (servidor, 2026-12-22)

**Rutas** (bajo `/api/cuentas-por-cobrar`): `GET|POST saldos-iniciales`, `GET|PUT|DELETE saldos-iniciales/:id` (`DELETE` con
`{ motivo }`), `GET saldos-iniciales/cuadre`, `GET saldos-iniciales/{exportar,plantilla}`, `POST saldos-iniciales/importar`
y `POST cobros/apertura` (`{ clienteId, aplicaciones: [{ cargoId, monto }], motivo, fecha? }`, permiso
`cobros.aplicar-a-apertura`). La lista responde `{ carga, elementos, total, pagina, limite }`.

- Tipos: factura, factura cambiaria, nota de débito, otro cargo, nota de crédito, nota de abono (sueltas, sin ligar) y
  `saldo_a_favor`, que es un cobro de forma `saldo_inicial`: sin banco, con correlativo interno, con la **fecha en que se
  recibió** (anterior al inicio; no la fecha de inicio) y con la clase de recibo que se elija, obligatoria.
- Con la función `cartera`; crear, corregir y eliminar, solo con fecha de inicio y la carga abierta. Con la cartera apagada
  lo cargado queda de solo lectura.
- La base no deja borrar ni cambiar documentos ni cobros: **eliminar** anula con motivo (auditoría `eliminar`) y
  **corregir** anula (auditoría `corregir` con lo anterior) y carga de nuevo en la misma transacción, así que el saldo
  corregido tiene otro id. La anulación se fecha el día del propio saldo, para que no cuente a ningún corte. Con cobros,
  abonos, retenciones, ajustes, castigos o devoluciones vigentes no se corrige ni se elimina.
- Repetido (cliente, tipo, serie y número entre los vigentes): `saldo_inicial_repetido`, con índice único parcial
  (migración `0017_cxc_6_saldos_iniciales`).
- Cuenta de apertura: solo cargos de saldo inicial; el monto es la suma de las líneas; sin banco ni recibo numerado
  (correlativo interno); recibo de cobro; desde CXC-6d, el que corresponda a lo que cubre. Con la carga abierta la fecha es la de inicio y el saldo debe tener movimientos
  (si no, `corrija_el_saldo_inicial`); cerrada, la fecha elegida (hoy por omisión, desde el inicio). Audita `ajustar` y se
  puede anular como los demás cobros. `CobroRegistrado` sale con `destinoDelDinero: 'sin_dinero'`. El cobro de forma
  `saldo_inicial` no se anula por cobros: se quita en Saldos iniciales.
- EM-2: **una** respuesta «Ventas y cobros», solo con avisos (`turnos_abiertos` con la caja encendida, que cuenta solo los
  anteriores a la fecha de inicio, de todas las cajas;
  `sin_saldos_iniciales`, `cliente_con_saldo_a_favor` y `vencidos_hace_mucho` con la cartera) y las cifras Documentos,
  Clientes, Cargos, Saldos a favor, Saldo de clientes y Saldo a favor de clientes. Sin caja ni cartera no responde.
- El cambio de la fecha de inicio se rechaza (`saldo_inicial_posterior_al_inicio`) si algún saldo inicial vigente queda
  con fecha igual o posterior, y (`movimiento_anterior_al_nuevo_inicio`) si al nuevo corte algún saldo inicial ya no vale
  lo que se cargó o hay dinero a favor recibido en Arrancar. Nada mueve un saldo inicial, ni se recibe dinero sin
  documento, con fecha anterior al inicio (`fecha_anterior_al_inicio`). Con Bancos activo y una cuenta creada, Bancos rechaza antes por lo suyo.
- El filtro de forma de la lista de cobros acepta `saldo_inicial` y `cuenta_de_apertura`.

### Respuesta del representante del usuario (2026-12-22): revisión de CXC-6

_Cierra el «Pendiente» de «CXC-6: decisiones» y corrige sus viñetas de tipos, cuenta de apertura, EM-2 y fecha de inicio. Ninguna pregunta de CXC-6 espera al dueño; queda una suya, de Libro de ventas, que no frena el paso (punto 9). El dueño puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. Hacer en CXC-6 la retención sobre un saldo inicial: solo factura, factura cambiaria y nota de débito, con la base del documento completo, hasta el saldo y una vigente por regla. Nada mueve un saldo inicial antes de la fecha de inicio. El aviso de turnos no bloquea y cuenta toda la empresa. La clase del saldo a favor es obligatoria, y recomienda pedirla también en «Otro cargo». **Corrige su dictamen V-2:** el Decreto 20-2006, art. 8, pide operar el IVA retenido en el mes de la factura (certeza media-alta: no leyó el reglamento, AG 425-2006, ni pudo entrar al portal de la SAT) |
| `arquitecto-de-datos` | La retención cabe en CXC-6 sin migración, con sus dos vías juntas. El aviso de turnos necesita una función `security definer`, porque el alcance por caja esconde los ajenos. Una sola función de dominio para la fecha mínima. El servidor exige la clase y la columna pierde su valor por omisión. «Otro cargo» es de control y se deduce del tipo. Halló dos huecos más: el anticipo con fecha vieja y mover la fecha de inicio hacia adelante |
| `representante-del-usuario` | Conforme con los dos. Retira su propuesta de un tipo nuevo para la venta sin factura y acepta la del arquitecto (punto 5) |

**1. Retención sobre un saldo inicial: se hace en este paso.** Se informa al cobrar, también en «solo retenciones», y Libro de ventas la guarda con origen `saldo_inicial` (§8.9 de cartera).

- **Documentos:** factura, factura cambiaria y nota de débito. Sobre «Otro cargo» el servidor la rechaza y la pantalla no la ofrece.
- **Nueva:** el usuario elige el documento y escribe la base y el monto. La base es la del documento completo, aunque solo quede un saldo; el monto no puede pasar de ese saldo. El sistema pone la fecha de emisión y la referencia (serie y número; si pasan de 60 caracteres, solo el número).
- **Ya registrada en Libro de ventas:** se muestra con su referencia y el usuario dice de qué documento es; si solo uno coincide, viene propuesto. El `cargoId` es obligatorio cuando la retención no trae documento: nunca se empareja por el texto. Debe ser del mismo cliente, de origen `saldo_inicial`, vigente y sin descontar. Si la referencia no coincide, solo avisa.
- **Sin duplicados:** una vigente por regla y documento, revisada con el cargo bloqueado y contando las que dejó un cobro anulado. Al anular el cobro, la retención queda sin descontar y se usa esa misma; no se registra otra.
- **Período de aplicación:** el de §3.5 de cartera. En ISR, que el mes de la factura ya esté declarado no bloquea.
- **Si no se puede:** sin Libro de ventas no se ofrece, y el servidor responde que hace falta ese módulo. Sin datos fiscales del mes, el mensaje dice qué mes falta y que se llena en Libro de compras.
- **Avisos,** que no bloquean ni citan artículos:

| Cuándo | Texto |
|---|---|
| El total menos el saldo cargado alcanza para la retención | «El saldo que cargó es menor que el total del documento en Q[x]. Si esa diferencia ya incluye esta retención, no la registre otra vez» |
| IVA, o 5 % del pequeño contribuyente | «Esta retención es de un documento de [mm/aaaa], anterior a la fecha de inicio. Antes de restarla en otro mes, confirme con su contador que no se acreditó ya» |
| ISR, con el documento de un mes anterior al de inicio | «Esta retención baja la deuda, pero no entra en ningún ISR mensual de Arrancar: el documento es de [mm/aaaa]. Si ese ISR ya se pagó completo, revise con su contador si rectifica o pide la devolución» |

- **Ayuda en «Saldo pendiente»** (pantalla y Excel): «No reste la retención que el cliente todavía no le ha descontado: se registra al cobrar. En Cuentas por pagar es al revés».
- **Predeterminado:** no se propone ninguna retención ni su monto. **Configurable:** sin variable nueva; depende de tener Libro de ventas activo y de la regla que elija el usuario.
- **Por qué:** VC-P7 a y §8.9 de cartera ya lo acordaban. Quien le vende a un agente de retención empieza cobrando facturas viejas, así que lo necesita desde el primer mes.

**2. Aviso `turnos_abiertos` al cerrar la carga.**

- Cuenta los turnos abiertos con `fecha_de_operacion` anterior a la fecha de inicio, de todas las cajas de la empresa. El turno de hoy no avisa.
- Una función `security definer` de solo lectura recibe la fecha y devuelve cuántos son. La empresa sale de `app.empresa_id`, el `search_path` va vacío y `public` no la ejecuta (modelo: `0053_cu9_resumen_de_carga.sql` de Cultivos).
- De los que el usuario no ve se dice solo cuántos son: ni caja, ni persona, ni monto. Texto: «2 turnos de caja anteriores al 01/01/2026 siguen abiertos (1 en una caja que usted no tiene asignada). Ciérrelos antes de cerrar la carga».
- **Predeterminado:** avisa y no bloquea. **Configurable:** nada; con la caja apagada no se pregunta.
- **Por qué:** cerrar la carga nunca se bloquea (C-7, P-10), y el módulo cuenta lo que el operador no ve en vez de omitirlo (EM-2 §2.1).

**3. Nada mueve un saldo inicial antes de la fecha de inicio.**

- **Rige en:** cobro en cualquier forma, pago en caja, aplicar un saldo a favor o una nota, cruzar, diferencia menor y devolución, con la carga abierta o cerrada. La fecha mínima es la mayor entre la emisión, la del recibo o la nota y la de inicio. El propio día de inicio se acepta. Es una sola función de dominio.
- **Anticipos y sobrantes:** tampoco se recibe dinero sin documento con fecha anterior al inicio. Va en Saldos iniciales, porque cambia el saldo a favor de apertura. Tampoco se registra una venta entregada ni un pedido con anticipo de antes del inicio (VCJ-8, punto 27).
- **Lo que sigue igual:** un cobro que solo toca documentos registrados en Arrancar se rige por la emisión de esos documentos, como en Cuentas por pagar (CP4 §5.1). Sin fecha de inicio no hay límite.

| Qué se mueve | Mensaje |
|---|---|
| Una deuda inicial | «La fecha no puede ser anterior al [01/01/2026] (fecha de inicio). Lo cobrado antes ya debe venir rebajado en el saldo inicial: corríjalo o use la cuenta de apertura». Con la carga cerrada solo nombra la cuenta de apertura |
| Un saldo a favor o una nota inicial | «La fecha no puede ser anterior al [01/01/2026] (fecha de inicio). Lo aplicado o devuelto antes ya debe venir rebajado en Saldos iniciales» |
| Un anticipo o un sobrante | «El dinero recibido antes del [01/01/2026] (fecha de inicio) se carga en Saldos iniciales como saldo a favor» |

En los dos últimos, con la carga cerrada se agrega: «Para cargarlo hay que reabrir la carga inicial».

- **Cambiar la fecha de inicio:** además de lo que ya se rechaza, no se puede mover si al nuevo corte (el día anterior a la fecha nueva) algún saldo inicial ya no vale lo que se cargó, o si hay dinero a favor recibido en Arrancar. El mensaje dice la fecha del primer movimiento y que se puede elegir esa o una anterior.
- **Predeterminado:** la fecha propuesta sigue siendo hoy. **Configurable:** nada, ni con permiso especial, porque protege el balance de apertura.
- **Por qué:** es lo que el dueño ya decidió para Bancos (P-4 y P-6, 2026-11-16).

**4. Clase del recibo del saldo a favor inicial: obligatoria** (punto 6 de la respuesta de CXC-3b).

- Si falta, el servidor responde `clase_del_saldo_obligatoria` en su campo, y en Excel por fila y columna. Si la clase llega en otro tipo de saldo, se rechaza en vez de ignorarse.
- La columna `cobros.clase_de_recibo` pierde su `default 'cobro'`. No hay datos que convertir; se regenera la migración del paso, que no está en `main`.
- **Pantalla:** la misma pregunta de Cobrar, «¿Qué documento entregará por la venta?», con «Factura (recibo de cobro)» y «Comprobante de control (recibo de pago)». Ayuda: «Dice a qué ventas se podrá aplicar este dinero. No se imprime recibo: el cliente ya tiene el del sistema anterior».
- **Excel:** la columna es obligatoria solo en las filas de saldo a favor, y la exportación escribe los mismos valores que acepta la importación.
- **Predeterminado:** en pantalla viene marcada solo si las formas de venta activas son de una sola clase; en Excel siempre se escribe. La sugerencia llega con la respuesta de Saldos iniciales, porque quien carga puede no tener `cobros.crear`. **Configurable:** sin variable nueva; depende de las formas activas.

**5. «Otro cargo» es una deuda sin factura: paso nuevo CXC-6d.**

- Lleva recibo de pago (de control), no admite retención y se llama «Otro cargo (sin factura)» en pantalla, Excel y estado de cuenta. En el recibo y en lo que se imprima o se envíe al cliente se lee «Otro cargo 5» (punto 12). Ayuda: «Lo que el cliente debe y no tiene factura, como una venta fiada del cuaderno. Si hay factura, elija Factura».
- Se deduce del tipo, sin pregunta extra ni migración. Una sola función dice si un cargo es de control, y la usa todo lo que hoy mira `origen = 'venta_de_control'` para eso: recibos, cruces, deuda por clase, pago en caja, cuenta de apertura y la columna «Clase» de CXC-7.
- **No cambia:** la conciliación (§24.10-L7) lo sigue contando en «saldos iniciales», y la regularización (`sustituyeCargos`) solo acepta ventas de control. Cómo se factura después una deuda inicial sin factura lo dictamina `contador-guatemala` antes de VCJ-9.
- **Predeterminado y configurable:** nada que configurar; el usuario elige el tipo de cada documento.
- **Por qué:** §6.3 y la «Tienda que fía» de §24.3. Va aparte porque toca archivos que VCJ-8 y CXC-5 también cambian.

**6. Apagar la cartera con una nota inicial usada en parte.** En `saldos-de-la-cartera.consulta.ts`, las notas parten de `coalesce(saldo_al_inicio, total)`, igual que los cargos. VU-P4 a no cambia: con saldos, la cartera no se apaga.

**7. Pruebas para cerrar el paso**

1. Factura inicial de Q11,200 (base Q10,000), cobro de Q10,520 con ISR de Q500 e IVA de Q180: queda en 0. Al anular vuelve a Q11,200, y las dos retenciones quedan sin descontar y sirven en otro cobro una sola vez.
2. Retención rechazada: la misma regla dos veces (también si la primera quedó de un cobro anulado), sobre «Otro cargo», de otro cliente, de otro origen, anulada, ya descontada o mayor que el saldo. Con otra referencia, avisa y pasa. Se prueba también en «solo retenciones».
3. ISR con el mes de la factura declarado: se acepta y no entra en ningún ISR mensual. Saldo cargado de Q10,520 con total de Q11,200 e ISR de Q500: sale el aviso de la doble rebaja. Serie y número que suman 61 caracteres: se guarda solo el número. Sin datos fiscales del mes y sin Libro de ventas: cada caso con su mensaje.
4. Con inicio el 01/01/2026, el 20/12/2025 se rechaza en cada operación del punto 3 y en un anticipo, y el saldo al 31/12/2025 no cambia. El 01/01/2026 se acepta.
5. Con un cobro del 15/01/2026 sobre un saldo inicial, mover el inicio al 01/02/2026 se rechaza y al 15/01/2026 se acepta. Igual con un anticipo sin aplicar. Un cobro ya anulado al nuevo corte no lo impide.
6. Saldo a favor sin clase: rechazado por API, pantalla y Excel. Clase en una factura: rechazada. La base no acepta un cobro sin clase.
7. Turnos abiertos del 31/12/2025 y del 01/01/2026, con inicio el 01/01/2026: cuenta uno. El viejo avisa aunque esté en una caja no asignada; el de otra empresa no cuenta; `public` no ejecuta la función.
8. Nota inicial de Q1,000 con Q700 al corte, aplicada por Q700: la cartera se puede apagar.
9. Lo que la revisión echó en falta:
   - Otra empresa no ve, corrige, elimina ni da por cobrado un saldo inicial.
   - Con la cartera apagada se rechaza crear, corregir, eliminar, importar y aplicar a apertura, y la lectura sigue.
   - Cada permiso por separado: `editar`, `eliminar`, `importar`, `exportar` y `cobros.aplicar-a-apertura`.
   - Excel: ensayo, cliente por NIT y rechazo completo por una fila mala.
   - Cuenta de apertura con la carga cerrada, con su auditoría `ajustar`, su evento y su anulación.
   - Vencidos hace más de 12 meses, contra la base.
   - Saldo a un corte después de corregir o eliminar, también de un saldo a favor, y aplicar un saldo a favor inicial a un cargo.

**8. Pasos que cambian**

| Paso | Qué se agrega |
|---|---|
| **CXC-6d** (nuevo; backend + frontend; detrás de CXC-6 y VCJ-8; antes de la primera empresa en producción) | El punto 5. Además, en el saldo a favor inicial, dos datos opcionales (si es anticipo de un servicio y su fecha pactada) para que salga en «Anticipos con servicio vencido sin factura» (§24.10-F3) |
| **LV-9** (nuevo, en §16 de cartera; antes de la primera empresa en producción; espera del usuario: VC-P8, solo para el valor por omisión) | `libro-de-ventas.retenciones.mes_de_aplicacion_del_iva`: `constancia` (por omisión, hasta que el dueño responda) o `factura`. Por empresa, `auditada`, solo para el IVA de agente y para las constancias que se anoten después del cambio; no mueve lo ya registrado. También rechaza mover la fecha de inicio si un documento del libro queda antes de ella: hoy Libro de ventas no escucha ese aviso |
| **CP-FI** (nuevo, Cuentas por pagar; corto; antes de la primera empresa en producción). **Hecho (2026-12-23)** | El hueco del punto 3 al mover la fecha de inicio: pagos, notas aplicadas o ajustes de un saldo inicial que quedan antes de la fecha nueva. Cuenta además los reintegros; reaplicar un pago y el cheque de apertura comprueban la fecha de inicio. Qué cuenta, decisiones y pendientes: `diseno-u8-saldos-iniciales-cuentas-por-pagar.md`, «CP-FI» |
| CXC-5 y CXC-8 | Usan la función de fecha mínima del punto 3; se comprueba al unir |
| VCJ-9 | La llave compuesta hacia `libro_de_ventas.retenciones_recibidas` que falta en `retenciones_aplicadas` y `retenciones_de_venta`, y el dictamen que pide el punto 5 |
| VCJ-12 | Retención sobre un saldo inicial: abona Clientes por el total y carga Bancos (neto) e «IVA retenido por compensar». El ISR va a «ISR por pagar» si venía en la apertura, o a «ISR pagado en exceso» si ya se había pagado |

En `docs/DONDE-QUEDAMOS.md`: CXC-6d, LV-9 y CP-FI entran en «Obligatorio antes del primer cliente», y la pregunta del punto 9 se anota como pregunta para el dueño.

**9. Pregunta para el dueño (abierta): en qué mes se aplica el IVA retenido (VC-P8).**

_Contestada en lo demás el 2026-12-23: con clientes privados, el mes de la factura; con el Estado y en el 5 %, el de la constancia. Ver «Respuesta del representante del usuario (2026-12-23): LV-9», al final de `diseno-cuentas-por-cobrar-y-ventas.md`. Al dueño solo le queda el valor por omisión, y rige lo de abajo hasta que LV-9 esté programado._

- El 2026-11-19 respondió a) el mes de la constancia, sujeto a lo que confirmara el contador. El contador corrige ahora: la ley pide el mes en que se declara la factura, mientras que la práctica y la declaración prellenada de la SAT usan el de la constancia. Solo chocan cuando son meses distintos.
- **a) Recomendada:** el mes de la factura por omisión, y cada empresa puede cambiarlo al de la constancia. En contra: con una constancia tardía ese mes suele estar declarado, y hay que rectificarlo o elegir otro a mano con motivo (§3.5 de cartera).
- **b)** Seguir con el mes de la constancia, con un aviso, y cada empresa puede cambiarlo al de la factura.
- **Mientras no responda** rige su decisión actual, y CXC-6 no espera. La opción por empresa se programa en LV-9 de todos modos; de su respuesta solo depende el valor por omisión.
- **Fuentes:** el [Decreto 20-2006](https://docs.costa-rica.justia.com/nacionales/leyes/decreto-no-20-2006-jun-6-2006.pdf), que leyó el contador, y [Termómetro Fiscal](https://www.termometrofiscal.com/post/plazo-para-operar-retenciones-del-iva), que cita igual el art. 8 y es lo único que pudo cotejar el representante. Antes de LV-9, `contador-guatemala` coteja el texto vigente y el reglamento.

**Correcciones a los textos**

| Dónde | Cambio |
|---|---|
| «CXC-6: decisiones», tipos | «en recibo de cobro salvo que se diga de pago» pasa a «con la clase de recibo que se elija, obligatoria» |
| «CXC-6: decisiones», cuenta de apertura | «recibo de cobro» pasa a «recibo de cobro; desde CXC-6d, el que corresponda a lo que cubre» |
| «CXC-6: decisiones», EM-2 | `turnos_abiertos` cuenta solo los anteriores a la fecha de inicio, de todas las cajas |
| «CXC-6: decisiones», fecha de inicio | Sumar los rechazos del punto 3 |
| «CXC-6: decisiones», «Pendiente» | Quitarlo: lo resuelve el punto 1 |
| Cartera §6.3, `fecha` | «o la de inicio en saldo inicial» pasa a «en un saldo a favor inicial, la fecha real en que se recibió, anterior al inicio» |
| Cartera §8.8, cambio de la fecha de inicio | Sumar los rechazos del punto 3 |
| Cartera §8.9 | «su período de aplicación es el de la constancia, ya dentro del sistema» pasa a «su período de aplicación es el de §3.5, según la regla» |
| Cartera §3.5 y fila V-2 de «Validación del contador» | Nota: «En revisión desde el 2026-12-22: ver la pregunta VC-P8 en la respuesta de CXC-6» |

**Cómo quedó programado (2026-12-22, corrección de la revisión):** la fecha mínima es `dominio/fecha-de-inicio.ts`; la retención sobre un saldo inicial, `retenciones-de-saldos-iniciales.ts` (con la orden `libro-de-ventas.reglas_de_retenciones`); los turnos, la función `turnos_abiertos_antes_de` de `0018_cxc_6_turnos_abiertos`; `0017_cxc_6_saldos_iniciales` se regeneró y además quita el valor por omisión de la clase. Cambiar la fecha de inicio responde `movimiento_anterior_al_nuevo_inicio`. Con la carga abierta, una cuenta de apertura fechada en el inicio anterior también impide mover la fecha hacia adelante (regla literal del punto 3).

### Respuesta del representante del usuario (2026-12-22): segunda revisión de CXC-6

_Escrita el 2026-12-23. Completa los puntos 1, 5 y 7 de la respuesta anterior y sigue su numeración. Nada se escala: ninguna respuesta cambia una decisión del dueño, gasta dinero ni toca datos reales. El dueño puede revisarlas y cambiarlas. Los puntos 10, 12 y 13 se corrigen en CXC-6; el 11 es un paso nuevo. Lo que la revisión pedía confirmar a los especialistas queda cumplido con estos dictámenes._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | Correcto con ajustes. La cuenta de apertura y la retención sin Libro de ventas ya se comportan bien; faltan sus pruebas. Sin Libro de ventas, «Solo retenciones» no se ofrece en ningún régimen: lo retenido es un impuesto pagado por cuenta de la empresa y necesita su registro. No se debe sugerir la cuenta de apertura ni perdonar esa parte como diferencia. Las facturas de regímenes especiales llevan su nombre completo, porque la de pequeño contribuyente no da crédito fiscal. En papel va «Otro cargo 5», sin «(sin factura)», que puede ser falso y no hace falta. Leyó las leyes en copias no oficiales |
| `arquitecto-de-datos` | Nada cambia en tablas, migraciones, RLS, permisos ni auditoría. Dio la lista de tipos que puede guardar `documentos.tipo`. Halló que anular un cobro con retenciones responde con la clave interna del módulo si Libro de ventas ya no está activo. El cobro directo pide un paso corto propio, antes del primer cliente. Falta una prueba que pida la autorización por la API y cobre con ella |
| `representante-del-usuario` | Conforme con los dos. El cobro directo queda como CXC-3f, porque CXC-3e ya está tomado, y todo el módulo usa una sola tabla de nombres de documentos |

**10. Qué ofrece «Cobrar» sin Bancos o sin Libro de ventas (CXC-6).**

- «Solo retenciones» se ofrece solo con Libro de ventas activo. El servidor la sigue rechazando si falta. Los cobros ya hechos con esa forma se siguen viendo y filtrando igual.
- Si no queda ninguna forma, «Cobrar» sigue en el menú, pero muestra un aviso en lugar del formulario, sin campos ni botón.

| Bancos | Libro de ventas | Formas en CXC-6 | Desde CXC-3f, con el permiso del directo y la caja apagada |
|---|---|---|---|
| Sí | Sí | Depósito y Solo retenciones | Se suma Directo, solo en efectivo |
| Sí | No | Depósito | Se suma Directo, solo en efectivo |
| No | Sí | Solo retenciones, con aviso | Directo y Solo retenciones, sin aviso |
| No | No | Ninguna: sale el aviso | Directo |

| Cuándo | Texto |
|---|---|
| Sin Bancos ni Libro de ventas, en lugar del formulario | «Todavía no se pueden anotar cobros aquí. Para anotar el dinero que paga un cliente hace falta el módulo Bancos; para descontar una retención, Libro de ventas» |
| Sin Bancos y con Libro de ventas, arriba del formulario | «Aquí solo puede anotar retenciones. Para anotar el dinero que paga un cliente hace falta el módulo Bancos» |
| Con Bancos y sin Libro de ventas, donde irían las retenciones | «¿El cliente le descontó una retención? Para anotarla hace falta el módulo Libro de ventas. Mientras tanto, esa parte sigue como deuda: no la perdone como diferencia» |

- Los tres terminan con la frase común de soporte y su contacto (`FraseDeQuien`). Los dos primeros usan `AvisoDeRequisito`.
- El tercero es una línea de ayuda, no un recuadro, y sale solo si el cliente debe un documento que admite retención (`admiteRetencion`). Así no estorba a quien fía sin factura.
- Con la caja encendida y sin Bancos (puede pasar si Bancos se desactivó después), la frase sobre Bancos se cambia por «El dinero que paga un cliente se anota en Cobro en caja, con un turno abierto».
- **Predeterminado:** abre en la primera forma que haya: con Bancos, «Depósito en el banco»; sin Bancos y desde CXC-3f, «Directo (sin caja ni banco)». Si no hay ninguna, no se marca nada.
- **Configurable:** sin variable nueva. Depende de los módulos activos y, desde CXC-3f, de la función caja, del permiso `cuentas-por-cobrar.cobros.directo` y de `cuentas-por-cobrar.cobros.tope_directo`.
- **Fijo:** que «Solo retenciones» pida Libro de ventas, porque ahí se guarda la retención.
- **Por qué:** es el punto 1 del 2026-12-22. Rebajar la deuda sin registrar la retención deja a la empresa sin respaldo para restarla de sus impuestos.

**11. Cobro directo en «Cobrar»: paso nuevo CXC-3f.** Es corto, de backend y frontend, y va antes de la primera empresa en producción. Sigue a CXC-6, porque toca la misma pantalla, y a CXC-3b-R, porque reutiliza su forma de pedir la autorización. No lleva migración, permisos ni variables nuevas.

- El servidor dice qué formas y medios admite la empresa según §24.8-E, y la pantalla ofrece solo esos.
- Si el cobro pasa del tope, la pantalla pide ahí mismo a la otra persona y reenvía sin perder lo escrito. El servidor calcula el monto y la huella, igual que CXC-3b-R en las devoluciones.
- En un negocio de una sola persona rige §24.8-M.3: escribe sus credenciales y el cobro queda marcado como autoaprobado, salvo en los 30 días de bloqueo de VU-P8.
- Sin Bancos y sin el permiso, el aviso ya no manda a Bancos. Dice «Su usuario no puede anotar cobros sin caja ni banco» y termina con «Pídalo a quien administra la cuenta».
- Con la caja encendida y Bancos no se ofrece: el dinero entra por la caja o por un depósito.
- VU-P2 pone como condición el reporte «Cobrado sin caja ni banco» (su pantalla es VCJ-7) y el conteo mensual (CXC-4e). Los dos también son obligatorios antes del primer cliente, así que CXC-3f no los espera para programarse.
- **Predeterminado:** el que ya tiene el diseño, un tope de Q0.00: siempre se pide a otra persona. **Configurable:** el tope, por empresa, y el permiso, por rol. **Fijo:** el cuadro de medios de §24.8-E, porque con Bancos un cheque o una transferencia se anotan en su cuenta.
- **Por qué:** el dueño ya aceptó recibir efectivo sin caja (VU-P2 a) y fiar sin Bancos (§24.10-Z.5). Hoy esa empresa no tiene dónde anotar que le pagaron. Les pasa a dos negocios que §24.3 ya prevé: «Servicios: factura y cobra» y «Solo cobra facturas del Libro».

**12. Cómo se nombran los documentos (CXC-6).**

- Una sola tabla para todo el módulo: `NOMBRES_DE_TIPO`, de `cliente/src/modulos/cuentas-por-cobrar/textos.ts`, a la que se suma `otro_cargo`. Se quita la de `textos-de-cobros.ts`, que usa códigos de la SAT que el servidor no envía. Saldos iniciales toma de ella los nombres y solo agrega «Saldo a favor».
- La usan Cobrar, retenciones, ficha y recibo del cobro, Por cobrar, estado de cuenta, Saldos iniciales y Cuenta de apertura.

| Documento | En el recibo |
|---|---|
| Factura | «Factura A-123», con su autorización si la tiene |
| Factura de un régimen especial | Su nombre completo, nunca solo «Factura»: «Factura de pequeño contribuyente A-5» |
| Nota de débito | «Nota de débito 3» |
| Otro cargo | «Otro cargo 5» |
| Venta de control | «No. CV-000123» (§25.6) |
| Un tipo que la tabla no conozca | «Documento A-123», nunca el código |

- «(sin factura)» llega con CXC-6d, solo en pantalla y Excel, donde le sirve a quien lleva la cartera. En el recibo y en el estado de cuenta que se imprima o se envíe al cliente queda «Otro cargo 5».
- **Predeterminado y configurable:** nada que configurar. El nombre sale del tipo de documento y es igual para todo rubro y régimen; cambiarlo haría que el recibo diga algo falso.
- **Por qué:** el recibo es el papel que se lleva el cliente, y hoy dice «nota_de_debito 3».

**13. Anular un cobro con retenciones cuando Libro de ventas ya no está activo (CXC-6).** Se sigue rechazando completo, porque lo que depende de un módulo desactivado no se hace a medias (R-12). Cambia la respuesta: código `libro_de_ventas_necesario` y «Este cobro lleva retenciones. Para anularlo hace falta el módulo Libro de ventas». Hoy responde `modulo_no_disponible` con la clave interna, porque `marcarDescontada` no traduce el error como las demás órdenes. **Configurable:** nada; evita que la retención siga descontada sin su cobro.

**14. Pruebas que se agregan**

1. **Cuenta de apertura con la carga cerrada.** Reemplaza la última aserción de `cuentas-por-cobrar-saldos-iniciales-controles.api.prueba.ts`, que nunca falla.
   - Un cargo inicial de Q11,200.00 con Q200.00 a la cuenta de apertura, en la fecha de inicio, queda en Q11,000.00. El evento lleva `forma: 'cuenta_de_apertura'` y `destinoDelDinero: 'sin_dinero'`.
   - Al anular vuelve a Q11,200.00. Un corte entre las dos fechas sigue en Q11,000.00, y el del día anterior al inicio, en Q11,200.00.
   - Se compara el saldo de ese cargo, no el del cliente.
2. **Empresa sin Libro de ventas.** Un cobro con una retención nueva sobre un saldo inicial responde `libro_de_ventas_necesario` con su mensaje, y no quedan ni el cobro ni la rebaja. Igual en «Solo retenciones».
3. **Formas de «Cobrar».** Las cuatro combinaciones del punto 10, con sus formas, su forma inicial y su aviso, y la caja encendida sin Bancos. Cambia `formas-del-cobro.prueba.ts`, que hoy espera «Solo retenciones» siempre.
4. **Nombres.**
   - La tabla cubre `factura`, `factura_cambiaria`, `factura_pequeno_contribuyente`, `factura_pequeno_contribuyente_electronico`, `factura_contribuyente_agropecuario`, `factura_primario_pecuario`, `nota_de_debito`, `nota_de_credito`, `nota_de_abono`, `otro_cargo` y `comprobante_interno`. Un tipo desconocido sale como «Documento».
   - Recibo con factura, factura de pequeño contribuyente, nota de débito, «Otro cargo» y venta de control.
   - Las pruebas de este módulo que usan `FACT` pasan a `factura`, que es lo que envía el servidor.
5. **Anular sin Libro de ventas.** Un cobro con retenciones se rechaza con el mensaje del punto 13 y nada cambia. Al reactivar el módulo, se anula.
6. **En CXC-3f.**
   - Pedir la autorización por la API y cobrar con ella, sin perder lo escrito.
   - Con tope de Q500.00, un cobro de Q500.00 pasa y uno de Q500.01 pide a otra persona. Con Q0.00, la piden todos.
   - Con Bancos solo se admite efectivo. Sin Bancos y sin el permiso sale el aviso.
   - Con una sola persona queda autoaprobado, salvo en el bloqueo de 30 días.

**Cambios en otros textos**

| Dónde | Cambio |
|---|---|
| §24.5, después de CXC-3c | Agregar la fila de CXC-3f (abajo) |
| §24.5, CXC-6d | «puntos 5 y 8» pasa a «puntos 5, 8 y 12» |
| Respuesta anterior, punto 5 | Agregar: «En el recibo y en lo que se imprima o se envíe al cliente se lee «Otro cargo 5» (punto 12)» |
| `docs/DONDE-QUEDAMOS.md`, «Obligatorio antes del primer cliente» | Sumar CXC-3f. Al unir con `integracion-b`, conservar también CXC-6d y CP-FI, que hoy solo están en esta rama |
| `docs/PLAN.md`, bitácora | Entrada nueva, sin editar las anteriores: «2026-12-23 — CXC-6, segunda revisión: nace CXC-3f (cobro directo en «Cobrar»), que recoge el pendiente del «Cobro directo» de CXC-3c» |
| `docs/modulos/pendientes-ventas-y-cobros-2026-11-30.md` | En «Medios y formas que admite cada empresa» y «Segunda persona en el cobro directo»: «Lo recoge CXC-3f» |
| Respuesta anterior, puntos 8 (fila LV-9) y 9 (VC-P8), al unir con `integracion-b` | Rige la respuesta del 2026-12-23 sobre LV-9, en `diseno-cuentas-por-cobrar-y-ventas.md`. Su pregunta al dueño sigue abierta allí y no frena CXC-6 |

Fila para §24.5:

| Paso | Qué | Dónde | Depende de | En paralelo con | Espera |
|---|---|---|---|---|---|
| **CXC-3f** (nuevo, 2026-12-23) | Cobro directo en «Cobrar»: el servidor dice qué formas y medios admite la empresa (§24.8-E), y la pantalla pide ahí mismo a la otra persona cuando el cobro pasa del tope («CXC-6», segunda revisión, punto 11). **Pendiente; antes de la primera empresa en producción** | backend + frontend | CXC-6, CXC-3b-R | — | — |

## CXC-6c: pantallas (2026-12-22)

- **Administración → Saldos iniciales de clientes** (`/cuentas-por-cobrar/saldos-iniciales`): día del corte, cifras y
  avisos del cuadre, motivo de solo lectura (cartera apagada, sin fecha de inicio o carga cerrada), filtro por cliente,
  tarjetas paginadas, ventana con «Guardar y agregar otro» (deja el mismo cliente), corrección con confirmación,
  eliminación con motivo y Excel. Con la cartera apagada no sale en el menú y el enlace queda de solo lectura.
- **Aplicar a cuenta de apertura** (`…/cuenta-de-apertura`): se entra desde Saldos iniciales, desde la tarjeta de un cargo
  o desde el estado de cuenta. Marcar varios documentos, total a la vista, motivo y confirmación con el resumen. La fecha
  solo se pide con la carga cerrada.
- En Cobros, las formas `saldo_inicial` y `cuenta_de_apertura` se filtran por nombre, no ofrecen recibo, la cuenta de
  apertura se anula desde su ficha y no deja quitar aplicaciones.
- Corrección de la revisión (2026-12-22): el saldo a favor pregunta «¿Qué documento entregará por la venta?»
  (obligatorio, con la sugerida); «Saldo pendiente» explica que no se reste la retención; en Cobrar, las retenciones
  sobre un saldo inicial se informan o se descuentan diciendo de qué documento son, y sin Libro de ventas no se ofrecen.

## VCJ-7: decisiones y pendientes del servidor (2026-12-23)

**Rutas.** Todas bajo `/cuentas-por-cobrar/reportes/<reporte>` y `…/exportar`.

| Grupo | Reportes | Permiso de ver / exportar |
|---|---|---|
| Ventas y caja | `ventas-del-periodo`, `ventas-de-control`, `ventas-por-producto`, `ventas-sin-descarga`, `descuentos-y-anulaciones`, `pedidos-sin-entregar`, `documentos-por-venta-anulada`, `cierres-de-caja`, `faltantes-y-sobrantes`, `movimientos-de-caja`, `efectivo-en-transito`, `recibos-anulados`, `continuidad-de-numeracion` | `reportes-de-ventas.ver` / `.exportar` (`ventas-de-control` pide además `.ver-control`) |
| Auditoría | `auditoria`, `funciones-apagadas` | `auditoria.ver` / además `reportes-de-ventas.exportar` |
| Dinero sin caja ni banco | `cobrado-sin-caja-ni-banco`, `efectivo-sin-depositar` | `reportes-de-cartera.ver` / `.exportar` |

Límite por usuario y minuto: 30 consultas y 10 archivos, por grupo (en los dos últimos, por reporte).

Los de ventas y caja responden todos con la misma forma (`titulo`, `desde`, `hasta`, `filtros`, `parcial`, `notas`, `totales`,
`secciones[{clave, titulo, columnas[{clave, titulo, tipo}], filas}]`): una sola pantalla y una sola impresión sirven para todos.
«Cobrado sin caja ni banco» conserva su forma y suma `contadoSinCaja`, `control`, los campos nuevos del `cuadre` y, en cada
devolución, `motivo`, `recibidoPor`, `cobradoPor`, `autoaprobada` y `autorizador`.

**Decisiones.**

| Tema | Cómo quedó |
|---|---|
| PARCIAL | Sale sin «n cajas de m»: contar las cajas que no se ven pide otra función en la base. Dice «solo incluye las cajas que usted puede ver» |
| Total excluido | Ventas del período dice lo que dejó fuera la clase y, aparte, la caja, forma o vendedor; Ventas de control, el filtro de estado |
| Ventas anuladas | Cuentan el mes de la entrega y restan el de la anulación. En Ventas de control se listan y no suman |
| Contado sin caja | Pagos de la caja directa que no tienen recibo. El día del dinero es el de la venta si se pagó al registrarla; si no, el del pago. **No entra en el cuadre** de «Valores por depositar» porque todavía no se puede depositar (VCJ-8b) |
| Cuadre | «Depositado» sale de los recibos ligados a cada depósito. Devoluciones y depósitos anteriores anulados van aparte. Si no cierra: `diferenciaPorRevisar` y un aviso |
| Autorizante | Usuario desde, quién lo dio de alta (auditoría de la contraseña inicial) y si otro le puso contraseña en los 30 días antes de la devolución |
| Continuidad | Las cifras siempre completas (SEG-NC4 a). «Documentos por revisar» (fecha anterior a la de un número menor, o registrado después del año) solo incluye lo que ve quien pide, y lo dice |
| Auditoría | Filtra por la empresa; sin `cajas.ver-todas`, lo de sus cajas y lo que hizo él. Índice A-12 en la migración 0043 de core |

**Pendiente.**

1. ~~Pantallas, impresión y botones de Excel de todos los reportes.~~ Hechas (ver «VCJ-7: pantallas»).
2. **VCJ-9:** conciliación con el Libro de ventas (§15.2), «Autorizaciones repetidas o sin verificar», «Certificaciones FEL»
   (FEL-P4), acumulado del pequeño contribuyente contra su techo y conciliación contra el mayor de Clientes.
3. **CXC-4d:** «devoluciones sin constancia firmada» (punto 18): la constancia todavía no existe.
4. **VCJ-8b:** al poderse depositar el contado directo, entra en el cuadre.
5. «n cajas de m» en la marca PARCIAL.
6. Índices de los reportes nuevos: no se midieron con volumen (lo pide `arquitecto-de-datos` si alguno tarda).

## VCJ-7: pantallas (2026-12-23)

**Dónde están.** En Reportes, dos opciones: «Reportes de ventas y caja» (índice con tarjetas por grupo: Ventas, Caja, Dinero cobrado sin caja
ni banco y Auditoría; solo lo que el usuario puede abrir) y «Auditoría de Ventas». Direcciones: `/cuentas-por-cobrar/reportes-de-ventas/<reporte>`,
una por reporte, cada una con su permiso y todas con la misma página.

**Decisiones de interfaz.**

| Tema | Cómo quedó |
|---|---|
| Menú | Un índice en vez de 17 opciones más junto a las 8 de cartera |
| Al abrir | El reporte se arma solo (del primero del mes a hoy, o a hoy); los períodos frecuentes lo arman con un toque |
| Filtros | Solo los que usa cada reporte; caja, forma, vendedor y usuario piden su permiso de ver y, sin él, no salen. Selectores por nombre |
| PARCIAL | Franja visible y línea «PARCIAL» en el papel |
| Claves internas | La pantalla las dice en palabras (tipo, origen, forma, destino, acción, registro) |
| Auditoría | «Antes del cambio» plegado en pantalla y completo en papel |
| «Cobrado sin caja ni banco» | Primero el cuadre, «Para revisar» y lo cobrado por medio; después cobros, anulados de antes, devoluciones (lo del autorizante en una celda) y contado sin caja |

**Pendiente.**

1. Probar las pantallas y la impresión en el navegador (computadora y celular, claro y oscuro).
2. El Excel de los reportes de ventas, caja y auditoría escribe las claves internas (`gasto`, `formal`, `anular`, `accesos-a-cajas`…): conviene
   que el servidor mande los nombres, y entonces sobra el diccionario del cliente.
3. Los totales comunes no dicen si son dinero o cuenta: la pantalla lo deduce de los decimales. Un campo `tipo` en `TotalDeReporte` lo evitaría.

## VCJ-7: hallazgos de la revisión, corregidos (2026-12-23)

| Tema | Cómo quedó |
|---|---|
| Auditoría y caja directa | Sin `cajas.ver-todas` ni la directa asignada, el `cajaId` de una entrada de la directa no la hace visible: decide la seguridad del registro (cada quien lo suyo, §24.8-M) |
| Funciones apagadas | Sale PARCIAL según las cajas de quien pide: «Ventas en la ventana» y «Total vendido» salen de `ventas` con su seguridad |
| `ver-control` | Sin él, «Ventas de bienes sin descarga», «Descuentos y anulaciones» y «Pedidos sin entregar» suman las de control y no las listan, con la misma nota de «Ventas del período» |
| Margen | Se calcula con «Ingreso sin IVA» (línea gravada de una venta del régimen general: `total / (1 + tasa)`, como Cultivos); «Cobrado» sigue a la vista |
| Costo | El vigente del kardex (CV-14), repartido por cantidad entre las líneas de un mismo artículo. Los documentos llevan la seguridad de bodegas: de una que no se ve, el costo queda en blanco |
| «Por día» | Lo anulado resta el día de la anulación |
| Faltantes y sobrantes | Los de cheques cuentan, en sus propias columnas y totales |
| Documentos por venta anulada | Con Inventarios encendido y sin ver todas las bodegas, PARCIAL con nota propia |
| Cobrado sin caja ni banco | «Vendió» y «Clase» en pantalla, papel y Excel, y el resumen «Formal y de control». Sin abonos vigentes, la clase sale del recibo y quién vendió de lo que hubo. El contado anulado dice a quién se devolvió y con qué referencia |
| Cultivos | La venta anulada después sigue en el mes de su entrega y resta en el de la anulación; si volvió con el mes abierto, salen juntos de la entrega (`diseno-cultivos.md`) |
| Costo y bodegas | «Ventas por producto» y «Descuentos y anulaciones», para quien tiene «Ver costos» y no ve todas las bodegas, salen PARCIAL: esas líneas quedan sin margen y no se comparan en «Vendido bajo el costo» |
| «Formal y de control» | Un recibo que abonó las dos clases se reparte por lo aplicado a cada una; lo demás va a la clase del recibo, así las dos suman lo cobrado |

**Unido con CXC-5 (2026-12-23).** `cuadreDe` resta `rechazadoDeRecibosAnteriores` (solo los cheques que seguían por depositar); la
línea del cuadre, la sección «Rechazados de períodos anteriores», la fecha, el motivo y quién lo registró salen en pantalla, papel y
Excel. El contado sin caja ya dejaba fuera el pago que tiene recibo.

**Unido con VCJ-6 (2026-12-23).** `costoDelKardex` toma la salida y el divisor del documento de la línea. En Cultivos, el ingreso y el
costo van por el documento de la línea con la fecha de su salida (la de la venta o, si se entregó después, la de la entrega), y la venta
anulada cuenta en esa fecha y resta en la de su anulación.

**Margen, vencidos y lo anulado sin descargar (2026-12-23).**

| Tema | Cómo quedó |
|---|---|
| Costo de un combo | El de sus componentes sin contar los servicios, que no salen del kardex (antes un servicio dejaba sin costo a todo el combo) |
| Venta anulada después | Conserva el costo con que el kardex dejó cada salida. Con PEPS y la mercadería de vuelta con el mes abierto, anular una salida puede recalcular la siguiente antes de anularla |
| Lotes vencidos autorizados | Sección de «Descuentos y anulaciones», leída del rastro de `auditarVencidos` en la auditoría de la venta, por la fecha de la salida (la de entrega). Con su alcance por caja y la regla de control; con Inventarios apagado no sale |
| Anuladas que nunca salieron | Sección aparte en «Ventas de bienes sin descarga» (entregadas, con existencia y `no_aplica`), con sus propios totales; no suma con lo vigente |
| «Ventas por producto» | La nota dice «sin costo a la vista»: también es la que sale si falta ver una bodega |

**Rentabilidad con descarga posterior (2026-12-23).** Probada vigente, anulada después sin que la mercadería volviera y anulada con
la mercadería de vuelta. Las pruebas destaparon dos referencias rotas al unir (`fecha` ausente en `salidas_de_venta_p` y
`fecha_de_salida` en `consultas-de-rentabilidad`): la rentabilidad respondía 500. Quedaron corregidas.

El recibo mixto con una factura del Libro de ventas quedó probado contra la base (formal y control).

**Falta para cerrar VCJ-7:** nada de los hallazgos de la revisión; siguen la prueba en el navegador y los pendientes de la lista. El índice
`(empresa_id, solicitada_por, creado_en)` de `cuentas_por_cobrar.autorizaciones_de_caja` va en la primera migración que toque esa tabla.

## CXC-8: decisiones (servidor, 2026-12-23)

Castigos y recuperaciones sobre las tablas y permisos de VYC-E2: sin migración. La aplicación ahora puede actualizar
`castigos.archivo_id` (`restricciones-de-ventas-y-cobros.ts`). Requieren la cartera encendida; leer sigue permitido con
ella apagada. Funcionan sin Inventarios, Bancos, Contabilidad, caja ni Libro de ventas, con o sin NIT.

### API (todo bajo `/api/cuentas-por-cobrar`)

| Ruta | Permiso `cuentas-por-cobrar.castigos.` |
|---|---|
| `GET castigos?clienteId&cargoId&estado&pagina&limite`, `GET castigos/:id`, `GET castigos/:id/archivo` | `ver` |
| `GET castigos/propuesta?cargoId&monto?&fecha?` (saldo, fecha mínima y su motivo para ese monto, y avisos, el de ISR de esa fecha aparte; 60 por minuto por usuario) | `crear` |
| `POST castigos` `{cargoId, monto, causa, motivo (500), respaldo (200), fecha?}` | `crear` |
| `POST castigos/:id/archivo` (multipart, PDF o foto) | `crear` |
| `POST castigos/:id/anular` `{motivo}` | `anular` |
| `POST castigos/:id/recuperaciones` `{monto, motivo (300), fecha?}` | `recuperar` |
| `POST recuperaciones/:id/anular` `{motivo}` | `anular` |

Toda respuesta de un castigo trae `numero` (`3/2026`), `monto`, `recuperado`, `clase`, `regimenIsr`, `tieneArchivo`,
`recuperaciones` y `avisos` (vacíos si está anulado).

### Decisiones

| Tema | Decisión |
|---|---|
| Fechas | Hoy si falta; no futura. Reemplazada por los puntos 1 y 2 de «revisión de CXC-8 y CXC-8c»: la mayor entre el día de entrada, la fecha de inicio (saldo inicial) y el primer día en que el monto entero cabe en ese corte y los siguientes; la recuperación, desde el castigo y sin pasar de lo castigado en ningún corte |
| Anular un castigo con recuperaciones vigentes | Se rechaza (`castigo_con_recuperaciones`): no se arrastran solas |
| Anular una recuperación ya cobrada o rebajada | Se rechaza (`recuperacion_ya_cobrada`): el saldo quedaría negativo |
| Respaldo | El texto es obligatorio (así está la tabla); lo que solo avisa es que falte el archivo |
| Aviso de ISR | Reemplazada por el punto 3 de «revisión de CXC-8 y CXC-8c»: `no_aplica` y `sin_datos` se distinguen, cada régimen tiene su texto y sin datos no se afirma que no hay efecto. Se cita «art. 21» sin numeral |
| Cargo de control | Recuperarlo muestra el mismo aviso que castigarlo (§24.8-G solo dio el del castigo) |
| Auditoría | Anular castigo o recuperación y adjuntar, en `cuentas-por-cobrar.castigos` (permanente desde `0004`) |
| Eventos | `castigo_registrado`/`_anulado` y `recuperacion_registrada`/`_anulada`, con clase del cargo, causa o castigo y régimen |
| Excel de «Castigos y recuperaciones» | La causa sale en palabras, no con su clave |

### Pendiente

1. **CXC-8c** (pantallas): hecho, ver «CXC-8c: pantallas». El pendiente del cobro fechado antes de la recuperación quedó decidido (punto 1 de la revisión; lo que falta es de CXC-3b-R) y el numeral del art. 21 pasó a VCJ-11.
2. **Contabilidad no escucha** estos cuatro eventos (tampoco los de ajustes ni devoluciones): falta su regla (estimación o
   gasto contra Clientes; la recuperación, ingreso).

## CXC-8c: pantallas (2026-12-23)

- **Operación → Castigos** (`/cuentas-por-cobrar/castigos`): lista con filtros de cliente y estado, páginas y ficha. Con la
  cartera apagada no sale en el menú y el enlace queda de solo lectura.
- **Castigar** se entra desde la tarjeta del documento en el estado de cuenta o desde la ficha del documento (que además
  lista sus castigos). La ventana propone todo lo que se debe, muestra cuánto quedará debiendo y los avisos del servidor, y
  deja adjuntar el respaldo en el mismo paso; si el archivo falla, el castigo queda y se sube desde la ficha.
- **Ficha del castigo:** datos, avisos, archivo (ver, subir, reemplazar), recuperaciones, «Registrar recuperación»,
  «Cobrar» cuando ya hay algo recuperado y anulación con motivo. Con recuperaciones vigentes «Anular castigo» queda
  apagado y dice qué hacer.
- El aviso fiscal de la recuperación lo da el servidor solo después de registrarla: se ve en la ficha, no en la ventana.

#### Respuesta del representante del usuario (2026-12-23): revisión de CXC-8 y CXC-8c

_Va después de «CXC-8c: pantallas». Cierra el pendiente 3 de «CXC-8: decisiones» y reemplaza sus filas «Fechas» y «Aviso de ISR». Nada se escala al dueño, que puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | **Correcto con ajustes.** Ningún corte debe dejar un cargo en negativo: lo que rebaja un saldo reabierto cuenta desde el día en que cabe. Confirma los dos incisos de la fecha mínima. Decir «No tiene efecto fiscal» sin conocer el régimen es incorrecto; da los valores y textos, y corrige cuatro frases de §8.7. Leyó los arts. 21 y 52 en compilaciones privadas, no en el texto oficial |
| `seguridad` | **Archivo: favorable con condiciones** (C-1, C-2 y C-3). No halló forma de leer, reemplazar ni borrar el archivo de otra empresa. Aparte halló un defecto anterior del core: un SVG grande puede agotar la memoria de la aplicación (ARC-1) |
| `representante-del-usuario` | Conforme con ambos. Donde su primer dictamen era distinto (fecha de efecto del cobro, regla de la última reapertura, todo dentro de CXC-8) vale el del contador |

Con estos dictámenes quedan cumplidas la revisión de `seguridad` que pide §16 de cartera, sujeta a sus condiciones, y la del contador sobre los avisos. Lo anterior sale de leer el código; no se corrieron pruebas.

**1. Saldo reabierto (hallazgo 2; cierra el pendiente 3).** Un movimiento que rebaja un cargo cuenta desde el **primer día en que su monto entero cabe en el saldo de ese día y de todos los cortes siguientes**. El monto no se parte. Cubre recuperaciones, castigos, ajustes y cobros anulados, cheques rechazados y aplicaciones quitadas.

| Movimiento | Si su fecha es anterior a ese día | Paso |
|---|---|---|
| Castigo | Se rechaza: «El saldo de este documento se reabrió el {fecha}. Use esa fecha o una posterior» | **CXC-8** |
| Recuperación | No antes del castigo. Se rechaza si en algún corte lo recuperado pasaría de lo castigado, contando las recuperaciones anuladas hasta su día de anulación: «Ese monto ya estaba recuperado a esa fecha. Use el {fecha} o una posterior» | **CXC-8** |
| Cobro y la diferencia perdonada al cobrar | No se rechaza por esta regla. Conserva su fecha real en el recibo y en el banco; su aplicación cuenta desde ese día y antes es saldo a favor | CXC-3b-R |
| Retención descontada en el cobro | Igual en la cartera; no cambian la fecha de la constancia ni su período fiscal. `arquitecto-de-datos` dice antes si `retenciones_aplicadas` necesita su propia fecha de efecto | CXC-3b-R |
| Diferencia perdonada aparte, aplicar o cruzar un saldo a favor, aplicar una nota | Se rechaza, con el mismo mensaje del castigo | CXC-3b-R |

- **Ejemplo:** factura de Q1,000 castigada entera el 10 de enero, Q300 recuperados el 1 de marzo y cobrados con fecha 15 de enero. Al 31 de enero la factura queda en Q0 y el cliente con Q300 a favor. Desde el 1 de marzo, ambos en Q0.
- **Castigo parcial:** de Q1,000 se castigan Q300 el 10 de enero y se recuperan el 1 de marzo. Un cobro de Q500 del 15 de enero cuenta desde ese día, porque cabe en los Q700 restantes.
- **Una sola función:** CXC-8 la escribe y CXC-3b-R la reutiliza. Lee los movimientos con las mismas condiciones del saldo al corte (`saldos.sql.ts`), para que nunca difieran. Reemplaza a `fechasDeRecuperacionDelCargo`.
- **La regla del recibo o la nota no cambia** (`LiberacionesDeSaldo.ultima`; CXC-7, punto 4): dice desde cuándo está libre ese dinero. Esta dice desde cuándo cabe en el cargo. Al aplicar o cruzar se cumplen las dos.
- **Ventana de recuperar (CXC-8):** la fecha propone hoy y su ayuda dice «Si el cliente ya pagó, use la fecha del pago». Importa porque lo recuperado de una cuenta ya deducida es renta del período en que se recupera.
- **Aviso al cobrar, antes de guardar (CXC-3b-R),** si el cobro es anterior a la recuperación: «El cliente pagó el {fecha} y la recuperación tiene fecha {fecha}. Si corresponde, anule la recuperación y regístrela con la fecha del pago». Va antes porque una recuperación ya cobrada no se puede anular.
- **Aviso de «cobrados de más» (CXC-8, en pantalla y en Excel):** «A esta fecha hay N documentos cobrados de más por Q X. Pasa cuando un movimiento se registró con fecha anterior al día en que se reabrió el saldo: al anular un cobro o un castigo, o por una recuperación. Revise sus movimientos; no es dinero por devolver». Con CXC-3b-R ya no deberían nacer casos nuevos; el origen «Cobrado de más a esta fecha» se queda como control.
- **Cambia el pendiente de CXC-7 en CXC-3b-R.** `cuentas-por-cobrar.cobros.fecha_anterior_a_una_anulacion` sigue igual (`avisar` por omisión o `bloquear`, en empresa e instalación), pero rige solo el cobro y cubre toda reapertura del saldo. Texto: «El saldo de este documento se reabrió el {fecha}. El cobro conserva su fecha y se aplica desde ese día; antes sale como saldo a favor». Aplicar, cruzar, perdonar aparte y las notas ya no avisan: se rechazan.
- **Cuándo:** CXC-3b-R se termina antes de la demo y de VCJ-12. Entra por la regla de la lista cerrada, porque da cifras malas. No se crea un paso nuevo.
- **Configurable:** solo avisar o bloquear el cobro. La regla no, porque es la exactitud de un saldo histórico, igual en todo rubro y régimen (CXC-1s, punto 1).
- **Por qué:** en lo contable manda el contador. El caso D de CXC-7 da las mismas cifras (por cobrar 0, a favor 100): solo cambia el origen, del documento al recibo.

**2. Fecha mínima del castigo (hallazgo 3).** Es la **mayor** de estas. El registro y la propuesta usan la misma función, y la ventana muestra la fecha con su motivo **para el monto escrito**, no solo para el propuesto:

| Límite | Motivo |
|---|---|
| Día de entrada (`diaDeEntrada`) | «la factura entró a la cartera el …» (`porqueNoAntes`). Sin ingreso posterior, la emisión |
| Fecha de inicio, si es saldo inicial | «Es un saldo inicial: no antes de la fecha de inicio, …» |
| Día en que el monto cabe (punto 1) | «El saldo de este documento se reabrió el …» |

Antes de cerrar se trae `union-c`, que ya tiene el día de entrada. La fecha mínima no mide la prescripción. **Predeterminado:** hoy. **Configurable:** nada nuevo; la fecha de inicio ya es de cada empresa.

**3. Régimen de ISR (hallazgos 4 y 7).** Sin migración:

| Caso | Se guarda | Se muestra, también en Excel |
|---|---|---|
| Hay datos fiscales con ISR | `utilidades`, `opcional_simplificado`, `exento` | Sobre las utilidades / Opcional simplificado / Exento |
| Hay datos fiscales y el ISR no aplica | `no_aplica` | No aplica |
| No hay datos fiscales para ese mes | `sin_datos` | Sin registrar |

Textos aprobados por `contador-guatemala` para un cargo formal:

| Régimen | Al castigar | Al recuperar |
|---|---|---|
| `utilidades` | «Puede ser deducible del ISR (art. 21) si es del giro habitual y guarda los requerimientos de cobro o el proceso judicial, hechos antes de que la deuda prescriba. Consulte a su contador.» | «Si este castigo se dedujo del ISR, lo recuperado es renta gravada del período en que se recupera (art. 21).» |
| `opcional_simplificado`, `exento`, `no_aplica` | «No tiene efecto en el ISR en su régimen.» | El mismo |
| `sin_datos` | «No está registrado el régimen de ISR de la empresa para esta fecha. Si es sobre las utilidades, el castigo puede ser deducible: guarde los requerimientos de cobro y consulte a su contador.» | «No está registrado el régimen de ISR de la empresa para la fecha del castigo. Si el castigo se dedujo, lo recuperado es renta gravada del período en que se recupera. Consulte a su contador.» |

- **Primera frase al castigar, en todo régimen:** «El castigo no cambia el Libro de ventas ni devuelve el impuesto ya declarado por esta factura». Reemplaza a «El IVA de esta factura no se recupera».
- **Salen de la pantalla** «dos años para el comerciante» y «el método no cambió sin autorización de la SAT».
- **Final del aviso `sin_datos`:** con Libro de compras activo, «Regístrelo al editar la empresa, en "Datos fiscales del libro de compras"», con enlace si el usuario puede editar la empresa. Sin ese módulo, «Se registra en Libro de compras; pida a soporte que lo active».
- **Si el régimen se registra después,** los avisos y el reporte de un castigo `sin_datos` usan el que regía en la fecha del castigo. Lo guardado no se modifica. Si ya se copió un régimen conocido, manda la copia.
- **Cargos de control:** siguen los textos de §24.8-G, también al recuperar.
- **No bloquea.** **Configurable:** nada; el régimen ya es un dato de cada empresa, con vigencias.
- Se sigue citando «art. 21» sin numeral. Cotejarlo con el texto oficial (§24.8-S, c) pasa a VCJ-11, que ya coteja otros artículos; no frena CXC-8.

**4. Archivo del respaldo (hallazgo 5).** Condiciones de `seguridad`, obligatorias antes de unir:
- **C-1.** Antes de revisar el archivo se comprueba, con la guardia del módulo y sin bloquear filas, que la cartera esté encendida y que el castigo exista y siga vigente. Después se repite con bloqueo, como hoy.
- **C-2.** Al reemplazarlo, la auditoría guarda la huella, el nombre, el tipo, el tamaño, la fecha y quién subió el anterior. Nunca la ruta ni el contenido.
- **C-3.** Las pruebas de seguridad del punto 6.

| Tema | Predeterminado | Configurable |
|---|---|---|
| Falta el archivo | Avisa, no bloquea (§8.7) | Hoy no: el archivo se sube después de registrar el castigo. Exigirlo por empresa, apagado por omisión, se anota en CXC-9 |
| Quién lo sube y quién lo abre | `castigos.crear` / `castigos.ver` | Con los roles |
| Archivo reemplazado | Se borra y queda su huella | No. VCJ-11 pregunta a `contador-guatemala` si debe conservarse mientras corre la prescripción |
| Tipos, tamaños y límites | Los del core | No: son constantes de seguridad |

**5. Monto en las ventanas (hallazgo 1).** Se convierte a texto al escribir, en castigar y en recuperar, con una prueba que pase un número. `VentanaDeCruce.vue` y `usar-cruce.ts` tienen el mismo patrón: se corrigen en CXC-8, en un commit aparte.

**6. Pruebas obligatorias antes de unir (hallazgo 6), con PostgreSQL real**

| # | Caso | Resultado |
|---|---|---|
| 1 | Castigar y recuperar un cargo de control, con empresa inscrita y no inscrita | Aviso de §24.8-G y evento con `clase: 'control'` |
| 2 | Castigo anulado y otro con fecha anterior a esa anulación; igual tras un cobro anulado y tras una recuperación | Se rechaza; el mismo día se acepta; si es parcial y cabe, se acepta |
| 3 | Recuperación anterior al castigo, futura, o anterior a la anulación de otra por el total | Se rechaza |
| 4 | Factura ingresada desde la bandeja y saldo inicial | La propuesta y el registro dan la misma fecha mínima y el mismo motivo |
| 5 | Castigo registrado con su caso de uso y anular la factura en Libro de ventas | Se rechaza; tras anular el castigo, se puede |
| 6 | Recuperar | Reabre el saldo por ese monto y no toca el Libro de ventas |
| 7 | `utilidades`, `opcional_simplificado`, `exento`, ISR nulo, sin datos, y datos registrados después | Valor y texto del punto 3 |
| 8 | Otra cuenta, y otra empresa de la misma cuenta, en todas las rutas | 404, la lista no lo muestra y nada cambia |
| 9 | Un usuario por permiso (`ver`, `crear`, `anular`, `recuperar`) contra las nueve rutas | 403 en las que no le tocan |
| 10 | Cartera apagada: recuperar, anular el castigo, anular la recuperación y adjuntar | `cartera_no_disponible`; ver y abrir el archivo sí se puede |
| 11 | Archivo con castigo anulado, inexistente o cartera apagada; PDF con JavaScript; reemplazo | No se llama a `revisar`; se rechaza y queda el anterior; la auditoría trae su huella |

El ejemplo del punto 1 y el cobro de Q500 se prueban en CXC-3b-R.

**7. Pasos que cambian**

| Paso | Qué se agrega |
|---|---|
| **CXC-8 / CXC-8c** | Puntos 1 (castigo, recuperación y aviso del reporte) a 6. No dicen «hecho» hasta cumplirlos con `union-c` incluido |
| **CXC-3b-R** | La regla del punto 1 en cobros, retenciones, notas, cruces y diferencias, con su aviso. Antes, el dictamen de `arquitecto-de-datos` sobre la fecha de las retenciones. **Se termina antes de la demo y de VCJ-12.** Menor: `SubirComprobanteDeMovimiento` comprueba que la caja esté encendida antes de revisar el archivo |
| **VCJ-11** | Cotejar el numeral de incobrables del art. 21 y preguntar si se conserva el archivo reemplazado |
| **CXC-9** (después) | Exigir el archivo del castigo, por empresa, apagado por omisión |
| **ARC-1** (nuevo, core) | `OptimizadorSharp` comprueba la firma de JPEG, PNG o WebP **antes** de llamar a sharp y rechaza lo demás; la revisión actual queda como segunda barrera y el logo de Apariencia no cambia. Prueba con un SVG grande, también disfrazado de `image/png`. Confirma además que nada extrae zips a disco con `unzipper`, y no se corre `npm audit fix --force`. Entra en la lista cerrada porque es un hueco de seguridad; obligatorio antes del primer cliente. Revisa `seguridad`. **Hecho (2026-12-23).** Decisiones: la firma se revisa en el dominio (`exigirFirmaDeFoto`); lo que no empieza como foto, incluido un texto o un SVG, se rechaza como formato no aceptado (antes «ilegible»; «ilegible» queda para fotos dañadas); la HEIC conserva su mensaje; el tope de 100 MP ya se revisaba antes de decodificar. Nada extrae zips con `unzipper` (el lector por flujo de exceljs no se usa). **Pendientes:** la revisión de `seguridad`; el logo de Apariencia (solo soporte) sigue abriendo con sharp lo que diga ser imagen, SVG incluido |

**Textos por corregir**
- «CXC-8: decisiones»: filas «Fechas» (puntos 1 y 2) y «Aviso de ISR» (punto 3); quitar el pendiente 3 y pasar el 4 a VCJ-11.
- §24.5: filas CXC-8, CXC-3b-R, VCJ-11 y CXC-9.
- «Revisión de CXC-7 y CXC-7c»: el aviso del punto 3, la fila «Cobro con fecha anterior a la anulación de otro» y el pendiente de CXC-3b-R remiten a esta respuesta.
- `diseno-cuentas-por-cobrar-y-ventas.md`: §6.9 y §8.7 con los textos del punto 3, y §16, fila CXC-8, con el resultado de `seguridad`.
- `docs/modulos/seguridad-de-archivos.md`: A2, con el caso del SVG y su paso ARC-1.
- `docs/DONDE-QUEDAMOS.md`: ARC-1 y CXC-3b-R en lo que se termina antes de la demo.

#### Revisión de CXC-8 y CXC-8c: lo programado (2026-12-23)

Hechos los puntos 1 (castigo, recuperación y aviso del reporte) a 6, con `union-c` incluido y sin migración. La cabida
(`CabidaDeMovimientosDrizzle`) evalúa solo las fechas en que cambia el saldo, con las condiciones de `saldos.sql.ts`
(punto 2 de la «segunda revisión de CXC-8»); CXC-3b-R la reutiliza. La propuesta acepta `monto` y `fecha`. Además se corrigió un fallo que la revisión no vio: la ficha del castigo fallaba al abrirse,
porque la ventana de recuperar leía el castigo antes de que llegara. No se corrió en el navegador.

#### Respuesta del representante del usuario (2026-12-23): segunda revisión de CXC-8

_Va después de «Revisión de CXC-8 y CXC-8c: lo programado». Nada se escala al dueño, que puede revisar y cambiar estas respuestas._

**Resumen de los dictámenes**

| Especialista | Dictamen |
|---|---|
| `contador-guatemala` | **Correcto con ajustes.** El efecto en el ISR depende del régimen del período del castigo, no del día en que se digita; el cambio de régimen rige desde el 1 de enero (LAT arts. 37 y 51). Evaluar solo las fechas de los movimientos da las mismas cifras, si se devuelve la **siguiente fecha de cambio**. No ve necesaria una fecha mínima de emisión; recomienda un aviso. Leyó los artículos en compilaciones privadas, no en el texto oficial |
| `seguridad` | **Recorrido día por día: confirmado, gravedad media, se corrige antes de unir** (CWE-400, CWE-1284). Pide además tope de tiempo y límite de solicitudes en la propuesta. En 20,000 casos simulados fuera de la app, «último día más uno» falló en 7,125 y «siguiente fecha de cambio» en ninguno. Sin objeción a aceptar `fecha`. No exige fecha mínima de emisión |
| `representante-del-usuario` | Conforme con ambos en los puntos 1 y 2. Cambia dos cosas de su primer dictamen: con la fecha vacía sí se muestra el aviso (el de hoy), y el punto 3 no va en CXC-3b-R |

Con estos dictámenes quedan cumplidas las confirmaciones de los especialistas para los puntos 1 y 2. Salen de leer el código; no se corrieron pruebas.

**1. Aviso de ISR al castigar (CXC-8, antes de unir).** Usa el régimen que rige en la **fecha escrita en la ventana**, igual que el registro, la ficha y el Excel.

| Caso | Qué pasa |
|---|---|
| Propuesta | `GET castigos/propuesta` acepta `fecha?` (`fechaObligatoria().optional()`; hoy si falta). Solo cambia el aviso: **no entra en el cálculo de la fecha mínima** |
| Cambia la fecha o el monto | Se pide otra vez, tras unos 400 ms sin cambios. Vale solo la última respuesta |
| Desde el cambio hasta la respuesta | Se oculta el aviso de ISR anterior y no se puede confirmar |
| La consulta falla | «No se pudo revisar el régimen de ISR para esta fecha». **Sí se puede castigar:** el servidor vuelve a comprobar la fecha y copia el régimen |
| Fecha vacía | Es hoy, como al registrar: se muestra el aviso de hoy |
| Fecha anterior a la mínima | La propuesta responde con la fecha mínima y su motivo. La ventana muestra ese error y no el aviso de ISR |
| Fecha futura | La ventana marca el error y no pide la propuesta; el servidor la rechaza igual que al registrar |
| Fecha sin régimen registrado | Texto `sin_datos`, aunque hoy sí haya régimen |
| Cargo de control | Sin cambios: sus textos no dependen del régimen de ISR |

- Los textos del punto 3 de la revisión anterior no cambian, tampoco al recuperar. El régimen lo calcula y lo copia siempre el servidor; nunca se acepta del cliente.
- El aviso no impide castigar. Al cerrar no hace falta llevar a la ficha.
- **Predeterminado:** hoy. **Configurable:** nada nuevo; el régimen ya es un dato de cada empresa, con vigencias.

**2. Cabida del monto (CXC-8, antes de unir).** `CabidaDeMovimientosDrizzle` deja de recorrer todos los días. El costo no puede depender de la antigüedad del documento.

- **Regla:** se evalúan solo las fechas en que cambia el saldo, entre el día inicial y hoy. La respuesta es la **siguiente fecha de cambio** después de la última en que el monto no cabe. Si no hay otra, es mañana, como ahora: hoy no cabe y se rechaza por saldo.
- **Ejemplo:** un cargo de Q1,000 se castiga entero el 10 de enero y se reabre el 1 de marzo. La respuesta es el 1 de marzo, no el 11 de enero.
- **Fechas de `enElCargo`:** el día de entrada (`desdeCuando`) y, de cada movimiento de los seis grupos, su alta y todas sus posibles bajas: `fecha_de_rechazo`, `fecha_de_anulacion` y el día de Guatemala de `actualizado_en` o `anulado_en`. En las retenciones, el alta es la fecha del cobro.
- **Fechas de `enElCastigo`:** la del castigo, y la `fecha` y el día de `anulado_en` de cada recuperación.
- Una fecha de más no cambia el resultado y una de menos sí: ante la duda, se incluye. La lista va en `saldos.sql.ts`, junto a las condiciones del saldo, para que quien agregue un tipo de movimiento cambie las dos.
- **Tope de tiempo:** la propuesta corre como consulta de solo lectura con los 2 s que ya existen (`UnidadDeTrabajo.consultar`, `ESPERA_POR_CONSULTA_MS`). `GuardiaDeFunciones` gana esa variante. La consulta cancelada (`57014`) sale como error esperado: «La consulta tardó demasiado. Intente de nuevo». No se pone `statement_timeout` en toda la instalación.
- **Límite de solicitudes:** 60 por minuto por usuario en `GET castigos/propuesta` (429, sin auditoría).
- **Configurable:** nada. El cálculo es exactitud del saldo, igual en todo rubro y régimen; el tope y el límite son constantes de seguridad que protegen a las demás cuentas.

**3. Antigüedad de un saldo inicial de clientes (CXC-FE).** La emisión no puede ser de más de **10 años** antes de la fecha de inicio; justo 10 años pasa.

- **De dónde sale:** el dueño puso ese tope el 2026-11-12 (`docs/PLAN.md`, «Decisiones del usuario (pendientes de U8 y CP2)», punto 1) y Cuentas por pagar ya lo cumple. Extenderlo a clientes es criterio del representante, por ser el mismo caso. `contador-guatemala` y `seguridad` no lo veían necesario; la objeción del contador (hay deudas viejas reales, justo las que se castigan) se atiende con la variable.
- **Alcance:** todos los tipos, también el saldo a favor, en el formulario y en Excel. Se revisa al cargar y al corregir; mover la fecha de inicio no invalida lo ya cargado.
- **Error:** `emision_demasiado_antigua` en `fechaEmision`, sin citar ley: «La fecha de emisión no puede ser de más de {años} años antes de la fecha de inicio: debe ser el {fecha} o posterior. Revise el año; si la deuda es más antigua, un administrador puede ampliar los años en Configuración».
- **Predeterminado:** 10. **Configurable:** `cuentas-por-cobrar.saldos_iniciales.anios_maximos`, entero de 1 a 50, por empresa e instalación. El máximo de 50 es fijo, para que un año mal escrito (0025 por 2025) nunca pase.
- En Cuentas por pagar los 10 años siguen fijos en el código. Hacerlos configurables se anota en «Después».

**4. Año improbable en Libro de ventas (CXC-FE).** Sin mínimo que bloquee: una empresa puede registrar su historia.

- Si la emisión tiene más de 4 años respecto de hoy, avisa junto a los demás avisos del documento: «Este documento tiene más de {años} años. Revise que el año esté bien escrito; si es correcto, se registra igual».
- **Predeterminado:** 4, los mismos del aviso de facturas anteriores en Libro de compras. **Configurable:** `libro-de-ventas.emision.anios_de_aviso`, entero de 1 a 50, por empresa e instalación.

**5. Pruebas obligatorias antes de unir CXC-8, con PostgreSQL real**

| # | Caso | Resultado |
|---|---|---|
| 1 | `utilidades`, y `opcional_simplificado` desde el 1 de enero; castigo formal del 31 de diciembre | Puede ser deducible |
| 2 | Las mismas vigencias; castigo del 1 de enero | Sin efecto en su régimen |
| 3 | `opcional_simplificado`, y `utilidades` desde el 1 de enero; castigo del 31 de diciembre | Sin efecto en su régimen |
| 4 | Solo `utilidades`, desde el 1 de enero; castigo del 31 de diciembre | `sin_datos` |
| 5 | En la ventana (prueba del cliente), cambiar solo la fecha; que falle la consulta; que las respuestas lleguen en desorden | El aviso cambia sin tocar el monto; no queda el de otra fecha; vale la última |
| 6 | Equivalencia con el recorrido diario, conservado solo en la prueba: cobro anulado (también el mismo día), cheque rechazado, nota quitada, retención, ajuste, castigo y recuperación, vigentes y anulados, parciales y totales, y varios movimientos en un día | La misma fecha por ambos caminos |
| 7 | Castigo del 10 de enero y reapertura del 1 de marzo | 1 de marzo |
| 8 | Emisión 0001-01-01; en `enElCastigo`, castigo muy antiguo con recuperaciones anuladas | Resultado correcto; el número de fechas evaluadas depende de los movimientos |
| 9 | Un cargo con unos 1,000 movimientos | Termina dentro de los 2 s |
| 10 | Consulta cancelada por tiempo, y solicitud 61 en un minuto | Error esperado sin texto de PostgreSQL, y 429 |

En los casos 1 a 4, la propuesta y el registro con la misma fecha dan el mismo aviso.

**6. Pasos que cambian**

| Paso | Qué se agrega |
|---|---|
| **CXC-8 / CXC-8c** | Puntos 1, 2 y 5. No dicen «hecho» hasta cumplirlos |
| **CXC-3b-R** | Nada nuevo. Reutiliza la cabida ya corregida |
| **CXC-FE** (nuevo, corto, backend y frontend; sin migración ni permisos) | Puntos 3 y 4, con pruebas de los límites justos (10 años exactos y un día más; 4 años exactos y un día más), del Excel y de otro valor configurado. **Después de la demo y antes de la primera empresa en producción:** es control de captura y no entra en la lista cerrada |
| **VCJ-11** | Ya coteja el art. 21. Dato de partida del contador: sus compilaciones coinciden en el **numeral 20**; falta el texto oficial y revisar la inconstitucionalidad 293-2013. Mientras tanto se cita sin numeral |
| **Después** | Tope configurable en los saldos iniciales de Cuentas por pagar |

**Textos por corregir**
- «Revisión de CXC-8 y CXC-8c: lo programado»: la cabida ya no «recorre día por día»; remite al punto 2.
- Tabla de rutas de CXC-8: `GET castigos/propuesta?cargoId&monto?&fecha?`, con su límite de 60 por minuto.
- §24.5: fila CXC-8 y fila nueva CXC-FE.
- Tabla de variables de configuración: las dos variables nuevas, con su paso CXC-FE.
- `docs/DONDE-QUEDAMOS.md`: CXC-FE en «Obligatorio antes del primer cliente», fuera de la lista que se cierra antes de la demo.

#### Segunda revisión de CXC-8: lo programado (2026-12-23)

Hechos los puntos 1, 2 y 5, sin migración. `GET castigos/propuesta` devuelve el aviso de ISR aparte (`avisoDeIsr`, `null`
en un cargo de control) para que la ventana lo oculte mientras pide el de otra fecha. Como la consulta de solo lectura no
puede bloquear filas, la orden `empresas.obtener_carga_inicial` acepta `sinBloqueo`; el registro la sigue pidiendo con
bloqueo. Los puntos 3 y 4 son de CXC-FE. No se corrió en el navegador.

## CXC-DG: diseño (2026-12-23)

_Diseño conjunto del dinero que se recibe **sin caja ni banco**: CXC-3e, CXC-3f, CXC-4d, CXC-4e y CXC-4g, más CXC-4f (el dueño devuelve
sin segunda persona). Nada está programado. Parte del código de `union-c` con CXC-3b-R ya unido (`e4b60279`)._

_**Corregido el 2026-12-23** con los dictámenes de `contador-guatemala`, `seguridad` y la revisión del código, y con la respuesta del
representante, copiada en el apartado 15. Si algo de los apartados 1 a 14 la contradice, manda la respuesta. Lo que no se adoptó de los
dictámenes, y por qué, está en el apartado 14._

**De dónde viene.** Hay un diseño anterior de CXC-3e, CXC-4d, CXC-4e y CXC-4g con respuesta del representante (puntos 21 a 28) que **nunca
se unió**: commit `76657a68`, rama `worktree-wf_f84e9301-b30-1`. Esta sección lo sustituye. Lo que no se contradice aquí sigue valiendo.

### 1. En corto

| Paso | Qué trae | Cuándo |
|---|---|---|
| **CXC-DG-A** | CXC-3e: el saldo único, el depósito con las ventas de contado, corregir un depósito y con qué se regresó el dinero de una venta anulada | Antes de cualquier cliente |
| **CXC-DG-B** | CXC-3f (cobro directo en «Cobrar»), la constancia para firmar (CXC-4d) y el dueño (CXC-4f) | Antes de cualquier cliente |
| **CXC-DG-C** | CXC-4g (salidas) y CXC-4e (conteo y su ajuste), en una sola página «Dinero guardado» | Antes de la primera empresa que reciba efectivo o cheques sin caja, tenga o no Bancos. Se programa enseguida después de A y B; la demo no lo espera |
| **CXC-DG-D** (nombre propuesto) | Pagar jornales con lo cobrado cuando hay Bancos | Antes del primer cliente que lo haga. Falta su diseño, con el contador |

- **Por qué A no espera:** hoy «Valores por depositar» deja fuera las ventas de contado sin caja y no se guarda con qué se devolvió el
  dinero de una venta anulada. Lo segundo no se puede reconstruir después.
- **Por qué C no puede esperar a cualquier cliente:** el conteo mensual es condición de VU-P2. Además, **con Bancos una salida no se puede anotar
  después sin más:** quien gastó Q150.00 y depositó Q850.00 de Q1,000.00 ya dejó un faltante de Q150.00; si luego anota el gasto, resta dos veces.
  Ese depósito se corrige (apartado 4); no se le agrega una salida encima.

### 2. Lo que ya está hecho y se quita

| Qué | Dónde quedó |
|---|---|
| Reporte «Cobrado sin caja ni banco» en pantalla, impresión y Excel; faltantes y sobrantes al depositar; quién autorizó y autoaprobadas; lista de ventas de contado sin caja | VCJ-7 (hecho) |
| Cheque directo rechazado en el cuadre | CXC-5 (hecho) |
| Que una devolución no sea anterior al saldo que devuelve | CXC-7 (hecho) |
| Huella y monto calculados por el servidor en las devoluciones; contraseña puesta por otro no autoriza; controles `auditada` con motivo; `cuentas-por-cobrar.configuracion` permanente; nombre del cliente copiado en el recibo | CXC-3b-R (unido) |
| Depositar el efectivo de las ventas directas (VCJ-8b) | Lo absorbe CXC-DG-A: VCJ-8b se cierra |

**Fallo de VCJ-7 que corrige A, visto al leer el código (falta probarlo).** `contadoSinCaja` descarta los pagos que ya tienen recibo con
`cobros.pago_de_venta_id = p.id`, pero un recibo `directo` nunca llena esa columna (lo prohíbe `cobros_una_referencia_de_caja`); solo lleva
`venta_id`. Un pedido sin caja con anticipo, o una venta sin caja con pago inicial y resto fiado, saldría como recibo **y** como contado sin caja.

**Se decide por pago, no por venta.** El recibo nace en la misma transacción que su pago, así que un pago ya está en un recibo si:

```sql
exists (select 1 from cuentas_por_cobrar.cobros c
  where c.empresa_id = p.empresa_id and c.venta_id = p.venta_id and c.forma = 'directo' and c.creado_en = p.creado_en)
```

Sin mirar el estado del recibo. Descartar la venta entera perdería dinero: un pedido con anticipo en cheque que se rechaza y se paga en efectivo al
entregar conserva el recibo rechazado, pero ese efectivo solo está en `pagos_de_venta`. La misma condición rige `venta` y `venta_anulada`.

### 3. Una sola pieza para el saldo

**El saldo no se guarda: se suma.** Cada hecho deja un renglón con signo en su fecha, y su reversa otro en la fecha de la reversa. No hay
tabla de saldo que se pueda desincronizar. Un renglón es `(fecha, concepto, medio, monto)`, con `medio` = `efectivo` o `cheque`.

| Concepto | Signo y fecha | Sale de |
|---|---|---|
| `recibo` | + en `cobros.fecha` | `cobros` con `forma = 'directo'` y medio efectivo o cheque |
| `recibo_anulado` | − en `fecha_de_anulacion` o `fecha_de_rechazo` | El mismo recibo. Baja el medio que diga `devuelto_con` (apartado 5); si es nulo, el medio con que entró |
| `venta` | + en el día del dinero | `pagos_de_venta` de caja `directa` **sin** recibo directo propio (apartado 2) |
| `venta_anulada` | − en `ventas.fecha_de_anulacion` | El mismo pago, según `devuelto_con` |
| `devolucion` / `devolucion_anulada` | − en su fecha, + en el día de su anulación (hora de Guatemala) | `devoluciones` con medio `efectivo` |
| `deposito` / `deposito_anulado` | − en su fecha, + en `fecha_de_reversa` (apartado 4) | `depositos_de_efectivo.total_de_recibos` |
| `salida` / `salida_anulada` | − en su fecha, + en su anulación | `salidas_de_valores` (paso C) |
| `ajuste` / `ajuste_anulado` | ± en la fecha de su conteo; al revés en su anulación | `ajustes_de_conteo` (paso C) |

- **Día del dinero:** la definición de VCJ-7 (`DIA_DEL_DINERO`). El total sale de una función SQL y el detalle, de TypeScript, así que habrá **dos copias**
  de esa regla y de «sin recibo». Una prueba compara, para quien ve toda la caja directa, la suma del detalle con la función en cada fecha y medio.
- **Medios de una venta:** `es_efectivo` cuenta como efectivo; `clave_de_sistema = 'cheque'`, como cheque; lo demás no es dinero guardado.
- **Saldo al corte F** = suma de los renglones con `fecha <= F`. **Cuadre de un período** = saldo del día anterior + renglones por concepto = saldo final.
  Cierra siempre y no hace falta `diferenciaPorRevisar`. Un hecho y su reversa el mismo día suman cero.
- **Un corte pasado no cambia al anular hoy**, porque la reversa cae hoy. Sí cambia si se registra hoy algo **con fecha anterior** (depósito, devolución o
  salida), si se corrige un depósito o si Bancos fecha el inverso atrás. El reporte lista aparte «Registrado después del corte con fecha anterior».
- **Un cheque rechazado que ya había salido** (paso C) no resta otra vez.
- **Una devolución que salga de un turno** (pendiente en CXC-3b-R2) resta en la caja, no aquí: la condición será «sin turno».
- **No entra:** un documento anotado a mano en Libro de ventas como `valores_por_depositar`. Contabilidad sí lo cargará a esa cuenta: el reporte lleva una nota y,
  desde VCJ-12, una línea de conciliación contra el mayor.

**Dónde vive.** `infraestructura/persistencia/dinero-guardado.sql.ts` arma la unión de renglones, y `dinero-guardado.drizzle.ts` cumple el puerto `DineroGuardado`
(`aplicacion/puertos/puerto-del-dinero-guardado.ts`):

```ts
interface DineroGuardado {
  /** Un solo hecho que baja el saldo a la vez por empresa. Va antes que leerlo. */
  bloquear(empresaId: string): Promise<void>;
  saldosAl(fecha: string): Promise<{ efectivoCentavos: number; chequesCentavos: number }>;
  porConcepto(rango: { desde: string; hasta: string }): Promise<RenglonPorConcepto[]>;
  /** El menor saldo de efectivo entre la fecha y hoy; puede ser negativo. */
  disponibleDesde(fecha: string, hoy: string): Promise<number>;
  /** Efectivo guardado al día menos el neto de los recibos en efectivo pendientes ese mismo día. */
  restoAl(fecha: string): Promise<number>;
  /** El menor saldo de efectivo de los 30 días que terminan en el corte. */
  minimoDe30Dias(corte: string): Promise<number>;
}
```

- La usan el reporte de directos, «Efectivo sin depositar», el depósito, las salidas y el conteo. Se borran `saldosAl`, `devolucionesDelRango`, `cuentaConSuRecibo` y
  `movimientosDelRango` de las consultas de hoy. `efectivo-por-depositar.sql.ts` queda solo para el neto de **cada recibo** (`quedaPorDepositar`), con versión a una fecha.

**El candado.** `bloquear` usa `pg_advisory_xact_lock` con la llave `cuentas-por-cobrar.dinero-guardado:<empresa>`. La base usa Read Committed: solo sirve si lo toma
**todo lo que baja el saldo**, y si el saldo se lee ya con el candado puesto.

| Lo toman | Desde |
|---|---|
| Depositar, anular y corregir un depósito; anular una venta directa; anular o rechazar un recibo directo; registrar o anular una devolución en efectivo sin turno | A |
| Dar, anular y verificar una salida; contar; ajustar y anular un ajuste | C |

- **Orden único:** candado de funciones, dinero guardado, venta, recibos, cargos, turno. En `AnularVenta` va **antes** de `bloquearParaAnular`: la clase de caja de la venta
  no cambia y se lee sin candado para saber si hace falta. Lo mismo la forma del recibo.
- Cobrar y vender no lo toman: solo suben el saldo.

**Ventas que el usuario no ve.** `pagos_de_venta` tiene alcance por caja y un saldo parcial sería falso. La parte de ventas sale de una función `security definer`:

```sql
cuentas_por_cobrar.ventas_del_dinero_guardado(p_desde date, p_hasta date)
  returns table (fecha date, concepto text, medio text, monto numeric)
```

- Devuelve sumas por día, concepto y medio: sin cliente, número de venta ni vendedor. `p_desde` nulo significa «desde siempre»; `p_hasta` es obligatorio.
- `STABLE`, `search_path = pg_catalog, pg_temp`, `row_security = off`. La empresa sale de `app.empresa_id` y se filtra en cada unión **y también en el `exists` de recibos**. Sin la
  variable, o con otra empresa, responde vacío.
- `revoke all … from public` y `grant execute … to arrancar_app` en la misma migración, y su firma en `core/base-datos/ejecucion-de-funciones.ts`.
- **La función no conoce permisos: los cuida cada ruta.** Quien solo tiene `cobros.depositar-efectivo` recibe **un único número** (apartado 4), sin días, conceptos ni medios. El
  desglose y los saldos exigen `reportes-de-cartera.ver`. Quien solo cuenta no recibe ninguno. Residuo aceptado por `seguridad`: cambiando la fecha se puede deducir la venta de un día.
- El **detalle** de las ventas (lista de VCJ-7) sigue por RLS y con su aviso PARCIAL. El **total** deja de ser parcial.

### 4. Depositar (CXC-3e)

**Se depositan los recibos marcados más «Ventas de contado y otros movimientos», en un solo monto.** Cambia D-1, que lo hacía por día.

- `resto(F)` = efectivo guardado al día F − neto de los recibos en efectivo **pendientes ese mismo día F**. Reúne ventas de contado menos lo devuelto y, con el paso C, lo
  gastado. Puede ser negativo.
- `total_de_recibos` = recibos marcados + `monto_sin_recibo`. La ventana propone el tope completo y deja bajarlo.

**Reglas, en el dominio (`deposito-de-efectivo.ts`):**

1. Hace falta al menos un recibo o un `monto_sin_recibo` distinto de cero, y `total_de_recibos > 0`.
2. **Tope de `monto_sin_recibo`:** el menor entre `resto(fecha)`, `resto(hoy)` y `disponibleDesde(fecha, hoy)`, y nunca menos de cero. Mirar solo la fecha dejaría llevarse el
   dinero de un recibo pendiente. Mensaje: «Con fecha 14/12/2026 puede depositar hasta Q400.00 de ventas de contado y otros movimientos».
3. **Si `resto(fecha)` es negativo**, `monto_sin_recibo` puede ir de ese resto a cero: así se deposita solo lo que hay. Más abajo se rechaza, porque escondería un faltante.
4. **Los recibos marcados siempre se pueden depositar.** Si el total pasa de `disponibleDesde(fecha, hoy)`, se guarda la diferencia (`exceso_sobre_lo_guardado`), se pide el motivo y sale
   en el reporte: «Se depositó Q300.00 más de lo que había guardado». El servidor mide esto siempre; nunca se omite.
5. La diferencia sigue como hoy: depositado − total, con motivo si no es cero, sin otra persona. El dinero guardado baja por el **total**, no por lo depositado: el faltante sale en su
   sección y no se queda flotando.
6. El depósito guarda `habia_sin_recibo` (el resto de su fecha). Lo que se dejó es `habia_sin_recibo − monto_sin_recibo`: se calcula, no se repite en otra columna.
7. **Funciones:** el requisito de `DepositarEfectivo` pasa de `requiere('cartera')` a `segunLaOperacion`: pide Cartera solo si lleva recibos. El de `AnularDepositoDeEfectivo`, a
   `segunLaOperacion` sin exigir ninguna, y conserva el candado de funciones. Corregir sigue la regla de depositar.
8. Los permisos no cambian: `cobros.depositar-efectivo` y `cobros.anular-deposito-de-efectivo`. Corregir pide los dos.

**El número único** que recibe la ventana: el tope de la regla 2 o, si el resto de la fecha es negativo, ese resto.

**El saldo puede quedar negativo** si se devuelve efectivo que ya se había depositado, porque salió de otro lado. La devolución no se detiene; el reporte dice «Se devolvió Q x más de lo que
había guardado».

**La fecha de la reversa la dice Bancos.** Con `bancos.anulaciones.misma_fecha` encendida y el mes sin conciliar, Bancos pone el inverso en la fecha del original aunque se le pida hoy
(`anular-movimiento.ts`, `fechaDelInverso`). Si aquí se guardara hoy, entre las dos fechas el dinero no estaría ni guardado ni en el banco. Cambios en `bancos.anular_movimiento_de_origen`,
que solo agregan:

| Parte | Campo | Para qué |
|---|---|---|
| Respuesta | `fecha: string` | La fecha real del inverso (o la del original si se anuló sin inverso). Se guarda en `depositos_de_efectivo.fecha_de_reversa` |
| Datos | `fechaExacta?: true` | Solo al corregir: Bancos usa la `fecha` pedida o rechaza, sin aplicar `misma_fecha`. Sin él, todo sigue igual para los demás módulos |

**Corregir un depósito («Corregir depósito», en su ficha).** Una sola operación y una sola transacción: revierte el anterior en los dos lados, registra el nuevo y lo liga con
`reemplaza_a_id`. Pide motivo. Como la reversa ya está escrita al medir el nuevo, las reglas 2 a 4 **ya lo calculan sin el depósito que se reemplaza**.

| Caso | Fecha de la reversa y del nuevo | Otra persona |
|---|---|---|
| Misma fecha y mismo total; mes sin conciliar ni cerrar | La reversa, la original. El nuevo, la misma | No |
| Cambia la fecha o el total; mes sin conciliar ni cerrar y sin conteo posterior | La reversa, la original. El nuevo, la suya | Sí, acción `corregir_deposito`. La única persona del negocio se autoaprueba y queda marcada |
| Mes conciliado o cerrado, o cambia la fecha o el total con un conteo posterior | Hoy las dos. El motivo dice la fecha real | No |

- **Conciliado:** pregunta nueva `bancos.conciliada_hasta` (`{ cuentaBancariaId }` → `{ conciliadaHasta: string | null }`). **Cerrado:** la que ya existe, `contabilidad.estado_de_la_fecha`; sin Contabilidad,
  abierto. Se miran la cuenta y la fecha del anterior **y** las del nuevo.
- **Conteo posterior:** uno con fecha igual o posterior a la menor de las dos fechas. En A todavía no hay conteos: el puerto responde «no» y C lo llena.
- **Precisión a la regla 2.** Ese dinero ya había salido, así que en una corrección `resto(hoy)` y `disponibleDesde` no bajan de lo que llevaba el anterior:
  - Si la fecha nueva no es anterior, `monto_sin_recibo` siempre puede llegar al del anterior: ningún saldo baja.
  - Si es anterior, el tope es `min(resto(fecha), max(monto_sin_recibo del anterior, min(resto(hoy), disponibleDesde(fecha, hoy))))`.
  - Sin esto, corregir el depósito del 15/12 el 10/01 se rechazaría por la devolución del 08/01, que no tiene que ver.
- El anterior se bloquea (`for update`) y debe estar vigente, ser de la empresa y no haberse reemplazado. La huella de la autorización: versión, acción, depósito anterior, cuenta, fecha, recibos
  ordenados, `monto_sin_recibo`, depositado y motivo.
- El reporte lista toda corrección con el valor anterior y el nuevo.
- **Un depósito ya anulado suelto no se corrige:** se registra uno nuevo con las reglas normales. La pantalla, al anular, ofrece antes «Corregir depósito».

**Reportes**

- «Valores por depositar» suma recibos y ventas, con efectivo y cheques separados.
- «Efectivo sin depositar» agrega el renglón «Ventas de contado y otros movimientos» con su antigüedad **estimada**: el resto se reparte entre las ventas más nuevas. Un resto negativo va en su
  renglón, sin tramo.
- «Lo que no ha salido en los últimos 30 días»: el saldo mínimo de ese plazo. La antigüedad estimada siempre parece reciente; este dato muestra el dinero que nunca se deposita.
- **Faltantes y sobrantes al depositar**, con el mismo criterio de fechas que el saldo: el depósito cuenta en su período y su reversa, en el suyo. Hoy `diferenciasAlDepositar` solo mira los vigentes, y el
  faltante de diciembre desaparece al anular en enero. El cuadre muestra siempre: salió Q1,100.00 = depositado Q1,095.00 + faltante Q5.00. Se suman por persona al corte pedido.
- «Ventas de contado anuladas»: todas las del período, también las hechas y anuladas el mismo día, con medio, `devuelto_con`, quién vendió, anuló y autorizó.
- Sin C: «Aquí no se resta lo que ya llevó al banco o gastó: todavía no hay dónde anotarlo».
- `reportes-de-cartera.exportar` y la impresión no cambian; el Excel suma las mismas filas.

**Eventos.** El depósito, su anulación y su corrección publican total, depositado, diferencia, `montoSinRecibo`, cuenta, movimiento y fecha de reversa. Hoy el depósito no genera partida y nadie los escucha:
los usará VCJ-12.

### 5. Anular una venta sin caja: con qué se regresó

| `devuelto_con` | En pantalla | Qué baja |
|---|---|---|
| `efectivo` | Efectivo | El efectivo |
| `mismo_cheque` | Su mismo cheque | Los cheques. Solo si entró con cheque |
| `transferencia`, `tarjeta`, `cheque_de_la_empresa`, `otro` | Con ese nombre | Nada. Referencia obligatoria. Solo sin Bancos |
| `no_se_cobro` | No se cobró | El medio con que se registró |

- **Se contesta por pago.** Los de efectivo se agrupan en pantalla; los cheques van **uno por uno**, con número y banco. El servidor escribe `pagos_de_venta.devuelto_con` y, si el pago tiene recibo directo,
  `cobros.devuelto_con` en el de la misma transacción con igual medio, monto, referencia y banco (dos iguales son intercambiables).
- La pantalla propone lo mismo con que entró y el nombre del cliente. `recibio` es obligatorio, salvo si todo es `no_se_cobro`.
- Un pago cuyo cheque se rechazó no se pregunta ni pierde vigencia: nunca entró (`conChequeRechazado`).
- **Con Bancos** se admiten `efectivo`, `mismo_cheque` y `no_se_cobro`. Devolver con cheque o nota de débito de Bancos es un paso aparte, obligatorio antes de la primera empresa con Bancos que venda de contado sin
  caja. Mientras, el error `devolucion_por_banco_no_disponible` dice: «Todavía no se puede anotar aquí un dinero devuelto por el banco». No sugiere anotar «efectivo».

**«No se cobró»**

- Quien vendió o cobró no la autoriza si hay otra persona con el permiso (va en `vetados` de la regla). El motivo es obligatorio.
- Antes de la contraseña, la ventana dice: «Se declara que este dinero nunca entró», con el monto. Si el efectivo guardado no alcanza para esa parte, agrega: «Quizá ya se depositó».
- El reporte da cantidad y total por vendedor y por quien autorizó, con las autoaprobadas aparte.

**«Su mismo cheque».** Hasta que exista C, el reporte dice que el sistema no puede comprobar si el cheque seguía guardado. Con C, se rechaza si ese cheque ya salió.

**Autorización: una sola por anulación.**

- La acción es `anular_venta`. Si al menos una parte sale con otro medio, gana `devolver_otro_medio` para toda la anulación; `no_se_cobro` no es otro medio.
- `devolver_otro_medio` pasa de `regla(...)` a `anulacion(...)`, para que al autoaprobarla responda `autoanulacion_no_permitida`. Las dos piden `ventas.anular-turno-cerrado` cuando la venta es de otro día:
  se amplían `reglaDeLaSolicitud` y `autorizarAnulacion`.
- **La huella la calcula el servidor:** versión, acción, caja, venta, total, partes (pago, monto, `devuelto_con`, referencia), quién recibe, motivo, destino de la mercadería con su causa, y si es de otro día. Hoy
  `hashDeAutorizacionDeVenta` lleva la caja, el monto y la merma: no se pierden. La solicitud manda los datos y el servidor saca `delPasado`, el monto y la acción.
- Quien autoriza ve esos datos antes de escribir su contraseña. Al usarla se revisan otra vez el permiso y la autoaprobación.

**Eventos y auditoría.** `VentaAnulada` lleva `devueltoCon` en cada pago sin recibo, y `CobroAnulado`, el suyo (nulo: volvió como entró). Van en los contratos del core como campos opcionales, **sin el nombre de
quien recibió**. La auditoría de la anulación guarda las partes, quién recibió, quién autorizó y si fue autoaprobada.

**«Es efectivo» no cambia** después de crear el medio. Lo cuidan `MedioDePago.cambiarDatos` y un disparador. Mensaje: «Un medio de pago no cambia si es efectivo: inactívelo y cree otro».

Contrato: `devolucion: { recibio?, partes: [{ pagoId, devueltoCon, referencia? }] }`. Con una caja de turnos sigue la forma actual.

### 6. Cobro directo en «Cobrar» (CXC-3f)

Hoy «sin caja ni banco» nunca aparece: `formas-del-cobro.ts` exige `hayAutorizacionDeCaja` y nadie lo pasa.

1. **Sin ruta nueva.** Se quita `hayAutorizacionDeCaja` y `formas-del-cobro.ts` repite la regla corta de `mediosDelDirecto`, que solo depende de si la caja está encendida y Bancos activo; la sesión ya trae las dos. La usan
   la pantalla **y el menú** (`cobros-del-modulo.ts`): si no, «Cobrar» seguiría oculto en la empresa sin Bancos ni Libro de ventas. El servidor valida siempre.
2. La solicitud de autorización lleva `cobroDirecto: { clienteId, monto, medio, fecha, referencia, bancoDelCheque, documentos }`; el servidor calcula monto y huella con `hashDelCobroDirecto`, que suma la
   referencia, el banco del cheque y los documentos con su monto, ordenados. Se deja de aceptar la huella del navegador para esa acción.
3. **Clave de idempotencia**, como en `ventas`: la genera la pantalla al abrir y no cambia al reintentar. Con la misma clave y el mismo contenido, el servidor responde el recibo ya creado; con otro contenido, error. Sin
   ella, una respuesta perdida crearía dos recibos. La autorización no entra en la huella del contenido.
4. Si el servidor responde que falta autorización, no guardó nada: la ventana la pide ahí mismo (`conAutorizacion`) y reenvía el mismo cobro con su clave, sin perder lo escrito.
5. Sin permiso, la opción se ve apagada: «Su usuario no puede anotar cobros sin caja ni banco».
6. El reporte marca varios cobros directos del mismo cliente y día que juntos pasan del tope. No se bloquean.

### 7. Constancia de devolución (CXC-4d)

- Hoja imprimible desde la ficha de la devolución: empresa, número, fecha, monto en números y letras, medio y referencia, de qué recibos sale, motivo, quién entregó, quién autorizó y quién recibe. **En blanco, para llenar
  a mano:** «En calidad de», «Autorización con que recibe», DPI, firma, huella y testigo.
- Dice «Constancia de control interno. No es factura ni nota de crédito». Siempre firma **una persona**; si el cliente es una empresa, la hoja pide en calidad de qué recibe.
- `devoluciones` copia `nombre_del_cliente` y `registrada_por_nombre`, este último **siempre del usuario de la sesión**. Si el dinero lo entregó otra persona, se escribe en `entregado_por` y salen los dos.
- La ve quien tenga `cobros.ver`, como la ficha. «Reimpresión» y «ANULADA» las decide **el servidor**. Responde con `Cache-Control: private, no-store`.
- **Marca «Hoja firmada archivada»**, con quién y cuándo, para quien tenga `devoluciones.crear`. El reporte lista las que no la tienen, con las del dueño aparte. Avisa y no bloquea. Quitarla deja rastro.
- No se guardan el DPI ni la foto. La foto vuelve a estudiarse si un empleado puede autoaprobarse una devolución o si un cliente la pide.

### 8. El dueño devuelve sin segunda persona (CXC-4f)

**Respuesta del dueño:** «si es el dueño puede hacerlo sin problema»; un empleado solo, no. El sistema no distingue al dueño: el rol Propietario del alta no lo prueba, porque se puede dar a otros.

| Opción | A favor | En contra |
|---|---|---|
| Rol con acceso total | Ya existe | Un empleado de confianza también puede tenerlo; y «nada depende del tipo de rol» |
| Permiso «devolver sin otra persona» | Simple | Quien administra roles se lo puede dar a sí mismo |
| Columna en `core.empresa_usuarios` | Sin tabla nueva | Esas filas se borran y se vuelven a crear al editar accesos, y no admiten `update` |
| **Tabla propia que solo escribe soporte (elegida)** | Nadie se nombra a sí mismo; queda quién, cuándo y por qué | Hay que pedírselo a soporte |

`core.duenos_de_empresas` (migración de core `0044`):

| Columna | Tipo | Nula |
|---|---|---|
| `id` | `uuid`, llave | no |
| `empresa_id` | `uuid` → `core.empresas` | no |
| `usuario_id` | `uuid` → `core.usuarios` | no |
| `motivo` | `text`, 5 a 300: quién lo pidió y con qué se comprobó (patente de comercio o nombramiento del representante legal) | no |
| `designado_por`, `designado_en` | `uuid` → `core.usuarios`, `timestamptz` | no |
| `retirado_por`, `retirado_en`, `motivo_de_retiro` | `uuid`, `timestamptz`, `text` | sí; las tres juntas o ninguna |

- Único parcial `(empresa_id, usuario_id) where retirado_en is null`; índice en `usuario_id`. Puede haber varios dueños.
- **RLS.** Leer: la empresa activa **o** `core.transaccion_de_superacceso()`; si no, Soporte no vería la fila que acaba de crear. Insertar y actualizar: solo superacceso.
- **Privilegios:** sin `delete`; solo se actualizan las tres de retiro.
- **Disparador** (`before insert or update`): fija `designado_por` y `retirado_por` con el usuario de la transacción, exige que el nombrado no sea superacceso y trabaje en la empresa (`core.empresa_usuarios`), y solo deja
  pasar el retiro de nulo a valor. En la siembra no hay usuario de la transacción: usa el que se le pasa, el de soporte.
- **Auditoría** `core.duenos-de-empresas`, permanente. El caso de uso abre su unidad de trabajo con **la empresa que se administra** como activa, para que la entrada quede en ella.
- Se administra en Soporte → la cuenta → la empresa (`soloSuperacceso`). La configuración de la empresa muestra los dueños vigentes sin poder editarlos.
- **En el alta de la cuenta**, soporte contesta «¿Esta persona es el dueño o representante legal?», sin respuesta por omisión. Si es sí, `DarDeAltaCuenta` lo nombra en la primera empresa en la misma transacción, después de
  darle acceso. La demo lo siembra. **En otra empresa de la cuenta** se nombra aparte.

**Su contraseña solo la restablece soporte, con motivo.** Hoy quien administra puede ponerle una contraseña, entrar como él y cambiarla: `usaContrasenaPuestaPorOtro` solo mira el último cambio.

- `CambiarContrasena` rechaza (`contrasena_de_dueno_solo_soporte`) si el usuario es dueño vigente **de cualquier empresa** y quien la cambia no es él ni soporte. Esa pregunta cruza empresas, así que sale de
  `core.es_dueno_vigente(p_usuario_id uuid) returns boolean`: `security definer`, solo sí o no, declarada en `ejecucion-de-funciones.ts`.
- La excepción vale desde que **él mismo** cambia su contraseña después de ser nombrado: el último `cambiar_contrasena` de la auditoría es suyo y posterior a `designado_en`. Si ese rastro no se ve (se depuró o se hizo desde otra
  cuenta), se le pide otra persona: falla del lado seguro.
- No hay bloqueo de 30 días: el dueño quitó ese plazo (§24.10-Z.2). La misma debilidad en las demás segundas personas pasa a SOP-1.

**Qué cambia.** Solo `devolver_saldo_directo`, dinero recibido sin caja ni banco:

- **Escribe otra vez su contraseña**, con una autorización de un solo uso (`autoaprobada`) ligada a la huella de la devolución y con el límite de intentos que ya tienen las autorizaciones. Una sesión abierta no basta.
- **Solo con fecha de hoy.** Con fecha anterior: «Regístrela con fecha de hoy y escriba en el motivo qué día entregó el dinero, o pida a otra persona que la autorice».
- Se comprueba **dentro de la transacción** de la devolución: dueño vigente, usuario activo y con acceso a la empresa. La fila se bloquea para que un retiro simultáneo no se cruce. `for share` aplica también la política de
  `update`, que solo admite a soporte, así que lo hace una función: `core.dueno_vigente_de_la_transaccion() returns timestamptz` (`security definer`, sin parámetros: usa la empresa y el usuario de la transacción; responde
  `designado_en` o nulo).
- La devolución guarda `la_hizo_el_dueno = true`. Sale en la ficha, la constancia y el reporte («Devoluciones hechas por el dueño sin otra persona»: cantidad y total).
- La aprobación de Bancos (`devolver_con_aprobacion`), los retiros, los gastos y los cobros sobre el tope siguen igual. El dueño también puede autorizar a un empleado, como hoy.

El core lo ofrece como puerto `DuenosDeEmpresas` en `core/autorizacion`; Ventas y cobros solo pregunta.

### 9. Dinero guardado: salidas, conteo y ajuste (CXC-4g y CXC-4e; paso C)

_El contador y `seguridad` revisan este apartado antes de programar._

Página «Dinero guardado» en la sección de operación: «Dar salida», «Contar» y los movimientos. El saldo, los cheques esperados y los totales **solo salen, también en la API, con `reportes-de-cartera.ver`**. Sin Excel
propio (operación); los reportes sí imprimen y exportan.

**Salidas**

| Destino | Otra persona | Qué pide |
|---|---|---|
| `banco` | No al registrar; queda «por verificar» | Banco, cuenta y boleta |
| `gasto` | Según `movimientos.tope_de_gasto` (acción `gasto`) | Concepto (`conceptos_de_caja` de gasto), tipo y número de comprobante |
| `pago_registrado` | Igual que `gasto` | El pago o documento, elegido de una lista |
| `dueno` | Siempre (acción `retiro`) | A quién y motivo. Nunca es gasto |
| `fondo_de_caja` | Siempre (acción `retiro`) | La caja de turnos que lo recibe. Nunca es ingreso. La entrada en la caja se anota allí; ligarlas solas puede esperar |
| `otro` | Siempre (acción `retiro`) | A quién y motivo |

- Una salida lleva efectivo, cheques o las dos cosas: así una boleta ampara el efectivo y varios cheques. El efectivo no pasa de `disponibleDesde(fecha, hoy)`; cada cheque sale entero y una sola vez.
- La huella: versión, acción, fecha, destino con sus datos, efectivo, cheques, monto, a quién y motivo. La única persona del negocio se autoaprueba y queda marcada, con el bloqueo de 30 días de VU-P8.
- **Tope de gasto por día:** suma lo que **la persona** sacó ese día en `gasto` y `pago_registrado`, con el candado puesto. Si no, Q900.00 pasan como tres de Q300.00. Hoy `movimientos.tope_de_gasto` se declara con
  `requiereModulo: 'bancos'`: hay que quitarlo, porque estas salidas existen sin Bancos.
- Se anula con motivo y permiso propio; no se edita. Si pidió otra persona, anularla también (acción `anular_salida`). Un recibo o venta cuyo cheque salió no se anula sin anular antes la salida.
- La pantalla avisa: «Si le devuelve dinero a un cliente, use Devolver».
- **Lo gastado baja el resto** y por eso el siguiente depósito no sale como faltante.

**Llevar al banco**

- Una boleta repetida en otra salida vigente de la misma cuenta se rechaza.
- «Por verificar» hasta que **alguien distinto de quien la registró** la compare con el estado de cuenta. La única persona del negocio la verifica y queda marcada. No bloquea. El reporte da cantidad, total y antigüedad, con quién
  la anotó y su boleta.
- **Con Bancos** solo se ofrece para dinero llevado **antes** del inicio de la cuenta bancaria elegida: ese depósito ya está en su saldo inicial y «Depositar» lo sumaría otra vez. Al encender Bancos se pide un conteo (avisa, no bloquea).

**Gasto**

- «¿Tiene factura?» Con factura y Libro de compras activo, se registra allí y se paga como `pago_registrado`; la salida a `gasto` se rechaza. Sin ese módulo, se anota aquí con los datos de la factura.
- Sin documento, se guarda y avisa que puede no ser deducible.
- Desde el monto que la ley pide pagar por banco, avisa. Ya hay una variable de instalación, `libro-de-compras.bancarizacion.umbral`: se reutiliza y no se crea otra cifra. **No tiene vigencia**, que el representante pide (apartado 14).

**«Pagué algo que ya está anotado» (`pago_registrado`)**

- Solo admite pagos de Planilla con forma `efectivo_sin_banco` y documentos de Libro de compras cuyo destino no los paga: `procesado_en_destino_en` nulo y el módulo de destino apagado. Se rechazan los de Cuentas por pagar, Caja chica y
  Cuentas por liquidar activos, y todo pago con movimiento o retiro bancario: esos ya sacan el dinero en otro lado.
- La suma de las salidas vigentes de un pago o documento no pasa de su monto. El candado del dinero guardado ya las ordena.
- La lista la da cada módulo por el mediador (`planilla.pagos_en_efectivo_sin_banco` y `libro-de-compras.documentos_sin_pagador`): número, fecha y pendiente, sin nombres de personas en Planilla. Así cada uno aplica su alcance.
- **Anular el pago o el documento exige anular antes la salida.** Libro de compras ya avisa con `documento_por_anular`; Planilla necesita el aviso nuevo `planilla.pago_por_anular`. Una factura anulada por el emisor no se puede vetar: la
  salida queda y el reporte la marca.
- No es gasto nuevo: solo mueve entre cuentas.
- **Con Bancos activo no hay cómo pagar jornales con lo cobrado:** Planilla rechaza `efectivo_sin_banco`. La pantalla lo dice y no pide anotar un depósito y un retiro que no ocurrieron. Lo resuelve CXC-DG-D.

**Conteo**

- Se escriben el efectivo y los cheques uno por uno (número, banco y monto); la pantalla **nunca** muestra lo esperado antes de guardar. Fecha de hoy. No se edita ni se anula: se cuenta de nuevo.
- El servidor guarda lo esperado, la diferencia y si quien contó **podía ver lo esperado por otro lado** (`podia_ver_lo_esperado`: tiene `reportes-de-cartera.ver`, `cobros.depositar-efectivo` o `salidas-de-valores.crear`). La respuesta a
  quien no puede ver el saldo es igual cuadre o no.
- **Rige el último, pero todos quedan visibles**, con hora, persona y diferencia. Se avisa si uno nuevo cambia una diferencia anterior.
- **Motivo:** solo si la diferencia cambió frente a la del conteo anterior, que se muestra a su lado y se calcula, sin columna. Si hay otra persona con `reportes-de-cartera.ver`, no lo escribe quien contó. Se escribe una vez.
- Hasta el día 15 cierra el mes anterior: el 08/01/2027 cierra diciembre. El reporte muestra el saldo al 31/12 y lo que entró y salió hasta el día del conteo. Si falta el del mes, solo avisa.

**Ajuste de conteo.** Sin él, una pérdida de Q10.00 sale en cada conteo y otra vez al depositar.

- Tipos: `faltante`, `sobrante` y `saldo_inicial` (dinero que la empresa ya tenía al empezar: no es ingreso; solo antes de cualquier otro ajuste). Lleva motivo y otra persona (acción `ajustar_conteo`); la única del negocio se autoaprueba
  y queda marcada.
- El efectivo se asienta **por la diferencia exacta** del conteo y una sola vez. Los cheques, uno por uno. Lleva la fecha del conteo.
- Solo se ajusta el **último** conteo, y si después no se registró un depósito con diferencia: ese faltante ya se asentó. En ese caso pide contar de nuevo. Así lo asienta el ajuste o el depósito, nunca los dos.
- Se anula con motivo y otra persona. Un faltante no se descuenta solo del salario de nadie.

**Contabilidad (VCJ-12).** Nada de esto crea movimientos ni asientos; los eventos de la salida y del ajuste llevan total, destino, documento y tipo.

| Hecho | Debe | Haber |
|---|---|---|
| Cobrar | Valores por depositar | Clientes o Ventas |
| Depositar | Bancos (depositado) y Faltantes | Valores por depositar (total). Un sobrante va al Haber |
| Pago de Planilla sin banco | Caja general de planilla | Valores por depositar |
| Compra sin destino | Documentos por asignar | Valores por depositar |
| Al dueño | Retiro de capital (negocio individual) o cuenta por cobrar al socio (sociedad). Un reparto de utilidades lo define el contador | Valores por depositar |
| Fondo de caja | Caja | Valores por depositar |
| Saldo inicial | Valores por depositar | Apertura, sin duplicar la Caja que ya venga en esa partida |

### 10. Datos y migraciones

Ventas y cobros termina en `0031`: **la siguiente es `0032`**. Core termina en `0043`; la siguiente es `0044`. El número final lo da el orden de unión; CXC-3f puede entrar antes que A.

**`0032_cxc_dg_a_con_que_se_regreso`** (generada, con el relleno puesto a mano antes del check). Va en el mismo commit que el código que escribe la columna: si el check entrara antes, anular una venta sin caja fallaría.

| Tabla | Columna | Tipo | Restricción |
|---|---|---|---|
| `pagos_de_venta` | `devuelto_con` | `text`, nula | Uno de los siete valores. Check: en caja `directa`, `not vigente` si y solo si `devuelto_con is not null`; fuera de ella, nula. Que `mismo_cheque` sea de un cheque y la referencia lo valida el dominio |
| `cobros` | `devuelto_con` | `text`, nula | Uno de los siete. Solo con `forma = 'directo'` y `estado = 'anulado'`. Nula: volvió como entró |
| `autorizaciones_de_caja` | `accion` | — | El check suma `corregir_deposito` |

- **Datos existentes:** `pagos_de_venta` de caja directa con `vigente = false`: `efectivo` si el medio es efectivo, `mismo_cheque` si es cheque, `otro` en lo demás, porque no se sabe con qué se devolvió. Corre como el dueño de la base,
  sin RLS (las tablas usan `enable`, no `force`).
- Hoy solo `anularPagos` quita la vigencia de un pago; por eso el check no choca con otro caso. `referencia_de_devolucion` y `recibio_la_devolucion` ya existen y se siguen usando.

**`0033_cxc_dg_a_deposito`** (generada, con relleno). `depositos_de_efectivo` suma:

| Columna | Tipo | Restricción |
|---|---|---|
| `monto_sin_recibo` | `numeric(14,2)`, no nula, `0` | — |
| `habia_sin_recibo` | `numeric(14,2)`, nula | Nula en los depósitos anteriores a este paso |
| `exceso_sobre_lo_guardado` | `numeric(14,2)`, no nula, `0` | `>= 0` |
| `motivo_de_exceso` | `text`, nula, hasta 300 | Obligatorio si y solo si el exceso es mayor que cero |
| `fecha_de_reversa` | `date`, nula | Si y solo si está anulado; no anterior a `fecha` |
| `reemplaza_a_id` | `uuid`, nula | Llave `(reemplaza_a_id, empresa_id)` a la misma tabla; distinta de `id`; único parcial donde no es nula |
| `motivo_de_correccion` | `text`, nula, hasta 300 | Obligatorio si y solo si reemplaza a otro |
| `autorizacion_id` | `uuid`, nula | Llave con `empresa_id`; índice parcial; solo si reemplaza a otro |

- **Datos existentes:** `fecha_de_reversa` de los anulados = la fecha del inverso en `bancos.movimientos`; si no hay, `fecha_de_anulacion`. Lo demás, sus valores por omisión.
- `depositos_de_efectivo_montos_positivos` y `…_diferencia_cuadra` no cambian. En una corrección, el motivo del exceso puede ser el mismo de la corrección.

**`0034_cxc_dg_a_funciones`** (`--custom`): `ventas_del_dinero_guardado`; disparador en `medios_de_pago` con `core.proteger_columnas('es_efectivo', 'clave_de_sistema')`; protección de `devuelto_con` y `fecha_de_reversa` (solo de nulo a un valor) y
de las demás columnas nuevas del depósito. En los privilegios de Ventas y cobros, `actualizarSolo` suma `devuelto_con` (en las dos tablas) y `fecha_de_reversa`.

**`0035_cxc_3f_idempotencia`** (generada). `cobros` suma `clave_de_idempotencia` (`uuid`) y `hash_del_contenido` (`text`, sha-256), nulas las dos o ninguna; único parcial `(empresa_id, clave_de_idempotencia)`. Los cobros existentes quedan nulos. No se
actualizan.

**`0036_cxc_dg_b_devoluciones`** (generada). `devoluciones` suma:

| Columna | Tipo | Se actualiza |
|---|---|---|
| `nombre_del_cliente`, `registrada_por_nombre` | `text`, hasta 200 y 150, nulas (las ya registradas: la hoja usa el nombre actual y lo dice) | No |
| `entregado_por` | `text`, hasta 150, nula: solo si entregó otra persona | No |
| `la_hizo_el_dueno` | `boolean`, no nula, `false` | No. Qué autorización la acompaña lo cuida el dominio: un check no puede ver la acción, que está en otra tabla |
| `hoja_archivada_en`, `hoja_archivada_por` | `timestamptz` y `uuid` → `core.usuarios`, nulas las dos o ninguna | Sí |

**Core `0044_duenos_de_empresas`** (generada) y **`0045_…`** (`--custom`: disparador, `core.es_dueno_vigente`, `core.dueno_vigente_de_la_transaccion` y auditoría permanente): apartado 8.

**`0037_cxc_dg_c_salidas_y_conteos`** (generada) y **`0038_…`** (`--custom`: protecciones, auditoría permanente y la unión de cheques)

`salidas_de_valores`:

| Columna | Tipo | Nula |
|---|---|---|
| `id`, `empresa_id` | `uuid` | no |
| `fecha` | `date` | no |
| `destino` | `text`: `banco`, `gasto`, `pago_registrado`, `dueno`, `fondo_de_caja`, `otro` | no |
| `efectivo`, `cheques` | `numeric(14,2)`, >= 0; la suma, > 0 | no |
| `banco`, `cuenta`, `boleta` | `text`, 60, 40 y 60 | sí; las tres en `banco` y en ningún otro |
| `cuenta_bancaria_id` | `uuid` → `bancos.cuentas_bancarias` | sí; solo en `banco`, con Bancos encendido |
| `verificada_en`, `verificada_por` | `timestamptz`, `uuid` | sí; las dos o ninguna, solo en `banco` |
| `concepto_id` | `uuid` → `conceptos_de_caja` | sí; obligatorio en `gasto` y solo ahí |
| `tipo_de_comprobante`, `numero_de_comprobante` | `text`, (`factura`, `recibo`, `otro`, `ninguno`) y 60 | sí; el tipo es obligatorio en `gasto`; el número, si no es `ninguno` |
| `pago_de_planilla_id`, `documento_de_compra_id` | `uuid`, llaves a `planilla.pagos` y `libro_de_compras.documentos` | sí; exactamente una en `pago_registrado` y ninguna en los demás |
| `caja_id` | `uuid` → `cajas` | sí; obligatoria en `fondo_de_caja` y solo ahí |
| `entregado_a`, `motivo` | `text`, 150 y 300 | no |
| `autorizacion_id` | `uuid`, llave con `empresa_id` | sí |
| `estado`, `fecha_de_anulacion`, `autorizacion_de_anulacion_id` y columnas de anulación | como en `depositos_de_efectivo` | — |
| marcas y autoría | — | — |

- Todas las llaves van con `empresa_id` e índice (parcial donde la columna es nula). `usaTablasDe` suma `planilla`; no hay ciclo: Planilla solo usa las tablas de Bancos y Terceros.
- Índices: `(empresa_id, fecha)`; único parcial `(empresa_id, banco, cuenta, boleta)` normalizados, `where destino = 'banco' and estado = 'vigente'`; `(empresa_id, creado_por, fecha)` para el tope del día.

`salidas_de_valores_cheques`: `id`, `empresa_id`, `salida_id`, `monto`, `vigente` y **exactamente uno** de `cobro_id`, `pago_de_venta_id` o `ajuste_id` (un cheque que entró por un ajuste). Único parcial en cada uno `where vigente`.

`conteos_de_valores`: `id`, `empresa_id`, `fecha`, `efectivo_contado`, `cheques_contados`, `efectivo_esperado`, `cheques_esperados` (`numeric(14,2)`, no nulas; contados >= 0), `diferencia_de_efectivo` y `diferencia_de_cheques` (check: contado − esperado),
`contado_por` (`text`, 150), `podia_ver_lo_esperado` (`boolean`, no nula), `motivo_de_diferencia` (`text`, 300) y `motivo_escrito_por` (`uuid`), nulas las dos o ninguna; marcas y autoría. Índice `(empresa_id, fecha desc, creado_en desc)`. Solo se actualiza el
motivo, de nulo a un valor. `conteos_de_valores_cheques`: `id`, `empresa_id`, `conteo_id`, `numero`, `banco`, `monto`.

`ajustes_de_conteo`: `id`, `empresa_id`, `conteo_id`, `medio`, `tipo` (`faltante`, `sobrante`, `saldo_inicial`), `monto` (> 0), `cobro_id` y `pago_de_venta_id` (el cheque que falta), `cheque_contado_id` (el que sobra o ya se tenía), `motivo`, `autorizacion_id` (no nula),
estado y columnas de anulación, marcas y autoría. Con `efectivo`, ninguna referencia a cheque; con `cheque`, exactamente una según el tipo. Únicos parciales `where estado = 'vigente'`: `(conteo_id) where medio = 'efectivo'` y uno por cada referencia a cheque. Que un cheque
no salga por una salida **y** por un ajuste lo cuida el dominio, con el candado.

Las cinco tablas llevan `politicaPorEmpresa()`, sin `delete`, y se clasifican en `privilegios-restringidos.ts`.

**Permisos nuevos (C):** `cuentas-por-cobrar.salidas-de-valores.ver`, `.crear`, `.verificar`, `.anular`; `cuentas-por-cobrar.conteos-de-valores.ver`, `.crear`; `cuentas-por-cobrar.ajustes-de-conteo.crear`, `.anular`. Nadie los recibe por migración. El check de acciones suma
`ajustar_conteo` y `anular_salida`. A y B no suman permisos ni variables.

**Auditoría permanente:** en C, `cuentas-por-cobrar.salidas-de-valores`, `.conteos-de-valores` y `.ajustes-de-conteo`. A revisa que ya estén los recursos de depósitos, devoluciones, ventas y autorizaciones, y agrega en `0034` los que falten.

### 11. Archivos y orden de los commits

Rutas dentro de `servidor/src/modulos/cuentas-por-cobrar/` y `cliente/src/modulos/cuentas-por-cobrar/`.

**CXC-DG-A**

1. **Anular venta, servidor:** `0032` con su escritura; `anulacion-de-venta.ts`, `dinero-de-la-venta.ts`, `anular-venta.ts`, `reversion-de-cartera.ts`, `pagos-por-anular.drizzle.ts`, huella en `hashes-de-venta.ts`, regla en `acciones-autorizables.ts` y
   `autorizar-anulacion.ts`; `evento-de-anulacion.ts`, `pagos-de-los-eventos.ts` y los contratos.
2. **Anular venta, cliente:** `anulacion-de-venta.ts` y su ventana. Va unido al 1: cambia el contrato.
3. **Bancos:** `fecha` y `fechaExacta` en `bancos.anular_movimiento_de_origen`, y la pregunta `bancos.conciliada_hasta`.
4. **Datos y pieza:** `0033` y `0034`; `dinero-guardado.sql.ts`, `dinero-guardado.drizzle.ts`, su puerto, su doble y `ejecucion-de-funciones.ts`; el candado en todos los que bajan el saldo. `medio-de-pago.ts` y `CamposDeMedioDePago.vue`.
5. **Reporte:** `reporte-de-cobros-directos.ts`, `armar-reporte-de-directos.ts`, `armar-control-de-directos.ts`, `movimientos-del-efectivo-directo.consulta.ts` (doble conteo y faltantes por fecha), `excel-de-efectivo.ts`; cliente `secciones-de-directos.ts` y
   `vista-de-directos.ts`.
6. **Depósito, servidor:** `deposito-de-efectivo.ts`, `depositar-efectivo.ts`, `anular-deposito-de-efectivo.ts`, `leer-depositos.ts`, DTO, esquema (`cobroIds` puede ir vacío) y eventos.
7. **Corregir depósito, servidor:** `corregir-deposito-de-efectivo.ts`, su ruta y su autorización.
8. **Depósito, cliente:** `edicion-de-deposito.ts`, `componentes/depositos/*`, ficha con «Corregir depósito».

**CXC-DG-B**

1. CXC-3f, servidor: `0035`, `cobroDirecto` en la solicitud, huella e idempotencia.
2. CXC-3f, cliente: `formas-del-cobro.ts`, `cobros-del-modulo.ts` (menú), `usar-nuevo-cobro.ts`, `usar-registro-de-cobro.ts`.
3. Core, servidor: `0044` y `0045`, puerto `DuenosDeEmpresas`, nombrar y retirar, `dar-de-alta-cuenta.ts`, `cambiar-contrasena.ts` y la siembra de la demo.
4. Core, cliente: Soporte → la empresa, la pregunta del alta y los dueños en la configuración de la empresa.
5. `0036`, devolución por el dueño y reporte. 6. Constancia en `FichaDeDevolucion.vue` y «Hoja firmada archivada».

**CXC-DG-C**

1. `0037` y `0038`; renglones `salida` y `ajuste` en la pieza.
2. Listas y avisos de Planilla y Libro de compras.
3. Salidas y verificación, servidor. 4. Conteo, servidor. 5. Ajuste, servidor; conteo posterior en «Corregir depósito». 6. Página y menú. 7. Secciones en el reporte y su Excel.

B1 a B4 pueden ir en paralelo con A. B5 toca el mismo reporte que A5: va después.

### 12. Pruebas con cifras

**Empresa A, sin Bancos.** 05/12 RC-41 efectivo Q1,000.00; 10/12 RC-42 cheque 1201 Q600.00; 11/12 RC-43 transferencia Q500.00; 12/12 CV-1 efectivo Q350.00; 14/12 CV-2 cheque 778
Q240.00; 15/12 CV-3 transferencia Q100.00; 18/12 devolución en efectivo Q200.00 de RC-41; 08/01/2027 se anula RC-42; 20/01 CV-5 efectivo Q500.00.

| Corte | Efectivo | Cheques | Total |
|---|---|---|---|
| 31/12 y 07/01 | 1,150.00 | 840.00 | **1,990.00** (hoy da 1,400.00) |
| 08/01 | 1,150.00 | 240.00 | 1,390.00 |
| 31/01 | 1,650.00 | 240.00 | 1,890.00 |

Se anula el 10/01/2027 (había 1,150.00 y 240.00), un caso a la vez:

| Venta | Regresa con | Efectivo | Cheques |
|---|---|---|---|
| CV-1 (350.00, efectivo) | Efectivo | 800.00 | 240.00 |
| CV-1 | Transferencia | 1,150.00 | 240.00 |
| CV-1 | No se cobró | 800.00 | 240.00 |
| CV-2 (240.00, cheque) | Su mismo cheque | 1,150.00 | 0.00 |
| CV-2 | Efectivo | 910.00 | 240.00 |
| CV-3 (100.00, transferencia) | Efectivo | 1,050.00 | 240.00 |

En todos, el corte del 31/12 sigue en 1,990.00.

**Empresa B, con Bancos.** 03/12 RC-10 Q500.00; 09/12 RC-11 Q800.00; 11/12 CV-10 Q300.00 y CV-11 Q450.00; 15/12 depósito con RC-10 y `monto_sin_recibo` 600.00: total 1,100.00, depositado
1,095.00 con motivo; 08/01 se anula CV-11 en efectivo; 20/01 CV-12 Q700.00; 21/01 depósito con RC-11 y `monto_sin_recibo` 200.00: total 1,000.00.

| Corte | Guardado | Recibos pendientes | Resto |
|---|---|---|---|
| 10/12 | 1,300.00 | 1,300.00 | 0.00 |
| 14/12 | 2,050.00 | 1,300.00 | 750.00 |
| 15/12 a 07/01 | 950.00 | 800.00 | 150.00 |
| 08/01 | 500.00 | 800.00 | −300.00 |
| 20/01 | 1,200.00 | 800.00 | 400.00 |
| 21/01 | 200.00 | 0.00 | 200.00 |

- Cuadre de enero: 950.00 + 700.00 − 450.00 − 1,000.00 = **200.00**. Faltante de diciembre: 5.00, una sola vez.
- Al 31/12: guardado 950.00 + Bancos 1,095.00 + faltante 5.00 = 2,050.00.
- El 08/01, depositar RC-11 (800.00) se admite con motivo: exceso 300.00 y saldo −300.00. Sin motivo se rechaza. Con `monto_sin_recibo` −300.00 deposita 500.00, sin exceso. Con −400.00 se rechaza (regla 3).
- El 20/01, un depósito sin recibos con fecha 14/12: 400.00 pasa y 400.01 se rechaza, aunque el resto del 14/12 sea 750.00: lo demás es de RC-11.
- El mínimo de 30 días es 500.00 al 20/01 y 200.00 al 31/01.

**Venta devuelta con dinero de otro lado.** Contado de 500.00 ya depositado; se anula y se devuelven 500.00 del bolsillo del dueño: saldo −500.00. Entra RC-20 por 500.00: saldo 0.00. RC-20 se deposita con motivo y exceso 500.00.

**Corregir, el 10/01, el depósito del 15/12** (después de anular CV-11; los demás casos parten de cero):

| Qué cambia | Reversa | Nuevo | Guardado al 31/12 | Otra persona |
|---|---|---|---|---|
| La boleta | 15/12 | 15/12, 1,100.00 | 950.00 | No |
| La fecha, al 14/12 | 15/12 | 14/12, 1,100.00 | 950.00 (y 950.00 ya el 14/12) | Sí |
| El total: solo RC-10 | 15/12 | 15/12, 500.00 | 1,550.00 | Sí |
| La boleta, con diciembre conciliado | 10/01 | 10/01, 1,100.00 | 950.00 | No |
| El total, con un conteo del 08/01 (C) | 10/01 | 10/01, 500.00 | 950.00 | No |

- En los cinco, la reversa tiene la misma fecha aquí y en Bancos, y guardado + Bancos + faltante = 2,050.00 al 31/12.
- Anular sin corregir el 10/01: el 31/12 sigue en 950.00 y su faltante, en 5.00; enero lleva −5.00.
- Con `bancos.anulaciones.misma_fecha` encendida y el mes sin conciliar, anular hoy deja `fecha_de_reversa` = 15/12.
- Corregir dos veces a la vez el mismo depósito: entra una.

**Candado (concurrencia real).** Hay 500.00: depositar 500.00 a la vez que otro anula una venta de 200.00, registra una devolución de 200.00 o anula otro depósito. El segundo lee el saldo del primero, sin bloqueo mutuo. Dos personas depositan el mismo
`monto_sin_recibo`: una entra y la otra se rechaza por la regla 2.

**Pagos y recibos**

- Pedido sin caja de Q300.00 con anticipo de Q100.00 en efectivo y Q200.00 al entregar: el saldo sube 300.00, no 600.00, y no sale en «contado sin caja».
- El mismo pedido con anticipo en **cheque de Q100.00 rechazado** y Q300.00 en efectivo al entregar: efectivo 300.00 y cheques 0.00.
- Venta sin caja de Q300.00 con pago inicial de Q100.00 y Q200.00 fiados: 100.00. Anular una venta con dos medios que se devuelven distinto, y otra con dos cheques: uno vuelve y el otro no.
- Relleno de la `0032` con ventas anuladas en efectivo, cheque y transferencia.
- La suma del detalle es igual a la función en cada fecha y medio. Quien no tiene la caja directa ve el mismo total y la lista PARCIAL. La función, con otra empresa activa o sin ella, no devuelve nada.
- Quien solo deposita recibe un número: la respuesta no trae saldo, días, conceptos ni medios.

**Autorizaciones**

- Cambiar de medio en una venta de ayer sin `ventas.anular-turno-cerrado`: rechazado. Una huella con otro `devuelto_con`, otra merma u otro motivo: rechazada. Autoaprobar `devolver_otro_medio` con otra persona disponible: `autoanulacion_no_permitida`.
- «No se cobró»: quien vendió no la autoriza si hay otra persona; si es la única, sí, y queda marcada.
- `es_efectivo` no cambia por la API ni con un `update` directo de `arrancar_app`.

**Funciones y módulos apagados.** Con Cartera apagada: depositar solo ventas y anular un depósito con recibos, sí; depositar recibos, no. Con Bancos apagado, anular un depósito responde `BancosNoDisponible`. El reporte de una empresa que solo vende de contado
sale completo. El Excel y la impresión llevan los totales nuevos. En el cliente: resto negativo, exceso y «Corregir depósito».

**CXC-3f**, tope 500.00: 500.00 pasa y 500.01 pide otra persona. Tope 0.00: todos piden. Con Bancos, solo efectivo; con caja y Bancos, el directo no sale, tampoco en el menú; sin Bancos ni Libro de ventas, «Cobrar» sí sale. Reintentar sin respuesta deja un recibo. La misma
clave con otro monto se rechaza.

**El dueño**

- Devuelve Q200.00 con su contraseña y queda marcado; con la sesión abierta y sin contraseña, no; con fecha de ayer, no. Un empleado, no; el dueño retirado, inactivo o sin acceso a la empresa, tampoco. Un retiro simultáneo no se cruza.
- Un administrador le restablece la contraseña: rechazado, también desde otra empresa de la cuenta. La restablece soporte: no devuelve solo hasta cambiarla él.
- Un administrador no puede nombrar dueños, ni por la base; soporte no puede nombrar a un superacceso ni a quien no trabaja en la empresa; nadie vuelve a poner nulas las columnas de retiro. Alta, retiro y lista se ven desde Soporte sin esa empresa activa.
- Con cheque y aprobación de Bancos, también al dueño se le pide.

**Paso C**

- Había 1,150.00 y se pagan 400.00 de jornales: quedan 750.00, y contar 750.00 da diferencia 0.00. Una segunda salida de 1.00 por el mismo pago se rechaza. Anular ese pago en Planilla pide anular antes la salida.
- En la Empresa B, un gasto de 150.00 el 16/12 deja resto 0.00, y RC-11 se deposita el 17/12 sin exceso ni faltante.
- Tope de gasto 500.00: tres gastos de 300.00 de la misma persona el mismo día: el segundo ya pide otra persona.
- Faltan 10.00 en diciembre y se ajustan: el conteo de enero da 0.00 y el depósito cuadra. Sin ajustar, enero vuelve a mostrar −10.00 y no pide motivo. Tras un depósito con diferencia, ese conteo ya no se ajusta.
- Una empresa que empieza con 5,000.00 en mano: ajuste `saldo_inicial`, y el reporte no lo cuenta como ingreso ni sobrante.
- Quien solo cuenta no recibe el saldo en ninguna respuesta de la página. Dos salidas del mismo cheque: entra una. La misma boleta y cuenta en otra salida vigente se rechaza; tras anular la primera, se admite. Quien la registró no la verifica si hay otra persona.

### 13. Convivencia y lo que se aplaza

| Paso | Qué cuidar |
|---|---|
| **CXC-3b-R2** | Su pendiente «otro medio al anular un cobro» puede usar `cobros.devuelto_con`. Al sacar devoluciones desde un turno, excluirlas de la pieza |
| **CXC-5v** | Un cheque de venta de contado rechazado baja como `recibo_anulado`; si no tiene recibo, necesita su propio renglón |
| **CXC-5d** | Lo que se devolvió antes del rechazo ya está restado: no se resta otra vez |
| **VCJ-9** | Una venta pasada a «ya depositado en la cuenta X» no es dinero guardado |
| **VCJ-14** | La devolución parcial en efectivo suma un concepto a la pieza y toma el candado |
| **VCJ-12** | La tabla de cuentas del apartado 9, la conciliación contra el mayor y `pago_registrado`, que no es gasto |
| **SOP-1** | Soporte nombra dueños y restablece su contraseña, pero no devuelve, deposita ni da salida. `seguridad` revisa si un administrador puede hacerse pasar por otra segunda persona |

| Se aplaza | Mientras tanto | Cuándo |
|---|---|---|
| Otra persona al depositar de menos (puntos 19 y 26) | Motivo y reporte por persona | Primer cliente que lo pida, o si el dueño lo decide |
| Alargar el bloqueo de VU-P8 (20 y 27) | 30 días | Primer cliente que quiera más |
| Exigir el conteo (28) | Solo avisa | Primer cliente que lo pida |
| DPI y foto guardados | Papel firmado y «Hoja firmada archivada» | Primer cliente que lo pida, con abogado y `seguridad` |
| Ligar solas la salida a `fondo_de_caja` y su entrada en la caja | Se anotan las dos | Con la primera empresa que use las dos cosas |
| Cheques guardados al encender Bancos y llevados después | Siguen visibles en «Valores por depositar» | Antes del primer cliente que encienda Bancos con cheques guardados |
| Devolver con cheque o nota de Bancos al anular una venta | Se rechaza con un mensaje claro | **Obligatorio antes de la primera empresa con Bancos que venda de contado sin caja** |

### 14. Lo que no se adoptó y lo que queda abierto

**De los dictámenes, no se adoptó tal cual:**

| Qué se propuso | Quién | Qué se hace y por qué |
|---|---|---|
| Bloqueo de 30 días si otro le puso la contraseña al dueño | `seguridad` (6) | Solo soporte la restablece. Lo decidió el representante: el dueño ya quitó ese plazo |
| Que el tope del total nunca se pase | `seguridad` (2) | Los recibos marcados siempre se depositan, con motivo y en el reporte (representante). La regla se mide siempre y el resultado se guarda |
| Que `disponibleDesde` y el resto reciban el depósito que se reemplaza | Los tres | No hace falta el parámetro: la reversa se escribe antes de medir, en la misma transacción. El resultado es el mismo |
| «Registrarlo de nuevo» sobre un depósito ya anulado, moviendo su reversa | Diseño anterior | Lo sustituye «Corregir depósito». Mover una reversa ya escrita dejaría a Bancos con otra fecha |
| Guardar `modulo_de_origen` y `documento_id` en `pago_registrado` | Contador (7) | Dos llaves foráneas reales, una por módulo: la base impide apuntar a algo que no existe |
| Todo gasto con factura, por Libro de compras | Contador (9) | Sin ese módulo se anota en la salida, con los datos de la factura (representante) |
| Que la ruta `cobros/formas` diga qué formas hay | Diseño anterior | Se quita: la sesión ya lo sabe (revisión del código, 7) |
| C obligatorio solo sin Bancos o si se gasta de lo cobrado | Los tres | Antes de cualquier empresa que reciba efectivo o cheques sin caja, por el conteo de VU-P2 (representante) |

Todo lo demás se adoptó.

**Para releer**

- **CXC-DG-A:** el contador y `seguridad`, solo los apartados 3 a 5. En especial la «Precisión a la regla 2» al corregir un depósito, que agregó este ajuste.
- **CXC-DG-C:** el contador y `seguridad`, el apartado 9 y sus tablas, antes de programar.

**Preguntas nuevas.** Ninguna bloquea B.

1. **Representante (A; mientras no responda, rige el tope decidido).** Un depósito del 15/12 que se anota tarde, el 10/01, llevaba Q600.00 de ventas; por la devolución del 08/01 el resto de hoy es Q300.00, y el tope solo admite Q300.00. Los otros Q300.00
   saldrían como un sobrante que no existió. ¿Se admite hasta el resto de la fecha del depósito, con motivo y en el reporte, igual que con los recibos? _Recomendado: sí._
2. **Representante (C).** El monto desde el que se paga por banco ya existe para toda la instalación, sin vigencia, y lo usan otros módulos. ¿C lo reutiliza así y la vigencia se agrega después para todos? _Recomendado: sí; dos cifras distintas serían peor._
3. **Contador (C).** Contabilidad abona `proveedores`, no `documentos_por_asignar`, si el destino del documento es Cuentas por pagar, aunque ese módulo esté apagado. Al pagar ese documento con lo cobrado, ¿se carga Proveedores? _Recomendado: sí, la misma cuenta que se
   abonó._

**Con el dueño, sin prisa (ya estaba):** si depositar de menos pide otra persona desde el primer día. _Recomendado: no._

**Qué se puede programar:** CXC-3f, ya. La parte del dueño y la constancia de B, ya, con los puntos 4 a 6 de la respuesta. A, después de la relectura. C, después de la suya.

### 15. Respuesta del representante, tal cual

#### Respuesta del representante del usuario (2026-12-23): CXC-DG

_Cierra el apartado 14 y manda sobre los apartados 1 a 13 donde se contradigan. Sustituye los puntos 18, 21 y 23 a 28 de la respuesta anterior en lo que aquí se cambia. El dueño puede revisarla y cambiarla._

**Qué se puede programar**

- **CXC-DG-A:** cuando `arquitecto-de-datos` corrija el diseño con los puntos 1 a 3 y 9. `seguridad` y el contador releen solo esos puntos.
- **CXC-DG-B:** CXC-3f puede empezar con el punto 8. La parte del dueño y la constancia, con los puntos 4 a 6.
- **CXC-DG-C:** espera a que se ajuste el diseño con el punto 7. El contador y `seguridad` lo revisan antes de programar.
- Se aceptan todos los hallazgos de los tres especialistas, con lo que aquí se precisa.

**1. Depositar las ventas de contado: un solo monto (cambia D-1).**

- Es más rápido, y lo devuelto o gastado se resta solo. Los tres especialistas lo aceptan.
- La antigüedad de lo pendiente dice «estimada».
- El depósito guarda cuánto había sin recibo y cuánto se dejó. «Efectivo sin depositar» muestra el saldo mínimo de los últimos 30 días, para que se note el dinero que nunca sale.
- `monto_sin_recibo` no pasa del menor entre el resto de esa fecha y el de hoy.
- **Los recibos marcados siempre se pueden depositar.** Si el total pasa de lo guardado, se pide motivo y sale en el reporte. Ese dinero sí entra al banco, y rechazarlo obligaría a anotar algo falso. Cambia la prueba del 08/01: RC-11 por Q800.00 se admite con motivo.
- Quien solo deposita recibe un único número. El desglose pide `reportes-de-cartera.ver`.

**2. Corregir un depósito.** Es una sola operación, y la reversa lleva la misma fecha en el dinero guardado y en Bancos.

| Caso | Qué pasa |
|---|---|
| Misma fecha y mismo total; mes sin conciliar ni cerrar | La reversa lleva la fecha original |
| Cambia la fecha o el total; mes sin conciliar ni cerrar y sin conteo posterior | Igual, pero lo autoriza otra persona. El reporte muestra el valor anterior y el nuevo. La única persona del negocio se autoaprueba y queda marcada |
| Mes conciliado o cerrado, o cambio con un conteo posterior | La reversa y el depósito nuevo llevan fecha de hoy. El motivo dice la fecha real |

Lo disponible se calcula ya sin el depósito que se reemplaza. Así no cambia un corte ya revisado.

**3. Anular una venta sin caja (ajusta el punto 21).**

- **Se guarda el medio exacto:** efectivo, su mismo cheque, transferencia, tarjeta, cheque de la empresa, otro o «No se cobró». Un «otro» para todo pierde un dato que después no se recupera.
- Los eventos `VentaAnulada` y `CobroAnulado` llevan ese medio, sin el nombre de quien recibió.
- **«No se cobró»:**
  - Quien vendió o cobró no lo autoriza si hay otra persona con el permiso.
  - El motivo es obligatorio.
  - Quien autoriza lee antes de su contraseña: «Se declara que este dinero nunca entró».
  - Si lo guardado no alcanza, se avisa que quizá ya se depositó.
  - El reporte da cantidad y total por vendedor y por quien autorizó, con las autoaprobadas aparte.
- **«Su mismo cheque»:**
  - Se contesta cheque por cheque, con número y banco. Quién lo recibió es obligatorio.
  - Hasta que exista C, el reporte dice que el sistema no puede comprobar si el cheque seguía guardado.
- **Devolver con cheque o nota de débito de Bancos** se aplaza. Es obligatorio antes de la primera empresa con Bancos que venda de contado sin caja. Mientras tanto, el mensaje no sugiere anotar «efectivo» si no salió efectivo.

**4. Quién es el dueño (CXC-4f).** Lo nombra solo soporte, con motivo y auditoría permanente.

- **El motivo** dice quién lo pidió y con qué se comprobó: patente de comercio o nombramiento del representante legal.
- **En el alta de la cuenta**, soporte contesta «¿Esta persona es el dueño o representante legal?». Si es sí, queda nombrada en la primera empresa en ese mismo acto. No es automático, porque quien abre la cuenta puede ser un empleado o el contador. La demo lo siembra.
- **En otra empresa de la misma cuenta**, soporte lo nombra aparte.
- Los dueños vigentes se ven en la configuración de la empresa, sin poder editarlos.
- **Su contraseña solo la restablece soporte**, con motivo. No se agrega el bloqueo de 30 días: el dueño quitó ese plazo (§24.10-Z.2).
- La excepción vale desde que él cambia su propia contraseña después de ser nombrado.

**5. Qué puede hacer solo el dueño.** Únicamente devolver dinero recibido sin caja ni banco, que es lo que contestó. Retiros, gastos, cobros sobre el tope y aprobaciones de Bancos siguen igual.

- Escribe otra vez su contraseña al devolver.
- Vale solo con fecha de hoy. Con fecha anterior, el mensaje dice: «Regístrela con fecha de hoy y escriba en el motivo qué día entregó el dinero, o pida a otra persona que la autorice».
- La marca, el reporte y la constancia se conservan.

**6. Constancia (cambia los puntos 18 y 25).** Basta la hoja impresa y firmada, con el DPI a mano. No se guardan el DPI ni la foto.

- Siempre firma una persona. Si el cliente es una empresa, dice en calidad de qué recibe.
- La hoja dice «No es factura ni nota de crédito».
- **Marca «Hoja firmada archivada»**, con quién y cuándo. El reporte lista las devoluciones que no la tienen, con las del dueño aparte. Avisa y no bloquea.
- La foto vuelve a estudiarse si algún día un empleado puede autoaprobarse una devolución, o si un cliente la pide.

**7. Dinero guardado (paso C).**

- **Conteo (cambia el punto 24).**
  - Siempre es a ciegas, no se edita ni se anula, y rige el último. Es fijo porque ver antes lo esperado le quita sentido, y a quien trabaja solo no le estorba: ve la diferencia al guardar.
  - Quien cuenta no ve el saldo en esa página sin `reportes-de-cartera.ver`. El conteo guarda si esa persona podía verlo por otro lado.
  - Todos los conteos quedan visibles, con hora, persona y diferencia. Se avisa si uno nuevo cambia una diferencia anterior.
  - Si hay otra persona, el motivo no lo escribe quien contó. Se pide solo cuando la diferencia cambia.
- **Ajuste de conteo (nuevo).**
  - Tipos: faltante, sobrante o saldo inicial. Lleva motivo y otra persona; la única del negocio se autoaprueba y queda marcada.
  - Se asienta por la diferencia de ese conteo y una sola vez, para que una pérdida de Q10.00 no salga tres veces.
  - El dinero que la empresa ya tenía al empezar es saldo inicial, no ingreso.
  - Un faltante no se descuenta solo del salario de nadie.
- **Llevar al banco (empresa sin Bancos).**
  - Se registra sin otra persona, para no detener el trabajo. Son obligatorios el banco, la cuenta y la boleta.
  - Queda «por verificar» hasta que alguien distinto la compare con el estado de cuenta. La única persona del negocio la verifica y queda marcada.
  - No bloquea. El reporte da cantidad, total y antigüedad de lo no verificado.
  - Una boleta puede amparar el efectivo y varios cheques de una misma salida. Repetirla en otra salida vigente de la misma cuenta se rechaza.
- **Gasto.**
  - Pide concepto, y tipo y número de comprobante.
  - Con factura y Libro de compras activo, se registra allí y se paga como «ya anotado». Sin ese módulo, se anota aquí con los datos de la factura.
  - Sin documento, se guarda y avisa que puede no ser deducible.
  - El monto desde el que la ley pide pagar por banco es un parámetro con vigencia que actualiza Soporte, no una cifra en el código.
  - `movimientos.tope_de_gasto` suma lo que la persona sacó en el día.
- **«Pagué algo que ya está anotado».**
  - Se elige de una lista, nunca con texto libre, y no pasa de lo pendiente.
  - Solo admite pagos de Planilla «en efectivo sin banco» y documentos de Libro de compras sin destino.
- **Fondo de una caja:** su destino se crea desde el principio.
- **Al encender Bancos** se pide un conteo. Se admite anotar lo llevado al banco antes de esa fecha.
- **Paso nuevo, CXC-DG-D (nombre propuesto): pagar jornales con lo cobrado cuando hay Bancos.**
  - Es común en una finca y hoy no hay cómo anotarlo.
  - La pantalla dice que todavía no se puede. No pide registrar un depósito y un retiro que no ocurrieron.
  - Es obligatorio antes del primer cliente que lo haga. Lo diseñan `arquitecto-de-datos` y `contador-guatemala`.

**8. CXC-3f.** Lleva clave de idempotencia, aunque eso agregue una migración: con mala señal, un reintento crearía dos recibos. La huella suma la referencia y los documentos que se pagan. El reporte marca varios cobros del mismo cliente y día que juntos pasan del tope. No se bloquean.

**9. Depósito con faltante.** No cambia lo que decidió el dueño el 2026-12-02: basta el motivo. El reporte suma los faltantes por persona y al corte pedido.

**10. Cuándo va el paso C.** Sale de «antes de cualquier cliente». Queda como **obligatorio antes de la primera empresa que reciba efectivo o cheques sin caja, tenga o no Bancos**, porque el conteo mensual es condición de VU-P2.

- Se pregunta en la guía de alta. Sin C, esa empresa no entra en producción.
- Será lo normal en fincas y comercios, así que se programa enseguida después de A y B.
- La demo no lo espera. Mientras no exista, el reporte lleva el aviso del apartado 4.

**11. Lo que se aplaza de la respuesta anterior**

| Punto | Mientras tanto | Cuándo |
|---|---|---|
| 19 y 26: otra persona al depositar de menos, a elección de cada empresa | Motivo y reporte por persona | Primer cliente que lo pida, o si el dueño lo decide |
| 20 y 27: alargar el bloqueo | 30 días | Primer cliente que quiera más |
| 28: exigir el conteo | Solo avisa, que ya era lo predeterminado | Primer cliente que lo pida |

**Qué elige cada empresa y qué queda fijo**

| Regla | Cómo queda |
|---|---|
| Desde qué gasto hace falta otra persona | Configurable; `0.00`, siempre |
| Desde qué cobro directo hace falta otra persona | Configurable; `0.00`, siempre |
| Quién deposita, anula, da salida, cuenta y ve reportes | Permisos por acción; nadie los recibe por migración |
| Anotar con qué se regresó el dinero, conteo a ciegas, reporte que no se apaga y dueño nombrado por soporte | Fijo. Es control interno, no exigencia de ley |

**Cambios en otros documentos**

- `DONDE-QUEDAMOS.md`:
  - Reemplazar CXC-3e, 3f, 4d, 4e y 4g por CXC-DG-A y CXC-DG-B en «Antes de cualquier cliente».
  - Pasar CXC-DG-C a los obligatorios con condición, según el punto 10.
  - Agregar CXC-DG-D y la devolución por Bancos al anular una venta, con su condición.
- §24.5: las mismas filas.
- SOP-1: `seguridad` revisa si un administrador puede hacerse pasar por otra persona restableciendo su contraseña. El reporte ya debe decir a quién le puso otro la contraseña en los últimos 30 días (punto 18). Volver a poner un plazo le tocaría al dueño.

**Para el dueño** _(misma respuesta)_

**Ninguna pregunta nueva.** Sigue la que ya tenía, sin prisa, y no frena nada: ¿depositar menos de lo cobrado debe pedir a otra persona desde el primer día? Recomiendo que no: ya decidió que basta el motivo, y ahora el faltante saldrá en el reporte por persona.

**Solo para su información:** el paso C (salidas y conteo) ya no frena la demo. Sí es obligatorio antes de la primera empresa que reciba efectivo o cheques sin caja.
