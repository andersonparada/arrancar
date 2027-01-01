# Diseño de Inventarios — arquitecto de datos, 2026-11-18

_Agente `arquitecto-de-datos`. Base contable y fiscal: `dictamen-inventarios-2026-11-18.md` (contador-guatemala, mismo
día, «correcto con ajustes»). Aterriza la segunda parte del punto 8 de `docs/HOJA-DE-RUTA.md` («Activos fijos e
Inventarios»). **Nada de esto se programa hasta que el usuario responda §17.** Lo que el arquitecto no comparte del
dictamen, o que el código ya resolvió de otra forma, va marcado **[corrige el dictamen]** y pasa a §18 para que lo valide
el contador._

_**Estado (2026-11-18).** Aprobado por el usuario (respuestas al final). Ya incluye: (1) la **validación del contador**
`dictamen-inventarios-validacion-2026-11-18.md` (V-1 a V-11 y las decisiones del arquitecto; §18), que **corrige** la
absorción de costos con promedio (V-2), la fecha desde la que rige un cambio de método (V-1), los regímenes con débito de
IVA (V-3), los tipos de inventario frente a la SAT (V-4), `error_de_registro` (V-6), el descarte en la bandeja (V-8 y
P-2 a: quitar la marca en el libro), los traslados neutros para el costeo y la devolución con PEPS dentro del orden del
día, y el saldo por bodega del kardex para el bodeguero; y (2) la **integración con Activos fijos** (AFI-0,
`diseno-integracion-activos-fijos-e-inventarios.md`): los bienes de uso no entran a Inventarios aunque se guarden, y el
aviso del umbral de capitalización (I-11 a). Lo que entra por la validación va marcado **(V-n)** y lo de la integración
**(AFI)**. P-1, P-3 e INV-A16 ya tienen respuesta (2026-11-23, al final). Queda abierta INV-P14 (§17)._

Sirve a empresas de **cualquier rubro y régimen**: nada aquí supone fincas, ganado, régimen de IVA o ISR, ni que la
empresa sea agente de retención. El kardex y el costeo son iguales para todas; lo que depende del régimen (si el faltante
genera débito de IVA, si el reporte semestral obliga) se lee de `libro_de_compras.datos_fiscales_de_empresa` (con su
vigencia), como hacen Caja chica, CP4 y Activos fijos, y se presenta como **aviso**, nunca como bloqueo. Solo el régimen
de IVA `general` lleva débito (V-3).

**Ya decidido y que no se vuelve a preguntar:**

| Tema | Decisión | Fuente |
|---|---|---|
| Métodos admitidos | Promedio ponderado y PEPS; **nunca UEPS** | ISR art. 41; NIIF Pymes 13.18; dictamen §1.1 |
| Consistencia del método | Fijo desde el primer movimiento; cambiarlo exige la autorización previa de la SAT | ISR art. 41; dictamen §3 |
| Costo de la compra | `costoDeLinea = total − iva + iva_no_acreditable` (el IVA no acreditable y el IDP van al costo) | `calculo-de-linea.ts`; `diseno-activos-fijos.md`; dictamen §1.2 |
| Moneda | El inventario es partida **no monetaria**: queda al tipo histórico en GTQ y nunca entra al diferencial | `diseno-multimoneda.md` §2.5; dictamen §4 |
| Carga inicial | Una sola fecha de corte por empresa; saldos iniciales solo con la carga **abierta**; cada módulo responde la «pregunta a todos» del cierre | `HOJA-DE-RUTA.md`; `diseno-em2-cierre-de-la-carga.md` |
| Ubicación | Localidades y departamentos de Empresas (el departamento puede ser de toda la empresa o de una localidad) | `empresas.localidades`, `empresas.departamentos` |
| Destino único del documento | Un documento del libro va a **un** destino de pago (Cuentas por pagar, Caja chica o Cuentas por liquidar); Inventarios **no** es un destino de pago: lee las **líneas** | `libro-de-compras.contratos.ts` |
| Módulos de rubro | Ganadería y Cultivos dependerán de los generales, nunca al revés | `HOJA-DE-RUTA.md` punto 9 |

## 0. La propuesta en una página

- **Un módulo nuevo**, `inventarios` (esquema `inventarios`), con `dependeDe: ['libro-de-compras']` (trae `terceros` de
  forma transitiva) (INV-A1). No depende de Bancos, Cuentas por pagar, Caja chica ni Activos fijos, y no se importa con
  ninguno (§15).
- **Catálogos por empresa** (INV-A2): unidades de medida, categorías, **artículos** (con su tipo de inventario para el
  reporte semestral, su unidad base, conversiones, lote y vencimiento opcionales) y **bodegas** (varias por localidad,
  INV-P5), con **alcance por registro propio por bodega** (INV-A3): el bodeguero ve y mueve solo su bodega.
- **Un solo kardex** (`movimientos`) para todo lo que cambia cantidades o valor, agrupado en **documentos de inventario**
  numerados: saldo inicial, recepción de compra, entrada manual (producción propia, donación recibida, aporte),
  devolución a proveedor, rebaja de costo (nota de crédito), costo adicional (flete, DAI), salida por consumo (con su
  destino: localidad, departamento, concepto de gasto, obra o mantenimiento de un activo fijo), salida especial (retiro
  del dueño, donación, muestra), traslado (salida y entrada ligadas, con tránsito opcional) y ajuste aprobado.
- **Costeo por artículo y empresa** (INV-A4), no por bodega: promedio ponderado móvil o PEPS con capas (INV-P1 b); el
  método vive en una tabla con historia (`metodos_de_costeo`), no en la configuración, para registrar la autorización de
  la SAT cuando se cambie (rige desde el **1 de enero del año siguiente** a la autorización, V-1). **Existencias
  negativas: nunca** (INV-P4), comprobado en toda la línea del tiempo. Los **traslados son neutros** para el costeo de la
  empresa: no cambian cantidad ni valor del artículo ni crean capas (§7.2).
- **Movimientos con fecha anterior** dentro de meses abiertos **recalculan hacia adelante** el costo de las salidas del
  artículo (INV-A5), con un registro del recálculo y un evento con las diferencias para Contabilidad.
- **Bandeja «Por recibir»** (como la de Activos fijos): las líneas del Libro de compras marcadas **inventario** con costo
  sin recibir. Una línea se reparte entre uno o varios artículos con su cantidad, y se puede recibir en partes. Las
  notas de crédito sobre facturas recibidas aparecen ahí como devolución o rebaja. **Descartar** una línea **quita la
  marca de inventario en el libro** (V-8, P-2 a), así el libro y el kardex no se contradicen.
- **Ajustes** (faltantes y sobrantes) con causa, soporte (acta, denuncia) y **aprobación** (INV-A6); el faltante sin causa
  exceptuada avisa «hay que facturar» y guarda la FEL emitida afuera (INV-P7 a).
- **Inventario físico** por bodega: existencia teórica congelada, conteo desde el teléfono por código o código de
  barras, diferencias que se vuelven un ajuste por aprobar, y acta imprimible.
- **Cierre mensual** por empresa (como la depreciación de Activos fijos): congela las existencias valuadas del mes; nada
  con fecha de un mes cerrado se mueve; se reabre solo el último, con permiso, motivo y auditoría.
- **Deterioro a VNR** (INV-P10 a) en una tabla aparte del kardex: el costo fiscal no se toca.
- **Reportes**: kardex, existencias valuadas a una fecha, por vencer, rotación, **reporte semestral** (cuando se tenga la
  plantilla oficial, INV-P8) y el detalle de inventario del **Libro de inventarios**.
- **Fuera del módulo**: Libro de compras gana la marca **inventario** en la línea y en el concepto de gasto, excluyente
  con la de activo fijo (paso INV-0); Activos fijos, si está activo, recibe los materiales que van a una obra (orden por
  el mediador, §4.3); el **préstamo de herramientas pasa a Activos fijos** (INV-P3, corrige `PLAN.md` §6). Los **bienes
  de uso** (tractores, sillas, equipo de reserva y repuestos importantes) **no entran** aunque se guarden en una bodega:
  son activos fijos en la bodega de activos (AFI, I-1 a); Inventarios solo avisa si un repuesto o suministro cuesta más
  que el umbral de capitalización (I-11 a).
- **Fuera de v1**: identificación específica por serie, salida por venta y devolución de cliente (llegan con Ventas),
  entrada de cosecha automática (llega con Cultivos), consignación y mercadería pignorada, costo estándar, emitir la FEL.

## 1. Lo encontrado en el código y la base (verificado contra `main` el 2026-11-18)

1. **Líneas del libro** (`libro_de_compras.lineas_de_documento`): `tipo in ('bien','servicio')`, `es_activo_fijo`,
   combustible (`vigencia_de_combustible_id`, `galones`), montos fijos (`total`, `base`, `iva`, `iva_no_acreditable`,
   `idp`, `exento`, `otros_impuestos`). **No hay cantidad, unidad ni artículo** por línea, y la línea no tiene un único
   `(id, documento_id, empresa_id)` (el diseño de Activos fijos lo agrega en AF-0). El documento **no se edita**: se
   anula o se elimina.
2. **Conceptos de gasto** (`libro_de_compras.conceptos_de_gasto`): `tipo_por_omision`, `es_producto_agropecuario`,
   `es_activo_fijo` (propone la marca de la línea), único `conceptos_de_gasto_id_empresa_unico`. La base de desarrollo
   tiene 35 conceptos.
3. **Documentos del libro**: `destino in ('cuentas-por-pagar','caja-chica','cuentas-por-liquidar')`; único
   `documentos_id_empresa_unico (id, empresa_id)`. Caja chica (`comprobantes.documento_de_compra_id`) y Cuentas por
   liquidar (`gastos.documento_de_compra_id`) apuntan al **documento** del libro, no a sus líneas: la marca de inventario
   en la línea vale igual para los tres destinos sin tocar esos módulos.
4. **Avisos del libro**: `libro-de-compras.documento_por_anular` y `…_por_eliminar` llegan a **todos** los módulos que
   escuchan (cada uno filtra); un error del que escucha deshace la anulación; el mediador salta a los módulos inactivos.
5. **Empresas**: `localidades` con alcance propio (`ALCANCE_DE_LOCALIDADES`), `departamentos` con localidad opcional,
   ambos con su único `(id, empresa_id)`; `cargas_iniciales` (fecha de inicio, cerrada); orden
   `empresas.obtener_carga_inicial`, pregunta `empresas.revisar_cierre_de_carga` (`RevisionDeCierreDeModulo`, hasta 200
   cifras) y aviso `empresas.fecha_de_inicio_por_cambiar`. `mediador.preguntarATodos` ya existe.
6. **Alcance por registro** (`core/base-datos/alcance.ts`): `politicasDelRegistroConAlcance`, `politicaPorAlcance`,
   `politicaPorAlcanceOpcional` (la fila con la columna nula se ve), `politicasDeTablaDeAccesos`, disparador
   `core.asignar_registro_al_creador` y la ventana `operadorParaAsignar`. Caja chica lo usa por fondo (`accesos_a_fondos`).
7. **Correlativos** (`core.correlativos`: `empresa_id`, `clave`, `anio`, `siguiente`), **archivos** (`core.archivos` con
   `recurso_dueno`, PDF revisado con qpdf) y **auditoría** (`AccionAuditada`: `eliminar`, `inactivar`, `reactivar`,
   `anular`, `devolver`, `corregir`, `reabrir`, `cerrar`, `descartar`, `autorizar`, `asignar`, `quitar`, `adjuntar`,
   `ajustar`…; `core.recursos_de_auditoria_permanente` desde la migración del core 0024).
8. **Datos fiscales de la empresa** (`libro_de_compras.datos_fiscales_de_empresa`): `regimen_iva`, `regimen_isr`
   (`utilidades` por omisión), con `vigente_desde`.
9. **Activos fijos** está **aprobado** y en programación (`diseno-activos-fijos.md`; AF-0 y AF-1 hechos). Ya recoge
   INV-P3 a (el préstamo de herramientas es suyo) y la integración de los bienes de uso en bodega (AFI).
10. **Base de desarrollo** (solo leída, 2026-11-18): no existe el esquema `inventarios`; 0 líneas en el libro, 1
    localidad, 0 departamentos. **No hay datos que convertir.** Última migración del libro: `0036_cp5_constancias_pendientes`.

## 2. Alcance

| Entra en v1 | No entra (y dónde va) |
|---|---|
| Artículos de cualquier tipo de inventario: mercadería, materia prima, suministros e insumos de consumo interno, producto en proceso y terminado (cuando entran con valor manual), repuestos menores, empaques | Producción y costeo de transformación (NIIF 13.8-13.11): módulo de **Producción** o **Cultivos** |
| Bodegas por localidad con su responsable y alcance por bodega | Préstamo de herramientas y equipo: **Activos fijos** (INV-P3) |
| | **Bienes de uso** (tractores, sillas, computadoras, equipo de reserva y repuestos importantes), aunque estén guardados: **Activos fijos**, en su bodega de activos (NIIF para las Pymes 17.2 y 17.5; AFI, I-1 a e I-6 a). La línea del libro se marca Activo fijo, no Inventario |
| Promedio ponderado móvil y PEPS, con historia del método y su autorización de la SAT | Identificación específica por serie (INV-P1 c): paso posterior |
| Unidades y conversiones por artículo; lotes y vencimientos opcionales por artículo | Salida por venta, devolución del cliente, consignación: **Ventas** (futuro) |
| Recepción desde las líneas del libro (parcial o total), devolución a proveedor, rebajas por nota de crédito, costos adicionales repartidos | Emitir la FEL del faltante, del retiro o de la donación (INV-P7): **Ventas/FEL**; en v1 se transcribe la emitida afuera |
| Salidas por consumo con destino; salidas especiales (retiro del dueño, donación, muestra) con aviso de IVA | Cosecha automática desde **Cultivos** y animales: **Ganadería** (el ganado no se lleva por cabeza aquí) |
| Traslados entre bodegas de la **misma** empresa, con tránsito opcional y boleta | Traslado entre empresas: **no existe** (es una venta, dictamen §3) |
| Ajustes con causa, soporte y aprobación; inventario físico con acta | Partidas contables: **Contabilidad** escuchará los eventos de §9 |
| Cierre mensual, deterioro a VNR manual, saldos iniciales con Excel | Costo estándar y método minorista (NIIF 13.16) |
| Reportes: kardex, existencias valuadas, por vencer, rotación, reporte semestral, detalle para el Libro de inventarios | Alertas por correo o WhatsApp de vencimientos (PLAN §6): llegan con el correo saliente y Tareas; en v1 el aviso está en la pantalla y en el reporte |

## 3. Modelo

### 3.1 Qué es cada cosa

| Concepto | Qué es | Dónde vive |
|---|---|---|
| **Unidad** | Unidad de medida de la empresa (lb, qq, galón, caja), con su magnitud y su factor a la unidad de referencia de esa magnitud | `unidades` |
| **Categoría** | Agrupa artículos para buscar y reportar; propone el tipo de inventario | `categorias` |
| **Artículo** | Lo que se cuenta y se valúa. Tiene una **unidad base** (todo se guarda en ella), su tipo de inventario y si maneja lotes o vencimiento | `articulos`, `conversiones` |
| **Lote** | Grupo físico del mismo artículo con su vencimiento. **No es una capa de costo** (dictamen §4) | `lotes` |
| **Bodega** | Lugar físico donde hay existencias; de una localidad (o de toda la empresa), con responsable; recurso con alcance | `bodegas`, `accesos_a_bodegas` |
| **Documento de inventario** | Cada operación numerada (recepción, salida, traslado…) con su fecha, su bodega y su estado | `documentos` |
| **Movimiento** | Una línea del kardex: un artículo, una bodega, un lote, cantidad con signo y valor con signo | `movimientos` |
| **Existencia** | Cantidad actual por bodega, artículo y lote (caché que mantienen los casos de uso) | `existencias` |
| **Saldo del artículo** | Cantidad y valor del artículo en toda la empresa, y su costo promedio (caché) | `saldos_de_articulos` |
| **Capa** | Con PEPS: lo que queda de cada entrada, a su costo | `capas`, `consumos_de_capas` |
| **Ajuste** | Faltantes y sobrantes con causa y soporte; al aprobarse genera su documento | `ajustes`, `lineas_de_ajuste` |
| **Conteo** | Inventario físico de una bodega | `conteos`, `lineas_de_conteo` |
| **Cierre** | El mes de una empresa con sus existencias valuadas congeladas | `cierres`, `existencias_al_cierre` |
| **Deterioro** | Estimación contable a VNR y su reversión, fuera del kardex | `deterioros` |

### 3.2 Costeo por artículo y empresa (INV-A4)

El costo promedio (o las capas PEPS) se lleva **por artículo en toda la empresa**, no por bodega. La bodega solo dice
**dónde** están las cantidades. Así:

- Un traslado **no cambia** ningún costo (dictamen §3: «no tienen efecto fiscal ni partida»), ni siquiera con PEPS: sus
  dos mitades son **neutras** para el costeo de la empresa (no cambian `C` ni `V`, no crean ni consumen capas; §7.2,
  validación §2.5). Solo mueven cantidades entre bodegas.
- El reporte semestral y el Libro de inventarios dan **un** costo unitario por artículo, que es lo que pide la SAT.
- El valor por bodega es `cantidad en la bodega × costo promedio de la empresa` (con PEPS, el mismo costo medio de las
  capas vigentes); el último renglón absorbe el redondeo para que la suma por bodega dé el valor del artículo. Lo que
  está **en tránsito interno** (traslado con tránsito sin recibir) sigue en la cantidad y el valor del artículo y sale en
  su propio renglón «En tránsito interno» (§5.19), en la clase de inventario del artículo.

La alternativa, promedio **por bodega**, la usan los ERP para empresas con sucursales que se evalúan por separado; aquí
complicaría los traslados (llevarían costo) y no lo pide ninguna regla fiscal. Queda como INV-A4 b.

### 3.3 Métodos y su historia

- `metodos_de_costeo` guarda el método de la empresa **desde** un mes. La primera fila se elige en Administración
  («Política de costeo») antes del primer movimiento; si nadie la eligió, el primer movimiento la crea con el valor de
  la variable `inventarios.costeo.metodo_inicial` (`promedio_ponderado`). Con el primer movimiento se marca `fijado_en`
  y ya no se edita.
- **Cambiarlo** (`CambiarMetodoDeCosteo`, permiso propio) crea una fila nueva con el número y la fecha de la
  **autorización de la SAT** (obligatorios) y su archivo opcional. **Desde cuándo rige (V-1)**: el **1 de enero del año
  siguiente** al de la autorización (ISR art. 41; reglamento AG 213-2013 art. 31: «regirá a partir del ejercicio
  inmediato siguiente»): `desde = make_date(extract(year from autorizacion_sat_fecha) + 1, 1, 1)`, **calculado**, nunca
  escrito a mano; check `autorizacion_sat_fecha < desde`. Al pasar de promedio a PEPS, la existencia de cada artículo
  al 31 de diciembre forma una sola capa al costo promedio; de PEPS a promedio, el promedio es valor ÷ cantidad de las
  capas.
- **Autorización registrada tarde (V-1)**: si al registrarla ya hay movimientos con fecha `>= desde`, se acepta **solo
  si todos los meses desde `desde` están abiertos**; entonces se **recalcula** cada artículo con movimientos desde el 1
  de enero con el método nuevo (recálculo de §7.3 con causa `cambio_de_metodo`, que publica `inventarios.costo_recalculado`
  con las diferencias de las salidas). Si algún mes está cerrado, el error `cambio_de_metodo_con_meses_cerrados` dice
  **cuáles** hay que reabrir (de uno en uno, del último hacia atrás, INV-A15).
- **El ajuste por el cambio (V-1, pregunta P-1)**: la ley pide «los ajustes pertinentes» y la NIIF para las Pymes
  10.11-10.12 aplica el cambio hacia atrás salvo que sea impracticable. En v1 (**P-1 = a, respondida por el
  usuario el 2026-11-23**) el valor de la existencia **no cambia** al pasar de método (una sola capa al promedio) y el contador hace el
  ajuste en Contabilidad con lo que diga la resolución; solo se publica `inventarios.metodo_cambiado`. La opción P-1 b, que no
  entra en v1 (cargar las capas reales al pasar a PEPS con un ajuste hacia utilidades acumuladas), haría falta una tabla de capas de
  apertura del cambio y un evento con la diferencia; queda descrita en §19.
- Un método **por categoría** (INV-P2 b) se dejaría con una columna `categoria_id` nula en la misma tabla; no entra en
  v1.

### 3.4 Unidades y cantidades

- Cada empresa tiene su catálogo de unidades, sembrado la primera vez que se lista (como `SembrarConceptosDeGasto`):
  Unidad, Docena, Libra, Kilogramo, Onza, Quintal (100 lb), Arroba (25 lb), Tonelada métrica, Galón, Litro, Mililitro,
  Metro, Caja, Fardo, Saco, Bolsa, Botella. Las de una misma **magnitud** (masa, volumen, longitud) traen su factor a la
  unidad de referencia (libra, galón, metro), así un artículo en libras acepta quintales sin configurar nada.
- Las demás (caja, fardo, saco) dependen del artículo: «caja de 24», «saco de 50 kg». Van en `conversiones` por artículo
  (cuántas unidades base hay en una).
- **Cantidad**: `numeric(14,4)` en la unidad base; se guarda también la cantidad **como se escribió** y su unidad, para
  mostrar el documento igual que el papel. **Costo unitario**: `numeric(15,6)` en la unidad base. **Totales**:
  `numeric(14,2)`.
- En el código: cantidades en **diezmilésimas enteras**, costos unitarios en **millonésimas enteras** y dinero en
  centavos; los productos y divisiones se hacen con `BigInt` y se redondean al final (mitad hacia arriba), nunca con
  números de coma flotante. `numeric(15,6)` cabe en un entero seguro de JavaScript; sus productos no, por eso `BigInt`.

### 3.5 Bodegas y alcance (INV-A3)

- Una bodega pertenece a una **localidad** (o a toda la empresa si la empresa no usa localidades) y una localidad puede
  tener varias (INV-P5 b). Lleva responsable (texto con usuario opcional, como el custodio de Caja chica).
- **Alcance propio** `inventarios.bodegas` (tabla `inventarios.accesos_a_bodegas`, permiso `inventarios.bodegas.ver-todas`
  y ventana de asignación con `inventarios.bodegas.asignar`): quien crea una bodega queda asignado (disparador del core)
  y el responsable con usuario se asigna al guardarla. Es más fino que el alcance por localidad: en una finca, el
  encargado de combustible no tiene por qué ver la bodega de agroquímicos.
- Lo que el usuario no ve, no lo puede mover: documentos, existencias, ajustes y conteos llevan la política de alcance
  sobre su `bodega_id` (con `with check`), así que no se puede sacar, ajustar ni contar en una bodega ajena.
- Un **traslado sin tránsito** exige ver las dos bodegas; **con tránsito**, el que envía solo ve la de origen y la
  entrada la registra quien recibe en la de destino (§6.7).

### 3.6 Documentos y movimientos

| Clase de documento (`documentos.clase`) | Movimientos | Costo de cada movimiento |
|---|---|---|
| `saldo_inicial` | Entradas | El escrito (con PEPS, una capa por renglón con su fecha real) |
| `recepcion_de_compra` | Entradas, cada una ligada a una línea del libro | Parte del costo de la línea (Σ por línea ≤ `costoDeLinea`) |
| `entrada_manual` | Entradas, con causa `produccion_propia`, `donacion_recibida`, `aporte`, `otra` y soporte escrito | El escrito (no puede ser cero salvo `donacion_recibida` con aviso) |
| `devolucion_a_proveedor` | Salidas, cada una ligada a la entrada de la recepción que devuelve | Al costo unitario de esa entrada. Con PEPS rebaja **su propia capa** (§7.4) |
| `rebaja_de_costo` | Solo valor (cantidad 0), por una nota de crédito sin devolución física | Se reparte entre las entradas de la factura (§7.5) |
| `costo_adicional` | Solo valor, repartido entre recepciones elegidas | Por valor, cantidad, peso o a mano (§7.5) |
| `salida_por_consumo` | Salidas, con destino (§3.7) | Del método |
| `salida_especial` | Salidas, con causa `retiro_del_dueno`, `donacion`, `muestra` | Del método; aviso de IVA (§6.8) |
| `salida_de_traslado` / `entrada_de_traslado` | Una salida en el origen y una entrada en el destino, ligadas (movimientos de tipo `traslado`) | **Neutros** (validación §2.5): no cambian el costo ni el valor del artículo; su costo unitario es **informativo** (el vigente de la empresa en ese punto) |
| `ajuste` | Salidas (faltantes) y entradas (sobrantes) de un ajuste aprobado | Faltante: del método. Sobrante: el costo de la última entrada con costo real (§7.4, V-5). `error_de_registro`: el costo unitario de la **salida que corrige** (V-6) |

Reservadas para módulos futuros (el `check` las admitirá cuando lleguen, con su migración): `salida_por_venta`,
`devolucion_de_venta` (Ventas) y `entrada_de_produccion` (Cultivos, Producción).

### 3.7 Destino de la salida por consumo

Cada salida por consumo dice **para qué** fue (dictamen §4: «destino obligatorio»):

| `destino` | Datos | Para |
|---|---|---|
| `gasto` | `concepto_de_gasto_id` (del libro, obligatorio, propuesto por el artículo), `localidad_id` y `departamento_id` (opcionales, centro de costo) | Insumos y suministros que se gastan; Contabilidad sacará la cuenta del concepto |
| `obra_de_activo_fijo` | `activo_fijo_id` (sin llave, §4.3) | En pantalla: **«Obra o uso propio (activo en construcción)»** (AFI). Materiales que forman parte de una obra en construcción (NIIF 13.21) y mercadería que la empresa toma para su uso (un distribuidor que se queda con un tractor: I-10 a; el activo se da de alta en construcción y luego queda disponible). Solo con Activos fijos activo |
| `mantenimiento_de_activo_fijo` | `activo_fijo_id` y `concepto_de_gasto_id` | Repuestos menores y lubricantes de una máquina: es gasto, ligado al activo para su historial (y para el futuro Maquinaria) |
| `otro_modulo` | **Solo por la orden** `inventarios.registrar_salida_para_otro_modulo` (INV-GA): el módulo de destino y su referencia son `modulo_de_origen` y `documento_de_origen_id` del documento (siembra, lote de ganado, aplicación sanitaria). `concepto_de_gasto_id` opcional (con él Contabilidad lleva la salida a gasto; sin él, el módulo la capitaliza). No se ofrece en la ventana de salida y solo se anula desde su origen | Ganadería (GAN-10); Cultivos, cuando lo pida |

El destino va en el **documento** (una salida = un destino); si una requisición abarca varios destinos, son varias
salidas.

### 3.8 Ciclo de un documento

```
               anular (mes abierto)
vigente ─────────────────────────────► anulado
```

- Todo documento nace **vigente** y sus movimientos entran al kardex al guardarse. No hay borradores en el kardex: lo
  que necesita aprobación (los ajustes) vive en `ajustes` hasta aprobarse.
- **Anular** solo en mes abierto, con motivo; sus movimientos quedan `vigente = false` y el costo se recalcula desde su
  fecha (§7.3). Si al quitarlos alguna existencia quedara negativa en alguna fecha, no se anula (`existencia_negativa`
  con el artículo y la fecha).
- **Nunca se elimina** un documento ni un movimiento: el kardex es evidencia (Código Tributario art. 47 y 112). En un mes
  cerrado se corrige con un ajuste o un documento nuevo.
- Un traslado en tránsito se anula entero (las dos mitades) si la entrada aún no se registró; recibido, se anula la
  entrada y luego la salida.

## 4. Cambios fuera del módulo

### 4.1 Libro de compras (paso INV-0, migración `00xx_inv_marca_de_inventario`)

| Cambio | Detalle |
|---|---|
| Marca en la línea | `lineas_de_documento.es_inventario boolean not null default false`; checks `lineas_de_documento_inventario_es_bien (not es_inventario or tipo = 'bien')` y `lineas_de_documento_un_solo_destino_del_costo (not (es_activo_fijo and es_inventario))`. Sin datos que convertir (0 líneas en desarrollo; en producción el relleno es `false`) |
| Marca en el concepto | `conceptos_de_gasto.es_inventario boolean not null default false` con los mismos dos checks (`conceptos_de_gasto_…`). El concepto **propone** la marca de la línea, como `es_activo_fijo`; la semilla perezosa no cambia (el usuario marca «Insumos agrícolas», «Alimento para ganado»… si los lleva en inventario) |
| Llave para referenciar líneas | `unique lineas_de_documento_llave_unica (id, documento_id, empresa_id)`: la misma de AF-0. **La crea el primero de los dos pasos que se programe**; el segundo la omite |
| Dominio, Zod y cliente | Casilla «Inventario (entra a una bodega)» en la línea, excluyente con «Activo fijo»; columna «Inventario» en el Excel de líneas del libro (si existe) y en la bandeja de DTE. Error `linea_con_dos_destinos_del_costo` |
| SAT-2237 y libro | **Sin cambio**: una línea de inventario es un **bien** (compras de bienes) |
| `DocumentoParaDestino` | Sin cambio (Inventarios no es destino de pago). CP4 sigue mandando a Operación lo pagado a un documento sin activo fijo, que es lo correcto para el inventario (NIIF 7.14) |
| Texto de ayuda de las casillas (AFI, INV-0c) | «**Activo fijo**: lo que la empresa va a **usar**, aunque lo guarde en bodega. **Inventario**: lo que va a **vender o consumir**». En el concepto de gasto, el mismo texto |
| Orden `libro-de-compras.cambiar_marca_de_inventario` (V-8, P-2 a; paso INV-5) | `{ lineaId, documentoId, esInventario, motivo }` → nada. La atiende el libro (Inventarios depende de él). Cambia **solo** `lineas_de_documento.es_inventario` de una línea de un documento **vigente**: quitarla deja la línea como gasto con su concepto; ponerla exige `tipo = 'bien'` y que la línea no sea activo fijo (`linea_con_dos_destinos_del_costo`). Audita en el libro `corregir` (recurso `libro-de-compras.documentos`, con la línea antes y el motivo). Se permite **aunque el período del libro esté cerrado**, porque la marca no cambia ninguna cifra declarada: el libro, el SAT-2237 y el flujo de efectivo no miran `es_inventario` (la casilla del SAT-2237 la decide `es_activo_fijo`). Es la diferencia con la marca de activo fijo, que sí cambia la casilla y por eso no se corrige (P-C de Activos fijos) |

La alternativa (INV-A9 b) es reemplazar `es_activo_fijo` por `naturaleza in ('gasto','activo_fijo','inventario')`:
más limpia, pero toca CP4, Caja chica, Cuentas por liquidar, el SAT-2237 y el diseño de Activos fijos. No vale el costo
en v1.

### 4.2 Core

| Cambio | Detalle |
|---|---|
| `core/contratos/inventarios.contratos.ts` | Eventos del bus (§9) y, cuando lleguen Ventas o Cultivos, sus órdenes |
| Auditoría permanente | La migración `0001` de Inventarios inserta en `core.recursos_de_auditoria_permanente` `inventarios.metodos-de-costeo` (el método vale mientras exista la empresa; ISR art. 41), `inventarios.cierres` e `inventarios.ajustes` (soporte de faltantes y su IVA mientras no prescriba; Código Tributario arts. 47 y 112), con su cita |
| `AccionAuditada` | Agregar `aprobar` (aprobar un ajuste) y `cambiar_metodo`. Si se prefiere no tocar el tipo, se usan `autorizar` y `corregir` (INV-A6 decide si hay aprobación) |

### 4.3 Activos fijos (solo si está activo; paso INV-AF, después de AF-3)

Inventarios **no depende** de Activos fijos ni Activos fijos de Inventarios: se hablan por el mediador.

| Contrato | Quién atiende | Para qué |
|---|---|---|
| Orden `activos-fijos.obtener_activo` (`{ activoId }` → código, descripción, estado o `null`) | Activos fijos | Validar el activo de una salida `obra_de_activo_fijo` (debe estar `en_construccion`) o `mantenimiento_de_activo_fijo` (no dado de baja) y mostrarlo |
| Orden `activos-fijos.recibir_costo_de_inventario` (`{ activoId, documentoDeInventarioId, fecha, montoCentavos }`) | Activos fijos | Crea un costo con `origen = 'inventario'` (valor nuevo del `check` de `activos_fijos.costos.origen`) y `referencia_de_origen` sin llave. Corre en la misma transacción |
| Aviso `inventarios.salida_por_anular` (`{ documentoId, activoId }`) | Activos fijos | Anula su costo o lanza su error (p. ej. el activo ya se puso en uso y el mes de depreciación se cerró); el error deshace la anulación |
| Orden `activos-fijos.obtener_umbral_de_capitalizacion` (`{ empresaId }` → `{ umbralCentavos } \| null`) (AFI, I-11 a; paso AFI-9) | Activos fijos | El umbral de capitalización de la empresa, o `null` si es 0. Sin respuesta (módulo inactivo) o `null`: **no hay aviso** |

Con Activos fijos inactivo, los destinos `obra_de_activo_fijo` y `mantenimiento_de_activo_fijo` no se ofrecen. El
`activo_fijo_id` no lleva llave (no está en `dependeDe`; PLAN §3.2).

**Aviso «¿es un bien de uso?» (AFI, I-11 a).** Al recibir una línea (§6.3), en la entrada manual (§6.4) y en el saldo
inicial (§8), si el artículo es de tipo `repuestos` o `suministros` y su costo unitario (monto ÷ cantidad en la unidad
en que se escribió) pasa del umbral de Activos fijos: «Este artículo cuesta Q x por unidad, más que el mínimo para activos
fijos. Si es un bien que se **usa** más de un año (equipo de reserva, repuesto importante), descarte la línea y regístrela
en Activos fijos (NIIF 17.5)». **Aviso, nunca bloqueo.** El formulario del artículo de tipo `repuestos` lleva un texto de
ayuda fijo con lo mismo. **[corrige el dictamen D5]** de la integración, que lo ponía al crear el artículo: el artículo no
tiene costo hasta su primera entrada (VI-1, por validar con el contador).

**Préstamo de herramientas (INV-P3 a, aprobado):** es de Activos fijos (préstamo y devolución de un activo o bien de
control a un responsable, con boleta); `diseno-activos-fijos.md` ya lo recoge (R-9 y §19) y falta su diseño corto.
`PLAN.md` §6 se corrige al anotar ese diseño.

### 4.4 Empresas, Bancos, Cuentas por pagar, Caja chica, Cuentas por liquidar

**Sin cambios.** La factura pagada por caja chica o por un anticipo llega al libro igual que las demás; su línea
marcada inventario aparece en la bandeja «Por recibir». Un **vale sin documento** de caja chica no entra al inventario
(no tiene línea): si se compró un artículo inventariable sin factura, se registra la entrada manual con su soporte o,
mejor, la factura especial en el libro (dictamen §5).

## 5. Datos (esquema `inventarios`)

Toda tabla lleva `empresa_id` (FK `core.empresas` on delete cascade), `politicaPorEmpresa()`, `...marcasDeTiempo` y
`...autoria`. Llaves compuestas con `empresa_id` (destino: el único `<tabla>_id_empresa_unico (id, empresa_id)` de cada
tabla que las recibe) y **un índice por llave**, como en los demás módulos. Llaves `no action` salvo donde se dice.
Nombres únicos con `core.nombre_normalizado` (sin mayúsculas ni acentos). Anulación completa = `estado`, `anulado_en`,
`anulado_por`, `motivo_de_anulacion` (1–300) con el check `(estado = 'anulado') = (los tres no nulos)`. Períodos `date`
con check de primer día del mes.

### 5.1 `inventarios.unidades`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `nombre` | text | no | 1–40 recortado; único `unidades_nombre_unico (empresa_id, nombre_normalizado(nombre))` |
| `simbolo` | text | no | 1–10; único `(empresa_id, upper(simbolo))` |
| `magnitud` | text | no | `in ('cantidad','masa','volumen','longitud','superficie','empaque')` |
| `factor_a_la_referencia` | numeric(18,8) | sí | `> 0`; `(magnitud in ('masa','volumen','longitud','superficie')) = (factor is not null)`. Referencias: libra, galón, metro, metro cuadrado |
| `activo` | boolean | no | `default true` |

Único `unidades_id_empresa_unico`. Índice `(empresa_id, activo)`.

### 5.2 `inventarios.categorias`

`id`; `nombre` 1–80 (único normalizado por empresa); `tipo_de_inventario_por_omision` (los valores de §5.3); `activo`.
Un solo nivel en v1. Único `categorias_id_empresa_unico`.

### 5.3 `inventarios.articulos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `codigo` | text | no | 1–30, `^[A-Za-z0-9./-]+$`; único `articulos_codigo_unico (empresa_id, upper(codigo))`. Propuesto por el correlativo `inventarios.articulos` con el prefijo de la empresa |
| `nombre` | text | no | 1–150; único `articulos_nombre_unico (empresa_id, nombre_normalizado(nombre))` (evita el mismo artículo dos veces) |
| `descripcion` | text | sí | 1–500 |
| `categoria_id` | uuid | no | FK compuesta a `categorias`; índice |
| `tipo_de_inventario` | text | no | `in ('mercaderia','materia_prima','suministros','producto_en_proceso','producto_terminado','repuestos','empaques')` (dictamen §4; confirmar contra la plantilla, V-4) |
| `unidad_base_id` | uuid | no | FK compuesta a `unidades`; índice. **No cambia** después del primer movimiento (dominio) |
| `maneja_lotes` | boolean | no | `default false`; no cambia con existencias |
| `maneja_vencimiento` | boolean | no | `default false`; check `not maneja_vencimiento or maneja_lotes` |
| `codigo_de_barras` | text | sí | 1–60; único parcial `(empresa_id, codigo_de_barras) where codigo_de_barras is not null` |
| `concepto_de_gasto_id` | uuid | sí | FK compuesta a `libro_de_compras.conceptos_de_gasto (id, empresa_id)`; propone el concepto de las salidas a gasto; índice parcial |
| `existencia_minima` | numeric(14,4) | sí | `>= 0`; aviso de reorden en la lista y en el reporte |
| `peso_kg_por_unidad_base` | numeric(14,4) | sí | `> 0`; para repartir costos adicionales por peso |
| `activo` | boolean | no | `default true`; se inactiva con auditoría (no con existencias, dominio) |

Únicos e índices: `articulos_id_empresa_unico (id, empresa_id)`, `(empresa_id, activo, categoria_id)` y un índice GIN
`pg_trgm` sobre `nombre` para la búsqueda (como Terceros). RLS: empresa. No hay marca «inventariable»: lo que no se
inventaría no tiene artículo (se gasta directo en el libro).

### 5.4 `inventarios.conversiones`

`(articulo_id, unidad_id)` PK; FK compuestas; `factor numeric(18,8) not null check (factor > 0)` (unidades base en una);
`para_compras boolean default false` (la que propone la recepción; único parcial `(articulo_id) where para_compras`).
Check (dominio) `unidad_id <> unidad_base_id`. Las unidades de la misma magnitud que la base no necesitan fila: se
convierten por `factor_a_la_referencia`. Índice `(unidad_id)`. RLS: empresa.

### 5.5 `inventarios.bodegas` (recurso con alcance `inventarios.bodegas`)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `codigo` | text | no | `^[A-Z0-9-]{1,12}$`; único por empresa |
| `nombre` | text | no | 1–120; único normalizado por empresa |
| `localidad_id` | uuid | sí | FK compuesta a `empresas.localidades (id, empresa_id)`; índice parcial |
| `responsable` | text | sí | 1–150 |
| `responsable_usuario_id` | uuid | sí | FK `core.usuarios` on delete set null; índice parcial |
| `activo` | boolean | no | `default true`; no se inactiva con existencias ni conteos en curso |

Único `bodegas_id_empresa_unico`. RLS: `politicaPorEmpresa()` + `politicasDelRegistroConAlcance(ALCANCE_DE_BODEGAS)`.

### 5.6 `inventarios.accesos_a_bodegas`

`(empresa_id, usuario_id, bodega_id)` PK; FK compuesta a `bodegas` **on delete cascade**; FK `core.usuarios` on delete
cascade; índice `(bodega_id)`. RLS: `politicasDeTablaDeAccesos(ALCANCE_DE_BODEGAS)` (sin subconsulta en `select`).
Quitar o asignar audita `quitar`/`asignar` como en Caja chica.

### 5.7 `inventarios.metodos_de_costeo`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `metodo` | text | no | `in ('promedio_ponderado','peps')` |
| `desde` | date | no | Primer día de mes; único `(empresa_id, desde)`. En un cambio, **calculado**: 1 de enero del año siguiente a `autorizacion_sat_fecha` (V-1); check `autorizacion_sat_fecha is null or (autorizacion_sat_fecha < desde and desde = make_date(extract(year from autorizacion_sat_fecha)::int + 1, 1, 1))` |
| `fijado_en` | timestamptz | sí | Cuándo lo usó el primer movimiento; desde ahí no se edita ni se elimina |
| `autorizacion_sat_numero` | text | sí | 1–60 |
| `autorizacion_sat_fecha` | date | sí | `(autorizacion_sat_numero is null) = (autorizacion_sat_fecha is null)`; obligatorios en toda fila que no sea la primera (dominio) |
| `autorizacion_archivo_id` | uuid | sí | FK `core.archivos`, `recurso_dueno = 'inventarios.metodos-de-costeo'`; único parcial |
| `motivo` | text | sí | 1–500 |

Único `metodos_de_costeo_id_empresa_unico (id, empresa_id)` (destino de la llave de `recalculos`). Índice `(empresa_id,
desde desc)`. RLS: empresa. El método de un día es la fila de mayor `desde <=` ese día. Con
P-1 = a (§17) no hay columna de ajuste; si algún día se adopta la b, aquí se agregaría.

### 5.8 `inventarios.lotes`

`id`; `articulo_id` (FK compuesta; índice); `codigo` 1–40 (único `(articulo_id, upper(codigo))`); `fecha_de_vencimiento`
date nula (obligatoria si el artículo `maneja_vencimiento`, dominio); `fecha_de_fabricacion` date nula; `observaciones`.
Índice parcial `(empresa_id, fecha_de_vencimiento) where fecha_de_vencimiento is not null` (por vencer). Único
`lotes_id_empresa_unico`. RLS: empresa.

### 5.9 `inventarios.documentos` (con alcance por bodega)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `clase` | text | no | Las de §3.6 |
| `numero` | integer | no | Correlativo `inventarios.<clase>` por empresa; único `(empresa_id, clase, numero)` |
| `fecha` | date | no | No futura; `>=` fecha de inicio (salvo `saldo_inicial`, que es el día anterior); mes abierto |
| `bodega_id` | uuid | sí | FK compuesta a `bodegas`; `(clase in ('rebaja_de_costo','costo_adicional')) = (bodega_id is null)`; índice parcial |
| `documento_relacionado_id` | uuid | sí | FK compuesta a `documentos`: la otra mitad del traslado, o la recepción que devuelve o rebaja; índice parcial |
| `estado_de_traslado` | text | sí | `in ('en_transito','recibido')`; solo en `salida_de_traslado` (`(clase = 'salida_de_traslado') = (estado_de_traslado is not null)`) |
| `bodega_de_destino_id` | uuid | sí | [INV-6] FK compuesta a `bodegas`; solo en `salida_de_traslado`, distinta de `bodega_id`. La política de alcance también deja ver y escribir la fila a quien tiene asignada esta bodega (el receptor); el nombre del destino sale de `inventarios.nombres_de_bodegas`, para quien envía y no la ve |
| `documento_de_compra_id` | uuid | sí | FK compuesta a `libro_de_compras.documentos (id, empresa_id)`: la factura o nota de una recepción, devolución, rebaja o costo adicional del libro; índice parcial (para los avisos del libro) |
| `causa` | text | sí | `entrada_manual`: `in ('produccion_propia','donacion_recibida','aporte','otra')`; `salida_especial`: `in ('retiro_del_dueno','donacion','muestra')`; nula en las demás (check por clase) |
| `destino` | text | sí | Solo `salida_por_consumo`: `in ('gasto','obra_de_activo_fijo','mantenimiento_de_activo_fijo')` |
| `concepto_de_gasto_id` | uuid | sí | FK compuesta al libro; obligatorio con `destino in ('gasto','mantenimiento_de_activo_fijo')`; índice parcial |
| `localidad_id`, `departamento_id` | uuid | sí | FK compuestas a Empresas; centro de costo de la salida; índices parciales |
| `activo_fijo_id` | uuid | sí | **Sin llave** (§4.3); `(destino in ('obra_de_activo_fijo','mantenimiento_de_activo_fijo')) = (activo_fijo_id is not null)` |
| `entregado_a` | text | sí | 1–150: quien recibe la salida o el traslado (firma de la boleta) |
| `soporte` | text | sí | 1–150: «Requisición 45», «Acta de donación»; obligatorio en `entrada_manual` y `salida_especial` |
| `requiere_factura` | boolean | no | `default false`; en `salida_especial` y `ajuste`, calculado al guardar (§6.8) |
| `serie_fel`, `numero_fel`, `autorizacion_fel` | text, text, uuid | sí | La FEL emitida afuera (INV-P7 a); se completan después con `editar` (auditoría `corregir`) |
| `ajuste_id` | uuid | sí | FK compuesta a `ajustes`; `(clase = 'ajuste') = (ajuste_id is not null)`; único parcial |
| `observaciones` | text | sí | 1–500 |
| anulación completa | | | `vigente`/`anulado` |

Índices: `(empresa_id, fecha, clase)`, `(bodega_id, fecha)`. RLS: `politicaPorEmpresa()` +
`politicaPorAlcanceOpcional(ALCANCE_DE_BODEGAS, 'bodega_id')` (los documentos solo de valor, sin bodega, los ve quien
tenga el permiso de su pantalla).

**Reclasificación (VCJ-4j):** un `ajuste` o una `salida_especial` con módulo de origen reemplaza la salida por venta de
una venta anulada: lleva `documento_relacionado_id` (`documentos_reclasificacion_ligada`) y hay uno solo por módulo y
documento de origen (`documentos_reclasificacion_unica`).

### 5.10 `inventarios.movimientos` (el kardex)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `documento_id` | uuid | no | FK compuesta a `documentos`; índice |
| `articulo_id` | uuid | no | FK compuesta; ver índices |
| `bodega_id` | uuid | sí | FK compuesta; nulo solo en los de valor |
| `lote_id` | uuid | sí | FK compuesta a `lotes`; obligatorio si el artículo `maneja_lotes` y el movimiento tiene cantidad (dominio); índice parcial |
| `fecha` | date | no | Copia de la del documento (para ordenar sin unir) |
| `orden_del_dia` | smallint | no | `0` entradas, saldo inicial y entrada de traslado; `1` valor; `2` salidas, devoluciones y salida de traslado: dentro de un día, primero entra y luego sale (§7.2) |
| `secuencia` | bigint | no | `generated always as identity`: el orden de registro dentro del mismo día y orden |
| `tipo` | text | no | `in ('entrada','salida','valor','traslado')`. `traslado` (validación §2.5) = una mitad de un traslado: **neutra** para el costeo de la empresa |
| `cantidad` | numeric(14,4) | no | Con signo en la unidad base: `entrada > 0`, `salida < 0`, `valor = 0`, `traslado <> 0` (negativa en el origen, positiva en el destino) (check por tipo) |
| `cantidad_escrita`, `unidad_escrita_id` | numeric(14,4), uuid | sí | Como se escribió; FK compuesta a `unidades`; los dos o ninguno |
| `costo_unitario` | numeric(15,6) | no | `>= 0`; en la unidad base (0 en los de valor) |
| `costo_total` | numeric(14,2) | no | Con signo: `>= 0` en entradas, `<= 0` en salidas, cualquiera en valor; en `traslado`, **informativo** (`round(costo_unitario × cantidad)`, con el signo de la cantidad) y **nunca se suma** al valor del artículo |
| `costo_del_metodo` | boolean | no | `true` en las salidas cuyo costo lo calcula el método (las que el recálculo puede cambiar) y en los `traslado` (su costo informativo se recalcula igual); `false` en entradas, en las devoluciones a proveedor (costo de su entrada) y en las entradas por `error_de_registro` (costo de la salida que corrigen) |
| `saldo_cantidad`, `saldo_valor` | numeric(16,4), numeric(14,2) | no | Del **artículo en la empresa** después de este movimiento; `>= 0` los dos; check `saldo_cantidad > 0 or saldo_valor = 0`. Un `traslado` repite los del movimiento anterior. **Nunca** se muestran a quien no ve todas las bodegas (§13, kardex por bodega) |
| `linea_de_documento_de_compra_id`, `documento_de_compra_id` | uuid | sí | FK compuesta `(linea, documento, empresa_id) → libro_de_compras.lineas_de_documento (id, documento_id, empresa_id)`; los dos o ninguno; índices parciales |
| `movimiento_de_origen_id` | uuid | sí | FK compuesta a `movimientos`: la entrada que devuelve una devolución, la salida del traslado que origina la entrada, o la **salida que corrige** una entrada por `error_de_registro` (V-6); índice parcial |
| `monto_a_resultados` | numeric(14,2) | no | `default 0`; en los de valor, la parte que no absorbió la existencia (§7.5) |
| `vigente` | boolean | no | `default true`; `false` cuando se anula su documento |

Índices: `movimientos_kardex_idx (articulo_id, fecha, orden_del_dia, secuencia) where vigente` (el que usa el costeo),
`movimientos_bodega_idx (bodega_id, articulo_id, fecha, orden_del_dia, secuencia) where vigente` (kardex por bodega con
su saldo propio, en el mismo orden), `(empresa_id, fecha) where vigente` (reportes del período). Único
`movimientos_id_empresa_unico`.

**RLS: solo empresa, sin alcance** [decisión del arquitecto]. El recálculo (§7.3) reescribe el costo y los saldos de las
salidas del artículo en **todas** las bodegas, también las que el usuario que registró el documento no ve; con la
política de alcance, PostgreSQL ocultaría esas filas y el `update` las saltaría en silencio, dejando un kardex
incorrecto. Por eso el alcance se aplica en `documentos`, `existencias`, `ajustes` y `conteos`, y los movimientos se
**leen siempre unidos a su documento** (el repositorio no expone otra consulta), como los costos de Activos fijos. Una
prueba de aislamiento con dos bodegueros lo cubre (R-3). El contador validó esta decisión (el recálculo tiene que ver
todas las salidas del artículo) con una condición para `seguridad`: `saldo_cantidad` y `saldo_valor` son **de toda la
empresa**, así que el kardex por bodega de quien no ve todas **no los muestra**: calcula su propio saldo por bodega
(§13).

Desde INV-5e (migración `0041`), `monto_de_nota numeric(14,2)` (nulo salvo en la devolución de mercadería del saldo inicial) guarda
cuánto de la nota cubre el renglón; su costo sigue siendo el del saldo.

### 5.11 `inventarios.existencias` (caché por bodega)

`(empresa_id, bodega_id, articulo_id, lote_clave)` PK, con `lote_clave uuid not null default
'00000000-0000-0000-0000-000000000000'` (sin lote) y `lote_id` nulo con su FK compuesta (`lote_clave = coalesce(lote_id,
cero)`, check). `cantidad numeric(16,4) not null check (cantidad >= 0)`. La mantienen los casos de uso en la misma
transacción que el movimiento; nunca se calcula por fuera. Lo que está en tránsito interno no está en ninguna bodega:
Σ existencias + Σ en tránsito = `saldos_de_articulos.cantidad` (lo revisa el «Cuadre del kardex»). Índice `(articulo_id) where cantidad > 0`. RLS: empresa +
`politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id')`. El reporte «Cuadre del kardex» (§13) compara con la suma de los
movimientos vigentes.

### 5.12 `inventarios.saldos_de_articulos` (caché por empresa)

`(empresa_id, articulo_id)` PK; `cantidad numeric(16,4)`, `valor numeric(14,2)`, `costo_promedio numeric(15,6)` (todos
`>= 0`; `cantidad > 0 or valor = 0`); `ultimo_movimiento_id` uuid nulo. Es el saldo después del último movimiento vigente
(igual al `saldo_*` de ese movimiento). RLS: empresa. Como da la cantidad de **toda** la empresa, el repositorio solo la
lee para quien tiene alcance total de bodegas (o para el motor de costeo); a los demás, la existencia «en sus bodegas»
sale de `existencias` (con su RLS) y el costo unitario, solo con `costos.ver` (validación, decisión de RLS).

### 5.13 `inventarios.capas` y `inventarios.consumos_de_capas` (solo PEPS)

**`capas`**: `id`; `articulo_id`; `movimiento_de_entrada_id` (FK compuesta, único); `fecha` (con saldos iniciales, la
fecha real de compra del renglón, para el orden PEPS); `secuencia` (la de la entrada); `cantidad_inicial`, `valor_inicial`;
`cantidad_restante`, `valor_restante` (`>= 0`; `cantidad_restante > 0 or valor_restante = 0`); `vigente`. Índice
`(articulo_id, fecha, secuencia) where vigente and cantidad_restante > 0`.

**`consumos_de_capas`**: `(movimiento_de_salida_id, capa_id)` PK; `cantidad`, `valor` (`> 0`). Índice `(capa_id)`.

Son **derivados**: el recálculo los regenera desde la fecha afectada. Borrar un consumo derivado no es borrar un registro
de negocio (no se audita fila por fila); el recálculo deja su rastro en `recalculos`.

### 5.14 `inventarios.recalculos`

`id`; `articulo_id`; `desde_fecha`; `documento_causa_id` (FK compuesta a `documentos`; nulo solo con `cambio_de_metodo`,
que lleva `metodo_de_costeo_id` con su FK compuesta: uno de los dos, check); `causa in
('registro_con_fecha_anterior','anulacion','saldo_inicial_corregido','cambio_de_metodo')`; `salidas_afectadas integer`;
`diferencia_de_costo numeric(14,2)` (Σ nuevo − anterior de las salidas); **`repartos_afectados integer`** y
**`diferencia_a_resultados numeric(14,2)`** (V-2: Σ nuevo − anterior de `a_resultados` de los costos adicionales y
rebajas que se recalcularon). Índice `(articulo_id, creado_en desc)`. RLS: empresa. Solo se agrega.

### 5.15 `inventarios.repartos_de_costo` (costos adicionales y rebajas)

`(documento_id, movimiento_de_entrada_id)` PK (el documento de valor y la entrada de recepción que recibe parte);
`base_del_reparto in ('valor','cantidad','peso','manual')`; `monto numeric(14,2)` (con signo: positivo en costo
adicional, negativo en rebaja); `absorbido numeric(14,2)` y `a_resultados numeric(14,2)` (check `absorbido +
a_resultados = monto`). **`monto` es fijo** (lo decide el usuario al repartir); **`absorbido` y `a_resultados` son
derivados** (V-2): dependen de las salidas anteriores al documento de costo, así que el recálculo (§7.3) los vuelve a
calcular si se registra o se anula una salida anterior, y actualiza el movimiento de valor (`costo_total`,
`monto_a_resultados`). Índice `(movimiento_de_entrada_id)`. RLS: empresa (se lee unido al documento). El documento de
`costo_adicional` lleva su origen: una línea del libro (`documento_de_compra_id` + la línea en su movimiento de valor) o
un soporte manual (`soporte`: «DUCA 26-0000123»), para lo que no pasa por el libro.

Desde INV-5e (migración `0041`) la rebaja de un flete guarda `linea_rebajada_id` y `documento_de_linea_rebajada_id`: la línea del
libro cuyo reparto rebaja, para el tope y para no anular ese reparto mientras tanto.

### 5.16 `inventarios.descartes_de_lineas`

Como en Activos fijos: `id`; `documento_de_compra_id`, `linea_de_documento_id` (FK compuesta al libro); `motivo` 1–300;
`vigente`, `devuelto_en`, `devuelto_por`. Único parcial `(linea_de_documento_id) where vigente`. Saca de la bandeja una
línea marcada inventario que en realidad era gasto. Audita `descartar`/`devolver`. **(V-8, P-2 a)** Descartar una línea
marcada **quita la marca** en el libro con la orden `libro-de-compras.cambiar_marca_de_inventario` en la misma
transacción (§4.1), y devolverla a la bandeja la vuelve a poner; esta tabla queda como la historia con el motivo. Una nota
de crédito sin marca (que la bandeja muestra por su factura) se descarta sin tocar el libro.

Desde INV-5d (migración `0037`) la tabla lleva `causa` (`saldos_iniciales`, `gasto` o nula): obligatoria en una compra
anterior al inicio de la empresa y opcional en una posterior; no cambia una vez puesta (disparador
`descartes_de_lineas_fijos`). Índice parcial `descartes_de_lineas_recientes_idx` para la lista de lo descartado. Ver
«INV-5d: diseño de datos (2026-12-23)», al final.

Desde INV-5f (migración `0040`) `inventarios.restos_descartados` guarda el **resto** que nunca llegó: línea y documento, la línea y el
documento de la nota que lo cubre (si la hay), causa (`nota_de_credito`, `gasto`, `saldos_iniciales` o `sin_soporte`), monto, motivo,
fecha y vigencia. Varios por línea, con tope en lo pendiente; no se borra y de él solo cambia la devolución.

### 5.17 `inventarios.ajustes` y `inventarios.lineas_de_ajuste`

**`ajustes`** (alcance por bodega):

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `numero` | integer | no | Correlativo `inventarios.ajustes`; único por empresa |
| `fecha` | date | no | Fecha del hecho; mes abierto al aprobar |
| `bodega_id` | uuid | no | FK compuesta; índice |
| `origen` | text | no | `in ('manual','conteo','venta_anulada')`; `conteo_id` FK compuesta, `(origen = 'conteo') = (conteo_id is not null)`; el de `venta_anulada` (VCJ-4j) nace aprobado (`ajustes_venta_anulada_aprobado`) y desde el 2026-12-23 se anula desde Inventarios (J-P1 = a) |
| `estado` | text | no | `in ('por_aprobar','aprobado','rechazado','anulado')` |
| `aprobado_en`, `aprobado_por` | | sí | `(estado = 'aprobado') = (los dos no nulos)`; `aprobado_por <> creado_por` si la variable `inventarios.ajustes.aprobar_lo_propio` es `false` (dominio) |
| `rechazado_en`, `rechazado_por`, `motivo_de_rechazo` | | sí | Los tres juntos con `rechazado` |
| `observaciones` | text | sí | 1–500 |
| anulación completa | | | Anular uno **aprobado** anula su documento (mes abierto) |

**`lineas_de_ajuste`**:

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `ajuste_id`, `articulo_id`, `lote_id` | uuid | no, no, sí | FK compuestas |
| `cantidad` | numeric(14,4) | no | `<> 0`: negativa faltante, positiva sobrante |
| `causa` | text | no | `in ('perecedero_o_vencimiento','caso_fortuito','robo_o_hurto','error_de_registro','sin_causa_exceptuada','sobrante')`; `(cantidad > 0) = (causa in ('sobrante','error_de_registro'))` para el sobrante, y faltantes con las demás (check) |
| `movimiento_de_origen_id` | uuid | sí | **(V-6)** La **salida que corrige** un `error_de_registro`: FK compuesta `(movimiento_de_origen_id, empresa_id) → movimientos`; check `(causa = 'error_de_registro') = (movimiento_de_origen_id is not null)`; índice parcial |
| `soporte_numero` | text | sí | 1–60: número del acta o de la denuncia |
| `soporte_archivo_id` | uuid | sí | FK `core.archivos`, `recurso_dueno = 'inventarios.ajustes'`; único parcial, salvo las líneas marcadas `con_soporte` (VCJ-4j: las de un mismo ajuste comparten el acta) |
| `costo_total` | numeric(14,2) | sí | Copiado del movimiento al aprobar |
| `requiere_factura` | boolean | no | Calculado al aprobar (§6.8) |
| `observacion` | text | sí | 1–300 |

Índice `(ajuste_id)`. RLS de las líneas: empresa (se leen unidas al ajuste).

CT-INV-b agregó `con_soporte`, `movimiento_id` y `soporte_completado_el` (`diseno-contabilidad.md`, §CT-INV-b.3). **INV-SF** agregará la fecha
del soporte, la respuesta a «Requiere factura» y el soporte que tenía el faltante al corregirlo con un error de registro (`origen_con_soporte`), dejará
corregir el soporte y creará `inventarios.archivos_desligados`: «INV-SF: diseño de datos (2026-12-23)», al final, apartado C.

### 5.18 `inventarios.conteos` y `inventarios.lineas_de_conteo`

**`conteos`** (alcance por bodega): `id`; `numero` (correlativo); `bodega_id`; `categoria_id` nula (conteo parcial por
categoría); `congelado_en timestamptz not null` (el momento de la existencia teórica); `fecha date` (la del acta y del
ajuste); `estado in ('en_curso','cerrado','anulado')`; `cerrado_en`, `cerrado_por`; `participantes` 1–500;
`observaciones`; anulación completa. Único parcial `(bodega_id) where estado = 'en_curso'` (uno abierto por bodega).

**`lineas_de_conteo`**: `(conteo_id, articulo_id, lote_clave)` PK (con `lote_id` nulo y su FK, como en existencias);
`existencia_teorica numeric(16,4)` (congelada); `contado numeric(16,4)` nulo; `contado_en`, `contado_por` (los tres
juntos); `leido_por_codigo boolean default false`; `observacion` 1–300. Índice `(conteo_id) where contado is null`
(pendientes). RLS: empresa.

### 5.19 `inventarios.cierres` y `inventarios.existencias_al_cierre`

**`cierres`**: `(empresa_id, periodo)` PK; `estado in ('cerrado','reabierto')`; `cerrado_en`, `cerrado_por`;
`reabierto_en`, `reabierto_por`, `motivo_de_reapertura` (los tres con `reabierto`); `metodo` (el del mes); `regimen_isr`
(copiado de los datos fiscales vigentes, nulo si no hay); `valor_total numeric(14,2)`; `articulos_con_existencia
integer`. Nunca se borra.

**`existencias_al_cierre`**: `id`; `periodo` (FK a `cierres`); `articulo_id`, `bodega_id` (FK compuestas);
`tipo_de_inventario` (copiado: el reporte semestral no cambia si se reclasifica el artículo después); `cantidad
numeric(16,4)`, `costo_unitario numeric(15,6)`, `valor numeric(14,2)`; **`en_transito_interno boolean not null default
false`** (validación §2.5: lo que salió de `bodega_id` en un traslado con tránsito y no se recibió al cierre; sigue en el
valor del artículo); `vigente` (`false` al reabrir; no se borra, como
las cuotas de Activos fijos). Único parcial `(articulo_id, bodega_id, en_transito_interno, periodo) where vigente`. Índice `(empresa_id,
periodo) where vigente`. RLS: empresa + `politicaPorAlcance(ALCANCE_DE_BODEGAS, 'bodega_id')`.

### 5.20 `inventarios.deterioros`

`id`; `numero` (correlativo); `fecha` (último día de un mes); `articulo_id`; `clase in ('deterioro','reversion')`;
`monto numeric(14,2) > 0`; `cantidad_evaluada numeric(16,4)`, `valor_neto_realizable_unitario numeric(15,6)` (el cálculo
que lo sustenta); `motivo` 1–500; anulación completa. Índice `(articulo_id, fecha)`. RLS: empresa. **Regla** (dominio):
estimación vigente del artículo (Σ deterioros − Σ reversiones) entre 0 y su valor en el kardex a la fecha. No toca
`movimientos` ni `saldos_de_articulos`: el costo fiscal sigue igual (ISR art. 41, dictamen §1.1).

### 5.21 `inventarios.autorizaciones_del_libro`

`id`; `numero_de_autorizacion` 1–60; `fecha_de_autorizacion`; `folio_desde`, `folio_hasta` (`1 <= desde <= hasta`);
`vigente`. Exclusión de traslape de folios con `btree_gist` (ya instalada por el libro). Sirve al reporte semestral y al
detalle del Libro de inventarios (dictamen §1.1, «Plataforma»). Cuando exista Contabilidad, el Libro de inventarios
completo (con activo fijo, bancos y pasivos) será suyo y esta tabla podrá pasar allá.

### 5.22 Migraciones y datos existentes

- `npm run generar -- modulo inventarios --nombre "Inventarios" --descripcion "…" --icono Warehouse` crea el esqueleto y
  `0000_esquema`. Luego, con `bd:generar -w servidor -- inventarios <nombre>`: `0001_inv1_catalogos` (unidades,
  categorías, artículos, conversiones, lotes, auditoría permanente), `0003_inv2_bodegas_y_accesos` (el `0002` es el índice de búsqueda de artículos),
  `0004_inv4_kardex` (métodos, documentos, movimientos, existencias, saldos, capas, consumos, recálculos),
  `0004_inv5_recepciones` (repartos, descartes), `0005_inv8_cierres`, `0006_inv9_ajustes`, `0007_inv10_conteos`,
  `0008_inv12_deterioros`, `0009_inv13_autorizaciones_del_libro`. El `check` de clases de `documentos` se amplía en la
  migración del paso que trae la clase nueva.
- Lo que agrega la validación del contador (2026-11-18) se **funde** en esas mismas migraciones, porque el módulo no
  tiene datos: el `check` de `metodos_de_costeo.desde` (V-1), `movimientos.tipo = 'traslado'` y `movimientos_bodega_idx`
  (§2.5), las columnas nuevas de `recalculos` (V-2, V-1) en `0004_inv4_kardex`; `lineas_de_ajuste.movimiento_de_origen_id`
  (V-6) en `0006_inv9_ajustes`; `existencias_al_cierre.en_transito_interno` en `0005_inv8_cierres`.
- **Sin datos que convertir** ni migración de permisos (todos nuevos: el rol con acceso total los recibe solo).
- Libro de compras: `00xx_inv_marca_de_inventario` (§4.1, el número libre al programar), **antes** de `0004_inv5`. La
  orden `libro-de-compras.cambiar_marca_de_inventario` (V-8) no necesita migración.
- La prueba `llaves-entre-esquemas` acepta las llaves a `core`, `empresas` (esencial), `libro_de_compras` (directo) y
  `terceros` (transitivo). Ninguna a `activos_fijos`.

## 6. Reglas (un caso de uso por acción)

Todo corre en `UnidadDeTrabajo.ejecutar`. Todo lo que mueve el kardex toma, en este orden: el **candado compartido del
cierre** `pg_advisory_xact_lock_shared(hashtext('inventarios.cierre:<empresa>'))` (cerrar y reabrir toman el exclusivo)
y el **candado de cada artículo** `pg_advisory_xact_lock(hashtext('inventarios.articulo:<articulo_id>'))`, **ordenados
por id** para que dos documentos con los mismos artículos no se bloqueen entre sí. «Mes abierto» = no hay fila en
`cierres` con `estado = 'cerrado'` para ese mes.

### 6.1 Catálogos

`CrearUnidad`/`EditarUnidad`/`InactivarUnidad`/`EliminarUnidad` (sin uso), lo mismo para categorías y artículos. El
artículo no cambia su unidad base ni `maneja_lotes` con movimientos; eliminar solo sin movimientos ni conversiones
usadas; con existencias no se inactiva (`articulo_con_existencias`). Las conversiones se editan en la ficha del artículo
y no se borran si un movimiento las usó (se inactivan quitándolas de la lista, con el factor guardado en el movimiento
porque `cantidad` ya está en la unidad base).

### 6.2 Bodegas

`CrearBodega` (asigna al creador por el disparador y al responsable con usuario), `EditarBodega`, `InactivarBodega` (sin
existencias ni conteos ni traslados en tránsito), `EliminarBodega` (sin documentos). Asignar y quitar usuarios con la
ventana de asignación (`operadorParaAsignar`), como Caja chica.

### 6.3 Recepción desde el libro (`ListarPorRecibir`, `RecibirLineas`, `DescartarLinea`, `DevolverLineaALaBandeja`)

- **Bandeja**: líneas con `es_inventario` de documentos **vigentes** (de cualquier destino de pago), cuyo costo recibido
  vigente ≠ `costoDeLinea`, sin descarte vigente; y notas de crédito sobre facturas con recepciones vigentes, aunque su
  línea no esté marcada (con la recepción propuesta). Muestra documento, proveedor, emisión, concepto, costo, recibido,
  pendiente y el artículo propuesto: el último recibido de ese proveedor con ese concepto **y la misma descripción** (sin
  distinguir mayúsculas ni espacios de sobra); si no hay, el artículo activo que se llama como la descripción, si es uno
  solo; si no, ninguno (nunca «el último» solo por concepto y proveedor; DEMO-6i, 2C1). Aviso en las líneas de documentos
  emitidos antes de la fecha de inicio («si ya estaba en el saldo inicial, descártela»).
- `RecibirLineas` (`recepciones.crear`): `{ fecha, bodegaId, renglones: [{ lineaId, articuloId, loteId | loteNuevo,
  cantidad, unidadId, montoCentavos }] }`. Crea un documento `recepcion_de_compra` por bodega y documento del libro.
  Regla de la línea con `pg_advisory_xact_lock('inventarios.linea:<linea_id>')`: Σ montos vigentes ≤ `costoDeLinea`. La
  fecha puede ser anterior a la emisión (la mercadería llegó antes que la factura) con aviso si la diferencia pasa de 30
  días. Recibir en partes deja el resto en la bandeja.
- Nota de crédito: **devolución** (con cantidad: `devolucion_a_proveedor`, al costo de la entrada; con PEPS, de su
  propia capa, §7.4) o **rebaja** (sin cantidad: `rebaja_de_costo`, §7.5). El monto no pasa del costo de su línea.
- **Aviso del umbral** (AFI, §4.3): en cada renglón de un artículo `repuestos` o `suministros` cuyo costo unitario pase
  del umbral de Activos fijos.
- **Descartar** (`DescartarLinea`, `recepciones.descartar`; V-8, P-2 a): solo una línea **sin** recepciones vigentes;
  pide motivo; en la misma transacción manda `libro-de-compras.cambiar_marca_de_inventario` con `esInventario = false`
  (la línea vuelve a gasto con su concepto) y guarda el descarte. La pantalla lo dice: «La línea dejará de ser inventario
  en el Libro de compras». Si en realidad era un **bien de uso**, la pantalla recuerda que la marca de activo fijo no se
  pone desde aquí: se corrige en el libro (anular y registrar de nuevo, si importa la casilla del SAT-2237). `DevolverLineaALaBandeja`
  vuelve a poner la marca (`esInventario = true`) y deja el descarte `vigente = false`. Un error del libro (documento
  anulado, línea que ya es activo fijo) deshace todo.
- **INV-5d:** descartar acepta `causa` y devuelve la que quedó con sus avisos; devolver responde `200` con los suyos. La
  bandeja dice en `preguntaDeCausa` qué se pide por línea y muestra además, solo para descartarlas, las notas marcadas
  cuya factura no tiene entradas y tiene un reparto o no le queda nada por recibir. `ListarDescartadas`
  (`recepciones.ver`) da lo descartado vigente, por páginas, con filtros de emisión y proveedor.

### 6.4 Entradas manuales (`RegistrarEntradaManual`, `entradas.crear`)

Causa, soporte, costo escrito por renglón. Una entrada manual no puede referirse a algo que está en el libro (aviso,
como el costo manual de Activos fijos). Lleva el aviso del umbral de §4.3 (AFI).

**Donación recibida (V-10).** El costo es el **valor razonable** que escribe el usuario (práctica de la NIIF, con abono
a ingresos); admite 0 con aviso. El aviso dice: «La NIIF pide registrarla a su valor razonable, con un ingreso. Sin factura
que la respalde, ese costo puede no ser deducible al venderla o consumirla (ISR art. 21); consulte a su contador». El
evento `inventarios.entrada_registrada` lleva `causa = 'donacion_recibida'` y `valorRazonableCentavos` (= el costo), para
que Contabilidad abone el ingreso.

### 6.5 Salidas por consumo (`RegistrarSalida`, `salidas.crear`)

Destino (§3.7), renglones con artículo, lote (si lo maneja; se propone el que vence primero, FEFO) y cantidad. El costo
lo pone el método (§7). Con `obra_de_activo_fijo` manda la orden de §4.3 en la misma transacción.

### 6.6 Salidas especiales (`RegistrarSalidaEspecial`, `salidas-especiales.crear`)

Retiro del dueño, donación o muestra, con soporte. Calcula `requiere_factura` (§6.8) y avisa: «El retiro y la donación
son hechos generadores del IVA (Ley del IVA art. 3 nums. 6 y 9): emita la factura con base no menor que el costo de Q x
y anote su número aquí». La FEL se anota al guardar o después (`salidas-especiales.editar`, auditoría `corregir`).
La **muestra** sigue con `requiere_factura = true` (V-7: sale a título gratuito, como la donación entre vivos del art. 3
num. 9; no hay criterio de la SAT que la exceptúe) y avisa: «La muestra se entrega gratis, pero se trata como una
donación: también requiere factura.» En la **donación** el aviso agrega: «Algunas donaciones entre familiares pueden estar
exentas del IVA: consulte a su contador antes de emitir la factura.» (certeza B del Decreto 6-2026; aviso, sin regla). Los
dos textos son los mismos al anular una venta (VCJ-4j, segunda revisión); la frase general con su cita pasa a INV-SF.

**Desde una venta anulada (VCJ-4j).** La orden `inventarios.reclasificar_salida_por_venta` crea una salida especial con
`modulo_de_origen`, `documento_de_origen_id` y `documento_relacionado_id` (la salida por venta que reemplaza;
`documentos_reclasificacion_ligada` y `documentos_reclasificacion_unica`). Publica `inventarios.salida_especial` sin
`moduloDeOrigen`, para que Contabilidad la asiente. Se anula desde Inventarios con `salidas-especiales.anular` (J-P1 = a, 2026-12-23):
es la segunda excepción a S-21. Guardar quién autorizó queda para VCJ-4k.

### 6.7 Traslados (`TrasladarArticulos`, `RecibirTraslado`, `AnularTraslado`)

- Origen y destino de la **misma empresa** (la llave compuesta con `empresa_id` lo garantiza; un traslado entre empresas
  no existe: se vende, dictamen §3). Destino ≠ origen.
- Sin tránsito (`inventarios.traslados.con_transito = false`, por omisión): un paso; crea las dos mitades con la misma
  fecha; exige ver las dos bodegas.
- Con tránsito: la salida queda `en_transito` (la cantidad sale del origen y no entra a ninguna bodega; el valor sigue
  en el artículo). `RecibirTraslado` (`traslados.recibir`, lo hace quien ve el destino) crea la entrada con fecha ≥ la de
  la salida y pasa la salida a `recibido`. Una recepción con diferencia de cantidad se registra completa y lo que faltó
  va a un ajuste (no se recibe «menos»).
- Boleta imprimible (número, fecha, origen, destino, artículos, cantidades, quién entrega y quién recibe). El costo **no**
  aparece en la boleta.
- **Neutro para el costeo (validación §2.5).** Las dos mitades son movimientos `traslado`: no cambian `C` ni `V` del
  artículo, no crean ni consumen capas y no cambian `saldo_*`; su costo unitario es informativo. Así no hay dependencia
  circular en el recálculo, con PEPS no cambia el orden de consumo, y con tránsito el valor del artículo no baja mientras
  el bien viaja. Solo cuentan en la línea del tiempo de cantidades **por bodega** (§7.3): la salida del origen va con
  orden 2 y la entrada al destino con orden 0, como cualquier salida y entrada de esas bodegas.

### 6.8 IVA del faltante, del retiro y de la donación (`ReglaDeIva`, dominio puro con pruebas)

`requiere_factura = true` si la empresa está en un **régimen de IVA con débito** a la fecha **y** además se cumple lo de
la tabla. **Régimen con débito (V-3)**: la regla pregunta por la lista de regímenes **con** débito,
`REGIMENES_DE_IVA_CON_DEBITO = ['general']`, y no excluye uno solo. Sin débito: `pequeno_contribuyente`,
`pequeno_contribuyente_electronico`, `contribuyente_agropecuario` (5 % sobre ingresos, sin débito ni crédito; Decreto
7-2019), `primario_pecuario` (derogado, solo para fechas anteriores) y `no_afiliado`. El régimen es el de
`datos_fiscales_de_empresa` **vigente a la fecha del hecho** (certeza M: opinión del contador, la ley no lo dice así):

| Caso | Requiere factura |
|---|---|
| Faltante `sin_causa_exceptuada` | Sí |
| Faltante `perecedero_o_vencimiento`, `caso_fortuito`, `robo_o_hurto` **sin** soporte (número y archivo) | Sí, con su aviso (ver «Avisos», abajo) |
| Los mismos **con** soporte | No. Completarlo después de aprobar no quita la marca (la resolverá una persona: INV-SF, apartado H) |
| `error_de_registro` | No (no hubo pérdida física: corrige un registro, V-6). Solo es sobrante y siempre referido a la salida que corrige (§6.9) |
| Salida especial (retiro, donación) | Sí; muestra: V-7 |

El sistema **no decide la exención** (dictamen §3): guarda causa, soporte y la marca, y avisa. Libro de compras siempre
está activo (es la dependencia); si la empresa no tiene datos fiscales, se asume régimen general y el aviso lo dice.

**Avisos (CT-INV-bc):** uno para cada momento, solo con débito fiscal y cada uno una sola vez por ajuste: al registrar, qué
soporte necesita un faltante exceptuado antes de aprobarlo; al aprobar, que quedó marcado (sin soporte, o por su causa) y que
debe emitir la factura. Textos en `diseno-contabilidad.md`, «CT-INV-bc: respuesta del representante», decisión 1.

### 6.9 Ajustes (`RegistrarAjuste`, `AprobarAjuste`, `RechazarAjuste`, `AnularAjuste`)

- Registrar (`ajustes.crear`): renglones con causa y soporte; nace `por_aprobar` (INV-A6). No mueve nada.
- Aprobar (`ajustes.aprobar`): mes abierto; exige soporte en causas exceptuadas solo como aviso; crea el documento
  `ajuste` (faltantes al costo del método, sobrantes según §7.4), copia costos y `requiere_factura` a las líneas, y
  publica `inventarios.ajuste_aprobado`. Con `aprobar_lo_propio = false`, quien registró no aprueba.
  Lo que quede marcado «Requiere factura» se resolverá con **INV-SF** (factura anotada o «No se factura»), que también
  permitirá corregir o quitar el soporte («INV-SF: diseño de datos», apartados G y H).
- Rechazar con motivo. Anular uno aprobado: mes abierto, anula su documento, audita `anular`.
- **Anular lo propio (VCJ-4j):** quien registró un ajuste aprobado no lo anula (`anular_lo_propio`), en todos los ajustes; se permite
  con `aprobar_lo_propio = true`, con `requiere_aprobacion = false` o si lo registró y lo aprobó la misma persona. El de una venta
  anulada lo puede anular quien la autorizó, si es otra persona.
- Si la empresa apaga la aprobación (`inventarios.ajustes.requiere_aprobacion = false`), registrar aprueba en el mismo
  paso con el permiso `ajustes.aprobar` (las dos cosas quedan con el mismo usuario).
- **`error_de_registro` (V-6)**: una salida que se registró **de más** (se escribió 100 y salieron 10). Reglas:
  - el renglón exige `movimiento_de_origen_id`: una **salida vigente** (`salida_por_consumo`, `salida_especial` o
    faltante de un ajuste) del **mismo artículo y lote**; la cantidad no pasa de lo que sale en ella menos lo ya corregido
    por otros `error_de_registro` vigentes (`error_de_registro_mayor_que_la_salida`);
  - la salida corregida debe estar en un **mes cerrado** **[decisión del arquitecto]**: si su mes está abierto, se anula y
    se registra bien (`error_de_registro_en_mes_abierto`). Así el costo de la corrección no depende de un recálculo;
  - entra al **costo unitario de esa salida** (no al costo vigente) con `costo_del_metodo = false`; con PEPS crea su capa
    con la fecha del ajuste;
  - el evento `inventarios.ajuste_aprobado` lleva en ese renglón `movimientoDeOrigenId` y el **destino original** de la
    salida (destino, concepto de gasto, localidad, departamento, activo fijo), para que Contabilidad **revierta ese
    destino**; **no** lleva `destinoDelSobrante` (no va a otros ingresos);
  - una salida a `obra_de_activo_fijo` no se corrige así en v1 (**INV-A16 = a**): se anula la salida si el mes está abierto o se corrige en Activos fijos, porque su costo ya está en el activo;
  - una salida registrada **de menos** no se ajusta: se registra la salida que faltó, con su destino.
- **Venta anulada por merma (VCJ-4j):** la orden `inventarios.reclasificar_salida_por_venta` devuelve o anula la salida
  por venta y, en la misma transacción, crea un ajuste `venta_anulada` aprobado por quien autorizó la anulación, con
  fecha de hoy. La existencia no cambia. El reporte de ajustes y faltantes muestra el origen y quién autorizó (marca
  «autoaprobada» si es la misma persona que anuló). Repetir la orden responde lo mismo; con otro hecho,
  `salida_ya_reclasificada`.
- **Sobrante** (V-5): entra al costo de §7.4 y el evento lleva `destinoDelSobrante` (la variable de la empresa).

### 6.10 Inventario físico (`AbrirConteo`, `RegistrarConteo`, `CerrarConteo`, `AnularConteo`)

- Abrir (`conteos.crear`): copia las existencias de la bodega (o de una categoría) con `congelado_en = now()`. Con
  `inventarios.conteos.bloquear_bodega = true` (por omisión, INV-A8), la bodega **no admite movimientos** mientras el
  conteo esté en curso (`bodega_en_conteo`); si es `false`, la existencia teórica de cierre se recalcula al cerrar con los
  movimientos registrados después de `congelado_en`, y el acta lo dice.
- Contar (`conteos.contar`): por código, código de barras o búsqueda; un artículo que no estaba en la lista se agrega con
  teórica 0. Se puede volver a contar (gana el último, con su hora).
- Cerrar (`conteos.cerrar`): los no contados se confirman como 0 (con confirmación); las diferencias crean un **ajuste
  `por_aprobar`** con `origen = 'conteo'`, con causa `sin_causa_exceptuada` por omisión en los faltantes (quien aprueba
  la cambia y adjunta el soporte) y `sobrante` en los sobrantes. Acta imprimible con participantes y firmas. *La pantalla
  para cambiar la causa todavía no existe (el servidor sí lo permite): llega con **INV-SFc**. Adjuntar el acta pide hoy, además,
  el permiso de registrar ajustes; con **INV-SF** bastará el de aprobar («INV-SF: diseño de datos», apartado I).*
- Anular un conteo en curso audita `anular`.

### 6.11 Cierre mensual (`RevisarCierre`, `CerrarMes`, `ReabrirMes`)

- **Orden**: el mes siguiente al último cerrado; el primero, el de la fecha de inicio (o el del primer movimiento).
- **Alcance**: cerrar exige alcance total de bodegas (`cierre_sin_alcance_total`), como Activos fijos.
- **Revisar** — `bloquea`: el mes anterior sin cerrar; carga inicial abierta con saldos iniciales; recepciones vigentes
  de documentos del libro **anulados** (R-1). `aviso`: líneas en la bandeja con emisión del mes o anterior; ajustes por
  aprobar; conteos en curso; traslados en tránsito (quedan como «En tránsito interno» en la foto); lotes vencidos con existencia; en diciembre, ningún conteo cerrado
  en el año («art. 42 num. 3: levante el inventario al 31 de diciembre») y deterioros sin revisar. Con **INV-SF**, además:
  faltantes del mes o anteriores «Pendiente» de factura (su apartado L).
- **Cerrar**: candado exclusivo; guarda `existencias_al_cierre` (por artículo y bodega, valor repartido como en §3.2,
  con un renglón `en_transito_interno` por bodega de origen para lo que viaja), el método y el régimen; publica
  `inventarios.mes_cerrado`.
- **Reabrir**: solo el último, con motivo; marca su foto `vigente = false`; audita `reabrir`; publica
  `inventarios.mes_reabierto`.

### 6.12 Deterioro (`RegistrarDeterioro`, `AnularDeterioro`; `deterioros.crear`, `.anular`)

Al final de un mes abierto, por artículo: cantidad evaluada, VNR unitario y el monto (lo propone `max(0, valor del kardex
− cantidad × VNR) − estimación vigente`); la reversión, hasta la estimación vigente. Publica el evento con la marca «no
deducible».

### 6.13 Cambio de método (`CambiarMetodoDeCosteo`, `metodo-de-costeo.cambiar`)

§3.3. `desde` lo calcula el caso de uso con la fecha de la autorización (V-1); con movimientos desde esa fecha, recalcula
(meses abiertos) o responde `cambio_de_metodo_con_meses_cerrados` con la lista de meses. Audita con la fila anterior;
publica `inventarios.metodo_cambiado` (y `inventarios.costo_recalculado` si recalculó). El aviso de la pantalla cita el
art. 41 y el art. 31 del reglamento («rige desde el ejercicio siguiente al de la autorización») y, con P-1 a, dice que el
ajuste del cambio se hace en la contabilidad según la resolución.

## 7. Motor de costeo (dominio puro, `dominio/costeo/*.ts`, con pruebas)

Todo en enteros (§3.4); redondeo al centavo «mitad hacia arriba».

### 7.1 Promedio ponderado móvil

Estado del artículo: `C` (cantidad) y `V` (valor). Entrada de `q` con costo `v`: `C += q`, `V += v`. Valor (`m`):
`V += absorbido`. Salida de `q`: si `q = C`, costo = `V` (se lleva el residuo del redondeo); si no, costo =
`round(V × q / C)`; `C −= q`, `V −= costo`. Si `q > C` → `existencia_negativa` (con la fecha). Costo unitario mostrado
= `V / C` con 6 decimales. Un movimiento `traslado` **no cambia** `C` ni `V` (§7.2). Una devolución a proveedor sale al
costo de su entrada (§7.4, «Devolución»).

### 7.2 Orden del kardex (y la regla del mismo día)

`(fecha, orden_del_dia, secuencia)`: dentro del día, primero las entradas (`0`: saldo inicial, recepción, entrada
manual, sobrante, entrada de traslado), luego los valores (`1`: costo adicional y rebaja) y al final las salidas (`2`:
consumo, salida especial, faltante, devolución a proveedor, salida de traslado), cada grupo en el orden en que se
registró. Así una compra registrada en la tarde después de la salida de la mañana del mismo día no da una existencia
negativa falsa. La boleta y el kardex impreso usan el mismo orden.

El contador validó la regla (el promedio «puede calcularse periódicamente o a medida que se recibe cada envío», NIC 2.27;
la NIIF para las Pymes 13.18 no lo prohíbe) **con dos ajustes** (validación §2.5), ya incluidos:

1. **Traslados neutros.** Antes, la entrada del traslado (orden 0) copiaba el costo de su salida (orden 2): una
   dependencia circular en el recálculo, una capa nueva con PEPS que cambiaba el orden de consumo, y con tránsito el valor
   del artículo bajaba mientras el bien viajaba. Ahora las dos mitades son tipo `traslado`: no cambian `C` ni `V`, no
   crean ni consumen capas, no cambian `saldo_*` y su costo unitario es informativo (el vigente de la empresa en su
   posición, recalculado con lo demás). Solo cuentan en la línea del tiempo de cantidades **por bodega** (§7.3), con
   orden 2 en el origen y 0 en el destino. Lo que viaja sigue en el valor del artículo y en la foto del cierre («En
   tránsito interno», §5.19).
2. **Devolución con PEPS sobre su propia capa** (§7.4): no consume la capa más antigua, así que su lugar en el día no
   cambia qué capa rebaja.

### 7.3 Recálculo hacia adelante

Cuando se inserta un movimiento con posición `P` anterior al último del artículo, o se anula uno: se toma el saldo del
movimiento vigente inmediatamente anterior a `P` (sus `saldo_*`; o cero), se recorren en orden los vigentes desde `P`,
se recalculan el costo de las salidas `costo_del_metodo` (y el informativo de los `traslado`), **lo absorbido de los
costos adicionales y rebajas** (abajo) y los saldos de todos, y se actualizan **solo** las filas que cambian. Con PEPS,
antes se deshacen los consumos de las salidas desde `P` (devolviendo cantidad y valor a sus capas) y se vuelven a
consumir. Los saldos no guardan el factor de absorción (§7.5): el recálculo **parte de la entrada más antigua que recibe un reparto
en el tramo** (`P` se adelanta hasta ella), de modo que su factor nace en 1; si el motor encuentra un reparto cuya entrada
no está en el recorrido ni trae factor inicial, falla con `factor_inicial_faltante` en vez de suponer 1. Si en algún punto la cantidad queda negativa, todo se deshace con `existencia_negativa` (con el artículo y la
fecha). Se revisan dos líneas del tiempo: la cantidad del artículo en la empresa (la del costo) y la de la bodega y el
lote del movimiento nuevo o anulado (una suma acumulada solo de cantidades, sin costo, **con** las mitades de traslado):
una salida con fecha anterior a la entrada de **su** bodega se rechaza aunque otra bodega tuviera existencia. Todo `P`
está en un mes abierto (los cerrados quedan antes), así que nunca se reescribe un mes cerrado.

**Repartos (V-2).** El factor de absorción de un costo adicional o una rebaja depende de las salidas **anteriores** al
documento de costo (§7.5). Si se registra o se anula una salida anterior a un movimiento de valor, el recálculo, al
llegar a ese movimiento de valor, vuelve a calcular `absorbido` y `a_resultados` de cada renglón de `repartos_de_costo`,
actualiza el movimiento de valor (`costo_total` y `monto_a_resultados`) y sigue con el `V` corregido. Vale para promedio
y para PEPS.

Al final: fila en `recalculos` (con `diferencia_de_costo` de las salidas y `diferencia_a_resultados` de los repartos),
`saldos_de_articulos` al día y el evento `inventarios.costo_recalculado` con `diferencias: [{ movimientoId,
documentoId, diferenciaCentavos }]` si alguna salida cambió y `repartos: [{ documentoId, movimientoDeEntradaId,
diferenciaAbsorbidoCentavos, diferenciaAResultadosCentavos }]` si algún reparto cambió.

Las existencias por bodega no cambian en un recálculo (solo cantidades de su propio documento), así que no se tocan. El
cambio de método con autorización registrada tarde (§3.3) usa este mismo recálculo desde el 1 de enero, con causa
`cambio_de_metodo`.

### 7.4 PEPS

Cada entrada crea su capa (no las mitades de traslado). La salida consume las capas vigentes con cantidad, de la más
antigua (`fecha`, `secuencia`), y de cada una toma `round(valor_restante × q / cantidad_restante)` (la capa que se agota
entrega todo su valor restante).

**Devolución a proveedor (validación §2.5).** Rebaja **su propia capa** (la de la entrada que devuelve,
`movimiento_de_origen_id`), no la más antigua, al costo unitario de esa entrada `c_e`:

1. De su capa sale `q1 = min(q, cantidad_restante)` por `round(q1 × c_e)`.
2. Si de esa capa queda menos que lo devuelto, la diferencia `q2 = q − q1` se toma **al mismo costo `c_e`** de las capas
   siguientes, en orden PEPS.
3. **[decisión del arquitecto, para validar con el contador: VC-1]** Si una capa queda en cantidad cero con valor (por
   costos adicionales absorbidos o por la diferencia entre `c_e` y su costo) o el valor quedara negativo, ese residuo va
   a `monto_a_resultados` de la devolución, para cumplir `cantidad_restante > 0 or valor_restante = 0`. Con promedio se
   aplica lo mismo sobre `C` y `V`.

**Sobrante de un ajuste (V-5)** **[corrige el dictamen §4]**, que decía «al costo promedio vigente» para todos:

1. Con **promedio** y `C > 0`: al promedio vigente `V / C` en su posición.
2. Con **PEPS**, o con promedio y `C = 0`: al **costo ajustado de la última entrada con costo real** antes de su
   posición. «Costo real» = recepción de compra, saldo inicial, entrada manual con costo mayor que 0 o (en el futuro)
   entrada de producción; **no** cuentan las mitades de traslado, los sobrantes, las entradas por `error_de_registro` ni
   la donación a costo 0.
3. «Costo ajustado» = `(costo_total de la entrada + Σ monto de sus repartos vigentes) ÷ cantidad de la entrada`: incluye
   los costos adicionales y las rebajas que le tocaron. Mientras su capa tiene existencia es igual a `valor_restante ÷
   cantidad_restante`, porque la absorción es proporcional (interpretación de «valor de la capa ÷ su cantidad inicial» del
   contador; VC-2).
4. Sin ninguna entrada con costo real: se pide el costo a mano.
5. El costo del sobrante queda **fijo al aprobar** (`costo_del_metodo = false`) **[decisión del arquitecto]**: un recálculo
   posterior no lo cambia.
6. `error_de_registro` no sigue esta regla: entra al costo de la salida que corrige (V-6, §6.9).

### 7.5 Costos adicionales y rebajas (V-2: fórmula corregida)

El monto se reparte entre las entradas elegidas por la base (valor, cantidad, peso con `peso_kg_por_unidad_base`, o a
mano; el último renglón absorbe el redondeo). Para cada entrada `e` con su parte `m`, lo **absorbido** por la existencia
es `round(m × f)` y lo demás (`m − absorbido`) va a `a_resultados` (costo de ventas o gasto de lo que ya salió), donde `f`
es la fracción de la entrada que **sigue en existencia en la posición del documento de costo**:

- **PEPS**: `f = cantidad_restante / cantidad_inicial` de su capa **en esa posición** (no la de hoy).
- **Promedio** (factor exacto): `f = Π (1 − q_s / C_s)` sobre las **salidas vigentes** `s` (tipo `salida`: consumo,
  salida especial, faltante, devolución) que están **entre la entrada y el movimiento de valor** en el orden de §7.2, con
  `C_s` la cantidad del artículo justo antes de `s`. Las entradas posteriores **no** cambian `f`; las mitades de traslado
  no cuentan. Si alguna salida deja `C` en cero, `f = 0`. En el código: numerador `Π (C_s − q_s)` y denominador `Π C_s`
  en `BigInt` (diezmilésimas) y `absorbido = round(m × num / den)` al final, sin coma flotante.

`min(1, C / cantidad de la entrada)`, que traía este diseño, **solo acertaba sin otras compras**: con una entrada
posterior absorbía de más (validación §2.2). Lo absorbido entra como movimiento de valor (con su fecha: la del documento
de costo, nunca hacia atrás), y con PEPS suma al `valor_restante` de la capa. Una rebaja nunca deja el valor del artículo
negativo: el exceso va a resultados. `absorbido` y `a_resultados` se recalculan (§7.3) si cambia una salida anterior.

### 7.6 Ejemplos para las pruebas

- **Promedio**: entra 100 lb a Q2.00 (Q200.00) y 50 lb a Q2.30 (Q115.00): `C = 150`, `V = 315.00`, promedio
  2.100000. Sale 40 lb: `round(315.00 × 40 / 150) = 84.00`; quedan 110 lb y Q231.00. Sale 110 lb: costo = Q231.00
  (residuo); queda en cero.
- **Recálculo**: con lo anterior, se registra después una entrada del mismo día 1 de 100 lb a Q2.60: la salida de 40
  lb se recalcula con `C = 250`, `V = 575.00` → `92.00`; diferencia +Q8.00 en el evento.
- **PEPS**: las mismas entradas; salen 120 lb: 100 de la primera (Q200.00) y 20 de la segunda (`round(115.00 × 20 / 50) =
  46.00`) = Q246.00.
- **Negativa**: una salida con fecha anterior a la única entrada se rechaza aunque hoy haya existencia.
- **Costo adicional, una sola entrada** (promedio): flete Q30.00 sobre la entrada de 100 lb después de una salida de 40
  lb: `f = 1 − 40/100 = 0.6` → absorbe Q18.00 y Q12.00 a resultados.
- **Costo adicional con otra compra** (contraejemplo 1 del contador, promedio): entran 100 lb (A) y 900 lb (B), salen
  500 lb, llega un flete de Q30.00 sobre A: `f = 1 − 500/1000 = 0.5` → absorbe **Q15.00** y Q15.00 a resultados (la
  fórmula vieja absorbía Q30.00). Con **PEPS**, la salida agota la capa de A: `f = 0` → los Q30.00 a resultados.
- **El caso típico de una finca** (contraejemplo 2, promedio): entran 100 lb (A), salen 100, entran 100 (B); flete de
  Q30.00 sobre A: `f = 1 − 100/100 = 0` → **Q0.00** absorbido, Q30.00 a resultados (la fórmula vieja absorbía todo).
- **Recálculo de un reparto**: en el caso anterior se anula la salida de 100 lb: `f = 1` → absorbe Q30.00; `recalculos`
  guarda `diferencia_a_resultados = −30.00` y el evento lo lleva en `repartos`.
- **Traslado neutro**: con promedio, `C = 150`, `V = 315.00`; traslado de 50 lb de la bodega 1 a la 2: `C`, `V` y los
  saldos no cambian; la bodega 1 baja 50 y la 2 sube 50; una salida de la bodega 2 del mismo día va después de la
  entrada del traslado (orden 0) y no da negativa.
- **Devolución con PEPS**: capas A (100 lb a Q2.00) y B (50 lb a Q2.30); salen 120 lb (agota A y deja 30 de B); se
  devuelven 20 lb **de B**: salen de la capa B a Q2.30 = Q46.00 y quedan 10 lb de B (no toca A).
- **Sobrante con PEPS**: la última entrada con costo real es B (50 lb, Q115.00) con un flete repartido de Q5.00: costo
  ajustado `(115.00 + 5.00) / 50 = 2.400000`; un sobrante de 10 lb entra a Q24.00.

## 8. Saldos iniciales y la carga inicial (EM-2)

- Pantalla de Administración **«Saldos iniciales de inventario»** (con Excel): solo con fecha de inicio, carga **abierta**
  (`empresas.obtener_carga_inicial`, que bloquea la fila `for share`) y **ningún cierre**. Un renglón por artículo,
  bodega y lote (con su vencimiento), con cantidad (en cualquier unidad del artículo) y costo total; con PEPS, varios
  renglones del mismo artículo con su **fecha de la capa** (la de compra real, anterior a la fecha de inicio). Se guarda
  en un documento `saldo_inicial` por bodega con fecha = día anterior a la fecha de inicio.
- El método debe estar elegido antes del primer saldo inicial (§3.3): se pregunta en la misma pantalla si no lo está.
- Cada renglón de un artículo `repuestos` o `suministros` lleva el aviso del umbral de Activos fijos (AFI, §4.3): un
  equipo de reserva o repuesto importante que ya estaba en la empresa va a los saldos iniciales de **Activos fijos**.
- Corregir o eliminar renglones (`saldos-iniciales.editar` / `.eliminar`) con la carga abierta: anula y vuelve a crear
  el movimiento y recalcula hacia adelante si ya hubo movimientos (causa `saldo_inicial_corregido`); auditoría `corregir`
  o `eliminar` con el renglón.
- **Respuesta a `empresas.revisar_cierre_de_carga`** (`RevisarCierreDeCargaEnInventarios`):

| Código | Nivel | Mensaje |
|---|---|---|
| `sin_saldos_iniciales` | aviso | «No hay existencias de saldo inicial. Si la empresa tenía inventario al dd/mm/aaaa, cárguelo antes de cerrar.» |
| `existencias_sin_costo` | aviso | «N artículos tienen existencia con costo cero: revise su costo.» |
| `lotes_vencidos` | aviso | «N lotes de saldo inicial ya estaban vencidos al dd/mm/aaaa por Q x: considere el deterioro.» |
| `sin_conteo_de_respaldo` | aviso | «El saldo inicial no tiene un inventario físico que lo respalde; levante uno al empezar.» (solo si no hay conteos) |

  Cifras (`registro = null`): Artículos con existencia (cantidad), Valor del inventario (monto); por tipo de inventario
  (`registro` = `{ id: <tipo>, nombre: <nombre del tipo> }`) y por bodega (hasta completar 200). Resumen: «N artículos
  por Q x en M bodegas al dd/mm/aaaa». Ruta: `/inventarios/saldos-iniciales`.
- **Aviso `empresas.fecha_de_inicio_por_cambiar`**: rechaza (`inventario_con_fecha_fuera_de_la_carga`) si hay un cierre,
  algún movimiento que no sea de saldo inicial con fecha anterior a la nueva, o alguna capa con fecha igual o posterior.
  Si no, mueve la fecha de los documentos de saldo inicial al nuevo día anterior.

## 9. Eventos (`core/contratos/inventarios.contratos.ts`)

Se publican en el bus **después de confirmar**. Todos llevan `empresaId`, `documentoId`, `clase`, `numero`, `fecha`,
`bodegaId` y renglones `[{ movimientoId, articuloId, tipoDeInventario, cantidad (texto), costoCentavos }]`; el dinero en
**centavos de quetzal**.

| Evento | Cuándo | Datos propios (además de los comunes) |
|---|---|---|
| `inventarios.entrada_registrada` | Recepción, entrada manual | `documentoDeCompraId`, líneas del libro, `causa`; con `donacion_recibida`, `valorRazonableCentavos` para que Contabilidad abone el ingreso (V-10) |
| `inventarios.devolucion_a_proveedor` | Devolución | Entradas devueltas |
| `inventarios.costo_ajustado` | Costo adicional y rebaja | `repartos: [{ movimientoDeEntradaId, absorbidoCentavos, aResultadosCentavos }]`, origen (línea del libro o soporte) |
| `inventarios.salida_registrada` | Salida por consumo | `destino`, `conceptoDeGastoId`, `localidadId`, `departamentoId`, `activoFijoId` |
| `inventarios.salida_especial` | Retiro, donación, muestra | `causa`, `requiereFactura`, FEL |
| `inventarios.traslado_registrado` | Salida y recepción de traslado (informativo; sin dinero: el traslado es neutro, §7.2) | Origen, destino, `enTransito`, `recibido` |
| `inventarios.ajuste_aprobado` | Aprobar ajuste | Por línea: `causa`, `requiereFactura`; en los sobrantes, `destinoDelSobrante` (la variable de la empresa, INV-P11); en `error_de_registro` (V-6), `movimientoDeOrigenId` y el **destino original** de esa salida (`destino`, `conceptoDeGastoId`, `localidadId`, `departamentoId`, `activoFijoId`) para revertirlo, **sin** `destinoDelSobrante` |
| `inventarios.soporte_de_faltante_completado` (CT-INV-b) y `inventarios.soporte_de_faltante_retirado` (con **INV-SF**) | Completar, o dejar sin soporte, un faltante ya aprobado; con **INV-SF**, también anular un error de registro si el soporte del faltante cambió después | `ajusteId`, `movimientoId`, `tipoDeInventario`, `fecha` (el día en que se hizo), `fechaDelFaltante`, `costoCentavos` (lo que cambia de cuenta) y, con INV-SF, `ajusteDeCorreccionId` opcional. No llevan los datos comunes de arriba |
| `inventarios.costo_recalculado` | Recálculo con diferencias | `causa`; `diferencias: [{ movimientoId, documentoId, diferenciaCentavos }]`; `repartos: [{ documentoId, movimientoDeEntradaId, diferenciaAbsorbidoCentavos, diferenciaAResultadosCentavos }]` (V-2) |
| `inventarios.documento_anulado` | Anular cualquier documento | `documentoId`, `clase` (Contabilidad revierte lo suyo) |
| `inventarios.deterioro_registrado` / `deterioro_revertido` / `deterioro_anulado` | Deterioro | `articuloId`, `montoCentavos`, `noDeducible: true` |
| `inventarios.mes_cerrado` / `mes_reabierto` | Cierre | `periodo`, `valorTotalCentavos`, totales por tipo de inventario |
| `inventarios.metodo_cambiado` | Cambio de método | `metodo`, `desde` (1 de enero del año siguiente a la autorización, V-1), autorización |

Mediador: Inventarios **escucha** `libro-de-compras.documento_por_anular` y `…_por_eliminar` (R-1), **responde**
`empresas.revisar_cierre_de_carga`, **escucha** `empresas.fecha_de_inicio_por_cambiar`, **pide** al libro
`libro-de-compras.cambiar_marca_de_inventario` (V-8, §4.1) y **pide** a Activos fijos las órdenes de §4.3 (con
`activos-fijos.obtener_umbral_de_capitalizacion`, AFI). Para Ventas y Cultivos quedan reservadas (se declaran con ellos): `inventarios.registrar_salida_por_venta`
(responde el costo), `inventarios.registrar_devolucion_de_venta` (al costo de la salida original) e
`inventarios.registrar_entrada_de_produccion` (con el valor que da Cultivos, NIIF 13.15).
**Adenda INV-GA (2026-12-14):** `inventarios.registrar_salida_para_otro_modulo` (idempotente por origen, responde el costo; publica
`salida_registrada` con `moduloDeDestino` y `referenciaDeDestino`) y `anular_documento_de_origen` con la clase `salida_por_consumo`.
**VCJ-4j:** `inventarios.reclasificar_salida_por_venta` (idempotente por origen; comprueba permisos, ARQUITECTURA §4.8;
publica `ajuste_aprobado` o `salida_especial`).

## 10. Permisos, auditoría, errores y configuración

### 10.1 Permisos (`permisos.ts`, PLAN §3.5)

| Recurso | Permisos |
|---|---|
| Unidades | `inventarios.unidades.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Categorías | `inventarios.categorias.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Artículos (con conversiones y lotes) | `inventarios.articulos.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Bodegas | `inventarios.bodegas.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar`, `.ver-todas` (alcance total), `.asignar` (ventana de asignación) |
| Existencias y kardex | `inventarios.existencias.ver`; `inventarios.costos.ver` (ver montos y costos; sin él, los DTO llevan solo cantidades, INV-A7) |
| Política de costeo | `inventarios.metodo-de-costeo.ver`, `.elegir` (la primera, sin movimientos), `.cambiar` (con autorización de la SAT) |
| Recepciones (bandeja) | `inventarios.recepciones.ver`, `.crear`, `.anular`, `.descartar` (descartar y devolver líneas; también quita o pone la marca en el libro, V-8) |
| Costos adicionales y rebajas | `inventarios.costos-adicionales.crear`, `.anular` |
| Entradas manuales | `inventarios.entradas.crear`, `.anular` |
| Salidas | `inventarios.salidas.crear`, `.anular` |
| Salidas especiales | `inventarios.salidas-especiales.crear`, `.editar` (anotar la FEL), `.anular` |
| Traslados | `inventarios.traslados.crear`, `.recibir`, `.anular` |
| Ajustes | `inventarios.ajustes.ver`, `.crear`, `.aprobar` (y rechazar), `.anular` |
| Inventario físico | `inventarios.conteos.ver`, `.crear`, `.contar`, `.cerrar`, `.anular` |
| Cierre | `inventarios.cierres.ver`, `.cerrar`, `.reabrir` |
| Deterioro | `inventarios.deterioros.ver`, `.crear`, `.anular` |
| Saldos iniciales | `inventarios.saldos-iniciales.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar` |
| Autorizaciones del libro | `inventarios.autorizaciones-del-libro.ver`, `.crear`, `.editar`, `.eliminar` |
| Reportes | `inventarios.reportes.ver`, `.exportar` |

`recursosConAlcance`: `inventarios.bodegas` (`ALCANCE_DE_BODEGAS`, `permisoVerTodos: 'inventarios.bodegas.ver-todas'`,
`permisoAsignar: 'inventarios.bodegas.asignar'`). Las boletas, actas y fichas se imprimen con su `.ver`.

### 10.2 Auditoría (en la unidad de trabajo; `core.auditoria` solo se agrega)

| Caso de uso | `recurso` | `accion` | `anterior` |
|---|---|---|---|
| Inactivar, reactivar, eliminar unidad, categoría, artículo, bodega | `inventarios.<plural>` | `inactivar` / `reactivar` / `eliminar` | DTO |
| Asignar y quitar usuarios de una bodega | `inventarios.bodegas` | `asignar` / `quitar` | Usuario y bodega |
| Anular cualquier documento (recepción, entrada, salida, traslado, costo adicional) | `inventarios.<plural del documento>` | `anular` | DTO con sus renglones y costos |
| Anotar o corregir la FEL de una salida especial | `inventarios.salidas-especiales` | `corregir` | DTO anterior |
| Completar, corregir o dejar sin soporte un faltante aprobado, y responder por su factura (con **INV-SF**; hoy solo completar) | `inventarios.ajustes` | `corregir` / `quitar` | Las líneas como estaban y la huella del archivo que se desliga («INV-SF: diseño de datos», apartado N) |
| Descartar y devolver línea de la bandeja | `inventarios.recepciones` | `descartar` / `devolver` | Línea (documento, número, costo) y la causa (`causa` al descartar, `causaDelDescarte` al devolver); el libro audita aparte `corregir` de la marca (V-8) |
| Aprobar, rechazar, anular ajuste | `inventarios.ajustes` | `aprobar` (o `autorizar`) / `descartar` / `anular` | DTO con líneas, causas y soportes |
| Anular conteo | `inventarios.conteos` | `anular` | DTO con lo contado |
| Cerrar y reabrir mes | `inventarios.cierres` | `cerrar` / `reabrir` | Totales del cierre; motivo |
| Elegir y cambiar el método | `inventarios.metodos-de-costeo` | `corregir` (o `cambiar_metodo`) | Fila anterior; autorización |
| Anular deterioro | `inventarios.deterioros` | `anular` | DTO |
| Corregir o eliminar saldo inicial | `inventarios.saldos-iniciales` | `corregir` / `eliminar` | Renglón |

Permanentes (§4.2): `inventarios.metodos-de-costeo`, `inventarios.cierres`, `inventarios.ajustes`.

### 10.3 Errores nuevos (código propio, familias del core)

`existencia_negativa` (con artículo y fecha), `mes_cerrado`, `mes_anterior_sin_cerrar`, `cierre_sin_alcance_total`,
`cierre_con_bloqueos`, `solo_se_reabre_el_ultimo`, `bodega_en_conteo`, `conteo_en_curso_en_la_bodega`,
`bodega_fuera_de_alcance`, `traslado_a_la_misma_bodega`, `traslado_ya_recibido`, `linea_sobrerrecibida`,
`linea_descartada`, `linea_no_recibible` (documento anulado u otra empresa), `lote_obligatorio`, `vencimiento_obligatorio`,
`unidad_sin_conversion`, `articulo_con_existencias`, `articulo_con_movimientos`, `unidad_base_fija`,
`metodo_no_elegido`, `metodo_fijado`, `cambio_de_metodo_sin_autorizacion`, `cambio_de_metodo_con_meses_cerrados` (con
los meses; reemplaza a `cambio_de_metodo_con_movimientos`, V-1), `error_de_registro_sin_salida`,
`error_de_registro_mayor_que_la_salida`, `error_de_registro_en_mes_abierto`, `error_de_registro_de_obra` (V-6, INV-A16),
`linea_con_recepciones` (descartar una línea ya recibida),
`aprobar_lo_propio`, `ajuste_no_por_aprobar`, `deterioro_mayor_que_el_valor`, `reversion_mayor_que_la_estimacion`,
`fecha_anterior_al_inicio`, `carga_inicial_cerrada`, `saldos_con_cierres`, `inventario_con_fecha_fuera_de_la_carga`,
`documento_con_recepciones` (el que recibe Libro de compras al anular o eliminar), `activo_fijo_no_disponible`,
`linea_con_dos_destinos_del_costo` (en Libro de compras), `causa_de_descarte_obligatoria` y
`causa_de_descarte_no_aplica` (INV-5d, 400 con `campo: causa`). Con **INV-SF** se suman los de su apartado M.

### 10.4 Configuración (`configuracion.ts`; solo niveles `instalacion` y `empresa`)

| Clave | Nivel | Valor por omisión | Para qué |
|---|---|---|---|
| `inventarios.costeo.metodo_inicial` | empresa, instalación | `promedio_ponderado` | El que se propone y se fija con el primer movimiento si nadie eligió (§3.3) |
| `inventarios.traslados.con_transito` | empresa | `false` | §6.7 (INV-A11) |
| `inventarios.ajustes.requiere_aprobacion` | empresa | `true` | §6.9 (INV-A6); apagada, quien registra también puede anular |
| `inventarios.ajustes.aprobar_lo_propio` | empresa | `false` | Segregación de funciones; rige al aprobar y al anular |
| `inventarios.ajustes.destino_del_sobrante` | empresa | `otros_ingresos` | `otros_ingresos` o `menor_costo_de_ventas`; solo viaja en el evento (INV-P11) |
| `inventarios.conteos.bloquear_bodega` | empresa | `true` | §6.10 (INV-A8) |
| `inventarios.vencimientos.dias_de_aviso` | empresa, instalación | `30` | Etiqueta «Por vencer» y reporte |
| `inventarios.codigos.prefijo` | empresa | `ART-` | Código propuesto del artículo; `publica: true` |
| `inventarios.recepciones.causa_al_descartar_compra_anterior` | cuenta, empresa | `saldos_iniciales` | `saldos_iniciales`, `gasto` o `ninguna` (obliga a elegir); `publica: true` (INV-5d) |
| `inventarios.recepciones.meses_para_preguntar_saldo_inicial` | cuenta, empresa | `3` | De 0 a 24: plazo de la casilla en una compra posterior (INV-5d) |
| `inventarios.recepciones.avisar_nota_sin_marca` | cuenta, empresa | `true` | Aviso de la nota sin marca, al devolver y (INV-5d) al descartar |
| `inventarios.recepciones.causa_del_resto` | cuenta, empresa | `ninguna` | `gasto`, `saldos_iniciales`, `sin_soporte` o `ninguna`: solo deja marcada la causa al descartar un resto; `publica: true` (INV-5f) |

## 11. API (todas con `proteger({ permiso })`; dinero como texto, cantidades como texto con 4 decimales)

| Método y ruta | Permiso |
|---|---|
| `GET/POST /inventarios/unidades`, `PUT …/:id`, `POST …/:id/inactivar` y `/reactivar`, `DELETE …/:id`; `GET …/exportar`, `…/plantilla`, `POST …/importar` | `unidades.*` |
| Lo mismo para `/inventarios/categorias`, `/inventarios/articulos` (con `PUT …/:id/conversiones` y `GET/POST …/:id/lotes`) y `/inventarios/bodegas` (con `GET/PUT …/:id/accesos`) | `<plural>.*`; accesos con `bodegas.asignar` |
| `GET /inventarios/existencias` (filtros: bodega, categoría, tipo, artículo, lote, bajo el mínimo, por vencer), `GET /inventarios/articulos/:id/kardex` (bodega, desde, hasta) | `existencias.ver` (+ `costos.ver` para montos). El kardex **con** bodega da el saldo de esa bodega (§13); **sin** bodega, o con `saldo_*` de la empresa, exige `bodegas.ver-todas` |
| `GET /inventarios/metodo-de-costeo`, `POST …` (elegir), `POST …/cambios` (con autorización, multipart para el archivo) | `metodo-de-costeo.*` |
| `GET /inventarios/por-recibir`, `POST /inventarios/recepciones`, `POST …/:id/anular`, `POST /inventarios/por-recibir/:lineaId/descartar` (`{ motivo, causa? }`) y `/devolver`, `GET /inventarios/por-recibir/descartadas?desde&hasta&proveedorId&pagina&limite` | `recepciones.*` |
| `POST /inventarios/devoluciones-a-proveedor`, `POST /inventarios/rebajas-de-costo`, `POST /inventarios/costos-adicionales`, `POST …/:id/anular` | `recepciones.crear` / `costos-adicionales.*` |
| `POST /inventarios/entradas`, `POST /inventarios/salidas`, `POST /inventarios/salidas-especiales` (y `PUT …/:id/fel`), cada uno con `POST …/:id/anular` | `entradas.*`, `salidas.*`, `salidas-especiales.*` |
| `GET /inventarios/documentos` (lista de todos con filtros), `GET …/:id` (con renglones), `GET …/:id/boleta` | `existencias.ver` |
| `POST /inventarios/traslados`, `POST …/:id/recibir`, `POST …/:id/anular` | `traslados.*` |
| `GET/POST /inventarios/ajustes`, `POST …/:id/aprobar`, `/rechazar`, `/anular`, `POST …/lineas/:lineaId/soporte` (multipart); las demás del soporte y las de la factura, en «INV-SF: diseño de datos», apartado M | `ajustes.*` |
| `GET/POST /inventarios/conteos`, `GET …/:id`, `POST …/:id/contar` (`{ articuloId | codigo, loteId?, contado }`), `POST …/:id/cerrar`, `/anular`, `GET …/:id/acta` | `conteos.*` |
| `GET /inventarios/cierres`, `GET …/:periodo/revision`, `POST …/:periodo/cerrar` (con la huella de la revisión, como EM-2), `POST …/:periodo/reabrir` | `cierres.*` |
| `GET/POST /inventarios/deterioros`, `POST …/:id/anular` | `deterioros.*` |
| `GET/POST /inventarios/saldos-iniciales`, `PUT …/:movimientoId`, `DELETE …/:movimientoId`; `GET …/exportar`, `…/plantilla`, `POST …/importar` | `saldos-iniciales.*` |
| `GET/POST /inventarios/autorizaciones-del-libro`, `PUT …/:id`, `DELETE …/:id` | `autorizaciones-del-libro.*` |
| `GET /inventarios/reportes/<reporte>` y `…/<reporte>/exportar` | `reportes.ver` / `.exportar` (+ `costos.ver` para montos) |

Límites: `contar` es la ruta más usada del conteo: con el límite general de la API; los soportes con el `limitarSubidas`
de archivos.

## 12. Cliente (`cliente/src/modulos/inventarios/`)

| Sección del menú | Pantalla | Forma |
|---|---|---|
| Operación | **Existencias** | Lista con tarjetas por artículo (código, nombre, existencia total y por bodega, costo y valor si puede verlos, etiquetas «Bajo el mínimo», «Por vencer», «Sin existencia») → **ficha del artículo** (`DatosDelRegistro`) con pestañas Datos, Existencias por bodega y lote, Kardex, Conversiones. Quien no ve todas las bodegas ve «Existencia en sus bodegas» (no el total de la empresa) y el kardex de cada bodega suya con su propio saldo (§13) |
| Operación | **Por recibir** (bandeja) | Lista agrupada por documento del libro; elegir líneas → ventana «Recibir» (artículo, lote, cantidad con su unidad, monto, con el pendiente a la vista; aviso del umbral de activos fijos, AFI); descartar con motivo y la advertencia «La línea dejará de ser inventario en el Libro de compras» (V-8); devolución o rebaja para las notas |
| Operación | **Movimientos** | Lista de documentos con filtros (clase, bodega, fecha, estado) → ficha imprimible; botones «Entrada», «Salida», «Salida especial», «Costo adicional» (formularios en página, renglones con buscador de artículo y lector de código) |
| Operación | **Traslados** | Elegir origen y destino → renglones → boleta; «Por recibir» para los en tránsito |
| Operación | **Ajustes** | Lista por estado; registrar; aprobar y rechazar; adjuntar actas. En un renglón `error_de_registro`, elegir la salida que corrige (buscador de salidas del artículo en meses cerrados) |
| Operación | **Inventario físico** | Abrir por bodega; pantalla de conteo para el teléfono: botón grande «Escanear», último leído, contadores (esperados, contados, pendientes), búsqueda por código como respaldo; cerrar con resumen; acta imprimible |
| Operación | **Cierre de inventario** | Meses con estado; «Revisar» (hallazgos y totales, como EM-2), «Cerrar», «Reabrir» con motivo |
| Operación | **Deterioro** | Lista y registro al cierre |
| Administración | **Artículos**, **Categorías**, **Unidades de medida**, **Bodegas** (con asignación de usuarios) | Catálogos con Excel (artículo: formulario en página con `CamposDeArticulo`) |
| Administración | **Política de costeo** | El método vigente, su historia y «Cambiar método» con la autorización de la SAT: muestra «Rige desde el 1 de enero de AAAA» calculado con la fecha de la autorización (V-1) |
| Administración | **Saldos iniciales de inventario** (con Excel) | Lista con totales del cuadre; avisos de la carga cerrada |
| Administración | **Libro de inventarios** (autorizaciones y folios) | Catálogo |
| Reportes | §13 | Imprimir y exportar |

Notas: la página solo arma; composables `usarExistencias`, `usarPorRecibir`, `usarDocumentoDeInventario`,
`usarConteo`, `usarCierreDeInventario`; la lógica pura (conversión de unidades para mostrar, reparto del costo
adicional, armado de renglones, validación del pendiente de la línea) en `edicion-de-*.ts` con pruebas. Cantidades y
costos con `utilidades/formato.ts` (hacen falta formatos de cantidad con 4 decimales y de costo unitario con 6, que se
agregan ahí). Sin `costos.ver`, ninguna pantalla muestra montos. El lector de código de barras y QR comparte la
dependencia que elija Activos fijos (AF-12c), revisada por `seguridad`.

## 13. Reportes (sección Reportes: imprimir y exportar)

| Reporte | Contenido | Filtros |
|---|---|---|
| **Kardex por artículo** | Movimientos en orden (§7.2) con entradas, salidas, saldo en cantidad, costo unitario y valor; los traslados se ven con su cantidad y sin valor | Artículo, bodega, desde, hasta |
| **Existencias valuadas** | Por artículo (y bodega): cantidad, costo unitario, valor; totales por tipo y categoría. A un mes cerrado sale de `existencias_al_cierre`; a otra fecha, de los movimientos (y lo dice) | Fecha de corte, bodega, tipo, categoría |
| **Reporte semestral (SAT)** | Corte 30-jun o 31-dic (mes cerrado obligatorio): columnas de la plantilla oficial (V-4), con el número de autorización y los folios. Aviso si la empresa no está en el régimen sobre las utilidades a esa fecha (no la obliga) | Semestre |
| **Detalle para el Libro de inventarios** | Apertura (saldos iniciales) y cada cierre anual: artículo, cantidad, costo unitario, valor, totales por tipo; espacio para firmas del comerciante y el contador | Año |
| **Artículos por vencer** | Lotes con vencimiento dentro de N días o vencidos, con existencia por bodega | Días, bodega |
| **Rotación y obsolescencia** | Salidas del período ÷ existencia media, días de inventario, artículos sin movimiento en N meses (apoyo al VNR). Son salidas las ventas, los consumos (también a producción y a obra) y las salidas especiales, **netas de anulaciones y devoluciones**; no los traslados, los ajustes ni las devoluciones a proveedor (DEMO-6m, 3C1: antes las ventas no contaban porque el reporte es anterior a ellas, no por decisión) | Período, bodega |
| **Consumos por destino** | Salidas por concepto de gasto, localidad, departamento y activo fijo | Período |
| **Ajustes y faltantes** | Por causa, con soporte sí o no y si requiere factura (FEL anotada o pendiente) | Período, bodega |
| **Cuadre del kardex** | Existencias de la caché contra la suma de movimientos; valor de `saldos_de_articulos` contra el último saldo; capas contra saldo. Debe salir vacío (control técnico para soporte y auditoría) | — |
| Documentos | Boleta de traslado, comprobante de entrada y de salida, acta de ajuste, acta de inventario físico | Desde su pantalla |

*Con **INV-SF**, el reporte «Ajustes y faltantes» dice de la factura de cada línea: «Anotada», «Pendiente», «No se factura» o «No aplica», y su número.*

Los reportes respetan el alcance por bodega: quien no ve todas lo dice el encabezado («Solo las bodegas asignadas»). El
reporte semestral y el Libro de inventarios exigen alcance total (si no, saldrían incompletos).

**Kardex por bodega y su saldo (decisión de RLS validada; condición para `seguridad`).** `saldo_cantidad` y
`saldo_valor` de `movimientos` son de **toda la empresa** y revelarían lo que hay en bodegas que el usuario no ve. Por
eso:

- El kardex **de una bodega** calcula su **propio saldo en cantidad** con una suma acumulada de las cantidades de esa
  bodega (con las mitades de traslado), en el orden de §7.2, sobre los movimientos unidos a sus documentos (con la RLS de
  alcance) y con `movimientos_bodega_idx`. Con `costos.ver`, el valor de esa bodega es su cantidad × el costo unitario de
  la empresa en esa posición (el costo es un precio, no una cantidad: no revela otras bodegas).
- Las columnas de saldo **de la empresa** y el kardex **sin** bodega solo salen con alcance total
  (`inventarios.bodegas.ver-todas`). Sin él, el DTO no las trae (no basta con ocultarlas en el cliente).
- Lo mismo para `saldos_de_articulos` (§5.12). Una prueba con dos bodegueros revisa que ninguno reciba cantidades de la
  bodega del otro, ni por el kardex ni por la ficha ni por los reportes (R-3).

**Reporte semestral y tipos de inventario (V-4).** Los siete tipos del artículo se quedan (sirven para las cuentas
contables) y el dominio guarda una **correspondencia fija tipo → clase de la SAT** (`CLASE_SAT_POR_TIPO`):

| Tipo del artículo | Clase de la SAT (Deloitte 2025, certeza B hasta ver la plantilla) |
|---|---|
| `mercaderia` | Bienes disponibles para la venta |
| `materia_prima`, `empaques` | Materia prima |
| `producto_en_proceso` | Producto en proceso |
| `producto_terminado` | Producto terminado |
| `suministros`, `repuestos` (consumo interno) | **Por decidir con la plantilla** (pregunta INV-P14): materia prima o no se reportan. Mientras tanto salen en un bloque aparte «Sin clase de la SAT» |

- **Mercadería en tránsito** para la SAT = lo **comprado y aún no recibido** (una importación en camino), **no** el traslado
  interno: son las líneas del libro marcadas inventario, emitidas hasta el corte y sin recepción vigente con fecha hasta el
  corte (se calcula desde la bandeja con las fechas, sin tabla nueva), si la propiedad ya pasó. El traslado interno en
  tránsito sigue en la clase de su artículo. La decisión final (incluirlas o no, y cómo saber si la propiedad pasó) espera
  la plantilla.
- **Pignorado y consignación** son **estados** de un bien propio, no tipos: fuera de v1. La mercadería **de terceros** en
  consignación no se reporta.
- Desde el 6-jun-2025 el reporte se presenta en la Agencia Virtual con el número de autorización del Libro de inventarios
  y los folios (`autorizaciones_del_libro`). Las columnas se cierran al ver la plantilla (INV-P8).

## 14. Excel (según la sección del menú)

| Pantalla | Sección | Importar | Exportar |
|---|---|---|---|
| Unidades, Categorías | Administración | Sí | Sí |
| Artículos | Administración | Sí: código, nombre, categoría y unidad base por nombre, tipo, lotes, vencimiento, código de barras, concepto de gasto por nombre, mínimo, peso | Sí |
| Bodegas | Administración | Sí: código, nombre, localidad por nombre, responsable. Con `sinAsignarAlCrear` (el que importa no queda asignado) | Sí |
| Saldos iniciales de inventario | Administración | Sí: artículo (código), bodega (código), lote y vencimiento, cantidad, unidad, costo total, fecha de la capa (PEPS); todo o nada, ensayo, 5,000 filas | Sí |
| Política de costeo, Libro de inventarios | Administración | No (pocos datos) | No |
| Existencias, bandeja, movimientos, traslados, ajustes, conteos, cierre, deterioro | Operación | No | No (se consulta en los reportes) |
| Reportes | Reportes | No | Sí |

Columnas en `http/<plural>.columnas.ts` con `validadorDeZod` del mismo esquema del formulario; cantidades y montos como
texto.

## 15. Convivencia y riesgos

| # | Tema | Qué pasa | Qué se hace |
|---|---|---|---|
| R-1 | Anular o eliminar en el libro un documento con recepciones | Inventarios escucha `documento_por_anular` y `…_por_eliminar` y lanza `documento_con_recepciones` (con los números) si tiene recepciones, devoluciones, rebajas o costos adicionales vigentes. **Con Inventarios inactivo el mediador no lo llama** | Eliminar sigue bloqueado por la llave de `movimientos` (el libro traduce el error de llave a un mensaje claro, paso INV-5). Anular con el módulo inactivo deja recepciones de un documento anulado: el **cierre lo bloquea** y la ficha lo marca, hasta anularlas |
| R-2 | Una misma línea a gasto, activo fijo e inventario | Imposible: el `check` de la línea; el concepto propone una sola marca | Descartar en la bandeja si la marca de inventario estaba mal: **quita la marca en el libro** (V-8, P-2 a), así Contabilidad no carga a inventario algo que no entró al kardex |
| R-3 | Alcance por bodega y movimientos sin la política | Un `select` directo a `movimientos` mostraría otras bodegas | El repositorio solo lee movimientos unidos a `documentos`; prueba de aislamiento con dos bodegueros (lista, kardex, ficha, reportes) |
| R-4 | Recálculo largo | Un artículo de mucho uso con un movimiento a inicio de mes reescribe todas sus salidas del mes | Solo meses abiertos; se actualizan solo las filas que cambian; aviso en la pantalla si se registra con fecha anterior («recalculará N salidas»). Prueba de rendimiento con 5,000 movimientos de un artículo en un mes |
| R-5 | Bloqueos entre documentos | Dos documentos con los mismos artículos | Candados por artículo ordenados por id; el del cierre compartido primero |
| R-6 | Caja chica o anticipos con vales sin factura | No hay línea que recibir | Entrada manual con soporte o factura especial en el libro (§4.4) |
| R-7 | Multimoneda | Una factura en USD llega al libro con sus líneas en GTQ | El costo se toma en GTQ y nunca se revalúa (no monetario). Sin columnas de moneda |
| R-8 | Activos fijos inactivo o no programado | Las salidas a obra o mantenimiento no tienen a quién avisar | No se ofrecen esos destinos; INV-AF se programa después de AF-3 |
| R-9 | Ventas y Cultivos (futuros) | Necesitan sacar al costo y meter cosecha | Dependerán de `inventarios` y usarán las órdenes reservadas de §9; Inventarios no depende de ellos |
| R-10 | Contabilidad (futura) | Necesita cuentas por tipo de inventario y por concepto de gasto | Las guarda Contabilidad (sus enlaces tipo → cuenta), como con Bancos y Activos fijos |
| R-11 | Cachés que se desvían | `existencias` y `saldos_de_articulos` no cuadran con el kardex por un error de programación | Se escriben solo en el mismo caso de uso que el movimiento; reporte «Cuadre del kardex» y una prueba que lo corre después de cada prueba de integración del módulo |
| R-12 | Volumen | 300 artículos y 2,000 movimientos al mes = 24,000 filas al año por empresa | Índices parciales por `vigente`; el reporte del período lee por `(empresa_id, fecha)`; las existencias salen de la caché |
| R-13 | Mismo usuario que registra y aprueba un faltante | Riesgo de ocultar robos | `aprobar_lo_propio = false` por omisión; quien registró tampoco lo anula solo (VCJ-4j) |
| R-14 | `error_de_registro` usado para esconder un faltante real y no pagar el IVA (V-6) | Un faltante disfrazado de corrección | Siempre referido a la salida que corrige (de un mes cerrado), con tope en su cantidad, aprobado por otro usuario; el reporte «Ajustes y faltantes» los lista aparte |
| R-15 | Bienes de uso marcados como inventario («lo voy a guardar») (AFI) | El balance muestra inventario lo que es activo fijo; el reporte semestral se infla | Ayuda de las casillas del libro; aviso del umbral (§4.3); descartar en la bandeja (quita la marca) y registrar en Activos fijos |
| R-16 | Quitar la marca de inventario del libro desde otro módulo (V-8) | Un cambio en el libro que no hizo el libro | Solo por la orden del libro (§4.1), solo esa columna, con auditoría en el libro y sin cambiar ninguna cifra declarada; la revisa `seguridad` |

## 16. Pasos (un commit cada uno; servidor y cliente por separado, con pruebas)

| Paso | Qué | Quién |
|---|---|---|
| **INV-0** | Libro de compras: `es_inventario` en líneas y conceptos con sus checks, único de líneas (si AF-0 no lo trajo), dominio, Zod, Excel y bandeja de DTE; pruebas de los checks y de la exclusión con activo fijo | backend |
| INV-0c | Casilla «Inventario» en la línea y en el concepto de gasto (excluyente con «Activo fijo»), con la ayuda «Activo fijo: lo que se va a usar, aunque se guarde; Inventario: lo que se va a vender o consumir» (AFI-9) | frontend |
| **INV-1** | Esqueleto del módulo, `0001_inv1_catalogos`, auditoría permanente, configuración, semilla perezosa de unidades, artículos con conversiones y lotes, Excel; pruebas de tablas, de API y de conversiones | backend |
| INV-1c | Unidades, Categorías y Artículos (catálogos con Excel, ficha del artículo sin kardex) | frontend |
| **INV-2** | Bodegas con alcance, accesos, ventana de asignación, Excel con `sinAsignarAlCrear`; pruebas de aislamiento | backend — **hecho** (2026-11-19, migración `0003_inv2_bodegas_y_accesos`) |
| INV-2c | Bodegas y asignación de usuarios | frontend — **hecho** (2026-11-23) |
| **INV-3** | Motor de costeo puro (§7: promedio, PEPS, recálculo, redondeo, negativos, costos adicionales con el **factor exacto** de V-2 y su recálculo, **traslados neutros**, devolución PEPS sobre su capa, sobrante de V-5) con todos los ejemplos de §7.6; sin base de datos. **No se programa con la fórmula vieja** (`min(1, C/q)`) | backend |
| **INV-4** | `0004_inv4_kardex`: métodos de costeo (elegir, con el `check` de `desde` de V-1), documentos, movimientos (con `tipo = 'traslado'` y `movimientos_bodega_idx`), existencias, saldos, capas, recálculos (con las columnas de repartos); entradas manuales (donación con valor razonable, V-10), salidas por consumo (destino `gasto`), anular; candados; kardex por bodega con su propio saldo y sin los saldos de la empresa para quien no ve todas; pruebas de concurrencia, de recálculo, de RLS con dos bodegueros (R-3) y de cuadre | backend — **hecho** (2026-11-19, migración `0004_inv4_kardex`, con las guardias de unidad base fija, inactivar con existencias y el candado del método; queda `CambiarMetodoDeCosteo`, los cierres reales y los repartos con INV-5, INV-8 y el cambio de método: ver la bitácora de `PLAN.md`) |
| INV-4c | Existencias, ficha con kardex, Movimientos (entrada y salida), Política de costeo | frontend — **hecho** (2026-11-23; el kardex es una pantalla propia por artículo, no una pestaña de la ficha; salidas a obra de activos fijos y salidas especiales quedan para sus pasos) |
| **INV-5** | Bandeja por recibir, recepciones, devoluciones (PEPS sobre su capa), rebajas, descartes **con la orden `libro-de-compras.cambiar_marca_de_inventario`** (V-8; la orden la programa el libro en este mismo paso, con su auditoría y su prueba), avisos del libro (R-1) y mensaje del error de llave en el libro | backend — **hecho** (2026-11-19, migración `0005_inv5_recepciones`, con la columna `quito_la_marca` en los descartes; la devolución valida su costo contra la línea de la nota y su fecha contra las entradas; quedan los costos adicionales, el aviso del umbral de Activos fijos y el bloqueo del cierre: ver la bitácora de `PLAN.md`) |
| INV-5c | Por recibir | frontend — **hecho** (2026-11-23, con recepción en lote, descartar, devolución y rebaja; falta filtrar por proveedor y listar lo descartado, que va en INV-5d e INV-5dc; correcciones de la revisión aplicadas el mismo día) |
| INV-5d | Causa del descarte en una compra emitida antes del inicio de la empresa: «Ya está en los saldos iniciales» va a `apertura_por_regularizar` y no al gasto, y Cultivos no ofrece ni acepta esa línea para un ciclo ni para la bolsa común. En una compra posterior la causa es opcional, con avisos y un plazo por empresa. Lista de lo descartado en «Por recibir», con filtros, y avisos al devolver a la bandeja; índice parcial. Además, lo que el diseño encontró: la fecha de efecto en el cambio de marca, las notas de crédito marcadas que hoy no salen en la bandeja y la línea que se registró con Inventarios apagado. Migración `0037`. Pruebas: las dos causas, en compra y en nota de crédito, con la puente en cero y el gasto sin cambio en la primera; ida y vuelta con cada cuenta en cero; IVA no acreditable; los tres valores de la clave; la línea rechazada en Cultivos antes y después de cerrar un mes de Inventarios; Contabilidad apagada y reproceso; en la lista, otro día y otro usuario, sin permiso, documento anulado, paginación y otra empresa; y las demás del diseño | backend — **hecho** (2026-12-23; servidor, migración `0037`; sale a producción junto con INV-5dc; antes del primer cliente que use Inventarios o Cultivos). Decisiones y pendientes en «INV-5d programado (2026-12-23)», al final. Reemplaza la pregunta que CU-5f hace en toda línea apartada: con «Ya está en los saldos iniciales» no se ofrece ni se acepta, con «Es un gasto» sigue la regla de CU-5f, y en los descartes sin causa la pregunta sigue. Ver `diseno-contabilidad.md`, las dos respuestas de CT-ORI-d, y `diseno-cultivos.md`, «Respuesta del representante del usuario (2026-12-22): CU-5f» |
| INV-5dc | Pestaña «Descartadas» en «Por recibir», con filtros, páginas y «Devolver a la bandeja»; la causa en la ventana de descarte, ya marcada según la clave, y la casilla sin marcar en una compra posterior; textos y ayuda para el contador. Pruebas: cuándo se pide la causa y cuál viene marcada, `ninguna` obliga a elegir, los botones de la nota de crédito, la página que se vacía al devolver, sin permiso, y en el teléfono | frontend — **hecho** (2026-12-23; espera a INV-5d y sale a producción junto con él; falta revisarlo en el navegador). Ver «INV-5dc programado (2026-12-23)», al final |
| INV-5e | Aplica una nota de crédito a mercadería del saldo inicial, como devolución o como rebaja: factura del sistema anterior, factura descartada con «Ya está en los saldos iniciales» y nota sin marca. También la nota de un flete u otro costo adicional, entre las mismas entradas que lo recibieron. Usa la absorción de §7.5 y lleva su propio movimiento: no modifica el saldo inicial | backend y frontend — **hecho** (2026-12-27; falta revisarlo en el navegador). Migración `0041`. Decisiones y pendientes en «INV-5e programado (2026-12-27)», al final |
| INV-5f | Descarta el resto de una línea recibida o repartida en parte, o lo que una nota de crédito cubre porque nunca llegó, y lo devuelve. Un solo botón «Aplicar la nota». Migración `0040` | backend y frontend — **hecho** (2026-12-27; falta revisarlo en el navegador). Decisiones y pendientes en «INV-5f programado (2026-12-27)», al final |
| **INV-6** | Traslados con y sin tránsito, neutros para el costeo (§7.2), boleta; prueba de que un traslado con PEPS no cambia el orden de consumo y de que lo que viaja sigue en el valor | backend — **hecho** (2026-11-23, migración `0006_inv6_traslados`; la bitácora de `PLAN.md` dice cómo se resolvió la visibilidad del destino; correcciones de la revisión con la migración `0007_inv6_recepcion_de_traslado`: destinos elegibles, «Por recibir» por bodega de destino, boleta completa para el remitente y guarda de bodegas con traslados en tránsito) |
| INV-6c | Traslados | frontend — **hecho** (2026-11-24, con recibir desde la lista y la boleta como ficha; ver la bitácora de `PLAN.md`) |
| **INV-7** | Saldos iniciales, pregunta de EM-2, aviso de fecha de inicio, Excel | backend — **hecho** (2026-11-23, migraciones `0008_inv7_saldos_iniciales` y `0009_inv7_reubicar_saldos_iniciales`; queda el aviso del umbral de Activos fijos con AFI-9; correcciones de la revisión en `0010_inv7_saldo_inicial_sin_repetir`; ver la bitácora de `PLAN.md`) |
| INV-7c | Saldos iniciales de inventario | frontend — **hecho** (2026-11-24; queda el aviso del umbral de AFI-9, ver la bitácora de `PLAN.md`) |
| **INV-8** | Cierres y existencias al cierre (con el renglón «En tránsito interno»); revisar, cerrar, reabrir; eventos del bus | backend — **hecho** (2026-11-23, migración `0011_inv8_cierres`; con la pregunta `inventarios.revisar_cierre_del_mes` a los demás módulos y pruebas de concurrencia, y corregido tras la revisión: meses anteriores al primer cierre congelados, sin montos sin `costos.ver` ni alcance, aviso de la bandeja por fecha de emisión, y sin interbloqueo entre cerrar y cambiar la fecha de inicio; quedan los avisos de ajustes, conteos y deterioros con INV-9, INV-10 e INV-12: ver la bitácora de `PLAN.md`) |
| INV-8c | Cierre de inventario | frontend |
| **INV-9** | Ajustes con aprobación, soportes (archivos), regla de IVA (§6.8, **régimen con débito = solo `general`**, V-3), `error_de_registro` referido a la salida que corrige (V-6), sobrante (V-5), salidas especiales (avisos de V-7) | backend — **hecho** (2026-11-24, migraciones `0012_inv9_ajustes_y_salidas_especiales` y `0013_inv9_entradas_para_sobrantes`; quedan los ajustes por conteo con INV-10: ver la bitácora de `PLAN.md`) |

| INV-8c | Cierre de inventario | frontend — **hecho** (2026-11-24; ver la bitácora de `PLAN.md`) |
| **INV-9** | Ajustes con aprobación, soportes (archivos), regla de IVA (§6.8, **régimen con débito = solo `general`**, V-3), `error_de_registro` referido a la salida que corrige (V-6), sobrante (V-5), salidas especiales (avisos de V-7) | backend |
| INV-9c | Ajustes y salida especial | frontend |
| **INV-SF** | Soporte y factura del faltante: resolver la marca «Requiere factura», corregir o quitar el soporte, número mientras espera, fecha del acta, aviso del cierre y reporte; además (VCJ-4j) qué se avisa al anular un ajuste con la factura ya anotada, «No aplica» en un faltante anulado o corregido por completo y «Dejar sin soporte» vaciando `soporte_archivo_id` (`diseno-contabilidad.md`, «CT-INV-bc: respuesta del representante»). **Diseñado y corregido (2026-12-23), con los dictámenes de los especialistas y la respuesta del representante: se puede programar.** Incluye la tabla `archivos_desligados`, el permiso `ajustes.facturar` y la partida al anular un error de registro. Diseño, pruebas y orden de los commits: «INV-SF: diseño de datos (2026-12-23)», al final. **Antes de la primera empresa en producción que use Inventarios** | backend — **hecho** (2026-12-23, unido con VCJ-4j y con las correcciones de su revisión; migraciones de Inventarios `0038` y de Contabilidad `0030`; ver «Hecho al programar» y «Unión con VCJ-4j», al final de INV-SF). **Pendiente**, de VCJ-4j: las citas de ley de la pantalla de salidas especiales (`avisosDeSalidaEspecial` y `avisoDeIvaDeSalidaEspecial`) y la marca de una donación entre familiares | Lo planifica `arquitecto-de-datos`; revisan `seguridad` y `contador-guatemala`. **Antes de la primera empresa en producción que use Inventarios** |
| INV-SFc | Pantallas de INV-SF, con el costo por facturar y el recordatorio de las causas antes de aprobar un inventario físico, incluida la causa y el soporte de un faltante de conteo, y los textos de IVA solo con débito fiscal. Lista completa: «INV-SF: diseño de datos», apartado S | frontend — **hecho** (2026-12-23; ver «Pantallas hechas») |
| **INV-OBR** | Costo de una obra en uso: restar en Activos fijos la rebaja, deshacer un costo posterior ya depreciado, el «nota de crédito» de «Costo posterior», el monto de la obra en el aviso y evaluar proponer el costo posterior («Respuesta del representante del usuario (2026-12-23): INV-SF, revisión del código», punto 9). **Antes de la primera empresa en producción con Inventarios y Activos fijos** | diseño (`contador-guatemala`, `arquitecto-de-datos`), después backend y frontend — pendiente |
| **INV-PD** (nuevo, VCJ-4j) | Quitar a la aplicación el privilegio `delete` en documentos, ajustes y movimientos de Inventarios. No frena; se recomienda antes de producción | backend — pendiente |
| **INV-10** | Inventario físico (bloqueo de bodega, cierre con ajuste) | backend — **hecho** (2026-11-24, migraciones `0014_inv10_conteos` y `0015_inv10_bodega_en_conteo`; con la corrección de líneas del ajuste de conteo y los avisos del cierre: ver la bitácora de `PLAN.md`) |
| INV-10c | Conteo desde el teléfono con lector (dependencia compartida con AF-12c) | frontend |
| **INV-11** | Costos adicionales con reparto y absorción (factor exacto de V-2) y su recálculo cuando cambia una salida anterior | backend — **hecho** (2026-11-24, migración `0017_inv11_costos_adicionales`; ver la bitácora de `PLAN.md`) |
| INV-11c | Costo adicional | frontend |
| **INV-12** | Deterioro a VNR | backend |
| INV-12c | Deterioro | frontend |
| **INV-13** | Reportes de §13 y autorizaciones del libro; correspondencia tipo → clase de la SAT y «mercadería en tránsito» desde la bandeja (el reporte semestral, cuando se tenga la plantilla, INV-P8 e INV-P14) | backend — **hecho** (2026-11-29, migraciones `0020_inv13_autorizaciones_del_libro` y `0021_inv13_folios_sin_traslape`; el semestral sale con columnas provisionales hasta ver la plantilla: ver la bitácora de `PLAN.md`) |
| INV-13c | Pantallas de reportes | frontend — **hecho** (2026-11-29; ver la bitácora de `PLAN.md`) |
| **INV-14** | Cambio de método con autorización de la SAT: `desde` calculado (1 de enero del año siguiente), autorización tarde con recálculo o con la lista de meses por reabrir (V-1); sin ajuste de valor (P-1 = a: lo hace el contador en Contabilidad) | backend y frontend — **hecho** (2026-11-25; falta el archivo adjunto de la autorización) |
| **INV-AF** | Órdenes con Activos fijos (§4.3); cambio del `check` de `activos_fijos.costos.origen`; texto «Obra o uso propio (activo en construcción)» | backend (después de AF-3) — **hecho** (2026-12-02, junto con AFI-9; ver las notas debajo de la tabla y la bitácora de `PLAN.md`) |
| **AFI-9** (con INV-AF e INV-0c) | Orden `activos-fijos.obtener_umbral_de_capitalizacion` (la atiende Activos fijos) y el aviso del umbral en la recepción, la entrada manual y el saldo inicial; ayuda fija en el artículo de tipo `repuestos` | backend + frontend — **hecho** (2026-12-02; migración `0014_costos_de_inventario` de Activos fijos; ver las notas) |
| INV-QA | Punta a punta (factura en el libro → por recibir → salida → traslado con tránsito → conteo → ajuste → cierre; saldos iniciales → cierre de la carga) | pruebas-qa |
| INV-QA-b | Hallazgos bajos de la QA del 2026-11-19: una conversión con unidad de la misma magnitud que la base (con factor a la referencia) se rechaza porque ya se convierte sola; el error de un código, nombre, símbolo o código de barras repetido nombra la columna que choca (también en la importación) | backend | **Hecho** (2026-11-19) |
| **CT-ORI-r** | **Hecho (2026-12-27, CT-ORI-r1).** Anular lo de Inventarios que recogió la apertura (salidas, entradas, ajustes, devoluciones, flete o rebaja y deterioro) lleva su partida; el traslado no lleva ninguna y el material de obra queda por revisar. Ver `diseno-contabilidad.md`, «CT-ORI-r1 hecho» | backend | **Hecho** |

INV-0 se puede programar en cuanto el usuario apruebe INV-A9. INV-3 no depende de la base y puede ir en paralelo con
INV-1 e INV-2. INV-7 puede adelantarse a INV-5 si se quiere cargar saldos primero. Lo que el contador pidió corregir
antes de programar (validación §6) ya está en este diseño: V-2 y los traslados antes de **INV-3**; V-3 y V-6 antes de
**INV-9**; V-4 antes de **INV-13**; V-1 antes de **INV-14**. P-1, P-3 e INV-A16 ya están respondidas (2026-11-23). Queda
abierta INV-P14, solo antes del reporte semestral de INV-13.

**Notas de lo programado en INV-AF y AFI-9 (2026-12-02):**

- **Destinos.** `RegistrarSalida` ofrece `obra_de_activo_fijo` y `mantenimiento_de_activo_fijo` solo con Activos fijos activo
  en la cuenta (puerto `ActivosFijosDeInventarios`, adaptador `ActivosFijosEnMediador`; sin él, `destino_no_disponible`). La
  solicitud trae `activoFijoId`. A **obra o uso propio**: el activo debe estar `en_construccion` y ser del balance (si no,
  `activo_de_salida_invalido`); sin concepto de gasto; tras guardar manda `activos-fijos.recibir_costo_de_inventario` con la
  suma de los costos de los movimientos (valor absoluto, centavos) en la misma transacción; una salida de costo cero no manda
  nada (un costo no puede ser cero). A **mantenimiento**: el activo no debe estar dado de baja, lleva concepto de gasto
  (el del artículo si no se elige) y no suma al costo del activo. `mantenimiento` exige Libro de compras (necesita concepto).
- **Anular** una salida a obra manda el aviso `inventarios.salida_por_anular`; Activos fijos anula el costo (auditoría `anular`
  y evento `costo_anulado`) o lanza `salida_de_obra_no_anulable` si el activo ya no está en construcción, y toda la anulación
  se deshace. Anular una salida a mantenimiento no avisa (no dejó costo).
- **Costo `origen = 'inventario'`** (migración `0014_costos_de_inventario` de Activos fijos): columna
  `referencia_de_origen` sin llave, índice parcial y los checks `costos_origen` (con el valor nuevo) y
  `costos_de_inventario_completo`. Clase de costo `construccion`, siempre al libro fiscal. **No se anula a mano** en Activos
  fijos (`costo_no_anulable`): se deshace anulando la salida (decisión conservadora sobre INV-A16: el costo y el kardex no
  pueden quedar descuadrados).
- **Aviso del umbral (AFI-9).** `avisoDeUmbral` (dominio): artículo `repuestos` o `suministros` cuyo costo por unidad escrita
  (monto ÷ cantidad, en enteros) es **mayor** que el umbral. Se arma en la recepción, la entrada manual y el saldo inicial
  (`AvisadorDelUmbral`, `avisos` del documento; en el saldo, `avisos` del renglón registrado). La orden responde `null` si el
  umbral es 0 y el adaptador toma `ModuloNoDisponible` como «sin aviso». La ayuda fija del artículo `repuestos` está en el
  formulario del artículo.
- **Cliente.** En la salida aparece el selector de destino (solo con Activos fijos activo y `activos-fijos.activos.ver`), el
  activo (en construcción para obra; no dados de baja para mantenimiento) y un texto de ayuda por destino. Los avisos del
  umbral salen como avisos al guardar (recepción, entrada, saldo). En Costos del activo, el origen `inventario` se
  llama «Salida de Inventarios» y no ofrece «Anular».
- **Revisión de Opus (2026-12-02).** (1) Eliminar un activo se rechaza (`activo_con_movimientos`) si tiene costos vigentes de
  origen `inventario`: antes se llevaba los costos y dejaba la salida vigente en el kardex. Con la salida anulada sí se puede.
  (2) El recálculo (`RecalculadorDeArticulo`) **rechaza** el registro que cambiaría el costo de una salida a obra de un activo
  (`recalculo_cambia_salida_de_obra`, 422; puerto `documentosDeObraDeActivo`), antes de escribir nada y sin importar el estado
  del activo: el costo se manda una sola vez y el kardex y el activo no pueden quedar con montos distintos. Cubre entrada o
  recepción con fecha anterior, anulación, costo adicional, saldo inicial y cambio de método. Para registrarlo, se anula la
  salida a obra, se registra y se vuelve a registrar la salida. Decisión conservadora (la más simple de las tres); reenviar la
  diferencia como ajuste al activo en construcción queda como mejora posible.
- **Pendientes:** la ficha del movimiento muestra el `activoFijoId` en el DTO pero no el código del activo;
  el reporte de consumos por destino no distingue por activo.

## 17. Preguntas para el usuario

Del dictamen (con la recomendación del contador, que el arquitecto comparte salvo donde se dice):

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| INV-P1 | ¿Qué métodos de costeo en v1? | a) Solo promedio ponderado móvil; b) promedio y PEPS; c) además, identificación específica por serie | **b**; la c después |
| INV-P2 | ¿Método por empresa o por categoría? | a) Uno por empresa; b) por categoría | **a** |
| INV-P3 | ¿Dónde vive el préstamo de herramientas y equipo? | a) Activos fijos (bien de control); b) Inventarios | **a**: no es inventario. Corrige `PLAN.md` §6 y la tabla de alcance de `diseno-activos-fijos.md` |
| INV-P4 | ¿Existencias negativas? | a) Nunca; b) con permiso y costo provisional | **a** |
| INV-P5 | ¿Bodegas? | a) Una por localidad; b) varias por localidad | **b** |
| INV-P6 | ¿Lotes y vencimientos en v1? | a) Sí, opcional por artículo; b) después | **a** |
| INV-P7 | ¿FEL del faltante, retiro o donación? | a) Avisar y anotar la emitida afuera; b) emitirla cuando exista Ventas | **a** en v1 |
| INV-P8 | ¿Reporte semestral en v1? | a) Sí, con la plantilla oficial; b) solo existencias valuadas en Excel | **a**, cuando alguien baje la plantilla (V-4); mientras tanto, b |
| INV-P9 | ¿Costos adicionales (flete, DAI) en v1? | a) Sí; b) después | **a** (paso INV-11) |
| INV-P10 | ¿Deterioro a VNR en v1? | a) Registro manual al cierre; b) después | **a** (paso INV-12, al final) |
| INV-P11 | ¿El sobrante va a otros ingresos o resta del costo de ventas? | Política por empresa | Variable de empresa, por omisión otros ingresos |

Del arquitecto:

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| INV-A1 | ¿De qué depende el módulo? | a) Solo de Libro de compras; b) de nada (sin ligar con el libro: toda entrada es manual) | **a**: las compras llegan por las líneas del libro con llave; sin libro el costo se escribiría dos veces |
| INV-A2 | ¿Catálogo de artículos por empresa o por cuenta? | a) Por empresa; b) por cuenta (como Clientes), con el costo por empresa | **a**: método, conceptos de gasto y bodegas son por empresa; compartir el catálogo complica la RLS y los Excel. Si un grupo con varias empresas lo pide, se copia por Excel |
| INV-A3 | ¿Quién ve qué bodega? | a) Todos (solo permisos); b) alcance propio por bodega; c) el alcance de localidades de Empresas | **b**: varias bodegas por localidad con bodegueros distintos; el cierre exige ver todas |
| INV-A4 | ¿Costo promedio por artículo en la empresa o por bodega? | a) Por empresa; b) por bodega | **a**: el traslado no cambia costos y la SAT pide un costo por artículo |
| INV-A5 | ¿Registrar con fecha anterior a otros movimientos? | a) Sí, dentro de meses abiertos, con recálculo; b) no: solo con fecha igual o posterior al último movimiento del artículo | **a** (lo recomienda el dictamen): las facturas llegan tarde. Con aviso de cuántas salidas recalculará |
| INV-A6 | ¿Los ajustes se aprueban? | a) Siempre, por otro usuario; b) configurable por empresa (por omisión, sí y por otro); c) no | **b** |
| INV-A7 | ¿Permiso aparte para ver costos y valores? | a) Sí (`inventarios.costos.ver`): el bodeguero ve solo cantidades; b) no | **a** |
| INV-A8 | ¿El conteo físico bloquea la bodega? | a) Sí, mientras está en curso; b) no, se ajusta con lo movido después; c) configurable (por omisión, a) | **c** |
| INV-A9 | ¿Cómo marca el libro una línea de inventario? | a) Casilla `es_inventario` excluyente con `es_activo_fijo`; b) cambiar las dos por `naturaleza` (gasto, activo fijo, inventario) | **a** en v1 |
| INV-A10 | ¿El concepto de gasto es obligatorio en la salida a gasto? | a) Sí (propuesto por el artículo); b) opcional | **a**: sin él Contabilidad no sabe a qué gasto va |
| INV-A11 | ¿Traslados con tránsito? | a) Configurable por empresa, sin tránsito por omisión; b) siempre en dos pasos | **a** |
| INV-A12 | ¿Retiros del dueño, donaciones y muestras en v1? | a) Sí (salida especial con aviso de IVA); b) después | **a**: es poco y evita que se registren como consumo |
| INV-A13 | ¿Lector de códigos de barras en el conteo y los renglones? | a) Sí, con la misma dependencia que Activos fijos; b) solo escribir el código | **a** si se aprueba en Activos fijos (AF-P13); si no, b |
| INV-A14 | ¿Desde cuándo vale un cambio de método? | a) Desde el 1.º de enero de un año; b) desde cualquier mes abierto sin movimientos | **a**; validado (V-1) y precisado: el 1 de enero del año **siguiente** a la autorización |
| INV-A15 | ¿Reabrir meses? | a) Solo el último, de uno en uno; b) cualquiera | **a**, con motivo y auditoría |

**Nacidas de la validación del contador del 2026-11-18.** P-1, P-3 e INV-A16 quedaron **respondidas el 2026-11-23** (ver «Respuestas
del usuario (2026-11-23)» al final; la tabla se conserva como estaba al preguntar). **Sigue abierta solo INV-P14:**

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| **P-1** (antes de INV-14) | Cuando la SAT autoriza un cambio de método, ¿el sistema registra el ajuste de valor que piden la ley y el reglamento («ajustes pertinentes»)? | a) No: la existencia pasa al nuevo método con el mismo valor (una sola capa al promedio) y el contador hace el ajuste en Contabilidad; b) sí, opcional: al pasar a PEPS se cargan las capas reales (fecha y costo) y la diferencia sale en un evento «ajuste por cambio de método» hacia utilidades acumuladas (NIIF para las Pymes 10.12) | **a** en v1 (contador y arquitecto): el cambio es raro (una vez en la vida de la empresa) y la resolución de la SAT dice qué ajuste hacer. La b después, si un cliente la pide (§19) |
| **P-3** (antes de INV-9) | Mermas normales (evaporación de combustible, granos que se secan): ¿causa propia? | a) No: entran como `sin_causa_exceptuada` (factura) o como `perecedero_o_vencimiento` con acta, como dice la ley; b) causa `merma_normal` con aviso | **a**: el art. 3 num. 7 de la Ley del IVA solo exceptúa perecederos, caso fortuito y delitos; una causa «merma normal» sin factura induciría a error. Las mermas **dentro del proceso** (NIIF 13.13) se registran como consumo, no como faltante |
| **INV-P14** (antes del reporte semestral, INV-13) | Suministros y repuestos de consumo interno en el reporte semestral | a) Como materia prima; b) no se reportan; c) decidir al ver la plantilla oficial | **c**: el contador lo deja en certeza B; mientras tanto salen en el bloque «Sin clase de la SAT» (§13) |
| **INV-A16** (antes de INV-9) | ¿Se puede corregir con `error_de_registro` una salida a **obra o uso propio** (su costo ya está en un activo de Activos fijos)? | a) No en v1: el error lo pide anular la salida (si el mes está abierto) o corregir en Activos fijos; b) sí, y además una orden a Activos fijos que rebaje el costo del activo (un costo `inventario` negativo, que hoy su `check` no admite) | **a**: es raro y la b cambia las reglas de signo de los costos de Activos fijos y su depreciación |

Respondida con la validación: **P-2 = a** (descartar en la bandeja quita la marca de inventario en el libro; §4.1, §5.16,
§6.3).

## 18. Validación del contador (2026-11-18)

`dictamen-inventarios-validacion-2026-11-18.md`: **«correcto con ajustes»**. Todo quedó en el cuerpo del diseño:

| # | Punto | Veredicto | Qué cambió y dónde |
|---|---|---|---|
| V-1 / INV-A14 | Desde cuándo vale un método cambiado | Correcto con ajustes | `desde` = 1 de enero del año **siguiente** a la autorización, calculado y con `check`; autorización tarde: recálculo si los meses están abiertos, o error con los meses por reabrir; el ajuste del cambio queda en P-1 (§3.3, §5.7, §6.13, §7.3) |
| V-2 | Absorción con promedio | **Incorrecto** → corregido | Factor exacto `f = Π (1 − q_s / C_s)`; `absorbido` y `a_resultados` se recalculan si cambia una salida anterior, con su diferencia en `recalculos` y en el evento (§5.14, §5.15, §7.3, §7.5, §7.6) |
| V-3 | Régimen sin débito | Correcto con ajustes | Débito solo con `general`; la regla pregunta por la lista de regímenes **con** débito (§6.8) |
| V-4 | Reporte semestral y tipos | Correcto con ajustes | Correspondencia fija tipo → clase de la SAT; «en tránsito» = compras sin recibir, no el traslado interno; pignorado y consignación son estados, fuera de v1 (§13; INV-P14) |
| V-5 | Sobrante con PEPS | Correcto con ajustes | Última entrada con **costo real**, al costo **ajustado**; con promedio y `C = 0`, el mismo respaldo (§7.4) |
| V-6 | `error_de_registro` | Correcto con ajustes | Referido a la salida que corrige (`movimiento_de_origen_id`), a su costo, revirtiendo su destino y sin ir a otros ingresos (§5.17, §6.8, §6.9, §9; INV-A16) |
| V-7 | Muestras gratis | Correcto (prudente) | Sigue `requiere_factura = true`; aviso de la posible exención en la donación, sin nombrar el decreto (§6.6) |
| V-8 | Línea descartada en la bandeja | Correcto con ajustes | Descartar **quita la marca** en el libro (P-2 a) con la orden `libro-de-compras.cambiar_marca_de_inventario` (§4.1, §5.16, §6.3) |
| V-9 | Costo por empresa y no por bodega | Correcto | Sin cambio (§3.2) |
| V-10 | Donación recibida | Correcto con ajustes | Valor razonable con el ingreso en el evento; aviso del costo fiscal sin factura (§6.4, §9) |
| V-11 | Nota de crédito con el mes cerrado | Correcto | Sin cambio (§7.5) |
| Decisión | `movimientos` solo con RLS por empresa | Correcto | Con la condición para `seguridad`: el kardex por bodega calcula su propio saldo y no muestra el de la empresa (§5.10, §5.12, §13) |
| Decisión | En un mismo día: entradas, valores, salidas | Correcto con ajustes | Traslados **neutros** y devolución con PEPS **sobre su capa** (§3.6, §6.7, §7.2, §7.4) |
| Decisión | Costos adicionales: absorbe la existencia y el resto a resultados | Correcto en el principio | La fórmula del promedio, como V-2 |

Para volver a validar con `contador-guatemala` (decisiones del arquitecto al aplicar la validación):

| # | Punto | Propuesta |
|---|---|---|
| VC-1 | Devolución a proveedor: el residuo de una capa que queda en cero con valor (o un valor que quedaría negativo) va a `monto_a_resultados` de la devolución | §7.4 |
| VC-2 | «Costo ajustado» del sobrante = (costo de la entrada + Σ sus repartos) ÷ su cantidad | §7.4 |
| VC-3 | `error_de_registro` solo sobre salidas de meses **cerrados** (en un mes abierto se anula y se registra bien) | §6.9 |
| VC-4 | El costo del sobrante queda fijo al aprobar (un recálculo posterior no lo cambia) | §7.4 |
| VI-1 | Aviso «¿es un bien de uso?» en la recepción y no al crear el artículo (de la integración) | §4.3 |

Con `seguridad`: el lector de códigos (dependencia compartida con Activos fijos), los soportes de ajustes y del cambio
de método (`core.archivos`, PDF con qpdf, `recurso_dueno`), que los DTO sin `costos.ver` no lleven montos, la prueba de
aislamiento por bodega con `movimientos` sin política de alcance (R-3), **que el kardex por bodega y la ficha no
devuelvan los saldos de la empresa a quien no ve todas las bodegas** (§13), y **la orden del libro que quita o pone la
marca de inventario** (R-16).

## 19. Pendientes que este diseño deja anotados

- Préstamo de herramientas: aprobado en Activos fijos (INV-P3 a); falta su diseño corto allá (`diseno-activos-fijos.md`
  §19) y la corrección de `PLAN.md` §6 al anotarlo.
- Identificación específica por serie (INV-P1 c) y método por categoría (INV-P2 b).
- Si en el futuro se adoptara P-1 b (hoy es a): tabla de capas de apertura del cambio de método y evento «ajuste por cambio de método».
- Órdenes para Ventas (salida por venta, devolución al costo original, consignación) y Cultivos (entrada de cosecha).
- Recepción **antes** de la factura (mercadería recibida sin documento, con costo provisional que se ajusta al llegar la
  factura): hoy se espera la factura o se usa la fecha real con el mes abierto.
- Alertas de vencimiento por correo cuando exista el correo saliente para avisos (PLAN §6).
- Con Contabilidad: cuentas por tipo de inventario, cuenta de mercadería en tránsito, partidas de los eventos de §9 y el
  Libro de inventarios completo.
- **Idea futura (respuesta del 2026-12-15, segunda revisión de CU-7c):** que Inventarios acepte costo cero en la causa
  `produccion_propia`, para cualquier rubro (aserrín, suero, cáscara, rastrojo), apagado por omisión. Hoy el costo 0 a mano
  es solo para `donacion_recibida` y no cambia. Si algún día se programa, pasa antes por el `contador-guatemala` (NIIF para
  las Pymes 13.10, umbral de poca importancia y configuración auditada).
- Las columnas del reporte semestral, cuando alguien baje la plantilla oficial o el manual de mayo de 2025 (INV-P8,
  INV-P14).

## Respuestas del usuario (2026-11-18)

Todas las recomendaciones: **INV-P1** promedio y PEPS (por serie después); **INV-P2** un método por empresa; **INV-A4** costo
por artículo en toda la empresa; **INV-P5** varias bodegas por localidad; **INV-A3** alcance propio por bodega (el cierre
exige ver todas); **INV-A7** permiso aparte para ver costos; **INV-P4** nunca existencias negativas; **INV-A5** fecha anterior
en meses abiertos con recálculo y aviso; **INV-A6** ajustes aprobados por otro usuario, configurable (sí por omisión);
**INV-A8** el conteo bloquea la bodega, configurable; **INV-A15** solo se reabre el último mes, con motivo y auditoría;
**INV-P6** lotes y vencimientos opcionales; **INV-P9** costos adicionales repartidos; **INV-P10** deterioro a VNR manual al
cierre; **INV-A12** salidas especiales con aviso de IVA; **INV-P7** la FEL se emite afuera y se anota; **INV-A11** traslados
sin tránsito por omisión; **INV-A10** concepto de gasto obligatorio en la salida a gasto; **INV-P11** sobrante a otros
ingresos por omisión (configurable); **INV-A2** artículos por empresa; **INV-A1** depende solo de Libro de compras;
**INV-A9** casilla `es_inventario` excluyente con activo fijo; **INV-A13** lector de códigos de barras; **INV-P3** el
préstamo de herramientas vive en Activos fijos; **INV-P8** reporte semestral cuando haya plantilla oficial (mientras,
existencias valuadas en Excel); **INV-A14** un cambio de método rige desde el 1 de enero.

**Más tarde, el mismo día:** integración con Activos fijos aprobada (I-1 a I-13, todas según la recomendación;
`diseno-integracion-activos-fijos-e-inventarios.md`): los bienes de uso viven en Activos fijos; aviso del umbral en
Inventarios (I-11 a); uso propio de mercadería por la salida a «Obra o uso propio» (I-10 a). Validación del contador
guardada y llevada al cuerpo (§18), con **P-2 = a** (descartar quita la marca en el libro) y **INV-A14 precisada**: rige
el 1 de enero del año **siguiente** a la autorización.

## Respuestas del usuario (2026-11-23)

- **P-1 = a:** al autorizar la SAT un cambio de método, la existencia pasa al nuevo método con el mismo valor y **el contador hace
  el ajuste en Contabilidad**. INV-14 no registra ningún ajuste de valor.
- *P-3 cambia en parte: el dueño aceptó el 2026-12-31 separar la merma normal **solo con el dictamen vigente de un experto** (INV-MERMA, `planes-2026-12-28/PRODUCCION-VARIOS.md`). Sin él, sigue igual.*
- **P-3 = a:** **sin causa propia de merma normal.** Un faltante entra como `sin_causa_exceptuada` (factura) o como
  `perecedero_o_vencimiento` con acta; las mermas dentro del proceso (NIIF 13.13) se registran como consumo.
- **INV-A16 = a:** en v1 `error_de_registro` **no** corrige una salida a obra o uso propio: se anula la salida si el mes está abierto o
  se corrige en Activos fijos.
- **INV-P14 sigue abierta**, con la recomendación **c** (decidir al ver la plantilla oficial). Mientras tanto esos artículos salen en
  el bloque «Sin clase de la SAT» (§13). Solo afecta al reporte semestral de INV-13.

**Dependencia nueva (misma fecha):** Ventas y Cuentas por cobrar son un solo módulo, «Ventas y cobros» (clave `cuentas-por-cobrar`), para
el que **Inventarios es opcional**. Producción sigue aparte y depende de Inventarios. Lo que cambia para este módulo está en
`diseno-ventas-y-caja.md` §24.2: las órdenes de venta siguen siendo las mismas, y su `modulo_de_origen` es `cuentas-por-cobrar`.

**VCJ-3 hecho (2026-12-02, migración `0023_vcj3_origen_de_ventas`):** las clases `salida_por_venta` y `devolucion_de_venta`, las columnas
`modulo_de_origen` y `documento_de_origen_id` con su único parcial idempotente, las órdenes `inventarios.registrar_salida_por_venta`,
`registrar_devolucion_de_venta` y `anular_documento_de_origen`, el costo de la devolución que sigue el de su salida (el motor, §7.1) y
la regla de que un documento con origen solo se anula desde ese origen. La devolución de venta es una entrada que dentro del día se
ordena con las salidas. Detalle y pendientes en la bitácora de `PLAN.md`.

## INV-SF: diseño de datos (2026-12-23)

_Lo escribió `arquitecto-de-datos`. Baja a tablas, reglas y rutas las decisiones 3 a 6 de «CT-INV-bc: respuesta del representante (2026-12-22)» y los dos vacíos que sumó: la causa de un faltante de inventario físico y el aviso del cierre mensual. Esa respuesta está en `diseno-contabilidad.md`; donde se contradigan, manda ella. Se leyó el código de `8e26324a`: las rutas de archivo son de `servidor/src/modulos/inventarios/`, salvo que se diga otra. El SQL se probó en una base propia, ya borrada, también el de la corrección. **Corregido el mismo día** con los dictámenes de `contador-guatemala`, `seguridad` y `arquitecto-de-datos` y la respuesta del representante, que va al final: **ya se puede programar**; antes de unir se revisa el código, como siempre. T-1 a T-9 son los textos de esa respuesta (punto 5). Los nombres de restricciones, índices y disparadores que empiezan con «…» llevan delante `lineas_de_ajuste_`._

**Lo esencial**

- **La respuesta a «Requiere factura» se guarda en la misma línea del ajuste** que lleva la marca. La línea gana diez columnas (nueve del soporte y la factura, y `origen_con_soporte`), trece restricciones, un índice, una llave única y un disparador nuevo.
- **Una tabla nueva, `inventarios.archivos_desligados`,** de solo agregar: impide borrar o volver a ligar un archivo que respaldó una línea aprobada.
- **«Pendiente» no se guarda, se deduce:** es una línea marcada sin respuesta, o una respondida «No se factura» por no tener costo a la que después le llegó uno. Nada la responde sola, y la marca nunca se quita.
- **El soporte se corrige o se retira, siempre con motivo.** El archivo anterior no se borra: queda guardado, con su huella en la auditoría permanente.
- **«Dejar sin soporte» hace la partida contraria a completarlo,** con su propio evento. Si el faltante es de un año anterior no hay partida: se avisa.
- **Anular un error de registro corrige la partida** si el soporte del faltante cambió después de aprobarlo (apartado G.5).
- **Quien aprueba podrá adjuntar el acta de un faltante de inventario físico.** Hoy no puede si no tiene también el permiso de registrar (H-6).
- **Sin clave de configuración nueva y con un permiso nuevo,** `inventarios.ajustes.facturar`, para anotar la factura. Sirve a cualquier rubro y régimen: a una empresa que, según sus datos fiscales, no genera débito fiscal no le aparece marca, aviso de IVA ni pendiente.
- Son nueve commits en el servidor (apartado R). Las pantallas van en INV-SFc (apartado S).

### A. Lo que se encontró en el código

| | Qué pasa hoy | Dónde | Qué implica |
|---|---|---|---|
| H-1 | La marca «Requiere factura» no tiene dónde anotar la factura. El reporte la busca en el documento del ajuste, y una restricción impide guardarla ahí | `infraestructura/persistencia/lecturas-de-periodo.drizzle.ts:168`; `infraestructura/persistencia/documentos.reglas.ts:169` | Todo faltante marcado sale «Pendiente» para siempre, aunque el ajuste se anule |
| H-2 | Completar el soporte borra el archivo que la línea ya tenía | `aplicacion/casos-uso/ajustes/completar-soporte-de-ajuste.ts:59` | Se pierde una prueba. La decisión 4 pide conservarla |
| H-3 | Completar lee el costo del faltante sin tomar el candado del artículo | el mismo archivo, líneas 95-97 y 115 | Si a la vez se recalcula el costo, la partida puede salir con el costo anterior |
| H-4 | Una línea aprobada sin `movimiento_id` (lo que la migración `0033` no pudo emparejar) responde 500 al completarla | `infraestructura/persistencia/soporte-posterior.consultas.ts:17` | Hace falta un error con su texto |
| H-5 | Cambiar la causa de un faltante de inventario físico no deja rastro | `aplicacion/casos-uso/ajustes/corregir-linea-de-ajuste.ts:41` | La causa decide si lleva IVA: va a la auditoría |
| H-6 | Subir el archivo pide `inventarios.ajustes.crear`; corregir la línea de un inventario físico pide `inventarios.ajustes.aprobar` | `http/ajustes.rutas.ts:45` y `57` | Quien solo aprueba cambia la causa, pero no puede adjuntar el acta, aunque §6.10 dice que sí |
| H-7 | Un disparador impide tocar un soporte ya dado | `migraciones/0033_ct_inv_movimiento_y_soporte_del_ajuste.sql:27-29` | Hay que quitarlo (apartado C) |
| H-8 | `documentos.requiere_factura` solo se escribe al aprobar | `aplicacion/casos-uso/ajustes/aprobador-de-ajuste.ts:30` | Si una línea se marca después, hay que marcar también su documento |
| H-9 | Los ajustes aprobados antes de la migración `0030` tienen `con_soporte` nulo | `migraciones/0030_ct_inv_soporte_del_faltante.sql` | Las lecturas lo deducen; la migración de este paso lo escribe |
| H-10 | Anular un ajuste no devuelve avisos | `aplicacion/casos-uso/ajustes/rechazar-y-anular-ajuste.ts:59` | Hace falta para avisar de la factura ya anotada |
| H-11 | Al subir un archivo solo se acepta la parte `archivo`; un texto ahí se rechaza | `../core/archivos/http/leer-documento.ts:57` | El motivo de una corrección no cabe en esa solicitud, y en la dirección quedaría en los registros. Primero se sube el archivo y después se manda la corrección |
| H-12 | El Libro de ventas ya sabe registrar una factura por un faltante | `../libro-de-ventas/dominio/liquidacion/clases-de-liquidacion.ts:46` (`faltante_de_inventario`) | La factura se declara allí. Aquí solo se dice qué factura cubre qué faltante |
| H-13 | El error de registro abona la cuenta que el faltante tenía al aprobarse, y ese dato solo queda en el evento | `aplicacion/casos-uso/ajustes/evento-de-ajuste.ts` (`destinoOriginal.conSoporte`) | Si el soporte cambia y luego se anula el error, el monto vuelve a la cuenta equivocada. Hay que guardarlo en la línea (`origen_con_soporte`) |

### B. Dónde se guarda la respuesta

| Opción | A favor | En contra |
|---|---|---|
| **a) Columnas en la línea (recomendada)** | La recomienda el representante. Marca, causa, soporte y respuesta quedan en la misma fila, y la base impide las combinaciones inválidas con restricciones simples. Mismo candado, misma seguridad y ninguna unión más al leer | La línea crece en nueve columnas, casi siempre nulas (la décima, `origen_con_soporte`, es de otro asunto) |
| b) Tabla propia, una fila por línea | La línea no crece | Cruzar respuesta, marca y soporte pediría disparadores, y habría otra política, otra llave y otra unión en la ficha, el cierre y el reporte |
| c) Una cabecera de factura con sus líneas | La factura se escribe una sola vez | Puede cubrir ajustes de bodegas distintas, y no todos los usuarios las ven. Repite el Libro de ventas |
| d) En `documentos`, como la salida especial | Las columnas ya existen | La factura es de cada línea y no del ajuste: en uno mismo, unas se facturan y otras no |

- «Una factura para varias líneas» se resuelve al escribir: la ruta recibe la lista de líneas y guarda lo mismo en cada una. **No es única:** la misma factura puede cubrir faltantes de varios ajustes.
- La historia no lleva tabla: `inventarios.ajustes` ya es un recurso permanente de la auditoría (§4.2) y cada cambio deja cómo estaba la línea.

### C. Tablas

#### C.1 `inventarios.lineas_de_ajuste`

**Columnas nuevas** (todas admiten nulo y ninguna tiene valor por omisión):

| Columna | Tipo | Regla |
|---|---|---|
| `soporte_fecha` | date | Fecha del acta o de la denuncia, opcional. Solo en un faltante que ya tiene número. No puede ser futura (dominio) |
| `factura_resolucion` | text | `facturado` o `no_se_factura`. Nula en una línea marcada = «Pendiente» |
| `serie_fel` | text | 1–60, opcional |
| `numero_fel` | text | 1–60. Va junto con la autorización |
| `autorizacion_fel` | uuid | La de la SAT. Los tres llevan el mismo tipo que en `documentos` |
| `sin_factura_por` | text | En qué se apoya «No se factura»: `sin_debito_fiscal`, `causa_exceptuada` o `sin_costo`. La pone el servidor, no quien decide |
| `motivo_sin_factura` | text | 1–300. Lo escribe quien decide |
| `factura_resuelta_en` | timestamptz | Cuándo se respondió |
| `factura_resuelta_por` | uuid | Quién respondió. Sin llave, como las demás columnas `*_por` |
| `origen_con_soporte` | boolean | Solo en un `error_de_registro` aprobado que corrige un faltante: el `con_soporte` que tenía el faltante **al aprobar el error**. Nula si corrige otra clase de salida o si la línea no es un error de registro. La escribe `completarLinea`, en el mismo `update` que `movimiento_id`, con el valor que ya va en el evento (`armado.salidaCorregida.conSoporte`) |

**Columnas que ya existen y cambian de regla:**

| Columna | Hoy | Con INV-SF |
|---|---|---|
| `con_soporte` | Una vez en sí, no cambia | Cambia en los dos sentidos. Nunca es nula en un faltante aprobado |
| `soporte_numero`, `soporte_archivo_id` | Fijos cuando hay soporte | Se corrigen o se vacían, con motivo |
| `soporte_completado_el` | Fija | Se vacía al dejar sin soporte |
| `requiere_factura` | Solo se escribe al aprobar | También puede pasar a sí al dejar sin soporte. **Nunca pasa de sí a no** |
| `causa` | La base no la protege | Fija desde que la línea se aprueba |

**Restricciones** (en un archivo propio, `infraestructura/persistencia/factura-del-faltante.reglas.ts`; `enSql` y `largo` se exportan de `ajustes.reglas.ts`):

| Nombre | Condición | Qué evita |
|---|---|---|
| `…soporte_al_aprobar` | `movimiento_id is null or cantidad > 0 or con_soporte is not null` | Un faltante aprobado que no dice si tiene soporte |
| `…soporte_segun_sus_datos` | `con_soporte is null or con_soporte = (soporte_numero is not null and soporte_archivo_id is not null)` | «Con soporte» sin número o sin archivo, y lo contrario |
| `…soporte_fecha` | `soporte_fecha is null or (cantidad < 0 and soporte_numero is not null)` | Una fecha sin documento, o en un sobrante |
| `…marca_solo_faltante` | `not requiere_factura or cantidad < 0` | Un sobrante marcado |
| `…factura_resolucion` | `factura_resolucion is null or (requiere_factura and factura_resolucion in ('facturado', 'no_se_factura'))` | Responder una línea sin marca, u otro valor |
| `…factura_anotada` | `coalesce(factura_resolucion = 'facturado', false) = (numero_fel is not null) and (numero_fel is null) = (autorizacion_fel is null) and (serie_fel is null or numero_fel is not null)` | «Facturado» sin número o sin autorización, y datos de factura sueltos |
| `…sin_factura_con_motivo` | `coalesce(factura_resolucion = 'no_se_factura', false) = (sin_factura_por is not null) and (sin_factura_por is null) = (motivo_sin_factura is null)` | «No se factura» sin motivo o sin decir en qué se apoya |
| `…sin_factura_admitida` | `sin_factura_por is null or sin_factura_por in ('sin_debito_fiscal', 'sin_costo') or (sin_factura_por = 'causa_exceptuada' and causa in ('perecedero_o_vencimiento', 'caso_fortuito', 'robo_o_hurto') and con_soporte is true)` | «No se factura» por una causa que no exceptúa o sin su soporte. Que cueste Q0.00 no lo comprueba la base, porque puede cambiar después: lo hace el caso de uso (apartado H) |
| `…factura_resuelta` | `(factura_resolucion is null) = (factura_resuelta_en is null) and (factura_resuelta_en is null) = (factura_resuelta_por is null)` | Una respuesta sin fecha o sin autor |
| `…serie_fel_largo`, `…numero_fel_largo`, `…motivo_sin_factura_largo` | `largo(…)` de 60, 60 y 300 | Textos vacíos o demasiado largos |
| `…origen_con_soporte` | `origen_con_soporte is null or causa = 'error_de_registro'` | El dato en una línea que no corrige nada |

Los `coalesce` y el `is true` no sobran: una restricción que da nulo se da por cumplida. Las causas salen de `CAUSAS_EXCEPTUADAS` (`dominio/ajuste.ts`), no se escriben de nuevo.

**Llave única nueva:** `…id_empresa_unico (id, empresa_id)`, para la llave foránea de C.2.

**Índice:** `…por_facturar_idx (empresa_id, ajuste_id) where requiere_factura and (factura_resolucion is null or sin_factura_por = 'sin_costo')`. Es chico y sirve al cierre y al filtro de la lista. Las `sin_costo` entran porque pueden volver a «Pendiente». Lo que devolvió un error de registro se suma con el índice que ya existe, `movimientos_origen_idx`; los repartos, con `repartos_por_salida_salida_idx`; y el faltante que corrigió un error se busca con `…movimiento_unico`. **`…soporte_unico` no se toca:** lo cambia VCJ-4j.

**Descartado:** guardar el dato de `origen_con_soporte` en `con_soporte` de la línea del error. Rompería `…soporte_segun_sus_datos` y cambiaría lo que devuelve `inventarios.destinos_de_movimientos`.

**Disparadores** (van a mano en la migración, con `core.proteger_columnas`):

| Disparador | Qué se hace | Por qué |
|---|---|---|
| `…soporte_firme` | Se quita | El soporte ya se puede corregir. Lo que protegía lo cubren `…soporte_segun_sus_datos`, la auditoría permanente y el archivo que no se borra |
| `…movimiento_fijo` | Se vuelve a crear **con el mismo nombre** y además protege `causa` y `origen_con_soporte` | Cambiar la causa de una línea aprobada cambiaría el IVA sin dejar rastro, y el soporte de origen es un dato congelado. Una prueba de Contabilidad lo desactiva por su nombre |
| `…marca_firme` (nuevo) | Impide que `requiere_factura` pase de sí a no | La marca no se borra: se responde |

#### C.2 `inventarios.archivos_desligados` (nueva)

Los archivos que estuvieron ligados a una línea **aprobada** y se le quitaron o reemplazaron (A-1). Mientras un archivo esté aquí, no se borra ni se vuelve a ligar. Va en `infraestructura/persistencia/archivos-desligados.tablas.ts`.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id` | uuid | no | → `core.empresas (id)`, `on delete cascade`, como todas |
| `archivo_id` | uuid | no | El archivo |
| `linea_de_ajuste_id` | uuid | no | La línea a la que respaldaba |
| `...marcasDeTiempo`, `...autoria` | | | `creado_en` y `creado_por` dicen cuándo y quién lo desligó |

- **Llave primaria** `archivos_desligados_pk (archivo_id, linea_de_ajuste_id)`: con VCJ-4j, un mismo archivo puede desligarse de varias líneas. Empieza por `archivo_id`, así que también sirve para preguntar si un archivo fue desligado.
- **Llaves foráneas**, sin acción al borrar: `archivos_desligados_archivo_fk (archivo_id, empresa_id)` → `core.archivos (id, empresa_id)`, que es la que **impide borrar el archivo**; y `archivos_desligados_linea_fk (linea_de_ajuste_id, empresa_id)` → `lineas_de_ajuste (id, empresa_id)`.
- **Índice** `archivos_desligados_linea_idx (linea_de_ajuste_id)`, para la llave y para abrir los documentos anteriores en el paso posterior de P-1.
- El motivo, el número, la fecha y la huella no se repiten: están en la auditoría permanente.
- **Descartado:** una marca en `core.archivos`. Obliga a cambiar el core y no impide el borrado por sí sola.

### D. RLS y privilegios

**`archivos_desligados`** lleva `politicaPorEmpresa()`, sin alcance por bodega: al reclamar un archivo hay que ver los de toda la empresa. Solo se escribe después de tomar el ajuste, y ninguna ruta la lista. `arrancar_app` **no puede cambiarla ni borrarla**: `{ sin: ['update', 'delete'] }`. Para eso se crea `../core/base-datos/restricciones-de-inventarios.ts`, como el de Ganadería. Clasificar una tabla obliga a clasificarlas todas, así que las demás del esquema van con `null` («sin restricción, a propósito») y no cambian de comportamiento. Desde aquí, toda tabla nueva de Inventarios se clasifica ahí; `seguridad-de-core.prueba.ts` lo exige.

**`lineas_de_ajuste`** no cambia. La tabla conserva `politicaPorEmpresa()` y `arrancar_app` ya puede leerla y escribirla. El alcance por bodega está en `ajustes`, así que **toda** escritura de este paso cumple tres cosas:

1. Primero toma el ajuste con `buscarBloqueando`: si el usuario no ve su bodega, responde 404.
2. Cada `update` filtra por `ajuste_id` además del `id` de la línea. Una línea de otro ajuste responde 404.
3. Se comprueba que cambiaron tantas filas como líneas se pidieron.

Quitar el `delete` a las demás tablas de Inventarios sigue siendo un paso aparte (apartado Q).

### E. Migraciones y datos existentes

**`inventarios/0038_inv_sf_soporte_y_factura_del_faltante`.** Se genera con `bd:generar` y se completa a mano, en este orden:

1. Quitar los disparadores `…soporte_firme` y `…movimiento_fijo`.
2. Crear `archivos_desligados` y agregar las diez columnas.
3. Rellenar `con_soporte` donde quedó nulo (H-9):

   ```sql
   update inventarios.lineas_de_ajuste l
      set con_soporte = (l.soporte_numero is not null and l.soporte_archivo_id is not null)
     from inventarios.ajustes a
    where a.id = l.ajuste_id and a.estado in ('aprobado', 'anulado') and l.cantidad < 0 and l.con_soporte is null;
   ```

4. Rellenar `origen_con_soporte`. Va después del paso 3, porque lo lee, y antes de crear los disparadores, que lo protegen:

   ```sql
   update inventarios.lineas_de_ajuste e
      set origen_con_soporte = case
            when f.con_soporte and (a.aprobado_en at time zone 'America/Guatemala')::date < f.soporte_completado_el
            then false else f.con_soporte end
     from inventarios.lineas_de_ajuste f, inventarios.ajustes a
    where a.id = e.ajuste_id and a.estado in ('aprobado', 'anulado') and e.causa = 'error_de_registro'
      and f.movimiento_id = e.movimiento_de_origen_id and f.cantidad < 0;
   ```

   Si el error se aprobó el mismo día en que se completó el soporte, no se sabe cuál fue primero: queda en sí, que es lo conservador, porque nunca pasa gasto de más a «con soporte».
5. Agregar la llave única, las restricciones, las llaves foráneas y los índices.
6. Dar el permiso nuevo a quien ya aprueba:

   ```sql
   insert into core.rol_permisos (rol_id, permiso)
   select distinct rol_id, 'inventarios.ajustes.facturar' from core.rol_permisos where permiso = 'inventarios.ajustes.aprobar'
   on conflict do nothing;

   insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
   select distinct cuenta_id, usuario_id, 'inventarios.ajustes.facturar' from core.usuario_permisos where permiso = 'inventarios.ajustes.aprobar'
   on conflict do nothing;
   ```

7. Crear los dos disparadores:

   ```sql
   create trigger lineas_de_ajuste_movimiento_fijo before update on inventarios.lineas_de_ajuste
   for each row when (old.movimiento_id is not null) execute function core.proteger_columnas('movimiento_id', 'causa', 'origen_con_soporte');

   create trigger lineas_de_ajuste_marca_firme before update on inventarios.lineas_de_ajuste
   for each row when (old.requiere_factura and not new.requiere_factura) execute function core.proteger_columnas('requiere_factura');
   ```

**`contabilidad/00NN_inv_sf_aviso_del_soporte_retirado`,** con el número que siga al unir (`0028` ya es de CT-ORI-f). Vuelve a crear `hechos_aviso_valido` con el código nuevo (apartado K).

- **Lo existente:** las líneas ya marcadas quedan «Pendiente». No se inventa ninguna respuesta ni fecha. `archivos_desligados` nace vacía: hasta hoy, el archivo reemplazado se borraba. Si alguna fila no cumple una restricción, la migración falla completa y no cambia nada.
- **La versión anterior de la aplicación** sigue funcionando con estas restricciones: completa número, archivo y `con_soporte` en un solo `update`. No debe quedar corriendo a la par: un error de registro aprobado con ella deja `origen_con_soporte` nulo, y anularlo después no corrige la partida.
- **Números de migración:** otros pasos en marcha también traen `inventarios/0035` (VCJ-4j y AUD-1) y `contabilidad/0028` (CT-ORI-f, ya en `integracion-b`, y PL-8g). Quien se una después vuelve a generar la suya detrás y copia lo escrito a mano, que `bd:generar` no produce: los dos rellenos, los permisos y los disparadores. No basta con renumerar el archivo.

### F. Qué dice cada línea sobre su factura

Se mira en este orden:

| Estado | Cuándo |
|---|---|
| **Anotada** | `factura_resolucion = 'facturado'`, aunque el ajuste se haya anulado después |
| **No aplica** | La línea no está marcada; el ajuste no está aprobado; o los errores de registro vigentes devolvieron toda la cantidad, porque entonces la pérdida no existió |
| **No se factura** | `factura_resolucion = 'no_se_factura'`, salvo que se apoye en `sin_costo` y el costo por facturar ya no sea Q0.00 |
| **Pendiente** | Todo lo demás. Un faltante corregido solo en parte sigue «Pendiente» (C-3) |

- Es una función pura en `dominio/factura-del-faltante.ts`: recibe el estado del ajuste, la marca, la respuesta con su razón, si el faltante se corrigió por completo y si el costo por facturar es cero. Ahí van también los valores de las columnas y la regla de «No se factura» (apartado H).
- La línea `sin_costo` a la que le llega un costo (un recálculo o un flete) vuelve a leerse «Pendiente» **sin borrar su respuesta**. Si el costo vuelve a Q0.00, se lee otra vez «No se factura».

**Costo por facturar** = costo vigente del movimiento del faltante − costo de los errores de registro vigentes que lo corrigen + sus repartos vigentes (fletes y rebajas, con su signo) × (cantidad que sigue faltando ÷ cantidad del faltante), con los repartos redondeados a centavos (corregido en la revisión del código: «Respuesta del representante del usuario (2026-12-23): INV-SF, revisión del código», punto 3).

- No sirve `lineas_de_ajuste.costo_total`: queda como estaba al aprobar.
- Un reparto está vigente si lo está su movimiento de valor. `repartos_por_salida` conserva como historia los anulados: sumar solo por `movimiento_de_salida_id` los contaría. Se mira en `movimientos` y no en `documentos`, que tiene alcance por bodega y podría esconder un flete.
- Es **una sola consulta** (`costosDeFaltantes`, en `infraestructura/persistencia/costos-del-faltante.consulta.ts`), que da por línea `costoQueFalta` (sin los repartos) y `repartosVigentes`. La usan completar y dejar sin soporte (`costoQueFalta`), «No se factura» y la ficha (la suma de los dos) y el aviso T-3 (`repartosVigentes`). Quien vaya a escribir la llama **después** del candado del artículo.
- El cierre, el filtro de la lista y el reporte comparten un solo fragmento de SQL para «Pendiente» (apartado L). Una prueba compara el fragmento con la función.
- Solo se calcula en las líneas marcadas, y en las que se completan o se dejan sin soporte.

### G. El soporte: completar, corregir y dejar sin soporte

Reglas comunes:

- Se permiten con el mes de Inventarios cerrado, porque no mueven el kardex. En un ajuste anulado, no.
- Orden de los candados: el ajuste, el archivo y los artículos. Ninguna ruta los toma al revés.
- **Completar y dejar sin soporte toman el candado del artículo siempre, y antes de escribir `con_soporte`,** no solo antes de leer el costo. Así, anular o aprobar un error de registro a la vez da el mismo resultado en cualquier orden (G.5).
- **Desligar** un archivo de una línea aprobada (al completar, corregir o dejar sin soporte) siempre agrega su fila en `archivos_desligados`, en la misma transacción. Nunca se llama a `soportes.eliminar` en un ajuste aprobado.
- `soporteFecha` futura, o sin número, responde 400 `fecha_de_soporte_no_valida`.
- Una línea aprobada sin `movimiento_id` responde 409 `linea_sin_movimiento` al completar y al dejar sin soporte.

**G.1 Completar** (`CompletarSoporteDeAjuste`, ya existe). Cambia así:

1. Ya no borra el archivo anterior: lo desliga y anota su huella en la auditoría.
2. Se suma `PUT …/soporte-posterior` con JSON. Si la línea ya tiene archivo, basta el número; si no, o para cambiarlo, lleva `soporteArchivoId`, un archivo subido antes con G.2 (B-3): así el número y la fecha no viajan en la dirección. La forma con archivo (multipart) sigue igual y acepta además `soporteFecha`. Un dato que no se manda conserva el que ya tenía la línea. Sin número o sin archivo responde 409 `soporte_no_completable`, como hoy.
3. Toma el candado del artículo **antes** de escribir `con_soporte` y de leer el costo (H-3). El costo que falta sale de `costosDeFaltantes` (apartado F).
4. No pide otra persona: completar no quita la marca.

**G.2 Subir el archivo antes de ligarlo** (`GuardarArchivoDeSoporte`). `POST /inventarios/ajustes/:ajusteId/soportes`, con las mismas tres fases y el mismo límite que hoy: revisa el ajuste, revisa el archivo fuera de la transacción y lo guarda. Devuelve `{ archivoId }`. Sirve en un ajuste aprobado y en uno de inventario físico que espera aprobación; en uno escrito a mano que espera responde 400 `ajuste_invalido`, porque ahí ya está la ruta de quien lo registra. En uno rechazado o anulado, 409 `soporte_no_corregible`.

El archivo se liga después con `ArchivosDeSoporte.reclamar(archivoId, usuarioId)`. Lo lee con `for update` y, **en otra consulta posterior al candado**, exige que sea un documento de `inventarios.ajustes`, que lo haya subido **el mismo usuario**, que ninguna línea lo use y que **no esté en `archivos_desligados`** (A-1): si un archivo desligado hace falta en otra línea, se sube de nuevo. Si no cumple, 400 `soporte_no_valido`, sin decir cuál condición falló. Es la forma de los comprobantes de caja (`../cuentas-por-cobrar/infraestructura/persistencia/comprobantes-de-movimientos.drizzle.ts`).

Descartado: aceptar textos junto con el archivo (cambia el core para todos los módulos) y mandar el motivo en la dirección.

**G.3 Corregir soporte** (`CorregirSoporteDeFaltante`):

1. Toma el ajuste. Tiene que estar aprobado y la línea, con soporte. Si no, 409 `soporte_no_corregible`. Lo hace una persona **distinta de quien registró** el ajuste, con la condición de `AprobarAjuste` (`aprobarLoPropio || !requiereAprobacion`): si no, 422 `soporte_de_lo_propio` (A-2).
2. Reúne las líneas: solo esa o, con `tambienLasQueLoComparten`, todas las del mismo ajuste que usan el mismo archivo.
3. Si viene un archivo nuevo, lo reclama. `soporteArchivoId` nulo conserva el actual; el número y la fecha son los que quedan.
4. Si nada cambia, 400 `soporte_sin_cambios`.
5. Cambia número, fecha y archivo, y desliga el anterior si cambió. **No toca** `con_soporte`, la marca, la respuesta ni `soporte_completado_el`: una línea en «No se factura» sigue así.
6. Audita `corregir` con su motivo. Sin evento y sin partida.

**G.4 Dejar sin soporte** (`DejarFaltanteSinSoporte`):

1. Como los pasos 1 y 2 de G.3, pero **sin pedir otra persona**: es conservador y lleva motivo. Después toma el candado de los artículos.
2. Calcula la marca con `reglaDeIva`, el régimen **a la fecha del ajuste** y `conSoporte: false`.
3. En un solo `update` por línea: vacía número, archivo, fecha y `soporte_completado_el`; pone `con_soporte = false`; `requiere_factura` queda en sí si ya lo estaba o si lo pide la regla. Desliga el archivo.
4. Si la línea estaba en «No se factura» por `causa_exceptuada`, borra la respuesta y vuelve a «Pendiente». Si se apoyaba en `sin_debito_fiscal` o en `sin_costo`, o estaba en «Facturado», se conserva: no dependía del soporte.
5. Si alguna línea quedó marcada, pone `documentos.requiere_factura = true` en el documento del ajuste (H-8).
6. Audita `quitar` con su motivo y publica un `inventarios.soporte_de_faltante_retirado` por línea con costo mayor que cero (apartado K).
7. Devuelve los avisos que correspondan, cada uno una sola vez aunque se dejen varias líneas:

| Aviso | Cuándo sale |
|---|---|
| T-1, IVA | Alguna de las líneas que se dejaron sin soporte queda **«Pendiente»** según el apartado F, **y** la empresa genera débito fiscal a la fecha del faltante o no tiene datos fiscales. No sale si todas quedan «Anotada», «No se factura» o «No aplica» |
| T-6, año anterior | El faltante es de un año anterior a hoy y lo que falta no cuesta Q0.00 |
| T-3, flete o rebaja | Hubo evento, el faltante es de este año y sus repartos **vigentes** no suman cero. Positivo, texto del flete; negativo, el de la rebaja, con el monto sin signo. Con varias líneas se suman aparte las de cada signo. El monto, solo con `inventarios.costos.ver` |
| Sin datos fiscales | Como hoy, cuando se asumió el régimen general para la marca |

Inventarios no sabe si Contabilidad está activa ni si hizo la partida. Por eso T-3 mira el evento y el año.

El archivo desligado conserva su fila en `core.archivos`. La depuración de huérfanos solo borra del disco lo que no tiene fila, así que no lo toca.

**G.5 Anular un error de registro después de cambiar el soporte** (`AnularAjuste`, ya existe). El error abonó la cuenta que el faltante tenía al aprobarse; completar o retirar el soporte mueve solo lo que sigue faltando. Por eso, al anularlo, basta comparar el soporte de entonces con el de hoy: los cambios intermedios no importan.

1. Después de `anularEnLaTransaccion`, que ya toma el candado del artículo, lee el faltante de cada línea `error_de_registro` (por `movimiento_de_origen_id` = `movimiento_id`). No bloquea el ajuste del faltante, para no invertir el orden de los candados.
2. Publica un evento por línea si se cumple todo:
   - se encuentra el faltante. El de un ajuste antiguo sin `movimiento_id` no se encuentra, pero su `con_soporte` tampoco puede cambiar (409 `linea_sin_movimiento`);
   - `origen_con_soporte` no es nulo y es distinto del `con_soporte` actual del faltante;
   - el error y el faltante son del **mismo año**. Si el error es de un año posterior, su abono fue a la recuperación de costos, y mover el monto crearía otro descuadre;
   - el costo del movimiento del error es mayor que cero.
3. El evento es `soporte_de_faltante_retirado` si hoy el faltante está sin soporte, y `soporte_de_faltante_completado` si hoy lo tiene. Lleva el ajuste, el documento, el movimiento y la fecha **del faltante**; `fecha`, hoy; `costoCentavos`, el costo del error anulado; y `ajusteDeCorreccionId`, el ajuste que se anula. Va **después** de `documento_anulado` en la misma lista.
4. Si el faltante es de un año anterior a hoy, el evento se publica igual, la regla no hace partida (apartado K) y la respuesta lleva T-2. Con `inventarios.costos.ver` se le agrega al final « Monto: Q80.00.».

### H. La factura: «Facturado» y «No se factura»

Son dos rutas, no una con una opción, porque llevan permisos distintos (S-1): «Facturado» pide `ajustes.facturar` y «No se factura», `ajustes.aprobar`. Las dos reciben de 1 a `MAXIMO_DE_LINEAS_DE_AJUSTE` líneas de **un** ajuste, sin repetir, y son todo o nada:

1. Toman el ajuste, que tiene que estar aprobado. Todas las líneas tienen que ser suyas (404) y estar marcadas (409 `factura_no_aplica`).
2. Guardan lo mismo en todas las líneas, con la hora y quién lo hizo.
3. Dejan **una** entrada `corregir` en la auditoría, con las líneas como estaban. Si nada cambia, responden igual y no auditan.
4. No mueven existencias ni hacen partidas. Se permiten con el mes cerrado y se pueden cambiar cuando haga falta; una respuesta reemplaza a la otra.

**«Facturado»** (`AnotarFacturaDeFaltantes`). Usa `felValida`, la validación de la salida especial. Con los tres datos vacíos, las líneas vuelven a «Pendiente», también las que estaban en «No se factura». **Pide `motivo` si alguna línea ya tenía respuesta y cambia o se vacía** (A-3), también si era una `sin_costo` que volvió a «Pendiente»: si falta, 400 `documento_invalido`. La primera anotación no lo pide. El motivo va a la auditoría, no a la línea. Como `felValida` no se queja de una serie sola, aquí se revisa antes: serie sin número responde 400 `documento_invalido`, para que no se borre la respuesta por un descuido.

**«No se factura»** (`IndicarQueNoSeFactura`). Pide motivo. Para cada línea, el servidor decide en qué se apoya, con la primera razón que se cumpla:

| Orden | Condición | `sin_factura_por` |
|---|---|---|
| 1 | El régimen a la fecha del ajuste se conoce y no genera débito fiscal | `sin_debito_fiscal` |
| 2 | Causa exceptuada con soporte completo | `causa_exceptuada` |
| 3 | El costo por facturar es Q0.00 (apartado F) **y** quien responde tiene `inventarios.costos.ver` | `sin_costo` |
| — | Ninguna | No se admite: 422 `sin_factura_no_admitida` |

- La tercera solo se mira si faltan las otras dos: entonces se toma el candado de los artículos y después se lee el costo. Una línea sin `movimiento_id` no la cumple, porque su costo no se puede comprobar.
- Sin el permiso de costos responde el mismo 422 que cualquier línea no admitida: no se revela que el costo es cero.
- Que no haya base que facturar si no costó nada es opinión del contador, no texto de ley. Por eso la línea nace «Pendiente» y responde una persona.
- La primera razón es la de la marca que nació cuando la empresa no tenía datos fiscales y se asumió el régimen general. Al registrar sus datos, el régimen a esa fecha ya se conoce (C-2).
- Si los errores de registro devolvieron toda la cantidad, responde 409 `factura_no_aplica`: no hay nada que decidir. «Facturado» sí se admite, porque la factura pudo salir antes de la corrección.
- Si la empresa pide que otra persona apruebe, quien registró el ajuste no puede indicar «No se factura»: 422 `sin_factura_de_lo_propio`. Es la misma condición de `AprobarAjuste` y de «Corregir soporte», en una sola función del dominio que recibe el error que debe lanzar (`exigirOtraPersona`; `exigirOtroAprobador` pasa a usarla). Una empresa de una sola persona no se queda sin salida: activa `aprobar_lo_propio` (S-2).

### I. Mientras el ajuste espera, y el inventario físico

| Quién | Ruta | Qué permite |
|---|---|---|
| Quien registra (`ajustes.crear`) | `PUT …/lineas/:lineaId/soporte` (nueva) | Anotar, cambiar o borrar el número y la fecha del soporte de un faltante, sin rechazar el ajuste. Sirve para uno escrito a mano y para uno de inventario físico. Es el mismo permiso que ya sube el archivo |
| Quien aprueba (`ajustes.aprobar`) | `PUT …/lineas/:lineaId` (ya existe, solo inventario físico) | Cambiar la causa y el número, que se mandan siempre, como hoy; y además `soporteFecha` y `soporteArchivoId`, que se conservan si no se mandan |

- El acta de un inventario físico se adjunta con G.2: quien aprueba sube el archivo y lo liga al corregir la línea. Así ya no necesita el permiso de registrar (H-6).
- Si el número queda vacío, la fecha se borra con él. Un sobrante no lleva fecha ni archivo: 400 `ajuste_invalido`.
- Las dos auditan `corregir` con la línea como estaba. Hoy el cambio de causa no deja rastro (H-5).
- El archivo que se reemplaza **mientras el ajuste espera** se borra, como hoy: todavía no respaldaba nada. No puede ser uno que respaldó algo aprobado, porque `reclamar` no deja ligar un desligado y la llave de `archivos_desligados` impide borrarlo. Desde que se aprueba, ninguno se borra.
- Registrar un ajuste acepta también `soporteFecha` en cada línea.
- **Al aprobar,** la respuesta dice cuántos faltantes quedaron con y sin soporte (`faltantesConSoporte` y `faltantesSinSoporte`, apartado M), porque alguien pudo cambiar un número o un archivo entre que se revisó y se aprobó (B-1). Vale también cuando se aprueba al registrar.
- El faltante de un inventario físico sigue naciendo «sin causa que la exceptúe». La causa la cambia una persona antes de aprobar; después ya no (apartado Q).

### J. Cómo sabe la pantalla si hay débito fiscal

| Opción | Resultado |
|---|---|
| **a) El ajuste lo dice y una consulta corta lo dice para una fecha (recomendada)** | Usa la misma regla y la misma fecha que la marca. Una empresa que cambió de régimen ve bien los ajustes de antes y los de después |
| b) `valoresDeSesion` | Solo sabe el régimen de hoy: se equivoca en un ajuste con otra fecha |
| c) Que la pantalla lo pida al Libro de compras | Un módulo leyendo de otro en el cliente, con otro permiso |

- El ajuste trae `generaDebitoFiscal` y `sinDatosFiscales`, calculados con el régimen a **su** fecha.
- Para el formulario, antes de que exista el ajuste: `GET /inventarios/ajustes/debito-fiscal?fecha=aaaa-mm-dd` → `{ generaDebitoFiscal, sinDatosFiscales }`. Es una ruta fija y convive con `/:ajusteId`.
- Sin datos fiscales se asume el régimen general, como en §6.8: `generaDebitoFiscal` es verdadero y `sinDatosFiscales` también, para que la pantalla lo explique.
- Solo viajan los dos booleanos: nunca el régimen, el NIT ni la fecha de vigencia (S-5).

### K. Contabilidad

**Evento nuevo:** `inventarios.soporte_de_faltante_retirado`, versión 1, con los mismos campos que `soporte_de_faltante_completado`. `fecha` es el día en que se retiró y `costoCentavos`, **lo que cambia de cuenta**: lo que sigue faltando (G.4) o el costo del error de registro anulado (G.5). Se declara en `../core/contratos/inventarios.contratos.ts` y en `dominio/eventos.ts`.

**Los dos eventos** suman un campo opcional, `ajusteDeCorreccionId?: string | null`, que solo viene al anular un error de registro. Como es opcional, `completado` sigue en la versión 1. En el contrato se corrige la descripción de `costoCentavos` de los dos.

**Regla** (`ReglaDeSoporteRetirado`, en `../contabilidad/dominio/hechos/reglas/inventarios-soporte.ts`, con una base común a `ReglaDeSoporteCompletado`; se registra en `inventarios-catalogo.ts`):

| Faltante | Partida |
|---|---|
| Del mismo año | Debe `faltantes_de_inventario` `sin_soporte` (o `perdidas_no_deducibles`, su alternativa) / Haber `con_soporte`, con fecha de hoy. Origen, el documento del ajuste; `accesoria`, `soloSiCambiaDeCuenta` y `soloConPartidaVigente`, igual que al completar |
| De un año anterior | Sin partida, con el aviso nuevo `soporte_retirado_de_ejercicio_anterior` |

- Sirve igual en cualquier régimen del ISR: mueve el monto entre las dos cuentas de faltantes y no cambia la utilidad contable. Si la empresa enlazó las dos a la misma cuenta, no hay partida.
- Anular el ajuste deshace también estas partidas, porque son accesorias. Un recálculo posterior ya va a la cuenta correcta, porque lee el `con_soporte` vigente (`inventarios.destinos_de_movimientos`).
- **Glosa** de la partida contraria: «Faltante de inventario que quedó sin soporte», distinta de «Soporte de un faltante de inventario», para que el contador las distinga en el libro diario. Con `ajusteDeCorreccionId`, cualquiera de las dos termina en «, al anular una corrección».
- **Anular un error de registro** (G.5): `documento_anulado` devuelve el monto a la cuenta que el error había abonado, y este evento lo pasa a la que hoy le toca al faltante. La regla es la misma en los dos casos.
- **Un faltante anterior al inicio de la contabilidad** no tiene partida que mover: `soloConPartidaVigente` deja el hecho sin partida y sin aviso, igual que al completar.
- **La parte de un flete o de una rebaja** no entra en `costoCentavos`: no se mueve y se avisa con T-3 (apartado Q).
- Completar, retirar y volver a completar son hechos distintos y no chocan: la llave es el evento.
- **Aviso nuevo:** se agrega a `AvisoDelHecho` (`plan-de-hecho.ts`), a `AVISOS` (`hechos.tablas.ts`) y a la restricción `hechos_aviso_valido`. No sirve reusar el que hay: su texto en el cierre dice que el faltante **recibió** su soporte.
- **Hallazgo nuevo** en el cierre contable, `soportes_retirados_de_ejercicio_anterior`, de nivel aviso: «{n} faltantes de un año anterior quedaron sin soporte: no se movió la contabilidad. Revise con su contador si corrige la contabilidad de ese año o rectifica su declaración.» (T-6 en plural). No cuenta los que no tienen costo, porque de esos no hay evento.
- Contabilidad apagada: el evento queda en el registro y se procesa si se activa, como los demás.

### L. Cierre, lista, reporte y anulación

**Cierre mensual de Inventarios.** Hallazgo `faltantes_por_facturar`, de nivel aviso: no impide cerrar.

- Cuenta las **líneas** «Pendiente» con fecha del mes o anterior y muestra hasta 10 ajustes: «Ajuste n.º 12».
- «{n} faltantes con fecha de este mes o anterior siguen «Pendiente» de factura: anote su factura o indique en el ajuste que no se factura.»
- `DatosParaHallazgos` suma `faltantesPorFacturar: GrupoDeReferencias`. La función `aviso()` deja vacío el detalle, así que este hallazgo se arma completo, como el de las recepciones.
- Entra en la huella de la revisión, como los demás: si alguien responde entre revisar y cerrar, hay que revisar de nuevo.

```sql
select a.numero, count(*) as lineas
  from inventarios.lineas_de_ajuste l
  join inventarios.ajustes a on a.id = l.ajuste_id and a.empresa_id = l.empresa_id
  left join inventarios.movimientos f on f.id = l.movimiento_id
 cross join lateral (
       select coalesce(sum(c.cantidad), 0) as cantidad, coalesce(sum(c.costo_total), 0) as costo
         from inventarios.movimientos c
        where c.movimiento_de_origen_id = l.movimiento_id and c.tipo = 'entrada' and c.vigente) devuelto
 where l.requiere_factura and (l.factura_resolucion is null or l.sin_factura_por = 'sin_costo')
   and a.estado = 'aprobado' and a.fecha <= :fin
   and devuelto.cantidad < -l.cantidad
   and (l.factura_resolucion is null
        or -f.costo_total - devuelto.costo + coalesce((
             select sum(r.monto) from inventarios.repartos_por_salida r
              where r.movimiento_de_salida_id = l.movimiento_id
                and exists (select 1 from inventarios.movimientos v
                             where v.documento_id = r.documento_id and v.movimiento_de_origen_id = r.movimiento_de_entrada_id
                               and v.tipo = 'valor' and v.vigente)), 0) <> 0)
 group by a.numero order by a.numero;
```

La última condición es la que devuelve a «Pendiente» una línea `sin_costo` a la que le llegó un costo.

**Lista de ajustes.** Filtro `factura=pendiente`, para llegar a ellos desde el aviso.

**Reporte «Ajustes y faltantes».** La columna «Factura (FEL)» dice «Anotada», «Pendiente», «No se factura» o «No aplica» **por línea** (en un ajuste
anulado que pedía factura, «No aplica (anulado)», VCJ-4j); hoy lo dice por documento. Se suma la columna «Factura n.º», con serie y número; vacía si no hay factura anotada (P-3). Las dos salen también en el Excel. Ninguna revela costos.

**Anular un ajuste con la factura anotada.** Se permite y avisa: «Este ajuste tenía anotada la factura A-123. Anularlo no anula la factura: consulte a su contador qué hacer con ella. Consulte pronto a su contador: la corrección tiene plazo.» (T-9) La respuesta queda como historia. Con varias facturas, las nombra todas en un solo aviso.

**Aprobar un error de registro que corrige un faltante ya facturado.** También avisa: «El faltante que corrige ya tenía anotada la factura A-123: consulte a su contador si necesita una nota de crédito. Consulte pronto a su contador: la corrección tiene plazo.» (T-9) Va en `AprobarAjuste` y en `RegistrarAjuste`, no en `AprobadorDeAjuste`, que VCJ-4j está cambiando.

**Anular un error de registro** devuelve, si toca, T-2 (G.5). `AnularAjuste` pasa a devolver `avisos` (H-10).

### M. Rutas, DTO y errores

Lo nuevo va en piezas propias: `aplicacion/casos-uso/soporte-y-factura/`, `aplicacion/puertos/soporte-y-factura.ts` (`RepositorioDeSoporteYFactura` y `ArchivosDeSoporte`), `aplicacion/dto/soporte-y-factura.dto.ts`, `infraestructura/persistencia/soporte-y-factura.drizzle.ts`, `http/soporte-y-factura.*` y `composicion/soporte-y-factura.ts`, con una sola línea nueva en `modulo.ts` (y la del permiso). Para armarlas, `composicion/ajustes.ts` exporta `dependenciasDeAjustes`, igual que en VCJ-4j.

| Método y ruta (`/inventarios/ajustes…`) | Permiso | Recibe |
|---|---|---|
| `PUT /:ajusteId/lineas/:lineaId/soporte` | `ajustes.crear` | `{ soporteNumero, soporteFecha }`; los dos admiten nulo |
| `PUT /:ajusteId/lineas/:lineaId` (existe) | `ajustes.aprobar` | Lo de hoy, más `soporteFecha` y `soporteArchivoId`, opcionales |
| `POST /:ajusteId/soportes` | `ajustes.aprobar`, con `limitarSubidas` | El archivo. Devuelve 201 `{ archivoId }` |
| `POST /:ajusteId/lineas/:lineaId/soporte-posterior` (existe) | `ajustes.aprobar`, con `limitarSubidas` | El archivo, y en la dirección `soporteNumero` y `soporteFecha` |
| `PUT /:ajusteId/lineas/:lineaId/soporte-posterior` | `ajustes.aprobar` | `{ soporteNumero, soporteFecha, soporteArchivoId }`; el archivo es opcional si la línea ya tiene uno |
| `POST /:ajusteId/lineas/:lineaId/corregir-soporte` | `ajustes.aprobar` | `{ motivo, soporteNumero, soporteFecha, soporteArchivoId, tambienLasQueLoComparten }` |
| `POST /:ajusteId/lineas/:lineaId/dejar-sin-soporte` | `ajustes.aprobar` | `{ motivo, tambienLasQueLoComparten }` |
| `PUT /:ajusteId/factura` | **`ajustes.facturar`** (S-1) | `{ lineas, serieFel, numeroFel, autorizacionFel, motivo }`; `motivo`, obligatorio solo si cambia o vacía una respuesta (A-3) |
| `PUT /:ajusteId/sin-factura` | `ajustes.aprobar`; además `costos.ver` para apoyarse en `sin_costo` | `{ lineas, motivo }` |
| `GET /debito-fiscal?fecha=` | `ajustes.crear` | Apartado J |
| `POST /inventarios/ajustes` (existe) | `ajustes.crear` | Cada línea suma `soporteFecha`, opcional |
| `GET /inventarios/ajustes` (existe) | `ajustes.ver` | Suma el filtro `factura=pendiente` |

Todas las que cambian un ajuste devuelven el `AjusteDto` completo con sus `avisos`, menos la que sube el archivo.

| DTO | Campo nuevo |
|---|---|
| `AjusteDto` | `generaDebitoFiscal`, `sinDatosFiscales`, `facturasPendientes` (cuántas líneas están «Pendiente»); `faltantesConSoporte` y `faltantesSinSoporte` (cuántos; nulos mientras espera) |
| `LineaDeAjusteDto` | `soporteFecha`; `comparteArchivoCon` (el `orden` de las otras líneas **del mismo ajuste** con ese archivo); `admiteNoFacturarse` (la tabla del apartado H; no mira si quien pregunta registró el ajuste, pero sin `costos.ver` no cuenta la razón `sin_costo`); `costoPorFacturar` (apartado F; texto con 2 decimales, solo en líneas marcadas de un ajuste aprobado que no se corrigieron por completo y solo con `costos.ver`; si no, nulo); y `factura` |
| `factura` | `estado` (`anotada`, `pendiente`, `no_se_factura`, `no_aplica`), `serieFel`, `numeroFel`, `autorizacionFel`, `porque` (`sin_factura_por`; nulo si es `sin_costo` y falta `costos.ver`), `motivo`, `resueltaEn`, `resueltaPorNombre` (quién la anotó, B-2) |

`ajusteSegunLaVista` es quien quita lo que depende de `costos.ver`: hoy `costoTotal` y, desde aquí, también `costoPorFacturar`, `porque` y la razón `sin_costo` de `admiteNoFacturarse`. Una prueba compara la respuesta con y sin el permiso.

| Código | HTTP | Cuándo y texto |
|---|---|---|
| `soporte_no_corregible` | 409 | «Solo se corrige o se retira el soporte de un faltante aprobado que lo tiene.» |
| `soporte_sin_cambios` | 400 | «No cambió nada: escriba otro número, otra fecha o elija otro archivo.» |
| `soporte_no_valido` | 400 | «El archivo del soporte no sirve: súbalo de nuevo.» Es el mismo código y texto de VCJ-4j |
| `fecha_de_soporte_no_valida` | 400 | «La fecha del documento no puede ser futura.» o «Para anotar la fecha, escriba también el número del documento.» |
| `linea_sin_movimiento` | 409 | «Esta línea es de un ajuste antiguo y no se sabe cuál es su salida. Pida a su contador que revise la cuenta del faltante, o ayuda a soporte.» |
| `factura_no_aplica` | 409 | «Solo se responde por la factura de los faltantes aprobados que quedaron marcados «Requiere factura».» |
| `sin_factura_no_admitida` | 422 | «Solo se puede indicar que no se factura un faltante por vencimiento, caso fortuito o fuerza mayor, robo o hurto con su soporte completo; el de una empresa que no generaba débito fiscal en esa fecha; o el que tiene costo Q0.00, si responde quien puede ver los costos.» Trae en `detalles` las líneas |
| `sin_factura_de_lo_propio` | 422 | «Otra persona debe indicar que no se factura: quien registró el ajuste no puede hacerlo.» |
| `soporte_de_lo_propio` | 422 | Al corregir (A-2): «Otra persona debe corregir el soporte: quien registró el ajuste no puede hacerlo.» |
| `documento_invalido` (existe) | 400 | Falta el motivo: el de `textoObligatorio` |

`AjusteNoAprobado` no sirve para estas rutas: su texto solo habla de anular.

### N. Permisos, auditoría, Excel y configuración

**Permisos.** Uno nuevo, `inventarios.ajustes.facturar`: «Anotar la factura de los faltantes que la requieren». Protege solo `PUT …/factura` (S-1): aprobar mueve existencias y contabilidad; anotar una factura emitida afuera, no.

- Lo recibe quien hoy tiene `ajustes.aprobar`, en `core.rol_permisos` **y** en `core.usuario_permisos` (paso 6 de la migración). Hay que revisar las pruebas que listan o cuentan permisos.
- Quien factura necesita además `ajustes.ver` y la bodega asignada. El costo por facturar lo ve solo con `costos.ver`.
- Descripciones: `ajustes.crear` suma «y anotar y subir sus soportes mientras esperan aprobación»; `ajustes.aprobar` suma «, corregir su soporte e indicar que no se factura». Esta última conserva su comienzo, «Aprobar o rechazar los ajustes de faltantes y sobrantes», porque VCJ-4j lo cita en un mensaje.

| Acción sobre un ajuste aprobado | Permiso | ¿Distinta de quien lo registró? |
|---|---|---|
| Completar el soporte | `ajustes.aprobar` | No |
| Corregir el soporte | `ajustes.aprobar` | **Sí** (A-2) |
| Dejar sin soporte | `ajustes.aprobar` | No |
| «Facturado» | `ajustes.facturar` | No |
| «No se factura» | `ajustes.aprobar` y, si es por costo cero, `costos.ver` | **Sí** (S-2) |

«Sí» quiere decir salvo que la empresa permita aprobar lo propio o no pida aprobación.

**Auditoría.** Todo va al recurso `inventarios.ajustes`, que ya es permanente, en la misma transacción:

| Qué se hizo | `accion` | `operacion`, dentro de `anterior` | Motivo |
|---|---|---|---|
| Completar el soporte | `corregir` | `completar_soporte` | — |
| Corregir el soporte | `corregir` | `corregir_soporte` | Sí |
| Dejar sin soporte | `quitar` | `dejar_sin_soporte` | Sí |
| «Facturado», o volver a «Pendiente» | `corregir` | `factura` | Solo si cambia o vacía una respuesta (A-3) |
| «No se factura» | `corregir` | `sin_factura` | Sí, el mismo que se guarda |
| Número o fecha mientras espera | `corregir` | `soporte_por_aprobar` | — |
| Causa o soporte de un inventario físico | `corregir` | `linea_de_conteo` | — |

`anterior` lleva siempre la misma forma, también al completar, que hoy guarda solo la línea: `{ operacion, lineas, archivoAnterior }`. `lineas` son las líneas como estaban y `archivoAnterior`, `{ archivoId, sha256, sha256Recibido }` si se desligó uno. La huella se lee de `core.archivos` sin abrir el archivo. Anular un error de registro no agrega otra entrada: ya deja la de `anular`.

**Excel.** Ajustes es de Operación: ni importa ni exporta. El reporte sí se exporta, con sus dos columnas.

**Configuración.** Ninguna clave nueva (decisión 8). Lo que cada empresa ya puede elegir y este paso respeta:

| Qué | Dónde se elige | Valor por omisión |
|---|---|---|
| Si genera débito fiscal, y desde cuándo | Datos fiscales de la empresa | Sin datos, se asume el régimen general y se avisa |
| Si otra persona aprueba, corrige el soporte e indica «No se factura», y si se puede hacer lo propio | `inventarios.ajustes.requiere_aprobacion` y `aprobar_lo_propio` | Otra persona, y no. La descripción de `aprobar_lo_propio` suma «, corregir su soporte e indicar que no se factura» |
| A qué cuentas van los faltantes con y sin soporte | Enlaces contables | Los del catálogo |
| Quién registra, aprueba y anula | Roles y permisos | — |

No se configura lo que fija la ley o cuida la prueba: qué causas se exceptúan y con qué documento, que el sistema no decida la exención, que responda una persona, el motivo, el rastro, la conservación y que los costos solo los vea quien tiene permiso. Tampoco hace falta una clave para el aviso del cierre: no impide cerrar y desaparece al responder.

### O. Textos

Los confirmó `contador-guatemala` (C-5). **El texto exacto de T-1 a T-9 está en la respuesta del representante, punto 5;** aquí solo se dice dónde va cada uno. Ninguno cita artículos de ley, porque falta cotejarlos con el texto oficial. Los que no están aquí no cambian; tampoco el de aprobar sin soporte.

| Texto | Dónde y cuándo | Paso |
|---|---|---|
| T-1, IVA al dejar sin soporte | Aviso de G.4, paso 7 | INV-SF |
| T-2, anular el error de registro de un faltante de un año anterior | Aviso de G.5, paso 4 | INV-SF |
| T-3, flete o rebaja | Aviso de G.4, paso 7 | INV-SF |
| T-6, año anterior | Aviso de G.4, paso 7, y hallazgo del cierre contable (apartado K) | INV-SF |
| T-7, al registrar | Reemplaza `AVISO_DE_SOPORTE_ANTES_DE_APROBAR` (`dominio/regla-de-iva.ts`). Dice **qué acta hace falta**, obligatorio según `DONDE-QUEDAMOS.md`. Sale con toda causa exceptuada, en cualquier régimen, porque el soporte también importa para el ISR. La última frase, «Si falta uno, quedará marcado «Requiere factura».», solo con débito fiscal o sin datos fiscales: `avisosAlRegistrar` ya no puede depender solo de `requiereFactura` | INV-SF |
| T-9, factura ya anotada | Final de los dos avisos del apartado L | INV-SF |
| «con base en su costo» | Reemplaza «con base no menor que su costo» en `AVISO_APROBADO_CON_IVA_POR_SU_CAUSA`. Va aquí porque es el mismo archivo que T-7 | INV-SF |
| T-8, ayudas de la causa | `AYUDA_DE_CAUSA` (`cliente/src/modulos/inventarios/composables/ajustes/textos-de-ajuste.ts`), abajo | INV-SF, solo la constante |
| T-4, costo cero | Antes de guardar «No se factura», si `costoPorFacturar` es `0.00` | INV-SFc |
| T-5, régimen corregido | Ficha, si `factura.porque` es `sin_debito_fiscal`, `generaDebitoFiscal` es verdadero y `sinDatosFiscales`, falso | INV-SFc |

Ayudas de la causa, con la forma de T-8:

| Causa | Texto |
|---|---|
| Vencimiento | «Para quedar «con soporte» lleva el acta de un auditor de la SAT o un acta notarial. Anote su número y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».» |
| Caso fortuito | «Para quedar «con soporte» lleva un acta notarial. Anote su número y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».» |
| Robo o hurto | «Para quedar «con soporte» lleva la certificación de la denuncia ratificada y, si estaba asegurado, la liquidación de la aseguradora, en un solo PDF. Anote su número y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».» |

Ventana de completar (INV-SFc; texto de la decisión 2 del 2026-12-22): «Si se equivoca, podrá corregirlo con un motivo; lo anterior se conserva. Si son varios documentos, únalos en un solo PDF.» No debe dar a entender que lo anterior se puede abrir (P-1).

### P. Convivencia con otros pasos

Este paso no depende de ninguno de estos. Quien se una después hace lo que dice la tabla:

| Paso | En qué se cruzan | Qué hacer al unir |
|---|---|---|
| VCJ-4j | Su `0035` cambia `…soporte_unico` para que varias líneas compartan un acta | Volver a generar la migración del segundo. Agregar entonces la prueba del archivo compartido con la base real: corregir una línea no cambia las otras y `tambienLasQueLoComparten` las cambia todas. Antes no se puede probar, porque la base todavía lo impide |
| VCJ-4j | Reclama el archivo con una pieza propia (`SoportesPorReclamar.exigirNuevo`), que no revisa quién lo subió ni si fue desligado, y trae su propia clase de `soporte_no_valido` | Dejar **una** pieza y **una** clase, con la regla estricta de G.2: mismo usuario, recurso `inventarios.ajustes`, sin usar y nunca desligado |
| VCJ-4j | Varias líneas comparten un archivo | Ningún reemplazo borra un archivo que otra línea use, tampoco mientras espera: antes de `soportes.eliminar` se comprueba. Al desligarlo de una línea, las otras lo conservan, pero ya no se liga a ninguna nueva |
| VCJ-4j y todo paso con tablas nuevas de Inventarios | `restricciones-de-inventarios.ts` | Clasificar ahí sus tablas, con `null` si no llevan restricción |
| VCJ-4j | Su J.4 (`diseno-ventas-y-caja.md`) dice que el soporte es firme y que nadie reemplaza el archivo compartido | Corregir ese texto: la línea puede cambiar de archivo; el archivo no se borra |
| VCJ-4j | `regla-de-iva.ts`, `dependenciasDeAjustes`, el DTO del ajuste y el reporte | Conservar lo de ambos. Se quita `AVISO_DE_MERMA_SIN_SOPORTE` (decisión 6). Revisar el ancho del reporte: son dos columnas suyas y una de aquí |
| AUD-1 | Trae otra `inventarios/0035` y pide motivo al cambiar `requiere_aprobacion` y `aprobar_lo_propio` | Volver a generar la migración. Las pruebas nuevas cambian esas variables con `fijarVariable`, que ya manda motivo |
| CT-ORI-f (ya en `integracion-b`) y PL-8g | Traen otra `contabilidad/0028`; PL-8g también toca `hallazgos-del-mes.ts` | Volver a generar la migración y conservar los hallazgos de ambos |
| INV-5d y CU-CT-c | Recepciones y kardex | Nada |

**Libro de ventas.** Ya sabe registrar la factura de un faltante (H-12). Este paso no la busca ni la crea ahí: los dos módulos se pueden usar por separado. INV-SFc lo recuerda en pantalla.

### Q. Límites conocidos y fuera de alcance

- **La parte de un flete o de una rebaja no se mueve.** Al completar, dejar un flete en «sin soporte» es conservador. **Al dejar sin soporte no lo es:** puede quedar en «con soporte» un gasto que se deduciría sin prueba (con una rebaja es al revés). Se acepta en la v1 porque, si se moviera y luego se anulara el flete, su reverso volvería a la cuenta vieja y habría otro descuadre. Por eso se avisa con T-3. El aviso dice «revise en qué cuenta quedaron» porque `repartos_por_salida` no guarda la cuenta.
- **Anular un error de registro después de cambiar el soporte** corrige la partida (G.5). Solo si el faltante es de un año anterior queda en manos del contador, y se avisa con T-2.
- **Un faltante anterior al inicio de la contabilidad** no lleva partida, ni al completar ni al dejar sin soporte.
- **Corregir después los datos fiscales** no cambia las marcas ni las respuestas ya dadas. Si sobra una marca, para eso está «No se factura». Si una respuesta se apoyó en que no había débito fiscal y hoy los datos dicen que sí, la ficha lo avisa con T-5.
- **Una causa equivocada no se cambia en la línea aprobada.**
  - Con el mes abierto, se anula el ajuste y se registra de nuevo.
  - Con el mes cerrado hacen falta **dos** registros: un error de registro por toda la cantidad **y** un faltante nuevo igual, con su causa y su soporte, cuya observación diga a cuál reemplaza. El error de registro solo no sirve: devolvería al inventario unidades que no existen y dejaría la línea en «No aplica» sin que nadie responda por el IVA. El IVA sigue siendo del mes en que se descubrió.
  - Si el faltante es de un año anterior, lo revisa el contador.
- Una marca que nació de un «Dejar sin soporte» por error no se quita: se completa el soporte y se responde «No se factura».
- En un ajuste anulado no se anota ni se cambia la factura.
- Un archivo desligado queda guardado mientras exista la empresa y ninguna ruta lo abre. Abrir los documentos anteriores, solo para leer, es un paso posterior común con Cultivos (P-1): la ruta pasa por el ajuste, lleva permiso propio y nunca recibe un `archivoId` suelto.
- Un archivo subido y nunca ligado también queda guardado. Lo borrará un paso aparte de core (M-1), **antes del primer cliente**: a los 7 días por omisión, con un tope de documentos sin ligar por usuario, los dos configurables por instalación. No debe tomar por «nunca ligado» uno desligado; si lo intentara, la llave de `archivos_desligados` lo impide.
- Que aprobar reciba la versión que se vio y responda 409 si el ajuste cambió (B-1) es otro paso de Inventarios, también antes del primer cliente. Mientras tanto, la respuesta dice cuántos faltantes quedaron con y sin soporte.
- Quedan para otro paso: completar el soporte de varias líneas a la vez, anotar una factura en varios ajustes a la vez (P-2) y quitar el `delete` a las demás tablas de Inventarios, que es de `seguridad` y toca todo el módulo.

### R. Pasos y pruebas

Un commit cada uno, en este orden. Las pruebas sin extensión son archivos de `servidor/src/pruebas-api/`:

| N.º | Qué | Pruebas |
|---|---|---|
| 1 | Dominio (`factura-del-faltante.ts`), columnas, tabla `archivos_desligados`, restricciones, disparadores, `restricciones-de-inventarios.ts`, declaración del permiso `ajustes.facturar`, `origen_con_soporte` en `completarLinea` y la migración de Inventarios | `factura-del-faltante.prueba.ts`: los estados del apartado F y la tabla del apartado H, con su orden. En `inventarios-ajustes-tablas`: cada restricción rechaza lo suyo, la marca no se quita, y ni la causa ni `origen_con_soporte` cambian después de aprobar. Los rellenos: aprobado y anulado con y sin soporte; un sobrante, uno por aprobar y uno rechazado siguen nulos; un error aprobado antes, el mismo día y después de completar el soporte, y uno que corrige un consumo (nulo). El permiso nuevo llega a roles y a permisos directos. `archivos_desligados`: `arrancar_app` no la cambia ni la borra, otra empresa no la ve y el archivo no se puede borrar de `core.archivos` |
| 2 | DTO, `costosDeFaltantes`, `debito-fiscal` y filtro de la lista | `inventarios-factura-del-faltante`: régimen general, pequeño contribuyente, sin datos fiscales y cambio de régimen con ajustes de antes y de después. El filtro y la función dicen lo mismo, también con `sin_costo`. `costoPorFacturar` con error de registro, flete vigente, flete anulado y rebaja; nulo sin `costos.ver` |
| 3 | Completar: no borra, fecha, solo el número, candado y línea sin movimiento | `inventarios-soporte-posterior` y la unitaria: el archivo anterior sigue en `core.archivos` y su huella está en la auditoría; con archivo ya puesto basta el número; con `soporteArchivoId` en JSON; 409 en la línea sin movimiento; quien registró el ajuste sí puede completar |
| 4 | Subir, corregir, dejar sin soporte y su evento | `inventarios-soporte-corregido`: cada paso de G.2 a G.4; mes cerrado sí, anulado no; archivo de otro usuario, de otra empresa, ya usado o de otro recurso; dos a la vez, pasa una; la marca según el régimen; «No se factura» que vuelve a «Pendiente» y la que se conserva. **A-1:** un archivo desligado no se reclama (400) y sigue en `core.archivos` y en el disco después de reemplazar el de una línea que espera. **A-2:** quien registró no corrige el soporte con los valores predeterminados, y sí con cada una de las dos claves cambiada; dejar sin soporte sí puede. **T-1:** una sola vez con varias líneas; sí cuando vuelve de «No se factura» a «Pendiente»; no si queda «Anotada», «No se factura» por `sin_debito_fiscal` o «No aplica», ni sin débito fiscal; sí sin datos fiscales. **T-3:** flete vigente, flete anulado, rebaja, faltante de un año anterior y sin `costos.ver`. **T-6:** no sale con costo Q0.00 |
| 5 | Contabilidad: regla, aviso, migración y hallazgo; y el evento al anular un error de registro (G.5) | `contabilidad-hechos-inventarios-soporte-retirado`: los ejemplos 1 y 2 de abajo, con todos los casos de la tabla del 2; anular después y Contabilidad apagada con reproceso; un faltante anterior al inicio de la contabilidad queda sin partida; las dos glosas |
| 6 | «Facturado» y «No se factura», y la descripción de `aprobar_lo_propio` | `inventarios-factura-del-faltante`: varias líneas con una factura; una inválida no guarda ninguna; vaciar, cambiar de respuesta, serie sola; quien registró no puede indicar «No se factura», y sí con cada variable que lo permite. **S-1:** solo con `facturar`, `factura` responde 200 y `sin-factura`, 403; solo con `aprobar`, al revés. **A-3:** cambiar o vaciar una respuesta sin motivo responde 400; la primera anotación no lo pide. **Costo cero:** el ejemplo 3; sin `costos.ver`, 422, y `porque` nulo |
| 7 | Número mientras espera, y causa y soporte del inventario físico | `inventarios-faltantes-del-conteo`: un usuario **solo** con `ajustes.aprobar` cambia la causa, sube el acta, la liga y aprueba: la línea queda sin marca. Un ajuste a mano anota el número sin rechazarse. Las dos dejan auditoría |
| 8 | Cierre, reporte, avisos T-9 al anular y al corregir, T-7, «con base en su costo» y T-8 (la constante del cliente) | `inventarios-cierres-hallazgos`: cuenta líneas, nombra ajustes, no bloquea y desaparece al responder y vuelve si a una línea `sin_costo` le llega un costo. T-7 con y sin su última frase, según el régimen. `inventarios-reportes`: las cuatro palabras, también en un ajuste anulado con y sin factura |
| 9 | Documentos: este diseño, `PLAN.md` y `DONDE-QUEDAMOS.md` | — |

Además, en cada ruta nueva: sin el permiso, 403; quien no ve la bodega y otra empresa, 404. De lo que hay hoy cambian los dobles `pruebas/dobles-de-cierres.ts` y `pruebas/dobles-de-reportes.ts` y la prueba del reporte, que lee la factura por documento. La que comprueba que un archivo reemplazado **mientras espera** se borra sigue igual.

**Ejemplo 1** (régimen general; el artículo cuesta Q20.00). Ajuste n.º 12 del 10/12/2026 con tres faltantes: línea 1, robo de 10 unidades con denuncia y archivo; línea 2, caso fortuito de 5 con acta sin archivo; línea 3, otra pérdida de 2.

| Día | Qué se hace | Con soporte | Sin soporte | Factura de las líneas 1, 2 y 3 |
|---|---|---|---|---|
| 10/12 | Se aprueba | Q200.00 | Q140.00 | No aplica · Pendiente · Pendiente |
| 12/12 | Se completa la 2 | Q300.00 | Q40.00 | No aplica · Pendiente · Pendiente |
| 13/12 | «No se factura» en la 2 | Q300.00 | Q40.00 | No aplica · No se factura · Pendiente |
| 14/12 | La 2 se deja sin soporte | Q200.00 | Q140.00 | No aplica · Pendiente · Pendiente |
| 15/12 | La 1 se deja sin soporte: queda marcada | Q0.00 | Q340.00 | Pendiente · Pendiente · Pendiente |
| 16/12 | Factura A-123 en la 1 y la 3 | Q0.00 | Q340.00 | Anotada · Pendiente · Anotada |
| 31/12 | Se revisa diciembre | — | — | El cierre avisa «1 faltante», «Ajuste n.º 12» |
| 05/01/2027 | Se completa la 2 | — | — | No hay partida: se avisa. Anotada · Pendiente · Anotada |

El 13/12, intentar «No se factura» en la línea 3 responde 422. Si la empresa fuera pequeño contribuyente, las tres dirían «No aplica» todo el tiempo y las cuentas se moverían igual.

**Ejemplo 2.** Faltante por robo del 10/11/2026, 10 unidades, Q200.00, con soporte y noviembre cerrado. El 05/12 un error de registro corrige 4 unidades (Q80.00). El 06/12 se deja sin soporte: la partida es de Q120.00, no de Q200.00. Si se corrigen las 10, no hay partida y la línea dice «No aplica». El costo por facturar es de Q120.00.

Anular después el error de registro (G.5). Saldos finales de las cuentas:

| Caso | Con soporte | Sin soporte |
|---|---|---|
| Error de Q80.00, se deja sin soporte (pasan Q120.00) y se anula el error (pasan Q80.00) | Q0.00 | Q200.00 |
| Lo anterior, y se completa otra vez (pasan Q200.00) | Q200.00 | Q0.00 |
| Error por las 10 unidades, se deja sin soporte (sin partida) y se anula el error (pasan Q200.00) | Q0.00 | Q200.00 |
| Aprobado sin soporte, error de Q80.00, se completa (pasan Q120.00) y se anula el error (pasan Q80.00) | Q200.00 | Q0.00 |
| Dos errores, Q50.00 antes de dejarlo sin soporte y Q30.00 después; se anulan los dos | Q0.00 | Q200.00. Solo el primero mueve monto |
| El soporte no cambió y se anula el error de Q80.00 | Q200.00 | Q0.00. Sin evento |
| Error de 2027 sobre un faltante de 2026 | — | Sin evento |
| Faltante y error de 2026, y el error se anula en 2027 | — | Evento sin partida, y T-2 |
| Anular el error y dejar sin soporte a la vez | Q0.00 | Q200.00, en cualquier orden |

**Ejemplo 3** (régimen general). Faltan 3 bolsas de semilla donada, sin causa que las exceptúe, con costo Q0.00. La línea nace «Pendiente».

| Qué se hace | Factura | Costo por facturar |
|---|---|---|
| Sin `costos.ver`, se intenta «No se factura» | 422; sigue «Pendiente» | No lo ve |
| Con `costos.ver` y motivo | No se factura (`sin_costo`) | Q0.00 |
| Llega un flete que le reparte Q15.00 | Pendiente, con la respuesta guardada | Q15.00 |
| Se anula el flete | No se factura | Q0.00 |
| Llega otro flete de Q15.00 y se anota la factura A-130, con motivo | Anotada | Q15.00 |

### S. Pantallas (INV-SFc)

Van en su propio paso, con lo que este deja listo:

1. **Ficha del ajuste:** el estado de la factura de cada línea; «Anotar factura» y «No se factura» para una o varias líneas; «Corregir soporte» y «Dejar sin soporte», con motivo y, si se comparte el archivo, la pregunta de si cambia en las demás. Muestra quién anotó la factura, el costo por facturar (con `costos.ver`), T-4 antes de guardar y T-5. «Anotar factura» se muestra con `ajustes.facturar` y pide motivo si cambia o vacía una respuesta.
2. **Inventario físico:** causa, número, fecha y acta de cada faltante antes de aprobar. Antes de confirmar recuerda: «Revise la causa de cada faltante: después de aprobar ya no se puede cambiar.»
3. **Causa equivocada en una línea aprobada:** la ficha explica el procedimiento del apartado Q, con sus dos registros si el mes está cerrado.
4. **Al aprobar:** muestra cuántos faltantes quedaron con y sin soporte.
5. **Subir con JSON:** completar usa `POST …/soportes` y después `PUT …/soporte-posterior`, para no mandar datos en la dirección (B-3).
6. **Ayudas:** en los motivos, «No escriba DPI ni datos personales.» (B-4); y donde se pide otra persona, que una empresa de una sola persona puede permitir aprobar lo propio.
7. **Mientras espera:** anotar el número en la ficha. Cambian `avisoDeSoporteSinNumero`, que hoy manda a rechazar el ajuste, y `AYUDA_DEL_NUMERO_DE_SOPORTE`.
8. **Textos de IVA** solo si `generaDebitoFiscal`; con `sinDatosFiscales`, la pantalla dice que se asumió el régimen general.
9. **Lista:** filtro de pendientes. **Ficha del movimiento** de un ajuste: enlace a su ajuste. **Anular** con factura anotada: lo dice antes de confirmar.
10. Con el Libro de ventas activo, recordar que la factura también se registra ahí.
11. Lo menor de CT-INV-bc que sigue en `DONDE-QUEDAMOS.md`, salvo qué acta hace falta, que va en el commit 8.

### T. Preguntas respondidas (2026-12-23)

No queda nada por decidir. Lo resuelto ya está en los apartados anteriores; el detalle, en la respuesta de abajo.

| | Pregunta | Resultado |
|---|---|---|
| C-1 | ¿Marcar «Requiere factura» la línea que se deja sin soporte? | Sí, con la regla de §6.8 y el régimen a la fecha del faltante |
| C-2 | ¿Admitir «No se factura» si no había débito fiscal a la fecha del faltante? | Sí |
| C-3 | ¿Qué dice un faltante corregido con errores de registro? | Por completo, «No aplica»; en parte, «Pendiente», con su costo por facturar |
| C-4 | ¿Un faltante con costo Q0.00 sigue «Pendiente»? | Sí, hasta que alguien responda; se admite «No se factura» por `sin_costo` |
| C-5 | Textos y documento de cada causa | T-1 a T-9 (apartado O) |
| C-6 | ¿Avisar si el documento tiene fecha posterior al faltante? | No: puede ser normal. La fecha se guarda y se muestra |
| C-7 | Fecha de la partida de «Dejar sin soporte», y el flete o la rebaja | Fecha de hoy. El flete no se mueve y se avisa con T-3: aquí el efecto **no** es conservador, como sí lo es al completar |
| S-1 | ¿Permiso propio para anotar la factura? | Sí, `inventarios.ajustes.facturar` |
| S-2 | ¿«No se factura» la indica otra persona? | Sí, y también «Corregir soporte» (A-2) |
| S-3 | ¿Se conservan los archivos desligados? | Sí, y no se borran ni se vuelven a ligar (A-1, apartado C.2). Los nunca ligados se borrarán en un paso de core |
| S-4 | ¿Anotar número y fecha mientras espera con `ajustes.crear`? | Sí |
| S-5 | ¿Decir si la empresa genera débito fiscal? | Sí, solo los dos booleanos |
| P-1 | ¿Abrir los documentos anteriores? | Por ahora no; paso posterior |
| P-2 | ¿Una factura para varios ajustes a la vez? | Se anota en cada ajuste y se puede repetir |
| P-3 | ¿Columna «Factura n.º»? | Sí, también en el Excel |

**Pendiente, sin frenar:** falta cotejar los artículos de ley con el texto oficial antes de citarlos en pantalla.

### Respuesta del representante del usuario (2026-12-23): INV-SF

_El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y no se le escala nada. Donde contradiga los apartados A a T, manda esta respuesta._

**Dictámenes recibidos**

| Especialista | Resultado | Lo esencial |
|---|---|---|
| `contador-guatemala` | Correcto con ajustes | C-1 a C-7 contestadas. Corregir los cuatro hallazgos medios, admitir «No se factura» con costo Q0.00 y usar los textos T-1 a T-9. El cotejo con el texto oficial de la ley sigue pendiente; no frena mientras ningún texto cite artículos |
| `arquitecto-de-datos` | Viable en este paso | Corregir la partida al anular un error de registro (`origen_con_soporte`), forma de `sin_costo` y condiciones del aviso del flete |
| `seguridad` | Visto bueno al diseño | S-1 a S-5 contestadas. A-1, A-2 y A-3 son obligatorios antes de unir |

Con esto queda cumplida la confirmación de los especialistas que pedía el apartado T. La revisión del código antes de unir se hace como siempre.

**1. Preguntas de producto**

| | Decisión | Por qué |
|---|---|---|
| P-1 | No se abren los documentos anteriores desde la ficha. Se conservan y la auditoría dice cuáles son. Queda anotado un paso posterior, común a Inventarios y Cultivos: abrirlos solo para leer, pasando por el ajuste, con permiso propio y nunca con un `archivoId` suelto | Criterio de CU-P25 = a, del dueño. Son pocos casos |
| P-2 | La factura se anota en cada ajuste. La misma se puede repetir en varios, sin bloqueo ni aviso. Una pantalla con los pendientes de todos los ajustes se evalúa si una empresa la necesita | INV-P7 = a: se emite afuera y se anota |
| P-3 | Sí: columna «Factura n.º», también en el Excel | Sirve al contador externo para cotejar con el Libro de ventas |

**2. Factura del faltante**

- **C-1, C-2, C-3, C-6 y C-7:** como los dictaminó el contador.
- **C-4 (amplía la decisión 3 del 2026-12-22):** se admite «No se factura», con motivo, si lo que falta cuesta Q0.00. El valor es `sin_factura_por = 'sin_costo'`.
  - La línea nace «Pendiente»: el sistema no la responde solo.
  - El servidor comprueba el costo con el candado del artículo: costo vigente del movimiento, menos lo corregido, más sus repartos vigentes.
  - Si después le llega un costo, la línea vuelve a leerse «Pendiente» en la ficha, el filtro, el reporte y el cierre, sin borrar la respuesta. El índice `…por_facturar_idx` se ajusta como indicó el arquitecto.
  - «Dejar sin soporte» conserva esta respuesta. Orden de las razones: `sin_debito_fiscal`, `causa_exceptuada`, `sin_costo`.
  - Rige la misma segunda persona que en los demás casos.
  - **Pide también `inventarios.costos.ver`** (INV-A7 = a): nadie puede confirmar un costo que no ve. Sin ese permiso, `admiteNoFacturarse` no cuenta esta razón, `porque` no la muestra y la respuesta es el mismo 422 de cualquier línea no admitida.
  - Que no haya base que facturar es opinión del contador, no texto de ley. Por eso responde una persona.
- **Costo por facturar:** el ajuste devuelve, por línea, el costo de lo que sigue faltando, solo con `inventarios.costos.ver`. Usa la misma función que comprueba el costo cero, así que incluye los repartos vigentes. El contador confirma esto último al revisar el código; no frena.
- **Texto de `sin_factura_no_admitida`:** «Solo se puede indicar que no se factura un faltante por vencimiento, caso fortuito o fuerza mayor, robo o hurto con su soporte completo; el de una empresa que no generaba débito fiscal en esa fecha; o el que tiene costo Q0.00, si responde quien puede ver los costos.»

**3. Permisos y controles**

| | Decisión |
|---|---|
| S-1 | Permiso nuevo `inventarios.ajustes.facturar`, solo para `PUT …/factura`: «Anotar la factura de los faltantes que la requieren». Lo recibe quien hoy tiene `ajustes.aprobar`, en `core.rol_permisos` y en `core.usuario_permisos`. `PUT …/sin-factura` sigue con `ajustes.aprobar`, cuya descripción dice «indicar que no se factura» |
| S-2 y A-2 | «No se factura» y «Corregir soporte» los hace otra persona, con la condición de `AprobarAjuste`. Completar y dejar sin soporte no lo piden. Texto (422): «Otra persona debe corregir el soporte: quien registró el ajuste no puede hacerlo.» La ayuda explica que una empresa de una sola persona puede permitir aprobar lo propio |
| S-3 y A-1 | Un archivo que respaldó una línea aprobada **no se borra ni se vuelve a ligar**: si hace falta en otra línea, se sube de nuevo. Se guarda en una tabla de solo agregar con llave a `core.archivos`; `arquitecto-de-datos` define sus columnas, RLS y privilegios antes del commit 1. El archivo que se reemplaza mientras el ajuste espera, si nunca respaldó nada aprobado, se borra como hoy |
| S-4 | Sí: anotar número y fecha mientras espera, con `ajustes.crear` |
| S-5 | Sí: solo los dos booleanos, nunca el régimen, el NIT ni la fecha de vigencia |
| A-3 | `PUT …/factura` exige `motivo` si alguna línea ya tenía respuesta y cambia o se vacía. La primera anotación no lo pide. El motivo va a la auditoría |

De lo que no frena:

- **B-1:** al aprobar, la respuesta dice cuántas líneas quedaron con y sin soporte.
- **B-2:** la ficha muestra quién anotó la factura.
- **B-3:** `PUT …/soporte-posterior` acepta también `soporteArchivoId`, para que INV-SFc no mande datos en la dirección.
- **B-4:** la ayuda de los motivos dice «No escriba DPI ni datos personales.»

**4. Los cuatro hallazgos medios**

1. **Aviso de IVA al dejar sin soporte.** Sale una vez por ajuste, solo si alguna línea queda «Pendiente» según el apartado F y la empresa genera débito fiscal a la fecha del faltante o no tiene datos fiscales. Texto T-1.
2. **Anular un error de registro después de cambiar el soporte.** Se corrige en este paso y reemplaza la 2.ª viñeta del apartado Q.
   - La línea guarda `origen_con_soporte` al aprobar el error, con la restricción, la protección y el relleno que definió el arquitecto.
   - Al anular, si ese dato es distinto del soporte actual, el error y el faltante son del mismo año y el costo es mayor que cero, se publica después de `documento_anulado` el evento de soporte retirado o completado por el monto anulado.
   - Si el faltante es de un año anterior a hoy, no hay partida y se avisa con T-2.
   - Completar y dejar sin soporte toman el candado del artículo siempre, y antes de escribir `con_soporte`.
   - Se agregan las pruebas con montos del contador y del arquitecto.
3. **Parte de un flete o de una rebaja.** No se mueve y se avisa con T-3, solo si hubo partida y la suma de los repartos **vigentes** no es cero. En los apartados Q y T (C-7) se corrige el motivo: aquí el efecto no es conservador, como sí lo es al completar.
4. **Causa equivocada después de aprobar.** No se cambia en la línea aprobada. Reemplaza la 4.ª viñeta del apartado Q:
   - Con el mes abierto, se anula el ajuste y se registra de nuevo.
   - Con el mes cerrado hacen falta dos registros: un error de registro por toda la cantidad **y** un faltante nuevo igual, con su causa y su soporte, cuya observación diga a cuál reemplaza. El IVA sigue siendo del mes en que se descubrió.
   - Si es de un año anterior, lo revisa el contador.
   - INV-SFc lo explica en la ficha y, antes de aprobar un inventario físico, recuerda: «Revise la causa de cada faltante: después de aprobar ya no se puede cambiar.»

**5. Textos** (reemplazan los del apartado O que traten lo mismo; ninguno cita artículos de ley)

| | Texto |
|---|---|
| T-1, dejar sin soporte | «Lo que quedó sin soporte está «Pendiente» de factura. El IVA corresponde al mes en que se descubrió el faltante: consulte a su contador si debe facturarlo y, si ya declaró ese mes, si debe rectificar la declaración.» |
| T-2, anular el error de registro, año anterior | «El soporte de este faltante cambió después de la corrección que está anulando, y el faltante es de un año anterior: no se reclasificó la contabilidad. Revíselo con su contador.» El monto, solo con permiso de costos |
| T-3, flete | «Este faltante tiene además Q15.00 de costos adicionales que no se movieron: pida a su contador que revise en qué cuenta quedaron.» Sin permiso de costos, sin el monto |
| T-3, rebaja | «Este faltante tiene además una rebaja de Q15.00 que no se movió: pida a su contador que revise en qué cuenta quedó.» Sin permiso de costos, sin el monto |
| T-4, costo cero, antes de guardar | «Este faltante tiene costo Q0.00. Confirme que el producto no costó nada; si falta anotar su costo, anótelo antes de responder.» |
| T-5, régimen corregido (ficha, INV-SFc) | «Se indicó que no se factura porque la empresa no generaba débito fiscal, pero sus datos fiscales de hoy dicen que sí en esa fecha. Revíselo con su contador.» |
| T-6, año anterior (también en el cierre contable) | «El faltante es de un año anterior y quedó sin soporte: no se movió la contabilidad. Revise con su contador si corrige la contabilidad de ese año o rectifica su declaración.» No sale si lo que falta cuesta Q0.00 |
| T-7, al registrar | «Para quedar «con soporte», un faltante por vencimiento, caso fortuito o fuerza mayor, robo o hurto lleva el número y el archivo de su documento antes de aprobarse: en un vencimiento, el acta de un auditor de la SAT o un acta notarial; en un caso fortuito o de fuerza mayor, el acta notarial; en un robo o hurto, la certificación de la denuncia ratificada y, si estaba asegurado, la liquidación de la aseguradora. Únalos en un solo PDF. Si falta uno, quedará marcado «Requiere factura».» La última frase, solo con débito fiscal o sin datos fiscales |
| T-8, ayudas de la causa | «Para quedar «con soporte» lleva…» en vez de «Necesita…». La de robo suma la liquidación de la aseguradora |
| T-9, anular o corregir con factura anotada | Se agrega al final: «Consulte pronto a su contador: la corrección tiene plazo.» |

- Glosa de la partida contraria: «Faltante de inventario que quedó sin soporte».
- El texto vigente «con base no menor que su costo» pasa a «con base en su costo». Puede ir en INV-SFc.

**6. Límites que se escriben en el apartado Q**

- Un faltante anterior al inicio de la contabilidad no lleva partida.
- Corregir después los datos fiscales no cambia las respuestas ya dadas; la ficha lo avisa con T-5.

**7. Pasos aparte, antes del primer cliente**

- **Core (M-1):** borrar los documentos nunca ligados (7 días por omisión) y poner un tope de documentos sin ligar por usuario. Los dos valores, configurables por instalación. Respeta los archivos desligados de A-1.
- **Inventarios (B-1):** que aprobar reciba la versión que se vio y responda 409 si el ajuste cambió.

**8. Configurable y fijo**

- **Ninguna clave nueva en INV-SF.** Ya dependen de cada empresa el régimen de IVA por fecha (sin datos fiscales se asume el general y se avisa), `requiere_aprobacion` (sí por omisión), `aprobar_lo_propio` (no por omisión), los enlaces contables y los roles y permisos.
- **Fijo:** las causas exceptuadas y sus documentos, por ley. También que responda una persona, el motivo, el rastro, la conservación de la prueba y que los costos solo los vea quien tiene permiso: son la prueba ante la SAT o controles que no conviene poder apagar.
- El cierre mensual avisa y no bloquea.

**9. Antes de programar y al unir**

- **Antes del commit 1,** `arquitecto-de-datos` lleva a los apartados C, D, E, F, G, H, I, K, L, M, N, Q y R lo de esta respuesta que toca datos: `origen_con_soporte`, `sin_costo` y la tabla de archivos desligados. «Sin tablas nuevas» y «sin permiso nuevo» dejan de ser ciertos.
- **Al unir con VCJ-4j:** una sola pieza para reclamar el archivo y una sola clase `soporte_no_valido`, con la regla estricta: mismo usuario, recurso `inventarios.ajustes`, sin usar y nunca desligado. Ningún reemplazo borra un archivo que otra línea use.
- **Migraciones:** quien se una después vuelve a generar la suya y copia lo escrito a mano.

**Por qué.** Se sigue a los especialistas, se es conservador con los impuestos, no se tocan registros hechos, se avisa sin bloquear cuando el riesgo es bajo y se pide segunda persona donde se cierra una obligación.

**Para que el dueño lo sepa.** «Dejar sin soporte» es distinto de Cultivos, donde el acta se reemplaza y no se quita (CU-P25 = a). Ya estaba anotado en la decisión 4 del 2026-12-22 y puede cambiarlo.

### Hecho al programar (2026-12-23)

El servidor quedó hecho: apartado R, pasos 1 a 9, y la constante `AYUDA_DE_CAUSA` del cliente (T-8). Las pantallas son **INV-SFc**, ya hechas (ver «Pantallas hechas»).
Al unir con integración, las migraciones quedaron en Inventarios `0038` y Contabilidad `0030`.

**Decisiones al programar**

- Los permisos de ajustes pasaron de `modulo.ts` a `permisos-de-ajustes.ts`, por el límite de 200 líneas.
- Completar el soporte y corregir una línea de un inventario físico se movieron a `aplicacion/casos-uso/soporte-y-factura/`; sus rutas están en `http/soporte-y-factura.*`.
- `DependenciasDeAjustes` incluye el repositorio del soporte y la factura, porque anular y aprobar lo necesitan.
- Algunos pasos del apartado R van juntos en un commit (2 con 3 y 4 con 5).
- El reporte «Ajustes y faltantes» saca el estado de cada línea de `estadoDeLaFactura`, la misma función de la ficha, y gana la columna «Factura n.º».
- El hallazgo `faltantes_por_facturar` cuenta líneas y nombra hasta diez ajustes; su consulta va en `faltantes-por-facturar.consulta.ts`.
- En una línea de un inventario físico, la fecha y el archivo del soporte se conservan si no se mandan; sin número no queda fecha.

**Pendiente**

- **Quedan de VCJ-4j, asignados a INV-SF y sin programar:** quitar las citas de ley de la pantalla de salidas especiales (`avisosDeSalidaEspecial` y
  `avisoDeIvaDeSalidaEspecial`) y que una persona resuelva la marca de una donación entre familiares (`diseno-ventas-y-caja.md`, fila INV-SF).
- **Pasos sin número, antes del primer cliente:** borrar los documentos nunca ligados (M-1, core) y que aprobar reciba la versión que se vio (B-1).
- **Después:** abrir solo para leer los documentos anteriores (P-1).
- El contador tiene pendiente cotejar con el texto oficial de la ley, antes del primer cliente.
- Toda tabla nueva de Inventarios que traigan otros pasos se clasifica en `core/base-datos/restricciones-de-inventarios.ts`.

### Unión con VCJ-4j y correcciones de su revisión (2026-12-23)

- **Una sola pieza para reclamar el archivo** (`ArchivosDeSoporte.reclamar`) y **una sola clase** `soporte_no_valido`, con la regla estricta de G.2.
  En la merma de una venta anulada **lo sube quien anula** (`POST /cuentas-por-cobrar/ventas/soportes-de-merma`) y la orden corre con ese usuario,
  así que se reclama a su nombre y no al de quien autoriza.
- **Ningún reemplazo borra un archivo que otra línea use** o que haya sido desligado (`ArchivosDeSoporte.sigueRespaldando`), tampoco mientras espera.
- La factura se anota solo en las líneas que cambian: las que ya decían lo mismo conservan quién y cuándo.
- Al anular un error de registro, el costo del movimiento se lee ya con el candado de los artículos (mismo orden: ajuste y luego artículos).
- El reporte «Ajustes y faltantes» vuelve a decir «No aplica (anulado)» del faltante de un ajuste anulado que pedía factura (VCJ-4j, respuesta del
  representante, punto 5); la unión lo había perdido.
- En un inventario físico por aprobar, quien registra también puede anotar el número del soporte desde la ficha.

### Pantallas hechas (INV-SFc, 2026-12-23)

- **Ficha del ajuste:** estado de la factura por línea (quién, cuándo, costo por facturar y T-5); «Anotar factura» y «No se factura» para varias líneas a la vez, con los pendientes ya elegidos; «Corregir soporte», «Dejar sin soporte», «Completar soporte» (sube primero y liga con JSON), «Anotar número» y, si nació de un inventario físico, «Causa y soporte».
- **Avisos:** causas antes de aprobar un inventario físico, faltantes con y sin soporte al aprobar, factura anotada antes de anular, procedimiento de causa equivocada y textos de IVA solo con débito fiscal (con aviso cuando no hay datos fiscales).
- **Lista:** filtro «Con factura pendiente». El enlace desde el movimiento al ajuste ya existía.
- **De lo menor de CT-INV-bc:** «Sigue trabajando» en el formulario del ajuste, la recepción de un traslado, la devolución de obra y los saldos iniciales; los grupos de ingresos ya no se nombran cuando el rol no los admite; completar el soporte no se cierra mientras envía.
- Lo que quedaba de CT-INV-bc se resolvió en la revisión del código (respuesta de abajo); el costo de una obra en uso sigue en **INV-OBR**.

### Respuesta del representante del usuario (2026-12-23): INV-SF, revisión del código

_El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya. Precisa la decisión 5 (B-P3) de «CT-INV-b: respuesta del representante» y la fórmula del costo por facturar (apartado F). Reemplaza la viñeta «Quedan» de «Pantallas hechas (INV-SFc)»._

**Dictámenes**

| Especialista | Resultado | Resumen |
|---|---|---|
| `contador-guatemala` | Correcto con ajustes | El texto de `AyudaDeObraEnUso.vue` puede duplicar el activo. El 409 de la línea sin movimiento es correcto. Confirma T-3 y que el costo por facturar incluya los repartos vigentes, prorrateados si el faltante se corrigió en parte. El cotejo con el texto oficial de la ley sigue pendiente |
| `arquitecto-de-datos` | Correcto con ajustes | La restricción de la fecha está bien: se escribe todo en un solo `update`. 409 antes de escribir. Pruebas obligatorias de `sin_costo`, permisos y rellenos. INV-SF vuelve a generar sus migraciones al unir |
| `representante-del-usuario` | Decidido | Textos de la obra en uso, de los enlaces y de `ajuste_de_lo_salido`; paso nuevo INV-OBR |

Con esto quedan cumplidas las confirmaciones del contador sobre T-3 y el costo por facturar. El cotejo de ley no (punto 7).

**1. Vaciar el número del soporte mientras el ajuste espera**

- Causa, costo, número, fecha y archivo se guardan en **un solo `update`**, que filtra por `id` y `ajuste_id`. La restricción `lineas_de_ajuste_soporte_fecha` no cambia.
- Al vaciar el número se borra la fecha y **se conserva el archivo**. Si se aprueba así, la línea queda «sin soporte».
- Prueba de API con la base real: línea con número y fecha, se vacían los dos y responde bien.

**2. Dejar sin soporte una línea sin `movimiento_id`**

- Responde 409 `linea_sin_movimiento`. Se revisan **todas** las líneas afectadas antes de escribir: si a una le falta el movimiento, no cambia ninguna.
- Se quita el `?? 0n`: un costo desconocido no es Q0.00. Después de esa revisión, que falte un costo es un error interno.
- «Corregir soporte» sí se permite en esas líneas, porque no cambia `con_soporte` ni hace partida.
- En G.5, «su soporte tampoco se puede cambiar» pasa a «su `con_soporte` tampoco puede cambiar».
- Mensaje nuevo (reemplaza el del apartado M): «Esta línea es de un ajuste antiguo y no se sabe cuál es su salida. Pida a su contador que revise la cuenta del faltante, o ayuda a soporte.»

**3. Costo por facturar (corrige el apartado F)**

Costo por facturar = costo vigente del movimiento del faltante − costo de los errores de registro vigentes que lo corrigen + sus repartos vigentes × (cantidad que sigue faltando ÷ cantidad del faltante), con los repartos redondeados a centavos.

- Por qué: el reparto de una salida no baja cuando se corrige parte del faltante. Sin el prorrateo se facturaría IVA de más con un flete y de menos con una rebaja.
- Ejemplo: faltan 10 unidades a Q20.00, se corrigen 4 y llega un flete que le reparte Q30.00. El costo por facturar es Q120.00 + Q18.00 = **Q138.00**, no Q150.00. Con una rebaja de Q30.00 es Q102.00.
- La misma regla se usa en la ficha, «No se factura», el filtro, el cierre y el reporte.
- **T-3 no se prorratea:** dice lo que quedó en la cuenta del faltante, que es el reparto completo.

**4. Obra que ya está en uso o se dio de baja**

La parte de la obra **se reconoce una sola vez**: se suma al activo o va a gasto. Un costo posterior ya hace su propia partida (Debe activo, Haber puente de compras de activos). Por eso, en la partida a mano esa parte va al **puente**, no a la cuenta del activo.

Ejemplo con un flete de Q30.00, Q12.00 de lo que sigue en bodega y Q18.00 de la obra:

| Registro | Debe | Haber |
|---|---|---|
| Partida a mano, por todo el documento | Inventario Q12.00; Puente de compras de activos Q18.00 | Puente de compras de inventario Q30.00 (o la cuenta donde quedó la factura) |
| Costo posterior en Activos fijos (automática) | Activo fijo Q18.00 | Puente de compras de activos Q18.00 |

**Ayuda (`AyudaDeObraEnUso.vue`).** Sale si Activos fijos está activo, con o sin Contabilidad. Recibe si es costo o rebaja. Título: «¿Y si parte fue a una obra que ya está en uso o se dio de baja?»

Costo adicional:

| | Con Contabilidad | Sin Contabilidad |
|---|---|---|
| 1 | «El costo se guarda, pero no entra solo al activo ni a la contabilidad. Su contador debe hacer una partida a mano por todo el documento.» | «El costo se guarda, pero no entra solo al activo.» |
| 2 | «La parte de la obra se cuenta una sola vez. Si se suma al activo, regístrela en Activos fijos como «Costo posterior» del activo que ya existe, sin crear otro. En la partida a mano, esa parte va a «Puente de compras de activos», no a la cuenta del activo: si no, quedaría dos veces.» | «Si corresponde sumarlo, regístrelo en Activos fijos como «Costo posterior» del activo que ya existe, sin crear otro.» |
| 3 | «Si su contador la lleva a gasto, o el activo ya se dio de baja, no la registre en Activos fijos.» | «Si el activo ya se dio de baja, no lo registre en Activos fijos.» |
| 4 | «Si después anula este costo, hay que reversar esa partida y anular también el costo posterior, si lo registró.» | «Si después anula este costo, anule también el costo posterior, si lo registró.» |

Rebaja:

| | Con Contabilidad | Sin Contabilidad |
|---|---|---|
| 1 | «La rebaja se guarda, pero no baja sola el costo del activo ni entra a la contabilidad. Su contador debe hacer una partida a mano por todo el documento.» | «La rebaja se guarda, pero no baja sola el costo del activo.» |
| 2 | «No la registre en Activos fijos como un costo: ahí se sumaría en vez de restarse. Consulte a su contador.» | Igual |
| 3 | «Si después anula la rebaja, hay que reversar esa partida.» | No sale |

El contador propuso registrar la rebaja como costo posterior negativo. Hoy no se puede: `Costo.manual` solo admite montos mayores que cero. Queda para INV-OBR.

**Aviso al guardar (`avisosDeObraEnUso`):**

| Módulos activos | Costo adicional | Rebaja |
|---|---|---|
| Contabilidad, con o sin Activos fijos | «Parte de este costo es de una obra que ya está en uso o se dio de baja. Se guarda, pero su contador debe hacer la partida.» | «Parte de esta rebaja es de una obra que ya está en uso o se dio de baja. Se guarda, pero su contador debe hacer la partida.» |
| Solo Activos fijos | «Parte de este costo es de una obra que ya está en uso o se dio de baja. Se guarda, pero no se sumó al activo: revise si debe registrarlo en Activos fijos.» | «Parte de esta rebaja es de una obra que ya está en uso o se dio de baja. Se guarda, pero el costo del activo no bajó: consulte a su contador.» |
| Ninguno de los dos | No sale | No sale |

- `obrasEnUso` también trae las obras con Activos fijos apagado. El aviso mira qué módulos están activos y **no** cambia el contenido del evento, que Contabilidad necesita.
- Solo con Contabilidad no sale la ayuda. Basta el aviso, y el cierre contable vuelve a mostrar el documento con el monto de la obra. Así no se habla de obras a una empresa que no usa Activos fijos.
- En `diseno-contabilidad.md`, B-P3, decisión 5:
  - «si la parte de la obra es importante, se registra también en Activos fijos» pasa a «la parte de la obra se reconoce una sola vez: si se suma al activo, se registra como costo posterior y la partida manual la lleva al puente de compras de activos».
  - El texto del aviso se cambia por el de la tabla.

**5. Los otros dos textos de CT-INV-bc**

- **`edicion-de-enlaces.ts`:** en los dos lugares, «No se detiene nada.» pasa a «Si la cuenta que se usa en su lugar tampoco está enlazada, lo que llegue quedará por contabilizar hasta que la enlace.» Se actualiza su prueba.
- **`contabilidad.inventarios.ajuste_de_lo_salido`:** la segunda frase de la descripción pasa a «El retiro del dueño, las donaciones, el faltante sin soporte, las obras y lo que va a otro módulo siguen siempre su cuenta.» No cambia ningún cálculo.

**6. Pruebas obligatorias antes de unir**

1. «No se factura» por `causa_exceptuada` vuelve a «Pendiente» al dejar sin soporte; `sin_debito_fiscal`, `sin_costo` y «Facturado» se conservan.
2. T-3: flete, rebaja, flete anulado, año anterior y sin `costos.ver`.
3. T-2 al anular un error de registro de un año anterior; T-6 no sale con costo Q0.00.
4. `tambienLasQueLoComparten`: ahora con los dobles y, al unir con VCJ-4j, con la base real (dos líneas con el mismo archivo dejan dos filas en `archivos_desligados`).
5. G.5: aprobado sin soporte y después completado; soporte que no cambió (sin evento); error de otro año.
6. `FACTURA_PENDIENTE` comparada con `estadoDeLaFactura`: `sin_costo` en Q0.00, con un flete posterior, con ese flete anulado y corregido por completo. Se revisa en el filtro, el cierre y el reporte.
7. La migración da `ajustes.facturar` a quien tenía `ajustes.aprobar`, en roles y en permisos directos; no lo da a los demás ni duplica al repetirse.
8. Relleno de `origen_con_soporte`: error aprobado antes, el mismo día y después de completar el soporte. Esperado: no, sí y sí.
9. Cambio de régimen con ajustes de antes y de después.
10. Lo de esta respuesta:
    - línea sin movimiento, sola y junto a otra que sí lo tiene;
    - prorrateo con flete y con rebaja;
    - ayuda y aviso, en costo y en rebaja, según los módulos activos.

Con esto se quita la nota «Cobertura parcial de las pruebas del apartado R».

**7. Cotejo con la ley.** Sigue pendiente y no frena, mientras ninguna pantalla cite artículos. `contador-guatemala` lo hace con el texto oficial **antes del primer cliente**. Empieza por el acta de un auditor de la SAT en un vencimiento, que T-7 menciona y no se pudo verificar esta vez. Si no coincide, se corrigen T-7 y T-8.

**8. Al unir**

- **INV-SF vuelve a generar sus migraciones** de Inventarios y de Contabilidad con el número que siga. Copia lo escrito a mano: rellenos, permisos y disparadores.
- `lineas_de_ajuste_soporte_unico` conserva la forma de VCJ-4j.
- Queda una sola pieza para reclamar el archivo, con la regla estricta: mismo usuario, sin usar y nunca desligado.
- `tambienLasQueLoComparten` sigue limitado al mismo ajuste, y la pantalla dice «en este ajuste».
- Se agrega una prueba de que la merma por venta anulada pide número cuando lleva archivo.

**9. Paso nuevo INV-OBR, «Costo de una obra en uso»**

Va antes de la primera empresa en producción con Inventarios y Activos fijos. No frena INV-SF. Lo diseñan `contador-guatemala` y `arquitecto-de-datos`:

- cómo restar en Activos fijos la rebaja de una obra en uso y con qué cuentas;
- cómo deshacer un costo posterior que un cierre ya depreció, sin tener que reabrir el mes. El contador propone otro costo por el mismo monto y signo contrario, que hoy no se admite;
- la pantalla de mejoras ofrece «nota de crédito» en «Costo posterior», pero un monto negativo escrito a mano se rechaza: corregir uno de los dos;
- decir en el aviso cuánto es de la obra, solo con `inventarios.costos.ver`;
- evaluar que el sistema proponga el costo posterior, para no escribirlo dos veces.

**10. Configurable y fijo**

- **Ninguna clave nueva.** Ya dependen de cada empresa: los módulos activos, el régimen de IVA por fecha, los enlaces contables, `ajuste_de_lo_salido`, `activos-fijos.capitalizacion.umbral`, la segunda persona y los permisos.
- **Fijo:**
  - que la parte de la obra se reconozca una sola vez y que un costo desconocido no se tome como Q0.00: lo contrario descuadra la contabilidad;
  - que el sistema no cree otro activo ni lleve la parte de la obra sola a gasto: lo decide el contador.

**Por qué.** Se sigue a los especialistas, se es conservador con los impuestos, se avisa sin bloquear cuando el riesgo es bajo y se bloquea cuando se descuadra la contabilidad. No se tocan registros ya hechos.

## Órdenes que sumó CU-CT-c de Cultivos (2026-12-22)

Las dos son de solo lectura, sin ruta HTTP, y no suponen quién las pide (`diseno-cultivos.md`, «CU-CT-c hecho»):

- `inventarios.desglosar_por_salida`: qué parte de un monto por entrada sigue en bodega y qué parte se fue en cada salida, con el
  mismo motor del ajuste de costo de origen.
- `inventarios.repartos_de_documentos`: lo que hoy dice el reparto de costos adicionales y rebajas ya registrados.

## INV-5d: diseño de datos (2026-12-23)

Diseño de `arquitecto-de-datos` para **INV-5d** (servidor) e **INV-5dc** (pantallas), de §16. Las reglas y los textos salen de las dos
respuestas de CT-ORI-d en `diseno-contabilidad.md`: «… P-1, P-2, C-1 a C-3 y desviaciones», decisión 4 (la lista), y «… prueba de la fecha
de efecto y compras anteriores al inicio de la empresa», decisiones 3 y 4 (la causa). **Validado por `contador-guatemala` (2026-12-23):
correcto con ajustes, ya aplicados aquí.** Las decisiones están al final, en «Respuesta del representante del usuario (2026-12-23): INV-5d»;
si algo no coincide, manda esa respuesta. La migración, las restricciones, el disparador y las consultas se probaron en una base temporal (PostgreSQL 16, con RLS y el usuario
`arrancar_app`), ya borrada. Volver a descartar una línea con otra causa no se probó ahí: queda en la prueba 2.

- «Compra anterior»: la de un documento emitido antes de la fecha de inicio de la **empresa**. Sin fecha de inicio, ninguna lo es.
  «Compra posterior»: la emitida ese día o después. En una nota de crédito cuenta su propia emisión, no la de su factura.
- «La puente» es `puente_compras_de_inventario`; «la transitoria», `apertura_por_regularizar`.

### En breve

- **Base de datos:** una columna nueva, `causa`, en `inventarios.descartes_de_lineas`, con dos restricciones, un índice parcial y un
  disparador que deja fijo lo que ya decidió una partida. Una migración (`0037`), sin relleno. Sin tablas, RLS, privilegios ni permisos
  nuevos, y sin migración en Contabilidad, Libro de compras ni Cultivos.
- **Causa al descartar una compra anterior, obligatoria:** «Ya está en los saldos iniciales» lleva el costo a la transitoria; «Es un gasto», al gasto,
  como hoy. Propone la clave `inventarios.recepciones.causa_al_descartar_compra_anterior`, por cuenta y empresa.
- **En una compra posterior la causa es opcional:** una casilla sin marcar, «La mercadería ya estaba contada en el saldo inicial». Sin ella, la
  línea va al gasto, como hoy. El servidor avisa y no rechaza por el plazo ni por falta de saldos iniciales.
- **Lista de descartadas:** `GET /inventarios/por-recibir/descartadas`, 50 por página, con filtros de emisión y proveedor. Sin Excel.
- **Cultivos** no ofrece ni acepta la línea que ya está en los saldos iniciales.
- **Tres huecos de hoy se cierran aquí**, porque sin eso la puente no llega a cero o el costo cuenta dos veces: la partida de un descarte
  hecho antes del inicio (H-1), la nota de crédito que ninguna pantalla muestra (H-2) y la línea que nunca pasó por la puente (H-3).
- **Descartes ya hechos:** quedan sin causa. Se completan devolviéndolos a la bandeja y descartándolos otra vez.
- El paso se parte en dos, con el mismo plazo: **INV-5d** (servidor) e **INV-5dc** (pantallas). Entre uno y otro la pantalla de hoy sigue
  funcionando: si no manda la causa, el servidor usa la de la clave. **Salen juntos a producción:** hasta INV-5dc la ventana dice que la línea
  vuelve al gasto, aunque ya vaya a la transitoria.

### Lo encontrado en el código

| # | Hallazgo | Consecuencia | Qué se hace |
|---|---|---|---|
| H-1 | El evento del cambio de marca lleva la fecha **de hoy**, y la compra, la de efecto (la mayor entre la emisión y el inicio de la empresa) | Si la carga se prepara antes del inicio (descarte del 28/12/2026, antes de armar la apertura; empresa y contabilidad desde el 01/01/2027), la compra tiene su partida y el descarte queda `anterior_al_inicio`, sin ella. La puente se queda con saldo para siempre, con cualquier causa | El cambio de marca lleva la fecha de efecto. Cumple en Inventarios la decisión 4 de la segunda respuesta |
| H-2 | Una nota de crédito **marcada** solo entra a la bandeja si su factura tiene recepciones | Si la factura se descartó, nunca se marcó o es del sistema anterior, la nota queda en la puente y no hay pantalla para sacarla. Pasa justo en este paso: al descartar la factura, su nota desaparece. Igual con la nota de un flete ya repartido como costo adicional | La bandeja la muestra, solo para descartarla |
| H-3 | Una línea marcada que se registró con Inventarios apagado fue al **gasto**, no a la puente. Descartarla no publica evento | Con «Ya está en los saldos iniciales», el costo contaría en el gasto y en el saldo inicial | El libro también publica en ese caso y la regla lo saca del gasto |
| H-4 | La partida que saca una línea de la puente no espera a la de la compra | Si la compra está pendiente o con error, el descarte se adelanta | Con causa, espera |
| H-5 | Devolver a la bandeja responde `204`, sin avisos | No hay dónde decir «quítela del saldo inicial» | Responde `200` con `avisos`, como Activos fijos |
| H-6 | Cultivos mira la marca, no el descarte | Hoy ofrece y acepta la línea descartada | Se excluye si su causa es «Ya está en los saldos iniciales» |
| H-7 | `apertura_por_regularizar` ya está declarada para Inventarios y Libro de compras | El contador ya la puede enlazar | Sin migración en Contabilidad |
| H-8 | Si las líneas de una partida se compensan, el hecho queda `sin_partida` sin explicación | En la fila 4 recogida por la apertura, nadie sabría que el costo está dos veces en el balance inicial | El hecho guarda su motivo en `error_detalle` |

### Opciones y elección

| Tema | Elegida | Descartadas |
|---|---|---|
| Dónde guardar la causa | Columna en `descartes_de_lineas`. Una fila es un descarte, con quién y cuándo, y al volver a descartar nace otra | Tabla aparte: siempre sería uno a uno. La línea del libro: el libro no sabe de saldos iniciales, y se perdería la historia |
| Valores de la causa | Dos, fijos en el código | Un catálogo por empresa: cada valor decide una partida y si Cultivos acepta la línea. Lo que se elige por empresa es la causa propuesta y las cuentas |
| Causa nula | Nadie dijo que ya estuviera en el saldo inicial: compra posterior sin la casilla, nota sin marca, empresa sin fecha de inicio o descarte de antes de este paso | Un tercer valor `no_aplica`: si después cambia la fecha de inicio, mentiría |
| Corregir la causa | Devolver y descartar otra vez. El disparador no deja cambiarla | Una ruta para editarla: tendría que deshacer y rehacer la partida, la auditoría y el veto de Cultivos, que ya existen en devolver y descartar |
| Descartes ya hechos | Sin relleno | Rellenar con `gasto`: es lo que hizo su partida, pero no lo que alguien respondió, y la lista los mostraría como resueltos |
| Qué causa admite cada línea | Lo exige el caso de uso | Una restricción de la base: las dos fechas están en otras tablas y la de inicio puede cambiar |
| Contabilidad se entera | Dos datos opcionales en el evento de hoy, sin subir la versión | Un evento nuevo: la regla tendría que buscar «el último cambio de la línea» en dos eventos |

### Tabla `inventarios.descartes_de_lineas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `causa` (nueva) | `text` | sí | `saldos_iniciales` o `gasto`; solo si el descarte quitó la marca |

- **Restricciones nuevas:** `descartes_de_lineas_causa_valida` y `descartes_de_lineas_causa_con_marca`. Una nota sin marca no lleva causa:
  nunca estuvo en la puente y descartarla no mueve ninguna cuenta.
- **Índice nuevo:** `descartes_de_lineas_recientes_idx (empresa_id, creado_en, id) where vigente`. Se crea ascendente; PostgreSQL lo recorre
  al revés para «las más recientes primero». Medido con 24,000 descartes de 12 empresas y 1,500 vigentes en la que consulta: la página sale
  en 13 ms (26 ms sin él, porque recorre los de todas las empresas). Con 21,500 vigentes en una empresa, menos de 1 ms.
- **Disparador nuevo:** `descartes_de_lineas_fijos`, con `core.proteger_columnas` (el mismo de `movimientos_tipo_fijo`). Devolver a la
  bandeja solo toca `vigente`, `devuelto_en`, `devuelto_por` y `fecha_de_devolucion`, que siguen libres.
- **`fecha`** sigue siendo el día real del descarte. El comentario «el mismo del cambio de la marca» se corrige: la partida lleva la fecha
  de efecto (H-1). Lo que Inventarios informa a una fecha de corte (`lecturas-para-contabilidad.drizzle.ts`) no cambia.
- Cultivos encuentra el descarte con `descartes_de_lineas_vigente_unico`: no hace falta otro índice.

**Migración `0037_inv5d_causa_del_descarte`** (`npm run bd:generar -w servidor -- inventarios inv5d_causa_del_descarte`; el disparador se
agrega a mano, como en `0029`). Al unir (2026-12-23) quedó detrás de AUD-1 y VCJ-4j.

```sql
ALTER TABLE "inventarios"."descartes_de_lineas" ADD COLUMN "causa" text;--> statement-breakpoint
CREATE INDEX "descartes_de_lineas_recientes_idx" ON "inventarios"."descartes_de_lineas" USING btree ("empresa_id","creado_en","id") WHERE "inventarios"."descartes_de_lineas"."vigente";--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ADD CONSTRAINT "descartes_de_lineas_causa_valida" CHECK ("inventarios"."descartes_de_lineas"."causa" is null or "inventarios"."descartes_de_lineas"."causa" in ('saldos_iniciales', 'gasto'));--> statement-breakpoint
ALTER TABLE "inventarios"."descartes_de_lineas" ADD CONSTRAINT "descartes_de_lineas_causa_con_marca" CHECK ("inventarios"."descartes_de_lineas"."causa" is null or "inventarios"."descartes_de_lineas"."quito_la_marca");--> statement-breakpoint
-- La causa ya decidió una partida: para corregirla se devuelve la línea a la bandeja y se descarta otra vez.
CREATE TRIGGER descartes_de_lineas_fijos BEFORE UPDATE ON "inventarios"."descartes_de_lineas"
FOR EACH ROW EXECUTE FUNCTION core.proteger_columnas('empresa_id', 'documento_de_compra_id', 'linea_de_documento_id', 'motivo', 'causa', 'quito_la_marca', 'fecha', 'estaba_en_el_puente');
```

`creado_en` y `creado_por` quedan fuera del disparador a propósito: la aplicación no los cambia y las pruebas de «otro día y otro usuario»
los mueven como dueño de la base. La migración es aditiva: la versión anterior de la aplicación sigue insertando sin `causa`.

### Quién decide la causa

La resuelve el servidor, en una función pura. Decide si el bien estaba en el saldo inicial, no la fecha de la factura. Ejemplo: entrega el
28/12, contada en el saldo inicial, y factura del 05/01.

| Línea | Sin causa en la petición | Con causa |
|---|---|---|
| Marcada, de una compra anterior | La de la clave; con `ninguna`, 400 `causa_de_descarte_obligatoria` | La que llega |
| Marcada, de una compra posterior | **Nula, sin usar la clave:** al gasto, como hoy | `saldos_iniciales`: se acepta, filas 3, 4 y 7 de la regla. `gasto`: 400 `causa_de_descarte_no_aplica`, porque es lo mismo que no marcar la casilla |
| Cualquiera, en una empresa sin fecha de inicio | Nula | 400 `causa_de_descarte_no_aplica` |
| Nota sin marca | Nula | 400 `causa_de_descarte_no_aplica` |

- Se pregunta con Contabilidad activa o apagada. La respuesta de la ruta dice la causa que quedó.
- La nota marcada sigue la misma tabla: con la casilla, si el saldo inicial ya la traía rebajada.
- **Si después cambia la fecha de inicio de la empresa**, el descarte no se toca: conserva lo que se respondió. Si la compra pasó a ser
  anterior y no tiene causa, la lista lo marca y se completa devolviéndola y descartándola otra vez.
- **Si solo una parte estaba contada**, no se usa la causa: se quita del saldo inicial y se recibe aquí la línea completa.

**Qué pregunta la pantalla.** Lo dice la bandeja por línea, en `preguntaDeCausa`; la pantalla no calcula el plazo. Se evalúa en este orden:

| Valor | Cuándo | En la ventana |
|---|---|---|
| `no_se_ofrece` | Línea sin marca o empresa sin fecha de inicio | Nada |
| `obligatoria` | Compra anterior, con cualquier valor de la clave | Las dos opciones, con la de la clave ya elegida; con `ninguna`, sin elegir |
| `no_se_ofrece` | Compra posterior y la empresa no tiene saldos iniciales de inventario | Nada |
| `opcional` | Compra posterior, dentro del plazo | La casilla, sin marcar |
| `opcional_fuera_de_plazo` | Compra posterior, pasado el plazo | La casilla, sin marcar, tras el enlace «¿Ya estaba en el saldo inicial?» |

- **Plazo:** `inventarios.recepciones.meses_para_preguntar_saldo_inicial`. Dentro del plazo es `fechaEmision <= sumarMesesALaFecha(inicio,
  meses)`: el último día cuenta, y si el mes no tiene ese día vale su último (31/01 + 1 mes = 28/02). **Con 0, toda compra posterior queda
  fuera de plazo**, también la del mismo día del inicio. Con inicio el 01/01/2026 y 3 meses, el 01/04/2026 entra y el 02/04/2026 no.
- **Si hay saldos iniciales** se pregunta a `inventarios.movimientos`, que solo se limita por empresa. **Nunca a `inventarios.documentos`**:
  esa tabla se limita por bodega y daría un «no» falso. Usa `movimientos_saldo_inicial_idx`; una vez por petición.

```sql
select exists (select 1 from inventarios.movimientos where vigente and fecha_de_capa is not null);
```

### Regla contable

En una factura; en una nota de crédito, Debe y Haber al revés. «A/B/C» es la regla de hoy: del mismo ejercicio, el gasto; de uno anterior,
otros ingresos (en una nota, el gasto con su aviso); recogido por la apertura, la transitoria; pendiente o con error, espera.

| # | Qué pasa | Causa | El costo estaba en | Debe | Haber | Espera a la compra |
|---|---|---|---|---|---|---|
| 1 | Se descarta | Ninguna | La puente | Gasto | Puente | No, como hoy |
| 2 | Se descarta | «Es un gasto» | La puente | Gasto | Puente | **Sí** (H-4) |
| 3 | Se descarta | «Ya está en los saldos iniciales» | La puente | **Transitoria** | Puente | **Sí** |
| 4 | Se descarta | «Ya está en los saldos iniciales» | El gasto (H-3) | **Transitoria** | Gasto, según A/B/C. Si lo recogió la apertura, sin partida | Sí |
| 5 | Se descarta | Ninguna o «Es un gasto» | El gasto | Sin evento, como hoy | | |
| 6 | Se devuelve | Ninguna o «Es un gasto» | El gasto | Puente | Gasto, según A/B/C, como hoy | Sí, como hoy |
| 7 | Se devuelve | «Ya está en los saldos iniciales» | La transitoria | Puente | **Transitoria** | Sí |

- Las filas valen igual en una compra anterior y en una posterior con la casilla: la regla mira la causa, no la fecha.
- La transitoria y la puente van por el costo completo, en una sola línea, también con IVA no acreditable. El gasto lo separa a su cuenta,
  como hoy.
- En la nota de una factura de un ejercicio cerrado o de un año anterior al del inicio contable, «el gasto» es la recuperación de costos (`otros_ingresos`).
- Todas son accesorias de la compra: si la compra se anula, se deshacen con ella.
- **La espera, sin tocar el motor** (filas 2, 3 y 7): `segunElOrigen` con `origenDe(datos)`, el lado de la puente (siempre es una sola
  línea) y `ejercicioAnterior` y `recogidoPorLaApertura` iguales a esa línea. La partida no cambia, pero espera (caso C).
- **Fila 4:** es la misma partida que pasa la línea a la puente (`haciaElPuente` y `notaHaciaElPuente`) con la transitoria en lugar de la
  puente, y con `soloSiCambiaDeCuenta`: transitoria contra transitoria se compensa y el hecho queda `sin_partida`.
  **Con su motivo (H-8), visible en «Hechos sin partida»:** ver «Avisos», último renglón.
- **Fecha (H-1):** la mayor entre hoy y el inicio de la empresa, al descartar y al devolver. Después del inicio no cambia nada.
- **Glosa** de las filas 3 y 4: «Compra que ya está en los saldos iniciales». Las demás, las de hoy.

**Ejemplo.** Empresa y contabilidad desde el 01/01/2026, régimen general. Factura del 20/12/2025 por Q1,120.00 (costo Q1,000.00) y su nota
marcada, del mismo día, por Q224.00 (costo Q200.00). El IVA (Q96.00) y Proveedores (Q896.00) no cambian en ningún caso.

| Saldo (deudor; acreedor con signo menos) | Puente | Transitoria | Gasto | Otros ingresos |
|---|---|---|---|---|
| Antes | 800.00 | 0.00 | 0.00 | 0.00 |
| La factura, «Ya está en los saldos iniciales» | −200.00 | 1,000.00 | 0.00 | 0.00 |
| Y la nota, igual | **0.00** | **800.00** | **0.00** | **0.00** |
| En cambio, las dos con «Es un gasto» | **0.00** | 0.00 | 1,000.00 | −200.00 |
| Las dos devueltas, en cualquiera de los casos | 800.00 | 0.00 | 0.00 | 0.00 |

Sin crédito fiscal, y solo con la factura: la transitoria queda en 1,120.00, y la puente y el gasto en cero.

**Compra posterior.** Factura del 05/01/2026 por el mismo monto: con la casilla, transitoria 1,000.00 y puente y gasto en 0.00; sin ella, gasto
1,000.00 y las otras dos en 0.00. Al devolverla, en los dos casos, puente 1,000.00.

«Es un gasto» en las dos deja hoy gasto 1,000.00 y otros ingresos −200.00. Lo correcto es gasto 800.00; lo cambia **CT-ORI-k**
(`diseno-contabilidad.md`), no este paso.

### Avisos

Ninguno impide guardar. Van en `avisos`, después del aviso de base («Textos»), en este orden:

| # | Cuándo | Texto | ¿Se apaga? |
|---|---|---|---|
| A-1 | Descartar con `saldos_iniciales` una compra posterior fuera del plazo | «La compra es del dd/mm/aaaa, más de N meses después del inicio de la empresa (dd/mm/aaaa). Confirme que ya estaba en el saldo inicial; si no, devuélvala a la bandeja y descártela sin marcar la casilla.» | No; el plazo se cambia con su clave |
| A-2 | Descartar con `saldos_iniciales` una compra posterior, sin saldos iniciales cargados | «La empresa no tiene saldos iniciales de inventario. Cargue ese saldo o devuelva la línea a la bandeja: si no, su costo no quedaría contado en ningún lado.» | No |
| A-3 | Descartar con `saldos_iniciales` una **factura**, anterior o posterior, con una nota vigente sin marca | «Esta factura tiene la nota de crédito S-N sin marca de inventario: rebajó el gasto y no el inventario. Avise a su contador para que pase ese monto a «Apertura por regularizar».» | Sí, con `inventarios.recepciones.avisar_nota_sin_marca` |
| A-4 | Devolver una **factura**, con cualquier causa o sin ella, con una nota vigente cuyo descarte vigente le quitó la marca | «Esta factura tiene la nota de crédito S-N descartada. Devuélvala también a la bandeja: si no, la mercadería quedaría con un costo mayor al real.» | No |
| A-5 | Fila 4 recogida por la apertura. Va en el hecho contable, no en `avisos` | «La apertura ya trae esta compra y su mercadería también está en los saldos iniciales: revise que su partida de apertura no la tenga además como gasto.» | No |

- **A-1** con el plazo en 0 o en 1, y en una nota: ver «Desviaciones», 4.
- **A-3 y A-4:** uno por nota, por fecha de emisión. A-3 usa el puerto de hoy (`avisoDeNota.avisa`), que además pide Contabilidad activa. La
  partida del contador es Debe la cuenta que abonó la nota, Haber la transitoria.
- **Qué nota es «sin marca»:** la que tiene una línea que no es de inventario ni de activo fijo y a la que ningún descarte vigente le quitó la
  marca. Sin esa última condición, la nota ya descartada con su causa saldría en A-3 como si faltara.

```sql
select n.id, n.serie, n.numero,
       bool_or(not l.es_inventario and not l.es_activo_fijo and not q.quitada) as sin_marca, bool_or(q.quitada) as descartada
  from libro_de_compras.documentos n
  join libro_de_compras.lineas_de_documento l on l.documento_id = n.id
 cross join lateral (select exists (select 1 from inventarios.descartes_de_lineas d
                                     where d.linea_de_documento_id = l.id and d.vigente and d.quito_la_marca) as quitada) q
 where n.documento_afectado_id = $1 and n.tipo = 'nota_de_credito' and n.estado = 'vigente'
 group by n.id order by n.fecha_emision, n.id;
```

**A-5, sin migración:** se guarda en `contabilidad.hechos.error_detalle`, no en `aviso_codigo`; «Hechos sin partida» ya lista los `sin_partida`
que lo tienen. CU-5g necesita lo mismo: quien llegue segundo reutiliza lo del primero, con estos nombres.

1. `DependenciaDelOrigen` gana `motivoSiLaRecogioLaApertura?: string`. `ResolutorDelOrigen` lo copia a `PartidaPlanificada.motivoSinPartida?`
   solo cuando toma `recogidoPorLaApertura`.
2. En `procesador-de-evento.ts`, `generarTodas`, `corregir`, `deshacer` y `hacer` devuelven también ese motivo, y `contabilizar` lo pasa a `errorDetalle` en
   `hechos.resolver` solo si el estado es `sin_partida`. No basta con anotarlo antes: `resolver` borra el `errorDetalle` que no recibe.

### Lista de descartadas

`GET /inventarios/por-recibir/descartadas?desde&hasta&proveedorId&pagina&limite`, con `inventarios.recepciones.ver` y
`exigirLibroDeCompras`.

- Solo descartes vigentes de documentos vigentes. Orden: `creado_en desc, id desc`. `limite` 50 por omisión y 200 como máximo, como en
  Ventas y cobros.
- `desde` y `hasta` son de la **emisión** del documento; el orden ya pone primero lo descartado hace poco.
- `proveedores` trae a los que tienen algo descartado, con su nombre más reciente: el selector no pide permisos de Terceros.
- El costo se ve sin `inventarios.costos.ver`, como en la bandeja.

```sql
select d.linea_de_documento_id, d.documento_de_compra_id, l.numero, doc.tipo, doc.serie, doc.numero, doc.fecha_emision, doc.nombre_emisor,
       c.nombre, l.descripcion, l.total - l.iva + l.iva_no_acreditable as costo,
       d.motivo, d.causa, d.quito_la_marca, d.creado_en, u.nombres, u.apellidos
  from inventarios.descartes_de_lineas d
  join libro_de_compras.lineas_de_documento l on l.id = d.linea_de_documento_id
  join libro_de_compras.documentos doc on doc.id = l.documento_id
  join libro_de_compras.conceptos_de_gasto c on c.id = l.concepto_id
  left join core.usuarios u on u.id = d.creado_por
 where d.vigente and doc.estado = 'vigente'            -- más los filtros que lleguen
 order by d.creado_en desc, d.id desc limit $1 offset $2;

-- Los proveedores del selector, sin los filtros de la lista; se ordenan por nombre en el código
select distinct on (doc.proveedor_id) doc.proveedor_id, doc.nombre_emisor
  from inventarios.descartes_de_lineas d join libro_de_compras.documentos doc on doc.id = d.documento_de_compra_id
 where d.vigente and doc.estado = 'vigente'
 order by doc.proveedor_id, doc.creado_en desc, doc.id desc;
```

```ts
export interface LineaDescartadaDto {
  lineaId: string; documentoId: string; numeroDeLinea: number; tipoDeDocumento: string; documento: string; fechaEmision: string;
  proveedorNombre: string; conceptoNombre: string; descripcion: string | null;
  costo: string;                          // positivo, también en una nota
  motivo: string;
  causa: CausaDeDescarteDeCompra | null;
  sinCausa: boolean;                      // quitó la marca de una compra que hoy es anterior y no dice la causa
  descartadaEn: string; descartadaPorNombre: string | null;
}
export interface DescartadasDto {
  lineas: LineaDescartadaDto[]; total: number; pagina: number; limite: number; proveedores: { id: string; nombre: string }[];
}
```

### Notas de crédito que hoy no salen en la bandeja (H-2)

`entraALaBandejaSql` gana una tercera condición. Una nota **marcada** cuya factura no tiene entradas sale, solo para descartarla, si su factura
tiene algún reparto vigente como costo adicional **o** no le queda ninguna línea marcada con costo por aplicar.

```sql
or (documentos.tipo = 'nota_de_credito' and lineas_de_documento.es_inventario and (
      exists (select 1 from libro_de_compras.lineas_de_documento de_la_factura          -- facturaConRepartosSql
                join inventarios.movimientos m on m.linea_de_documento_de_compra_id = de_la_factura.id
               where de_la_factura.documento_id = documentos.documento_afectado_id and m.vigente and m.tipo = 'valor')
      or not exists (select 1 from libro_de_compras.lineas_de_documento de_la_factura   -- la negación de facturaPorRecibirSql
                      where de_la_factura.documento_id = documentos.documento_afectado_id and de_la_factura.es_inventario
                        and costo(de_la_factura) > recibido(de_la_factura))))
```

- **`costo` y `recibido` son `costoDeLineaSql` y `recibidoSql`, que pasan a ser funciones con el alias de la tabla** (también `repartidoSql`,
  que `recibidoSql` usa por dentro). Con el alias por omisión dan lo de hoy a sus demás usos. Dentro del `not exists` deben mirar la línea de la
  **factura**: tal como están compararían la nota consigo misma. La prueba 30 lo comprueba.
- La consulta se revisó con `explain` en la base de desarrollo, solo leyendo: usa `lineas_de_documento_numero_unico` y
  `movimientos_linea_de_compra_idx`. No hace falta otro índice.

| Factura de la nota marcada | Hoy | Con el cambio |
|---|---|---|
| Con entradas vigentes | Sale | Sale, para devolver, rebajar o descartar |
| Por recibir, sin entradas ni repartos | No sale | No sale: primero se decide la factura |
| Descartada, nunca marcada o del sistema anterior | **No sale nunca** | Sale, solo para descartarla |
| De un flete u otro costo adicional, repartido completo o en parte, sin entradas | **No sale nunca** | Sale, solo para descartarla, aunque la factura tenga otra línea por recibir |

`LineaPorRecibirDto` gana, además de `preguntaDeCausa`, tres datos que son nulos si la línea no es de una nota:

| Campo | Qué dice | Para qué |
|---|---|---|
| `facturaConEntradas: boolean \| null` | La factura tiene entradas vigentes (`facturaConEntradasSql`, que no cambia) | Con `false`, la pantalla no ofrece «Devolver mercadería» ni «Rebajar costo», que el servidor ya rechaza |
| `facturaConRepartos: boolean \| null` | Tiene algún reparto vigente | Elegir el texto del flete |
| `facturaPorRecibir: boolean \| null` | Le queda alguna línea marcada con costo por aplicar | Agregar «Si la nota es de la mercadería que falta recibir, recíbala primero.» La pantalla no puede deducirlo: la lista llega filtrada |

- Con una factura del sistema anterior (`documento_afectado_id` nulo) los tres son `false`.
- El aviso del cierre de Inventarios usa la misma consulta, así que también cuenta estas notas.
- **La nota de un flete** rebaja la mercadería que lo recibió desde INV-5e; antes solo se descartaba. Nadie lo corrige a mano
  contra Inventario, porque el mayor dejaría de cuadrar con el kardex.

### Cultivos

- `sql-de-origenes.ts`: `enSaldosInicialesSql` (existe un descarte vigente con `causa = 'saldos_iniciales'`). `lineaAsignableSql` agrega
  `and not` de ella; con eso quedan cubiertos la bandeja, los reportes de líneas sin asignar, los ciclos y la bolsa común.
- `origenes-de-costo.drizzle.ts` la trae como columna para dar su propio motivo, con el código de hoy (`linea_no_asignable`): «La línea no
  se puede asignar: se descartó en «Por recibir» de Inventarios porque ya está en los saldos iniciales, así que su costo ya está contado. Si
  fue un error, devuélvala a esa bandeja y descártela como gasto.»
- El origen se revisa antes que la fecha: se rechaza igual antes y después de cerrar un mes de Inventarios.
- **Sin carreras:** la marca y el descarte se confirman en la misma transacción, y Cultivos los lee en una sola consulta. Devolver a la
  bandeja una línea que Cultivos ya costeó sigue vetado (`avisarPorMarcar`): primero se anula la asignación.
- Con «Es un gasto» y sin causa, la línea se ofrece como hoy.
- Mira la causa, no la fecha: también rechaza una compra posterior descartada con la casilla.

### Código por módulo

Rutas desde `servidor/src/modulos/`.

**Contrato** (`core/contratos/`)

```ts
// libro-de-compras-inventario.contratos.ts
export const CAUSAS_DE_DESCARTE_DE_COMPRA = ['saldos_iniciales', 'gasto'] as const;
export type CausaDeDescarteDeCompra = (typeof CAUSAS_DE_DESCARTE_DE_COMPRA)[number];
// En DatosDeCambioDeMarca, opcionales y sin subir la versión:
causaDelDescarte?: CausaDeDescarteDeCompra | null; // al devolver, la del descarte que se deshace; sin ella, la regla de siempre
estabaEnElPuente?: boolean;                        // solo cuenta al descartar: falso si el costo fue al gasto (H-3); sin dato, verdadero
```

La orden `libro-de-compras.cambiar_marca_de_inventario` (`libro-de-compras.contratos.ts`) gana `causaDelDescarte?`. Si CT-ORI-g ya puso en
el core un tipo con estos valores, se usa ese.

**Inventarios**

| Archivo | Cambio |
|---|---|
| `infraestructura/persistencia/descartes.tablas.ts` | Columna, restricciones (los valores salen de la constante, como `tiposEnSql`), índice y comentarios |
| `configuracion.ts`, `etiquetas-de-configuracion.ts` | Las dos claves nuevas, los tres nombres de la causa y la descripción de `avisar_nota_sin_marca`, que ahora también cubre A-3 |
| `dominio/linea-de-compra.ts` | `esCompraAnterior(linea, fechaDeInicio)`; la usan también `listar-por-recibir.ts` y la lista nueva |
| `dominio/pregunta-de-causa.ts` (nuevo) | `preguntaDeCausa(linea, { fechaDeInicio, meses, haySaldosIniciales })` y `estaFueraDePlazo(fechaEmision, { fechaDeInicio, meses })`, puras. La suma de meses que conserva el día se escribe aquí: `sumarMeses` de `dominio/cierre/meses.ts` lleva al día 1 y la de Libro de compras no se importa |
| `dominio/descarte.ts` | `causaDelDescarte({ linea, fechaDeInicio }, { pedida, propuesta })`, `avisosDelDescarte` y `avisosDeLaDevolucion`, puras: reciben la línea, la causa y lo ya leído (plazo, saldos iniciales y notas de la factura) |
| `dominio/errores-de-recepcion.ts` | `CausaDeDescarteObligatoria` y `CausaDeDescarteNoAplica` (`DatoInvalido`, con `{ campo: 'causa' }`) |
| `aplicacion/puertos/causa-propuesta-del-descarte.ts` y su adaptador | Lee la clave, como `aviso-de-nota-sin-marca`; solo si hace falta. El mismo adaptador da los meses del plazo |
| `aplicacion/puertos/consultas-de-saldos-iniciales.ts` y su Drizzle | `haySaldosIniciales()`, con la consulta de arriba. `DependenciasDeRecepciones` la recibe con `Pick` |
| `aplicacion/puertos/notas-de-la-factura.ts` y su Drizzle (nuevos) | `de(documentoId)`: serie-número, `sinMarca` y `descartada` de cada nota vigente |
| `aplicacion/puertos/repositorio-de-descartes.ts` y su Drizzle | `causa` en `DescarteDeLinea` y en `NuevoDescarte` |
| `aplicacion/puertos/marca-de-inventario-en-el-libro.ts` | `causaDelDescarte?` en `CambioDeMarcaEnElLibro` |
| `casos-uso/recepciones/descartar-linea.ts` | Resuelve la causa, la manda al libro, la guarda y la audita. Devuelve `{ lineaId, causa, avisos }`, con A-1 a A-3. Lee el plazo, los saldos y las notas solo si la causa es `saldos_iniciales` |
| `casos-uso/recepciones/devolver-linea-a-la-bandeja.ts` | Manda y audita la causa del descarte. Devuelve `{ lineaId, avisos }`, con A-4 |
| `casos-uso/recepciones/listar-descartadas.ts`, `puertos/consultas-de-descartadas.ts`, `consultas-de-descartadas.drizzle.ts` | La lista, nuevos |
| `infraestructura/persistencia/sql-de-lineas-de-compra.ts`, `consultas-por-recibir.drizzle.ts`, `dto/por-recibir.dto.ts`, `listar-por-recibir.ts` | H-2, los tres datos de la nota y `preguntaDeCausa` |
| `http/recepciones.*` | `causa` opcional en el cuerpo (`opcionOpcional`), la ruta nueva y `200` al devolver |

**Libro de compras** (`cambiar-marca-de-inventario.ts`)

- Publica si `linea.enPuenteDeInventario !== esInventario` **o** si `causaDelDescarte === 'saldos_iniciales'` (H-3), con
  `estabaEnElPuente: linea.enPuenteDeInventario`.
- `fecha: fechaDeEfectoDe(await reloj.hoy(operador), await empresa.fechaDeInicio(operador))` (H-1). La dependencia nueva es
  `empresa: Pick<DatosDeLaEmpresaParaDocumentos, 'fechaDeInicio'>`, que la composición ya trae. Si CU-5f ya puso `fechaDeEfecto` en el core,
  se usa esa.

**Contabilidad:** `dominio/hechos/reglas/libro-de-compras-marca.ts`, con la tabla de la regla. En `revisor-de-cuentas.ts`, el motivo de
`apertura_por_regularizar_con_saldo` pasa a «Es lo que el contador debe regularizar contra su causa (una compra que ya estaba en los saldos
iniciales, un error del año o de años anteriores, o una condonación).» Vale también para CU-5g. Además, `dependencia-del-origen.ts`,
`plan-de-hecho.ts`, `resolutor-del-origen.ts` y `procesador-de-evento.ts`, para el motivo de A-5.

**Cultivos:** los dos archivos de la sección anterior.

### Textos

Aprobados por el representante (2026-12-23, R-5). Los avisos A-1 a A-5 están en «Avisos».

| Dónde | Texto |
|---|---|
| Aviso del servidor, sin causa o con «Es un gasto» | El de hoy (`AVISO_DE_DESCARTE`) |
| Aviso del servidor, «Ya está en los saldos iniciales» | «La línea dejará de ser inventario en el Libro de compras y no vuelve a ser gasto, porque ya está en los saldos iniciales. Si lleva la contabilidad aquí, su monto queda en «Apertura por regularizar» hasta que su contador lo salde.» |
| Aviso al devolver una factura con esa causa | «Si recibe esta línea, quite la mercadería del saldo inicial: si no, contaría dos veces. El saldo inicial solo se corrige con la carga inicial abierta; si no la va a reabrir, deje la línea descartada.» |
| Aviso al devolver una nota con esa causa | «Si aplica esta nota, revise que el saldo inicial no la traiga ya rebajada: contaría dos veces.» |
| Error, falta la causa | «Elija por qué descarta esta compra anterior al inicio de la empresa.» |
| Error, no lleva causa | «Esta línea no lleva esa causa. En una compra posterior al inicio de la empresa solo se puede indicar que ya estaba en el saldo inicial; una nota sin marca de inventario o una empresa sin fecha de inicio no llevan causa.» |
| Bandeja, línea anterior de una factura | «Si la mercadería ya está en el saldo inicial, descarte esta línea. Si no, recíbala aquí y no la cargue también allá. Si solo una parte está en el saldo inicial, quítela de allá y reciba aquí la línea completa.» |
| Bandeja, línea anterior de una nota | «Si el saldo inicial ya trae rebajada esta nota, descártela. Si no, devuelva la mercadería o rebaje el costo aquí.» |
| Bandeja, nota cuya factura no tiene entradas ni repartos | «La factura de esta nota no tiene mercadería recibida aquí: la nota no se puede aplicar al inventario, solo descartar.» Si es anterior, agrega: «Elija la misma causa que en su factura. Si el saldo inicial no la traía rebajada, corríjalo primero.» Desde INV-5e los textos son otros: «INV-5e programado (2026-12-27)». |
| Bandeja, nota de un flete repartido (`facturaConRepartos`, sin entradas) (ya no sale: INV-5e) | «Esta nota rebaja un flete u otro costo adicional que ya se repartió. Por ahora no se puede restar de la mercadería: al descartarla, rebaja el gasto. Avise a su contador.» Con `facturaPorRecibir`, agrega: «Si la nota es de la mercadería que falta recibir, recíbala primero.» |
| Ventana, compra posterior | «La línea dejará de ser inventario en el Libro de compras y volverá a ser gasto con su concepto. Si en realidad es un bien de uso, la marca de activo fijo no se pone desde aquí: se corrige en el libro (anular y registrar de nuevo, si importa la casilla del SAT-2237).» |
| Ventana, compra anterior | «La línea dejará de ser inventario en el Libro de compras. Vuelve a ser gasto solo si elige «Es un gasto».» |
| Ventana, nota sin marca | El de hoy (`AVISO_DE_DESCARTE_DE_NOTA`) |
| Toda ventana de descarte, al final | «Si se equivoca, búsquela en «Descartadas» y devuélvala a la bandeja.» |
| Opciones de la causa, en una factura | «Ya está en los saldos iniciales», con «Su costo ya está contado y no va al gasto.», y «Es un gasto», con «Vuelve a ser gasto con su concepto. Si la factura es de un año anterior, pregunte a su contador si ese gasto se puede deducir este año.» |
| Las mismas opciones, en una nota | «El saldo inicial ya la trae rebajada.» y «La nota no es de mercadería.» |
| Casilla, en una factura posterior | «La mercadería ya estaba contada en el saldo inicial», con «Márquela solo si la recibió antes de empezar en Arrancar y la contó. Su costo no va al gasto.» |
| Casilla, en una nota posterior | «El saldo inicial ya la trae rebajada», con «Márquela solo si el conteo inicial ya descontaba esta nota.» |
| Enlace, fuera de plazo | «¿Ya estaba en el saldo inicial?» |
| Lista, descarte sin causa | «Sin causa. Para ponerla, devuélvala a la bandeja y descártela otra vez.» |
| Ayuda para el contador, solo con Contabilidad activa | La lista del punto 5 de «Respuesta del representante del usuario (2026-12-23): INV-5d», «Ayuda para el contador», tal cual |

### Pantallas (INV-5dc)

- **`PorRecibir.vue`** abre en «Por recibir». Dos pestañas, «Por recibir» y «Descartadas», con el patrón accesible de
  `PestanasDeLaBandeja.vue`. Lo que hoy está en la página pasa a `ListaPorRecibir.vue`, para no pasar de 120 líneas. Se quita
  `PanelDeDescartadas.vue`.
- **`ListaDeDescartadas.vue`** con `FiltrosDeDescartadas.vue` («Emitidas desde», «Emitidas hasta», «Proveedor» y «Quitar filtros»),
  `TarjetaDeDescartada.vue` y la paginación. `usar-descartadas.ts` la trae al abrir la pestaña y tras descartar o devolver; cambiar un
  filtro vuelve a la página 1; si la página queda vacía, pasa a la última que exista. «Devolver a la bandeja» va con
  `v-permiso="'inventarios.recepciones.descartar'"` y muestra los `avisos` con `avisos.info`.
- **`VentanaDeDescarte.vue`** reemplaza aquí a `VentanaDeMotivo.vue`, que no cambia: la usan otras seis pantallas. Con
  `preguntaDeCausa` `obligatoria` pide la causa, con la de
  `sesion.config('inventarios.recepciones.causa_al_descartar_compra_anterior', 'saldos_iniciales')` ya elegida; con `ninguna`, sin elegir y
  sin dejar enviar. Con `opcional` muestra la casilla **sin marcar**; con `opcional_fuera_de_plazo`, tras el enlace, que la abre también sin
  marcar. Marcada, manda `saldos_iniciales`; sin marcar, no manda causa. Los `avisos` de la respuesta se muestran todos. La lógica va en `edicion-de-descarte.ts`, sin Vue y con pruebas.
- **Ayuda para el contador**, en lista, para leerla en el teléfono: `AyudaDeCompraEnSaldosIniciales.vue` (`<details>`, como
  `AyudaDeObraEnUso.vue`) y la misma ayuda en `AYUDA_DE_ROL` de la pantalla de enlaces. El texto se escribe una sola vez en `core`, porque
  Inventarios y Contabilidad no se importan. `AYUDA_DE_ROL` hoy solo admite un párrafo: gana la forma `{ entrada, puntos }` y
  `TarjetaDeRol.vue` la muestra como lista. Si CT-ORI-g ya la puso, no se repite.
- **Paginación:** `PaginacionDeLista.vue` está copiada en cinco módulos. La de aquí se crea en `core/componentes`, y las copias se cambian
  después, aparte, para no chocar con los pasos en paralelo.
- En el teléfono: una tarjeta por línea, filtros en una columna y el botón de ancho completo.

### Convivencia

| Módulo o caso | Qué pasa |
|---|---|
| **CU-5f y CU-5g** (Cultivos) | Ninguno depende del otro; quien llegue segundo ajusta. La pregunta de «línea apartada en Inventarios» queda solo para el descarte vigente **con causa nula**. La casilla sin marcar también deja causa nula. Con «Es un gasto» sigue la regla de CU-5f; con «Ya está en los saldos iniciales» no hay pregunta, porque la línea no se ofrece |
| **CT-ORI-g y AF-3d** (Activos fijos) | La misma causa, los mismos valores y la misma forma de lista, en sus propias tablas y clave. Una línea no puede ser de activo fijo y de inventario a la vez. Si la causa se acepta también en un bien de una compra posterior se decide en CT-ORI-g |
| **CT-ORI-h** (anular lo que recogió la apertura) | Al anular, las partidas accesorias de la línea ya se deshacen con la compra; por eso el Haber va a donde estaba el costo **al corte de la apertura**. El dato sale del primer cambio de marca con partida propia: `estabaEnElPuente` se conserva en el evento. La tabla corregida está en `diseno-contabilidad.md`, primera respuesta de CT-ORI-d, decisión 3 |
| Contabilidad apagada | La causa se guarda igual. Si se activa después, «Reprocesar» saca la partida |
| Contabilidad que empieza después que la empresa | La apertura trae en la puente lo que seguía por recibir. Lo descartado antes no lleva partida; lo descartado después, sí. Al devolver algo de antes, el Haber va a la transitoria |
| El saldo inicial de Inventarios se carga después de armar la apertura | Ese saldo abona la transitoria y el descarte la carga: se cancelan solos. La transitoria se cancela sola solo si `existencia_inicial` no está enlazada a otra cuenta; si lo está, el contador la salda contra esa cuenta |
| Mes cerrado | Descartar no mueve el kardex: un mes cerrado de Inventarios no lo frena. En Contabilidad, la partida va al primer día abierto, como hoy |
| Falta el enlace de la transitoria | El descarte se guarda; el hecho queda con error (`falta_enlace`) y se reprocesa al enlazarla |
| Compra anulada o eliminada | Anulada: sus partidas se deshacen, sale de la lista y ya no se puede devolver. Eliminada: el descarte se borra con la línea y su rastro queda en la auditoría |
| Libro de compras | Ninguna cifra declarada mira la marca ni la causa: la compra sigue en el libro y en el SAT-2237 como estaba |
| Ganadería | Su lista de líneas para ligar a una compra de ganado no mira la marca ni los descartes. Hoy no lleva partidas. Se revisa cuando las lleve |

Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. Sin crédito fiscal cambia el monto, no la regla.

### RLS, privilegios, permisos, configuración, Excel y auditoría

- **RLS:** la tabla conserva `aislamiento_por_empresa`. Todas las lecturas corren en la unidad de trabajo de la empresa. Sin funciones
  `security definer`.
- **Privilegios:** Inventarios no está en `privilegios-restringidos.ts` y no se agrega: clasificar una tabla obliga a clasificar todas. Lo
  fijo lo cuida el disparador.
- **Permisos:** los de hoy. Ver la lista, `inventarios.recepciones.ver`; descartar y devolver, `inventarios.recepciones.descartar`.
- **Excel:** no lleva (es operación).
- **Auditoría:** las mismas acciones, en `inventarios.recepciones`. `descartar` suma `causa` a `anterior`, y `devolver`, `causaDelDescarte`.
  La entrada `corregir` del libro no cambia.

| Clave | Valores | Predeterminado | Niveles | Pública |
|---|---|---|---|---|
| `inventarios.recepciones.causa_al_descartar_compra_anterior` | `saldos_iniciales` «Ya está en los saldos iniciales», `gasto` «Es un gasto», `ninguna` «Ninguna: obliga a elegir» | `saldos_iniciales` | Cuenta y empresa | Sí: la ventana la trae marcada |
| `inventarios.recepciones.meses_para_preguntar_saldo_inicial` (nueva) | Entero de 0 a 24; con 0 la casilla va siempre tras el enlace | 3 | Cuenta y empresa | No: la bandeja ya responde con el plazo aplicado |
| `inventarios.recepciones.avisar_nota_sin_marca` (ya existe; ahora también A-3) | Sí o no | Sí | Cuenta y empresa | No |

Ninguna es `auditada`: solo proponen o avisan, y cada descarte guarda la causa que quedó. Los 3 meses son criterio de producto, no de ley.
Las cuentas se cambian por su enlace. **Fijo:** que lo ya contado no vaya al gasto, el costo completo, la fecha de efecto, la espera a la compra,
que la casilla venga sin marcar, que la nota de un flete repartido se vea y que todo descarte se pueda devolver.

### Datos existentes

No hay clientes, y la tabla está vacía en la base de desarrollo. En una base con datos, los descartes de compras anteriores salen con
`sinCausa` en la lista y con esta consulta. Su partida ya fue al gasto; se corrigen devolviéndolos y descartándolos otra vez, lo que deja
las partidas y la auditoría completas. Si Cultivos ya costeó la línea, primero se anula esa asignación.

```sql
select d.empresa_id, count(*), sum(l.total - l.iva + l.iva_no_acreditable)
  from inventarios.descartes_de_lineas d
  join libro_de_compras.lineas_de_documento l on l.id = d.linea_de_documento_id
  join libro_de_compras.documentos doc on doc.id = l.documento_id
  join empresas.cargas_iniciales i on i.empresa_id = d.empresa_id
 where d.vigente and d.quito_la_marca and d.causa is null and doc.estado = 'vigente' and doc.fecha_emision < i.fecha_de_inicio
 group by 1;
```

### Pasos (un commit cada uno)

**INV-5d** (`programador-backend`)

1. **Tabla:** la constante del contrato, la columna, las restricciones, el índice y la migración `0037` con su disparador. Pruebas 1 a 3.
2. **Claves y dominio:** configuración, etiquetas, causa, pregunta y plazo, avisos y errores. Pruebas 4, 5 y 41 (unitaria).
3. **Libro de compras y Contabilidad, juntos:** la orden y el evento con la causa, cuándo se publica, la fecha de efecto, la regla y el
   motivo de A-5 en el motor. Pruebas 6, 7 y 45.
4. **Descartar y devolver:** casos de uso, consultas de saldos y de notas, auditoría, avisos y rutas. Pruebas 8 a 24, 39, 40, 42 (lo de la API),
   44 y 46.
5. **Lista de descartadas.** Pruebas 25 a 29.
6. **Bandeja:** notas (H-2) y `preguntaDeCausa`. Pruebas 30, 41 y 42 (por la API).
7. **Cultivos.** Pruebas 31 a 33 y 43.
8. **Documentos:** §5.16, §6.3, §10.2, §10.3, §10.4, §11, §12, `diseno-cultivos.md` §3.4 («Qué líneas del libro se pueden asignar»), las
   filas y la bitácora.

**INV-5dc** (`programador-frontend`), después de INV-5d

1. Servicio, `edicion-de-descarte.ts` y textos. Prueba 34.
2. Ventana de descarte con la causa y la casilla, y tarjeta de la bandeja. Pruebas 35, 36 y 47.
3. Pestaña «Descartadas», con filtros y paginación. Prueba 37.
4. Ayuda para el contador, y revisión en el teléfono. Prueba 38.

### Pruebas

**Escenario base** de las contables: el del ejemplo, con `comprarAntesDelInicio(e, { conNota: true })`. Los saldos se miden en el **mayor**.
«Otro día» se prueba moviendo `creado_en` con `comoPropietario`.

*Tabla y configuración*

1. La base rechaza otra causa y una causa sin `quito_la_marca`; acepta la nula.
2. El disparador rechaza cambiar el motivo, la causa, la línea o la fecha, incluso para completar una causa nula. Devolver sí funciona, y se
   puede volver a descartar con otra causa.
3. Otra empresa de la cuenta y otra cuenta no ven el descarte.
4. La causa que queda, con las cuatro filas de «Quién decide la causa», con causa y sin ella. Emitida el mismo día del inicio no es anterior; sin fecha de inicio,
   tampoco.
5. Las claves: trece variables, tres con nivel cuenta y tres públicas (`configuracion.prueba.ts`); las tres opciones de la causa tienen nombre;
   el plazo rechaza −1, 25 y 1.5.

*Unitarias del libro y de la regla*

6. El cambio de marca publica la causa, `estabaEnElPuente` y la fecha: la de hoy después del inicio, y la de inicio si hoy es anterior. Una
   línea fuera de la puente publica solo con «Ya está en los saldos iniciales».
7. Las siete filas de la regla, en factura y en nota. Un evento sin los datos nuevos da lo de hoy.

*Contabilidad, por la API y con PostgreSQL* (`contabilidad-hechos-inventarios-causa-del-descarte.api.prueba.ts`, nuevo)

| # | Caso | Debe quedar |
|---|---|---|
| 8 | Factura y nota, «Ya está en los saldos iniciales», una por una | Los montos del ejemplo, paso a paso. El gasto no cambia |
| 9 | Factura y nota, «Es un gasto» | Puente 0.00, gasto 1,000.00, otros ingresos −200.00, transitoria 0.00. Cambia con CT-ORI-k: gasto 800.00 y otros ingresos 0.00 |
| 10 | Devolver las dos, tras 8 y tras 9 | Puente 800.00 y las demás en 0.00. Si tras 8 se devuelve solo la factura: puente 1,000.00 y transitoria −200.00, con A-4. A-4 también sale tras 9 |
| 11 | Descartar con una causa, devolver y descartar con la otra | Solo cuenta la última |
| 12 | Pequeño contribuyente, solo la factura | Transitoria 1,120.00; puente y gasto 0.00 |
| 13 | IVA no acreditable con cuenta propia | «Ya está…»: transitoria 1,120.00 en una línea y nada en esa cuenta. «Es un gasto»: gasto 1,000.00 e IVA no acreditable 120.00 |
| 14 | Compra pendiente o con error por falta de un enlace, con cada causa | El descarte espera. Al enlazar y reprocesar, los montos de 8 y 9 |
| 15 | Contabilidad apagada al descartar; se activa y se procesa | Los montos de 8 |
| 16 | Sin enlace de la transitoria | El descarte se guarda y el hecho queda con error; al enlazar y reprocesar, los montos de 8. Reprocesar otra vez no cambia nada |
| 17 | Hoy 28/12/2026; empresa y contabilidad desde el 01/01/2027; factura del 20/12/2026. Se descarta, con cada causa, y se devuelve, todo antes de armar la apertura (H-1) | Partidas del 01/01/2027. Puente 0.00 al descartar y 1,000.00 al devolver. Debe fallar si se quita la fecha de efecto |
| 18 | Empresa desde el 01/01/2026 y contabilidad desde el 01/07/2026. Con «Ya está…», una línea se descarta en junio, antes de armar la apertura, y otra en julio | La de junio: sin partida, y la apertura no la trae; al devolverla en julio, Debe puente y Haber transitoria. La de julio: Debe transitoria y Haber puente |
| 19 | Descartada con «Ya está…» en el ejercicio siguiente | A la transitoria; nada en otros ingresos |
| 20 | Registrada con Inventarios apagado (H-3), del mismo ejercicio | «Ya está…»: transitoria 1,000.00 y gasto 0.00; al devolver, puente 1,000.00 y transitoria 0.00. «Es un gasto»: sin partida |
| 21 | Igual, de un ejercicio anterior y recogida por la apertura | De un ejercicio anterior: Haber otros ingresos. Recogida: `sin_partida` |
| 22 | Anular la compra después de descartarla con cada causa | Todas las cuentas en 0.00 |
| 23 | Los tres valores de la clave, sin mandar la causa; el de la cuenta y el de la empresa, que gana | La de la clave, o `causa_de_descarte_obligatoria` |
| 24 | La tabla de «Quién decide la causa»: compra posterior, nota sin marca y empresa sin fecha de inicio, con cada causa y sin ella; con la clave en `saldos_iniciales` | Compra posterior sin causa, al gasto como hoy; con `saldos_iniciales`, se acepta; con `gasto`, y las otras dos con cualquiera, `causa_de_descarte_no_aplica`. La auditoría guarda la causa en 8 y en 10, y devolver responde `200` con su aviso |

*Lista* (`inventarios-descartadas.api.prueba.ts`, nuevo)

25. Descartada otro día y por otro usuario: sale con su nombre, fecha, motivo y causa, y se puede devolver.
26. Con solo `recepciones.ver` ve la lista y no puede devolver (403); sin él, 403. Sin Libro de compras, el error de hoy.
27. No sale la de un documento anulado, la devuelta, la de otra empresa ni la de otra cuenta.
28. Con 51 descartes, dos del mismo instante: 50 y 1, sin repetir ni saltar, con el total correcto. Filtros por emisión y proveedor, juntos
    y por separado.
29. `proveedores` trae solo los que tienen algo descartado. `sinCausa` sale en un descarte viejo de una compra anterior, y no en los demás.

*Bandeja y Cultivos*

30. La nota marcada sale con su factura descartada, sin marca o del sistema anterior, y (desde INV-5f) también con la factura por recibir. La de un
    flete repartido sale completo y en parte, y también si la factura tiene otra línea por recibir. Con el flete completo, al descartarla la
    puente queda en 0.00. Una factura recibida entera y luego anulada su recepción deja su nota en la bandeja (INV-5f). Los tres datos de la factura son
    correctos en cada caso y nulos en una factura.
31. La línea con «Ya está en los saldos iniciales» no sale en «Por asignar» ni en los reportes, y asignarla da `linea_no_asignable` con su
    motivo, en un ciclo y en la bolsa, antes y después de cerrar un mes de Inventarios.
32. Con «Es un gasto» y sin causa se ofrece y se asigna como hoy.
33. Ya asignada con «Es un gasto»: devolverla a la bandeja se rechaza hasta anular la asignación.

*Cliente*

34. Cuándo se pide la causa, cuál viene marcada con cada valor de la clave, y el texto de cada caso (factura, nota, anterior o no).
35. Con `ninguna` no deja enviar y dice qué falta; el error del servidor marca el campo.
36. Los botones y el texto de la nota según los tres datos de su factura, anterior y posterior.
37. Pestañas con el teclado, filtros que vuelven a la página 1, página que se vacía al devolver, lista vacía, y sin botón si no hay permiso.
38. La ayuda del contador sale solo con Contabilidad activa, en lista.

*De la respuesta del 2026-12-23* (39, 40, 44 a 46 en el archivo de las contables; 41 y 42, en el dominio y en la API de la bandeja)

| # | Caso | Debe quedar |
|---|---|---|
| 39 | Factura del 05/01/2026 con la casilla, y devolverla | Transitoria 1,000.00, puente y gasto 0.00; al devolverla, puente 1,000.00 y las demás en 0.00 |
| 40 | La misma factura descartada con la casilla y su nota marcada del 10/01/2026 (costo 200.00), con la casilla y sin ella | Con ella: transitoria 800.00, puente 0.00 y gasto 0.00. Sin ella: transitoria 1,000.00, puente 0.00 y gasto −200.00 |
| 41 | Plazo de 3 meses, inicio 01/01/2026 | 01/04/2026: `opcional`, sin A-1. 02/04/2026: `opcional_fuera_de_plazo`, con A-1. Con la clave en 0: siempre fuera de plazo, también el 01/01/2026. Inicio 31/01 y 1 mes: el 28/02 entra |
| 42 | Sin saldos iniciales, y con ellos en una bodega que el usuario no ve | Sin ellos: `no_se_ofrece`, y por la API se acepta con A-2. Con ellos: la misma respuesta para quien ve la bodega y para quien no |
| 43 | Compra posterior descartada con la casilla, en Cultivos | `linea_no_asignable`, en un ciclo y en la bolsa |
| 44 | Factura con una nota sin marca, descartada con «Ya está…», con la clave de A-3 encendida y apagada | A-3 solo encendida. No sale con «Es un gasto», ni si la nota se anuló, ni si ya se descartó marcada |
| 45 | La 21, recogida por la apertura | `sin_partida`, y el motivo de A-5 sale en «Hechos sin partida». Compensada por otra causa, sin motivo |
| 46 | Tras descartar con «Ya está…», con un balance inicial sin la mercadería: partida manual, Debe puente de apertura y Haber transitoria | Las dos en 0.00 |

47. *(Cliente)* La casilla viene sin marcar, no sale con `no_se_ofrece` y va tras el enlace fuera de plazo; marcada manda `saldos_iniciales` y sin
    marcar no manda causa.

48. Contabilidad iniciada con fecha atrasada. Su escenario, y los montos de las pruebas 12, 13, 15, 16, 17, 18, 19, 30, 46 y 48, están en
    «Respuesta del representante del usuario (2026-12-23): INV-5d, pruebas que faltan».

**Pruebas existentes por ajustar:** `inventarios-recepciones-libro.api.prueba.ts` (devolver esperaba `204`);
`inventarios-recepciones-tablas.api.prueba.ts` (el motivo en blanco se prueba con un `insert`, porque el `update` ahora choca con
`descartes_de_lineas_columnas_fijas`); `configuracion.prueba.ts` (cuatro pruebas); `cambiar-marca-de-inventario.prueba.ts` y
`pruebas/escenario-de-recepciones.ts` (dependencias nuevas).

### Desviaciones

1. **Clave en los niveles cuenta y empresa.** §10.4 y la regla general dicen empresa e instalación. Lo fijó el representante, y ya hay un
   precedente (`inventarios.recepciones.avisar_nota_sin_marca`).
2. **«Inventarios no cambia» (primera respuesta, decisión 2):** no se cumple en H-1. Se corrige aquí, con la regla de la decisión 4 de la
   segunda.
3. **H-2 y H-3** no estaban en la fila. Entran porque sin ellas la puente no llega a cero o el costo cuenta dos veces, que es lo que pide
   probar.
4. **Precisiones del arquitecto a la respuesta del 2026-12-23**, sin cambiar lo que decide:
   - `facturaPorRecibir` se agrega a `facturaConRepartos`: sin él, la pantalla no sabe cuándo mostrar «recíbala primero».
   - El texto del flete sale solo si la factura **no** tiene entradas. Si las tiene, la nota se puede devolver o rebajar.
   - Con el plazo en 0, A-1 omite «, más de N meses después del inicio de la empresa (dd/mm/aaaa)» y sigue en «Confirme…»; con 1, dice «más de 1
     mes». En una nota empieza con «La nota de crédito es del…» y dice «Confirme que el saldo inicial ya la traía rebajada».

### Fuera de este paso

- **INV-5e:** hecho (2026-12-27). Ver «INV-5e programado (2026-12-27)».
- **INV-5f:** descartar el resto de una línea recibida o repartida en parte. Hoy se rechaza (`LineaConRecepciones`).
- **CT-ORI-k** y **«Cuenta de apertura»** de Cuentas por pagar: punto 7 de la respuesta. Ninguno de los cuatro frena INV-5d.
- Que el descarte **sin** causa también espere a la compra (fila 1 de la regla). Hoy no espera; con el reproceso la puente termina bien.
- Ganadería y la unificación de las copias de `PaginacionDeLista.vue`.

### Por confirmar

Nada frena este paso. C-1 a C-6 y R-1 a R-6 quedaron respondidas el 2026-12-23:

| # | Tema | Respuesta |
|---|---|---|
| C-1 | La regla, la transitoria por el costo completo y la nota al revés | Correcta; se agregan A-5 y el paso CT-ORI-k |
| C-2 | Sacar del gasto la línea registrada con Inventarios apagado (H-3) | Correcto |
| C-3 | Fecha de inicio para lo descartado o devuelto antes (H-1) | Correcto; el descarte conserva su día real |
| C-4 | Nota sin marca, sin preguntar la causa | Correcto, con A-3 |
| C-5 | Nota posterior sobre mercadería del saldo inicial | Descartarla basta solo mientras no haya clientes con Inventarios: INV-5e |
| C-6 | Cómo se salda la transitoria | El motivo del cierre y la puente de apertura, correctos. «Lo usual es contra Proveedores» era incorrecto: ayuda nueva |
| R-1 a R-6 | Producto | Sí a todas; R-4 ampliada con la nota del flete (H-2) y R-5 con los textos de arriba |

Pendiente que no frena: `contador-guatemala` coteja las leyes citadas con su texto oficial; mientras tanto no se citan en pantalla.

### Respuesta del representante del usuario (2026-12-23): INV-5d

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de los dictámenes de `contador-guatemala` (dos) y `arquitecto-de-datos`, de la validación del diseño y de leer el diseño y el código; no se corrieron pruebas. Precisa la decisión 3 de la segunda respuesta de CT-ORI-d (2026-12-22), que era del representante.

«La puente» es `puente_compras_de_inventario` y «la transitoria», `apertura_por_regularizar`.

**Cuándo se programa.** Ya. La validación que el diseño pedía a `contador-guatemala` queda cumplida con sus dictámenes. INV-5d e INV-5dc salen juntos a producción: hasta INV-5dc, la ventana de hoy dice que la línea vuelve al gasto aunque el servidor ya la mande a la transitoria.

**Resumen de los dictámenes**
- **`contador-guatemala`: correcto con ajustes; nada frena programar.** C-1, C-2 y C-3, sí. C-4, sí, con un aviso. C-5, solo mientras no haya clientes con Inventarios. C-6: el motivo del cierre y la puente de apertura son correctos; saldar contra Proveedores como «lo usual» es incorrecto. Después agregó la nota de un flete repartido, el aviso de la nota que queda descartada y el título del caso de «Convivencia». Calculó los montos a mano.
- **`arquitecto-de-datos`: se puede programar, con seis ajustes.** Ninguno agrega una migración a la prevista. La columna `causa` queda con sus dos valores fijos.
- **Validación del diseño: unir.** Las siete filas de la regla, las cuentas y las fechas son correctas.

**Dónde no coinciden**

| Punto | Posturas | Queda | Por qué |
|---|---|---|---|
| Nota de un flete repartido en parte | Arquitecto y validación: no sale. Contador: sale | **Sale** | Lo repartido no se puede descartar; la nota seguiría oculta y la puente con saldo |
| Aviso al devolver la factura con su nota descartada | Arquitecto: solo con «Ya está en los saldos iniciales». Contador: con cualquier causa | **Cualquier causa** | Con «Es un gasto» el costo también queda más alto |
| Causa en compras posteriores, sin saldo inicial cargado | Representante, en su dictamen: rechazar. Arquitecto: no rechazar | **Avisar** | El saldo puede cargarse después del descarte |
| Plazo para ofrecer esa causa | Representante, en su dictamen: rechazar al vencer. CU-5g: avisar | **Avisar**, como CU-5g | Con la carga cerrada, un rechazo obligaría a contar dos veces el costo |
| Texto para saldar la transitoria | Validación: contra la cuenta donde quedó la deuda. Contador: en Cuentas por pagar | **El del contador** | Una partida manual descuadra el mayor con Cuentas por pagar |

**1. Preguntas del diseño**

| # | Decisión | Por qué |
|---|---|---|
| R-1 | **Sí.** Sin causa se usa la de la clave; con `ninguna`, se rechaza | La clave vale igual en la pantalla y en la API |
| R-2 | **Sí.** Los descartes viejos se devuelven y se descartan otra vez, sin relleno | No se cambian registros ya hechos ni se inventa una respuesta |
| R-3 | **Sí.** El filtro es por emisión; el orden, por lo descartado más reciente | Es la fecha de la factura que se tiene en la mano |
| R-4 | **Sí**, ampliada en el punto 2 | Sin eso la puente no llega a cero |
| R-5 | **Sí**, con los textos del punto 5 | Lo pide el contador |
| R-6 | **Sí.** Si cambia la fecha de inicio, los descartes no se tocan | Un cambio de configuración no mueve partidas ya hechas |

**2. H-2: notas de crédito en la bandeja (paso 6, sin migración).** Una nota **marcada** cuya factura no tiene entradas sale, solo para descartarla, si se cumple cualquiera de estas dos:
- su factura tiene algún reparto vigente como costo adicional;
- a su factura no le queda ninguna línea marcada con costo por aplicar (costo mayor que lo aplicado).

Para programarlo:
- `costoDeLineaSql` y `recibidoSql` reciben el alias de la tabla. Dentro del `not exists` deben mirar la línea de la **factura**; tal como están compararían la nota consigo misma.
- `facturaConEntradas` no cambia. `LineaPorRecibirDto` gana `facturaConRepartos: boolean | null` (nulo si no es una nota), para elegir el texto. `arquitecto-de-datos` puede cambiarle la forma.
- Descartar la nota de un flete es provisional: rebaja el gasto y no el inventario. Lo correcto llega con INV-5e. Nadie lo corrige a mano contra Inventario, porque el mayor dejaría de cuadrar con el kardex.

**3. Mercadería ya contada con factura posterior al inicio.** Decide si el bien estaba en el saldo inicial, no la fecha de la factura. Ejemplo: entrega el 28/12, contada, y factura del 05/01. Esta tabla reemplaza la de «Quién decide la causa»:

| Línea | Sin causa en la petición | Con causa |
|---|---|---|
| Marcada, de una compra anterior | La de la clave; con `ninguna`, 400 `causa_de_descarte_obligatoria` | La que llega |
| Marcada, de una compra que no es anterior | **Nula, sin usar la clave:** al gasto, como hoy | `saldos_iniciales`: se acepta, filas 3, 4 y 7 de la regla. `gasto`: 400 `causa_de_descarte_no_aplica`, porque es lo mismo que no marcar la casilla |
| Cualquiera, en una empresa sin fecha de inicio | Nula | 400 `causa_de_descarte_no_aplica` |
| Nota sin marca | Nula | 400 `causa_de_descarte_no_aplica` |

- **En la pantalla:** una casilla **sin marcar**. Se ve si la empresa tiene saldos iniciales de inventario y la compra se emitió dentro del plazo de la clave nueva, contado desde el inicio de la empresa (el último día cuenta). Pasado el plazo queda tras el enlace «¿Ya estaba en el saldo inicial?». Sin saldos iniciales no se ofrece.
- **El servidor no rechaza** por el plazo ni por falta de saldo inicial: avisa.
- La bandeja dice, por línea, si la causa es obligatoria, opcional, opcional fuera de plazo o no se ofrece. La pantalla no calcula el plazo.
- **Si hay saldos iniciales** se pregunta a `inventarios.movimientos` (`vigente and fecha_de_capa is not null`), nunca a `inventarios.documentos`: esa tabla se limita por bodega y daría un «no» falso.
- La nota marcada posterior al inicio sigue la misma regla, si el saldo inicial ya la traía rebajada.
- `sinCausa` sigue marcando solo compras anteriores. Cultivos rechaza la línea por su causa, sea cual sea la fecha.
- Si solo una parte estaba contada, no se usa la casilla: se quita del saldo inicial y se recibe aquí la línea completa.
- **Activos fijos:** puede pasar lo mismo con un bien. Se decide en CT-ORI-g, con `contador-guatemala` y `arquitecto-de-datos`.

**4. Avisos que entran en INV-5d.** Ninguno impide guardar.

| Cuándo | Texto | ¿Se apaga? |
|---|---|---|
| Se descarta con «Ya está en los saldos iniciales» una factura con una nota vigente sin marca | «Esta factura tiene la nota de crédito S-N sin marca de inventario: rebajó el gasto y no el inventario. Avise a su contador para que pase ese monto a «Apertura por regularizar».» | Sí, con `inventarios.recepciones.avisar_nota_sin_marca` |
| Se devuelve una factura con una nota vigente cuyo descarte vigente le quitó la marca, con cualquier causa | «Esta factura tiene la nota de crédito S-N descartada. Devuélvala también a la bandeja: si no, la mercadería quedaría con un costo mayor al real.» | No |
| Casilla marcada fuera del plazo | «La compra es del dd/mm/aaaa, más de N meses después del inicio de la empresa (dd/mm/aaaa). Confirme que ya estaba en el saldo inicial; si no, devuélvala a la bandeja y descártela sin marcar la casilla.» | No; el plazo se cambia con su clave |
| Causa `saldos_iniciales` en una compra posterior, sin saldos iniciales cargados | «La empresa no tiene saldos iniciales de inventario. Cargue ese saldo o devuelva la línea a la bandeja: si no, su costo no quedaría contado en ningún lado.» | No |
| «Hechos sin partida», fila 4 recogida por la apertura | «La apertura ya trae esta compra y su mercadería también está en los saldos iniciales: revise que su partida de apertura no la tenga además como gasto.» | No |

- **El último, sin migración:** se guarda en `contabilidad.hechos.error_detalle`, no en `aviso_codigo`. Pide un motivo opcional en `PartidaPlanificada` y pasarlo en `procesador-de-evento.ts` (paso 3 de INV-5d, con su prueba). CU-5g necesita lo mismo: quien llegue segundo lo reutiliza.

**5. Textos (R-5).** Los marcados «propuesto» quedan aprobados, salvo estos:

| Dónde | Texto |
|---|---|
| Aviso al devolver una factura con «Ya está en los saldos iniciales» | «Si recibe esta línea, quite la mercadería del saldo inicial: si no, contaría dos veces. El saldo inicial solo se corrige con la carga inicial abierta; si no la va a reabrir, deje la línea descartada.» |
| Error `causa_de_descarte_no_aplica` | «Esta línea no lleva esa causa. En una compra posterior al inicio de la empresa solo se puede indicar que ya estaba en el saldo inicial; una nota sin marca de inventario o una empresa sin fecha de inicio no llevan causa.» |
| Explicación de «Es un gasto», en una factura | «Vuelve a ser gasto con su concepto. Si la factura es de un año anterior, pregunte a su contador si ese gasto se puede deducir este año.» |
| Casilla, en una factura | «La mercadería ya estaba contada en el saldo inicial», con «Márquela solo si la recibió antes de empezar en Arrancar y la contó. Su costo no va al gasto.» |
| Casilla, en una nota | «El saldo inicial ya la trae rebajada», con «Márquela solo si el conteo inicial ya descontaba esta nota.» |
| Bandeja, factura anterior: se agrega | «Si solo una parte está en el saldo inicial, quítela de allá y reciba aquí la línea completa.» |
| Bandeja, nota cuya factura no tiene entradas ni repartos | «La factura de esta nota no tiene mercadería recibida aquí: la nota no se puede aplicar al inventario, solo descartar.» Si es anterior, agrega: «Elija la misma causa que en su factura. Si el saldo inicial no la traía rebajada, corríjalo primero.» |
| Bandeja, nota posterior al inicio cuya factura no se recibió aquí: se agregaba (ya no sale: INV-5e) | «Si devolvió mercadería, sáquela con una salida por consumo con el mismo concepto; no la registre como faltante.» |
| Bandeja, nota de un flete repartido (`facturaConRepartos`) (ya no sale: INV-5e) | «Esta nota rebaja un flete u otro costo adicional que ya se repartió. Por ahora no se puede restar de la mercadería: al descartarla, rebaja el gasto. Avise a su contador.» Si la factura tiene otra mercadería por recibir, agrega: «Si la nota es de la mercadería que falta recibir, recíbala primero.» |

*Ayuda para el contador* (INV-5dc, `AYUDA_DE_ROL` y CT-ORI-g). Va en lista, para leerla en el teléfono. Reemplaza la de la decisión 3 del 2026-12-22:

> Queda en «Apertura por regularizar» hasta que su contador lo salde. La cuenta depende de lo que traía el balance inicial:
> - **La mercadería y una provisión:** contra la provisión.
> - **La mercadería, sin deuda ni provisión:** contra «Ajustes de ejercicios anteriores», o contra el costo de ventas si la compra es de este ejercicio.
> - **Ni la mercadería:** contra la puente de apertura.
> - **La mercadería y también la deuda:** corrija la deuda en Cuentas por pagar, no con una partida manual contra Proveedores. Con la carga inicial abierta, corrija el saldo inicial del proveedor; si ya se cerró, use la forma de pago «Cuenta de apertura».
> - **Toda la factura, con su IVA, ya estaba en el libro de compras anterior:** no la descarte; quítela del Libro de compras.

- El punto 6 de la respuesta de CU-5g detalla lo mismo para Cultivos (el orden y el IVA que sobra) y sigue valiendo ahí.
- **Motivo del cierre:** vale el de este diseño, que el contador confirmó, también para CU-5g.
- **«Convivencia»:** «Contabilidad que empieza antes que la empresa» pasa a «El saldo inicial de Inventarios se carga después de armar la apertura». Se agrega: «La transitoria se cancela sola solo si `existencia_inicial` no está enlazada a otra cuenta; si lo está, el contador la salda contra esa cuenta.»

**6. Predeterminado, configurable y fijo**

| Clave | Predeterminado | Valores | Niveles |
|---|---|---|---|
| `inventarios.recepciones.causa_al_descartar_compra_anterior` | `saldos_iniciales` | `saldos_iniciales`, `gasto`, `ninguna` | Cuenta y empresa |
| `inventarios.recepciones.meses_para_preguntar_saldo_inicial` (nueva, no pública) | **3** | 0 a 24; con 0 la casilla va siempre tras el enlace | Cuenta y empresa |
| `inventarios.recepciones.avisar_nota_sin_marca` (ya existe) | Encendido | Sí o no | Cuenta y empresa |

- Los 3 meses son criterio de producto, no de ley: el mismo plazo que en CU-5g.
- **Configurable además:** las cuentas, por su enlace.
- **Fijo:** que lo ya contado no vaya al gasto, el costo completo, la fecha de efecto, la espera a la compra, que la casilla venga sin marcar, que la nota de un flete repartido se vea y que todo descarte se pueda devolver. No lo impone una ley: es consistencia contable. Si se pudiera elegir, el costo contaría dos veces o la puente no llegaría a cero.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención.

**7. Pasos nuevos.** Ninguno frena INV-5d. Los diseña `arquitecto-de-datos` y los valida `contador-guatemala`.

| Paso | Qué hace | Plazo |
|---|---|---|
| **INV-5e** (`diseno-inventarios.md`) | Aplica una nota de crédito a mercadería del saldo inicial, como devolución o como rebaja: factura del sistema anterior, factura descartada con «Ya está en los saldos iniciales» y nota sin marca. También la nota de un flete u otro costo adicional, entre las mismas entradas que lo recibieron. Usa la absorción de §7.5 y lleva su propio movimiento: no modifica el saldo inicial | Antes del primer cliente que use Inventarios |
| **INV-5f** (`diseno-inventarios.md`) | Descarta el resto de una línea recibida o repartida en parte, que hoy se rechaza (`LineaConRecepciones`) y deja saldo en la puente. Va aparte porque pide un monto en el descarte y cambia el cálculo de lo pendiente | El mismo |
| **CT-ORI-k** (`diseno-contabilidad.md`) | La nota de una compra anterior que está en el Libro rebaja el gasto, y no va a otros ingresos, si el ejercicio de la factura no está cerrado (E-2). Compara la fecha de efecto de la factura; si es del sistema anterior, su emisión; se compara el **año** con el del inicio contable (ya hecho en INV-5d). Vale para toda nota. La prueba 9 cambia ahí: gasto 800.00 y otros ingresos 0.00. Falta un dato en el evento (ver «Respuesta del representante del usuario (2026-12-23): INV-5d, nota de una factura del sistema anterior del mismo año», punto 4) | Antes del primer cliente en producción |
| **Cuentas por pagar** (el coordinador le pone clave) | «Cuenta de apertura» acepta una factura del Libro emitida antes del inicio y ya pagada, siempre contra la transitoria, con su permiso y su motivo de hoy | Antes del primer cliente con historia |

- **Aviso de «Cuenta de apertura»:** «Use esta forma solo si el documento ya se había pagado antes de la fecha de inicio o si su deuda está dos veces.» Lo cambia el primero que llegue, CU-5gc o el paso de Cuentas por pagar, en el servidor y en el cliente. Es el texto del contador y reemplaza el de CU-5g.

**8. CT-ORI-h: corregir su tabla antes de diseñarlo.** Al anular una compra se deshacen también sus partidas accesorias. Por eso el Haber va a donde estaba el costo **al corte de la apertura**:

| El costo, al corte | Después, con partida propia | Haber al anular |
|---|---|---|
| En la puente | Nada, o se descartó | Puente |
| Fuera de la puente | Nada | Transitoria |
| Fuera de la puente | Se devolvió a la bandeja | Transitoria |

- El dato sale del primer cambio de marca con partida propia: si fue hacia la puente, al corte estaba fuera; si salió de ella, estaba dentro; sin ninguno, vale como está hoy. `estabaEnElPuente` se conserva en el evento.
- **Confirmado (2026-12-23):** en la tercera fila la puente queda en 0.00 y la transitoria con saldo, que salda el contador. *Antes:* `contador-guatemala` revisa la tercera fila y sus montos. El arquitecto dice que las dos cuentas quedan en 0.00; según la regla de hoy de CT-ORI-h, la transitoria puede quedar con saldo para que el contador la salde. No frena INV-5d.

**9. Pruebas que se agregan o cambian**
- **5:** trece variables, tres con nivel cuenta; siguen tres públicas.
- **10:** devolver solo la factura deja la puente en 1,000.00 y la transitoria en −200.00, con el aviso. También sale si la nota se descartó con «Es un gasto».
- **24:** con la tabla del punto 3. Con la clave en `saldos_iniciales`, una compra posterior sin causa va al gasto.
- **30:** la nota de un flete repartido completo y en parte sale en la bandeja; con otra línea por recibir en la factura, también. Con el flete completo, al descartarla la puente queda en 0.00. La nota marcada de una factura todavía por recibir sale desde INV-5f.
- **Nuevas:**
  - Factura del 05/01 con la casilla: transitoria 1,000.00, puente y gasto en 0.00. Al devolverla, todo vuelve a la puente.
  - Nota marcada posterior al inicio, con la casilla y sin ella.
  - Plazo: el último día se ofrece sin aviso; el siguiente va tras el enlace y avisa; con la clave en 0, siempre tras el enlace.
  - Sin saldos iniciales: no se ofrece; por la API se acepta con aviso. Quien no ve la bodega del saldo obtiene la misma respuesta que quien la ve.
  - Cultivos rechaza una compra posterior descartada con esa causa.
  - Aviso de la nota sin marca, con su clave encendida y apagada.
  - Fila 4 recogida por la apertura: el motivo sale en «Hechos sin partida».
  - Saldar contra la puente de apertura deja las dos cuentas en 0.00.

**10. Al anotar y al unir**
- **Migración:** el número lo da el orden de unión; VCJ-4j y AUD-1 también usan `0035`. La rama que llegue después la vuelve a generar con `bd:generar`, con su `meta`, y agrega otra vez a mano el disparador `descartes_de_lineas_fijos`.
- **Este diseño:** filas INV-5e e INV-5f en §16; «Quién decide la causa», H-2, «Textos», «Convivencia», «Fuera de este paso» y «Por confirmar» remiten a esta respuesta.
- **`diseno-contabilidad.md`:** enlace desde la decisión 3 del 2026-12-22 (la ayuda y «en las demás líneas la ventana no la pide»), la tabla de CT-ORI-h y la fila CT-ORI-k. CT-ORI-i y CT-ORI-j ya son otros pasos.
- **`docs/PLAN.md`:** bitácora. **`docs/DONDE-QUEDAMOS.md`:** los cuatro pasos nuevos, con su plazo.
- **CU-5f y CU-5g:** la pregunta de «línea apartada» queda solo para el descarte con causa nula, como ya decía el diseño.
- **Pendiente que no frena:** cotejar las leyes citadas con su texto oficial. Mientras tanto no se citan en pantalla.

**Por qué.** Se sigue al especialista de cada materia. Es lo conservador con el impuesto (no deducir dos veces), no toca registros ya hechos, avisa en vez de bloquear donde el error se ve en cada cierre, y deja en la transitoria lo que solo el contador puede clasificar (P-2 = a del dueño, 2026-11-29).

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

### Respuesta del representante del usuario (2026-12-23): INV-5d, pruebas que faltan

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Completa la respuesta anterior de INV-5d, sin cambiar su regla, sus textos ni sus claves. Sale de la revisión del paso, del dictamen de `contador-guatemala` y de leer el diseño, las pruebas y parte del código; no se ejecutaron pruebas.

«La puente» es `puente_compras_de_inventario` y «la transitoria», `apertura_por_regularizar`. Saldo deudor positivo, acreedor con signo menos.

| Asunto | Decisión | Dónde |
|---|---|---|
| Estado de la fila INV-5d | **«Programado; faltan pruebas»**, no «hecho» | §16 |
| Hallazgo 1 (medio). Montos en el mayor | Pruebas 12, 13, 15, 16 y 18 **obligatorias**, más la 19, la 46 y la 48 (nueva) | INV-5d, antes de unir |
| Hallazgo 2 (medio). Cultivos | Se confirma la regla. Pruebas 31 y 32 completas | INV-5d, antes de unir |
| Hallazgo 3 (medio). Casilla y plazo con saldos iniciales reales | Se confirma la regla. Pruebas 41 y 42 por la API | INV-5d, antes de unir |
| Hallazgo 4 (medio). Notas de crédito (H-2) | Prueba 30 completa, con la puente en 0.00 medida en el mayor | INV-5d, antes de unir |
| Huecos que la revisión no menciona | Prueba 17 con las dos causas; prueba 44 también con la clave apagada | INV-5d, antes de unir |

**Cuándo se une.** Con estas pruebas en verde y esta respuesta anotada. INV-5dc espera, porque salen juntos. No hace falta otra validación del contador: queda cumplida con su dictamen.

**Resumen del dictamen**
- **`contador-guatemala`: regla contable correcta, sin cambios; paso correcto con ajustes.** No deja preguntas. Da los montos de abajo, calculados a mano, y recomienda no dar la fila por hecha hasta medirlos en el mayor. Agrega las pruebas 19 y 46, que la revisión no menciona, y el caso de la contabilidad iniciada con fecha atrasada.
- **Fuentes que no pudo cotejar con el texto oficial:** el artículo vigente sobre las facturas de pequeño contribuyente y el párr. 13.6 de la NIIF para las PYMES. Siguen sin citarse en pantalla.

**1. Contabilidad, por la API y con PostgreSQL.** Factura del 20/12/2025 por Q1,120.00 (costo 1,000.00, IVA 120.00).

*12 y 13. Sin crédito fiscal, solo la factura*

| Caso | Causa | Puente | Transitoria | Gasto | IVA no acreditable | IVA crédito | Proveedores |
|---|---|---|---|---|---|---|---|
| 12. Pequeño contribuyente, sin cuenta propia | Ya está en los saldos iniciales | 0.00 | 1,120.00 | 0.00 | no hay | 0.00 | −1,120.00 |
| 12 | Es un gasto | 0.00 | 0.00 | 1,120.00 | no hay | 0.00 | −1,120.00 |
| 13. IVA no acreditable, con cuenta propia | Ya está en los saldos iniciales | 0.00 | 1,120.00, en **una** línea | 0.00 | 0.00 | 0.00 | −1,120.00 |
| 13 | Es un gasto | 0.00 | 0.00 | 1,000.00 | 120.00 | 0.00 | −1,120.00 |

Al devolver, en los cuatro: puente 1,120.00 y las demás cuentas de costo en 0.00.

*15, 16, 19 y 46*

| # | Caso | Debe quedar |
|---|---|---|
| 15 | Factura y su nota de Q224.00, con «Ya está…» y Contabilidad apagada; se activa y se procesa | Puente 0.00, transitoria 800.00, gasto y otros ingresos 0.00, IVA crédito 96.00, proveedores −896.00 |
| 16 | Lo mismo, sin el enlace de la transitoria | **Antes de enlazar:** los descartes se guardan, los dos hechos quedan con error, puente 800.00, transitoria y gasto 0.00. **El costo nunca se va al gasto por faltar el enlace.** **Después de enlazar y reprocesar:** los montos de la 15. Reprocesar otra vez no cambia nada |
| 19 | Factura descartada con «Ya está…» en el ejercicio siguiente | Puente 0.00, transitoria 1,000.00 y nada en otros ingresos |
| 46 | Tras descartar con «Ya está…», partida manual: Debe `puente_de_apertura`, Haber transitoria | Las dos en 0.00, también si son cuentas distintas |

*18. Empresa desde el 01/01/2026 y contabilidad desde el 01/07/2026.* La factura A se descarta en junio; B se descarta en julio. Las dos con «Ya está…».

| Momento | Cambio en la puente | Cambio en la transitoria | Puente acumulada |
|---|---|---|---|
| Se arma la apertura (trae solo B) | +1,000.00 | 0.00 | 1,000.00 |
| Se devuelve A en julio | +1,000.00 | **−1,000.00** | 2,000.00 |
| Se descarta B en julio | −1,000.00 | **+1,000.00** | 1,000.00 (es A, por recibir) |

- **Se mide cada paso por separado.** Al final la transitoria queda en 0.00 y un signo invertido en los dos pasos no se notaría.
- **El descarte de A lleva una fecha anterior al inicio contable.** Se mueve el reloj de la prueba, como en las de la apertura al corte.
- **`puente_de_apertura` va enlazada a una cuenta distinta de la transitoria.** `contabilidad-hechos-inventarios-puente-posterior.api.prueba.ts` usa la misma para las dos; no se copia ese enlace.

*48 (nueva). Contabilidad iniciada con fecha atrasada.* Empresa desde el 01/01/2026 y contabilidad desde el 01/07/2026, pero la línea se descarta con «Ya está…» en diciembre, antes de armar la apertura:
- La apertura **sí** trae la línea: puente 1,000.00 al 30/06.
- El descarte lleva su partida de diciembre. Queda puente 0.00 y transitoria 1,000.00. No se cuenta dos veces.
- Es un caso común: el contador externo suele empezar los libros con fecha atrasada.

*17. Con las dos causas.* Hoy solo se prueba «Ya está en los saldos iniciales». Con «Es un gasto»: puente 0.00 y gasto 1,000.00 al descartar; puente 1,000.00 y gasto 0.00 al devolver. Todo con fecha del inicio.

*44. Aviso A-3 también con la clave apagada.* Con `inventarios.recepciones.avisar_nota_sin_marca` apagada no sale. Tampoco sale con «Es un gasto», si la nota se anuló o si ya se descartó marcada.

**2. Cultivos (31 y 32).** Se confirma la regla: lo que ya está en los saldos iniciales se rechaza siempre. Cerrar un mes no cambia que ese costo ya esté contado.
- **31:** `linea_no_asignable`, con su motivo, en un ciclo y en la bolsa común, **antes y después** de cerrar un mes de Inventarios. No sale en «Por asignar» ni en los reportes que listan líneas sin asignar (costos y rentabilidad): sería un pendiente que nadie puede resolver. Con una compra anterior y con una posterior.
- **32:** con «Es un gasto» y **sin causa** se sigue ofreciendo y asignando, porque su costo está en el gasto.

**3. Casilla, plazo y saldos iniciales (41 y 42), por la API.** Cuenta si la **empresa** tiene un saldo inicial vigente, no si el usuario ve la bodega.

| Situación | `preguntaDeCausa` | Aviso al descartar con la casilla |
|---|---|---|
| Saldo inicial en una bodega que el usuario no ve | La misma que para quien la ve | Sin A-2: sería falso |
| Sin saldo inicial, o el único se anuló | `no_se_ofrece`; por la API se acepta | A-2 |
| Inicio 01/01/2026, 3 meses, compra del 01/04/2026 | `opcional` | Sin A-1 |
| Compra del 02/04/2026 | `opcional_fuera_de_plazo` | A-1 |
| Clave en 0, cualquier compra posterior | `opcional_fuera_de_plazo` | A-1 |

- El saldo inicial se carga por la API, no con un doble. Sin eso, una consulta que respondiera siempre «no» dejaría las pruebas en verde y la casilla no saldría nunca.
- El plazo se prueba con la clave en la cuenta y en la empresa; gana la de la empresa.

**4. Notas de crédito y puente en cero (30).** Montos sin IVA, medidos en el mayor:

| Caso | Antes de descartar la nota | Al descartarla |
|---|---|---|
| Flete de 200.00 repartido **completo**, nota de 100.00, mismo ejercicio, sin causa | Puente −100.00 | Puente **0.00**, gasto −100.00 |
| Nota de 100.00 de 2026 sobre una factura de 2025 del sistema anterior, sin causa | Puente −100.00 | Puente **0.00**, otros ingresos −100.00 |
| La misma nota, con la casilla | Puente −100.00 | Puente **0.00**, transitoria −100.00 |
| Nota de una factura del sistema anterior del **mismo** ejercicio, sin causa | Puente −100.00 | Puente **0.00**, gasto −100.00 (confirmado por `contador-guatemala`, 2026-12-23) |

- **La factura del flete lleva solo esa línea.** Con otra línea por recibir, la puente conserva el costo de esa otra, y es correcto.
- **Con el reparto parcial no se exige cero:** repartidos 50.00 de 200.00 y descartada la nota, quedan 150.00 por repartir. Descartar ese resto es INV-5f. La prueba de hoy, que solo reparte en parte, cambia su nombre.
- **Factura del sistema anterior** (`documento_afectado_id` nulo): la nota sale en la bandeja, con `facturaConEntradas`, `facturaConRepartos` y `facturaPorRecibir` en `false`.
- **Recepción anulada:** la nota sigue en la bandeja (desde INV-5f), porque la compra está otra vez por recibir. Con factura de 1,000.00 y nota de 200.00, la puente vuelve a 800.00.
- **Provisional:** llevar al gasto la nota de un flete repartido. Lo correcto es rebajar el costo de la mercadería, y lo resuelve **INV-5e**, que sigue siendo obligatorio antes del primer cliente que use Inventarios.

**5. Cómo se trabajan**
- Van en el mismo paso, sin migración, permisos ni pantallas nuevas. Las escribe `programador-backend` o `pruebas-qa`.
- **Si una cifra no sale, no se ajusta la prueba:** se corrige el código. Si la duda es del monto, se consulta a `contador-guatemala`.

**6. Predeterminado, configurable y fijo.** No hay claves nuevas.

| Clave o dato | Predeterminado | Se elige en |
|---|---|---|
| `inventarios.recepciones.causa_al_descartar_compra_anterior` | `saldos_iniciales` | Cuenta y empresa |
| `inventarios.recepciones.meses_para_preguntar_saldo_inicial` | 3 (de 0 a 24) | Cuenta y empresa |
| `inventarios.recepciones.avisar_nota_sin_marca` | Encendido | Cuenta y empresa |
| Cuentas, incluida la del IVA no acreditable | Sin cuenta propia, ese IVA sigue al gasto | Enlaces de Contabilidad |

- Los 3 meses son criterio de producto; ninguna ley fija ese plazo.
- **Fijo:** lo ya contado no va al gasto ni a un cultivo; la transitoria recibe el costo completo; sin su enlace, el hecho espera con error; y la respuesta no depende de la bodega que ve el usuario. Si se pudiera elegir, el costo contaría dos veces o la puente no llegaría a cero.
- Nada depende del rubro ni del régimen: sin crédito fiscal cambia el monto, no la regla.

**7. Al anotar**
- **Fila INV-5d (§16):** «**hecho** (2026-12-23; servidor, migración `0037`…» pasa a «**programado; faltan pruebas** (2026-12-23; servidor, migración `0037`; no se une hasta cumplir «Respuesta del representante del usuario (2026-12-23): INV-5d, pruebas que faltan»…». Vuelve a «hecho» cuando estén en verde.
- **Fila INV-5dc:** agrega que espera a INV-5d.
- **«Pruebas»:** se agregan la 48 y los montos de esta respuesta.
- **«INV-5d programado», «Pendiente»:** remite aquí. Se agregan los huecos que no estaban anotados: 17, 32, 41, 42 y 44.
- **`docs/PLAN.md`:** entrada de bitácora; en la de INV-5dc, «ya pueden salir juntos» pasa a «salen juntos cuando INV-5d tenga sus pruebas».
- **`docs/DONDE-QUEDAMOS.md`:** INV-5d queda con pruebas pendientes.

**Por qué.** La fila pide expresamente el IVA no acreditable, la contabilidad apagada con reproceso, el cierre de un mes y la puente en cero. El representante ya decidió lo mismo en CT-ORI-b y CT-ORI-d (2026-12-22): las pruebas con PostgreSQL y montos van antes de unir. Aquí se protege dinero: que un costo no se deduzca dos veces ni desaparezca. No se esperan datos de clientes: los casos se arman en la prueba.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo entre la revisión y el contador.

### Respuesta del representante del usuario (2026-12-23): INV-5d, nota de una factura del sistema anterior del mismo año

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Cierra la cifra que quedaba abierta en «INV-5d, pruebas que faltan», punto 4, cuarta fila. Sale de los dictámenes de `contador-guatemala` y `arquitecto-de-datos` y de leer el diseño, el código y la prueba; no se ejecutaron pruebas.

| Asunto | Decisión | Dónde |
|---|---|---|
| Nota de crédito de una factura del sistema anterior del **mismo** ejercicio, sin causa | Al **gasto**: puente 0.00, gasto −100.00, otros ingresos 0.00. La cuarta fila no cambia | INV-5d |
| Código, que hoy la lleva a otros ingresos | Se corrige **ahora**: se compara el año, no la fecha completa | INV-5d, antes de unir |
| Prueba que espera otros ingresos | Se corrige junto con el código | INV-5d, antes de unir |
| Factura anterior que está en el Libro de compras (prueba 9) | Sigue en otros ingresos hasta su paso | CT-ORI-k |
| Año anterior todavía sin cerrar | Se mantiene E-2: rebaja el gasto, como hoy | CT-ORI-k lo dice así |

**Cuándo se une.** Con el cambio revisado, las pruebas de abajo en verde y esta respuesta anotada. INV-5dc se une con él. No espera a CT-ORI-k. No hace falta otra validación: la de `contador-guatemala` queda cumplida con su dictamen.

**Resumen de los dictámenes**
- **`contador-guatemala`: va al gasto; correcto con ajustes.**
  - Lo que decide es si el ejercicio de la factura está cerrado (E-2, 2026-11-19). Empezar en Arrancar a mitad de año no cierra el ejercicio. «Anterior al inicio contable» generalizó de más.
  - Si la contabilidad empieza a mitad de año, los resultados que trae la apertura son del ejercicio (dictamen del 2026-11-30). La compra ya está en el gasto de este año y su nota lo rebaja.
  - Una rebaja del proveedor reduce el costo; no es un ingreso. La utilidad no cambia, pero los ingresos brutos sí. Según su interpretación, en el régimen sobre ingresos eso puede llevar a pagar ISR de más.
  - El IVA no cambia: se rebaja del crédito fiscal en el período de la nota.
  - **Sin cotejar con el texto oficial:** Ley del IVA (arts. 17 y 29 d), Decreto 10-2012 (arts. 20, 21 y 43) y NIIF para las PYMES, párr. 13.6. No se citan en pantalla hasta cotejarlos. El dictamen no depende de ellos.
- **`arquitecto-de-datos`: corregirlo ya en INV-5d.**
  - El código cumplía el diseño escrito; la contradicción estaba entre E-2 y la respuesta del representante.
  - Es una condición en una función que comparten el registro y el descarte. No lleva migración, tablas, RLS, permisos ni auditoría nuevos.
  - A CT-ORI-k le falta un dato en el evento (ver «Para CT-ORI-k»).

**1. La regla.** Una nota de crédito va a otros ingresos (`recuperacion_de_costos`) solo si se cumple una de estas dos:
1. el ejercicio de su factura está cerrado en Contabilidad, como hoy; o
2. el **año** de su factura es anterior al **año** del inicio contable.

En lo demás rebaja el gasto del concepto. Se cambia en `esDeEjercicioCerrado` (`libro-de-compras-lineas.ts`), que usan `libro-de-compras-registrado.ts` y `libro-de-compras-marca.ts`.

| Inicio contable | Factura afectada | La nota va a | ¿Cambia? |
|---|---|---|---|
| 01/07/2026 | 10/03/2026, sistema anterior | **Gasto** | **Sí** |
| 01/07/2026, empresa desde el 01/01/2026 | 10/03/2026, en el Libro y recogida por la apertura | **Gasto** | **Sí** |
| 01/07/2026 | 10/12/2025, sistema anterior | Otros ingresos | No |
| 01/01/2026 | 10/12/2025, sistema anterior | Otros ingresos | No |
| 01/07/2026 | 10/03/2026, con 2026 ya cerrado al llegar la nota | Otros ingresos | No |
| 01/01/2026 | 20/12/2025, en el Libro (prueba 9) | Otros ingresos | No aquí; lo cambia CT-ORI-k |

- Con inicio contable el 1 de enero no cambia nada.
- Con la casilla «La mercadería ya estaba contada en el saldo inicial», la nota sigue yendo a la transitoria.
- La nota de una línea que está en una puente sigue abonando la puente al registrarse.
- Las partidas ya hechas no se reescriben. Si una nota descartada con la regla anterior vuelve a la bandeja, sale de la cuenta que de verdad abonó (`siElOrigenAbono`).
- Si la apertura trajo el resultado del año en una sola cifra, la cuenta de gasto puede quedar con saldo acreedor. No es un error: el resultado del año es correcto y el contador puede reclasificar.
- **Sigue provisional en mercadería:** si estaba en el saldo inicial, lo correcto es rebajar su costo. Lo resuelve INV-5e.

**2. Pruebas, antes de unir.** Nota con costo de 100.00. Saldo deudor positivo, acreedor con signo menos.

| # | Caso | Debe quedar |
|---|---|---|
| 49 | Último caso de `contabilidad-hechos-inventarios-causa-notas.api.prueba.ts`: inicio 01/07/2026, factura del sistema anterior del 10/03/2026, nota marcada descartada sin causa | Al descartar, cambio de `[10_000, 0, -10_000, 0]` (puente, transitoria, gasto, otros ingresos) y puente en 0.00 |
| 50 | La 49, devuelta a la bandeja | Puente −100.00; gasto y otros ingresos en 0.00 |
| 51 | La misma factura, con nota **sin marca** | Al registrarla, gasto −100.00 y otros ingresos 0.00 |
| 52 | Empresa desde el 01/01/2026 y contabilidad desde el 01/07/2026; factura del 10/03/2026 en el Libro, recogida por la apertura; nota de julio sin marca | Gasto −100.00 y otros ingresos 0.00 |
| 53 | Inicio 01/07/2026, factura del sistema anterior del 10/12/2025, nota con marca y sin ella | Otros ingresos −100.00 y gasto 0.00 |
| 54 | Unitaria: inicio 01/07/2026, factura del 10/03/2026, con 2026 cerrado | Otros ingresos |

- De la 49 a la 53, por la API y con PostgreSQL, medidas en el mayor. En la 49 cambian también el nombre y el comentario, que hoy remiten a CT-ORI-k.
- La prueba 9 y las demás de E-2 deben seguir en verde **sin cambiarles los montos**. Si alguna falla, no se ajusta: se consulta a `contador-guatemala`.

**3. Predeterminado, configurable y fijo.** No hay claves nuevas.
- **Predeterminado:** el gasto del concepto; el IVA no acreditable, a su cuenta si está enlazada.
- **Configurable por empresa (ya existe):** la cuenta de gasto de cada concepto, la del IVA no acreditable y la de «Recuperación de costos de años anteriores», en Enlaces.
- **Fijo:** que decida el ejercicio. No es una preferencia: si se eligiera, dos empresas iguales mostrarían ingresos distintos, y el costo y su rebaja podrían quedar en renglones distintos. Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención.

**4. Para CT-ORI-k (no frena INV-5d)**
- **Qué le queda:** la nota de una factura anterior que está en el Libro usa la fecha de efecto de la factura, es decir, la mayor entre su emisión y el inicio de la empresa. Si la factura es del sistema anterior, usa su emisión. En los dos casos se compara el **año** con el del inicio contable.
- **Se mantiene E-2, según `contador-guatemala`:** decide si el ejercicio de la factura está **cerrado**, no si las dos partidas son del mismo ejercicio. Una nota de enero de 2027 sobre una factura de diciembre de 2026, con 2026 sin cerrar, rebaja el gasto, como hoy. `arquitecto-de-datos` advierte que así el resultado depende de cuándo se procese la nota; el contador lo tiene en cuenta al validar el diseño de ese paso.
- **Dato que falta:** el evento `marca_de_inventario_cambiada` solo trae la emisión y no dice si la factura está en el Libro o es del sistema anterior. El arquitecto propone un campo opcional con la fecha de efecto ya resuelta por el Libro de compras, también en `documentoAfectado` de `documento_registrado`. Los eventos guardados sin él usan la emisión.

**5. Al anotar**
- **Este diseño:**
  - **Punto 4 de «INV-5d, pruebas que faltan», cuarta fila:** no cambia; agregar «(confirmado por `contador-guatemala`, 2026-12-23)».
  - **Regla de INV-5d, «En la nota de una factura anterior al inicio contable…»:** pasa a «En la nota de una factura de un ejercicio cerrado o de un año anterior al del inicio contable, «el gasto» es la recuperación de costos (`otros_ingresos`)».
  - **Fila INV-5d (§16):** hasta corregir el código, «**programado; falta corregir la condición del año** (ver «Respuesta del representante del usuario (2026-12-23): INV-5d, nota de una factura del sistema anterior del mismo año»)». Con las pruebas 49 a 54 en verde, «**hecho** (2026-12-23; servidor, migración `0037`; sale a producción junto con INV-5dc; antes del primer cliente que use Inventarios o Cultivos)». Lo demás de la fila no cambia.
  - **«INV-5d programado», «Pendiente»:** «Una cifra no sale…» se reemplaza por «Decidido: va al gasto y se corrige en este paso», con enlace aquí.
  - **Punto 7 de la respuesta de INV-5d, fila CT-ORI-k:** los mismos cambios que en `diseno-contabilidad.md`.
- **`diseno-contabilidad.md`:**
  - **§7, «Nota de crédito del proveedor»:** «o anterior al inicio contable» pasa a «o de un año anterior al del inicio contable».
  - **«E-2 y facturas anteriores al inicio»:** «así la nota sobre una factura del sistema anterior va a `otros_ingresos`» pasa a «así la nota va a `otros_ingresos` solo si la factura es de un ejercicio cerrado o de un año anterior al del inicio contable; si es del mismo año, rebaja el gasto».
  - **Fila CT-ORI-k:** «si las dos partidas son del mismo ejercicio» pasa a «si el ejercicio de la factura no está cerrado (E-2)». «Si la factura es del sistema anterior, su emisión, como hoy» pasa a «si es del sistema anterior, su emisión; se compara el **año** con el del inicio contable (ya hecho en INV-5d)». Se quita «Decide también…» y se agrega el dato que falta en el evento, con enlace al punto 4.
- **Código:** el comentario de `esDeEjercicioCerrado` y el nombre de la prueba «una factura anterior al inicio contable también cuenta como ejercicio cerrado» dicen «de un año anterior al del inicio contable». Igual el encabezado y los nombres de `contabilidad-hechos-factura-anterior.api.prueba.ts`.
- **`docs/PLAN.md`:** entrada de bitácora con esta decisión.
- **`docs/DONDE-QUEDAMOS.md`:** se quita «Falta que `contador-guatemala` confirme una cifra». Hasta corregirlo, INV-5d queda con la condición del año y las pruebas 49 a 54 pendientes; después, listo para unirse con INV-5dc. CT-ORI-k sigue en lo obligatorio antes del primer cliente.

**Por qué.** Los dos especialistas recomiendan lo mismo, con argumentos. La regla anterior ya decía que, si una cifra no sale, se corrige el código y no la prueba. Es un caso común: quien empieza en julio recibe notas de facturas de mayo y junio. El cambio es pequeño, no toca registros ya hechos y evita mostrar como ingreso lo que no lo es. Dejarlo para CT-ORI-k también era tolerable, pero mantendría una prueba con una cifra que ya se sabe incorrecta.

**No se escala al dueño:** no hay gasto, es reversible, todavía no hay clientes, no cambia una decisión suya y los especialistas coinciden en la cuenta y en dónde corregirla.

## INV-5d programado (2026-12-23)

Servidor completo en la migración `0037` de Inventarios. Contrato para las pantallas (INV-5dc):

- `POST /inventarios/por-recibir/:lineaId/descartar` con `{ motivo, causa? }` responde `{ lineaId, causa, avisos }`.
- `POST …/:lineaId/devolver` responde `200` con `{ lineaId, avisos }` (antes, `204`).
- `GET /inventarios/por-recibir` suma por línea `preguntaDeCausa`, `facturaConEntradas`, `facturaConRepartos` y
  `facturaPorRecibir`.
- `GET /inventarios/por-recibir/descartadas` responde `DescartadasDto` (`aplicacion/dto/descartadas.dto.ts`).
- La sesión publica `inventarios.recepciones.causa_al_descartar_compra_anterior`.

**Decisiones al programar**

1. El contrato del evento ganó `OrdenDeCambioDeMarca` en `libro-de-compras-inventario.contratos.ts`, porque el archivo
   de contratos del libro pasaba de 200 líneas.
2. Las reglas puras quedaron en `dominio/descarte.ts`, `dominio/avisos-de-descarte.ts` y `dominio/pregunta-de-causa.ts`; la
   suma de meses, en `dominio/fechas.ts`.
3. La pantalla de hoy (antes de INV-5dc) no manda la causa: en una compra anterior queda la de la clave.
4. La lista de proveedores del filtro no depende de los filtros de la lista.

**Pendiente**

- Las pruebas que faltaban (12, 13, 15 a 19, 30 a 32, 41, 42, 44, 46 y 48) están escritas y en verde: ver «Respuesta del representante
  del usuario (2026-12-23): INV-5d, pruebas que faltan».
- **Decidido: va al gasto y se corrige en este paso** (ver «Respuesta del representante del usuario (2026-12-23): INV-5d, nota de una
  factura del sistema anterior del mismo año»). Hecho: `esDeEjercicioCerrado` compara el año, con las pruebas 49 a 54 en verde
  (49 a 53 en `contabilidad-hechos-inventarios-causa-notas-del-ejercicio.api.prueba.ts`, a donde pasó el último caso de
  `…-causa-notas`; la 54, en `libro-de-compras-puente.prueba.ts`).
- Antes de producción: INV-5d e INV-5dc salen juntos.

## INV-5dc programado (2026-12-23)

Pantallas de «Por recibir»: pestañas «Por recibir» y «Descartadas», ventana de descarte con la causa o la casilla, y la
ayuda para el contador (en la ventana y en el enlace «Apertura por regularizar»; el texto vive en
`core/utilidades/ayuda-de-apertura-por-regularizar.ts`, que CT-ORI-g debe reutilizar). `PaginacionDeLista` quedó en
`core/componentes`; las copias de otros módulos siguen.

**Decisiones de interfaz**

1. En una compra posterior, al marcar la casilla el resumen cambia a «La línea dejará de ser inventario en el Libro de
   compras y no vuelve a ser gasto, porque ya está en los saldos iniciales.», porque el texto de la compra posterior
   diría lo contrario de lo que va a pasar.
2. Una nota marcada cuya factura no tiene entradas no ofrece «Devolver mercadería» ni «Rebajar costo», y su botón dice
   «Descartar»; «No es mercadería: descartar» queda solo para la nota sin marca.
3. «Devolver a la bandeja» no pide confirmación (se puede volver a descartar); los avisos del servidor salen al terminar.
4. Con «Emitidas hasta» anterior a «Emitidas desde» no se consulta y el campo lo dice.

**Pendiente:** revisar en el navegador y en el teléfono. La prueba 37 (teclado, filtros, página vacía) está cubierta en
su lógica pura, no pintando la pantalla; la 38 (ayuda solo con Contabilidad) no tiene prueba.

## INV-5f programado (2026-12-27)

Plan: `planes-2026-12-26/INV-5e-f.md`, primera entrega (entregas 3, 4, 5 y 7, la ruta `opciones` sin fletes y el botón de la 6).

### Respuesta del representante del usuario (2026-12-26): INV-5e e INV-5f
El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala.

Se aprueban en dos entregas. **Primero INV-5f**, porque hoy la nota de lo que nunca llegó rebaja el costo de lo que sí llegó: descartar el resto, compensarlo con la nota y el botón «Aplicar la nota». **Enseguida INV-5e:** nota sobre el saldo inicial y nota de un flete, con sus dos guardias.

1. Un flete facturado después del inicio se puede repartir sobre el saldo inicial, con un aviso para no contarlo dos veces.
2. La causa del resto se elige siempre. `inventarios.recepciones.causa_del_resto` nace en `ninguna` (cuenta y empresa) y solo deja una opción marcada.
3. «No llegará y no habrá nota» avisa y no bloquea, con motivo, auditoría y permiso. Su cuenta se cambia por el enlace.
4. Se permiten varios restos por línea, con tope en lo pendiente.
5. Para anular o eliminar en el Libro una compra con un resto descartado, primero se devuelve el resto.
6. «Aplicar la nota» reemplaza a «Devolver mercadería» y «Rebajar costo», y pregunta qué cubre la nota.

`contador-guatemala` confirma los puntos 4 y 5 antes de programar la tabla de restos (confirmados en su consulta del mismo día, con ajustes, ya aplicados). Los casos raros quedan anotados con su salida manual. No detiene el arranque de la primera finca; INV-5e sigue en «Solo si lo usa».

Principios: cifras correctas en el uso normal, avisar antes que bloquear, no tocar registros ya hechos y dejar configurable lo que varía entre empresas.

### Lo que quedó

- **API:** `GET /inventarios/por-recibir/:lineaId/opciones` (sin fletes), `POST …/:lineaId/descartar-resto` y
  `POST /inventarios/por-recibir/restos/:restoId/devolver`, con `recepciones.descartar`. Errores `resto_no_descartable`,
  `causa_de_resto_no_aplica`, `monto_de_resto_invalido`, `resto_no_vigente`, `linea_con_restos` y `documento_con_restos`.
- **Contabilidad:** `inventarios.resto_de_compra_descartado` y `…_devuelto` (`core/contratos/inventarios-restos.contratos.ts`). La nota
  marcada no lleva asiento; las otras causas sacan el monto del puente al gasto, a `apertura_por_regularizar` o a
  `faltantes_de_inventario` (`sin_soporte`; sin cuenta propia, a pérdidas no deducibles). Devolver deshace la partida.
- **Bandeja:** entra toda nota marcada, y una sin marca si su factura tiene entradas, repartos o algo por recibir. Lo pendiente resta
  los restos vigentes, también en «En tránsito» a la fecha de corte.
- **Pantallas:** «Aplicar la nota» (Nunca llegó, Devolví mercadería, Bajó el precio, No es de mercadería), «Descartar el resto» (en la
  línea con algo ya aplicado; «Es costo de lo recibido» abre el costo adicional con la línea elegida) y el resto en «Descartadas».
- **Aviso de la rebaja:** si a la factura le falta por recibir, nombra «Nunca llegó». No bloquea.

### Decisiones al programar

1. Para anular la compra, el orden es devolver el resto, anular la nota si la hay y anular la factura; el error lo dice, nombra
   «Descartadas» y dice que lo hace quien puede descartar líneas.
2. Anular una recepción con un resto vigente se permite.
3. El tramo de IVA de lo que se recibe después empieza tras lo aplicado más el resto.
4. «Descartadas» junta en memoria las líneas enteras y los restos (dos consultas, hasta página por límite filas de cada una).
5. El Libro no puede enlazar a una pantalla de Inventarios (módulos separados): el error nombra la pestaña.
6. El texto de la compra anterior al inicio dice: recibir aquí lo que llegó después y descartar el resto con «Ya está en los saldos
   iniciales». INV-5e quitó después los textos «hasta INV-5e».

### Pendientes

- INV-5e: hecho (abajo).
- Con Inventarios apagado la guardia del Libro no actúa (como con las recepciones): se activa Inventarios y se devuelve el resto.
- Una línea registrada con Inventarios apagado no tiene asiento para «Es un gasto».
- Los cinco casos raros de la sección 8 del plan, anotados con su salida manual.
- El contador coteja las leyes citadas en el plan.
- Falta revisar las pantallas en el navegador.

## INV-5e programado (2026-12-27)

Plan: `planes-2026-12-26/INV-5e-f.md`, segunda entrega. La respuesta del representante está copiada arriba, en «INV-5f programado».

### Lo que quedó

- **Saldo inicial.** La nota de una factura del sistema anterior, o descartada con «Ya está en los saldos iniciales», se aplica a
  renglones del saldo como rebaja o como devolución. La devolución sale al costo del saldo, pide el monto de la nota y la diferencia va
  a costo de ventas. El saldo no se modifica: la nota crea su documento. `GET /inventarios/por-recibir/:lineaId/saldos-iniciales`.
- **Flete.** La nota se reparte entre las mismas entradas que lo recibieron, por su parte neta, con tope en lo repartido menos las rebajas
  anteriores; en un flete repartido en parte se propone `nota × repartido ÷ total`. Con mercadería y flete se pregunta qué rebaja.
- **Flete sobre el saldo inicial** (pregunta 1): solo si la factura del flete es desde el inicio, con el aviso «Confirme que el saldo
  inicial no traía ya este flete.». En la pantalla, casilla «Incluir el saldo inicial».
- **Guardias:** no se corrige ni elimina un saldo inicial citado por documentos vigentes; no se anula un costo adicional con rebajas
  vigentes; no vuelve a la bandeja la factura «ya en los saldos» con una nota aplicada a ellos.
- **Nota sin marca:** sale sola con la factura descartada por esa causa; la del sistema anterior, con «Ver notas sin marca».
- **Datos (migración `0041`):** `movimientos.monto_de_nota` y `repartos_de_costo.linea_rebajada_id` con su documento. Sin permisos,
  cuentas ni reglas contables nuevas.

### Decisiones al programar

1. Una sola migración (`0041`) en vez de las dos del plan.
2. Una devolución no mezcla mercadería recibida y del saldo inicial: un documento por cada una.
3. La devolución sobre el saldo no liga una recepción (`documento_relacionado_id` nulo) ni avisa de nota sin marca.
4. La pantalla manda siempre qué rebaja la nota; la API lo deduce si solo hay una opción y si no responde
   `aplicacion_de_la_nota_obligatoria`. `base` es opcional y vale `valor`; en un flete no se usa.
5. El costo adicional de soporte (sin línea) sobre el saldo inicial se admite con el mismo aviso.
6. Las tarjetas de la bandeja ya no dicen «salida por consumo» ni «Avise a su contador» del flete.

### Pendientes

- Revisar las pantallas en el navegador.
- Casos raros, solo anotados (sección 8 del plan), con su salida manual: compra anterior registrada como gasto y sin descarte cuya
  mercadería está en el saldo (la nota no se ofrece); una nota que rebaja dos fletes (una rebaja por flete); flete repartido dos veces
  con nota aplicada (anular antes la rebaja); resto al gasto de un ciclo de Cultivos; flete con soporte escrito que se anula y se repite
  por el neto.
