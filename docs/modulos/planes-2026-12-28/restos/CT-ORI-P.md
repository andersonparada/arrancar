# CT-ORI-p: representante, contador y diseño (2026-12-31)

Se guardan como llegaron. Mandan en este orden: el representante, el contador y el diseño. Lo hecho está en «CT-ORI-p hecho», en `diseno-contabilidad.md`.

## 1. Representante del usuario (manda primero)

# CT-ORI-p: respuesta del representante del dueño

**Nada escala.** Todo queda decidido. Leí el diseño, el dictamen, los documentos y parte del código. No corrí pruebas.

## Decisiones

**P-1. Período terminado antes del inicio de la empresa (E): a) RECHAZAR. Decidida.**
- **Por qué:**
  - Así se evita pagar o declarar dos veces.
  - Es lo que recomienda el contador y lo que ya dice la guía de la primera planilla: lo anterior se paga en el sistema anterior.
  - Cierra lo que la respuesta del 2026-12-26 dejó a este paso.
- **Alcance:** ordinaria, vacaciones y finiquito según `hasta`. Bono 14 y aguinaldo, según la fecha de devengo.
- **Se revisa al crear y otra vez al aprobar.** Un borrador pudo crearse antes de fijar o mover E.
- **Sin cambio:**
  - El período que cruza E se sigue aceptando con su aviso.
  - Sin E definida no se rechaza nada.
  - Lo ya aprobado no se toca y se puede anular.
- **Fijo, no configurable:** permitirlo duplicaría lo que ya va en los saldos iniciales. Bancos e Inventarios ya rechazan lo anterior a E.
- **Mensaje:** el del contador. Antes de programarlo, compruebe que Bancos permite pagar contra Sueldos por pagar como dice. Si no, cambie esa frase. Al finiquito póngale su propia frase («prestaciones» en vez de «sueldos»).
- **E a mitad de mes:** aviso sin bloqueo al crear la primera planilla y una línea en la guía: «La declaración del IGSS y el ISR de este mes se completan con lo pagado fuera de Arrancar».

**P-2. Poner o mover E cuando ya hay planillas aprobadas anteriores: RECHAZAR. Decidida.**
- **Por qué:** sin esto, P-1 se salta cambiando la fecha. Bancos, Inventarios, Activos fijos y Cultivos ya revisan ese cambio con `empresas.fecha_de_inicio_por_cambiar`; Planilla no.
- **Alcance:** vale también la primera vez que se fija E. Las anuladas no cuentan. Los borradores no frenan: los detiene la revisión al aprobar.
- **Mensaje:** cuántas son, hasta qué fecha llega la más antigua y la salida: «Elija una fecha de inicio que no deje planillas fuera, o anúlelas». Si la empresa ya venía trabajando, puede dejar E temprano y empezar la contabilidad después.

**Ayuda al anular una declaración del IGSS o un pago de ISR: SÍ, como texto y sin bloquear.**
- «Anule solo si el pago no salió del banco o el banco lo devolvió. Esto no corrige lo presentado en el IGSS ni en la SAT».
- Agregué «o el banco lo devolvió» porque también es un motivo válido para anular.

**C-1, C-2 y A-1 a A-5: se aceptan como las dejó el contador.** A-1, A-2 y A-3 son obligatorias antes de unir los commits 1 a 4. Sin ellas, las cifras salen mal o el contador salda contra la cuenta equivocada.

## ¿Es correcto el alcance?

**Sí, pero con otro orden.** El dueño ya tiene confirmado (2026-12-26) que en la primera finca la contabilidad empieza el mismo día que la empresa (F = E).

| Parte | Cuándo |
|---|---|
| **Commit 5 (P-1 y P-2)** | **Primero.** Es lo que la primera finca sí necesita. Puede unirse solo |
| **Commits 1 a 4, con A-1 a A-5** | Se hacen a continuación. Son obligatorios antes de la primera empresa con Planilla cuya contabilidad empiece después que la empresa, incluida la que enciende Contabilidad más tarde. **No frenan a la primera finca** |

Es el mismo criterio que ya se confirmó para Cultivos en CT-ORI-q.

**Precisión al diseño:** con F = E, los períodos de planilla no son la única excepción.
- Por lo que vi en el código, los descuentos tampoco comparan su fecha con E. Un anticipo en efectivo o una deuda anteriores a E podrían quedar recogidos.
- **No los rechace:** puede ser la forma de cargar lo que el trabajador ya debía.
- Compruebe con una prueba que, al anularlos, quedan visibles en la bandeja. Si pasara en silencio, ese caso entra con el commit 5.

**Pruebas:** las del contador (sección 6) son obligatorias. Junte en un solo recorrido de API lo que se pueda y deje las combinaciones de cuentas en unitarias. Agregue:
1. Planilla rechazada al crear y al aprobar un borrador viejo.
2. Período que cruza E, aceptado.
3. E fijada por primera vez y E movida, con planillas aprobadas anteriores.
4. Un reparto anterior que ya existiera queda `con_error` y se puede resolver.

## Qué se deja con salida manual

**Sí, visible en la bandeja:**
- Anticipo en efectivo que «no salió».
- Pago que salió del dinero guardado.
- Reparto ya existente de un período anterior a E. Con P-1 ya no nacen nuevos.

**Sí, solo anotado:**
- Condonación resuelta a mano y luego anulada: basta el aviso de Planilla. El cambio en la bandeja va a «Después».
- Cuenta de la apertura distinta del enlace de hoy.
- Política de provisiones cambiada entre el devengo y F.
- Saldo contrario por persona o por orden, si el contador cargó solo el total.

**No se deja a mano:**
- La deuda con aumento, porque hoy falla sin avisar.
- El cheque anulado sin inverso.
- Lo registrado tarde, anulado y rearmado.
- «Pago sin banco registrado tarde» sale de la lista de excepciones: A-2 lo resuelve.

**Condiciones para unir los commits 1 a 4:** revisar la demo (partidas manuales sin marcar y deudas con aumento ya anuladas) y que el contador relea A-1 y A-2 ya programados.

## Texto para pegar en `diseno-contabilidad.md` y `diseno-planilla.md`

> **Respuesta del representante del usuario (2026-12-31): CT-ORI-p**
>
> 1. **Período anterior al inicio de la empresa (P-1):** Planilla lo rechaza si termina antes de E (en Bono 14 y aguinaldo, si se devengó antes), al crear y al aprobar. El que cruza E se acepta con aviso. Lo ya aprobado no se toca y se puede anular. Es fijo: permitirlo duplicaría lo que va en los saldos iniciales. Si E cae a mitad de mes, se avisa que el IGSS y el ISR de ese mes se completan con lo pagado fuera.
> 2. **Fijar o mover E (P-2):** se rechaza si deja planillas aprobadas terminadas antes de la fecha nueva, también la primera vez. El mensaje dice cuántas son y cómo resolverlo. Los borradores no frenan.
> 3. **Al anular una declaración del IGSS o un pago de ISR:** ayuda sin bloqueo: «Anule solo si el pago no salió del banco o el banco lo devolvió. Esto no corrige lo presentado en el IGSS ni en la SAT».
> 4. **Contador:** se aceptan C-1, C-2 y A-1 a A-5. Son obligatorios antes de unir la parte contable.
> 5. **Orden y plazo:** primero P-1 y P-2, que son lo que necesita la primera finca (su contabilidad empieza el mismo día que la empresa). La parte contable sigue enseguida y es obligatoria antes de la primera empresa con Planilla cuya contabilidad empiece después, incluida la que enciende Contabilidad más tarde.
> 6. **Anticipos y deudas anteriores a E:** no se rechazan. Se prueba que, al anularlos, queden visibles en la bandeja.
> 7. **Salida manual:** se confirma la lista de la sección 8, sin «pago sin banco registrado tarde», que resuelve A-2. El aviso en la bandeja de una condonación resuelta a mano y luego anulada va a «Después».
> 8. **Antes de unir la parte contable:** revisar la demo y que el contador relea A-1 y A-2 programados.
>
> Nada se escaló al dueño. Puede cambiar cualquiera de estas decisiones.

## 2. Contador (manda sobre el diseño)

# Dictamen de CT-ORI-p (Planilla)

**Veredicto: correcto con ajustes.** C-1 y C-2 son correctas en lo esencial. Las partidas normales cuadran, en el mismo ejercicio y en otro. Hay **dos errores que darían cifras malas** (A-1 y A-2) y un texto que llevaría al contador a una cuenta equivocada (A-3). Los tres se corrigen antes de programar.

No corrí pruebas. Leí el motor, las reglas de Planilla, el rearme y los saldos que Planilla informa. Rehíce las partidas a mano.

Siglas: E = inicio de la empresa. F = inicio de la contabilidad.

## 1. Ajustes obligatorios

### A-1. Cheque o transferencia anulado sin inverso, antes de armar o al rearmar: sí lleva partida

El diseño dice «ninguna, porque Bancos ya lo olvidó». Eso vale en Cuentas por pagar, donde los dos lados los informa un módulo que olvida. Aquí el otro lado lo puso **el contador**, y su partida **no se cancela al rearmar**.

Pago de Q3,206.80 recogido, con cheque anulado sin inverso el 10/03, y rearme después:

| | Banco | Sueldos por pagar | Puente |
|---|---|---|---|
| La apertura nueva (Bancos olvidó el cheque) | 3,206.80 más | 0, el contador lo tenía pagado | Haber 3,206.80 |
| Como está el diseño | Bien | **0: falta la deuda** | Queda descuadrada |
| Correcto: Debe transitoria 3,206.80 / Haber Sueldos 3,206.80 | Bien | 3,206.80 por pagar | Se salda con Debe Puente / Haber transitoria |

- **Regla por línea:** el banco sin inverso es retroactivo. Las cuentas del contador van **siempre por fecha**.
- **Alcance:** pago, retiro, reintegro, anticipo y pago de retenciones.
- **Texto:** «Se salda contra Puente de apertura».

| Anulado sin inverso | Partida |
|---|---|
| Después de armar | Debe Banco / Haber Sueldos, como dice el diseño |
| De F en adelante y antes de armar, o al rearmar | Debe transitoria / Haber la cuenta del contador |
| Antes de F y antes de armar | Ninguna |

**Ojo al programar:** hoy `laTraeTodavia` decide con una sola clase por evento. Con `sin_inverso` sale antes de mirar las líneas. No basta con cambiar `claseDeLaLinea`.

### A-2. Registrado tarde, anulado y rearmado: las cuentas del contador no llevaban ese saldo

El paso 3 vuelve a asentar la contraria completa. Pero lo registrado tarde nunca estuvo en la partida del contador.

| Caso, con la partida del contador sin cambios | Con el diseño | Correcto |
|---|---|---|
| Planilla de enero aprobada el 10/02, anulada el 10/03 y rearmada | Sueldos queda **deudora** en 3,206.80, cuotas en 700, ISR en 50 y retenciones en 300 | **Ninguna partida** (Planilla también olvidó las provisiones) |
| Pago de enero registrado tarde, anulado con inverso y rearmado | Sueldos queda en **6,413.60** | Debe Banco 3,206.80 / Haber transitoria 3,206.80, contra Puente. Sueldos queda en 3,206.80 |
| Abono de Q200 por depósito, igual | La cuenta por cobrar sube a 700 en vez de 500 | Debe transitoria 200 / Haber Banco 200 |
| Deuda de Q500, igual | La cuenta por cobrar baja 500 de más | Ninguna |

- **Regla:** si la anulación fue anterior al armado vigente y el alta tuvo partida propia que el rearme anuló, solo va la línea de Bancos, contra la transitoria. Es el mismo criterio que ya se aprobó en r2b.
- **Por tipo de registro:**
  - **Con inverso en Bancos** (pago, retiro, anticipo, abono, reintegro, pago de retenciones, declaración e ISR): banco contra transitoria.
  - **Sin banco** (planilla, deuda, ajuste mínimo y traslado): se anulan la original y su reversa, y no queda nada.
  - **Traslado:** ya está en la lista de altas que se anulan y necesita la misma regla.
- **Si se anula después del rearme**, vale la regla normal: el contador ya debió incluirlo.
- **Prueba 11:** debe decir «con la partida del contador sin cambiar».

### A-3. El texto de la caja general está incompleto (C-2)

Mandar la caja a la transitoria es correcto. Falta distinguir si el dinero **volvió** o **nunca salió**. Pago anulado de Q3,206.80:

| Qué pasó | El contador salda |
|---|---|
| El dinero volvió a la caja después del inicio (aunque la apertura fuera por conteo) | Debe Caja / Haber transitoria |
| Nunca salió y la apertura ya traía la caja rebajada | Debe Caja / Haber transitoria |
| Nunca salió y la caja se tomó por conteo (el dinero ya estaba contado) | Debe cuenta de patrimonio de la apertura, o ajustes de ejercicios anteriores / Haber transitoria |

Texto propuesto: «Se salda contra la caja si el dinero volvió después del inicio o si la apertura ya la traía rebajada. Si nunca salió y la caja se tomó por conteo, contra la cuenta de patrimonio usada en la apertura o contra ajustes de ejercicios anteriores».

En el abono en efectivo es al revés: «si el dinero se devolvió… / si nunca entró…».

### A-4. Aviso al contador (`AVISO_SIN_AUXILIAR`)

Además de lo que propone el diseño, agregar:
- La provisión de cuotas omitidas.
- «Ponga los saldos como estaban el día anterior al inicio, aunque después se haya anulado algo». Sin esto puede poner el saldo ya corregido y se duplicaría.
- «Si arma otra vez la apertura, agregue a su partida lo de Planilla que se registró tarde y sigue vigente».

### A-5. Textos de la transitoria

| Línea | Texto |
|---|---|
| Mano de obra de producción o por asignar | «Se salda contra la cuenta donde quedó ese costo (siembra, producto, inventario o costo) o, si ya pasó a resultados de otro ejercicio, contra ajustes de ejercicios anteriores» |
| Especie entregada | «Se salda contra la cuenta que se abonó al entregarla» |
| Recuperación de daños y redondeo a favor | El que ya existe para otros ingresos |
| Provisiones, al rearmar | «Se salda contra Puente de apertura», correcto |

## 2. Partidas rehechas

**Cifras del ejemplo:**

| Concepto | Cálculo | Monto |
|---|---|---:|
| IGSS laboral | 4.83 % de 4,000 | 193.20 |
| IGSS patronal | 10.67 % de 4,000 | 426.80 |
| IRTRA e INTECAP | 1 % cada uno | 40 + 40 |
| Neto | 4,250 − 193.20 − 50 − 300 − 500 | 3,206.80 |
| Provisiones | 333.33 + 333.33 + 166.67 | 833.33 |
| Gasto | 4,250 + 506.80 + 833.33 | 5,590.13 |

**El ISR de Q50 es ilustrativo.** Con ese sueldo la ley daría cerca de Q2.84 al mes: (51,000 − 48,000 − 2,318.40) × 5 % ÷ 12. Las pruebas de API no deben esperar 50.00 ni 3,206.80 si el sistema calcula el ISR. Con 2.84, el neto sería 3,253.96.

**Planilla anulada.** La tabla del diseño confunde al poner −500 en el Haber. Debe quedar así:

| Cuenta | Debe | Haber |
|---|---:|---:|
| Sueldos por pagar | 3,206.80 | |
| Cuotas (193.20 / 426.80 / 40 / 40) | 700.00 | |
| ISR de asalariados | 50.00 | |
| Retenciones (reservada) | 300.00 | |
| Provisiones | 833.33 | |
| Cuentas por cobrar (revive el anticipo) | 500.00 | |
| Transitoria, una línea por concepto | | 5,590.13 |
| **Suma** | **5,590.13** | **5,590.13** |

**Cómo se salda la transitoria:**

| Situación | Partida del contador |
|---|---|
| Mismo ejercicio | Debe transitoria 5,590.13 / Haber gasto 5,590.13 |
| Otro ejercicio (gasto de 2027, anulada el 10/03/2028) | Debe transitoria 5,590.13 / Haber ajustes de ejercicios anteriores 5,590.13 |
| Rearmada o anulada antes de armar (saldo neto 4,756.80) | La de arriba, **más** Debe Puente 833.33 / Haber transitoria 833.33 |
| La planilla se volvió a hacer y su gasto cayó en el año actual | Debe transitoria / Haber ese mismo gasto, hasta su monto; solo la diferencia va a ajustes |

Las demás:

| Se anula | Dictamen | En otro ejercicio |
|---|---|---|
| Pago por banco: Banco 3,206.80 / Sueldos 3,206.80 | Correcto | Igual: solo balance |
| Pago con efectivo de retiro; retiro abierto | Correcto | Igual |
| Pago en efectivo con entrega deshecha (3,000 − 1,000 = 2,000) | Correcto | Transitoria según A-3 |
| Abono, reintegro y anticipo | Correcto, con A-1 y A-2 | Igual |
| Deuda de 500 más aumento de 200 | Correcto: préstamos baja 700 | La reversa del aumento va a **ajustes 200**, no a recuperación de daños. Los 500 de la transitoria se saldan contra ajustes |
| Condonación | Correcto: sin partida | Igual |
| IGSS: Banco 720 / cuotas 700 y transitoria 20 | Correcto | Los 20, contra ajustes |
| IGSS con redondeo de 0.05, sin recargos | Debe Banco 699.95 y transitoria 0.05 / Haber cuotas 700 | Los 0.05, contra ajustes |
| IGSS con recargos y redondeo | Debe Banco 719.95 y transitoria 0.05 / Haber cuotas 700 y transitoria 20 | Igual, contra ajustes |
| Ajuste mínimo: cuotas 60 / transitoria 60 | Correcto | Los 60, contra ajustes |
| ISR: Banco 50 / ISR por pagar 50 | Correcto | Igual |
| Pago y traslado de retenciones | Correcto | Igual |
| Finiquito: la provisión vuelve al Haber; lo liberado, Debe transitoria | Correcto | Lo liberado, contra ajustes |

**Cierre de febrero:** la diferencia de 833.33 en provisiones es correcta y se explica. No se debe cambiar la fecha de la partida para ocultarla.

## 3. Confirmaciones

- **C-1: sí.** Las cuentas del contador van a su cuenta, solo en eventos `planilla.*`, con A-1 y A-2. Mandarlas a la transitoria dejaría Sueldos deudora al volver a pagar.
- **C-2: sí**, con el texto de A-3.
- **Tres eventos agregados:** correctos y necesarios.
- **Sumar todas las altas de la deuda:** correcto. Corrige un error que ya existe.
- **Ajuste mínimo en `FECHAN_EL_REGISTRO`:** correcto. Si el pago se anula con una fecha atrasada, las dos partidas pueden caer en meses distintos. Solo se anota.
- **Embargo:** conservar tercero, reserva y descripción. El saldo contrario por persona también puede salir en sueldos y cuentas por cobrar si el contador puso solo el total. El mayor cuadra.

## 4. Ley y norma

| Tema | Qué dice | Tipo |
|---|---|---|
| Error de otro ejercicio | Si es significativo, se corrige de forma retroactiva y no en el resultado del año (sección 10, párrafo 10.21). Si no lo es, puede ir al resultado actual. Lo decide el contador, por eso la transitoria es correcta | NIIF para las PYMES |
| Edición | La tercera rige para ejercicios desde el 01/01/2027. No cotejé la numeración nueva: los textos no deben citar párrafos | NIIF |
| Sueldos deducibles | No se deducen sin la planilla presentada al IGSS (Decreto 10-2012, art. 23 f) | Ley, por fuente secundaria |
| ISR retenido de más | El patrono lo devuelve al trabajador y lo informa a la SAT (art. 79) | Ley, por fuente secundaria |
| ISR anual ya declarado | La partida no corrige la declaración; se evalúa rectificar (Código Tributario, art. 106) | Ley |
| Planilla del IGSS ya presentada | Anularla en Arrancar no la corrige en el IGSS | Práctica |
| Declaración o ISR que **sí se pagó** | No se anula el pago: el dinero salió del banco. Lo pagado de más es un saldo por reclamar o compensar. Anular es solo para un pago mal registrado | Mi opinión |

Conviene una línea de ayuda al anular declaraciones e ISR: «Anule solo si el pago no salió del banco. Esto no corrige lo presentado en el IGSS ni en la SAT».

**Límite:** no pude leer el texto oficial del Decreto 10-2012 ni del Acuerdo 1421 del IGSS. Las partidas no dependen de ellos. Ningún texto de pantalla debe citar artículos.

## 5. Preguntas de producto (`representante-del-usuario`)

**P-1. Período terminado antes de E.** Recomiendo **a) rechazar** si `hasta` es anterior a E.
- Evita pagar o declarar dos veces y quita de raíz el caso del reparto.
- Aplica a la planilla ordinaria, la de vacaciones y el finiquito. En Bono 14 y aguinaldo cuenta la fecha de devengo, no el inicio del período de la prestación.
- Lo ya registrado no se toca y se puede anular.
- Mensaje: «Este período terminó antes del inicio de la empresa en Arrancar (dd/mm/aaaa). Lo ya pagado va en los saldos iniciales. Si todavía debe esos sueldos, su contador los pone en la apertura y se pagan desde Bancos contra Sueldos por pagar».
- **Costo:** si E cae a mitad de mes, la quincena anterior no entra y la declaración del IGSS y el ISR de ese mes se completan fuera. Hay que avisarlo.

**P-2 (nueva). Mover E hacia adelante cuando ya hay planillas aprobadas anteriores a la fecha nueva.** Hoy Planilla no lo impide y volvería el mismo caso. Recomiendo rechazarlo y decir cuántas son. Va con P-1, en el commit 5.

## 6. Pruebas que se agregan o cambian

1. **Cheque sin inverso:** después de armar; entre F y armar; rearmado (Sueldos en 3,206.80 y la puente se salda); y antes de F (ninguna). Repetir con anticipo y retiro. **Reemplaza la prueba 10.**
2. **Registrado tarde, anulado y rearmado**, con la partida del contador sin cambiar: planilla, pago, abono, deuda y traslado. Dos rearmes dan lo mismo.
3. **Registrado tarde, rearmado y anulado después:** regla normal.
4. **Deuda con aumento y ejercicio cerrado:** ajustes 200, préstamos 700.
5. **F = 01/01/2028 con una planilla de diciembre de 2027:** sin tocar resultados de 2028.
6. **Declaración con recargos y redondeo a la vez.**
7. **Textos** de la caja en pago y en abono.

## 7. Casos raros de la sección 8

De acuerdo con dejarlos en salida manual, con un cambio: «Pago sin banco registrado tarde, anulado y rearmado» deja de ser excepción. Con A-2 no queda partida, que es lo correcto.

Revisar la demo antes de unir sí es condición.

**Para unir:** A-1 a A-5 y las pruebas de la sección 6. Los commits 1 a 4 no esperan a P-1 ni a P-2. Al terminar conviene que yo relea A-1 y A-2 ya programados.

**Fuentes**
- [IFRS, tercera edición](https://www.ifrs.org/content/dam/ifrs/shop/main/2025/spanish/es-ifrs-for-smes-a4-one-pager.pdf)
- [Concepto 705 de 2018 sobre el 10.21 (Colombia, orientativo)](https://accounter.co/normatividad/conceptos/correccion-de-errores-concepto-705-de-2018)
- [Deloitte 23-03, art. 23 f](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/Tax%20Alert%2023-03.pdf)
- [Deloitte 23-05, art. 79](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/Tax%20Alert%2023-05.pdf)
- [Decreto 10-2012, PDF no leído](https://www.icnl.org/wp-content/uploads/leydeacttrib.pdf)
- [Código Tributario, art. 106, citado según el dictamen anterior de `diseno-contabilidad.md`](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91))
- [Acuerdo 1421 del IGSS, solo el resumen](https://gt.vlex.com/vid/acuerdo-no-1421-reglamento-743853353)

Las tasas del IGSS y la fórmula del ISR son de mi conocimiento profesional; no las cotejé hoy en una fuente.

**Veredicto: correcto con ajustes (A-1 a A-5).**

## 3. Diseño corto

# CT-ORI-p: diseño corto (Planilla)

Leí el código y los documentos. No corrí pruebas, no consulté la base y no cambié archivos. Los montos están calculados a mano.

**Siglas.** E = inicio de la empresa. F = inicio de la contabilidad. Transitoria = `apertura_por_regularizar`. «Recogido» = anterior a F y ya incluido en la apertura.

Rutas bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/contabilidad/`. Abreviaturas: `dom/` = `dominio/hechos/`, `app/` = `aplicacion/casos-uso/hechos/`.

## 1. En resumen

- El motor de h1 ya hace casi todo: fecha, reversa de lo posterior, rearme, lo reservado y el cierre. Falta decirle a qué cuenta va cada línea de Planilla y registrar sus altas.
- **Sin migraciones, permisos, configuración, Excel, RLS ni eventos nuevos.**
- **No basta con sumar las altas a la lista.** Hay cuatro trampas que darían cifras malas:
  1. **Cuentas del contador.** Sueldos, cuotas, ISR, retenciones y cuentas por cobrar están hoy como «de nadie» e irían a la transitoria. Al volver a pagar, Sueldos por pagar quedaría deudora.
  2. **Deuda por daños con aumento.** El motor toma solo la última alta. Con Q500 en enero y un aumento de Q200 en febrero, anular reversa solo Q200. Los Q500 quedan para siempre **y sin aviso** (ya pasa hoy).
  3. **Entrega deshecha antes de F.** Un pago en efectivo de Q3,000 con una persona de Q1,000 quitada antes de F saldría por Q3,000 y no por Q2,000.
  4. **Provisiones.** Planilla olvida la planilla anulada en todos los cortes; el resto de la partida va por fecha. La clase tiene que ir por línea, como en r2b.

## 2. Regla: a dónde va cada línea

| Línea | Va a | Por qué |
|---|---|---|
| `cuenta_bancaria` | Su cuenta | La informa Bancos |
| Las cuatro `provision_*` | Su cuenta si se anuló después de armar; si no, transitoria | Las informa Planilla y son retroactivas |
| `sueldos_por_pagar`, `cuotas_de_seguridad_social_por_pagar`, `isr_de_asalariados_por_pagar`, `retenciones_a_terceros_por_pagar`, `provision_cuotas_omitidas`, `cuentas_por_cobrar_a_empleados`, `prestamos_y_deudas_de_empleados`, `efectivo_para_planilla` | **Su cuenta**, como ya se hace con el IVA | Las puso el contador en su partida. Lo que viene después (pagar otra vez, descontar, liquidar el retiro) usa esas mismas cuentas |
| `caja_general_de_planilla` | **Transitoria** | §37.25, 5 de Planilla: si la caja se tomó por conteo, cargarla contaría el dinero dos veces |
| Gasto, mano de obra, `recuperacion_de_danos`, `perdidas_no_deducibles`, `otros_ingresos`, especie, ajustes de neto | Transitoria | Nunca al resultado del año |

- Vale **solo para eventos `planilla.*`**. Caja chica, Cuentas por pagar y Cuentas por liquidar siguen mandando `cuentas_por_cobrar_a_empleados` a la transitoria (r1 y r2).
- Antecedentes en `diseno-planilla.md`: A9 (línea 17050) espera Debe banco o caja / Haber retenciones. PL-8g ya abona directo la cuenta por cobrar.

## 3. Partidas con cifras

Ejemplo: E 01/01/2027, F 01/02/2027, armada el 05/02 y anulada el 10/03.

| Se anula (recogido) | Debe | Haber |
|---|---|---|
| **Pago por banco** | Banco 3,206.80 | Sueldos por pagar 3,206.80, por persona |
| Pago con efectivo de un retiro | Efectivo para planilla 3,206.80 | Sueldos 3,206.80 |
| Pago en efectivo sin banco | Transitoria 3,206.80 | Sueldos 3,206.80 |
| El mismo por 3,000, con 1,000 deshechos antes de F | Transitoria 3,000; Sueldos 1,000 | Sueldos 3,000; transitoria 1,000 (neto 2,000) |
| **Retiro** abierto sin pagos | Banco 5,000 | Efectivo para planilla 5,000 |
| **Abono** por depósito | Cuentas por cobrar, o Préstamos y deudas, 200 | Banco 200 |
| Abono en efectivo | Cuentas por cobrar, o Préstamos y deudas, 200 | Transitoria 200 |
| **Reintegro** por banco | Banco 150 | Rol de origen 150 (cuenta por cobrar, deuda o retenciones) |
| Reintegro en efectivo | Transitoria 150 | Rol de origen 150 |
| Reintegro con la planilla | Sin partida, como hoy | |
| **Deuda por daños**, 500 recogidos y 200 de aumento en febrero | Transitoria 500, más la reversa: Recuperación de daños 200 | Préstamos y deudas 500 y 200 |
| **Condonación** | Sin partida: nunca la tuvo. Anularla resuelve el pendiente | |
| **Declaración del IGSS**: 700 de cuotas y 20 de recargos | Banco 720 | Cuotas 700 por llave (193.20, 426.80, 40, 40); transitoria 20 |
| La misma, con 0.05 de redondeo a favor | Además, transitoria 0.05 | Banco entrega 0.05 menos |
| Ajuste a la cuota mínima, 60 | Cuotas (`ajuste_minimo`) 60 | Transitoria 60 |
| **Pago de ISR** | Banco 50 | ISR de asalariados 50 |
| **Anticipo anulado desde Bancos** | Banco 500 | Cuentas por cobrar (A) 500 |
| Entrega de anticipo de un retiro marcada por error | Efectivo para planilla 500 | Cuentas por cobrar (A) 500 |
| Pago de retenciones | Banco 300 (sin Bancos, transitoria) | Retenciones 300 |
| Traslado de retenciones quitado | Retenciones (orden que recibió) 400 | Retenciones (orden que perdió) 400 |

Agrego tres eventos que la fila no nombra:
- **Ajuste mínimo:** se anula junto con la declaración; sin él quedaría a medias.
- **Pago de retenciones y traslado quitado:** es una línea de la tabla para cada uno, con las mismas cuentas.

**Planilla anulada.** Salario 4,000 y bonificación 250, de administración:

| | Debe | Haber |
|---|---:|---:|
| Sueldos por pagar | 3,206.80 | |
| Cuotas del IGSS, IRTRA e INTECAP | 700.00 | |
| ISR de asalariados | 50.00 | |
| Retenciones (embargo, reservada) | 300.00 | |
| Provisiones (333.33 + 333.33 + 166.67) | 833.33 | |
| Cuentas por cobrar (anticipo que descontaba) | | -500.00, es decir, Debe 500.00 |
| Transitoria, una línea por concepto | | 5,590.13 |

- El Debe suma 5,590.13 con los 500.00 de cuentas por cobrar.
- **Anulada de F en adelante pero antes de armar, o al rearmar:** la apertura ya no trae esas provisiones. Los 833.33 van a la transitoria, con el texto «Se salda contra Puente de apertura». La transitoria queda en 4,756.80 al Haber.
- **Con pago y planilla anulados:** Sueldos queda en 0 (3,206.80 entra y sale). Planilla ya exige anular antes los pagos y la declaración.
- **Finiquito:** lo cargado a la provisión vuelve al Haber de la provisión.
- **Mano de obra de campo:** la transitoria se compensa con la contraria de `cultivos.costo_de_planilla_anulado`, que ya existe.

## 4. Situaciones

**Fecha**
- El día de la anulación, nunca antes de F. El ajuste mínimo trae la fecha del devengo, así que entra en `FECHAN_EL_REGISTRO`.
- **Mes cerrado:** primer día abierto. No hay veto, porque no hay partida propia que anular.
- **Ejercicio cerrado:** no toca resultados. El contador salda la transitoria contra ajustes de ejercicios anteriores.

**Cheque anulado sin inverso**
- Después de armar, lleva partida.
- Antes de armar o al rearmar, ninguna, porque Bancos ya lo olvidó.
- Abonos, declaraciones e ISR son notas y Bancos siempre les pone inverso. **No hace falta agregar `anulacionEnBancos` a esos contratos.**

**Cuadratura de un mes intermedio**
- Febrero difiere en 833.33 en provisiones y el cierre lo explica, si `claseDeLaLinea` las declara retroactivas.

**Eventos ya emitidos**
- Los `con_error` con `anulacion_de_lo_recogido_por_revisar` se asientan solos al reprocesar o al rearmar. Los montos salen del evento guardado.
- Los marcados como resueltos no se tocan.
- **Riesgo:** una partida manual ya hecha y sin marcar como resuelta se duplicaría. Revisar la demo antes de unir, como en r1.
- Una deuda con aumento anulada antes de este paso quedó `contabilizado` y no se corrige sola. Buscarla en la demo.

**Embargos (reservado)**
- La línea de retenciones va siempre a su cuenta, con su tercero y su `reserva`. Nunca pasa a la transitoria, así que no se pierde.
- Conservar la descripción «Retención judicial»: `candidata()` hoy la borra.
- Glosas y motivos ya son neutros, y el pendiente de Planilla ya omite el monto.
- Límite que ya existe: la apertura trae los embargos en un total sin nombres, así que el auxiliar por orden puede quedar con saldo contrario. La cuenta cuadra.

**Módulo apagado**
- Planilla apagada al armar: las provisiones van a la transitoria con «Planilla no informó este saldo…».
- Bancos apagado al armar: su línea va a la transitoria.

**F = E**
- Lo registrado desde E se deshace como hoy. La excepción son los períodos de planilla anteriores a E (P-1).

## 5. Cambios y orden (un commit cada uno)

1. **Reglas por línea**
   - Nuevo `dom/reglas/planilla-recogida.ts`: envuelve `candidatasDeLoRegistrado` y marca las cuentas del contador y las provisiones fuera de su cuenta.
   - `dom/partida-contraria.ts`: dato opcional `enSuCuenta` en la candidata.
   - `dom/auxiliares-de-la-apertura.ts`: las cuatro provisiones pasan de «paso pendiente» a `planilla`.
   - `dom/modulos-que-informan.ts`: nombre «Planilla».
   - `dom/anulaciones-de-lo-recogido.ts`: `claseDeLaLinea` para las provisiones de `planilla.planilla_anulada`, y la fecha del ajuste mínimo.
   - `app/contrarias-de-lo-recogido.ts`: las altas de Planilla.
   - `dom/recogida-de-lo-registrado.ts`: textos de la caja y de la recuperación de daños.
2. **Qué trajo la apertura** (`app/lo-recogido-por-la-apertura.ts`)
   - Sumar todas las altas recogidas de `planilla.deuda_registrada`, aunque la última tenga partida propia.
   - Sumar `planilla.entrega_de_pago_deshecha` igual que el recálculo de Inventarios.
3. **Registrado tarde, anulado y rearmado** (`dom/altas-que-se-anulan.ts`)
   - Solo con inverso: pago, retiro, anticipo, reintegro y pago de retenciones.
   - Siempre: planilla, abono, deuda, declaración, ajuste mínimo e ISR.
   - Sin esto, al rearmar queda la reversa sola y descuadra banco o provisiones.
4. **Aviso al contador y documentos**
   - `AVISO_SIN_AUXILIAR` de Planilla suma lo que deben los trabajadores y el efectivo retirado sin pagar ni liquidar. Sin eso, el contador podría omitirlos.
   - Marcar el paso en los dos diseños y en la bitácora.
5. **Solo si se aprueba P-1:** el rechazo en Planilla.

La auditoría es la que ya deja el motor.

## 6. Pruebas

**Unitarias**
1. Una por fila de la sección 3, con las cuentas exactas.
2. Planilla anulada después y antes de armar (5,590.13 y 4,756.80), y finiquito.
3. Deuda: solo alta; alta y aumento recogidos (700); alta recogida y aumento con partida propia.
4. Pago con una entrega deshecha antes de F y con una después.
5. El embargo conserva tercero, reserva y descripción. El faltante de Caja chica y de Cuentas por liquidar sigue yendo a la transitoria.
6. Condonación: sin partida y el pendiente resuelto.
7. El ajuste mínimo usa el día de la anulación.

**API, con PostgreSQL**

8. Recorrido completo: se anulan pago, declaración y planilla. Sueldos, cuotas y provisiones cuadran; el cierre de febrero explica 833.33.
9. Rearmar: mismos saldos en banco y sueldos; las provisiones, sin contraria en su cuenta. Dos rearmes seguidos, una sola vez.
10. Cheque sin inverso: después de armar, antes de armar y rearmado.
11. Pago registrado tarde, anulado con inverso y rearmado.
12. Anticipo anulado desde Bancos. Las pruebas de PL-8g siguen igual.
13. Mes de marzo cerrado, y anulación en otro ejercicio sin tocar resultados.
14. Embargo: quien no tiene `planilla.embargos.ver` no ve al beneficiario en la ficha, el auxiliar ni la exportación.
15. Un `con_error` anterior se asienta al reprocesar; uno resuelto a mano no cambia.
16. F = E: se deshace la partida propia, sin transitoria.
17. Pagar otra vez después de anular: Sueldos por pagar queda en 0.

## 7. Por confirmar

**`contador-guatemala`, antes de programar**
- **C-1.** Que las cuentas del contador vayan a su cuenta y no a la transitoria. Recomiendo sí. Precisa, solo para Planilla, la regla de r1 sobre cuentas por cobrar a empleados.
- **C-2.** Que la caja general vaya a la transitoria. Recomiendo sí. Texto: «Se salda contra la caja si la apertura ya la traía rebajada; si se tomó por conteo, contra la cuenta de patrimonio usada en la apertura o contra ajustes de ejercicios anteriores».

**`representante-del-usuario`**
- **P-1.** Su respuesta del 2026-12-26 pide definir qué hace Planilla con un período terminado antes de E. Hoy `CrearPlanilla` lo acepta.
  - **a) Rechazar** si el período termina antes de E. Es la recomendada: el código ya dice que lo anterior «se pagó fuera del sistema», para eso están los saldos iniciales, y elimina el caso del reparto de CT-ORI-q.
  - **b) Avisar** y dejar el reparto con salida manual.
  - Con a), la prueba del reparto es que la planilla se rechace. Con b), que quede `con_error` y se pueda resolver. Los commits 1 a 4 no dependen de esto.

## 8. Raro, con salida manual

**Visible en la bandeja** (partida del contador y «Marcar como resuelto»)
- Anticipo en efectivo que «no salió»: conserva su pendiente propio de PL-8g.
- Pago en efectivo que salió del dinero guardado: la anulación de esa salida (`salida_de_valores_anulada`) queda `con_error`.
- Reparto de la bolsa común de un período anterior a E, hasta resolver P-1.

**No sale en la bandeja; solo anotado**
- Condonación resuelta con partida manual y luego anulada: Contabilidad la deja `sin_partida`. El único aviso es el de Planilla al anular («Si su contador hizo una partida a mano… hay que reversarla»). Si se quiere en la bandeja, es un cambio pequeño en `app/resolutor-de-pendientes.ts`.
- El contador usó en su apertura una cuenta distinta del enlace de hoy: quedan dos cuentas con saldo contrario, y rearmar no lo corrige. Se arregla con una partida.
- Pago sin banco registrado tarde, anulado y rearmado: queda la reversa contra la caja y no contra la transitoria.
- Política de provisiones apagada o encendida entre el devengo y F.

## Lo que quedó anotado al aprobar (2026-12-31)

- Pendiente: Antes de unir: revisar la demo (partidas manuales sin marcar como resueltas, que se duplicarían, y deudas con aumento ya anuladas).
- Pendiente: Antes de unir: que contador-guatemala relea A-1 y A-2 ya programados.
- Pendiente: Sin prueba propia: deuda con aumento con ejercicio cerrado, inicio contable en 2028 con planilla de 2027, mes cerrado, un con_error anterior que se asienta al reprocesar, y cheque sin inverso con anticipo y con retiro (comparten la regla probada con el pago).
- Pendiente: Pruebas que pidió el representante y no hice: el reparto anterior que queda con_error y se resuelve, y anticipos y deudas anteriores al inicio de la empresa. La deuda por daños se fecha el día en que se registra; con la parte contable, anular un anticipo recogido deja partida contra la transitoria.
- Pendiente: Después: aviso en la bandeja de una condonación resuelta a mano y luego anulada.
- Pendiente: Después: avisar al anular una ordinaria cuyo complemento de vacaciones ya se aprobó (anotado en la revisión de PL-COM-e, no se pidió).
- Pendiente: El coordinador debe borrar las bases de pruebas: BD_PRUEBAS=t_ctorip npm run bd:limpiar-pruebas -w servidor.
- Pendiente: `contador-guatemala` debe releer A-2 con el criterio corregido (la partida del alta seguía viva al anular). Ya estaba pendiente releer A-1 y A-2 y revisar la demo antes de unir.
- Pendiente: Quedan sin borrar las bases de prueba con prefijo `t_ctorip`; las limpia el coordinador.
- Pendiente: Falta que contador-guatemala confirme el criterio (sin armado entre la anulación de la partida y la del documento), junto con la relectura de A-1 y A-2; su regla escrita no cubre este caso.
- Pendiente: Al unir, revisar que el número 0050 de la migración de Contabilidad no choque con otra rama.
- Pendiente: Sin prueba propia de API: el pago con inverso posterior al inicio (banco contra la transitoria) anulado con la carga reabierta. Lo cubre el mismo criterio que usan la planilla y el pago probados.
- CONFIRMACIÓN, no es un defecto. El hallazgo medio quedó corregido en su causa. `registradoTarde` (servidor/src/modulos/contabilidad/dominio/hechos/momento-de-la-apertura.ts) ya no mira si la partida seguía viva. Mira si hubo un armado entre la anulación de esa partida y la del documento. Se apoya en `inicios.armadas_en` (migración 0050), que cancelar no borra y que también guarda el armado sin líneas. Lo usan `lo-recogido-por-la-apertura.ts` y `salida-de-la-apertura.ts`, y el doble de pruebas devuelve el mismo dato. Lo leí en el código; no corrí pruebas.
- CONFIRMACIÓN. Casos rehechos a mano con el código. (1) Planilla tardía, reabrir, anular, cerrar: sin partida; Sueldos, cuotas, ISR y retenciones quedan en 0, no deudoras en 3,206.80 / 700 / 50 / 300. (2) Pago tardío igual, con inverso: Debe Banco 3,206.80 / Haber transitoria 3,206.80, contra Puente; con cheque sin inverso, nada. (3) Anticipo tardío a otra persona: sin Caja 500 / Cuentas por cobrar 500. Con «no salió»: sin pendiente. (4) Tardía, rearmada, reabierta, anulada y cerrada: contraria completa, porque el contador ya la tenía. (5) Tardía y anulada antes de reabrir: nada. (6) Tardía, rearmada y anulada después del armado vigente: regla normal. (7) Cheque sin inverso de lo recogido a tiempo: después de armar, Debe Banco / Haber Sueldos; al rearmar, Debe transitoria / Haber Sueldos 3,206.80. Todo concuerda con A-1 y A-2.
- CONFIRMACIÓN. Como contador confirmo el criterio que `diseno-contabilidad.md` deja pendiente en «CT-ORI-p hecho»: es «registrado tarde» si el rearme anuló la partida del alta y no hubo ningún armado entre esa anulación y la del documento. También quedan releídas A-1 y A-2 ya programadas. Falta quitar del documento esa frase y el pendiente de la relectura. Revisar la demo antes de unir sigue siendo condición del dictamen.
- CONFIRMACIÓN. Las pruebas fallarían sin el arreglo: `contabilidad-planilla-registrada-tarde.api.prueba.ts` (planilla, pago con cheque y la que un armado anterior ya pasó al contador), el último caso de `planilla-pl8g-anterior-al-inicio.api.prueba.ts` (anticipo a otra persona) y `momento-de-la-apertura.prueba.ts` (la regla sola).
- Caso vecino sin cubrir, para anotar. Una planilla anterior al inicio contable que se registra Y se anula con la carga reabierta, habiendo ya un armado anterior. Nunca tuvo partida, así que `partidaAnuladaEn` es nula, `registradoTarde` da falso y al armar sale la contraria completa: Sueldos deudora en 3,206.80, sin aviso. El contador no la habría puesto, porque su partida es del primer armado y la planilla ya no está vigente. No lo subo a medio porque cumple la letra del dictamen («de F en adelante y antes de armar») y exige registrar y anular dentro de la misma reapertura. Arreglo sugerido: si el alta ocurrió después del primer armado y no tuvo partida, usar su `ocurridoEn` en lugar de `partidaAnuladaEn` y buscar un armado entre esa hora y la anulación. En la primera carga, sin armado anterior, la regla no cambia.
- El pago con inverso en Bancos anulado con la carga reabierta no tiene prueba de punta a punta: la de API usa un cheque que Bancos deja en cero. Lo cubren por separado la prueba de la regla del momento y la de «solo el banco contra la transitoria» en `contrarias-de-planilla.prueba.ts`. El «no salió» con la carga reabierta tampoco tiene prueba propia; pasa por el mismo retorno que «a otra persona».
- La migración 0050 solo puede rescatar el armado vigente. En una empresa que ya se hubiera rearmado antes de migrar, o que esté con la carga reabierta al migrar, lo registrado tarde que el contador ya agregó se tomaría como nunca puesto y no saldría su contraria. Sin clientes no afecta; conviene mirarlo al revisar la demo.
- Hallazgo de la ronda: corregido en su causa. El inicio guarda cada armado en `armadas_en` (migración 0050), también los que no dejaron líneas. `registradoTarde` mira si hubo algún armado entre la anulación de la partida del alta y la del documento. Lo usan los dos caminos: lo-recogido-por-la-apertura.ts y salida-de-la-apertura.ts. Lo comprobé leyendo el código, sin correr pruebas. Fallarían sin el arreglo los casos de momento-de-la-apertura.prueba.ts y, en contabilidad-planilla-registrada-tarde.api.prueba.ts, los de planilla y de pago con cheque. El tercer caso de la API (rearmada antes) protege el criterio contrario: la contraria completa.
- El anticipo a otra persona o que no salió, registrado tarde y anulado con la carga reabierta, no tiene prueba de punta a punta, aunque el hallazgo la pedía. Solo lo cubre salida-de-la-apertura.prueba.ts con dobles, y su contexto no trae `armadosDeLaApertura`: no prueba por ese camino el caso con un armado en medio ni la anulación antes de armar.
- Falta que contador-guatemala confirme el criterio de «registrado tarde», junto con A-1 y A-2. El propio diseño (docs/modulos/diseno-contabilidad.md) lo deja anotado como pendiente.
- La migración 0050 solo recupera el armado vigente. Si una empresa ya había rearmado, o tiene la carga reabierta al migrar, sus armados anteriores se pierden y algo que el contador ya había agregado podría tomarse como registrado tarde. Sin clientes todavía, no tiene efecto práctico.
- `inicioADto` (aplicacion/casos-uso/inicio/dependencias-de-inicio.ts) devuelve todas las propiedades menos `empresaId`, así que `armadasEn` sale en la respuesta del inicio aunque `InicioDto` no lo declara. No es un dato sensible; conviene excluirlo o declararlo.
- El comentario de `registradoTarde` en dominio/hechos/reglas/planilla-recogida.ts y el de salida-de-la-apertura.ts todavía dicen solo que «el rearme anuló su partida». No mencionan la condición nueva de que no haya habido un armado en medio.
