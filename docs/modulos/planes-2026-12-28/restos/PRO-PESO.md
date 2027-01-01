# PRO-PESO: «Corrección de peso del lote» (D2 de la carnicería)

Los tres textos que gobiernan el paso, en el orden en que mandan: el contador, seguridad (lo obligatorio),
las decisiones del representante en [CARNICERIA.md](CARNICERIA.md) §6 y el diseño.

## 1. Contador

## Validación de D2 por `contador-guatemala` (2027-01-01)

**Veredicto: CORRECTO CON AJUSTES.**
- El documento, la partida básica, los permisos y el mes abierto están bien.
- D2-0 puede empezar ya.
- D2-1 no debe empezar sin resolver J1 a J4. El método para mes cerrado da costos equivocados y rechaza correcciones válidas.

**Cómo se revisó:** lectura del código y cifras rehechas a mano. No corrí pruebas ni consulté la base.
**Marcas:** [L] ley, [C] comprobado en el código, [P] buena práctica, [O] opinión.

### 1. Cifras rehechas

#### Lote solo, sin otra existencia (Q1,000.00, 20 lb vendidas)

| Caso | Venta | Inventario | Dictamen |
|---|---|---|---|
| De más, 50 a 45, mes abierto o cerrado | 400.00 a 444.44 | 25 lb, 555.56 | Correcto |
| De menos, 45 a 50, mes abierto o cerrado | 444.44 a 400.00 | 30 lb, 600.00 | Correcto |
| Vendidas las 45, eran 50 | 1,000.00 a 900.00 | 5 lb, 100.00 | Correcto |

#### Varios cortes (§5)

- La tabla es correcta: suma 8,640.00 y el neto es cero.
- Los ajustes de valor suman +180.53 y la salida de 5 lb es 180.53.
- La venta de 20 lb de lomo queda en 722.11 con mes abierto y en 722.10 con mes cerrado. Un centavo es aceptable.

**Falta decirlo:** los cortes que no cambiaron de peso también mueven la partida. Si además se vendieron 50 de las 115 lb de primera, con mes cerrado:

| Corte | A la venta | Al inventario |
|---|---|---|
| Lomos | 15.48 | −161.17 |
| Primera | 29.24 | 38.02 |
| Segunda y costilla | 0.00 | 78.43 |
| **Total** | **44.72** | **−44.72** |

Debe Costo de ventas 44.72 / Haber Inventario 44.72.

**Subproducto corregido** (hueso de 85 a 75 lb): hueso de 340.00 a 300.00. Suben lomos 7.72, primera 14.90, segunda 12.35 y costilla 5.03, que suman 40.00. Correcto.

#### Mes cerrado con existencia de otros lotes: INCORRECTO

Antes había 50 lb a Q10.00, salvo el tercer caso, con 500 lb.

| Caso | Diseño, a la venta | Exacto | Resultado |
|---|---|---|---|
| 50 a 45, 20 lb vendidas | +22.22 | +15.79 | Q6.43 de más |
| 45 a 50, 20 lb vendidas | −21.05 | −15.79 | Q5.26 de más |
| 500 lb previas; escribió 50 y eran 5; 20 lb vendidas | **+327.27** | **+19.44** | La venta queda en 545.45 y debe ser 237.62 |
| 50 a 45, 95 lb vendidas | **Rechaza**: la salida vale 111.11 y solo hay 80.56 | +75.00, y quedan 0 lb con Q0.00 | Bloquea una corrección válida |

El total cuadra, pero el costo de ventas del período puede quedar muy mal. En una carnicería, con un lote tras otro del mismo corte, este es el caso normal.

#### Otra corrección después, mes cerrado

| Secuencia | Diseño | Exacto |
|---|---|---|
| 50 a 45 y luego a 47 | Inventario 572.58; venta 427.42 | 574.47 y 425.53 |
| 50 a 45 y **vuelta a 50** | Inventario **595.56**; venta **404.44** | 600.00 y 400.00 |

La segunda fila contradice §3: si pedir otra con el peso anterior es la única forma de deshacer, debe volver al centavo.

#### Lote hijo

- El reparto 17.78 + 26.66 = 44.44 es correcto, y la cantidad del hijo no cambia.
- **Incorrecto:** «sin `variacion_de_produccion`». Lo consumido por otro lote va a esa cuenta [C: `inventarios-destinos.ts`]:

| Momento (mes cerrado) | Debe | Haber |
|---|---|---|
| Aprobar la corrección | Variación de producción 26.66 | Inventario (tocino) 26.66 |
| «Poner al día» | Inventario (chicharrón) o Costo de ventas 26.66 | Variación de producción 26.66 |

### 2. Ajustes obligatorios

#### Antes de D2-1

| # | Qué está mal | Corrección |
|---|---|---|
| **J1** | Con mes cerrado se reparte con la fracción que queda de la entrada | Recalcular el kardex **como si el peso correcto hubiera estado desde el día del lote**, con todas las correcciones vigentes. A cada salida le toca su costo así calculado menos el que ya tiene, incluidos ajustes anteriores. Esa diferencia se asienta hoy. Se conservan los renglones `P`, `E` y de valor; solo cambia el `porSalida`, y lo absorbido es el resto. Debe incluir devoluciones y recalcularse si después se anula una venta |
| **J2** | «Si `P` supera lo que vale la existencia, se rechaza» | Quitarlo como regla. Con J1 solo impide la falta real de libras |
| **J3** | Los ajustes posteriores usan la fracción vieja | Deben usar la corregida. Lote de 50 a 45, 20 vendidas y luego un costo de +90.00: a inventario 50.00 (25/45), no 54.00 (30/50) |
| **J4** | PEPS está incompleto | De menos: las libras van a la **misma capa y fecha del lote**, no a una capa nueva de hoy. De más: no basta rebajar su propia capa. Lote 1 de 50 lb a 1,000.00 (eran 45), lote 2 de 50 lb a 1,250.00, 48 vendidas: la capa 1 solo tiene 2 lb. Lo correcto es venta de 960.00 a 1,075.00 e inventario de 47 lb, 1,175.00 |

J1 resuelve también las cifras de J4 y de las correcciones sucesivas. `arquitecto-de-datos` decide cómo guardar el reparto.

#### Antes de D2-3 y D2-5

| # | Qué está mal | Corrección |
|---|---|---|
| **J5** | `q'` se toma de la cantidad **buena** | La entrada del kardex y el valor de reparto llevan **buena + dañada** [C: `mover-existencias.ts`, `precios-de-productos.ts`]. Con 50 buenas y 2 dañadas, si las buenas eran 45, `q'` es 47. La pérdida de 2 lb pasa de 38.46 a 42.55 |
| **J6** | «Lote de un producto: no se le suma nada» | Vale solo para `COSTO_DE_PRODUCTO`. La ficha, `productos-con-costo` y el rendimiento suman `PUESTO_AL_DIA` [C]: el lote mostraría 1,111.11 en vez de 1,000.00. Ahí sí se suma `costo_de_la_cantidad` |
| **J7** | «No usa faltantes» y «no cambia IVA» | Cierto para ventas. Una salida por faltante, retiro o donación lleva la diferencia a **su** cuenta. El sistema calcula el IVA por facturar sobre el costo con repartos [C: `factura-pendiente.sql.ts`]. Faltante de 10 lb: base de 200.00 a 222.22 e IVA de 24.00 a 26.67. Pendiente de factura: se actualiza sola. **Ya facturada: no tocarla y avisar a quien aprueba que lo vea el contador** |
| **J8** | «Lote sin usar: anúlelo» | Anular exige abierto el mes del lote [C: `anular-orden.ts`, línea 84]. Sin uso y **mes cerrado no hay salida**: ahí se admite la corrección con fecha de hoy. Solo cambian libras y costo por libra; con un producto no hay partida |
| **J9** | «Si hoy cae en otro año, se rechaza» | Solo si **además** está cerrado el mes del lote. Diciembre abierto y corregido el 3 de enero: se admite con fecha del lote |
| **J10** | «Mes abierto» mira solo el mes del lote | Deben estar abiertos todos los meses desde el lote hasta hoy. Si uno está cerrado, se usa el camino de mes cerrado |
| **J11** | `estado-de-costo` contaría la salida de corrección como «otras salidas» [C] | Excluir sus renglones de cantidad. Con mes cerrado, el reporte debe dar inventario −44.44 y vendido +44.44 |
| **J12** | Falta el reporte semestral | Las existencias al 30 de junio y 31 de diciembre se informan a la SAT en julio y enero [L: Decreto 10-2012 art. 42 num. 3]. Si entre el lote y hoy hay uno de esos cortes, avisar: «Puede cambiar lo ya informado a la SAT. Consulte a su contador» |
| **J13** | Conviene decirlo en la guía | Si cuentan la vitrina cada noche, el conteo impide corregir después. Texto: «Revise los pesos antes de contar» |

### 3. La foto de la boleta: CONFIRMADO

**Acepto «avisar si falta» de fábrica.** No encontré una norma que exija esa boleta en particular. Muchas básculas no la imprimen y el control principal es el conteo. La empresa carga con probar que fue un error y no un faltante [O]. Condiciones:

1. Si falta, quien pide escribe **cómo comprobó el peso** (obligatorio), y quien aprueba lo ve antes de aprobar.
2. Sirve cualquier respaldo: boleta, foto de la báscula u hoja de destace.
3. «Sin boleta» sale en ficha, lista, reporte, Excel y auditoría.
4. Si además la aprueba quien la pidió, se destaca: «Sin boleta y sin otra persona». No se bloquea.
5. En la guía: si la báscula imprime, ponga «obligatoria».

### 4. Respuestas a las preguntas

| # | Respuesta |
|---|---|
| 1 | **Sí**, con las condiciones de §3 |
| 2 | **No.** El total cuadra, pero el costo del período no, y se rechazan casos válidos. Ver J1 |
| 3 | **Sí, se rechaza** si diciembre está cerrado. Mensaje: «Su contador puede reabrir diciembre, o decidir el ajuste». Si se reabre, va con fecha del lote. Con el año ya cerrado, lo decide él: 3.1.07 si es importante. Una partida a mano **no corrige las libras del kardex**; eso se arregla con el conteo y la salida manual de §7.3 |
| 4 | **Sí, impide.** El artículo ya se contó y corregir después puede tapar un faltante. Salida: aprobar el ajuste, «No se factura» con motivo y pasar el monto a costo. Si el conteo se **anuló después de cerrado**, no impide, pero se avisa a quien aprueba: ya se conocía la diferencia |
| 5 | **Avisar no basta.** Quien aprueba debe confirmar «No es la misma diferencia», y queda guardado. Si es la misma, primero se anula ese ajuste; si no, se descuenta dos veces. Incluir también **sobrantes** cuando se anotó de menos. No cuenta lo dañado del propio lote |
| 6 | **Sí, basta avisar**, con confirmación de que fue error de peso. Si fue pérdida, se rechaza la corrección y se anota como pérdida |
| 7 | **Sí**, pero con el aviso de ponerlo al día **antes de cerrar el mes**: mientras tanto hay 26.66 en variación |

**Para el representante (mi opinión):**
- **8.** De acuerdo en exigir que se resuelvan antes de cerrar diciembre: el inventario al 31 de diciembre va al libro y a la SAT [L: art. 42 num. 3].
- **9.** De acuerdo con el texto para 0. Para un porcentaje de control: «Confirme ese porcentaje y sobre qué base lo calculó».
- **10.** De acuerdo con dejarlo fuera. La pantalla no debe ofrecer la corrección para eso.

### 5. Lo que está bien y no se toca

- Documento nuevo, con el original intacto, y una sola solicitud pendiente por lote.
- Costo total fijo y reparto con el precio guardado.
- Sin ingreso, gasto ni IVA por el error mismo.
- Revisión de negativos desde el día del lote y doble control, al pedir y al aprobar.
- Segunda persona, marca del dueño y auditoría permanente.
- Inventarios no asienta; asienta Producción.
- El aviso de merma en 10 %, 0 y vacío.

### 6. Pruebas que deben agregarse

1. Los cuatro casos con existencia previa y las dos secuencias de §1, **con las cifras exactas**. Reemplazan la «aproximación» de §4 del diseño.
2. Volver a 50 deja 600.00 y 400.00 al centavo.
3. Costo de +90.00 después de corregir: 50.00 y 40.00.
4. PEPS: el caso de las dos capas, y de menos con un lote posterior.
5. Lote con dañado: la pérdida pasa de 38.46 a 42.55.
6. Faltante pendiente de factura y ya facturado.
7. Canal con lomos y primera vendidos: 44.72.
8. Lote sin usar con mes cerrado; diciembre abierto en enero; un mes intermedio cerrado.
9. Anular una venta después de corregir con mes cerrado.
10. Lote hijo: la variación queda en cero al ponerlo al día.

### 7. Fuentes y certeza

- Inventario anual e informe semestral: [Decreto 10-2012, art. 42](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-42).
- PEPS y promedio, sin cambiar de método sin autorización: [Decreto 10-2012, art. 41](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-41). Ninguno de los dos artículos dice cómo corregir un peso; J1 es técnica contable.
- Faltantes: Ley del IVA art. 3 num. 7, [vescco.tax](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/), citado en el dictamen de CARNICERIA.md §7; no lo releí.
- **Sin confirmar:** que la base del IVA del faltante sea el costo (art. 13). Solo lo vi en una fuente secundaria y el sistema ya lo usa así. Hay que cotejarlo en la SAT.
- Consulté copias o resúmenes, no el texto oficial consolidado.

**Certeza:** cifras, alta. J1 a J6, J8 y J11, alta. J7, media-alta por el art. 13. Foto de la boleta, criterio profesional.

## 2. Seguridad

## Revisión de D2 por `seguridad` (2027-01-01)

**Veredicto: APTO CON CAMBIOS.** La base es buena: documento nuevo, segunda persona, doble revisión y auditoría permanente. Hay 10 cambios obligatorios. Los más graves son O1, O2 y O3: permiten saltarse el conteo. D2-0 puede empezar ya, con O10.

**Cómo se revisó:** lectura de código y documentos. No corrí pruebas ni consulté la base.
**Marcas:** [C] comprobado en el código, [D] hueco o ambigüedad del diseño. Rutas bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`.

### 1. Obligatorio

| # | Gravedad | Ataque | Cambio en el diseño | Paso |
|---|---|---|---|---|
| **O1** | Alta | **Anular y volver a anotar evita todo el control.** Con el lote completo en bodega: salieron 50 lb, alguien se lleva 5, anula el lote y anota otro de 45. Le bastan `.ordenes.anular` y `.ordenes.crear`: ni segunda persona, ni motivo de peso, ni reporte. Tampoco lo frena un conteo ya cerrado: `anular-orden.ts` no lo mira, y el kardex solo frena conteos `en_curso` que bloquean la bodega [C]. Es la salida que el propio diseño recomienda en «Lote sin usar» | (a) Aplicar a la anulación del lote el **mismo control de conteo** de §7, sobre los productos que dio. Cambia algo que ya funciona: ver pregunta 1. (b) En todo caso, el grupo «Correcciones de peso» muestra también los **lotes anulados**, con quién, cuándo, motivo y pesos | D2-4, D2-6 |
| **O2** | Alta | **El conteo no siempre tiene línea del artículo.** Al abrir solo se copian existencias mayores que cero (`existenciasDeLaBodega`) [C]. Si el sistema decía 0 al abrir y nadie lo agregó, buscar por líneas concluye «no se contó» y deja corregir | El control mira el **alcance** del conteo, no solo sus líneas: aplica si hay línea del artículo, **o** si el conteo es de toda la bodega o de su categoría, y el lote o alguna existencia del artículo está en esa bodega. Como la categoría pudo cambiar, la línea existente siempre cuenta | D2-1 |
| **O3** | Alta | **Un conteo puede cruzarse con la aprobación.** Abrir y cerrar un conteo toman solo el candado de su bodega [C]; el diseño toma uno, pero revisa conteos de cualquier bodega. Además, `bodega_en_conteo` ignora los conteos que no bloquean [C], así que `exigirLibre` no basta | Al aprobar: artículos, luego el candado compartido de **todas las bodegas de la empresa**, ordenadas por id, y **después** leer los conteos en una consulta nueva. Consulta propia que incluya los conteos con `bloquea_la_bodega = false`. Igual en O1(a). Prueba de concurrencia con una bodega distinta a la del lote | D2-1, D2-3 |
| **O4** | Alta | **Contar, ver el faltante, anular el conteo y luego «corregir el peso».** El diseño dice «el anulado no cuenta». La respuesta 4 del contador supone un conteo anulado **después de cerrado**, pero eso no existe: solo se anula `en_curso`, y ahí ya puede haber cantidades contadas [C] | Si hay un conteo anulado posterior al lote con `contado` no nulo en ese artículo, mostrar a quien aprueba: fecha, quién lo anuló, motivo, contado y esperado. Exigir una confirmación que quede guardada. No bloquear | D2-1, D2-3 |
| **O5** | Alta | **Se aprueba algo distinto de lo que se vio.** Entre abrir la ficha y aprobar cambian la boleta, el peso vigente o los avisos. «Se recalcula y se muestra de nuevo» no dice cómo lo impide el servidor [D] | La ficha devuelve una **huella de lo revisado**: pesos anterior y correcto, boleta, avisos y versión del costo. Aprobar la exige; si cambió, 409 y no se aplica nada. Sin `costos.ver`, el error dice solo «Cambió el costo del lote; revise otra vez», sin montos. Guardar en la corrección los avisos mostrados y las confirmaciones (las del contador y O4). Solo quien pidió adjunta la boleta | D2-2, D2-3 |
| **O6** | Alta | **Aprobarse a sí mismo por un descuido de código.** Hay dos trampas: la función actual `sobreLoPropio` también da permiso si `requiere_aprobacion` está apagada, y `exigirOtraPersona` deja pasar un `creado_por` nulo [C] | Regla propia en Producción, sin reutilizar `sobreLoPropio`. En la base: `creado_por` obligatorio y un `check`: si está `aprobada` y `resuelta_por = creado_por`, una de las dos marcas debe ser verdadera; si son distintos, ninguna. El servidor calcula las marcas; nunca llegan en la solicitud. Motivo obligatorio también en la autoaprobada | D2-2, D2-3 |
| **O7** | Media-alta | **Quien anotó el lote aprueba la corrección que le pidió un compañero.** Comparar solo con quien la pidió no lo ve [D]. Tampoco se ve cambiar lomo por hueso: bajan 5 lb de lomo, suben 5 de hueso y el total no avisa | Quien aprueba ve arriba: quién anotó el lote y si es él mismo, días transcurridos, peso **original**, vigente y nuevo, número de correcciones del lote, y el aviso «Baja un corte y sube otro». El reporte marca «La aprobó quien anotó el lote». Si además debe prohibirse: pregunta 2 | D2-3, D2-6, D2-7 |
| **O8** | Alta | **Ver costos o lotes ajenos por el reporte de Inventarios.** El mediador **no revisa permisos** del módulo que responde [C]. Quien tenga `inventarios.reportes.ver` recibiría motivos, lotes y costos de Producción | La respuesta de Producción filtra por los permisos de quien pregunta: sin `correcciones-de-peso.ver` no devuelve el grupo; los montos exigen `produccion.costos.ver` **y** `inventarios.costos.ver`. En Excel, además, `.exportar` de correcciones. Respeta las bodegas por RLS. Usar `preguntarATodosLosInstalados`: con `preguntarATodos`, apagar Producción haría desaparecer las correcciones del reporte | D2-6 |
| **O9** | Alta | **Referencias a otra empresa o a otro lote.** El diseño dice «llave a…» sin precisar. Las llaves foráneas no pasan por RLS: con una llave simple se puede ligar un id de otra empresa | Llaves **compuestas con `empresa_id`** para lote, corrección, producto, documento y archivo, como en el resto del módulo. Validar que cada `producto_de_orden_id` sea **del lote de la corrección** y no se repita. `corregir_entrada_de_produccion` no confía en lo recibido: Inventarios comprueba que la entrada sea de ese lote y esa empresa, vigente, de `produccion`, y que el documento sume cero. La ruta manual de Inventarios no crea ni anula esta clase | D2-1, D2-2 |
| **O10** | Media | **Reusar la misma boleta, o apagar la exigencia un rato.** El patrón del dictamen que se quiere copiar admite un archivo ya usado y solo acepta PDF [C]. Y el diseño no dice que las variables sean auditadas | Copiar el patrón del **soporte de ajustes** (`archivos-de-soporte.drizzle.ts`): bloquea el archivo, exige que lo subiera quien lo liga y que no se haya usado. Índice único en `boleta_archivo_id`. Ruta con `limitarSubidas`; PDF e imagen pasan por `documentos.revisar`. Las dos variables con `auditada: true`, y una migración que agregue `inventarios.configuracion` a la auditoría permanente si falta. Guardar en la corrección si la boleta era obligatoria al aprobar | D2-0, D2-2 |

#### Precisiones cortas, también obligatorias

- **Soporte:** «Soporte los recibe con `soloEmpresa`» se entiende al revés. `soloEmpresa` significa que soporte **no** puede [C]. Escribir: `produccion.correcciones-de-peso: ['crear', 'aprobar']` en `soloEmpresa`.
- **Sin permiso de costos** tampoco viajan montos en avisos, errores, respuestas de pedir y aprobar, ni en la repetición por clave de captura. `valor_de_reparto_*` también cuenta como costo. La auditoría no basta con ocultarla en pantalla: se declara en `recursos-sensibles.ts`.
- **Quien pide sin ver todas las bodegas:** la RLS le oculta conteos de otras. Al pedir no se le dice «todo en orden», sino «Se revisará otra vez al aprobar». No revelar datos de esas bodegas.
- **Transiciones en la base:** un disparador impide salir de `rechazada` o `anulada`, volver a `pedida` y cambiar boleta, resolución o costos después de aprobar. Solo se admite `aprobada` a `anulada`. Los privilegios por columna no impiden eso.
- **Lote anulado con corrección aprobada:** la corrección sigue en el reporte como anulada, con quién anuló el lote.

### 2. Opcional

| # | Mejora | Para qué |
|---|---|---|
| P1 | Avisar si el mismo archivo (`sha256_recibido`, que ya se guarda) respalda otra corrección | Detecta la misma boleta subida dos veces; no detecta otra foto del mismo papel |
| P2 | Totales por persona en el reporte: pedidas, aprobadas, rechazadas, libras de menos y pareja que pide y aprueba | Descubre a dos personas de acuerdo |
| P3 | Aviso si el lote ya tuvo una solicitud rechazada con pesos parecidos | Evita insistir hasta que alguien apruebe |
| P4 | Pedir la contraseña otra vez al dueño que aprueba lo suyo | Protege una sesión abierta. Hoy Cartera lo hace; Ajustes no |
| P5 | Aviso al dueño por cada corrección autoaprobada | Control posterior |

No recomiendo un límite de libras ni de días que bloquee: el conteo y la segunda persona controlan mejor.

### 3. Lo que está bien y no se toca

- Original intacto, documento nuevo y sin botón de deshacer.
- Una sola `pedida` por lote y todo revisado de nuevo al aprobar.
- Negativos desde la fecha del lote, con lo apartado.
- Exigir ver todas las bodegas para aprobar, sin otra función `security definer`.
- RLS por empresa y por el lote padre, sin `delete`.
- Dueño por `elUsuarioPuedeActuarSolo()`, que exige nombramiento vigente y contraseña cambiada por él [C].

### 4. Riesgo que queda

Ningún cambio impide que **dos personas de acuerdo** escondan un faltante si corrigen **antes de contar**, ni que alguien use la clave de otro. Conviene decirlo en la guía: contar seguido, sin que cuente quien corta; no compartir usuarios; revisar el reporte cada mes. El consejo del contador «Revise los pesos antes de contar» debe decir **antes de empezar**, no después de ver la diferencia.

### 5. Pruebas que se agregan

1. Anular un lote ya contado; lote anulado visible en el reporte.
2. Conteo de bodega completa sin línea del artículo; conteo por categoría; conteo que no bloquea.
3. Conteo que se abre o cierra en **otra** bodega mientras se aprueba.
4. Conteo anulado con cantidades escritas: pide confirmación y queda guardada.
5. Huella vieja por cambio de boleta, de costo o de aviso: 409 sin efectos y sin montos.
6. `requiere_aprobacion` apagada no permite aprobar lo propio; las marcas enviadas por el cliente se ignoran; el `check` rechaza la fila falsa.
7. Reporte y Excel de Inventarios: sin `correcciones-de-peso.ver`, con un solo permiso de costos y con Producción apagada.
8. Producto de otro lote, y lote, archivo y documento de otra empresa.
9. Boleta ya usada o subida por otra persona.
10. Soporte no puede pedir ni aprobar.

### 6. Preguntas

**Para el representante**
1. ¿Anular un lote ya contado se rechaza, igual que corregirlo? *Recomiendo sí: si no, la regla fija del conteo se evita anulando. Salida: la misma que la del conteo, aprobar o resolver su ajuste.*
2. ¿Quien anotó el lote puede aprobar la corrección que pidió otro? *Recomiendo tratarlo como «lo propio»: solo el dueño o la empresa con `aprobar_lo_propio`, con marca. Si se decide que sí puede, queda la marca de O7.*

**Para el contador**
3. Su respuesta 4 se apoya en anular un conteo cerrado, que el sistema no permite. ¿Acepta la regla de O4 para el conteo anulado **en curso** con cantidades ya escritas?

La 1 y la 3 conviene cerrarlas antes de D2-1; la 2, antes de D2-3.

### 7. Fuentes

- OWASP, [Separation of duties](https://owasp.org/index.php/Separation_of_duties): quien aprueba, ejecuta y vigila deben ser distintos, para que nadie haga y oculte algo solo (O1, O6, O7). Leído en el resumen del buscador.
- OWASP, [Transaction Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Transaction_Authorization_Cheat_Sheet.html): quien autoriza reconoce los datos importantes; si cambian, la autorización se invalida; orden de estados y control final en el servidor (O3, O5, O6).
- OWASP, [Pruebas de lógica de negocio](https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/10-Business_Logic_Testing/): saltarse pasos y comprobar la integridad (O1, O4). Leído en el resumen del buscador.
- Código: `produccion/aplicacion/casos-uso/ordenes/anular-orden.ts`; en `inventarios/`, `aplicacion/casos-uso/conteos/{abrir,cerrar,anular}-conteo.ts`, `infraestructura/persistencia/{repositorio-de-conteos.drizzle,bodegas-en-conteo.drizzle,archivos-de-soporte.drizzle,archivos-de-dictamen.drizzle}.ts`, `migraciones/0015_inv10_bodega_en_conteo.sql`, `dominio/ajuste.ts` y `aplicacion/casos-uso/ajustes/sobre-lo-propio.ts`; `core/mediador/aplicacion/mediador.ts`; `core/modulos-sistema/definicion-modulo.ts`.
- No corrí `npm audit`: el diseño no agrega dependencias.

**Certeza:** O1 a O4, O6, O8 y O10, alta (leído en el código). O5, O7 y O9 dependen de cómo se programe lo que el diseño no precisa.

## 3. Diseño

## D2. Corrección de peso del lote, con la variable del aviso de merma alta

**Base:** `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c` (rama `union-c`, 82c3ecabf). `srv` = `servidor/src/modulos` dentro de esa carpeta. Mandan `docs/modulos/planes-2026-12-28/restos/CARNICERIA.md` §5 a §7.

**Qué se hizo:** lectura de documentos y código, y una simulación aparte de las cifras en promedio móvil. No se corrieron pruebas ni se consultó la base, y el repositorio no cambió.
**Qué no se leyó completo:** PLAN.md, ARQUITECTURA.md, el libro y el reporte semestral de Inventarios, y las pantallas de Inventarios. El programador debe revisarlos al ampliar la clase de documento (§13).

### 1. Resumen

- Producción guarda la **solicitud**. Al aprobarla, Inventarios registra **un solo documento nuevo del kardex**, de clase `correccion_de_produccion`. El lote, su entrada y las ventas no se editan.
- El costo total del lote no cambia. Cambian las libras, el costo por libra y el reparto entre cortes.
- Con el mes abierto lleva la fecha del lote; con el mes cerrado, la de hoy. El camino es el mismo.
- Solo hay un cambio en el motor de costos: una salida a costo fijo.
- Son 9 pasos. D2-0 (la variable) es independiente.

**Alcance:** corrige la cantidad **buena** de productos ya anotados en un lote terminado, y debe quedar mayor que cero.
**Fuera:** el peso de la canal o de los ingredientes, lo dañado, un corte olvidado y uno que no existió. La pantalla lo dice: «Para eso, anule el lote o pregunte a su contador».

### 2. Opciones para mover el kardex

| Opción | A favor | En contra |
|---|---|---|
| A. Quitar la entrada y meter otra | Exacta con el mes abierto | No sirve con el mes cerrado; cambia `movimiento_id`; obliga a deshacer las puestas al día |
| B. Editar la cantidad de la entrada | Poco código | Borra la evidencia de lo anotado. Descartada |
| **C. Documento nuevo ligado al lote (recomendada)** | Conserva lo anotado, un camino para los dos casos, se anula como los demás | Clase nueva y una salida a costo fijo en el motor |

### 3. Estados

| Estado | Cómo llega | Efecto |
|---|---|---|
| `pedida` | La pide quien tenga `.crear` | Ninguno en existencias ni costo. Máximo una por lote |
| `aprobada` | Otra persona, o el dueño nombrado | Mueve kardex, costo y partida. Final, salvo que se anule el lote |
| `rechazada` | Quien aprueba, con motivo | Ninguno. Final |
| `anulada` | La retira quien la pidió, antes de aprobarse, o se anula el lote | Si estaba aprobada, se revierte |

Una aprobada no tiene botón de deshacer: se pide otra con el peso anterior. Así queda el rastro completo y no hay un segundo camino contable.

### 4. Existencias y costo

Por cada producto, en unidad base:
- `q'` es la cantidad correcta y `d` la diferencia (en valor absoluto).
- `C` es su costo actual, con las puestas al día.
- `C'` es su parte al repartir el **mismo** costo total con los pesos correctos y el `precio_usado` ya guardado (`repartirCostoDelLote`). Con un solo producto, `C' = C`.

| Caso | Renglón de cantidad | Renglón de valor sobre la entrada |
|---|---|---|
| Anotó de más | Salida de `d` a costo fijo `P = d × C'/q'` | `C' + P − C` |
| Anotó de menos | Entrada de `d` a costo `E = d × C'/q'` | `C' − E − C` |
| Corte sin error de peso | Ninguno | `C' − C` |

La suma de todo el documento es cero. El ajuste de valor se reparte entre lo que sigue en bodega y cada salida ya hecha con el mecanismo actual (`repartos_por_salida`).

#### Cifras del contador (lote de Q1,000.00, 20 lb vendidas), simuladas

| | De más (50, eran 45) | De menos (45, eran 50) |
|---|---|---|
| Costo por libra | 20.00 a 22.2222 | 22.2222 a 20.00 |
| Costo de lo vendido | 400.00 a 444.44 | 444.44 a 400.00 |
| Inventario | 30 lb, 600.00 a 25 lb, 555.56 | 25 lb, 555.56 a 30 lb, 600.00 |
| Mes abierto | Valor +111.11, salida 5 lb por 111.11; la venta se recalcula | Entrada 5 lb por 100.00, valor −100.00; la venta se recalcula |
| Mes cerrado | De +111.11: 66.67 a inventario, 44.44 a la venta; sale 111.11 | De −100.00: −55.56 a inventario, −44.44 a la venta; entra 100.00 |
| Partida neta | Debe Costo de ventas 44.44 / Haber Inventario 44.44 | Debe Inventario 44.44 / Haber Costo de ventas 44.44 |

Si se anotaron y vendieron las 45 y eran 50, quedan 5 lb con costo de 100.00.

#### Cambio en el motor (`srv/inventarios/dominio/costeo/`)
Una **salida de corrección** es `tipo='salida'` con `orden_del_dia=1`; no necesita columna nueva.
- Conserva su costo fijo y el recálculo no la cambia.
- No recibe parte de ajustes futuros.
- Va después de los valores y antes de las salidas del día, también en `cantidades-por-clave.ts`.
- En PEPS rebaja la cantidad inicial y la restante de su propia capa.
- No usa `movimiento_de_origen_id`, porque el motor la tomaría como devolución al costo original.
- Si `P` supera lo que vale la existencia, se rechaza.

#### Aproximación que debe aceptar el contador
Con el **mes abierto** el resultado es exacto. Con el **mes cerrado** y promedio móvil, la división entre vendido y existente puede variar si había existencia de otros lotes o si ya hubo otra corrección. El total siempre cuadra.
- Con 50 lb previas de Q10.00, el lote de 50 y 20 vendidas: van 22.22 a la venta; lo exacto sería 15.79 (diferencia de Q6.43).
- Corregir a 45 y luego a 47: el inventario queda en 572.58; lo exacto sería 574.47.

### 5. Reparto entre cortes (canal del ejemplo A: lomos de 45 a 40 lb)

| Corte | Costo antes | Costo después | Renglones |
|---|---|---|---|
| Lomos | 1,589.90 | 1,444.21 | Valor +34.84; salida de 5 lb por 180.53 |
| Primera | 3,069.88 | 3,137.14 | Valor +67.26 |
| Segunda | 2,543.84 | 2,599.57 | Valor +55.73 |
| Costilla | 1,036.38 | 1,059.08 | Valor +22.70 |
| Hueso y sebo | 400.00 | 400.00 | Sin cambio |
| **Total** | **8,640.00** | **8,640.00** | **Cero** |

- La venta de 20 lb de lomo pasa de 706.62 a 722.11 con el mes abierto (quedan 722.10). Con el mes cerrado, la venta recibe 15.48 y quedan 722.11.
- Un **subproducto** vale por su valor fijo: si su peso cambia, cambian su costo y la base que se reparte. `repartirCostoDelLote` ya lo resuelve.
- Después de corregir, la suma de lo hecho no puede pasar de lo que entró (`exigirQueNoSalgaMas`). Si el aprovechamiento se aparta de lo normal, se avisa sin bloquear.

### 6. Lotes hijos, ventas y reportes

**Lote hijo (tocino a chicharrón).** Cambia su costo, nunca su cantidad.
- Ejemplo: el tocino sube de 400.00 a 444.44 y 6 de sus 10 lb ya fueron a chicharrón. Quedan 17.78 en bodega y van 26.66 al lote hijo.
- Con el mes abierto, el aviso `inventarios.costo_recalculado` ya deja la diferencia en «Costos por poner al día».
- Con el mes cerrado llega por `repartos_por_salida`. Hay que ampliar `registrar_diferencias_de_costo` y `atender-cambios-de-costo.ts` a la clase nueva; hoy solo miran `costo_adicional` y `rebaja_de_costo`.
- El ajuste se aplica con «Poner al día», como hoy.

**Ventas.** No cambian precio, cantidad, IVA ni comprobante; solo su costo. Si una salida fue a una obra de activo fijo, sigue el rechazo actual (`RecalculoCambiaSalidaDeObra`).

**Lecturas.** Recomiendo no editar `productos_de_orden` ni `ordenes`, sino usar una expresión SQL común de Producción:
- Cantidad y valor de reparto vigentes: los de la última corrección aprobada; si no hay, los originales.
- Costo vigente, lote de varios productos: `p.costo + PUESTO_AL_DIA + Σ costo_de_la_cantidad` (negativo si salió, positivo si entró).
- Costo vigente, lote de un producto: la fórmula actual ya da bien, porque el total no cambia. No se le suma nada.

Ventajas: el original queda intacto, anular lo restaura solo y no se abren privilegios de `update`. El costo de la fila tampoco queda negativo en errores grandes (50 por 5).

Consultas por cambiar:
- `productos-de-la-ficha`, `reporte-de-rendimiento`, `reportes-de-lotes` (`hechoPorArticulo` y `lotesHechos`), `costo-vigente.sql.ts`, `productos-con-costo` y `costo-de-lo-hecho`.
- `estado-de-costo` y `ajustes-de-lo-salido`, que filtran por clase.
- `poner-al-dia.ts`, que debe repartir con los valores vigentes.

### 7. Controles antes de pedir y de aprobar

Se revisan al pedir y **otra vez, completos, al aprobar**.

| Control | Regla |
|---|---|
| Conteo | Se rechaza si un artículo **cuyo peso cambia** está en un conteo `en_curso`, o en uno `cerrado` con `fecha >=` la del lote o `cerrado_en >=` la creación del lote, en cualquier bodega. El anulado no cuenta. Los cortes que solo cambian de costo no se revisan |
| Existencia negativa | Se revisa cada fecha **desde el día del lote**, aunque el documento lleve fecha de hoy. Incluye lo apartado por pérdidas por aprobar. Si el producto está en otra bodega, se dice que lo regrese primero |
| Mes | Abierto en Inventarios y Contabilidad: fecha del lote. Cerrado: hoy |
| Año | Si «hoy» cae en otro año que el lote, se rechaza: «Lo decide su contador» |
| Lote sin usar | No se corrige: «Anule el lote y anótelo de nuevo» |
| Pérdida del mismo artículo anotada después | Aviso a quien aprueba: pudo anotarse para tapar este error |
| Merma mayor que la normal | Aviso: «Puede ser una pérdida, no un error de peso». El sistema no la clasifica |

**Dos correcciones seguidas.** Una `pedida` por lote a la vez. La segunda parte de lo vigente, no del original. Si el peso vigente o el costo cambió entre pedir y aprobar, se recalcula y se muestra de nuevo.

**Corregir y luego anular el lote.** `anular-orden.ts` deshace puestas al día y correcciones mezcladas, de la última a la primera, y después hace lo de hoy. Una `pedida` pasa a `anulada`. Todo debe seguir en bodega y el mes del lote estar abierto.

### 8. Tablas

#### `produccion.correcciones_de_peso` (nueva)

| Columna | Tipo | Nulo |
|---|---|---|
| `id`, `empresa_id`, `orden_id` | uuid | no |
| `anio`, `numero` | integer | no |
| `estado` | text, `pedida` de fábrica | no |
| `motivo` | text, 1 a 300 | no |
| `boleta_archivo_id` | uuid, llave a `core.archivos` | sí |
| `clave_de_captura`, `huella_de_captura` | uuid, text | no |
| `fecha_de_aplicacion` | date | sí |
| `documento_de_inventario_id` | uuid, llave a `inventarios.documentos` | sí |
| `resuelta_por`, `resuelta_en` | uuid, timestamptz | sí |
| `motivo_de_resolucion` | text, 1 a 300 | sí |
| `aprobada_por_el_dueno`, `autoaprobada` | boolean, `false` | no |
| `anulada_por`, `anulada_en`, `motivo_de_anulacion` | uuid, timestamptz, text | sí |
| marcas de tiempo y autoría | comunes | |

- **Restricciones:** estado en la lista; `aprobada` exige fecha, documento y quién resolvió; `rechazada` exige quién y motivo; anulación completa o vacía; no las dos marcas a la vez; `aprobada_por_el_dueno` exige motivo.
- **Índices:** únicos `(empresa_id, anio, numero)` y `(empresa_id, clave_de_captura)`; único parcial `(orden_id) where estado='pedida'`; `(orden_id, resuelta_en)`; `(empresa_id, estado, fecha_de_aplicacion)`; uno por cada llave foránea.

#### `produccion.productos_de_correccion` (nueva)
Una fila por producto del lote, también los que solo cambian de costo.

| Columna | Tipo | Nulo |
|---|---|---|
| `id`, `empresa_id`, `correccion_id`, `producto_de_orden_id` | uuid | no |
| `cantidad_anterior`, `cantidad_correcta` | el tipo de `cantidad_buena` | no |
| `diferencia_en_base` | numeric(18,4), con signo | no |
| `valor_de_reparto_anterior`, `valor_de_reparto_nuevo` | numeric(14,2) | sí, hasta aprobar |
| `costo_anterior`, `costo_nuevo` | numeric(14,2) | sí, hasta aprobar |
| `costo_de_la_cantidad` | numeric(14,2), −P o +E | sí, hasta aprobar |
| `movimiento_id` | uuid, sin llave, como en `productos_de_orden` | sí |

Única `(correccion_id, producto_de_orden_id)`; índice por `producto_de_orden_id`; `cantidad_correcta > 0`.

#### RLS y privilegios
- Las dos llevan `politicaPorEmpresa()` y `politicaPorPadreConAlcance`: la primera por `produccion.ordenes` y la segunda por la corrección. Así heredan las dos bodegas del lote.
- En `srv/core/base-datos/restricciones-de-produccion.ts`: sin `delete`. `correcciones_de_peso` solo actualiza estado, resolución, anulación, fecha, documento, boleta y autoría. `productos_de_correccion` solo actualiza sus columnas de costo, valor y movimiento.
- Aprobar exige ver **todas** las bodegas (`HaceFaltaVerTodasLasBodegas`, como poner al día), porque revisa conteos y salidas de cualquiera. Así no hace falta otra función `security definer`.

#### Inventarios
No hay tablas nuevas. La clase `correccion_de_produccion` (tipo mixto: entrada, salida o valor por renglón) entra en los `check` y en las listas por clase. El origen es `{modulo:'produccion', documentoId: correccionId}`; el índice único vigente ya impide duplicarla.

### 9. Orden, eventos y partidas

**Orden nueva:** `inventarios.corregir_entrada_de_produccion` (origen, lote, fecha y, por producto, cantidad y costos). Responde documento, movimientos y repartos con `porSalida`. Se anula con `inventarios.anular_documento_de_origen`, ampliando su lista de clases.

| Evento | Partida |
|---|---|
| `inventarios.costo_recalculado` (existe) | Mes abierto: los 44.44 de la venta, en la partida de esa venta |
| `produccion.peso_corregido` (nuevo) | Mes abierto: normalmente cero en la misma cuenta y queda sin partida. Mes cerrado: los 44.44 con fecha de hoy. Si los cortes son de distinto tipo de inventario, mueve entre sus cuentas |
| `produccion.correccion_de_peso_anulada` (nuevo) | Reversa de la anterior |

- Reutiliza `cuentaDelDestino` y `exigirDesglose` de `ReglaDeCostosDeLoteActualizados`, **sin** `variacion_de_produccion`.
- No usa faltantes, sobrantes, otros ingresos ni IVA.
- Inventarios no debe asentar por su cuenta la clase nueva: la asienta Producción. Una prueba comprueba que los 44.44 no salgan dos veces.
- La anulación se agrega a las listas de `anulaciones-de-lo-recogido.ts`, y la clase a `contrarias-de-lo-recogido.ts`.

### 10. Permisos, dueño y boleta

| Permiso | Para |
|---|---|
| `produccion.correcciones-de-peso.ver` | Lista y ficha |
| `.crear` | Pedir y retirar la propia |
| `.aprobar` | Aprobar y rechazar |
| `.exportar` | Excel de la lista |

- Quien corta puede pedir sin ver costos: el servidor no le envía ningún monto sin `produccion.costos.ver`. Soporte los recibe con `soloEmpresa`.
- **Otra persona:** se compara con `creado_por`. Lo propio solo lo aprueba el dueño vigente (`duenosDeEmpresas.elUsuarioPuedeActuarSolo()`) que además tenga `.aprobar`, con motivo: «Aprobado por el dueño, sin otra persona».
- Con `inventarios.ajustes.aprobar_lo_propio` encendida se permite, pero queda «(autoaprobada)». Producción la lee desde core, sin importar Inventarios.
- `inventarios.ajustes.requiere_aprobacion` apagada **no** quita aquí la segunda persona.
- **Boleta:** reutiliza `core/archivos` como el dictamen de merma: revisar fuera de la transacción, guardar con `recursoDueno` y ligar. Se agrega mientras esté `pedida`. Si es obligatoria, se exige al pedir y al aprobar. Si falta, lo ven quien aprueba y el reporte. Solo se abre por la ficha, con `.ver`.

### 11. Candados, doble envío y auditoría

**Orden de candados:** clave de captura, fila del lote, corrección, `inventarios.tomar_candados_de_produccion` con **todos** los productos en una llamada, bodega (contra abrir un conteo) y registro. El orden entre bodega y artículos debe compararse con `abrir-conteo.ts` y `registrador-de-documento.ts`; va con prueba de concurrencia.

- **Pedir dos veces:** misma clave y huella devuelven la misma corrección; otra huella, `ClaveDeCapturaRepetida`.
- **Aprobar dos veces:** la segunda espera, ve el estado cambiado y se rechaza.
- **Auditoría:** `produccion.correcciones-de-peso` en `core.recursos_de_auditoria_permanente`. Se registra pedir, adjuntar, aprobar, rechazar, retirar y anular, con pesos antes y después, motivo, marca y si faltó la boleta. Es recurso sensible con `produccion.costos.ver`.

### 12. Configuración

| Variable | Valor | Niveles |
|---|---|---|
| `produccion.correcciones.foto_de_boleta` | `avisar` (de fábrica) u `obligatoria` | empresa e instalación |
| `inventarios.mermas.porcentaje_que_avisa` | número de 0 a 100 o vacío; 10 de fábrica | empresa e instalación |

**Aviso de merma alta.** Sustituye las constantes de `srv/inventarios/dominio/margen-de-merma.ts`; `registrar-margen.ts` lee la variable y se la pasa a `avisosDelMargen`.
- Con 10: avisa si el porcentaje es **mayor** que 10. Con 0: siempre. Vacío: nunca. No bloquea.
- Texto: «Más de {n} % de lo vendido no es común. Confirme que el dictamen dice ese porcentaje y sobre qué base».
- Con 0, «Más de 0 %» se lee mal. Propongo: «Confirme que el dictamen dice ese porcentaje y sobre qué base».
- Un porcentaje de control no tiene dictamen; hay que ajustar esa palabra (pregunta 9).
- Vacío debe guardarse como valor propio, no como «usar el de fábrica».

### 13. Migraciones y datos existentes

Las últimas de esta rama son Inventarios `0051`, Producción `0009` y Contabilidad `0051`. Los números finales dependen de otras ramas.

1. Inventarios `0052`: clase nueva en los `check`. Ninguna fila existente la usa.
2. Producción `0010`: dos tablas, índices, RLS y correlativo.
3. Producción `0011`: función de diferencias ampliada y auditoría permanente.
4. Contabilidad: ninguna prevista.

No hay datos que convertir: un lote sin correcciones da las mismas cifras. Los permisos nuevos no se reparten solos a los roles actuales.

**Listas por clase que hay que ampliar en Inventarios:** `dominio/documento.ts`, `anular-documento.ts`, `anular-documento-de-origen.ts`, `etiquetas-de-reportes.ts`, `lleva-existencia.ts`, los contratos de `srv/core/contratos`, rotación, libro, semestral y, en el cliente, `clases-de-documento.ts`, `clases-ofrecidas.ts` y `etiquetas.ts`. No se ofrece para crearla a mano.

### 14. Reportes, Excel y cierre

- **«Ajustes y faltantes»:** grupo aparte «Correcciones de peso», por persona y mes: lote, corte, peso anterior y correcto, efecto en costo, quién pidió, quién aprobó, marca y «Sin boleta». No suma con faltantes ni sobrantes. Recomiendo que Inventarios lo pida a Producción por una **pregunta del mediador**, porque motivo, marca y boleta viven allá.
- **Excel:** solo exportar, por ser operación y reporte.
- **Kardex:** muestra «Corrección de peso del lote n.º X».
- **Cierre de mes:** las pedidas sin resolver salen como aviso. En diciembre recomiendo bloquear, porque después ya no se pueden aprobar en pantalla.

### 15. Pantallas (390 px)

1. **Entradas:** botón «Corregir el peso» en `FichaDeLote.vue` y en `VentanaDeAnulacionDeLote.vue` cuando algo ya se usó. Reemplaza el texto «Todavía no hay una forma de corregirlo aquí».
2. **Pedir:** un producto por tarjeta, «Anotado: 50 lb» y «Correcto: [ ]» con teclado numérico. Solo se envía lo cambiado. Motivo y foto desde la cámara. Resumen: «Lomos: 5 lb menos».
3. **Ficha:** antes y después, avisos arriba, boleta o «Sin boleta», y botones fijos Aprobar y Rechazar. El dinero, solo con permiso de costos.
4. **Lista:** pendientes primero, con contador en el menú.
5. Cada rechazo dice qué hacer: qué conteo lo impide, en qué fecha faltaría o qué bodega debe regresar producto.

### 16. Pasos (un commit cada uno)

| Paso | Contenido | Depende de |
|---|---|---|
| D2-0 (hecho) | Variable del aviso de merma alta | nada; puede unirse ya |
| D2-1 (hecho) | Inventarios: clase, salida a costo fijo, orden, anulación, controles de conteo y negativos | |
| D2-2 (hecho) | Producción: tablas, permisos, pedir, rechazar, retirar, boleta y auditoría | |
| D2-3 (hecho) | Aprobar, dueño, expresión común y consultas | D2-1, D2-2 |
| D2-4 (hecho) | Lote hijo, anular lote corregido, poner al día y cierre | D2-3 |
| D2-5 (hecho) | Contabilidad: regla, anulación y listas | D2-3 |
| D2-6 (hecho) | Reporte «Ajustes y faltantes» y Excel | D2-3 |
| D2-7 (hecho) | Pantallas | D2-3 |
| D2-8 (hecho) | Recorrido en el navegador a 390 px y guía | todos |
| PRO-PESO-C (hecho) | Pruebas de punta a punta con las cifras del dictamen y restos chicos | D2-1 a D2-8 |

### 16.1 Hecho: PRO-PESO-A (servidor, D2-0 a D2-6), 2027-01-01

Migraciones: Inventarios `0052`, Producción `0010` y `0011`. Contabilidad, ninguna.

**Decisiones** (donde había duda se tomó la recomendación escrita o lo más estricto):
- Preguntas 1 y 2 de seguridad: anular un lote ya contado se rechaza, y aprobar la corrección de un lote que uno anotó es «lo propio». Pregunta 3 del contador y 8 del representante: con la recomendación.
- El evento se llama `produccion.correccion_de_peso_aprobada` (no `peso_corregido`): el nombre anterior parecía una anulación a Contabilidad.
- «Cómo se comprobó el peso» se pide siempre al pedir, también con boleta; la boleta obligatoria se exige al aprobar (se adjunta después de pedir).
- Se pide confirmar «fue error de peso» siempre que algún corte baja, sin comparar con la merma normal de la receta.
- La solicitud manda `articuloId` y la cantidad buena correcta; `productos_de_correccion` guarda además los cortes que solo cambian de costo al aprobar.
- La ficha solo calcula avisos y `huella` para quien ve todas las bodegas.
- El reporte mira los permisos de la cuenta de quien pregunta (soporte no ve el grupo).

**Correcciones de la revisión de PRO-PESO-A (2027-01-01).** Migraciones: Producción `0012` y Cultivos `0087`.
- El corte semestral se mira entre el lote y hoy (J12) y se avisa si un faltante, retiro o donación ya se facturó (J7).
- Sin ver todas las bodegas no viajan los avisos de conteos, ajustes ni facturas, tampoco los ya guardados.
- La ficha dice la fecha del lote, los días, las correcciones anteriores y el peso original (O7).
- Un traslado cuenta como uso; un corte todo dañado ya no impide aprobar; un lote de un producto muestra lo corregido.
- El reporte conserva, como anuladas y sin efecto en costo, las correcciones de un lote que se anuló.
- La corrección llega al costo del ciclo de lo ya aplicado a una siembra, también con el mes cerrado.

**Pendiente** (para D2-7, D2-8 o una revisión):
- Pantallas y listas por clase del cliente (`clases-de-documento.ts`, `clases-ofrecidas.ts`, `etiquetas.ts`), con el contador de pendientes en el menú.
- No hay permiso `.exportar` propio: el grupo sale en el Excel de Inventarios con `correcciones-de-peso.ver` (O8 pedía además `.exportar`).
- Aviso J13 en la guía.
- Pruebas por agregar: conteos (O2 a O4), mes cerrado de punta a punta, lote hijo, boleta, RLS por empresa y bodega, concurrencia.
- Opcionales de seguridad P1 a P5 sin hacer.
- Revisión estricta de D2-1, D2-3 y D2-5, y `seguridad` sobre D2-2 y D2-3.

D2-1 a D2-5 se unen juntos: separados dejarían kardex sin partida. D2-1, D2-3 y D2-5 llevan revisión estricta; `seguridad` revisa D2-2 y D2-3, y el contador, las cifras de D2-5.

### 16.2 Hecho: PRO-PESO-B (pantallas y recorrido, D2-7 y D2-8), 2027-01-01

Pantallas: «Corregir el peso» desde la ficha del lote, ficha de la corrección (aprobar, rechazar, retirar, boleta), lista «Correcciones de peso», aviso en «Lotes» e insignias, las correcciones en la ficha del lote y el botón en la ventana de anular un lote ya usado. Guía: `docs/guias/corregir-el-peso-de-un-lote.md`. Sin migraciones.

**Decisiones:**
- No hay contador en el menú (el núcleo no tiene cómo): «Lotes» avisa cuántas hay por aprobar.
- La ficha del servidor ahora trae nombres, qué confirmar de cada aviso, quién puede aprobar y, si hoy no se puede aprobar, por qué.
- No hay revisión previa al pedir: lo que impide corregir se dice al enviar, junto al formulario.
- «Corregir el peso» se ofrece en todo lote terminado sin otra pendiente; el servidor explica el rechazo.
- El rol «Corte» de las cuentas de ejemplo puede ver y pedir correcciones.
- En el reporte, el cambio de peso va junto al artículo («Lomos (45 → 40)»): la columna «Cantidad» solo admite un número.

**Pendiente** (además de lo de PRO-PESO-A que sigue):
- Un producto «se usó» aunque lo vendido venga de otro lote del mismo artículo (`lote-corregible.consulta.ts`): puede rechazar una corrección que cabría.
- En el kárdex la clase no nombra el número de lote.
- Sin permiso `.exportar` (O8).

### 16.3 Hecho: PRO-PESO-C (pruebas de punta a punta y restos), 2027-01-01

Sin migraciones ni funciones `security definer`.

**Lo que las pruebas encontraron y se corrigió:**
- Anular un lote contado en una bodega que quien anula no ve **sí se podía** (la RLS le ocultaba el conteo; O1 y O3).
  Al aprobar y al anular ahora se mira en todas las bodegas (la misma transacción con más alcance); a quien no las ve
  solo se le dice que ya se contó, sin el número del conteo.
- La auditoría de la corrección guardaba los avisos de conteos, ajustes y facturas. Ya no los guarda: quedan en la
  corrección, donde se filtran por bodega. Ninguna pantalla lee hoy esas entradas de la auditoría.

**Decisiones:**
- **La canal da 44.73 y no 44.72.** El 44.72 sale de repartir la diferencia del lomo (34.84 × 20/45 = 15.48). Con J1
  («como si el peso correcto hubiera estado desde el día del lote») la venta queda en 1,444.21 × 20/40 = 722.105, o sea
  722.11 igual que con el mes abierto: 15.49 + 29.24. El dictamen ya daba por aceptable ese centavo; no se cambió el
  motor. Las demás cifras (15.79, 26.66, 38.46 a 42.55) salen al centavo.
- Un lote se da por usado solo con salidas de su número de lote. Sin número (promedio móvil) no se puede saber: se toma
  como usado y «Corregir el peso» lo dice.
- «Corregir el peso» pregunta antes (`GET …/ordenes/:id/correcciones/posibilidad`) y, si hoy no se puede, lo dice sin
  mostrar el formulario.
- Permiso nuevo `produccion.correcciones-de-peso.exportar` (O8): sin él, el Excel de «Ajustes y faltantes» no trae las
  correcciones; en pantalla sí. No se reparte solo a los roles.
- El kardex y su Excel dicen «Corrección de peso del lote n.º X».

**Pendiente:**
- Que el contador confirme el 44.73.
- Con una sola bodega a la vista, «Corregir el peso» puede decir que el lote no se ha usado cuando lo vendido salió de
  otra bodega (al aprobar y anular sí se mira todo lo que toca a conteos; el uso se mira con lo visible).
- Opcionales de seguridad P1 a P5; revisiones estrictas de D2-1, D2-3 y D2-5 y de `seguridad` sobre D2-2 y D2-3 (ahora
  también sobre la comprobación de conteos en todas las bodegas).

### 17. Pruebas

**Cifras**
1. De más y de menos, mes abierto y cerrado: las cifras de §4 al centavo.
2. Canal de §5; con subproducto corregido; todo vendido; nada vendido (rechazo).
3. Promedio con existencia previa; los mismos casos en PEPS.
4. Lotes sin corrección dan las mismas cifras que hoy.

**Controles**

5. Conteo abierto, cerrado después, cerrado antes, anulado y en otra bodega; conteo que se abre mientras se aprueba.
6. Negativo en una fecha intermedia, con fecha de hoy, por pérdida apartada y por traslado.
7. Mes cerrado solo en Inventarios o solo en Contabilidad; otro año.
8. Sale más de lo que entró; salida a obra de activo fijo.

**Secuencias**

9. Corregir 50 a 45 y luego a 47; volver a 50.
10. Corregir, poner al día, corregir y anular el lote: todo vuelve al inicio.
11. Lote hijo con mes abierto y cerrado; hijo ya vendido.
12. Anular el lote con una corrección pedida.

**Contabilidad**

13. Los 44.44 una sola vez; cada partida cuadra; inventario contable igual al kardex; sin variación, IVA ni faltantes.
14. Cortes de distinto tipo de inventario; anulación.

**Seguridad**

15. Otra empresa y bodega sin alcance no ven ni escriben; `delete` y columnas no permitidas dan error.
16. Aprobar lo propio: sin ser dueño, dueño sin permiso, dueño sin motivo y variable encendida.
17. Sin `costos.ver` no viaja ningún monto en ficha, lista, Excel ni auditoría.
18. Doble envío, dos aprobaciones a la vez, aprobar contra rechazar y contra anular el lote.
19. Boleta obligatoria ausente, de otro recurso o de otra empresa.

**Merma y pantallas**

20. Aviso con 10, 0, vacío, 12.5 e igual al límite.
21. Recorrido completo a 390 px con una persona que corta y otra que aprueba.

### 18. Preguntas

**Para el contador**
1. ¿Confirma que la foto de la boleta avise y no bloquee de fábrica? Usted pidió foto.
2. Con el mes cerrado y existencia de otros lotes, ¿acepta la aproximación de §4 (Q6.43 en el ejemplo)? *Recomiendo sí: el total cuadra.*
3. Lote de diciembre con ese mes cerrado, corregido en enero: ¿se rechaza aunque el año fiscal siga abierto? *Recomiendo sí.*
4. Un conteo cerrado cuyo ajuste se rechazó o anuló, ¿impide corregir? *Recomiendo sí: el artículo ya se contó.*
5. Si después del lote se anotó una pérdida del mismo artículo, ¿basta avisar? *Recomiendo avisar.*
6. Si lo que falta pasa de la merma normal, ¿basta avisar a quien aprueba? *Recomiendo sí: el sistema no distingue un error de una pérdida.*
7. Con el mes cerrado, ¿la parte del lote hijo espera en «Costos por poner al día»? *Recomiendo sí, como hoy.*

**Para el representante**

8. ¿Las pedidas sin resolver bloquean el cierre de diciembre? *Recomiendo sí; los demás meses, aviso.*
9. ¿Aprueba los textos de §12 para el valor 0 y para un porcentaje de control sin dictamen?
10. ¿Acepta que lo dañado, un corte olvidado y el peso de la canal queden fuera de esta entrega? *Recomiendo sí.*

Ninguna impide empezar D2-0. Las preguntas 2, 3 y 4 conviene cerrarlas antes de D2-1.

## Lo que quedó anotado al aprobar (2027-01-01)

### PRO-PESO-A

- Pendiente: Revisión estricta de D2-1, D2-3 y D2-5, y de seguridad sobre D2-2 y D2-3; el contador debe revisar las cifras de la partida (D2-5).
- Pendiente: D2-7 y D2-8: pantallas, listas por clase del cliente (clases-de-documento.ts, clases-ofrecidas.ts, etiquetas.ts), contador de pendientes en el menú y recorrido a 390 px. No conviene publicar el servidor sin ellas: la clase nueva del kardex no tiene etiqueta en el cliente.
- Pendiente: No hay permiso .exportar propio de correcciones: el grupo sale en el Excel de Inventarios con correcciones-de-peso.ver (seguridad O8 pedía además .exportar).
- Pendiente: Falta el aviso J7 (salida por faltante ya facturada) y el texto J13 de la guía.
- Pendiente: La ficha no muestra aún el peso original, el número de correcciones del lote ni los días transcurridos (O7).
- Pendiente: Pruebas de API por agregar: conteos (O2 a O4), mes cerrado de punta a punta, lote hijo, boleta, RLS por empresa y bodega, y concurrencia. El mes cerrado solo está probado en el motor de costos.
- Pendiente: Mejoras opcionales de seguridad P1 a P5 sin hacer.
- Pendiente: El coordinador debe correr la suite completa al integrar y borrar las bases con el prefijo t_peso.
- Pendiente: La entrada de auditoría de una corrección sigue guardando todos los avisos, incluidos los de conteos; no revisé quién puede leerla sin ver todas las bodegas.
- Pendiente: Las pantallas (D2-7) deben mostrar el aviso nuevo «salida_facturada» y los campos nuevos de la ficha.
- Pendiente: Siguen pendientes, como ya decía el plan: aviso J13 en la guía, permiso .exportar de correcciones y las demás pruebas listadas en PRO-PESO.md §16.1.
- Pendiente: La suite completa la corre el coordinador al integrar; las bases con prefijo t_peso quedan por borrar.
- Pendiente: Las bases con prefijo t_peso quedan para que las borre el coordinador.
- J7, resuelto en su causa (los dos hallazgos son el mismo). revisar-correccion.ts, línea 55, ahora filtra con `cambiaAlgo` (`diferencia !== 0n || parte !== 0`), el mismo criterio con que se aplica la corrección. Caso a mano: lote único de Q1,000.00, de 50 a 45 lb. El costo total sigue en 1,000.00, la diferencia es -5 lb y la parte +111.11, así que la entrada sí se revisa. El faltante de 10 lb pasa de 200.00 a 222.22 y, si ya está facturado, sale el aviso. El comentario del contrato también quedó corregido.
- Las dos pruebas nuevas fallarían sin el arreglo, porque la lista iría vacía. Una es unitaria (revisar-correccion.prueba.ts, línea 62: espera ['movimiento']). La otra es de API (produccion-correcciones-de-peso-casos.api.prueba.ts, línea 139: lote de mermelada con un faltante de 10 ya facturado). Comprobado por lectura; no corrí pruebas.
- Cifras rehechas a mano con el algoritmo de correcciones-de-peso.ts. Con existencia previa: +15.79, -15.79, +19.44 y +75.00 (quedan 0 lb con Q0.00). Sucesivas: de 45 a 47 quedan 574.47 y 425.53; de vuelta a 50, 600.00 y 400.00. Costo posterior de +90.00: 50.00 al inventario y 40.00 a la venta. PEPS: venta de 1,075.00 e inventario de 47 lb por 1,175.00. Todas coinciden con la validación.
- Pruebas pedidas en §6 que no encontré con su cifra exacta (falta de cobertura, no error visto en el código): de 45 a 50 con 50 lb previas y mes cerrado (-15.79); lote con dañado, pérdida de 38.46 a 42.55; canal completa con mes cerrado, partida de 44.72; y lote hijo cuya variación de 26.66 queda en cero al ponerlo al día. Conviene agregarlas después.
- El aviso de J7 busca salidas ya facturadas del artículo posteriores a la entrada, no las que salieron de ese lote exacto. Puede avisar de más si el faltante era de otro lote. Es prudente y no bloquea, porque solo pide consultar al contador.
- Los dos hallazgos son el mismo (J7 con un lote de un solo producto) y quedó corregido en su causa. En servidor/src/modulos/produccion/aplicacion/casos-uso/correcciones/revisar-correccion.ts, línea 55, ahora se filtra con `cambiaAlgo` (`diferencia !== 0n || parte !== 0`), el mismo criterio que decide qué renglones van a Inventarios. Ese criterio está en un solo lugar (calcular-correccion.ts) y el comentario del contrato ya dice que cuenta también el costo por unidad. No requiere acción.
- Hay dos pruebas que fallarían sin el arreglo. La unitaria (revisar-correccion.prueba.ts) usa un lote único de Q1,000.00 que pasa de 50 a 45 y exige que se mande su entrada; con el filtro anterior la lista salía vacía. La de API (produccion-correcciones-de-peso-casos.api.prueba.ts, «un lote de un solo producto») usa la mermelada con un faltante facturado de 10 y exige `salida_facturada`. Lo confirmé leyendo; no corrí pruebas, así que falta verlas en verde al integrar.
- Sin prueba propia: en un lote de varios productos, un corte que cambia de peso y cuyo costo queda igual al centavo. El criterio nuevo lo cubre porque mira `diferencia`. Es opcional agregarla.
- El aviso puede salir de más: `facturadosDespuesDe` (articulos-ya-contados.consulta.ts) busca cualquier salida facturada del mismo artículo posterior a la entrada, aunque sea de otro lote o de otra bodega. Solo informa, no bloquea ni pide confirmación, y es preferible a que falte.
- Resueltos los dos hallazgos, que son el mismo (J7), en su causa. En revisar-correccion.ts el filtro es ahora `cambiaAlgo` (diferencia !== 0n o parte !== 0), la misma función que usa aplicar-correccion.ts, y el comentario del contrato ya dice que cuenta también el costo por unidad. Con el filtro anterior fallarían dos pruebas: la unitaria de revisar-correccion.prueba.ts (50 a 45 lb: esperaría ['movimiento'] y recibiría []) y la de API con la mermelada de un solo producto y un faltante de 10 ya facturado. Confirmado por lectura; no se corrieron pruebas.
- El aviso «Ya se facturó un faltante…» puede salir de más: `facturadosDespuesDe` (articulos-ya-contados.consulta.ts) mira cualquier salida facturada del artículo posterior a la entrada, aunque sea de otro lote o con PEPS no haya salido de esa entrada. Solo informa, no bloquea ni pide confirmación.
- La prueba de API del lote de un solo producto solo comprueba que el aviso sale ya facturado; que no salga antes de facturar se prueba únicamente con la canal de varios cortes.
- Al unir: union-c avanzó 3 commits desde la base de la rama y las dos tocan inventarios/infraestructura/persistencia/catalogos.prueba.ts y pruebas-api/produccion-reporte-de-rendimiento.api.prueba.ts. Revise ahí posibles conflictos. Los números de migración (produccion 0010 a 0012, inventarios 0052, cultivos 0087) no chocan con los de union-c.

### PRO-PESO-B

- Pendiente: Un lote puede darse por usado aunque lo vendido venga de otro lote del mismo artículo (SIN_USAR en lote-corregible.consulta.ts): puede rechazar una corrección que cabría. Conviene revisarlo.
- Pendiente: Sin contador de pendientes en el menú; solo el aviso en «Lotes».
- Pendiente: En el kárdex la clase «Corrección de peso de un lote» no nombra el número de lote.
- Pendiente: Sin permiso .exportar propio (seguridad O8 lo pedía).
- Pendiente: La variable de la foto de la boleta muestra sus opciones en minúscula («avisar», «obligatoria») en Configuración.
- Pendiente: Siguen de PRO-PESO-A: pruebas de mes cerrado de punta a punta, lote hijo, boleta, RLS por empresa y bodega y concurrencia; opcionales de seguridad P1 a P5; revisiones estrictas de D2-1, D2-3 y D2-5 y de seguridad sobre D2-2 y D2-3.
- Pendiente: Borrar las bases de pruebas t_pesob (coordinador).
- Pendiente: El coordinador borra las bases del prefijo t_pesob.
- Hallazgo de la ronda: resuelto en su causa. En servidor/src/modulos/produccion/aplicacion/casos-uso/correcciones/ficha-de-la-pendiente.ts, `conCostosPropuestos` agrega las `lineas` con `cambiaAlgo` que no se pidieron, con la misma cantidad y el costo de antes y después, solo con permiso de costos y viendo todas las bodegas. CambiosDeLaCorreccion.vue ya las muestra en «Mismo peso, otro costo». La prueba de API exige lomos, primera, segunda y costilla antes de aprobar (fallaría sin el arreglo) y que el cortador reciba solo lomos, sin costos ni huella. Revisado leyendo el código; no se corrieron pruebas.
- cliente/src/modulos/produccion/composables/correcciones/textos-de-correccion.ts: el comentario de `cambioDePeso` («Ya aprobada, trae también los productos que solo cambiaron de costo») quedó viejo: ahora la pendiente también los trae para quien ve costos.
- La prueba nueva no comprueba que `cantidadAnterior` y `cantidadCorrecta` sean iguales en primera, segunda y costilla; si se cambiaran por error, saldrían como cambio de peso y la prueba no lo notaría.
- cliente/src/modulos/produccion/paginas/FichaDeLote.vue: «Corregir el peso» se ofrece también en un lote del que nada se ha usado; la persona llena todo el formulario y solo al enviar el servidor le dice que lo anule y lo anote de nuevo. Está anotado como decisión en PRO-PESO.md §16.2.
- cliente/src/modulos/produccion/componentes/lotes/VentanaDeAnulacionDeLote.vue: con una corrección ya pendiente, la ventana de «ya usado» sigue ofreciendo «Corregir el peso» (la ficha sí lo oculta); el servidor lo rechaza con su mensaje.


### PRO-PESO-C (2027-01-01)

- **Confirmado por el contador:** el ajuste de la canal completa es 44.73, no 44.72 (el dictamen redondeaba cada parte por separado).
- Pendiente: El contador debe confirmar 44.73 en la canal completa (el dictamen escribe 44.72).
- Pendiente: Con una sola bodega a la vista, «Corregir el peso» puede decir que el lote no se ha usado cuando lo vendido salió de otra bodega.
- Pendiente: Recorrer en el navegador a 390 px el aviso previo de «Corregir el peso», la ventana de anular con una corrección pendiente y el título nuevo en el kardex.
- Pendiente: Revisión de seguridad de la comprobación de conteos en todas las bodegas, junto con las ya pendientes de D2-1, D2-2, D2-3 y D2-5.
- Pendiente: Siguen sin hacer las mejoras opcionales de seguridad P1 a P5.
- Pendiente: El coordinador corre la suite completa al integrar y borra las bases con el prefijo t_pesoc.
- Alcance de la revisión: solo lectura. No corrí pruebas ni pude ejecutar `git diff`; comparé a mano contra union-c los archivos que cambian la regla de conteos y la de lote usado. Falta ver las pruebas en verde al integrar.
- Cifras de mes cerrado rehechas a mano, correctas. De 50 a 45 lb con 50 lb previas: la venta pasa de 300.00 a 315.79 (+15.79) y quedan 75 lb por 1,184.21. De 45 a 50 lb: de 315.79 a 300.00 (-15.79) y quedan 80 lb por 1,200.00. La prueba exige los centavos por cuenta, variación en cero, fecha 2026-12-15 y kardex igual a Contabilidad; con el reparto viejo (22.22) fallaría.
- Confirmo como contador el 44.73 de la canal. Lomo: 1,444.21 x 20/40 = 722.105, que da 722.11, menos 706.62 = 15.49. Primera: 1,363.97 - 1,334.73 = 29.24. Suma 44.73. Sin redondear por partes son 15.4828 + 29.2435 = 44.726, que también da 44.73. El 44.72 del dictamen venía de redondear cada parte por separado. Puede quitarse ese pendiente de PRO-PESO.md §16.3.
- Lote hijo, correcto. El tocino sube de 400.00 a 444.44; 6 de sus 10 lb pasan de 240.00 a 266.66, o sea 26.66 a variación. La prueba exige +26.66 en variación y -26.66 en producto terminado, y lo contrario al ponerlo al día: la variación queda en cero.
- Dañado, correcto. 1,000.00 x 2/52 = 38.46 y 1,000.00 x 2/47 = 42.55; diferencia de 4.09. La prueba exige los 4.09 y el cuadre, pero no comprueba por separado 38.46 ni 42.55, y suma tres cuentas (no deducible, faltantes y gasto) sin decir a cuál va. Conviene exigir la cuenta exacta.
- Anulación, correcta. Con 50 lb previas a Q10.00 y 5 lb a gasto, tras corregir a 45 y a 47 y anular el lote quedan 45 lb por 450.00, la base vuelve a 100 lb por 1,000.00 y solo cambian dos cuentas, por 50.00. La prueba compara todas las cuentas de detalle, así que detecta cualquier residuo.
- Falta la prueba 9 del dictamen (§6): anular una venta después de corregir con el mes cerrado. Por lectura, el recálculo ajusta el reparto de la corrección y Contabilidad lo asienta con `inventarios.costo_recalculado`, pero no vi una prueba de punta a punta. Conviene agregarla después.
- La anulación de un lote corregido solo se prueba con el mes abierto. Con el mes del lote cerrado se rechaza (`exigirMesAbierto`). No vi prueba del caso de reabrir el mes y anular un lote cuya corrección lleva fecha posterior.
- Las secuencias de 50 a 45 a 47 y de vuelta a 50, el costo posterior de +90.00 y PEPS siguen probados solo en el motor de costos (correcciones-de-peso.prueba.ts), no hasta la partida contable. Sus cifras son correctas.
- El uso del lote se mira solo con las bodegas visibles: con una sola bodega a la vista, «Corregir el peso» puede decir «anúlelo» aunque lo vendido saliera de otra. Ya está anotado como pendiente; no altera cifras.
- `ejecutarEnOtraCuenta` se usa ahora para ampliar el alcance de bodegas dentro de la misma empresa: el nombre ya no describe ese uso. Está documentado en la interfaz; que `seguridad` lo confirme en su revisión pendiente.
- Alcance de esta revisión: solo lectura del código y del diff; no se corrieron pruebas. Que fallen sin el cambio se dedujo leyendo el código.
- servidor/src/modulos/produccion/composicion/reporte-de-correcciones.ts: sin `produccion.correcciones-de-peso.exportar`, el Excel de «Ajustes y faltantes» omite el grupo «Correcciones de peso» sin decirlo; quien lo baja puede creer que no hubo. Convendría un aviso en el encabezado del Excel. El permiso no se reparte a los roles existentes (no hay migración): quien hoy exporta con `.ver` deja de recibir el grupo. Está decidido y documentado (PRO-PESO.md §13 y §16.3) y PRO-PESO aún no sale a clientes.
- servidor/src/pruebas-api/produccion-correcciones-de-peso-seguridad.api.prueba.ts: «otra empresa» usa otra cuenta completa (`prepararProduccion`), no una segunda empresa de la misma cuenta, que es el caso más exigente para la RLS por empresa. Las tablas llevan `politicaPorEmpresa`, así que es falta de cobertura y no un error visto.
- La ruta nueva `GET /produccion/ordenes/:ordenId/correcciones/posibilidad` no tiene prueba de otra empresa, de otra bodega ni sin el permiso `.crear`. Por código está cubierta: usa `proteger` y la lectura del lote pasa por la RLS de empresa y de bodegas.
- servidor/src/modulos/produccion/infraestructura/persistencia/lote-corregible.consulta.ts: el uso se mira con las bodegas visibles, aunque el comentario dice «en cualquier bodega». Quien ve una sola bodega puede recibir «anúlelo y anótelo de nuevo» cuando lo vendido sin número de lote salió de otra, y no puede pedir la corrección. Ya ocurría antes y está anotado como pendiente en §16.3.
- servidor/src/modulos/inventarios/aplicacion/casos-uso/produccion/revisar-articulos-ya-contados.ts: reutiliza `ejecutarEnOtraCuenta` para ampliar el alcance dentro de la misma empresa. Es correcto (punto de guardado, variables restauradas, candados conservados y solo sale un error genérico), pero el nombre confunde; un método propio, por ejemplo `viendoTodo(recurso)`, sería más claro y difícil de usar mal.
- servidor/src/modulos/inventarios/infraestructura/persistencia/consultas-de-existencias.drizzle.ts: el nombre del documento en el kardex sale del texto libre `observaciones`. Hoy solo lo escribe `aplicar-correccion.ts`, pero si ese texto cambia, cambia el nombre en el kardex.
- servidor/src/pruebas-api/produccion-correcciones-de-peso-conteos.api.prueba.ts y produccion-correcciones-de-peso-cambio-de-anio.api.prueba.ts: algunos casos dependen de los anteriores del mismo archivo (existencia en la vitrina, meses ya cerrados); corridos sueltos o en otro orden podrían dar otro resultado.
- Las pruebas de concurrencia lanzan dos solicitudes con `Promise.all` (tres vueltas en conteo y venta, una en la doble aprobación) y aceptan cualquiera de los dos órdenes. Son solicitudes reales contra PostgreSQL, pero no fuerzan el cruce en el punto crítico, así que un candado faltante podría no detectarse siempre. Falta también anular el lote a la vez que se abre un conteo en una bodega no visible, que es el candado que este paso amplió.
- servidor/src/pruebas-api/produccion-correcciones-de-peso-boleta-y-anulacion.api.prueba.ts: la variable de boleta obligatoria se restablece al final del caso y no en `afterEach`; si el caso falla a medias, arrastra al siguiente.
- Falta que el contador confirme el 44.73 de la canal (el dictamen dice 44.72). Está explicado en la prueba y en §16.3.
