# Restos de Presupuestos: PRES-A6S, A7 y QA-20 (2026-12-29)

## PRES-A6S

- Hallazgo de la ronda: resuelto en su causa (leyendo el código y calculando a mano; no corrí pruebas ni el git diff, porque no tengo consola). `repasarPrevisto` ya no guarda un total: guarda un sobrante por depósito con su mes, y `depositadoPorMarca` (servidor/src/modulos/presupuestos/dominio/dinero/depositos-de-ventas.ts) lo empareja solo con marcas del mismo mes o de un mes vecino. Caso 1 (marca de enero sin depositar, mayo depositado): Q12,000 en junio, antes Q24,000. Caso 2 (Q134,400 depositados en enero o marzo, marca en mayo): Q12,000, antes Q9,600. Las dos pruebas de depositos-de-ventas.prueba.ts fallarían con el total único anterior.
- Tabla rehecha a mano para Q100,000 previstos en mayo. Pendiente y «Ya se hizo» sin módulo de ventas: general Q12,000, pequeño contribuyente Q5,000, ICT Q1,500, ISR opcional 5 % de 30,000 + 7 % de 70,000 = Q6,400. Depósito de Q112,000: general Q12,000, pequeño Q5,600, ICT Q1,680, ISR opcional en régimen general sobre la base de Q100,000. Mover, quitar y «Ya se hizo» con módulo de ventas dan lo que dice §10. El ISR opcional no tiene prueba propia para las filas 3 y 5 (venta-hecha.prueba.ts solo recorre IVA general, pequeño e ICT).
- Fila que falta en §10: el resto pequeño (hasta Q100) que se da por terminado deja de estar pendiente y no paga impuesto. Contradice la regla escrita («paga una vez, salvo que se quite»). Son Q12 de IVA como máximo por rubro y mes; basta anotarlo.
- Otra fila que falta en §10: el ingreso atrasado «sin confirmar» sigue pendiente, pero no paga impuesto hasta que se marque o se mueva. Es coherente con la decisión del representante de que no suma, pero la tabla dice que lo pendiente paga. Conviene agregarlo.
- Con depósitos que siempre llegan un mes después y dos o más meses sin declarar, cada depósito se empareja primero con la marca de su propio mes. Ejemplo: ventas marcadas en abril y mayo, depositadas en mayo y junio. El depósito de mayo cubre la marca de mayo, el de junio queda a dos meses de abril y abril paga aparte: Q36,000 en vez de Q24,000. El exceso es de una sola venta y no crece con más meses; sin meses atrasados se corrige solo al avanzar el mes. Falta anotarlo como límite.
- El límite anotado en PRES-A6S habla solo del depósito hecho dos o más meses «después» de la venta. También paga dos veces el depósito adelantado dos o más meses: venta de julio depositada en mayo y marcada en julio. Agregar «antes o después».
- Un sobrante del mes vecino todavía rebaja la marca del mes: vender Q20,000 de más en abril baja el IVA de mayo de Q12,000 a Q9,600. Ya está anotado como límite, se corrige a mano y no se acumula más allá de los meses vecinos. A7 debería decirlo junto a «Ya se hizo».
- Revisión hecha leyendo el código, sin correr pruebas. El hallazgo quedó corregido en su causa: `repasarPrevisto` guarda un sobrante por depósito con su mes, y `depositadoPorMarca` (/home/aparada/proyectos/arrancar/.claude/worktrees/wf_9a00ca05-80e-1/servidor/src/modulos/presupuestos/dominio/dinero/depositos-de-ventas.ts) solo lo empareja con marcas de su mes o de un mes vecino. En depositos-de-ventas.prueba.ts, la prueba de la marca vieja sin depositar daría Q24,000 con el código anterior y la de lo vendido de más en enero o marzo daría Q9,600; ambas esperan Q12,000, así que fallan sin el arreglo.
- El emparejamiento toma primero el mismo mes y puede dejar una marca sin su depósito. Ejemplo: ventas de abril y mayo ya marcadas, depositadas en mayo y en junio. El depósito de mayo cubre la marca de mayo, el de junio no encuentra marca libre y la de abril queda entera. Solo sale un impuesto de más si abril sigue sin declarar cuando se consulta en junio. Se arreglaría buscando cubrir lo más posible antes de preferir el mismo mes; al menos conviene anotarlo entre los límites del diseño y agregar una prueba con dos marcas y dos depósitos.
- La ventana vale en los dos sentidos: lo vendido de más en abril todavía le resta a la marca de mayo (Q9,600 en vez de Q12,000 con Q20,000 de sobrante). El diseño lo anota como límite, pero la prueba solo cubre enero y marzo; falta fijar el caso del mes vecino.
- Un depósito hecho dos o más meses después de la venta marcada paga otra vez si el mes de la venta sigue sin declarar. Está anotado como límite en el diseño; A7 debería avisarlo junto a «Ya se hizo».
- `parejas` arma todas las combinaciones de marca y depósito antes de filtrar por la ventana, con toda la historia de los presupuestos. Con miles de depósitos y muchas marcas crece sin necesidad; basta filtrar por mes dentro del recorrido.
- Esta ronda solo cambia cálculo en el dominio: no toca permisos, RLS, transacciones, candados, idempotencia ni auditoría. En el resto del paso, la única consulta cambiada es la de Bancos, que suma una columna de lectura.
- Pendiente: Si después de «Ya se hizo» se registra el depósito de esa misma venta (sin módulo de ventas), el impuesto se cuenta dos veces, de más; hay que deshacer la marca. A7 debe avisarlo o proponerlo.
- Pendiente: Un rubro de intereses debe tener «Paga IVA» apagado y nace encendido: encendido, el depósito de intereses no lo consume y lo previsto le suma IVA. A7 debe decirlo en la pantalla.
- Pendiente: Para el contador: en régimen general una venta de control (sin factura) no paga IVA, y lo previsto que consume deja de pagarlo. No lo cambié porque no estaba en los hallazgos.
- Pendiente: Para el contador: un rubro de ingreso sin IVA (por ejemplo intereses) paga el 5 %, el ICT o el ISR mientras está previsto, como cualquier venta.
- Pendiente: El módulo sigue en su rama: no va a main antes del 15-02-2027.
- Pendiente: Contador: confirmar que, con Contabilidad, también sea venta el depósito de un concepto propio a un rubro que tributa. Amplía su regla de contar solo «Cobros a clientes».
- Pendiente: Límite del primer arreglo: un depósito de una venta no presupuestada (sin módulo de ventas) también descuenta de lo marcado «Ya se hizo», que entonces paga de menos. Se cambia a mano en el mes y quedó anotado en el diseño.
- Pendiente: Caso no cubierto: si hay una venta atrasada sin confirmar, el depósito posterior a un «Ya se hizo» consume ese atraso en vez de sobrar, y la venta marcada puede pagar dos veces.
- Pendiente: Un concepto propio de intereses sin «Pide datos de intereses» ni «Cargo bancario», en un rubro que tributa, se cuenta como venta. El rubro nace con «Paga IVA» encendido, y A7 debe advertirlo.
- Pendiente: Coordinador: borrar las bases de pruebas del prefijo t_presi.
- Pendiente: Límite que queda: un depósito de una venta no presupuestada, hecho en el mes de una venta marcada o en un mes vecino, todavía la descuenta y lo marcado paga de menos; se cambia a mano en el mes.
- Pendiente: Límite que queda: un depósito hecho dos o más meses después de la venta no descuenta la marca, y el impuesto sale dos veces; se cambia a mano en el mes.
- Pendiente: El tamaño de la ventana (un mes) es una elección mía; conviene que la confirme el contador o el representante del usuario.

## PRES-A7

- Resuelto, plazo de pago: el servidor manda mesesParaPagar, sentido y mide en porResponder, sinConfirmar y previsto (servidor/src/modulos/presupuestos/dominio/dinero/armar-dinero.ts). notaDePlazo, avisoDeMovido y consecuencia (cliente/src/modulos/presupuestos/composables/dinero/marca.ts) dicen el mes real, con la misma cuenta que repartirPrevisto (mes nuevo + plazo). Las pruebas de armar-dinero.prueba.ts y dinero.prueba.ts con plazo 1 y 2 fallarían sin el arreglo.
- Resuelto, «solo dinero» que entra: se quitó esIngreso; las opciones y la consecuencia salen de `sentido`, y la frase del impuesto solo aparece con mide === 'ingreso'. Las pruebas del servidor y del cliente con un préstamo «solo_dinero» que entra fallarían sin el arreglo.
- cliente/src/modulos/presupuestos/componentes/dinero/VentanaDeMarca.vue: que las opciones («Ya lo recibí» o «Ya lo hice o lo pagué») se elijan por `sentido` no tiene prueba; solo la consecuencia la tiene. Si alguien vuelve a poner `mide` en la plantilla, ninguna prueba falla.
- cliente/src/modulos/presupuestos/composables/dinero/marca.ts: marcaNueva propone siempre el mes siguiente al actual. Si lo que se marca ya es de ese mes, «Será en otro mes» abre con el selector vacío (mesesParaMover lo quita de la lista), pero el texto dice «Mover a» ese mismo mes. El servidor acepta mover al mismo mes: avisa «Movido.» y queda una marca que no cambia nada; se puede deshacer y no altera cifras. Arreglo: proponer el primer mes de la lista y que MarcarPrevisto rechace mesNuevo igual a mes.
- cliente/src/modulos/presupuestos/componentes/dinero/MarcasHechas.vue: «Movido · de abril a mayo» y el aviso «Movido.» de la ventana no dicen el mes de pago cuando hay plazo. No es falso, porque la ventana sí lo dice antes de guardar, pero ahí conviene repetirlo.
- cliente/src/modulos/core/composables/usar-carga.ts (ya era así): si se cambia rápido entre 6, 12 y 24 meses, una respuesta lenta puede llegar después y dejar en pantalla un plazo distinto del elegido.
- El Excel no dice el plazo ni el mes de pago de lo atrasado: la hoja «Hoy y atrasado» solo trae el mes previsto.
- Pendiente: No se vio en el navegador: siembras, impuesto cambiado a mano, ficha del aguinaldo o Bono 14, archivo de Excel descargado ni un usuario con permisos parciales.
- Pendiente: Falta la pasada de QA con alguien que nunca hizo un presupuesto, antes de unir a main.
- Pendiente: El ofrecimiento del aguinaldo o Bono 14 solo lleva a «Dinero por mes»: no propone el renglón ni el monto.
- Pendiente: Siguen los pendientes de A6: pagos directos sin documento que no se reconocen, anticipos, tasas sin vigencias y «no mueve dinero» en costo de ventas. Órdenes y «recibido sin factura» entran con los pasos B y C.
- Pendiente: El coordinador debe borrar las bases de prueba del prefijo t_presh.
- Pendiente: La rama no va a main antes del 15 de febrero de 2027.
- Pendiente: Los textos nuevos no se vieron en el navegador (ni a 390 px ni en modo oscuro).

## QA-20-R

- Revisión solo por lectura: no corrí pruebas. D1, D2, D3 y D5 quedan corregidos en su causa. El lote repetido se resuelve bajo el candado del presupuesto, y las consultas nuevas corren en la transacción con RLS.
- D5: la idempotencia del lote solo se prueba con el doble en memoria (guardar-renglones-en-lote.prueba.ts) y en el cliente. Falta una prueba de API que mande dos veces el mismo lote contra PostgreSQL: nada ejercita `huellaDeEnvio`, el guardado de las dos columnas ni el 409 con la base real.
- D3: usar-guardados.prueba.ts solo prueba el contador `pendientes`. Si se quitara `usarAvisoAlSalir` de usar-pantalla-de-ficha.ts o el `IndicadorDeGuardado` de la ficha, ninguna prueba fallaría.
- C3: la prueba de API busca «ya es el principal», texto que ya traía el mensaje anterior de la base («Otro presupuesto ya es el principal…»), así que pasa sin el arreglo. Debería buscar el nombre del presupuesto. Tampoco se prueba aprobar con `esPrincipal: true` y los meses ocupados.
- D4 (advertencia al importar) y el historial de C2 (Ampliación, Reducción, Traslado) no tienen prueba; son textos de pantalla.
- D2: la prueba solo cubre una factura simple. No cubre la nota de crédito que resta, la factura con retención (neto), que lo ya asignado a un fondo deje de contar, ni el total negativo, que se omite sin decirlo.
- D5, caso raro: si se pierde la respuesta de un envío que sí entró y la persona quita uno de esos meses y vuelve a agregar exactamente lo mismo, la clave se repite. El servidor no agrega nada y la pantalla dice «Anotado en N meses».
- D5: crear desde una casilla de la cuadrícula (`pedir` en usar-celdas.ts) usa el mismo lote sin clave. El riesgo es menor porque recarga y vuelve a mirar la fila antes de guardar.
- El 409 del lote reutiliza `ClaveDeCambioReutilizada`, cuyo mensaje dice «Revise el historial»; en un borrador no hay historial de cambios que revisar.
- D1: con Contabilidad como fuente del gasto y sin Inventarios, la compra para bodega sigue saliendo también como gasto «Sin rubro» por su cuenta, y como facturado sin contabilizar. El diseño dice, sin esa salvedad, que no sale «Sin rubro» en gastos.
- D1: se decide con los módulos activos hoy. Al encender Inventarios, las compras anteriores sin marca dejan de contar en el rubro de compra y pasan a gastos, también en presupuestos ya aprobados. Conviene anotarlo en el diseño.
- C2: `agregadoDespues` se deduce de original en cero y vigente mayor que cero. Un renglón anotado en Q0.00 en el borrador y luego ampliado se verá como «Agregado después de aprobar».
- Pendiente: C4: el mensaje de cuenta o concepto ya usado no dice qué rubro lo tiene (falta una consulta nueva).
- Pendiente: C5: se aceptan dos presupuestos con el mismo nombre y meses; es regla de producto.
- Pendiente: C8: el error de una casilla no dice de qué mes es.
- Pendiente: Los documentos con destino Cuentas por liquidar que nadie ha recogido no salen en «Dinero por mes»; falta decidir si ese dinero ya salió con el anticipo.
- Pendiente: Ver los arreglos en el navegador a 390 px y en computadora, y probar lo que QA-20 no alcanzó.
- Pendiente: Al integrar, correr la suite completa y borrar las bases del prefijo t_qa20.
- Pendiente: La rama no va a main antes del 15-02-2027.
