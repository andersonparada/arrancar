# Recorrido de Producción (PRO-QA, 2026-12-29)

Recorrido PRO-QA sobre el commit 67859729, en /home/aparada/proyectos/arrancar/.claude/worktrees/wf_561d985e-5cd-1. Los commits posteriores de union-c no se probaron.

- **Dinero:** con las bodegas completas, lo calculado a mano cuadra al centavo con existencias, reportes y contabilidad. Los errores están en la venta de un producto mal configurado, en la ficha del lote, en la vista por bodega y en lo apartado como pérdida.
- **Permisos:** no encontré fallos. El cocinero no ve costos en pantalla ni en la API.
- **Solo confunde:** varios textos y datos que faltan en fichas.
- **Entorno:** 390 px y una pasada corta en computadora en oscuro, sin desborde. No cambié código ni hice commits, y no escribí pruebas.
- **Limpieza:** apagué mis procesos de los puertos 3198, 5198 y 9397 y borré solo la base arrancar_proqa.
- **Capturas:** /tmp/claude-1000/-home-aparada-proyectos-arrancar/00ffd6ef-9623-4426-8745-aa41fb7de660/scratchpad/proqa/shots

**Resultado de la comparación con la contabilidad (heladería, todas las bodegas):**

| Concepto | Estado de costo | Contabilidad |
|---|---|---|
| Producto terminado al final | Q9,161.27 | Q9,161.27 (1.1.04.04) |
| Costo de lo vendido | Q25.21 | Q25.21 (5.1.03.01) |
| Cambios de costo | Q466.20 | Q466.20 en variación, saldo 0 |
| Mano de obra y gas pasados | Q170.00 y Q85.00 | Q170.00 y Q85.00 |

## Hallazgos

- **Alta:** [Dinero/existencias] Un producto de un artículo con receta 'al vender' se puede guardar con 'Antes, y sale de bodega', que es la opción por omisión. Se esperaba que ofreciera o exigiera 'Al momento de venderlo'. En cambio vende sin descargar ningún ingrediente, y después ya no se puede cambiar (422 producto_con_ventas). La ayuda de 'Por descargar' sugiere entrada, ajuste o anulación, y ninguna corrige el producto: hay que anular y crear otro. Pasos: 1) Publicar la receta de banana split (al vender). 2) Crear el producto 'Se hace aquí (con receta)' de ese artículo sin tocar la opción de descarga. 3) Venderlo en el mostrador: avisa 'Sin existencia: quedará por descargar' y no se mueve ningún ingrediente (venta CV-000001). 4) Editar el producto a 'Al momento de venderlo': lo rechaza.
- **Media:** [Dinero] La ficha del lote sigue mostrando el costo viejo después de 'Poner al día', sin ninguna nota. Mermelada: la ficha dice 1,340.00 (13.67) cuando inventario y reportes dicen 1,380.00 (14.08). Concreto lote 1: la ficha dice 6,582.85 (1,012.75) cuando su costo ya es 7,005.68. Pasos: Hacer un lote, cambiar el costo de un insumo (compra con fecha anterior o flete), ir a Recetas y producción, Costos por poner al día, Poner al día, y abrir la ficha del lote.
- **Media:** [Dinero, vista parcial] Un cambio de costo posterior a un traslado actualiza la salida del traslado pero no su entrada: salida de Cocina 4,311.19 y entrada a la Tienda 4,050.98 por los mismos 4 m3. En el estado de costo por bodega, la Tienda muestra producto terminado 4,050.98 (deberían ser 4 x 1,077.80 = 4,311.19) y 'otras salidas' de -4,050.98. Cocina muestra 4,311.19 como 'otras salidas (pérdidas, donaciones, compras y ajustes)' sin nombrar el traslado. Las dos vistas suman 8,901.06 contra 9,161.27. Con todas las bodegas sí cuadra y la vista parcial avisa 'PARCIAL'. Pasos: 1) Lote de 6.5 m3 en Cocina. 2) Trasladar 4 m3 a la Tienda. 3) El mismo día, comprar cemento más caro, hacer otro lote, registrar un flete de 500.00 y poner al día. 4) Ver el estado de costo con un usuario que solo tenga la bodega Tienda y luego solo Cocina.
- **Media:** [Dinero, confunde] Sin Contabilidad, la receta acepta sueldos 150.00 y gas 60.00 y luego los ignora: el lote cuesta 1,090.00, la ficha no los muestra, no se avisa y el dueño no puede activarlo (solo soporte). Pasos: En una empresa sin Contabilidad, crear una receta con sueldos y gas, hacer un lote y abrir su ficha.
- **Media:** [Existencias] El mostrador dice 'Hay 100.00 u' aunque 2 están apartadas como pérdida por aprobar. Al vender 99 acepta la venta y deja la línea completa 'por descargar', sin decir por qué. Pasos: 1) Lote con 100 unidades, 2 dañadas, sin aprobar. 2) Vender 99 en el mostrador.
- **Media:** [Dinero, confunde] Una compra del mismo día, registrada después del lote, le cambia el costo al lote ya hecho (+281.89 en el lote 1 de concreto), junto con el flete. Parece ser la regla de costeo por fecha, pero la pantalla dice 'Cambió el precio de compras ya usadas', y no cambió ningún precio. Pasos: 1) Hacer un lote con cemento a 85.00. 2) Recibir ese mismo día 100 sacos por 9,500.00. 3) Abrir Costos por poner al día. El importe visto (422.83) ya incluía además el flete de 500.00.
- **Baja:** [Confunde] El código automático de lote sale 'L-0-1' (año 0) cuando el correlativo no reinicia por año. Pasos: Hacer un lote de una receta con código automático. Ver correlativos-postgres.ts (ANIO_SIN_REINICIO) y mover-existencias.ts, línea 91.
- **Baja:** [Confunde] El paso de revisión de la receta omite merma, sueldos y gas, días de vida, 'se elige al vender' y 'se puede quitar'. La ficha omite sueldos, gas, días y esas marcas. Pasos: Crear una receta con esos datos en el asistente y abrir su ficha.
- **Baja:** [Confunde] 'Alcanza para' empieza vacío, también en recetas al vender, y el error solo aparece al intentar avanzar. Pasos: Nueva receta, dejar vacío y tocar siguiente.
- **Baja:** [Confunde] '1,5' y '-5' se rechazan en 'Hice un lote' con 'Escriba para cuántos preparó', que no explica el problema, y el mensaje sigue abajo después de corregir. Por la API, sueldos '-5' responde 'Escriba un monto con 2 decimales como máximo'. Pasos: Escribir esos valores y guardar; corregir el campo.
- **Baja:** [Confunde] 'Lo perdido quedó anotado' no dice que falta la aprobación de otra persona. En un negocio de una sola persona el dueño no puede aprobar su propia pérdida, y mientras siga pendiente bloquea el cierre. Pasos: Guardar un lote con pérdida siendo el único usuario e intentar aprobarla (422 aprobar_lo_propio).
- **Baja:** [Confunde] La ficha dice 'Usó 5.00 Libra más de lo normal' por las 5 libras que ya figuran como perdidas. Además, el 'esperado' del mismo lote difiere: 1,300.00 en la ficha y 1,274.00 en el reporte esperado contra real. Pasos: Lote de mermelada con 80 lb de fresa (receta 75) y abrir ficha y reporte.
- **Baja:** [Confunde] La ficha del lote redondea las cantidades a 2 decimales (56.38 en vez de 56.3776; 3.58 en vez de 3.575). Pasos: Abrir la ficha del lote 1 de concreto.
- **Baja:** [Confunde] En una venta certificada hecha desde el Mostrador, el enlace de regreso dice 'Volver a Venta con factura'. Pasos: Vender en el mostrador con forma Factura y abrir la venta.

## Sin probar

- Anulación y devolución de una venta certificada: la ficha solo mostró Ver, Imprimir, Compartir y XML. No investigué si es por diseño o un faltante.
- Devolución con 'se preparó y se perdió' o 'se consumió'.
- Guardar un lote con 'Se perdió todo' (solo se abrió la pantalla).
- Cambiar la forma de venta, faltante con 'otro ingrediente' y cambiar el ingrediente en un lote.
- Anular con éxito un lote sin ventas, y anular el flete ya puesto al día.
- Traslado en tránsito al corte y anulación de un traslado.
- Flete sobre la entrada de cemento usada por el lote 1: era una entrada manual y no apareció entre las recepciones.
- Cerrar diciembre de verdad: aún no termina; solo se vio la revisión.
- Tope del mes con sueldos registrados en la contabilidad (solo con gastado 0).
- Exportar e imprimir los demás reportes de producción (solo el estado de costo).
- Módulos apagados uno por uno: solo se probó sin Contabilidad y sin factura electrónica.
- Recarga a mitad de un proceso y doble clic fuera de 'Hice un lote'.
- Commits de union-c posteriores a 67859729.
