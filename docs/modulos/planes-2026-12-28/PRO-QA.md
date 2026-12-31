# Pendientes del recorrido de Producción (PRO-QA)

Lo que queda después de PRO-7 (2026-12-31). El informe del recorrido es `PRO-QA-INFORME.md`; lo de revisiones
anteriores que no se repite aquí, en `restos/PRO-5-a-PRO-QA.md`.

## Recorrido hecho en PRO-7 (390 px)
Entrada inválida y «Se perdió todo»; aprobar la pérdida propia con motivo; devolver una venta certificada («se preparó y
se perdió», «se lo comió») y anularla («ya se había preparado», merma); «Usar otro ingrediente» en Por descargar y en un
lote; flete sobre una recepción usada por un lote, poner al día, anular el lote y anular el flete; tope del mes con
sueldos en la contabilidad; exportar; cerrar el inventario de diciembre; cambiar la forma de una receta; apagar Ventas,
Contabilidad y Producción. En computadora y en modo oscuro solo se miró la ficha de la receta.

## Sin recorrer
- Cerrar contablemente diciembre: el sistema lo permite desde el 1 de enero. Los avisos tienen prueba de API.
- La impresión de los reportes (abre el diálogo del navegador) y sus exportaciones, salvo «Tope del mes».
- El resto de las pantallas en computadora y en modo oscuro.

## Se deja así a propósito
- «Alcanza para» empieza vacío: el error sale al avanzar, como en los demás formularios.
- Una compra del mismo día anotada después del lote le cambia el costo: es la regla de costeo por fecha.
- El servidor descarta sin avisar las opciones que no aplican; las pantallas nunca las mandan.
- Anular un pedido sin entregar deja vigente su preparación guardada: no afecta ninguna cifra.
- El impedimento para apagar Producción suma por lote y no por mes; se puede volver a encender.
- Devolver exige autorización aunque trabaje una sola persona: escribe su usuario y contraseña (ya funciona).

## Menores que quedan
- «Usar otro ingrediente» pasa todas las porciones; en una factura con muchas unidades cada porción es un toque.
- El catálogo del Mostrador consulta receta por receta (rendimiento).
- Si la empresa enlaza la mano de obra de producción a la misma cuenta de los indirectos, el tope puede avisar de más.
- Quien no ve todas las bodegas ve «PARCIAL» en el tope del mes, que es de toda la empresa, y su costo por bodega de lo
  trasladado puede atribuirse a la bodega de entrada.
- Un ingrediente comprado de lo hecho al vender: la parte de un flete sin salida asignada no entra en el reporte.
- Un pedido anotado antes de que su receta tuviera opciones sale con lo principal.
- En «Devolver mercadería», si el nombre del cliente termina en punto el encabezado queda con dos.
