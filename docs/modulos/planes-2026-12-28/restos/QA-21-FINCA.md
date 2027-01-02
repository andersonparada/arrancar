# QA-21 de la finca desde cero (1 de enero de 2027): lo que queda

Recorrido de la primera finca con todo lo nuevo; lo corregido está en `docs/PLAN.md` y la tabla de pasos en `docs/modulos/lista-primer-cliente-finca.md`. No es el QA-21 del 29 de diciembre, aunque comparten número.

## Decisión del representante del usuario

**Hallazgos del recorrido de la finca: decisión del representante del dueño (2027-01-01)**

**Regla aplicada** (`docs/modulos/lista-primer-cliente-finca.md`): entra «ahora» lo que, en el uso normal de esta finca, impide trabajar, da cifras malas, pierde datos, incumple la ley o abre un hueco. Sumo textos cortos que asustan o mandan al lugar equivocado. Números según el orden de la lista. El 20 repite parte del 12.

Leí los documentos y parte del código; no corrí pruebas. Todo queda **decidido**. Nada se escala al dueño.

### 1. Ahora (antes del 1 de febrero)

**Primero: impiden trabajar o dan cifras malas**

| # | Decisión | Palabras en pantalla |
|---|---|---|
| 13 | Los conceptos de Bancos existen desde que la empresa tiene Bancos, sin abrir ninguna pantalla. El archivo del contador importa a la primera, también en empresas ya creadas. | Sin texto nuevo. |
| 2 **CONTADOR** | El mes anterior con movimientos y sin declarar **no** se toma como «primer mes»: el remanente queda sin dato, nunca Q0.00. Se avisa y se deja escribir el saldo. En el verdadero primer mes también se pregunta: la finca puede traer remanente de enero. | «Falta declarar diciembre de 2026. Según lo anotado, ese mes deja Q74.57 a su favor. Márquelo como declarado o escriba aquí el saldo de su formulario.» Primer mes: «¿Le quedó saldo a favor del mes anterior? Cópielo de su última declaración. Si no le quedó, escriba 0.» |
| 1 **CONTADOR** | Avisa y pide confirmar; no bloquea. El aviso queda también en la ficha. Nombra solo los impuestos del régimen de la empresa. Si el mes ya se declaró, sigue la regla actual. | «Diciembre de 2026 ya está cerrado en Contabilidad. Esta factura entra al Libro de ventas de diciembre y cambia el IVA y el ISR de ese mes; su partida queda en enero. Avise a su contador antes de declarar.» Botones: «Revisar la fecha» y «Registrar de todos modos». Ficha: «Registrada con diciembre ya cerrado. Su partida está en enero.» |
| 4 **CONTADOR** | La categoría nueva sale sin tipo marcado y hay que elegirlo: proponer «Mercadería» supone un comercio. La hoja dice: «Insumos», tipo **«Suministros»**. El contador confirma «Suministros» o «Materia prima» para abono, semilla y medicina. | «¿Para qué es?»: «Elija». Ayudas: Mercadería, «Lo que compra para vender igual». Suministros, «Lo que usa en el trabajo: abono, medicina, combustible». Producto terminado, «Lo que usted produce o cosecha». |
| 3 | El recibo marcado como inventario ofrece el mismo botón que la factura. | «Recibirla en la bodega». Mientras no se reciba: «Todavía no está en la bodega». |
| 17 | El parto registrado basta para proponer el cambio, aunque falte la fecha de nacimiento. Propone; la persona confirma. Lo valida `experto-ganadero`, también de «Primeriza» a «Cerda». | «SA-002 ya parió. ¿Pasarla de Novilla a Vaca?» Botones: «Sí, pasarla a Vaca» y «Dejarla como Novilla». |
| 18 **CONTADOR** | Avisa si difiere el comprador o el monto; no bloquea, porque una factura puede cubrir más animales. La lista y la ficha muestran número, fecha, comprador y total. El contador dice si se compara con IVA. | «Esta factura es de Pedro Ruiz por Q1,500.00. La venta es a Juan Morales por Q6,000.00. ¿Es la correcta?» Botones: «Elegir otra» y «Sí, ligarla». Ficha: «Factura F-503, Pedro Ruiz, Q1,500.00». |
| 5 **CONTADOR**, solo la partida | La hoja deja de mandar a anular: se abre la venta y se pulsa «Registrar su factura». **Oficina recibe** `cuentas-por-cobrar.regularizaciones.crear`: ya anota facturas y aquí no se mueve dinero (D1-i, sin segunda persona). Pasa de 106 a 107 permisos; con animales, de 113 a 114. Antes, `seguridad` confirma qué más abre ese permiso. Solo si la factura es por otro monto o cubre varias ventas se sigue el camino largo. | Hoja: «Haga la factura en el portal de la SAT. Después abra la venta en “Ventas” y toque “Registrar su factura”. La hace Oficina. No anule la venta ni la anote otra vez.» |

**Después: un solo paso de textos**

| # | Decisión | Palabras en pantalla |
|---|---|---|
| 12 y 20 **CONTADOR** | El aviso del año sale **solo si ese año está cerrado de verdad**. Si solo está cerrado el mes, nombra el mes. Si nada está cerrado, no sale. Se dice una vez, no dos. | «Diciembre de 2026 ya está cerrado. El gasto se anotará en enero. Avise a su contador.» / «El año 2026 ya está cerrado. Avise a su contador antes de guardar.» |
| 6 | Se conservan los 30 días y su lugar en Inicio (decisión anterior, por seguridad). Cambian el texto, y el ámbar por un tono neutro una vez marcado. Sin otros usuarios, no se nombran «los demás». `seguridad` lo confirma. | «La contraseña de Marta López se cambió el 01/01/2027 a las 10:15, al terminar el alta. Se marcó como visto el (fecha y hora). Si usted no lo marcó, o si es su usuario y al entrar no se le pidió poner una contraseña nueva, alguien ya entró: cambie su contraseña y avise a quien le instaló la aplicación.» (texto de `seguridad`, QA-21-D) |
| 8 | No es un error: deja de decir «Falta». El cierre de la carga sigue preguntando. | «Sin libros anteriores. Si nunca los llevó, déjelo así; se confirma al cerrar la carga.» |
| 19 | El mensaje sugiere la causa, sin decir cuántos animales hay. | «No hay animales que usted pueda ver. Si en la finca sí hay, pida a la dueña o al administrador acceso a esa localidad.» |
| 22 **CONTADOR** | Primero qué hacer; el artículo de la ley queda solo en el reporte del contador. El contador dice qué papel vale. | «La baja quedó anotada. Guarde lo que tenga de respaldo (fotos, nota del veterinario, acta) y avise a su contador: sin respaldo, esta pérdida puede pagar impuesto.» |
| 23 | Se corrige en los tres lugares donde aparece. | Venta: «(si no está en Clientes)». Compra: «(si no está en Proveedores)». Dueño de un lote: «(si no está en Clientes ni en Proveedores)». |
| 10, solo una parte | «¿Lleva contabilidad completa?» no sale vacía. | «Elija»: «Sí», «No». Ayuda: «Si no sabe, pregunte a su contador.» |

### 2. Después

| # | Cuándo | Decisión |
|---|---|---|
| 7 **CONTADOR** | Antes del primer cierre de mes | Sin trabajadores ni movimientos de Planilla no se muestran sus párrafos ni sus montos. Basta un trabajador o un saldo para que vuelvan. La cifra negativa se explica: «Falta pasar Q24,240.00 a capital. Lo hace su contador.» |
| 12, «Hechos sin partida» **CONTADOR** | Antes del primer cierre | El saldo inicial de bodega no debe contar como caso pendiente. Mientras tanto vale la hoja: «Volver a procesar». |
| 11 | Primer mes, si compra con efectivo cada semana | «Pagar de contado» en un solo paso, ya anotado. La autorización de la dueña **no** se quita. Por ahora, los cinco pasos de la hoja. **Respuesta del dueño (02-01-2027): compra en efectivo solo de vez en cuando; no sube al primer mes, queda para después.** |
| 9 **CONTADOR** | Primer mes | Explicar o unir los dos recibos y mandar los regímenes derogados al final, en «Ya no se usan». En el recibo: «Total del recibo», no «Total con IVA». La hoja ya dice cuál elegir. |
| 10, el resto **CONTADOR**, solo las notas legales | Primer mes | Código de localidad y de ciclo propuesto solo y editable. Lote del saldo inicial propuesto: «Cosecha anterior». Título «Datos para los impuestos». Notas del contrato plegadas en «Para su contador»; la permuta, solo si paga en especie. |
| 14, 15, 16 y 21 | **Antes de encender «Compras ya pagadas» a un cliente real** | La finca usa Cuentas por pagar, que no convive con esa opción. Si se le enciende, **suben a «ahora»**. |

**Lo ya decidido para «Compras ya pagadas»**
- **14:** si alguna vez tuvo pago, no se ofrece «Eliminar» en la ficha ni al anular. Texto: «Esta compra ya tuvo un pago: se anula y queda en el historial. Después puede registrarla otra vez con el mismo número.»
- **15 CONTADOR:** avisar antes de guardar y en la ficha, y corregir la guía. Texto: «Se pagó antes de contar el dinero por primera vez. No baja del dinero guardado, porque ese conteo ya lo tomó en cuenta. Si en realidad se pagó después, corrija la fecha.»
- **16 CONTADOR:** ofrecer «Pago a proveedores» en la nota de débito y en la transferencia cuando la opción esté encendida. El contador confirma que no quede doble en Proveedores.
- **21:** Oficina **ve** la lista y puede aclarar un «No sé todavía». **Corregir y quitar un pago quedan en la dueña.** Hoy es un solo permiso: se separa «aclarar». La hoja lo dice.

### 3. No se hace
- Quitar el aviso de contraseña al tocar «Entendido» (6): avisa si alguien entró primero.
- Permitir eliminar una compra que tuvo pago (14): se conserva la historia.
- Bloquear la venta en mes cerrado (1) o la factura de otro comprador (18): basta avisar y confirmar.
- Quitar la autorización de la dueña para acortar el pago (11): es la segunda persona donde hay dinero.

### 4. Orden y configuración
- **Orden:** 13, 2, 1, 4, 3, 17, 18, 5; después, el paso único de textos.
- **Antes de programar,** `contador-guatemala` contesta juntos 1, 2, 4, 5, 12/20, 18 y 22.
- **Si el 13 no sale a tiempo:** la hoja dice «Abra Bancos, “Conceptos”, antes de importar los enlaces».
- **Configuración:** ninguna variable nueva. Son avisos y correcciones, no elecciones de negocio.

### 5. Texto para pegar en el diseño

> **Respuesta del representante del usuario (2027-01-01): hallazgos del recorrido de la primera finca.** _El dueño puede revisarla y cambiarla._
> 1. **Antes del 1 de febrero:** conceptos de Bancos creados sin abrir su pantalla; remanente del IVA sin dato, y nunca cero, si el mes anterior no se ha declarado; aviso al registrar una venta con factura de un mes cerrado; categoría de bodega sin tipo propuesto; «Recibirla en la bodega» también en el recibo sin FEL; proponer «Vaca» al primer parto aunque falte la fecha de nacimiento; aviso y datos a la vista al ligar la factura de una venta de ganado; y «Registrar su factura» en la hoja, en lugar de anular.
> 2. Oficina suma `cuentas-por-cobrar.regularizaciones.crear` (107 permisos; 114 con animales), si `seguridad` lo confirma. _Confirmado por `seguridad` (QA-21-D)._
> 3. En un solo paso de textos: año o mes cerrado solo si de verdad lo está, aviso de contraseña, libros anteriores, lista de animales vacía, muerte sin respaldo, «Terceros» y «Elija» en contabilidad completa.
> 4. **Antes del primer cierre:** ocultar lo de Planilla sin trabajadores y no contar el saldo inicial de bodega como hecho pendiente. **Primer mes:** tipos de recibo, códigos propuestos, notas del contrato y, si compra seguido con efectivo, «Pagar de contado».
> 5. Los cuatro puntos de «Compras ya pagadas» van antes de encenderla a un cliente real; la finca usa Cuentas por pagar. Oficina podrá aclarar; corregir y quitar pagos, solo la dueña.
> 6. No cambia: los 30 días del aviso de contraseña, no eliminar una compra que tuvo pago, avisar sin bloquear y la autorización de la dueña al pagar.
> 7. Lo de ley y partidas (1, 2, 4, 5, 7, 9, 10, 12/20, 15, 16, 18 y 22) lo confirma `contador-guatemala`. Nada se escala al dueño.

## Puntos bajos de REMATES-1

- cliente/src/modulos/core/utilidades/ventas-del-dia.ts (avisosDeLasQueNoVan): código muerto. Dentro de `if (noEntran > 1)` se pregunta `noEntran === 1`, y lo mismo con `sinMarcar`; esas ramas nunca corren, porque el singular ya estaba resuelto en la línea anterior. Conviene dejar el archivo como en union-c.
- cliente/src/modulos/bancos/composables/movimientos/lista-sin-movimientos.ts: con cuenta y fechas puestas el texto sale «Puede haberlas de otras fechas o de cuenta.»; debería decir «de otras fechas o de otra cuenta». La prueba solo revisa el caso sin cuenta.
- docs/guias/registrar-compras-ya-pagadas.md: dice escoger el estado «Anulado», pero la opción del filtro se llama «Anulados» (filtros-de-documentos.ts).
- cliente/src/modulos/libro-de-compras/componentes/pagos/MovimientoDelBanco.vue: con `visibilitychange` en vez de `focus`, la lista no se vuelve a pedir si el movimiento se anotó en otra ventana del navegador que no tapa a esta; con pestañas, que es como abre el enlace, sí funciona.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ventas/obtener-tipos-de-factura-de-la-venta.ts: para saber si la venta existe se arma la ficha entera (líneas, pagos, devoluciones, documentos). Es una sola venta y no pesa, pero bastaría una consulta de existencia.
- Pruebas: los singulares cambiados en cada pantalla (cierre de conteo, anulación en lote, periodos, bandeja) no tienen prueba propia, solo la de `contar`. Tampoco hay prueba de que el botón «Ver todas las fechas» recargue la lista, ni recorrido a 390 px de `texto-completo` (el recorrido ya está anotado como pendiente en LC-DP.md).
- Revisión solo por lectura del código: no se corrieron pruebas ni tipos.

## Puntos bajos y respuestas del contador en QA-21-C

- RESUELTO, por lectura del código (no corrí pruebas ni la carga de la demo). La carga declara en orden todos los meses menos el último, y el primero lleva retenciones y crédito en 0.00 (servidor/src/demo/oficina/declaraciones.ts, llamado desde cargar.ts:62, antes de la bandeja y del cierre contable). Así el mes del guion arranca del cierre calculado del mes previo y el SAT-2237 de A debe dar Q2,640.00. También quedan cubiertos B (Q960.00) y el SAT-2046 de C (Q900.00). La contadora es la propietaria de la cuenta y tiene el permiso de declarar.
- PRUEBAS del arreglo: declaraciones.prueba.ts exige las rutas, el orden, los saldos en cero y que el último mes quede sin declarar. comprobarImpuestoAPagar (comprobar-libros.ts) lee /libro/sat-2237 en todos los meses de A, B y C, y falla si la pantalla diría «Por confirmar» o si la cifra difiere. Límite: si alguien quita la llamada de cargar.ts, la suite común no lo nota; solo lo detectan la comprobación de la demo y carga-completa.prueba.ts con DEMO_COMPLETA=1. Conviene correrla una vez al integrar.
- Demo, detalle de fechas: la cuota de pequeño contribuyente de C se paga desde el día 12 (impuestos.ts:43), pero su declaración se fecha desde el 24. En la práctica el SAT-2046 se presenta y se paga junto. No cambia ninguna cifra; bastaría usar la misma fecha.
- CONTADOR, punto 2 (remanente del IVA): CORRECTO. Un saldo desconocido no es cero. El crédito fiscal que sobra pasa al mes siguiente, y solo vale el de la declaración presentada. El código deja el saldo sin dato, avisa y pregunta también en el primer mes. Ajuste de texto opcional: el crédito fiscal y las retenciones de IVA son dos saldos distintos del formulario, y el aviso «deja Q74.57 a su favor» los suma; convendría decir cuánto es de cada uno, porque se escriben en casillas separadas.
- CONTADOR, punto 1 (venta en mes cerrado): CORRECTO. El impuesto sigue la fecha de la factura, y la partida va al primer día abierto. Avisar sin bloquear es buena práctica, no exigencia legal. Detalle: impuestosDe (libro-de-ventas/dominio/mes-cerrado.ts) dice «el IVA» para todo régimen que no sea el general; una empresa exenta de IVA pero sujeta a ISR leería el impuesto equivocado. No afecta a esta finca.
- CONTADOR, punto 4 (abono, semilla y medicina): usar «Suministros». Es opinión técnica: se consumen en el trabajo y su costo llega a la siembra al aplicarlos. «Materia prima» queda para lo que se transforma en un producto, como la leche en una quesería. La hoja ya lo dice así. La contabilidad de la finca no queda mal con esta elección.
- CONTADOR, punto 5 (Registrar su factura): CORRECTO por lo ya resuelto en CT-P4 = A y D1-i. No se anula la venta ni se anota otra vez: se pasa el IVA pendiente de documentar (2.1.30) a débito fiscal, sin duplicar ingreso, deuda ni salida de bodega. Si es mercadería, el mes del impuesto es el de la entrega; si ese mes ya se declaró, el contador ve si rectifica. Falta la confirmación de `seguridad` sobre el permiso. **Confirmado por `seguridad` (QA-21-D):** sí se le puede dar a Oficina, sin cambiar código; no sumarle `regularizaciones.anular` ni `libro-de-ventas.documentos.anular`.
- CONTADOR, puntos 12 y 20 (aviso del año): correcto lo hecho con el mes cerrado. Para el resto preciso mi pedido anterior: si Contabilidad está activa y el mes de la factura sigue abierto, el aviso «un año que puede estar cerrado» debe quitarse, porque la partida queda en su propio mes. Si Contabilidad está apagada, debe quedarse, porque el sistema no puede saberlo. No hace falta el texto «El año 2026 ya está cerrado»: basta nombrar el mes. El cambio va en conElMesCerrado (libro-de-compras/aplicacion/casos-uso/documentos/aviso-de-mes-cerrado.ts). Es un texto de más, no una cifra mala; puede ir en el siguiente paso.
- CONTADOR, punto 18 (ligar la factura de ganado): comparar CON IVA, total de la factura contra total acordado con el comprador, que es lo que hace el código. Comparar sin IVA daría diferencias falsas en el régimen general. Debe seguir como aviso, porque una factura puede cubrir varios animales. Queda anotado que la factura escrita a mano solo avisa en la ficha, no antes de guardar.
- CONTADOR, punto 22 (muerte de animales): texto aceptable. Ley: el art. 3 num. 7 de la Ley del IVA (Decreto 27-92) grava el faltante de inventario, salvo perecederos, caso fortuito, fuerza mayor o delitos contra el patrimonio; según el fragmento del reglamento que encontré, la fuerza mayor se hace constar en acta notarial. Papel que vale: acta notarial, hecha cuanto antes; en robo, la denuncia certificada. Las fotos y la nota del veterinario ayudan como prueba, pero por sí solas no bastan. Sugiero decir «acta notarial» en vez de «acta» en avisos-fiscales-de-baja.ts:31. El soporte para deducir la pérdida en el ISR (Decreto 10-2012, art. 21) no lo pude cotejar en el texto oficial: lo confirma el contador de la finca. Fuentes: https://gt.vlex.com/vid/ley-impuesto-valor-agregado-1075701258 (consultada solo en el resumen de la búsqueda).
- CONTADOR, puntos para después (7, 9, 10, 15 y 16): ninguno impide unir. 7: ocultar Planilla sin trabajadores ni saldos es correcto; basta un saldo para que vuelva. 9: «Total del recibo» es correcto, porque un recibo sin factura electrónica no da crédito fiscal. 10: plegar las notas legales es correcto si siguen a la vista del contador. 15: correcto, el conteo inicial ya trae ese pago. 16: correcto solo si la nota o transferencia carga Proveedores y esa compra no tiene otra salida anotada; debe probarse antes de encender «Compras ya pagadas».
- Sin defecto: el hallazgo de la demo quedó corregido en su causa. `declararMesesPresentados` (servidor/src/demo/oficina/declaraciones.ts) declara por la API, con la contadora y en orden, todos los meses menos el último; el primero lleva los dos remanentes en 0.00. Así el mes del guion parte de un cierre calculado. La contadora es propietaria y tiene `periodos.declarar`. El bloqueo de declarados viene apagado, y la bandeja y el cierre de meses van después, así que no chocan. `comprobarImpuestoAPagar` compara `remanentes.impuestoAPagar` de A (2,640.00), B (960.00) y C (900.00, SAT-2046) en cada mes y falla si queda «Por confirmar»; corre en cada carga de la demo (servidor/src/demo/carga.ts).
- No corrí pruebas (así lo pedía el encargo). La prueba que siempre corre (declaraciones.prueba.ts) solo revisa qué se envía, con un doble: no falla si alguien quita la llamada en cargar.ts. Eso lo detecta carga-completa.prueba.ts, que se salta sin DEMO_COMPLETA=1, o la propia carga de la demo. Conviene correrla una vez al integrar.
- servidor/src/demo/oficina/declaraciones.ts: la empresa C paga su cuota desde el día 12, pero la declaración queda con fecha de presentación desde el 24. Es solo una incoherencia visible en el historial de períodos; ninguna cifra cambia.
- Las otras demos con Libro de ventas (ferretería y quesería) no declaran meses: si alguien abre allí «Datos para el SAT-2237» puede ver «Saldos por confirmar». Sus guiones no abren esa pantalla.
- cliente/src/modulos/ganaderia/composables/salidas/edicion-de-liga.ts: `esOtroMonto` compara solo el número y el servidor (diferencias-del-documento.ts) también compara la moneda. Con igual monto en otra moneda no se pregunta antes de ligar, aunque la ficha sí lo avisa después.
- En escenario-de-documentos-en-memoria.soporte.ts y escenario-de-ventas.soporte.ts, `PeriodosContablesEnMemoria` se insertó entre el comentario «Todo lo que necesitan…» y su función: el TSDoc quedó sobre la clase equivocada.

## Pendientes de las entregas

- Recorrer en el navegador a 390 px, en claro y oscuro, la opción del movimiento del banco en varias líneas y 'Ver todas las fechas' en Notas y Transferencias.
- Confirmar en la demo que las notas de débito del recorrido tenían fecha fuera del filtro; la causa de 'Todavía no hay notas' se dedujo del código.
- Confirmar que «no deja» claro en la guía se refería al filtro 'El proveedor le debe' con las facturas anuladas.
- Quedan posibles '1 ...s' en Libro de ventas y en avisos de cartera, que no se tocaron.
- El reporte de movimientos de Bancos no se revisó para su texto de lista vacía.
- Coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_rem1.
- Contador: confirmar los textos del remanente (2), «Suministros» o «Materia prima» para abono, semilla y medicina (4), si el monto de la factura ligada se compara con IVA (18) y qué papel respalda una muerte (22).
- 12 y 20 sin terminar: sin nada cerrado sigue saliendo «un año que puede estar cerrado». Quitarlo contradice lo pedido antes por el contador (validacion-h7-h11-retenciones.md y diseno-datos-libro-de-compras.md §4.2), y Contabilidad no dice si el año está cerrado.
- Seguridad: confirmar qué más abre cuentas-por-cobrar.regularizaciones.crear (5) y el texto nuevo del aviso de contraseña (6), que ya no dice que, si no se pidió contraseña nueva, alguien entró. **Resuelto en QA-21-D:** el permiso se confirma y el aviso vuelve a decir que alguien ya entró.
- Experto ganadero: validar la propuesta de «Vaca» y «Cerda» al primer parto (17).
- La nota de mes cerrado no está en la ficha de la venta de Ventas y cobros, solo en la del Libro de ventas. Una factura escrita a mano al ligarla no se confirma antes; solo avisa la ficha.
- El rol Oficina de la demo no se cambió.
- Para después, según el representante: 7, 9, el resto de 10, 11, «Hechos sin partida» de 12, y 14, 15, 16 y 21 antes de encender «Compras ya pagadas» a un cliente real.
- La quesería (demo opcional, pequeño contribuyente con Libro de ventas) tampoco declara sus meses, así que su SAT-2046 diría «Por confirmar» si alguien lo abre. No vi que su guion lo use, y no la cambié.
- No corrí `demo/hoja/carga-completa.prueba.ts`: la hoja y el guion no cambiaron.

## Lo que queda de QA-21-D

- Comprobado leyendo el código, sin correr pruebas: el hallazgo medio quedó corregido en su causa. `conElMesCerrado` solo quita el aviso del año con el mes abierto si `contabilidad.fecha_de_inicio` existe y la fecha de la factura es igual o posterior, el mismo criterio de `planDesdeElInicio`. Las pruebas en memoria (inicio nulo y 2026-01-01) y las de API (inicio posterior y sin inicio) fallarían sin el arreglo; la de API del mes abierto ya fija un inicio anterior a diciembre.
- Documentos desactualizados tras el arreglo: la bitácora de docs/PLAN.md («El aviso del año de una factura solo sale sin Contabilidad») y la fila QA-21-D de docs/modulos/lista-primer-cliente-finca.md («el aviso del año solo sin Contabilidad») no dicen que también se conserva sin fecha de inicio o con la factura anterior a ella.
- El TSDoc de `ResponderFechaDeInicio` y de contabilidad/composicion/fecha-de-inicio.ts dice que responde a Cultivos y Activos fijos; ahora también la usa el aviso del Libro de compras (ya la usaban otros módulos). Solo es texto.
- En lo-anotado-del-mes.ts la primera línea del TSDoc de `loAnotadoDelMes` quedó más larga que las demás; solo es formato.
- Coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_qa21d.
- Posible choque al unir con el otro agente de «Compras ya pagadas»: toqué una palabra de docs/guias/registrar-compras-ya-pagadas.md, y puede haber cambios cercanos en lista-primer-cliente-finca.md y en la bitácora de PLAN.md.
- Parto del mismo día del alta: cambiar la categoría sigue pidiendo una fecha posterior (la opción b del ganadero queda para después).
- Una factura escrita a mano al ligarla a una venta de ganado sigue avisando solo en la ficha, no antes de guardar.
- Quedan puntos bajos que no son de texto: visibilitychange en el movimiento del banco, consulta de existencia en los tipos de factura, pruebas de singulares, recorrido a 390 px y la fecha de la cuota de la empresa C en la demo.
- Los cambios de pantalla no se vieron en un navegador.

## Lo que queda de QA-21-E

- cliente/src/modulos/core/utilidades/codigo-propuesto.ts: si el operador no ve muchas localidades (accesos por registro), la propuesta avanza de uno en uno y puede mandar hasta 51 POST seguidos antes de rendirse y mostrar el conflicto. No queda nada repetido: lo impide la restricción única por empresa.
- cliente/src/modulos/core/utilidades/codigo-propuesto.ts, codigoNumerado: Number() acepta formas como «L-1E3» (cuenta como 1000), y un código como «L-2027» hace que se proponga «L-2028». Es solo cosmético; bastaría con exigir dígitos con una expresión regular.
- cliente/src/modulos/cultivos/composables/ciclos/codigo-de-ciclo.ts: con un cultivo de 12 letras y más de 99 ciclos del mismo año, el código propuesto pasa de 20 caracteres y el servidor lo rechaza por validación. El usuario puede escribir otro.
- servidor/src/modulos/ganaderia/aplicacion/casos-uso/animales/reclasificar-animal.ts: al corregir la categoría del alta no queda en la base la categoría anterior (ni historial ni auditoría; solo el evento, que hoy nadie escucha). Si luego se anula el parto, la ficha queda como «vaca» desde el alta sin rastro de que entró como «novilla». Editar el animal ya corrige igual y la regla del proyecto no exige auditar este caso.
- servidor/src/modulos/parcelas/dominio/notas-de-contrato.ts: con renta en dinero la nota ya no menciona el IVA del arrendamiento, que también se causa. Antes solo se decía al hablar de la renta en especie; conviene que el contador confirme el texto.
- Los composables usar-codigo-de-ciclo, usar-codigo-de-localidad y proponerLote no tienen prueba propia; solo se prueba la lógica pura. Las pruebas del servidor (código a la vez, parto el día del alta, nota de permuta) sí fallarían sin el cambio, según la lectura del código; no se corrieron.
- docs/modulos/diseno-ventas-y-caja.md (línea 8265) todavía cita el título anterior «Datos fiscales del libro de compras».
- Coordinador: borrar las bases con prefijo t_qa21e y correr la suite completa al integrar.
- Los cambios de pantalla no se vieron en un navegador (390 px, claro y oscuro).
- El código del ciclo nuevo que sale de dividir otro y el código de la plantación no se proponen.
- Confirmar si «Cosecha anterior» debe proponerse también fuera de productos terminados; si la finca registra el maíz como Mercadería, no se propondrá.
- Quedan para después, sin tocar: 7, 11 («Pagar de contado»), 12 («Hechos sin partida») y 14, 15, 16 y 21.

## Respuesta del contador: el IVA en la nota de la renta (2027-01-01)

La renta en dinero también causa IVA (Ley del IVA, art. 3, numeral 4), así que la nota sale con cualquier renta pactada, en los dos lados, sin afirmar tasa ni régimen; sin renta no sale. La de especie queda solo con el valor de lo entregado y la permuta (numeral 1). Corregido en `servidor/src/modulos/parcelas/dominio/notas-de-contrato.ts`. Falta que una persona confirme los numerales 1 y 4 en el texto oficial: el contador los vio en copias no oficiales que coinciden. No se investigó el IVA de la aparcería ni el del usufructo.

## VISTA-96: textos que cambiaron y lo que pide decisión (2027-01-01)

- Punto 2: «escriba aquí el saldo de su formulario» pasa a «escriba el saldo de su formulario al declarar enero de 2027» (el mes que se ve), porque en el SAT-2237 no hay dónde escribir; debajo van los enlaces a los períodos.
- Punto 1, ficha: «Su partida está en enero» pasa a «Su partida va en enero», porque puede estar todavía en «Hechos sin partida».
- **Sin programar, decisión de producto:** «Esta compra ya tuvo un pago: se anula y queda en el historial…» fijo bajo una factura vigente se puede leer como que ya se anuló. Propuesta solo para la ficha: «Esta compra ya tuvo un pago: no se puede eliminar. Si hay que quitarla, se anula y queda en el historial; después puede registrarla otra vez con el mismo número.»

## Vista en el navegador de lo publicado el 1 de enero (VISTA-96): lo que queda

- La demo de la finca completa, porque su carga solo admite arrancar_demo; los datos fueron mínimos.
- Roles: casi todo lo vi como dueño; el único rol limitado fue el de Oficina para aclarar. No revisé Oficina con «Registrar su factura» ni los 403 de las demás pantallas.
- No todas las pantallas se vieron en las cuatro combinaciones (390 y escritorio, claro y oscuro). Donde medí el ancho a 390 no hubo desborde, pero solo miré una parte de las capturas. La lista de tipos de recibo, el parto de la cerda, la propuesta del código de localidad y la ficha del ajeno a la nota de débito se vieron sobre todo en escritorio.
- Si «Pago a proveedores» deja Proveedores una sola vez en las partidas: no configuré los enlaces contables.
- El movimiento con cheque o transferencia de Bancos (solo probé nota de débito) y «Ver todas las fechas» en Transferencias.
- Pagos en tanda desde DTE de la SAT, nota de crédito sobre factura pagada y devolución en efectivo.
- No escribí pruebas automáticas, porque el encargo pedía no cambiar código ni hacer commits.
- Rendimiento: servidor/src/modulos/ganaderia/aplicacion/casos-uso/ventas/consultar-ventas.ts. Cada venta con documento ligado hace 4 consultas seguidas dentro de la transacción: módulos contratados, el documento, los permisos por rol y los permisos directos. Con el tope de 500 filas son hasta 2,000 consultas, y los permisos y los módulos son iguales para todas las ventas. Con las pocas ventas de una finca no se nota. El pendiente anotado en lista-primer-cliente-finca.md solo menciona pedir los documentos en una sola consulta: conviene agregar que el permiso se resuelva una vez por módulo, que es un arreglo pequeño.
- Texto: cliente/src/modulos/libro-de-compras/composables/sat-2237/meses-del-saldo.ts. El enlace al mes anterior siempre dice «Abrir … para declararlo», aunque el aviso diga que ese mes ya se declaró (con otro formulario, sin ventas o sin el saldo) o que es el primer mes que se lleva en Arrancar. Lleva a la pantalla correcta, pero la frase contradice el aviso. Bastaría «Abrir diciembre de 2026».
- Texto: el enlace «Abrir enero de 2027 para escribirlo» también sale si el mes que se ve no ha terminado y todavía no se puede declarar. La ayuda de la sección sí lo aclara («cuando el mes ya terminó»).
- Repetición: en la ficha de la venta de ganado, número, fecha, comprador y total de la factura salen dos veces, en DocumentoDeLaVenta y ahora también en «Documento de la venta» de los datos, porque detallesDeVenta se usa en la ficha y en la lista.
- Fragilidad: sinLoQueDiceElPago (cliente/src/modulos/libro-de-compras/composables/documentos/avisos-del-registro.ts) compara el texto exacto del cliente con el del servidor (ANTES_DEL_PRIMER_CONTEO). Hoy son idénticos, pero si cambia uno solo, el aviso vuelve a salir dos veces y ninguna prueba lo detecta.
- Pruebas: por lectura, las de la lógica y las del servidor fallarían sin el cambio. No hay prueba de las piezas visuales: los enlaces de DondeEscribirElSaldo, el grupo y el orden de SaldosDelMesAnterior, ni que la ficha y la lista usen las funciones nuevas. La prueba de la lista de ventas solo cubre al propietario y una factura del Libro de ventas: falta quien no puede ver los montos, el módulo apagado y una venta de Ventas y cobros (ese código es el mismo de la ficha).
- Alcance de la revisión: solo se leyó el código; no se corrieron pruebas ni se vio en el navegador. No hay cambios en migraciones, permisos, RLS, candados, idempotencia, auditoría ni datos de demostración. En la demo sí cambian los textos y la presentación corregidos, y ninguna cifra.
- Decisión de producto, sin programar (anotada en QA-21-FINCA.md): «Esta compra ya tuvo un pago: se anula y queda en el historial...» fijo bajo una factura vigente se puede leer como que ya se anuló. Propuesta solo para la ficha: «no se puede eliminar. Si hay que quitarla, se anula y queda en el historial».
- La lista de Ventas de ganado pide cada documento ligado por separado; con cientos de ventas conviene una sola consulta.
- Falta ver los cambios en el navegador, a 390 px y en claro y oscuro: saldos del SAT, ventana de declarar, tarjetas de ventas de ganado y ficha de compra pagada.
- Coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_v96.

## VISTA-96-B: remates (2027-01-01)

Hecho lo de arriba. Texto **decidido por el coordinador**, solo en la ficha: «Esta compra ya tuvo un pago: no se puede eliminar. Si hay que quitarla, se anula y queda en el historial.» La ventana de anular y el error del servidor siguen con el texto anterior, que ahí no se presta a confusión. Estado y pendientes en `docs/modulos/lista-primer-cliente-finca.md` (VISTA-96-B).

## VISTA-96-B: lo que queda

- servidor/src/pruebas-api/ganaderia-salidas-para-ligar.api.prueba.ts: la prueba que apaga el Libro de ventas borra la fila de core.cuenta_modulos y la repone sin try/finally. Si la consulta de la lista falla, el módulo queda apagado para las pruebas que se agreguen después en ese archivo. Hoy es la última, así que no afecta a ninguna.
- servidor/src/modulos/ganaderia/aplicacion/casos-uso/ventas/documento-ligado.ts: los documentos se buscan solo por su id, sin comprobar qué módulo contestó. Con UUID no hay choque real y cada módulo recibe únicamente sus ids, pero el permiso de montos se decide por el módulo de la venta. Bastaría usar módulo e id como clave.
- cliente/src/modulos/libro-de-compras/composables/sat-2237/meses-del-saldo.ts: si el mes ya terminó se calcula con el reloj del equipo; con la fecha mal puesta, el enlace «para escribirlo» sale o falta cuando no debe. El servidor igual rechaza declarar un mes sin terminar (PeriodoSinTerminar). Ya está anotado como pendiente.
- docs/modulos/planes-2026-12-28/restos/QA-21-FINCA.md: «Hecho lo de arriba» no es del todo cierto. Entre lo de arriba están ver los cambios en el navegador, que lista-primer-cliente-finca.md dice que no se hizo, y la suite completa del coordinador. Además, en lista-primer-cliente-finca.md la viñeta pendiente de VISTA-96 sobre pedir los documentos por separado sigue escrita como vigente, y solo se aclara más abajo.
- Revisión hecha solo leyendo el código: no se corrieron pruebas ni se vio en el navegador.
- Coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_v96b.
- El enlace «para escribirlo» decide si el mes ya terminó con la fecha del equipo, no con la del servidor.
- Los cambios no se vieron en un navegador (390 px, claro y oscuro): saldos del SAT, ficha y tarjetas de ventas de ganado, ficha de compra pagada.
- No vi cada pantalla en las cuatro combinaciones (390 y computadora, claro y oscuro).
- La nota de mes cerrado en la ficha de una venta de Ventas y cobros: la finca no tiene Contabilidad. Solo vi la de la factura del Libro de ventas.
- «1 mes» en la ficha de la hembra: con los datos usados salió «1 día» y «31 días».
- La ficha de la venta de ganado y las tarjetas con alguien sin permiso de ver montos, con el Libro de ventas apagado o con una venta de Ventas y cobros ligada.
- «Ver todas las fechas» en Transferencias, pagos en tanda desde DTE de la SAT, nota de crédito sobre factura pagada y devolución en efectivo.
- Anular una compra pagada y sus tres respuestas sobre el dinero.
- Impresión y exportación a Excel.
- No escribí pruebas automáticas ni corrí las existentes: el encargo pedía no cambiar código ni hacer commits.

## VISTA-96-C: las dos respuestas sobre lo de la segunda vista (2027-01-01)

**Contador (2027-01-01), venta de un producto sin concepto de ingreso.** Se pide el concepto solo para lo que se vendió sin él, uno por producto (en combo, por componente). Se propone el que el producto tiene hoy si está activo y es del mismo tipo (artículo, platillo y bien sin existencia son bien; servicio es servicio). Solo se listan conceptos activos del mismo tipo, sin «Venta de activo fijo». Bien o servicio, clase fiscal y total salen siempre de la venta. El concepto se guarda en la factura del Libro; la línea de la venta no se reescribe. Al anular y volver a ligar se propone el de la factura anterior. El servidor valida y señala el campo. Permiso: el mismo de «Registrar su factura».

**Representante del usuario (2027-01-01), sujeta a revisión del dueño.** (1) «Registrar su factura» se sigue ofreciendo: la ventana pide «Falta decir qué se vendió» antes de la fecha. (2) Oficina lo resuelve sola (`regularizaciones.crear` y ver la venta); la lista llega con la ventana, no cambia el producto y la auditoría dice quién y qué concepto. (3) En una compra, un cheque a nombre de otro o sin beneficiario avisa y deja guardar, sin casilla ni motivo; solo cheques; compara el servidor con el criterio de Bancos; sale al registrar, en «Ya se pagó» y al aclarar, y la ficha dice siempre a nombre de quién salió.

## VISTA-96-C: lo que queda

- Sin error alto ni medio en la venta sin concepto de ingreso. Solo leí el código: no corrí pruebas ni pude ejecutar git diff; revisé los archivos en la rama. No hay doble ingreso ni doble IVA: el Libro prepara la liga por su cuenta con las líneas originales de la venta, y planDeLaFacturaLigada solo pasa el IVA pendiente a débito fiscal (el redondeo va al concepto del renglón mayor). El concepto elegido viaja solo en los renglones de la factura; no cambian la línea vendida, el producto ni la partida de la venta. Bien o servicio, clase fiscal y total salen de la venta, y el agrupado ya es por concepto, clase fiscal y tipo.
- Falta una prueba de la partida: servidor/src/pruebas-api/ventas-su-factura-sin-concepto.api.prueba.ts enciende Contabilidad, pero no comprueba que, al registrar la factura con un concepto de otra cuenta, la partida sea solo Debe IVA pendiente y Haber IVA débito, sin ingreso nuevo. Conviene agregarlo ahí.
- Al volver a ligar tras una anulación, el concepto de la factura anterior solo se propone si hay uno solo de ese tipo que la venta no decía. Con varios productos sin concepto y conceptos distintos se propone el que el producto tiene hoy. Es una diferencia menor con la regla 5: la persona lo confirma y no cambia montos ni impuesto (conceptoPropuesto en servidor/src/modulos/cuentas-por-cobrar/dominio/conceptos-de-la-factura.ts).
- Si la línea se vendió con un concepto que después se inactivó, la ventana no lo pide y el Libro rechaza la factura con ConceptoDeIngresoInactivo. La salida es reactivarlo. Cumple la regla 1, pero la ventana podría avisarlo al abrir.
- La nota de una devolución sigue tomando el concepto de la línea de la venta, que queda vacío. No alcanza a estas ventas: una venta ligada a su factura no admite devolución (regularizacionDe) y la factura del día no lleva nota. Habrá que tomarlo de la factura si algún día se permite devolver ventas ligadas.
- cliente/src/modulos/cuentas-por-cobrar/composables/ventas/usar-su-factura.ts (refrescarLosConceptos) y usar-conceptos-de-su-factura.ts (cargar): si el servidor rechaza el concepto de un producto (otra persona lo inactivó), se recarga la lista y `elegidosAlAbrir` borra también lo elegido para los demás productos, que vuelven a su propuesta sin decirlo. Con varios productos se podría guardar uno con un concepto distinto del que la persona había escogido. Conviene conservar lo elegido que siga siendo válido. Requiere una coincidencia rara.
- cliente/src/modulos/libro-de-compras/componentes/pagos/MovimientoDelBanco.vue: el cheque elegido conserva su `aviso` anterior si no viene en la lista nueva (búsqueda activa o más de 100 movimientos). Si después se cambia el proveedor de la compra, puede seguir diciendo «no de <proveedor anterior>», o no avisar del nuevo. Solo informa; no cambia lo que se guarda.
- Al corregir un pago, el movimiento que ya tenía (`yaTiene`) no trae `aviso`: si el cheque está a nombre de otro, no se dice en esa ventana. El diseño solo pide el aviso al registrar, en «Ya se pagó» y al aclarar.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/con-factura/liga-desde-la-venta.ts (sinConcepto): desde «Venta con factura», el mensaje manda a abrir la venta y usar «Registrar su factura» aunque la venta sea de una caja que el usuario no ve o no tenga `regularizaciones.crear`; en ese caso no podrá seguir la indicación.
- servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/conceptos-de-la-factura.drizzle.ts (deLaFacturaAnterior): si la factura anulada cubría varias ventas o era la del día, sus conceptos pueden ser de otra venta, y se propone uno ajeno cuando es el único de ese tipo. Es solo una propuesta que la persona confirma, pero va antes que el concepto que el producto tiene hoy.
- Las notas de devolución ahora mandan bien o servicio según lo vendido. Una factura registrada antes de este cambio, con un concepto de otro tipo, tendría su nota en la otra columna (bienes o servicios). Sin clientes todavía, no tiene efecto práctico.
- docs/modulos/lista-primer-cliente-finca.md: el bloque de VISTA-96-C se insertó en medio de los pendientes de VISTA-96-B; «El mes ya terminó…» y «No se recorrió en el navegador (saldos del SAT…)» quedaron bajo VISTA-96-C y son de VISTA-96-B.
- Revisión hecha solo leyendo el código; no se corrieron pruebas ni se vieron las pantallas en el navegador, que el propio paso deja como pendiente.
- Coordinador: correr la suite completa al integrar.
- Coordinador: borrar las bases con prefijo t_v96c.
- Ver en el navegador, a 390 px y 1366 px, en claro y oscuro: la tarjeta de ventas de ganado, la ventana de «Registrar su factura» con conceptos, el aviso del cheque y la ficha de compra después de «Ya se pagó».
- Revisión del dueño, si quiere: la respuesta del representante del 2027-01-01 (nada escalado).

## VISTA-96-D: lo que queda

- Hallazgo de la ronda: resuelto en su causa. La lógica pasó a `recordarElegido` (cliente/src/modulos/libro-de-compras/composables/pagos/opciones-del-pago.ts): si el cheque que el pago ya tiene se recordó sin proveedor, porque la lista aún no llegaba, se vuelve a tomar con el proveedor de la lista. La prueba «al corregir no dice que cambió el proveedor cuando llega la lista sin el cheque del pago» hace el recorrido completo y fallaría con la lógica anterior. Otra prueba cubre que un cambio verdadero de proveedor sí avisa. Todo se revisó leyendo el código; no se corrieron pruebas.
- La unión entre MovimientoDelBanco.vue y `proveedorDeLaLista` (usar-opciones-de-pago.ts) no tiene prueba propia: solo se prueban las funciones puras. Si `pedir()` dejara de guardar el proveedor de la lista, ninguna prueba fallaría.
- Si en una compra nueva se escoge un cheque antes de indicar el proveedor y la lista siguiente ya no lo trae (por ejemplo, por el corte de la lista), el aviso dice «Cambió el proveedor» aunque en realidad se indicó por primera vez. Solo pide revisar; no bloquea ni cambia datos.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/con-factura/liga-desde-la-venta.ts: `ventanasPara` no mira `motivoDeControl`. Si una venta marcada `fel_externa` llegara a ligarse sin concepto, el mensaje mandaría a «Registrar su factura», que la rechaza y remite al Libro de ventas. Ya era así antes de la rama y no registra nada equivocado.
- Los cambios de pantalla no se vieron en un navegador (390 px, claro y oscuro).
- Si alguien inactiva un concepto ya usado en la venta mientras la ventana está abierta, el Libro rechaza la factura sin nombrar el concepto; al volver a abrir sale el aviso.
- Al cambiar de proveedor con un cheque que la lista nueva no trae, se pide revisarlo, sin comparar su beneficiario con el proveedor nuevo.
- El resto de los puntos bajos de VISTA-96-C queda anotado en docs/modulos/planes-2026-12-28/restos/QA-21-FINCA.md.
- Coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_v96d.
- El recorrido está probado sobre la función pura recordarElegido, no montando el componente ni en el navegador.

### Hallazgos de la última vista en el navegador, sin corregir

- **Media.** Una misma factura puede respaldar dos ventas de ganado, sin aviso. Pasa cuando la factura de una venta de Ventas y cobros se anotó con «Registrar su factura»: la factura (en Libro de ventas) y su venta (en Ventas y cobros) se ofrecen como documentos distintos. Se esperaba que, ligada una, la otra no se ofreciera ni se aceptara. Con A1B2-902 (venta CV-000099), la «Venta 2» de ganado quedó con «Factura A1B2-902 ... Q 403.20» y la «Venta 5» con «Venta CV-000099 ... Q 403.20». También pasa en el orden inverso: CV-000098 en la «Venta 1» y su factura A1B2-901 en la «Venta 4». Causa probable: la exclusión en servidor/src/modulos/cuentas-por-cobrar/composicion/ganaderia.ts solo mira certificacionesFel.documentoDeLibroId (facturas certificadas), no la liga de la factura anotada fuera. _Pasos:_ 1. Vender en Mostrador una venta de control por Q403.20 y usar «Registrar su factura» (A1B2-902). 2. Registrar dos ventas de ganado por Q403.20. 3. A la primera, ligarle la factura A1B2-902 del Libro de ventas. 4. A la segunda, ligarle la venta CV-000099 de Ventas y cobros: la ofrece y la acepta. Los pasos 3 y 4 se hicieron por la API con la sesión de Oficina y se vieron en la lista de Ventas de ganado (captura gan-doble2-pc.png).
- **Baja.** La tarjeta de la venta de ganado ligada a una venta de Ventas y cobros dice «Venta CV-000098, 01/01/2027, Cliente de mostrador, Q 112.00» aunque esa venta ya tiene la factura A1B2-901. No se ve el número de la factura; se esperaba verlo, como cuando se liga desde el Libro de ventas. _Pasos:_ 1. Registrar la factura de la venta CV-000098. 2. Ligar esa venta a una venta de ganado. 3. Abrir Ganadería, Ventas de ganado (capturas gan-pc.png y gan-md.png).
- **Baja.** El aviso del cheque sale con doble punto cuando el proveedor termina en «S.A.»: «no de Distribuidora El Surco, S.A.. Revise que sea el correcto». Sale al registrar, en «Ya se pagó», al aclarar y al corregir. El texto está en servidor/src/modulos/libro-de-compras/dominio/aviso-del-cheque.ts. _Pasos:_ 1. Registrar una compra de un proveedor «..., S.A.» pagada con Banco de la empresa. 2. Elegir un cheque a nombre de otra persona (captura corregir-102-d.png).
- **Baja.** En «Corregir el pago», al elegir otro cheque, el que el pago tenía (105) desaparece de la lista. Quien se equivocó no puede volver a él sin cancelar la ventana. Se esperaba que siguiera entre las opciones. _Pasos:_ 1. En una compra pagada con el cheque 105, pulsar «Corregir el pago». 2. Elegir el cheque 102. 3. Abrir otra vez la lista: solo quedan 102 y 104.
- **Baja.** «Venta con factura» con un producto que hoy no tiene concepto deja «Registrar la venta» deshabilitado y dice «pida al dueño que se lo asigne en Productos», aunque la factura sea de una venta ya anotada que Oficina podría resolver sola con «Registrar su factura». Nunca llega a la pregunta «¿Es la factura de la venta...?». Además, el mensaje «ábrala y use Registrar su factura» (que sí sale cuando el producto ya tiene concepto) no trae enlace a la venta. _Pasos:_ 1. Como Oficina, vender en Mostrador un producto sin concepto. 2. En «Venta con factura», escribir la factura con ese producto y el mismo total (captura vcf-falta.png). 3. Comparar después de asignarle concepto al producto (captura vcf-error-pc.png).
- **Baja.** Si los conceptos de un tipo existen pero están inactivos, «Registrar su factura» dice «No hay conceptos de ingreso para servicios. Cree uno», sin decir que se pueden reactivar. El dueño puede terminar intentando crear uno repetido. _Pasos:_ 1. Inactivar los tres conceptos de servicio. 2. Abrir «Registrar su factura» en una venta de un servicio sin concepto (capturas ninguno-dueno-pc.png y ninguno-md.png).

**Corregidos los seis en VISTA-96-E (2027-01-01).** Sin ver todavía en el navegador. Decisiones y pendientes en `docs/modulos/lista-primer-cliente-finca.md`.

## VISTA-96-E: lo que queda

- Carrera de tres transacciones, casi imposible en la práctica: si la liga de la venta V (todavía sin factura) está abierta mientras otra persona registra la factura de V y una tercera liga esa factura a otra venta de ganado, las tres pueden guardar. La primera deja `factura_del_documento_id` nulo y el único parcial no la detiene. Con dos personas a la vez y la factura ya registrada sí protege el índice. El diseño dice sin matiz que los únicos detienen dos ligas simultáneas; bastaría anotarlo o tomar un candado por empresa al ligar (servidor/src/modulos/ganaderia/aplicacion/casos-uso/ventas/ligar-documento-de-venta.ts).
- Rendimiento: `cuentas_por_cobrar.facturas_de_ventas` arma todos los pares venta-factura de la empresa y los une con el Libro antes de filtrar por los ids pedidos (el CTE `vigentes` se usa dos veces y se materializa). Se llama al ligar, al ofrecer, y en cada lista o ficha de ventas de ganado con documentos de Ventas y cobros. En una finca no se nota; con cientos de miles de ventas convendría partir de `p_ventas` y `p_facturas` (migración 0099_vista96e_facturas_de_ventas.sql).
- `describirVentas` y `buscarVenta` toman la última factura que devuelve la función, sin orden, si una venta tuviera dos vigentes. Las reglas actuales lo evitan y el choque se calcula con todos los pares, así que solo afectaría el número mostrado o el id guardado (servidor/src/modulos/cuentas-por-cobrar/composicion/ganaderia.ts).
- Cuando choca con una liga simultánea, la persona puede recibir el error genérico `duplicado` en vez de «El documento ya respalda…»; la prueba acepta los dos códigos. Es el comportamiento anterior.
- La prueba de la liga simultánea no demuestra por sí sola el índice: si las dos solicitudes se atienden una tras otra, pasa por la revisión previa. No hay una prueba simultánea con dos ventas distintas cubiertas por la misma factura.
- No hay prueba por API de la factura que nace de la certificación de la venta (solo «Registrar su factura» y la factura del día), aunque la función cubre esa rama.
- El `_journal.json` de Ventas y cobros quedó sin salto de línea final; solo ensucia el diff.
- Lo del cliente (enlace «Abrir la venta en otra pestaña», tarjeta con la factura, lista del cheque) no se ha visto en el navegador; ya está anotado como pendiente. Revisión hecha leyendo el código, sin correr pruebas.
- Coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_v96e.
- Nada se vio en el navegador: la tarjeta de ganado con la factura, la lista al corregir un pago, el botón y el enlace «Abrir la venta» en «Venta con factura», a 390 px y en claro y oscuro.
- Revisar si el dueño quiere que una factura del día que cubre varias ventas pueda respaldar más de una venta de ganado; hoy sirve a una sola.
- En «Venta con factura» con un producto sin concepto, si se contesta «es otra venta», el servidor rechaza y pide asignar el concepto.
- La tarjeta de ganado dice una sola factura por venta.

## La factura de varias ventas (2027-01-02): programada en VISTA-98-B

> **Respuesta del representante del usuario (2027-01-02).** Una venta de Ventas y cobros respalda una sola venta de ganado. Una factura que cubre varias de esas ventas, o la del día, puede respaldar varias ventas de ganado, cada una ligada a una venta distinta. La factura ligada directamente desde el Libro de ventas se usa entera: respalda una sola venta de ganado y ocupa todas las ventas que cubre; y con una de sus ventas ligada, la factura ya no se puede ligar. Da lo mismo si la factura se registró antes o después de ligar. Ligar no crea ingreso. No es configurable, porque impide que una venta sin factura parezca facturada. Sustituye en esto a VISTA-96-E. Pendiente: una factura del Libro, o una sola venta de Ventas y cobros, que cubre ganado de dos fincas o animales con arete junto con cabezas de lote.

Antes de VISTA-98-B el código seguía la regla de VISTA-96-E (la factura que cubre varias ventas servía a una sola venta de ganado) y el
resultado dependía del orden.

Reglas (programadas):

1. Una venta de Ventas y cobros respalda como máximo una venta de ganado vigente.
2. Dos ventas distintas cubiertas por la misma factura (de varias ventas o del día) pueden respaldar dos ventas de ganado: se ofrecen y se aceptan.
3. La factura ligada desde el Libro de ventas respalda una sola venta de ganado y deja ocupadas las ventas que cubre.
4. Ligada cualquiera de sus ventas, la factura no se ofrece ni se acepta; las demás ventas siguen libres.
5. Dos respaldos chocan si el documento ligado es el mismo, o uno es la factura o una venta que la factura del otro cubre. Compartir solo la factura no es choque.
6. El resultado es el mismo si la factura se registra antes o después de ligar.
7. Desligar, anular la venta de ganado o anular la factura liberan lo mismo que hoy; las ligas hechas no se tocan.
8. El único `ventas_factura_unica` se quita con una migración nueva y lo sustituye un candado por empresa al ligar, que revisa después de tomarlo (cierra también la carrera de tres personas). El único del documento se conserva. La forma, con `arquitecto-de-datos`.
9. La tarjeta y la ficha muestran el número y el total de la venta ligada y, aparte, el número de su factura; nunca el total de la factura como si fuera de esa venta.
10. Rechazo, si se ve la otra venta: «El documento ya respalda la venta de ganado 3/2027. Si cubre las dos y los animales son de la misma finca, desligue y anule las dos ventas de ganado y regístrelas como una sola. Si cada una tiene su venta en Ventas y cobros, ligue esa». Si no se ve, «otra venta de ganado». Ventas y cobros solo se nombra si está activo.
11. Pruebas: cambiar «ligada una de sus ventas, ni la factura ni la otra» (la otra sí, la factura no); conservar «ligada la factura, ninguna de sus ventas»; agregar ligar antes y después de la factura, dos personas con dos ventas de la misma factura (entran las dos) y una con la factura y otra con una venta (entra una).

### Opinión del experto ganadero (2027-01-02), anotada sin programar

Veredicto: la regla es correcta, con ajustes. No hay cifras publicadas; las frecuencias son su opinión: lo normal es una
venta, una finca y una factura; es poco común una factura con reses de dos fincas o con arete y cabezas de lote (esto
último, algo más probable en una finca a medio aretear).

- Una venta de ganado sale de una sola finca y lleva animales con arete **o** cabezas de lote: una carga mixta siempre
  son dos ventas de ganado. Conviene conservar una venta de ganado por finca, porque el origen importa para la guía.
- **Corregido en VISTA-98-C** (era «por corregir»): el mensaje de la regla 10 manda a anular las dos y registrarlas como una si son de
  la misma finca, pero con arete y cabezas el sistema no deja juntarlas y la persona quedaría trabada después de anular.
  Sugerir juntarlas solo si son de la misma finca **y** las dos por arete o las dos por cabezas; si no, ligar cada una a
  su propia venta de Ventas y cobros (si el módulo está activo).
- Pendiente ampliado: una factura del Libro, o una sola venta de Ventas y cobros, que cubre dos fincas o arete con
  cabezas.
- Guía de uso, mientras tanto: antes de facturar, anotar en Ventas y cobros una venta por finca y por forma (arete o
  cabezas), y luego una factura que las cubra. No ligar un documento ajeno ni inventar una venta para quitar el aviso; si
  la factura ya se registró entera, ligarla a una venta y escribir su número en las observaciones de la otra.
- Deja de poder esperar si el primer cliente tiene dos o más fincas y factura junto, o vende juntas reses por arete y por
  cabezas, sobre todo sin Ventas y cobros. Cuando toque: ligar por línea de la factura, con reparto de cabezas si trae un
  solo renglón, sin pasar del total facturado.

Por confirmar: preguntar al primer cliente si tiene más de una finca y factura junto, si vende juntas reses con arete y
por cabeza, si su factura lleva un renglón por grupo o uno solo, y si usará Ventas y cobros; el texto oficial de los
Acuerdos Ministeriales 119-2026 y 120-2026 (guía con un solo establecimiento de origen); con el contador, si una factura
por ganado de dos fincas necesita algún detalle por establecimiento; si conviene juntar dos ventas de ganado sin anular;
y ver en el navegador, a 390 px, claro y oscuro, la lista de documentos para ligar, el mensaje, dos tarjetas con la misma
factura y la factura de varias ventas elegidas a mano («Elegir otras ventas»).

Pendientes técnicos: comprobar READ COMMITTED en una instalación real; y, visto leyendo el código sin reproducirlo,
`reflejar-anulacion-de-la-sat.ts` (Libro de ventas) anula una factura con Ventas y cobros apagado sin enviar
`documento_por_anular`, así que la venta de ganado ligada no queda marcada «documento anulado».

## VISTA-98: rendimiento de la lista y la ficha de ventas de ganado

El punto de «cada venta con documento ligado hace 4 consultas» quedó resuelto en VISTA-96-B y se volvió a comprobar: los
documentos se piden juntos (una pregunta, que lee los módulos de la cuenta una vez; una consulta por módulo dueño) y los
permisos de montos se leen una sola vez (`documento-ligado.prueba.ts`). No se cambió código.

## Vista en el navegador de VISTA-96-D y E (2027-01-02)

Funciona; cifras y partidas correctas. Tres detalles bajos, **corregidos en VISTA-98-B** (sin ver en el navegador):
el rechazo del concepto dice «asígneselo en Productos o pida al dueño que lo haga»; una factura ya registrada se dice
antes de revisar los conceptos; y sin conceptos que elegir, bajo el botón ya no se pide elegir uno.

- **Baja.** «Venta con factura» con un producto sin concepto deja el botón «Registrar la venta» habilitado aunque la factura no pueda ser de ninguna venta anotada. El servidor la rechaza con «El producto «Flete al pueblo» no tiene concepto de ingreso: asígnele uno», y Oficina no tiene permiso para editar productos. Se esperaba el botón deshabilitado, o «pida al dueño que se lo asigne». La causa es que el cliente lo habilita con cualquier venta sin factura del cliente o sin cliente (usar-liga-de-la-venta.ts, `hayAlguna`). El pendiente ya anotado solo cubre el caso de contestar «No, es otra venta»; aquí no sale ninguna pregunta. _Pasos:_ 1. Como Oficina, con un producto sin concepto y ventas anteriores sin factura, abrir «Venta con factura». 2. Escribir una factura de Q 999.00 con ese producto y elegir el cliente Colegio Vereda. 3. El botón está habilitado; pulsar «Registrar la venta» y confirmar. 4. No hay pregunta, sale el rechazo. Captura vcf-999b.png.
- **Baja.** Si se sigue el enlace «Abrir la venta» y se registra allí la factura, al volver a la primera pestaña e intentar de nuevo el mensaje dice «El producto no tiene concepto de ingreso: asígnele uno». No dice que la factura ya quedó registrada, y quien lo lee puede creer que no se guardó. Con el producto ya con concepto, el mismo intento sí dice «Ese documento ya está registrado en esta empresa». No se duplicó nada. _Pasos:_ 1. Como Oficina, vender un flete sin concepto. 2. En «Venta con factura», escribir la factura A1B2-950 con el mismo total, contestar «Sí, es la misma venta» y pulsar «Abrir la venta en otra pestaña». 3. Allí, «Registrar su factura» con A1B2-950. 4. Volver a la primera pestaña, cerrar la pregunta o contestar «No», y pulsar «Registrar la venta».
- **Baja.** Cuando no hay ningún concepto activo, «Registrar su factura» explica «No hay conceptos de ingreso para servicios…», pero bajo el botón deshabilitado sigue diciendo «Diga el concepto de ingreso de «Flete al pueblo».», que no se puede hacer. En el caso del concepto inactivo esa línea sí es correcta («Falta reactivar el concepto»). _Pasos:_ 1. Inactivar los tres conceptos de servicio. 2. Abrir «Registrar su factura» en una venta de un servicio hecha sin concepto. Captura ninguno-md.png.

Sin probar:

- Factura nacida de la certificación FEL de la venta (no hay certificador); solo probé «Registrar su factura» y la factura del día.
- Factura de varias ventas elegidas a mano («Elegir otras ventas») ligada a ganado. La variante de varias ventas que probé fue la factura del día.
- El aviso «S.A.» en «Ya se pagó» y en «aclarar» en esta ronda; solo lo vi al registrar y al corregir.
- Ligas simultáneas, la liga con Ventas y cobros apagado y la venta de ganado de una finca que el usuario no ve.
- VISTA-96-D: conservar lo elegido cuando el servidor rechaza un concepto con la ventana abierta, y el aviso «Cambió el proveedor» al cambiar de proveedor con un cheque elegido.
- Exportar e imprimir. No eran parte de estos cambios.
- Cada caso en las cuatro combinaciones de tamaño y tema; las repartí entre los casos.
- No juzgado, fuera de este alcance: en régimen general, una «Venta con factura» de Q 224.00 se registró como venta nueva sin preguntar, habiendo dos ventas de Q 112.00 sin factura y sin cliente del mismo día. La factura del día solo aplica a pequeño contribuyente y no revisé si el diseño lo quiere así.
- Ya anotado como pendiente y visto igual: al abrir «Corregir el pago», el cheque que el pago ya tiene no trae aviso aunque esté a nombre de otro.

Por confirmar de la factura que cubre varias ventas:

- Con `experto-ganadero`: qué tan frecuente es que una sola factura cubra reses de dos fincas, o animales con arete junto con cabezas de lote. Si es común, diseñar la liga por línea de la factura del Libro, como en compras; mientras tanto queda pendiente.
- Con `arquitecto-de-datos`: la forma del candado por empresa y la migración que quita `ventas_factura_unica`.
- Juntar dos ventas de ganado ya registradas exige anularlas; si su fecha está dentro del cierre de Ganadería, antes hay que reabrirlo. Ver en la práctica si conviene una acción para juntarlas sin anular.
- Ver en el navegador, a 390 px y en claro y oscuro: la lista de documentos para ligar, el mensaje nuevo y dos tarjetas con la misma factura.

## VISTA-98-B: puntos bajos y por confirmar (2027-01-02)

- `FacturaYaRegistrada` (servidor/src/modulos/cuentas-por-cobrar/aplicacion/errores-de-ventas.ts) dice el mismo texto que el rechazo del Libro, pero responde con el código genérico `duplicado` y sin `detalles.documentoId`, mientras el Libro da `documento_repetido` con el id. En «Venta con factura» no encontré ninguna pantalla que lo use hoy, pero el mismo problema sale con dos códigos según el momento. Conviene igualar el código.
- El mensaje de `documentoYaLigado` (servidor/src/modulos/ganaderia/dominio/errores-de-salidas.ts) manda a desligar y anular las dos ventas de ganado si son de la misma finca. Si una es por arete y la otra por cabezas de lote, el sistema no deja juntarlas y la persona queda trabada después de anular. Ya está anotado en QA-21-FINCA.md; conviene corregir el texto pronto.
- El candado es uno por empresa: si alguien tarda más de 5 segundos ligando o anulando una venta de ganado grande, los demás que ligan, desligan o anulan, y también quien anula una factura o una venta de Ventas y cobros, reciben el rechazo por espera (`lock_timeout`) y deben repetir. No se pierde nada; es poco probable con el uso de una finca.
- El orden escrito en los documentos («módulos de ventas, contabilizar, respaldos») no es el que sigue la anulación de una factura: el aviso `documento_por_anular` toma el candado compartido de respaldos antes de publicar el evento que se contabiliza. No hay traba hoy, porque quien tiene el exclusivo no pide el de contabilizar (Contabilidad no atiende eventos de Ganadería) y los compartidos no chocan entre sí. Conviene corregir el comentario de candado-de-respaldos.ts y el diseño para que nadie se apoye en un orden que no se cumple.
- `reflejar-anulacion-de-la-sat.ts` (Libro de ventas) anula una factura con Ventas y cobros apagado sin enviar `documento_por_anular`: la venta de ganado ligada no queda marcada «documento anulado». Es anterior a esta rama y ya está anotado como pendiente.
- La base ya no respalda el choque entre una venta y su factura: con `ventas_factura_unica` quitado, esa regla depende solo de que todo el que ligue tome el candado. Hoy lo toman ligar, desligar y anular; una ruta nueva que escriba la liga tendrá que tomarlo también. `ventas_documento_unico` sigue protegiendo el mismo documento dos veces.
- Las pruebas de dos personas con `Promise.all` en ganaderia-salidas-venta-y-su-factura.api.prueba.ts no fijan el orden, así que podrían pasar por casualidad sin el candado. Las de ganaderia-salidas-respaldos-a-la-vez.api.prueba.ts sí lo fijan con la fila retenida y, leyendo el código, fallarían sin el cambio (no las corrí).
- Programación: comprobar con una prueba que, con la apertura armada sin Inventarios, activarlo y reabrir y cerrar la carga inicial mete el saldo de bodega y quita el aviso. Lo deduje leyendo el código.
- Programación: comprobar que a una nota de un mes contable cerrado se le puede cambiar el concepto a «Anticipo a proveedores». Si no se puede y tampoco tiene compra, la opción no se podría apagar.
- Contador: si él hace la partida a mano, el aviso del faltante parece seguir saliendo y pidiendo motivo cada mes, porque solo mira cómo se armó la apertura. Decir si basta el motivo o conviene poder darlo por atendido.
- Ver los cuatro avisos en el navegador, también en celular: el del faltante es largo.
- Antes de publicar: la consulta ya anotada en LC-DP.md sobre notas «Pago a proveedores» sin ligar en empresas con Cuentas por pagar activo.
- Frecuencia real: no hay cifra publicada encontrada; lo dicho es opinión. Preguntar al primer cliente: ¿tiene más de una finca y factura junto?, ¿vende en la misma carga reses con arete y reses por cabeza?, ¿su factura lleva un renglón por grupo o uno solo por el total?, ¿usará Ventas y cobros o solo el Libro?
- Texto oficial de los Acuerdos Ministeriales 119-2026 y 120-2026: si la guía admite un solo establecimiento de origen y desde cuándo obliga al productor. Solo se leyó la nota de prensa.
- Dato de AGN de 34,357 bovinos identificados en 2025: visto solo en el resumen del buscador.
- Con contador-guatemala: si una sola factura por ganado de dos fincas de la misma empresa necesita algún detalle por establecimiento.
- Ver en el navegador la factura de varias ventas elegidas a mano («Elegir otras ventas») ligada a ganado; QA-21-FINCA.md dice que no se ha probado, y es el camino que se recomienda mientras tanto.
- La base de producción: el nivel READ COMMITTED se comprobó en el código, en `infra/` y en la base de desarrollo, no en una instalación real.
- El número `0041`: no está usado en los worktrees de esta máquina, pero hay que revisarlo otra vez al programar.
- Hueco encontrado fuera de este encargo: `reflejar-anulacion-de-la-sat.ts` (libro-de-ventas) anula una factura con Ventas y cobros apagado sin enviar `documento_por_anular`. La venta de ganado ligada a esa factura no queda marcada «documento anulado». Se dedujo leyendo el código, sin reproducirlo; conviene anotarlo como pendiente aparte.
- El error de ligar mientras se anula la misma venta de ganado (puede volver a quedar vigente) también se dedujo del código; la prueba del paso 1 debe reproducirlo antes de corregirlo.
- Con `experto-ganadero`, ya anotado: si es común una sola factura del Libro por reses de dos fincas. Este diseño no lo resuelve; pediría ligar por línea de la factura.

## Vista en el navegador de VISTA-98 (2027-01-02)

Funciona; cifras y partidas cuadran a mano. Cuatro detalles bajos, **corregidos en VISTA-98-D** (sin ver en el navegador):

- **Baja.** En 'Venta con factura', si las ventas se eligen desde el aviso (sin haber pulsado 'Registrar la venta'), el botón 'Usar las elegidas' registra la factura de inmediato, sin confirmación. La anota para el IVA y lleva al comprobante. El otro botón de la misma ventana dice 'Ninguna: volver al formulario', así que se espera que el primero también vuelva al formulario o que se pida confirmar, como hace 'Registrar la venta'. Deshacerlo exige anular el registro. _Pasos:_ 1. Como Oficina (390 px), abrir 'Venta con factura' y llenar A1B2-942 por Q 179.20 con dos renglones. 2. Elegir el cliente Herrería Platanar, que tiene ventas sin factura. 3. Pulsar 'Elegir las ventas' en el aviso 'Este cliente tiene 16 ventas sin factura'. 4. Marcar CV-000100 y CV-000101 y pulsar 'Usar las elegidas'. Esperado: confirmar antes de registrar. Obtenido: la factura queda registrada y se abre el comprobante de CV-000101.
- **Baja.** 'Elegir las ventas de la factura' deja marcar dos ventas sin cliente, muestra 'Suma ... (cuadra)' y habilita 'Usar las elegidas'; solo después se rechaza con 'Sin cliente solo se puede ligar una venta por factura'. El encabezado dice 'Sin cliente, una sola', pero las filas no dicen qué ventas no tienen cliente y se mezclan con las del cliente. _Pasos:_ 1. Vender dos veces a 'Cliente de mostrador' (Q 112.00 y Q 67.20). 2. En 'Venta con factura', factura por Q 179.20 con cliente Herrería Platanar. 3. 'Elegir las ventas', marcar CV-000097 y CV-000098 y 'Usar las elegidas'. Obtenido: POST /api/cuentas-por-cobrar/ventas/con-factura responde 422 venta_no_se_puede_ligar. Capturas vcf-elegidas-390c.png y vcf-con-elegidas-390c.png.
- **Baja.** Tras registrar la factura desde 'Abrir la venta en otra pestaña', al volver y pulsar 'Sí, es la misma venta' se lee 'La venta n.º CV-000099 no se puede ligar: ya está ligada a otra factura'. Es la misma factura que se está escribiendo, no otra. Quien lo lee puede creer que quedó con una factura equivocada. Con 'No, es otra venta' sí dice 'Ese documento ya está registrado en esta empresa'. _Pasos:_ 1. Como Oficina, vender un flete sin concepto (CV-000099, Q 224.00). 2. En 'Venta con factura', escribir A1B2-960 por Q 224.00 con ese producto, registrar y contestar 'Sí, es la misma venta'. 3. 'Abrir la venta en otra pestaña' y allí 'Registrar su factura' con A1B2-960. 4. Volver a la primera pestaña y pulsar otra vez 'Sí, es la misma venta'.
- **Baja.** Con la apertura armada sin Inventarios, 'Hechos sin partida' muestra el mismo saldo dos veces: el aviso del faltante y '1 caso sin partida: Inventarios · saldo inicial registrado, Sin procesar, 02/01/2027'. Al pulsar 'Volver a procesar' el caso desaparece ('0 entraron, 0 siguen con error y 1 es anterior al inicio') y queda solo el aviso, que no menciona ese botón. No genera partida ni duplica, pero confunde: parece una tercera forma de resolverlo. _Pasos:_ 1. Cuenta con Inventarios y Contabilidad, saldo inicial de bodega (10 por Q 500.00) y contabilidad iniciada. 2. Soporte apaga Inventarios; cerrar la carga inicial; encender Inventarios. 3. Abrir 'Hechos sin partida' y 'Ver reporte'. 4. Pulsar 'Volver a procesar'. Captura hechos-b3-faltante-390c.png.

Sin probar:

- (a) Los rechazos de dos fincas y de arete contra cabezas no se vieron en pantalla, solo la respuesta de la API; la pantalla no ofrece un documento ya ocupado.
- (a) Rechazo con Ventas y cobros apagado, anulación desde la SAT, y desligar o anular después de dos ventas de ganado con la misma factura.
- (a) Factura del día que cubre varias ventas: solo probé la factura de varias ventas elegidas a mano.
- (b) Restablecer la opción 'Compras ya pagadas'; apagarla con Bancos apagado; cambiar el concepto de una nota a 'Anticipo a proveedores'; cheque sin ligar; encender después Cuentas por pagar.
- (b) Enlace propuesto cuando la empresa ya tiene 'Pagos por aplicar' en una cuenta distinta de 1.1.19.
- (b) Cerrar de verdad el mes con el motivo: solo abrí la revisión.
- (c) Producto sin concepto contestando 'No, es otra venta' cuando hay una venta candidata; el caso sin ningún concepto activo.
- No vi todas las pantallas en las cuatro combinaciones de ancho y tema: cada flujo se vio en una o dos.
- Imprimir, exportar, doble clic y recargar a mitad del proceso.
- Pruebas automáticas: no escribí ni corrí ninguna.

## VISTA-98-C: puntos bajos

- servidor/src/modulos/ganaderia/dominio/errores-de-salidas.ts (sePuedenJuntar): solo compara finca y forma. Si las dos ventas son de compradores o fechas distintas, o una cae dentro del cierre de Ganadería, igual sugiere «desligue y anule las dos… regístrelas como una sola», aunque en el mes cerrado no se pueda rehacer. Lo atenúa el «Si cubre las dos».
- servidor/src/modulos/ganaderia/aplicacion/casos-uso/ventas/respaldos-ocupados.ts (formaDe): deduce «por lotes» de las bajas vigentes que el operador ve. La tabla de bajas filtra por el alcance del lote o del animal. Si no ve ninguna (por ejemplo, el lote pasó después a una finca que no ve), la venta se toma como «por arete» y puede sugerir juntar lo que no se puede. Caso raro; solo afecta al texto.
- servidor/src/modulos/ganaderia/aplicacion/casos-uso/ventas/respaldos-ocupados.ts: si la venta que se quiere ligar ya está anulada y el documento está ocupado, sale el mensaje de documento ocupado y no «La venta está anulada». El orden ya era así antes del cambio.
- Con dos ventas que no se pueden juntar y Ventas y cobros apagado, el mensaje solo dice cuál venta ocupa el documento, sin salida. Es una decisión anotada en la lista; conviene que la confirme el representante del usuario.
- servidor/src/modulos/libro-de-ventas/aplicacion/casos-uso/documentos/reflejar-anulacion-de-la-sat.ts: si Ventas y cobros se activa entre `exigirDestinoDesactivado` y el aviso, la cartera lo atendería y el documento quedaría igual con `anulacion_pendiente_en_destino_en`. Ventana de milisegundos, y el manejador es idempotente.
- servidor/src/modulos/libro-de-ventas/aplicacion/casos-uso/documentos/reflejar-anulacion-de-la-sat.ts: el resultado de `avisarPorAnular` se descarta. Hoy no se pierde nada porque solo lo llena la cartera, que está apagada; si otro módulo llega a contestar avisos, no se mostrarían.
- servidor/src/pruebas-api/ganaderia-salidas-anulacion-reflejada.api.prueba.ts: comprueba la marca en la venta de ganado, pero no que las partidas queden iguales ni que la cartera apagada no cambie. Por lectura del código, el evento publicado es el mismo de antes y el mediador no llama a módulos apagados.
- servidor/src/pruebas-api/ventas-su-factura-sin-concepto.api.prueba.ts: revisa `documentoId` con `expect.any(String)`; sería más firme compararlo con el id real de la factura registrada.
- El código anterior de la factura repetida era `conflicto`. En el cliente solo lo miran el alta de cliente nuevo, la de beneficiario y la confirmación de duplicados de Terceros, que son otras peticiones. «Venta con factura» muestra el mensaje tal cual, así que ninguna pantalla se rompe, pero tampoco aprovecha `documentoId` para abrir la factura.
- Factura del Libro, o una sola venta de Ventas y cobros, que cubre ganado de dos fincas o arete junto con cabezas de lote.
- La reclasificación de la nota a «Anticipo a proveedores» solo se probó dentro del mismo año; falta el caso de un ejercicio anterior.
- Ver el mensaje nuevo del rechazo en el navegador.
- Si algún día un evento de venta de ganado se contabiliza, habrá que fijar el orden entre contabilizar y el candado de respaldos.

## VISTA-98-D: puntos bajos

- Libro de ventas (cliente/src/modulos/libro-de-ventas/composables/documentos/usar-registro-de-documento.ts:91-93): «Usar las elegidas» desde el aviso todavía registra la factura sin el resumen de confirmación; solo pregunta por el tipo. Ya era así antes del cambio y está anotado como pendiente en lista-primer-cliente-finca.md. Conviene igualarlo a «Venta con factura».
- cliente/.../venta-con-factura/usar-liga-de-la-venta.ts (registrarElegidas → corregir): tras un rechazo se reabre la lista con las ventas que se habían traído antes, sin volver a consultarlas. Si otra persona ya ligó una, sigue saliendo como elegible hasta cerrar y pulsar «Cambiar las ventas». El servidor la rechaza, así que no hay doble registro.
- servidor/.../ligas/preparar-liga.ts (exigirQueNoEsteRegistrada): «ya quedó registrada» manda el ventaId, y la ventana ofrece «Abrir la venta en otra pestaña», aunque el usuario no tenga cuentas-por-cobrar.ventas.ver. El enlace no le serviría; no se filtran datos, porque la ruta exige el permiso.
- servidor/.../dominio/liga-de-factura.ts (esLaMismaFactura): basta la misma autorización o la misma serie y número. Si una venta ya está ligada a otra factura con serie y número iguales pero distinta autorización (un error al escribir), el mensaje diría que es la misma. No cambia el resultado, porque esa venta se rechaza de todos modos.
- servidor/.../reportes/ver-hechos-sin-partida.ts: con la apertura armada sin Inventarios se apartan también los eventos corregidos y eliminados de saldos anteriores al inicio, pero solo mientras quede algún saldo vigente fuera. Si se eliminan todos, esos eventos vuelven a salir como «Sin procesar». No esconde nada, solo es inconsistente a la vista. Además, contarApartados hace dos conteos cuyo resultado se descarta en ese caso.
- Pruebas: «el que tiene error o es de fecha posterior al inicio sí sale como caso» (contabilidad-saldo-de-bodega-antes-de-contabilidad) pasaría también sin el cambio; protege de esconder de más. La que falla sin el cambio es la de total 0 y elementos vacíos.
- Pruebas: no hay una de usarVentaConFactura que compruebe que «Registrar la factura» con ventas elegidas pide la confirmación y que cancelar no registra. Solo se prueba que «Usar las elegidas» no registra y que registrarElegidas sí. Leído el código, confirmarYLigar lo cumple.
- Falta verlo en el navegador (celular, claro y oscuro), como ya dice el documento.
