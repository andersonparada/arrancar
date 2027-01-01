# CXC-DG-C y CXC-DG-E: diseño final para programar

Fecha: 24-dic-2026. Parte de `docs/modulos/diseno-ventas-y-caja.md`, apartado 9 (y lo que tocan de C y E los apartados 10, 11, 12 y 14), y de los dictámenes del contador y de seguridad. **Donde este documento dice algo distinto del apartado 9, rige este documento.** Ya incluye la respuesta del representante del usuario y las correcciones de las dos revisiones de `seguridad` y del contador, todas del 24-dic-2026. `seguridad` lo aprobó; el contador lo da por aprobado con la corrección de los cheques del ajuste, que ya está puesta (§7.8).

- **C**: salidas del dinero guardado, conteos y ajustes de conteo.
- **E**: con Bancos activo, anular una venta de la caja directa y devolver el dinero con un cheque o una nota de débito que sí se registra en Bancos.

Abreviaturas: VpD = «Valores por depositar». Los signos [P1] a [P10], [C1] a [C3], [S1] y [S2] son las preguntas que ya se contestaron (apartado 16). [N1] a [N5] son las precisiones que salieron al ajustar y revisar el diseño; ninguna frena el trabajo (apartado 16).

---

## 1. En corto

1. El dinero guardado baja por una **salida** con destino. Siete destinos: `banco`, `gasto`, `pago_registrado`, `dueno`, `fondo_de_caja`, `cambio_a_efectivo` y `otro`.
2. Se **cuenta** a ciegas y siempre con fecha de hoy. El conteo no cambia el saldo; lo cambia el **ajuste**, con otra persona salvo lo que la empresa permita bajo un tope.
3. Lo que un conteo ya explicó no se vuelve a explicar con un papel de fecha anterior: hay un **faltante pendiente** que limita salidas, devoluciones y depósitos con esa fecha.
4. En E el dinero sale de la cuenta bancaria, no del dinero guardado. Una anulación crea un solo movimiento de Bancos, en la misma transacción.
5. Antes de C van tres correcciones a lo ya hecho en A y B: A-3, A-4 y A-5. A-1 ya está hecha y A-2 va dentro de C (apartado 4).
6. Los controles que son decisión de cada empresa se configuran: seis variables nuevas (§10.1). Una empresa de una sola persona no se traba (§8.4).

---

## 2. Qué frases del apartado 9 se reemplazan

| Frase actual | Queda |
|---|---|
| Tabla de destinos (seis) | Siete destinos; se agrega `cambio_a_efectivo` (§7.1) |
| `dueno`, `fondo_de_caja`, `otro`: «siempre, acción `retiro`»; `gasto` y `pago_registrado`: «acción `gasto`» | Otra persona según `salidas.destinos_con_otra_persona` (los cuatro destinos, por omisión). Toda salida usa la acción nueva **`dar_salida`**. En la caja directa se rechazan `gasto` y `retiro` |
| `banco`: «no pide persona» | No pide, **salvo** con fecha anterior al último conteo, o con la misma fecha si queda faltante pendiente. La empresa puede cambiarlo a motivo obligatorio (§7.2) |
| «El efectivo no pasa de `disponibleDesde(fecha, hoy)`» | No pasa de `menorSaldo(fecha, hoy)` **ni**, con fecha anterior al último conteo, del faltante pendiente (§7.2). El rechazo no dice la cifra |
| «La huella: versión, acción, fecha, destino con sus datos, efectivo, cheques, monto, a quién y motivo» | Lista completa en §8.3 |
| «Tope de gasto por día: suma lo que la persona sacó ese día» | Se suma de dos formas (por fecha de la salida y por día en que se registró) y rige la mayor (§7.4) |
| «Si pidió otra persona, anularla también» | También pide otra persona anular una salida **ya verificada** |
| «Un recibo o venta cuyo cheque salió no se anula sin anular antes la salida» | Se puede anular si el dinero se regresó con otro medio; la salida queda. No se admite «Su mismo cheque» ni «No se cobró» (§7.9). Un cheque **ajustado** como faltante sí exige anular antes el ajuste |
| «Boleta repetida» (por banco, cuenta y boleta) | Única por cuenta y boleta normalizadas, sin el banco. La misma boleta en otra cuenta solo avisa |
| Gasto: «Sin documento, se guarda y avisa que puede no ser deducible» | Datos del comprobante obligatorios según su tipo, foto o motivo sobre el tope y cuatro avisos (§7.5) |
| «Desde el monto que la ley pide pagar por banco, avisa» | La suma es **por proveedor y mes**, no por salida (§7.6) |
| `pago_registrado`: «Solo admite pagos de Planilla […] y documentos de Libro de compras» | Admite también **anticipos de Planilla** pagados en efectivo sin banco |
| «La suma de las salidas vigentes no pasa de su monto» | En compras, no pasa de: total − retenciones − notas de crédito − salidas vigentes, sin contar los cheques rechazados (§7.6) |
| `podia_ver_lo_esperado`: tiene uno de tres permisos | Lista ampliada, calculada por el servidor (§7.7) |
| El ajuste siempre lo autoriza otra persona | Sí por omisión; la empresa puede fijar un tope por persona y día (§7.8) |
| «Rige el último» (conteo) | El último por la hora del servidor (`contado_en`), tomada con el candado puesto |
| Motivo de la diferencia, sin decir quién | Solo quien ve `reportes-de-cartera.ver`; quien contó no lo escribe si otra persona puede |
| Tipos de ajuste: `faltante`, `sobrante`, `saldo_inicial` | Se agrega `dinero_del_dueno`. El faltante lleva **destino obligatorio** |
| «`saldo_inicial` […] solo antes de cualquier otro ajuste» | En cualquier conteo del día del primero, o para reemplazar uno anulado (§7.8) |
| «El efectivo se asienta por la diferencia exacta» | Igual, pero puede repartirse en dos partes de una misma operación (dueño + sobrante, o saldo inicial + sobrante) |
| «Solo se ajusta el último conteo, y si después no se registró un depósito con diferencia» | Solo el último, y solo si no cambiaron **las entradas ni las bajas** hasta su fecha, ni se anotó después un «No se cobró» de dinero ya contado (§7.8). Si cambió: «Cuente de nuevo» |
| Tabla «Contabilidad (VCJ-12)» | Tabla del §12.2 |

**No cambia:** el conteo lleva «Fecha de hoy», como dice el apartado 9.

**Apartado 10:** se reemplazan las tablas y permisos de C por §5 y §10 de aquí; en el check de acciones, `ajustar_conteo` y `anular_salida` más `dar_salida`. **Apartado 11:** los commits de C y E por §14. **Apartado 12, «Paso C»:** por §15; en particular «Tras un depósito con diferencia, ese conteo ya no se ajusta» se generaliza a cualquier movimiento. **Apartado 14, pregunta 3:** contestada por el contador: **sí**, al pagar una compra se carga la misma cuenta que abonó el documento.

---

## 3. Choques entre los dictámenes y cómo quedan

| Tema | Contador | Seguridad | Queda |
|---|---|---|---|
| Fecha anterior a un conteo | Limita «lo que falta por explicar» | Fórmula con entradas y bajas al contar | La fórmula de seguridad, completada por el contador para las entradas anuladas después del conteo (§7.2) |
| Mensaje de ese rechazo | Con la cifra | Sin cifras | Sin cifras para todos; con `reportes-de-cartera.ver` agrega «Con fecha anterior puede anotar hasta Q0.00» |
| Cheque dado por faltante | Anular antes el ajuste | Con otro medio sí se anula | **Contador** (más estricto). Para el cheque que *salió*, seguridad |
| Movimiento de Bancos en E | Columna en `ventas` | Tabla propia | **Tabla propia**: guarda también beneficiario, autorización y el historial de reposiciones |
| Medio en E | Agrega `cheque_de_la_empresa` y `nota_de_debito` | No agregar valores a `devuelto_con` | Sin valores nuevos: la nota de débito es `devuelto_con = 'transferencia'`; la tabla de E dice `cheque` o `nota_de_debito` |
| Cambiar el pago de la devolución | Con motivo y otra persona | «Con la misma autorización» | Una **autorización nueva**, `cambiar_pago_de_devolucion`, que cubre anular y emitir. Configurable (§13.5) |
| Cheque perdido | «Pida que lo repongan» | — | Texto de ayuda del ajuste |
| Leer el pago de venta con RLS | — | Sí | Excepción en §6.2, aceptada por `seguridad` |

---

## 4. Correcciones a lo ya hecho en A y B (van primero)

- **A-1. Ya hecha en CXC-DG-A2.** `recursos-sensibles.ts` ya declara `cuentas-por-cobrar.depositos-de-efectivo` y `cuentas-por-cobrar-dinero-guardado-avisos.api.prueba.ts` ya prueba que sin el permiso no se lee `habiaSinRecibo`. No se declara otra vez; en el commit 1 solo se comprueba que esa prueba siga en verde.
- **A-2.** Límite por conteo en el depósito. Va con C porque necesita la tabla de conteos: `cifrasDelDeposito` pide además el faltante pendiente; `medirElDeposito` lo aplica (§7.2); en `prepararCorreccion`, si cambia la fecha o el total y hay un conteo con fecha igual o posterior a la **menor** de las dos fechas, la reversa y el depósito nuevo van con fecha de hoy, sin otra persona (el mismo camino de «mes cerrado»).
- **A-3.** En una caja `directa`, `anular_venta` sin `anulacionDeVenta`, y `devolver_otro_medio` pedida por el navegador, responden `OperacionDeAutorizacionIncompleta`. Antes de E.
- **A-4.** `autorizarAnulacion` exige siempre `base.permiso` **y** sus `exigencias`. En ventas de otro día, `reglaDeLaSolicitud` hoy reemplaza la regla por la de `ventas.anular-turno-cerrado`; para que se **sume**, lleva además `exigencias: [['cuentas-por-cobrar.ventas.anular']]`.
- **A-5 (hallazgo de este diseño).** `Autorizantes.conElPermiso` mira solo `regla.permiso` y no `exigencias`. Quien tiene un solo permiso de los dos cuenta como «hay otra persona» sin poder autorizar: la única persona que sí puede queda sin autoaprobar y la operación se traba. Debe contar solo a quien cumple todo. Afecta ya a `corregir_deposito`.
  - Con `permiso: null` y `exigencias`, se cuentan las `exigencias`. Sin ninguna de las dos (`aceptar_turno`, `aceptar_devolucion`) sigue sin contar a nadie.
  - **El bloqueo de 30 días va en el mismo commit; A-5 no se une sin esto.** `seQuitoAccesoAOtraPersona` recibe la regla completa: busca pérdidas de `regla.permiso` **y de todo permiso de `exigencias`**. `perdidasDeAccesoEnLosUltimosDias` recibe `permisos: string[]`. Una regla con `permiso: null` y `exigencias` también se revisa. Si no, bastaría quitarle a la otra persona solo `reportes-de-cartera.ver` para autoaprobarse el mismo día.

---

## 5. Tablas

Todas en el esquema `cuentas_por_cobrar`, con `idPrimario`, `empresa_id uuid not null`, `...marcasDeTiempo`, `...autoria`, `politicaPorEmpresa()` y único `(id, empresa_id)`. Toda llave a otra tabla de empresa es **compuesta** con `empresa_id` y lleva índice.

### 5.1 `salidas_de_valores` (nueva)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `anio_de_numero`, `numero` | integer | no | Correlativo por empresa y año, toda salida. Único `(empresa_id, anio_de_numero, numero)` |
| `fecha` | date | no | No futura |
| `destino` | text | no | check de los siete |
| `efectivo`, `cheques` | numeric(14,2) | no | ≥ 0; suma > 0 |
| `banco` / `cuenta` / `boleta` | text ≤60/40/60 | sí | Las tres obligatorias si `destino = 'banco'`; nulas si no |
| `cuenta_normalizada`, `boleta_normalizada` | text generada | sí | Mayúsculas, solo letras y números; check: no vacías si `banco` |
| `cuenta_bancaria_id` | uuid | sí | → `bancos.cuentas_bancarias`; solo `banco` y con Bancos activo |
| `verificada_en` / `verificada_por` | timestamptz / uuid | sí | Las dos o ninguna; solo `banco` |
| `concepto_id` | uuid | sí | → `conceptos_de_caja`; si y solo si `gasto` |
| `tipo_de_comprobante` | text | sí | `factura`, `recibo`, `otro`, `ninguno`; si y solo si `gasto` |
| `numero_de_comprobante` | text ≤60 | sí | Obligatorio si tipo ≠ `ninguno` |
| `serie_del_comprobante` | text ≤60 | sí | Opcional |
| `fecha_del_comprobante` | date | sí | Obligatoria si tipo ≠ `ninguno` |
| `nombre_del_emisor` | text ≤150 | sí | Obligatorio si tipo ≠ `ninguno` |
| `nit_del_emisor` | text ≤20 | sí | Obligatorio solo si `factura`; un papel sin NIT se anota como `otro`. Objeto de valor `Nit` |
| `pago_de_planilla_id` | uuid | sí | → `planilla.pagos` |
| `anticipo_de_planilla_id` | uuid | sí | → `planilla.descuentos_programados` |
| `documento_de_compra_id` | uuid | sí | → `libro_de_compras.documentos` |
| `caja_id` | uuid | sí | → `cajas`; si y solo si `fondo_de_caja`; nunca una directa (regla del caso de uso) |
| `tercero_id`, `cuenta_id` | uuid | sí | Opcional en `gasto`, `dueno` y `otro`. Las dos o ninguna. Llaves `(tercero_id, cuenta_id)` → `terceros.terceros` y `(empresa_id, cuenta_id)` → `core.empresas` |
| `entregado_a` | text ≤150 | no | A quién se le dio. En un pago de Planilla, quién lo recibió para repartirlo, no el trabajador (§7.6) |
| `motivo` | text ≤300 | sí | Obligatorio en `dueno`, `otro` y `cambio_a_efectivo`; con fecha anterior a hoy; cuando `salidas.fecha_anterior_a_un_conteo` es `motivo` y aplica (§7.2); y en un `gasto` sobre el tope que no lleva foto (§7.5) |
| `foto_archivo_id` | uuid | sí | → `core.archivos` `(id, empresa_id)`; solo en `gasto`. Único parcial: una foto respalda una sola salida. Regla en §7.5 |
| `sobre_el_tope` | boolean | no | `false` por omisión. Si al registrarla pasó el tope del día. El reporte la necesita para «gastos sobre el tope sin foto», porque el tope puede cambiar después. La calcula el servidor, la API no la recibe y no se puede actualizar |
| `autorizacion_id` | uuid | sí | → `autorizaciones_de_caja` |
| `clave_de_idempotencia`, `hash_del_contenido` | uuid / text | sí | Las dos o ninguna |
| `estado` | text | no | `vigente`, `anulado` |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion`, `fecha_de_anulacion` | — | sí | Todas si y solo si `anulado` |
| `autorizacion_de_anulacion_id` | uuid | sí | Solo si `anulado` |

Checks propios: `pago_registrado` ⇔ exactamente uno de los tres documentos; `cambio_a_efectivo` ⇒ `efectivo = 0` y `cheques > 0`; `fondo_de_caja` y pago o anticipo de Planilla ⇒ `cheques = 0`; `foto_archivo_id` ⇒ `gasto`; `fecha_de_anulacion >= fecha`.

Índices: `(empresa_id, fecha)`; `(empresa_id, creado_por, fecha)`; `(empresa_id, creado_por, creado_en)`; único parcial `(empresa_id, cuenta_normalizada, boleta_normalizada) where destino = 'banco' and estado = 'vigente'`; único parcial `(empresa_id, clave_de_idempotencia)`; `(empresa_id, nit_del_emisor, fecha) where estado = 'vigente'`; parcial por cada llave opcional, y por verificar: `(empresa_id, fecha) where destino = 'banco' and verificada_en is null and estado = 'vigente'`.

### 5.2 `salidas_de_valores_cheques` (nueva)

`salida_id`, `cobro_id`, `pago_de_venta_id`, `ajuste_id` (exactamente uno de los tres últimos), `monto numeric(14,2) > 0`, `vigente boolean not null default true`. Tres únicos parciales, uno por origen, `where vigente`. La suma de `monto` es igual a `salidas_de_valores.cheques` (la valida el caso de uso; un cheque sale entero).

### 5.3 `conteos_de_valores` (nueva)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `fecha` | date | no | Siempre es el día de Guatemala de `contado_en`; la pone el servidor y la API no la recibe. Lo esperado es el saldo a esa fecha, leído con el candado puesto |
| `contado_en` | timestamptz | no | `clock_timestamp()` **después** de tomar el candado del dinero |
| `efectivo_contado`, `cheques_contados` | numeric(14,2) | no | ≥ 0 |
| `efectivo_esperado`, `cheques_esperados` | numeric(14,2) | no | El esperado puede ser negativo |
| `efectivo_entradas_al_contar`, `efectivo_bajas_al_contar` | numeric(14,2) | no | ≥ 0; check `efectivo_esperado = entradas − bajas` |
| `diferencia_de_efectivo`, `diferencia_de_cheques` | numeric(14,2) | no | check: contado − esperado |
| `contado_por` | text ≤150 | **sí** | Texto libre: quién contó, si no fue quien registra; nulo si fue él. No da ni quita vetos |
| `podia_ver_lo_esperado`, `manejo_el_dinero` | boolean | no | Los calcula el servidor |
| `motivo_de_diferencia` / `motivo_escrito_por` | text ≤300 / uuid | sí | Los dos o ninguno |
| `clave_de_idempotencia`, `hash_del_contenido` | — | sí | Las dos o ninguna |

Índices: `(empresa_id, contado_en desc)`, `(empresa_id, fecha)`, único parcial de idempotencia. Un conteo no se edita ni se anula: si salió mal, se cuenta de nuevo.

**Cierre del mes anterior.** Un conteo del día 1 al 15 vale además como el conteo del mes anterior, **solo en el reporte**, que muestra el saldo al último día de ese mes y lo que entró y salió hasta el conteo.

**`conteos_de_valores_cheques`** (nueva): `conteo_id`, `numero` ≤30, `banco` ≤60, `monto > 0`, y la coincidencia que halla el servidor: `cobro_id`, `pago_de_venta_id`, `ajuste_id` (a lo más uno). Coincide por número normalizado y monto; el banco solo desempata, porque «BI» y «Banco Industrial» son lo mismo. La coincidencia solo se muestra con `reportes-de-cartera.ver`.

### 5.4 `ajustes_de_conteo` (nueva)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `conteo_id` | uuid | no | |
| `fecha` | date | no | La del conteo (copiada, para la pieza de saldo) |
| `medio` | text | no | `efectivo`, `cheque` |
| `tipo` | text | no | `faltante`, `sobrante`, `dinero_del_dueno`, `saldo_inicial` |
| `monto` | numeric(14,2) | no | > 0; el tipo da el signo (solo `faltante` baja) |
| `destino_del_faltante` | text | sí | `perdida`, `cobrar_al_responsable`; si y solo si `faltante` |
| `tercero_id`, `cuenta_id` | uuid | sí | Obligatorias si `cobrar_al_responsable`; opcionales en `dinero_del_dueno`; nulas en lo demás |
| `numero_de_denuncia` | text ≤60 | sí | Solo con `perdida` |
| `cobro_id`, `pago_de_venta_id`, `cheque_de_ajuste_id` | uuid | sí | Cheque faltante: exactamente uno. El último es un cheque que entró por otro ajuste |
| `cheque_contado_id` | uuid | sí | → `conteos_de_valores_cheques`; si y solo si el cheque entra |
| `motivo` | text ≤300 | no | |
| `autorizacion_id` | uuid | sí | → `autorizaciones_de_caja`. Nulo solo bajo el tope de ajuste (§7.8). Check: `tipo in ('faltante', 'sobrante') or autorizacion_id is not null` |
| `estado` y anulación | — | — | Como en §5.1 |

Checks: `dinero_del_dueno` ⇒ `medio = 'efectivo'`. Únicos parciales `where estado = 'vigente'`: `(conteo_id, tipo)` en efectivo; uno por cada referencia de cheque; `(empresa_id)` con `tipo = 'saldo_inicial' and medio = 'efectivo'` (uno por empresa). Índice `(empresa_id, creado_por, creado_en) where estado = 'vigente'`, para el tope del día.

### 5.5 Tablas que cambian

- `depositos_de_efectivo`: suma `sobre_el_conteo numeric(14,2) not null default 0` (≥ 0). El check del motivo se recrea: `(exceso > 0 or sobre_el_tope_de_hoy > 0 or sobre_el_conteo > 0) = (motivo_de_exceso is not null)`. Los datos existentes cumplen con 0. No sale en la API a quien solo tiene `cobros.ver`.
- `conceptos_de_caja`: suma `clave_de_sistema text null` (`fondo_de_caja`, tipo ingreso; `jornales_de_cultivos`, tipo gasto), único parcial `(empresa_id, clave_de_sistema)`, columna protegida con `core.proteger_columnas` (el patrón de `medios_de_pago`). Un concepto de sistema no se elimina ni cambia de tipo; sí de nombre.
- `autorizaciones_de_caja`: el check de acciones suma `dar_salida`, `anular_salida`, `ajustar_conteo`. La migración de E suma `cambiar_pago_de_devolucion`.
- `devoluciones` no cambia de forma: la devolución en efectivo sin turno solo gana el límite de §7.2.

**Datos existentes.** No hay relleno. Los conceptos de sistema se crean en la siembra perezosa, que hoy solo actúa si la empresa no tiene **ninguno**: debe pasar a completar los que falten por clave. Si ya hay uno con el mismo nombre, el de sistema se llama «Fondo de caja (sistema)».

---

## 6. RLS, funciones, disparadores y privilegios

### 6.1 Privilegios (`restricciones-de-ventas-y-cobros.ts`)

`ANULACION` = `estado, anulado_en, anulado_por, motivo_de_anulacion`; `SELLO` = `actualizado_en, actualizado_por`.

| Tabla | Sin | Actualizar solo |
|---|---|---|
| `salidas_de_valores` | delete | `verificada_en, verificada_por, fecha_de_anulacion, autorizacion_de_anulacion_id`, ANULACION, SELLO |
| `salidas_de_valores_cheques` | delete | `vigente`, SELLO |
| `conteos_de_valores` | delete | `motivo_de_diferencia, motivo_escrito_por`, SELLO |
| `conteos_de_valores_cheques` | update, delete | — |
| `ajustes_de_conteo` | delete | `fecha_de_anulacion, autorizacion_de_anulacion_id`, ANULACION, SELLO |
| `devoluciones_de_ventas_por_banco` (E) | delete | `vigente`, SELLO |

### 6.2 Funciones `security definer`

Las dos: `stable`, `search_path = pg_catalog, pg_temp`, `row_security = off`, filtran `empresa_id = app.empresa_id` en **cada** tabla unida, vacías sin esa variable, `revoke execute … from public`, declaradas en `core/base-datos/ejecucion-de-funciones.ts`.

1. `cuentas_por_cobrar.manejaron_el_dinero_guardado(p_desde timestamptz) returns setof uuid`. Quienes vendieron o cobraron sin caja, devolvieron en efectivo, depositaron, dieron salida **o anularon** algo de eso desde `p_desde` (nulo: desde siempre). Hace falta porque la RLS de la caja directa esconde las ventas ajenas. `seguridad` aceptó que incluya a quien anuló ([S2]): anular también cambia lo esperado. Devuelve solo ids, y ninguna respuesta de la API los muestra.
2. `cuentas_por_cobrar.cheques_del_dinero_guardado(p_fecha date)`. Los cheques que siguen guardados: origen, id, número, banco, monto y fecha; **sin** cliente ni número de venta. La usan la lista de cheques, el conteo y la validación al guardar.
   *Se aparta de C-11* («leer el pago de venta con RLS»): si se leyera con RLS, quien no ve las ventas ajenas de la directa no podría llevar esos cheques al banco. A cambio, no devuelve ningún dato del cliente. **`seguridad` lo aceptó ([S1])** con estas condiciones: la lista solo sale por la ruta con `salidas-de-valores.crear`; el conteo no la devuelve ni dice qué cheque coincidió; y un cheque ajeno, inexistente o ya usado da el mismo error.

### 6.3 Disparadores

- `cuentas_por_cobrar.solo_se_anula()` (nuevo): `estado` solo pasa de `vigente` a `anulado`; `vigente` solo de `true` a `false`. En las tablas de salidas, sus cheques, ajustes y la de E.
- `cuentas_por_cobrar.anotar_una_sola_vez()` (existe): en `verificada_en, verificada_por`, `motivo_de_diferencia, motivo_escrito_por`, `fecha_de_anulacion, autorizacion_de_anulacion_id, anulado_en, anulado_por`.
- `core.recursos_de_auditoria_permanente`: `cuentas-por-cobrar.salidas-de-valores`, `.conteos-de-valores`, `.ajustes-de-conteo`.

### 6.4 Migraciones

Hoy Ventas y cobros termina en `0038`: CXC-DG-A2 ya se unió sin migración propia y ningún worktree tiene una `0039`. El número final lo da el orden de unión.

| Número | Nombre | Tipo |
|---|---|---|
| `0039` | `cxc_dg_c_salidas_y_conteos` | Generada: §5.1 a §5.5 |
| `0040` | `cxc_dg_c_funciones_y_disparadores` | `--custom`: §6.2, §6.3, protección de `clave_de_sistema` |
| `0041` | `cxc_dg_e_devoluciones_por_banco` | Generada, con la acción nueva en el check de `autorizaciones_de_caja`; sus disparadores y la auditoría, en `0042` (`--custom`) |

Planilla (hoy termina en `0143`), Libro de compras (`0047`) y core (`0051`) **no necesitan migración**: solo contratos y casos de uso. `cuentas-por-cobrar/modulo.ts` suma `planilla` a `usaTablasDe`; no hay ciclo (Planilla usa `terceros` y `bancos`).

---

## 7. Reglas

### 7.1 Destinos

| Destino | Lleva | Otra persona | Particular |
|---|---|---|---|
| `banco` | Efectivo y cheques | No, salvo §7.2 | Banco, cuenta y boleta. Queda «por verificar». El monto es el de la boleta; lo que falte sigue guardado y sale en el conteo. Con Bancos activo, solo dinero llevado **antes** del inicio de la cuenta bancaria |
| `gasto` | Efectivo y cheques | Sobre el tope del día, y §7.2 | Concepto y comprobante (§7.5) |
| `pago_registrado` | Efectivo; cheques de clientes solo en compras | Sobre el tope del día, y §7.2 | §7.6 y §9.2 |
| `dueno` | Efectivo y cheques | Configurable* | Motivo; tercero opcional |
| `fondo_de_caja` | Efectivo | Configurable* | Caja con turno, no directa. Al entrar al turno se anota como ingreso con el concepto de sistema |
| `cambio_a_efectivo` | Solo cheques enteros | Configurable* | Baja los cheques y sube el efectivo por lo mismo y con la misma fecha. No hace partida |
| `otro` | Efectivo y cheques | Configurable* | Motivo |

\* Pide otra persona si está en `salidas.destinos_con_otra_persona` (por omisión, los cuatro). Un destino que se quite de la lista no queda libre: suma en el tope de gasto del día (§7.4).

El fondo de caja y los pagos de Planilla salen solo en efectivo. Si solo hay cheques, primero se registra `cambio_a_efectivo`.

### 7.2 Fecha y faltante pendiente

Una salida no es futura. Si su mes está cerrado (`contabilidad.estado_de_la_fecha`), se rechaza. Sin Contabilidad toda fecha está abierta. Toda anulación lleva la fecha de hoy.

```
faltante pendiente = max(0, −diferencia_de_efectivo
   − (bajas netas hoy − efectivo_bajas_al_contar)
   − max(0, efectivo_entradas_al_contar − entradas netas hoy)
   − «No se cobró» en efectivo registrados después de contado_en con fecha posterior
     a la del conteo, de cobros o ventas con fecha igual o anterior a la del conteo)
```

«Bajas netas hoy» y «entradas netas hoy» son las que tienen fecha hasta la del conteo, calculadas en este momento. El último renglón pide fecha posterior para no restar dos veces los «No se cobró» del mismo día.

Es siempre el del **último** conteo. «Bajas» y «entradas» son **netas**: un hecho y su reversa con la **misma fecha** no cuentan; de lo contrario, «Corregir depósito» para cambiar la boleta sumaría dos bajas y taparía el pendiente. El ajuste vigente cuenta como baja, así que un faltante ajustado deja pendiente 0.00.

| Lo que se anota | Fecha anterior a la del conteo | Misma fecha |
|---|---|---|
| Salida | Otra persona o motivo*; efectivo ≤ pendiente; no puede llevar un cheque contado en ese conteo | Otra persona o motivo*, si hay pendiente |
| Devolución en efectivo sin turno | Efectivo ≤ pendiente | Sin cambio |
| Depósito, `monto_sin_recibo` | ≤ min(tope actual, max(0, pendiente − efectivo de los recibos marcados)) | Sin cambio |
| Depósito, recibos marcados | Siempre se admiten; lo que pase del pendiente va a `sobre_el_conteo` y pide motivo | Sin cambio |

\* Según `salidas.fecha_anterior_a_un_conteo`. `otra_persona` (omisión): la pide en **todos** los destinos, también en `gasto` y `pago_registrado` bajo el tope. `motivo`: basta el motivo y sale en el reporte; no quita la otra persona que se pida por el tope o por el destino. Los límites de efectivo de esta tabla son fijos: evitan contar dos veces el mismo dinero.

Otro conteo no libera las salidas anteriores: su fecha también es la de hoy.

Además, toda salida respeta `menorSaldo(fecha, hoy)`: el saldo no queda negativo ningún día.

Una venta o un cobro con fecha anterior a un **sobrante** ajustado no se detiene: avisa y sale en el reporte.

### 7.3 Saldo

`renglonesHasta(hasta)` suma conceptos: `salida`, `salida_anulada`, `cambio_a_efectivo` (dos renglones), `cambio_a_efectivo_anulado`, `ajuste`, `ajuste_anulado`. El ajuste cuenta en la fecha del conteo y su reversa, en la de anulación. Un `recibo_anulado` por rechazo **no resta** el cheque si ese cheque está en una salida vigente. `restoAl` descuenta las salidas y ajustes de efectivo, para que nunca queden sumados dos veces con los recibos pendientes.

### 7.4 Tope de gasto

`movimientos.tope_de_gasto` deja de tener `requiereModulo: 'bancos'`. Para la persona de la sesión se suman sus salidas vigentes `gasto`, `pago_registrado` y las de los destinos que la empresa quitó de `salidas.destinos_con_otra_persona`, de dos formas: las de la misma `fecha`, y las registradas el mismo día de Guatemala. Rige la mayor más la nueva; si **supera** el tope, pide otra persona. Con tope 0 (el de omisión), siempre pide.

### 7.5 Gasto

**Foto.** Solo en `gasto`, cuando se pasa el tope del día, según `salidas.foto_del_gasto`:

| Valor | Con comprobante (`factura`, `recibo`, `otro`) | Con `ninguno` |
|---|---|---|
| `foto_o_motivo` (omisión) | La foto, o escribir en `motivo` por qué no hay | Basta el motivo |
| `exigir` | La foto | Basta el motivo |
| `no_pedir` | Nada | Nada |

El motivo se guarda en `motivo`, obligatorio en ese caso. El reporte marca los gastos sobre el tope sin foto. En `pago_registrado` no se pide. La caja con turno sigue como está.

- `POST /salidas-de-valores/fotos`, con `salidas-de-valores.crear`, `limitarSubidas` y `documentos.revisar`. Guarda con `recursoDueno: 'cuentas-por-cobrar.salidas-de-valores'`. No depende de la función `caja`.
- `GET /salidas-de-valores/:id/foto`, con `salidas-de-valores.ver`, abre con `abrirDocumentoAdjunto` y ese mismo recurso. Al registrar, `exigirNuevo` bloquea el archivo y comprueba que sea de la empresa, de ese recurso y que no esté usado; si no, responde igual que si no existiera.

**NIT.** Obligatorio solo con `factura`. Ayuda: «Si el papel no trae NIT, escoja Otro».

Avisos, ninguno bloquea:

1. `recibo`, `otro` o `ninguno`: «Sin factura, este gasto puede no ser deducible».
2. `factura` sin Libro de compras: «El IVA de esta factura no se toma como crédito fiscal aquí. Guarde la factura y désela a su contador».
3. Mismo NIT, serie y número en otra salida vigente: «Esta factura ya está en la salida 2027-14».
4. Siempre, como ayuda: «Para impuestos, IGSS o cuotas de un préstamo use Otro».

Con Libro de compras activo, el servidor **rechaza** `gasto` con `factura`: la factura se registra allá y se paga con `pago_registrado`; la ventana lo ofrece. Concepto de sistema **«Jornales de Cultivos»**: solo con Cultivos activo y Planilla apagada; aviso «El costo ya está en la siembra: aquí solo se anota el pago».

Toda salida imprime el **«Comprobante de salida de dinero»**: número, fecha, destino, monto, a quién, motivo y firma. Pie: «Documento de control interno. No es factura».

### 7.6 Pago ya registrado

- **Planilla**: pagos y anticipos vigentes con forma `efectivo_sin_banco`. Propone la fecha del pago; no puede ser anterior. No se pide otro comprobante. Se muestra solo «Pago del 15/01/2027, 8 recibos», sin nombres. Si es un solo recibo, «Pago del 15/01/2027», sin la cantidad; un anticipo, «Anticipo del 15/01/2027». Así, quien solo tiene `salidas-de-valores.ver` no liga un monto con una persona. Ayuda de «A quién se le dio»: «Escriba quién recibió el dinero para repartirlo, no el nombre del trabajador».
- **Compras**: solo documentos vigentes, en quetzales, cuyo destino no los paga y sin marcar como procesados. Admite pagos parciales, con efectivo o cheques de clientes; con cheque avisa: «Revise que el cheque se pueda endosar».
- **Pendiente de una compra**: total − retenciones − notas de crédito − salidas vigentes, **sin contar los cheques de esas salidas que el banco rechazó**. Esos cheques tampoco suman en la bancarización. La salida muestra «Un cheque de esta salida fue rechazado: vuelve a deber Q[monto]».
- **Bancarización**: suma lo pagado a ese proveedor en el mes, más esta salida; si **llega** al umbral, avisa. Aquí nunca bloquea: el dinero ya salió, y rechazarlo obligaría a no anotarlo.
  - Al evaluar y al contestar `pagado_al_proveedor_en_el_mes`, cada salida cuenta **antes de retenciones**: monto × (total − notas de crédito) ÷ (total − notas de crédito − retenciones), en centavos. La última salida, la que salda el documento, lleva la diferencia hasta completar total − notas de crédito. Es el criterio prudente que ya usa Libro de compras. Efectivo y cheques de clientes cuentan como efectivo: el cheque endosado de un cliente no es un pago bancarizado ([C2]).
  - Con Libro de compras activo se usa su orden `libro-de-compras.evaluar_bancarizacion`, que ya existe, toma un candado por proveedor y suma efectivo y banco. Se muestra el `mensaje` que devuelve; si su resultado es «bloquear», aquí es un aviso. Ventas y cobros contesta además `libro-de-compras.pagado_al_proveedor_en_el_mes`.
  - Con el Libro apagado, suma propia por NIT contra `libro-de-compras.bancarizacion.umbral`, que agrega `cuentas-por-cobrar` a su `conAlgunModulo`. Solo entonces se usa el texto de §11.3.
  - El umbral es uno solo para todos los módulos. Su vigencia por fecha se agrega después, para todos los que lo usan y a más tardar cuando la ley cambie la cifra.

### 7.7 Conteo a ciegas

- La respuesta al guardar trae solo id, fecha y hora. Con `reportes-de-cartera.ver`, también lo esperado y la diferencia. La respuesta es **idéntica** cuadre o no; un cheque que no se esperaba se acepta sin decirlo.
- `podia_ver_lo_esperado`: tiene alguno de `reportes-de-cartera.ver`, `cobros.depositar-efectivo`, `cobros.anular-deposito-de-efectivo`, `salidas-de-valores.crear`, `devoluciones.crear` (el rechazo por faltante pendiente deja averiguar la diferencia probando montos), `ajustes-de-conteo.crear`, `ajustes-de-conteo.anular` o `ventas.anular` (siempre: al anular, CXC-DG-A2 ya avisa «Quizá ya se depositó», y ese sí o no deja tantear el efectivo guardado).
- **`manejo_el_dinero`**: quien registra aparece en la función de §6.2 desde el `contado_en` del último conteo **de referencia**: el que registró alguien con `manejo_el_dinero = false` y que quedó sin diferencia o con toda su diferencia ajustada y vigente, en efectivo y en cheques. Si no hay, desde siempre. Así, contar dos veces seguidas no borra el rastro.
- **Si manejó el dinero**, según `conteos.quien_manejo_el_dinero`: `avisar` (omisión) avisa y va al reporte; `exigir_otra_persona` rechaza el conteo mientras otra persona activa pueda hacerlo. «Pueda» quiere decir que tiene `conteos-de-valores.crear` y no manejó el dinero desde la misma fecha [N2]. Sale de la misma lista de usuarios activos que usan las autorizaciones, que ya excluye al superacceso. Si nadie más puede, solo avisa.
- **«Quien contó» es siempre `creado_por`.** `contado_por` es texto libre; el reporte muestra los dos.
- No se recibe `fecha`: mandarla se rechaza.
- Repetir el envío con la misma clave da la misma respuesta ciega.

### 7.8 Ajuste

- Solo el **último** conteo, y solo si las entradas **y** las bajas netas hasta su fecha siguen iguales a las guardadas, sin contar los ajustes de ese mismo conteo. Vale para todos los tipos. Tampoco se ajusta si después de `contado_en` se registró, con cualquier fecha, un «No se cobró» en efectivo de un cobro o venta con fecha igual o anterior a la del conteo. Un faltante en efectivo no pasa de `menorSaldo(fecha del conteo, hoy)`. Si algo no se cumple: «Después de este conteo se anotaron movimientos. Cuente de nuevo».
- **Cheques.** Las cifras de entradas y bajas son solo de efectivo; cada cheque se comprueba aparte, con el candado puesto.
  - **El que falta** cumple las cuatro: (a) entró con fecha igual o anterior a la del conteo; (b) se registró antes de `contado_en`; (c) ninguna fila de `conteos_de_valores_cheques` de ese conteo coincidió con él; (d) sigue guardado (función de §6.2).
  - **El que entra** es una fila de ese mismo conteo que no coincidió al contar y que tampoco coincide ahora con un cheque guardado.
  - Si falla (c): «Ese cheque sí se contó». Si falla otra: «Después de este conteo se anotaron movimientos. Cuente de nuevo».
- **Otra persona.** Se pide según `conteos.tope_de_ajuste_sin_autorizacion` (0.00 por omisión: siempre). El tope se compara con la suma, en valor absoluto, de los ajustes vigentes `faltante` y `sobrante` que **esa persona** registró ese día de Guatemala, en efectivo y cheques, más los de la operación nueva. Se mide con el candado puesto. Si **supera** el tope, pide otra persona. `dinero_del_dueno`, `saldo_inicial` y anular un ajuste la piden siempre. El reporte lista los ajustes sin autorización.
- El efectivo va en una operación con `partes`: una fila por tipo, misma autorización, y la suma es la diferencia exacta. Los cheques, uno por uno.
- **Faltante**: hay que decir a dónde va, sin valor propuesto. Es un dato contable, por eso no es configurable. Antes de las dos opciones, la ventana ofrece otra salida: «¿Lo tomó el dueño o fue un gasto que no se anotó? Regístrelo como salida y no lo ajuste». «Cobrar al responsable» deja una cuenta por cobrar a esa persona; **no** se descuenta del salario. **No crea un cargo en Cartera**: el saldo es el propio ajuste vigente, que sale en el reporte, y la partida la hace VCJ-12. Con un cargo saldría dos veces y se cobraría por otro lado. Mientras se averigua, no se ajusta.
  - Si la persona lo repone, se **anula el ajuste** con fecha de hoy: el dinero vuelve al saldo y la cuenta por cobrar baja. Si repone solo una parte, se anula, se cuenta de nuevo y se ajusta lo que falte. El reporte lista «Faltantes por cobrar al responsable», con persona, monto y fecha.
- **Sobrante**: antes de guardar pregunta si es una venta o un cobro que no se anotó.
- **Dinero del dueño**: solo si lo esperado es negativo, y hasta ese monto. Nunca es ingreso.
- **Saldo inicial**: vale en cualquier conteo del **día del primero**, o para reemplazar uno anulado si no hay otro ajuste vigente. Nunca es ingreso. Sin esto, un «cuente de nuevo» dejaría a la empresa sin poder anotarlo.
- **Anular**: con fecha de hoy y otra persona. No se anula un ajuste que subió dinero si ese dinero o ese cheque ya salió. Un ajuste anulado no se rehace: se cuenta de nuevo.
- **Enero**: un ajuste de un conteo de los primeros 15 días de enero sale en el reporte y en los avisos de cierre de Contabilidad. El sistema no lo pasa solo al año anterior.

### 7.9 Cheques que ya no están

| Situación | «Su mismo cheque» / «No se cobró» | Anular con otro medio | Rechazo del banco |
|---|---|---|---|
| Salió (cualquier destino, menos cambio) | No | Sí; la salida queda | Sí; `cobro_rechazado` lleva `salidaId` y `salidaDestino` |
| Salió por `cambio_a_efectivo` | No | Sí | No, hasta anular el cambio |
| Se ajustó como faltante | No | No, hasta anular el ajuste | No, hasta anular el ajuste |

Un recibo que se anula sin decir con qué se regresó se rechaza si su cheque salió. No se anula una salida que lleve un cheque rechazado después.

### 7.10 Casos de uso

`SubirFotoDeSalida`, `AbrirFotoDeSalida`, `DarSalida`, `VerificarSalida`, `AnularSalida`, `ListarSalidas`, `ObtenerSalida`, `ObtenerComprobanteDeSalida`, `ListarChequesGuardados`, `ListarPagosPorEntregar`, `ContarElDinero`, `ListarConteos`, `ObtenerConteo`, `EscribirMotivoDeDiferencia`, `RegistrarAjusteDeConteo`, `AnularAjusteDeConteo`; y `AtenderPagoDePlanillaPorAnular` y `AtenderDocumentoDeCompraPorCambiar` (manejadores `exento`). Los que escriben dinero, y también contar, llevan `bajandoElDinero(segunLaOperacion(...))`.

Dominio puro: `faltante-pendiente.ts`, `destinos-de-salida.ts`, `partes-del-ajuste.ts`, `coincidencia-de-cheques.ts`, `tope-de-gasto-del-dia.ts`, `tope-de-ajuste-del-dia.ts`, `conteo-de-referencia.ts`, `valor-antes-de-retenciones.ts`. Puertos nuevos: `ConteosDelDinero` (último conteo, bajas y entradas netas hasta una fecha), `SalidasDeValores`, `AjustesDeConteo`, `PagosPorEntregar`.

---

## 8. Otra persona

### 8.1 Acciones

| Acción | Permiso de quien autoriza | Notas |
|---|---|---|
| `dar_salida` | `salidas-de-valores.crear` | Por el destino (§7.1), el tope del día (§7.4) o la fecha (§7.2) |
| `anular_salida` | `salidas-de-valores.anular` | Se pide si la salida la pidió o si está verificada |
| `ajustar_conteo` | `ajustes-de-conteo.crear` (o `.anular`) **y** `reportes-de-cartera.ver` | Sobre el tope de ajuste; siempre en `dinero_del_dueno`, `saldo_inicial` y al anular (§7.8) |
| `cambiar_pago_de_devolucion` (E) | `ventas.anular`, más `permisosParaAutorizar` si Bancos pide aprobación | §13.5 |

La solicitud lleva los datos (`salida`, `anulacionDeSalida`, `ajusteDeConteo` y, en E, `cambioDePagoDeDevolucion`), nunca la huella ni el monto; sin ellos, `OperacionDeAutorizacionIncompleta`. El servidor arma la huella al pedir y al gastar. Antes de medir se exige el permiso a quien pide. Se guardan con la caja directa de la empresa, porque `caja_id` es obligatoria. Vigencia, un solo uso y bloqueo: los actuales.

### 8.2 Quién no puede

En `ajustar_conteo` no autoriza quien manejó el dinero desde el conteo de referencia (§7.7) ni quien registró **cualquier** conteo desde entonces, **mientras otra persona activa (incluida quien pide) sí pueda**. Si es la única, se autoaprueba y queda marcada. Para verificar una salida al banco, igual: no quien la registró, si otra activa tiene `.verificar`. Se revisa al pedir y **otra vez** al gastar.

### 8.3 Huellas (sha-256, versión 1)

- `dar_salida`: versión, acción, fecha, destino, banco, cuenta, boleta, cuenta bancaria, concepto, tipo, serie, número, fecha, NIT y emisor del comprobante, pago, anticipo o documento, caja, tercero, efectivo, cheques ordenados con su monto, total, a quién, motivo y foto.
- `anular_salida`: versión, acción, salida y motivo.
- `ajustar_conteo`: versión, registrar o anular, conteo (o ajuste), medio, partes ordenadas (tipo y monto), destino del faltante, tercero, denuncia, cheque y motivo.
- `cambiar_pago_de_devolucion`: §13.5.

### 8.4 Que una empresa de una o dos personas no se trabe

- **Una persona:** se autoaprueba en salidas, ajustes, anulaciones y verificación, y queda marcada. La excepción es la aprobación de Bancos, que ya decidió el dueño.
- **Dos personas:** por eso A-5 va primero.
- **Bloqueo de 30 días (VU-P8):** rige mientras el dueño no conteste la pregunta del apartado 16. El mensaje dice hasta qué fecha dura y cómo salir: darle el permiso a alguien de confianza.
- Cuando se pide otra persona, el mensaje dice los **nombres** de quienes sí pueden autorizar. Se dan solo después de comprobar el permiso de quien pide, y nunca el usuario de inicio de sesión.
- Ayuda de los permisos: «Si le da este permiso a su contador externo, él contará como otra persona y usted ya no podrá autorizarse solo».

### 8.5 Lo que es fijo, y por qué

Nada de esto es exigencia de ley; es control interno o cuadre de cifras.

- No sacar más dinero del que hay, no usar dos veces un cheque o una boleta y no pagar más que el documento: sin eso el saldo sería falso.
- Conteo a ciegas, rastro permanente y reporte que no se apaga: decididos el 23-dic-2026. No detienen a quien trabaja solo.
- Autorizar exactamente lo que se paga y no autorizar con una contraseña puesta por otro: decisiones del dueño.

---

## 9. Candados y convivencia con otros módulos

### 9.1 Orden único

funciones → dinero guardado → pago de Planilla o documento de compra → turno del proveedor → venta → recibos (por id) → cargos (por id) → turno → autorización → Bancos. El turno del proveedor lo toma `libro-de-compras.evaluar_bancarizacion` (`pg_advisory_xact_lock` por empresa y proveedor), por eso se llama después de bloquear el documento de compra. Los avisos de Bancos **no** toman el candado del dinero. «Cambiar el pago de la devolución» no mueve dinero guardado y no lo toma: venta → su fila vigente → movimiento de Bancos → autorización → Bancos.

**Excepción: pagar y anular con el dinero guardado (CXC-DG-G, §31).** Ahí el dinero va de último: retiro (si lo hay) → pago → turno del proveedor → contraseñas → cargos → funciones → dinero guardado → contabilización. Hoy no choca con el orden de arriba porque ninguna salida bloquea documentos de compra. Si algún día una salida de gasto toca una compra, primero hay que igualar los dos órdenes.

### 9.2 Contratos nuevos

| Contrato | Dueño | Qué hace |
|---|---|---|
| `planilla.pagos_en_efectivo_sin_banco` (pregunta) | Planilla | Pagos y anticipos por entregar. Exige `planilla.pagos.ver` y `planilla.montos.ver`; para anticipos, `planilla.descuentos.ver`. Solo los que la persona ve **completos** |
| `planilla.bloquear_pago_en_efectivo` (orden) | Planilla | `for share` sobre la fila; repite los permisos y devuelve fecha, monto y estado. Ajeno: «no encontrado» |
| `planilla.pago_por_anular` (aviso, vetable) | Planilla | Al anular un pago, y al anular **o corregir** un anticipo. Con su fila bloqueada y antes de cambiar nada |
| `libro-de-compras.documentos_sin_pagador` (pregunta) | Libro de compras | Exige `libro-de-compras.documentos.ver` |
| `libro-de-compras.bloquear_documento_sin_pagador` (orden) | Libro de compras | `for share`; devuelve total, retenciones, notas de crédito, moneda, destino y proveedor. Repite el permiso `libro-de-compras.documentos.ver`; sin él, o si es ajeno, «no encontrado» |
| `libro-de-compras.documento_por_procesar` (aviso, vetable) | Libro de compras | Desde `marcar_procesado(true)` |

Ventas y cobros escucha además `documento_por_anular` y `documento_por_eliminar`, que ya existen. Si la anulación viene del emisor (`fel_anulada_por_el_emisor`) no se veta: la salida queda y el reporte la marca.

Por qué no hay carrera: si la anulación bloqueó primero, la salida espera y al leer ve «anulado»; si la salida bloqueó primero, la anulación espera y al leer ve la salida vigente. El manejador no toma el candado del dinero, así que no hay abrazo mortal.

**Límites conocidos.** (1) Los avisos solo llegan si Ventas y cobros está activo. Con el módulo apagado se podría anular un pago que tiene salida; el reporte lista las salidas cuyo documento ya no está vigente. (2) Hoy no existe un caso de uso para cambiar el destino de un documento de compra; cuando exista debe usar el mismo aviso.

### 9.3 Bancos

Al encender Bancos se pide un conteo (como ya decía el apartado 9). CXC-DG-D: al pagar jornales o planilla con dinero guardado y Bancos activo hay **una** partida, Sueldos por pagar contra VpD, sin movimiento en Bancos.

---

## 10. Permisos, soporte, auditoría, configuración y Excel

**Permisos** (prefijo `cuentas-por-cobrar.`): `salidas-de-valores.ver`, `.crear`, `.verificar`, `.anular`; `conteos-de-valores.ver`, `.crear`; `ajustes-de-conteo.crear`, `.anular` (ambos exigen también `reportes-de-cartera.ver`). Ninguno se reparte a roles existentes por migración: con «acceso total» ya se tienen.

**Soporte** (`soloEmpresa`): los ocho menos los dos `.ver`. E no agrega permisos: usa `ventas.anular`, que ya es `soloEmpresa`.

**Recursos sensibles** (piden `reportes-de-cartera.ver`): `conteos-de-valores` y `ajustes-de-conteo`; `depositos-de-efectivo` ya lo es. Las autorizaciones de `ajustar_conteo` guardan `monto: null` en la auditoría.

**Auditoría permanente**: registrar, verificar, anular y escribir motivo, con quién autorizó y si fue autoaprobada.

**`registro-seguro.ts`** suma `cuenta`, `boleta`, `efectivo`, `cheques`, `efectivoContado`, `chequesContados`, `efectivoEsperado`, `chequesEsperados`, `numeroDeDenuncia` y `nitDelEmisor`.

**Configuración**: seis variables nuevas (§10.1). `movimientos.tope_de_gasto` pierde `requiereModulo`; `bancarizacion.umbral` amplía `conAlgunModulo`.

**Excel**: «Dinero guardado» es operación y no tiene. Todo sale en el reporte «Cobrado sin caja ni banco», que imprime y exporta con `reportes-de-cartera.exportar`.

### 10.1 Variables

Todas de nivel empresa y `auditada`, con el prefijo `cuentas-por-cobrar.`. Se cambian en «Controles de ventas y caja» con `controles.configurar`. Los nombres son propuestos.

| Variable | Valores | Predeterminado |
|---|---|---|
| `movimientos.tope_de_gasto` (ya existe) | Monto; `0.00`, siempre otra persona | `0.00` |
| `salidas.destinos_con_otra_persona` | Lista de `dueno`, `fondo_de_caja`, `cambio_a_efectivo`, `otro` | Los cuatro |
| `salidas.fecha_anterior_a_un_conteo` | `otra_persona`, `motivo` | `otra_persona` |
| `salidas.foto_del_gasto` | `no_pedir`, `foto_o_motivo`, `exigir` | `foto_o_motivo` |
| `conteos.quien_manejo_el_dinero` | `avisar`, `exigir_otra_persona` | `avisar` |
| `conteos.tope_de_ajuste_sin_autorizacion` | Monto **por persona y día**; `0.00`, siempre otra persona | `0.00` |
| `devoluciones.cambiar_pago_por_banco` (se declara en E) | `otra_persona`, `motivo` | `otra_persona` |

**Aflojar pide otra persona**, igual que subir un tope (CXC-TOPE); endurecer pide solo motivo. `topesSubidos` hoy solo compara montos y se amplía. Aflojar es:

- subir un tope;
- quitar un destino de la lista, aunque a la vez se agregue otro;
- pasar de `otra_persona` a `motivo`;
- pasar de `exigir` a `foto_o_motivo`, o de cualquiera de los dos a `no_pedir`;
- pasar de `exigir_otra_persona` a `avisar`.

Las variables se leen dentro de la transacción de la operación. Un cambio rige para lo que se registre después; no toca lo ya guardado.

---

## 11. API y pantallas

### 11.1 Rutas (`/api/cuentas-por-cobrar`)

| Ruta | Permiso |
|---|---|
| `GET /salidas-de-valores`, `GET /salidas-de-valores/:id`, `GET …/:id/comprobante` | `.ver` |
| `POST /salidas-de-valores` | `.crear` |
| `POST /salidas-de-valores/:id/verificar`, `…/anular` | `.verificar`, `.anular` |
| `POST /salidas-de-valores/fotos`; `GET /salidas-de-valores/:id/foto` | `.crear`; `.ver` |
| `GET /dinero-guardado/cheques`, `GET /dinero-guardado/pagos-por-entregar` | `salidas-de-valores.crear` |
| `GET /conteos-de-valores`, `GET …/:id`; `POST /conteos-de-valores` | `.ver`; `.crear` |
| `PUT /conteos-de-valores/:id/motivo` | `reportes-de-cartera.ver` |
| `POST /conteos-de-valores/:id/ajustes`; `POST /ajustes-de-conteo/:id/anular` | `ajustes-de-conteo.*` + reportes |
| `POST /ventas/:id/devolucion-por-banco/cambiar` (E) | `ventas.anular` |

### 11.2 Pantalla «Dinero guardado» (operación)

Se muestra con `salidas-de-valores.ver` o `conteos-de-valores.ver`. Arriba, los botones **«Dar salida»** y **«Contar»**; las tarjetas de saldo solo con `reportes-de-cartera.ver`. Debajo, dos listas: «Salidas» (con el filtro «Por verificar») y «Conteos».

- **Dar salida**: primero el destino, luego solo sus campos. Los cheques se marcan de una lista, sin total. Se reutilizan `VentanaDeAutorizacion`, `ConteoDeEfectivo` y `ChequesDelConteo`.
- **Contar**: efectivo por denominación y cheques uno por uno. Al terminar: «Conteo guardado: 08/01/2027, 17:40».
- **Ficha del conteo**: con reportes, lo esperado, la diferencia, el motivo y «Ajustar».
- **Ajustar**: explica la diferencia, pide las partes y, si hace falta, a la otra persona.
- **«Controles de ventas y caja»**: los controles nuevos de §10.1, cada uno con una frase que dice qué pasa si se afloja.

### 11.3 Textos

| Dónde | Texto |
|---|---|
| Efectivo insuficiente | «No hay tanto efectivo guardado en esa fecha.» |
| Fecha anterior al conteo | «Ese dinero ya se contó el 08/01/2027. Use una fecha posterior, cuente de nuevo o anule antes el ajuste de ese conteo.» |
| Lo mismo, si hay ajuste | Agrega: «Si este gasto es el faltante que se ajustó, anule el ajuste y anote el gasto con fecha de hoy; escriba en el motivo la fecha real.» |
| Mes cerrado | «Ese mes ya se cerró. Regístrela con fecha de hoy y escriba en el motivo qué día salió el dinero.» |
| Boleta repetida | «Esa boleta ya está en la salida 2027-14.» |
| Boleta en otra cuenta (aviso) | «Hay otra salida con esa boleta en otra cuenta. Revise que no sea la misma.» |
| Banco, ayuda | «Escriba lo que dice la boleta. Lo que falte sigue guardado y sale en el conteo.» |
| Bancarización, solo con Libro de compras apagado | «Este mes ya pagó Q25,000.00 en efectivo a [proveedor]. Desde Q30,000.00 al mes la ley pide pagar por banco; si no, puede perder el gasto y el crédito fiscal.» (cifra del parámetro) |
| Dueño, empresa jurídica | «El dinero de la sociedad no es del socio. Queda como cuenta por cobrar a su nombre. Si es reparto de utilidades, avise a su contador: paga 5 % de ISR.» |
| Dueño, sin dato fiscal | El mismo texto, empezando por «Si la empresa es una sociedad:» |
| Faltante, antes de las opciones | «¿Lo tomó el dueño o fue un gasto que no se anotó? Regístrelo como salida y no lo ajuste.» |
| Faltante | «¿Es una pérdida de la empresa o la paga el responsable? Si todavía lo está averiguando, no lo ajuste: seguirá a la vista en cada conteo.» |
| Pérdida | «Esta pérdida normalmente no es deducible. Si fue robo, guarde la denuncia y las pruebas presentadas.» |
| Responsable | «Queda como cuenta por cobrar a su nombre. No se descuenta del salario.» |
| Ajuste a cargo del responsable, en su ficha | «Si ya lo repuso, anule este ajuste. No lo anote como sobrante.» |
| Sobrante | «¿Es una venta o un cobro que no se anotó? Si lo es, regístrelo y no lo ajuste.» |
| Cheque que falta | «Pida al cliente que lo reponga. Ajústelo solo si ya no se puede cobrar.» |
| Venta o cobro anterior a un sobrante | «Ya hay un sobrante de Q[monto] ajustado el [fecha]. Si es este mismo dinero, anule el ajuste.» (el monto, solo con reportes) |
| Conteo movido | «Después de este conteo se anotaron movimientos. Cuente de nuevo.» |
| Ajustar como faltante un cheque contado | «Ese cheque sí se contó.» |
| Pago de Planilla, ayuda de «A quién se le dio» | «Escriba quién recibió el dinero para repartirlo, no el nombre del trabajador.» |
| Cheque cambiado y rechazado | «Ese cheque ya se cambió por efectivo. Si el banco no lo pagó, anule antes ese cambio.» |
| NIT, ayuda | «Si el papel no trae NIT, escoja Otro.» |
| Gasto sobre el tope sin foto | «Agregue la foto del comprobante o escriba por qué no la tiene.» |
| Compra pagada con cheque (aviso) | «Revise que el cheque se pueda endosar.» |
| Salida con cheque rechazado | «Un cheque de esta salida fue rechazado: vuelve a deber Q[monto].» |
| Cuenta quien manejó el dinero, si se exige otra persona | «Usted vendió, cobró o movió dinero desde el último conteo. Debe contar otra persona: [nombres].» |
| Cambiar el pago, declaración | Cheque: «El cheque anterior no se cobró». Nota de débito: «La transferencia anterior no salió o el banco la devolvió» |
| Cambiar el pago, movimiento marcado | «El banco ya pagó este movimiento, según la conciliación. No se puede cambiar.» |
| Planilla o compra con salida | «Este pago ya tiene una salida de dinero (2027-14). Anúlela antes.» |

**Leyes en pantalla** ([C3]): los textos no citan artículos, decretos ni plazos. El que devuelve la orden de Libro de compras es de ese módulo y no se cambia aquí. Antes de citar una ley sobre el pago de salarios con cheque o el endoso, la coteja `abogado-laboral-guatemala` o el contador.

El tipo de persona de la empresa sale de `libro_de_compras.datos_fiscales_de_empresa.tipo_de_persona` (`individual` o `juridica`), vigente a la fecha; se lee aunque ese módulo esté apagado, como ya hace `FotoFiscalDeLaEmpresaDrizzle`.

### 11.4 Reporte «Cobrado sin caja ni banco»

Secciones nuevas: salidas por destino; por verificar (cantidad, total y antigüedad, **siempre** visibles); conteos con hora, quién registró y quién contó, diferencia, «Tenía permisos para conocer lo esperado» y «Contó una persona que también cobró»; ajustes, con los que no llevaron autorización; «Faltantes por cobrar al responsable» (persona, monto y fecha); gastos sobre el tope sin foto; salidas de fecha anterior a un conteo registradas solo con motivo; salidas con un cheque rechazado; cambios del pago de una devolución (E), con medio, cuenta, referencia, beneficiario y «no negociable» antes y después, y marcados los que no llevaron autorización; autoaprobadas; anotado después de un conteo con fecha igual o anterior; depósitos con `sobre_el_conteo`; ventas y cobros anteriores a un sobrante; salidas cuyo documento ya no está vigente; ajustes de enero: «Ajuste de conteo del 08/01/2027 por Q[monto]. Si es de diciembre, su contador lo decide».

**Cierre del mes anterior:** para el conteo del día 1 al 15 muestra el saldo al último día del mes, más lo que entró y menos lo que salió hasta el conteo, y lo esperado ese día. Ejemplo: 1,000.00 + 500.00 = 1,500.00.

---

## 12. Contabilidad

### 12.1 Eventos

- `salida_de_valores_registrada` y `salida_de_valores_anulada`: salida, número, fecha (y fecha de anulación), destino, efectivo, cheques, concepto, comprobante con su fecha, documento enlazado, tercero, cuenta bancaria.
- `ajuste_de_conteo_registrado` y `…_anulado`: ajuste, conteo, fecha, medio, tipo, monto, destino del faltante, tercero.
- `cobro_rechazado` suma `salidaId` y `salidaDestino`, opcionales.
- El faltante que nace **al depositar** no pregunta destino: su evento lleva `perdida` por omisión.

### 12.2 Partidas (VCJ-12)

| Hecho | Debe | Haber |
|---|---|---|
| Cobrar | VpD | Clientes, Ventas o Anticipos |
| Depositar con Bancos | Cuenta bancaria (lo depositado) + Faltantes de caja | VpD (total) + Sobrantes de caja |
| Salida `banco` | `banco_sin_modulo` (verificar no hace partida) | VpD |
| Salida `gasto` | Gasto del concepto, por el total; sin factura, la cuenta que elija el contador o, si no, gastos no deducibles | VpD |
| Concepto «Jornales de Cultivos» | `jornales_por_pagar` | VpD |
| Pago o anticipo de Planilla | `caja_general_de_planilla` | VpD |
| Compra | Proveedores o Documentos por asignar (la que abonó el documento) | VpD |
| `dueno` | Retiro de capital (individual) o cuenta por cobrar al socio (jurídica) | VpD |
| `fondo_de_caja`, al salir | Efectivo en tránsito a caja | VpD |
| El mismo, al entrar al turno | Caja | Efectivo en tránsito a caja |
| `otro` | Salidas por clasificar (transitoria; avisa al cerrar el mes) | VpD |
| `cambio_a_efectivo` | Sin partida | |
| Faltante, pérdida | Faltantes de caja (sin enlace: `perdidas_no_deducibles`) | VpD |
| Faltante, responsable | `cuentas_por_cobrar_a_empleados`, con su tercero | VpD |
| Sobrante | VpD | Sobrantes de caja (sin enlace: `otros_ingresos`) |
| Dinero del dueño | VpD | Aporte de capital o cuenta por pagar al socio |
| Saldo inicial | VpD | `puente_de_apertura` (sin partida si la apertura ya lo trae) |
| Cheque rechazado que ya había salido | Clientes | La cuenta a donde fue la salida |
| Anular cualquiera | Partida contraria con la fecha de anulación | |

Los roles `valores_por_depositar`, `faltantes_de_caja`, `sobrantes_de_caja`, `banco_sin_modulo`, efectivo en tránsito a caja y salidas por clasificar **los crea VCJ-12**, no C. Hasta entonces los eventos quedan registrados.

---

## 13. CXC-DG-E: devolver por Bancos al anular una venta sin caja

**Reemplaza** la fila de E del diseño y el error `devolucion_por_banco_no_disponible`.

### 13.1 Alcance

Solo ventas de control (lo que hoy admite `AnularVenta`) y sus recibos. La venta **formal** de contado queda para el paso **CXC-DG-F** (nombre propuesto), obligatorio antes de la primera empresa con Bancos que anule ventas formales de contado sin caja, con la misma condición: el movimiento de Bancos nace en la misma transacción. Si no volvió la mercadería, avisa: «El cliente se quedó con la mercadería. Si no la devolvió, esto no es una anulación: hable con su contador».

### 13.2 Reglas

1. Con Bancos activo se ofrecen `cheque_de_la_empresa` (chequera) y `transferencia` (nota de débito: cuenta y referencia), solo si crean el movimiento **en la misma transacción**. `tarjeta` y `otro` se rechazan. Sin Bancos, todo sigue igual.
2. **Un solo** movimiento por anulación, por la suma de las partes que van por banco; fecha de hoy; sin cheques posfechados; cuentas en quetzales que no sean tarjeta; concepto `devolucion_a_cliente`; beneficiario obligatorio (el cliente o, en mostrador, quien recibe).
3. El dinero guardado **no baja**: el efectivo que entró sigue guardado o ya se depositó.
4. Un recibo ya depositado se puede anular si **toda** su parte se devuelve por banco; el depósito no se toca. En los demás casos sigue `CobroDepositado`.
5. Si Bancos rechaza, no se anula nada.

### 13.3 Otra persona

| Bancos pide aprobación | Acción | Quién |
|---|---|---|
| Sí (`exigenciaDeBancos`) | `devolver_con_aprobacion` | Siempre otra persona, con `ventas.anular` **y** lo de `permisosParaAutorizar`. Nadie se autoaprueba, tampoco el dueño. Quien vendió o cobró, nunca |
| No | `devolver_otro_medio` | Regla actual: quien vendió o cobró no autoriza si otra persona puede; la única se autoaprueba marcada |

Se evalúa por el **total**: dividir el pago no baja el nivel. De otro día, `ventas.anular-turno-cerrado` se **suma**. Huella **versión 2**: agrega medio, cuenta o chequera, beneficiario, no negociable, referencia, total por Bancos y `soloAprobador`; una autorización versión 1 pendiente ya no sirve (dura 120 s). Quien autoriza lee el total, el beneficiario y si es distinto del cliente. Si el cheque del cliente sigue guardado: «Su cheque sigue guardado: puede no tener fondos».

**La regla se arma para E; no se reutiliza tal cual la de devoluciones.** Hoy `devolver_con_aprobacion` tiene `permiso: null`, y `permisosParaAutorizar` acepta `devoluciones.crear` **o** `bancos.solicitudes.aprobar` si no es `soloAprobador`: así no pediría `ventas.anular`. En E lleva `permiso: 'cuentas-por-cobrar.ventas.anular'`; `exigencias`, las de Bancos más `['cuentas-por-cobrar.ventas.anular-turno-cerrado']` si es de otro día; y `vetados`, quienes vendieron o cobraron.

Orden: funciones, dinero guardado, venta, recibos, cargos, gastar autorización, revertir, emitir en Bancos, guardar, auditar, publicar.

### 13.4 Tabla `devoluciones_de_ventas_por_banco`

`venta_id` → `ventas`; `movimiento_id` → `bancos.movimientos`; `medio` (`cheque`, `nota_de_debito`); `monto numeric(14,2) > 0`; `beneficiario` ≤150; `autorizacion_id` (nula solo si `reemplaza_a_id` no es nulo; check); `reemplaza_a_id` (nula; la fila anterior al cambiar el pago); `motivo_de_cambio` ≤300 y `declaracion` ≤200 (las dos si y solo si reemplaza); `vigente`. Únicos: `(empresa_id, venta_id) where vigente`, `(movimiento_id)` y parcial `(reemplaza_a_id)`. `politicaPorEmpresa()`, privilegios de §6.1, `solo_se_anula`. Recurso permanente `cuentas-por-cobrar.devoluciones-de-ventas-por-banco`.

### 13.5 Bancos

`AtenderMovimientoPorCambiar` rechaza anular, corregir, eliminar, blanquear o reclasificar un movimiento vigente de esta tabla, y `bancos.movimientos_ligados` lo informa (`respaldaAlgoEnPie`). Mensaje: «Este movimiento devolvió el dinero de la venta 2027-31. Use «Cambiar el pago de la devolución» en esa venta».

**«Cambiar el pago de la devolución»** (cheque perdido, equivocado o con el nombre mal escrito). En una transacción anula el movimiento y registra otro por el **mismo monto**. El beneficiario se puede corregir.

- **Acción** `cambiar_pago_de_devolucion`; la migración de E la suma al check.
- **Ruta** `POST /ventas/:id/devolucion-por-banco/cambiar`, con el permiso `cuentas-por-cobrar.ventas.anular`, que ya es `soloEmpresa`. A quien autoriza se le exige `ventas.anular`, más `permisosParaAutorizar` si Bancos pide aprobación. `exigenciaDeBancos` se evalúa otra vez con el pago nuevo.
- **Cuándo pide autorización:** siempre que cambie el beneficiario o que Bancos pida aprobación, diga lo que diga la variable. En los demás casos, según `devoluciones.cambiar_pago_por_banco`; con `motivo` basta el motivo. Falta decidir si pasar de cheque a nota de débito, o quitar «no negociable», también la pide siempre [N5]; mientras tanto rige lo escrito aquí.
- **Quién no autoriza:** quien vendió o cobró. Si Bancos pide aprobación, nunca, y nadie se autoaprueba; si no, mientras otra persona pueda, y la única persona se autoaprueba marcada. Se revisa al pedir y al gastar.
- **Huella** (la arma el servidor): versión, acción, venta, fila que se reemplaza, movimiento anterior, monto, medio, cuenta o chequera, referencia, no negociable, beneficiario anterior y nuevo, declaración, motivo y `soloAprobador`. Quien autoriza lee los dos beneficiarios y el monto. No sirve la autorización de `devolver_otro_medio` ni la de `devolver_con_aprobacion`.
- **Conciliación:** con el movimiento bloqueado (`for update`), se rechaza si tiene `conciliacion_id`, aunque la conciliación siga en borrador, como ya hace Cuentas por pagar. `AnularCheque` no lo rechaza: crearía un inverso de un cheque ya cobrado. **No** se usa `bancos.conciliada_hasta`: un cheque perdido de un mes conciliado, pero que nunca se marcó, sí se puede cambiar, con inverso de hoy.
- **Fechas:** la anulación del movimiento anterior y el nuevo llevan fecha de hoy. La anulación se pide a Bancos con `fecha` de hoy, `fechaExacta: true` **y `conInverso: true`**; si Bancos no la acepta, no cambia nada. Los dos hacen falta: `fechaExacta` evita `bancos.anulaciones.misma_fecha` en las notas, y sin `conInverso` un cheque de un mes abierto se anula sin inverso y el saldo cambia en su fecha original. La orden `bancos.anular_movimiento_de_origen` ya admite los dos.
- **Declaración:** «El cheque anterior no se cobró» o, para una nota de débito, «La transferencia anterior no salió o el banco la devolvió». Se guarda en la fila y en la auditoría.
- **Orden:** bloquear la venta y su fila vigente, medir, bloquear el movimiento, gastar la autorización si la hay, marcar la fila anterior como no vigente, anular y emitir en Bancos, guardar, auditar y publicar `cuentas-por-cobrar.pago_de_devolucion_cambiado`, con los dos movimientos, sus cuentas y la fecha. Dos cambios a la vez: entra uno.

La lista de chequeras y cuentas **no muestra saldos** en E. Hoy la de devoluciones de saldo sí los muestra a quien solo tiene `devoluciones.crear`; conviene quitarlo en el mismo commit.

### 13.6 Eventos y partidas

`venta_anulada.pagosSinRecibo[]` y `cobro_anulado` suman `movimientoId` y `cuentaBancariaId`, opcionales. Venta de Q560.00:

| Caso | Debe | Haber |
|---|---|---|
| Sin recibo | Ventas 500.00, IVA pendiente 60.00 | Cuenta bancaria 560.00 |
| Con recibo, `venta_anulada` | Ventas 500.00, IVA pendiente 60.00 | Clientes 560.00 |
| Con recibo, `cobro_anulado` | Clientes (o Anticipos) 560.00 | Cuenta bancaria 560.00 |
| Cambiar el pago | Banco anterior 560.00 | Banco nuevo 560.00 |

---

## 14. Commits en orden

Cada uno con `revisar:rapido` y `probar:cola` solo de lo tocado. CXC-DG-A2, que toca el mismo reporte, ya está unido.

**Previos**
1. A-4 y A-5 (de A-1 solo se comprueba su prueba): permiso base, ventas de otro día, conteo de autorizantes con `exigencias` y su bloqueo de 30 días.
2. A-3: datos obligatorios de la anulación en la caja directa.

**C, servidor**
3. Tablas, checks, índices y privilegios (`0039`); `usaTablasDe: planilla`.
4. Funciones, disparadores y auditoría permanente (`0040`); declaración en `ejecucion-de-funciones.ts`.
5. Permisos, soporte, recursos sensibles, `registro-seguro`, conceptos de sistema, las cinco variables de C y qué es aflojar.
6. Pieza de saldo: conceptos nuevos, entradas y bajas netas, «No se cobró» posteriores, cheques guardados.
7. Contar, conteo de referencia, `exigir_otra_persona`, listar y escribir el motivo.
8. Faltante pendiente y A-2: depósito, corrección y devolución en efectivo.
9. Acciones `dar_salida` y `anular_salida`; dar salida a `banco`, `dueno`, `fondo_de_caja`, `cambio_a_efectivo` y `otro`; verificar y anular. Mensaje con los nombres de quienes pueden autorizar.
10. Salida `gasto`: comprobante, foto (subir y ver), tope del día, avisos y comprobante impreso.
11. Planilla: pregunta, orden y aviso (pago y anticipo).
12. Libro de compras: pregunta, orden (con su permiso repetido) y aviso; bancarización.
13. Salida `pago_registrado` sobre 11 y 12, sin cantidad cuando es un solo recibo.
14. Ajustes: registrar y anular, con sus vetos, la comprobación cheque por cheque y el tope por persona y día.
15. Cheques que ya no están: anular recibo o venta, rechazo y lo que vuelve a deberse de una compra.
16. Eventos y reporte, con Excel e impresión.

**C, cliente**
17. Pantalla, salidas (con la ayuda de «A quién se le dio») y comprobante.
18. Conteo a ciegas.
19. Ajustes, avisos, reporte y los controles nuevos en «Controles de ventas y caja».

**E**
20. Tabla, disparadores, acción nueva en el check (`0041`, `0042`) y la variable de E.
21. Anular con cheque o nota de débito, aprobación de Bancos con la regla propia de E (§13.3) y huella versión 2.
22. Protección del movimiento en Bancos y «Cambiar el pago de la devolución».
23. Eventos, pantallas, cambios del pago en el reporte (antes y después) y quitar los saldos de las listas.

Al unir este diseño a `docs/`, antes de repartir los commits: corregir el apartado 9 y los demás según §2, agregar CXC-DG-F a la lista de pasos y anotar la bitácora. Seguridad revisa después de 9, 14, 21 y 22; el contador, después de 16 y 23. En el 9 y el 14, seguridad mirará sobre todo que la huella se arme en el servidor al pedir y al gastar, que los vetos se repitan al gastar y que el mensaje con nombres salga solo después de comprobar el permiso de quien pide.

**Qué puede empezar.** Todo, desde el commit 1. `seguridad` lo aprobó y el contador no pidió otra vuelta una vez puesta la corrección de §7.8. Conviene que el representante conteste [N2] antes del commit 7, [N4] antes del 14 y [N5] antes del 22; si no contesta, se programa lo diseñado.

---

## 15. Pruebas con cifras

**Saldo y fechas**
1. Hay 1,000.00; el 08/01 se cuentan 400.00 (diferencia −600.00). Depósito sin recibos del 15/12: 600.00 pasa, 600.01 no. Con 200.00 en recibos marcados, sin recibo pasa hasta 400.00.
2. Mismo caso con recibos marcados por 700.00: pasa con motivo y `sobre_el_conteo` = 100.00; sin motivo se rechaza.
3. Mismo caso ya ajustado por 600.00: con fecha anterior se rechaza 0.01.
4. Conteo con −400.00: salida anterior de 400.00 pide otra persona y pasa; 400.01 se rechaza; después, ajustar responde «Cuente de nuevo».
5. Conteo sin diferencia: un gasto del mismo día bajo el tope pasa solo; uno con fecha anterior se rechaza.
6. Hay 500.00, se cuentan 350.00 y se ajustan 150.00: saldo 350.00. El 10/01 se anula el ajuste (500.00) y se anota el gasto de 150.00: saldo 350.00; los cortes del 08 y 09/01 siguen en 350.00.
7. Corregir solo la boleta de un depósito de 300.00 anterior al conteo: las bajas netas no cambian y el pendiente tampoco.
8. Cambio a efectivo: cheque 600.00 y efectivo 100.00 dan cheques 0.00, efectivo 700.00 y total 700.00. Su anulación vuelve a 600.00 y 100.00.
9. Saldo al 31/12 de 1,000.00, venta de 500.00 el 05/01, el 08/01 se cuentan 1,500.00: diferencia 0.00; el reporte del mes muestra 1,000.00 + 500.00 = 1,500.00. Mandar `fecha` se rechaza. Otro conteo tras el del 08/01 no libera las salidas del 07/01.
10. Se esperan 1,000.00 y se cuentan 400.00; luego se anula como «No se cobró» un recibo de 600.00 de ese día. Con la anulación el mismo día y al día siguiente: el ajuste se rechaza y el pendiente es 0.00.

**Ajustes**
11. Esperado −500.00, contado 0.00: `dinero_del_dueno` 500.00; saldo 0.00; otros ingresos 0.00. Con 120.00 contados: 500.00 del dueño y 120.00 de sobrante; 500.01 del dueño se rechaza.
12. Faltante de 150.00 a cobrar al responsable; repone 50.00; se anula, se cuenta y se ajustan 100.00: por cobrar 100.00 y sobrantes 0.00.
13. Faltante sin destino, o «responsable» sin persona: se rechaza.
14. `saldo_inicial` en el segundo día con conteos: se rechaza. En un segundo conteo del primer día: pasa.
15. Quien contó o cobró no autoriza, aunque quien pide no vea la caja directa; si es la única persona, sí, y queda marcada.
16. Alguien con `ajustes-de-conteo.crear` pero sin reportes no cuenta como «otra persona» (A-5).
17. A la otra persona se le quita solo `reportes-de-cartera.ver`, directo y por rol: autoaprobar `ajustar_conteo` responde `AutoaprobacionBloqueada`. Lo mismo con `cobros.depositar-efectivo` en `corregir_deposito`.
18. Quien cobró registra dos conteos seguidos: los dos con `manejo_el_dinero = true`. Con `exigir_otra_persona` y otra disponible, se rechazan los dos; sin nadie más que pueda contar, avisa y guarda.
19. Tope de ajuste 10.00: un faltante de 10.00 pasa con motivo; otro de 0.01 el mismo día, en un conteo nuevo, pide otra persona; uno solo de 10.01 y dos cheques de 6.00, también. `dinero_del_dueno` de 1.00 la pide siempre.

**Gasto y pagos**
20. Tope 500.00: dos gastos de 300.00 con fechas distintas registrados hoy: el segundo pide otra persona (600.00).
21. Destino `dueno` quitado de la lista, con tope 500.00: 500.00 pasa y 500.01 pide otra persona.
22. Foto sobre el tope, en los tres valores de la variable; con `ninguno` basta el motivo. El archivo de otra empresa, de otro módulo o ya usado se rechaza igual que uno que no existe.
23. `gasto` con `factura` y Libro de compras activo: se rechaza en el servidor.
24. Compra de 1,120.00 con nota de crédito de 120.00 y una salida de 400.00: 600.00 pasa y 600.01 no.
25. Compra de 1,000.00 pagada con un cheque de 600.00 y 400.00 en efectivo; se rechaza el cheque: 600.00 pasa y 600.01 no.
26. Factura de 30,000.00 con 1,500.00 retenidos: una salida de 28,500.00 avisa. Factura de 33,000.00 con 1,500.00 retenidos y nota de crédito de 3,000.00: una salida de 28,500.00 cuenta como 30,000.00 y avisa.
27. Proveedor con 25,000.00 en efectivo en el mes: 4,999.99 no avisa; 5,000.00 avisa y guarda.
28. Boleta «A-123 45» y «a12345» en la misma cuenta: la segunda se rechaza; en otra cuenta, avisa.

**Configuración y empresa pequeña**
29. Una sola persona, con todo en su valor predeterminado: registra un gasto de 20.00 sin foto y con motivo, una salida al dueño, un conteo y un ajuste.
30. Cada variable en cada valor. Aflojar sin otra persona se rechaza, incluso quitar un destino y agregar otro a la vez; el cambio en una empresa no afecta a otra de la misma cuenta.

**Seguridad**
31. `cheques_del_dinero_guardado` con otra empresa activa o sin empresa: vacía. Los nombres de quienes autorizan no salen para quien no tiene el permiso de pedir.
32. La respuesta de un conteo es idéntica cuadre o no. La auditoría sin reportes no trae lo esperado ni `habiaSinRecibo`.
33. Concurrencia real, en los dos órdenes: salida contra anular el pago de Planilla; salida contra anular el documento; conteo contra salida; ajuste contra salida. Nunca quedan los dos.
34. Caja, concepto, cheque, pago, documento o tercero de otra empresa: «no encontrado». Un `update` directo para revivir `estado` o `vigente` falla.
35. Misma clave y contenido: una sola salida; misma clave y otro contenido: se rechaza.
36. Cheque que salió: «Su mismo cheque» se rechaza y con efectivo se anula. Cheque ajustado: ninguna de las dos hasta anular el ajuste.

**E**
37. Contado 560.00 sin depositar, devuelto con cheque: guardado sigue en 560.00 y banco −560.00. Ya depositado: guardado 0.00 y banco neto 0.00.
38. Pedido con anticipo depositado: se anula sin tocar el depósito.
39. Dos pagos, 300.00 devueltos en efectivo y 260.00 por nota: un solo movimiento de 260.00.
40. Bancos exige aprobación: sin aprobador se rechaza; el vendedor no autoriza; quien tiene `devoluciones.crear` y no `ventas.anular`, tampoco; una venta de ayer pide además `ventas.anular-turno-cerrado`.
41. Huella con otro beneficiario: se rechaza. Si Bancos falla, la venta sigue vigente y la autorización sin gastar.
42. Reponer el cheque: un solo egreso vigente de 560.00. Anularlo desde Bancos se rechaza.
43. Cheque con el beneficiario mal escrito: se corrige con autorización, aunque la variable diga `motivo`, y queda un solo egreso vigente.
44. Cheque marcado en una conciliación, en borrador o autorizada: se rechaza y no queda ningún cambio. Cheque sin marcar de un mes conciliado: se cambia. Dos cambios a la vez: entra uno.
45. Cheque del 28/12 repuesto el 05/01, con `misma_fecha` encendida y apagada: el 31/12 el banco sigue en −560.00 y el 05/01 queda un solo egreso vigente. Lo mismo con una nota de débito.
46. Contabilidad: una partida por hecho; Ventas, IVA pendiente y Clientes terminan en 0.00.

**Agregadas en la última revisión** (al final para no cambiar los números ya citados)
47. *Ajustes de cheques.* Cheque 1201 de 600.00 contado y coincidente: ajustarlo como faltante se rechaza. Cheque 778 de 240.00 registrado después del conteo, con la misma fecha o con una anterior: se rechaza. Cheque 900 de 100.00 esperado y no contado: se ajusta, y los cheques bajan 100.00. Ajustar como sobrante una fila de otro conteo, o una que sí coincidió: se rechaza.
48. *Documento de compra.* Con `salidas-de-valores.crear` y sin `libro-de-compras.documentos.ver`, dar salida con el id de un documento que existe responde «no encontrado», igual que con uno ajeno o inexistente y con cualquier monto.
49. *Conteo.* Quien registra con `ventas.anular` y ninguno de los otros permisos de la lista queda con `podia_ver_lo_esperado = true`.
50. *Pago de Planilla de un solo recibo.* La lista y la salida dicen «Pago del 15/01/2027», sin la cantidad ni el nombre.
51. *Cobrar al responsable.* El ajuste no crea ningún cargo en Cartera; el reporte lo muestra una sola vez y, al anularlo, deja de salir como pendiente.
52. *Reporte de cambios del pago.* Con la variable en `motivo`, cambiar un cheque no negociable por una nota de débito al mismo beneficiario sale con lo de antes y lo de después, marcado sin autorización.

---

## 16. Preguntas

### 16.1 Abiertas

**Al dueño (sin prisa; no frena C ni E)**

- Usted decidió que, si se le quita el acceso a otra persona, la que queda no puede autorizarse sola durante 30 días (VU-P8). Con el dinero guardado eso pesa más: si despide a su único empleado con ese permiso, en 30 días no podrá anotar un gasto sobre el tope (que empieza en Q0.00), un retiro ni un ajuste, salvo que le dé el permiso a alguien de confianza. **¿Se exceptúa al dueño nombrado por Soporte?** *El representante recomienda sí, solo en salidas y ajustes del dinero guardado:* escribiría su contraseña y quedaría marcado en el reporte. A un empleado que se queda solo lo seguirían deteniendo los 30 días. Mientras no conteste, rigen los 30 días.

**Al representante (no frenan; mientras tanto rige lo diseñado)**

- **[N2] Quién cuenta como «otra persona que pueda contar».** Con `exigir_otra_persona`, ¿es solo quien no manejó el dinero? *Diseñado así, y `seguridad` está de acuerdo:* si bastara el permiso, dos personas que cobran se bloquearían entre sí y nadie podría contar. Falta que él lo confirme, antes del commit 7.
- **[N4] El tope de ajuste.** Quedó «por persona y día» y no «por ajuste», como él dijo, para que no se evite partiendo el monto. `seguridad` y el contador están de acuerdo. Falta que él lo confirme, antes del commit 14.
- **[N5] Cambiar la forma de pago de una devolución.** Con `devoluciones.cambiar_pago_por_banco` en `motivo` y sin aprobación de Bancos, una sola persona puede pasar de un cheque no negociable a una nota de débito o a un cheque negociable, con el mismo beneficiario escrito. ¿Debe pedir siempre autorización, como cambiar el beneficiario? *`seguridad` recomienda sí, y este diseño también:* lo autorizado al principio fue otra forma de pago. El valor predeterminado ya pide otra persona. Falta que conteste, antes del commit 22.

### 16.2 Cerradas (24-dic-2026)

| | Respuesta |
|---|---|
| P1 | El destino del faltante se elige siempre, sin valor propuesto; no es configurable |
| P2 | `cambio_a_efectivo` entra en C; pide otra persona, configurable |
| P3 | NIT obligatorio solo con `factura`; sin NIT, `otro` |
| P4 | Se reutiliza el umbral; la vigencia por fecha, después y para todos los módulos |
| P5 | Fecha anterior a un conteo pide otra persona; configurable a motivo |
| P6 | Sobre el tope, la foto o el motivo de por qué no hay; configurable |
| P7 | Una autorización nueva cubre anular y emitir; configurable. El beneficiario se puede corregir, siempre con autorización |
| P8 | Si cuenta quien cobró, se avisa; la empresa puede exigir que cuente otra persona |
| P9 | Fondo de caja y Planilla, solo efectivo; compras, también cheques de clientes |
| P10 | La venta formal queda en CXC-DG-F, con condición de fecha |
| C1 | Sí: `saldo_inicial` vale en cualquier conteo del día del primero, o para reemplazar uno anulado sin otro ajuste vigente. Es práctica contable; el contador no conoce una regla legal en contra |
| C2 | Sí: el cheque endosado de un cliente cuenta como no bancarizado. Es el criterio prudente; el contador no halló uno de la SAT sobre endosos |
| C3 | No citar artículos ni plazos en pantalla. Siguen sin cotejar en su texto oficial la Ley del IVA (art. 17), el Decreto 20-2006 (arts. 20 y 21) y la Res. SAT-DSI-1793-2026 |
| S1 | Aceptado leer los cheques guardados con la función de §6.2, con condiciones |
| S2 | Aceptado que `manejaron_el_dinero_guardado` incluya a quien anuló |
| N1 | Sí, `seguridad` y el contador: se guarda `sobre_el_tope`. El reporte dice lo que pasó con el tope de ese día; calcularlo con el de hoy cambiaría reportes ya revisados |
| N3 | No bastaba: se agregó que el cheque se esperara en ese conteo y no se hubiera contado (§7.8) |

---

## 17. Riesgos que quedan

- Una pantalla alterada puede engañar a quien autoriza en el mismo equipo.
- Quien ve recibos y ventas puede estimar lo esperado antes de contar.
- Una salida falsa al banco solo se nota al verificar; por eso el reporte siempre muestra cantidad, total y antigüedad de las pendientes.
- Con Ventas y cobros apagado, Planilla y Libro de compras no reciben el veto (§9.2).
- Una venta de contado anulada con la misma fecha del conteo no se puede aparear en la función agregada: a lo más obliga a contar de nuevo.
- Con `exigir`, quien no quiere subir la foto puede escoger `ninguno` y escribir un motivo; el reporte lo marca.
- La declaración de que el cheque anterior no se cobró la hace una persona. Si el cheque se cobró y todavía no se marcó en la conciliación, el sistema no lo sabe.
- Un tope de ajuste mayor que 0.00 deja que cada persona dé por perdido hasta ese monto cada día; el reporte los lista.
- Registrar una venta o un cobro no toma el candado del dinero, y `creado_en` es la hora en que empezó su transacción. Un cheque que se esté guardando en el mismo instante en que se cuenta puede quedar «registrado antes» sin haber entrado en lo esperado, y pasar la condición (b) de §7.8. Es cosa de un instante, y quien ajusta debe confirmar que ese cheque falta.
- Sin VCJ-12 no hay partidas de C ni de E.

**Comprobado en el código:** los únicos `(id, empresa_id)` que piden las llaves nuevas ya existen en Planilla, Libro de compras y Bancos; las columnas generadas ya se usan en `cobros` y `bancos.movimientos`; y `LectorDeConfiguracion.obtener` no mira si el módulo está activo, así que el umbral se puede leer con Libro de compras apagado.

---

## 18. Respuesta del representante del usuario (2026-12-24): CXC-DG-C y CXC-DG-E

_Cierra las preguntas [P1] a [P10]. En lo que aquí se hace configurable, precisa la respuesta del 2026-12-23. El dueño puede revisarla y cambiarla. Ya está aplicada en los apartados que se citan. **Una sola diferencia:** el tope de ajuste quedó por persona y día, no por ajuste, por la revisión de `seguridad` ([N4])._

1. **Faltante.** El destino se elige siempre, sin valor propuesto. Es fijo porque es un dato contable, no un control. Antes, la ventana ofrece registrar una salida (§7.8).
2. **Cambio a efectivo.** Entra en C y pide otra persona de forma predeterminada (§7.1).
3. **NIT del emisor.** Obligatorio solo con `factura`; si el papel no trae NIT, `otro`. Se anota y avisa que puede no ser deducible (§7.5).
4. **Bancarización.** Se reutiliza el umbral. Aquí siempre avisa y no bloquea, porque el dinero ya salió. La vigencia por fecha, después (§7.6).
5. **Fecha anterior a un conteo.** Pide otra persona, también en `gasto` y `pago_registrado` bajo el tope, y lo mismo en la fecha del conteo si queda faltante pendiente. Configurable a motivo y reporte. Los límites de efectivo son fijos (§7.2).
6. **Foto del gasto.** Sobre el tope del día, la foto o por qué no hay; con `ninguno` basta el motivo. En `pago_registrado` no se pide (§7.5).
7. **Cambiar el pago de la devolución.** Una sola autorización cubre anular y emitir. Si Bancos pide aprobación, siempre la da otra persona. Se declara que el pago anterior no se cobró; si está conciliado, se rechaza. El beneficiario se puede corregir, siempre con autorización; el monto nunca cambia (§13.5).
8. **Quién cuenta.** Si cuenta quien también cobró, se avisa y sale en el reporte. La empresa puede exigir otra persona; si nadie más puede contar, solo avisa (§7.7).
9. **Medios.** El fondo de caja y Planilla, solo en efectivo; las compras, también con cheques de clientes (§7.1 y §7.6).
10. **Venta formal.** Paso propio, CXC-DG-F, obligatorio antes de la primera empresa con Bancos que anule ventas formales de contado sin caja (§13.1).
11. **Variables.** Seis nuevas, de nivel empresa y `auditada`; aflojarlas pide otra persona y endurecerlas, solo motivo (§10.1). Anular una salida pide otra persona si la salida la pidió o si ya está verificada (§8.1).
12. **Empresas de una o dos personas.** §8.4. Lo que queda fijo y por qué: §8.5.
13. **Pruebas.** Agregadas en el apartado 15.

## Revisión final del contador (2026-12-24): dos textos por incorporar

### M-1. Ajustar un conteo de un mes ya cerrado (§7.8, commit 14)

**Qué pasa.** El ajuste lleva la fecha del conteo (§5.4). §7.2 rechaza una salida en un mes cerrado, pero §7.8 no dice nada del ajuste.

Ejemplo:
- El 31/01 se esperan Q1,000.00 y se cuentan Q900.00. Enero se cierra.
- El 05/02 se ajusta el faltante de Q100.00.
- El dinero guardado al 31/01 baja a Q900.00, en un corte ya revisado.
- Contabilidad pone la partida en el primer día abierto (`generador-de-partida.ts`, `diaAbierto`), así que el mayor de enero sigue en Q1,000.00. El auxiliar y el mayor ya no cuadran al 31/01.

**Texto para §7.8, después del primer punto:**

> **Mes cerrado.** Si el mes de la fecha del conteo está cerrado (`contabilidad.estado_de_la_fecha`), no se registra ningún ajuste, sea de efectivo o de cheque y de cualquier tipo. Se revisa al pedir la autorización y otra vez al guardar. Mensaje: «El mes de ese conteo ya se cerró. Cuente de nuevo y ajuste el conteo de hoy». Anular un ajuste sí se puede, porque lleva la fecha de hoy. Para `saldo_inicial`, si el mes del primer conteo ya se cerró, vale también en el primer conteo hecho después de ese cierre, siempre que no haya otro ajuste vigente.

La última frase evita que una empresa se quede sin poder anotar su saldo inicial.

**Además:**
- Agregar el mensaje a §11.3.
- **Prueba 53:** conteo del 31/01 con −100.00 y enero cerrado. El ajuste se rechaza y el 31/01 sigue en 1,000.00. Se cuenta el 05/02, se ajustan 100.00 y el saldo del 05/02 baja 100.00. Sin Contabilidad, el ajuste del 31/01 pasa.

### M-2. Corregir un depósito cuyo recibo se anuló con devolución por banco (§13.2, regla 4, commit 21)

**Qué pasa.** E permite por primera vez un depósito vigente con un recibo anulado. Hoy `CobroDepositado` lo impide. Después, ese depósito no se puede corregir en su fecha, ni siquiera la boleta:
- Con el recibo marcado, `exigirRecibosDepositables` lo rechaza: «no está vigente» (`deposito-de-efectivo.ts`, línea 67).
- Como `monto_sin_recibo`, tampoco cabe. En la fecha del depósito el recibo todavía contaba como pendiente (`cobroContabaAl`), así que el resto es 560.00 − 560.00 = 0.00.

Solo quedaría anotarlo con la fecha de hoy, que no coincide con el estado de cuenta.

**Texto para §13.2, al final de la regla 4:**

> Al **corregir** ese depósito, el recibo se puede volver a marcar aunque esté anulado. Tiene que cumplir tres cosas: es del depósito que se corrige, se anuló después de depositarse y toda su parte se devolvió por banco (hay fila en `devoluciones_de_ventas_por_banco` para su venta). Cuenta por el mismo monto. En un depósito nuevo se sigue rechazando. Si al corregir se deja fuera, su dinero queda guardado como dinero sin recibo.

**Además, prueba 54:** recibo de 560.00 depositado el 15/12; la venta se anula el 10/01 con cheque.
- Corregir solo la boleta: la reversa y el depósito nuevo llevan 15/12, el total sigue en 560.00, sin exceso y sin otra persona. Guardado: 0.00. Banco neto: 0.00.
- Marcar ese recibo en un depósito nuevo se rechaza.

## Precisiones de `seguridad`

| # | Dónde y escenario | Corrección exacta |
|---|---|---|
| 1 | **§13.3, sin aprobación de Bancos (commit 21).** Llama «regla actual» a que quien vendió o cobró no autorice. Hoy `prepararAnulacionDirecta` solo llena `vetables` si alguna parte dice «No se cobró». Quien copie lo actual dejaría que el vendedor autorice la salida del banco | Cambiar «Regla actual:» por «**Se amplía la regla de «No se cobró»:** `vetables` se llena también si alguna parte se devuelve por Bancos». Prueba: sin aprobación de Bancos y con otra persona disponible, el vendedor no autoriza; si es la única, se autoaprueba y queda marcada |
| 2 | **§13.3, con aprobación de Bancos (commit 21).** `autorizarAnulacion` arma la regla solo con la acción, y su veto se levanta si nadie más puede. Aquí el veto es absoluto | Agregar: «`autorizarAnulacion` recibe la regla ya armada para E (`permiso`, `exigencias` y `vetados`) y la comprueba entera **al gastar**. Con aprobación de Bancos los `vetados` rigen siempre, sin pasar por `vetadosQueRigen`» |
| 3 | **§13.5, `AtenderMovimientoPorCambiar` (commit 22).** La lista omite `desmarcar`, que sí existe en `CambioDeMovimiento`. Tampoco dice qué pasa con el movimiento ya reemplazado | Decir: «rechaza **todo** cambio de un movimiento vigente de esta tabla, incluido `desmarcar`; de uno ya reemplazado, solo `eliminar`». Es lo que ya hace con las devoluciones |
| 4 | **§6.2 y §11.3 (commit 7).** Dice que ninguna respuesta muestra los ids de quienes manejaron el dinero. Pero el rechazo de `exigir_otra_persona` da los nombres de quienes sí pueden contar, y por descarte se deduce quién lo manejó | Agregar: «Ese rechazo solo sale después de comprobar `conteos-de-valores.crear` y antes de comparar las cifras. Nombra a quienes pueden contar, nunca a quienes manejaron el dinero». Acepto lo que se deduce: esa persona necesita saber a quién llamar |
| 5 | **§10.1 (commit 5).** `topesSubidos` solo compara montos. Con una lista o una opción podría no detectar que se aflojó un control | La función nueva compara cada variable por su tipo. Se evalúa antes de abrir la transacción y **otra vez** con el candado exclusivo, como hoy. La auditoría guarda qué control se aflojó, con el valor anterior y el nuevo |

## Lo que debe contestar el representante

| Pregunta | Antes de | Mi recomendación |
|---|---|---|
| [N2] ¿Quién cuenta como «otra persona que pueda contar»? | Commit 7 | Como está diseñado: solo quien no manejó el dinero |
| [N4] ¿Tope de ajuste por persona y día? | Commit 14 | Sí |
| [N5] ¿Cambiar la forma de pago pide siempre autorización? | Commit 22 | **Sí.** Con la variable en `motivo`, una sola persona puede pasar de un cheque no negociable a una nota de débito con el mismo nombre escrito. Lo que se autorizó fue otra forma de pago. Hoy lo contienen el valor predeterminado y el reporte |

La pregunta al dueño sobre los 30 días tampoco frena. Mientras no conteste, rige lo más estricto.

## Qué volveré a revisar

Después de los commits 9, 14, 21 y 22:

- La huella se arma en el servidor al pedir y al gastar.
- Permisos, exigencias y vetos se repiten al gastar.
- Los nombres de quienes autorizan solo salen después de comprobar el permiso de quien pide.
- Un cheque, pago o documento ajeno, inexistente o ya usado responde igual.
- Las pruebas 31 a 36, 40 a 45 y 47 a 49 pasan. La concurrencia se prueba con PostgreSQL real y en los dos órdenes.

## Fuentes

- [OWASP, Transaction Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html): quien autoriza ve los datos importantes; se exige en el servidor; cambiar los datos invalida la autorización; vale para una sola operación y por tiempo limitado. Respalda §8, §13.3, §13.5 y mi respuesta a [N5].
- [PostgreSQL 16, `CREATE FUNCTION`](https://www.postgresql.org/docs/16/sql-createfunction.html): en una función `security definer`, `pg_temp` va al final del `search_path` y se quita `execute` a `PUBLIC`. Respalda §6.2.
- Código revisado, en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`:
  - `cuentas-por-cobrar/dominio/acciones-autorizables.ts`
  - `cuentas-por-cobrar/dominio/controles-de-ventas.ts`
  - `cuentas-por-cobrar/aplicacion/apoyo/autorizaciones/autorizantes.ts`
  - `cuentas-por-cobrar/aplicacion/apoyo/autorizaciones/autorizar-anulacion.ts`
  - `cuentas-por-cobrar/aplicacion/apoyo/autorizaciones/operacion-con-anulacion-de-venta.ts`
  - `cuentas-por-cobrar/aplicacion/apoyo/ventas/anulacion-directa.ts`
  - `cuentas-por-cobrar/aplicacion/casos-uso/cobros/atender-movimiento-por-cambiar.ts`
  - `bancos/aplicacion/casos-uso/ordenes/anular-movimiento-de-origen.ts`

## 19. Respuesta del representante del usuario (2026-12-24): alcance corto de CXC-DG-C

_El dueño puede revisarla y cambiarla. Para la primera finca, este apartado manda sobre los apartados 5 a 10. Lo que no se nombra aquí queda para después._

**Entra**
1. **Salidas de efectivo** con destino `banco` (solo sin Bancos), `gasto`, `dueno`, `planilla` y `otro`.
2. **Pagar planilla o un anticipo «Del dinero guardado de las ventas»**, con Bancos activo o sin él. Es un solo acto en Planilla: guarda el pago y, en la misma transacción, envía `cuentas-por-cobrar.sacar_para_planilla`. Si no alcanza, no queda nada. Cubre la parte corta de CXC-DG-D.
3. **Conteo a ciegas y ajuste** (`faltante`, `sobrante`, `saldo_inicial`), con M-1 incorporado.
4. **Eventos** de salida, ajuste y **depósito**, registrados y anulados. El de depósito lleva cuenta bancaria, fecha, total, faltante y sobrante. Corregir un depósito publica la anulación y el nuevo. **Deben existir antes del primer depósito real.**

**Tablas** (migración `0039` generada y `0040 --custom`): `salidas_de_valores`, `conteos_de_valores` y `ajustes_de_conteo`, con las columnas del dictamen de efectivo del 24-dic-2026. RLS por empresa, llaves compuestas, sin `delete`; en salidas y ajustes solo se actualiza la anulación. `cuentas-por-cobrar` suma `planilla` a `usaTablasDe`. Planilla no apunta a Cultivos ni a Ventas y cobros.

**Reglas**
1. No sale más de `menorSaldo(fecha, hoy)`. El rechazo no dice la cifra.
2. No se escribe en un mes cerrado ni con fecha futura. Con fecha anterior al último conteo se rechaza: se anota hoy y el motivo dice qué día salió el dinero.
3. `gasto` no acepta facturas: van al Libro de compras.
4. `dueno` y `otro` piden motivo y salen en el reporte. **No piden otra persona en este recorte.**
5. Se anula con fecha de hoy. La salida de Planilla solo se anula desde Planilla y con su fecha. Un anticipo que «no salió» anula la salida; uno que «salió a otra persona» la deja vigente.
6. La respuesta del conteo es igual cuadre o no. No se edita: se cuenta de nuevo.
7. Solo se ajusta el último conteo, si el saldo a su fecha y el de hoy siguen iguales a lo esperado, y por la diferencia exacta que calcula el servidor.
8. Quien contó no ajusta mientras otra persona pueda hacerlo. Si está solo, puede y queda marcado (`exigirQueSePuedaAutoaprobar`, con su bloqueo de 30 días).
9. Un sobrante se rechaza si lo esperado era negativo. El faltante solo va a pérdida; si alguien lo repondrá, no se ajusta.
10. Un depósito con fecha anterior a la de un faltante ajustado se rechaza hasta anular el ajuste. No se anula un sobrante o saldo inicial que ya salió.
11. `saldo_inicial` vale, sin otro vigente, en tres casos: el día del primer conteo; para reemplazar uno anulado; o en el primer conteo de un mes abierto si el del primero ya cerró.

**Candados:** filas de Planilla, después funciones, después dinero guardado. Reemplaza el orden del §9.1 solo para este caso.

**Permisos:** `salidas-de-valores.ver`, `.crear` y `.anular`; `conteos-de-valores.ver` y `.crear`; `ajustes-de-conteo.crear` y `.anular`. Quien paga con dinero guardado necesita también `salidas-de-valores.crear`. El caporal no recibe ninguno.

**Seis commits**
1. Tablas, privilegios, permisos y auditoría. **Hecho (2026-12-24), §22.**
2. Salidas, su saldo, y los eventos de salida **y de depósito**. `arquitecto-de-datos` revisa, una sola vez, que los eventos de venta, cobro, depósito y salida lleven todo lo que usará VCJ-12: un evento guardado no se completa después. Revisa `seguridad`. **Hecho (2026-12-24), §22, con sus dos revisiones.**
3. Pago y anticipo de Planilla, y sus anulaciones. Después de unir PL-11b. Revisa `seguridad`. **Hecho (2026-12-24), §27; falta la revisión.**
4. Conteo y ajuste. Revisan `contador-guatemala` y `seguridad`. **Hecho (2026-12-24), §23, con sus dos revisiones.**
5. Pantalla «Dinero guardado» y la opción nueva en Planilla. **Hecho (2026-12-24): servidor y pantallas, §24 a §26; la opción en Planilla, §27 y §28.**
6. Reporte y Excel, quitar `AVISO_SIN_SALIDAS` y prueba de punta a punta. **Hecho (2026-12-24), §25.**

**Pruebas:** las 13 del dictamen, más dos: un depósito publica un solo evento, y corregir su boleta publica la anulación y el nuevo.

**Obligatorio antes de la segunda empresa que guarde efectivo sin caja:** otra persona para dueño y otro, topes y variables configurables (apartado 18), y cheques en salidas y conteos.

**Después:** foto del gasto, fondo de caja, cambio a efectivo, verificar el depósito sin Bancos, cobrar el faltante al responsable, faltante pendiente completo y CXC-DG-E.

**A mano**
- Cheque recibido: entregar contra cheque ya cobrado y anotar el cobro cuando el dinero esté en el banco.
- Pago de la gente con dos fuentes de dinero: dos pagos.
- **Compra con el efectivo de la venta:** no tiene salida manual limpia en Cuentas por pagar. No se anota un depósito que no existió. Mientras no haya paso, se paga desde el banco. Si la finca lo hace seguido, entra **CXC-DG-G** (nombre propuesto): pagar una compra con dinero guardado.

## 20. Correcciones del contador al alcance corto (2026-12-24): mandan sobre §19

«TEXTO 1» es §19; «TEXTO 2», VCJ-9 y VCJ-12 cortas en `diseno-ventas-y-caja.md`; «TEXTO 3», `lista-primer-cliente-finca.md`.

El recorte es razonable y alcanza para cerrar el mes. Las altas van en el texto antes de programar. Casi todas son reglas o datos de un evento, no pasos nuevos.

Lo revisé contra el código de `integracion-b`; no corrí pruebas ni consulté fuentes externas. Las correcciones son de cuadre y control interno (práctica contable y mi criterio), no exigencias de ley.

**Confirmé en el código:**
- Contabilidad no tiene reglas de ventas, cobros ni Libro de ventas, y `REGLA_DE_VENTA_ACTIVA = false`.
- «Marcar como resuelto» acepta solo dos códigos.
- Bancos no publica los movimientos que nacen en otro módulo.
- Registrar un depósito de efectivo no publica ningún evento.
- Planilla rechaza el pago sin banco si Bancos está activo.
- El cierre anual no está programado: lo dice `docs/modulos/diseno-contabilidad.md`, línea 1247. Ya no hace falta «confirmarlo».

### Altas

#### A-1. El evento de cobro no dice a qué cuenta bancaria entró el dinero
**Dónde:** `servidor/src/modulos/core/contratos/cuentas-por-cobrar.contratos.ts` y `…/casos-uso/cobros/registrar-cobro.ts`.

**Qué pasa:** `cobro_registrado` lleva `movimientoId`, pero no `cuentaBancariaId`. `cobro_anulado` no lleva ninguno de los dos, ni dice si Bancos dejó inverso. La regla contable necesita la cuenta (`lineaDeBanco`). Con Bancos activo, todo lo que no es efectivo se cobra como depósito, así que es el uso normal. Un evento ya guardado no se completa después.

**Texto (TEXTO 1, «Entra», punto 4, al final):**
> Además, `cobro_registrado` y `cobro_anulado` suman `cuentaBancariaId`, y `cobro_anulado` suma `movimientoId` y `anulacionEnBancos` (`sin_inverso`, `con_inverso` o nulo), como ya hace Planilla. **Debe existir antes del primer cobro real**, igual que el evento de depósito.

#### A-2. Cobrar con una nota que ya está en Bancos duplicaría el banco
**Qué pasa:** la oficina anota la nota de crédito en Bancos y después la liga en «Cobrar» (`nota_ligada`). Esa nota no tiene módulo de origen, así que Bancos **sí** publica `movimiento_registrado` y Contabilidad ya carga el banco. La fila «Cobro» de VCJ-12 lo cargaría otra vez.

**Texto (TEXTO 2, VCJ-12, regla 1, al final):**
> Un cobro con forma `nota_ligada` **no carga el banco**: ya lo cargó el movimiento de Bancos. Carga la cuenta con que se contabilizó esa nota (la del concepto «Cobros a clientes») y abona Clientes o Anticipos, con el tercero en su línea. Prueba: nota de Q1,000.00 y su cobro ligado; el banco sube Q1,000.00 una sola vez, Clientes baja Q1,000.00 y la cuenta del concepto termina en 0.00.

#### A-3. El dinero que pone el dueño saldría como ingreso
**Qué pasa:** en una finca es normal pagar la cuadrilla con dinero propio antes de cosechar. Sin `dinero_del_dueno`, ese efectivo solo entra como `sobrante`, que va a «Sobrantes de caja»: un ingreso falso. Si no se anota, el pago se rechaza por falta de saldo. La pregunta 5 lo reconoce, pero no hay paso ni salida manual.

**Texto (TEXTO 1, «Entra», punto 3):**
> Conteo a ciegas y ajuste (`faltante`, `sobrante`, `saldo_inicial` y `dinero_del_dueno`), con M-1 incorporado.

**Texto (TEXTO 1, regla 12, nueva):**
> 12. `dinero_del_dueno` vale en cualquier conteo con diferencia a favor, con motivo. La diferencia se puede repartir entre `dinero_del_dueno` y `sobrante`, y la suma es la diferencia exacta. Nunca es ingreso: va a aporte de capital (persona individual) o a cuenta por pagar al socio (sociedad). Antes de guardar un `sobrante` la ventana pregunta: «¿Lo puso el dueño, o es una venta que no se anotó?». Para pagar con dinero propio: se junta con el guardado, se cuenta, se ajusta y se paga.

**Además:** en la regla 9, la frase «Un sobrante se rechaza si lo esperado era negativo» queda: «Si lo esperado era negativo, esa parte solo puede ser `dinero_del_dueno`».

#### A-4. La compra pagada con efectivo de la venta queda sin rastro
**Qué pasa:** «Mientras no haya paso, se paga desde el banco» no resuelve la compra de diésel que ya se pagó en efectivo. `gasto` no acepta facturas y Cuentas por pagar exige un retiro. El efectivo saldría sin anotarse y el conteo lo daría por **pérdida**, cuando es un gasto con factura. Sí hay una salida manual con cifras correctas en el mayor.

**Texto (TEXTO 1, «A mano», reemplaza el punto de la compra):**
> **Compra con el efectivo de la venta:** la salida **se anota siempre, el mismo día**, con destino `otro` y el motivo «Pago de la factura [serie y número] de [proveedor]». La factura se registra en el Libro de compras. Antes del cierre, el contador hace una partida: Proveedores contra Salidas por clasificar. En Cuentas por pagar la factura seguirá apareciendo pendiente: no se vuelve a pagar, y esa diferencia se explica en el motivo del cierre. No se anota como faltante ni como depósito. Si pasa más de unas pocas veces al mes, entra **CXC-DG-G** antes del primer día.

### Medias

#### M-1. El efectivo inicial se contaría dos veces
**Qué pasa:** el TEXTO 3 pide al contador asentar a mano la apertura del efectivo. El `saldo_inicial` del primer conteo también hace partida (tabla 12.2: dinero guardado contra puente de apertura). Caja quedaría al doble.

**Texto (TEXTO 3, «Se suma a la hoja de alta», reemplaza el punto de la carga):**
> - La carga se revisa antes de cerrarla. El contador hace a mano, una vez, la apertura de sueldos y cuotas por pagar y de capital. **El efectivo guardado no se asienta a mano:** se cuenta el primer día, antes de vender, y entra como `saldo_inicial` contra la puente de apertura; el contador pasa esa puente a capital. Clientes la da el sistema cuando esté VCJ-12: **no se asienta a mano**.

#### M-2. La apertura de Clientes no entra sola
**Qué pasa:** la apertura se arma al cerrar la carga, con lo que contestan los módulos en ese momento (`armar-aperturas.ts`). Si VCJ-12 llega después, Clientes ya quedó fuera. Los saldos a favor de clientes tampoco se mencionan.

**Texto (TEXTO 2, VCJ-12, reemplaza la regla 5):**
> 5. Ventas y cobros responde en `contabilidad.saldos_de_auxiliares` los saldos de **Clientes, Anticipos de clientes y dinero guardado**. En la apertura responde solo los dos primeros; el efectivo entra por `saldo_inicial`. Si la carga ya se cerró, al instalar VCJ-12 y antes del primer cierre se vuelve a armar la apertura. El commit 6 prueba ese camino con ventas y cobros ya registrados en el mes.

#### M-3. Una sola cuenta «Caja» para todo esconde faltantes
**Qué pasa:** `efectivo_para_pagos` y `efectivo_para_planilla` son dinero retirado del banco, en manos de quien paga. Si comparten cuenta con el dinero de las ventas, un retiro sin liquidar se confunde con la venta guardada. Separarlos es solo un enlace del Excel: no pide código.

**Texto (TEXTO 2, VCJ-12, regla 2, reemplaza la segunda oración):**
> El Excel inicial enlaza `valores_por_depositar` y `caja_general_de_planilla` a «Caja», y `efectivo_para_pagos` y `efectivo_para_planilla` a otra cuenta, «Efectivo retirado para pagos». Cada empresa puede cambiarlo. Al cerrar, «Caja» se compara con el dinero guardado.

La decisión 3 se ajusta igual.

#### M-4. `gasto` queda sin control ni reporte
**Qué pasa:** la regla 4 pide motivo y reporte solo para `dueno` y `otro`. Sin tope, sin foto y sin otra persona, `gasto` sería la vía más fácil para sacar efectivo sin que nadie lo vea.

**Texto (TEXTO 1, regla 4, reemplaza):**
> 4. **Toda** salida guarda quién la registró, a quién se le dio, el destino y el monto, y sale en el reporte, también si se anuló. `gasto` pide concepto y el número del comprobante o, si no hay, el motivo. `dueno` y `otro` piden motivo. Ninguna pide otra persona en este recorte. Las salidas a `banco` salen aparte, como «Por comprobar con el estado de cuenta».

#### M-5. Anulaciones de Planilla: fecha y monto
**Qué pasa:**
- «Con su fecha» permite anular con una fecha anterior al último conteo, y eso cambia un saldo ya contado. Planilla sí deja escoger la fecha (`anular-pago.ts`).
- Si el anticipo «salió a otra persona» por un monto **menor**, Planilla devuelve la diferencia a la caja (`anticipo-por-error.ts`). La salida vigente seguiría por el monto original y Caja no cuadraría.

**Texto (TEXTO 1, regla 5, reemplaza desde «La salida de Planilla»):**
> La salida de Planilla solo se anula desde Planilla, en la misma transacción. Si se pagó con dinero guardado, la anulación lleva siempre la fecha de hoy. Un anticipo que «no salió» anula la salida. Uno que «salió a otra persona» por el mismo monto la deja vigente, ligada al anticipo correcto; si el monto es distinto, se anula y se crea otra por el monto correcto, las dos con fecha de hoy. El pago o anticipo se guarda como `efectivo_sin_banco`, que es la forma que Contabilidad ya sabe asentar.

**Prueba:** anticipo de Q500.00 que en realidad fue de Q300.00 a otra persona: el dinero guardado y Caja bajan Q300.00 en total.

#### M-6. Papeles que llegan después de un ajuste, y cobros con retención
**Qué pasa:**
- La regla 10 cubre el depósito anterior a un faltante, pero no la **venta** anterior a un sobrante: el mismo dinero quedaría como sobrante y como venta.
- La regla 10 también impediría corregir solo la boleta de un depósito viejo.
- La decisión 10 dice que cobrar con retención «ya funciona». Sin embargo, la regla 3 de VCJ-12 dejaría todo ese cobro «con error»: sin banco y sin rebajar Clientes. Si un comprador retiene en cada venta, deja de ser un caso raro.

**Texto (TEXTO 1, regla 10, agregar):**
> No aplica al corregir un depósito si no cambian la fecha ni el total. Una venta o un cobro en efectivo con fecha anterior a la de un sobrante ajustado vigente se rechaza: «Ese dinero ya se anotó como sobrante. Anule antes ese ajuste». Con la misma fecha, avisa y sale en el reporte.

**Texto (TEXTO 2, VCJ-12, regla 3, agregar):**
> Si en la pregunta 2 contestan que algún comprador le descuenta impuesto, las retenciones salen de esta lista y entran en el commit 3: el cobro carga «Retenciones de IVA por acreditar» o «Retenciones de ISR por acreditar» (cuentas de activo) por lo retenido, contra Clientes.

La cuenta exacta según el régimen la confirma el contador de la finca.

### Decisiones que me tocaba confirmar

| # | Respuesta |
|---|---|
| 1, 2, 4 y 10 | De acuerdo, con A-1, A-2 y M-6 |
| 3 | Con ajuste (M-3) |
| 5 y 6 | Aceptables en una oficina pequeña, con M-4 |
| 7 | «Saldos iguales» y el faltante solo como pérdida: **sí**. `saldo_inicial`: sí, con M-1 |
| 9 | **Sí:** el ingreso y la salida de bodega llevan la fecha de emisión |
| 11 y 12 | De acuerdo |

**Qué bloquea:**
- **Antes del primer registro real:** A-1, A-3, A-4, M-1, M-4, M-5 y la parte de M-6 del TEXTO 1.
- **Antes del primer cierre:** A-2, M-2, M-3 y la parte de retenciones de M-6.
- **Preguntas que más mueven el alcance:** 1, 2, 4 y 5. Subiría la **5** al grupo de urgentes.

## 21. Dictamen del recorte: columnas, reglas y pruebas

Con lo que cambien §19 y §20.

### CXC-DG-C recortado para la finca (6 commits)

Revisé el código en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b`. No escribí archivos ni corrí pruebas.

#### 1. Qué falta de verdad

| Necesidad | Hoy | Falta |
|---|---|---|
| Al banco, **con Bancos activo** | Hecho: `DepositarEfectivo` crea la nota, corrige y anula | Nada |
| Al banco, **sin Bancos** | No hay forma | Destino `banco` |
| Gasto y dueño | No hay forma. El reporte lo avisa (`AVISO_SIN_SALIDAS`, en `armar-dinero-guardado.ts`) | Destinos `gasto`, `dueno` y `otro` |
| Pagar a la cuadrilla | Sin Bancos se paga, pero el dinero guardado no baja. **Con Bancos activo, Planilla lo rechaza** en `pagar-sin-banco.ts` y `pagador-de-anticipos.ts` | Ligar el pago con la salida y abrir ese rechazo |
| Contar y ajustar | No existe para la caja directa | Dos tablas |

Ya existen y se reutilizan:
- el saldo único (`renglonesHasta`, `menorSaldo`, `restoAl`);
- el candado del dinero (`bajandoElDinero`);
- la regla de autoaprobación (`exigirQueSePuedaAutoaprobar`);
- el correlativo, la auditoría permanente y el disparador `anotar_una_sola_vez`.

**La parte corta de CXC-DG-D entra aquí.** Una finca con contabilidad casi seguro llevará Bancos, y sin esa parte no podría pagar a la gente con lo vendido.

#### 2. El cambio que más acorta: el pago de Planilla crea la salida

El diseño completo pide pagar en Planilla y luego anotar la salida aparte. Eso trae tres contratos, vetos y doble digitación, que el dueño no quiere. Propongo que sea un solo acto:

- En Planilla, al pagar en efectivo, se elige **«Del dinero guardado de las ventas»**.
- Planilla guarda el pago y, en la misma transacción, envía la orden `cuentas-por-cobrar.sacar_para_planilla` con: pago o anticipo, fecha, monto y a quién se le dio. Si no alcanza el dinero, no queda nada.
- Con esa opción no se aplica `PagoSinBancoConBancosActivo`. Sin ella, todo sigue como hoy.
- Al anular el pago, Planilla emite el aviso `planilla.pago_en_efectivo_anulado`. Ventas y cobros anula la salida con la misma fecha.
- Anticipo anulado por «no salió»: la salida se anula. Por «salió a otra persona»: la salida queda, porque el dinero sí se fue.
- Una salida de Planilla no se anula desde Ventas y cobros: «Anule el pago en Planilla».
- **Candados:** siempre filas de Planilla, después funciones, después dinero guardado. Ventas y cobros nunca bloquea filas de Planilla, así que no hay abrazo mortal. Este orden **reemplaza** el del §9.1 para este caso.
- La orden va **después** de guardar el pago o el anticipo, porque la llave foránea necesita la fila.
- Quien paga necesita además `salidas-de-valores.crear`.

No hay ciclo entre módulos: `cuentas-por-cobrar` suma `planilla` a `usaTablasDe`, y Planilla solo apunta a `terceros` y `bancos`. **PL-11 no debe hacer que Planilla apunte a Cultivos**, porque Cultivos ya usa a los dos.

#### 3. Tablas de ahora

Todas van en el esquema `cuentas_por_cobrar`, con `id`, `empresa_id not null`, marcas de tiempo, autoría, `politicaPorEmpresa()` y único `(id, empresa_id)`. Las llaves a tablas de empresa son compuestas y con índice.

**`salidas_de_valores`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `anio_de_numero`, `numero` | integer | no | Único por empresa y año |
| `fecha` | date | no | No futura |
| `destino` | text | no | `banco`, `gasto`, `dueno`, `planilla`, `otro` |
| `efectivo` | numeric(14,2) | no | > 0 |
| `banco`, `cuenta`, `boleta` | text ≤60/40/60 | sí | Las tres si y solo si es `banco` |
| `cuenta_normalizada`, `boleta_normalizada` | text generada | sí | Único parcial con `empresa_id`, en salidas `banco` vigentes |
| `concepto_id` | uuid | sí | → `conceptos_de_caja`; si y solo si es `gasto` |
| `tipo_de_comprobante` | text | sí | `recibo`, `otro`, `ninguno`; si y solo si es `gasto` |
| `numero_de_comprobante` | text ≤60 | sí | Obligatorio si el tipo no es `ninguno` |
| `pago_de_planilla_id` | uuid | sí | → `planilla.pagos` |
| `anticipo_de_planilla_id` | uuid | sí | → `planilla.descuentos_programados` |
| `entregado_a` | text ≤150 | no | |
| `motivo` | text ≤300 | sí | Obligatorio en `dueno`, `otro` y con fecha anterior a hoy |
| `clave_de_idempotencia`, `hash_del_contenido` | uuid, text | sí | Las dos o ninguna; único parcial |
| `estado` y anulación | — | — | `vigente` o `anulado`, con `anulado_en`, `anulado_por`, `motivo_de_anulacion` y `fecha_de_anulacion >= fecha` |

- `planilla` lleva exactamente una de sus dos llaves; los demás destinos, ninguna. Hay un único parcial por llave, en vigentes.
- Índice `(empresa_id, fecha)`.

**`conteos_de_valores`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `fecha` | date | no | La pone el servidor; la API no la recibe |
| `contado_en` | timestamptz | no | Tomado con el candado puesto |
| `efectivo_contado` | numeric(14,2) | no | ≥ 0 |
| `efectivo_esperado` | numeric(14,2) | no | Puede ser negativo |
| `diferencia_de_efectivo` | numeric(14,2) | no | Check: contado − esperado |
| `contado_por` | text ≤150 | sí | Solo si contó otra persona |
| idempotencia | — | sí | Igual que arriba |

- Índice `(empresa_id, contado_en desc)`. No se edita ni se anula: se cuenta de nuevo.

**`ajustes_de_conteo`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `conteo_id` | uuid | no | Único parcial en vigentes: un ajuste por conteo |
| `fecha` | date | no | La del conteo |
| `tipo` | text | no | `faltante`, `sobrante`, `saldo_inicial` |
| `monto` | numeric(14,2) | no | > 0 |
| `destino_del_faltante` | text | sí | Si y solo si es `faltante`; hoy solo `perdida` |
| `motivo` | text ≤300 | no | |
| `estado` y anulación | — | — | Igual que en salidas |

- Único parcial `(empresa_id)` para `saldo_inicial` vigente.

**Base de datos**
- `0039`, generada: las tres tablas.
- `0040`, `--custom`: `solo_se_anula()`, `anotar_una_sola_vez` y tres recursos en `core.recursos_de_auditoria_permanente`.
- Las tres tablas van en `restricciones-de-ventas-y-cobros.ts`: sin `delete`; solo se actualizan las columnas de anulación y el sello. En conteos, tampoco `update`.
- **No hace falta** ninguna función `security definer` nueva, ni migración en Planilla, ni rellenar datos.

#### 4. Reglas de ahora

**Salidas**
1. El efectivo no pasa de `menorSaldo(fecha, hoy)`. El rechazo no dice la cifra.
2. Si el mes está cerrado, se rechaza: «Regístrela con fecha de hoy y escriba en el motivo qué día salió el dinero».
3. **Con fecha anterior al último conteo, se rechaza.** Reemplaza el «faltante pendiente»: el gasto olvidado se anota hoy y el saldo coincide con lo contado.
4. `banco` solo sin Bancos. Con Bancos, la ventana lleva a «Depositar efectivo».
5. `gasto` no acepta facturas: esas van al Libro de compras.
6. Se anula con fecha de hoy, salvo las de Planilla, que llevan la fecha de la anulación del pago.

**Conteo**

7. Es a ciegas: la respuesta trae solo id, fecha y hora, y es igual cuadre o no. La diferencia la ve quien tiene `ajustes-de-conteo.crear` o `reportes-de-cartera.ver`.

**Ajuste**

8. Solo el último conteo, y solo si el saldo a su fecha y el de hoy siguen iguales a lo esperado. Si no: «Después de este conteo se anotaron movimientos. Cuente de nuevo».
9. El monto es siempre la diferencia exacta; lo calcula el servidor.
10. **Quien registró el conteo no lo ajusta mientras otra persona pueda hacerlo.** Si está solo, puede, y el reporte lo marca. Usa `exigirQueSePuedaAutoaprobar`, con su bloqueo de 30 días. No hay ventana de contraseña ni huella: la otra persona entra con su usuario. Tampoco hace falta corregir antes A-5.
11. `sobrante` se rechaza si lo esperado era negativo: primero se anota la venta o el cobro que falta.
12. Antes de guardar un faltante: «¿Lo tomó el dueño o fue un gasto que no se anotó? Regístrelo como salida y no lo ajuste». Si alguien lo va a reponer, no se ajusta.
13. Un depósito con fecha anterior a la de un faltante ajustado y vigente se rechaza: primero se anula el ajuste.
14. Anular un ajuste lleva la fecha de hoy. No se anula un sobrante o saldo inicial si ese dinero ya salió.

**M-1 del contador, incorporado**

15. Si el mes del conteo está cerrado, no se ajusta: «El mes de ese conteo ya se cerró. Cuente de nuevo y ajuste el conteo de hoy». Como no hay solicitud de autorización, se revisa una vez, al guardar. Anular sí se puede.
16. `saldo_inicial` vale en tres casos, siempre sin otro ajuste vigente: en un conteo del día del primero; para reemplazar uno anulado; o, si el mes del primer conteo ya se cerró, en el primer conteo de un mes abierto.

M-2 no aplica: es de CXC-DG-E.

**Permisos:** `salidas-de-valores.ver`, `.crear`, `.anular`; `conteos-de-valores.ver`, `.crear`; `ajustes-de-conteo.crear`, `.anular`.
- En soporte, los de escritura son `soloEmpresa`.
- `conteos-de-valores` y `ajustes-de-conteo` son recursos sensibles.
- El caporal no recibe ninguno.

**Excel:** la pantalla es de operación y no tiene. Salidas, conteos y ajustes salen en «Cobrado sin caja ni banco», que ya exporta.

#### 5. Fijo por seguridad

- No sacar más de lo que hay, con el candado del dinero en toda operación que lo baje.
- Una boleta o un pago no se usa dos veces; el doble toque en el teléfono no duplica.
- El conteo es a ciegas y no se edita.
- Quien contó no ajusta si hay otra persona.
- Nada se borra. Todo registro y anulación queda en la auditoría permanente.
- RLS por empresa y llaves compuestas; un id ajeno responde «no encontrado».
- El servidor pone fecha del conteo, montos esperados y montos de Planilla.
- No se escribe en un mes cerrado.

#### 6. Orden: 6 commits

1. **Base.** Las dos migraciones, privilegios, permisos, soporte, recursos sensibles, `registro-seguro` y `usaTablasDe`.
2. **Salidas, servidor.** Conceptos nuevos en `renglonesHasta` y en «registrado después del corte»; dar, anular, listar y ver; eventos `salida_de_valores_registrada` y `…_anulada`. Revisa `seguridad`.
3. **Planilla, servidor.** Orden, aviso, pago y anticipo con dinero guardado, y sus anulaciones. Revisa `seguridad`.
4. **Conteo y ajuste, servidor.** M-1, regla del depósito y eventos `ajuste_de_conteo_registrado` y `…_anulado`. Revisan el contador y `seguridad`.
5. **Pantalla «Dinero guardado».** Dar salida, contar y ajustar. En Planilla, la opción nueva al pagar y al dar un anticipo.
6. **Reporte y Excel.** Salidas por destino, conteos con su diferencia y ajustes, marcando los hechos por una sola persona. Quita `AVISO_SIN_SALIDAS`. Incluye la prueba de punta a punta.

Con 1, 2, 3 y la parte de salidas del 5 ya se puede operar.

**Contabilidad.** Las partidas son de VCJ-12, antes del primer cierre; hasta entonces los eventos quedan registrados. VpD es «Valores por depositar».

| Hecho | Debe | Haber |
|---|---|---|
| `planilla` | `caja_general_de_planilla` (la que el pago ya abona: queda en cero) | VpD |
| `gasto` | Cuenta del concepto | VpD |
| `dueno` | Retiro de capital, o cuenta por cobrar al socio si es sociedad | VpD |
| `banco` | `banco_sin_modulo` | VpD |
| `otro` | Salidas por clasificar | VpD |
| Faltante | Faltantes de caja; sin ese enlace, `perdidas_no_deducibles` | VpD |
| Sobrante | VpD | Sobrantes de caja; sin ese enlace, `otros_ingresos` |
| Saldo inicial | VpD | `puente_de_apertura` |

#### 7. Pruebas mínimas

1. Ventas por 5,000.00; gasto 300.00, dueño 700.00 y banco 1,000.00: quedan 3,000.00. Sacar 3,000.01 se rechaza; 3,000.00 pasa.
2. Venta de 1,000.00 el 05/01 y salida de 800.00 el 10/01. Otra con fecha 06/01: 200.01 se rechaza; 200.00 pasa y queda 0.00.
3. Recibo de 1,000.00 y gasto de 400.00. Se deposita el recibo con −400.00 sin recibo: depósito de 600.00, sin exceso, y queda 0.00.
4. Bancos activo y 3,000.00 guardados: se paga una planilla de 2,400.00 y quedan 600.00. Se anula el pago y vuelven a 3,000.00. Con solo 2,000.00 se rechaza y los recibos siguen por pagar.
5. Anticipo de 200.00: «no salió» devuelve 200.00; «a otra persona» no cambia el saldo.
6. Se esperan 600.00 y se cuentan 450.00: la respuesta no trae cifras. Ajuste de 150.00: queda 450.00.
7. Igual, pero antes de ajustar sale un gasto de 50.00: el ajuste se rechaza. Se cuentan 400.00 (esperado 550.00), se ajustan 150.00 y queda 400.00.
8. Tras el ajuste de la 6, un gasto de 150.00 con fecha anterior al conteo se rechaza. Se anula el ajuste (600.00) y se anota hoy: 450.00.
9. Primer conteo, esperado 0.00 y contado 2,000.00: `saldo_inicial` deja 2,000.00. Un segundo se rechaza.
10. **M-1 (prueba 53):** conteo del 31/01 con esperado 1,000.00 y contado 900.00, y enero cerrado. El ajuste se rechaza y el 31/01 sigue en 1,000.00. Se cuenta el 05/02 y se ajustan 100.00: 900.00. Sin Contabilidad, el del 31/01 pasa.
11. Dos personas con el permiso: quien contó no ajusta y la otra sí. Una sola persona: puede, y sale marcada.
12. Con PostgreSQL real: hay 1,000.00 y dos salidas de 600.00 a la vez; entra una. Una salida contra un pago de Planilla, en los dos órdenes: nunca queda negativo.
13. Misma clave y contenido: una sola salida. Boleta «A-123 45» y luego «a12345», misma cuenta: se rechaza. Pago, concepto o conteo de otra empresa: «no encontrado».

#### 8. Después, sin rehacer tablas

Todo se agrega con columnas que admiten nulo o tienen predeterminado, tablas nuevas o checks que se amplían:

| Después | Cómo se agrega |
|---|---|
| Cheques en salidas, conteos y ajustes | `cheques` con predeterminado 0, columnas de cheque y dos tablas. El check `efectivo > 0` pasa a ser de la suma |
| Otra persona con contraseña, topes y las seis variables | `autorizacion_id` y acciones nuevas. **No exigir por check la autorización en ajustes ya hechos** |
| Foto y datos de la factura | Columnas |
| `fondo_de_caja`, `cambio_a_efectivo` y pago de compras | Valores del check y sus llaves |
| Verificar el depósito sin Bancos | Dos columnas |
| Cobrar el faltante al responsable; dinero del dueño como ajuste | Valores del check y tercero |
| Faltante pendiente completo | Dos cifras más en conteos; rige desde el primer conteo nuevo |
| Quién manejó el dinero | Función y columnas; no se reconstruye hacia atrás |
| A-3, A-4, A-5 y CXC-DG-E | No dependen de estas tablas |

El destino `planilla` reemplaza a `pago_registrado` para Planilla; el de compras tendrá su propio nombre.

**Casos raros con salida manual**
- Cheque en la mano: anotar el cobro cuando ya esté en el banco.
- Fondos de otro origen: `otro`, con motivo.
- El dueño completa el pago de la gente: hoy el pago sale entero de una sola fuente. Se hacen dos pagos, uno del dinero guardado y otro de un retiro del banco.
- Ventas y cobros apagado al anular un pago: la salida queda vigente; se enciende y se corrige.

#### 9. Preguntas

**A la finca**
1. ¿Llevará Bancos? Recomiendo que sí. Este recorte sirve en los dos casos.
2. **¿Paga facturas (abono, combustible) con el efectivo de la venta?** Con Cuentas por pagar activo no hay cómo anotarlo, y el diseño completo tampoco lo resuelve. Salida manual: depositar y pagar por banco. Si lo hace seguido, necesita su propio paso.
3. ¿El dueño pone efectivo suyo para la planilla? Si es cada semana, conviene poder anotarlo. No está programado aquí ni en Planilla con Bancos activo.

**Al representante**
4. Sacar dinero para el dueño o para `otro` **sin pedir otra persona**, solo con permiso, motivo, auditoría y reporte. Se aparta de su respuesta del 24-dic-2026 (la pedía por omisión, configurable). Recomiendo aceptarlo en esta finca. Si no, suma un commit.
5. Que el ajuste lo haga la otra persona con su propio usuario, en vez de autorizar con contraseña. Mantiene su intención con mucho menos código.

**Al contador**
6. Confirmar que la regla 8 (saldos iguales) y un faltante que solo admite «pérdida» bastan para empezar.
7. Confirmar la forma simplificada de `saldo_inicial` (regla 16).

## 22. CXC-DG-C corta, commits 1 y 2: cómo quedó (2026-12-24)

**Hecho.** Las tres tablas (migraciones `0039` y `0040`), sus privilegios, permisos y auditoría permanente. Las salidas
(`/cuentas-por-cobrar/salidas-de-valores`: listar, ver, dar y anular), dentro del saldo guardado, del reporte y de «lo
registrado después del corte». Eventos `salida_de_valores_registrada` y `_anulada`,
`deposito_de_efectivo_registrado` y `_anulado`. A-1: `cobro_registrado` lleva `cuentaBancariaId`; `cobro_anulado`, además
`forma`, `movimientoId`, `anulacionEnBancos` y `fechaEnBancos`.

**Decisiones**
- `cobro_anulado` lleva dos fechas: `fechaDeAnulacion` (cuando Clientes o Anticipos vuelven a su saldo) y `fechaEnBancos`
  (la de la anulación de la nota; con `bancos.anulaciones.misma_fecha` puede ser la del depósito). Cómo cuadra la partida
  cuando difieren lo define `contador-guatemala` en VCJ-12.
- La salida compara con el saldo de última y sus textos rechazan el carácter nulo: un pedido que falla por otra cosa
  responde igual quepa o no el monto. La salida de Planilla (commit 3) sigue el mismo orden. Riesgo aceptado: probar con
  salidas reales y anularlas, porque deja auditoría permanente.
- Los eventos de salida no llevan `entregadoA` ni `motivo`: son datos de personas y la partida no los usa. Se leen de la
  salida.
- Los eventos de venta ya llevaban lo que usará VCJ-12: no se cambiaron.
- `cuentaBancariaId` solo va con las formas `deposito` y `nota_ligada`; en las demás es nulo porque no hay movimiento de
  Bancos.
- Toda salida con fecha anterior a hoy pide motivo (§21). Con la misma fecha del último conteo se admite; antes, no.
- Anular pide el mes de hoy abierto, porque el dinero vuelve con fecha de hoy.
- El número es `año-correlativo` solo si la empresa reinicia sus correlativos; si no, el correlativo solo.
- La clave de idempotencia es opcional; la misma clave con otro contenido se rechaza.

**A mano**
- A-4, compra pagada con el efectivo de la venta: salida con destino `otro` y motivo «Pago de la factura [serie y número]
  de [proveedor]».

**Pendiente**
- Commits 3 a 6: Planilla, conteo y ajuste (con la parte de M-6 sobre depósitos y ventas anteriores a un ajuste),
  pantallas, y reporte con «Por comprobar con el estado de cuenta», Excel y el retiro de `AVISO_SIN_SALIDAS`.
- Comprobante impreso de la salida: no se programó.
- VCJ-12: el depósito del efectivo de un turno de caja no publica evento de dinero guardado, y Contabilidad tendrá que
  leer el tipo de persona para la partida de `dueno`.

## 23. CXC-DG-C corta, commit 4: cómo quedó (2026-12-24)

**Hecho.** Contar a ciegas (`POST /cuentas-por-cobrar/conteos-de-valores`), listar y ver los conteos, ajustar el último
(`…/conteos-de-valores/:id/ajustes`) y anular un ajuste (`…/ajustes-de-conteo/:id/anular`). Los ajustes entran en el saldo
guardado, en el reporte y en «lo registrado después del corte». Eventos `ajuste_de_conteo_registrado` y `_anulado`.
M-1, A-3 (`dinero_del_dueno`) y la parte de M-6 sobre depósitos, ventas y cobros. Sin migraciones ni pantallas.

**Decisiones**
- Guardar un conteo responde solo `id`, `fecha` y `contadoEn`, también a quien ve los saldos. Lo esperado, la diferencia
  y los ajustes se leen después, con `reportes-de-cartera.ver` o `ajustes-de-conteo.crear` o `.anular`.
- El cliente no manda montos al ajustar: manda el tipo y, con `sobrante`, qué parte puso el dueño (`delDueno`). La suma
  de las filas es siempre la diferencia exacta.
- Un conteo se ajusta una sola vez. Anulado el ajuste, no se rehace: se cuenta de nuevo.
- Con lo esperado en negativo, un sobrante no pasa de lo contado; lo que falta para llegar a cero es dinero del dueño.
- «Sin otro ajuste vigente» para el saldo inicial (regla 16) se cumple a la letra: cualquier ajuste vigente de la empresa
  lo impide, también al reemplazar uno anulado.
- Quien registró el conteo recibe `quien_conto_no_ajusta` si otra persona activa tiene `ajustes-de-conteo.crear`. «Hecho
  por una sola persona» no se guarda: sale de comparar quién contó y quién ajustó.
- Anular un ajuste pide el mes de hoy abierto. Uno que no es faltante no se anula si su monto pasa de lo guardado hoy.
- La venta o el cobro anterior a un sobrante solo se rechaza si mueve efectivo sin caja. Corregir un depósito sin cambiar
  la fecha ni el total no mira los faltantes.
- En «lo registrado después del corte», el documento de un ajuste es su motivo: no tiene número.

**Anotado, no programado**
- Una venta con fecha atrasada que entra a la vez que se ajusta un sobrante no toma el candado del dinero: en ese
  instante podría pasar. Se corrige anulando el ajuste.

**Pendiente**
- Commit 5: pantallas, con las dos preguntas antes de guardar (faltante: «¿Lo tomó el dueño o fue un gasto…?»; sobrante:
  «¿Lo puso el dueño, o es una venta que no se anotó?»).
- Commit 6: conteos y ajustes en su sección del reporte y en el Excel, marcando los de una sola persona, y el aviso de la
  venta o el cobro con la misma fecha de un sobrante (M-6), que hoy entra sin avisar.
- VCJ-12: partidas de los ajustes; `dinero_del_dueno` necesita el tipo de persona.

## 24. Respuesta del representante del usuario (2026-12-24): papeles atrasados, ajustes y quién ve los conteos

_El dueño puede revisarla y cambiarla. Acepta el dictamen de `contador-guatemala` de hoy. Precisa §20 (A-3 y M-6) y §23._

**Criterio.** Se rechaza solo cuando el mismo dinero quedaría como ingreso dos veces, o cuando cambiaría lo que ya midió un faltante. Lo demás entra con aviso: en el primer mes llegan papeles atrasados y no se traba a la finca. Ningún aviso lleva montos ni pide confirmación.

### Qué se rechaza y qué avisa

Vale para efectivo sin caja y ajustes vigentes.

| Operación | Ajuste | Qué pasa |
|---|---|---|
| Venta o cobro con fecha **anterior** | `sobrante` | **Se rechaza** (R1). Manda aunque haya otros ajustes |
| Venta o cobro con fecha **anterior** | `saldo_inicial`, `dinero_del_dueno` o `faltante` | Entra con aviso (A1) |
| Venta o cobro del **mismo día**, anotado después del ajuste | `sobrante` | Entra con aviso (A2) y sale en el reporte |
| Venta o cobro del **mismo día** | Los otros tres | Entra sin aviso |
| Depósito **nuevo** con fecha **anterior** | `saldo_inicial`, `dinero_del_dueno` o `sobrante` | Entra con aviso (D1) y sale en el reporte (respuesta de `contador-guatemala`) |
| Anular un depósito de fecha igual o anterior, anotado **antes** del ajuste | Cualquiera | Entra con aviso (A1). Nunca se rechaza |
| Anular un depósito anotado **después** del ajuste | Cualquiera | Sin aviso: el ajuste no lo tomó en cuenta |
| Corregir la fecha o el total de un depósito anotado **después** del ajuste | Cualquiera menos el rechazo R2 | Aviso (D1) si queda con fecha anterior al conteo; si no, ninguno |
| Corregir la fecha o el total de un depósito, si `min(fechaDeReversa, fecha nueva)` es anterior al último faltante | `faltante` | **Se rechaza** (R2) |
| Corregir uno anotado **antes** del ajuste, si no se rechazó, y a la fecha del ajuste ahora había salido **más** (lo guardado baja) | Cualquiera | Entra con aviso (D1) |
| Lo mismo, si había salido **menos** (lo guardado sube) | Cualquiera | Entra con aviso (A1) |
| Lo mismo, si a la fecha de ningún ajuste cambia lo que había salido | Cualquiera | Libre, sin aviso |
| Corregir solo la boleta o la cuenta | Cualquiera | Libre, sin aviso |
| `saldo_inicial` con lo esperado en negativo | — | Se acepta por toda la diferencia (contado − esperado), con pregunta antes (P1) |
| `sobrante` con lo esperado en negativo | — | No pasa de lo contado; el resto solo puede ser `dinero_del_dueno`. Sigue igual |

En un depósito corregido, «anotado» es el momento en que se anotó el primero de la cadena de correcciones.

Si hay varios ajustes que avisan, sale un solo aviso, con la fecha del más reciente. Si corresponden A1 y A2, salen los dos.

### Mensajes exactos

- **R1** (cambia el texto de `dinero_ya_anotado_como_sobrante`):
  > «Ese dinero ya se anotó como sobrante. Anule antes ese ajuste, anote la venta o el cobro y cuente de nuevo.»
- **R2** (cambia el texto de `deposito_antes_de_un_faltante`, que también sale al depositar):
  > «Hay un faltante ajustado el [fecha], posterior a ese depósito. Anule antes ese ajuste, anote o corrija el depósito y cuente de nuevo.»
- **A1:**
  > «El [fecha] se contó el dinero y se anotó un ajuste. Si este dinero ya estaba en lo contado, o ya se había gastado, anote hoy una salida por ese monto o pídala a quien lleva el dinero guardado. Si está aparte y no se contó, no haga nada.»
- **A2:**
  > «Ese día se anotó un sobrante. Si este dinero es el mismo, pida que anulen el ajuste y cuenten de nuevo. Si es una venta o un cobro nuevo, no haga nada.»
- **P1** (en la ventana de ajuste, antes de guardar; es una pregunta, no un bloqueo):
  > «Salió más dinero del que había anotado. ¿Falta anotar una venta o un cobro? Anótelo primero y cuente de nuevo.»

  Botones: «Falta anotar algo» (cierra sin guardar) y «No falta nada, guardar».

- **D1** (depósito que baja lo guardado):
  > «El [fecha] se contó el dinero y se anotó un ajuste. Si este depósito ya había salido antes de contar, pida que anulen ese ajuste y cuenten de nuevo.»

**Respuesta de `contador-guatemala` (2026-12-24): el depósito que baja lo guardado.** Un depósito nuevo con fecha anterior
a un `saldo_inicial`, `dinero_del_dueno` o `sobrante` entra con aviso y sale en «Anotado después de un ajuste». No sirve
A1: dar además una salida bajaría el dinero dos veces y el siguiente conteo mostraría un sobrante que no es ingreso. La
misma regla vale al corregir un depósito cuando lo guardado a la fecha del ajuste baja (sube el total o se mueve a antes
del conteo).

A1 cambia un poco el texto del contador: quien vende puede no tener permiso para dar salidas.

### Texto de §20 A-3, reemplaza el «Además»

> Si lo esperado era negativo, un `sobrante` no pasa de lo contado; el resto solo puede ser `dinero_del_dueno`. El `saldo_inicial` sí admite toda la diferencia.

### Quien solo cuenta no ve las cifras de otras personas

**Decisión: no las ve.** Con el último conteo ajeno y las ventas del día calcularía lo esperado antes de contar, y el conteo dejaría de ser a ciegas (§19, regla 6).

- **Ve las cifras de todos** quien tiene `reportes-de-cartera.ver`, `ajustes-de-conteo.crear` o `ajustes-de-conteo.anular`, como hoy.
- **Quien solo tiene `conteos-de-valores.ver`** ve lo contado únicamente en los conteos que él registró, sin lo esperado, la diferencia ni los ajustes. «Suyo» lo decide el usuario que lo registró (`registradoPorId`), no el nombre escrito en `contadoPor`.
- **De los conteos ajenos** ve la fecha, la hora y quién contó. `efectivoContado` va en `null`, tanto en la lista como en la ficha. Lo oculta el servidor, no la pantalla.
- **Texto en lugar del monto:**
  > «Lo contó otra persona. El monto lo ve quien ajusta o ve los saldos.»
- **Es fijo, sin variable:** sigue el conteo a ciegas, que ya es fijo (§21, apartado 5). Cada empresa decide con los permisos quién ve las cifras.
- **En una finca de una sola persona no estorba:** quien también ajusta lo ve todo.
- **Al dar permisos:** quien ajusta necesita también `conteos-de-valores.ver`; si no, no puede abrir el conteo. Ayuda del permiso de ajustar: «Dé también el permiso de ver los conteos: sin él, no podrá abrir el que debe ajustar».

### Qué se programa y cuándo

| Commit | Cambio |
|---|---|
| 5 | A1 y A2 en la respuesta de la venta, del cobro y de anular o corregir un depósito; R1 y R2; `exigirSinFaltante` con `min(plan.fechaDeReversa, calculado.fecha)`; P1; ocultar lo contado por otros; ayuda del permiso de ajustar |
| 6 | Sección «Anotado después de un ajuste» en el reporte y el Excel: fecha, documento, monto, y fecha y tipo del ajuste |
| FINCA-RESTOS dinero | **Hecho** (§29): aviso del depósito atrasado, reporte y Excel, avisos fijos y textos de Planilla |

El commit 5 va antes del primer registro real; el 6, antes del primer cierre. No hay tablas ni migraciones.

**Pruebas:** los ejemplos a, c, d, e y f, el de la regla 2 y el de la regla 3 del dictamen, con sus cifras. Además, dos personas que cuentan: cada una ve su monto y recibe `null` en el de la otra, en la lista y en la ficha; quien ajusta ve los dos.

**Hoja de alta de la finca:**
> «Anote las ventas, los gastos y los depósitos atrasados **antes** del primer conteo. Después cuente.»

**A mano**
- El dinero ya estaba en lo contado: salida `otro` con fecha de hoy y el motivo «Ya estaba en el saldo inicial del [fecha]» (o en el dinero del dueño, o en el sobrante). Antes del cierre, el contador hace la partida del dictamen contra Salidas por clasificar.
- El sobrante ya se gastó y no se puede anular: la venta se anota al crédito con su fecha real, se cobra hoy y se da una salida `otro` por ese monto.

**Riesgo aceptado:** si nadie atiende el aviso, el siguiente conteo muestra un faltante que no es pérdida. Lo frenan la pregunta antes de guardar un faltante y la sección nueva del reporte.

**Confirmado por `contador-guatemala`:** el depósito nuevo anterior a un ajuste, con la respuesta de arriba.

## 25. CXC-DG-C corta, servidor de los commits 5 y 6: cómo quedó (2026-12-24)

**Hecho.** A1 y A2 en la respuesta de la venta (también al entregar un pedido), del cobro y de anular o corregir un
depósito; R1 y R2; lo contado por otros va en `null`; ayuda del permiso de ajustar. «Cobrado sin caja ni banco» suma
`salidas`, `porComprobar` (las del banco), `salidasPorDestino`, `conteos`, `ajustes` y `anotadoDespuesDeUnAjuste`, cada
uno con su hoja de Excel; se retiró `AVISO_SIN_SALIDAS` y los Excel del efectivo escriben nombres en vez de claves. Para
la pantalla: `GET /cuentas-por-cobrar/salidas-de-valores/conceptos` (con `salidas-de-valores.crear`). De las revisiones:
textos con carácter nulo al anular y desde la orden de Planilla, efectivo contado de hasta 10 cifras enteras y
`motivo_de_anulacion` fijo en la base (migración `0041`).

**Decisiones**
- Las fechas de A1 y R2 se escriben `dd/mm/aaaa`.
- Con el mes cerrado, «cambiar la fecha o el total» se decide por lo que pidió la persona, no por la fecha de hoy con que
  se anota: corregir solo la boleta sigue sin aviso.
- «Anotado después de un ajuste» sigue las mismas reglas que los avisos, solo con ajustes vigentes: se compara el momento
  en que se anotó con el del ajuste. Trae cobros y ventas en efectivo vigentes, depósitos anulados y depósitos corregidos
  en fecha o total; si a uno le tocan varios ajustes, sale el más reciente. Entra al reporte si su fecha o la del ajuste
  cae en el período.
- «Salidas por destino» suma las del período que seguían vigentes a su fecha final.
- El depósito nuevo anterior a un ajuste no avisa ni sale en la sección (por confirmar, §24).

**Anotado, no programado**
- El dictamen de `contador-guatemala` con los ejemplos a a f no está en el repositorio: las pruebas usan la tabla y los
  casos de §24.
- Las ventas de «Anotado después de un ajuste» siguen el acceso a la caja directa de quien pide el reporte.
- Los conteos seguidos de una misma persona con cifras distintas, y quién podía saber lo esperado, no se marcan.

**Pendiente**
- Pantallas: «Dinero guardado» con las preguntas antes de guardar (faltante, sobrante y P1), el texto «Lo contó otra
  persona. El monto lo ve quien ajusta o ve los saldos.», los avisos de la venta, del cobro y del depósito, y las
  secciones nuevas del reporte.
- Commit 3: pago y anticipo de Planilla con dinero guardado.
- Hoja de alta de la finca: «Anote las ventas, los gastos y los depósitos atrasados antes del primer conteo. Después
  cuente.»
- `contador-guatemala`: el depósito nuevo anterior a un ajuste (§24) y las partidas (VCJ-12).

## 26. CXC-DG-C corta, pantallas: cómo quedó (2026-12-24)

**Hecho.** «Ventas y cobros → Dinero guardado» (`/cuentas-por-cobrar/dinero-guardado`): anotar y anular salidas, contar a
ciegas, explicar la diferencia y anular el ajuste, con su ayuda. «Cobrado sin caja ni banco» muestra en pantalla y en
papel las salidas, las que hay que comprobar con el banco, los conteos, los ajustes y lo anotado después de un ajuste.
Anular y corregir un depósito muestran sus avisos. Probado en el navegador a 1366 y 360 px, en claro y oscuro, con tres
usuarios de distinto permiso.

**Decisiones**
- Una sola pantalla con dos pestañas («Salidas» y «Conteos») y sin ficha aparte: la tarjeta del conteo trae todo.
- El destino se escoge con botones a la vista; solo salen sus campos. «Al banco» no sale con Bancos activo: lleva a
  Cobros, «Depositar efectivo».
- Toda salida, conteo y ajuste se confirma con un resumen. Las preguntas del faltante y del sobrante van en esa
  confirmación; P1, con sus dos botones.
- «Explicar la diferencia» solo sale en el último conteo que no cuadró y nunca se ajustó. Los movimientos posteriores,
  el mes cerrado, quién contó y el saldo inicial los decide el servidor.
- El texto del dueño es siempre el de «sin dato fiscal» («Si la empresa es una sociedad:»): el cliente no sabe el tipo de
  persona.
- Del faltante no se ofrece «lo paga el responsable» (queda para después): el texto pide no ajustarlo.
- La salida de un pago a la gente dice «Se anula donde se hizo el pago», sin nombrar módulos.
- El saldo de arriba sale del reporte «Cobrado sin caja ni banco» de hoy; solo lo ve quien tiene
  `reportes-de-cartera.ver`.
- La lista de conceptos de gasto siembra la inicial si la empresa no tiene ninguno: sin caja quedaba vacía y no se podía
  anotar un gasto.

**Anotado, no programado**
- Sin caja no hay pantalla para agregar conceptos de gasto (su catálogo está junto a la caja): quedan «Compras menores»,
  «Servicios» y «Otros».
- Un «Saldo inicial» que ya no vale se ofrece igual y el servidor lo rechaza con su mensaje.
- La lista de salidas no tiene filtro ni detalle aparte; el cierre del mes anterior del §11.4 no está en el reporte.
- No se probó en el navegador con Bancos activo ni el aviso de anular o corregir un depósito.

**Pendiente**
- Commit 3: pago y anticipo de Planilla con dinero guardado, con su opción en pantalla.
- Hoja de alta de la finca y lo de `contador-guatemala` del §25.

## 27. CXC-DG-C corta, commit 3: cómo quedó (2026-12-24)

**Hecho.** `POST /planilla/pagos/sin-banco`, `POST /planilla/anticipos` y `…/anticipos/:id/pagar` aceptan
`delDineroGuardado`. Planilla guarda el pago y, en la misma transacción, envía la orden
`cuentas-por-cobrar.sacar_para_planilla`; al anular emite el aviso `planilla.pago_en_efectivo_anulado`
(`core/contratos/planilla-dinero-guardado.contratos.ts`). Sin migraciones ni pantallas.

**Decisiones**
- La orden va de última en todos los pagos, y el aviso de última en las anulaciones: la comparación con el saldo sigue
  siendo lo último que puede fallar. Los textos no válidos se rechazan también en el dominio de la salida.
- El pago se guarda como `efectivo_sin_banco` y no lleva columna nueva: si salió de lo guardado se sabe por su salida.
- La salida dice a quién se le dio: el nombre si es una sola persona, o «N personas de la planilla». Su motivo es «Pago
  anotado en Planilla».
- Pide `salidas-de-valores.crear`, también cuando una corrección por otro monto vuelve a sacar dinero. Anular no pide
  permiso de Ventas y cobros.
- Lo que salió de lo guardado solo se anula con fecha de hoy: con otra fecha se rechaza (`salida_de_planilla_se_anula_hoy`),
  no se cambia sola.
- «Salió a otra persona» por el mismo monto liga la salida al anticipo correcto y cambia a quién se le dio (auditoría
  `corregir`); para eso `arrancar_app` puede actualizar `anticipo_de_planilla_id` y `entregado_a`. No publica evento: el
  dinero no se movió, y la anulación posterior lleva el anticipo nuevo. **VCJ-12 debe casar la partida por `salidaId`.**
- Un anticipo pagado de lo guardado que se **condona** deja la salida vigente: el dinero sí salió.
- Al anular por error con Bancos activo, si el anticipo tiene salida vigente (pregunta
  `planilla.salio_del_dinero_guardado`) no se manda a depositar contra la caja general de planilla: se avisa que el
  efectivo volvió al dinero guardado y que se lleva al banco con «Depositar efectivo».
- Con Ventas y cobros apagado la opción se rechaza con «Esa forma de pago no está disponible.».
- El anulador de una salida (`esquemaAnularSalida`) usa el mismo filtro de textos que al darla.

**Anotado, no programado**
- Con Ventas y cobros apagado al anular un pago, su salida queda vigente. Al encenderlo de nuevo no se puede anular desde
  allí: se cuenta el dinero y la diferencia se ajusta como `dinero_del_dueno` o sobrante.
- El motivo de una anulación sigue sin protegerlo el disparador `anotar_anulacion`.
- Quien tiene `salidas-de-valores.ver` ve el monto de lo pagado, y el nombre si fue a una sola persona, aunque no vea
  montos de Planilla (§20 M-4: toda salida dice a quién y cuánto). Que lo confirme `seguridad`.

**Pendiente**
- Revisión de `seguridad`.
- Commit 5: la opción «Del dinero guardado de las ventas» en Planilla, solo con Ventas y cobros activo y con
  `salidas-de-valores.crear`; y al anular, no ofrecer otra fecha que hoy.
- Commit 5, **obligatorio**: al anular por error un anticipo que salió de lo guardado, la pantalla no puede repetir antes de
  confirmar «deposítelo y clasifique el depósito contra la caja general de planilla» (`lineasDelEfectivo`, que usan el
  resumen y la confirmación del cierre): contaría el efectivo dos veces. Debe saber si hubo salida y decir lo mismo que el
  servidor (`efectivo_vuelve_al_dinero_guardado`).

## 28. CXC-DG-C corta, la opción en Planilla: cómo quedó (2026-12-24)

**Hecho.** «Del dinero guardado de las ventas» al pagar una planilla y al registrar o pagar un anticipo, solo con Ventas y
cobros encendido y con `salidas-de-valores.crear`. Al anular el pago o el anticipo, la ventana dice que el efectivo vuelve
allí. Probado en el navegador a 1366 y 360 px: pagar, ver la ficha y anular; anticipo rechazado por falta de dinero,
registrado y anulado por «no salió»; y las opciones con Bancos y sin él.

**Decisiones**
- En la planilla es una forma más, al final de las pestañas. Pide lo mismo que el efectivo (quién paga y firma o huella).
- En el anticipo es una «Forma de pago» más. Con Bancos activo y sin cuentas ni chequeras a la vista, la ventana abre en
  ella en vez de «registrar para que otra persona lo pague».
- El servidor dice si salió de lo guardado: `salioDelDineroGuardado` en la ficha del pago y en la del descuento (no en las
  listas). La ventana de anular un anticipo en efectivo pide la ficha al abrirse.
- La ficha del pago muestra «Salió: Del dinero guardado de las ventas». Al anularlo no se pide fecha: es la de hoy.
- Los tres rechazos del dinero guardado dicen cómo corregir desde Planilla, sin decir cuánto hay.
- De paso se corrigió un fallo que ya estaba: un ciclo entre los textos de descuentos y los de autorizaciones dejaba sin
  abrir «Descuentos» al entrar directo, al menos con el servidor de desarrollo (`composables/descuentos/nombres-de-forma.ts`).

**Anotado, no programado**
- Los avisos del servidor al anular un anticipo siguen diciendo «en libros ya volvió a la caja» y «vuelven a la caja en
  libros», también cuando el efectivo volvió al dinero guardado.
- Si la ficha no responde al abrir la anulación de un anticipo, la ventana habla como si no hubiera salido de lo guardado;
  el aviso del servidor, después, sí lo dice.
- Desde «Pagar la planilla» no se ve cuánto hay guardado: se ve en «Dinero guardado».

**Pendiente**
- Revisión de `seguridad` del commit 3 y de `salioDelDineroGuardado`.
- Hoja de alta de la finca y lo de `contador-guatemala` del §25.

## 29. FINCA-RESTOS dinero: cómo quedó (2026-12-24)

**Hecho.** El depósito atrasado y la corrección que baja lo guardado avisan con D1 y salen en «Anotado después de un
ajuste» («Depósito atrasado»). El reporte ya no marca «Depósito corregido» cuando solo cambió la boleta y prefiere
«Depósito anulado»; el Excel dice el estado de cada salida, explica los totales y trae quién y por qué se anuló un
ajuste, con una prueba que abre el archivo y compara cifras. Los avisos de anotar, corregir y anular un depósito quedan
fijos en pantalla; «Otra cosa» explica cómo anotar el pago de una factura y que no se vuelve a pagar. En Planilla, los
avisos ya no dicen «la caja» cuando el efectivo volvió al dinero guardado, el motivo de 300 letras se anula, y las
ventanas esperan a saber de dónde salió el dinero y a que carguen las cuentas.

**Decisiones**
- Corregir un depósito se juzga con el ajuste más reciente para el que cambia lo que había salido. Si no cambia para
  ninguno (mover la fecha entre dos días ya contados), ya no avisa: A1 pedía una salida que no hacía falta.
- Un depósito nuevo del mismo día del ajuste no avisa: lo normal es contar y después ir al banco.
- En «Anotado después de un ajuste», un depósito corregido dejó igual lo guardado si el total no cambió y quedó anotado
  el día en que se revirtió el anterior. Así, con el mes cerrado, corregir solo la boleta no sale.
- Un depósito anotado después de un ajuste no estaba en él: anularlo no avisa, y corregirlo avisa D1 solo si queda con
  fecha anterior al conteo. «Anotado» es el momento del primero de la cadena de correcciones, aunque alguna haya cambiado
  la fecha o el total.
- Al anular desde Planilla, si «Anulado desde Planilla: » más el motivo pasa de 300 letras, se guarda solo el motivo.
- La advertencia de la factura dice «lo que debe a sus proveedores», sin nombrar el módulo, y solo sale si está activo.

**Anotado, no programado**
- «Anotado después de un ajuste» todavía lista como «Depósito anulado» o «Depósito corregido» uno atrasado que ya no pide
  nada según los avisos.
- Corregir dos veces solo la boleta de un depósito atrasado lo saca de «Anotado después de un ajuste».
- «Depósito corregido» muestra la fecha y el total nuevos, no los anteriores (están en «Depósitos por revisar»).
- Al anular un pago, la ficha deja de decir «Salió: Del dinero guardado de las ventas».
- Con Ventas y cobros apagado, la ficha no puede saber que el pago salió de lo guardado (§27).

**Pendiente**
- Probar en el navegador los avisos fijos del depósito (con Bancos activo) y las ventanas de Planilla.
- Revisión de `seguridad` del commit 3 de CXC-DG-C y de `salioDelDineroGuardado` (§28).

## 30. Respuesta del representante del usuario (2026-12-25): CXC-DG-G, pagar una compra con el dinero guardado

_El dueño puede revisarla y cambiarla. Reemplaza la salida manual de §20 A-4 cuando el paso esté instalado._

**Cuándo.** Se programa ya, sin esperar la respuesta 4 del papá, después del dictamen de `arquitecto-de-datos` y `seguridad`. **No es condición del primer día**, salvo que el papá diga que compra seguido con el efectivo de la venta.

**Orden con VCJ-12.** Comparten módulo y migraciones: Ventas y cobros toma el número libre al unir y VCJ-12 no se detiene. La regla contable del destino `proveedor` entra con el que se una de último de los dos. Sin ella no se cierra el primer mes, y el hecho queda «con error», a la vista.

**Qué hace.** Es un solo acto en Cuentas por pagar, con el patrón de Planilla (§27). Guarda el pago y, de última en la misma transacción, ordena la salida a Ventas y cobros. Si no alcanza, no queda nada guardado y el rechazo no dice cuánto hay.

**Reglas**
1. Un proveedor por operación, de 1 a 100 documentos autorizados, en contraseña vigente, en quetzales y con saldo. También saldos iniciales. Se permiten abonos.
2. Sale exactamente lo que se paga, sin pasar de `menorSaldo(fecha, hoy)`. Con retención se entrega el neto; lo retenido sigue por pagar a la SAT.
3. Dos fuentes de dinero son dos pagos.
4. La fecha no es futura, ni anterior a la emisión, al inicio o al último conteo (el mismo día sí), y cae en mes abierto. Si es anterior a hoy, lleva motivo. Si el dinero salió antes del conteo, se paga con fecha de hoy y el motivo dice el día real.
5. Si hay un faltante ajustado vigente, la ventana avisa y no bloquea: «Si este dinero ya se ajustó como faltante, anule antes ese ajuste».
6. Se anula desde Cuentas por pagar, con fecha de hoy y mes abierto, y solo si el dinero no salió o lo devolvieron. El efectivo vuelve hoy y la deuda reaparece. Desde «Dinero guardado» se rechaza: «Esta salida pagó a un proveedor: anule el pago en Cuentas por pagar».
7. Reaplicar no mueve el efectivo ni la salida.
8. El umbral de bancarización usa el evaluador y el parámetro que ya existen.
9. Con Ventas y cobros apagado, pagar y anular se rechazan y el mensaje dice por qué.
10. Un pago desde un retiro del banco funciona igual que hoy y no crea salida.

**Permisos (ninguno nuevo)**
- Pagar: `cuentas-por-pagar.pagos.pagar-en-efectivo` y `cuentas-por-cobrar.salidas-de-valores.crear`.
- Llegar al umbral cuando la empresa pierde IVA o ISR: además, `cuentas-por-pagar.pagos.efectivo-sin-bancarizar` y motivo.
- Anular: `cuentas-por-pagar.pagos.anular`.
- La opción no se ofrece sin los dos permisos de pagar ni con Ventas y cobros apagado.

**Datos (los confirma `arquitecto-de-datos`)**
- Cuentas por pagar: se conserva `forma='efectivo'` y se agrega `del_dinero_guardado`. En efectivo vale exactamente uno entre `retiro_id` y `del_dinero_guardado`; en las demás formas, ninguno. Lleva clave de idempotencia y único `(id, empresa_id)`.
- Ventas y cobros: destino `proveedor` y `pago_de_proveedor_id`, con llave compuesta y único parcial en las salidas vigentes. Existe si y solo si el destino es `proveedor`, y no se cambia después. `usaTablasDe` suma `cuentas-por-pagar`.
- Contrato: `cuentas-por-cobrar.sacar_para_proveedor` y otra **orden**, no aviso, para devolver al anular.
- El evento del pago lleva `delDineroGuardado` desde el primer día.

**Partidas**

| Hecho | Debe | Haber |
|---|---|---|
| Pago (regla actual, no cambia) | Proveedores | `efectivo_para_pagos` |
| Salida con destino `proveedor` | `efectivo_para_pagos` | `valores_por_depositar` |

Por estos pagos, `efectivo_para_pagos` queda en 0.00 el mismo día. Anular crea las dos partidas inversas con fecha de hoy.

**No entra:** «Pagar de contado» (después; sube al primer mes si la finca compra así cada semana o más), anticipo sin factura, diferencias de centavos en esta ventana, reintegro directo al dinero guardado, tope interno menor que el de ley, y reportes, permisos o variables nuevas.

**Cuatro commits**
1. Datos y contrato. Revisan `arquitecto-de-datos` y `seguridad`.
2. Servidor: pagar.
3. Servidor: anular y lecturas. Con retiro nulo, la ficha, el comprobante, R9, los pagos realizados y las salidas (también en Excel) dicen «Del dinero guardado de las ventas». Revisan `seguridad` y `contador-guatemala`.
4. Pantallas y textos. «Otra cosa» deja de pedir que se anote ahí el pago de una factura (`textos-de-dinero-guardado.ts` y su prueba). Se prueba en el recorrido de la finca.

**Pruebas:** los casos 1 a 15 del dictamen del contador (2026-12-25), que se copian debajo de este apartado. Los casos 11 y 11b, con PostgreSQL real. La parte contable del caso 1 va con la regla de VCJ-12.

**Transición:** lo anotado en «Otra cosa» se anula hoy y se paga hoy; el efecto neto es 0.00. Si el contador ya hizo la partida manual, primero se reversa.

**Aparte, sin frenar:** `contador-guatemala` confirma si el umbral se mide sobre el neto cuando hay retenciones. Si es así, se corrige antes de que una empresa agente de retención pague en efectivo. También se cotejan los artículos y el umbral con el texto oficial antes de citarlos en las ayudas.

### 30.1 Casos de prueba (dictamen de `contador-guatemala`, 2026-12-25)

| # | Situación | Resultado |
|---|---|---|
| 1 | Guardado 10,000.00; factura 3,360.00 (3,000.00 + IVA 360.00) | Quedan 6,640.00; deuda 0.00; un pago y una salida; Bancos sin movimiento. Con VCJ-12: puente 0.00 y dinero guardado −3,360.00 |
| 2 | Guardado 3,000.00; la misma factura | Se rechaza sin pago, sin salida y sin gastar número |
| 3 | Abono de 1,000.00 a la factura de 3,360.00 | Saldo 2,360.00; luego 2,360.01 se rechaza y 2,360.00 la deja en 0.00 |
| 4 | Guardado 12,000.00; factura 11,200.00 con ISR retenido 500.00 | Se pagan 10,700.00 y quedan 1,300.00; la retención de 500.00 sigue por pagar; 10,700.01 se rechaza |
| 4b | La misma, con abono de 5,000.00 | Saldo 5,700.00; la retención se descuenta una sola vez |
| 5 | En el mes ya se pagó 18,000.00 con cheque al proveedor | 11,999.99 pasa; 12,000.00 se bloquea; con permiso y motivo pasa y sale en R9; a un pequeño contribuyente le pasa |
| 5b | Factura de 35,000.00, abono de 1,000.00 | Se bloquea |
| 6 | Dos facturas de 29,000.00, pagadas el 31/01 y el 01/02 | Pasan las dos |
| 7 | Caso 1 pagado el 10 y anulado el 15 | Del 10 al 14, 6,640.00; el 15, 10,000.00; deuda 3,360.00; se puede volver a pagar |
| 8 | Conteo el 12 | Pago con fecha 11 se rechaza; con fecha 12 pasa |
| 9 | Esperado 10,000.00, contado 6,640.00, sin ajustar | Se paga hoy 3,360.00 y el nuevo conteo da diferencia 0.00 |
| 9b | Lo mismo, con el faltante de 3,360.00 ya ajustado | Pagar sin anular el ajuste dejaría 3,280.00: la ventana lo advierte |
| 10 | Venta de 5,000.00 el 05, salida de 4,000.00 el 10 | Pago con fecha 06: 1,000.01 se rechaza y 1,000.00 pasa |
| 11 | Hay 1,000.00 y entran a la vez dos pagos de 600.00, o un pago y una planilla | Entra uno solo (PostgreSQL real) |
| 11b | Doble toque con la misma clave | Un solo pago |
| 12 | Guardado inicial 10,000.00; «Otra cosa» de 3,360.00 anulada y luego pagada | Guardado 6,640.00; deuda 0.00 |
| 13 | Reaplicar 1,000.00 de F1 a F2 | Guardado igual; F1 sube 1,000.00 y F2 baja 1,000.00 |
| 14 | Otra empresa, sin permiso, módulo apagado, sin contraseña, sin autorizar, en dólares | Se rechaza y no queda nada |
| 15 | Pago desde un retiro del banco | Funciona igual que hoy y no crea salida |

## 31. CXC-DG-G, servidor (commits 1 a 3): cómo quedó (2026-12-25)

**Hecho.** Migraciones `0021` y `0022` de Cuentas por pagar y `0044` de Cuentas por cobrar. Contabilidad no lleva migración: la regla del destino `proveedor` (Debe `efectivo_para_pagos`, Haber `valores_por_depositar`) usa las reglas de VCJ-12.

**Qué quedó**
- `POST /cuentas-por-pagar/pagos/con-dinero-guardado`, con clave de idempotencia: guarda el pago y, en la misma transacción, ordena `cuentas-por-cobrar.sacar_para_proveedor`. Permisos `pagos.pagar-en-efectivo` y `salidas-de-valores.crear`; sobre el umbral, además la excepción y su motivo.
- Anular (`pagos.anular`) ordena `cuentas-por-cobrar.devolver_de_proveedor`. Si no encuentra la salida vigente o el monto no coincide, no se anula nada.
- Reaplicar **cualquier** pago en efectivo, también el de un retiro, vuelve a mirar el umbral con los cargos nuevos; si bloquea y el pago no usó la excepción: «Anule el pago y páguelo de nuevo».
- Las lecturas: el comprobante lleva la leyenda «Del dinero guardado de las ventas» y firma «Entregado por (empresa)»; R9 lo pone en la columna del retiro; los pagos realizados, en la de la cuenta (pantalla y Excel). La ficha y la lista mandan `delDineroGuardado` para que la pantalla lo diga.

**Decisiones**
- «A quién se le dio» es el nombre del proveedor; quien recibió queda en el recibo (`recibidoPor`).
- El motivo de la salida es `Pago a proveedor: <motivo>` solo si la persona escribió uno.
- El aviso del faltante ya ajustado (regla 5) será un texto fijo de la ventana: no se agrega lectura nueva.
- Anular exige la fecha de hoy y, con Ventas y cobros apagado, se rechaza con su propio mensaje.

**Límites aceptados**
- La base no garantiza que cada pago con dinero guardado tenga su salida vigente por el mismo monto: lo hace la transacción y lo revisan las pruebas.
- Con Cuentas por pagar apagado, una salida a proveedor no se puede anular hasta encenderlo.
- Quien tiene `salidas-de-valores.ver` ve el proveedor y el monto (§20 M-4).

**Pendiente**
- Commit 4: hecho (§32).
- `contador-guatemala`: el umbral antes de retenciones ya está aplicado (§33); la fecha del mes anterior permite partir pagos entre dos meses; «Otra cosa» y «gasto» no suman a lo pagado al proveedor. Falta la revisión del commit 3 por `seguridad` y `contador-guatemala`.
- El cruce de candados de Planilla con Contabilidad: corregido (§33).

## 32. CXC-DG-G, pantallas (commit 4): cómo quedó (2026-12-25)

**Hecho.** Sin migraciones ni permisos nuevos.

**Qué quedó**
- Página «Pagar con el dinero guardado» (`/cuentas-por-pagar/pagos/con-dinero-guardado`): un proveedor, sus documentos autorizados con el saldo propuesto, fecha, quién recibe, recibo del proveedor, motivo y, si el servidor bloquea por bancarización, la excepción. Confirma con el resumen y al terminar ofrece ver el pago, imprimir el comprobante y registrar otro.
- Se entra desde la contraseña (con proveedor y contraseña ya elegidos), desde «Pagos» y desde «Pagar en efectivo» cuando no hay retiros. Solo con los dos permisos y Ventas y cobros activo.
- Ficha y lista del pago: «Del dinero guardado de las ventas»; al anular, «El efectivo vuelve hoy a estar guardado».
- Dinero guardado: destino «Proveedor»; la salida «se anula donde se hizo el pago».
- Con Cuentas por pagar, «Un gasto», «Otra cosa» y las preguntas de ayuda ya no mandan a anotar a mano el pago de una factura; sin él, sigue la salida «Otra cosa».

**Decisiones de interfaz**
- No se muestra el saldo guardado (se cuenta a ciegas): si no alcanza, lo dice el servidor y no se guarda nada.
- Los dos avisos (antes de contar y faltante ya ajustado) son texto fijo bajo el motivo.
- El motivo se ve siempre y es obligatorio solo con una fecha anterior a hoy.
- Se reutilizan las piezas del reparto de efectivo, con un solo proveedor y sin diferencias de centavos.
- Con un solo retiro, «Pagar en efectivo» sigue pasando directo; desde la contraseña hay botón propio.

**Anotado, no programado**
- El rechazo por dinero ya contado dice «Anótela con fecha de hoy» (habla de la salida); el remedio es el mismo: fecha de hoy y el día real en el motivo.
- La página no lleva ayuda «¿Cómo se usa?» propia.
- Si el proveedor no tiene contraseña, sale sin documentos, como en el reparto de efectivo: primero se hace la contraseña.

**Pendiente**
- Verlo en el navegador y en el Android, y probarlo en el recorrido de la finca.
- Siguen las revisiones del commit 3 por `seguridad` y `contador-guatemala` (§31).

## 33. CXC-DG-G-RESTOS: cómo quedó (2026-12-25)

**Hecho.** Sin migraciones, permisos ni rutas nuevas.

| Paso | Estado |
|---|---|
| CXC-DG-G-RESTOS | **Hecho (2026-12-25).** Falta verlo en el navegador y la suite completa al integrar. |

**Qué quedó**
- **Umbral antes de retenciones** (entregado más retenido que el pago descuenta): en el pago en efectivo (retiro y dinero guardado), en lo pagado del mes (lo que Cuentas por pagar responde al Libro, los avisos de cheques y notas, «lo pagado en el mes» de la ventana y R9), en los avisos anticipados de las dos ventanas y al reaplicar, donde solo se suma la diferencia entre lo retenido nuevo y lo anterior. En R9, «efectivo» sigue siendo lo entregado y lleva una leyenda que lo dice. Ejemplo probado: dos facturas de 15,400.00 con 687.50 retenidos se pagan con 29,425.00 y el segundo pago se bloquea por 30,800.00.
- **Candados:** Planilla pide `cuentas-por-cobrar.tomar_dinero_guardado` con sus filas ya bloqueadas y antes de publicar, al pagar, al entregar un anticipo y al anular. Una prueba hace de salida a medias en PostgreSQL real y comprueba que Planilla espera sin tener el candado de contabilizar.
- **Reaplicar** se rechaza, cuando el Libro dice `bloquear` de los cargos nuevos, si sube lo pagado en efectivo a un documento del umbral o más o lo retenido (que suma al mes), o si los cargos de antes (evaluados con el mismo proveedor y fecha y monto cero) no dan también `bloquear` o no perdían el crédito fiscal o el costo que pierden los nuevos. Lo demás, también el «avisar» sin datos fiscales de los cargos nuevos, sale como aviso.
- **Pantallas:** el faltante manda a pagar la factura «con el dinero guardado» si se llevan las deudas con proveedores; la página de un solo proveedor ya no habla de reparto; anular advierte «solo si el dinero no salió o si ya se lo devolvieron»; el selector se bloquea mientras envía y escoger el mismo proveedor no borra lo escrito; el rechazo por dinero ya contado o mes cerrado habla del pago.

**Límites anotados, no programados**
- Reaplicar no vuelve a mirar el umbral de un pago que ya usó la excepción (dictamen, punto 9): queda auditado como «corregir».
- Al reaplicar se compara qué se pierde (crédito fiscal, costo), no cuánto: el efecto es la unión de los cargos. Un pago que ya mezclaba documentos con y sin crédito fiscal, hecho cuando el mes no llegaba al umbral, puede pasarse a más documentos con crédito; queda el aviso.
- El reporte de Caja chica y Cuentas por liquidar ya sumaban antes de retenciones; no cambian.
- El caso 5 del pequeño contribuyente se prueba por la vía del retiro (`cuentas-por-pagar-pagos-efectivo-bancarizacion`), no con el dinero guardado: usa el mismo evaluador.
- El caso 9b (faltante ya ajustado) solo tiene el texto fijo de la ventana.
- Sin prueba del composable de la página (conservar la clave tras un fallo), ni del texto de la lista de pagos o de la tarjeta de salida «Proveedor».
- La prueba de la llave hacia otra empresa sigue sin comprobar el nombre de la restricción, y la de migración no parte de una base anterior.
- Un pago en efectivo desde un retiro sigue ignorando en silencio una fecha distinta de hoy al anular (comportamiento anterior).
- Falta cotejar el artículo 20 del Decreto 20-2006 (reformado por el 27 del 4-2012) con el texto oficial antes de citarlo en las ayudas.
- Sigue pendiente la revisión de `seguridad` y `contador-guatemala` (§31).

## CXC-DG-D: pagar a la gente con el efectivo de la venta y llevar Bancos (2026-12-25)

> **Respuesta del representante del usuario (2026-12-25): CXC-DG-D.** _El dueño puede revisarla y cambiarla._
>
> 1. CXC-DG-D queda cubierto por CXC-DG-C corta (§27 y §28) para empresas con Planilla. Antes del primer pago real: revisión de `seguridad` del commit 3 y de `salioDelDineroGuardado`, prueba por API de la semana completa con factura y recibo, y esa semana en el recorrido de la finca.
> 2. Quien aprobó la planilla puede pagarla en efectivo, con el aviso `aprobo_y_paga` y la entrada `autorizar` en la auditoría, sin bloqueo. Vale para las dos formas de `PagarSinBanco`. Aplica `diseno-planilla.md` §27.3, punto 1. Va antes del primer pago real.
> 3. Anotado: opción por empresa `avisar` o `bloquear` (nombre propuesto: `planilla.pagos.aprobar_y_pagar_en_efectivo`; predeterminado `avisar`; auditada). Obligatoria antes de la primera empresa que encienda aprobaciones en Bancos y pague con efectivo guardado. Se adelanta si `seguridad` lo pide.
> 4. Primer mes: «Fecha de entrega» opcional al pagar, solo en las dos formas en efectivo; vacía es hoy. Si es anterior al último día de la planilla, avisa y no bloquea. `contador-guatemala` confirma antes de unir el caso en que los dos días caen en meses distintos. El mensaje de dinero ya contado o mes cerrado deja de pedir un motivo que esa pantalla no tiene.
> 5. Mientras tanto, el pago se anota el mismo día en que se hace.
> 6. Los jornales de Cultivos sin Planilla quedan en «solo si lo usa»: salida «Otra cosa» con motivo y partida del contador.
> 7. Al encender Bancos se cuenta el efectivo ese día. Va en la hoja de alta; el aviso automático queda anotado.

### Dictamen del contador

#### CXC-DG-D: pagar a la gente con el efectivo de la venta, llevando también los bancos

Dictamen de `contador-guatemala`, 2026-12-25. Revisé el código de `integracion-b`, sin correr pruebas ni escribir archivos.

##### 1. En corto

**CXC-DG-D ya funciona para quien lleva Planilla.** No hace falta diseñarlo ni programarlo de nuevo.

- Lo cubrió **CXC-DG-C corta, commit 3** (§27 y §28 de `diseno-dinero-guardado-salidas-y-conteo.md`), no CXC-DG-G. G paga a **proveedores**; a Planilla solo le dejó el candado del dinero y textos.
- La lista del primer cliente (pregunta 1) y `diseno-ventas-y-caja.md` (líneas 1955, 8858, 9203 y 9610) siguen diciendo «falta su diseño» o «no hay cómo». **Están desactualizados.**
- La alternativa «empezar sin Bancos» ya no hace falta. Recomiendo llevar Bancos desde el primer día.
- Quedan una revisión de seguridad, una prueba de la semana completa y dos huecos menores.

##### 2. Qué ya funciona hoy

| Necesidad | Estado | Dónde se comprueba |
|---|---|---|
| Pagar la planilla «Del dinero guardado de las ventas» con Bancos activo | Funciona. Un solo acto: pago y salida, o nada | `planilla/aplicacion/casos-uso/pagos/pagar-sin-banco.ts`; `planilla-pagos-con-lo-guardado.api.prueba.ts` (con Bancos encendido) |
| Efectivo sin decir de dónde sale, con Bancos activo | Se rechaza, y está bien | Misma prueba: `pago_sin_banco_con_bancos_activo` |
| Anticipo de la semana con ese dinero | Funciona | Misma prueba |
| No alcanza el dinero | No queda nada, y no dice cuánto hay | Misma prueba |
| Anular el pago | El dinero vuelve con fecha de hoy. Se anula desde Planilla, no desde «Dinero guardado» | Misma prueba |
| Una sola persona no recibió su dinero | «Deshacer entrega» | `planilla-pl-mes-1-deshacer-con-lo-guardado.api.prueba.ts` |
| Unos por transferencia y otros en efectivo | Se puede: un pago por cada forma, escogiendo recibos | `edicion-de-pago.ts` |
| Depositar solo el resto, aunque el recibo del cliente sea por todo | Funciona. Se marca el recibo, se escribe lo depositado y se elige «sigue guardado» | `cuentas-del-deposito.ts` y su prueba; `cuentas-por-cobrar-dinero-guardado-con-bancos.api.prueba.ts` |
| Conteo a ciegas y ajuste | Funciona | §23 a §26 del diseño |
| Partidas | Funcionan, y el mes cierra sin diferencias en Cuadraturas | `contabilidad-mes-de-la-finca.api.prueba.ts` (Bancos, Planilla y Contabilidad juntos) |

**Permisos:** quien paga necesita `planilla.pagos.pagar` **y** `cuentas-por-cobrar.salidas-de-valores.crear`. El rol Oficina de la lista ya lleva los dos.

##### 3. Qué falta de verdad

| # | Falta | Peso | Qué propongo |
|---|---|---|---|
| 1 | La revisión de `seguridad` del commit 3 y de `salioDelDineroGuardado` figura pendiente (§28 y §29). No encontré que se haya hecho | **Antes del primer pago real** | Hacerla |
| 2 | Ninguna prueba que vi recorre la semana completa con **factura y recibo**. La del mes usa venta sin factura y depósito sin recibo. §26 y §29 dejan sin ver en el navegador varios avisos del depósito con Bancos | **Antes del primer día** | Meter el ejemplo del apartado 5 en el recorrido de la finca (tanda 4) |
| 3 | La pantalla de pagar planilla **no pide fecha**: siempre usa hoy. El servidor sí la acepta. Si se paga el sábado y se anota el lunes, queda el lunes. Importa si el fin de semana cruza de mes | Medio | Por ahora, regla: se anota el mismo día. Después, un campo de fecha opcional (sin migración) |
| 4 | El diseño pide un conteo **al encender Bancos**. No encontré código que lo pida | Bajo si Bancos se enciende el primer día | Hoja de alta: contar ese mismo día |
| 5 | Un mismo recibo no se paga con dos fuentes | Bajo | Repartir por personas |
| 6 | **Jornales anotados en Cultivos sin usar Planilla:** no hay pago enlazado | No aplica a esta finca si usa Planilla | Salida «Otra cosa» con motivo. El contador hace: Debe Jornales por pagar (2.1.22), Haber Salidas por clasificar (1.1.27). Programarlo solo si un cliente lo usa |

No hay cambios de datos que pedir a `arquitecto-de-datos`.

##### 4. Regla contable

**Principio.** Se asienta lo que pasó. Si el efectivo nunca entró al banco, **Bancos no lleva movimiento**. Anotar un depósito y un retiro que no existieron es incorrecto: el estado de cuenta no los traería y la conciliación no cuadraría.

**El pago no es gasto.** El costo nace al **aprobar** la planilla. Pagar solo cancela la deuda con la gente. Anotar además una salida «Gasto» duplicaría la salida de efectivo y el costo.

| Hecho | Debe | Haber |
|---|---|---|
| Pago en Planilla | Sueldos por pagar, por persona | `caja_general_de_planilla` |
| Salida, en el mismo acto | `caja_general_de_planilla` | `valores_por_depositar` |
| Depósito del resto | Cuenta bancaria | `valores_por_depositar` |
| Faltante del conteo | Faltantes de caja | `valores_por_depositar` |

**Una partida o dos.** En los enlaces sugeridos, los dos roles de caja van a **1.1.01 Caja (dinero guardado)**. La segunda línea se compensa sola y queda una partida: Sueldos por pagar contra Caja. Si el contador los enlaza a cuentas distintas salen dos, y la de planilla queda en 0.00 por estos pagos. Las dos formas son correctas.

**No mezclar** con 1.1.10 «Efectivo retirado para pagos», que es dinero sacado del banco.

##### 5. Una semana completa

Supuestos: cifras inventadas; gente afiliada al IGSS; la planilla corta el viernes; está encendido el descuento del anticipo en la misma planilla (`planilla.anticipos.vales_del_periodo`). Al empezar hay **Q500.00** guardados y **Q3,000.00** en el banco.

| Día | Qué se hace | Dinero guardado | Banco |
|---|---|---:|---:|
| Lun 04/01/2027 | Venta de papaya con factura, cobrada en efectivo: Q12,000.00 | 12,500.00 | 3,000.00 |
| Mié 06/01 | Anticipo a un trabajador, de lo guardado: Q300.00 | 12,200.00 | 3,000.00 |
| Vie 08/01 | Se aprueba la planilla y se paga de lo guardado: Q6,210.20 | 5,989.80 | 3,000.00 |
| Sáb 09/01 | Depósito: Q5,400.00. El resto «sigue guardado» | 589.80 | 8,400.00 |
| Sáb 09/01 | Conteo: hay Q585.00. Faltan Q4.80 y se ajustan | **585.00** | **8,400.00** |

**Planilla:** devengado 6,800.00 (6,000.00 afectos al IGSS y 800.00 de bonificación incentivo) − IGSS 4.83 % 289.80 − anticipo 300.00 = **6,210.20**.

**En el depósito:** se marca el recibo de Q12,000.00, se escribe Q5,400.00 y se elige «sigue guardado». El sistema ya sabe que parte de ese dinero salió.

###### Partidas

| # | Cuenta | Debe | Haber |
|---|---|---:|---:|
| 1. Factura | 1.1.03 Clientes | 12,000.00 | |
| | 4.1.01 Ventas | | 12,000.00 |
| 2. Cobro | 1.1.01 Caja | 12,000.00 | |
| | 1.1.03 Clientes | | 12,000.00 |
| 3. Anticipo | 1.1.17 Anticipos y préstamos a empleados | 300.00 | |
| | 1.1.01 Caja | | 300.00 |
| 4. Planilla aprobada | 1.1.08 Mano de obra por asignar | 6,800.00 | |
| | 2.1.04 Cuotas del IGSS por pagar | | 289.80 |
| | 1.1.17 Anticipos y préstamos a empleados | | 300.00 |
| | 2.1.03 Sueldos por pagar | | 6,210.20 |
| 5. Pago | 2.1.03 Sueldos por pagar | 6,210.20 | |
| | 1.1.01 Caja | | 6,210.20 |
| 6. Depósito | 1.1.02 Bancos | 5,400.00 | |
| | 1.1.01 Caja | | 5,400.00 |
| 7. Faltante | 5.1.04 Faltantes de caja | 4.80 | |
| | 1.1.01 Caja | | 4.80 |

**Comprobación**
- Caja: 500.00 + 12,000.00 − 300.00 − 6,210.20 − 5,400.00 − 4.80 = **585.00**, igual a lo contado.
- Banco: 3,000.00 + 5,400.00 = **8,400.00**. El estado de cuenta trae **un solo** depósito.
- Clientes, anticipos y sueldos por pagar de esta semana: **0.00**.

**Notas**
- La partida 1 es de pequeño contribuyente. En el régimen general con tarifa del 12 %: Ventas 10,714.29 e IVA débito 1,285.71. **El régimen de la finca está por confirmar.**
- Una venta **sin factura en el régimen general** hace su partida sola, con el IVA en 2.1.30 IVA pendiente de documentar (`ventas-de-control.ts`, CARN-C): no se asienta a mano.
- Faltan a propósito la cuota patronal, las prestaciones, el costo de la papaya vendida y el paso de 1.1.08 a la siembra. No mueven el efectivo.
- El faltante normalmente se trata como no deducible. Lo confirma el contador de la finca.

##### 6. Reglas para la finca

1. Primero se paga, después se deposita y de último se cuenta, todo con su fecha real.
2. El pago se anota **solo en Planilla**, no también en «Dar salida».
3. La planilla se aprueba antes de repartir el dinero.
4. Si se pagó y se contó antes de anotarlo, **no se ajusta el faltante**: se anota el pago hoy y se cuenta de nuevo.
5. Quien guarda el dinero no lo cuenta.
6. Cada persona firma o pone su huella.

##### 7. Ley, práctica y dudas

| Punto | Qué es | Certeza |
|---|---|---|
| Pagar salarios en efectivo es lícito. La Constitución, art. 102 inciso d, manda pagar en moneda de curso legal y permite al trabajador del campo recibir, **si quiere**, alimentos hasta por el 30 % del salario ([Justia](https://guatemala.justia.com/nacionales/constitucion-de-la-republica-de-guatemala/titulo-ii/capitulo-ii/seccion-octava)) | Ley | Leído en copia no oficial |
| No depositar primero lo cobrado | No conozco una norma que lo prohíba. Depositar todo y retirar para pagar es mejor control interno, no obligación | **Dudoso:** no lo cotejé en texto oficial |
| Bancarización desde Q30,000.00, sumando los pagos del mes a un mismo proveedor ([Deloitte](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/GUATEMALA/Taxnewsletter/181119-taxnewsletter-noviembre.pdf); Decreto 20-2006, art. 20) | Ley, por fuente secundaria | **Dudoso:** no pude leer el artículo ni confirmar cómo se aplica a salarios |
| El sistema avisa por **recibo** que llega al umbral; no suma los de la misma persona en el mes | Criterio del sistema | Poco probable que afecte a un jornalero |
| Orden de pagar, depositar y contar | Buena práctica | Mi opinión |

No cité el Código de Trabajo ni el de Comercio porque no pude leer sus artículos en el texto oficial.

##### 8. Preguntas

**Para el papá**
1. ¿Pone dinero propio el día de pago? Si es así, se junta con el guardado, se cuenta y se ajusta como «dinero del dueño» **antes** de pagar.
2. ¿Quién paga y quién puede contar aparte?

**Para el representante**
1. ¿Se da por cerrado CXC-DG-D para empresas con Planilla? **Recomiendo que sí.**
2. ¿La fecha opcional al pagar entra en el primer mes? Recomiendo que sí: es pequeña y evita el error en el fin de semana que cruza de mes.
3. ¿Los jornales de Cultivos sin Planilla quedan en «solo si lo usa»? Recomiendo que sí.

##### 9. Texto para la lista del primer cliente (pregunta 1)

> **Ya funciona** (CXC-DG-C corta, commit 3): en Planilla se paga «Del dinero guardado de las ventas» con Bancos encendido, y el resto se deposita. Falta la revisión de `seguridad` y probar la semana completa en el recorrido. Se lleva Bancos desde el primer día.

También hay que corregir las cuatro menciones de `diseno-ventas-y-caja.md`.

##### Veredicto

**Correcto con ajustes.** Lo programado asienta bien el pago con efectivo de la venta y no toca Bancos. Antes del primer pago real: la revisión de `seguridad` y la prueba del apartado 5 con factura y recibo.

### Diseño de datos

#### CXC-DG-D: pagar a la gente con el efectivo de la venta, llevando también los bancos

Diseño de `arquitecto-de-datos`, 2026-12-25, sobre el dictamen de `contador-guatemala` del mismo día. Leí el código de `integracion-b` (`d30adb70`). No corrí pruebas ni escribí archivos.

##### 1. En corto

**Casi todo existe.** El pago «Del dinero guardado de las ventas» con Bancos activo quedó hecho en CXC-DG-C corta (`diseno-dinero-guardado-salidas-y-conteo.md`, §27 y §28). No faltan tablas, migraciones, permisos, configuración, rutas ni reglas contables.

El paso queda en esto:

| # | Qué | Tamaño | Cuándo |
|---|---|---|---|
| 1 | Revisión de `seguridad` del commit 3 y de `salioDelDineroGuardado` | Sin código | Antes del primer pago real |
| 2 | Una prueba por API de la semana completa, con factura y recibo | Un archivo de prueba | Antes del primer día |
| 3 | Aviso y rastro cuando quien aprobó la planilla también la paga con lo guardado (**hallazgo nuevo**, apartado 3) | Pequeño, servidor | Antes del primer pago real, si se acepta |
| 4 | Fecha opcional al pagar la planilla en efectivo, y corregir un mensaje | Pequeño, cliente | Primer mes |
| 5 | Corregir los documentos desactualizados | Documentos | Ya |

##### 2. Lo que ya existe y se reutiliza

- **Datos.** El pago se guarda con forma `efectivo_sin_banco`. La salida en Ventas y cobros lleva destino `planilla` y `pago_de_planilla_id` o `anticipo_de_planilla_id`. Que salió de lo guardado se sabe por esa salida; no hace falta columna en Planilla.
- **Estados.** No cambian. La planilla pasa de `aprobada` a `pagada` cuando no le quedan recibos pendientes, y vuelve a `aprobada` al anular o al deshacer una entrega. La salida es `vigente` o `anulado`.
- **Casos de uso.** `PagarSinBanco`, `AnularPago`, `DeshacerEntregaDeRecibo`, y registrar o pagar un anticipo. Del otro lado, `SacarParaPlanilla` y `AnularSalidaDePlanilla`. Se hablan por el mediador, en una sola transacción y con el turno del dinero tomado antes de publicar a Contabilidad.
- **Permisos.** `planilla.pagos.pagar` y `cuentas-por-cobrar.salidas-de-valores.crear`, además de ver montos. El segundo lo revisa la orden, no solo la pantalla.
- **RLS, auditoría y Excel.** Sin cambios. El pago deja `pagar` en `planilla.pagos`. Es una pantalla de operación, así que no lleva Excel.
- **Configuración.** Ninguna variable nueva.

##### 3. Hallazgo nuevo: aprobar y pagar uno mismo no deja aviso

Transferencia, cheques y reparto de un retiro llaman a `exigirQuienAproboNoPaga` (`planilla/aplicacion/casos-uso/pagos/doble-control.ts`):
- Si Bancos pide aprobación para ese pago, quien aprobó la planilla no puede pagarla.
- Si no la pide, sale el aviso `aprobo_y_paga` y queda en la auditoría.

**`PagarSinBanco` no la llama.** Con Bancos activo, una empresa que exige aprobación puede pagar por lo guardado y saltarse ese control, sin aviso ni rastro propio. Antes no importaba, porque esta forma solo existía sin Bancos. La auditoría de la planilla y la del pago dicen quién hizo cada cosa, pero nadie las cruza.

| Opción | A favor | En contra |
|---|---|---|
| a. Dejarlo así | Nada que programar | Es el pago con menos control y el único sin aviso |
| **b. Avisar y dejar rastro, sin bloquear (recomendada)** | Reutiliza las tres funciones que hay; no traba a una finca de una o dos personas | No impide el abuso; solo lo deja a la vista |
| c. Además, bloquear según la aprobación de Bancos | Igual que las otras formas | Aplica reglas de Bancos a dinero que no pasa por Bancos; habría que decidir con qué tipo de movimiento se evalúa |

**Cómo se haría (b):** solo con `delDineroGuardado`, llamar a la función con `aplica: false`, guardar con `dejarRastroDeAproboYPaga` y sumar el aviso a la ficha. El rastro se escribe antes de `sacarDeLoGuardado`, que debe seguir de última.

**Dudoso:** no encontré en los documentos si esta omisión fue decidida o un olvido. Que lo confirme `seguridad` en su revisión.

##### 4. Fecha al pagar la planilla

**Servidor: sin cambios.** `esquemaPagoSinBanco` ya acepta `fecha`. Ya se rechazan la fecha futura, el mes cerrado, la anterior al último conteo y la que no alcanza con el menor saldo desde ese día hasta hoy.

**Cliente:**
- `EdicionDePago` suma `fecha: ''`. Viaja en `datosDePagoSinBanco` solo si se escribió. La clave de idempotencia cambia sola, porque se calcula con lo escrito.
- El campo «Fecha de entrega» va en `MedioDelPago.vue`, igual que en el anticipo: `tipo="date"`, máximo hoy, «Si la deja vacía es hoy.».
- Se muestra solo en «Efectivo» y «Del dinero guardado de las ventas». En transferencias y cheques la fecha debe concordar con el banco. En el reparto de un retiro no vi que el servidor revise que no sea anterior al retiro.
- La confirmación dice la fecha si no es hoy.
- Después de pagar, la fecha se vacía, para que el siguiente pago no la herede.

**Mensaje que hay que corregir a la vez.** `dinero-guardado.ts` cambia dos rechazos (`dinero_ya_contado` y `mes_de_salida_cerrado`) por «Deje vacía la «Fecha de entrega» y escriba en el motivo qué día se entregó». Eso sirve para el anticipo, pero la pantalla de pagar no tiene motivo. Hoy casi no se ve, porque siempre se paga con fecha de hoy; con el campo nuevo saldría seguido. Texto para el pago: «El dinero guardado ya se contó después de esa fecha. No se registró nada. Deje vacía la «Fecha de entrega» para registrarlo con fecha de hoy.»

**Límites aceptados:**
- La marca de cuándo se entregó (`entregado_en`) sigue siendo el momento en que se anota.
- Si se usa hoy porque el día real ya se contó, ese día real no queda escrito.
- Con la **misma** fecha del último conteo el pago sí pasa. Si se contó después de entregar el dinero y ese faltante ya se ajustó, se contaría dos veces. Lo cubre la regla 4 del dictamen: no ajustar, anotar el pago y contar de nuevo.

##### 5. Pantallas afectadas

| Pantalla | Cambio |
|---|---|
| Pagar la planilla | Fecha opcional, mensaje corregido y, con (b), el aviso «Usted aprobó esta planilla y también la paga» |
| Ficha del pago, anticipo, Dinero guardado, Depositar efectivo | Ninguno |

##### 6. Migraciones y datos existentes

**Ninguna.** No hay datos que convertir. Los pagos ya hechos quedan igual.

##### 7. Pruebas mínimas

**Por API, archivo nuevo** (`planilla-semana-con-lo-guardado.api.prueba.ts`). Reutiliza `prepararGuardado`, `viajarA`, `armarContabilidadDePlanilla` y `planillaAprobada`, con Bancos, Planilla y Contabilidad encendidos:

| # | Caso | Resultado |
|---|---|---|
| 1 | La semana del dictamen: factura, cobro con recibo, anticipo, pago, depósito parcial del recibo que «sigue guardado», conteo y ajuste | Caja igual a lo contado, un solo movimiento en Bancos (el depósito), Clientes y Sueldos por pagar en 0.00, Cuadraturas sin diferencias |
| 2 | Pago con fecha anterior a hoy y sin conteo posterior | Pago, salida y partida llevan esa fecha |
| 3 | Pago con fecha anterior al último conteo | `dinero_ya_contado`; no queda ni pago ni salida |
| 4 | Pago con fecha anterior a la venta que trajo el dinero | `efectivo_guardado_insuficiente`, sin decir la cifra |
| 5 | Con (b): quien aprobó paga de lo guardado; luego, otra persona | Aviso y entrada `autorizar`; con otra persona, ninguno de los dos |

En el caso 1 conviene comparar contra el neto que calcula el servidor, como hace `contabilidad-mes-de-la-finca`. Las cifras exactas del dictamen (585.00 en caja y 8,400.00 en banco) van en el recorrido a mano. El anticipo se descuenta en la misma planilla solo con `planilla.anticipos.vales_del_periodo` encendido.

**De cliente:** la fecha viaja solo si se escribió, solo aparece en las dos formas en efectivo, y el mensaje del pago no habla de «motivo».

**En el navegador (tanda 4):** la semana del dictamen con el rol Oficina, y los avisos del depósito con Bancos, que §29 dejó sin ver.

##### 8. Orden

1. **Documentos.**
   - `lista-primer-cliente-finca.md`, pregunta 1: el texto del apartado 9 del dictamen.
   - `diseno-ventas-y-caja.md`: líneas 1955, 8858, 9203 y 9610, y también la 9647.
   - `DONDE-QUEDAMOS.md`, línea 215, que lo da por pendiente; el dictamen no la menciona.
   - Bitácora de `PLAN.md`.
2. **Revisión de `seguridad`** del commit 3, con tres puntos: el apartado 3; que quien ve salidas vea el monto y, si es una sola persona, el nombre; y `salioDelDineroGuardado`.
3. **Commit de prueba:** casos 1 a 4. No dependen de cambios en la aplicación.
4. **Commit de servidor:** aviso y rastro, con el caso 5, si se acepta.
5. **Commit de cliente:** fecha y mensaje.

##### 9. Lo que no entra

- **Conteo al encender Bancos:** va a la hoja de alta. No confirmé por mi cuenta que falte en el código; lo dice el dictamen.
- **Un recibo pagado con dos fuentes:** se reparte por personas.
- **Jornales de Cultivos sin Planilla:** sin pago enlazado. Se usa la salida «Otra cosa».
- **Lo fiscal** (bancarización aplicada a salarios, no depositar primero lo cobrado) sigue **dudoso**, como lo marcó el contador. No cambia este diseño.

##### 10. Preguntas de producto

1. **¿Se da por cerrado CXC-DG-D para empresas con Planilla?** Recomiendo que sí, con la revisión de `seguridad` y la prueba de la semana como condiciones antes del primer pago real.
2. **Cuando quien aprobó la planilla también la paga con lo guardado, ¿se avisa, se bloquea o se deja?** Recomiendo avisar y dejar rastro, sin bloquear. Primero opina `seguridad`.
3. **¿La fecha opcional al pagar entra en el primer mes?** Recomiendo que sí: no toca el servidor y evita que un pago del sábado quede en otro mes. Mientras tanto, se anota el mismo día.
4. **¿La fecha se ofrece solo en las dos formas en efectivo?** Recomiendo que sí. Las de Bancos se ven aparte si alguien lo pide.
5. **¿Los jornales de Cultivos sin Planilla quedan en «solo si lo usa»?** Recomiendo que sí.

### PAGO-EFECTIVO: cómo quedó (2026-12-25)

**Hecho.** Sin migraciones, permisos, configuración ni rutas nuevas.

| Paso | Estado |
|---|---|
| PAGO-EFECTIVO (lo que faltaba de CXC-DG-D) | **Hecho (2026-12-25).** Faltan la revisión de `seguridad`, la confirmación de `contador-guatemala` sobre los meses distintos y verlo en el navegador. |
| CORREGIR-PAGO | **Hecho (2026-12-26),** servidor y pantallas, con el dictamen del contador de abajo. Faltan la revisión de `seguridad` y verlo en el navegador. |

**Decisiones**
- El aviso `aprobo_y_paga` y la entrada `autorizar` en `planilla.pagos` salen en las dos formas de `PagarSinBanco` (efectivo sin banco y dinero guardado), con Bancos o sin él. No bloquea: este efectivo no pasa por la aprobación de Bancos.
- «Fecha de entrega» viaja solo si se escribió y solo en las dos formas en efectivo; se vacía después de pagar. La confirmación la dice si no es hoy.
- Los avisos de la fecha de entrega son de la pantalla y no bloquean. Dentro del mismo mes solo se mira la fecha **escrita** anterior al último día de la planilla: con el campo vacío (hoy) no avisa, para que no salga cada vez que se paga antes del domingo.
- **Cruce de mes (corrección de la revisión).** Si el mes de entrega (vacía es hoy) es anterior al del último día de la planilla, avisa también con el campo vacío y lo repite en la confirmación: el pago queda en un mes y el costo en el siguiente, y el contador debe saberlo antes de cerrar. La entrega en un mes posterior es una deuda normal y no avisa. El ajuste del cierre está en `lista-primer-cliente-finca.md`, «Planilla pagada en efectivo antes de su mes».
- Los dos rechazos del dinero guardado (ya contado, mes cerrado) dicen en el pago «Deje vacía la «Fecha de entrega» para registrarlo con fecha de hoy»; el anticipo conserva el texto que pide el motivo.
- La semana completa se prueba en `planilla-semana-con-lo-guardado.api.prueba.ts` (factura, recibo, anticipo, pago, depósito parcial, conteo, ajuste y cuadraturas del mes).

**Pendiente**
- Antes de unir: `contador-guatemala` confirma el caso en que el día de entrega y el día en que se anota caen en meses distintos (respuesta del representante, punto 4).
- Antes del primer pago real: revisión de `seguridad` del commit 3 de CXC-DG-C corta, de `salioDelDineroGuardado` y del aviso; y la semana en el recorrido de la finca.
- Verlo en el navegador y en el Android.
- Antes de la primera empresa que encienda aprobaciones en Bancos y pague con efectivo guardado: la opción `avisar` o `bloquear` (punto 3).
- Hoja de alta: contar el efectivo el día en que se enciende Bancos (punto 7).
- Siguen sin corregir las menciones desactualizadas de `diseno-ventas-y-caja.md` (apartado 8 del diseño de datos, punto 1).

**Respuesta del representante del usuario (2026-12-26): corregir un pago de lo guardado**
1. Al anular se pregunta «¿El dinero sí se entregó?». Si sí, «Corregir el pago» deshace y registra en una sola transacción, midiendo el saldo sin contar el anterior. Si no, se anula con fecha de hoy (M-5).
2. Sin conteo desde la menor de las dos fechas (inclusive) y con los dos meses abiertos, la reversa lleva la fecha original y el pago nuevo, la real. Si no, las dos van con fecha de hoy, el día real queda escrito y, si cae en otro mes, se avisa que el contador revise el ISR y el IGSS.
3. Un pago ya anulado se repite con fecha de hoy, con el día real escrito. El mensaje explica que el dinero anulado volvió hoy, sin decir cuánto hay.
4. Exige los permisos de anular, pagar y sacar dinero guardado, con motivo y auditoría. No cambia lo contado ni un mes cerrado: es fijo.
5. `contador-guatemala` valida las partidas y las fechas antes de programar. El mensaje va ya; la corrección, antes del primer pago real de un cliente.

**Cómo quedó el mensaje (SEMANA-QA, 2026-12-26).** Planilla manda con la orden de salida los pagos anulados de las mismas planillas. Si el efectivo no alcanza en la fecha escrita y lo de alguno de esos pagos volvió después, el rechazo (código `efectivo_guardado_insuficiente`, sin cifra) es: «No alcanza el efectivo guardado en esa fecha, porque el pago anulado volvió con fecha de hoy. No se registró nada. Deje vacía la «Fecha de entrega» para registrarlo con fecha de hoy.» Si la anulación no fue hoy, dice su fecha, para no decir algo falso. «Corregir el pago» y el día real de entrega quedaron programados en CORREGIR-PAGO (abajo); el mensaje ahora termina en «Anótelo con fecha de hoy y guarde el día en que se entregó.»

### CORREGIR-PAGO: cómo quedó (2026-12-26)

**Dictamen de `contador-guatemala` (2026-12-26), en resumen. Manda sobre la respuesta del representante del mismo día.**
- Solo se corrigen el día en que se entregó, quién pagó y la firma o huella. Quitar a una persona es «Deshacer entrega»; agregarla es otro pago; un monto mal es corregir la planilla.
- **Caso A** (cambia el día, sin conteo desde la menor de las dos fechas inclusive, los dos meses abiertos, el día real no es futuro ni anterior al inicio de la contabilidad y la salida vigente tiene la fecha del pago): reversa del pago y de la salida con la fecha **original** y pago y salida nuevos con la **real**, midiendo el saldo sin contar el anterior.
- **Caso B** (lo demás): sin partidas y sin anular nada; se escribe el día real en el mismo pago, con motivo y auditoría. Sustituye al punto 2 del representante, que anulaba y registraba con fecha de hoy.
- El día real rige el ISR retenido (criterio `pago`), la constancia anual, la boleta y el umbral de bancarización. Libros, caja y conteos usan la fecha contable. El IGSS sigue el mes de la planilla. Con criterio `devengo` nada se mueve.
- Avisos que no bloquean: cambio de mes del ISR (con diciembre cerrado, además, que el contador decida), ajuste de un conteo que pudo ser este pago, boleta por reimprimir (se conserva la firmada) y quien aprobó y paga.
- Un pago ya anulado, o anotado tarde, se registra con fecha de hoy y su día real. No se ofrece si el rechazo es que ese día no había dinero.

**Hecho**
- Migraciones `planilla/0166_pl_corregir_pago` y `0167_pl_corregir_pago_funciones`. Cuentas por cobrar no cambia de esquema.
- `POST /planilla/pagos/:pagoId/corregir` y `fechaDeEntrega` opcional al pagar sin banco.
- En la ficha, «Anular» de un pago de lo guardado pregunta «¿El dinero sí se entregó?» (cuatro respuestas); «Corregir el pago»; «Sustituye al pago», «Corregido por el pago», día de entrega y fecha en libros; al pagar, «Anotarlo hoy y guardar que se entregó el [fecha]»; en la salida, «Se entregó el».

**Decisiones**
- Permisos: la ruta exige `planilla.pagos.anular`; el caso de uso, además, `planilla.pagos.pagar`, y Cuentas por cobrar, `cuentas-por-cobrar.salidas-de-valores.crear`. Sin permisos nuevos. Cada corrección lleva motivo, auditoría y clave de idempotencia.
- La reversa del caso A usa órdenes propias (`revisar_pago_de_planilla` y `reponer_salida_de_planilla`): M-5 no se afloja para anular.
- De «Corregir depósito» se reutiliza la idea (anular primero y medir dentro de la misma transacción), no el código.
- El aviso del ISR sale solo si cambia el mes.
- El pago y la salida quedan ligados por el pago que sustituye y por el motivo de la anulación.

**Pendiente**
- El reporte de conteos todavía no explica «Pago entregado el X y anotado el Y» (dictamen, B1).
- El hueco al corregir un depósito con un conteo posterior sin ajuste (dictamen, §7) es un paso aparte.
- Los anticipos no tienen «Corregir»: se anulan y se vuelven a registrar.
- No existe todavía la constancia anual de ISR; cuando exista, debe usar el día real.
- El caso de corregir después de «Deshacer entrega» se cubre en las reglas, sin prueba de API.
- Antes del primer pago real: revisión de `seguridad`, confirmar con el contador los límites legales que dejó por verificar y verlo en el navegador y en el Android.
