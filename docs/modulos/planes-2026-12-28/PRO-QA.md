# Pendientes del recorrido de Producción (PRO-QA)

Lo que no se corrigió en PRO-QA-R. El informe completo es `PRO-QA-INFORME.md`; lo demás, en `restos/PRO-5-a-PRO-QA.md`.

## Del recorrido
- En un negocio de una sola persona nadie puede aprobar su propia pérdida, y mientras siga pendiente bloquea el cierre.
  Es una decisión de producto: preguntar al representante del usuario.
- «Alcanza para» sigue empezando vacío (ahora con ayuda); el error sale al avanzar.
- Por la API, sueldos `-5` responde «Escriba un monto con 2 decimales como máximo».
- El «esperado» de un lote difiere entre la ficha (1,300.00) y el reporte esperado contra real (1,274.00).
- Una compra del mismo día anotada después del lote le cambia el costo: es la regla de costeo por fecha; solo se aclaró
  el texto.

## Sin recorrer
- Anulación y devolución de una venta certificada (la ficha solo mostró Ver, Imprimir, Compartir y XML).
- Devolución «se preparó y se perdió» o «se consumió»; «Se perdió todo»; cambiar la forma de venta, faltante con «otro
  ingrediente» y cambiar el ingrediente en un lote.
- Anular un lote sin ventas y el flete ya puesto al día; flete sobre una recepción usada por un lote.
- Tope del mes con sueldos en la contabilidad; cerrar diciembre; exportar e imprimir los demás reportes.
- Apagar los módulos uno por uno; recargar a mitad de un proceso; doble clic fuera de «Hice un lote».

## De las revisiones anteriores
- Un producto del tipo «artículo» que ya existía no cambia al publicar su receta «al momento» (solo los platillos) ni se
  avisa.
- «Costos por poner al día»: si la carga falla no hay botón para reintentar; sin pendientes, quien no ve todas las
  bodegas no ve «Deshacer» ni por qué.
- «Usar otro ingrediente» no revisa que se vea la bodega de la caja, pasa todas las porciones y el botón no se
  deshabilita mientras cambia.
- El servidor acepta el mismo artículo repetido en una elección y descarta sin avisar opciones que no aplican.
- El catálogo del Mostrador consulta receta por receta.
- Anular un pedido sin entregar deja vigente su preparación guardada.
- En una factura con muchas unidades cada porción es un toque.
