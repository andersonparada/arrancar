# La primera finca empieza de cero (28-12-2026)

La crítica corrige a los tres informes; la decisión manda sobre todo.

## Decisión

# La primera finca, desde cero: decisión del representante del usuario (28-12-2026)

**Decisión:** arranca el **1 de febrero de 2027**, si ya hay contador y RTU; si no, el 1 de marzo. Ningún programa nuevo frena el primer día. Frenan tres cosas: contador, RTU y servidor.
**Leído** en `docs/` y en el código, sin ejecutar nada. **[S]** es supuesto. La ley viene del contador y del abogado, que la leyeron en copias privadas: el contador de la finca la coteja.

## Qué cambia con lo que dijo el dueño
| Dato | Decisión |
|---|---|
| Da en alquiler el limonar | **Debe facturar cada renta** desde su portal; el recibo no sustituye la factura. No es siembra suya: sin ciclo ni cosecha |
| Toma tierra ajena | Se le pide factura al dueño del terreno. Sin ella pierde el crédito del IVA y, si está sobre utilidades, también la deducción. Factura especial: solo si lo confirma el contador |
| «Régimen general» [S] | Es el IVA (12 %). Falta el ISR: simplificado o sobre utilidades. Lo dice el RTU |
| Quizá deje los cerdos | No se programa más de cerdos por esta finca. Si aún las tiene el día de inicio, las 3 cerdas entran con ficha; así se anota el parto si llega antes de venderlas |
| Tabaco no sembrado; papaya sin confirmar | Sin ciclo. La hoja de alta usa papaya de ejemplo: aquí se usa maíz |

**Impuesto de la renta del limón**, por Q10,000 más IVA: factura de Q11,200, con Q1,200 de IVA antes de restar créditos. El ISR depende de cómo se clasifique, y **lo decide el contador, con consulta a la SAT**:
- Como renta de capital: Q700. Si el inquilino no la retiene, se paga en los primeros 10 días del mes siguiente.
- Como parte de su giro: según su régimen. En el simplificado, Q500 si lo facturado en el mes no pasa de Q30,000.

**Cómo se anota la renta que cobra**
1. Una vez: contrato «otorgado» en Parcelas, con uso «Cedida a terceros»; concepto de ingreso «Renta de tierra»; cuenta 4.2.08, enlazada a ese concepto en «Ingresos por ventas». **Sin ese enlace, la renta se mezcla con las ventas y nada avisa.**
2. Una vez: producto «Renta de tierra», tipo servicio, con ese concepto.
3. Cada renta: factura en el portal y, el mismo día, **«Venta con factura»**. Ese registro la pone en el Libro de ventas y crea un solo cobro. No se anota también en el Libro. (Leído en el código, sin probar con un servicio: va en la prueba de salida. Si falla, se registra en el Libro y se cobra en Ventas y cobros.)
4. Se marca la cuota en Parcelas: es solo control, no mueve dinero.

**La renta que paga:** contrato «recibido». Con factura, Libro de compras; sin factura, «Gasto» del dinero guardado. Va al costo de la siembra. Si la tierra quedó sin sembrar, a la 5.2.04; si no hay factura, a la 5.2.06, no deducible.

## 1. Orden de pasos
| # | Paso | Quién | Cuándo |
|---|---|---|---|
| 1 | Contar en papel y firmar: maíz, animales, insumos, efectivo, banco, lo que debe y le deben. Sirve de respaldo si su régimen pide inventario al cierre del año | Papá y dueño | 31 de diciembre |
| 2 | Bajar el RTU y el archivo de facturas emitidas de la SAT; hacer las 8 preguntas | Dueño | Primera semana de enero |
| 3 | Conseguir contador | Dueño y papá | Antes del 15 de enero |
| 4 | Definir ISR, factura del limón, rentas anteriores, libros, máscara, método de costeo y precio fijo por clase de animal | Contador | Antes del 25 de enero |
| 5 | Poner por escrito los dos tratos de tierra: plazo, área, precio, **si incluye IVA**, y de quién son los limones. Basta documento privado hasta 3 años y sin más de un año adelantado; pasado eso, escritura | Papá; el dueño ayuda | Enero |
| 6 | Servidor en la nube, copias, módulos, especies (Bovinos y Cerdos) y usuarios | Dueño contrata; soporte instala | Enero |
| 7 | Datos fiscales, localidad con departamento, parcelas, bodega y productos. Planilla: «Agrícola», inscripción en el IGSS tal como esté, y **sin gente** | Papá; soporte acompaña | Última semana de enero |
| 8 | Revisar, firmar e importar cuentas y enlaces | Contador; soporte acompaña | Antes de la primera compra o venta |
| 9 | Prueba de salida con maíz, una renta y una novilla; anular todo lo de prueba | Papá y soporte | Antes del paso 10 |
| 10 | Contar de nuevo y cargar los saldos; partida de Apertura; cerrar la carga | Papá y segunda persona; contador | 1 de febrero |

- **Enero de 2027** se declara como hasta hoy. El contador lo suma aparte al resultado del año.
- **Maíz:** cada quintal en un solo lugar. Lo cortado, a bodega; lo vendido sin cobrar, por cobrar. Si termina antes del inicio, no se abre ciclo.
- **Animales:** novillas y cerdas, una por una y con arete (sirve uno provisional). El castrado, en lote de engorde «Por cabezas». Las cerdas que se van a vender van a la 1.1.29; las de cría, a la 1.2.11.
- **Destete de lechones:** **28 días** de valor inicial, en vez de 21; lo recomendó el experto ganadero, y en traspatio va de 28 a 45. Cada empresa lo cambia. No urge.

## 2. La lista del primer cliente
**Ya no hacen falta para arrancar** (si de verdad nadie trabajó pagado en 2026): vacaciones en curso o adelantadas, aguinaldo de 2026, saldos de prestaciones, embargos, afiliados al IGSS, INTECAP, cuadrilla, sábado corto, vales, semana en paralelo con el cuaderno y planilla de prueba. Vuelven con el primer trabajador. BONI-1 se termina, pero ya no frena a esta finca.
**Salen:** papaya y su corte, tabaco, y convertir una nomenclatura anterior.
**Aparecen:** contador, RTU completo, los dos contratos, factura y cuenta de la renta, dueño de los limones, destino de las cerdas, e IVA incluido o no en el precio del coyote: de Q100 con IVA quedan Q89.29.
**Se corrige la hoja de alta:** paso 9b (cerdas con ficha; solo engorde y lechones por cabezas), ejemplos con maíz y el paso nuevo de rentas.
**Con el primer trabajador:** contrato escrito desde el primer día e inscripción en el IGSS esa misma semana. El familiar que ayuda no se registra mientras sea solo ayuda, sin paga ni horario.

## 3. Qué se programa
**Antes del primer día: ningún programa nuevo.** Se terminan INST-11 e INST-12n (avisos y copia diaria a otro proveedor), que ya estaban en marcha.
**Un archivo, sí (PLANTILLA-FINCA-2):** agregar a la nomenclatura 1.1.29, 1.2.11, 4.1.02, 5.4 a 5.4.05, 4.2.08 y 5.2.06. Sin ellas salen cifras malas. Los enlaces de conceptos nuevos se hacen a mano.
**Condicionado (ISR-RENTA), antes de la primera declaración mensual:** el reporte del ISR simplificado suma todo lo facturado y no aparta la renta de capital; esa renta pagaría dos veces. Se hace **solo si** está en el simplificado y el contador la clasifica como capital. Será una marca por concepto, apagada de fábrica. Mientras tanto, el contador la resta a mano y la hoja de alta lo advierte.
**Solo se anota:** ofrecer la plantilla de cuentas desde la pantalla (antes del segundo cliente); el texto que promete guardar una cerda por su nombre, sin arete; «Verraco» como única opción para un macho con ficha; «documentada» en las cuotas de renta; «recibo» como papel de contrato; destete a 28 días.
**Del primer mes:** probar el archivo real de la SAT (LV-4-REAL), en cuanto se tenga.

| Paso programado | Estado |
|---|---|
| PLANTILLA-FINCA-2 | **Hecho (2026-12-28).** Ver «PLANTILLA-FINCA-2: cómo quedó» |
| ALTA-CERO (correcciones de QA-13) | **Hecho (2026-12-28).** Ver «ALTA-CERO: cómo quedó» |
| ALTA-ROLES (correcciones de QA-16) | **Hecho (2026-12-28).** Ver «ALTA-ROLES: cómo quedó» |
| ALTA-2 (pendientes de ALTA-CERO) | **Hecho (2026-12-28).** Ver «ALTA-2: cómo quedó» |
| DETALLES-18 (correcciones de QA-18) | **Hecho (2026-12-28).** Ver «DETALLES-18: cómo quedó» |

**PLANTILLA-FINCA-2: cómo quedó**
- Los Excel de `docs/plantillas/` son la «Propuesta 2»: 136 cuentas (11 nuevas). No cambió ninguna cuenta ni código anterior y los enlaces son los mismos: ninguno de los nuevos cabe, porque su concepto lo crea cada empresa. La hoja de firma de cada Excel y la hoja de alta dicen cuáles se hacen a mano.
- La renta de tierra cobrada con un servicio funciona sin cambiar código (`renta-de-tierra-cobrada.api.prueba.ts`): un cobro, una línea en el Libro de ventas y 4.2.08 con el IVA aparte.
- Decisiones: 4.2.08 es «Otros ingresos» con tratamiento «No aplica» (lo decide el contador); 5.2.06 es «Costo de producción», no deducible; la hoja de alta quedó en dos (empieza de cero, y con gente). El texto de la cerda dice que el arete o la muesca es obligatorio.
- Pendientes: el «Gasto» del dinero guardado no se puede asignar a una siembra, así que la renta sin factura no llega sola al costo de la siembra; ISR-RENTA, si el contador confirma simplificado y renta de capital; ofrecer la plantilla desde la pantalla; el destete ya viene en 28 días de fábrica (corregido en ALTA-CERO); ver en pantalla la «Venta con factura» de un servicio.

**ALTA-CERO: cómo quedó**
- «Conceptos de caja» sale en el menú sin «Caja con turnos». La hoja «empieza de cero» se reescribió: orden, qué se crea antes, quién hace cada paso y, con IVA general, maíz y animales por «Venta con factura».
- Arreglos con su prueba: el mensaje del traslape nombra la salida; «uso en esa fecha»; selectores de contraparte y de banco vacíos que dicen qué crear; una venta solo de servicios no habla de bodega y ofrece «Rebajar servicios» en vez de «Devolver mercadería» (es la única vía de su nota de crédito); no se preelige el lote de engorde para los lechones; dos diagnósticos del mismo día se ordenan por cuándo se anotaron y la fecha sale con formato; al anular una venta de ganado se avisa que hay que desligar antes.
- Recorrido en el navegador (empresa nueva, pasos 1 a 14, inicio 1-dic-2026): tres ventas con factura (Q130, Q11,200 y Q4,500) dan en el Libro Q15,830.00 e IVA Q1,696.07; la renta cae en 4.2.08; anuladas, el Libro y las cuentas vuelven a cero, la bodega a 40 qq (Q4,800) y «Hechos sin partida» queda vacío. La carga cierra con la puente en Q0.00 y el motivo «No hay libros anteriores».
- Decisiones: la prueba de salida usa una novilla real (al anular vuelve al hato) y anula con «Se escribió mal» para liberar el número; la partida de apertura del contador no repite banco, bodega, siembra ni efectivo.
- Pendientes: opción «no llevaba libros» al cerrar la carga; selector para ligar la factura (hoy se escribe la autorización); grupos plegables en «Enlaces contables»; avisos de Planilla sin gente al cerrar; no se probaron los roles Oficina y Contador; 4.2.08 y el ISR de la renta los confirma el contador.

**ALTA-ROLES: cómo quedó**
Corrige `QA-16.md` según el dictamen del contador y esta respuesta.

> **Respuesta del representante del usuario (2026-12-28), QA-16.** «Venta con factura» no recibe transferencia ni depósito: con Bancos ofrece solo efectivo y dice a tiempo que se registre al crédito y se cobre en «Cobrar»; hacerlo en un paso queda para después de la demo. El concepto de gasto nuevo obliga a elegir «Bien» o «Servicio», y la renta pagada es servicio. «Gasto por concepto» rechaza cuentas de ingresos y avisa en pasivo, capital y efectivo. Oficina suma tres permisos para crear insumos (106; con animales, 113), sin editarlos. No aplica abono: sin caporal lo hace la dueña, porque quien compra, recibe y paga no da la salida; se le puede dar si la dueña no entrará. La autorización sobre el tope no cambia (VU-P2 y COBRO-SOLO): Oficina puede autorizar a la dueña, y si nadie más puede cobrar, ella se autoriza sola y queda marcado; la hoja lo explica. «Depositar efectivo» empieza vacío, Cuadraturas dice «deudor» o «acreedor», y la hoja explica la «Venta de campo» y los cuatro pasos para pagar. Sin migración. El dueño puede revertirlo.

- **Hecho:** D1 (también en el mostrador y al entregar un pedido, que reciben el mismo rechazo; «Cobrar ahora» abre «Cobrar» con el cliente y el documento marcado), D2, D3 (servidor, pantalla y Excel), C1 a C4 y la hoja de alta. Cada arreglo con su prueba. Sin migraciones ni permisos nuevos.
- **Decisiones de programación:** volver a guardar o importar la misma cuenta de un enlace anterior a ingresos no se rechaza (cambiarla por otro ingreso, sí); el aviso de efectivo, pasivo y capital lo manda el servidor y sale en la fila y en el ensayo del Excel; en los enlaces, las filas dicen «Gasto: …» e «Ingreso: …».
- **Pendientes:** marcar «por corregir» los enlaces ya guardados a ingresos; avisar al enlazar en el gasto una cuenta que lleva auxiliar; registrar venta y depósito en un paso (después de la demo); Cuadraturas no tiene Excel, así que no hay nota que agregarle; confirmar el artículo del Reglamento del IVA (5-2013) antes de citarlo en pantalla; recorrer en el navegador, a 390 px, la venta al crédito con «Cobrar ahora» y el depósito.

**ALTA-2: cómo quedó**
- Cerrar la carga inicial: el interruptor «Esta empresa no llevaba libros antes» sale cuando falta el saldo de los libros anteriores de una cuenta de banco (con Bancos apagado no sale). Quita solo ese faltante. Queda en la revisión guardada como aviso, y en la auditoría (`revision.sinLibrosAnteriores`). Mismo permiso de cerrar.
- Decisión: si en una cuenta sí se escribió un saldo de libros anteriores y no cuadra, la diferencia se sigue pidiendo explicar, aunque se declare que no llevaba libros.
- Ligar una venta del hato: se elige de una lista (las del comprador primero y las de otros desde 60 días antes de la venta, hasta 30), sin anuladas ni ligadas a otra venta. Escribirla sigue sirviendo. Los montos solo llegan a quien tiene el «ver» de ese módulo (`libro-de-ventas.documentos.ver` o `cuentas-por-cobrar.ventas.ver`); número, fecha y comprador se ven con `ganaderia.ventas.ligar`. En Ventas y cobros la lista respeta las cajas de cada quien.
- Restos arreglados: corregir el registro del día conserva la finca; el reintento compara la categoría; las muertes ya anuladas no se muestran en el registro; «En retiro» por carne o leche ya no trae lotes con retiro solo de huevos; el Excel de lotes ofrece «postura» a quien maneja aves; no se anula la entrada ni la compra de aves que tienen huevos anotados; el resumen de la aplicación suma los días de huevos y el error de número ya no dice «o déjelo vacío»; el aviso al anular compra o venta de lotes habla de cabezas; en el Excel de animales, una fila que falla ya no hace fallar las siguientes con «La raza no existe».
- Restos que se dejan: corregir una aplicación con retiro de huevos solo con `sanidad.eliminar` (es reparto de permisos, va en H6); el reintento no compara la causa (está en las bajas y no en el libro: compararla pide leerlas; hoy no hay pantalla que use el registro del día); el aviso «más huevos que ponedoras» (es función nueva); las pruebas de mes cerrado, traslado completo y huevos en retiro (no son errores); la base de la mortalidad y las muertes de un día pasado contra cabezas exactas (piden diseño); las dos `CATEGORIAS_DE_CRIA` (no causan error); anular un traslado de aves con huevos anotados en la finca de destino no los revisa.
- Corregido en la revisión: una «Venta con factura» también está en el Libro de ventas, y se podía ligar a dos ventas del hato, una por cada lado. Ahora la venta guarda la factura que respalda su documento (`factura_del_documento_id`), única entre las vigentes: las listas no la ofrecen, ligarla por el otro lado se rechaza y dos ligas a la vez no entran. Las ligadas antes desde Ventas y cobros no traen la factura (no hay empresas en producción): se vuelven a ligar.
- Para la hoja «empieza de cero» (la edita otra rama): en el paso de cerrar la carga, «Active *Esta empresa no llevaba libros antes*; no escriba saldo de libros anteriores ni un motivo para eso». Y al ligar la venta del animal: «En la venta de ganado, *Ligar el documento*, elija la factura en la lista».

## 4. Preguntas para el papá
1. ¿Me presta su RTU y sus últimas declaraciones? ¿Quién le lleva las cuentas ante la SAT?
2. El limón: ¿cuánto le pagan, cada cuánto y hasta cuándo? ¿Le ha dado factura al que alquila? ¿Ya le pagó algo de 2027? ¿Quién sembró los palos?
3. La tierra que usted alquila: ¿cuánto paga, hasta cuándo y qué tiene sembrado ahí? ¿El dueño le puede dar factura?
4. Del maíz: ¿cuánto cortó, cuánto vendió, cuánto tiene guardado y cuánto falta? ¿Más o menos cuánto gastó?
5. ¿Tiene otra siembra en pie, como papaya? ¿Le quedó tabaco, abono o alguna deuda de esa siembra?
6. ¿Va a vender las cerdas o espera que paran, y para cuándo? Las novillas: ¿qué edad tienen, son para cría o para vender, y con qué papel las compró?
7. ¿Alguien le trabajó por día este año, aunque fuera poco? ¿Le pagó? ¿Piensa contratar a alguien?
8. ¿A quién le vende y el precio ya lleva el IVA? ¿Qué debe, qué le deben y en qué banco maneja el dinero?

## 5. Lo que escala al dueño
1. **Contador (gasto y firma).** Recomiendo conseguirlo ya: sin él nadie firma cuentas, enlaces ni saldos.
2. **Rentas del limón cobradas sin factura (riesgo con la SAT).** Recomiendo facturar desde la próxima renta y que el contador regularice las anteriores antes de que la SAT lo pida.
3. **Servidor en la nube y lugar de la copia externa (gasto).** Ya eligió la nube; falta contratarla.

## Texto para pegar
> **Respuesta del representante del usuario (2026-12-28): la primera finca empieza de cero.** Inicio el 1 de febrero de 2027, con conteo en papel el 31 de diciembre; si falta contador o RTU, el 1 de marzo. Planilla queda configurada y sin gente. La renta del limonar se factura y se registra una sola vez en «Venta con factura», con concepto y cuenta propios; el limonar no es siembra de la finca. Tabaco y papaya salen del alta. Las cerdas entran con ficha y no se programa más de cerdos por esta finca. Antes del primer día no hay programas nuevos, solo ampliar el Excel de cuentas. ISR-RENTA se hace antes de la primera declaración mensual, solo si el contador confirma simplificado y renta de capital. El destete de cerdos pasa a 28 días como valor inicial, configurable. Principios: no dar cifras malas, no anotar dos veces, y no frenar por lo que tiene salida manual. Se escalan el contador, las rentas sin factura y el servidor. El dueño puede cambiarlo.

## Crítica

**CONTADOR, revisión cruzada (28-12-2026). Veredicto: los tres informes son correctos con ajustes.** Marcas: [L] ley, leída en transcripción privada; [C] código leído, sin ejecutarlo; [O] opinión mía; [S] supuesto. Rutas del código desde `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`.

**A. El limonar que da en alquiler (lo que más cambia)**
1. **El recibo solo no basta.** Arrendar inmuebles causa IVA ([IVA 3, num. 4](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/)) [L]. Como ya tiene NIT y factura en el portal, debe dar **factura** por cada renta. El IVA se causaría al terminar cada período, sobre la renta cobrada (IVA 4, visto solo en un buscador: cotejar).
2. **«Régimen general» no alcanza para calcular.** Es el nombre del IVA. En ISR hay dos opciones: simplificado (5 % y 7 % sobre lo facturado) o sobre utilidades (25 %). Lo dice el RTU.
3. **ISR de la renta.** Por el texto de la ley es renta de capital, salvo que su giro habitual sea «comerciar con dichos bienes» ([LAT 84](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-83)): 10 % sobre el 70 %, o sea 7 % [L]. Si el inquilino no retiene, **él paga en los primeros 10 días del mes siguiente** ([LAT 95](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-95)); faltaba en el informe. El «criterio de la SAT» sobre el giro en el RTU no lo encontré: una [nota de prensa](https://www.prensalibre.com/economia/quince-preguntas-y-respuestas-sobre-las-obligaciones-tributarias-de-los-arrendadores-via-airbnb/) manda la renta habitual al régimen de la persona. **Lo decide su contador, con consulta a la SAT.**
4. **El ejemplo del informe (Q500 de pequeño contribuyente) ya no es el caso probable.** Con IVA general:

| Renta | Factura | IVA (antes de restar créditos) | ISR de capital, 7 % | Si va al simplificado, 5 %* |
|---|---|---|---|---|
| Q10,000 más IVA | Q11,200.00 | Q1,200.00 | Q700.00 | Q500.00 |
| Q10,000 con IVA incluido | Q10,000.00 | Q1,071.43 | Q625.00 | Q446.43 |

*Si todo lo facturado del mes no pasa de Q30,000. El contrato debe decir si el precio **incluye IVA**. Lo cobrado antes sin factura: que el contador lo regularice antes de que la SAT lo pida.

**B. Cómo anotar ese ingreso en Arrancar**
5. **Pasos:** (a) Parcelas: contrato «otorgado», uso «Cedida a terceros». (b) Concepto de ingreso nuevo «Renta de tierra», tipo servicio: no viene de fábrica [C]. (c) Cuenta 4.2.08 «Renta de tierra cobrada», enlazada a ese concepto en «Ingresos por ventas». (d) Emitir la factura en el portal y registrarla una vez en el **Libro de ventas**, con el inquilino como cliente. (e) Cobrarla en Ventas y cobros. (f) Marcar la cuota en Parcelas, que no mueve dinero.
   - **Partida** (Q10,000 más IVA): Clientes Q11,200 contra Renta Q10,000 e IVA débito Q1,200. Al cobrar: Caja o Banco contra Clientes.
6. **Hueco del enlace.** La plantilla solo enlaza «Ingresos por ventas» a 4.1.01 (`contabilidad/sugeridos/enlaces-principales.ts:34`). Sin el paso (c), la renta quedaría mezclada con las ventas, sin aviso.
7. **Hueco del ISR mensual (ninguno lo vio).** El reporte del simplificado suma **todo lo facturado**, sin apartar rentas de capital (`libro-de-ventas/dominio/isr-mensual/clasificacion-del-isr.ts:98-107`). Si la renta va por capital, pagaría dos veces: 5 o 7 % ahí y 7 % aparte. Mientras tanto, el contador la resta a mano. Hace falta marcar conceptos como «renta de capital».
8. **No usar el tipo «Recibo» del Libro de ventas:** no hace partida sola (`contabilidad/dominio/hechos/reglas/ventas-del-libro.ts:38,57`) ni sustituye la factura. El hallazgo 3 de Sistema acierta en el efecto, pero la salida es **facturar**, no la partida a mano.
9. **El limonar no es siembra suya:** no abrir ciclo ni esperar cosecha. Si él lo plantó, los árboles entran al balance como plantación, a su costo; si los puso el inquilino, no. **Preguntarlo**, y qué pasa con los árboles al terminar.

**C. La tierra ajena que él alquila**
10. **Error del informe Contador:** dice que la falta de factura no cambia el impuesto en pequeño, Primario o Pecuario. Falta el **simplificado**, que tampoco resta gastos. Sin factura, en IVA general pierde el crédito (Q1,200 en una renta de Q10,000 más IVA); **solo sobre utilidades** pierde además la deducción, hasta Q2,500 de ISR.
11. **Factura especial: no cerrar el tema.** El [art. 52](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-52-de-la-facturacion-por-cuenta-del-vendedor/) dice que quien compra a una persona que no factura «**deberá**» emitirla; solo la limita entre contribuyentes y en operaciones habituales entre personas individuales. Primero pedir factura al dueño; si no la da, consultar a la SAT.
12. **Si él lleva contabilidad completa,** retiene el ISR de la renta que paga (LAT 86 y 94). La cuenta 2.1.11 no quedaría «en cero», y el consejo de no llevar libros completos solo vale fuera del régimen sobre utilidades.
13. **La cuenta 5.2.06 propuesta repite la 5.2.04** «Costo de tierra sin sembrar», que ya existe como deducible. La renta sin sembrar va a 5.2.04. Crear 5.2.06 solo para «Renta de tierra **sin factura**», no deducible. Importa ya: este año no sembró tabaco.

**D. Siembras y animales**
14. **Tabaco:** no crear ciclo hasta que siembre. Preguntar si queda hoja, insumos o deudas de la siembra pasada. **Papaya:** no está confirmada; quitarla del alta (la hoja la usa de ejemplo en los pasos 6 a 11), salvo que él diga que tiene.
15. **Cerdas, si ya no quiere seguir:** contarlas igual el día de inicio. [O] Si las va a vender, van a 1.1.29 (para la venta) y no a 1.2.11 (cría): decidirlo antes del balance. Si paren antes de venderse, necesitan ficha para anotar la camada; esperar su respuesta antes de montar lotes. Los lechones que nazcan antes del inicio entran en el conteo. Días de destete: los da `experto-ganadero`.
16. **Inventarios, precisión:** el [LAT 42](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-42) pide **un** inventario al 31 de diciembre y **reportar** en enero y julio las existencias del 31 de diciembre y el 30 de junio [L].

**E. Contradicciones y huecos entre informes**
17. **Contrato de tierra.** Contador: «no hace falta abogado»; Abogado: por escrito si pasa de Q300. No chocan: basta un documento privado hasta 3 años. Para él hay **dos contratos**, uno por lado.
18. **Venta con factura, con IVA general:** el maíz y los animales llevan 12 % [S: no hallé exención]. Hay que preguntar si el precio del coyote ya lo incluye; de Q100 con IVA quedan Q89.29. Ninguno lo advirtió.
19. **La fecha de inicio (1-ene o 1-feb) depende de tener RTU, conteo y contador.** Hoy no hay contador conocido, y sin él nadie firma cuentas, enlaces ni saldos. **Es el bloqueo real.**

**F. Preguntas al papá, en orden:** (1) RTU: IVA, ISR y si dice arrendamiento. (2) ¿Quién será su contador? (3) Limón: renta, plazo, si ha facturado, quién plantó los árboles, si el inquilino es empresa y si pagó algo de 2027. (4) Tierra ajena: ¿el dueño tiene NIT y da factura, cuánto cobra y qué hay sembrado? (5) ¿Vende las cerdas o espera el parto, y cuándo? (6) ¿Le queda tabaco o deudas?

**Sin cotejar en texto oficial:** todos los artículos (los PDF no se dejaron leer), el momento del IVA en arrendamientos (IVA 4 y 34) y si la renta habitual de un agricultor va por capital o por su régimen.

## Contador

# Contador: la primera finca empieza de cero (28-12-2026)

**Veredicto: correcto con ajustes.** La plantilla sirve de base, pero no tal cual: le faltan el ganado (9 cuentas ya dictaminadas) y la renta de tierra (2). Lo que más cambia todo es el régimen en la SAT, que no se sabe.
Marcas: **[L]** ley, **[P]** práctica, **[O]** opinión mía, **[C]** leído en el repositorio, **[S]** supuesto. Las leyes las leí en transcripciones privadas; los PDF oficiales no se dejaron leer. El contador de la finca coteja los artículos y firma. No corrí nada.

## 1. Nomenclatura
Usar `docs/plantillas/contabilidad-nomenclatura-finca.xlsx` (125 cuentas) y `contabilidad-enlaces-finca.xlsx`. Que no tenga nomenclatura propia es ventaja: no hay nada que convertir. [C]

| Tema | ¿Sirve? | Qué hacer |
|---|---|---|
| Siembras en proceso (1.1.07), cosecha en bodega (1.1.06), insumos (1.1.05) | Sí | Maíz, silo y tabaco caben ahí |
| Plantaciones (1.2.06 y 1.2.08) | Solo si tiene papaya u otra de varios años | El contador decide si la papaya va en 1.2.08 o en 1.1.07 |
| **Novillas, cerdas y cerdo** | **No: falta** | Agregar 1.1.29, 1.2.11, 4.1.02 y 5.4 a 5.4.05 (`planes-2026-12-26/finca-ganado/contador.md` §2), con sus enlaces, **antes de la primera compra o venta** |
| **Renta de tierra** | **No: falta** | [O] 4.2.08 «Renta de tierra cobrada» y 5.2.06 «Renta de tierra sin sembrar o sin factura». La renta de tierra sembrada va al costo de la siembra |
| Planilla (2.1.03 a 2.1.10, 5.1.03 y otras) | Sobra hoy | Dejarlas en cero: borrarlas puede dejar enlaces sin cuenta. Si Planilla no se enciende, borrar sus filas del Excel de enlaces |
| IVA (1.1.23, 2.1.13 a 2.1.15) | Solo en régimen general | En pequeño contribuyente se usan 2.1.16 y 5.1.17 |
| Retenciones que le hagan (1.1.04 y 1.1.22) y que él haga (2.1.11) | Sí | En cero si no hay |
| Capital (3.1.01), aportes (3.1.02), retiros (3.1.04), puente (3.1.06) | Sí, si es persona individual | Lo que saque para la casa va a retiros, nunca a gasto |

## 2. Balance inicial
Todo se cuenta **el mismo día**, que es la fecha de inicio (día 1 de un mes). [O] Lo mejor es el 1 de enero de 2027, porque coincide con el año fiscal. Si no están listos los datos, el 1 de febrero, sin inventar. **Capital = lo que tiene − lo que debe.**

| Qué | Cómo se valúa | Respaldo |
|---|---|---|
| Tierra propia | Lo que costó, no lo que hoy pedirían | Escritura, inscripción o derechos posesorios; recibo del IUSI |
| Casa, bodega, equipo, vehículo | Costo menos desgaste; solo lo de la finca | Factura, tarjeta de circulación o lista firmada |
| Siembras en pie | Lo gastado que corresponde a lo que falta cosechar | Facturas, recibos, cuaderno |
| Cosecha y abono en bodega | Costo por unidad; si no se sabe, estimación firmada, nunca mayor que lo que vale venderlo | Conteo y pesaje de dos personas |
| Animales | Cabezas por precio fijo de su clase | Hoja de conteo; carta de venta y fierro de las novillas |
| Efectivo y banco | Conteo; estado de cuenta al corte | Hoja firmada; estado del banco |
| Le deben / debe | Saldo por persona | Factura, pagaré, estado del préstamo |
| Rentas pagadas o cobradas por adelantado | Los meses que faltan | Recibo y contrato |

- La hoja la firman el papá y el contador. Lo que no tenga papel se marca **«estimado, sin documento»**. [P]
- No inflar valores: sin documento, ese costo no se puede restar del impuesto (LAT 22 y 23) [L]. Tierra arrendada o animales ajenos no entran.

## 3. SAT, libros y desde qué monto

| Régimen | Paga | Libros |
|---|---|---|
| **Pequeño contribuyente** | 5 % de lo facturado, cada mes, sin restar gastos. Tope 2027: **Q540,307.50** (125 salarios mínimos; fuente privada, cotejar con la SAT) [1] | Libro de compras y ventas habilitado [L, IVA 49] |
| **Primario** (cosechas) y **Pecuario** (animales), Decreto 31-2024 | 1.5 % de las ventas, pago definitivo. Pide constancia del MAGA y otros papeles [2] | Un libro electrónico **por cada régimen** |
| **IVA general + ISR simplificado** | IVA 12 % menos crédito; ISR 5 % hasta Q30,000 al mes y 7 % sobre lo demás [L, LAT 44] | Libros de IVA; los contables los confirma el contador |
| **IVA general + ISR sobre utilidades** | IVA y 25 % de la utilidad | Contabilidad completa «cuando corresponda» e inventarios al 30 de junio y 31 de diciembre [L, LAT 42] |

- **Alerta:** una guía privada dice que el 1.5 % exige vender a supermercados, mercados, centros de acopio o restaurantes. **Vender a coyotes puede no calificar** [3]. Consultarlo con la SAT antes de cambiarse.
- **Trámites:** bajar el RTU; revisar que diga la actividad agrícola, la pecuaria y, si da tierra, el arrendamiento; habilitar el libro; ver declaraciones pendientes. El pequeño contribuyente declara cada mes, **aunque no venda**. [1]
- **Monto:** los **Q25,000 de activo** (C. Com. 368) son para **comerciantes** [4]. Quien cultiva y cría en su propia empresa **no es comerciante** (C. Com. 9) [5]. Si compra a otros para revender, sí puede serlo. No encontré un monto propio para agricultores.

## 4. Tierra arrendada solo con recibo
**No hace falta abogado para que el trato valga [P]. El problema es la factura:** el recibo prueba el pago, pero no la sustituye. Arrendar inmuebles paga IVA (Ley del IVA 3, num. 4) [L][6]; no encontré exención para tierra agrícola.

| | **Él toma tierra ajena** | **Él da la suya** |
|---|---|---|
| Factura | La debe dar el dueño de la tierra | **La debe dar él:** ya tiene NIT y factura en el portal |
| ISR | Sin factura **no se deduce** (LAT 22 y 23). En pequeño contribuyente, Primario o Pecuario eso no cambia el impuesto | Con el arriendo en su giro del RTU, paga en su régimen (criterio de la SAT, visto en prensa y buscador). Si no, renta de capital: 10 % sobre el 70 %, o sea **7 %** (LAT 84, 88 y 92) |
| Ejemplo, renta de Q10,000 | Costo de la siembra: Q10,000 | Pequeño: Q500. Renta de capital: Q700 de ISR, más el IVA que toque |
| Factura especial | **No la recomiendo.** El art. 52 habla de bienes y servicios, no nombra el arriendo, y la prohíbe entre contribuyentes y en operaciones habituales entre personas individuales, salvo constancia de que se negó a facturar [7] | No aplica: él factura |
| Retener | Solo si lleva contabilidad completa (LAT 86 y 94) | Le retienen si el inquilino la lleva |
| En Arrancar | Parcelas: contrato «recibido». Pago: una sola vez, en el Libro de compras (con factura) o como «Gasto» del dinero guardado (sin factura), y asignarlo a la siembra | Parcelas: contrato «otorgado». Cobro: la factura, en el Libro de ventas con concepto «Renta de tierra» |

- **Rentas ya cobradas sin factura:** su contador ve si se rectifica. Según prensa, FEL no permite facturas retroactivas de años pasados.
- [O] Un contrato privado de una hoja: tierra, área, plazo, precio y firmas. Con **más de 3 años**, o más de un año pagado por adelantado, sí pide escritura e inscripción (Código Civil 1125 y 1576, según dictamen previo) [C].
- Si paga con quintales, se anota como renta en especie; no es «gratis».

## 5. El maíz y los animales al arrancar

**Maíz: cada quintal en un solo lugar.** Se separa el día de inicio:

| Dónde está | Cómo entra |
|---|---|
| Ya vendido y cobrado | No entra; el dinero ya está en caja o banco |
| Vendido y sin cobrar | Saldo por cobrar |
| Cortado y en bodega | Existencia inicial, al costo |
| Aún en la milpa | Ciclo con «Producción esperada» = **solo lo que falta** y «Ya gastado» = **solo su parte** (la pantalla ya lo advierte [C]) |

Ejemplo: gastó Q20,000 para 200 quintales (Q100 cada uno); vendió 50, tiene 100 en bodega y faltan 50. Bodega **Q10,000**, milpa **Q5,000**. Si termina antes del inicio, no se crea el ciclo: solo bodega. El maíz para los animales sale por Suministros como «Alimento de animales».

**Animales, a precio fijo por clase [O].** Lo admite la ley para lo pecuario (LAT 41) y no se cambia sin permiso de la SAT [L]:
- **9 novillas:** 1.1.29; pasan a 1.2.11 al parir. Si son todas para cría, el contador puede ponerlas en 1.2.11 desde el inicio: decidirlo una vez.
- **3 cerdas de cría:** 1.2.11. La preñez no suma valor. Lechones: Q0 hasta el destete. **Cerdo castrado:** 1.1.29, lote de engorde.
- El precio sale de la compra con papel o de dos precios de la zona, anotados y firmados. **No doy cifras: faltan edad y peso.**

## 6. Facturas del portal, sin duplicar
1. Se emite en el portal.
2. **El mismo día**, en Arrancar: «Venta con factura», con serie, número y autorización. Ese registro saca de bodega, va al Libro y crea **un** cobro. [C]
3. **No** hacer también «Venta de campo». Si ya se hizo, anularla primero.
4. Cada mes, subir el archivo de la SAT a «DTE emitidos». Si la autorización ya está en el libro, la reconoce y **no duplica**; luego, revisar el cuadre. **Registrar desde esa bandeja solo lo que no es de bodega (la renta):** desde ahí no se descarga la cosecha.
5. Animales: además, la venta en Ganadería quita las cabezas; no crea otro cobro.
6. Facturas anteriores al inicio: solo el saldo pendiente. Factura especial hecha por el comprador: directo al Libro.

**Riesgo:** el lector del archivo de la SAT no se ha probado con uno real (LV-4-REAL). Pedirle uno al papá ya.

## 7. ¿Contabilidad completa?
- **Obligado:** con lo que se sabe, probablemente **no** si es pequeño contribuyente, Primario o Pecuario y solo vende lo suyo [O]. Hay duda si revende. Sobre utilidades, tratarlo como obligado hasta que su contador diga otra cosa.
- **Conviene:** **sí** llevarla en Arrancar **como control interno**, para saber si gana. **No** declararla ni habilitar libros completos ante la SAT sin necesidad: quien lleva contabilidad completa **queda obligado a retener** (LAT 86).
- El familiar que ayuda no lleva partida si no se le paga. Si le dan dinero, es retiro del dueño mientras el abogado laboral no diga que es salario; no decido aquí si es trabajador.

## 8. Preguntas al papá
1. ¿Me presta su RTU y sus últimas declaraciones? ¿Está al día?
2. ¿La tierra que se arrienda es suya o ajena? ¿Cuánto, por cuánto tiempo, en dinero o cosecha, y ya se pagó algo de 2027?
3. ¿Cuánto vendió en 2026, y cuánto con factura? ¿Compra a otros para revender?
4. ¿A quién le vende? ¿Alguno le hace la factura o le retiene?
5. Del maíz: ¿cuánto cortó, vendió, tiene guardado y falta, y cuánto gastó? ¿Qué otras siembras tiene en pie?
6. ¿Edad y peso de las novillas y los cerdos? ¿Son para cría o venta, hay preñadas, los compró con papel, son todos suyos?
7. ¿Qué debe, qué le deben y qué cuentas de banco usa? ¿Son solo de la finca?
8. ¿Qué papel tiene de la tierra, casa y equipo? ¿Quién es su contador?

**Lo urgente:** 1, 2 y 5, antes de poner la fecha de inicio. **Sin cotejar:** textos oficiales, tope de 2027, compradores del 1.5 %, si caben juntos Primario, Pecuario y la renta, y el criterio de la SAT sobre arriendos.
**Fuentes:** [1] [Tope 2027](https://vescco.tax/blog/pequeno-contribuyente-2027-en-guatemala-nuevo-limite-de-q540307-50/) · [2] [Consortium, AG 54-2026](https://consortiumlegal.com/2026/04/24/reglamento-ley-sector-agropecuario-guatemala-2026/) · [3] [Guía 31-2024](https://vescco.tax/blog/regimen-primario-y-pecuario-guatemala-guia-definitiva-del-decreto-31-2024-y-reglamento-54-2026/) · [4] [C. Com. 368](https://www.notarioguatemala.com/leyes/codigo-de-comercio/articulo-368/) · [5] [C. Com. 9](https://www.jurista.com.gt/laws/codigo-comercio/articulo-9) · [6] [IVA 3](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/) · [7] [IVA 52](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-52-de-la-facturacion-por-cuenta-del-vendedor/) · LAT [22](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-22), [23](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-23), [41](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-41), [42](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-42), [44](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-44), [83 y 84](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-83), [86](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-86), [88](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-88), [92](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-92), [94](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-94) · [Prensa Libre, arriendos y facturas](https://www.prensalibre.com/economia/quince-preguntas-y-respuestas-sobre-las-obligaciones-tributarias-de-los-arrendadores-via-airbnb/) · Repositorio, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/`: `lista-primer-cliente-finca.md` (la hoja de alta), `libro-de-ventas.md`, `dictamen-parcelas-2026-11-18.md`, `diseno-ventas-y-caja.md` (VCJ-9)

## Abogado laboral

**DICTAMEN LABORAL: primera finca sin empleados (28-12-2026). Veredicto sobre la hoja de alta: correcta con ajustes.**
«Sin empleados» simplifica el arranque solo si nadie le trabaja hoy por día. Si alguien lo hace y él le paga, ya es patrono. CT = Código de Trabajo; CC = Código Civil. Leí los artículos en resúmenes de Jurista (CT, versión 2018), no en el Diario Oficial. No hay dictamen sobre su caso hasta que conteste las preguntas del final.

**1. Qué hacer, en orden**

| # | Paso | Plazo | Regla y fuente | Certeza |
|---|---|---|---|---|
| 1 | Anotar quién le trabaja hoy y desde cuándo, aunque sea por día | Ya | La relación nace al empezar el trabajo, sin papel: CT [18](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-18) y [19](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-19) | Alta |
| 2 | Pedir DPI y fecha de nacimiento; no contratar menores de 18 | Antes del primer día | Punto 2 | Alta |
| 3 | Fijar pago, horario, día de descanso y quién cubre a los animales el domingo | Antes del primer día | Descanso semanal pagado, CT [126](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-126) | Alta |
| 4 | Contrato. En campo y ganado puede ser verbal, pero con **constancia** de fecha de inicio y salario; en cada pago, los días o tareas hechos | El día que empieza | CT [27](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-27) | Alta |
| 5 | Mejor **por escrito**, en tres copias. Si no lo muestra cuando se lo piden, se presume cierto lo que diga el trabajador | Copia al Ministerio en **15 días** desde que se firma o cambia; se registra en línea (RECIT) | CT [28](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-28) y [30](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-30). Unas guías dicen «hábiles»; cuente corridos | Alta; el cómputo, media |
| 6 | Inscribirse como patrono en el **IGSS, desde 1 trabajador** (ya no 3) | **30 días hábiles** desde que nace la obligación. Tarde: Q500, inscripción de oficio y cuotas atrasadas | Acuerdos 1529 y Gubernativo 9-2023, por [AGEXPORT](https://agexporthoy.export.com.gt/wp-content/uploads/2023/01/COMUNICADO-NUEVO-REGLAMENTO-REGISTRO-PATRONOS-IGSS.pdf) y [EY](https://www.ey.com/es_ce/technical/tax/tax-alerts/guatemala-nuevo-reglamento-de-inscripcion-a-la-seguridad-socia) | Media-alta |
| 7 | Afiliar a cada trabajador, también al temporal. Cuotas: 4.83 % de él y 10.67 % del patrono | Al contratarlo; no hallé el plazo exacto | Tasas: documentos del proyecto. Afiliar al temporal: mi lectura | Media |
| 8 | **IRTRA:** la agricultura y la ganadería no estarían afectas. **INTECAP:** en el agro, exento con menos de 10 permanentes (más de un año seguido) | Preguntarlo al inscribirse | `diseno-planilla.md` §3.4: Decreto 17-72, art. 28, leído por el contador; lo del IRTRA sale de un boletín | IRTRA media; INTECAP media-alta |
| 9 | Planilla con modelo del IGSS de 3 a 9 permanentes; **libro de salarios autorizado con 10 o más** | Al llegar a ese número | CT [102](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-102). Con 1 o 2, guarde igual los recibos firmados | Alta |
| 10 | Reglamento interior: solo con **10 o más** permanentes | Al llegar a 10 | CT [58](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-58) | Alta |
| 11 | Informe anual de salarios y trabajadores al Ministerio | Enero y febrero de cada año: por 2027, a más tardar en febrero de 2028. Si tuvo gente en 2026, ya le toca en 2027 | CT [61 a](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-61) | Alta |

**2. Reglas de pago y trabajo en 2027**

| Tema | Regla |
|---|---|
| Salario mínimo agrícola | [Acuerdo 244-2026](https://agn.gt/asi-quedan-los-montos-del-salario-minimo-para-2027-en-guatemala), desde el 1 de enero. **Departamento de Guatemala:** Q132.12 al día, Q4,018.67 al mes. **Los otros 21:** Q126.36 y Q3,843.44. Más Q250 al mes de bonificación. Los montos diarios salen de `diseno-planilla.md`; falta cotejar todo con el Diario Oficial. No sé en qué departamento está la finca |
| Lunes a sábado | Correcto: 8 horas al día y 48 a la semana en el campo, CT [116](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-116). El domingo se paga aparte: seis días al mínimo de los 21 departamentos son **Q884.52**, no Q758.16. Lo demás es hora extra |
| Menores | Menos de 14: prohibido. De 14 a 17: sin noche ni horas extra, CT [148](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-148); trabajo peligroso, [desde los 18](https://dol.gov/sites/dolgov/files/ILAB/child_labor_reports/tda2023/Guatemala-Spanish.pdf). Por tabaco, venenos y maquinaria, mi consejo es **nadie menor de 18**; el sistema tampoco los admite |
| Temporada | Vale por plazo u obra solo si el trabajo es de verdad temporal, por ejemplo una cosecha. Si la causa sigue, pasa a indefinido, CT [26](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-26). **Cuidar animales es indefinido.** El temporal también gana aguinaldo, Bono 14 y vacaciones en proporción |
| Contratista de cuadrilla | Si no pone equipo ni capital propio, el dueño responde junto con él, CT [5](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-5) |
| Multas | De 2 a 18 salarios mínimos mensuales no agrícolas, según la falta, CT [272](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-272) |

**3. ¿El que llega por día y sin planilla cuenta como trabajador?** **Sí**, si hace el trabajo él mismo, bajo órdenes y con paga (alta). Pagarle en efectivo, por tarea o «solo unos días» no lo cambia. Cuenta para el IGSS desde el primero. No es trabajador quien toma una obra por su cuenta, con su equipo y su gente: ese es patrono de los suyos.

**4. Preguntas anteriores (solo si de verdad nadie le trabaja ni le trabajó en 2026)**

| Pregunta | Queda |
|---|---|
| Vacaciones en curso o adelantadas (GOCE-1) | Sin efecto para el arranque; vuelve cuando el primer trabajador vaya a tomar vacaciones |
| Aguinaldo 2026 y su segunda mitad al 31 de enero | Sin efecto. **Si hubo jornaleros en 2026, revive:** se les debe la parte proporcional |
| Saldos iniciales de Planilla y días suspendidos | Sin efecto: quien entra en 2027 empieza en cero. No se cargan |
| Embargos | Sin efecto hoy. Preguntarlo a cada persona al contratarla |
| Bases del IGSS anteriores y cuota mínima | Lo anterior, sin efecto. La cuota mínima se aclara antes de la primera declaración |
| INTECAP, libro de salarios y reglamento por 10 o más | Quedan en espera |

**Ajuste a la hoja:** no invente trabajadores ni marque «inscrita en el IGSS» si no lo está. Deje listos los datos patronales y registre a la gente cuando la haya. Los jornales ya pagados del maíz van en «Anotar lo ya gastado», no en Planilla. Eso no borra lo que se le deba a esa gente.

**5. El familiar que ayuda (con respeto)**
- **Es solo ayuda** si vive en familia, colabora cuando quiere y puede, sin horario, órdenes ni paga (opinión, media). No va en Planilla, y que lo mantengan como familia no es salario.
- **La ley puede verlo como trabajo** si tiene tareas fijas, horario, órdenes y recibe algo a cambio, aunque sea comida o casa (CT 18; opinión, media). No hallé excepción por parentesco.
- **Ninguna condición de la persona le quita derechos:** lo que decide es cómo se da la ayuda, no quién es. Si un día trabaja en serio, se le contrata y se le paga como a cualquiera. Mientras ayude, cuide su seguridad: lejos de venenos, maquinaria y animales bravos.
- No escriba en el sistema datos de su salud. La esposa y los hijos **de un trabajador** que ayudan con permiso del patrono sí son trabajadores, CT [139](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-139).

**6. Arrendamiento de tierra: ¿basta el recibo?** No conviene. El recibo prueba un pago, no el plazo, el área ni de quién es la cosecha.

| Caso | Forma | Fuente |
|---|---|---|
| Vale más de Q300 (casi siempre) | **Por escrito.** Basta un documento privado o un acta ante el alcalde; aconsejo firmas legalizadas por notario | CC [1575](https://www.jurista.com.gt/laws/codigo-civil/articulo-1575) y [1574](https://www.jurista.com.gt/laws/codigo-civil/articulo-1574) |
| **Más de 3 años, o más de un año de renta adelantada** | **Escritura pública** e inscripción en el Registro de la Propiedad. Si son bienes del matrimonio, con consentimiento del cónyuge | CC [1125](https://www.jurista.com.gt/laws/codigo-civil/articulo-1125), [1576](https://www.jurista.com.gt/laws/codigo-civil/articulo-1576) y [1882](https://www.jurista.com.gt/laws/codigo-civil/articulo-1882) |
| Vence y se sigue cobrando sin reclamar la tierra | Se prorroga por **plazo indeterminado** | CC [1887](https://www.jurista.com.gt/laws/codigo-civil/articulo-1887) |

- **Si él toma tierra ajena:** compruebe que quien la da es el dueño o tiene poder. Pacte que podrá sacar la cosecha pendiente. En esa tierra **el patrono es él**, no el dueño ([Consortium](https://consortiumlegal.com/2023/01/20/guatemala-acuerdo-gubernativo-9-2023-reglamento-de-inscripcion-en-el-regimen-de-seguridad-social/), media).
- **Si él da la suya:** escriba que el arrendatario contrata y paga a su gente, para qué es la tierra, mejoras, subarriendo y fecha de entrega. La factura y el impuesto de la renta los ve el contador.
- **Contenido mínimo:** nombres y DPI, finca y medida, plazo, renta y fecha de pago, uso, agua, cosecha pendiente, mejoras y aviso. Lo ya acordado con recibo no se pierde: se pone por escrito ahora.

**7. Preguntas para el papá (las tres primeras, antes de enero)**
1. ¿Quién le ayudó con el maíz este año? ¿Les pagó? ¿Cuántos días, y alguno era menor?
2. ¿Toma tierra ajena, da la suya o las dos? ¿Por cuánto tiempo y cómo se paga?
3. ¿Cuándo piensa contratar al primero, a cuántos y para qué? ¿Quién cuidará los animales?
4. ¿Ya tiene número patronal del IGSS, aunque sea de antes? ¿En qué departamento está cada terreno?
5. ¿Usa contratista? ¿El familiar recibe pago o tiene tareas fijas?

**Recomendación:** empezar con Planilla lista pero sin gente; contratar por escrito y arrancar la inscripción en el IGSS la misma semana del primer trabajador. **Riesgo mayor:** que «no tiene empleados» signifique «paga por día sin papeles».
**Sin confirmar:** textos oficiales de los Acuerdos 1529, 244-2026 y 3-2024 (IRTRA); plazo para afiliar a cada trabajador; lista de trabajos peligrosos (Acuerdo 250-2006); sentencias sobre familiares que ayudan.

## Sistema

ARRANQUE DESDE CERO, PRIMERA FINCA. Solo lectura de código en /home/aparada/proyectos/arrancar/.claude/worktrees/union-c (rama union-c). No ejecuté la app ni pruebas: "funciona" significa "el código lo permite". Sin capturas, sin escribir pruebas.
S = servidor/src/modulos; C = cliente/src/modulos.

LEÍDO, PASO A PASO (¿funciona? / qué exige / mensaje)
| Paso | Fuente | Resultado |
|---|---|---|
| Crear empresa | S/core/cuentas/aplicacion/casos-uso/dar-de-alta-cuenta.ts:75 | Funciona; solo soporte. NIT opcional. Pregunta si el propietario es el dueño. |
| Plantilla de nomenclatura | S/contabilidad/sugeridos/archivos.ts:52; C/contabilidad/paginas/NomenclaturaContable.vue:50,64 | Hay una sola (finca, persona individual), como Excel en docs/plantillas/. No vi que la app la ofrezca ni la descargue. Se importa en Contabilidad, Nomenclatura, con permiso contabilidad.cuentas.importar. Pantalla vacía: «Sin cuentas todavía... Cree la primera cuenta... o importe su nomenclatura desde Excel». Antes: «Primero inicie la contabilidad». |
| Ejercicio y periodos | S/contabilidad/infraestructura/persistencia/repositorio-periodos.drizzle.ts:16 | Funciona; los periodos se crean solos, no hay que abrirlos. |
| Inicio contable | C/contabilidad/componentes/CamposDelInicio.vue | Pide fecha, caso y «Máscara» (propone 9.9.99.99.999). La máscara no la sabe contestar alguien sin contabilidad. |
| Balance inicial vacío o parcial | C/contabilidad/componentes/PanelDeAperturas.vue:67; S/empresas/dominio/hallazgos-de-la-empresa.ts:30 | Vacío funciona: «Ningún módulo tiene saldos a esa fecha». Sin PDF firmado solo avisa (cita C. de Comercio art. 374). |
| Enlaces | S/contabilidad/dominio/errores.ts:166 | Con saldos y sin enlace: «Falta enlazar una cuenta contable al rol «X»... para armar la apertura». Lo resuelve un contador. |
| Planilla sin trabajadores | S/planilla/aplicacion/casos-uso/saldos-iniciales/revision-de-cierre.ts:22 | Funciona; el aviso de saldo inicial es por trabajador, sin trabajadores no sale. |
| Sin saldos de prestaciones | el mismo | Funciona; solo aviso. |
| Sin IGSS patronal | S/planilla/dominio/avisos-patronales.ts:9 | Funciona: no calcula ni retiene IGSS. Avisa que todo patrono con un trabajador debe inscribirse, con riesgo de cobro y recargos. |
| Primer trabajador a media semana | S/planilla/dominio/calculo/septimo.ts:50 | Funciona: séptimo proporcional a lo trabajado. DPI opcional en alta rápida. |
| Actividad patronal | S/planilla/dominio/datos-patronales.ts:43 | Nace «no agrícola» (mínimo distinto). La hoja de alta pide cambiarla antes de registrar gente, porque no corrige a los ya registrados. |
| Maíz casi cosechado | S/cultivos/.../carga-inicial/cargar-saldo-inicial-del-ciclo.ts:84; hallazgos-de-carga-inicial.ts:44; S/cultivos/dominio/errores-de-ciclos.ts:51 | Funciona: ciclo, «Registrar siembra» con fecha pasada, «Anotar lo ya gastado» (corte anterior al inicio). Exige parcela con uso y medición en la fecha de siembra: «La parcela X no tiene superficie útil medida en esa fecha». Lo gastado por rubro quizá no lo sepa; sin ello solo avisa. Lo cortado antes del inicio entra a bodega como inventario inicial, no como cosecha. |
| 9 novillas sin padre ni parto | S/ganaderia/dominio/identificacion-del-animal.ts:52 | Funciona: padres opcionales, categoría «Novilla» a mano. Arete obligatorio: «...escriba un número provisional, como SA-001». |
| 3 cerdas | S/ganaderia/dominio/especies.ts:117; reproduccion/registrar-camada.ts:45 | Funciona con ficha individual (arete, «Primeriza» o «Cerda»). Si se cargan «Por cabezas» no se les puede anotar camada. Soporte debe marcar «Cerdos». |
| Verraco ajeno o prestado | C/ganaderia/composables/textos-por-especie.ts:45 | Funciona: «Verraco ajeno o pajilla (opcional)», texto libre; no hay que darlo de alta. |
| Castrado a engorde | S/ganaderia/dominio/categorias.ts:31,36; reglas-de-categoria.ts:84 | Funciona solo en lote por cabezas («cerdo de engorde»). En ficha individual, a un macho solo se le ofrece «Verraco». |
| Tierra tomada | S/parcelas/dominio/datos-de-contrato.ts:26; notas-de-contrato.ts:8; S/libro-de-compras/dominio/tipos-de-documento.ts:17 | Contrato lado «recibido». El papel no admite «recibo» (escritura, privado, legalizado o verbal). Nota: sin FEL no es deducible. El pago se puede registrar como documento «recibo» en Compras, concepto «Alquileres». |
| Tierra dada | C/parcelas/componentes/rentas/CalendarioDeRentas.vue:28; VentanaDeCuota.vue:55 | Contrato lado «otorgado». «Marcar una cuota no crea documentos, deudas ni pagos»; el botón dice «Marcar como documentada». El ingreso va aparte en Ventas y cobros; la nomenclatura no trae cuenta de arrendamientos. |
| Venta con factura del portal | C/cuentas-por-cobrar/componentes/venta-con-factura/RequisitosDeLaFactura.vue:30; S/cuentas-por-cobrar/http/ventas-con-factura.esquemas-http.ts:30 | Funciona: serie, número, autorización de 36 caracteres. Pide NIT y régimen, caja, localidad y producto con concepto de ingreso: «registre primero el NIT y el régimen de la empresa en Empresas». |

BLOQUEA O CONFUNDE, POR GRAVEDAD
1. ALTA. No tiene nomenclatura ni contador conocido. La única plantilla llega fuera de la app y pide revisión y firma de contador; máscara y enlaces tampoco los contesta él. Esperado: poder cargar la plantilla desde la pantalla, o que soporte la entregue como paso del alta. Se reproduce entrando a Contabilidad, Nomenclatura con la empresa nueva.
2. ALTA. La plantilla no trae cuentas ni conceptos de ganado (docs/modulos/lista-primer-cliente-finca.md, paso 15). El contador debe crear 1.1.29, 1.2.11, 4.1.02 y 5.4 antes de la primera compra o venta; si no, la compra puede caer en gasto.
3. ALTA si está en régimen general. Según el paso 8 de la prueba de salida de la hoja (línea 657), una venta sin factura sale «Con error» y lleva partida a mano. Afecta un arrendamiento dado cobrado solo con recibo. Que lo vea contador-guatemala: no investigué la obligación de facturar.
4. MEDIA. Cerdas: la hoja (paso 9b, línea 622) dice cargar los cerdos «Por cabezas», sin separar las de cría. Con ellas así no hay camadas. Debe decir: 3 cerdas con ficha; engorde y lechones por lote. Corregirlo después de la primera entrada cuesta, porque el manejo del lote no se cambia.
5. MEDIA. Error de texto: textos-por-especie.ts:70 dice «Escriba el arete, la muesca o el nombre con que la conoce», pero sin arete no guarda (el nombre solo vale para caballos, burros y mulas). Pasos: alta de cerda, poner el nombre, dejar el arete vacío. Esperado: que guarde o que el texto no lo prometa. Pasa: «El arete es obligatorio».
6. MEDIA. Castrado: quien lo dé de alta como animal solo ve «Verraco» (probar en pantalla qué deja guardar). La hoja debe decir que va al lote de engorde; anotar el retiro de medicina si le pusieron alguna al castrarlo.
7. MEDIA. Actividad patronal «no agrícola» por defecto: con el primer jornalero puede comparar contra el mínimo equivocado.
8. BAJA. Arrendamiento: no existe «recibo» como papel del contrato, «documentada» suena a que ya quedó cobrado o pagado, y el calendario no mueve dinero.
9. BAJA. Venta de animal: son dos registros (Ganadería saca la cabeza; Ventas y cobros lleva factura y dinero); ya está así en FINCA-GANADO.md.

SUPUESTOS (no comprobados)
- La finca carga con fecha 01-01-2027 y la contabilidad «desde el inicio».
- El familiar que ayuda no se registra en Planilla, según el dueño. Que lo confirme abogado-laboral-guatemala antes de darlo por bueno.

PREGUNTAS PARA EL DUEÑO
1. ¿Su papá toma tierra ajena, da la suya o ambas? ¿Cobra o paga en dinero o en cosecha, y quién da el recibo?
2. ¿En qué régimen de IVA e ISR está en la SAT? ¿Qué tipo de factura emite en el portal?
3. ¿Quién será el contador que revise y firme las cuentas y los saldos?
4. El 1 de enero, ¿quedará maíz en el campo, o ya todo guardado o vendido? ¿Qué otras siembras tiene y desde cuándo?
5. ¿Las cerdas y novillas tienen arete? ¿Tiene verraco o toro propio?
6. ¿Tiene deudas, cuentas de banco o dinero por cobrar al empezar?

Restos leves de ALTA-ROLES: en el mostrador y al entregar, el aviso de «solo efectivo» sale igual a quien no puede vender al crédito; «La factura y el IVA no cambian» se
muestra también a quien no cobra IVA; faltan pruebas de que el mostrador y «Venta con factura» filtren los medios con Bancos; una cuenta acreedora de «Cambio en el valor
razonable» o «Diferencial cambiario» se enlaza a un gasto sin aviso. De ALTA-2: la lista de documentos para ligar pasa a la consulta todos los ya ligados de la historia (acotarla cuando haya miles de
ventas); si la factura respalda una venta de una finca que el operador no ve, la lista la ofrece y se rechaza al ligar.

## DETALLES-18: cómo quedó (2026-12-28)

Correcciones de `QA-18.md`. Sin migraciones, permisos ni rutas nuevas.

**Decisiones**
- **P1.** «Es un pedido» sale solo con los pedidos encendidos y, en una empresa inscrita, con
  `cuentas-por-cobrar.ventas.crear-pedido` (la regla del servidor). «Venta con factura» no toma pedidos. La lista vacía de
  pedidos dice que, si la opción no aparece, lo registra quien tenga el permiso.
- **C1.** Al corregir un depósito, cambiar lo sin recibo mueve «Monto depositado» en la misma cantidad, salvo que la persona
  haya escrito otro monto. El pie de la ventana dice «Se van a depositar Q …», al depositar y al corregir.
- **C2.** Con fecha anterior, la ayuda y el aviso hablan de lo que había ese día.
- **C3.** En la hoja, pagar una factura son cinco pasos (falta «Completar» en la bandeja).
- **C4.** Al revisar un mes se cuentan como «con error» los hechos con fecha hasta el fin de ese mes (la misma regla del
  hallazgo «Hechos sin partida»); los de meses posteriores se dicen aparte.
- **Medio asueto recargado que pasa a día entero.** «Pagar con recargo» dice que anule en «Novedades» las horas en asueto y
  el día común de esa fecha y anote las horas del día completo. Probado de punta a punta.

**Pendientes**
- Las horas anotadas a mano como dice ese mensaje se pagan con las reglas de «Novedades», no con el precio de lo que ya se
  había pagado por el día (por ejemplo, un destajo): que la oficina revise el recibo. Lo confirma el contador o el abogado.
- Sin recorrer en el navegador (depósito, mostrador, revisión del mes).
