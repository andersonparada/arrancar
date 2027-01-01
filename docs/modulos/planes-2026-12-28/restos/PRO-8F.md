# PRO-8f, reporte de rendimiento: lo que quedó anotado al aprobar (2026-12-31)

## PRO-8F-A

- Pendiente: Ver el reporte en el navegador a 390 px, en modo oscuro e impreso; no se vio.
- Pendiente: Lo derramado o perdido antes de entrar al lote no tiene columna propia en el reporte de rendimiento; en «Esperado contra real» sale en «Perdido aparte» y en «Se perdió» por ingrediente.
- Pendiente: El reporte no tiene filtro por receta; la parte «Por receta» las separa.
- El hallazgo de la conversión quedó corregido en su causa. `pedidosDe` ya no pide la conversión del principal; `salioDe` usa lo bueno más lo dañado tal como se anotó si la unidad es la de la receta; solo convierte si la unidad es otra y el lote no se mide en peso; y si falta la conversión deja «Rindió» vacío, con una nota que nombra el artículo. La prueba de API «un principal en unidad de empaque» cambia la conversión a 2.5 y luego la quita: por lectura, sin el arreglo daría 6.25 en vez de 5 y después fallaría el reporte entero. No corrí pruebas.
- Un lote anotado en una unidad distinta de la de la receta (libras contra caja) sigue usando la conversión de hoy: al cambiar el factor de 2 a 2.5 pasa de 5 a 6.25 litros por caja, y la prueba lo fija así. El lote no guarda el factor de ese día, así que es una limitación conocida; convendría decirlo en §13.6 de PRODUCCION-VARIOS.md.
- En «Por receta», con lotes sin conversión, «Entró» suma todos los lotes pero «Rindió» y «Lo normal» solo cuentan los que se pudieron convertir. La nota lo avisa, pero la fila no cuadra a simple vista (200 de entrada, 2 lotes, 5 por caja).
- servidor/src/modulos/produccion/migraciones/meta/*: los diez snapshots y el _journal.json solo cambiaron de formato (comparé el JSON y es idéntico). Es ruido de unas 3,000 líneas que puede chocar con otras ramas; conviene dejarlos como en union-c antes de unir.
- medir-lotes.ts, `medirPrincipales`: hace una llamada a Inventarios por cada pareja de artículo y unidad distinta que necesite conversión. Están sin repetir y son pocas, así que no es problema hoy.

## PRO-8F-B

- Pendiente: El coordinador debe correr la suite completa al integrar y borrar las bases de prueba con prefijo t_pro8fb.
- Pendiente: Revisar el umbral del 1 % para «Lo normal» y las cuatro etiquetas del veredicto; conviene que las vea el especialista de campo o el representante del usuario.
- Pendiente: El Excel de recetas sigue sin incluir las de varios productos.
- Pendiente: La merma de lo derramado antes de entrar al lote no tiene columna propia en el rendimiento.
- Pendiente: El ajuste y la lista de entradas del costo adicional dicen la unidad en singular («14.00 Libra», «100.00 Litro»).
- Pendiente: La compra de leche sin Cuentas por pagar, Caja chica ni Cuentas por liquidar sigue esperando LC-DP.
- cliente/src/modulos/produccion/composables/reportes/resumen-de-rendimiento.ts: cuando `semaforo` viene nulo, la pantalla siempre dice «su receta no dice cuánto sale normalmente» o «anote en la receta cuánto sale normalmente». También viene nulo si el principal perdió la conversión de unidad o si el lote se midió de otra forma que la receta; en esos casos la indicación manda a corregir lo que no es. La nota del servidor sobre la conversión sí lo explica.
- cliente/src/modulos/produccion/componentes/reportes/FiltroDeReceta.vue: si se filtra por una receta y luego se cambia a un período sin lotes de ella, `recetas` ya no la trae. El selector queda en blanco con el filtro puesto, y el vacío dice «No hay lotes que comparar entre esas fechas» aunque haya de otras recetas.
- cliente/src/modulos/produccion/componentes/reportes/RendimientoArmado.vue: en el celular, la lista «Lote por lote» ya no muestra los totales de costo y venta esperada, porque `sin-tarjetas` quita la tarjeta de totales y `TarjetasDeRendimiento` no la pone. Siguen en «Por receta», en la tabla ancha, en papel y en Excel.
- servidor/src/modulos/produccion/dominio/reportes/rendimiento-de-lote.ts (`seSale`): con la tolerancia vacía («nunca se pregunta») o en 0, una décima por debajo sale «Menos de lo normal» en rojo y la regla del 1 % no se aplica. Está documentado en §13.7, pero a quien la dejó vacía para no ser molestado se le marcan casi todos los lotes. Falta una prueba de ese caso.
- servidor/src/modulos/produccion/dominio/reportes/rendimiento-de-lote.ts: el signo y el «casi igual» se deciden con las cifras redondeadas, y la tolerancia con las exactas. Un 92.04 contra 95 se ve como -3.0 con 3 puntos de tolerancia y sale «Un poco menos».
- servidor/src/modulos/produccion/aplicacion/casos-uso/reportes/generar-reporte.ts: la auditoría de la exportación no guarda `recetaId`, así que no se distingue un Excel filtrado de uno completo. El nombre del archivo tampoco lo dice; la hoja «Datos» sí, en una nota.
- cliente/src/modulos/libro-de-compras/composables/documentos/usar-enlace-para-recibir.ts: para saber si queda algo de una factura se trae toda la bandeja «Por recibir» de la empresa, con subconsultas de artículo sugerido por línea, cada vez que se abre una ficha con mercadería. Convendría un filtro por documento. Además, si la ficha cambia con la petición en curso, puede ganar la respuesta vieja.
- Restos sin prueba propia: el composable `usarEnlaceParaRecibir` (módulo apagado, sin permiso, fallo de la petición; solo se prueba la función pura), el texto del reporte vacío sin la nota repetida, y `unidades-en-frase.ts` del servidor (galones, sacos de 100 lb, siglas), que solo se prueba de paso.
- No hay prueba de la API que revise el Excel con `recetaId` ni con la columna «Resultado». El código comparte `armar`, así que las cifras son las mismas.
- cliente/src/modulos/produccion/componentes/lotes/CompararConOtrosLotes.vue: el enlace no lleva `print:hidden` y sale al imprimir la ficha del lote.
- cliente/src/modulos/produccion/componentes/reportes/TarjetasDeRendimiento.vue: sin `produccion.ordenes.ver` se pinta un `span` que recibe `:to` con un objeto y deja el atributo `to="[object Object]"` en el HTML. En `ResumenDeRendimiento` ya se evita.
- La ruta acepta `recetaId` en todos los reportes, pero solo el de rendimiento lo usa; en los demás se ignora sin avisar.

## PRO-8F-C (2026-12-31): criterio del experto ganadero

1. Piso de «Lo normal»: en despiece («% aprovechado»), hasta 1 punto; en materia por unidad (queso), hasta 3 % de lo normal. Si la empresa puso una tolerancia menor que esos pisos, el piso baja a 1 punto o 1 %, nunca a cero. Los valores de fábrica (3 puntos y 10 %) no cambian.
2. Tolerancia vacía: «no me pregunte al anotar», no «todo está mal». El reporte juzga con los de fábrica y pone la nota «Su empresa no fijó cuánta diferencia acepta; aquí se usó 3 puntos y 10 %». En 0 es una decisión expresa de ser estricto y se respeta, después del piso. El juicio usa las cifras exactas y no contradice a la ficha del lote. (Decidido con la recomendación del experto; el dueño puede cambiarlo.)
3. Etiquetas: «Rindió menos de lo normal», «Rindió un poco menos», «Lo normal», «Rindió más de lo normal», «Se perdió todo». En queso la diferencia se dice con palabras: «usó 0.50 litros más por libra».
4. «Rindió más de lo normal» por encima de la tolerancia: color de aviso y «Revise que lo que entró y lo que salió esté bien medido y anotado» (texto neutro, para cualquier rubro). Dentro de la tolerancia puede seguir en verde.
5. Nota del despiece: «Cuenta todo lo que se pesó, también hueso y sebo. Para saber si salió más carne, vea lo que salió de cada lote». Lo que se mide por un principal: «Solo mide el queso; si sacó más crema, es normal que rinda menos queso», con los nombres reales.
6. En la tarjeta del lote: «de eso, 20 libras dañadas», sin cambiar el cálculo.
7. Titular: «1 de 4 lotes que se pueden comparar».

Para después: el % de los productos principales; avisar cuando lo normal de la receta ya no es ese; «24 de 30 lotes rindieron menos» junto al promedio.

Hecho en PRO-8F-C (§13.8 del diseño): los siete puntos y, de los restos de arriba, el mensaje sin veredicto, el filtro de receta, los totales en el celular, la respuesta vieja de «Recibirla en la bodega» y la tolerancia vacía.

## PRO-8F-C: lo que quedó anotado al aprobar (2026-12-31)

- En §13.8 sigue el pendiente que no era parte de este hallazgo: en papel, la marca del resultado se parte en varias líneas.
- El Excel y la tabla de escritorio dicen «Rindió más de lo normal» igual dentro y fuera de la tolerancia. El aviso de revisar sale solo en el resumen y la tarjeta, y el color solo en pantalla; en el Excel no se distinguen los dos casos.
- Las pruebas no cubren los límites exactos 3.85 contra 3.50 (10 % justo) ni 98.1 contra 95. El código los resuelve bien, pero un cambio de > por >= en el porcentaje no lo detectaría rendimiento.prueba.ts.
- servidor/src/modulos/produccion/dominio/reportes/danado-en-palabras.ts:10: la expresión 'dañad' + 'a' es rara y sin explicación; conviene escribir 'dañada' entera.
- Un lote por unidad en que no salió nada del principal pero sí otros productos sale como «no se puede comparar: no salió el producto principal», mientras que al anotarlo sí se pregunta qué pasó (obtenido 0). Explica el motivo y no da un veredicto contrario, pero no queda entre las alertas.
- Como ya anota §13.8, en papel la marca del resultado se parte en varias líneas.
