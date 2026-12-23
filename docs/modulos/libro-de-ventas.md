# Módulo `libro-de-ventas` — se muestra como **Libro de ventas**

Estado: **en programación** (LV-1 y LV-2 hechos en el servidor el 2026-11-23; LV-3 en el servidor el 2026-11-25 y sus pantallas, LV-3c, el 2026-11-29). El diseño aprobado y sus pasos están en
`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md`; este documento resume lo que ya existe.

## Propósito

Ventas, retenciones recibidas y libro de ventas de la empresa, de cualquier rubro y régimen.

**Es de este módulo:** los conceptos de ingreso, los datos fiscales del cliente, los documentos emitidos con sus líneas
(LV-2) y, en los pasos siguientes del diseño, la bandeja de DTE emitidos, las retenciones recibidas con sus constancias,
el libro del período y los datos para el SAT-2237, el SAT-2046 y el ISR mensual.
**No es de este módulo:** la cartera, los cobros y los saldos (Cuentas por cobrar), el depósito (Bancos), emitir FEL ni
la contabilidad.

## Decisiones acordadas

| Tema | Decisión |
|---|---|
| Alcance | Por empresa (`empresa_id`, RLS por empresa); los datos fiscales del cliente son de la cuenta (RLS por cuenta) |
| Dependencia | Solo `libro-de-compras` (trae `terceros`): el historial fiscal y los períodos declarados viven allí |
| Conceptos | Semilla perezosa de cuatro; `venta_de_activo_fijo` es de sistema (no se edita, inactiva ni elimina) |
| Datos fiscales del cliente | Sección aportada al formulario de Clientes; sin fila el cliente no retiene nada |
| Auditoría permanente | `libro-de-ventas.documentos` y `.retenciones` (migración `0001`) |
| Documento | Inmutable: se anula (queda como rastro; el número lo ocupan lo vigente y lo anulado en la SAT, no lo anulado por error interno) o se elimina si está «limpio». El régimen de IVA e ISR del **mes de emisión** se copia al documento |
| Período | El mes de emisión. Los períodos declarados y el control de bloqueo son de Libro de compras; aquí se leen |
| Destino | `cuentas-por-cobrar` si la cartera está activa y hay cliente (el consumidor final, según `libro-de-ventas.destino.consumidor_final`); la factura especial recibida y el recibo no son cartera; una nota va al destino de su factura |

## Recursos

| Recurso | Pantalla | Baja |
|---|---|---|
| Concepto de ingreso | Conceptos de ingreso (Administración) | Inactivar; eliminar solo sin líneas y si no es de sistema |
| Datos fiscales de cliente | Sección «Datos fiscales (ventas)» de Clientes (LV-1c) | Se van con el cliente |
| Documento de venta | Lista, formulario y ficha (LV-2c) | Anular con causa y motivo; eliminar solo sin cartera procesada, sin notas y en un mes sin declarar |
| Retención recibida | Pantalla de retenciones (LV-3c) | Anular con motivo (sin constancia ni descuento en un cobro); no se elimina |
| Constancia recibida | Pantalla de constancias (LV-3c) | Anular con motivo (suelta sus retenciones); no se elimina |
| DTE emitido (bandeja de la SAT) | Bandeja «DTE emitidos (SAT)» | Descartar con motivo (y restaurar); nunca se borra |

## Tablas (esquema `libro_de_ventas`)

- `conceptos_de_ingreso`: único `(empresa_id, nombre normalizado)`, `check` de nombre (1–80), tipo y clave de sistema, único
  parcial por clave de sistema, llave `(id, empresa_id)`.
- `datos_fiscales_de_cliente`: PK `cliente_id`, llave compuesta `(cliente_id, cuenta_id)` a `terceros.clientes`
  (cascada), `check` del agente de retención, de «exporta productos agropecuarios» (solo exportador) y de «retiene IVA a
  pequeño contribuyente» (solo agente).

- `documentos` (`0002`): RLS por empresa; llaves compuestas a `terceros.clientes (id, cuenta_id)`, a `documentos`
  (`documento_afectado_id`, misma empresa), a `empresas.localidades` y a `core.monedas`; único del número
  `(empresa, coalesce(tipo_dte, tipo), coalesce(serie, ''), numero)` y de la autorización FEL, ambos solo sobre lo vigente o anulado con `fel_anulada_en_la_sat`;
  `check` de familia contra código SAT, receptor (`CF` solo sin cliente), totales que cuadran por columna, período = mes de
  emisión, notas (factura del libro o anterior, nunca las dos), anulación completa y moneda en quetzales.
- `lineas_de_documento`: llave `(documento_id, empresa_id)` con cascada, llave `(concepto_de_ingreso_id, empresa_id)`,
  `check` de clase fiscal, montos y «solo la gravada lleva IVA»; llave única `(id, documento_id, empresa_id)` para que
  Activos fijos e Inventarios la referencien.

- `lotes_de_dte` y `dte_emitidos` (`0004`): RLS por empresa; el lote guarda el resumen de cada archivo (nunca el archivo);
  la fila, único `(empresa_id, autorizacion_fel)`, llaves compuestas al lote, al documento (único parcial: un documento, una
  fila), a la factura afectada, al concepto y al cliente (`(id, cuenta_id)`), `check` de estados, bloqueo y descarte
  coherentes, montos y quetzales. `documentos` suma `dte_emitido_id` (`origen = 'bandeja_sat'` si y solo si lo tiene; único
  entre los vigentes). La función `autorizacion_registrada_fuera` (`security definer`) dice sí o no si **otra empresa de la
  cuenta** ocupa la autorización.

## Reglas (las garantiza el dominio)

- Los datos fiscales se contradicen si dice que exporta productos agropecuarios sin ser exportador, o que retiene IVA a
  pequeño contribuyente sin ser agente de retención.
- Un cambio de los datos fiscales de un cliente queda en la auditoría como `corregir` con lo anterior.
- **Registrar** (`docs/modulos/diseno-cuentas-por-cobrar-y-ventas.md` §7.1): sin datos fiscales para el mes o sin NIT no
  se registra; el régimen derogado (o su familia) se rechaza con `regimen_derogado` desde la fecha de la variable de
  Libro de compras, y antes vale como histórico; lo anterior a la fecha de inicio va como saldo inicial; la familia que no
  es del régimen del mes avisa. Solo el régimen general carga débito (más la factura especial recibida); el recibo y la
  nota de abono nunca llevan IVA. El IVA del DTE puede apartarse del calculado hasta `max(5, líneas)` centavos.
- **Notas**: corrigen una factura vigente del mismo cliente (o una del sistema anterior, de antes de la fecha de inicio);
  la de crédito se mide con dos topes absolutos e independientes (`medirElTopeDeNotasDeCredito`): el total acumulado no pasa del total de la factura más sus notas de débito, y el IVA acumulado no pasa del IVA de la factura más una tolerancia de `max(Q0.05, Q0.01 por nota de crédito vigente, contando la nueva)`; no hay tope proporcional, porque una nota puede devolver solo lo exento o solo lo gravado. Se registra el IVA exacto del DTE aunque pase por centavos, con aviso. La tolerancia del registro cuenta líneas y la del tope cuenta notas: no se unifican sin criterio. La misma regla rige al anular una nota de débito. Una nota que pasa del total se bloquea: «Si el DTE se emitió así, anúlelo en la SAT dentro del plazo y emita el correcto; consulte a su contador». Sobre una factura del sistema anterior manda el IVA del DTE; sin él, el régimen de una vigencia **con fecha** del historial que empezó hasta el mes de la factura (la fila base, «rige desde el inicio», no cuenta: antes de la fecha de inicio de la empresa no hay historial que la respalde); sin ninguno **se pide el IVA de la nota** (0 es válido, `iva_de_la_nota_requerido`); después de los dos meses de la
  factura avisa (rebaja el débito del mes de la nota); sobre una factura especial recibida es
  `nota_sobre_factura_especial`; la de abono avisa que no rebaja el IVA.
- **Anular**: causa (`fel_anulada_en_la_sat`, que en pantalla se lee «Anulado por el emisor (SAT o talonario)» porque también cubre la factura de papel anulada en el talonario; `error_de_captura`, `no_corresponde_a_la_empresa`), motivo de hasta 300
  letras y fecha (la de la SAT o la de hoy); avisa a la cartera antes de cambiar nada; con el control de períodos
  encendido el mes declarado no se toca. Por `error_de_captura` de un DTE con FEL pasado el vencimiento de la declaración
  del IVA (último día del mes siguiente, corrido al día hábil), avisa que solo cabe una nota de crédito.
- **Eliminar**: solo lo vigente, sin procesar por la cartera y sin notas (ni anuladas); borra las líneas y deja la ficha
  en la auditoría. Anular o eliminar una nota de débito exige que las notas de crédito de su factura sigan cabiendo.

- **Retenciones recibidas (LV-3)**, diseño §3.5, §5.6, §5.7, §7.3 y §7.5:
  - **Esperadas** al registrar, con el régimen de la empresa **en el mes** y los datos fiscales del cliente (dominio
    puro en `dominio/retenciones/`): IVA de un agente (exportador 65 % de lo de bien y 15 % del resto, especial y «otro»
    15 %, sector público 25 %) solo en facturas y cambiarias del régimen general y si la empresa no es agente de IVA
    (art. 9); 5 % del total al pequeño contribuyente si supera el umbral; ISR del opcional simplificado (5 % hasta el tramo
    y 7 % del excedente) si la base sin IVA supera el mínimo. La nota de crédito, de débito y de abono, el recibo, la
    factura especial y los regímenes sin retención no proponen nada. Usan las mismas claves de configuración de Libro de
    compras. Cada retención guarda su base, porcentaje y monto: un cambio de tasa no reescribe el pasado.
  - **Informadas** (`retenciones.crear`, o la orden `registrar_retencion_recibida` de la cartera): sobre un documento
    vigente del cliente o sobre un saldo inicial. Se marca **indebida** (y avisa) la que contradice el régimen de la
    empresa en el mes: ISR a quien no es opcional simplificado, el 5 % a quien no es pequeño contribuyente, el IVA general
    a un pequeño contribuyente, o IVA de un agente a una empresa que también es agente. La del sector público y la de la
    tarjeta a una empresa agente solo llevan el aviso «Verifique si procede» (V-3, provisional).
  - **Ajustar** el monto (`retenciones.ajustar`, con motivo y auditoría `ajustar`), **anular** (`retenciones.anular`; no
    con constancia ni descontada; avisa a la cartera con `retencion_por_anular`; auditoría `anular`) y **cambiar el
    período** (`retenciones.ajustar`, auditoría `corregir`; solo a un mes sin declarar con el control encendido).
  - **Ajuste proporcional por nota de crédito**: al registrar una nota de crédito, las retenciones de su factura que no
    tienen constancia ni descuento pasan a `monto de antes de las notas × (total − Σ notas vigentes) ÷ total`; al anular o
    eliminar la nota se recalcula (y con cero notas vuelven a su monto). Las que ya tienen constancia no se tocan; las
    descontadas sin constancia tampoco, con el aviso «El cliente ya descontó esa retención: pídale la constancia por el
    monto descontado» (V-13, opinión del arquitecto). `monto_antes_de_notas` es una columna que el diseño no nombra: sin
    ella no se puede recalcular exacto.
  - **Factura especial recibida**: exige cliente (el comprador que la emitió) y guarda las dos retenciones
    (`origen = 'factura_especial'`: 100 % del IVA e ISR de la configuración sobre el valor sin IVA), ligadas a una
    constancia por impuesto que es el propio documento (`es_el_documento`, sin archivo). Se anulan con el documento y se
    borran si se elimina. Con la empresa sobre utilidades el aviso dice que el ISR es informativo.
  - **Constancias** (`retenciones.constancias`): del mismo cliente e impuesto, retenciones vigentes y sin constancia, y la
    suma debe dar el total (`constancia_no_cuadra`, con la diferencia). Fijan el período de aplicación: las de IVA, el mes
    de la constancia; el ISR, el de su factura. Si ese mes está declarado y el control encendido, se rechaza con
    `periodo_de_aplicacion_declarado`; el usuario puede escoger otro período sin declarar, con motivo (auditoría
    `corregir` con el período propuesto). **LV-9** (diseño del 2026-12-23) lo cambia: con clientes privados, el mes de la factura si la empresa
    así lo elige, y se pregunta siempre que el mes ya esté declarado. Anular una constancia suelta sus retenciones (auditoría `anular` con ellas). El
    archivo (PDF o foto, dueño `libro-de-ventas.constancias`) se sube aparte, con `retenciones.constancias`, y se abre con
    `retenciones.ver`; al reemplazarlo el anterior se borra.
  - **Anular un documento**: sus retenciones se anulan con él; una **con constancia** queda «por resolver» (vigente, con
    aviso: la constancia existe y el cliente la tiene que anular). **Eliminar** no se permite con una retención con
    constancia del cliente ni descontada.
  - Órdenes que atiende (§10.1): `registrar_retencion_recibida`, `marcar_retencion_descontada` y
    `retenciones_del_cliente`. Aviso que manda: `retencion_por_anular`.

## Configuración

`libro-de-ventas.ict.tasa_general` (1.5), `.ict.tasa_exportacion` (2), `.ict.tasa_margen_bovino` (10),
`.pequeno_contribuyente.limites_anuales` (`{ "2026": 500285 }`), `.destino.consumidor_final` (`sin_cartera`) y
`.anticipos.tratamiento` (`aviso`). Las de la retención de la tarjeta se declaran en CXC-5.

## Permisos

| Permiso | Permite |
|---|---|
| `libro-de-ventas.conceptos-de-ingreso.ver` | Ver los conceptos de ingreso |
| `libro-de-ventas.conceptos-de-ingreso.crear` | Registrar conceptos de ingreso |
| `libro-de-ventas.conceptos-de-ingreso.editar` | Editar, inactivar y reactivar conceptos de ingreso |
| `libro-de-ventas.conceptos-de-ingreso.eliminar` | Eliminar conceptos de ingreso sin documentos |
| `libro-de-ventas.conceptos-de-ingreso.importar` / `.exportar` | Excel de conceptos de ingreso |
| `libro-de-ventas.documentos.ver` | Ver la lista y la ficha de los documentos de venta |
| `libro-de-ventas.documentos.crear` | Registrar documentos de venta |
| `libro-de-ventas.documentos.anular` | Anular documentos de venta |
| `libro-de-ventas.documentos.eliminar` | Eliminar documentos de venta sin cartera procesada ni notas |
| `libro-de-ventas.documentos.importar` | Ver, subir el archivo de la SAT y completar la bandeja de DTE emitidos |
| `libro-de-ventas.dte-emitidos.descartar` | Descartar y restaurar filas de la bandeja |
| `libro-de-ventas.retenciones.ver` | Ver las retenciones, las constancias y abrir su archivo |
| `libro-de-ventas.retenciones.crear` | Informar retenciones recibidas |
| `libro-de-ventas.retenciones.ajustar` | Ajustar el monto y cambiar el período de aplicación de una retención |
| `libro-de-ventas.retenciones.anular` | Anular retenciones recibidas |
| `libro-de-ventas.retenciones.constancias` | Registrar, anular y adjuntar el archivo de las constancias |

Los datos fiscales del cliente se leen con `terceros.ver` y se guardan con el permiso del formulario de Clientes.

## Pantallas

Conceptos de ingreso (generada). La sección de Clientes y el eliminar, en LV-1c. La lista, el formulario y la ficha de
documentos, en LV-2c. La bandeja de DTE emitidos (`/libro-de-ventas/dte-emitidos`), en LV-4c.

## API de documentos

`GET /libro-de-ventas/documentos` (filtros `periodo`, `clienteId`, `tipo`, `estado`, `destino`, `texto`, `pagina`,
`limite`), `GET …/:id`, `POST …` (responde 201 con `{ documento, avisos }`), `POST …/:id/anular` y `DELETE …/:id`
(responde 200 con `{ avisos }`). Dinero como texto. No hay «calcular»: el servidor recalcula todo al registrar.

## API de la bandeja de DTE emitidos (LV-4)

`GET /libro-de-ventas/dte-emitidos` (filtros `estado`, `desde`, `hasta`, `busqueda`, `tipoDte`, `loteId`, `estadoSat`,
`pagina`, `limite`; cada fila pendiente trae su `propuesta`), `PATCH …` (completar el borrador de hasta 500 filas, con
`aplicarPropuestas`), `POST …/importar` (multipart, `.xls`, `.xlsx` o CSV; responde `{ lote, avisos }`), `POST …/registrar`
(hasta 100 filas, **una transacción por fila**, responde `{ resultados }` con el documento o el error de cada una; trae
`clientesNuevos` por NIT), `POST …/descartar` y `POST …/:id/restaurar`. Permisos: lista, completar e importar con
`documentos.importar`; registrar con `documentos.crear`; descartar y restaurar con `dte-emitidos.descartar`.

## Decisiones de LV-4

- **El archivo real aún no existe** (VC-P3): el mapa de columnas parte de la consulta de «DTE recibidos» vista desde el
  emisor (NIT del emisor, ID y nombre del receptor, código de establecimiento, moneda, gran total, IVA, estado, marca y fecha
  de anulación; los impuestos «(monto de este impuesto)», con el IDP sumado a los otros impuestos). Es un supuesto:
  **revisar con el primer cliente**. Los valores de la SAT (fechas con zona, montos, NIT, UUID) viven en
  `core/intercambio/aplicacion/valores-de-la-sat.ts`.
- La fila se rechaza en el lote si el NIT del emisor no es el de la empresa, la moneda no es quetzales, el total es cero,
  el tipo no tiene familia o la autorización se repite con datos distintos. Entra `registrada` si el libro ya ocupa la
  autorización (vigente o anulada en la SAT) y **bloqueada** con `factura_especial_de_compra` (la `FESP` que emitió la
  empresa es una compra), `registrado_en_otra_empresa` o `anterior_a_la_fecha_de_inicio`; al registrar se vuelve a revisar y
  el bloqueo que ya no es cierto se libera.
- Una fila anulada en la SAT nunca se registra; si ya está registrada y vigente en el libro, el lote avisa para que el
  usuario anule el documento (no se anula solo).
- Se registra con **una sola línea** (total del DTE, IVA del DTE) y el concepto propuesto: el de la última venta al cliente o
  el primero activo; clase `gravada` con IVA y `exenta` sin él. Una nota exige su factura; sin NIT del receptor (CUI o
  extranjero) pide escoger el cliente; un NIT nuevo pide confirmar los datos del cliente (`clientesNuevos`) y se crea con la
  orden de Terceros si el usuario tiene `clientes.crear`. El consumidor final va sin cliente.
- **Bajas:** eliminar el documento, o anularlo por `error_de_captura` o `no_corresponde_a_la_empresa` (el número queda
  libre), devuelve la fila a `pendiente`; anulado por el emisor (`fel_anulada_en_la_sat`, «Anulado por el emisor (SAT o
  talonario)») la fila sigue registrada. Registrar a mano un documento con la misma autorización deja registrada la fila.
- Descartar y restaurar auditan (`descartar`, `reactivar`); una fila descartada que sigue siendo compra o de otra empresa
  vuelve bloqueada.
- Pendiente (no se programó): el filtro «ocultar anteriores», la clase `exportacion`
  propuesta desde la columna «Exportación» y partir la línea desde la bandeja.

## Cuadre SAT contra libro (LV-5b)

`GET /libro-de-ventas/cuadre/:periodo` (`libro.ver`): `hayCarga`, `declarado`, `vencimientoDeLaDeclaracion`,
`ultimaImportacion`, `importacionNoDefinitiva`, `cuadra`, `avisos` y cuatro listas `{ filas, total }` (hasta 500 filas):
`sinRegistrar` (DTE vigentes en la SAT, pendientes o descartados en la bandeja), `anuladosEnLaSat` (documento vigente en
el libro; `rectificar` si el mes ya se declaró, V-11), `montosDistintos` (total o IVA del libro distinto del de la SAT) y
`sinDte` (documento vigente con FEL que no está en la bandeja; no cuenta la factura especial recibida). Sin DTE del mes
en la bandeja no se compara. Un archivo subido hasta el vencimiento de la declaración no es definitivo. Pantalla:
`/libro-de-ventas/cuadre`. No se programó: el vigente en la SAT pero anulado en el libro, que el diseño no pide.

## API de retenciones y constancias (LV-3)

`GET /libro-de-ventas/retenciones` (filtros `documentoId`, `clienteId`, `periodo`, `constancia=con|sin`, `estado`),
`POST …` (informar, 201 con `{ resultado, avisos }`), `POST …/:id/ajustar`, `POST …/:id/periodo`, `POST …/:id/anular`.
`GET /libro-de-ventas/constancias` (filtros `clienteId`, `impuesto`, `estado`), `GET …/:id`, `POST …` (registrar),
`POST …/:id/anular`, `POST …/:id/archivo` (multipart) y `GET …/:id/archivo`. La ficha del documento trae sus
`retenciones`. Dinero como texto; porcentaje como porcentaje (`15.00`).

## Decisiones de LV-3

- **Comparaciones con el mínimo**: el IVA exige total **mayor o igual** al mínimo (como compras), el 5 % exige total
  **mayor** que el umbral y el ISR exige base **mayor** que el mínimo (así dice la tabla de §7.3, que en el ISR difiere
  del `>=` de Libro de compras: confirmar con el contador).
- **Exportador**: sin la casilla agropecuaria retiene el 15 % de todo el IVA; con ella, 65 % del IVA de las líneas de
  bien y 15 % del de las demás (el concepto de ingreso no tiene casilla agropecuaria propia).
- **`monto_antes_de_notas`**: columna agregada a §5.7 para recalcular el ajuste proporcional sin acumular redondeos; un
  ajuste manual la fija al monto nuevo; si la factura ya tiene notas de crédito vigentes, guarda el equivalente sin
  notas (`monto × total ÷ (total − notas)`, con tope en la base) para no descontarlas dos veces.
- **Retención informada**: solo sobre facturas y notas de débito (`documento_no_admite_retenciones` con la factura
  especial recibida, notas de crédito y de abono o recibos). La constancia del ISR no revisa el bloqueo del período (no cambia).
- **Período propuesto**: toda retención nace con el mes de la factura; el de la constancia llega al registrarla.
- **Fecha de la constancia**: no puede ser futura (si no, la retención caería en un mes que aún no existe).
- **Saldo inicial**: la orden `registrar_retencion_recibida` lleva además `fecha` (la del documento de saldo inicial), que
  da el período; el diseño no la nombra y sin ella no hay mes.
- **Base de la orden**: va en centavos (`baseCentavos`), como el monto.
- **Constancia sin archivo**: se puede registrar y adjuntar después (la de la factura especial nunca lo tiene).
- **Revisión de seguridad** del archivo de constancias: pendiente antes de unir (el plan la pide a `seguridad`).

## Decisiones de LV-2 que el diseño dejaba abiertas

- **Único del número**: `(empresa, coalesce(tipo_dte, tipo), coalesce(serie, ''), numero)` en lugar de
  `(tipo_dte, serie, numero) nulls not distinct` del §5.3, porque en papel el código SAT es nulo y una nota y una factura
  con el mismo número habrían chocado. Ocupan el número lo vigente y lo anulado en la SAT; lo anulado por `error_de_captura` o `no_corresponde_a_la_empresa` es un registro interno equivocado: no lo ocupa y el DTE correcto se vuelve a registrar (dictamen del contador, 2026-11-24). Al volver a registrarlo sale el aviso «Este DTE ya tuvo un registro anulado por error interno el dd/mm/aaaa. Confirme en la Agencia Virtual que sigue vigente».
- **Libro y reportes para la SAT (LV-3)**: filtran `estado = 'vigente' or causa_de_anulacion = 'fel_anulada_en_la_sat'`; lo anulado por error interno solo sale en la auditoría y en la ficha. Un registro mal digitado no es un documento emitido; si no, el libro mostraría dos filas del mismo DTE.
- **Cliente de otra cuenta**: la seguridad por filas lo oculta, así que responde `no_encontrado` (el error
  `cliente_de_otra_cuenta` del §11.4 no se distingue de un cliente inexistente).
- **Columnas de la bandeja**: `origen` ya existe (solo `manual` hoy); `dte_emitido_id` y su llave se agregan en LV-4 junto
  con la tabla de DTE emitidos.
- **Derogación por fecha de emisión**: el régimen y la familia derogados se comparan con la fecha de emisión del
  documento (no con el primer día del mes), igual que Libro de compras con sus familias.
- **Nota de abono y recibo**: nunca llevan IVA; la nota de abono no tiene tope frente a la factura (no toca el débito).
- **Tipos que no son cartera**: la factura especial recibida y el recibo nunca van a Cuentas por cobrar.
- **Nota sobre una factura especial**: cualquier nota (no solo la de crédito) es `nota_sobre_factura_especial`.
- **Plazo de anulación en la SAT**: sin la bandeja (LV-4) no se sabe si la SAT ya lo anuló, así que se trata «sin dato»; el
  vencimiento de la declaración (Ley del IVA art. 40) sigue **por confirmar** con el contador (V-14).
- **Período declarado**: con el control encendido se toma con `for share` la fila de `libro_de_compras.periodos` (se crea
  abierta si falta, como hace Libro de compras); apagado, solo se lee.
- **Sin generador**: el documento es inmutable y con reglas propias, así que no sale de `npm run generar -- recurso`
  (que arma catálogos y formularios editables); se programó a mano con la forma de Libro de compras.

## Eventos

Los de la futura Contabilidad (diseño §10.3), en pasos posteriores.

## Reportes (LV-6)

Siete reportes de §14.1 del diseño, en `GET /libro-de-ventas/reportes/<reporte>` (y `/exportar`, un Excel de una hoja),
con los permisos `reportes.ver` y `reportes.exportar`: `debito-fiscal`, `retenciones-recibidas`,
`retenciones-sin-constancia`, `ventas-por-cliente`, `ventas-por-concepto`, `ventas-de-activos-fijos` y
`ventas-del-anio-del-pequeno-contribuyente`. Cada uno es una `DefinicionDeReporte` (aplicación/casos-uso/reportes) que
declara sus parámetros, cómo se arma, su respuesta y su hoja; los casos de uso `ConsultarReporte` y `ExportarReporte` los
sirven todos. Cuentan los mismos documentos que el libro (vigentes, de los reportes de la SAT, sin notas de abono ni
factura especial recibida). Las retenciones sin constancia usan tramos fijos de 30, 60 y 90 días desde que el cliente
descontó la retención.
