# LC-DP: «Compras ya pagadas»

Destino propio del Libro de compras para empresas que no usan Cuentas por pagar: cada factura dice si ya se pagó y con qué.
Mandan, en este orden: la validación del contador, el representante, la definición y el diseño (abajo, tal como se
escribieron). Lo marcado «ESCALA» no se programa.

## Estado de los pasos (2027-01-01)

| Paso | Qué | Estado |
|---|---|---|
| **LC-DP-A** | Servidor (LC-DP-1 a 6 del diseño, sin el Excel del reporte) | **Hecho** |
| LC-DP-7 | Pasar a Cuentas por pagar | Fuera (representante). El rechazo en el saldo inicial sí entró |
| **LC-DP-B** | Pantallas (parte de LC-DP-8): registro a mano y bandeja, ficha, lista, anulación, reporte con Excel e impresión, Cuentas por pagar y Dinero guardado | **Hecho** |
| LC-DP-8 | Lo que queda: demo de quesería y carnicería sin Cuentas por pagar, guías y recorrido | Guía y recorrido **hechos**; el ejemplo de la quesería, después de la demo |
| **LC-DP-9** | Salida automática del dinero guardado y entrada por devolución en efectivo | **Hecho** (servidor y pantallas) |
| LC-DP-10 | Que el pago baje solo de la caja del turno (representante, 2027-01-01) | Pendiente, después de la demo |
| **REMATES-1** | Puntos bajos de LC-DP y de D1-i, la lista vacía de notas de Bancos y los «1 …s» | **Hecho** (ver «REMATES-1») |
| **LC-DP-11** | Lo decidido en QA-21-FINCA: 7, «Hechos sin partida» de 12, 14, 15, 16 y 21 | **Hecho** (ver «LC-DP-11») |

### Decisiones al programar LC-DP-A

- Migraciones (las citas del diseño cambian): Libro de compras `0051` (destino y tabla de pagos), `0052` (`pago` del
  borrador de la bandeja, como `jsonb` en vez de columnas) y `0053` (permisos); Contabilidad `0052` (tres roles). Cuenta
  sugerida `2.1.31`.
- Un destino se **ofrece** (documento nuevo) solo con la variable encendida; se **atiende** (notas y bajas de lo ya
  anotado) mientras su módulo esté activo.
- El monto del pago lo calcula el servidor (saldo más las retenciones marcadas como no practicadas); el usuario no lo
  escribe.
- Aclarar deja una fila nueva que recuerda a la anterior; la partida original no se toca. Quitar una aclaración deshace
  las dos.
- La bancarización nunca bloquea: el pago en efectivo desde el límite queda marcado `sin_bancarizar` con aviso.
- La ayuda de la variable no nombra Cuentas por pagar (MOD-VIS: un módulo apagado no se nombra); el rechazo al
  encenderla sí, porque solo puede salir con ese módulo en uso.
- Con la variable encendida, las comisiones de Bancos se contabilizan como `por_bancos`.
- «No sé todavía» al cerrar: aviso en el mes; el año, según
  `libro-de-compras.compras_pagadas.al_cerrar_el_anio` (`impide` por omisión o `pide_motivo`), por la pregunta nueva
  `contabilidad.revisar_cierre_del_ejercicio`.

### Correcciones de la revisión de LC-DP-A

- Corregir un pago conserva lo entregado; solo cambia con las retenciones que se marquen como no practicadas.
- Quitar o corregir el pago de una factura anulada cancela también la devolución de la retención absorbida
  (`retencion_absorbida_anulada`).
- Al cortar entre el pago y una factura posterior, el auxiliar de Proveedores cuenta lo entregado.
- Lo pagado antes del inicio no cuenta como «por aclarar» ni genera partida al aclararse.
- El Proveedores de una compra ya pagada lo informa en la apertura el Libro de compras.
- El pago en efectivo desde el límite queda marcado aunque el régimen no pierda nada.
- Dos pagos a la vez con el mismo movimiento: el candado va en una sentencia y la suma en otra.
- La vista previa de la bandeja revisa «¿Ya se pagó?» por fila con las reglas del registro a mano (y suma lo tomado del
  mismo movimiento por las filas anteriores); para varias filas a la vez no se acepta «Banco» con Bancos activo ni «no le
  retuve».
- A un corte, la factura o nota de crédito anulada después todavía cuenta, como en Cuentas por pagar.
- Quitar un pago que la apertura ya había recogido devuelve la deuda a Proveedores contra «Apertura por regularizar».
  Para Contabilidad esa baja es retroactiva (el libro no cuenta el pago quitado en ningún corte) y la contraria va con la
  fecha del inicio. **Revisa el contador.**
- La baja de un pago (quitar, corregir o anular con «Nunca se pagó») lleva la fecha de ese pago, no la de hoy. Con el mes
  cerrado cae en el primer día abierto desde ella, la misma que el pago que lo corrige si no se cambió la fecha, y los
  cortes cerrados se explican con la conciliatoria de baja asentada después. El auxiliar sigue sin contar el pago
  quitado en ningún corte.
- La factura y el pago anteriores al inicio de la empresa, con la contabilidad iniciada desde la carga: la partida del
  pago va con la fecha del inicio contra «Apertura por regularizar», con cualquier forma de pago (validación, caso 15).
  Si la compra no tiene partida, el pago tampoco (caso 16).
- Los saldos que el libro responde a Contabilidad usan la fecha de efecto de cada partida: la factura y sus notas desde la
  mayor entre su emisión y el inicio de la empresa, y el pago de una factura anterior al inicio, hecho también antes,
  desde el inicio. Así la apertura no vuelve a poner en Proveedores lo que ya asentó la compra.

### Decisiones de LC-DP-B (pantallas)

- Servidor que faltaba para las pantallas: el pago en la lista de documentos, `GET …/opciones-de-pago`, quién anotó cada
  pago, el Excel del reporte con `libro-de-compras.compras-pagadas.exportar` (no se otorga solo) y
  `al_cerrar_el_anio` pública.
- Con un solo destino no se escoge. «¿Ya se pagó?» es una tarjeta del formulario, sin nada escogido de antemano; en una
  nota de crédito que deja al proveedor debiendo, y al anular una factura con pagos, pregunta «¿Qué pasó con ese
  dinero?».
- En «Completar» de la bandeja se contesta una vez para las marcadas: con varias no se ofrece «Banco» (con Bancos) ni «no
  le retuve»; eso va en «Abrir en el formulario».
- Saldos iniciales de Cuentas por pagar: con la variable encendida solo ofrece el saldo de una nota de crédito y no
  importa. Dinero guardado trata la factura como sin Cuentas por pagar.
- Dos textos del representante cambiaron para no nombrar un módulo ajeno (MOD-VIS; el primero cambió después, ver LC-DP-9): «¿No aparece? Anote primero el
  cheque o la transferencia y vuelva…», con el enlace «Ir a anotarlo». **Revisa el representante.**
- La compra de inventario (la leche) no necesitó código: la ficha ofrece «Recibirla en la bodega».

### Correcciones de la revisión de LC-DP-9

- Lo pagado o devuelto antes del inicio **de la contabilidad** (aunque la empresa ya llevara dinero guardado) no mueve el
  dinero: se decide con la fecha del pago y se avisa.
- Al corregir un pago o una devolución que movió el dinero guardado por otro que también lo mueve, las dos fechas se
  deciden juntas, como en Planilla: sin conteo desde la menor (inclusive) y con los meses abiertos, cada una la suya; si
  no, las dos con la de hoy.
- Registrar, anular, «Ya se pagó», aclarar, corregir y quitar toman el candado del dinero guardado al empezar, antes de
  publicar a Contabilidad (y antes del de bancarización), en el mismo orden que Ventas y cobros.

### LC-DP-9: las pantallas (2027-01-01)

- El efectivo dice «Baja solo del dinero guardado». «¿De dónde salió?» se pregunta solo en la empresa que lleva dinero
  guardado y tiene cajas con turno; «Del dinero guardado» se apaga sin el permiso de sacarlo.
- Corregir un pago cuya salida se anotó a mano pregunta primero «¿Ya anuló la salida que anotó a mano?». Con «Todavía
  no» se esconden los demás campos y queda un solo botón, «Cerrar sin guardar».
- La ficha dice de dónde salió el dinero y qué movimiento del banco lo paga. La búsqueda de movimientos espera 300 ms,
  conserva lo escrito si falla y vuelve a pedir la lista al regresar a la pestaña.
- «Ir a anotarlo» pedía `bancos.movimientos.crear`, que no existe, y no lo veía nadie. Ahora son «Anotar la
  transferencia o el débito» (`bancos.notas.crear`), «Emitir el cheque» (`bancos.cheques.emitir`) y, al devolver,
  «Anotar el crédito»; se abren en otra pestaña. **Revisa el representante.**
- La lista de documentos filtra por situación del pago (solo con la variable encendida).
- Sin permiso de ver Bancos, al corregir un pago por banco se dice que conserva su movimiento.
- Guía de quien registra: `docs/guias/registrar-compras-ya-pagadas.md`.
- Recorrido a 390 px, claro y oscuro: banco con Bancos, socio, retención no practicada, nota de crédito sobre factura
  pagada y su devolución por banco, saldos iniciales, dinero guardado (origen, sin permiso, salida a mano, quitar),
  «Completar» y «Confirmar» de la bandeja, sin acceso a Bancos y la leche hasta la bodega. La bandeja se sembró
  directamente en la base (sin cargar un archivo de la SAT) y el pago con salida a mano se simuló cambiando su fila.

Pendientes:

- En el celular, la opción del movimiento se recorta en una línea y el monto o el beneficiario pueden no verse
  (`CampoSelector`, pieza común).
- En la ficha de una devolución los botones dicen «Corregir el pago» y «Quitar el pago».
- Ejemplo de la quesería (representante): no cambia antes de la demo; después, solo la quesería enciende «Compras ya
  pagadas».
- LC-DP-10 (caja del turno), después de la demo.

### REMATES-1 (2027-01-01)

Sin migraciones ni permisos nuevos.

- Al aclarar, las preguntas usan la fecha del pago. Las opciones del pago aplican la misma regla que al guardar
  (inicio de la empresa y de la contabilidad).
- «Completar»: un segundo toque no reenvía. Sin día escrito se pregunta por el dinero guardado con el de la factura más
  nueva de las marcadas (se lleva desde un día en adelante: si alguna pide la pregunta, la más nueva también).
- Los enlaces de Bancos exigen ver la pantalla y poder anotar. La lista se vuelve a pedir con `visibilitychange`.
- `CampoSelector` tiene `texto-completo` y lo usa el movimiento del banco.
- «Corregir la devolución» y «Quitar la devolución»; al quitarla se dice que el proveedor vuelve a deber.
- La guía dice que «El proveedor le debe» no muestra las anuladas y cómo encontrarlas. «No deja» del encargo se leyó
  como ese punto de las revisiones.
- De D1-i: quien no ve todas las cajas recibe en pequeño contribuyente «Solo ve las ventas de sus cajas.» y por qué faltan
  las facturas del día (sin nombrarlas con el Libro de ventas apagado); una fecha imposible en la dirección del reporte cae
  en el fin de mes; `…/ventas/:ventaId/tipos-de-factura` responde 404 si la venta no existe o no se ve.
- «Todavía no hay notas»: era el filtro por omisión (del 1 del mes a hoy). Ahora la lista vacía de notas y de
  transferencias dice las fechas y ofrece «Ver todas las fechas».
- «1 artículos» y otros iguales en Inventarios, Bancos, Libro de compras, Ventas y cobros y las ventas del día.

Pendientes de REMATES-1:

- Sin recorrido en el navegador (en especial la opción del movimiento y «Ver todas las fechas» a 390 px).
- Quedan «1 …s» posibles en Libro de ventas y en avisos de cartera, que no se tocaron.
- El reporte de movimientos de Bancos no se revisó para su texto vacío.

### Pendientes de LC-DP-B

- En el navegador (390 px, oscuro) se probaron: registro en efectivo, lista, ficha, reporte, quitar, «Ya se pagó»,
  aclarar, anular con devolución y «Completar» de dos DTE. Lo demás se recorrió con las pantallas de LC-DP-9.
- Si soporte registra con la variable encendida, el aviso del 403 habla de «ajustar retenciones» (así estaba antes).

### Pendientes

- La devolución a Proveedores de la retención absorbida se sigue deshaciendo con la fecha de hoy (se asentó al anular la
  factura): si entre la anulación y el día en que se quita el pago se cerró un mes, ese corte muestra la diferencia.
- Si el mes del inicio ya cerró, la contraria de un pago recogido por la apertura cae en un mes posterior y los cortes
  cerrados muestran la diferencia: las conciliatorias no cubren lo recogido.
- La bandeja no pregunta qué pasó con el dinero de una nota de crédito sobre una factura pagada: la vista previa lo dice y
  esa nota se registra en el formulario.
- La vista previa del registro no adelanta el aviso de bancarización ni propone «sin crédito»; tampoco se pide motivo al
  quitar esa propuesta (validación, ajuste 8, y definición).
- Sin respuesta propia a `presupuestos.dinero` ni a `inventarios.liga_por_deshacer` y `compras.factura_ligada_por_cambiar`
  para las compras ya pagadas (diseño, «revisar»).
- «Pérdidas no deducibles» figura como «hace falta» también en una empresa que solo tiene el Libro de compras (ajuste 11
  pide exigirla solo al usarse).
- De la lista de 16 grupos de pruebas del diseño faltan, entre otras: apertura y cuadratura de Proveedores con el libro,
  moneda extranjera y la devolución por banco.

---

# Texto 1: validación contable y fiscal
# LC-DP: validación contable y fiscal previa a programar (2027-01-01)

**Veredicto: CORRECTO CON AJUSTES.** La estructura sirve: destino propio, pago aparte, Proveedores como paso y tres roles nuevos. Hay que corregir 13 puntos antes de programar. Los puntos 1 a 7 dan saldos equivocados o dejan a la empresa sin poder cerrar el año.

Leí el código; no corrí pruebas. Marcas: **[Ley]**, **[Práctica]**, **[Opinión]**, **[Código]** (comprobado en el repositorio).

## 1. Respuestas a lo que esperaba al contador

| Pregunta | Dictamen |
|---|---|
| ¿Dos partidas siempre, aun el mismo día? | **Sí.** Saldos idénticos. Sustituye mi «regla única de fechas» |
| ¿Acreditar directo el concepto del movimiento enlazado? | **Sí, con el ajuste 1.** Sustituye mi paso por `pagos_por_aplicar` |
| ¿Las tres respuestas sobre el dinero al anular la factura? | **Sí, con el ajuste 3** |
| ¿Cómo queda en cero lo pagado en moneda extranjera otro día? | **Con una partida del contador y el botón del ajuste 2.** El diferencial automático puede esperar |
| ¿Texto del Decreto 20-2006 art. 20? | **Sigue sin cotejar.** Hoy tampoco pude leer el texto oficial. Se mantiene no citarlo en lo nuevo |

Ojo: `bancarizacion-en-efectivo.ts` ya escribe «Decreto 20-2006, art. 20» en su mensaje. LC-DP no debe reutilizar ese texto.

## 2. Lo que hay que corregir

**1. Enlace con Bancos: de qué cuenta sale.** [Código]
- El abono debe ir a la **cuenta que de verdad cargó la partida del movimiento**, no a la que el concepto tenga enlazada hoy. Debe llevar el mismo `terceroId`. Use `segunElOrigen`, como `cultivos-asignaciones.ts`:

| Dónde quedó el movimiento | Haber |
|---|---|
| Mismo ejercicio | La cuenta que cargó |
| Ejercicio anterior, cuenta de resultados | `otros_ingresos`, llave de recuperación de costos |
| Ejercicio anterior, cuenta de balance (anticipo, retiro) | Esa misma cuenta (`conservarBalance`) |
| Anterior al inicio o de la carga inicial | `apertura_por_regularizar` |

- Si la partida del movimiento está pendiente, la del pago espera.
- **Comisiones del banco con factura:** de fábrica, `comisiones_con_factura` es `por_libro_de_compras` y ese movimiento no se asienta. No habría nada que acreditar y quedaría un hecho con error. Con compras ya pagadas encendidas, esos movimientos deben asentarse como en `por_bancos`.
- **Cifra errada en §5.3 y §16:** el cheque es de **Q1,120**, no Q1,000. El gasto final es Q1,000.

**2. «Aclarar» no tiene salida para lo que se dejó al contador.**
- El pago mixto, el del empleado, la tarjeta sin Bancos y la moneda extranjera quedan en «No sé todavía». Ninguna opción de «Aclarar» los resuelve, y eso impide cerrar el año.
- Además, Bancos no publica a Contabilidad los movimientos de cuentas en moneda extranjera [Código]. Pagar en dólares desde esa cuenta nunca se podría enlazar.
- **Agregar** la respuesta **«Mi contador ya hizo la partida»**: pide el permiso de corregir y un motivo, se audita y **no genera partida**.

**3. Anular una factura con retención absorbida descuadra Q680.**
- La fórmula de §2.4 resta siempre la retención absorbida. Con la factura anulada, esa pérdida ya no existe.
- Corregir: si está anulada, `saldo = −entregado + devuelto`, y la anulación agrega Debe Proveedores 680 / Haber Pérdidas no deducibles 680.

**4. Retener solo una parte.**
- «Neto» o «todo» no cubre la factura especial. Al vendedor se le entregan Q9,500 o, si no se retuvo el ISR, **Q10,000**; nunca Q11,200.
- También se pudo retener el IVA y no el ISR.
- Corregir: se marca **cuál** retención no se practicó, y lo entregado = neto + esas retenciones.

**5. Cierre anual.** [Código]
- Cerrar el año exige diciembre cerrado. Si el control mira el saldo al 31-12 y se aclara en enero, ese saldo no cambia y el año no cierra.
- Corregir: **impiden los pagos sin aclarar con fecha de ese año**, no el saldo. Si queda saldo al 31-12, el sistema propone reabrir diciembre para fechar bien la aclaración.
- Un pago anterior al inicio de la contabilidad **nunca** cuenta como «por aclarar».
- **El aviso mensual no puede ir en `REGLAS_DE_SALDO`:** todas esas reglas salen como `pide_motivo`, y el representante decidió que el mes solo avisa. Debe ser un hallazgo de nivel `aviso`.

**6. Efectivo con Ventas y cobros (transición).**
- El cierre dice hoy de las salidas por clasificar: «una factura pagada va contra Proveedores». En LC-DP eso **debitaría Proveedores dos veces**. Con la variable encendida debe decir: «se salda sola con el pago de la factura; revise cuál falta anotar».
- **Devolución en efectivo:** Dinero guardado no tiene una entrada para esto; el conteo la tomaría como sobrante, o sea un ingreso falso. Hasta LC-DP-9: anular la salida original y anotarla por el neto. LC-DP-9 debe incluir esa entrada.
- Corregir o quitar un pago en efectivo debe recordar que se anule su salida.

**7. Devolución por banco.** §4 solo admite salidas. La devolución enlaza una **nota de crédito** del banco: Debe el concepto que esta abonó / Haber Proveedores.

**8. Bancarización.**
- La suma del mes usa el **total de la factura** menos las notas anteriores al pago. Nunca «entregado + retención»: con la absorbida daría 11,880 en vez de 11,200.
- **«El dueño» o «un socio» no dice si fue en efectivo.** Desde el límite, preguntar: «¿Pagó por banco o en efectivo?». En efectivo se trata igual que el de la empresa. [Ley, según resúmenes del criterio SAT 5-2021]
- Solo se marca lo pagado en efectivo. Si fueron Q18,000 en efectivo y Q12,000 por banco, la segunda conserva su crédito y la primera recibe el aviso. [Opinión]
- El límite también se evalúa en «Ya se pagó», «Aclarar» y «Corregir», con la fecha real del pago. La factura ya registrada **no se cambia sola**. El aviso dice: sin declarar, anularla y registrarla sin crédito; declarada, rectificar.

**9. «Menor al neto se rechaza»** debe decir **menor al saldo**. Con una nota previa se paga menos que el neto y es correcto.

**10. Bandeja de la SAT.** A `dte_recibidos` le faltan el movimiento bancario y la retención no practicada. Sin ellos, «por fila» no funciona con Bancos activo.

**11. Roles contables.**
- Los tres roles nuevos nacen `segunOperacion`, solo al usarse.
- `perdidas_no_deducibles` se exige siempre. Abrirlo a Libro de compras la pediría a empresas con la variable apagada. Pedirlo solo cuando se use.
- Cuenta sugerida del transitorio: **2.1.31 «Compras pagadas por aclarar»**, acreedora, otras cuentas por pagar. Confirmar que la rama `presupuestos` no use ese número.
- En sociedad, el socio es 2.1.28.

**12. Con la variable apagada** deben seguir funcionando «Aclarar», «Corregir», «Ya me lo devolvió» y el auxiliar de Proveedores de las facturas del libro.

**13. Encender la variable** se rechaza también si hay saldos a favor del proveedor o notas de Bancos marcadas para Cuentas por pagar sin aplicar.

## 3. Lista final de casos

D = Debe, H = Haber, Prov = Proveedores. Salvo indicación, **F** es la factura de Q1,120: D Gasto 1,000, D IVA crédito 120 / H Prov 1,120, con fecha de emisión.

**Pago simple**

| # | Caso | Partida |
|---|---|---|
| 1 | Efectivo, sin Ventas y cobros, mismo día | F. Pago: D Prov 1,120 / H Efectivo de compras pagadas 1,120 |
| 2 | Efectivo, con Ventas y cobros | F. Pago: D Prov 1,120 / H Salidas por clasificar 1,120. Salida a mano: D Salidas por clasificar 1,120 / H Dinero guardado 1,120 |
| 3 | Banco, sin Bancos | F. D Prov 1,120 / H Banco de compras pagadas 1,120 |
| 4 | Dueño, persona individual | F. D Prov 1,120 / H Aportes del propietario 1,120 |
| 5 | Socio, sociedad | F. D Prov 1,120 / H Cuentas por pagar a socios 1,120 |
| 6 | No sé todavía | F. D Prov 1,120 / H Por aclarar 1,120 |
| 7 | Crédito: factura 20-01, pago 10-02 | 20-01: F. 10-02: D Prov 1,120 / H la cuenta con que se pagó. Enero cierra debiendo 1,120 |
| 8 | Pagada 15-01, factura 20-01 | 15-01: D Prov 1,120 / H la cuenta. 20-01: F. Si el mes cierra entre ambas, se presenta como anticipo |

**Con Bancos**

| # | Caso | Partida |
|---|---|---|
| 9 | Cheque de 1,120 ya en «Reparaciones», mismo año | Ya estaba: D Reparaciones 1,120 / H Banco 1,120. F. Pago: D Prov 1,120 / H Reparaciones 1,120. **Gasto final 1,000** |
| 10 | Un cheque de 3,360 para tres facturas de 1,120 | Tres F y tres pagos: D Prov 1,120 / H el concepto 1,120. El concepto queda en 0 |
| 11 | Cheque contabilizado en un año anterior | F. D Prov 1,120 / H Otros ingresos (recuperación) 1,120 |
| 12 | Cheque anterior al inicio | F. D Prov 1,120 / H Apertura por regularizar 1,120 |
| 13 | Comisión del banco con factura, Q112 | Nota: D Comisiones 112 / H Banco 112. Factura: D Comisiones 100, D IVA 12 / H Prov 112. Pago: D Prov 112 / H Comisiones 112 |

**Fechas e inicio**

| # | Caso | Partida |
|---|---|---|
| 14 | Emitida en noviembre, recibida en febrero (crédito vencido) | D Gasto 1,120 / H Prov 1,120. Pago normal |
| 15 | Emitida y pagada antes del inicio, registrada con la apertura ya armada | Fecha de inicio: F. D Prov 1,120 / H Apertura por regularizar 1,120, con cualquier forma de pago |
| 16 | Igual, registrada antes de armar la apertura | Sin partida. El libro informa saldo 0 del proveedor |

**Inventario y activos**

| # | Caso | Partida |
|---|---|---|
| 17 | Leche Q400, pequeño contribuyente | D Puente de inventario 400 / H Prov 400. D Prov 400 / H Efectivo 400. Al recibir: D Inventario 400 / H Puente 400 |
| 18 | Leche Q448, régimen general | D Puente 400, D IVA 48 / H Prov 448. D Prov 448 / H Efectivo 448 |
| 19 | Ordeñadora Q22,400, la pagó el dueño | D Puente de activos 20,000, D IVA 2,400 / H Prov 22,400. D Prov 22,400 / H Aportes (sociedad: Socios) 22,400 |

**Retenciones.** Factura de Q11,200: D Gasto 10,000, D IVA 1,200 / H ISR 500, H IVA retenido 180, H Prov 10,520.

| # | Caso | Partida del pago |
|---|---|---|
| 20 | Sí retuvo | D Prov 10,520 / H Banco 10,520 |
| 21 | No retuvo; paga la empresa | D Prov 10,520, D Pérdidas no deducibles 680 / H Banco 11,200. Prov = 0 |
| 22 | No retuvo; se le cobra al proveedor | D Prov 11,200 / H Banco 11,200. Prov deudor 680. Al cobrar: D Banco 680 / H Prov 680 |
| 23 | Retuvo el IVA, no el ISR; paga la empresa | D Prov 10,520, D Pérdidas 500 / H Banco 11,020 |
| 24 | No correspondía retener (permiso y motivo) | Factura: D Gasto 10,000, D IVA 1,200 / H Prov 11,200. Pago: D Prov 11,200 / H Banco 11,200 |
| 25 | Pequeño contribuyente Q5,000, empresa agente de IVA | D Gasto 5,000 / H IVA retenido 250, H Prov 4,750. D Prov 4,750 / H Banco 4,750 |
| 26 | Factura especial Q11,200, retuvo todo | D Gasto 10,000, D IVA 1,200 / H IVA retenido 1,200, H ISR 500, H Prov 9,500. D Prov 9,500 / H Efectivo 9,500 |
| 27 | Factura especial, entregó 10,000; paga la empresa | La misma factura. D Prov 9,500, D Pérdidas 500 / H Efectivo 10,000 |
| 28 | Factura especial con Q10,000 libres, bien hecha: Q11,789.48 | D Gasto 10,526.32, D IVA 1,263.16 / H IVA retenido 1,263.16, H ISR 526.32, H Prov 10,000.00. D Prov 10,000 / H Efectivo 10,000 |

**Bancarización**

| # | Caso | Partida |
|---|---|---|
| 29 | Efectivo Q33,600, sin crédito | D Gasto 33,600 / H Prov 33,600. D Prov 33,600 / H Efectivo 33,600. Marca `sin_bancarizar` |
| 30 | Q18,000 el día 5 y Q12,000 el día 20, en efectivo | Primera: D Gasto 16,071.43, D IVA 1,928.57 / H Prov 18,000; no se toca, solo aviso. Segunda: D Gasto 12,000 / H Prov 12,000. Cada pago: D Prov / H Efectivo |

**Notas, devoluciones y anulación.** Nota **N** de Q1,120: D Prov 1,120 / H Gasto 1,000, H IVA crédito 120, con la fecha de la nota.

| # | Caso | Partida |
|---|---|---|
| 31 | Pagada y devolvieron | N. D Caja, banco, dueño o socio 1,120 / H Prov 1,120 |
| 32 | Devolvieron por banco, con Bancos | N. D el concepto que abonó la nota bancaria 1,120 / H Prov 1,120 |
| 33 | Todavía no lo devuelven | N. Prov deudor 1,120. Después, como 31 |
| 34 | Factura no pagada, o «Nunca se pagó» | N. Si había pago, su reversa: D la cuenta 1,120 / H Prov 1,120. La deuda queda en lo que reste |
| 35 | Devolución en efectivo con Ventas y cobros (transición) | N. D Salidas por clasificar 1,120 / H Prov 1,120. Se anula la salida vieja y se anota por el neto |
| 36 | Anular la factura del caso 20 y devolvieron | D Prov 10,520, D ISR 500, D IVA retenido 180 / H Gasto 10,000, H IVA 1,200. D Banco 10,520 / H Prov 10,520 |
| 37 | Anular la factura del caso 21 y devolvieron 11,200 | La reversa de 36, **más D Prov 680 / H Pérdidas 680**. D Banco 11,200 / H Prov 11,200. Todo queda en 0 |

En 36 y 37, si el IVA ya se declaró, su Haber va a «IVA por rectificar». Las retenciones ya enteradas quedan por resolver con la SAT, como hoy.

**Aclarar, corregir y moneda extranjera**

| # | Caso | Partida |
|---|---|---|
| 38 | Aclarar sin enlace | D Por aclarar 1,120 / H Efectivo, banco, aportes o socios 1,120 |
| 39 | Aclarar con movimiento enlazado | D Por aclarar 1,120 / H la cuenta que cargó el movimiento 1,120 |
| 40 | Corregir de efectivo a banco | D Efectivo 1,120 / H Prov 1,120. D Prov 1,120 / H Banco 1,120. Con el mes cerrado, fecha de hoy o del primer día abierto |
| 41 | US$100 a 7.70, pagada el mismo día | D Gasto 687.50, D IVA 82.50 / H Prov 770. D Prov 770 / H la cuenta 770 |
| 42 | La misma, pagada otro día a 7.75 | Pago: D Prov 770 / H Por aclarar 770. **Partida del contador:** D Por aclarar 770, D Diferencial realizado (pérdida) 5 / H Banco 775. Luego, «Mi contador ya hizo la partida» |
| 43 | La misma, a 7.65 | Partida del contador: D Por aclarar 770 / H Banco 765, H Diferencial realizado (ganancia) 5 |
| 44 | Pago mixto: 700 efectivo y 420 banco | D Prov 1,120 / H Por aclarar 1,120. Contador: D Por aclarar 1,120 / H Efectivo 700, H Banco 420. Mismo botón |

En 42, si el pago salió de una cuenta en quetzales con Bancos activo, el contador abona el **concepto** que cargó ese movimiento, no el banco otra vez.

## 4. Recortes del representante

| Recorte | Dictamen |
|---|---|
| Sacar «Pasar a Cuentas por pagar» | Correcto, mientras no se pueda apagar con facturas sin pagar |
| Reporte en una sola lista | Correcto |
| Mixto, parciales, tarjeta y empleado como «No sé todavía» | Correcto **solo con el ajuste 2** |
| Salida del dinero guardado a mano | Correcto como transición, con el ajuste 6 |
| «Impide» o «pide motivo» en el cierre anual | Correcto, con el ajuste 5 |
| Las palabras en pantalla | Correctas. Agregar las dos frases nuevas: «Mi contador ya hizo la partida» y «¿Pagó por banco o en efectivo?» |

## 5. Preguntas para el representante

1. ¿Entra «Mi contador ya hizo la partida», con permiso y motivo? **Recomiendo sí.** Sin eso, hay pagos que impiden cerrar el año para siempre.
2. ¿LC-DP-9 incluye también la entrada por devolución en efectivo? **Recomiendo sí.**

## 6. Fuentes y certeza

| Tema | Fuente | Certeza |
|---|---|---|
| Retención no practicada: responsabilidad, multa y deducción | [Código Tributario, arts. 29 y 94 num. 7](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)); [Decreto 10-2012, arts. 22 y 23](https://www.icnl.org/?p=41873) | Alta; tomadas de la definición, no releídas hoy |
| Bancarización, Decreto 20-2006 art. 20 | [Prensa Libre](https://www.prensalibre.com/economia/bancarizacion/), [Justia](https://guatemala.justia.com/nacionales/leyes/decreto-no-20-2006-jun-6-2006/gdoc) (localizada, sin leer) | Alta en los Q30,000; **«mes calendario» y la reforma siguen sin cotejar** |
| Pago hecho por un tercero, criterio SAT 5-2021 | [Deloitte 21-20](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/Tax%20Alert%2021-20.pdf) | Media: resumen, tomado de la definición |
| Nota que deja saldo a favor con la retención vigente | `docs/modulos/validacion-h7-h11-retenciones.md`, C1 | Criterio propio anterior |
| Cuenta según el ejercicio del origen | Dictamen del 2026-12-21, ya en el código | Criterio propio anterior |

**Código que sustenta los ajustes** (raíz `servidor/src/modulos/`):
- `contabilidad/dominio/hechos/reglas/cultivos-asignaciones.ts`, `bancos-lineas.ts`, `bancos-comisiones.ts` y `dinero-guardado.ts`
- `contabilidad/dominio/hechos/dependencia-del-origen.ts`
- `contabilidad/dominio/cierre/faltantes-del-ejercicio.ts`
- `contabilidad/aplicacion/casos-uso/cierre/hallazgos-de-cuentas-especiales.ts` y `hallazgos-del-mes.ts`
- `bancos/aplicacion/eventos-de-movimientos.ts`

**Veredicto final: correcto con ajustes.** Con los 13 puntos incorporados y estas 44 partidas como pruebas, se puede programar.

# Texto 2: representante del usuario
# LC-DP: respuestas del representante del dueño (2027-01-01)

Leí la definición, el diseño, las decisiones anteriores en `docs/` y los textos actuales de «Dinero guardado». No corrí pruebas. **Resultado:** se aprueba con recortes. Se escala una cosa, que no frena programar.

## 1. Preguntas de producto

| # | Decisión | Por qué |
|---|---|---|
| 1. «Todavía no» | **Sí**, con un solo pago completo después | Sin eso, la factura al crédito no entra al libro y se pierde el IVA |
| 2. Exclusión con Cuentas por pagar | **Sí, por empresa. Nace apagada** | Evita la deuda doble. Ya estaba acordado «encendido o apagado por empresa» (MOD-VIS, punto 6, 2026-12-23) |
| 3. «Falta aclarar» y cierre anual | **Impide cerrar el año; cada mes solo avisa.** Variable por empresa con «impide» (predeterminado) o «pide motivo» | Es el criterio del contador y siempre hay salida: aclarar. «Pide motivo» ya existe para `apertura_por_regularizar` |
| 4. Permisos | **Registrar, «Ya se pagó» y «Ya me lo devolvió»: el permiso actual. Aclarar, corregir y quitar: uno nuevo.** Corregir y quitar piden motivo; aclarar no. Todo se audita | No pide segunda persona: el dinero ya salió y aquí no se paga nada |
| 5. No se retuvo | **Ninguna opción marcada** y obligatorio elegir | Decide quién pierde el dinero. La retención se propone completa |
| 6. Salida del dinero guardado a mano | **Solo como transición.** La salida automática es el paso siguiente (LC-DP-9). Va antes de entregarlo a un cliente que use Libro de compras con Ventas y cobros sin Cuentas por pagar | La salida a mano ya se aceptó sin Cuentas por pagar (§20 A-4), pero el dueño no quiere doble digitación. Una quesería compra leche a diario |
| 7. Moneda extranjera pagada otro día | **No se manda a Cuentas por pagar**: está excluido en esa empresa y no habría salida. Se admiten «Todavía no» y, al pagar otro día, solo «No sé todavía», al cambio de la factura, con aviso. El diferencial automático queda para después | La compra debe entrar al libro. **El contador confirma** cómo se deja en cero la cuenta por aclarar |
| 8. Quién la enciende | **Solo soporte**, a pedido de la empresa y con motivo | Igual que el resto de la configuración |

**Si se vuelve a apagar:** manda el recorte 1.

**Una o dos partidas (§5.1), enlace con Bancos (§5.3) y las tres respuestas al anular:** como producto acepto lo que recomienda el arquitecto. El visto bueno es del **contador** y va antes de LC-DP-3, 4 y 5.

**Qué se configura**
- Por empresa: encender las compras ya pagadas y el efecto de «Falta aclarar» en el cierre anual.
- El umbral de bancarización y las tasas siguen como parámetros, nunca escritos en el código ni en los textos.
- Fijo: no se enlaza un movimiento por más de su monto, no hay pago doble y una retención no queda en cero sin permiso y motivo. Son controles de dinero.

## 2. Recortes

1. **LC-DP-7 «Pasar a Cuentas por pagar» sale de esta unión.** También salen su permiso, su evento y la marca de traspaso. No hay clientes todavía.
   - Mientras tanto, la variable no se apaga con facturas sin pagar, y el rechazo dice cuántas son.
   - Se hace antes de que un cliente real quiera cambiarse a Cuentas por pagar.
   - **Sí queda ahora**, en LC-DP-1: el saldo inicial de Cuentas por pagar rechaza una factura que ya está en el libro.
2. **Reporte:** una sola lista con filtros (mes, forma, usuario, situación, sin bancarizar) y su total. Sin secciones aparte.
3. **Notas y bajas con el destino apagado:** solo el caso de Cuentas por pagar con la variable encendida. Comprobarlo en LC-DP-1.
4. **Pago mixto, pagos parciales, tarjeta sin Bancos y pagó un empleado:** «No sé todavía» con nota.
5. **No se recortan** Contabilidad (4) ni Bancos (5). Sin ellos habría gasto doble o compras sin partida.

**Orden:** 1, 2, 3; luego 4, 5 y 6; después 8. Se unen juntos. Enseguida, LC-DP-9.

**Agregar a LC-DP-8:**
- `cliente/src/modulos/cuentas-por-cobrar/textos-de-dinero-guardado.ts` decide sus ayudas por «Cuentas por pagar activo». En una empresa con compras ya pagadas mandaría a una contraseña que no existe. Debe mirar también la variable.
- En esa empresa, Cuentas por pagar no ofrece registrar facturas nuevas.

## 3. Palabras en pantalla

Nunca «fuera del sistema», «destino», «contrapartida», «bancarizar» ni «absorber». Los montos y fechas son ejemplos.

**Nombre:** «Compras ya pagadas»

**Variable:** «Anotar aquí cómo se pagó cada compra»
- Ayuda: «Para empresas que no llevan lo que deben en Cuentas por pagar. Cada factura dice si ya se pagó y con qué. No se puede usar junto con Cuentas por pagar.»
- No se puede encender: «Esta empresa tiene 3 facturas, contraseñas o pagos abiertos en Cuentas por pagar. Ciérrelos primero.»
- No se puede apagar: «Hay 4 facturas sin pagar. Anote primero su pago.»

**Aviso sin dónde registrar**
- A todos: «Para registrar facturas hace falta Cuentas por pagar, Caja chica o Cuentas por liquidar, o encender "Compras ya pagadas". Lo activa soporte: [contacto].»
- A soporte, además, el enlace.

**Al registrar**

| Pregunta | Opciones |
|---|---|
| ¿Ya se pagó? | Sí, ya se pagó / Todavía no |
| ¿Con qué se pagó? | Efectivo de la empresa / Banco de la empresa / El dueño, con su dinero (sociedad: Un socio, con su dinero) / No sé todavía |
| ¿Qué día se pagó? | Propone la fecha de la factura |
| ¿Cuánto se le entregó al proveedor? | Q10,520.00, ya le retuve / Q11,200.00, todo; no le retuve |
| ¿Quién paga los Q680.00 que no se retuvieron? | La empresa / Se los voy a cobrar al proveedor |

**Ayudas**
- Banco: «Cheque, transferencia o tarjeta de débito.»
- Dueño: «Si la finca o el negocio no separa su dinero del dinero del dueño, elija esta.» En una sociedad: «Queda como deuda de la empresa con el socio.»
- No sé todavía: «Puede aclararlo después. Hay que hacerlo antes de cerrar el año.» Si la empresa eligió «pide motivo»: «Puede aclararlo después. Si no, se pedirá un motivo al cerrar el año.» Sin Contabilidad: solo «Puede aclararlo después.»
- No le retuve: «Aunque ya pagó todo, la empresa debe entregar esa retención a la SAT.»
- Falta el tipo de persona: «Primero indique si la empresa es de una persona o es una sociedad.»

**Con Bancos**
- «Elija el cheque o la transferencia con que se pagó.»
- Vacío: «¿No aparece? Anótelo en Bancos y vuelva, o elija "No sé todavía".»
- Al cambiar uno enlazado: «Este movimiento paga la factura A-123. Quítelo primero de la factura.»

**Sin Bancos y con Contabilidad:** «El pago ya queda en la contabilidad. No haga otra partida a mano.»

**Efectivo con Ventas y cobros (transición):** «Falta un paso: en Dinero guardado pulse "Anotar una salida", elija "Otra cosa" y ponga Q400.00. En el motivo escriba: Pago de la factura A-123 de [proveedor].»

**Avisos que no bloquean**
- Efectivo sobre el límite: «Este mes le pagó Q33,600.00 a este proveedor y hay pagos en efectivo. Desde Q30,000.00 la ley pide pagar por banco. Se propone sin crédito de IVA; consulte a su contador.» La frase del IVA sale solo si la empresa tiene ese crédito; si no, se nombra lo que aplique a su régimen. **No se cita el decreto** hasta cotejar el texto oficial.
- No sé todavía, sobre el límite: «Con esta compra llega a Q33,600.00 este mes con este proveedor. Aclare con qué se pagó.»
- Dueño o socio, sobre el límite: «Guarde el comprobante del banco y una constancia del proveedor. Consulte a su contador si hace falta otro documento.»
- Pago anterior al inicio de la contabilidad: «Se pagó antes de empezar la contabilidad en Arrancar. No baja la caja ni el banco; su contador lo revisa.»
- Moneda extranjera pagada otro día: «El tipo de cambio pudo variar. Elija "No sé todavía"; su contador termina de aclararla.»

**Nota de crédito o anulación de una factura pagada:** «¿Qué pasó con ese dinero?»
- Me lo devolvieron / Todavía no me lo devuelven / Nunca se pagó

**Estados:** Pagada · Sin pagar · Falta aclarar · El proveedor le debe

**Botones:** «Ya se pagó» · «Aclarar con qué se pagó» · «Ya me lo devolvió» · en el menú, «Corregir el pago» y «Quitar el pago»

**Tanda de la SAT:** «Conteste una vez para todas. Puede cambiarlo en cada factura.»

**Cierre**
- Mes: «Hay Q1,120.00 en compras que no dicen con qué se pagaron.»
- Año: «No se puede cerrar el año: falta aclarar con qué se pagaron Q1,120.00 en compras.» Con «pide motivo»: «Falta aclarar con qué se pagaron Q1,120.00 en compras. Escriba el motivo para cerrar así.»

## 4. ESCALA al dueño

**¿Se vende Libro de compras a quien no tenga Cuentas por pagar, Caja chica ni Cuentas por liquidar?**
- **Recomendación: sí**, cuando LC-DP esté unido y probado. Sirve a oficinas contables y a negocios pequeños que pagan al contado. En quien también use Ventas y cobros, después de LC-DP-9.
- El precio y el plan también son suyos.
- **No frena el paso:** se programa y queda apagado. La respuesta hace falta antes de ofrecerlo a un cliente.

## 5. Texto para el diseño

> **Respuesta del representante del usuario (2027-01-01): LC-DP, «Compras ya pagadas».** _El dueño puede revisarla y cambiarla._
> 1. Entra «Todavía no», con un solo pago completo después.
> 2. Se excluye con Cuentas por pagar por empresa. Nace apagada y la enciende soporte con motivo.
> 3. «Falta aclarar» avisa cada mes e impide cerrar el año; por empresa se puede cambiar a «pide motivo».
> 4. Registrar usa el permiso actual. Aclarar, corregir y quitar usan uno nuevo; corregir y quitar piden motivo. Sin segunda persona.
> 5. La retención se propone completa. Si no se retuvo, se elige quién la paga, sin opción marcada.
> 6. La salida del dinero guardado a mano es solo transición. LC-DP-9 la hace automática antes del primer cliente que use Libro de compras con Ventas y cobros sin Cuentas por pagar.
> 7. Moneda extranjera: se admite «Todavía no»; pagada otro día, «No sé todavía» al cambio de la factura. El contador confirma cómo se salda. El diferencial automático queda para después.
> 8. LC-DP-7 (pasar a Cuentas por pagar) sale de esta unión. Mientras tanto no se apaga con facturas sin pagar. El rechazo en el saldo inicial sí entra, en LC-DP-1.
> 9. El reporte es una sola lista con filtros.
> 10. Las palabras de pantalla son las del punto 3 de esta respuesta. No se cita el decreto de bancarización hasta cotejarlo.
> 11. Las ayudas de «Dinero guardado» miran también la variable.
> 12. Pendiente del contador: dos partidas siempre, acreditar directo el concepto del movimiento enlazado, las tres respuestas al anular y el punto 7.
> 13. **Escalado al dueño:** vender Libro de compras sin los otros tres módulos. Recomendación: sí, con LC-DP terminado. No frena programar.

# Texto 3: definición
# LC-DP, «Factura pagada fuera del sistema»: definición contable y fiscal previa al diseño

**Veredicto: correcto con ajustes.** El destino hace falta, pero no puede ser «una factura sin deuda» a secas. Cinco ajustes son indispensables:
1. Guardar **con qué y qué día** se pagó.
2. Admitir «**Todavía no se ha pagado**». Si no se admite, esa factura no entra al libro y el crédito del IVA vence a los dos meses.
3. Con Bancos activo, **enlazar** el movimiento bancario. Si no, el gasto o la salida se duplican.
4. Preguntar **cuánto se entregó** cuando había que retener.
5. Hacerlo **excluyente con Cuentas por pagar (CP) por empresa**. Hoy los módulos se activan por cuenta (`activosPara(cuentaId)`), y una oficina puede tener un cliente con CP y otro sin él en la misma cuenta.

Marcas: **[Ley]**, **[Práctica]**, **[Opinión]**.

## 1. Cómo asienta hoy y por qué no basta

| Destino | Haber de la factura | Cómo se salda |
|---|---|---|
| CP | `proveedores` | Pago: Debe `proveedores` / Haber banco, tarjeta, efectivo o `pagos_por_aplicar` |
| Caja chica y Cuentas por liquidar | `documentos_por_asignar` (2.1.19) | Al asignar: contra el fondo o el anticipo |

- El Debe es igual en todos: gasto o puente de inventario o de activos, más IVA crédito. Las retenciones van al Haber. **LC-DP no cambia nada de eso**; solo cambia la contrapartida.
- **No usar `documentos_por_asignar`:** su saldo lo responden Caja chica y Cuentas por liquidar, y la cuadratura quedaría siempre con diferencia.
- **No usar `banco_sin_modulo`** (1.1.28, «Depósitos en banco por identificar»): es para cobros.

## 2. Qué se pregunta y con qué palabras

Nombre en pantalla: «Compras ya pagadas», no «fuera del sistema», que suena a algo irregular. [Opinión]

1. **«¿Ya se pagó?»** Sí, ya se pagó / Todavía no.
2. **«¿Con qué se pagó?»**
   - Efectivo de la empresa
   - Banco de la empresa (cheque, transferencia o tarjeta de débito)
   - El dueño, con su dinero (en sociedades: «Un socio, con su dinero»)
   - No sé todavía
3. **«¿Qué día se pagó?»** Propone la fecha de la factura. No acepta futura.
4. Solo si había que retener: **«¿Cuánto se le entregó al proveedor?»** «Q10,520.00, ya le retuve» / «Q11,200.00, todo; no le retuve».

Ayuda: «Si la finca no separa su dinero del dinero del dueño, elija "El dueño"». Así no queda una Caja negativa. [Opinión]

En la bandeja de la SAT y en Excel se contesta **una vez para toda la tanda**, y se puede cambiar por fila. Sin esto no le sirve a una oficina contable.

QuickBooks separa igual lo ya pagado (*Expense*, con cuenta de pago) de lo que se debe (*Bill*). [Práctica]

## 3. Contrapartida

Ejemplo: factura de Q1,120.00 (gasto 1,000.00 + IVA 120.00).

| Respuesta | Haber 1,120.00 | Regla |
|---|---|---|
| Efectivo, sin Ventas y cobros | **Rol nuevo**: efectivo de compras pagadas (propuesto 1.1.01) | `caja_general_de_planilla` no sirve: exige Planilla |
| Efectivo, con Ventas y cobros | Dinero guardado, con su **salida** | Sin la salida, el dinero guardado no baja y no cuadra. Salida manual: la compra abona `salidas_por_clasificar` y una salida «otro» la deja en cero |
| Banco, **con** Bancos | `pagos_por_aplicar`, enlazando el movimiento | Ver §4 |
| Banco, **sin** Bancos | **Rol nuevo**: banco de compras pagadas (propuesto 1.1.02) | Aviso: «No asiente otra vez este cheque a mano» |
| Dueño, persona individual | `aportes_del_propietario` (3.1.02) | |
| Socio, persona jurídica | `cuentas_por_pagar_a_socios` | **No es capital**: aumentarlo pide acuerdo y escritura. Es deuda con el socio |
| No sé todavía | **Rol nuevo**: compras pagadas por aclarar (pasivo transitorio) | Nunca Proveedores: esa deuda ya no existe |
| Todavía no se ha pagado | `proveedores` | |

- Sin tipo de persona guardado, primero se pide ese dato.
- Los roles de dueño, socio y salidas por clasificar hoy solo existen con Ventas y cobros. Hay que abrirlos a Libro de compras.
- **Sin Contabilidad:** se pregunta lo mismo y no hay partida. Los datos sirven para la bancarización, los reportes y la contabilidad futura.
- **Por aclarar:** se avisa en cada cierre de mes. Recomiendo que impida el cierre **anual** con saldo. «Aclarar con qué se pagó» hace Debe por aclarar / Haber la cuenta real, con la fecha del pago o el primer día abierto.

## 4. Casos con cifras

**Regla única de fechas:** si la factura y el pago son del mismo día, una partida. Si no, dos, pasando por Proveedores. La deuda existió entre ambas fechas (devengo, NIIF para pymes 2.36).

| Caso | Partidas |
|---|---|
| **Contado**, efectivo, 20-01 | Debe gasto 1,000 e IVA 120 / Haber Caja 1,120 |
| **Crédito**: factura 20-01, pago 10-02 | 20-01: Debe gasto 1,000 e IVA 120 / Haber Proveedores 1,120. 10-02: Debe Proveedores 1,120 / Haber banco, caja o dueño 1,120. Enero cierra con la deuda |
| **Pagada antes** de la factura | Con la fecha del pago: Debe Proveedores / Haber caja. El saldo deudor se presenta como anticipo, sin compensarlo (2.52) |
| **Con Bancos y el cheque ya anotado** en «Reparaciones» | Bancos ya hizo Debe gasto 1,120 / Haber banco 1,120. Al enlazar: Debe `pagos_por_aplicar` 1,120 / Haber gasto 1,120. Luego la factura se salda contra `pagos_por_aplicar`. Gasto final 1,000, una sola vez |
| **De otro mes**: emitida en noviembre, registrada en enero | El gasto lleva fecha de noviembre (o la regla actual si cerró). El crédito cabe hasta el período de **enero**; en febrero el IVA va al costo: gasto 1,120 |
| **Emitida y pagada antes del inicio** de la empresa | **No se abona Caja ni Banco**: el saldo inicial ya trae esa salida. Haber `apertura_por_regularizar` 1,120, con aviso |
| **Inventario**: leche Q400.00 de pequeño contribuyente | Debe puente de inventario 400 / Haber Caja 400. Al recibirla: Debe inventario 400 / Haber puente 400. Del régimen general, Q448.00: puente 400, IVA 48 |
| **Activo fijo**: ordeñadora Q22,400, la pagó el dueño | Debe puente de activos 20,000 e IVA 2,400 / Haber aporte o socio 22,400. Se capitaliza como hoy. Con Bancos, es flujo de Inversión |
| **Nota de crédito** Q1,120 y devolvieron el dinero | Debe caja, banco o dueño 1,120 / Haber gasto 1,000 e IVA 120. El IVA rebaja el período en que se recibe (Ley del IVA art. 17) |
| **Nota de crédito**, aún no lo devuelven | Debe Proveedores 1,120. Después, «Ya me lo devolvió» |
| **Nota sobre una factura no pagada** | Debe Proveedores: baja la deuda |

Para la nota se pregunta **«¿Qué pasó con ese dinero?»**: me lo devolvieron / todavía no / la factura no se había pagado. No cambia retenciones ya fijadas (regla vigente).

**Factura especial (FESP) de Q11,200** (valor 10,000 + IVA 1,200). Se retiene el 100 % del IVA y 5 % de ISR:
- Debe gasto 10,000 e IVA 1,200 / Haber IVA retenido 1,200, ISR retenido 500 y Caja **9,500**.
- Si al vendedor se le ofrecieron Q10,000 **libres**, la factura debe ser de **Q11,789.48**: valor 10,526.32 + IVA 1,263.16, menos IVA 1,263.16 e ISR 526.32 = 10,000.00.
- Si la hicieron por Q11,200 y le entregaron Q10,000, faltó retener Q500. Ver §5.

## 5. Retenciones cuando ya se pagó

Ejemplo: Q11,200 de un proveedor del régimen opcional simplificado. La empresa retiene ISR y es agente de IVA del 15 %. ISR 500 + IVA 180 = **680**; neto **10,520**.

| Qué pasó | Partida |
|---|---|
| Sí retuvo, entregó 10,520 | Debe gasto 10,000 e IVA 1,200 / Haber retenciones 680 y banco 10,520 |
| **No retuvo** y la empresa lo absorbe | Además, Debe pérdidas no deducibles 680. Haber retenciones 680 y banco 11,200. Suma 11,880 |
| **No retuvo** y se lo cobrará al proveedor | Igual, pero los 680 van al Debe de Proveedores (saldo por cobrar) |
| No correspondía retener | Retención en 0 con motivo y el permiso actual de ajustar retenciones |

- **[Ley]** Haber pagado completo no quita la obligación:
  - Responde solidariamente con el proveedor, salvo que acredite que este pagó (Código Tributario art. 29).
  - La multa es igual a lo no retenido (art. 94 num. 7).
  - El gasto no es deducible mientras no se entere: «Serán deducibles una vez se haya enterado la retención» (Decreto 10-2012 arts. 22 num. 2 y 23 literal c).
- **Consecuencia:** conviene enterar tarde antes que dejarla en cero. El sistema **propone la retención completa**, nunca cero por estar pagada. El aviso actual cita solo el art. 22: agregar el 23 c y que se corrige enterando.
- **[Opinión]** El impuesto absorbido es gasto no deducible. El de la compra sí se deduce una vez enterada la retención.
- Pequeño contribuyente, factura de Q5,000 y empresa agente de IVA: 5 % = 250; neto 4,750. Solo si el total pasa de Q2,500.00.
- Fechas de retención, sin cambio: ISR, la de la factura; IVA, la de recepción. Si el plazo venció, el aviso actual basta.
- Si se entregó **menos** que el neto, es un pago parcial: en la primera entrega se rechaza.

## 6. Bancarización

**[Ley]** Decreto 20-2006 art. 20, reformado por el Decreto 4-2012. Desde Q30,000.00 (`>=`) a un mismo proveedor en el mes calendario, o una operación de ese monto aunque se fraccione, el pago va por medio bancario que identifique a quien lo recibe. Si no, no es deducible ni da crédito fiscal.

- **Nunca bloquea** aquí: el pago ya ocurrió y la compra es real. Avisa y deja la marca `sin_bancarizar`.
- **Efectivo, Q33,600** (30,000 + 3,600): se propone **sin crédito**. Debe gasto 33,600 / Haber Caja 33,600. Sirve la causa actual «otra causa», con la observación ya escrita. Quitarla pide motivo.
- **Suma del mes:** Q18,000 el día 5 y Q12,000 el día 20 llegan a Q30,000.00. La segunda se propone sin crédito. En la primera, aviso de rectificar si ya se declaró; no se toca sola.
- LC-DP debe **responder** `pagado_al_proveedor_en_el_mes` con el monto antes de retenciones, por fecha de pago. «No sé todavía» suma, con aviso neutro.
- **Pagó el dueño o un socio desde su cuenta:** es pago por tercero. El criterio SAT 5-2021 lo admite si se puede rastrear, pero la SAT suele ajustarlo. Aviso: guardar comprobante, constancia del proveedor y documento del reembolso o aporte; consultar si hace falta escritura pública. En efectivo no vale, igual que el de la empresa.
- Los efectos dependen del régimen, como hoy: sin crédito de IVA o sin ISR sobre utilidades se nombra solo lo que aplica.

## 7. Lo que queda prohibido

| # | Regla |
|---|---|
| 1 | Una empresa usa **CP o compras ya pagadas, nunca los dos**. Variable por empresa, auditada y con motivo. Encenderla exige no tener deudas, contraseñas ni pagos abiertos en CP. Encendida, CP no recibe sus facturas ni saldos iniciales. Caja chica y Cuentas por liquidar sí conviven |
| 2 | Una factura que ya está en CP no se pasa a «ya pagada», ni aunque se apague CP |
| 3 | Con Bancos activo no se acepta «Banco» sin enlazar un movimiento vigente de la misma empresa. No puede ser de otro módulo ni aplicarse por más de su monto. Así no se saltan las aprobaciones de Bancos |
| 4 | Un movimiento puede cubrir varias facturas. Enlazado, no se anula ni se reclasifica sin soltarlo antes |
| 5 | Sin fecha de pago futura, pagos parciales ni monto distinto del neto (salvo «no le retuve») |
| 6 | No queda en cero una retención sin permiso y motivo |
| 7 | Corregir con qué se pagó: permiso, motivo y auditoría. Con mes cerrado, partida con fecha de hoy |
| 8 | Lo pagado del fondo va por Caja chica; lo de un anticipo, por Cuentas por liquidar |

Control: lista de compras ya pagadas por usuario, forma y mes, con las del dueño, por aclarar y sin bancarizar aparte.

## 8. Al activar después Cuentas por pagar

| Documento | Qué pasa |
|---|---|
| Ya pagado | Se queda como está. No crea deuda, contraseña ni pago, ni entra en saldos iniciales |
| Todavía no pagado | **«Pasar a Cuentas por pagar»** crea el cargo **sin partida**: ya está en `proveedores`. Obligatorio antes de apagar LC-DP; si no, aparece dos veces o desaparece |
| Por aclarar | Se sigue aclarando en Libro de compras |
| Notas y anulaciones de facturas viejas | Siguen su destino original **aunque esté apagado**. Hoy `exigirDestinoActivo` lo impediría |
| Saldo inicial de CP | Rechaza una factura que ya esté en el libro |

Las nuevas van a CP desde la fecha del cambio.

## 9. Obligatorio y lo que puede esperar

**Obligatorio**
- Variable por empresa y exclusión con CP.
- Las preguntas de §2, también por tanda.
- Las contrapartidas de §3 y la regla de dos fechas.
- «Todavía no» con **un** pago completo posterior («Ya se pagó»).
- Enlace con Bancos (una o varias facturas por movimiento).
- Salida del dinero guardado, o su salida manual.
- Retenciones de §5, bancarización de §6 y factura anterior al inicio.
- Nota de crédito, FESP, inventario y activo fijo.
- Aclarar, corregir y anular.
- Paso a CP.

**Puede esperar**

| Tema | Mientras tanto |
|---|---|
| Crear el movimiento de Bancos desde la factura | Anotarlo en Bancos y enlazarlo |
| Tarjeta de crédito de la empresa (es deuda con el emisor, no salida de banco) | Con Bancos, enlazar el consumo; sin Bancos, «No sé todavía» con nota |
| Varias formas de pago en una factura y pagos parciales | «No sé todavía», y el contador reparte; si es costumbre, CP |
| Varias cuentas de banco sin el módulo Bancos | Cuenta general |
| Pagó un empleado | «No sé todavía», o Cuentas por liquidar |
| Aplicar un saldo a favor a otra compra | Queda en Proveedores |
| Calcular la FESP desde «lo que le ofrecí» | Ayuda con el ejemplo de §4 |
| Marca formal de «no deducible» para el ISR | Marca `sin_bancarizar` y lista |

**Para `arquitecto-de-datos`:**
- Guardar en el documento: estado del pago, forma, fecha, entregado, retención absorbida o por cobrar, `sin_bancarizar` y enlace a movimientos con monto aplicado.
- Publicar evento propio de pago y de aclaración. Crear los tres roles nuevos y clasificarlos en la apertura.
- Sin CP, Libro de compras debe responder el auxiliar de `proveedores` en apertura y cuadraturas: hoy solo lo informa CP.
- Revisar `contrapartida()` y `deLaDeuda()`: todo destino distinto de CP cae hoy en `documentos_por_asignar`.

## 10. Preguntas para el representante

1. ¿Entra «Todavía no se ha pagado» con un solo pago completo? **Recomiendo sí**; sin eso el paso no resuelve la factura al crédito.
2. ¿CP y compras ya pagadas se excluyen por empresa? **Recomiendo sí.**
3. ¿La variable nace apagada? **Recomiendo apagada**, y que el aviso actual de «falta un módulo» ofrezca encenderla.
4. ¿«Por aclarar» con saldo impide el cierre anual? **Recomiendo sí**; en el mensual solo avisa.
5. ¿Permiso propio para decir con qué se pagó? **Recomiendo** que registrar use el permiso actual, y que corregir y aclarar tengan uno propio.
6. Al no haber retenido, ¿qué opción sale primero? **Recomiendo no marcar ninguna**: absorberlo o cobrarlo lo decide el cliente.

Vender Libro de compras sin CP sigue siendo decisión del **dueño**. Con lo obligatorio hecho, lo contable ya no lo impide.

## 11. Fuentes y certeza

| Fuente | Certeza |
|---|---|
| [Decreto 10-2012, arts. 22 num. 2 y 23 c](https://www.icnl.org/?p=41873) | Alta: consultado hoy con extracción automática |
| [Código Tributario, arts. 28, 29, 91 y 94 num. 7](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)) | Alta en contenido; confirmar que sea el texto vigente |
| Decreto 20-2006 art. 20: [Prensa Libre](https://www.prensalibre.com/economia/bancarizacion/), [Deloitte 2018](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/GUATEMALA/Taxnewsletter/181119-taxnewsletter-noviembre.pdf) | Alta en umbral, mes y efecto. **No pude leer el texto oficial**: cotejar antes de citarlo en pantalla |
| Criterio SAT 5-2021: [Consortium Legal](https://consortiumlegal.com/2022/06/02/guatemala-bancarizacion-en-materia-tributaria-aspectos-probatorios/), [Deloitte 21-20](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/Tax%20Alert%2021-20.pdf) | Media: resúmenes, no el criterio |
| Ley del IVA arts. 17, 20, 48 y 52; tasas, mínimos y fechas de retención; NIIF para pymes | Tomados de `docs/modulos/validacion-h7-h11-retenciones.md`; no los verifiqué de nuevo |
| [QuickBooks, *bills* y *expenses*](https://quickbooks.intuit.com/learn-support/en-us/accounts-payable/what-is-the-difference-between-bills-checks-and-expenses/00/186375) | Práctica |

**Dudas abiertas, sin criterio SAT encontrado:** si con pago mixto se pierde todo o solo lo pagado en efectivo (propongo avisar por todo), y si el pago directo de un socio exige escritura pública.

**Archivos base** (raíz ``):
- `servidor/src/modulos/contabilidad/dominio/hechos/reglas/libro-de-compras-registrado.ts`
- `servidor/src/modulos/contabilidad/dominio/hechos/reglas/libro-de-compras-recogida.ts`
- `servidor/src/modulos/contabilidad/dominio/hechos/auxiliares-de-la-apertura.ts`
- `servidor/src/modulos/contabilidad/dominio/roles-de-enlace.ts`
- `servidor/src/modulos/contabilidad/dominio/roles-de-ventas.ts`
- `servidor/src/modulos/libro-de-compras/dominio/destinos-de-documento.ts`
- `servidor/src/modulos/libro-de-compras/dominio/bancarizacion-en-efectivo.ts`
- `servidor/src/modulos/libro-de-compras/dominio/avisos-de-retenciones.ts`
- `servidor/src/modulos/libro-de-compras/aplicacion/casos-uso/documentos/destino-de-la-baja.ts`

# Texto 4: diseño
# LC-DP «Compras ya pagadas» — diseño (solo planificación; no se cambió ningún archivo)

Raíz de las rutas: `` (`S/` = `servidor/src/modulos/`, `C/` = `cliente/src/modulos/`).
No corrí pruebas ni consulté la base: todo sale de leer el código. Los nombres nuevos (roles, columnas, permisos, eventos) son propuestas.

## 0. Resumen
- Libro de compras pasa a ser **su propio destino**: cuarto valor `'libro-de-compras'` en `DESTINOS_DE_DOCUMENTO`. No hace falta un módulo nuevo.
- La factura queda contra **Proveedores**, como hoy con Cuentas por pagar (CP). El pago es un registro aparte con su propia partida. «Todavía no» = factura sin pago vigente.
- Una tabla nueva, una variable por empresa **apagada de fábrica**, tres roles contables nuevos y un permiso de corrección.
- Con la variable apagada nada cambia. Ningún documento existente se convierte.
- Son 8 pasos que se unen juntos.
- **Antes de programar** faltan dos vistos buenos del contador (§5.1 y §5.3) y las respuestas de §15. Vender Libro de compras sin CP es decisión del dueño.

## 1. Destino y variable
| Opción | A favor | En contra |
|---|---|---|
| **A. Destino propio `'libro-de-compras'` (recomendada)** | Reutiliza CHECK, FK de notas, bajas y eventos; `origen` de disputas ya admite ese valor | Hay que separar «destino ofrecido» de «módulo activo» |
| B. Módulo nuevo «Compras pagadas» | No toca el libro | Otro módulo que vender y activar; no es lo mínimo |
| C. Destino nulo + `documentos_por_asignar` | Poco código | Lo prohíbe el contador |

**Variable** `libro-de-compras.compras_pagadas.activas`: booleano, `false`, niveles `['empresa']`, `publica`, `auditada` (pide motivo), con `alCambiar`.
- Solo la cambia **soporte**: `configuracion.gestionar` es `soloSuperacceso`. El aviso «falta un módulo» enlaza a la variable solo para soporte; a los demás les dice que lo pidan, como hoy.
- **Encendida**, la empresa ofrece: destino propio, Caja chica y Cuentas por liquidar. No ofrece CP.
- **Encender:** si CP tiene documentos, contraseñas o pagos abiertos en esa empresa, se rechaza y dice cuántos. Requiere una pregunta nueva, `cuentas-por-pagar.abiertos_de_la_empresa`, que CP responde también apagado.
- **Apagar:** se rechaza si quedan facturas sin pagar (primero «Pasar a Cuentas por pagar»). Las «por aclarar» no lo impiden.
- CP rechaza `recibir_documento` y facturas nuevas de saldo inicial con la variable encendida. Ya lee así el umbral del libro (`S/cuentas-por-pagar/infraestructura/umbral-de-bancarizacion-en-configuracion.ts`).

**Ofrecido y activo se separan:**
- `preparador-de-documento.ts` revisa lo *ofrecido* solo en documentos nuevos.
- Notas, anulaciones y eliminaciones siguen el destino original. El propio nunca se bloquea por estar apagado en `destino-de-la-baja.ts`.
- Por definición del contador, las notas y bajas de un destino ajeno apagado también deben pasar. Hoy `exigirDestinoActivo` lo impide. Propongo permitirlo solo para CP con la variable encendida, porque la orden de baja se atiende con el módulo apagado. Esto último **debe comprobarse al programar**.

## 2. Datos
### 2.1 Tabla nueva `libro_de_compras.pagos_de_documentos`
| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id` | uuid | no | PK |
| `empresa_id` | uuid | no | |
| `documento_id` | uuid | no | FK compuesta a `documentos (id, empresa_id)` |
| `nota_id` | uuid | sí | FK compuesta a `documentos`; solo en devoluciones por nota |
| `sentido` | text | no | `pago`, `devolucion` |
| `forma` | text | no | `efectivo`, `banco`, `propietario`, `por_aclarar` |
| `fecha` | date | no | no futura (caso de uso) |
| `monto` | numeric(14,2) | no | lo entregado o devuelto, en quetzales, > 0 |
| `retencion_no_practicada` | numeric(14,2) | no, def. 0 | |
| `trato_de_la_retencion` | text | sí | `absorbida`, `por_cobrar` |
| `movimiento_bancario_id` | uuid | sí | FK compuesta a `bancos.movimientos (id, empresa_id)` |
| `con_dinero_guardado` | boolean | no, def. false | efectivo con Ventas y cobros activo |
| `sin_bancarizar` | boolean | no, def. false | |
| `observacion` | text | sí | |
| `corrige_a_id` | uuid | sí | FK compuesta a la misma tabla |
| `estado` | text | no, def. `vigente` | `vigente`, `anulado` |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion` | timestamptz, uuid, text | sí | los tres juntos o ninguno, según `estado` |
| `marcasDeTiempo`, `autoria` | | | |

**CHECK:** dominios de los textos; `monto > 0`; `retencion_no_practicada > 0` si y solo si hay trato, y solo en pagos; movimiento solo con `forma='banco'`; `con_dinero_guardado` solo con `efectivo`; `nota_id` solo en `devolucion`; `por_aclarar` solo en `pago`.

**Índices:**
- único `(id, empresa_id)`;
- único parcial `(documento_id)` donde `sentido='pago' and estado='vigente'` (un pago completo por factura);
- `(empresa_id, fecha)`, `(empresa_id, documento_id)`;
- parcial `(empresa_id, movimiento_bancario_id)` donde no es nulo; parcial `(empresa_id)` donde `forma='por_aclarar' and estado='vigente'`;
- `(nota_id, empresa_id)` y `(corrige_a_id, empresa_id)` para las FK.

**RLS:** `politicaPorEmpresa()`. Nunca se borra: se anula. Libro de compras no clasifica tablas en `privilegios-restringidos.ts`, y clasificar una obliga a todas, así que no lo propongo aquí.

`S/libro-de-compras/modulo.ts` declara `usaTablasDe: ['bancos']`. Bancos solo usa `terceros`, así que no hay ciclo.

### 2.2 Tablas afectadas
- `libro_de_compras.documentos`: se amplía `documentos_destino_valido`. Sin columnas nuevas.
- `libro_de_compras.dte_recibidos`: se amplía `dte_recibidos_destino_valido` y se agregan, todas nulables, `pago_situacion` (`pagada`, `pendiente`), `pago_forma`, `pago_fecha`, `pago_trato_de_la_retencion`. CHECK: los demás datos solo con `pagada`.
- `contabilidad.enlaces`: se recrea `enlaces_rol_valido` con tres roles.

### 2.3 Migraciones
- Libro de compras: **0051** (destino, tabla), **0052** (borrador de la bandeja), **0053** (permisos).
- Contabilidad: **0052** (la última hoy es `0051_ct_ori_p_historial_de_armados`).
- No hay conversión de datos. Los CHECK solo se amplían, así que las filas actuales ya los cumplen.

### 2.4 Saldo de la factura (derivado, no se guarda)
`saldo = neto − notas de crédito vigentes − (pago − retención absorbida) + devoluciones`. Positivo: se debe. Cero: saldada. Negativo: el proveedor debe devolver.
- Si la factura está anulada, su neto cuenta como cero.
- La nota de débito es un cargo aparte, con su propio «¿Ya se pagó?».
- La factura que respalda recibos (`respaldo/registrar-factura-de-recibo.ts`) no genera deuda ni pregunta pago.
- Todo registro o baja bloquea antes la fila de la factura (`for update`).

## 3. Preguntas y reglas al registrar
Los textos son los del contador. El pago viaja como bloque opcional `pago` en la solicitud; es obligatorio responder si el destino es el propio.
1. Factura, pago y eventos van en **una transacción**.
2. Fecha propuesta: la de emisión. Nunca futura.
3. Monto = saldo. Menor al neto se rechaza (no hay parciales); mayor solo con «no le retuve», que exige elegir absorber o cobrar. Ninguna opción viene marcada.
4. La retención se propone completa. Cero exige motivo y `retenciones.ajustar`.
5. Sin datos fiscales no se sabe el tipo de persona: se piden antes de ofrecer «El dueño» o «Un socio».
6. Fondo → Caja chica; anticipo → Cuentas por liquidar. Solo ayuda en pantalla.
7. Moneda extranjera: pagada el mismo día o «No sé todavía», al tipo de cambio de la factura. Pagada otro día tendría diferencial: se rechaza y se remite a CP (pregunta 7).

**Bancarización:** nunca bloquea.
- El libro responde su propio `pagado_al_proveedor_en_el_mes` (antes de retenciones, por fecha de pago) y evalúa con el bloqueo por proveedor de `bancarizacion-compartida.ts`.
- Desde Q30,000 en efectivo: aviso, `sin_bancarizar` y propuesta sin crédito (`otra_causa` con observación; quitarla pide motivo).
- La variable del umbral deja de depender de otro módulo cuando esta se enciende (`conAlgunModulo` en `configuracion.ts`).

## 4. Banco con el módulo Bancos activo
- «Banco» exige elegir el movimiento. Es una salida vigente de la misma empresa, en quetzales, de una cuenta que el usuario puede ver, sin módulo de origen, de un solo concepto y no marcada para CP. La fecha del pago es la del movimiento.
- Un movimiento cubre varias facturas. La suma vigente no pasa de su monto, revisada con el movimiento bloqueado.
- El libro responde `bancos.movimientos_ligados` y escucha `bancos.movimiento_por_cambiar`: enlazado no se anula, corrige ni reclasifica. El aviso **sale también en movimientos sin origen** (lo dice `S/bancos/aplicacion/revisor-de-cambios.ts`).
- Si no aparece el movimiento: «No sé todavía» y se enlaza después con «Aclarar». Crear el movimiento desde la factura queda para después.
- **Cultivos:** un egreso ya asignado a una siembra no debe enlazarse, porque el costo entraría dos veces (egreso y factura). El libro pregunta por las ligas existentes y lo rechaza.

## 5. Eventos y partidas
Eventos nuevos, versión 1, en `S/core/contratos/libro-de-compras.contratos.ts`:
- `libro-de-compras.pago_registrado` (pago o devolución) y `.pago_anulado`;
- `.pago_aclarado`;
- `.documento_pasado_a_cuentas_por_pagar` (sin partida).

`documento_registrado` no cambia de forma: solo admite el destino nuevo. En Contabilidad, `contrapartida()` y `deLaDeuda()` lo tratan como deuda en `proveedores`.

### 5.1 Una o dos partidas — visto bueno del contador
- **Siempre dos (recomendada):** factura contra Proveedores y pago contra su cuenta, aun el mismo día. Saldos idénticos; corregir el pago nunca toca la partida del costo ni del IVA.
- Una el mismo día (como lo escribió el contador): menos líneas, pero corregir o anular obliga a rehacer la compra y suma otra regla.

### 5.2 Haber del pago (Debe `proveedores`)
| Respuesta | Haber |
|---|---|
| Efectivo, sin Ventas y cobros | `efectivo_de_compras_pagadas` (nuevo, sugerido 1.1.01) |
| Efectivo, con Ventas y cobros | `salidas_por_clasificar` |
| Banco, sin Bancos | `banco_de_compras_pagadas` (nuevo, 1.1.02), con aviso de no asentar otra vez el cheque |
| Banco, con Bancos | §5.3 |
| Dueño individual / socio de sociedad | `aportes_del_propietario` / `cuentas_por_pagar_a_socios` |
| No sé | `compras_pagadas_por_aclarar` (nuevo, pasivo transitorio) |
| Pago anterior al inicio de la empresa | `apertura_por_regularizar`, con aviso |

- Retención 680 sobre 11,200: ya retenida, Debe Proveedores 10,520 / Haber 10,520. Absorbida, además Debe `perdidas_no_deducibles` 680 / Haber total 11,200. Por cobrar, Debe Proveedores 11,200.
- Aclarar: Debe por aclarar / Haber la cuenta real. Devolución: la inversa del pago.
- Ejemplos: leche Q400, compra Debe puente de inventario 400 / Haber Proveedores 400, y pago Debe Proveedores 400 / Haber Caja 400. En régimen general Q448: puente 400 más IVA 48. Factura especial de Q11,200: se entregan Q9,500.

### 5.3 Pago enlazado a un movimiento — visto bueno del contador
- **A (definición del contador):** Haber `pagos_por_aplicar` y, al enlazar, reclasificar el movimiento (Debe `pagos_por_aplicar` / Haber el gasto que cargó).
- **B (recomendada):** el pago acredita directo la cuenta del concepto que cargó el movimiento (`concepto_bancario` con su llave). Mismo saldo final, una partida menos y nada que soltar en `pagos_por_aplicar`.

En ambas el gasto de un cheque de Q1,000 ya anotado en «Reparaciones» queda una sola vez.

### 5.4 Efectivo con Ventas y cobros
- **Mínimo:** la persona anota la salida «Otra cosa» en el dinero guardado y `salidas_por_clasificar` queda en cero. La pantalla lo recuerda con el monto.
- **Después (recomendado para quien compra leche a diario):** que el libro genere la salida. Hoy `salidas_de_valores` exige `pago_de_proveedor_id` hacia CP, así que pide columna, FK y CHECK nuevos. Evita anotar dos veces.

### 5.5 Otros ajustes en Contabilidad
- Abrir `aportes_del_propietario`, `cuentas_por_pagar_a_socios`, `salidas_por_clasificar` y `perdidas_no_deducibles` a Libro de compras (`dominio/roles-de-*.ts`).
- Agregar los tres roles a `roles-de-enlace.ts`, `uso-de-roles.ts`, `auxiliares-de-la-apertura.ts`, sugeridos, nomenclatura y plantillas de `docs/plantillas/`.
- El auxiliar de `proveedores` hoy es fijo de CP. Debe depender del destino del documento, y el libro responde `contabilidad.saldos_de_auxiliares` por proveedor.
- Agregar los pagos a `altas-que-se-anulan.ts` y `contrarias-de-lo-recogido.ts`.

## 6. Anular, corregir, notas y mes cerrado
- **Corregir con qué se pagó:** anula el pago y crea otro con `corrige_a_id`. Pide permiso, motivo y auditoría.
- **Anular la factura pagada** y **nota de crédito sobre factura pagada** preguntan «¿Qué pasó con ese dinero?»:
  - «Me lo devolvieron» → crea la devolución;
  - «Todavía no» → queda saldo a favor y el botón «Ya me lo devolvió»;
  - «Nunca se pagó» → anula también el pago.

  El contador dio estas respuestas para la nota; aplicarlas a la anulación es propuesta mía.
- Nota sobre factura no pagada: solo rebaja el saldo; no pregunta. No cambia retenciones ya fijadas.
- Anular una nota que tiene devolución, o que un pago ya descontó: primero se quita ese pago o devolución.
- **Eliminar:** solo si nunca tuvo pago. Con pago, aunque esté anulado, se anula para conservar la historia.
- **Mes contable cerrado:** se usa el mecanismo actual (`lineasSiLlegaTarde`, `cancelar` con `sinVeto`): la partida entra con fecha de hoy o el primer día abierto. El mes *declarado* del libro no impide anotar o corregir un pago, porque no cambia el IVA.
- **Por aclarar:** aviso en cada cierre mensual (nueva entrada en `REGLAS_DE_SALDO`). Para impedir el cierre anual se agrega un faltante en `S/contabilidad/dominio/cierre/faltantes-del-ejercicio.ts`; hoy esa función no mira saldos.

## 7. Módulos que se activan después
- **CP:** lo pagado se queda en el libro. «Pasar a Cuentas por pagar» toma las no pagadas, por lote:
  1. un solo `UPDATE` cambia el destino de la factura **y** sus notas (la FK de notas es NO ACTION y se revisa al final de la sentencia);
  2. `cuentas-por-pagar.recibir_documento`, primero facturas y luego notas;
  3. evento sin partida: el saldo ya está en Proveedores.

  No acepta pagadas ni por aclarar. Como la variable sigue encendida mientras se pasa, la orden lleva una marca de traspaso para que CP no la rechace. Al terminar se apaga la variable. No hay camino de vuelta.
- El saldo inicial de CP rechaza una factura que ya esté en el libro (misma autorización, o proveedor, serie y número).
- **Bancos:** lo anterior se queda en `banco_de_compras_pagadas`; desde ese día se exige el movimiento.
- **Ventas y cobros:** solo cambia el efectivo de los pagos nuevos.
- **Contabilidad:** los eventos se guardan hoy como los demás. Lo anterior al inicio entra por la apertura, con el saldo que responde el libro.

## 8. Consumidores
Inventarios, Activos fijos, Producción y Cultivos leen líneas del libro, no el destino: no encontré filtros que haya que cambiar. Leche, canal y activos siguen entrando por sus cuentas puente. Caja chica y Cuentas por liquidar conviven sin cambio.

## 9. Permisos, auditoría y soporte
| Acción | Permiso |
|---|---|
| Registrar con pago, «Ya se pagó», «Ya me lo devolvió» | `libro-de-compras.documentos.crear` |
| Ver el pago | `libro-de-compras.documentos.ver` |
| Corregir, aclarar, quitar | **nuevo** `libro-de-compras.pagos.corregir` |
| Pasar a CP | **nuevo** `libro-de-compras.pagos.pasar`, con `requiereModulo: 'cuentas-por-pagar'` |
| Reporte | **nuevos** `libro-de-compras.compras-pagadas.ver` y `.exportar` |

- La migración los da a quien tenga `documentos.anular` (corregir y pasar) y `documentos.ver` (reporte), en `core.rol_permisos` **y** `core.usuario_permisos`. `.exportar` no se reparte solo.
- En `permisos-de-soporte.ts` van en `soloEmpresa`.
- Se audita corregir, aclarar, quitar y pasar, en `libro-de-compras.pagos`, con el registro anterior. El cambio de la variable lo audita el core.

## 10. Bandeja de la SAT y Excel
- El único archivo de compras es el de DTE de la SAT: **su formato no cambia** y no hay plantilla propia que ampliar.
- En `VentanaDeCompletarDte.vue` las preguntas se contestan una vez para la tanda y se cambian por fila. Viven en el borrador de `dte_recibidos`.
- Completar sigue siendo todo o nada (hasta 500); confirmar, fila por fila (hasta 100). `exigirCompleto` pide la respuesta solo con el destino propio.
- Por tanda no se ofrece «Banco» si Bancos está activo, ni se responde «no le retuve»: eso va por fila.
- La fila que confirma y supera Q30,000 sale con su aviso, no detiene la tanda.

## 11. Reportes y libro legal
- Libro de compras legal, SAT-2237, SAT-2046, retenciones y conciliación: **sin cambio**; el destino no aparece en ellos.
- Reporte nuevo «Compras ya pagadas»: por mes, usuario y forma; aparte dueño/socio, por aclarar, sin bancarizar y sin pagar. Imprime y exporta. Las facturas son operación: no importan ni exportan.

## 12. Pantallas (390 px)
- **Formulario:** tarjeta «¿Ya se pagó?» después de las líneas, con botones grandes de ancho completo. Cada respuesta abre solo la siguiente. Con un único destino no se muestra el selector.
- **Ficha:** estado (Pagada, Sin pagar, Por aclarar, Le deben) y un botón principal según el estado: «Ya se pagó», «Aclarar con qué se pagó» o «Ya me lo devolvió». «Corregir» va en el menú.
- **Lista:** filtro por situación de pago.
- **Archivos:** `hayDestinosDeCompra` (`C/libro-de-compras/composables/documentos/destinos-de-compra.ts`) mira además `sesion.config(...)`; también `referencia-de-destino.ts`, `SoloConDestinos.vue`, `AvisoSinDestinos.vue`, `usar-catalogos-de-la-bandeja.ts`. `FormularioDeDocumento.vue` está cerca de las 120 líneas: la tarjeta va en componente propio.

## 13. Pasos (un commit cada uno; se unen juntos)
1. **LC-DP-1** Destino, variable, exclusión con CP, ofrecido frente a activo, migración 0051.
2. **LC-DP-2** Registrar con pago o «Todavía no»: fechas, retenciones, bancarización.
3. **LC-DP-3** «Ya se pagó», aclarar, corregir, notas, devolución, anular, eliminar; permisos (0053) y auditoría.
4. **LC-DP-4** Contabilidad: roles (0052), reglas, apertura, auxiliares, cierre mensual y anual, plantillas.
5. **LC-DP-5** Enlace con Bancos.
6. **LC-DP-6** Bandeja por tanda (0052 del libro) y reporte con Excel.
7. **LC-DP-7** Pasar a CP y rechazo en saldo inicial.
8. **LC-DP-8** Pantallas; demo de quesería y carnicería sin CP (`servidor/src/demo/queseria/opcion.prueba.ts` hoy exige CP), guías y recorrido.

Orden: 1 → 2 → 3; luego 4, 5 y 6 pueden ir en paralelo; 7 al final del servidor. Después de la unión: salida automática del dinero guardado (§5.4).

**Si hay que recortar:** para vender solo el libro a una quesería sin Bancos ni Contabilidad bastan 1, 2, 3, 6 y 8. No recomiendo unirlos sin 4 y 5: una cuenta con esos módulos podría encender la variable y quedar sin partida o con el gasto doble. Si se recorta, la variable debe rechazarse con Bancos o Contabilidad activos.

## 14. Choques con otras ramas
**`presupuestos`** (local; se separó el 2026-12-31). No toca `C/libro-de-compras`.
| Archivo | Riesgo |
|---|---|
| `S/contabilidad/migraciones/0049_mll_b4_rol_por_facturar.sql`, `_journal.json`, snapshots | **Seguro.** Recrea el mismo CHECK y su número ya está rebasado (aquí va la 0051). Renumerar al unir; la última en aplicarse debe llevar `mercaderia_recibida_por_facturar` **y** los tres roles nuevos |
| `S/core/contratos/contabilidad.contratos.ts` (`ROLES_DE_CUENTA`) | Alto |
| `S/contabilidad/`: `uso-de-roles.ts`, `auxiliares-de-la-apertura.ts`, `contrarias-de-lo-recogido.ts`, `anulaciones-de-lo-recogido.ts`, `sugeridos/enlaces-por-modulo.ts`, `sugeridos/nomenclatura-de-balance.ts` | Alto |
| `docs/plantillas/*.xlsx` | Alto: binarios, se regeneran |
| `S/libro-de-compras/modulo.ts`, `configuracion.ts` y su prueba | Medio |
| `S/cuentas-por-pagar/modulo.ts`, `composicion/documentos.ts`, `composicion/ordenes-de-documentos.ts` | Medio |
| `S/bancos/modulo.ts`, `docs/PLAN.md` | Bajo |

Revisar también, aunque git no marque conflicto:
- `presupuestos.dinero` lo responde CP; con la variable encendida, lo no pagado del libro no saldría en el flujo de dinero. El libro debe responderlo.
- CP escucha `inventarios.liga_por_deshacer` y `compras.factura_ligada_por_cambiar`. El libro debe hacer lo mismo para facturas ya pagadas.

**Recomendación:** unir primero la que esté lista y que la segunda regenere su migración de Contabilidad.

**VCJ-9** (`worktree-wf_5ff20d0a-ceb-10`) cambia las mismas plantillas de Excel y `S/contabilidad/sugeridos/archivos.ts`. No toca Libro de compras.

## 15. Preguntas
**Contador**
1. ¿Siempre dos partidas, aun el mismo día? (recomiendo sí, §5.1)
2. Con movimiento enlazado, ¿acreditar directo el concepto que cargó? (recomiendo sí, §5.3)
3. ¿Las tres respuestas sobre el dinero sirven también al anular la factura? (recomiendo sí, §6)
4. Cotejar el texto del Decreto 20-2006 antes de citarlo en pantalla; queda abierta también su duda del pago mixto y del pago directo de un socio.

**Representante**
1. ¿Entra «Todavía no»? (sí)
2. ¿Exclusión con CP por empresa y variable apagada de fábrica? (sí)
3. ¿«Por aclarar» impide el cierre anual? (sí)
4. ¿Registrar con el permiso actual y corregir o aclarar con uno propio? (sí)
5. ¿Absorber o cobrar la retención, sin opción marcada? (sí)
6. ¿Se acepta al inicio anotar aparte la salida del dinero guardado? (sí, con el paso automático enseguida)
7. ¿Moneda extranjera pagada otro día se remite a CP? (sí)
8. ¿Solo soporte enciende la variable, como el resto de la configuración? (sí)

**Dueño:** ¿se vende Libro de compras sin Cuentas por pagar?

## 16. Pruebas
**Cifras del contador**
- Contado el mismo día; crédito pagado otro mes; pagada antes de la factura; emitida y pagada antes del inicio; crédito fuera de plazo.
- Leche Q400 (pequeño contribuyente) y Q448 (general); activo Q22,400 pagado por dueño y por socio; factura especial con Q9,500 entregados.
- Retención 680 en sus tres tratos; retención cero sin permiso o sin motivo, rechazada.
- Cheque de Q1,000 ya anotado en «Reparaciones»: gasto una sola vez.
- Efectivo Q33,600; Q18,000 + Q12,000 en el mes; «No sé» suma con aviso neutro.

**Reglas**
- Variable apagada: todo igual que hoy. Dos empresas de una cuenta, una con CP y otra con compras pagadas.
- Encender con deudas en CP y apagar con no pagadas: rechazados. CP no recibe facturas ni saldo inicial con la variable encendida.
- RLS: otra empresa no ve ni enlaza pagos, documentos ni movimientos. Cada permiso por su ruta.
- Dos pagos simultáneos de una factura: entra uno. Dos facturas simultáneas contra un movimiento: no se pasa del monto.
- Movimiento enlazado no se anula ni reclasifica; al soltarlo, sí. Egreso ya asignado en Cultivos no se enlaza.
- Nota con las tres respuestas; «Ya me lo devolvió»; anular la nota con devolución, rechazado; anular factura pagada; eliminar con pago, rechazado.
- Aclarar y corregir en mes abierto y cerrado; cierre mensual avisa; cierre anual impide.
- Apertura rearmada y cuadratura de Proveedores en cero, con facturas de CP y del libro a la vez.
- Pasar a CP con notas: mismo saldo, sin partida; luego apagar, y anular una factura vieja.
- Factura que respalda recibos: no pregunta ni crea deuda.
- Tanda mixta de DTE con una fila que falla; completar todo o nada.
- Libro legal, SAT-2237 y retenciones **idénticos** para la misma factura con destino CP y con destino propio.

**Navegador a 390 px:** leche en efectivo de principio a fin; tanda de la SAT; «Todavía no» y luego «Ya se pagó»; aclarar; canal en la carnicería sin CP.

## 17. Sin verificar
- Que CP, Caja chica y Cuentas por liquidar atiendan sus órdenes de baja estando apagados (§1).
- Que ningún reporte de otro módulo suponga que toda factura sin Caja chica ni Cuentas por liquidar está en CP: la búsqueda no halló casos, pero no es prueba.
- Los choques de §14 salen de comparar listas de archivos; no hice una unión de ensayo.

## LC-DP-9: lo programado en el servidor (2027-01-01)

Migraciones: Libro de compras `0054` (marca del pago que movió el dinero guardado) y Ventas y cobros `0097` (destino
`compra` y entradas de valores) y `0098` (solo se anulan y auditoría permanente). Prueba de cada cifra en
`libro-de-compras-compras-pagadas-guardado*.api.prueba.ts`.

Decisiones al programar:

- El Libro de compras no importa Ventas y cobros: pregunta y ordena por el mediador
  (`core/contratos/libro-de-compras-dinero-guardado.contratos.ts`), dentro de la transacción del pago y con el candado del
  dinero guardado de último (factura, pago y dinero).
- `con_movimiento_guardado` distingue la salida hecha por el sistema de la anotada a mano (`con_dinero_guardado` sin ella).
- Una empresa lleva dinero guardado si tuvo algún movimiento hasta la fecha del pago y esa fecha no es anterior a su
  saldo inicial. Nada sale por lo pagado antes del inicio de la empresa en Arrancar.
- Una devolución entra sin preguntar (salvo que se mande `origenDelEfectivo: "turno"`).
- La nota de crédito bloquea su factura antes de mirar los pagos, y los pagos y las notas de crédito guardan la hora del
  reloj (`clock_timestamp`), no la del inicio de la transacción.
- Soporte, en «calcular» con una retención ajustada, recibe «soporte no opera» y no «falta ajustar retenciones».
- Corregir el pago anotado a mano pide `salidaAManoAnulada: true` solo si Ventas y cobros está activo.
- El reporte y su Excel marcan «Efectivo sin salida ligada».
- El texto «¿No aparece?» vigente es el del código: «¿No aparece? Búsquelo por número, beneficiario o monto. Anótelo solo
  si todavía no está anotado.» y, si se admite, «Si no lo encuentra, elija "No sé todavía".»

Pendientes:

- (Hecho, ver «LC-DP-9: las pantallas») **Pantallas de LC-DP-9, antes de que alguien lo use:** quitar «Falta un paso…» (si no, se anotaría una segunda salida),
  preguntar «¿De dónde salió?» (`origenDelEfectivo`), confirmar la salida a mano (`salidaAManoAnulada`), deshabilitar el
  efectivo sin permiso (`opciones-de-pago` ya responde `dineroGuardado`), la ayuda de «Otra cosa», el concepto y destino
  nuevos en Dinero guardado y «Ir a anotarlo» solo para quien puede anotar sin perder la factura.
- En la vista previa de la bandeja, el aviso de salida con fecha de hoy solo sale al confirmar.
- Corregir un pago toma el candado del dinero guardado antes que el de la bancarización; registrar, al revés. Un choque
  de los dos a la vez es muy improbable y PostgreSQL lo resuelve rechazando uno.
- Sin prueba de API: apagar Ventas y cobros con pagos ligados (hay prueba unitaria) y el aviso de faltante ya ajustado.

## LC-DP-9: salida y entrada automáticas del dinero guardado. Definición contable

**Veredicto: CORRECTO CON AJUSTES.** Se puede programar con las reglas de abajo.

Leí el código y no corrí pruebas. Casi todo es control interno y cuadre de cifras (**práctica** y **opinión** mía). No hallé una ley que ordene cómo anotar esta salida.

D = Debe, H = Haber. Guardado = `valores_por_depositar`. Puente = `salidas_por_clasificar` (1.1.27).

### 1. Partida exacta

La partida del pago **no cambia**. La salida nace sola en la misma transacción, con un destino nuevo, «Compra», ligado al pago.

| Hecho (factura de Q1,120) | Debe | Haber |
|---|---|---|
| Factura | Gasto 1,000, IVA 120 | Proveedores 1,120 |
| Pago (igual que hoy) | Proveedores 1,120 | Puente 1,120 |
| Salida automática (nueva) | Puente 1,120 | Guardado 1,120 |
| **Resultado** | Proveedores 0, Puente 0 | Guardado −1,120, una sola vez |

- **No reutilizar el destino `proveedor`.** Carga `efectivo_para_pagos`, que es de Bancos y Cuentas por pagar, y exige un pago de ese módulo.
- **La salida es lo entregado, no el total de la factura.** Con Q11,200 y Q680 retenidos salen Q10,520. Si no se retuvo, Q11,200. Factura especial de Q11,200: Q9,500.
- **Bancarización:** solo la cuenta el Libro de compras. La salida no suma otra vez.
- **Desde «Dinero guardado» esa salida no se anula.** Texto: «Esta salida pagó una factura: quite el pago en la factura».
- **Quitar el texto «Falta un paso…».** En «Otra cosa», avisar: «Si es el pago de una factura, anótelo en la factura». Una salida a mano además de la automática baja Q1,120 de más, deja el Puente deudor y el conteo mostraría un sobrante falso.

### 2. De dónde sale

- **El dinero guardado es uno solo por empresa** [código]. No hay varios y no se pregunta cuál.
- **Las cajas con turno son aparte.** LC-DP-9 no las toca.

| Empresa | Qué hace el pago en efectivo |
|---|---|
| Con dinero guardado (algún movimiento suyo hasta la fecha del pago) | Salida automática |
| Ventas y cobros activo, pero nunca guardó dinero | Sin salida. H `efectivo_de_compras_pagadas` (1.1.01) |
| Solo cajas con turno | Sin salida. H 1.1.01. Aviso: «Si salió de la caja de un turno, anótelo también en ese turno» |
| Guardado **y** cajas con turno | Pregunta «¿De dónde salió?»: del dinero guardado / de la caja de un turno. La segunda va como la fila anterior |
| Se sacó efectivo del banco para pagar | Elegir «Banco» y ese retiro |

**Defecto de hoy que debe corregirse aquí:** `conDineroGuardado` mira si el módulo está activo en la **cuenta**. En una oficina contable, un cliente que no vende heredaría el módulo de otro. Con la salida automática, todas sus compras en efectivo se rechazarían por falta de saldo.

### 3. Saldo y fechas

La fecha del pago es siempre la **real**: rige Proveedores y bancarización. La de la salida puede ser otra.

| Caso | Regla |
|---|---|
| Día real sin conteo posterior, mes abierto y alcanza | Salida con la fecha real. El mismo día del conteo se acepta |
| Día anterior al último conteo, o mes cerrado | **El pago conserva su fecha y la salida va con fecha de hoy**, con el día real en el motivo y un aviso. No se rechaza |
| El mes de hoy está cerrado | Se rechaza |
| No alcanza en la fecha de la salida, o deja negativo un día posterior | **Se rechaza todo.** No se guardan factura, pago ni salida, y no se dice cuánto hay |
| No alcanzaba ese día, pero hoy sí | También se rechaza; no se pasa a hoy en silencio. Casi siempre falta anotar una venta o lo puso el dueño |
| Fecha anterior al conteo que fijó el saldo inicial | Sin salida: ese dinero ya no estaba al contar. H 1.1.01, y el contador lo pasa contra la puente de apertura |
| Pago anterior al inicio de la contabilidad | Sin salida, como el aviso ya aprobado. Si ese dinero seguía anotado como guardado, lo ajusta el contador |

**Texto al no alcanzar:** «No hay tanto efectivo guardado en esa fecha. No se guardó nada. Si falta anotar una venta o un cobro, anótelo primero. Si lo pagó el dueño, elija "El dueño, con su dinero". Si no está seguro, elija "No sé todavía".»

**Si el dueño completó Q120 de Q1,120:** contar, ajustar Q120 como «dinero del dueño» y después pagar.

**Día ya contado:**
- Se esperaban 10,000 y se contaron 6,640 el día 12, sin ajustar. El día 15 se anota una compra de 3,360 pagada el 11.
- Pago el 11: D Proveedores / H Puente 3,360. Salida el 15: D Puente / H Guardado 3,360. El siguiente conteo da diferencia 0.
- Del 11 al 14 el Puente queda acreedor por 3,360. Si el mes cierra en medio, pide motivo y se explica solo.

**Si ese faltante ya se ajustó:** el guardado bajaría a 3,280 habiendo 6,640. Avisar sin bloquear, con el texto que ya existe: «Si ese faltante era este pago, pida que anulen el ajuste y cuenten de nuevo».

**Bandeja de la SAT:** la vista previa suma lo que toman las filas anteriores. Con 2,000 guardados, dos facturas de 1,120 no pasan las dos.

### 4. Corregir, quitar, aclarar, devolver y anular

**Fecha de la reversa de una salida:** la original, si no hay conteo desde ese día (inclusive) y el mes está abierto. Si no, hoy. Es el criterio de «Corregir el pago» de Planilla.

| Acción | Qué pasa con Q1,120 |
|---|---|
| **Quitar** | Pago: D Puente / H Proveedores. Salida: D Guardado / H Puente. Vuelve la deuda |
| **Corregir** efectivo a banco, dueño o «No sé» | Las dos reversas y el pago nuevo, sin salida |
| **Corregir** otra forma a efectivo | Reversa del pago y salida nueva |
| **Corregir** solo la fecha | Reversa y salida nueva. El saldo se mide **sin contar la anterior** |
| **Aclarar** a efectivo | D Por aclarar / H Puente, con la fecha del pago. Salida: D Puente / H Guardado, con las fechas del punto 3. Si no alcanza, sigue «Falta aclarar» |
| **Aclarar** «Mi contador ya hizo la partida» | Sin salida. Avisar: «Si salió del dinero guardado, anote la salida aparte» |
| **Devolución en efectivo** | D Puente / H Proveedores. **Entrada automática:** D Guardado / H Puente. La salida original no se toca |
| **Quitar o corregir una devolución** | Se reversa la entrada. Se rechaza si ese dinero ya salió |
| **Nota de crédito parcial** de Q336, devuelta | Entran Q336. Neto: guardado −784 |

**Devolución, además:**
- Entra aunque la factura se haya pagado por banco.
- Lleva la fecha real; si ese día ya se contó o el mes cerró, la entrada es de hoy.
- Si hay un **sobrante** ajustado en fecha posterior a la devolución, se rechaza: «Ese dinero ya se anotó como sobrante. Anule antes ese ajuste». Si no, sería ingreso dos veces. Es la regla que ya tienen ventas y cobros.

**Reversa de una salida con un sobrante ya ajustado:** solo avisa.

**Anular la factura:**

| ¿Qué pasó con el dinero? | Dinero guardado |
|---|---|
| Me lo devolvieron | Entrada por lo entregado. Con Q680 sin retener entran Q11,200 |
| Todavía no | Nada. Proveedores queda deudor. «Ya me lo devolvió» crea la entrada |
| Nunca se pagó | Se reversa la salida |

### 5. Pagos ya anotados a mano

- **No convertir ni crear salidas en la migración.** Si la persona ya la anotó, saldría dos veces. La variable nace apagada y aún no hay clientes.
- Un pago viejo es el que tiene `con_dinero_guardado` y ninguna salida ligada. Conserva el recordatorio actual al quitarlo.
- **Para pasarlo a automático:** anular la salida a mano y usar «Corregir el pago». Efecto neto: 0.
- Al corregir uno viejo, confirmar antes: «¿Ya anuló la salida que anotó a mano?». Sin eso bajarían Q2,240.
- El reporte «Compras ya pagadas» marca «Efectivo sin salida ligada».
- El mensaje de cierre del Puente se ajusta. Saldo **deudor**: salió como «Otra cosa» y falta clasificar. Saldo **acreedor**: pago sin su salida, o salida anotada otro día.

### 6. Módulos apagados

| Situación | Resultado |
|---|---|
| Sin Contabilidad | Igual en todo lo operativo, sin partidas. No hay mes cerrado; los conteos sí rigen |
| Ventas y cobros apagado, pago o devolución nuevos | Sin salida ni entrada. Va a 1.1.01. Al encenderlo de nuevo, contar y que el contador revise antes de ajustar un sobrante |
| Ventas y cobros apagado, quitar, corregir o «Nunca se pagó» de un pago **con** salida ligada | Se rechaza: «Este pago salió del dinero guardado de las ventas, que hoy no está disponible. Actívelo para cambiarlo». Si no, la factura y el efectivo dirían cosas distintas |
| Variable de compras ya pagadas apagada | Lo viejo se sigue corrigiendo y devolviendo |

### 7. Permisos

**¿Guardar un pago con un movimiento del banco debe exigir `bancos.movimientos.ver`? Sí.**
- Hoy la lista está cerrada, pero enviar el identificador a mano sí funciona. Ese enlace descarga la cuenta que cargó el banco, y los rechazos dejan averiguar si el movimiento existe y cuánto le queda.
- Exigirlo en el **servidor**, antes de leer el movimiento, al registrar, «Ya se pagó», aclarar, corregir, devolver y elegirlo en la bandeja.
- **No** exigirlo al quitar, al corregir sin cambiar de movimiento, ni al confirmar una fila donde ya lo eligió alguien con permiso.
- Quien no lo tiene usa «No sé todavía».

**Efectivo del dinero guardado:** recomiendo exigir `cuentas-por-cobrar.salidas-de-valores.crear` para pagar, aclarar o corregir a efectivo, y para la devolución. Así lo hacen Planilla y Cuentas por pagar. Sin él, quien registra compras podría tantear cuánto hay probando montos. Quitar y anular no piden otro permiso.

### 8. Para `arquitecto-de-datos`

- **Ventas y cobros:** destino `compra` y `pago_de_compra_id`, con llave compuesta al pago y único mientras la salida esté vigente. `usaTablasDe` ya incluye Libro de compras.
- **Entradas:** tabla propia ligada a la devolución, con anulación. Debe sumar en el saldo, el conteo, el reporte y su Excel. No usar un monto negativo en salidas.
- **Contratos:** órdenes para sacar, devolver una salida, entrar y anular una entrada; y una pregunta para saber si la empresa lleva dinero guardado a una fecha. Eventos de entrada registrada y anulada.
- **Contabilidad:** `compra` → `salidas_por_clasificar`, y la regla de la entrada. Sin roles nuevos.
- Revisar el orden de candados: factura y pago primero, dinero guardado de último.

### 9. Pruebas mínimas

1. Guardado 10,000, compra 1,120: quedan 8,880, con Puente y Proveedores en 0.
2. Guardado 1,000, compra 1,120: no queda nada guardado, tampoco la factura.
3. Dos compras de 600 a la vez con 1,000: entra una.
4. Conteo el 12, compra del 11 anotada el 15: pago el 11 y salida el 15.
5. Lo mismo con fecha 12: salida el 12.
6. Enero cerrado, compra de enero anotada el 05-02: la partida del pago va al 01-02 y la salida al 05-02. Puente en 0 al cerrar febrero.
7. Quitar sin conteo: reversa en la fecha original. Con conteo: hoy.
8. Anular con Q680 absorbidos y devueltos: entran 11,200 y todo queda en 0.
9. Quitar una devolución ya gastada: se rechaza.
10. Dos empresas de una cuenta, una sin dinero guardado: su compra en efectivo pasa sin salida.
11. Movimiento bancario enviado a mano sin permiso: rechazo igual exista o no.

### 10. Preguntas para `representante-del-usuario`

1. ¿Pagar con el dinero guardado exige además el permiso de dar salidas? **Recomiendo sí.** Cambia su decisión de que registrar usa solo el permiso actual.
2. Si el día ya se contó, ¿la salida va sola con fecha de hoy y un aviso? **Recomiendo sí**, en vez de rechazar como en Cuentas por pagar: la factura debe entrar al libro.
3. Con cajas de turno y dinero guardado a la vez, ¿se pregunta de dónde salió? **Recomiendo sí**, solo en ese caso.

Nada de esto hay que escalarlo al dueño.

### 11. Fuentes

| Tema | Fuente | Certeza |
|---|---|---|
| Partida doble y principios de contabilidad | Código de Comercio, art. 368: [texto en ICNL](https://www.icnl.org/wp-content/uploads/codcomercio.pdf) | Media: lo vi en el resultado de la búsqueda, no abrí el documento |
| Los errores se corrigen con otra anotación, sin borrar | Código de Comercio, art. 373: [WIPO](https://www.wipo.int/wipolex/en/legislation/details/2018) | **Sin cotejar.** No citarlo en pantalla |
| Bancarización | Decreto 20-2006, art. 20 | Sigue sin cotejar. LC-DP-9 no la cambia |
| Reglas de conteo, saldo y fechas | `docs/modulos/diseno-dinero-guardado-salidas-y-conteo.md`, §24, §30 y CORREGIR-PAGO | Criterio vigente del proyecto |

**Código base** (raíz `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`):
- `contabilidad/dominio/hechos/reglas/dinero-guardado.ts` y `libro-de-compras-pagos.ts`
- `contabilidad/aplicacion/casos-uso/cierre/hallazgos-de-cuentas-especiales.ts`
- `cuentas-por-cobrar/aplicacion/apoyo/salidas-de-valores/revisar-la-salida.ts` y `anular-la-salida.ts`
- `cuentas-por-cobrar/dominio/conteos/papeles-atrasados.ts`
- `libro-de-compras/aplicacion/casos-uso/pagos/anotador-de-pagos.ts`, `quitador-de-pagos.ts` y `movimiento-del-pago.ts`
- `libro-de-compras/composicion/pagos.ts` (donde se mira el módulo por cuenta)

## LC-DP-9: decisión del representante del dueño (2027-01-01)

Leí código y documentos; no corrí pruebas. Acepto el dictamen del contador con las precisiones de abajo. **Todo queda decidido; nada se escala.**

### 1. Decisiones

| Tema | Decisión | Por qué |
|---|---|---|
| **Qué se pregunta** | Nada nuevo en el caso normal: «Efectivo de la empresa» y el día. La salida nace sola, por lo entregado | El dueño no quiere doble digitación |
| **De dónde sale** | El dinero guardado es uno por empresa y no se pregunta cuál. Solo si la empresa lleva dinero guardado **y** tiene cajas con turno: «¿De dónde salió?», sin nada marcado. En la tanda de la SAT se contesta una vez | Se pregunta solo donde hay duda real |
| **Empresa sin dinero guardado** | Paga en efectivo sin salida y sin rechazo. Se mira por **empresa**, no por cuenta. Corregir ese defecto es obligatorio en este paso | Una oficina contable lleva clientes distintos en una cuenta |
| **No alcanza** | Se rechaza todo y no se dice cuánto hay. Lo escrito queda en pantalla. En la bandeja falla esa fila y las demás siguen | Dinero guardado §30: sin saldo no se paga |
| **Día ya contado o mes cerrado** | No se rechaza. El pago guarda su día real; la salida va sola con fecha de hoy, con el día real en el motivo, y se avisa. El mismo día del conteo usa su fecha. Si el mes de hoy está cerrado, se rechaza | §24: los papeles atrasados entran con aviso. No cambia lo ya contado |
| **Faltante ya ajustado** | Avisa, no bloquea | §30, regla 5 |
| **Devolución en efectivo** | Entra sola, con las reglas del contador. Se rechaza si ese dinero ya se ajustó como sobrante | Evita anotarlo dos veces como ingreso |
| **Pagos viejos anotados a mano** | No se convierten. Al corregir uno se pregunta por la salida a mano | No cambia registros ya hechos |
| **Variable nueva** | Ninguna. Ya se configura con «Compras ya pagadas» y con llevar o no dinero guardado. Que el efectivo baje es fijo | Es control de dinero, no preferencia |

**Queda un hueco: la caja de un turno.** Ese pago todavía se anota dos veces (factura y turno). Se acepta por ahora, con aviso.
- Paso nuevo **LC-DP-10**: que el pago baje solo de la caja del turno.
- Va después de la demo y antes del primer cliente que compre con esa caja. Antes, el contador define la partida y el tipo de movimiento.

### 2. Quién puede

Sin permisos nuevos y sin segunda persona: el dinero ya salió. El servidor lo valida siempre.

| Acción | Permisos |
|---|---|
| Registrar o «Ya se pagó» con dinero guardado | `libro-de-compras.documentos.crear` **y** `cuentas-por-cobrar.salidas-de-valores.crear` |
| «Ya me lo devolvió», si entra al dinero guardado | Los mismos dos |
| Aclarar o corregir a efectivo del dinero guardado | `libro-de-compras.pagos.corregir` **y** `cuentas-por-cobrar.salidas-de-valores.crear` |
| Confirmar en la bandeja una fila que saca dinero guardado | Además, `salidas-de-valores.crear` de quien **confirma** |
| Quitar el pago o anular la factura | Los de hoy |
| Elegir un movimiento del banco | Además `bancos.movimientos.ver`, antes de leer el movimiento. Excepciones: las del contador |

- Cambia mi respuesta anterior (registrar solo con el permiso actual), no una decisión del dueño. Ya se exige así en Planilla y Cuentas por pagar.
- Sin el permiso, el efectivo del dinero guardado sale deshabilitado con su motivo. La persona usa «No sé todavía» y lo aclara quien sí puede.
- La caja de turno y la empresa sin dinero guardado no piden el segundo permiso.

### 3. Palabras en pantalla

Los montos y fechas son ejemplos. En una sociedad, «El dueño, con su dinero» se cambia por «Un socio, con su dinero».

| Momento | Texto |
|---|---|
| Ayuda de efectivo | «Baja solo del dinero guardado. No anote otra salida.» |
| Pregunta | «¿De dónde salió?»: «Del dinero guardado» / «De la caja de un turno» |
| Caja de turno | «Anótelo también en ese turno.» |
| Guardado | «Listo. Q400.00 bajaron del dinero guardado.» |
| Día contado | «El dinero de ese día ya se contó. La factura queda pagada el 11 de enero y la salida, con fecha de hoy.» |
| Mes cerrado | «Ese mes ya está cerrado. La factura queda pagada el 11 de enero y la salida, con fecha de hoy.» |
| Faltante ajustado | «Si ese faltante era este pago, pida que anulen el ajuste y cuenten de nuevo.» |
| No alcanza, al registrar | «No hay tanto efectivo guardado en esa fecha. No se guardó nada. Si falta anotar una venta o un cobro, anótelo primero. Si lo pagó el dueño, elija "El dueño, con su dinero". Si no está seguro, elija "No sé todavía".» |
| No alcanza, al aclarar o corregir | «No hay tanto efectivo guardado en esa fecha. La factura sigue como estaba. Si falta anotar una venta o un cobro, anótelo primero.» |
| Sin permiso, al pagar | «No tiene permiso para sacar dinero guardado. Elija "No sé todavía" y lo aclara quien sí puede.» |
| Sin permiso, al devolver | «Pida que lo anote quien lleva el dinero guardado.» |
| Devolución | «Entra solo al dinero guardado.» |
| Devolución ya ajustada | «Ese dinero ya se anotó como sobrante. Anule antes ese ajuste.» |
| Quitar el pago | «Q400.00 vuelven al dinero guardado.» |
| Anular la salida en Dinero guardado | «Esta salida pagó una factura: quite el pago en la factura.» |
| «Otra cosa» en Dinero guardado | «Si es el pago de una factura, anótelo en la factura.» |
| Corregir un pago viejo | «¿Ya anuló la salida que anotó a mano?»: «Sí, ya la anulé» / «Todavía no» (cierra sin guardar) |

Se quita «Falta un paso…» (`pasoDelDineroGuardado`).

### 4. Texto «¿No aparece?…»

- **El texto consultado ya no es el que está en el código.** Hoy dice: «¿No aparece? Búsquelo por número, beneficiario o monto. Anótelo solo si todavía no está anotado.» Cuando se admite, sigue: «Si no lo encuentra, elija "No sé todavía".»
- **Confirmo el del código.** Es mejor: primero manda a buscar y evita anotar dos veces el mismo cheque. Tampoco nombra otro módulo. Hay que actualizar `LC-DP.md`, que conserva el anterior.
- **«Ir a anotarlo» se queda**, con dos ajustes:
  - Mostrarlo solo a quien puede anotar movimientos. Hoy basta con poder verlos.
  - Comprobar que no se pierda la factura a medio llenar. Si se pierde, abrirlo en otra pestaña.

### 5. Quesería de ejemplo y la demo

**Antes de la demo del 4 de enero se queda como está, con Cuentas por pagar.** Ese punto sale del lote `lc-dp-9.js`.
- Solo se carga con `--queseria`, así que cambiarla no mejora la demo de las tres empresas.
- Comparte cuenta y módulos con la carnicería. Quitar Cuentas por pagar afectaría a las dos, su hoja y sus pruebas.

**Después de la demo, en un cambio aparte:**
- Solo la **quesería** enciende «Compras ya pagadas», que es por empresa. Paga la leche y los insumos con el efectivo de sus ventas.
- La **carnicería** sigue con Cuentas por pagar. Así el ejemplo enseña las dos formas de trabajar.
- El módulo se queda en la cuenta. «Sin Cuentas por pagar» se comprueba con una prueba de API propia, no con el ejemplo.

**LC-DP-9 y la demo:** el paso toca Dinero guardado, que es compartido.
- La demo se enseña con una versión publicada y ya ensayada con fecha 4 de enero.
- LC-DP-9 se publica antes solo si pasan la suite y ese ensayo completo. Si no, espera. Ninguna empresa de la demo enciende la variable.

### 6. Texto para el diseño

> **Respuesta del representante del usuario (2027-01-01): LC-DP-9, el efectivo baja solo del dinero guardado.** _El dueño puede revisarla y cambiarla._
> 1. Pagar una compra en efectivo crea sola la salida, por lo entregado. La devolución en efectivo crea sola la entrada. Manda el dictamen del contador de esta fecha.
> 2. «¿De dónde salió?» se pregunta solo si la empresa lleva dinero guardado y además cajas con turno. Llevar dinero guardado se mira por empresa.
> 3. Si no alcanza, se rechaza todo sin decir cuánto hay. En la bandeja, solo esa fila.
> 4. Con el día ya contado o el mes cerrado, el pago conserva su día y la salida va con fecha de hoy, con aviso. Si el mes de hoy está cerrado, se rechaza.
> 5. Usar el dinero guardado exige además `cuentas-por-cobrar.salidas-de-valores.crear`; en la bandeja, a quien confirma. Elegir un movimiento del banco exige `bancos.movimientos.ver`. Sin permisos nuevos ni segunda persona.
> 6. No hay variable nueva. Los pagos anotados a mano no se convierten.
> 7. Se confirma el texto actual «¿No aparece? Búsquelo por número, beneficiario o monto…». «Ir a anotarlo» se muestra a quien puede anotar y no debe perder la factura.
> 8. La quesería de ejemplo no cambia antes de la demo del 4 de enero. Después, solo ella enciende «Compras ya pagadas»; la carnicería sigue con Cuentas por pagar.
> 9. LC-DP-9 se publica antes de la demo solo con la suite y el ensayo del 4 de enero en verde.
> 10. Paso nuevo LC-DP-10: que el pago baje solo de la caja del turno. Después de la demo, con partida definida por el contador, y antes del primer cliente que compre con esa caja.
> 11. Las palabras de pantalla son las del punto 3 de esta respuesta.

## Puntos bajos de las revisiones finales (2027-01-01)

### LC-DP-A

- Alcance: revisé leyendo el código y las pruebas. No corrí nada, así que los resultados de las pruebas siguen por confirmar.
- RESUELTOS los dos hallazgos, que son el mismo defecto: la apertura duplicaba la deuda de la factura anterior al inicio. Se corrigió en su causa, en servidor/src/modulos/libro-de-compras/infraestructura/persistencia/compras-con-saldo.sql.ts. La factura y sus notas cuentan desde la mayor entre su emisión y el inicio de la empresa. El pago de una factura anterior al inicio, hecho también antes, cuenta desde el inicio. `ResponderSaldosDeComprasPagadas` pasa la fecha de inicio vigente. Es la misma regla de `fechaDeEfectoDeLaCompra` y de `pagadaAntesDelInicio`.
- Cifras rehechas, inicio 01-07. Pendiente del 28-06: la compra deja H Proveedores 1,120 y la apertura 0; total 1,120 (antes 2,240). Pagada el 28-06: H 1,120 y D 1,120 contra Apertura por regularizar; apertura 0; total 0. Con nota de 112: H 1,120 y D 112; total 1,008. Emitida el 02-07 y pagada el 30-06: la apertura pone D Proveedores 1,120 / H Puente 1,120 y la factura H 1,120; total 0. Suma: Proveedores acreedor por 2,128 y puente acreedora por 1,120, lo que espera la prueba.
- La prueba nueva (servidor/src/pruebas-api/libro-de-compras-compras-pagadas-apertura.api.prueba.ts) cierra la carga y arma la apertura. Sin el arreglo fallaría: la apertura sumaría 1,120 + 1,008 y Proveedores quedaría en 4,256. Si solo se hubiera corregido la factura y no el pago, también fallaría, porque la pagada dejaría 1,120 deudores de más.
- APROBADO quitar un pago que la apertura ya recogió. La apertura traía la factura y su pago con neto 0. Al quitarlo: D Apertura por regularizar 1,120 / H Proveedores 1,120, con fecha del inicio. El libro informa 1,120 y cuadra. Es correcto que vaya a la transitoria: solo el contador sabe qué cuenta bajó en su apertura. Si se vuelve a armar, el libro ya informa 1,120 y, por ser baja retroactiva, no se repite la contraria. En LC-DP.md se puede quitar «Revisa el contador». En la carga (caso 15), quitar el pago cancela su partida y vuelve la deuda de 1,120 una sola vez.
- APROBADO anular con «Nunca se pagó» una factura recogida: la baja del pago deja H Proveedores 1,120 y la de la factura D Proveedores 1,120; efecto neto 0. Coincide con el libro.
- APROBADA la factura anulada después de un corte. Factura del 10-08 por 1,120 sin pagar, anulada hoy: al 31-08 el libro todavía informa 1,120 y a hoy 0. Si la partida se reversó hoy, el Mayor da lo mismo en ambos cortes. Si se canceló en su fecha por error de captura, la diferencia de agosto la explica la cuadratura. La prueba cubre las dos causas.
- ACEPTABLE, caso anotado 1 (cheque de septiembre, pago de octubre). Octubre: D Proveedores 1,120 / H Por aclarar 1,120. Aclaración con fecha del cheque: D Por aclarar 1,120 / H el concepto 1,120. Al 30-09 la cuenta por aclarar queda deudora por 1,120 y en octubre llega a 0. Refleja un anticipo: el dinero ya había salido y el gasto del cheque no queda duplicado en septiembre. Proveedores cuadra porque el libro conserva la fecha de octubre. Si el corte es el 31-12, el contador debe presentarlo como anticipo a proveedores y no como pasivo negativo. Conviene decirlo en la guía.
- (Los dos casos anotados están en `docs/guias/compras-ya-pagadas.md`)
- ACEPTABLE como pendiente, caso anotado 2 (cheque anterior al inicio anotado en Bancos después de armar la apertura). Bancos lo asienta en el inicio: D Reparaciones 1,120 / H Banco 1,120. La factura: D Gasto 1,000, D IVA 120 / H Proveedores 1,120. El pago o la aclaración abona Apertura por regularizar 1,120. Proveedores cuadra, pero el gasto queda en 2,120 y la transitoria acreedora por 1,120. No pasa inadvertido, porque esa cuenta con saldo pide motivo al cerrar. Ajuste del contador: D Apertura por regularizar 1,120 / H Reparaciones 1,120. Debe quedar escrito en LC-DP.md y en la guía con esas cifras. Mejora futura: abonar el concepto cuando el movimiento sí tiene partida.
- LC-DP.md, «Pendientes»: el último punto todavía dice que falta la prueba de apertura y cuadratura de Proveedores con el libro. Ya existe para facturas de la carga. Falta la mezcla con facturas de Cuentas por pagar, moneda extranjera y la devolución por banco. Los dos casos anotados de esta ronda tampoco figuran ahí.
- Sin prueba de API: volver a armar la apertura después de quitar un pago, y una devolución anterior al inicio sobre una factura también anterior. Por lectura, ambas salen bien.
- Los dos hallazgos de la ronda son el mismo caso y quedaron resueltos en su causa (leído en el código, sin correr pruebas). `comprasConSaldo` recibe ahora el corte y la fecha de inicio de la empresa. La factura y sus notas cuentan desde la mayor entre su emisión y el inicio. El pago de una factura anterior, hecho también antes, cuenta desde el inicio, igual que `pagadaAntesDelInicio`. La factura emitida después y pagada antes sigue informando el anticipo. Sin fecha de inicio nada cambia. `libro-de-compras-compras-pagadas-apertura.api.prueba.ts` arma la apertura con inicio de la empresa igual al contable y cubre la pendiente, la pagada, la que tiene nota, la anticipada y quitar el pago. Sin el arreglo, la pendiente y la de la nota saldrían dobles en Proveedores y fallarían también la puente y la cuadratura.
- (Corregido en LC-DP-9) Candado que falta, muy improbable y recuperable: anular o eliminar una nota de crédito no bloquea su factura. `exigirQueLaBajaRespeteElTope` sale antes si no es nota de débito, y `PagosDelDocumento.antesDeAnular` y `antesDeEliminar` solo consultan `dependeUnPagoDeLaNota`. Si en ese instante otra persona paga la factura, el pago descuenta la nota que se está anulando: la factura queda debiendo el monto de la nota y no admite otro pago. Se arregla quitando el pago y anotándolo de nuevo. Bastaría con bloquear la factura afectada antes de preguntar. Archivo: servidor/src/modulos/libro-de-compras/aplicacion/casos-uso/pagos/pagos-del-documento.ts
- (Corregido en LC-DP-9) `dependeUnPagoDeLaNota` compara `p.creado_en > n.creado_en`, y las dos columnas guardan la hora en que empezó su transacción. Un pago que empezó antes que la nota pero esperó el candado y sí la descontó se toma como anterior, y la nota se podría anular. Mismo efecto y misma salida que el punto anterior. Archivo: servidor/src/modulos/libro-de-compras/infraestructura/persistencia/repositorio-de-pagos.drizzle.ts
- Casos sin prueba propia con la apertura armada desde la carga; al leerlos concuerdan con las partidas: un «No sé todavía» anterior al inicio que se aclara con un movimiento posterior, y una devolución anterior al inicio.
- En `docs/modulos/planes-2026-12-28/restos/LC-DP.md`, la lista de pendientes todavía dice que falta la prueba de «apertura y cuadratura de Proveedores con el libro», que esta ronda ya agregó.
- Pendiente: Saldo equivocado que encontré aparte de los cinco y no corregí: una factura emitida y pagada antes del inicio de la empresa, registrada con la contabilidad ya iniciada desde la carga, deja la partida de compra sin la del pago. En la prueba, Proveedores quedó en -2,240.00 en el Mayor y -1,120.00 en el auxiliar. La cuadratura lo muestra. Decide el contador.
- Pendiente: Al quitar un pago que la apertura traía (o de un mes cerrado), la contraria lleva la fecha de hoy y el auxiliar olvida el pago en todos los cortes: las cuadraturas de los cortes anteriores muestran esa diferencia.
- Pendiente: El contador debe revisar la contraria del pago recogido por la apertura.
- Pendiente: La bandeja no pregunta qué pasó con el dinero de una nota de crédito sobre una factura pagada; la vista previa lo avisa y esa nota se registra en el formulario.
- Pendiente: Los pendientes quedaron actualizados en docs/modulos/planes-2026-12-28/restos/LC-DP.md.
- Pendiente: Revisa el contador: la baja de un pago lleva la fecha del pago y no la de hoy, incluida la contraria de lo que recogió la apertura (queda con la fecha del inicio).
- Pendiente: La reversión de la retención absorbida se deshace con la fecha de hoy: si entre la anulación de la factura y quitar el pago se cerró un mes, ese corte muestra la diferencia.
- Pendiente: Si el mes del inicio ya cerró, la contraria de un pago recogido por la apertura cae en un mes posterior y las conciliatorias no la explican (leído en el código, sin prueba).
- Pendiente: Por revisar, visto en el código y sin probar: una factura emitida antes del inicio y sin pagar, con la contabilidad iniciada desde la carga, podría contarse dos veces en Proveedores (la partida de la compra fechada en el inicio y el saldo que el libro informa a la apertura). No era parte de estos hallazgos.
- Pendiente: Las pruebas de la suite completa quedan para el coordinador al integrar; no borré las bases t_lcdp.
- Pendiente: Las aperturas que ya se hubieran armado con la duplicación no se corrigen solas: habría que volver a armarlas. No lo comprobé con datos existentes.
- Pendiente: El caso de volver a armar la apertura después de quitar un pago no tiene prueba propia; usa la misma consulta corregida.

### LC-DP-B

- Los tres hallazgos medios quedaron corregidos en su causa (commit 2a74f924c). Lo comprobé leyendo el código; no corrí pruebas. (1) La ruta acepta cualquiera de los tres permisos y la pantalla distingue «no se pudo traer», con Reintentar, de «falta el tipo de persona»; lo prueban libro-de-compras-compras-pagadas-permisos.api.prueba.ts, usar-opciones-de-pago.prueba.ts y opciones-del-pago.prueba.ts. (2) Los movimientos salen solo con `bancos.movimientos.ver` y se avisa con `sinAccesoAlBanco`; lo prueba «sin el permiso de ver Bancos no salen, y se dice». (3) La búsqueda va al servidor por número, beneficiario o monto y avisa cuando la lista está cortada; lo prueba «avisa cuando la lista está cortada y encuentra los antiguos al buscar». Por lo que comprueban, esas pruebas fallarían sin el arreglo.
- cliente/src/modulos/libro-de-compras/composables/pagos/usar-opciones-de-pago.ts: `buscar` pide al servidor en cada tecla, sin espera. Cada petición vuelve a leer los datos fiscales y a sumar lo aplicado por movimiento. Una respuesta atrasada no pisa a la nueva, así que solo es carga de más; conviene esperar unos 250 ms.
- cliente/src/modulos/libro-de-compras/componentes/pagos/MovimientoDelBanco.vue: si falla una búsqueda (un corte breve de red), se quita el selector completo y «Reintentar» pide la lista sin lo que se había escrito. El movimiento elegido no se pierde, pero si no está entre los 100 más recientes se lee «El movimiento que ya tiene» en vez de su detalle.
- cliente/src/modulos/libro-de-compras/componentes/pagos/MovimientoDelBanco.vue: en un pago nuevo sin nada elegido la lista incluye la opción «Elija el movimiento», así que se ve bien. El texto «El movimiento que ya tiene» solo sale al corregir un pago cuyo movimiento ya está agotado, y no dice cuál es (fecha, número o monto).
- En el celular, las opciones del movimiento (fecha, tipo, número, monto, beneficiario y cuenta) van en una sola línea que `CampoSelector` recorta. El beneficiario y la cuenta quedan al final y pueden no verse; la búsqueda por beneficiario lo compensa.
- No hay prueba de componente que fije el texto que ve quien no tiene acceso a Bancos («Elija No sé todavía» al pagar, «Pida que lo anote…» al aclarar o devolver). Solo se prueba la respuesta del servidor.
- cliente/src/modulos/libro-de-compras/composables/pagos/usar-pagos-de-la-ficha.ts: al abrir la ficha de una factura con pagos se piden las opciones aunque no haya ventana abierta. Para quien solo tiene `documentos.ver` eso es un 403 inútil en cada ficha, sin efecto visible.
- Pendiente: Demo de quesería y carnicería sin Cuentas por pagar, guías y recorrido (resto de LC-DP-8)
- Pendiente: Sin probar en navegador: pago por banco con Bancos, socio, retenciones no practicadas, nota de crédito sobre factura pagada, saldos iniciales, Dinero guardado, modo claro y confirmar las filas completadas de la bandeja
- Pendiente: Revisa el representante: el texto cambiado «¿No aparece? Anote primero el cheque o la transferencia y vuelva…»
- (Corregido en LC-DP-9 en «calcular»; registrar ya lo decía) Pendiente: Si soporte intenta registrar una factura, el aviso del 403 habla de «ajustar retenciones» en vez de decir que soporte no opera (comportamiento anterior)
- Pendiente: La lista de documentos no filtra por situación del pago; ese filtro está en el reporte
- Pendiente: La bandeja no pregunta qué pasó con el dinero de una nota de crédito sobre una factura pagada; esa nota se registra en el formulario (pendiente ya anotado de LC-DP-A)
- Pendiente: El coordinador debe correr la suite completa al integrar y borrar las bases t_lcdpb
- Pendiente: No se probó en el navegador: el aviso de sin acceso al banco, el aviso de fallo con «Reintentar» y la búsqueda en el selector solo están cubiertos por pruebas de servidor y de lógica.
- (Corregido en LC-DP-9) Pendiente: Guardar un pago con un `movimientoBancarioId` enviado a mano no exige `bancos.movimientos.ver`; el hallazgo solo pedía cerrar la lista. Hay que conocer el UUID del movimiento. Falta decidir si también se exige al guardar.
- Pendiente: Al corregir un pago por banco, su propio movimiento no sale en la lista cuando ya está aplicado por completo. El selector muestra «El movimiento que ya tiene» y lo conserva, pero no sus datos. Ya no salía antes de este cambio.

## LC-DP-9 y sus pantallas: puntos bajos de las revisiones finales (2027-01-01)

### LC-DP-9, servidor

- Estado del hallazgo: RESUELTO en su causa. Todo esto es lectura del código, sin correr pruebas. `fechaPropiaDelPago` (`servidor/src/modulos/libro-de-compras/dominio/calculo-de-pago.ts`) es ahora la única regla de la fecha: la que se escribió o, si falta, la de la factura en un pago y hoy en una devolución. La usan `CorregirPago.fechaDelReemplazo` y `AnotadorDePagos.fechaDe`, así que la reversa y la salida nueva se deciden con el mismo día.
- Caso rehecho a mano: Q1,120 guardados, factura y pago del 12, conteo el 12, corrección el 15 sin fecha. El reemplazo toma el 12 y `causaDeHoyAlCorregir` da `dia_contado`. La reversa y la salida nueva van el 15. El saldo queda en 0 del 12 al 14 y en 0 el 15; ya no baja a -1,120. El saldo se mide sin contar la salida anterior, así que la corrección no se rechaza.
- La prueba pedida existe: «corregir sin decir el día toma el de la factura» en `servidor/src/pruebas-api/libro-de-compras-compras-pagadas-guardado-fechas.api.prueba.ts`. Sin el arreglo fallaría: la salida nueva llevaría fecha 12 en vez de 15, y el 13 y el 14 bajarían Q2,240 en vez de Q1,120.
- Otros casos rehechos sin diferencias con el criterio: partida de la salida y de la entrada contra la puente; pago del 11 con conteo el 12 (salida hoy); pago del mismo día del conteo (salida ese día); mes cerrado; quitar con y sin conteo; corregir con fecha, sin conteo desde la menor de las dos; corregir una devolución ya contada; aclarar a efectivo; empresa sin dinero guardado; cajas de turno.
- Opcional: no vi una prueba que corrija una devolución sin mandar la fecha. El código la resuelve bien (toma hoy en los dos lados), así que solo serviría para cuidar que no se rompa después.
- RESUELTO, hallazgo de las dos fechas al corregir sin `fecha` (commit 6701915fc). Se corrigió en la causa: `fechaPropiaDelPago` (servidor/src/modulos/libro-de-compras/dominio/calculo-de-pago.ts) resuelve el día del pago (el de la factura; hoy si es una devolución) y la usan tanto `CorregirPago.fechaDelReemplazo` como `AnotadorDePagos.fechaDe`. Así la reversa y la salida nueva se deciden con la misma fecha, también cuando la pantalla manda `null`. La prueba «corregir sin decir el día toma el de la factura» (libro-de-compras-compras-pagadas-guardado-fechas.api.prueba.ts) hace pago el 12, conteo el 12 y corrección el 15 sin fecha. Revisa las dos fechas y los saldos del 13 y el 14. Sin el arreglo fallaría, porque la salida nueva quedaría el 12 y no el 15. Lo comprobé leyendo el código, sin correr pruebas.
- Al integrar (no es un defecto del código): las migraciones chocan. union-c ya tiene `0096_d6_iva_rebajado` en cuentas-por-cobrar, y esta rama trae `0096_lc_dp_dinero_de_compras` y `0097_lc_dp_entradas_se_anulan`. Hay que renumerarlas a 0097 y 0098, y rehacer `_journal.json` y los snapshots sobre la 0096 de union-c. También cambiaron en las dos ramas docs/PLAN.md y libro-de-compras/configuracion.prueba.ts.
- Candados en orden cruzado sobre una misma factura: quitar, corregir y aclarar bloquean primero la factura (`pagoVigenteBloqueado`) y después el dinero guardado. Pagar, anular y registrar una nota con devolución lo hacen al revés. Dos operaciones a la vez sobre la misma factura pueden trabarse. PostgreSQL rechaza una (40P01, que ya está traducido) y no queda dinero mal anotado. Se puede sumar al pendiente de LC-DP.md, que hoy solo menciona la bancarización.
- Corregir una devolución cuyo dinero ya salió del guardado se rechaza con «devolucion_ya_gastada», aunque la corrección vuelva a meter el mismo monto. `AnularEntradaDeCompra` mira el saldo sin contar la entrada que la reemplaza. Es un rechazo de más, del lado seguro.
- `CorregirPago` lee y bloquea la factura una vez más en cada corrección, aunque el pago no mueva dinero guardado. El costo es mínimo.
- Las pantallas de LC-DP-9 siguen pendientes y están anotadas en LC-DP.md: hasta que se hagan, el aviso «Falta un paso…» puede llevar a anotar una segunda salida a mano. No hay que habilitarlo a un usuario antes de eso.
- No hay prueba de API para apagar Ventas y cobros con pagos ligados (solo unitaria) ni para el aviso de faltante ya ajustado. Las dos cosas ya están anotadas en LC-DP.md.
- Pendiente: No publicar sin las pantallas: el cliente todavía muestra «Falta un paso…», que llevaría a anotar una segunda salida del mismo dinero.
- Pendiente: Con el cliente actual fallan dos cosas: pagar en efectivo en una empresa con cajas de turno y dinero guardado (no manda `origenDelEfectivo`) y corregir un pago anotado a mano (no manda `salidaAManoAnulada`).
- Pendiente: Pantallas: además de lo anterior, los textos del representante, el efectivo deshabilitado sin permiso (`opciones-de-pago` ya responde `dineroGuardado`), la ayuda de «Otra cosa», los nombres nuevos en Dinero guardado e «Ir a anotarlo» solo para quien puede anotar y sin perder la factura.
- Pendiente: Casos mínimos del contador cubiertos solo en parte: el 8 se probó sin la retención absorbida de Q680; el 4 no comprueba que el siguiente conteo dé diferencia 0; el 11 se probó solo con un movimiento que no existe.
- Pendiente: Sin prueba de API: apagar Ventas y cobros con pagos ligados (hay prueba unitaria), el aviso de faltante ya ajustado y la devolución rechazada por un sobrante ya ajustado.
- Pendiente: En la vista previa de la bandeja, el aviso de salida con fecha de hoy solo sale al confirmar.
- Pendiente: Corregir y registrar toman en distinto orden los candados del dinero guardado y de la bancarización; un choque es muy improbable y PostgreSQL rechazaría uno de los dos.
- Pendiente: LC-DP-10 (que el pago baje solo de la caja del turno): después de la demo, con la partida definida por el contador.
- Pendiente: La quesería de ejemplo enciende «Compras ya pagadas» después de la demo del 4 de enero, en un cambio aparte. LC-DP-9 se publica antes de la demo solo con la suite y el ensayo de esa fecha en verde.
- Pendiente: Coordinador: correr la suite completa al integrar, cuidar el orden de journal y snapshot si la otra rama de Ventas también agregó migraciones (0096 y 0097), y borrar las bases `t_lcdp9`.
- Pendiente: El representante debe revisar el texto nuevo del aviso de la devolución anterior al inicio de la contabilidad.
- Pendiente: El contador debe confirmar que lo anterior al inicio contable quede sin salida ni entrada, y que él ajuste el dinero que siga anotado como guardado.
- Pendiente: Visto en el código, sin tocar el cliente: el formulario puede seguir preguntando «¿De dónde salió?» para un pago anterior al inicio de la contabilidad, aunque el servidor ignora la respuesta.
- Pendiente: La base t_lcdp9 la borra el coordinador.
- Pendiente: Si el pago original tenía una fecha distinta a la de la factura y se corrige desde la API sin mandar `fecha`, el pago nuevo queda con la de la factura. Ya era así antes; las dos fechas del dinero ahora van juntas. Conservar la fecha original sería un cambio de comportamiento aparte.
- Pendiente: El coordinador debe correr la suite completa al integrar y borrar las bases del prefijo t_lcdp9.

### LC-DP-9, pantallas y recorrido

- Alcance: la rama no contiene LC-DP-10. Trae las pantallas de LC-DP-9 y la guía y el recorrido de LC-DP-8. Según docs/PLAN.md y docs/modulos/planes-2026-12-28/restos/LC-DP.md, LC-DP-10 (que el pago baje solo de la caja del turno) sigue pendiente para después de la demo. No lo marque como hecho al unir.
- Revisión solo por lectura: no corrí pruebas, no recorrí las pantallas ni cargué la demo. El cambio del servidor es aditivo (un filtro opcional y el campo opcional `movimiento`), sin migraciones ni cambios en la siembra, así que no vi nada que impida cargar los ejemplos.
- Al aclarar un pago, la ventana consulta el dinero guardado con la fecha vacía, es decir, hoy (cliente/src/modulos/libro-de-compras/composables/pagos/usar-pagos-de-la-ficha.ts y ventana-de-pago.ts, abrirVentana), pero el servidor decide con la fecha original del pago. Si la empresa empezó a llevar dinero guardado después de ese día, la pantalla pregunta de más, dice «Baja solo» o deshabilita el efectivo sin necesidad. Conviene pasar `pago.fecha`.
- Las opciones del pago no toman en cuenta la fecha de inicio de la empresa ni la de la contabilidad (consultar-opciones-de-pago.ts, delGuardado), y `decidirElEfectivo` sí. Con un pago anterior al inicio, la pantalla puede decir «Baja solo del dinero guardado» o deshabilitar el efectivo sin permiso, aunque el servidor no movería nada.
- «Completar» de la bandeja (usar-completar-filas.ts, guardar): ahora espera una consulta al servidor antes de `enviar`, y en ese rato `enviando` sigue en falso. Un doble toque puede mandar dos veces la misma petición. Son los mismos datos sobre las mismas filas, así que solo repetiría el envío y el aviso.
- En «Completar» con la fecha del pago vacía, el dinero guardado se consulta a hoy y no al día de cada factura. Puede pedir el origen sin necesidad, o no pedirlo y que el problema salga hasta la vista previa.
- Los enlaces para anotar el movimiento se muestran con `bancos.notas.crear` y `bancos.cheques.emitir`, pero sus rutas exigen `bancos.notas.ver` y `bancos.cheques.ver` (cliente/src/modulos/bancos/modulo.ts). Quien tenga el primero sin el segundo abre una pestaña a la que no puede entrar.
- Celular: la lista de movimientos se vuelve a pedir con el evento `focus` de la ventana (MovimientoDelBanco.vue). En algunos navegadores móviles `visibilitychange` es más confiable al volver de otra pestaña. También queda el recorte del texto del movimiento en una línea, ya anotado como pendiente.
- El filtro por situación del pago calcula el saldo de todas las compras de la empresa dos veces por página, en el conteo y en la lista (documentosEnSituacion). Es el mismo costo que el reporte existente; conviene medirlo con una empresa de muchas facturas.
- El filtro «El proveedor le debe» deja fuera las facturas anuladas con devolución pendiente, igual que el reporte. La guía registrar-compras-ya-pagadas.md no lo aclara.
- La prueba del filtro por situación cubre «sin_pagar» y «pagada», pero no «por_aclarar» ni «le_deben». Tampoco vi una prueba de la espera nueva de «Completar» ni de que la lista se pida de nuevo al volver a la pestaña.
- Pendiente: El representante debe revisar los textos y el destino de los enlaces nuevos que reemplazan a «Ir a anotarlo».
- Pendiente: En el celular la opción del movimiento del banco se recorta en una línea y el monto o el beneficiario pueden no verse (CampoSelector, pieza común).
- Pendiente: En la ficha, los botones de una devolución dicen «Corregir el pago» y «Quitar el pago».
- Pendiente: Ejemplo de la quesería: no cambia antes de la demo; después, solo la quesería enciende «Compras ya pagadas» (representante).
- Pendiente: LC-DP-10 (pago desde la caja del turno) sigue pendiente, para después de la demo; no se marcó como hecho.
- Pendiente: Fuera de este paso, sin investigar: en el recorrido Bancos > Notas se vio «Todavía no hay notas» aunque había notas de débito registradas por la API; conviene comprobar si es el filtro por omisión. Inventarios > Existencias dice «1 artículos».
- Pendiente: El coordinador debe correr la suite completa al integrar y borrar las bases t_lcdp10.

### LC-DP-11 (2027-01-01)

Migraciones: Libro de compras `0055` (permiso de aclarar) y Planilla `0240` (`planilla.hay_trabajadores`).

- **14:** no se ofrece «Eliminar» una compra que alguna vez tuvo pago; la ficha y la anulación dicen que se anula, queda
  en el historial y se puede registrar otra vez con el mismo número.
- **15:** el pago en efectivo anterior al primer conteo lo avisa antes de guardar y en la ficha.
- **16:** con la opción encendida y sin Cuentas por pagar, la nota de débito admite «Pago a proveedores», no queda
  marcada para nadie y Cuentas por pagar no la vuelve a ofrecer si ya paga una compra. La transferencia a un proveedor
  es esa nota; «Transferencias» sigue siendo entre cuentas propias.
- **21:** permiso `libro-de-compras.pagos.aclarar`; quien tenía `pagos.corregir` (por rol o directo) lo recibe.
- **7:** sin ningún trabajador, Planilla no responde la revisión de la carga ni las cuadraturas; con uno, vuelve. Un
  saldo o un movimiento siempre tienen trabajador, así que basta esa pregunta. La puente dice «Falta pasar Q… a capital.
  Lo hace su contador.» y la cifra sale sin signo.
- **12:** al armar la apertura se resuelven los saldos iniciales de bodega anotados antes de haber contabilidad.

Pendientes de LC-DP-11:

- El contador enlaza «Pago a proveedores» a Proveedores; las plantillas de enlaces no lo traen.
- Una nota «Pago a proveedores» sin ligar a ninguna compra aparecería marcada para Cuentas por pagar si la empresa apaga
  la opción y enciende ese módulo después: revisarlo antes de aplicarla.
- Antes de armar la apertura, «Hechos sin partida» sigue contando el saldo de bodega anotado antes de iniciar la
  contabilidad.
- Los cambios de pantalla no se vieron en un navegador.


## LC-DP-11: puntos bajos y pendientes

- El hallazgo medio quedó corregido en su causa. En servidor/src/modulos/bancos/infraestructura/persistencia/movimientos-a-dto.ts, la nota con un pago vigente en Cuentas por pagar (entero o en parte) conserva `marcadaParaModulo`. Así `RevisorDeCambios` vuelve a rechazar con `modulo_de_origen_inactivo` al anular, corregir, reclasificar (también en lote), desmarcar y eliminar: todos leen la nota con `consultas.obtener`. La prueba bancos-nota-que-paga-con-cuentas-por-pagar-apagado.api.prueba.ts fallaría sin el arreglo, porque la marca sería nula y anular y corregir se aceptarían. Lo comprobé leyendo el código; no corrí pruebas.
- La prueba nueva comprueba el rechazo del servidor al anular y al corregir. De reclasificar solo comprueba que no se ofrece (`puedeReclasificar: false`); no llama a la ruta individual ni a la de lote. Las dos pasan por el mismo revisor, así que es una falta de cobertura, no un error.
- Una nota cuyo único pago en Cuentas por pagar está anulado queda sin marca con el módulo apagado y la opción encendida. Si se pide eliminarla por la API, el revisor ya no la rechaza. La debería frenar la llave foránea, con el mensaje general de registro en uso y no con el del módulo inactivo. La pantalla no lo ofrece, porque la liga anulada impide `eliminar`. No hay daño contable.
- Lo demás que pedía la tarea, revisado por lectura y sin hallazgos altos ni medios: (1) Cuentas por pagar no vuelve a ofrecer la nota que ya paga una compra del libro. (2) El aviso del pago anterior al conteo solo sale si hay un conteo inicial vigente posterior y el pago no movió el dinero guardado. (3) Planilla solo calla si la empresa no tiene ningún trabajador, contado sin el alcance del usuario; en ese caso tampoco informaba líneas antes, así que no se esconde ninguna diferencia con el mayor. (4) El saldo inicial de bodega se resuelve al armar la apertura con el procesador normal: si le toca partida, la genera en vez de darlo por resuelto.
- Siguen anotados como pendientes en LC-DP.md: «Hechos sin partida» cuenta el saldo de bodega hasta que se arma la apertura, las plantillas de enlaces no traen «Pago a proveedores» y los cambios de pantalla no se vieron en un navegador.
- Hallazgo de la ronda: RESUELTO en su causa. En servidor/src/modulos/bancos/infraestructura/persistencia/movimientos-a-dto.ts, la nota con una liga no anulada de cuentas-por-pagar conserva marcadaParaModulo aunque la empresa ya no marque. Con eso RevisorDeCambios vuelve a rechazar anular, corregir, reclasificar, desmarcar y eliminar con modulo_de_origen_inactivo, también en lote. La prueba bancos-nota-que-paga-con-cuentas-por-pagar-apagado.api.prueba.ts monta el caso exacto y, leída, fallaría sin el arreglo (la marca sería null y la anulación se aceptaría). No se ejecutó ninguna prueba.
- Esa prueba solo llama por la API a anular y corregir. Reclasificar (suelto y en lote) se comprueba solo con puedeReclasificar=false; pasa por el mismo revisor, así que el riesgo es bajo.
- Con Cuentas por pagar apagado y las compras pagadas encendidas, una nota que solo tiene pagos ANULADOS en ese módulo queda sin marca (situacion 'anulada'). La pantalla no ofrece eliminarla, pero por la API el revisor ya no la frena. Según el comentario de pagos-que-ligan.ts, la llave foránea de cuentas_por_pagar.pagos la sigue citando, así que no se perderían datos; solo saldría un error menos claro que modulo_de_origen_inactivo.
- servidor/src/modulos/libro-de-compras/infraestructura/persistencia/movimientos-disponibles.drizzle.ts: con Cuentas por pagar apagado, la lista para pagar una compra puede ofrecer notas de «Pago a proveedores» que ya pagan facturas de ese módulo. Al guardar se rechazan bien (ligadoFuera pregunta también a los módulos apagados), pero la pantalla ofrece algo que no sirve.
- servidor/src/modulos/libro-de-compras/aplicacion/casos-uso/pagos/consultar-pagos.ts: anterioresAlConteo consulta el estado del dinero guardado una vez por cada pago en efectivo sin movimiento. Son pocos por documento y el costo es despreciable.
- El coordinador corre la suite completa al integrar y borra las bases del prefijo t_lcdp11.
- `vaciar-tablas.prueba.ts` falló 2 casos en una corrida conjunta y pasó sola: conviene vigilarla en la suite completa.
- El contador debe enlazar el concepto «Pago a proveedores» a la cuenta de Proveedores; las plantillas de enlaces no lo traen.
- Una nota «Pago a proveedores» sin ligar a ninguna compra aparecería marcada para Cuentas por pagar si la empresa apaga «Compras ya pagadas» y enciende ese módulo después: posible doble aplicación en Proveedores.
- Antes de armar la apertura, «Hechos sin partida» sigue contando el saldo inicial de bodega anotado antes de iniciar la contabilidad; se resuelve al armarla (al cerrar la carga).
- Los cambios de pantalla no se vieron en un navegador.
- En el worktree quedó un enlace `.env` al del repositorio principal (ignorado por git), creado para generar migraciones y correr pruebas.
- La suite completa la corre el coordinador al integrar.
- La base de pruebas con prefijo t_lcdp11 queda para que la borre el coordinador.

## VISTA-98 (2027-01-02): los pendientes contables de LC-DP-11, según el contador

Reemplaza a los tres pendientes de LC-DP-11 (salvo el del navegador).

- **Enlaces.** Las plantillas traen «Pago a proveedores» en 1.1.19 (no en 2.1.01), «Propuesta 10». La propuesta de
  «Enlaces contables» ofrece la cuenta de «Pagos por aplicar» si la empresa ya eligió otra, con su advertencia. No se
  cambia ningún enlace existente ni hay migración. La guía dice cómo reenlazar (partida del contador primero).
- **Saldo de bodega.** Sin apertura armada no cuenta en el total de «Hechos sin partida»: va aparte
  (`esperanLaApertura`). Armada sin Inventarios, se dice como faltante, también en la revisión del mes (pide motivo), y
  «Volver a procesar al armar» no lo da por resuelto.
- **Nota sin ligar.** La opción no se apaga con notas de débito «Pago a proveedores» sin ligar
  (`notas_de_pago_sin_ligar`). Con la opción encendida la nota nunca se marca, ni con Cuentas por pagar (que no la
  ofrece ni la liga, salvo la que ya tiene un pago suyo); el Libro de compras la ofrece salvo esa.

Decisiones al programar:

- Con Bancos apagado no se revisan las notas al apagar la opción (no habría dónde ligarlas ni reclasificarlas, y el
  mensaje nombraría un módulo apagado).
- «Restablecer» la opción pasa por la misma revisión (`restablecer-valor.ts` usa el mismo rastro).
- El aviso del faltante dice «Enciéndalo» aunque Inventarios siga apagado: es la forma de corregirlo.
- `esperanLaApertura` cuenta registros del saldo (también el de quitarlo).

Pendientes:

- El representante del usuario aprueba los textos de las reglas 2.4, 2.5, 2.7 y 3.2, y que apagar se bloquee en lugar de
  avisar (se programó como recomienda el contador).
- Antes de publicar: consultar si hay notas «Pago a proveedores» sin ligar en empresas con Cuentas por pagar activo cuya
  partida no usó el rol `pagos_por_aplicar`.
- No se programó: enlazar «Pago a proveedores de activo fijo» (sigue en 1.1.24, regla 1.3); bloquear por el cheque sin
  ligar (no se marca, queda en 1.1.19); la nota que queda libre al quitar su pago con la opción ya apagada.
- Sin prueba por API del recorrido completo hasta aplicar en Cuentas por pagar la nota reclasificada (regla 3.8 d), ni
  de un saldo con fecha del inicio o posterior, o con error, en «Hechos sin partida».
- Sin ver en el navegador.

## VISTA-98: puntos bajos y lo que el contador dejó por confirmar (2027-01-02)

- Los dos hallazgos eran el mismo y quedó corregido en su causa. `abiertosDeLaEmpresa` pide las notas con `enElLibro: false`, así que ya no lee la opción recién guardada en la misma transacción; los reportes y las listas siguen filtrando por la opción. La prueba nueva de `libro-de-compras-compras-pagadas-notas-sin-ligar.api.prueba.ts` marca una nota de débito sin aplicar y espera `cuentas_por_pagar_con_pendientes`. En ese escenario no hay facturas en Cuentas por pagar y la otra nota ya paga una compra, por lo que sin el arreglo el conteo daría cero y la prueba fallaría. Conclusión por lectura del código; no corrí pruebas.
- Carrera poco probable (vista leyendo, sin reproducirla): `exigirMarcaPosible` lee la opción y `alCambiarLasComprasPagadas` cuenta las notas, y en lo que revisé no hay un candado común. Si alguien marca una nota en el mismo instante en que soporte enciende o apaga la opción, la nota podría quedar del lado equivocado. Basta con anotarlo.
- `movimientos-disponibles.drizzle.ts` quita los movimientos ya pagados en Cuentas por pagar después de aplicar el límite de 101 filas. La lista puede mostrar menos de 100 con `hayMas` en verdadero. Es solo de presentación: no esconde el dato ni permite un pago doble.
- Resueltos los dos hallazgos medios (son el mismo defecto), comprobado leyendo el código, sin correr pruebas. En /home/aparada/proyectos/arrancar/.claude/worktrees/wf_cf98188f-55b-4/servidor/src/modulos/cuentas-por-pagar/infraestructura/persistencia/abiertos-de-la-empresa.drizzle.ts, `abiertosDeLaEmpresa` pasa `enElLibro: false`, así que el freno al encender ya no lee el valor recién guardado. Los reportes siguen leyendo la opción. `abiertos_de_la_empresa` solo lo pregunta el cambio de la opción, de modo que no altera otra lectura.
- La prueba nueva sí fallaría sin el arreglo: servidor/src/pruebas-api/libro-de-compras-compras-pagadas-notas-sin-ligar.api.prueba.ts, «marcada para Cuentas por pagar y sin aplicar, impide volver a encender la opción». En ese escenario no hay documentos en Cuentas por pagar y la primera nota ya paga una compra; lo único abierto es la nota marcada. La prueba solo comprueba el código del error, no la cantidad.
- Sigue sin prueba por API el recorrido completo de la regla 3.8 d: nota reclasificada a «Anticipo a proveedores», marcada y aplicada en Cuentas por pagar, con el concepto en 1.1.19 y en 2.1.01. Está anotado en docs/modulos/planes-2026-12-28/restos/LC-DP.md.
- Regla 2.9: faltan pruebas por API de un saldo de bodega con error, o con fecha igual o posterior al inicio, en «Hechos sin partida». En el código la condición es correcta: el hecho `con_error` no se aparta y solo se aparta la fecha anterior al inicio. También está anotado en LC-DP.md.
- Antes de publicar: consultar si hay notas «Pago a proveedores» sin ligar en empresas con Cuentas por pagar activo cuya partida no usó `pagos_por_aplicar`. El representante del usuario debe aprobar los textos 2.4, 2.5, 2.7 y 3.2, y que apagar la opción se bloquee en lugar de solo avisar.
- Supuesto: ninguna empresa real hizo ya el cambio de «Compras ya pagadas» a Cuentas por pagar. Antes de publicar, consultar si hay notas «Pago a proveedores» sin ligar en empresas con Cuentas por pagar activo cuya partida no usó el rol `pagos_por_aplicar`.
- Supuesto: «restablecer» la opción pasa por la misma revisión que apagarla. No lo comprobé.
- Supuesto: cambiar el concepto de una nota de un mes conciliado o contable cerrado funciona como salida de la regla 3.2. Vi que la conciliación no lo impide en las acciones ofrecidas; no seguí el caso del mes contable cerrado.
- Supuesto: si «Anticipo a proveedores» está inactivo o renombrado en la empresa, sirve otro concepto enlazado a 1.1.19. Programación decide si el mensaje debe decirlo.
- Caso raro sin resolver: con la opción ya apagada, alguien quita el pago de una compra y su nota queda libre y marcada. Con el concepto en la misma cuenta de `pagos_por_aplicar` no duplica; con 2.1.01 sí, y lo corrige el contador. Recomiendo solo anotarlo.
- Un cheque «Pago a proveedores» sin ligar no se marca ni se aplica en Cuentas por pagar, así que no duplica por esta vía. Queda en 1.1.19 hasta que el contador lo explique. No lo incluí en el bloqueo.
- Para el representante del usuario: aprobar los textos de 2.4, 2.5, 2.7 y 3.2, y que apagar la opción se bloquee en lugar de solo avisar. Recomiendo bloquear, igual que ya se hace al encenderla.
- Para arquitecto-de-datos o seguridad: la regla 3.1 lee notas de Bancos y pagos de Cuentas por pagar desde el Libro de compras. Este módulo ya lee tablas de Bancos; lo de Cuentas por pagar debe preguntarse por el mediador, también con ese módulo apagado.
- La cita del párrafo 2.52 viene de resultados de búsqueda que reproducen el texto, y el art. 368 se vio solo en fragmento. Ninguna regla de programación depende de ellos.

## VISTA-98-B: la respuesta sobre los textos de VISTA-98 (2027-01-02)

> **Respuesta del representante del usuario (2027-01-02).**
> 1. Apagar «Compras ya pagadas» se bloquea con notas de débito «Pago a proveedores» sin ligar. Es un control de dinero, igual que el de facturas sin pagar, y no lleva opción por empresa. Se aprueban también las decisiones sobre Bancos apagado, «Restablecer» y los cheques sin ligar.
> 2. `notas_de_pago_sin_ligar` dice dónde se hace cada cosa: se liga en el Libro de compras y el concepto se cambia en Bancos.
> 3. Saldo de bodega que espera la apertura: con la carga abierta, el texto queda igual. Con la carga cerrada manda a «Inicio de la contabilidad», con «Armar las aperturas», y si no se puede, a «Enlaces contables».
> 4. Faltante por Inventarios apagado: se quita «Enciéndalo». Se pide a soporte que lo active si sigue apagado, y se reabre y cierra la carga inicial. Si no se puede reabrir, el contador hace la partida. Nunca las dos cosas.
> 5. Se corrige «lígela» por «líguela» en el error de Bancos.
>
> Reemplaza la decisión «El aviso del faltante dice «Enciéndalo» aunque Inventarios siga apagado» y cierra el pendiente de aprobación de los textos.

Programado en VISTA-98-B. La prueba `contabilidad-saldo-de-bodega-antes-de-contabilidad.api.prueba.ts` comprueba que,
con la apertura armada sin Inventarios, activarlo y reabrir y cerrar la carga inicial mete el saldo y quita el aviso.

Anotado sin programar:

- ~~Comprobar que a una nota de un mes contable cerrado se le puede cambiar el concepto a «Anticipo a proveedores».~~
  Comprobado en VISTA-98-C: sí se puede, también conciliada; la partida de la reclasificación cae en un mes abierto y la
  opción se apaga (`libro-de-compras-compras-pagadas-nota-de-mes-cerrado.api.prueba.ts`). Solo se probó dentro del mismo
  año.
- Contador: si él hace la partida a mano, el aviso del faltante sigue saliendo y pidiendo motivo cada mes, porque solo
  mira cómo se armó la apertura. Decir si basta el motivo o conviene poder darlo por atendido.
- Ver los cuatro avisos en el navegador, también en celular (el del faltante es largo).
- Antes de publicar: la consulta ya anotada sobre notas «Pago a proveedores» sin ligar en empresas con Cuentas por pagar
  activo.
