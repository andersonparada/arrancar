# QA de Factura electrónica (C16, 31/12/2026)

Recorrido con el certificador simulado, a 390 px, con una pasada a 1366 px y en oscuro. No se encontraron errores de
dinero ni de permisos: ventas, IVA, deuda, notas, devoluciones, libro, Contabilidad, costo y rectificación cuadraron al
centavo, y la empresa del portal o sin factura electrónica no accede a nada del módulo.

## Corregido

| Gravedad | Qué pasaba | Qué se hizo |
|---|---|---|
| Media | La ficha no se actualizaba tras corregir o sustituir | Pregunta sola mientras está certificando; la sustituta certificada y aún sin registrar sigue «Certificando» |
| Media | Las rechazadas ya resueltas seguían en «Necesitan que usted haga algo» | La bandeja recibe `atendida`; la anulación rechazada pasa a «Ya terminadas» |
| Baja | «Anular» seguía con devoluciones | No se ofrece con mercadería devuelta |
| Baja | Claves internas en la rectificación del período | Se muestran con su nombre |
| Baja | «Venta» del reporte repetía la factura | Muestra el número de la venta |
| Baja | «La SAT no aceptó» al rechazar el certificador | Dice que fue el certificador y que no sale sola |
| Baja | La incierta no explicaba por qué no se anula | La ficha lo dice |
| Baja | La cambiaria quedaba elegida | Al empezar otra venta se vuelve a una de contado |
| Baja | Devolver de más no avisaba en el renglón | Avisa (solo con certificador) |
| Baja | «Volver al portal» decía poco de lo sin certificar | Lo dice primero con esas palabras |
| Baja | Textos, puntos dobles, número de ensayo, aviso de la ficha sin cliente, «Volver» desde la bandeja, banda roja | Corregidos |

## Anotado, sin hacer

- **El simulador no deja elegir la próxima respuesta desde la aplicación** (diseño §5). Pide ruta, permiso y pantalla: sin
  eso no se puede practicar ni mostrar un rechazo o un corte.
- La anulación rechazada ya no pide atención en la bandeja; la ficha dice que la venta sigue igual. Confirmar con
  `representante-del-usuario`, o agregar un «Entendido».
- Una venta que rechaza el certificador después de volver al portal no se puede corregir (ver
  `restos/FEL-C13-a-C15.md`); no salió en este recorrido.

## Sin probar

Certificador lento y espera de 20 s; aviso de más de 30 minutos; borde de Q2,499.99; anulación extemporánea; registrar en
su mes, subir XML y cruce con la SAT con archivo; pedido sin entregar como pequeño contribuyente; aviso por correo y
«Entendido»; XML de la rechazada por la SAT; imprimir, compartir y exportar en un celular real; eliminar formas o
conexiones; recargar a mitad de un envío; 360 px; un certificador real. Las correcciones de este paso se comprobaron con
pruebas, no en el navegador.
