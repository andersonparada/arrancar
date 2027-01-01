# PRO-8 (a a 8e): dictamen del contador y lo que quedó anotado al aprobar

## Dictamen del contador

# PRO-8: dictamen del contador (31-12-2026)

**Veredicto: correcto con ajustes.**
- **PRO-8a a 8d:** se pueden programar con los ajustes E1 a E4 del punto 4.
- **INV-MERMA:** no se programa como está. Le falta el dictamen de experto que pide el reglamento del ISR y contradice una respuesta del dueño (P-3 = a, 2026-11-23).

Marcas: [L] ley o reglamento, [N] norma contable, [O] opinión mía, [C] visto en el repositorio.

## 0. Qué pude leer y qué no

| Leído | No pude leer |
|---|---|
| Sección 13, producción conjunta y subproductos: contenido en tres transcripciones secundarias que coinciden (una lo numera 13.10) | Texto oficial, en la edición 2015 y en la tercera edición (2025) |
| NIC 2, párrs. 6, 14, 16, 28, 34 y 38, en ifrs.org (fragmentos) | |
| Reglamento del ISR (AG 213-2013), art. 14: transcripción privada y dos fuentes que coinciden | Publicación oficial |
| LAT, arts. 21 y 41; Ley del IVA, art. 3 nums. 6 y 7: transcripciones privadas | Publicación oficial |
| Sentencias 226-2015 y 384-2018 de la Corte Suprema, en vLex (resumen de la herramienta) | |
| Código: causas de ajuste, regla de IVA y cuentas de destino | Reglamento del IVA (AG 5-2013), art. 5: solo el resumen del buscador; los PDF no se abrieron |

**Tercera edición:** según un resumen secundario, rige desde el 1-1-2027 y su lista de párrafos cambiados de la Sección 13 no incluye el 13.10. No pude abrirlo. No frena, pero **no cite párrafos en pantalla**.

## 1. Norma para PYMES contra el diseño

| La norma [N] | El diseño | Dictamen |
|---|---|---|
| Lo que no se identifica por producto se reparte con bases racionales y uniformes, por ejemplo el valor relativo de venta | Cantidad pesada × precio | **Correcto** |
| Subproducto **no significativo**: precio de venta menos terminarlo y venderlo, y se resta del principal | Sobrantes a su valor, que baja lo principal | **Correcto**, solo mientras valgan poco |
| Desperdicio anormal: gasto | Lo perdido y dañado sale por ajuste | **Correcto** |
| No da un porcentaje para «significativo» | Aviso al 10 % | Convención válida |
| No trata sobrantes que valen más que el lote | Se topan y lo principal queda en 0 | **Tope aceptable como salida extrema** [O]. Ver E3 |

El orden de la crítica cuando el costo sube o baja después **es correcto**: siempre llega al mismo reparto que calcular de nuevo con los precios guardados, salvo centavos.

## 2. «Gasto para vender»: sí se puede quitar

El precio ya rebajado da el mismo resultado que pide la norma. **Falla si el sistema toma el precio de Ventas**, porque ignora el rebajado. En el caso G:

| Precio usado para el tocino | Costo del tocino | Costo de la carne |
|---|---|---|
| 13.00, rebajado (correcto) | **315.75** | **1,786.25** |
| 14.00, el de Ventas | 336.16 | 1,765.84 |

**Condición:** una casilla por producto en la receta, **«Usar siempre este precio»**. Marcada, el de Ventas no se toma. También evita que una oferta de un día mueva el costo, ahora que ya no se corrige el precio al guardar.

**Con IVA:** el gasto se resta antes del impuesto. (14.00 − 1.00) × 1.12 = **Q14.56**; no es 15.68 − 1.00 = 14.68.

**Ayuda:** «Si todavía le falta terminarlo o gastar para venderlo, ponga el precio ya rebajado y marque "Usar siempre este precio"».

## 3. Merma de vitrina

### Respaldo y cuenta

| Tema | Regla |
|---|---|
| ISR | La merma natural (evaporación, deshidratación) se deduce **solo dentro de márgenes técnicos y con dictamen de un experto independiente o institución competente**: LAT art. 21 num. 17 y AG 213-2013 art. 14 [L]. El estudio propio y el conteo firmado **no bastan** |
| Cuenta, con dictamen vigente | Costo de ventas, en una subcuenta «Merma normal» [O] |
| Cuenta, sin dictamen | Pérdidas no deducibles, como hoy el faltante sin soporte [C] |
| Exceso sobre el porcentaje | Faltante, como hoy |
| Se guarda | Dictamen (quién lo hizo, fecha, vigencia, porcentaje y base), conteo aprobado y cálculo |

La base del dictamen debe ser la del sistema: **porcentaje de lo vendido**. Si el experto lo da sobre existencia o por día, hay que convertirlo.

### IVA

- **Ley:** el faltante genera IVA, salvo en bienes perecederos (art. 3 num. 7) [L]. No nombra la merma normal.
- **Reglamento:** para perecederos pide acta con auditor de la SAT o acta notarial (art. 5, por cotejar).
- **Corte Suprema:** en 2015 y 2018 resolvió que destruir perecederos no causa IVA. Eran productos vencidos, **no secado de carne**; ayuda, pero no lo resuelve.
- **Conclusión [O]:** en carne y queso es defendible no facturarla, pero **no es seguro**.

| Artículo, régimen general | Marca |
|---|---|
| Perecedero, con dictamen y dentro del porcentaje | «IVA por confirmar con su contador», con total mensual. No «Requiere factura», pero tampoco en silencio |
| Perecedero, sin dictamen | Como hoy: «Requiere factura», salvo acta |
| No perecedero (combustible, cemento) | «Requiere factura», aunque tenga dictamen: el dictamen sirve al ISR, no al IVA |

El pequeño contribuyente no tiene débito ni deduce costos: puede usar el porcentaje sin dictamen, solo para control.

### Ejemplo (caso I, régimen general)

Molida a Q21.1987. Vendió 118 lb, faltan 2.5 y lo normal es 2 %: 2.36 lb de merma y 0.14 de exceso.

| Cuenta | Con dictamen | Sin dictamen |
|---|---|---|
| Debe costo de ventas, merma normal | 50.03 | 0.00 |
| Debe pérdidas no deducibles | 2.97 | 53.00 |
| Haber producto terminado | 53.00 | 53.00 |
| IVA si se factura el faltante | 0.36 | 6.36 |
| IVA por confirmar | 6.00 | 0.00 |

### Para `arquitecto-de-datos`

- Causa propia, fuera de `CAUSAS_DE_FALTANTE` y de `CAUSAS_EXCEPTUADAS`.
- Rama propia en `reglaDeIva` y en `cuentaDelDestino`. Hoy todo ajuste sin soporte va a pérdidas no deducibles; un flete tardío debe seguir la cuenta que tomó la merma.
- Dictamen con archivo y vigencia, y marca de perecedero en el artículo si no existe.

## 4. Errores que quedan

| # | Error | Corrección | Cuándo |
|---|---|---|---|
| **E1** | El precio de Ventas pisa el rebajado | Casilla «Usar siempre este precio» | PRO-8a, 8b y 8c |
| **E2** | Sin «Se botó» y con el rendimiento normal vacío, **nadie pregunta** y una pérdida anormal (decomiso, se cortó el frío) se queda en el costo | Conservar «Se perdió» para lo anormal. Con el dato vacío, ayuda fija: «¿Se arruinó algo? Anótelo como pérdida; no es merma» | PRO-8c y 8e |
| **E3** | El aviso del 10 % mira el valor de venta. En el caso H los sobrantes son 3.67 %, no avisa por eso y lo principal queda en cero | Aviso propio y visible: «El hueso y el sebo valen más que lo que costó el lote. Revise el costo o páselos a productos buenos». Queda en la ficha | PRO-8c |
| **E4** | §3.1 aún dice que la cantidad preparada es lo usado **más** lo perdido, y siguen «desecho» y `gasto_para_vender` en las tablas | Limpiar §3 a §5 antes de entregarlo al programador | Antes de PRO-8a |
| **E5** | Quesería de ejemplo: «quedarían Q393.60 antes de otros gastos» omite el 5 % del pequeño contribuyente | 773.60 × 5 % = 38.68; quedan **Q354.92** antes de otros gastos. Revise también que sus ventas quepan en el límite del régimen (no lo cotejé) | Ejemplo |
| **E6** | INV-MERMA contradice **P-3 = a**: «sin causa propia de merma normal», en `diseno-inventarios.md`, «Respuestas del usuario» | Es decisión del dueño: el representante debe **escalarla**. «Nada se escala» no vale en este punto | Antes de INV-MERMA |
| **E7** | «Guarde su estudio de merma» sugiere que basta uno propio | «Guarde el dictamen de un experto independiente y el conteo firmado. Consulte a su contador» | INV-MERMA |

El resto de las correcciones de la crítica es contablemente correcto. Rehíce los casos F, G e I, y cuadran.

## 5. Pregunta para el dueño (vía representante)

**¿Cambia P-3 para permitir la merma normal de productos perecederos?**
- **a)** Sí, con dictamen de experto en régimen general. **Recomendada:** respeta el reglamento del ISR y deja visible el riesgo de IVA.
- **b)** No, sigue como hoy. La carnicería funciona, pero cada libra seca queda no deducible y con «Requiere factura», salvo acta.

No frena la quesería. **Antes de vender a una carnicería en régimen general:** su contador confirma el dictamen y conviene una consulta escrita a la SAT sobre el IVA.

## Fuentes

- Sección 13: [comparación NIC 2 y Sección 13](https://pdfcoffee.com/comparacion-nic-2-y-seccion-13-3-pdf-free.html), [presentación Fundación IFRS y Banco Mundial](https://slidetodoc.com/fundacin-ifrsbanco-mundial-las-niif-para-las-pymes-13/), [presentación de la Sección 13](https://es.slideshare.net/slideshow/seccin-13-inventarios-niif-para-pymes/267408065)
- [NIC 2 en español](https://www.ifrs.org/content/dam/ifrs/publications/html-standards/spanish/2026/issued/ias2.html)
- [Tercera edición, resumen de cambios](https://www.addmath.net/wp-content/uploads/2025/08/Blog-IFRS-for-SMEs-Third-Edition.pdf) (solo por el buscador; no abrió)
- LAT: [art. 21](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-21) y [art. 41](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-41)
- AG 213-2013, art. 14: [transcripción](https://es.readkong.com/page/ley-del-impuesto-sobre-la-renta-isr-rlisr-1984348), [Studocu](https://www.studocu.com/gt/document/universidad-mariano-galvez-de-guatemala/derecho-mercantil/acuerdo-gubernativo-numero-213-2013-reglamento-el-impuesto-sobre-la-renta/60978653) y [Alfonso Orozco & Asociados](https://aoa.com.gt/comunicado/como-proceder-ante-la-destruccion-o-faltante-de-inventarios/)
- [Ley del IVA, art. 3](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/)
- [Reglamento del IVA, AG 5-2013](https://cgab.org.gt/wp-content/uploads/2023/10/Reglamento-de-la-Ley-del-IVA-Acuerdo-Gubernativo-5-2013_3.pdf) (no legible; art. 5 por el buscador)
- Corte Suprema: [226-2015](https://gt.vlex.com/vid/702308421) y [384-2018](https://gt.vlex.com/vid/763241425)
- Repositorio, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`:
  - `docs/modulos/planes-2026-12-28/PRODUCCION-VARIOS.md`
  - `docs/modulos/diseno-inventarios.md` (líneas 1530 a 1535)
  - `docs/modulos/dictamen-inventarios-validacion-2026-11-18.md` (línea 155)
  - `servidor/src/modulos/inventarios/dominio/ajuste.ts`
  - `servidor/src/modulos/inventarios/dominio/regla-de-iva.ts`
  - `servidor/src/modulos/contabilidad/dominio/hechos/reglas/inventarios-destinos.ts`

## PRO-8AB

- Pendiente: PRO-8c: guardar y anular lotes de varios (quitar el freno lote_de_varios_no_disponible), ordenes.rinde, precio, origen y peso en productos_de_orden, ficha y auditoría del lote con sus productos, y costo por unidad en la ficha (hoy sale vacío en un lote de varios)
- Pendiente: PRO-8d: RepositorioDeCostos.bloquear toma una sola entrada; al poner al día usar repartirDiferencia con valor_de_reparto y lo que cada producto tiene en el kardex
- Pendiente: PRO-8e: el cliente no conoce rinde, productos ni articuloId nulo; una receta de varios creada por API no se puede editar en pantalla
- Pendiente: PRO-8f: enlazar «Esperado contra real» con el reporte nuevo de rendimiento
- Pendiente: Revisión estricta de Opus y de seguridad de PRO-8a, como pide el diseño
- Pendiente: Unir 8a y 8b junto con 8c y 8d; el coordinador borra las bases del prefijo t_pro8ab
- Hallazgo anterior: RESUELTO en su causa (commit 81502bfea). RECETADOS (reportes-de-lotes.consulta.ts) y POR_LOTE (estado-de-costo.consulta.ts) ahora exigen `v.estado = 'publicada'` en el join con `produccion.versiones`; las versiones publicadas ya reemplazadas siguen contando. La prueba nueva de produccion-reportes-ventas.api.prueba.ts guarda un borrador de varios con el banana split ya vendido «al vender» y la fresa ya gastada en un lote, y compara los dos reportes antes y después. Sin el arreglo fallaría en ambos: el split pasaría a «Por lote» con 0 hecho, y la fresa saldría de «insumos». Lo comprobé leyendo el código; no corrí pruebas.
- Anotar en PRO-8c (hoy no da cifras malas, porque todavía no se pueden anotar lotes de varios): queda el caso inverso en RECETADOS, servidor/src/modulos/produccion/infraestructura/persistencia/reportes-de-lotes.consulta.ts, líneas 15-16. La rama de `produccion.recetas` no exige una versión publicada. Con lomo que sale de una receta de varios publicada, alguien guarda un borrador de receta propia «al vender» para el lomo; se permite, porque el cruce solo se revisa al publicar. Esa receta queda activa y es la más nueva, así que `se_hace` pasa a 'al_vender' y «Costo y margen» deja de contar lo que dieron los lotes de lomo. Arreglo: dar prioridad en el `order by` a las recetas con versión publicada (no excluir las demás, para no cambiar lo de hoy) y agregar la prueba espejo. Debe quedar corregido antes de que se puedan guardar lotes de varios.
- Revisado contra el plan sin errores altos ni medios: tablas, checks y llaves compuestas con empresa_id; índices de articulo, unidad, movimiento y lote (parcial); RLS por empresa y por la orden padre (exige las dos bodegas); privilegios sin update ni delete en productos_de_orden; disparador de lo publicado con search_path terminado en pg_temp; migración 0009 de los lotes existentes, incluidos los anulados, sin duplicar filas y con prueba; `not in` protegidos contra nulos; y uniones por la izquierda en listas y fichas.
- Hallazgo de la ronda RESUELTO en su causa (leído, sin correr pruebas): el commit 81502bfea agrega `v.estado = 'publicada'` al join de versiones en RECETADOS (reportes-de-lotes.consulta.ts) y en POR_LOTE (estado-de-costo.consulta.ts). Las versiones publicadas ya reemplazadas siguen contando. La prueba nueva de servidor/src/pruebas-api/produccion-reportes-ventas.api.prueba.ts guarda un borrador con el producto «al vender» ya vendido y la fresa ya gastada en un lote, y compara los dos reportes antes y después. Fallaría si faltara el filtro en cualquiera de las dos consultas.
- Aislamiento y costos, revisados en el diff sin fallas altas ni medias: `productos_de_version` y `productos_de_orden` llevan RLS por empresa y llaves compuestas con `empresa_id`; `productos_de_orden` suma la política restrictiva por la orden (y así por bodega) y no admite update ni delete. Sin `produccion.costos.ver`, la API no entrega `precioDeReferencia` y rechaza con 403 que se escriba; la auditoría de recetas sigue como recurso sensible.
- Ya existía antes de este paso: en POR_LOTE (estado-de-costo.consulta.ts, primera rama) una receta de UN solo producto «por lote» que solo tiene borrador también cuenta como hecha aquí. Un borrador así sobre un artículo comprado saca su gasto de «insumos». Es el mismo efecto que se corrigió para las de varios; conviene anotarlo para otro paso.
- Quien no ve costos sí recibe `sinIva` y `usarSiemprePrecio` de cada producto (recortar-receta.ts, `sinDinero`). No revelan montos, pero si los cambia se descartan sin aviso.
- Si quien no ve costos quita un producto del borrador, guarda y luego lo vuelve a poner, el precio anterior se pierde (`conLoQueHabia` solo mira el borrador). No hay fuga: al publicar se pide el precio a quien ve costos.
- Hallazgo de la ronda, resuelto en su causa (leyendo el código; no se corrieron pruebas): RECETADOS (reportes-de-lotes.consulta.ts) y POR_LOTE (estado-de-costo.consulta.ts) exigen `v.estado = 'publicada'`, y las versiones publicadas ya reemplazadas siguen contando. La prueba nueva de produccion-reportes-ventas.api.prueba.ts guarda un borrador de varios con el banana split «al vender» ya vendido y la fresa comprada ya gastada en un lote, y compara los dos reportes completos. Sin el arreglo fallaría en ambos: el split pasaría a «Por lote» con costo 0 y la fresa saldría de «insumos».
- servidor/src/modulos/produccion/infraestructura/persistencia/reportes-de-lotes.consulta.ts (RECETADOS): cuenta todas las versiones publicadas de una receta de varios activa, también las reemplazadas. Si un producto se quita en una versión nueva y luego se reactiva una receta «al vender» suya creada antes que la de varios, gana la de varios por `creado_en` y el artículo sale «Por lote». Hoy casi no puede pasar, porque `saleDeUnaDeVarios` mira también las versiones publicadas viejas y rechaza esa reactivación. Conviene tenerlo presente si PRO-8c o 8d relajan esa regla.
- servidor/src/modulos/produccion/infraestructura/persistencia/repositorio-de-recetas.drizzle.ts (`saleDeUnaDeVarios`): por esa misma razón, un producto que ya se quitó de la versión vigente no puede hacerse al vender mientras la receta de varios siga activa. Es una restricción conservadora, igual que `seUsaComoIngrediente`; no descuadra nada.
- La prueba del borrador cubre los dos reportes en un solo `expect`: si se quitara el filtro en una sola de las dos consultas igual fallaría, pero no hay una prueba de que una versión publicada y ya reemplazada siga contando.
- Los puntos 1, 2, 5, 6 y 7 quedan resueltos en lo que toca a 8a y 8b. Falta para PRO-8c, ya anotado en §13.1 o en el diseño: rechazar el lote si los principales pesan 0 y comprobar que las entradas sumen el costo total (2), preguntar el régimen de IVA por fecha (5) y calcular la cantidad preparada con el consumo del renglón base (6). Mientras tanto `lote_de_varios_no_disponible` impide anotar esos lotes; debe unirse junto con 8c y 8d, como dice el plan.
- El cliente todavía no conoce `rinde`, `productos` ni `articuloId` nulo: una receta de varios creada por la API se ve en la lista pero no se puede editar en pantalla (anotado para PRO-8e).

## PRO-8CD

- Pendiente: No publicar sin PRO-8e: «Hice un lote» ya recibe las recetas de varios productos y el cliente no conoce todavía rinde, productos ni articuloId nulo.
- Pendiente: PRO-8e: textos E2 («Se perdió») y E3 (aviso visible en la ficha; el servidor ya entrega sobrantesValenMasQueElLote).
- Pendiente: PRO-8f: reporte de rendimiento y su enlace con «Esperado contra real».
- Pendiente: El coordinador debe correr la suite completa al integrar y borrar las bases del prefijo t_pro8cd.
- Pendiente: El margen de 0.01 libras no cubre el peor caso teórico si la materia prima se lleva en quintales o toneladas y los productos se escriben en otra unidad que no convierte exacto (por ejemplo, kilos) en muchos renglones. No lo probé y no cambié nada para ese caso.
- RESUELTO el hallazgo de esta ronda (revisado leyendo el código; no corrí pruebas ni pude ejecutar git diff). `exigirQueNoSalgaMas` admite hasta 0.01 libras de más (servidor/src/modulos/produccion/dominio/aprovechamiento.ts, líneas 25 a 34). Lo cubren dos pruebas que fallarían sin el arreglo: la de dominio (198416 contra 198417, y el límite de 100 y 101 diezmilésimas) y la de API «9 kg en tres de 3 kg». En esta última los artículos tienen base kilo: 9 kg dan 19.8416 libras y 3 veces 6.6139 dan 19.8417. Las 492 libras contra 480 se siguen rechazando y el plan (§11) ya dice el margen.
- El margen fijo no cubre todos los casos raros cuando la unidad base es grande. Con base quintal, 4 decimales equivalen a 0.01 libras: 40 kg repartidos sin merma en 5 productos de 8 kg dan 88.20 contra 88.18 libras y el lote se rechaza. Con base tonelada, 200 libras quedan en 0.0907 t = 199.96 libras. Hace falta base grande, pesar en otra unidad y no tener nada de merma a la vez, por eso no frena. Mejora posible: que el margen crezca con el número de renglones y con el tamaño de la unidad base.
- Casos rehechos a mano al guardar, todos cuadran. A: 1,589.90 + 3,069.88 + 2,543.84 + 1,036.38 + 340.00 + 60.00 = 8,640.00; Debe producto terminado y Haber materia prima por 8,640.00; la venta de 20 lb de lomo lleva 706.62 a costo de ventas y deja 883.28. E: 1,780.69 + 3,438.27 + 2,849.10 + 1,160.74 + 380.80 + 67.20 = 9,676.80. F: 300.99 + 62.41 + 16.60 = 380.00. H: 0.00 + 8.50 + 1.50 = 10.00, con aviso.
- Al subir el costo, todos cuadran. D (+120.00): 23.15 + 44.71 + 37.05 + 15.09; de lomos, 10.29 a costo de ventas y 12.86 a inventario; en total Debe inventario 109.71 y costo de ventas 10.29, Haber variación 120.00. F (+30.00): 24.85 y 5.15; el suero no cambia. H (+500.00): hueso 340.00, sebo 60.00 y principal 110.00.
- Al bajar el costo, todos cuadran. A y D (-120.00): las mismas partes con signo contrario, Debe variación y Haber inventario o costo de ventas. F (-30.00): -24.85 y -5.15. H, de 510.00 a 255.10 (-254.90): el principal baja 110.00 hasta 0.00; hueso queda en 216.83 y sebo en 38.27; suma 255.10.
- La prueba de API de H al bajar solo comprueba que hueso y sebo sumen menos de 400.00. Convendría fijar 216.83 y 38.27, que es el resultado exacto. F no tiene prueba de puesta al día aunque el encabezado de `produccion-costos-de-varios.api.prueba.ts` la menciona, y E solo se prueba en el dominio, no como lote de un pequeño contribuyente por la API.
- Sigue vigente lo que ya dice el plan (§13.2): no publicar a clientes sin PRO-8e, porque «Hice un lote» ya ofrece las recetas de varios productos y el cliente todavía no las conoce.
- Hallazgo de la ronda, resuelto en su causa: `exigirQueNoSalgaMas` (servidor/src/modulos/produccion/dominio/aprovechamiento.ts) admite 0.01 libras de redondeo. Hay prueba de dominio (198416 contra 198417, y el límite exacto en 100 y 101 diezmilésimas) y prueba de API (9 kg en 3 x 3 kg); por lectura, las dos fallarían sin el arreglo, no las corrí. Con un guion fuera del repositorio ejecuté la conversión y la comparación reales con lotes al azar sin merma de 3 a 30 productos: 0 % de rechazos cuando las unidades base son libra o kilo, y también con materia prima en quintales y productos en libras o kilos.
- El margen es fijo y no crece con la unidad base. Si la unidad base de la materia prima es la tonelada métrica, el saldo se guarda con 4 decimales de tonelada (0.22 libras por paso) y un lote sin nada de merma se rechaza cerca de la mitad de las veces. Con materia prima y productos en quintales, todo escrito en kilos, se rechaza el 0.3 % con 4 productos, el 5 % con 10 y el 17 % con 30. Solo pasa con merma prácticamente cero y unidades poco usadas para esto, y basta llevar el artículo en libras o kilos. Si se quiere cerrar: que el margen sume medio paso de la unidad base por renglón, llevado a libras.
- `PreciosDeArticulos` (servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/productos/precios-de-articulos.ts) consulta artículo por artículo, y `meter` busca el lote movimiento por movimiento, con los candados ya tomados. Con el máximo de 50 productos son unas 100 consultas cortas: conviene juntarlas en una por lista cuando se toque ese código.

## PRO-8E

- Pendiente: La ficha de la receta dice «Rendimiento normal anotado: 95» sin «%» ni unidad, porque la versión no trae en qué forma está.
- Pendiente: «Se acabó: usar las N» es el texto aprobado y está pensado para libras; con litros no concuerda el género («usar las 300»).
- Pendiente: No se probaron en el navegador «Se perdió todo», agregar un producto con precio de Ventas ni anular con algo ya usado.
- Pendiente: PRO-8F (reporte de rendimiento) y PRO-8G (recorrido completo con cada módulo apagado) siguen según el diseño.
- Pendiente: El coordinador debe borrar las bases de pruebas del prefijo t_pro8e y correr la suite completa al integrar.
- Pendiente: Fuera de estos hallazgos: CamposDeLote.vue (recetaId), DatosDelLoteNuevo.vue (las dos bodegas) y ProductoDanado.vue (causaDelDanado) todavía usan v-model sobre propiedades de la edición. Mutan el objeto, así que los watch no profundos no se enteran y un error de esos campos puede quedar a la vista después de corregirlo.
- Pendiente: Falta ver en el navegador el caso de 100 litros con 20 derramados y sal.
- Alcance: revisé leyendo el código y las pruebas de la rama; no corrí pruebas ni el diff. Los siete hallazgos (dos son el mismo) están corregidos en su causa y cada uno tiene una prueba que fallaría sin el arreglo: unidad de lo normal (edicion-de-varios.prueba.ts, galón y kilogramo), derrame de 20 en 100 litros y «Se perdió todo» corregido a 200 (cambios-de-varios.prueba.ts), productos como objeto nuevo (campos-de-varios.campo.prueba.ts), y costo por la unidad anotada y suma de lotes de bodega (ficha-de-varios.prueba.ts).
- cliente/src/modulos/produccion/componentes/lotes/varios/MateriaDelLote.vue: anotar o cambiar lo derramado de la materia prima no anula «Así sale normalmente» ni actualiza el porcentaje del título de la pregunta, aunque lo derramado también cambia lo aprovechado. Caso raro; conviene tratarlo como lo dañado en `conProductos`.
- cliente/src/modulos/produccion/composables/lotes/que-paso.ts: con varios productos, «Anoté mal» en lo aprovechado solo quita la pregunta; no vacía ni señala los pesos. Si la persona no corrige nada, al guardar vuelve a salir la misma pregunta.
- cliente/src/modulos/produccion/composables/recetas/pregunta-de-lo-normal.ts: dice «¿Cuánta materia prima usa por cada Libra de Queso? (Litro)». El quesero entiende mejor «¿Cuántos litros de leche usa por cada libra de queso?», como pedía la crítica. Además, si después de contestar se cambia la unidad de la tanda o del producto, el número queda igual y ya significa otra cosa.
- Las unidades salen en singular y con mayúscula («3.57 Litro por cada Libra de Queso», «Se usaron 100 Litro de Leche»). Se entiende, pero no es como se habla.
- cliente/src/modulos/produccion/componentes/recetas/varios/PasoDeQueSale.vue: la ayuda dice que sin nombre la receta se llama «Despiece de…»; para una quesería, «Despiece de Leche» suena raro. Con «Queso y crema» como ejemplo de nombre bastaría.
- La prueba de «Se perdió todo» cubre la función `conFilaCambiada`, no que IngredientesDelLote.vue la llame; y ninguna prueba cubre que el vigilante de usar-propuesta.ts se dispare al escribir lo derramado. Al guardar se vuelve a pedir la propuesta, así que el riesgo es bajo.
- cliente/.../composables/lotes/cambios-de-varios.ts y MateriaDelLote.vue (`poner`): si ya se contestó «Así sale normalmente» sobre el rendimiento y después se cambia solo lo derramado de la materia prima, la respuesta se conserva y viaja `diferenciaConfirmada: true` para un aprovechamiento distinto. Con los pesos y con la cantidad usada sí se anula.
- cliente/.../composables/lotes/que-paso.ts (`pesosDe`): solo mira lo bueno. Con la pregunta del rendimiento a la vista, cambiar lo dañado o lo derramado deja el título con el porcentaje viejo hasta contestar. Tiene salida: contestar, o corregir un peso.
- El pie de «Hice un lote» (`porMateria` en lote-de-varios.ts) y el título de la pregunta (CamposDeVarios.vue) toman el primer principal que salió; el servidor compara con el primer principal de la receta. Si ese no salió, el pie y la pregunta hablan de productos distintos.
- Faltan pruebas del cableado: que IngredientesDelLote.vue pase por `conFilaCambiada` con `omitir`, y que `loPedido` de usar-propuesta.ts reaccione a lo derramado. Las funciones puras sí están probadas y guardar vuelve a pedir la propuesta, así que el resultado guardado queda bien.
- MateriaDelLote.vue repite en `elegir` y `poner` lo que ya hace `conFilaCambiada` (conservar la cantidad al cambiar de sustituto); convendría usar la misma función.
- En la receta, cambiar la unidad de la tanda o la del primer producto después de escribir lo normal cambia la etiqueta, pero deja el número anterior sin avisar.
- pregunta-de-lo-normal.ts: el comentario de `cadaCuanto` dice «Botella de Queso»; el ejemplo correcto sería «Libra de Queso».
- Pendientes ya anotados en PRODUCCION-VARIOS.md §13.3: la ficha de la receta muestra «Rendimiento normal anotado: 95» sin % ni unidad, y «usar las N» no concuerda con litros.
