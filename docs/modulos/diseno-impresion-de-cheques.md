# Diseño corto: impresión de cheques y comprobante de egreso (Bancos)

_Agente `arquitecto-de-datos`, 2026-11-18. Concreta `diseno-bancos-segunda-parte.md` §11.2 (parte D). **Aprobado** por
el usuario (respuestas al final) y validado por el contador (`dictamen-em2-cheques-y-posfechado-2026-11-18.md`, Tema 2);
esta versión ya incorpora los ajustes del dictamen y las decisiones del usuario sobre él (bitácora de `docs/PLAN.md`,
2026-11-18). No toca la conciliación ni los saldos iniciales en curso; sus pasos van **después** de BS-3, BS-4 y BS-R1 (§12)._

## 0. Lo ya decidido (no se vuelve a preguntar)

| Tema | Decisión | Fuente |
|---|---|---|
| Capas del formato | Fábrica (código) → formato de la **cuenta suscriptora** → chequera; gana la más específica | `diseno-bancos-segunda-parte.md` §11.2, P-14 |
| Dónde se imprime | En el **navegador**, CSS en milímetros (`@page`), sin dependencia nueva, como la contraseña de CP3 | §11.2, P-14 |
| Excel de formatos | **No lleva** (excepción a la regla de Administración: las posiciones no se capturan en una hoja) | P-14 |
| «Cheque impreso» | Se guarda; reimprimir con permiso propio y auditoría; **un cheque impreso no se blanquea** | §11.2, P-14 |
| «Entregado» | Fuera de este diseño (más adelante) | P-14 |
| Monto en letras | `montoEnLetras` del core **tal como está** (validado), en mayúsculas con tilde («VEINTIÚN», «MILLÓN»), «… QUETZALES CON 25/100», con relleno; vale lo escrito en letras (C. Com. art. 388) | C-11, dictamen Tema 2.2 |
| «No negociable» | Buena práctica (arts. 498 y 499); casilla por cheque (`cheques.no_negociable`, verdadero por omisión); en el anverso, cerca del beneficiario o arriba | C-CP4-2, dictamen 2.3 |
| «Para abono en cuenta» | Casilla por cheque, **apagada por omisión** (art. 521: lo puede poner el librador; el banco no lo paga en efectivo) | Usuario con el dictamen 2.3 |
| Cruzado (dos líneas, arts. 517–518) | **Después** (es un trazo, no un texto) | Usuario con el dictamen |
| Beneficiario de un pago de Cuentas por pagar | El nombre del NIT del proveedor, nunca el comercial; nunca un cheque sin beneficiario (art. 497) | C-CP4-2 |
| Anotaciones en el cheque | **Ninguna** fuera de los campos de §3.2 (nada de «posfechado» ni «páguese a partir de»: art. 501, «se tendrá por no puesta») | Dictamen 2.1 |
| Fecha del posfechado | Se imprime su **fecha real** (la registrada) | Dictamen 2.6 |
| Plantillas de fábrica | **Medidas aproximadas** (no habrá fotos de cheques reales); se ajustan con la prueba de alineación | Usuario, P-4 |

## 1. Lo que hay hoy (revisado en el código, 2026-11-18)

- `bancos.cheques`: `numero`, `estado` (`disponible | emitido | anulado`), `no_negociable`, `movimiento_id`, anulación con
  `causa_de_anulacion` (`manual | caducidad`, check `cheques_causa_de_anulacion_valida`). **No hay nada de impresión.**
  Beneficiario, fecha, monto, concepto y observaciones viven en `bancos.movimientos` (`tipo = 'cheque'`); el origen en
  `modulo_de_origen` y `documento_de_origen_id`.
- `bancos.chequeras`: rango `desde`–`hasta` por cuenta y serie, `de_apertura` (siempre inactiva, nunca se imprime); el DTO
  ya cuenta `disponibles`, `emitidos` y `anulados`.
- `EmitirCheque` (ruta `bancos.cheques.emitir`) y la orden `bancos.emitir_cheque_de_origen` (la usan los pagos y los
  retiros de Cuentas por pagar, con `noNegociable` opcional, `true` por omisión) crean el movimiento y marcan el cheque.
  `Cheque.blanquear` devuelve `no_negociable` a `true`; `BlanquearCheque` tiene el `TODO` «bloquear el blanqueo si ya se
  imprimió». `AnularCheque` ya recibe `causa` (`manual` o `caducidad`).
- `montoEnLetras(centavos)` (`core/compartido/dominio/monto-en-letras.ts`) devuelve «Mil ciento veinte quetzales con
  00/100» (solo la primera en mayúscula); el cheque lo pasa a mayúsculas con `toLocaleUpperCase('es-GT')`, que conserva
  las tildes.
- Ya existe `GET /bancos/correlativos` (huecos de notas y transferencias, permiso `bancos.movimientos.ver`); **no** cubre
  cheques: no se reutiliza (los cheques se cuentan por chequera, no por correlativo del core).
- Cuentas por pagar imprime el **comprobante de pago** (para el proveedor). El comprobante de egreso de Bancos es para el
  archivo de la empresa (§4).
- Patrón de impresión: CP3 (`GET …/impresion` es vista previa sin cambios; `POST …/impresiones` marca antes de
  `window.print()`; desde la segunda, «REIMPRESIÓN»).
- Migraciones de Bancos: la última en `main` es la `0034`; **BS-R1 genera la `0035`** (hoy en curso). BS-3 y BS-4 no traen
  migración, pero tocan `AnularCheque`, `BlanquearCheque` y la conciliación. La de cheques toma **la siguiente libre**
  cuando IC-1 empiece (previsiblemente `0036`).
- Desarrollo: 1 chequera (25 cheques, 1 emitido) de Banrural; nada que convertir.

## 2. El problema de fondo: el papel del cheque ya trae su número

El número viene impreso por el banco. Reimprimir sobre el mismo formulario solo sirve si la impresora no lo tomó; si el
papel se arruinó, el cheque N no puede salir en el papel N+1. Por eso hay tres acciones (P-1, aprobada y validada):

| Acción | Cuándo | Qué hace | Permiso |
|---|---|---|---|
| **Imprimir** | Primera vez | Marca `impreso_en` y guarda la impresión `original` | `bancos.cheques.imprimir` |
| **Reimprimir** | El formulario sigue en blanco, o solo se quiere otra copia del comprobante | Motivo obligatorio; impresión `reimpresion`; el comprobante dice «REIMPRESIÓN»; auditoría | `bancos.cheques.reimprimir` |
| **Pasar a otro formulario** (inutilizado) | El papel N quedó inservible **y sigue en la empresa** | En una transacción: el movimiento pasa al cheque destino y el N queda `anulado` **sin movimiento**, causa `inutilizado`; auditoría con los dos números. El pago de origen no cambia | `bancos.cheques.anular` |

### 2.1 Inutilizado o extraviado (dictamen 2.4, controles 1, 2 y 5)

Antes de pasar a otro formulario la ventana exige **dos confirmaciones** (casillas obligatorias, el servidor las revisa):

1. «El formulario N está en poder de la empresa: no se firmó ni se entregó.» (`enCustodia: true`)
2. «Lo crucé con ANULADO, recorté la zona de firma y lo archivo con el comprobante de egreso.» (`papelConservado: true`)

Las dos van al `detalle` de la auditoría (`inutilizar`), con el número viejo, el nuevo y el motivo. No llevan columna: son
una declaración de quien inutiliza en ese momento, y la auditoría es el lugar del rastro.

Si la primera **no** se puede afirmar (el papel salió de la custodia, se perdió o se entregó), **no es inutilizado: es
extraviado**. La ventana ofrece entonces «Anular como extraviado», que es la anulación de hoy (`AnularCheque`, con su
inverso si el mes está conciliado y lo que diga el módulo de origen) con la causa nueva **`extraviado`** y un aviso fijo en
la respuesta y en la ficha: «Avise al banco por escrito para que no pague el cheque N (la cancelación y reposición de
títulos tiene su propio procedimiento).» Un extraviado **sí** anula el pago: el título pudo circular.

Control 4 del dictamen: si el movimiento viene de otro módulo (`modulo_de_origen` no nulo), la respuesta de «pasar a otro
formulario» trae el aviso «Si ya entregó el comprobante de pago con el cheque N, reimprímalo: ahora es el cheque M».

Control 3 (reporte de correlativos y conteo del papel): §6.4.

## 3. Formato del cheque

### 3.1 Plantillas de fábrica (código, sin marcas, medidas aproximadas)

`servidor/src/modulos/bancos/dominio/formatos-de-cheque/`: una por **forma de papel**, con nombre genérico, nunca por banco
ni con logotipos. Como no habrá fotos de cheques, las medidas son **aproximadas** (las de un cheque guatemalteco común,
aprox. 175 × 76 mm, y la hoja carta 215.9 × 279.4 mm) y cada una lleva en su descripción «Medidas aproximadas: haga la
prueba de alineación antes de imprimir un cheque real».

| Clave | Papel | Fecha | Para |
|---|---|---|---|
| `voucher_carta_arriba` | Carta; cheque en el tercio de arriba, comprobante abajo | Texto | «Cheque voucher» en hoja suelta o continua |
| `voucher_carta_en_medio` | Carta; talón arriba, cheque en medio, comprobante abajo | Texto | Variante de tres cuerpos |
| `cheque_suelto` | Solo el cheque (aprox. 175 × 76 mm), alimentación manual | Texto | Talonario; el comprobante sale en hoja carta aparte |
| `cheque_suelto_casillas` | Igual que el anterior | Casillas dd/mm/aaaa | Formularios con casillas para día, mes y año |

### 3.2 Campos (`EsquemaDeFormatoDeCheque`, Zod `.strict()`, en el dominio)

La lista de campos es **cerrada**: no existe un campo de texto libre en la cara del cheque (así no hay forma de imprimir una
anotación, dictamen 2.1). El talón y el comprobante sí pueden decir más (son de la empresa, no del título).

```
papel:          { ancho_mm, alto_mm }                         (50–300 × 50–400)
desplazamiento: { x_mm, y_mm }                                (−20 a 20; calibra la impresora)
letra:          { familia: 'monoespaciada', tamano_pt }       (6–16; solo monoespaciada, ver abajo)
fecha:          { modo: 'texto',    lugar_y_fecha: Campo }
              | { modo: 'casillas', lugar: Campo | null, dia: Campo, mes: Campo, anio: Campo }
beneficiario:   Campo                                         (alineado a la izquierda, fijo)
monto_en_numeros: Campo                                       (alineado a la derecha, fijo)
monto_en_letras:  Campo & { segunda_linea: { x_mm, y_mm, ancho_mm } | null }   (a la izquierda, fijo)
no_negociable:    Campo & { preimpreso: boolean }             (preimpreso = el formulario ya lo trae)
para_abono_en_cuenta: Campo & { preimpreso: boolean }
talon_fecha, talon_beneficiario, talon_monto, talon_concepto:  Campo | null
comprobante:    { y_mm, alto_mm } | null                      (null = hoja carta aparte)

Campo = { x_mm, y_mm, ancho_mm, tamano_pt?, visible }        (alineacion solo en fecha y talón)
```

Por qué solo monoespaciada: el relleno con asteriscos y el corte entre palabras se calculan en el servidor por número de
caracteres; con letra proporcional el cálculo no sería exacto y el relleno podría salirse o dejar hueco. (Antes el esquema
admitía `sans`; se quita.)

### 3.3 Reglas de lo impreso (lógica pura con pruebas, `dominio/impresion-de-cheque.ts`)

- **Fecha en texto**: «{lugar}, 18 de noviembre de 2026», con la fecha del cheque (un posfechado lleva la suya). El lugar
  sale de `bancos.cheques.lugar_de_emision` (empresa e instalación; «Guatemala» por omisión).
- **Fecha en casillas**: `18` · `11` · `2026` (día y mes con dos dígitos, año con cuatro), cada uno en su casilla; el lugar
  en su campo si el formato lo tiene.
- **Beneficiario**: tal cual está en el movimiento, **pegado al margen izquierdo** del campo y seguido de asteriscos hasta
  el final del renglón (`JUAN PÉREZ LÓPEZ*****************`), para que no se pueda agregar «o al portador» ni «y/o». Si no
  cabe, baja el tamaño hasta 7 pt (el relleno se calcula con el tamaño final); si aun así no cabe, `BeneficiarioNoCabe`
  (no se corta un nombre en un título de crédito). Siempre queda al menos un asterisco: si el nombre llena el renglón
  exacto, también baja el tamaño.
- **Monto en números**: `Q**1,120.00`, pegado al borde derecho, con asteriscos a la izquierda hasta llenar el ancho.
- **Monto en letras**: `MIL CIENTO VEINTE QUETZALES CON 00/100`, pegado al margen izquierdo. Si no cabe en un renglón se
  parte **entre palabras**; el hueco que queda al final del primer renglón **se llena con asteriscos**, y el segundo
  renglón termina también con asteriscos. Si el texto cabe en el primero y el formato tiene segundo renglón, el segundo
  **se llena entero de asteriscos** (mismo motivo: que no se pueda escribir nada). Si no cabe en los renglones del formato,
  `MontoEnLetrasNoCabe` (no se imprime cortado). El cliente no calcula nada: dibuja lo que manda el servidor.
- **«NO NEGOCIABLE»**: se dibuja solo si `cheques.no_negociable` y el campo **no** es `preimpreso`. Si es `preimpreso` y
  el cheque se emitió negociable, la vista previa avisa (sin bloquear): «Este formulario ya trae NO NEGOCIABLE impreso: el
  cheque no podrá negociarse aunque se haya emitido negociable.»
- **«PARA ABONO EN CUENTA»**: se dibuja solo si `movimientos.para_abono_en_cuenta`; con `preimpreso` y el cheque sin la
  casilla, el mismo aviso con su texto. Si el formato no tiene ese campo visible y el cheque la lleva, **no se imprime**:
  `CampoDelFormatoFaltante` («El formato no tiene dónde poner PARA ABONO EN CUENTA: agréguelo en el formato»), porque la
  restricción que eligió quien emitió no puede desaparecer en silencio.
- Nada más se imprime en la cara del cheque (§3.2).

### 3.4 Dónde se guarda el formato

**`bancos.formatos_de_cheque`** (nueva; Administración, sin Excel):

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | uuid | no | `idPrimario()` |
| `cuenta_id` | uuid | no | → `core.cuentas`, `on delete cascade`; índice `formatos_de_cheque_cuenta_idx` |
| `nombre` | text | no | 1–80; único por `(cuenta_id, nombreNormalizado(nombre))` |
| `base` | text | no | Clave de fábrica; check en la lista de §3.1 |
| `ajustes` | jsonb | no | Solo lo que difiere de la base; validado con Zod al guardar **y al leer** (un JSON viejo inválido da `FormatoDeChequeDañado`, no un cheque mal impreso); `'{}'` por omisión |
| `probado_en` | timestamptz | sí | Al confirmar «La prueba quedó alineada»; **vuelve a nulo** al cambiar `base` o `ajustes` |
| `activo` | boolean | no | `true` |
| `...marcasDeTiempo`, `...autoria` | | | |

RLS `politicaPorCuenta()` (como Terceros): la impresora de la oficina sirve a todas las empresas de la cuenta. Inactivar,
reactivar y eliminar dejan auditoría (`bancos.formatos-de-cheque`); eliminar solo si ninguna chequera lo usa (si no,
inactivar).

**`bancos.chequeras`** gana dos columnas (nulas; una de las dos llena para poder imprimir):

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `formato_de_cheque_id` | uuid | sí | → `bancos.formatos_de_cheque` (`on delete restrict`); índice `chequeras_formato_idx` |
| `plantilla_de_cheque` | text | sí | Clave de fábrica sin ajustes; check en la lista de §3.1 |

Check `chequeras_un_formato`: `not (formato_de_cheque_id is not null and plantilla_de_cheque is not null)`. Una chequera de
apertura no lleva ninguno (check `chequeras_apertura_sin_formato`). Al crear una chequera se propone el formato de la
última de la misma cuenta. Como la llave foránea no pasa por RLS, el caso de uso busca el formato **con RLS** antes de
asignarlo (si es de otra cuenta, `FormatoDeChequeNoEncontrado`).

### 3.5 Prueba de alineación

Imprime en **hoja en blanco** los campos con datos de muestra («PRUEBA — SIN VALOR» en el lugar del beneficiario, con su
relleno), una regla en milímetros en los bordes y una cruz en el origen. El usuario la pone sobre un cheque contra la luz y
corrige el desplazamiento o la posición. No marca nada ni gasta cheques (`GET /bancos/formatos-de-cheque/:id/prueba`,
permiso `.ver`; también `GET …/plantillas/:clave/prueba` para una plantilla sin ajustes). Si el formato nunca pasó la
prueba (`probado_en` nulo, o plantilla de fábrica sin formato propio) el cliente **advierte sin bloquear** (P-5).

## 4. Comprobante de egreso (voucher)

Va en la zona `comprobante` del formato o en hoja carta aparte. Contenido:

- Empresa (nombre y NIT), cuenta bancaria, banco, número de cheque, fecha del cheque, beneficiario, monto en números y en
  letras, concepto, observaciones; «NO NEGOCIABLE» y «PARA ABONO EN CUENTA» si aplican.
- **Detalle del origen** (opción A, aprobada): Bancos envía la orden `<modulo_de_origen>.detalle_para_comprobante_de_egreso`
  `{ movimientoId }`; Cuentas por pagar responde el número del pago y, por documento, tipo, serie, número, monto pagado y
  **sus retenciones** (tipo —IVA o ISR—, monto y número de constancia si ya la tiene), más el total retenido. Si el módulo
  está inactivo, `ModuloNoDisponible` se atrapa y sale «Pago de Cuentas por pagar» sin detalle.
- **Aplicación contable**: tabla con columnas Cuenta, Debe y Haber y **cinco renglones vacíos** para llenar a mano. Se
  llenará cuando exista Contabilidad (sin dato ni columna ahora).
- Firmas **Elaboró** (nombre de quien emitió), **Revisó**, **Autorizó** y **Recibí conforme** (nombre, DPI, fecha).
- Desde la segunda impresión: «REIMPRESIÓN». Leyenda: «Documento interno de control; no es un documento tributario».

## 5. Datos (migración de IC-1)

**`bancos.impresiones_de_cheques`** (nueva; solo crece):

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `id` | uuid | no | |
| `empresa_id` | uuid | no | → `core.empresas`, `on delete cascade` |
| `cheque_id` | uuid | no | → `bancos.cheques`; índice `(cheque_id, impreso_en)` |
| `movimiento_id` | uuid | no | → `bancos.movimientos`; el movimiento impreso (tras pasar a otro formulario el cheque viejo conserva su historia); índice |
| `tipo` | text | no | check `in ('original', 'reimpresion')` |
| `con_cheque` | boolean | no | `false` = solo el comprobante |
| `motivo` | text | sí | check: `tipo = 'original' or char_length(btrim(motivo)) between 1 and 300` |
| `lote_id` | uuid | sí | Mismo valor para las del mismo lote |
| `formato` | jsonb | no | El formato **resuelto** que se usó |
| `impreso_en` | timestamptz | no | `now()` |
| `impreso_por` | uuid | no | `deLaTransaccion.usuario()` |

Índice único parcial `impresiones_de_cheques_un_original` en `(cheque_id) where tipo = 'original'`: un solo original por
cheque aunque dos personas impriman a la vez. RLS `politicasDeSoloAgregarPorEmpresa()` (agregar y leer).

**`bancos.cheques`**:

- Gana `impreso_en timestamptz null` (la primera impresión; no vuelve a cambiar).
- `causa_de_anulacion` pasa a `('manual', 'caducidad', 'inutilizado', 'extraviado')` (se reemplaza el check
  `cheques_causa_de_anulacion_valida`; `CausaDeAnulacion` del dominio crece igual).
- Check nuevo `cheques_inutilizado_sin_movimiento`: `causa_de_anulacion is distinct from 'inutilizado' or movimiento_id is null`.

**`bancos.movimientos`** gana **`para_abono_en_cuenta boolean not null default false`**, con check
`movimientos_abono_en_cuenta_solo_cheque`: `not para_abono_en_cuenta or tipo = 'cheque'`.

Por qué en el movimiento y no en el cheque (a diferencia de `no_negociable`): es una condición **del pago** que eligió quien
emitió; al pasar a otro formulario el movimiento cambia de cheque y la condición debe ir con él sin copiarla. `no_negociable`
se queda donde está (moverlo es una migración de datos sin beneficio ahora); por eso «pasar a otro formulario» **copia**
`no_negociable` del cheque viejo al nuevo (§6). El DTO del cheque expone `paraAbonoEnCuenta` leído del movimiento.

**Estrategia de la migración** (una, la siguiente libre cuando IC-1 empiece; hoy `0034` en `main` y `0035` de BS-R1 en
curso, así que previsiblemente `0036_impresion_de_cheques`): crea las dos tablas, agrega las columnas y los checks, y los
permisos de §7 en `core.rol_permisos` **y** `core.usuario_permisos`. Datos existentes: los movimientos quedan con
`para_abono_en_cuenta = false` (el `default` llena las filas viejas; ninguno se imprimió con esa leyenda); los cheques
emitidos quedan con `impreso_en` nulo (se escribieron a mano o fuera del sistema) y se pueden imprimir como cualquiera;
las chequeras quedan sin formato (imprimir pide elegirlo); ningún cheque cambia de causa.

## 6. Reglas y casos de uso

- **Emitir** (Bancos y la orden `bancos.emitir_cheque_de_origen`): gana `paraAbonoEnCuenta` opcional (`false` por omisión),
  que se guarda en el movimiento. Los pagos y los retiros de Cuentas por pagar lo pasan con su casilla. **Blanquear** lo
  devuelve a `false` (como hoy `no_negociable` a `true`). Cambiar la casilla de un cheque ya emitido y **no impreso** es
  corregir el movimiento (permiso `bancos.cheques.emitir`, auditoría `corregir`); impreso, ya no (el papel lo dice).
- **Imprimir** solo un cheque `emitido`, de chequera no de apertura, con formato y **no** impreso (`ChequeYaImpreso`: use
  «Reimprimir»). Anulado o de apertura: `ChequeNoImprimible`. Sin lugar en el formato para «PARA ABONO EN CUENTA»:
  `CampoDelFormatoFaltante` (§3.3).
- **Reimprimir** solo uno ya impreso y emitido; motivo obligatorio; `con_cheque` lo elige el usuario («Solo el
  comprobante» por omisión). Auditoría `reimprimir`, recurso `bancos.cheques`, `anterior` = el cheque con sus impresiones.
- **Blanquear** un cheque con `impreso_en` → `ChequeImpresoNoSeBlanquea` (cierra el `TODO`).
- **Pasar a otro formulario**: el cheque N emitido e impreso, sin conciliar ni anulado su movimiento; las dos
  confirmaciones de §2.1 (si falta una, `ConfirmacionDeCustodiaFaltante`); destino disponible de la misma chequera (o de
  otra activa de la misma cuenta bancaria). El destino recibe el movimiento y el `no_negociable` del N; el N queda anulado,
  causa `inutilizado`, sin movimiento. El movimiento no cambia: **no** se envía `bancos.movimiento_por_cambiar`. Auditoría
  `inutilizar` con el cheque como estaba, el número nuevo y las dos confirmaciones. El destino nace sin imprimir.
- **Anular como extraviado**: `AnularCheque` con `causa: 'extraviado'` (cheque emitido; impreso o no) y el aviso al banco
  de §2.1. La ruta de anular gana `causa` opcional (`manual` por omisión; `extraviado` es la única que puede pedir el
  usuario; `caducidad` sigue siendo solo del proceso de caducos e `inutilizado` solo de pasar a otro formulario).
- **Lote**: hasta 50 cheques emitidos y sin imprimir de **una misma chequera**, en orden de número; si hay huecos avisa
  antes (el papel va en orden). Todo o nada.
- La vista previa (`GET`) no cambia nada; el `POST` registra y responde lo mismo ya con la marca; el cliente llama
  `window.print()` después.

### 6.4 Reporte de correlativos por chequera (Reportes: imprime y exporta)

`GET /bancos/chequeras/:id/correlativos` (y su Excel `…/exportar`). Por chequera, todos los números de `desde` a `hasta`:

- **Resumen**: emitidos, anulados (con su desglose `manual`, `caducidad` y `extraviado`), **inutilizados**, disponibles y
  total del rango (debe dar `hasta − desde + 1`; si no, alerta: un número sin fila).
- **Detalle** por número: estado, causa, fecha y beneficiario del movimiento (si tiene), monto, impreso (sí/no y fecha),
  motivo de anulación y, si se inutilizó, a qué número pasó (de la auditoría `inutilizar`).
- Filtro por estado; orden por número.
- **Impreso**: al final, un cuadro «Conteo físico del papel en blanco» con «Disponibles según el sistema: N», «Contados: ___»,
  «Contó: ___ (nombre y firma)», «Fecha: ___», y la nota «Lo cuenta alguien distinto de quien emite los cheques»
  (segregación de funciones, dictamen 2.4, control 3). El sistema no guarda el conteo (es papel firmado).

Una chequera de apertura también sale (sus números son reales), con la etiqueta «De la carga inicial».

## 7. Permisos

| Permiso | Para | La migración lo da a |
|---|---|---|
| `bancos.formatos-de-cheque.ver` | Ver formatos e imprimir la prueba | quien tiene `bancos.chequeras.ver` |
| `bancos.formatos-de-cheque.crear` / `.editar` / `.eliminar` | Administrarlos (editar incluye inactivar y marcar «probado») | quien tiene `bancos.chequeras.crear` / `.editar` / `.editar` |
| `bancos.cheques.imprimir` | Primera impresión, también en lote | quien tiene `bancos.cheques.emitir` |
| `bancos.cheques.reimprimir` | Reimprimir con motivo | quien tiene `bancos.cheques.anular` (P-3) |
| `bancos.correlativos-de-cheques.ver` | Ver e imprimir el reporte de §6.4 | quien tiene `bancos.chequeras.ver` |
| `bancos.correlativos-de-cheques.exportar` | Exportarlo a Excel | quien tiene `bancos.chequeras.exportar` |

Pasar a otro formulario y anular como extraviado usan `bancos.cheques.anular`. Asignar formato a una chequera,
`bancos.chequeras.editar`. La casilla «Para abono en cuenta» no lleva permiso propio (va con emitir).

## 8. API

| Ruta | Permiso | Qué |
|---|---|---|
| `GET/POST /bancos/formatos-de-cheque`, `GET/PATCH/DELETE …/:id`, `POST …/:id/inactivar`, `/reactivar` y `/probado` | `formatos-de-cheque.*` | Catálogo |
| `GET /bancos/formatos-de-cheque/plantillas` y `…/plantillas/:clave/prueba` | `formatos-de-cheque.ver` | Las de fábrica con sus medidas (aproximadas) |
| `GET /bancos/formatos-de-cheque/:id/prueba` | `formatos-de-cheque.ver` | Hoja de prueba |
| `PATCH /bancos/chequeras/:id/formato` | `chequeras.editar` | Asigna formato o plantilla |
| `POST /bancos/cheques` y la orden de emitir | `cheques.emitir` | Ganan `paraAbonoEnCuenta` |
| `GET /bancos/cheques/impresion?ids=…` | `cheques.ver` | Vista previa (uno o lote): formato resuelto, texto ya armado de cada campo (con relleno), avisos y comprobante |
| `POST /bancos/cheques/impresiones` `{ ids }` | `cheques.imprimir` | Primera impresión (lote) |
| `POST /bancos/cheques/:id/reimpresiones` `{ motivo, conCheque }` | `cheques.reimprimir` | Reimpresión |
| `POST /bancos/cheques/:id/cambiar-formulario` `{ chequeDestinoId, motivo, enCustodia, papelConservado }` | `cheques.anular` | Inutilizado |
| `POST /bancos/cheques/:id/anular` `{ motivo, causa? }` | `cheques.anular` | Gana `causa: 'extraviado'` |
| `GET /bancos/cheques/:id/impresiones` | `cheques.ver` | Historia de impresiones |
| `GET /bancos/chequeras/:id/correlativos` y `…/exportar` | `correlativos-de-cheques.ver` / `.exportar` | Reporte de §6.4 |

## 9. Cliente

- **Administración → Formatos de cheque** (lista y ventana, sin Excel): base, nombre, editor por campos en mm (arrastrar,
  después: P-6), modo de fecha (texto o casillas), «Ya viene impreso en el formulario» en «No negociable» y «Para abono en
  cuenta», vista a escala, «Imprimir prueba» y «La prueba quedó alineada».
- **Emitir cheque** (Bancos) y **pago o retiro con cheque** (CP4): casillas «No negociable» (marcada) y «Para abono en
  cuenta» (sin marcar), con una ayuda corta de cada una (artículos 498 y 521).
- **Página de impresión** `/bancos/cheques/imprimir?ids=…` (como `ImpresionDeContrasena.vue`): `@page { size: <ancho>mm
  <alto>mm; margin: 0 }`, campos `position: absolute` en mm, letra monoespaciada, negro sobre blanco (el `@media print`
  global ya lo fuerza), un cheque por página. Aviso fijo (oculto al imprimir): «Tamaño real (100 %), sin márgenes y sin
  encabezados ni pies de página», más los avisos del servidor (formato sin probar, preimpreso).
- **Lista de cheques**: casillas para elegir varios sin imprimir de la misma chequera, «Imprimir seleccionados», etiquetas
  «Impreso», «Inutilizado» y «Extraviado». **Ficha del cheque**: «Imprimir», «Reimprimir» (motivo e «Incluir el cheque»),
  «Pasar a otro formulario» (con las dos confirmaciones; si se desmarca la de custodia, el botón cambia a «Anular como
  extraviado»), historia de impresiones. «Blanquear» se oculta si está impreso.
- **Reportes → Correlativos de cheques**: elegir cuenta y chequera; resumen, detalle, imprimir (con el cuadro de conteo) y
  exportar.
- **Después de emitir**: el aviso de éxito ofrece «Imprimir el cheque» (en CP4, enlace a la ruta de Bancos).
- Lógica pura con pruebas: `edicion-de-formato-de-cheque.ts`, `estilos-de-impresion-de-cheque.ts`, `seleccion-para-lote.ts`.

## 10. Preguntas del primer borrador (todas respondidas)

| # | Pregunta | Respuesta |
|---|---|---|
| P-1 | Tres acciones (imprimir, reimprimir, pasar a otro formulario) | Sí (validado por el contador) |
| P-2 | Detalle de Cuentas por pagar por orden (opción A) | Sí, ahora también con retenciones |
| P-3 | Quién reimprime | Permiso propio, a quien anula cheques |
| P-4 | Fotos de cheques | No habrá: medidas aproximadas y prueba de alineación |
| P-5 | Formato sin probar | Solo advertir |
| P-6 | Editor en mm | Sí; arrastrar, después |
| P-7 | Lote | Hasta 50, una chequera |
| P-8 | Lugar de emisión | `bancos.cheques.lugar_de_emision`, empresa e instalación, «Guatemala» |
| P-9 | Firmas | Elaboró, Revisó, Autorizó y Recibí conforme con DPI |

## 11. Lo que dictaminó el contador (Tema 2) y dónde quedó

| Ajuste | Dónde |
|---|---|
| Relleno tras el beneficiario y en el primer renglón de las letras; texto pegado a la izquierda | §3.3 |
| «PARA ABONO EN CUENTA» (art. 521) por cheque, apagado por omisión; cruzado después | §0, §3.3, §5, §6 |
| «NO NEGOCIABLE» ocultable si el formulario ya lo trae | §3.2 (`preimpreso`), §3.3 |
| Nada de anotaciones («posfechado») en la cara del cheque | §0, §3.2 (lista cerrada) |
| Fecha también en casillas dd/mm/aaaa | §3.1, §3.2, §3.3 |
| Custodia antes de inutilizar; si no, extraviado (anulación con aviso al banco) | §2.1, §6 |
| Conservar el papel cruzado y sin firma | §2.1 (confirmación y auditoría) |
| Reporte de correlativos por chequera y conteo por otra persona | §6.4 |
| Reimprimir el comprobante de CP4 si cambió el número | §2.1 |
| Comprobante con retenciones y «Aplicación contable» vacía | §4 |
| `montoEnLetras` sin cambios; más pruebas | §12, IC-3 |
| **Pendiente antes de citar artículos en la app:** cotejar en el texto oficial (CENADOJ o Diario de Centro América) la remisión del art. 495 («Además de lo dispuesto por el artículo 388», que por lógica sería el 386) y la vigencia del Código de Comercio | Las ayudas de §9 citan solo 498, 499 y 521; **no** citan el 495 hasta el cotejo |

## 12. Pasos (un commit cada uno; servidor con `programador-backend`, cliente con `programador-frontend`)

Todos empiezan **después de que BS-3, BS-4 y BS-R1 estén en `main`**: BS-R1 trae la `0035` (la de cheques es la siguiente) y
BS-3 y BS-4 tocan `AnularCheque`, `BlanquearCheque`, el revisor de cambios y la conciliación, que IC-2, IC-5 e IC-6 también
tocan. BS-5 a BS-7 (cliente) pueden seguir en paralelo con IC-1 a IC-7; IC-9 toca la ficha y la lista de cheques del cliente,
así que va después de BS-6 si este cambia esas pantallas.

| Paso | Qué toca | Pruebas | Depende de |
|---|---|---|---|
| **IC-1** (servidor, datos) | Migración siguiente libre (§5): `formatos_de_cheque`, `impresiones_de_cheques`, columnas de `chequeras`, `cheques.impreso_en`, causas `inutilizado` y `extraviado`, `movimientos.para_abono_en_cuenta` y checks; `*.tablas.ts`; permisos de §7 en `modulo.ts` y su reparto en `rol_permisos` y `usuario_permisos` | Migración sobre datos ya creados (movimientos viejos en `false`, cheques sin cambio); cada check rechaza lo prohibido (abono en una nota, inutilizado con movimiento, dos formatos en una chequera, formato en chequera de apertura, dos originales); RLS por cuenta del formato y de solo agregar de impresiones; reparto de permisos por rol y directo | BS-3, BS-4 y BS-R1 en `main` |
| **IC-2** (servidor, emitir) | `paraAbonoEnCuenta` en `EmitirCheque`, la orden `bancos.emitir_cheque_de_origen` (contrato del mediador), los esquemas de pagos y retiros de CP, DTO de cheque y de movimiento; blanquear lo apaga; corregirlo sin imprimir | Emitir con y sin la casilla; nota con la casilla (rechazo); pago de CP con la casilla llega al movimiento; blanquear lo apaga; API | IC-1 |
| **IC-3** (servidor, dominio) | Plantillas de fábrica (cuatro, medidas aproximadas), esquema Zod estricto, resolución por capas, `impresion-de-cheque.ts` (§3.3) | **Letras** (0.01, 1, 15, 16, 21, 100, 101, 1,000, 1,001, **21,000**, 1,000,000, **1,000,001**, **1,500,000**, 2,000,000, máximo de `numeric(14,2)`, centavos 00 y 99; esperados: «VEINTIÚN QUETZALES CON 00/100», «VEINTIÚN MIL…», «UN MILLÓN UN QUETZALES…», «UN MILLÓN QUINIENTOS MIL…»; tildes en mayúscula); si alguna no da lo esperado se informa, **no** se cambia `montoEnLetras` sin el contador. Corte entre palabras, relleno del primer renglón, segundo renglón vacío lleno de asteriscos, `MontoEnLetrasNoCabe`; beneficiario con relleno, baja de tamaño y `BeneficiarioNoCabe`; cifra; fecha en texto y en casillas (día 1, mes 9, 31/12); no negociable y abono con y sin `preimpreso` (avisos); `CampoDelFormatoFaltante`; ajustes inválidos (`FormatoDeChequeDañado`); que no exista campo libre | IC-1 |
| **IC-4** (servidor, formatos) | Catálogo de formatos (CRUD, inactivar, reactivar, eliminar con chequeras en uso, auditoría, prueba de alineación, `probado` y su reinicio al editar), asignar a la chequera con revisión por RLS | Casos de uso y API: único por nombre en la cuenta, otra cuenta (no encontrado), auditoría de cada baja, 403 por permiso | IC-3 |
| **IC-5** (servidor, imprimir) | Vista previa, imprimir (uno y lote), reimprimir, historia; bloqueo del blanqueo; orden `cuentas-por-pagar.detalle_para_comprobante_de_egreso` con retenciones y su manejador en CP; comprobante con «Aplicación contable» | Ya impreso, de apertura, anulado, lote con hueco (aviso), lote de dos chequeras (rechazo), dos originales a la vez (uno gana), reimprimir sin motivo, blanqueo de impreso (rechazo), CP inactivo (sin detalle), detalle con retención de IVA e ISR, 403 | IC-4 e IC-2 |
| **IC-6** (servidor, inutilizar y extraviado) | Pasar a otro formulario (dos confirmaciones, copia `no_negociable`, auditoría con los dos números, aviso de reimprimir el comprobante de CP), anular con causa `extraviado` y su aviso | Sin confirmación (rechazo), conciliado (rechazo), destino de otra cuenta bancaria (rechazo), el pago de CP sigue igual y muestra el número nuevo, el abono en cuenta sigue en el movimiento, extraviado anula el pago, `inutilizado` y `caducidad` no se pueden pedir por la ruta | IC-5 |
| **IC-7** (servidor, reporte) | Correlativos por chequera (§6.4) y su Excel | Rango completo, cada estado y causa, a qué número pasó el inutilizado, chequera de apertura, alerta de número sin fila, Excel, 403 | IC-6 |
| **IC-8** ✅ (cliente, formatos) | Formatos de cheque (lista, ventana, modo de fecha, `preimpreso`, vista a escala, prueba, «quedó alineada») y formato en la chequera | Lógica pura (`edicion-de-formato-de-cheque.prueba.ts`, `estilos-de-impresion-de-cheque.prueba.ts`) | IC-4 |
| **IC-9** ✅ (cliente, imprimir; corregido: destino de otras chequeras de la cuenta y bandera `puedeDeclararExtraviado` para extraviar con el mes conciliado) | Casillas al emitir (Bancos y CP4), página de impresión, botones en la lista y la ficha, lote, reimprimir, pasar a otro formulario y extraviado, enlace después de emitir | `seleccion-para-lote.prueba.ts`; componentes de las ventanas | IC-5, IC-6, IC-8 (y BS-6 si toca la ficha de cheques) |
| **IC-10** ✅ (cliente, reporte) | Reportes → Correlativos de cheques (imprimir con el cuadro de conteo, exportar) | Lógica pura del resumen si la hay | IC-7 |
| **IC-11** (QA) | Chrome, Edge y Firefox: prueba de alineación con plantilla aproximada, cheque suelto (texto y casillas) y voucher, posfechado con su fecha, letras en dos renglones con relleno, beneficiario largo, no negociable preimpreso, para abono en cuenta, lote con hueco, reimprimir solo el comprobante, pasar a otro formulario un cheque de CP4 (el pago sigue igual), extraviado, blanqueo bloqueado, reporte de correlativos impreso y en Excel, 403, modo oscuro | IC-9 e IC-10 |

## Respuestas del usuario (2026-11-18)

- **P-1 y P-3:** tres acciones separadas (imprimir, reimprimir con motivo y pasar el pago a otro formulario cuando el papel
  se arruina); reimprimir pide `bancos.cheques.reimprimir`, que recibe quien ya puede anular cheques.
- **P-2 y P-9:** el comprobante de egreso trae el detalle de Cuentas por pagar (opción A; sin el módulo, sin detalle), con
  las firmas Elaboró, Revisó, Autorizó y Recibí conforme con DPI.
- **P-4:** no habrá fotos de cheques reales: las plantillas se hacen con **medidas aproximadas** y se ajustan con la prueba
  de alineación.
- **P-5 a P-8:** solo advertir si el formato no pasó la prueba de alineación; editor en mm (arrastrar, después); lote de
  hasta 50 cheques de una misma chequera; `bancos.cheques.lugar_de_emision` por empresa («Guatemala» por omisión).
- Lo marcado para el contador se consultó el 2026-11-18 (dictamen aparte).

## Decisiones del usuario con el dictamen (2026-11-18)

- Casilla «PARA ABONO EN CUENTA» (art. 521) por cheque, **apagada por omisión**; el cruzado, después.
- Relleno de asteriscos después del beneficiario y en el primer renglón del monto en letras.
- Confirmar que el formulario está en la empresa antes de inutilizarlo (si no, extraviado) y reporte de correlativos por
  chequera.
- Sección «Aplicación contable» vacía en el comprobante de egreso.
- Con eso este diseño queda listo para programar (§12) cuando BS-3, BS-4 y BS-R1 estén en `main`.

## 13. Formatos en capas y editor visual (adenda, 2026-11-29)

_Agente `arquitecto-de-datos`. Pedido del usuario (2026-11-29): «como cada cuenta tiene formatos diferentes pensaba crear
una pantalla de configuración, donde se pueda bajar o subir o mover a los lados los datos que tienen todas en común, y
aparte un override por cliente». Aclarado: **tres capas** —(1) una base común que soporte arma en pantalla, (2) el ajuste
de la cuenta suscriptora (ya existe: `bancos.formatos_de_cheque.ajustes`) y (3) un ajuste fino por chequera (o cuenta
bancaria, P-13.2)— y un editor que arrastra cada dato sobre la vista a escala, lo afina con flechas de 0.5 mm y deja
escribir la medida; en el celular, con botones. Esta adenda **no cambia** lo impreso (§3.3), la lista cerrada de campos
(§3.2), el «sin Excel» (§0) ni las tres acciones (§2). Sustituye a §3.1 (las plantillas dejan de vivir solo en el código)
y amplía §3.4, §3.5 y §9. Revisado contra el código (migraciones de Bancos hasta la `0040`). **Borrador: espera las
respuestas de §13.12.** Revisado por el agente `seguridad` (2026-11-29); lo que cambió está en §13.13._

### 13.1 Lo que hay hoy (código revisado)

- **Fábrica**: `dominio/formatos-de-cheque/plantillas.ts`, cuatro `PlantillaDeCheque` con el `FormatoDeCheque` **completo**
  (`tipos.ts`); `PLANTILLAS_EN_SQL` repite las claves en dos checks (`formatos_de_cheque_base_valida` y
  `chequeras_plantilla_valida`).
- **Cuenta**: `bancos.formatos_de_cheque` (`politicaPorCuenta()`), `base` = clave de fábrica, `ajustes` = solo lo que
  difiere, `probado_en`, que `FormatoGuardado.cambiarDatos` vuelve a nulo si cambian `base` o `ajustes`.
- **Resolución**: `resolverFormato(base, ajustes)` funde campo por campo (`fundir`), reemplaza la fecha entera si cambia de
  modo (`conLaFechaPropia`) y valida con `esquemaDeFormatoDeCheque` (`.strict()`); `resolverFormatoGuardado` convierte un
  JSON que ya no vale en `FormatoDeChequeDañado`.
- **Chequera**: `formato_de_cheque_id` **o** `plantilla_de_cheque` (fábrica sin ajustes, siempre «sin probar» en
  `ArmadorDeLaImpresion.formatoDe`). No tiene ajuste propio.
- **Impresión**: `bancos.impresiones_de_cheques.formato` guarda el formato **resuelto** que se usó.
- **Cliente**: `EditorDeCampo.vue` (medidas escritas), `VistaAEscala.vue` (escala por ancho, `PIXELES_POR_MM`),
  `ajustes-de-formato.ts` (`ajustesDeFormato` calcula la diferencia contra la base, con pruebas). No hay arrastre (P-6:
  «después»; esta adenda es ese «después»).
- Desarrollo: sin formatos guardados ni impresiones; ningún cliente real (memoria del proyecto, 2026-11-19).

### 13.2 Las tres capas y cómo se combinan

```
versión N de la base (soporte, completa) → ajustes de la cuenta (diferencia) → ajuste fino de la chequera (diferencia)
                                         └──────────── gana la más específica, hoja por hoja ────────────┘
```

- **Hoja por hoja** («campo por campo» llevado al último nivel): `beneficiario.yMm` de la chequera gana sobre el de la
  cuenta y este sobre el de la base, pero `beneficiario.anchoMm` puede seguir viniendo de la base. Es el `fundir` de hoy,
  aplicado dos veces. Un valor igual al de la capa de abajo **no se guarda** (`ajustesDeFormato` ya lo omite): ese campo
  sigue a la capa de abajo.
- Solo la capa de la cuenta puede cambiar la **forma** (modo de la fecha, campos opcionales del talón, `comprobante`,
  `papel`, `letra`, `visible`, `preimpreso`, `alineacion`); la chequera solo mueve (§13.5). Así la fecha entera se
  reemplaza en un solo lugar (`conLaFechaPropia`) y el ajuste fino nunca vuelve inválida la forma.
- **Cada capa se valida con su propio esquema estricto antes de mezclar** (S-2): la base con `esquemaDeFormatoDeCheque`,
  la cuenta con `esquemaDeAjustesDeCuenta` (la misma forma, todo opcional, `.strict()`; hoy `ajustes` llega como
  `z.record(z.string(), z.unknown())`) y la chequera con `esquemaDeAjusteDeChequera` (§13.5). Se guarda **la salida del
  parse**, nunca la entrada cruda. El resultado se valida otra vez al final con el esquema estricto; al **guardar** una
  capa, además, la revisión de límites del papel (§13.7) sobre su resultado y sobre el de las capas de encima que dependen
  de ella (en la cuenta, también las chequeras de **las otras empresas**: §13.4).
- **La chequera solo toca hojas que existen** (S-2): su ajuste se aplica **solo sobre las hojas que existen y no son
  `null`** en el resultado de base + cuenta. Hoy `fundir` devuelve el ajuste cuando la base no es objeto, así que una
  chequera con `talonConcepto.xMm` **volvería a prender** un campo que la cuenta puso en `null`, y una con `fecha.dia`
  rompería el formato cuando la cuenta pasa a `modo: 'texto'`. Lo que no se aplica es un **ajuste huérfano**: no falla ni
  entra en la huella, se informa en `GET …/chequeras/:id/formato`, en el editor («Este ajuste ya no tiene dónde
  aplicarse: Quitar») y en los avisos de impresión.
- **Mezcla sin prototipos** (S-9): `fundir` mezcla sobre `Object.create(null)` y salta `__proto__`, `constructor` y
  `prototype` (lo que se lee de `jsonb` pasa por `JSON.parse` de `pg`, sin el `onProtoPoisoning` de Fastify).
- **Huella del formato** (nuevo, lógica pura `dominio/formatos-de-cheque/huella-del-formato.ts`): `v1:` + sha-256 en
  hexadecimal del JSON canónico **RFC 8785 (JCS)** del formato **resuelto**, calculada sobre **la salida del parse de Zod**
  (S-8). El formato solo tiene objetos, textos, números, booleanos y `null` (sin listas), así que JCS es: llaves ordenadas
  por unidades UTF-16, sin espacios y los números como los escribe `JSON.stringify` (ECMAScript); se programa en el
  dominio, sin biblioteca, con pruebas tomadas de los ejemplos de la RFC. El prefijo `v1:` deja cambiar el algoritmo
  sin choques (una huella `v1:` nunca es igual a una `v2:`). Es lo que se prueba (§13.6) y lo que queda en cada
  impresión. Se calcula solo en el servidor (Node `crypto`), nunca en SQL ni en el cliente. Check de toda columna de
  huella: `huella ~ '^v[0-9]+:[0-9a-f]{64}$'`.

**Opciones para «la base cambió»** (la decisión de fondo, P-13.1):

| Opción | Qué pasa cuando soporte publica una versión nueva | A favor | En contra |
|---|---|---|---|
| **A. Fijar la versión** (recomendada) | Cada formato de cuenta (y cada chequera con plantilla directa) apunta a **una versión**; la nueva se ofrece («Hay una versión nueva de la base: adoptarla») y se adopta con un clic, que vuelve a pedir la prueba | Nada se mueve solo: un formato calibrado sigue saliendo igual; un error de soporte no descuadra los cheques de todas las cuentas a la vez; las versiones son inmutables (se pueden guardar en memoria) | Cada cuenta tiene que adoptar; puede haber cuentas en versiones viejas |
| B. Seguir la vigente | Todos usan siempre la última; la huella cambia y todos quedan «sin probar» (aviso al imprimir) | Es lo literal del pedido: mover la base mueve a todos | Un cheque real puede salir descuadrado antes de que alguien lea el aviso (P-5 solo advierte); el ajuste de la cuenta se calculó contra la base vieja |
| C. Mixta | Sigue la vigente mientras el formato **nunca** se probó; al probarlo se fija | Las cuentas que no calibraron reciben las mejoras solas | Dos reglas que explicar; el usuario no ve cuándo dejó de seguirla |

Con A, «los datos que tienen todas en común» se mueven en un solo lugar (la base) y llegan a todas con un clic, sin que
nadie imprima a ciegas. Si el usuario elige B, las tablas son las mismas sin `version_de_base` ni `version_de_plantilla`
(se lee la última) y el aviso de §13.6 queda como único resguardo.

### 13.3 Capa 1: la base de soporte (por instalación)

**Dónde**: en el esquema `bancos`, no en `core` (el core no debe saber de cheques). Son tablas **de la instalación** (sin
`empresa_id` ni `cuenta_id`), como `core.tipos_de_cambio`, y **solo crecen**: el estado vigente es la última versión, así
que no hay `update` ni `delete` y la historia es el rastro. (La auditoría de la cuenta, `core.auditoria`, no sirve aquí:
exige `cuenta_id` y lo de soporte no es de ninguna cuenta.)

**`bancos.plantillas_de_cheque`** (nueva): la identidad de cada base.

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `clave` | text | no | Llave primaria, **inmutable**; check `clave ~ '^[a-z][a-z0-9_]{2,39}$'`. Las cuatro de hoy conservan su clave |
| `creada_en` | timestamptz | no | Lo impone el disparador (S-6) |
| `creada_por` | uuid | sí | Lo impone el disparador: `app.usuario_id` de la transacción (nulo solo en la semilla, que inserta el dueño) |

**`bancos.versiones_de_plantillas_de_cheque`** (nueva): cada publicación, inactivación o reactivación.

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `clave` | text | no | → `plantillas_de_cheque.clave` (`on delete restrict`) |
| `numero` | integer | no | 1, 2, 3…; llave primaria `(clave, numero)`; check `numero >= 1` |
| `accion` | text | no | check `in ('publicar', 'inactivar', 'reactivar')`; check `numero > 1 or accion = 'publicar'` |
| `nombre` | text | no | 1–80 (lo que ven las cuentas: «Voucher en carta, cheque arriba») |
| `descripcion` | text | no | 1–300; conserva «Medidas aproximadas: haga la prueba…» |
| `formato` | jsonb | no | El `FormatoDeCheque` **completo**, validado con el esquema estricto y los límites del papel al publicar; checks `jsonb_typeof(formato) = 'object'` y `octet_length(formato::text) <= 16384` (S-9) |
| `huella` | text | no | Huella de `formato` (§13.2); check de forma de §13.2 |
| `activa` | boolean | no | `false` en una `inactivar`; `inactivar` y `reactivar` copian `formato` y `huella` de la anterior (lo hace el caso de uso) |
| `motivo` | text | sí | check `numero = 1 or char_length(btrim(motivo)) between 1 and 300` (qué se movió y por qué) |
| `creada_en` | timestamptz | no | Lo impone el disparador (S-6) |
| `creada_por` | uuid | sí | Lo impone el disparador; check `numero = 1 or creada_por is not null` |

**Autoría que no se falsifica** (S-6): la historia de versiones es la única auditoría de la base, así que `creada_por` y
`creada_en` no los escribe la app. Disparador `before insert` en las dos tablas (`bancos.autoria_de_plantillas_de_cheque()`,
`search_path` fijo) que pone `creada_por = nullif(current_setting('app.usuario_id', true), '')::uuid` y `creada_en =
now()`, sin importar lo que traiga el `insert`. Los DTO de entrada no traen esos campos.

La llave primaria basta como índice para «la última de cada clave» (`order by numero desc limit 1`) y para las llaves
foráneas compuestas de §13.4 y §13.5. **Publicar** pide `basadaEn` (el número que el editor abrió): si ya hay una
posterior, `VersionDePlantillaDesactualizada` (409); dos publicaciones simultáneas chocan además en la llave primaria
(misma respuesta). Una base inactiva **no** se ofrece a formatos ni chequeras nuevos y no se adopta, pero lo que ya apunta
a una versión suya sigue imprimiendo (con aviso informativo). **No se eliminan** (las usan formatos e impresiones). Una
base nueva puede **copiar** otra (`copiaDe`) para no armarse desde cero.

**RLS** (la prueba `politicas-de-los-modulos.prueba.ts` exige RLS en toda tabla de módulo): leer, todos (`using true`);
agregar, **solo una transacción de superacceso**; sin `update` ni `delete`. **Candado en la base** (P-13.7, decidido por
`seguridad`, S-3): `politicasDeSoloAgregarEnLaInstalacion()` deja agregar a cualquier transacción de `arrancar_app` y todo
dependería del guardia de la ruta. Va una función nueva de core, `core.transaccion_de_superacceso()` (`security definer`,
`stable`, `search_path` fijo, sin `execute` para `public`, `grant` a `arrancar_app`), que devuelve `true` solo si el
`app.usuario_id` de la transacción es un usuario con `core.usuarios.es_superacceso`. La política de `insert` es `withCheck
core.transaccion_de_superacceso()`; en `core/base-datos/columnas.ts` va como `politicasDeSoloAgregarPorSuperacceso()`
(reutilizable para otras tablas de la instalación). Es más fuerte que una variable `app.superacceso` (la propia app la
podría fijar): `arrancar_app` no puede crear ni volver superacceso a un usuario (disparador
`core.proteger_superacceso` de la migración 0027 de core). No protege de una inyección SQL que falsifique
`app.usuario_id`, pero sí de una ruta mal protegida, un caso de uso reutilizado o un error de programación. La semilla de
la migración la inserta el dueño de las tablas (sin `force row level security`, no pasa por la RLS).

**Uso de cada versión** (para que soporte sepa a cuántos afecta): los formatos son por cuenta (RLS), así que soporte no
los ve. Función `bancos.uso_de_plantillas_de_cheque()` `security definer`, sin `execute` para `public`, que devuelve por
`(clave, numero)` cuántas **cuentas**, **formatos** y **chequeras** la usan y cuántos están probados. **Solo conteos**, sin
nombres de cuentas (P-13.6), siguiendo la regla de CLAUDE.md (lo que se lee de otra cuenta se suma como función, no
abriendo la política).

**Las plantillas de fábrica actuales** pasan a ser la **semilla**: la migración inserta las cuatro claves con su versión 1
(`accion = 'publicar'`, `motivo` nulo) con el `formato` y la `huella` que da hoy `plantillas.ts`. El JSON se genera con un
guion al escribir la migración (`--custom`) y queda **literal** en el SQL (la migración no importa código).
`plantillas.ts` se renombra `semilla-de-plantillas.ts`, deja de usarse al imprimir y queda para dos pruebas: que la
versión 1 guardada sea igual a la semilla, y que la semilla pase el esquema y los límites. Soporte tiene «Volver a la de
fábrica»: publica una versión nueva con el formato de la semilla (no borra nada). `PLANTILLAS_EN_SQL` y los dos checks de
lista cerrada **desaparecen**: los reemplazan las llaves foráneas; `ClaveDePlantilla` pasa a ser un texto validado.

**Permisos** (S-4; cambia el primer borrador, que declaraba `bancos.plantillas-de-cheque.ver`, `.crear` y `.editar` con
`soloSuperacceso: true`): las rutas de soporte usan `proteger({ soloSuperacceso: true })`, como Cuentas, Apariencia y
Correo, **sin empresa activa** (recomendado, P-13.13) y **sin permiso propio**. Con `permiso`, `proteger` agrega
`GuardiaEmpresaActiva` y `GuardiaModulo('bancos')`: soporte tendría que entrar a una empresa con Bancos activo (y esa
entrada queda en la bitácora de superacceso) para una tarea de la instalación. Un permiso que nadie más que el
superacceso puede tener no agrega una capa; la segunda capa es el candado de la base (S-3). Si el usuario prefiere que
soporte entre a una empresa, se vuelven a declarar los tres permisos y las rutas usan `proteger({ soloSuperacceso: true,
permiso })`, con `GuardiaSuperacceso` además del permiso. La transacción de soporte sin empresa fija solo
`app.usuario_id` (para el candado y la autoría); IC-14 suma esa variante a `variables-de-seguridad.ts` si la de hoy no
alcanza.

Las cuentas siguen viendo las bases con `bancos.formatos-de-cheque.ver` (`GET …/formatos-de-cheque/plantillas`, que ahora
devuelve la **última versión activa** de cada clave).

### 13.4 Capa 2: el formato de la cuenta (cambios a `bancos.formatos_de_cheque`)

| Columna | Cambio |
|---|---|
| `base` | Se queda (text); en vez del check de la lista es parte de la llave foránea compuesta |
| `version_de_base` | **Nueva**, integer not null. Llave foránea `(base, version_de_base)` → `versiones_de_plantillas_de_cheque (clave, numero)`, `on delete restrict`; índice `formatos_de_cheque_base_idx (base, version_de_base)` |
| `ajustes` | Se queda; se guarda la salida de `esquemaDeAjustesDeCuenta` (§13.2) y gana el check `octet_length(ajustes::text) <= 16384` (S-9) |
| `huella_probada` | **Nueva**, text null: huella del formato resuelto (base + cuenta) al confirmar la prueba; check de forma de §13.2 |
| `probado_por` | **Nueva**, uuid null (S-7): quién confirmó «La prueba quedó alineada»; sale del contexto, nunca del cuerpo |
| `probado_en` | Se queda (el «cuándo»); check `formatos_de_cheque_prueba_completa`: `(probado_en is null) = (huella_probada is null) and (probado_en is null) = (probado_por is null)` |

- **Crear**: se elige la base y se fija su última versión activa.
- **Adoptar versión nueva** (`POST …/:id/adoptar` `{ version }`, permiso `.editar`): el caso de uso **rechaza** una
  `version` que no sea **la última activa de la misma clave** (S-5; `base` no cambia al adoptar; ni versiones inactivas ni
  viejas). Resuelve la versión nueva con los `ajustes` de la cuenta **y** con el ajuste fino de **cada chequera de la
  cuenta** que usa el formato, de todas sus empresas (ver abajo). Si alguno ya no cabe en el papel o no pasa el esquema,
  no adopta y responde `AjustesNoCabenEnLaVersion` con la lista. Si adopta, la huella cambia y el formato y esas
  chequeras quedan «sin probar» (§13.6). **Se audita** (S-7): recurso `bancos.formatos-de-cheque`, acción nueva
  `adoptar` en `AccionAuditada`, `anterior` = versión, huella probada, `probado_por` y `probado_en` de antes.
- **Las chequeras de las otras empresas** (S-1): `formatos_de_cheque` es de la cuenta (`politicaPorCuenta()`), pero
  `chequeras` es por empresa (`politicaPorEmpresa()`): dentro de la unidad de trabajo solo se ven las de la **empresa
  activa**, y una chequera de la empresa B con ajuste fino quedaría sin revisar cuando un usuario de A adopta o cambia los
  ajustes de la cuenta. Función nueva `bancos.ajustes_que_dependen_del_formato(formato_id uuid)` (`security definer`,
  `stable`, `search_path` fijo, sin `execute` para `public`): devuelve `null` si el formato no es de `app.cuenta_id` de la
  transacción; si lo es, una fila por chequera **con ajuste fino** de cualquier empresa de esa cuenta (`chequera_id`,
  `empresa_id`, `ajuste_de_formato`), **sin serie**. Node revisa cada ajuste. El rechazo nombra por serie solo las
  chequeras de la empresa activa (que se leen con la RLS de siempre) y de las otras dice solo «y N chequeras de otras
  empresas de la cuenta» (sin series ni nombres de empresa: CWE-200). Se usa al adoptar, al editar los `ajustes`, al
  inactivar y al cambiar de base. Se descarta la otra salida que planteó `seguridad` (prohibir el ajuste fino si el
  formato se usa en más de una empresa): compartir un formato entre las empresas de una cuenta es justo para lo que es de
  la cuenta (§3.4), y la función resuelve el caso sin abrir la política. P-13.11 lo confirma con el usuario.
- **Cambiar de base** (de `cheque_suelto` a `voucher_carta_arriba`) sigue siendo editar; los ajustes de la cuenta se
  revisan contra la nueva y el editor avisa si quedan campos fuera. Si alguna chequera (de cualquier empresa, por la
  función de arriba) tiene ajuste fino sobre ese formato, **se rechaza** (`FormatoConAjustesFinos`, «Lo ajustan N
  chequeras: cree otro formato con la base nueva o quite el ajuste fino de esas chequeras»): el ajuste se calculó contra
  otro papel y la cuenta no puede vaciar chequeras de otras empresas.
- `FormatoGuardado.cambiarDatos` ya no necesita comparar JSON para perder la prueba: «probado» pasa a ser
  `huella_probada = huella(resuelto)` (se deriva, no se borra). `probado_en` queda como dato informativo.

### 13.5 Capa 3: el ajuste fino de la chequera

**Dónde (P-13.2)**:

| Opción | Dónde | A favor | En contra |
|---|---|---|---|
| **A. Por chequera** (recomendada) | Columnas en `bancos.chequeras` | La chequera ya es la que elige el formato (§3.4); cada lote de papel del banco puede venir corrido; al crear una chequera se **copia** el ajuste de la última de la misma cuenta bancaria (como ya se propone su formato), así que en la práctica sirve también «por cuenta bancaria» | Si una cuenta tiene varias chequeras activas a la vez, se corrige en cada una |
| B. Por cuenta bancaria | Columnas en `bancos.cuentas_bancarias` | Un solo lugar por cuenta | Dos chequeras de la misma cuenta con lotes distintos no se distinguen; la cuenta bancaria hoy no sabe de formatos |
| C. Las dos (cuatro capas) | Ambas | Todo cubierto | Una capa más que explicar, probar y mostrar («¿de dónde sale este número?») |

**Qué puede cambiar (P-13.3)**:

| Opción | Qué entra | Nota |
|---|---|---|
| Solo desplazamiento | `desplazamiento.xMm` y `.yMm` | No corrige un solo dato corrido (justo lo de «mover a los lados un dato») |
| **Posiciones** (recomendada) | `desplazamiento` y, de cada campo que la cuenta ya tiene, `xMm`, `yMm`, `anchoMm`, `tamanoPt`; de `montoEnLetras.segundaLinea`, sus tres medidas | Es lo que hace el editor (mover); la forma se queda en la cuenta |
| Cualquier campo | Todo el esquema | Una chequera podría cambiar de papel o de modo de fecha: sería otro formato y se pierde el sentido de la capa |

Con «posiciones», el ajuste de la chequera **no** puede cambiar `papel`, `letra.familia`, el modo de la fecha, `visible`,
`preimpreso`, `alineacion` ni `comprobante`, ni prender un campo que la cuenta tiene en `null`. Se valida con un esquema
propio `esquemaDeAjusteDeChequera` (Zod `.strict()`, todo opcional, misma forma anidada, solo esas llaves). Si un lote
nuevo trae «NO NEGOCIABLE» preimpreso, es **otro formato** de la cuenta.

**`bancos.chequeras`** gana (su RLS, `politicaPorEmpresa()`, no cambia):

| Columna | Tipo | Nulo | Notas |
|---|---|---|---|
| `version_de_plantilla` | integer | sí | Solo con `plantilla_de_cheque` (opción A de §13.2); llave foránea `(plantilla_de_cheque, version_de_plantilla)` → versiones, `on delete restrict`; índice `chequeras_plantilla_idx`; check `chequeras_plantilla_con_version`: `(plantilla_de_cheque is null) = (version_de_plantilla is null)` |
| `ajuste_de_formato` | jsonb | no | `'{}'` por omisión; checks `jsonb_typeof(ajuste_de_formato) = 'object'` y `octet_length(ajuste_de_formato::text) <= 16384`; se guarda la salida del parse; validado con Zod al guardar **y al leer** (si no vale, `FormatoDeChequeDañado` con la serie); las hojas que ya no existen en base + cuenta son huérfanas, no dañadas (§13.2) |
| `huella_probada` | text | sí | Como en el formato |
| `probado_por` | uuid | sí | Como en el formato (S-7) |
| `probado_en` | timestamptz | sí | Check `chequeras_prueba_completa`: `(probado_en is null) = (huella_probada is null) and (probado_en is null) = (probado_por is null)` |

`chequeras_apertura_sin_formato` suma `ajuste_de_formato = '{}' and huella_probada is null`. Se recomienda permitir el
ajuste fino tanto sobre un formato de la cuenta como sobre una plantilla directa (P-13.4); si no, va el check
`ajuste_de_formato = '{}' or formato_de_cheque_id is not null`. Cambiar el formato de la chequera (`PATCH …/formato`) a uno
de **otra base** vacía el ajuste fino (se calculó contra otro papel) y lo dice en la respuesta. Con plantilla directa,
el servidor **fija** `version_de_plantilla` en la última activa de esa clave y nunca la toma del cuerpo (S-5); para
pasar a una versión nueva, `POST …/chequeras/:id/adoptar` (sin cuerpo: adopta la última activa) con la misma revisión del
ajuste fino.

La llave foránea compuesta no pasa por RLS, pero las versiones son de lectura para todos: no hay fuga. Todo queda dentro
de `bancos` (sin llaves nuevas hacia otros módulos).

### 13.6 Prueba de alineación, `probado_en` y lo que ve el usuario al imprimir

**Regla única**: un formato resuelto está «probado» si **su huella** es igual a la huella guardada donde se probó. Así
**cualquier** cambio de **cualquier** capa (base adoptada, cuenta, chequera) lo deja sin probar sin recorrer y borrar
`probado_en` en cascada, y un cambio que se deshace (volver al valor de antes) recupera la prueba solo.

- **Chequera sin ajuste fino**: vale la prueba del formato de la cuenta (`formatos_de_cheque.huella_probada`): una prueba
  sirve para todas sus chequeras. También vale una hecha en la propia chequera.
- **Chequera con ajuste fino**: solo vale la de la chequera (`chequeras.huella_probada`): sale otro papel.
- **Chequera con plantilla directa**: ahora **sí** puede quedar probada (en la chequera); antes nunca.
- **Confirmar «La prueba quedó alineada»** manda la huella que se imprimió (`POST …/probado` `{ huella }`) y guarda
  `probado_por` del contexto (S-7); si ya no es la del formato actual (alguien lo cambió entre la prueba y el clic), `PruebaDesactualizada` (409): «El formato cambió
  después de imprimir la prueba: imprímala de nuevo.»
- **Hoja de prueba de la chequera** (nueva): `GET /bancos/chequeras/:id/prueba`, la de §3.5 con las tres capas.

**Cuando soporte publica una versión** (opción A) ningún formato cambia. La ventana de publicar muestra el uso («La usan
12 formatos de 9 cuentas; 7 están probados. No cambia nada hasta que cada cuenta la adopte.»). En las cuentas:

| Dónde | Qué ve |
|---|---|
| Lista y ventana de **Formatos de cheque** | Insignia «Versión nueva de la base» con el `motivo` de soporte (solo interpolación de texto, nunca `v-html`; S-10) y «Ver y adoptar» (vista a escala de la versión nueva con lo que se movió resaltado) |
| **Vista previa de impresión** | Aviso informativo, no bloquea: «Hay una versión nueva de la base de este formato. Su formato sigue con la versión 2, que es la que se probó.» |
| Base **inactivada** | «Soporte retiró esta base: puede seguir usándola, pero no se ofrece para formatos nuevos.» |

**Lo que ven las cuentas de la base** (S-10): el DTO de `GET …/formatos-de-cheque/plantillas` lleva solo clave, número,
nombre, descripción, motivo, formato y huella; nunca `creada_por` ni el uso. Como el motivo lo leen **todas** las cuentas,
la ventana de publicar de soporte lo advierte junto al campo: «Lo leen todas las cuentas: no escriba nombres de clientes».

Sin tabla de avisos: todo se calcula al leer (versión fijada contra la última activa con **otra huella**; una
inactivación sola no avisa de versión nueva). Con la opción B, la publicación deja «sin probar» a todos y el aviso de abajo
es el único.

**Al imprimir** (amplía P-5): si no está probado, el aviso dice **por qué** (el primero que aplique): «Nunca se hizo la
prueba de alineación de este formato», «El formato de la cuenta cambió después de su prueba», «El ajuste de la chequera
serie A cambió después de su prueba», «Adoptó la versión 3 de la base después de la prueba». El servidor lo sabe
comparando la huella de cada capa (no guarda nada más). P-13.8 pregunta si, con el editor nuevo, «sin probar» debe pedir
confirmación.

**`bancos.impresiones_de_cheques`** gana `huella text null` (nula en las ya hechas) y `formato_probado boolean null` (si
estaba probado al imprimir). Con el `formato` resuelto que ya guarda, queda la evidencia completa de con qué se imprimió
cada cheque. El reporte de correlativos (§6.4) no cambia.

### 13.7 El editor visual

Un solo componente para las tres capas, `EditorDeFormatoDeCheque`, que recibe la capa (`'base' | 'cuenta' | 'chequera'`)
y lo que ella deja tocar (§13.5). Reemplaza la lista de `EditorDeCampo` como vista principal; las medidas escritas quedan
en el panel del campo elegido.

**Vista a escala** (`VistaAEscala` crece): el papel con datos de muestra (`ejemplos-de-formato.ts`, con beneficiario
largo y monto en dos renglones para ver el peor caso), regla en mm arriba y a la izquierda, cuadrícula de 5 mm que se
puede apagar y zoom «Ajustar al ancho», 100 % y 200 %. Cada campo es un marco con su nombre, con un estilo por **capa de
donde sale su posición** (base, cuenta, chequera) y una leyenda en texto (no solo color); cuando el campo se movió, la
posición de la capa de abajo se ve como **fantasma** punteado.

**Arrastrar** (ratón y lápiz; Pointer Events con `setPointerCapture`): el desplazamiento en píxeles se divide entre
`PIXELES_POR_MM × escala` y se redondea a **0.5 mm**; mientras se arrastra, la posición en mm se ve junto al cursor. `Esc`
cancela y deja el campo donde estaba. Un arrastre completo es **un** paso de deshacer. Tirador en el borde derecho para el
**ancho** (0.5 mm, mínimo 1 mm). Con el dedo no se arrastra (en pantalla chica se movería al desplazar la página): un toque
**elige** el campo.

**Flechas**: con un campo elegido, ←↑→↓ lo mueven **0.5 mm**; con `Mayús`, **5 mm**; `Alt`+←/→ cambia el ancho 0.5 mm.
Pulsaciones seguidas sobre el mismo campo (menos de 1 s entre una y otra) se juntan en un solo paso de deshacer.

**Medida escrita**: en el panel del campo, «Desde la izquierda», «Desde arriba», «Ancho» (mm) y «Letra» (pt), como hoy,
con un decimal (P-13.5). Junto a cada medida, el valor de la capa de abajo y «Usar el de la base» / «Usar el de la
cuenta», que **quita** el ajuste de esa hoja (vuelve a seguir a la capa de abajo). En la chequera, «Quitar todo el ajuste».

**Deshacer y rehacer**: botones y `Ctrl+Z` / `Ctrl+Mayús+Z` (y `Ctrl+Y`); pila de hasta 50 estados (lógica pura) que se
vacía al guardar o cerrar. Cerrar con cambios sin guardar pide confirmación (`usarAvisos().confirmar`).

**Límites del papel** (lógica pura en el cliente **y** regla del servidor al guardar): todo campo visible queda dentro del
papel ya con el desplazamiento (`0 ≤ x`, `x + ancho ≤ papel.ancho`, `0 ≤ y`, `y + alto ≤ papel.alto`, con
`alto = tamanoPt × 0.3528 × 1.2` mm). Arrastre y flechas **topan** en el borde; una medida escrita fuera se marca en el
campo y el servidor la rechaza (`CampoFueraDelPapel`, con el campo). La revisión va **solo al guardar**, no al leer: un
formato guardado antes no se vuelve «dañado». Si dos campos se **enciman**, aviso (no bloquea: un talón puede ir pegado
al cheque).

**Teclado y lector de pantalla**: cada marco es un botón enfocable dentro de un grupo con `aria-label` («Lugares del
papel»); `Tab` y `Mayús+Tab` recorren los campos en el orden de la lista (fecha, cheque, leyendas, talón); `Enter` lleva
al panel de medidas y `Esc` vuelve al marco. Cada movimiento se anuncia en una región `aria-live="polite"` («Beneficiario:
25.5 mm desde la izquierda, 24 mm desde arriba»). Las teclas solo actúan con el foco en la vista (no roban las flechas a
los campos de texto). Foco visible con la paleta fija; contraste revisado en modo oscuro.

**Celular** (menos de 640 px): la vista a escala arriba (sin arrastre) y abajo el selector del campo y una **cruz de
flechas** de 44 × 44 px como mínimo, con el interruptor «Pasos de 5 mm»; mantener apretado repite (tras 400 ms, cada
150 ms) y cada repetición se anuncia igual. Deshacer y rehacer como botones; las medidas escritas, debajo.

**Dónde está**:

| Capa | Pantalla | Permiso para guardar |
|---|---|---|
| Base | **Soporte → Plantillas de cheque**: lista, historia de versiones (motivo, quién, cuándo), uso, editor, «Publicar versión» con motivo obligatorio, inactivar, reactivar, «Volver a la de fábrica», hoja de prueba | Superacceso, sin empresa (§13.3) |
| Cuenta | **Administración → Formatos de cheque**: lo de §9 con el editor nuevo y «Ver y adoptar» | `bancos.formatos-de-cheque.crear` / `.editar` |
| Chequera | **Ficha de la chequera → Formato**: la ventana de hoy crece (elegir formato, «Ajuste fino», hoja de prueba, «La prueba quedó alineada») | `bancos.chequeras.editar` |

Piezas (200 líneas por archivo, 120 por página): `EditorDeFormatoDeCheque.vue`, `LienzoDelFormato.vue`,
`MarcoDeCampo.vue`, `PanelDeMedidas.vue`, `CruzDeFlechas.vue`, `LeyendaDeCapas.vue`; composable
`usar-editor-de-formato.ts`; lógica pura con pruebas `movimiento-de-campos.ts` (píxeles a mm, redondeo, topes),
`limites-del-papel.ts`, `historial-de-edicion.ts`, `capas-del-formato.ts` (de qué capa sale cada hoja, quitar una hoja,
el ajuste a guardar con `ajustesDeFormato` contra la capa de abajo) y `teclas-del-editor.ts`.

### 13.8 API nueva o que cambia

| Ruta | Permiso | Qué |
|---|---|---|
| `GET /bancos/plantillas-de-cheque` | superacceso | Todas, con su última versión, si está activa y su uso (función de §13.3) |
| `POST /bancos/plantillas-de-cheque` `{ clave, nombre, descripcion, formato \| copiaDe }` | superacceso | Base nueva (versión 1) |
| `GET …/:clave/versiones` y `…/:clave/versiones/:numero` | superacceso | Historia y formato de una versión |
| `POST …/:clave/versiones` `{ basadaEn, nombre, descripcion, formato, motivo }` | superacceso | Publicar (409 si `basadaEn` no es la última) |
| `POST …/:clave/inactivar`, `/reactivar`, `/de-fabrica` `{ motivo }` | superacceso | Una versión más |
| `GET …/:clave/versiones/:numero/prueba` | superacceso | Hoja de prueba de una versión |
| `GET /bancos/formatos-de-cheque/plantillas` | `formatos-de-cheque.ver` | Cambia: última versión **activa** de cada base |
| `POST /bancos/formatos-de-cheque/:id/adoptar` `{ version }` | `formatos-de-cheque.editar` | §13.4 |
| `POST /bancos/formatos-de-cheque/:id/probado` | `formatos-de-cheque.editar` | Cambia: pide `{ huella }` |
| `GET /bancos/chequeras/:id/formato` | `chequeras.ver` | Nuevo: las tres capas, el resuelto, de qué capa sale cada hoja, huella, probado y por qué no |
| `PATCH /bancos/chequeras/:id/formato` | `chequeras.editar` | Gana `ajuste` (posiciones, §13.5) |
| `GET /bancos/chequeras/:id/prueba` | `chequeras.ver` y `formatos-de-cheque.ver` | Hoja de prueba con las tres capas |
| `POST /bancos/chequeras/:id/probado` `{ huella }` | `chequeras.editar` | §13.6 |
| `POST /bancos/chequeras/:id/adoptar` | `chequeras.editar` | Nuevo: chequera con plantilla directa pasa a la última versión activa (§13.5) |
| `GET /bancos/cheques/impresion` | `cheques.ver` | Los avisos ganan «por qué sin probar» y «versión nueva» |

«Superacceso» = `proteger({ soloSuperacceso: true })`, sin empresa activa (§13.3, S-4, P-13.13). Las rutas que reciben un
formato o un ajuste (publicar, crear, `PATCH` de formatos y de `…/chequeras/:id/formato`) llevan `bodyLimit` de 32 KB
(S-9; el de Fastify es 1 MiB). Todas las que cambian algo son `POST` o `PATCH` y caen en el CSRF global.

### 13.9 Permisos, auditoría y Excel

- **Permisos**: ninguno nuevo para soporte (§13.3: `GuardiaSuperacceso` y el candado de la base). En la cuenta, **ninguno nuevo**: adoptar
  y marcar probado van con `bancos.formatos-de-cheque.editar`; el ajuste fino y su prueba, con `bancos.chequeras.editar`
  (ya asigna el formato; su descripción pasa a «Inactivar, reactivar y asignar y ajustar el formato de impresión de las
  chequeras»). P-13.9 pregunta si el ajuste fino merece permiso propio.
- **Auditoría**: la base no se borra ni se cambia, solo crece; inactivar y reactivar son versiones con motivo y autor (ese
  es su rastro, que nunca se depura porque no vive en `core.auditoria`). En la cuenta, lo de §3.4 sigue igual (inactivar,
  reactivar y eliminar formatos, recurso `bancos.formatos-de-cheque`). **Nuevo**: «Quitar todo el ajuste» de una chequera
  y su vaciado al cambiar de base se auditan (recurso `bancos.chequeras`, acción de edición, `anterior` = el ajuste y la
  huella probada que tenía), porque borran un dato que costó calibrar. **Adoptar** una versión se audita (acción
  `adoptar`, §13.4). Quién confirmó cada prueba queda en `probado_por` (S-7). Mover campos no se audita: cada impresión
  guarda el formato resuelto y su huella.
- **Excel**: **no lleva** en ninguna de las tres capas (§0, P-14). El Excel de chequeras (importar y exportar) no gana
  columnas: una chequera importada nace sin ajuste fino y sin probar.

### 13.10 Migración y datos existentes

Dos migraciones `--custom`, **las siguientes libres** cuando IC-12 empiece (hoy la última de Bancos es la `0040`): una
de **core** (va antes, porque Bancos depende de core) que crea `core.transaccion_de_superacceso()` (S-3) con su `revoke
execute … from public` y su `grant` a `arrancar_app`, y una de **Bancos**:

1. Crea `plantillas_de_cheque` y `versiones_de_plantillas_de_cheque` con sus checks, RLS (candado de S-3) y el
   disparador de autoría (S-6); inserta las cuatro claves y
   su versión 1 (JSON y huella literales, generados de `plantillas.ts`).
2. `formatos_de_cheque`: agrega `version_de_base` (llena con `1`, luego `not null`), `huella_probada` y la llave foránea
   compuesta con su índice, `probado_por` y el check de tamaño de `ajustes`; quita `formatos_de_cheque_base_valida`; pone
   `probado_en = null` (la huella no se calcula en
   SQL igual que en Node; no hay clientes y en desarrollo no hay formatos: se vuelve a probar) y agrega
   `formatos_de_cheque_prueba_completa`.
3. `chequeras`: agrega `version_de_plantilla` (`1` donde hay `plantilla_de_cheque`), `ajuste_de_formato` (`'{}'`),
   `huella_probada`, `probado_por`, `probado_en`, la llave compuesta con su índice y los checks de §13.5; quita
   `chequeras_plantilla_valida` y reemplaza `chequeras_apertura_sin_formato`.
4. `impresiones_de_cheques`: agrega `huella` y `formato_probado` (nulos en las existentes).
5. Crea `bancos.uso_de_plantillas_de_cheque()` y `bancos.ajustes_que_dependen_del_formato(uuid)` (S-1) (`security
   definer`, `search_path` fijo, `revoke execute … from public`, `grant` a `arrancar_app`).

Sin permisos de cuenta que repartir. Las tablas son de `bancos`, no de `core`: `RESTRICCIONES_DE_PRIVILEGIOS` no aplica;
el «sin `update` ni `delete`» lo pone la RLS.

### 13.11 Pasos (un commit cada uno; servidor con `programador-backend`, cliente con `programador-frontend`)

Pueden empezar cuando el usuario responda §13.12 (`seguridad` ya revisó: §13.13). Conviene que **IC-11** (QA del flujo
actual) vaya antes de IC-17, para no mezclar sus hallazgos con el editor nuevo.

| Paso | Qué toca | Pruebas | Depende de |
|---|---|---|---|
| **IC-12** ✅ (servidor, datos) | Las dos migraciones de §13.10; `*.tablas.ts` de las dos tablas y las columnas nuevas; `politicasDeSoloAgregarPorSuperacceso()`; quitar `PLANTILLAS_EN_SQL`; las dos funciones de Bancos y la de core | Semilla = `semilla-de-plantillas.ts` (huella incluida); checks (clave inválida, versión 1 que no es `publicar`, motivo faltante desde la 2, `creada_por` nulo desde la 2, prueba incompleta sin `probado_por`, huella mal formada, JSON de más de 16 KB, plantilla sin versión, apertura con ajuste); llave compuesta (versión que no existe); RLS: un `insert` de un usuario de cuenta (aun con acceso total) lo rechaza la RLS y uno de superacceso pasa; `update` y `delete` rechazados; el disparador impone `creada_por` y `creada_en` aunque el `insert` traiga otros; las funciones no las ejecuta `public`; la de uso solo da conteos; la de ajustes no devuelve nada de otra cuenta y sí devuelve chequeras de otra empresa de la misma cuenta | Respuestas de §13.12 |
| **IC-13 (hecho 2026-12-02, §13.15)** (servidor, dominio) | `huella-del-formato.ts` (JCS, `v1:`); resolución en tres capas (versión → cuenta → chequera) con cada capa validada antes de mezclar y `fundir` sin prototipos; `esquemaDeAjustesDeCuenta` y `esquemaDeAjusteDeChequera`; ajustes huérfanos; límites del papel al guardar; decimal de las medidas | Huella estable (llaves en otro orden, `10` y `10.0`, ejemplos de la RFC 8785); gana la más específica hoja por hoja; la chequera no cambia papel, modo, `visible`, `preimpreso` ni prende un `null`; la cuenta pone en `null` un campo que la chequera ajustó (huérfano, no reaparece); la cuenta cambia el modo de la fecha con `fecha.dia` ajustado en la chequera (huérfano, no dañado); `__proto__` en un `jsonb` no cambia el prototipo; `CampoFueraDelPapel` solo al guardar; un formato viejo fuera del papel se sigue leyendo | IC-12 |
| **IC-14 ✅ (hecho 2026-12-02, §13.16)** (servidor, soporte) | Casos de uso y rutas de plantillas (crear, copiar, publicar con `basadaEn`, inactivar, reactivar, de fábrica, historia, prueba, uso) con `proteger({ soloSuperacceso: true })` sin empresa y transacción que fija `app.usuario_id`; `bodyLimit`; DTO para las cuentas sin autor ni uso | 403 para un usuario de cuenta con acceso total; funciona sin empresa activa; 409 por `basadaEn` viejo y por publicación simultánea; inactiva no se ofrece a la cuenta; «de fábrica» publica la semilla; uso por versión con dos cuentas; cuerpo de más de 32 KB rechazado; `GET …/formatos-de-cheque/plantillas` no trae `creada_por` | IC-13 |
| **IC-15** (servidor, cuenta y chequera) | Adoptar versión (solo la última activa de la misma clave; revisando las chequeras de **todas** las empresas de la cuenta con `ajustes_que_dependen_del_formato`; auditado con `adoptar`), `adoptar` de la chequera con plantilla directa, `probado` con huella y `probado_por` (formato y chequera), ajuste fino en `PATCH …/formato` (versión fijada por el servidor; vaciado al cambiar de base, auditado), `FormatoConAjustesFinos`, `GET …/chequeras/:id/formato` con huérfanos y su prueba, armador con tres capas y avisos nuevos, impresiones con `huella` y `formato_probado`, copiar el ajuste al crear chequera | Adoptar con un ajuste que ya no cabe (rechazo con la lista); **dos empresas de la misma cuenta**: el usuario de A adopta y un ajuste de una chequera de B que no cabe lo rechaza, con «y 1 chequera de otras empresas» y sin su serie; adoptar una versión inactiva o vieja (rechazo); la prueba del formato vale para chequeras sin ajuste y no para las que lo tienen; `PruebaDesactualizada`; deshacer un cambio recupera la prueba; otra cuenta (no encontrado); auditoría de adoptar y de quitar el ajuste; la impresión guarda la huella | IC-14 |
| **IC-16** ✅ (cliente, lógica pura) | `movimiento-de-campos.ts`, `limites-del-papel.ts`, `historial-de-edicion.ts`, `capas-del-formato.ts`, `teclas-del-editor.ts` | `*.prueba.ts` de cada uno: redondeo a 0.5, topes en el borde, `Mayús` = 5 mm, juntar pulsaciones, deshacer y rehacer, quitar una hoja vuelve a la capa de abajo, ajuste mínimo a guardar | IC-15 (contrato de la API) |
| **IC-15** ✅ (servidor, cuenta y chequera) | Adoptar versión (solo la última activa de la misma clave; revisando las chequeras de **todas** las empresas de la cuenta con `ajustes_que_dependen_del_formato`; auditado con `adoptar`), `adoptar` de la chequera con plantilla directa, `probado` con huella y `probado_por` (formato y chequera), ajuste fino en `PATCH …/formato` (versión fijada por el servidor; vaciado al cambiar de base, auditado), `FormatoConAjustesFinos`, `GET …/chequeras/:id/formato` con huérfanos y su prueba, armador con tres capas y avisos nuevos, impresiones con `huella` y `formato_probado`, copiar el ajuste al crear chequera | Adoptar con un ajuste que ya no cabe (rechazo con la lista); **dos empresas de la misma cuenta**: el usuario de A adopta y un ajuste de una chequera de B que no cabe lo rechaza, con «y 1 chequera de otras empresas» y sin su serie; adoptar una versión inactiva o vieja (rechazo); la prueba del formato vale para chequeras sin ajuste y no para las que lo tienen; `PruebaDesactualizada`; deshacer un cambio recupera la prueba; otra cuenta (no encontrado); auditoría de adoptar y de quitar el ajuste; la impresión guarda la huella | IC-14 |
| **IC-16** ✅ (cliente, lógica pura) | `movimiento-de-campos.ts`, `limites-del-papel.ts`, `historial-de-edicion.ts`, `capas-del-formato.ts`, `teclas-del-editor.ts` | `*.prueba.ts` de cada uno: redondeo a 0.5, topes en el borde, `Mayús` = 5 mm, juntar pulsaciones, deshacer y rehacer, quitar una hoja vuelve a la capa de abajo, ajuste mínimo a guardar | IC-15 (contrato de la API) |
| **IC-17 ✅ (hecho 2026-12-02, §13.18)** (cliente, editor) | `EditorDeFormatoDeCheque` y sus piezas en **Formatos de cheque**: arrastre, tirador de ancho, flechas, medidas, deshacer, capas y fantasma, teclado y `aria-live`, celular con la cruz de flechas, «Ver y adoptar» | Componentes (teclas, anuncio, cruz de flechas) | IC-16 e IC-11 |
| **IC-18 ✅ (hecho 2026-12-02, §13.17)** (cliente, soporte) | Soporte → Plantillas de cheque, sin empresa activa (lista, historia, uso, publicar con motivo y la advertencia de que lo leen todas las cuentas, inactivar, reactivar, de fábrica, prueba) | Lógica pura de la historia, si la hay | IC-17 |
| **IC-19 ✅ (hecho 2026-12-02, §13.19)** (cliente, chequera e impresión) | Ficha de la chequera → Formato con «Ajuste fino», prueba y «quedó alineada»; avisos nuevos en la vista previa | Lógica pura de los avisos | IC-17 |
| **IC-20** (QA) | De punta a punta en el navegador | Chrome, Edge y Firefox, escritorio y celular: soporte publica una versión y la cuenta la adopta (o se rechaza si no cabe), ajuste fino de una chequera con su prueba, prueba del formato que vale para otra chequera sin ajuste, aviso de por qué sin probar, arrastre, flechas, medida escrita, deshacer, topes del papel, solo teclado, lector de pantalla, cruz de flechas en el celular, modo oscuro, 403 de soporte para un rol de cuenta | IC-18 e IC-19 |

**IC-16 correcciones (2026-12-02)**: el arrastre suma al origen el recorrido ya redondeado a 0,5 mm; toda posición se redondea a un decimal; `xMin`/`yMin` = `max(0, −desplazamiento)` (el servidor no acepta posiciones negativas) y una posición negativa cuenta como fuera del papel.

**IC-16 hecho (2026-12-02)**: lógica pura en `cliente/src/modulos/bancos/composables/formatos-de-cheque/`, con su `*.prueba.ts`
cada una. Decisiones: (1) todo es inmutable: mover, ensanchar y escribir devuelven un formato nuevo (sirve al historial y a
`Esc`); el arrastre se calcula siempre desde el formato del inicio. (2) Los topes del papel cuentan el desplazamiento y se
ajustan a un decimal hacia dentro (`toparEn`); si el campo no cabe, manda el borde izquierdo o de arriba. (3) La segunda
línea de las letras (`montoEnLetras.segundaLinea`) se mueve y se revisa como un campo más y usa la letra del primer renglón.
(4) `ponerMedida` (medida escrita) redondea a un decimal y no topa; `camposFueraDelPapel` dice el campo y los lados, y se usa
al guardar; `camposEncimados` avisa y no bloquea, e ignora las leyendas preimpresas. (5) `historial-de-edicion.ts` es genérico
(`Historial<T>`): 50 pasos, pulsaciones del mismo campo con menos de 1 s entre una y otra se juntan (el reloj lo pasa quien
llama), un cambio igual al estado no es paso, vaciar deja el estado como punto de partida. (6) `capas-del-formato.ts` repite
en el cliente la resolución del servidor para dibujar: `fundir` sin prototipos, la fecha de la cuenta que cambia el modo
reemplaza a la de la base, y el ajuste de la chequera solo se aplica a hojas que existen y no son `null` (lo demás sale
como huérfano en `resolverFormato`). `ajusteDeChequeraAGuardar` deja solo posiciones (`desplazamiento`, y `xMm`, `yMm`,
`anchoMm`, `tamanoPt` de campos que existen; nunca `papel`, `letra`, `comprobante`, `visible`, `preimpreso`, `alineacion` ni el
modo de la fecha) y solo lo que difiere de la capa de abajo. (7) `teclas-del-editor.ts` traduce la tecla a una acción
(flechas 0,5 mm, `Mayús` 5 mm, `Alt`+←/→ ancho, `Ctrl`/`⌘`+`Z`, `Ctrl`+`Mayús`+`Z`, `Ctrl`+`Y`, `Esc`, `Enter`) y reconoce
los campos de texto para no robarles las teclas. Quedan constantes para la cruz del celular (`ESPERA_DE_REPETICION_MS`,
`INTERVALO_DE_REPETICION_MS`, `pasoDeLaCruz`). Nota: IC-12 a IC-15 (servidor) no estaban en esta rama; los tipos de la
API de las tres capas se toman de lo diseñado y se ajustan en IC-17 si el contrato cambia.

### 13.12 Preguntas para el usuario (con recomendación)

| # | Pregunta | Recomendación |
|---|---|---|
| P-13.1 | Cuando soporte mueve un dato de la base, ¿se mueve solo en todas las cuentas (B), cada cuenta lo adopta con un clic (A), o se mueve solo en las que nunca probaron su formato (C)? | **A**: un formato calibrado no debe moverse sin que nadie lo vea; adoptar es un clic y pide volver a probar |
| P-13.2 | El ajuste fino, ¿por chequera, por cuenta bancaria o por las dos? | **Por chequera**, copiándolo a la chequera nueva de la misma cuenta: cubre los dos casos con una sola capa |
| P-13.3 | ¿Qué puede cambiar el ajuste fino? | **Solo posiciones** (desplazamiento; x, y, ancho y letra de cada campo); lo demás es otro formato |
| P-13.4 | ¿Se permite ajuste fino sobre una plantilla directa (sin formato de la cuenta)? | **Sí** (y con eso esa chequera también puede quedar probada) |
| P-13.5 | Precisión de la medida escrita | **0.1 mm** al escribir; flechas y arrastre de 0.5 mm (5 mm con `Mayús` o con el interruptor del celular) |
| P-13.6 | ¿Soporte ve qué cuentas usan cada base o solo cuántas? | **Solo cuántas** (cuentas, formatos, chequeras y cuántos probados): no hace falta abrir datos de las cuentas |
| P-13.7 | ¿Candado en la base de datos para que solo el superacceso publique versiones? | **Resuelta por `seguridad`** (S-3): sí, con `core.transaccion_de_superacceso()` en la política de `insert`. No se le pregunta al usuario |
| P-13.8 | Con el editor nuevo, ¿el formato sin probar sigue **solo advirtiendo** (P-5) o pide confirmar antes de imprimir? | **Pedir confirmar** («Imprimir de todos modos») en la primera impresión de un lote con formato sin probar; sigue sin bloquear |
| P-13.9 | ¿El ajuste fino de la chequera lleva permiso propio (`bancos.chequeras.ajustar-formato`)? | **No**: va con `bancos.chequeras.editar`, que ya asigna el formato |
| P-13.10 | Al crear una chequera, ¿se copia también la prueba de la anterior? | **No**: se copia el ajuste, pero queda sin probar (un lote nuevo puede venir corrido) |
| P-13.11 | (S-1) Cuando se cambia el formato de la cuenta, ¿se revisan los ajustes finos de las chequeras de **todas** las empresas de la cuenta (con una función de solo lectura que no muestra sus series), o se prohíbe el ajuste fino cuando el formato lo usan varias empresas? | **Revisar todas** con la función (§13.4): el formato es de la cuenta justamente para compartirlo entre empresas |
| P-13.12 | (S-11) ¿Soporte necesita **retirar con urgencia** una versión defectuosa que ya se adoptó? | **Sí, con confirmación y sin bloquear**: «retirar» la versión hace que imprimir con ella pida confirmar, con el mensaje de soporte y «Adopte la versión N»; no bloquea porque un formato que la cuenta ya probó sobre esa versión sale bien. Si dice que sí, IC-12 suma una tabla de solo agregar `bancos.retiros_de_versiones_de_cheque (clave, numero, motivo, creado_en, creado_por)` con el mismo candado y la misma autoría impuesta, y el aviso se calcula al leer |
| P-13.13 | (S-4) Soporte → Plantillas de cheque, ¿funciona sin entrar a una empresa (como Cuentas y Apariencia) o soporte entra a una empresa con Bancos? | **Sin empresa**: es una tarea de la instalación, no deja entradas en la bitácora de superacceso que no son de ninguna empresa y no exige que haya una empresa con Bancos |
| P-13.14 | (S-7) ¿Se guarda quién confirmó la prueba de alineación (`probado_por`) y quién adoptó cada versión (auditoría)? | **Sí** (ya está en el diseño): es barato y, si un banco rechaza un cheque mal impreso, dice quién afirmó que el formato estaba alineado |

### 13.13 Revisión de seguridad (2026-11-29) y dónde quedó

Revisó el agente `seguridad` contra el código de este worktree (`guardias.ts`, `columnas.ts`, `resolucion-de-formato.ts`,
`esquema-de-formato.ts`, `chequeras.tablas.ts`, `formatos-de-cheque.tablas.ts`, `asignar-formato-a-la-chequera.ts`,
`variables-de-seguridad.ts`). Veredicto: conforme en lo esencial; apoya la opción A de P-13.1 (con la B, un error de
soporte o una cuenta de soporte robada descuadra a la vez los cheques de todas las cuentas).

| # | Gravedad | Hallazgo | Decisión | Dónde |
|---|---|---|---|---|
| S-1 | Media | Un cambio en la capa de la cuenta no ve las chequeras de las otras empresas (RLS por empresa) | **Aceptado**, alternativa (a): función `bancos.ajustes_que_dependen_del_formato`; el rechazo no muestra series de otras empresas. Se descarta la (b) (prohibir el ajuste fino si el formato lo usan varias empresas) porque quita lo que justifica que el formato sea de la cuenta; P-13.11 | §13.4, §13.10, IC-12, IC-15 |
| S-2 | Media | La chequera puede volver a prender lo que la cuenta apagó, o romper el modo de la fecha | **Aceptado**: la chequera solo toca hojas que existen y no son `null`; ajustes huérfanos informados; cada capa validada antes de mezclar | §13.2, §13.5, IC-13 |
| S-3 | Media | Cualquier transacción de `arrancar_app` puede agregar a la base de la instalación | **Aceptado** (decide P-13.7): `core.transaccion_de_superacceso()` en la política de `insert`; se descarta la variable `app.superacceso` del primer borrador | §13.3, §13.10, IC-12 |
| S-4 | Baja | Hay que nombrar el guardia de las rutas de soporte | **Aceptado en parte**: `proteger({ soloSuperacceso: true })` sin empresa, como Cuentas y Apariencia. **Se rechaza** mantener además los tres permisos `soloSuperacceso`: con `permiso`, `proteger` exige empresa y módulo; un permiso que solo puede tener el superacceso no suma una capa, y la segunda capa ya es el candado de S-3. Si el usuario elige entrar a una empresa (P-13.13), vuelven los permisos con `GuardiaSuperacceso` | §13.3, §13.8, IC-14 |
| S-5 | Baja | El cliente podría adoptar o fijar una versión inactiva o vieja | **Aceptado**: solo la última activa de la misma clave; en la chequera con plantilla directa la versión la fija el servidor; `POST …/chequeras/:id/adoptar` nuevo | §13.4, §13.5, §13.8 |
| S-6 | Baja | La autoría de las versiones la escribe la app | **Aceptado**: disparador `before insert` que impone `creada_por` y `creada_en`; check `numero = 1 or creada_por is not null` | §13.3 |
| S-7 | Baja | No queda quién adopta ni quién confirma la prueba | **Aceptado**: `probado_por` en formato y chequera; adoptar se audita con la acción nueva `adoptar`; P-13.14 | §13.4, §13.5, §13.9 |
| S-8 | Baja | La huella necesita un JSON canónico normado | **Aceptado**: RFC 8785 (JCS) sobre la salida de Zod, prefijo `v1:` | §13.2 |
| S-9 | Baja | Guardar lo validado, mezclar sin prototipos y limitar tamaño | **Aceptado**: salida del parse, `fundir` sobre `Object.create(null)` saltando `__proto__`, `constructor` y `prototype`, `bodyLimit` de 32 KB, checks de 16 KB | §13.2, §13.3, §13.4, §13.5, §13.8 |
| S-10 | Baja | El `motivo` de soporte lo leen todas las cuentas | **Aceptado**: advertencia al publicar, DTO sin autor ni uso, sin `v-html` | §13.6, IC-14, IC-18 |
| S-11 | Info | Soporte no puede frenar una versión defectuosa ya adoptada | Pregunta de producto: P-13.12 | §13.12 |

Comprobado por `seguridad` y sin hallazgo: las llaves foráneas compuestas no pasan por la RLS pero las versiones se leen
igual para todos; la asignación de formato a la chequera sigue buscando el formato con la RLS de la cuenta; CSRF (todo lo
que cambia es `POST` o `PATCH`); la función de uso (solo conteos, solo soporte); el esquema estricto sin texto libre ni
listas; P-13.8 (pedir confirmación; lo «dañado» sigue bloqueando).

### 13.13 Respuestas del usuario (2026-11-29)

P-13.1 = A (cada formato queda fijo en su versión de la base; la nueva se adopta con un clic y obliga a volver a probar). P-13.2 =
por chequera, copiado a la chequera nueva de la misma cuenta bancaria. Todas las demás (P-13.3 a P-13.6 y P-13.8 a P-13.14) = la
recomendación de §13.12; P-13.7 ya la resolvió seguridad (S-3).

### 13.14 IC-12 hecho (2026-12-02): decisiones y pendientes

Migraciones `core/0039_transaccion_de_superacceso` y `bancos/0043_plantillas_de_cheque_en_capas` (las siguientes libres en la rama:
la última de Bancos era la `0042`). Se generó con `bd:generar` (para que el snapshot lleve las tablas) y se completó a mano con la
semilla, los disparadores, los `update` de lo existente y las funciones.

- **P-13.12 = sí**: tabla `bancos.retiros_de_versiones_de_cheque (id, clave, numero, motivo, creado_en, creado_por)`, llave
  compuesta a la versión, solo agregar por superacceso, autoría impuesta por disparador. Se agregó `id` como llave (un retiro puede repetirse).
- El check del motivo se escribió con `coalesce(..., false)`: con un `motivo` nulo el `char_length` da nulo y el check del diseño
  lo habría dejado pasar.
- `bancos.ajustes_que_dependen_del_formato(uuid)` devuelve **cero filas** (no un `null`) si el formato no es de la cuenta de la
  transacción: una función de tabla no puede devolver `null`, y IC-15 ya busca el formato con la RLS antes de llamarla.
- `bancos.uso_de_plantillas_de_cheque()` cuenta como «probado» el que tiene `huella_probada`; si esa huella sigue siendo la del
  formato resuelto solo lo sabe el servidor (IC-14 puede afinarlo). Las chequeras cuentan por su plantilla directa o por la versión de su formato.
- `huella-del-formato.ts` (JCS, `v1:`) se programó mínima en este paso porque la semilla y su prueba la necesitan; IC-13 la
  completa (ejemplos de la RFC 8785).
- **Puentes que IC-15 debe quitar**: `mapeadorDeFormatoDeCheque.aFila` fija `version_de_base = 1` y, si el formato está probado,
  guarda `huella_probada` provisional (`v1:` + 64 ceros) y `probado_por` del contexto (conserva el que ya había);
  `mapeadorDeChequera.aFila` fija `version_de_plantilla = 1` con plantilla. Mientras tanto «probado» sigue saliendo de `probado_en`.
- `ClaveDePlantilla` es `string`; los esquemas HTTP siguen con `z.enum` de las cuatro claves de la semilla hasta IC-14 e IC-15,
  que leerán las bases de la tabla.
- Bancos no clasifica privilegios en `RESTRICCIONES_DE_PRIVILEGIOS`, así que las tres tablas no se clasificaron ahí; el «sin
  `update` ni `delete`» lo pone la RLS (la prueba lo comprueba: 0 filas afectadas).


### 13.15 IC-13 hecho (2026-12-02): decisiones y pendientes

Solo servidor, lógica pura, sin migración. Archivos nuevos en `bancos`: `aplicacion/formatos-de-cheque/` (`fundir-sin-prototipos.ts`,
`esquema-de-ajustes.ts`, `resolucion-en-capas.ts`), `dominio/formatos-de-cheque/limites-del-papel.ts` y
`dominio/errores-de-formatos-de-cheque.ts` (`CampoFueraDelPapel`).

- `resolverEnCapas({ base, ajustesDeCuenta, ajusteDeChequera })` valida cada capa con su esquema estricto, mezcla y valida el
  resultado; devuelve `formato` (el que se imprime y da la huella), `formatoDeLaCuenta` (base + cuenta, para la huella
  probada del formato) y `huerfanos` (`talonConcepto.xMm`). `resolverFormato(clave, ajustes)` sigue como envoltorio
  (IC-15 lo cambia por la versión guardada).
- `fundir` y la aplicación del ajuste fino trabajan sobre `Object.create(null)` y saltan `__proto__`, `constructor` y `prototype`.
  Un `__proto__` en un `jsonb` ya no pasa ni siquiera la validación estricta de la capa.
- Decimal de las medidas (P-13.5): se exige solo **al guardar** con `exigirUnDecimal`
  (`exigir-un-decimal.ts`, lo llaman Crear y Actualizar). Ningún esquema usa `multipleOf`: al leer, un formato viejo con
  dos decimales (el editor de hoy usa `paso="any"`) no queda «dañado» y se imprime tal cual.
- Límites del papel: `exigirQueCabeEnElPapel`, con la altura `tamanoPt × 0.3528 × 1.2` y el desplazamiento; solo campos
  visibles. Se llama al guardar en `CrearFormatoDeCheque` y `ActualizarFormatoDeCheque`; nunca al leer.
- Pruebas: huella con los ejemplos de la RFC 8785, capas, huérfanos, `__proto__` y límites.
- Corrección tras la revisión: la segunda línea del monto en letras (`montoEnLetras.segundaLinea`, caja propia) también se revisa
  contra el papel cuando las letras son visibles (usa el tamaño de `montoEnLetras`). Pruebas de caso de uso y de API: crear y
  actualizar responden 400 `campo_fuera_del_papel` con la lista de campos y no guardan; un formato viejo fuera del papel (cambiado
  directo en la base) se lee, se lista y arma su prueba sin quedar dañado.

- Corrección tras la segunda revisión: `resolverEnCapas` ya no exige el decimal (antes `multipleOf(0.1)` dejaba dañado un formato
  guardado con `30.25`). Pruebas: lectura de 30.25 sin daño, impresión y rechazo al guardar (unitaria, caso de uso y API).

Pendientes: el editor del cliente debe cambiar su paso a 0.1 (P-13.5); mientras tanto, guardar 30.25 responde 400
`formato_de_cheque_invalido` con «un decimal». IC-15 debe llamar `exigirQueCabeEnElPapel` también sobre las chequeras de otras empresas (adoptar, editar ajustes) y
al guardar el ajuste fino; en la cuenta, un ajuste de `talon*` o `segundaLinea` que estaba en `null` en la base debe traer la
hoja completa (si trae solo una parte, falla la validación final: lo más conservador).

### 13.16 IC-14 hecho (2026-12-02): decisiones y pendientes

Solo servidor, sin migración. Rutas en `/bancos/plantillas-de-cheque` (`http/plantillas-de-cheque.*`), casos de uso en
`aplicacion/casos-uso/plantillas-de-cheque/`, repositorio `RepositorioDePlantillasDeChequeDrizzle` y composición `composicion/plantillas-de-cheque.ts`.

- **Guardia y transacción**: `proteger({ soloSuperacceso: true })` sin empresa (S-4). La transacción la abre la misma `UnidadDeTrabajo` con
  `operadorDeSoporteDe(solicitud)` (`core/compartido/http/operador-de-la-solicitud.ts`): `empresaId` y `cuentaId` vacíos y solo `app.usuario_id`
  con valor, que es lo que usan el candado de la base y la autoría. Cada caso de uso repite `exigirSoporte(operador)` (segunda defensa; la
  tercera es `core.transaccion_de_superacceso()`). No hizo falta tocar `variables-de-seguridad.ts` (el de las pruebas ya fija solo el usuario).
- **Respuestas**: crear y publicar responden 201 con la versión (formato incluido); inactivar, reactivar y «de fábrica» responden 200 con la versión nueva.
  409 `version_de_plantilla_desactualizada` por `basadaEn` viejo y por publicación simultánea (la llave primaria `(clave, numero)` lo decide; el
  repositorio traduce el `23505` con `violoLaUnicidadDe`). 409 `plantilla_de_cheque_ya_existe` por clave repetida.
- **Formato**: lo que soporte envía pasa por `formatoPublicable` (esquema estricto, se guarda la salida del parse, medidas con un decimal y
  campos dentro del papel). Copiar toma el formato de la última versión de la otra base sin volver a revisarlo. «De fábrica» publica nombre,
  descripción y formato de la semilla sin revisar el decimal (es lo que sembró la migración).
- **Decisiones conservadoras** (el diseño no las fijaba): publicar o «de fábrica» sobre una base **inactiva** se rechaza
  (`plantilla_de_cheque_inactiva`: primero se reactiva, para que publicar no reactive en silencio); inactivar una inactiva o reactivar una activa
  se rechaza (`plantilla_de_cheque_sin_cambio_de_estado`, 422); «de fábrica» solo existe para las cuatro claves de la semilla (422).
  `motivo` obligatorio en publicar, inactivar, reactivar y «de fábrica»; el nombre (80), la descripción (300) y el motivo (300) se revisan también en el dominio.
- **Lo que ve soporte**: lista con la última versión de cada base (sin formato) y su uso; historia por clave (sin formato, con el uso de cada versión);
  versión con formato y uso (solo conteos, de la función `uso_de_plantillas_de_cheque`); `creadaPor` es el id del usuario de soporte.
- **Lo que ve la cuenta** (`GET …/formatos-de-cheque/plantillas` y `…/plantillas/:clave/prueba`): la última versión de cada base **si está activa**, con
  `clave, version, nombre, descripcion, formato, huella, motivo` (el motivo lo leen todas las cuentas, S-10); nunca autor, fecha ni uso. El orden es
  por clave (antes era el de la semilla). La clave de la ruta de prueba ya no es una lista cerrada: una clave bien escrita que no existe o está inactiva da 404.
- **Hoja de prueba de soporte** (`…/versiones/:numero/prueba`): sin empresa no hay zona horaria ni lugar configurados, así que usa la fecha de
  hoy en `America/Guatemala` y el lugar «Guatemala». Funciona también para versiones inactivas o viejas. La armadura común quedó en `armarHojaDePrueba`.
- **Pruebas que tocan la instalación**: las tablas de la instalación no se truncan entre archivos, así que las pruebas de API borran, como dueño, lo que
  crean (bases `ic14_*` y toda versión sobre la 1 de las bases de fábrica) antes y después.

Pendientes:
- **Retirar una versión** (P-13.12): la tabla `retiros_de_versiones_de_cheque` existe desde IC-12, pero IC-14 no trae su ruta (la fila del paso no la
  nombra). Falta `POST …/:clave/versiones/:numero/retirar { motivo }` y el aviso al imprimir; propuesta: sumarlos a IC-15, que ya cambia los avisos de impresión.
- Los esquemas de formatos y chequeras siguen con `z.enum` de las cuatro claves de la semilla (IC-15): una base creada por soporte aún no se puede
  elegir en un formato. Ahí también se quitan los puentes de IC-12.
- `creadaPor` sale como id: si IC-18 necesita mostrar el nombre del autor de cada versión, hace falta una lectura de usuarios de core (puerto) en el módulo.
- Publicar no revisa que el nuevo formato siga «cabiendo» en los formatos de las cuentas que ya usan versiones anteriores: no aplica (cada formato queda fijo en su
  versión, P-13.1 = A); la revisión se hace al adoptar (IC-15).

### 13.17 IC-15 hecho (2026-12-08): decisiones y pendientes

- No hizo falta migración: IC-12 ya había creado columnas y función. Se quitaron los puentes de IC-12 y los `z.enum` de claves (ahora regex; una base inexistente da 404).
- Adoptar (formato de la cuenta y chequera con base directa) solo admite la última versión activa; la misma versión da `VersionYaAdoptada` y una retirada, `PlantillaNoDisponible`. Se audita con `adoptar` y queda sin probar. Revisa las chequeras de todas las empresas de la cuenta con `bancos.ajustes_que_dependen_del_formato`; el rechazo lista las series propias y cuenta «y N chequeras de otras empresas» sin series.
- «Probado» es comparar la huella actual con la guardada (formato de la cuenta o de la chequera, con `probado_por`); `probado` recibe la huella de la hoja impresa y responde 409 `PruebaDesactualizada` si ya no coincide. Cambiar ajustes no borra la prueba: deshacer la recupera. La prueba del formato no vale para chequeras con ajuste fino.
- La versión de la base de una chequera con base directa la fija el servidor. Cambiar de formato dentro de la misma base conserva el ajuste (rechaza si no cabe); cambiar de base lo vacía, borra su prueba y lo audita como `quitar`. Un ajuste huérfano se rechaza al guardar y, ya guardado, se informa sin fallar.
- Las impresiones guardan `huella` y `formato_probado`; el armador usa las tres capas y avisa de versión nueva, base retirada y huérfanos.
- Corrección de la revisión: el cliente ahora manda `{ huella }` (la de la hoja de prueba) en `marcarProbado`; sin eso «La prueba quedó alineada» daba 400.
- Pendientes: no hay «retirar versión» (P-13.12); no se revisan las chequeras al inactivar un formato.
### 13.17 IC-18 hecho (2026-12-02): decisiones y pendientes

Solo cliente, sin migración. Páginas en `modulos/bancos/paginas` (`PlantillasDeChequeSoporte`, `HistoriaDePlantillaDeCheque`, `PruebaDeVersionDePlantilla`),
componentes en `componentes/plantillas-de-cheque/`, composables y lógica pura en `composables/plantillas-de-cheque/` (`historia-de-plantillas.ts`,
`edicion-de-version.ts`, con pruebas), servicio `plantillas-de-cheque.api.ts` y rutas en `soporte-del-modulo.ts`.

- **Menú y rutas**: la entrada «Plantillas de cheque» está en el grupo Soporte del core (no depende de los módulos de una cuenta) y apunta a
  `/plataforma/plantillas-de-cheque`; las rutas viven en Bancos con `soloSuperacceso` y `requiereEmpresa: false`. Sin permisos de cuenta (S-4).
- **Lista**: tarjetas por nombre con versión, estado, quién la usa (cuentas, formatos, chequeras) y cuántos ya están probados; «Volver a la de fábrica» solo en
  las cuatro claves de la semilla (`CLAVES_DE_PLANTILLA`).
- **Uso de la base (corrección de la revisión)**: la lista y las confirmaciones de estado muestran el uso de la base entera (suma de todas sus versiones: servidor `usoDeLaBase`, cliente `usoDeLaBase`), no el de la última, porque cada formato queda fijo en su versión (P-13.1=A). Una cuenta con formatos en dos versiones se cuenta en cada una (puede sobrar en «cuentas»; es lo conservador). La historia sigue mostrando el uso por versión.
- **Publicar**: se abre con las medidas de la vigente (editor existente, extraído a `CamposDeMedidasDelFormato`), muestra el número que se publicará, que las
  cuentas no cambian solas y cuántas usan la versión actual. El motivo (300, con contador) lleva la advertencia de S-10; se muestra como texto (sin `v-html`).
  Si el servidor rechaza las medidas, las lista; 409 por `basadaEn` viejo sale como aviso del servidor.
- **Estados**: inactivar, reactivar y «de fábrica» piden motivo en una ventana con resumen de lo que pasa con quienes la usan. Publicar solo se ofrece si la vigente está activa.
- **Base nueva**: clave, nombre, descripción y «copiar las medidas de» (obligatorio); luego se abre su historia para ajustar. Se eligió copiar siempre (en vez de armar desde cero) por ser lo más conservador.
- **Hoja de prueba por versión**: reutiliza `usarPruebaDeAlineacion` con `version`; no marca nada como probado.

Pendientes:
- La historia muestra la fecha, no quién publicó: `creadaPor` es solo un id y no hay lectura de nombres de usuarios de core (puerto) en Bancos.
- «Volver a la de fábrica» se decide en el cliente por las cuatro claves de la semilla; lo ideal es que el DTO traiga un indicador y el cliente no lo adivine.
- No se ofrece retirar una versión (P-13.12): su ruta no existe todavía (pendiente de IC-15).
- (Resuelto en la unión con IC-17) `CamposDeMedidasDelFormato` ahora trae el editor visual: la publicación de Soporte lo usa con `capa="base"` y el formato de la cuenta con `capa="cuenta"`, `deAbajo` de la plantilla y `soloLectura` cuando el formato está en una versión vieja.
- Sin prueba de componentes; la verificación en navegador queda para IC-20.

### 13.18 IC-17 hecho (2026-12-02): decisiones y pendientes

- **Corrección de la revisión (2026-12-08).** `CamposDeFormatoDeCheque` pasaba al editor un `computed` de solo lectura como `v-model`: nada de lo que el editor movía llegaba a `edicion.formato`. Ahora usa `formatoEditable(edicion)` (`composables/formatos-de-cheque/formato-editable.ts`), un `computed` con `get` y `set`, con prueba que falla sin el arreglo. Pendiente: pruebas de componentes con DOM siguen para la QA.

El editor visual quedó en **Administración → Formatos de cheque** (capa de la cuenta). `EditorDeFormatoDeCheque` ya acepta `capa` (`'base' | 'cuenta' | 'chequera'`), la capa de abajo (`deAbajo`) y `soloLectura`, para que IC-18 (soporte, base) e IC-19 (chequera) lo reutilicen.

- **Piezas** (`cliente/src/modulos/bancos/`): `EditorDeFormatoDeCheque`, `LienzoDelFormato` (papel a escala, reglas en mm, cuadrícula de 5 mm que se apaga, zoom «Ajustar al ancho», 100 % y 200 %), `MarcoDeCampo`, `ReglaDelLienzo`, `PanelDeMedidas` con `MedidaDelPanel`, `CruzDeFlechas`, `LeyendaDeCapas`, `VentanaDeAdopcion`. Se retiraron `EditorDeCampo` y `EsquemaDelFormato` (el editor los reemplaza). Lógica sin Vue con pruebas: `lugares-del-editor`, `geometria-del-editor` (cajas, fantasmas, capa de cada lugar), `cambios-entre-formatos`, `adopcion-de-version`, `repeticion-de-pulsacion`, `textos-del-editor`. Con estado: `EditorDeFormato` (`usar-editor-de-formato.ts`), `HistorialDelFormato` y `ArrastreDeCampo`, que son clases porque ESLint limita cada función a 25 líneas.
- **Un solo historial.** El editor guarda copias del formato; lo que otras partes del formulario cambian en el lugar (papel, calibración, modo de la fecha, comprobante) se detecta y entra como un paso más. Un arrastre completo es un paso; las flechas y las medidas escritas sobre el mismo campo, con menos de 1 s entre una y otra, se juntan.
- **Teclado.** Las teclas del campo solo actúan con el foco en un marco (no roban las flechas al selector ni a los campos de texto); `Ctrl+Z`, `Ctrl+Mayús+Z` y `Ctrl+Y` actúan en todo el editor salvo en los campos de texto. `Enter` en un marco lleva al panel; `Esc` en el panel vuelve al marco y **no** cierra la ventana; `Esc` durante un arrastre lo cancela; `Esc` en un marco sin arrastre cierra la ventana (con la confirmación de cambios). `Enter` dentro de una medida ya no envía el formulario.
- **Lector de pantalla.** Región `aria-live="polite"` con la posición tras cada movimiento; cada repetición se anuncia aunque el texto sea igual (un carácter de ancho cero que alterna) y al topar dice «en el límite del papel». Cada marco es un botón con su nombre, su capa y si se sale del papel.
- **Cerrar con cambios** pide confirmar («Descartar los cambios»); el historial se vacía al guardar o cerrar (el editor se vuelve a crear con la ventana y con cada cambio de plantilla).
- **Celular** (menos de 640 px): no se arrastra con el dedo (un toque elige), aparece la cruz de flechas (botones de 48 px; mantener apretado repite a los 400 ms y luego cada 150 ms; interruptor «Pasos de 5 mm») y un selector del campo que sirve también para activar los opcionales del talón.
- **Ver y adoptar.** La tarjeta del formato muestra la insignia «Versión nueva» y el botón «Ver y adoptar la versión N». La ventana pone los **mismos ajustes de la cuenta sobre la versión nueva** y muestra: el papel con lo punteado donde está hoy cada campo que se mueve, la lista de lo que cambia («Beneficiario: pasa de 25 a 27 mm desde la izquierda»), lo que dijo soporte (como texto, nunca como HTML: S-10), los campos que quedarían fuera del papel, y que adoptar deja el formato y las chequeras que lo ajustan **sin probar**. Si el servidor rechaza (`ajustes_no_caben_en_la_version`, etc.) el mensaje se queda en la ventana con cómo seguir.
- **Formato en una versión vieja (decisión conservadora).** El cliente solo conoce la última versión de la base (`GET …/plantillas`): no puede calcular los ajustes de un formato fijado a una versión anterior ni dibujar sus fantasmas. Mientras `versionNueva` no sea `null`, el formato se abre **solo para ver** (papel sin arrastre, sin selector de plantilla ni medidas), con el aviso y el botón «Ver y adoptar»; el nombre sí se puede cambiar y se guardan los ajustes que ya tenía, tal cual. Lo mismo si su plantilla ya no se ofrece.
- **Orden del selector de campo.** Va en el orden del papel (fecha, beneficiario y montos, leyendas, talón), el mismo del `Tab`, y no alfabético: son lugares de un cheque, no registros.
- **Contrato de la API que el cliente ya usa:** `versionDeBase`, `probado` y `versionNueva` en cada formato, `version` en cada plantilla y `POST …/:id/adoptar`.
- **Pruebas:** 205 en `composables/formatos-de-cheque` (87 nuevas) y 731 en el módulo Bancos. No hay infraestructura de pruebas de componentes con DOM, así que lo visual (arrastre, foco, celular) queda para la QA en navegador (`pruebas-qa`).
- **Pendientes:** (1) editar un formato fijado a una versión vieja necesita que el servidor mande también el formato de **su** versión de la base (por ejemplo `base` en `GET …/formatos-de-cheque/:id`); con eso se desbloquea el editor y los fantasmas salen de la versión correcta. (2) `ClaveDePlantilla` sigue siendo la lista de cuatro claves: cuando IC-18 permita crear bases nuevas debe volverse un texto. (3) La capa `chequera` (IC-19) debe pasarle al editor la capa de cada lugar ya resuelta (hoy distingue solo la base y la capa que se edita). (4) Falta la QA en navegador. (5) `cajasDelFormato` (esquema antiguo) quedó sin uso en pantalla, solo con su prueba.

### 13.19 IC-19 hecho (2026-12-02): decisiones y pendientes

- **Dónde**: la ventana «Formato de impresión» de la chequera (tarjeta de la chequera, en la lista y en la ficha de la cuenta) crece: elegir formato, `SeccionDeAjusteFino`, `SeccionDePruebaDeChequera`. La ficha de cheques de la chequera no cambia.
- **Ajuste fino sin el editor visual**: IC-17 (el editor) no estaba hecho, así que el ajuste fino es un panel simple, sin arrastre: cuatro flechas de 44 px que mueven **toda la hoja** 0,5 mm (5 mm con «Pasos de 5 mm»), con anuncio para lector de pantalla, y «Mover un solo dato» (selector ordenado por nombre; izquierda, arriba, ancho y letra con el valor del formato al lado y de qué capa sale). Cuando exista el editor, `SeccionDeAjusteFino` se reemplaza por él sin tocar el resto.
- Lo que se guarda lo calcula `ajuste-fino.ts` con `ajusteDeChequeraAGuardar` (IC-16): solo posiciones que difieren de la capa de abajo. Si no se tocó nada **no se manda `ajuste`** (el servidor conserva el que tenía); un valor igual al de abajo se quita. Medidas vacías o fuera del papel frenan el guardado con un mensaje que dice cómo corregir. «Quitar todo el ajuste» vuelve a la capa de abajo. Los ajustes huérfanos se informan y se quitan al guardar.
- Solo se ajusta el formato que la chequera ya tiene guardado: si cambió el selector, la ventana pide guardar primero. Al guardar un ajuste la ventana **queda abierta** con la prueba recargada, para imprimirla enseguida. Si cambiar de base vació el ajuste, el aviso lo dice.
- **Prueba**: «Imprimir la hoja de prueba» abre `bancos.formatos-de-cheque.prueba?chequera=<id>` (con `GET …/chequeras/:id/prueba`); allí «La prueba quedó alineada» manda la huella a `POST …/chequeras/:id/probado` (permiso `bancos.chequeras.editar`; un 409 `PruebaDesactualizada` se muestra, recarga la prueba con la huella nueva y deja «Imprimir prueba» como paso pendiente). La ventana dice si está probada o por qué no (`motivoSinProbar`) y no ofrece imprimir con cambios sin guardar.
- **Vista previa de impresión**: `avisos-de-impresion.ts` ordena los avisos del servidor (primero «sin probar», luego los de la base de soporte, luego el resto, sin repetir) y `AvisosDeLaImpresion` los muestra con icono y texto (no solo color), solo como texto, con un enlace a las chequeras para hacer la prueba. Con formato sin probar, la primera impresión del lote (situación «por registrar») pide confirmar con «Imprimir de todos modos» (`hayQueConfirmarAntesDeImprimir`, P-13.8); no bloquea.
- Pruebas nuevas: `ajuste-fino.prueba.ts` y `avisos-de-impresion.prueba.ts`.
- Pendientes: **adoptar la versión nueva** de una chequera con base directa (`POST …/chequeras/:id/adoptar`) no tiene botón todavía (va con «Ver y adoptar» de IC-17); el enlace de los avisos va a la lista de chequeras y no a la chequera exacta porque la vista de impresión no trae `chequeraId` (el aviso lo detecta por su texto: si el servidor cambia las frases, hay que cambiar `avisos-de-impresion.ts`; conviene que el servidor mande un código); sin deshacer/rehacer en el ajuste (lo trae IC-17).
- **Unión con IC-17 e IC-18 (2026-12-08):** el editor visual vive dentro de `CamposDeMedidasDelFormato` (con `capa`, `deAbajo` y `soloLectura`), que usan el formato de la cuenta y la publicación de Soporte (`capa="base"`). `usarPruebaDeAlineacion` acepta formato, chequera, plantilla de fábrica y versión de una base (soporte, sin confirmar); confirmar por huella y el 409 de prueba vencida valen para formato y chequera.
