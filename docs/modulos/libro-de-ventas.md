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
    a un pequeño contribuyente, o IVA de un agente (también el Estado) a una empresa que también es agente. La de la
    tarjeta sí procede: no lleva marca ni aviso (Decreto 20-2006, art. 9; V-3, cerrada el 2026-12-23), aunque la de la
    tarjeta todavía no se puede informar (CXC-5t). La marca solo
    avisa: no bloquea ni cambia cifras.
  - **Ajustar** el monto (`retenciones.ajustar`, con motivo y auditoría `ajustar`), **anular** (`retenciones.anular`; no
    con constancia ni descontada; avisa a la cartera con `retencion_por_anular`; auditoría `anular`) y **cambiar el
    período** (`retenciones.ajustar`, auditoría `corregir`; solo a un mes sin declarar con el control encendido, nunca anterior al de la factura y no en
    las de factura especial).
  - **Qué mes bloquea** una retención: el de su período, salvo el IVA sin constancia, el ISR de un saldo inicial y los meses anteriores a la fecha de inicio,
    que no entran en ninguna declaración de Arrancar.
  - **Fecha de inicio**: no se mueve si deja documentos del libro antes de ella, o notas sobre facturas del sistema anterior o retenciones de saldo inicial
    con fecha igual o posterior a la nueva. La retención de saldo inicial que se informa debe ser anterior a la fecha de inicio.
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
    suma debe dar el total (`constancia_no_cuadra`, con la diferencia). Fijan el mes en que se resta cada
    retención (LV-9): con clientes privados y con el Estado, el mes que diga la opción de cada empresa (factura o constancia); el 5 % y los saldos
    iniciales, el de la constancia; el ISR, el de la factura. El mes se calcula desde la fecha de la factura y nunca antes de ella. El usuario puede escoger
    `factura`, `constancia` u otro mes (`mesElegido`); si no es el de la regla pide motivo y deja la auditoría `corregir`. Si el mes que toca está declarado se
    pregunta siempre (`periodo_de_aplicacion_declarado`, razón `elegir`), y con el control encendido además hay que reabrirlo (razón `reabrir`). Al declarar
    un mes, con la regla de la factura se avisa qué constancias de clientes privados faltan. Anular una constancia suelta sus retenciones (auditoría `anular` con ellas). El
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
`.anticipos.tratamiento` (`aviso`). Las de la retención de la tarjeta se declaran en CXC-5. **LV-9** suma
`.retenciones.mes_de_aplicacion_del_iva` y `.retenciones.mes_de_aplicacion_del_sector_publico` (`factura` o `constancia`; por empresa, públicas y
auditadas; por omisión `factura` para los clientes privados y `constancia` para el Estado).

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
  especial recibida, notas de crédito y de abono o recibos). La constancia del ISR no revisa el bloqueo del período ni admite escoger el mes.
- **Período propuesto**: toda retención nace con el mes de la factura; al registrar la constancia se fija el definitivo, según la regla
  de la empresa y calculado desde la factura, no desde el período que tenía (LV-9).
- **Fecha de la constancia**: no puede ser futura (si no, la retención caería en un mes que aún no existe).
- **Saldo inicial**: la orden `registrar_retencion_recibida` lleva además `fecha` (la del documento de saldo inicial), que
  da el período; el diseño no la nombra y sin ella no hay mes. Se guarda en `fecha_de_saldo_inicial` (LV-9).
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

## LV-9: diseño de datos (2026-12-23)

**Hecho (2026-12-23): servidor y pantallas (§10).** Al programarlo se decidió:

- Los commits 2 y 3 de §13 van en uno: `periodoQueBloquea` cambia de firma y no compilaban por separado.
- En «Cambiar período», las excepciones de `periodoQueBloquea` valen para el mes de donde sale y para el mes al que va (un IVA sin constancia no
  entra en ninguna declaración, así que ya no lo frena ningún mes).
- `periodo_de_aplicacion_declarado` dice en su mensaje el mes en letras; los botones y preguntas del punto 9 los arma la pantalla con `detalles`.
- **En las pantallas:** la constancia con una sola salida solo dice el mes; «Elegir otro mes» no ofrece meses anteriores al de la factura; con el bloqueo
  encendido la opción de rectificar sale deshabilitada con el texto de reabrir y «Ya reabrí el mes» vuelve a preguntar. Si en una constancia la regla da meses que
  no son todos de factura ni todos de constancia, se suma la opción «Cada una en el mes que le corresponde» (manda `mesElegido` nulo).

Mes en que se resta la retención de IVA. Las decisiones de producto, los textos (punto 9) y los casos de prueba con montos (punto 10) están en
`diseno-cuentas-por-cobrar-y-ventas.md`, «Respuesta del representante del usuario (2026-12-23): LV-9, mes en que se resta la retención de IVA (VC-P8)» («la respuesta»); lo
que se decidió sobre este diseño (casos 19 a 28, fecha de inicio y V-3), en la sección siguiente de ese documento, «… LV-9, hallazgos del diseño de datos» («los hallazgos»).
Aquí va cómo se guardan y se programan. No queda ninguna pregunta para el dueño. A la empresa que no tiene clientes que retengan no le aparece nada nuevo.

### 1. Qué cambia en la base

| Objeto | Cambio |
|---|---|
| `libro_de_ventas.retenciones_recibidas` | Una columna, dos `check` y la lista de columnas que la aplicación puede actualizar |
| `libro_de_ventas.constancias_recibidas`, `documentos` | Nada: ya guardan `fecha` y `fecha_emision` / `periodo` |
| `core.recursos_de_auditoria_permanente` | Una fila: `libro-de-ventas.configuracion` |
| `core.configuraciones` | Nada de estructura; dos claves nuevas |
| Tablas de Ventas y cobros | Nada: la orden `registrar_retencion_recibida` ya trae `fecha` |

**La columna:** `fecha_de_saldo_inicial date`, nula, después de `referencia_de_saldo_inicial`.

- **Es la fecha del documento, no solo su mes.** El detalle y el reporte muestran «Factura: 28/11/2026»; el mes se deduce de ella.
- **Solo la llevan las de saldo inicial.** Las demás la leen de `documentos.fecha_emision`, que no cambia (el documento es inmutable). Copiarla en todas permitiría
  un `check` para todas, pero duplicaría un dato y la migración fallaría si alguna retención vieja se hubiera pasado a mano a un mes anterior a su factura.
- **No se deduce de la cartera:** Libro de ventas no depende de Ventas y cobros y la retención también se informa sin cartera.
- La de tarjeta (`liquidacion_de_tarjeta`) la deja nula: CXC-5t agrega su propia `fecha_de_liquidacion` (§5.7 del diseño).

| Restricción | Regla |
|---|---|
| `retenciones_recibidas_fecha_de_saldo_inicial` | `(origen = 'saldo_inicial') = (fecha_de_saldo_inicial is not null)` |
| `retenciones_recibidas_saldo_inicial_no_antes` | `fecha_de_saldo_inicial is null or periodo_de_aplicacion >= date_trunc('month', fecha_de_saldo_inicial::timestamp)::date` |

El `::timestamp` es a propósito: sin él, `date_trunc` pasa por la zona horaria y deja de ser inmutable. «Nunca antes del mes de la factura» lo garantiza la base en los
saldos iniciales y el dominio en todas.

**Índices:** ninguno nuevo. El aviso al declarar entra por `documentos_libro_idx (empresa_id, periodo, estado)` y sigue por `retenciones_recibidas_documento_idx`; las tres revisiones de la
fecha de inicio (§8) leen solo la empresa activa, rara vez, y no justifican un índice; la fecha del documento de cada retención se busca por la llave primaria de `documentos`.

**RLS:** la misma `politicaPorEmpresa()`; la columna hereda. Las consultas nuevas corren en la transacción del caso de uso.

**Privilegios** (`core/base-datos/restricciones-de-ventas-y-cobros.ts`): `libro_de_ventas.retenciones_recibidas` pasa de `null` a `sin: []` (el borrado sigue: eliminar un
documento limpio borra las suyas) con `actualizarSolo`:
`monto`, `monto_propuesto`, `monto_antes_de_notas`, `motivo_del_ajuste`, `constancia_id`, `periodo_de_aplicacion`, `descontada_en`, `cobro_id`, `...ANULACION`, `...SELLO`.
Son las que hoy escribe `RepositorioDeRetencionesDrizzle`. Así nadie cambia después el cliente, el documento, la regla, la base ni la fecha de la que sale el mes. Las demás tablas del
módulo ya están clasificadas y no cambian. Un paso que agregue una columna editable a esta tabla (LV-3b, CXC-5t) la suma a la lista; **al unir CXC-1s, `baja_sin_cartera_id`** (§11).

### 2. Migración

La siguiente libre de Libro de ventas (quedó `0010`: `0009` la tomó CXC-1s), **un solo archivo**: `npm run bd:generar -w servidor -- libro-de-ventas lv9_mes_de_la_retencion`. Drizzle genera la columna y los `check`;
a mano se intercala el `UPDATE` **antes** de los `check` y se agrega el `INSERT` al final. Si otra rama ya usó el número, se borra y se vuelve a generar detrás (y se repite lo
escrito a mano).

```sql
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD COLUMN "fecha_de_saldo_inicial" date;--> statement-breakpoint
-- Las de saldo inicial de antes de LV-9 nacían con el mes de su documento: es lo único que quedó guardado.
UPDATE "libro_de_ventas"."retenciones_recibidas" SET "fecha_de_saldo_inicial" = "periodo_de_aplicacion"
WHERE "origen" = 'saldo_inicial';--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_fecha_de_saldo_inicial" CHECK (…);--> statement-breakpoint
ALTER TABLE "libro_de_ventas"."retenciones_recibidas" ADD CONSTRAINT "retenciones_recibidas_saldo_inicial_no_antes" CHECK (…);--> statement-breakpoint
-- Los cambios de las dos variables auditadas del mes de aplicación se conservan mientras exista la empresa.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES ('libro-de-ventas.configuracion', 'Decide en qué mes se resta el IVA retenido: respalda las declaraciones.')
ON CONFLICT DO NOTHING;
```

- **Datos existentes.** En una retención sin constancia el mes es exacto (el día queda en 1). En una de IVA con constancia el mes original ya se perdió y quedaría el de la constancia. No
  hay ninguna: la base de desarrollo tiene cero retenciones y no hay clientes. No se lee la cartera para corregirlo: esa migración corre antes que la suya y sus tablas pueden no existir.
- **Lo ya anotado no se mueve:** la migración no toca `periodo_de_aplicacion` ni recalcula nada.
- **Permisos:** ninguno nuevo, así que no hay reparto de permisos que migrar.

### 3. Configuración

En `configuracion.ts`, las dos con `z.enum(['factura', 'constancia'])`, `niveles: ['empresa']`, `publica: true` y `auditada: true`:

| Clave | Predeterminado | Constante |
|---|---|---|
| `libro-de-ventas.retenciones.mes_de_aplicacion_del_iva` | `factura` (respuesta del dueño, 2026-12-23) | `MES_POR_OMISION_DE_LOS_PRIVADOS` |
| `libro-de-ventas.retenciones.mes_de_aplicacion_del_sector_publico` | `constancia` | `MES_POR_OMISION_DEL_SECTOR_PUBLICO` |

- `modulo.prueba.ts` comprueba los dos predeterminados con su **texto** (`'factura'` y `'constancia'`), no con la constante: así un cambio accidental falla. Las demás
  pruebas **ponen** la opción que prueban y nunca se apoyan en el predeterminado. El cliente lee `sesion.config(clave, null)`: si el valor no llegara, no marca ninguno y pide elegir.
- `etiquetas-de-configuracion.ts`: `factura` → «El mes de la factura»; `constancia` → «El mes de la constancia», en las dos claves.
- La descripción dice para quién vale, que la ley pide el mes de la factura con clientes privados y que rige para las constancias que se anoten después. No dice cuál es el valor por omisión.
- Se leen con un puerto nuevo, `LectorDelMesDeAplicacion.paraEmpresa(operador): Promise<{ privados: 'factura' | 'constancia'; sectorPublico: 'factura' | 'constancia' }>`, dentro de la transacción de quien pregunta.
- La auditoría `configurar`, el motivo obligatorio y «solo con empresa activa» ya los pone `RastroDeConfiguracion`: no se programa nada.

### 4. Dominio

**`RetencionRecibida`** suma `fechaDelDocumento: string | null` (la de la factura o la del saldo inicial; nula en la de tarjeta). `nuevaRetencion` la exige. `filaDeRetencion` la guarda en
`fecha_de_saldo_inicial` solo con `origen = 'saldo_inicial'`. Para leerla, un solo conjunto de columnas en `retencion-recibida.mapeador.ts`, que usan los tres lectores
(repositorio de retenciones, `consultas-de-retenciones` y la ficha del documento):

```ts
coalesce(fecha_de_saldo_inicial, (select d.fecha_emision from libro_de_ventas.documentos d where d.id = documento_id))
```

Va como subconsulta y no como `join` para que `for update` siga bloqueando solo la retención. `RetencionRecibidaDto` también la lleva, así que queda en la auditoría.

**`reglas-de-retencion.ts`:** `seAplicaEnElMesDeLaConstancia` mezclaba dos ideas y se parte en dos.

| Función | Dice |
|---|---|
| `cuentaSoloConConstancia(regla)` | IVA que no es de factura especial: sin constancia no se resta en ningún mes |
| `mesDeLaRegla(retencion, reglas)` | `'factura'`, `'constancia'` o `'el_suyo'` |

`mesDeLaRegla`, en este orden: ISR y factura especial, `el_suyo`; sin documento (saldo inicial o tarjeta), `constancia`; `iva_sector_publico`, la opción del Estado;
`iva_pequeno_contribuyente`, `constancia`; las cuatro de clientes privados, la opción de los privados. Las cuatro se nombran una vez en `REGLAS_DE_CLIENTES_PRIVADOS`.

**`periodo-de-aplicacion.ts`:**

- `mesesPosibles(retencion, fechaDeLaConstancia, reglas)` → `{ deLaFactura: string | null, deLaConstancia: string, deLaRegla: string }`, como primer día del mes.
- El mes de la factura sale de `fechaDelDocumento`, **no** del período que la retención ya tenía: por eso anular la constancia y anotar otra lo calcula de nuevo.
- `deLaConstancia` nunca es anterior al mes de la factura: si la constancia trae una fecha de un mes anterior, vale el de la factura.
- El ISR conserva el período que tiene, igual que hoy, sin preguntar ni revisar si está declarado.
- `exigirNoAntesDeLaFactura(retencion, periodo)`: `periodo_de_aplicacion_invalido`, «No puede restarla antes del mes de la factura (noviembre de 2026).». Sin fecha del documento, no exige nada.
- `periodoQueBloquea(retencion, fechaDeInicio)` devuelve `null`, es decir, no hay mes que bloquee, cuando:

| Caso | Por qué |
|---|---|
| IVA sin constancia | No se resta en ningún mes (como hoy) |
| **ISR de un saldo inicial** | El ISR mensual se arma con los documentos del libro: esa retención no entra en ninguno. Resuelve lo menor de CXC-6: mal escrita, se ajusta, se anula o cambia de período aunque el mes de su factura esté declarado |
| El período es de un mes anterior al de la fecha de inicio | Para ese mes Libro de ventas responde `null` a la declaración: no cuenta en Arrancar |

El mes de la fecha de inicio **sí** cuenta aunque la empresa empezara a mediados: ese mes se declara en Arrancar (con el aviso de mes incompleto), y un saldo inicial restado ahí entra en sus cifras.
El segundo parámetro es obligatorio, para que nadie lo olvide; las bajas de documentos pasan `null`, porque un documento del libro nunca es anterior al inicio. `RegistrarRetencionInformada` cambia
el nombre de la función y suma la regla de la fecha del saldo inicial (§8). `DependenciasDeRetenciones` suma `datosDeLaEmpresa` (`fechaDeInicio`) y `mesDeAplicacion` (el lector de §3).

### 5. Registrar la constancia

**Solicitud** (`POST /libro-de-ventas/constancias`), campos nulos por omisión:

| Campo | Valores | Regla |
|---|---|---|
| `mesElegido` | `factura`, `constancia`, `otro` | Nulo: el de la regla |
| `periodoDeAplicacion` | fecha | Obligatorio con `otro` y prohibido con los demás. Si llega sin `mesElegido`, se toma como `otro` |
| `motivoDelPeriodo` | 1–300 | Obligatorio si alguna retención queda en un mes distinto del de su regla |

`factura` pone cada retención en el mes de **su** factura; `constancia` y `otro`, todas en ese mes. Con impuesto `isr` se rechaza cualquier elección (`periodo_de_aplicacion_invalido`: «El ISR se queda en
el mes de su factura; si hace falta, use «Cambiar período».»). `factura` también se rechaza si alguna retención no tiene fecha del documento (tarjeta).

**Orden de `periodosDeLaConstancia`** (el caso de uso ya bloqueó las retenciones por id):

1. Con ISR, cada una conserva su período y termina.
2. Leer las dos opciones y la fecha de inicio; calcular `mesesPosibles` de cada una y su destino según `mesElegido`.
3. `exigirNoAntesDeLaFactura` en todas; una sola que falle rechaza la constancia completa.
4. Pedir el motivo si algún destino no es el de la regla. Elegir a mano el mismo mes de la regla ya no lo pide.
5. Revisar los meses de destino **sin repetir y de menor a mayor** (así dos constancias a la vez no se esperan en cruz), con `control.estadoDe(mes, true)`. Los meses anteriores a la fecha de inicio no se revisan.

| Estado del mes de destino | Sin `mesElegido` | Con `mesElegido` |
|---|---|---|
| Sin declarar | Se guarda | Se guarda |
| Declarado, control apagado | Error, razón `elegir` | Se guarda con el aviso de rectificar |
| Declarado, control encendido | Error, razón `elegir` | Error, razón `reabrir` |

El error es `periodo_de_aplicacion_declarado` en los dos casos y nada se guarda. `detalles`:

```ts
{
  razon: 'elegir' | 'reabrir';
  retenciones: { retencionId: string; mesDeLaFactura: string | null; mesDeLaConstancia: string; mesDeLaRegla: string }[];
  /** Los declarados entre todos los meses posibles, leídos sin bloquear. */
  declarados: { periodo: string; bloquea: boolean }[];
}
```

**Avisos** de la respuesta, solo en IVA y sin repetir, con los textos del punto 9:

| Aviso | Cuándo |
|---|---|
| Rectificar, y los meses que siguen | El destino está declarado con el control apagado |
| «Si la declaración que le sugiere la SAT…» | El destino no es el mes de la constancia |
| «Enero no es el mes de la factura ni el de la constancia…» | Se eligió `otro` y no es ninguno de los dos |
| El de saldo inicial de CXC-6 | Es de saldo inicial y el destino no es el mes de su factura |

El texto del saldo inicial se repite en este módulo (los módulos no se importan entre sí). Un ayudante de dominio da el mes en letras («noviembre de 2026»).

**Auditoría:** `corregir` en `libro-de-ventas.retenciones` por cada retención cuyo mes elegido no sea el de la regla, con el DTO en el mes propuesto como `anterior` y el motivo. Rectificar en el mes de la regla no
pide motivo ni la deja. La forma ya existe en `RegistrarConstancia.ligar`.

**Anular la constancia** usa `periodoQueBloquea` en cada retención, en vez de mirar siempre el período. Suelta las retenciones con el período que tenían, que ya no cuenta para nada en las de IVA.

### 6. Cambiar el período

`CambiarPeriodoDeAplicacion` (mismo permiso, motivo siempre obligatorio, auditoría `corregir`) suma:

- `exigirNoAntesDeLaFactura`.
- Rechazo de la factura especial con `periodo_de_aplicacion_invalido`: su retención es informativa y no tiene mes que cambiar.
- `periodoQueBloquea` con la fecha de inicio para el mes de donde sale, y la misma salvedad para el mes al que va.
- Los avisos de §5; la fecha de la constancia se lee con `constancias.buscar`.

### 7. Aviso de las constancias que faltan al declarar

- **Contrato** (`core/contratos/libro-de-compras.contratos.ts`): `CifrasParaLaDeclaracion` suma `avisos?: AvisoParaLaDeclaracion[]`, con `{ codigo: 'constancias_por_pedir'; mensaje: string; cantidad: number }`. Es
  opcional: quien no lo mande sigue igual.
- **Libro de ventas responde** solo si la opción de los privados es `factura` y hay algo que pedir. `ConsultasDelLibro.constanciasPorPedir(periodo)` cuenta documentos distintos y suma `monto` de las
  retenciones vigentes, sin constancia, con `monto > 0` y regla de `REGLAS_DE_CLIENTES_PRIVADOS`, unidas a su documento por `documentos.periodo = periodo` (no por el período de la retención). No
  cuenta el Estado, el 5 %, el ISR ni los saldos iniciales. Con una sola: «Falta la constancia de 1 factura de noviembre (Q180.00 retenidos). Pídala antes de declarar: sin la constancia no se resta.»
- **Libro de compras no debe guardar el aviso en la foto.** Hoy `CifrasDeVentasEnMediador.delPeriodo` pasa la respuesta entera a `foto.ventas` (jsonb, solo se agrega): ahora copia solo `modulo`, `clave` y
  `cifras`. Un método nuevo del mismo puerto, `avisosDelPeriodo(operador, periodo)`, devuelve los avisos.
- `revisionDelPeriodo` recibe también ese puerto y el operador, y los suma después del de la bandeja; así salen en la ficha del período y en la respuesta de declarar. `AvisoDeRevisionDto.codigo` y el tipo
  del cliente (`periodos.api.ts`) suman `constancias_por_pedir`. Nunca bloquea.
- `retencionesDeIvaConConstancia` no cambia: suma por `periodo_de_aplicacion` y con constancia. Al declarar otra vez, la foto y la diferencia salen solas.

### 8. Fecha de inicio

`libro-de-ventas` escucha `empresas.fecha_de_inicio_por_cambiar` (forma de `composicion/fecha-de-inicio.ts` y `validar-fecha-de-inicio.ts` de Libro de compras; se suma a `rutas` en `modulo.ts`).

Revisa tres cosas, en este orden, y se detiene en la primera que falle. Vale aunque Ventas y cobros esté apagado. No lleva columna, índice, migración ni permiso adicional.

| # | Revisión | Condición que rechaza | Código |
|---|---|---|---|
| 1 | Documentos antes de la fecha | `fecha_emision < fecha nueva`, y `estado = 'vigente'` o causa `fel_anulada_en_la_sat` | `documentos_antes_de_la_fecha_de_inicio` |
| 2 | Notas sobre facturas del sistema anterior | `estado = 'vigente'` y `factura_anterior_fecha >= fecha nueva` | `notas_con_factura_desde_la_fecha_de_inicio` |
| 3 | Retenciones de saldo inicial | `origen = 'saldo_inicial'`, `estado = 'vigente'` y `fecha_de_saldo_inicial >= fecha nueva` | `retenciones_de_saldo_inicial_desde_la_fecha_de_inicio` |

**Revisión 1**

- Rechaza si hay documentos con `fecha_emision` anterior a la fecha nueva, vigentes o con causa `fel_anulada_en_la_sat` (los que salen en el libro). Lo anulado por error interno no estorba.
- Error `documentos_antes_de_la_fecha_de_inicio` (`ReglaDeNegocioInfringida`, detalles `{ cantidad, primera }`): «El Libro de ventas tiene 3 documentos emitidos antes del 01/12/2026; el primero, del
  28/11/2026. Elija esa fecha o una anterior.», con su singular.
- No hay carrera: registrar un documento lee la fecha con `obtener_carga_inicial` (`for share` sobre la empresa) y el cambio la toma para escribir.

**Revisiones 2 y 3**

- **Por qué:** `exigirFacturaAnteriorValida` ya pide que la factura anterior sea de antes del inicio. Si la fecha se adelanta, esa factura falta en el libro, el débito del mes queda corto y los topes de
  las notas de crédito no la cuentan. Las anuladas no estorban, por ninguna causa.
- Los dos errores son `ReglaDeNegocioInfringida`, con detalles `{ campo: 'fechaDeInicio', cantidad, muestra }`. La muestra trae hasta 5, de la fecha más antigua a la más reciente:
  `{ id, serie, numero }` en las notas y `{ id, referencia, fecha }` en las retenciones.
- La consulta es como `NotasPorFechaDeInicioDrizzle` de Libro de compras (`count(*) over ()` y `limit 5`), en la transacción de la empresa del aviso: por RLS, lo de otra empresa no cuenta. Un puerto nuevo,
  `RegistrosPorFechaDeInicio`, con un método por revisión: `documentosAntesDe`, `notasConFacturaDesde` y `retencionesDeSaldoInicialDesde`.
- Libro de ventas no tiene un ayudante que escriba la fecha como dd/mm/aaaa: se agrega `fechaLegible` en `dominio/fechas-del-libro.ts` (los módulos no se importan entre sí).

| Error | Varias | Una |
|---|---|---|
| Notas | «Hay 2 notas sobre facturas del sistema anterior con fecha del 01/12/2026 o posterior. Elija una fecha de inicio posterior a esas facturas. O anule las notas aquí por error de captura, mueva la fecha, registre las facturas y vuelva a anotar las notas. No las anule en la SAT.» | «Hay 1 nota sobre una factura del sistema anterior con fecha del 01/12/2026 o posterior. Elija una fecha de inicio posterior a esa factura. O anule la nota aquí por error de captura, mueva la fecha, registre la factura y vuelva a anotar la nota. No la anule en la SAT.» |
| Retenciones | «Hay 2 retenciones de saldos iniciales con fecha del 01/12/2026 o posterior. Elija una fecha de inicio posterior, o anúlelas antes de mover la fecha. Si tienen constancia, anule primero la constancia; si ya se descontaron en un cobro, anule primero el cobro.» | «Hay 1 retención de un saldo inicial con fecha del 01/12/2026 o posterior. Elija una fecha de inicio posterior, o anúlela antes de mover la fecha. Si tiene constancia, anule primero la constancia; si ya se descontó en un cobro, anule primero el cobro.» |

La fecha del texto es la fecha nueva. La causa debe ser «error de captura»: con «anulado por el emisor» el número queda ocupado y la nota no se puede volver a registrar.

**La misma regla al informar la retención**

- En `RegistrarRetencionInformada.delSaldoInicial`, que recibe también el operador: si la empresa tiene fecha de inicio y la del saldo inicial es igual o posterior, `RetencionInvalida` con «La fecha del
  saldo inicial debe ser anterior a la fecha de inicio (01/01/2027). Si la factura es de esa fecha o posterior, regístrela en el libro.». Sin fecha de inicio no se exige nada, como hoy.
- Se lee con `datosDeLaEmpresa.fechaDeInicio(operador)` (`empresas.obtener_carga_inicial`, `for share`), dentro de la transacción: es el bloqueo que usa el registro de documentos, así que tampoco aquí hay carrera.
- También la cumple la orden `registrar_retencion_recibida` de la cartera, que pasa por el mismo caso de uso.

### 9. Reporte y Excel

`retenciones-recibidas` suma `fechaDelDocumento` y `fechaDeLaConstancia` (nulas si no hay) después de «Documento» y de «Constancia»: en la consulta (`coalesce` con la fecha de saldo inicial), la respuesta, la hoja de Excel
(«Fecha del documento», «Fecha de la constancia») y la tabla del cliente. En la hoja, `filaDeTotal` necesita **dos celdas vacías más** o los totales quedan en otra columna. En una de saldo inicial, «Documento» muestra
`referencia_de_saldo_inicial` en vez de quedar vacío. Sigue siendo un reporte: imprime y exporta, no importa.

### 10. Pantallas

- **Registrar constancia.** Una función pura en `edicion-de-constancia.ts` calcula los meses con `fechaDelDocumento`, la fecha escrita y las dos opciones de la sesión; repite `mesDeLaRegla` y la prueba con la misma tabla de casos que el
  servidor. Mismo mes: solo el texto. Meses distintos: las dos opciones con la de la regla marcada; el motivo aparece al escoger la otra. «Elegir otro mes» queda como salida secundaria.
- Mientras el usuario no cambie nada se manda `mesElegido` nulo. Con el error `elegir`, la ventana usa `detalles`: ninguna opción marcada, se dice cuál está declarada y, si `bloquea`, se muestra el texto de reabrir en vez de permitir guardarla.
- Cambiar la fecha de la constancia borra la elección, el motivo sugerido y lo que se sabía de los meses declarados.
- Facturas de varios meses: opción «Cada una en el mes de su factura», con el monto por mes, y «Todas en el mes de la constancia». Con ISR no se ofrece elegir.
- **Detalle de la constancia:** «Factura: … Constancia: … Se resta en: …» por retención.
- **Lista de retenciones:** la de IVA sin constancia dice «Sin constancia: todavía no se resta» en lugar de «Cuenta en noviembre».
- **Datos fiscales del cliente:** con «Sector público» escogido se muestra la ayuda «Organismos del Estado, sus entidades descentralizadas y autónomas, y sus empresas. Las municipalidades no entran.»
  (`textos-fiscales-de-cliente.ts` y `SeccionFiscalDeCliente.vue`, debajo de `agenteAyuda`).
- **Cambiar período:** no ofrece meses anteriores al de la factura, y la acción no sale en las de factura especial ni en el IVA sin constancia (el cambio no tendría efecto). El resumen muestra
  «Factura: … Constancia: … Se resta en: …» (IVA; la fecha de la constancia se lee aparte con `apiConstancias.obtener`) o «Factura: … Cuenta en: …» (ISR, sin pedir la constancia). Mientras la fecha llega o si la lectura falla,
  se muestra la de la factura y se deja guardar; si falla, «No se pudo leer la fecha de la constancia.» y no salen las notas que dependen de ella; la respuesta tardía de otra retención se descarta.
  Al escoger un mes distinto del actual salen, sin bloquear: con IVA, el texto de la opción del mes (factura o constancia, si son distintos), `otroMes`, `declaracionSugerida` y `saldoInicial`; con ISR, solo
  «… no es el mes de la factura, que es donde se descuenta el ISR retenido. Confírmelo con su contador.» La ayuda dice que un mes declarado se rectifica en la SAT y, con el control encendido, se reabre antes.
- **Informar una retención:** en línea aparte, «Si la operadora de tarjeta le retuvo IVA, todavía no se anota aquí. Guarde su constancia mensual y réstela en su declaración con su contador.»
- Los textos nuevos van en `textos-de-retenciones.ts`; `periodoAplicaIva` y `periodoDeclarado` se reemplazan. La página y los componentes respetan el tope de líneas: las opciones del mes salen a `OpcionesDelMes.vue`.

### 11. Permisos y convivencia

- **Permisos:** los de hoy. Escoger el mes al registrar, `retenciones.constancias`; cambiarlo después, `retenciones.ajustar`; las opciones, `configuracion.gestionar` (solo superacceso).
- **Ventas y cobros:** no cambia. Sus órdenes conservan la forma y el aviso de CXC-6 al cobrar se queda.
- **Contabilidad:** no cambia. El mes de aplicación es fiscal y no mueve ninguna partida.
- **Al unir CXC-5:** su `MarcarRetencionDescontada` llama a `periodoQueBloquea` con un solo argumento; pasarle la fecha de inicio leída con `datosDeLaEmpresa`, nunca `null`: ahí también llegan saldos iniciales.
- **Al unir CXC-1s:**
  - **Privilegios:** sumar `baja_sin_cartera_id` a `actualizarSolo` de `libro_de_ventas.retenciones_recibidas` en `restricciones-de-ventas-y-cobros.ts`. Si falta, el primer ingreso a la cartera de un
    documento con retenciones da `42501` (error 500), y Git no lo muestra como conflicto. Correr la prueba de ese ingreso.
  - **Migración:** las dos ramas usan `0009`; la que se una segundo se regenera con el número siguiente. Si es la de LV-9, volver a poner a mano el `UPDATE` antes de los dos `check` y el `INSERT` al final (§2).
  - **Casos de uso:** agrega dependencias a los mismos de retenciones; conservar las de los dos lados.
- **Al unir AUD-1:** encender el control pedirá motivo. Hoy la ruta ignora el cuerpo, así que las pruebas nuevas mandan `{ motivo: '…' }` desde ya y sirven antes y después.
- **Al unir VCJ-8:** también agrega variables a `configuracion.ts` de este módulo; se quedan todas, y las dos partes de `restricciones-de-ventas-y-cobros.ts`.

### 12. Pruebas

Los dieciocho casos del punto 10 de la respuesta y los diez del punto 6 de los hallazgos (19 a 28), cada uno con **las dos opciones** cuando el resultado depende de ella, sin apoyarse en el predeterminado:

| Nivel | Casos |
|---|---|
| Dominio | 1, 2, 4, 5, 6, 7, 8, 9, 12, 13; constancia con fecha de un mes anterior al de la factura; `periodoQueBloquea` en sus tres excepciones y en el mes de la fecha de inicio; 25 y 26, esta solo la valoración (`valorarRetencionInformada`), 27 (retenciones esperadas); una empresa agente y pequeño contribuyente recibe primero el aviso de su régimen |
| Casos de uso | 3 y 14 con el control apagado y encendido; 10; 15; el motivo solo cuando el mes no es el de la regla; auditoría `corregir` con el mes propuesto; ISR sin elección; factura especial sin cambio de período; 24, también por la orden de la cartera y sin fecha de inicio; 25 se guarda; 26 se rechaza hasta CXC-5t; singular y plural de los dos errores de §8 |
| API con PostgreSQL | 2, 3 (la foto queda en Q1,820.00), 11 (motivo, `configurar`, recurso permanente y nada movido), 13, 16, 17, 18; ajustar, anular y cambiar de período el **ISR de un saldo inicial** con el mes de su factura declarado y el control encendido; 19 a 23 (el 21 completo: anular, mover la fecha, registrar la factura y repetir la nota con su número; el 22, con Ventas y cobros apagado); 28; dos empresas de la misma cuenta con opciones distintas |
| Base | Los dos `check`; la aplicación no puede cambiar `fecha_de_saldo_inicial`, `cliente_id` ni `base` (42501); todos los métodos del repositorio siguen pasando con la restricción |
| Libro de compras | La foto no guarda `avisos`; el aviso sale en la ficha y al declarar; un respondedor sin `avisos` funciona |
| Cliente | La misma tabla de `mesDeLaRegla`; opción que no llega: sin marcar; los dos errores; borrar la elección al cambiar la fecha; «Cambiar período»: privado y Estado en cada mes, constancia anterior a la factura, saldo inicial, ISR, sin nota sin cambiar de mes, acción oculta en el IVA sin constancia, fallo y respuesta tardía al leer la constancia, y la ayuda |

Cambian las pruebas que fijan la regla actual (punto 8 de la respuesta), `casos-uso-de-retenciones-informadas.prueba.ts` (V-3), `modulo.prueba.ts` (los dos predeterminados, con su texto), la de reportes y `tablas-de-reportes.prueba.ts`, y los dobles de `dobles-de-retenciones.soporte.ts`.

### 13. Orden de los commits

| # | Commit | Rol |
|---|---|---|
| 1 | Columna, `check`, migración, privilegios y `fechaDelDocumento` en la retención y su DTO, sin cambiar ninguna regla | backend |
| 2 | Las dos variables con sus etiquetas (`factura` para los privados y `constancia` para el Estado), el lector, y el mes según la regla al registrar la constancia (§4 y §5) | backend |
| 3 | Cambiar período, anular constancia y las excepciones de `periodoQueBloquea` | backend |
| 4 | Aviso al declarar, en el contrato, Libro de ventas y Libro de compras | backend |
| 5 | Fecha de inicio (las tres revisiones y la regla al informar un saldo inicial, §8) y reporte con su Excel | backend |
| 6 | V-3: empresa que es agente de retención (§15) | backend |
| 7 | Pantallas, con la ayuda de «Sector público» | frontend |

Las correcciones a los documentos (punto 8 de los hallazgos), que iban con el commit 1, ya están hechas con este diseño.

### 14. Decisiones de este diseño

| Decisión | Motivo |
|---|---|
| El mes del ISR se conserva, aunque alguien lo hubiera cambiado antes | La respuesta dice «igual que hoy»; moverlo en silencio podría tocar un mes declarado |
| Un solo código de error con `razon` | La ventana atiende las dos situaciones en el mismo lugar |
| Sin ruta para consultar antes los meses | El error ya trae todo y no obliga a otra llamada en cada tecla |
| El aviso cuenta por el mes del documento | Es el mes en que se restaría; el período de una retención sin constancia no significa nada |
| Un documento del libro anulado por error interno no impide mover la fecha de inicio | No aparece en el libro ni en la declaración |
| Adelantar la fecha de inicio se rechaza si deja notas o retenciones de saldo inicial mal clasificadas (respuesta del representante, 2026-12-23) | Es integridad del libro, no una opción; Libro de compras ya lo hace |
| La marca de indebida del Estado no bloquea ni lleva opción (respuesta del representante, 2026-12-23) | El dinero ya se descontó: negarse a registrarlo dejaría la cartera descuadrada |

### 15. V-3: empresa que es agente de retención de IVA

Cambia `valorarRetencionInformada` (`dominio/retenciones/avisos-de-retenciones.ts`). Sin migración, columna ni permiso.

| Quién retiene | ¿Se propone? | ¿Indebida? | Aviso |
|---|---|---|---|
| Tarjeta (`iva_tarjeta`) | No, y tampoco se puede informar hasta CXC-5t: nace de la liquidación de la operadora. LV-9 solo deja lista su valoración | No | Ninguno |
| El Estado (`iva_sector_publico`) | No | Sí | «Retención indebida: su empresa también es agente de retención del IVA y entre agentes no se retiene. Muéstrele al comprador su calidad de agente. Si ya tiene la constancia, regístrela y consulte con su contador.» |
| Cliente privado agente | No | Sí, como hoy | El de hoy |

- **Orden:** primero la contradicción con el régimen (pequeño contribuyente), como hoy; después, si la empresa es agente en ese mes, la tabla. El ISR no cambia.
- Se quita `AVISO_ENTRE_AGENTES` y se reescribe el comentario de la función, que cita la regla provisional. `retenciones-esperadas.ts` no cambia: ya no propone IVA a una empresa agente.
- La marca solo avisa: con constancia, la retención se resta en el mes de la regla. Lo ya registrado no se recalcula.
- **Fundamento:** Decreto 20-2006, art. 9. El art. 52 del Acuerdo Gubernativo 5-2013 queda por cotejar y no se cita en el código ni en la pantalla.
