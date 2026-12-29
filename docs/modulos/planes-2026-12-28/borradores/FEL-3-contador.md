# Revisión contable y fiscal: «Factura electrónica» (`facturacion-fel`), 2026-12-28

## Veredicto: **correcto con ajustes**

La base es buena: solicitud guardada con la venta, referencia única, libro al certificar y partida puente. Hay **8 correcciones obligatorias** (tabla 1). Las más serias:
- la venta a consumidor final (CF), que no se podría devolver;
- el rechazo de la SAT, tratado como anulación;
- las frases, que no tienen dónde guardarse;
- la venta entregada y sin certificar al cerrar el mes.

**Límite de esta revisión.** El portal de la SAT respondió 403. No leí las «Reglas y Validaciones» vigentes ni el texto oficial de la Res. SAT-DSI-1793-2026. De la resolución usé resúmenes por artículo; de la Ley del IVA, transcripciones de terceros.
Certeza: **A** = ley, por transcripción; **M** = varias fuentes secundarias o copia de un documento de la SAT; **B** = una sola fuente o sin cotejar.

## 1. Qué corregir antes de programar

| # | Qué dice el diseño | Por qué está mal | Cómo queda | Paso |
|---|---|---|---|---|
| **C1** | Devolver: «primero la nota», para toda venta. No distingue CF | Varias fuentes dicen que ya **no se admiten notas de crédito ni de débito a CF**. También que la factura a CF solo se anula en línea **el mismo día o el siguiente**; después, anulación extemporánea que la SAT autoriza (**M**, sin texto oficial) [1][2][3]. Una tienda no podría devolver casi nada | Regla por receptor. **CF dentro del plazo:** anular y facturar de nuevo lo que sí se llevó. **CF vencido:** trámite «anulación extemporánea», que se pide en la Agencia Virtual. Mientras no salga, la mercadería puede volver, pero **el libro y el IVA no bajan**, y lo devuelto en dinero queda en una cuenta por regularizar. Plazo y prohibición, en configuración de instalación | FEL-10, FEL-11 |
| **C2** | Rechazada por la SAT: «anular con causa "rechazada por la SAT"» | Según el art. 7 de la resolución, el DTE **solo vale si la SAT lo acepta** (**M**) [4][5]. Lo no aceptado no se anula: se reemplaza. Y si el bien ya se entregó, **el IVA se debe desde la entrega** (Ley del IVA art. 4 num. 1, **A**) [6] | No enviar anulación al certificador, salvo que su manual la pida. Causa propia en el libro: `rechazado_por_la_sat`, distinta de `fel_anulada_en_la_sat`. La factura nueva **sustituye** a la rechazada en una sola transacción: sin segundo ingreso, cargo ni salida de inventario. Quitar «Repetir venta», que duplicaría inventario y caja. Hasta sustituirla, cuenta como pendiente del mes | FEL-16, y probarlo desde FEL-7 |
| **C3** | Las frases llegan en FEL-14. En datos solo hay `resolucion_isr` | El dueño pidió «programa las frases y códigos». Hoy **ninguna tabla guarda la base legal de una exención**, y la ley la exige en la factura de operaciones exentas (Ley del IVA art. 29 a, **A**) [7]. Sin ella no se certifica una línea exenta | Ver §3. Catálogo con versión y vigencia, y el dato de exención en el producto. La estructura va **antes** del simulador | FEL-3 y FEL-6 |
| **C4** | El crédito pendiente no lleva partida, pero el costo sí se carga | Queda costo sin ingreso y una deuda invisible. Si cruza el mes, faltan el ingreso (NIIF para PYMES, sección 23) y el débito de IVA, que nace con la entrega (art. 4 num. 1) | Partidas de §4: el puente toma **el total de la venta entregada**, y hay ajuste al cierre | FEL-8 |
| **C5** | «Anular certificada» no menciona plazo | La regla general es hasta el **vencimiento de la declaración mensual del IVA** del mes de emisión (**M**; vigente desde el 1/9/2023) [1][8]. El código ya la tiene en `plazo-de-anulacion-en-la-sat.ts` | Revisar el plazo **antes** de pedir. Vencido: nota de crédito (con NIT o CUI) o anulación extemporánea. Exigir que no haya notas vigentes sobre esa factura. Si el mes ya se declaró, avisar que hay que rectificar | FEL-10 |
| **C6** | «Anulada en la SAT, pero no se pudo devolver el dinero (turno cerrado)»: todo queda por completar | El efecto fiscal ya ocurrió. Si el libro espera a la caja, declara de más | Separar en dos. **Enseguida:** libro, IVA y cargo. **Después:** dinero y mercadería. Lo cobrado queda como saldo a favor del cliente hasta devolverlo | FEL-10 |
| **C7** | `RECI` está entre las «facturas» | El contrato `TipoDteDeUnaVenta` no lo incluye. En el libro no entra a cartera ni a los reportes de la SAT, y Contabilidad responde «El recibo todavía no se registra solo». Además es para entidades y servicios exentos, no para cualquier venta (**B**) [2] | Sacarlo de la primera versión, o darle su propio paso: sin libro de IVA, con cartera y partida propias. Impedir activar una forma con certificador y `RECI` | FEL-7 |
| **C8** | «Certificada, falta registrarla» se reintenta aunque el mes esté declarado | Reintentar contra un mes declarado falla siempre | Tras el primer rechazo por período pasa a «Necesita que usted haga algo»: registrar en su mes con motivo y aviso de rectificar. Nunca moverla de mes | FEL-7 |

## 2. Tipos de DTE por régimen

| Régimen del mes | Contado | Crédito | IVA | CF |
|---|---|---|---|---|
| General | `FACT` | `FACT` o `FCAM` | 12 % incluido | Menos de Q2,500 |
| Pequeño contribuyente | `FPEQ` | `FPEQ` o `FCAP` | Sin desglose ni crédito para el comprador | Menos de Q2,500 |
| Primario | `FARP` | `FCRP` | Sin IVA | **No admite CF** (**M**) [2][9] |
| Pecuario | `FPEC` | `FCPC` | Sin IVA | **No admite CF** (**M**) |
| No afiliado | Ninguna | Ninguna | — | — |
| Electrónico y agropecuario, derogados | Ninguna | Ninguna | — | — |

**Está bien:** los códigos y la validación por régimen del mes. La tabla de `tipos-de-factura-del-regimen.ts` debe ser la única.

**Falta:**
1. **Regla de CF por tipo de documento**, no solo por monto. En primario y pecuario pide NIT o CUI siempre. Las cambiarias también: son título de crédito y necesitan deudor (**opinión**). El contrato del libro exige `clienteId`, así que hay que definir qué cliente lleva una venta a CF.
2. **Cambiarias:** el documento neutral debe llevar los abonos pactados (número, vencimiento, monto). En la venta mixta, solo lo que queda al crédito. Cotejar el complemento en FEL-0.
3. **Bloquear antes de vender** lo que la v1 no sabe emitir: línea de `exportacion` (pide complemento) y productos con otros impuestos, como combustibles. Hoy solo dice «exportación se deja».
4. **`NABN`:** no ofrecerla sola como salida de una nota tardía. Las fuentes no coinciden en su uso [2][3], y en Arrancar no rebaja IVA. Solo si el usuario la elige, con aviso.
5. **Notas:** referencia obligatoria con autorización, serie y número del origen (**M**) [1].
6. **Cuándo se emite.** Bienes: a la **entrega real**. Servicios: al **recibir el pago** (Ley del IVA art. 34, **A**) [10]. La solicitud debe nacer también en «Entregar pedido», no solo en «Vender». Un servicio al crédito facturado hoy genera el IVA hoy: avisar y ofrecer facturar al cobrar.
7. **Corregir una rechazada:** no puede limitarse al receptor. También se rechaza por frase, establecimiento o afiliación. Esas se corrigen en su configuración y se reenvía, sin anular la venta.

## 3. Frases

Salen **solas** de los datos fiscales del mes y de cada línea. El cajero nunca las elige.

| Frase | Cuándo | De dónde sale | Falta |
|---|---|---|---|
| ISR: pagos trimestrales, retención definitiva o pago directo | Según régimen de ISR | Historial fiscal del mes | Pago directo: número, fecha **y vigencia** de la resolución. Una sola fila por empresa pierde la historia |
| Agente de retención del IVA | Si lo es ese mes | Historial fiscal | — |
| «No genera derecho a crédito fiscal» | `FPEQ`, `FCAP`; confirmar primario y pecuario | Tipo de DTE | Código exacto |
| Exenta o no afecta | Cada línea sin IVA en régimen general | Producto o concepto | **Escenario y base legal**, por producto. Sin él, no se puede vender con esa forma |
| Exento de ISR | Emisor exento | Historial fiscal | Escenario y resolución |
| Nota de crédito tardía (tipo 9, escenario 22) | Desde el **tercer mes calendario** | Mes de la factura contra mes de la nota | Regla nueva |

- **Textos del ISR y del pequeño contribuyente:** Reglamento del IVA, art. 30 num. 3 [11].
- **Frase 9-22:** no reutilizar el aviso actual del libro. Ese cuenta dos meses **por fecha**; la SAT contaría **por mes calendario** (**M**) [12]. Las fuentes se contradicen sobre si aplica también a las notas de débito [3][12].
- **Ley del IVA art. 17:** da dos meses para registrar la nota. La pérdida de crédito que dice expresamente es para las **notas de débito** (**A**) [13]. No afirmar en pantalla más que eso.
- **Catálogo:** guardar tipo, escenario, texto, DTE admitidos, vigencia y versión de la SAT. La certificación guarda las frases enviadas.
- **Códigos:** cargarlos como «sin cotejar» para el simulador. El primer adaptador real no se activa hasta cotejarlos.

**Cambio de pasos:** dividir FEL-14. **FEL-14a** (estructura, reglas y captura del dato) va antes de FEL-7 y no espera a nadie. **FEL-14b** (códigos y XML oficiales) espera FEL-0.

## 4. Momento del libro y de la partida

**Libro al certificar (NC-P10 a): se mantiene.** El art. 7 no obliga a esperar: el débito nace de la emisión o de la entrega, no del acuse. Condición: `sin_confirmar` y `rechazada` cuentan como pendientes al declarar el mes. No decir «aceptada» sin acuse o cruce.

**Partidas corregidas**

| Momento | Debe | Haber |
|---|---|---|
| Entregada y pendiente | Caja o banco (pagado) + **Clientes, por facturar** (crédito) | Ventas por certificar, **por el total** |
| Costo, a la entrega | Costo de ventas | Inventario |
| Certificada (la hace el libro) | Clientes | Ventas e IVA débito |
| Certificada, cierre del puente | Ventas por certificar (total) | Clientes (pagado) + Clientes, por facturar (crédito) |
| **Fin de mes, entregada y aún sin certificar** | Ventas por certificar | Ventas + **IVA pendiente de documentar** |
| Al certificarse después | Reversa del ajuste anterior | |
| Anulada sin certificar | Ventas por certificar | Caja, o saldo a favor si no se devolvió + Clientes, por facturar |
| Anulada sin certificar, si volvió la mercadería | Inventario | Costo de ventas |

- **Ajuste de fin de mes:** solo con régimen de débito lleva IVA; en los demás, todo a Ventas. Lo propone el sistema y lo confirma el contador. `iva_pendiente_de_documentar` ya está previsto en §17 del diseño de Ventas.
- **Medios de pago:** definir cada uno. Hoy la tarjeta **no tiene partida** (`ventas-dinero.ts`). Si el banco ya asentó el dinero en su nota contra Clientes, el puente lo contaría dos veces. Faltan también anticipos aplicados y retenciones del cliente.
- **Recibo:** lleva la fecha en que entró el dinero, aunque nazca al certificar.
- **Al declarar el mes, contar cinco grupos:** pendientes, inciertas, rechazadas, certificadas sin registrar y anulaciones en trámite. Con confirmación y motivo, sin bloqueo duro: está bien así.

**Fecha de emisión: correcta la regla, falta el límite.** Copias de las Reglas de la SAT dicen que el certificador rechaza una emisión de más de **cinco días** antes de la certificación (**M**) [14].
- Avisar desde el tercer día, con el límite en configuración y marcado «por cotejar».
- «Emitir con la fecha de hoy» debe **recalcular** régimen, tipo y frases, y guardar aparte la **fecha de entrega**. Si cambia de mes, avisar que el IVA pudo nacer en el mes de la entrega.
- Fecha y hora siempre de Guatemala.

## 5. IVA y casos con cifras

| Caso | Revisión |
|---|---|
| A, B, D, E, G, H | Los números cuadran. En **B**, indicar el tipo de DTE y usar el puente por Q1,120.00. En **D**, decir a dónde van los Q336.00 (deuda, dinero o saldo a favor) y que el cliente tiene NIT o CUI |
| **F** | El ejemplo no es realista. El XML admite muchos decimales (un certificador muestra 535.7142857142) [15]. Tres líneas de Q5.00 dan 0.535714 × 3 = 1.607, o sea **Q1.61**, no 1.62. Calcular con al menos 6 decimales y redondear **una vez**, al pasar al libro. Base = total − IVA |
| G | Correcto. El límite de Q2,500 está en el Reglamento art. 30 num. 9 (AG 12-2023) [16]. El tope de Q500 para servicios básicos quedó sin efecto, según la misma fuente: no programarlo |

**Agregar cuatro casos:** cliente que retiene IVA o ISR; línea exenta con su base legal; pendiente que cruza el mes; devolución de una venta a CF.

## 6. Contingencia

Dejarla «hasta que haya plazo oficial» **no es correcto para vender en mostrador**. Entregar el bien sin documento incumple el art. 34, y no emitir o no entregar factura puede llevar a cierre temporal (Código Tributario arts. 85 y 86).

El procedimiento ya se conoce (**M**) [17]:
1. El documento se titula «Documento en contingencia» y lleva número de acceso, sin autorización, serie ni número.
2. Lleva una leyenda para consultar el DTE en la SAT.
3. Se certifica **de inmediato** al volver la conexión.
4. Se avisa a la SAT en la Agencia Virtual: inicio, fin, establecimiento, motivo y cantidad.
5. Se guarda la prueba de la falla.

**Correcciones:**
- El plazo es un dato configurable, no un requisito para diseñar. Lo que sí falta es el anexo 5.4 (número de acceso): sumarlo a FEL-0.
- Reservar ya `numero_de_acceso` y `en_contingencia_desde` en `solicitudes`. Si ya se entregó un documento con ese número, el reintento debe conservarlo.
- Mover FEL-19 **antes del primer cliente real con mostrador**. La demo no la necesita.
- Mientras tanto, cambiar el texto «se puede seguir vendiendo» por: «La venta quedó guardada, pero el cliente aún no tiene factura. Si se la lleva ahora, entréguesela en cuanto salga».
- **«Constancia de pago. No es factura»: de acuerdo.** Sin IVA desglosado, serie ni la palabra «contingencia». No sustituye el documento de contingencia.

## 7. Lo que está bien

- La base impide dos solicitudes vivas, y la incierta nunca vuelve sola a pendiente.
- Comparar el XML con lo enviado antes de registrar.
- Varias conexiones a la vez: la resolución lo permite (art. 14) [4][5].
- Conservar el XML. Mínimo 4 años de prescripción (Código Tributario art. 47); recomiendo 5 por los libros. Debe poder descargarse aun con el módulo apagado.
- Empresa de práctica separada y sin conversión a real.
- «Venta con factura» intacta.
- El certificador contrata con cada emisor (art. 21) [4][5]: cada cliente contrata el suyo.

## 8. Preguntas

**Para `representante-del-usuario`**

| # | Pregunta | Recomendación |
|---|---|---|
| 1 | Devolver una venta a CF fuera del plazo de anulación | Permitir cambio de producto o saldo a favor. Devolver dinero solo con permiso, y mostrar que la factura sigue vigente |
| 2 | ¿Pedir NIT o CUI también en ventas a CF menores de Q2,500? | No obligar. Sugerirlo: «Con NIT o CUI podrá hacer una nota de crédito si devuelve» |
| 3 | Servicio al crédito: ¿facturar al vender o al cobrar? | Que lo elija cada forma de venta, con «al cobrar» por omisión |
| 4 | ¿`RECI` sale de la primera versión? | Sí. Se hace cuando lo pida un cliente exento |
| 5 | Contingencia antes del primer cliente con mostrador | Sí |

**Para el dueño:** solo ampliar su pregunta 4 (descargar del portal). Sumar el **anexo 5.4 del número de acceso**, el **catálogo de frases vigente** y las reglas de **anulación y notas a consumidor final de 2026**.

**Para `arquitecto-de-datos`:** vigencia de la resolución de ISR, base legal de exención por producto, catálogo de frases, causa `rechazado_por_la_sat` con sustitución, fecha de entrega separada de la de emisión, abonos de cambiaria y columnas de contingencia.

**Por cotejar en FEL-0:** todo lo marcado M o B. También el número de la resolución: Andersen la cita como 4793 y las demás fuentes como **1793**.

## Fuentes

1. [INDRESE, noticias FEL](http://www.indrese.com/noticias/index.html). Su aviso sobre CF (13/8/2026) es preventivo
2. [Catálogo de DTE](https://livinginguatemala.com/tramites/electronic-invoicing-fel-guatemala/), que cita Reglas v2.1
3. [Manual FEL de MRDC](https://mrdc.tech/manual-fel-guatemala) e [iofacturo](https://www.iofacturo.com/blog/guatemala-nuevas-validaciones-para-ncre-y-ndeb-emitidas-despues-de-dos-meses/), leídos solo en extracto del buscador
4. [Resolución SAT-DSI-1793-2026, transcripción](https://financialgroupgt.wixsite.com/empaguate/post/resoluci%C3%B3n-de-superintendencia-n%C3%BAmero-sat-dsi-1793-2026-el-superintendente-de-administraci%C3%B3n-tributa), leída en resumen por artículo
5. [Vesco, análisis de la resolución](https://vescco.tax/blog/nueva-resolucion-fel-sat-2026-9-puntos-que-pueden-costarle-el-credito-fiscal/) y [Andersen, boletín 20-2026](https://gt.andersen.com/sites/default/files/img-contenido/boletin_fiscal_20-2026_-_disposiciones_administrativas_para_el_regimen_de_factura_electroica_en_linea_fel_0.pdf)
6. [Ley del IVA, art. 4](https://notarioguatemala.com/leyes/ley-del-iva/articulo-4/)
7. [Ley del IVA, art. 29](https://notarioguatemala.com/leyes/ley-del-iva/articulo-29/)
8. [CodigoNext, requisitos FEL 2026](https://www.codigonext.com/recursos/factura-electronica-guatemala-requisitos-fel-2026/) y [SAT, preguntas frecuentes](https://portal.sat.gob.gt/portal/preguntas-frecuentes/cumplimiento-tributario/), esta última solo en extracto
9. [Gosocket, primario y pecuario](https://gosocket.net/centro-de-recursos/nuevo-borrador-del-libro-de-reglas-y-validaciones-regimen-pecuario-y-primario/), borrador y solo en extracto
10. [Ley del IVA, art. 34](https://notarioguatemala.com/leyes/ley-del-iva/articulo-34/)
11. [Vesco, frases en facturas](https://vescco.tax/blog/frases-a-utilizar-en-facturas-y-notas-de-credito-guatemala/)
12. [LLB, frase 9-22](https://llbsolutions.com/es/notas-credito-electronicas-guatemala-validacion-sat/)
13. [Ley del IVA, art. 17](https://www.jurista.com.gt/laws/ley-iva/articulo-17)
14. Copias de las Reglas de la SAT: [v1.7.1](https://studylib.net/doc/25833197/fel-reglas-y-validaciones) y [v2.0](https://www.studocu.com/gt/document/universidad-mariano-galvez-de-guatemala/biotecnologia/reglas-y-validaciones-dte-version-20-febrero-2025/133865678), solo en extracto
15. [Grupo CDS, XML de un DTE](https://docs.grupocds.com.gt/FEL/API/ProcesoBasico/crearxml.html)
16. Reformas al Reglamento del IVA: [EY](https://globaltaxnews.ey.com/news/2023-5079-guatemalas-ministry-of-public-finance-amends-value-added-tax-regulations) y [Deloitte](https://www2.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/Tax%20Alert%2023-02.pdf), en extracto
17. [Grupo CDS, contingencia](https://docs.grupocds.com.gt/FEL/API/Contingencia/contingencia.html)

Código Tributario arts. 47, 85 y 86 y NIIF para PYMES sección 23: citados por conocimiento profesional y fuentes secundarias, sin cotejar hoy el texto.

## Archivos revisados
Base: `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/diseno-ventas-y-caja.md` (§3, §16, §17, §25.7, §25.15 a §25.23)
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/libro-de-ventas/dominio/tipos-de-factura-del-regimen.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/libro-de-ventas/dominio/tipos-de-documento.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/libro-de-ventas/dominio/regimen-de-la-empresa.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/libro-de-ventas/dominio/plazo-de-anulacion-en-la-sat.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/libro-de-ventas/dominio/reglas-de-notas.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/contabilidad/dominio/hechos/reglas/ventas-del-libro.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/contabilidad/dominio/hechos/reglas/ventas-dinero.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/core/contratos/libro-de-ventas-facturas-de-venta.contratos.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/formas-de-venta.tablas.ts`
