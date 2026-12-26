# INV-5e-f

## Decisión del representante

# INV-5e e INV-5f: decisión del representante (2026-12-26)

**Se aprueban los dos pasos, en dos entregas y con INV-5f primero. No se escala nada al dueño.** Leí el código de `integracion-b`; no corrí pruebas.

## Qué está hecho de verdad
- **INV-5e e INV-5f:** sin código. No hay tabla de restos, monto de la nota ni clave `causa_del_resto`; la última migración de Inventarios es la `0039`.
- **Funciona hoy:** recibir, devolver y rebajar por nota, pero solo contra recepciones. También el costo adicional y el descarte de una línea sin nada aplicado.
- **Da mal la cifra hoy (F1):** `RegistrarRebajaDeCosto` reparte la nota entre lo recibido y no mira lo que falta por recibir. La nota de lo que nunca llegó abarata lo que sí llegó.
- **Confirmados del plan:**
  - Corregir un saldo inicial y anular un costo adicional no revisan qué depende de ellos.
  - El aviso de nota sin marca saldría falso con un saldo inicial.
  - «En tránsito» calcula lo aplicado por su cuenta.

## Preguntas (todas decididas)

| # | Decisión | Por qué |
|---|---|---|
| 1. Flete facturado después del inicio, sobre el saldo inicial | **Sí**, en la segunda entrega. Aviso que no bloquea: «Confirme que el saldo inicial no traía ya este flete.» | Es común al empezar; sin el aviso se podría contar dos veces |
| 2. Causa del resto | **Se elige siempre.** `causa_del_resto` en `ninguna`, por cuenta y empresa; solo deja una opción marcada | Cada causa va a otra cuenta |
| 3. «No llegará y no habrá nota» | **Avisa, no bloquea.** Motivo, auditoría y permiso `recepciones.descartar`. El aviso manda al contador a revisar el gasto y el crédito fiscal, sin citar ley | Bloquear dejaría la puente con saldo y sin salida; por eso es fijo. La cuenta sí se cambia por su enlace |
| 4. Varios restos por línea | **Sí**, con tope en lo pendiente | Dos notas sobre una factura es normal |
| 5. Anular en el Libro una compra con resto descartado | **Se devuelve antes el resto.** El error dice cuál y enlaza a «Descartadas» | Igual que hoy con las recepciones: primero se anula lo que depende |
| 6. Un solo botón «Aplicar la nota» | **Sí.** Si a la factura le falta por recibir, «Nunca llegó» sale primera, con el monto y sin marcar | Evita el error F1 con una sola pregunta |

`contador-guatemala` confirma la 4 y la 5 antes de programar la entrega 4 del plan. La 3 del plan puede empezar ya.

## Alcance

**Primera entrega: INV-5f, «lo que nunca llegó».** Va primero porque corrige una cifra mala en una compra normal y sirve a cualquier empresa con bodega.
- Entregas 3, 4, 5 y 7 del plan. Solo lleva la migración C, que hoy sería la `0040`.
- De la 2: la ruta `opciones`, sin fletes. De la 6: el botón, con devolver, bajó el precio, nunca llegó y no es de mercadería.
- La API avisa si se rebaja el costo de una factura que aún tiene algo por recibir.
- Pruebas: F1 a F5 y casos 8 a 12. El caso 11 cambia: se rechaza, se devuelve el resto, se anula y todo queda en 0.00.
- Hasta la segunda entrega siguen los textos «hasta INV-5e», y la nota de un flete solo se descarta.

**Segunda entrega, enseguida: INV-5e.**
- Entregas 1 y 2 y el resto de la 6, con la pregunta 1.
- Las dos guardias (saldo inicial y costo adicional) son obligatorias desde el primer día.
- Pruebas: E1 a E6 (E5 completo) y casos 1 a 7.

**Plazo.** No detiene el arranque de la primera finca. INV-5e sigue en «Solo si lo usa», como aceptó el dueño (pregunta 23). INV-5f no figura en esa lista: se programa ya, sin sumarlo a «Antes del primer día».

**Mientras tanto:** no usar «Rebajar costo» con una nota de mercadería que no llegó. Se deja pendiente.

**Se anota, sin programar:** los cinco casos raros del apartado 8 del plan, con su salida manual, y cotejar las leyes citadas.

**Fijo:** que la puente cierre, el tope de la nota, no modificar el saldo inicial y que todo se pueda deshacer. Es consistencia contable, no una elección. Nada depende del rubro ni del régimen.

## Texto para pegar en `docs/modulos/diseno-inventarios.md`

> ### Respuesta del representante del usuario (2026-12-26): INV-5e e INV-5f
> El dueño puede revisarla y cambiarla. No cambia ninguna decisión suya y nada se le escala.
>
> Se aprueban en dos entregas. **Primero INV-5f**, porque hoy la nota de lo que nunca llegó rebaja el costo de lo que sí llegó: descartar el resto, compensarlo con la nota y el botón «Aplicar la nota». **Enseguida INV-5e:** nota sobre el saldo inicial y nota de un flete, con sus dos guardias.
>
> 1. Un flete facturado después del inicio se puede repartir sobre el saldo inicial, con un aviso para no contarlo dos veces.
> 2. La causa del resto se elige siempre. `inventarios.recepciones.causa_del_resto` nace en `ninguna` (cuenta y empresa) y solo deja una opción marcada.
> 3. «No llegará y no habrá nota» avisa y no bloquea, con motivo, auditoría y permiso. Su cuenta se cambia por el enlace.
> 4. Se permiten varios restos por línea, con tope en lo pendiente.
> 5. Para anular o eliminar en el Libro una compra con un resto descartado, primero se devuelve el resto.
> 6. «Aplicar la nota» reemplaza a «Devolver mercadería» y «Rebajar costo», y pregunta qué cubre la nota.
>
> `contador-guatemala` confirma los puntos 4 y 5 antes de programar la tabla de restos. Los casos raros quedan anotados con su salida manual. No detiene el arranque de la primera finca; INV-5e sigue en «Solo si lo usa».
>
> Principios: cifras correctas en el uso normal, avisar antes que bloquear, no tocar registros ya hechos y dejar configurable lo que varía entre empresas.

## Consulta posterior: contador (2026-12-26; manda sobre las reglas y el plan)

**Veredicto: 4 confirmada, 5 confirmada con ajustes. INV-5f: correcto con ajustes; en papel, la puente queda en cero en los casos revisados.** Leí el plan y el código de `integracion-b`; no corrí nada. Las decisiones 4 y 5 son control contable (opinión y buena práctica), no exigencia de ley.

**Decisión 4, varios restos por línea: sí.** Retiro la regla de «uno vigente por línea» de mi dictamen. Un mismo faltante puede cerrarse con dos notas, o con una nota y un gasto. Con un solo resto quedaría saldo sin salida. Condiciones:
- El tope es `costo − aplicado − restos vigentes`, revisado con candado en las dos líneas.
- La nota solo compensa líneas de la factura que ella corrige. La tabla no lo impide: debe validarlo el caso de uso.
- Cada resto se devuelve por separado.

**Decisión 5, devolver antes el resto: sí.** Reemplaza mi caso 11. La anulación revierte la compra entera. Con un resto vigente, el gasto quedaría cargado y la puente con saldo contrario. Ajustes:
- El orden es devolver el resto, anular la nota si la hay y anular la factura. El error debe decirlo.
- Si quien anula no tiene `recepciones.descartar`, el error le dice a quién pedirlo.
- Con Inventarios apagado, el aviso del Libro no llega y la guardia no actúa. Ya pasa hoy con las recepciones. Hay que bloquear la anulación o anotarlo con salida manual.

**Puente por caso** (factura 1,000.00, recibido 800.00, resto 200.00)

| Caso | Movimiento que cierra | Puente |
|---|---|---|
| F1, nota con marca | La nota ya abonó 200.00; sin asiento | 0.00 |
| Nota sin marca | Debe lo que abonó la nota / Haber puente 200.00 | 0.00 |
| Factura en gasto, nota con marca | Debe puente / Haber gasto (otros ingresos si el ejercicio cerró) | 0.00 |
| F2, gasto; o sin soporte | Debe gasto o faltantes / Haber puente 200.00 | 0.00 |
| F3, saldo inicial | 1,000.00 − 400.00 − 600.00 a la transitoria | 0.00 |
| F4, merma normal | Costo adicional de 200.00 | 0.00 |
| F5, IVA no acreditable | 1,120.00 − 896.00 − 200.00 − 24.00 | 0.00 |
| Cero recibido, nota por el total | 1,000.00 − 1,000.00 | 0.00 |
| Nota menor o mayor que el resto | Queda la diferencia **pendiente y visible** hasta aplicarla o descartarla | 0.00 al resolverla |
| Caso 11 | Devolver el resto (+200.00) y anular la compra (−200.00) | 0.00 |

**Ajustes para programar la vuelta en Contabilidad**
1. `compraDeLaClasificacion` (`movimientos-de-la-linea.ts`) toma todo evento con `descarteId` como de una sola línea y lee `documentoId` y `enPuente` en la raíz. Los eventos nuevos llevan los datos por línea: hay que adaptarla o poner ahí esos campos.
2. «Sin soporte» en una línea que ya estaba en gasto mueve dos cuentas de resultados. Si se devuelve en otro ejercicio, `lineasAlReves` solo cambia el lado mirado y cargaría gasto al año actual. Lo correcto es que ambos lados vayan a ajustes de ejercicios anteriores. No afecta la puente.
3. La API solo avisa si se rebaja el costo con mercadería por recibir. Es aceptable, pero así F1 todavía puede repetirse: la puente cerraría con el inventario mal valuado. El aviso debe nombrar «Nunca llegó».

**Pruebas que agregaría:**
- Dos restos de causa distinta: devolver el primero y volver a descartarlo.
- Nota mayor que el resto.
- Caso 11 con la compra y el resto recogidos por la apertura, midiendo también la **transitoria**.
- Devolver un resto en el ejercicio siguiente.

**Queda por cotejar**
- **Ley del IVA, arts. 17 y 3 num. 7.** El [art. 17](https://www.icnl.org/research/library/guatemala_valor/) resta del crédito fiscal el impuesto de descuentos y devoluciones. El 3 num. 7 grava el faltante de inventario, con excepciones. Los leí en la copia de ICNL, que no garantiza las reformas; falta el texto vigente de la SAT o del Congreso.
- **Art. 29, notas de crédito,** y si hay plazo para emitirlas: no lo pude confirmar.
- **Decreto 10-2012, arts. 21 y 41:** deducción de lo pagado y no recibido, sin cotejar. También es discutible conservar el crédito fiscal de lo que nunca llegó. No citar ley en pantalla.
- **En la revisión del código:** el cero medido en el mayor, sobre todo con apertura, reproceso y cambio de ejercicio.

Nada de esto impide empezar la entrega 3. La 4 puede programarse con estos ajustes. No hay preguntas para el dueño.

## Reglas

# INV-5e e INV-5f: reglas contables

**Veredicto: los dos pasos son correctos con ajustes.** Ajustes principales:
- La devolución de saldo inicial necesita el monto de la nota aparte del costo.
- El saldo inicial con notas aplicadas no se puede corregir.
- El descarte del resto no puede quitar la marca de la línea.

Leí el código y no corrí pruebas. Montos en Q; «puente» = `puente_compras_de_inventario`, «transitoria» = `apertura_por_regularizar`.

## 1. Qué hay hoy

| Punto | Estado |
|---|---|
| INV-5e e INV-5f | Sin programar: solo filas «por diseñar» y textos provisionales |
| Rebaja y devolución por nota | Hechas, solo contra **recepciones** (`entradasDeLaFactura`, `entradasDevolvibles`). `exigirNotaAplicable` rechaza la nota de una factura del sistema anterior |
| Absorción (promedio y PEPS), lo ya salido a su destino, nota sin marca | Hecho; se reutiliza |
| Nota de un flete repartido | Solo se descarta, y va al gasto |
| Descartar con algo aplicado | Lo rechaza `LineaConRecepciones` |
| Resto que sí es costo de lo recibido | **El servidor ya lo permite:** costo adicional con la misma línea y sus propias entradas |
| **Hueco** | Corregir o eliminar un saldo inicial no revisa documentos dependientes (`RetiradorDeSaldos`). Con INV-5e dejaría notas huérfanas |

## 2. INV-5e: nota de crédito

**Reglas comunes**
1. El saldo inicial no se modifica: la nota crea su propio documento, con fecha igual o posterior a la nota y en mes abierto.
2. El IVA lo rebaja el Libro de compras. Inventarios usa `total − IVA + IVA no acreditable`; sin crédito fiscal, el costo completo.
3. Lo aplicado no pasa de lo pendiente de la nota.
4. Una nota con marca carga la puente. Una sin marca carga la cuenta que abonó (`segunLaNota`, ya existe).

**A. Mercadería del saldo inicial**
- **Cuándo se ofrece:** la factura es del sistema anterior, o tiene una línea descartada vigente con «Ya está en los saldos iniciales». Si parte se recibió aquí, se ofrecen las dos clases de entradas.
- **Nota sin marca:** sale sola si la factura está descartada con esa causa. Si es del sistema anterior, sale con el filtro «Ver notas sin marca», para no llenar la bandeja de notas de servicios.
- **Quién elige:** el usuario elige los renglones del saldo inicial; el sistema no puede saberlos.
- **Rebaja (sin devolver):** se reparte por valor o cantidad con la absorción de §7.5. Lo que ya salió va a su destino.
- **Devolución:** sale al costo del saldo inicial, hasta lo que queda del renglón y de la bodega. Se pide además el **monto de la nota** que corresponde (propuesto: lo pendiente). La diferencia va a costo de ventas, porque el costo inicial casi nunca es igual al de la factura.
- **Ya no estaba en el conteo:** casilla «El saldo inicial ya la trae rebajada», como hoy.
- **Bloqueos:** con notas aplicadas vigentes no se corrige ni elimina ese renglón, ni se devuelve su factura a la bandeja. Primero se anula la nota aplicada.

**B. Flete u otro costo adicional**
- Se reparte entre **las mismas entradas que lo recibieron**, en proporción a su parte neta, sin elegir base. Tope: lo repartido menos rebajas anteriores.
- Si la factura trae mercadería y flete, se pregunta qué rebaja la nota.
- Con el flete repartido en parte, se propone rebajar `nota × repartido ÷ total`. El resto de la nota se compensa con lo que falta repartir (INV-5f).
- Flete sin repartir: primero se reparte o se compensa.

**Ejemplos**

| # | Caso | Resultado |
|---|---|---|
| E1 Rebaja, promedio | Saldo 100 qq por 1,000.00; salen 40; nota 112.00 (costo 100.00) | Debe puente 100.00; Haber inventario 60.00 y destino de la salida 40.00. Quedan 60 qq por 540.00 |
| E2 Devolución, saldo más barato | Saldo 100 qq por 950.00; se devuelven 10; nota 100.00 | Debe puente 100.00; Haber inventario 95.00 y costo de ventas 5.00. Quedan 90 qq por 855.00 |
| E3 Devolución, saldo más caro | Saldo 100 qq por 1,050.00; igual | Debe puente 100.00 y costo de ventas 5.00; Haber inventario 105.00. Quedan 945.00 |
| E4 Flete completo | Flete 200.00: A 120.00 y B 80.00 (artículos distintos). Salió la mitad de A; nota 100.00 | A −60.00 (30.00 inventario, 30.00 destino); B −40.00 (inventario). Puente 0.00 |
| E5 Flete en parte | Flete 200.00, repartidos 50.00; nota 100.00 | Rebaja 25.00; compensa 75.00; quedan 75.00 por repartir. Puente 75.00 |
| E6 Sin crédito fiscal | E1 con nota de 112.00 | Inventario −67.20; destino −44.80 |

## 3. INV-5f: descartar el resto

**Regla central:** descartar el resto **no quita la marca** ni toca lo recibido. Saca de la puente solo ese monto.
`Pendiente = costo − aplicado − resto descartado vigente`.

| Qué pasó con el resto | Asiento | Nota |
|---|---|---|
| **Lo cubre una nota de crédito** | Con marca: ninguno, las dos líneas se cancelan en la puente. Sin marca: Debe la cuenta que abonó, Haber puente | Por el menor de los dos pendientes. No rebaja lo sí recibido |
| **Era un gasto** | Debe gasto del concepto, Haber puente | También el flete que no era de mercadería |
| **Ya está en los saldos iniciales** | Debe transitoria, Haber puente | Primero se recibe lo que llegó después |
| **No llegará y no habrá nota** | Debe `faltantes_de_inventario` (`sin_soporte`), Haber puente | Avisa al contador |
| **Es costo de lo recibido** (merma normal, redondeo) | Debe inventario o destino, Haber puente | No es descarte: enlaza al costo adicional |

- **Monto:** se propone todo el resto y se puede bajar. Un descarte vigente por línea, motivo obligatorio, auditoría y el permiso `recepciones.descartar`.
- **Fecha:** el día en que se hace, nunca antes del inicio de la empresa.
- **IVA no acreditable:** proporcional, y se guarda en el descarte para que devolverlo cierre al centavo.
- **Línea registrada con Inventarios apagado** (costo ya en gasto): «Era un gasto» no lleva asiento. Las demás salen del gasto, no de la puente.
- **Devolver a la bandeja:** revierte solo ese monto. Una compensación se deshace en las dos líneas a la vez.
- **Anular una recepción** con resto descartado se permite: vuelve a pendiente solo lo recibido.
- **Nota aplicada en parte:** su resto se descarta igual, con signo contrario.
- **Compensar con cero recibido:** también se permite (factura anulada con nota antes de recibir). Hoy esa nota no sale en la bandeja mientras la factura esté por recibir; debe salir.
- **Cambia un texto de INV-5d:** «Si solo una parte está en el saldo inicial, quítela de allá…» pasa a «Reciba aquí lo que llegó después y descarte el resto con “Ya está en los saldos iniciales”».

**Ejemplos.** Factura de 10 unidades, costo 1,000.00; se reciben 8 (800.00) y quedan 200.00:

| # | Caso | Resultado |
|---|---|---|
| F1 | Nota de 200.00 con marca | Sin asiento. Puente 0.00; inventario 800.00 (100.00 c/u). Hoy la rebaja lo bajaría a 600.00, **incorrecto** |
| F2 | Gasto | Gasto 200.00; puente 0.00 |
| F3 | 6 contadas al inicio y 4 recibidas en enero | Inventario 400.00; transitoria 600.00; puente 0.00 |
| F4 | Merma normal | Inventario 1,000.00 entre 8 = 125.00 c/u |
| F5 | Costo 1,120.00 con 120.00 de IVA no acreditable; recibido 896.00 | Resto 224.00: gasto 200.00 e IVA no acreditable 24.00 |

## 4. Configuración

| Qué | Predeterminado | Nivel |
|---|---|---|
| `inventarios.recepciones.causa_del_resto` (nueva) | `ninguna`: se elige siempre | Cuenta y empresa |
| Método de costeo, destino de lo ya salido, aviso de nota sin marca, cuentas | Los que ya existen | Los de hoy |

**Fijo:** que la puente cierre, el tope de la nota, no tocar el saldo inicial y que todo se pueda deshacer. Nada depende del rubro ni del régimen.

## 5. Casos de prueba (por la API, medidos en el mayor)

1. E1 a E6 y F1 a F5, con mayor = kardex y puente exacta. E1 a E4, además con PEPS.
2. E1 con todo vendido: 0.00 a inventario y 100.00 al destino. Al anular la salida se recalcula: 100.00 a inventario.
3. Nota sin marca sobre saldo inicial, del mismo año y de un año cerrado: sale del gasto o de otros ingresos.
4. Devolver más de lo que queda, o aplicar más que la nota: se rechaza.
5. Corregir el saldo inicial, o devolver su factura, con una nota aplicada: se rechaza. Tras anularla, se permite.
6. Segunda nota sobre el mismo flete: respeta el tope neto.
7. Factura con mercadería y flete: sin decir qué rebaja la nota, se rechaza.
8. Descartar el resto, devolverlo, recibirlo: la puente termina en 0.00.
9. F1 con cero recibido, con montos distintos y con nota sin marca.
10. F2 con Contabilidad apagada y reproceso; con apertura entre la recepción y el descarte; y puente a una fecha anterior al descarte.
11. Anular la factura con solo un resto descartado: gasto, transitoria y puente en 0.00.
12. Dos usuarios descartan y reciben a la vez: nunca pasa del costo.

## 6. Para `arquitecto-de-datos`

- **Devolución:** guardar el monto de la nota aparte del costo que sale. El evento ya lo admite: `costoCentavos` = nota y `residuoCentavos` = diferencia, con signo. `aplicadoDeNotaSql` debe sumar ese monto.
- **Descarte:** monto, IVA no acreditable, causas nuevas y la línea con que se compensa.
- **Evento nuevo por monto:** `cambiar_marca_de_inventario` mueve la línea entera y no sirve.
- **Restar el resto descartado, a la fecha de corte,** en `sql-de-lineas-de-compra.ts` y `lecturas-para-contabilidad.drizzle.ts`. Si no, el cierre y la apertura avisarán compras sin recibir que no existen.

## 7. Casos raros, con salida manual

- **Resto con dos causas:** se descarta por la mayor y el contador reclasifica la otra.
- **Flete con soporte escrito (DUCA):** se anula el reparto y se repite por el neto.
- **Factura vieja en gasto cuya mercadería también está en el saldo:** primero se corrige su causa.

## 8. Sustento

- **Ley:** los descuentos y devoluciones se restan del crédito fiscal ([Ley del IVA, art. 17](https://www.icnl.org/research/library/guatemala_valor/)). El faltante de inventario es hecho generador, salvo excepciones (art. 3, num. 7, misma fuente). Es una copia de ICNL, leída en resumen; falta cotejar las reformas vigentes.
- **Norma contable:** descuentos y rebajas se restan del costo y el transporte se suma (NIIF para las PYMES, 13.6; vista en fuente secundaria: [Forvis Mazars](https://www.forvismazars.com/uy/es/insights/nuestras-publicaciones/contabilidad-outsourcing/niif-para-pymes2)).
- **Opinión mía:** lo que nunca llegó no es «faltante de inventario», porque no entró; pero su crédito fiscal y su deducción son discutibles. Por eso va a `sin_soporte` y con aviso.
- **Sin cotejar:** Decreto 10-2012, arts. 21 y 41 (el PDF no se pudo leer). No se citan en pantalla.

## 9. Preguntas para `representante-del-usuario`

1. ¿INV-5e permite también repartir sobre el saldo inicial un **flete facturado después del inicio**? Hoy solo se reparte entre recepciones. **Recomiendo sí:** es común y usa el mismo selector. Si no, se descarta al gasto.
2. ¿La causa del resto se elige siempre? **Recomiendo sí:** cada causa va a una cuenta distinta.
3. ¿«No llegará y no habrá nota» solo avisa? **Recomiendo avisar sin bloquear.**


## Plan técnico

# INV-5e e INV-5f: plan técnico

**Veredicto:** se puede programar en 7 entregas: 5 de servidor y 2 de pantallas. Son 3 migraciones de Inventarios. No hay permisos ni cuentas nuevas, ni cambios en Libro de compras. Leí el código de `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b` (`29f2ccaa`); no corrí nada.

Las rutas son relativas a `servidor/src/modulos/`, salvo que se diga otra cosa. «P» es una línea en la puente (`en_puente_de_inventario`); «G», una que está en el gasto.

## 1. Qué hay de verdad

**Confirmado:**
- INV-5e e INV-5f no tienen código.
- `exigirNotaAplicable` rechaza la nota de una factura del sistema anterior.
- `entradasDevolvibles` y `entradasDeRecepciones` solo admiten `recepcion_de_compra`.
- El costo adicional con la misma línea y sus propias entradas ya funciona (F4).
- El motor ya acepta un saldo inicial como origen de un reparto o de una devolución, en promedio y en PEPS. **No se toca `dominio/costeo`.**
- `ReglaDeDevolucionAProveedor` ya admite E2 y E3 con `costoCentavos` = nota y `residuoCentavos` con signo.
- El Libro ya impide anular una factura con notas vigentes (`DocumentoConNotasVigentes`).

**Lo que el dictamen no trae y cambia el plan:**

| # | Hallazgo | Consecuencia |
|---|---|---|
| 1 | `lecturas-de-libro-y-semestral.drizzle.ts` tiene su propia copia de «lo aplicado» | También debe restar el resto. Si no, el reporte «En tránsito» muestra compras que ya no existen |
| 2 | `avisosDeNotaSinMarca` avisa cuando la entrada no tiene línea de compra, y un saldo inicial nunca la tiene | Daría un aviso falso: no se llama para saldos iniciales |
| 3 | «Un descarte vigente por línea» impide casos normales: E5 seguido de «era un gasto», o dos notas sobre una factura | Se permiten varios restos por línea, con tope en lo pendiente. También resuelve el caso raro «resto con dos causas» |
| 4 | Anular un costo adicional no revisa nada (`composicion/costos-adicionales.ts`) | Con notas de flete dejaría la rebaja huérfana: lleva guardia |
| 5 | La anulación de una compra que recogió la apertura (`LineasEnLaPuente`) supone que la línea entera está dentro o fuera de la puente | Con un resto vigente **se rechaza anular o eliminar el documento**: primero se devuelve el resto. El final es el del caso 11 (todo en 0.00) sin tocar esa lógica |
| 6 | Si la salida no tuvo partida, `InversorDeSalida` puede asentar la vuelta contra la transitoria | La regla de la vuelta debe responder `sin_partida` en los mismos casos que la de ida (P con P, G con G) |

## 2. Tablas

Los números de migración los da el orden de unión; hoy el siguiente es `0040`.

### `inventarios.movimientos` (migración A)
- `monto_de_nota numeric(14,2) null`: lo que la devolución aplica de la nota cuando difiere del costo. Nulo significa «el costo», como hoy.
- Check `movimientos_monto_de_nota`: nulo, o `>= 0` con `tipo = 'salida'` y línea de compra no nula.
- Va aquí y no en `documentos`, porque `documentos` se limita por bodega y recortaría la suma.
- Es fijo: el recálculo no lo escribe. Si después cambia el costo que salió, la diferencia ya va a costo de ventas.

### `inventarios.repartos_de_costo` (migración B)
- `linea_rebajada_id uuid null` y `documento_de_linea_rebajada_id uuid null`: la línea del flete que rebaja la nota.
- Llave `(linea_rebajada_id, documento_de_linea_rebajada_id, empresa_id)` hacia `libro_de_compras.lineas_de_documento (id, documento_id, empresa_id)`.
- Check: las dos nulas o las dos con valor, y con valor solo si `monto < 0`.
- Índice parcial en `linea_rebajada_id` donde no es nula.
- Base guardada: `manual`, porque las partes salen de lo neto de cada entrada.

### `inventarios.restos_descartados` (nueva, migración C)

| Columna | Tipo | Nulo |
|---|---|---|
| `id`, `empresa_id` | uuid | no |
| `documento_de_compra_id`, `linea_de_documento_id` | uuid | no |
| `documento_de_nota_id`, `linea_de_nota_id` | uuid | sí |
| `causa` | text: `nota_de_credito`, `gasto`, `saldos_iniciales`, `sin_soporte` | no |
| `monto` | numeric(14,2) | no |
| `motivo` | text, 1 a 300 | no |
| `fecha` | date: la mayor entre hoy y el inicio de la empresa | no |
| `vigente` | boolean, `true` | no |
| `devuelto_en`, `devuelto_por`, `fecha_de_devolucion` | timestamptz, uuid, date | sí |
| marcas de tiempo y autoría | | |

- **Compensación:** es **una sola fila** con las dos líneas; la factura va siempre en `linea_de_documento_id`. Así no puede quedar medio deshecha ni con montos distintos.
- **Checks:**
  - causa válida y `monto > 0`;
  - `(causa = 'nota_de_credito') = (linea_de_nota_id is not null)`;
  - las dos columnas de la nota juntas, y línea distinta de la nota;
  - devolución completa si `not vigente`.
- **Llaves compuestas** a `lineas_de_documento`, con `on delete cascade`, como `descartes_de_lineas`.
- **Índices:** `(linea_de_documento_id, fecha)`; `(linea_de_nota_id, fecha)` parcial; `(documento_de_compra_id)`; `(documento_de_nota_id)` parcial; `(empresa_id, creado_en, id)` donde `vigente`.
- **RLS:** `politicaPorEmpresa()`, sin alcance por bodega, igual que los descartes.
- **Privilegios** (`core/base-datos/restricciones-de-inventarios.ts`): `sin: ['delete']` y `actualizarSolo` con `vigente`, `devuelto_en`, `devuelto_por`, `fecha_de_devolucion`, `actualizado_en` y `actualizado_por`. No hace falta disparador.
- **Por qué no ampliar `descartes_de_lineas`:** la leen al menos cinco consultas, una de Cultivos, y todas entienden «existe un descarte vigente» como «toda la línea está fuera».
- **IVA no acreditable:** no se guarda en la tabla. Va en el evento, que es inmutable, y devolver invierte la partida que hubo, al centavo. El tramo se calcula con `desde = aplicado + restos vigentes`.

**Datos existentes:** nada que rellenar en las tres migraciones; todo nace nulo o vacío.

## 3. Cálculo de lo pendiente

Todo en `inventarios/infraestructura/persistencia/sql-de-lineas-de-compra.ts` (113 líneas; `restoSql` va en un archivo nuevo, `sql-de-restos.ts`):
- **`restoSql(id, corte?)`** suma `monto` por las dos columnas de línea. Sin corte, cuentan los vigentes. Con corte: `fecha <= corte` y (vigente o `fecha_de_devolucion > corte`).
- **`aplicadoDeNotaSql`:** `coalesce(monto_de_nota, -costo_total)`.
- **`pendiente = costo − aplicado − resto`** en estos lugares:
  - la bandeja y `porRecibir`;
  - `lineasDelPuente`, que alimenta la puente y las compras sin recibir;
  - `consultaDeTransito`;
  - `pendienteDeLinea`, con `restoCentavos` nuevo en `LineaDeCompra`.
- **`facturaEnSaldosSql`:** `factura_anterior_id` no nulo, o la factura tiene un descarte o un resto vigente con `saldos_iniciales`.
- **`entraALaBandejaSql`:** entra toda nota marcada. Una sin marca entra si su factura tiene entradas, repartos, algo en saldos iniciales o algo por recibir. La sin marca del sistema anterior solo sale con el filtro, y nunca si la línea es de activo fijo.

## 4. Rutas y permisos

Sin permisos nuevos; solo se amplía la descripción de `recepciones.crear` y `recepciones.descartar`. Todas con el prefijo `/inventarios`.

| Ruta | Cambio | Permiso |
|---|---|---|
| `GET /por-recibir` | Parámetro `notasSinMarca`; por línea, `descartado` y `facturaEnSaldos` | `recepciones.ver` |
| `GET /por-recibir/:lineaId/opciones` (nueva) | Qué se puede hacer: clases de entradas, fletes con repartido, rebajado, neto y propuesta (`nota × repartido ÷ total`), líneas compensables, causas del resto y la propuesta | `recepciones.ver` |
| `GET /por-recibir/:lineaId/saldos-iniciales` (nueva) | Renglones para elegir (artículo, bodega, texto), con lo que queda. Solo bodegas visibles; costo nulo sin `costos.ver` | `recepciones.crear` |
| `POST /rebajas-de-costo` | `sobre`: `{tipo:'recepciones'}`, `{tipo:'saldos_iniciales', movimientoIds}` o `{tipo:'costo_adicional', lineaId}` | `recepciones.crear` |
| `POST /devoluciones-a-proveedor` | `montoDeLaNota`: obligatorio con saldo inicial, rechazado con recepciones | `recepciones.crear` |
| `POST /por-recibir/:lineaId/descartar-resto` (nueva) | `{causa, monto, motivo, lineaCompensadaId?}` | `recepciones.descartar` |
| `POST /por-recibir/restos/:restoId/devolver` (nueva) | Devuelve ese monto | `recepciones.descartar` |
| `GET /por-recibir/descartadas` | Incluye los restos (`union all`), con `restoId`, `monto` y nota compensada | `recepciones.ver` |

- **Sin `sobre`:** se deduce si solo hay una opción. Con mercadería y flete, 400 `aplicacion_de_la_nota_obligatoria`. Esto cambia lo que hoy acepta el servidor, así que la entrega 2 sale junto con la 6.
- **Una clase por documento:** una devolución no mezcla recepciones y saldo inicial.
- **Excel:** no lleva; es una pantalla de operación.
- **Auditoría:** recurso `inventarios.recepciones`, acciones `descartar` y `devolver`, con la línea, el monto, la causa y la nota.

**Reglas con error propio:**
- La fecha de la nota aplicada no es anterior a la de la nota (solo en los casos nuevos).
- No se corrige ni elimina un saldo inicial con documentos vigentes que lo citan. Se revisa en `RetiradorDeSaldos`, con el candado ya tomado.
- No se devuelve a la bandeja una factura, ni un resto con `saldos_iniciales`, si una nota suya está aplicada al saldo inicial.
- No se anula un costo adicional con rebajas vigentes de su línea.
- No se anula ni elimina en el Libro un documento con restos vigentes, incluida la nota compensada (`RechazarDocumentoConRecepciones`).
- El resto pide algo ya aplicado o descartado, salvo la compensación. Sin eso, se usa el descarte de hoy.
- `DescartarLinea` rechaza la línea completa si tiene restos vigentes.
- `sin_soporte` solo en facturas. `saldos_iniciales` solo en líneas marcadas y con fecha de inicio.

**Candados:** el de línea, sobre las dos líneas y en orden, y después el de artículos, como hoy. Con eso se cumple el caso 12.

## 5. Contabilidad

**INV-5e no necesita reglas nuevas.** Solo cambia `eventoDeDevolucion`: `costoCentavos` pasa a ser el monto de la nota, y el residuo, `costo + a resultados − nota`. El IVA se calcula sobre el monto de la nota.

**INV-5f:** dos eventos nuevos en `core/contratos/inventarios-restos.contratos.ts`:
- `inventarios.resto_de_compra_descartado` y `inventarios.resto_de_compra_devuelto`.
- Los dos llevan los mismos datos: `descarteId`, causa, monto, fecha y, por cada línea, documento, concepto, si está en la puente, si es nota, IVA y emisión de la factura corregida.

| Causa | P | G |
|---|---|---|
| Gasto | Gasto e IVA no acreditable / puente | Sin partida |
| Saldos iniciales | Transitoria / puente | Transitoria / gasto |
| Sin soporte | `faltantes_de_inventario` (`sin_soporte`) / puente | Lo mismo / gasto |
| Compensación, misma cuenta (P-P, G-G) | Sin partida | Sin partida |
| Factura P, nota G | Lo que abonó la nota (`segunLaNota`) / puente | — |
| Factura G, nota P | — | Puente / gasto de la factura |

- **En una nota de crédito, los lados al revés.** Si su factura es de un ejercicio cerrado, otros ingresos en vez de gasto (`cuentaDelGasto`, que se exporta).
- **La partida es accesoria**, con origen en la compra, o en la nota si es factura P con nota G. Espera a la partida de la compra, como `esperandoLaCompra`.
- **La vuelta** reutiliza `InversorDeSalida` con la llave `descarteId`, que ya existe.
- **Sin cuentas nuevas:** `perdidas_no_deducibles` sigue siendo la alternativa de `sin_soporte`.
- La regla va en un archivo nuevo, porque `libro-de-compras-marca.ts` ya tiene 194 líneas.

## 6. Configuración

`inventarios.recepciones.causa_del_resto`: `ninguna` (predeterminado), `gasto`, `saldos_iniciales` o `sin_soporte`. Niveles cuenta y empresa, pública, `requiereModulo: 'libro-de-compras'`.
- Solo deja la opción marcada en pantalla; la API siempre exige la causa.
- Lleva etiquetas. En `configuracion.prueba.ts` cambian tres listas: pasan a 14 variables, 4 de cuenta y 4 públicas.

## 7. Entregas

Un commit por entrega, en este orden. La 3 puede ir en paralelo con la 1 y la 2.

### 1. INV-5e-a, servidor: nota sobre el saldo inicial (migración A)
- **Dominio:** `linea-de-compra.ts` (`facturaAnteriorId`, y `exigirNotaAplicable` separa «nota vigente» de «corrige una factura del Libro»), `devolucion.ts`, `rebaja.ts`, `plan-de-documento.ts` y errores en `errores-de-notas.ts` (nuevo).
- **Aplicación:** `registrar-rebaja.ts` y `registrar-devolucion.ts`. Quien busca las entradas según `sobre` va aparte, en `entradas-de-la-nota.ts`. También `retirador-de-saldos.ts`, `devolver-linea-a-la-bandeja.ts`, `movimientos-del-plan.ts`, `eventos-de-recepciones.ts` y `eventos-del-kardex.ts`.
- **Infraestructura:** `movimientos.tablas.ts` y sus reglas, el mapeador, `consultas-de-recepciones.drizzle.ts` (145 líneas: lo nuevo va en `consultas-de-saldos-para-notas.drizzle.ts`), el SQL de líneas y la bandeja.
- **Además:** `GET …/saldos-iniciales`, el filtro `notasSinMarca` y el doble `pruebas/dobles-del-libro.ts`.
- **Pruebas:** E1, E2, E3 y E6, los tres primeros también con PEPS; casos 2 a 5; aislamiento por bodega.

### 2. INV-5e-b, servidor: nota de un flete (migración B)
- `rebaja-de-costo-adicional.ts` (dominio puro: parte neta, tope y redondeo), una consulta de neto por entrada, la guardia al anular y `GET …/opciones` con la parte de notas.
- Si se aprueba la pregunta 1, `entradasDeRecepciones` admite también saldos iniciales.
- **Pruebas:** E4 (también PEPS), la rebaja de E5, casos 6 y 7, y anular el flete con nota aplicada.

### 3. INV-5f-a, servidor: contrato y reglas de Contabilidad
- El contrato, `reglas/inventarios-restos.ts`, el catálogo de reglas y la exportación de `cuentaDelGasto`.
- Nadie publica los eventos todavía, así que no cambia nada en uso.
- **Pruebas puras:** la tabla del apartado 5 completa, ida y vuelta, y el IVA.

### 4. INV-5f-b, servidor: descartar y devolver el resto (migración C)
- La tabla, sus privilegios, `restoSql` en los lugares del apartado 3, `descartar-resto.ts`, `devolver-resto.ts`, las guardias, la configuración, «Descartadas» con restos y las causas en `opciones`.
- Reutiliza los avisos de saldos iniciales de INV-5d y agrega el de `sin_soporte`.
- **Pruebas:** F2 a F5 y casos 8, 10, 11 y 12. También el reporte «En tránsito» al corte, los privilegios de la tabla, una nota con resto y una línea G.

### 5. INV-5f-c, servidor: compensar con la nota
- La causa `nota_de_credito`, las líneas compensables en `opciones` y la entrada a la bandeja de toda nota marcada.
- **Pruebas:** F1, E5 completo, caso 9, devolver la compensación, dos notas sobre una factura y anular la nota compensada.

### 6. INV-5ec, pantallas: aplicar la nota
- El botón único «Aplicar la nota» pregunta **«¿Qué cubre la nota?»**: devolví mercadería, bajó el precio, bajó el flete, nunca llegó, o no es de mercadería. Solo muestra lo que `opciones` permite. «Nunca llegó» se activa con la entrega 7.
- Selector de renglones del saldo inicial, monto de la nota en la devolución y casilla «Ver notas sin marca».
- **Archivos** (`cliente/src/modulos/inventarios/`): `notas-de-la-linea.ts`, `edicion-de-nota.ts` (160 líneas: lo nuevo va aparte), `usar-devolucion.ts`, `usar-rebaja.ts`, sus ventanas, `TarjetaDeDocumentoPorRecibir.vue` (102 líneas: se extraen los botones) y `recepciones.api.ts` (177 líneas: los tipos nuevos van en otro archivo).
- Quita `NOTA_DE_FLETE` y los textos «hasta INV-5e».

### 7. INV-5fc, pantallas: descartar el resto
- «Descartar el resto» aparece cuando la línea ya tiene algo aplicado, con causa, monto propuesto y motivo. «Es costo de lo recibido» no descarta: abre el costo adicional con la línea ya elegida.
- «Descartadas» muestra «Resto de Q 200.00» y la nota compensada.
- Cambia el texto de INV-5d: «quítela de allá…» pasa a «Reciba aquí lo que llegó después y descarte el resto…».

**Qué sale junto:** 1, 2 y 6; luego 3, 4, 5 y 7. Si se publica INV-5e sola, la opción «nunca llegó» no se muestra: sin compensación, esa nota bajaría mal el costo (F1).

**Al cerrar:** filas INV-5e e INV-5f de `docs/modulos/diseno-inventarios.md`, la bitácora de `docs/PLAN.md` y `docs/DONDE-QUEDAMOS.md`.

**Archivos de prueba nuevos** (`servidor/src/pruebas-api/`):
- `inventarios-notas-saldo-inicial`
- `inventarios-notas-de-flete`
- `inventarios-restos`
- `inventarios-restos-tablas`
- `contabilidad-hechos-inventarios-notas-saldo`
- `contabilidad-hechos-inventarios-restos`
- `contabilidad-hechos-inventarios-restos-apertura`

Los de Contabilidad comparan mayor, kardex y puente.

## 8. Casos raros, solo anotados
- **Compra anterior registrada como gasto, sin descarte, cuya mercadería está en el saldo:** su nota no se ofrece sobre el saldo inicial. La corrige el contador.
- **Una nota que rebaja dos fletes:** una rebaja por flete.
- **Flete repartido en dos veces, con nota aplicada:** para anular un reparto se anula antes la rebaja.
- **Resto llevado al gasto que era de un ciclo de Cultivos:** la línea sigue marcada como inventario y no se puede asignar al ciclo. Lo reclasifica el contador.
- **Flete con soporte escrito (DUCA):** como dice el dictamen, se anula y se repite por el neto.

## 9. Preguntas de producto abiertas

1. **¿Se puede repartir sobre el saldo inicial un flete facturado después del inicio?** Recomiendo **sí**: es común y agrega poco a la entrega 2. Si no, ese flete se va al gasto.
2. **¿La causa del resto se elige siempre?** Recomiendo **sí**, con `ninguna` de predeterminado; la clave solo deja una opción marcada.
3. **¿«No llegará y no habrá nota» solo avisa?** Recomiendo **avisar sin bloquear**.
4. **¿Se permiten varios restos vigentes por línea?** El dictamen dice uno. Recomiendo **varios**: con uno solo no se puede terminar E5 ni aplicar dos notas a una factura. Lo confirma `contador-guatemala`.
5. **Para anular en el Libro una compra con un resto descartado, ¿se exige devolverlo antes?** Recomiendo **sí**: es un paso más, pero la cuenta termina en 0.00 también si la apertura ya la había recogido. Lo confirma `contador-guatemala`, porque cambia su caso 11.
6. **¿Se junta todo en el botón «Aplicar la nota»?** Recomiendo **sí**, en lugar de «Devolver mercadería» y «Rebajar costo»: evita usar la rebaja cuando la mercadería nunca llegó.
