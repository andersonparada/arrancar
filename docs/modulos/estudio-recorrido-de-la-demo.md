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
