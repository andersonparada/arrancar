# Primer recorrido de los tres guiones de la demo (2026-12-24)

En Chromium, siguiendo cada guion de `diseno-empresas-de-ejemplo.md`. Las cifras de la hoja coinciden. Los hallazgos se citan por su letra y número: F (finca), C (comercio) y O (oficina).

## Finca

- **F1. Alta.** La cuadrilla no propone lo que dicen el guion y la hoja (7 en T-1, 1 en riego y 4 en corte de papaya). Propone lo del último día anotado: Deshije 11 y Riego 1, sin papaya. El momento «se escribe una vez» se vuelve una corrección de muchos toques frente al cliente. Infiero, sin haberlo probado, que el 4 de enero pasará igual: el corte cae en lunes y la propuesta saldría del sábado. Captura 02-cuadrilla.png. _Pasos:_ Entrar como fincacaporal a 360 px y abrir El día de la cuadrilla (24/12). Ver «¿Qué hicieron?» y «La misma gente del miércoles 23». El último día con corte de papaya que vi es el lunes 14/12.
- **F2. Alta.** El recibo de pago impreso muestra operaciones que no dan la cifra: «Séptimo día 6.00 × 6.00 = 131.58» (en otro recibo, 128.00) y «Bonificación incentivo 7.00 × 250.00 = 58.33». Un cliente multiplica y obtiene 36 y 1,750. El destajo de 23 cajas sale como «1 día». Capturas 29-recibo-p6.png y 29-recibos.pdf. _Pasos:_ fincaduena: Planilla, Reportes, Planilla del período (9-2026), Imprimir recibos. Ver la página de Julio Madrugada Cafetal.
- **F3. Alta.** La única vista de la rentabilidad de M-1 muestra en la misma tabla a P-1 con pérdida de -Q33,531.19 (costo Q106,131.19 contra ventas de Q72,600.00) y un total de la finca de -Q23,904.15. El diseño pide no enseñar la ganancia de P-1. Captura 34-rent.png. _Pasos:_ fincaduena: Cultivos, Reportes, Rentabilidad por ciclo (período por omisión, 01/01 al 24/12).
- **F4. Alta.** «Efectivo sin depositar» muestra «Ventas de contado y otros movimientos Q9,900.00» y debajo, en grande, «No hay efectivo por depositar. Todo lo cobrado en efectivo sin caja ya se llevó al banco», con «Recibos sin depositar Q0.00». Es justo la pantalla del dinero guardado del minuto 17. Captura 61-sin-depositar.png. _Pasos:_ fincaduena: Ventas y cobros, Reportes de ventas y caja, Efectivo sin depositar, después de la venta de Q4,950.00.
- **F5. Alta.** T-1 dice «Faltan 112 labores por pagar en la planilla» aunque las ocho semanas anteriores están pagadas. El cliente preguntará si debe esos jornales. Por el código y el diseño, hoy todo renglón cuenta como pendiente hasta PL-11b, así que el texto afirma algo falso. Capturas 36-t1.png y 37-t1-como.png. _Pasos:_ fincaduena: Cultivos, Ciclos, T-1, pestaña Costos.
- **F6. Media.** El guion dice «Ciclos, M-1, Rentabilidad», pero la ficha del ciclo no tiene esa pestaña ni un enlace. Además, en el reporte el costo por quintal (Q156.38) queda cortado a la derecha a 1366 px, y el precio de venta por quintal (Q175.00) no lo vi en la ficha ni en los reportes de cultivos que abrí. _Pasos:_ fincaduena: abrir M-1 y buscar Rentabilidad; luego Cultivos, Reportes, Rentabilidad por ciclo.
- **F7. Media.** Bajo la rentabilidad sale «Líneas del período sin asignar» por Q97,771.29: jornales, IGSS, prestaciones e IVA pagados por Bancos. El cliente preguntará por qué ese dinero no está en ningún costo, cuando parte ya está en las labores. _Pasos:_ El mismo reporte, desplazándose hasta abajo.
- **F8. Media.** La primera venta falla con un aviso rojo, «Elija el motivo por el que esta venta es de control». El campo «Motivo de control» no estaba en la ventana de Cobrar antes del error. El servidor responde 400. Captura 53-vendido.png. _Pasos:_ fincaoficina: Mostrador, Papaya (caja) 90, Cobrar, elegir Acopio Barranco, contado en efectivo, Cobrar.
- **F9. Media.** La Hoja de costo del ciclo muestra un código interno al usuario: «Sin precio para revisar el valor neto (sin_precio_para_valor_neto), o sin producción esperada». Además, M-1, S-1 y T-1 salen con presupuesto Q0.00 y todo el gasto como diferencia. _Pasos:_ fincaduena: Cultivos, Reportes, Hoja de costo del ciclo, Ver reporte.
- **F10. Media.** El diálogo de aprobar la planilla lista decenas de cambios, todos con hora «24/12/2026 12:36 a. m.», y un doble punto («a. m..»). Delata que los datos se cargaron de golpe y muestra justo las horas que el guion pide evitar. Captura 24-confirmar.png. _Pasos:_ fincaduena: Planilla 9-2026, Aprobar.
- **F11. Media.** Saldos por cuenta muestra «Sin conciliar, atrasada», 76 partidas en tránsito y «Saldo que debería mostrar el banco Q 0.00». Si en el minuto 17 se abre esta pantalla en vez de Cuentas bancarias, parece un descuadre. _Pasos:_ fincaduena: Bancos, Reportes, Saldos por cuenta.
- **F12. Media.** Inicio no dice nada de la finca: son unos 180 accesos rápidos sin cifras ni pendientes, más el recuadro «Ponga en marcha su empresa» ya cumplido. Es la primera pantalla que ve el cliente. _Pasos:_ Entrar como fincaduena.
- **F13. Baja.** El comprobante de venta muestra la cantidad con cuatro decimales («90.0000 x Q 55.00») y «Atendió: fincaoficina», el nombre de usuario en vez del de la persona. _Pasos:_ Completar la venta en el Mostrador.
- **F14. Baja.** El recibo impreso mezcla formatos de fecha (2026-12-14 en el encabezado y 14-12-2026 en el detalle, contra 14/12/2026 en pantalla) y el NIT sale sin guion (99999000010). En pantalla, el recibo repite «Jornal Q128.00» cinco o seis veces sin fecha ni labor. _Pasos:_ Imprimir recibos; abrir un recibo en la planilla.
- **F15. Baja.** El 24/12 la cuadrilla propone día completo («Vino») y solo después de guardar avisa «Es día de descanso o asueto: se paga con recargo». El diseño anota el 24 como medio día. Los símbolos ●, ○ y ◐ de la tira de días no tienen leyenda. _Pasos:_ fincacaporal: guardar el jueves 24/12.
- **F16. Baja.** A 360 px, el panel fijo de Guardar ocupa cerca de un tercio de la pantalla y al abrir solo se ve una persona de las doce. El Maíz S-1, ya cosechado y vendido, sigue ofreciéndose como lugar de trabajo. _Pasos:_ fincacaporal: El día de la cuadrilla; abrir Riego.
- **F17. Baja.** Al registrar la cosecha de papaya, «Cómo se midió» viene en «Báscula» aunque son cajas. Al guardar avisa que P-1 no tiene producción esperada y que el costo salió del acumulado, un aviso que el cliente leerá. _Pasos:_ fincaoficina: Cultivos, Cosechas, Registrar cosecha, P-1, 90.
- **F18. Baja.** A una finca de pequeño contribuyente sin retenciones se le ofrecen «Datos para el SAT-2237», «SAT-2046», «Retenciones» y «Constancias pendientes». El cliente preguntará si le tocan. _Pasos:_ Mirar el menú o los accesos rápidos como fincaduena o fincaoficina.

Sin probar: El celular real por USB o https: solo usé Chromium a 360 px táctil. El pago de la planilla aprobada, el retiro, el reparto y la hoja de Recibos para firmar (vacía para la dueña, sin retiro abierto). El detalle del aguinaldo de cada persona. Imprimir o compartir el comprobante de venta, y las exportaciones a Excel. El modo oscuro fuera de la cuadrilla. Que fincaoficina no pueda aprobar una planilla que ella calculó. La demo con la fecha real del 4 de enero de 2027; lo dicho sobre esa fecha es inferencia. Las preguntas de «Si preguntan» sobre IRTRA, INTECAP e IGSS dentro de Datos patronales.

## Comercio

- **C1. Alta.** Toda venta de control falla en el primer «Cobrar». Sale el aviso rojo «Elija el motivo por el que esta venta es de control», el botón queda apagado y el campo «Motivo de control» no existía antes. Además queda debajo de la parte visible de la ventana, a 1366x768 y a 360 px. Se repite en la venta siguiente sin recargar. El API responde 400. Se esperaba ver el campo desde el principio (m07-error-motivo.png, 12-motivo-tras-desplazar.png). _Pasos:_ tiendacajera: abrir turno, Mostrador, agregar un producto, Cobrar, poner lo recibido y tocar «Cobrar Q ...». Elegir el motivo, cobrar, «Nueva venta» y repetir.
- **C2. Alta.** El Kardex muestra el código interno «salida_por_venta 97» como nombre del documento, en todas las ventas desde agosto. Se esperaba algo como «Salida por venta CV-000097»; además, 97 no se presenta como número de comprobante (19-kardex.png). _Pasos:_ tiendadueno: Kardex por artículo, Cemento (saco), Ver reporte.
- **C3. Alta.** A la cajera, la pantalla Caja le dice «Los medios de pago y conceptos de caja no están disponibles todavía, así que por ahora no se pueden registrar movimientos». Al contar sale en rojo «No se pudieron traer los otros medios de pago». La causa visible es un 403 en GET /api/cuentas-por-cobrar/conceptos-de-caja: a su rol le falta permiso y la pantalla lo presenta como función inexistente (67-conteo.png, m23-conteo.png). _Pasos:_ tiendacajera: con turno abierto, ir a Caja y tocar «Contar y cerrar el turno».
- **C4. Alta.** En «Arqueos del turno», «Hecho por» muestra un identificador interno (a8314e36-d276-4388-953c-78f18115215f) en vez del nombre de la persona. _Pasos:_ tiendacajera: Caja, Contar y cerrar el turno, Registrar conteo y mirar la tarjeta «Arqueo de cierre» (68-conteo-diferencia.png).
- **C5. Alta.** El paso «al pago» se traba. Con Q20,048.00 por pagar, «Nuevo pago» dice «Ningún proveedor tiene documentos autorizados por pagar». La factura está «Por completar» y su ficha no tiene botón ni enlace para completarla. Hay que ir a la Bandeja, completar, autorizar en Documentos, crear la contraseña y recién pagar, con 3 minutos de guion para todo. El mensaje tampoco menciona la Bandeja. Se esperaba la demo con un documento listo para pagar, o un guion con esos pasos. _Pasos:_ tiendadueno: Inicio, «Nuevo pago». Luego Documentos por pagar, Factura EJEMPLO-M-2026-11.
- **C6. Media.** En el pago, la forma propuesta es «Cheque», pero la ferretería no tiene chequeras: «No hay chequeras activas. Créelas en Bancos para poder pagar». Hay que cambiar a «Transferencia o débito». _Pasos:_ Con la contraseña ya creada, abrir Nuevo pago y elegir Distribuidora Tamarindo (57-pago.png).
- **C7. Media.** El aviso del Mostrador dice «Abra el turno de la caja en Cajas». En «Cajas» no hay botón para abrirlo; se abre en «Turnos de caja». Tampoco hay enlace. «Cajas» además lista una caja llamada «Venta directa», que un cliente preguntaría qué es. _Pasos:_ tiendacajera sin turno: Mostrador, leer el aviso e ir a Cajas (03-mostrador-sin-turno.png, 04-cajas.png).
- **C8. Media.** El guion pide que la cajera haga «conteo y diferencia», pero el arqueo es ciego: ve «Diferencia: Oculta» y, al cerrar, la pantalla queda vacía sin resumen. La diferencia solo la ve el dueño en el reporte «Cierres de caja», en otra sesión y otro menú. _Pasos:_ Cerrar el turno como tiendacajera contando Q1.00 de menos; verlo como tiendadueno en Reportes de ventas y caja, Cierres de caja.
- **C9. Media.** La hoja dice «El cemento deja Q8,462.18», pero tras la venta en vivo de los minutos 1-6 la pantalla muestra Q8,487.82; el foco pasa de 1,862.11 a 1,879.04. También se mueven los totales de por cobrar y por pagar por el cobro y la compra. Quien enseña leerá una cifra que no está. La hoja lo advierte en general, pero no da la cifra posterior, como sí hace en la finca. _Pasos:_ Vender 2 cementos y 3 focos, y abrir Ventas por producto del 01/08 al 24/12.
- **C10. Media.** El Kardex abre en «este mes» y no muestra el saldo inicial del período: en el cemento se ve una sola línea, la venta en vivo, sin entradas. Sus fechas salen en formato 2026-12-01; «Existencias valuadas» también muestra 2026-12-24 en vez de dd/mm/aaaa. _Pasos:_ Kardex por artículo, Cemento, Ver reporte sin cambiar fechas.
- **C11. Media.** Registrar una compra en vivo exige NIT del emisor y autorización FEL, un identificador de 36 caracteres que habría que teclear frente al cliente. Si está mal formado, el mensaje bajo ese campo es «Elija una opción.», que no explica nada, y la vista previa no calcula. _Pasos:_ Ingreso de facturas, Registrar factura, y escribir en Autorización A1B2C3D4-1111-2222-3333-444455556666 (32-factura-llena.png).
- **C12. Media.** La cajera ve el menú «Cuentas por pagar», «Plazos de proveedores», «Proveedores» y «Categorías de proveedor». Un cliente preguntaría por qué su cajera ve proveedores y plazos de crédito. _Pasos:_ Iniciar sesión como tiendacajera y abrir Inicio y Plazos de proveedores (73-cajera-cxp.png).
- **C13. Media.** A una ferretería se le ofrecen «Menú del día» (vacío: «No hay menú para esta fecha... copie el de ayer») y «Pedidos por entregar», propios de un restaurante o de pedidos. Se asoman funciones que no usa. _Pasos:_ Menú lateral o accesos rápidos de la cajera, «Menú del día».
- **C14. Media.** «Inicio» del dueño es una pared de unos 150 accesos sin agrupar, con nombres repetidos como «Saldos iniciales» y «Saldos a favor». No sirve para abrir la demo y cuesta encontrar la pantalla que sigue. _Pasos:_ Iniciar sesión como tiendadueno (01-inicio-dueno.png).
- **C15. Media.** Para «cobrar una parte» no hay camino desde donde está quien enseña: la lista «Por cobrar» no muestra el total y la ficha del documento no tiene botón «Cobrar». Hay que volver al menú y buscar «Cobrar». _Pasos:_ Por cobrar, abrir CV-000073: solo hay Cambiar vencimiento, Perdonar diferencia y Castigar.
- **C16. Baja.** El comprobante que se entrega al cliente muestra «2.0000 x Q 95.00» y «Atendió: tiendacajera» (usuario, no nombre). El turno y el Mostrador también usan el usuario. _Pasos:_ Emitir cualquier venta en el Mostrador (15-venta-hecha.png).
- **C17. Baja.** Los turnos se titulan «Turno 1/0», que no se entiende. _Pasos:_ Turnos de caja (06-turno-abierto.png).
- **C18. Baja.** Se pudo crear una contraseña de pago con una factura todavía «Por completar» (A-501); luego «Nuevo pago» la rechaza como «Sin autorizar». Conviene confirmar si es intencional. _Pasos:_ Contraseñas, Nueva contraseña, Distribuidora Tamarindo, marcar solo A-501 antes de completarla y crear (contraseña 13).

Sin probar: Los Q2,835.00 de dinero sin depositar: no encontré en el recorrido una pantalla que los muestre; «Depósitos de efectivo» lista los depósitos hechos y no vi un total pendiente. Imprimir, compartir y exportar a Excel (comprobante, reportes, contraseña, recibo). Modo oscuro. Venta al crédito, anulaciones, devoluciones y descuentos (no están en el guion). Registro de factura y nuevo pago completos a 360 px: solo se abrieron las pantallas. Celular real por USB o https; la pasada a 360 px fue emulada. Meses de septiembre a diciembre como en una reunión real: la carga es un ensayo de agosto a noviembre. No escribí pruebas automáticas: la tarea pedía no cambiar el código del árbol.

## Oficina

- **O1. Alta.** Un alquiler registrado desde la bandeja de la SAT con «Abrir en el formulario» queda como «Bien», aunque el concepto Alquiler tiene «Tipo por omisión: Servicio». En diciembre, el Libro de compras pone Q3,000.00 en BIENES y el SAT-2237 en «Otras compras (bienes)» (IVA Q360.00), mientras el mismo alquiler de noviembre sale en «Servicios». Se esperaba «Servicio». Causa probable: el servidor manda tipo null (solicitud-desde-el-dte.ts:56) y cliente/src/modulos/libro-de-compras/composables/documentos/edicion-desde-solicitud.ts:22 pone 'bien' sin mirar el concepto. No falta solo en la demo: afecta a cualquier registro por esa vía. No escribí la prueba, por la orden de no cambiar el código. No probé «Confirmar» en lote. Capturas 07b-doc.png, 14-libro-compras-dic.png y 44-2237-dic.png. _Pasos:_ oficinacontadora, empresa A, DTE de la SAT, Abrir en el formulario en el DTE de Berta Guayabal, Registrar. Abrir Libro de compras y SAT-2237 de diciembre de 2026.
- **O2. Alta.** Balance general y Estado de resultados abren con la fecha de hoy. Después de registrar el documento del arrendante (minuto 2-5) muestran resultado Q19,721.32 y patrimonio Q99,721.32, y la hoja dice Q22,721.32 y Q102,721.32. Solo coinciden con corte 30/11/2026, y ni la hoja ni el guion dicen que haya que poner la fecha. Capturas 25-balance-general.png y 26-impresion-balance.png. _Pasos:_ Registrar el DTE del arrendante; Contabilidad, Balance general, sin tocar la fecha.
- **O3. Media.** El SAT-2046 dice «Arrancar calculará el 5 % sobre sus ventas del mes... cuando esté disponible el módulo de Ventas», y en la misma pantalla muestra las ventas (Q18,000.00) y el impuesto por pagar (Q900.00). Contradice a la propia pantalla y da a entender que el producto está incompleto. Captura 38-C-2046.png. _Pasos:_ Empresa C, Libro de compras, Reportes, Datos para el SAT-2046.
- **O4. Media.** A 1366 px el Libro de compras y el de ventas se cortan a la derecha. En compras solo se ve «BIENES Q0.00»; en ventas, «GRAVADAS: BIENES Q0.00». Servicios, IVA y total quedan escondidos tras un desplazamiento horizontal que no se nota. El cliente ve ceros. Capturas 11-libro-compras.png y 12-libro-ventas.png. _Pasos:_ Empresa A, Libro de compras o Libro de ventas, noviembre, ventana de 1366 px.
- **O5. Media.** Cuadraturas solo dice «Todo cuadra», sin saldo de módulo, saldo del Mayor ni diferencia de Bancos, Proveedores o Planilla. La frase del guion «diferencia cero contra el mayor» no tiene qué señalar. Debajo, y también al cerrar el mes, hay avisos sobre «partida de apertura» sin auxiliar y sobre especie entregada al personal que causa IVA, que no vienen al caso en esta empresa. Capturas 24-cuadraturas.png y 30-revision.png. _Pasos:_ Contabilidad, Cuadraturas, corte 30/11/2026, Ver reporte; o Cierre de mes, Revisar y cerrar.
- **O6. Media.** Saldos por cuenta muestra en A, B y C «Saldo que debería mostrar el banco Q 0.00» junto a saldos en libros de Q85,671.32, Q33,000.00 y Q33,100.00, con la etiqueta «Sin conciliar — atrasada» y decenas de partidas en tránsito (36 en A). La demo no trae ninguna conciliación y parece que el banco está en cero. Capturas 33-B-banco.png, 37-C-banco.png y 45-A-banco.png. _Pasos:_ Bancos, Reportes, Saldos por cuenta.
- **O7. Media.** Impresión de libros abre con el aviso «El Libro Diario no está impreso en definitivo desde 2026-08... (C. Trib. art. 94 num. 4). Es responsabilidad de la empresa», y los cuatro libros salen «Sin registrar» la habilitación. Ante una contadora, parece que la oficina de ejemplo incumple. Captura 27-impresion-libros.png. _Pasos:_ Contabilidad, Impresión de libros.
- **O8. Media.** El SAT-2237 muestra notas de trabajo pendiente al cliente: «La casilla exacta del formulario se confirmará con una captura de la SAT: por ahora son cifras de apoyo», «(prorrata, pendiente)» y «Sin DUCA en Arrancar». La primera también sale en el SAT-2046. Captura 13-sat2237.png. _Pasos:_ Libro de compras, Datos para el SAT-2237.
- **O9. Media.** Las partidas no dicen de quién es cada línea. En «Ventas de 2026-11» las dos líneas de Clientes salen con el Detalle vacío. En la partida de planilla las cuentas de provisiones y «Sueldos por pagar» se repiten sin nombre de persona, mezcladas entre Debe y Haber, y parecen duplicadas. Capturas 23-Ventas_de_2026_11.png y 23-Planilla_2026_4_ordinaria_.png. _Pasos:_ Contabilidad, Partidas, abrir «Ventas de 2026-11» y «Planilla 2026-4 (ordinaria)».
- **O10. Media.** Los pagos de IVA, ISR y retenciones salen en Partidas con la glosa «Nota de débito 21», «22», «23», «27» y «28». No se sabe qué se pagó sin abrir la partida y leer las cuentas. _Pasos:_ Contabilidad, Partidas.
- **O11. Media.** El guion promete «su partida, al momento», pero la ficha del documento registrado no la muestra ni la enlaza. Hay que ir a Contabilidad, Partidas, donde la nueva (72/2026, fechada 02/12) no queda arriba sino sexta, ordenada por fecha. _Pasos:_ Registrar el DTE y buscar su partida.
- **O12. Baja.** El balance impreso y en pantalla sale con «—» en las firmas de representante legal y contador: la demo no carga esos nombres. _Pasos:_ Balance general, Imprimir (captura 26-impresion-balance.png).
- **O13. Baja.** La pestaña Novedades de la planilla ordinaria 4-2026 muestra «Monto único · Q2,005.48» y «Q1,403.84», que son el aguinaldo de la complementaria. No dice «aguinaldo» y esos montos no están en los recibos de la ordinaria. _Pasos:_ Planilla, Planillas, 4-2026, Novedades.
- **O14. Baja.** Asoman cosas que no aplican. Planilla aparece en B y C, que no la usan (previsto en el diseño). «Datos para el SAT-2046» está en el menú de A y B, que son de IVA general. El Libro de ventas de C ofrece «Datos para el ISR mensual» y «SAT-2237», que responden que no aplican. El balance de C sale todo en ceros sin decir que la contabilidad no se ha iniciado. _Pasos:_ Cambiar a B y C y recorrer el menú y el Libro de ventas.
- **O15. Baja.** El Inicio de quien es propietaria muestra unos 100 accesos rápidos, con nombres repetidos que no se distinguen («Conceptos» dos veces, «Saldos iniciales» tres, «Flujo de efectivo» dos), y la tarjeta «Ponga en marcha su empresa» en una empresa que ya tiene meses de movimientos. _Pasos:_ Entrar como oficinacontadora y elegir A.
- **O16. Baja.** Se ven horas de registro que el guion pide evitar (planilla calculada y aprobada a las 12:36 a. m. en el mismo minuto, cierres, último acceso). En Cierre de mes, los meses abiertos solo tienen un botón «Regenerar» sin explicación y los cerrados repiten «Cerrado». En Retenciones se lee «Marcar las 1 sin constancia» y un identificador largo suelto bajo el proveedor. _Pasos:_ Planillas 4-2026, Cierre de mes y Retenciones.

Sin probar: Celular, 360 px y modo oscuro: el encargo era a 1366 px. «Confirmar» en lote de la bandeja de la SAT y los otros dos DTE, para saber si también quedan como «Bien». «Imprimir en definitivo», «Emitir con folios», habilitaciones y exportaciones a Excel, para no gastar folios en la demo compartida. Del Diario en copia de prueba solo revisé por texto el número de páginas y la primera; no lo vi renderizado. Crear o calcular algo como oficinaauxiliar: solo revisé qué ve y a qué no entra. Reabrir noviembre, anular o eliminar el documento registrado, y los casos de borde (dobles clics, recargar a medias). Las fechas de la demo de enero (lunes 4/1/2027): esta carga es un ensayo de agosto a noviembre.

## Respuesta del representante del usuario sobre el primer recorrido de la demo (2026-12-24)

Todo queda **decidido** y nada se escala. Leí el código y los documentos; no corrí la aplicación ni pruebas. Donde digo «confirmar», falta verlo funcionando. **Ninguna decisión lleva migración, permiso nuevo ni variable de configuración nueva, y ninguna cambia un cálculo.**

### 1. F1, la cuadrilla: se arregla el guion y la hoja

- **El producto queda igual.** Propone el último día trabajado de esa cuadrilla; el agrónomo lo pidió así: «el lunes propone el sábado» (`estudios-dia-de-la-cuadrilla/2-agronomo-captura.md:78`).
- **Los datos quedan igual.** Mover el corte al sábado cambiaría cifras ya revisadas y dejaría dos cortes con dos días de diferencia.
- **Guion nuevo, 1–6:**
  1. Se abre el día y salen las 12 personas ya marcadas, 11 en el tabaco y 1 en riego. «La gente y lo que hacía ya vienen puestos; solo se anota lo que cambió».
  2. «Hoy toca corte»: en la labor del tabaco se quitan cuatro personas. Se agrega Corte de papaya en P-1 con esas cuatro y 23, 23, 22 y 22 cajas.
  3. Guardar. Quedan 7, 1 y 4, y las 90 cajas coinciden con la cosecha que se registra después.
- **Orden obligatorio:** primero quitar del tabaco y después agregar al corte. Si no, quedan en dos labores y el día se les parte.
- **Hoja:** hoy `demo/hoja/finca.ts` (`cuadrillaDeUnCorte`) da el reparto del último corte. Debe decir «Propone: …», leído del último día anotado, y «Debe quedar: 7, 1 y 4».
- **Segundo recorrido:** cronometrar a 360 px. Si pasa de 3 minutos, se ensaya con «Total del grupo» en 90 cajas, solo si el reparto da las mismas cifras. No se abre un paso nuevo.

### 2. F2, el recibo de pago

**Regla general:** solo se imprime «cantidad × valor» si, redondeado al centavo, da el importe. Si no, sale solo la cantidad con su unidad y una nota que explica la cuenta.

| Renglón | Detalle | Nota debajo |
|---|---|---|
| Séptimo día | `1 día × 131.58` | «Lo ganado en la semana, Q 789.48 ÷ 6» (la base y el divisor guardados en la línea) |
| Bonificación incentivo | `7 días × 8.3333` | «Q 250.00 al mes ÷ 30 días» |
| Destajo, un solo precio | `23 cajas × 6.50` | — |
| Destajo, varios precios o unidades | Sin multiplicación | «Vea el detalle de lo trabajado» |
| Jornal, todos los días al mismo precio | `5 días × 128.00` | — |

- El 789.48 es solo un ejemplo: se imprime la base real.
- **Si la cuenta de la nota no da el importe**, no se imprime la división. Pasa cuando una complementaria paga solo la diferencia, cuando la bonificación llega al tope del mes o con jornada parcial. Se escribe «Diferencia de la semana», «Lo que faltaba del mes» o «Proporcional a su jornada».
- **La misma regla cubre** el sueldo mensual y las cuotas: el recibo de la oficina no debe decir «15 × 4,200.00».
- **Solo cambia la presentación.** No se tocan el motor, las líneas guardadas ni sus pruebas de cifras.
- **Cuidado:** `filaDe` y `armarBoleta` también arman la constancia de liquidación, que lleva versión de texto. La constancia no cambia; el texto nuevo va solo en el recibo de pago.
- **En el mismo cambio (F14):** fechas `dd/mm/aaaa` y NIT con guion en el recibo.
- El `abogado-laboral-guatemala` lee los textos una vez. No frena la programación.

### 3. F3, F6 y F7, la rentabilidad

Se hacen las dos cosas, en chico:

- **Filtro opcional «Ciclo»** en Rentabilidad por ciclo. Sin elegir, el reporte es el de hoy. Vale también al imprimir y en Excel.
- **Con filtro:**
  - Las filas, las parcelas y los totales son solo de ese ciclo.
  - «Líneas del período sin asignar» no sale. En su lugar va la nota «Quite el filtro de ciclo para ver lo que sigue sin asignar».
  - Se conserva la nota de la mano de obra de la cuadrilla cuando aplica a ese ciclo.
- **Enlace «Ver rentabilidad» en la ficha del ciclo.** Abre el reporte filtrado, desde el inicio del ciclo hasta hoy. Sale con los mismos permisos del reporte.
- **F6:** el costo por quintal debe verse a 1366 px sin desplazarse. No se agrega columna de precio de venta. El guion dice: «Vendió 440 quintales en Q77,000.00, a Q175.00 cada uno».
- **F7 se arregla en los datos:** la marca ya existe (`noAsignableAProduccion`) y el reporte la respeta. En `demo/finca/catalogos.ts` se marcan los cuatro conceptos de egreso: Jornales de campo, Cuotas del IGSS, Prestaciones de la cuadrilla e IVA de pequeño contribuyente. Lo mismo con el concepto que pague Planilla, si sale en la lista. No se marca un gasto que sí falte asignar.
- **La pérdida de P-1 no se esconde ni se maquilla.** El guion no abre el reporte sin filtro. Si preguntan: «La papaya ya carga el costo de formarla y sigue cosechando; su resultado se ve al cerrar».

### 4. F5, el texto de las labores

- **Texto:** «La mano de obra de 112 labores de El día de la cuadrilla sale aquí como estimada. Si ya se pagaron se ve en Planilla.»
- **Singular:** «La mano de obra de 1 labor de El día de la cuadrilla sale aquí como estimada. Si ya se pagó se ve en Planilla.»
- Es verdadero con jornales pagados o sin pagar. Va en `mano-de-obra-estimada.ts:39` y en su prueba.
- Los avisos de precios y porcentajes que faltan no cambian. «Todavía no sirve para sacar un costo por unidad» solo debe salir por ellos, no por este texto (confirmar).
- PL-11b lo cambiará por el conteo real.

### 5. F12, C14 y O15, Inicio

Sin cifras, sin consultas nuevas y sin tocar el servidor:

1. **Saludo y empresa**, como hoy.
2. **Guía «Ponga en marcha su empresa»:** si todos sus pasos están hechos u omitidos, no aparece en Inicio y se abre desde «Guía de inicio» en el menú. Si falta algo o hay pasos nuevos, sale como hoy. Esto cambia mi respuesta anterior de plegarla a una línea.
   - En la demo se dejan hechos los pasos que falten con datos reales. No se omiten desde el navegador, porque eso se guarda por navegador.
3. **«Lo de todos los días»: hasta 10 tarjetas.** Cada módulo marca sus pantallas principales en su propio menú (`destacada: true`, dos como máximo). Pasan por los mismos filtros de módulo, permiso y función. Se toma primero una de cada módulo y después la segunda, para que ninguno acapare.
4. **«Todas las pantallas»: un bloque por módulo, cerrado, con su nombre y cuántas tiene.** Al abrirlo salen sus secciones, igual que en el menú. Así «Saldos iniciales» o «Conceptos» se distinguen por su módulo.

| Módulo | Destacadas |
|---|---|
| Planilla | El día de la cuadrilla; Planillas |
| Cultivos | Ciclos; Cosechas |
| Ventas y cobros | Mostrador; Por cobrar (con la caja encendida, Caja en vez de Por cobrar solo para quien no ve cartera) |
| Inventarios | Existencias |
| Libro de compras | Documentos; Bandeja de la SAT |
| Libro de ventas | Libro de ventas |
| Cuentas por pagar | Documentos por pagar |
| Bancos | Cuentas bancarias |
| Contabilidad | Partidas; Balance general |
| Los demás módulos | Su pantalla principal |

- Con 10 pantallas o menos (caporal), salen todas como tarjetas y no hay bloque «Todas las pantallas».
- Pendientes, cifras y favoritos por persona: «Después».

### 6. C5, el pago al proveedor: las dos cosas

- **Datos:** la factura pendiente de Q20,048.00 queda completa, autorizada y en una contraseña sin pagar. El saldo por pagar no cambia.
- **Aplicación:** «Nuevo pago» deja de decir solo «Ningún proveedor tiene documentos autorizados por pagar». Dice por qué, con cantidad y enlace, según los permisos: «Hay 1 documento por completar. Ir a la Bandeja», «Hay 2 por autorizar. Ir a Documentos» o «Hay 1 autorizado sin contraseña. Crear contraseña». La ficha de un documento por completar lleva un botón «Completar».
- **C6:** si no hay chequeras activas, se propone «Transferencia o débito».
- **Guion, 11–14:** se registra una compra nueva y su entrada a bodega; después se paga la factura que ya estaba lista. La compra nueva queda por pagar, y así se dice.
- **C11:** la hoja trae lista para copiar la compra de ejemplo: NIT, serie, número y autorización ficticios. Bajo Autorización, el error dice «Revise la autorización: son 36 caracteres, con guiones».

### 7. C8, el arqueo ciego se queda

- El dueño ya aceptó que venga encendido cuando varias personas usan la caja (VJ-P16). No se cambia la configuración ni se le da `arqueos.ver-esperado` a la cajera.
- **Al cerrar, la cajera ve un resumen que no desaparece:** turno, caja, hora de cierre, efectivo contado, otros medios contados y quién contó. Debajo: «Turno cerrado. El resultado lo revisa quien tiene ese permiso.»
- En la tarjeta, «Oculta (arqueo ciego)» pasa a «La revisa el encargado».
- La pantalla nunca insinúa si cuadró: el mensaje es el mismo siempre.
- **Guion, 16–17:** la cajera cuenta Q1.00 de menos y cierra. En la sesión del dueño se abre «Cierres de caja». «Ella cuenta sin saber cuánto debía haber; usted ve la diferencia».
- **C3 y C4 entran.** La causa de C3 es un permiso: la cajera recibe `cuentas-por-cobrar.conceptos-de-caja.ver`. Además, un 403 debe decir «No tiene permiso para ver…», no «no están disponibles todavía».

### 8. C12, C13, F18 y O14, los menús

| Hallazgo | Se resuelve con | Qué |
|---|---|---|
| C12, cajera | **Código (solo el menú)** | «Proveedores» y «Categorías de proveedor» piden además alguno de: `proveedores.crear`, `proveedores.editar`, `libro-de-compras.documentos.ver` o `cuentas-por-pagar.documentos.ver`. «Plazos de proveedores» pide además `cuentas-por-pagar.documentos.ver`. Las rutas y los permisos no cambian; la cajera conserva `terceros.ver` para elegir cliente |
| C13, Menú del día | **Rol de la demo** | Se quita `cuentas-por-cobrar.menus.ver` a la cajera. Al dueño le queda en el menú, pero no entre sus destacadas |
| C13, Pedidos por entregar | **Se queda** | Una ferretería sí entrega material después. «Es para lo que se cobra hoy y se lleva mañana» |
| F18, finca | **Rol y guion** | Se quita `libro-de-compras.retenciones.ver` a `fincaoficina`, porque la finca no es agente de retención. El **SAT-2046 sí es de pequeño contribuyente: se queda**. Sobre el 2237: «Es para el régimen general; el menú trae todos los formularios» |
| O14, oficina | **Guion** | En B y C no se abre Planilla ni los formularios que no aplican. Los módulos se activan por cuenta |

No se quitan permisos a los dueños de la demo: sus roles son «todo», como en un cliente real.

### 9. CT-TER

- **Pregunta 2: sí.** A (pasos A1 y A2) entra antes del segundo recorrido, con el nombre «Saldo asignado» y el aviso de Debe y Haber. B queda en «Después», antes del primer cliente con Contabilidad y sin Ventas y cobros.
- **Pregunta 3: sí.** B cubre notas y cheques de una vez, y B1 a B3 salen juntos.
- **Pregunta 4: avisar, no bloquear.** El dinero ya entró al banco. Al programar B, el nivel del aviso en la revisión del cierre va por empresa: `aviso` de fábrica, con opción de exigir motivo.
- **Pregunta 5: sí, aparte.** Mientras tanto: concepto «Depósitos por identificar» y una partida que lo reparta.
- La pregunta 1 es del contador y solo afecta a B: no frena A.
- Mientras A no esté unida, el Auxiliar por tercero no se abre con Clientes en A ni en B.

### 10. Medios y bajos

**Entran ahora, en chico:**

| Parte | Hallazgos |
|---|---|
| 6a, ventas, caja e inventario | C7: enlace a «Turnos de caja» y texto correcto. F13 y C16: cantidades sin ceros de sobra y nombre de la persona. C17: «Turno 1», sin el «/0» cuando no hay año. C10: solo las fechas `dd/mm/aaaa` |
| 6b, planilla y cultivos | F6. F9: solo quitar el código interno. F10: quitar el doble punto y mostrar la lista de cambios plegada con su cantidad («Ver los 38 cambios»), sin quitar ninguno. F14: solo fechas y NIT |
| 6c, compras, Contabilidad y Bancos | C6 y el mensaje de C11. F11 y O6: sin conciliaciones, «Saldo que debería mostrar el banco» dice «Sin conciliar todavía», no Q0.00. O3 y O8: textos, abajo. O4: el total y el IVA se ven a 1366 px, o la tabla deja claro que sigue a la derecha |
| 6d, Inicio y menú | F12, C14, O15 y C12 |
| 6e, datos, guion y hoja | F1, F7, C5, C8, C13, F18; C9: la hoja da las cifras **antes y después** de la venta en vivo; O12: representante legal y contador ficticios con «(ejemplo)» |

- **O3:** se quita la frase que promete el módulo de Ventas cuando las cifras ya salen.
- **O8:** los dos formularios dicen «Son cifras de apoyo para llenar el formulario; revíselas con su contador». Se quitan las notas de trabajo interno, pero se conserva lo que el sistema **no** calcula: «No incluye prorrata ni importaciones con DUCA; agréguelas usted». El contador lee el texto.
- **O2 (alta):** la hoja dice qué fecha de corte poner y da las cifras de antes y después de registrar el DTE. El producto no cambia.
- **Las demás altas** (F4, F8 con C1, C2, C3, C4 y O1) entran como ya estaba previsto.

**Se resuelven solo con el guion o la hoja, sin código:**

- **C10:** el Kardex se abre con la fecha de inicio de la demo.
- **C15:** se cobra desde «Cobrar».
- **O5:** se dice «Todo cuadra» y no se promete ver una diferencia.
- **O7:** si preguntan, «el programa le recuerda lo que falta». No se inventan habilitaciones de la SAT.
- **O11:** la hoja dice cómo encontrar la partida.
- **F10 y O16:** «Los datos se cargaron juntos para la demostración».
- **F17:** el aviso se explica. No se le pone producción esperada a P-1, porque puede mover su costo.

**Quedan para «Después»:**

- **Finca**
  - F9: «Sin presupuesto» en vez de Q0.00.
  - F14: fecha y labor en el recibo de pantalla. En la demo se enseña el impreso.
  - F15: avisar el asueto antes de guardar y leyenda de los símbolos.
  - F16: alto de la barra y siembras ya cosechadas.
  - F17: proponer «Conteo» cuando la unidad es caja.
- **Comercio**
  - C7: explicar o esconder la caja «Venta directa».
  - C10: renglón de saldo inicial del Kardex.
  - C13: encender el Menú del día por empresa.
  - C15: botón «Cobrar» en la ficha y total de la lista.
  - C18: es intencional, la contraseña acredita que se recibió la factura; solo falta avisar «Sin autorizar».
- **Oficina**
  - O5: saldo del módulo, del Mayor y diferencia, y quitar avisos que no aplican.
  - O9: nombre de la persona o cliente en cada línea.
  - O10: el concepto en la glosa.
  - O11: enlace «Ver partida».
  - O13: decir «aguinaldo» en Novedades.
  - O14 con F18: formularios según el régimen que la empresa tiene o tuvo, sin esconder períodos anteriores.
  - O16: explicación de «Regenerar», textos de Retenciones y el identificador suelto.
- **Inicio:** pendientes, cifras y favoritos.

### Escalar

**Nada nuevo.** Siguen pendientes del dueño, sin frenar: el celular real con cable, y si la reserva de indemnización nace apagada (PL-PROV). Mientras tanto, en la demo rige «ninguna».


## Observaciones menores de las revisiones de DEMO-6a a 6d (2026-12-24)

### DEMO-6a

- C1, pruebas del cliente: el servidor tiene prueba de `pideMotivoDeControl` y `pideMotivoAlEntregar`, pero ninguna prueba del cliente falla si se quita el uso de esos datos en `MostradorDeVenta.vue`, `usar-catalogo-del-mostrador.ts` o `usar-entrega.ts`. La exigencia del motivo sigue intacta en el servidor (`preparar-venta.ts` y `fiscal-de-entrega.ts`).
- C8, pruebas: se prueba `resumenDeCierre`, pero no que `cerrarTurno` lo guarde en `cierreReciente` ni que `CajaDelTurno.vue` lo muestre al quedar la caja sin turno. El resumen solo vive en la pantalla: al salir de Caja se pierde.
- C3 se resolvió distinto de lo decidido. En vez de dar `conceptos-de-caja.ver` a la cajera, la ruta nueva `GET /cuentas-por-cobrar/caja/catalogos` entrega medios y conceptos activos a quien mueve dinero o cuenta. No agrega permisos y solo expone nombre, tipo y marcas, igual que el mostrador. Está anotado en el diseño; conviene que el representante lo sepa y que DEMO-6e no agregue el permiso.
- `obtener-catalogos-de-la-caja.ts` revisa las asignaciones con `permisosDeUsuario.enCuenta`, no los permisos de la sesión. Por lectura del código, soporte (superacceso), que no tiene roles en la cuenta, recibiría 403 en esa ruta, cuando antes leía los dos catálogos por permiso. Efecto pequeño, porque soporte no registra movimientos ni arqueos.
- `ResumenDelCierre.vue`: a quien sí ve el resultado le dice «Diferencia: Cuadra.» mirando solo el efectivo. Con faltante de cheques u otros medios el texto engaña. La tarjeta del arqueo ya tenía ese límite.
- Arqueo ciego, anterior a este paso: la API del arqueo sigue incluyendo en `otrosMedios` los medios esperados y no declarados, con declarado 0.00. Quien mire la respuesta de red puede deducir que se esperaba algo. La pantalla nueva los filtra bien; lo correcto sería quitarlos en `consultas-de-arqueos.drizzle.ts` cuando es ciego.
- `usar-entrega.ts`: si el pedido quedó como «Pedido sin entrega» y la empresa ya no está inscrita, la pantalla obliga a elegir motivo aunque el servidor no lo exige. Es un caso raro y no pierde ningún control.
- `vista-de-pendientes.ts`: si «Ventas de contado y otros movimientos» sale negativo y no hay recibos, el texto sigue diciendo que todo se llevó al banco.
- `ventas.api.ts` del cliente: el comentario de `vendidaPorNombre` todavía dice «El nombre de usuario de quien vendió».
- `EstadoDelMostrador.vue`: con `turnos.ver` pero sin permiso de abrir, el aviso dice «Abra el turno» a quien no puede abrirlo; debería depender del permiso de apertura.

### DEMO-6b

- Hallazgo de la ronda: resuelto en su causa. `daConLaCantidadGuardada` (servidor/src/modulos/planilla/aplicacion/impresion/explicacion-de-la-linea.ts) tolera media centésima de día más medio centavo, y también cubre el sueldo y la jornada parcial. Las pruebas nuevas (1.17, 2.33, 4.67 y 5.83 días; 5.83 a media jornada; sueldo de 5.83 días) fallarían con la tolerancia anterior de 1 centavo. Hice un barrido numérico aparte de unas 20,600 combinaciones de monto, divisor, jornada y días con fracción: ninguna quedó sin explicar ni con el divisor equivocado. No corrí las pruebas del repositorio.
- El séptimo conserva el mismo problema de redondeo en un caso raro. En `delSeptimo`, `da(Number(linea.cantidad))` divide entre los días guardados con dos decimales y exige el centavo exacto. Si la persona acreditó más días que el divisor y con una fracción que no cabe en dos decimales, el recibo dice «Diferencia de la semana» sin que la haya. Ejemplo calculado: divisor 5, pago por hora, 5 días más 3 horas de 8 = 5.375 días; base Q688.00, se pagan Q128.00, pero 688 ÷ 5.38 = 127.88. Solo pasa con pago por hora de El día de la cuadrilla y divisor 5 (no es el de fábrica), o trabajando parte del séptimo día. El importe pagado es correcto. Arreglo: comparar con la holgura de la cantidad guardada y, si la división escrita no da el importe, poner una nota como «Promedio por día trabajado de la semana».
- Si en un mismo recibo la persona cambió de condición y solo un tramo es de jornada parcial proporcional (o los dos tienen horas distintas), ninguna cuenta única da la bonificación y la nota cae en «Lo que faltaba del mes», aunque no hubo tope. Es raro y el importe es correcto; un texto neutro para lo que no se puede explicar lo evitaría.
- Con la holgura nueva, un tope del mes que recorte 4 centavos o menos se explica como «Q 250.00 al mes ÷ 30 días». No se imprime ninguna multiplicación falsa, porque el detalle solo multiplica cuando da el importe exacto.
- La prueba de API de la rentabilidad filtrada compara las filas del ciclo con las de la completa, pero no compara las cifras de la sección por parcela ni los totales. Por lectura del código cuadran: el filtro solo entra en `ciclos_r`, que comparten las dos consultas.

### DEMO-6c

- Alcance de la revisión: no tuve terminal, así que no ejecuté `git diff` ni pruebas. Identifiqué lo cambiado por la fecha de los archivos y comparé los principales con el árbol integracion-b. Todo lo que sigue sale de leer el código.
- O1, resuelto en su causa: `obtener-solicitud-de-dte.ts` llena el tipo con el del concepto, y el IDP sigue forzando «bien» desde `lineaDelDte`. El Libro de compras y el SAT-2237 toman la categoría de la línea, así que el alquiler cae en «Servicios». «Confirmar» en lote ya lo hacía bien. La prueba de API de «Abrir en el formulario» falla sin el código. Falta una prueba que registre ese DTE y compruebe el rubro «servicios» del SAT-2237 y la columna del libro.
- CT-TER-A, correcto: terceros + sin tercero = mayor, porque las tres consultas usan las mismas sumas (`inicialDe`, `debeDelRango`, `haberDelRango`) y solo partidas contabilizadas hasta el corte. Usa `tercero_id is null`, no el tercero visible. Pruebas que pide el diseño (§9 A) y faltan: (a) P-14, que un embargo sin permiso no salga en «Sin tercero» y que el total cuadre con el mayor para los dos usuarios (`contabilidad-embargos-reservados.api.prueba.ts` no revisa `sinTercero` ni `saldoDelMayor`); (b) una nota de crédito de Bancos a Clientes; (c) por API, una cuenta con `pideTercero` en verdadero y líneas con y sin tercero a la vez.
- CT-TER-A2: el diseño pedía comprobar en la demo que la empresa A muestra Q134,400.00 sin tercero y cuadra con el mayor. No encontré esa comparación en `servidor/src/demo/oficina`. Conviene sumarla en DEMO-6e o verla en el segundo recorrido.
- Auxiliar: si lo anterior al rango no tiene tercero y su Debe y su Haber se anulan entre sí, `sinTercero` sale nulo y no hay aviso, aunque el saldo de cada tercero siga incompleto. Es un caso raro y el diseño solo pide avisar con debe, haber o saldo.
- Entraron O5, O9, O10, O11 y C18, que el representante dejó en «Después» o solo en el guion. No cambian cálculos ni textos fiscales, pero hay que anotarlo como adelanto y ajustar el guion: Cuadraturas ya enseña las cuentas comparadas y la ficha de compra ya tiene «Ver partida».
- O5: `comparadas` muestra el saldo de los auxiliares de Planilla, Inventarios y Cultivos sin mirar `montosReservados` (diseno-planilla.md, §29 b y punto f). No revela nada nuevo: si cuadra, es la misma cifra del Mayor que ese permiso ya deja ver, y las diferencias ya se mostraban. Conviene que `seguridad` lo confirme.
- O9: la partida ahora da el nombre del tercero, también el neto de cada trabajador, a quien tenga `contabilidad.partidas.ver`. Es coherente con diseno-planilla.md (entrar a Contabilidad es un permiso que la empresa da a propósito) y el embargo sigue oculto, también en la auditoría. Falta una prueba de API que exija el nombre en una línea que no sea reservada.
- O3 y O8, textos fiscales leídos: correctos. Se conservan los avisos de medicamentos y vehículos, prorrata y DUCA, vinculación de exportadores, neto negativo, nombres de casillas sin confirmar y «verifique que no hayan cambiado». Ajuste opcional: en el SAT-2046 decir «el 5 % de sus ingresos del mes (ventas y servicios)», como ya dice la sección de cifras, en vez de «ventas».
- C11: el mensaje de los 36 caracteres quedó en Libro de compras y Libro de ventas. Las bajas de Activos fijos y los cobros de Cuentas por cobrar conservan otro mensaje o el genérico.
- C5: «Completar» en la ficha abre la Bandeja entera, no el documento; con varios pendientes hay que buscarlo. Además, si los tres conteos dan cero, «Nuevo pago» queda solo con la frase anterior.
- O10: la glosa lleva el concepto que tenía el movimiento al registrarse. Si luego se reclasifica, la partida original conserva el nombre viejo; es correcto porque la reclasificación hace su propia partida.
- O4: la columna fija del total lleva fondo propio, por lo que en el Libro de ventas las filas de anexo pierden su tono en esa celda. Es solo estético.

### DEMO-6d

- En celular, si la persona ya está en Inicio y toca «Guía de inicio», la ruta no cambia y el menú lateral queda abierto: DisenoPrincipal.vue solo lo cierra al cambiar fullPath, así que la guía aparece debajo. Ya pasaba antes, pero ahora es el camino normal para ver la guía cumplida. Conviene cerrar el menú y llevar el foco o el desplazamiento a la guía.
- Quien tenga terceros.ver y solo permisos como proveedores.eliminar, terceros.proveedores.importar, cuentas-por-pagar.condiciones.importar o cuentas-por-pagar.pagos.ver ya no ve en el menú Proveedores, Categorías o Plazos. La ruta sigue abierta y la lista de permisos es exactamente la que decidió el representante; no encontré un rol de la demo en ese caso. Conviene valorar sumar los permisos de importar y exportar propios de cada pantalla.
- GuiaDePrimerosPasos.vue: la rama plegada («su empresa está lista. Ver la guía») ya no se alcanza desde Inicio, porque un grupo listo solo llega cuando se pidió la guía y entonces sale desplegado. Queda código muerto, con su comentario y sus pruebas.
- docs/modulos/diseno-ayuda.md, línea 60, todavía dice que la tarjeta va encima de «Accesos rápidos». La corrección solo está más abajo, en la línea 101.
- Al omitir el último paso pendiente, el grupo desaparece de inmediato, sin mensaje, y se pierde el foco del teclado. Para deshacerlo hay que saber que se abre desde «Guía de inicio».
- PanelInicio, TarjetasDeAcceso y TodasLasPantallas no tienen prueba de su HTML (bloques cerrados, cuenta de pantallas, título según haya bloques o no). Solo están probados el reparto, el menú y la guía.
- No corrí la aplicación ni las pruebas: lo de 360 px, teclado y modo oscuro lo revisé solo leyendo las clases y el HTML (details/summary nativo, foco visible global, variantes dark). Falta verlo en el navegador, como ya anota el documento.

## Segundo recorrido (2026-12-24)

Se citan con un 2 delante: 2F (finca), 2C (comercio) y 2O (oficina). Los hallazgos altos del primero quedaron resueltos a la vista, salvo O4 en el Libro de ventas.

### Finca (segundo recorrido)

- **2F1. Alta.** «Registrar el retiro» no hace nada, con cualquier monto (probé 11013.66, 0 y -5): ni confirmación, ni mensaje, ni solicitud al servidor. En consola sale «e.trim is not a function». Se esperaba la confirmación y el retiro, o el error bajo el monto. Sin retiro no se puede pagar en efectivo, repartir ni sacar Recibos para firmar. Causa: el campo tipo="number" entrega un número y edicion-de-retiro.ts llama monto.trim() (cliente/src/modulos/planilla/composables/pagos/edicion-de-retiro.ts:60 y 73, con CampoTexto en VentanaDeRetiroNuevo.vue). No escribí la prueba porque la tarea pedía no cambiar el árbol; tendría que pasar monto como número, no como texto. Captura 57-retiro-valido.png. _Pasos:_ fincaduena: Planilla, Pagos y retiros, Retirar efectivo. Escribir 11013.66, elegir custodio y tocar «Registrar el retiro».
- **2F2. Alta.** El guion se traba en la cuadrilla: Riego se paga por hora y la propuesta viene sin horas, así que «Guardar» está apagado con «Faltan las horas de Riego». Ni el guion ni la hoja lo mencionan. Frente al cliente hay que adivinar la cantidad; la carga y la hoja suponen 8. Se esperaba que la hoja lo dijera (por ejemplo, «3) Poner 8 horas a Riego») o que ya vinieran puestas. Captura 03-cuadrilla.png. _Pasos:_ fincacaporal a 360 px: abrir El día de la cuadrilla y seguir los pasos 1 y 2 de la hoja.
- **2F3. Media.** Las cifras de «después» de T-1 de la hoja no aparecen. Tras guardar el día, el aviso pasa a 112 labores (la lista ya trae las 2 del 24/12), pero el estimado sigue en Q137,661.11 y el total en Q175,479.21; la hoja dice Q139,426.00 y Q177,244.10, «suben Q1,764.89». El 24/12 es asueto y ese trabajo no entra en el estimado, como dice «Cómo se estima». La hoja calcula como día normal y no avisa. Infiero, sin probarlo, que un lunes normal (4/1/2027) sí sube. Captura 29-t1-costos.png. _Pasos:_ Guardar el día 24/12 en la cuadrilla. Luego fincaduena: Ciclos, T-1, Costos.
- **2F4. Media.** Pagar por transferencia parece no hacer nada: se confirma, la ventana se cierra y el motivo («Berta Cedral Tamarindo no tiene cuenta bancaria registrada: pague en cheque o en efectivo») queda al final de la página, fuera de la vista a 1366x768. Además, la confirmación se ofrece aunque falten las cuentas, el motivo nombra solo a una persona, no hay chequeras y el efectivo está roto: en esta demo la planilla aprobada no se puede pagar. Captura 60-pagado.png. _Pasos:_ fincaduena: Planilla 9-2026 aprobada, Pagar, pestaña Transferencia, Pagar, confirmar.
- **2F5. Media.** Documentos por pagar no muestra cuánto se debe. La hoja manda leer «Por pagar Q10,000.00», pero salen 25 facturas, casi todas pagadas, sin total; la única con saldo (Insumos Tamarindo, además «Vencido») es la sexta y hay que buscarla. Captura 49-porpagar.png. _Pasos:_ fincaduena: Inicio, Documentos por pagar, con los filtros por omisión.
- **2F6. Baja.** La dueña no tiene «Planillas» ni «Cosechas» en «Lo de todos los días», y sí «Empresas» y «Parcelas». Además, la tarjeta «El día de la cuadrilla» dice «Planilla», pero en su menú lateral está bajo Cultivos. _Pasos:_ Entrar como fincaduena y comparar las tarjetas de Inicio con los menús Planilla y Cultivos.
- **2F7. Baja.** A fincaoficina, que no puede aprobar (no tiene el botón), la planilla le dice «Revise los recibos y apruebe la planilla.» Se esperaba que dijera que falta que la apruebe otra persona. Captura 20-oficina-planilla.png. _Pasos:_ fincaoficina: abrir la planilla 9-2026 en estado Calculada.
- **2F8. Baja.** En la ventana Cobrar, presionar Escape con la lista «Motivo de control» abierta cierra toda la ventana y no solo la lista. _Pasos:_ Mostrador, agregar Papaya, Cobrar, abrir «Motivo de control» y presionar Escape.
- **2F9. Baja.** Al buscar cliente dice «1 clientes encontrados». _Pasos:_ Mostrador, Cobrar, Elegir cliente, escribir «Aco».
- **2F10. Baja.** El comprobante de venta todavía muestra «90.00 x Q 55.00»; lo decidido para F13 era quitar los ceros de sobra. El nombre de quien vendió sí quedó bien. _Pasos:_ Completar la venta de 90 cajas en el Mostrador.
- **2F11. Baja.** La insignia «Costo repartido por superficie» se parte en cuatro líneas dentro de un óvalo y el texto se sale del fondo, en pantalla y en el PDF. Se ve descuidado justo en la vista de la ganancia de M-1. Captura 27b-rentab-full.png. _Pasos:_ Ciclos, M-1, Ver rentabilidad, bajar a «Rentabilidad por parcela».
- **2F12. Baja.** El aviso de la pantalla dice que los recibos sin aprobar salen como «vista previa», pero el PDF dice «PROYECTO». _Pasos:_ Planilla del período con la planilla Calculada: leer el aviso e Imprimir recibos.

Sin probar: Reparto de efectivo, entrega y «Recibos para firmar» con un retiro abierto: los bloquea el error del retiro. Pago con cheques (no hay chequeras) y una transferencia exitosa (no hay cuentas bancarias de trabajadores; no las creé). El mismo patrón del retiro (campo numérico seguido de .trim()) en otros formularios: hay muchos campos tipo="number" y solo confirmé el retiro. En Cobrar, el envío incompleto no dio ese error. Conviene revisarlo y agregar la prueba en el cliente. Pruebas automáticas: no escribí ninguna porque la tarea pedía no cambiar el árbol. Excel: generé rentabilidad y planilla del período, pero solo revisé el contenido del de rentabilidad. Impresión: vista con el PDF del programa o la impresión de Chromium, no en papel. Compartir solo copió el texto. Celular real por cable o https; la pasada a 360 px fue emulada. Modo oscuro en ventanas (Cobrar, Aprobar), recibo abierto y Datos patronales. Fechas futuras o en meses cerrados, anulaciones y recargar a mitad de un pago. El guion con la fecha del 4/1/2027 (asueto pagado y cifras de esa fecha).

### Comercio (segundo recorrido)

- **2C1. Alta.** Al recibir la compra en vivo de cemento, Arrancar sugiere y deja ya elegido el artículo «Llave de chorro», aunque la línea de la factura dice «Cemento (saco)». El cliente lo ve dos veces («Artículo sugerido: Llave de chorro» y el campo prellenado). Si quien enseña solo escribe 10, entran 10 llaves de chorro y la existencia deja de cuadrar con la hoja. Ni la hoja ni el guion avisan. Se esperaba el artículo de la descripción, o ninguno. Causa leída en inventarios/infraestructura/persistencia/consultas-por-recibir.drizzle.ts: propone lo último recibido con el mismo concepto y proveedor, y «Mercadería para la venta» agrupa todos los artículos. Capturas 30-por-recibir.png y 32-recepcion.png. _Pasos:_ tiendadueno: Registrar factura de Distribuidora Tamarindo, VIVO-1, concepto «Mercadería para la venta», descripción «Cemento (saco)», Q806.40. Inventarios, Por recibir: marcar la línea y «Recibir lo marcado».
- **2C2. Media.** Cada venta del Mostrador exige «Motivo de control» y el botón «Cobrar» queda apagado hasta elegirlo. Ni el guion ni la hoja dicen cuál elegir. Las opciones son «Contingencia: no hay forma de facturar ahora», «Pendiente de factura electrónica» y «Otro motivo», así que quien enseña decide delante del cliente. Sugiero que la hoja diga «Pendiente de factura electrónica». Capturas 09-cobrar.png y 10-motivos.png. _Pasos:_ tiendacajera: Mostrador, 2 cementos y 3 focos, «Cobrar Q 256.00».
- **2C3. Baja.** Las cantidades siguen con ceros de sobra: «2.00 x Q 95.00» en el comprobante que se entrega, «Hay 128.00 u» en el Mostrador y «7.00» en el Kardex. El representante decidió quitarlos (parte 6a, F13 y C16); el nombre de la persona sí quedó. _Pasos:_ Cualquier venta en el Mostrador; ver el comprobante y los productos.
- **2C4. Baja.** El mismo proveedor sale como NIT «99999000118» (selector de Nuevo pago y ficha de la compra) y como «9999900011-8» (comprobante de pago y Saldos por proveedor). En el mismo minuto del guion parecen dos NIT distintos. _Pasos:_ Pagar la factura de Distribuidora Tamarindo y comparar el selector con el comprobante impreso.
- **2C5. Baja.** El Kardex impreso en carta parte «Documento» y «Bodega» en 3 o 4 renglones: el cemento ocupa 5 hojas, con unas 12 a 15 filas por hoja. Archivo 17-kardex.pdf. _Pasos:_ Kardex de Cemento desde el 01/08/2026, Imprimir.
- **2C6. Baja.** Recargar el Mostrador vacía la venta armada sin aviso («La venta está vacía»). _Pasos:_ Agregar un producto y recargar la página.
- **2C7. Baja.** A 360 px la barra inferior dice «2 en la venta» con 5 unidades (2 cementos y 3 focos): cuenta renglones y se lee como artículos. Captura m05b-venta-vista.png. _Pasos:_ Mostrador a 360 px, 2 cementos y 3 focos.
- **2C8. Baja.** La hoja pide «Cuenta Q455.00», pero el cierre se cuenta por denominaciones y no hay un campo de total. Conviene que la hoja traiga el desglose: 2 de 200, 1 de 50 y 1 de 5. _Pasos:_ tiendacajera: Caja, «Contar y cerrar el turno».

Sin probar: Venta al crédito, devoluciones, perdonar y castigar: no están en el guion. Registrar la compra, recibirla y pagarla de principio a fin a 360 px: a 360 px solo abrí esos formularios. Celular real por USB o https: la pasada a 360 px fue emulada. Botón «Compartir» del comprobante e impresión en impresora térmica real. Los PDF se generaron desde Chromium. Excel de reportes distintos de Ventas por producto. Completar y autorizar la compra VIVO-1 desde la Bandeja (llegué hasta la pantalla). Inicio de sesión con demasiados intentos: en la primera entrada de la cajera el servidor respondió 429 y unos 8 segundos después no vi ningún mensaje en pantalla. No lo confirmé ni lo forcé, porque la demo es compartida. No escribí pruebas automáticas para el artículo sugerido: el encargo pedía no cambiar el árbol.

### Oficina (segundo recorrido)

- **2O1. Alta.** O4 sigue sin resolver en el Libro de ventas. A 1366 px la columna fija de la derecha es «ANEXO: NOTAS DE ABONO» y no «Total». El cliente ve Q 0.00 en cada fila y en «Totales del período», con Q44,800.00 vendidos; Gravadas, IVA y Total quedan escondidos. Pasa en A, B y C y en modo oscuro. Causa: TablaDelLibro.vue (líneas 53, 65 y 107) fija la última columna. _Pasos:_ oficinacontadora, Jocotal, Libro de ventas, noviembre de 2026, ventana de 1366x768. Capturas 11-libro-ventas.png y 45-C-ventas.png.
- **2O2. Alta.** Se ve un código interno en la glosa de los pagos a proveedores: «Pago 9 a proveedor (nota_de_debito)». Sale en Partidas, donde se busca la partida de planilla, y en las páginas del Libro Diario impreso. Se esperaba «(nota de débito)» o el nombre del proveedor. Origen: servidor/src/modulos/contabilidad/dominio/hechos/reglas/cuentas-por-pagar-pagos.ts:89. _Pasos:_ Contabilidad, Partidas; o Impresión de libros, Ver copia de prueba del Diario. Capturas 23-partidas.png y 38-diario.pdf.
- **2O3. Alta.** Registrar tarde una factura de un mes ya cerrado descuadra ese mes. La factura de Q112.00, emitida el 15/11 y registrada con noviembre cerrado, va al libro de diciembre y su partida queda el 01/12. Cuentas por pagar la cuenta desde noviembre: Cuadraturas al 30/11 da auxiliar Q20,122.00, Mayor Q20,010.00 y diferencia Q112.00, y el cierre pide motivo. Al 24/12 cuadra. La anulé el 24/12 y la diferencia al 30/11 seguía; no medí el 30/11 antes de anularla. El mensaje del cierre además escribe «Q -20010.00», sin separador de miles. _Pasos:_ Cerrar noviembre; Ingreso de facturas, registrar una FACT con emisión 15/11/2026 y destino Cuentas por pagar; reabrir noviembre o abrir Cuadraturas con corte 30/11/2026. Capturas 106-cuad-2026-11-30.png y 105-recierre.png.
- **2O4. Media.** En modo oscuro «Todo cuadra al 30/11/2026.» no se lee: texto verde muy claro sobre fondo casi blanco. Es el mensaje del minuto 14. Causa: se usa dark:bg-campo-950/40 y estilos.css solo define campo hasta 900. La misma clase aparece en otros componentes (cobros, saldos, depósitos, balance, ganadería, parcelas), que no abrí. _Pasos:_ Sistema en modo oscuro; Contabilidad, Cuadraturas, corte 30/11/2026, Ver reporte. Captura 74-d-cuad.png.
- **2O5. Media.** El Libro de compras en PDF, en borrador y emitido con folios, corta los números de documento: «2026-11-ARR…», «2026-11-SER…», «2026-11-SUM…». Es un libro legal y el número queda incompleto. Las fechas salen además como 2026-11-02. _Pasos:_ Libro de compras, noviembre, «Ver borrador (PDF)» o «Emitir con folios». Archivos 66-compras-borrador.pdf y 101-emitido.pdf.
- **2O6. Media.** El guion pide «recibos y su partida», pero la ficha de la planilla no tiene «Ver partida» ni enlace, ni siquiera en la pestaña Costo, y la hoja no dice cómo encontrarla. Hay que ir a Contabilidad, Partidas, y buscar «Planilla 2026-4 (ordinaria)», que además no coincide con el nombre «4-2026» de la planilla. _Pasos:_ Planilla, Planillas, 4-2026 · Ordinaria; revisar las cinco pestañas.
- **2O7. Media.** En las tres empresas de la oficina, «Lo de todos los días» empieza con «El día de la cuadrilla» y «Planillas». Una oficina contable no anota cuadrillas, y B y C no usan Planilla, que el guion pide no abrir. Se asoma lo de finca en la primera pantalla. _Pasos:_ Entrar como oficinacontadora y elegir cualquiera de las tres empresas. Capturas 02-inicio-A.png, 40-C-inicio.png y 51-m-inicio.png.
- **2O8. Baja.** Después de registrar todos los DTE, la pestaña Pendientes dice «Todavía no hay DTE de la SAT. Aquí aparecerán los documentos que se carguen...». Es falso: hay 3 registrados. _Pasos:_ Bandeja de la SAT, Marcar todas, Confirmar, Registrar. Captura 92-lote-hecho.png.
- **2O9. Baja.** La nota del recibo de sueldo mensual dice «Q 6,000.00 al mes ÷ 30 días» junto al importe 6,000.00: esa división da 200, no 6,000. Le falta «× 30 días». _Pasos:_ Planilla del período, 4-2026, Imprimir recibos. Captura 22-recibos-1.png.
- **2O10. Baja.** «Planilla del período» abre en la complementaria 5-2026 (aguinaldo, Q3,409.32) y no en la de noviembre de Q10,207.34. Si de ahí se imprimen los recibos, salen los del aguinaldo. _Pasos:_ Planilla, Planilla del período, sin elegir planilla. Captura 21-planilla-periodo.png.
- **2O11. Baja.** La hoja habla de empresas A, B y C sin decir cuál es cuál, y el selector las ordena Librería (C), Jocotal (A), Llovizna (B). _Pasos:_ Comparar la hoja con el selector de empresa. Captura 03-selector.png.
- **2O12. Baja.** Detalles de texto: «Provision bono 14» y «Provision vacaciones» sin tilde en Cuadraturas; fechas 2026-08-01 y «2026-11» en la glosa de apertura y en el rechazo del definitivo; el NIT sale como 99999000037 en libros y como 9999900003-7 en el balance y los recibos. _Pasos:_ Cuadraturas; Libro Diario en copia; «Imprimir en definitivo»; comparar Libro de compras con el balance impreso.
- **2O13. Baja.** Registrar factura no marca Serie como obligatoria (sin asterisco ni resalte), aunque al guardar dice «Un documento del libro necesita la serie». Con total 0 o negativo sale «"Total" debe ser un monto en centavos positivo» arriba, sin señalar el campo. _Pasos:_ Ingreso de facturas, Registrar a mano, dejar Serie vacía y pulsar Registrar; poner 0 en Total. Captura 93-manual-112.png.
- **2O14. Baja.** En Cuadraturas, el botón «Imprimir» se monta sobre la tarjeta del filtro, que además queda pegada al subtítulo. _Pasos:_ Cuadraturas a 1366 px. Captura 30-cuadraturas.png.

Sin probar: Celular real por cable USB o https: solo Chromium a 360 px con emulación táctil. Modo oscuro a 360 px y en las pantallas fuera de Inicio, bandeja, libro de ventas, balance, cuadraturas, cierre, SAT-2237 y la ficha de planilla. Impresión en definitivo con éxito (rango solo de meses cerrados), habilitación de hojas, «Corregir el último folio» y las copias del Mayor, Inventarios y Estados Financieros. Eliminar un documento (solo anulé) y reversar o anular partidas. Crear o calcular algo como oficinaauxiliar u oficinaayudante: solo revisé qué ven y a qué no entran. Importar desde Excel. Las exportaciones las revisé leyendo el archivo, sin abrirlo en Excel. Impresión en papel; los PDF los revisé por texto y la primera página renderizada. Recargar a mitad de un proceso. La demo con la fecha real del 4 de enero de 2027 y la comprobación de la hoja en esa fecha. Cronometrar el guion con una persona presentando.

### Observaciones menores de DEMO-6g

- Reportes «Cierres de caja» y «Faltantes y sobrantes» (servidor/src/modulos/cuentas-por-cobrar/aplicacion/reportes-de-ventas/reportes-de-caja.ts): con `reportes-de-ventas.ver` y sin `arqueos.ver-esperado` se ven el esperado, la diferencia y el motivo de los turnos ya cerrados, lo mismo que este paso acaba de tapar en la auditoría. No lo introduce DEMO-6g y el diseño lo prevé (diseno-ventas-y-caja.md §15.1: el reporte lleva esperado, contado y diferencia, con su propio permiso). Solo cubre turnos cerrados y cajas dentro del alcance, por eso no lo subo a medio. Pero queda incoherente con S-18, que oculta también la foto del turno cerrado en su resumen. Conviene preguntar al representante del usuario si esos dos reportes deben pedir también `arqueos.ver-esperado` cuando la caja cuenta a ciegas, o dejar escrito que `reportes-de-ventas.ver` es permiso de supervisión y no se da a quien cuenta.
- La revisión del cierre contable se guarda con los textos que vio quien cerró: si ve las fichas, quedan el nombre del trabajador y la causa de su salida en `contabilidad.periodos.revision` y en la auditoría de `contabilidad.periodos` (cerrar-periodo.ts y reabrir-periodo.ts). Revisé los lectores: `ListarPeriodos` no devuelve la revisión y ningún lector de `core.auditoria` entrega ese recurso, así que hoy no se fuga. Para que no ocurra mañana: guardar siempre el texto sin nombres, o declarar `contabilidad.periodos` recurso sensible antes de agregar una pantalla que lo muestre.
- `motivoDeDiferencia` sí sale en la lista y la ficha de arqueos ciegos (consultas-de-arqueos.drizzle.ts, `aDto`), mientras que la auditoría ahora oculta el motivo. Es texto libre de quien contó, que en un arqueo ciego no conoce la diferencia; solo revelaría algo si lo escribe alguien con `ver-esperado`. Es anterior a este paso.
- PermisoDeVerFichasEnAutorizacion (servidor/src/modulos/planilla/infraestructura/permiso-de-ver-fichas-en-autorizacion.ts) copia la lógica de PermisoDeMontosEnAutorizacion con otra clave. Las dos son correctas, pero conviene una sola clase con el permiso por parámetro, para que un cambio de reglas no deje una atrás.
- Pruebas: la de la API cubre el cierre del turno en la auditoría, pero no la reapertura ni la anulación de un arqueo, que también guardan lo esperado. Las de Cuadraturas prueban el permiso y el alcance por separado, no la ruta de Cuadraturas completa con un usuario que tiene `reportes.ver` y no `planilla.trabajadores.ver`. Por lectura del código ambos casos quedan cubiertos.
- Comprobado sin hallazgo (solo lectura del código, sin correr pruebas): el filtro usa los permisos reales de quien pide (roles, directos, acceso total y soporte), y la pantalla y la exportación comparten el mismo caso de uso; los demás lectores de `core.auditoria` no leen turnos ni arqueos; `sinDeclarar` no llega a quien cuenta a ciegas, porque los medios declarados en cero o en blanco se quitan antes; el mensaje de confirmación del cierre no dice resultado si la diferencia viene nula; los nombres pasan por la RLS de `trabajadores` (empresa, localidad y grupo de pago) y quien ve la ficha sigue viendo nombre y causa; el costo estimado devuelve solo las labores de la siembra pedida, menos datos que antes entre módulos.
- Reparto de centavos: correcto según el código leído; no corrí pruebas. Planilla se queda solo con las labores pedidas antes de redondear, así que las partes suman siempre el total de la siembra redondeado una vez, con cualquier orden de ids. La prueba nueva falla sin el filtro (1,945 en vez de 1,944 en el caso b/a, y además devolvería la labor ajena). Las líneas de abajo son menores y no frenan la unión.
- servidor/src/demo/hoja/carga-completa.prueba.ts no se tocó: el estudio decía que ya puede exigir 124,424.46 exactos con el lunes 4-1-2027. El estimado estable solo queda protegido por la prueba con dobles del caso de uso, no en la carga de la demo.
- servidor/src/modulos/planilla/aplicacion/casos-uso/dias-de-cuadrilla/costo-estimado-de-labores.prueba.ts pide una sola labor. Falta un caso con varias labores pedidas, más una ajena entre ellas, que compruebe que la suma es el total exacto en cualquier orden. Hoy esa propiedad solo la cubre la prueba del dominio.
- cliente/src/modulos/cuentas-por-cobrar/composables/usar-arqueo-del-turno.ts: `cerrarTurno` ahora espera los catálogos antes de pedir la confirmación, y `cerrando` sigue en falso mientras tanto. Con la red lenta, un doble toque puede pedir dos confirmaciones. El servidor no cierra dos veces.
- servidor/src/modulos/planilla/infraestructura/permiso-de-ver-fichas-en-autorizacion.ts consulta los permisos con otra conexión del grupo mientras la transacción está abierta. Es el mismo patrón que ya usan Ventas e Inventarios. La clase no tiene prueba propia (rol, permiso directo, acceso total y soporte).

## Respuesta del representante del usuario sobre el segundo recorrido (2026-12-24)


Todo queda **decidido** y nada se escala. Leí el código y los documentos; no corrí la aplicación ni pruebas. Ninguna decisión lleva migración, permiso ni configuración nuevos, y ninguna cambia un cálculo.

### 1. 2F6 y 2O7: qué destaca Inicio

**Regla general** (en `cliente/src/modulos/core/menu/accesos-de-inicio.ts`):

1. **Primero el trabajo diario.** Son los módulos con `ordenEnInicio` menor de 9000. Los demás (Terceros, Parcelas, Empresas, Cuenta y los que no tienen orden) solo llenan lugares que sobren.
2. **La marca es la ronda.** Entran todas las de marca 1, luego las de 2 y luego las de 3; dentro de cada ronda manda `ordenEnInicio`. Siguen los topes de dos por módulo y 10 tarjetas.
3. **«El día de la cuadrilla» se destaca solo con un módulo de campo activo** (`cultivos` o `ganaderia`), con `destacada` como función. Sin ellos sigue en el menú y en «Todas las pantallas».
4. **El nombre y el lugar de la tarjeta salen del módulo donde el menú muestra la pantalla.** Con Cultivos activo, la cuadrilla dice «Cultivos» y va junto a Ciclos y Cosechas.

**Marcas que cambian:** Planilla pasa de `ordenEnInicio` 100 a **750**, y la Bandeja de la SAT de marca 2 a **3**. Lo demás queda igual.

| Empresa, su dueño | Tarjetas esperadas |
|---|---|
| Finca | El día de la cuadrilla, Ciclos, Cosechas, Mostrador, Por cobrar, Existencias, Documentos (compras), Documentos por pagar, Planillas, Cuentas bancarias |
| Comercio | Mostrador, Por cobrar, Existencias, Documentos (compras), Bandeja de la SAT, Libro de ventas, Documentos por pagar, Cuentas bancarias; sobran dos lugares: Clientes y Empresas |
| Oficina (A, B y C) | Documentos (compras), Bandeja de la SAT, Libro de ventas, Documentos por pagar, Planillas, Cuentas bancarias, Partidas, Balance general; sobran dos lugares: Clientes y Empresas |

- «Planillas» sigue en B y C porque los módulos se activan por cuenta. Ya no es la primera, y el guion no la abre.
- El caporal no cambia: con 10 pantallas o menos salen todas.
- **Pruebas:** las tres listas de la tabla, y ajustar las que hoy esperan la cuadrilla sin módulo de campo o con el nombre «Planilla».

**Por qué:** nada general debe suponer un rubro. Corrige mi tabla del primer recorrido.

### 2. 2C1: artículo sugerido al recibir

**Por descripción, y si no hay coincidencia, ninguno. Nunca «el último» solo por concepto y proveedor.** Orden:

1. El último artículo recibido de ese proveedor, con ese concepto **y la misma descripción**. Así recuerda cómo le llama cada proveedor a su producto.
2. Si no hay, el artículo **activo** cuyo nombre es igual a la descripción, solo si hay **uno**.
3. Si no, vacío: no sale «Artículo sugerido» y la persona elige.

- Las descripciones se comparan sin distinguir mayúsculas ni espacios de sobra. No se usan parecidos. Una línea sin descripción no sugiere nada.
- Va en `consultas-por-recibir.drizzle.ts`; corregir también la frase de `diseno-inventarios.md:697`.
- **Pruebas:** mismo concepto y proveedor con otra descripción (ninguno o el del nombre, nunca el último); misma descripción (el anterior); dos artículos con el mismo nombre (ninguno).
- **Hoja:** «Revise que diga Cemento (saco) y ponga 10».

**Por qué:** un artículo equivocado ya elegido descuadra la existencia y el costo; elegirlo a mano toma un toque. No lleva configuración porque es una propuesta que se puede cambiar.

### 3. 2C2: motivo de control

- **Guion y hoja, comercio y finca:** «En *Motivo de control* elija **Pendiente de factura electrónica**». Es el que ya usan la carga y la prueba del guion.
- **Se dice:** «Mientras se conecta el certificador, la factura se emite aparte».
- **No se preselecciona:** el motivo es una declaración de quien vende (S-27).

### 4. 2C3 y 2F10: ceros

**No se cambia nada: «2.00 x Q 95.00», «Hay 128.00 u» y «90.00» están bien.** El usuario fijó el 2026-10-04 que montos y cantidades llevan **como mínimo 2 decimales** (`ARQUITECTURA.md:949`). Mi decisión sobre F13 y C16, «sin ceros de sobra», la contradecía y queda corregida: solo se quitan los que pasan de dos («90.0000»), y eso ya está hecho.

### 5. 2F4: pagar la planilla por transferencia

**Entra, en chico:**

- El motivo del rechazo se ve **sin desplazarse**, junto al botón «Pagar» de la barra fija. No se repite abajo.
- El mensaje nombra a todos: «3 personas no tienen cuenta bancaria registrada: A, B y C. Pague en cheque o en efectivo, o registre sus cuentas». Con más de tres: «A, B, C y 9 más». El servidor junta los faltantes antes de rechazar; el código de error no cambia.
- **Demo:** no se inventan cuentas de los jornaleros; en una finca se paga en efectivo. El guion no paga la planilla. Si preguntan, se enseña «Retirar efectivo», ya arreglado 2F1.
- **Después:** avisar quién no tiene cuenta antes de confirmar.

### 6. 2F5: cuánto se debe

**Guion y hoja; el producto no cambia ahora.**

- En el minuto 17–18 de la finca se abre Cuentas por pagar → Reportes → **«Saldos por proveedor»**, que ya trae los totales. La hoja dice «Saldos por proveedor: Por pagar Q10,000.00». Quien lo programe confirma la cifra en esa pantalla.
- **Después:** en Documentos por pagar, abrir con «Solo con saldo» y mostrar el total. El servidor ya admite el filtro; el total necesita una consulta nueva.

### 7. 2O6: la partida de la planilla

**Entra.**

- En la ficha de la planilla va `EnlaceAPartida` con `origen="planilla.planillas"`, el mismo componente de la ficha de compra. Si no hay partida o permiso, no sale.
- La glosa nueva dice «Planilla **4-2026** (ordinaria)», como en Planilla; igual el motivo de anulación (`planilla-aprobada.ts:30` y `:50`). Las partidas ya hechas no se tocan.
- **Guion, 10–12:** «Recibos y, en la misma ficha, Ver partida».

### 8. 2O10: planilla que abre el reporte

**Hoja; el producto queda igual.** Abrir la más reciente es lo razonable. La hoja dice «En *Planilla del período* elija la **ordinaria** del último mes», con su número y su total leídos de la demo. No la complementaria del aguinaldo.

### 9. 2C6: recargar el Mostrador

**Entra solo el aviso.** Con algo en la venta sin cobrar, el navegador pregunta antes de recargar o cerrar (`beforeunload`). Con la venta vacía o ya cobrada no pregunta. No se guarda la venta en el equipo, porque Arrancar no guarda datos sin conexión. Conservarla al recargar: Después.

### 10. Bajos

**Entran ahora:**

| Hallazgo | Qué queda |
|---|---|
| 2F7 | A quien no puede aprobar: «Revise los recibos. Falta que la apruebe otra persona.» |
| 2F9 | «1 cliente encontrado» |
| 2F11 | La insignia no se parte dentro del óvalo, en pantalla ni en PDF |
| 2F12 | El aviso de la pantalla dice «PROYECTO», igual que el PDF |
| 2C4 | `formatearNit` en el selector de Nuevo pago y en la ficha de la compra |
| 2C7 | «2 productos en la venta», con su singular |
| 2C8 | Hoja: «2 de Q200, 1 de Q50 y 1 de Q5 = Q455.00» |
| 2O8 | «No hay DTE pendientes de registrar» cuando ya hay registrados. El texto actual queda solo si nunca se cargó ninguno |
| 2O9 | Mes completo: «Sueldo del mes completo», sin división. Los demás casos no cambian. Es una nota falsa en un recibo, contra la regla de F2 |
| 2O11 | Hoja: cada empresa con su nombre: Jocotal (A), Llovizna (B), Librería Madrugada (C) |
| 2O12, solo tildes | «Provisión bono 14» y «Provisión vacaciones» |
| 2O13, solo Serie | Asterisco de obligatorio cuando el documento la exige, con la misma condición del servidor |
| 2O14 | «Imprimir» no se monta sobre el filtro de Cuadraturas |

**Quedan para «Después»:**

- **2F8:** Escape cierra toda la ventana de Cobrar. Toca una pieza común y la venta no se pierde.
- **2C5:** anchos del Kardex impreso. El guion no lo imprime.
- **2O12, el resto:** fechas en glosas y rechazos, y NIT con guion en libros. El formato del libro lo confirma antes el contador.
- **2O13, el resto:** señalar el campo Total cuando es 0 o negativo.
- Lo marcado «Después» en 2F4, 2F5 y 2C6.

### 11. Lo que no decidí aquí

- **2F1, 2F2, 2F3, 2O1, 2O2, 2O4 y 2O5** no me los preguntaron. Mi criterio es que entran: rompen el guion, muestran una cifra que no coincide o avergüenzan.
- **2O3** (la factura tardía descuadra el mes cerrado) da una cifra equivocada. El `contador-guatemala` decide la fecha que manda en el auxiliar antes de programar. No se tocan meses ya cerrados.

**Escalar al dueño:** nada.

## Factura tardía (2O3): dictamen del contador (2026-12-24)


**Veredicto: correcto con ajustes.** La partida al 01/12 y el saldo de Cuentas por pagar (CxP) están bien. Está mal la comparación de Cuadraturas y del cierre: compara dos cifras con fechas distintas y llama «diferencia» a una partida conciliatoria. La regla ya estaba acordada en `diseno-contabilidad.md` §3.3 («las cuadraturas comparan por fecha contable; los documentos con `fecha_contable <> fecha_del_hecho` salen como partidas conciliatorias»), pero no se programó. Se arregla **sin migración**.

Leí código y documentos; no corrí pruebas. Las cifras de abajo salen de las reglas del código y del recorrido.

### 1. Por qué pasa

| Pieza | Fecha que usa | Dónde |
|---|---|---|
| Partida de la factura | `max(fecha del hecho, primer día abierto)` = 01/12. Guarda también `fecha_del_hecho` = 15/11 | `generador-de-partida.ts` |
| Auxiliar de CxP | Emisión (o inicio de la empresa) = 15/11, hasta el día de `anulado_en` | `cuentas-por-pagar/.../saldos-al-corte.sql.ts` (`documentosAlCorte`) |
| Mayor | `partidas.fecha <= corte`, solo `contabilizada` | `saldoAFecha`, `mayorAlCierre` |
| Comparación | Resta directa, sin conciliar | `dominio/cierre/cuadratura.ts` (`cuadrarConElMayor`) |

La explicación que ya existe no ayuda. `registrosTardios` solo cuenta partidas **del mes revisado** cuyo hecho es de un **ejercicio anterior**. Aquí la partida está en el mes siguiente y es del mismo año.

### 2. Cuál cifra es la correcta al 30/11

Las dos, porque responden preguntas distintas:

| Cifra | Qué dice | Juicio |
|---|---|---|
| CxP Q20,122.00 | Lo que se debía el 30/11, sabiendo lo que se sabe hoy | **Es la deuda real** (devengo) y la que coteja el proveedor |
| Mayor Q20,010.00 | Lo que se asentó y cerró en noviembre | **Es la cifra de los libros**; no se toca por detrás |
| Conciliatoria Q112.00 | Emitida en noviembre, asentada el 01/12 | Explica todo |
| Diferencia sin explicar | | **Q0.00** |

- **Ley.** El [Código de Comercio](https://www.icnl.org/?p=41870), art. 373, pide orden cronológico, sin alteraciones, y corregir la omisión al advertirla, con explicación. No obliga a reabrir el mes. Leí el artículo en un resumen de la copia de ICNL, no en el texto íntegro.
- **IVA.** Que vaya al libro de diciembre es consistente con el art. 20 de la [Ley del IVA](https://www.tse.org.gt/images/UECFFPP/leyes/decreto_27-92-iva.pdf): el crédito no reportado en su mes se admite en los dos períodos siguientes. No pude leer el PDF; el plazo lo confirmé solo en [fuente secundaria](https://livinginguatemala.com/es/tramites/visor-iva-sat/). El arreglo no toca el IVA.
- **Buena práctica.** Si el monto es importante, noviembre quedó con pasivo y gasto de menos. Hay dos salidas:
  - Reabrir el mes **antes** de registrar la factura.
  - Provisión manual al 30/11 y su reversa el 01/12: gasto Q100 contra «gastos acumulados por pagar», no contra Proveedores.

**No recomiendo** cambiar CxP a la fecha contable para que cuadre. Ocultaría una deuda real en saldos, antigüedad y estado de cuenta.

### 3. Regla exacta

Para cada cuenta y corte T:

`sin explicar = Mayor(T) + conciliatorias(T) − auxiliar(T)`, con Debe − Haber.

**Conciliatorias(T)** = suma de Debe − Haber en esa cuenta de las partidas automáticas que cumplan una de estas:

- **A. Asentada después.** Está `contabilizada` y `fecha_del_hecho <= T < fecha`. Cuenta aunque después se haya reversado, porque la reversa es otra partida.
- **B. Reversa asentada después.** Está `contabilizada`, el día real de la baja `<= T < fecha`. La fecha de la baja se toma de `hechos.fecha_del_hecho`, no de la partida, porque `cancelador-de-partidas.ts` la sube a la fecha de la original.
- **C. Cancelada después.** Es el alta de una compra; su partida está `anulada`, `fecha_del_hecho <= T`, y existe `libro-de-compras.documento_anulado` del mismo documento con `fecha > T`. El Mayor ya no la tiene en ningún corte y CxP la cuenta hasta el día antes de anularla. Se toma una vez por documento, porque un rearme puede dejar varias anuladas.

Condiciones:

1. Solo se compara lo que explica **exactamente**. El resto sigue como diferencia y pide motivo.
2. Un hecho `con_error` o sin partida **no** es conciliatorio: es un descuadre verdadero.
3. **C no aplica a la puente de compras de inventario.** Inventarios ya olvida las compras cuya partida se anuló (`compras-en-la-puente.sql.ts`); aplicarla crearía una diferencia falsa.
4. Alcance inicial:
   - A, B y C: Libro de compras, y pagos, ajustes y reintegros de CxP.
   - Solo A: altas de Bancos, Caja chica y Cuentas por liquidar.
   - Fuera hasta revisarlos uno por uno: kárdex de Inventarios, Cultivos, Activos fijos y Planilla. Tienen reglas de fecha propias.
5. No duplicar lo que ya explica `corregidoDespuesDe` (`deLoRecogido = true`).

### 4. ¿Pasa en otros lados?

| Caso | ¿Pasa? | Detalle |
|---|---|---|
| Nota de crédito o débito tardía | Sí | Misma regla; la de crédito, con signo contrario. Aplicarla a una factura no cambia el saldo del proveedor |
| Pago con fecha de un mes cerrado | Sí, en **dos** cuentas | Proveedores y Bancos. Bancos solo frena el mes conciliado, no el cerrado en Contabilidad |
| Ajustes y reintegros tardíos | Sí | Misma regla A |
| Factura con destino Caja chica o Cuentas por liquidar | Sí | En «Documentos por asignar» |
| Compra de inventario sin recibir | Sí | En Proveedores y en la puente |
| Pago tardío anulado sin inverso | No | CxP lo olvida en todos los cortes y su partida se cancela |
| Cheque posfechado cobrado antes de su fecha | Diferencia de otra causa | CxP lo rebaja al fin del mes conciliado; la partida va a la fecha del cheque. Queda fuera, pidiendo motivo |
| **Ventas y cobros** | **Hoy no** | No responde `saldos_de_auxiliares` y Contabilidad no asienta sus ventas: Clientes no se cuadra. Al conectarlo **pasará igual**, porque cuenta desde la emisión y admite retrofecha. La regla debe quedar en su diseño |

### 5. ¿La anulación posterior deja la diferencia?

**Sí.** Es lo que vio el recorrido. Factura registrada y anulada el 24/12:

| Corte | CxP | Mayor si la anuló el emisor (reversa 24/12) | Mayor si fue error de captura con diciembre abierto (partida anulada) |
|---|---|---|---|
| 30/11 | 20,122 | 20,010; conciliatoria 112 (A) | 20,010; conciliatoria 112 (C) |
| 01/12 a 23/12 | 20,122 | 20,122; cuadra | 20,010; conciliatoria 112 (C) |
| 24/12 | 20,010 | 20,010; cuadra | 20,010; cuadra |

**Hallazgo nuevo, más común que 2O3.** Una factura **normal** del 05/11, registrada a tiempo y anulada por error de captura el 10/12 con noviembre todavía abierto, también descuadra noviembre. Su partida se anula y CxP la sigue contando al 30/11. La cubre la regla C.

### 6. ¿Algún saldo que ve el usuario está mal?

| Lo que ve | ¿Mal? |
|---|---|
| Saldos de CxP al día de hoy | No |
| CxP al 30/11 con la factura vigente | No; el reporte ya avisa «se registraron después» |
| Mayor y balance de noviembre | Correctos como libros; les falta un pasivo de Q112. El contador decide si es importante |
| **CxP al 30/11 con una factura anulada por error de captura o que no es de la empresa** | **Sí, sobra Q112.** Esa deuda nunca existió. Si la anuló el emisor, es defendible: la factura estaba viva |
| Cuadraturas: «Hay diferencias… un hecho que no llegó a contabilidad» | **Sí**, causa equivocada |
| Cierre: motivo pedido y «Q -20010.00» | **Sí**, motivo sin razón y monto mal escrito |

### 7. Arreglo mínimo (sin migración)

1. **Consulta nueva en Contabilidad**, `conciliatoriasAlCorte(corte, cuentaIds)`, con la regla del §3. Devuelve partida, número, glosa, las dos fechas, tipo y monto por cuenta. Modelo a seguir: `corregido-despues.ts`. Lee `partidas`, `lineas_de_partida`, `hechos` y el registro de eventos.
2. **`cuadrarConElMayor`** recibe las conciliatorias y da `conciliatoriasCentavos` y `sinExplicarCentavos`. `diferencias` se filtra por lo **sin explicar**. La usan `VerCuadraturas` y `RevisorDeCuentas`, para que digan lo mismo.
3. **Pantalla:**
   - Columnas Auxiliares, Mayor, Asentado en otra fecha y Sin explicar.
   - Detalle por documento con enlace a su partida.
   - Encabezado: «Todo cuadra al 30/11/2026. Hay Q 112.00 de 1 documento asentado después».
   - No mostrar nombres de terceros.
4. **Cierre:**
   - Explicado por completo: `aviso` nuevo `cuadratura_con_conciliatorias`, sin motivo obligatorio.
   - Con resto: `cuadratura_con_diferencia`, `pide_motivo`, solo por el resto.
   - Texto sugerido: «Factura … del 15/11/2026, por Q 112.00, se asentó el 01/12/2026 porque noviembre estaba cerrado. Si es importante, registre una provisión al 30/11».
5. **Montos** con `montoLegible` y la palabra «acreedor» en vez del signo: «acreedor Q 20,010.00».

No cambian CxP, la fecha de la partida, el Libro de compras ni lo ya cerrado.

### 8. Pruebas con cifras

Base: Proveedores Q20,010.00 acreedor al 30/11, noviembre cerrado. Valores en Debe − Haber.

| # | Caso | Corte | Auxiliar | Mayor | Conciliatoria | Sin explicar |
|---|---|---|---|---|---|---|
| 1 | Factura Q112 del 15/11, registrada tarde | 14/11 | sin ella | sin ella | 0 | 0 |
| 2 | Igual | 30/11 | −20,122 | −20,010 | −112 | 0 |
| 3 | Igual | 01/12 | −20,122 | −20,122 | 0 | 0 |
| 4 | La 2, anulada por el emisor el 24/12 | 30/11 | −20,122 | −20,010 | −112 | 0 |
| 5 | Igual | 24/12 | −20,010 | −20,010 | 0 | 0 |
| 6 | La 2, anulada por error de captura el 24/12 | 30/11 y 23/12 | −20,122 | −20,010 | −112 | 0 |
| 7 | Igual | 24/12 | −20,010 | −20,010 | 0 | 0 |
| 8 | Factura a tiempo de Q112 del 05/11 (además de la base), noviembre abierto, error de captura el 10/12 | 30/11 | −20,122 | −20,010 | −112 | 0 |
| 9 | La 8 con noviembre cerrado antes de anular (reversa 10/12) | 30/11 | −20,122 | −20,122 | 0 | 0 |
| 10 | Nota de crédito Q56 del 20/11, tardía | 30/11 | −19,954 | −20,010 | +56 | 0 |
| 11 | Pago Q500 del 20/11, tardío: Proveedores | 30/11 | −19,510 | −20,010 | +500 | 0 |
| 12 | Igual: Bancos (variación) | 30/11 | −500 | 0 | −500 | 0 |
| 13 | La 2 más partida manual de Q50 al Debe de Proveedores en noviembre | 30/11 | −20,122 | −19,960 | −112 | **+50**, pide motivo |
| 14 | Factura Q112 con su hecho `con_error` | 30/11 | −20,122 | −20,010 | 0 | **+112**, pide motivo |
| 15 | Compra de inventario Q1,120 tardía: puente (variación) | 30/11 | +1,000 | 0 | +1,000 | 0 |
| 16 | La 15 anulada por error de captura: puente | 30/11 | 0 | 0 | 0 | 0 |
| 17 | La 15 anulada por error de captura: Proveedores (variación) | 30/11 | −1,120 | 0 | −1,120 | 0 |

Además:

- Cuadraturas y la revisión del cierre dan las mismas cifras en los casos 2, 6 y 13.
- El cierre de la 2 no exige motivo; el de la 13 sí, por Q50.
- Rearmar la apertura dos veces no duplica la regla C.
- `contabilidad-rearme-compra-tardia-anulada.api.prueba.ts` sigue en verde.

### 9. Preguntas para el representante

1. ¿Lo explicado por completo **solo avisa** al cerrar, sin exigir motivo? **Recomiendo que sí**: un motivo obligatorio sin nada que explicar acostumbra a escribir cualquier cosa. La alternativa es pedirlo con el texto ya propuesto.
2. ¿CxP debe dejar de mostrar en cortes pasados las facturas anuladas por **error de captura** o por no ser de la empresa? **Recomiendo que sí, en un paso aparte**, porque cambia reportes ya entregados y la regla de `diseno-cp5-reportes.md` §2.3. Si se aprueba, la regla C deja de hacer falta en Proveedores para esas causas.
3. ¿Se avisa al **registrar** una factura de un mes cerrado: «Noviembre está cerrado: se asentará el 01/12/2026»? **Recomiendo que sí**: es el momento en que todavía se puede reabrir.

Mientras no se arregle, la demo no debe abrir Cuadraturas al 30/11 después de registrar una factura tardía.

## Pendientes y observaciones de DEMO-6h a 6k

2O14 (margen bajo el encabezado de los reportes) lo corrigió el coordinador en los marcos comunes.

### DEMO-6h

- Ver en el navegador el retiro de efectivo, el saldo inicial de activos fijos y el pago por transferencia rechazado, y teclear 1.05 en un abono (no abrí puertos).
- 2F4, ya acordado como «Después»: avisar quién no tiene cuenta antes de confirmar.
- El guion y la hoja de la demo sobre el pago de la planilla (no pagarla; enseñar «Retirar efectivo») no los toqué.
- Coordinador: borrar las bases del prefijo t_demo_6h.
- Al unir con las otras partes, un `CampoTexto` nuevo de ellas enlazado a un campo numérico fallará en vue-tsc: se cambia por `CampoNumero`. Pueden chocar también la bitácora de docs/PLAN.md y la tabla de pasos del diseño.
- No se normaliza la notación con exponente (por ejemplo «1e3»): sigue llegando como texto. Con el v-model de Vue llegaba como 1000, pero el hallazgo no lo menciona.
- Falta confirmar en un navegador real que «.5» se comporta igual; la prueba usa un campo simulado.
- Alcance de la revisión: solo leí el código; no corrí pruebas, tipos ni navegador. El hallazgo pendiente quedó corregido en su causa: CampoTexto con tipo="number" entrega el texto por textoNormalizado («.5» como «0.5», «-.5» como «-0.5», «1.500» como «1.5») y textoDeLaCasilla conserva lo tecleado. Las pruebas nuevas de campo-texto.campo.prueba.ts y numero-escrito.prueba.ts fallarían sin el arreglo. Por mi cuenta no hallé otro formulario con el error: no queda ningún v-model sobre un input de número fuera de CampoTexto, ni v-model.number, y los campos que declaran texto y mandan número en su mayoría convierten con numeroONulo, numeroRequerido o Number; no seguí cada uno de los demás hasta el servidor.
- cliente/src/modulos/core/utilidades/numero-escrito.ts (textoNormalizado): la notación científica («1e3»), que el navegador acepta en un campo de número, se entrega tal cual. Antes Vue la convertía a 1000; ahora aCentavos y decimalObligatorio la rechazan con su mensaje. No se guarda una cifra equivocada y casi nadie la escribe así.
- cliente/src/modulos/core/utilidades/numero-escrito.ts: los ceros a la izquierda («007») ya no se quitan en CampoTexto de número; antes llegaba «7». Las validaciones que revisé (aCentavos, esCantidadPositiva, decimalObligatorio) los aceptan y el valor es el mismo, así que solo cambia el texto enviado.
- cliente/src/modulos/core/componentes/campo-texto.prueba.ts: la guardia revisa las etiquetas de los .vue por expresión regular. No vería un v-model sobre un input con type sin comillas o puesto con v-bind de un objeto. Hoy no hay ninguno.
- cliente/src/modulos/planilla/componentes/pagos/BarraDePagar.vue: ninguna prueba monta la barra ni PagarPlanilla. La prueba de 2F4 cubre el composable (rechazo y bloqueo) y el mensaje del servidor, pero no fallaría si la página dejara de pasar el rechazo a la barra. Falta verlo en el navegador, como ya anota el diseño.

### DEMO-6i

- 2O12 (tildes de «Provision bono 14» y «Provision vacaciones») y 2O14 (botón Imprimir sobre el filtro de Cuadraturas) no los hice: los tomé como bajos de Contabilidad. Confirmar que otra parte los tiene. El texto sin tilde sale de rotular la clave del rol en PanelDeCuadraturas.vue.
- Nada se vio en el navegador ni en papel: falta revisar el PDF de los libros con números largos, el modo oscuro y Inicio. Los tonos `trigo` que faltaban cambian el color en bastantes pantallas.
- No corrí la carga completa de la demo, así que la nueva línea de la hoja «Saldos por proveedor: Por pagar Q10,000.00» no está probada contra datos cargados. La cifra sale del mismo reporte que lee la demo; en pantalla se rotula «Saldo acreedor (se debe)».
- 2C1: el caso «dos artículos con el mismo nombre» no puede darse, porque el nombre es único por empresa. La prueba cubre en su lugar el artículo inactivo.
- 2O6: la prueba de «Ver partida» en la ficha de la planilla solo revisa el código de la página, no la pinta.
- 2O8: si en compras quedan pendientes ocultos por ser anteriores a la fecha de inicio, la lista vacía dice «No hay DTE pendientes de registrar»; el aviso de anteriores sigue saliendo encima.
- Al unir puede haber conflictos con las otras partes en servidor/src/demo/hoja/finca.ts, diseno-empresas-de-ejemplo.md y docs/PLAN.md. El coordinador borra las bases con prefijo t_demo_6i.
- Alcance: revisé el diff y el código que lo rodea; no corrí pruebas ni abrí la aplicación. No encontré nada alto ni medio. En el Libro de ventas la columna fija es la del total en los tres tipos de libro («total» en el general, «ingresos» en el de ingresos y en el primario/pecuario). El anexo y la factura especial quedan después, con su propio total al pie. El Libro de compras ya fijaba «total» y no cambia. El PDF solo cambia anchos, fecha y ajuste de texto; no cambia ningún monto.
- PDF de los libros (servidor/src/modulos/libro-de-compras/infraestructura/pdf/columnas-de-la-tabla.ts y su par en libro-de-ventas): los 20 puntos que ganan serie y número salen de la columna del nombre. En el libro completo de compras baja de unos 122 a 102 puntos y en el general de ventas de 198 a 178, así que se recortan con «…» algunos nombres que antes cabían. El diseño acepta recortar nombres (diseno-datos-libro-de-compras.md:2252) y el NIT sale completo, pero conviene poner `completo: true` también al nombre o preguntarle al contador.
- PDF: una serie de 40 caracteres sale completa en dos renglones, pero por cálculo quedaría a unos 3.3 puntos, casi ilegible en papel. Es un caso extremo; las series normales de la FEL caben bien. El segundo renglón queda pegado a la línea divisoria de la fila (alto de 12 puntos). Falta verlo impreso.
- Artículo sugerido (consultas-por-recibir.drizzle.ts): sigue la regla acordada y solo propone artículos activos. Falta la prueba pedida de «dos artículos con el mismo nombre (ninguno)». El índice único por nombre impide casi todos los casos, y `having count(*) = 1` cubre el resto, pero ninguna prueba falla si se quita.
- Artículo sugerido: si el proveedor usa siempre una descripción genérica («Mercadería»), se vuelve a proponer lo último recibido con ese texto. Es lo que decidió el representante. Las líneas sin descripción, como las registradas en lote desde la bandeja de la SAT, ya no proponen nada, ni siquiera al recibir la segunda parte de la misma línea.
- Bandeja de compras (usar-lista-de-la-bandeja.ts): cada vez que Pendientes sale vacío, también con filtros, se hace una segunda consulta aunque su resultado solo se usa sin filtros. Si esa segunda consulta falla, se pierde también la respuesta principal y sale el aviso de error.
- Inicio: las tres listas de la tabla tienen prueba y el código cumple la regla: primero el trabajo diario, la marca como ronda, la cuadrilla solo con Cultivos o Ganadería, y el nombre y lugar del módulo que la muestra en el menú. Módulos de uso diario sin `ordenEnInicio` (Caja chica, Activos fijos, Cuentas por liquidar) solo llenan lugares sobrantes; es lo decidido, pero conviene revisarlo con un cliente que use Caja chica.
- Pruebas débiles: la de FichaDePlanilla solo busca texto en el archivo .vue; `serieObligatoria` se prueba sola, no su uso en CamposDelEncabezado.vue; y nada falla si se quita `usarAvisoAlSalir` de MostradorDeVenta.vue o el cambio de la insignia en CeldaDelReporte.vue.
- Comentario desactualizado en cliente/src/modulos/core/componentes/columna-fija.ts: todavía dice que la columna fija es «la última: el total».
- En las filas de anexo del Libro de ventas, la celda fija del total lleva fondo propio y pierde el tono de la fila. Es solo estético y ya estaba anotado en DEMO-6c.
- Los archivos hay-dte-cargados.ts y su prueba están duplicados, idénticos, en libro-de-compras y libro-de-ventas; podrían vivir en core.
- Fuera de este paso, para no perderlos: 2F4 (motivo del rechazo de la transferencia y nombres de todos), 2O12 (tildes), 2O14, y en la hoja 2C1, 2C2, 2C8, 2O10 y 2O11 no están en esta rama. El documento del paso solo anota como pendientes 2O12 y 2O14; confirme que 2F4 y lo de la hoja estén en 6h, 6j o 6k.

### DEMO-6j

- Para el representante (pregunta 2 del contador): que Cuentas por pagar deje de mostrar en cortes pasados las facturas anuladas por error de captura o que no son de la empresa; iría en un paso aparte. CT-ORI-ST (2026-12-26) lo deja como está (la conciliatoria lo explica); falta confirmarlo.
- Para el representante (pregunta 3): avisar al registrar una factura de un mes cerrado con qué fecha se asentará.
- Pregunta 1 del contador: implementé su recomendación (lo explicado por completo solo avisa); conviene que el representante la confirme.
- Ventas y cobros necesitará la misma regla de conciliatorias al conectarse a Contabilidad. Kárdex, Cultivos, Activos fijos y Planilla quedan sin revisar.
- Los casos 15 a 17 (compra de inventario tardía o anulada) no tienen prueba de API; solo se prueba en el dominio que la anulada se pregunta únicamente en Proveedores. El rearme doble con una compra anulada dentro del período tampoco tiene prueba propia.
- 2O6 (glosa «Planilla 4-2026» y «Ver partida» en la ficha), 2O4 y 2O14 no estaban en mi paso; no los toqué.
- Alcance de la revisión: solo lectura del código de la rama, sin git diff (no tuve consola) y sin correr pruebas. La regla cumple el dictamen: sin explicar = Mayor + conciliatorias - auxiliar, con Debe - Haber. A, B y C usan las mismas fechas que el auxiliar de Cuentas por pagar: emisión o inicio de la empresa, y el día de la anulación. Un hecho con error o sin partida no concilia, así que la diferencia real se sigue viendo. Cuadraturas y el cierre usan la misma función.
- Regla B sin prueba: ninguna prueba produce el tipo 'baja_asentada_despues'. En la prueba 'anulada por el emisor' la reversa queda en la fecha de hoy y solo actúa la regla A. Conviene sembrar una baja con hecho hasta el corte y partida posterior (servidor/src/modulos/contabilidad/infraestructura/persistencia/conciliatorias.ts, líneas 72-75).
- Faltan casos del §8 del dictamen con sus cifras: el 8 (factura a tiempo, anulada por error de captura con su mes abierto, que el dictamen llama más común que 2O3), el 9, el 10 (nota de crédito, signo contrario) y el 14 (hecho con_error, que debe seguir pidiendo motivo). Leído el código, los cuatro dan el resultado esperado. También faltan ajustes, reintegros, Caja chica y Cuentas por liquidar.
- docs/modulos/diseno-empresas-de-ejemplo.md, línea 560, dice que los casos 15 a 17 (compra de inventario) 'solo se prueban en el dominio'. No es exacto: las pruebas de dominio usan Proveedores con una conciliatoria ya armada, y solo una comprueba que las anuladas se pregunten únicamente en Proveedores. Ninguna usa la puente. Corregir la frase o agregar una prueba de API de la puente.
- Puente de inventario: una compra tardía ya recibida con fecha del mes cerrado mostrará una diferencia en la puente que antes no salía. Ejemplo con Q1,000 al 30/11: auxiliar 0, Mayor 0, conciliatoria +1,000 por la compra. La recepción no concilia porque el kárdex está fuera de alcance. No oculta nada: Inventario ya mostraba -1,000 y el cierre ya pedía motivo. Es consecuencia del alcance del dictamen; anotarlo como ejemplo en el pendiente del kárdex.
- Puente con la regla B: Inventarios y Activos fijos ya cuentan la compra reversada hasta la fecha contable de la reversa (comprasReversadasDespues). Si una baja tiene hecho hasta el corte y reversa posterior, la regla B la restaría otra vez en la puente y daría una diferencia falsa. Solo pasa si el mes de la baja ya estaba cerrado al asentarla (por ejemplo, un reproceso). Conviene excluir de B las cuentas de las puentes, como ya se hace con C.
- Bancos, Caja chica y Cuentas por liquidar solo concilian altas, como fijó el dictamen. Un alta tardía cuya baja también tenga fecha de hecho hasta el corte dejaría una diferencia falsa que pide motivo. Es un caso raro; revisarlo cuando se amplíe el alcance.
- El encabezado cuenta partidas y las llama documentos: si a un corte entran el alta y la baja de la misma factura, dirá '2 documentos' y sumará los dos montos, aunque el efecto neto sea cero (servidor/src/modulos/contabilidad/aplicacion/casos-uso/reportes/cuadraturas-dto.ts, función conciliado).
- La sugerencia 'registre una provisión al...' sale también para notas de crédito, pagos y movimientos de Bancos asentados después. Solo tiene sentido para una compra o gasto no registrado: limitarla a las altas de compra (servidor/src/modulos/contabilidad/dominio/cierre/texto-de-conciliatorias.ts).
- Al integrar con DEMO-6i (worktree wf_7bfde880-a2a-4): esta rama sigue usando dark:bg-campo-950/40 en PanelDeCuadraturas.vue y no define ese color, así que 2O4 depende de que entre el estilos.css de la otra rama. La glosa 'Planilla 4-2026' de 2O6 también está allá y no aquí. Resolver los conflictos a mano y comprobar que ambas cosas queden.

### DEMO-6k

- 2C1, línea de la hoja («Revise que diga Cemento (saco) y ponga 10»): la decidió el representante, pero no estaba en la lista de este paso y no la agregué. Conviene confirmar que otra parte la tenga o sumarla al unir.
- 2F5, guion y hoja (abrir Cuentas por pagar, «Saldos por proveedor», Por pagar Q10,000.00): tampoco estaba en la lista y no la agregué. Es solo de servidor/src/demo y documentos, así que puede que ninguna otra parte la haga.
- La hoja y el guion mencionan «Ver partida» en la ficha de la planilla (2O6): solo se cumple al unir el arreglo de la otra parte.
- El pago en vivo por pantalla depende del arreglo de 2F1. Aquí solo se probó por la API.
- Falta recorrer en el navegador y en un celular real lo que ahora dice la hoja.
- La base de pruebas con prefijo t_demo_6k queda para que la borre el coordinador.
- La pantalla «Saldos por proveedor» no usa el rótulo «Por pagar»: la cifra sale como «Saldo neto de Proveedores» y «Saldo acreedor (se debe)». La hoja lleva el texto que pidió el hallazgo; si se prefiere que coincida con la pantalla, es cambiar esa línea y su prueba. Los rótulos se leyeron en el código, no en el navegador.
- La línea de 2C1 solo avisa a quien presenta. La sugerencia equivocada del artículo («Llave de chorro») es de la aplicación y no se tocó aquí.
- Las bases del prefijo t_demo_6k quedan para que las borre el coordinador.
- Rótulo de 2F5: la hoja dice «Saldos por proveedor: Por pagar Q10,000.00», como lo decidió el representante, pero en esa pantalla no encontré el texto «Por pagar». El resumen dice «Saldo neto de Proveedores» y «Saldo acreedor (se debe)» (cliente/src/modulos/cuentas-por-pagar/composables/reportes/resumen-de-reportes.ts:44-45). La cifra es la misma que lee la hoja (`totales.acreedores.saldoNeto`), así que no confunde. Ayudaría agregar «(Saldo acreedor, se debe)».
- En docs/modulos/diseno-empresas-de-ejemplo.md, fila 11–14 del comercio, «Al recibirla en bodega, revise que diga Cemento (saco) y ponga 10» quedó al final, después del pago de la otra factura. La hoja sí lo pone en su orden, antes del pago. Conviene moverlo junto a «su entrada a bodega».
- La bitácora de docs/PLAN.md para DEMO-6k no menciona lo agregado en esta ronda (2F5 y 2C1). La tabla de pasos del diseño sí lo dice.
- El guion de la finca manda siempre 8 horas a Riego; solo la hoja dice 4 en medio día. No afecta la reunión en un día completo.
- Orden de unión: la línea de 2C1 y el «Ver partida» de la ficha de la planilla dependen de los arreglos de la aplicación, y «Retirar efectivo» depende de 2F1 (rama de DEMO-6h). El diseño ya anota lo de 2O6 y 2F1. Enseñe la demo solo con las ramas 6h, 6i y 6j unidas.
- Solo leí el código, no corrí pruebas. Las cifras de T-1 cuadran entre sí a mano (124,424.46 + 1,764.89 = 126,189.35; 129,719.12 + 1,764.89 = 131,484.01). Las pruebas que las leen de la demo cargada (carga-completa y lunes-de-ensenar) son a pedido, con DEMO_COMPLETA=1: el coordinador debe correrlas al integrar, porque la suite común no las ejecuta.

## Tercer recorrido (2026-12-24)

Se citan con un 3 delante: 3F, 3C y 3O. Los tres guiones se completan y el pago de la planilla en efectivo funciona de punta a punta.

### Finca (tercer recorrido)

- **3F1. Alta.** La cuadrilla se traba siguiendo la hoja. Con las 4 horas de Riego, «Guardar» queda apagado con «Diga por qué fue medio día.». Ni la hoja ni el guion dan la respuesta. La pregunta está arriba de la lista de personas, fuera de la vista, y el mensaje no trae un botón que lleve a ella (el de las horas sí: «Poner las horas»). Se esperaba que la hoja dijera qué motivo elegir. La causa es que 4 horas son menos que la jornada de René (reglas-del-dia.ts, estaIncompleto). Solo lo vi en medio día. Capturas 11-horas-puestas.png y 13-motivo.png. _Pasos:_ fincacaporal a 360 px, 24/12: quitar a las 4 de Deshije, agregar Corte de papaya en P-1 con 23, 23, 22 y 22 cajas, tocar «Poner las horas», escribir 4 e intentar «Guardar jueves 24».
- **3F2. Alta.** Las cifras de T-1 no son las de la hoja. La hoja da estimado Q137,661.11 y total Q175,479.21, y dice que hoy no suben. La pantalla muestra Q137,771.42 y Q175,589.52, Q110.31 más en ambos. Infiero por el código y la cifra que las 4 horas de Riego sí entran al estimado, y que la hoja (servidor/src/demo/hoja/subida-de-t1.ts) supone que en medio día no entra nada. Captura 25-costos.png. _Pasos:_ Guardar el día 24/12 como dice la hoja. Luego fincaduena: Ciclos, T-1, pestaña Costos.
- **3F3. Alta.** «Dinero guardado Q4,950.00; después Q9,900.00» no se encuentra donde dice la hoja. En «Bancos» solo está el saldo de la cuenta. La cifra está en Ventas y cobros, Reportes de ventas y caja, «Cobrado sin caja ni banco» (sección «Dinero guardado» o «Valores por depositar»). Hallado solo leyendo el código. Frente al cliente no se puede mostrar. Capturas 44-bancos.png y 45-dinero.png. _Pasos:_ Minuto 17–18: fincaduena abre Cuentas bancarias y busca «Dinero guardado».
- **3F4. Media.** Mensaje técnico a la vista en el formulario de concepto: «Entrada inválida: se esperaba int, recibido número» bajo «Lugar en el recibo». Se esperaba «Escriba un número entero», como en el día del asueto y en el número de hijos. Captura 76-concepto-2.png. _Pasos:_ fincaduena: Planilla, Conceptos, editar o crear un concepto, escribir 1.5 en «Lugar en el recibo» y Guardar.
- **3F5. Baja.** Los campos de dinero de texto rechazan «.5»: «Escriba un número con hasta 4 decimales» en concepto y «Escriba un monto con hasta dos decimales» en descuento. El retiro y lo devuelto sí lo aceptan. Con 0 o negativo en el descuento, el mensaje no dice que debe ser mayor que cero. Capturas 76-concepto-3.png y 78-desc-*.png. _Pasos:_ Concepto de monto fijo: «Monto por período» = .5. Ficha de un trabajador, Registrar descuento, Deuda con el patrono: cuota .5, 0 o -5.
- **3F6. Baja.** La hoja dice «venta de contado a un coyote» sin nombrarlo, y el buscador pide 3 letras. «coy» da 0 clientes. Hay que saber que es «Acopio Barranco (ejemplo)» o dejar «Cliente de mostrador». _Pasos:_ fincaoficina: Mostrador, 90 cajas de papaya, Cobrar, Elegir cliente.
- **3F7. Baja.** La hoja no dice que las cifras de T-1 están en la pestaña «Costos»; la ficha abre en «Resumen», sin montos. En M-1 la hoja manda leer «a Q175.00 cada uno» y «todavía le deben Q7,500.00», que la rentabilidad no muestra, y la cosecha sale como «440.00», sin decir quintales. _Pasos:_ Ciclos, T-1. Ciclos, M-1, Ver rentabilidad.
- **3F8. Baja.** 2F11 corregido solo en pantalla. En el PDF, «Costo repartido por superficie» sigue partido en 4 renglones, ahora dentro del fondo. Archivo 23-rent.pdf (PDF de la impresión de Chromium). _Pasos:_ Ciclos, M-1, Ver rentabilidad, Imprimir.
- **3F9. Baja.** En la rentabilidad, las notas «Deterioro es el costo que el precio de venta no alcanza a cubrir…» y «Las devoluciones y las ventas de otro lote…» salen dos veces, en pantalla y en PDF. _Pasos:_ Ciclos, M-1, Ver rentabilidad, bajar hasta las notas.
- **3F10. Baja.** El recibo en pantalla repite «Jornal Q 128.00» cinco veces sin fecha, y «Destajo Q 143.00» sin cantidad. Frente al cliente no se sabe qué día es cada línea. Captura 17b-recibo-full.png. _Pasos:_ Planilla 9-2026, abrir el recibo de Efraín Quebrada Guayabal.
- **3F11. Baja.** Textos y orden al pagar: «Todavía faltan por pagar 1 recibo.», un recuadro titulado «El servidor avisa», y las personas del pago en desorden (Efraín, Elena, Lucía, René, Irma…). Capturas 62-pagado.png y 63-pago.png. _Pasos:_ Pagar la planilla con un retiro dejando una persona sin marcar; luego «Ver el pago 9-0».

Sin probar: Activos fijos: ninguna empresa de la demo tiene ese módulo activo (cuentas-datos.ts), así que no usé sus formularios que cambió DEMO-6h. El guion en un día completo (4/1/2027): cuadrilla con 8 horas y la subida de Q1,764.89 en T-1. Cronometraje de la cuadrilla con una persona; el tiempo dado es estimado. Celular real por cable USB o https: a 360 px fue Chromium emulado. Abono con 1.05 (no había un descuento sobre el cual abonar y no creé uno). Fiesta local, «Completar datos» del trabajador y precios de labores con valores inválidos. Anular el pago, el retiro o la venta, anticipos con el retiro y cierre con faltante confirmado (solo vi que lo calcula y pide los datos). Transferencia exitosa y pago con cheques. Modo oscuro, Excel e impresión en papel. Las respuestas de «Si preguntan» sobre SAT-2237 y SAT-2046 no las abrí.

### Comercio (tercer recorrido)

- **3C1. Alta.** Rotación y obsolescencia no cuenta las ventas. Del 01/08 al 24/12/2026 todos los artículos salen con «Salidas del período 0.00», «Costo de las salidas Q 0.00» y «Rotación 0.00», aunque se vendieron cientos de sacos (664 según Ventas por producto). La nota de la pantalla no dice que las ventas quedan fuera. Se esperaba que contaran como salidas. Está fuera del guion, pero un ferretero que lo abra ve una cifra equivocada. Causa leída en servidor/src/modulos/inventarios/infraestructura/persistencia/lecturas-de-periodo.drizzle.ts:79: DEL_CONSUMO solo toma salida_por_consumo y salida_especial, no salida_por_venta. _Pasos:_ tiendadueno: Inventarios, Reportes, Rotación y obsolescencia; Desde 01/08/2026; «Ver reporte». Captura 63-rotacion-ago-dic.png.
- **3C2. Media.** La hoja pide «se cobran Q1,000.00 de Constructora Cedral» sin decir que hay que tocar «Repartir desde la más vieja» o marcar la factura. Quien solo escribe 1000 en «Monto recibido» llega a «Este dinero es un anticipo», con la pregunta «¿Se adelantó un bien o un servicio?» y un rechazo en rojo al registrar, delante del cliente. Se esperaba el paso escrito en la hoja. _Pasos:_ tiendadueno: Cobrar, Constructora Cedral, Monto recibido 1000, Transferencia, cuenta, «Registrar el cobro» sin marcar facturas. Capturas 64-cobro-sin-marcar.png y 65-anticipo.png.
- **3C3. Media.** «Su entrada a bodega» no dice dónde se hace. La ficha de la factura recién registrada no tiene botón ni enlace, y hay que adivinar que es Inventarios, Operación, «Por recibir», marcar la línea y «Recibir lo marcado». La hoja tampoco nombra la ruta de «Turnos de caja», «Efectivo sin depositar», «Existencias valuadas», «Saldos por cuenta» ni «Cierres de caja» (este último es una tarjeta dentro de «Reportes de ventas y caja»). Se esperaba el camino escrito junto a cada paso y cifra. _Pasos:_ Seguir los minutos 11–14 de la hoja después de «Registrar».
- **3C4. Media.** Un sobrante con costo de referencia muestra, mientras está por aprobar, el costo tecleado y no el que tendrá. 1.05 sacos de cemento con «.5» quedaron con «Q 0.50», y otro con 0 quedó con «Q 0.00», aunque el saco vale cerca de Q72. El campo dice «solo si no hay entradas de referencia», pero se acepta igual y quien aprueba lee esa cifra. Según el código (inventarios/dominio/costo-del-sobrante.ts:43-52), al aprobar se ignora lo tecleado; no lo vi aprobado porque exige otra persona. Se esperaba no pedirlo o no mostrarlo cuando hay referencia. _Pasos:_ tiendadueno: Inventarios, Ajustes, Nuevo ajuste; Cemento, sobrante, causa Sobrante, cantidad 1, Costo total 5; «Registrar ajuste» y mirar la ficha. Capturas 56-ajuste-costo-cero.png y 58-ajuste-aprobado.png.
- **3C5. Baja.** En la vista previa de la compra, a 1366 px, «Q 806.40» se sale del recuadro verde de «Neto a pagar» y del borde de la tarjeta. El cliente lo ve en el minuto 11. _Pasos:_ Registrar factura de Distribuidora Tamarindo por Q806.40 y mirar la vista previa. Captura 26b-vp.png.
- **3C6. Baja.** Con la caja sin turno, la pantalla Caja dice «Cuando se abra un turno podrá registrar movimientos…», pero no trae botón ni enlace para abrirlo. «Caja» está en las tarjetas de Inicio de la cajera y «Turnos de caja» no, así que quien toca «Caja» al empezar se queda sin camino. _Pasos:_ tiendacajera sin turno, a 360 px: Inicio, tarjeta «Caja». Captura m02-caja.png.
- **3C7. Baja.** Cheques caducos tutea («Escribe un número entero… o déjalo vacío», «Prueba con menos meses») y el resto del programa usa usted. _Pasos:_ Bancos, Reportes, Cheques caducos; escribir -5 en «Antigüedad mínima (meses)».
- **3C8. Baja.** Los encabezados de los reportes dicen «1 días» y «1 meses». _Pasos:_ Artículos por vencer con 1 día, o Rotación con 1 mes; «Ver reporte».

Sin probar: Celular real por USB o https: la pasada a 360 px fue emulada en Chromium. Modo oscuro. Imprimir, compartir y exportar a Excel o PDF. Aprobar un ajuste de inventario: el dueño no puede aprobar el suyo. Cheques caducos con datos: la ferretería no tiene chequeras. Los formularios de 6h fuera de la ferretería y del encargo (retiro de planilla, activos fijos, costos adicionales). Cronometraje del guion con manos humanas; los minutos indicados son los tramos de la hoja. Los guiones de Finca y Oficina (no eran parte de este encargo).

### Oficina (tercer recorrido)

- **3O1. Media.** Libro de ventas a 1366 px: la columna fija «Total» tapa a medias la columna «Gravadas: bienes». Se lee «GRAVADAS: BIENE» y «Q 0.0» en las filas y en los totales. Con montos grandes solo asoma «Q» y «Q (». El cliente ve cifras cortadas en el minuto 5-8. El Total ya se ve bien (2O1). Se esperaba ver columnas enteras o que quedaran claramente ocultas. Capturas 12b-ventas-tabla.png, 61-ventas-dic.png y d-05-ventas.png. _Pasos:_ oficinacontadora, Jocotal, Libro de ventas, noviembre de 2026, ventana de 1366x768, bajar hasta la tabla.
- **3O2. Media.** Guion y hoja, minuto 12-14: «las tres partidas de ventas del mes» no dice cuáles son ni cómo hallarlas. Solo una se llama «Ventas de 2026-11»; las otras son «Liquidación del IVA de 2026-11» e «ISR de 2026-11», todas con respaldo «Libro de ventas de 2026-11». La lista tiene más de 70 partidas y ellas no quedan arriba. Basta que la hoja escriba los tres nombres y diga que se buscan «2026-11» en «Buscar por glosa». _Pasos:_ Contabilidad, Partidas, con la hoja en la mano.
- **3O3. Baja.** La hoja usa nombres que no están en pantalla o no dice dónde están. «Bandeja de la SAT» aparece como «DTE de la SAT». «Accesos» está en Cuenta, Usuarios. «Revisión» es Cierre de mes, «Revisar y cerrar». «ISR mensual» está en Libro de ventas, no junto a Retenciones (Libro de compras). Tampoco dice que el DTE se registra con «Abrir en el formulario» y «Registrar». _Pasos:_ Seguir la hoja de la oficina, minutos 0-16, sin conocer el programa.
- **3O4. Baja.** El selector de «Planilla del período» no dice cuál es Ordinaria y cuál Complementaria: 5-2026 y 4-2026 se ven iguales («del 01/11/2026 al 30/11/2026 · Pagada»). Solo se distinguen por el número que trae la hoja. Además abre en la 5-2026, como ya estaba decidido. Captura 20b-selector.png. _Pasos:_ Planilla, Planilla del período, abrir el selector «Planilla».
- **3O5. Baja.** Asoma una numeración rara con «0-»: el recibo impreso dice «No. 8-0 · Planilla 4-2026» (en la ficha es «Recibo 8»), y las partidas y el Diario dicen «Retiro de efectivo 0-4 para planilla» y «Pago 0-4 de planilla (efectivo)». Se esperaba «No. 8» y un número sin el «0-». Archivos recibos.pdf y 23-partidas.png. _Pasos:_ Planilla del período 4-2026, Imprimir recibos; Contabilidad, Partidas.
- **3O6. Baja.** En modo oscuro el icono de calendario de los campos de fecha es negro sobre fondo oscuro y casi no se ve (el estilo calculado color-scheme es «normal»). Captura d-23-fecha.png. _Pasos:_ Sistema en modo oscuro; Contabilidad, Estado de resultados (igual en Cuadraturas, Balance general y Registrar factura).
- **3O7. Baja.** Libro de compras en PDF: los números salen completos (2O5), pero los largos usan una letra más pequeña que los demás y quedan pegados a la columna NIT, por ejemplo «2026-11-ARRENDANTE99999000312» casi sin espacio. Archivo compras-nov.pdf y captura compras-nov-1.png. _Pasos:_ Libro de compras, noviembre de 2026, «Ver borrador (PDF)».

Sin probar: Celular real por cable USB o https: los 360 px fueron emulados en Chromium. «Imprimir en definitivo», «Emitir con folios» y habilitaciones: los PDF de los dos libros son el borrador. Impresión en papel; del balance y del estado de resultados no revisé la hoja impresa. De la copia de prueba del Diario solo revisé el texto. Exportaciones a Excel. Anular o eliminar la factura tardía, y Cuadraturas después de anularla. Modo oscuro a 360 px, en Servicios Llovizna y Librería Madrugada, y en las ventanas distintas de reabrir y cerrar el mes. Guiones Finca y Comercio: no eran parte de este encargo. Cronometrar el guion con una persona presentando, y la demo con la fecha real del 4 de enero de 2027. Pruebas automáticas: el encargo pedía no cambiar el árbol.

## Ensayo general con el reloj en el 4 de enero de 2027 (hecho el 2026-12-24)

Se citan con un 4 delante: 4F, 4C y 4O. La hoja dice que ese día sí sirve para enseñar, los tres guiones se completan siguiéndola y las cifras coinciden.

### Finca (ensayo)

- **4F1. Media.** «A mano», pago de la planilla: la hoja dice «Después se reparte y salen los Recibos para firmar» sin decir cómo. Tras «Registrar el retiro» la pantalla sigue en la lista y solo avisa «Retiro registrado. Ahora se reparte entre los recibos», sin botón para repartir. Hay que adivinar: «verlos», «Retiro 9», «Planilla 9-2027 · Semanal de la finca», «Pagar», confirmar, y luego el menú «Recibos para firmar». El pago funciona. Se esperaba el camino escrito en la hoja. _Pasos:_ fincaduena: aprobar la 9-2027; Planilla, Operación, Pagos y retiros, Retirar efectivo, Q11,040.70, custodio Marta, Registrar el retiro (dos veces, por la confirmación). Capturas 52-retirado.png y 55-full.png.
- **4F2. Baja.** La hoja dice «Por quintal no sale en pantalla, dígalo usted: costó Q156.38», pero la rentabilidad sí lo muestra: columna «Costo por unidad cosechada (gestión)» Q 156.38, visible a 1366 px junto a 440.00. El presentador quedaría corregido por lo que se ve. El precio Q175.00 no sale ahí. _Pasos:_ Ciclos, M-1, «Ver rentabilidad», tabla «Rentabilidad por parcela». Captura 27-rent-full.png.
- **4F3. Baja.** La hoja dice «lea Valores por depositar, en la sección Dinero guardado». «Valores por depositar» es un recuadro de resumen encima de las secciones; dentro de «Dinero guardado» no existe ese rótulo y la misma cifra se llama «Saldo al final». El recuadro se ve de inmediato, así que no detiene la demo. _Pasos:_ Reportes de ventas y caja, Cobrado sin caja ni banco, 01/06/2026 a 04/01/2027. Captura 45-dinero-full.png.
- **4F4. Baja.** Al agregar la labor salen juntas «Corte de papaya · por caja» y «Corte de papaya · por día», y la hoja solo dice «elija Corte de papaya». «Con sus cajas» permite deducirlo. Elegir «por día» no lo probé. _Pasos:_ fincacaporal a 360 px, El día de la cuadrilla, «Agregar labor». Captura 08-agregar.png.
- **4F5. Baja.** En «Reportes de ventas y caja», a 1366 px, tres títulos de tarjeta salen cortados con puntos suspensivos: «Recibos anulados y abonos ...», «Continuidad de la numeraci...» e «Historial de funciones apag...». El cliente los ve en el minuto 17, camino a la tarjeta. _Pasos:_ fincaduena: Ventas y cobros, Reportes, Reportes de ventas y caja; bajar hasta «Caja». Captura 43b-tarjeta.png.

Sin probar: Celular real (cable USB o https): los 360 px fueron Chromium emulado con toque. Cronometraje con una persona; el tiempo humano de la cuadrilla es estimado. Modo oscuro. Guiones Comercio y Oficina (incluidos libros y PDF, y Rotación contra Ventas por producto): no son de mi empresa en este encargo. Impresión en papel, PDF del recibo de pago y exportaciones a Excel. La rentabilidad la revisé solo en vista de impresión del navegador. Marcar entregas en «Recibos para firmar», cerrar o anular el retiro y el pago, y el rechazo por transferencia. Validación de «.5», 0 y negativo en el formulario de descuento (3F5); solo probé el monto del concepto, sin guardar. El campo de fecha nativo salió como mm/dd/aaaa en mi Chromium sin interfaz (01/04/2027 para el 4 de enero). Depende del idioma del navegador: conviene verificar que el equipo y el celular de la reunión estén en español. No escribí pruebas automáticas: el encargo pedía no cambiar código y no hallé un error de la aplicación que requiriera una.

### Comercio (ensayo)

- **4C1. Alta.** En Cobrar, un monto con separador de miles se toma como cero. La hoja escribe «Q1,000.00» y el programa muestra así todos los montos. Con «1,000.00», «1,000» o «Q1,000.00» el pie dice «Recibido Q 0.00», el campo no marca ningún error y «Repartir desde la más vieja» saca un aviso rojo, «Escriba primero el monto recibido y después reparta», con el monto a la vista. Se esperaba aceptar la coma de miles o decir bajo el campo cómo escribirlo. Solo funciona «1000». Capturas 21-repartido.png y n06-cobrar-coma.png. No probé la coma de miles en otros campos. _Pasos:_ tiendadueno: Ventas y cobros, Cobrar, Constructora Cedral, «Monto recibido» = 1,000.00, tocar «Repartir desde la más vieja».
- **4C2. Media.** El Kardex muestra un código interno como nombre del documento: «saldo_inicial n.º 1». Es el primer renglón que ve el cliente, hasta que se escribe «Desde». Se esperaba «Saldo inicial n.º 1». La lista ETIQUETAS_DE_CLASE de cliente/src/modulos/inventarios/composables/compartido/etiquetas.ts no tiene saldo_inicial (infiero que esa es la causa). No es el «renglón de saldo inicial del Kardex» que quedó para Después (C10), que es el saldo al empezar el período. Captura 14b-kardex-arriba.png. _Pasos:_ tiendadueno: Inventarios, Operación, Existencias, tocar Cemento (saco) sin poner fechas.
- **4C3. Media.** La cifra de la hoja «La compra nueva: Q806.40; con ella, Q20,854.40» no aparece en el camino del guion. Después de registrar y recibir la compra, Nuevo pago sigue diciendo «por pagar Q 20,048.00», y la hoja no manda a ninguna otra pantalla antes de pagar. Quien lee la hoja en voz alta se contradice con la pantalla. No busqué si otra pantalla suma Q20,854.40 antes del pago. Captura 34-pago-prov.png. _Pasos:_ Seguir los minutos 11-14 y, en el paso 7, mirar el selector «Proveedor».
- **4C4. Baja.** Salir de «Registrar factura» sin haber escrito nada pregunta «¿Salir sin registrar? Lo que escribió en este documento se perderá». Es falso con el formulario vacío y sale si quien enseña entra y se devuelve. Captura 52-salir-vacio.png. _Pasos:_ tiendadueno: abrir Registrar factura y, sin tocar nada, ir a «Inicio» u otra pantalla del menú.
- **4C5. Baja.** A 360x740, en la ventana Cobrar, el «Vuelto: Q 44.00» y lo que sigue quedan bajo los botones fijos al escribir lo recibido. Hay que desplazar para decirle el vuelto al cliente antes de cobrar. Después de cobrar sí se ve en el comprobante. Captura m08-cobrar-lleno.png. _Pasos:_ tiendacajera en 360 px: 2 cementos y 3 focos, Cobrar, elegir el motivo, «Recibe (Q)» = 300.

Sin probar: Celular real por cable USB o https: los 360 px fueron emulados en Chromium. Modo oscuro. Imprimir, compartir y exportar a Excel o PDF (comprobantes, recibos y reportes). A 360 px no registré la compra, la recepción, el pago ni el cobro; solo abrí los formularios y probé el monto del cobro. El banco antes del cobro y del pago (Q43,461.88) no lo abrí en ese momento; lo deduje de Nuevo pago. Anular o devolver ventas, cobros y pagos, y los permisos con 403: no están en el guion. De la cajera solo miré su menú. Guiones Finca y Oficina y sus comprobaciones (libros y PDF, T-1, pago en efectivo): no eran mi empresa. Cronometraje del guion con una persona presentando. No escribí pruebas automáticas: el encargo pedía no cambiar código.

### Oficina (ensayo)

- **4O1. Media.** PDF del Libro de compras: la columna «Número» parte el número en dos renglones que quedan montados uno sobre otro («2026-12-» encima de «ARRENDANTE», «SERVICIOS» y «SUMINISTROS») y cuesta leerlo. Pasa en las tres filas, en noviembre y en diciembre. Se esperaba el número completo y legible en un libro legal. Dato: la letra mide 6.5 pt y los dos renglones distan 5 pt. No está en el guion, pero avergüenza si la contadora abre el PDF. Es lo que quedó de 3O7. Solo vi el borrador, no el emitido con folios. _Pasos:_ oficinacontadora, Jocotal, Libro de compras, Reportes, Libro de compras, diciembre (o noviembre) de 2026, «Ver borrador (PDF)». Archivos descargas/compras-dic.pdf y descargas/compras-nov.pdf.
- **4O2. Media.** PDF de los libros de compras y de ventas: en la hoja 2 el título «Resumen mensual» se imprime encima de «Período: diciembre de 2026» y ninguno de los dos se lee limpio. Se esperaba el título debajo del período, con su espacio. _Pasos:_ «Ver borrador (PDF)» en Libro de compras o en Libro de ventas y mirar la hoja 2. Archivos descargas/compras-dic.pdf y descargas/ventas-dic.pdf.
- **4O3. Media.** El guion cierra diciembre el 04/01/2027 y la revisión del cierre muestra: «Cierre de fin de año: deje abierto el período hasta el corte de proveedores (enero o febrero), porque una factura de diciembre que llega con diciembre cerrado se registra en enero». El presentador hace delante de la contadora lo que el programa acaba de desaconsejar, y la hoja no dice qué responder. Se esperaba que la hoja lo explicara o que el guion solo enseñara la revisión sin cerrar. _Pasos:_ Contabilidad, Operación, Cierre de mes, «Revisar y cerrar» (minutos 14–16 y 18–19). Captura capturas/24-revision.png.
- **4O4. Baja.** Dos nombres de la hoja no están así en pantalla. «IVA por pagar Q2,640.00» aparece en el SAT-2237 como «Impuesto por pagar», al final de una página larga. «Líquido Q10,207.34» aparece como «Neto a pagar». Quien no conoce el programa tiene que buscarlos. _Pasos:_ Seguir la hoja en los minutos 5–8 (Datos para el SAT-2237) y 10–12 (Planilla del período).
- **4O5. Baja.** PDF del Libro de ventas: el encabezado de columna sale cortado, «Ventas con factura especial (IVA retenido en su…». _Pasos:_ Libro de ventas, diciembre de 2026, «Ver borrador (PDF)», hoja 1. Archivo descargas/ventas-dic.pdf.
- **4O6. Baja.** La partida automática de la factura recién registrada muestra «Documento de respaldo: —», aunque viene de la factura EJEMPLO-BANDEJA-2. La partida de la planilla también sale con «—». Se ve justo al tocar «Ver partida» frente al cliente. _Pasos:_ Registrar el DTE de Berta Guayabal y tocar «Ver partida». Captura capturas/06-partida.png.
- **4O7. Baja.** En el Libro Diario impreso, algunas partidas de pago de impuestos ponen primero la línea del Haber (Bancos) y después la del Debe, por ejemplo «Nota de débito 5: ISR por pagar» y «Nota de débito 6: Retenciones de ISR por pagar». Una contadora espera el Debe primero. _Pasos:_ Impresión de libros, Ejercicio 2026, «Ver copia de prueba», hoja 3. Archivo descargas/diario.pdf.

Sin probar: Guiones de Finca y Comercio, y sus correcciones (T-1, pago en efectivo, Rotación contra Ventas por producto): este encargo fue la oficina. Celular y 360 px. Modo oscuro: solo Cuadraturas, Estado de resultados, Libro de ventas y Cierre de mes. «Imprimir en definitivo», «Emitir con folios», habilitaciones y exportaciones a Excel, para no gastar folios en la demo compartida. PDF del Libro Mayor, de Inventarios y de Estados Financieros. El balance y el estado de resultados impresos se generaron con la impresión de Chromium, no en papel. Reabrir diciembre, anular o eliminar el documento registrado y otros casos de borde. No escribí pruebas automáticas para los renglones montados del PDF porque el encargo pedía no cambiar código. Cronometraje del guion con una persona presentando.

## Comprobación en pantalla de DEMO-6n (2026-12-24)

Los 4F, 4C y 4O quedaron corregidos; los tres guiones se recorrieron otra vez y la demo se repone como nueva. Quedan tres detalles de mensajes, para después:

- **5N1. Baja.** Cobrar: con un «Monto recibido» mal escrito que no es de comas (1950.001, 1000.555, 1.000.50 o -5) y una factura marcada, el campo no dice qué tiene mal. La barra muestra «Recibido Q 0.00» (o «-Q 5.00») y al registrar sale «Está cobrando a las facturas más de lo que recibió: corrija el monto recibido», que no explica el error. No se envía nada, así que no se guarda un monto equivocado. Se esperaba un error bajo el campo como el de la coma. No comprobé si ya pasaba antes de DEMO-6n. Captura cap/k03-1950_001.png.
- **5N2. Baja.** Mostrador, «Recibe (Q)» con coma decimal (300,00): mientras el cursor sigue en el campo, el botón Cobrar queda apagado y el único mensaje es «Lo que recibe en efectivo no alcanza para el monto de esa fila», que es falso; a 360 px queda además fuera de la vista. La explicación correcta de la coma sale bajo el campo solo al salir de él. Importa en celulares cuyo teclado trae coma (pendiente ya anotado en DEMO-6n). Capturas cap/k06-recibe-coma.png y cap/k07-recibe-blur.png.
- **5N3. Baja.** Nuevo ajuste: con la cantidad mal escrita (1,05), «Registrar ajuste» sigue encendido y sale el aviso rojo «Revise los campos marcados: falta información», aunque no falta nada: está mal escrita. El campo sí lo explica bien y no se envía nada.

### Observaciones de la revisión de DEMO-6n

- El hallazgo de la ronda anterior quedó resuelto en su causa. En comparacion-de-saldo.ts, normalizarMonto usa sinMiles(texto).trim(): «1250,50», «1,5» y «10,00.5» dan null, también en tarjetas por delEmisorALibros. SaldoTranscrito.vue usa tipo="number" con modo-de-entrada="text", así que sale el error bajo el campo y ClienteHttp no envía. Por lectura del código (no corrí pruebas), comparacion-de-saldo.prueba.ts, saldo-de-tarjeta.prueba.ts y saldo-transcrito.campo.prueba.ts fallarían sin el arreglo.
- Mismo patrón todavía vivo en cliente/src/modulos/bancos/composables/configuracion/niveles-de-aprobacion.ts:21. montoNormalizado hace replace(/[Qq,\s]/g, ''), y «1250,50» queda en el borrador de «Niveles de aprobación» como 125050.00. Con el campo a la vista no se guarda: FilaDeNivelDeAprobacion usa modo decimal, sale el error y ClienteHttp lo detiene. La vía que queda es escribirlo, filtrar con el buscador de Configuración (la tarjeta se desmonta y el borrador se conserva) y volver: el campo muestra 125050.00 sin error y se puede guardar. Es baja porque el monto cambiado se ve antes de guardar. Conviene corregirlo pronto: usar sinMiles(texto).trim() y probar que «1250,50» y «1,5» den null. También contradice la frase del diseño de que sinMiles y numeroEscrito son «la única lectura».
- cliente/src/modulos/contabilidad/composables/edicion-de-partida.ts:40 (anterior al paso). centavosDe toma un negativo como cero y redondea el tercer decimal: «100.555» en Debe se envía como 100.56 y «-500» como 0.00, sin error bajo el campo. Lo atenúan los totales en pantalla, y que el servidor rechaza una línea con Debe y Haber en cero. Un renglón sin cuenta ni descripción y con «-500» se omite sin aviso.
- cliente/src/modulos/cuentas-por-liquidar/composables/liquidacion/edicion-de-liquidacion.ts:95-96 y 184 (anterior al paso). En «Queda sin liquidar», «-5», o «100.555» pegado de una vez, vale 0: la liquidación «cuadra» con todo devuelto y se envía noLiquidado 0.00 con el otro texto a la vista. Tecleando «100.555» no pasa, porque deja de cuadrar. El resumen de confirmación sí dice los montos reales. Falta un error propio cuando centavosDe da null.
- cliente/src/modulos/cultivos/composables/labores/edicion-de-labor.ts:57 (anterior al paso). mediosDeTexto redondea los jornales al medio más cercano y toma el negativo como cero: «1.3» se guarda como 1.50 y «-2» como 0.00, sin avisar. Son jornales, no dinero, pero cambian el costo.
- libro-de-ventas: «IVA que dice la nota» (CamposDeLaNota.vue:94), «IVA según el DTE» (MasDatosDelDocumento.vue:50) y «Otros impuestos» (FilaDeLinea.vue:67) siguen como texto sin modo decimal, y centavosDe de lineas-del-documento.ts:36 no usa sinMiles. Una coma de miles bien puesta («1,000.00») se rechaza con un error visible. No se guarda nada mal, pero no cumple «en todo el cliente la coma bien puesta se entiende».
- ClienteHttp detiene todo envío que no sea GET mientras haya un número mal escrito a la vista, también acciones ajenas a ese campo (por ejemplo, subir un archivo en la misma pantalla). El mensaje nombra el campo, así que se entiende.
- Hoja contra pantallas: los rótulos nuevos que busqué existen en el código. Son «verlos», «Repartir el efectivo», «Pagar», «Recibos para firmar», «Valores por depositar», «Saldo al final», «Impuesto por pagar», «Neto a pagar», «Por completar», «Rentabilidad por parcela» con la columna «Costo por unidad cosechada (gestión)», y el aviso de cierre de fin de año. No la recorrí en el navegador.
- RESUELTO, saldo transcrito de la conciliación: cliente/src/modulos/bancos/composables/conciliaciones/comparacion-de-saldo.ts:21 usa sinMiles, así que «1250,50», «1,5» y «10,00.5» dan null. SaldoTranscrito.vue:89 ya es campo de número con teclado de texto, por los negativos: sale el error bajo el campo y ClienteHttp no envía. La tarjeta queda cubierta porque delEmisorALibros pasa por la misma función. Las pruebas comparacion-de-saldo.prueba.ts:11-15 y saldo-transcrito.campo.prueba.ts fallarían sin el arreglo (leídas, no corridas).
- cliente/src/modulos/bancos/composables/configuracion/niveles-de-aprobacion.ts:21: montoNormalizado todavía quita toda coma («5000,50» daría 500050.00 en el monto desde el que aprueban dos personas). No llega a guardarse: el campo es decimal, muestra el error y ClienteHttp detiene el envío. Conviene pasarlo a sinMiles, con su prueba, para que haya una sola lectura de números, como declara el paso.
- cliente/src/modulos/bancos/componentes/conciliaciones/SaldoTranscrito.vue:54-60: al corregir un saldo mal escrito, formatoInvalido sigue en verdadero hasta salir del campo. El mensaje cambia entonces a «Escriba el saldo como 1250.50…» aunque lo escrito ya sea válido. Es solo visual y se quita al salir del campo o al guardar.
- PDF de los libros de compras y ventas, revisado solo en el código, sin abrir un archivo: serie, número y NIT salen enteros; la fila crece si van en dos renglones; el total no pasa de 553 puntos y no toca la nota (568) ni el pie (584); siguen 32 filas por hoja más la del resumen, así que los folios no cambian; «Vienen», «Van» y «Total del período» están bien. El nombre del proveedor o cliente sí puede recortarse con «…»; el NIT entero lo identifica. Falta verlo en papel, sobre todo una hoja con las 32 filas partidas, donde la letra se reduce.
- Orden Debe y Haber: correcto. La ficha de la partida y el Diario ponen primero el Debe y conservan el orden guardado dentro de cada lado; el borrador se muestra como se escribió. Es presentación: no cambia importes ni lo guardado.
- Respaldo de la partida: «Registro de origen:» más la glosa es correcto para la partida automática, y no inventa un documento. Solo se ve en pantalla; el Diario impreso no tiene columna de respaldo, y el paso ya lo deja anotado como pendiente.
- Cierre de diciembre en la hoja (servidor/src/demo/hoja/oficina-minutos-de-cierre.ts:53): el texto coincide con el aviso real del sistema, distingue cerrar el mes de cerrar el ejercicio y aconseja bien. Matiz: «el último mes cerrado se puede reabrir» deja de valer si el mes ya se imprimió en definitivo en un libro (exigir-meses-abiertos.ts:27). Convendría agregar «mientras no se haya impreso en definitivo».
