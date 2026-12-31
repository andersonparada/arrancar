# Restos del recorrido de Factura electrónica, C16 (2026-12-31)

Recorrido C16 hecho sobre la rama union-c, solo con el simulador, a 390 px y con una pasada a 1366 px y en oscuro. No cambié código ni hice commits.

Dinero: no encontré errores. Ventas, IVA, deuda por cliente, notas, devoluciones, Libro de ventas, Contabilidad, costo de inventario y la rectificación de diciembre cuadraron al centavo con mi cálculo a mano.

Permisos: no encontré errores. El cajero mínimo y las empresas sin factura electrónica no acceden a nada del módulo, ni por pantalla ni por la API probada.

Lo que solo confunde: hay dos de gravedad Media. La ficha no se actualiza después de corregir o sustituir una factura, y las rechazadas ya resueltas siguen en «Necesitan que usted haga algo». El resto es Baja.

Cómo lo monté: servidor en 3195, cliente en 5195 y base arrancar_fel16. La aplicación no deja elegir la respuesta del simulador, así que la forcé con un lanzador propio en la carpeta temporal, sin tocar el repositorio. Para probar el fin de mes copié mi base a un contenedor propio con el reloj en el 2 de enero de 2027. Al final detuve solo mis procesos, borré ese contenedor y borré solo mi base. Los minutos son aproximados.

## Sin probar

- Certificador lento de verdad (respuesta con demora y la espera de 20 s en el mostrador) y el aviso de pendientes de más de 30 minutos
- Borde de consumidor final en 2,499.99 / 2,500.00
- Anulación extemporánea (plazo vencido) y su constancia; devolución con el plazo vencido solo se probó a consumidor final
- «Registrar en su mes», «Sí salió» o subir el XML a mano, y «Cruzar con la SAT» con archivo
- Pedido sin entregar con certificador y régimen de pequeño contribuyente
- Aviso al dueño por correo (no hay servidor de correo): solo se vio el aviso dentro de la aplicación, y no se probó «Entendido» ni con un segundo usuario de acceso total
- XML de una factura rechazada por la SAT
- Imprimir, Compartir, exportar a Excel y el PDF en un celular real
- Eliminar formas de venta o conexiones, y recargar a mitad de un envío
- 360 px; el modo claro a 1366 px no tuvo pasada propia
- Un certificador real: todo fue con el simulador

## Restos de la corrección

- Comprobado por lectura, sin correr pruebas: el hallazgo medio quedó corregido en su causa. `cerrarLasNotasRechazadas` (servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/devoluciones-de-venta/certificada/cerrar-las-notas-rechazadas.ts) cierra las solicitudes de los trámites `devolver` rechazados al repetir la devolución (devolver-con-certificador.ts) y al anular la venta (tramite-de-anulacion.ts). Corre en la misma transacción, con la venta ya bloqueada en los dos caminos, y si algo falla después se deshace. Las dos pruebas de cuentas-por-cobrar-devoluciones-rechazadas.api.prueba.ts exigen `atendida_en` en la primera solicitud, y la de repetir también `atendida: true` en la bandeja: sin el arreglo fallarían.
- Mismo síntoma en un caso más raro: si el certificador rechaza una nota de débito, rebaja o interés (`notas_de_venta`) y luego se anula la venta, su solicitud se queda en «Necesitan que usted haga algo». Al anular solo se cierran las de los trámites `devolver`, y las de `notas_de_venta` solo las cierra pedir-nota-de-venta.ts al pedir otra nota, lo que una venta anulada ya no admite. No afecta dinero, permisos ni libros. Conviene cerrarlas también en tramite-de-anulacion.ts, con su prueba. Mientras tanto, la frase de FACTURA-ELECTRONICA.md «sale al corregirla o anular su venta» no se cumple para esas notas.
- La nota rechazada se cierra al pedir la anulación, no cuando la SAT la confirma. Si la anulación también se rechaza, la nota ya no vuelve a pedir atención; la venta sigue vigente y la devolución se puede repetir desde su ficha.
- Si la nota de una devolución se rechaza y el usuario decide no repetirla ni anular la venta, la fila sigue pidiendo atención sin un botón para descartarla. Se podría resolver con el «Entendido» que QA-FEL.md ya propone para la anulación rechazada.
- La prueba de anular mira `atendida_en` en la base y no la bandeja; basta, porque la otra prueba ya cubre cómo la bandeja lo lee. El camino de devolución extemporánea también cierra las rechazadas, pero no tiene prueba propia.
- Pendiente: El simulador no deja elegir desde la aplicación la próxima respuesta (diseño, sección 5). No se hizo porque pide ruta, permiso y pantalla, más que unas pocas líneas; queda en QA-FEL.md.
- Pendiente: Confirmar con representante-del-usuario que la anulación rechazada solo informa (pasa a 'Ya terminadas'), o agregar un botón 'Entendido'.
- Pendiente: Las correcciones no se vieron en el navegador ni en un teléfono: no se levanta npm run dev. Se comprobaron con pruebas.
- Pendiente: No salió en el recorrido y sigue abierto: una venta que rechaza el certificador después de volver al portal no se puede corregir (restos/FEL-C13-a-C15.md).
- Pendiente: Siguen sin probar los casos que el informe C16 lista como no probados; quedan en QA-FEL.md.
- Pendiente: El coordinador debe borrar las bases t_fel16 (BD_PRUEBAS=t_fel16 npm run bd:limpiar-pruebas -w servidor) y correr la suite completa al integrar.
- Pendiente: Visto al leer el código, sin probar y fuera de este hallazgo: una nota de crédito o débito de venta (notas-de-venta) rechazada solo se cierra al pedir otra nota de venta; anular la venta no la cierra, así que probablemente se quede en «Necesitan que usted haga algo».
- Pendiente: Si la nota de una devolución es rechazada y el usuario no repite la devolución ni anula la venta, la solicitud sigue pidiendo atención y no vi ningún botón para descartarla. Es una decisión de producto.
