# Diseño de Contabilidad — arquitecto de datos, 2026-11-18

_Agente `arquitecto-de-datos`. Base contable y fiscal: `dictamen-contabilidad-2026-11-18.md` (contador-guatemala, mismo
día, «lo ya diseñado es correcto con ajustes»; cinco ajustes previos en su §12). Aterriza «Contabilidad» de
`docs/HOJA-DE-RUTA.md` («Módulos grandes que faltan planificar») y lo que dejaron anotado `bancos.md` (pregunta «¿esta
fecha está abierta?»), `diseno-cp5-reportes.md` (U12/O-1), `diseno-em2-cierre-de-la-carga.md` (puente en cero),
`diseno-activos-fijos.md` §9 y `diseno-caja-chica-y-cuentas-por-liquidar.md` §8. Lo que el arquitecto no comparte del
dictamen, o resuelve de otra forma, va marcado **[corrige el dictamen]** o **[matiza el dictamen]** y pasó a §17 para que lo
validara el contador._

_**Actualización 2026-11-19.** El usuario aceptó todas las recomendaciones de §16 (ver «Respuestas del usuario
(2026-11-19)» al final) y el contador validó §17 en `dictamen-contabilidad-validacion-2026-11-19.md` («correcto con
ajustes»). Sus correcciones ya están en el texto, marcadas **[validación 2026-11-19]**; lo que sigue abierto queda
marcado **[pendiente P-n]** (preguntas al final) o **[pendiente del contador]**. La tabla de §15 dice qué paso espera qué._

Sirve a empresas de **cualquier rubro y régimen**: nada aquí supone ganado, fincas, régimen de IVA o ISR, ni que la empresa
sea agente de retención. La obligación de llevar contabilidad depende del activo (C. Com. art. 368), no del régimen; lo que
cambia con el régimen (retenciones, diferido, conciliación de la renta) se lee de `libro_de_compras.datos_fiscales_de_empresa`
vigente en cada período, como ya hacen Activos fijos y Caja chica. Las cuentas de rubro las aportan los módulos de rubro.

**Ya decidido y que no se vuelve a preguntar:**

| Tema | Decisión | Fuente |
|---|---|---|
| Momento de la provisión | La factura se provisiona **al registrarla** en el Libro de compras, con las retenciones en la misma partida y la **fecha de efecto** del auxiliar; autorizar no provisiona | U12, O-1 (`dictamen-cp5-2026-11-15.md`; `diseno-cp5-reportes.md` §2.2) |
| Auxiliar de proveedores | Al **neto** (`total − retenciones`); cuadra con R1 y la transitoria con R11 | CP5 |
| Quién conoce las cuentas | **Solo Contabilidad**: guarda sus propios enlaces (cuenta bancaria, concepto, clase de activo…) a sus cuentas | PLAN §6; `bancos.md`; Activos fijos R-10 |
| «¿Esta fecha está abierta?» | Pregunta común que responde Contabilidad; sin Contabilidad todo está abierto | `bancos.md` (Diseño del B2) |
| Puente de apertura | Con Contabilidad, el cierre de la carga inicial **no** debe pasar con la puente distinta de cero (salida con motivo) | `diseno-em2-cierre-de-la-carga.md` §0; U8 §9.8 |
| Depreciación | Al mayor solo la **contable**; la fiscal queda en el libro fiscal de Activos fijos | `diseno-activos-fijos.md` §3.5 y §9 |
| Fechas de anulación | Pagos, reintegros, retiros y ajustes ya traen `fecha` contable y `fechaOriginal` | `cuentas-por-pagar.contratos.ts` |
| Diferencial cambiario | Lo **calcula** Multimoneda (cierre cambiario con evento, PU-8 a); las partidas son de Contabilidad | `diseno-multimoneda.md` §8.5 |
| Dinero | `numeric(14,2)` en la base, centavos enteros en el código y en los eventos, texto en la API; todo en quetzales (art. 369) | CLAUDE.md |
| Saldos iniciales | Una sola fecha de corte por empresa; cada módulo responde la «pregunta a todos» del cierre de la carga | `HOJA-DE-RUTA.md`; EM-2 |

## 0. La propuesta en una página

- **Un módulo nuevo**, `contabilidad` (esquema `contabilidad`), con `dependeDe: ['terceros']` (CT-P1). No depende de Bancos,
  Libro de compras ni de ningún otro: **escucha** lo que pasa en ellos. Ninguno depende de él.
- **Nomenclatura por empresa** (`cuentas`): árbol con máscara de código, cuentas de mayor y de detalle, y los atributos que
  piden los estados financieros (rubro, clase de flujo, monetaria, tratamiento fiscal, de control). Nace de una **plantilla
  de la instalación** elegida según el régimen (CT-P3), o de Excel; después es de la empresa.
- **Enlaces** (`enlaces`): cada **rol de sistema** (Proveedores, IVA crédito, retención por regla, cuenta bancaria X,
  concepto bancario Y, clase de activo Z…) apunta a una cuenta de detalle. Los módulos nunca ven una cuenta contable.
- **Hechos → partidas.** El core guarda **cada evento de dominio dentro de la transacción que lo produce** en un registro
  propio (`core.registro_de_eventos`, solo se agrega) y lo **avisa** por el mediador en esa misma transacción. Contabilidad,
  si está activa, lo contabiliza ahí mismo (en un punto de guardado) y deja constancia en su bandeja (`hechos`). Si la
  partida no se puede armar (falta un enlace), el hecho queda **con error** y la operación sigue; si el hecho intenta
  cancelar algo de un **período cerrado**, Contabilidad lo **veta** y la operación del otro módulo se deshace. Lo que no se
  procesó (Contabilidad apagada, error) se **reprocesa** desde el registro del core. Así no se pierde ningún hecho y el
  veto sale gratis para todos los módulos (dictamen §12, ajustes 3 y 4).
- **Partidas** (`partidas` y `lineas_de_partida`): automáticas (una por hecho) y manuales (borrador → contabilizada, con
  aprobación opcional). Numeración correlativa por empresa y año sin huecos. **Corregir, no borrar** (C. Com. art. 373):
  lo contabilizado se anula (período abierto) o se reversa; solo el borrador se elimina.
- **Fecha contable**: la del hecho; si su mes está cerrado, el **primer día abierto** (opción A del dictamen §4.2), y la
  partida guarda las dos fechas.
- **Períodos** (`periodos`): doce meses más el **período 13** de cierre; abierto, cerrado (se reabre con permiso, motivo y
  auditoría permanente) y **definitivo** (impreso en hojas habilitadas: ya no se reabre).
- **Apertura**: la partida del contador lleva las cuentas con auxiliar contra la **puente**; los saldos de los auxiliares
  los da cada módulo con la pregunta `contabilidad.saldos_de_auxiliares`, la misma que sirve para las **cuadraturas** del
  cierre mensual. La puente debe quedar en cero.
- **Cierre mensual** con lista de control (hechos sin partida, cuadraturas, puentes, depreciación y cierre cambiario): avisa
  y pide motivo, no bloquea (dictamen pregunta 15). **Cierre anual** en el período 13 con la partida de cierre.
- **Libros y estados**: Libro Diario, Libro Mayor, Balance de comprobación, **Libro de Inventarios** (nombre legal, art.
  368; no «Inventarios y balances»), Libro de Estados Financieros (Balance general, Resultados, Cambios en el patrimonio y
  Flujo de efectivo indirecto), con comparativos; impresión con **folio** en hojas habilitadas, con los datos de la
  habilitación y espacios de firma (art. 374) **[validación 2026-11-19]**.
- **Fuera del módulo, antes de programarlo** (CT-0): el registro de eventos del core y el cambio de los publicadores;
  `documento_registrado`/`_anulado` del libro con todos los datos; eventos de Bancos; destino del faltante en los retiros;
  la leyenda de `diseno-cp5-reportes.md` §2.3.
- **Fuera de v1**: impuesto diferido (fase 2, CT-14), flujo directo, conciliación de la renta (ISR anual), costo de
  producción (con los módulos de rubro), presupuestos, consolidación de empresas, período fiscal especial.

## 1. Lo encontrado en el código y la base (verificado contra `main` el 2026-11-18)

1. **El bus es en memoria y corre después de confirmar** (`core/eventos/bus-eventos.ts`). Los casos de uso publican
   **fuera** de `unidadDeTrabajo.ejecutar(...)` (`registrar-pago.ts`, `registrar-documento.ts` y unos 30 más), con
   `PublicadorEventosEnBus`; el bus **espera** a cada suscriptor, así que un suscriptor que lanza haría fallar la respuesta
   HTTP de algo ya confirmado. **Hoy nadie se suscribe** en producción (`busEventos.suscribir` solo aparece en pruebas). El
   dictamen tiene razón (§0.3): si Contabilidad escuchara el bus, un error perdería la partida en silencio.
   _Al 2026-11-19_: el aviso de pago por correo de Cuentas por pagar ya escucha el bus con `suscribirSinRomper`
   (`cuentas-por-pagar/composicion/avisos-de-pago.ts`); sigue después de confirmar y no cambia con CT-0a.
   Publican eventos, **todos fuera** de `unidadDeTrabajo.ejecutar(...)` (algunos con `PublicadorEventosTrasConfirmar`):
   Terceros, Empresas, Libro de compras, Cuentas por pagar, Bancos (cheques y apertura), Caja chica (fondos, comprobantes y
   reposiciones), Cuentas por liquidar y Activos fijos (costos). El paso CT-0a2 los cubre a todos.
2. **`EventoDominio` no tiene id** (solo `nombre`, `ocurridoEn` y `datos`). Sin id no hay idempotencia.
3. **Ya existe la pieza para publicar dentro de una transacción**: `PublicadorEventosTrasConfirmar` (difiere el bus con
   `despuesDeConfirmar`; si la transacción se deshace, no publica). La unidad de trabajo tiene `aislar` (punto de guardado)
   y `contextoEnCurso()`.
4. **Mediador**: órdenes, avisos (dentro de la transacción; un error del que escucha deshace todo; se salta a los módulos
   inactivos de la cuenta) y `preguntarATodos` (EM-2). Contabilidad puede usar las tres sin que nadie la importe.
5. **Libro de compras**: el evento `documento_registrado` es `DocumentoParaDestino` + `empresaId` + `destino` (solo
   totales). Pero la base **sí guarda** todo lo que hace falta: por documento y por línea `base`, `iva`,
   `iva_no_acreditable`, `idp`, `exento`, `otros_impuestos`, `total`; por línea `concepto_id`, `tipo`, `es_activo_fijo`;
   `retenciones` con `impuesto`, `regla` (9 reglas: `iva_exportador_agropecuario`, `iva_exportador`,
   `iva_contribuyente_especial`, `iva_otro_agente`, `iva_sector_publico`, `iva_pequeno_contribuyente`,
   `isr_opcional_simplificado`, `iva_factura_especial`, `isr_factura_especial`), `monto`, `fecha` y constancia;
   `periodo` del libro, `causa_de_anulacion`. **No hay localidad ni departamento** en documentos ni líneas.
   `datos_fiscales_de_empresa` tiene `vigente_desde` (régimen por fecha). `folios_del_libro` es el patrón para los folios.
6. **Cuentas por pagar** publica 14 eventos «para Contabilidad» (contrato completo). `retiro_liquidado` deja el destino
   del faltante «según Contabilidad» (dictamen §3). `pago_registrado.aplicaciones[].retencionDescontadaCentavos` es
   informativa.
7. **Bancos no publica eventos.** `bancos.movimientos` ya tiene lo necesario: `concepto_id` (y `desglose_de_movimientos`),
   `interes_bruto` e `isr_retenido` (H8, con check de cuadre), `modulo_de_origen`/`documento_de_origen_id`, `saldo_inicial`
   y `parte_de_apertura`, `transferencia_id`, `revierte_a_id`, `anulado_en`. `bancos.conceptos` tiene `actividad_de_flujo`,
   `clave_de_sistema`, `es_cargo_bancario`, `pide_datos_de_intereses` y `admite_factura`. Las cuentas bancarias **no tienen
   moneda** todavía (Multimoneda MM-1 pendiente).
8. **Caja chica y Cuentas por liquidar**: solo datos (CC-1, CL-1, CC-1c) en `main`; sus eventos están diseñados (§9.4) y no
   existen. **Activos fijos**: solo diseño (eventos en su §9). _Al 2026-11-19 ya hay código_: Caja chica CC-3 y CC-4
   (`caja-chica.comprobante_asignado`, `_quitado`, `reposicion_registrada`, `_anulada`…), Cuentas por liquidar CL-3 y CL-4
   y Activos fijos AF-3 y AF-4 (costos). CT-11 revisa si sus eventos traen lo que piden las reglas.
9. **Empresas**: `cargas_iniciales` (fecha de inicio, cerrada, balance de apertura firmado), `localidades` y `departamentos`
   (destino de llaves compuestas `(id, empresa_id)`), y la pregunta `empresas.revisar_cierre_de_carga` con hallazgos
   `pide_motivo`/`aviso` y hasta 200 cifras.
10. **Core**: `core.correlativos` (`empresa_id`, `clave`, `anio`, `siguiente`; sin huecos porque incrementa dentro de la
    transacción), `core.recursos_de_auditoria_permanente`, `core.archivos`, `core.monedas`. `AccionAuditada` ya tiene
    `eliminar`, `anular`, `corregir`, `cerrar`, `reabrir`, `inactivar`, `reactivar`, `adjuntar`.
11. **Base de desarrollo (solo leída)**: no existe el esquema `contabilidad`; 4 empresas, 0 documentos del libro, 10
    movimientos de Bancos, 0 pagos. **No hay datos que convertir.**

## 2. Alcance

| Entra en v1 | No entra (y dónde va) |
|---|---|
| Nomenclatura por empresa con plantillas, máscara, Excel | Período fiscal especial (LAT art. 37): solo año calendario en v1 |
| Enlaces de roles de sistema por empresa | Impuesto diferido (Sección 29): **fase 2** (CT-14, §3.10) |
| Bandeja de hechos, partidas automáticas, reproceso, «Hechos sin partida» | Conciliación de la renta y declaración anual del ISR |
| Partidas manuales (diario, ajuste, reclasificación, apertura, cierre, corrección de ejercicios anteriores) con respaldo y aprobación opcional | Flujo de efectivo **directo** (sale de los conceptos de Bancos; espera lo de Caja chica §8) |
| Períodos 1–13, cierre y reapertura mensual, cierre anual | Estado de costo de producción (lo arman los módulos de rubro con sus cuentas) |
| Apertura con puente y saldos de los auxiliares | Presupuestos, centros de costo jerárquicos, consolidación entre empresas |
| Cuadraturas del cierre (pregunta a los módulos) | Moneda extranjera en las líneas: columnas listas, se llenan con Multimoneda (MM-E) |
| Diario, Mayor, Balance de comprobación, Libro de Inventarios, EEFF NIIF Pymes con comparativos, auxiliar por tercero | Notas a los estados financieros (texto libre: después) |
| Impresión con folio en hojas habilitadas y bloqueo de lo impreso | Partidas de Cuentas por cobrar / Ventas, Planilla, Inventarios (cuando existan, con sus eventos) |

## 3. Modelo

### 3.1 Qué es cada cosa

| Concepto | Qué es | Dónde vive |
|---|---|---|
| **Cuenta** | Nodo del catálogo. De **mayor** (suma) o de **detalle** (recibe movimientos) | `cuentas` |
| **Rol de sistema** | Para qué usa un módulo una cuenta (Proveedores, IVA crédito…), con una **llave** opcional (cuál cuenta bancaria, qué concepto, qué regla de retención) | Catálogo en código (`core/contratos/contabilidad.contratos.ts`) |
| **Enlace** | Rol (+ llave) → cuenta de detalle, por empresa | `enlaces` |
| **Evento registrado** | Un hecho de otro módulo tal como se publicó, con id único, guardado en la misma transacción | `core.registro_de_eventos` |
| **Hecho** | El resultado de procesar un evento en Contabilidad: contabilizado, sin partida, con error o anterior al inicio | `hechos` |
| **Partida** | Asiento de partida doble con su número, fechas, tipo, estado y origen | `partidas`, `lineas_de_partida` |
| **Período** | Mes 1–12 o período 13 de un ejercicio, con su estado | `periodos` |
| **Inicio** | Desde qué fecha lleva contabilidad la empresa y con qué máscara | `inicios` |
| **Impresión** | Un libro impreso en hojas habilitadas, con sus folios | `impresiones`, `folios` |

### 3.2 Cómo llega un hecho (CT-P2)

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| A. Suscriptor del bus | Contabilidad escucha el bus después de confirmar | Sin cambios fuera | **Pierde** hechos si falla; un error rompe la respuesta de lo ya confirmado; sin veto |
| B. Aviso dentro de la transacción | Cada evento se avisa por el mediador; Contabilidad guarda y contabiliza ahí mismo | Atómico; veto para todos | Si Contabilidad está apagada (o se activa tarde) no queda nada que recuperar |
| **C. Registro de eventos en el core + aviso** | El publicador guarda cada evento en `core.registro_de_eventos` **y** lo avisa, todo dentro de la transacción; después de confirmar sigue el bus de hoy | Atómico; veto; **nada se pierde**: lo no procesado se reprocesa desde el registro; activar Contabilidad tarde o reactivarla no deja huecos | Toca a todos los publicadores (mover una línea dentro de la transacción) y guarda los eventos de todas las empresas |

**Recomendado: C.** El dictamen pedía una bandeja de salida o una orden de «releer» por módulo (§3, «Confiabilidad»); C es
la bandeja de salida, pero **una sola en el core** en vez de una por módulo, y no obliga a cada módulo a saber reconstruir
sus hechos **[matiza el dictamen]**. Flujo:

1. El caso de uso publica **dentro** de su unidad de trabajo con `PublicadorDeEventos` (nuevo, en el core): inserta cada
   evento en `core.registro_de_eventos`, llama `mediador.avisar('core.eventos_registrados', { eventos })` y deja el bus para
   `despuesDeConfirmar`.
2. Contabilidad (si está activa en la cuenta) recibe el aviso. Para cada evento de un **nombre que sabe contabilizar**:
   - si la empresa no tiene contabilidad iniciada, o la fecha es anterior al inicio, anota el hecho `anterior_al_inicio` (o
     nada, si no hay inicio);
   - si es una **cancelación** (anular sin inverso, eliminar, reabrir depreciación) de algo contabilizado en un período
     **cerrado o definitivo**, lanza `PeriodoContableCerrado` (**veto**: se deshace la operación del otro módulo);
   - si no, arma la partida en `unidadDeTrabajo.aislar(...)`: si sale, el hecho queda `contabilizado`; si lanza un error
     esperado de Contabilidad (falta un enlace, cuenta inactiva), se deshace el punto de guardado y el hecho queda
     `con_error` con su código; la operación del otro módulo sigue.
3. **Reproceso** («Reprocesar» en la bandeja y al cerrar el mes): toma los eventos del registro con nombre contable, de la
   empresa, desde el inicio, sin hecho o con hecho `con_error`, en orden de `numero`, y los procesa igual (sin veto: una
   cancelación de un período cerrado se convierte en **reversa** con fecha del primer día abierto, dictamen §6).
4. **Idempotencia**: `hechos` tiene PK `(empresa_id, evento_id)`; procesar dos veces el mismo evento no hace nada.

Versiones: cada evento guarda `version` (entero, 1 por omisión). Al enriquecer un contrato (CT-0b), la versión sube y la
regla de Contabilidad sabe leer las dos (o marca `con_error: version_no_soportada` las viejas: en desarrollo no hay).

### 3.3 Fecha contable (CT-P4)

`fecha_contable = max(fecha_del_hecho, primer_dia_abierto)` (opción A del dictamen §4.2); la partida guarda las dos. El
«primer día abierto» es el primer día del primer período abierto **del ejercicio de la fecha o posterior** (los períodos 13
no cuentan para esto). Si la fecha es **futura** (cheque posfechado), la partida va en su mes, que se crea abierto. Las
partidas manuales no pueden tener fecha futura. El IVA no cambia: el crédito sigue al período del libro.

Las cuadraturas comparan por fecha contable; los documentos con `fecha_contable <> fecha_del_hecho` salen como **partidas
conciliatorias** («registros tardíos»), como ya avisa R1.

**Regla programada (DEMO-6j).** Sin explicar = Mayor + conciliatorias − auxiliar, por cuenta y corte T (Debe − Haber).
Son conciliatorias las partidas automáticas (sin las de lo recogido por la apertura): contabilizadas después de T con un
hecho de hasta T (en una reversa, el día real de la baja), y las altas de compra anuladas por cancelación después de T,
solo en Proveedores de Cuentas por pagar. Alcance: compras y pagos, ajustes y reintegros de Cuentas por pagar (altas y
bajas); Bancos, Caja chica y Cuentas por liquidar (solo altas). Ventas y cobros deberá aplicar la misma regla al
conectarse, porque también cuenta desde la emisión.

### 3.4 Estados de una partida

| Estado | Afecta saldos | Número | Se llega por | Se sale por |
|---|---|---|---|---|
| `borrador` | No | Sin número | Crear partida manual | Eliminar (se borra de verdad, con auditoría), enviar a aprobar o contabilizar |
| `por_aprobar` | No | Sin número | Enviar (si la empresa pide aprobación, CT-P12) | Aprobar (→ contabilizada) o devolver (→ borrador) |
| `contabilizada` | Sí | Correlativo del año | Contabilizar o aprobar; las automáticas nacen aquí | Anular (período abierto) o reversar (crea otra partida) |
| `anulada` | No | Lo conserva («ANULADA» en el Diario) | Anular una manual, o **cancelar** una automática porque su hecho «nunca existió» | — |

Una partida reversada sigue `contabilizada` y tiene `reversada_por_id`; su reversa es otra partida contabilizada con
`reversa_de_id`, fecha en un período abierto y glosa «Reversa de la partida N: motivo». Se reversa **una sola vez**.

Cuándo se cancela y cuándo se reversa una automática (dictamen §6):

| Hecho que llega | Período de la partida original abierto | Cerrado o definitivo |
|---|---|---|
| Anulación sin inverso (cheque «a la antigua»), documento o movimiento eliminado, depreciación reabierta, saldo inicial quitado al reabrir la carga | **Cancelar** (anular la original) | **Veto** en línea; en reproceso, reversa al primer día abierto |
| Anulación con inverso, FEL anulada por el emisor, nota de crédito, reintegro, anulación de un pago sin movimiento | **Reversa** con la `fecha` del evento (primer día abierto si cae en cerrado) | Igual |
| Anulación por `error_de_captura` o `no_corresponde_a_la_empresa` del libro | Cancelar | Reversa al primer día abierto (no hay veto: el libro ya decidió anular), con los dos destinos de abajo |

**Reversa de un documento anulado en un período cerrado** [validación 2026-11-19, V-5]:

- Si el evento trae `periodoDeclarado = true` (el crédito ya se usó en una declaración presentada), la línea de IVA de la
  reversa **no** acredita `iva_credito_fiscal`: va a `iva_por_rectificar` (pasivo, rubro `impuestos_por_pagar`). El
  contador la salda con una partida manual al pagar la SAT-2237 rectificativa. Así el mayor del IVA crédito sigue
  cuadrando con la declaración de cada mes.
- Si la partida original es de un **ejercicio cerrado** (su período 13 está `cerrado` o `definitivo`), las líneas de
  resultados de la reversa van a `ajustes_de_ejercicios_anteriores` (aquí sí se conocen la causa y el ejercicio). El
  hecho sale en la lista del cierre del mes (`reversa_de_ejercicio_cerrado`, `pide_motivo`) para que el contador confirme
  la materialidad (NIIF Pymes 10.21) o reclasifique.
- Las dos reglas pueden darse juntas. Si ninguna aplica, la reversa es la inversa exacta de la original.

### 3.5 Períodos

- Se crean **solos** al necesitarlos (primera partida del mes o al iniciar la contabilidad): `(ejercicio, mes)` con `mes`
  1–13; el 13 va del 31/12 al 31/12 y solo acepta partidas de tipo `ajuste`, `cierre` y `correccion` (CT-P10).
- **Abierto** → **cerrado** (cierre mensual, §3.7) → **reabierto** (permiso, motivo, auditoría permanente; vuelve a
  `abierto`) → **definitivo** (al imprimir en hojas habilitadas o al cerrar el ejercicio: ya no se reabre, CT-P11). El
  período guarda **por qué** quedó definitivo (`definitivo_por`: `impresion` o `cierre_de_ejercicio`, §5.4); el 13 no es
  definitivo por ser el 13 [validación 2026-11-19, E-1].
- Se cierra **en orden**: no se cierra un mes con uno anterior abierto del mismo ejercicio. Se reabre el **último
  cerrado** de uno en uno (como Activos fijos).
- Cierre y escritura no chocan: contabilizar bloquea el período `for share`; cerrar y reabrir, `for update` (como
  `empresas.obtener_carga_inicial`).
- El dictamen proponía un estado **«futuro»**; aquí un mes futuro simplemente existe abierto, y la regla «sin fecha futura en
  manuales» cubre el riesgo **[matiza el dictamen]**. El contador lo aceptó y retiró el estado «futuro» (V-3).
- **Cambio de año** [validación 2026-11-19, CT-P4]: una factura de diciembre que llega con diciembre ya cerrado cae en
  enero (regla A), aunque por devengo era del año anterior. Por eso la lista del cierre de diciembre y la del período 13
  recuerdan (aviso) dejarlos **abiertos hasta el corte de proveedores** (enero o febrero), y la del cierre mensual avisa
  de los **registros tardíos del ejercicio anterior** (`registros_tardios_del_ejercicio_anterior`: partidas automáticas
  con `fecha_del_hecho` en un ejercicio anterior al de su `fecha`), para que el contador decida si reclasifica.

### 3.6 Inicio y apertura (CT-P5)

Contabilidad empieza en una **fecha de inicio contable** (`inicios.fecha`), igual o posterior a la fecha de inicio de la
empresa. Dos casos, con el mismo mecanismo:

| Caso | Cuándo | Saldos de los auxiliares | Partida de apertura del contador |
|---|---|---|---|
| **a. Desde la fecha de inicio de la empresa** | Empresa nueva en Arrancar, o se activa Contabilidad y se quiere desde el principio (el registro del core tiene los hechos desde CT-0) | Los saldos iniciales que cada módulo cargó (pregunta `contabilidad.saldos_de_auxiliares` con `proposito = 'apertura'` y la fecha de inicio) | El balance de apertura completo; las cuentas con auxiliar (Bancos, Proveedores, Activos, Caja chica…) contra la **puente** |
| **b. Desde una fecha posterior** | Empresa que ya operaba en Arrancar sin Contabilidad (o con hechos anteriores a CT-0) | Los saldos de cada auxiliar **al día anterior** a la fecha de inicio contable (misma pregunta) | Igual |

- **Activos fijos (CT-ORI-b)**: sus «saldos al corte» son el auxiliar completo (saldos iniciales, compras, mejoras, obras,
  bajas y depreciación hasta el último mes cuyo último día no pasa del corte), con la misma función que la cuadratura.
- **Compras de activos por capitalizar (CT-ORI-d)**: la apertura de Activos fijos agrega la línea
  `puente_compras_de_activos` con lo marcado como activo fijo que al corte seguía sin capitalizar (cada costo y mejora
  por su fecha; los descartes y los bienes de control, como estén al armar). Con saldo cero no va; no entra en la
  cuadratura.
- **Partidas de los auxiliares**: Contabilidad pregunta a todos y arma **una partida de apertura por módulo** (Debe o
  Haber de cada rol con su llave y su tercero, contra la puente). En el caso a, se arman **al cerrar la carga inicial**
  (aviso nuevo `empresas.carga_por_cerrar`, §4.5) y se **cancelan** al reabrirla (`empresas.carga_por_reabrir`; veto si el
  período ya está cerrado). Mientras la carga está abierta los saldos iniciales cambian libremente sin generar hechos.
  En el caso b, se arman al **iniciar** la contabilidad (la carga ya está cerrada). **[corrige el dictamen]**: el dictamen
  contabiliza el saldo inicial de Bancos como un hecho más (§4.1, «Bancos: saldo inicial»); con la pregunta no hace falta
  ningún evento de saldo inicial en ningún módulo y lo corregido antes de cerrar no deja partidas de ida y vuelta.
- **Revisión del cierre de la carga**: Contabilidad responde `empresas.revisar_cierre_de_carga` con la puente calculada
  (partida del contador + partidas que armaría por módulo). Si no da cero: hallazgo `puente_de_apertura_no_cuadra`,
  `pide_motivo`, con la diferencia y el desglose por módulo como cifras (CT-P6). Sin la partida del contador: aviso
  `sin_partida_de_apertura`. El contador validó el mecanismo (V-1).
- **Orden en el Diario** [validación 2026-11-19, V-1]: las aperturas por módulo del caso a se arman al cerrar la carga y
  pueden recibir un número mayor que automáticas de la misma fecha. En el Diario y en el Libro de Inventarios se ordena por
  `fecha`, luego **tipo `apertura` primero**, luego número. Con el número de Diario de P-3 b la apertura recibiría además
  los primeros números del ejercicio **[P-3 = b, respondida 2026-11-29]**.
- **Puente distinta de cero e impresión** [validación 2026-11-19, matiz de CT-P6]: la carga se sigue cerrando con motivo,
  como decidió el usuario; pero mientras la puente de apertura tenga saldo **no se imprimen en definitivo** el Libro de
  Inventarios ni el de Estados Financieros (error `puente_de_apertura_sin_cuadrar`; la copia sí, con la leyenda de la
  diferencia), porque un balance firmado así no es «veraz» (arts. 374 y 379) **[P-4 = sí, respondida 2026-11-29]**.
- **Saldos iniciales corregidos después de cerrar la carga** [validación 2026-11-19, V-4; corrige §7 y el dictamen
  anterior]: el pago `correccion_de_error` de Cuentas por pagar (saldo inicial cancelado «contra la apertura») va a la
  transitoria **`apertura_por_regularizar`** (de balance), no a patrimonio: la contrapartida depende de la causa (error del
  mismo año, de años anteriores o condonación, que es ingreso gravado) y solo el contador la conoce. El cierre mensual la
  muestra con saldo (`pide_motivo`) y el período 13 no se cierra con saldo salvo con motivo; el contador la reclasifica con
  una partida `correccion` o `ajuste`. Es un rol propio, no `saldos_por_regularizar` (otra causa y otra cuadratura); la
  empresa puede enlazar los dos a la misma cuenta si quiere **[P-2 = a, respondida 2026-11-29]**.
- **Eventos anteriores al inicio** que lleguen después (una factura de antes registrada tarde): con su fecha < inicio se
  contabilizan con fecha contable = inicio (regla A); el auxiliar de la apertura no los tenía, así que mayor y auxiliar
  siguen iguales.
- **Primera adopción de NIIF** (secc. 35): los ajustes de la empresa que venía con base fiscal van en una partida manual de
  tipo `apertura` contra resultados acumulados; no hay cálculo automático.

**Lo que se programó en CT-6 (2026-11-29) y difiere de la letra de este diseño o la completa:**

- **Sin migración.** La partida de apertura de un módulo es `tipo = 'apertura'` con `origen_modulo` = la clave del módulo (`bancos`,
  `cuentas-por-pagar`) y `origen_documento_id` = el id de la empresa: la base pide los dos juntos (`partidas_origen_completo`), así
  que no hizo falta relajarla. Las que escribe el contador son `apertura` sin `origen_modulo`.
- **Fecha de los saldos.** Contabilidad siempre pregunta `saldos_de_auxiliares` con `fecha` = **el día anterior al inicio contable**
  y `proposito = 'apertura'` (en el caso a es el corte de los saldos iniciales; en el b, lo que había antes de empezar). La
  partida lleva la fecha de inicio. Bancos responde `cuenta_bancaria` (saldo en libros hasta la fecha, igual que «Saldos por
  cuenta»); Cuentas por pagar responde `proveedores` (cargos menos notas con saldo al corte, neto de retenciones, por tercero y
  categoría, con las reglas de los reportes) y, solo con `apertura`, **una** línea `retenciones_de_apertura` con las retenciones por
  practicar de los saldos iniciales. Cada módulo con saldos arma **una** partida contabilizada contra la puente; sin saldos no
  arma ninguna (y el inicio igual queda con `iniciada_en`).
- **Cuándo se arman.** Al cerrar la carga (aviso `carga_por_cerrar`, caso a: si el inicio existe y aún no tiene `iniciada_en`); al
  iniciar o cambiar el inicio con la carga ya cerrada (caso b, o caso a que se inicia tras cerrar); y a pedido con
  `POST /contabilidad/inicio/aperturas` (`inicio.editar`). Como las cuentas y los enlaces solo se pueden crear **después** de
  iniciar, un inicio guardado sin los enlaces necesarios **no falla**: queda sin aperturas (`iniciadaEn: null`) y se arman con ese
  POST. El cierre de la carga sí falla si falta un enlace (`apertura_sin_enlace`, 422): deshace el cierre. Un error al armar
  (mes cerrado, cuenta inactiva) se propaga.
- **Cancelar.** `carga_por_reabrir` y el cambio de fecha o de caso del inicio **anulan** las aperturas de los módulos (cada una
  deja `anular` en la auditoría con el motivo); si el mes de alguna está cerrado, el error vetó la reapertura. Cambiar de fecha ya
  no se bloquea por esas aperturas (`hayPartidasContabilizadas` las deja fuera). Estas partidas no se anulan ni reversan a mano
  (`apertura_de_modulo_no_se_cambia_a_mano`, 422).
- **Revisión del cierre** (`empresas.revisar_cierre_de_carga`, módulo «Contabilidad»): puente = lo que la partida del contador
  (borrador, por aprobar o contabilizada; no anulada) lleva a la cuenta de la puente menos el neto de los módulos. Distinta de
  cero: `puente_de_apertura_no_cuadra` (`pide_motivo`, con el desglose por módulo); sin partida del contador:
  `sin_partida_de_apertura` (aviso); roles sin cuenta: `apertura_sin_enlace` (aviso); contabilidad «desde la carga» en otra fecha:
  `inicio_distinto_de_la_carga` (aviso; el cierre lo rechaza con `inicio_invalido`); lo que un módulo no pudo calcular
  (`pendientes`): `apertura_con_pendientes` (aviso). Cifras: el neto de cada módulo, el total, lo que lleva el contador y la
  diferencia. Sin la contabilidad iniciada no dice nada.
- **API.** `GET /contabilidad/inicio/vista-previa-de-aperturas?fecha=` (`inicio.ver`: lo que armaría cada módulo, la puente y los
  roles sin enlace; no escribe), `POST /contabilidad/inicio/aperturas`, y el Excel de la partida del contador en
  `/contabilidad/inicio/apertura/{plantilla,importar,exportar}` con `inicio.importar` e `inicio.exportar`. El `InicioDto` trae
  `iniciadaEn` e `iniciadaPor`.
- **Excel de la partida del contador.** Columnas Cuenta (código), Debe, Haber, Tercero (NIT) y Descripción; cada fila es una línea
  y todo el archivo crea **una** partida `apertura` en borrador con la fecha de inicio (la primera fila la crea, las demás le
  agregan su línea; máximo 200 líneas). Si ya hay otra partida de apertura escrita y vigente, no importa
  (`apertura_del_contador_ya_existe`). El borrador puede mover cuentas de control (la ruta ya pide `inicio.importar`); al
  contabilizarla se vuelve a exigir el permiso de cuentas de control.
- **Pendiente**: (1) **lo anterior al inicio registrado tarde**: resuelto con la regla de §5.x «Antes del inicio» (fecha = inicio
  si la apertura ya está armada); falta que el contador la confirme. **Retenciones de saldos iniciales ya pagados**: la
  apertura de Cuentas por pagar solo asienta en `retenciones_de_apertura` las de saldos iniciales que aún tienen saldo al
  corte; las de los ya pagados salen como `pendiente` de la apertura (no se sabe si se enteraron) y el contador las asienta a
  mano. Decisión provisional, a confirmar con el contador. **Candados**: quien lee el inicio con bloqueo exclusivo toma antes el
  candado de contabilizar de la empresa (mismo orden que quien contabiliza), así no hay interbloqueo. (2) **Pagos por aplicar, efectivo para pagos y notas de Bancos para Cuentas por
  pagar** no entran todavía en las respuestas a `saldos_de_auxiliares` (quedan para CT-7 y CT-11); si existieran antes del inicio
  (caso b), la puente los mostraría como diferencia. (3) **«El cierre pide motivo mientras `retenciones_de_apertura` tenga saldo»**
  es del cierre mensual (CT-7): aquí solo queda el saldo en esa cuenta y el rol; se revisa con el mayor al programar CT-7.
  (4) Si la fecha de inicio de la carga cambia estando la contabilidad «desde la carga», nada lo impide al cambiarla: la revisión
  y el cierre lo avisan (`inicio_distinto_de_la_carga`); escuchar `fecha_de_inicio_por_cambiar` y rechazar el cambio va en CT-FI-b. (5) El
  Diario ordena la apertura primero (§3.6) y P-3: son de CT-8 y CT-7.

### 3.7 Cierre mensual y cuadraturas (CT-P13)

«Revisar» arma la lista de control (como EM-2, con huella):

| Revisión | Cómo | Nivel |
|---|---|---|
| Hechos sin partida | `hechos` `con_error` del mes + eventos del registro sin hecho | `pide_motivo` |
| Partidas en borrador o por aprobar con fecha del mes | `partidas` | aviso |
| Cuadraturas | Pregunta `contabilidad.saldos_de_auxiliares` (`proposito = 'cuadratura'`, último día del mes): cada módulo da sus saldos por rol y llave; se comparan con el mayor de las cuentas enlazadas | `pide_motivo` por diferencia, con «registros tardíos» y partidas manuales en cuentas de control como explicación |
| Puentes | Puente de apertura = 0. La puente de compras de activos no se cuadra todavía (CT-ORI-d solo la informa en la apertura) | `pide_motivo` |
| Inventarios [CT-INV-a] | Inventario por tipo y puente de compras contra lo que responde Inventarios; compras sin recibir (§CT-INV.7) | `pide_motivo`; aviso |
| Depreciación y cierre cambiario | Los módulos que existan responden si el mes está cerrado (misma pregunta, con `pendientes`) | aviso |
| Documentos por asignar [V-2] | Saldo de `documentos_por_asignar` contra lo que Caja chica y Cuentas por liquidar dicen tener sin asignar (sus respuestas a `saldos_de_auxiliares` con ese rol) | `pide_motivo` por diferencia |
| Documentos sin asignar con más de 30 días [V-2] | Los módulos lo informan en `pendientes` de su respuesta (con cuántos y desde cuándo) | aviso |
| Apertura por regularizar [V-4] | Saldo de `apertura_por_regularizar` distinto de cero | `pide_motivo` |
| Reversas en un ejercicio cerrado [V-5] | Reversas del mes con líneas a `ajustes_de_ejercicios_anteriores` o a `iva_por_rectificar` | `pide_motivo` |
| Registros tardíos del ejercicio anterior [CT-P4] | §3.5 | aviso |
| Meses abiertos atrasados [art. 94 num. 4] | Hay meses abiertos que terminaron hace más de 2 meses calendario | aviso **[P-5 = sí, solo aviso, respondida 2026-11-29]** |

**Antes de revisar se reprocesa** [validación 2026-11-19, matiz de CT-P16]: «Revisar» corre primero `ReprocesarHechos` de
la empresa (todo evento contable del registro sin hecho, de cualquier fecha hasta el fin del mes, más los `con_error`), así
que después de reactivar Contabilidad ningún período se cierra sin haber procesado lo que llegó mientras estuvo apagada.
Lo que siga `con_error` después del reproceso es el hallazgo «Hechos sin partida» (`pide_motivo`), como decidió el usuario
en CT-P13: no se contradice con él, porque el bloqueo que pide el contador (no cerrar sin reprocesar) lo cumple el propio
cierre.

Cerrar guarda la revisión (hallazgos, cifras y motivo) en el período, calcula los **saldos del período** por cuenta
(`saldos_de_periodo`) y deja el período `cerrado`. No bloquea por diferencias: pide motivo (dictamen pregunta 15).

### 3.8 Cierre anual (período 13)

1. Ajustes del año en el período 13 (manuales; el diferido en fase 2).
2. **Partida de cierre** (`CerrarEjercicio`): salda cada cuenta de resultados contra «Resultado del ejercicio» (rol), con
   el 13 abierto y los 12 meses cerrados.
3. Cierra el 13 y marca el ejercicio **definitivo** si la empresa lo pide (CT-P11): los 13 períodos quedan `definitivo`
   con `definitivo_por = 'cierre_de_ejercicio'` (los ya impresos conservan `impresion`).
   Antes, la lista de control del 13 suma [validación 2026-11-19]: `apertura_por_regularizar` con saldo (`pide_motivo`,
   V-4); recordatorio del corte de proveedores (aviso, CT-P4); y **diferencias entre la base contable y la fiscal** (aviso,
   CT-P18) si algún módulo las informa por `contabilidad.bases_fiscales_y_contables` (Activos fijos, CT-11), porque bajo
   NIIF Pymes con régimen sobre las utilidades la sección 29 exige el diferido, que llega en fase 2.
4. El año siguiente arranca con los saldos de balance (no hace falta partida: el Mayor arrastra el saldo anterior de las
   cuentas de balance); se puede **imprimir** una partida de apertura del año en el Diario (solo en la impresión).
5. La reserva legal (C. Com. art. 36: al menos el 5 % de la utilidad neta; art. 37: indistribuible hasta la liquidación)
   va al aprobarse la distribución, en el año siguiente, como partida manual (validado, V-6).

### 3.9 Roles de sistema (catálogo en código; CT-P7 para la de proveedores)

| Rol | Llave | Módulo que lo usa |
|---|---|---|
| `proveedores` | Categoría de proveedor (opcional; sin llave = por omisión) | Libro de compras, Cuentas por pagar |
| `iva_credito_fiscal` | — | Libro de compras |
| `iva_no_acreditable` | — (opcional: sin enlace va al costo de la línea, H11) | Libro de compras |
| `retencion_por_pagar` | Regla de retención (las 9 de `REGLAS_DE_RETENCION`) | Libro de compras, Caja chica |
| `gasto_por_concepto` | Concepto de gasto del libro | Libro de compras |
| `documentos_por_asignar` | — | Libro de compras (destino Caja chica o Cuentas por liquidar) |
| `puente_compras_de_activos` | — | Libro de compras, Activos fijos |
| `pagos_por_aplicar`, `saldos_por_regularizar`, `efectivo_para_pagos` | — | Bancos, Cuentas por pagar |
| `cuenta_bancaria` | Cuenta bancaria | Bancos y todos los que pagan o cobran |
| `concepto_bancario` | Concepto de Bancos | Bancos |
| `isr_sobre_intereses` (**gasto** de ISR de rentas de capital; antes `isr_retenido_en_intereses`, E-3), `fondos_en_transito` | — | Bancos |
| `apertura_por_regularizar` (transitoria de balance, V-4) | — | Cuentas por pagar (pago `correccion_de_error`) |
| `iva_por_rectificar` (pasivo, V-5) | — | Libro de compras (reversa de un documento de un período declarado) |
| `caja_chica` | Fondo (opcional) | Caja chica |
| `anticipos_por_liquidar`, `cuentas_por_cobrar_a_empleados` | — | Cuentas por liquidar, Cuentas por pagar, Caja chica |
| `perdidas_no_deducibles`, `otros_ingresos` | — | Varios (faltantes, sobrantes, ajustes) |
| `puente_de_apertura` | — | Apertura |
| `activo_fijo`, `depreciacion_acumulada`, `gasto_de_depreciacion` | Clase de activo | Activos fijos |
| `construcciones_en_curso`, `resultado_en_venta_de_activos`, `perdida_en_baja_de_activos`, `iva_debito_fiscal`, `cuentas_por_cobrar_otras` | — | Activos fijos |
| `diferencial_realizado_ganancia`, `_perdida`, `diferencial_no_realizado_ganancia`, `_perdida` | — | Multimoneda |
| `isr_gasto_corriente`, `isr_por_pagar`, `isr_diferido_resultado`, `isr_diferido_activo`, `isr_diferido_pasivo` | — | Cierre anual, diferido |
| `resultado_del_ejercicio`, `resultados_acumulados`, `ajustes_de_ejercicios_anteriores`, `reserva_legal` | — | Cierre anual, correcciones |
| Los diez de inventario (`inventario`, `costo_de_ventas`, `puente_compras_de_inventario`…; CT-INV-a) | Tipo, causa o soporte | Inventarios: ver «CT-INV.4 Roles nuevos» |

Búsqueda: primero el enlace con la llave; si no hay, el del rol sin llave; si no hay, error `falta_enlace` (el hecho queda
con error y la pantalla de Enlaces lo muestra). La pantalla de Enlaces solo enseña los roles de los módulos **activos** y,
para los que llevan llave, lista los registros del otro módulo con un nombre (pregunta `contabilidad.llaves_de_enlace`,
§8: cada módulo da sus cuentas bancarias, conceptos, clases… sin que Contabilidad lea sus tablas).

### 3.10 Marco contable e impuesto diferido (fase 2)

- Marco contable `niif_pymes` / `base_fiscal` (CT-P9), **uno solo por empresa y ejercicio** [validación 2026-11-19, matiz
  de CT-P9; art. 375]: ya no es una variable de configuración sin vigencia, sino la tabla `contabilidad.marcos` (§5.11b),
  con el ejercicio desde el que rige. Solo se cambia para un ejercicio **sin partidas contabilizadas** (en la práctica, el
  siguiente); nunca dos contabilidades en paralelo **[P-6 = sí, respondida 2026-11-29]**. Sin fila, rige la variable de instalación
  `contabilidad.marco_por_omision` (`niif_pymes`). Los estados dicen el marco: «Preparados sobre base fiscal» o «NIIF para
  las Pymes (IASB), <edición>»; la edición se guarda en la fila (la tercera, de 2025, rige desde los ejercicios de 2027).
- Diferido (fase 2, CT-14): pantalla del período 13 (o trimestral) con las diferencias temporarias: las de activos fijos
  las da Activos fijos por la pregunta `contabilidad.bases_fiscales_y_contables` (base contable y fiscal por activo al
  corte); las demás se capturan a mano. Solo se ofrece con marco NIIF y régimen sobre las utilidades vigente en el
  ejercicio. Tabla reservada `diferencias_temporarias` (§5.11). La tasa (25 %, LAT art. 36) es variable de instalación.

## 4. Cambios fuera del módulo (paso CT-0, antes de Contabilidad)

### 4.1 Core (CT-0a)

- `EventoDominio` gana `id` (uuid generado al crearlo) y `version` (1 por omisión).
- Tabla **`core.registro_de_eventos`**:

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK; el id del evento |
| `numero` | bigint | no | `generated always as identity`; orden global de llegada (reproceso en orden) |
| `cuenta_id` | uuid | no | FK `core.cuentas` on delete cascade; de la transacción |
| `empresa_id` | uuid | no | FK `core.empresas` on delete cascade; de la transacción |
| `nombre` | text | no | `^[a-z0-9-]+\.[a-z_]+$` |
| `version` | smallint | no | `>= 1` |
| `datos` | jsonb | no | Los datos del evento (dinero en centavos, como el contrato) |
| `ocurrido_en` | timestamptz | no | |
| `usuario_id` | uuid | sí | De la transacción |

  Índices: `(empresa_id, nombre, numero)` y `(empresa_id, numero)`. RLS: `politicasDeSoloAgregarPorEmpresa()` (agregar y
  leer en la empresa; sin cambio ni borrado). **No se depura** mientras exista la empresa (es la fuente de la
  contabilidad; crece poco: un evento por operación). Sin `...autoria` propia (ya lleva `usuario_id`).
- `PublicadorDeEventos` (reemplaza a `PublicadorEventosEnBus` en `dependencias-compartidas.ts`): **dentro** de una unidad
  de trabajo inserta los eventos, avisa `core.eventos_registrados` y difiere el bus; **fuera** de una transacción lanza
  `PublicacionFueraDeLaTransaccion` (error de programación: así ninguna publicación queda fuera del registro).
  **Transición**: CT-0a crea `PublicadorDeEventos` y lo deja disponible en `dependencias-compartidas.ts` **junto** al de hoy;
  cada módulo cambia al nuevo en CT-0a2 o CT-0a3 al mover su publicación, y el último de esos pasos quita
  `PublicadorEventosEnBus` de las compartidas (y `PublicadorEventosTrasConfirmar` de las composiciones). Así ningún paso
  deja a un módulo publicando fuera de una transacción con un publicador que lanza.
- Contrato nuevo `core/contratos/core.contratos.ts`: aviso `core.eventos_registrados: { eventos: Array<{ id, nombre,
  version, datos, ocurridoEn }> }`.
- Los ~30 casos de uso que publican mueven `publicadorEventos.publicar(eventos)` **dentro** del callback de
  `unidadDeTrabajo.ejecutar` (cambio mecánico, con una prueba por módulo de que el evento queda en el registro y de que,
  si la transacción se deshace, no queda).
- Contrato `core/contratos/contabilidad.contratos.ts` (§8): roles (la lista de §3.9 ya con `isr_sobre_intereses`,
  `apertura_por_regularizar` e `iva_por_rectificar`), preguntas `contabilidad.estado_de_la_fecha`,
  `contabilidad.saldos_de_auxiliares`, `contabilidad.llaves_de_enlace` y `contabilidad.bases_fiscales_y_contables` (solo
  el contrato; la responde Activos fijos en CT-11).

### 4.2 Libro de compras (CT-0b)

`documento_registrado` (versión 2) agrega: `fechaDeEfecto` (emisión, o fecha de inicio para los del libro emitidos antes,
como R1), `periodoDelLibro`, `regimenIva` y `regimenIsr` de la empresa, `serie` y `numero`, `nitEmisor`, y:

- `lineas: [{ numero, conceptoId, tipo ('bien'|'servicio'), esActivoFijo, esCombustible, baseCentavos, ivaCentavos,
  ivaNoAcreditableCentavos, idpCentavos, exentoCentavos, otrosImpuestosCentavos, totalCentavos }]`;
- `retenciones: [{ retencionId, impuesto, regla, montoCentavos, fecha, constanciaNumero }]`;
- en las notas de crédito y débito, `documentoAfectado: { documentoId | facturaAnteriorId, fechaDeEfecto }` (de
  `documento_afectado_id` o `factura_anterior_id`, que ya existen), para la regla E-2 del §7 aunque la factura sea anterior
  al inicio contable y no tenga partida [validación 2026-11-19].

`documento_anulado` (versión 2) agrega `fecha` (fecha contable de la anulación: la de `anulado_en` en la zona de la
empresa), `causa` y `periodoDeclarado` (boolean). `documento_eliminado` agrega `fecha`. Libro de compras consulta
`contabilidad.estado_de_la_fecha` antes de **eliminar** (si el período contable de la partida está cerrado, error
`documento_contabilizado_en_periodo_cerrado` con «anúlelo»; el veto lo atrapa igual).

### 4.3 Bancos (CT-0c; dictamen: crítico)

Eventos (solo de movimientos **sin origen**; los que tienen `modulo_de_origen` los contabiliza su módulo):

| Evento | Cuándo | Datos |
|---|---|---|
| `bancos.movimiento_registrado` | Nota de crédito o débito, cheque sin origen | `movimientoId`, `cuentaBancariaId`, `tipo`, `fecha`, `montoCentavos`, `conceptos: [{ conceptoId, claveDeSistema, actividadDeFlujo, montoCentavos }]`, `marcadoParaCuentasPorPagar`, `interesBrutoCentavos`, `isrRetenidoCentavos`, `beneficiario`, `numero` |
| `bancos.transferencia_registrada` | Transferencia entre cuentas propias | `transferenciaId`, origen, destino, `fecha`, `montoCentavos` |
| `bancos.movimiento_anulado` | Anular | `movimientoId`, `forma` (`sin_inverso`/`con_inverso`), `fecha` (la del inverso o la de la anulación), `fechaOriginal` |
| `bancos.transferencia_anulada` | Anular transferencia | Igual |
| `bancos.movimiento_eliminado` | Eliminar lo «limpio» o blanquear un cheque | `movimientoId`, `fechaOriginal` |
| `bancos.movimiento_corregido` | Cambio de monto o fecha (notas y cheques sin origen) | Antes y después |
| `bancos.movimiento_reclasificado` | Cambio de concepto o desglose | `conceptos` antes y después, `fecha` = hoy |

**Hecho (CT-0c, 2026-12-02).** Contrato en `core/contratos/bancos-movimientos.contratos.ts`; clases en
`bancos/dominio/eventos-de-bancos.ts`; la publica `EventosDeMovimientos` (`bancos/aplicacion/eventos-de-movimientos.ts`),
dentro de la transacción de cada caso de uso. Decisiones:

- **Quién publica qué.** `movimiento_registrado`: `CrearMovimiento` y `EmitirCheque`; `transferencia_registrada`:
  `RegistrarTransferencia` (las dos notas de la transferencia **no** publican `movimiento_registrado`);
  `movimiento_anulado`: `AnularMovimiento` (siempre `con_inverso`) y `AnularCheque` (`sin_inverso` con la fecha de hoy en la
  zona de la empresa, o `con_inverso` con la fecha del inverso, también en la anulación en lote de caducos);
  `transferencia_anulada`: `AnularTransferencia`; `movimiento_eliminado`: `EliminarMovimiento` (`causa: eliminacion`),
  `BlanquearCheque` (`cheque_blanqueado`) y `EliminarTransferencia` (`transferencia_eliminada`, **un evento por nota**, con
  `transferenciaId`: §4.3 no define un evento propio de transferencia eliminada; **llevarlo al contador**);
  `movimiento_corregido`: `ActualizarMovimiento` (notas); `movimiento_reclasificado`: el paso común de reclasificar
  (`ReclasificadorDeUnMovimiento`, que usan «Reclasificar» y la aceptación de sugerencias) y también `MarcarNota` y
  `DesmarcarNota` (la marca cambia el concepto y, con él, la cuenta contable: gasto o `pagos_por_aplicar`), con `fecha` = hoy.
- **Qué no publica.** Lo que tiene `modulo_de_origen` (aunque lo pida otro módulo por una orden), el saldo inicial y todas las
  partidas de la carga inicial (la anulación de una partida de apertura sigue publicando `bancos.partida_de_apertura_anulada`
  y no `movimiento_anulado`). La regla vive en un solo lugar: `EventosDeMovimientos.aplica`.
- **Datos.** `conceptos` trae el desglose del movimiento si lo tiene (nota marcada) y si no, todo el monto a su concepto, con la
  `claveDeSistema` y la `actividadDeFlujo` del concepto; `montoCentavos` es lo que movió el banco (en intereses, el neto, con
  `interesBrutoCentavos` e `isrRetenidoCentavos`); `numero` es el de la nota o el del cheque; `marcadoParaCuentasPorPagar` sale de
  `marcadaParaModulo`. `movimiento_corregido` trae `antes` y `despues` completos. `movimiento_reclasificado` trae
  `conceptosAntes` y `conceptosDespues`; el inverso de un movimiento revertido que sigue al original **no** publica el suyo
  (su partida es la reversa de la del original).
- **`movimiento_corregido` en cheques.** Los cheques no cambian monto ni fecha después de emitirse (solo «No negociable» y «Para
  abono en cuenta», que no tienen efecto contable), así que no publican este evento.
- La anulación y la corrección publican siempre, aunque el cambio no toque lo contable (por ejemplo solo la referencia):
  Contabilidad compara `antes` y `despues`.

El **saldo inicial** no publica evento (lo da la pregunta de saldos, §3.6). Bancos responde
`contabilidad.saldos_de_auxiliares` (saldo en libros por cuenta, rol `cuenta_bancaria`; las notas marcadas para Cuentas por
pagar sin aplicar, rol `pagos_por_aplicar`) y `contabilidad.llaves_de_enlace` (cuentas y conceptos). Al anular o eliminar
consulta `contabilidad.estado_de_la_fecha`: si el período contable está cerrado, `sin_inverso` y eliminar no se ofrecen
(como hoy con los meses conciliados).

### 4.4 Cuentas por pagar (CT-0d)

- `retiro_liquidado` y `retiro_reabierto` llevan `destinoDelFaltante` (`cuenta_por_cobrar_al_custodio` / `perdida`),
  decidido por quien liquida (dictamen pregunta 9, CT-P8): columna nueva `cuentas_por_pagar.retiros_de_efectivo.
  destino_del_faltante text null` con check `(faltante > 0) = (destino_del_faltante is not null)` (migración de CxP; sin
  datos que convertir: los liquidados con faltante, si los hay, toman `perdida` y se auditan). La pantalla de liquidar
  lleva una nota junto al selector [validación 2026-11-19, CT-P8]: «Cargarlo al custodio crea una cuenta por cobrar;
  descontarlo del salario tiene los límites del Código de Trabajo. Como pérdida, no es deducible salvo que se compruebe
  un delito con denuncia».
- Documentar en el contrato que `retencionDescontadaCentavos` es **informativa** (Contabilidad no la usa).
- Responde `contabilidad.saldos_de_auxiliares` (Proveedores neto por tercero y categoría, R1; transitoria R11; efectivo
  para pagos por retiro abierto; retenciones pendientes de saldo inicial) y `contabilidad.llaves_de_enlace` (categorías).

### 4.5 Empresas (CT-0e)

Avisos nuevos dentro de la transacción de cerrar y reabrir la carga: `empresas.carga_por_cerrar` y
`empresas.carga_por_reabrir` (`{ empresaId, fechaDeInicio }`). Sin migración.

### 4.6 Caja chica, Cuentas por liquidar, Activos fijos y Multimoneda

Publican sus eventos ya diseñados cuando se programen (ya con el registro del core) y responden las dos preguntas. Ajustes:
`arqueo_registrado` y `anticipo_liquidado` con el destino de la diferencia decidido; `activos-fijos.depreciacion_reabierta`
ya no necesita un aviso previo propio: el veto del §3.2 lo cubre **[matiza el dictamen §3]**; `multimoneda.cierre_cambiario_
registrado` con el detalle por partida monetaria y su rol, separando realizado y no realizado. Caja chica y Cuentas por
liquidar responden además, con el rol `documentos_por_asignar`, el total de los documentos del libro que tienen sin asignar
a la fecha, y en `pendientes` cuántos llevan más de 30 días [validación 2026-11-19, V-2].

### 4.7 Documentos

**Hecho (CT-0f, 2026-11-23).** Corregir `diseno-cp5-reportes.md` §2.3 (dictamen §0.4): un documento eliminado **sí** estaba provisionado; eliminarlo cancela
la partida y solo se puede con el período contable abierto. Paso de documentación aparte (no entra en este commit).

## 5. Datos (esquema `contabilidad`)

Toda tabla lleva `empresa_id` (FK `core.empresas` on delete cascade), `politicaPorEmpresa()` (salvo lo dicho),
`...marcasDeTiempo` y `...autoria`. Llaves compuestas con `empresa_id` hacia tablas propias y de Empresas; destino
`<tabla>_id_empresa_unico (id, empresa_id)`; toda llave con su índice. Dinero `numeric(14,2)`. Sin alcance por registro:
quien entra a Contabilidad ve toda la contabilidad de la empresa (CT-P1 b).

### 5.1 `contabilidad.inicios` (una fila por empresa)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id` | uuid | no | PK |
| `fecha` | date | no | Fecha de inicio contable; `>=` la fecha de inicio de la empresa (dominio, por el mediador) |
| `caso` | text | no | `in ('desde_la_carga','posterior')` (§3.6) |
| `mascara` | text | no | `^9+(\.9+){3,5}$` (de 4 a 6 niveles; plantilla `9.9.99.99.999`); fija desde la primera cuenta (dominio) |
| `plantilla` | text | sí | Clave de la plantilla usada (informativa) |
| `iniciada_en`, `iniciada_por` | timestamptz, uuid | sí | Al armar la apertura del caso b, o al cerrar la carga en el caso a |
| `firma_representante` | text | sí | 1–150; nombre del propietario o representante legal que firma los estados y el Libro de Inventarios (art. 374) [validación 2026-11-19] |
| `firma_contador`, `registro_del_contador` | text, text | sí | 1–150 y 1–30; nombre y número de registro del contador; los dos o ninguno. Sin datos, la impresión deja las líneas de firma en blanco |

Los firmantes se capturan en «Inicio de la contabilidad» (`inicio.editar`) y se pueden cambiar en cualquier momento (cada
impresión copia los nombres que tenía: §5.9); no se audita como borrado porque nada se pierde.

### 5.2 `contabilidad.cuentas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `codigo` | text | no | Cumple la máscara (dominio); único `cuentas_codigo_unico (empresa_id, codigo)` |
| `nombre` | text | no | 1–150 recortado; único `(empresa_id, padre_id, nombreNormalizado(nombre))` |
| `padre_id` | uuid | sí | FK compuesta `(padre_id, empresa_id) → cuentas`; nulo solo en el nivel 1; check `padre_id <> id` |
| `nivel` | smallint | no | `between 1 and 6`; = segmentos del código |
| `es_de_detalle` | boolean | no | Solo las de detalle reciben líneas; una cuenta con hijas no es de detalle (disparador `cuentas_hoja_de_detalle`) |
| `naturaleza` | text | no | `in ('deudora','acreedora')` |
| `tipo` | text | no | `in ('balance','resultados')`; igual al del padre (dominio) |
| `rubro` | text | sí | Rubro de estado financiero: lista cerrada en un check (`cuentas_rubro_valido`), la de abajo; obligatorio en las de detalle; el rubro debe ser del `tipo` de la cuenta (dominio); `corriente boolean` aparte para activo y pasivo |
| `corriente` | boolean | sí | Solo en rubros de activo o pasivo |
| `clase_de_flujo` | text | sí | `in ('efectivo','operacion','inversion','financiamiento','ninguna')`; para el flujo indirecto; obligatorio en las de detalle de balance |
| `es_monetaria` | boolean | no | `default false`; para Multimoneda |
| `moneda_id` | uuid | sí | FK `core.monedas`; nulo = quetzales |
| `pide_tercero`, `pide_centro_de_costo` | boolean | no | `default false`; la línea exige tercero o localidad/departamento |
| `es_de_control` | boolean | no | `default false`; la marcan los enlaces de roles de auxiliar (dominio) y el contador |
| `tratamiento_fiscal` | text | no | `in ('deducible','no_deducible','exento','costo_de_renta_exenta','renta_de_capital','no_aplica')`, `default 'no_aplica'`; solo en resultados. `costo_de_renta_exenta`: costos y gastos de rentas exentas o no afectas, en cuentas separadas (LAT art. 23); `renta_de_capital`: intereses, dividendos y su ISR, que tributan aparte de las actividades lucrativas (LAT título IV) [validación 2026-11-19, V-7] |
| `activa` | boolean | no | `default true`; inactivar exige saldo cero y sin enlaces (dominio) |

Índices: `cuentas_id_empresa_unico`, `(empresa_id, padre_id)`, `(empresa_id, codigo text_pattern_ops)` (búsqueda por
prefijo). Eliminar: solo sin líneas, hijas ni enlaces (las llaves `no action` lo hacen cumplir; el error se traduce).

**Lo que se programó en CT-1 (2026-11-23) y difiere de la letra de este diseño:**

- La inactivación usa la columna `activo` (convención del generador y del resto del sistema), no `activa`; se inactiva y
  reactiva con `PUT …/:id` y `activo`, con auditoría (`auditarCambioDeEstado`), sin rutas `/inactivar` ni `/reactivar`.
- La **cuenta superior sale del código**: `padre_id` y `nivel` se calculan con la máscara (el código sin su último grupo
  es el de la cuenta superior, que debe existir). No se escribe `padre_id` ni en el formulario ni en el Excel; las filas
  del Excel van de arriba hacia abajo. El código no se cambia después de crear la cuenta.
- `corriente` es `boolean not null default false` (no nulo): el dominio solo admite `true` en rubros de activo y de pasivo.
- `moneda_codigo char(3)` (FK a `core.monedas.codigo`, que no usa uuid) existe como columna, nula = quetzales; Multimoneda
  la expone en su paso. No se acepta aún por la API.
- `nivel`, `cuentas_nivel_sin_padre` y `cuentas_detalle_con_rubro` (detalle sin rubro) son restricciones adicionales de la
  base. El nombre único es `(empresa_id, coalesce(padre_id, 0), nombreNormalizado(nombre))`: las cuentas de primer nivel
  también se comparan entre sí.
- Quedan para los pasos que crean lo que revisan: inactivar «solo con saldo cero y sin enlaces» y «cambiar naturaleza o
  tipo solo sin líneas» (CT-2 y CT-3), y «cambiar la fecha de inicio solo sin partidas contabilizadas» (CT-3).
- `iniciada_en`/`iniciada_por` existen en `inicios` y se llenan al armar la apertura (CT-6). La fecha de inicio contable
  se valida contra la carga inicial por el mediador: «desde la carga» = fecha de inicio de la empresa; «posterior» = después
  de ella y con la carga cerrada (`carga_inicial_abierta`).
- La auditoría permanente de `contabilidad.cuentas` y `contabilidad.inicio` entró en `0001` (el resto, en CT-3).
- `GET /contabilidad/plantillas` y `contabilidad.plantillas.disponibles` son de CT-1p.

**Rubros** (lista completa tras la validación 2026-11-19, V-7; los nuevos en cursiva):

| Tipo | Grupo | Rubros |
|---|---|---|
| balance | Activo | `efectivo`, `cuentas_por_cobrar`, _`cuentas_por_cobrar_partes_relacionadas`_, _`anticipos_a_proveedores`_, `inventarios`, `impuestos_por_recuperar`, `gastos_anticipados`, _`inversiones`_, `propiedad_planta_y_equipo`, _`propiedades_de_inversion`_, `intangibles`, `activos_biologicos`, `impuesto_diferido_activo`, `otros_activos` |
| balance | Pasivo | `proveedores`, _`cuentas_por_pagar_partes_relacionadas`_, `prestamos_corto_plazo`, `impuestos_por_pagar`, `retenciones_por_pagar`, _`beneficios_a_empleados`_ (indemnización, aguinaldo, bono 14, vacaciones), _`ingresos_diferidos`_ (anticipos de clientes y cobros por adelantado), `otras_cuentas_por_pagar`, `provisiones`, `prestamos_largo_plazo`, `impuesto_diferido_pasivo`, `otros_pasivos` |
| balance | Patrimonio | `capital`, _`aportes_para_futuras_capitalizaciones`_, `reservas`, _`superavit_por_revaluacion`_ (su movimiento del año sale como otro resultado integral, secc. 5 y 17.15B), `resultados_acumulados`, `resultado_del_ejercicio` |
| resultados | — | `ingresos_ordinarios`, `costo_de_ventas`, _`costo_de_produccion`_ (para los módulos de rubro), `gastos_de_venta`, `gastos_de_administracion`, `otros_ingresos`, `otros_gastos`, _`cambio_en_valor_razonable_de_activos_biologicos`_, `ingresos_financieros`, `gastos_financieros`, `diferencial_cambiario`, `impuesto_sobre_la_renta` |

El grupo (activo, pasivo o patrimonio) se deduce del rubro; el dominio valida que `corriente` solo vaya en activo y pasivo.
La transitoria `documentos_por_asignar` se enlaza a una cuenta de rubro `efectivo` (o `cuentas_por_cobrar` si la mayoría
son anticipos) y clase de flujo `efectivo`: su saldo acreedor se **resta** de Caja chica en el balance, no sale como pasivo
[validación 2026-11-19, V-2]; la plantilla la sugiere así. El inventario en proceso es `inventarios`.

### 5.3 `contabilidad.enlaces`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `rol` | text | no | Check con la lista de §3.9 |
| `llave` | text | sí | El id del registro del otro módulo (uuid como texto) o la regla de retención. **Sin llave foránea**: vive en módulos que no están en `dependeDe` (PLAN §3.2) |
| `llave_nombre` | text | sí | El nombre con que se mostró al enlazar (para la pantalla si el registro se borró) |
| `cuenta_id` | uuid | no | FK compuesta a `cuentas`; de detalle y activa (dominio) |

Único `enlaces_rol_llave_unico (empresa_id, rol, coalesce(llave, ''))`. Índice `(cuenta_id)`. Cambiar un enlace solo
afecta lo que se contabilice después (se audita, §9.2).

**Lo que se programó en CT-2 (2026-11-23) y difiere de la letra de este diseño:**

- Migraciones `0003_ct2_enlaces` (la tabla) y `0004_ct2_auditoria_permanente_de_enlaces` (`--custom`: el catálogo de
  auditoría permanente del core); el `0002_ct2_enlaces` de §5.12 ya estaba tomado por una corrección de CT-1.
- Se suman `check` a la tabla: `rol` en la lista cerrada de §3.9, `llave` no vacía y `(llave is null) = (llave_nombre is null)`.
- El catálogo de roles con sus metadatos vive en `dominio/roles-de-enlace.ts` (nombre, módulos que lo usan, si lleva llave y
  cómo se llama, si es de auxiliar); los nombres de los roles siguen en `core/contratos/contabilidad.contratos.ts`. Todos los
  roles con llave la admiten **opcional**: sin llave el enlace rige para todo el rol (así lo dice la búsqueda de §3.9).
- Roles de **auxiliar** (su cuenta queda `es_de_control` al enlazar). **Criterio del contador (2026-11-23)**: un rol es de
  auxiliar solo si (1) un módulo responde su saldo por rol y llave en `saldos_de_auxiliares`, (2) ese módulo registra lo que
  lo aumenta y lo que lo extingue, y (3) en la operación normal nadie necesita partida manual en la cuenta; si el contador la
  salda a mano como parte de su trabajo, no es de control y se vigila con «saldo distinto de cero» en el cierre. Son:
  `proveedores`, `retencion_por_pagar`, `documentos_por_asignar`, `pagos_por_aplicar`, `efectivo_para_pagos`,
  `cuenta_bancaria`, `caja_chica`, `anticipos_por_liquidar`, `activo_fijo`, `depreciacion_acumulada` y
  `construcciones_en_curso`. Sin marca: `saldos_por_regularizar` (nace de un ajuste de CxP `compensado_con_otra_cuenta` y el
  contador lo salda con partida manual: su control es como el de `apertura_por_regularizar`, CxP no lo responde en
  `proposito = cuadratura` y el cierre da `pide_motivo` mientras tenga saldo; la «transitoria R11» de §4.4 es
  `pagos_por_aplicar`, no este rol), `cuentas_por_cobrar_a_empleados` (ningún módulo registra su recuperación; control
  sustituto: la cuenta pide tercero; se marca cuando exista Planilla), `iva_credito_fiscal` (la liquidación mensual es partida
  manual normal; se revisa con el movimiento Debe del mes, dato propio que falta en el contrato), `puente_de_apertura` (su
  control es dejarlo en 0) y `iva_por_rectificar`, `apertura_por_regularizar` y `retenciones_de_apertura`. `puente_compras_de_activos` es de control solo
  con Activos fijos activo (pendiente: marcarla al activarlo). `retencion_por_pagar` cuadra así: mayor = retenido vigente −
  enterado vigente (no «constancias no enteradas»; la responde Libro de compras); multas e intereses van a gasto propio.
  Desmarcarla es editar la cuenta (el aviso al desmarcar es de la pantalla, CT-2c).
- **Cuenta general obligatoria** (`generalObligatoria`, dictamen del contador 2026-11-23): en `proveedores` y `caja_chica` la
  llave del hecho puede venir vacía (proveedor sin categoría, o con la categoría borrada; caja chica sin fondo) y una
  categoría nueva nace sin enlace, así que la cuenta general se exige siempre y las de cada categoría o fondo son opcionales;
  sin ella esos documentos terminan en `falta_enlace`. Corrige a §3.9, que los daba por opcionales.
- **Roles según la operación** (`segunOperacion`, mismo dictamen): `iva_credito_fiscal` (solo con derecho a crédito fiscal),
  `retencion_por_pagar` (quien retiene ISR o IVA según su operación; no se infiere de `agenteDeRetencionIva`, que solo habla
  del IVA), `isr_diferido_resultado`, `isr_diferido_activo` y `isr_diferido_pasivo` (NIIF con régimen sobre utilidades, fase 2) y
  `reserva_legal` (solo sociedades, C. Com. art. 36). No cuentan como faltantes ni impiden el «todo enlazado», pero la pantalla
  no dice que todo está bien mientras alguno siga sin cuenta: lo muestra como «según su operación» y se exige al llegar el
  primer hecho, que queda con error visible. `iva_no_acreditable` es la única opcional (va al costo de la línea).
- **Retenciones de apertura** (decisión del usuario, opción A del contador): rol `retenciones_de_apertura` (Cuentas por pagar),
  de balance, sin auxiliar ni llave, «según su operación» (no toda empresa retiene; no es faltante obligatorio), en cuenta aparte, para lo retenido antes del inicio y aún no enterado. El contador lo
  salda al enterar; no es de control y el cierre da `pide_motivo` mientras tenga saldo (como `apertura_por_regularizar`).
  Cuentas por pagar responde `retenciones_por_practicar` en `saldos_de_auxiliares` solo con `proposito = apertura`, nunca en
  `cuadratura`: así la cuenta de `retencion_por_pagar` cuadra exacto con Libro de compras. Aún no hay quien responda esa pregunta
  ni cierre contable; se programan con CT-3.
- API: `GET /contabilidad/enlaces` (los roles de los módulos activos con sus enlaces), `GET …/llaves/:rol`, `PUT …/:rol`
  (`{ llave, cuentaId }`: crea el enlace o cambia su cuenta) y `DELETE …/:enlaceId`; `…/exportar`, `…/plantilla` y
  `…/importar`. Cambiar o quitar un enlace exige `contabilidad.enlaces.editar` (no hay permisos `crear` ni `eliminar`, §9.1).
  Solo el cambio de cuenta de un enlace existente y el quitar se auditan (`corregir` y `quitar`); crear no.
- La llave se valida contra lo que ofrecen los módulos activos (`contabilidad.llaves_de_enlace`) al guardar: si ninguno la
  ofrece, `enlace_invalido`. Respuestas: **Bancos** (`cuenta_bancaria`: sus cuentas; `concepto_bancario`: sus conceptos),
  **Libro de compras** (`retencion_por_pagar`: las 9 reglas con su nombre; `gasto_por_concepto`: sus conceptos de gasto) y
  **Cuentas por pagar** (`proveedores`: las categorías de proveedor de Terceros). El resto de los roles con llave
  (`caja_chica`, `activo_fijo`…) las responderán Caja chica y Activos fijos en CT-11.
- Excel: columnas `Rol` (por su nombre), `Llave` (por su nombre, vacía = todo el rol) y `Cuenta` (por su código).
- Se cierra lo que CT-1 dejó pendiente de «sin enlaces»: una cuenta enlazada no se inactiva ni deja de ser de detalle
  (`cuenta_con_enlaces`, 422); la eliminación la impide la llave foránea (409). Los errores `cuenta_inactiva` y
  `cuenta_no_es_de_detalle` salen al enlazar una cuenta de mayor o inactiva. «Saldo cero» (inactivar) sigue siendo de CT-3.

### 5.4 `contabilidad.periodos`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id`, `ejercicio`, `mes` | uuid, smallint, smallint | no | PK; `mes between 1 and 13` |
| `desde`, `hasta` | date | no | Del mes; el 13: 31/12 a 31/12 |
| `estado` | text | no | `in ('abierto','cerrado','definitivo')` |
| `cerrado_en`, `cerrado_por` | timestamptz, uuid | sí | `(estado <> 'abierto') = (cerrado_en is not null)` |
| `revision` | jsonb | sí | Hallazgos y cifras del último cierre (como EM-2) |
| `motivo_de_cierre` | text | sí | 1–500 |
| `veces_reabierto` | smallint | no | `default 0`; el motivo de cada reapertura va en la auditoría |
| `definitivo_por` | text | sí | `in ('impresion','cierre_de_ejercicio')`; check `(estado = 'definitivo') = (definitivo_por is not null)` [validación 2026-11-19, E-1] |
| `impresion_id` | uuid | sí | FK compuesta a `impresiones` (la que lo hizo definitivo); checks `definitivo_por is distinct from 'impresion' or impresion_id is not null` y `impresion_id is null or estado = 'definitivo'` |

Reemplaza el check anterior `(estado = 'definitivo') = (impresion_id is not null or mes = 13)`, que dejaba el 13 siempre
definitivo y no dejaba marcar definitivos los meses al cerrar el ejercicio sin imprimir (E-1). Nunca se borra.

### 5.5 `contabilidad.partidas`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `numero`, `anio_de_numero` | integer | sí | Correlativo `contabilidad.partidas` por ejercicio (`core.correlativos`); `(numero is null) = (estado in ('borrador','por_aprobar'))`; único parcial `(empresa_id, anio_de_numero, numero) where numero is not null` |
| `tipo` | text | no | `in ('diario','ajuste','reclasificacion','apertura','cierre','correccion','automatica')` |
| `estado` | text | no | `in ('borrador','por_aprobar','contabilizada','anulada')` |
| `fecha` | date | no | Fecha contable |
| `fecha_del_hecho` | date | sí | Solo automáticas; `fecha >= fecha_del_hecho` salvo apertura |
| `ejercicio`, `mes` | smallint | no | FK `(empresa_id, ejercicio, mes) → periodos`; coherentes con `fecha` (check: `ejercicio = extract(year from fecha)`; el 13 solo con `fecha` 31/12) |
| `glosa` | text | no | 1–500 |
| `total` | numeric(14,2) | no | Σ debe (= Σ haber); `>= 0`; para listar sin sumar líneas |
| `es_conciliatoria` | boolean | no | `default false`; manual con líneas en cuentas de control (CT-P12) |
| `hecho_evento_id` | uuid | sí | FK `(empresa_id, hecho_evento_id) → hechos`; `(tipo = 'automatica') = (hecho_evento_id is not null)` salvo las aperturas de módulo, que llevan `origen_modulo` |
| `origen_modulo`, `origen_documento_id` | text, uuid | sí | Para buscar «la partida del documento X»; juntos o ninguno; sin llave |
| `reversa_de_id` | uuid | sí | FK compuesta a `partidas`; único parcial (una reversa por partida) |
| `respaldo_archivo_id` | uuid | sí | FK `core.archivos` (`recurso_dueno = 'contabilidad.partidas'`); único parcial |
| `referencia_de_respaldo` | text | sí | 1–150 (p. ej. «Contrato de arrendamiento del 3/1/2026»); el documento fehaciente cuando no se adjunta (C. Com. art. 381). **[P-1 = b, respondida 2026-11-29]**: con P-1 b, al contabilizar una manual de tipo `diario` se exige `respaldo_archivo_id` o `referencia_de_respaldo` (error `partida_sin_respaldo`, en el dominio y en `partida_al_contabilizar`); en `ajuste`, `reclasificacion`, `cierre`, `correccion` y `apertura` sigue opcional. La columna va en CT-3 con cualquier respuesta |
| `numero_de_diario` | integer | sí | **[P-3 = b, respondida 2026-11-29]** (solo con P-3 b; migración de CT-7): correlativo del Diario por ejercicio que se da **al cerrar el mes**, en orden de `fecha`, aperturas primero y `numero`; único parcial `(empresa_id, ejercicio, numero_de_diario)`. Las del período 13 lo reciben al cerrar el 13. El número interno `numero` no cambia |
| `enviada_por`, `aprobada_por`, `aprobada_en` | uuid, uuid, timestamptz | sí | `aprobada_por <> enviada_por` salvo permiso `aprobar-propias` (dominio) |
| `anulada_en`, `anulada_por`, `motivo_de_anulacion` | | sí | `(estado = 'anulada') = (los tres no nulos)`; motivo 1–500 |

Índices: `(empresa_id, fecha, numero)` (Diario), `(empresa_id, estado) where estado in ('borrador','por_aprobar')`,
`(empresa_id, origen_modulo, origen_documento_id) where origen_documento_id is not null`, `(hecho_evento_id)`,
`(reversa_de_id)`.

**Lo que se programó en CT-3 (2026-11-25) y difiere de la letra de este diseño:**

- Migraciones `0005_ct3_periodos_y_partidas` (`periodos`, `partidas`, `lineas_de_partida`) y `0006_ct3_disparadores_y_auditoria`
  (`--custom`: los cinco disparadores de §5.10 y la auditoría permanente de `contabilidad.partidas` y `contabilidad.periodos`).
  Corre antes de CT-4: `hecho_evento_id` es una columna sin llave foránea (la llega con `hechos`).
- **No hay `reversada_por`**: la reversa apunta a su original con `reversa_de_id` y la original lo deduce. El único parcial de
  la reversa vale solo para las no anuladas (`partidas_una_reversa_vigente`): si se anula la reversa, la original se puede
  reversar de nuevo. Anular una partida que ya tiene reversa viva da `partida_ya_reversada`.
- **Sin las columnas de Multimoneda** en las líneas (`moneda_id`, `monto_original`, `tipo_de_cambio`): el diseño decía
  `moneda_id uuid`, pero `core.monedas` se identifica por su código; llegan con CT-11.
- La reversa manual es de tipo `correccion` (la glosa es «Reversa de la partida N: motivo», con el motivo de hasta 450
  caracteres), con la fecha pedida u hoy (nunca futura) en un período abierto; no copia el origen de la original.
- Contabilizar: con `contabilidad.partidas.requieren_aprobacion` el borrador pasa por «por aprobar» (error
  `aprobacion_requerida`); una por aprobar solo la hace efectiva quien la aprueba (`aprobar`). Enviar y aprobar no se
  bloquean si la empresa no pide aprobación. Aprobar la propia exige `aprobar-propias` y deja `autorizar` en la auditoría.
- El número sale de `core.correlativos` con la clave `contabilidad.partidas` y **siempre se reinicia por año**, sin mirar la
  variable de reinicio de la empresa. Se revisa todo (cuadre, cuentas, período) antes de gastar el número.
- El respaldo (PDF o foto) solo se adjunta al borrador (`POST …/:id/respaldo`, se abre con `GET …/:id/respaldo` y `partidas.ver`);
  reemplazarlo borra el anterior y deja `adjuntar` en la auditoría. La **regla «respaldo obligatorio en `diario`» (P-1)** no
  se programó: la columna `referencia_de_respaldo` ya existe y la regla es una línea del dominio y del disparador
  `partida_al_contabilizar`.
- El disparador `periodo_al_cambiar` mira solo los períodos que existen: como nacen al necesitarlos, cerrar un mes con
  uno anterior sin crear no lo detecta; `CerrarPeriodo` (CT-7) debe crear los meses del ejercicio hasta el cierre.
- Las partidas manuales no se rechazan por ser anteriores a la fecha de inicio contable (el diseño no lo dice); solo la de
  tipo `apertura` exige la fecha de inicio. Pendiente de decidir con el contador.
- API de CT-3: `GET/POST /contabilidad/partidas`, `GET/PUT/DELETE …/:partidaId`, `POST …/enviar|aprobar|devolver|
  contabilizar|anular|reversar|respaldo` y `GET …/:partidaId/respaldo`. Falta `GET …/por-documento` (lo usan las fichas de
  otros módulos, CT-5c). Permisos: `partidas.ver`, `.crear` (también enviar y respaldo), `.contabilizar`, `.aprobar`
  (también devolver), `.aprobar-propias`, `.anular`, `.reversar` y `.en-cuentas-de-control`.

### 5.6 `contabilidad.lineas_de_partida`

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `id` | uuid | no | PK |
| `partida_id` | uuid | no | FK compuesta **on delete cascade** (solo se borra un borrador) |
| `numero` | smallint | no | Único `(partida_id, numero)` |
| `cuenta_id` | uuid | no | FK compuesta a `cuentas` (no action) |
| `debe`, `haber` | numeric(14,2) | no | `default 0`; `>= 0`; check `(debe = 0) <> (haber = 0)` (uno de los dos, no ambos) |
| `descripcion` | text | sí | 1–300 |
| `tercero_id` | uuid | sí | FK `terceros.terceros` (por cuenta; la base no cruza de cuenta porque RLS de Contabilidad es por empresa y la del tercero por cuenta: el dominio lo verifica al leer) |
| `cuenta_bancaria_id`, `activo_id`, `documento_id` | uuid | sí | Auxiliares de otros módulos, **sin llave** (no están en `dependeDe`) |
| `localidad_id`, `departamento_id` | uuid | sí | FK compuestas a `empresas.localidades` y `empresas.departamentos` |
| `moneda_id`, `monto_original`, `tipo_de_cambio` | uuid, numeric(14,2), numeric(14,6) | sí | Los tres o ninguno; para Multimoneda |

Índices: `(cuenta_id, partida_id)` (Mayor), `(empresa_id, tercero_id) where tercero_id is not null`, parciales de
localidad y departamento.

### 5.7 `contabilidad.hechos` (bandeja)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id`, `evento_id` | uuid | no | PK; FK `evento_id → core.registro_de_eventos` |
| `nombre` | text | no | Copia del nombre (para filtrar sin unir) |
| `fecha_del_hecho` | date | no | La que la regla sacó del evento |
| `estado` | text | no | `in ('pendiente','contabilizado','sin_partida','con_error','anterior_al_inicio')`; `pendiente` solo si la contabilización se difiere al reproceso (importaciones grandes, R-3) |
| `error_codigo`, `error_detalle` | text | sí | `(estado = 'con_error') = (error_codigo is not null)` |
| `intentos` | smallint | no | `default 1` |
| `procesado_en` | timestamptz | no | |

Índices: `(empresa_id, estado, fecha_del_hecho) where estado in ('pendiente','con_error')`, `(empresa_id, nombre, fecha_del_hecho)`.
Nunca se borra (políticas de agregar, leer y cambiar; sin borrar).

**Lo que se programó en CT-4 (2026-11-29) y difiere de la letra de este diseño:**

- Migración `0007_ct4_hechos`: la tabla, su llave a `core.registro_de_eventos` y la llave foránea
  `partidas_hecho_fk (empresa_id, hecho_evento_id) → hechos`. RLS con leer, agregar y cambiar (sin borrar).
- **El hecho se anota antes que la partida**: queda `pendiente` dentro de la misma transacción y, si la partida sale, pasa a
  `contabilizado`; si falla con un error esperado de Contabilidad, el punto de guardado (`aislar`) deshace solo la partida y
  el hecho queda `con_error` con su código. Un fallo inesperado (la base) sigue de largo y deshace la operación entera.
- **Reglas** (Strategy): una clase por nombre de evento en `dominio/hechos/reglas/`, puras (sin base), reunidas en
  `catalogoDeReglasDeContabilizacion()`. Hoy: Libro de compras (`documento_registrado` v2, `documento_anulado` v2,
  `documento_eliminado` v2) y Cuentas por pagar (los tres de documentos sin partida, pagos, ajustes, reintegros y retiros).
  El resto (Bancos, Caja chica, Cuentas por liquidar, Activos fijos, Multimoneda) llega con CT-5 y CT-11.
- **Origen de la partida** (`origen_modulo`, `origen_documento_id`): el recurso del otro módulo (`libro-de-compras.documentos`,
  `cuentas-por-pagar.pagos`, `.ajustes`, `.reintegros`, `.retiros`, `.liquidaciones-de-retiros`) y su id. Cancelar o reversar
  toma **todas las partidas vigentes del origen** (contabilizadas, que no son reversas y no están reversadas). Reaplicar un
  pago (`pago_reaplicado`) queda `sin_partida`: un pago es de un solo proveedor y de una sola categoría, así que la cuenta
  de Proveedores no cambia.
- **Cancelar o reversar**: `cancelar` anula la original si su período está abierto; si está cerrado o definitivo es veto
  (`periodo_contable_cerrado` / `periodo_definitivo`, fuera del `aislar`, así que deshace la operación del otro módulo),
  salvo `sinVeto` (anulación del libro por error de captura o por no ser de la empresa), que reversa. `reversar` siempre
  crea otra partida automática con `reversa_de_id`, líneas inversas y fecha = primer día abierto desde la fecha del evento
  (nunca anterior a la original). El **reproceso no veta**: lo que en línea habría sido veto se vuelve reversa. Anular y
  reversar dejan `anular` en la auditoría con el nombre del evento en el motivo.
- **V-5**: el evento `documento_anulado` trae `periodoDeclarado` y la reversa manda a `iva_por_rectificar` las líneas de la
  cuenta de `iva_credito_fiscal`; si el ejercicio de la partida tiene el período 13 cerrado o definitivo, las líneas de
  cuentas de resultados van a `ajustes_de_ejercicios_anteriores`. Sin esos enlaces, el hecho queda `con_error: falta_enlace`.
- **Fecha contable**: `max(fecha del hecho, primer día abierto)`; la partida guarda las dos. Los meses que aún no existen
  nacen abiertos. `es_conciliatoria` no se marca en las automáticas (queda para el cierre, CT-7, comparar las dos fechas).
- **Antes del inicio** (§3.2 contra §3.6, resuelto en la corrección de CT-6, **confirmado por `contador-guatemala`, 2026-12-21**):
  con la fecha del hecho anterior al inicio, si las aperturas de los módulos **aún no están armadas** el hecho queda
  `anterior_al_inicio` sin partida (la apertura lo recoge en los saldos al día anterior); si **ya están armadas**, una
  partida registrada tarde se contabiliza con fecha contable = fecha de inicio (`ContextoDeReglas.aperturaArmada`,
  `planDesdeElInicio`; el hecho conserva su fecha real). Así el mayor de Proveedores recibe lo que la apertura no tenía y
  el saldo al corte del auxiliar cuadra. Las cancelaciones anteriores al inicio solo deshacen la partida vigente del origen (la registrada tarde), nunca con fecha anterior al inicio; si no hay partida vigente, no se contabilizan (confirmado por `contador-guatemala`, 2026-12-21).
  Si el gasto es material y corresponde a un ejercicio anterior, el contador lo reclasifica a
  `ajustes_de_ejercicios_anteriores`. La fecha contable no lo hace deducible en el año del inicio; eso se revisa en la
  conciliación fiscal.
  Lo confirmado el 2026-12-21 sobre las cancelaciones vale para las de fecha anterior al inicio; las posteriores, de algo
  que recogió la apertura, llevan partida desde CT-ORI-h («Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones», decisión 3).
- **Procesar a la vez**: `buscarBloqueando` toma un `pg_advisory_xact_lock` por empresa y evento antes de leer el hecho, así
  dos reprocesos simultáneos no duplican la partida (el segundo ve el estado que dejó el primero).
- **E-2 y facturas anteriores al inicio** (CT-FI, A6): `documentoAfectado.fechaDeEfecto` es la emisión real de la factura
  afectada. Si la factura está en el libro, se compara con la fecha en que se contabilizó (la mayor entre su emisión y el
  inicio de la empresa); si es del sistema anterior, con su emisión. La nota va a `otros_ingresos` solo si ese año está
  cerrado o es anterior al del inicio contable; si no, rebaja el gasto.
- **Pendiente (decidir con el arquitecto y el contador): categoría del proveedor.** La llave de `proveedores` sale de la
  categoría que el proveedor tiene en Terceros **al contabilizar**, no de la del momento del hecho. Si el proveedor cambia de
  categoría (p. ej. local 2101 a exterior 2102) entre su factura y su pago, la factura abona 2101 y el pago carga 2102: Cuentas
  por pagar dice que debe 0 pero cada cuenta queda con un saldo; un reproceso viejo también toma la categoría nueva. Además,
  «una sola categoría» deja de ser cierta para `pago_reaplicado`. Opciones: que el evento lleve la categoría del momento, o
  que el cambio de categoría produzca una reclasificación. No se resolvió en CT-4.
- **Proveedores**: la línea lleva el tercero del proveedor y su categoría es la llave del enlace (sin enlace propio, el
  general). El evento trae el id del **proveedor de Terceros** (`terceros.proveedores`), no el del tercero.
- **Lo que quedó fuera de CT-4** (pendiente, anotado): (1) `retiro_liquidado` con faltante y `retiro_reabierto` con faltante
  necesitan `destinoDelFaltante`, que es de CT-0d (migración de Cuentas por pagar y selector del cliente): la regla ya existe
  y resuelto en la revisión de CT-0d (ver «CT-0d programado»); (2)
  `reintegro_registrado` (y `retiro_liquidado`) ya traen `cuentaBancariaId` del depósito y la línea la usa como llave y
  auxiliar (resuelto después de la revisión); (3) **resuelto** (revisión de CT-4): si una baja no encuentra partidas vigentes y el registro
  tiene el alta del mismo origen sin hecho, `pendiente` o `con_error` (desde el inicio), la baja queda `con_error:
  alta_por_contabilizar` y el reproceso, que va por número, contabiliza el alta y luego la cancela (límite: mira hasta
  `LIMITE_DE_REPROCESO` eventos pendientes); y **candado por empresa** (`pg_advisory_xact_lock` «contabilizar») al empezar
  `ProcesarEventos` (solo si trae eventos que Contabilidad contabiliza) y `ReprocesarHechos`, antes de tocar períodos o el
  correlativo, para que un reproceso y una operación en línea no se interbloqueen; el reintegro en efectivo carga
  `efectivo_para_pagos` (de Cuentas por pagar) y no `caja_chica` (de un módulo que puede estar apagado y sin fondo que lo
  explique): **llevarlo al contador** para decidir si prefiere un rol propio de caja o efectivo recibido;
  (4) `documento_registrado` v2 omite `retencionId` y `constanciaNumero` (la constancia nace después y nadie los usa aquí).
- **CT-0a3 hecho** (2026-12-02): Bancos, Caja chica, Cuentas por liquidar y Activos fijos publican **dentro** de su transacción
  con `publicadorDeEventos`; se quitó `PublicadorEventosTrasConfirmar` (los avisos de Caja chica publican en la transacción del
  que avisa). **Interpretación conservadora**: `PublicadorEventosEnBus` **no** se quitó de `dependencias-compartidas.ts`, porque
  es el bus en memoria que usa `PublicadorDeEventos` por dentro, y el campo `publicadorEventos` sigue para los módulos que nadie
  contabiliza todavía y que publican fuera de una transacción (Terceros, Empresas, Inventarios y Libro de ventas); se quita cuando
  esos pasen al nuevo publicador. Los 7 eventos de movimientos de §4.3 los publicó CT-0c (2026-12-02).
- **CT-0a2 hecho solo para Libro de compras y Cuentas por pagar** (los que Contabilidad contabiliza): publican **dentro** de
  su transacción con `publicadorDeEventos` (`ejecutarYPublicar` en Cuentas por pagar). Terceros y Empresas siguen con el bus
  de después de confirmar hasta que algo los contabilice. **CT-0b hecho**: `libro-de-compras.documento_registrado` v2
  (`fechaDeEfecto`, `periodoDelLibro`, `regimenIva`, `regimenIsr`, `serie`, `numero`, `nitEmisor`, líneas, retenciones y
  `documentoAfectado`), `documento_anulado` v2 (`fecha`, `causa`, `periodoDeclarado`) y `documento_eliminado` v2 (`fecha`).
  La consulta `contabilidad.estado_de_la_fecha` antes de eliminar quedó hecha en CT-5.
- API: `GET /contabilidad/hechos` (estado, nombre, fechas, página) con `contabilidad.hechos.ver` y
  `POST /contabilidad/hechos/reprocesar` (`contabilidad.hechos.reprocesar`; hasta 2,000 eventos por pasada). La lista de
  partidas acepta `origenDocumentoId` (junto con `origenModulo`): es lo que usarán las fichas de otros módulos (CT-5c).
- `POST /contabilidad/hechos/:eventoId/resolver` (`contabilidad.hechos.resolver`, con motivo): marca «sin partida» el pendiente
  que el contador atendió a mano. Solo `anticipo_anterior_al_inicio_por_revisar` (`diseno-planilla.md` §37.25, 5).
- **Medición R-3** (`contabilidad-hechos-medicion.api.prueba.ts`; 1,000 documentos en la suite, 5,000 con
  `MEDICION_DOCUMENTOS=5000`): 5,000 documentos del libro publicados uno por uno dentro de una sola transacción tardaron
  unos 130 s (≈ 26 ms por documento, con dos procesos de pruebas en la máquina). Es aceptable para una importación que
  hoy tarda más por sus propias reglas; si deja de serlo, la importación difiere la contabilización al reproceso (hecho
  `pendiente`, ya soportado por la tabla y por `ReprocesarHechos`).

### 5.8 `contabilidad.saldos_de_periodo`

`(empresa_id, ejercicio, mes, cuenta_id)` PK, `debe`, `haber` (movimiento del período, solo cuentas de detalle). Se escribe
al **cerrar** y se borra al **reabrir** (la auditoría de la reapertura guarda los totales por cuenta que había). Sirve para
los reportes de meses cerrados sin sumar todas las líneas y como constancia de lo que se cerró. Índice `(cuenta_id)`.

### 5.9 `contabilidad.impresiones` y `contabilidad.folios`

**`folios`**: `(empresa_id, libro)` PK, `libro in ('diario','mayor','inventarios','estados_financieros')` (nombres legales:
Libro Diario, Libro Mayor, **Libro de Inventarios** y Libro de Estados Financieros; ya no `inventarios_y_balances`, V-6),
`ultimo_folio integer default 0` (el siguiente folio habilitado; se fija al empezar: «primer folio de la hoja habilitada»).
Datos de la habilitación vigente [validación 2026-11-19, V-6]: `resolucion_de_habilitacion text null` (1–60),
`folio_habilitado_desde integer null`, `folio_habilitado_hasta integer null`; los tres o ninguno; `desde <= hasta` y
`ultimo_folio <= folio_habilitado_hasta`. Una habilitación nueva reemplaza los tres (`PUT /contabilidad/folios/:libro`); la
anterior queda en las impresiones que la usaron y en la auditoría (`corregir`, permanente).

**`impresiones`**: `id`; `libro`; `ejercicio`; `desde_mes`, `hasta_mes` (`1..13`, `desde <= hasta`); `modo in
('detallado','resumido')` (CT-P14; `resumido` solo en `diario`); `folio_desde`, `folio_hasta`, `paginas` (`folio_hasta =
folio_desde + paginas − 1`); `archivo_id` (FK `core.archivos`, el PDF impreso, `recurso_dueno = 'contabilidad.impresiones'`);
`version_de_plantilla`; `resolucion_de_habilitacion text null` (copia de `folios` al imprimir: rotula cada hoja);
`firmantes jsonb null` (copia de los firmantes de `inicios` en los libros que llevan firma: Inventarios y Estados
Financieros, art. 374); `anexo_archivo_id uuid null` (FK `core.archivos`): el **auxiliar de detalle** que se genera en el
mismo acto de un Diario resumido, check `(modo = 'resumido') = (anexo_archivo_id is not null)` [validación 2026-11-19,
CT-P14]; `anulada_en`, `anulada_por`, `motivo` (una hoja dañada: el folio no se reusa; se reimprime en folios nuevos) y
`constancia_archivo_id uuid null` (FK `core.archivos`): la **constancia de anulación** de esos folios, que se imprime al
anular para guardarla con las hojas marcadas «ANULADA», check `(anulada_en is null) = (constancia_archivo_id is null)`
[validación 2026-11-19, V-6]. Único parcial `(empresa_id, libro, folio_desde) where anulada_en is null`. Imprimir en
definitivo marca los períodos `definitivo` (`definitivo_por = 'impresion'`). Una **copia** (sin folio) no deja fila.

Reglas al imprimir en definitivo:

- Si la habilitación tiene rango y la impresión pasa de `folio_habilitado_hasta`, **[P-7 = a, respondida 2026-11-29]** (recomendado:
  error `folios_habilitados_insuficientes`, «registre la nueva habilitación»); aviso cuando queden menos de 20 folios.
- Inventarios y Estados Financieros con la puente de apertura distinta de cero: error `puente_de_apertura_sin_cuadrar`
  (§3.6) **[P-4 = sí, respondida 2026-11-29]**.
- Aviso de **libros atrasados** (C. Trib. art. 94 num. 4: Q5,000 si las operaciones no se asientan en libros habilitados
  dentro de los 2 meses calendario siguientes): en «Impresión de libros» y en el inicio del módulo, cuando el último mes
  impreso en definitivo del Diario tenga más de 2 meses de atraso. Solo aviso **[P-5 = sí, solo aviso, respondida 2026-11-29]**.
- Los PDF de impresiones, anexos y constancias, y los respaldos de las partidas, no se borran (arts. 376 y 382; el texto
  oficial del 382 está **[pendiente del contador]**).

### 5.10 Disparadores (migración `--custom` del paso CT-3)

| Disparador | Tabla | Qué impide |
|---|---|---|
| `lineas_solo_en_borrador` | `lineas_de_partida` (insert, update, delete) | Tocar líneas si la partida no está en `borrador` |
| `partida_al_contabilizar` | `partidas` (update de estado a `contabilizada`) | Σ debe ≠ Σ haber, menos de 2 líneas, `total` distinto, cuenta que no es de detalle o inactiva, período no `abierto`; con P-1 b, una manual `diario` sin respaldo ni referencia **[P-1 = b, respondida 2026-11-29]** |
| `partida_inmutable` | `partidas` (update) | Cambiar fecha, glosa, tipo, origen o número de una contabilizada; solo se permite `contabilizada → anulada` (período abierto) y poner `reversada_por` |
| `partida_solo_se_borra_en_borrador` | `partidas` (delete) | Borrar lo que no sea `borrador` o `por_aprobar` |
| `periodo_al_cambiar` | `periodos` (update) | `definitivo → *`; cerrar con un mes anterior abierto |
| `cuentas_hoja_de_detalle` | `cuentas` (insert, update de `padre_id`) | Que una cuenta de detalle tenga hijas |

Las funciones son `security invoker` (corren con RLS); la regla «debe = haber» queda en la base aunque el código falle,
como pide el dictamen §10 **[matiza el dictamen]**: se revisa al pasar a `contabilizada` (las líneas ya no cambian
después), sin disparador diferido.

### 5.11 Reservado para la fase 2

`contabilidad.diferencias_temporarias`: `id`, `ejercicio`, `mes` (3, 6, 9, 12 o 13), `origen in ('activos_fijos','manual')`,
`descripcion`, `base_contable`, `base_fiscal`, `tasa numeric(5,2)`, `tipo in ('activo','pasivo')`, `reconocida boolean`,
`partida_id`. Se diseña en detalle con CT-14.

### 5.11b `contabilidad.marcos` (CT-9; validación 2026-11-19, matiz de CT-P9) **[P-6 = sí, respondida 2026-11-29]**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id`, `desde_ejercicio` | uuid, smallint | no | PK; el marco rige desde ese ejercicio hasta la fila siguiente |
| `marco` | text | no | `in ('niif_pymes','base_fiscal')` |
| `edicion` | text | sí | `in ('2015','2025')`; obligatoria con `niif_pymes` y nula con `base_fiscal` (check); por omisión `2025` desde el ejercicio 2027 y `2015` antes (dominio) |

Más `...marcasDeTiempo`, `...autoria`, `politicaPorEmpresa()`. Crear o cambiar una fila exige que el ejercicio
`desde_ejercicio` y los siguientes no tengan partidas contabilizadas (error `marco_con_partidas_en_el_ejercicio`); no se
borra (se audita `corregir`, recurso permanente `contabilidad.marcos`). Permiso `contabilidad.inicio.editar`. Lo leen los
estados financieros (rótulo) y, en fase 2, el diferido (solo con `niif_pymes`).

### 5.12 Migraciones y datos existentes

- Core `00NN_registro_de_eventos` (CT-0a), después de las migraciones del core en curso (EM-2, correo, MM-1): se toma el
  siguiente número libre al programar.
- Cuentas por pagar `0016_ct0d_destino_del_faltante` (CT-0d, hecho).
- `npm run generar -- modulo contabilidad --nombre "Contabilidad" --descripcion "…" --icono BookOpenCheck` crea el esqueleto y
  `0000_esquema`; luego `0001_ct1_cuentas_e_inicios` (con los rubros completos y los firmantes), `0002_ct2_enlaces`,
  `0003_ct3_periodos_y_partidas` (con `definitivo_por` y `referencia_de_respaldo`; + `--custom` con los disparadores y la
  auditoría permanente), `0004_ct4_hechos`, `0005_ct7_saldos_de_periodo` (y `numero_de_diario` si P-3 = b),
  `0006_ct9_marcos`, `0007_ct10_impresiones` (folios con la habilitación, anexo y constancia). Los números exactos se toman
  al programar.
- **Sin datos que convertir** (módulo nuevo; base de desarrollo sin documentos ni pagos). Sin migración de permisos (todos
  nuevos: el rol con acceso total los recibe solo).
- Auditoría permanente (en `0003`): `contabilidad.partidas`, `contabilidad.periodos`, `contabilidad.cuentas`,
  `contabilidad.enlaces`, `contabilidad.impresiones`, `contabilidad.inicio` y `contabilidad.folios`; `contabilidad.marcos`
  en `0006` (motivo: C. Com. arts. 368, 373 y 376; C. Trib. arts. 47 y 112 «A»).
- La prueba `llaves-entre-esquemas` acepta las llaves a `core`, `empresas` y `terceros`.

## 6. Reglas (un caso de uso por acción)

- **Iniciar** (`IniciarContabilidad`, `inicio.editar`): elige fecha, caso y plantilla; siembra la nomenclatura y los
  enlaces sugeridos de la plantilla (si la empresa no tiene cuentas); en el caso b, exige la carga cerrada y arma las
  aperturas por módulo. Cambiar la fecha solo sin partidas contabilizadas.
- **Cuentas** (`CrearCuenta`, `EditarCuenta`, `InactivarCuenta`, `ReactivarCuenta`, `EliminarCuenta`): código bajo la
  máscara y bajo su padre; cambiar naturaleza o tipo solo sin líneas; una de detalle con líneas no se vuelve de mayor.
- **Enlaces** (`GuardarEnlace`, `QuitarEnlace`): la cuenta debe ser de detalle y activa; los roles de auxiliar marcan la
  cuenta `es_de_control` (se puede desmarcar con aviso).
- **Partidas manuales** (`CrearPartida`, `EditarBorrador`, `EliminarBorrador`, `EnviarAAprobar`, `AprobarPartida`,
  `DevolverPartida`, `ContabilizarPartida`, `AnularPartida`, `ReversarPartida`): glosa obligatoria; fecha no futura y
  en período abierto; respaldo según P-1 (§5.5); líneas en cuentas de detalle activas con los auxiliares que pida la cuenta; en cuenta de control
  solo con `partidas.en-cuentas-de-control` (la marca `es_conciliatoria`); el período 13 solo `ajuste`, `cierre` y
  `correccion`; la de tipo `apertura` solo con fecha = inicio contable. Contabilizar asigna el número.
- **Hechos** (`ProcesarEventos`, desde el aviso; `ReprocesarHechos`, desde la pantalla y el cierre;
  `RegenerarPeriodo`): reglas de §7 como estrategias (una clase por nombre de evento, patrón Strategy); regenerar anula
  las automáticas del período abierto y vuelve a procesar sus eventos (útil tras corregir enlaces).
- **Períodos** (`RevisarCierre`, `CerrarPeriodo`, `ReabrirPeriodo`, `CerrarEjercicio`): §3.5, §3.7 y §3.8.
- **Impresión** (`ImprimirLibro`): genera el PDF (pdfkit, como el libro de compras), con la resolución de habilitación en
  cada hoja y, en Inventarios y Estados Financieros, los espacios de firma; en el Diario resumido genera también el anexo
  de detalle; guarda la impresión, avanza el folio y marca los períodos `definitivo`; `AnularImpresion` por hoja dañada
  (motivo, auditoría, constancia de anulación en PDF). `GuardarHabilitacion` (`PUT /contabilidad/folios/:libro`).
- **Marco** (`CambiarMarco`, CT-9): §5.11b.
- **Respuestas al mediador**: `contabilidad.estado_de_la_fecha`, `empresas.revisar_cierre_de_carga` (§3.6),
  `empresas.carga_por_cerrar` y `empresas.carga_por_reabrir`, `core.eventos_registrados`.

## 7. Reglas de contabilización (por validar con el usuario; dictamen §4.1)

Cada fila es una estrategia. «R(x)» = la cuenta del rol x con su llave.

| Evento | Debe | Haber | Fecha del hecho |
|---|---|---|---|
| `libro-de-compras.documento_registrado`, factura o recibo, destino Cuentas por pagar | Por línea: R(gasto_por_concepto), por `base + idp + exento + otros + ivaNoAcreditable` (o el IVA no acreditable a R(iva_no_acreditable) si está enlazado); si la línea es `esActivoFijo` (o de inventario en el puente), todo eso va a su puente en una sola línea, sin separar el IVA no acreditable [CT-ORI-d]; R(iva_credito_fiscal) por el IVA acreditable | R(proveedores, categoría) por el **neto** (con tercero); R(retencion_por_pagar, regla) por cada retención | `fechaDeEfecto` |
| Igual, destino Caja chica o Cuentas por liquidar | Igual | R(documentos_por_asignar) por el neto; retenciones igual | `fechaDeEfecto` |
| Nota de crédito del proveedor | Proveedores (o documentos por asignar) | Lo inverso de la factura por línea; IVA siempre a R(iva_credito_fiscal) en el período de la nota. **Si el ejercicio de la factura afectada está cerrado** (la fecha de la factura según CT-FI, A6, en un ejercicio con el 13 `cerrado` o `definitivo`, o de un año anterior al del inicio contable), **sin importar el régimen**: las líneas de gasto a R(otros_ingresos); las de activo fijo siempre abonan R(puente_compras_de_activos) por el costo completo [CT-ORI-d] (rebaja el costo del activo, secc. 17.10, no es ingreso) [validación 2026-11-19, E-2: corrige la regla anterior, que dependía del régimen sobre las utilidades] | `fechaDeEfecto` |
| `documento_anulado` / `documento_eliminado` | Cancelar o reversar (§3.4, con los destinos de V-5 si el período está cerrado) | | `fecha` |
| `cuentas-por-pagar.documento_autorizado`, `_desautorizado`, `_anulado` | Sin partida (`sin_partida`) | | |
| `pago_registrado` | R(proveedores) por `montoCentavos` (con tercero); **no** usa `retencionDescontadaCentavos` | Según `efecto`: R(cuenta_bancaria), R(pagos_por_aplicar), R(efectivo_para_pagos), R(puente_de_apertura) o, en `correccion_de_error`, R(apertura_por_regularizar), la transitoria que el contador regulariza (§3.6) [validación 2026-11-19, V-4: ya no R(ajustes_de_ejercicios_anteriores)] **[P-2 = a, respondida 2026-11-29]** | `fecha` (del cheque, aunque esté posfechado) |
| `pago_reaplicado` | Sin partida si `antes` y `despues` caen en la misma cuenta de Proveedores; si no, reclasificación | | `fecha` |
| `pago_anulado` | `sin_inverso`: cancelar; lo demás: reversa | | `fecha` |
| `ajuste_registrado` / `_anulado` | `perdida`: R(perdidas_no_deducibles) / R(proveedores); `transitoria`: R(saldos_por_regularizar) / R(proveedores); `ingreso`: R(proveedores) / R(otros_ingresos) (según el signo del saldo); anulado: reversa | | `fecha` |
| `retiro_registrado` | R(efectivo_para_pagos) | R(cuenta_bancaria) | `fecha` |
| `retiro_liquidado` | R(cuenta_bancaria) por lo devuelto; R(cuentas_por_cobrar_a_empleados) o R(perdidas_no_deducibles) por el faltante según `destinoDelFaltante` | R(efectivo_para_pagos) | `fecha` |
| `retiro_reabierto`, `retiro_anulado` | Cancelar o reversa según `anulacionEnBancos` | | `fecha` |
| `reintegro_registrado` / `_anulado` | R(cuenta_bancaria) o R(efectivo_para_pagos) | R(proveedores) | `fecha` |
| `bancos.movimiento_registrado`, crédito con intereses | R(cuenta_bancaria) neto; R(isr_sobre_intereses) por el ISR retenido: es **gasto** de ISR de rentas de capital (la retención del banco es pago definitivo y no se acredita contra el ISR de actividades lucrativas) | R(concepto_bancario) por el bruto (la plantilla lo sugiere en `ingresos_financieros` con tratamiento `renta_de_capital`) [validación 2026-11-19, E-3] | `fecha` |
| Igual, otros sin origen | Crédito: R(cuenta_bancaria) / R(concepto_bancario) por cada concepto; débito y cheque: al revés. Marcado para Cuentas por pagar: R(pagos_por_aplicar) / R(cuenta_bancaria) | | `fecha` |
| `bancos.transferencia_registrada` | R(cuenta_bancaria destino) | R(cuenta_bancaria origen) | `fecha` |
| `bancos.movimiento_anulado`, `_eliminado`, `transferencia_anulada` | Cancelar o reversa (§3.4) | | `fecha` |
| `bancos.movimiento_corregido` | Cancelar y rehacer (período abierto) o reversa y nueva | | Nueva fecha |
| `bancos.movimiento_reclasificado` | Partida de reclasificación entre las cuentas de los conceptos (solo si cambian de cuenta) | | `fecha` |
| Caja chica, Cuentas por liquidar, Activos fijos, Multimoneda | Las de `diseno-caja-chica-y-cuentas-por-liquidar.md` §8, `diseno-activos-fijos.md` §9 y el dictamen §4.1. Documento **asignado**: Debe R(documentos_por_asignar) / Haber R(caja_chica, fondo), o Haber R(anticipos_por_liquidar) si va a Cuentas por liquidar; quitado: lo inverso. La reposición: Debe R(caja_chica, fondo) / Haber R(cuenta_bancaria) [validación 2026-11-19, V-2] | | La del evento |
| `inventarios.*` y la compra marcada como inventario | «CT-INV: respuesta del representante» (partidas) y §CT-INV.6 (reglas) | | La del evento |

Las líneas llevan tercero (proveedor), cuenta bancaria, documento de origen y, cuando el evento los trae, localidad y
departamento. La glosa se arma con el documento («Factura A-123 de Ferretería X», «Cheque 1045 a …»).

**Por qué la transitoria `documentos_por_asignar`** [corrige el dictamen §4.1, filas de Caja chica y Cuentas por
liquidar]: el libro no sabe a qué fondo o anticipo irá la factura (se asigna después, CCL-y). Con la transitoria, el gasto
y el IVA quedan en su mes con la fecha de efecto (devengo, como pide V-1 «al asignar» y sin partida de corte), cada hecho
arma su partida sin esperar a otro, y la cuenta cuadra con la bandeja de Caja chica y Cuentas por liquidar. Al asignar,
Caja chica (o Cuentas por liquidar) mueve de la transitoria al fondo. **Validado** (V-2, 2026-11-19), con tres precisiones
ya incorporadas: la dirección de la partida al asignar (fila de arriba: así el mayor de Caja chica es igual al efectivo del
arqueo; no es el fondo fijo clásico, que reconoce el gasto al reponer), la presentación neta de la transitoria en el
balance (§5.2) y su cuadratura y antigüedad en el cierre (§3.7).

**Comisiones del banco con FEL** (dictamen pregunta 8, CT-P15): con **a** la nota de débito de Bancos lleva origen
`libro-de-compras` cuando se liga a la factura (no hace partida) y la factura hace la suya; la regla de Bancos rechaza
(`con_error: comision_con_factura`) una nota de un concepto `admite_factura` sin ligar mientras la empresa elija **a**.

## 8. Contratos de Contabilidad (`core/contratos/contabilidad.contratos.ts`)

| Mensaje | Tipo | Datos → respuesta |
|---|---|---|
| `contabilidad.estado_de_la_fecha` | Pregunta a todos (sin Contabilidad, ninguna respuesta = abierta) | `{ fecha }` → `{ abierta, primerDiaAbierto, definitiva }` |
| `contabilidad.saldos_de_auxiliares` | Pregunta a todos (la hace Contabilidad; responden los módulos) | `{ fecha, proposito: 'apertura' | 'cuadratura' }` → `{ nombreDelModulo, lineas: [{ rol, llave, terceroId, montoCentavos (positivo = deudor), etiqueta }], pendientes: string[] }` |
| `contabilidad.llaves_de_enlace` | Pregunta a todos | `{ rol }` → `[{ llave, nombre, activo }]` |
| `contabilidad.bases_fiscales_y_contables` | Pregunta a todos (fase 2) | `{ fecha }` → por activo |
| `contabilidad.partida_contabilizada`, `contabilidad.periodo_cerrado`, `contabilidad.periodo_reabierto` | Eventos (al registro, como todos) | Para quien quiera escuchar (avisos al usuario, reportes) |

Escucha `core.eventos_registrados`, `empresas.carga_por_cerrar`, `empresas.carga_por_reabrir`; responde
`empresas.revisar_cierre_de_carga`.

## 9. Permisos, auditoría, errores y configuración

### 9.1 Permisos (PLAN §3.5)

| Recurso | Permisos |
|---|---|
| Inicio | `contabilidad.inicio.ver`, `.editar` |
| Cuentas | `contabilidad.cuentas.ver`, `.crear`, `.editar` (inactivar y reactivar), `.eliminar`, `.importar`, `.exportar` |
| Enlaces | `contabilidad.enlaces.ver`, `.editar`, `.importar`, `.exportar` |
| Partidas | `contabilidad.partidas.ver`, `.crear` (y editar o eliminar su borrador), `.contabilizar`, `.aprobar`, `.aprobar-propias`, `.anular`, `.reversar`, `.en-cuentas-de-control` |
| Hechos | `contabilidad.hechos.ver`, `.reprocesar` (también regenerar un período) |
| Períodos | `contabilidad.periodos.ver`, `.cerrar` (también el ejercicio), `.reabrir` |
| Impresión | `contabilidad.impresiones.ver`, `.imprimir` (definitiva con folio), `.anular` |
| Reportes | `contabilidad.reportes.ver`, `.exportar` |

Sin `recursosConAlcance`. Ver una partida no da derecho a llevarse el Diario entero (exportar aparte).

### 9.2 Auditoría (en la unidad de trabajo; `core.auditoria` solo se agrega)

| Caso de uso | `recurso` | `accion` | `anterior` |
|---|---|---|---|
| Inactivar, reactivar, eliminar cuenta | `contabilidad.cuentas` | `inactivar` / `reactivar` / `eliminar` | DTO de la cuenta |
| Cambiar naturaleza, tipo, rubro o flujo de una cuenta con líneas | `contabilidad.cuentas` | `corregir` | DTO anterior |
| Cambiar o quitar un enlace | `contabilidad.enlaces` | `corregir` / `quitar` | Enlace anterior |
| Eliminar borrador | `contabilidad.partidas` | `eliminar` | Partida con líneas |
| Anular, cancelar por hecho, reversar | `contabilidad.partidas` | `anular` | Partida con líneas; motivo (o el evento que la canceló) |
| Aprobar la propia (`aprobar-propias`) | `contabilidad.partidas` | `autorizar` | Partida |
| Cerrar y reabrir período; cerrar ejercicio | `contabilidad.periodos` | `cerrar` / `reabrir` | Revisión y saldos por cuenta; motivo |
| Regenerar período | `contabilidad.partidas` | `anular` | Lista de partidas anuladas |
| Anular impresión | `contabilidad.impresiones` | `anular` | Impresión |
| Cambiar fecha de inicio contable | `contabilidad.inicio` | `corregir` | Inicio anterior |
| Registrar una habilitación nueva de folios | `contabilidad.folios` | `corregir` | Habilitación anterior (resolución, rango, último folio) |
| Cambiar el marco de un ejercicio (CT-9) | `contabilidad.marcos` | `corregir` | Fila anterior |

Permanentes: `contabilidad.partidas`, `.periodos`, `.cuentas`, `.enlaces`, `.impresiones`, `.inicio`, `.folios`, `.marcos`.

### 9.3 Errores nuevos

`DatoInvalido`: `codigo_fuera_de_la_mascara`, `partida_descuadrada`, `linea_sin_auxiliar`, `fecha_futura`.
`ReglaDeNegocioInfringida`: `periodo_contable_cerrado` (el veto, con el período y «reabra el período o anule con
inverso»), `periodo_definitivo`, `cuenta_no_es_de_detalle`, `cuenta_inactiva`, `cuenta_con_movimientos`,
`cuenta_de_control_sin_permiso`, `mes_anterior_abierto`, `solo_se_reabre_el_ultimo`, `aprobar_la_propia`,
`partida_ya_reversada`, `tipo_no_permitido_en_el_periodo_13`, `contabilidad_sin_iniciar`, `carga_inicial_abierta`
(caso b), `revision_cambio` (huella); tras la validación 2026-11-19: `partida_sin_respaldo` (P-1),
`puente_de_apertura_sin_cuadrar` (P-4), `folios_habilitados_insuficientes` (P-7), `marco_con_partidas_en_el_ejercicio`
(P-6). Del procesamiento (quedan en el hecho, no llegan al usuario del otro módulo):
`falta_enlace`, `version_no_soportada`, `comision_con_factura`, `origen_con_costo_asignado` (CT-ORI).
Del origen protegido (CT-ORI; los rechaza la base con `AR011` y sí llegan al usuario): `documento_con_asignaciones`,
`linea_con_asignaciones`, `movimiento_con_asignaciones`, `mes_con_cargos_de_depreciacion_de_cultivos`,
`mes_en_la_apertura`, `mes_incluido_en_la_apertura` (CT-ORI-b), `carga_con_apertura_armada` (CT-ORI-f) y, con un código
desconocido, `origen_protegido`.
Texto de `mes_incluido_en_la_apertura`: «La apertura de la contabilidad ya incluye la depreciación de mm/aaaa, por eso el mes
no se puede reabrir. Para corregirla, con el módulo Contabilidad activo, reabra la carga inicial, corrija el mes en Activos fijos
y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, pida al contador una partida de ajuste en el
período abierto.»

De Activos fijos (CT-ORI-e): `nota_anterior_a_una_mejora`, «El activo tiene una mejora del dd/mm/aaaa. Escriba para la nota de
crédito esa fecha o una posterior.», `mejora_anterior_a_una_nota` (una mejora que suma con fecha anterior a una nota que pasó del valor en
libros; «CT-ORI-e, C-6») y el aviso del cierre `residual_por_revisar`.

De CT-ORI-f: `apertura_de_modulo_apagado` (`ReglaDeNegocioInfringida`; también es el código del aviso del cierre de la
carga), `activo_con_costos_anulados` (Activos fijos) y el aviso mensual `apertura_sin_armar`. Los textos, en «CT-ORI-f:
diseño de datos», «Mensajes».

### 9.4 Configuración (solo `empresa` e `instalacion`)

| Clave | Nivel | Por omisión | Para qué |
|---|---|---|---|
| `contabilidad.marco_por_omision` | instalación | `niif_pymes` | CT-P9: el marco de la empresa ya no es variable sino la tabla `marcos` con vigencia por ejercicio (§5.11b); esta variable solo rige sin fila |
| `contabilidad.partidas.requieren_aprobacion` | empresa | `false` | CT-P12 |
| `contabilidad.diario.modo_de_impresion` | empresa | `detallado` | CT-P14 (se elige al imprimir) |
| `contabilidad.bancos.comisiones_con_factura` | empresa | `por_libro_de_compras` | CT-P15 |
| `contabilidad.isr.tasa_utilidades` | instalación | `25` | Diferido (fase 2) |
| `contabilidad.plantillas.disponibles` | instalación | todas | Qué plantillas ofrece la instalación |
| `contabilidad.inventarios.*` | empresa | §CT-INV.10 | Días de aviso del puente, ajuste de lo salido y sistema (CT-INV-a, b y c) |

## 10. API (todas con `proteger({ permiso })`; dinero como texto)

| Método y ruta | Permiso |
|---|---|
| `GET/PUT /contabilidad/inicio`, `GET /contabilidad/plantillas` | `inicio.*` |
| `GET /contabilidad/cuentas/mascara` (`{ mascara }`, nulo sin iniciar; la pantalla de nomenclatura no pide `inicio.ver`) | `cuentas.ver` |
| `GET/POST /contabilidad/cuentas` (árbol o lista con filtros), `PUT …/:id`, `POST …/:id/inactivar`, `/reactivar`, `DELETE …/:id`; `GET …/exportar`, `…/plantilla`, `POST …/importar` | `cuentas.*` |
| `GET /contabilidad/enlaces` (roles de los módulos activos con su enlace), `GET …/llaves/:rol`, `PUT …/:rol` (`{ llave, cuentaId }`), `DELETE …/:id`; exportar e importar | `enlaces.*` |
| `GET /contabilidad/partidas` (filtros: fechas, tipo, estado, cuenta, tercero, origen, texto), `GET …/:id` | `partidas.ver` |
| `POST /contabilidad/partidas`, `PUT …/:id`, `DELETE …/:id` (borrador) | `partidas.crear` |
| `POST …/:id/enviar`, `/aprobar`, `/devolver`, `/contabilizar`, `/anular`, `/reversar`; `POST …/:id/respaldo` | Su permiso |
| `GET /contabilidad/partidas/por-documento?modulo=&documentoId=` (la partida de un documento, para enlazar desde otras fichas) | `partidas.ver` |
| `GET /contabilidad/hechos` (estado, nombre, fechas), `POST …/reprocesar`, `POST /contabilidad/periodos/:ejercicio/:mes/regenerar` | `hechos.*` |
| `GET /contabilidad/periodos`, `GET …/:ejercicio/:mes/revision`, `POST …/cerrar` (con huella y motivo), `POST …/reabrir` (`{ motivo }`), `POST /contabilidad/ejercicios/:ejercicio/cerrar` | `periodos.*` |
| `GET /contabilidad/impresiones`, `POST …` (libro, rango, modo), `GET …/:id/pdf`, `GET …/:id/anexo`, `GET …/:id/constancia`, `POST …/:id/anular`, `GET/PUT /contabilidad/folios/:libro` (último folio y habilitación) | `impresiones.*` |
| `GET /contabilidad/marcos`, `PUT /contabilidad/marcos/:ejercicio` (CT-9) | `inicio.ver` / `inicio.editar` |
| `GET /contabilidad/reportes/<reporte>`, `…/exportar` | `reportes.*` |

## 11. Cliente (`cliente/src/modulos/contabilidad/`)

| Sección | Pantalla | Forma |
|---|---|---|
| Operación | **Partidas** | Lista con tarjetas (número, fecha, tipo, glosa, total, estado, origen) → ficha con líneas y acciones; **Nueva partida** en página con una tabla de líneas editable (cuenta con buscador por código o nombre, debe, haber, auxiliares que pida la cuenta), totales y diferencia siempre a la vista, y «Contabilizar» deshabilitado si no cuadra |
| Operación | **Hechos por contabilizar** | Los `con_error` agrupados por código («Falta enlazar la cuenta bancaria X»: botón que abre el enlace) y «Reprocesar» |
| Operación | **Cierre de mes** | Ejercicio con sus 13 períodos y estado; «Revisar» muestra la lista de control (como EM-2) y «Cerrar» con motivo si hace falta; «Reabrir» con motivo; «Cerrar ejercicio» en el 13 |
| Operación | **Impresión de libros** | Libro (con su nombre legal), rango, modo, folio siguiente, habilitación (resolución y folios que quedan), vista previa (copia) e «Imprimir en definitivo» con confirmación fuerte («los meses quedan definitivos»); aviso de libros atrasados más de 2 meses (P-5); al anular, descarga de la constancia |
| Administración | **Nomenclatura** (con Excel) | Árbol plegable con código, nombre, naturaleza y marcas (detalle, control); ventana de edición con `CamposDeCuenta` |
| Administración | **Enlaces contables** (con Excel) | Por módulo, cada rol con su cuenta; los de llave listan los registros (cuentas bancarias, conceptos, reglas, clases…) con un selector de cuenta; los que faltan, resaltados |
| Administración | **Inicio de la contabilidad** | Fecha, caso, máscara, plantilla, firmantes (representante legal, contador y su registro); en el caso b, vista previa de las aperturas por módulo antes de confirmar; enlace a la partida de apertura; marco por ejercicio (CT-9c); aviso de libros atrasados (P-5) |
| Reportes | §12 | Imprimir (copia) y exportar |

La página solo arma: composables `usarPartidas`, `usarEdicionDePartida`, `usarCierreDePeriodo`, `usarEnlaces`,
`usarNomenclatura`. Lógica pura con pruebas: cuadre y totales de la partida (`edicion-de-partida.ts`), máscara y código
propuesto de la siguiente cuenta hija (`edicion-de-cuenta.ts`), armado del árbol. En otras fichas (pago, documento del
libro, movimiento) un enlace «Ver partida» solo si el usuario tiene `contabilidad.partidas.ver` y el módulo está activo.

## 12. Reportes (sección Reportes: imprimir y exportar)

| Reporte | Contenido | Filtros |
|---|---|---|
| **Libro diario** | Por fecha, aperturas primero y número (V-1): glosa, cuenta, debe, haber; totales; anuladas marcadas | Rango, tipo, modo (detallado o resumido por cuenta y mes; el resumido en definitivo genera el auxiliar de detalle como anexo, CT-P14) |
| **Libro mayor** | Por cuenta: saldo anterior, movimientos, saldo | Cuenta o rango de códigos, nivel, rango de fechas |
| **Balance de comprobación** (sumas y saldos) | Por cuenta y nivel: saldo inicial, debe, haber, saldo final; cuadre | Fecha de corte, nivel |
| **Libro de Inventarios** (nombre legal, V-6) | Inventario inicial y, por año, balance detallado por cuenta; firmas del representante y del contador | Ejercicio |
| **Balance general** (situación financiera) | Por rubro y corriente/no corriente, con comparativo del año anterior | Corte |
| **Estado de resultados** | Por rubro, con comparativo; utilidad antes y después del ISR | Rango |
| **Estado de cambios en el patrimonio** | Capital, reservas, resultados acumulados, resultado del ejercicio, ajustes | Ejercicio |
| **Flujo de efectivo (indirecto)** | Resultado + partidas sin efectivo + variaciones por `clase_de_flujo` | Rango |
| **Auxiliar por tercero** | Movimientos y saldo por tercero en cuentas que lo piden (Proveedores…) | Cuenta, tercero, corte |
| **Cuadraturas** | La lista del último cierre o al vuelo, con diferencias | Corte |
| **Hechos sin partida** | Los `con_error` y los eventos sin procesar | Rango |
| **Partidas por origen** | Qué partida hizo cada documento de cada módulo | Módulo, rango |

Todos en quetzales, con NIT, nombre y razón social de la empresa en el encabezado (`empresas.obtener_datos_de_empresa`).
Los libros impresos en definitivo pasan por §5.9; la copia dice «COPIA — sin validez de folio». Los estados financieros
forman el **Libro de Estados Financieros** (art. 377: balance de apertura, balances y estados de resultados), llevan los
espacios de firma (art. 374) y el rótulo del marco del ejercicio: «Preparados sobre base fiscal» o «NIIF para las Pymes
(IASB), edición <año>» (§5.11b) [validación 2026-11-19].

**Lo que se programó en CT-8 (2026-11-29, solo servidor).** `GET /contabilidad/reportes/<reporte>` con `contabilidad.reportes.ver`
para los siete reportes (el permiso `reportes.exportar` llega con la exportación):

- **Diario** (`diario`: `desde`, `hasta`, `tipo`, `pagina`, `limite`): contabilizadas y anuladas por ejercicio, mes, fecha, **apertura
  primero** (V-1) y número. Cada partida trae `numero` y `numeroDeDiario` (P-3 b: `null` mientras su mes no está cerrado; al cerrar el mes
  el orden del reporte coincide con el número de Diario). Las anuladas salen con `anulada: true` y no suman en `debe`/`haber`, que son
  los de todo el rango, no solo los de la página.
- **Mayor** (`mayor`: rango obligatorio, `cuentaId` o `codigoDesde`/`codigoHasta`): por cuenta **de detalle**, saldo anterior, movimientos
  con saldo corrido y saldo final. Una cuenta de arriba trae las de detalle que cuelgan de ella; el rango de códigos incluye lo que cuelga
  del código final. Pagina por cuenta; omite las que no tienen saldo ni movimiento. Más de 20,000 líneas: `reporte_demasiado_grande`.
- **Balance de comprobación** (`balance-de-comprobacion`: `hasta` = corte, `desde` opcional = 1 de enero del ejercicio del corte, `nivel`):
  saldo inicial, Debe, Haber y saldo final en columnas deudor/acreedor; las cuentas de arriba suman a sus hijas; los totales y el
  `cuadra` salen de las cuentas de detalle.
- **Saldo inicial** (Mayor, Balance y auxiliar): todas las cuentas arrastran todo lo anterior al `desde`; las de **resultados**
  quedan en cero si su ejercicio ya se cerró (contra el patrimonio) y conservan su saldo mientras no se cierre (el cierre anual aún no se programa).
- **Auxiliar por tercero** (`auxiliar-por-tercero`: `cuentaId`, rango, `terceroId` opcional): por tercero, saldo anterior, movimientos con
  saldo corrido y saldo final; solo cuentan las líneas con tercero.
- **Hechos sin partida** (`hechos-sin-partida`): primero los hechos `pendiente` o `con_error` y luego los eventos contables del registro
  que nunca llegaron a hecho (`origen: 'hecho' | 'evento'`).
- **Partidas por origen** (`partidas-por-origen`: `modulo`, `documentoId`, rango): qué partida hizo cada documento (incluye reversas).
- **Cuadraturas** (`cuadraturas`: `corte`): **al vuelo** con la misma comparación del cierre (el mismo `EnlazadorDeSaldos`): diferencias,
  saldos sin cuenta enlazada y pendientes de cada módulo.
- **Falta** (queda para CT-8c y CT-10): exportar a Excel, el encabezado con NIT, nombre y razón social (`obtener_datos_de_empresa`), el
  Diario resumido por cuenta y mes, el Mayor por nivel, la lista de cuadraturas **del último cierre** (hoy solo está guardada en
  `periodos.revision`) y las pantallas.

## 13. Excel (según la sección del menú)

| Pantalla | Sección | Importar | Exportar |
|---|---|---|---|
| Nomenclatura | Administración | Sí: código, nombre, código del padre, detalle, naturaleza, tipo, rubro, corriente, clase de flujo, monetaria, auxiliares, control, tratamiento fiscal, activa; todo o nada, ensayo, 5,000 filas. Copiar la nomenclatura de otra empresa = exportar de una e importar en la otra | Sí |
| Enlaces contables | Administración | Sí: rol, llave por nombre, código de la cuenta | Sí |
| Inicio (partida de apertura) | Administración | Sí: código de cuenta, debe, haber, tercero (NIT), descripción → una partida de apertura en borrador | Sí |
| Partidas, hechos, cierre, impresión | Operación | No | No |
| Reportes | Reportes | No | Sí |

## 14. Convivencia y riesgos

| # | Tema | Qué pasa | Qué se hace |
|---|---|---|---|
| R-1 | Contabilidad inactiva en la cuenta | No hay veto ni partidas; los eventos quedan en el registro del core | Al activarla (o reactivarla), «Hechos sin partida» muestra los eventos sin procesar desde el inicio; «Reprocesar» los contabiliza (cancelaciones de períodos cerrados → reversa), y «Revisar» el cierre reprocesa antes (§3.7). CT-P16 (b): se puede desactivar con partidas, con un aviso al confirmar en Plataforma (CT-12): «Mientras esté apagada no habrá partidas ni veto, y los libros dejarán de estar al día: el Código Tributario (art. 94 num. 4) multa si las operaciones no se asientan en libros habilitados dentro de los 2 meses siguientes. Al reactivarla se contabiliza lo pendiente» [validación 2026-11-19] |
| R-2 | Error en una regla | El hecho queda `con_error`; el otro módulo no se entera | Punto de guardado (`aislar`); solo los errores esperados de Contabilidad se atrapan; un error inesperado (programación) **sí** deshace la operación, para no esconder fallas (prueba de cada regla con su evento real) |
| R-3 | Tiempo de respuesta | Cada operación suma la inserción del evento y la partida | Una partida son 2–20 líneas; inserción en lote; importar 5,000 filas = 5,000 partidas dentro de la transacción del Excel (se mide en CT-4; si pasa de lo aceptable, la importación difiere la contabilización al reproceso con el hecho `pendiente`) |
| R-4 | Veto que sorprende | Un usuario de Bancos no puede anular sin inverso un cheque de un mes cerrado en Contabilidad | Bancos pregunta antes (`estado_de_la_fecha`) y no ofrece esa forma; el veto es la red de seguridad. Mensaje con el período y qué hacer |
| R-5 | Registro de eventos de todas las empresas | Crece aunque no usen Contabilidad | Un evento por operación (jsonb pequeño); sin índices pesados; se puede depurar lo de empresas sin Contabilidad en el futuro si pesa |
| R-6 | Llaves de enlaces sin llave foránea | Una cuenta bancaria eliminada deja un enlace huérfano | Los módulos inactivan en vez de eliminar; la pantalla muestra «(ya no existe)» con `llave_nombre`; el reproceso de un hecho con llave huérfana usa el enlace sin llave |
| R-7 | Tercero de otra cuenta | La llave a `terceros.terceros` no mira la cuenta | El dominio valida el tercero con RLS de terceros (por cuenta) al crear la línea manual; las automáticas lo traen del evento de la misma cuenta |
| R-8 | Contrato que cambia | Eventos viejos en el registro con otra forma | `version` en cada evento; cada regla declara las versiones que lee; prueba que procesa la v1 y la v2 |
| R-9 | Orden cronológico (art. 373) | El número es por llegada, no por fecha (lo tardío entra con fecha del primer día abierto) | El Diario se ordena por fecha, aperturas primero y número; la fecha contable nunca cae en un período cerrado, así que lo impreso no cambia. No es ilegal, pero las firmas de auditoría lo observan (E-4): el número de Diario en orden de fecha al cerrar el mes lo resuelve **[P-3 = b, respondida 2026-11-29]** |
| R-10 | Multimoneda | Hoy todo en GTQ | Columnas de moneda en las líneas desde ya; se llenan con MM-E |
| R-11 | Localidad y departamento | El libro no los tiene por línea | Solo las partidas de Activos fijos (depreciación) y las manuales los llevan en v1; pedirlos en el libro es otra decisión (anotada, §18) |

## 15. Pasos (un commit cada uno; servidor y cliente por separado, con pruebas)

_Actualizada el 2026-11-19 con las respuestas del usuario y la validación del contador. «Espera» son los pasos que deben
estar en `main` antes; «Pendiente» es lo que falta decidir. Un paso sin nada en «Pendiente» se puede programar ya. Lo
pendiente de un paso solo toca la parte que se dice: lo demás del paso se programa con lo ya decidido._

| Paso | Qué | Quién | Espera | Pendiente |
|---|---|---|---|---|
| **CT-0a** (**hecho** 2026-11-19: migración 0036 del core; `PublicadorDeEventos` junto al de hoy; contratos `core` y `contabilidad`) | Core: `EventoDominio.id/version`, `core.registro_de_eventos` (migración y RLS de solo agregar), `PublicadorDeEventos` (junto al de hoy, §4.1 «Transición»), aviso `core.eventos_registrados`, contrato de Contabilidad (roles de §3.9 con `isr_sobre_intereses`, `apertura_por_regularizar` e `iva_por_rectificar`; preguntas `estado_de_la_fecha`, `saldos_de_auxiliares`, `llaves_de_enlace`, `bases_fiscales_y_contables`); pruebas de atomicidad (se deshace → no queda), de aislamiento entre empresas y de que fuera de una transacción lanza | backend | — | — (**primer paso**) |
| **CT-0a2** (**hecho** 2026-11-29 solo en Libro de compras y Cuentas por pagar; Terceros y Empresas siguen con el bus hasta que algo los contabilice) | Mover la publicación dentro de la transacción y al publicador nuevo: Terceros, Empresas, Libro de compras y Cuentas por pagar (mecánico, módulo por módulo; prueba por módulo de que el evento queda en el registro y de que, si se deshace, no queda) | backend | CT-0a | — |
| **CT-0a3** (**hecho** 2026-12-02; decisiones en §4.1 y en la bitácora de `docs/PLAN.md`) | Igual en Bancos, Caja chica, Cuentas por liquidar y Activos fijos; quitar `PublicadorEventosEnBus` de las compartidas y `PublicadorEventosTrasConfirmar` de las composiciones | backend | CT-0a | — |
| **CT-0b** (**hecho** 2026-11-29; falta la consulta `estado_de_la_fecha` antes de eliminar, que va con CT-5) | Libro de compras: `documento_registrado` v2 (con `documentoAfectado` de las notas, §4.2) y `_anulado` v2 (`fecha`, `causa`, `periodoDeclarado`), `documento_eliminado` con fecha; prueba con los montos reales de un documento con combustible, activo y retenciones, y de una nota de crédito sobre una factura del sistema anterior | backend | CT-0a2 | — |
| **CT-0c** | Bancos: los 7 eventos de §4.3; pruebas por tipo (con y sin origen, intereses, transferencia, anulación con y sin inverso) | backend | CT-0a3 | — |
| **CT-0d** (**hecho** 2026-12-02; decisiones al final del documento) | Cuentas por pagar: destino del faltante (migración, Zod, dominio, evento); cliente: selector al liquidar con la nota de CT-P8 (§4.4) | backend + frontend chico | CT-0a2 | — |
| **CT-0b** (**hecho** 2026-11-29; la consulta `estado_de_la_fecha` antes de eliminar quedó en CT-5) | Libro de compras: `documento_registrado` v2 (con `documentoAfectado` de las notas, §4.2) y `_anulado` v2 (`fecha`, `causa`, `periodoDeclarado`), `documento_eliminado` con fecha; prueba con los montos reales de un documento con combustible, activo y retenciones, y de una nota de crédito sobre una factura del sistema anterior | backend | CT-0a2 | — |
| **CT-0c** (**hecho** 2026-12-02; decisiones en §4.3 y en la bitácora de `docs/PLAN.md`) | Bancos: los 7 eventos de §4.3; pruebas por tipo (con y sin origen, intereses, transferencia, anulación con y sin inverso) | backend | CT-0a3 | — |
| **CT-0d** | Cuentas por pagar: destino del faltante (migración, Zod, dominio, evento); cliente: selector al liquidar con la nota de CT-P8 (§4.4) | backend + frontend chico | CT-0a2 | — |
| **CT-0e** (**hecho** 2026-11-23) | Empresas: avisos `carga_por_cerrar` y `carga_por_reabrir` | backend | — | — |
| CT-0f (**hecho** 2026-11-23) | Corregir `diseno-cp5-reportes.md` §2.3 (documentación) | arquitecto | — | — |
| **CT-1** (**hecho** 2026-11-23: migraciones `0000_ct1_cuentas_e_inicios`, `0001_ct1_hoja_de_detalle_y_auditoria` y `0002_bloqueo_del_padre_en_hoja_de_detalle`; decisiones en §5.2 y en la bitácora de `docs/PLAN.md`) | Esqueleto del módulo (`dependeDe: ['terceros']`), `inicios` (con firmantes), `cuentas` (rubros completos de §5.2, `tratamiento_fiscal` nuevo), máscara, disparador de hoja, Excel de cuentas; pruebas de tablas, del disparador y de la API. **Sin plantillas** (van en CT-1p) | backend | — | — |
| CT-1c (**hecho** 2026-11-23) | Inicio (sin la vista previa del caso b) y Nomenclatura (árbol, ventana, Excel) | frontend | CT-1 | — |
| **CT-2** (**hecho** 2026-11-23: migraciones `0003_ct2_enlaces` y `0004_ct2_auditoria_permanente_de_enlaces`; decisiones en §5.3 y en la bitácora de `docs/PLAN.md`) | `enlaces`, catálogo de roles, pregunta `llaves_de_enlace` (respuestas de Bancos, Libro de compras y Cuentas por pagar), Excel | backend | CT-1, CT-0a | — |
| CT-2c (**hecho** 2026-11-23) | Enlaces contables | frontend | CT-2 | — |
| **CT-1p** | Plantillas de la instalación (base, IVA general, régimen sobre las utilidades, agente de retención) con las cuentas y los **enlaces sugeridos** por rol; variable `contabilidad.plantillas.disponibles`; sembrado al iniciar | backend | CT-2 | **Plantilla de cuentas del contador** (con la cuenta de cada rol de §3.9) y los artículos de la LAT sobre los intereses |
| **CT-3** (**hecho** 2026-11-25: migraciones `0005_ct3_periodos_y_partidas` y `0006_ct3_disparadores_y_auditoria`; decisiones en §5.5 y en la bitácora de `docs/PLAN.md`; falta la regla de P-1) | `periodos` (con `definitivo_por`, E-1), `partidas` (con `referencia_de_respaldo`), `lineas_de_partida`, disparadores, correlativo, partidas manuales con aprobación y respaldo, anular y reversar, auditoría permanente; pruebas de los disparadores con SQL directo | backend | CT-1 | **P-1**, solo la regla «respaldo obligatorio en `diario`» (dominio y `partida_al_contabilizar`); sin respuesta se programa el resto y la regla se agrega después |
| CT-3c | Partidas (lista, nueva, ficha) | frontend | CT-3 | P-1 (si el respaldo se marca obligatorio en tipo `diario`) |
| **CT-4** (**hecho** 2026-11-29: migración `0007_ct4_hechos`; decisiones y lo pendiente en §5.7; CT-0a2 solo de Libro de compras y Cuentas por pagar, CT-0b hecho, CT-0d pendiente) | `hechos`, procesamiento por el aviso con `aislar` y veto, reproceso, reglas del Libro de compras (con E-2 y V-5) y de Cuentas por pagar (con V-4); pruebas de cada regla, de idempotencia, de veto y de reproceso; medición con una importación de 5,000 | backend | CT-0b, CT-0d, CT-2, CT-3 | **P-2**, solo la regla del pago `correccion_de_error` (se programa con la transitoria, que es lo que corrige el contador; si el usuario elige b, cambia una línea de la estrategia) |
| **CT-5** (**hecho** 2026-12-02; sin migraciones; decisiones al final de este documento) | Reglas de Bancos (con E-3) y pregunta `estado_de_la_fecha` (Bancos y Libro de compras la usan al anular y eliminar) | backend | CT-0c, CT-4 | — |
| CT-5c | Hechos por contabilizar; «Ver partida» en las fichas de otros módulos | frontend | CT-5 | — |
| **CT-6** (**hecho** 2026-11-29: sin migración; decisiones y lo pendiente al final de §3.6) | Apertura: pregunta `saldos_de_auxiliares` (respuestas de Bancos y Cuentas por pagar), respuesta a `revisar_cierre_de_carga`, avisos de la carga, caso b, Excel de la partida de apertura | backend | CT-0e, CT-4 | — |
| CT-6c | Inicio con vista previa de aperturas | frontend | CT-6, CT-1c | — |
| **CT-7** (**hecho** 2026-11-29: migraciones `0008_ct7_saldos_de_periodo_y_numero_de_diario` y `0009_ct7_numero_de_diario_en_el_disparador`; decisiones al final de este documento; falta el cierre anual y el aviso de atraso de impresión, que esperan a CT-10) | Cierre mensual: reproceso al revisar, revisión con cuadraturas y las revisiones nuevas de §3.7, cerrar, reabrir, `saldos_de_periodo`, regenerar período; cierre anual (§3.8, con `definitivo_por = 'cierre_de_ejercicio'`) | backend | CT-5, CT-6 | **P-3** (`numero_de_diario` al cerrar el mes: si es b, va en este paso); **P-5** (aviso de meses abiertos atrasados) |
| CT-7c | Cierre de mes | frontend | CT-7 | P-5 |
| **CT-8** | Reportes: Diario (orden de V-1), Mayor, Balance de comprobación, Auxiliar por tercero, Hechos sin partida, Partidas por origen, Cuadraturas | backend | CT-7 | P-3 (qué número muestra el Diario) |
| CT-8c | Pantallas de esos reportes | frontend | CT-8 | — |
| **CT-9** (**hecho** 2026-11-30: migraciones `0010_ct9_marcos` y `0011_ct9_auditoria_permanente_de_marcos`; decisiones al final de este documento) | Estados financieros con comparativos y rótulo del marco, Libro de Inventarios, flujo indirecto, firmas; tabla `marcos` (§5.11b) | backend | CT-8 | **P-6** (marco por ejercicio) |
| CT-9c | Pantallas de los estados; marco por ejercicio en Inicio | frontend | CT-9 | P-6 |
| **CT-10** (**hecho** 2026-11-30: migraciones `0012_ct10_impresiones` y `0013_ct10_auditoria_permanente_de_impresiones`; decisiones al final de este documento) | Impresión con folios (PDF, `impresiones`, `folios` con la habilitación, anexo del resumido, constancia de anulación, definitivo, bloqueo por la puente, aviso de libros atrasados) | backend | CT-9 | **P-4**, **P-5**, **P-7**; del contador (no bloquea, según él): texto oficial del art. 382 y canal vigente de la habilitación |
| CT-10c (**hecho** 2026-11-30) | Impresión de libros | frontend | CT-10 | P-5 |
| CT-11 | Reglas de Caja chica (con V-2), Cuentas por liquidar, Activos fijos y Multimoneda; sus respuestas a `saldos_de_auxiliares` (con `documentos_por_asignar` y los de más de 30 días) y `llaves_de_enlace`; Activos fijos responde `bases_fiscales_y_contables` (aviso de CT-P18) | backend | CT-0a3, CT-4 (las reglas) y CT-7 (cuadraturas y avisos del cierre); los eventos que falten en esos módulos (revisar al empezar) | — |
| **CT-12** (**hecho** 2026-12-02; decisiones al final de este documento) | Aviso al desactivar Contabilidad en Plataforma (CT-P16, texto de R-1): el módulo declara su aviso y la ventana de confirmación lo muestra | backend + frontend chico | CT-1 | — |
| CT-11 (**hecho** 2026-12-02; decisiones y lo pendiente al final de este documento; sin migración) | Reglas de Caja chica (con V-2), Cuentas por liquidar, Activos fijos y Multimoneda; sus respuestas a `saldos_de_auxiliares` (con `documentos_por_asignar` y los de más de 30 días) y `llaves_de_enlace`; Activos fijos responde `bases_fiscales_y_contables` (aviso de CT-P18) | backend | CT-0a3, CT-4 (las reglas) y CT-7 (cuadraturas y avisos del cierre); los eventos que falten en esos módulos (revisar al empezar) | — |
| CT-12 | Aviso al desactivar Contabilidad en Plataforma (CT-P16, texto de R-1): el módulo declara su aviso y la ventana de confirmación lo muestra | backend + frontend chico | CT-1 | — |
| CT-QA | Punta a punta en el navegador: iniciar → enlazar → factura → pago → anulación → cierre con cuadraturas → reabrir → imprimir; saldos iniciales → cierre de la carga con la puente en cero | pruebas-qa | CT-10c, CT-11 | — |
| **CT-ORI** | **Hecho (servidor, 2026-12-22; «CT-ORI hecho» al final, con decisiones y pendientes; migraciones de Cultivos `0057` y `0058` y de Contabilidad `0020`; validado por `contador-guatemala`; pendientes: ayuda en pantalla de la partida de ajuste y cotejo del Decreto 10-2012, art. 25).** Protección del origen contable: no se anula, elimina ni reabre un origen con costo asignado o cargo vigente aunque Cultivos esté apagado; segunda defensa con error propio en la bandeja y en el cierre; no se reabre un mes de depreciación que recogió la apertura; aviso al apagar Cultivos. Ver `diseno-cultivos.md`, «CU-CT: cuarta revisión», decisiones 5 y 6. Lo planifica `arquitecto-de-datos` y lo valida `contador-guatemala` | backend | CU-CT-a | — |
| **CT-ORI-b** | **Hecho (2026-12-22; «CT-ORI-b hecho» al final, con la respuesta del representante a los hallazgos de la revisión; migraciones de Contabilidad `0023` y `0024`; validado por `contador-guatemala`, correcto con ajustes, ya aplicados); obligatorio antes del primer cliente en producción.** Apertura de Activos fijos con el auxiliar completo: costo, construcciones en curso y depreciación acumulada al día anterior al inicio, con el mismo criterio que la cuadratura. No cuenta dos veces lo que ya tiene partida propia vigente (un cierre registrado tarde). La vista previa separa «carga inicial» de «movimientos posteriores». Pruebas: el mayor iguala al auxiliar el día del inicio con meses cerrados antes, activos comprados antes, un cierre tardío y apertura armada de nuevo, y un activo dado de baja antes. Al terminar se revisa si el mensaje de `mes_en_la_apertura` puede ser más preciso. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala` | backend + frontend chico | CT-ORI | — |
| **CT-ORI-c** | **Hecho (servidor, 2026-12-22; «CT-ORI-c hecho» al final, con decisiones y pendientes; migración de Contabilidad `0027`; C-1 y C-2 validadas por `contador-guatemala`, con el ajuste de C-1 programado); obligatorio antes del primer cliente en producción.** No se deshace una baja, una venta, una puesta en uso ni un alta de origen que recogió la apertura, por cualquier camino y con Contabilidad activa o apagada. Pruebas: cada camino bloqueado con su mensaje (incluye un terreno y un activo anulado desde su módulo de origen), sin que cambie el activo ni queden auditoría o evento; una baja anterior al inicio sin partida de apertura del módulo, también bloqueada; permitido lo registrado tarde, el bien de control y el activo cuyo costo se capitalizó todo después del corte; el borrado completo de una empresa sigue funcionando; la salida completa (reabrir la carga, corregir, cerrar) cuadra. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-b, hallazgos de la revisión», decisión 4 | backend | CT-ORI-b | — |
| **CT-ORI-e** | **Hecho (2026-12-22); pantallas en CT-ORI-ec; obligatorio antes del primer cliente en producción.** Migración de Activos fijos `0016`; Contabilidad sin migración. Decisiones en «CT-ORI-e: diseño de datos (2026-12-22)», «Cómo quedó»; validado por `contador-guatemala`; C-6 respondida (la mejora que suma con fecha anterior a una nota con exceso se rechaza). Exceso contable de una nota de crédito (Activos fijos y Contabilidad): se mide contra cero, rebaja la acumulada contable del auxiliar y se devuelve al anular la nota. Pruebas: el valor en libros nunca es negativo; nota y luego baja (la partida cuadra); nota y luego anulación; nota antes y después del inicio contable; valor en libros entre cero y el residual, sin ingreso. Se corrige la prueba de `tramos-de-cambio.prueba.ts` que espera un exceso contra el residual. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 3 | backend | CT-ORI-b | — |
| **CT-ORI-ec** | **Hecho (2026-12-22); decisiones y pendientes en «CT-ORI-ec hecho».** Pantallas de CT-ORI-e, en Activos fijos («Cliente (paso 6)» de «CT-ORI-e: diseño de datos (2026-12-22)» y las dos respuestas del representante que siguen): la línea «Exceso sobre el valor en libros» en las mejoras, el aviso de P-2 al anular una nota de crédito (no sale al anular una mejora que suma) y las notas de ayuda de C-1 a C-4 y C-6. Además, la prueba del texto del exceso en el reporte de movimientos del servidor | frontend | CT-ORI-e | — |
| **CT-ORI-d** | **Hecho (2026-12-22); validado por `contador-guatemala`, correcto con ajustes, ya programados; obligatorio antes del primer cliente en producción.** Migración de Libro de compras `0046` (índice); Contabilidad y Activos fijos sin migración. Activos fijos informa en la apertura las compras por capitalizar (`puente_compras_de_activos`); la compra y la nota de activo fijo cargan la puente por el costo completo (C-1 como se recomendó); las notas sin marca no entran (su partida va en CT-ORI-g); descartes y bienes de control cuentan como estén al armar; la puente solo admite propiedad, planta y equipo u otros activos; avisos al armar y al devolver una línea descartada antes de armar (también en pantalla). La cuadratura mensual de la puente sigue diferida. Decisiones y pendientes en «CT-ORI-d programado (2026-12-22)». Prueba 23 (empresa y contabilidad desde el mismo día) y unitaria del corte. Las compras anteriores al inicio de la empresa quedan pendientes en AF-3d (capitalizarlas desde la bandeja), CT-ORI-g e INV-5d (causa al descartarlas). La fecha con que Cultivos carga el gasto de una compra anterior va en CU-5f (`diseno-cultivos.md`), antes del primer cliente que use Cultivos. Pendiente de `contador-guatemala`: cotejo de la Ley del IVA (art. 20) y del Decreto 10-2012 (arts. 23 e, 25 y 26). Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa» | backend y cliente | CT-ORI-b | — |
| **CT-ORI-f** | **Hecho (servidor, 2026-12-22; «CT-ORI-f hecho» en `diseno-contabilidad.md`, con decisiones y pendientes; migración de Contabilidad `0028`), con el paso 5 (P-5); obligatorio antes del primer cliente en producción.** Sin pantallas. Sin cambios en Cultivos. No se reabre la carga inicial con la apertura armada y Contabilidad apagada (P-2); no se elimina un activo con un costo anulado en un día distinto del que contó (P-3); no se cancela ni se rearma la apertura si un módulo que la tiene vigente está apagado (P-4). P-3 vale también al eliminar un saldo inicial y al anular una división (P-5), con los costos en la auditoría; los textos piden el módulo a soporte. Pruebas. P-2: rechazada con su mensaje sin que cambien la carga, la auditoría ni los eventos; permitida sin contabilidad iniciada, con la apertura cancelada y con Contabilidad activa; la salida completa cuadra; Contabilidad apagada con la carga ya reabierta y vuelta a activar. P-3: anulado el mismo día se elimina; anulado otro día se rechaza con la apertura armada, con la carga reabierta, sin contabilidad iniciada y con Contabilidad apagada; al rearmar, construcciones en curso queda en cero. P-4: rechazo que nombra el módulo al reabrir la carga y al cambiar la fecha o el caso del inicio; permitido con el módulo activo; aviso en el cierre si se apagó con la carga reabierta. Además, el borrado completo de una empresa sigue funcionando. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-c, P-1 a P-4, C-1 y C-2» y, en `diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8» | backend | CT-ORI-c | — |
| **CT-ORI-g** | **Diseño validado por `contador-guatemala` (2026-12-23), correcto con ajustes; ver la respuesta del representante a C-1 a C-7 y P-1 a P-3. Hecho (2026-12-23), servidor y pantallas; obligatorio antes del primer cliente en producción.** Ver «CT-ORI-g: servidor programado (2026-12-23)». La puente de compras de activos se salda sola: aplicar a un activo una nota de crédito sin marca, descartar una línea, devolverla, llevarla a bien de control y deshacerlo llevan su partida (regla A/B/C); lo hecho antes de armar la apertura no, si ella recogió la compra; si la compra tiene partida propia, sí. Los eventos de capitalización, mejora y costo anulado dicen de qué documento y línea viene cada costo. Concepto de gasto en las ventanas de descarte y de bien de control; causa al descartar una compra emitida antes del inicio de la empresa, con su clave (`activos-fijos.bandeja.causa_al_descartar_compra_anterior`); aviso de la nota sin marca con su clave; procedencia obligatoria de los costos manuales; la mejora no va antes que su nota de crédito; el Libro de compras propone en la nota la marca de su factura; se retira el aviso al devolver. Definidos los costos manuales, la puente entra en la cuadratura mensual; al entrar, la puente cuenta el bien de control por sus fechas (`creado_en` y `anulado_en`); la apertura lo sigue contando como esté al armar. Pruebas: nota sin marca del mismo ejercicio, de otro, recogida por la apertura y pendiente; aplicar y anular la nota; descartar y devolver antes y después de armar, y con la apertura rearmada; bien de control que se deshace; ida y vuelta con cada cuenta en cero; sin crédito fiscal; IVA no acreditable con cuenta propia; aviso encendido y apagado; cuadratura sin diferencia con compras por capitalizar y con una diferencia real; Activos fijos apagado; Contabilidad apagada y reproceso. Además: con la contabilidad desde el inicio de la empresa, descartar antes de armar con cada causa (la puente queda en cero y, con «Ya está en los saldos iniciales», el gasto no cambia) y devolver (la cuenta que cargó el descarte vuelve a cero); nota de crédito con cada causa; los tres valores de la clave. Además: bien de control con un costo anulado en otro mes: no se elimina, y ni la puente ni el gasto de un mes pasado cambian. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Y las de la sección «Pruebas» del diseño: descartar, devolver y descartar dentro del año siguiente; fecha del sistema anterior al inicio contable; bien de control con dos compras. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones», decisión 2. Ver también la respuesta sobre compras anteriores al inicio de la empresa, decisiones 3 y 4 («Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa»). Decide también, con `contador-guatemala`, si la causa se acepta en un bien de una compra posterior al inicio (`diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-5d», punto 3). Diseño: «CT-ORI-g: diseño de datos (2026-12-23)». Corregidos los hallazgos de la revisión con C-8, A-1 y A-2 (ver la respuesta del representante sobre ellos). Queda para AF-3d el aviso «Se puede aplicar a un activo desde…». | backend + frontend chico | CT-ORI-d | — |
| **CT-ORI-h** | **CT-ORI-h1 hecho (2026-12-23)**, con sus decisiones y pruebas pendientes en «CT-ORI-h1 hecho (2026-12-23)», al final. **CT-ORI-h2 hecho (2026-12-23)**, en «CT-ORI-h2 hecho (2026-12-23)», al final. **CT-ORI-h3 hecho (2026-12-23)**, en «CT-ORI-h3 hecho (2026-12-23)», al final. **Los tres pasos son obligatorios antes del primer cliente en producción. Diseño validado con correcciones (2026-12-23):** «CT-ORI-h: diseño (2026-12-23)», al final, con la respuesta del representante; antes de cada paso, `contador-guatemala` relee lo que cambió (V-1 a V-4). Anular lo que recogió la apertura lleva su partida con la fecha de la anulación; al rearmar se anula y se vuelve a hacer, en todos los módulos. En una compra recogida, sus partidas de descarte, devolución o marca se reversan con esa fecha. Eliminarla se rechaza. **CT-ORI-h1:** motor, compras y notas, las dos puentes, rearme, rechazo al eliminar y detalle visible en todos los módulos, con «Marcar como resuelto» (servidor y pantalla). **CT-ORI-h2:** Cuentas por pagar, Caja chica, Cuentas por liquidar, recepciones y la diferencia explicada en la revisión del cierre. **CT-ORI-h3:** Bancos y labores de Cultivos, con las tres pruebas de CU-9d; la corrección de notas bancarias, en su propio commit. Migraciones previstas `0032` y `0033`. Pruebas en la sección 10 del diseño | backend + frontend | CT-ORI-f, CT-ORI-g | — |
| **CT-ORI-p** | **Pendiente; antes del primer cliente que use Planilla con Contabilidad.** La partida automática al anular lo que recogió la apertura en Planilla: planilla, pago, abono, deuda, reintegro, retiro, condonación, declaración del IGSS, pago de ISR y anticipo anulado desde Bancos. Mientras tanto queda `con_error`, visible (CT-ORI-h1). Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «CT-ORI-h: diseño (2026-12-23)», sección 6, en `diseno-contabilidad.md` | backend | CT-ORI-h1 | — |
| **CT-ORI-q** | **Hecho (2026-12-25) solo para quien empieza la contabilidad el mismo día que la empresa:** ahí no ocurre y queda la prueba (ver «CT-ORI-q hecho», al final). **Pendiente antes del primer cliente cuya contabilidad empiece después** (caso `posterior`): La partida automática al anular lo que recogió la apertura en Cultivos, salvo las labores (van en CT-ORI-h3): cargos, asignaciones, repartos, pérdidas, aplicaciones, cosechas, cierres y rentas. Mientras tanto queda `con_error`, visible. Lo anterior al inicio de la empresa sigue la regla de CU-9d. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «CT-ORI-h: diseño (2026-12-23)», sección 6, en `diseno-contabilidad.md` | backend | CT-ORI-h3 | — |
| **CT-ORI-r** | **Pendiente; antes del primer cliente que use cada módulo con Contabilidad.** La partida automática al anular lo que recogió la apertura en Multimoneda (cierre cambiario), Inventarios (salidas, ajustes, traslados, deterioro y saldos iniciales), Caja chica y Cuentas por liquidar (fondo, reposición, arqueo, anticipo y liquidación) y Cuentas por pagar (saldos iniciales). Se puede partir por módulo. Mientras tanto queda `con_error`, visible. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «CT-ORI-h: diseño (2026-12-23)», sección 6, en `diseno-contabilidad.md` | backend | CT-ORI-h1 | — |
| **CT-ORI-s** | **Hecho (2026-12-26, servidor y textos del cliente; marcado CT-ORI-ST).** «Se declaró» es un hecho del documento (hay una declaración de su período posterior a su registro); con IVA declarado se reversa aunque el mes siga abierto, y lo declarado se anula, no se elimina. Sin migración, permisos ni configuración. Ver «CT-ORI-ST hecho (2026-12-26)», al final | backend | CT-ORI-h1 | — |
| **CT-ORI-t** | **Hecho (2026-12-26; marcado CT-ORI-ST): sin código nuevo.** La diferencia de Q11,200 ya la explica la conciliatoria de DEMO-6j (`anulada_despues`); R3 del dictamen no se programó (D-1, pendiente de que la confirmen el contador y el representante). Se agregaron las pruebas. Ver «CT-ORI-ST hecho (2026-12-26)», al final | backend | CT-ORI-h1 | — |
| **CT-ORI-i** | **Hecho (2026-12-23)**, con sus decisiones y pendientes en «CT-ORI-i hecho (2026-12-23)», al final. Con la apertura sin armar no se imprime ningún libro en definitivo (`apertura_sin_armar`, 422); la copia sí, con una leyenda. El cierre del ejercicio, cuando se programe, lleva la misma regla. La revisión del cierre de la carga y la vista previa nombran también al módulo apagado que solo tenía registros tardíos, y avisan, con el módulo y el monto, de la compra tardía con líneas de activo fijo o de inventario de un módulo apagado. Pruebas: los cuatro libros rechazados con la carga abierta, con la apertura cancelada y por falta de enlaces, sin gastar folios ni dejar meses definitivos; permitidos al armarla, también sin saldos que llevar; la copia con su leyenda; los dos avisos cuando salen y cuando no. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisiones 3 y 5 | backend | CT-ORI-f | — |
| **CT-ORI-j** | **Pendiente; antes del primer cliente con Inventarios, Activos fijos y Contabilidad.** Salida de Inventarios a una obra, anulada en otro mes: el auxiliar sigue contando el costo hasta el día antes de anularlo y el mayor ya no lo tiene. El auxiliar debe seguir al mayor: si la partida se anuló, el costo no cuenta en ningún corte; si se reversó porque el mes estaba cerrado, cuenta hasta el día antes de la reversa (`costoSql` y su copia en la `0027`, con una migración nueva). Pruebas: primero, una que reproduzca el descuadre; anulada dos meses después, con el mes de la salida abierto y cerrado en Contabilidad; la cuadratura de cada mes sin diferencias; salida anterior al inicio de la contabilidad, con la apertura rearmada y sin rearmar; eliminar el activo. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 6 | backend | CT-ORI-f | — |
| **CT-FI-a** | **Hecho (servidor, 2026-12-23; ver «CT-FI hecho», al final).** La fecha de efecto de una compra sale de su emisión (`fechaEmision`, que ya viene en el evento) y del inicio vigente de la empresa, al contabilizar y al reprocesar, no de la que guardó el evento. No mueve partidas ya hechas. Es el que más importa de los cinco que salieron de CU-9d: sin él, una deuda puede quedar fuera de la contabilidad. Pruebas: compra al crédito del 20/12/2026 por Q896.00, registrada con inicio el 01/01/2027, y la empresa y la contabilidad pasan al 01/02/2027: lleva partida del 01/02/2027 (Debe gasto 800.00 e IVA crédito 96.00; Haber Proveedores 896.00), no está en la apertura al 31/01/2027 y febrero cuadra; igual con una del 10/01/2027; sin crédito fiscal, todo va al gasto. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Diseño: «CT-FI: diseño de datos (2026-12-23)», al final; se programa junto con los otros dos. Ver «Respuesta del representante del usuario (2026-12-23): CU-9d», punto 3, en `diseno-cultivos.md` | backend | — | — |
| **CT-FI-b** | **Hecho (servidor, 2026-12-23; ver «CT-FI hecho», al final).** Contabilidad escucha `empresas.fecha_de_inicio_por_cambiar` y rechaza el cambio si ya hay partidas y su inicio no puede seguir a la fecha nueva, o si la contabilidad empieza en una fecha posterior y la nueva de la empresa la iguala o la pasa. El mensaje dice cómo salir. Su rechazo sale antes que el de los demás módulos, para que nadie anule un mes entero y hasta entonces lo sepa; hoy el mediador pregunta en el orden en que se registran los módulos, y cómo se logra lo define el diseño de este paso. De preferencia antes de CU-9c. Pruebas: con partidas, se rechaza; sin partidas, se acepta; empresa desde el 01/01/2027, contabilidad desde el 01/02/2027 sin partidas, carga reabierta y empresa al 01/03/2027, se rechaza (hoy cierra sin aviso); con Inventarios y Cultivos activos y con registros que también rechazarían, responde primero Contabilidad. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Diseño: «CT-FI: diseño de datos (2026-12-23)», al final; se programa junto con los otros dos. Ver «Respuesta del representante del usuario (2026-12-23): CU-9d», punto 3, en `diseno-cultivos.md` | backend | — | — |
| **CT-FI-c** | **Hecho (servidor, 2026-12-23; ver «CT-FI hecho», al final).** Al reabrir la carga inicial, rechaza si hay cualquier mes no abierto desde el de la apertura (`ultimoNoAbierto`), y dice cuál. Hoy solo mira el mes de la apertura. De preferencia antes de CU-9c. Pruebas: inicio el 01/12/2026 con diciembre abierto y enero cerrado, se rechaza; con los dos abiertos, se reabre. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Diseño: «CT-FI: diseño de datos (2026-12-23)», al final; se programa junto con los otros dos. Ver «Respuesta del representante del usuario (2026-12-23): CU-9d», punto 3, en `diseno-cultivos.md` | backend | CT-ORI-f (mismo archivo) | — |
| **CT-ORI-k** | **Hecho dentro de CT-FI (A6, 2026-12-23; validado por `contador-guatemala`, P-4).** Incluye la nota que sale de la puente de Activos fijos (descartada como gasto o llevada a bien de control). La nota de crédito de una compra anterior que está en el Libro de compras rebaja el gasto, y no va a otros ingresos, si el ejercicio de la factura no está cerrado (E-2). Compara la fecha de efecto de la factura (la mayor entre su emisión y el inicio de la empresa); si es del sistema anterior, su emisión; se compara el **año** con el del inicio contable (ya hecho en INV-5d). Vale para toda nota, no solo de inventario (`libro-de-compras-registrado.ts`, `libro-de-compras-marca.ts`). La prueba 9 de INV-5d cambia aquí: gasto 800.00 y otros ingresos 0.00. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver `diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-5d», punto 7. Falta un dato en el evento: `marca_de_inventario_cambiada` solo trae la emisión y no dice si la factura está en el Libro o es del sistema anterior (`diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-5d, nota de una factura del sistema anterior del mismo año», punto 4). CT-ORI-i y CT-ORI-j son otros pasos | backend | INV-5d | — |
| **CT-ORI-l** | **Pendiente; obligatorio antes del primer cliente en producción que use Activos fijos con Contabilidad.** Costo manual de un **activo del balance** con contrapartida de resultados (`planilla_de_obra`, `donacion_recibida`, `otra`) de un ejercicio anterior: anularlo carga `ajustes_de_ejercicios_anteriores`, no el gasto ni el ingreso de este año; registrarlo abona ajustes, para lo que el evento lleva la fecha propia del costo; pasarlo a otra obra no cambia. Registro y anulación, en el mismo paso. Pruebas: anulado en otro año; anulado y registrado otra vez, con fecha de cada año; pasado a otra obra en otro año y anulado después; en una mejora con varias procedencias; anterior al inicio contable; contrapartida de balance, sin cambio; versión 1, sin cambio. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-23): CT-ORI-g, costos manuales de un bien de control», punto 3 | backend | CT-ORI-g | — |
| **CT-LOC** | **Hecho (2026-12-23; «CT-LOC hecho» al final, con decisiones y pendientes).** Las líneas de distinta localidad o departamento ya no se juntan ni se compensan entre sí en las partidas automáticas y de apertura. Sin migración. Es el primer commit de CT-ORI-m | backend | — | — |
| **CT-REP** | **Hecho (2026-12-24; «CT-REP hecho» al final, con decisiones y pendientes).** Botón «Volver a procesar» en «Hechos sin partida»; el motivo de `falta_enlace` nombra el rol y el concepto y enlaza a «Enlaces contables»; los motivos que pedían volver a procesar nombran el botón. Sin migraciones | backend + frontend | CT-ORI-u | — |
| **CT-ORI-m** | **Hecho (2026-12-24; decisiones y pendientes en «CT-ORI-m hecho», al final).** Reconocer lo ya contabilizado por la partida original y no por el enlace de hoy: (H1) una reclasificación de faltante o pérdida que se reprocesa ya en otro ejercicio no hace partida; (H2) el IVA ya declarado de una compra anulada va a `iva_por_rectificar` aunque el enlace haya cambiado; (H3) lo mismo con la nota de crédito que fue a «otros ingresos»; (H4) el soporte retirado vuelve desde la cuenta que lo recibió; (H5) el mensaje de cuenta inactiva dice cuál es y qué hacer; (H6) aviso de una cuenta sin enlace que quedó con saldo; (H8) el gasto reclasificado sale de la cuenta que lo recibió; (H9) el cierre sigue contando lo que quedó en la cuenta vieja; (H11) el recálculo de un costo corrige la cuenta que cargó la salida. Además, dos centros de costo de la misma cuenta ya no se juntan en una línea (es CT-LOC: se corrige una sola vez). Los centros de costo ya no se juntan en una línea: hecho en CT-LOC. Dictamen: «CT-ORI-m: dictamen (2026-12-23)»; diseño validado por `contador-guatemala`, con ajustes ya incorporados, y confirmado por el representante el 2026-12-23: «CT-ORI-m: diseño de datos (2026-12-23)», al final. **Se suma (2026-12-23, CT-ORI-h):** el enlace o la categoría del proveedor cambiados después de armar la apertura; la partida que anula algo recogido debe usar la cuenta que usó la apertura. Prueba: cambiar el enlace de la puente y el de Proveedores después de armar y anular la compra; las dos cuentas quedan en 0 | backend | CT-ORI-g, CT-FI, CT-ORI-h1 | — |
| **CT-ORI-n** | **Hecho (2026-12-24; decisiones y pendientes en «CT-ORI-n hecho», al final).** Reclasificar un movimiento bancario (H10): en el mismo ejercicio sale de la cuenta que de verdad se usó; en otro, de resultados a resultados no hay partida y queda el aviso, y entre resultados y balance la parte de resultados va a `ajustes_de_ejercicios_anteriores`. Regla del contador en «CT-ORI-m: diseño de datos (2026-12-23)», sección 4; el momento, confirmado por el representante el 2026-12-23: no es condición de la primera demo. Con él van los arreglos de la revisión de CT-ORI-m (orden de H11, fecha de los cargos y lo usado por documento) | backend | CT-ORI-m | — |
| **CT-ORI-u** | **Hecho (2026-12-24; decisiones y pendientes en «CT-ORI-u hecho», al final).** Reprocesar una corrección (al regenerar un mes) ya no borra en silencio lo contabilizado después, en otro mes, sobre el mismo documento: esos hechos vuelven a pendientes y se rehacen en orden en la misma corrida. Antes del primer cliente en producción | backend | CT-ORI-n | — |
| **CT-INV-a** (**hecho** 2026-12-22, servidor; ver «CT-INV-a: hecho» al final) | Validado por `contador-guatemala` el 2026-12-22 (C-1 a C-8), con las correcciones de la revisión ya hechas. Roles de inventario, puente de compras de inventario, recepción, devoluciones a proveedor, entradas, salidas (la venta y su devolución quedan en espera), faltantes y sobrantes, deterioro, anulaciones, bloqueo del tipo de inventario, saldos para la apertura y la cuadratura. Migraciones de Libro de compras, Inventarios (incluida la `0031`) y Contabilidad | backend | — | C-1 a C-7 |
| **CT-INV-ac** (**hecho** 2026-12-22; ver «CT-INV-ac: hecho» al final) | Pantallas: enlaces por rubro y por causa (`cuentasPorLlave`), error del tipo del artículo, «con soporte» / «sin soporte», días de aviso del puente, aviso de la nota de crédito sin marca y su clave, y las ayudas de la existencia inicial y del retiro del dueño. De la segunda revisión: la ayuda de la carga inicial («Si una factura anterior al inicio se va a registrar en el libro de compras, no la incluya también en los saldos iniciales») y el motivo visible de la marca `sin_partida` («La compra ya está anulada») | frontend | CT-INV-a | — |
| **CT-INV-b** (**hecho** 2026-12-22, servidor; ver «CT-INV-b: hecho» y «CT-INV-b: respuesta del representante» al final) | **Obligatorio, junto con CT-INV-a, antes del primer cliente con Inventarios y Contabilidad.** Reparto por salida, costos adicionales, rebajas y recálculos, clave `ajuste_de_lo_salido` y reclasificación por soporte posterior. Además: la rebaja usa la cuenta y el aviso de la nota sin marca; aviso del cierre por la nota de un ejercicio anterior; anular después de cambiar el tipo del artículo (con `arquitecto-de-datos`); llave `recuperacion_de_costos` de `otros_ingresos`. De la segunda revisión (decisión 5): que el puente con saldo salga en el cierre con Inventarios apagado después de usarlo, revisando también el puente de activos; lo confirma y propone `arquitecto-de-datos` | backend | CT-INV-a | — |
| **CT-INV-bc** (**hecho** 2026-12-22; ver «CT-INV-bc: hecho» al final) | Pantallas de CT-INV-b: completar el soporte de un faltante aprobado, la clave `ajuste_de_lo_salido`, la llave `recuperacion_de_costos` y los hallazgos nuevos del cierre. De la respuesta del representante: ayuda de la clave (B-P1: «Si tiene rentas exentas o gastos no deducibles, use “Según el destino de cada salida”»); aviso y ayuda del flete de una obra en uso (B-P3, decisión 5); ayuda del soporte tardío («Un acta hecha después puede no servir para el ISR. Consulte a su contador»; «con soporte» nunca se muestra como «deducible»); aviso de la factura del faltante si la empresa genera débito fiscal y `requiere_factura` (B-P5, decisión 7); la pantalla muestra que sigue trabajando y no deja enviar dos veces (B-P6); la fila de recuperación solo ofrece cuentas de ingresos. Mejora posterior, no frena: guardar la fecha del soporte | frontend | CT-INV-b | — |
| **INV-SF** (**hecho** en el servidor, 2026-12-23: migraciones de Contabilidad `0030` y de Inventarios `0038`; ver «CT-INV-bc: respuesta del representante» y «Hecho al programar» en `diseno-inventarios.md`) | Soporte y factura del faltante: resolver la marca «Requiere factura», corregir o quitar el soporte y lo demás de su decisión 5. Diseño: `diseno-inventarios.md`, «INV-SF: diseño de datos (2026-12-23)»; lo contable, en sus apartados G.5 y K. **Antes de la primera empresa en producción que use Inventarios** | backend | CT-INV-b | — |
| **INV-SFc** (**hecho**, 2026-12-23) | Pantallas de INV-SF, incluida la causa y el soporte de un faltante de conteo | frontend | INV-SF | — |
| **CT-INV-d** | **Hecho (2026-12-25)**, ver «CT-INV-d hecho» al final. La nota de crédito sin marca de un ejercicio anterior va a `ajustes_de_ejercicios_anteriores` y no al gasto del concepto, en la devolución y en la rebaja de costo. Solo hechos nuevos. El aviso del cierre se conserva y dice que no corrige la declaración de ISR. Pruebas: mismo ejercicio (sin cambio), otro ejercicio, su anulación, con y sin crédito fiscal, y lo ya contabilizado sin reprocesar. Validado por `contador-guatemala` (C-3 de CT-ORI-g) | backend | CT-INV-b | — |
| Regla de venta | Activar `salida_por_venta` y `devolucion_de_venta`, que esperan desde CT-INV-a | backend | CT-INV-a, junto con VCJ-12 | — |
| CT-INV-c | Sistema `periodico` y reclasificación del tipo de un artículo; diseño propio | backend y frontend | CT-INV-b; antes del primer cliente que lo pida | — |
| CT-14 | Fase 2: impuesto diferido | backend y frontend | CT-9 | Diseño propio |

**Orden sugerido**: CT-0a primero (destraba todo lo que publica). En paralelo y sin bloqueos: CT-0e, CT-0f y la cadena
CT-1 → CT-2 → CT-3 (no dependen de CT-0). Después de CT-0a: CT-0a2 y CT-0a3 en paralelo; luego CT-0b, CT-0c y CT-0d.
CT-4 junta las dos ramas. CT-1p entra en cuanto el contador entregue la plantilla (antes de CT-QA y de ofrecer el módulo:
sin plantilla, la nomenclatura se crea a mano o por Excel).

## 16. Preguntas para el usuario

_Respondidas el 2026-11-19: el usuario aceptó todas las recomendaciones (ver «Respuestas del usuario (2026-11-19)»)._

| # | Pregunta | Opciones | Recomendación |
|---|---|---|---|
| CT-P1 | ¿De qué depende el módulo y quién ve qué? | a) De nada; b) de **Clientes y proveedores** (`terceros`), sin alcance por registro; c) de Bancos, Libro de compras y Cuentas por pagar | **b**: el auxiliar por tercero lleva llave a terceros; depender de los demás obligaría a activarlos todos. Quien entra a Contabilidad ve toda la de la empresa |
| CT-P2 | ¿Cómo llegan los hechos? (dictamen 3) | a) Suscriptor del bus; b) aviso dentro de la transacción; c) registro de eventos en el core + aviso + reproceso | **c** (§3.2): no se pierde nada y el veto sale para todos |
| CT-P3 | ¿Cómo nace la nomenclatura? (dictamen 1) | a) Una plantilla; b) plantillas por régimen (base + IVA general + sobre las utilidades + agente de retención), las de rubro con su módulo; c) desde cero o Excel | **b**, con Excel y «copiar de otra empresa» por Excel; máscara de 4 a 6 niveles, 5 por omisión |
| CT-P4 | Factura con fecha en un mes cerrado (dictamen 2) | A primer día abierto; B bloquear; C mes cerrado | **A** |
| CT-P5 | ¿Desde cuándo lleva contabilidad una empresa que ya usaba Arrancar? | a) Siempre desde su fecha de inicio (reprocesando todo); b) desde una fecha posterior con apertura por saldos de los auxiliares; c) las dos, a elegir | **c** (§3.6); a solo si el registro de eventos ya existía en esa fecha |
| CT-P6 | Puente de apertura distinta de cero al cerrar la carga | a) Bloquear; b) pedir motivo (como las demás diferencias de EM-2) | **b**, con la diferencia por módulo a la vista |
| CT-P7 | ¿Proveedores en una cuenta o por categoría? | a) Una; b) por categoría de proveedor (local, exterior, activos…) | **b** opcional: sin enlace por categoría, la de omisión |
| CT-P8 | Faltante de retiros y de caja chica (dictamen 9) | Lo decide quien liquida / el contador después | **Quien liquida**, y viaja en el evento (CT-0d) |
| CT-P9 | Marco contable (dictamen 10) | NIIF para las Pymes / base fiscal | Interruptor por empresa, **NIIF Pymes** por omisión (con Activos fijos en «contable = fiscal» no cambia nada hasta que difieran) |
| CT-P10 | Períodos (dictamen 12) | 12 / 12 + período 13 | **Con el 13** |
| CT-P11 | Reabrir (dictamen 13) | Cualquiera con permiso / con permiso y motivo / nunca después de imprimir | **Permiso y motivo**, solo el último cerrado, **nunca** definitivo (impreso o ejercicio cerrado) |
| CT-P12 | Aprobación y cuentas de control (dictamen 14 y 7) | Aprobación: sin / opcional por empresa. Control: prohibidas / con permiso y marcadas / libres | Aprobación **opcional, apagada**; control **con permiso y marcadas** |
| CT-P13 | ¿El cierre de mes bloquea con diferencias? (dictamen 15) | Bloquea / avisa y pide motivo | **Avisa y pide motivo** |
| CT-P14 | Diario impreso (dictamen 5) | Por documento / resumen por módulo y día / resumen mensual con auxiliares | Guardar siempre el detalle y elegir **al imprimir** entre detallado y resumido mensual (que lo confirme el contador de la empresa) |
| CT-P15 | Comisiones del banco con FEL (dictamen 8) | a) Por Libro de compras; b) por Bancos sin crédito; c) la empresa elige | **c** con **a** por omisión (variable de empresa) |
| CT-P16 | ¿Se puede desactivar Contabilidad con partidas? | a) No; b) sí, con aviso, y al reactivarla se reprocesa | **b**: el registro del core evita los huecos; el aviso explica que lo de mientras no tendrá veto |
| CT-P17 | Momento del gasto de caja chica (dictamen 6, V-1 de Caja chica) | Al asignar / al reponer | **Al asignar**, con la transitoria «Documentos por asignar» (§7) |
| CT-P18 | ¿Impuesto diferido en v1? (dictamen 11) | En v1 / fase 2 | **Fase 2** (CT-14), anual con trimestral opcional |

## 17. Para validar con el contador antes de programar

_Validado el 2026-11-19: `dictamen-contabilidad-validacion-2026-11-19.md`, «correcto con ajustes»._

| # | Punto | Propuesta del diseño | Resultado | Dónde quedó |
|---|---|---|---|---|
| V-1 | Saldos iniciales de los módulos por la pregunta al cerrar la carga, no como hechos (§3.6) | Mismas partidas, sin evento de saldo inicial | **Correcto**; ajuste menor: aperturas primero en el Diario | §3.6, §12, R-9 |
| V-2 | Transitoria «Documentos por asignar» para lo que va a Caja chica y Cuentas por liquidar (§7) | Gasto en la fecha de efecto; al asignar pasa al fondo | **Correcto con ajustes**: dirección al asignar, presentación neta, cuadratura y antigüedad | §7, §5.2, §3.7, §4.6 |
| V-3 | Período «futuro» reemplazado por meses abiertos y manuales sin fecha futura (§3.5) | Igual efecto | **Correcto** (el contador retira el estado «futuro») | §3.5 |
| V-4 | `correccion_de_error` del pago contra «Ajustes de ejercicios anteriores» por omisión | Evita hechos con error por falta de cuenta | **Corregido**: transitoria `apertura_por_regularizar` que el contador regulariza | §3.6, §3.7, §3.8, §3.9, §7; confirmación en P-2 |
| V-5 | Anulación del libro por `error_de_captura` en período cerrado: reversa al primer día abierto (sin veto) | El libro ya decidió anular | **Correcto con ajustes**: `iva_por_rectificar` con el período declarado y `ajustes_de_ejercicios_anteriores` con el ejercicio cerrado | §3.4, §3.7, §3.9 |
| V-6 | C. Com. arts. 36 y 374 a 382, C. Trib. art. 112 y la habilitación | Antes de CT-10 | **Verificado casi todo**: nombres legales de los libros, firmas, datos de la habilitación, constancia de la hoja anulada, aviso de los 2 meses (art. 94 num. 4). **Pendiente del contador**: texto oficial del art. 382 y canal vigente de la habilitación (no bloquea CT-10) | §0, §3.8, §5.1, §5.9, §12 |
| V-7 | Rubros de §5.2 y la plantilla base de 5 niveles | Lista del contador antes de CT-1 | **Lista corregida** (rubros y tratamientos nuevos). **Pendiente del contador**: la plantilla con sus cuentas | §5.2; plantilla en CT-1p |

Además, el contador encontró E-1 (check de `periodos`, §5.4), E-2 (nota de crédito sin depender del régimen, §7), E-3 (ISR
sobre intereses es gasto, §3.9 y §7) y E-4 (número de Diario, P-3), y matizó CT-P4, CT-P6, CT-P8, CT-P9, CT-P14, CT-P16 y
CT-P18 (incorporados donde se dice en cada sección). **[matiza el dictamen]**: el contador pidió la plantilla «antes de
CT-1»; el arquitecto la separa en CT-1p porque las tablas de CT-1 solo necesitan la lista de rubros, que ya está completa,
y así CT-1 no espera. Sin plantilla, la nomenclatura se crea a mano o por Excel.

## 18. Pendientes que este diseño deja anotados

- Localidad y departamento por línea del Libro de compras (centro de costo de los gastos): decisión del usuario aparte.
- Flujo directo con los conceptos de Bancos, cuando se resuelva la limitación de Caja chica §8.
- Período fiscal especial (LAT art. 37), notas a los estados financieros, conciliación de la renta, costo de producción.
- Cuentas por cobrar y Ventas, Planilla e Inventarios: sus eventos y roles cuando se diseñen.
- Depurar el registro de eventos de empresas sin Contabilidad, si llega a pesar (R-5).
- **Del contador** (2026-11-19): la plantilla de cuentas con la cuenta sugerida de cada rol (antes de CT-1p); los artículos
  exactos de la LAT sobre la tasa y la retención definitiva de los intereses (antes de la plantilla); el texto oficial del
  C. Com. art. 382 y el canal vigente de la habilitación SAT frente a la autorización del Registro Mercantil (antes de
  CT-10, sin bloquearlo); la vigencia de la reforma del cálculo de la reserva legal (informativo: es partida manual).
- Las preguntas P-1 a P-7 de abajo.

## Respuestas del usuario (2026-11-19)

- **CT-P1 a CT-P18 (§16):** aceptó **todas las recomendaciones**: depende de Terceros sin alcance por registro (P1 b);
  registro de eventos en el core + aviso + reproceso (P2 c); plantillas por régimen (P3 b); primer día abierto (P4 A); las
  dos formas de inicio (P5 c); puente distinta de cero pide motivo (P6 b); proveedores por categoría, opcional (P7 b); el
  faltante lo decide quien liquida (P8); marco por empresa con NIIF Pymes por omisión (P9); con período 13 (P10); reabrir
  con permiso y motivo, nunca lo definitivo (P11); aprobación opcional apagada y cuentas de control con permiso y marcadas
  (P12); el cierre avisa y pide motivo (P13); Diario detallado o resumido a elegir al imprimir (P14); comisiones con FEL a
  elección de la empresa, por Libro de compras por omisión (P15); se puede desactivar con aviso y se reprocesa al
  reactivar (P16); gasto de caja chica al asignar, con la transitoria (P17); diferido en fase 2 (P18).
- El dictamen del contador sobre §17 (`dictamen-contabilidad-validacion-2026-11-19.md`) no contradice ninguna de estas
  respuestas: sus matices de CT-P6 (impresión), CT-P9 (vigencia por ejercicio) y CT-P16 (no cerrar sin reprocesar) son
  restricciones adicionales. La de CT-P16 la cumple el propio cierre (§3.7: «Revisar» reprocesa antes, y lo que siga con
  error pide motivo, como en CT-P13). Las de CT-P6 y CT-P9 se confirman con P-4 y P-6.

## Preguntas nuevas para el usuario (2026-11-19)

Ninguna bloquea el primer paso (CT-0a) ni CT-1 a CT-2; §15 dice qué parte de qué paso espera cada una.

| # | Pregunta | Opciones | Recomendación | Espera |
|---|---|---|---|---|
| P-1 | ¿Respaldo obligatorio en las partidas manuales? (C. Com. art. 381: toda operación se respalda con documentos, salvo ajustes, traslados y rectificaciones) | a) Opcional siempre; b) obligatorio (archivo o referencia escrita) en tipo `diario`, opcional en ajuste, reclasificación, cierre, corrección y apertura | **b** (contador y arquitecto): la referencia escrita basta, así que no frena a quien no tiene el PDF a mano | CT-3 (una regla) |
| P-2 | Saldo inicial de proveedor corregido después de cerrar la carga (V-4) | a) Transitoria `apertura_por_regularizar` que el contador regulariza; b) patrimonio directo | **a**: la contrapartida depende de la causa (error del año, de años anteriores o condonación, que es ingreso gravado) y una cuenta de patrimonio no tiene cuadratura que la revise | CT-4 (una línea de una regla) |
| P-3 | Numeración del Diario | a) Solo el número al contabilizar (hoy); b) además un número de Diario en orden de fecha que se da al cerrar el mes | **b** si las firmas de auditoría de sus clientes lo piden; si no, **a** (el contador). El arquitecto se inclina por **b**: cuesta una columna y un paso del cierre, y el Diario impreso sale en secuencia | CT-7 y CT-8 |
| P-4 | Con la puente de apertura distinta de cero, ¿se impide imprimir en definitivo el Libro de Inventarios y el de Estados Financieros? (la carga se sigue cerrando con motivo) | Sí / No | **Sí**: firmar un balance de apertura que no cuadra no es «veraz» (arts. 374 y 379); la copia sí se imprime | CT-10 |
| P-5 | ¿Aviso cuando el último mes impreso en definitivo tenga más de 2 meses de atraso, y en el cierre si hay meses abiertos tan atrasados? (C. Trib. art. 94 num. 4: Q5,000) | Sí, solo aviso / Sí, bloqueando / No | **Sí, solo aviso**: es responsabilidad de la empresa | CT-7, CT-10 |
| P-6 | ¿El marco contable (NIIF Pymes o base fiscal) solo cambia para un ejercicio sin partidas, con vigencia por ejercicio? (art. 375: una sola contabilidad) | Sí / No | **Sí** | CT-9 |
| P-7 | (del arquitecto) Si una impresión en definitivo necesita más folios de los que quedan en la habilitación registrada | a) Se rechaza hasta registrar la nueva habilitación; b) solo aviso | **a**: imprimir fuera del rango es imprimir en hojas no habilitadas (C. Trib. art. 85 num. 4 y art. 94 num. 5); si la empresa no registró el rango, no se revisa | CT-10 |

## Respuestas del usuario a P-1 a P-7 (2026-11-29)

| # | Respuesta | Efecto en el diseño |
|---|---|---|
| P-1 | **b** | Una partida manual de tipo `diario` exige `respaldo_archivo_id` o `referencia_de_respaldo` (`partida_sin_respaldo`); en las demás sigue opcional (§5.5) |
| P-2 | **a** | El pago `correccion_de_error` va contra la transitoria `apertura_por_regularizar` (como ya se programó en CT-4) |
| P-3 | **b** | Además del número al contabilizar, `partidas.numero_de_diario`: correlativo por ejercicio que se da **al cerrar el mes**, en orden de `fecha`, aperturas primero y luego `numero`; el 13 lo recibe al cerrarse. Va en CT-7 (migración `0008_ct7_cierre_mensual`); CT-8 decide cómo lo muestra el Diario |
| P-4 | **sí** | Con la puente de apertura distinta de cero no se imprimen en definitivo los libros de Inventarios y de Estados Financieros (CT-10) |
| P-5 | **sí, solo aviso** | Aviso en el cierre por meses abiertos atrasados (CT-7) y, en CT-10, por el último mes impreso en definitivo del Diario (necesita `impresiones`, que no existe todavía) |
| P-6 | **sí** | El marco solo cambia en un ejercicio sin partidas, con vigencia por ejercicio (CT-9) |
| P-7 | **a** | Se rechaza la impresión que pase del rango habilitado (`folios_habilitados_insuficientes`; CT-10) |

## CT-7 programado: decisiones (2026-11-29)

- **Revisar** (`GET /contabilidad/periodos/:ejercicio/:mes/revision`, `periodos.cerrar`) toma el candado de contabilizar,
  reprocesa **todos** los hechos pendientes de la empresa (`ReprocesarHechos`, hasta 5 pasadas de 2,000) y arma la lista de
  control con una **huella** (sha256 de hallazgos y cifras). Escribe lo que escribe el reproceso: por eso es `periodos.cerrar`.
- **Cerrar** (`POST …/cerrar`, `{ huella, motivo? }`): crea los meses del ejercicio desde el del inicio de la contabilidad
  (antes del inicio no existen), exige los anteriores cerrados (`mes_anterior_abierto`), arma otra vez la revisión y compara la
  huella (`revision_cambio`). Si algún hallazgo es `pide_motivo`, el motivo es obligatorio (`motivo_de_cierre_requerido`).
  Guarda `saldos_de_periodo` (Debe y Haber del mes por cuenta, solo las contabilizadas), da el **número de Diario** y deja el
  período `cerrado` con `{ hallazgos, cifras, huella }` en `revision`. Audita `cerrar` en `contabilidad.periodos`.
- **Número de Diario** (P-3 b): `partidas.numero_de_diario`, correlativo por ejercicio a continuación de los meses ya
  cerrados, en orden `fecha`, aperturas primero y `numero`; lo reciben las contabilizadas **y las anuladas** (se quedan en el
  Diario). El disparador `partida_inmutable` solo deja pasar el cambio de ese número (de nulo a número y de número a nulo, sin
  tocar nada más). El número interno `numero` no cambia. La ficha de la partida lo muestra (`numeroDeDiario`).
- **Reabrir** (`POST …/reabrir`, `{ motivo }`, `periodos.reabrir`): solo el **último** período no abierto de la empresa (de
  cualquier ejercicio; `solo_se_reabre_el_ultimo`), nunca uno `definitivo`; borra sus saldos y los números de Diario y audita
  `reabrir` con lo que tenía (revisión, saldos, números quitados) y el motivo.
- **Regenerar** (`POST …/regenerar`, `hechos.reprocesar`): solo un mes abierto que exista; anula (con su auditoría `anular`)
  las partidas automáticas contabilizadas del mes, devuelve sus hechos a `pendiente` y reprocesa. Las aperturas de los módulos y
  las manuales no se tocan.
- **Cuadraturas**: pregunta `contabilidad.saldos_de_auxiliares` con `proposito = 'cuadratura'` al último día del mes; cada
  línea (rol y llave) se lleva a su cuenta enlazada y se suma por cuenta contra el mayor **acumulado** hasta el mes
  (Debe − Haber de todo lo contabilizado hasta él). Una diferencia sigue apareciendo mes a mes hasta que se regulariza. Un
  rol sin cuenta enlazada es un aviso. La puente de activos y los documentos por asignar (V-2) se cuadran por esta misma vía
  cuando sus módulos respondan (CT-11); los `pendientes` de cada módulo salen como avisos.
- **Atraso (P-5, solo aviso)**: la revisión avisa de los meses sin cerrar que terminaron hace más de dos meses calendario
  (sin contar el que se revisa ni el 13). **Falta** el aviso del último mes impreso en definitivo del Diario: necesita la tabla
  `impresiones` (CT-10).
- **Fuera de este paso**: el cierre anual (`CerrarEjercicio`, §3.8, y su lista del período 13 con `definitivo_por =
  'cierre_de_ejercicio'`), la regla P-1 (`partida_sin_respaldo`) y las pantallas (CT-7c). Cerrar el período 13 con
  `POST …/13/cerrar` ya funciona como un cierre cualquiera, pero no marca el ejercicio definitivo.


## CT-9 programado: decisiones (2026-11-30)

Solo servidor (las pantallas son CT-9c). Migraciones `0010_ct9_marcos` (tabla `marcos`, check de que la edición va con NIIF Pymes y
solo con ella, RLS por empresa) y `0011_ct9_auditoria_permanente_de_marcos` (catálogo del core). Variable de instalación nueva
`contabilidad.marco_por_omision` (`niif_pymes`).

- **Marcos** (`GET /contabilidad/marcos`, `PUT /contabilidad/marcos/:ejercicio` con `{ marco, edicion? }`; `inicio.ver` e
  `inicio.editar`): el `GET` trae las filas con su rótulo y el marco por omisión. `CambiarMarco` completa la edición cuando no viene: la 2025 si ya
  se adoptó en un ejercicio anterior o igual, y si no la del ejercicio (2025 desde 2027, 2015 antes). La 2015 se rechaza desde
  2027; la 2025 se puede aplicar desde 2025 y entonces el rótulo dice «aplicada anticipadamente»; una vez adoptada la 2025 no se
  vuelve a la 2015 (NIIF para las Pymes 10.8). `marcoVigente` da la 2025 desde 2027 aunque la fila diga 2015. Rechaza `base_fiscal` con edición (`marco_invalido`) y exige que ese ejercicio y los siguientes no
  tengan partidas contabilizadas (`marco_con_partidas_en_el_ejercicio`; no cuentan las aperturas de los módulos, como en el
  inicio). Pedir lo que ya rige no hace nada. Cambiar una fila que existe audita `corregir` con la anterior (registro
  `<empresa>:<ejercicio>`); crear una no deja rastro porque nada se pierde. El marco que rige en un ejercicio es el de la fila más
  reciente que no lo pase; sin fila, el de la instalación (`marcoVigente`).
- **Estados** (`GET /contabilidad/reportes/<estado>`, `reportes.ver`): `balance-general?corte=`, `estado-de-resultados?desde=&hasta=`,
  `flujo-de-efectivo?desde=&hasta=`, `cambios-en-el-patrimonio?ejercicio=` y `libro-de-inventarios?ejercicio=`. Todos traen el
  `ejercicio`, el marco, su `rotulo` y los `firmantes` del inicio (nulos si aún no hay inicio). El ejercicio es el año calendario y el
  del estado es el de su fecha de corte o final. Balance, resultados y flujo traen el **comparativo** de la misma fecha un año antes
  (el último día de un mes sigue siendo el último día de ese mes) y quitan los rubros que están en cero en los dos períodos.
- **Balance general**: una sección por activo corriente, activo no corriente, pasivo corriente, pasivo no corriente y patrimonio,
  con una fila por rubro (el neto de sus cuentas: la depreciación acumulada resta de su rubro). Activo en saldo deudor; pasivo y
  patrimonio en saldo acreedor. Mientras el cierre anual no lleve el resultado al patrimonio, el balance lo suma él: lo de lo que
  va del ejercicio del corte en «Resultado del ejercicio» y lo de años anteriores sin cerrar en «Resultados acumulados». Con el
  cierre hecho (partida `cierre`) las cuentas de resultados quedan en cero y esa suma da cero. `cuadra` compara el activo con
  pasivo más patrimonio.
- **Estado de resultados**: secciones ingresos, costos, gastos de operación, otros ingresos y gastos e ISR; el importe de cada rubro
  es su efecto en el resultado (ingresos positivos, costos y gastos negativos) y trae las utilidades bruta, de operación, antes del
  ISR y neta. No cuenta las partidas `cierre`.
- **Flujo indirecto**: resultado neto (sin partidas `cierre`) más la variación, con el signo al revés, de las cuentas de balance
  por su `clase_de_flujo` y rubro (operación, inversión, financiamiento); las cuentas sin clase se muestran aparte
  (`sinClasificar`, debe ser cero). `cuadra` compara lo que arma el método con lo que variaron las cuentas de clase `efectivo`. **No
  separa** «partidas sin efectivo» (como la depreciación): quedan dentro de la variación de su rubro en la actividad que tenga su
  cuenta; el contador decide la clase de la depreciación acumulada (operación para que sume en esa sección).
- **Estado de cambios en el patrimonio**: por rubro del patrimonio, lo que había el día anterior al ejercicio, la variación y lo
  que hay al terminarlo (las mismas cifras del balance general, de modo que el resultado del año anterior sin cerrar baja de
  «Resultado del ejercicio» y sube en «Resultados acumulados»).
- **Libro de Inventarios**: `inventarioInicial` (solo en el ejercicio del inicio de la contabilidad: las partidas de apertura
  contabilizadas, cuenta por cuenta) y `balanceDetallado` al 31 de diciembre (cada cuenta de detalle de balance con saldo, en
  activo, pasivo y patrimonio; el resultado sin cerrar entra al patrimonio como línea del sistema sin cuenta), con los
  `firmantes` y el rótulo. No toma el folio ni genera PDF: eso es CT-10.
- **Resultados de la apertura** (dictamen del contador, 2026-11-30): si la contabilidad empieza a mitad de año, los resultados que
  trae la apertura son del ejercicio: entran al estado de resultados y a «Resultado del ejercicio», y el inventario inicial dice
  «Resultado del ejercicio AAAA (1-ene al d-mes)». Si empieza el 1 de enero, son de ejercicios anteriores en todos los estados,
  igual que en el Libro de Inventarios.
- **Fuera de este paso**: exportar a Excel, encabezado con NIT, nombre y razón social, notas a los estados, estados mensuales
  guardados al cerrar (hoy se calculan al vuelo desde las partidas), pantallas (CT-9c) e impresión con folios (CT-10; ahí se aplica
  P-4, la puente de apertura distinta de cero impide imprimir en definitivo).


## CT-10 programado: decisiones (2026-11-30)

Solo servidor (las pantallas son CT-10c). Migraciones `0012_ct10_impresiones` (tablas `folios` e `impresiones`, y la llave
compuesta `periodos_impresion_fk` que faltaba) y `0013_ct10_auditoria_permanente_de_impresiones` (catálogo del core).
Permisos nuevos `contabilidad.impresiones.ver`, `.imprimir` y `.anular`.

- **Rutas** (`/api/contabilidad/…`): `GET impresiones` (impresiones, folios de los cuatro libros y avisos), `GET impresiones/copia`
  (el PDF de una copia, con «COPIA — sin validez de folio»; no guarda nada ni gasta folios y se puede sacar de meses abiertos),
  `POST impresiones` (libro, ejercicio, `desdeMes`, `hastaMes`, `modo`: imprime en definitivo y responde `{ impresion, aviso }`),
  `GET impresiones/:id/pdf|anexo|constancia`, `POST impresiones/:id/anular` (`{ motivo }`), `GET|PUT folios/:libro`. Ver y la copia
  piden `impresiones.ver`; imprimir y registrar la habilitación, `impresiones.imprimir`; anular, `impresiones.anular`. Los PDF
  tienen tope por usuario (copias 10, impresiones 10 y anulaciones 5 por minuto).
- **Qué imprime cada libro**: *Diario* (partidas contabilizadas y anuladas de los meses pedidos, por mes, fecha, aperturas primero y
  número, con su número de Diario; las anuladas salen marcadas y no suman; el rango se filtra por el mes de la partida, así el 13 no
  se mezcla con diciembre), *Mayor* (el Mayor del rango, una tabla por cuenta con saldo anterior, movimientos y saldo final),
  *Inventarios* (el Libro de Inventarios del ejercicio con las firmas) y *Estados Financieros* (balance general al fin del rango,
  estado de resultados y flujo del rango y cambios en el patrimonio del ejercicio, con el rótulo del marco y las firmas). El
  contenido sale de los mismos reportes y estados que ven las pantallas (`LectorDeLibrosDeLaContabilidad`).
- **Hojas y folios**: el dominio (`paginarDocumento`) reparte el documento en hojas de 32 líneas, repitiendo el encabezado de la tabla
  cuando sigue en otra hoja; **una hoja es un folio**. El número de hojas solo depende de cuántas filas hay, así se sabe cuántos
  folios gasta antes de dibujar. Cada hoja lleva el nombre y NIT de la empresa, el nombre legal del libro, el rango, el folio y,
  si la empresa la registró, la resolución de habilitación. El PDF guardado debe tener tantas páginas como folios gastó (se
  comprueba con lo que cuenta qpdf).
- **Meses cerrados** (decisión del programador, no estaba en el diseño): imprimir en definitivo exige que los meses del rango estén
  `cerrado` (o ya `definitivo`); los anteriores al mes del inicio de la contabilidad no cuentan. Si no, `periodo_sin_cerrar_para_imprimir`.
  El Libro de Inventarios se imprime por ejercicio completo (meses 1 a 13), así que pide también el 13 cerrado. Al imprimir, cada mes
  cerrado del rango queda `definitivo` con `definitivo_por = 'impresion'` y `impresion_id`; los que ya lo eran no cambian.
- **Meses ya impresos** (decisión del programador): los mismos meses de un libro no se imprimen dos veces mientras la impresión
  vigente exista (`meses_ya_impresos`); si una hoja se dañó, se anula la impresión y se reimprime en folios nuevos.
- **P-7 = a**: `folios_habilitados_insuficientes` si la impresión pasa de `folio_habilitado_hasta`; sin habilitación registrada no se
  revisa. Avisa (`aviso` en la respuesta y en `folios`) cuando quedan menos de 20 folios. **Registrar la habilitación** (`PUT
  folios/:libro` con `{ habilitacion: { resolucion, folioDesde, folioHasta } | null, ultimoFolio? }`): el último folio usado se
  conserva si cabe en la habilitación nueva y si no es el anterior a su primer folio; nunca queda por debajo del mayor folio ya
  impreso del libro (`folio_menor_que_lo_impreso`). Reemplazar una habilitación o folios usados audita `corregir` en
  `contabilidad.folios`; la primera vez no deja rastro porque no se pierde nada.
- **P-4 = sí**: Inventarios y Estados Financieros no se imprimen en definitivo mientras la puente de apertura (`puente_de_apertura`)
  tenga saldo en el mayor al fin del rango (`puente_de_apertura_sin_cuadrar`); la copia sí, con una leyenda roja con la diferencia.
- **Diario resumido (CT-P14)**: la tabla del resumen es por mes y cuenta, solo con las contabilizadas; en el mismo acto se imprime
  el anexo con el detalle (el Diario detallado), guardado aparte, sin folios, con el sello «ANEXO — sin folios (folios N a M del Libro
  Diario)». Solo el Diario admite el modo resumido.
- **Anular** (`impresiones.anular`): marca la impresión con su motivo y quién, genera y guarda la **constancia de anulación** (una
  hoja con el libro, los folios anulados, la resolución, las fechas y el motivo; sello «CONSTANCIA DE ANULACIÓN — sin folio»), y
  audita `anular` en `contabilidad.impresiones` con la impresión como estaba, todo en la misma transacción. Los folios no se
  reusan: `ultimo_folio` no baja. El texto de la constancia es neutro: el texto oficial del art. 382 sigue pendiente del contador.
- **P-5**: `GET impresiones` trae `avisos` con el de libros atrasados cuando el primer mes sin imprimir en definitivo en el Diario
  (el siguiente al último impreso, o el del inicio si no hay ninguna) terminó hace más de dos meses calendario. Solo avisa.
- **Concurrencia**: imprimir toma el candado de contabilizar de la empresa (como cerrar y reabrir), bloquea la fila de folios del
  libro y los períodos que deja definitivos; dos impresiones del mismo libro se ordenan por ese bloqueo. El PDF se dibuja de uno en
  uno (semáforo) y se guarda con `documentos.guardar` dentro de la transacción: si algo falla después, el archivo se borra.
- **Fuera de este paso**: las pantallas (CT-10c), el aviso de atraso en el inicio del módulo (la pantalla lo pide a `GET
  impresiones`), exportar a Excel, el cierre anual, el texto oficial del art. 382 y el canal vigente de la habilitación (del
  contador, no bloquean), y un tope de hojas por impresión (hoy el Diario admite hasta 20,000 partidas y el Mayor 20,000 líneas por
  tanda de cuentas).

## CT-0d programado: decisiones (2026-12-02)

Migración `0016_ct0d_destino_del_faltante` de Cuentas por pagar; sin permisos ni tablas nuevas.

- **Datos**: `retiros_de_efectivo.destino_del_faltante text null` con los checks `retiros_destino_de_faltante`
  (`(faltante > 0) = (destino_del_faltante is not null)`) y `retiros_destino_de_faltante_valido` (`cuenta_por_cobrar_al_custodio`
  o `perdida`). La migración da `perdida` a los liquidados con faltante que ya existan y deja una entrada `ajustar` en
  `core.auditoria` por cada uno (el insert corre como dueño; no se probó con datos reales porque aún no hay clientes).
- **Dominio y API**: `DestinoDelFaltante` en `dominio/retiros.ts`; `exigirDestinoDelFaltante` (`liquidacion-de-retiro.ts`) lo exige
  con faltante (`destino_del_faltante_obligatorio`, 400, campo `destinoDelFaltante`) y lo vuelve nulo sin faltante, aunque el
  cliente lo mande. El Zod lo acepta opcional y nulable (la regla es del dominio, así responde por campo); un valor fuera de la
  lista da 400 de validación. `RetiroDto` trae `destinoDelFaltante`.
- **Eventos**: `retiro_liquidado` y `retiro_reabierto` llevan `destinoDelFaltante` (este último, el de la liquidación que se reabre).
  Contrato en `core/contratos/cuentas-por-pagar.contratos.ts`, donde también se anota que `retencionDescontadaCentavos` es
  **informativa** (Contabilidad no la usa); se reutilizó `AplicacionDelPagoEnElEvento` en `pago_registrado` para no pasar de 200 líneas.
- **Cliente**: la ventana de liquidar muestra, con faltante, el selector «¿Qué se hace con el faltante?» (obligatorio) y la nota de
  CT-P8 con las palabras del contador; la ficha del retiro liquidado muestra «Destino del faltante»; el resumen de confirmar lo nombra.
- **Resuelto después (2026-12-02, revisión de Opus)**: `ReglaDeRetiroLiquidado` lee `destinoDelFaltante` y arma la línea
  (R(cuentas_por_cobrar_a_empleados) o R(perdidas_no_deducibles)); lo devuelto y el faltante se cargan y todo se abona a
  R(efectivo_para_pagos). `ReglaDeRetiroReabierto` no necesita el destino: cancela o reversa por el origen. Un evento anterior a
  CT-0d (sin el campo) con faltante sigue `con_error: destino_del_faltante_desconocido`; no se adivina `perdida` (pendiente: si
  aparece alguno, se corrige el evento o se reprocesa a mano).
## CT-12 programado: decisiones (2026-12-02)

Sin migraciones ni tablas. `DefinicionModulo` gana `avisoAlDesactivar?: string` (opcional: sin aviso se desactiva sin confirmar,
como hasta ahora); el catálogo de Plataforma lo expone en `EstadoDeModuloDto.avisoAlDesactivar` (`null` si no hay). Contabilidad
declara el texto de R-1 (validación 2026-11-19). En el cliente, `usarModulosDeCuenta.cambiar` pide confirmación (`usarAvisos().confirmar`,
peligroso) solo al apagar un módulo con aviso; si se rechaza, no se llama a la API. Conservador: el aviso solo se muestra al
apagar desde Plataforma; no se agrega veto ni bloqueo (CT-P16 b). Reactivar no pregunta nada.

## CT-11 programado: decisiones (2026-12-02)

Solo servidor, **sin migración** (no hay tablas nuevas ni privilegios que clasificar). Las reglas son una clase por evento en
`dominio/hechos/reglas/` (Caja chica, Cuentas por liquidar, Activos fijos y Multimoneda), reunidas en `catalogoDeReglasDeContabilizacion()`.
Los orígenes de las partidas (`origen_modulo`) son `caja-chica.aperturas-de-fondo` (id del fondo), `.cambios-de-monto`, `.cierres-de-fondo`,
`.comprobantes`, `.reposiciones`, `.arqueos`; `cuentas-por-liquidar.anticipos`, `.liquidaciones` (id del anticipo), `.gastos`;
`activos-fijos.costos`, `.mejoras`, `.puestas-en-uso` (id del activo), `.bajas`, `.cierres` (uuid calculado de la empresa y el mes, porque el
cierre de depreciación no tiene id) y `multimoneda.cierres-cambiarios`.

**Corrección tras la revisión (2026-12-02):** `EliminarActivo` ya no deja borrar un activo con **ningún costo vigente** (de línea o manual: ya están
asentados, y puesto en uso implica tener costos); se anulan primero y esa anulación publica `costo_anulado`. Y Activos fijos responde la cuadratura (abajo).

**Eventos que faltaban en los módulos (se agregaron aquí):**

- **Activos fijos**: `activo_puesto_en_uso` (fecha de uso y suma de los costos vigentes; lo publica `ActivadorDeActivos`, también en «poner en uso
  varios») y `activo_devuelto_a_construccion` (lo publica `QuitarDeUso`), ya dentro de la transacción. `activo_capitalizado` y `costo_anulado` traen
  `enConstruccion` (el estado del activo en ese momento): con él la regla elige «construcciones en curso» o la cuenta de la clase.
- **Cuentas por liquidar**: `anticipo_liquidado` trae `cuentaBancariaDeDevolucionId` y `cuentaBancariaDeReembolsoId` (de lo que Bancos devolvió en
  `MovimientoCreado`); sin ellas la línea del banco no tenía llave.
- **Multimoneda**: no existe el cierre cambiario (fase MM-E). Se declaró el contrato de `multimoneda.cierre_cambiario_registrado` y `_anulado` (una línea
  por partida monetaria con su rol, llave, si es realizado y el diferencial con signo) y la regla de Contabilidad, con pruebas sobre eventos armados a
  mano. **Nadie los publica todavía.**

**Reglas (V-2: el gasto de caja chica y de anticipos se reconoce al asignar):**

| Evento | Partida |
|---|---|
| `caja-chica.fondo_abierto` / `monto_del_fondo_cambiado` | Debe `caja_chica` (llave = fondo; sin enlace propio, el general) / Haber `cuenta_bancaria`; la disminución al revés |
| `cambio_de_monto_anulado` | Cancelar (sin inverso en Bancos, con veto si cerró) o reversar |
| `comprobante_asignado` | Documento: Debe `documentos_por_asignar` / Haber `caja_chica` por el neto; vale de gasto: Debe `gasto_por_concepto` (llave concepto; sin enlace o sin concepto, `perdidas_no_deducibles`) / Haber `caja_chica`; lo que resta, al revés |
| `comprobante_quitado` | Cancelar **sin vetar** (si el mes cerró, reversa): es una corrección interna sin dinero |
| `reposicion_registrada` / `_anulada` | Debe `caja_chica` / Haber `cuenta_bancaria`; anular, como los demás (Bancos decide cancelar o reversar) |
| `arqueo_registrado` / `_anulado` | Faltante: Debe `perdidas_no_deducibles` o `cuentas_por_cobrar_a_empleados` (según el destino) / Haber `caja_chica`; sobrante: Debe `caja_chica` / Haber `otros_ingresos`; anular cancela sin vetar |
| `fondo_cerrado` | Debe `cuenta_bancaria` / Haber `caja_chica` por lo depositado; la reposición compensada **no lleva partida** (el gasto ya salió de Caja chica al asignar) |
| `custodio_cambiado`, `documento_anulado_resuelto` | Sin partida |
| `cuentas-por-liquidar.anticipo_entregado` / `_anulado` | Debe `anticipos_por_liquidar` / Haber `cuenta_bancaria`; anular, según Bancos |
| `gasto_asignado` / `gasto_quitado` | Igual que los comprobantes de Caja chica, contra `anticipos_por_liquidar` |
| `anticipo_liquidado` | Devuelto: Debe `cuenta_bancaria` (la de la devolución); no liquidado: Debe `cuentas_por_cobrar_a_empleados` (cobrar) o `perdidas_no_deducibles` (pérdida); ambos Haber `anticipos_por_liquidar`. Reembolsado: Debe `anticipos_por_liquidar` / Haber `cuenta_bancaria`. Si todo se gastó, sin partida |
| `anticipo_reabierto` | Reversar si Bancos hizo inverso; si no (sin inverso o sin movimiento), cancelar |
| `activos-fijos.activo_capitalizado` | Debe `construcciones_en_curso` (en construcción) o `activo_fijo` (llave clase) / Haber `puente_compras_de_activos`. Solo costos de línea de compra y manuales; el saldo inicial y las divisiones no llevan partida |
| `activo_puesto_en_uso` / `_devuelto_a_construccion` | Debe `activo_fijo` / Haber `construcciones_en_curso`; deshacer cancela sin vetar. La puesta en uso de un activo con módulo de origen (`moduloDeOrigen`) no lleva partida: la hace ese módulo |
| `costo_anulado` | Partida al revés del costo (no cancela: un evento puede traer varios costos) |
| `mejora_capitalizada` | Debe `activo_fijo` / Haber `puente_compras_de_activos`; una nota de crédito con exceso contable (V-6) devuelve `depreciacion_acumulada` contra `otros_ingresos` |
| `activo_dado_de_baja` | Haber `activo_fijo` por el costo, Debe `depreciacion_acumulada`, Debe `perdida_en_baja_de_activos` por el valor en libros; sin costo (bien de control o de terceros), sin partida |
| `activo_vendido` | Debe `cuentas_por_cobrar_otras` (precio + IVA), Haber `iva_debito_fiscal`, la salida del activo y el resultado (precio − valor en libros) con su signo en `resultado_en_venta_de_activos` |
| `baja_anulada` | Cancelar sin vetar (la baja y la venta comparten origen) |
| `depreciacion_cerrada` / `_reabierta` | Por clase, localidad y departamento: Debe `gasto_de_depreciacion` / Haber `depreciacion_acumulada`, solo el libro contable, con fecha del último día del mes; reabrir cancela **con veto** si la contabilidad del mes cerró (§4.6) |
| `base_fiscal_cambiada`, traslados, divisiones | Sin partida |
| `multimoneda.cierre_cambiario_registrado` / `_anulado` | Por línea: ganancia, Debe la cuenta ajustada / Haber el diferencial (realizado o no); pérdida, al revés; anular cancela con veto |

`LineaPlanificada` ahora acepta `localidadId` y `departamentoId` (la depreciación lleva la ubicación del activo como centro de costo).

**Respuestas a los contratos:**

- **Caja chica** (`saldos_de_auxiliares`, ambos propósitos): `caja_chica` por fondo = monto del fondo menos lo asignado sin reponer (todos los
  comprobantes, también los de un vale abierto, que Contabilidad ya llevó contra Caja chica), y **siempre** una línea `documentos_por_asignar` con la
  bandeja (facturas negativas, notas positivas), aun en cero para que la cuadratura compare la cuenta. En `pendientes`, cuántos llevan más de 30 días y
  desde cuándo el más antiguo. **Sin alcance total** sobre `caja-chica.fondos` quien pregunta solo ve parte de los fondos: no se informan las líneas por
  fondo y el `pendiente` lo dice (así no sale una diferencia falsa). `llaves_de_enlace` del rol `caja_chica`: los fondos.
- **Cuentas por liquidar**: `anticipos_por_liquidar` = entregado menos gastado de los anticipos aún no liquidados ni anulados al corte, y
  `documentos_por_asignar` con su bandeja, siempre las dos líneas; `pendientes` igual que Caja chica.
- **Activos fijos**: `llaves_de_enlace` de `activo_fijo`, `depreciacion_acumulada` y `gasto_de_depreciacion` (las clases). `saldos_de_auxiliares` en la
  **apertura**: los saldos iniciales al corte por clase (`activo_fijo`, `depreciacion_acumulada` en negativo y, si seguían en construcción,
  `construcciones_en_curso`), con un `pendiente` si hay costos o cierres de depreciación posteriores a la carga (la apertura del caso b no los trae). En la
  **cuadratura** (corregido tras la revisión de Opus, 2026-12-02) informa por clase el costo de los activos en uso (`activo_fijo`) y su depreciación
  acumulada contable (`depreciacion_acumulada`, negativa), y en `construcciones_en_curso` el costo de lo que sigue en construcción, todo al último día
  del mes (vivos ese día; bienes de control no entran) y **siempre una línea por clase**, aun en cero; avisa en `pendientes` si la depreciación del mes
  no está cerrada. `bases_fiscales_y_contables`
  (CT-P18): por activo en uso, costo menos acumulada contable y base fiscal menos acumulada fiscal, con las cifras del reporte «cuadro fiscal y contable».
- **Multimoneda** no responde nada (no tiene saldos de auxiliar: sus partidas son de Bancos y Cuentas por pagar).

**Lo pendiente de este paso (decidir con el contador o en el paso que lo toque):**

1. **Va en CT-ORI-g** (diseñado el 2026-12-23). **Cuadratura de la puente de compras de activos**: Activos fijos ya cuadra `activo_fijo`, `depreciacion_acumulada` y `construcciones_en_curso`, pero
   **la puente sigue sin respuesta** (diferida, lo más conservador): su saldo depende de lo pendiente de la bandeja más los costos manuales, cuya
   contrapartida decide el contador (pendiente 2); informarla antes daría diferencias falsas. Descartar una línea de la bandeja de Activos fijos no publica evento: la línea queda en la puente hasta que el contador la reclasifique.
2. **Va en CT-ORI-g** (diseñado el 2026-12-23). **Costos manuales** (DUCA, planilla de obra, aporte, donación) se asientan contra la puente; el contador decide su contrapartida real.
3. **Contabilidad no pregunta todavía `bases_fiscales_y_contables`**: la pregunta vive en la lista de control del cierre anual (§3.8), que no está
   programado. Activos fijos ya responde.
4. **Lo no liquidado con destino «renta del trabajo»** deja el hecho `con_error: destino_de_lo_no_liquidado_sin_regla` (no hay rol de cuenta para el
   sueldo hasta que exista Planilla); el contador lo asienta a mano.
5. **`documento_anulado_resuelto`** (la FEL de un gasto de caja chica se anuló después) queda sin partida: la reversa del libro deja un saldo deudor en
   `documentos_por_asignar` que la cuadratura (V-2) muestra hasta que el contador lo reclasifique según la salida (reemplazo, devolución, cobro o sin
   recuperación). Conviene validarlo con él.
6. **Los anticipos y sus gastos no llevan tercero** en las líneas (el evento del gasto no trae al beneficiario): el auxiliar por tercero de
   `anticipos_por_liquidar` no se arma.
7. **`documentos_por_asignar` al corte**: la bandeja se cuenta por la fecha del comprobante; un documento asignado con una fecha de gasto posterior al
   corte no se cuenta como pendiente (puede dar una diferencia que explica el motivo del cierre).
8. **Anular una mejora con exceso de nota de crédito** deshace el costo con `costo_anulado` pero no devuelve la depreciación acumulada ni el ingreso
   del exceso. Se corrige en **CT-ORI-e** (tabla de pasos). **Resuelto (2026-12-22):** `mejora_anulada`.
9. **Multimoneda**: cuando MM-E publique el cierre, revisar que el rol y la llave de cada línea sean los de §3.9 y que el realizado se asiente en el
   cierre (V-6).
10. Las reglas de Bancos (CT-5) siguen pendientes: la caja chica y los anticipos ya contabilizan su lado, y el del banco llega con sus eventos.
11. **Va en CT-ORI-g** (diseñado el 2026-12-23). **Bien de control (corrección de la revisión de Opus, CT-11):** `activo_capitalizado` y `costo_anulado` traen `tipoDeRegistro`; en un bien
    de control las reglas no llevan partida (se fue a gasto, no va al balance), igual que lo excluye la cuadratura. Lo más conservador: la puente de
    compras de activos conserva ese costo hasta que el contador decida la cuenta de gasto contra la que se salda; confirmarlo con el contador.
12. **Fechas de la cuadratura de Activos fijos:** las partidas de `activo_capitalizado` y `costo_anulado` llevan la fecha de hoy (la del evento); la
    cuadratura (`fechasDeCostos: 'del_asiento'`) cuenta un costo de compra o manual desde el día en que se capitalizó (su `creado_en` en
    `America/Guatemala`) y lo quita desde el día en que se anuló; el saldo inicial y las divisiones siguen por su fecha. Los reportes de Activos fijos
    no cambian. Pendiente: si un activo se pone en uso con una fecha anterior a la de la capitalización de sus costos, `construcciones_en_curso`
    queda acreedora en el mes de uso (la partida de puesta en uso lleva `fechaDeInicioDeUso`); se aclara al llegar el mes de la capitalización.

## CT-5 programado: decisiones (2026-12-02)

Solo servidor, sin migraciones ni tablas nuevas (los privilegios no cambian). Las reglas viven en `contabilidad/dominio/hechos/reglas/bancos-*.ts`.

- **Origen de las partidas**: `bancos.movimientos` + `movimientoId` (notas y cheques) y `bancos.transferencias` + `transferenciaId`.
  Cancelar o reversar toma todas las partidas vigentes del origen, así que anular, eliminar o corregir un movimiento también
  deshace sus reclasificaciones. De una transferencia eliminada llegan dos `movimiento_eliminado` (uno por nota): el primero
  cancela la partida y el segundo queda `sin_partida`.
- **Líneas** (`bancos-lineas.ts`): crédito = Debe cuenta bancaria / Haber concepto; débito y cheque, al revés. La cuenta bancaria lleva
  su llave y su auxiliar; el concepto, su `conceptoId` como llave. Un concepto `pago_a_proveedor` de una nota marcada para Cuentas
  por pagar va a `pagos_por_aplicar` (sin llave). **E-3**: con `interesBrutoCentavos` e ISR retenido mayor que cero, Debe banco
  por el neto, Debe `isr_sobre_intereses` por el ISR y Haber concepto por el bruto; con ISR cero es un crédito común.
- **Plan nuevo `correccion`** (`plan-de-hecho.ts`): deshace lo anterior (forma `cancelar` **sin veto**: anula si el período está abierto
  y reversa si no) y contabiliza la partida con los datos nuevos (fecha nueva). Si `antes` y `despues` dan las mismas líneas y fecha
  (cambió solo la referencia o el beneficiario) es `sin_partida`. Con la fecha nueva anterior al inicio y sin registro tardío solo
  se deshace lo anterior (`planDesdeElInicio`). Límite conocido: si la nota original estaba antes del inicio (sin partida) y la
  corrección la pasa a después del inicio, se contabiliza la nueva y la apertura ya la había recogido: es un caso raro que revisa el
  contador al cerrar.
- **Reclasificar**: partida con fecha de hoy que saca el monto de la cuenta de los conceptos viejos y lo mete en la de los nuevos
  (`soloSiCambiaDeCuenta`: el generador compensa las líneas por cuenta y, si no queda nada, el hecho queda `sin_partida`). El evento
  necesitó tres datos nuevos, aditivos: `tipo` (de qué lado está el concepto), `marcadoAntes` y `marcadoDespues` (marcar o
  desmarcar una nota cambia entre gasto y `pagos_por_aplicar`). **Límite**: en una nota de intereses el reparto del evento es por el
  neto; reclasificar entre dos conceptos de intereses mueve el neto, no el bruto (hoy el dominio de Bancos solo deja cambiar entre
  conceptos del mismo tipo, así que casi no ocurre).
- **Fechas**: `fecha` de la nota o del cheque (aunque esté posfechado); anular, la del inverso o la de hoy; eliminar, `fechaOriginal`.
- **`estado_de_la_fecha`** (`ResponderEstadoDeLaFecha`, composición `estado-de-la-fecha.ts`): solo lee el mes de la fecha (no lo crea);
  sin fila o `abierto` = abierta. `primerDiaAbierto` es la misma fecha si está abierta o el primer día del siguiente mes abierto;
  `definitiva` si el mes es `definitivo`. Quien pregunta usa `PeriodosContables` (`core/compartido`), que por el mediador toma
  a Contabilidad y, sin Contabilidad o sin respuesta, dice «abierta».
- **Bancos** (`ReglasDeLaCuenta.periodoContableCerrado` y `exigirPeriodoContableAbierto`, dependencia opcional): (1) `AnularCheque`
  anula con inverso, como con un mes conciliado, cuando el mes del cheque cerró en Contabilidad, **aunque el cheque tenga origen**
  (así el pago de Cuentas por pagar nunca llega como `sin_inverso` a un mes cerrado: R-4); (2) `EliminarMovimiento`, `BlanquearCheque`
  y `EliminarTransferencia` rechazan con `movimiento_en_periodo_contable_cerrado` («anúlelo»). Las notas se anulan siempre con
  inverso. El veto de Contabilidad queda como red de seguridad.
- **Libro de compras** (`GuardiaContableDeLaBaja`): `EliminarDocumento` pregunta por el mes de la **fecha de efecto** (emisión, o la
  fecha de inicio si fue anterior) y rechaza con `documento_contabilizado_en_periodo_cerrado`. Decisión conservadora: la partida
  puede estar fechada en un mes abierto posterior (registrada tarde) y entonces la eliminación habría procedido; se pide anular, que
  deja la reversa a la vista.
- **Revisión de Opus (2026-12-08)**: (a) `PartidaPlanificada.soloConPartidaVigente`: la reclasificación solo se contabiliza si el origen
  tiene partidas vigentes (`PartidasDeOrigen.vigentesDe`); un cheque anulado sin inverso (el evento trae `revertido=false`) o un movimiento
  anterior al inicio (nunca tuvo partida) quedan `sin_partida`; una nota registrada tarde (partida con fecha = inicio) sí se reclasifica.
  (b) Regla `comision_con_factura` (CT-P15): `ConceptoEnElEvento.admiteFactura`, `ContextoDeReglas.comisionesConFactura` (puerto
  `PoliticasDeContabilizacion`, variable de empresa `contabilidad.bancos.comisiones_con_factura`, por omisión `por_libro_de_compras`).
  Con esa opción, `movimiento_registrado` y `movimiento_corregido` (lo de `despues`) de una **nota de débito** con un concepto que admite
  factura quedan `con_error: comision_con_factura` (la ligada no se publica). Conservador: no rige en cheques ni en `reclasificado`.
  Si la nota se liga después, el hecho con error sigue ahí hasta que se descarte o se cambie a `por_bancos`.
- **Pendientes de CT-5**: (1) hecho arriba; (2) llevar al contador que eliminar una transferencia publique un evento por nota; (3) las pantallas de «Ver partida»
  (CT-5c); (4) CT-11 (Caja chica, Cuentas por liquidar y Activos fijos) sigue sin reglas.

## CT-ORI: diseño de datos (2026-12-22)

**Programado el 2026-12-22** (ver «CT-ORI hecho», al final).

Diseño de `arquitecto-de-datos` para el paso CT-ORI (§15). Cumple las decisiones 5 y 6 de «CU-CT: cuarta revisión» de
`diseno-cultivos.md`. `contador-guatemala` lo validó con ajustes y el representante cerró P-1, P-2, C-1 y C-2 («Respuesta del
representante del usuario (2026-12-22)», al final): el texto de esta sección ya los incluye.
El SQL de esta sección se probó en una base temporal con el esquema del 2026-12-22 (PostgreSQL 16.15), ya borrada.

### En breve

- **No hay tablas ni columnas nuevas**, ni cambios de RLS, permisos, configuración, Excel o auditoría permanente.
- **La protección va en la base:** disparadores que crea la migración de Cultivos sobre las tablas del Libro de compras,
  Bancos y Activos fijos. Toda instalación crea las tablas de todos los módulos, así que valen con Cultivos apagado y con
  Contabilidad apagada. Los módulos generales no conocen a Cultivos y el core no avisa a módulos inactivos.
- **Eliminar** ya lo impiden las llaves foráneas; solo falta el mensaje.
- **Mes que recogió la apertura:** un disparador de la migración de Contabilidad.
- **Segunda defensa:** Contabilidad mira su registro de eventos, no las tablas de Cultivos.

### Por qué disparadores

| Opción | Resultado |
|---|---|
| **A. Disparadores en las tablas de origen (elegida)** | Cubren toda vía de escritura, no tienen datos que sincronizar y no cambian el código de los módulos generales. Hay precedente: `cuentas_por_cobrar_preparar_empresa` está sobre `core.empresas`, y `planilla.verificar_totales_del_pago` es diferido. Costo: Drizzle no los modela, así que van en migración `--custom` y los cuidan las pruebas |
| B. Que el mediador avise también a módulos apagados | Descartada por la decisión 5 |
| C. Tabla de vínculos en `core` que cada módulo llena | Duplica un dato que ya está en `cultivos.asignaciones`, pide carga inicial y se puede desincronizar |
| D. Que cada módulo de origen consulte a Cultivos | Los módulos generales conocerían a Cultivos |
| E. Que solo Contabilidad lo impida | No protege con Contabilidad apagada |

### Qué protege cada disparador

| Tabla | Cuándo se dispara | Momento | Código del error |
|---|---|---|---|
| `libro_de_compras.documentos` | `estado` deja de ser `vigente` | Inmediato | `documento_con_asignaciones` |
| `libro_de_compras.lineas_de_documento` | `es_inventario` pasa de falso a verdadero (P-1) | Inmediato | `linea_con_asignaciones` |
| `bancos.movimientos` | Cambia cualquier columna, salvo `referencia`, `conciliacion_id`, `actualizado_en` y `actualizado_por` | Inmediato | `movimiento_con_asignaciones` |
| `activos_fijos.cierres` | De `cerrado` a `reabierto`, con cargos vigentes de Cultivos | **Diferido, al confirmar** | `mes_con_cargos_de_depreciacion_de_cultivos` |
| `activos_fijos.cierres` | De `cerrado` a `reabierto`, en un mes que recogió la apertura | **Inmediato** | `mes_en_la_apertura` |

Tres detalles que no se deben cambiar:

1. **El de los cargos es diferido.** `ReabrirMes` cambia el cierre antes de publicar el evento, y con `anular_cargos` Cultivos
   anula los cargos después, en la misma transacción. Al confirmar ya no hay cargos vigentes y pasa. Uno inmediato rompería
   `anular_cargos`.
2. **El de la apertura es inmediato.** Mira si el cierre tiene partida vigente, y al confirmar Contabilidad ya la habría deshecho:
   uno diferido leería un dato falso.
3. **Ninguno se dispara con `DELETE`.** Eliminar una empresa borra en cascada y un disparador podría impedirlo a medio camino.
   Las llaves `no action` se revisan al final de la sentencia y no estorban.

En Bancos se excluyen columnas en vez de listar las protegidas: una columna nueva queda protegida sin hacer nada. La
referencia del banco se excluye porque se registra después (nota aprobada, cheque pasado a otro formulario), en casos de uso
que no avisan, y no toca dinero, fecha ni costo. `desmarcar` no se ve afectado, porque una nota marcada lleva un concepto de
sistema y no se puede asignar.

**El mediador veta primero** en los casos de uso que avisan, con su mensaje de siempre. El disparador es el respaldo y no se
activa por la referencia ni por la conciliación. Marcar una nota y ligar un pago sustituto con costo asignado se rechazan
siempre (avisan `bancos.movimiento_por_cambiar` con `reclasificar`). Un guardado que no cambia nada tampoco dispara nada.

### Cultivos: índices (migración generada `0057_ct_ori_indices`)

Se cambian en `asignaciones.tablas.ts` y `cargos-por-depreciacion.tablas.ts`:

| Índice | Definición | Para qué |
|---|---|---|
| `asignaciones_documento_idx` (nuevo) | `(documento_de_compra_id, linea_de_documento_id) where documento_de_compra_id is not null` | El disparador del documento y de la línea, y la llave `asignaciones_linea_fk` al eliminar. Hoy no hay índice por documento |
| `asignaciones_movimiento_idx` (cambia) | `(movimiento_bancario_id) where movimiento_bancario_id is not null` | Hoy lleva `estado = 'vigente'`, y con eso la llave foránea no lo puede usar al eliminar un movimiento |
| `cargos_por_depreciacion_mes_idx` (nuevo) | `(empresa_id, mes) where estado = 'vigente'` | El disparador del mes y `cultivos.cargos_vigentes_del_mes` |

`asignaciones_linea_idx` queda como está. Se comprobó con `explain` que las llaves usan los dos primeros.

### Cultivos: disparadores (migración `--custom` `0058_ct_ori_proteccion_del_origen`)

Agregue `--> statement-breakpoint` entre sentencias y el comentario de cabecera, como en `0023`.

```sql
CREATE FUNCTION cultivos.proteger_documento_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.documento_de_compra_id = NEW.id AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'documento_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION cultivos.proteger_documento_con_asignaciones() FROM PUBLIC;
CREATE TRIGGER cultivos_proteger_documento AFTER UPDATE OF estado ON libro_de_compras.documentos
  FOR EACH ROW WHEN (OLD.estado = 'vigente' AND NEW.estado <> 'vigente')
  EXECUTE FUNCTION cultivos.proteger_documento_con_asignaciones();

CREATE FUNCTION cultivos.proteger_linea_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('cultivos.asignaciones:linea_de_compra:' || NEW.id::text, 0));
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.documento_de_compra_id = NEW.documento_id AND a.linea_de_documento_id = NEW.id
                AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'linea_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION cultivos.proteger_linea_con_asignaciones() FROM PUBLIC;
CREATE TRIGGER cultivos_proteger_linea AFTER UPDATE OF es_inventario ON libro_de_compras.lineas_de_documento
  FOR EACH ROW WHEN (NEW.es_inventario AND NOT OLD.es_inventario)
  EXECUTE FUNCTION cultivos.proteger_linea_con_asignaciones();

CREATE FUNCTION cultivos.proteger_movimiento_con_asignaciones() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM cultivos.asignaciones a
              WHERE a.movimiento_bancario_id = NEW.id AND a.empresa_id = NEW.empresa_id AND a.estado = 'vigente') THEN
    RAISE EXCEPTION 'movimiento_con_asignaciones' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION cultivos.proteger_movimiento_con_asignaciones() FROM PUBLIC;
CREATE TRIGGER cultivos_proteger_movimiento AFTER UPDATE ON bancos.movimientos
  FOR EACH ROW
  WHEN ((to_jsonb(OLD.*) - '{referencia,conciliacion_id,actualizado_en,actualizado_por}'::text[])
        IS DISTINCT FROM (to_jsonb(NEW.*) - '{referencia,conciliacion_id,actualizado_en,actualizado_por}'::text[]))
  EXECUTE FUNCTION cultivos.proteger_movimiento_con_asignaciones();

CREATE FUNCTION cultivos.proteger_mes_con_cargos() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    'cultivos.cargos-del-mes:' || NEW.empresa_id::text || ':' || pg_catalog.to_char(NEW.periodo, 'YYYY-MM-DD'), 0));
  IF EXISTS (SELECT 1 FROM cultivos.cargos_por_depreciacion c
              WHERE c.empresa_id = NEW.empresa_id AND c.mes = NEW.periodo AND c.estado = 'vigente') THEN
    RAISE EXCEPTION 'mes_con_cargos_de_depreciacion_de_cultivos'
      USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(NEW.periodo, 'MM/YYYY');
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION cultivos.proteger_mes_con_cargos() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER cultivos_proteger_mes_con_cargos AFTER UPDATE OF estado ON activos_fijos.cierres
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.estado = 'cerrado' AND NEW.estado = 'reabierto')
  EXECUTE FUNCTION cultivos.proteger_mes_con_cargos();
```

### Contabilidad: mes que recogió la apertura (migración `--custom` `0020_ct_ori_mes_de_la_apertura`)

`contabilidad/modulo.ts` declara `usaTablasDe: ['activos-fijos']`. Hoy el migrador crea Activos fijos antes solo por el orden
de la lista; con esto queda garantizado. No hay ciclo ni cambia la activación de módulos.

```sql
CREATE FUNCTION contabilidad.proteger_mes_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  el_inicio contabilidad.inicios%ROWTYPE;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('contabilidad.contabilizar:' || NEW.empresa_id::text, 0));
  SELECT i.* INTO el_inicio FROM contabilidad.inicios i WHERE i.empresa_id = NEW.empresa_id;
  IF NOT FOUND OR el_inicio.iniciada_en IS NULL
     OR (NEW.periodo + interval '1 month')::date > el_inicio.fecha
     OR OLD.cerrado_en >= el_inicio.iniciada_en THEN
    RETURN NULL;
  END IF;
  IF EXISTS (
    SELECT 1 FROM core.registro_de_eventos e
      JOIN contabilidad.partidas p ON p.hecho_evento_id = e.id AND p.empresa_id = e.empresa_id
     WHERE e.empresa_id = NEW.empresa_id AND e.nombre = 'activos-fijos.depreciacion_cerrada'
       AND e.datos ->> 'periodo' = pg_catalog.to_char(NEW.periodo, 'YYYY-MM-DD')
       AND p.estado = 'contabilizada' AND p.reversa_de_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM contabilidad.partidas r WHERE r.reversa_de_id = p.id AND r.estado <> 'anulada')
  ) THEN
    RETURN NULL;
  END IF;
  RAISE EXCEPTION 'mes_en_la_apertura'
    USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(NEW.periodo, 'MM/YYYY');
END $$;
REVOKE ALL ON FUNCTION contabilidad.proteger_mes_de_la_apertura() FROM PUBLIC;
CREATE TRIGGER contabilidad_proteger_mes_de_la_apertura AFTER UPDATE OF estado ON activos_fijos.cierres
  FOR EACH ROW WHEN (OLD.estado = 'cerrado' AND NEW.estado = 'reabierto')
  EXECUTE FUNCTION contabilidad.proteger_mes_de_la_apertura();
```

Un mes se rechaza si se cumplen las cuatro condiciones:

- la apertura está armada (`iniciada_en` con valor);
- el mes terminó antes de `inicios.fecha`;
- se cerró antes de armar la apertura (es la misma regla de `planDesdeElInicio`);
- su cierre no tiene partida vigente.

Con la apertura cancelada (se reabrió la carga inicial) `iniciada_en` es nulo y el mes se puede reabrir: al armarla de nuevo se
recalcula. El candado es el de `tomarCandadoDeContabilizar`: evita reabrir mientras otra transacción arma la apertura.

### Seguridad y privilegios

- Las cinco funciones son `security definer`, con `search_path` vacío y sin `execute` para `public`. Quien anula puede no ver la
  localidad del ciclo, y con su RLS no vería la asignación (S-1). `arrancar_app` tampoco recibe `execute`: un disparador no lo pide.
- La empresa sale de la fila que cambia (`NEW.empresa_id`), que ya pasó por la RLS, nunca de un parámetro.
- El error lleva solo el código y, en los meses, `mm/aaaa`. No nombra ciclo, localidad ni monto.
- `RESTRICCIONES_DE_PRIVILEGIOS` y las políticas no cambian.

### Concurrencia

| Caso | Cómo se resuelve |
|---|---|
| Anular un documento, o cambiar un movimiento, mientras alguien asigna | `AsignarCosto` toma `for share` de la fila; el `update` espera y el disparador ya ve la asignación |
| Marcar la línea como inventario mientras alguien asigna | Los dos toman `for share` del documento, que no se excluyen. Por eso el disparador toma el candado `cultivos.asignaciones:linea_de_compra:<id>` |
| Reabrir un mes mientras alguien carga | El disparador toma exclusivo el candado `cultivos.cargos-del-mes:<empresa>:<mes>`; la carga lo toma compartido |

Las claves de esos candados deben ser idénticas a las del código. Reabrir y cargar el mismo mes a la vez puede terminar en un
bloqueo en cruz; ya puede pasar hoy, y PostgreSQL lo corta con `40P01`, que la API responde como «operación ocupada».

### Mensajes (core)

SQLSTATE nuevo **`AR011`**: `MESSAGE` es el código del error y `DETAIL`, si viene, el mes. Se traduce en un archivo nuevo,
`core/compartido/infraestructura/errores-de-origen-protegido.ts`, con la clase `OrigenProtegido` (`ReglaDeNegocioInfringida`), que
se suma a `INTERPRETES_POR_CODIGO`. Los cuatro primeros códigos son los mismos que ya usa Cultivos. Un código desconocido da
`origen_protegido` con un mensaje general.

| Código | Mensaje |
|---|---|
| `documento_con_asignaciones` | «Este documento tiene un costo asignado a un cultivo. Anule primero la asignación en Cultivos (si el módulo está apagado, pida a soporte que lo active).» |
| `movimiento_con_asignaciones` | Igual, con «Este movimiento» |
| `linea_con_asignaciones` | Igual, con «Esta línea» |
| `mes_con_cargos_de_depreciacion_de_cultivos` | «La depreciación de mm/aaaa tiene cargos vigentes en cultivos. Anule primero esos cargos en Cultivos (si el módulo está apagado, pida a soporte que lo active).» |
| `mes_en_la_apertura` | «La depreciación de mm/aaaa es anterior al inicio de la contabilidad y la apertura ya se armó, por eso el mes no se puede reabrir. Pida al contador que revise si la apertura la incluye. Si falta o hay una diferencia, la corrige con una partida de ajuste en el período abierto.» |

El error diferido sale al confirmar (`COMMIT`): Drizzle lo relanza y el manejador lo traduce igual que `AR010`.

**Al eliminar (`23503`).** Hoy sale el mensaje genérico. Se agregan `asignaciones_linea_fk` y `asignaciones_movimiento_fk` a
`MENSAJES_DE_LLAVE`. La llave no distingue si la asignación está vigente, así que el texto cubre los dos casos: «El documento tiene
costos asignados a cultivos, aunque estén anulados, y no se puede eliminar. Si la asignación sigue vigente, anúlela primero en
Cultivos (si el módulo está apagado, pida a soporte que lo active). Después, anule el documento en lugar de
eliminarlo.» (y «El movimiento…»).

### Segunda defensa en Contabilidad

Si aun así llega la cancelación de un origen con costo vigente, el hecho queda `con_error` con el código
**`origen_con_costo_asignado`** (`OrigenConCostoAsignado`, en `errores-de-hechos.ts`), sin deshacer nada.

- **Mensaje:** «El evento … cancela un documento con un costo asignado a un cultivo, o un mes con cargos por depreciación, todavía
  vigentes. Anule primero la asignación o el cargo en Cultivos y vuelva a procesar.»
- **Cómo sabe que sigue vigente:** por `core.registro_de_eventos`. Un costo está vigente si hay un evento de alta sin su evento de baja.
  No lee tablas de Cultivos ni depende del estado de los hechos.
- **Quién lo declara:** cada regla, con un dato opcional nuevo en `CancelacionPlanificada`:

```ts
costoDependiente?: {
  alta: string;   // evento que asigna el costo
  baja: string;   // evento que lo anula
  llave: string;  // dato que une alta y baja
  porDato?: { llave: string; valor: string }; // sin él se busca por origen.documentoId
  soloEnReproceso?: boolean;
};
```

| Reglas | Alta y baja | Unión | Búsqueda |
|---|---|---|---|
| `documento_anulado`, `documento_eliminado`, `movimiento_anulado`, `movimiento_eliminado` (salvo el de transferencia) | `cultivos.costo_asignado` y `cultivos.asignacion_anulada` | `asignacionId` | `pendientes.deDocumento` |
| `activos-fijos.depreciacion_reabierta` | `cultivos.depreciacion_cargada` y `cultivos.cargo_de_depreciacion_anulado` | `cargoId` | `pendientes.conDato` con `mes` = `periodo`; `soloEnReproceso: true` |

- **Dónde:** una clase nueva, `DefensaDelOrigen` (`casos-uso/hechos/defensa-del-origen.ts`), que `ProcesadorDeEvento.hacer` llama justo antes
  de `canceladorDePartidas.cancelar`, solo con `plan.tipo === 'cancelacion'`. Corre dentro de `aislar`: el error queda en el hecho.
  `reproceso` debe llegar hasta `hacer` (hoy se queda en `aplicar`).
- **`soloEnReproceso`:** en línea, Contabilidad procesa la reapertura antes de que Cultivos anule los cargos. Ahí protege el disparador.
- **Solo cuentan las altas anteriores a la cancelación** (`alta.numero < evento.numero`, si el evento trae `numero`). Sin eso, al
  reprocesar una reapertura vieja se contaría el cargo hecho después del nuevo cierre. La baja cuenta con cualquier número.
- Las correcciones de Bancos (`tipo: 'correccion'`) no la usan: ya las atiende `ReplaneadorDeAsignaciones`.
- **Bandeja y cierre mensual:** no cambian. `hallazgoDeHechos` ya cuenta todo hecho con error hasta el último día del mes y pide motivo.
- **Salida:** activar Cultivos, anular la asignación o el cargo y reprocesar.

### Con módulos apagados

| Cultivos | Contabilidad | Qué pasa |
|---|---|---|
| Activo | Activa | Como hoy: vetan los avisos, y `anular_cargos` funciona |
| Apagado | Activa | Rechazan los disparadores |
| Apagado | Apagada | Rechazan igual: el costo del cultivo no puede quedar sin su documento, haya o no libros |
| Activo o apagado | Apagada, con apertura armada | El mes de la apertura tampoco se reabre (P-2). Salida: activar Contabilidad, reabrir la carga inicial, corregir el mes y cerrarla de nuevo |

### Aviso al apagar Cultivos

`avisoAlDesactivar` en `cultivos/modulo.ts`: «Si hay costos asignados o cargos por depreciación vigentes, sus documentos de origen no se
podrán anular hasta volver a activar Cultivos y anular esas asignaciones o cargos». La ventana de Plataforma ya lo muestra; no hay
trabajo de cliente. También se corrige el comentario de `escucharAvisosDeOrigenes`, que dice que las llaves son la protección real.

### Migración y datos existentes

- No hay clientes. En la base de desarrollo no hay asignaciones, cargos, cierres ni inicios.
- Los disparadores no revisan lo que ya existe. Antes de instalar en una base con datos, esta consulta (solo lectura, como dueño) debe
  dar cero filas; si da alguna, la resuelve el contador:

```sql
SELECT a.empresa_id, a.id FROM cultivos.asignaciones a
  LEFT JOIN libro_de_compras.documentos d ON d.id = a.documento_de_compra_id
  LEFT JOIN bancos.movimientos m ON m.id = a.movimiento_bancario_id
 WHERE a.estado = 'vigente'
   AND (d.estado = 'anulado' OR m.anulado_en IS NOT NULL OR m.revertido_en IS NOT NULL)
UNION ALL
SELECT c.empresa_id, c.id FROM cultivos.cargos_por_depreciacion c
  JOIN activos_fijos.cierres x ON x.empresa_id = c.empresa_id AND x.periodo = c.mes
 WHERE c.estado = 'vigente' AND x.estado = 'reabierto';
```

- Los números de migración son los siguientes a los de hoy (Cultivos `0056`, Contabilidad `0019`). Si otra rama entra antes, se renumeran
  con un `when` mayor que el último.
- `CREATE TRIGGER` bloquea la escritura de esas tablas un instante.

### Pasos (un commit cada uno, `programador-backend`)

1. **Core:** `AR011`, `OrigenProtegido` y los dos mensajes de llave, con pruebas de `interpretarErrorDePostgres`.
2. **Cultivos, índices:** tablas y migración `0057`.
3. **Cultivos, disparadores:** migración `0058`, `avisoAlDesactivar`, el comentario y las pruebas 1 a 9.
4. **Contabilidad, apertura:** `usaTablasDe`, migración `0020` y las pruebas 10 a 13.
5. **Contabilidad, segunda defensa:** `costoDependiente`, `DefensaDelOrigen`, el error, y las pruebas 14 a 17.
6. **Documentos:** §9.3 (errores), esta sección como «hecha», las filas CT-ORI y la bitácora de `docs/PLAN.md`.

### Pruebas (con PostgreSQL, por la API cuando exista la ruta)

Con Cultivos apagado en la cuenta, salvo donde se indica:

1. Anular un documento con asignación vigente: 422, y el documento sigue vigente.
2. Con la asignación anulada: pasa.
3. Eliminar un documento o un movimiento con asignación, vigente o anulada: mensaje propio, no el genérico.
4. Corregir monto, fecha o concepto, reclasificar, marcar, ligar como pago sustituto y anular un movimiento con asignación
   vigente: 422. Conciliarlo, quitarlo de la conciliación, registrar su referencia, pasar su cheque a otro formulario y
   corregir solo la referencia: pasa. Con Cultivos activo, ver la tabla de la respuesta del representante.
5. Marcar como inventario una línea asignada: 422.
6. Reabrir un mes con cargos vigentes: 422 al confirmar; el mes sigue cerrado y no queda evento ni auditoría.
7. **Cultivos activo** con `anular_cargos`: reabre y anula. Con `bloquear`: el mensaje de Cultivos.
8. Un usuario que no ve la localidad del ciclo recibe el mismo rechazo, sin ciclo, localidad ni monto. Otra empresa no se ve afectada.
9. Privilegios: `public` no ejecuta las cinco funciones, y los cinco disparadores existen (`pg_trigger`), con el de los cargos diferido.
10. Reabrir un mes que recogió la apertura: 422 con `mm/aaaa`, con Contabilidad activa y apagada.
11. Un cierre registrado tarde, con partida: se reabre.
12. Con la apertura cancelada: se reabre. Un mes posterior al inicio: se reabre.
13. Sin contabilidad iniciada: se reabre.
14. Una cancelación que llega por reproceso con costo vigente: `con_error`, la partida del origen sigue vigente y no hay gasto negativo.
15. Tras anular la asignación, el reproceso la contabiliza.
16. Cierre, cargo, reapertura con `anular_cargos`, nuevo cierre y nuevo cargo, todo con Contabilidad apagada, y luego reproceso: un solo cierre y un
    solo cargo vigentes, sin `origen_con_costo_asignado`.
17. La misma reapertura en línea, con los dos módulos activos: sin error.

### Por confirmar

Nada. P-1, P-2, C-1 y C-2 quedaron cerradas con la «Respuesta del representante del usuario (2026-12-22)», al final.

### CT-ORI hecho (2026-12-22, servidor)

Se programó el diseño con P-1 = sí y P-2 = sí, y luego los ajustes de la revisión (respuesta del representante, abajo).

- **Core:** SQLSTATE `AR011` → `OrigenProtegido` (`core/compartido/infraestructura/errores-de-origen-protegido.ts`) y los
  mensajes de las llaves `asignaciones_linea_fk` y `asignaciones_movimiento_fk`.
- **Cultivos:** índices (`0057_ct_ori_indices`), los cuatro disparadores (`0058_ct_ori_proteccion_del_origen`) y
  `avisoAlDesactivar`.
- **Bancos:** `MarcarNota` y `LigarPagoSustitutoDeApertura` avisan `bancos.movimiento_por_cambiar` (`reclasificar`) antes
  de guardar.
- **Contabilidad:** `usaTablasDe: ['activos-fijos']`, el disparador del mes de la apertura
  (`0020_ct_ori_mes_de_la_apertura`), `CostoDependiente` en las cancelaciones y `DefensaDelOrigen`.
- **Decisiones del programador:**
  - El `when` de `0057` y `0058` se fijó a mano (1797950302000 y 1797950303000): el generador puso la hora del reloj, menor
    que la de `0056`, y el migrador no las habría aplicado sobre una base que ya la tenga.
  - El dato que une alta y baja y la forma de buscar el alta quedaron en `dominio/hechos/costo-dependiente.ts`, y las reglas
    solo eligen cuál usan.
  - La prueba 7 (Cultivos activo) la cubre `cultivos-reapertura-de-activos-fijos.api.prueba.ts`, que no cambió.
  - La `0058` no estaba en `main`: se corrigió en el mismo archivo.
  - El aviso de las dos reclasificaciones va después de las validaciones propias (en el pago sustituto, tras `ligarPagoSustituto`
    en memoria y antes de guardar), para que cada error de Bancos se siga viendo. Los demás que escuchan solo rechazan sus
    movimientos, que llevan origen o marca y no llegan a esos dos casos.
  - La tabla de la respuesta está en `cultivos-origen-protegido-de-bancos.api.prueba.ts`.
  - No se documenta «cambiar el inicio» como salida: no se comprobó que sirva.
- **Pendiente:**
  - CT-ORI-b (tabla de pasos): apertura de Activos fijos con el auxiliar completo.
  - Ayuda en pantalla de la partida de ajuste y de la salida del mes de la apertura (Activos fijos no tiene ayuda todavía).
  - Cotejar el Decreto 10-2012, art. 25, con el texto oficial y sus reformas antes de mostrarlo.
  - Antes de instalar sobre una base con datos, correr la consulta de «Migración y datos existentes».
  - Al volver a encender Cultivos, avisar de las asignaciones vigentes con el origen anulado (ya anotado en CU-CT-a; con
    estos disparadores solo puede pasar con datos anteriores a CT-ORI).

### Respuesta del representante del usuario (2026-12-22): CT-ORI, hallazgos de la revisión, P-1, P-2, C-1 y C-2

**Dictámenes**
- **`contador-guatemala`: correcto con ajustes.** Los bloqueos son correctos. La referencia de Bancos no se veta; marcar una nota con costo asignado sí. P-1 y P-2: sí. C-1: se bloquea. C-2: la regla es correcta, pero el mensaje afirma algo que el sistema no sabe y la apertura de Activos fijos omite los meses ya cerrados en el sistema. Con este dictamen queda cumplida la validación que pedía la fila CT-ORI.
- **`arquitecto-de-datos`: proceden los hallazgos.** La frase «su veto llega antes» era falsa: hay casos de uso que guardan el movimiento sin avisar. Se excluye `referencia` del disparador. `LigarPagoSustitutoDeApertura` tiene el mismo hueco que `MarcarNota`. P-1 y P-2: sí. La apertura debe traer los saldos al corte, en un paso propio.
- No hay desacuerdo entre los dos.

**Decisiones**

1. **P-1 = a. Se protege marcar como inventario una línea con costo asignado**, con Cultivos activo o apagado. Queda como está programado.

2. **P-2 = a. El mes de la apertura no se reabre aunque Contabilidad esté apagada.** Amplía la decisión 6 de «CU-CT: cuarta revisión», que decía «con Contabilidad activa».
   - Apagar el módulo no borra la apertura ni las partidas. Si el mes se reabre y se vuelve a cerrar, los libros y el auxiliar quedan distintos sin que nadie lo note.
   - **Salida:** activar Contabilidad, reabrir la carga inicial (cancela la apertura), corregir el mes en Activos fijos y cerrar la carga de nuevo. Después se puede volver a apagar el módulo.
   - Si el mes de la apertura ya está cerrado en Contabilidad, no se puede cancelar: corresponde una partida de ajuste en el período abierto.
   - Antes de documentar «cambiar el inicio» como otra salida, se comprueba que sirva: con la carga cerrada, la apertura se arma otra vez en ese momento.

3. **La referencia de un movimiento con costo asignado no se veta en la base.** Precisa la decisión 5 de «CU-CT: cuarta revisión».
   - El disparador `cultivos_proteger_movimiento` excluye `referencia`, `conciliacion_id`, `actualizado_en` y `actualizado_por`.
   - Registrar la referencia del banco en una nota aprobada y pasar un cheque a otro formulario funcionan con Cultivos activo o apagado.
   - Con Cultivos activo, «Corregir movimiento» sigue vetado por el aviso, como hoy. Con Cultivos apagado se puede corregir solo la referencia, y queda en la auditoría.

4. **Marcar una nota para Cuentas por pagar y ligar un pago sustituto de apertura se rechazan siempre si el movimiento tiene costo asignado**, también con Cultivos activo. Hoy pasan, y eso era un hueco: el costo quedaría duplicado o el gasto en negativo. Es la única excepción a «con Cultivos activo todo sigue igual».
   - `MarcarNota` llama a `revisor.revisar` con `cambio: 'reclasificar'` después de sus propias validaciones y antes de guardar.
   - `LigarPagoSustitutoDeApertura` llama a `revisor.revisar` sin `pedidoPor`, antes de ligar. Se comprueba que los demás módulos que escuchan el aviso no lo rechacen.
   - Con Cultivos apagado rechaza el disparador.
   - **Salida para la nota:** anular la asignación, marcar la nota, ligarla a la factura y asignar el costo desde la factura. **Para el pago sustituto:** anular la asignación y luego ligarlo; el costo va en la factura que se pagó.

5. **C-1: un mes anterior al inicio cerrado en cero también se bloquea.** Al reabrirlo podría recoger un activo registrado tarde, con depreciación de antes del inicio.

6. **C-2: la regla se mantiene y el mensaje cambia.** El código `mes_en_la_apertura` es el mismo. El texto reemplaza el de la decisión 6 y sirve con Contabilidad activa o apagada, y también para C-1.

7. **Paso nuevo CT-ORI-b: apertura de Activos fijos con el auxiliar completo.** No frena CT-ORI, pero es obligatorio antes del primer cliente en producción. Mientras no exista, se mantiene el aviso actual en la vista previa y en la revisión del cierre de la carga.

**Mensajes de la base (`AR011`)**

| Código | Mensaje |
|---|---|
| `documento_con_asignaciones` | «Este documento tiene un costo asignado a un cultivo. Anule primero la asignación en Cultivos (si el módulo está apagado, pida a soporte que lo active).» |
| `movimiento_con_asignaciones` | Igual, con «Este movimiento» |
| `linea_con_asignaciones` | Igual, con «Esta línea» |
| `mes_con_cargos_de_depreciacion_de_cultivos` | «La depreciación de mm/aaaa tiene cargos vigentes en cultivos. Anule primero esos cargos en Cultivos (si el módulo está apagado, pida a soporte que lo active).» |
| `mes_en_la_apertura` | «La depreciación de mm/aaaa es anterior al inicio de la contabilidad y la apertura ya se armó, por eso el mes no se puede reabrir. Pida al contador que revise si la apertura la incluye. Si falta o hay una diferencia, la corrige con una partida de ajuste en el período abierto.» |

Los mensajes propios de Cultivos activo no cambian.

**Partida de ajuste (documentación y ayuda, no el mensaje).** El Haber es `depreciacion_acumulada` de la clase. Si sobró depreciación, la partida va al revés.

| Situación | Debe |
|---|---|
| La apertura la omitió y la cuenta puente quedó con esa diferencia | Cuenta puente de apertura |
| Es del mismo ejercicio abierto | `gasto_de_depreciacion` |
| Es de un ejercicio anterior | `ajustes_de_ejercicios_anteriores` |

- Mientras se pueda, es preferible cancelar la apertura, corregir el mes y armarla de nuevo. Si el error está en Activos fijos, la partida corrige solo el mayor y la cuadratura sigue mostrando la diferencia.
- Según el contador, la cuota que no se dedujo en su período no se deduce después (Decreto 10-2012, art. 25). Falta cotejarlo con el texto oficial y sus reformas; hasta entonces no se muestra en pantalla.

**Texto del diseño por corregir.** «Con Cultivos activo todo sigue igual: su veto por el mediador llega antes…» pasa a: «El mediador veta primero en los casos de uso que avisan. El disparador es el respaldo y no se activa por la referencia ni por la conciliación. Marcar una nota y ligar un pago sustituto con costo asignado se rechazan siempre». También se corrigen la tabla de disparadores, el SQL de `cultivos_proteger_movimiento`, la tabla de mensajes, la prueba 4, la fila P-2 de «Con módulos apagados», «Por confirmar» y los pendientes de «CT-ORI hecho».

**Pruebas que se agregan** (movimiento con asignación vigente)

| Caso | Cultivos activo | Cultivos apagado |
|---|---|---|
| Registrar la referencia de una nota aprobada, y cambiarla después | Pasa | Pasa |
| Pasar un cheque impreso a otro formulario | Pasa | Pasa |
| Conciliar y quitar de la conciliación | Pasa | Pasa |
| Marcar la nota para Cuentas por pagar | 422, mensaje de Cultivos | 422, mensaje de la base |
| Ligarlo como pago sustituto de apertura | 422, mensaje de Cultivos | 422, mensaje de la base |
| Corregir solo la referencia desde el formulario | 422, como hoy | Pasa |
| Corregir monto, fecha o concepto; anular | 422, como hoy | 422 |

En cada rechazo se comprueba que el movimiento no cambió y que no quedó auditoría ni evento. Además: el mensaje nuevo de `mes_en_la_apertura`, y un mes cerrado en cero anterior al inicio que no se puede reabrir.

**Orden de trabajo (un commit cada uno)**
1. Disparador sin `referencia` y mensajes nuevos. Si la `0058` no está en `main`, se corrige ahí mismo; si ya se unió, va una migración nueva que lo borra y lo vuelve a crear.
2. Aviso a Cultivos en `MarcarNota` y `LigarPagoSustitutoDeApertura`.
3. Pruebas de la tabla.
4. Diseño: esta respuesta, los textos corregidos, la nota en las decisiones 5 y 6 de «CU-CT: cuarta revisión» (`diseno-cultivos.md`), las filas CT-ORI y CT-ORI-b, y la bitácora de `docs/PLAN.md`.

**Fila nueva de la tabla de pasos (y en `diseno-cultivos.md`):**

| **CT-ORI-b** | **Pendiente; obligatorio antes del primer cliente en producción.** Apertura de Activos fijos con el auxiliar completo: costo, construcciones en curso y depreciación acumulada al día anterior al inicio, con el mismo criterio que la cuadratura. No cuenta dos veces lo que ya tiene partida propia vigente (un cierre registrado tarde). La vista previa separa «carga inicial» de «movimientos posteriores». Pruebas: el mayor iguala al auxiliar el día del inicio con meses cerrados antes, activos comprados antes, un cierre tardío y apertura armada de nuevo, y un activo dado de baja antes. Al terminar se revisa si el mensaje de `mes_en_la_apertura` puede ser más preciso. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala` | backend; frontend si cambia la vista previa | CT-ORI | — |

**Configurable:** no se crean claves nuevas. Las cuentas de los ajustes ya se eligen por empresa en los enlaces (gasto de depreciación y depreciación acumulada por clase, `ajustes_de_ejercicios_anteriores`, `apertura_por_regularizar`).

**Fijo:** los bloqueos y la excepción de la referencia. La ley no los impone: son control interno. No se dejan elegir porque la alternativa es un costo duplicado, un gasto negativo o libros que no cuadran, en cualquier rubro o régimen.

**Por qué**
- P-1, P-2 y el rechazo de `MarcarNota` siguen el criterio de AF-P15 = a del dueño: el origen no se cambia mientras otro módulo dependa de él, con un mensaje que guía. P-2 precisa AF-P17 = a (solo se reabre el último mes cerrado) sin contradecirla.
- La referencia se deja pasar porque es trabajo diario del operador y no toca dinero, fecha ni costo.
- En lo contable se sigue al contador y en lo técnico al arquitecto.
- CT-ORI-b va aparte porque cambia la apertura, no la protección del origen. No hay clientes todavía y queda como condición antes del primero.
- No se escala al dueño: no hay gasto, nada es irreversible, no se cambia una decisión suya (las decisiones 5 y 6 son del representante) y los especialistas coinciden.

**CT-ORI se da por hecho** cuando estén los cuatro commits y sus pruebas en verde. P-1, P-2, C-1 y C-2 quedan cerradas con esta respuesta.

## CT-INV: diseño de datos (2026-12-22)

Lo escribe `arquitecto-de-datos`; `contador-guatemala` lo validó el 2026-12-22 (preguntas en §CT-INV.13, respuestas al final). Se revisó
el código de `main` en `06cc88c0`. Es un paso de módulos generales: nada supone rubro ni régimen, y cada tabla de abajo dice
qué pasa con Inventarios, Ventas o Cultivos apagados.

### CT-INV: respuesta del representante (2026-12-22)

**Respuesta del representante del usuario (2026-12-22), CT-INV: partidas de Inventarios**

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. Amplía el alcance de CT-INV fijado en «CU-CT: respuesta del representante (2026-12-21)», que era del representante.

#### Resumen del dictamen de `contador-guatemala` (2026-12-22)

- **Veredicto: correcto con ajustes.** El inventario permanente con `inventario` y `costo_de_ventas` por tipo es correcto. La fila CT-INV como estaba escrita (solo salidas, faltantes y ajustes) sería incorrecta: hoy la compra marcada como inventario va a gasto, así que el costo se contaría dos veces.
- **Lo que falta hoy:**
  - el evento de la compra no lleva `esInventario`, y cambiar la marca no publica evento;
  - `salida_por_venta`, `devolucion_de_venta` y `devolucion_de_obra` no tienen evento propio;
  - los ajustes de costo vienen por entrada, no por salida;
  - hay dos fuentes escritas para el costo de ventas.
- **ISR del faltante:** solo es deducible si está debidamente comprobado (LAT art. 21 num. 17).
- **IVA del faltante:** es hecho generador, salvo las excepciones de la ley (IVA art. 3 num. 7), y solo para quien genera débito fiscal.
- **El ISR y el IVA se prueban por separado:** facturar el faltante resuelve el IVA, pero no lo vuelve deducible.
- **Certeza:** el texto del art. 14 del AG 213-2013 y los párrafos de la NIIF para las Pymes quedan por cotejar. No se encontró norma que obligue a llevar el mayor en permanente: es buena práctica.

#### Partidas

I(t) = `inventario`; CV(t) = `costo_de_ventas`, ambos con llave por tipo; P = `puente_compras_de_inventario`. El monto es siempre el costo del kardex.

| Hecho | Debe | Haber |
|---|---|---|
| Compra marcada como inventario (Inventarios activo) | P por el costo e IVA crédito por lo acreditable | Proveedores (y retenciones, como hoy) |
| Compra no marcada, o con Inventarios apagado | Gasto del concepto, como hoy | Igual que hoy |
| Cambio de marca posterior | Reclasifica entre gasto y P (regla A/B/C si el gasto es de otro ejercicio) | |
| Recepción | I(t) | P |
| Nota de crédito de línea de inventario | Proveedores | P e IVA crédito |
| Devolución a proveedor | P | I(t); el residuo sin existencia, a CV(t) |
| Entrada manual | I(t) | Según la causa (decisión 3) |
| Salida por venta | CV(t) | I(t), con la fecha de entrega |
| Devolución de venta que reingresa | I(t) | CV(t), al costo vigente de la salida original |
| Salida a gasto o mantenimiento | `gasto_por_concepto`; `consumo_interno` sin concepto, a `consumo_sin_concepto` | I(t) |
| Salida a obra (la devolución, al revés) | `construcciones_en_curso` | I(t) |
| Salida a otro módulo | Con concepto, su gasto. Sin concepto, la asienta el módulo dueño; si no tiene regla, `con_error` | I(t) |
| Retiro del dueño | Cuenta del propietario o socio, nunca gasto | I(t) |
| Donación o muestra | Su cuenta, con llave por causa | I(t) |
| Faltante aprobado | `faltantes_de_inventario` (`con_soporte` / `sin_soporte`) | I(t) |
| Sobrante | I(t) | `otros_ingresos` o CV(t), según `inventarios.ajustes.destino_del_sobrante` (INV-P11) |
| Error de registro | I(t) | La cuenta del destino original; si la salida es de un ejercicio cerrado, `otros_ingresos` |
| Flete u otro costo adicional | I(t) por lo absorbido y el destino de lo ya salido | El gasto donde quedó el flete (regla A/B/C); sin factura en el libro, P |
| Rebaja de costo | P | I(t) por lo absorbido y el destino de lo ya salido |
| Deterioro (la reversión, al revés) | `deterioro_de_inventarios` | Su estimación (contra-activo) |
| Traslado y cambio de método | Sin partida | |
| Anulación | La partida contraria; si el mes contable cerró, reversa en el primer día abierto | |

#### Decisiones

1. **Alcance.** CT-INV incluye la compra, la cuenta puente, la recepción, la devolución a proveedor y las anulaciones. No se unen las salidas sin la compra.

2. **Cuenta puente (pregunta 2).**
   - Rol nuevo `puente_compras_de_inventario`, de auxiliar, como `puente_compras_de_activos`.
   - Solo se usa con Inventarios activo. Con Inventarios apagado, la línea marcada sigue yendo al gasto de su concepto, que la empresa puede enlazar a «Compras». Si no, el puente nunca se cancelaría.
   - Si el módulo se enciende después, la existencia inicial sigue §24.8-D de Ventas y cobros: contra Compras o Costo del ejercicio, nunca como ingreso.
   - El `iva_no_acreditable` de una línea de inventario no se separa a su rol: es costo del kardex.

3. **Entradas manuales.** Rol `entradas_sin_compra` con llave por causa.
   - `donacion_recibida`: `otros_ingresos`.
   - `otra`: P por omisión. Si la compra ya se había registrado como gasto, el puente acreedor lo delata.
   - `aporte` y `produccion_propia`: piden su enlace, y sin él el hecho queda `falta_enlace`. No son compras y dejarían el puente acreedor para siempre. *Precisión del representante: la confirma el contador al validar el diseño.*
   - `compra_sin_factura` (VCJ-3): P, que se cancela con la salida de caja que asiente VCJ-12. *También la confirma el contador.*

4. **Una sola fuente del costo: Inventarios.** Costo de ventas, devoluciones y recálculos salen de sus eventos.
   - Se corrige §17 de `diseno-ventas-y-caja.md`: en la fila «Costo», «Ventas» pasa a «Inventarios».
   - En la fila `sin_contraprestacion` de §24.10 se quita «si hay inventario, el costo»: con Inventarios activo ya lo asentó la salida o el ajuste.
   - `salida_por_venta` y `devolucion_de_venta` se exceptúan de `ReglaQueDejaAlOrigen`.
   - Los documentos cuyo origen es Cultivos quedan `sin_partida` en Inventarios, porque los asienta Cultivos. En un recálculo mixto se filtra **por renglón**, no por evento.

5. **Sistema de inventario (pregunta 1).**
   - En v1, `permanente` cuando Inventarios está activo.
   - `periodico` se soporta en **CT-INV-c**, con la clave `contabilidad.inventarios.sistema` (empresa, auditada, `permanente` por omisión, fija por ejercicio, incompatible con Cultivos si usa inventario). La clave se crea en ese paso: no se muestra una opción que todavía no hace nada.
   - No cambia lo ya decidido para `bien_sin_existencia` (VU-P7 y §24.8-D), que sigue como inventario periódico.

6. **Lo ya salido en un ajuste de costo (pregunta 3).**
   - Clave `contabilidad.inventarios.ajuste_de_lo_salido` (empresa, auditada, rige hacia adelante): `segun_destino` por omisión, o `costo_de_ventas`.
   - Con cualquiera de las dos, lo salido a obra o a otro módulo sigue su destino: no hubo venta (decisión 3 de CU-CT, 2026-12-21).
   - Las salidas de ejercicios cerrados van al resultado del año en curso, con aviso de que el gasto puede ser de otro período fiscal. Si es un error material, el contador lo lleva a `ajustes_de_ejercicios_anteriores`.
   - Si la obra ya se puso en uso, el hecho queda `con_error` para que decida el contador.

7. **Costo de venta y VCJ-12 (pregunta 4).**
   - El costo no se activa antes que el ingreso.
   - Los eventos se publican desde CT-INV-a y esperan. Salen en el cierre como hechos sin partida (`pide_motivo`) y se procesan al activar la regla. Nunca quedan `sin_partida` en silencio.
   - Un ajuste con una parte ya vendida espera completo: no se asienta a medias.
   - Mientras tanto I(t) no cuadra con el kardex por lo vendido. Se acepta porque no hay clientes. Se recomienda hacer VCJ-12 apenas sus dependencias estén listas y, en todo caso, antes del primer cliente que venda con Inventarios y Contabilidad.

8. **Faltantes (pregunta 5).**
   - Rol `faltantes_de_inventario`, llaves `con_soporte` y `sin_soporte`. Sin enlace propio, `sin_soporte` va a `perdidas_no_deducibles` (como en Planilla); `con_soporte`, a la cuenta general del rol.
   - El evento lleva `conSoporte` por renglón, distinto de `requiereFactura`.
   - La pantalla dice «con soporte» o «sin soporte», no «deducible»: eso lo confirma el contador de la empresa.
   - Si el soporte llega después, un evento reclasifica el faltante (CT-INV-b).
   - El IVA del faltante no se genera solo: Inventarios avisa, el usuario emite la factura afuera (INV-P7) y la asienta el Libro de ventas, sin repetir el costo. Ese IVA va por omisión a gasto no deducible, y la empresa lo cambia con su enlace.
   - Quien no genera débito fiscal no recibe el aviso de IVA. La partida es la misma en cualquier régimen.

9. **Tipo de inventario de un artículo (pregunta 6).**
   - Con Contabilidad activa y existencias (incluido lo que está en tránsito entre bodegas), no se puede cambiar. El mensaje dice por qué.
   - Sin Contabilidad se permite, como hoy: no hay saldo contable que se rompa.
   - Devoluciones, recálculos y anulaciones usan el tipo que tenía el movimiento original.
   - La reclasificación con evento y partida queda en CT-INV-c, para quien se equivocó de tipo y ya tiene existencia.

10. **Deterioro.** Rol `deterioro_de_inventarios` y su estimación. No es deducible hasta que se realiza; se trata como diferencia temporaria, igual que en Cultivos.

11. **Controles del cierre.**
    - I(t) distinto del kardex por tipo: `pide_motivo`.
    - Puente acreedor o distinto de lo pendiente de recibir: `pide_motivo`.
    - Compras sin recibir por más de los días de `contabilidad.inventarios.dias_de_aviso_del_puente` (empresa, `30` por omisión): aviso.

12. **Fijo, sin opción:**
    - *Por ley o norma:* el retiro del dueño no es gasto y el costo no se cuenta dos veces.
    - *Por control contable:* una sola fuente por partida, la partida usa el costo del kardex, un tipo vacío deja el hecho con error y el IVA del faltante no es automático.

    **Configurable por empresa:** todas las cuentas, por enlace (general por rol, con cuenta propia opcional por tipo, causa o soporte), y las claves de esta respuesta. En I(t) y CV(t) solo se admiten cuentas de su rubro.

13. **No se tocan** partidas ya hechas ni meses cerrados. Las reglas nuevas rigen hacia adelante.

#### Filas de §9.3 de Cultivos que dependen de CT-INV

Son cinco filas de la tabla, más una que falta agregar. Se corrige la frase «seis de las trece».

| Fila | Qué necesita |
|---|---|
| Insumos aplicados | Haber I(tipo del insumo) |
| Cosecha | Debe I(tipo del producto de cada renglón) |
| Cosecha de un ciclo de formación | Debe I(tipo del producto) |
| Cierre con diferencia | I(t), CV(t) y el reparto por salida de `inventarios.ajustar_costo_de_origen`; `ciclo_cerrado` deja de llevar `aResultadosCentavos` en un solo número |
| Recálculo a variación | I(tipo del insumo) y el filtro de origen por renglón |
| **Agregar a §9.3:** `aplicacion_anulada` y cosecha `otros_ingresos` | Debe I(t). El Haber de la primera, según su contrato (CU-CT, 2026-12-21); el de la segunda, `otros_ingresos_de_subproductos` |

«Plantación en producción» no depende de CT-INV: el coordinador puede adelantarla.

#### Pasos

| Paso | Qué incluye | Depende de |
|---|---|---|
| **CT-INV-a** | Roles y enlaces; evento de compra con `esInventario` y `lineaId`; evento del cambio de marca; puente; recepción; notas de crédito; devoluciones a proveedor; entradas; salidas (los eventos de venta y su devolución se publican y esperan); faltantes y sobrantes; deterioro; anulaciones; bloqueo del tipo; saldos para la apertura y la cuadratura; hallazgos del cierre | — |
| **CT-INV-b** | Reparto por salida; costos adicionales, rebajas y recálculos; clave `ajuste_de_lo_salido`; reclasificación por soporte posterior | CT-INV-a |
| **Regla de venta y su devolución** | Activar `salida_por_venta` y `devolucion_de_venta` | CT-INV-a, junto con VCJ-12 |
| **CT-INV-c** | Sistema `periodico` y reclasificación del tipo de un artículo | CT-INV-b; antes del primer cliente que lo pida |
| **CU-CT-b** | Lo de §9.3. Insumos y cosechas necesitan solo CT-INV-a; el cierre y los recálculos, también CT-INV-b. La parte ya vendida del cierre espera a VCJ-12 (decisión 7) | CT-INV-a, CT-INV-b |

`arquitecto-de-datos` diseña los cambios de datos de §9 del dictamen y `contador-guatemala` valida el diseño antes de programar.

#### Pruebas mínimas

1. Comprar por Q1,120 (IVA Q120), recibir y vender todo: puente 0, inventario 0, costo de ventas Q1,000, gasto 0.
2. Lo mismo sin derecho a crédito fiscal: costo de ventas Q1,120.
3. Vender la mitad y registrar un flete de Q100: Q50 a inventario, Q50 a costo de ventas, gasto de flete 0.
4. Vender y recibir la devolución en el ejercicio siguiente: el costo de ventas se acredita en el año nuevo.
5. Faltante con y sin soporte: distinta cuenta, mismo monto.
6. Recálculo con salidas propias y de Cultivos: cada una se asienta una sola vez.
7. Línea marcada con Inventarios apagado: va a gasto y el puente queda en 0.
8. Marcar y desmarcar una línea ya registrada: reclasifica una sola vez.
9. Salida por venta antes de VCJ-12: queda visible en el cierre y se procesa al activar la regla.
10. En todos los casos, con todos los hechos procesados: I(t) = kardex por tipo.

Las pruebas 1 a 4 y las partes de venta de la 6 se completan al activar la regla de venta.

#### Por qué

- Se sigue al especialista, que trae argumentos legales y contables. Se comprobó en el código que las reglas de Contabilidad y el evento de la compra no conocen `esInventario`.
- Es conservador con el impuesto: no hay doble deducción, el faltante sin soporte va a no deducible y el deterioro no se deduce antes de tiempo.
- Sirve a cualquier rubro y régimen: las partidas no suponen IVA general ni retención, y las dos prácticas de inventario quedan soportadas.
- Bloquea donde se rompe un control (cambio de tipo con saldo contable) y avisa donde el riesgo es bajo (compra sin recibir).
- Respeta lo ya respondido: INV-P7, INV-P11, INV-A10, VU-P7, la regla A/B/C y la respuesta CU-CT del 2026-12-21.
- No se escala: no hay gasto ni nada irreversible, no es un módulo nuevo y los especialistas no se contradicen.

#### Pendientes

- `contador-guatemala`: cotejar con el texto oficial el art. 14 del AG 213-2013, los artículos citados de la LAT y de la Ley del IVA, y los párrafos de la NIIF para las Pymes. Mientras tanto no se citan en pantalla. No frena CT-INV-a.
- `contador-guatemala`: confirmar las causas de entrada `aporte`, `produccion_propia` y `compra_sin_factura` (decisión 3).
- `contador-guatemala` y `abogado-laboral-guatemala`: el faltante que se cobra al responsable de la bodega (cuenta por cobrar y límites del descuento en salario). El dictamen no lo cubre y queda fuera de CT-INV-a.

### CT-INV.1 Lo encontrado en el código

1. **Inventarios ya publica sus eventos (versión 1) en `core.registro_de_eventos`.** Contabilidad no tiene reglas para ellos, así que
   no dejan hecho. En cuanto exista una regla, `ReprocesarHechos` contabilizaría **todo el historial**: contradice la decisión 13. Se
   resuelve con la versión del evento (§CT-INV.2).
2. **Un plan solo puede llevar una partida** (`PlanDeHecho`). Un recálculo toca varias salidas de fechas y destinos distintos. La base sí
   lo admite: `partidas.hecho_evento_id` no es único (`partidas_hecho_idx`).
3. **Lanzar un error no sirve para «esperar»** la regla de venta: `BuscadorDeAltaPendiente` y `ResolutorDelOrigen` ignoran una regla que
   lanza. La anulación de una venta en espera quedaría `sin_partida` y, al activar la regla, se contabilizaría una venta anulada.
4. **`ReglaQueDejaAlOrigen` no puede envolver `documento_anulado`.** Una salida para Ganadería (GA-1) lleva concepto y la asienta
   Inventarios; su anulación trae `moduloDeOrigen = 'ganaderia'` y el decorador la dejaría `sin_partida`, con el gasto vivo.
5. **`inventarios.movimientos` no guarda el tipo de inventario:** el evento lo toma del artículo de hoy. La decisión 9 pide el del
   movimiento original.
6. **`documento_anulado` no trae fecha** y `costo_recalculado` no trae tipo, destino, fecha ni origen de cada salida. Además,
   `diferenciasDeSalidas` solo informa salidas costeadas por el método: no las devoluciones de venta ni de obra.
7. **La marca de inventario solo la cambia Inventarios** (descartar y devolver a la bandeja), con la línea sin nada aplicado
   (`LineaConRecepciones`). Por eso el cambio siempre mueve la línea completa.
8. `ResolutorDeEnlaces` cae de la llave al enlace general. Un faltante `sin_soporte` caería en la cuenta general y no en
   `perdidas_no_deducibles`.
9. El costo de una línea para el kardex (`costoDeLineaSql`) es `total − iva + iva_no_acreditable`: igual a lo que la compra carga a
   P. Los dos lados del puente cuadran al centavo.

### CT-INV.2 Decisiones de datos

| N.º | Decisión | Alternativa descartada |
|---|---|---|
| D-1 | **Rige hacia adelante por versión del evento.** Los eventos de Inventarios que se contabilizan suben a la versión 2; la regla deja la 1 como `sin_partida`. `libro-de-compras.documento_registrado` sube a la 3; la regla acepta la 2 (a gasto, como hoy) y la 3 | Una fecha de corte por empresa: otra columna y otro caso que explicar. Contabilizar el historial: mueve meses ya revisados |
| D-2 | **La línea recuerda si su costo está en el puente:** `lineas_de_documento.en_puente_de_inventario`. No basta `es_inventario`: con Inventarios apagado, o en una compra anterior a este paso, la línea marcada fue a gasto | Deducirlo de los eventos: obliga a leer JSON en cada recepción |
| D-3 | **El tipo se congela en el movimiento:** `movimientos.tipo_de_inventario` | Solo en el evento: el cuadre por tipo a una fecha pasada saldría mal si el tipo cambió |
| D-4 | **Plan nuevo `en_espera`**, que lleva la partida que haría y un código. El hecho queda `con_error` (visible, `pide_motivo`, se reprocesa) y las dos búsquedas lo reconocen como alta | Error lanzado (punto 3 de arriba). Un estado nuevo en `hechos`: cambia la bandeja y el cierre sin ganar nada |
| D-5 | **Plan con varias partidas** (`partidas`), todo o nada en el mismo punto de guardado | Un evento por salida: miles de eventos en un recálculo largo |
| D-6 | **Marca `accesoria` en la partida planificada:** corrige o completa el origen, no es su alta. Las dos búsquedas de alta la ignoran | `soloConPartidaVigente`: no sirve cuando la compra la recogió la apertura (caso B) |
| D-7 | **`entradas_sin_compra` no admite enlace general** (llave obligatoria) y una línea puede pedir **solo su llave** (`soloLlavePropia`) | Cuenta general: `aporte` caería en la cuenta de otra causa en silencio |
| D-8 | La clave de días de aviso es de Contabilidad y **viaja en la pregunta** `saldos_de_auxiliares` | Que Inventarios lea una clave de otro módulo |

### CT-INV.3 Tablas

#### `libro_de_compras.lineas_de_documento` (CT-INV-a)

| Columna | Tipo | Nulo | Por omisión | Regla |
|---|---|---|---|---|
| `en_puente_de_inventario` | boolean | no | `false` | `true` si, al registrar o al volver a marcar, la línea es de inventario **y** Inventarios está activo en la cuenta |

- Check `lineas_de_documento_puente_es_inventario`: `not en_puente_de_inventario or es_inventario`.
- Índice parcial `lineas_de_documento_en_puente_idx` en `(empresa_id, documento_id) where en_puente_de_inventario`.
- `RegistrarDocumento` la calcula en el servidor; **no** se recibe del cliente ni del Excel, ni sale en el DTO.
- `CambiarMarcaDeInventario` la cambia junto con `es_inventario`: quitar la marca, `false`; ponerla, `true` (la orden solo la manda
  Inventarios, así que está activo).
- **Datos existentes:** todas en `false`. Es lo cierto: su costo fue a gasto.

#### `inventarios.movimientos` (CT-INV-a)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `tipo_de_inventario` | text | no | Uno de los 7 tipos (`check movimientos_tipo_de_inventario`, con la misma lista que `articulos`). Copia del artículo al registrar |

- Inmutable: disparador `movimientos_tipo_fijo`, `before update`, con `core.proteger_columnas('tipo_de_inventario')`.
- Se lee del artículo **después** de `almacen.bloquear`, como ya hacen recepción, entrada y salida; revisar los demás registradores.
- Todo movimiento nuevo toma el tipo actual del artículo. Con la decisión 9, solo difiere del original si el tipo cambió con la
  existencia en cero; en una devolución posterior, I(t) usa el tipo nuevo y CV(t) el original.
  **Se aparta de la letra de la decisión 9** solo en ese caso: con el original, I del tipo viejo quedaría con saldo para siempre, porque
  la salida siguiente ya es del tipo nuevo. Lo confirma C-1.
- Migración a mano, en este orden: `add column` nula; `update … set tipo_de_inventario = a.tipo_de_inventario from
  inventarios.articulos a where a.id = articulo_id and a.empresa_id = movimientos.empresa_id`; `set not null`; check; disparador. Corre
  como el dueño (sin RLS). El `update` toca toda la tabla: hoy no hay clientes; con datos grandes, en ventana de mantenimiento.
- Sin índice nuevo: el cuadre por tipo usa `movimientos_kardex_idx`.

#### `inventarios.lineas_de_ajuste` (CT-INV-a)

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `con_soporte` | boolean | sí | Se congela al **aprobar**: `soporte_numero` y `soporte_archivo_id` presentes (la condición que ya usa `ArmadorDeRenglonesDeAjuste`). Nulo mientras no se aprueba y en los sobrantes y errores de registro |

- Check `lineas_de_ajuste_soporte_solo_faltante`: `con_soporte is null or cantidad < 0`.
- Existentes: nulas; sus eventos son de la versión 1 y no se contabilizan.

#### `inventarios.repartos_por_salida` (CT-INV-b, nueva)

Qué parte del «a resultados» de un costo adicional o rebaja corresponde a cada salida. Es **derivada**: el recálculo la regenera, como
`capas`, y no se audita fila por fila.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `empresa_id` | uuid | no | FK a `core.empresas`, `on delete cascade` |
| `documento_id` | uuid | no | El costo adicional o la rebaja |
| `movimiento_de_entrada_id` | uuid | no | La entrada que cambió de costo |
| `movimiento_de_salida_id` | uuid | no | La salida que ya se la había llevado |
| `monto` | numeric(14,2) | no | Con signo; `<> 0` |
| `...marcasDeTiempo`, `...autoria` | | | Estándar |

- PK `(documento_id, movimiento_de_entrada_id, movimiento_de_salida_id)`.
- FK `(documento_id, movimiento_de_entrada_id)` a la PK de `repartos_de_costo`; FK compuestas con `empresa_id` a `documentos` y a
  `movimientos` (entrada y salida).
- Índices: `movimiento_de_entrada_id` y `movimiento_de_salida_id`.
- `politicaPorEmpresa()`, sin alcance por bodega, igual que `movimientos`: el reparto es de toda la empresa y un alcance recortaría la
  suma.
- *Precisado en §CT-INV-b.3 y .4: el invariante suma lo que no tiene salida y el redondeo es por acumulado.*
- **Invariante:** Σ `monto` por `(documento_id, movimiento_de_entrada_id)` = `repartos_de_costo.a_resultados`. La asegura el dominio y la
  revisa una prueba; no va en un check porque cruza filas.
- **Cálculo.** Promedio: con `f` = la fracción que queda antes de cada salida, a la salida le toca `monto × f × q/C`, y
  `f` pasa a `f × (1 − q/C)`. PEPS: según el consumo de la capa de esa entrada. La última salida absorbe el redondeo. Usa el mismo
  recorrido que hoy calcula `a_resultados`; no un segundo algoritmo.
- **Existentes:** quedan sin filas. Se generan al recalcular el artículo; los repartos anteriores no se contabilizan (versión 1).

#### `contabilidad.enlaces` (CT-INV-a)

Se quita y se vuelve a crear `enlaces_rol_valido` con los diez roles de §CT-INV.4. Sin columnas nuevas. Los enlaces existentes no cambian.

#### Lo que no cambia

- **`contabilidad.hechos` y `partidas`:** sin cambios de estructura.
- **Privilegios:** ni Inventarios, ni Libro de compras, ni Contabilidad tienen tablas en `RESTRICCIONES_DE_PRIVILEGIOS`. No se agrega
  ninguna, porque obligaría a clasificar todas las del módulo; lo inmutable lo cuida el disparador.
- **Llaves entre módulos:** ninguna nueva. Inventarios ya declara `usaTablasDe: ['libro-de-compras']`. Contabilidad no lee tablas de
  Inventarios: todo llega por eventos y por el mediador.

#### Migraciones

| Módulo | Migración | Paso |
|---|---|---|
| Libro de compras | `0045_ct_inv_puente_de_inventario` | a |
| Inventarios | `0029_ct_inv_tipo_en_movimientos` (a mano) y `0030_ct_inv_soporte_del_faltante` | a |
| Contabilidad | `0022_ct_inv_roles_de_inventario` | a |
| Inventarios | `0031_ct_inv_historia_de_descartes` | a |
| Inventarios | `0032_ct_inv_repartos_por_salida`, `0033_ct_inv_movimiento_y_soporte_del_ajuste` y `0034_ct_inv_destinos_de_movimientos` | b |
| Contabilidad | `0025_ct_inv_configuracion_permanente` y `0026_ct_inv_aviso_del_hecho` (detalle en §CT-INV-b.3) | b |

Son los siguientes números libres en `06cc88c0`. CT-ORI va en paralelo: quien una después renumera.

### CT-INV.4 Roles nuevos

| Rol | Llave | Auxiliar | Rubros admitidos | Si falta el enlace |
|---|---|---|---|---|
| `inventario` | Tipo de inventario | sí | `inventarios` | `falta_enlace` |
| `costo_de_ventas` | Tipo de inventario | no | `costo_de_ventas` | `falta_enlace` |
| `puente_compras_de_inventario` | — | sí | Activo (C-2) | `falta_enlace` |
| `entradas_sin_compra` | Causa, **obligatoria** | no | — | `donacion_recibida` → `otros_ingresos`; `otra` y `compra_sin_factura` → P; `existencia_inicial` → CV(t); `aporte` y `produccion_propia` → `falta_enlace` |
| `consumo_sin_concepto` | — | no | Resultados | `falta_enlace` |
| `retiros_del_propietario` | — | no | Nunca de resultados | `falta_enlace` |
| `donaciones_y_muestras` | `donacion`, `muestra` | no | Resultados | `falta_enlace` |
| `faltantes_de_inventario` | `con_soporte`, `sin_soporte` | no | Resultados | `sin_soporte` sin llave propia → `perdidas_no_deducibles`; `con_soporte` → el general |
| `deterioro_de_inventarios` | — | no | Resultados | `falta_enlace` |
| `estimacion_de_deterioro_de_inventarios` | — | sí | `inventarios` (contra-activo) | `falta_enlace` |

- Todos son del módulo `inventarios`; P también de `libro-de-compras`. Se suma `inventarios` a los módulos de `perdidas_no_deducibles`,
  `otros_ingresos`, `gasto_por_concepto` y `construcciones_en_curso`, para que la pantalla de enlaces los ofrezca.
- `DefinicionDeRol` gana `soloRubros: readonly RubroDeCuenta[] | null` y `llaveObligatoria: boolean`; los valida
  `Enlace.exigirCoherente` con `EnlaceInvalido`. Rige también al importar enlaces desde Excel. La API devuelve ambos para que
  la pantalla filtre las cuentas.
- `LineaPlanificada` gana `soloLlavePropia?: boolean` y `ResolutorDeEnlaces.cuentaDe`, la opción que no cae al general. Orden: llave
  propia → general (si se permite) → `alternativa` → `falta_enlace`.
- Un tipo vacío o desconocido **nunca** usa el general: `HechoIncompleto` y el hecho queda `con_error` (decisión 12).

### CT-INV.5 Eventos y contratos

El dinero va en centavos enteros. Todos se publican dentro de la transacción de la operación, como hoy.

**Libro de compras**

| Evento | Versión | Cambios |
|---|---|---|
| `documento_registrado` | 3 | Cada línea suma `lineaId`, `esInventario` y `enPuenteDeInventario` |
| `marca_de_inventario_cambiada` (nuevo) | 1 | `empresaId`, `documentoId`, `lineaId`, `conceptoId`, `esNotaDeCredito`, `haciaElPuente`, `costoCentavos`, `fecha` (la del cambio), `documentoAfectadoId` (nota sobre una factura del libro; CT-FI). Solo si cambia `en_puente_de_inventario` |

**Inventarios.** `RenglonDeEvento` suma `lineaEnPuente: boolean | null` y `conceptoDeGastoId: string | null` (el de la línea del libro).

| Evento | Versión | Cambios | Paso |
|---|---|---|---|
| `entrada_registrada`, `devolucion_a_proveedor` | 2 | Los dos campos por renglón. La devolución suma `residuoCentavos` por renglón (lo que va a CV) | a |
| `salida_registrada`, `salida_especial` | 2 | Tipo tomado del movimiento | a |
| `ajuste_aprobado` | 2 | `conSoporte` por renglón; `destinoOriginal` suma `causa` y `conSoporte` de la salida corregida | a |
| `documento_anulado` | 2 | Suma `fecha` (la del documento), `moduloDeOrigen` y `destino` | a |
| `deterioro_registrado`, `_revertido`, `_anulado` | 2 | Suman `tipoDeInventario` | a |
| `salida_por_venta` (nuevo) | 1 | `DatosComunes`, `moduloDeOrigen`, `origenDocumentoId` | a |
| `devolucion_de_venta` (nuevo) | 1 | Igual; por renglón `movimientoDeSalidaId`, `documentoDeSalidaId` y `tipoDeInventarioOriginal` | a |
| `devolucion_de_obra` (nuevo) | 1 | `DatosComunes`, `activoFijoId`; por renglón `movimientoDeSalidaId` | a |
| `saldo_inicial_registrado`, `_corregido`, `_eliminado` (nuevos) | 1 | `movimientoId`, `documentoId`, `articuloId`, `tipoDeInventario`, `fecha`, `costoCentavos` | a |
| `costo_ajustado` | 2 | Cada reparto suma `tipoDeInventario`, línea en el puente, concepto y `porSalida[]` | b |
| `costo_recalculado` | 2 | Suma `fecha`; `diferencias` y `repartos` con el desglose de abajo; incluye devoluciones de venta, de obra y a proveedor | b |
| `soporte_de_faltante_completado` (nuevo) | 1 | `ajusteId`, `documentoId`, `movimientoId`, `costoCentavos`, `fecha` | b |

Desglose por salida (`porSalida[]` y `diferencias[]`): `movimientoId`, `documentoId`, `clase`, `fecha`, `tipoDeInventario`, `destino`,
`causa`, `conSoporte`, `conceptoDeGastoId`, `localidadId`, `departamentoId`, `activoFijoId`, `moduloDeOrigen`, `montoCentavos`.

**Mediador**

- `contabilidad.saldos_de_auxiliares`: los datos suman `diasDeAvisoDelPuente?: number`.
- `inventarios.ajustar_costo_de_origen` (paso b): la respuesta suma `porSalida[]`, que CU-CT-b necesita para `ciclo_cerrado`.

`LLAVES_DEL_DOCUMENTO` suma `deterioroId`: su origen no viaja en ninguna de las tres llaves actuales. El saldo inicial ya entra por
`movimientoId`.

### CT-INV.6 Reglas de Contabilidad

Una estrategia por evento en `dominio/hechos/reglas/inventarios-*.ts`. Origen de las partidas: `inventarios.documentos` con el
`documentoId`, salvo donde se dice otra cosa. Las cuentas son las de «Partidas»; aquí va solo lo que un programador no puede deducir.

| Evento | Detalle |
|---|---|
| `documento_registrado` v3 | Línea en el puente: P por `total − iva + ivaNoAcreditable`, en **una** línea; no usa `iva_no_acreditable`. Nota de crédito en el puente: abona P **aunque el ejercicio de la factura esté cerrado**, como el activo fijo. Lo demás, igual que hoy |
| `marca_de_inventario_cambiada` | Origen: el documento de compra, así anular la compra deshace todo. Partida `accesoria`. Hacia el puente: Debe P; Haber, gasto del concepto con `segunElOrigen` (A/B/C). Desde el puente: Debe gasto del concepto, Haber P, sin A/B/C (ese gasto nunca se había reconocido). En una nota de crédito, al revés. La partida va con la mayor entre `fecha` y el inicio de la empresa, y la factura que corrige una nota se compara como en CT-FI, A6 |
| `entrada_registrada`, `causa = 'compra'` | Haber P por los renglones con `lineaEnPuente`; por los demás, su gasto con `segunElOrigen` hacia la compra. Las listas `ejercicioAnterior` y `recogidoPorLaApertura` llevan **todo** el Haber, también las líneas de P, porque `ResolutorDelOrigen` lo reemplaza entero |
| `entrada_registrada`, otras causas | `entradas_sin_compra` con la causa y su alternativa de §CT-INV.4 |
| `devolucion_a_proveedor` | Debe P, o el gasto del concepto si la línea de la nota no está en el puente (C-3). `residuoCentavos` a CV(t) |
| `salida_registrada` | `otro_modulo` con concepto: su gasto. Sin concepto: `sin_partida` si el módulo está en `MODULOS_QUE_ASIENTAN_SU_SALIDA` (hoy, `cultivos`); si no, `con_error: salida_sin_regla_del_modulo`. Gasto y obra llevan `localidadId` y `departamentoId` |
| `ajuste_aprobado` | Una partida con todos sus renglones. `error_de_registro`: la cuenta del destino original, con `segunElOrigen` hacia el documento corregido (`ejercicioAnterior`: `otros_ingresos`) |
| `salida_por_venta`, `devolucion_de_venta` | Plan `en_espera` con la partida completa y el código `regla_de_venta_pendiente`. Activar la regla es cambiar ese plan por `partida` |
| `devolucion_de_obra` | I(t) contra `construcciones_en_curso` |
| `saldo_inicial_*` | Origen `inventarios.saldos_iniciales` con el `movimientoId`. Registrar: I(t) contra `entradas_sin_compra` (`existencia_inicial`). Corregir: `correccion`. Eliminar: `cancelacion`. Lo anterior al inicio contable lo recoge la apertura (`planDesdeElInicio`, sin cambios) |
| `deterioro_*` | Origen `inventarios.deterioros`. Anular: `cancelacion` |
| `documento_anulado` v2 | `cancelar` con `sinVeto: true`; sin partida que deshacer, `sin_partida` |
| `traslado_registrado`, `metodo_cambiado`, `mes_cerrado`, `mes_reabierto` | Sin regla: no son hechos contables |
| `costo_ajustado` v2 (b) | Partida principal con origen en el propio documento: I(t) por lo absorbido y la contrapartida por el total. Lo salido va al destino de cada salida |
| `costo_recalculado` v2 (b) | Una partida por documento de salida afectado, `accesoria`, con origen en **ese** documento y su fecha: así, anular la salida también deshace sus diferencias. Las de un reparto llevan el origen del documento del reparto |
| `soporte_de_faltante_completado` (b) | Debe `con_soporte`, Haber `sin_soporte`; `accesoria` y `soloSiCambiaDeCuenta` |

**`ReglaQueDejaAlOrigen` no envuelve** `salida_por_venta`, `devolucion_de_venta`, `documento_anulado` ni `costo_recalculado`. En el
recálculo, la regla salta los renglones cuyo `moduloDeOrigen` asienta lo suyo (Cultivos). La salida para Ganadería, que lleva concepto, la
asienta Inventarios completa: alta, recálculo y anulación.

**Fecha y ejercicio en CT-INV-b.** La partida usa la fecha de la salida; con el mes cerrado, el primer día abierto. Si eso la
pasa a otro ejercicio, va a la cuenta de resultados del año en curso y el cierre avisa que el gasto puede ser de otro período fiscal. Con un
renglón vendido y la regla de venta inactiva, **todo** el evento queda `en_espera`. Si la obra ya se puso en uso, `con_error:
obra_en_uso`; si sigue en construcción, Activos fijos debe recibir también la diferencia (`activos-fijos.recibir_costo_de_inventario`):
confirmar al empezar CT-INV-b que admite un segundo costo por documento.

**Cambios al motor de hechos (CT-INV-a):**

1. `PlanDeHecho` suma `{ tipo: 'partidas'; partidas: PartidaPlanificada[] }` y `{ tipo: 'en_espera'; codigo; detalle; partida }`.
2. `planDesdeElInicio` se aplica a cada partida. Una `en_espera` anterior al inicio queda `anterior_al_inicio`.
3. Con `partidas`, el hecho queda `contabilizado` si quedó al menos una; todas van en el mismo `aislar`.
4. `BuscadorDeAltaPendiente` y `ResolutorDelOrigen.esAltaDe` cuentan como alta la partida de un `en_espera` y descartan las `accesoria`.
5. Con un alta en espera, su anulación queda `AltaPorContabilizar` (visible) y se resuelve sola al activar la regla.

### CT-INV.7 Saldos, apertura y cierre

Inventarios responde, desde `composicion/contabilidad.ts`:

- **`contabilidad.llaves_de_enlace`:** los 7 tipos para `inventario` y `costo_de_ventas`; las causas para `entradas_sin_compra` y
  `donaciones_y_muestras`; `con_soporte` y `sin_soporte`. Para los demás roles, `null`.
- **`contabilidad.saldos_de_auxiliares`** a la fecha, tanto en `apertura` como en `cuadratura`:

| Rol | Saldo |
|---|---|
| `inventario` por tipo | Σ `costo_total` de los movimientos vigentes con `fecha ≤ corte`, por `tipo_de_inventario`, incluido el tránsito |
| `puente_compras_de_inventario` | Líneas en el puente de documentos vigentes con fecha de efecto ≤ corte: costo menos lo aplicado con fecha ≤ corte; las notas de crédito, en negativo |
| `estimacion_de_deterioro_de_inventarios` | Deterioros menos reversiones vigentes, en negativo |

- Se leen `movimientos` y las líneas del libro **sin unir `inventarios.documentos`**, que lleva alcance por bodega: un usuario con una sola
  bodega vería un saldo recortado y una diferencia falsa.
- Sin `inventarios.costos.ver`, la respuesta lleva `montosReservados: true`.
- `pendientes`: cuántas compras llevan sin recibir más de `diasDeAvisoDelPuente` y desde cuándo; y los movimientos sin tipo, si los hubiera.

| Hallazgo | Nivel |
|---|---|
| I(t) distinto del kardex por tipo; P acreedor o distinto de lo pendiente de recibir | `pide_motivo` (cuadratura que ya existe) |
| Ventas y ajustes en espera | `pide_motivo` (hechos `con_error` que ya existen) |
| Compras sin recibir por más de los días configurados | aviso |
| Diferencia de costo de un ejercicio cerrado llevada al año en curso (b) | aviso |

**Empresa que ya tenía existencias y Contabilidad antes de este paso:** el kardex tiene valor y I(t) está en cero. La cuadratura lo
muestra y el contador lo regulariza una vez con una partida manual. No se hace automática porque cambiaría resultados de meses
ya revisados. Hoy no hay clientes en ese caso.

### CT-INV.8 Tipo de inventario de un artículo

`exigirCambioPermitido` rechaza el cambio de `tipo_de_inventario` con `TipoDeInventarioFijo` (`tipo_de_inventario_fijo`, 409) si
Contabilidad está activa y `saldos_de_articulos.cantidad <> 0`, que ya incluye el tránsito. `ActualizarArticulo` toma antes el candado
del artículo (`almacen.bloquear`), para que no entre un movimiento entre la revisión y el cambio. Mensaje: «No se puede cambiar el
tipo de inventario porque el artículo tiene existencias y su valor ya está en la contabilidad con el tipo actual.»

### CT-INV.9 Módulos apagados

| Apagado | Qué pasa |
|---|---|
| Inventarios | La línea marcada va al gasto de su concepto; P y I(t) no se usan ni se piden sus enlaces |
| Inventarios, después de usarlo | Las líneas en el puente quedan ahí y el módulo no responde saldos: P con saldo sale en el cierre (hoy no sale: lo agrega §CT-INV-b.10). Se corrige con partida manual o encendiendo el módulo |
| Contabilidad | Los eventos se registran igual y se procesan al activarla (CT-P16); el tipo se puede cambiar |
| Ventas | No hay `salida_por_venta`; lo demás funciona completo |
| Cultivos o Ganadería | Solo desaparecen sus salidas |
| Libro de compras | Recepciones no hay; entradas manuales, salidas y ajustes funcionan |

### CT-INV.10 Permisos, auditoría, configuración y Excel

- **Permisos:** ninguno nuevo en a. En b, completar el soporte de un faltante ya aprobado usa `inventarios.ajustes.aprobar`. En c, la
  reclasificación del tipo tendrá el suyo.
- **Auditoría:** el cambio de marca ya audita `corregir`; su `anterior` suma `enPuenteDeInventario`. Completar el soporte audita
  `corregir` en `inventarios.ajustes` con la línea como estaba. Anular y descartar, como hoy. Nada borra auditoría.
- **Excel:** los enlaces (administración) importan y exportan con los roles nuevos. Operación no cambia. Los reportes de Contabilidad ya
  exportan e imprimen lo que se asiente.

| Clave | Nivel | Por omisión | Auditada | Paso |
|---|---|---|---|---|
| `contabilidad.inventarios.dias_de_aviso_del_puente` (entero, 1 a 365) | empresa | `30` | no | a |
| `contabilidad.inventarios.ajuste_de_lo_salido` (`segun_destino`, `costo_de_ventas`) | empresa | `segun_destino` | sí | b |
| `contabilidad.inventarios.ajuste_de_lo_producido` (`variacion`, `cuenta_del_destino`): a dónde va la diferencia de costo de lo producido que otro módulo ya sacó. Su descripción agrega: «Si quiere ver el costo completo de lo que consumió el otro módulo, elija la cuenta con que lo sacó.» | empresa | `variacion` | sí | CU-CT-c |
| `contabilidad.inventarios.sistema` (`permanente`, `periodico`) | empresa | `permanente` | sí | c |

`ajuste_de_lo_salido` se lee al procesar cada evento y entra en `ContextoDeReglas`. Para que rija hacia adelante, un reproceso de un
hecho anterior al cambio debe usar el valor vigente cuando ocurrió: el evento `costo_*` v2 lo lleva congelado en `ajusteDeLoSalido`,
que Inventarios pide a Contabilidad con la pregunta nueva `contabilidad.politica_de_inventarios`. Sin respuesta (Contabilidad
apagada) va `null` y se usa el valor vigente al procesar.

### CT-INV.11 Pasos (un commit cada uno, con sus pruebas)

**CT-INV-a**

1. Contabilidad: roles, `soloRubros`, `llaveObligatoria`, `soloLlavePropia` y migración `0022`.
2. Contabilidad: planes `partidas` y `en_espera`, marca `accesoria`, `deterioroId` en las llaves.
3. Libro de compras: `en_puente_de_inventario` (`0045`), evento v3 y `marca_de_inventario_cambiada`; en el mismo commit, su regla en
   Contabilidad (v2 y v3), porque la regla actual rechaza la 3.
4. Inventarios: `tipo_de_inventario` en movimientos (`0029`) y el bloqueo del tipo.
5. Inventarios: `con_soporte` (`0030`) y los eventos versión 2 y nuevos.
6. Contabilidad: reglas de recepción, devolución a proveedor, entradas y saldo inicial.
7. Contabilidad: reglas de salidas, obra, ajustes, deterioro y anulación.
8. Contabilidad: venta y su devolución en espera.
9. Inventarios: llaves y saldos; Contabilidad: clave de días, apertura y cierre.
10. Pruebas de API con PostgreSQL de punta a punta.

**CT-INV-ac (frontend):** roles nuevos en Enlaces con cuentas filtradas por rubro, error del tipo en la ficha del artículo, «con
soporte» / «sin soporte» en el ajuste y la clave de días.

**CT-INV-b:** los once pasos de §CT-INV-b.14.

**CT-INV-c** se diseña aparte cuando un cliente lo pida.

Entre a y b, los costos adicionales, rebajas y recálculos siguen en la versión 1, no dejan hecho y solo se ven como diferencia de la
cuadratura. Por eso **a y b deben estar los dos en `main` antes del primer cliente** con Inventarios y Contabilidad.

### CT-INV.12 Pruebas

Las diez de la respuesta, más estas:

1. Reprocesar con eventos v1 y v2 mezclados: los v1 quedan `sin_partida`.
2. Compra v2 a gasto, recibida después de este paso: Haber gasto; en otro ejercicio, `otros_ingresos`; recogida por la apertura,
   `apertura_por_regularizar`. El puente queda en 0.
3. Recepción con unas líneas en el puente y otras no.
4. Anular la compra después de quitar y volver a poner la marca: no queda ningún saldo.
5. Vender y anular con la regla en espera; al activarla, ninguna partida vigente.
6. Salida para Ganadería y su anulación: el gasto queda en 0.
7. Salida de otro módulo sin concepto ni regla: `con_error`.
8. `sin_soporte` con y sin llave propia, con enlace general puesto: nunca va al general.
9. `entradas_sin_compra` sin llave y `inventario` a una cuenta de otro rubro: rechazados, también por Excel.
10. Cambio de tipo con existencia solo en tránsito: 409; a la vez que una recepción: gana uno.
11. Saldos pedidos por un usuario con una sola bodega: iguales a los del contador.
12. Pequeño contribuyente: P recibe el IVA completo y la recepción lo cancela.
13. (b) Σ de `repartos_por_salida` = `a_resultados` en promedio y PEPS, con redondeo; anular una salida deshace sus diferencias.

### CT-INV.13 Preguntas

Van a `contador-guatemala`; lo que sea de producto pasa luego al `representante-del-usuario`. La recomendación es la que ya usa el diseño.

| N.º | Pregunta | Recomendación | Frena |
|---|---|---|---|
| C-1 | Devolución de venta de un artículo que cambió de tipo con existencia cero: ¿I con el tipo nuevo y CV con el original? | Sí: con el original, I del tipo viejo quedaría con un saldo que ninguna salida cancela. Si no se acepta, el movimiento de devolución copia el tipo de su salida (mismas tablas) | Paso 4 |
| C-2 | ¿En qué rubro se presenta P (mercadería facturada sin recibir)? | `inventarios`, admitiendo también `otros_activos` | Paso 1 |
| C-3 | Devolución cuya nota de crédito se registró sin la marca (rebajó gasto u `otros_ingresos`): ¿Debe gasto del concepto? | Sí, y avisar en Inventarios al aplicar la nota | Paso 6 |
| C-4 | Compra a gasto en un ejercicio anterior y recibida en este: ¿Haber `otros_ingresos`? | Sí, igual que la regla A/B/C de Cultivos | Paso 6 |
| C-5 | Existencia inicial con Contabilidad ya en marcha y sin enlace: ¿CV(t) por omisión? | Sí: nunca ingreso (§24.8-D de Ventas) | Paso 6 |
| C-6 | `aporte`, `produccion_propia` y `compra_sin_factura` (ya anotada en «Pendientes») | La de la decisión 3 | Paso 6 |
| C-7 | Rubros admitidos en `retiros_del_propietario` | Patrimonio y partes relacionadas; nunca resultados | Paso 1 |
| C-8 | Parte de un ajuste de costo que toca mercadería ya devuelta al proveedor | CV(t), como el residuo de la devolución | CT-INV-b |

### CT-INV-a: hecho (2026-12-22, servidor)

**Qué quedó.** Los diez roles con sus rubros y llaves; planes de varias partidas y en espera; puente de compras de inventario
(Libro `0045`, evento 3 y cambio de marca); tipo de inventario en el movimiento y fijo con existencias (Inventarios `0029`); soporte
del faltante (Inventarios `0030`); eventos versión 2 y nuevos; reglas de recepción, devoluciones, entradas, saldos iniciales,
salidas, obra, ajustes, deterioro, anulaciones y venta en espera; llaves y saldos para la apertura y la cuadratura; clave
`contabilidad.inventarios.dias_de_aviso_del_puente` (Contabilidad `0022` es la de los roles).

**Decisiones al programar** (cambian o precisan el diseño):

1. El saldo de `inventario` que informa Inventarios es el saldo en valor del último movimiento de cada artículo a la fecha (el del
   kardex), agrupado por el tipo de ese movimiento, y no Σ `costo_total`: así incluye el residuo que sale de la existencia en una
   devolución (VC-1).
2. El origen de las partidas de saldos iniciales es `inventarios.saldos-iniciales` (con guion, como el recurso), no `saldos_iniciales`.
3. Un ajuste con errores de registro de varios documentos va en una partida por documento corregido, porque el ejercicio de cada
   uno decide su Haber.
4. `marca_de_inventario_cambiada` lleva además `ivaNoAcreditableCentavos`, para abonar las mismas cuentas que cargó la compra.
5. Una salida ordenada por Cultivos queda `sin_partida` aunque lleve concepto: Cultivos la asienta.
6. `tipo_de_inventario_fijo` responde 409.

**Pendiente.**

- El cotejo con los textos oficiales y el faltante que se cobra al responsable de la bodega (`contador-guatemala` y
  `abogado-laboral-guatemala`).
- **CT-INV-b**, completo. Mientras falte, los costos adicionales, rebajas y recálculos no dejan partida y solo se ven como diferencia
  de la cuadratura. a y b deben estar en `main` antes del primer cliente con Inventarios y Contabilidad. Al empezarlo, confirmar que
  Activos fijos admite un segundo costo por documento.
- **CT-INV-ac** (pantallas), incluido que el cliente use `soloRubros` y `llaveObligatoria` de la API de enlaces.
- La regla de venta y su devolución, con VCJ-12. CT-INV-c, cuando un cliente lo pida.
- Pruebas de la respuesta que esperan la venta (1 a 4 y parte de la 6).

### CT-INV-a: respuesta del representante a los hallazgos de la revisión (2026-12-22)

**Respuesta del representante del usuario (2026-12-22).** El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya. Corrige dos cosas que eran del representante o del diseño: la cuenta por omisión de la existencia inicial (decisión 2 de «CT-INV: respuesta del representante» y §CT-INV.4) y la fila «Error de registro» de la tabla de Partidas.

**La validación de `contador-guatemala` que pedía el diseño queda cumplida** con su dictamen del 2026-12-22 (C-1 a C-8). Se quitan los avisos de «falta validar» del inicio de CT-INV y de «CT-INV-a: hecho».

#### Resumen de los dictámenes

- **`contador-guatemala`: correcto con ajustes.**
  - Valida C-1, C-2, C-4 y C-8. Ajusta C-3, C-6 y C-7.
  - No acepta costo de ventas por omisión en C-5: si la empresa ya tenía ese inventario en libros, duplica el activo y crea utilidad ficticia.
  - Confirma los hallazgos del retiro del dueño y del IVA no acreditable.
  - Encontró que `apertura_por_regularizar` no está declarado para Inventarios.
- **`arquitecto-de-datos`: correcto con ajustes.**
  - El aviso de compras sin recibir necesita dos fechas.
  - El puente a una fecha pasada sale mal si la línea se descartó después del corte.
  - El evento de recepción debe traer el IVA no acreditable.
  - Devolver la marca debe comparar el ejercicio en que se quitó, no el de la compra.
  - Las partidas accesorias no deben contar para el ejercicio del origen.
- **`representante-del-usuario` (primera respuesta).** Coincide en lo demás. En C-5 había aceptado costo de ventas; se corrige aquí.

#### Preguntas C-1 a C-8

| N.º | Decisión (predeterminado) | Configurable por empresa |
|---|---|---|
| C-1 | Sí: I con el tipo nuevo y CV con el original | Las cuentas por tipo. La regla es fija |
| C-2 | `inventarios`; se admite `otros_activos` | La cuenta, entre esos dos rubros |
| C-3 | Con ajuste: la devolución carga lo que la nota abonó (decisión 1) | Las cuentas y el aviso |
| C-4 | Sí: compra a gasto de un ejercicio anterior, `otros_ingresos`; recogida por la apertura, `apertura_por_regularizar`; pendiente, espera. Incluye la parte de IVA no acreditable | Las cuentas. La regla A/B/C es fija |
| C-5 | **Cambia:** `existencia_inicial` sin enlace propio va a `apertura_por_regularizar`, no a CV(t) (decisión 2) | El enlace de la causa |
| C-6 | Sí, con rubros limitados por causa (decisión 3) | El enlace por causa, dentro de sus rubros |
| C-7 | Sí, con una lista más corta (decisión 4). Sin enlace, `falta_enlace` | La cuenta, dentro de esos rubros |
| C-8 | Sí: CV(t), como el residuo de la devolución. Es de CT-INV-b | La cuenta |

#### Decisiones

1. **Nota de crédito sin la marca (C-3).**

   | Situación de la nota | Debe de la devolución |
   |---|---|
   | Mismo ejercicio que la devolución | Las cuentas que abonó: gasto del concepto (u `otros_ingresos`, si fue ahí) y, aparte, `iva_no_acreditable` |
   | De un ejercicio anterior | Gasto del concepto. El cierre avisa que puede ser de otro período. *Desde CT-INV-d (2026-12-25) va entero a `ajustes_de_ejercicios_anteriores`* |
   | Recogida por la apertura o `sin_partida` | `apertura_por_regularizar` |
   | Pendiente o con error | Espera a la nota |

   - `ResolutorDelOrigen` debe poder reemplazar también el Debe. Se hace en este paso; el aviso del cierre va en CT-INV-b.
   - **Aviso en Inventarios, en este paso (servidor; pantalla en CT-INV-ac).** Sale al aplicar la nota, con Contabilidad activa, si su línea no está en el puente y la de la factura que corrige sí, o si no se conoce la factura. No bloquea. Si las dos fueron a gasto no se avisa, porque las cuentas ya cuadran.
   - Texto: «Esta nota de crédito rebajó el gasto, no el inventario. Puede guardar la devolución; si es de mercadería, avise a su contador para que revise la cuenta».
   - Clave `inventarios.recepciones.avisar_nota_sin_marca`: booleana, niveles cuenta y empresa, `true` por omisión. El contador la prefería fija; se deja configurable porque qué se avisa es elección de cada empresa.
   - La rebaja de costo de CT-INV-b usa la misma cuenta y el mismo aviso.

2. **Existencia inicial con Contabilidad en marcha (C-5).**
   - Por omisión, `apertura_por_regularizar`. El cierre pide motivo mientras tenga saldo y el contador la reclasifica.
   - La empresa puede enlazar su cuenta de Compras, Costo de ventas, Inventario anterior u otra. **Nunca una de ingresos**, también al importar enlaces desde Excel.
   - Sigue vigente lo de §24.8-D de Ventas y cobros: el destino final no es un ingreso. No toca VU-P7.
   - Ayuda en pantalla: «Si esta mercadería la aportó el dueño, regístrela como aporte».

3. **Entradas sin compra (C-6), con rubros por causa. En este paso.** Se validan por causa en `Enlace.exigirCoherente`, también desde Excel, y la API los devuelve para filtrar las cuentas.

   | Causa | Sin enlace propio | Rubros admitidos |
   |---|---|---|
   | `aporte` | `falta_enlace` | Capital, aportes para futuras capitalizaciones, cuentas por pagar a partes relacionadas. Nunca resultados |
   | `produccion_propia` | `falta_enlace` | Costo de producción, gastos, inventarios o activos biológicos. Nunca ingresos |
   | `compra_sin_factura` | P, hasta que lo cancele la salida de caja (VCJ-12) | Los de P |
   | `donacion_recibida` | `otros_ingresos` | Resultados |
   | `existencia_inicial` | `apertura_por_regularizar` | Todos menos ingresos |
   | `otra` | P | Sin límite |

   `falta_enlace` no detiene al bodeguero: la entrada se guarda y el contador enlaza después.

4. **Retiros del propietario (C-7).**
   - Se admiten `capital`, `resultados_acumulados`, `aportes_para_futuras_capitalizaciones` y cuentas por cobrar o por pagar a partes relacionadas.
   - Se quitan `resultado_del_ejercicio`, `reservas` y `superavit_por_revaluacion`.
   - Ayuda en pantalla: empresa individual, cuenta de capital o retiros; sociedad, cuenta por cobrar al socio, según su contador.
   - Una cuenta por cada socio, cuando un cliente la pida.

5. **Error de registro (precisa la tabla de Partidas).**
   - `otros_ingresos` reemplaza solo las líneas cuyo destino original fue de **resultados**. Las de balance conservan su cuenta en cualquier ejercicio.
   - Un retiro del dueño vuelve a `retiros_del_propietario`.
   - Se decide línea por línea y por el tipo de la cuenta, no solo por el rol: un concepto de gasto puede estar enlazado a una cuenta de balance.
   - Lo que recogió la apertura sigue en `apertura_por_regularizar`.
   - **Fijo:** el retiro nunca fue gasto (decisión 12), y corregirlo no puede crear utilidad ni ISR.

6. **Marca de inventario e IVA no acreditable.** Principio fijo: se abona exactamente lo que se cargó.
   - Quitar la marca deja la línea igual que una compra que nunca se marcó. Quitarla y devolverla deja en cero **cada** cuenta. Vale igual en la nota de crédito.
   - En una nota de crédito sobre factura de un ejercicio cerrado, quitar o poner la marca usa `otros_ingresos`, como al registrar la nota.
   - `RenglonDeEvento` suma `ivaNoAcreditableCentavos`, calculado por Inventarios (0 si la línea está en el puente o no viene del libro). Lo usan la recepción y la devolución a proveedor que no están en el puente. Se completa la versión 2, sin subir a la 3.
   - En recepciones parciales se reparte por acumulado, para que la suma cierre al centavo.
   - Al devolver la marca, si antes se había quitado, el origen que se compara es ese último cambio y no la compra.
   - Las partidas accesorias no cuentan en `ResolutorDelOrigen.ejercicioDelOrigen`.

7. **Compras sin recibir y puente a una fecha.**
   - Se avisa de la compra emitida hace más de N días que, a la fecha de la pregunta, tiene algo pendiente. Recibida completa, no sale aunque haya llegado tarde; recibida en parte, sale por lo que falta. El puerto recibe `{ alCorte, emitidasHasta }`.
   - N es `contabilidad.inventarios.dias_de_aviso_del_puente` (empresa, 1 a 365, `30` por omisión). Solo aviso.
   - `inventarios.descartes_de_lineas` suma `fecha`, `estaba_en_el_puente` y `fecha_de_devolucion`, con el índice `(linea_de_documento_id, fecha)`, en una migración aditiva después de la `0030`. Así un descarte posterior al corte no crea una diferencia falsa en el cierre. La migración prevista para CT-INV-b se renumera.

8. **Rol `apertura_por_regularizar`.** Se declara también para `inventarios` y `libro-de-compras`, para que la pantalla de Enlaces lo ofrezca aunque no estén Cuentas por pagar ni Cultivos.

9. **Anular un movimiento después de cambiar el tipo del artículo (agregado de C-1).** Va en CT-INV-b, antes del primer cliente.
   - Con Contabilidad activa, se rechaza la anulación que mueva existencia de un tipo distinto del actual. Si la existencia está en cero, el mensaje pide regresar antes el tipo.
   - `arquitecto-de-datos` debe resolver antes dos casos: el artículo que ya tiene existencia del tipo nuevo, donde el tipo no se puede regresar, y la anulación que ordena otro módulo, como una venta, que no debe quedar a medias.

10. **Recuperación de costos de años anteriores.** `otros_ingresos` gana la llave opcional `recuperacion_de_costos`; sin enlace propio usa la cuenta general. Va en CT-INV-b. Sirve para que el contador la vea aparte de donaciones y sobrantes, sobre todo en el régimen sobre ingresos. El sistema no decide si paga ISR.

11. **Venta en espera.** Se confirma D-4: visible en el cierre con `pide_motivo`, y su anulación nunca queda `sin_partida` en silencio.

#### Pruebas

En este paso:
- **Motor de hechos:** venta en espera visible en el cierre; su anulación queda `AltaPorContabilizar`; varias partidas, todo o nada, con un documento que espera a su origen; anular la compra después de quitar y devolver la marca, sin saldo.
- **Con PostgreSQL, condición para unir:** saldos pedidos por un usuario con una sola bodega; cambio de tipo con existencia en tránsito y a la vez que una recepción; compra vieja ya recibida (sin aviso) y otra pendiente (con aviso); puente al corte con un descarte posterior.
- **IVA no acreditable:** ida y vuelta con Q1,000 más Q120, en compra y en nota de crédito, con cada cuenta en cero; dos recepciones parciales con un IVA que no divide exacto; quitar y devolver la marca en un ejercicio posterior; dos líneas de una compra recogida por la apertura, con una sola reclasificada.
- **Retiro del dueño** corregido en el ejercicio siguiente: `otros_ingresos` en cero.
- **Nota de crédito sin marca:** los cuatro casos de la decisión 1, y el aviso activo y apagado.
- **Enlaces:** `aporte` a ingresos y `existencia_inicial` a ingresos, rechazados, también por Excel.
- **Por API:** devolución a proveedor con nota y residuo; saldo inicial registrado, corregido y eliminado; deterioro y su anulación; salida a obra y su devolución; error de registro; salida para Ganadería y su anulación; línea marcada con Inventarios apagado.

Siguen esperando la regla de venta las que ya estaban anotadas así.

#### Qué frena

| Antes de unir CT-INV-a | En CT-INV-b, antes del primer cliente |
|---|---|
| Decisiones 1 a 8 y sus pruebas, salvo el aviso del cierre de la decisión 1 | Decisiones 9 y 10, C-8 y el aviso del cierre por la nota de un ejercicio anterior |

Las pantallas, ayudas y claves nuevas van en CT-INV-ac.

#### Por qué

- Se sigue al especialista, que trae argumentos contables y legales. Los dictámenes no se contradicen en lo contable; en C-5 el representante acepta el del contador.
- C-5 aplica la respuesta del dueño P-2 = a (2026-11-29): `apertura_por_regularizar` cuando la contrapartida depende de una causa que solo conoce el contador.
- Es conservador con el impuesto: no se crean ingresos ni gastos que no existieron.
- Se corrige antes de unir para no rehacer partidas después.
- Aviso donde el riesgo es bajo (nota sin marca, compra sin recibir) y bloqueo donde se rompe un control (rubros, tipo del artículo).
- Las cuentas quedan por empresa, sin suponer rubro ni régimen.
- No se escala: no hay gasto, nada irreversible ni cambio de una decisión del dueño.

#### Pendientes que no frenan

- `contador-guatemala`: cotejar con el texto oficial vigente los artículos citados de la LAT y de la Ley del IVA, el art. 14 del AG 213-2013 y los párrafos de la NIIF para las Pymes (secciones 2 y 10, citadas de memoria). Mientras tanto no se citan en pantalla.
- `contador-guatemala`: el faltante `sin_soporte` corregido al año siguiente, que recupera una pérdida no deducida. Mientras responde, sigue en `otros_ingresos`.
- `contador-guatemala` y `abogado-laboral-guatemala`: el faltante que se cobra al responsable de la bodega.
- Al hacer VCJ-3 y VCJ-12: informar al contador cuánto costo de ventas viene de compras sin documento, porque ese costo no es deducible.

### CT-INV-a: correcciones de la revisión, hechas (2026-12-22, servidor)

Quedaron las decisiones 1 a 8 y sus pruebas (salvo el aviso del cierre de la decisión 1), con la migración de Inventarios
`0031_ct_inv_historia_de_descartes`.

**Decisiones al programar:**

1. El saldo inicial solo lleva partida cuando la Contabilidad arranca antes que la empresa; si arrancan el mismo día, lo recoge la
   apertura.
2. Los descartes anteriores a la `0031` toman su fecha del momento en que se guardaron (hora de Guatemala) y se asume que no
   estaban en el puente.
3. La búsqueda del origen de un hecho quedó aparte, en `BuscadorDelOrigen`.

**Anotado para CT-INV-b:** las partidas accesorias de `costo_recalculado` no llevan el documento en sus llaves, así que
`BuscadorDelOrigen` no las aparta del ejercicio del origen.

**Tercera revisión:** una corrección que cambia de origen (el saldo inicial corregido crea otro movimiento) es el alta de su
origen nuevo. Así, eliminarla o corregirla otra vez espera a que se contabilice (`alta_por_contabilizar`) y al reprocesar no
queda una partida de un saldo que ya no existe. La corrección que conserva el origen (Bancos) no cambia.

### CT-INV-a: respuesta del representante a la segunda revisión (2026-12-22)

**Respuesta del representante del usuario (2026-12-22).** El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya: confirma §CT-INV.7 y precisa la prueba 4 de §CT-INV.12 y el punto 5 de «Cambios al motor de hechos» (§CT-INV.6).

**La confirmación de `contador-guatemala` queda cumplida** con su dictamen del 2026-12-22.

#### Resumen de los dictámenes

- **`contador-guatemala`: correcto con ajustes.** El diseño contable no cambia; el código se aparta de él.
  - Cada compra entra al puente una sola vez, por la apertura o por su partida.
  - Una compra anulada no recibe partidas accesorias, y su anulación espera a que se contabilice el alta.
  - Un auxiliar en cero dice «aquí no debe haber saldo»: también se compara.
  - Si el control calla, el mismo costo puede deducirse dos veces.
- **`representante-del-usuario` (dictamen previo): coincide.** Agrega que la guarda mira si el documento está anulado, no si le falta partida.

#### Decisiones

1. **Fecha del saldo del puente (hallazgos 1 y 5, que son el mismo).**
   - Se corta por la **fecha de efecto**: la mayor entre la emisión y la fecha de inicio de la **empresa** (no la de la contabilidad). Vale para la apertura y la cuadratura, y para las notas de crédito, en negativo.
   - Es el mismo criterio de la partida y de Cuentas por pagar.
   - El aviso de compras sin recibir sigue por **fecha de emisión**, porque mide cuánto lleva facturada la mercadería.
   - Ayuda de la carga inicial, en CT-INV-ac: «Si una factura anterior al inicio se va a registrar en el libro de compras, no la incluya también en los saldos iniciales».

2. **Compra anulada con hechos sin contabilizar (hallazgo 2).** Principio fijo: la compra anulada y sus cambios de marca suman cero en **cada** cuenta, sin importar el orden en que se procesen.

   | Situación al anular la compra | Qué pasa |
   |---|---|
   | Compra contabilizada, marca `con_error` | La anulación deshace la compra. Al reprocesar, la marca queda `sin_partida` |
   | Compra `con_error`, marca contabilizada | La anulación queda `alta_por_contabilizar` y no deshace nada a medias. Cuando la compra se contabiliza, deshace la compra y la marca |
   | Las dos `con_error` | Al resolver: se asienta la compra, la marca queda `sin_partida` y la anulación deshace la compra |
   | Compra recogida por la apertura, marca `con_error` | La marca queda `sin_partida`. El saldo de la apertura sigue el tratamiento de CT-ORI-h (no existía todavía; ver la respuesta de CT-ORI-d, decisión 3) para anular un documento anterior al inicio |
   | Compra **viva** recogida por la apertura | No cambia: su marca hacia el puente va a `apertura_por_regularizar` |

   - La guarda mira si el documento está **anulado** (su anulación existe, en cualquier estado del hecho), no si le falta partida vigente. Se aplica solo a partidas `accesoria`: el alta de la compra sí se asienta, para que la anulación la deshaga.
   - El hecho `sin_partida` muestra el motivo «La compra ya está anulada». Puede ir en `error_detalle`, dejando `error_codigo` en nulo: la restricción de la tabla lo admite y no hace falta migración. No pide motivo en el cierre.
   - Al buscar el alta pendiente se siguen descartando las accesorias: una marca `con_error` no debe detener la anulación.
   - La espera con partidas ya deshechas se aplica a las **anulaciones**. Las correcciones de los demás módulos quedan como hoy; se corren las pruebas de hechos de Bancos, Cuentas por pagar, Activos fijos y Cultivos.

3. **Todo o nada de varias partidas (hallazgo 3).** Se mantiene lo pedido y se prueba de verdad: si un ajuste corrige varios documentos y uno espera a su origen, no se asienta ninguna partida. No se usa una venta como ejemplo, porque no se corrige con `error_de_registro`.

4. **Auxiliar en cero contra mayor con saldo (hallazgo 4).**
   - En la **cuadratura**, Inventarios informa siempre el puente, la estimación de deterioro y los siete tipos de `inventario`, aun en cero, como ya hace Activos fijos. Si el mayor tiene saldo, sale el hallazgo con `pide_motivo`.
   - En la **apertura** los ceros no generan líneas.
   - Un rol sin cuenta enlazada y en cero no genera hallazgo: la empresa que no usa un tipo no recibe avisos por él.
   - Varios tipos en una misma cuenta se suman antes de comparar.
   - No detiene al bodeguero ni impide cerrar: el contador escribe el motivo.
   - Es lo esperado, y no se oculta: las entradas `compra_sin_factura` muestran el puente acreedor hasta que VCJ-12 asiente la salida de caja, y los recálculos muestran diferencia hasta CT-INV-b.

5. **Inventarios apagado después de usarlo (agregado del representante; va en CT-INV-b, antes del primer cliente).** §CT-INV.9 dice que el puente con saldo sale en el cierre. Según la lectura del código, con el módulo apagado nadie informa esa cuenta y no se compara. `arquitecto-de-datos` debe confirmarlo y proponer cómo cumplir lo que dice el diseño, revisando también el puente de activos. No frena CT-INV-a.

#### Configurable y fijo

| Configurable por empresa | Predeterminado |
|---|---|
| Cuentas del puente, de la estimación, de cada tipo de inventario y del gasto por concepto | Por enlace |
| `contabilidad.inventarios.dias_de_aviso_del_puente` (1 a 365) | `30` |

**Fijo, por control contable y no por elección de la empresa:** la fecha del corte, que una compra anulada no deje saldo, que se compare aun en cero y el nivel `pide_motivo`. No se crean claves, roles ni cuentas nuevas.

#### Pruebas, condición para unir CT-INV-a

- **Puente, con PostgreSQL:**
  - factura anterior al inicio, sin recibir, con la apertura armada: el puente queda una sola vez y llega a cero al recibir;
  - lo mismo con una nota de crédito;
  - contabilidad que inicia meses después que la empresa;
  - el aviso de compras sin recibir sigue contando desde la emisión.
- **Compra anulada:**
  - las situaciones de la tabla de la decisión 2, en los dos sentidos de la marca, con IVA no acreditable, en compra y en nota de crédito, revisando **cada** cuenta en cero;
  - hacia el puente, una primera marca espera a la compra pendiente; por eso el caso «compra pendiente y marca contabilizada» se prueba en ese sentido quitando y devolviendo la marca;
  - la compra viva recogida por la apertura sigue en `apertura_por_regularizar`.
- **Varias partidas, de preferencia con PostgreSQL:**
  - un ajuste con dos orígenes corregibles, uno contabilizado y otro pendiente: da `origen_por_contabilizar` y no queda ninguna partida;
  - con los dos contabilizados, quedan ambas;
  - la prueba actual, que usa una venta, se reemplaza.
- **Cuadratura:**
  - por API, entrada con causa `otra` sin compras pendientes: hallazgo en la cuenta del puente;
  - kardex en cero con saldo en el mayor: hallazgo en su tipo;
  - tipo sin enlace y en cero: sin hallazgo;
  - la prueba unitaria «sin ceros» se separa en apertura (sin ceros) y cuadratura (con ceros).

#### Qué frena

| Antes de unir CT-INV-a | En CT-INV-ac | En CT-INV-b, antes del primer cliente |
|---|---|---|
| Decisiones 1 a 4 y sus pruebas | Ayuda de la carga inicial (decisión 1) y motivo visible de la marca `sin_partida` (decisión 2) | Decisión 5 |

#### Por qué

- Se sigue al especialista, y los dictámenes no se contradicen.
- Evita duplicar activos y gastos, y no toca partidas hechas ni meses cerrados.
- La decisión 3 de CT-INV mandó la causa `otra` al puente porque «el puente acreedor lo delata»: el cierre tiene que mostrarlo.
- Pide motivo sin bloquear el trabajo diario.
- No supone rubro ni régimen fiscal.
- No se escala: no hay gasto, nada irreversible ni cambio de una decisión del dueño.

#### Pendiente que no frena

- `contador-guatemala`: cotejar con el texto oficial el art. 368 del Código de Comercio (Decreto 2-70, reformado por el Decreto 40-99), que leyó en un resumen. Mientras tanto no se cita en pantalla.

### CT-INV-a: segunda ronda de correcciones, hechas (2026-12-22, servidor)

Quedaron las decisiones 1 a 4 con sus pruebas. Sin migraciones nuevas. Al traer `main`, la migración de roles de Contabilidad pasó
a la `0022_ct_inv_roles_de_inventario` (la `0020` es de CT-ORI).

**Decisiones al programar:**

1. La guarda de la compra anulada quedó en `BuscadorDeAnulacion`: mira las anulaciones del registro del documento y solo frena
   planes cuyas partidas son todas accesorias.
2. Para saber si la anulación debe esperar, solo cuentan las altas que llegaron antes que ella: volver a registrar lo deshecho no
   la detiene.
3. Que un origen en espera no deje ninguna de las partidas se prueba con PostgreSQL, porque lo que deshace es el punto de guardado.

**Pendiente:** CT-INV-ac (ayuda de la carga inicial y motivo visible de la marca `sin_partida`) y CT-INV-b (decisión 5, Inventarios
apagado después de usarlo), anotados en la tabla de pasos.

### CT-INV-ac: hecho (2026-12-22)

**Qué quedó en pantalla.**

- **Enlaces:** cada fila ofrece solo las cuentas que el servidor admite (`soloRubros`, `cuentasPorLlave` y «no admite ingresos»), la
  tarjeta dice de qué rubros son y, si no hay ninguna, pide crearla en Nomenclatura. `entradas_sin_compra` ya no muestra la fila de
  cuenta general (`llaveObligatoria`). Grupo «Inventarios». Ayudas en el retiro del dueño, en los faltantes («con soporte») y en la
  existencia inicial.
- **Ajuste:** cada faltante dice «Con soporte» o «Sin soporte» (no «deducible») y, con número sin archivo, «Falta el archivo».
- **Artículo:** el rechazo `tipo_de_inventario_fijo` marca el campo «Tipo de inventario».
- **Saldos iniciales de Inventarios:** la ayuda de la carga inicial (con Libro de compras activo) y la de la existencia inicial (con
  Contabilidad activa).
- **Hechos sin partida (reporte):** la marca de una compra ya anulada sale como «No lleva partida», con su motivo.
- **Días de aviso del puente y aviso de la nota sin marca:** sus dos claves salen solas en Configuración (un número y un sí/no, sin
  etiquetas de opciones) y la devolución ya mostraba los avisos del servidor. No hizo falta pantalla nueva.

**Cambios al servidor que pidieron las pantallas** (sin migraciones):

1. `CuentasDeLlave.siFalta`: qué pasa con una llave sin cuenta propia. Lo llevan `donacion_recibida`, `otra`, `compra_sin_factura`,
   `existencia_inicial` y `sin_soporte`; así la pantalla no las cuenta como faltantes ni repite la regla.
2. La línea de un ajuste trae `conSoporte`.
3. `tipo_de_inventario_fijo` señala el campo (`detalles.campo`).
4. El reporte de hechos sin partida incluye los `sin_partida` que tienen motivo, al final de los hechos. Siguen sin pedir motivo en
   el cierre.

**Pendiente.** La prueba en el navegador (CT-QA): filtro de cuentas con la nomenclatura sembrada, celular y modo oscuro. El motivo de
la marca solo se ve en el reporte, no en la ficha de la compra. `sinIngresos` en los roles de faltantes, donaciones, consumo sin
concepto y deterioro sigue pendiente de CT-INV-b; cuando el servidor lo declare, la pantalla necesita recibirlo por rol.

## CT-ORI-b: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para el paso CT-ORI-b (§15), que pidió la decisión 7 de la «Respuesta del representante del usuario
(2026-12-22)» de CT-ORI. Falta que lo valide `contador-guatemala` (preguntas al final). El SQL de las dos migraciones y la selección de
las partidas registradas tarde se probaron en una base temporal con el esquema del día (PostgreSQL 16), ya borrada.

### En breve

- **La apertura de Activos fijos deja de traer solo los saldos iniciales.** Trae el auxiliar completo al día anterior al inicio, con la
  misma función que la cuadratura.
- **No hay tablas ni columnas nuevas.** Tampoco cambian RLS, permisos, privilegios, configuración, Excel ni auditoría permanente.
- **Base de datos, solo en Contabilidad:** un índice único (una sola apertura vigente por módulo) y la función del disparador de CT-ORI,
  que ahora distingue si la apertura incluye Activos fijos. Activos fijos no lleva migración.
- **Nada se cuenta dos veces:** al cancelar la apertura se anulan todas las partidas registradas tarde. Hoy se escapa la que pasó a otro
  mes porque el del inicio ya estaba cerrado.
- **La vista previa** separa «carga inicial» de «movimientos posteriores» con un dato opcional del contrato. No se guarda.

### Lo encontrado en el código

| # | Hallazgo | Consecuencia | Se resuelve en |
|---|---|---|---|
| 1 | `saldosInicialesAl` suma solo `activos_fijos.saldos_iniciales` | Faltan compras, mejoras, obras y depreciación de antes del inicio | Paso 2 |
| 2 | La cuadratura cuenta la depreciación de **todo el mes** de la fecha, aunque su partida lleva el último día | A mitad de mes no cuadra. Copiar ese criterio a la apertura contaría dos veces el mes de un inicio que no es día 1: en la apertura y en su partida de fin de mes | Paso 1 |
| 3 | `registradasTarde` busca partidas con fecha **igual** al inicio | Si el mes del inicio estaba cerrado, la partida tardía quedó en el mes siguiente. Al reabrir los meses y rearmar la apertura, sigue viva y se cuenta dos veces | Paso 3 |
| 4 | Una partida tardía ya reversada se anula sin su reversa | La reversa queda sola en el mayor | Paso 3 |
| 5 | Nada en la base impide dos aperturas vigentes del mismo módulo | Hoy solo lo evita el candado de la aplicación | Paso 4 |

### Opciones y elección

| Tema | Opción elegida | Descartadas |
|---|---|---|
| De dónde sale el saldo | La función de la cuadratura, con la fecha del corte | Una consulta propia: las dos reglas se separarían con el tiempo. Una tabla con la foto de la apertura: repite lo que ya guardan las líneas de la partida |
| Cómo no contar dos veces | Anular **todas** las tardías al cancelar; la apertura nueva las recoge. Es el mecanismo de CT-6 | Que la apertura reste las partidas vigentes: tendría que entender las partidas de cada módulo, y el auxiliar ya no igualaría a la apertura |
| La separación de la vista previa | Dato opcional por línea en el contrato | Dos preguntas al mediador: podrían dar cifras de momentos distintos. Guardarla: es informativa y se puede recalcular |

### Regla del corte (un solo criterio)

Para una fecha de corte `F`:

| Dato | Cuenta si |
|---|---|
| Costo de compra o manual | El día en que se capitalizó (hora de Guatemala) es `<= F`, y no se anuló o se anuló después de `F` |
| Costo de una mejora | La fecha de la mejora es `<= F`, con la misma regla de anulación |
| Otros costos (saldo inicial, inventario) | `costos.fecha <= F` |
| División: existencia del activo nuevo, costo y acumulada, cedidos y recibidos | Está **vigente** y `divisiones.fecha <= F`. El `periodo` no interviene |
| Cuota de depreciación contable | Está vigente y el **último día de su mes** es `<= F` |
| Activo dado de baja | No cuenta si `fecha_de_baja <= F` |
| Cuenta del costo | `activo_fijo` de su clase si `fecha_de_inicio_de_uso <= F`; si no, `construcciones_en_curso` |
| Registro | Solo `tipo_de_registro = 'activo'`: ni bienes de control ni de terceros |

Todo esto ya es así en la cuadratura, menos la fila de la cuota y la de la división. Ese cambio la alinea también con el disparador de CT-ORI, que protege solo
los meses que **terminaron** antes del inicio: lo que protege es lo que la apertura incluye.

| Inicio | Corte | Última depreciación en la apertura | Depreciación de marzo |
|---|---|---|---|
| 2026-03-01 | 2026-02-28 | Febrero | Partida propia del 31 de marzo |
| 2026-03-16 | 2026-03-15 | Febrero | Partida propia del 31 de marzo |

### Activos fijos (sin migración)

**Paso 1. El corte, para la cuadratura y la apertura.**

- `CorteDeReporte` (`puertos/consultas-de-reportes.ts`) gana `cuotasHasta?: string` (`aaaa-mm-01`): el último mes cuya depreciación cuenta.
  Sin él, vale `periodo`, y los demás reportes no cambian, salvo en las divisiones (abajo).
- `acumuladasAlCorte` (`activos-de-reporte.drizzle.ts`) usa `sumarMeses(corte.cuotasHasta ?? corte.periodo, 1)`. Las divisiones cuentan por su `fecha` hasta
  `corte.ultimoDia`, igual que su costo; con el `periodo`, el origen perdería costo que nadie recibe. Vale para la apertura, la
  cuadratura y los reportes al corte, que sí cambian en las divisiones. El cierre mensual sigue por `periodo`.
- Una función pura nueva, `corteContable(fecha)` (`casos-uso/contabilidad/corte-contable.ts`), con pruebas:
  - `periodo` = el mes de la fecha;
  - `ultimoDia` = la fecha;
  - `cuotasHasta` = el mes anterior al mes de **(fecha + 1 día)**. Con 28 de febrero da febrero; con 15 de marzo, febrero.
- `lineasAlCorte(fecha)` arma su corte con ella. El cierre mensual pregunta siempre el último día del mes, así que sus cifras no cambian.

**Paso 2. La respuesta a la apertura** (`ResponderAContabilidadDeActivosFijos.saldos`).

- Las líneas salen de `lineasAlCorte(fecha)`, igual que en la cuadratura.
- Cada línea lleva además `cargaInicialCentavos`: lo que se cargó como saldo inicial en ese rol y clase, con el mismo signo. Los movimientos
  posteriores son la resta; no se calculan aparte, así que siempre suman.
- Se omite la línea con total **y** carga inicial en cero. La que tiene total cero y carga distinta de cero se envía (una obra cargada que
  ya se terminó).
- `saldosInicialesAl` pasa a `cargaInicialAl(fecha)`: suma lo **cargado**, sin descontar lo que pasó después. Así coincide con los totales
  de la carga inicial.

```sql
-- una fila por activo en la subconsulta, como hoy (AF-SALDOS), y se agrupa afuera
SELECT si.activo_id,
       (a.fecha_de_inicio_de_uso IS NULL OR a.fecha_de_inicio_de_uso > si.fecha_de_corte) AS en_construccion,
       si.costo, si.depreciacion_acumulada_contable
  FROM activos_fijos.saldos_iniciales si JOIN activos_fijos.activos a ON a.id = si.activo_id
 WHERE a.tipo_de_registro = 'activo' AND si.fecha_de_corte <= $1;
```

- Una baja, una venta o una obra terminada salen como movimiento posterior, en negativo si restan.
- Se borran `hayMovimientosDespuesDeLaCarga` y `AVISO_DE_MOVIMIENTOS`: el aviso «solo trae los saldos iniciales» deja de ser cierto.

**Avisos que quedan** (`pendientes`; salen en la vista previa y en la revisión del cierre de la carga; no bloquean):

| Cuándo | Texto |
|---|---|
| `depreciacionPendienteDelMes(último día de cuotasHasta)`, y `mesDeLaCargaInicial()` es nulo o anterior a `cuotasHasta` | «La depreciación de mm/aaaa no está cerrada. Ciérrela en Activos fijos antes de armar la apertura. Si la cierra después, quedará como gasto con la fecha de inicio de la contabilidad; si es de un año anterior, pida al contador que la reclasifique.» |
| Hay activos en uso o dados de baja hasta el corte cuyo costo se capitalizó después (consulta de abajo) | «Hay N activos en uso o dados de baja antes del inicio cuyo costo se capitalizó después. Ese costo no está en la apertura y puede quedar en construcciones en curso: pida al contador que lo revise y lo reclasifique.» |
| El inicio no es día 1 y algún activo tiene depreciación contable en ese mes (cerrado o por calcular) | «La contabilidad empieza a mitad de mes. La depreciación de mm/aaaa completa se registrará al fin de ese mes; no la incluya en su partida de apertura.» |
| Hay bajas vigentes (no de bienes de control) entre el día 1 del mes del inicio y el día anterior al inicio, con cuota contable del mes mayor que cero | «Hay N activos dados de baja en el mes del inicio, antes de él, con depreciación de ese mes por Q …. Al cerrar el mes, pida al contador que revise esa depreciación: el activo no está en la apertura.» |

La condición del mes de la carga evita un aviso falso en el caso a: ahí la depreciación de antes ya viene en el saldo inicial.

El segundo aviso cubre lo que el criterio del corte no puede resolver. El costo se asienta el día en que se capitaliza y el uso o la baja, en
la fecha que escribe el usuario. Si ambos se registran antes de armar la apertura, el uso queda `anterior_al_inicio`, sin partida, y el costo
llega después a «construcciones en curso».

```sql
SELECT count(DISTINCT a.id)
  FROM activos_fijos.activos a JOIN activos_fijos.costos k ON k.activo_id = a.id
 WHERE a.tipo_de_registro = 'activo' AND k.estado = 'vigente'
   AND k.origen IN ('linea_de_compra', 'manual') AND k.mejora_id IS NULL
   AND (k.creado_en AT TIME ZONE 'America/Guatemala')::date > $1
   AND (a.fecha_de_baja <= $1
        OR (a.fecha_de_inicio_de_uso <= $1
            AND (EXISTS (SELECT 1 FROM activos_fijos.tramos t
                          WHERE t.activo_id = a.id AND t.libro = 'contable' AND t.causa = 'inicio_de_uso'
                            AND t.creado_en > k.creado_en)
                 OR NOT EXISTS (SELECT 1 FROM activos_fijos.tramos t WHERE t.activo_id = a.id))));
```

El `EXISTS` deja fuera el costo que se sumó a un activo ya en uso: ese va directo a su clase y cuadra. El `NOT EXISTS` cubre los terrenos,
que no llevan tramos. Bastan los índices actuales (`costos_activo_estado_idx`, `tramos_activo_libro_idx`).

### Contrato (`core/contratos/contabilidad.contratos.ts`)

`LineaDeSaldoDeAuxiliar` gana un campo opcional. Los demás módulos no cambian.

```ts
/**
 * De `montoCentavos`, lo que vino de la carga inicial (mismo signo); el resto son movimientos posteriores. Solo en la
 * apertura y solo si el módulo lo separa: es para mostrar, nunca cambia la partida.
 */
cargaInicialCentavos?: number;
```

### Contabilidad: cancelar las registradas tarde (paso 3)

`ConsultasDeAperturaDrizzle.registradasTarde(fechaDeInicio)` cambia de criterio. Una partida es **tardía** si:

- es `automatica`, está `contabilizada` y no es reversa;
- `partidas.fecha_del_hecho` = la fecha de inicio. El generador la guarda así aunque la fecha contable haya pasado a otro mes;
- la fecha real de su hecho (`hechos.fecha_del_hecho`) es anterior al inicio, y el hecho está `contabilizado`.

Se agregan las **reversas** de una tardía cuyo propio hecho también es anterior al inicio. Van primero, como en `RegenerarPeriodo`.

```sql
WITH tardias AS (
  SELECT p.id FROM contabilidad.partidas p
    JOIN contabilidad.hechos h ON h.empresa_id = p.empresa_id AND h.evento_id = p.hecho_evento_id
   WHERE p.tipo = 'automatica' AND p.estado = 'contabilizada' AND p.reversa_de_id IS NULL
     AND p.fecha_del_hecho = $1 AND h.fecha_del_hecho < $1 AND h.estado = 'contabilizado')
SELECT p.id FROM contabilidad.partidas p
  JOIN contabilidad.hechos h ON h.empresa_id = p.empresa_id AND h.evento_id = p.hecho_evento_id
 WHERE p.estado = 'contabilizada' AND h.fecha_del_hecho < $1 AND h.estado = 'contabilizado'
   AND (p.id IN (SELECT id FROM tardias) OR p.reversa_de_id IN (SELECT id FROM tardias))
 ORDER BY (p.reversa_de_id IS NULL), p.numero;
```

| Caso | Qué pasa |
|---|---|
| Cierre de febrero registrado tarde, con partida en el inicio | Se anula; la apertura nueva lo incluye |
| El mismo, con la partida movida a abril porque marzo estaba cerrado | Se anula (hoy no) |
| Tardía con su reversa, las dos de hechos anteriores al inicio | Se anulan las dos (hoy, solo la original) |
| Tardía con reversa de un hecho **posterior** al inicio | Como hoy: se anula la original y la reversa sigue, porque deshace algo que la apertura trae |
| Partida con fecha propia posterior, de un hecho con varias partidas | No se toca |

- `CancelarAperturas` no cambia: anula en el orden que recibe, deja `anular` en la auditoría con su motivo y marca el hecho
  `anterior_al_inicio`. Un mes cerrado sigue vetando: hay que reabrir los meses, del último hacia atrás.
- **Sin índice nuevo.** Solo corre al reabrir la carga o cambiar el inicio, sobre las partidas de una empresa.
- `AperturasEnMemoria` (dobles) sigue la misma regla.
- **No hace falta otra defensa al armar:** solo se arma sin apertura previa o después de cancelar, con el candado de contabilizar tomado.

### Contabilidad: migraciones (paso 4)

**`0023_ct_ori_b_apertura_unica`** (generada, desde `partidas.tablas.ts`):

```ts
uniqueIndex('partidas_apertura_de_modulo_unica')
  .on(t.empresaId, t.origenModulo)
  .where(sql`${t.tipo} = 'apertura' and ${t.origenModulo} is not null and ${t.estado} <> 'anulada'`),
```

Las aperturas del contador no llevan `origen_modulo` y quedan fuera. Cancelar y rearmar en una misma transacción funciona, porque la
anulación se escribe antes.

**`0024_ct_ori_b_mes_incluido_en_la_apertura`** (`--custom`): `CREATE OR REPLACE FUNCTION contabilidad.proteger_mes_de_la_apertura()`. Se copia
completa de la `0020`, con tres cambios:

```sql
-- 1. En DECLARE:
  codigo text := 'mes_en_la_apertura';

-- 2. Después del bloque que busca la partida vigente del cierre, y antes del error:
  IF EXISTS (
    SELECT 1 FROM contabilidad.partidas a
     WHERE a.empresa_id = NEW.empresa_id AND a.tipo = 'apertura' AND a.origen_modulo = 'activos-fijos'
       AND a.estado = 'contabilizada'
  ) THEN
    codigo := 'mes_incluido_en_la_apertura';
  END IF;

-- 3. El error:
  RAISE EXCEPTION '%', codigo
    USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(NEW.periodo, 'MM/YYYY');
```

- Lo que se bloquea no cambia; solo el mensaje. El disparador no se vuelve a crear, y `CREATE OR REPLACE` conserva el dueño y el `revoke`.
- La `0020` no se edita: ya está en `main`.
- Si otra rama entra antes (CT-INV-b va en paralelo), se renumeran con un `when` mayor que el último del `_journal.json`.

**Mensajes** (`errores-de-origen-protegido.ts` y §9.3):

| Código | Cuándo | Mensaje |
|---|---|---|
| `mes_incluido_en_la_apertura` (nuevo) | Hay apertura vigente de Activos fijos | «La apertura de la contabilidad ya incluye la depreciación de mm/aaaa, por eso el mes no se puede reabrir. Para corregirla, con el módulo Contabilidad activo, reabra la carga inicial, corrija el mes en Activos fijos y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, pida al contador una partida de ajuste en el período abierto.» |
| `mes_en_la_apertura` | No la hay: Activos fijos estaba apagado al armarla, o no tenía saldos | El actual, sin cambios |

### Contabilidad: vista previa (paso 5)

`AperturaDeModuloDto` gana `desglose`. Lo demás no cambia: ni `lineas`, ni la puente, ni la partida.

```ts
/** Lo de la carga inicial y lo de después, por cuenta. `null` si el módulo no lo separa o no hubo movimientos posteriores. */
desglose: Array<{
  rol: string;
  llave: string | null;
  etiqueta: string;
  /** Texto con signo: positivo = deudor. */
  cargaInicial: string;
  movimientosPosteriores: string;
  total: string;
}> | null;
```

- Se arma en el dominio (`dominio/apertura.ts`) con las líneas que traen `cargaInicialCentavos`, **antes** de descartar los totales en cero.
- Sale también la fila con total cero y carga distinta de cero. No sale la que tiene las tres cifras en cero.
- `movimientosPosteriores = total − cargaInicial`, en centavos enteros.
- Un módulo cuyas líneas suman todas cero no arma partida, pero su desglose sí se ve: `aperturaDeModulo` no debe devolver `null` si hay
  desglose. Armar y el resumen de la revisión ya filtran por `lineas.length > 0`.
- La revisión del cierre de la carga no lo muestra.
- Permiso: el mismo de hoy, `contabilidad.inicio.ver`.

### Cliente (paso 6)

Solo `PanelDeAperturas.vue`, un componente nuevo `DesgloseDeApertura.vue` y el tipo en `servicios/inicio.api.ts`.

- Con `desglose`, el módulo muestra una tabla en lugar de la lista: **Cuenta**, **Carga inicial**, **Movimientos posteriores** y **Total a la
  apertura**. En el teléfono, cada cuenta es un bloque con las tres cifras.
- Cada cifra lleva «Debe» o «Haber» según el signo y el monto sin signo, con `formatearMonto`. En cero, solo el monto.
- Texto bajo el nombre del módulo: «La apertura lleva el total: lo que cargó como saldo inicial más lo que registró después, hasta el
  {fecha de corte}».
- Sin `desglose`, la lista de hoy. `sinSaldos` debe contar como «con saldos» a un módulo con desglose. Los avisos llegan del servidor.
- Los textos no mencionan rubro ni régimen.

### Con módulos apagados

| Módulo apagado | Qué pasa |
|---|---|
| Activos fijos | No responde y no hay apertura suya: el contador lleva sus activos en su partida. Los meses ya cerrados siguen protegidos, con el mensaje general |
| Inventarios, Ventas o Cultivos | Sin efecto: el auxiliar sale solo de tablas de Activos fijos |
| Contabilidad | No se pregunta nada. Los disparadores siguen protegiendo |

Activos fijos depende de Libro de compras. Las consultas leen tablas, no preguntan por el mediador.

### RLS, privilegios, permisos, Excel y auditoría

- **RLS:** todas las tablas leídas llevan `politicaPorEmpresa()`. Las consultas corren en la unidad de trabajo de quien pregunta y ven solo la
  empresa activa. No hay función `security definer` nueva.
- **Privilegios:** no hay tablas nuevas que clasificar en `privilegios-restringidos.ts`.
- **Permisos y configuración:** ninguno nuevo. El criterio del corte es fijo: si se pudiera elegir, mayor y auxiliar no cuadrarían.
- **Excel:** no cambia. La partida del contador sigue en `/contabilidad/inicio/apertura`.
- **Auditoría:** cada partida anulada deja `anular` en `contabilidad.partidas`, que ya es permanente.

### Datos existentes

- No hay clientes, y en la base de desarrollo no hay inicios ni aperturas (revisado el 2026-12-22).
- Una apertura armada **antes** de este paso no se corrige sola: hay que reabrir la carga y cerrarla de nuevo. Mientras tanto, el mensaje
  `mes_incluido_en_la_apertura` podría afirmar algo falso. Por eso el paso va antes del primer cliente.
- Antes de instalar en una base con datos, esta consulta debe dar cero filas; si da alguna, la `0023` falla y la resuelve el contador:

```sql
SELECT empresa_id, origen_modulo, count(*) FROM contabilidad.partidas
 WHERE tipo = 'apertura' AND origen_modulo IS NOT NULL AND estado <> 'anulada'
 GROUP BY 1, 2 HAVING count(*) > 1;
```

### Pasos (un commit cada uno)

1. **Activos fijos, corte:** `cuotasHasta`, `corteContable` y su uso en la cuadratura. Pruebas 1 y 2.
2. **Activos fijos, apertura:** contrato, `cargaInicialAl`, la respuesta, los avisos y sus pruebas. Pruebas 3 a 10.
3. **Contabilidad, tardías:** `registradasTarde` y su doble. Pruebas 11 a 14.
4. **Contabilidad, base:** migraciones `0023` y `0024`, y los mensajes. Pruebas 15 a 17.
5. **Contabilidad, vista previa:** `desglose`. Prueba 18.
6. **Cliente** (`programador-frontend`). Prueba 19.
7. **Documentos:** esta sección como hecha, §3.6, §9.3, la fila CT-ORI-b en los dos diseños, `diseno-activos-fijos.md` y la bitácora.

### Pruebas (con PostgreSQL y por la API, salvo donde se indica)

«Cuadra» quiere decir que `VerCuadraturas`, con corte en el **día del inicio**, no da diferencias en las cuentas de Activos fijos, y que se
comprobaron también los montos esperados. Con «cero contra cero» no basta.

Los costos cuentan por `creado_en`: la prueba lo mueve a una fecha anterior al inicio con `comoPropietario`.

1. (Unitaria) `corteContable`: último día de febrero, año bisiesto, día 15, 31 de diciembre y 1 de enero.
2. Cuadratura a mitad de un mes ya cerrado en Activos fijos: no cuenta su cuota; el último día, sí. Los reportes de Activos fijos no cambian.
3. Meses cerrados antes del inicio: la apertura trae la depreciación acumulada, y cuadra.
4. Activos comprados antes, uno en uso y otro en construcción, y una mejora: cuadra en `activo_fijo` y en `construcciones_en_curso`.
5. Un activo dado de baja antes: no está en la apertura. Uno dado de baja después: sí está, y su partida lo saca. Cuadra en los dos.
6. Un costo anulado después del corte: está en la apertura y su anulación lleva partida. Caso F de la «Respuesta del representante del
   usuario (2026-12-22): CT-ORI-b, divisiones en el corte y pruebas 6 y 8».
7. Inicio a mitad de mes con ese mes cerrado antes de armar: la cuota va solo en su partida. Cuadra ese día y al fin de mes.
8. Un activo dividido antes del corte, y otro dividido en el mes del corte después de esa fecha: el total de la clase no cambia. Casos A a E
   de la misma respuesta.
9. Un bien de control no entra. Otra empresa de la misma cuenta y una de otra cuenta no aportan nada.
10. Caso a, sin movimientos posteriores: la apertura es idéntica a la de hoy, sin desglose y sin avisos.
11. Cierre tardío, reabrir la carga y cerrarla de nuevo: la depreciación está una sola vez, y cuadra.
12. Lo mismo con el mes del inicio cerrado al llegar el cierre tardío: con el mes cerrado, veto; con los meses reabiertos, la partida movida se
    anula, y cuadra.
13. Tardía con su reversa: se anulan las dos, cada una con su auditoría.
14. (Unitaria) Un hecho con varias partidas y una de fecha propia posterior al inicio: esa no se anula.
15. Una segunda apertura vigente del mismo módulo la rechaza la base. Dos aperturas del contador, no.
16. Reabrir un mes que recogió la apertura: `mes_incluido_en_la_apertura` con `mm/aaaa`, con Contabilidad activa y apagada. Sin apertura de
    Activos fijos: `mes_en_la_apertura`. Las pruebas de `contabilidad-origen-protegido.api.prueba.ts` siguen pasando.
17. La función conserva `security definer` y sigue sin `execute` para `public` y `arrancar_app`.
18. El desglose suma: obra cargada y terminada (total cero en construcciones), una baja (negativo) y un módulo que no lo separa (`null`).
19. (Cliente) Signos, fila en cero, módulo sin desglose y módulo con desglose que suma cero.

Los dos avisos llevan prueba de que salen y de que no salen (caso a, y costo sumado a un activo ya en uso).

### Fuera de este paso

Se encontró al revisar y no lo cambia este diseño. La cuadratura mensual muestra las diferencias.

1. **Deshacer después de armar algo que la apertura ya recogió.** Anular una baja o quitar de uso un activo con fecha anterior al inicio y su
   mes sin cerrar en Activos fijos: el hecho queda sin partida y el auxiliar cambia (P-1). También pasa si la puesta en uso se registró tarde y
   se quitó después del inicio con el mes cerrado. **Hecho en CT-ORI-c (2026-12-22):** lo recogido se bloquea y, en la puesta en uso tardía,
   al rearmar la apertura se anula también su reversa.
2. **Puente de compras de activos.** Una factura de antes del inicio que se capitaliza después acredita la puente, que nunca recibió el débito.
   Activos fijos no informa lo pendiente de capitalizar, aunque §3.7 lo preveía (P-2). **Respondida: se hace en CT-ORI-d** (tabla de pasos).
3. **Costos que otro módulo cargó sobre un hecho tardío.** Si Cultivos cargó, con fecha posterior al inicio, la depreciación de un cierre tardío, al
   rearmar la apertura esa partida sigue acreditando el gasto y no `apertura_por_regularizar`. Salida: «Regenerar» el mes del cargo.
4. **Dos usuarios a la vez.** Si alguien registra un hecho anterior al inicio en el mismo instante en que otro arma la apertura, puede quedar
   `anterior_al_inicio` sin que la apertura lo viera, porque se comparan horas (`ocurrido_en` contra `iniciada_en`). Afecta a todos los módulos.
   Salida: rearmar la apertura.

### Por confirmar

**Respondidas (2026-12-22):** C-1, C-2, C-3, P-1 y P-2; ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-b,
hallazgos de la revisión», al final. Lo que sigue son las preguntas como se hicieron.

**`contador-guatemala`** (su validación la pedía la fila del paso):

- **C-1.** Con inicio a mitad de mes, la depreciación de ese mes entero va como gasto en su partida de fin de mes, y la apertura llega hasta
  el mes anterior. Recomendado: sí. La cuota es mensual y partirla no igualaría al auxiliar.
- **C-2.** ¿Son correctos los dos avisos, el mensaje nuevo y la salida que propone?
- **C-3.** Una nota de crédito que rebaja un activo por debajo de su valor en libros carga `depreciacion_acumulada` en el mayor, pero el
  auxiliar no baja su acumulada. La apertura hereda la cifra del auxiliar. Recomendado: que la apertura sea igual al auxiliar y corregir el
  auxiliar en un paso de Activos fijos.

**`representante-del-usuario`** (no frenan este paso):

- **P-1.** ¿Se bloquea deshacer bajas y puestas en uso que recogió la apertura? **a)** Sí, con un disparador como el del mes y la misma salida.
  **b)** Se deja pasar y lo muestra la cuadratura. Recomendada: **a**, en un paso propio antes del primer cliente. Es el criterio de P-2 de
  CT-ORI.
- **P-2.** ¿Activos fijos informa la puente de compras de activos, como ya hace Inventarios con la suya? **a)** Sí, en un paso propio. **b)** El
  contador la escribe en su partida de apertura. Recomendada: **a**.

### CT-ORI-b hecho (2026-12-22, servidor)

Los pasos 1 a 5 de «CT-ORI-b: diseño de datos», como están escritos. Migraciones de Contabilidad `0023_ct_ori_b_apertura_unica` y
`0024_ct_ori_b_mes_incluido_en_la_apertura`. Activos fijos no lleva migración.

**Decisiones de programación**

1. **Saldos iniciales posteriores a la fecha.** La función de la cuadratura contaba la depreciación de un saldo inicial aunque el
   corte de su carga fuera posterior a la fecha preguntada (salía una acumulada sin costo). En el corte contable (`cuotasHasta`)
   ahora solo cuentan los saldos cuyo corte no pasa de la fecha. Los reportes de Activos fijos no cambian.
2. **Aviso de costos posteriores** en singular cuando es un solo activo («Hay 1 activo en uso o dado de baja…»).
3. **La carga inicial de una obra** se decide con el corte de la carga, no con la fecha de la apertura (SQL del diseño).

**Pantalla (paso 6, hecho el 2026-12-22):** `DesgloseDeApertura.vue` dentro de `PanelDeAperturas.vue`: tabla desde `sm` y un
bloque por cuenta en el teléfono; cada cifra con «Debe» o «Haber» y sin signo, el cero solo. `AperturaDeModuloDto` de la vista previa trae `desglose: Array<{ rol, llave, etiqueta,
cargaInicial, movimientosPosteriores, total }> | null`, con el dinero como texto con signo (positivo = deudor). Con desglose puede
venir un módulo con `lineas` vacías (todo quedó en cero): cuenta como «con saldos».

**Hallazgos de la revisión de Opus (2026-12-22, hecho)**

- Los tres textos de C-2 y los dos avisos de C-1 (`avisos-del-mes-del-inicio.ts`). El monto del aviso de bajas sale con
  `montoLegible` («Q 1,000.00»), como los demás mensajes del servidor. «Algún activo se deprecia ese mes» se responde con las
  cuotas del mes si está cerrado y, si no, con el mismo cálculo que hará su cierre.
- La pantalla propone la fecha de un inicio nuevo: «desde la carga», la de la carga inicial (es la única que el servidor admite);
  «posterior», el día 1 del mes en curso o, si no es posterior a la carga, el del mes siguiente. Se puede cambiar.
- Prueba 7 y aviso de la baja, por la API: `contabilidad-apertura-a-mitad-de-mes.api.prueba.ts`. Los cierres hechos antes de
  iniciar la contabilidad llegan al mayor al reprocesar los hechos; la prueba lo hace después de armar la apertura.

**Pendiente**

- **Validación de `contador-guatemala`** (C-1, C-2 y C-3): respondida, correcta con ajustes. **P-1 y P-2**: respondidas (CT-ORI-c y
  CT-ORI-d). Ver la respuesta de abajo.
- El exceso contable de una nota de crédito (C-3): CT-ORI-e.
- Ayuda en pantalla: la partida de la baja del mes del inicio (cuando la confirme `contador-guatemala`) y la de «Partida de ajuste».
  Cotejar los artículos 25 y 27 del Decreto 10-2012, la NIC 16 y la sección 10 de la NIIF para las Pymes.
- Lo de «Fuera de este paso» sigue igual: el costo que Cultivos cargó sobre un cierre tardío (salida: «Regenerar» el mes del
  cargo) y el hecho anterior al inicio registrado mientras se arma la apertura (salida: rearmarla).
- Una apertura armada antes de este paso no se corrige sola: hay que reabrir la carga y cerrarla de nuevo (no hay ninguna en la
  base de desarrollo).
- Sin prueba propia por la API: el bien de control en la apertura (lo cubren la cuadratura y sus pruebas, que usan la misma
  función).

**Divisiones en el corte y pruebas 6 y 8 (2026-12-22, hecho)**

- Una división cuenta en un corte por su `fecha` y solo si está vigente; el costo de una división anulada no cuenta en ninguno.
  Ver la última respuesta del representante, abajo.
- Casos A a D, el de cuadratura y su reporte: `contabilidad-apertura-de-divisiones.api.prueba.ts`; caso E:
  `contabilidad-apertura-de-divisiones-anuladas.api.prueba.ts`; caso F: `contabilidad-apertura-con-costo-anulado.api.prueba.ts`.
- En los casos E y F la anulación se hace con el reloj del servidor de la prueba (`vi.useFakeTimers` solo en esa solicitud), no
  con `comoPropietario`: así la fecha llega también al hecho y a su partida.

### Respuesta del representante del usuario (2026-12-22): CT-ORI-b, hallazgos de la revisión

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya.

**Resumen**

| Pregunta | Decisión | Dónde se hace |
|---|---|---|
| C-1. Inicio a mitad de mes | Sí, como está programado, más dos avisos que no bloquean | CT-ORI-b |
| C-2. Avisos y mensaje | La regla queda igual; se corrigen tres textos | CT-ORI-b |
| C-3. Nota de crédito mayor que el valor en libros | La apertura iguala al auxiliar; se corrigen el auxiliar y la regla del exceso | **CT-ORI-e** (nuevo) |
| P-1. Deshacer lo que recogió la apertura | **a**: se bloquea | **CT-ORI-c** (nuevo) |
| P-2. Puente de compras de activos | **a**: Activos fijos la informa, solo en la apertura | **CT-ORI-d** (nuevo) |
| Prueba 7 | Obligatoria | CT-ORI-b |

**CT-ORI-b se une** cuando estén los tres textos, los dos avisos de C-1 y la prueba 7. No espera a CT-ORI-c, CT-ORI-d ni CT-ORI-e, que son obligatorios antes del primer cliente en producción.

**Dictámenes**

- **`contador-guatemala`: correcto con ajustes.** C-1: sí. C-2: la regla es correcta y los textos se ajustan. C-3: la apertura debe igualar al auxiliar, pero el auxiliar está mal, y la regla del exceso tiene dos errores. P-1 y P-2: recomienda **a**. Con este dictamen queda cumplida la validación que pedía la fila CT-ORI-b.
- **`arquitecto-de-datos`: P-1 y P-2 = a, en pasos propios.** Agregó tres hallazgos: el activo de origen que se borra, la baja del mismo mes del inicio y el IVA no acreditable de la línea de activo fijo.
- **Diferencias entre los dos, resueltas aquí:** si el bloqueo de P-1 exige una apertura vigente de Activos fijos (decisión 4) y si la puente entra en la cuadratura mensual (decisión 5).
- Los dictámenes salen de leer el código; no se ejecutó nada. El contador consultó los arts. 25 y 27 del Decreto 10-2012 en reproducciones no oficiales, y citó de memoria la NIC 16 y la sección 10 de la NIIF para las Pymes. Falta cotejarlos.

**Decisiones**

**1. C-1 = sí. La depreciación del mes del inicio va completa en su partida de fin de mes.** La apertura llega hasta el mes anterior. La cuota es mensual, y partirla solo en el mayor dejaría una diferencia permanente con el auxiliar. El libro fiscal no cambia.

- **Predeterminado:** la pantalla propone el día 1 como fecha de inicio, si todavía no lo hace, y permite cualquier otro día. Una empresa nueva puede empezar a mitad de mes.
- **Dos avisos nuevos**, en la vista previa y en la revisión del cierre de la carga. No bloquean:

| Cuándo sale | Texto |
|---|---|
| El inicio no es día 1 y hay activos que se deprecian ese mes | «La contabilidad empieza a mitad de mes. La depreciación de mm/aaaa completa se registrará al fin de ese mes; no la incluya en su partida de apertura.» |
| Hay bajas vigentes de activos (no bienes de control) entre el día 1 del mes del inicio y el día anterior al inicio, con cuota contable de ese mes mayor que cero | «Hay N activos dados de baja en el mes del inicio, antes de él, con depreciación de ese mes por Q…. Al cerrar el mes, pida al contador que revise esa depreciación: el activo no está en la apertura.» En singular cuando es uno |

- La partida que propone el arquitecto para el segundo caso (Debe `depreciacion_acumulada`, Haber `gasto_de_depreciacion`) se escribe en la ayuda cuando la confirme `contador-guatemala`. El aviso no nombra cuentas, así que esto no frena la unión.

**2. C-2. Las condiciones no cambian. Los textos quedan así:**

| Texto | Queda |
|---|---|
| Depreciación sin cerrar | «La depreciación de mm/aaaa no está cerrada. Ciérrela en Activos fijos antes de armar la apertura. Si la cierra después, quedará como gasto con la fecha de inicio de la contabilidad; si es de un año anterior, pida al contador que la reclasifique.» |
| Costo capitalizado después | «Hay N activos en uso o dados de baja antes del inicio cuyo costo se capitalizó después. Ese costo no está en la apertura y puede quedar en construcciones en curso: pida al contador que lo revise y lo reclasifique.» (se conserva el singular) |
| `mes_incluido_en_la_apertura` | «La apertura de la contabilidad ya incluye la depreciación de mm/aaaa, por eso el mes no se puede reabrir. Para corregirla, con el módulo Contabilidad activo, reabra la carga inicial, corrija el mes en Activos fijos y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, pida al contador una partida de ajuste en el período abierto.» |

- Para la ayuda siguen valiendo las cuentas de «Partida de ajuste» de la respuesta de CT-ORI. Se conserva la advertencia: la partida corrige solo el mayor.
- El efecto fiscal del art. 25 sigue sin mostrarse en pantalla hasta cotejarlo con el texto oficial.

**3. C-3. La apertura es igual al auxiliar y no lleva corrección propia. El auxiliar se corrige en CT-ORI-e.**

- **El exceso contable se mide contra cero, no contra el residual:** `exceso contable = max(acumulada − costo, 0)`, con la acumulada ya rebajada por excesos anteriores. Esto responde la pregunta del arquitecto. Con costo 100, acumulada 50, residual 20 y nota de 40, el valor en libros queda en 10 y no hay ingreso.
- Si el valor en libros queda entre cero y el residual, la cuota es cero y el cierre avisa que se revise el residual. No se cambia solo.
- La acumulada contable del auxiliar baja por el exceso, con la fecha de la nota. Se refleja en la ficha, los reportes, la baja, la venta, la división, la cuadratura y la apertura.
- Anular la nota devuelve también el exceso en el mayor y en el auxiliar. Resuelve el pendiente 8 de «Lo pendiente de este paso».
- El exceso fiscal no cambia y se conservan los dos montos de V-6. Se corrige la redacción de §7.4 y de la columna `exceso_de_nota_de_credito` en `diseno-activos-fijos.md`, que hoy dicen «por debajo del residual».
- `arquitecto-de-datos` define dónde se guarda la rebaja. Su lectura es que basta `tramos.exceso_de_nota_de_credito`, sin tablas nuevas.
- **Predeterminado:** el exceso va a `otros_ingresos`. **Configurable:** la cuenta enlazada. **Fijo:** la fórmula, porque un activo no puede tener valor en libros negativo ni generar un ingreso que no existe.

**4. P-1 = a. No se deshace lo que ya recogió la apertura.** Paso CT-ORI-c.

- **Se bloquea** cuando se cumple todo esto:
  - la fecha de la baja, de la venta o del inicio de uso es anterior al inicio contable; para el alta de origen, el activo ya contaba en el corte;
  - la apertura ya se armó (`iniciada_en`) y el hecho se registró antes de armarla;
  - el hecho no tiene partida propia vigente;
  - es un activo con costo, no un bien de control.
- **No se exige una apertura vigente de Activos fijos.** Si el único activo se dio de baja antes del inicio, no hay saldo ni partida de apertura del módulo, y aun así deshacer la baja descuadra. Es el mismo criterio del mes de la apertura.
- **No se bloquea:**
  - lo registrado después de armar la apertura: tiene partida propia, que se cancela o se reversa como hoy;
  - quitar de uso un activo cuyo costo se capitalizó todo después del corte: la apertura no trae ese costo y puede ser justo la corrección;
  - anular costos, mejoras o divisiones: siguen con sus reglas de hoy.
- **Por cualquier camino:** anular una baja o una venta con sus componentes, quitar de uso, anular un inventario físico que dio bajas y anular el activo desde su módulo de origen (`AnularActivoDeOrigen`, que lo borra). Se bloquea con Contabilidad activa o apagada. No debe impedir el borrado completo de una empresa.
- **Mensajes:**

| Caso | Texto |
|---|---|
| Hay apertura vigente de Activos fijos | «La apertura de la contabilidad ya incluye este movimiento del dd/mm/aaaa, por eso no se puede deshacer. Para corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corrija el activo en Activos fijos y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo corregirlo en el período abierto.» |
| No la hay | «Este movimiento del dd/mm/aaaa es anterior al inicio de la contabilidad y la apertura ya se armó, por eso no se puede deshacer. Consulte al contador cómo corregirlo.» |

- **Con el mes de la apertura ya cerrado (para la ayuda, según el contador):**
  - Baja equivocada: se registra de nuevo el activo con un costo manual, por el valor en libros y la vida que le quedaban. El contador salda la puente contra resultados o `ajustes_de_ejercicios_anteriores`, según el año, y revisa aparte la base fiscal.
  - Puesta en uso equivocada: partida de reclasificación. La cuadratura mostrará la diferencia.
- **Predeterminado:** bloqueado. **Configurable:** nada. **Fijo:** el bloqueo. La ley no lo impone; es control interno, y la alternativa son libros que no igualan al auxiliar, en cualquier rubro o régimen.

**5. P-2 = a. Activos fijos informa en la apertura las compras de activos por capitalizar.** Paso CT-ORI-d.

- **Línea** `puente_compras_de_activos`, «Compras de activos por capitalizar», al día anterior al inicio. Se omite en cero y va toda en «movimientos posteriores».

| Entra | No entra |
|---|---|
| Líneas marcadas como activo fijo de documentos vigentes, con la fecha de efecto de la partida del libro (como Inventarios) | IVA acreditable |
| El costo con el IVA no acreditable; sirve para cualquier régimen | Costos manuales: no nacen de una línea del libro |
| Notas de crédito pendientes de aplicar, en negativo | Líneas descartadas hasta el corte y no devueltas a esa fecha |
| Menos lo capitalizado hasta el corte, con la fecha de asiento del auxiliar | Líneas llevadas a bienes de control hasta el corte: ya son gasto |

- **Cambiado el 2026-12-22:** las líneas descartadas y las llevadas a bienes de control cuentan como estén **al armar** la apertura, no por su fecha, y el aviso al devolver cambia. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones», decisión 1.

- **No se cuenta dos veces.** Una factura anterior al inicio registrada después de armar la apertura entra con su propia partida. Si la apertura se rearma, esa partida se anula y la línea entra en la apertura.
- **Avisos, sin bloquear:**
  - en la vista previa: «Hay N compras de activos sin capitalizar antes del inicio, por Q….»;
  - al devolver a la bandeja una línea descartada antes del corte: su costo no está en la puente y debe revisarlo el contador.
- **IVA no acreditable, en el mismo paso.** Si la empresa enlaza `iva_no_acreditable` a otra cuenta, la compra carga la puente sin ese IVA y, según el arquitecto, la capitalización la acredita con él. La línea de activo fijo llevará una sola línea por el costo completo, en la compra y en la nota, como ya hace Inventarios. `contador-guatemala` lo confirma al validar CT-ORI-d.
- **La cuadratura mensual de la puente sigue diferida.** El contador propone usar el mismo cálculo cada mes; el arquitecto advierte diferencias falsas mientras no se defina la contrapartida de los costos manuales y de los bienes de control. Se toma lo conservador: el cálculo recibe la fecha de corte para poder reutilizarlo, y la cuadratura se agrega cuando el contador defina esas contrapartidas (puntos 1, 2 y 11 de «Lo pendiente de este paso»).
- Con Activos fijos apagado, el contador escribe ese saldo en su partida de apertura. Con el módulo activo no debe repetirlo.
- **Predeterminado:** se informa siempre que Activos fijos esté activo. **Configurable:** la cuenta enlazada, como hoy. **Fijo:** el cálculo; si se pudiera elegir, la puente no llegaría a cero al capitalizar.

**6. Prueba 7: obligatoria antes de unir CT-ORI-b**, por la API y con PostgreSQL. Costo Q60,000.00, 60 meses, sin residual, en uso desde enero, inicio el 16 de marzo, con marzo ya cerrado en Activos fijos antes de armar la apertura:

| Fecha | Depreciación acumulada | Gasto de depreciación |
|---|---|---|
| 16 de marzo (apertura) | Q2,000.00 | Q0.00 |
| 31 de marzo | Q3,000.00 | Q1,000.00 |

- El mayor y el auxiliar coinciden en las dos fechas.
- Se agrega el caso de una baja del 10 de marzo con cuota de ese mes: sale el aviso con su monto. Los dos avisos de C-1 llevan prueba de que salen y de que no salen.

**Configuración:** no se crean claves nuevas. Ya se eligen por empresa la fecha de inicio, las cuentas enlazadas, la vida útil, el residual y `activos-fijos.depreciacion.primer_mes`.

**Filas nuevas de la tabla de pasos (después de CT-ORI-b; también en `diseno-cultivos.md` si se repite ahí):**

| **CT-ORI-c** | **Pendiente; obligatorio antes del primer cliente en producción.** No se deshace una baja, una venta, una puesta en uso ni un alta de origen que recogió la apertura, por cualquier camino y con Contabilidad activa o apagada. Pruebas: cada camino bloqueado con su mensaje (incluye un terreno y un activo anulado desde su módulo de origen), sin que cambie el activo ni queden auditoría o evento; una baja anterior al inicio sin partida de apertura del módulo, también bloqueada; permitido lo registrado tarde, el bien de control y el activo cuyo costo se capitalizó todo después del corte; el borrado completo de una empresa sigue funcionando; la salida completa (reabrir la carga, corregir, cerrar) cuadra. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-b, hallazgos de la revisión», decisión 4 | backend | CT-ORI-b | — |
| **CT-ORI-d** | **Pendiente; obligatorio antes del primer cliente en producción.** Activos fijos informa en la apertura las compras por capitalizar (`puente_compras_de_activos`), y la línea de activo fijo carga la puente por el costo completo en la compra y en la nota. La cuadratura mensual de la puente sigue diferida. Pruebas: factura anterior capitalizada después (la puente termina en cero), capitalizada en parte, nota de crédito pendiente, línea descartada, bien de control, pequeño contribuyente sin crédito fiscal, IVA no acreditable con y sin cuenta propia, factura registrada tarde con la apertura rearmada, y carga sin movimientos posteriores (cero). Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 5 | backend | CT-ORI-b | — |
| **CT-ORI-e** | **Hecho (2026-12-22); pantallas en CT-ORI-ec; obligatorio antes del primer cliente en producción.** Migración de Activos fijos `0016`; Contabilidad sin migración. Decisiones en «CT-ORI-e: diseño de datos (2026-12-22)», «Cómo quedó»; validado por `contador-guatemala`; C-6 respondida (la mejora que suma con fecha anterior a una nota con exceso se rechaza). Exceso contable de una nota de crédito (Activos fijos y Contabilidad): se mide contra cero, rebaja la acumulada contable del auxiliar y se devuelve al anular la nota. Pruebas: el valor en libros nunca es negativo; nota y luego baja (la partida cuadra); nota y luego anulación; nota antes y después del inicio contable; valor en libros entre cero y el residual, sin ingreso. Se corrige la prueba de `tramos-de-cambio.prueba.ts` que espera un exceso contra el residual. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 3 | backend | CT-ORI-b | — |

| **CT-ORI-d** | **Hecho (2026-12-22); validado por `contador-guatemala`, correcto con ajustes, ya programados; obligatorio antes del primer cliente en producción.** Migración de Libro de compras `0046` (índice); Contabilidad y Activos fijos sin migración. Activos fijos informa en la apertura las compras por capitalizar (`puente_compras_de_activos`); la compra y la nota de activo fijo cargan la puente por el costo completo (C-1 como se recomendó); las notas sin marca no entran (su partida va en CT-ORI-g); descartes y bienes de control cuentan como estén al armar; la puente solo admite propiedad, planta y equipo u otros activos; avisos al armar y al devolver una línea descartada antes de armar (también en pantalla). La cuadratura mensual de la puente sigue diferida. Decisiones y pendientes en «CT-ORI-d programado (2026-12-22)» | backend y cliente | CT-ORI-b | — |
| **CT-ORI-e** | **Hecho (2026-12-22), sin pantallas; obligatorio antes del primer cliente en producción.** Migración de Activos fijos `0016`; Contabilidad sin migración. Decisiones en «CT-ORI-e: diseño de datos (2026-12-22)», «Cómo quedó»; validado por `contador-guatemala`; C-6 respondida (la mejora que suma con fecha anterior a una nota con exceso se rechaza); pendiente, antes del primer cliente en producción: el paso 6 (pantalla: línea del exceso, aviso al anular una nota y ayuda de C-1 a C-4 y C-6). Exceso contable de una nota de crédito (Activos fijos y Contabilidad): se mide contra cero, rebaja la acumulada contable del auxiliar y se devuelve al anular la nota. Pruebas: el valor en libros nunca es negativo; nota y luego baja (la partida cuadra); nota y luego anulación; nota antes y después del inicio contable; valor en libros entre cero y el residual, sin ingreso. Se corrige la prueba de `tramos-de-cambio.prueba.ts` que espera un exceso contra el residual. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 3 | backend | CT-ORI-b | — |

**Otros textos por corregir**

- «CT-ORI-b hecho», pendientes: la validación de `contador-guatemala` y las preguntas P-1 y P-2 pasan a respondidas, con enlace a esta respuesta. La prueba 7, los tres textos y los dos avisos figuran como faltantes hasta que existan.
- «Por confirmar»: C-1, C-2, C-3, P-1 y P-2 quedan como respondidas.
- Las tablas de avisos y de mensajes de «CT-ORI-b: diseño de datos» y §9.3 llevan los textos nuevos.
- «Fuera de este paso», puntos 1 y 2: remiten a CT-ORI-c y CT-ORI-d.
- «Lo pendiente de este paso», punto 8: remite a CT-ORI-e.
- Bitácora de `docs/PLAN.md`: los tres pasos nuevos.

**Por qué**

- P-1 sigue el criterio de AF-P15 = a del dueño (no se cambia un origen del que depende otro módulo, con un mensaje que guía) y el de P-2 de CT-ORI. No estorba el trabajo diario: solo afecta hechos anteriores al inicio que ya recogió la apertura.
- P-2 sigue la recomendación de los dos especialistas, lo que ya preveía §3.7 y lo que hace Inventarios. El contador externo no copia a mano un dato que el sistema conoce. Pasa en cualquier empresa: compra maquinaria en diciembre, inicia la contabilidad en enero y capitaliza en febrero.
- En lo contable se sigue al contador y en lo técnico al arquitecto. Donde difieren se toma lo que no deja huecos ni diferencias falsas.
- Donde basta con avisar, se avisa; se bloquea solo donde los libros dejarían de cuadrar.
- V-6, incorporada por el dueño, se conserva: siguen siendo dos montos. Solo se corrige contra qué se mide el contable, como pide el contador.
- No se escala al dueño: no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

### Respuesta del representante del usuario (2026-12-22): CT-ORI-b, divisiones en el corte y pruebas 6 y 8

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya. Corrige una frase del diseño de datos (Paso 1, `divisionesHasta`) y agrega condiciones para unir a la respuesta anterior de CT-ORI-b.

**Resumen**

| Asunto | Decisión | Dónde se hace |
|---|---|---|
| Hallazgo 1 (alto). División con `periodo` posterior al mes de su `fecha` | La división cuenta por su **fecha**, completa | CT-ORI-b |
| Defecto adicional (alto). División anulada después del corte | El costo de una división cuenta **solo si está vigente** | CT-ORI-b |
| Hallazgo 2 (medio). Pruebas 6 y 8 | Obligatorias, por la API, con PostgreSQL y con montos | CT-ORI-b |

**CT-ORI-b se une** cuando, además de lo que pedía la respuesta anterior, estén las dos correcciones y estas pruebas. No lleva migración, permisos, configuración, Excel ni auditoría nuevos.

**Dictámenes**

- **`contador-guatemala`: la regla del corte es correcta con ajustes.** Dividir un grupo es una reclasificación dentro del auxiliar: no puede cambiar el costo ni la acumulada de la clase. Como no lleva partida, un error en la apertura no se corrige solo. Encontró el caso de la división anulada y dio las cifras de prueba. No dejó preguntas. Consultó el art. 368 del Código de Comercio y el párr. 17.27 de la NIIF para las Pymes en reproducciones, no en texto oficial; su dictamen no depende de la redacción exacta. Con él queda cumplida su validación de estos hallazgos.
- **`arquitecto-de-datos`: confirma los dos hallazgos y encontró el mismo defecto adicional.** La columna `divisiones.fecha` ya existe y no hace falta índice. Pide aplicar la regla a todos los cortes y no tocar el cierre mensual.
- Coinciden en todo lo que cambia el código. Los dictámenes salen de leer el código y el diseño; no se ejecutó nada.

**Decisiones**

**1. Una división cuenta en un corte si está vigente y su `fecha` es `<=` el último día del corte.**

- Vale a la vez para la existencia del activo nuevo (`noNacioDespuesDelCorte`), el costo cedido y el recibido, y la acumulada cedida y la recibida (`sumarDivisiones` al corte). Cambiar solo uno de los tres deja otro error.
- El `periodo` solo dice desde qué mes rigen las cuotas nuevas.
- **Alcance:** la apertura, la cuadratura y los reportes al corte de Activos fijos, en los libros contable y fiscal. El registro auxiliar no puede dar otra cifra que la apertura.
- **No cambia:** el cierre mensual (`acumuladasAntesDe(periodo)`), que sigue por `periodo`, ni las cifras de hoy (sin corte).
- **Descartado:** incluir siempre el activo nuevo. Si se dio de baja antes del corte, el origen conservaría la acumulada que cedió.
- **Desviación aceptada:** a mitad de mes, la acumulada separada puede incluir la cuota de ese mes, que aún no tiene partida. El total de la clase no cambia; si el activo separado ya se dio de baja, la diferencia desaparece con la cuota de fin de mes. No se trata aparte.

**2. El costo de una división anulada no cuenta en ningún corte.**

- «Se anuló después de `F`» existe para igualar al mayor cuando la anulación lleva partida. La división y su anulación no llevan ninguna, y al anular se borra el activo nuevo: hoy el origen queda sin un costo que nadie tiene.
- La excepción es solo para `costos.origen = 'division'`. Los demás costos siguen como están.

**3. Pruebas 6 y 8, obligatorias.** Sin residual; las cifras son saldos de la clase. En los casos A a F, el mayor y el auxiliar coinciden en la apertura y al fin de ese mes.

| Caso | Datos | Costo en la apertura | Acumulada en la apertura | Después |
|---|---|---|---|---|
| **A.** `mes_siguiente` | 4 piezas por Q1,200.00, 12 meses, en uso el 5-oct, 2 separadas el 20-oct, inicio 1-nov | Q1,200.00 | Q0.00 | 30-nov: acumulada Q100.00 (Q50.00 cada activo) |
| **B.** División antes del corte, a mitad de mes | 4 piezas por Q1,200.00, 12 meses, `mes_de_inicio`, en uso desde enero, 2 separadas el 10-mar, inicio 16-mar | Q1,200.00 | Q200.00 | 31-mar: Q300.00 |
| **C.** División después del corte, mismo mes | Igual que B, separadas el 20-mar | Q1,200.00 | Q200.00 | 31-mar: Q300.00 |
| **D.** Separado y dado de baja antes del corte | 4 piezas por Q1,200.00, 24 meses, `mes_siguiente`, primera cuota en ene-2026; mejora de Q280.00 el 10-oct; 2 separadas el 20-oct y dadas de baja el 25-oct; inicio 1-nov-2026 | Q740.00 | Q250.00 | 30-nov: Q285.00 |
| **E.** División anulada después del corte | Igual que A, anulada el 5-nov y octubre cerrado después | Q1,200.00 | Q0.00 | 30-nov: Q100.00, en un solo activo |
| **F.** Prueba 6 | Costo manual de Q1,000.00 capitalizado el 10-oct en una obra en construcción, anulado el 8-nov, inicio 1-nov | Q1,000.00 en `construcciones_en_curso` | Q0.00 | 8-nov: la partida de anulación lo abona y la cuenta queda en Q0.00 |

- **F** se prueba en los dos órdenes: anular antes y después de armar la apertura. El resultado es el mismo, y la contrapartida de la anulación es la cuenta que usó la capitalización.
- **D en la cuadratura:** con la contabilidad iniciada antes de esos hechos, costo y acumulada cuadran al 31 de octubre.
- **Reporte al corte de Activos fijos** con los datos de A, al 31 de octubre: aparecen los dos activos y suman Q1,200.00 en cada libro. Con la división anulada en noviembre, aparece uno solo por Q1,200.00.
- Las fechas de creación y de anulación que pone el reloj se mueven con `comoPropietario`, como en las demás pruebas del paso.
- Si alguna cifra no sale, no se ajusta la prueba: se consulta a `contador-guatemala`.

**Predeterminado y configurable**

- **Predeterminado:** la división cuenta por su fecha, completa y solo si está vigente.
- **Configurable por empresa:** nada nuevo. Siguen `activos-fijos.depreciacion.primer_mes`, la fecha de inicio, la vida útil, el residual y las cuentas enlazadas. La regla da el total correcto con cualquier valor.
- **Fijo:** el criterio. La ley no lo detalla; es integridad de los libros, igual para todo rubro y régimen. Si se pudiera elegir, el mayor no igualaría al auxiliar.

**Textos por corregir**

- «Regla del corte»: la fila «Otros costos» queda como «Otros costos (saldo inicial, inventario)», con su regla de hoy, y se agrega esta:

| Dato | Cuenta si |
|---|---|
| División: existencia del activo nuevo, costo y acumulada, cedidos y recibidos | Está **vigente** y `divisiones.fecha <= F`. El `periodo` no interviene |

- La frase «Todo esto ya es así en la cuadratura, menos la fila de la cuota» agrega la fila de la división.
- Paso 1: se reemplaza «`divisionesHasta` sigue siendo `corte.periodo`…» por «las divisiones cuentan por su `fecha` hasta `corte.ultimoDia`, igual que su costo; con el `periodo`, el origen perdería costo que nadie recibe». Donde dice que los demás reportes no cambian, se aclara que sí cambian en las divisiones.
- Prueba 8 de «Pruebas»: remite a los casos A a E. Prueba 6: al caso F.
- «CT-ORI-b hecho», último punto de «Pendiente»: se quita que la cuadratura cubre el costo anulado y el activo dividido, y se citan las pruebas nuevas cuando existan. El bien de control sí puede quedar como cubierto por la cuadratura.
- `diseno-activos-fijos.md`, nota de `acumuladaAl`: el cierre usa `periodo <= mes`; los reportes al corte, la cuadratura y la apertura usan `fecha <= último día`.
- Comentarios de `costoSql`, `noNacioDespuesDelCorte`, `sumarDivisiones` y `acumuladasAlCorte`, con la regla nueva.
- Bitácora de `docs/PLAN.md`.

**Orden (un commit cada uno):** 1) división por fecha, con los casos A a D, el de cuadratura y el del reporte; 2) costo de la división anulada, con el caso E y su reporte; 3) caso F; 4) documentos.

**Por qué**

- Coinciden los dos especialistas, y el diseño ya pedía «un solo criterio» del corte y que no fuera configurable.
- La apertura fija saldos que después nadie recalcula: se prueba con montos, no solo con que cuadre.
- El dueño prefiere no cambiar reportes ya cerrados. Aquí se corrige una cifra equivocada, no se cambia de criterio de negocio, y no hay clientes con reportes emitidos.
- Es un caso común en cualquier empresa: compra un lote de sillas, equipos o herramientas, entrega una parte a otra sede el mismo mes e inicia la contabilidad al mes siguiente.

**Decidida; no se escala.**

## CT-ORI-e: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para el paso CT-ORI-e (§15). Cumple la decisión 3 de la «Respuesta del representante del usuario (2026-12-22):
CT-ORI-b, hallazgos de la revisión». Validado por `contador-guatemala` (correcto con ajustes; C-6 respondida). **Servidor hecho el 2026-12-22**
(«Cómo quedó», más abajo).
En esta sección, **nota** es el costo posterior que resta (la nota de crédito aplicada a un activo en uso) y **exceso**, el contable, salvo
que se diga fiscal.
### En breve
- **No hay tablas ni columnas nuevas.** El exceso ya se guarda en `activos_fijos.tramos.exceso_de_nota_de_credito`. Se corrige su fórmula y
  todas las lecturas de la depreciación acumulada lo restan.
- **Cuenta por el estado y la fecha de la mejora, no por `tramos.vigente`.** Un cambio posterior del mismo mes apaga el tramo de la nota, pero
  el ingreso y la rebaja siguen en el mayor.
- **Una migración, en Activos fijos (`0016`):** un índice único, un índice parcial, un `check` nuevo y uno corregido. Contabilidad no lleva.
- **Un evento nuevo, `activos-fijos.mejora_anulada`,** con el que Contabilidad devuelve el exceso.
- No cambian RLS, privilegios, permisos, configuración ni Excel.
### Lo encontrado en el código
| # | Hallazgo | Consecuencia | Paso |
|---|---|---|---|
| 1 | `abrirTramoContable` mide el exceso contra el residual | Ingreso que no existe | 1 |
| 2 | La acumulada nunca resta el exceso (`acumuladasAntesDe` y `HistorialDeDepreciacionDrizzle`) | Valor en libros negativo; la baja posterior no cuadra | 2 |
| 3 | `AnularMejora` solo publica `costo_anulado` | La rebaja y el ingreso quedan en el mayor | 3 y 4 |
| 4 | Los reportes cuentan el costo de una mejora por la fecha de su factura; la partida, la baja y la división, por la de la mejora | Entre las dos fechas bajaría el costo y no la acumulada. Además, una factura vieja aplicada hoy cambia un mes ya cerrado | 2 |
| 5 | `divisiones_acumuladas` exige acumulada fiscal `<=` costo fiscal | Dividir un activo con exceso **fiscal** viola el `check` y sale como error 500. Es un caso legítimo de V-6 | 2 |
| 6 | Al dividir, el costo se redondea en dos partes y la acumulada en una | Un activo sin valor en libros puede quedar con Q0.01 negativo. Con este paso ese caso es común | 1 |
| 7 | Una nota se puede fechar antes de una mejora ya registrada del mismo mes | El exceso se mide con la mejora incluida: entre las dos fechas el valor en libros sería negativo | 4 (P-1) |
### Opciones y elección
| Tema | Elegida | Descartadas |
|---|---|---|
| Dónde se guarda la rebaja | `tramos.exceso_de_nota_de_credito`, del tramo contable de la nota | Columna en `mejoras`: el mismo monto en dos lugares. Tabla de ajustes de la acumulada: hoy tendría una sola causa. Una cuota negativa: `cuotas` exige un cierre y montos `>= 0`, y ensuciaría el gasto del mes que usa Cultivos |
| Cuándo cuenta | Por `mejoras.fecha` y `mejoras.estado` | Por `tramos.vigente`: se pierde si otro cambio del mes lo sustituye. Por `desde_periodo`: con «mes siguiente» contaría un mes después que su partida |
| Cómo se devuelve en el mayor | Evento propio, con una partida solo por el exceso | Agregarlo a `costo_anulado`: una nota puede tener varios costos y se repetiría. Cancelar la partida de la nota: `costo_anulado` ya deshace el costo, y quedaría dos veces |
### La regla
Para el tramo contable que abre una mejora o un costo posterior:
```
acumulada      = saldo inicial + cuotas ± divisiones − excesos de las notas que cuentan   (hasta el mes anterior al tramo)
exceso         = max(acumulada − costo, 0)
por depreciar  = max(costo − acumulada − residual, 0)
- El costo ya incluye la nota. La acumulada incluye las cuotas proyectadas de los meses abiertos anteriores al tramo, como hoy.
- El libro fiscal no cambia: ni su fórmula ni su acumulada.
**Qué excesos cuentan.** Siempre `tramos.libro = 'contable'` y `exceso_de_nota_de_credito > 0`, unido a su mejora por `mejora_id`, **sin mirar
`tramos.vigente`**:
| Lectura | La mejora cuenta si |
|---|---|
| Hoy: ficha, tramos nuevos, bajas, ventas y divisiones (`HistorialDeDepreciacionDrizzle`), y reportes sin corte | Está vigente |
| Cierre del mes `P` (`acumuladasAntesDe(P)`) | Está vigente y `fecha < P + 1 mes` |
| Reporte al corte `F` (`del_costo`) | Está vigente y `fecha <= F` |
| Cuadratura y apertura al corte `F` (`del_asiento`) | `fecha <= F`, y está vigente o se anuló después de `F` (día de Guatemala) |
La última fila es la misma regla que ya tiene el costo de una mejora. Así la nota y su anulación mueven el costo y la acumulada el mismo día,
en el auxiliar y en el mayor.
```sql
SELECT t.activo_id, sum(t.exceso_de_nota_de_credito)
  FROM activos_fijos.tramos t
  JOIN activos_fijos.mejoras m ON m.id = t.mejora_id
 WHERE t.libro = 'contable' AND t.exceso_de_nota_de_credito > 0
   AND m.fecha <= $1
   AND (m.estado = 'vigente' OR (m.anulada_en AT TIME ZONE 'America/Guatemala')::date > $1)
 GROUP BY t.activo_id;
### Activos fijos: migración `0016_ct_ori_e_exceso_contable`
Se genera desde las tablas (`npm run bd:generar -w servidor -- activos-fijos ct_ori_e_exceso_contable`) y se le agrega a mano, **como primera
instrucción**, el `UPDATE`. Si CT-ORI-c trae otra `0016`, quien una después la vuelve a generar detrás.
-- Lo que la fórmula anterior anotó sin que hubiera una nota (residual mayor que el valor en libros). Nunca llevó partida.
UPDATE "activos_fijos"."tramos" SET "exceso_de_nota_de_credito" = 0
 WHERE "libro" = 'contable' AND "causa" <> 'costo_posterior' AND "exceso_de_nota_de_credito" <> 0;
**`tramos.llaves-y-reglas.ts`**
```ts
// Reemplaza a tramos_mejora_idx: también sirve a la llave foránea.
uniqueIndex('tramos_mejora_libro_unico')
  .on(t.mejoraId, t.libro)
  .where(sql`${t.mejoraId} is not null`),
index('tramos_exceso_contable_idx')
  .on(t.empresaId, t.activoId)
  .where(sql`${t.libro} = 'contable' and ${t.excesoDeNotaDeCredito} > 0`),
check(
  'tramos_exceso_contable',
  sql`${t.libro} <> 'contable' or ${t.excesoDeNotaDeCredito} = 0
      or (${t.causa} = 'costo_posterior' and ${t.porDepreciar} = 0)`,
),
**`divisiones.llaves-y-reglas.ts`:** `divisiones_acumuladas` queda solo con `acumulada_contable_separada <= costo_separado`.
| Pieza | Para qué |
| `tramos_mejora_libro_unico` | Una mejora tiene un solo tramo por libro. Si hubiera dos, el exceso se restaría dos veces |
| `tramos_exceso_contable_idx` | Se consulta en cada cierre y reporte. Solo guarda los tramos con exceso, que son pocos |
| `tramos_exceso_contable` | El exceso contable nace solo de una nota y deja el tramo sin nada por depreciar |
| `divisiones_acumuladas` | La acumulada fiscal sí puede pasar del costo fiscal después de una nota (hallazgo 5) |
- `tramos_montos` ya exige que el exceso no sea negativo.
- **RLS:** `tramos` y `mejoras` llevan `politicaPorEmpresa()`, y la consulta corre en la unidad de trabajo. Sin función `security definer`.
- **Privilegios:** el módulo no clasifica tablas en `privilegios-restringidos.ts` y no hay tablas nuevas. No se toca.
### Datos existentes
- No hay clientes. La base de desarrollo no tiene tramos ni mejoras (revisado el 2026-12-22).
- Un exceso de una nota anterior a este paso **no se convierte solo**: su partida ya usó el monto viejo. Antes de instalar en una base con
  datos, esta consulta debe dar cero filas. Si da alguna, se anulan esas notas **antes** de instalar y se registran de nuevo después; el
  contador revisa el ingreso que quedó en el mayor.
SELECT t.empresa_id, t.activo_id, t.mejora_id, t.exceso_de_nota_de_credito
  FROM activos_fijos.tramos t JOIN activos_fijos.mejoras m ON m.id = t.mejora_id
 WHERE t.libro = 'contable' AND t.exceso_de_nota_de_credito > 0 AND m.estado = 'vigente';
Para C-6, además: mejoras vigentes que suman, registradas después de una nota vigente con exceso contable o fiscal y con fecha anterior a ella.
Lo que aparezca se revisa a mano; no se corrige solo.
SELECT DISTINCT m.empresa_id, m.activo_id, m.id AS mejora_id, n.id AS nota_id
  FROM activos_fijos.mejoras m
  JOIN activos_fijos.mejoras n ON n.activo_id = m.activo_id AND n.estado = 'vigente' AND n.fecha > m.fecha AND n.creado_en < m.creado_en
  JOIN activos_fijos.tramos t ON t.mejora_id = n.id AND t.exceso_de_nota_de_credito > 0
 WHERE m.estado = 'vigente'
   AND (SELECT sum(c.monto) FROM activos_fijos.costos c WHERE c.mejora_id = m.id AND c.estado = 'vigente') > 0;
### Activos fijos: código
**Paso 1. Dominio**
- `abrirTramoContable`: las fórmulas de «La regla». La cuota es cero si no queda nada por depreciar. Se corrigen los TSDoc de `libro-contable.ts`,
  `tramo.ts` y `cierre-del-mes.ts` que dicen «por debajo del residual».
- `repartirCifras` (`division.ts`), después de repartir: la acumulada contable del nuevo queda entre `acumulada − costo del origen` y
  `costo del nuevo`, y el origen se lleva el resto. El costo es la suma del que aplica y del que no. No cambia nada más.
- **Aviso del residual.** `calcularCierre` devuelve además los activos cuyo tramo contable abre en el mes con `causa = 'costo_posterior'`,
  `valorResidual > 0` y `porDepreciar = 0`. `hallazgosDelCierre` los informa:
| Código | Nivel | Mensaje |
| `residual_por_revisar` (nuevo) | `aviso` | «N activos quedaron, después de una nota de crédito, con un valor en libros igual o menor que su valor residual: ya no se deprecian. Revise el valor residual en la ficha del activo.» (en singular, «1 activo quedó… ya no se deprecia…») |
  Con exceso y residual salen los dos avisos: el de hoy (`exceso_de_nota_de_credito`) y este.
**Paso 2. Lecturas y migración**
- Un archivo nuevo, `infraestructura/persistencia/excesos-contables.ts`, con la única consulta de excesos. Recibe la condición sobre `mejoras` y,
  opcional, el activo. La usan las dos lecturas de la acumulada; no se repite el SQL.
- `acumulada-al.ts`:
  - `acumuladasAntesDe` resta los excesos con `fecha < sumarMeses(periodo, 1)`. Así `cuotas.acumulada` guarda la rebajada.
  - `acumuladasAlCorte(corte, fechas)` recibe las fechas de costos del reporte y usa la condición de la tabla. Sin corte, todos los vigentes.
  - `activosParaReporte` le pasa `criterios.fechasDeCostos ?? 'del_costo'`.
- `HistorialDeDepreciacionDrizzle.deActivo` resta los excesos vigentes del activo. `depreciadoPorTramo` no cambia. Con esto quedan bien, sin
  tocarlos, el tramo siguiente, la baja, la venta y la división.
- `costoSql`: en `del_costo`, el costo con `mejora_id` cuenta desde `mejoras.fecha`, como en `del_asiento` (hallazgo 4). La mejora solo se fecha en
  un mes abierto, así que registrarla deja de cambiar meses cerrados. Vale para el costo contable y el fiscal.
- `mejorasDelPeriodo` (reporte de movimientos): si hay exceso, el detalle agrega « (exceso sobre el valor en libros: Q …)».
- `MejoraDto` gana `excesoContable` (texto con dos decimales; `'0.00'` si no hay o si está anulada, igual que `monto`). Con él, la auditoría de la
  anulación guarda el exceso que había.
- Los dobles (`dobles-de-mejoras.ts`, `dobles-de-cierre.ts`, `dobles-de-reportes.ts`) siguen la misma regla.
`cargaInicialAl`, `ConsultasParaContabilidad` y los saldos iniciales no cambian: leen lo cargado. `CorregirSaldoInicial` ya rechaza un activo con
notas.
**Paso 4. Registrar y anular**
- `RegistrarMejora`: si el neto es negativo y hay una mejora vigente **que suma** con fecha posterior, se rechaza (P-1):
| Código | Mensaje |
| `nota_anterior_a_una_mejora` (nuevo, `ReglaDeNegocioInfringida`) | «El activo tiene una mejora del dd/mm/aaaa. Aplique la nota de crédito al activo con esa fecha o una posterior. La fecha del documento no cambia.» |
- `RegistrarMejora` (C-6): si el neto suma y hay una nota vigente, de fecha posterior, con exceso contable o fiscal (`excesosDeMejora`), se
  rechaza. La regla y la de P-1 viven en `orden-de-mejoras-y-notas.ts`.
| `mejora_anterior_a_una_nota` (nuevo, `ReglaDeNegocioInfringida`) | «El activo tiene una nota de crédito del dd/mm/aaaa que pasó de su valor en libros, contable o fiscal. Anule esa nota, registre la mejora y vuelva a aplicar la nota. La fecha del documento no cambia.» |
- `AnularMejora` lee los dos excesos de sus tramos **antes** de apagarlos (`RepositorioTramos.excesosDeMejora(mejoraId)`, sin filtrar por
  `vigente`) y publica, después de los `costo_anulado`, `mejora_anulada`. Usa un solo `ahora` para la mejora y sus costos: el costo y el exceso
  salen el mismo día.
- La rebaja se deshace sola, porque la mejora deja de contar. No se escribe ningún otro dato.
- Los bloqueos de hoy siguen: no se anula si un cierre usó sus tramos, si hay un cambio posterior o si el activo está de baja.
### Contrato (`core/contratos/activos-fijos.contratos.ts`)
/** Se anuló una mejora o un costo posterior. Sus costos se avisan aparte (`costo_anulado`); aquí va lo que dejó de exceso (V-6). */
'activos-fijos.mejora_anulada': {
  empresaId: string;
  activoId: string;
  claseId: string;
  incisoFiscal: string;
  localidadId: string | null;
  departamentoId: string | null;
  /** El día de la anulación. */
  fecha: string;
  periodo: string;
  mejoraId: string;
  clase: 'mejora' | 'costo_posterior';
  excesoContableCentavos: number;
  /** Solo se informa, para la conciliación del ISR. */
  excesoFiscalCentavos: number;
};
Se publica siempre, también sin exceso. `mejora_capitalizada` no cambia de forma; `excesoContableCentavos` trae ahora el monto correcto.
### Contabilidad (paso 3, sin migración)
- **`ReglaDeMejoraCapitalizada`** no cambia.
- **`ReglaDeMejoraAnulada`** (nueva, en `activos-fijos-costos.ts` y en `reglasDeActivosFijos()`). Con exceso cero, `sin_partida`. Si no:
| Dónde quedó la partida de la nota (`segunElOrigen`, lado `debe`) | Debe | Haber |
| Vigente, del mismo ejercicio | `otros_ingresos` | `depreciacion_acumulada` (llave: la clase) |
| Vigente, de un ejercicio anterior | `ajustes_de_ejercicios_anteriores` (C-1) | Igual |
| La recogió la apertura | `apertura_por_regularizar` (C-2) | Igual |
| Pendiente o con error | La anulación espera | |
  - Origen: `activos-fijos.mejoras`, con `mejoraId`. Va `accesoria: true`: corrige la nota, no es su alta.
  - Fecha: la de la anulación. Glosa: «Exceso de una nota de crédito anulada».
- `LLAVES_DEL_DOCUMENTO` gana `mejoraId`. Sin ella no se encuentra el alta y la anulación nunca esperaría.
- **`lineasDeLaSalida`** (bajas y ventas): una acumulada negativa va al Haber por su valor absoluto. Hoy se omite y la partida no cuadra. Ver
  «Desviaciones aceptadas», punto 1.
- Roles y enlaces: ninguno nuevo. Si falta el enlace, el hecho queda con error y visible, como los demás.
- La apertura y la cuadratura no se tocan: preguntan a Activos fijos, que ya responde la acumulada rebajada.
### Convivencia
| Módulo o caso | Qué pasa |
| Contabilidad apagada | Activos fijos funciona igual; el exceso queda en su auxiliar. Al iniciar la contabilidad, la apertura lo trae ya rebajado |
| Activos fijos apagado | Nadie publica ni responde |
| Cultivos (§9.3 de su diseño) | Sin cambios. Sus cargos usan las cuotas del mes, no la acumulada. Las respuestas de CU-CT siguen iguales |
| Activo que entregó otro módulo | Ya no admite mejoras (`exigirSinOrigenAjeno`) |
| CT-ORI-c | Anular una nota que recogió la apertura sigue permitido, como decidió el representante |
| CT-ORI-d | Toca la puente por el costo; aquí solo la acumulada |
Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención.
### Permisos, configuración, Excel y auditoría
- **Permisos:** los de hoy (`activos-fijos.mejoras.crear` y `.anular`).
- **Configuración:** ninguna. La cuenta del exceso se elige en el enlace `otros_ingresos`. La fórmula es fija.
- **Excel:** los reportes exportan las mismas columnas, con las cifras corregidas.
- **Auditoría:** `anular` en `activos-fijos.mejoras`, como hoy, con `excesoContable` en lo anterior. Nada se borra: la nota, sus costos y sus tramos
  quedan.
### Cliente (paso 6)
- `Mejora` (`mejoras.api.ts`) gana `excesoContable`. `PanelDeMejoras.vue` muestra «Exceso sobre el valor en libros» cuando es mayor que cero.
- En los tramos, la etiqueta de hoy («Exceso por nota de crédito») no cambia.
- `mensajeDeAnulacionDeMejora` agrega el aviso de P-2 (texto en la decisión 2 de la respuesta del representante, al final) solo si el monto
  es negativo. Prueba: sale al anular una nota y no sale al anular una mejora que suma.
- Las notas de ayuda de C-1 a C-4 (tabla de la decisión 3 de la misma respuesta).
- La nota de ayuda de C-6 («[CT-ORI-e, C-6](#respuesta-del-representante-del-usuario-2026-12-22-ct-ori-e-c-6)», «Nota de ayuda»), obligatoria antes del primer cliente en producción.
- Los avisos y errores llegan del servidor.
### Pasos (un commit cada uno)
1. **Dominio de Activos fijos:** fórmula, reparto de la división y aviso del residual. Se corrigen las pruebas que esperan un exceso contra el
   residual (dos en `tramos-de-cambio.prueba.ts` y una en `depreciacion.prueba.ts`).
2. **Migración `0016` y lecturas:** excesos, fecha del costo de una mejora, movimientos y `MejoraDto`.
3. **Contrato y Contabilidad:** `mejora_anulada`, su regla, `mejoraId` en las llaves y la acumulada negativa en la baja.
4. **Registrar y anular:** el evento y la fecha de la nota.
5. **Pruebas por la API** de Activos fijos con Contabilidad.
6. **Cliente** (`programador-frontend`).
7. **Documentos:** esta sección como hecha, §9.3 (errores), el punto 8 de «Lo pendiente de este paso» de CT-11, la fila en los dos diseños y la
   bitácora.
El paso 3 va antes que el 4 para que ningún evento quede sin regla.
### Pruebas
**Escenario base.** Costo Q12,000.00, 12 meses, sin residual, fiscal 20 %, en uso desde enero con `mes_de_inicio`; enero a marzo cerrados
(acumulada contable Q3,000.00 y fiscal Q600.00). Nota de Q11,500.00 el 10 de abril:
| Cifra | Resultado |
| Costo / acumulada contable / valor en libros | Q500.00 / Q500.00 / Q0.00 |
| Exceso contable / fiscal | Q2,500.00 / Q100.00 |
| Partida | Debe puente 11,500.00 y `depreciacion_acumulada` 2,500.00; Haber `activo_fijo` 11,500.00 y `otros_ingresos` 2,500.00 |
| Cuota contable y fiscal de abril | Ninguna |
*Unitarias*
1. Costo 100, acumulada 50, residual 20, nota de 40: valor en libros 10, exceso 0, cuota 0 y aviso `residual_por_revisar`.
2. `tramos-de-cambio.prueba.ts`: con costo Q30,000.00 y acumulada Q11,250.00, el exceso es 0 (antes Q6,250.00); con costo Q25,000.00, también 0 (antes
   Q11,250.00). Se agrega una con costo Q10,000.00: exceso Q1,250.00. Los montos fiscales no cambian.
3. `depreciacion.prueba.ts`: costo Q45,000.00, acumulada Q30,000.00 y residual Q20,000.00: exceso 0 (antes Q5,000.00).
4. División: Q100.01 que aplica y Q100.01 que no, acumulada Q200.02, 1 de 2: cada parte queda con valor en libros cero.
5. Regla de la anulación en los cuatro casos de su tabla, y sin partida con exceso cero.
6. Baja con acumulada negativa: la partida cuadra.
*Con PostgreSQL*
7. El escenario base: ficha, registro de activos al corte, cierre de abril y cuadratura al 10 y al 30 de abril coinciden.
8. Con `mes_siguiente` y primera cuota en enero: exceso Q3,500.00. Al 30 de abril, con la cuota de Q1,000.00, acumulada Q500.00 y valor en libros cero.
9. **Tramo sustituido.** Después de la nota, una mejora de Q900.00 el 20 de abril: el tramo de la nota deja de regir y su exceso sigue contando.
   Acumulada Q500.00, valor en libros Q900.00 y cuota de abril Q100.00 (9 meses).
10. **Dos notas.** Otra de Q200.00 el 15 de abril: exceso Q200.00, no Q2,700.00. Costo y acumulada, Q300.00. Anularlas de la última a la primera
    vuelve a Q12,000.00 y Q3,000.00.
11. **Nota y baja** el 20 de abril: valor en libros cero; Debe `depreciacion_acumulada` 500.00, Haber `activo_fijo` 500.00, sin pérdida. **Nota y venta**
    por Q300.00: resultado Q300.00.
12. **Nota y división** de un activo de 4 unidades en dos partes: cada una Q250.00 de costo y de acumulada contable. No da error aunque la acumulada
    fiscal (Q600.00) pase del costo fiscal (Q500.00).
13. **Nota y anulación** el 5 de mayo, con abril sin cerrar: costo Q12,000.00, acumulada Q3,000.00, y `otros_ingresos` y la puente en cero. La
    auditoría guarda `excesoContable: '2500.00'`. Cuadra el 4 y el 5 de mayo.
14. **Nota antes del inicio contable** (inicio el 1 de mayo, abril cerrado): la apertura trae Q500.00 y Q500.00. Anulada el 5 de mayo, la partida del
    exceso carga `apertura_por_regularizar`, y cuadra.
15. **Nota después del inicio** (inicio el 1 de abril): la apertura trae Q12,000.00 y Q3,000.00; la nota lleva su partida, y cuadra. Con inicio el 16 de
    abril, la apertura ya trae la rebaja.
16. Nota del ejercicio anterior anulada en este: carga `ajustes_de_ejercicios_anteriores`.
17. Nota con el hecho en error por falta de enlace: la anulación espera; al enlazar y reprocesar, se contabilizan las dos.
18. **Fechas.** Una factura de febrero aplicada como nota en abril no cambia el reporte al 31 de marzo.
19. Nota con fecha anterior a una mejora que suma: `nota_anterior_a_una_mejora`, sin costos, tramos, evento ni auditoría. Con la misma fecha, se guarda.
20. La base rechaza dos tramos del mismo libro para una mejora y un exceso contable en otra causa.
21. Otra empresa de la cuenta y una de otra cuenta no suman excesos ajenos.
22. Anular una mejora que suma: `mejora_anulada` sin partida, y solo se deshace el costo.
23. **Rechazo.** Escenario base con la nota de Q11,500.00 del 10 de abril; mejora de Q3,000.00 del 5 de abril: `mejora_anterior_a_una_nota`, sin costos, tramos, evento ni auditoría.
24. **Remedio en el mismo mes.** Anular la nota, registrar la mejora del 5 y aplicar la nota del 10: costo Q3,500.00, acumulada contable Q3,000.00, excesos contable y fiscal en cero, `otros_ingresos` en cero y cuota contable de abril Q55.56. El mayor y el auxiliar cuadran al 30 de abril.
25. **Sin exceso.** Nota de Q5,000.00 del 10 de abril y mejora de Q3,000.00 del 5: se acepta. Costo Q10,000.00 y cuota contable Q777.78, igual que en orden de fecha.
26. **Misma fecha.** La mejora del 10 de abril se acepta y el exceso contable sigue en Q2,500.00.
27. **Solo exceso fiscal.** Escenario base con 120 meses de vida contable (acumulada contable Q300.00 y fiscal Q600.00) y nota de Q11,500.00: exceso contable cero y fiscal Q100.00. La mejora del 5 de abril se rechaza.
28. **Nota anulada.** La mejora con fecha anterior se acepta.
*Cliente:* la línea del exceso sale con monto y no sale en cero.
**Pruebas existentes por revisar:** las que esperan los eventos de `AnularMejora` (`anular-mejora.prueba.ts`), las de reportes al corte con mejoras de
factura vieja y las que listan las reglas o los eventos de Contabilidad.
### Desviaciones aceptadas
1. **Acumulada negativa por unos días.** Con `mes_siguiente`, el exceso ya cuenta la cuota del mes en curso, que se asienta el último día. En la prueba 8,
   del 10 al 29 de abril la acumulada es Q500.00 negativa y el valor en libros, Q1,000.00. Al cerrar el mes es correcta. Ajustarla a mitad de mes
   haría que la fórmula dependiera del día.
2. **Corte entre una nota y su anulación.** Si el mes de la nota se cierra después de anularla, el costo rebajado convive en ese corte con una cuota
   completa, y el valor en libros puede salir negativo. Pasa solo en la cuadratura de ese mes; el mayor y el auxiliar coinciden, y el día de la
   anulación queda bien. Los reportes de Activos fijos no muestran la nota anulada.
3. **Meses cerrados sin cuota.** Si se cerraron meses entre la nota y su anulación y la nota no dejó cuotas, lo que no se depreció se recupera en la
   última cuota del tramo repuesto (P-2). Eso recupera solo lo contable: la depreciación contable total no cambia; la cuota fiscal de los meses
   saltados puede no ser deducible después. Si la vida ya terminó, se usa «Revisar estimación».
4. **Aviso del exceso.** Si otro cambio del mismo mes sustituye el tramo de la nota, el cierre no repite el aviso. El monto sigue en la ficha y en el
   reporte de movimientos.
5. **Límite conocido de C-6.** Si después de la nota se hizo «Revisar estimación» o un cambio del valor fiscal, que no se anulan, la nota tampoco se puede anular y la mejora con fecha anterior queda rechazada. Lo resuelve el contador de la empresa. El sistema no propone fechar la mejora el día de la nota.
### Por confirmar
C-1 a C-4, P-1 y P-2 quedaron **respondidas** el 2026-12-22, todas con lo recomendado: ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-e, hallazgos de la revisión», al final. C-6 quedó respondida el mismo día: ver «[CT-ORI-e, C-6](#respuesta-del-representante-del-usuario-2026-12-22-ct-ori-e-c-6)».
**`contador-guatemala`**
- **C-1.** Al anular en un ejercicio posterior una nota con exceso, ¿el Debe va a `ajustes_de_ejercicios_anteriores`? Recomendado: sí. El ingreso fue de
  otro año, y es lo que ya hacen las reversas de un ejercicio cerrado.
- **C-2.** Si la nota la recogió la apertura, ¿el Debe va a `apertura_por_regularizar`? Recomendado: sí, igual que los costos que recogió la apertura.
- **C-3.** ¿Son correctos el aviso `residual_por_revisar` y la desviación 1?
- **C-4.** ¿Los reportes al corte cuentan el costo de una mejora desde la fecha de la mejora, también en el libro fiscal? Recomendado: sí. Es la fecha
  de su partida y no cambia meses cerrados.
- **C-6 (respondida).** Mejora que suma registrada después de la nota pero con una fecha anterior: se rechaza si la nota dejó exceso. Ver
  «[CT-ORI-e, C-6](#respuesta-del-representante-del-usuario-2026-12-22-ct-ori-e-c-6)».
**`representante-del-usuario`**
- **P-1.** Nota con fecha anterior a una mejora que suma, del mismo activo. **a)** Se rechaza y el mensaje dice qué fecha usar. **b)** Se acepta y el valor
  en libros queda negativo entre las dos fechas. Recomendada: **a**; es la regla que ya tienen la baja y la división.
- **P-2.** Anular una nota cuando ya se cerraron meses sin cuota de ese activo. **a)** Se permite, como hoy. **b)** Se exige reabrir esos meses. Recomendada:
  **a**; reabrir varios meses por una nota es más trabajo, y la depreciación contable total no cambia; la cuota fiscal de los meses saltados
  puede no ser deducible después.
### Cómo quedó (2026-12-22)
Hechos los pasos 1 a 5 y 7. Lo programado sigue el diseño; C-1 a C-4, P-1 y P-2 ya están respondidas. Decisiones al programar:
- **Contrato:** los dos eventos de las mejoras (`mejora_capitalizada` y `mejora_anulada`) quedan en `core/contratos/activos-fijos-mejoras.contratos.ts`, porque
  `activos-fijos.contratos.ts` pasaba de 200 líneas.
- **P-1:** el mensaje nombra la fecha de la mejora que suma **más reciente**, para que baste un intento.
- **Pruebas por la API:** `contabilidad-notas-con-exceso.api.prueba.ts` y `…-variantes.api.prueba.ts`. El registro de activos solo admite meses cerrados, así que las cifras
  por activo se leen después de cerrar abril; la nota sustituida queda con acumulada Q600.00 (Q500.00 más la cuota de abril de Q100.00).
- **Prueba 13:** también faltaba una parte (la cuadratura el 4 y el 5 de mayo con la nota ya anulada) y se completó en la corrección de los
  hallazgos de la revisión, junto con la prueba del remedio de P-2 (en `…-variantes`) y el mensaje nuevo de P-1.
- **Prueba 21** (aislamiento de la consulta de excesos): no se escribió; la consulta corre en la unidad de trabajo con la RLS de `tramos` y `mejoras` y agrupa por activo.
- **C-6:** el rechazo se revisa después de planear los tramos, para que `cambio_anterior_al_ultimo_tramo` siga saliendo como hoy. Pruebas 23 a 28 en
  `contabilidad-mejora-anterior-a-una-nota.api.prueba.ts` y `orden-de-mejoras-y-notas.prueba.ts`.
**Pendiente**
- El paso 6 (cliente) quedó hecho en CT-ORI-ec (ver «CT-ORI-ec hecho»).
- Si la nota es anterior al inicio de la contabilidad, su hecho no se resuelve hasta que la bandeja se reprocesa; la anulación queda «esperando» y se contabiliza al
  reprocesar (comportamiento de todos los hechos anteriores al inicio, no de este paso).
- Los `costo_anulado` de una mejora se contabilizan aunque la partida de la nota esté en error: comportamiento anterior a este paso, conviene revisarlo.
- Antes de instalar en una base con datos, la consulta de «Datos existentes» debe dar cero filas.
### Respuesta del representante del usuario (2026-12-22): CT-ORI-e, hallazgos de la revisión
El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya y no se le escala nada.
**Resumen de los dictámenes**
| Especialista | Dictamen |
| `contador-guatemala` | **Correcto con ajustes.** Valida C-1 a C-4 sin cambiar partidas ni fórmulas. Recomienda P-1 = a, con un mensaje más claro, y P-2 = a, con aviso. Corrige un fundamento: la depreciación total no cambia en el libro contable, pero la cuota fiscal de los meses saltados puede no ser deducible después. Pide la prueba de cuadratura antes de unir. No pudo cotejar el texto oficial del Decreto 10-2012 ni el de la NIIF para las PYMES |
| `representante-del-usuario` (primera revisión) | P-1 = a y P-2 = a, con un aviso fijo en el cliente. Deja al contador el efecto fiscal (C-5) y el orden contrario de P-1 (aquí, C-6) |
**Decisiones**
| Pregunta | Decisión | Predeterminado | Configurable |
| P-1. Nota con fecha anterior a una mejora que suma | **a.** Se rechaza, con el mensaje nuevo | Se rechaza | Nada |
| P-2. Anular la nota con meses cerrados sin cuota | **a.** Se permite, con aviso | Se permite y se avisa | Nada |
| C-1 a C-4 | **Validadas** por `contador-guatemala` | Como están programadas | Solo las cuentas enlazadas |
| C-5. Efecto fiscal de P-2 | **Respondida:** basta el aviso | Aviso | Nada |
| C-6. Mejora registrada después de la nota, con fecha anterior | **Respondida:** se rechaza con exceso («[CT-ORI-e, C-6](#respuesta-del-representante-del-usuario-2026-12-22-ct-ori-e-c-6)») | Se rechaza | Nada |
**1. P-1 = a. Se rechaza la nota de crédito con fecha anterior a una mejora vigente que suma, del mismo activo.** Con la misma fecha se acepta. El mensaje de `nota_anterior_a_una_mejora` pasa a ser:
> «El activo tiene una mejora del dd/mm/aaaa. Aplique la nota de crédito al activo con esa fecha o una posterior. La fecha del documento no cambia.»
- **Por qué:**
  - Aceptarla mediría mal el exceso y dejaría un valor en libros negativo entre las dos fechas. La decisión 3 de «CT-ORI-b, hallazgos de la revisión» no lo permite.
  - La baja y la división ya tienen la misma regla.
- **Por qué es fijo:** no lo impone una ley. Protege que el auxiliar y el mayor sean correctos en cualquier fecha, para cualquier rubro o régimen.
- El mensaje no nombra el Libro de compras, porque la empresa puede no usarlo.
**2. P-2 = a. Se permite anular la nota aunque se hayan cerrado meses en los que el activo no tuvo cuota por ella.** No se exige reabrir. Siguen los bloqueos de hoy: un cierre usó sus tramos, hay un cambio posterior o el activo está de baja.
  - El dueño prefiere no tocar meses ya cerrados.
  - Por AF-P17 = a solo se reabre el último mes, de uno en uno. Exigirlo desharía cierres de toda la empresa por un solo activo.
  - A veces no se puede reabrir (ejercicio cerrado o mes recogido por la apertura), y la anulación quedaría trabada.
- **Qué pasa con la depreciación que faltó:**
  - *Contable:* el total no cambia; se suma a la última cuota. Si la vida útil ya terminó, se usa «Revisar estimación».
  - *Fiscal:* el tramo repuesto sigue hasta agotar su saldo, pero la cuota de los meses saltados puede no ser deducible después, aunque la nota y la anulación sean del mismo año.
- **Remedio opcional:** reabrir esos meses, del último hacia atrás, y volver a cerrarlos después de anular la nota. Así cada cuota queda en su mes.
- **Aviso (paso 6, cliente; no bloquea).** Se agrega a `mensajeDeAnulacionDeMejora` solo si el monto es negativo. Es un texto fijo y no pide datos nuevos al servidor:
  > «Si ya cerró meses en los que el activo no se depreció por esta nota, esos meses no cambian: la depreciación contable que faltó se suma a la última cuota. Para registrarla en su mes, reabra esos meses, del último hacia atrás, y vuelva a cerrarlos después de anular. Si ya no se pueden reabrir, consulte a su contador: puede afectar la deducción del ISR. Si la vida útil ya terminó, use "Revisar estimación".»
- **Por qué un texto fijo y no los meses exactos:** anular una nota es poco frecuente y el aviso ya dice qué hacer. Si en el uso real no basta, se agregan los meses en un paso propio.
- **Plazo:** no frena la unión del servidor. Es obligatorio antes del primer cliente en producción.
**3. C-1 a C-4. Validadas por `contador-guatemala` (2026-12-22): correcto.** Con esto se cumple la validación que exige la fila CT-ORI-e.
| # | Validado | Nota para la ayuda (paso 6) |
| C-1 | Si la nota es de otro ejercicio, el Debe va a `ajustes_de_ejercicios_anteriores` | La partida no corrige la declaración de ISR del año anterior. El contador decide si se rectifica |
| C-2 | Si la recogió la apertura, el Debe va a `apertura_por_regularizar` | El contador la salda contra `otros_ingresos` si la nota es del ejercicio del inicio, o contra `ajustes_de_ejercicios_anteriores` si es de uno anterior |
| C-3 | `residual_por_revisar` es un aviso, sin bloqueo. La acumulada negativa por unos días es aceptable y en una baja va al Haber | Con «mes siguiente», un balance a mitad de mes puede mostrar saldo deudor en la depreciación acumulada. Desaparece al cerrar el mes |
| C-4 | El costo de una mejora cuenta desde la fecha de la mejora, en los dos libros | Es el día en que quedó incorporada al bien. La factura conserva su propia fecha |
**4. C-5 (efecto fiscal de P-2). Respondida con el mismo dictamen.** Basta el aviso de la decisión 2. El sistema no marca la cuota como no deducible: lo decide el contador en la declaración. Ningún texto en pantalla cita el art. 25 mientras no se coteje con el texto oficial y sus reformas.
**5. C-6. Respondida: se rechaza con exceso.** Mejora que suma, registrada después de la nota pero con una fecha anterior. Configurable: nada. Ver
«[CT-ORI-e, C-6](#respuesta-del-representante-del-usuario-2026-12-22-ct-ori-e-c-6)».
**6. Antes de unir**
1. **Prueba 13 completa**, en `contabilidad-notas-con-exceso.api.prueba.ts`. Con la nota ya anulada el 5 de mayo y abril sin cerrar, `diferencias` da vacío en las dos fechas y las cifras son:
   | Corte | Costo | Acumulada contable |
   |---|---|---|
   | 2026-05-04 | Q500.00 | Q500.00 |
   | 2026-05-05 | Q12,000.00 | Q3,000.00 |
2. **Prueba del remedio de P-2:** nota que deja al activo sin cuotas, dos meses cerrados y anulación. Al reabrir esos meses y volver a cerrarlos, cada uno tiene su cuota contable y fiscal.
3. **Mensaje de P-1** con el texto nuevo.
4. **Documentos** (punto 7).
**En el paso 6 (cliente):** la línea «Exceso sobre el valor en libros», el aviso de P-2 y las notas de ayuda de C-1 a C-4. El aviso sale al anular una nota (monto negativo) y no sale al anular una mejora que suma.
**7. Textos por corregir**
- **«Por confirmar»:** C-1 a C-4, P-1 y P-2 pasan a respondidas, con enlace a esta respuesta. Se agrega C-6 para el contador. En P-2, «la depreciación total no cambia» pasa a «la depreciación contable total no cambia; la cuota fiscal de los meses saltados puede no ser deducible después».
- **Encabezado de «CT-ORI-e: diseño de datos»:** quitar «Falta que lo valide `contador-guatemala`».
- **«Registrar y anular» (paso 4):** el mensaje nuevo de `nota_anterior_a_una_mejora`.
- **«Desviaciones aceptadas»:** la 3 aclara que la última cuota recupera solo lo contable, con la misma frase sobre lo fiscal. Se agrega la 5, con C-6.
- **«Cliente (paso 6)»:** el aviso de P-2, su prueba y las notas de ayuda.
- **«Cómo quedó»:** decir que también faltaba parte de la prueba 13 y que se completó en esta corrección. La prueba 21 sigue sin escribirse, con su motivo. En «Pendiente», quitar C-1 a C-4, P-1 y P-2, y agregar C-6.
- **Fila CT-ORI-e** (aquí y en `diseno-cultivos.md`) **y bitácora de `docs/PLAN.md`:** quitar de lo pendiente C-1 a C-4, P-1 y P-2. Queda pendiente el paso 6 y C-6, los dos antes del primer cliente en producción.
**Configuración:** no se crean claves nuevas. Las cuentas se eligen en los enlaces contables. Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. Las respuestas CU-CT y §9.3 de Cultivos no cambian.
### Respuesta del representante del usuario (2026-12-22): CT-ORI-e, C-6
El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya y no se le escala nada. Reemplaza la decisión 5 de «CT-ORI-e, hallazgos de la revisión» («se acepta por ahora» y «va en un paso propio»).
| `contador-guatemala` | **Correcto con ajustes.** Aceptar siempre es incorrecto si la nota dejó exceso, y un aviso no basta. Se rechaza si hay exceso contable **o fiscal**; sin exceso se acepta. No conoce una ley que lo imponga. No pudo cotejar el texto oficial del Decreto 10-2012, del Código de Comercio ni de la NIIF para las PYMES: no se citan en pantalla |
| `arquitecto-de-datos` | Rechazar solo con exceso contable. La cuadratura no detecta el error, porque el auxiliar y el mayor coinciden entre sí. El caso solo se da con las dos fechas en el mismo mes abierto. Sin migración |
| `representante-del-usuario` (primera revisión) | Rechazar solo con exceso contable, en este mismo paso. Si el contador difiere, prevalece su criterio |
**Decisión**
| C-6. Mejora que suma, registrada después de la nota y con fecha anterior | **Se rechaza** si hay una nota vigente, de fecha posterior, con exceso contable o fiscal | Se rechaza | Nada |
Se acepta, sin aviso, con la misma fecha de la nota (vale el orden de registro, como en P-1), si la nota no dejó exceso en ningún libro, si está anulada o si su fecha es anterior a la de la mejora.
  - En el escenario base, aceptar la mejora de Q3,000.00 del 5 de abril deja Q2,500.00 en `otros_ingresos` que en orden de fecha serían cero. CT-ORI-b ya decidió que un activo no puede generar un ingreso que no existe.
  - Los mismos hechos con las mismas fechas dan las mismas cifras, sin importar qué se registró primero.
  - Sin exceso, los dos órdenes dan el mismo costo, la misma acumulada y la misma cuota: rechazar estorbaría sin proteger nada.
  - El exceso fiscal no genera partida, pero se informa para la conciliación del ISR.
- **Por qué es fijo:** no lo impone una ley. Protege que las cifras del activo sean correctas, igual que P-1. No depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. La cuenta del exceso se sigue eligiendo en el enlace `otros_ingresos`.
**Regla para programar (servidor, en este paso, sin migración)**
- En `RegistrarMejora`, cuando el neto suma; vale para `mejora` y `costo_posterior`.
- Se buscan las mejoras vigentes del activo con monto negativo y `fecha` mayor que la solicitada. Se rechaza si alguna tiene exceso contable o fiscal mayor que cero.
- Los dos excesos se leen con `excesosDeMejora`, que también cuenta los tramos ya sustituidos. `MejoraDto` solo trae el contable y no basta.
- Siguen los errores de hoy: `mes_cerrado` y `cambio_anterior_al_ultimo_tramo`.
Si hay varias notas con exceso, nombra la de fecha más reciente. El mensaje no sugiere cambiar la fecha de la mejora: según C-4, es el día en que quedó incorporada al bien.
**Nota de ayuda (paso 6, cliente; obligatoria antes del primer cliente en producción)**
- Si anula la nota en su mismo mes, vuelva a aplicarla con su fecha original.
- Si la anula en un mes posterior, aplíquela con la fecha de la anulación. Con la fecha original, el balance de fin de mes mostraría la nota dos veces. Puede quedar un exceso menor, que se compensa con la depreciación de esos meses; el contador lo considera aceptable.
- Si el activo tiene cambios posteriores, anúlelos antes, del último al primero.
- Si la nota ya no se puede anular, consulte a su contador. No cambie la fecha real de la mejora solo para poder guardarla.
**Límite conocido (reemplaza la desviación 5).** Si después de la nota se hizo «Revisar estimación» o un cambio del valor fiscal, que no se anulan, la nota tampoco se puede anular y la mejora con fecha anterior queda rechazada. Lo resuelve el contador de la empresa. El sistema no propone fechar la mejora el día de la nota.
**Pruebas**
**Datos existentes.** No hay clientes. Antes de instalar en una base con datos, una consulta de lectura busca mejoras vigentes que suman, registradas después de una nota vigente con exceso contable o fiscal y con fecha anterior a ella. Lo que aparezca se revisa a mano; no se corrige solo.
**Textos por corregir**
- **«Registrar y anular» (paso 4):** agregar `mejora_anterior_a_una_nota` junto a `nota_anterior_a_una_mejora`. **«Pruebas»:** agregar de la 23 a la 28.
- **«Desviaciones aceptadas»:** reemplazar la 5 por el límite conocido.
- **«Por confirmar»:** C-6 pasa a respondida, con enlace a esta respuesta; quitar «Solo C-6 sigue abierta».
- **Respuesta anterior:** en su tabla y en su decisión 5, C-6 queda «Respondida: se rechaza con exceso», configurable «Nada», con enlace a esta respuesta.
- **«Cliente (paso 6)»:** agregar la nota de ayuda.
- **«Pendiente», filas CT-ORI-e (aquí y en `diseno-cultivos.md`) y bitácora de `docs/PLAN.md`:** quitar C-6. De las validaciones y preguntas no queda ninguna; sigue pendiente el paso 6, antes del primer cliente en producción, y las demás notas de «Pendiente» no cambian.
**Configuración:** no se crean claves nuevas. Permisos, Excel, eventos y reglas de Contabilidad no cambian. Las respuestas CU-CT y §9.3 de Cultivos siguen iguales.
## CT-ORI-ec hecho (2026-12-22, cliente)

Las pantallas de «Cliente (paso 6)», en la pestaña Mejoras de la ficha de Activos fijos. Sin migración, permisos, configuración ni Excel.

- `Mejora.excesoContable` y la línea «Exceso sobre el valor en libros» en la tarjeta, solo si es mayor que cero
  (`detalles-de-mejora.ts`). La etiqueta de los tramos no cambia.
- El aviso de P-2, con el texto aprobado, al anular una mejora de monto negativo; no sale al anular una que suma.
- Las notas de ayuda de C-1 a C-4 y C-6 (`ayuda-de-notas-de-credito.ts`, `AyudaDeNotasDeCredito.vue`).
- Prueba del servidor del texto «(exceso sobre el valor en libros: Q …)» del reporte de movimientos, en
  `contabilidad-notas-con-exceso.api.prueba.ts`.

**Decisiones de interfaz**

- El aviso va en un párrafo aparte dentro de la misma ventana de anulación (`VentanaDeMotivo` respeta los saltos de línea), sin un
  segundo diálogo.
- La ayuda es un bloque plegado «Ayuda sobre mejoras y notas de crédito», siempre visible en la pestaña: también sirve a quien
  recibió el rechazo de C-6 y todavía no tiene nada que anular.
- Las notas que hablan de partidas o del balance (C-1, C-2 y C-3) salen solo con Contabilidad activa; C-4 y C-6, siempre.
- Los textos hablan de «su contador» y usan los nombres de los roles en palabras, sin claves. Ninguno cita artículos.

**Pendiente**

- Falta probarlo en el navegador (`pruebas-qa`): claro y oscuro, y celular.
- La ayuda de C-6 no se abre sola desde la ventana de registro cuando llega `mejora_anterior_a_una_nota`: el mensaje del servidor
  dice qué hacer y el detalle está en la pestaña. Si en el uso real no basta, se enlaza desde la ventana.

## CT-INV-b: diseño de datos (2026-12-22)
Lo escribe `arquitecto-de-datos`, sobre el código de `main` en `df4f3404`. Precisa lo que §CT-INV.2 a .12 y las dos respuestas del
representante dejaron para este paso; **donde difiere, vale esta sección**. Es un módulo general: nada supone rubro ni régimen. Lo que
falta validar está en §CT-INV-b.15 y dice qué frena cada pregunta.
Siglas: I(t) `inventario`, CV(t) `costo_de_ventas`, P `puente_compras_de_inventario`, CC `construcciones_en_curso`. **Reparto**: un
costo adicional (flete) o una rebaja. El dinero va en centavos enteros en los eventos y en `numeric(14,2)` en la base.
### CT-INV-b.1 Lo encontrado en el código
1. **El alcance por bodega esconde salidas.** El recálculo recorre los movimientos de toda la empresa, pero la clase y el destino están en
   `inventarios.documentos`, que lleva RLS por bodega. Quien solo ve una bodega recalcularía salidas cuyo destino no puede leer.
   **Ya falla hoy:** `documentosDeObraDeActivo` lee esa tabla, así que ese usuario se salta el rechazo `RecalculoCambiaSalidaDeObra`.
2. `diferenciasDeSalidas` solo mira `tipo = 'salida'` con `costo_del_metodo`: omite las devoluciones de venta, las devoluciones a
   proveedor y su residuo. Sin ellas I(t) no cuadra.
3. Una línea de ajuste **no sabe cuál es su movimiento**. `consultas-de-correcciones.drizzle.ts` lo busca por artículo, lote y cantidad con
   `limit 1` sin orden: con dos líneas iguales puede tomar la otra.
4. En los movimientos de valor, el evento calcula el IVA no acreditable sobre `costo_total`, que ahí es solo lo **absorbido**. Para abonar
   el gasto del flete hace falta sobre toda la parte.
5. `BuscadorDelOrigen` reconoce las accesorias solo por el documento que viaja en las llaves del evento. `costo_recalculado` toca muchos
   documentos y no los lleva ahí.
6. `BuscadorDeAnulacion` decide por el plan entero y hace una búsqueda en `jsonb` por cada origen. Un recálculo mezcla documentos.
7. En `ProcesadorDeEvento`, `en_espera` se resuelve antes que la guarda de documentos anulados y lleva una sola partida.
8. **Activos fijos admite un segundo costo por documento** (lo que §CT-INV.6 pedía confirmar): `costos_referencia_de_origen_idx` no es
   único, `recibir_costo_de_inventario` acepta monto con signo (su `0015`) y `inventarios.salida_por_anular` anula **todos** los costos
   vigentes de ese documento en ese activo. Exige que el activo siga en construcción.
9. **Con el módulo apagado, su puente no se compara** (confirma la decisión 5 de la segunda revisión): `preguntarATodos` salta los módulos
   apagados y una cuenta que nadie informa no entra en la cuadratura. `puente_compras_de_activos` no lo informa nadie, ni encendido.
10. Cultivos lee `diferencias[].movimientoId` y `.diferenciaCentavos` de `costo_recalculado` sin mirar la versión. Son los dos nombres que
    **no pueden cambiar**. Nadie más consume los eventos `costo_*`.
### CT-INV-b.2 Decisiones de datos
| N.º | Decisión | Alternativa descartada |
| B-1 | El reparto por salida sale del **mismo recorrido** del motor, por diferencia de acumulados redondeados | Un segundo algoritmo, o dar el redondeo a la última salida: puede dejar un centavo con el signo contrario |
| B-2 | `repartos_por_salida` se **compara y escribe solo lo que cambió** | Borrar y crear todo en cada recálculo: ensucia y bloquea de más |
| B-3 | Función `security definer` `inventarios.destinos_de_movimientos`, con lo mínimo | Copiar clase y destino en `movimientos`: seis columnas repetidas. Abrir el alcance: enseña documentos de otras bodegas |
| B-4 | `lineas_de_ajuste.movimiento_id` | Seguir adivinando por cantidad; sin él no se sabe qué salida recibe el soporte |
| B-5 | La diferencia por salida es una partida **accesoria** con origen en el documento de **esa** salida | Origen en el recálculo: anular la salida dejaría viva su diferencia |
| B-6 | El cambio de tipo del artículo se resuelve con **arrastres** dentro de `costo_recalculado` (§CT-INV-b.7) | Rechazar siempre: bloquea a quien ya tiene existencia del tipo nuevo y deja ventas a medias |
| B-7 | El aviso del cierre es una columna de `hechos` | Buscar en `jsonb` cada vez que se abre el cierre |
| B-8 | La clave `ajuste_de_lo_salido` viaja congelada en el evento | Leerla al reprocesar: cambiaría lo ya pasado |
### CT-INV-b.3 Tablas
#### `inventarios.repartos_por_salida` (nueva)
Las columnas, la PK, las llaves, los dos índices y la política son los de §CT-INV.3. Nombres exactos:
| Objeto | Definición |
| `repartos_por_salida_pk` | PK `(documento_id, movimiento_de_entrada_id, movimiento_de_salida_id)` |
| `repartos_por_salida_reparto_fk` | `(documento_id, movimiento_de_entrada_id)` → PK de `repartos_de_costo` |
| `repartos_por_salida_documento_fk` | `(documento_id, empresa_id)` → `documentos (id, empresa_id)` |
| `repartos_por_salida_entrada_fk`, `repartos_por_salida_salida_fk` | `(movimiento_de_…_id, empresa_id)` → `movimientos (id, empresa_id)` |
| `repartos_por_salida_entrada_idx`, `repartos_por_salida_salida_idx` | btree, uno por columna |
| `repartos_por_salida_monto` | check `monto <> 0` |
| `repartos_por_salida_distintos` | check `movimiento_de_entrada_id <> movimiento_de_salida_id` |
- **RLS:** `politicaPorEmpresa()`, sin alcance por bodega. No se expone cruda en ninguna ruta: solo la leen el recálculo y los eventos.
- **Invariante corregido** (cambia el de §CT-INV.3): Σ `monto` **+ lo que no tiene salida** = `a_resultados`. Lo que no tiene salida es el exceso de una
  rebaja mayor que el valor que queda (`absorberConFactor` la topa). No se guarda: es la resta, y va a CV(t) del tipo de la entrada, como
  el residuo VC-1. Lo asegura el dominio y lo revisa una prueba.
- **Al anular el reparto**, sus filas quedan como historia; las lecturas filtran `documentos.estado = 'vigente'`.
- **Existentes:** ninguna fila se rellena en la migración. Al recalcular el artículo se crean. La primera diferencia de un reparto sin
  desglose previo se informa sin salida (a CV(t)). Hoy la base de desarrollo no tiene repartos y no hay clientes.
#### `inventarios.lineas_de_ajuste` (dos columnas)
| Columna | Tipo | Nulo | Regla |
| `movimiento_id` | uuid | sí | El movimiento que creó la línea al **aprobar**. Nulo antes |
| `soporte_completado_el` | date | sí | El día en que se completó el soporte **después** de aprobar. Nulo si ya lo traía o nunca llegó |
- `lineas_de_ajuste_movimiento_fk`: `(movimiento_id, empresa_id)` → `movimientos (id, empresa_id)`.
- `lineas_de_ajuste_movimiento_unico`: índice único parcial en `movimiento_id where movimiento_id is not null`.
- Check `lineas_de_ajuste_soporte_completado`: `soporte_completado_el is null or con_soporte is true`. Con `is true`, porque un nulo dejaría
  pasar el check.
- Disparador `lineas_de_ajuste_soporte_firme`, `before update for each row when (old.con_soporte is true)`, con
  `core.proteger_columnas('con_soporte', 'soporte_numero', 'soporte_archivo_id', 'soporte_completado_el')`: un soporte dado no se quita ni se
  cambia. Pasar de `false` a `true` sí se puede. *Con **INV-SF** esto cambia: el soporte se podrá corregir o quitar, con
  motivo y conservando lo anterior («CT-INV-bc: respuesta del representante», decisión 4). El disparador se quita; qué lo
  reemplaza está en `diseno-inventarios.md`, «INV-SF: diseño de datos», apartado C.*
- Disparador `lineas_de_ajuste_movimiento_fijo`, `when (old.movimiento_id is not null)`, con `core.proteger_columnas('movimiento_id')`.
- **Existentes:** los movimientos de un ajuste se crean en el orden de sus líneas. La migración los empareja con
  `row_number()` por `orden` y por `secuencia` dentro del documento del ajuste, y solo guarda la pareja si el artículo, el lote y la cantidad
  coinciden **y** hay tantas líneas como movimientos. Lo que no calce queda nulo y la lectura usa la búsqueda anterior, ordenada por
  `secuencia`. Va antes de crear los disparadores.
#### `contabilidad.hechos` (una columna)
| `aviso_codigo` | text | sí | check `hechos_aviso_valido`: nulo, `nota_de_ejercicio_anterior` o `soporte_de_ejercicio_anterior`. Con INV-SF, también `soporte_retirado_de_ejercicio_anterior` |
- Índice parcial `hechos_con_aviso_idx` en `(empresa_id, aviso_codigo) where aviso_codigo is not null`.
- Se escribe con el estado, en `agregar` y `resolver`; un reproceso lo recalcula. Existentes: nulo. Las políticas no cambian.
#### Función `inventarios.destinos_de_movimientos(p_movimientos uuid[])`
- `language sql stable security definer set search_path = pg_catalog, inventarios`; `revoke all … from public` y `grant execute … to
  arrancar_app`, como `entradas_del_articulo` (`0013`). Filtra por `app.empresa_id` de la transacción, **nunca** por un parámetro.
- Devuelve por movimiento: `movimiento_id`, `documento_id`, `clase`, `fecha`, `tipo_de_inventario`, `destino`, `causa`, `con_soporte`,
  `concepto_de_gasto_id`, `localidad_id`, `departamento_id`, `activo_fijo_id`, `modulo_de_origen` y `vigente`. No devuelve bodega, lote,
  cantidad, costo ni textos. `causa` es la del documento o, en un ajuste, la de su línea (unida por `movimiento_id`).
- El resultado va al evento, no a la respuesta HTTP. `RecalculoCambiaSalidaDeObra` devuelve `documentoIds` en sus detalles: lleva solo los que el usuario
  puede ver; si alguno es de otra bodega, el mensaje agrega «Hay una salida de otra bodega: pida ayuda a quien la ve».
- Sustituye también a `documentosDeObraDeActivo` y corrige el punto 1 de §CT-INV-b.1.
#### Lo que no cambia
- `repartos_de_costo`, `movimientos`, `recalculos` y `partidas`: sin columnas nuevas.
- **Privilegios:** ninguna restricción nueva (obligaría a clasificar todas las tablas del módulo). **Llaves entre módulos:** ninguna.
- **Enlaces existentes:** no se tocan.
#### Migraciones
| Módulo | Migración | Contenido |
| Inventarios | `0032_ct_inv_repartos_por_salida` | La tabla nueva |
| Inventarios | `0033_ct_inv_movimiento_y_soporte_del_ajuste` (con parte a mano) | Dos columnas, relleno, llave, índice, check y disparadores |
| Inventarios | `0034_ct_inv_destinos_de_movimientos` (a mano) | La función; después de la `0033`, porque usa `movimiento_id` |
| Contabilidad | `0025_ct_inv_configuracion_permanente` (a mano) | `insert into core.recursos_de_auditoria_permanente … ('contabilidad.configuracion') on conflict do nothing` |
| Contabilidad | `0026_ct_inv_aviso_del_hecho` | `aviso_codigo`, su check y su índice |
Todas son aditivas y no cambian partidas ni meses. CT-ORI-b va en paralelo: quien una después renumera las suyas.
### CT-INV-b.4 Cálculo del reparto por salida
`SeguimientoDeFactores` ya sigue, por entrada con reparto, la fracción `f` que queda. Suma la **trayectoria**: tras cada salida, el par
`(movimientoDeSalidaId, f después)`. Al llegar el reparto de una parte `M`:
f₀ = 1;   montoₖ = redondear(M · fₖ₋₁) − redondear(M · fₖ)      (la misma `proporcion` de absorberConFactor)
sin salida = a_resultados − Σ montoₖ                              (0, salvo rebaja topada)
- La suma es exacta por construcción (telescopio) y cada salida difiere a lo sumo un centavo de su parte. Un `montoₖ` de 0 no se guarda.
- **PEPS:** `f` = restante / inicial de la capa de esa entrada; misma fórmula. **Cambio de método:** se multiplica por `factorPrevio` y las trayectorias
  se encadenan.
- Cuentan solo las salidas **anteriores al reparto en el orden del kardex** (en el mismo día, el valor va antes que las salidas). Los
  traslados y las entradas no cuentan.
- **Devolución de venta:** la salida conserva su parte y lo que volvió entra a su costo. El reparto no reparte otra vez a la devolución (así funciona
  hoy `f`, que no sube al reingresar).
- Sale en `ResultadoDeMovimiento.porSalida: readonly { salidaId: string; monto: bigint }[]`.
Ejemplo: entran 10, salen 3 y luego 4, y llega un flete de Q100.00. `f`: 1 → 0.7 → 0.3. Salida 1: Q30.00; salida 2: Q40.00; absorbe Q30.00.
### CT-INV-b.5 Eventos y contratos
Tipo común, en `core/contratos/inventarios.contratos.ts`. **CU-CT-b usa este mismo contrato**, que queda fijo aquí:
export interface DestinoDeSalidaEnEvento {
  movimientoId: string; documentoId: string; clase: string; fecha: string;
  tipoDeInventario: TipoDeInventario;
  destino: string | null; causa: string | null; conSoporte: boolean | null;
  conceptoDeGastoId: string | null; localidadId: string | null; departamentoId: string | null;
  activoFijoId: string | null; moduloDeOrigen: string | null;
}
/** Con el signo del reparto: positivo en un flete, negativo en una rebaja. */
export type PorSalida = DestinoDeSalidaEnEvento & { montoCentavos: number };
| Evento | Versión | Campos |
| `costo_ajustado` | 2 | Los de hoy; cada `repartos[]` suma `tipoDeInventario`, `porSalida: PorSalida[]` y `sinSalidaCentavos`. Los `renglones` traen `lineaEnPuente`, `conceptoDeGastoId` e `ivaNoAcreditableCentavos` calculado sobre **toda** la parte (absorbido + a resultados). Suma `ajusteDeLoSalido` y `obrasEnUso: string[]` |
| `costo_recalculado` | 2 | Suma `fecha` (la del documento que lo causa; en un cambio de método, `desde`), `recalculoId`, `ajusteDeLoSalido`, `obrasEnUso` y `arrastres[]` |
| — `diferencias[]` | | `DestinoDeSalidaEnEvento` + `diferenciaCentavos` + `residuoCentavos` + `tipoOriginal` (solo en una devolución de venta: el de la salida). **Conserva** `movimientoId`, `documentoId` y `diferenciaCentavos` |
| — `repartos[]` | | Los de hoy + `fecha`, `tipoDeInventario`, `porSalida[]` con la **diferencia** de cada salida, `sinSalidaCentavos` y `moduloDeOrigen` |
| — `arrastres[]` | | `deTipo`, `aTipo`, `fecha`, `diferenciaCentavos` (§CT-INV-b.7) |
| `soporte_de_faltante_completado` (nuevo) | 1 | `empresaId`, `ajusteId`, `documentoId`, `movimientoId`, `tipoDeInventario`, `fecha` (hoy), `fechaDelFaltante`, `costoCentavos` |
- **`repartos[].tipoDeInventario`** es el tipo del propio movimiento de valor, en los dos eventos y en la respuesta de
  `inventarios.ajustar_costo_de_origen`. `tipoDeLaEntrada` (aditivo) es el de la entrada: ahí va lo que no tiene salida.
- **Signo de `diferencias`:** el de hoy, positivo = la salida costó más. En una devolución de venta, positivo = entró a más costo.
- `diferencias` incluye ahora devoluciones de venta y a proveedor. Las de obra siguen rechazadas. Cultivos las ignora: no son de sus documentos (cubrirlo con una prueba).
- El evento sale si hay al menos una diferencia, un reparto **o un arrastre**. `agregarRecalculo` devuelve el `id` y guarda la fila también
  cuando solo hay arrastres (con sus conteos en 0; los checks ya lo admiten).
- **Mediador:** `inventarios.ajustar_costo_de_origen` responde en cada `repartos[]` además `tipoDeInventario`, `porSalida: PorSalida[]` y
  `sinSalidaCentavos`. Es aditivo.
- **Pregunta nueva** `contabilidad.politica_de_inventarios` (sin datos) → `{ ajusteDeLoSalido: 'segun_destino' | 'costo_de_ventas' }`, por puerto
  en Inventarios. Con Contabilidad apagada va `null` y la regla usa el valor vigente al procesar.
- Los eventos versión 1 quedan `sin_partida` (D-1). Una versión mayor que la conocida, `VersionNoSoportada`.
**CU-CT-c (2026-12-22, hecho).** El contrato se usa sin cambiar su forma. Se suman la orden `inventarios.desglosar_por_salida`
(el mismo cálculo, sin registrar) y la de solo lectura `inventarios.repartos_de_documentos` (cierres anteriores con el mes
cerrado). La política que viaja en los eventos suma `ajusteDeLoProducido`. B-P7 queda resuelto: Cultivos toma `porSalida` del
flete de un insumo ya aplicado. Detalle en «CU-CT-c hecho» de `diseno-cultivos.md`.

### CT-INV-b.6 Partidas
**Destino de cada salida** (un solo ayudante para los dos eventos, `inventarios-destinos.ts`):
| Salida | Cuenta con `segun_destino` | Con `costo_de_ventas` |
| Venta | CV(t) | CV(t) |
| Gasto, mantenimiento o consumo interno | Su concepto, o `consumo_sin_concepto` | CV(t) |
| Muestra; faltante con soporte | Su cuenta | CV(t) |
| Faltante sin soporte; retiro del dueño; donación | Su cuenta | **Su cuenta** (B-P1) |
| Obra | CC | CC |
| Otro módulo con concepto | Su gasto | Su gasto |
| Otro módulo sin concepto | Cultivos: `variacion_de_produccion_agricola`. Los demás: `salida_sin_regla_del_modulo` | Igual |
| Devolución a proveedor y lo que no tiene salida | CV(t) (C-8) | CV(t) |
El módulo con cuenta propia va en un mapa por módulo de origen, no en un `if`. **Con Cultivos apagado** el rol de su cuenta puede faltar:
`falta_enlace`, visible.
**`costo_ajustado`.** Partida principal; origen, el propio documento (`inventarios.documentos`). Con `moduloDeOrigen` que asienta lo suyo, `sin_partida`: la hace ese módulo con la respuesta de la orden.
| Caso | Debe | Haber |
| Flete con línea del libro a gasto | I(t) lo absorbido + destino de cada salida | Gasto del concepto e `iva_no_acreditable`, con `segunElOrigen` hacia la compra (A/B/C) |
| Flete con línea en el puente, o sin documento del libro | Igual | P |
| Rebaja con nota en el puente | P | I(t) lo absorbido + destino de cada salida |
| Rebaja con nota sin la marca | Los cuatro casos de la decisión 1 de C-3 (el mismo ayudante de la devolución a proveedor) | Igual |
La rebaja usa además el **mismo aviso** al registrarse: `inventarios.recepciones.avisar_nota_sin_marca`, con el mismo puerto y texto (cambia «devolución» por
«rebaja»).
**`costo_recalculado`.** Plan `partidas`, todas `accesoria` salvo el arrastre:
| Parte | Una partida por | Origen | Debe / Haber (si es positiva; negativa, al revés) |
| `diferencias` de salida | Documento de salida | Ese documento, con su fecha | Cuenta de su destino original / I(t). **No** aplica la opción: es el costo propio de esa salida |
| — devolución de venta | Su documento | Igual | I(t) / CV(`tipoOriginal`) |
| — devolución a proveedor | Su documento | Igual | CV(t) / I(t), por costo y residuo |
| `repartos` | Documento del reparto | Ese documento, con su fecha | I(t) por el cambio de lo absorbido y, con signo contrario, el destino de cada salida (con la opción). La contrapartida total no cambia: suma 0 |
| `arrastres` | Recálculo y par de tipos | `inventarios.recalculos` con `recalculoId`; **no** accesoria | I(aTipo) / I(deTipo) |
- Se saltan las `diferencias` cuyo `moduloDeOrigen` asienta lo suyo (Cultivos). Las de `repartos` **no** se saltan aunque el reparto lo ordenara
  Cultivos: los dos lados son cuentas de Inventarios y `documento_anulado` las deshace.
- `documento_anulado` cancela por el origen exacto, así que deshace la partida principal y las accesorias de ese documento.
- **Comprobación (prueba obligatoria):** Σ de lo cargado a I(t) por tipo = cambio de `saldo_valor` del kardex por tipo.
- **Fecha y ejercicio:** la fecha de la salida; con el mes cerrado, el primer día abierto. Si cambia de ejercicio, las cuentas de resultados
  son las mismas, en el año en curso, y ya lo avisa `registros_tardios_del_ejercicio_anterior`. No hace falta otro hallazgo.
- **Lo vendido con la regla de venta inactiva:** todo el evento queda `en_espera` con `regla_de_venta_pendiente`. La condición vive en
  una sola constante, compartida con `salida_por_venta`: VCJ-12 la activa en un solo lugar.
- **Obra:** ver §CT-INV-b.8.
### CT-INV-b.7 Anular después de cambiar el tipo (decisión 9)
**El problema.** Un artículo de tipo A sale por completo, pasa a tipo B y recibe existencia de B. Si se anula la salida vieja, su
partida devuelve el costo a I(A), pero esa existencia ahora se vende como B: I(A) se queda con saldo para siempre. Pasa lo mismo si se
**registra** con fecha anterior al cambio de tipo; no estaba en la decisión y se resuelve igual.
**Solución para la existencia que cruza: arrastre.** En el recorrido, con el orden del kardex del motor (`fecha`, `orden_del_dia`,
`secuencia`), una *frontera* es el punto donde un movimiento vigente, también uno de valor con cantidad 0, es de tipo
distinto del vigente anterior. `diferenciaCentavos` = `saldo_valor` nuevo en la frontera menos el guardado (0 si antes no existía). Si no es 0, un arrastre
de `deTipo` a `aTipo` con la fecha del primer movimiento del tipo nuevo. «Lo guardado» son los movimientos de antes de la operación: los vigentes menos los
nuevos, **más los que se acaban de quitar** (`recalcular` los recibe en `movimientosQuitados`). Una frontera que desaparece cuenta como 0. Varias
fronteras del mismo par y la misma fecha se suman.
Si todavía no hay movimientos del tipo nuevo no hay frontera ni arrastre: el kardex informa esa existencia con el tipo de su último movimiento y I(t)
ya coincide. El arrastre sale al registrar el primer movimiento del tipo nuevo, porque todo registro recalcula el artículo.
Ejemplo: entran 10 a Q10 (A), salen las 10, el artículo pasa a B y entran 5 a Q12. Se anula la salida: I(A) recibe Q100 y I(B) tiene Q60, pero el
kardex tiene Q160 de tipo B. Arrastre: Debe I(B) Q100, Haber I(A) Q100. Quedan I(A) 0 e I(B) Q160.
- El arrastre es de **un** recálculo; si otro cambia de nuevo la frontera, sale otro con la diferencia nueva. Por eso no es accesorio ni lo deshace
  `documento_anulado`.
| Situación, con Contabilidad activa | Qué pasa |
| Anulación directa que devuelve existencia de otro tipo, artículo **en cero** | **409** `tipo_de_inventario_distinto`: «Este movimiento es de “{tipo viejo}” y el artículo ahora es “{tipo nuevo}”. Como no tiene existencias, regrese primero el tipo y vuelva a anular.» |
| Igual, pero el artículo **ya tiene existencia** del tipo nuevo | Se permite, con el arrastre |
| La ordena otro módulo (venta, Cultivos) | Se permite siempre, con el arrastre: la operación del otro módulo no queda a medias |
| Registro con fecha anterior al cambio | Se permite, con el arrastre |
| Contabilidad apagada | Como hoy. El arrastre viaja en el evento y se procesa si se activa |
**Se aparta de la letra de la decisión 9**, que rechaza siempre; ella misma pedía resolver estos dos casos. Lo confirma B-P2. La revisión va
después de `almacen.bloquear`. La reclasificación voluntaria del tipo con existencia sigue en CT-INV-c.
### CT-INV-b.8 Parte de un ajuste que toca una obra
Al registrar el reparto o al recalcular, Inventarios agrupa por activo lo que toca a salidas con `activo_fijo_id` y pregunta
`activos-fijos.obtener_activo`:
| Activo | Qué hace |
| En construcción | Manda `activos-fijos.recibir_costo_de_inventario` con el monto con signo y `documentoDeInventarioId` = el **documento del reparto**. La partida carga CC. Al recalcular, manda la diferencia con esa misma referencia |
| En uso, dado de baja o Activos fijos apagado | No manda nada; el activo va en `obrasEnUso` y el plan es `en_espera` con el código `obra_en_uso` (decisión 6) |
- Anular el reparto avisa `inventarios.salida_por_anular` con el documento del reparto por **cada** activo. Si alguno ya se puso en uso, Activos fijos rechaza
  y no se anula nada, como hoy con la salida.
- Anular la **salida** a obra con repartos encima cambia el reparto por recálculo: la diferencia va al activo con la referencia del reparto.
  Hoy `AnularDocumento` avisa a Activos fijos **antes** de recalcular; hay que avisar **después** de enviar las diferencias. Si no, una obra de Q100
  con una rebaja de Q10 quedaría un momento en −Q10 y Activos fijos rechazaría la anulación (`CostoDeActivoNegativo`).
- Para esa diferencia hace falta el destino de una salida que ya no está vigente: por eso la función devuelve también las no vigentes, con `vigente`.
- **Límite conocido:** como el evento trae la situación congelada, `obra_en_uso` no se resuelve reprocesando. El cierre lo muestra con `pide_motivo` y el
  contador hace la partida manual. B-P3 pregunta si conviene otra cosa.
### CT-INV-b.9 Soporte que llega después
`CompletarSoporteDeAjuste` (`POST /inventarios/ajustes/:ajusteId/lineas/:lineaId/soporte-posterior`, con archivo y el mismo límite de subidas), con la misma forma en tres fases de `SubirSoporteDeAjuste`:
revisar, guardar el archivo, confirmar con candado del ajuste.
1. Ajuste `aprobado`, línea de faltante con `con_soporte = false`. Pide número **y** archivo, la misma condición de la aprobación. Si no: 409 `soporte_no_completable`.
2. Se permite con el mes de Inventarios cerrado: no mueve kardex. La fecha es hoy.
3. Guarda el soporte, `con_soporte = true` y `soporte_completado_el`; audita `corregir` en `inventarios.ajustes` con la línea como estaba.
4. `costoCentavos` = costo **actual** del movimiento menos lo corregido por errores de registro vigentes. Si es 0, guarda sin publicar.
**Regla:** Debe la cuenta que hoy tiene `faltantes_de_inventario` `con_soporte` / Haber **la cuenta que cargó** la partida
vigente del faltante, no la que hoy tiene `sin_soporte` (CU-AR, 2026-12-23; `haberDelOrigen`): se suman las líneas
«Faltante sin soporte» del documento, así un ajuste que mezcla faltantes con y sin soporte no confunde sus líneas; si un
recálculo repartió el costo entre cuentas, se abona a cada una lo que recibió, sin pasar de su saldo. Si es la misma
cuenta del Debe no hay partida; si la original está inactiva, el hecho queda con error visible. `accesoria`, origen el
documento del ajuste, `soloConPartidaVigente`. Los recálculos siguientes ya leen `conSoporte = true` de la función.
- **Gasto cuya partida es de un ejercicio anterior (CT-ORI-m, H1):** no hay partida (`sin_partida`) y el hecho lleva `aviso_codigo = soporte_de_ejercicio_anterior`. El
  gasto ya cerró: el contador decide si rectifica (B-P4).
- La parte de un flete o de una rebaja que fue a `sin_soporte` se queda ahí: es conservador con un flete, pero no con
  una rebaja. La utilidad no cambia y el contador reclasifica si el monto importa (B-P4).
- `requiere_factura` no cambia: el IVA se prueba aparte del ISR (B-P5). Es un límite de la v1: la marca la resolverá una
  persona con **INV-SF** («CT-INV-bc: respuesta del representante», decisión 3).
- Con **INV-SF** habrá también la partida contraria, «Dejar sin soporte», con el evento `inventarios.soporte_de_faltante_retirado`. En ella, dejar
  quieta la parte de un flete **no** es conservador: puede quedar en `con_soporte` sin prueba, y por eso se avisa. Además, anular un error de registro
  moverá su monto si el soporte del faltante cambió después de aprobarlo (los dos eventos suman `ajusteDeCorreccionId`, opcional).
  Completar dejará de borrar el archivo anterior y tomará el candado del artículo antes de escribir `con_soporte` y de leer el costo (`diseno-inventarios.md`,
  «INV-SF: diseño de datos», apartados G y K).
- El reporte de `lecturas-de-periodo` usa número **o** archivo; pasa a `coalesce(con_soporte, número y archivo)`, para decir lo mismo que la contabilidad.
### CT-INV-b.10 Cierre, puentes y recuperaciones
1. **Nota de un ejercicio anterior** (decisión 1 de C-3, devolución y rebaja): el resolutor, al elegir `ejercicioAnterior`, deja
   `aviso_codigo = nota_de_ejercicio_anterior`. Hallazgo de nivel `aviso`: cuenta los hechos con aviso cuya partida (`partidas.hecho_evento_id`) cae
   en el mes; sin partida, por `fecha_del_hecho`. Texto: «{n} devoluciones o rebajas corrigen notas de un año anterior: revise si el
   gasto es de otro período».
2. **Puente sin quien lo informe** (decisión 5). En `RevisorDeCuentas`, para los roles `puente_compras_de_inventario` y `puente_compras_de_activos`:
   si ningún módulo activo informó el rol y su cuenta enlazada (que no se comparó ya por otro rol) tiene saldo, hallazgo
   `puente_sin_modulo`. Se lee el enlace aunque el módulo esté apagado.
   | Caso | Nivel |
   |---|---|
   | El módulo está apagado | `pide_motivo` |
   | Activos fijos encendido, que todavía no informa su puente | `aviso` |
   Texto: «La cuenta {código} tiene Q{saldo} de compras que nadie terminó de recibir y el módulo {nombre} está apagado. Pida a soporte que lo active para recibirlas, o
   reclasifique el saldo con una partida manual.» No bloquea el cierre.
3. **`recuperacion_de_costos`** (decisión 10): llave opcional de `otros_ingresos`; sin enlace, la cuenta general. La usan **todas** las líneas que
   recuperan un costo de otro ejercicio: recepción, error de registro, cambio de marca, nota de crédito del libro, flete, y las de Cultivos (costo asignado y
   depreciación cargada). `siElOrigenAbono` suma `llave`, para comparar con la cuenta que de verdad se abonó.
   - Donaciones y sobrantes siguen en la general.
   - La ofrece **Contabilidad** en `contabilidad.llaves_de_enlace`, porque sirve a varios módulos y no depende de que uno esté activo. Una llave que dos
     respuestas repitan se muestra una vez. También por Excel. No cambia enlaces ni partidas hechas.
### CT-INV-b.11 Cambios al motor de hechos
1. `en_espera` pasa a llevar `partidas: PartidaPlanificada[]`. Se ajustan `planDesdeElInicio`, `BuscadorDeAltaPendiente`, `ResolutorDelOrigen`
   y las reglas de venta. No hay datos guardados con esa forma: el plan no se persiste.
2. **Anulados por partida:** `BuscadorDeAnulacion` quita del plan las `accesoria` cuyo origen está anulado y deja las demás. Si no queda ninguna,
   `sin_partida` con «El documento ya está anulado» (la compra conserva su texto actual). Corre **antes** de `en_espera`. Hace **una** consulta con todos los orígenes.
3. **Accesorias para el origen:** `BuscadorDelOrigen` deja de reconocerlas solo por las llaves. Toma las partidas vigentes del origen, lee sus eventos por
   `hecho_evento_id` y vuelve a planearlos para saber cuáles son `accesoria`. Sin columna nueva.
4. `ContextoDeReglas` suma `ajusteDeLoSalido` (el valor vigente, para cuando el evento trae `null`).
5. `sinIngresos` a nivel de rol en `DefinicionDeRol`, `Enlace.exigirCoherente` y `cuentasDe`.
6. **Volumen.** Un recálculo de un artículo muy movido puede hacer cientos de partidas en la transacción de quien registra. Orígenes, estados de documentos y
   enlaces se leen por lote. Prueba con 1,000 salidas afectadas; si pasa de 10 s, se avisa al coordinador antes de unir (B-P6). No se parte en segundo plano
   sin decidirlo: rompería el todo o nada.
### CT-INV-b.12 Lo menor de la revisión de CT-INV-a
| Punto | Corrección |
| Faltantes, donaciones y muestras, consumo sin concepto y deterioro admiten una cuenta de ingresos | `sinIngresos: true` en los cuatro roles, también por Excel. Los enlaces guardados no se borran; se rechazan al volver a guardarlos |
| Marca de una **nota de crédito** con el ejercicio cerrado | Lleva `segunElOrigen` del lado `debe` y compara con el último cambio de marca, no con la nota. Mismo ejercicio: `otros_ingresos` si fue lo abonado (`siElOrigenAbono`), si no el gasto. Ejercicio anterior: gasto, con el aviso de §CT-INV-b.10 |
| Marca de una nota que recogió la apertura | `apertura_por_regularizar` |
| «Más de N días» cuenta un día de más | `emitidasHasta` = fecha − (N + 1). Con 30, la de hace 30 días no sale y la de hace 31 sí |
| Línea del faltante corregido, elegida sin orden | Por `movimiento_id` |
| La regla de la marca no mira la versión | `VersionNoSoportada` si es mayor que 1 |
La venta en espera con fecha anterior al inicio contable **no** entra: es de VCJ-12.
### CT-INV-b.13 Módulos apagados, permisos, configuración, Excel y auditoría
| Apagado | Qué pasa |
| Inventarios | No hay eventos. El puente con saldo sale en el cierre |
| Contabilidad | `repartos_por_salida` se calcula igual; `ajusteDeLoSalido` va `null`; el tipo y las anulaciones, como hoy |
| Ventas | Nada queda en espera por venta |
| Activos fijos | La parte de obra: §CT-INV-b.8 |
| Cultivos u otro módulo de rubro | Sus salidas ya hechas siguen su destino; si falta el enlace, `falta_enlace` |
| Libro de compras | El flete sin documento va contra P |
- **Permisos:** ninguno nuevo. Completar el soporte, `inventarios.ajustes.aprobar` (y ver la bodega del ajuste). Los montos por salida no salen a ninguna pantalla.
- **Configuración:** `contabilidad.inventarios.ajuste_de_lo_salido` (`segun_destino` por omisión, `costo_de_ventas`), nivel empresa, `auditada` (pide motivo). Rige
  desde el cambio. Sus nombres, en `etiquetas-de-configuracion.ts`: «Según el destino de cada salida» y «Todo a costo de ventas».
- **Excel:** solo cambia la importación y exportación de enlaces (llave nueva y `sinIngresos`). `repartos_por_salida` no se importa ni exporta.
- **Auditoría:** soporte completado, `corregir`; anulaciones, como hoy; la clave, `configurar` en `contabilidad.configuracion`, que la `0025` hace permanente. Lo derivado no se audita.
  Nada borra auditoría.
### CT-INV-b.14 Pasos y pruebas
Un commit cada uno, con sus pruebas. Todo es de servidor; las pantallas (completar soporte, clave, llave nueva y textos de los hallazgos) van en un paso
aparte de frontend, **CT-INV-bc**.
1. **Inventarios:** trayectoria y `porSalida` en el motor, promedio, PEPS y cambio de método (solo dominio).
2. **Inventarios:** `0032` y su escritura por diferencias.
3. **Inventarios:** `0033`, `movimiento_id` al aprobar y la búsqueda de la corrección; `0034` y el rechazo de obra con la función.
4. **Contabilidad:** motor (`en_espera` con varias, anulados por partida, accesorias por evento, lote).
5. **Contabilidad:** `0025`, clave, pregunta `politica_de_inventarios` y `ContextoDeReglas`.
6. **Contabilidad e Inventarios, en el mismo commit:** `costo_ajustado` v2, su regla, el aviso de la rebaja, `porSalida` en la orden de origen y la obra.
7. **Igual:** `costo_recalculado` v2 y su regla.
8. **Inventarios:** arrastres y `tipo_de_inventario_distinto`.
9. **Soporte posterior:** caso de uso, ruta, evento y regla.
10. **Contabilidad:** `0026` y los hallazgos; puentes sin módulo; `recuperacion_de_costos`; lo menor de §CT-INV-b.12.
11. Pruebas de API con PostgreSQL y la de volumen.
**CU-CT-b** puede avanzar con el contrato de §CT-INV-b.5; su cierre necesita el paso 6.
Pruebas mínimas:
1. Σ `monto` + sin salida = `a_resultados`, con montos al azar, en promedio, PEPS y cambio de método; flete, rebaja y rebaja topada.
2. Flete de Q100 con la mitad consumida como gasto: Q50 a I, Q50 al concepto, gasto del flete en 0; con IVA no acreditable, cada cuenta en 0. Anularlo: todo en 0.
3. Rebaja: nota en el puente y los cuatro casos de la nota sin marca, con el aviso encendido y apagado.
4. Las dos opciones de la clave; cambiarla y reprocesar un evento anterior conserva la de entonces. Sin motivo, se rechaza.
5. Registro con fecha anterior que cambia salidas de tres documentos: tres partidas; anular uno deshace solo lo suyo; reprocesar no duplica.
6. **Usuario con una sola bodega** que recalcula salidas de otra: mismas partidas que el contador, y la obra se rechaza sin devolver el id del documento.
7. Recálculo con devolución de venta y a proveedor con residuo: I(t) = kardex por tipo.
8. Recálculo con salidas propias y de Cultivos: cada una, una sola vez.
9. Flete con una parte vendida: todo en espera; anularlo antes de VCJ-12 no deja partidas al activar la regla.
10. Obra en construcción: el costo llega al activo y se anula con el reparto; en uso, `obra_en_uso`; con Activos fijos apagado, igual. Anular la salida a obra con una rebaja encima no falla por costo negativo.
11. Tipo cambiado: los cinco casos de §CT-INV-b.7, con I(A) e I(B) iguales al kardex; dos recálculos seguidos.
12. Soporte posterior: mismo ejercicio, ejercicio anterior con aviso, mes de Inventarios cerrado, con un error de registro parcial, dos veces a la vez, y sin permiso.
13. Dos faltantes iguales en un ajuste, uno con soporte: corregir cada uno va a su cuenta. La migración `0033` empareja un ajuste ya aprobado.
14. Puente con saldo e Inventarios apagado: hallazgo; en cero, nada. Lo mismo con activos.
15. `recuperacion_de_costos` con enlace y sin él, en cada regla que la usa; también por Excel.
16. Cada fila de §CT-INV-b.12.
17. RLS: `repartos_por_salida` y la función no dan nada de otra empresa.
### CT-INV-b.15 Preguntas
Van primero a `contador-guatemala` y luego a `representante-del-usuario`. El diseño ya usa la recomendación; si cambia, solo cambia lo que dice la última columna.
| N.º | Pregunta | Opciones | Recomendación | Frena / qué cambia |
|---|---|---|---|---|
| B-P1 | Con `costo_de_ventas`, ¿el retiro del dueño y el faltante sin soporte siguen su destino? | (a) sí; (b) también a CV(t) | (a): un retiro nunca es gasto y un faltante sin soporte no se deduce; en CV(t) se deducirían los dos | Paso 6; una fila del ayudante |
| B-P2 | Anular con el tipo cambiado: ¿se acepta el arrastre cuando hay existencia del tipo nuevo o lo ordena otro módulo? | (a) sí; (b) rechazar siempre | (a): con (b) una venta queda sin poder anularse | Paso 8 |
| B-P3 | Parte de un flete para una obra que ya está en uso | (a) `obra_en_uso` y partida manual (decisión 6); (b) rechazar el registro del flete; (c) llevarla sola a gasto | (a) por ser lo decidido. Aviso: también detiene la parte absorbida de ese flete, no solo la de la obra | No frena |
| B-P4 | Soporte que llega en otro ejercicio, y la parte de un flete que ya estaba en `sin_soporte` | (a) no mover y avisar; (b) reclasificar en el año en curso | (a): reclasificar bajaría el gasto no deducible de un año que no es el del faltante | Paso 9 |
| B-P5 | ¿Completar el soporte cambia si el faltante exige factura? | (a) no, solo avisar; (b) recalcularlo | (a), como límite de la v1: la marca la resuelve una persona (INV-SF). Para el IVA rige el art. 5 del AG 5-2013; el art. 14 del AG 213-2013 es solo del ISR | No frena |
| B-P6 | Si un recálculo grande tarda demasiado | (a) aceptarlo; (b) contabilizarlo después, visible como pendiente | Medir primero (paso 11) | No frena |
| B-P7 | ¿`variacion_de_produccion_agricola` recibe la parte de un flete de un insumo ya aplicado? | (a) sí; (b) al costo en proceso, si el ciclo sigue abierto | (a) solo en la v1: Cultivos todavía no toma esa parte y cargar «en proceso» sin su auxiliar lo descuadraría (paso CU-CT-c) | Paso 6; coordinar con CU-CT-b |
### CT-INV-b: respuesta del representante (2026-12-22)
**Respuesta del representante del usuario (2026-12-22), preguntas B-P1 a B-P7 y hallazgos de la revisión.** El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya. Precisa decisiones que eran del representante: la 6 de «CT-INV: respuesta del representante» y las 9 y 10 de «CT-INV-a: respuesta del representante a los hallazgos de la revisión». Con los dictámenes de abajo queda cumplida la consulta a los especialistas que pedía §CT-INV-b.15.
#### Resumen de los dictámenes
**`contador-guatemala` (2026-12-22): correcto con ajustes.**
- Confirma B-P2, B-P3 y B-P5. En B-P6 no ve problema contable y lo deja a `arquitecto-de-datos`.
- B-P1: el retiro no se deduce (Decreto 10-2012, art. 23 lit. i y j) y el faltante pide pérdida comprobada (art. 21 num. 17). Agrega la **donación**, que tiene límite y requisitos (art. 21 num. 22).
- B-P4: correcto, pero el aviso debe verse en el cierre.
- B-P7: se acepta solo como límite de la v1. El fundamento del diseño era incorrecto: la decisión 3 de CU-CT trata de la cosecha que salió a otro módulo, no del flete de un insumo aplicado.
- Frenan la unión: el orden del arrastre, el tipo de lo absorbido y la llave `recuperacion_de_costos`.
- Certeza: la ley se leyó en transcripciones y el art. 14 del AG 213-2013 en fuente secundaria. **No se citan artículos en pantalla** hasta cotejar los textos oficiales.
**`arquitecto-de-datos` (2026-12-22): sin migración, columna ni índice nuevos.**
- Lo absorbido va al tipo del **propio movimiento de valor**. Con eso, fronteras completas y el orden del kardex, I(t) coincide siempre con el kardex.
- B-P6: no acepta los 13 s. `ProcesarEventos` toma un candado de **toda la empresa** (`contabilidad.contabilizar:<empresa>`) y la espera máxima por bloqueo es de 5 s: si se retiene más, una compra, un cobro o una planilla de la misma empresa puede fallar.
- B-P2: de acuerdo, si antes se corrigen el orden y el tipo de lo absorbido.
- La llave de recuperación solo necesita declararse opcional en el rol.
#### Decisiones
| N.º | Decisión (predeterminado) | Configurable por empresa | Fijo, y por qué |
1. **B-P1. Lo que nunca va a costo de ventas.**
   - La causa `donacion` entra en `cuentaFija` de `inventarios-destinos.ts`, junto al retiro y al faltante sin soporte.
   - La **muestra** y el faltante con soporte sí van a CV(t) con `costo_de_ventas`.
   - En la tabla de §CT-INV-b.6, la donación pasa a la fila «Su cuenta / Su cuenta».
   - Ayuda de la clave (CT-INV-bc): «Si tiene rentas exentas o gastos no deducibles, use “Según el destino de cada salida”».
2. **B-P2. Anular con el tipo cambiado.**
   - 409 `tipo_de_inventario_distinto` solo en la anulación directa con el artículo en cero: ahí el usuario sí puede regresar el tipo. En los demás casos se permite con el arrastre.
   - La decisión 9 queda precisada así. Rechazar siempre dejaría ventas que nadie puede anular.
   - **Condición para unir:** las decisiones 3 y 4.
3. **Orden del arrastre. Frena la unión. Fijo.**
   - El arrastre usa el mismo orden del kardex que el motor (`fecha`, `orden_del_dia`, `secuencia`), también para los movimientos quitados. No se escribe un segundo criterio de orden.
   - Comprar, vender y corregir el mismo día es lo normal en una finca o un comercio.
4. **Flete o rebaja posterior al cambio de tipo. Frena la unión. Fijo.**
   - Lo **absorbido** se carga a I(tipo del propio movimiento de valor), que ya se guarda en `movimientos.tipo_de_inventario`. No se usa el tipo de la entrada original.
   - Las fronteras cuentan **todos** los movimientos vigentes, también los de cantidad 0.
   - Lo **ya salido** sigue el tipo y el destino de cada salida.
   - Lo que no tiene salida (el exceso de una rebaja topada) sigue en CV(tipo de la entrada), con el campo aditivo `tipoDeLaEntrada`.
   - `repartos[].tipoDeInventario` significa desde ahora el tipo del movimiento de valor, en los dos eventos y en la respuesta de `inventarios.ajustar_costo_de_origen`. CU-CT-b lo lee así.
   - El contador lo describió como «el tipo vigente en esa posición». Se toma la forma del arquitecto porque cumple la misma igualdad con el kardex y no obliga a corregir partidas hechas. Se acepta que un flete con fecha anterior al cambio, registrado después, deje dos arrastres que se compensan.
   - En el ejemplo de la revisión: Debe I(B) Q50, I(A) en 0.
   - Se corrigen §CT-INV-b.5, .6 y .7.
5. **B-P3. Flete de una obra ya en uso.**
   - No se rechaza, porque la factura existe. Tampoco se lleva solo a gasto, porque puede ser algo que se deprecia.
   - El detalle del hecho dice cuánto es de la obra, cuánto del inventario y cuánto de lo ya salido, porque se detiene todo el documento.
   - Aviso al registrar (CT-INV-bc; textos cambiados el 2026-12-23): con Contabilidad, «Parte de este costo es de una obra que ya está en uso o se dio de baja. Se guarda, pero su contador debe hacer la partida»; el de la rebaja y el de solo Activos fijos, en `diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-SF, revisión del código», punto 4.
   - La ayuda dice tres cosas:
     - la partida manual cubre **todo** el documento;
     - la parte de la obra se reconoce una sola vez: si se suma al activo, se registra como costo posterior y la partida manual la lleva al puente de compras de activos;
     - si después se anula el flete, hay que reversar esa partida manual.
   - Una prueba asegura que reprocesar el hecho no lo contabiliza por segunda vez.
6. **B-P4. Soporte que llega en otro ejercicio.**
   - Manda el ejercicio de la partida que cargó el gasto (CT-ORI-m, H1; confirmado por el representante el 2026-12-23). Antes se comparaba con `fechaDelFaltante`.
   - **Cambio antes de unir:** el cierre cuenta también `soporte_de_ejercicio_anterior`, en un hallazgo aparte, nivel `aviso`, por `fecha_del_hecho`: «{n} faltantes o pérdidas de un año anterior recibieron su soporte: revise con su contador si cambia lo deducible de ese año y si debe rectificar la declaración» (texto de CU-AR, 2026-12-23; antes hablaba solo de faltantes). La respuesta de completar el soporte también lo informa.
   - La parte de un flete o de una rebaja que ya fue a `sin_soporte` se queda ahí. Se corrige el motivo en §CT-INV-b.9: es conservador con un flete, pero no con una rebaja. La utilidad no cambia, y el contador reclasifica si el monto importa.
   - Ayuda (CT-INV-bc): «Un acta hecha después puede no servir para el ISR. Consulte a su contador». «Con soporte» nunca se muestra como «deducible».
   - Mejora posterior, no frena: guardar la fecha del soporte.
7. **B-P5. Factura del faltante.**
   - Aviso solo si la empresa genera débito fiscal y `requiere_factura = true`: «El soporte no cambia el IVA. Si fue robo, caso fortuito o fuerza mayor, revise con su contador si aún debe facturarlo».
   - *Reemplazada por «CT-INV-bc: respuesta del representante»: la referencia del IVA es el art. 5 del AG 5-2013 (el art. 14
     del AG 213-2013 es solo del ISR), los textos son los de su decisión 1 y la marca la resuelve una persona (INV-SF).*
8. **B-P6. Volumen. Frena la unión.**
   - No se pasa a segundo plano. Se reduce en este orden, hasta llegar a la meta:
     1. compartir en todo el evento los enlaces, las cuentas, los períodos bloqueados y el primer día abierto;
     2. reservar los números en bloque por año, sin huecos;
     3. insertar partidas y líneas por tandas.
   - Medidas con 1,000 salidas y la máquina sin carga:
     | Medida | Meta | Frena la unión |
     |---|---|---|
     | Tiempo con el candado de contabilizar | Hasta 3 s | Más de 5 s |
     | Operación completa | Hasta 6 s | Más de 10 s |
   - Queda en el repositorio un **guion de medición** que se corre a mano e informa Inventarios y Contabilidad por separado. El resultado se anota aquí.
   - En la suite va una prueba que cuenta **consultas** con 10 y con 100 salidas. No mide segundos.
   - Si después de los lotes no se cumple, vuelve al representante. El contador ya dejó las condiciones para diferirlo: misma fecha contable, pendiente visible, mes que no se puede cerrar con pendientes, todo o nada por recálculo y la anulación espera a su alta.
   - En CT-INV-bc, la pantalla muestra que sigue trabajando y no deja enviar dos veces.
9. **B-P7. Flete de un insumo ya aplicado.**
   - En la v1 va a `variacion_de_produccion_agricola`: Cultivos todavía no toma esa parte, y cargar «en proceso» sin su auxiliar lo descuadraría.
   - Se corrige el fundamento en §CT-INV-b.15: no es la decisión 3 de CU-CT.
   - **Paso nuevo CU-CT-c**, después de CU-CT-b y **antes del primer cliente que use Cultivos, Inventarios y Contabilidad**. Cultivos toma `porSalida` de `costo_ajustado` y de los repartos recalculados: con el ciclo abierto, al ciclo o a la plantación en formación; con el ciclo cerrado, a variación. Contabilidad cambia en el mismo paso. Es regla fija, igual que hoy el recálculo. Lo planifica `arquitecto-de-datos`.
   - A la finca le importa el costo real de la siembra, y hoy un recálculo entra al ciclo abierto y el flete no.
   - El aviso temporal que se pidió aquí («…No sumará al costo de la siembra») y su ayuda **se retiraron** (respuesta del representante a la revisión de CU-CT-c, P9, 2026-12-23): con CU-CT-c el flete sí suma a la siembra. Queda la ayuda del costo adicional con soporte escrito (paso CU-CT-g): «Si este costo ya se asignó directo a una producción (por ejemplo, el flete de la materia prima), no lo registre también aquí.»
10. **Llave `recuperacion_de_costos`. Frena la unión.**
    - `otros_ingresos` declara una llave **opcional**. Sin enlace propio usa la cuenta general y nunca deja un hecho en `falta_enlace`.
    - Se acepta solo esa llave conocida, no texto libre, y solo con cuentas de resultados acreedoras.
    - Se puede guardar, listar e importar o exportar por Excel. No cambia enlaces ni partidas hechas.
    - Donaciones recibidas y sobrantes siguen en la general. El sistema no decide si paga ISR, en ningún régimen.
#### Pruebas que se exigen antes de unir
- **Kardex contra mayor (7 y 11):** I(t) = `valorPorTipo` para cada tipo y en **cada fecha de corte**, con los meses abiertos. Incluye:
  - operaciones al azar, con varios movimientos el mismo día, en promedio y en PEPS;
  - los cinco casos de §CT-INV-b.7 y los ejemplos de la revisión;
  - flete antes y después del cambio de tipo, rebaja, devoluciones y anulación;
  - el único movimiento del tipo nuevo es el de valor.
- **Sin duplicar (5 y 8):** tres documentos, anular uno y reprocesar; salidas propias y de Cultivos, una sola vez cada una.
- **Alcance (6):** usuario de una sola bodega, y rechazo de obra sin devolver el id.
- **Reglas (2, 3 y 4):** IVA no acreditable con cada cuenta en cero; los cuatro casos de la rebaja, con el aviso encendido y apagado; la clave congelada y el motivo obligatorio; retiro, faltante sin soporte y donación con `costo_de_ventas`.
- **Venta y obra (9 y 10):** flete vendido y anulado antes de VCJ-12; anular la salida a obra con una rebaja encima; Activos fijos apagado; `obra_en_uso` reprocesado.
- **Soporte (12):**
  - mismo ejercicio: Debe `con_soporte` / Haber `sin_soporte` por el costo vigente menos los errores de registro;
  - ejercicio anterior: sin partida y con el aviso visible en el cierre;
  - mes de Inventarios cerrado, dos veces a la vez y sin permiso.
- **Resto (13 a 17):** dos faltantes iguales y el emparejamiento de la `0033`; puente con saldo y módulo apagado, por la API; la llave de recuperación con enlace y sin él, y por Excel; cada fila de §CT-INV-b.12; RLS.
- **Motor de hechos:** `sinAnulados`, `sinAccesorias`, `contarNotasDeEjercicioAnterior`, el conteo del soporte y `RevisorDePuentes` (enlace, saldo y cuenta ya comparada).
#### Por qué
- Se sigue a los especialistas, que traen argumentos y coinciden en el resultado.
- Es conservador con el impuesto y no cambia ejercicios cerrados ni partidas hechas.
- Se avisa donde el riesgo es bajo y se bloquea donde se rompe un control.
- Las cuentas y la clave quedan por empresa, sin suponer rubro ni régimen.
- No se escala: no hay gasto ni nada irreversible, y ninguna decisión del dueño cambia. CU-CT-c es un paso de un módulo que ya existe.
**Al anotar esto:**
- quitar de «Pendiente» la línea de B-P1 a B-P7;
- corregir en «CT-INV-b: hecho» las líneas del aviso de soporte y del volumen;
- actualizar la fila CT-INV-b y sumar a CT-INV-bc los textos de las decisiones 1, 5, 6, 7 y 8;
- agregar la fila CU-CT-c en `diseno-cultivos.md`, con el aviso y la ayuda de la decisión 9;
- anotar en `docs/PLAN.md` y `docs/DONDE-QUEDAMOS.md` que CU-CT-c va antes del primer cliente que use Cultivos, Inventarios y Contabilidad.
**Resultado de la medición (2026-12-22).** `contabilidad-volumen-de-recalculo.api.prueba.ts` con `MEDIR_SALIDAS=1000`
(1,000 salidas, cada una en su documento; 22 núcleos, con carga media de 5 a 7 por otros agentes): con el candado de
contabilizar **0.6 s** (meta 3 s), operación completa **0.8 s** (meta 6 s). Contabilidad tarda 0.6 s y el resto, 0.2 s.
Contabilidad hace las mismas 39 consultas con 10 y con 100 salidas; en la suite se comprueba eso, sin medir segundos.
## CT-INV-b: hecho (2026-12-22, servidor)
Migraciones: Inventarios `0032_ct_inv_repartos_por_salida`, `0033_ct_inv_movimiento_y_soporte_del_ajuste` y
`0034_ct_inv_destinos_de_movimientos`; Contabilidad `0025_ct_inv_configuracion_permanente` y `0026_ct_inv_aviso_del_hecho`
(eran `0023` y `0024`; CT-ORI-b se unió antes).
**Decisiones tomadas al programar**
- La función `inventarios.destinos_de_movimientos` devuelve además `uso_de_la_obra`: define la clase del costo que recibe el
  activo. No viaja en los eventos.
- `soporte_no_completable` y `tipo_de_inventario_distinto` son 409 (familia `RecursoEnUso`), como pide el diseño.
- El número del soporte posterior va en `?soporteNumero=`; sin él se usa el de la línea. El cuerpo lleva solo el archivo.
- «Contabilidad activa», para rechazar una anulación con el tipo cambiado, se sabe por la respuesta de
  `contabilidad.politica_de_inventarios`.
- Un traslado no cambia de cuenta: sus diferencias no hacen partida y, en un reparto, su parte sigue en el inventario del tipo.
- Lo vendido espera a la regla de venta también en `costo_ajustado`, con la misma constante (`REGLA_DE_VENTA_ACTIVA`).
- La marca puesta a una nota de crédito carga el gasto y lo resuelve según dónde quedó la nota (§CT-INV-b.12).
- El cierre cuenta `soporte_de_ejercicio_anterior` en un hallazgo aparte y la respuesta de completar el soporte lo avisa.
- Las partidas de un evento se guardan por tandas, con los números en bloque por año.
**Volumen (B-P6):** cumple las metas (ver «Resultado de la medición» arriba). Los 13 s de la primera medición eran sin
tandas.
- CT-INV-bc (pantallas).
- CU-CT-c, antes del primer cliente que use Cultivos, Inventarios y Contabilidad; usa `porSalida` de §CT-INV-b.5.
- Cotejar con los textos oficiales los artículos de los dictámenes antes de citarlos en pantalla.

## CT-ORI-c: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para el paso CT-ORI-c (§15). Cumple la decisión 4 de la «Respuesta del representante del usuario
(2026-12-22): CT-ORI-b, hallazgos de la revisión». Falta que lo valide `contador-guatemala` (C-1 y C-2, al final).

El SQL de esta sección se probó en bases temporales con las migraciones de `268de4f3` (PostgreSQL 16.15), ya borradas: un borrador de
prueba por la API con los casos marcados «(probado)», y 66 archivos de pruebas existentes de Activos fijos, Contabilidad, Cultivos y el core con los
disparadores puestos, todos en verde. No se probó la concurrencia.

### En breve

- **No hay tablas, columnas ni índices nuevos.** Tampoco cambian RLS, privilegios, permisos, configuración, Excel ni auditoría permanente.
- **La protección va en la base**, como en CT-ORI: tres disparadores sobre tablas de Activos fijos, en una migración `--custom` de
  Contabilidad (`0027_ct_ori_c_hechos_de_la_apertura`). Valen con Contabilidad apagada y por cualquier camino.
- **Core:** dos mensajes nuevos de `AR011`.
- **Contabilidad:** una corrección en la consulta de las partidas registradas tarde. Sin ella, un caso que este paso debía cerrar
  descuadra al rearmar la apertura.
- **Activos fijos no cambia.** El cliente tampoco: el error ya se muestra con su mensaje.

### Lo encontrado en el código

| # | Hallazgo | Consecuencia en el diseño |
|---|---|---|
| 1 | Al anular un activo de origen, `RepositorioActivos.eliminar` borra primero tramos, costos y traslados, y al final el activo | Cuando se borra el activo ya no hay costos que mirar. El disparador usa la fecha de adquisición, que en `RecibirActivoDeOrigen` es la misma del costo y no se puede editar con el activo en uso |
| 2 | Los tres casos de uso escriben antes de publicar su evento | Un disparador inmediato ve la partida todavía vigente. Uno diferido la vería ya deshecha |
| 3 | Un **terreno** de la carga inicial se puede quitar de uso: no tiene tramos y el rechazo de `QuitarDeUso` los busca. Nunca tuvo evento de puesta en uso | Sin evento, la hora del registro es la de creación de la fila |
| 4 | `AnularInventario` solo anula un conteo en curso, que todavía no tiene bajas | Hoy ese camino no existe. Si se agrega, pasará por `bajas` y quedará protegido |
| 5 | Una puesta en uso registrada tarde y quitada con su mes ya cerrado deja una reversa con fecha de hoy. Al rearmar la apertura se anula la original y **la reversa sigue viva** | El activo queda dos veces en construcciones y en negativo en su clase. Se corrige en el paso 3 |

El hallazgo 5 es el que «Fuera de este paso», punto 1, de CT-ORI-b dejaba para CT-ORI-c. No se resuelve bloqueando, porque la decisión 4
permite deshacer lo registrado tarde: se corrige la cancelación.

### Opciones y elección

| Tema | Opción elegida | Descartadas |
|---|---|---|
| Dónde se protege | Disparadores en las tablas de Activos fijos | Un aviso por el mediador: no llega con Contabilidad apagada. Que Activos fijos consulte a Contabilidad: ningún módulo depende de ella (§0) |
| Cuándo se registró el hecho | La hora de su evento (`core.registro_de_eventos.ocurrido_en`), la misma que usa `planDesdeElInicio`; si no hay evento, `creado_en` | Solo `creado_en`: es la hora de la base, que puede ir corrida respecto de la que se guarda en `iniciada_en` |
| Cómo saber si el costo estaba en la apertura | La regla del corte de la cuadratura, escrita en SQL | Una foto de los activos que entraron: tabla nueva que repetiría lo que ya guardan las partidas |
| Alta de origen | Disparador al borrar el activo, solo si tiene `modulo_de_origen` | Al borrar sus costos: también se borran al corregir un saldo inicial |

### Qué protege cada disparador

| Tabla | Cuándo se dispara | Fecha del hecho | Evento que da la hora | Partida propia |
|---|---|---|---|---|
| `activos_fijos.bajas` | `estado` deja de ser `vigente` (baja, venta y cada componente) | `bajas.fecha` | `activo_dado_de_baja` o `activo_vendido`, por `bajaId` | Documento = la baja |
| `activos_fijos.activos` | `fecha_de_inicio_de_uso` pasa a nula | La que tenía | El último `activo_puesto_en_uso`, por `activoId` | Documento = el activo |
| `activos_fijos.activos` | Se borra un activo con `modulo_de_origen` | `fecha_de_adquisicion` | `activo_capitalizado`, por `activoId` | Documento = `origen_id`, de un recurso de `modulo_de_origen` |

Los tres son `AFTER … FOR EACH ROW` e inmediatos. **Se rechaza si se cumple todo:**

1. `inicios.iniciada_en` tiene valor y la fecha del hecho es **anterior** a `inicios.fecha`.
2. El hecho se registró antes de `iniciada_en`. Con la misma hora se considera tardío, igual que en `planDesdeElInicio`.
3. El activo es `tipo_de_registro = 'activo'`.
4. En la baja, la venta y la puesta en uso: al corte el activo tenía saldo que la apertura recogió, sea costo (al menos uno
   contaba el día anterior al inicio) o depreciación acumulada contable (una cuota vigente de un mes hasta el corte, cerrado
   antes de `iniciada_en`).
5. No tiene partida propia vigente: contabilizada, no reversa y sin reversa viva.

La condición 4 aplica también a la baja y a la venta. Si todo el costo se capitalizó después del corte y no hay depreciación
acumulada recogida, deshacer la baja no cambia el auxiliar de ese día (C-1). La consulta de las cuotas la definió el
programador sobre la regla de la respuesta: une `cuotas` con `cierres` por empresa y mes, y cuenta los meses anteriores al
mes del inicio (con un inicio a mitad de mes, los meses completos, como `corteContable`). En el alta de origen no hace falta: su costo es siempre mayor que cero y de la fecha de adquisición.

**No se tocan** anular costos, mejoras o divisiones, ni borrar el activo que creó una división: no tiene `modulo_de_origen`.

### Contabilidad: disparadores (migración `--custom` `0027_ct_ori_c_hechos_de_la_apertura`)

Se genera con `npm run bd:generar -w servidor -- contabilidad ct_ori_c_hechos_de_la_apertura --custom`. `usaTablasDe: ['activos-fijos']`
ya está declarado; se amplía su comentario en `modulo.ts`. El archivo va tal como sigue:

```sql
-- CT-ORI-c: no se deshace una baja, una venta, una puesta en uso ni un alta entregada por otro módulo que recogió la
-- apertura (`docs/modulos/diseno-contabilidad.md`, «CT-ORI-c: diseño de datos»): el auxiliar cambiaría y el mayor no.
--
-- Rechaza si el hecho es anterior al inicio, se registró antes de armar la apertura y no tiene partida vigente. La baja,
-- la venta y la puesta en uso, solo si la apertura recogió costo o depreciación acumulada contable del activo. Toma el
-- candado de contabilizar para no deshacer mientras otra transacción arma la apertura. Es inmediato (no diferido): mira la
-- partida antes de que Contabilidad la deshaga. Vale también con Contabilidad apagada.
CREATE FUNCTION contabilidad.exigir_fuera_de_la_apertura(
  la_empresa uuid, la_fecha date, registrado timestamptz, el_modulo text, el_documento uuid, activo_con_costo uuid
) RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  el_inicio contabilidad.inicios%ROWTYPE;
  codigo text := 'movimiento_en_la_apertura';
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('contabilidad.contabilizar:' || la_empresa::text, 0));
  SELECT i.* INTO el_inicio FROM contabilidad.inicios i WHERE i.empresa_id = la_empresa;
  IF NOT FOUND OR el_inicio.iniciada_en IS NULL
     OR la_fecha >= el_inicio.fecha OR registrado >= el_inicio.iniciada_en THEN
    RETURN;
  END IF;
  -- El saldo del activo al corte: el costo que contaba el día anterior al inicio, con la regla de la cuadratura
  -- (`costoSql`, «del_asiento»), o la depreciación contable de sus meses hasta el corte cerrados antes de armar la apertura.
  -- `activo_con_costo` solo es nulo en el alta de origen, que siempre tiene costo.
  IF activo_con_costo IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM activos_fijos.costos c
      LEFT JOIN activos_fijos.mejoras m ON m.id = c.mejora_id
     WHERE c.activo_id = activo_con_costo AND c.empresa_id = la_empresa
       AND CASE WHEN c.mejora_id IS NOT NULL THEN m.fecha
                WHEN c.origen IN ('linea_de_compra', 'manual') THEN (c.creado_en AT TIME ZONE 'America/Guatemala')::date
                ELSE c.fecha END < el_inicio.fecha
       AND (c.estado = 'vigente' OR (c.origen <> 'division'
            AND (c.anulado_en AT TIME ZONE 'America/Guatemala')::date >= el_inicio.fecha))
  ) AND NOT EXISTS (
    SELECT 1 FROM activos_fijos.cuotas q
      JOIN activos_fijos.cierres k ON k.empresa_id = q.empresa_id AND k.periodo = q.periodo
     WHERE q.activo_id = activo_con_costo AND q.empresa_id = la_empresa AND q.libro = 'contable' AND q.vigente
       AND q.monto > 0 AND q.periodo < pg_catalog.date_trunc('month', el_inicio.fecha::timestamp)::date
       AND k.cerrado_en < el_inicio.iniciada_en
  ) THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM contabilidad.partidas p
     WHERE p.empresa_id = la_empresa AND p.origen_documento_id = el_documento
       AND pg_catalog.starts_with(p.origen_modulo, el_modulo || '.')
       AND p.estado = 'contabilizada' AND p.reversa_de_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM contabilidad.partidas r WHERE r.reversa_de_id = p.id AND r.estado <> 'anulada')
  ) THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM contabilidad.partidas a
     WHERE a.empresa_id = la_empresa AND a.tipo = 'apertura' AND a.origen_modulo = 'activos-fijos'
       AND a.estado = 'contabilizada'
  ) THEN
    -- El alta de origen se corrige desde el módulo que registró el activo, y su mensaje lo dice.
    codigo := CASE WHEN activo_con_costo IS NULL THEN 'alta_incluida_en_la_apertura'
                   ELSE 'movimiento_incluido_en_la_apertura' END;
  END IF;
  RAISE EXCEPTION '%', codigo
    USING ERRCODE = 'AR011', DETAIL = pg_catalog.to_char(la_fecha, 'DD/MM/YYYY');
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.exigir_fuera_de_la_apertura(uuid, date, timestamptz, text, uuid, uuid) FROM PUBLIC;--> statement-breakpoint
CREATE FUNCTION contabilidad.proteger_baja_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM activos_fijos.activos a WHERE a.id = NEW.activo_id AND a.tipo_de_registro = 'activo') THEN
    RETURN NULL;
  END IF;
  PERFORM contabilidad.exigir_fuera_de_la_apertura(NEW.empresa_id, OLD.fecha,
    coalesce((SELECT e.ocurrido_en FROM core.registro_de_eventos e
               WHERE e.empresa_id = NEW.empresa_id
                 AND e.nombre IN ('activos-fijos.activo_dado_de_baja', 'activos-fijos.activo_vendido')
                 AND e.datos ->> 'bajaId' = NEW.id::text LIMIT 1), OLD.creado_en),
    'activos-fijos', NEW.id, NEW.activo_id);
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_baja_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_baja_de_la_apertura AFTER UPDATE OF estado ON activos_fijos.bajas
  FOR EACH ROW WHEN (OLD.estado = 'vigente' AND NEW.estado <> 'vigente')
  EXECUTE FUNCTION contabilidad.proteger_baja_de_la_apertura();--> statement-breakpoint
CREATE FUNCTION contabilidad.proteger_uso_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM contabilidad.exigir_fuera_de_la_apertura(NEW.empresa_id, OLD.fecha_de_inicio_de_uso,
    coalesce((SELECT e.ocurrido_en FROM core.registro_de_eventos e
               WHERE e.empresa_id = NEW.empresa_id AND e.nombre = 'activos-fijos.activo_puesto_en_uso'
                 AND e.datos ->> 'activoId' = NEW.id::text ORDER BY e.numero DESC LIMIT 1), OLD.creado_en),
    'activos-fijos', NEW.id, NEW.id);
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_uso_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_uso_de_la_apertura AFTER UPDATE OF fecha_de_inicio_de_uso ON activos_fijos.activos
  FOR EACH ROW WHEN (OLD.tipo_de_registro = 'activo' AND OLD.fecha_de_inicio_de_uso IS NOT NULL
                     AND NEW.fecha_de_inicio_de_uso IS NULL)
  EXECUTE FUNCTION contabilidad.proteger_uso_de_la_apertura();--> statement-breakpoint
-- El activo que entregó otro módulo se borra después de sus costos: su costo es de la fecha de adquisición. Si lo que se
-- borra es la empresa entera, su fila ya no está y no se protege nada.
CREATE FUNCTION contabilidad.proteger_alta_de_la_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM core.empresas m WHERE m.id = OLD.empresa_id) THEN
    RETURN NULL;
  END IF;
  PERFORM contabilidad.exigir_fuera_de_la_apertura(OLD.empresa_id, OLD.fecha_de_adquisicion,
    coalesce((SELECT e.ocurrido_en FROM core.registro_de_eventos e
               WHERE e.empresa_id = OLD.empresa_id AND e.nombre = 'activos-fijos.activo_capitalizado'
                 AND e.datos ->> 'activoId' = OLD.id::text ORDER BY e.numero LIMIT 1), OLD.creado_en),
    OLD.modulo_de_origen, OLD.origen_id, NULL);
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_alta_de_la_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER contabilidad_proteger_alta_de_la_apertura AFTER DELETE ON activos_fijos.activos
  FOR EACH ROW WHEN (OLD.modulo_de_origen IS NOT NULL AND OLD.tipo_de_registro = 'activo')
  EXECUTE FUNCTION contabilidad.proteger_alta_de_la_apertura();
```

Detalles que no se deben cambiar:

1. **`exigir_fuera_de_la_apertura` no es `security definer`.** Solo la llaman las otras tres, que sí lo son, y corre como su dueño.
2. **El candado va antes de leer el inicio**, y es el mismo de `tomarCandadoDeContabilizar`. Si otra transacción está armando la apertura, esta
   espera y después lee la `iniciada_en` nueva.
3. **La regla del costo repite `costoSql`** (`activos-de-reporte.drizzle.ts`, `del_asiento`). `< el_inicio.fecha` equivale a «hasta el día
   anterior», y `>=` a «después de ese día». Se agrega en el comentario de `costoSql` que la `0027` la repite.
4. **El orden de las condiciones importa.** La partida se busca al final, solo cuando ya se va a rechazar. `partidas_origen_idx` sirve para
   esa búsqueda y `costos_activo_estado_idx` para la del costo (comprobado con `explain`).
5. **La empresa sale de la fila** (`NEW` u `OLD`), que ya pasó por la RLS.

**Borrado completo de una empresa (probado).** La cascada borra primero la fila de `core.empresas`. El disparador del alta no la encuentra y
termina sin tomar el candado. Los otros dos no se disparan con `DELETE`.

### Mensajes (core)

En `errores-de-origen-protegido.ts`. `DETAIL` trae `dd/mm/aaaa`; el parámetro `mes` del constructor y de `MENSAJES` pasa a llamarse `detalle`,
porque ahora puede ser un mes o un día. Se actualiza el TSDoc de `PROTECCION_DEL_ORIGEN`. Se responde con 422, como los demás.

| Código | Cuándo | Mensaje |
|---|---|---|
| `alta_incluida_en_la_apertura` | Hay apertura vigente de Activos fijos y se deshace el alta de un activo que entregó otro módulo | «La apertura de la contabilidad ya incluye este activo del dd/mm/aaaa, por eso no se puede deshacer su registro. Para corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corríjalo en el módulo que lo registró y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo corregirlo en el período abierto.» |
| `movimiento_incluido_en_la_apertura` | Hay apertura vigente de Activos fijos (baja, venta y puesta en uso) | «La apertura de la contabilidad ya incluye este movimiento del dd/mm/aaaa, por eso no se puede deshacer. Para corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corrija el activo en Activos fijos y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo corregirlo en el período abierto.» |
| `movimiento_en_la_apertura` | No la hay | «Este movimiento del dd/mm/aaaa es anterior al inicio de la contabilidad y la apertura ya se armó, por eso no se puede deshacer. Consulte al contador cómo corregirlo.» |

Los dos de movimiento son los textos de la decisión 4, sin cambios; el del alta es el de P-1 = b. El error no trae montos ni nombra el activo. Al anular desde el módulo de origen llega el mismo
mensaje: la orden corre en la transacción de quien la pide y se deshace todo.

### Contabilidad: la reversa de una puesta en uso tardía (paso 3)

`ConsultasDeAperturaDrizzle.registradasTarde` anula las reversas de una tardía solo si su hecho también es anterior al inicio. Las demás
siguen, porque deshacen algo que la apertura trae. Con «quitar de uso» no es así: el activo no guarda que estuvo en uso y la apertura nueva lo
trae ya en construcción, así que su reversa sobra.

**Regla nueva:** también se anulan las reversas de una tardía cuyo hecho es `activos-fijos.activo_devuelto_a_construccion`, con cualquier
fecha. Reemplaza el `WHERE` de la consulta de fuera; `idsDeLasTardias` no cambia:

```ts
and(
  eq(partidas.estado, 'contabilizada'),
  eq(hechos.estado, 'contabilizado'),
  or(
    and(inArray(partidas.id, tardias), lt(hechos.fechaDelHecho, fechaDeInicio)),
    and(
      inArray(partidas.reversaDeId, tardias),
      or(lt(hechos.fechaDelHecho, fechaDeInicio), eq(hechos.nombre, 'activos-fijos.activo_devuelto_a_construccion')),
    ),
  ),
)
```

- Probado con un costo de Q1,000.00: sin el cambio, al rearmar aparecen −Q1,000.00 en la clase y +Q1,000.00 en construcciones; con él, la
  cuadratura queda igual que antes de rearmar.
- El hecho queda `anterior_al_inicio`, como las demás tardías, y cada partida anulada deja su auditoría.
- Si el mes de la reversa está cerrado, la reapertura de la carga se rechaza, como hoy.
- `AperturasEnMemoria` (dobles) sigue la misma regla, y se corrige el TSDoc de `CancelarAperturas`.

### Concurrencia

| Caso | Cómo se resuelve |
|---|---|
| Deshacer mientras otro arma la apertura | El disparador espera el candado y luego ve la apertura armada: rechaza |
| Armar mientras otro deshace | `ArmarAperturas` espera el candado y lee el auxiliar ya corregido |
| Orden de candados | Cierres de Activos fijos (compartido), filas de los activos y después contabilizar: el mismo de hoy, porque el evento ya tomaba ese candado en la misma transacción. Con Contabilidad apagada ahora también se toma. Un cruce lo corta PostgreSQL con `40P01` («operación ocupada») |

### Con módulos apagados

| Módulo apagado | Qué pasa |
|---|---|
| Contabilidad, con la apertura armada | Se rechaza igual. Salida: activarla, reabrir la carga, corregir y cerrarla. Si la carga se reabrió con el módulo apagado (solo datos anteriores a CT-ORI-f): activarlo, cerrarla y volver a reabrirla |
| Contabilidad, sin iniciar o con la apertura cancelada | Nada se bloquea |
| Activos fijos al armar la apertura | No hay apertura suya, pero se rechaza con `movimiento_en_la_apertura` |
| El módulo de origen | No puede pedir la anulación. Los disparadores no lo nombran |

### RLS, privilegios, permisos, Excel y auditoría

- **RLS:** ninguna política cambia. Las funciones leen `contabilidad.inicios`, `contabilidad.partidas` y `core.registro_de_eventos` como dueño. Hoy
  la RLS por empresa dejaría ver esas filas, pero la protección no debe depender de las políticas; es la misma forma de la `0020`.
- **Privilegios:** `RESTRICCIONES_DE_PRIVILEGIOS` no cambia. Ni `public` ni `arrancar_app` reciben `execute` en las cuatro funciones (comprobado).
- **Permisos, configuración y Excel:** nada nuevo. El bloqueo es fijo, según la decisión 4.
- **Auditoría:** un rechazo deshace la transacción y no deja entrada. Lo que se permite se audita como hoy (`anular`, `devolver`).

### Migración y datos existentes

- No hay clientes, y la base de desarrollo no tiene inicios, activos ni bajas (revisado el 2026-12-22): no hay datos que corregir.
- Los disparadores no revisan lo anterior. Si en una base con datos ya se deshizo algo así, lo muestra la cuadratura mensual y se corrige
  reabriendo la carga y cerrándola de nuevo.
- El número es el siguiente a la `0024`. CT-INV-b, CT-ORI-d y CT-ORI-e van en paralelo: quien una después renumera, con un `when` mayor que el
  último del `_journal.json`.
- No necesita migraciones de Activos fijos: `bajas`, `costos`, `mejoras` y `modulo_de_origen` ya existen. `CREATE TRIGGER` bloquea la escritura de
  `activos` y `bajas` un instante.

### Pasos (un commit cada uno, `programador-backend`)

1. **Core:** los dos mensajes, el parámetro `detalle` y sus pruebas en `errores-de-postgres.prueba.ts`.
2. **Contabilidad, disparadores:** migración `0027`, los comentarios de `modulo.ts` y de `costoSql`, y las pruebas 1 a 15.
3. **Contabilidad, reversa tardía:** `registradasTarde`, su doble, el TSDoc y las pruebas 16 y 17.
4. **Documentos:** esta sección como hecha, §9.3, el punto 1 de «Fuera de este paso» de CT-ORI-b, la fila CT-ORI-c en los dos diseños y la bitácora.

### Pruebas (con PostgreSQL y por la API)

En un archivo nuevo, `contabilidad-hechos-de-la-apertura.api.prueba.ts` (o dos, por el tope de 200 líneas), con carga al 1 de marzo e inicio el
1 de junio. En cada rechazo: 422, el código, la fecha en el mensaje, y que no cambiaron el activo, la auditoría ni los eventos.

**Se rechaza, con Contabilidad activa y apagada:**

1. Anular una baja anterior al inicio (probado).
2. Anular una venta con un componente que lleva libros: no cambia ninguno de los dos.
3. Quitar de uso un activo comprado y puesto en uso antes (probado).
4. Quitar de uso un terreno comprado antes, y uno de la carga inicial (probado).
5. Anular el alta de un activo desde su módulo de origen: el activo, sus costos y sus tramos siguen. Una vez por la orden del mediador
   (probado con Contabilidad activa) y otra desde el módulo que la usa hoy (anular el inicio de producción de una plantación): la plantación tampoco cambia.
6. El único activo se dio de baja antes del inicio y no hay partida de apertura del módulo: `movimiento_en_la_apertura`. En las demás,
   `movimiento_incluido_en_la_apertura`.

**Se permite:**

7. Baja, puesta en uso y alta de origen registradas después de armar la apertura: se permiten (probado) y su partida se cancela.
8. La baja de un bien de control anterior al inicio (probado).
9. Quitar de uso un activo cuyo costo se capitalizó todo después del corte (probado). Con un costo antes y otro después: se rechaza.
10. Un hecho con la fecha **del** inicio, y sin contabilidad iniciada: pasa. El día anterior: se rechaza.
11. Otra empresa de la misma cuenta, sin contabilidad iniciada: pasa.
12. Registrado tarde y luego recogido por una apertura rearmada: se rechaza.

**Lo demás:**

13. Salida completa: reabrir la carga, anular la baja, quitar de uso, anular el alta de origen y cerrar la carga. La cuadratura no da diferencias
    en las cuentas de Activos fijos, y se comprueban los montos.
14. Borrar la empresa con un activo de origen protegido y la apertura armada: se borra todo (probado).
15. Las cuatro funciones sin `execute` para `public` ni `arrancar_app`, tres con `security definer`, y los tres disparadores inmediatos (`pg_trigger`).
16. Puesta en uso tardía, mes del inicio cerrado, quitar de uso, reabrir el mes y rearmar la apertura: la cuadratura no da diferencias
    (probado que rearmar no la cambia).
17. (Unitaria) La reversa de otra tardía, de un hecho posterior al inicio, no se anula.

**Cuidado con los datos «de antes».** Mover solo `costos.creado_en` no basta: el evento de la capitalización conserva la hora real y al reprocesar
arma una partida que duplica la apertura. Esos hechos se registran con el reloj del servidor simulado (`vi.useFakeTimers` en la solicitud, como en
los casos E y F de CT-ORI-b) y además se mueve `creado_en` con `comoPropietario`.

### Fuera de este paso

1. **Reabrir la carga con Contabilidad apagada** no cancela la apertura, porque el aviso solo llega a módulos activos. Se pueden corregir
   saldos iniciales y la apertura queda con los anteriores; al volver a cerrar no se rearma. Afecta a todos los módulos con saldos (P-2). **Va en CT-ORI-f.**
2. **Eliminar un activo cuyo costo se anuló después del inicio.** La apertura traía ese costo. `EliminarActivo` lo permite, porque ya no tiene costos
   vigentes, y borra sus filas. No descuadra ese día, pero si luego se rearma la apertura el costo falta y su anulación sigue en el mayor
   (P-3). Sale de leer el código; no se probó. **Va en CT-ORI-f.**
3. **Vender antes del inicio un bien de control y anular la venta:** se permite, según la decisión 4. Si el contador escribió esa cuenta por cobrar en su
   partida, la corrige él.

### Por confirmar

Todo respondido el 2026-12-22; ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-c, P-1 a P-4, C-1 y C-2», al
final.

- **C-1** (excepción del costo capitalizado después, en baja y venta): validada con un ajuste, tampoco debe haber depreciación
  acumulada al corte. Programado.
- **C-2** (anular la reversa de una puesta en uso tardía): validada sin cambios.
- **P-1** (mensaje del alta de origen): **b**, código y texto propios. Programado.
- **P-2** (reabrir la carga con Contabilidad apagada) y **P-3** (eliminar un activo con costos anulados): **a** en los dos, y
  apareció **P-4** (rearmar con otro módulo apagado), también **a**. Van en CT-ORI-f.

## CT-ORI-c hecho (2026-12-22)

Programado en el servidor según «CT-ORI-c: diseño de datos»; no lleva pantallas (el error ya se muestra con su mensaje).

- **Migración** `contabilidad/0027_ct_ori_c_hechos_de_la_apertura` (`--custom`): la función común y los tres disparadores, con el SQL
  del diseño.
- **Core:** los códigos `movimiento_incluido_en_la_apertura`, `movimiento_en_la_apertura` y `alta_incluida_en_la_apertura` de
  `AR011`, con los textos aprobados.
- **Reversa tardía:** `registradasTarde` anula también la reversa de una puesta en uso tardía que se quitó, aunque sea posterior al
  inicio. La prueba 16 falla sin este cambio.
- **Pruebas por la API** en cuatro archivos `contabilidad-hechos-de-la-apertura*`: las 1 a 16 del diseño. La 17 (la reversa de otra
  tardía no se anula) ya la cubría `casos-uso-de-apertura.prueba.ts`.
- **Correcciones de la revisión:** las cuatro pruebas de C-1 (`…-saldo-al-corte`) y la de concurrencia (`…-concurrencia`: la
  apertura se arma en una transacción retenida y la anulación de la baja espera el candado y termina rechazada).

Lo que se aprendió al programar:

- Si no hay ningún saldo que enlazar, fijar el inicio deja la apertura armada sin pedirlo (prueba 6).
- En la prueba 16 la compra se registra con el reloj del servidor en abril, como advierte «Cuidado con los datos «de antes»»; con
  solo mover `costos.creado_en`, la capitalización arma una segunda partida al enlazar las cuentas.

Decisiones: C-1 con su ajuste (la excepción exige que no haya costo ni depreciación acumulada recogida), C-2 como estaba y
P-1 = b (el alta de origen lleva su propio código y texto). La migración `0027` se editó en su lugar porque no está en `main`.
En las pruebas de C-1, «el auxiliar no cambia al 31 de mayo» se comprueba con la cuadratura a esa fecha (el reporte de
registro de activos solo admite meses cerrados).

**Pendiente:**

1. ~~CT-ORI-f: P-2, P-3 y P-4~~ (hecho el 2026-12-22; ver «CT-ORI-f hecho»).
2. Para la ayuda en pantalla (con el paso de ayudas de Contabilidad): los tres puntos de «Para la ayuda» de C-1.
3. Ocultar de la lista de activos el que quede sin costo por P-3: mejora posterior.
4. Quien una después de CT-INV-b, CT-ORI-d o CT-ORI-e renumera la migración `0027` (con un `when` mayor que el último del
   `_journal.json`).

### Respuesta del representante del usuario (2026-12-22): CT-ORI-c, P-1 a P-4, C-1 y C-2

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de leer el diseño y el código; no se ejecutaron pruebas.

| Asunto | Decisión | Dónde |
|---|---|---|
| P-1. Mensaje del alta de origen | **b**: código y texto propios | CT-ORI-c |
| P-2. Reabrir la carga con Contabilidad apagada | **a**: se rechaza si la apertura está armada | **CT-ORI-f** (nuevo) |
| P-3. Eliminar un activo con costos anulados | **a**: se rechaza si el costo se anuló otro día | **CT-ORI-f** |
| P-4 (nueva). Rearmar la apertura con otro módulo apagado | **a**: se rechaza y se nombra el módulo | **CT-ORI-f** |
| C-1. Excepción del costo capitalizado después, en baja y venta | Validada **con un ajuste**: tampoco debe haber depreciación acumulada al corte | CT-ORI-c |
| C-2. Anular la reversa de una puesta en uso tardía al rearmar | Validada sin cambios | CT-ORI-c |
| Prueba de concurrencia | Obligatoria | CT-ORI-c |

**Resumen de los dictámenes**

- **`contador-guatemala`:** CT-ORI-c es correcto con ajustes.
  - C-1 vale para la baja y la venta, pero la `0027` solo mira el costo y la apertura también lleva la depreciación acumulada.
  - C-2 es correcta: la partida tardía y su reversa forman un par. Solo se anulan partidas de meses abiertos.
  - Recomienda P-1 = b, P-2 = a y P-3 = a, esta última para toda empresa.
  - Fundamento: Código de Comercio, arts. 368 y 373 (leídos en extractos y en una guía secundaria; quedan por cotejar). El cuadre entre mayor y auxiliar es control interno, no ley.
- **`arquitecto-de-datos`:** los datos respaldan C-1 y C-2.
  - P-1 = b, sin otro parámetro en la función.
  - P-2 = a, con un disparador **diferido**: uno inmediato rechazaría también con Contabilidad activa.
  - P-3 = a, sin depender de la apertura, en `EliminarActivo` y sin migración.
  - Encontró P-4.
  - El candado de la `0027` es correcto; falta la prueba.
- **`representante-del-usuario` (dictamen previo):** P-1 = b, P-2 = a y P-3 = a solo con inicio contable fijado. En P-3 esta respuesta lo reemplaza.

La validación de `contador-guatemala` que pide la fila CT-ORI-c queda cumplida al programar y probar el ajuste de C-1.

**1. P-1 = b. El alta de origen lleva su propio mensaje.** En CT-ORI-c.

- Código nuevo `alta_incluida_en_la_apertura` (`AR011`, detalle `dd/mm/aaaa`). Se usa cuando hay apertura vigente de Activos fijos y el activo lo entregó otro módulo:

  «La apertura de la contabilidad ya incluye este activo del dd/mm/aaaa, por eso no se puede deshacer su registro. Para corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corríjalo en el módulo que lo registró y vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo corregirlo en el período abierto.»

- No nombra Cultivos: sirve para el módulo de cualquier rubro.
- Sin apertura vigente de Activos fijos se conserva `movimiento_en_la_apertura`. La baja, la venta y la puesta en uso conservan su texto.
- La `0027` se edita en su lugar mientras no esté en `main`. Se ajustan las pruebas de la plantación y de la orden del mediador.
- **Por qué:** AF-P15 = a del dueño pide un mensaje que guíe, y el actual manda a un camino que el sistema rechaza (`exigirSinOrigenAjeno`).
- **Configurable:** nada; es un texto.

**2. P-2 = a. Con la apertura armada y Contabilidad apagada, la carga inicial no se reabre.** En CT-ORI-f.

- Se rechaza solo si la apertura está armada (`iniciada_en`). Sin contabilidad iniciada o con la apertura cancelada, se reabre como hoy.
- Con Contabilidad activa nada cambia: la apertura se cancela, o se rechaza si su mes está cerrado.
- No se cancela la apertura con el módulo apagado: anularía partidas sin que el contador lo vea.
- Vale para todos los módulos con saldos iniciales.
- Código `carga_con_apertura_armada` (texto corregido el 2026-12-22: «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisión 4):

  «La contabilidad ya armó su apertura con los saldos de esta carga inicial y el módulo Contabilidad está apagado, por eso la carga no se puede reabrir. Pida a soporte que active Contabilidad. Después reabra la carga, corrija los saldos y vuelva a cerrarla. Al terminar, el módulo se puede apagar de nuevo.»

- Forma, según el arquitecto: disparador de restricción diferido sobre `empresas.cargas_iniciales`, que rechaza si al confirmar la carga sigue abierta e `iniciada_en` tiene valor.
- El paso revisa además que se apague Contabilidad con la carga ya reabierta: al volver a activarla, la apertura se arma con los saldos corregidos o se avisa que falta armarla.
- **Costo aceptado:** quien dejó Contabilidad tendrá que activarla un momento para corregir su carga.
- **Por qué:** es el criterio de P-2 de CT-ORI («Apagar el módulo no borra la apertura ni las partidas»). Un aviso no basta: el mayor quedaría distinto de los auxiliares sin que nadie lo note.
- **Predeterminado:** bloqueado. **Configurable:** nada. **Fijo:** el bloqueo. La ley no lo impone; es control interno, igual en todo rubro y régimen.

**3. P-3 = a. No se elimina un activo si un costo suyo se anuló en un día distinto del que contó en el auxiliar.** En CT-ORI-f.

- El día en que contó es el de la regla «del_asiento»: `creado_en` en hora de Guatemala para compra y manual, y `fecha` para los demás.
- No cuentan los costos de origen `saldo_inicial`, `de_otro_modulo` ni `division`; esos casos siguen con sus reglas de hoy.
- **Vale para toda empresa**, con Contabilidad activa, apagada o sin iniciar. No depende de la apertura, porque eso dejaría pasar tres casos: la carga reabierta, la contabilidad iniciada después con una fecha intermedia y la cuadratura de un mes pasado que cambia sola.
- **Se sigue eliminando** el activo sin costos y el que se capitalizó y anuló **el mismo día**, el error de captura típico. Las demás reglas de `EliminarActivo` no cambian.
- Va en `EliminarActivo` con una consulta propia, no en `tieneMovimientos`, que también usan `AnularActivoDeOrigen` y `EliminarSaldoInicial`. No impide borrar una empresa completa.
- Código `activo_con_costos_anulados` (texto corregido el 2026-12-22: «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisión 1):

  «Este activo tuvo costos que se anularon en otra fecha, por eso no se puede eliminar: hay que conservar su historial. Puede dejarlo sin costo o registrarle el costo correcto.»

- El activo queda en construcción, sin costo. No suma en los reportes. Sí aparece como obra pendiente hasta AF-3e, que también la saca de ahí. **Ocultarlo de la lista** se anota como mejora posterior y no frena el paso.
- **Alcance ampliado el 2026-12-22** («Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisión 1): la regla vale también al eliminar un saldo inicial y al anular una división.
- **Por qué:** los dos especialistas coinciden, y el dueño prefiere no cambiar registros ya hechos ni reportes ya cerrados. El costo es bajo: una ficha sin costo en la lista.
- **Predeterminado:** bloqueado. **Configurable:** nada. **Fijo:** el bloqueo, por la misma razón de P-2.

**4. P-4 = a. La apertura no se cancela ni se rearma si un módulo que la tiene vigente está apagado.** En CT-ORI-f.

- Al reabrir la carga se anulan las aperturas de todos los módulos, pero al cerrarla solo responden los activos: el saldo del módulo apagado desaparecería del mayor. Sale de leer el código; el paso lo confirma con una prueba.
- Se rechaza al reabrir la carga y al cambiar la fecha o el caso del inicio contable. Si son varios módulos, los nombra todos (texto corregido el 2026-12-22: «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisión 4):

  «La apertura de la contabilidad incluye saldos de {módulo}, que está apagado. Si continúa, esos saldos se perderían. Pida a soporte que lo active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, el módulo se puede apagar de nuevo.»

- Si el módulo se apaga **con la carga ya reabierta**, el cierre no se bloquea: la revisión del cierre avisa y nombra el módulo cuya apertura no se volverá a armar.
- Va en Contabilidad, comparando el módulo de las aperturas vigentes con los activos; sin migración.
- **Por qué:** el mismo criterio de P-2. Se bloquea donde el saldo se perdería sin aviso, y se avisa donde la empresa ya decidió apagar el módulo.
- **Predeterminado:** bloqueado. **Configurable:** nada. **Fijo:** el bloqueo, por la misma razón de P-2.

**5. C-1. La excepción vale también para la baja y la venta, solo sin saldo alguno al corte.** En CT-ORI-c. Precisa la decisión 4 de la respuesta anterior.

- Se permite deshacer solo si al corte el activo no tenía **ni costo ni depreciación acumulada contable recogida por la apertura**.
- Cuentan las cuotas contables vigentes de meses hasta el corte cuyo cierre se hizo **antes** de `iniciada_en`. Las cerradas después no cuentan: ya tienen partida propia.
- Se corrige la condición del costo en `exigir_fuera_de_la_apertura` (`0027`); `arquitecto-de-datos` define la consulta.
- **Pruebas** (inicio el 1 de junio, por la API). En las permitidas se comprueba también la cuadratura:

| Caso | Resultado |
|---|---|
| Baja del 20 de abril, costo de Q500.00 capitalizado todo después del corte, sin cuotas cerradas | Se permite; al 31 de mayo el auxiliar no cambia |
| Igual, con una venta | Se permite |
| Baja del 20 de abril, Q500.00 capitalizados antes del corte y Q500.00 después | Se rechaza |
| Costo de Q1,200.00 capitalizado después, enero a marzo cerrados antes de armar la apertura (Q300.00), baja del 20 de abril | Se rechaza |

- **Para la ayuda:**
  - El costo puede seguir en construcciones en curso en el mayor aunque el auxiliar lo muestre en su clase; el contador lo reclasifica.
  - Si el contador escribió en su partida de apertura la cuenta por cobrar o el IVA de una venta que luego se anula, los corrige él.
  - Anular la venta en el sistema no anula la factura FEL ni corrige la declaración de IVA.
- **Predeterminado y fijo:** la regla. **Configurable:** nada; es cuadre entre el mayor y el auxiliar.

**6. C-2. Al rearmar la apertura se anula también la reversa de una puesta en uso tardía, aunque sea posterior al inicio.** Queda como está programado.

- La excepción no se amplía a otros hechos: la baja y el inicio de producción anulados llevan la fecha original y ya los cubre la regla general.
- Se conserva la condición de anular solo en meses abiertos. Con el mes cerrado, la reapertura de la carga se rechaza.
- **Configurable:** nada.

**7. Prueba de concurrencia.** En CT-ORI-c, con PostgreSQL y dos conexiones: una retiene el candado y arma la apertura sin confirmar; la otra intenta anular la baja, se comprueba que **espera** y termina rechazada con `AR011`. Lanzar dos solicitudes a la vez no basta, porque no garantiza el orden.

**Orden.** CT-ORI-c se une cuando estén el mensaje de P-1, el ajuste de C-1, sus cuatro pruebas y la de concurrencia. No espera a CT-ORI-f.

**Fila nueva de la tabla de pasos (después de CT-ORI-e; también en `diseno-cultivos.md`)**

| **CT-ORI-f** | **Pendiente; obligatorio antes del primer cliente en producción.** No se reabre la carga inicial con la apertura armada y Contabilidad apagada (P-2); no se elimina un activo con un costo anulado en un día distinto del que contó (P-3); no se cancela ni se rearma la apertura si un módulo que la tiene vigente está apagado (P-4). Pruebas. P-2: rechazada con su mensaje sin que cambien la carga, la auditoría ni los eventos; permitida sin contabilidad iniciada, con la apertura cancelada y con Contabilidad activa; la salida completa cuadra; Contabilidad apagada con la carga ya reabierta y vuelta a activar. P-3: anulado el mismo día se elimina; anulado otro día se rechaza con la apertura armada, con la carga reabierta, sin contabilidad iniciada y con Contabilidad apagada; al rearmar, construcciones en curso queda en cero. P-4: rechazo que nombra el módulo al reabrir la carga y al cambiar la fecha o el caso del inicio; permitido con el módulo activo; aviso en el cierre si se apagó con la carga reabierta. Además, el borrado completo de una empresa sigue funcionando. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-c, P-1 a P-4, C-1 y C-2» | backend | CT-ORI-c | — |

**Otros textos por corregir**

- «CT-ORI-c: diseño de datos»: el SQL de la condición del costo y la tabla de mensajes. En «Por confirmar», C-1, C-2, P-1, P-2 y P-3 pasan a respondidas, con enlace a esta respuesta.
- «Fuera de este paso», puntos 1 y 2: remiten a CT-ORI-f.
- «CT-ORI-c hecho»: se cierran los pendientes 1 y 2 cuando el ajuste de C-1 esté programado, y se quitan «P-1 = a, mientras no se responda» y «La concurrencia no se probó».
- «Con módulos apagados»: la salida «Si la carga se reabrió con el módulo apagado» queda solo para datos anteriores a CT-ORI-f.
- `diseno-activos-fijos.md` §6.3 («Eliminar») y el TSDoc de `EliminarActivo`: la regla de P-3, al programar CT-ORI-f.
- Bitácora de `docs/PLAN.md`: esta respuesta y el paso CT-ORI-f.


## CT-ORI-d programado (2026-12-22)

Servidor y cliente según «CT-ORI-d: diseño de datos», con la migración `0046_ct_ori_d_indice_de_activo_fijo` de Libro
de compras.

**Decisiones**

- C-1 y C-3 quedaron validadas por `contador-guatemala` (correcto con ajustes) y los ajustes están programados; ver la
  respuesta al final del diseño de datos.
- La regla de los dos puentes es una sola función (`lineasDelPuente`); el gasto normal no cambia.
- La puente al corte se calcula en `puente-de-compras.drizzle.ts` y la línea y sus avisos en
  `puente-en-la-apertura.ts`. Lo capitalizado cuenta por su fecha; el descarte y el bien de control, como estén al
  consultar.
- `contabilidad.fecha_de_inicio` responde además `aperturaArmadaEn` (opcional, la constancia del inicio); Cultivos no
  cambia. El aviso al devolver compara ese instante con el del descarte.
- `puente_compras_de_activos` solo admite propiedad, planta y equipo u otros activos.
- En las pruebas, lo de diciembre se hace con el reloj de la aplicación en diciembre y se mueven las marcas de tiempo
  de la base.

**Visto al probar (sin cambios)**

- Al guardar el inicio contable, las aperturas se arman solas si no les falta ningún enlace; con una empresa sin
  compras quedan armadas y lo que se registre después lleva su partida en la fecha de inicio.

**Pendiente** (en la tabla de pasos)

- CT-ORI-g: la puente se salda sola (nota sin marca, descarte y bien de control después de armar) y entra en la
  cuadratura mensual. Desviaciones 1 y 2.
- CT-ORI-h: anular lo que recogió la apertura lleva partida y eliminarlo se rechaza (P-1).
- AF-3d e INV-5d: lista de líneas descartadas (P-2).
- Compras anteriores al inicio de la empresa: capitalizarlas desde la bandeja (AF-3d) y preguntar la causa al descartarlas (CT-ORI-g e INV-5d).
- Sin prueba propia de «otra empresa de la misma cuenta no aporta nada» (caso 18): lo cubre la política por empresa de
  las tablas que lee la consulta. *Con prueba desde CT-ORI-g (`contabilidad-salidas-de-la-puente`).*
- De la respuesta, sin paso: cotejo de las normas por `contador-guatemala` y, después, el texto de anulación de FEL en
  `textos-de-documentos.ts` del Libro de compras.

## CT-ORI-d: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para el paso CT-ORI-d (§15). Sigue la decisión 5 de «Respuesta del representante del usuario (2026-12-22):
CT-ORI-b, hallazgos de la revisión». Validado por `contador-guatemala` (correcto con ajustes; respuesta al final). La consulta y el índice se probaron en
una base temporal (PostgreSQL 16, con RLS y el usuario `arrancar_app`), ya borrada: 20 casos de una línea dieron lo esperado.

### En breve

- **La apertura de Activos fijos gana una línea:** `puente_compras_de_activos`, con las compras marcadas como activo fijo que al día anterior al
  inicio seguían sin capitalizar.
- **La compra y su nota de crédito cargan la puente por el costo completo**, en una sola línea, aunque la empresa tenga cuenta propia para el IVA
  no acreditable.
- **Avisos que no bloquean:** en la vista previa y al devolver a la bandeja una línea que estaba descartada al armar la apertura.
- **Base de datos:** sin tablas, columnas, restricciones, RLS ni privilegios nuevos. Una migración, en Libro de compras: un índice parcial
  (`0046`). Contabilidad y Activos fijos no llevan migración.
- La cuadratura mensual **no** informa la puente. El cálculo recibe la fecha de corte para poder usarlo después.

### Lo encontrado en el código

| # | Hallazgo | Consecuencia | Qué se hace |
|---|---|---|---|
| 1 | `lineasDeCostoDeLaCompra` y `lineasDeCostoDeLaNota` separan el IVA no acreditable de la línea de activo fijo si el rol tiene enlace. La capitalización acredita la puente por `total − iva + iva_no_acreditable` | Con cuenta propia, la puente queda acreedora por ese IVA y el gasto, de más | Paso 1 |
| 2 | La fecha en que un costo sale de la puente no es la del documento: es el día en que se capitalizó o, si es una mejora, la fecha de la mejora | Un costo puede salir de la puente **antes** de que entre su factura (factura del 4 de enero en una mejora del 28 de diciembre) | El costo y lo capitalizado se cuentan cada uno por su fecha. La línea puede ser acreedora |
| 3 | Anular un costo después del inicio sí lleva partida (`costo_anulado`). Anular el documento que recogió la apertura no lleva ninguna | Si se excluyera la línea completa por estar anulado el documento, la partida del costo dejaría un saldo que nadie cancela | Lo capitalizado cuenta aunque el documento ya esté anulado |
| 4 | Una nota de crédito **sin marca** entra a la bandeja si su factura ya se capitalizó, pero al registrarse abonó el gasto, no la puente | Al aplicarla, la puente queda deudora. Pasa hoy, sin relación con la apertura | No entra en la apertura. Pregunta C-2 |
| 5 | Los descartes ya guardan cuándo se hicieron (`creado_en`) y cuándo se devolvieron (`devuelto_en`), y `es_activo_fijo` no cambia después de registrar | No hace falta historia nueva, como sí hizo falta en Inventarios | Sin columnas |
| 6 | `descartes_de_lineas` y `costos` ya tienen los índices que se usan; las líneas marcadas no | Sin índice se recorren las líneas de **todas** las empresas de la instalación | Paso 2 |

### Opciones y elección

| Tema | Elegida | Descartadas |
|---|---|---|
| De dónde sale el saldo | Una consulta al corte, en Activos fijos | Reusar la de la bandeja: es la foto de hoy, no tiene corte e incluye notas sin marca. Guardar el saldo en una tabla: repite lo que se puede calcular |
| Fechas de descartes y capitalizaciones | Las marcas de tiempo, en hora de Guatemala | Columnas `date` nuevas, como en Inventarios: ahí la fecha la escribe el usuario; aquí siempre es el día en que se hizo |
| Índice | Parcial en `lineas_de_documento`, igual que el del puente de inventario | Ninguno: en la prueba (384,000 líneas de 12 empresas) se leían 7,837 páginas de esa tabla; con él, 827. Crece con toda la instalación, no con la empresa |
| Aviso al devolver | Preguntar `contabilidad.fecha_de_inicio` por el mediador | Leer `contabilidad.inicios`: Activos fijos no depende de Contabilidad |

### Regla del saldo de la puente al corte `F`

`F` es el día anterior al inicio contable. Se suma por línea del libro, solo líneas con `es_activo_fijo`:

> **pendiente = (costo − bien de control vigente, o cero si la línea está descartada al armar) − capitalizado en activos al corte**

| Parte | Cuenta si |
|---|---|
| Costo: `total − iva + iva_no_acreditable`; en una nota de crédito, negativo | El documento está **vigente** y su fecha de efecto es `<= F`. La fecha de efecto es la mayor entre la emisión y la fecha de inicio de la **empresa**, la misma de su partida |
| Llevado a bienes de control | Lo mismo que el costo, y además el costo del bien está vigente **al armar**, sea cual sea su fecha. Ya es gasto |
| Capitalizado en activos (`tipo_de_registro = 'activo'`) | El costo está vivo en `F`, sin mirar el estado ni la fecha del documento |
| **Costo vivo en `F`** | Su fecha de asiento es `<= F` y no se anuló, o se anuló después de `F`. Fecha de asiento: la de la mejora o, sin mejora, el día en que se capitalizó. Es la regla `del_asiento` de la cuadratura |
| Línea descartada | Si está descartada **al armar**, su costo vale cero; lo capitalizado al corte se sigue restando |

No entran: el IVA acreditable, los costos manuales, los de Inventarios, las líneas de inventario ni las notas sin marca.

**Por qué da cero.** Lo que la apertura pone en la puente es lo que las partidas posteriores al inicio van a sacar, y al revés:

| Caso (costo Q11,200.00, corte 31 de diciembre) | Apertura | Después | Puente al final |
|---|---|---|---|
| Se capitaliza en enero | 11,200.00 | −11,200.00 | 0 |
| Q4,000.00 en diciembre y el resto en enero | 7,200.00 | −7,200.00 | 0 |
| Capitalizada en diciembre, costo anulado en enero | 0 | +11,200.00 | 11,200.00: vuelve a la bandeja |
| Igual, y luego se anula el documento, **antes** de armar la apertura | −11,200.00 | +11,200.00 | 0 |
| Factura del 4 de enero llevada a una mejora del 28 de diciembre | −11,200.00 | +11,200.00 | 0 |
| Nota de crédito pendiente | −11,200.00 | +11,200.00 al aplicarla | 0 |
| Descartada o llevada a bien de control antes de armar (en diciembre o en enero) | 0 | — | 0 |
| Descartada en diciembre y devuelta antes de armar | 11,200.00 | −11,200.00 al capitalizarla | 0 |
| Bien de control de diciembre, deshecho antes de armar | 11,200.00 | −11,200.00 al capitalizarla | 0 |
| Capitalizada en diciembre, costo anulado en enero y línea descartada | −11,200.00 | +11,200.00 | 0 |
| Descartada con la apertura ya armada | 11,200.00 | — | 11,200.00 hasta CT-ORI-g; 0 si la apertura se rearma |

### Consulta

```sql
-- $1 = corte F; $2 = fecha de inicio de la empresa (puede ser nula: greatest la ignora)
with lineas as (
  select d.id as documento_id, d.tipo = 'nota_de_credito' as es_nota,
         d.estado = 'vigente' and greatest(d.fecha_emision, $2::date) <= $1::date as cuenta,
         exists (select 1 from activos_fijos.descartes_de_lineas x
                  where x.linea_de_documento_id = l.id and x.vigente) as descartada,
         case when d.tipo = 'nota_de_credito' then -1 else 1 end * (l.total - l.iva + l.iva_no_acreditable) as costo,
         coalesce(k.en_activos, 0) as en_activos, coalesce(k.en_control, 0) as en_control
    from libro_de_compras.lineas_de_documento l
    join libro_de_compras.documentos d on d.id = l.documento_id
    left join lateral (
      select sum(c.monto) filter (
               where a.tipo_de_registro = 'activo' and a.fecha_de_adquisicion <= $1::date
                 and coalesce(m.fecha, (c.creado_en at time zone 'America/Guatemala')::date) <= $1::date
                 and (c.estado = 'vigente' or (c.anulado_en at time zone 'America/Guatemala')::date > $1::date)) as en_activos,
             sum(c.monto) filter (where a.tipo_de_registro = 'bien_de_control' and c.estado = 'vigente') as en_control
        from activos_fijos.costos c
        join activos_fijos.activos a on a.id = c.activo_id
        left join activos_fijos.mejoras m on m.id = c.mejora_id
       where c.linea_de_documento_id = l.id
    ) k on true
   where l.es_activo_fijo
), saldos as (
  select documento_id, es_nota, cuenta,
         case when cuenta and not descartada then costo - en_control else 0 end - en_activos as pendiente
    from lineas)
select coalesce(sum(pendiente), 0)::text as saldo,
       (count(distinct documento_id) filter (where cuenta and not es_nota and pendiente > 0))::int as compras,
       coalesce(sum(pendiente) filter (where cuenta and not es_nota and pendiente > 0), 0)::text as monto_de_compras,
       (count(distinct documento_id) filter (where cuenta and es_nota and pendiente < 0))::int as notas,
       coalesce(-sum(pendiente) filter (where cuenta and es_nota and pendiente < 0), 0)::text as monto_de_notas
  from saldos;
```

`a.fecha_de_adquisicion <= $1` repite la condición con que la apertura cuenta el activo: si el activo no entra en la apertura, tampoco se rebaja la
puente. Hoy siempre se cumple cuando el costo es anterior al corte, salvo que se edite la fecha.

### Migración: Libro de compras `0046_ct_ori_d_indice_de_activo_fijo`

Generada, desde `lineas-de-documento.tablas.ts`, junto a `lineas_de_documento_en_puente_idx`:

```ts
index('lineas_de_documento_activo_fijo_idx')
  .on(t.empresaId, t.documentoId)
  .where(sql`${t.esActivoFijo}`),
```

- Comando: `npm run bd:generar -w servidor -- libro-de-compras ct_ori_d_indice_de_activo_fijo`. Si otra rama ya usó el `0046`, se vuelve a generar detrás.
- Sirve a esta consulta. La bandeja no lo aprovecha: su condición lleva un `or` con las notas de facturas capitalizadas.
- No toca datos. La tabla se bloquea para escribir mientras se crea; sin clientes, no importa.

### Contabilidad: la regla de la compra (paso 1, sin migración)

En `libro-de-compras-lineas.ts`, `lineasDelPuente` recibe también el rol y sirve a los dos puentes:

| Línea | Rol | Monto |
|---|---|---|
| `enPuenteDeInventario` | `puente_compras_de_inventario` | `total − iva + ivaNoAcreditable` |
| `esActivoFijo` | `puente_compras_de_activos` | Igual |
| Las demás | Sin cambios: gasto, e `iva_no_acreditable` con su alternativa | |

- El IVA acreditable va a `iva_credito_fiscal`, como hoy.
- En la nota de crédito, al Haber, también si el ejercicio de la factura está cerrado o es anterior al inicio (E-2). `cuentaDelGasto` ya no necesita
  mirar `esActivoFijo`, ni `lineasDeCostoDeLaNota` exceptuarlo.
- Vale para las versiones 2 y 3 del evento y para cualquier régimen. Sin enlace de `iva_no_acreditable`, los saldos no cambian: solo hay una línea en vez
  de dos.
- **Con Activos fijos apagado, igual:** la línea ya iba a la puente y el contador la reclasifica. Ahora la encuentra completa.
- Una reversa invierte las líneas de la partida original, así que lo ya contabilizado se deshace bien. Solo «Regenerar» el mes lo cambia.

### Activos fijos: la respuesta a la apertura (paso 3)

- Puerto nuevo `aplicacion/puertos/puente-de-compras.ts`:

```ts
/** Lo que las compras de activos tienen en su puente a una fecha. Montos en centavos. */
export interface PendienteDeCapitalizar {
  /** El saldo de la puente, con signo (positivo = deudor). */
  saldoCentavos: number;
  compras: { cantidad: number; montoCentavos: number };
  /** Notas de crédito sin aplicar; el monto, en positivo. */
  notas: { cantidad: number; montoCentavos: number };
}

export interface PuenteDeCompras {
  pendienteAl(corte: { fecha: string; fechaDeInicio: string | null }): Promise<PendienteDeCapitalizar>;
}
```

- Implementación en un archivo propio, `infraestructura/persistencia/puente-de-compras.drizzle.ts`. Las expresiones comunes (`costoFirmadoSql`,
  `diaDeGuatemala`) se reutilizan.
- `ResponderAContabilidadDeActivosFijos.saldos(operador, pregunta)` recibe el operador, como Inventarios, y `cargaInicial.obtener(operador)` le da la fecha
  de inicio de la empresa. Solo con `proposito = 'apertura'` agrega, después de las líneas de hoy:

```ts
{ rol: 'puente_compras_de_activos', llave: null, terceroId: null, montoCentavos: saldoCentavos,
  cargaInicialCentavos: 0, etiqueta: 'Compras de activos por capitalizar' }
```

- Con saldo cero no se envía. Va toda en «movimientos posteriores».
- **No se agrega en `lineasDeCuadratura`** ni en `lineasAlCorte`. Con `proposito = 'cuadratura'` la respuesta es la de hoy.

**Aviso de la vista previa** (en `pendientes`; también sale en la revisión del cierre de la carga):

| Cuándo | Texto |
|---|---|
| Hay compras pendientes | «Hay N compras de activos sin capitalizar antes del inicio, por Q ….» («Hay 1 compra de activos…») |
| Hay además notas sin aplicar | Se agrega: « También hay N notas de crédito sin aplicar, por Q ….» |
| Solo hay notas | «Hay N notas de crédito de activos sin aplicar antes del inicio, por Q ….» |
| Hay compras pendientes, después de su frase | «Si alguna ya está en los saldos iniciales o es un gasto, descártela antes de armar la apertura.» Cuando es una: «Si ya está…» |
| El saldo no es compras menos notas | «La línea incluye Q… de costos capitalizados antes del inicio cuya compra ya no suma en la puente (factura posterior o anulada, o línea descartada o llevada a bien de control). Se cancela con la partida de la factura o de la anulación del costo; no la corrija a mano.» El monto es la diferencia, sin signo |

`N` cuenta documentos, no líneas. Compras y notas van por separado para que los montos expliquen la línea. El monto usa `montoLegible`.

**Contabilidad no cambia para esto:** `aperturaDeModulo`, el desglose, la vista previa y la partida ya aceptan la línea. Si hay saldo y
`puente_compras_de_activos` no tiene enlace, la apertura no se arma y la revisión lo dice antes (`AperturaSinEnlace`), como con cualquier rol.

### Activos fijos: devolver una línea descartada (paso 4)

`DevolverLineaALaBandeja` devuelve `DescarteDto` (`{ lineaId, avisos }`) y la ruta responde `200` en vez de `204`. `avisos` va vacío o con:

> «Esta línea estaba descartada cuando se armó la apertura de la contabilidad, por eso su costo no está en la puente de
> compras de activos. Si la capitaliza, pida al contador que lo revise.»

Sale si se cumple todo, con `I` = fecha de inicio contable:

1. La apertura está armada: `contabilidad.fecha_de_inicio` contesta con `aperturaArmadaEn`. Con Contabilidad apagada o
   sin armar no hay aviso.
2. La línea se descartó **antes** de armarla.
3. La fecha de efecto del documento es anterior a `I`. Si no, su partida sí cargó la puente.

- Función pura con sus pruebas: `dominio/descarte.ts`, `quedoFueraDeLaPuente(...)`.
- `DescarteDeLinea` gana `descartadaEn: Date`. `DependenciasDeBandeja` gana `inicioContable`, con un adaptador como
  `FechaDeInicioContableEnMediador` de Cultivos (se copia: los módulos no se importan entre sí).
- El candado, la auditoría (`devolver` en `activos-fijos.bandeja`) y el permiso no cambian.

### No se cuenta dos veces

| Caso | Qué pasa |
|---|---|
| Factura anterior al inicio registrada **antes** de armar | Su hecho queda `anterior_al_inicio`; entra por la apertura |
| Registrada **después** de armar | Lleva su partida en la fecha de inicio. La apertura vigente no la trae |
| La apertura se rearma | `registradasTarde` ya busca en todos los módulos: anula esa partida, y la línea entra en la apertura nueva |
| Tardía ya capitalizada en enero | La apertura rearmada trae el costo completo; la capitalización de enero lo saca |
| Inicio contable igual al inicio de la empresa | Ninguna factura tiene fecha de efecto anterior: la línea es cero y no se envía |

### Convivencia

| Módulo o caso | Qué pasa |
|---|---|
| Activos fijos apagado | No responde. El contador escribe el saldo en su partida de apertura; con el módulo activo no debe repetirlo |
| Contabilidad apagada | No se pregunta nada. La bandeja funciona igual, sin aviso al devolver |
| Inventarios | Una línea no puede ser de activo fijo y de inventario a la vez. Lo que sale de bodega a un activo va por `inventario` |
| Cultivos (§9.3 de su diseño y respuestas de CU-CT) | Sin cambios. Una línea marcada como activo fijo no se puede asignar a un ciclo, ni aunque se descarte, así que ninguna asignación abona el IVA que ahora va a la puente. La regla A/B/C sigue igual |
| Cuentas por pagar | Sin cambios: Proveedores se informa aparte |
| CT-ORI-c | Protege bajas, ventas, usos y altas de origen. Anular costos sigue permitido, y aquí ya está cubierto |
| CT-ORI-e | El exceso de una nota va contra `depreciacion_acumulada`; la puente lleva la nota completa |

Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención.

### RLS, privilegios, permisos, configuración, Excel y auditoría

- **RLS:** todas las tablas leídas llevan `politicaPorEmpresa()`. La consulta corre en la unidad de trabajo de quien pregunta. Sin funciones
  `security definer`.
- **Privilegios:** ninguna tabla nueva que clasificar en `privilegios-restringidos.ts`.
- **Permisos:** los de hoy (`contabilidad.inicio.ver` para la vista previa y `activos-fijos.bandeja.descartar` para devolver).
- **Configuración:** ninguna. La cuenta se elige en el enlace. El cálculo es fijo.
- **Excel:** no cambia.
- **Auditoría:** la de hoy. Las partidas anuladas al rearmar ya dejan su entrada permanente.

### Datos existentes

No hay clientes. En una base con datos, antes de instalar se revisa si alguna empresa separó el IVA de un activo. Si sale alguna, el contador regenera
el mes abierto o hace la reclasificación:

```sql
SELECT l.empresa_id, count(*), sum(l.iva_no_acreditable)
  FROM libro_de_compras.lineas_de_documento l
  JOIN contabilidad.enlaces e ON e.empresa_id = l.empresa_id AND e.rol = 'iva_no_acreditable'
 WHERE l.es_activo_fijo AND l.iva_no_acreditable > 0
 GROUP BY 1;
```

Una apertura armada antes de este paso no trae la línea: hay que reabrir la carga y cerrarla de nuevo.

### Pasos (un commit cada uno)

1. **Contabilidad:** la regla de la compra y de la nota. Pruebas 1 a 3.
2. **Libro de compras:** la migración `0046`.
3. **Activos fijos, apertura:** puerto, consulta, línea y aviso. Pruebas 4 a 19.
4. **Activos fijos, devolver:** aviso y respuesta de la ruta. Pruebas 20 y 21.
5. **Cliente** (`programador-frontend`): `ApiBandeja.devolver` devuelve `Descarte` y `usar-descartes.ts` muestra los avisos con `avisos.info`, como al
   descartar. La vista previa no necesita cambios. Prueba 22.
6. **Documentos:** esta sección como hecha, §3.6, §7 (filas de la factura y de la nota), la fila en los dos diseños, `diseno-activos-fijos.md` §6.2 y
   la bitácora.

El paso 1 va primero: si la apertura informara el costo completo con la regla vieja, la puente de una empresa con cuenta propia no llegaría a cero.

### Pruebas

**Escenario base:** empresa desde el 1 de junio de 2025, inicio contable el 1 de enero de 2026. Factura del 10 de diciembre, una línea de activo fijo:
base Q10,000.00 e IVA Q1,200.00. Con crédito fiscal, el costo es Q10,000.00; sin él, Q11,200.00. Como los costos y descartes cuentan por `creado_en`,
la prueba lo mueve con `comoPropietario`. «Termina en cero» se mide en el **mayor**, con los montos intermedios comprobados.

*Unitarias de la regla*

1. Activo fijo con IVA no acreditable: una línea de la puente por el costo completo y ninguna de `iva_no_acreditable`. Se corrige la prueba de
   `libro-de-compras.prueba.ts` que espera las dos. En gasto normal sigue separado.
2. Nota de crédito de activo fijo, con el ejercicio de la factura abierto y cerrado: abona la puente por el costo completo.
3. Una factura con una línea de activo, una de inventario y una de gasto cuadra.

*Con PostgreSQL y por la API*

4. Factura anterior capitalizada después: la apertura trae Q10,000.00 y la puente termina en cero.
5. Capitalizada en parte: Q4,000.00 en diciembre y Q6,000.00 en enero. La apertura trae Q6,000.00, y termina en cero.
6. Nota de crédito pendiente de Q2,000.00: la apertura trae el neto, el aviso separa compras y notas, y termina en cero al aplicarla. Con solo la nota,
   la línea es acreedora.
7. Línea descartada antes de armar, en diciembre o en enero: no entra. Descartada y devuelta antes de armar: entra.
   Descartada después de armar: queda en la puente y sale al rearmar.
8. Bien de control antes de armar, de diciembre o de enero: no entra. El de diciembre deshecho antes de armar: entra.
   Capitalizada en diciembre, costo anulado y línea descartada: la línea es acreedora.
9. Empresa sin crédito fiscal (pequeño contribuyente): Q11,200.00, y termina en cero.
10. IVA no acreditable sin cuenta propia y con ella, en factura y en nota: Q11,200.00 en los dos casos, y termina en cero.
11. Lo mismo con una factura **posterior** al inicio, para probar la regla sin la apertura.
12. Factura de diciembre registrada en enero con la apertura armada: lleva su partida. Al reabrir la carga y cerrarla, esa partida queda anulada, la línea
    entra una sola vez y termina en cero. Se repite con la factura ya capitalizada.
13. Carga sin movimientos posteriores: sin línea, sin desglose y sin aviso; la apertura es idéntica a la de hoy.
14. Costo de diciembre anulado en enero: apertura en cero, y la puente queda en Q10,000.00 con la línea otra vez en la bandeja.
15. Igual, y el documento anulado antes de armar: apertura de Q10,000.00 acreedora, y termina en cero.
16. Factura del 4 de enero llevada a una mejora del 28 de diciembre: igual que la 15.
17. Costo capitalizado el 31 de diciembre a las 21:00 de Guatemala: cuenta en diciembre.
18. Una nota sin marca no entra. Otra empresa de la cuenta y una de otra cuenta no aportan nada.
19. La cuadratura no trae `puente_compras_de_activos`. Sin enlace del rol y con saldo, la apertura no se arma y la revisión lo dice.
20. Devolver una línea que estaba descartada al armar: `200` con el aviso y la auditoría.
21. Sin aviso: Contabilidad apagada o sin inicio, apertura sin armar, descartada después de armarla y documento con
    fecha de efecto posterior. La puente solo se enlaza a sus dos rubros, también por Excel.

*Cliente*

22. Al devolver se muestran los avisos del servidor, y sin avisos solo el mensaje de éxito.

*Fecha de efecto* (ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa», decisión 1)

23. Empresa y contabilidad desde el mismo día (`desde_la_carga`), con compras de diciembre: la puente del mayor las lleva una sola vez, la apertura no trae la línea y devolver una descartada no avisa (`contabilidad-puente-de-activos-desde-la-carga.api.prueba.ts`). Con CT-ORI-g la descartada lleva su partida: sale de la puente y vuelve al devolverla.
24. Unitaria: la puente recibe el corte y la fecha de inicio de la empresa (`responder-a-contabilidad.prueba.ts`).

**Pruebas existentes por revisar:** las de `ConsultasParaContabilidad` y `responder-a-contabilidad` (nueva firma), las de la bandeja que esperan `204` y las
de apertura que tengan compras marcadas sin capitalizar.

### Desviaciones aceptadas

1. **Bien de control que se deshace** y 2. **descartar o llevar a control** **después de armar la apertura:** no llevan
   partida y el contador salda la puente contra el gasto, hasta CT-ORI-g.
3. **Línea acreedora.** En los casos 15 y 16 la línea sale acreedora; la vista previa la explica con el texto «La línea
   incluye Q… de costos capitalizados antes del inicio…».

### Fuera de este paso

Respondido en «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones»:

- Anular o eliminar una compra que recogió la apertura: CT-ORI-h.
- La cuadratura mensual de la puente: CT-ORI-g.

### Por confirmar

Nada abierto. C-1 y C-3 validadas, C-2 va en CT-ORI-g, P-1 en CT-ORI-h y P-2 en AF-3d e INV-5d. Ver la respuesta que
sigue.

### Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Cambia dos filas y un aviso de la decisión 5 de «CT-ORI-b, hallazgos de la revisión», que era del representante. Sale de leer el diseño y el código: no se ejecutaron pruebas, y los montos de los ejemplos están calculados a mano.

«La puente» es `puente_compras_de_activos`, «la transitoria» es `apertura_por_regularizar` y «el corte» es el día anterior al inicio contable.

| Asunto | Decisión | Configurable por empresa | Dónde |
|---|---|---|---|
| C-1. Costo completo en la puente, con el IVA no acreditable | **Sí**, validada; la cuenta se limita a dos rubros | La cuenta, entre esos rubros | CT-ORI-d |
| C-3. Avisos y conteo separado de compras y notas | **Sí**, validada, con dos textos más | Nada | CT-ORI-d |
| Descartes y bienes de control en la apertura | Cuentan como estén **al armarla**, no por la fecha en que se hicieron | Nada | CT-ORI-d |
| C-2. Nota de crédito sin marca; desviaciones 1 y 2 | **a**: partida automática | Las cuentas, el concepto de gasto y el aviso | **CT-ORI-g** (nuevo) |
| P-1. Anular o eliminar lo que recogió la apertura | **a**: anular lleva partida; eliminar se rechaza | Las cuentas | **CT-ORI-h** (nuevo) |
| P-2. Lista de líneas descartadas | **a**, también en Inventarios | Nada; los permisos de hoy | **AF-3d** e **INV-5d** (nuevos) |

La validación de `contador-guatemala` que pide la fila CT-ORI-d queda cumplida con su dictamen del 2026-12-22, una vez programados los ajustes de la decisión 1.

**Por qué**
- En lo contable se sigue al contador y en lo técnico al arquitecto; no hay desacuerdo legal entre ellos.
- **P-1:** una FEL la anula su emisor. Bloquear (b) dejaría el libro distinto de la SAT, y V-5 ya decidió que anular en el libro no lleva veto. CT-ORI-c sí bloquea porque una baja o una puesta en uso las decide la empresa. Dejarlo como hoy (c) mantiene en el mayor una deuda que ya no existe.
- A la transitoria va lo que solo el contador puede clasificar (P-2 = a del dueño, 2026-11-29).
- Los descartes se corrigen en este paso porque el aviso de la vista previa pide revisar esas compras y hoy descartarlas no cambia la apertura. Es un cambio chico y sin migración.
- **P-2:** el contador externo revisa otro día y en otro equipo. Un descarte equivocado que no se puede corregir deja un activo sin registrar ni depreciar.

**Resumen de los dictámenes**
- **`contador-guatemala`: correcto con ajustes.** Valida C-1 y C-3. Para P-1 y C-2 pide partida automática en pasos propios y da las cuentas. Pide que los descartes y bienes de control entren como estén al armar la apertura (NIC 10, párr. 9 e). Las desviaciones 1 y 2 no son correctas como definitivas; la 3 lo es, pero hay que explicarla. P-2 = a, como control interno.
- **`arquitecto-de-datos`: nada de los datos frena la unión.** P-1 = a, con un disparador que rechaza eliminar; P-2 = a en las dos bandejas, con ruta propia. Encontró tres cosas:
  - las puentes miran si el documento está vigente hoy, y Cuentas por pagar mira la fecha de la anulación;
  - una compra registrada tarde y anulada, con la apertura rearmada después, queda en Proveedores;
  - pagos, Bancos, recepciones y otros módulos tienen el mismo hueco.

  Primero va la puente y luego la anulación, que necesita sus eventos.
- **`representante-del-usuario` (dictamen previo):** coincide en P-1, P-2 y C-2. Aceptaba las tres desviaciones en este paso y ponía P-1 antes que la puente; en eso, esta respuesta lo reemplaza.

**1. CT-ORI-d: lo que falta antes de unir**

*a) Descartes y bienes de control, como estén al armar la apertura.* Capitalizar o anular un costo es un hecho nuevo y sigue contando por su fecha. Descartar, devolver a la bandeja o llevar a bien de control solo corrige la clasificación de una compra anterior. Lo demás de la regla del saldo no cambia.

> **pendiente = (costo − bien de control vigente, o cero si la línea está descartada al armar) − capitalizado en activos al corte**

- El descarte pone en cero el costo de la línea, pero **no** la saca de la consulta: lo capitalizado al corte se sigue restando.
- Casos (factura del 10 de diciembre por Q10,000.00, inicio el 1 de enero, apertura armada el 20 de enero):

| Qué pasó | Apertura | Puente al final |
|---|---|---|
| Descartada, o llevada a bien de control, el 8 de enero | 0 | 0 |
| Descartada el 15 de diciembre y devuelta el 8 de enero | 10,000.00 | 0 al capitalizarla |
| Bien de control de diciembre, deshecho el 8 de enero | 10,000.00 | 0 al capitalizarla |
| Capitalizada en diciembre, costo anulado el 5 de enero y línea descartada el 8 | −10,000.00 | 0, con la partida del costo anulado |
| Descartada el 25 de enero, con la apertura ya armada | 10,000.00 | 10,000.00 hasta CT-ORI-g; 0 si la apertura se rearma |

- Así, las desviaciones 1 y 2 solo quedan para lo que se haga después de armar la apertura, hasta CT-ORI-g.
- **Aviso al devolver:** sale si la apertura está armada, la línea se descartó **antes de armarla** y la fecha de efecto del documento es anterior al inicio. Sin apertura armada no sale, porque al armarla la línea entra. `contabilidad.fecha_de_inicio` agrega cuándo se armó (dato opcional; Cultivos no cambia). Texto: «Esta línea estaba descartada cuando se armó la apertura de la contabilidad, por eso su costo no está en la puente de compras de activos. Si la capitaliza, pida al contador que lo revise.»
- Inventarios no cambia: ahí cada cambio de marca ya lleva su partida.

*b) Dos textos en la vista previa y en la revisión del cierre de la carga.* No bloquean.

| Cuándo | Texto |
|---|---|
| Hay compras pendientes, después de su frase | «Si alguna ya está en los saldos iniciales o es un gasto, descártela antes de armar la apertura.» Cuando es una: «Si ya está en los saldos iniciales o es un gasto, descártela antes de armar la apertura.» |
| El saldo no es compras menos notas (desviación 3) | «La línea incluye Q… de costos capitalizados antes del inicio cuya compra ya no suma en la puente (factura posterior o anulada, o línea descartada o llevada a bien de control). Se cancela con la partida de la factura o de la anulación del costo; no la corrija a mano.» El monto es la diferencia, sin signo |

*c) Cuenta de la puente (ajuste de C-1).* `puente_compras_de_activos` admite solo los rubros `propiedad_planta_y_equipo` y `otros_activos`, también al importar enlaces desde Excel, como la puente de inventario.

*d) Pruebas.*
- La 7 y la 8 cambian según la tabla de casos; la 20 y la 21, según la regla nueva del aviso.
- Se agregan los demás casos de la tabla, incluido el rearme.
- El aviso al devolver sale con la apertura armada. No sale sin armar, si la línea se descartó después de armarla ni con Contabilidad apagada.
- Los dos textos se prueban cuando salen y cuando no.
- Enlazar la puente a otro rubro se rechaza, también por Excel.

**Predeterminado y fijo:** la regla del saldo. Si se pudiera elegir, la puente no llegaría a cero.

**2. C-2 = a y desviaciones 1 y 2. La puente se salda sola.** En CT-ORI-g.

| Hecho | Debe | Haber |
|---|---|---|
| Aplicar a un activo una nota de crédito sin marca | Lo que abonó la nota: gasto u `otros_ingresos` y, aparte, `iva_no_acreditable` | Puente |
| Descartar una línea o llevarla a bien de control | Gasto del concepto que se elija | Puente |
| Devolverla o deshacer el bien de control | Puente | Lo que cargó la salida |

| Dónde quedó el origen | Cuenta que reemplaza al gasto |
|---|---|
| Otro ejercicio | `ajustes_de_ejercicios_anteriores` en las dos primeras filas; `otros_ingresos` en la tercera. *Reemplazada por una regla por lado (2026-12-23): ver «Respuesta del representante del usuario (2026-12-23): CT-ORI-g…», decisión 4* |
| Recogido por la apertura | La transitoria |
| Pendiente o con error | Ninguna: la partida espera |

- Lo hecho **antes** de armar la apertura no lleva partida: ella ya lo trae como quedó (decisión 1). Al rearmar nada se cuenta dos veces; la forma la define `arquitecto-de-datos`.
- **Precisado:** vale solo si la apertura recogió la compra. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa», decisión 4.
- El aviso al devolver de la decisión 1 se retira: la partida ya pone el costo en la puente, contra la transitoria.
- **Concepto de gasto:** con Contabilidad activa, la ventana de descarte y la de bien de control lo piden y proponen el último usado con ese concepto de compra. Si falta (se descartó con Contabilidad apagada), el hecho queda visible hasta completarlo; el arquitecto define dónde.
- **Aviso** al aplicar la nota, sin bloquear, igual que en Inventarios: «Esta nota de crédito rebajó el gasto, no el activo. Puede aplicarla; avise a su contador para que revise la cuenta». Clave `activos-fijos.bandeja.avisar_nota_sin_marca`: booleana, niveles cuenta y empresa, `true` por omisión.
- **Prevención:** al registrar una nota de una factura con líneas de activo fijo, el Libro de compras propone la marca de la factura; el usuario puede quitarla.
- **Costos manuales** (importación, planilla de obra, aporte, donación): `contador-guatemala` define su contrapartida al diseñar el paso. Con eso la puente entra en la cuadratura mensual y reemplaza el aviso `puente_sin_modulo` cuando Activos fijos está encendido; mientras tanto, ese aviso muestra el saldo.
- En Inventarios, la nota sin marca de un ejercicio anterior sigue yendo al gasto del concepto con aviso en el cierre (CT-INV-a). Al validar CT-ORI-g, el contador dice si conviene igualarlas. **Respondido (2026-12-23):** sí, a ajustes, en CT-INV-d.
- **Predeterminado:** partida automática y aviso encendido. **Configurable:** las cuentas, el concepto y el aviso. **Fijo:** la regla según dónde quedó el origen, como en CU-CT y CT-INV-a.

**3. P-1 = a. Anular lo que recogió la apertura lleva su partida; eliminarlo se rechaza.** En CT-ORI-h.

> **Precisada el 2026-12-23** por «Respuesta del representante del usuario (2026-12-23): CT-ORI-h, P-1 a P-7 y hallazgos de la revisión»: al rearmar, la partida no se conserva, se anula y se vuelve a hacer; y las partidas accesorias de la compra se reversan con la fecha de la anulación.

- **Cuándo:** la anulación tiene fecha igual o posterior al inicio contable y el alta quedó `anterior_al_inicio`, se haya anulado antes o después de armar la apertura.
- **Fecha:** la de la anulación o, si ese mes ya cerró, el primer día abierto. La apertura y los meses cerrados no cambian.
- **Cuentas** (en una nota de crédito, al revés):

| Lado | Parte | Cuenta |
|---|---|---|
| Debe | Neto por pagar | `proveedores` con su tercero, o `documentos_por_asignar` |
| Debe | Retenciones | La transitoria: el sistema no las trae a la apertura y no sabe si ya se enteraron |
| Haber | Costo que **al corte de la apertura** estaba en una puente, de activos o de inventario | Esa puente, aunque después se haya descartado |
| Haber | IVA acreditable | `iva_credito_fiscal`; con el período declarado, `iva_por_rectificar` (V-5) |
| Haber | Gasto con su IVA no acreditable, y costo que al corte estaba fuera de una puente, aunque después haya vuelto a ella | La transitoria |

- **Corregido el 2026-12-23** (`diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-5d», punto 8). Antes se miraba dónde estaba el costo al anular. Pero al anular se deshacen también las partidas accesorias de la compra, y el costo vuelve a donde estaba al corte:

| El costo, al corte | Después, con partida propia | Haber al anular |
|---|---|---|
| En la puente | Nada, o se descartó | Puente |
| Fuera de la puente | Nada | Transitoria |
| Fuera de la puente | Se devolvió a la bandeja | Transitoria |

- El dato sale del primer cambio de marca con partida propia: si fue hacia la puente, al corte estaba fuera; si salió de ella, estaba dentro; sin ninguno, vale como está hoy. `estabaEnElPuente` se conserva en el evento.
- **Confirmado por `contador-guatemala` (2026-12-23), tercera fila:** la puente queda en 0.00 y la transitoria, en −10,000.00 (−11,200.00 sin crédito fiscal), para que el contador la salde.

- Ejemplos con Q10,000.00 más Q1,200.00 de IVA, todos con Debe a Proveedores por 11,200.00:

| Compra | Haber |
|---|---|
| Activo fijo, período sin declarar | Puente 10,000.00 e IVA crédito 1,200.00 |
| Gasto, período declarado | Transitoria 10,000.00 e IVA por rectificar 1,200.00 |
| Gasto de un pequeño contribuyente | Transitoria 11,200.00 |

- El contador salda la transitoria contra el gasto si es del mismo ejercicio, o contra `ajustes_de_ejercicios_anteriores` si es de uno anterior. El cierre ya pide motivo mientras tenga saldo. Para la ayuda: la partida no rectifica el IVA ni el ISR ya declarados.
- **Alcance:** una sola regla para todo lo que recogió la apertura, salvo lo que bloquean CT-ORI y CT-ORI-c. Si no cabe en un paso, el arquitecto lo parte en otra fila con el mismo plazo. En este paso entran:
  - compras y notas de crédito;
  - lo que se anula antes o junto con ellas: pagos, ajustes, reintegros y retiros de Cuentas por pagar, recepciones de Inventarios, comprobantes de Caja chica y gastos de Cuentas por liquidar;
  - Bancos: un cheque de antes del inicio que nadie cobró puede anularse meses después.
- **Los demás módulos** (Planilla, Multimoneda, Cultivos y otros): desde este paso el hecho lleva un detalle visible que pide al contador asentarlo, y el arquitecto deja una tabla con lo que falta. Cada uno lleva su fila, antes del primer cliente que lo use.
- **Para el diseño:**
  - Se mira el estado del alta, no si hay partidas vigentes: una partida accesoria haría creer que ya se deshizo.
  - Las dos puentes cuentan el documento por la fecha de su anulación, como Cuentas por pagar. Va junto con la partida: en el caso 15, la apertura pasa de Q10,000.00 acreedora a cero.
  - Al rearmar, la partida se conserva *(cambiado el 2026-12-23: se anula y se vuelve a hacer)* y se vuelve a procesar la anulación de una compra registrada tarde.
  - Cuentas por pagar informa su cuenta en la cuadratura aunque esté en cero.
  - Si falta un enlace, el hecho queda `con_error` y la anulación no se detiene. Con Contabilidad apagada, la partida sale al reprocesar.
- **Eliminar** se rechaza, con Contabilidad activa o apagada, si la apertura armada incluye la compra. Sin apertura armada, con la carga reabierta o si se registró tarde, se elimina como hoy. No impide borrar una empresa completa. Mensaje: «La apertura de la contabilidad ya incluye esta compra, por eso no se puede eliminar. Anúlela y escriba el motivo: la contabilidad se corrige con la fecha de la anulación.» La otra salida (reabrir la carga, eliminar y volver a cerrarla) va en la ayuda.
- **Predeterminado:** la partida sale siempre. **Configurable:** las cuentas, por enlace. **Fijo:** que haya partida, su fecha y que no se elimine. No lo impone una ley: es control interno, para que el mayor y los auxiliares coincidan en cualquier rubro o régimen.

**4. P-2 = a. La bandeja lista lo descartado.** En AF-3d y, en «Por recibir» de Inventarios, INV-5d.

- La bandeja abre en lo pendiente y un filtro muestra «Descartadas»: las más recientes primero, por páginas, con filtros de fecha y proveedor. Debe servir en celular.
- Cada una muestra documento, proveedor, fecha, concepto, costo, motivo, quién y cuándo. Solo de documentos vigentes y sin Excel.
- «Devolver a la bandeja» usa el permiso de descartar de hoy; quien solo ve la bandeja ve la lista sin el botón. Al devolver salen los avisos del servidor.
- Forma, según el arquitecto: ruta propia en cada bandeja (`GET …/bandeja/descartadas`), 50 por página y un índice parcial por módulo. Los datos ya se guardan.
- Texto al descartar: en lugar de «solo mientras no recargue la página», «Si se equivoca, búsquela en «Descartadas» y devuélvala a la bandeja.» En Activos fijos, hasta CT-ORI-g y con Contabilidad activa, agrega: «Si la compra ya está en la contabilidad, pida al contador que pase su costo de la puente al gasto.»
- **Predeterminado:** abre en lo pendiente. **Configurable:** nada; quién devuelve lo decide el permiso. **Fijo:** que un descarte se pueda corregir.
- **Precisado:** en una compra anterior al inicio de la empresa cambia el texto al descartar. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa», decisiones 2 y 3.

**5. Cuándo se une CT-ORI-d.** Con la decisión 1 programada y probada, y esta respuesta y las filas nuevas anotadas. No espera a CT-ORI-g, CT-ORI-h, AF-3d ni INV-5d, ni otra validación del contador.

**Filas nuevas de la tabla de pasos (después de CT-ORI-f; también en `diseno-cultivos.md`)**

| **CT-ORI-g** | **Hecho (2026-12-23), servidor y pantallas; obligatorio antes del primer cliente en producción.** La puente de compras de activos se salda sola: aplicar a un activo una nota de crédito sin marca, descartar una línea, devolverla, llevarla a bien de control y deshacerlo llevan su partida (regla A/B/C); lo hecho antes de armar la apertura no, porque ella ya lo trae. Los eventos de capitalización, mejora y costo anulado dicen de qué documento y línea viene cada costo. Concepto de gasto en las ventanas de descarte y de bien de control; aviso de la nota sin marca con su clave; el Libro de compras propone en la nota la marca de su factura; se retira el aviso al devolver. Definidos los costos manuales, la puente entra en la cuadratura mensual. Pruebas: nota sin marca del mismo ejercicio, de otro, recogida por la apertura y pendiente; aplicar y anular la nota; descartar y devolver antes y después de armar, y con la apertura rearmada; bien de control que se deshace; ida y vuelta con cada cuenta en cero; sin crédito fiscal; IVA no acreditable con cuenta propia; aviso encendido y apagado; cuadratura sin diferencia con compras por capitalizar y con una diferencia real; Activos fijos apagado; Contabilidad apagada y reproceso. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones», decisión 2 | backend + frontend chico | CT-ORI-d | — |

| **CT-ORI-h** | **h1, h2 y h3 hechos (2026-12-23); los tres pasos son obligatorios antes del primer cliente en producción. Diseño validado con correcciones (2026-12-23):** «CT-ORI-h: diseño (2026-12-23)», al final, con la respuesta del representante; antes de cada paso, `contador-guatemala` relee lo que cambió (V-1 a V-4). Anular lo que recogió la apertura lleva su partida con la fecha de la anulación; al rearmar se anula y se vuelve a hacer, en todos los módulos. En una compra recogida, sus partidas de descarte, devolución o marca se reversan con esa fecha. Eliminarla se rechaza. **CT-ORI-h1:** motor, compras y notas, las dos puentes, rearme, rechazo al eliminar y detalle visible en todos los módulos, con «Marcar como resuelto» (servidor y pantalla). **CT-ORI-h2:** Cuentas por pagar, Caja chica, Cuentas por liquidar, recepciones y la diferencia explicada en la revisión del cierre. **CT-ORI-h3:** Bancos y labores de Cultivos, con las tres pruebas de CU-9d; la corrección de notas bancarias, en su propio commit. Migraciones previstas `0032` y `0033`. Pruebas en la sección 10 del diseño | backend + frontend | CT-ORI-f, CT-ORI-g | — |

**Fila nueva en `diseno-activos-fijos.md`, después de AF-3c**

| AF-3d | Lista de líneas descartadas en «Por capitalizar», con «Devolver a la bandeja», sus avisos y el texto corregido; índice parcial. Pruebas: descartada otro día y por otro usuario, devuelta con y sin aviso, sin permiso, documento anulado, paginación, otra empresa | backend chico + frontend | **Pendiente; antes del primer cliente que use Activos fijos.** Después de CT-ORI-d. Ver `diseno-contabilidad.md`, respuesta de CT-ORI-d, decisión 4 |

**Fila nueva en `diseno-inventarios.md`, después de INV-5c**

| INV-5d | Lista de lo descartado en «Por recibir», con «Devolver a la bandeja»; índice parcial | backend chico + frontend — **pendiente**; antes del primer cliente que use Inventarios. Ver `diseno-contabilidad.md`, respuesta de CT-ORI-d, decisión 4 |

**Otros textos por corregir**
- **Fila CT-ORI-d** (en los dos diseños): se quita «falta que lo valide `contador-guatemala`»; queda «validado, correcto con ajustes» cuando la decisión 1 esté programada.
- **«CT-ORI-d: diseño de datos»:** regla del saldo, consulta, tabla de casos, aviso al devolver y pruebas 7, 8, 20 y 21. Las desviaciones 1 y 2 remiten a CT-ORI-g y la 3, al texto nuevo. «Fuera de este paso» y «Por confirmar» quedan respondidos, con enlace a esta respuesta.
- **«CT-ORI-d programado»:** decisiones y pendientes.
- **§3.6, línea de CT-ORI-d:** cada costo y mejora por su fecha; descartes y bienes de control, como estén al armar.
- **Respuesta de CT-ORI-b, decisión 5:** las dos filas y el aviso, con enlace aquí.
- **«Antes del inicio»** (lo programado en CT-4): lo confirmado el 2026-12-21 vale para cancelaciones con fecha anterior al inicio; las posteriores, de algo que recogió la apertura, llevan partida desde CT-ORI-h.
- **Segunda respuesta de CT-INV-a, decisión 2:** «el tratamiento que ya existe» no existía; es el de CT-ORI-h.
- **«Lo pendiente de este paso», puntos 1, 2 y 11:** remiten a CT-ORI-g.
- **`diseno-activos-fijos.md`** (§6.2 y notas de AF-3c) y fila INV-5c de **`diseno-inventarios.md`:** remiten a AF-3d e INV-5d.
- **`docs/PLAN.md`:** bitácora con esta respuesta y los cuatro pasos; el pendiente del 2026-11-19 sobre las descartadas queda respondido.
- **`docs/DONDE-QUEDAMOS.md`:** CT-ORI-g y CT-ORI-h en lo obligatorio antes del primer cliente; AF-3d con Activos fijos e INV-5d con Inventarios.

**Pendientes que no frenan**
- `contador-guatemala`: cotejar con el texto oficial la Ley del IVA (arts. 16 a 18), la LAT (arts. 21 num. 15 y 26), el Código de Comercio (art. 373) y la resolución SAT-DSI-1793-2026. Mientras tanto no se citan en pantalla.
- Libro de compras: `textos-de-documentos.ts` del cliente dice que el emisor anula «solo hasta el vencimiento de la declaración del IVA»; según el contador, falta la vía extemporánea. ~~Se corrige después de ese cotejo.~~ **Respondido (2026-12-23):** el texto nuevo va en CT-ORI-g, sin citar artículos.

**Configuración:** una sola clave nueva, `activos-fijos.bandeja.avisar_nota_sin_marca`, en CT-ORI-g. Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. Las respuestas CU-CT y §9.3 de Cultivos no cambian.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

### Respuesta del representante del usuario (2026-12-22): CT-ORI-d, prueba de la fecha de efecto y compras anteriores al inicio de la empresa

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Precisa las decisiones 2 y 4 de la respuesta anterior de CT-ORI-d, que eran del representante. Sale de los dos dictámenes y de leer el diseño y el código: el representante no ejecutó pruebas.

- «La puente» es `puente_compras_de_activos` (en Inventarios, `puente_compras_de_inventario`) y «la transitoria», `apertura_por_regularizar`.
- «Compra anterior» es la de un documento emitido antes de la fecha de inicio de la **empresa** y registrado en el Libro de compras porque no estaba en el sistema anterior (C-U8-1).
- Las preguntas 1 y 2 son la P-1 y la P-2 del dictamen del contador, no las de la respuesta anterior.

| Asunto | Decisión | Configurable por empresa | Dónde |
|---|---|---|---|
| Hallazgo (medio). Falta la prueba cuando la empresa y la contabilidad empiezan el mismo día | **Se agrega**, con dos compras y una nota de crédito | Nada | CT-ORI-d, antes de unir |
| Pregunta 1. ¿Cómo se capitaliza una compra anterior? | **Desde la bandeja**, en un activo nuevo o bien de control, con la fecha de adquisición de la factura y el uso desde el inicio de la empresa | Nada | AF-3d |
| Pregunta 2. ¿Se pregunta la causa al descartarla? | **Sí**; se propone «Ya está en los saldos iniciales», que va a la transitoria | La causa propuesta, las cuentas y el concepto de gasto | CT-ORI-g; en Inventarios, INV-5d |
| Lo hecho antes de armar la apertura | No lleva partida **solo si la apertura recogió la compra** | Nada | CT-ORI-g |

**Cuándo se une CT-ORI-d.** Con las pruebas de la decisión 1 en verde y esta respuesta anotada. No espera a AF-3d, CT-ORI-g ni INV-5d, ni otra validación: la de `contador-guatemala` queda cumplida con su dictamen.

**Por qué**
- En lo contable se sigue al contador y en lo técnico al arquitecto, que le deja al contador la fecha y la cuenta.
- A la transitoria va lo que solo el contador puede clasificar (P-2 = a del dueño, 2026-11-29), igual que la existencia inicial de Inventarios (C-5 de CT-INV-a).
- Es lo conservador con el impuesto: un costo que ya está en los saldos iniciales no se deduce otra vez como gasto.
- Registrar en enero una factura de diciembre es normal. Hoy la bandeja no deja llevarla a un activo nuevo y manda a cargar el bien como saldo inicial; así queda dos veces.

**Resumen de los dictámenes**
- **`contador-guatemala`: CT-ORI-d correcto, solo falta la prueba; CT-ORI-g correcto con ajustes.** Da los montos de la prueba. Encontró que el bien queda dos veces si se sigue el mensaje de la bandeja, y que Inventarios manda al gasto un costo que ya estaba en el saldo inicial. Recomienda la fecha de la factura y preguntar la causa. Calculó a mano y consultó copias no oficiales de las leyes.
- **`arquitecto-de-datos`: nada frena CT-ORI-d, salvo la prueba.** En una copia temporal quitó la regla: la puente subió de Q18,000.00 a Q26,000.00 y salió el aviso. Con una sola línea descartada la falla no se nota; por eso pide dos. También precisa cuándo lleva partida lo hecho antes de armar la apertura.
- **Diferencias entre los dos, resueltas aquí:**

| Punto | Contador | Arquitecto | Queda |
|---|---|---|---|
| Fecha de adquisición | La de la factura | La de inicio de la empresa | La de la factura |
| Cuenta de «Ya está en los saldos iniciales» | La transitoria | `puente_de_apertura` | La transitoria |
| Causa propuesta | «Ya está en los saldos iniciales» | «Es un gasto» | La del contador, configurable |
| Paso de la pregunta 1 | CT-ORI-g | AF-3d | AF-3d: es de la bandeja y no necesita partidas nuevas |

**1. La prueba de la fecha de efecto. Antes de unir CT-ORI-d.** La regla no cambia: una compra cuenta desde la mayor entre su emisión y el inicio de la empresa.

*Prueba 23, por la API y con PostgreSQL* (modelo: `contabilidad-hechos-inventarios-puente.api.prueba.ts`):
- Empresa y contabilidad desde el 1 de enero de 2026 (`desde_la_carga`).
- Compra A: factura del 10 de diciembre de 2025 por Q11,200.00, con su nota marcada, también de diciembre, por Q2,240.00. Las dos siguen pendientes al cerrar la carga.
- Compra B: otra factura del mismo día por Q11,200.00. Se descarta **antes** de cerrar la carga y se devuelve después.

| Mayor al 1 de enero, con la carga cerrada | Solo A (montos del contador) | A y B |
|---|---|---|
| Puente, deudora | 8,000.00 | 18,000.00 |
| IVA crédito fiscal, deudor | 960.00 | 2,160.00 |
| Proveedores, acreedor | 8,960.00 | 20,160.00 |
| Línea de la puente en la apertura | Ninguna | Ninguna |

- Al devolver B, `avisos` viene vacío.
- La prueba debe fallar si se quita la regla en `puente-de-compras.drizzle.ts` o en `devolver-linea.ts`.
- No capitaliza: hoy se rechaza, y eso cambia en AF-3d.
- Con CT-ORI-g cambia un monto: mientras B esté descartada la puente baja a 8,000.00, y vuelve a 18,000.00 al devolverla.

*Unitaria:* en `responder-a-contabilidad.prueba.ts`, el doble de la puente comprueba el corte y la fecha de inicio de la empresa que recibe.

**2. Pregunta 1. La compra anterior se capitaliza desde la bandeja. En AF-3d.**

- Vale para un activo nuevo, varias unidades y un bien de control. El alta manual con fecha anterior sigue rechazada, porque ahí ninguna compra la respalda. El saldo inicial queda para lo que ya estaba en el balance anterior.
- **Fecha de adquisición:** la de la factura, como en las demás compras de la bandeja. Con la de inicio, la ficha no coincidiría con la factura; además, antes de ese día sería una fecha futura y se rechazaría.
- **Inicio de uso:** no antes del inicio de la empresa, aunque el bien ya se usara, porque el primer mes de depreciación que se cierra es el de esa fecha. La depreciación de antes no se carga. Mensaje: «La fecha de inicio de uso no puede ser anterior al inicio de la empresa (dd/mm/aaaa).» La fecha de una mejora sigue la misma regla. Los saldos iniciales conservan la suya.
- Según el código leído, no lleva migración, y `arquitecto-de-datos` resuelve tres cosas:
  1. Poner en uso y registrar una mejora hoy no comparan su fecha con el inicio de la empresa.
  2. Un activo así impediría siempre cambiar la fecha de inicio (`otrosConAdquisicionAnterior`). Debe impedirlo solo si su uso es anterior a la fecha nueva.
  3. En «Movimientos del período», el alta y el costo salen con la fecha de la factura, antes del primer mes. Hay que definir cómo se ven.
- **Textos:**

| Dónde | Texto |
|---|---|
| Línea anterior, en la bandeja | «Si el bien no estaba en el balance anterior, capitalícelo aquí y no lo cargue como saldo inicial. Si ya estaba, va en los saldos iniciales: descarte esta línea.» |
| Alta manual con fecha anterior | «La fecha de adquisición es anterior al inicio de la empresa (dd/mm/aaaa). Si la factura está en el Libro de compras, capitalícela desde «Por capitalizar». Si el bien ya estaba en el balance anterior, cárguelo como saldo inicial.» |
| Al descartar una compra anterior, con Contabilidad activa y hasta CT-ORI-g | «Si la compra ya está en la contabilidad, avise a su contador y dígale por qué la descarta: si era un gasto o si el bien ya está en los saldos iniciales. En el segundo caso, el costo no va al gasto.» |

- En esas compras la ventana de descarte deja de decir «se toma como gasto». Las demás líneas conservan el texto de la decisión 4 anterior.
- **Mientras tanto:** crear el activo a mano con la fecha de inicio de la empresa y asignarle la línea. Según el arquitecto, funciona.

**3. Pregunta 2. Al descartar una compra anterior se pregunta la causa. En CT-ORI-g y, en Inventarios, INV-5d.** En las demás líneas la ventana no la pide.

- **Precisado el 2026-12-23, en Inventarios:** en una compra posterior al inicio la ventana ofrece una casilla sin marcar, «La mercadería ya estaba contada en el saldo inicial». Ver `diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-5d», punto 3. En Activos fijos se decide en CT-ORI-g.

| Causa | Debe | Haber |
|---|---|---|
| «Ya está en los saldos iniciales» (propuesta) | La transitoria, en cualquier ejercicio | La puente |
| «Es un gasto» | En Activos fijos, el gasto del concepto con la regla de la decisión 2 anterior; en Inventarios, como hoy | La puente |

- En una nota de crédito, al revés. Devolver la línea abona lo que cargó el descarte. Si la partida de la compra está pendiente o con error, la del descarte espera, como ya se decidió.
- **Por qué se propone la primera:** un costo de más en la transitoria se ve en cada cierre; en el gasto no se ve y se deduce dos veces.
- **Por qué no va contra `puente_de_apertura`:** si la partida del contador ya traía el bien, esa cuenta quedaría con saldo y no se podrían imprimir en definitivo el Libro de Inventarios ni los Estados Financieros (P-4 = sí del dueño, 2026-11-29).
- **Cómo la salda el contador (va en la ayuda):** ~~lo usual es contra Proveedores~~. **Reemplazado el 2026-12-23:** según `contador-guatemala`, eso es incorrecto; la cuenta depende de lo que traía el balance inicial, y contra `puente_de_apertura` queda confirmado si no traía ni la mercadería. El texto de la ayuda está en `diseno-inventarios.md`, «Respuesta del representante del usuario (2026-12-23): INV-5d», punto 5, y vale también para CT-ORI-g.
- Se pregunta con Contabilidad activa o apagada: ya viene marcada, y así el dato no falta si la empresa la activa después. La ventana de bien de control no la pide: si el bien ya está en los saldos iniciales, la línea se descarta.
- La causa se guarda con el descarte (columna nueva en `activos_fijos.descartes_de_lineas`), queda en la auditoría, va en el evento y se ve en la lista de descartadas. Los descartes ya hechos no la tienen; `arquitecto-de-datos` define cómo se completan.
- **Clave nueva en cada módulo:** `activos-fijos.bandeja.causa_al_descartar_compra_anterior` e `inventarios.recepciones.causa_al_descartar_compra_anterior`. Valores: `saldos_iniciales` (predeterminado), `gasto` o `ninguna` (obliga a elegir). Niveles: cuenta y empresa. Los especialistas dejaban configurables solo las cuentas y el concepto; se agrega porque el dueño pide que se pueda cambiar lo que el sistema propone.

*En Inventarios:*
- Hoy la línea que ya estaba en el saldo inicial va al gasto, y la ventana lo recomienda. Con la causa va a la transitoria. La ventana y el aviso del servidor dicen que vuelve a ser gasto solo si se elige «Es un gasto», y se quita «Úsela también si la línea ya estaba en el saldo inicial».
- Texto de la línea anterior en «Por recibir»: «Si la mercadería ya está en el saldo inicial, descarte esta línea. Si no, recíbala aquí y no la cargue también allá.»
- Descartar sigue quitando la marca en el libro (P-2 = a del dueño, 2026-11-18). El contador sugiere conservarla en este caso. No se hace: cambiaría esa decisión, y el costo queda bien con la regla que sigue.
- **Cultivos no ofrece ni acepta esa línea en «Por asignar».** Sin la marca, hoy la lista y, después de cerrar el primer mes de Inventarios, deja cargarla a un ciclo: el costo contaría dos veces. Lo comprueba Cultivos; Inventarios no supone siembras.

**4. Lo hecho antes de armar la apertura (precisa la decisión 2 anterior). En CT-ORI-g.**
- No lleva partida solo si la apertura recogió la compra (su alta quedó `anterior_al_inicio`).
- Si la compra tiene partida propia, descartar, devolver, llevar a bien de control y deshacerlo llevan siempre la suya. Con la contabilidad desde el inicio de la empresa siempre es así.
- Hasta CT-ORI-g, ese saldo queda en la puente y lo salda el contador.

**Predeterminado, configurable y fijo**
- **Predeterminado:** la causa «Ya está en los saldos iniciales».
- **Configurable por empresa:** la causa propuesta, las cuentas (por enlace) y el concepto de gasto.
- **Fijo:** la fecha de efecto, la fecha de adquisición de la factura, el uso desde el inicio de la empresa y que lo que ya está en los saldos iniciales no vaya al gasto. Si se pudiera elegir, el mismo costo contaría dos veces o la puente no llegaría a cero.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. Sin crédito fiscal cambia el monto, no la regla.

**Filas que cambian**

**CT-ORI-g, en los dos diseños:**
- «lo hecho antes de armar la apertura no, porque ella ya lo trae» pasa a «lo hecho antes de armar la apertura no, si ella recogió la compra; si la compra tiene partida propia, sí».
- Después de «Concepto de gasto en las ventanas de descarte y de bien de control» se agrega: «causa al descartar una compra emitida antes del inicio de la empresa, con su clave».
- A las pruebas se agrega: «con la contabilidad desde el inicio de la empresa, descartar antes de armar con cada causa (la puente queda en cero y, con «Ya está en los saldos iniciales», el gasto no cambia) y devolver (la cuenta que cargó el descarte vuelve a cero); nota de crédito con cada causa; los tres valores de la clave».
- Al final se agrega: «Ver también la respuesta sobre compras anteriores al inicio de la empresa, decisiones 3 y 4».

**AF-3d, en `diseno-activos-fijos.md` (reemplaza la fila):**

| AF-3d | Lista de líneas descartadas en «Por capitalizar», con «Devolver a la bandeja», sus avisos y el texto corregido; índice parcial. Además, capitalizar una compra emitida antes del inicio de la empresa en un activo nuevo o bien de control: fecha de la factura, uso y mejoras desde el inicio, cambio de la fecha de inicio y textos. Pruebas: descartada otro día y por otro usuario, devuelta con y sin aviso, sin permiso, documento anulado, paginación, otra empresa; compra anterior capitalizada antes de la fecha de inicio, con la carga abierta y con la carga cerrada, con la puente en cero; varias unidades y nota de crédito; bien de control nuevo; sin crédito fiscal; uso o mejora anterior al inicio, rechazados; alta manual con fecha anterior, todavía rechazada; cambio de la fecha de inicio, permitido y rechazado; Contabilidad apagada Hereda de CT-ORI-g el rechazo `nota_antes_de_su_fecha` y el conflicto al cambiar el inicio de la empresa: su prueba de capitalizar antes del inicio usa una nota **con marca**; suma en la bandeja el aviso «Se puede aplicar a un activo desde el dd/mm/aaaa». | backend + frontend | **Pendiente; antes del primer cliente que use Activos fijos.** Después de CT-ORI-d. Ver `diseno-contabilidad.md`, las dos respuestas de CT-ORI-d |

**INV-5d, en `diseno-inventarios.md` (reemplaza la fila):**

| INV-5d | Lista de lo descartado en «Por recibir», con «Devolver a la bandeja»; índice parcial. Además, causa del descarte en una compra emitida antes del inicio de la empresa: «Ya está en los saldos iniciales» va a `apertura_por_regularizar` y no al gasto, y Cultivos no ofrece ni acepta esa línea para un ciclo. Lo diseña `arquitecto-de-datos` (si no cabe en un paso, lo parte en otra fila con el mismo plazo) y lo valida `contador-guatemala`. Pruebas: las dos causas, en compra y en nota de crédito, con la puente en cero y el gasto sin cambio en la primera; ida y vuelta con cada cuenta en cero; IVA no acreditable; los tres valores de la clave; la línea rechazada en Cultivos antes y después de cerrar un mes de Inventarios; Contabilidad apagada y reproceso; en la lista, otro día y otro usuario, sin permiso, documento anulado, paginación y otra empresa | backend + frontend — **pendiente**; antes del primer cliente que use Inventarios. Ver `diseno-contabilidad.md`, las dos respuestas de CT-ORI-d |

**Otros textos por corregir**
- **«CT-ORI-d: diseño de datos»:** la prueba 23 y la unitaria.
- **«CT-ORI-d programado»:** en los pendientes, las compras anteriores (AF-3d, CT-ORI-g e INV-5d).
- **Respuesta anterior de CT-ORI-d, con enlace aquí:** decisión 2 («Lo hecho antes de armar la apertura no lleva partida») y decisión 4 (texto al descartar).
- **`diseno-activos-fijos.md`:** §6.2, §6.3, §6.4, §6.6, §8 y el error `fecha_anterior_al_inicio`, al programar AF-3d; §5.5, al programar CT-ORI-g.
- **`diseno-inventarios.md`:** §5.16 y §6.3, al programar INV-5d.
- **`diseno-cultivos.md`:** §3.4 («Qué líneas del libro se pueden asignar»), al programar INV-5d. Las respuestas CU-CT y §9.3 no cambian.
- **`docs/PLAN.md`:** bitácora con esta respuesta.

**Pendientes que no frenan**
- `contador-guatemala`: cotejar con el texto oficial la Ley del IVA (art. 20) y el Decreto 10-2012 (arts. 23 e, 25 y 26). Mientras tanto no se citan en pantalla.
- ~~Cultivos: el gasto de una compra anterior (por ejemplo, un flete de diciembre) se rechaza al cargarlo a un ciclo, por su fecha; después de cerrar el primer mes de Inventarios se acepta. Lo vio el representante en el código. `contador-guatemala` y `arquitecto-de-datos` dicen si debe usar la fecha de efecto, antes del primer cliente que use Cultivos.~~ **Respondido (2026-12-22):** usa la fecha de efecto, y se pregunta si el gasto ya está en el saldo inicial del ciclo. Pasos CU-5f, CU-5g y CU-9d de `diseno-cultivos.md`, «Respuesta del representante del usuario (2026-12-22): CU-5f, fecha del gasto de una compra anterior al inicio de la empresa».

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

## CT-ORI-g: diseño de datos (2026-12-23)

Diseño de `arquitecto-de-datos` para el paso CT-ORI-g (§15). Sigue la decisión 2 de «Respuesta del representante del usuario
(2026-12-22): CT-ORI-d, P-1, P-2, C-1 a C-3 y desviaciones» (aquí, **D-2**) y las decisiones 3 y 4 de la respuesta sobre compras anteriores
al inicio de la empresa (**D-3** y **D-4**). **Validado por `contador-guatemala`, correcto con ajustes**, que ya están aquí junto con la
«Respuesta del representante del usuario (2026-12-23): CT-ORI-g, C-1 a C-7, P-1 a P-3 y aviso para CT-ORI-h» (al final de esta sección;
aquí, **D-5**). Se hizo leyendo el código y la base de desarrollo; la consulta de la cuadratura **no se probó** en una base: es la primera
prueba del paso 7.

**Corregido el 2026-12-23** con cuatro hallazgos de `contador-guatemala`: un segundo descarte en el año siguiente, las fechas anteriores al
inicio contable, decidir por costo y no por hecho, y la mejora con fecha anterior a su nota.

Tres nombres cortos: la **puente** es `puente_compras_de_activos`; la **transitoria**, `apertura_por_regularizar`; una **salida** es un
descarte o llevar una línea a un bien de control.

### En breve

- **La puente se salda sola.** Cada salida, su vuelta y cada nota de crédito sin marca aplicada llevan su partida. La cuenta depende de
  dónde quedó la compra (regla A/B/C), que se decide **antes** de mirar la fecha y **costo por costo**.
- **Volver copia al revés la partida de la salida**, cuenta por cuenta. No se calcula de nuevo, así que la ida y vuelta queda en cero
  aunque hayan cambiado los enlaces.
- **Costos manuales:** dejan de tocar la puente. Dicen de dónde salen y usan un rol nuevo, `costos_manuales_de_activos`.
- **La puente entra en la cuadratura mensual**, siempre, aun en cero.
- **Base de datos:** Activos fijos `0017` (columnas en `descartes_de_lineas` y `costos`) y una de Contabilidad (el rol nuevo). Sin tablas
  ni políticas RLS nuevas.
- **Datos existentes:** la base de desarrollo tiene 0 descartes, 0 costos manuales y 0 costos de bienes de control (consulta del
  2026-12-23), y no hay clientes en producción.

### Lo encontrado en el código

| # | Hallazgo | Consecuencia | Qué se hace |
|---|---|---|---|
| 1 | Descartar y devolver no publican evento; el descarte no guarda causa ni concepto | Contabilidad no se entera | Dos eventos y dos columnas |
| 2 | `mejora_capitalizada` solo trae el total; `costo_anulado` no dice de qué línea viene | No se sabe si una nota abonó el gasto o la puente | Versión 2 de los tres eventos |
| 3 | `CanceladorDePartidas` anula o reversa y, con el ejercicio cerrado, usa `ajustes_de_ejercicios_anteriores` | D-2 pide `otros_ingresos` al devolver algo de otro ejercicio | La vuelta es una partida propia, no una cancelación |
| 4 | `ResolutorDelOrigen` en el mismo ejercicio deja las cuentas de la regla | Si la salida cargó la transitoria o ajustes, la vuelta abonaría el gasto | Forma nueva: copiar la partida de la salida |
| 5 | `cambioPrevio` compara siempre con el último cambio | Recogida, devuelta y descartada otra vez iría al gasto y no a la transitoria; y un costo de otro año que volvió de ajustes, al gasto de este | No se usa: se mira la historia de la línea, solo si la compra tiene partida propia («Otro ejercicio») |
| 6 | `ReclasificarCosto` anula el costo y crea otro en la otra obra | En otro año, una nota sin marca daría un ingreso y un ajuste falsos | El costo nuevo recuerda su raíz y pasarlo no mueve la clasificación |
| 7 | `CancelarAperturas` solo anula lo registrado tarde, por su fecha | Un descarte posterior al inicio quedaría dos veces al rearmar | Se amplía (ver «Rearme») |
| 8 | Anular un documento con una línea descartada se permite; con costos vigentes, no | La partida del descarte debe deshacerse con la compra | El descarte es partida accesoria **del documento**, como la marca de inventario |
| 9 | `apertura_por_regularizar` no declara Activos fijos entre sus módulos | La pantalla de Enlaces no la pediría a quien solo usa Activos fijos | Se suma `activos-fijos` |
| 10 | `planDesdeElInicio` quita la partida de todo hecho anterior al inicio y ocurrido antes de armar, **antes** de buscar el origen | Una compra con partida del 1 de enero y descartada el 20 de diciembre deja su costo en la puente | Estas partidas se saltan ese filtro: el resolutor decide primero dónde quedó la compra |
| 11 | El hecho tiene un solo estado, pero un `activo_capitalizado` puede traer costos de compras con destinos distintos | Una vuelta decidida por el estado del hecho deja sin asentar los demás costos o copia una partida que no existe | Una partida por costo, y la vuelta se decide por costo |

### Opciones y elección

| Tema | Elegida | Descartadas |
|---|---|---|
| Cómo se vuelve | Partida nueva con las líneas de la salida al revés; las de resultados cambian de cuenta si la salida fue de otro ejercicio | Cancelar la partida: no llega a `otros_ingresos` y cambia meses abiertos ya revisados. Volver a aplicar la regla: falla si cambió un enlace |
| De quién es la partida | Descarte: del documento de compra, `accesoria`. Costo: recurso nuevo `activos-fijos.clasificacion-de-costos` con el id del costo raíz | Todo del documento: no distingue dos costos de la misma nota. Todo del descarte: al anular la compra quedaría huérfana |
| Falta de concepto | El hecho queda `con_error` y se completa en Activos fijos; el dato viaja en un evento aparte | Pedirlo en la bandeja de Contabilidad: quien sabe qué era es quien descartó. Corregir el evento: el registro no se cambia |
| Cuándo se exige el concepto | Solo si la partida lo va a usar (compra con partida, mismo ejercicio) | Siempre: detendría hechos que van a la transitoria o a ajustes |
| Contrapartida del costo manual | Rol con llave obligatoria, como `entradas_sin_compra` | Un rol por causa: seis roles y seis revisiones. Una cuenta general: esconde una causa en otra |
| Costo que recuerda su raíz | Columna `costo_raiz_id` | Buscar la cadena en la auditoría: no es una fuente de datos |

### Tablas

#### `activos_fijos.descartes_de_lineas` (cambia)

| Columna nueva | Tipo | Nulo | Regla |
|---|---|---|---|
| `causa` | text | sí | `saldos_iniciales` o `gasto`. Solo en una compra emitida antes del inicio de la empresa; en las demás, nula y vale como gasto |
| `concepto_de_gasto_id` | uuid | sí | A qué gasto va. Nulo si falta por completar o si la causa es `saldos_iniciales` |
| `evento_publicado` | boolean | no, `false` | `true` en todo descarte nuevo. `false` marca los anteriores a este paso |

- `descartes_de_lineas_causa`: `causa is null or causa in ('saldos_iniciales', 'gasto')`.
- `descartes_de_lineas_concepto_segun_causa`: `concepto_de_gasto_id is null or causa is distinct from 'saldos_iniciales'`.
- `descartes_de_lineas_concepto_fk`: `(concepto_de_gasto_id, empresa_id)` → `libro_de_compras.conceptos_de_gasto (id, empresa_id)`, sin
  borrado en cascada.
- Índices `descartes_de_lineas_concepto_idx (concepto_de_gasto_id) where concepto_de_gasto_id is not null` y
  `descartes_de_lineas_linea_idx (linea_de_documento_id)`, para la historia de la cuadratura.

#### `activos_fijos.costos` (cambia)

| Columna nueva | Tipo | Nulo | Regla |
|---|---|---|---|
| `concepto_de_gasto_id` | uuid | sí | El gasto de un costo de bien de control |
| `contrapartida` | text | sí | De dónde sale un costo manual (lista en «Costos manuales») |
| `costo_raiz_id` | uuid | sí | El primer costo de la cadena, si nació de una reclasificación entre obras |

- `costos_concepto_segun_origen`: `concepto_de_gasto_id is null or origen in ('linea_de_compra', 'manual')`.
- `costos_contrapartida`: `contrapartida is null or (origen = 'manual' and contrapartida in ('importacion', 'planilla_de_obra',
  'compra_sin_factura', 'aporte', 'donacion_recibida', 'desmantelamiento', 'otra'))`. Admite nulo solo por los costos anteriores a este paso:
  el dominio la exige en todo costo manual nuevo.
- `costos_raiz_no_es_el_mismo`: `costo_raiz_id is null or costo_raiz_id <> id`.
- `costos_concepto_fk`, igual que la anterior. `costos_raiz_fk`: `(costo_raiz_id, empresa_id)` → `costos (id, empresa_id)`.
- Índices parciales `costos_concepto_idx (concepto_de_gasto_id)` y `costos_raiz_idx (costo_raiz_id)`, cada uno `where … is not null`.

Que el concepto sea de un bien de control lo comprueba el dominio: `tipo_de_registro` está en `activos` y no cambia después del alta.
`costoReclasificado` copia `contrapartida` y pone `costo_raiz_id = original.costo_raiz_id ?? original.id`.

#### Lo demás

- **RLS:** las dos tablas ya tienen `politicaPorEmpresa()`; las columnas quedan cubiertas.
- **Privilegios:** sin cambios. Activos fijos no clasifica sus tablas en `privilegios-restringidos.ts`.
- **Dependencias:** la llave va a Libro de compras, que ya está en `dependeDe`.
- **Auditoría permanente:** la migración agrega `activos-fijos.bandeja` a `core.recursos_de_auditoria_permanente`, porque desde ahora un
  descarte decide si un costo es gasto. `activos-fijos.costos` ya está.

#### Migraciones

| Módulo | Archivo | Qué hace |
|---|---|---|
| Activos fijos | `0017_ct_ori_g_salidas_de_la_puente` | Lo anterior. Aditiva, sin llenar datos |
| Contabilidad | `<siguiente>_ct_ori_g_costos_manuales` (al 2026-12-23, `0029`: la `0028` es de CT-ORI-f) | Rehace `enlaces_rol_valido` con el rol nuevo |

- **La de Contabilidad:** antes del paso 5 se trae `integracion-b` a la rama y se genera ahí con `bd:generar`. Si después entra otra, se borran
  su SQL, su snapshot y su entrada del `_journal.json`, y se genera de nuevo; no se renombra a mano.
- La migración nueva se suma a la lista `MIGRACIONES` de `contabilidad/dominio/enlaces-rol-valido.prueba.ts`.
- **Antes de aplicar `0017` en una base que ya tenga datos** se repite la consulta de «En breve», con el usuario propietario (con
  `arrancar_app`, RLS daría 0 siempre). Qué hacer si hay filas: D-5, decisión 8.

### Eventos (`core/contratos/activos-fijos.contratos.ts` y `activos-fijos-mejoras.contratos.ts`)

```ts
/** De qué compra viene un costo y dónde lo dejó el Libro de compras. Montos en centavos, siempre positivos. */
interface CompraDelCosto {
  documentoId: string;
  lineaId: string;
  /** Concepto con que se registró la compra o la nota. */
  conceptoDeCompraId: string;
  esNotaDeCredito: boolean;
  /** La línea lleva la marca de activo fijo: su costo está en la puente. `false`: una nota sin marca, que abonó el gasto. */
  enPuente: boolean;
  costoCentavos: number;
  ivaNoAcreditableCentavos: number;
  /** En una nota de crédito, la emisión de la factura que corrige; si no, `null`. */
  emisionDeLaFacturaAfectada: string | null;
}

'activos-fijos.linea_descartada': CompraDelCosto & {
  empresaId: string; descarteId: string; fecha: string;
  causa: 'saldos_iniciales' | 'gasto' | null;
  conceptoDeGastoId: string | null;
  /** Solo en un descarte anterior a CT-ORI-g que se completa: cuándo se descartó de verdad. */
  descartadaEn: string | null;
};
'activos-fijos.linea_devuelta': CompraDelCosto & { empresaId: string; descarteId: string; fecha: string };
'activos-fijos.concepto_de_gasto_completado': {
  empresaId: string; fecha: string; conceptoDeGastoId: string;
  /** `descarteId`, o el id del costo del bien de control. */
  salidaId: string;
  tipo: 'descarte' | 'costo';
  /** Con qué evento se halla la salida (ver `HallazgoDeSalida`). */
  salida: HallazgoDeSalida;
};

/** El evento que registró el costo raíz y el dato con que se busca. */
interface HallazgoDeSalida {
  evento: string;
  llave: 'descarteId' | 'activoId' | 'mejoraId';
  valor: string;
}
```

**Versión 2** de los tres que ya existen (`override readonly version = 2`):

| Evento | Se agrega |
|---|---|
| `activo_capitalizado` | En cada costo: `compra: CompraDelCosto \| null`, `conceptoDeGastoId`, `contrapartida` y `clasificacionId` (`costo_raiz_id ?? id`). En el evento, `esReclasificacion: boolean` |
| `mejora_capitalizada` | `costos[]`, con la misma forma |
| `costo_anulado` | Los mismos datos del costo, `esReclasificacion` y `salida: HallazgoDeSalida` (con el activo y la mejora del costo **raíz**) |

- `ivaNoAcreditableCentavos` de un costo parcial va **por acumulado**: el IVA hasta lo capitalizado con esta parte, menos el IVA hasta lo
  capitalizado antes. Así la suma cierra al centavo. Es la misma fórmula de `ivaHasta` de Inventarios; se escribe en el dominio de
  Activos fijos, porque los módulos no se importan entre sí.
- `mejora_capitalizada` sigue con la fecha de la mejora y `costo_anulado`, con la del día.
- **La versión 1 conserva la regla de hoy.** Una versión mayor que 2 da `VersionNoSoportada`.
- Se publican siempre, con Contabilidad activa o apagada: el registro los guarda y el reproceso los contabiliza después.
- Con `moduloDeOrigen` siguen sin partida (`ReglaQueDejaAlOrigen`).

### Partidas

#### Orden para decidir

Vale para descartes, devoluciones, bienes de control y su anulación. Se decide **por cada costo**, no por el hecho:

1. **Dónde quedó la compra** (regla A/B/C), antes de mirar la fecha.
2. **Si lleva partida.** Solo se omite en **B** cuando se hizo **antes de armar** la apertura.
3. **Con qué fecha:** la mayor entre el día del hecho y el inicio contable; si ese mes ya cerró, el primer día abierto.
4. **Con qué cuentas:** «La salida», «Otro ejercicio» o «La vuelta».

«Antes de armar» quiere decir que `aperturaArmadaEn` es nula, o que el hecho ocurrió antes. Se usa `ocurridoEn` del evento, o `descartadaEn` si
viene.

Ejemplo del punto 3: empresa y contabilidad empiezan el 1 de enero de 2027. Una factura del 10 de diciembre de 2026 por Q10,000.00 más
Q1,200.00 de IVA se registra y se descarta el 20 de diciembre.

| Hecho | Partida |
|---|---|
| Compra | 1 de enero: Debe puente 10,000.00 e IVA crédito 1,200.00 / Haber Proveedores 11,200.00 |
| Descarte, «Es un gasto» | 1 de enero: Debe gasto 10,000.00 / Haber puente 10,000.00 |
| Descarte, «Ya está en los saldos iniciales» | 1 de enero: Debe transitoria 10,000.00 / Haber puente 10,000.00 |
| Devolverla el 28 de diciembre | 1 de enero: la del descarte, al revés |

#### La salida

El monto es el costo de la línea o de la parte llevada a control. Un hecho con varios costos lleva **una partida por cada costo**. En una
**nota de crédito marcada**, los lados van al revés. Se aplica la primera fila que corresponda:

| Orden | Situación | Debe (en una nota marcada, Haber) | Haber (en una nota marcada, Debe) |
|---|---|---|---|
| — | Nota sin marca (`enPuente = false`) descartada o llevada a control | Sin partida: nunca estuvo en la puente y ya rebajó el gasto | — |
| — | **C.** La compra está pendiente o con error | Espera: `origen_por_contabilizar` | — |
| — | **B.** La recogió la apertura y la salida ocurrió antes de armarla | Sin partida | — |
| 1 | **B** en lo demás, o causa `saldos_iniciales` en A, en cualquier ejercicio | La transitoria, en una línea | Puente |
| 2 | **A**, de otro ejercicio | Compra: `ajustes_de_ejercicios_anteriores`. Nota marcada: `otros_ingresos` (`recuperacion_de_costos`). En una línea, salvo lo que diga la historia de la línea | Puente |
| 3 | **A**, del mismo ejercicio | Gasto del concepto elegido, sin el IVA no acreditable, e `iva_no_acreditable` aparte (sin enlace, al mismo gasto) | Puente |

#### Otro ejercicio

- **Compra:** el ejercicio de su partida es anterior al del día en que queda la salida (`primerDiaAbierto`).
- **Nota marcada:** lo es si lo es **su partida o la emisión de la factura que corrige** (`emisionDeLaFacturaAfectada`).
- Si la compra está en B no se mira nada más: siempre es la transitoria.
- La historia de la línea vale también para la nota sin marca aplicada a un activo, con la regla de las compras (A-1).

**La historia de la línea (hallazgo del contador).** Un costo de otro año solo va al gasto de este año para compensar lo que la misma línea ya
abonó a resultados **este** año. Si volvió desde ajustes, regresa a ajustes. Con la línea entera:

| La última vuelta con partida (sin contar las de la transitoria) | Compra: Debe del nuevo descarte | Nota marcada: Haber del nuevo descarte |
|---|---|---|
| No hay, o movió resultados en un ejercicio **anterior** | Ajustes | `otros_ingresos` |
| Movió resultados en **este** ejercicio (gasto u `otros_ingresos`) | Gasto del concepto | `otros_ingresos` |
| Movió ajustes, en cualquier ejercicio | Ajustes | Ajustes |

Compra de noviembre de 2026 por Q10,000.00:

| Historia | Partidas | Al final |
|---|---|---|
| Descartada en enero de 2027, devuelta en febrero y descartada en marzo | Debe ajustes / Haber puente; al revés; Debe **ajustes** / Haber puente | Ajustes 10,000.00; resultados de 2027 en cero |
| La misma, devuelta y descartada en 2028 | La vuelta abona ajustes y el descarte carga **ajustes** | Ajustes 10,000.00; resultados de 2028 en cero |
| Descartada en 2026, devuelta en 2027 y descartada en 2027 | Debe gasto 2026; Haber `otros_ingresos` 2027; Debe **gasto** 2027 | El costo queda en 2026; resultados de 2027 suman cero |

**Con partes.** A control puede ir solo una parte de la línea, así que la regla se aplica por montos. Para una salida de monto `M`, de otro ejercicio:

- compra: `gasto = min(M, R)` y `ajustes = M − gasto`, donde `R` es lo que las vueltas de la línea abonaron a resultados en este ejercicio
  menos lo que sus salidas les cargaron en este ejercicio;
- nota marcada: `ajustes = min(M, J)` y `otros_ingresos = M − ajustes`, donde `J` es el saldo deudor que la línea tiene en ajustes, de cualquier año;
- el IVA no acreditable se separa solo de la parte que va al gasto, en proporción y por acumulado.

Ejemplo: de una compra de 2026 por Q10,000.00 se llevaron Q4,000.00 a control en 2026 y se deshizo en 2027 (`otros_ingresos` 4,000.00). Al
descartar la línea entera en 2027: gasto 4,000.00 y ajustes 6,000.00.

- **No se reconoce por la cuenta.** Las líneas de una partida no guardan su rol, y el enlace pudo cambiar o ser una cuenta de resultados. Una
  función pura del dominio, `historiaDeLaLinea`, recorre los eventos de la línea en orden (descartes, vueltas, bienes de control y su anulación)
  con el ejercicio **real** de cada partida vigente y devuelve cuánto hay de cada clase. Lo que no tiene partida no cuenta. No pide columnas
  nuevas.
- **Fijo:** nada de esto es configurable; la ida y la vuelta deben sumar cero.

#### La vuelta (devolver la línea o anular un costo de un bien de control)

Se busca la partida **de ese costo** (`clasificacionId`; en un descarte, `descarteId`). Se aplica la primera fila que corresponda:

| Orden | Cómo está ese costo | Partida de la vuelta |
|---|---|---|
| 1 | Tiene partida, del mismo ejercicio | Sus líneas al revés, con las mismas cuentas, terceros y montos |
| 2 | Tiene partida, de un ejercicio anterior | Igual, pero las cuentas de **resultados** pasan a `otros_ingresos` (`recuperacion_de_costos`) si quedan al Haber, y a `ajustes_de_ejercicios_anteriores` si quedan al Debe. Se conservan las de balance, la transitoria y **lo que ya estaba en ajustes**, aunque ese rol esté enlazado a una cuenta de resultados. En un **costo manual** se miran los dos lados y, con las dos cuentas de resultados, va Debe ajustes / Haber ajustes (respuesta sobre los costos manuales de un bien de control, punto 1) |
| 3 | Sin partida, compra en B y salida **antes** de armar; la vuelta, también antes | Sin partida |
| 4 | Lo mismo, y la vuelta es **después** de armar | Debe puente / Haber transitoria |
| 5 | Sin partida y su hecho está `con_error: concepto_de_gasto_pendiente` | **Solo ese costo se cierra sin partida** y la vuelta queda igual. Suman cero y no se pide un dato inútil. Los demás costos del hecho siguen pendientes y se asientan al completar su concepto |
| 6 | Sin partida, y la compra o el hecho están pendientes o con otro error | Espera: `alta_por_contabilizar` |
| 7 | Sin partida en lo demás: nota sin marca, evento de la versión 1 o costo ya cerrado | Sin partida |

La fila 7 vale para la nota sin marca **descartada o llevada a control**. La nota sin marca **aplicada a un activo o a una mejora** se deshace así:

| Cómo quedó la aplicación | Vuelta de la nota |
|---|---|
| Con partida | Sus líneas al revés (filas 1 y 2) |
| `anterior_al_inicio`, y la anulación sí lleva partida | Debe puente / Haber transitoria, por el costo completo de la nota |
| `anterior_al_inicio`, y la anulación también | Sin partida |
| Pendiente o con error | Espera |

- Las filas 3 y 4 miran la compra y la hora de la salida, **no el estado del hecho**: puede decir `contabilizado` por otro de sus costos.
- **Costo cerrado:** al planear o reprocesar la salida se omite el costo cuya vuelta ya está en el registro **sin partida
  vigente** si le falta un concepto que su partida necesita, o si esa vuelta quedó `sin_partida`. No hace falta guardar nada más.
- **Estado del hecho de la salida:** `contabilizado` si algún costo tiene partida; si no, `con_error` si alguno espera; `anterior_al_inicio` si a
  todos los trajo la apertura; `sin_partida` en lo demás. Las partidas se asientan todas o ninguna, como hoy.
- En un **costo manual** de bien de control no hay compra: valen las filas 1, 2 y 5 a 7. Si quedó antes del inicio, su vuelta posterior es Debe
  la contrapartida / Haber transitoria; salvo que la contrapartida sea de resultados y el costo de un ejercicio anterior al de la vuelta: entonces
  Debe ajustes / Haber transitoria (punto 2 de la misma respuesta).

Tres casos con un bien de control de dos compras, X e Y, de Q10,000.00 cada una:

| Caso | Resultado |
|---|---|
| A Y le falta el concepto (hecho `con_error`) y se anula X | X se cierra sin partida. Al completar Y: Debe gasto 10,000.00 / Haber puente 10,000.00. En la puente queda X, otra vez por capitalizar |
| X tiene partida propia, Y la recogió la apertura, la salida fue antes de armar y se devuelve Y después | Debe puente 10,000.00 / Haber transitoria 10,000.00; la partida de X no cambia |
| Se rearma y la apertura pasa a traer solo Y | Se anula la partida de Y; X conserva la suya, sin repetirse |

#### Nota de crédito sin marca aplicada a un activo

El plan es `partidas` (todas o ninguna): la de siempre, que carga la puente y abona el activo, y **una por cada costo de la nota**, con la
misma fecha:

| Dónde quedó la nota | Debe | Haber |
|---|---|---|
| Mismo ejercicio | Lo que abonó: gasto del concepto **de la nota** y, aparte, `iva_no_acreditable`; si abonó `otros_ingresos`, esa cuenta (`siElOrigenAbono`), también con el IVA no acreditable aparte (A-2) | Puente |
| Otro ejercicio | Según la historia de la línea (A-1): lo que sus vueltas abonaron a resultados este año, al gasto; el resto, a ajustes | Puente |
| La recogió la apertura | La transitoria | Puente |
| Pendiente o con error | Esperan las dos partidas | — |

- La puente queda en cero en esa misma fecha.
- **La mejora no puede tener fecha anterior a su nota** (ver «Reglas»). Si no, el gasto se cargaría en un año y la nota lo abonaría en el
  siguiente, sin que ninguna cuadratura lo muestre.
- **La regla de «antes de armar» no se aplica aquí:** la apertura no incluye notas sin marca, y el lado del activo se contabiliza por su
  fecha desde CT-ORI-d. Con fecha anterior al inicio, las dos siguen la regla de hoy (`planDesdeElInicio`).
- Anular el costo o la mejora deshace la partida de siempre y, con la tabla de «La vuelta», la de la nota.
- **Pasar el costo a otra obra** (`esReclasificacion`) mueve solo el activo: no toca la partida de la nota. Si después se anula, se busca
  por su raíz.

#### Montos de ejemplo

Compra de Q10,000.00 más Q1,200.00 de IVA, del 10 de febrero. «Sin crédito» es una empresa sin crédito fiscal, con cuenta propia de IVA no
acreditable.

| Caso | Con crédito | Sin crédito |
|---|---|---|
| Se descarta en marzo como «Reparaciones» | Debe Reparaciones 10,000 / Haber puente 10,000 | Debe Reparaciones 10,000 e IVA no acreditable 1,200 / Haber puente 11,200 |
| Se devuelve en abril | Debe puente 10,000 / Haber Reparaciones 10,000 | Debe puente 11,200 / Haber Reparaciones 10,000 e IVA no acreditable 1,200 |
| Se devuelve en enero siguiente | Debe puente 10,000 / Haber otros ingresos 10,000 | Debe puente 11,200 / Haber otros ingresos 11,200 |
| Se descarta en enero siguiente, por primera vez o después de volver desde ajustes | Debe ajustes 10,000 / Haber puente 10,000 | Debe ajustes 11,200 / Haber puente 11,200 |
| Recogida por la apertura, descartada antes de armar y devuelta después | Debe puente 10,000 / Haber transitoria 10,000 | Lo mismo, por 11,200 |
| La anterior, descartada otra vez | Debe transitoria 10,000 / Haber puente 10,000 | Lo mismo, por 11,200 |
| Nota sin marca de Q1,000 más Q120, aplicada al activo | Debe puente 1,000 / Haber activo 1,000, y Debe gasto 1,000 / Haber puente 1,000 | Debe puente 1,120 / Haber activo 1,120, y Debe gasto 1,000 e IVA no acreditable 120 / Haber puente 1,120 |

La prueba 23 de CT-ORI-d cambia: con B descartada la puente baja a 8,000.00, y vuelve a 18,000.00 al devolverla.

### Costos manuales

Validado por `contador-guatemala` (C-1; D-5, decisión 1). Rol `costos_manuales_de_activos` («Costos de activos sin factura en el
libro»), del módulo `activos-fijos`, llave «De dónde sale el costo», **obligatoria**, sin auxiliar.

| Llave | Qué es | Cuenta que se espera | Rubros admitidos | Sin enlace propio |
|---|---|---|---|---|
| `importacion` | Bien o gastos de una DUCA | Proveedor del exterior o anticipo, que cancela el pago en Bancos | `proveedores`, `otras_cuentas_por_pagar`, `anticipos_a_proveedores`, `cuentas_por_pagar_partes_relacionadas`, `impuestos_por_pagar`, `otros_activos` | `falta_enlace` |
| `planilla_de_obra` | Sueldos propios de una construcción | La cuenta donde la planilla ya cargó esos sueldos (gasto, costo o la de `mano_de_obra_por_asignar`): se abona para no contarlos dos veces | `gastos_de_administracion`, `gastos_de_venta`, `costo_de_ventas`, `costo_de_produccion`, `otros_gastos`, `beneficios_a_empleados`, `otros_activos`. Nunca ingresos | `falta_enlace` |
| `compra_sin_factura` | «Compra o servicio sin factura», por ejemplo un albañil pagado en efectivo | La deuda o el anticipo, que cancela el pago | `proveedores`, `otras_cuentas_por_pagar`, `cuentas_por_pagar_partes_relacionadas`, `anticipos_a_proveedores`, `otros_activos`. Nunca ingresos | `falta_enlace` |
| `aporte` | Lo aportó el dueño o un socio | Capital o aportes | `capital`, `aportes_para_futuras_capitalizaciones`, `cuentas_por_pagar_partes_relacionadas`. Nunca ingresos | `falta_enlace` |
| `donacion_recibida` | Lo donó un tercero (lo de un socio es `aporte`) | Otros ingresos, o ingresos diferidos si tiene condiciones por cumplir | Cuentas de ingreso y el rubro `ingresos_diferidos` | `otros_ingresos` |
| `desmantelamiento` | Costo estimado de retirar el bien | Provisión | `provisiones`. Nunca ingresos | `falta_enlace` |
| `otra` | «Otra (la revisa el contador)» | La que diga el contador | Cualquiera | `falta_enlace` |

- **Cuentas que se rechazan en todas las llaves**, en pantalla y por Excel: la enlazada a la puente y la de un rol cuyo saldo informa otro módulo
  para la cuadratura (`proveedores` de Cuentas por pagar, las provisiones de Planilla). Se comprueba también al revés, al enlazar uno de esos
  roles a una cuenta que ya usa un costo manual. `mano_de_obra_por_asignar` sí se admite. Mensaje: «Esta cuenta la cuadra otro módulo. Use una
  cuenta aparte, por ejemplo «Proveedores del exterior por importaciones».»
- **El pago** se registra contra la misma cuenta. Por eso `efectivo` no se admite en las llaves con rubros limitados.
- `aporte` y `donacion_recibida` copian a `entradas_sin_compra` de Inventarios. `desmantelamiento` se suma porque la clase de costo ya existe.
- **`otra` no va a la puente**, al contrario que en Inventarios: la descuadraría sin una compra detrás.
- **Partida:** Debe activo (o construcciones en curso) / Haber la contrapartida. En un **bien de control**, Debe gasto del concepto / Haber
  la contrapartida; no depende de ningún origen. Un evento con costos de varias procedencias lleva una línea por cada una.
- **Anularlo** pone las mismas líneas al revés. En un activo del balance, la de otro ejercicio cambia en CT-ORI-l. En un bien de control cada costo manual lleva su propia partida y sigue la tabla de «La vuelta». La versión 1 (sin contrapartida) sigue contra la puente, al anotarla y al deshacerla.
- **En pantalla**, «De dónde sale este costo» es obligatorio, con Contabilidad activa o apagada. Se propone por la clase de costo:
  importación → `importacion`; construcción → `planilla_de_obra`; desmantelamiento → `desmantelamiento`; en las demás hay que elegir. La clave
  `activos-fijos.costos.procedencia_propuesta` puede quitar la propuesta, no la pregunta. Si se eligió mal, se anula el costo y se registra otra vez.
- **Libro fiscal:** en `compra_sin_factura` y `desmantelamiento` se propone «no aplica al libro fiscal», con el motivo escrito («Sin factura» y «Es
  una estimación»). Se puede cambiar en cada costo.
- La planilla automática hacia una obra no es de este paso: aquí solo se registra a mano.

### Motor de Contabilidad

1. **`DependenciaDelOrigen`** suma dos campos opcionales. Los llevan los descartes y los costos **de compra** de un bien de control; la nota sin marca y
   la marca de inventario, no, y no cambian:
   - `decideLaFecha?: true`: `planDesdeElInicio` deja pasar la partida aunque sea anterior al inicio, sin cambiarle la fecha, y `ResolutorDelOrigen` la
     resuelve con «Orden para decidir»: en C lanza `OrigenPorContabilizar`; en B y antes de armar la omite; en lo demás le pone la mayor entre su fecha y
     `contexto.fechaDeInicio`. El ejercicio se compara con esa fecha ya puesta.
   - `historia?: { lineaId }`: con la compra en A, el resolutor lee la historia y reparte entre gasto, ajustes y `otros_ingresos`. Los eventos
     salen de una consulta nueva del puerto de pendientes, `clasificacionesDeLaLinea(lineaId)`: filtra por los cuatro nombres y por `lineaId`, que en
     `activo_capitalizado` va dentro de `costos[]` (`datos -> 'costos' @> …`). La parte de ajustes va siempre en la última línea de su lado.
2. **`PartidaPlanificada`** suma `inversaDe?: { origen, salida: HallazgoDeSalida, compra: { documentoId } | null }`. También se salta `planDesdeElInicio`
   cuando trae `compra`. La completa una clase nueva, `InversorDeSalida`, en `aplicacion/casos-uso/hechos/`:
   - busca el evento de la salida con `conDato` y, entre las partidas vigentes de `origen` (el costo o el documento), la de ese `hecho_evento_id`;
   - si no hay partida, decide con las filas 3 a 7 de «La vuelta», para ese costo;
   - con una partida de otro ejercicio, cambia las cuentas de resultados según el lado. Qué parte ya estaba en ajustes lo dice `historiaDeLaLinea`;
   - al cerrar un costo por la fila 5, el procesador reprocesa la salida: los demás costos pueden estar listos.
   - **Varias partidas por hecho:** el plan de `activo_capitalizado` de un bien de control es `partidas`, una por costo, con origen
     `activos-fijos.clasificacion-de-costos` y su `clasificacionId`. Al reprocesar se omite el costo que **ya tiene** su partida vigente de ese mismo
     evento, para no repetirla; si con eso no queda nada nuevo, el hecho sigue `contabilizado`.
3. **`ConceptoDeGastoPendiente`** (código `concepto_de_gasto_pendiente`): lo lanza el resolutor **después** de decidir el caso, y solo si la
   partida iba a usar el concepto. Mensaje: «Falta decir a qué gasto va. Complételo en Activos fijos, «Por capitalizar».»
   - Antes de lanzarlo busca el último `concepto_de_gasto_completado` con ese `salidaId` y usa su concepto.
4. **`ReglaDeConceptoCompletado`**: su hecho queda `sin_partida`. Después el procesador reprocesa la salida si estaba `con_error`. La
   partida queda ligada al evento original, con su fecha o el primer día abierto. Volver a contabilizar el mes da lo mismo.
5. **`LLAVES_DEL_DOCUMENTO`** no cambia: los eventos nuevos llevan `documentoId`. Las partidas de descarte son `accesoria`, así que ni son
   el alta de la compra ni detienen su anulación. Las de costos son el alta de su propio recurso y no son accesorias.
6. **`rolesDeLosModulos`**: `apertura_por_regularizar` suma `activos-fijos`.
7. **Si la compra se anula y tiene partida propia**, su cancelación deshace también las partidas del descarte y de sus vueltas. **Si la recogió la
   apertura, no** (D-5, decisión 9): esas partidas se quedan, y la de la anulación mira dónde está cada línea al anular. Se programa en
   **CT-ORI-h**; entre los dos pasos, anular una compra así deja una diferencia visible en la cuadratura.

### Rearme de la apertura

La apertura nueva trae cada línea como esté al armar (CT-ORI-d). Para que nada se cuente dos veces, `CancelarAperturas`, después de anular
lo registrado tarde:

1. Toma los hechos de `linea_descartada`, `linea_devuelta`, `activo_capitalizado`, `mejora_capitalizada` y `costo_anulado`, con sus partidas
   vigentes. Es una consulta nueva de `ConsultasDeApertura`: `clasificacionesDeCompras()`.
2. **Decide por partida.** Anula, con auditoría, la de clasificación de una compra o nota cuya alta está, o acaba de quedar, `anterior_al_inicio`,
   **sea cual sea su fecha**. Las demás se conservan, aunque sean del mismo hecho.
3. **`registradasTarde` no toca las partidas de clasificación** (accesorias de un descarte o su vuelta, y las de origen
   `activos-fijos.clasificacion-de-costos` que vienen de una compra): las decide el punto 2. Así no se anula el descarte del 20 de diciembre de una compra
   que conserva su partida del 1 de enero. Las otras partidas de esos hechos (el lado del activo y los costos manuales) siguen como hoy.
4. Todo hecho de esa lista que perdió alguna partida queda `pendiente`, no `anterior_al_inicio`: puede tener otros costos con partida. `ArmarAperturas` los
   reprocesa al final, en la misma transacción y con la hora nueva de armado. Lo que la apertura ya trae sale sin partida, lo que conserva la suya no
   se repite y la nota sin marca pasa a la transitoria.
5. De una nota sin marca se anulan las partidas de todo el hecho y se vuelven a asentar, porque el lado del activo sí lleva partida.
6. Con el mes de una partida por anular cerrado, rechaza, como hoy (`periodo.exigirAbierto()`).

Una compra con partida propia no se toca. Si la apertura se cancela y no se vuelve a armar, esos hechos quedan `pendiente`; reprocesarlos antes
de armar da el mismo resultado.

| Caso, con una compra recogida | Después de rearmar |
|---|---|
| Descartada después de armar | La apertura ya no la trae en la puente. Partida anulada, transitoria en cero |
| Descartada antes de armar y devuelta después | La apertura la trae. Partida anulada, puente una sola vez |
| Registrada tarde y luego descartada | Se anulan la compra y el descarte; la apertura no la trae |
| Compra con partida propia, descartada, aunque el descarte sea de antes del inicio | Sin cambios |
| Bien de control con X (partida propia) e Y (recogida) | Solo se anula la de Y; el hecho sigue `contabilizado` por X |

### Cuadratura mensual

- `ResponderAContabilidadDeActivosFijos.saldos` con `proposito = 'cuadratura'` agrega **siempre** la línea de la puente, aun en cero. Un rol
  sin cuenta y en cero no da hallazgo (CT-INV-a). El nivel sigue siendo `pide_motivo`.
- **La apertura no cambia:** descartes y bienes de control cuentan como estén al armar. En la cuadratura cuentan **por fecha**.

| Parte | Cuenta al corte `F` si |
|---|---|
| Costo de la línea | Documento vigente y fecha de efecto `<= F` (sin cambio) |
| Capitalizado en activos | Vivo en `F` (sin cambio) |
| Descartada | `dia_de_salida <= F` y no se ha devuelto, o `dia_de_vuelta > F` |
| Bien de control | `dia_de_salida <= F` y vigente, o `dia_de_vuelta > F` |

- `dia_de_salida` es el día en Guatemala de `creado_en`; `dia_de_vuelta`, el de `devuelto_en` o `anulado_en`.
- **Excepción, para que los meses anteriores al armado cuadren:** si la apertura recogió la compra (fecha de efecto anterior al inicio
  contable y documento registrado antes de armar), una salida o una vuelta hechas antes de armar cuentan desde siempre (`'-infinity'`),
  porque la apertura ya las trae.
- `CorteDeLaPuente` suma `proposito` e `inicioContable: { fecha, aperturaArmadaEn } | null`, del mediador (`contabilidad.fecha_de_inicio`), que
  ya usa la bandeja.
- **Las notas sin marca no entran:** sus dos partidas tienen la misma fecha y la puente queda en cero.
- **Diferencias esperadas, que explica el motivo:** un hecho por completar o en espera, una partida que pasó al primer día abierto y una
  compra anulada después del corte (como hoy; CT-ORI-h). Hasta CT-ORI-h, también una compra recogida, descartada después de armar y anulada.
- **Se retira `puente_sin_modulo` con Activos fijos encendido:** `PUENTES` pierde `avisaEncendido`. Con el módulo apagado sigue saliendo,
  con `pide_motivo`, y el texto pide primero el camino normal: «el módulo Activos fijos está apagado. Pida a soporte que lo active y, en «Por
  capitalizar», capitalice o descarte cada compra; si no lo usará, reclasifique el saldo con una partida manual.»
- **Rendimiento:** sirven `lineas_de_documento_activo_fijo_idx`, `costos_linea_idx` y `descartes_de_lineas_vigente_unico`. La
  historia de descartes usa el índice nuevo `descartes_de_lineas_linea_idx`.

### Activos fijos: servidor

**Rutas**

| Ruta | Permiso | Cambio |
|---|---|---|
| `GET /activos-fijos/bandeja/:lineaId/propuesta-de-gasto` | `activos-fijos.bandeja.ver` | Nueva. Devuelve `pideCausa`, `causaPropuesta`, `pideConcepto`, `conceptoPropuestoId` y `conceptos` (id y nombre) |
| `POST /activos-fijos/bandeja/:lineaId/descartar` | `activos-fijos.bandeja.descartar` | Suma `causa` y `conceptoDeGastoId`, opcionales en el esquema |
| `GET /activos-fijos/bandeja/por-completar` | `activos-fijos.bandeja.ver` | Nueva. Salidas vigentes sin concepto o causa; vacía sin Contabilidad activa |
| `POST /activos-fijos/bandeja/descartes/:descarteId/completar` | `activos-fijos.bandeja.descartar` | Nueva. `{ causa?, conceptoDeGastoId? }` |
| `POST /activos-fijos/costos/:costoId/concepto-de-gasto` | `activos-fijos.costos.crear` | Nueva. Solo un costo vigente de bien de control sin concepto |
| Capitalizar líneas y registrar un costo manual | Los de hoy | Suman `conceptoDeGastoId` (en capitalizar, por asignación); el manual, `contrapartida` |

No hay permisos nuevos: la propuesta trae los conceptos, para no exigir los del Libro de compras.

**Reglas**

- `pideCausa`: la emisión es anterior al inicio de la **empresa** (`cargaInicial.fechaDeInicio`), con Contabilidad activa o apagada. Sin
  causa, `causa_de_descarte_requerida`; con causa en otra línea, `causa_de_descarte_no_aplica`.
- `pideConcepto`: Contabilidad activa, línea en la puente y causa distinta de `saldos_iniciales`. Si falta,
  `concepto_de_gasto_requerido`. Con Contabilidad apagada es opcional y se guarda si viene.
- **Conceptos ofrecidos:** activos, sin marca de activo fijo ni de inventario. Vale para el descarte, el bien de control, su costo manual y
  «Completar». El servidor valida lo mismo: `concepto_de_gasto_no_valido`. Si no hay ninguno: «No hay conceptos de gasto disponibles. Cree uno en
  Conceptos de gasto o pídalo a quien administra el Libro de compras.», con el enlace solo para quien tiene el permiso.
- **Concepto propuesto:** el del último descarte o bien de control de la empresa cuya línea tenía el mismo concepto de compra, si aún se
  ofrece. Si no hay, vacío. En un costo manual de bien de control, el último con la misma clase de costo.
- **Procedencia:** todo costo manual nuevo exige `contrapartida`, con Contabilidad activa o apagada.
- **Fecha de una mejora o rebaja con notas de crédito** (C-7), con marca o sin ella: no puede ser anterior a la fecha de efecto de la nota, la mayor
  entre su emisión y el inicio de la empresa. Con varias notas rige la más reciente. Se comprueba en `RegistrarMejora`, junto a `exigirFechaValida`,
  con Contabilidad activa o apagada: `fecha_anterior_a_la_nota`, «La fecha no puede ser anterior a la de la nota de crédito (dd/mm/aaaa).» Se suma
  al orden entre mejoras y notas de CT-ORI-e. Capitalizar desde la bandeja no la lleva: su evento usa la fecha del día (ver C-8). Para una nota sin marca rige el punto 2 de la respuesta «CT-ORI-g, hallazgos de la revisión, C-8, A-1 y A-2».
- Capitalizar a un activo que no es de control no admite `conceptoDeGastoId`; una nota sin marca llevada a control no lo pide.
- **Completar** toma el candado de la línea, no cambia un concepto ya puesto (para eso, devolver y descartar de nuevo) y publica
  `concepto_de_gasto_completado`.
- **Descartes anteriores a este paso** (`evento_publicado = false`): salen en «por completar» también si les falta la causa. Al completarlos se
  publica `linea_descartada` con su `descartadaEn`, y la columna pasa a `true`. Devolver uno sin completar no publica nada: su salida
  nunca llegó a Contabilidad.
- **Bienes de control y costos manuales anteriores:** su evento es de la versión 1 y no hay de dónde deshacer. Se anulan y se registran otra vez. Si alguno
  es de un ejercicio cerrado, o ya tiene baja, venta o división, se detiene y vuelve al arquitecto y al contador (D-5, decisión 8).
- Se retiran `AVISO_DE_DEVOLUCION_FUERA_DE_LA_PUENTE`, `quedoFueraDeLaPuente` y sus pruebas.

**Aviso de la nota sin marca.** Al capitalizar o mejorar con una línea `enPuente = false`, con Contabilidad activa y la clave encendida, la
respuesta trae en `avisos`: «Esta nota de crédito rebajó el gasto, no el activo. Puede aplicarla; avise a su contador para que revise la
cuenta». Sale una vez por operación y no bloquea.

**Aviso de la factura ya capitalizada.** Al descartar una nota marcada cuya factura ya tiene costos vigentes en un activo, con la clave encendida,
`avisos` trae: «La factura de esta nota ya está en un activo. Si la nota rebaja su precio, aplíquela al activo en lugar de descartarla.» No bloquea.

**Configuración** (`configuracion.ts`, con nombres en `etiquetas-de-configuracion.ts`)

| Clave | Valores | Predeterminado | Niveles |
|---|---|---|---|
| `activos-fijos.bandeja.avisar_nota_sin_marca` | Sí / No | Sí | Cuenta y empresa |
| `activos-fijos.bandeja.causa_al_descartar_compra_anterior` | `saldos_iniciales` «Ya está en los saldos iniciales»; `gasto` «Es un gasto»; `ninguna` «Obligar a elegir» | `saldos_iniciales` | Cuenta y empresa |
| `activos-fijos.costos.procedencia_propuesta` | `segun_clase` «Según la clase de costo»; `ninguna` «Obligar a elegir» | `segun_clase` | Cuenta y empresa |
| `activos-fijos.bandeja.avisar_nota_de_factura_capitalizada` | Sí / No | Sí | Cuenta y empresa |

Los niveles son los que fijó el representante, iguales a la clave gemela de Inventarios. Ninguna es `publica`: llegan en las respuestas.

**Auditoría.** `descartar` y `devolver` suman causa y concepto (por nombre). Completar deja `corregir` en `activos-fijos.bandeja` o
`activos-fijos.costos`, con el registro como estaba. Las partidas anuladas al rearmar se auditan como hoy.

**Excel.** Sin cambios: «Por capitalizar» no importa ni exporta, y los costos manuales no se importan. La hoja de Enlaces admite el rol
nuevo y sus llaves con las mismas reglas por causa, incluidas las cuentas que se rechazan.

### Libro de compras: la nota propone la marca de su factura

- En `ResolutorDeLineas`, solo si la línea de una **nota de crédito** llega con `esActivoFijo = null`:
  1. si la factura del libro tiene líneas con el mismo concepto, propone la marca cuando **todas** esas la llevan;
  2. si no tiene ese concepto, la propone cuando **todas** las líneas de la factura la llevan;
  3. en lo demás, o con una factura del sistema anterior, usa la del concepto, como hoy.
- Si así queda como activo fijo y `esInventario` llegó nulo, no se marca inventario (una línea tiene un solo destino). Un valor explícito se respeta.
- La bandeja de DTE ya manda `null`, así que lo recibe sin cambios. El formulario aplica la misma propuesta al elegir la factura, y la
  marca queda a la vista para quitarla. No vuelve a proponer si el usuario ya la tocó.
- No toca notas ya registradas ni pide migración.

### Cliente

- **Ventana de descarte:**
  - causa (solo si `pideCausa`), concepto (solo si `pideConcepto`; se oculta con «Ya está en los saldos iniciales») y motivo;
  - con causa pedida deja de decir «se toma como gasto». Ayuda: «Si el bien ya está en los saldos iniciales, el costo no va al gasto: queda en
    Apertura por regularizar para que su contador lo salde. Lo usual es contra Proveedores, si la deuda quedó dos veces; corríjala también en
    Cuentas por pagar. Si el bien se cargó como saldo inicial y su balance no lo traía, es contra Puente de apertura, hasta el valor neto
    cargado.» La ayuda larga agrega lo de D-5, decisión 2;
  - se quita el aviso temporal «Si la compra ya está en la contabilidad, avise a su contador…», si AF-3d ya lo puso.
- **Capitalizar a un bien de control:** el concepto, en cada parte. **Costo manual:** «De dónde sale este costo», con las ayudas
  de D-5, decisión 1, y, en un bien de control, el concepto.
- **Mejora:** si junta compras y notas, la ayuda de la fecha dice que las compras pueden ir en otra mejora.
- **Libro de compras:** `AYUDA_DE_ANULAR` toma el texto de D-5, decisión 5.
- **«Por capitalizar»:** tarjeta «Falta el concepto de gasto» con las salidas por completar y un botón «Completar». No aparece vacía.
- **Contabilidad:** un hecho con `concepto_de_gasto_pendiente` enlaza a «Por capitalizar». Los nombres de los eventos y del rol se suman
  a sus textos.

### Con otros módulos y módulos apagados

| Situación | Qué pasa |
|---|---|
| Contabilidad apagada | Los eventos se guardan; no se pide concepto y la causa sí. Al encenderla y reprocesar, solo quedan por completar los que usan el gasto |
| Activos fijos apagado | Nadie informa la puente: `puente_sin_modulo` con su texto nuevo. Los hechos ya registrados se contabilizan igual |
| Cultivos | Una línea marcada como activo fijo no se asigna a un ciclo, ni descartada (`lineaAsignableSql`): su costo no se cuenta dos veces. Sin cambios |
| Inventarios | Su puente y su causa al descartar no cambian; la causa va en INV-5d. Un costo con origen `inventario` sigue sin partida aquí |
| Otra empresa de la misma cuenta | RLS por empresa y llaves compuestas: no ve ni completa salidas ajenas |

### Lo menor de CT-ORI-d

1. **`avisoDeCostosPosteriores`:** `activosConCostoPosterior` separa los activos por su costo. Si viene de una línea marcada con fecha de
   efecto anterior al inicio, el texto es: «… cuyo costo se capitalizó después. Ese costo ya está en «Compras de activos por capitalizar»: no
   lo sume otra vez.» Los demás conservan el actual. Un activo con las dos clases sale en los dos.
2. **Aviso al devolver:** desaparece.
3. **`puente-sin-modulo.ts`:** resuelto en «Cuadratura mensual».
4. **Caso 18** (otra empresa de la misma cuenta): gana su prueba. El texto de la anulación FEL (`textos-de-documentos.ts`) ya tiene respuesta (D-5,
   decisión 5) y va en el paso 10. Ningún artículo se cita en pantalla hasta cotejarlo con el texto oficial.

### Pasos (un commit cada uno)

1. **Base de datos y dominio de Activos fijos:** migración `0017`, `causa`, `concepto`, `contrapartida` y raíz en el dominio y el repositorio.
2. **Contratos y eventos:** los tres nuevos, la versión 2 y el IVA no acreditable por acumulado. Se revisan las pruebas que listan eventos.
3. **Motor:** `decideLaFecha` y su paso por `planDesdeElInicio`, `historiaDeLaLinea` (pura, con sus ejemplos), `InversorDeSalida` por costo, el reproceso
   que no repite partidas y `ConceptoDeGastoPendiente`, con dobles.
4. **Reglas:** descarte, vuelta, bien de control, nota sin marca y concepto completado. `contador-guatemala` revisa aquí, con el código, «Otro
   ejercicio»; no frena.
5. **Costos manuales:** traer `integracion-b`, rol, migración de Contabilidad, contrapartida, cuentas que se rechazan y pruebas que cuentan los roles.
6. **Rearme:** `CancelarAperturas` y `ArmarAperturas`.
7. **Cuadratura:** la consulta por fecha (primero, probada contra PostgreSQL), `PUENTES` y lo menor 1 y 3.
8. **Activos fijos, rutas:** propuesta, descartar, completar, fecha de la mejora con notas, las cuatro claves, avisos y auditoría;
   se retira el aviso al devolver.
9. **Libro de compras:** la marca propuesta en la nota.
10. **Cliente:** ventanas, tarjeta por completar, textos y ayudas.
11. **Documentos:** `diseno-activos-fijos.md` §5.4, §5.5, §6 y §9; la prueba 23; filas y bitácora.

Ningún paso espera una validación. **Pasos 1 a 11, hechos (2026-12-23).**

### Pruebas

Salvo que se diga otra cosa, con PostgreSQL y revisando **cada** cuenta, no solo la puente.

1. **Nota sin marca:** mismo ejercicio, otro, recogida, pendiente, con error y sobre factura de un ejercicio cerrado (abonó `otros_ingresos`).
   Aplicarla y anularla, en un activo y en una mejora con exceso. Además, su vuelta con la aplicación anterior al inicio contable (con y sin
   crédito fiscal, antes y después de armar, vuelta a aplicar y rearmada) y el IVA no acreditable tras abonar `otros_ingresos` (A-2).
2. **Nota con dos costos**, uno anulado: solo se deshace el suyo. **Pasada a otra obra** en otro ejercicio: sin ingreso ni ajuste; al
   anularla después, queda en cero.
3. **Descartar y devolver:** antes y después de armar; compra recogida, con partida propia y registrada tarde. Tres idas y vueltas seguidas,
   también **todas dentro del año siguiente** al de la compra: resultados en cero y ajustes con el costo solo mientras esté descartada.
4. **Descartar, devolver y descartar** una compra recogida: siempre la transitoria.
5. **En otro ejercicio,** revisando gasto, `otros_ingresos` y ajustes:
   - a) descartada en 2026 (gasto), devuelta en 2027 (`otros_ingresos`) y descartada en 2027 (gasto de 2027);
   - b) compra de 2026 descartada, devuelta y descartada en 2027: las tres con ajustes, y el gasto de 2027 en cero;
   - c) la b, devuelta y descartada otra vez en 2028: ajustes, y los resultados de 2028 en cero;
   - d) b y c con `ajustes_de_ejercicios_anteriores` enlazada a una cuenta de balance y a una de resultados;
   - e) nota marcada de diciembre descartada en enero: abona `otros_ingresos`; devuelta el mismo año, sale de ahí; devuelta en otro, Debe ajustes; y
     descartada otra vez, Haber ajustes;
   - f) en partes: el ejemplo de Q4,000.00 y Q6,000.00, con IVA no acreditable;
   - g) descartada con «Ya está en los saldos iniciales» entre dos descartes como gasto: no cambia la historia;
   - h) la nota sin marca aplicada, quitada y aplicada otra vez (A-1): entera, en partes, con IVA no acreditable, con ajustes enlazada a
     resultados y anulada en 2028.
6. **Rearme:** los cinco casos de su tabla (en el de X e Y, la partida de X no se anula ni se repite), una nota sin marca que pasa a recogida y un mes cerrado que rechaza.
7. **Bien de control:** entero, en parte (tres partes con un IVA que no divide exacto), nota marcada, nota sin marca y deshecho.
   Con X e Y: los tres casos de la tabla de «La vuelta».
8. **IVA:** sin crédito fiscal, con y sin cuenta propia de IVA no acreditable. Entre la salida y la vuelta se cambia el enlace del gasto: todo en cero.
9. **Causas:** la contabilidad desde el inicio de la empresa, cada causa antes de armar (con «Ya está en los saldos iniciales», el gasto no cambia) y
   su devolución; nota de crédito con cada causa. **Con la fecha del sistema anterior al inicio contable** (el ejemplo del 20 de
   diciembre): cada causa, bien de control y su devolución, con todas las partidas en la fecha de inicio y la puente sin diferencia; después se
   rearma y nada cambia. Lo mismo con la compra recogida (sin partida) y con la compra pendiente (espera); los tres valores de la clave; línea que no pide causa.
10. **Concepto:** falta y lo pide; se completa y la partida toma la fecha original; con el mes cerrado, el primer día abierto; se devuelve sin
    completar (los dos `sin_partida`), en línea y al reprocesar; no se pide para la transitoria ni para ajustes; inactivo, de activo fijo o
    de otra empresa, rechazado.
11. **Descarte viejo** (`evento_publicado = false`): se completa y respeta si fue antes o después de armar; devuelto sin completar, no publica.
12. **Compra anulada** con una línea descartada, y descartada y devuelta: cada cuenta en cero.
13. **Costos manuales:** cada llave, con y sin enlace; rubro no admitido, también por Excel; bien de control; varias procedencias en una
    mejora; anular uno de la versión 1 y uno de la 2. `compra_sin_factura` con y sin enlace; donación a un gasto, rechazada, y a ingresos
    diferidos, aceptada. Cuenta de la puente o de un rol que cuadra otro módulo, rechazada en los dos sentidos y por Excel; `mano_de_obra_por_asignar`,
    aceptada. Procedencia pedida con Contabilidad activa y apagada; los dos valores de `procedencia_propuesta`. Además, los rubros de cada llave y la
    partida y la anulación de un costo manual de un bien de control (puntos 4 y 5 de «CT-ORI-g, costos manuales de un bien de control»).
14. **Cuadratura:** sin diferencia con compras por capitalizar, descartadas y en control; con una diferencia real; en cero con saldo en el
    mayor; corte de un mes anterior al armado; descarte del mes siguiente al corte; Activos fijos apagado.
15. **Avisos:** nota sin marca con la clave encendida, apagada y sin Contabilidad; una sola vez con dos notas; los dos textos de costos posteriores;
    la factura ya capitalizada, con su clave encendida y apagada; catálogo sin conceptos que ofrecer.
16. **Libro de compras:** las tres reglas de la propuesta, valor explícito, concepto de inventario, factura del sistema anterior y bandeja de DTE.
17. **Contabilidad apagada** con descarte, vuelta, control y nota; después se enciende y se reprocesa dos veces, con el mismo resultado.
18. **Volver a contabilizar el mes** de una salida, y el de su vuelta.
19. **Acceso:** sin permiso, en cada ruta nueva; otra empresa de la misma cuenta (caso 18).
20. **Cliente:** qué campos muestra cada ventana, la tarjeta por completar y los textos.
21. **Fecha de la mejora:** mejora de diciembre con nota de enero, rechazada con marca y sin ella; con varias notas rige la más reciente; nota emitida
    antes del inicio de la empresa (rige el inicio); el mismo día, aceptada; con Contabilidad apagada, igual.
22. **C-8 e inicio de la empresa:** la nota sin marca rechazada el día anterior y aceptada el mismo día; con marca y a bien de control,
    aceptadas; compra y nota juntas, no se guarda nada; Contabilidad apagada y empresa sin fecha de inicio. Posponer el inicio con una nota
    aplicada, rechazado; anulada, permitido; con el costo pasado a otra obra; al poner la fecha por primera vez.

### Fuera de alcance

- AF-3d: lista de descartadas y compra anterior en un activo nuevo. Cuando exista, muestra la `causa`.
- CT-ORI-h: anular una compra recogida (punto 7 del motor). CT-INV-d: igualar la nota sin marca de otro ejercicio en Inventarios. INV-5d: la causa en Inventarios.
- Cambiar la marca de una línea ya registrada, y ligar la planilla o la DUCA con el activo sin escribirlas a mano.

### Por confirmar

**C-1 a C-7 y P-1 a P-3: respondidas** en la respuesta que sigue. La pregunta C-8, que surgió después, también está respondida:

| # | Para | Pregunta | Recomendación | Mientras tanto |
|---|---|---|---|---|
| C-8 | **Respondida (2026-12-23)** | Aplicar a un activo una nota de crédito sin marca antes de su fecha de efecto | Se rechaza hasta ese día | Ver «Respuesta del representante del usuario (2026-12-23): CT-ORI-g, hallazgos de la revisión, C-8, A-1 y A-2», punto 2 |

### CT-ORI-g: servidor programado (2026-12-23)

Hechos los pasos 1 a 9 y 11 (el 10, el cliente, en «CT-ORI-g: pantallas programadas»). Migraciones: Activos fijos `0017` y `0018` (auditoría permanente de
`activos-fijos.bandeja`) y Contabilidad `0031_ct_ori_g_costos_manuales_de_activos`. C-1 a C-7 quedan respondidas (ver «Por confirmar»).

**Decisiones al programar**

- «Contabilidad activa» es que `contabilidad.fecha_de_inicio` devuelva una fecha.
- La causa solo se pide en las líneas que están en la puente (con marca de activo fijo). Una nota sin marca anterior al inicio se
  descarta sin preguntarla.
- «Por completar» incluye todo costo vigente de bien de control sin concepto, sin importar cuándo se registró.
- Ruta que el diseño no nombraba: `GET /activos-fijos/activos/:activoId/costos/propuesta` (lo que se propone en un costo manual).
- El rearme filtra lo registrado tarde en la aplicación, no en la consulta.
- La regla de cuentas (no usar la de una puente u otro rol que cuadra otro módulo) vive en `GuardarEnlace`, así que cubre el Excel.
- Una nota sin marca cuyo documento todavía no está contabilizado deja en espera la capitalización o la mejora completa, como dice
  la regla C: sin los enlaces del Libro de compras el hecho queda con error.

**Pruebas.** Las reglas, el motor, el rearme y la cuadratura se prueban con dobles y unitarias; de punta a punta,
`contabilidad-salidas-de-la-puente`, las cuatro de `contabilidad-*puente*`, `contabilidad-cuadratura-mejoras` y las de activos.
Las historias largas de «Pruebas» 4, 5, 12, 17 y 18 (varios ejercicios, compra anulada, apagado y reproceso, volver a contabilizar el mes)
están en `contabilidad-salidas-de-la-puente-historia`; la nota sin marca, en `contabilidad-salidas-de-la-puente-notas` y
`contabilidad-salidas-de-la-puente-desde-la-carga`.

**Pendiente**

- CT-ORI-h (anular una compra recogida), CT-INV-d (nota sin marca de otro ejercicio en Inventarios) y CT-ORI-l (costo manual de un activo del
  balance anulado en otro ejercicio).

### CT-ORI-g: pantallas programadas (2026-12-23)

- **«Por capitalizar»:** la ventana de descarte pide la causa y el concepto solo si el servidor lo dice; con causa pedida no afirma
  que sea gasto y, con Contabilidad activa, lleva la ayuda de la transitoria con su ejemplo. La tarjeta «Falta el concepto de
  gasto» completa descartes y costos de bienes de control, cada uno con su permiso. Capitalizar a un bien de control pide el
  concepto en cada parte.
- **Costos manuales** (ficha y mejora): «De dónde sale este costo», obligatorio, propuesto por la clase mientras no se elija otro a
  mano; sin factura y desmantelamiento proponen dejarlo fuera del libro fiscal. En la mejora, quien no tiene `costos.crear` elige
  sin propuesta, porque la clave solo llega con ese permiso.
- **Contabilidad:** ayudas por procedencia en Enlaces; un hecho con `concepto_de_gasto_pendiente` enlaza a «Por capitalizar».
- **Libro de compras:** texto de la anulación FEL y la marca propuesta al elegir la factura de una nota de crédito; no vuelve a
  proponer en una línea ya tocada (cambiar su concepto la vuelve a proponer).
- **No se puso** la ayuda de la fecha de una mejora con notas de crédito: la ventana de mejora del cliente no agrega líneas del
  libro, así que el caso no puede darse en pantalla.

### Respuesta del representante del usuario (2026-12-23): CT-ORI-g, C-1 a C-7, P-1 a P-3 y aviso para CT-ORI-h

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de los tres dictámenes y de leer el diseño y parte del código, sin ejecutar pruebas; los montos están calculados a mano. «La puente» es `puente_compras_de_activos` y «la transitoria», `apertura_por_regularizar`. **D-2** es la decisión 2 de la respuesta de CT-ORI-d del 2026-12-22.

La validación de `contador-guatemala` que pedía el diseño queda cumplida con su dictamen. **El paso 5 ya no espera a nadie.**

| Asunto | Decisión | Predeterminado | Configurable por empresa | Dónde |
|---|---|---|---|---|
| C-1. Costos manuales | Aceptada con los ajustes del contador y la llave nueva `compra_sin_factura` | Cuenta por procedencia; sin enlace, `falta_enlace` (la donación, `otros_ingresos`) | La cuenta de cada llave, dentro de sus rubros | Pasos 1, 5 y 10 |
| C-2. Bien cargado como saldo inicial que no estaba en el balance | Confirmada: contra `puente_de_apertura`, hasta el valor neto cargado | Solo ayuda | Nada | Paso 10 |
| C-3. Nota sin marca de otro ejercicio, en Inventarios | Se iguala: a ajustes | `ajustes_de_ejercicios_anteriores` | La cuenta | Paso nuevo CT-INV-d |
| C-4. IVA no acreditable | Aparte del gasto | Aparte si hay enlace; si no, al mismo gasto | El enlace | Paso 4 |
| C-5 y C-6. Otro ejercicio | Regla por lado: Debe a ajustes, Haber a `otros_ingresos` | La regla | Las cuentas | Pasos 3 y 4 |
| C-7. Mejora con fecha anterior a su nota | **Se rechaza** | Rechazo | Nada | Paso 8 |
| C-7. Texto de la anulación FEL | Se corrige | Texto nuevo | Nada | Paso 10 |
| P-1. Procedencia con Contabilidad apagada | **a:** se pide siempre | Se propone según la clase de costo | La propuesta, con clave nueva | Pasos 5, 8 y 10 |
| P-2. Conceptos al descartar | **a:** activos, sin marca de activo fijo ni de inventario | El último usado | El catálogo de conceptos | Pasos 8 y 10 |
| P-3. Registros anteriores al paso | **a:** anular y registrar otra vez | — | Nada | Antes de aplicar `0017` |
| CT-ORI-h y la puente | Anular una compra recogida no deshace sus partidas de clasificación | La regla | Solo las cuentas | CT-ORI-h |
| Descartar una nota cuya factura ya está capitalizada | Avisa, no bloquea | Aviso encendido | El aviso, con clave nueva | Pasos 8 y 10 |

**Por qué**
- En lo contable se sigue al contador y en los datos, al arquitecto. No hay desacuerdo entre ellos: sobre CT-ORI-h llegaron por separado a la misma salida.
- Es lo conservador con el impuesto: un costo de otro año o sin factura no entra callado al gasto deducible de este año.
- D-2 y la regla de CT-INV-a para la nota de otro ejercicio las fijaron el representante y el contador, no el dueño.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. Sin crédito fiscal cambia el monto, no la regla.

**Resumen de los dictámenes**
- **`contador-guatemala`: correcto con ajustes.** Valida C-1 a C-6 y rechaza C-7 como estaba propuesta: con una nota de enero en una mejora de diciembre, los dos ejercicios quedan mal y ninguna cuadratura lo muestra. Pide `compra_sin_factura`, la regla por lado y el texto nuevo de la FEL. Usó copias no oficiales de la ley y extractos de buscador. **Ningún artículo se cita en pantalla hasta cotejarlo con el texto oficial.**
- **`arquitecto-de-datos`: nada de los datos frena el paso.** Elige excluir de la cancelación las partidas de clasificación y descarta usar el estado al armar: en un bien de control deshecho después de armar, la puente quedaría con Q10,000.00 de más. Corrige el momento de la consulta de datos y apoya P-1 = a y P-3 = a.
- **`representante-del-usuario` (dictamen previo): P-1, P-2 y P-3 = a.** Se conserva, con dos cambios: la opción «Compra o servicio sin factura» queda aprobada y la consulta de datos cambia de momento.

#### 1. C-1. Costos manuales

- **Llave nueva `compra_sin_factura`,** «Compra o servicio sin factura»; por ejemplo, un albañil pagado en efectivo.
  - Rubros: `proveedores`, `otras_cuentas_por_pagar`, `cuentas_por_pagar_partes_relacionadas`, `anticipos_a_proveedores` y `otros_activos`. Nunca ingresos. Sin enlace, `falta_enlace`.
  - Se suma al `check` `costos_contrapartida` de la migración `0017`.
- **`donacion_recibida`:** solo cuentas de ingreso (`soloIngresos`) y el rubro `ingresos_diferidos`, para donaciones con condiciones por cumplir. Lo que da un socio es `aporte`.
- **Cuenta que se rechaza en todas las llaves,** en pantalla y por Excel:
  - la enlazada a la puente;
  - la de un rol cuyo saldo informa otro módulo para la cuadratura, como `proveedores` de Cuentas por pagar o las provisiones de Planilla.
  - Se comprueba también al revés: al enlazar uno de esos roles a una cuenta que ya usa un costo manual.
  - `mano_de_obra_por_asignar` **sí se admite** en `planilla_de_obra`: según el código, Planilla no informa su saldo.
  - Mensaje: «Esta cuenta la cuadra otro módulo. Use una cuenta aparte, por ejemplo «Proveedores del exterior por importaciones».»
- **El pago** se registra contra la misma cuenta. Por eso `efectivo` no se admite en las llaves con rubros limitados: el banco se abonaría dos veces.
- **Libro fiscal:** en `compra_sin_factura` y `desmantelamiento` se propone «no aplica al libro fiscal», con el motivo ya escrito («Sin factura» y «Es una estimación»). Se puede cambiar en cada costo, así que no lleva clave.
- **Ayudas** (sin nombres de cuentas):

| Opción | Texto |
|---|---|
| Importación | «No incluya el IVA si le da crédito fiscal. El flete, el agente de aduana y lo demás que tenga factura entra por el Libro de compras, no aquí.» |
| Planilla de obra | «Sueldos de quienes trabajaron en la obra, con su cuota patronal y prestaciones, que ya registró en su planilla. No incluya gastos de administración. Si son de un año anterior, avise a su contador.» |
| Compra o servicio sin factura | «Si el vendedor no factura, consulte a su contador si corresponde una factura especial.» |
| Otra | Se lee «Otra (la revisa el contador)» |

- **Fijo:** que ningún costo manual vaya a la puente. No hay una compra del libro que la salde.

#### 2. C-2. Ayuda para saldar la transitoria

Reemplaza a «Lo usual es contra Proveedores» en la ventana de descarte: «Lo usual es contra Proveedores, si la deuda quedó dos veces; corríjala también en Cuentas por pagar. Si el bien se cargó como saldo inicial y su balance no lo traía, es contra Puente de apertura, hasta el valor neto cargado.»

En la ayuda larga se agrega:
- con un bien de Q10,000.00 y Q1,000.00 de depreciación, la partida es por Q9,000.00 y el contador clasifica los Q1,000.00 restantes;
- si el bien nunca estuvo en el balance, es preferible quitar el saldo inicial y capitalizar la factura.

#### 3. C-3. Inventarios se iguala, en CT-INV-d

- La nota sin marca de un ejercicio anterior va a `ajustes_de_ejercicios_anteriores` y no al gasto del concepto. Alcanza a la devolución y a la rebaja de costo que usan esa tabla.
- Solo para hechos nuevos: lo ya contabilizado no se reprocesa.
- El aviso del cierre se conserva y agrega: «No corrige la declaración de ISR del año anterior; su contador decide si se rectifica.»
- No frena CT-ORI-g.

#### 4. C-4, C-5 y C-6. Una regla por lado

Reemplaza la fila «Otro ejercicio» de D-2 y vale para las salidas y las vueltas de Activos fijos. Se aplica la primera fila que corresponda:

| Orden | Situación | Línea al Debe | Línea al Haber |
|---|---|---|---|
| 1 | La recogió la apertura, o la causa es «Ya está en los saldos iniciales» | Transitoria | Transitoria |
| 2 | De otro ejercicio | `ajustes_de_ejercicios_anteriores` | `otros_ingresos` (`recuperacion_de_costos`) |
| 3 | Del mismo ejercicio | Gasto del concepto y, aparte, `iva_no_acreditable` | Lo mismo |

- No cambia lo ya decidido: lo hecho antes de armar, sobre una compra recogida, no lleva partida; y si el origen está pendiente o con error, espera.
- **Vuelta:** copia al revés las cuentas de la salida. Solo cambian las de resultados, con la fila 2, cuando la salida es de un ejercicio anterior. En un costo manual de un bien de control rige además el punto 1 de «CT-ORI-g, costos manuales de un bien de control».
- **Nota marcada:** «otro ejercicio» se cumple si lo es **la factura o la partida de la nota**. Descartar en enero una nota de diciembre abona `otros_ingresos`, no ajustes.
- **Una línea que ya está en ajustes conserva esa cuenta al volver,** aunque el rol esté enlazado a una cuenta de resultados.
- **Precisión del representante, que sale de esa regla.** El diseño mira el ejercicio de la última vuelta, y eso falla si la vuelta abonó ajustes. Compra de 2026 por Q10,000.00:

| Historia | Última vuelta | Al descartar otra vez en 2027 |
|---|---|---|
| Descartada en 2026 (gasto) y devuelta en 2027 | Haber `otros_ingresos` | Gasto de 2027: se compensa con ese ingreso |
| Descartada en 2027 (ajustes) y devuelta en 2027 | Haber ajustes | **Ajustes,** no gasto: el costo sigue siendo de 2026 |

  `contador-guatemala` la revisa junto con el código del paso 4; no frena.
- **Predeterminado:** la regla. **Configurable:** las cuentas, por enlace, y el concepto. **Fijo:** la precedencia; si se pudiera elegir, la ida y la vuelta no sumarían cero.

#### 5. C-7. La mejora no va antes que su nota

- La fecha de una mejora o rebaja que incluya una nota de crédito, con marca o sin ella, no puede ser anterior a la fecha de efecto de la nota: la mayor entre su emisión y el inicio de la empresa. Con varias notas rige la más reciente.
- Se comprueba con Contabilidad activa o apagada, y se suma al orden entre mejoras y notas de CT-ORI-e.
- Mensaje: «La fecha no puede ser anterior a la de la nota de crédito (dd/mm/aaaa).» Si junta compras y notas, la ayuda dice que las compras pueden ir en otra mejora.
- Capitalizar desde la bandeja no necesita la regla: según el código, su evento lleva la fecha del día. Para una nota sin marca rige el punto 2 de la respuesta «CT-ORI-g, hallazgos de la revisión, C-8, A-1 y A-2».
- **Por qué se bloquea y no solo se avisa:** el error no se ve en ninguna revisión y siempre hay una fecha correcta. Por lo mismo es **fijo**.

**Texto de la anulación FEL** (`AYUDA_DE_ANULAR`, en `textos-de-documentos.ts` del Libro de compras): «Esto anula únicamente el registro en Arrancar, no la factura en la SAT. Allá solo puede anularla su emisor, por lo general hasta el vencimiento de la declaración del IVA del mes de la factura; después, solo si la SAT le aprueba una anulación extemporánea. Si hubo una devolución o un descuento, lo que corresponde es una nota de crédito.»

#### 6. P-1 = a. La procedencia del costo manual se pide siempre

- **Por qué:** la conoce quien registra el costo, no el contador meses después. Es el criterio ya usado con la causa del descarte. Además, no hay pantalla para completarla luego y el costo quedaría `con_error` al encender Contabilidad.
- El dominio la exige en todo costo manual nuevo. La columna admite nulo solo por los anteriores.
- Si se eligió mal, se anula el costo y se registra otra vez, como hoy.
- **Clave nueva `activos-fijos.costos.procedencia_propuesta`:** `segun_clase` (predeterminado) o `ninguna` (obliga a elegir). Niveles: cuenta y empresa.
- **Fijo:** que se pida. No lo impone una ley; sin el dato no hay contrapartida.

#### 7. P-2 = a. Solo conceptos de gasto

- Se ofrecen los conceptos activos, sin marca de activo fijo ni de inventario. Vale para el descarte, el bien de control, su costo manual y «Completar»; el servidor valida lo mismo.
- **Por qué:** elegir uno marcado repite el error que se corrige. Inventarios ya aplica esa regla.
- Si no hay ninguno: «No hay conceptos de gasto disponibles. Cree uno en Conceptos de gasto o pídalo a quien administra el Libro de compras.» El enlace sale solo a quien tiene el permiso.
- **Predeterminado:** el último usado, como en el diseño, o vacío. **Configurable:** el catálogo y sus marcas; sin clave nueva. **Fijo:** excluir los marcados.

#### 8. P-3 = a. Registros anteriores al paso

- No se programa una pantalla para datos que no existen: la consulta dio 0 descartes, 0 costos manuales y 0 costos de bienes de control en desarrollo, y no hay clientes.
- **Cuándo se repite:** antes de aplicar `0017` en cualquier base que ya tenga datos (desarrollo, demostración o copia de un cliente). Reemplaza «antes de la primera instalación en producción», que empieza vacía. Se corre con el usuario propietario, porque con `arrancar_app` RLS daría 0 siempre.
- **Si hay filas:**
  - descartes: «Por completar», ya diseñado;
  - bienes de control **y costos manuales**: anular y registrar otra vez;
  - si alguno es de un ejercicio cerrado, o ya tiene baja, venta o división, se detiene y vuelve al arquitecto y al contador: rehacerlo cambiaría el año del gasto o perdería su historia.
- La migración no llena datos ni inventa una procedencia.

#### 9. CT-ORI-h. La puente no se abona dos veces

> **Reemplazada el 2026-12-23** por «Respuesta del representante del usuario (2026-12-23): CT-ORI-h, P-1 a P-7 y hallazgos de la revisión», punto 1: las partidas accesorias sí se deshacen, reversadas con la fecha de la anulación. Los tres resultados de la tabla no cambian.

Reemplaza el aviso del punto 7 del «Motor de Contabilidad». **Si la compra la recogió la apertura, anularla no deshace las partidas de descarte, devolución o cambio de marca de inventario ya contabilizadas.** La partida de la anulación mira dónde está cada línea al anular, como ya dice la tabla de P-1 de CT-ORI-d, que no cambia. Si la compra tiene partida propia, anularla deshace todo.

Compra recogida de Q10,000.00 sin IVA, con Debe a Proveedores por 10,000.00 al anularla (+ deudor, − acreedor):

| Caso | Puente al final | Transitoria al final |
|---|---|---|
| Descartada después de armar | 0 | 0 |
| Descartada antes de armar y devuelta después | 0 | −10,000.00 |
| Llevada a bien de control antes de armar y deshecha después | 0 | −10,000.00 |

El saldo de la transitoria lo clasifica el contador, como ya manda P-1 de CT-ORI-d. Entre CT-ORI-g y CT-ORI-h, anular una compra así deja una diferencia visible en la cuadratura. No frena, porque los dos pasos son obligatorios antes del primer cliente. **Fijo:** qué se deshace; si se pudiera elegir, la puente no llegaría a cero.

#### 10. Aviso al descartar una nota cuya factura ya está capitalizada

- Texto: «La factura de esta nota ya está en un activo. Si la nota rebaja su precio, aplíquela al activo en lugar de descartarla.» No bloquea.
- **Clave nueva `activos-fijos.bandeja.avisar_nota_de_factura_capitalizada`:** Sí / No, `Sí` por omisión, niveles cuenta y empresa. El contador no pedía clave; se agrega porque el dueño quiere que se pueda cambiar lo que el sistema avisa.

#### Migración de Contabilidad

`0028` ya es de CT-ORI-f. Antes del paso 5 se trae `integracion-b` a la rama y se genera ahí con `bd:generar`. Si después entra otra, como la de PL-8g, se borran el SQL, su snapshot y su entrada del `_journal.json`, y se genera de nuevo; no se renombra a mano. La migración nueva se suma a la lista `MIGRACIONES` de `contabilidad/dominio/enlaces-rol-valido.prueba.ts`.

#### Pruebas que se agregan a CT-ORI-g

1. `compra_sin_factura` con y sin enlace; donación a un gasto, rechazada, y a ingresos diferidos, aceptada.
2. Cuenta de la puente o de un rol que cuadra otro módulo, rechazada en los dos sentidos y por Excel; `mano_de_obra_por_asignar`, aceptada.
3. Nota de diciembre descartada en enero: abona `otros_ingresos`. Devuelta en otro ejercicio: Debe ajustes.
4. **La prueba 5 se separa** en las dos historias de la decisión 4, y revisa que ajustes se conserve al volver.
5. Mejora de diciembre con nota de enero, rechazada con marca y sin ella; con varias notas rige la más reciente; con Contabilidad apagada, igual.
6. Procedencia pedida con Contabilidad activa y apagada; los dos valores de `procedencia_propuesta`.
7. Catálogo sin conceptos que ofrecer; aviso de la factura capitalizada, encendido y apagado.

#### Filas de las tablas de pasos (también en `diseno-cultivos.md`)

**CT-ORI-g:** «Diseño de datos listo (2026-12-23), falta validarlo» pasa a «Diseño validado por `contador-guatemala` (2026-12-23), correcto con ajustes; ver la respuesta del representante a C-1 a C-7 y P-1 a P-3». Sigue pendiente de programar.

**CT-ORI-h, se agrega al final:** «En una compra recogida por la apertura, anularla no deshace sus partidas de clasificación, de las dos puentes. En un solo commit con la partida: (1) `CanceladorDePartidas.cancelar` deja las accesorias de clasificación si el alta quedó `anterior_al_inicio`; (2) `BuscadorDeAnulacion.sinAnulados` no las descarta en ese caso; (3) la regla cubre también la marca de inventario; (4) una compra con partida propia no cambia; (5) devolver una línea de una compra anulada se rechaza (hoy `DevolverLinea` no lo comprueba de forma explícita). Pruebas, revisando cada cuenta: los tres casos de la tabla; nota de crédito; descarte `con_error` al anular, reprocesado antes y después; rearmar después de anular; marca de inventario. Ver la respuesta de CT-ORI-g, decisión 9.»

**Fila nueva, después de CT-INV-bc:**

| **CT-INV-d** | **Pendiente; antes del primer cliente en producción con Inventarios.** La nota de crédito sin marca de un ejercicio anterior va a `ajustes_de_ejercicios_anteriores` y no al gasto del concepto, en la devolución y en la rebaja de costo. Solo hechos nuevos. El aviso del cierre se conserva y dice que no corrige la declaración de ISR. Pruebas: mismo ejercicio (sin cambio), otro ejercicio, su anulación, con y sin crédito fiscal, y lo ya contabilizado sin reprocesar. Validado por `contador-guatemala` (C-3 de CT-ORI-g) | backend | CT-INV-b | — |

#### Otros textos por corregir

- **«CT-ORI-g: diseño de datos»:**
  - `check` `costos_contrapartida`, tabla de «Costos manuales» y «Datos existentes»;
  - tablas de «La salida» y «La vuelta», y la definición de «Otro ejercicio»;
  - punto 7 del motor y «Migraciones»;
  - tabla de «Configuración», con las dos claves nuevas;
  - paso 5, sin «Espera C-1», y prueba 5;
  - «Lo menor de CT-ORI-d», punto 4: el texto de la FEL ya tiene respuesta;
  - «Por confirmar»: C-1 a C-7 y P-1 a P-3 respondidas, con enlace aquí.
- **D-2:** la fila «Otro ejercicio» remite a la decisión 4 de esta respuesta.
- **CT-INV-a:** la nota sin marca de otro ejercicio remite a CT-INV-d.
- **`diseno-activos-fijos.md`:** la regla de fecha de las mejoras con notas de crédito.
- **`docs/PLAN.md`:** bitácora con esta respuesta. **`docs/DONDE-QUEDAMOS.md`:** CT-INV-d en lo obligatorio antes del primer cliente con Inventarios.
- Las respuestas CU-CT y §9.3 de Cultivos no cambian.

#### Pendientes que no frenan

- `contador-guatemala`: cotejar con el texto oficial la LAT (arts. 21 y 23, literales d y e), la Res. SAT-DSI-1793-2026 y la NIIF para las PYMES (10.21, 17.10 y 17.11).
- `contador-guatemala`, **antes de programar la anulación en Ventas:** confirmar si las facturas a consumidor final solo se pueden anular el mismo día o el siguiente. Hoy solo lo dicen dos fuentes de terceros que no pudo abrir. Se anota en `diseno-ventas-y-caja.md`; si se confirma, el plazo va como parámetro con vigencia.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

### Respuesta del representante del usuario (2026-12-23): CT-ORI-g, hallazgos de la revisión, C-8, A-1 y A-2

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de los tres dictámenes y de leer el diseño y el código, sin ejecutar pruebas; los montos están calculados a mano. «La puente» es `puente_compras_de_activos` y «la transitoria», `apertura_por_regularizar`. La **fecha de efecto** de una nota es la mayor entre su emisión y el inicio de la empresa; sin fecha de inicio, su emisión.

La confirmación de `contador-guatemala` que pedían C-8 y «Otro ejercicio» queda cumplida con su dictamen.

| Asunto | Decisión | Predeterminado | Configurable por empresa | Dónde |
|---|---|---|---|---|
| Hallazgos 1 y 8. Anular una nota sin marca aplicada antes del inicio contable | Debe puente / Haber transitoria | Partida automática | La cuenta, por enlace | CT-ORI-g |
| C-8. Aplicar a un activo una nota sin marca antes de su fecha de efecto | **Se rechaza** hasta ese día | Rechazo | Nada | CT-ORI-g |
| Posponer el inicio de la empresa con esas notas ya aplicadas | **Se rechaza** el cambio; primero se anula su aplicación | Rechazo | Nada | CT-ORI-g |
| A-1. Nota sin marca vuelta a aplicar en otro ejercicio | Usa la historia de la línea, como las compras | La regla | Las cuentas, por enlace | CT-ORI-g |
| A-2. IVA no acreditable de una nota que abonó `otros_ingresos` | Se carga cada cuenta por lo que la nota le abonó | La regla | Las cuentas, por enlace | CT-ORI-g |
| C-7 y pruebas que faltan (hallazgos 3 a 7) | C-7 no cambia; las pruebas se escriben ahora | — | — | CT-ORI-g, antes de unir |

**Por qué**
- En lo contable se sigue al contador y en los datos, al arquitecto. No se contradicen.
- Se bloquea, y no solo se avisa, donde el resultado del año quedaría mal sin que nadie lo vea. Es el criterio ya aplicado en C-7.
- **Fijo:** las cinco reglas. No las impone una ley; sin ellas la puente no llega a cero o el resultado del año queda mal. Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención; sin crédito fiscal cambia el monto, no la regla.
- No hay claves de configuración, permisos ni migraciones nuevos.

**Resumen de los dictámenes**
- **`contador-guatemala`: correcto con ajustes.** Confirma la vuelta contra la transitoria, C-8 = rechazar y C-7. Revisó «Otro ejercicio» con el código: bien en descartes, bienes de control y notas marcadas; pide A-1 y A-2. No pudo leer el texto oficial de las leyes ni de la NIIF para las PYMES: **el cotejo sigue pendiente y ningún artículo se cita en pantalla.**
- **`arquitecto-de-datos`:** C-8 = rechazar, en este paso, sin migración ni tablas nuevas. Señala que posponer el inicio de la empresa lleva al mismo error y que la tabla de «La vuelta» se contradice. En la base de desarrollo hay 0 notas sin marca aplicadas: no hay nada que corregir.
- **`representante-del-usuario` (dictamen previo):** coincide en C-8 y en la vuelta. Se conserva con un cambio: el control al posponer el inicio pasa de AF-3d a este paso.

#### 1. La vuelta de una nota sin marca aplicada antes del inicio contable

Nota de Q1,000.00 aplicada en mayo, contabilidad desde el 1 de julio y costo anulado en agosto:

| Partida de agosto | Debe | Haber |
|---|---|---|
| Lado del activo (ya sale hoy) | Activo u obra 1,000.00 | Puente 1,000.00 |
| Vuelta de la nota (falta) | Puente 1,000.00 | Transitoria 1,000.00 |

| Cómo quedó la aplicación | Vuelta de la nota |
|---|---|
| Con partida | Sus líneas al revés (filas 1 y 2 de «La vuelta») |
| `anterior_al_inicio`, y la anulación sí lleva partida | Debe puente / Haber transitoria, por el costo completo de la nota |
| `anterior_al_inicio`, y la anulación también | Sin partida |
| Pendiente o con error | Espera |

- **Manda el estado de la aplicación, no si la apertura está armada.** Aplicada en mayo, anulada el 10 de julio y con la apertura armada el 20 de julio, también lleva la partida.
- `decideLaFecha` sigue en `false`: las dos partidas de la anulación aparecen o faltan juntas, con la regla de `planDesdeElInicio`.
- Sin crédito fiscal, una sola línea en la transitoria con el IVA incluido (Q1,120.00).
- Si la nota se vuelve a aplicar, la puente y la transitoria quedan en cero.
- **Por qué la transitoria:** el dueño decidió (P-2 = a, 2026-11-29) que va ahí lo que solo el contador puede clasificar. Llevarlo a otros ingresos o al gasto de este año daría un resultado falso.
- **Se agrega a la ayuda larga de la transitoria:** «Si anuló una nota de crédito que había aplicado antes del inicio contable, salde este importe contra el gasto que la nota rebajó, si es del mismo ejercicio y su apertura trae resultados. Si es de un ejercicio anterior, contra ajustes de ejercicios anteriores.»

#### 2. C-8. La nota sin marca espera a su fecha de efecto

- **Cuándo se rechaza:** el día de hoy en Guatemala es anterior a la fecha de efecto de una nota **sin marca** y alguna de sus partes va a un **activo del balance** (nuevo, existente o compra conjunta). El mismo día se acepta, aunque la apertura no esté armada.
- **No alcanza** a las notas con marca, porque la apertura ya las compensa en la puente, ni a lo que va a un bien de control, que no lleva partida. En las mejoras ya lo cubre C-7.
- Se comprueba en `CapitalizarLineas`, antes de guardar y **todo o nada**, con Contabilidad activa o apagada. Comparte con C-7 el cálculo de la fecha de efecto.
- Error `nota_antes_de_su_fecha`: «La nota de crédito {serie y número} cuenta desde el dd/mm/aaaa, el inicio de la empresa. Aplíquela al activo a partir de ese día; mientras tanto queda en «Por capitalizar».»
  - Si rige la emisión, sin «el inicio de la empresa».
  - Con varias notas, se nombra la de fecha de efecto más reciente.
  - Si la operación trae otras líneas, agrega: «Lo demás puede capitalizarlo ahora.»
- **Por qué:** en el caso normal la cuadratura **no** muestra la diferencia, porque el activo entra a la apertura ya rebajado y la puente no cuenta notas sin marca. El gasto del primer año queda más bajo y la utilidad, más alta, sin ningún aviso.
- **Por qué ahora y no en AF-3d:** una obra en construcción cargada como saldo inicial ya admite costos desde la bandeja.
- **Para AF-3d:** mostrar en la bandeja «Se puede aplicar a un activo desde el dd/mm/aaaa» antes de intentarlo. Aquí basta el mensaje del rechazo.

#### 3. Posponer el inicio de la empresa

- `ValidarFechaDeInicioEnActivosFijos` suma un conflicto: costos vigentes de una nota sin marca, en un activo del balance, con fecha de asiento anterior a la fecha de inicio nueva. Vale también al poner la fecha por primera vez.
- **Fecha de asiento:** la de la mejora o, sin ella, el día en Guatemala de `creado_en`. Si el costo pasó a otra obra, la de su costo raíz.
- Mensaje: «Hay N notas de crédito aplicadas a activos antes de esa fecha. Anule su aplicación, cambie la fecha y aplíquelas otra vez a partir de ese día.»
- **Por qué aquí:** es el mismo error de C-8 por otro camino, y ya se puede llegar a él hoy.

#### 4. A-1. La nota sin marca usa la historia de la línea

Nota de 2026 por Q1,000.00, aplicada al activo equivocado en noviembre y corregida en enero:

| Paso | Resultados de 2027 | Ajustes |
|---|---|---|
| Aplicada en 2026 (Debe gasto de 2026) | — | — |
| Anulada en enero de 2027 (Haber `otros_ingresos`) | +1,000.00 | — |
| Aplicada otra vez en enero de 2027, **como está hoy** (Debe ajustes) | Queda en +1,000.00 | −1,000.00 |
| Aplicada otra vez en enero de 2027, **como debe ser** (Debe gasto del concepto de la nota) | 0 | 0 |

- **Regla, la misma de las compras:** en otro ejercicio, `gasto = min(M, R)` y `ajustes = M − gasto`, donde `R` es lo que las vueltas de esa línea abonaron a resultados en este ejercicio menos lo que sus aplicaciones les cargaron en él. El IVA no acreditable se separa solo de la parte que va al gasto.
- La primera aplicación en otro ejercicio sigue yendo entera a ajustes.
- No cambian el mismo ejercicio, la nota recogida por la apertura (transitoria) ni la que espera a su origen.
- **Por qué ahora:** es el error ya corregido para las compras y usa el mismo mecanismo. Además, al deshacer una nota sin marca, `InversorDeSalida` ya lee esa historia con la regla de las compras; si la aplicación no la sigue, la ida y la vuelta se reparten distinto.

#### 5. A-2. El IVA no acreditable de una nota que abonó `otros_ingresos`

Si la nota abonó Q1,000.00 a `otros_ingresos` y Q120.00 a `iva_no_acreditable`, aplicarla al activo carga esas dos cuentas por esos montos, no Q1,120.00 a `otros_ingresos`. Sin enlace propio del IVA, todo va a `otros_ingresos`. Es lo que ya hace el cambio de marca de inventario.

#### 6. C-7 y las pruebas que faltan

C-7 queda como se decidió. Las pruebas de los hallazgos 3 a 7 se escriben **en este paso, antes de unir**, no después en `pruebas-qa`: aquí los errores son de dinero y varios no se ven en la cuadratura. Solo queda para CT-ORI-h anular una compra **recogida por la apertura**.

Montos para la nota sin marca (Q1,000.00, con crédito fiscal; el Haber es siempre la puente):

| Caso | Debe |
|---|---|
| Aplicada en el mismo ejercicio | Gasto del concepto de la nota |
| Aplicada por primera vez en otro ejercicio | Ajustes |
| Recogida por la apertura y aplicada después | Transitoria |
| Nota de este año sobre una factura de un ejercicio cerrado | `otros_ingresos` |
| Nota pendiente o con error | Esperan las dos partidas |

Anulada en otro ejercicio: lo que fue a gasto se abona a `otros_ingresos`; lo que fue a ajustes o a la transitoria vuelve a esa misma cuenta. Pasarla a otra obra no toca su partida.

Se suman a la lista de «Pruebas»:
- **Vuelta de la nota:** en activo y en mejora, con crédito fiscal y sin él; anulada antes y después de armar; vuelta a aplicar; y aplicada tarde, anulada y rearmada (la aplicación pasa a `anterior_al_inicio` y la vuelta se rehace contra la transitoria).
- **C-8:** rechazada el día anterior y aceptada el mismo día, con la puente y `puente_de_apertura` sin diferencia; con marca y a bien de control, aceptadas; una compra y una nota en la misma operación, no se guarda nada; Contabilidad apagada, igual; empresa sin fecha de inicio, aceptada si ya llegó su emisión.
- **Inicio de la empresa:** posponerlo con una nota aplicada, rechazado; después de anularla, permitido; con un costo pasado a otra obra; al poner la fecha por primera vez.
- **A-1:** el ejemplo de arriba; la misma historia por partes, con IVA no acreditable y con ajustes enlazada a una cuenta de resultados; y su anulación en 2028.
- **A-2:** con y sin cuenta propia de IVA no acreditable, y su anulación.

#### Orden (un commit cada uno)

1. La vuelta contra la transitoria.
2. A-1 y A-2.
3. C-8, con las pruebas de C-7, que usan el mismo cálculo.
4. El control al cambiar el inicio de la empresa.
5. Las demás pruebas de los hallazgos 4 a 7.
6. La ayuda de la transitoria y los documentos.

#### Textos por corregir

- **«Por confirmar»:** C-8 pasa a respondida, con enlace aquí; se quita «la diferencia se vería en la cuadratura».
- **«CT-ORI-g: servidor programado»:** quitar C-8 de «Pendiente», y la frase que deja pruebas para la revisión o para `pruebas-qa`.
- **«Reglas», fecha de una mejora con notas** («Capitalizar desde la bandeja no la lleva») y **decisión 5 de la respuesta anterior** («Capitalizar desde la bandeja no necesita la regla»): agregar que rige el punto 2 de esta respuesta.
- **«La vuelta»:** la fila 7 dice «nota sin marca descartada o llevada a control». Se agrega la tabla del punto 1 para la nota aplicada a un activo o mejora.
- **«Nota de crédito sin marca aplicada a un activo»:** la fila «Otro ejercicio» pasa a «Según la historia de la línea (A-1): lo que sus vueltas abonaron a resultados este año, al gasto; el resto, a ajustes». En «Mismo ejercicio», si abonó `otros_ingresos`, el IVA no acreditable va aparte (A-2).
- **«Otro ejercicio»:** la historia de la línea vale también para la nota sin marca, con la regla de las compras.
- **«Pruebas», casos 1, 5 y 21:** sumar las del punto 6.
- **`diseno-activos-fijos.md`:** el error `nota_antes_de_su_fecha` y el conflicto al cambiar el inicio de la empresa. En la fila AF-3d: hereda los dos, su prueba de capitalizar antes del inicio usa una nota **con marca**, y suma el aviso «Se puede aplicar a un activo desde…».
- **`docs/PLAN.md`** (bitácora) y **`docs/DONDE-QUEDAMOS.md`** («C-8 sigue abierta»).

#### Programado (2026-12-23)

Los seis puntos del orden, con sus pruebas. Sin claves, permisos ni migraciones nuevos.

- El mensaje del inicio de la empresa usa el singular con una sola nota («Hay 1 nota de crédito aplicada…»).
- La ayuda larga de la transitoria solo existe en la ventana de descarte de «Por capitalizar»; ahí se agregó la frase.
- Las pruebas encontraron que el doble en memoria del registro de eventos no devolvía el código del error; se corrigió el doble (el repositorio real ya lo devolvía).
- **Queda para otros pasos:** AF-3d (aviso «Se puede aplicar a un activo desde…»), CT-ORI-h (anular una compra recogida por la apertura) y CT-INV-d.

### Respuesta del representante del usuario (2026-12-23): CT-ORI-g, costos manuales de un bien de control

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala. Sale de los dictámenes de `contador-guatemala` y del representante, y de leer el diseño y el código, sin ejecutar pruebas; los montos están calculados a mano. «La transitoria» es `apertura_por_regularizar`; «ajustes», `ajustes_de_ejercicios_anteriores`.

La confirmación de `contador-guatemala` que pedía el dictamen previo queda cumplida con el suyo.

| Asunto | Decisión | Predeterminado | Configurable por empresa | Dónde |
|---|---|---|---|---|
| Hallazgo 1. Anular en otro ejercicio, con las dos cuentas de resultados | Debe ajustes / Haber ajustes | La regla | Las cuentas, por enlace | CT-ORI-g |
| Costo anterior al inicio contable, anulado después | Contra la transitoria; el Debe va a ajustes si la contrapartida es de resultados y el costo, de un ejercicio anterior | La regla | Las cuentas, por enlace | CT-ORI-g |
| Costo manual de un activo del balance, anulado en otro ejercicio | Se corrige junto con su registro | Hasta entonces, las mismas líneas al revés | Las cuentas, por enlace | **CT-ORI-l** (nuevo) |
| Hallazgo 2. Pruebas que faltan | Se escriben ahora | — | — | CT-ORI-g, antes de unir |
| Hallazgo 3. Rubros por llave | Sin cambios; se prueban todas las llaves | La tabla de «Costos manuales» | La cuenta de cada llave, dentro de sus rubros | CT-ORI-g, antes de unir |

**Por qué**
- En lo contable se sigue al contador. Anular un costo que no cambió el resultado de su año no puede cambiar el de este.
- La fila 2 de «La vuelta» y la decisión 4 de la respuesta a C-1 a C-7 las fijaron el representante y el contador, no el dueño.
- **Fijo:** las reglas y los rubros. No los impone una ley; sin ellos, anular daría un resultado falso o el costo iría a una cuenta equivocada.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. CT-ORI-g no lleva claves, permisos ni migraciones nuevos.

**Resumen de los dictámenes**
- **`contador-guatemala`: correcto con ajustes.** El hallazgo 1 acierta en el defecto, pero su corrección (Debe ajustes / Haber otros ingresos) crearía una utilidad falsa en el año y un ajuste falso. Propone ajustes en los dos lados. Encontró el mismo defecto en el costo anterior al inicio y en el activo del balance; recomendaba corregir los dos en este paso o, el segundo, en uno obligatorio antes del primer cliente en producción. Confirma los rubros. No pudo leer los textos oficiales de la NIIF para las PYMES (10.21) ni de la LAT (art. 23, literal f): **el cotejo sigue pendiente y ningún artículo se cita en pantalla.** Su recomendación no depende de ellos.
- **`representante-del-usuario` (dictamen previo):** coincide en el costo anterior al inicio, en los rubros y en las pruebas. En el hallazgo 1 aplicaba la fila 2 a los dos lados y dejaba la presentación al contador; **esta respuesta lo reemplaza en ese punto.**

#### 1. Anular en otro ejercicio un costo manual de un bien de control

Precisa la fila 2 de «La vuelta», solo para costos manuales. Se miran las cuentas de los dos lados de la partida original:

| Debe original | Haber original | Vuelta en otro ejercicio |
|---|---|---|
| Resultados | Balance (deuda, capital, provisión, ingresos diferidos, `mano_de_obra_por_asignar` si es de balance) | Debe esa cuenta / Haber `otros_ingresos` (`recuperacion_de_costos`), como hoy |
| Resultados | Resultados (`planilla_de_obra` en un gasto, `donacion_recibida` en ingresos, `otra` en resultados) | **Debe ajustes / Haber ajustes** |
| Balance (concepto enlazado a una cuenta de balance) | Resultados | Debe ajustes / Haber esa cuenta de balance |
| Balance | Balance | Las mismas cuentas al revés |

Costo de Q1,000.00 de 2026 con `planilla_de_obra` enlazada a Sueldos, anulado en 2027:

| Opción | Resultado de 2027 | Ajustes |
|---|---|---|
| Antes: Debe Sueldos / Haber otros ingresos | 0, con sueldos e ingresos inflados | 0 |
| La que pedía la revisión: Debe ajustes / Haber otros ingresos | +1,000.00 falso | −1,000.00 falso |
| **La decidida: Debe ajustes / Haber ajustes** | 0 | 0 |

- **Lleva partida, no `sin_partida`.** `ResolutorDeSalidas.conSuGasto` omite la salida si su vuelta quedó `sin_partida`: al volver a contabilizar 2026 se borraría una partida de un año ya declarado.
- Si después se registra otra vez en 2027, los resultados de 2027 siguen en cero.
- No cambian el mismo ejercicio ni lo que pasa por la puente (compras, notas y descartes).
- El sistema no corrige la declaración del año anterior; el contador decide si la rectifica.

#### 2. Costo manual de un bien de control anterior al inicio contable, anulado después

Completa la frase de «La vuelta» sobre el costo manual:

| Contrapartida | Debe | Haber |
|---|---|---|
| De balance, de cualquier ejercicio | La contrapartida | Transitoria |
| De resultados, del mismo ejercicio que la vuelta | La contrapartida | Transitoria |
| De resultados, de un ejercicio anterior al de la vuelta | **Ajustes** | Transitoria |

El ejercicio del costo es el de la fecha del evento que lo registró; el de la vuelta, el del primer día abierto en que se asienta. La transitoria no cambia: el dueño ya decidió que ahí va lo que solo el contador puede clasificar (P-2 = a, 2026-11-29).

#### 3. Costo manual de un activo del balance: paso nuevo CT-ORI-l

El defecto es real. Un costo de 2026 con `planilla_de_obra`, anulado en 2027, da Debe Sueldos / Haber activo y mete en 2027 un gasto de 2026. La partida que propone el contador, Debe ajustes / Haber activo, es correcta si el costo solo se anula, pero **no se puede programar sola**. Dos casos que hoy suman cero darían una utilidad falsa:

| Caso, costo de 2026 por Q1,000.00 | Hoy, en 2027 | Solo con la regla nueva al anular |
|---|---|---|
| Pasarlo a otra obra (`esReclasificacion`) | Debe Sueldos / Haber obra A; Debe obra B / Haber Sueldos: 0 | Resultados +1,000.00 y ajustes −1,000.00, falsos |
| Anularlo y registrarlo otra vez, que es como se corrige un costo mal puesto | Debe Sueldos / Haber activo; Debe activo / Haber Sueldos: 0 | Lo mismo |

El evento lleva la fecha del día en que se registra, no la del costo; por eso, al registrarlo de nuevo, Contabilidad abona los sueldos de 2027. Punto de partida para el diseño, que valida `contador-guatemala`:

- **Anular:** con contrapartida de resultados y de un ejercicio anterior, Debe ajustes / Haber activo u obra. Con contrapartida de balance no cambia.
- **Pasar a otra obra:** no cambia. Si después se anula, el ejercicio es el del costo raíz.
- **Registrar:** el evento lleva también la fecha propia del costo. Si es de un ejercicio anterior y la contrapartida es de resultados, el Haber va a ajustes.
- **Costo anterior al inicio contable, anulado después:** la misma regla.
- La versión 1 de los eventos sigue contra la puente.
- Se revisa también registrar de nuevo un bien de control cuyo concepto está en una cuenta de balance (tercera fila del punto 1).

**Por qué no frena CT-ORI-g:** lo de hoy es lo que pedía el diseño, no hay clientes y corregir solo la mitad cambiaría un error por otro. **Mientras tanto,** si se anula en otro año un costo así y no se vuelve a registrar, el contador pasa el cargo a ajustes.

#### 4. Rubros por llave

`roles-de-activos.ts` coincide con la tabla de «Costos manuales»: faltan las pruebas y no cambia la regla. Mínimo por llave, en pantalla y por Excel:

| Llave | Se acepta | Se rechaza |
|---|---|---|
| `importacion` | `impuestos_por_pagar`, `proveedores` | Efectivo, ingresos, gasto |
| `planilla_de_obra` | Gasto de administración, `otros_activos` | Ingresos, efectivo |
| `compra_sin_factura` | `otras_cuentas_por_pagar`, `anticipos_a_proveedores` | `impuestos_por_pagar`, ingresos, efectivo |
| `aporte` | `capital`, `cuentas_por_pagar_partes_relacionadas` | Ingresos, `proveedores` |
| `donacion_recibida` | `otros_ingresos`, `ingresos_diferidos` | Gasto, `capital` |
| `desmantelamiento` | `provisiones` | `proveedores`, ingresos |
| `otra` | Cualquier rubro | Solo la cuenta de la puente o la que cuadra otro módulo |

- Aceptar el rubro `proveedores` no permite usar la cuenta que cuadra Cuentas por pagar: esa se rechaza en todas las llaves.
- Sin enlace propio, `donacion_recibida` usa `otros_ingresos`; las otras seis dan `falta_enlace`.

#### 5. Pruebas que se agregan a CT-ORI-g, antes de unir

Costo de Q1,000.00, revisando cada cuenta:

| Caso | Partida esperada |
|---|---|
| Registro | Debe gasto del concepto / Haber contrapartida |
| Anulado en el mismo ejercicio, aunque cambie el enlace | Debe contrapartida / Haber gasto, con las cuentas originales |
| Otro ejercicio, contrapartida de balance (`compra_sin_factura`) | Debe la deuda / Haber `otros_ingresos` |
| Otro ejercicio, donación a ingresos diferidos | Debe ingresos diferidos / Haber `otros_ingresos` |
| Otro ejercicio, `planilla_de_obra` a `mano_de_obra_por_asignar` de balance | Debe esa cuenta / Haber `otros_ingresos` |
| Otro ejercicio, contrapartida de resultados (`planilla_de_obra`, `donacion_recibida` sin enlace propio y `otra`) | Debe ajustes / Haber ajustes; resultados del año en cero |
| Lo mismo, con ajustes enlazada a una cuenta de resultados | Resultados del año en cero |
| Otro ejercicio, concepto enlazado a balance y contrapartida de resultados | Debe ajustes / Haber esa cuenta de balance |
| Anulado en otro ejercicio y registrado otra vez en ese año, con contrapartida de balance y de resultados | Resultados del año en cero |
| Sin concepto y luego anulado | Los dos hechos `sin_partida` |
| Anterior al inicio y anulado después | Las tres filas del punto 2 |
| Volver a contabilizar el mes del registro después de anularlo en otro ejercicio | La partida original se conserva |

Además, los rubros del punto 4 y la donación sin enlace propio.

#### Fila nueva, después de la última CT-ORI (también en `diseno-cultivos.md`)

| **CT-ORI-l** | **Pendiente; obligatorio antes del primer cliente en producción que use Activos fijos con Contabilidad.** Costo manual de un **activo del balance** con contrapartida de resultados (`planilla_de_obra`, `donacion_recibida`, `otra`) de un ejercicio anterior: anularlo carga `ajustes_de_ejercicios_anteriores`, no el gasto ni el ingreso de este año; registrarlo abona ajustes, para lo que el evento lleva la fecha propia del costo; pasarlo a otra obra no cambia. Registro y anulación, en el mismo paso. Pruebas: anulado en otro año; anulado y registrado otra vez, con fecha de cada año; pasado a otra obra en otro año y anulado después; en una mejora con varias procedencias; anterior al inicio contable; contrapartida de balance, sin cambio; versión 1, sin cambio. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-23): CT-ORI-g, costos manuales de un bien de control», punto 3 | backend | CT-ORI-g | — |

#### Textos por corregir

- **«La vuelta»:** la fila 2 remite al punto 1 en los costos manuales, y la frase «Si quedó antes del inicio, su vuelta posterior es Debe la contrapartida / Haber transitoria» agrega la excepción del punto 2.
- **«Costos manuales», «Anularlo pone las mismas líneas al revés»:** agregar «En un activo del balance, la de otro ejercicio cambia en CT-ORI-l».
- **Decisión 4 de la respuesta a C-1 a C-7:** en «Vuelta», remitir al punto 1.
- **«Pruebas», caso 13:** sumar los puntos 4 y 5.
- **«CT-ORI-g: servidor programado», «Pendiente»:** agregar CT-ORI-l.
- **`docs/PLAN.md`:** bitácora. **`docs/DONDE-QUEDAMOS.md`:** CT-ORI-l en lo obligatorio antes del primer cliente con Activos fijos y Contabilidad; no entra en lo previo a la demo.
- Las respuestas CU-CT y §9.3 de Cultivos no cambian.

#### Programado (2026-12-23)

Los puntos 1, 2, 4 y 5, con sus pruebas, sin claves, permisos ni migraciones. En las pruebas: `casos-uso-de-hechos-costos-manuales-de-control`, `roles-de-activos`, `contabilidad-enlaces-de-costos-manuales` y `contabilidad-costos-manuales-de-control`. El punto 3 queda en CT-ORI-l.

## CT-INV-bc: hecho (2026-12-22)

**Qué quedó en pantalla.**

- **Ficha del ajuste:** cada faltante aprobado «Sin soporte» ofrece «Completar soporte» (permiso `inventarios.ajustes.aprobar`).
  La ventana pide número y archivo, avisa «Un acta hecha después puede no servir para el ISR. Consulte a su contador», que
  el número y el archivo no se pueden cambiar después y, si la línea tiene `requiere_factura`, qué pasa con la marca según su
  causa. Los avisos del servidor (faltante de un año anterior) salen al guardar y quedan en la ficha.
- **Avisos del IVA (revisión):** un texto para cada momento (al registrar, al confirmar la aprobación y al aprobar), cada uno
  una sola vez por ajuste; ayudas de la causa y del número y avisos de la ficha con la marca «Requiere factura».
- **Obra en uso (B-P3):** el costo adicional y la rebaja avisan al guardar «Parte de este costo es de una obra que ya está en
  uso. Se guarda, pero su contador debe hacer la partida», y sus formularios traen la ayuda desplegable de las tres cosas (solo
  con Contabilidad y Activos fijos activos).
- **Enlaces:** «Otros ingresos» y la llave «Recuperación de costos de años anteriores» ofrecen solo cuentas de ingresos, y los
  roles de faltantes, donaciones, consumo sin concepto y deterioro dejan de ofrecerlas (era un pendiente de CT-INV-ac).
- **Clave `ajuste_de_lo_salido`:** sale sola en Configuración, con sus etiquetas y su motivo; la ayuda de B-P1 está en su
  descripción.
- **Trabajos largos (B-P6):** los registros, las notas, las anulaciones y la aprobación dicen «Sigue trabajando…» si tardan más
  de 1.5 s, y no envían dos veces.
- **Cierre:** los hallazgos nuevos (`puente_sin_modulo`, notas y soportes de un año anterior) se muestran con la lista que ya
  había; el servidor manda el texto y no hizo falta cambiarla.

**Cambios al servidor que pidieron las pantallas** (sin migraciones ni permisos nuevos):

1. El costo adicional y la rebaja devuelven el aviso de la obra en `avisos` si alguna obra ya no admite el costo y Contabilidad
   está activa.
2. Los roles de enlace llevan `soloIngresos` y `sinIngresos`.
3. La llave `recuperacion_de_costos` trae `siFalta` («usa la cuenta general de Otros ingresos»): la pantalla no la cuenta como
   faltante y, con solo ella enlazada, sigue pidiendo la general.

**Decisiones de interfaz.** Completar el soporte no pide una segunda confirmación: la ventana ya dice qué va a pasar y que
no se puede corregir. «Con soporte» nunca se muestra como «deducible». La pantalla no conoce el régimen de la empresa: antes
de marcar la línea, sus textos dicen «En el régimen general del IVA».

**Pendiente.**

- Prueba en el navegador (CT-QA): la ventana del soporte y los avisos en celular y modo oscuro.
- El aviso de la obra sale al guardar y no queda en la ficha del documento. Con Activos fijos apagado dice «en uso», que es el
  texto acordado.
- El aviso y la ayuda del flete de un insumo ya aplicado (B-P7) van con CU-CT-c: los declara Cultivos.
- **INV-SF e INV-SFc** («Soporte y factura del faltante», antes de la primera empresa en producción con Inventarios): anotar la
  factura o «No se factura», corregir o quitar el soporte, pantalla para la causa de un faltante de conteo, número mientras
  espera, aviso del cierre, fecha del acta y textos de IVA solo con débito fiscal. Ver la respuesta del representante, abajo, y el
  diseño de datos del 2026-12-23 al final de `diseno-inventarios.md`.
- Cotejar con los textos oficiales los artículos de los dictámenes antes de citarlos en pantalla.

### CT-INV-bc: respuesta del representante (2026-12-22)

**Respuesta del representante del usuario (2026-12-22): los dos hallazgos de la revisión de CT-INV-bc y la marca «Requiere factura» después de aprobar.** El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya: cumple INV-P7 = a (2026-11-18), que pide emitir afuera la factura del faltante y anotarla. Corrige tres cosas que eran del representante o del diseño:

- la decisión 7 (B-P5) de «CT-INV-b: respuesta del representante»;
- la decisión 4 de la lista «En VCJ-4j», en la respuesta del representante a VCJ-4i (`diseno-ventas-y-caja.md`);
- §CT-INV-b.3, donde un soporte dado no se quita ni se cambia: eso cambia con INV-SF.

Con el dictamen de `contador-guatemala` queda cumplida la consulta que pedía B-P5. **Las decisiones 1 y 2 van antes de unir CT-INV-bc. Las demás van en el paso nuevo INV-SF, que no frena la unión.**

#### Resumen de los dictámenes

**`contador-guatemala` (2026-12-22): correcto con ajustes.**

- Los dos hallazgos son correctos. Para unir basta con corregir los textos.
- El aviso debe hablar de la **marca** del sistema. Decir que completar el soporte «no cambia el IVA» presenta un límite del sistema como si fuera la ley, y haría facturar faltantes que pueden no causar IVA.
- No causan IVA los perecederos ni lo perdido por caso fortuito, fuerza mayor o delito, con su documento (Ley del IVA, art. 3 num. 7). No encontró plazo para obtener ese documento.
- El impuesto se debe al descubrir el faltante, sobre su costo, y se declara el mes siguiente (arts. 4 num. 6, 13 num. 4 y 40).
- El art. 14 del AG 213-2013 es solo del ISR. Para el IVA rige el art. 5 del AG 5-2013. B-P5 queda como límite de la v1, no como regla fiscal.
- Recomienda que una persona resuelva la marca, y que el soporte se pueda corregir o quitar sin perder el anterior.
- Certeza: alta en la Ley del IVA y el AG 5-2013; media-alta en el AG 213-2013; media-baja en el plazo para anular una FEL. **Siguen sin citarse artículos en pantalla.**

**`representante-del-usuario`, dictamen previo (2026-12-22).** Corregir los dos textos antes de unir, sin segunda confirmación, y dejar para INV-SF la corrección del soporte y la factura del faltante. Se conserva, salvo tres puntos en los que prevalece el contador: los textos hablan de la marca, la confirmación de aprobar también avisa, y un soporte que no servía puede quedar «sin soporte».

**`arquitecto-de-datos`, pregunta J-P2 de «VCJ-4j: diseño de datos» (2026-12-22).** Encontró la misma contradicción entre B-P5 y VCJ-4i. Recomienda que rija CT-INV-b y pide un paso pequeño para anotar la factura de un faltante.

#### Decisiones

**1. Aviso del IVA: un texto para cada momento (hallazgo 1). Antes de unir.**

Los del servidor salen solo si la empresa genera débito fiscal a la fecha del faltante, como hoy (`reglaDeIva`):

| Momento | Causa | Texto |
|---|---|---|
| Registrar | Vencimiento, caso fortuito o robo | «Antes de aprobar, un faltante por vencimiento, caso fortuito o robo necesita el número y el archivo del acta o, en un robo, de la certificación de la denuncia ratificada. Si falta uno, quedará marcado «Requiere factura».» |
| Aprobar | Las mismas, sin número o sin archivo | «Hay faltantes por vencimiento, caso fortuito o robo aprobados sin soporte: quedaron marcados «Requiere factura». Emita su factura; completar el soporte después no quita la marca. Si el acta o la denuncia ratificada está en trámite, consulte a su contador antes de facturar y de declarar el IVA de ese mes.» |
| Aprobar | Sin causa que la exceptúe | «Hay faltantes que llevan IVA por su causa: quedaron marcados «Requiere factura». Emita la factura, con base no menor que su costo.» |

La pantalla hoy no conoce el régimen de la empresa. Por eso sus textos dicen «En el régimen general del IVA» cuando la línea todavía no está marcada:

| Dónde | Texto |
|---|---|
| Confirmación de aprobar (`usar-ficha-de-ajuste.ts`), solo si hay faltantes de esas tres causas sin número o sin archivo | «{n} línea(s) por vencimiento, caso fortuito o robo se aprobarán sin soporte. En el régimen general del IVA quedarán marcadas «Requiere factura», y completar el soporte después no quita la marca.» |
| Ventana de completar, línea marcada, causa exceptuada | «Completar el soporte no quita la marca «Requiere factura». Por su causa, el faltante podría no llevar IVA: consulte a su contador si aún debe facturarlo.» |
| Ventana de completar, línea marcada, sin causa que la exceptúe | «El soporte no cambia el IVA: por su causa, este faltante se factura igual.» |
| Ayuda del número (`FilaDeLineaDeAjuste.vue`, línea 128) | «Con el número y el archivo, el faltante queda «con soporte»; si falta uno, «sin soporte». En el régimen general del IVA, un faltante por vencimiento, caso fortuito o robo que se aprueba sin soporte queda marcado «Requiere factura». Escriba aquí el número: mientras el ajuste espera su aprobación, solo se puede adjuntar el archivo.» |
| Ayuda de la causa (`AYUDA_DE_CAUSA`): vencimiento y caso fortuito | «Anote el número del acta y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».» |
| Ayuda de la causa: robo o hurto | «Anote el número de la certificación de la denuncia ratificada y, después de registrar, adjunte su archivo antes de la aprobación. En el régimen general del IVA, si falta uno queda marcado «Requiere factura».» |
| Ayuda de la causa: sin causa que la exceptúe | «En el régimen general del IVA esta pérdida se factura, aunque tenga acta: queda marcada «Requiere factura».» |
| Ficha, mientras espera: falta el número (`avisoDeSoporteSinNumero`) | «Falta el número del acta o de la denuncia en {n} línea(s). Para aprobarlas con soporte, rechace el ajuste y regístrelo de nuevo con el número. En el régimen general del IVA, sin él quedan marcadas «Requiere factura» aunque se adjunte el archivo.» |
| Ficha, mientras espera: falta el archivo (`FichaDeAjuste.vue`, líneas 70 y 71) | «Hay {n} línea(s) con número de soporte pero sin su archivo. Adjúntelo antes de aprobar; si no, quedan «sin soporte».» |

- Cada texto sale **una sola vez por ajuste**, aunque haya varias líneas. Vale también para el de empresa sin datos fiscales y cuando se aprueba al registrar. Hoy se repiten (`aprobador-de-ajuste.ts`, línea 86; `registrar-ajuste.ts`, línea 87).
- Se avisa y no se bloquea. El cálculo de `requiere_factura` no cambia (§6.8 de Inventarios).
- «Un acta hecha después puede no servir para el ISR. Consulte a su contador» se queda como está.

**2. La ventana avisa que el soporte no se puede corregir (hallazgo 2). Antes de unir.**

- Después del campo del archivo y antes de los botones: «Revise el número y el archivo: después no se pueden cambiar. Si son varios documentos, únalos en un solo PDF.»
- Sin segunda confirmación: la ventana ya pide dos datos y tiene su propio botón, y en el celular conviene un toque menos.
- Con INV-SF el texto pasa a: «Si se equivoca, podrá corregirlo con un motivo; lo anterior se conserva. Si son varios documentos, únalos en un solo PDF.»

**3. La marca «Requiere factura» la resuelve una persona (opción c del contador). INV-SF.**

- Completar el soporte **no** la cambia, ni con el mes abierto ni con el cerrado.
- Cada línea marcada queda «Pendiente» hasta que alguien elige, en cualquier fecha:
  - **«Facturado»:** serie, número y autorización de la factura emitida afuera, con la misma validación de la salida especial. Se puede anotar una vez para varias líneas.
  - **«No se factura»:** solo con causa exceptuada y soporte completo, y con motivo obligatorio. Nunca es automático: lo decide la empresa con su contador.
- La elección se puede corregir, con auditoría `corregir`. No mueve existencias ni hace partidas, y se permite con el mes cerrado.
- El reporte «Ajustes y faltantes» dice «Anotada», «Pendiente», «No se factura» o «No aplica».
- Contabilidad sigue §CT-INV-b.9: al completar el soporte reclasifica también con el mes de Inventarios cerrado, y un faltante de un ejercicio anterior solo lleva aviso.

**4. Corregir el soporte. INV-SF.**

- **«Corregir soporte»:** reemplaza el número, el archivo o los dos, con motivo. No hace partida ni cambia la marca.
- **«Dejar sin soporte»:** para un documento que no prueba la pérdida o que se adjuntó a otra línea. Pide motivo.
  - Contabilidad: Debe `sin_soporte`, Haber `con_soporte`, con fecha de hoy. Si el faltante es de un ejercicio anterior, no hay partida y se avisa al contador.
  - Una línea en «No se factura» vuelve a «Pendiente». Una que se aprobó con soporte y no estaba marcada se marca según §6.8.
- Las dos se permiten con el mes cerrado y no en un ajuste anulado.
- El archivo anterior no se borra: se desliga y queda con su `sha256` en la auditoría, como en Cultivos.
- Completar el soporte deja de borrar el archivo que la línea ya tenía (`completar-soporte-de-ajuste.ts`, línea 59). Si ya lo tiene, basta anotar el número.
- **Diferencia con Cultivos.** CU-P25 = a, del dueño, no cambia: allí el acta se reemplaza y no se quita. Aquí se agrega «Dejar sin soporte» porque un gasto «con soporte» sin documento válido se deduciría sin prueba. Ganadería ya hace algo parecido: al quitar el papel de una baja, vuelve a salir «sin soporte». Si el dueño prefiere la regla de Cultivos, se quita del paso.

**5. Paso nuevo INV-SF (servidor) e INV-SFc (pantallas): «Soporte y factura del faltante».**

- **Va antes de la primera empresa en producción que use Inventarios.** No frena CT-INV-bc ni VCJ-4j. El contador lo pedía antes de VCJ-4j, pero ese paso ya está en marcha y no hay clientes: si los dos van antes de producción, el resultado es el mismo.
- Incluye las decisiones 3 y 4 y, además:
  - **Faltantes de un inventario físico.** Nacen «sin causa que la exceptúe», y §6.10 de Inventarios dice que quien aprueba cambia la causa y adjunta el soporte. El servidor ya lo permite (`PUT /inventarios/ajustes/:ajusteId/lineas/:lineaId`), pero ninguna pantalla lo ofrece: en el régimen general, todos quedan marcados «Requiere factura». INV-SFc agrega esa pantalla.
  - **Número mientras espera.** En un ajuste escrito a mano, el número se podrá anotar o cambiar sin rechazar el ajuste.
  - **Cierre mensual de Inventarios.** Avisa, sin bloquear, cuántos faltantes del mes o anteriores siguen «Pendiente» de factura. Hoy el aviso de aprobar desaparece al recargar la ficha.
  - **Fecha del acta o de la denuncia,** opcional. Era la mejora posterior de la decisión 6 de CT-INV-b.
  - **Textos de IVA** solo para quien genera débito fiscal (decisión 8 de «CT-INV: respuesta del representante»). El diseño define cómo lo sabe la pantalla.
- Lo planifica `arquitecto-de-datos`; lo revisan `seguridad` y `contador-guatemala`. Se recomienda guardar la resolución por línea, como la marca.
- Permiso: `inventarios.ajustes.aprobar`, el mismo de completar. `seguridad` confirma si anotar la factura lleva uno propio, como en la salida especial, y si «No se factura» respeta `inventarios.ajustes.aprobar_lo_propio`.
- Respeta el archivo que comparten varias líneas en VCJ-4j (J.4): corregir una línea no cambia las demás, salvo que se elija.
- `contador-guatemala` confirma, al validar el diseño, dos puntos que agregó el representante: marcar la línea al dejarla sin soporte, y permitir «No se factura» si la marca nació sin datos fiscales y la empresa no generaba débito a esa fecha.
- El diseño define qué se avisa al anular un ajuste con la factura ya anotada.

**6. VCJ-4j (en marcha).**

- Su decisión 4 queda así: número y archivo se piden, y su falta se avisa sin bloquear. El soporte se completa después con la ruta de CT-INV-b, con el mes abierto o cerrado. La marca no cambia sola: la resuelve una persona (INV-SF). Contabilidad sigue §CT-INV-b.9.
- **J-P2 = a.** J-P1 no es de este paso y no se responde aquí.
- La orden usa el texto de «Aprobar» de la decisión 1. Al unir, se quitan `AVISO_DE_MERMA_SIN_SOPORTE` y su sustitución en `ajuste-por-venta-anulada.ts`.
- Ayuda al anular (J.11): «Si ya la tiene, adjúntela ahora. También puede completarla después en Inventarios. En el régimen general del IVA, el faltante queda marcado «Requiere factura» aunque la complete después.»

**7. Aviso de la obra en uso.** Se acepta que salga solo al guardar y no quede en la ficha: el cierre contable lo vuelve a mostrar y pide motivo (§CT-INV-b.8).

**8. Configurable y fijo.**

- **Configurable por empresa:** no hace falta una clave nueva. Ya dependen de cada empresa el régimen de IVA por vigencia, la aprobación de ajustes (`inventarios.ajustes.requiere_aprobacion` y `aprobar_lo_propio`), los enlaces contables y quién tiene cada permiso. Una empresa estricta puede exigir el soporte sin otra opción: quien aprueba ve el aviso y espera.
- **Fijo:** las causas que exceptúa la ley y sus documentos; que el sistema no decida la exención; y el motivo, el rastro y la conservación de lo anterior, porque son la prueba ante la SAT.

#### Pruebas que se exigen antes de unir

- **Al aprobar, con débito fiscal:**
  - cada causa exceptuada sin soporte, con un texto que no ofrece completar en vez de facturar;
  - con número y sin archivo;
  - sin causa que la exceptúe;
  - empresa sin datos fiscales.
- **Al aprobar, sin aviso de IVA:** faltante exceptuado con soporte, y empresa en un régimen sin débito.
- **Varias líneas:** cada texto sale una sola vez, también con la aprobación apagada.
- **Al registrar:** el texto de espera. `ajustes.prueba.ts` (línea 35) e `inventarios-ajustes.api.prueba.ts` (línea 153) buscan hoy «genera IVA».
- **Cliente:** el aviso de la ventana según la causa y solo si la línea está marcada; la advertencia junto al botón; la confirmación de aprobar con líneas sin soporte y sin ellas.

#### Por qué

- Se sigue al contador, que trae argumentos: es conservador con el impuesto sin pedir facturas que pueden no tocar.
- INV-P7 = a ya pedía anotar la factura emitida afuera, y hoy el faltante no tiene dónde.
- Se avisa en vez de bloquear, no se tocan meses cerrados ni registros hechos, y ningún texto supone un régimen de IVA.
- No se escala: no hay gasto ni nada irreversible, no es un módulo nuevo, los especialistas coinciden en lo fiscal y ninguna decisión del dueño cambia.

**Al anotar esto:**

- `diseno-contabilidad.md`:
  - §CT-INV-b.3 (el soporte firme cambia con INV-SF) y §CT-INV-b.9 (la marca la resuelve una persona);
  - B-P5 en §CT-INV-b.15 y la decisión 7: la referencia del IVA es el art. 5 del AG 5-2013;
  - en «CT-INV-bc: hecho», los avisos de la ventana, «Decisiones de interfaz» y «Pendiente».
- `diseno-inventarios.md`: §6.8 (un aviso por momento), §6.9, §6.10 (la pantalla llega con INV-SFc), §6.11 (aviso nuevo del cierre), §13 y §16 (filas INV-SF e INV-SFc).
- `diseno-ventas-y-caja.md`: la decisión 4 para VCJ-4j y, al unir ese paso, J.5, J.10 y J.11.
- `docs/PLAN.md`: la bitácora. INV-SF recoge la factura del faltante, pendiente desde INV-9 e INV-9c.
- `docs/DONDE-QUEDAMOS.md`: INV-SF e INV-SFc en «Obligatorio antes del primer cliente», con Inventarios. Al unir, `regla-de-iva.ts` choca con VCJ-4j.

## CT-ORI-f: diseño de datos (2026-12-22)

Diseño de `arquitecto-de-datos` para el paso CT-ORI-f (§15). Cumple las decisiones 2 (P-2), 3 (P-3) y 4 (P-4) de la «Respuesta del
representante del usuario (2026-12-22): CT-ORI-c, P-1 a P-4, C-1 y C-2». Las cuatro preguntas (P-5 a P-8, al final) se respondieron
en «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», al final de este
documento; sus textos sustituyen a los de aquí.

El SQL y el código de esta sección, con el paso 5, se aplicaron completos como ensayo, sin confirmarlos, sobre `b739265d` y en bases
temporales (PostgreSQL 16.15). Compilan y cumplen ESLint y los tipos. Con ellos se corrieron 212 archivos de pruebas de Contabilidad,
Activos fijos y `core/compartido`, y 87 por la API: solo falló una prueba existente, la que ajusta la prueba 13. Lo comprobado con un caso
propio se marca «(probado)».

### En breve

- **No hay tablas, columnas ni índices nuevos.** Tampoco cambian RLS, privilegios, permisos, configuración, Excel ni pantallas.
- **P-2 va en la base:** un disparador diferido sobre `empresas.cargas_iniciales`, en una migración `--custom` de Contabilidad
  (`0028_ct_ori_f_carga_con_apertura`). Vale con Contabilidad apagada.
- **P-3 va en `EliminarActivo`,** con una consulta propia. Sin migración.
- **P-4 va en Contabilidad:** se revisa antes de anular la primera partida, y se avisa al cerrar la carga y en la vista previa. Sin migración.
- **Para que no se olvide armar la apertura** (lo pide la decisión 2): un aviso en la revisión mensual, y un rechazo si la fecha del inicio ya
  no corresponde a la de la carga.
- **Hallazgo principal:** otros dos caminos borran un activo con sus costos anulados, y son los que la pantalla sí ofrece (P-5).

### Lo encontrado en el código

| # | Hallazgo | Consecuencia en el diseño |
|---|---|---|
| 1 | `ReabrirCargaInicial` guarda la carga **antes** de avisar a Contabilidad | Un disparador inmediato rechazaría también con el módulo activo. Se usa uno diferido, que mira al confirmar |
| 2 | Si Contabilidad se apaga con la carga ya reabierta, al activarla la apertura queda sin armar. «Armar las aperturas» usa los saldos corregidos (probado: Q1,600.00), pero nada dice que falta hacerlo | Aviso en la revisión mensual |
| 3 | «Armar las aperturas» no compara la fecha del inicio con la de la carga; el cierre sí, pero solo en «desde la carga» | Si la fecha de la carga cambió, la apertura se arma con la fecha vieja y sin aviso (probado). Con un inicio «posterior» pasa también al cerrar, con Contabilidad activa (probado) |
| 4 | `EliminarActivo` borra las filas de los costos anulados | Con un costo de Q1,000.00 anulado otro día, al rearmar quedan −Q1,000.00 en construcciones en curso (probado) |
| 5 | `RepositorioActivos.eliminar` tiene cuatro llamadores. `EliminarSaldoInicial` y `AnularDivision` tienen el mismo defecto (probado: −Q300.00, y Q300.00 de diferencia). `AnularActivoDeOrigen` no: esos activos no reciben otros costos | P-5. La pantalla ofrece eliminar un saldo inicial y anular una división; eliminar un activo solo se puede por la API |
| 6 | Al cancelar se anulan las aperturas de todos los módulos y al armar solo responden los activos | Con Cuentas por pagar apagada, Proveedores pasa de Q700.00 a cero sin aviso (probado) |
| 7 | Al cancelar también se anula lo registrado tarde (partidas automáticas con la fecha del inicio) | Una compra tardía de Q1,120.00 se pierde igual si Cuentas por pagar está apagada (probado). Entra en la revisión de P-4 (P-7) |
| 8 | La partida de una compra es de Libro de compras, pero su saldo lo informa el módulo de destino (`cuentas-por-pagar`, `caja-chica` o `cuentas-por-liquidar`) | Se toma el destino, que viene en el evento. Si no, el rechazo nombraría el módulo equivocado (probado) |
| 9 | Con Contabilidad apagada, la revisión del cierre no le pregunta nada | El aviso de P-4 va también en la vista previa, que es lo que se ve antes de armar a mano |
| 10 | Con la apertura armada, el **caso** del inicio solo puede cambiar junto con la fecha | Una sola prueba cubre los dos cambios |

### Opciones y elección

| Tema | Opción elegida | Descartadas |
|---|---|---|
| P-2: dónde | Disparador de restricción diferido en `empresas.cargas_iniciales` | Que Empresas pregunte: el mediador no llega a un módulo apagado. Avisar antes de guardar: ata la protección al orden de un caso de uso de otro módulo |
| P-2: candados | Ninguno propio | La función común de la `0027`: no hace falta, porque quien arma ya retiene la fila de la carga |
| Al activar Contabilidad | Avisar que falta armar | Armar sola: `ActivarModulo` no avisa a ningún módulo, y el contador no vería lo que se arma |
| P-3: dónde | Consulta propia, desde el caso de uso | En `tieneMovimientos`: lo descarta la decisión 3. Un disparador al borrar costos: rechazaría también caminos permitidos |
| P-4: qué módulos | Todos los instalados que estén apagados | Solo los que responden saldos: obliga a cambiar el mediador y no agrega nada |
| P-4: cómo saber qué no se rearmará | Lo dicen las partidas: aperturas del módulo, todas anuladas | Guardar una lista al cancelar: tabla nueva para algo que ya está |

### P-2: la carga no se reabre con la apertura armada (migración `0028`)

Se genera con `npm run bd:generar -w servidor -- contabilidad ct_ori_f_carga_con_apertura --custom` (en un worktree sin `.env`, desde `servidor/`:
`npx tsx scripts/generar-migracion.ts contabilidad ct_ori_f_carga_con_apertura --custom`). `empresas` es esencial y se migra antes: no se
declara nada en `modulo.ts`. El archivo va tal como sigue (probado, aplicado por el migrador):

```sql
-- CT-ORI-f, P-2: la carga inicial no se reabre si la contabilidad ya armó su apertura con esos saldos y nadie la canceló
-- (`docs/modulos/diseno-contabilidad.md`, «CT-ORI-f: diseño de datos»). Con Contabilidad activa, la reapertura cancela la
-- apertura en la misma transacción; apagada, el aviso no le llega y el mayor quedaría distinto de los auxiliares.
--
-- Es diferido: la reapertura guarda la carga antes de avisar, así que se mira al confirmar. No toma candados: quien arma la
-- apertura lee antes la fila de la carga con `for share` o `for update`. Borrar la empresa no lo dispara.
CREATE FUNCTION contabilidad.proteger_carga_con_apertura() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM contabilidad.inicios i
      JOIN empresas.cargas_iniciales c ON c.empresa_id = i.empresa_id
     WHERE i.empresa_id = NEW.empresa_id AND i.iniciada_en IS NOT NULL AND c.cerrada_en IS NULL
  ) THEN
    RAISE EXCEPTION 'carga_con_apertura_armada' USING ERRCODE = 'AR011';
  END IF;
  RETURN NULL;
END $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION contabilidad.proteger_carga_con_apertura() FROM PUBLIC;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER contabilidad_proteger_carga_con_apertura AFTER UPDATE OF cerrada_en ON empresas.cargas_iniciales
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW WHEN (OLD.cerrada_en IS NOT NULL AND NEW.cerrada_en IS NULL)
  EXECUTE FUNCTION contabilidad.proteger_carga_con_apertura();
```

Detalles que no se deben cambiar:

1. **Diferido.** Es la diferencia con los disparadores de la `0027`.
2. **La función vuelve a leer la carga.** `NEW` es de cuando se guardó; lo que vale es cómo queda al confirmar.
3. **El `WHEN` compara el cierre.** `guardar` escribe `cerrada_en` siempre, aunque no cambie.
4. **`security definer`.** Al confirmar no debe depender de las variables de la RLS. La empresa sale de la fila, que ya pasó por la RLS.
5. **Los tres caminos que ponen `iniciada_en` leen antes la fila de la carga** (`for update` al cerrar, `for share` al guardar el inicio y al
   armar a mano). Esa lectura es la que evita el cruce: no se quita. Por eso tampoco hace falta un disparador en `inicios`.

### Al volver a activar Contabilidad: avisar y no armar con una fecha vieja

**Aviso `apertura_sin_armar`** en la revisión del cierre mensual, nivel `aviso`: no pide motivo. Sale en cualquier mes mientras el inicio no
tenga la apertura armada. Va en un archivo propio, `aplicacion/casos-uso/cierre/hallazgo-de-apertura-sin-armar.ts`, y `ArmadorDeRevision.armar` lo suma al
final de sus hallazgos.

**La fecha del inicio debe corresponder a la de la carga.** Es la regla que ya se exige al guardar el inicio (`exigirFechaSegunLaCarga`, §3.6). Ahora
se exige también al armar a mano, y el cierre la aplica en los dos casos:

```ts
// aplicacion/casos-uso/apertura/inicio-segun-la-carga.ts (nuevo; la primera función sale de `revisar-cierre-de-carga.ts`)
/** «Desde la carga» exige la fecha de la carga y «posterior», una después, como al guardar el inicio. */
export function inicioDesfasadoDeLaCarga(inicio: InicioContable, fechaDeLaCarga: string): boolean {
  const { fecha, caso } = inicio.instantanea();
  return caso === 'desde_la_carga' ? fecha !== fechaDeLaCarga : fecha <= fechaDeLaCarga;
}

/** @throws InicioInvalido si la fecha del inicio ya no corresponde a la de la carga. */
export function exigirInicioSegunLaCarga(inicio: InicioContable, fechaDeLaCarga: string): void {
  if (!inicioDesfasadoDeLaCarga(inicio, fechaDeLaCarga)) return;
  throw new InicioInvalido(mensajeDelDesfase(inicio, fechaDeLaCarga));
}

// ArmarAperturasAlCerrarLaCarga: reemplaza su `if` por `exigirInicioSegunLaCarga(inicio, carga.fechaDeInicio)`.
// ArmarAperturasDelInicio.ejecutar, en lugar de las dos revisiones de hoy:
const { cerrada, fechaDeInicio } = await cargaInicial.obtener(operador);
if (!cerrada || !fechaDeInicio) throw new CargaInicialAbierta();
if (inicio.tieneLaAperturaArmada) throw new AperturasYaArmadas();
exigirInicioSegunLaCarga(inicio, fechaDeInicio);
```

El hallazgo `inicio_distinto_de_la_carga` conserva su texto y ahora sale también con un inicio «posterior». Con este cambio puesto, las pruebas de
la apertura y del inicio siguieron en verde (9 archivos). Salidas:

| Situación | Salida |
|---|---|
| Carga cerrada, al armar a mano | Cambiar la fecha del inicio: al guardarla se arma sola (probado) |
| Carga abierta e inicio «posterior» | Elegir «Desde el inicio de la empresa en Arrancar», cerrar la carga y después volver a una fecha posterior (probado). Otra fecha posterior no se acepta antes, porque exige la carga cerrada: por eso el mensaje lo explica |
| Ya hay partidas contabilizadas (`inicio_con_partidas`) | Reabrir la carga y devolverle su fecha |

### P-3: no se elimina un activo con un costo anulado en otra fecha

En `RepositorioActivosDrizzle` y en su puerto (consulta probada):

```ts
/** Si un costo suyo contó algún día en el auxiliar y se anuló después: borrarlo cambiaría meses pasados. */
async tieneCostosAnuladosOtroDia(id: ActivoId): Promise<boolean> {
  const contoDesde = sql`case when ${costos.origen} in ('linea_de_compra', 'manual')
    then ${diaDeGuatemala(costos.creadoEn)} else ${costos.fecha} end`;
  const [fila] = await transaccionEnCurso()
    .select({ id: costos.id })
    .from(costos)
    .where(
      and(
        eq(costos.activoId, id.valor),
        eq(costos.estado, 'anulado'),
        notInArray(costos.origen, ['saldo_inicial', 'de_otro_modulo', 'division']),
        sql`${diaDeGuatemala(costos.anuladoEn)} > ${contoDesde}`,
      ),
    )
    .limit(1);
  return fila !== undefined;
}
```

En `EliminarActivo`, justo después de `ActivoConMovimientos` y antes de leer la ficha para la auditoría:

```ts
if (await repositorio.tieneCostosAnuladosOtroDia(activo.id)) throw new ActivoConCostosAnulados();
```

Detalles:

1. **Se compara con `>` y no con `<>`.** Un costo contó si se anuló después del día en que empezó a contar.
2. **Va después de `tieneMovimientos`.** Con un costo todavía vigente sigue saliendo `activo_con_movimientos`. Un costo de una mejora nunca llega
   aquí: la mejora ya impide eliminar, aunque esté anulada.
3. **La regla del día repite `costoSql` con `del_asiento`.** Se anota en su TSDoc, junto a la mención de la `0027`. Sacarla a un fragmento
   común queda para después de unir CT-ORI-d.
4. **Índice:** `costos_activo_estado_idx (activo_id, estado)`. `diaDeGuatemala` se importa de `excesos-contables.ts`.
5. **Vale en toda empresa**, con Contabilidad activa, apagada o sin iniciar. También para un bien de control (P-6).
6. `ActivosEnMemoria` gana un conjunto `conCostosAnulados`, como `conTraslados`.

**Los otros dos caminos (paso 5; P-5 = a).** Usan la misma consulta:

- **`EliminarSaldoInicial`,** después de `ActivoConMovimientos`: `SaldoInicialConCostosAnulados`, en `errores-de-saldo-inicial.ts`. Hereda de
  `ActivoConCostosAnulados` y solo cambia el texto, como `DivisionConRastroDelNuevo`. La salida es corregir el saldo, que se permite con costos
  anulados (probado).
- **`AnularDivision`,** sobre el activo nuevo (probado). `cargarYRevisar` ya está en el tope de complejidad, así que las dos revisiones pasan a un
  método:

```ts
/** El activo nuevo se borra con la división: no debe tener rastro propio ni un costo anulado en otra fecha. */
private async exigirSinRastro(nuevo: Activo): Promise<void> {
  const { consultasDeDivisiones, repositorio } = this.dependencias;
  const conRastro = await consultasDeDivisiones.tieneRastro(nuevo.id.valor);
  if (conRastro || (await repositorio.tieneCostosAnuladosOtroDia(nuevo.id))) throw new DivisionConRastroDelNuevo();
}
```

### P-4: la apertura no se cancela con un módulo apagado

**Puertos** (`puertos-de-apertura.ts`; `modulosApagados` se suma a `DependenciasDeApertura` y a `composicion/apertura.ts`):

```ts
/** Los módulos instalados que la cuenta no tiene activos. */
export interface ModulosApagados {
  /** Clave → nombre visible. Mientras dure la transacción no se puede apagar otro módulo de la cuenta. */
  de(operador: Operador): Promise<ReadonlyMap<string, string>>;
}
// En ConsultasDeApertura:
/** De esas claves, los módulos que tuvieron partida de apertura y ya no tienen ninguna vigente. Sin claves, `[]`. */
modulosConLaAperturaCancelada(claves: readonly string[]): Promise<string[]>;
// En RegistradaTarde:
/** El módulo que informa ese saldo en la apertura: el de la partida o, en una compra, su destino. */
moduloQueInforma: string;
```

**Adaptador y consultas** (probados):

```ts
// infraestructura/modulos-apagados-en-registro.ts (precedente: `modulos-para-encender.ts` de Ventas y cobros)
export class ModulosApagadosEnRegistro implements ModulosApagados {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async de({ cuentaId }: Operador): Promise<ReadonlyMap<string, string>> {
    await tomarCandadoCompartidoDeModulos(transaccionEnCurso(), cuentaId);
    const activos = await this.modulosActivos.activosPara(cuentaId);
    const apagados = obtenerRegistroModulos().listar().filter(({ clave }) => !activos.has(clave));
    return new Map(apagados.map(({ clave, nombre }) => [clave, nombre]));
  }
}

// ConsultasDeAperturaDrizzle.modulosConLaAperturaCancelada (sin claves devuelve `[]` sin consultar)
const filas = await transaccionEnCurso()
  .select({ modulo: partidas.origenModulo })
  .from(partidas)
  .where(
    and(
      eq(partidas.tipo, 'apertura'),
      inArray(partidas.origenModulo, [...claves]),
      isNotNull(partidas.origenDocumentoId),
    ),
  )
  .groupBy(partidas.origenModulo)
  .having(sql`bool_and(${partidas.estado} = 'anulada')`)
  .orderBy(asc(partidas.origenModulo));
return filas.flatMap(({ modulo }) => modulo ?? []);

// Columna nueva de `registradasTarde` (`registroDeEventos`, de `registro-de-eventos.tablas.js` del core)
const moduloQueInforma = sql<string>`coalesce(
  (select ${registroDeEventos.datos} ->> 'destino' from ${registroDeEventos}
    where ${registroDeEventos.id} = ${hechos.eventoId} and ${registroDeEventos.nombre} = 'libro-de-compras.documento_registrado'),
  split_part(${partidas.origenModulo}, '.', 1))`;
```

**La lógica**, en `aplicacion/casos-uso/apertura/modulos-apagados.ts`:

```ts
/** @throws AperturaDeModuloApagado si está apagado un módulo cuyo saldo está en la apertura: al armar otra vez no respondería. */
export async function exigirModulosActivos(
  { modulosApagados }: Pick<DependenciasDeApertura, 'modulosApagados'>,
  operador: Operador,
  { vigentes, tardias }: { vigentes: readonly Partida[]; tardias: readonly RegistradaTarde[] },
): Promise<void> {
  const claves = new Set([
    ...vigentes.map((partida) => partida.instantanea().origenModulo),
    ...tardias.map(({ moduloQueInforma }) => moduloQueInforma),
  ]);
  const apagados = await modulosApagados.de(operador);
  const nombres = [...apagados].filter(([clave]) => claves.has(clave)).map(([, nombre]) => nombre);
  if (nombres.length > 0) throw new AperturaDeModuloApagado(nombres);
}

/** Los módulos apagados cuya apertura se canceló: sus saldos no entrarán al armar otra vez. */
export async function aperturasQueNoSeArmaran(
  { modulosApagados, apertura }: Pick<DependenciasDeApertura, 'modulosApagados' | 'apertura'>,
  operador: Operador,
): Promise<Array<{ modulo: string; nombreDelModulo: string }>> {
  const apagados = await modulosApagados.de(operador);
  const claves = await apertura.modulosConLaAperturaCancelada([...apagados.keys()]);
  return claves.map((modulo) => ({ modulo, nombreDelModulo: apagados.get(modulo)! }));
}

// CancelarAperturas.ejecutar: se lee y se revisa todo antes de anular la primera
await hechos.bloquearContabilizacion();
const vigentes = await apertura.aperturasDeModulos();
const tardias = await apertura.registradasTarde(datos.inicio.fecha);
await exigirModulosActivos(this.dependencias, operador, { vigentes, tardias });
for (const partida of vigentes) await this.anular(operador, { partida, motivo: datos.motivo });
await this.anularTardias(operador, { tardias, motivo: datos.motivo }); // el bucle de hoy, sin la consulta
```

Detalles:

1. **Un solo lugar.** `CancelarAperturas` atiende la reapertura de la carga y el cambio de fecha o de caso. Cambiar los firmantes no cancela nada:
   sigue permitido con el módulo apagado.
2. **`AperturaDeModuloApagado`** va en `dominio/errores.ts` (`ReglaDeNegocioInfringida`), con `detalles: { modulos }`. Los nombres se unen con
   `new Intl.ListFormat('es')`, en el orden del registro.
3. **Solo `libro-de-compras.documento_registrado` trae destino** (comprobado). La consulta no mira otros eventos.
4. **Cierre de la carga (probado):** `RevisarCierreDeCarga` agrega al final un hallazgo por módulo, nivel `aviso`, sin montos. No bloquea ni pide
   motivo. Los textos entran a `revisionDeLaApertura` en un dato nuevo, `aperturasPerdidas`. El cierre ya guarda los hallazgos en la auditoría:
   queda constancia de lo que se avisó.
5. **Vista previa (probado):** solo si la apertura no está armada (`inicios.obtener()`, sin bloqueo), una entrada más en `modulos` con
   `saldoNeto: '0.00'`, `lineas: []`, `desglose: null` y el texto en `pendientes`. La pantalla ya muestra cada pendiente como alerta, con el nombre
   del módulo delante: el texto no lo repite. Los dos avisos salen de una sola función, `avisoDeAperturaCancelada(antesDe)`, en el mismo archivo.
6. **Volumen (probado):** con 240,000 partidas, la consulta de las canceladas usa `partidas_origen_idx` y tarda 1.8 ms.
7. **Con CT-ORI-d** la apertura de Activos fijos suma las compras por capitalizar. El rechazo la cubre sin cambios: mira el módulo de la partida.

### Mensajes

Los rechazos responden 422, salvo `inicio_invalido` (400). `carga_con_apertura_armada` va en `MENSAJES` de `errores-de-origen-protegido.ts`,
sin `DETAIL`; se actualiza el TSDoc de `PROTECCION_DEL_ORIGEN`. Los textos son los de «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisiones 1 y 4.

| Código | Mensaje |
|---|---|
| `carga_con_apertura_armada` | «La contabilidad ya armó su apertura con los saldos de esta carga inicial y el módulo Contabilidad está apagado, por eso la carga no se puede reabrir. Pida a soporte que active Contabilidad. Después reabra la carga, corrija los saldos y vuelva a cerrarla. Al terminar, el módulo se puede apagar de nuevo.» |
| `activo_con_costos_anulados` | «Este activo tuvo costos que se anularon en otra fecha, por eso no se puede eliminar: hay que conservar su historial. Puede dejarlo sin costo o registrarle el costo correcto.» |
| `activo_con_costos_anulados`, en Saldos iniciales | «Este activo tuvo costos que se anularon en otra fecha, por eso su saldo inicial no se puede eliminar: hay que conservar su historial. Corrija el saldo en vez de eliminarlo. Si el activo no debía cargarse, consulte al contador.» |
| `DivisionConRastroDelNuevo` (conserva su código) | «El activo nuevo ya tuvo una mejora, una baja, un traslado, un componente o una división propia, aunque estén anulados, o un costo anulado en otra fecha. Por eso la división ya no se puede anular. La división no cambió el costo total: solo lo repartió entre los dos activos. Si el reparto quedó mal, consulte al contador.» |
| `apertura_de_modulo_apagado`, un módulo | «La apertura de la contabilidad incluye saldos de {módulo}, que está apagado. Si continúa, esos saldos se perderían. Pida a soporte que lo active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, el módulo se puede apagar de nuevo.» |
| `apertura_de_modulo_apagado`, varios | «La apertura de la contabilidad incluye saldos de Bancos y Cuentas por pagar, que están apagados. Si continúa, esos saldos se perderían. Pida a soporte que los active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, esos módulos se pueden apagar de nuevo.» |
| `apertura_de_modulo_apagado`, hallazgo del cierre de la carga | «{Módulo}: el módulo está apagado y su apertura se canceló. No se volverá a armar y sus saldos no quedarán en la contabilidad. Si siguen vigentes, pida a soporte que lo active antes de cerrar la carga; si no, consulte al contador.» En la vista previa, «antes de armar la apertura» |
| `apertura_sin_armar`, hallazgo mensual | «La apertura de la contabilidad no está armada: los saldos iniciales de los módulos no están en la contabilidad. Se arma al cerrar la carga inicial o, si ya está cerrada, en «Inicio de la contabilidad», con «Armar las aperturas». Hágalo antes de cerrar el mes en que empieza la contabilidad.» |
| `inicio_invalido` (400) al cerrar la carga o armar, y aviso `inicio_distinto_de_la_carga` | El texto de cada caso, con las fechas dd/mm/aaaa, y al final: «Si no se puede porque ya hay partidas contabilizadas, devuelva a la carga inicial la fecha que tenía.» |

### Concurrencia

| Caso | Cómo se resuelve |
|---|---|
| Reabrir la carga mientras otro arma la apertura | Armar retiene la fila de la carga. La reapertura espera y, al confirmar, ve la apertura armada: se rechaza (probado con dos conexiones) |
| Armar mientras otro reabre | Espera la fila y encuentra la carga abierta: `carga_inicial_abierta` |
| Cancelar la apertura mientras otro apaga un módulo | Cancelar pide el candado compartido de los módulos: espera y ya lo ve apagado (probado). Al revés, apagar espera |
| Apagar un módulo entre la revisión del cierre y el armado | La revisión toma el mismo candado y lo retiene hasta confirmar |
| Activar un módulo en ese momento | `ActivarModulo` no toma candado: su apertura se arma aunque el aviso dijera que no. No hace daño |
| Eliminar un activo mientras otro anula su costo | Antes de confirmarse, el costo sigue vigente: `activo_con_movimientos`. Después, la regla nueva |
| Orden de candados | Contabilizar y después módulos. Apagar un módulo no toma el de contabilizar. Un cruce raro lo corta PostgreSQL con `40P01` («operación ocupada») |

### Con módulos apagados

| Módulo apagado | Qué pasa |
|---|---|
| Contabilidad, con la apertura armada | La carga no se reabre. Salida: activarla, reabrir, corregir y cerrar; después se puede apagar otra vez |
| Contabilidad, sin iniciar o con la apertura cancelada | La carga se reabre y se cierra como hoy (probado). Al activarla, la apertura se arma a mano y la revisión mensual avisa mientras falte |
| Un módulo con su apertura vigente | No se reabre la carga ni se cambia la fecha o el caso del inicio |
| Un módulo que se apagó con la carga ya reabierta | La carga se cierra. La revisión del cierre y la vista previa lo nombran |
| Contabilidad y otro módulo | Los rechazos salen de uno en uno: primero el de P-2 y, al activar Contabilidad, el de P-4 |
| Activos fijos | No se puede eliminar un activo: el módulo no atiende. P-3 no depende de ningún otro módulo |

Nada de esto nombra un rubro: los módulos salen del registro y de sus partidas.

### RLS, privilegios, permisos, Excel y auditoría

- **RLS:** ninguna política cambia. La función de la `0028` lee como dueño, con la empresa de la fila. Las consultas de P-3 y P-4 corren como
  `arrancar_app`, con la RLS de la empresa.
- **Privilegios:** `RESTRICCIONES_DE_PRIVILEGIOS` no cambia (no clasifica tablas de `contabilidad` ni de `empresas`). Ni `public` ni
  `arrancar_app` reciben `execute` (comprobado).
- **Permisos, configuración y Excel:** nada nuevo. Los tres bloqueos son fijos, según las decisiones 2 a 4.
- **Auditoría:** un rechazo deshace la transacción y no deja entrada. Lo permitido se audita como hoy (`reabrir`, `anular`, `corregir`, `eliminar`).

### Migración y datos existentes

- Una sola migración, de Contabilidad: `0028`. PL-8g ya usa ese número en su rama: si se une antes, esta se genera otra vez como `0029`, con un
  `when` mayor que el último del `_journal.json`. `CREATE TRIGGER` bloquea la escritura de `cargas_iniciales` un instante.
- No hay clientes. En la base de desarrollo no hay inicios, cargas cerradas, activos ni costos anulados (revisado el 2026-12-22): nada que corregir.
- El disparador no revisa lo anterior. Para una base con datos, estas consultas deben salir vacías (la sintaxis se comprobó):

```sql
-- Carga abierta con la apertura armada. Salida: activar Contabilidad, cerrar la carga y volver a reabrirla.
select i.empresa_id from contabilidad.inicios i join empresas.cargas_iniciales c using (empresa_id)
 where i.iniciada_en is not null and c.cerrada_en is null;
-- Aperturas que se perdieron con el módulo apagado. Salida: activar el módulo, reabrir la carga y cerrarla.
select p.empresa_id, p.origen_modulo from contabilidad.partidas p join contabilidad.inicios i using (empresa_id)
 where p.tipo = 'apertura' and p.origen_modulo is not null and i.iniciada_en is not null
 group by 1, 2 having bool_and(p.estado = 'anulada');
```

La segunda también muestra un módulo que ya no tenía saldos al rearmar: se revisa caso por caso.

### Pasos (un commit cada uno, `programador-backend`)

1. **Core:** el mensaje `carga_con_apertura_armada`, el TSDoc y su prueba en `errores-de-postgres.prueba.ts`.
2. **Contabilidad, P-2:** migración `0028` y pruebas 1 a 5.
3. **Contabilidad, al volver a activarla:** `apertura_sin_armar`, `inicio-segun-la-carga.ts` y pruebas 6 a 8.
4. **Activos fijos, P-3:** consulta, puerto, doble (`dobles-de-activos.ts`), error, `EliminarActivo` con su TSDoc y pruebas 9 a 13.
5. **Activos fijos, los otros dos caminos** (P-5 = a). Pruebas 14 y 15.
6. **Contabilidad, rechazo de P-4:** puerto, adaptador, `moduloQueInforma`, `CancelarAperturas`, dobles (`dobles-de-apertura.ts` y
   `escenario-de-apertura.soporte.ts`) y pruebas 16 a 20.
7. **Contabilidad, avisos de P-4:** `revision-de-apertura.ts` y su prueba, `RevisarCierreDeCarga`, `VistaPreviaDeAperturas` y pruebas 21 y 22.
8. **Documentos:** esta sección como hecha, §9.3 (errores nuevos), las filas CT-ORI-f, el pendiente 1 de «CT-ORI-c hecho»,
   `diseno-activos-fijos.md` (§6.3 «Eliminar» y §10.3), `docs/ARQUITECTURA.md` (donde habla de reabrir la carga) y la bitácora.

### Pruebas (con PostgreSQL y por la API)

En cada rechazo: el estado, el código, el mensaje completo, y que no cambiaron los datos, la auditoría ni los eventos.

**P-2** (sobre `escenario-de-apertura-api.ts`: Bancos y Cuentas por pagar)

1. Contabilidad apagada y apertura armada: rechazada. No cambian la carga, el inicio ni las partidas (probado).
2. Permitida sin contabilidad iniciada, con la apertura cancelada y con Contabilidad activa, que anula las aperturas (probado).
3. Salida completa: activar, reabrir, corregir el saldo a Q1,600.00, cerrar y apagar. El mayor de Bancos dice Q1,600.00, la cuadratura no da
   diferencias y reabrir vuelve a rechazarse.
4. Dos conexiones: una arma la apertura con `ArmarAperturasDelInicio` y retiene la transacción; se apaga Contabilidad; la otra reabre, se comprueba que
   **espera** y termina rechazada (probado). Se reutiliza la forma de `…-hechos-de-la-apertura-concurrencia`.
5. La función sin `execute` para `public` ni `arrancar_app` y con `security definer`; el disparador, diferible e inicialmente diferido (`pg_trigger`).
   Borrar la empresa con la apertura armada, Contabilidad apagada y un costo anulado en otra fecha: se borra todo.

**Al volver a activar Contabilidad**

6. Apagada con la carga ya reabierta: corregir, cerrar, reabrir y cerrar se permite. Al activarla, `iniciadaEn` es nula y la revisión mensual trae
   `apertura_sin_armar`. Después de armar, Bancos queda en Q1,600.00 y el aviso desaparece (probado).
7. Igual, cambiando la fecha de la carga: «Armar las aperturas» responde 400 `inicio_invalido`; al corregir el inicio se arma con la fecha nueva. Una vez con
   «desde la carga» y otra con «posterior» (probado).
8. Con Contabilidad activa e inicio «posterior», mover la carga a esa misma fecha (probado) y a una después: la revisión trae
   `inicio_distinto_de_la_carga`, el cierre se rechaza y la salida de la tabla funciona.

**P-3** (sobre `escenario-de-apertura-de-activos.ts`)

9. Capitalizado y anulado el mismo día: se elimina (204) (probado).
10. Anulado otro día: se rechaza con la apertura armada, con la carga reabierta (probado), sin contabilidad iniciada y con Contabilidad apagada.
11. Al rearmar con ese activo, construcciones en curso queda en cero y la cuadratura no da diferencias (probado).
12. Por origen: línea de compra, manual e Inventarios. Un bien de control se rechaza igual. Con una mejora anulada sigue `activo_con_movimientos`.
13. Se ajusta `inventarios-activos-fijos.api.prueba.ts` («no deja eliminar un activo con costo vigente de una salida…»): su salida es del 2 de febrero y se
    anula hoy, así que ahora se rechaza. Se agrega el caso con la salida de hoy (204).
14. (Paso 5) Obra cargada como saldo inicial con un costo anulado otro día: no se elimina el saldo, y corregirlo se permite (probado).
15. (Paso 5) División con un costo anulado otro día en el activo nuevo: no se anula, y la cuadratura no cambia (probado).

**P-4** (se apaga Cuentas por pagar: ningún módulo depende de él)

16. Reabrir la carga y cambiar la fecha y el caso del inicio: se rechaza y nombra el módulo; con dos apagados, los dos nombres (probado).
17. Con el módulo activo se permite y su apertura vuelve por el mismo monto. Cambiar solo los firmantes se permite con él apagado.
18. Un módulo que solo tiene un registro tardío se rechaza (probado con una nota de Bancos).
19. Una compra tardía nombra «Cuentas por pagar», aunque Libro de compras siga activo; con los dos activos se rearma por Q1,120.00 (probado).
20. Una transacción retiene el candado exclusivo de los módulos: cancelar espera (probado).
21. Se apaga con la carga ya reabierta: la revisión del cierre lo avisa sin su cifra, y la carga se cierra con esa huella (probado).
22. Se apagan los dos, él y Contabilidad, y se cierra la carga: al activar Contabilidad, la vista previa lo avisa. Después de armar ya no sale.

**Cuidado:**

- Máximo cinco altas de cuenta por archivo: la sexta sesión responde 401. Los archivos de pruebas de la apertura están casi en su tope de 250 líneas: los casos
  nuevos van en archivos propios.
- Para el costo «de otro día» hay que mover `costos.creado_en` con `comoPropietario`: lo pone la base, no el reloj simulado. En las pruebas con apertura se
  suma lo de «Cuidado con los datos «de antes»» de CT-ORI-c: el hecho se registra con el reloj del servidor simulado.
- En la prueba 15 se mueve también `divisiones.creado_en`, a un día anterior al del costo. Si no, anular el costo responde
  `costo_anterior_a_division`.
- Una compra solo es tardía si el inicio es posterior a la carga (carga el 1 de enero, inicio el 1 de julio, compra del 10 de mayo).

### Fuera de este paso

1. **Las fichas sin costo** (etiqueta y filtro, fuera del aviso de obras antiguas, y retirar el saldo de la que no debía cargarse): **AF-3e**.
2. **Un fragmento común** para el día en que contó un costo: después de unir CT-ORI-d.
3. **Límites de P-4** (la compra tardía con líneas de un módulo apagado y el módulo que solo tenía registros tardíos): **CT-ORI-i**.
4. **Un módulo que se apagó sin haber tenido apertura** no se avisa: sus saldos nunca estuvieron en la contabilidad.
5. **Aviso al apagar Contabilidad:** podría decir que la carga inicial ya no se podrá reabrir. Su texto es el de R-1.

### Por confirmar

Respondidas el 2026-12-22 en «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8»: **P-5 = a**, **P-6 = a**, **P-7 = a** y **P-8 aprobado, con textos corregidos**.
Lo que sigue es como se planteó.

- **P-5. ¿P-3 vale también al eliminar un saldo inicial y al anular una división?**
  - **a (recomendada):** sí, en el paso 5. Es el mismo descuadre (probado), y son los caminos que la pantalla sí ofrece.
  - **b:** no. La decisión 3 habla solo de `EliminarActivo` y nombra `EliminarSaldoInicial` como un camino que no se debía afectar.
  - **Costo de a:** queda un saldo inicial que solo se puede corregir, o una división que ya no se puede anular.
  - Sin respuesta, el paso 5 no se programa.
- **P-6. ¿P-3 vale también para un bien de control?**
  - **a (recomendada):** sí. Hoy su costo no lleva partida ni cuenta en el auxiliar, pero la respuesta de CT-ORI-d (en su rama, sin unir) crea CT-ORI-g:
    llevar una compra a bien de control y deshacerlo tendrán su partida, y la puente entrará en la cuadratura mensual. Desde entonces ese costo
    anulado también explica meses pasados. No agrega código.
  - **b:** no, hasta CT-ORI-g. El mensaje («su historial respalda la contabilidad») todavía no es exacto para un bien de control, y CT-ORI-c ya lo
    exceptúa. La consulta uniría `activos` con `tipo_de_registro = 'activo'`, y CT-ORI-g tendría que quitarlo.
  - **Costo de a:** poco. La pantalla no ofrece eliminar un activo.
  - Sin respuesta, se programa a.
- **P-7. ¿El rechazo de P-4 cuenta también lo registrado tarde?**
  - **a (recomendada):** sí, y en una compra se mira su destino. Es el criterio de la decisión 4: se bloquea donde el saldo se perdería sin aviso.
  - **b:** no, solo las partidas de apertura. La compra tardía desaparece del mayor sin aviso (probado).
  - Sin respuesta, se programa a.
- **P-8. Lo que se agregó sin que lo dijera la respuesta:** el aviso mensual `apertura_sin_armar`; el aviso de P-4 también en la vista previa; el rechazo por fecha
  al armar a mano y al cerrar con un inicio «posterior»; el código `apertura_de_modulo_apagado`; y los textos sin (R). Se recomienda aprobarlos. Sin
  respuesta, se programan.

## CT-ORI-f hecho (2026-12-22)

Programado en el servidor según «CT-ORI-f: diseño de datos», pasos 1 a 8, y «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8»
(más abajo). No lleva pantallas: los rechazos y los avisos ya se muestran con su mensaje.

- **Migración** `contabilidad/0028_ct_ori_f_carga_con_apertura` (`--custom`), con el SQL del diseño.
- **P-2:** código `carga_con_apertura_armada` de `AR011`.
- **Al volver a activar Contabilidad:** aviso mensual `apertura_sin_armar`; `inicio-segun-la-carga.ts`, que exigen el
  cierre de la carga y «Armar las aperturas».
- **P-3:** `tieneCostosAnuladosOtroDia` y `ActivoConCostosAnulados` en `EliminarActivo`.
- **P-5:** la misma consulta en `EliminarSaldoInicial` (`SaldoInicialConCostosAnulados`) y en `AnularDivision` sobre el
  activo nuevo. Las dos auditorías guardan los costos.
- **P-4:** `ModulosApagados`, `modulos-apagados.ts`, `AperturaDeModuloApagado`, `moduloQueInforma` y los dos avisos.
- **Pruebas por la API:** `contabilidad-carga-con-apertura-apagada`, `-concurrencia`, `contabilidad-carga-fecha-con-partidas`,
  `activos-fijos-eliminar-con-costos-anulados`, `activos-fijos-saldo-y-division-con-costos-anulados` (pruebas 14 y 15) y
  `contabilidad-apertura-de-modulo-apagado`.

Decisiones:

- **P-5 a P-8 están respondidas** y programadas como dice la respuesta; las fechas de los mensajes del inicio van
  dd/mm/aaaa (`fechaCorta`).
- En las pruebas, «anulado otro día» antes del inicio mueve `costos.anulado_en`; si el costo se anula hoy, construcciones
  en curso se comprueba al día de hoy. Los costos manuales «de diciembre» se registran con el reloj de la aplicación en
  diciembre, como las compras: mover solo `creado_en` deja el evento y el auxiliar en fechas distintas.
- La prueba 18 (módulo que solo tiene un registro tardío) es unitaria.
- De la prueba 12 quedó sin caso propio la línea de compra (la regla la trata igual que el costo manual).

**Pendiente:**

1. **AF-3e**, antes del primer cliente que use Activos fijos; **CT-ORI-i**, antes del primer cliente en producción;
   **CT-ORI-j**, antes del primer cliente con Inventarios, Activos fijos y Contabilidad. Están en la tabla de pasos.
2. El fragmento común del día en que contó un costo y el aviso al apagar Contabilidad («Fuera de este paso», 2 y 5).
3. `contador-guatemala` coteja con el texto oficial el Código de Comercio (arts. 373, 374, 378, 379, 381 y 382) y el
   Código Tributario (arts. 47 y 112 «A»); mientras tanto no se citan en pantalla.
4. Quien una después de PL-8g: la migración `0028` de Contabilidad se vuelve a generar detrás de la otra. **Hecho (2026-12-23):** CT-ORI-f quedó con la `0028` y PL-8g con la `0029`.

### Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8

El dueño puede revisar esta respuesta y cambiarla. No cambia ninguna decisión suya y nada se le escala. Lo que más conviene que revise es la decisión 5, porque agrega un bloqueo al imprimir el Diario y el Mayor en definitivo.

Cambia tres textos de la respuesta sobre CT-ORI-c (P-1 a P-4) y amplía su decisión 3; las dos cosas eran del representante. Sale de los tres dictámenes y de leer el diseño y el código. No se ejecutaron pruebas.

Aquí «la puente» es `puente_compras_de_activos`, y «anulado otro día» es anulado en un día distinto del que el costo empezó a contar en el auxiliar.

| Asunto | Decisión | Predeterminado | Configurable por empresa | Dónde |
|---|---|---|---|---|
| P-5. Eliminar un saldo inicial o anular una división, con un costo anulado otro día | **a**: se rechaza en los dos caminos | Bloqueado | Nada | CT-ORI-f, paso 5 |
| P-6. La misma regla en un bien de control | **a**: sí | Bloqueado | Nada | CT-ORI-f, ya programado |
| P-7. Lo registrado tarde cuenta para el rechazo por módulo apagado | **a**: sí; en una compra se mira su destino | Bloqueado | Nada | CT-ORI-f, ya programado |
| P-8. Avisos, rechazo por fecha, código y textos que agregó el diseño | **Aprobados, con textos corregidos** | Activos | Nada | CT-ORI-f |
| Activo que no debía cargarse y que ya no se puede eliminar | Se retira su saldo, con motivo; la ficha se conserva | Permitido con el permiso de eliminar | Nada | **AF-3e** (nuevo) |
| Imprimir en definitivo con la apertura sin armar | Se rechaza en los cuatro libros; la copia sí sale | Bloqueado | Nada | **CT-ORI-i** (nuevo) |
| Dos avisos que faltan cuando un módulo está apagado | Se agregan | Avisan | Nada | **CT-ORI-i** |
| Salida de Inventarios a una obra, anulada en otro mes | Se corrige: el auxiliar sigue al mayor | No aplica | Nada | **CT-ORI-j** (nuevo) |

**Qué falta para unir CT-ORI-f**, en este orden:

1. Traer `integracion-b` a la rama y corregir los dos hallazgos de código de la revisión: la prueba que vence el 31 de diciembre de 2026 y la importación de `diaDeGuatemala`.
2. Cambiar los textos de las decisiones 1 y 4, con sus pruebas.
3. Programar el paso 5 con sus ajustes y las pruebas 14 y 15 (decisión 1).
4. Anotar esta respuesta y las filas.

No espera a AF-3e, CT-ORI-g, CT-ORI-h, CT-ORI-i ni CT-ORI-j. Lo que el diseño pedía de `contador-guatemala` para P-5 a P-7 queda cumplido con su dictamen.

**Resumen de los dictámenes**

- **`contador-guatemala`: correcto con ajustes.** P-5, P-6 y P-7 = a; P-8, conforme en lo contable; nada configurable.
  - No encontró una norma que prohíba borrar un registro auxiliar. Es control interno, coherente con corregir explicando (Código de Comercio, art. 373) y con un balance veraz (art. 379).
  - Encontró que el borrado también cuenta dos veces el monto en la puente, y que la puente de apertura no lo muestra.
  - Pide los costos en la auditoría, una salida para la obra cargada por error, otros textos y que no se imprima en definitivo con la apertura sin armar.
  - Leyó las leyes en copias de consulta.
- **`arquitecto-de-datos`: P-5, P-6 y P-7 = a, sin migración ni configuración.**
  - Aprueba P-8, pero tres textos mandan a pedir el módulo al administrador de la cuenta y solo soporte lo activa.
  - Pide los costos en la auditoría y la puente en las pruebas 14 y 15.
  - Deja tres preguntas nuevas: P-9 (el activo que no debía cargarse), P-10 (la compra tardía con líneas de un módulo apagado) y P-11 (la salida a una obra anulada en otro mes).
- **`representante-del-usuario` (dictamen previo):** a en las tres; propuso AF-3e y CT-ORI-i. Aprobaba los textos de P-8 sin cambios; en eso, esta respuesta lo reemplaza.

**Diferencias entre los dictámenes**

| Punto | Propuestas | Queda |
|---|---|---|
| A quién se le pide activar un módulo | Arquitecto: a soporte. Los otros dos no objetaron «al administrador de su cuenta» | A soporte. Es quien puede activarlo, el dueño ya aprobó decirlo así (`diseno-ayuda.md` §1, 2026-12-15) y la respuesta de QA-R (`bancos.md`) lo extendió a CT-ORI |
| Cuándo se puede apagar otra vez ese módulo | Arquitecto: «al cerrar la carga» | «Cuando la apertura quede armada otra vez», porque el rechazo también sale al cambiar el inicio con la carga ya cerrada |
| Por qué no se elimina el activo | Contador: «hay que conservar su historial». Los otros dos: «su historial respalda la contabilidad» | La del contador: también es exacta sin Contabilidad y en un bien de control |
| El activo cargado por error | Contador: una acción «retirar el saldo», con motivo. Los otros dos: el mismo «Eliminar» | El mismo botón, con motivo |
| Avisos que faltan de P-7 | Dictamen previo: en CT-ORI-h. Arquitecto: ahí o en fila propia | En CT-ORI-i: es un paso chico y no espera a CT-ORI-g |
| Salida a una obra, anulada en otro mes | Arquitecto: que el costo no cuente en ningún corte, y falta resolver el mes ya cerrado | Se resuelve en la decisión 6 |

**1. P-5 = a. Tampoco se elimina un saldo inicial ni se anula una división si hubo un costo anulado otro día.** En CT-ORI-f, paso 5.

- **Por qué:** es el descuadre que P-3 ya corrige, en los dos caminos que la pantalla sí ofrece. Los especialistas coinciden, y el dueño prefiere no cambiar registros ya hechos ni meses cerrados.
- **Ejemplo del contador:** en abril se capitalizan Q300.00 de una compra en una obra cargada como saldo inicial. La contabilidad empieza el 1 de junio y el costo se anula en junio. Se reabre la carga, se elimina el saldo y se vuelve a cerrar. Por ese costo queda:

| Cuenta | Correcto | Si se borra |
|---|---|---|
| Construcciones en curso | 0.00 | −300.00 |
| La puente | 300.00 | 600.00 |

  Los dos errores se compensan, así que la puente de apertura no los muestra.

- **No cambia I-9 (a) del dueño** («una división se anula en mes abierto sin movimientos posteriores»): un costo registrado y anulado después de dividir es un movimiento posterior. La regla ya trata así las mejoras, las bajas y los traslados anulados.
- **Amplía la decisión 3 anterior.** Esa dejó fuera `EliminarSaldoInicial` para no tocar `tieneMovimientos`; la consulta sigue siendo propia.
- **Se programa como dice el diseño, con tres ajustes:**
  1. La auditoría de los dos casos guarda también los costos, como ya hace `EliminarActivo`. En la división, los del activo nuevo.
  2. Las pruebas 14 y 15 usan un costo de una compra y uno manual, y revisan construcciones en curso y la puente.
  3. La prueba 14 agrega lo que se sigue eliminando (el saldo sin otros costos y el que tuvo uno anulado el mismo día) y el rechazo con Contabilidad apagada y sin iniciar.
- **Costo aceptado:** quedan dos fichas cuando la división ya no se puede anular. Hasta AF-3e, el saldo de una obra cargada por error se puede corregir, pero no eliminar.
- **Textos** (`errores-de-activo.ts` y `errores-de-division.ts`; los códigos no cambian). La prueba que compara el primero es `activos-fijos-eliminar-con-costos-anulados`:

| Dónde | Texto |
|---|---|
| Eliminar un activo (reemplaza el de la decisión 3 anterior) | «Este activo tuvo costos que se anularon en otra fecha, por eso no se puede eliminar: hay que conservar su historial. Puede dejarlo sin costo o registrarle el costo correcto.» |
| Eliminar un saldo inicial, hasta AF-3e | «Este activo tuvo costos que se anularon en otra fecha, por eso su saldo inicial no se puede eliminar: hay que conservar su historial. Corrija el saldo en vez de eliminarlo. Si el activo no debía cargarse, consulte al contador.» |
| Anular una división | «El activo nuevo ya tuvo una mejora, una baja, un traslado, un componente o una división propia, aunque estén anulados, o un costo anulado en otra fecha. Por eso la división ya no se puede anular. La división no cambió el costo total: solo lo repartió entre los dos activos. Si el reparto quedó mal, consulte al contador.» |

*El activo que no debía cargarse (P-9 del arquitecto).* En AF-3e. Con P-5 = a no tiene salida: su costo no puede ser cero y una obra en construcción no se da de baja. Ponerla en uso para darla de baja registraría una pérdida que no ocurrió.

- En Saldos iniciales se usa el mismo «Eliminar», con su permiso de hoy, la carga abierta y sin cierres de depreciación. Si hubo un costo anulado otro día, la ventana lo explica, pide el motivo y el botón dice «Retirar el saldo».
- Quita el saldo, su costo y sus tramos, y conserva la ficha en construcción, sin costo y con su historial. Lo retirado no cuenta en ninguna fecha; si contara, la apertura lo volvería a recoger. La auditoría guarda el saldo, los costos y el motivo.
- La ficha deja de ser saldo inicial: no sale en esa lista ni impide cambiar la fecha de inicio. Según el arquitecto, no pide migración.
- **Corrige la decisión 3 anterior,** que decía que el activo sin costo no aparece como obra pendiente. Sí aparece: ni el aviso de obras antiguas ni «Obras en construcción» miran el costo (visto en el código). AF-3e saca de los dos a toda ficha en construcción sin costo vigente, y en la lista le pone la etiqueta «Sin costo» y un filtro. No se oculta sola, porque quien anuló un costo para corregirlo todavía necesita la ficha.
- Ventana: «Este activo tuvo costos que se anularon en otra fecha. Al retirar el saldo se quita su costo inicial, y la ficha se conserva en Activos, sin costo y con ese historial. Escriba el motivo.» Al terminar: «Se retiró el saldo inicial. La ficha sigue en Activos, en construcción y sin costo.»

**2. P-6 = a. El bien de control sigue la misma regla.** Ya programado.

- **Por qué:** CT-ORI-g, obligatorio antes del primer cliente, le dará partida. Exceptuarlo hoy obligaría a quitar la excepción después.
- **El costo es bajo:** la pantalla no ofrece eliminar un activo; la regla solo lo alcanza al anular su división. Ese bien nace en uso y se puede dar de baja.
- Si CT-ORI-g al final no le da partida, se revisa esta decisión.

**3. P-7 = a. Lo registrado tarde cuenta para el rechazo.** Ya programado.

- **Por qué:** es el criterio de la decisión 4 anterior: se bloquea donde el saldo se perdería sin aviso. Registrar tarde una factura anterior al inicio es normal, y sin esta regla una de Q1,120.00 desapareció del mayor (probado por el arquitecto).
- En una compra se mira el destino (Cuentas por pagar, Caja chica o Cuentas por liquidar), que es quien lleva la deuda. Una compra tardía ya reversada también bloquea, aunque sume cero: la salida es la misma.
- **Dos avisos que faltan, en CT-ORI-i.** Salen solo en la revisión del cierre de la carga y en la vista previa, así que no cansan:
  1. El módulo apagado que solo tenía registros tardíos también se nombra, con un texto propio: ese módulo no tuvo apertura.
  2. (P-10) La compra tardía con líneas de activo fijo o de inventario cuyo módulo está apagado, con el módulo y el monto. No se bloquea: una línea se puede marcar como activo fijo sin haber usado nunca ese módulo.

**4. P-8. Se aprueba lo agregado, con textos corregidos.** En CT-ORI-f.

- **`apertura_sin_armar` queda como aviso.** Si hay saldos, la revisión ya pide motivo por la diferencia con los auxiliares, y un mes cerrado se puede reabrir. Sigue CT-P13 del dueño (el cierre avisa y pide motivo).
- **El rechazo por fecha** es la regla que ya se exige al guardar el inicio; sin él, la apertura saldría con saldos de otro día. El aviso en la vista previa y el código `apertura_de_modulo_apagado` también quedan.
- **El módulo se pide a soporte,** que es quien lo activa. Van frases separadas para que no parezca que soporte corrige los saldos.
- **Las fechas se escriben dd/mm/aaaa** (ya existe `fechaCorta`, en `formato-de-impresion.ts`), también en los dos mensajes de `inicio_invalido` de `dependencias-de-inicio.ts`.
- **Falta una salida en los mensajes de fecha:** con partidas contabilizadas, la fecha del inicio no se cambia (`InicioConPartidas`). Se agrega aquí porque estos textos ya se editan.

| Código | Texto |
|---|---|
| `carga_con_apertura_armada` | «La contabilidad ya armó su apertura con los saldos de esta carga inicial y el módulo Contabilidad está apagado, por eso la carga no se puede reabrir. Pida a soporte que active Contabilidad. Después reabra la carga, corrija los saldos y vuelva a cerrarla. Al terminar, el módulo se puede apagar de nuevo.» |
| `apertura_de_modulo_apagado`, un módulo | «La apertura de la contabilidad incluye saldos de {módulo}, que está apagado. Si continúa, esos saldos se perderían. Pida a soporte que lo active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, el módulo se puede apagar de nuevo.» |
| `apertura_de_modulo_apagado`, varios | «La apertura de la contabilidad incluye saldos de Bancos y Cuentas por pagar, que están apagados. Si continúa, esos saldos se perderían. Pida a soporte que los active. Después vuelva a intentarlo. Cuando la apertura quede armada otra vez, esos módulos se pueden apagar de nuevo.» |
| `apertura_de_modulo_apagado`, aviso | «{Módulo}: el módulo está apagado y su apertura se canceló. No se volverá a armar y sus saldos no quedarán en la contabilidad. Si siguen vigentes, pida a soporte que lo active antes de cerrar la carga; si no, consulte al contador.» En la vista previa, «antes de armar la apertura» |
| `inicio_invalido` al cerrar la carga o armar, y aviso `inicio_distinto_de_la_carga` | El texto de hoy, con las fechas dd/mm/aaaa, y al final: «Si no se puede porque ya hay partidas contabilizadas, devuelva a la carga inicial la fecha que tenía.» |

- **Dónde están:** `errores-de-origen-protegido.ts`, `errores.ts` de Contabilidad, `revision-de-apertura.ts` e `inicio-segun-la-carga.ts`. Las pruebas que los comparan son `errores-de-postgres.prueba.ts`, `contabilidad-carga-con-apertura-apagada` y `contabilidad-apertura-de-modulo-apagado`.
- **Prueba nueva:** con partidas contabilizadas, cambiar la fecha del inicio se rechaza; al devolverle a la carga su fecha, se cierra y la apertura se arma.
- Los demás textos se aprueban como están. Los anteriores de CT-ORI («pida activarlo al administrador de su cuenta») siguen en QA-R2.

**5. Con la apertura sin armar no se imprime ningún libro en definitivo.** En CT-ORI-i.

- **Por qué:** hoy la impresión solo mira el saldo de la puente de apertura, que es cero si no se armó nada. El mes impreso queda definitivo y no vuelve a abrirse, ni al anular la impresión, así que la apertura ya no se podría armar. Un aviso no basta: el error no tiene arreglo y gasta hojas habilitadas.
- **No cambia P-4 = sí del dueño (2026-11-29),** que impide imprimir en definitivo Inventarios y Estados Financieros con la puente de apertura distinta de cero. Esta es otra condición. Vale también para el Diario y el Mayor, porque cualquiera de los cuatro puede dejar definitivo el primer mes.
- Hoy solo la impresión deja un mes definitivo. El cierre del ejercicio, cuando se programe, llevará la misma regla.
- **No estorba a una empresa sin saldos iniciales:** al cerrar su carga, la apertura queda armada aunque no cree partidas.
- Rechazo `apertura_sin_armar` (422): «La apertura de la contabilidad no está armada y, si imprime en definitivo, ya no se podrá armar. Si la carga inicial sigue abierta, ciérrela; si ya está cerrada, arme la apertura en «Inicio de la contabilidad». Si el mes en que empieza la contabilidad está cerrado, reábralo antes. La copia sí se imprime.»
- Leyenda de la copia: «La apertura de la contabilidad no está armada: a este libro le pueden faltar los saldos iniciales de los módulos.»

**6. Salida de Inventarios a una obra, anulada en otro mes (P-11 del arquitecto).** En CT-ORI-j.

- No viene de este paso ni es una elección de producto: es un error. El representante lo siguió en el código de `integracion-b`; falta reproducirlo con una prueba.
- **Qué pasa:** el aviso de la anulación lleva la fecha de la salida, no la del día en que se anuló. Ejemplo: una salida del 20 de abril se anula el 10 de junio.

| Abril en Contabilidad | Mayor | Auxiliar |
|---|---|---|
| Abierto | Se anula la partida: no hay costo en abril ni en mayo | Cuenta el costo hasta el 9 de junio |
| Cerrado, con mayo abierto | Se reversa el 1 de mayo: hay costo en abril, no en mayo | Cuenta el costo hasta el 9 de junio |

- **Qué debe quedar:** el auxiliar dice lo mismo que el mayor en cada fecha. Si la partida se anuló, el costo no cuenta en ningún corte. Si se reversó, cuenta hasta el día antes de la reversa. Quitarlo de todos los cortes, sin distinguir, cambiaría un mes ya cerrado.
- Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ahí se ve también la salida anterior al inicio de la contabilidad y si esos costos deben seguir impidiendo eliminar el activo.

**Predeterminado, configurable y fijo**

- **Predeterminado:** bloqueado al eliminar el activo o su saldo inicial, al anular la división, al cancelar la apertura y al imprimir en definitivo. Aviso en la revisión del mes, en el cierre de la carga y en la vista previa.
- **Configurable por empresa:** nada; ningún dictamen propone otra cosa. Quién puede hacer cada acción lo deciden los permisos de hoy.
- **Por qué queda fijo:** la ley no lo impone; es control interno. Pero no es una elección de negocio: no hay dos prácticas entre las que elegir, y apagarlo solo dejaría el mayor distinto de los auxiliares o cambiaría meses ya cerrados. Es el criterio de P-2, P-3 y P-4.
- Nada depende del rubro, del régimen de IVA o ISR ni de ser agente de retención. Las respuestas «CU-CT» y §9.3 de Cultivos no cambian.

**Filas nuevas, después de CT-ORI-h (también en `diseno-cultivos.md`)**

| **CT-ORI-i** | **Hecho (2026-12-23).** Con la apertura sin armar no se imprime ningún libro en definitivo (`apertura_sin_armar`, 422); la copia sí, con una leyenda. El cierre del ejercicio, cuando se programe, lleva la misma regla. La revisión del cierre de la carga y la vista previa nombran también al módulo apagado que solo tenía registros tardíos, y avisan, con el módulo y el monto, de la compra tardía con líneas de activo fijo o de inventario de un módulo apagado. Pruebas: los cuatro libros rechazados con la carga abierta, con la apertura cancelada y por falta de enlaces, sin gastar folios ni dejar meses definitivos; permitidos al armarla, también sin saldos que llevar; la copia con su leyenda; los dos avisos cuando salen y cuando no. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisiones 3 y 5 | backend | CT-ORI-f | — |

| **CT-ORI-j** | **Pendiente; antes del primer cliente con Inventarios, Activos fijos y Contabilidad.** Salida de Inventarios a una obra, anulada en otro mes: el auxiliar sigue contando el costo hasta el día antes de anularlo y el mayor ya no lo tiene. El auxiliar debe seguir al mayor: si la partida se anuló, el costo no cuenta en ningún corte; si se reversó porque el mes estaba cerrado, cuenta hasta el día antes de la reversa (`costoSql` y su copia en la `0027`, con una migración nueva). Pruebas: primero, una que reproduzca el descuadre; anulada dos meses después, con el mes de la salida abierto y cerrado en Contabilidad; la cuadratura de cada mes sin diferencias; salida anterior al inicio de la contabilidad, con la apertura rearmada y sin rearmar; eliminar el activo. Lo diseña `arquitecto-de-datos` y lo valida `contador-guatemala`. Ver la misma respuesta, decisión 6 | backend | CT-ORI-f | — |

**Fila nueva en `diseno-activos-fijos.md`, después de AF-3d**

| AF-3e | Fichas que quedan solo por su historial. «Eliminar» un saldo inicial, si hubo un costo anulado otro día, retira el saldo, su costo y sus tramos, con motivo, y conserva la ficha en construcción y sin costo. Las fichas en construcción sin costo vigente llevan la etiqueta «Sin costo» y un filtro en la lista, y no cuentan en el aviso de obras antiguas ni en «Obras en construcción». Lo diseña `arquitecto-de-datos`. Pruebas: sale de Saldos iniciales y de la apertura; al rearmar, construcciones en curso queda en cero, la puente en su monto y la cuadratura sin diferencias; igual si el saldo se había corregido a «en uso»; la ficha no impide cambiar la fecha de inicio; sin motivo se rechaza; la auditoría trae el saldo, los costos y el motivo; sin otros costos se borra todo, como hoy | backend + frontend chico | **Pendiente; antes del primer cliente que use Activos fijos.** Después de CT-ORI-f. Ver `diseno-contabilidad.md`, «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8», decisión 1 |

**Filas que cambian (en los dos diseños)**

- **CT-ORI-f:** se agrega «P-3 vale también al eliminar un saldo inicial y al anular una división (P-5), con los costos en la auditoría; los textos piden el módulo a soporte» y el enlace a esta respuesta.
- **CT-ORI-g:** se agrega «al entrar en la cuadratura mensual, la puente cuenta el bien de control por sus fechas (`creado_en` y `anulado_en`); la apertura lo sigue contando como esté al armar». A sus pruebas: «bien de control con un costo anulado en otro mes: no se elimina, y ni la puente ni el gasto de un mes pasado cambian».

**Otros textos por corregir**

- «CT-ORI-f: diseño de datos»: P-5 a P-8 pasan a respondidas, con enlace aquí; el paso 5 deja de ser condicional; la tabla «Mensajes» y su nota sobre los textos (R). En «Fuera de este paso», el punto 1 pasa a AF-3e y el 3, a CT-ORI-i.
- «CT-ORI-f hecho»: la lista de pasos (1 a 8), lo que dice de P-5 a P-8 y los pendientes 1 a 3.
- Respuesta sobre CT-ORI-c: los textos de las decisiones 2, 3 y 4 y, en la 3, el alcance y lo de la obra pendiente, con enlace aquí.
- `diseno-activos-fijos.md`: §6.3 («aún no lo revisan»), §6.11 («Anular»), §8 («Editar o eliminar un saldo inicial») y la tabla de auditoría.
- `docs/PLAN.md`: bitácora con esta respuesta y los tres pasos nuevos.
- `docs/DONDE-QUEDAMOS.md`: CT-ORI-i en lo obligatorio antes del primer cliente; AF-3e, antes del primero con Activos fijos; CT-ORI-j, antes del primero con Inventarios, Activos fijos y Contabilidad.

**Pendiente que no frena.** `contador-guatemala` coteja con el texto oficial el Código de Comercio (arts. 373, 374, 378, 379, 381 y 382) y el Código Tributario (arts. 47 y 112 "A"). Mientras tanto no se citan en pantalla.

**No se escala al dueño:** no hay gasto, nada es irreversible, no cambia una decisión suya y no hay desacuerdo legal entre los especialistas.

## CT-FI: diseño de datos (2026-12-23)

Reúne CT-FI-a, CT-FI-b y CT-FI-c en un solo paso de backend. Sale de «CU-9d: diseño de datos (2026-12-23)», punto 12 y «Pasos nuevos (P-5)», de `diseno-cultivos.md`. Se hizo leyendo el código y los diseños: no se corrieron pruebas ni consultas. Lo contable (P-1, P-2 y P-4 del final) lo valida `contador-guatemala` antes de programar. Corregido el mismo día con tres hallazgos de la revisión: la nota de crédito (A6), el cambio de marca de inventario (A5) y el cambio de solo el caso del inicio (A3).

Letras: **E**, fecha de inicio de la empresa (carga inicial); **F**, fecha de inicio de la contabilidad. «Desde la carga» exige F = E; «posterior», F después de E. Rutas desde `servidor/src/modulos/`; `C/` es `contabilidad/` y `C/casos/`, `contabilidad/aplicacion/casos-uso/`.

### En breve

1. **CT-FI-a.** La partida de una compra lleva la mayor entre su emisión y la E vigente, no la `fechaDeEfecto` que guardó el evento.
2. Para que eso alcance hacen falta cinco piezas más; sin ellas la deuda seguiría perdida o quedaría dos veces, o el gasto y la puente quedarían mal:
   - al cambiar F, o solo el caso del inicio, se vuelven a evaluar los hechos que quedaron fuera (A3);
   - mientras E y F no concuerden, Contabilidad espera (A2);
   - Cuentas por pagar, Caja chica y Cuentas por liquidar responden bien a la apertura cuando su corte es anterior a E (A4);
   - el cambio de marca de inventario lleva la misma regla de fecha que su compra (A5);
   - una nota de crédito compara la fecha en que se contabilizó su factura, no su emisión, si la factura está en el libro (A6).
3. **CT-FI-b.** Contabilidad revisa el cambio de E antes que los demás módulos y lo rechaza con la salida.
4. **CT-FI-c.** No se cancela la apertura si hay algún mes no abierto desde el mes de F, aunque el de la apertura esté abierto.
5. Un campo opcional nuevo en un evento de Libro de compras (A6). **Sin migración**, tablas, columnas, índices, RLS, privilegios, permisos, configuración, Excel ni pantallas nuevas.

### Lo encontrado en el código

1. `C/dominio/hechos/reglas/libro-de-compras-registrado.ts` usa `datos.fechaDeEfecto`, la foto del día del registro. Las versiones 2 y 3 del evento traen también `fechaEmision`: no hace falta otra versión.
2. Un hecho `anterior_al_inicio` o `sin_partida` **no se vuelve a evaluar nunca**: `ProcesadorDeEvento` solo repite los que no tienen hecho, `pendiente` y `con_error`. La salida que da CT-FI-b («posterior», luego «desde la carga», luego mover) dejaría la compra fuera otra vez, aun con la regla nueva.
3. Entre el cambio de E y el de F, un evento puede contabilizarse con las dos fechas cruzadas. Esa partida impide mover F, y si se devuelve E, queda con una fecha que ya no es la de su auxiliar.
4. Las filas dicen que hoy la carga «cierra sin aviso» con el inicio «posterior» alcanzado. Desde CT-ORI-f ya no: `exigirInicioSegunLaCarga` lo rechaza **al cerrar**. CT-FI-b lo adelanta al momento de cambiar la fecha.
5. **Con corte anterior a E**, que solo pasa en la apertura «desde la carga», tres módulos no concuerdan con la partida de la compra. Es un defecto de hoy para toda compra emitida antes de E, y CT-FI-a lo haría más frecuente:
   - Cuentas por pagar deja fuera el documento sin efecto **junto con sus pagos**, y Bancos sí resta el pago.
   - Caja chica y Cuentas por liquidar cuentan los documentos por su emisión, sin mirar E: uno sin asignar sale en la apertura y otra vez en su partida.
6. Al cancelar la apertura solo se revisa que esté abierto **su** mes (`CancelarAperturas.anular`).
7. `libro-de-compras-marca.ts` fecha el cambio de marca el día en que se hizo (`datos.fecha`). Inventarios deja mover E aunque haya descartes, porque solo mira cierres, movimientos y saldos iniciales. Su auxiliar (`pendienteEnElPuente`) sí queda bien: deja fuera la compra hasta E y desde ahí aplica todos los cambios hechos hasta el corte.
8. `esDeEjercicioCerrado` compara con F la emisión real de la factura que corrige una nota. Con A1, una factura del libro emitida antes de E tiene partida en E, y la nota no la reconoce como propia.
9. `GuardarInicio` deja cambiar **solo el caso** aunque haya partidas; `InicioConPartidas` solo mira la fecha.

### CT-FI-a: reglas

**A1. Fecha de efecto.** `fechaDelHecho` = la mayor de `fechaEmision` y E; sin E, la emisión. Es E, **no** F: con un inicio «posterior», la compra emitida antes de F sigue siendo anterior y la recoge la apertura. Vale para todos los tipos de documento y destinos. De los demás eventos solo cambia de fecha el cambio de marca de inventario (A5). El campo `documentoAfectado.fechaDeEfecto` sigue trayendo la emisión real; lo que cambia es con qué se compara (A6).

**A2. Contabilidad espera mientras E y F no concuerden** (`inicioDesfasadoDeLaCarga`; sin E, no hay desfase).
- `ProcesarEventos`: no hace nada, igual que sin contabilidad iniciada. Los eventos quedan en el registro y se ven en «Hechos sin partida». La operación del otro módulo no se frena.
- `ReprocesarHechos`, y con él la revisión del mes: rechaza con el `inicio_invalido` que ya existe (`exigirInicioSegunLaCarga`), que dice qué corregir.
- Vale también con partidas, para las empresas que hayan quedado desfasadas con el módulo apagado. Una anulación recibida en la espera no veta; al reprocesar se anula o, con el mes cerrado, se reversa: es la regla de hoy del reproceso.

**A3. Al cambiar la fecha o el caso del inicio se evalúa todo de nuevo.** Los hechos `anterior_al_inicio` y `sin_partida` vuelven a `pendiente`, menos los resueltos a mano. Es la misma condición que ya usa `cambiaLaFecha`; se renombra `cambiaElInicio`.
- **Se exige que no haya partidas en los dos casos**, no solo al cambiar la fecha: `InicioConPartidas`, texto 6. Así es seguro reabrir: es empezar de nuevo, en el orden de llegada.
- **Por qué también con solo el caso.** «Desde la carga» exige F = E y «posterior», F después de E: con la misma F, el caso solo puede cambiar si antes se movió E. Es, entonces, el mismo cambio de fecha visto desde el otro lado, y reabrir con partidas sí daña (caso 21). En el uso normal esta exigencia no estorba.
- **La salida con partidas** es devolver a E la fecha que tenía. CT-FI-b la acepta con partidas (fila 2 de su tabla).
- Van los dos estados juntos: la anulación de una compra anterior al inicio pudo quedar `sin_partida`, y si solo volviera la compra, tendría partida viva un documento anulado.
- `contabilizado`, `con_error` y `pendiente` no se tocan. Los que sigan siendo anteriores vuelven a `anterior_al_inicio` al reprocesar.
- No se reprocesa solo: lo hace «Reprocesar» o la revisión del mes, como al iniciar la contabilidad.
- El cambio de solo el caso deja también la auditoría `corregir` en `contabilidad.inicio`: ahora cambia qué se contabiliza.
- Cambiar firmantes, máscara o plantilla no reabre nada ni exige que no haya partidas.

**A4. Saldos con corte anterior a E.** Regla común: la apertura no lleva la deuda de la compra (la pone su partida, con fecha E), pero sí **lo que ya se le rebajó** hasta el corte. Con corte igual o posterior a E, o sin E, nada cambia.

| Módulo | Respuesta con corte < E |
|---|---|
| Cuentas por pagar (`proveedores`) | El documento del libro emitido hasta el corte y con efecto posterior entra con `neto` y `base` en **cero**; sus pagos, notas, ajustes y reintegros hasta el corte cuentan como siempre |
| Caja chica (`documentos_por_asignar`) | Los documentos sin asignar, cero. Los asignados a un fondo con `fecha` hasta el corte y vigentes al corte, con el signo **contrario** al de hoy: la factura `+monto`, la nota de crédito `−monto`. Repuestos o no |
| Cuentas por liquidar (`documentos_por_asignar`) | Lo mismo, con los asignados a un anticipo |

Los reportes de los tres módulos no cambian: es solo la respuesta a Contabilidad.

**A5. Cambio de marca de inventario.** `fechaDelHecho` = la mayor de `datos.fecha` y E; sin E, `datos.fecha`. Es la misma función de A1, en los dos sentidos (descartar y devolver), en facturas y en notas, y también en la salida `sin_partida`.
- **Es E y no F**, como la compra a la que acompaña: con un inicio «posterior», los dos quedan antes de F y los recoge la apertura.
- **La puente cuadra con su auxiliar en cualquier corte.** Antes de E, el auxiliar deja fuera la compra. Desde E, un cambio cuenta en el auxiliar si su día es igual o anterior al corte, que equivale a que la mayor entre su día y E lo sea. Inventarios no cambia.
- **El orden se conserva:** la compra y sus cambios caen el mismo día E y se reprocesan en el orden de llegada; `cambioPrevio` busca por orden de llegada, no por fecha. La regla del origen (A/B/C) no cambia.
- **Inventarios sigue dejando mover E** con descartes hechos. Rechazarlo obligaría a deshacerlos sin necesidad.
- **La puente de activos fijos no lo necesita.** Activos fijos rechaza mover E si un activo quedaría con adquisición anterior, y su respuesta a la apertura ya resta lo capitalizado antes del corte aunque la factura entre después.

**A6. Con qué fecha se compara la factura que corrige una nota.** Vale para `documento_registrado` y para `marca_de_inventario_cambiada`:

| Factura que corrige | Fecha con que se compara |
|---|---|
| Está en el libro (`documentoId` no nulo) | La mayor entre su emisión y E: la de su partida (A1) |
| Del sistema anterior (`documentoId` nulo) | Su emisión real, como pide E-2 |

- Con esa fecha se hacen **las dos** revisiones de `esDeEjercicioCerrado`: si su ejercicio cerró y si es anterior a F. Si alguna se cumple, las líneas de gasto van a otros ingresos; si no, rebajan el gasto. El ejercicio que importa es aquel en que se cargó el gasto (P-4).
- Con F posterior a E, se compara el **año** y no el día: una factura del libro emitida antes de F, en el mismo año, no es de un ejercicio cerrado y su nota **rebaja el gasto**, aunque lo haya recogido la apertura. Empezar a mitad de año no cierra el ejercicio (`contador-guatemala`, 2026-12-23).
- Lo mismo al sacar de la puente de Activos fijos una nota (descartarla como gasto o llevarla a bien de control): el año de la factura es el de su fecha de efecto, no el de su emisión.
- Las líneas de un puente y el IVA no dependen de esto. No cambia nada para las notas de débito.
- Hacia el puente, la marca de una nota no usa esta fecha: `segunElOrigen` ya mira qué cuenta abonó de verdad. Solo la usa al salir del puente.

**Cómo llega el dato al evento de la marca.** Hoy solo trae `emisionDeLaFacturaAfectada`. `MarcasDeInventarioDrizzle` ya lee `documentoAfectadoId`: se lleva al evento.

| Opción | Veredicto |
|---|---|
| **Campo opcional `documentoAfectadoId?: string \| null`, sin subir la versión** | **Elegida.** Mismo nombre y sentido que en `DocumentoParaDestino`; así se agregó `emisionDeLaFacturaAfectada`. La regla decide sin consultar la base |
| Versión 2 del evento | La regla tendría que aceptar las dos y tratar la 1 igual que hoy: el mismo resultado, con más código |
| Que Libro de compras mande la fecha ya calculada con E | Sería otra foto que envejece al mover E: el defecto que CT-FI-a quita |
| Que Contabilidad busque el evento de la nota | Las reglas no consultan la base |

**Eventos ya guardados.** `documento_registrado` 2 y 3 ya traen `documentoAfectado.documentoId`: no les falta nada. Un evento de marca sin el campo (`undefined`) se trata como hoy, con la emisión real. No se reescribe: el registro de eventos solo se agrega. Solo quedaría distinto si es una nota sacada del puente, sobre una factura del libro emitida antes de E, y su hecho no se ha contabilizado. Su salida: en Inventarios, devolver la línea a la bandeja y descartarla otra vez; la devolución toma de otros ingresos lo que el primer descarte abonó, y el descarte nuevo ya trae el campo. No hay clientes, y en la base de desarrollo no hay ningún evento de estos dos tipos (consulta del 2026-12-23).

#### Archivos de CT-FI-a

| Archivo | Cambio |
|---|---|
| `C/dominio/hechos/reglas/fecha-de-efecto-de-la-compra.ts` (nuevo) | `fechaDeEfectoDeLaCompra(fecha: string, inicioDeLaEmpresa: string \| null): string`, la mayor de las dos. `interface FacturaAfectada { documentoId?: string \| null; fechaEmision: string }` y `fechaDeLaFacturaAfectada(factura: FacturaAfectada, inicioDeLaEmpresa: string \| null): string`: con `documentoId`, la mayor; nulo o ausente, la emisión |
| `C/dominio/hechos/plan-de-hecho.ts` | `ContextoDeReglas.inicioDeLaEmpresa: string \| null` |
| `C/dominio/hechos/reglas/libro-de-compras-registrado.ts` | `fechaDelHecho: fechaDeEfectoDeLaCompra(datos.fechaEmision, contexto.inicioDeLaEmpresa)`. En la nota pasa a `esDeEjercicioCerrado` la factura: `documentoAfectado && { documentoId: documentoAfectado.documentoId, fechaEmision: documentoAfectado.fechaDeEfecto }` |
| `C/dominio/hechos/reglas/libro-de-compras-lineas.ts` | `esDeEjercicioCerrado(factura: FacturaAfectada \| null \| undefined, contexto): boolean`: sin factura, `false`; si no, sus dos revisiones con `fechaDeLaFacturaAfectada(factura, contexto.inicioDeLaEmpresa)`. Recibe la factura y no una fecha, para que nadie se salte la regla |
| `C/dominio/hechos/reglas/libro-de-compras-marca.ts` | En `planear`, una sola `fechaDelHecho: fechaDeEfectoDeLaCompra(datos.fecha, contexto.inicioDeLaEmpresa)` para la partida y para `sin_partida`. `cuentaDelGasto` pasa `{ documentoId: datos.documentoAfectadoId, fechaEmision: datos.emisionDeLaFacturaAfectada }`, o `null` sin emisión |
| `core/contratos/libro-de-compras-inventario.contratos.ts` | `DatosDeCambioDeMarca.documentoAfectadoId?: string \| null`: «en una nota, la factura del libro que corrige; nulo si es del sistema anterior; ausente en los eventos de antes de CT-FI». TSDoc de `fecha`: Contabilidad la sube a la fecha de inicio de la empresa |
| `libro-de-compras/dominio/marca-de-inventario.ts` | `LineaParaMarcar.documentoAfectadoId?: string \| null` |
| `libro-de-compras/infraestructura/persistencia/marcas-de-inventario.drizzle.ts` | `comoLineaParaMarcar` lo pone: en una nota de crédito, `documento.documentoAfectadoId`; en lo demás, `null`. La consulta ya lo trae |
| `libro-de-compras/aplicacion/casos-uso/documentos/cambiar-marca-de-inventario.ts` | `publicar` lo pasa al evento (`documentoAfectadoId = null` si falta). Cuidar el límite de 25 líneas: si no cabe, armar los datos en una función aparte |
| `C/casos/hechos/dependencias-de-hechos.ts`, `C/composicion/hechos.ts` | `cargaInicial: CargaInicial`; se inyecta `new CargaInicialEnMediador()` |
| `C/casos/hechos/contexto-de-reglas.ts` | `cargarContextoDeReglas(dependencias, operador, carga)`. Pone `inicioDeLaEmpresa: carga.fechaDeInicio`. Devuelve `{ inicio, contexto }`, o `null` si no hay inicio: quien llama mira el desfase con ese `inicio` |
| `C/casos/hechos/procesar-eventos.ts` | Tras ver que algún evento tiene regla: lee la carga, **después** toma el candado y carga el contexto; si no hay inicio o hay desfase, termina |
| `C/casos/hechos/reprocesar-hechos.ts` | Lee la carga, toma el candado, carga el contexto; con desfase, `exigirInicioSegunLaCarga` |
| `C/aplicacion/puertos/puertos-de-hechos.ts`, `C/infraestructura/persistencia/repositorio-de-hechos.drizzle.ts` | `RepositorioDeHechos.reabrirLosSinPartida(): Promise<void>`: `update … set estado = 'pendiente', error_codigo = null, error_detalle = null, aviso_codigo = null where estado in ('anterior_al_inicio', 'sin_partida') and coalesce(error_detalle, '') not like 'Resuelto a mano: %'`. RLS limita a la empresa |
| `C/dominio/hechos/estado-de-hecho.ts`, `C/casos/hechos/resolver-hecho.ts` | Constante `RESUELTO_A_MANO = 'Resuelto a mano: '`, que usan `ResolverHecho` y el repositorio |
| `C/casos/inicio/guardar-inicio.ts`, `dependencias-de-inicio.ts`, `C/composicion/inicio.ts` | Dependencia `hechos: Pick<RepositorioDeHechos, 'reabrirLosSinPartida'>`. `cambiaLaFecha` pasa a `cambiaElInicio` (fecha o caso). En `ejecutar`: con inicio guardado y `cambiaElInicio`, `exigirSinPartidas()` y después la validación contra la carga. En `cambiar`, si cambió (`carga` no es nula): cancelar la apertura armada, `repositorio.guardar(inicio)`, `reabrirLosSinPartida()` y, por último, `armarSiSePuede`. La auditoría `corregir` va con la misma condición, en un método privado para no pasar de 25 líneas. Actualizar el TSDoc de `@throws InicioConPartidas` |
| `C/dominio/errores.ts` | `InicioConPartidas`: mismo código `inicio_con_partidas`, texto 6 |
| `core/contratos/libro-de-compras.contratos.ts` | Solo TSDoc: `fechaDeEfecto` es la foto del registro; Contabilidad usa la emisión y la E vigente |
| `cuentas-por-pagar/infraestructura/persistencia/saldos-al-corte.sql.ts` | `ParametrosDeCorte.conLosSinEfecto?: boolean`. Con él, `documentosAlCorte` quita la condición de fecha de efecto y pone `neto` y `base` en 0 cuando la fecha de efecto pasa del corte |
| `cuentas-por-pagar/infraestructura/persistencia/saldos-para-contabilidad.drizzle.ts` | `saldosAlCorte({ ...corte, conLosSinEfecto: true })` |
| `caja-chica/` y `cuentas-por-liquidar/`: `aplicacion/puertos/consultas-para-contabilidad.ts`, `infraestructura/persistencia/saldos-para-contabilidad.drizzle.ts`, `aplicacion/casos-uso/contabilidad/responder-a-contabilidad.ts`, `composicion/contabilidad.ts` | Puerto `CargaInicial` y `CargaInicialEnMediador` propios (copiar los de Bancos). Consulta nueva `documentosYaAsignados(corte)` con la misma forma que `documentosSinAsignar` y `atrasados` en cero. El respondedor lee E: si `corte < E`, usa la nueva, con la etiqueta «Documentos asignados antes del inicio de la empresa (n)»; si no, la de hoy |

### CT-FI-b: reglas

Contabilidad escucha `empresas.fecha_de_inicio_por_cambiar`, dentro de la transacción de Empresas y con la empresa del aviso. En este orden:

| # | Situación (N: fecha nueva de la empresa) | Resultado |
|---|---|---|
| 1 | Sin contabilidad iniciada | Acepta |
| 2 | N concuerda con F: «desde la carga» con N = F, o «posterior» con N antes de F | Acepta, **también con partidas**. Es la salida para volver a la fecha de antes |
| 3 | No concuerda, «desde la carga», sin partidas | Acepta. Después se mueve F; hasta entonces, A2 |
| 4 | No concuerda, «desde la carga», con partidas | Rechaza, texto 1 |
| 5 | «Posterior», N igual o después de F, con partidas | Rechaza, texto 2 |
| 6 | «Posterior», N igual o después de F, sin partidas | Rechaza, texto 3 |

«Con partidas» es `hayPartidasContabilizadas()`: no cuenta las aperturas de los módulos ni las anuladas; sí las reversadas y las escritas a mano.

**F no sigue sola a E.** Moverla cambia un dato contable que tiene su propio permiso y su auditoría, y el representante ya describió ese cambio a mano (P-3).

**Orden de los avisos.** Hoy responden en el orden de `indice.ts`, y Contabilidad va después de Inventarios.

| Opción | Veredicto |
|---|---|
| **`Mediador.escucharPrimero(modulo, aviso, manejador)`** | **Elegida.** Se pone delante de los registrados con `escuchar`; entre varios, por orden de registro. No cambia ningún otro aviso |
| Mover Contabilidad en `indice.ts` | Cambia el orden de todos los avisos, preguntas y migraciones |
| Cuarto parámetro en `escuchar` | Pasa del máximo de 3 |
| Juntar todos los rechazos en una respuesta | Mejor para el usuario, pero cambia el contrato de todos los avisos; fuera de este paso |

#### Archivos de CT-FI-b

| Archivo | Cambio |
|---|---|
| `core/mediador/aplicacion/mediador.ts` | `escucharPrimero`. Cada escucha guarda `primero: boolean`; se inserta tras la última con `primero`. `retirarManejadoresDe` no cambia |
| `C/casos/inicio/validar-fecha-de-inicio-en-contabilidad.ts` (nuevo) | Clase `ValidarFechaDeInicioEnContabilidad` con `{ unidadDeTrabajo, inicios }`; `ejecutar(operador, aviso)`. Abre `unidadDeTrabajo.ejecutar({ ...operador, empresaId: aviso.empresaId }, …)`, lee `inicios.obtener('exclusivo')` (toma el candado) y aplica la tabla. Modelo: `bancos/…/validar-fecha-de-inicio-en-bancos.ts` |
| `C/casos/inicio/textos-de-fecha-de-inicio.ts` (nuevo) | Los tres textos, con `fechaCorta` |
| `C/dominio/errores-de-inicio.ts` (nuevo) | `FechaDeInicioConContabilidadEmpezada` (`ReglaDeNegocioInfringida`, 422): recibe el texto y `detalles: { inicioContable, caso, fechaDeInicio, conPartidas }` |
| `C/composicion/fecha-de-inicio.ts` | `mediador.escucharPrimero('contabilidad', 'empresas.fecha_de_inicio_por_cambiar', …)`, junto a la respuesta que ya tiene |

### CT-FI-c: reglas

En `CancelarAperturas.ejecutar`, tras el candado y **antes** de leer o anular nada: se toman de `periodos.listar()` los no abiertos (`cerrado` o `definitivo`) cuyo ejercicio y mes sean iguales o posteriores al mes de `inicio.fecha`. Si hay alguno, se rechaza.

- **Alguno es definitivo:** texto 5, con el más antiguo de ellos. No tiene salida reabriendo, y así nadie reabre los demás en vano.
- **Todos cerrados:** texto 4, con **el último**, que es el primero que se puede reabrir (`ReabrirPeriodo` va del último hacia atrás). Si hay varios, dice cuántos.
- El mes 13 cuenta después de diciembre y se nombra «cierre del ejercicio de 2026».
- Los meses anteriores al de F no cuentan.
- Se usa `listar()` y no `ultimoNoAbierto()`, que solo da el último y no su estado: no permite distinguir los dos textos.
- Cubre reabrir la carga y cambiar la fecha o el caso de F. Sin apertura armada no se cancela nada y no aplica.
- El `exigirAbierto()` de `anular` se queda como defensa.

#### Archivos de CT-FI-c

| Archivo | Cambio |
|---|---|
| `C/casos/apertura/dependencias-de-apertura.ts`, `C/composicion/apertura.ts` | `periodosDelCierre: Pick<PeriodosDelCierre, 'listar'>`; se inyecta `new PeriodosDelCierreDrizzle()` |
| `C/casos/apertura/exigir-meses-abiertos.ts` (nuevo) | `exigirMesesAbiertosDesde(periodos, fechaDeInicio)`: `periodos` es ese puerto; arma los textos con `nombreDelMes` |
| `C/casos/apertura/cancelar-aperturas.ts` | La llama tras `bloquearContabilizacion()`. TSDoc de `@throws`, también en `cancelar-al-reabrir-la-carga.ts` |
| `C/dominio/errores-de-inicio.ts` | `MesesCerradosDesdeLaApertura` (422), con el texto y `detalles: { ejercicio, mes, estado, cantidad }` |

### Mensajes

| # | Código | Texto |
|---|---|---|
| 1 | `fecha_de_inicio_con_contabilidad_empezada` | «No se puede cambiar la fecha de inicio al 01/02/2027: la contabilidad empieza el 01/01/2027 y ya tiene partidas contabilizadas. No anule nada en los demás módulos: hable primero con su contador. Deje la fecha en el 01/01/2027.» |
| 2 | el mismo | «No se puede cambiar la fecha de inicio al 01/03/2027: la contabilidad empieza el 01/02/2027 y ya tiene partidas contabilizadas. No anule nada en los demás módulos: hable primero con su contador. Puede elegir una fecha anterior al 01/02/2027.» |
| 3 | el mismo | «No se puede cambiar la fecha de inicio al 01/03/2027: la contabilidad empieza el 01/02/2027 y debe ser después de la fecha de la empresa. Elija una fecha anterior al 01/02/2027. O pida a su contador que en «Inicio de la contabilidad» elija «Desde el inicio de la empresa en Arrancar»; después cambie esta fecha y, por último, ponga la misma en «Inicio de la contabilidad». Entre un paso y otro no vuelva a procesar los hechos: no use «Regenerar» ni revise un mes en «Cierre de mes».» |
| 4 | `meses_cerrados_desde_la_apertura` | Uno: «No se puede quitar la apertura de la contabilidad: enero de 2027 está cerrado y sus saldos la incluyen. Reábralo en «Cierre de mes» y vuelva a intentarlo.» Varios: «No se puede quitar la apertura de la contabilidad: hay 2 meses cerrados desde que empieza y sus saldos la incluyen. Reábralos en «Cierre de mes», del último al primero, empezando por enero de 2027, y vuelva a intentarlo.» |
| 5 | el mismo | «No se puede quitar la apertura de la contabilidad: diciembre de 2026 ya es definitivo porque se imprimió en un libro, y no se puede reabrir. Hable con su contador.» |
| 6 | `inicio_con_partidas` (ya existe; cambia el texto) | «Ya hay partidas contabilizadas: en «Inicio de la contabilidad» ya no se cambian la fecha ni «La contabilidad empieza». Si cambió la fecha de inicio de la empresa, devuélvale en la carga inicial la que tenía.» |

El texto 1 dice «Deje la fecha en el {F}» y no la de hoy de la empresa: si venían desfasadas, la que concuerda es F. Con «13» el texto 4 dice «el cierre del ejercicio de 2026 ya está hecho», para no repetir «cierre… cerrado». Los mensajes salen en las ventanas de hoy; no hay cambios de cliente.

### Concurrencia

- **Orden de candados: carga → candado de contabilizar.** Es el de cambiar E, cerrar y reabrir la carga (la toman `for update` y luego avisan). Por eso `ProcesarEventos` y `ReprocesarHechos` leen la carga (`for share`) antes del candado: mientras E cambia, el evento espera y ve la fecha nueva; mientras el evento termina, el cambio de E espera y ve su partida.
- Las lecturas `for share` no se estorban entre sí: registrar compras a la vez sigue igual.
- Quedan cruces posibles y raros en lo que ya toma el candado primero (guardar el inicio, revisar o cerrar un mes) si alguien cambia E al mismo tiempo. PostgreSQL corta uno con `40P01`, que ya sale como «operación ocupada»; nada queda a medias.
- Cerrar un mes toma el mismo candado: no se cierra entre la revisión de CT-FI-c y la anulación.

### Con módulos apagados

- **Contabilidad apagada:** no recibe el aviso y el cambio pasa. Con la apertura armada la carga no se puede reabrir (CT-ORI-f). Sin ella, al encenderla A2 espera, y cerrar o armar lo rechaza con su salida. Si E alcanzó un inicio «posterior», esa salida es elegir «Desde el inicio de la empresa en Arrancar» con la misma fecha: cambia solo el caso, y A3 reabre los hechos (caso 20). Con partidas, la salida es devolver E (texto 6).
- **Un módulo auxiliar apagado:** sin cambios; lo cubre CT-ORI-f.

### RLS, permisos, Excel y auditoría

Todo corre con las políticas por empresa que ya hay; la aplicación ya puede hacer `update` en `contabilidad.hechos`. Los permisos son los de cambiar E, cambiar F, reabrir la carga y reprocesar. Auditoría: el cambio de F ya deja `corregir`, y ahora también el de solo el caso, en `contabilidad.inicio`, y cada partida anulada, su `anular`; volver a `pendiente` no borra ni anula un registro, así que no lleva entrada propia. Nada depende del rubro, del régimen ni de ser agente de retención.

### Migración y datos existentes

Ninguna. No se mueve ninguna partida hecha. Los hechos que hoy estén mal en `anterior_al_inicio` se corrigen al volver a guardar F con otra fecha u otro caso. Los eventos de marca guardados sin `documentoAfectadoId` se quedan como están (A6). No hay clientes en producción, así que no se arregla nada en bloque.

### Casos con cifras

Compra al crédito de Q896.00: gasto 800.00 e IVA 96.00.

| # | Caso | Debe quedar |
|---|---|---|
| 1 | Emitida el 20/12/2026 y registrada con E = 01/01/2027, antes de iniciar la contabilidad. E pasa al 01/02/2027 y F = 01/02/2027 | Partida del 01/02/2027: Debe gasto 800.00, Debe IVA crédito 96.00, Haber Proveedores 896.00. Nada en la apertura al 31/01/2027. Al 28/02, mayor y auxiliar en −896.00 |
| 2 | Lo mismo, emitida el 10/01/2027 | Igual |
| 3 | La 1 sin crédito fiscal | Debe gasto 896.00, Haber Proveedores 896.00 |
| 4 | Q11,200.00 (10,000.00 + 1,200.00) con ISR retenido de 500.00 | Debe gasto 10,000.00 e IVA 1,200.00; Haber retenciones 500.00 y Proveedores 10,700.00, el 01/02/2027 |
| 5 | F «posterior» = 01/02/2027, E = 01/01/2027, compra del 10/01/2027: `anterior_al_inicio`. F pasa a «desde la carga» (01/01), E al 01/02 y F al 01/02; se reprocesa | Partida del 01/02/2027 por 896.00. Hoy quedaría fuera |
| 6 | La 5, con la compra anulada por error de captura el 05/02/2027, antes de mover F | Al reprocesar, ninguna partida vigente; Proveedores en cero |
| 7 | E = 01/01, F «posterior» = 01/02, compra del 10/01, sin mover nada | Sigue `anterior_al_inicio`; la apertura al 31/01 lleva Proveedores −896.00 |
| 8 | La 2, pagada por banco el 15/01/2027 | Apertura al 31/01: Bancos −896.00 en su saldo y Proveedores **+896.00**. Partida del 01/02: Proveedores −896.00. Queda en cero, como el auxiliar |
| 9 | La 2, por Caja chica y sin asignar | Apertura: `documentos_por_asignar` **0.00**. Al 28/02, −896.00 en mayor y auxiliar (hoy, −1,792.00 en el mayor) |
| 10 | La 9, asignada a un fondo de Q2,000.00 el 15/01/2027 | Apertura: fondo 1,104.00 y `documentos_por_asignar` **+896.00**. Tras la partida del 01/02, cero |
| 11 | La 9 y la 10 en Cuentas por liquidar, con un anticipo de Q2,000.00 | Lo mismo, con el anticipo en 1,104.00 |
| 12 | Nota de crédito de Q112.00 (100.00 + 12.00) del 12/01/2027 aplicada a la compra 2; las dos en el libro, E = F = 01/02/2027 | Apertura: Proveedores 0.00. Dos partidas el 01/02. La de la nota: Debe Proveedores 112.00; Haber **gasto 100.00** e IVA crédito 12.00. Quedan gasto 700.00, IVA 84.00, otros ingresos 0.00 y Proveedores −784.00, como el auxiliar |
| 13 | E = F = 01/02/2027. Nota de Q112.00 del 05/02/2027 sobre una factura **del sistema anterior** emitida el 15/12/2026 | El 05/02: Debe Proveedores 112.00; Haber **otros ingresos 100.00** e IVA crédito 12.00 |
| 14 | E = 01/01, F «posterior» = 01/02. Compra del 10/01 en el libro, que recogió la apertura; nota de Q112.00 del 05/02/2027 | El 05/02: Debe Proveedores 112.00; Haber **gasto 100.00** e IVA crédito 12.00 (mismo ejercicio). Proveedores: −896.00 de la apertura + 112.00 = −784.00 |

Con inventario: la misma compra de Q896.00, emitida el 10/01/2027 y en la puente; E pasa del 01/01 al 01/02/2027 y F = E.

| # | Caso | Debe quedar |
|---|---|---|
| 15 | Descartada en Inventarios el 20/01/2027 | Apertura al 31/01: puente 0.00. El 01/02, la compra: Debe puente 800.00 e IVA 96.00, Haber Proveedores 896.00; y la marca: Debe gasto 800.00, Haber puente 800.00. Puente **0.00**, como el auxiliar; gasto 800.00. Hoy: puente 800.00 y gasto 0.00 |
| 16 | La 15, devuelta a la bandeja el 10/02/2027 | Se agrega el 10/02: Debe puente 800.00, Haber gasto 800.00. Puente **800.00**, como el auxiliar; gasto 0.00. Hoy: puente 1,600.00. Devuelta el 25/01, queda igual, con las tres partidas el 01/02 |
| 17 | La 15, con una nota de Q112.00 del 12/01/2027, también en la puente y descartada el 20/01 | La nota el 01/02: Debe Proveedores 112.00; Haber puente 100.00 e IVA 12.00. Su marca: Debe puente 100.00, Haber **gasto** 100.00. Puente 0.00, como el auxiliar; gasto 700.00; Proveedores −784.00 |
| 18 | La 17, con solo la nota devuelta a la bandeja el 10/02/2027 | Se agrega: Debe gasto 100.00, Haber puente 100.00. Puente **−100.00**, como el auxiliar; gasto 800.00 |
| 19 | La 15 sin crédito fiscal | Compra: Debe puente 896.00, Haber Proveedores 896.00. Marca: Debe gasto 896.00, Haber puente 896.00; si `iva_no_acreditable` está enlazado, de ese Debe van 96.00 a su cuenta. Puente 0.00 |

Con solo el caso del inicio:

| # | Caso | Debe quedar |
|---|---|---|
| 20 | E = 01/01/2027 y F «posterior» = 01/02/2027. La compra del 10/01 queda `anterior_al_inicio`. Se reabre la carga, se apaga Contabilidad, E pasa al 01/02 y se cierra la carga; se enciende y se guarda «desde la carga» con la misma F; se reprocesa | Al guardar, el hecho vuelve a `pendiente` y la apertura se arma con Proveedores 0.00 por esa compra. Al reprocesar, **una sola** partida, del 01/02, por 896.00; Proveedores −896.00, como el auxiliar. Reprocesar otra vez no agrega nada |
| 21 | E = 01/01, F «posterior» = 01/02. Compra del 10/01 descartada el 20/01 (las dos las recogió la apertura) y devuelta el 10/02: Debe puente 800.00, Haber `apertura_por_regularizar` 800.00. Con Contabilidad apagada, E pasa al 01/02 | Cambiar a «desde la carga» se rechaza con el texto 6 y nada cambia. Al devolver E al 01/01, todo sigue como estaba. **Si se permitiera**, la compra y el descarte entrarían el 01/02 y la devolución ya hecha no: puente 800.00, pero gasto 800.00 que no existe y −800.00 en `apertura_por_regularizar` que nada cancela |

### Pruebas

**Unitarias**
- `fecha-de-efecto-de-la-compra.prueba.ts`: fecha antes, igual y después de E; sin E. Factura afectada con id, con `null` y sin el campo.
- `libro-de-compras.prueba.ts`: la regla no usa `fechaDeEfecto` del evento (poner una distinta a propósito); versiones 2 y 3; casos 3, 4, 12, 13 y 14, con sus cuentas. Además, factura del libro del 20/12/2026 con E = F = 01/02/2027: la nota de 2027 rebaja el gasto; con el ejercicio 2027 cerrado, la nota de 2028 va a otros ingresos.
- `libro-de-compras-puente.prueba.ts`: la marca antes, igual y después de E, sin E, y con F posterior a E (queda en su día o en E, nunca en F), en los dos sentidos y en factura y nota; con costo cero, la fecha de `sin_partida`. La nota sacada del puente: factura del libro, del sistema anterior, con F posterior a E, y evento sin `documentoAfectadoId`.
- `cambiar-marca-de-inventario.prueba.ts`: el evento lleva `documentoAfectadoId` en la nota sobre una factura del libro, y `null` en la nota sobre una del sistema anterior y en la factura.
- `casos-uso-de-hechos-de-inventarios.prueba.ts`: casos 15 a 19 con el reproceso completo; el saldo de la puente es el esperado en cada uno.
- `ProcesarEventos` y `ReprocesarHechos`: con desfase, el primero no anota nada y el segundo da `inicio_invalido`; la carga se pide antes que el candado; sin E funcionan.
- `GuardarInicio`: con otra fecha, o con solo otro caso en los dos sentidos, reabre los hechos después de cancelar y antes de armar, y audita `corregir`. Con partidas, los dos dan `InicioConPartidas` con el texto 6, sin cancelar, reabrir ni auditar. Con otros firmantes no reabre nada, haya o no partidas.
- `mediador.prueba.ts`: `escucharPrimero` va delante aunque se registre al final; dos, en su orden; módulo inactivo; `retirarManejadoresDe`.
- `ValidarFechaDeInicioEnContabilidad`: las seis filas de la tabla, con sus textos; la fila 2, con partidas en los dos casos.
- `CancelarAperturas`: 01/12/2026 con diciembre abierto y enero cerrado, rechazo que nombra enero y **ninguna partida anulada**; los dos abiertos, se cancela; dos cerrados; el 13; uno definitivo entre cerrados; un mes cerrado anterior al de F no estorba.

**API** (archivos nuevos `contabilidad-fecha-de-inicio-*.api.prueba.ts`)
- Casos 1, 2, 5, 6, 8, 9, 10, 11 y 12 de punta a punta, con la cuadratura de febrero sin diferencias.
- Casos 13 y 14: la nota sobre la factura del sistema anterior, por la cuenta de otros ingresos; la de F posterior a E en el mismo año, contra el gasto.
- Casos 15 a 18 con Inventarios real: después de cada paso, la puente del mayor es igual a la que responde Inventarios (`saldosDeInventarios`), a E y al final del mes. Uno, además, con la nota sobre una factura del sistema anterior, para probar que el evento sale con `null`. El descarte lleva la fecha del reloj: poner E después de ese día.
- Casos 20 y 21, con Contabilidad apagada durante el cambio de E. En los dos la compra se registra **antes** de iniciar la contabilidad: con la apertura ya armada llevaría partida en F y el cambio se rechazaría por eso. En el 20 se cuentan las partidas de la compra (una) y se compara Proveedores con Cuentas por pagar. En el 21, `rechazada(…)` prueba que nada cambió, y devolver E responde 200.
- E cambiada y F todavía no: registrar una compra responde 201 y no hace partida; tras mover F y reprocesar, sí la hace.
- Un hecho resuelto a mano sigue igual después de mover F.
- CT-FI-b: con partidas, 422 y E no cambia; al volver a la fecha de F, 200; la salida completa del texto 3; con Inventarios y Cultivos activos y registros que también rechazarían, el código es el de Contabilidad.
- CT-FI-c: por la reapertura de la carga y por el cambio de F, con las aperturas intactas después del rechazo.
- Concurrencia, 5 rondas: registrar una compra y cambiar E a la vez nunca deja una partida con otra fecha que la vigente ni responde 500.
- RLS: el aviso de una empresa no mira las partidas de otra de la misma cuenta.

**Pruebas de hoy que cambian**
- `contabilidad-carga-fecha-con-partidas.api.prueba.ts`: cambiar la fecha con partidas ahora da 422. La salida de P-8 se prueba con Contabilidad apagada durante el cambio.
- `contabilidad-carga-con-apertura-apagada.api.prueba.ts`, «con Contabilidad activa e inicio «posterior»…»: el cambio se rechaza antes; el recorrido pasa por la salida del texto 3.
- `casos-uso-de-apertura.prueba.ts` y `revision-y-avisos-de-la-carga.prueba.ts`: donde esperan `PeriodoContableCerrado` al **cancelar**, ahora `MesesCerradosDesdeLaApertura`. Al armar no cambia.
- Las que solo ponen `fechaDeEfecto` en el evento de compra deben poner `fechaEmision`; los contextos literales de las reglas llevan `inicioDeLaEmpresa`.
- `libro-de-compras.prueba.ts` y `casos-uso-de-hechos-de-inventarios.prueba.ts`: las notas sobre una factura **con** `documentoId` emitida en 2025 que esperan otros ingresos necesitan una E anterior a esa factura (o `null`); con E = 01/01/2026 ahora rebajan el gasto. La del sistema anterior (`documentoId: null`) no cambia.
- `contabilidad-carga-con-apertura-apagada.api.prueba.ts`: el paso que cambia solo el caso sigue aceptándose, porque esa empresa no tiene partidas aparte de las aperturas; si las tuviera, usar una empresa sin ellas.
- Revisar las que cambian E con la contabilidad iniciada: `cultivos-fecha-de-inicio-con-costos`, `cultivos-carga-inicial-localidades-y-costos`, `contabilidad-hechos-antes-del-inicio` y `contabilidad-apertura-posterior`.

### Orden de los commits

1. `escucharPrimero` en el mediador, y CT-FI-b.
2. CT-FI-c.
3. A1, A2 y A5: contexto, reglas de la compra y de la marca, y espera. A5 va con A1: si no, la puente queda descuadrada entre los dos commits.
4. A6: el campo del evento en Libro de compras y las dos reglas de Contabilidad.
5. A3: volver a evaluar al cambiar la fecha o el caso.
6. A4: Cuentas por pagar.
7. A4: Caja chica y Cuentas por liquidar.

Cada uno con sus pruebas; los casos de punta a punta van en el commit que completa lo que necesitan. Al terminar:
- quitar «Pendiente» de las tres filas;
- corregir en `diseno-cultivos.md` que la carga ya no «cierra sin aviso»;
- en este archivo, «E-2 y facturas anteriores al inicio», la fila «Nota de crédito del proveedor» y las dos de `marca_de_inventario_cambiada` (datos del evento y regla): decir la fecha de A5 y la comparación de A6.

### Fuera de este paso

- Juntar en un solo aviso los rechazos de todos los módulos.
- Reabrir varios meses de una vez.
- Que un pago por banco anterior a la E nueva impida mover la fecha: Bancos hoy lo permite, y A4 lo deja cuadrado.
- **Factura registrada tarde con F posterior a E.** Su partida va con fecha F y carga el gasto. Su nota se compara por el **año** de la fecha de efecto de la factura: en el mismo año que F rebaja el gasto; si la fecha de efecto es de un año anterior al de F, va a otros ingresos aunque el gasto se haya cargado en el año de F. Corregir este último caso pide mirar dónde quedó de verdad la factura, no una fecha; conviene preguntarlo a `contador-guatemala` aparte.

### Por confirmar

| # | Para | Pregunta | Recomendación |
|---|---|---|---|
| P-1 | `contador-guatemala` | Lo ya pagado o asignado de una compra cuya partida va con fecha E entra en la apertura como saldo deudor de Proveedores o de documentos por asignar, y se cancela ese mismo día con la partida (casos 8 y 10). ¿Es correcto? | Sí. Es la única que cuadra sin tocar Bancos ni el fondo. La otra, fechar la compra en su emisión, la metería antes de empezar la contabilidad |
| P-2 | `contador-guatemala` | ¿Es correcto fechar en E el IVA crédito de una compra emitida antes de E? | Sí; es la regla vigente de la fecha de efecto. El período en que se declara lo lleva el Libro de compras y no cambia |
| P-3 | `representante-del-usuario` | ¿F «desde la carga» debe seguir sola a E cuando no hay partidas? | No en este paso: son dos permisos y dos rastros. Con A2, olvidar el segundo cambio no daña nada: queda a la vista y no deja cerrar la carga |
| P-4 | `contador-guatemala` | Factura del 20/12/2026 en el libro, con E = F = 01/02/2027: su gasto se carga en 2027. ¿Su nota de 2027 rebaja ese gasto, aunque la factura sea de 2026 (A6)? | Sí: la nota corrige el gasto del ejercicio en que se cargó. Mandarla a otros ingresos infla los ingresos, que pesan en el régimen que tributa sobre ellos |

Si P-1 sale negativa, se detienen los commits 6 y 7 y se rediseñan; los cinco primeros no dependen de ella. P-4 solo toca el commit 4.

## CT-ORI-m: dictamen (2026-12-23)

Del `contador-guatemala`, al validar que una corrección use la cuenta del original sin exigir su enlace.

**Veredicto: correcto con ajustes.** El cambio es correcto y mejor que lo anterior; no hay que devolverlo a «esperar». Ningún ajuste nace de este cambio. H1, H2 y H3 son errores de reglas vecinas que ya existían y dan cifras equivocadas. Revisé el código, no corrí pruebas.

Rutas, dentro de `servidor/src/modulos/contabilidad/`: `hechos/` = `aplicacion/casos-uso/hechos/`; `reglas/` = `dominio/hechos/reglas/`.

### 1. ¿Es correcto para todas las líneas?

**Por qué es correcto**
- El enlace dice a qué cuenta van los hechos nuevos. Una corrección debe tocar la cuenta donde está el error.
- La reversa ya copiaba las cuentas del original sin mirar enlaces (`hechos/ajustador-de-reversa.ts:26-31`). Ahora las dos partidas usan el mismo criterio.
- **Ley:** el art. 373 del Código de Comercio pide salvar los errores «inmediatamente después de advertidos». Dejarlos esperando un enlace que no cambia el resultado iba en contra de eso.

**Caso:** Q500 de A que recibió B; el contador ya pasó la caja vieja (−500) a la nueva.

| | Caja vieja | Caja nueva | Total |
|---|---|---|---|
| Con la cuenta del original (hoy) | 0 | −500 | −500 |
| Si B usara el enlace nuevo | +500 | −1,000 | −500, mal repartido |

**El alcance es menor que el de la pregunta.** No todas las líneas toman la cuenta del original:

| Líneas | ¿Cuenta del original? | Dónde | Juicio |
|---|---|---|---|
| Caja del anticipo corregido (solo efectivo sin banco) | Sí | `hechos/cuentas-del-origen.ts:31-37`; `reglas/planilla-anticipos.ts:44-45` | Correcto |
| Haber de faltante sin soporte y de pérdida sin acta | Sí | `hechos/cuentas-del-origen.ts:15-28` | Correcto en el mismo ejercicio; ver H1 |
| Vuelta de una salida de la puente o de un costo manual (activo, gasto, por pagar, banco) | Sí | `hechos/lineas-al-reves.ts:21-35, 60-74` | Correcto; en otro ejercicio cambia las de resultados |
| Reversas de cualquier documento | Sí, desde antes | `hechos/ajustador-de-reversa.ts:25-41` | Correcto; ver H2 |
| Por cobrar de B (persona nueva) | No, usa el enlace | `reglas/planilla-anticipos.ts:66` | **Debe seguir esperando:** es un hecho nuevo |
| Destino de una reclasificación («con soporte», «con acta») | No, usa el enlace | `hechos/cuentas-del-origen.ts:26` | **Debe seguir esperando** |
| Ajustes de ejercicios anteriores, IVA por rectificar, otros ingresos | No, usan el enlace | `hechos/ajustador-de-reversa.ts:43-47`; `hechos/lineas-al-reves.ts:37-43` | **Deben seguir esperando** |
| Original recogido por la apertura | No, usa el enlace | `reglas/planilla-anticipos.ts:87-96` | **Debe seguir esperando:** no hay partida que diga la cuenta |

Si falta cualquiera de esos enlaces, no queda media partida: `hechos/procesador-de-evento.ts:141` deshace todo, y `hechos/requisitos-de-cancelacion.ts:44-50` hace esperar la anulación de A hasta que se resuelva B.

### 2. Cuenta inactiva, que no es de detalle o de un ejercicio cerrado

| Situación | Qué hace el código | ¿Correcto? |
|---|---|---|
| **Inactiva** | Los dos hechos quedan `con_error` (`cuenta_inactiva`): `partidas/contabilizador-de-partida.ts:64` y `dominio/reglas-de-lineas.ts:19-23`. La base lo repite en `migraciones/0006…sql:63-69`. Solo se inactiva sin saldo y sin enlaces (`cuentas/actualizar-cuenta.ts:63, 72`) | Sí. No debe irse sola a la cuenta nueva. Falla el mensaje (H5) |
| **Dejó de ser de detalle** | No puede pasar con líneas vigentes (`cuentas/actualizar-cuenta.ts:59-62`). Si pasara, queda con error | Sí |
| **Mes o ejercicio cerrado, cuentas de balance** (caja, banco, por cobrar) | Misma cuenta, en el primer día abierto (`hechos/generador-de-partida.ts:62, 70-74`) | Sí: el saldo pasa de un año a otro |
| **Ejercicio cerrado, cuentas de resultados, en reversas y vueltas** | Van a ajustes de ejercicios anteriores o a otros ingresos | Sí |
| **Ejercicio cerrado, cuentas de resultados, en faltantes y pérdidas** | Abona el gasto del año nuevo | **No:** ver H1 |

### 3. ¿Hay que avisar al contador?

**No es obligatorio ni debe frenar la partida:** la cuenta es la correcta. La partida ya muestra su cuenta, y quitar el enlace queda auditado.

**Buena práctica:** avisar, sin pedir motivo, solo si la cuenta ya no está enlazada **y** queda con saldo.
- **Caso:** la caja vieja ya se trasladó y quedó en 0. Se corrige Q500 de A por Q400 de B.
- La vieja recibe −400 y +500, y queda en **+Q100**. El total es correcto, pero esos Q100 hay que trasladarlos y nadie lo dice.

Basta con dos cosas:
1. Un renglón de nivel `aviso` en la revisión del mes: «La cuenta X ya no está enlazada y quedó con saldo Q100».
2. Una frase al quitar un enlace: «Las correcciones de lo ya contabilizado seguirán usando esta cuenta».

### Hallazgos

#### Dan cifras equivocadas (ya existían; no los causa este cambio)

**H1. Media. Una reclasificación atrasada mueve gasto en el año equivocado.**
- **Causa:** `reglas/inventarios-soporte.ts:25` y `reglas/cultivos-perdidas.ts:59` comparan las fechas de los eventos, no la fecha en que queda la partida. `CuentasDelOrigen` tampoco mira el ejercicio.
- **Caso:**
  - Faltante de Q1,000 en noviembre de 2026 y soporte el 15 de diciembre; el hecho queda con error por falta del enlace «con soporte».
  - El año puede cerrarse así, porque el pendiente solo pide motivo (`cierre/hallazgos-del-mes.ts:17`).
  - Al reprocesar, sale con fecha 1 de enero de 2027: Debe con soporte 1,000 / Haber sin soporte 1,000.
- **Efecto:** la utilidad de 2027 no cambia, pero sí su clasificación. Si «sin soporte» es no deducible, 2027 deduce Q1,000 que son de 2026: Q250 de ISR a la tasa del 25 %.
- **Corrección:** comparar con el ejercicio de `primerDiaAbierto`. Si es otro año, no hacer partida y dejar `soporte_de_ejercicio_anterior`, que es la regla ya escrita.

**H2. Alta en efecto, poco frecuente. El IVA declarado se reconoce por el enlace de hoy.**
- **Causa:** `hechos/ajustador-de-reversa.ts:32, 37` compara la línea con la cuenta enlazada ahora.
- **Caso:** compra de Q11,200 (IVA Q1,200) en la cuenta A, ya declarada. El enlace pasa a la cuenta B y el emisor anula la FEL.
- **Efecto:** los Q1,200 se abonan al crédito fiscal en A, y no a `iva_por_rectificar`. El crédito baja Q1,200 y no queda el pendiente de rectificar. Si el enlace se quita, sí espera; si se cambia, falla en silencio.
- **Corrección:** reconocer la línea de IVA por algo guardado en la partida original, no por el enlace actual. Hoy la línea no guarda su rol: si se decide guardarlo, lo diseña `arquitecto-de-datos`.

**H3. Media. La nota de crédito que fue a «otros ingresos» se reconoce por el enlace de hoy.**
- **Causa:** `hechos/resolutor-del-origen.ts:95-99`. Si el enlace cambió o se quitó, no reconoce el abono y usa la regla normal, sin error. Lo usan `reglas/inventarios-entradas.ts:138` y `reglas/activos-fijos-clasificacion.ts:98`.
- **Caso:** nota de Q1,000 en otros ingresos, enlace cambiado y después aplicada a bodega o a un activo. Se carga el gasto y no otros ingresos.
- **Efecto:** ingresos y gastos quedan Q1,000 de más cada uno. La utilidad no cambia.
- **Corrección:** la misma que H2.

**H4. Baja. El soporte retirado no vuelve desde la cuenta que lo recibió.**
- **Causa:** `reglas/inventarios-soporte.ts:61-62` usa el enlace actual.
- **Caso:** Q1,000 pasaron a C1, el enlace cambia a C2 y se retira el soporte. C1 queda en +1,000 y C2 en −1,000.
- **Efecto:** el gasto total es correcto, pero mal repartido.

#### Opinable o de uso

**H5. Media en uso, sin efecto en cifras. El mensaje de cuenta inactiva no ayuda.**
- `dominio/errores.ts:85` dice «reactívela o elija otra», sin nombrar la cuenta. Aquí «elegir otra» no sirve: enlazar otra no cambia la del original y el error sigue.
- **Texto propuesto:** «La cuenta 1.1.03 Caja vieja está inactiva y la usó la partida que se corrige. Reactívela, vuelva a procesar y después traslade su saldo».

**H6. Baja.** El aviso de la sección 3.

**H7. Baja.** En `docs/modulos/diseno-planilla.md` §37.31 (2), la nota nueva de la línea 10869 (copia de `integracion`) es correcta. La primera fila de la tabla (10865) y la 10868 todavía describen la espera: conviene marcarlas como reemplazadas.

### Qué hacer
- **Para unir:** nada bloquea este cambio. La prueba ajustada (`planilla-pl8g-las-dos-partidas`) comprueba los saldos correctos: A en 0, B en Q500 y caja en −Q500.
- **Paso aparte de Contabilidad, antes de tener clientes:** H1, H2 y H3; H4 y H5 pueden ir en el mismo.
- **Pruebas que faltan:** original con cuenta inactiva (las dos esperan; se reactiva, se reprocesa y quedan las dos) y los casos de H1, H2 y H3.

### Preguntas para `representante-del-usuario`
1. ¿El aviso de «cuenta sin enlace que quedó con saldo» entra ahora o con el paso de H1 a H3? Recomiendo con ese paso.
2. ¿H1 a H3 van en un solo paso? Recomiendo que sí: comparten la causa, deducir el pasado con datos de hoy.

### Fuentes
- **Ley:** Código de Comercio, Decreto 2-70, art. 373, «Operaciones, errores u omisiones» ([copia de ICNL](https://www.icnl.org/wp-content/uploads/codcomercio.pdf)). Lo leí citado por el buscador, no en el PDF: falta cotejarlo con el texto oficial.
- **Ley, citada de memoria:** la tasa del 25 % del régimen sobre utilidades es de la Ley de Actualización Tributaria, Decreto 10-2012. No la cotejé hoy.
- **Buena práctica y opinión mía:** corregir en la cuenta del original, el aviso y las gravedades.

## CT-ORI-m: diseño de datos (2026-12-23)

De `arquitecto-de-datos`, **ajustado el mismo día** con la validación de `contador-guatemala` («correcto con ajustes») y la revisión técnica. El contador validó después, con ajustes ya incorporados, lo que se agregó tras su primera revisión, y `representante-del-usuario` confirmó todo (secciones 9 y 11). Lo que no se tomó de las revisiones, con su motivo, está en la sección 10. Se leyó el código; no se corrió ninguna prueba. Rutas dentro de `servidor/src/modulos/contabilidad/`, con las abreviaturas del dictamen (`hechos/` y `reglas/`).

### 1. Decisión: la línea guarda su rol y su llave

Cada línea que arma el sistema guarda **el rol y la llave del enlace que le dio su cuenta**. Para saber qué era una línea se lee la línea, nunca el enlace de hoy.

| Opción | Juicio |
|---|---|
| **a. Dos columnas, `rol` y `llave`** | **Recomendada.** Dato propio, que no cambia porque la línea contabilizada es inmutable, y que ya se conoce al armarla |
| b. Extender la marca que va en `descripcion` | No para todo: es texto que ve el usuario; cambiar una palabra rompería el reconocimiento de lo ya escrito. Se conserva solo para los soportes (H4) |
| c. Solo el rol | No alcanza: no distingue «con soporte» de «sin soporte» ni un concepto de gasto de otro |
| d. Volver a planear el evento original | El plan depende de la configuración y del inicio contable, que pudieron cambiar |
| e. Reconstruir los enlaces desde la auditoría | Lento y frágil para un dato que se puede guardar |

### 2. Tabla afectada: `contabilidad.lineas_de_partida`

No hay tablas nuevas.

| Columna | Tipo | Nulo | Contenido |
|---|---|---|---|
| `rol` | `text` | Sí | El rol cuyo enlace dio la cuenta: el de la línea o, si respondió su `alternativa`, el de esta |
| `llave` | `text` | Sí | La llave con que se pidió ese rol, aunque haya respondido el enlace general |

- **Restricciones:** `lineas_de_partida_llave_con_rol`: `llave is null or rol is not null`. `lineas_de_partida_rol_y_llave_llenos`: ninguna de las dos es texto vacío.
- **Sin `check` con la lista de roles.** `enlaces` ya la tiene, y repetirla obligaría a revisar la tabla más grande del módulo con cada rol nuevo. En el código el tipo es `RolDeCuenta | null`.
- **Sin llave foránea a `enlaces`:** el enlace se puede cambiar o quitar; la línea debe sobrevivirle.
- **Sin índice nuevo:** se lee siempre por partida (`lineas_de_partida_numero_unico`) o por cuenta (`lineas_de_partida_mayor_idx`).
- **RLS, privilegios y disparadores:** sin cambio. Rigen `aislamiento_por_empresa` y `lineas_solo_en_borrador`; Contabilidad no está en `RESTRICCIONES_DE_PRIVILEGIOS`.
- **Migración:** una, `ct_ori_m_rol_de_la_linea`, quedó como `0034_ct_ori_m_rol_de_la_linea`. Agrega dos columnas nulas y dos `check`. Si otra rama toma el número, se regenera al integrar.
- **Permisos, Excel, impresos y DTO:** sin cambio. El rol no se muestra. Tampoco cambia la auditoría: no hay borrados nuevos.

#### Qué guarda cada línea

| Línea | `rol` y `llave` |
|---|---|
| Automática normal | Los del enlace que respondió |
| Automática con `cuentaId` ya conocida (caja o Haber del original) | Los de la línea planificada |
| Reversa automática o manual | Copia los del original; la línea que cambia de cuenta lleva los nuevos (`iva_por_rectificar` o `ajustes_de_ejercicios_anteriores`, sin llave) |
| Automática cuya cuenta salió de una línea del origen (H3, H8, H11) | Los de **la línea hallada**, no los planificados. Si se halló por la `alternativa`, guarda los de la alternativa; si no, el Haber diría `iva_no_acreditable` donde el Debe fue gasto |
| Vuelta de una salida de la puente o de un costo manual (`hechos/lineas-al-reves.ts`) | Copia los del original. Hoy `alReves` pone un rol ficticio, `puente_compras_de_activos`, que **no** debe guardarse. La línea que ya estaba en ajustes se reconoce por su rol, `ajustes_de_ejercicios_anteriores`, y no por ser la última |
| Apertura armada con los saldos de los módulos | Los del enlace |
| Apertura o partida escrita por una persona | Nulos |
| Anterior a la migración | Nulos |

- **Partidas de la apertura:** se llenan porque después no se podrá y porque H6 los usa. No cambia nada más: lo que recogió la apertura no tiene partida propia y sigue yendo a la transitoria.
- **Líneas anteriores: sin relleno y sin regla de respaldo.** El rol no se puede deducir con certeza y la línea es inmutable. No hay clientes, y la base de desarrollo tiene hoy 0 partidas y 0 enlaces (consultada solo para leer). Otra base con partidas de prueba se resiembra; regenerar solo sirve para sus meses abiertos. Por eso el paso va **antes del primer cliente**.
- **Dos protecciones, para que una línea sin rol no falle en silencio:**
  1. Si el período está declarado y la partida **automática** que se reversa tiene alguna línea con `rol` nulo, el hecho queda `con_error` (`partida_sin_rol`): «La partida original es anterior a este cambio y no dice cuál línea es el IVA. Haga la reversa con una partida manual, con su contador.» Después de este paso, ninguna partida automática nueva tiene líneas sin rol.
  2. Al publicar se cuentan las líneas de partidas automáticas con `rol` nulo en cada base: deben ser 0.

#### Consolidar y compensar

- `consolidarLineas` suma `rol` y `llave` a su clave; si no, dos funciones que hoy comparten cuenta se juntarían y se perdería una. Efecto visible: dos conceptos con la misma cuenta salen en dos líneas del Diario. Los totales no cambian. El IVA no acreditable sin enlace propio se sigue juntando con su gasto, porque guarda el rol de la alternativa.
- `compensarLineas` **no** los suma: su trabajo es compensar entre conceptos que van a la misma cuenta. La línea neta conserva los de la última línea del lado que queda.
- **Localidad y departamento entran en la clave de las dos funciones.** Es un error que ya existía, confirmado al leer `dominio/partida-automatica.ts` y `dominio/hechos/compensar-lineas.ts`: dos líneas de la misma cuenta y distinto centro de costo se juntan en el centro de una de ellas. **Caso:** Q600 de la localidad 1 y Q400 de la localidad 2 quedan hoy como Q1,000 en la localidad 1; deben quedar dos líneas. Es el mismo error de **CT-LOC** y se corrige una sola vez: si CT-LOC se une antes, este paso solo lo comprueba (sección 8). Hace falta aquí porque H1 y H4 abonan por centro de costo y su Haber se volvería a juntar. Ninguna de las reglas que hoy compensan (Bancos y la marca de compras) lleva centro de costo, así que en ellas nada cambia. **Ya hecho en CT-LOC (2026-12-23)**; no volver a hacerlo en este paso.

### 3. Reglas de H1 a H6

#### H1. Reclasificación que cae en otro ejercicio

**Manda el ejercicio de la partida que cargó el gasto, no la fecha del faltante o de la pérdida.** Se **quita** la comparación de fechas de `reglas/inventarios-soporte.ts` y `reglas/cultivos-perdidas.ts`; decide solo `CuentasDelOrigen.conElHaberDelOrigen`:

1. **Sin partida vigente del origen:** si su alta está pendiente o con error, el hecho espera, como hoy en el mismo año. Si no (la recogió la apertura o nunca tuvo partida), no hay partida. Solo aquí se usa `fechaDelFaltante` o `fechaDeLaPerdida`: si es de un año anterior al del cambio, queda el aviso.
2. **Cargos:** las líneas con la marca, sumadas por cuenta, centro de costo y **ejercicio de su partida**; cuentan las que quedan con saldo deudor.
3. **Fecha del cambio:** la mayor entre la del hecho y la de la partida más antigua con cargo; de ahí, `primerDiaAbierto`. Así lo hace ya `hechos/cancelador-de-partidas.ts`.
4. **Se mueven los cargos del ejercicio de esa fecha**, sin pasar del monto del evento. La cuenta de destino se busca solo si algo se mueve: un hecho sin nada que mover no espera un enlace.
5. **Lo que queda en otros ejercicios no se mueve** y deja el aviso (`soporte_de_ejercicio_anterior` o `soporte_retirado_de_ejercicio_anterior`) con su monto: lo que falta del evento, sin pasar de esos cargos.
6. **Partida vigente, pero ningún cargo con la marca** (el soporte anterior se movió con una partida manual): si la partida del origen es de un año anterior, aviso sin monto.

Vale para soporte completado, soporte retirado y pérdida reclasificada. `haberDelOrigen` pasa a `{ marca, avisoDeEjercicioAnterior, fechaDelOrigen }` y la `Resuelta` omitida gana `aviso`, `motivo` y `fechaDelHecho` opcionales.

**El aviso debe verse en un mes abierto.** `contarHechosConAviso` lo cuenta por la fecha de la partida y, sin ella, por `hechos.fecha_del_hecho`. Por eso todo hecho sin partida que deja aviso, también el del punto 1, se guarda con la fecha del primer día abierto. El texto va en `error_detalle`, que hoy solo se guarda sin partida: también se guarda cuando se movió una parte.

| Caso | Texto en el hecho |
|---|---|
| No se movió nada | «El soporte llegó el 15/12/2026, pero el gasto quedó en la contabilidad de 2026 y el cambio caería en 2027: no se movieron Q 1,000.00.» |
| Se movió una parte | «Se movieron Q 200.00. Quedaron Q 800.00 en la contabilidad de 2026, que no se movieron.» |
| Soporte retirado | Los mismos, con «El soporte se retiró el…» |
| Sin monto conocido (puntos 1 y 6) | «El soporte llegó el 15/01/2027, pero el gasto es de 2026: no se movió la contabilidad.» |

En el cierre, `hallazgoDeSoportesRetirados` dice hoy «no se movió la contabilidad», que sería falso si se movió una parte. Nuevo texto: «{n} faltantes de un año anterior quedaron sin soporte y su gasto sigue, todo o en parte, en la contabilidad de otro año. Revise con su contador si corrige la contabilidad de ese año o rectifica su declaración.»

| Caso | Resultado |
|---|---|
| **A.** Faltante de Q1,000 en noviembre de 2026; soporte del 15 de diciembre, sin enlace «con soporte»; se cierra el año; se enlaza y se reprocesa | Sin partida. «Sin soporte» de 2026 sigue en Q1,000, las dos cuentas quedan en 0 en 2027 y el aviso sale en enero de 2027 |
| **B.** Faltante de Q1,000 del 20/12/2026 registrado con diciembre cerrado: su partida es del 01/01/2027. Soporte del 15/01/2027 | **Sí** hay partida en 2027: Debe «con soporte» Q1,000 / Haber «sin soporte» Q1,000. Hoy no la hay y el aviso manda a revisar 2026, donde ese gasto no está |
| **C.** El faltante de B; se reabre diciembre y llega un soporte con fecha 28/12/2026 | Partida con fecha 01/01/2027, no diciembre: no se abona un gasto que ese año no tuvo |
| **D.** Cargos de Q800 en 2026 y Q200 en 2027; soporte en 2027 por Q1,000 | Se mueven Q200 y queda el aviso por Q800 |

**Cambia dos decisiones escritas, confirmado por el representante el 2026-12-23:** la 6 de B-P4 (CT-INV-b), que comparaba con `fechaDelFaltante`, y la 2 de CU-AR (`diseno-cultivos.md`), que decía «una pérdida de diciembre asentada en enero también queda solo con aviso».

**Textos inmediatos.** La respuesta inmediata avisa **siempre** que el faltante o la pérdida sea de un año anterior, aunque haya partida: la deducción sigue siendo del año de la pérdida. Cultivos no sabe en qué año quedó la partida, así que solo es condicional lo que dice de la contabilidad. En la respuesta al subir el acta (`acta-de-perdida.ts`) y en la ventana: «La pérdida es de un año anterior: avise a su contador, que revisa si debe rectificar la declaración de ese año. Si el gasto quedó en la contabilidad de ese año, la de este año no cambia.» El de Inventarios («El faltante es de un año anterior: revise con su contador si rectifica…») no afirma nada de la contabilidad y se queda.

**Límite aceptado (caso B):** si el gasto y su soporte quedaron en el mismo ejercicio, el cierre no lleva `soporte_de_ejercicio_anterior`. El faltante atrasado ya sale en «registros tardíos» del mes de su partida.

**Salida del contador:** reabrir diciembre, si no es definitivo, y hacer una partida escrita. El hecho ya resuelto no se reprocesa solo.

#### H2. IVA ya declarado

En `AjustadorDeReversa`, la línea con `rol = 'iva_credito_fiscal'` va a `iva_por_rectificar`. Los enlaces solo se buscan si la partida tiene esa línea; ya no se exige el de `iva_credito_fiscal`, y el de `iva_por_rectificar` sí: sin él, espera. El IVA se decide antes que el cambio por ejercicio cerrado. Vale igual para la reversa de una nota de crédito, con el IVA al Debe. La partida no rectifica por sí sola: el contador presenta la rectificación. Con líneas sin rol, ver las dos protecciones de la sección 2.

**Caso.** Compra de Q11,200 (Q10,000 más IVA de Q1,200 en la cuenta A), ya declarada. El enlace pasa a B y el emisor anula la FEL. Haber: `iva_por_rectificar` Q1,200 y gasto Q10,000; Debe: por pagar Q11,200. A conserva Q1,200 y B queda en 0.

#### H3. Nota de crédito que fue a «otros ingresos»

`siElOrigenAbono` se cumple si una partida del origen tiene una línea al Haber con ese **rol y llave**; no mira enlaces. La llave es necesaria: `otros_ingresos` recibe también sobrantes y donaciones. La línea nueva usa la cuenta de aquella (sección 4).

**Caso.** Nota de Q1,000 abonada en la cuenta O1; el enlace pasa a O2 o se quita; la nota se aplica a bodega. Debe O1 Q1,000 / Haber inventario Q1,000. O1 queda en 0, O2 en 0 y el gasto no se toca. Lo mismo aplicada a un activo.

#### H4. Soporte retirado

- Marca nueva: `faltanteConSoporte: 'Faltante con soporte'`, en la línea de `cuentaDelFaltante(true)`.
- La marca es texto que ve el usuario y que el sistema usa para reconocer: una prueba fija las tres, para que nadie las cambie sin notarlo.
- `ReglaDeSoporteRetirado` cambia `soloSiCambiaDeCuenta` por `haberDelOrigen` con esa marca. Queda igual que el soporte completado e incluye H1.
- **Por qué marca y no rol:** la marca dice «faltante propio de este documento». Un ajuste que corrige a otro abona el mismo rol y llave, pero sin marca, y no debe restar de los faltantes propios.

**Caso.** Q1,000 pasaron a C1; el enlace pasa a C2; se retira el soporte. Haber C1 Q1,000 / Debe «sin soporte» Q1,000. C1 y C2 quedan en 0.

**Depende de H11:** un recálculo hecho entre el cambio de enlace y el soporte debe caer en la cuenta que cargó el faltante; si no, quedan saldos cruzados.

**Límite:** no se mueve más de lo cargado con esa marca. Lo que la empresa mandó a costo de ventas al recalcular un costo se queda ahí.

#### H5. Mensaje de cuenta inactiva

`CuentaInactiva` recibe el código, el nombre y el caso. El código de error sigue siendo `cuenta_inactiva`.

| Caso | Texto |
|---|---|
| Partida automática | «La cuenta 1.1.03 Caja vieja está inactiva y la usó la partida original. Reactívela y vuelva a procesar. Si al final queda con saldo, trasládelo.» |
| Reversa hecha por una persona | «La cuenta 1.1.03 Caja vieja está inactiva y la usó la partida original. Reactívela y vuelva a intentarlo. Si al final queda con saldo, trasládelo.» |
| Partida escrita o enlace | «La cuenta 1.1.03 Caja vieja está inactiva: reactívela o elija otra.» |

Una cuenta enlazada no se puede inactivar; por eso, en una automática, la inactiva siempre viene del original.

**Caso.** Anticipo de Q500 de A que recibió B, con la caja vieja inactiva: los dos hechos quedan `con_error` con el primer texto. Se reactiva, se reprocesa y quedan las dos partidas: A en 0, B en Q500 y la caja vieja en −Q500.

#### H6. Cuenta sin enlace que quedó con saldo

- Consulta nueva, `cuentasSinEnlaceConSaldo(clave)`: cuentas de **balance**, sin ningún enlace hoy, con alguna línea contabilizada con `rol` no nulo y saldo distinto de cero al final del período.
- Hallazgo `cuenta_sin_enlace_con_saldo`, nivel `aviso`, sin motivo: «La cuenta 1.1.03 Caja vieja ya no está enlazada y quedó con un saldo deudor de Q 100.00. Si corresponde, trasládelo con una partida.»
- Dice «deudor» o «acreedor» según el saldo.
- La consulta parte de las cuentas sin enlace, que son pocas, y busca sus líneas por `lineas_de_partida_mayor_idx`: no necesita índice por rol.
- No entran las cuentas que ya salen con motivo por H9.
- Las de resultados no entran: su saldo del año es legítimo y se cierra con el ejercicio (contador). **Límite:** si el contador ya pasó a mano el gasto de C1 a C2 y después se asigna el costo, H8 abona C1 y queda C1 −1,000 y C2 +1,000, sin aviso. El total es correcto; se ve en el Mayor.
- En pantalla, al **quitar** y al **cambiar** un enlace: «Las correcciones de lo ya contabilizado pueden seguir usando la cuenta {código} {nombre}.», con la cuenta **anterior**. Al quitar va en `consecuenciaDeQuitar`; al cambiar, en `confirmarCambio`. En los cinco roles que piden motivo se suma la frase de H9.

**Caso.** Caja vieja en 0, corrección de −Q400 y +Q500: el cierre del mes avisa de Q100. Trasladados los Q100, el aviso desaparece.

### 4. Otros lugares que deducen el pasado con el enlace de hoy

#### Se corrigen en este paso

**H8 (nuevo). El gasto sale de la cuenta de hoy y no de la que lo recibió.** En el mismo ejercicio, toda partida con `segunElOrigen` reclasifica con el enlace actual: costo asignado o depreciación cargados a Cultivos, marca hacia la puente, recepción sin marca, devoluciones, nota sin marca, exceso de una nota y error de registro de un ajuste.

**Regla**, para cada línea del lado que depende, en una sola función pura que devuelve la línea hallada (rol, llave y cuenta) y sirve también a H3 y H11:

1. **Dónde se busca.** En **todas** las partidas vigentes del documento, también las accesorias, porque dicen en qué cuenta quedó el gasto. El **ejercicio** se sigue decidiendo solo con las principales. Con `cambioPrevio`, las dos cosas salen de la partida de ese último cambio, como hoy.
2. **Qué línea.** Primero, solo las del **mismo rol y llave**. Las de su `alternativa`, únicamente si el origen no tiene ninguna propia. Nunca se mezclan.
3. **Cuánto de cada cuenta.** Si esa función quedó en varias cuentas, se reparte sin pasar del saldo neto de cada una (deudor si la línea nueva abona, acreedor si carga); lo que no quepa va a la de la partida más antigua. El saldo se va gastando entre las líneas de la misma partida, y cada línea conserva su centro de costo.
4. **Balance o resultados.** Se sigue el enlace de hoy **solo si la cuenta del origen y la de hoy son las dos de balance**: ese saldo se traslada al cambiar el enlace y la cuadratura mira la cuenta vigente. En los demás casos, la del origen; si es de resultados, no se exige enlace de hoy.
5. **Sin línea igual.** Se miran las líneas del origen con el **mismo rol y otra llave**; si se pide un faltante, también las de `perdidas_no_deducibles`. Sumadas por cuenta, si **una sola** tiene saldo del lado contrario al de la línea nueva, y ese saldo, menos lo ya usado en la misma partida, cubre el monto, se usa esa cuenta. Puede ser de balance o de resultados, y no se exige enlace de hoy. Las cuentas en cero no cuentan. Después rige el punto 4. **No se aplica** si el origen todavía tiene saldo en un puente de compras. En los demás casos, el enlace de hoy; si falta, espera.

**En otro ejercicio** (`conservarBalance`) se mira el tipo de la cuenta del **origen**: si es de resultados, `ejercicioAnterior`, como hoy; si es de balance, la línea se conserva con la cuenta que da el punto 4. Así nunca se abona un gasto de 2027 por algo que en 2026 fue de balance.

**Fecha.** La partida nunca queda antes que la que corrige: se toma la mayor entre la fecha del hecho y la de la partida principal más antigua del origen (con `cambioPrevio`, la de ese cambio) y, de ahí, `primerDiaAbierto`. Con esa fecha se decide el ejercicio. Es la regla de `hechos/cancelador-de-partidas.ts` y de H1. En H11 se usa la partida principal del documento propio de cada partida: la salida, el reparto o la aplicación. En diciembre el auxiliar puede diferir del mayor; ya lo explica «registros tardíos».

| Caso, con diciembre de 2026 reabierto | Sin la regla de fecha | Con la regla |
|---|---|---|
| H8: compra de Q1,000 del 28/12/2026 cuya partida es del 01/01/2027; se asigna a un ciclo con fecha 29/12/2026 | Abona el gasto en diciembre: 2026 en −1,000 y 2027 en +1,000 | Partida del 01/01/2027: 2026 en 0 y 2027 en 0 |
| H11: consumo de Q1,000 con partida del 01/01/2027; recálculo de −Q200 con fecha de diciembre | 2026 en −200 y 2027 en 1,000 | 2026 en 0 y 2027 en 800 |

Las reversas, las vueltas y la caja de un anticipo corregido no cambian: usan siempre la cuenta original, también en balance.

| Caso | Hoy | Con la regla |
|---|---|---|
| Compra de Q1,000 en C1; el enlace pasa a C2; se asigna a un ciclo | C1 +1,000 y C2 −1,000 | Haber C1; las dos en 0 |
| Compra con gasto de Q1,000 en C1 e IVA no acreditable de Q120 en N; el enlace del IVA cambia o se quita; se reclasifica | El IVA sale de otra cuenta | Haber C1 1,000 y N 120; las dos en 0 |
| El origen cargó una cuenta de balance B1 y el enlace de hoy es de resultados, C2 | C2 −1,000 y B1 +1,000 | Haber B1; las dos en 0 |
| Faltante sin soporte en A; se completa en C1; el enlace pasa a C2; se corrige como error de registro | C1 +1,000 y C2 −1,000 | Haber C1; A, C1 y C2 en 0 |
| La función quedó con Q600 en C1 y Q400 en C2; se abonan Q1,000 | — | C1 600 y C2 400; las dos en 0 |
| Movimiento bancario de Q1,000 reclasificado de X a Y, los dos en C (no dejó partida); el enlace de Y pasa a D; se asigna a Cultivos | C +1,000 y D −1,000 | Haber C (punto 5); las dos en 0 |

**Casos del punto 5** (del contador; X, Y y Z son conceptos; C, D y E, cuentas de gasto; B, de balance):

| Caso | Sin la regla del mismo rol | Con la regla |
|---|---|---|
| (a) Q1,000 reclasificados de X a Y, los dos en C; Y pasa a B; se asignan Q1,000 | C +1,000 y B −1,000: utilidad Q1,000 de menos | Haber C; C y B en 0 |
| (b) X e Y en B; Y pasa a E; se asignan Q1,000 | B +1,000 y E −1,000: utilidad Q1,000 de más | Haber B; B y E en 0 |
| (c) X (en C) pasa a Y (en D) con partida; Y pasa a Z, también en D, sin partida; Z cambia a E; se asignan Q1,000 | Si C contara, serían dos cuentas y se usaría E: D +1,000 y E −1,000 | Haber D, porque C está en cero |
| (d) Compra con X por Q1,000 en C1 y otra línea de Q400 en el puente; se le quita la marca, ese hecho queda con error porque falta el enlace de Y, y se asignan los Q400 | Abona C1, que nunca recibió esos Q400. Al enlazar Y en C2: C1 600 y C2 400 | Espera el enlace. Al final, C1 1,000 y C2 0 |

- **Comprobado en el código:** el evento del ajuste lleva el soporte **vigente** al aprobarlo (`consultas-de-correcciones.drizzle.ts`), así que el cuarto caso pide «con soporte».
- **Límites.** (a) Lo asignado antes tiene otro documento y no rebaja el saldo del origen: si la función quedó en dos cuentas y se asigna por partes, el reparto puede cargar de más a la primera. (b) En el punto 5, si el mismo rol quedó con saldo en varias cuentas se usa el enlace de hoy. Caso: Q600 de X en C y Q400 de Y en D; Y se reclasifica a Z, también en D; Z cambia a E; se asignan los Q400 de Z: D +400 y E −400. El total es correcto. CT-ORI-n debe evaluarlo.

**H9 (nuevo). El cierre pierde lo que quedó en la cuenta vieja.**

- **Reversas.** `reversasEnCuentas` (pide motivo) solo mira las cuentas enlazadas hoy. Se suma `or rol in ('ajustes_de_ejercicios_anteriores', 'iva_por_rectificar')`, también cuando ninguna está enlazada. **Caso:** la reversa de H2 en un mes cuyo enlace de `iva_por_rectificar` cambió después sigue contando 1.
- **Saldos pendientes.** `puente_de_apertura`, `apertura_por_regularizar`, `retenciones_de_apertura` y los dos puentes de compras con su módulo apagado (`RevisorDePuentes`) **piden motivo**; los saldos por revertir (`cuentasPorRevertir`) son un **aviso**. Hoy todos se leen solo en la cuenta enlazada. Cambiar el enlace no debe quitarlos ni bajarles el nivel: se suman las cuentas **sin enlace hoy** que tengan líneas contabilizadas de ese rol, con su saldo completo. Las que piden motivo dan un hallazgo por cuenta, con su nombre. Los saldos por revertir siguen dando un solo aviso por módulo, si cualquiera de sus cuentas tiene saldo; como no nombra la cuenta, la vieja también sale en H6. **Caso:** `apertura_por_regularizar` cambia de cuenta con Q5,000 pendientes; el cierre sigue pidiendo motivo, con el nombre de la cuenta vieja. **Límites:** no entra la cuenta vieja que sigue enlazada a **otro** rol, porque su saldo mezcla dos cosas, ni la que solo tiene líneas escritas por una persona, que no guardan rol.
- **En pantalla**, al cambiar o quitar el enlace de los cinco roles que piden motivo, después de la frase de H6: «Si la cuenta anterior tiene saldo pendiente, trasládelo a la nueva con una partida: el cierre podría dejar de avisarlo.»

| Caso (P1, cuenta vieja; P2, la de hoy) | Resultado |
|---|---|
| Se trasladan Q3,000 de los Q5,000 | P1 2,000 y P2 3,000: dos hallazgos que suman 5,000 |
| Se trasladan los Q5,000 | Solo P2, 5,000 |
| P1 con +5,000 y P2 con −5,000 | Los dos piden motivo: falta el traslado |

**H11 (nuevo, de la revisión técnica). El recálculo de un costo corrige con el enlace de hoy.** `reglas/inventarios-costo-recalculado.ts`, la parte ya salida de `reglas/inventarios-costo-ajustado.ts` y `reglas/cultivos-insumos-recalculados.ts` corrigen documentos ya contabilizados sin mirar su partida.

- **Caso.** Consumo de Q1,000 en C1; el enlace del concepto pasa a C2; un recálculo baja Q200. Hoy: C1 1,000 y C2 −200. Con la regla: Haber C1; C1 en 800 y C2 en 0.
- **Regla.** La línea planificada gana `corrigeA?: OrigenDePartida[]`, los documentos donde se busca, en orden, con la función de H8 (puntos 1 a 5):
  1. la diferencia de una salida o devolución: su propio documento;
  2. la parte de un reparto: el documento de **esa** salida y, si ahí no hay línea de esa función, el del propio reparto;
  3. lo que no tiene salida: el documento del reparto;
  4. en Cultivos, el destino: la aplicación; la variación que se saca: el documento de `documentoDeCostoId` y, si es nulo o no tiene la línea, la aplicación.

  Solo la llevan esas líneas. La de inventario sigue el enlace de hoy, porque la cuadratura compara con él.
- **Ejercicio.** Se buscan solo las líneas de partidas del **ejercicio en que cae el recálculo**, también las accesorias. Si no hay ninguna, el enlace de hoy: la diferencia es de este año. **Excepción:** si la salida se cargó en un año anterior a una cuenta de balance y el enlace de hoy es de resultados, se usa la de balance.
- **Fecha.** La del párrafo «Fecha» de H8.
- **De más o de menos.** Si la diferencia rebaja lo cargado, se reparte sin pasar del saldo de cada cuenta. Si lo aumenta, va entera a la cuenta de la partida más antigua.
- **Costo de ventas y variación.** Cuando el recálculo va a propósito a una función que la salida no tiene, el punto 5 no aplica, porque solo mira líneas del mismo rol.
- **Con H4.** Faltante sin soporte de Q1,000 en C1; el enlace pasa a C2; recálculo de −Q200; llega el soporte por Q800. Haber C1 800: C1 y C2 quedan en 0. Sin H11 quedan C1 +200 y C2 −200.
- **Límites.** (a) Si la salida no tiene partida (la recogió la apertura, está pendiente o la asienta otro módulo), se usa el enlace de hoy y no se espera: un solo hecho trae muchos documentos. (b) Si en el reparto una misma función quedó en dos cuentas, puede cargarse de más a la primera; el total es correcto.

| Caso | Con el enlace de hoy | Con la regla |
|---|---|---|
| (a) Opción «costo de ventas». Flete de Q100, todo ya salido, en CV1; el enlace pasa a CV2; el recálculo baja Q40 | CV1 100 y CV2 −40 | CV1 60 y CV2 0 |
| (b) Dos recálculos en el año siguiente. Consumo de 2026 en C1; en 2027, +Q200 va a C2; el enlace pasa a C3; después, −Q200 | C2 +200 y C3 −200 | C2 y C3 en 0 |
| (c) Flete de 2027 sobre una salida de 2026. Q100 en C2; el enlace pasa a C3; el recálculo baja Q40 | C2 100 y C3 −40 | C2 60 y C3 0 |
| (d) Balance en otro año. Salida de 2026 por Q1,000 en B1 (balance); el enlace de hoy es C2 (resultados); recálculo de −Q200 en 2027 | B1 1,000 y C2 −200: Q200 de utilidad que no existe | B1 800 y C2 0 |
| (e) Variación que Cultivos saca. Flete de Q100 que Inventarios cargó a V1; el enlace pasa a V2 antes de que se procese el hecho de Cultivos | V1 +100 y V2 −100 | V1 y V2 en 0 |

#### Paso aparte: CT-ORI-n

**H10 (nuevo). Movimiento bancario reclasificado.** `lineasDeReclasificacion` quita el concepto viejo por el enlace de hoy y no compara el ejercicio del movimiento: reclasificar en 2027 uno de 2026 mueve resultados de 2027. Va en su propio paso, **CT-ORI-n, obligatorio antes del primer cliente en producción**, porque hoy da cifras equivocadas. El contador ya dio la regla: se compara el ejercicio de la partida del movimiento con el del primer día abierto.

| Caso | Regla |
|---|---|
| (a) Mismo ejercicio | Sale de la cuenta que de verdad se usó (la función de H8, aplicada a lo que se quita **antes** de compensar) |
| (b) Otro ejercicio, de resultados a resultados | Sin partida y con aviso: la utilidad no cambia, solo la clasificación de un año anterior |
| (c) Otro ejercicio, entre resultados y balance | La parte de balance, a su cuenta; la de resultados, a `ajustes_de_ejercicios_anteriores`, con aviso. No a otros ingresos: es la corrección de un error y no una recuperación. **Caso:** Q1,000 llevados a gasto en 2026 que eran un pago a proveedor: Debe pagos por aplicar 1,000 / Haber ajustes de ejercicios anteriores 1,000 |
| (d) Otro ejercicio, de balance a balance | Partida normal; lo que sale usa la cuenta original |

Los casos (b) y (c) llevan aviso en el cierre, porque pueden pedir rectificar el ISR.

#### Se quedan como están

| Lugar | Por qué |
|---|---|
| Cuadraturas con el auxiliar de un módulo y saldo de la puente al imprimir | Comparan con la cuenta vigente a propósito; H6 avisa de la vieja |
| Costo manual sin partida anterior (`hechos/vuelta-de-costo-manual.ts`) | No hay línea que leer |
| `RegenerarPeriodo` | Usa a propósito los enlaces de hoy. Al regenerar varios meses se va en orden: una corrección de un mes posterior no se rehace sola. Lo que la corrección reprocesada deshace de un mes posterior sí vuelve a pendiente y se rehace (CT-ORI-u) |

### 5. Convivencia

| Paso | Efecto |
|---|---|
| **CT-FI** (en programación) | No lleva migración. Este paso va **después**: comparten `dominio/errores.ts`, puertos y repositorio de hechos y reglas del libro de compras. Si CT-FI devuelve un `sin_partida` a pendiente, H1 lo evalúa de nuevo |
| **CT-LOC** (en marcha) | Corrige el mismo error de localidad y departamento. Si se une antes, este paso omite el commit 1 |
| **CT-ORI-h** | Sus partidas nuevas guardan rol y llave por pasar por `ArmadorDeLineas` |
| **CT-ORI-i** | No se cruzan |
| **CT-ORI-k** | Cambia a qué rol abona la nota; H3 y H8 leen lo guardado y no se tocan |
| **CT-ORI-n** (nuevo) | Usa la función de H8 y evalúa su límite (b); va después de este paso |
| **CT-ORI-l** | Comparte `inversor-de-salida.ts` y `vuelta-de-costo-manual.ts`; debe conservar el rol en `alReves`. Mejor uno tras otro |
| **CT-ORI-j** u otro con migración | Solo el número de la migración |

No hay eventos, contratos, dependencias entre módulos ni llaves foráneas nuevas. En Cultivos solo cambia un texto, en el servidor y en su ventana.

### 6. Archivos que cambian

| Parte | Archivos |
|---|---|
| Columnas | `infraestructura/persistencia/lineas-de-partida.tablas.ts`, `partida.mapeador.ts`, migración |
| Guardar | `dominio/linea-de-partida.ts`, `dominio/partida-automatica.ts`, `dominio/hechos/compensar-lineas.ts`, `dominio/hechos/plan-de-hecho.ts`, `hechos/armador-de-lineas.ts`, `hechos/lineas-al-reves.ts`, `apertura/armador-de-lineas-de-apertura.ts` y quien arma las líneas escritas |
| H2, H9 | `hechos/ajustador-de-reversa.ts`, `hechos/cancelador-de-partidas.ts` y `dominio/hechos/errores-de-hechos.ts` (`partida_sin_rol`), `infraestructura/persistencia/consultas-del-cierre.drizzle.ts`, `cierre/revisor-de-cuentas.ts`, `cierre/revisor-de-puentes.ts`, `cierre/hallazgos-de-saldos-por-revertir.ts`, `aplicacion/puertos/puertos-de-cierre.ts`; en el cliente, la frase de H9, junto a la de H6 |
| H3, H8 | `hechos/resolutor-del-origen.ts`, `hechos/buscador-del-origen.ts` (devuelve principales y todas las vigentes) y un archivo nuevo, `dominio/hechos/cuenta-segun-el-origen.ts` (función pura) |
| H11 | `dominio/hechos/plan-de-hecho.ts` (`corrigeA`), `hechos/cuentas-del-origen.ts`, `reglas/inventarios-costo-recalculado.ts`, `reglas/inventarios-costo-ajustado.ts`, `reglas/cultivos-insumos-recalculados.ts` |
| H1, H4 | `dominio/hechos/haber-del-origen.ts`, `hechos/cuentas-del-origen.ts`, `hechos/generador-de-hecho.ts`, `hechos/salida-resuelta.ts`, `hechos/procesador-de-evento.ts`, `infraestructura/persistencia/repositorio-de-hechos.drizzle.ts`, `reglas/inventarios-soporte.ts`, `reglas/inventarios-destinos.ts`, `reglas/cultivos-perdidas.ts`, `cierre/hallazgos-del-mes.ts`; en Cultivos, `acta-de-perdida.ts` y el texto de su ventana |
| H5 | `dominio/errores.ts`, `dominio/reglas-de-lineas.ts`, `dominio/enlace.ts`, `partidas/contabilizador-de-partida.ts` |
| H6 | `aplicacion/puertos/puertos-de-cierre.ts`, `consultas-del-cierre.drizzle.ts`, `cierre/revisor-de-cuentas.ts`, `cierre/hallazgos-del-mes.ts`; en el cliente, `composables/edicion-de-enlaces.ts` y `usar-enlaces.ts` |

`rol` y `llave` son obligatorios (con nulo) en `LineaDePartida`, para que el compilador señale cada lugar que arma una línea.

### 7. Pruebas

Los casos con cifras de las secciones 3 y 4 son obligatorios; H1 a H4, H8, H9 y H11, también contra PostgreSQL. Además:

1. **Guardar:** compra con IVA (rol y llave en cada línea); IVA no acreditable con su alternativa; línea escrita, nula; reversa y vuelta de la puente copian los del original.
2. **Base:** `llave` sin `rol` y texto vacío se rechazan; otra empresa no ve las líneas; una línea contabilizada no admite cambiar su rol.
3. **Consolidar:** dos conceptos de Q300 y Q200 en la misma cuenta dejan dos líneas y Q500. **Compensar:** entre esos conceptos con la misma cuenta no queda partida. **Centros de costo:** Q600 de la localidad 1 y Q400 de la 2 en la misma cuenta dejan dos líneas; lo mismo por departamento, y no se compensan entre sí.
4. **H1:** los casos A a D, también con soporte retirado y con pérdida; todos los cargos de un año anterior y sin enlace de destino, no espera; soporte retirado cuya partida se hizo a mano, aviso sin monto; faltante recogido por la apertura, aviso; faltante aún con error, el soporte espera; y el aviso se cuenta en el mes abierto con enero ya cerrado, en los caminos sin partida, y con el texto guardado cuando se movió una parte.
5. **H2:** dos líneas de IVA; el IVA enlazado a la misma cuenta que otro rol (solo cambia la del IVA); sin enlace de `iva_por_rectificar` espera; una partida sin IVA no pide ningún enlace; reversa de una nota de crédito, con el IVA al Debe; compra de un ejercicio cerrado y ya declarada: IVA a `iva_por_rectificar`, gasto a `ajustes_de_ejercicios_anteriores` y por pagar en su cuenta; partida automática con una línea sin rol, queda `con_error`.
6. **H4:** completar, retirar y volver a completar con el enlace cambiado entre cada uno: las cuentas de paso quedan en 0; con un recálculo entre el cambio de enlace y el soporte, también. Las tres marcas conservan su texto.
7. **H8:** los seis casos de su tabla; la puente con enlace cambiado usa la cuenta de hoy; un origen con la línea en su alternativa usa la cuenta de esa línea y guarda su rol; los tipos cruzados, también en otro ejercicio; con `cambioPrevio`, la partida del último cambio; los cuatro casos del punto 5 (gasto a balance, balance a gasto, cuenta en cero y puente con saldo, que espera); y una asignación con fecha de diciembre reabierto sobre una compra cuya partida es de enero: queda en enero.
8. **H9:** `apertura_por_regularizar` con enlace cambiado y Q5,000 sigue pidiendo motivo y no sale también por H6; con la cuenta vieja enlazada a otro rol, no entra; traslado parcial, dos hallazgos que suman el total; saldos por revertir con enlace cambiado, un solo aviso.
9. **H11:** recálculo de más y de menos; reparto con salidas de dos documentos en cuentas distintas; opción «costo de ventas» con su enlace cambiado (CV1 60, CV2 0); dos recálculos en el año siguiente con el enlace cambiado entre ellos; flete de este año sobre una salida del anterior; salida de un año anterior en balance con enlace de hoy de resultados; variación que Cultivos saca de la cuenta que cargó Inventarios; diciembre reabierto con la salida en enero.
10. **Vuelta de otro ejercicio:** la línea de ajustes se reconoce por su rol aunque no sea la última.
11. **H6:** cuenta de resultados, cuenta aún enlazada, cuenta en 0 y cuenta con solo partidas escritas no avisan.

Pruebas que cambian porque fijan lo anterior: `reglas/inventarios-soporte.prueba.ts`, `reglas/cultivos-reparto-renta-y-perdidas.prueba.ts`, `dominio/partida-automatica.prueba.ts` y las que comparan la línea completa.

### 8. Orden de los commits

1. Localidad y departamento en las dos claves (`consolidarLineas` y `compensarLineas`). No depende de lo demás. **Si CT-LOC se une antes, se omite** y solo se comprueba que las dos claves los incluyan. No depende de lo demás. **Hecho en CT-LOC (2026-12-23).**
2. Columnas, migración y todos los armadores guardan rol y llave. Aquí no cambia ninguna cuenta.
3. H2, con su protección, y H9.
4. H3 y H8.
5. H11.
6. H1 y H4, con los textos de Cultivos en el servidor.
7. H5.
8. H6 en el servidor.
9. Las frases de H6 y H9 y el texto de Cultivos en el cliente.

### 9. Preguntas resueltas

Resueltas con lo que recomienda `contador-guatemala` y confirmadas por el representante el 2026-12-23 (sección 11). **No queda ninguna pregunta abierta.**

| # | Pregunta | Respuesta | Estado |
|---|---|---|---|
| 1 | H1: ¿manda el año de la partida que cargó el gasto? ¿Basta el aviso si quedó en un año anterior? | Sí a las dos, quitando la comparación de fechas. Mover en 2027 un gasto de 2026 cambiaría lo no deducible del año equivocado. El aviso sale en un mes abierto y dice cuánto no se movió | Validado por el contador; confirmado por el representante el 2026-12-23. Cambia la decisión 6 de B-P4 y la 2 de CU-AR |
| 2 | H8: ¿resultados por la cuenta original y balance por el enlace de hoy? | Sí; balance sigue el enlace de hoy solo si las dos cuentas son de balance | Validado por el contador; confirmado por el representante el 2026-12-23 |
| 3 | H6: ¿solo cuentas de balance? | Sí; nivel `aviso`, sin motivo y sin bloquear | Validado por el contador; confirmado por el representante el 2026-12-23 |
| 4 | ¿H8 y H9 entran en este paso? | Sí; H8 en su propio commit | Recomendado por el contador; confirmado por el representante el 2026-12-23 |
| 5 | H10: ¿a qué cuenta va y cuándo se hace? | Paso aparte, CT-ORI-n, antes del primer cliente, con la regla de la sección 4 | Regla del contador; el momento, confirmado por el representante el 2026-12-23 |
| 6 | ¿Se aceptan dos líneas en el Diario para dos conceptos de la misma cuenta? | Sí: los totales no cambian y se ve de dónde salió cada monto | Recomendado por el contador; confirmado por el representante el 2026-12-23 |

Agregado después de la primera revisión del contador. **Validado por el contador el 2026-12-23, con ajustes ya incorporados:**

| # | Punto | Estado |
|---|---|---|
| 7 | H11: en el mismo ejercicio, el recálculo corrige la cuenta que cargó la salida o el reparto; en otro, sigue el enlace de hoy, salvo lo que se cargó a balance | Validado con ajustes; confirmado por el representante el 2026-12-23 |
| 8 | H8, punto 5: sin línea igual, la única cuenta con saldo del **mismo rol** que cubre el monto | Validado con ajustes; confirmado por el representante el 2026-12-23 |
| 9 | H9: lo pendiente se sigue viendo, con su mismo nivel, en la cuenta vieja sin enlace | Validado; confirmado por el representante el 2026-12-23 |
| 10 | La frase de pantalla de H9 entra en este paso | Recomendado por el contador; confirmado por el representante el 2026-12-23 |

**Ajustes del contador**, que la sección 11 cita por su número:

| # | Ajuste | Dónde quedó |
|---|---|---|
| A-1 | Buscar también en el documento del reparto, y solo en el ejercicio del recálculo | H11 |
| A-2 | Buscar por el mismo rol, no por «una cuenta de resultados» | H8, puntos 3 y 5 y límite (b) |
| A-3 | La partida no queda antes que la del origen | H8, «Fecha»; rige también en H11 |
| A-4 | Los saldos por revertir son un aviso y no piden motivo; las líneas escritas a mano no guardan rol | H9 |

### 10. Qué no se tomó de las revisiones

| Propuesta | Por qué no |
|---|---|
| H6 también para cuentas de resultados con saldo contrario a su naturaleza (revisión técnica) | El contador la limitó a balance. Además, un saldo contrario puede ser legítimo: una rebaja mayor que lo cargado en el año. Queda como límite en H6 |
| Hacer aquí el mismo ejercicio de H10 (revisión técnica) | El contador lo pidió como paso aparte y dio una sola regla para los cuatro casos: partirla cambiaría la misma regla dos veces. CT-ORI-n es obligatorio antes del primer cliente |
| Tratar como de otro ejercicio la línea de balance cuyo enlace de hoy es de resultados (alternativa de la revisión técnica) | Se tomó la otra opción, que es la del contador: usar la cuenta de balance del origen. El saldo está ahí |
| Localidad y departamento en el mismo commit que el rol (contador) | Se hace en este paso, pero en su propio commit, como pide la revisión técnica: corrige otro error y se prueba solo |
| Mover en una partida por ejercicio cuando el cargo más antiguo está en un año reabierto y otro en el siguiente | No lo pidió nadie; se evaluó al escribir el punto 3 de H1. Es muy raro y el aviso dice cuánto quedó |

**Fuentes, según el contador.** El Código Tributario, art. 106 (rectificación), se leyó en resumen y no en el texto oficial. El dictamen cita el art. 373 del Código de Comercio para corregir errores «inmediatamente después de advertidos», pero el buscador lo mostró primero bajo el 371 y después bajo el 373; el texto oficial no se pudo abrir y la duda sigue: **ningún texto de pantalla cita el número** hasta cotejarlo. La tasa del 25 % y las reglas del Decreto 10-2012 siguen sin cotejar. La NIIF para las Pymes (secciones 10 y 13) se citó de memoria. Corregir en la cuenta que recibió el cargo es buena práctica y opinión del contador: ninguna ley dice qué cuenta interna usar.

**Respuesta de `contador-guatemala` (2026-12-23).**

- **P-1, correcto:** lo pagado o asignado antes del inicio entra en la apertura como saldo deudor y se cancela con la partida del día del inicio.
- **P-2, correcto** para la fecha contable del IVA crédito; el período en que se declara lo sigue mandando el Libro de compras.
- **P-4, correcto:** la nota rebaja el gasto si el ejercicio en que se cargó sigue abierto.
- **Caso 14:** es correcto lo programado, rebaja el gasto: empezar a mitad de año no cierra el ejercicio.

## CT-FI hecho (servidor, 2026-12-23)

CT-FI-a, CT-FI-b y CT-FI-c, sin migración, pantallas ni permisos nuevos.

**Decisiones al programarlo.**

1. P-1, P-2, P-4 y el caso 14 se programaron con la recomendación de la tabla y `contador-guatemala` los confirmó
   (ver su respuesta, arriba).
2. El caso 14 da **gasto**, no otros ingresos. `esDeEjercicioCerrado` compara años (INV-5d): con la empresa desde el
   01/01 y la contabilidad desde el 01/02 del mismo año, el ejercicio no está cerrado y la nota rebaja el gasto.
3. En Caja chica, con un corte anterior al inicio de la empresa, quien no ve todos los fondos no informa la línea de
   documentos asignados, y el aviso de alcance lo dice.
4. Las pruebas de inventarios que movían la fecha de la empresa con la contabilidad en marcha dan la apertura por armada
   en la base: ese estado ya no se alcanza por la API.

**Cierre de la revisión (2026-12-23).**

- La nota de crédito que sale de la puente de Activos fijos compara la fecha de efecto de su factura, no su emisión.
- **Armar la apertura exige ver todos los fondos de Caja chica** (422 `apertura_sin_alcance_total`), al cerrar la carga, al
  guardar el inicio y con «Armar»; la revisión del cierre lo avisa. El módulo lo declara en `alcanceIncompleto` de su
  respuesta a `contabilidad.saldos_de_auxiliares`. Sigue a `CierreSinAlcanceTotal` de Inventarios: se exige el alcance
  total, haya o no fondos ocultos. Los demás módulos que informan saldos no tienen el hueco: Inventarios lee movimientos
  sin alcance por bodega, y Planilla y Cultivos suman con funciones `security definer`.

**Pendiente.**

- La factura registrada tarde con una fecha de efecto de un año anterior al del inicio contable (ver «Fuera de este paso»).
- Sin prueba de API propia: la concurrencia entre el cambio de la fecha y el reproceso; los casos 15 a 18 contra
  Inventarios real y el 20 y el 21 con Contabilidad apagada (sus cifras las cubren las pruebas unitarias).

### 11. Respuesta del representante del usuario (2026-12-23)

El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya: B-P4 y la decisión 2 de CU-AR eran del representante.

**Se aprueban los nueve puntos de la sección 9, con los ajustes A-1 a A-4 de `contador-guatemala` (2026-12-23), que son condición para unir.** Sus textos reemplazan a los de H8 (puntos 3 y 5, límite b y párrafo «Fecha»), H9 (saldos pendientes) y H11; sus casos y pruebas son obligatorios.

1. **H1. Manda el ejercicio de la partida que cargó el gasto**, no la fecha del faltante o de la pérdida. Lo que quedó en un año anterior no se mueve y deja un aviso con su monto. La fecha del faltante o de la pérdida solo se usa si no hay partida. Reemplaza la comparación de fechas de la decisión 6 de B-P4 y de la decisión 2 de CU-AR; lo demás de esas decisiones sigue igual. **Por qué:** cumple mejor su propósito, que es no mover gasto entre años.
   - **La deducción sigue siendo del año de la pérdida.** Mover la partida en este año no dice que sea deducible en este año. Por eso la respuesta inmediata avisa siempre que el faltante o la pérdida sea de un año anterior, aunque haya partida.
   - **Límite aceptado (caso B):** si el gasto y su soporte quedaron en el mismo ejercicio, el cierre no lleva `soporte_de_ejercicio_anterior`. El faltante atrasado ya sale en «registros tardíos» del mes de su partida.
   - **Texto de Cultivos**, en la respuesta al subir el acta y en la ventana: «La pérdida es de un año anterior: avise a su contador, que revisa si debe rectificar la declaración de ese año. Si el gasto quedó en la contabilidad de ese año, la de este año no cambia.»
2. **H8.** Resultados por la cuenta original; balance por el enlace de hoy solo si las dos cuentas son de balance. El punto 5 busca por el mismo rol.
3. **H6.** Solo cuentas de balance, nivel `aviso`, sin motivo y sin bloquear.
4. **H8 y H9 entran en este paso**; H8, en su propio commit.
5. **H10 va en CT-ORI-n**, obligatorio antes del primer cliente en producción, con la regla de la sección 4. No es condición de la primera demo. Ahí se evalúa también el límite (b) de H8.
6. **Diario.** Se aceptan dos líneas para dos conceptos de la misma cuenta.
7. **H11 entra**, con la búsqueda en el documento de la salida y en el del reparto, y con la regla de fecha.
8. **H9 entra.** Lo pendiente se sigue viendo, con su mismo nivel, en la cuenta vieja sin enlace.
9. **Frases en pantalla.**
   - Al cambiar o quitar cualquier enlace (reemplaza la de H6): «Las correcciones de lo ya contabilizado pueden seguir usando la cuenta {código} {nombre}.», con la cuenta **anterior**.
   - Se suma en `puente_de_apertura`, `apertura_por_regularizar`, `retenciones_de_apertura` y los dos puentes de compras: «Si la cuenta anterior tiene saldo pendiente, trasládelo a la nueva con una partida: el cierre podría dejar de avisarlo.»
10. **Localidad y departamento (commit 1).** Es el mismo error de CT-LOC: se corrige una sola vez. Si CT-LOC se une antes, este paso omite el commit 1 y solo comprueba que las dos claves (`consolidarLineas` y `compensarLineas`) incluyan localidad y departamento.

**Fijo, no configurable:** en qué cuenta y en qué año se corrige lo ya contabilizado. No es una preferencia de la empresa: otra opción dejaría saldos cruzados o movería utilidad entre años. Lo que cada empresa elige ya existe: a qué cuenta enlaza cada rol y la clave `contabilidad.inventarios.ajuste_de_lo_salido`.

**Sin citas de artículos ni de la tasa de ISR en pantalla** hasta cotejar los textos oficiales.

**No se escala al dueño:** no hay gasto, nada irreversible, ningún cambio a una decisión suya ni desacuerdo entre especialistas.

## CT-LOC hecho (2026-12-23, servidor)

**Qué se corrigió.** `consolidarLineas` y `compensarLineas` juntaban líneas sin mirar `localidadId` ni `departamentoId`: Q600 de la localidad 1
y Q400 de la 2 en la misma cuenta quedaban en una línea de Q1,000 en la localidad 1. El total era correcto y el gasto por localidad, no.
La depreciación de dos activos de la misma clase en localidades distintas era un caso real.

**Decisiones.**

- Las dos funciones comparten `auxiliaresDeLinea` (`dominio/partida-automatica.ts`): cuenta, tercero, localidad, departamento, cuenta bancaria,
  documento, descripción y referencia reservada. `consolidarLineas` le suma el lado. CT-ORI-m agrega `rol` y `llave` **solo** a la clave de
  `consolidarLineas`.
- Una reclasificación entre dos centros de costo de la misma cuenta ahora deja partida, y es correcto. Hoy ninguna regla que compensa (Bancos,
  marca de compras y soporte retirado) lleva centro de costo, así que en ellas no cambia nada.
- Más líneas no afecta lo demás: el tope de 200 es solo de las partidas escritas; las líneas se numeran seguido y el número de partida no
  depende de cuántas tenga; la reversa y la cancelación invierten línea por línea; no hay redondeos (todo suma centavos enteros); el Diario y sus
  exportaciones ya muestran una fila por línea; los saldos, el mayor y los reportes suman por cuenta o por tercero.
- Se revisaron las demás agrupaciones de Contabilidad: la depreciación y `cargadoPorElOrigen` ya separaban por los dos campos, y las otras no
  juntan líneas de centros distintos. Ninguna prueba anterior esperaba la línea junta.
- El rol y la llave (CT-ORI-m) quedan fuera.

**Pendientes.**

- Las partidas ya contabilizadas con la línea junta no se corrigen (no hay clientes todavía).
- Al completar el soporte de un faltante, el Haber sale de cada centro de costo que lo cargó y el Debe queda sin ninguno
  (`reglas/inventarios-soporte.ts`). Ya pasaba antes; conviene verlo con H4 de CT-ORI-m.
- En la vuelta de la puente en otro ejercicio, las líneas que pasan a ajustes o a otros ingresos (`hechos/lineas-al-reves.ts`) pierden el
  centro de costo. No es una agrupación y queda como estaba.

## CT-ORI-h: diseño (2026-12-23)

De `arquitecto-de-datos`, sobre el dictamen previo de `contador-guatemala`. **Ajustado el mismo día** con la validación del contador («corregir», 12 hallazgos), la revisión técnica («corregir», 18 hallazgos) y la «Respuesta del representante del usuario (2026-12-23): CT-ORI-h, P-1 a P-7 y hallazgos de la revisión», al final de esta sección, que rige si algo difiere. Se leyó el código; no se corrió ninguna prueba ni se consultó la base; los montos están calculados a mano. Antes de programar cada paso, `contador-guatemala` vuelve a leer lo que cambió (sección 12).

**Siglas:** E, inicio de la empresa. F, inicio de la contabilidad. *Armar*, el momento `inicios.iniciada_en`. *Recogida*, un alta cuyo saldo trae la apertura. *Transitoria*, el rol `apertura_por_regularizar`. *Accesoria*, la partida de un descarte, una devolución o un cambio de marca, cuyo origen es la compra. *Contraria*, la partida que quita lo que la apertura trajo.

Rutas dentro de `servidor/src/modulos/`; las de Contabilidad, con las abreviaturas `hechos/` (`contabilidad/aplicacion/casos-uso/hechos/`), `apertura/` y `reglas/` (`contabilidad/dominio/hechos/reglas/`).

### 1. En resumen

- **Una regla:** anular algo recogido asienta la partida contraria, con la fecha de la anulación. Cada línea va a su cuenta si la apertura trajo ese saldo; si no, a la transitoria.
- **Lo que el motor no sepa resolver queda visible.** Desde CT-ORI-h1, en todos los módulos, una anulación o corrección de algo recogido sin regla propia queda `con_error`.
- **Tres columnas nuevas** en Contabilidad (migración `0032`) y **un disparador** que impide eliminar una compra recogida (`0033`). Sin tablas nuevas.
- **Sin eventos nuevos:** los montos salen de los ya guardados. Un contrato gana un campo opcional (sección 3).
- **Tres pasos obligatorios antes del primer cliente en producción:** **CT-ORI-h1** (motor, detalle visible, compras, puentes, rearme, eliminar), **CT-ORI-h2** (Cuentas por pagar, Caja chica, Cuentas por liquidar, recepciones) y **CT-ORI-h3** (Bancos y labores de Cultivos).

**Lo que hay hoy en el código:**

| Hallazgo | Consecuencia |
|---|---|
| Existe `partidaPorLaApertura` (`hechos/salida-de-la-apertura.ts`), que solo usa `reglas/planilla-anticipos.ts` | Se amplía; no se crea otro mecanismo |
| Se salta si se deshizo alguna partida (`deshechas > 0`) | Una compra recogida con una accesoria no llevaría su partida. Se decide por el alta |
| `CanceladorDePartidas` **anula** la accesoria si su mes está abierto y la causa no es del emisor | Descarte de febrero y compra anulada en marzo: en febrero el mayor queda con Q10,000 en la puente y el módulo con 0. En una recogida hay que **reversar** |
| `consultas-de-apertura.drizzle.ts` solo busca tardías con partida `contabilizada` | Una compra registrada tarde, anulada en un mes abierto y con la apertura rearmada queda contada en la apertura y sin nada que la quite |
| Corregir una nota bancaria recogida asienta la partida entera de la nota nueva | **Cifra mala que ya existe:** el banco cuenta la nota vieja (en la apertura) y la nueva. En h1 queda `con_error`; h3 la asienta bien |
| Las dos puentes solo cuentan documentos con `estado = 'vigente'` | Una compra recogida y anulada desaparece de los cortes anteriores a su anulación |
| `cuentas-por-pagar` no informa la cuenta si todos sus saldos son cero | Una diferencia en Proveedores no se vería en la cuadratura |
| `accesoria` no se guarda: `BuscadorDelOrigen` vuelve a planear el evento, y `partidasDelPlan` da `[]` para una cancelación | La contraria se tomaría por el alta del documento. Hace falta guardar la marca |
| `ocurridoEn` se fija antes de esperar el candado de contabilizar | Lo anulado mientras otro arma puede parecer «antes de armar» sin serlo |
| `fechaDeAnulacionDelPago` devuelve la fecha **del pago** cuando Bancos anula sin inverso | Cuentas por pagar también olvida ese pago en todos los cortes. Cambia la tabla del cheque sin inverso (sección 4) |

### 2. Regla del motor

Al procesar una cancelación o una corrección, después de los requisitos y la defensa de siempre:

1. **Qué trae la apertura.** Se busca el alta por su origen (`altasDelOrigen`, que sale de `BuscadorDelOrigen` a una clase propia) y las correcciones y los recálculos **del mismo origen** hechos antes de armar. Vale el **último estado**: si su fecha es anterior a F, eso es lo recogido. Ninguna regla repite cómo se llama su alta.
2. Si no hay nada recogido, **no cambia nada**: se deshacen sus partidas como hoy.
3. Si el alta tiene error o no se puede evaluar, la cancelación queda `con_error` (`AltaPorContabilizar`), como hoy.
4. **Sin la apertura armada**, el hecho queda `pendiente` con el detalle «Se contabilizará al armar la apertura», no asienta nada y no impide mover F. Se resuelve al armar (sección 5). `ReprocesarHechos` no debe contarlo como avance: con muchos así, los demás no llegarían a procesarse.
5. Si es recogida y la apertura está armada, en el mismo punto de guardado (`aislar`):
   - a. Las partidas vigentes del origen, de otros hechos, que no sean ya su contraria **se reversan** con la fecha de la anulación, aunque su mes esté abierto y la causa sea de captura.
   - b. Se asienta la contraria, según las secciones 3 y 4. **Si el origen ya tiene su contraria vigente, no se repite:** una transferencia eliminada llega como dos eventos y deja una sola partida.
6. Si la regla de ese evento no sabe armar la partida, el hecho queda `con_error` (sección 6) y no se toca nada.

**Montos.** Los del último estado recogido, no los del alta. Nota de Q1,000 corregida a Q1,200 antes de armar y anulada después: la contraria es de Q1,200. En compras el único evento es `documento_registrado`; en recepciones se suman los recálculos del mismo documento que recogió la apertura.

**Antes o después de armar.** Una sola función, `despuesDeArmar(evento, contexto)`, que reemplaza las comparaciones sueltas (`planDesdeElInicio`, `antesDeArmar`): es posterior si `ocurridoEn` no es anterior a `iniciada_en`, **o** si se procesó en línea con esta misma apertura ya armada. Lo segundo se guarda en `hechos.apertura_vista`, para que el reproceso decida igual. Al rearmar cambia `iniciada_en`, el dato deja de coincidir y manda otra vez la hora.

**Fecha de la partida.** La mayor entre el día de la anulación, F y la fecha de cada partida que se reversa; de ahí, el primer día abierto. Así, con F futura, la partida va en F.

**Qué fecha trae cada evento** (leído en el módulo que lo publica):

| Evento | Su `fecha` es | Día de la anulación que se usa |
|---|---|---|
| `libro-de-compras.documento_anulado` | Hoy | Esa |
| `cuentas-por-pagar.pago_anulado`, `reintegro_anulado`, `retiro_anulado`, `retiro_reabierto` | Con inverso, la del inverso; sin movimiento, hoy; **sin inverso, la del registro** | Esa; sin inverso, el día de `ocurridoEn` |
| `pago_anulado` al desligar un cheque de apertura | La del pago | El día de `ocurridoEn` |
| `cuentas-por-pagar.ajuste_anulado` | Hoy; si lo arrastra un pago, la de la anulación del pago | El día de `ocurridoEn` |
| `caja-chica.comprobante_quitado` | **La del comprobante** | El día de `ocurridoEn` |
| `cuentas-por-liquidar.gasto_quitado` | **La del gasto** | El día de `ocurridoEn` |
| `inventarios.documento_anulado` | **La del documento** | El día de `ocurridoEn` |
| `bancos.movimiento_anulado` | La del inverso; sin inverso, hoy | Esa |
| `bancos.transferencia_anulada` | La de los inversos | Esa |
| `bancos.movimiento_eliminado` | **La del movimiento** (`fechaOriginal`) | El día de `ocurridoEn` |
| `bancos.movimiento_corregido` | La nueva del movimiento | El día de `ocurridoEn`; la partida nueva, la suya |
| `cultivos.jornales_anulados` | Hoy | Esa |

El día de `ocurridoEn` es el de Guatemala. `fechaDeOcurrencia` usa hoy el día UTC y no sirve para esto.

**A qué cuenta va: se decide por línea.** Depende de cómo cuenta cada módulo lo anulado:

| Clase | Qué hace el módulo | Líneas | Su cuenta, si… |
|---|---|---|---|
| **Por fecha** | Cuenta el registro hasta el día antes de anularlo | `proveedores`; `documentos_por_asignar`, `caja_chica` y `anticipos_por_liquidar` de lo **anulado**; las dos puentes en una compra; `cuenta_bancaria` con inverso; Cultivos desde E; **`iva_credito_fiscal` e `iva_por_rectificar`** | la anulación es de F en adelante **o** se registró después de armar |
| **Retroactiva** | Lo olvida en todos los cortes | `cuenta_bancaria` sin inverso y `proveedores` de ese mismo pago o reintegro; `caja_chica`, `anticipos_por_liquidar` y `documentos_por_asignar` de lo **devuelto a la bandeja**; `inventario` y su puente en una recepción; Cultivos antes de E; una nota bancaria corregida | se registró **después de armar** |
| **Nadie lo informa** | — | Gasto, retenciones, `efectivo_para_pagos`, `pagos_por_aplicar`, `perdidas_no_deducibles`, `otros_ingresos`, `saldos_por_regularizar`, `puente_de_apertura` de un pago a la cuenta de apertura, `apertura_por_regularizar`, `cuentas_por_cobrar_a_empleados`… | nunca: transitoria |

Si la condición no se cumple, la línea va a la transitoria.

- **El IVA** lo puso el contador en su partida, no un módulo. Se trata como Proveedores para que una compra anulada antes de F y antes de armar no deje un Debe a la transitoria contra IVA crédito.
- **Devuelto o anulado** lo dice el evento: `motivo` en Caja chica y `volvioALaBandeja` en Cuentas por liquidar. Al devolver, el módulo borra el fondo o el anticipo y los saldos cambian en todos los cortes.
- **El módulo dueño debe haber informado en esa apertura.** Si estaba apagado al armar, la línea va a la transitoria: la apertura no trajo ese saldo y el costo está en lo que asentó el contador. Dueños: `proveedores`, Cuentas por pagar; las puentes, Activos fijos e Inventarios; `cuenta_bancaria`, Bancos; `caja_chica` y `anticipos_por_liquidar`, el suyo; `documentos_por_asignar`, el del destino; Cultivos, Cultivos. Quiénes respondieron se guarda en `inicios.modulos_de_la_apertura`, porque un módulo activo sin saldos no arma partida.
- **Un rol sin clase da error** (`con_error`). Una prueba recorre todos los roles del catálogo.

**Compensar.** Se hace con una llave propia (concepto, origen y monto), **antes** de poner la descripción y sin usar `compensarLineas`, que juntaría la retención con el costo:

1. Si **todas** las líneas quedan en la transitoria, no hay partida y el hecho queda `anterior_al_inicio`.
2. Si no, cada una conserva su línea (costo por renglón, cada retención, la contrapartida de un auxiliar). Solo se compensan dos opuestas con la misma llave.

La clase, el dueño y la contraria viven en funciones puras (`dominio/hechos/auxiliares-de-la-apertura.ts` y `partida-contraria.ts`). La contraria y las reversas de este recorrido se guardan con `de_lo_recogido = true`; llevan como origen el documento y como hecho, el evento de la anulación. `BuscadorDelOrigen` las excluye al buscar el alta.

**Columnas nuevas (`0032_ct_ori_h_datos_de_la_apertura`):**

| Tabla | Columna | Tipo | Nulo | Contenido |
|---|---|---|---|---|
| `contabilidad.hechos` | `apertura_vista` | `timestamptz` | Sí | `iniciada_en` vigente cuando el evento se procesó en línea |
| `contabilidad.inicios` | `modulos_de_la_apertura` | `text[]` | Sí | Claves de los módulos que respondieron al armar. Se vacía al cancelar |
| `contabilidad.partidas` | `de_lo_recogido` | `boolean`, por omisión `false` | No | Contraria o reversa nacida de anular o corregir algo recogido |

- Restricción en `inicios`: `iniciada_en is null or modulos_de_la_apertura is not null`. En las filas ya armadas, la migración pone los módulos con partida de apertura vigente; el dato exacto queda al rearmar.
- Sin índices nuevos: se busca por origen (`partidas_origen_idx`) o por hecho (`partidas_hecho_idx`). El disparador de inmutabilidad cubre la columna nueva de `partidas`, porque compara la fila entera.
- RLS y privilegios: los de cada tabla, sin cambio.

### 3. La partida de una compra o nota (CT-ORI-h1)

Sale de `libro-de-compras.documento_registrado`. En una nota de crédito, todo al revés. Las cuentas de la tabla valen con la condición de la sección 2.

| Lado | Parte | Cuenta |
|---|---|---|
| Debe | Neto por pagar | `proveedores`, con su tercero, o `documentos_por_asignar`, según el destino |
| Debe | Retenciones de IVA y de ISR | Transitoria, **en línea aparte** con su descripción. No se usa `retenciones_de_apertura` |
| Haber | Línea que la apertura trajo en una puente: costo más su IVA no acreditable | Esa puente |
| Haber | Las demás: costo más su IVA no acreditable | Transitoria, en **un solo monto** por línea, aunque `iva_no_acreditable` tenga cuenta |
| Haber | IVA acreditable | `iva_credito_fiscal`; con el período declarado, `iva_por_rectificar` |

**Dónde estaba cada línea en la apertura.** El Haber va a la puente, salvo que la apertura haya recogido la línea **descartada o sin marca de puente**, o que el módulo de la puente no haya informado. Un costo capitalizado, una recepción o un bien de control **no** cuentan como «fuera de la puente»: al anular la compra ya están deshechos y su vuelta ya cargó la puente.

El dato sale del **primer** cambio que la apertura no recogió, sea cual sea el estado de su hecho (un descarte `con_error` cuenta):

| Primer cambio no recogido | En la apertura estaba |
|---|---|
| Descarte, o marca que se quitó | Dentro (en Inventarios, lo que diga `estabaEnElPuente`) |
| Devolución, o marca que se puso | Fuera |
| Ninguno | Lo que dejó el último cambio recogido; si no hubo, la marca del registro |

«No recogido» usa el mismo criterio con que cada módulo arma su saldo: en Activos fijos, hecho después de armar (`despuesDeArmar`); en Inventarios, con fecha de efecto de F en adelante (`estabaEnElPuenteSql`). Si los dos lados usaran criterios distintos, la puente no llegaría a cero.

**Descripciones por línea.** Dicen qué es y contra qué se salda, sin citar artículos de ley:

| Línea en la transitoria | Descripción |
|---|---|
| Costo de una compra | «Costo que la apertura ya incluía: compra {serie}-{número}. Se salda contra el gasto o, si es de otro ejercicio, contra ajustes de ejercicios anteriores» |
| Retención | «Retención de ISR de una compra incluida en la apertura; revise si ya se enteró» |
| Pago que usó la cuenta de apertura | «Pago que la apertura ya incluía. Se salda contra Puente de apertura» |
| Banco | «Movimiento bancario que la apertura ya incluía. Se salda contra el gasto o contra ajustes de ejercicios anteriores» |

**Cifras.** Q10,000.00 más Q1,200.00 de IVA. Son los montos **de la partida de la anulación**, no el saldo de la cuenta:

| Compra | Debe | Haber |
|---|---|---|
| Gasto con crédito | Proveedores 11,200 | Transitoria 10,000; IVA crédito 1,200 |
| La misma, período declarado | Proveedores 11,200 | Transitoria 10,000; IVA por rectificar 1,200 |
| Gasto sin crédito | Proveedores 11,200 | Transitoria 11,200 |
| En la puente, sin crédito | Proveedores 11,200 | Puente 11,200 |
| Gasto con ISR retenido de 500 | Proveedores 10,700; transitoria 500 | Transitoria 10,000; IVA crédito 1,200 (la transitoria se mueve −9,500, en dos líneas) |
| En la puente, con ISR retenido de 500 | Proveedores 10,700; transitoria 500 | Puente 10,000; IVA crédito 1,200 (transitoria +500) |
| Nota de Q1,000 más Q120, en la puente | Puente 1,000; IVA crédito 120 | Proveedores 1,120 |
| Nota de gasto, con crédito y sin él | Transitoria 1,000 e IVA 120; o transitoria 1,120 | Proveedores 1,120 |
| Cualquiera, anulada **antes de F y antes de armar** | Ninguna | Ninguna |
| En la puente, con crédito y el módulo de la puente **apagado al armar** | Proveedores 11,200 | Transitoria 10,000; IVA crédito 1,200 |

- **Las notas no llevan retenciones:** `calculador-de-retenciones.ts` no propone ninguna para ellas. Por eso no importa que Cuentas por pagar use el total de la nota y Contabilidad el neto.
- **Período declarado.** Desde CT-ORI-ST (2026-12-26), `periodoDeclarado` sale de la declaración que incluyó el documento, no del estado del mes: reabrirlo no la borra y la fila vale con el control encendido o apagado.
- **Nota de crédito anulada de un mes declarado:** el crédito aumentaría y quizá no se pueda rectificar. La ayuda pide que el contador lo revise y no promete que ese IVA se recupere (CT-ORI-s).
- **Con F = E la apertura no recoge ninguna compra:** la fecha de efecto nunca es anterior a E. Las pruebas necesitan E antes de F.
- **Causa del emisor en Caja chica:** el comprobante sigue vigente «por resolver» y `documentos_por_asignar` queda con saldo hasta resolverlo, como hoy.

**Casos de clasificación** (Q10,000.00; saldo final de la puente y movimiento de la transitoria por lo ocurrido **después** de armar):

| Caso | Haber de la compra | Puente | Transitoria |
|---|---|---:|---:|
| Descartada después de armar | Puente; la accesoria se reversa | 0 | 0 |
| Descarte `con_error` al anular | Puente; al reprocesarlo queda «La compra ya está anulada.» | 0 | 0 |
| Descartada antes de armar y devuelta después | Transitoria; la accesoria se reversa | 0 | −10,000 |
| La misma, sin crédito | Transitoria | 0 | −11,200 |
| Costo capitalizado antes de F y anulado después | Puente | 0 | 0 |
| Capitalizado antes de F, con el costo anulado y la línea descartada antes de armar | Transitoria | 0 | −10,000 |
| Recepción anterior a F, anulada después de armar (CT-ORI-h2) | Puente | 0 | 0 |
| Bien de control anterior, deshecho después | Puente; la vuelta del bien de control se queda | 0 | −10,000 |
| Marca de inventario quitada después | Puente; la accesoria se reversa | 0 | 0 |

El contador confirmó la tercera fila: la transitoria queda en −10,000 (−11,200 sin crédito) y la salda él. Si la accesoria es de un ejercicio cerrado, su reversa lleva lo que era resultado a `ajustes_de_ejercicios_anteriores`, como ya hace `AjustadorDeReversa`.

**El bien de control deshecho** ya tuvo su partida al deshacerlo (Debe puente / Haber transitoria). Su origen es la clasificación del costo y no la compra, así que no es accesoria de ella ni se reversa: de ahí salen los −10,000, y el Haber de la compra deja la puente en 0. Lo mismo vale para la nota sin marca aplicada a un activo.

**Regenerar un mes.** Con el descarte en febrero y su reversa en marzo, febrero ya no se puede regenerar (`reversa_en_otro_periodo`); marzo, sí. Se acepta. El mensaje pasa a decir cuál y dónde: «No se puede regenerar febrero de 2027: la partida 45 tiene su reversa en marzo de 2027. Corrija el dato con una partida manual.» Con varias, nombra la primera y cuántas más hay.

#### Qué compras anuladas cuentan las dos puentes

En `activos-fijos/…/puente-de-compras.drizzle.ts` y en `inventarios/…/lecturas-para-contabilidad.drizzle.ts` (`lineasDelPuente` y `comprasSinRecibir`), además de las vigentes cuentan, hasta la fecha en que dejan de estar en el mayor:

| Compra anulada | Cuenta en un corte si… |
|---|---|
| **Recogida** (efecto anterior a F y registrada antes de armar; al armar, solo lo primero) | se anuló un día posterior al corte (`anulado_en`, en día de Guatemala) |
| Con partida propia que se **reversó** | la reversa es posterior al corte |
| Con partida propia que se **anuló** | nunca, como hoy |

- La primera condición ya existe en Activos fijos (`diaQueCuenta`); Inventarios recibe el mismo dato.
- La segunda la sabe Contabilidad, no el módulo. La pregunta `contabilidad.saldos_de_auxiliares` gana un campo opcional, `comprasReversadasDespues` (ids de documentos), solo con propósito de cuadratura. Así no se crea una dependencia circular entre módulos.
- Va **en el mismo commit** que la partida: si no, una compra anulada antes de armar llegaría a la apertura en cero y el Haber dejaría la puente en −10,000.
- **Prueba obligada:** compra con partida propia del 10/02, por Q10,000, anulada el 05/03 por error de captura con febrero abierto. El mayor y la puente dan 0 en febrero y en marzo.
- **Queda fuera:** Cuentas por pagar cuenta esa misma compra en febrero (Q11,200 de diferencia). Ya pasa hoy y lo corrige **CT-ORI-t**. (Cerrado: DEMO-6j la explica en las Cuadraturas y CT-ORI-ST lo probó.)

La bandeja «Por capitalizar» y la de «Por recibir» no cambian: ahí una compra anulada sigue sin verse.

#### Devolver una línea de una compra anulada

Activos fijos ya lo rechaza (AF-3d). En Inventarios, `devolver-linea-a-la-bandeja.ts` solo lo descubre si hay que volver a poner la marca. Se rechaza siempre, con 422 `compra_anulada`: «La compra de esta línea está anulada, por eso no se puede devolver a la bandeja.»

### 4. Lo que se anula antes o junto con la compra (CT-ORI-h2 y h3)

Se aplica la regla de la sección 2 a las líneas del último estado recogido. Los montos son un ejemplo de Q11,200.00:

| Se anula | Debe | Haber |
|---|---|---|
| Pago con cheque o transferencia | Banco | Proveedores |
| Pago en efectivo, de pagos por aplicar o a la cuenta de apertura | Transitoria | Proveedores |
| Ajuste de una nota (pérdida o traslado) | Proveedores | Transitoria |
| Ajuste por diferencia (ingreso) | Transitoria | Proveedores |
| Reintegro depositado | Proveedores | Banco |
| Retiro de efectivo para pagos | Banco | Transitoria |
| Retiro liquidado que se reabre | Transitoria | Banco (lo devuelto) |
| Comprobante de Caja chica con documento | Caja chica | `documentos_por_asignar` |
| Vale de gasto | Caja chica | Transitoria |
| Gasto de Cuentas por liquidar con documento | `anticipos_por_liquidar` | `documentos_por_asignar` |
| Gasto sin documento | `anticipos_por_liquidar` | Transitoria |
| Recepción de una compra que estaba en la puente | Puente de inventario | Inventario |
| Recepción de una compra llevada a gasto | Transitoria | Inventario |
| Cheque o nota de Bancos sin otro módulo | Banco (o al revés en un crédito) | Transitoria |
| Transferencia entre cuentas | La cuenta de origen | La de destino |

**Pago con cheque anulado sin inverso.** El diseño anterior suponía que Cuentas por pagar cuenta ese pago hasta el día de anularlo. **El código dice otra cosa:** `fechaDeAnulacionDelPago` le pone la fecha del pago y la consulta al corte ya no lo cuenta nunca. Bancos y Cuentas por pagar lo olvidan juntos: las dos líneas son retroactivas.

| Se anula | Partida |
|---|---|
| Después de armar | Debe Banco 11,200 / Haber Proveedores 11,200, con la fecha de la anulación |
| Antes de armar | Ninguna: la apertura ya no trae el cheque ni el pago |
| Después de armar, y la apertura se rearma | La primera se anula y no queda ninguna |

Ya no sale la partida «Debe transitoria / Haber Proveedores», que habría dejado Proveedores con Q11,200 de más. Por eso, el texto «se salda contra Puente de apertura» solo lo lleva el pago a la cuenta de apertura. **Lo confirma `contador-guatemala` antes de programar h2** (sección 12, V-1).

**Devuelto a la bandeja** (clase retroactiva; comprobante de Q11,200 con documento):

| Se devuelve | Partida |
|---|---|
| Después de armar | Debe Caja chica 11,200 / Haber `documentos_por_asignar` 11,200 |
| Antes de armar, o al rearmar | Ninguna: la apertura ya lo trae sin asignar |
| Después de armar, y luego se anula la compra | La anterior y, por la compra, Debe `documentos_por_asignar` 11,200 / Haber lo de la sección 3: esa cuenta queda en 0 |

**Nota bancaria corregida (CT-ORI-h3, en su propio commit).** Siempre se mide contra lo que trae la apertura. Nota de débito de Q1,000:

| Caso | Partida |
|---|---|
| Corregida a Q1,200 después de armar | Una, por la diferencia y con la fecha de la corrección: Debe transitoria 200 / Haber Banco 200 |
| Corregida antes de armar | Ninguna: la apertura ya trae Q1,200 |
| Corregida otra vez, a Q1,500 | Se reversa la anterior y se asienta Debe transitoria 500 / Haber Banco 500: el banco baja Q500 en total |
| Solo cambia la fecha, y sigue antes de F | Ninguna |
| La fecha pasa a F o después, corregida después de armar | Contraria con la fecha de la corrección: Debe Banco 1,000 / Haber transitoria 1,000. La nueva, contra su concepto y con su fecha |
| La misma, corregida antes de armar | Solo la nueva: la apertura ya no trae la nota |
| Corregida a Q1,200 después de armar y luego anulada | Se reversa la de Q200 y se asienta Debe Banco 1,000 / Haber transitoria 1,000: el banco queda en 0 |
| Corregida a Q1,200 antes de armar (o rearmada después) y luego anulada | Debe Banco 1,200 / Haber transitoria 1,200 |

- La partida nueva de una nota que pasó a F o después **sí** es el alta de su origen, y no lleva la marca `de_lo_recogido`. Si se vuelve a corregir sin salir de ese lado, la contraria se queda y solo cambia la nueva, como hoy.
- Asignar a un ciclo de Cultivos el costo de una nota recogida y ya corregida sigue tratándola como recogida por la apertura.

**Movimiento eliminado o cheque blanqueado.** Clase retroactiva, con la misma partida. Bancos no cambia sus permisos ni sus rechazos.

**Límites.**

- **Enlace o categoría del proveedor cambiados después de armar.** La contraria usa la cuenta de hoy y la apertura, la de ese día: quedan dos cuentas con saldo contrario. La salida es rearmar la apertura. El caso y su prueba van en **CT-ORI-m**.
- Un documento en otra moneda usa los quetzales de su registro. La diferencia por el tipo de cambio ya la lleva el cierre cambiario.
- Los saldos iniciales de Cuentas por pagar no son compras y quedan en el detalle visible. La apertura los recoge aunque F sea igual a E.

**Cuadratura de Cuentas por pagar.** Con propósito de cuadratura, si no hay saldos informa una línea `proveedores` en cero, sin tercero. Así una diferencia en el mayor sale a la vista. En la apertura no la informa. Entra en CT-ORI-h1.

### 5. Armar y rearmar la apertura

**Regla.** Al cancelar la apertura **se anulan todas las partidas** de cada hecho que tenga alguna `de_lo_recogido`, reversas primero, con su rastro en la auditoría. Al armar, por primera vez o de nuevo, vuelven a evaluarse, por orden de llegada y con la hora nueva:

- los hechos de esas partidas, sean de una anulación, de una corrección bancaria o de una devolución a la bandeja;
- las clasificaciones, como hoy;
- las anulaciones y correcciones de algo recogido **sin partida**: `anterior_al_inicio`, `sin_partida`, las `pendiente` por falta de apertura y las `con_error` de la sección 6. Así se corrigen la demo y las bases de desarrollo;
- nunca las que el contador marcó como resueltas.

| Caso | Tras rearmar |
|---|---|
| Compra, pago con inverso u otro registro por fecha | La misma partida, con número nuevo |
| Lo retroactivo (recepción, cheque sin inverso, devuelto a la bandeja, nota bancaria corregida, Cultivos antes de E) | Sin partida: la apertura nueva ya lo trae como quedó |
| Descartada en Activos fijos antes de anular la compra | La apertura nueva la trae descartada: el Haber pasa a la transitoria (de 0 a −10,000) y el descarte queda sin partida |
| Descartada en Inventarios antes de anular la compra, con fecha de F en adelante | Igual que antes: el descarte cuenta por su fecha, la apertura sigue trayendo la línea en la puente y la accesoria se vuelve a reversar |
| Bien de control deshecho después de armar y compra anulada | La apertura nueva la trae en la puente: la transitoria pasa de −10,000 a 0 |
| Registrada tarde y anulada | El alta pasa a `anterior_al_inicio` y la anulación se asienta como la de una recogida |

- **Los saldos quedan iguales, salvo que haya cambiado la clasificación de la línea.** Ahí cambia la transitoria, y es lo correcto: la apertura nueva trae otra cosa. Si el contador ya la había saldado a mano, tendrá que ajustar su partida.
- **Por qué regenerar y no conservar.** Conservar falla cuando cambió la línea o cuando el módulo ya olvidó el registro, y obligaría a dos caminos. Es seguro: `CancelarAperturas` ya exige que todos los meses desde F estén abiertos.
- **Registrada tarde y anulada.** `registradasTarde` suma las altas anteriores a F, `contabilizado`, sin partida vigente, y su anulación. Se anulan la original y su reversa, si siguen vigentes. Trae también su `moduloQueInforma`, para que `exigirModulosActivos` detenga el rearme si ese módulo está apagado: sin eso, Proveedores quedaría en +11,200 sin contrapartida.
- **`planilla.anticipo_anulado`** entra en la misma regla desde h1. Su saldo sale igual, porque la partida del contador no se cancela.
- **Mover F.** Con la apertura armada, `InicioConPartidas` rechaza el cambio si hay partidas contabilizadas, y la de una anulación cuenta. Al reabrir la carga esas partidas se anulan y las anulaciones nuevas quedan `pendiente`: ya no lo impiden.

**Lo que el contador resolvió a mano.** La vista previa (`VistaPreviaDeAperturas`) lista cada caso marcado como resuelto (qué, fecha y monto, si se puede ver) y dice: «La apertura nueva ya puede traer este cambio. Revise la partida que hizo y anúlela si quedó repetida.» Avisa también si hay partidas manuales en la transitoria. No bloquea; con casos en la lista pide un motivo al armar:

- al cerrar la carga, con el mecanismo que ya existe: `RevisarCierreDeCarga` suma un hallazgo `pide_motivo` y el motivo queda en el historial de la carga;
- en `ArmarAperturasDelInicio` y al cambiar el inicio, con un campo `motivo`; si falta, 422 `motivo_para_armar_requerido`. Queda en la auditoría de `contabilidad.inicio`.

**Qué muestra la cuadratura de un mes intermedio abierto.** Lo de clase «por fecha» cuadra en todos los meses. Lo retroactivo no, entre armar y el mes de la anulación. En el ejemplo de Cultivos (saldo de Q25,000.00, labor de Q800.00 del 10/01/2027, E y F el 01/02/2027, anulada el 05/03/2027):

| Corte | Mayor | Cultivos | Diferencia |
|---|---:|---:|---:|
| 28/02/2027 | 25,800.00 | 25,000.00 | 800.00 |
| 31/03/2027 | 25,000.00 | 25,000.00 | 0.00 |

No se fecha la partida en F para ocultarla, porque cambiaría un mes que quizá ya se informó. **La revisión del cierre la explica** (desde h2, con el primer caso retroactivo): junto a la diferencia dice qué registro fue, cuándo se anuló y por cuánto, y propone un motivo que el usuario puede cambiar: «Registro anterior al inicio, anulado el 05/03/2027; se corrigió ese día.» El monto sale de las líneas de las partidas `de_lo_recogido` retroactivas posteriores al corte; si no cubre toda la diferencia, muestra aparte lo que falta explicar. No se limita al ejercicio: con F el 01/12/2026 y la anulación en enero de 2027, el cierre de diciembre también la muestra, para que el contador decida si la ajusta.

### 6. Detalle visible, por omisión y en el motor (CT-ORI-h1)

Toda anulación o corrección de algo recogido cuya regla todavía no sepa qué hacer queda `con_error`, código **`anulacion_de_lo_recogido_por_revisar`**, y sale en la bandeja y en la revisión del cierre: «Se anuló {qué} del {fecha}, por Q{monto}, que ya estaba en la apertura. Pida al contador una partida que lo corrija y después márquelo como resuelto.» En una corrección, «Se corrigió…». El monto se omite si el evento no lo trae o si es de lectura reservada. Cada paso siguiente reemplaza su caso.

- **No sale** si la apertura ya lo trae como quedó: anulado antes de F y antes de armar, o retroactivo y antes de armar. La clase de cada evento se declara en una tabla del motor; sin clase declarada, sale.
- **Incluye** el anticipo de planilla anulado desde Bancos, que hoy pasa sin aviso (`siLoRecogioLaAperturaDe` devuelve `undefined`), y la nota bancaria corregida, hasta h3.
- **Entre h1 y h3** también quedan así Cuentas por pagar, Caja chica, Cuentas por liquidar, recepciones, Bancos y labores.
- `ResolverHecho` acepta hoy solo el código del anticipo: se agrega este. Exige motivo y deja auditoría, con el mismo permiso. «Marcar como resuelto» va en servidor y pantalla, en h1.

| Módulo | Qué queda en detalle visible | Paso que lo asienta |
|---|---|---|
| Planilla | Planilla, pago, abono, deuda, reintegro, retiro, condonación, declaración del IGSS y pago de ISR anulados; anticipo anulado desde Bancos | **CT-ORI-p** |
| Cultivos | Todo menos las labores: cargos, asignaciones, repartos, pérdidas, aplicaciones, cosechas, cierres, rentas | **CT-ORI-q** |
| Multimoneda | Cierre cambiario anulado | **CT-ORI-r** |
| Inventarios | Salidas, ajustes, traslados, deterioro y saldos iniciales | CT-ORI-r |
| Caja chica y Cuentas por liquidar | Fondo, reposición, arqueo, anticipo y liquidación | CT-ORI-r |
| Cuentas por pagar | Saldos iniciales | CT-ORI-r |
| Activos fijos | Nada: CT-ORI-c ya impide deshacer lo recogido | — |

**Las labores de Cultivos sí llevan partida** en CT-ORI-h3, porque las tres pruebas de CU-9d la piden: Debe transitoria / Haber `cultivos_en_proceso` (o la cuenta de su destino) por Q800.00.

**Plazo de p, q y r:** antes del primer cliente que use ese módulo con Contabilidad, aunque F sea igual a E. Ninguno es condición de la primera demo.

*Precisión (2026-12-25, CT-ORI-q):* «aunque F sea igual a E» no aplica a Cultivos: su saldo inicial no se puede anular con la apertura armada y no deja registrar nada más anterior a E, salvo el reparto de la bolsa común de un período de planilla anterior a E (ver «CT-ORI-q hecho»).

### 7. Eliminar una compra recogida se rechaza

**Migración `0033_ct_ori_h_compra_en_la_apertura`.** Un disparador, no una consulta de la aplicación: `contabilidad.fecha_de_inicio` responde nulo con el módulo apagado.

- **Función** `contabilidad.proteger_compra_de_la_apertura()`, `security definer`, `search_path` terminado en `pg_temp` (R-6) y sin `execute` para `public`. Disparador `after delete` por fila en `libro_de_compras.documentos`. Contabilidad suma `libro-de-compras` a su `usaTablasDe`: hoy solo llega a esa tabla a través de Activos fijos.
- **Primero, el borrado completo:** si la fila de `core.empresas` **o la de `core.cuentas`** ya no existe, no protege nada. Se mira antes de tomar el candado. `documentos.cuenta_id` también borra en cascada, y el orden de las cascadas no lo decide este diseño.
- **Rechaza** si la apertura está armada (`iniciada_en` no nulo), la fecha de efecto (la mayor entre la emisión y E) es anterior a F y la compra se registró antes de armar: `ocurrido_en` de su evento (o, si no lo hay, `creado_en`), salvo que su hecho tenga `apertura_vista = iniciada_en`.
- **Deja pasar** una compra registrada tarde, la apertura sin armar y la carga reabierta.
- **No se reutiliza `exigir_fuera_de_la_apertura`:** esa función deja pasar si el documento tiene una partida vigente, y una compra recogida puede tener una accesoria.
- **Concurrencia:** toma el candado `contabilidad.contabilizar:<empresa>`, como la `0027`, para no eliminar mientras otra transacción arma.
- **Error:** `AR011`, código `compra_incluida_en_la_apertura`, en `errores-de-origen-protegido.ts` (422). Texto acordado: «La apertura de la contabilidad ya incluye esta compra, por eso no se puede eliminar. Anúlela y escriba el motivo: la contabilidad se corrige con la fecha de la anulación.»

**Datos existentes.** No hay clientes. En la demo y las bases de desarrollo, las compras recogidas ya anuladas quedaron sin partida; se corrigen al reabrir y cerrar la carga, porque el rearme ahora también las vuelve a evaluar.

**RLS, permisos, configuración y Excel:** sin cambio y sin claves nuevas. Que exista la partida, su fecha, el rechazo y el motivo al rearmar son reglas fijas; lo que la empresa elige son las cuentas de cada enlace. **Auditoría:** cada reversa y cada partida anulada al rearmar dejan su entrada en `contabilidad.partidas`, como hoy.

**Módulos apagados.**

- *Contabilidad:* los eventos se guardan y las partidas salen al reprocesar, con la fecha de la anulación o el primer día abierto.
- *Los demás, al anular:* los montos salen del evento guardado, y la cuenta depende de quién informó **al armar**, no de quién está encendido hoy.
- *Los demás, al rearmar:* se detiene si falta uno que informaba, como hoy, y ahora también por las registradas tarde ya anuladas.

### 8. Archivos que cambian

| Parte | Archivos |
|---|---|
| Datos (h1) | `hechos.tablas.ts`, `inicios.tablas.ts` y `partidas.tablas.ts` de Contabilidad, migración `0032`, `apertura/armar-aperturas.ts` |
| Motor (h1) | `hechos/salida-de-la-apertura.ts`, `procesador-de-evento.ts`, `cancelador-de-partidas.ts` (reversar siempre), `buscador-del-origen.ts` (el alta sale a su clase; excluye lo `de_lo_recogido`), `buscador-de-alta-pendiente.ts`, `salida-resuelta.ts`, `reprocesar-hechos.ts`; `contabilidad/dominio/hechos/plan-de-hecho.ts`; nuevos `dominio/hechos/auxiliares-de-la-apertura.ts` y `partida-contraria.ts` |
| Detalle visible (h1) | `hechos/resolver-hecho.ts`, `dominio/hechos/errores-de-hechos.ts`; en el cliente, la bandeja con «Marcar como resuelto» |
| Compra (h1) | `reglas/libro-de-compras-bajas.ts`, nuevo `reglas/libro-de-compras-recogida.ts`, nuevo `dominio/hechos/puente-al-corte.ts` (dónde estaba la línea) |
| Puentes (h1) | `activos-fijos/infraestructura/persistencia/{puente-de-compras.drizzle,salidas-al-corte}.ts`, `inventarios/infraestructura/persistencia/lecturas-para-contabilidad.drizzle.ts`, `core/contratos/contabilidad.contratos.ts` y quien pregunta los saldos |
| Rearme (h1) | `apertura/{cancelar-aperturas,rearmar-clasificaciones,vista-previa-de-aperturas,revisar-cierre-de-carga,modulos-apagados}.ts`, `hechos/reprocesar-clasificaciones.ts`, `inicio/{guardar-inicio,armar-aperturas-del-inicio}.ts`, `contabilidad/infraestructura/persistencia/consultas-de-apertura.drizzle.ts`; en el cliente, la lista y el motivo |
| Regenerar (h1) | `cierre/regenerar-periodo.ts` y `dominio/cierre/errores-de-cierre.ts` |
| Eliminar y devolver (h1) | Migración `0033`, `contabilidad/modulo.ts` (`usaTablasDe`), `core/compartido/infraestructura/errores-de-origen-protegido.ts`, `inventarios/aplicacion/casos-uso/recepciones/devolver-linea-a-la-bandeja.ts` |
| Cuadratura (h1) | `cuentas-por-pagar/aplicacion/casos-uso/saldos-iniciales/responder-saldos-de-auxiliares.ts` |
| h2 | `reglas/cuentas-por-pagar-{pagos,ajustes,reintegros,retiros}.ts`, `reglas/caja-chica-comprobantes.ts`, `reglas/cuentas-por-liquidar-gastos.ts`, `reglas/inventarios-anulacion.ts`; la explicación en `cierre/hallazgos-de-cuadratura.ts` y su motivo propuesto en el cliente |
| h3 | `reglas/bancos-{bajas,movimientos,transferencias}.ts`, `reglas/cultivos-jornales.ts` |

`procesador-de-evento.ts` está al límite de tamaño: la rama de lo recogido va en su propia clase.

### 9. Orden de los commits

**CT-ORI-h1**

1. Funciones puras: clase y dueño de cada línea, llave para compensar, contraria y dónde estaba la línea, con sus pruebas. No cambian el comportamiento.
2. Migración `0032` y sus datos: `despuesDeArmar` con `apertura_vista`, los módulos que respondieron y la marca que excluye `BuscadorDelOrigen`. Con la prueba de dos conexiones.
3. Detalle visible en el motor, `pendiente` sin la apertura armada y «Marcar como resuelto» en el servidor.
4. Compra y nota: regla, reversa de las accesorias y conteo de las dos puentes. **Juntos.**
5. Rearme: lo de la sección 5, con la registrada tarde y anulada, la lista de lo resuelto a mano y el motivo. **No se une nada de h1 sin este:** rearmar contaría dos veces.
6. Migración `0033`: eliminar se rechaza.
7. Lo menor: Inventarios rechaza devolver la línea de una compra anulada, Cuentas por pagar informa su cuenta en cero y el mensaje al regenerar un mes.
8. Pantallas: «Marcar como resuelto», la lista de la vista previa y el motivo.

**CT-ORI-h2:** (9) Cuentas por pagar; (10) Caja chica y Cuentas por liquidar, anulado y devuelto; (11) recepciones de Inventarios; (12) la explicación en la revisión del cierre, servidor y pantalla. Se une completo.

**CT-ORI-h3:** (13) anular y eliminar en Bancos, con la transferencia; (14) corregir una nota bancaria; (15) labores de Cultivos.

### 10. Pruebas

Contra PostgreSQL. Con E el 01/01/2027 y F el 01/02/2027, salvo donde se diga. **Cada una revisa todas las cuentas y la cuadratura de cada mes entre F y la anulación**, no solo la del último.

**CT-ORI-h1**

1. **Compra:** las diez filas de cifras y las nueve de clasificación de la sección 3 (la de recepción, en h2). Compra capitalizada en parte (4,000 al activo y 6,000 en la puente), con el costo anulado después: puente 0. Compra con líneas mezcladas (gasto, activo e inventario) y una descartada. Las tres causas; mes de la anulación cerrado (primer día abierto).
2. **Momento:** anulada antes de F y antes de armar, con y sin crédito y con retención: ninguna partida. Anulada de F en adelante, antes y después de armar. Anulada el mismo día en que se arma. Apertura armada con F futura y anulación anterior a F: partida en F.
3. **Dos conexiones:** anular mientras otra transacción arma, y reprocesar después: cuenta como posterior a armar. También un descarte. Límite aceptado: el módulo compara su propia hora, así que un mes intermedio puede mostrar diferencia hasta rearmar; el saldo final es correcto.
4. **Accesorias:** descarte en febrero y anulación en marzo, por error de captura y con febrero abierto: febrero sin diferencia. Descarte de Inventarios a gasto en el mismo ejercicio (todo en 0) y en uno cerrado (ajustes −10,000). Regenerar febrero, rechazado con el mensaje nuevo; regenerar marzo, igual que antes.
5. **Con partida propia:** compra del 10/02 anulada el 05/03 por cada causa, en Activos fijos y en Inventarios: las puentes cuadran en febrero y en marzo.
6. **Notas:** marcada y sin aplicar; descartada y devuelta (transitoria +1,000); sin marca, aplicada antes de F y quitada (0); sin marca, aplicada después de armar y quitada (+1,000).
7. **Rearme:** compra anulada y tres rearmes seguidos: los saldos no cambian. Descartada después de armar y anulada, en Activos fijos (transitoria de 0 a −10,000) y en Inventarios (sin cambio). Bien de control (de −10,000 a 0). Registrada tarde y anulada, con su mes abierto y cerrado: Proveedores 0; con Cuentas por pagar apagada, el rearme se detiene. Reproceso tras un rearme con el hecho `con_error` por falta de enlace. Compra anulada antes de este paso y sin partida: se corrige al rearmar.
8. **Sin apertura armada:** anular con la carga reabierta (`pendiente`, con su razón) y volver a cerrar; anular, reabrir y mover F hacia atrás y hacia adelante; más pendientes que una página no detienen a los demás.
9. **Módulos y errores:** Activos fijos o Inventarios apagado al armar y encendido después: transitoria. Un rol sin clase da error. Sin enlace de la transitoria, `con_error` y la compra queda anulada; al enlazar y reprocesar, una sola partida. Contabilidad apagada al anular y encendida después. Reprocesar dos veces no repite. Otra empresa de la misma cuenta, sin cambios.
10. **F = E:** ninguna compra es recogida; anular se comporta como hoy.
11. **Eliminar:** rechazado con Contabilidad activa y apagada, también con una accesoria; permitido sin apertura armada, con la carga reabierta y si se registró tarde; eliminar mientras otra transacción arma. Borrar la empresa y borrar la cuenta, con una compra recogida y apertura armada, con una accesoria y con Contabilidad apagada.
12. **Detalle visible:** un caso por módulo, con el anticipo anulado desde Bancos y la nota corregida; resolver exige motivo y deja auditoría; el cierre lo cuenta hasta entonces; otra empresa no lo ve. Al rearmar, la lista de lo resuelto a mano y el motivo obligatorio, por los tres caminos.

**CT-ORI-h2**

13. **Con la compra:** gasto de Q11,200 pagado con cheque antes de F; se anulan el pago y la compra: Proveedores y Banco en 0. Con comprobante de Caja chica: el fondo sube 11,200 y `documentos_por_asignar` queda en 0. Con gasto de Cuentas por liquidar, igual. Con recepción: inventario y puente en 0. Recepción con un recálculo recogido, anulada después: inventario en 0.
14. **Fechas de los eventos:** un comprobante y un gasto de enero anulados en marzo, antes y después de armar: la partida es de marzo y febrero cuadra. Un ajuste arrastrado por un pago anulado sin inverso.
15. **Devuelto a la bandeja,** en los dos módulos: antes de armar, después, rearmado y luego anulada la compra.
16. **Cheque sin inverso:** los tres casos de su tabla. Pago a la cuenta de apertura.
17. **Cierre:** la diferencia de un mes intermedio sale explicada y con el motivo propuesto; con otra diferencia mezclada, muestra lo que falta explicar. F el 01/12/2026 y anulación en enero de 2027: la muestra el cierre de diciembre.

**CT-ORI-h3**

18. **Bancos:** cheque de Q500 de antes de F anulado después, con inverso y sin él: Banco +500, transitoria −500; movimiento eliminado; transferencia recogida eliminada, con **exactamente una** partida.
19. **Nota corregida:** las ocho filas de su tabla; regenerar el mes de la partida nueva sin repetir la contraria; asignar a un ciclo el costo de una nota recogida y corregida; una nota de F en adelante corregida a una fecha anterior, antes de armar, y anulada después.
20. **Cultivos:** las tres de CU-9d. Anulada antes de armar: apertura de Q25,000.00, sin partida. Anulada el 05/03/2027: apertura de Q25,800.00, partida de Q800.00 y febrero con Q800.00 de diferencia, explicada. Rearmada: Q25,000.00, con esa partida anulada.

### 11. Convivencia

| Paso | Efecto |
|---|---|
| **CT-ORI-m** | Va después. Sus columnas `rol` y `llave` se llenan solas, porque la partida pasa por `ArmadorDeLineas`. Su migración quedó en la `0034`. Suma el caso del enlace cambiado después de armar |
| **CT-ORI-n** | Reclasificar un movimiento recogido sigue sin partida. Comparte `reglas/bancos-movimientos.ts`: va después de h3 |
| **CT-ORI-i** | Sin cruce, salvo la vista previa de la apertura |
| **CT-ORI-j y CT-ORI-t** | Cambian `costoSql` y la cancelación de lo que tiene partida propia. Entre los dos queda una sola regla |
| **CT-ORI-s** | Cambia de dónde sale `periodoDeclarado`; las filas de cifras no cambian |
| **CT-ORI-l** | Sin cruce |
| **INV-5d y siguientes** | Resuelto por P-1: las accesorias se deshacen, como dice su punto 8 |
| **CU-5g, CU-9d** | Sin cruce de archivos; h3 cubre las tres pruebas de CU-9d |
| **Otra rama con migración de Contabilidad** | El número lo da el orden de unión: se borran el SQL, su snapshot y su entrada, y se genera otra vez con `bd:generar` |

**Aplazado sin dar cifras malas ni perder datos:** un aviso, al anular, de que la compra estaba en la apertura; y filtrar la bandeja por el código nuevo.

### 12. Preguntas y validación

**Respondidas el 2026-12-23** (detalle en la respuesta del representante, abajo): P-1, las accesorias se reversan; P-2, al rearmar se anula y se vuelve a hacer; P-3, descripción por línea; P-4, CT-ORI-s aparte; P-5, h1, h2 y h3 con el detalle visible en h1; P-6, la diferencia bancaria en una sola partida; P-7, con la fecha de la anulación y explicada en el cierre.

**Por releer `contador-guatemala`, solo lo que cambió:**

| # | Qué | Antes de |
|---|---|---|
| V-1 | **Cheque anulado sin inverso.** Cuentas por pagar también olvida el pago en todos los cortes, así que anulado antes de armar no lleva partida. Reemplaza el caso que se saldaba contra Puente de apertura (hallazgo 8 del contador y punto 3 de la respuesta) | h2 |
| V-2 | El módulo apagado al armar manda a la transitoria **toda** línea cuyo saldo informaba él, también Proveedores; el IVA conserva su cuenta | h1 |
| V-3 | Las tablas de clases, de fechas por evento y de rearme (secciones 2 y 5) | h1 |
| V-4 | Las tablas de lo devuelto a la bandeja y de la nota bancaria corregida (sección 4) | h2 y h3 |

### 13. Qué se hizo con cada hallazgo

Se incorporaron todos, salvo lo que esta tabla dice que cambió de forma o de paso.

| Hallazgo | Qué se hizo | Por qué |
|---|---|---|
| Contador 4 y técnica 1 (compra con partida propia) | Lo mínimo en h1; la regla de fondo, en CT-ORI-t | Afecta a todas las compras y toca CT-ORI-j. Lo decidió el representante |
| Contador 8 (cheque sin inverso contra Puente de apertura) | **No se programa ese caso.** El texto queda para el pago a la cuenta de apertura, y el rol ya tiene clase | Parte de un dato del diseño anterior que el código desmiente (sección 4). Vuelve al contador como V-1 |
| Contador 11 y P-4 (IVA de un mes declarado) | CT-ORI-s; aquí, la aclaración y la ayuda | Afecta a toda compra |
| Técnica 4 (puente con el módulo apagado) | Ampliado a todas las cuentas que informa un módulo | El motivo es el mismo: la apertura no trajo ese saldo |
| Técnica 5 (carrera) | Se guarda qué apertura vio el hecho. **Se descarta** tomar el candado antes de cambiar el registro | Obligaría a los demás módulos a conocer el candado de Contabilidad y a tomarlo siempre primero |
| Técnica 12 (enlace cambiado) | Límite escrito; el caso pasa a CT-ORI-m. **Se descarta** leer la cuenta de la línea de la apertura | Las líneas todavía no guardan su rol: eso lo agrega CT-ORI-m |
| Técnica 17 c (corrección bancaria aparte) | Commit propio dentro de h3, no otro paso | Lo decidió el representante |
| Técnica 6 (marca de accesoria) | Columna `partidas.de_lo_recogido` | Una corrección puede dejar dos partidas del mismo evento, y solo una es de lo recogido: volver a planear no las distingue |

### Respuesta del representante del usuario (2026-12-23): CT-ORI-h, P-1 a P-7 y hallazgos de la revisión

Nada queda para el dueño. En lo contable se sigue a `contador-guatemala` y en los datos, a `arquitecto-de-datos`; no hay desacuerdo entre ellos. El diseño se aprueba **con correcciones**: sus hallazgos se incorporan antes de programar el paso que toca cada uno, y el contador vuelve a leer solo las tablas que cambien. Donde esta respuesta y el diseño difieran, rige esta respuesta.

**1. P-1 = sí. Las partidas accesorias se deshacen con la compra.**

- Si la compra la recogió la apertura, sus partidas de descarte, devolución o cambio de marca se **reversan con la fecha de la anulación**, aunque su mes siga abierto. El bien de control no se reversa: su origen es el costo y no la compra.
- Reemplaza la decisión 9 de CT-ORI-g y retira los puntos (1) y (2) de la fila de CT-ORI-h. Coincide con INV-5d, punto 8. Los tres resultados de la tabla de la decisión 9 no cambian.
- **Regenerar un mes:** se acepta que febrero no se pueda regenerar si una de sus partidas se reversó en marzo; la regla `reversa_en_otro_periodo` ya existe. El mensaje debe decir qué partida es, en qué mes está su reversa y que el cambio se hace con una partida manual. Se prueba regenerar febrero y marzo.
- **Fijo:** qué se deshace. Si se pudiera elegir, la puente no llegaría a cero.

**2. P-2 = sí. Al rearmar, la partida se anula y se vuelve a hacer.**

- Cambia la frase «al rearmar, la partida se conserva» de CT-ORI-d, decisión 3, y la equivalente de la fila de CT-ORI-h.
- Se corrige la justificación: los saldos quedan iguales **salvo que haya cambiado la clasificación de la línea**. En ese caso cambia la transitoria, y es lo correcto.
- El rearme incluye también:
  - las partidas nacidas de una corrección bancaria o de una devolución a la bandeja;
  - las anulaciones de algo recogido que quedaron sin partida, como las de la demo y las bases de desarrollo;
  - la compra registrada tarde y ya anulada, que pasa por la revisión de módulos apagados.
- **Lo que el contador resolvió a mano:** la vista previa lista cada caso (qué, fecha y monto, si se puede ver) y dice: «La apertura nueva ya puede traer este cambio. Revise la partida que hizo y anúlela si quedó repetida.» También avisa si hay partidas manuales en la transitoria. No bloquea; con casos en la lista, pide un motivo al armar, porque se puede contar dinero dos veces.

**3. P-3 = sí. Cada línea lleva su descripción.**

- Dice qué es y contra qué se salda: gasto, ajustes de ejercicios anteriores, retención por revisar o Puente de apertura (el cheque sin inverso anulado antes de armar). No cita artículos de ley.
- Las líneas de la transitoria se compensan por una llave propia (concepto, origen y monto), **antes** de poner la descripción. La retención nunca se junta con el costo.

**4. P-4 = sí. CT-ORI-s, paso propio y obligatorio antes del primer cliente en producción.**

- Decide que **la declaración se presentó**, no que el período esté abierto hoy. Reabrir un mes para corregirlo no borra esa declaración.
- Vale para toda compra y nota, con `libro-de-compras.periodos.control_de_declarados` encendido o apagado.
- El diseño dice cómo se salda `iva_por_rectificar` al presentar la rectificación.
- **Nota de crédito anulada** (el crédito aumentaría): su tratamiento lo dictamina `contador-guatemala`, con el texto oficial del art. 20 de la Ley del IVA, antes de programar CT-ORI-s. Mientras tanto, la ayuda pide que el contador lo revise y no promete que ese IVA se recupere.
- **Fijo:** la regla. **Configurable:** la cuenta, por su enlace.

**5. P-5 = sí a partirlo, con otro orden.**

| Paso | Contenido | Cuándo |
|---|---|---|
| **CT-ORI-h1** | Motor, compras y notas, puentes, rearme, rechazo al eliminar y **detalle visible en todos los módulos**, con «Marcar como resuelto» en servidor y pantalla | Antes del primer cliente en producción |
| **CT-ORI-h2** | Cuentas por pagar, Caja chica, Cuentas por liquidar y recepciones | Igual |
| **CT-ORI-h3** | Bancos y labores de Cultivos. La corrección de notas bancarias, en su propio commit | Igual |
| **CT-ORI-p** | Planilla | Antes del primer cliente que use Planilla con Contabilidad |
| **CT-ORI-q** | Lo demás de Cultivos | Antes de la primera empresa con Cultivos cuya contabilidad empiece después que la empresa |
| **CT-ORI-r** | Multimoneda, Inventarios, fondos y anticipos, y saldos iniciales de Cuentas por pagar. Se puede partir por módulo | Antes del primer cliente que use cada módulo con Contabilidad |
| **CT-ORI-s** | IVA de un mes declarado y reabierto (punto 4) | Antes del primer cliente en producción |
| **CT-ORI-t** | Compra con partida propia anulada en un mes posterior (punto 8) | Antes del primer cliente en producción |

- **El detalle visible va en el motor y por omisión.** Toda anulación o corrección de algo recogido cuya regla todavía no sepa qué hacer queda `con_error`, visible en la bandeja y en el cierre. Cada paso siguiente reemplaza su caso.
  - Incluye el anticipo de planilla anulado desde Bancos.
  - Incluye la nota bancaria corregida, que hoy asienta una cifra mala: hasta h3 queda `con_error`.
- El plazo de p, q y r es el que ya fijó CT-ORI-d, decisión 3. No depende de que F sea posterior a E: los saldos iniciales los recoge la apertura aunque las dos fechas sean iguales.
- Ninguno de los pasos p a t es condición de la primera demo.

**6. P-6 = sí. Nota bancaria corregida.** Rige el dictamen del contador:

- **De Q1,000 a Q1,200:** una sola partida por la diferencia, con la fecha de la corrección: Debe transitoria 200 / Haber Banco 200.
- **Corregida antes de armar:** sin partida.
- **Dos correcciones seguidas** se miden siempre contra lo que trae la apertura. De Q1,000 a Q1,200 y luego a Q1,500, el banco baja Q500 en total.
- **Si la fecha pasa a F o después:** el movimiento nuevo va a su concepto con su fecha, y la contraria (Debe Banco 1,000 / Haber transitoria 1,000), con la fecha de la corrección.
- **Al anularla,** se usa el último valor que recogió la apertura, no el del registro original.

**7. P-7 = sí. Lo que el módulo olvida en todos los cortes se fecha el día de la anulación.**

- En el ejemplo, febrero muestra Q800.00 y marzo queda en 0. Vale también para lo devuelto a la bandeja en Caja chica y Cuentas por liquidar.
- La **revisión del cierre** muestra la explicación junto a la diferencia: qué registro, cuándo se anuló y por cuánto. Propone el motivo, que el usuario puede cambiar. Si eso no explica toda la diferencia, muestra aparte lo que falta explicar.
- Si la anulación cae en otro ejercicio, el cierre del anterior también la muestra, para que el contador decida si la ajusta.
- Antes de unir, se resuelve la carrera entre anular y armar, con su prueba de dos conexiones.

**8. Compra con partida propia anulada en un mes posterior.**

- **En h1:** las dos puentes cuentan por la fecha de la anulación solo lo que recogió la apertura y lo que se reversó. Una compra cuya partida se **anuló** sigue sin contarse. Se prueba la cuadratura de febrero y de marzo, en Activos fijos y en Inventarios.
- **CT-ORI-t:** corrige la diferencia que Cuentas por pagar ya tiene hoy (Q11,200 en el ejemplo). El diseño compara dos salidas:
  - reversar siempre que la anulación caiga en un mes posterior, que es lo que recomienda el contador y el punto de partida;
  - que el auxiliar siga al mayor, como en CT-ORI-j.
- Dice además qué pasa al regenerar un mes, y deja una sola regla para CT-ORI-j y CT-ORI-t. La elección la valida `contador-guatemala` y vuelve al representante.

**9. Otros hallazgos con efecto para el usuario.**

- **Anular sin la apertura armada:** la anulación de algo anterior a F queda pendiente, visible y con su razón («Se contabilizará al armar la apertura»), y se asienta al armarla. No impide mover F mientras la carga esté reabierta.
- **Módulo de la puente apagado al armar:** el Haber va a la transitoria. Si hace falta guardar qué módulos respondieron, se acepta una columna o tabla nueva: «sin columnas nuevas» no es un requisito.
- **Enlace cambiado después de armar:** h1 lo deja escrito como límite, con el rearme como salida. El caso y su prueba se suman a CT-ORI-m, que ya es obligatorio antes del primer cliente.
- **Borrar la cuenta completa** debe funcionar igual que borrar la empresa, con una compra recogida y con Contabilidad apagada.
- **Un rol sin clase** da error; no cae por omisión en la transitoria.
- **Los demás hallazgos** se aceptan como vienen: el IVA «por fecha», la fecha de cada evento, la devolución a la bandeja, la transferencia con dos eventos, `usaTablasDe`, el alta buscada por su origen y las pruebas que faltan.

**Configuración.** Sin claves nuevas. **Configurable:** las cuentas, por sus enlaces. **Fijo:** que exista la partida, su fecha, el rechazo al eliminar y el motivo al rearmar. Elegirlos permitiría un mayor que no cuadra con sus auxiliares o contar dinero dos veces.

**Textos por corregir**

- Fila de CT-ORI-h: diseño validado con correcciones; partida en h1, h2 y h3; sin los puntos (1) y (2); y la partida se vuelve a hacer al rearmar en todos los módulos.
- Decisión 9 de CT-ORI-g y decisión 3 de CT-ORI-d: nota «Reemplazada» y «Precisada» por esta respuesta.
- Filas nuevas: CT-ORI-p, q, r, s y t. CT-ORI-p también en `diseno-planilla.md`, CT-ORI-q en `diseno-cultivos.md` y las partes de CT-ORI-r en el documento de cada módulo.
- Fila de CT-ORI-m: el caso del enlace cambiado después de armar.
- `docs/DONDE-QUEDAMOS.md`: h1, h2, h3, s y t en lo obligatorio antes del primer cliente; p, q y r, por módulo.

### CT-ORI-h1 hecho (2026-12-23)

Programados el motor, las compras y notas, las dos puentes, el rearme, el rechazo al eliminar (`0033`), la devolución a la bandeja, el detalle visible y «Marcar como resuelto». Migraciones `0032` y `0033`.

#### Dictamen de `contador-guatemala` sobre V-1 a V-4 (rige donde difiera del diseño)

- **V-2 (h1).** El punto 1 de «Compensar» queda así: si **todas** las líneas quedan en la transitoria **porque la apertura ya no lo trae** (anulado antes de F y antes de armar, o retroactivo y antes de armar), no hay partida y el hecho queda `anterior_al_inicio`; **porque nadie informa esas cuentas o su módulo estaba apagado al armar**, el hecho queda `con_error`, código `anulacion_de_lo_recogido_por_revisar`, con su monto. Con Cuentas por pagar apagado y Q10,000 más Q1,200: gasto con crédito, Debe transitoria 11,200 y Haber transitoria 10,000 e IVA 1,200; en la puente con su módulo activo, Debe transitoria 11,200 y Haber puente 10,000 e IVA 1,200; gasto sin crédito, sin partida y `con_error`. La línea dice contra qué se salda.
- **V-3 (clases y fechas).** La bolsa común de Cultivos es retroactiva (desde COSTO-ANULADO, Cultivos `0086`, lo anulado va por fecha, salvo lo anterior al inicio de la empresa); los cultivos en proceso y en formación de un hecho desde E van por fecha; los costos por distribuir, retroactivos; y el proveedor de un pago con cheque de apertura desligado. Retenciones de apertura, estimación de deterioro, activo fijo, depreciación acumulada, construcciones en curso y las cuatro provisiones laborales nunca van a la transitoria: `con_error` (salvo el evento cuya regla ya tiene `siLoRecogioLaApertura`). Se suma `planilla.anticipo_anulado` con `fechaDeAnulacion`. La nota bancaria anulada con `bancos.anulaciones.misma_fecha` lleva su partida en F (h3).
- **Rearme.** Compra, pago con inverso u otro registro por fecha anulado de F en adelante: la misma partida con número nuevo; anulado antes de F: sin partida. Lo retroactivo suma el movimiento eliminado, el pago desligado y la bolsa común.
- **«No recogido».** En Inventarios, lo que tiene fecha de efecto de F en adelante **o se hizo después de armar**; en Activos fijos, solo lo hecho después de armar.
- **V-1 (h2).** Cheque de apertura desligado después de armar: Debe transitoria y Haber proveedores, con el día en que ocurrió; ninguna si se desliga antes de armar o de rearmar. Cheque con diferencia de centavos: después de armar, además, el ajuste; antes, solo el ajuste. Texto: «Pago desligado de un cheque de apertura que sigue en el banco. Se salda al clasificar el cheque».
- **V-4 (h2 y h3).** Aprobadas la tabla de lo devuelto a la bandeja (en Cuentas por liquidar la cuenta es `anticipos_por_liquidar`; la nota de crédito va al revés; asignado otra vez, la contraria se queda) y la de la nota bancaria corregida, con las tres filas que agrega.
- **Errores que encontró, para h2.** (A) `documentosSinAsignar(corte)` de Caja chica y Cuentas por liquidar olvida un documento anterior al corte asignado con fecha posterior. (B) Ligar un cheque de apertura con fecha anterior a F después de armar rebaja el banco dos veces (debe ser Debe proveedores y Haber transitoria); desligar uno de F en adelante también debita la transitoria.

#### Decisiones al programar

- Los roles que nadie informa se listan uno por uno; uno sin clase da error.
- Lo eliminado no espera a que se arme la apertura: la nueva ya no lo traerá.
- Un evento sin clase declarada cuenta como «por fecha»; la bolsa común de Cultivos también en h1 (muestra de más, el lado seguro).
- El día de un evento sin fecha de anulación es el de Guatemala.
- El monto no se muestra en Planilla ni en líneas de lectura reservada.
- La partida contraria de un módulo apagado nombra a ese módulo, como pide el dictamen.
- La lista de lo resuelto a mano dice el módulo y la fecha, sin montos; la vista previa la muestra siempre que haya casos, también con la apertura armada, porque cambiar el inicio la arma otra vez.
- Al rearmar, la compra registrada tarde y anulada queda como recogida: su alta pasa a `anterior_al_inicio` y su anulación a
  `pendiente`, para asentar la contraria. Vale si su partida se reversó (se anulan las dos, y las reversas de sus salidas
  de la puente) o si se anuló (`anuladasSinPartida`, que exige activo el módulo que la informa).

#### Pendientes

- Pruebas de la sección 10 que no se escribieron: las diez filas de cifras una por una, las notas, Inventarios (descartar y anular, y el caso del 20/01 con F = 01/02), capitalización parcial, compra sin crédito `con_error` por la API, borrar la cuenta, eliminar con Contabilidad apagada o con la carga reabierta, F = E, regenerar febrero y marzo por la API y el detalle visible módulo por módulo.
- Las anulaciones que se asientan con un plan distinto de cancelación o corrección no pasan por el detalle visible: revisarlo al programar h2.
- Visto al probar: descartar después de armar la línea de una compra registrada antes de iniciar la contabilidad queda `con_error` («espera a que su documento de origen se contabilice») hasta reprocesar.
- h2 y h3.

### CT-ORI-i hecho (2026-12-23)

Programado según su fila y las decisiones 3 y 5 de «Respuesta del representante del usuario (2026-12-22): CT-ORI-f, P-5 a P-8». CT-ORI-h1 no
había dejado nada de este paso. Sin migración ni pantallas nuevas: el rechazo, los avisos de la revisión y los pendientes de la vista previa
ya se muestran con las pantallas de hoy.

- **Imprimir:** `AperturaSinArmar` (`apertura_sin_armar`, 422) en `ReglasDeImpresionDefinitiva`, antes de mirar los meses; la copia de los
  cuatro libros lleva la leyenda.
- **Avisos:** `perdidasDeModulosApagados` (revisión del cierre de la carga y vista previa), con los textos en
  `avisos-de-modulos-apagados.ts`; `tardiasAnuladas` lee lo registrado tarde que se anuló al cancelar, y `montosEnLasPuentes` suma por
  módulo lo que las compras dejaron en cada puente.

#### Decisiones

- **«Tardío»** es lo que estuvo en la contabilidad y salió al cancelar: el hecho quedó `anterior_al_inicio` y tiene una partida automática
  anulada. Una compra vieja que nunca tuvo partida no se avisa (es el «módulo que nunca tuvo apertura»). Una compra ya anulada tampoco.
- Con la apertura armada no se avisa lo tardío: no hay nada por perder.
- El monto es el que la compra dejó en la puente (sin el IVA acreditable); una nota de crédito resta y, si el neto es cero, no se avisa.
- Códigos: el módulo que solo tenía registros tardíos usa `apertura_de_modulo_apagado`; la compra, `compra_tardia_de_modulo_apagado`.
  Ambos de nivel `aviso`.
- Los dos textos nuevos (la respuesta no los daba) están en `avisos-de-modulos-apagados.ts`.
- En la copia, con la apertura sin armar sale solo su leyenda y no la del saldo de la puente, que todavía es provisional.

#### Pendientes

- El cierre del ejercicio, cuando se programe, rechaza igual con la apertura sin armar.
- Una compra tardía anulada en su módulo **después** de cancelar la apertura no se cuenta; otro hecho tardío que no sea compra y se anule
  después de cancelar todavía nombra a su módulo si se apaga (aviso de más).
- Los dos textos nuevos, por revisar por `representante-del-usuario`.

### CT-ORI-h2 hecho (2026-12-23)

Cuentas por pagar, Caja chica, Cuentas por liquidar, recepciones de Inventarios y la diferencia explicada en la revisión del cierre (servidor y pantalla). Sin migraciones.

#### Decisiones al programar

- La contraria de un pago, reintegro, ajuste, retiro, comprobante, gasto o recepción son las líneas planificadas de su alta, invertidas, y las clasifica el motor de h1.
- La cancelación normal no anula una contraria de lo recogido: lo devuelto a la bandeja y asignado otra vez la conserva.
- Error (B): un cheque de apertura anterior a F ligado con la apertura armada sale contra la transitoria (`lineasSiLlegaTarde`); desligarlo revierte con el banco cambiado por la transitoria, y volver a ligarlo sale contra la transitoria. Para saber que se vuelve a ligar, `cuentas-por-pagar.pago_registrado` lleva `chequeYaDesligado`, opcional.
- El ajuste anulado no necesita trato aparte: Cuentas por pagar lo cuenta hasta el día de `anulado_en`.
- Error (A): `documentosSinAsignar(corte)` de Caja chica y Cuentas por liquidar cuenta también el documento emitido hasta el corte y asignado después.
- El recálculo de costo que recogió la apertura se trata como accesoria recogida de su recepción.
- Cierre: la explicación sale de las contrarias posteriores al corte de lo que el módulo olvida en todos los cortes (no de las compras, que van por fecha), no se limita al ejercicio, dice cuánto falta explicar y el motivo que propone llega escrito en la ventana, para cambiarlo.
- Al mover el inicio hacia adelante, `CancelarAperturas` busca las compras anuladas sin partida hasta la fecha nueva.

#### Correcciones de la revisión

- **Lo que llegó después no se deshace.** Al reprocesar una anulación o reapertura vieja, ni la cancelación ni las accesorias toman partidas de un evento con `numero` mayor: el comprobante, el gasto y el retiro conservan su id al volver a asignarse o liquidarse (`partidas-del-momento.ts`). Las correcciones siguen como antes.
- **Registrada tarde y anulada** vale también para el comprobante de Caja chica anulado y el gasto de Cuentas por liquidar anulado (`ALTAS_QUE_SE_ANULAN`): el alta pasa a `anterior_al_inicio` y la anulación se asienta como la de una recogida. El ajuste anulado con fecha anterior a F también vuelve a `pendiente` al rearmar.
- **Cheque de apertura ligado contra la transitoria y anulado en Cuentas por pagar** (criterio contable de la revisión): la partida del pago se queda y se asienta Debe Banco / Haber Proveedores con la fecha del inverso o, sin inverso, el día de anularlo. La transitoria conserva su Haber y la salda el contador. Queda marcada como de lo recogido, así que al rearmar se anula y se vuelve a evaluar.

#### Pendientes

- **Obligatorio en CT-ORI-h3:** cheque de apertura ya desligado y anulado solo desde Bancos: Debe Banco / Haber transitoria. Hoy la contabilidad no asienta nada y solo se ve en la cuadratura del banco.
- Pruebas de la sección 10 sin escribir por la API: de la 13, el gasto de Cuentas por liquidar y la recepción (la recepción con recálculo está en los casos de uso); de la 14, el ajuste arrastrado por un pago anulado sin inverso; de la 16, el pago a la cuenta de apertura (está su fila en los casos de uso); de la 17, el caso de diciembre; descarte a gasto en ejercicio cerrado y las dos notas sin marca.
- `cultivos.aplicacion_anulada` se asienta con partida accesoria y no pasa por el detalle visible: verlo en CT-ORI-q.
- h3. Hecho: ver abajo.

### CT-ORI-h3 hecho (2026-12-23)

Bancos (anular, eliminar, transferencias y corregir notas) y la anulación de labores de Cultivos, con el motor de h1. Sin migraciones ni pantallas. Con esto se cierra el pendiente obligatorio de h2: el cheque de apertura desligado y anulado solo desde Bancos.

#### Decisiones al programar

- **Lo que se encontró al reproducir la nota corregida:** con h1 ya no se contaban las dos notas; la corrección quedaba `con_error` y el banco no se movía. Lo que faltaba era la partida de la diferencia.
- **Evento nuevo `bancos.cheque_posfechado_anulado`** (el diseño no preveía eventos nuevos, pero Bancos no publicaba nada al anular un cheque posfechado de la carga). Anterior a F, sale contra la transitoria; de F en adelante, solo si un pago dejó su partida contra el banco. El posfechado de la carga no se blanquea.
- La nota y la transferencia registradas tarde y anuladas (con inverso) cuentan una sola vez, como el comprobante de h2.
- La diferencia de una nota corregida se compensa por cuenta en una sola partida; la corrección siguiente reversa la anterior. Una corrección vieja reprocesada después de otra posterior queda sin partida.
- Una nota que pasó a F o después deja de ser de lo recogido. Reclasificar no toma las partidas de lo recogido.
- La explicación del cierre no cuenta las diferencias ya reversadas.
- `cultivos.jornales_anulados` lleva `anteriorAlInicio`, opcional: la labor anterior al inicio de la empresa se anula como retroactiva (CU-9d) y la posterior, por fecha.
- Las labores de El día de la cuadrilla no estorban: su costo en Cultivos es cero, no publican jornales y no se anulan desde Cultivos.

#### Correcciones de la revisión de h3

- **Una corrección vieja no revive la nota.** Al rearmar o regenerar, si después de ella llegó y ya quedó resuelta otra corrección, una anulación o la eliminación de la nota (se mira el registro de eventos, no las partidas), no deshace ni asienta nada de la nota como quedó. La contraria de lo que trae la apertura sí se vuelve a asentar siempre que falte, sin tocar la partida nueva que siga vigente.
- **Al rearmar se anulan también las reversas** que un hecho posterior hizo sobre lo que se rehace (la anulación con inverso de la nota ya pasada al inicio), y ese hecho queda pendiente.
- **Posfechado anulado antes de su fecha, sin inverso:** la devolución al banco lleva la fecha del cheque (nunca antes del inicio contable), que es la de la partida que lo rebajó. Con inverso, la del inverso.

#### Pendientes

- La prueba 20 usa labores de Q800.00 sin los Q25,000.00 de apertura del ejemplo.
- Las pruebas de la 18 (cheques, transferencia y movimiento eliminado) están en los casos de uso, no por la API.
- Siguen CT-ORI-q (lo demás de Cultivos) y las pruebas pendientes de h2.

- **Precisión:** una corrección posterior que no cambia nada contable (solo la referencia u observaciones) **no** reemplaza a la anterior (`corrigeSinCambioContable`).
- **Al unir con CT-ORI-i:** el aviso de lo registrado tarde de un módulo apagado (`tardiasAnuladas`) usa la lista `ALTAS_QUE_SE_ANULAN` y ya no nombra vales, gastos, movimientos ni labores anulados. Un movimiento de Bancos anulado sin inverso todavía se nombra (aviso de más).

## CT-TER: el cobro por Bancos no llega al auxiliar del cliente (diseño, 2026-12-24)

Parte del dictamen del contador del 2026-12-24. Sale de leer el código; no se corrieron pruebas ni la demo. Rutas bajo `servidor/src/modulos/`, salvo las que dicen otra cosa.

### 1. Resumen

- **Qué pasa:** un cobro registrado como nota de Bancos abona Clientes **sin decir de qué cliente es**. El Auxiliar por tercero deja fuera ese abono sin avisar y presenta como saldo del cliente todo lo facturado. En la empresa A de la demo muestra 179,200.00 y el mayor dice 44,800.00.
- **Qué está bien:** el diario, el mayor, el balance de comprobación, el balance general y los resultados.
- **Se parte en dos:** **CT-TER-A**, que el auxiliar muestre lo que no tiene tercero (sin migración), y **CT-TER-B**, que la nota y el cheque lleven tercero (una migración de Bancos).

**¿Cumple la regla de la lista cerrada de la demo?**

| Parte | Cifras equivocadas | Datos perdidos | Hueco de seguridad | Va a |
|---|---|---|---|---|
| **CT-TER-A** | **Sí:** el saldo por cliente y el total del reporte no son lo que se debe, y nada lo dice | No | No | **Lista cerrada**, antes de DEMO-6 |
| **CT-TER-B** | No, una vez hecha A: el reporte ya dice que falta asignar y cuánto, y cuadra con el mayor | No: el dato nunca se pidió | No | **«Después»**, antes del primer cliente que lleve Contabilidad sin Ventas y cobros |

A solo cumple la regla si cambia también el **nombre** del saldo (punto 4): con un renglón al pie y el mismo «Saldo final», 112,000.00 se seguiría leyendo como deuda del cliente.

### 2. Causa en el código

| Dónde | Qué hace |
|---|---|
| `bancos/http/notas.esquemas-http.ts:13-34` y `cheques.esquemas-http.ts` (`esquemaEmisionDeCheque`) | No piden tercero; `beneficiario` es texto libre |
| `bancos/infraestructura/persistencia/movimientos.tablas.ts` y `solicitudes.tablas.ts` | No hay columna donde guardarlo |
| `core/contratos/bancos-movimientos.contratos.ts:22-40` y `:130-147` | Ni el movimiento ni la reclasificación lo llevan en el evento |
| `contabilidad/dominio/hechos/reglas/bancos-lineas.ts:29-37` | `lineaDelConcepto` arma la línea sin `terceroId`. **El motor ya lo admite** (`plan-de-hecho.ts:25`, `armador-de-lineas.ts:50`): solo falta pasarlo |
| `contabilidad/aplicacion/casos-uso/partidas/contabilizador-de-partida.ts:64` | Una partida automática solo revisa que la cuenta sea de detalle y activa; «Pide tercero» (`dominio/reglas-de-lineas.ts:36`) se exige solo en las escritas a mano |
| `contabilidad/infraestructura/persistencia/consultas-del-auxiliar.drizzle.ts:56` y `:86` | El `innerJoin` con terceros y el `isNotNull` descartan la línea **sin avisar** |
| `contabilidad/aplicacion/casos-uso/reportes/ver-auxiliar-por-tercero.ts:52` | Suma solo los terceros mostrados y no lo compara con el mayor |
| `cliente/src/modulos/contabilidad/paginas/reportes/ReporteDelAuxiliar.vue:89` | Lo presenta como «Saldo final» |

Pasa igual al revés con Proveedores, sin Cuentas por pagar activo, y con anticipos, préstamos y socios que se muevan por un concepto bancario. Con Cuentas por pagar activo está bien: el pago lleva `proveedorId`.

### 3. Opciones para decir de quién es el cobro

A va en las dos: las líneas sin tercero pueden venir de cualquier módulo.

| | **Opción 1: el tercero va en el movimiento de Bancos** | **Opción 2: se asigna en Contabilidad** |
|---|---|---|
| Cómo | `tercero_id` opcional en la nota y el cheque; viaja en el evento y sale en la línea del concepto | Desde el renglón «Sin tercero» se elige el cliente y se crea una partida de la misma cuenta, de «sin tercero» a «con tercero» |
| Costo | Una migración de Bancos, el contrato, las reglas, dos formularios y una ruta para asignar. Seis pasos | Una tabla de asignaciones (contabilidad `0034`), una partida nueva que pueda dejar una línea sin tercero aunque la cuenta lo pida, y su deshacer. Unos cuatro pasos |
| A favor | Se captura una vez, donde se conoce el dato. Corregir, anular y reprocesar siguen solos | Sirve para cualquier módulo y podría repartir un depósito entre varios clientes. No toca Bancos |
| En contra | Un tercero por movimiento | **Doble captura** en cada cobro. Si después se anula o corrige la nota, su partida se deshace y la asignación queda suelta: el cliente aparecería abonado por un cobro que ya no existe. Evitarlo obliga a ligar cada asignación con la vida de la nota |

**Recomendada: A y después la opción 1.** La 2 parece más barata, pero cambia un auxiliar incompleto por uno que se descuadra en silencio al anular. El depósito de varios clientes se resuelve hoy sin código: un concepto enlazado a «Depósitos por identificar» y una partida que lo reparta.

Descartado: adivinar el cliente por el texto del beneficiario, un concepto por cliente, y quitar «Pide tercero».

### 4. CT-TER-A: el auxiliar dice lo que falta

**Sin tablas, sin migración, sin permisos nuevos** (`contabilidad.reportes.ver`).

`AuxiliarPorTerceroDto` conserva sus campos y suma:

| Campo | Qué es |
|---|---|
| `pideTercero` | Si la cuenta lo pide; decide si el renglón es un aviso o solo información |
| `sinTercero` | `null` si no hay; si no, `saldoAnterior`, `debe`, `haber`, `saldoFinal`, `movimientos` y `movimientosOmitidos` |
| `saldoDelMayor` | El saldo de la cuenta al final del rango, con `ConsultasDeSaldos.movimientos`: consulta aparte, para que sea una comprobación y no la misma suma |

Reglas:

1. **Sin tercero** es `tercero_id is null` en la tabla, **nunca** `terceroVisible is null`: una línea con el tercero reservado (P-14) saldría como «sin tercero» para quien no tiene el permiso. Esa línea conserva su renglón «Beneficiario de embargo (reservado)».
2. Sin filtro, suma de terceros + sin tercero = saldo del mayor. Si no cuadra, es un error del programa y la prueba falla.
3. Con filtro de tercero se siguen viendo el renglón, el aviso y el saldo del mayor, pero no se presenta la suma, porque faltan los demás.
4. **Nombre del saldo:** si la cuenta pide tercero y `sinTercero` tiene debe, haber o saldo, los renglones dicen «Saldo asignado» en vez de «Saldo final», y arriba va: «Hay movimientos sin tercero por Q134,400.00 al Haber. El saldo de cada tercero puede no ser lo que debe o se le debe.» Se nombran el Debe y el Haber por separado y nunca solo el saldo: dos montos opuestos lo dejarían en cero.
5. Una cuenta que no pide tercero (Bancos, por ejemplo) muestra el renglón sin aviso. El aviso saldría siempre y se dejaría de leer.
6. El detalle sin tercero tiene **su propio tope**. Si lo pasa, se muestran los totales y «vea el detalle en el Mayor», sin `ReporteDemasiadoGrande`: hoy una cuenta con muchas líneas sin tercero responde bien y no debe empezar a fallar.
7. La impresión lleva lo mismo que la pantalla. El reporte no tiene Excel hoy; si se agrega, incluye el renglón.
8. El estado vacío («Ningún tercero tiene saldo ni movimiento») solo sale si tampoco hay líneas sin tercero.

**Índices:** basta `lineas_de_partida_mayor_idx (cuenta_id, partida_id)`, el que ya usa el Mayor. **RLS:** la de siempre por empresa; la consulta sin tercero no une con `terceros`.

`lectura-reservada.prueba.ts` solo deja nombrar `lineasDePartida.terceroId` con `isNotNull` o en el `innerJoin`: hay que admitir también `isNull`, y nada más.

### 5. CT-TER-B: tablas y migración

**Condiciones de seguridad (revisión de DEMO-6f, 2026-12-24), obligatorias antes del primer cliente con embargos:** (1) la glosa de un movimiento suelto a la cuenta de retenciones a terceros no lleva el beneficiario ni el concepto, porque hoy los junta; (2) el tercero de una línea que caiga en la cuenta del rol `retenciones_a_terceros_por_pagar` sale siempre con su reserva (P-14).

**Migración de Bancos `0053_ct_ter_tercero_del_movimiento`.** Revisado el 2026-12-24 en todas las ramas locales y carpetas de trabajo: el último número de Bancos es 0052 y nadie usa 0053. **Contabilidad no necesita migración** (0034 sigue libre). Confirmar el número al programar.

| Tabla | Columna | Restricciones e índice |
|---|---|---|
| `bancos.movimientos` | `tercero_id uuid` **nula**, FK a `terceros.terceros(id)` sin borrado en cascada | Check `movimientos_tercero_solo_suelto`: `tercero_id is null or (transferencia_id is null and not saldo_inicial and parte_de_apertura is null)`. Índice parcial `movimientos_tercero_idx (empresa_id, tercero_id, fecha) where tercero_id is not null` |
| `bancos.solicitudes` | `tercero_id uuid` **nula**, misma FK | Check `solicitudes_tercero_segun_tipo`: `tercero_id is null or tipo <> 'transferencia'`. Índice parcial `solicitudes_tercero_idx (empresa_id, tercero_id) where tercero_id is not null` |

- **Módulo:** `moduloBancos` declara `usaTablasDe: ['terceros']`. Terceros no depende de nadie, así que no hay ciclo. No pasa a `dependeDe`: Bancos se usa sin Clientes y proveedores.
- **RLS:** sin políticas nuevas; las dos tablas siguen con `politicaPorEmpresa()`. **Ojo:** el tercero es de la **cuenta** y una FK no pasa por RLS, así que por sí sola aceptaría el id de otra cuenta suscriptora. El caso de uso lo busca dentro de la unidad de trabajo, donde sí rige `politicaPorCuenta()`, y responde «no encontrado». Es lo mismo que hacen las líneas de partida (`VerificadorDeAuxiliares`) y Planilla con el custodio.
- **Tercero inactivo:** no se elige de nuevo, pero un movimiento que ya lo tiene lo conserva al corregirlo.
- **Con origen de otro módulo:** no hay check, a propósito. Una nota suelta puede ligarse después a un documento (`bancos.ligar_nota_de_credito_al_origen`, `ligar_pago_sustituto_de_apertura`) y un check haría fallar esa orden. El usuario no puede poner tercero a lo que ya tiene origen: lo rechaza el dominio.
- **Datos existentes:** la columna nace nula y no se llena sola (punto 8). Agregarla no reescribe la tabla.

### 6. CT-TER-B: contratos y reglas

**Evento** (`bancos-movimientos.contratos.ts`), sin subir la versión, porque los campos son opcionales y un evento guardado sin ellos equivale a nulo:

- `DatosDeMovimientoEnElEvento.terceroId?: string | null` (registrado y corregido).
- `DatosDeMovimientoReclasificado.terceroAntes?` y `terceroDespues?`.

**Reglas de Contabilidad:**

| Caso | Qué pasa |
|---|---|
| Línea del concepto | Lleva el tercero, incluido cada concepto de un desglose |
| Banco e ISR de intereses | Nunca |
| Nota marcada para Cuentas por pagar (`pagos_por_aplicar`) | **Nunca**, aunque el evento lo traiga: ese módulo la compensa sin tercero al aplicarla y quedaría abierta. Marcar la nota limpia su tercero |
| Corregir solo el tercero | Ya cuenta como cambio contable: `sinCambioContable` compara las líneas. Con los dos eventos sin tercero el resultado debe ser idéntico al de hoy |
| Reclasificar | Quita con `terceroAntes` y pone con `terceroDespues`. `compensarLineas` ya separa por tercero |
| Anular | El inverso de Bancos hereda el tercero (`datos-del-inverso.ts`). La reversa contable copia las líneas de la partida, así que debería conservarlo: **se confirma con prueba** |
| Moneda extranjera | Se guarda, pero no llega a Contabilidad: hoy esos movimientos no publican evento (MM-E) |

**Fecha al asignar solo el tercero.** Reclasificar se asienta con la fecha de **hoy**. Para el tercero eso no sirve: un cobro de diciembre asignado en enero dejaría mal el auxiliar al 31 de diciembre, que es el que se integra al cierre. Propuesta: si los conceptos no cambian y solo cambia el tercero, la fecha del hecho es `fechaOriginal`, que ya viaja en el evento. `primerDiaAbierto` la deja ahí si el mes está abierto y, si está cerrado, la pasa al primer día abierto. Los saldos de las cuentas no cambian en ninguna fecha. **Lo confirma el contador** (punto 11).

**Pregunta nueva al mediador** (para avisar al capturar): `contabilidad.conceptos_que_piden_tercero`, datos `{ conceptoIds }`, respuesta `{ conceptoIds } | null`: los que están enlazados a una cuenta con «Pide tercero». `null` con Contabilidad apagada; entonces no hay aviso.

### 7. CT-TER-B: uso, permisos, auditoría y Excel

- **Capturar:** campo opcional «Cliente, proveedor u otro» en la nota y el cheque. Solo con el módulo `terceros` activo y con `terceros.ver`, que es lo que pide la lista. No cambia el beneficiario ni al revés.
- **Omitido no es vacío:** `terceroId` ausente conserva el que había; `null` lo quita. Si no, quien no ve el campo lo borraría al corregir la referencia.
- **Asignar después:** `POST /bancos/notas/asignar-tercero` y `POST /bancos/cheques/asignar-tercero`, con `asignaciones: [{ movimientoId, terceroId | null }]`, de 1 a 200, sin repetir y todo o nada. **Funciona en meses conciliados** porque no toca dinero ni fecha del movimiento. Es un caso de uso aparte: `ReclasificadorDeUnMovimiento` sale sin hacer nada cuando el concepto no cambia (línea 56). Publica `bancos.movimiento_reclasificado`.
- **Rechaza:** lo que tiene origen, transferencias, saldo inicial, partidas de apertura, lo marcado para Cuentas por pagar, inversos, y lo anulado o revertido (su partida y su reversa ya se compensan).
- **Avisar, no bloquear:** al guardar en un concepto que pide tercero sin ponerlo, sale un aviso. La revisión del cierre suma el hallazgo `lineas_sin_tercero`, nivel `aviso`: cuenta, cantidad, Debe y Haber por cuenta que pide tercero. No impide cerrar ni pide motivo.
- **Aprobaciones:** la solicitud guarda el tercero, el aprobador lo ve y `EjecutorDeSolicitud` lo pasa al cheque o la nota. Cambiarlo después no pide otra aprobación, porque no cambia el monto ni el beneficiario aprobado.

| Acción | Permiso (todos existen) |
|---|---|
| Capturar | `bancos.notas.crear`, `bancos.cheques.emitir` |
| Corregir la nota y asignar en notas | `bancos.notas.editar` |
| Asignar en cheques | `bancos.cheques.reclasificar` |
| Ver el nombre | El de ver el movimiento, como hoy el beneficiario |

**Sin permisos ni configuración nuevos**, así que no hay migración de permisos. **Auditoría:** cada asignación deja `corregir` en `bancos.movimientos` con el movimiento como estaba y el motivo «Tercero: de «…» a «…»». **Excel:** notas y cheques son operación, sin Excel. El reporte de movimientos suma la columna «Tercero» en pantalla y al exportar.

### 8. Lo ya registrado sin tercero

- **No se llena solo.** El único rastro es texto libre, y equivocarse abona a otro cliente.
- **Con A** se ve cuánto es y qué movimientos son. **Con B** se asigna por lotes desde Bancos, también en meses conciliados.
- **Mes contable cerrado:** la asignación cae en el primer día abierto y el auxiliar de los meses cerrados no cambia. Para cambiarlo hay que reabrir el período.
- **Anterior al inicio de la contabilidad:** no genera partida (`soloConPartidaVigente`). El tercero de esos saldos va en las líneas de la apertura.
- **Eventos viejos:** se reprocesan como hoy, sin tercero, y la asignación posterior se aplica en su orden.
- **Base de desarrollo** (solo lectura, 2026-12-24): 10 movimientos de Bancos y ninguna línea en cuentas que piden tercero. No hay clientes. La demo se vuelve a cargar.

### 9. Pruebas

**A**
1. Caso de uso: terceros + sin tercero = mayor; con filtro; solo líneas sin tercero; cuenta que no pide tercero; Debe y Haber opuestos con saldo cero, que igual avisa.
2. Tope del detalle sin tercero: totales correctos y `movimientosOmitidos`, sin error.
3. API: una nota de crédito a Clientes, con saldo anterior al rango y dentro de él; otra empresa no ve nada.
4. **P-14** (`contabilidad-embargos-reservados`): sin el permiso, el embargo sigue en su renglón reservado y **no** en «Sin tercero»; el total cuadra con el mayor en los dos usuarios.
5. Cliente: «Saldo asignado», aviso y estado vacío.

**B**
1. Reglas: nota, cheque, desglose, intereses y marcada; evento viejo sin el campo con las mismas líneas de hoy.
2. Corregir solo el tercero; corregir solo la referencia, que no asienta nada; reclasificar concepto y tercero a la vez; marcar una nota que tenía tercero.
3. Asignar: mes conciliado, mes contable abierto (fecha original), mes cerrado (primer día abierto), ejercicio cerrado, quitarlo, y anular después (cliente y «sin tercero» en cero).
4. Seguridad: tercero de **otra cuenta** en crear, corregir, asignar y solicitar responde «no encontrado» y no guarda nada; sin permiso, 403.
5. Corregir sin mandar `terceroId` lo conserva; ligar al origen una nota que tiene tercero no falla.
6. Tablas: los dos checks. Solicitud aprobada que llega con tercero al movimiento y a la partida.
7. Con `terceros` o `contabilidad` apagados, Bancos funciona igual que hoy.
8. Demo: por cliente, A 112,000.00 / 84,000.00 / 28,000.00 y 67,200.00 / 50,400.00 / 16,800.00; B, 13,440.00 en total; y nada sin tercero en Clientes. `demo/oficina/catalogos.ts:73` guarda el id del **papel** de cliente, no el del tercero: hay que guardar los dos.

### 10. Orden y tamaño

Un commit por paso.

| Paso | Qué | Tamaño |
|---|---|---|
| **A1** | Servidor: consulta sin tercero, saldo del mayor, DTO y pruebas | Chico (unos 8 archivos) |
| **A2** | Pantalla e impresión. En la demo, comprobar que A muestra 134,400.00 sin tercero y cuadra con el mayor | Chico (unos 5 archivos) |
| **B1** | Migración 0053, dominio, notas (crear y corregir), evento y reglas | Mediano |
| **B2** | Cheques y solicitudes de aprobación | Mediano |
| **B3** | Asignar en lote (notas y cheques) y su fecha contable | Mediano |
| **B4** | Pregunta al mediador, hallazgo del cierre y columna del reporte de movimientos | Chico |
| **B5** | Pantallas: campo, aviso, asignar y enlace desde «Sin tercero» | Mediano |
| **B6** | La demo manda el tercero y compara por cliente en A y B | Chico |
| **Restos** | Rangos posteriores, conteo del hallazgo, pantallas en Chromium y pruebas que faltaban. **Hecho (2026-12-24)**, con B1 a B6 | Chico |

**Estado (2026-12-24): CT-TER-B hecho (B1 a B6).** Migraciones: Bancos `0053_ct_ter_tercero_del_movimiento` y Cultivos `0077_ct_ter_tercero_sin_proteccion`. Sin permisos ni variables nuevos.

Decisiones al programar:

- Asignar solo el tercero lleva la **fecha original** si el mes sigue abierto y el primer día abierto si ya se cerró. Saca la línea de la cuenta donde había quedado y la pone en la misma con el otro tercero, también si el movimiento es de un ejercicio anterior. **Límite:** si el movimiento ya se había reclasificado (o corregido), la asignación no va antes de la partida que llevó el monto a esa cuenta: la fecha mínima es la de su partida vigente más reciente.
- Lo sin tercero de un mismo documento de origen y cuenta (la línea original y la que la salda al asignar) no sale en el auxiliar si **ya estaba en cero antes del rango y sigue en cero al final**. Lo que venía pendiente y se salda dentro del rango se ve completo (saldo anterior y la línea que lo salda), sin aviso ni «Saldo asignado» (`sinTercero.porAsignar`). Los montos opuestos de documentos distintos siguen saliendo.
- El hallazgo `lineas_sin_tercero` corta por período y, dentro de un documento, anula las parejas opuestas del mismo monto de la más antigua a la más nueva: asignar y luego quitar cuenta una línea, no tres.
- Un cheque reclasificado a «Pago a proveedores» conserva su tercero: solo la nota marcada lo deja. El disparador de Cultivos que protege los movimientos con costo asignado no mira el tercero.
- El aviso de «este concepto pide tercero» sale debajo del campo mientras se captura, no después de guardar. El campo es solo un botón discreto salvo que el concepto lo pida o ya haya uno puesto.
- «Asignar después» se ofrece en la tarjeta de la nota y en el reporte de movimientos (una fila o varias). Los cheques se asignan desde el reporte, no desde la lista de cheques. Si en un lote van notas y cheques, son dos peticiones: cada una es todo o nada.
- `terceros.ver` se exige en la ruta solo cuando se manda un tercero (quitarlo o no mandarlo no lo pide). Bancos suma `terceros` a `usaTablasDe`.
- Condición de seguridad (1) y (2): lo que cae en la cuenta del rol `retenciones_a_terceros_por_pagar` sale con la reserva de P-14 (referencia `RET-…`) y la glosa sin beneficiario ni concepto.
- `GET /bancos/conceptos/que-piden-tercero` (con `bancos.conceptos.ver`) pregunta a Contabilidad; sin ella responde vacío.

**Restos (2026-12-24, hechos), mirados en Chromium a 1366 y 360 px, claro y oscuro:**

- El reporte de movimientos ocultaba Débito y Crédito detrás de la columna de acciones a 1366 px: los botones van apilados y las celdas más estrechas. En el celular la columna ya no queda fija.
- A 360 px el reporte de movimientos (al quitar lo fijo) y el auxiliar y el Mayor (textos para lector de pantalla fuera de la caja de la tabla) desplazaban la página entera.
- El enlace del auxiliar a Bancos abría el mes actual: ahora lleva las fechas del rango, o «desde siempre» si hay un saldo sin tercero de antes (`?desde=&hasta=`).
- El tercero en la nota, el cheque y la ventana «De quién es el dinero» no necesitaron cambios.

Pendientes:

- El hallazgo, con un desglose de dos conceptos a la misma cuenta que se asigna y se quita en meses distintos ya cerrados, puede atribuir lo pendiente al primer mes y no al último (los montos por documento no se emparejan uno a uno).
- El auxiliar sigue listando las tres líneas de asignar y quitar dentro del rango: es el historial y el saldo cuadra.
- Pregunta 1 (fecha original al asignar con el mes abierto): **respondida que sí**, como criterio profesional y con el límite de la partida que llevó el monto a la cuenta.
- Si se cambia el enlace de la cuenta de retenciones a terceros, las líneas que se sumen a la cuenta **anterior** ya no salen reservadas.
- El reporte de movimientos no filtra por «sin tercero».

A puede ir sola. B1 a B3 van juntos a producción: sin B3, lo registrado en un mes conciliado no se puede arreglar.

**Fuera de este paso:** repartir un depósito entre varios clientes, saldo por factura y antigüedad (Ventas y cobros). VCJ-12 debe poner el tercero en su línea de Clientes desde el principio.

### 11. Preguntas abiertas

**Para `contador-guatemala`:**
1. Al asignar solo el tercero, ¿la partida lleva la fecha original si el mes sigue abierto? **Recomiendo sí** (punto 6). Su dictamen pide usar reclasificar, que hoy asienta con la fecha del día.

**Para `representante-del-usuario`:**
2. ¿A entra antes de DEMO-6 y B queda en «Después»? **Recomiendo sí** (punto 1).
3. ¿B cubre notas y cheques de una vez? **Recomiendo sí:** es la misma columna y arregla Proveedores.
4. Sin tercero en una cuenta que lo pide, ¿avisar o bloquear? **Recomiendo avisar:** el dinero ya entró al banco.
5. ¿Repartir un depósito entre varios clientes queda aparte? **Recomiendo sí.**

**Mientras A no esté unida**, en la demo no se abre el Auxiliar por tercero con la cuenta Clientes, ni en la empresa A ni en la B.

## CT-ORI-m hecho (2026-12-24, servidor y textos del cliente)

H1 a H6, H8, H9, H11 y el caso sumado por CT-ORI-h (la contraria usa la cuenta de la apertura). Migración `0034_ct_ori_m_rol_de_la_linea`.
H10 queda en CT-ORI-n.

**Decisiones al programar.**

- El diseño no traía preguntas abiertas sobre el punto 5; se programó lo recomendado. Sobre H11 sí quedaba una por hacer al
  contador, que la contestó al revisar el paso (abajo); el orden se corrigió en CT-ORI-n.
- La contraria de algo recogido toma la cuenta de la partida de apertura del módulo que informó el rol, por rol y tercero o llave. Si no
  hay una sola cuenta que responda, sigue el enlace de hoy (`hechos/cuentas-de-la-apertura.ts`).
- En la vuelta de otro ejercicio, la línea de ajustes se reconoce por su rol; ya no hace falta leer la historia de la compra para eso.
- Al anular un cheque de apertura ligado, la línea de la transitoria también se reconoce por su rol: con el enlace cambiado, el banco
  recupera el dinero y la cuenta anterior la salda el contador. Sin rol en la partida, queda `partida_sin_rol`.
- En H11 la fecha mínima es la de la partida vigente más antigua del documento propio, sin separar las accesorias: ninguna es anterior a
  la principal.
- Los enlaces que se leen para decidir de qué cuenta sale algo se recuerdan **solo dentro de un evento**. El procesador vive lo que el
  servidor y hay enlaces por empresa: guardarlos más tiempo usaba el de antes, o el de otra empresa (hay prueba).
- El recálculo lee las partidas de todos sus documentos de una vez (`vigentesDeVarios`): las consultas no crecen con las salidas.

**Cambia respecto de antes.**

- El acta o el soporte de algo de otro año cuyo gasto quedó en la contabilidad **de este año** ahora sí lo mueve (H1). La pantalla y la
  respuesta de Cultivos siguen avisando que la pérdida es de un año anterior.
- **Por la regla de «Fecha» de H8, la devolución o la rebaja fechada antes que su nota de crédito queda con la fecha de la nota.** El
  kardex la tiene en su día, así que entre las dos fechas el auxiliar y el mayor difieren por ese monto, y si caen en meses distintos la
  cuadratura del primero lo marcará. La prueba de tipos cambiados fecha ahora la rebaja y la devolución el día de sus notas. **Falta que
  `contador-guatemala` y el representante confirmen que la regla rige también aquí.**

**Respuesta de `contador-guatemala` sobre H11 (2026-12-24, en la revisión del paso).** El punto 5 no se prueba en la salida antes
que la línea igual del reparto. Orden: (1) línea del mismo rol y llave, o su alternativa, en la salida; (2) lo mismo en el
reparto; (3) solo si ninguno la tiene, el punto 5 en la salida; (4) el punto 5 en el reparto. Por qué: la línea exacta del reparto
prueba dónde quedó ese flete y el punto 5 es una deducción; es lo que ya dice el diseño («si ahí no hay línea de esa función, el
del propio reparto»). El mismo orden vale para lo de años anteriores. Es criterio contable, no regla de ley. **Caso:** faltante de
Q1,000 en A, «con soporte» pasa de A a C2, un flete de Q100 sobre esa salida va a C2 y después baja Q40: queda A 1,000 y C2 60
(antes, A 960 y C2 100). Programado en CT-ORI-n.

**Respuesta de `contador-guatemala` sobre la regla de «Fecha» de H8 (2026-12-24).** **Sí rige** también para la devolución o la
rebaja fechada antes que su nota de crédito: no se corrige en el mayor algo que todavía no estaba asentado, y así no se cruza de
ejercicio. La diferencia entre el kardex y el mayor es de corte y se explica en la cuadratura. **Falta solo la confirmación del
representante.**

**Pendientes.**

- CT-ORI-n (H10). Hecho.
- Al publicar, revisar que no haya líneas automáticas sin rol: las anteriores a la `0034` no lo tienen y quedan con error
  (`partida_sin_rol`) la anulación de un IVA ya declarado y la de un cheque de apertura ligado.
- Contra PostgreSQL hay pruebas de las protecciones de las columnas, de H6 y de H11, y las de H1 pasan por las de soporte y
  pérdidas. Las de H2, H3, H4, H8, H9, la contraria con la cuenta de la apertura, el cheque ligado y «otra empresa no ve las
  líneas» se sumaron en CT-ORI-n.
- Siguen las dos notas de «CT-LOC hecho»: el Debe del soporte completado o retirado no lleva centro de costo, y la vuelta de la puente en
  otro ejercicio lo pierde al pasar a ajustes o a otros ingresos.

**Respuesta del representante del usuario (2026-12-24): fecha de la devolución o rebaja anterior a su nota de crédito.** Confirmado, como dictaminó `contador-guatemala`: la partida lleva la fecha de la nota y el kardex conserva la suya. No es configurable. La cuadratura presenta la diferencia entre meses como diferencia de corte, con el documento y las dos fechas, no como un error. _El dueño puede revisarla y cambiarla._

_Mejora de texto pendiente (no frena):_ hoy las partidas conciliatorias (`conciliatorias.ts`) dejan fuera los hechos de kárdex, así que la cuadratura no presenta todavía esta diferencia como de corte.

## CT-ORI-n hecho (2026-12-24, servidor)

H10 y los arreglos de la revisión de CT-ORI-m. Migración `0035_ct_ori_n_aviso_de_reclasificacion` (solo suma el aviso
`reclasificacion_de_ejercicio_anterior` al `check` de `hechos`). Sin pantallas, permisos, rutas ni configuración nuevos.

**Qué hace.** `ReclasificadorDeMovimiento` completa la partida de `bancos.movimiento_reclasificado`: lo que sale se busca con la
función de H8 en las partidas vigentes del movimiento. El año del movimiento es el de su partida más antigua y se compara con el
del primer día abierto. La partida no queda antes que la del movimiento. En otro año, lo de resultados se compensa en una sola
línea de `ajustes_de_ejercicios_anteriores` y lo de balance va a su cuenta. El cierre del mes avisa
(`reclasificaciones_de_ejercicio_anterior`, nivel `aviso`, sin motivo) y el hecho guarda su texto.

**En orden (revisión de CT-ORI-n).** Si un cambio de concepto anterior del mismo movimiento sigue sin hecho, `pendiente` o
`con_error`, los que llegaron después esperan con `reclasificacion_anterior_por_contabilizar` y se reprocesan en orden de
llegada. Sin esto, el primero, al reprocesarse al final, movía saldos a un concepto por el que el movimiento ya no pasaba.

**Con las correcciones de la nota (revisión de CT-ORI-n).** Editar una nota también cambia su concepto, así que dos reglas
más:

- Un cambio de concepto espera igual a una corrección anterior del movimiento que sigue sin hecho, `pendiente` o `con_error`
  (no a la que no cambia nada contable).
- Si una corrección con cambio contable, o una baja, posterior al cambio de concepto ya quedó resuelta, el cambio viejo queda
  `sin_partida`: la partida de la corrección ya trae el concepto final. Tampoco detiene a los que llegaron después.

**De la revisión de CT-ORI-m.** Cada uno se reprodujo con una prueba antes de corregirlo.

- H11: primero la línea igual en todos los documentos y después el punto 5 (respuesta del contador, en «CT-ORI-m hecho»).
- H1: la fecha del cambio es la de la primera partida que tiene el cargo, no la primera del mismo año.
- H11: lo ya usado se lleva por documento y cuenta; antes una salida le quitaba saldo a otra en la misma cuenta.

**Decisiones al programar.**

- De otro año, lo de balance que sale usa la **cuenta original** aunque el enlace haya cambiado, como dice el caso (d). En el mismo
  año sigue el enlace de hoy si las dos son de balance (H8, punto 4). Si el saldo ya se había trasladado, la cuenta vieja queda
  con saldo y H6 avisa. Conviene que `contador-guatemala` confirme la diferencia.
- Sin cambio de cuenta (dos conceptos en la misma) no hay partida ni aviso, sea el año que sea.
- El enlace de ajustes solo se exige si queda algo que ajustar: de resultados a resultados no se pide. El del concepto nuevo sí,
  porque dice si es de balance o de resultados.
- **Límite (b) de H8, evaluado: se queda.** Para saber que una línea pasó de un concepto a otro sin cambiar de cuenta habría que
  guardar algo cuando no hay partida. El total es correcto y, con el punto 5, solo falla si el mismo rol tiene saldo en varias
  cuentas.
- **Límite nuevo:** la línea de ajustes no dice de qué concepto es. Una segunda reclasificación de lo que ya está en ajustes mira
  el enlace de hoy de ese concepto: si entre las dos pasó de resultados a balance, saca de balance lo que estaba en ajustes.

**Pendientes.**

- `contador-guatemala`: la cuenta original del caso (d) y el texto del hecho y del cierre.
- ~~El representante confirma la regla de «Fecha» de H8~~: confirmada el 2026-12-24 (al final de «CT-ORI-m hecho»).
- Siguen de CT-ORI-m: revisar al publicar que no haya líneas automáticas sin rol, y las dos notas de «CT-LOC hecho».

## CT-ORI-u hecho (2026-12-24, servidor)

Sin migración. Regenerar el mes de una nota corregida anulaba, al reprocesar la corrección, la partida del cambio de concepto
de un mes posterior: el hecho quedaba `contabilizado` sin partida y regenerar ese mes tampoco lo recuperaba.

**Qué se revisó.** Lo que deshace partidas con `vigentesDelMomento`:

| Camino | Lo posterior |
|---|---|
| Anulaciones y bajas (`CanceladorDePartidas`) | No lo toca: solo deshacen lo de hechos anteriores a ellas |
| Contraria de lo recogido y cheque ligado anulado | Igual: miden contra lo que había cuando llegaron |
| Correcciones (nota bancaria y saldo inicial) | Deshacen lo último que haya, también lo posterior: aquí estaba la pérdida |
| Replaneo de costos asignados por una corrección | Se rehace en el mismo acto, salvo los que llegaron después de un cambio de concepto aún por rehacer: esos vuelven a pendientes |

**Decisiones al programar.**

- Todo hecho posterior que pierde su partida al reprocesar una corrección vuelve a `pendiente` (`devolver-lo-posterior.ts`),
  sea cual sea su nombre. No se conserva su partida: lo que sale debe seguir la cuenta que deje la corrección.
- El reproceso corta la página y sigue desde la corrección, así el hecho devuelto va antes que los que llegaron después y en la
  misma corrida. Si no se puede rehacer, queda `con_error`, a la vista.
- Si el mes posterior está cerrado, su partida se reversa (como toda corrección) y la nueva va al primer día abierto. En la
  aplicación los meses se cierran en orden, así que no se puede regenerar uno anterior a un cerrado; el caso se probó igual.
- En otro año, el cambio rehecho sigue la regla de H10: de resultados a resultados no hay partida y queda el aviso.

**Costos asignados (revisión del paso).**

- Un costo que llegó **después** de un cambio de concepto sin contabilizar (devuelto por la corrección, anulado por la
  regeneración del mismo mes o con error) no se planea antes que él: su partida se reversa, vuelve a `pendiente` y se rehace en
  orden de llegada. Si el cambio no se puede rehacer, el costo queda `con_error`
  (`reclasificacion_anterior_por_contabilizar`), igual que un cambio posterior. La misma espera vale en línea para todo lo que
  sale de las cuentas de un movimiento.
- La partida replaneada de un costo es del **hecho de la asignación**, no de la corrección: regenerar su mes rehace solo el
  costo.
- Al reprocesar una corrección cuya partida de la nota sigue vigente (se regeneró otro mes, por ejemplo el de una reversa),
  no se deshace ni se repite, y lo posterior y los costos no se tocan: así no se reversa en el año nuevo una nota de un
  ejercicio cerrado.
- Con una nota que la apertura incluía vale lo mismo: los costos asignados solo se replanean en el acto que asienta la
  nota como quedó. Regenerar el mes de su contraria la rehace sola.

**Pendientes.**

- Regenerar el mes del **alta** de una nota con otro enlace no rehace un cambio de concepto posterior: sigue sacando de la
  cuenta anterior. No borra nada y es lo aceptado («al regenerar varios meses se va en orden»); si se quiere que se rehaga
  solo, es una decisión aparte.

### Dictamen del contador sobre CT-ORI-u (2026-12-24)

**Veredicto: correcto con ajustes.** El tratamiento contable está bien y no se cambia; fallaban los avisos, que no llevaban al usuario hasta el arreglo. Se revisó leyendo el código y las pruebas, sin ejecutarlas y sin consultar leyes (criterio profesional).

- **Dejar el costo «con error»: correcto.** Abonar a la cuenta vieja daría una partida cuadrada pero falsa: al entrar después el cambio, la cuenta vieja quedaría en negativo y la nueva con un gasto que ya pasó al cultivo. La reversa del costo y el reproceso en orden de llegada están bien.
- **El cierre lo advierte: sí.** Reprocesa primero; si sigue con error sale `hechos_sin_partida`, que pide motivo y cuenta también lo de meses anteriores.

**Hecho en SOP-1d (solo textos)**

1. El aviso ya no pide «volver a procesar los pendientes», que no tiene botón: manda a revisar el cierre del mes, que los vuelve a procesar.
2. El costo (o cualquier hecho que salió del movimiento) dice que espera un cambio anterior del movimiento bancario, con la fecha en que llegó ese cambio (la que filtra «Hechos sin partida») y que el costo no necesita cambios. El cambio de concepto en espera conserva su texto.
3. El aviso del cierre dice «hasta el cierre de este mes» y manda a «Hechos sin partida», que es como se llama la pantalla.

**Pendiente**

- Botón «Volver a procesar» en «Hechos sin partida», con `contabilidad.hechos.reprocesar` (la ruta `POST …/hechos/reprocesar` ya existe y ninguna pantalla la llama). El contador lo recomienda antes del primer cliente; **falta que el representante del usuario decida** si entra. Con él, los avisos pueden volver a nombrarlo.
- Otros avisos que dicen «vuelva a procesar» (origen con costo asignado, cuenta sin enlace con saldo, hecho que no se resuelve a mano) siguen igual.
- El motivo de `falta_enlace` muestra el rol y el identificador interno de la llave: debe mostrar el nombre del rol y del concepto y enlazar a «Enlaces contables» (`ARREGLOS`). Puede ir aparte: afecta a todos los módulos.

## CT-REP hecho (2026-12-24, servidor y cliente)

Cierra los puntos que quedaban del dictamen sobre CT-ORI-u. Sin migraciones ni permisos nuevos.

**Hecho**

- «Volver a procesar» en el encabezado de «Hechos sin partida» (`POST …/hechos/reprocesar`, permiso
  `contabilidad.hechos.reprocesar`). Dice cuántos entraron y cuántos siguen con error y vuelve a traer la lista.
- `falta_enlace` dice el nombre del rol y el del registro que falta enlazar (lo da el módulo dueño por
  `contabilidad.llaves_de_enlace`), nunca su identificador, y la tarjeta enlaza a «Enlaces contables».
- Los motivos que decían «vuelva a procesar» o «revise el cierre del mes» nombran el botón. El aviso
  `hechos_sin_partida` de la revisión del cierre tiene un enlace a «Hechos sin partida».

**Decisiones**

- Sin ventana de confirmación: reprocesar no borra ni cambia lo ya contabilizado y repetirlo no duplica nada.
- El botón procesa todo lo pendiente de la empresa, no solo el rango de fechas de los filtros (lo dice su ayuda al pasar
  el puntero).
- El resultado queda escrito sobre la lista (no en un aviso que se cierra solo).
- El nombre se pone al guardar el motivo. Si el módulo dueño no muestra el registro (por el alcance de quien opera), se
  dice por qué se elige el enlace («que se elige por concepto bancario»).

**Pendientes**

- Los motivos guardados antes de este paso conservan el texto viejo (con el identificador) hasta que se vuelvan a procesar.
- El error `apertura_sin_enlace` de la apertura sigue armando su texto con la clave del rol; no es un motivo de la bandeja.
- El aviso de la revisión del cierre «Al revisar, N hechos siguen con error» no tiene enlace propio; el enlace va en el
  hallazgo `hechos_sin_partida`.

## CUADRE-12: dos posibles descuadres anotados (2026-12-25, servidor)

| Paso | Contenido | Estado |
|---|---|---|
| **CUADRE-12** | Comprobar con pruebas la rebaja anulada con la siembra cerrada (CU-CT-d) y el jornal dos veces con una labor sin destino (día de la cuadrilla §19.24), y corregir el que sea real | **Hecho (2026-12-25)** |

**1. Rebaja anulada con la siembra cerrada: no hay descuadre.** Anulada, materia prima cuadra con el kardex en todas las fechas
(`contabilidad-cuadre-rebaja-anulada.api.prueba.ts`). Los Q12.00 que se vieron son de otra rebaja, vigente y fechada antes que
su nota de crédito: la partida lleva la fecha de la nota y el kardex la suya. Es la decisión del 2026-12-24 (contador y
representante), y no se cambia. El ayudante de pruebas `rebaja` admite ahora los días, sin cambiar lo que hacía.

**2. El jornal dos veces con una labor sin destino: es real.** Con «De Cultivos», el mismo trabajo anotado en Cultivos con
jornales y en «El día de la cuadrilla» queda en el devengado de Cultivos y en la partida de la planilla
(`contabilidad-cuadre-jornales-dos-veces.api.prueba.ts`). La causa es la doble anotación y que nadie la avisaba: el aviso de
BOLSA-DOBLE solo miraba el trabajo común.

Decisiones:

- El aviso `jornales_ya_anotados_en_cultivos` sale también con una labor sin destino y sin siembra (las que trae «Traer de
  Cultivos»). Con trabajo común conserva su texto; sin él dice que la contabilidad lo tendría dos veces. Sin montos.
- Como en BOLSA-DOBLE: se avisa, no se impide, y el día se paga. No hay regla contable nueva, migraciones, permisos ni pantallas.
- Las labores con destino propio (administración, ventas, producción) no avisan: no son el trabajo de Cultivos.
- Guardar un día con una labor sin destino hace una consulta más (si Cultivos está encendido), sin crecer con la gente: el
  tope de `planilla-dias-de-pantalla` pasa de 60 a 61 consultas.
- Con «De Planilla» no puede pasar desde la fecha de inicio: Cultivos ya no admite jornales. **Para la primera finca, fijar
  «De Planilla»** es lo que evita la doble anotación.

Pendientes (salida a mano, sin programar):

- El aviso sale solo a quien anota el día; la oficina no lo ve al aprobar la planilla.
- Se compara por finca y fecha, no por persona (PL-JC): si son trabajos distintos, el aviso se ignora.
- Si ya quedó dos veces: anular la labor de Cultivos (la siembra deja de tener ese jornal) o, si el costo debe quedar en la
  siembra, partida manual con las dos líneas: **Debe jornales por pagar** (lo que dejó Cultivos y nadie va a pagar aparte,
  porque se pagó por la planilla) y **Haber el gasto de la planilla** (la misma cuenta a la que cargó la partida de la
  planilla), por el monto del jornal repetido. Falta que `contador-guatemala` diga cuál de las dos recomienda.
- Falta que el representante confirme que basta el aviso.
- La cuadratura todavía no presenta como diferencia de corte la de la rebaja fechada antes que su nota (ya anotado el
  2026-12-24). Lo mismo puede pasar con un costo adicional fechado antes que su factura, si la factura fue al gasto: no se probó.

> **Contador (2026-12-25), sobre CUADRE-12:** se recomienda anular la labor repetida en Cultivos: quita el jornal y su carga de una vez.
> La partida manual queda solo para cuando el costo deba permanecer en la siembra. Además del jornal, debita las prestaciones y
> cuotas patronales de jornales que Cultivos haya calculado, contra el gasto donde la planilla cargó lo mismo, y va en el mes del
> jornal si sigue abierto.

## CT-INV-d hecho (2026-12-25)

La nota de crédito sin marca de un ejercicio anterior va entera (con su IVA no acreditable) al Debe de
`ajustes_de_ejercicios_anteriores`, en la devolución y en la rebaja de costo. El aviso del cierre agrega que no corrige
la declaración de ISR del año anterior. Sin migraciones, permisos ni rutas nuevas.

- Sin el enlace de ajustes, el hecho queda en `falta_enlace`, como los demás que usan ese rol.
- Lo ya contabilizado no se reprocesa. Si se regenera un mes a pedido, se vuelve a planear con la regla nueva.
- El aviso del cierre también cuenta las notas con marca de otro año, así que la frase del ISR les aplica igual.

## CT-ORI-q hecho (2026-12-25): la primera finca, solo la prueba

**Siglas:** E, inicio de la empresa. F, inicio de la contabilidad.

**Con F = E (`desde_la_carga`) no ocurre en el uso normal.** Algo solo es recogido por la apertura si su fecha es anterior
a F, y Cultivos no deja registrar nada anterior a E: labores, aplicaciones, cosechas, pérdidas y divisiones revisan su
fecha; compras y pagos asignados, la del origen y la del hecho; la renta en especie, su fecha contable; el cierre de ciclo
pide una cosecha o pérdida y no va antes de ella; el inicio de producción y la depreciación los frena Activos fijos. Lo
registrado desde E tiene su propia partida y, al anularlo con la apertura armada, se deshace como siempre. El saldo
inicial del ciclo sí queda en la apertura, pero no publica evento y solo se corrige con la carga abierta.

**Decisiones**

- No se programó la partida automática: sin migraciones, permisos, configuración, Excel, RLS ni auditoría.
  `FECHAN_EL_REGISTRO` y `RETROACTIVOS` quedan igual. El detalle visible de CT-ORI-h1 sigue como red.
- Prueba: `cultivos-anular-con-el-mismo-inicio.api.prueba.ts`. La plantación de la prueba del inicio de producción trae su
  costo como saldo inicial, el único que puede ser anterior a E; con una aplicación del día E la rechazaría antes
  Cultivos (`movimientos_de_formacion_posteriores`) y no Activos fijos.
- La excepción del reparto (abajo) se deja con salida a mano: la causa de fondo es que Planilla acepta períodos anteriores
  a E, que es de CT-ORI-p.
- El plazo que queda cambia el que fijó el representante («antes del primer cliente que use Cultivos con Contabilidad»).

**Excepción conocida (error de carga, no uso normal):** aprobar una planilla de un período terminado antes de E con trabajo
común del campo, repartir ese mes de la bolsa común, cerrar la carga y anular el reparto. No pasa en silencio: al cerrar
la carga sale en `costos_anteriores_al_inicio`, que pide motivo, y al anular queda `con_error` con
`anulacion_de_lo_recogido_por_revisar`. Salida: partida del contador y «Marcar como resuelto».

**Pendientes**

- **Caso `posterior` (F después de E)**, punto de partida que valida `contador-guatemala` antes de programar:
  `aplicacion_anulada`, `cosecha_anulada`, `ciclo_reabierto`, `ajuste_de_renta_anulado` e `inicio_de_produccion_anulado`
  traen la fecha del documento y van en los dos conjuntos; `asignacion_anulada`, `renta_en_especie_anulada`,
  `reparto_anulado`, `perdida_anulada` y `compra_ya_contada_anulada` llevan la fecha de la anulación y quedan fuera;
  `cargo_de_depreciacion_anulado` depende de quién lo anuló y el evento tendría que decirlo. `aplicacion_anulada` usa una
  partida accesoria y no el motor de lo recogido: hay que cambiar la regla y comprobar qué le pasa al rearmar. El inicio
  de producción toca `activo_fijo`, hoy en `DE_UN_PASO_PENDIENTE`.

**Respuesta del representante del usuario (2026-12-26)**

1. Se confirma el plazo: el caso `posterior` va antes de la primera empresa con Cultivos cuya contabilidad empiece después que la empresa, incluida la que ya usa Arrancar y enciende Contabilidad más tarde.
2. Se confirma la salida a mano del reparto, solo hasta CT-ORI-p. Ese paso define qué hace Planilla con un período terminado antes del inicio de la empresa y prueba anular ese reparto.
3. En la primera finca, la contabilidad empieza el mismo día que la empresa.



## CT-ORI-ST hecho (2026-12-26)

Programado según el dictamen de abajo, con las correcciones del plan técnico vistas en el código. Sin migración,
permisos, configuración, RLS ni Excel.

**Qué hace**

- **R1.** El libro pregunta `declaradoDesde(periodo, creadoEn)`: la última declaración o rectificación del período hecha
  desde que se registró el documento. Lo de fuera del libro (`muestraEnReportesSat` falso) nunca iba en ella. El evento
  `documento_anulado` sigue en versión 2.
- **R2.** `conElIvaDeclarado`: si el documento se declaró y alguna partida vigente tiene una línea de IVA crédito, se
  reversan todas. El descarte de Activos fijos tiene otro origen y lo deshace su propio evento; cuadra con descarte en el
  mes de la compra y en el de la anulación.
- **R4.** Con crédito fiscal, eliminar lo declarado responde 409 `documento_ya_declarado`, con el bloqueo encendido o no
  (encendido y sin reabrir sigue saliendo `periodo_declarado`).
- Al anular lo declarado se pide rectificar (y en la nota de crédito, consultarlo); los textos no citan artículos.
- **Cómo se salda «IVA por rectificar»:** partida manual al presentar la rectificación (dictamen, sección 3).

**Decisiones (el representante puede revertirlas)**

- **D-1. R3 no se programó; CT-ORI-t se cierra con DEMO-6j.** La compra anulada por error de captura sigue contando en
  el auxiliar del mes hasta el día de anularla, y la conciliatoria `anulada_despues` la explica: nada queda sin
  explicar ni pide motivo. Con R3 y esa regla a la vez habría una diferencia nueva de −Q11,200. **Contradice R3 del
  dictamen: falta que lo confirmen `contador-guatemala` y el representante.** Si prefieren R3, es un paso aparte que
  además quita la regla C, excluye esas compras de la regla B y rehace las pruebas de DEMO-6j.
- **D-2. Lo declarado no se elimina**, aun con el bloqueo apagado: cambia lo que antes se permitía. Falta la
  confirmación del representante.
- **Art. 20.** El representante pidió su texto oficial antes de programar y no se pudo leer: se programó igual porque
  las partidas no dependen de él y los textos no citan artículos. Falta cotejarlo.
- Los textos de la pantalla de períodos aclaran «con crédito fiscal» en lo de no eliminar.

**Pendientes y casos con salida a mano**

- Lo de la sección 8 del dictamen; CT-ORI-j sigue aparte.
- Las partidas sin rol de línea (anteriores a CT-ORI-m) no se reconocen como IVA y se anulan como antes; no hay
  empresas en producción.
- Regla B en las puentes: si la baja cae en un mes ya cerrado puede dar una diferencia falsa; motivo en el cierre.
- Registrar y declarar al mismo tiempo con el bloqueo apagado puede contar el documento como declarado.
- Ventas declaradas y anuladas: R2 solo mira el IVA crédito; el débito fiscal no se revisó.
- El plazo de CT-ORI-s («antes del primer cliente que use Contabilidad con crédito fiscal») ya no aplica: está hecho.

### Dictamen del contador (CT-ORI-s y CT-ORI-t, 2026-12-26)

**Veredicto:** el diseño escrito es **correcto con ajustes**. Los dos pasos caben en uno solo de servidor, sin migración, permisos ni configuración nuevos. Es lectura de código y diseños; no se corrió ninguna prueba.

**Prioridad:** ninguno frena a la finca. `lista-primer-cliente-finca.md` (líneas 275 y 278) ya los dejó «a mano». `diseno-contabilidad.md` (1341 y 1342) todavía dice «obligatorio antes del primer cliente en producción»: hay que alinear las dos.

#### 1. Qué está hecho de verdad

| Tema | En el código | Falta |
|---|---|---|
| IVA a `iva_por_rectificar` | Sí. `AjustadorDeReversa` lo hace por el rol de la línea (CT-ORI-m), también en lo que recogió la apertura | Solo actúa al **reversar** |
| Error de captura con el mes contable abierto | `CanceladorDePartidas.deshacer` **anula** la partida e ignora `periodoDeclarado` | El mayor pierde un IVA ya declarado. **El diseño no lo menciona** |
| Mes declarado y reabierto | `ControlDePeriodosEnBaseDeDatos.estadoDe` solo mira el estado de hoy | Al reabrir da falso. El historial (`declaraciones_de_periodos`) sí conserva la declaración |
| Compra registrada **después** de declarar | Con el control apagado, da «declarado» | Ese IVA nunca se declaró: no va a rectificar |
| Eliminar en un mes declarado | Permitido con el control apagado; su evento no dice si se declaró | Se borra la prueba de algo declarado |
| Puentes de Activos fijos e Inventarios | Ya siguen al mayor (`compraQueCuentaEnLaPuente` y `comprasReversadasDespues`) | — |
| Cuentas por pagar | Cuenta lo anulado hasta el día de anularlo (`saldos-al-corte.sql.ts`) y no usa `comprasReversadasDespues` | Es la diferencia de Q11,200 |

#### 2. Reglas

**R1. «Se declaró» es un hecho del documento, no del estado del mes (s).** `periodoDeclarado` es verdadero si existe una declaración o rectificación de ese período, distinta de una reapertura, con `creado_en` igual o posterior al del documento. Reabrir no la borra y el control encendido o apagado no influye.

**R2. IVA declarado: siempre se reversa (s).** Si `periodoDeclarado` es verdadero y alguna partida vigente del documento tiene una línea `iva_credito_fiscal`, se reversan **todas** sus partidas (también descarte o marca) con la fecha de la anulación, aunque el mes siga abierto. Se decide una vez por documento, para no reversar la compra y anular su accesoria. Sin línea de IVA crédito, R2 no aplica.

**R3. El auxiliar sigue al mayor (t).** En la cuadratura, una compra anulada cuenta en Cuentas por pagar solo si la recogió la apertura y se anuló después del corte, o si su partida se reversó después del corte. Si la partida se **anuló**, no cuenta en ningún corte. Es la regla de las puentes y la ya decidida para CT-ORI-j: queda una sola.

**R4. No se elimina lo ya declarado (s).** Si la empresa tiene crédito fiscal y el documento estaba en una declaración, solo se puede **anular**.

##### Por qué cambio mi recomendación en CT-ORI-t
Antes recomendé reversar siempre que la anulación cayera en un mes posterior. La retiro:

| | Reversar siempre | El auxiliar sigue al mayor (**elegida**) |
|---|---|---|
| Error de captura de febrero | Febrero conserva Q10,000 de gasto que nunca existió | Febrero queda en 0 |
| Contra el Libro de compras | Mayor con IVA de 1,200; libro en 0 | Los dos en 0 |
| Error de diciembre visto en enero, sin declarar | El gasto queda en el año equivocado | Año correcto |
| Regenerar febrero | Bloqueado (`reversa_en_otro_periodo`) | Se puede |
| Código | Cambia el motor | Una condición que ya existe |

Con IVA declarado sí se reversa, porque el mayor debe conservar lo que se presentó.

#### 3. Partidas y cuadre
Compra del 10/02/2027 por Q11,200.00 (10,000.00 más IVA de 1,200.00), anulada el 05/03/2027, con febrero contable abierto.

**A. General, error de captura, sin declarar.** La partida de febrero se anula; no hay partida nueva.

**B. General, febrero ya declarado, reabierto o no, con cualquier causa.** Partida del 05/03:

| Cuenta | Debe | Haber |
|---|---:|---:|
| Proveedores | 11,200.00 | |
| Gasto | | 10,000.00 |
| IVA por rectificar | | 1,200.00 |

**C. Pequeño contribuyente o empresa sin crédito fiscal.** La compra fue Debe gasto 11,200.00 / Haber Proveedores 11,200.00.
- Error de captura: se anula, aunque el mes esté declarado.
- FEL anulada por el emisor: el 05/03, Debe Proveedores 11,200.00 / Haber gasto 11,200.00.

**D. Nota de crédito de Q1,120.00 ya declarada y luego anulada (general).** El 05/03: Debe gasto 1,000.00 e IVA por rectificar 120.00 / Haber Proveedores 1,120.00.

**Cuadre (saldos acumulados):**

| Caso | Corte | Proveedores, mayor | CxP, cuadratura | IVA crédito | IVA por rectificar | Libro de compras de febrero |
|---|---|---:|---:|---:|---:|---|
| A | 28/02 | 0 | 0 (hoy 11,200) | 0 | 0 | 0 |
| A | 31/03 | 0 | 0 | 0 | 0 | 0 |
| B | 28/02 | 11,200 | 11,200 | 1,200 | 0 | Declarado: 1,200 |
| B | 31/03 | 0 | 0 | 1,200 | −1,200 | Hoy: 0 = 1,200 − 1,200 |
| C, error | 28/02 y 31/03 | 0 | 0 | — | — | 0 |
| C, emisor | 28/02 | 11,200 | 11,200 | — | — | 0 |
| C, emisor | 31/03 | 0 | 0 | — | — | 0 |

El IVA crédito se muestra antes de la partida mensual de liquidación que hace el contador.

**Cómo se salda «IVA por rectificar»** (partida manual al presentar la rectificación):
- **Resulta impuesto por pagar:** Debe IVA por rectificar 1,200.00 / Haber Bancos 1,200.00. Intereses y mora, en líneas aparte; su deducibilidad la decide el contador.
- **Solo baja el remanente de crédito:** Debe IVA por rectificar 1,200.00 / Haber IVA crédito fiscal 1,200.00.
- **Nota de crédito (D), si la SAT acepta el aumento:** Debe IVA crédito 120.00 / Haber IVA por rectificar 120.00. **Si no lo acepta:** Debe gasto (el contador define si es deducible) / Haber IVA por rectificar.

#### 4. Dictamen sobre la nota de crédito anulada

| | |
|---|---|
| **Ley** | Art. 20 de la Ley del IVA: el crédito se reporta en su mes o, como máximo, en los dos siguientes. Art. 106 del Código Tributario: se puede rectificar antes de ser notificado de la audiencia; si resulta impuesto y se paga junto con la rectificación, los intereses bajan 50 % y la mora 85 % |
| **Práctica** | Según Deloitte (2019), el sistema de la SAT no deja aumentar el crédito al rectificar meses anteriores. Prensa Libre dice lo mismo, pasado el plazo del art. 20 |
| **Mi opinión** | El crédito de la factura original se reportó a tiempo y la nota anulada solo lo había rebajado. Es defendible, pero no seguro: se deja en «IVA por rectificar» y no se promete recuperarlo |

**Límite de las fuentes:** no pude leer el texto oficial de los arts. 17 y 20 (los PDF no se dejaron extraer). El art. 20 viene de una transcripción secundaria; el 106, de un resumen de Wikisource; Deloitte y Prensa Libre, de extractos del buscador. El representante pidió el texto oficial antes de programar CT-ORI-s. Las partidas no dependen de él, pero **los textos no deben citar artículos** hasta cotejarlo.

#### 5. Qué se programa
**Sin tablas ni migración**: la restricción única `(empresa, período, secuencia)` ya sirve de índice. Permisos: los de hoy.

| Dónde | Cambio |
|---|---|
| Libro de compras: `ControlDePeriodos`, su versión Drizzle y su doble | Método nuevo `declaradoDesde(periodo, creadoEn)`: devuelve la última declaración que incluyó el documento, o `null` |
| `anular-documento.ts` | El evento usa ese método en vez de `estadoDe`. Sigue en versión 2 |
| Caso de uso de eliminar | Rechazo de R4 (409, `documento_ya_declarado`) |
| `cancelador-de-partidas.ts`, `cancelar` | R2: decide la forma una vez, mirando todas las partidas vigentes |
| Cuentas por pagar: `responder-saldos-de-auxiliares.ts` y `saldos-para-contabilidad.drizzle.ts` | R3: recibe `comprasReversadasDespues` y el inicio contable, y reutiliza `compraQueCuentaEnLaPuente` con `documento_id`. Solo para documentos con origen `libro_de_compras`; los saldos iniciales, como hoy. Solo con propósito de cuadratura |

El reporte de saldos de Cuentas por pagar **no cambia**: sigue mostrando lo que se debía según lo registrado ese día.

**Textos**
- Al anular, en vez del aviso genérico: «Este documento ya se declaró en 2027-02 (SAT-2237 nº 123). Presente la rectificación en la SAT y declare otra vez ese mes aquí.»
- Si es nota de crédito, se agrega: «Al anularla sube su crédito fiscal y la SAT puede no aceptarlo. Consúltelo con su contador antes de rectificar.»
- Al eliminar: «Este documento ya se declaró en 2027-02. No se puede eliminar: anúlelo, para que quede el registro.»
- `textos-de-periodos.ts`, línea 21: quitar «y eliminar» y agregar «Lo que ya iba en una declaración se anula, no se elimina».
- Sin crédito fiscal no sale ninguno.

#### 6. Pruebas

| # | Caso | Resultado |
|---|---|---|
| 1 | A | Partida anulada; mayor y CxP en 0 en febrero y marzo |
| 2 | B sin reabrir (control apagado) y B reabierto (encendido) | La misma partida; mayor y CxP: 11,200 en febrero y 0 en marzo; IVA crédito 1,200 y por rectificar −1,200 |
| 3 | Declarado el 15/03, compra registrada el 20/03 en febrero y anulada el 22/03 | Se anula; IVA por rectificar 0 |
| 4 | Pequeño contribuyente y sin crédito, mes declarado, error de captura | Se anula; sin línea de IVA ni aviso |
| 5 | FEL anulada por el emisor, sin crédito | Reversa por 11,200; CxP 11,200 en febrero y 0 en marzo |
| 6 | D | Por rectificar +120; Proveedores 0 |
| 7 | B con ISR retenido de 500 | Debe Proveedores 10,700 y retención 500 / Haber gasto 10,000 e IVA por rectificar 1,200 |
| 8 | B en la puente, con descarte en febrero y con descarte en marzo | Puente igual a su auxiliar en los dos cortes |
| 9 | Febrero contable cerrado, sin declarar | Reversa en marzo con IVA crédito −1,200; CxP cuadra |
| 10 | Compra recogida por la apertura y anulada después | CxP como hoy, sin cambio |
| 11 | Regenerar febrero | En A se puede; en B, `reversa_en_otro_periodo` |
| 12 | Eliminar lo declarado, con y sin crédito fiscal | 409; sin crédito, como hoy |
| 13 | Sin enlace de «IVA por rectificar» | `con_error`, `falta_enlace`; se resuelve al reprocesar |

#### 7. Decisiones de producto (resueltas con criterio escrito; el representante puede revertirlas)

| # | Decisión | Criterio usado |
|---|---|---|
| D-1 | En CT-ORI-t, el auxiliar sigue al mayor, y no reversar siempre | «Lo más corto que dé cifras correctas en el uso normal» (2026-12-24) y la regla ya aprobada para CT-ORI-j. **Debe volver al representante**: su punto 8 así lo pide |
| D-2 | R4: no eliminar lo declarado, aun con el control apagado | «La regla vale con el control encendido o apagado» (punto 4). **Cambia lo que hoy se permite** |
| D-3 | El reporte de saldos de CxP no cambia | Lo más corto; el cierre ya cuadra |

#### 8. Qué queda fuera
- **Compra de diciembre ya declarada, anulada en 2027 con 2026 abierto:** el gasto se rebaja en 2027. A mano: el 31/12/2026, Debe ajustes de ejercicios anteriores 10,000 / Haber gasto 10,000; en la fecha de la reversa, Debe gasto 10,000 / Haber ajustes 10,000. Conviene decirlo en la ayuda del cierre.
- **FEL anulada por el emisor antes de declarar (general):** el mayor muestra Q1,200 de IVA en febrero y el libro 0; se iguala en marzo.
- **Compra registrada tarde en un mes declarado:** ese IVA adicional lo revisa el contador.
- **Declaración presentada en la SAT pero no marcada en Arrancar:** el sistema no la conoce; sigue el aviso genérico.
- **Partida automática al presentar la rectificación:** es manual (sección 3).
- **CT-ORI-j:** adopta R3, pero su `costoSql` se programa aparte.
- **Sin revisar:** el mismo corte en Caja chica y Cuentas por liquidar (`documentos_por_asignar`), y qué hace Cuentas por pagar al anular una compra que ya tiene pagos.

**Preguntas al representante:** ¿confirma D-1 y D-2? ¿La fila de s y t pasa a «antes del primer cliente que use Contabilidad con crédito fiscal» (s) y «con Contabilidad» (t)?

**Fuentes:** [Ley del IVA, transcripción secundaria del art. 20](https://livinginguatemala.com/es/tramites/visor-iva-sat/) · [Decreto 27-92, PDF del TSE, no leído](https://www.tse.org.gt/images/UECFFPP/leyes/decreto_27-92-iva.pdf) · [Código Tributario, art. 106](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)) · [Deloitte, septiembre de 2019](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/190912-taxalert-septiembre.pdf) · [Prensa Libre](https://www.prensalibre.com/?p=7620117) (enlace probable: el buscador no ligó cada extracto con su página)

## Respuesta del representante del usuario (2026-12-26): CT-ORI-t y CT-ORI-s (D-1 y D-2)

- **D-1, cerrado.** CT-ORI-t queda cerrado con DEMO-6j. R3 («el auxiliar sigue al mayor») no se programa; el contador lo
  confirmó al revisar.
- **Caso raro anotado, sin programar:** el mismo corte en Caja chica y Cuentas por liquidar
  (`documentos_por_asignar`). Si sale una diferencia en el cierre, se cierra con motivo.
- **D-2, regla fija.** Con crédito fiscal, lo declarado se anula y nunca se elimina, con el bloqueo de períodos
  declarados encendido o apagado.
- **Pendiente anotado:** la pantalla todavía ofrece «Eliminar» en lo declarado; el servidor lo rechaza con 409
  `documento_ya_declarado`.

El dueño puede cambiarlas.
