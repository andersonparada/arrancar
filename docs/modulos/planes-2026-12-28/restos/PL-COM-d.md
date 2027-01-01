# Dictamen laboral PL-COM-d: asueto de la comisión, divisor, vacaciones y finiquito

Dictamen de `abogado-laboral-guatemala` (2026-12-31). Lo programado y las decisiones están en
`docs/modulos/diseno-dia-de-la-cuadrilla.md`, «PL-COM-d: cómo quedó».

**Veredicto: correcto con ajustes.** La fórmula base sirve (comisión ÷ días trabajados, más su sexta parte). Fallan el período, el divisor del mixto y el finiquito.

Revisé el código por lectura y no corrí pruebas.

**Tres hallazgos que los restos no traían**
1. **Solo comisión tiene el mismo error de período, y sin aviso.** `avisos-de-comision.ts` (línea 33) solo avisa si hay sueldo o jornal. A esa persona el asueto se le paga siempre, así que hoy puede salir en Q0 sin que nadie lo note.
2. **El goce «con su sueldo» también paga de menos a quien hace horas extra.** El art. 134 promedia lo ordinario y lo extraordinario, pero el bloqueo solo mira comisiones (`faltaElComplemento`, `diario-del-goce.ts`, línea 96).
3. **En planilla semanal la ley nombra la semana anterior al asueto.** El sistema usa la misma semana.

## Fuentes

Leí resúmenes y fragmentos, no el texto íntegro ni el Diario de Centro América. Los 88, 92, 93, 126, 129 y 134 coinciden en dos copias: [Jurista](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-129) y la [edición del MINTRAB con ASIES y REAL CARD en WIPO Lex](https://www.wipo.int/wipolex/es/text/493787), de 2008.

| CT | Qué dispone | Certeza |
|---|---|---|
| [88](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-88) | Hay salario por participación en ventas o cobros. El trabajador no asume pérdidas. | Alta |
| [92](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-92) y [93](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-93) | Se paga a más tardar cada quincena (manuales) o cada mes (intelectuales), y completo. En ventas o cobros se fija una suma periódica y se liquida al menos una vez al año. | Alta |
| [126](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-126) | Por obra o comisión se agrega una sexta parte de lo devengado en la semana. | Alta |
| [129](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-129) | El asueto se paga con el promedio diario de la **semana inmediata anterior**. El salario por quincena o mes ya lo incluye. Si se trabaja, se valora con la última quincena o mes. | Alta |
| [130](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-130), [133](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-133), [134](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-134) | Vacaciones: 15 días hábiles. Promedio de 3 meses (agrícola o ganadera) o de 1 año. Pago **por anticipado**. Se compensan al terminar. | Alta |
| [264](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-264) | Prescripción de dos años. | Alta |

El art. 129 no menciona comisión ni pago mixto. No hallé sentencia que lo resuelva. Jurista cita el expediente 1451-2022 de la CC en el art. 88, pero no pude leerlo.

**No cite artículos nuevos en pantalla hasta cotejarlos con el texto oficial.**

## 1. Período, divisor, momento y doble pago

**Regla propuesta, por cada asueto `f`:**
`debido(f) = comisión del período ganado ÷ días trabajados de ese período × (1 o ½)`
`a pagar(f) = debido(f) − asueto de comisión ya pagado por f`, nunca menos de cero. La sexta parte se calcula sobre esa diferencia, si `f` no cae en descanso y la condición la paga.

| Punto | Regla | Tipo y certeza |
|---|---|---|
| Comisión de todo el mes | Asuetos y días **del mes ganado**, con cualquier periodicidad de planilla | Opinión, por analogía con el 129; media |
| Comisión de la semana | Comisión de la **semana anterior** al asueto ÷ sus días trabajados. Si esa semana no existe para la persona (recién ingresada), la misma semana. | Ley; alta en el texto, media al aplicarlo |
| Comisión de la quincena | Asuetos y días de esa quincena | Opinión; media |
| Límites | Solo fechas dentro de la relación, con la condición que regía en cada fecha | Opinión; alta |
| Asuetos excluidos | Los de un goce (ya los paga el promedio) y los de una suspensión sin pago | Opinión; alta |
| Cuándo se paga | En la planilla que paga la comisión, aunque la del asueto ya se aprobó. Una comisión por semana lo paga en la planilla del asueto. | Ley (93) y opinión; media-alta |
| Mes sin terminar | Contar hasta el último día de la planilla y completar cuando llegue el resto | Opinión; media |

**Falta un dato.** `ganadaEn` solo guarda el mes, y la pantalla lo llena sola con el mes de la fecha. En una planilla semanal no distingue «comisión de junio» de «comisión de esta semana».

**Para `arquitecto-de-datos`:**
- Agregar al detalle de la comisión (ya es `jsonb`) `ganadaDesde` y `ganadaHasta`.
- La pantalla pregunta «¿De qué días es?»: todo el mes, o los días de esta planilla. En mensual propone el mes. En semana o quincena obliga a escoger.
- Anotaciones viejas: el mes de `ganadaEn`.
- Comisión que sale de la condición: el período de la planilla.
- Leer del período ganado completo las comisiones, los días, ausencias, goces, suspensiones y asuetos. Hoy el cálculo lee 14 días de novedades previas y los asuetos del período y unos días antes.
- Leer lo ya pagado de `asueto_de_comision` por `fecha_del_asueto`, en recibos vigentes de planillas aprobadas o pagadas, de cualquier grupo y tipo. La función actual solo lee `asueto_pagado`.

**Cómo no pagarlo dos veces**
- La llave es relación + fecha del asueto. Lo debido se recalcula con **todas** las comisiones de ese período, también las que otra planilla ya tomó, y se resta lo pagado.
- Al aprobar se vuelve a comprobar lo ya pagado. Dos planillas calculadas a la vez podrían pagarlo ambas.
- Si se pagó de más, no se descuenta: se avisa.
- Con sueldo o jornal, excluir las comisiones de recibos con aviso `comision_sin_asueto` (opción apagada). Encenderla no reabre lo aprobado; eso queda en la contingencia.
- El asueto anotado a mano como comisión no se puede detectar: solo aviso.

**Ejemplos (sexta parte incluida; lunes a sábado; un solo asueto por período)**

| Caso | Cuenta correcta | Hoy |
|---|---|---|
| Q3,000 de junio 2027, quincena 16 al 30 | 26 − 1 = 25 días: 120.00 + 20.00 = **Q140.00** | Q291.67 |
| La misma, semana 28-jun al 4-jul | **Q140.00** | 3,000 ÷ 5 = 600 + 100 = Q700.00 |
| Q3,000 de septiembre 2027 (asueto el 15), anotada en la segunda quincena | 25 días: **Q140.00** | Q0 |
| Q3,000 de junio, pagada en la mensual de julio | **Q140.00** | Q0 |
| Junio en dos partes: Q1,000 en la primera quincena y Q2,000 en la segunda | 3,000 ÷ 25 = **Q140.00**, en la segunda | 2,000 ÷ 12 = Q194.44 |
| Después, una complementaria con Q500 más de junio | 3,500 ÷ 25 = 140.00 − 120.00 = 20.00 + 3.33 = **Q23.33** | 500 ÷ 12 = Q48.61 |
| Por semana: Q900 la anterior (6 días) y Q500 la del asueto (5 días) | 900 ÷ 6 = 150.00 + 25.00 = **Q175.00** | Q116.67 |

## 2. Divisor de días efectivamente trabajados

**Confirmado: se divide entre los días trabajados.** El art. 129 dice «promedio diario» y no fija el divisor. Dividir entre ellos evita que las faltas bajen el promedio y favorece al trabajador. Es opinión, certeza media. El 6 fijo es solo de la sexta parte (art. 126).

| Persona | Divisor | Hoy |
|---|---|---|
| Solo comisión y sueldo (mes, quincena o semana) | Laborables − asuetos − ausencias − goces − suspensiones | Bien, salvo la complementaria: no resta las ausencias que tomó la ordinaria |
| **Mixto con sueldo por mes, quincena o semana** | **El mismo de quien tiene sueldo** | **Mal:** usa solo los días anotados |
| Jornal, destajo y mixto sin sueldo fijo | Días anotados, sin pasar de 1 por fecha, también los de otra planilla | Bien |
| Los mismos, sin días anotados | Los **días declarados** al anotar la comisión. Sin ellos no se adivina: no se paga y se avisa. | Solo avisa |
| Los mismos, con pocos días anotados | Los anotados, con aviso y **motivo al aprobar** | Sin aviso |

- **El mixto con sueldo fijo** sigue la regla ya decidida para su sueldo (§24.2: se paga por calendario y solo bajan las ausencias registradas). Certeza media-alta.
- **Dato nuevo opcional:** `diasTrabajados` en la comisión. Mayor que cero, no menor que los anotados ni mayor que los días posibles. Queda en la auditoría.
- **«Pocos días»:** menos de la mitad de los laborables del período. Es un umbral práctico, no legal.
- No ponga un tope al resultado: ninguna norma lo respalda. Se corrigen los días.

**Ejemplos con Q3,000 de junio 2027 y asueto el 30**

| Caso | Correcto | Hoy, en mensual |
|---|---|---|
| Mixto, Q4,000 al mes, anota 2 días de destajo | 3,000 ÷ 25 = 120 + 20 = **Q140.00** | 3,000 ÷ 2 = 1,500 + 250 = Q1,750.00 |
| El mismo, sin anotar días | **Q140.00** | Q0 |
| Jornalero con 20 días anotados | 150 + 25 = **Q175.00** | Q175.00 |
| Jornalero sin anotar; declara 20 días | **Q175.00** | Q0 |
| Sueldo, 25 días menos 2 faltas que tomó la ordinaria; la comisión va en una complementaria | 3,000 ÷ 23 = 130.43 + 21.74 = **Q152.17** | Q140.00 |

## 3. Complemento de las vacaciones «con su sueldo»

**El complemento se debe.** Es ley (art. 134), certeza alta. El detalle de la cuenta es práctica, certeza media.

`complemento = promedio diario de la ventana × días calendario − sueldo ya pagado por esos mismos días`, si es positivo.

| Punto | Regla |
|---|---|
| Ventana | La que ya usa el goce: 12 meses, o 3 en agrícola o ganadera, hasta el día antes del aniversario |
| Qué se resta | Solo el sueldo de esos días: sueldo ÷ 30; si es semanal, sueldo de la semana ÷ 7. **No** la comisión pagada ese mes: se ganó trabajando. |
| Sexta parte y asueto | Ya van en el promedio. No se suman otra vez, y el asueto que cae en el goce no se paga aparte. |
| Días de ese goce | Salen del divisor y de los asuetos del punto 1. Hoy no salen, porque «con su sueldo» no llega a `goces`. |
| A quién | A **todo** sueldo fijo cuyo promedio lo supere, también por horas extra. Solo comisión, jornal y mixto siguen sin esta forma de pago. |
| Cuándo | Antes de empezar el goce. Si ya empezó, de inmediato y con aviso de pago tardío. |
| Cómo | Una línea «Complemento de vacaciones», naturaleza de vacaciones gozadas, en la planilla de vacaciones, con cero días pagados. |
| Una sola vez | Un complemento por goce. Anular el goce exige anular antes su pago. |
| Si termina la relación | El complemento pendiente entra en el finiquito. |

**Ejemplos: goce del 3 al 19 de agosto de 2026, 17 días calendario, sueldo Q4,000 (Q2,266.67 por esos días)**

| Caso | Promedio × 17 | Complemento |
|---|---|---|
| Con comisión, no agrícola (Q226.67 diarios) | Q3,853.33 | **Q1,586.67** |
| Con comisión, agrícola (Q203.33) | Q3,456.67 | **Q1,190.00** |
| Sin comisión, Q600 al mes de horas extra (Q153.33) | Q2,606.67 | **Q340.00** |

**Prueba de control:** «con su sueldo» más complemento debe dar lo mismo que «en planilla». Agosto: 4,000 + 1,586.67 = 3,853.33 + 13 × 133.33 = Q5,586.67, sin contar la comisión de agosto.

**Efecto menor para después.** Los días «con su sueldo» no salen de la ventana del año siguiente y diluyen el promedio de comisiones. En el caso no agrícola: Q226.67 en vez de unos Q231.14 diarios, cerca de Q76 en 17 días.

Mientras no se programe, **mantenga el bloqueo** y amplíelo a las horas extra. Anular la ordinaria y pagar «en planilla» es correcto, solo incómodo.

## 4. Finiquito

**Sí, debe incluirlo.** Terminar la relación no extingue lo devengado (arts. 93 y 129).

| Persona | Qué hacer | Certeza |
|---|---|---|
| Solo comisión | Pagarlo siempre | Media-alta |
| Con sueldo, jornal o destajo, opción encendida | Pagarlo igual que en la planilla | Media |
| Los mismos, opción apagada | Solo `comision_sin_asueto` y contingencia | Media |
| Comisiones anteriores, ya aprobadas sin su asueto | Aviso con la lista de fechas, hasta dos años atrás (art. 264). No sumarlo solo. | Media |

- Misma función del punto 1. El período se corta en la fecha de fin y se resta lo ya pagado por fecha.
- El asueto y su sexta parte entran en los promedios con la comisión, como ya hace `comisionesDelFiniquito`.
- Una comisión que se conoce después de aprobar exige una liquidación complementaria.

**Ejemplo: solo comisión, fin el 31-dic-2026, Q1,200 de diciembre anotados en el finiquito.** Ingreso el 1-jul-2025, sin vacaciones gozadas.
- Diciembre: 27 laborables. Asuetos: 24 (medio), 25 (entero) y 31 (medio). Días trabajados: 25.
- 1,200 ÷ 25 = Q48.00 por día: 24 + 48 + 24 = **Q96.00**, más sexta parte **Q16.00**.

| Lo que hoy falta | Monto |
|---|---|
| Asueto y su sexta parte | Q112.00 |
| Aguinaldo (÷ 12) | Q9.33 |
| Bono 14 (÷ 12) | Q9.33 |
| Vacaciones (112 ÷ 360 × 7.5616 días del año en curso) | Q2.35 |
| **Total** | **Q133.01** |

La indemnización, que se calcula fuera, sube Q32.76 (112 ÷ 6 × 14/12 × 549/365). La sexta parte de la comisión misma (Q200.00) ya se paga.

## Qué se hace

**Programar ahora, en este orden**
1. Período ganado: dato, lectura, cuenta por fecha y resta de lo pagado. Alcanza a **solo comisión** y a la opción encendida.
2. Divisor: mixto con sueldo fijo por calendario, ausencias ya tomadas en la complementaria y días declarados.
3. Finiquito, con la misma función.
4. Complemento de vacaciones, comisiones y horas extra. Puede ir en una segunda parte; lo urgente es ampliar el bloqueo.
5. Pruebas con las cifras de este dictamen, y una mensual que compruebe que el mes ganado llega de la base al cálculo.

**Solo con aviso**

| Situación | Texto propuesto |
|---|---|
| Opción apagada y asueto **en el período ganado**, aunque no caiga en la planilla | El actual, `comision_sin_asueto` |
| Jornal o destajo sin días | «No hay días anotados de {período}. Escriba cuántos trabajó para pagar el asueto de la comisión.» |
| Pocos días anotados | «La comisión se repartió entre {n} días. Confirme que no falten días por anotar.» |
| Ya se pagó de más | «El asueto del {fecha} ya se pagó por un monto mayor. No se descuenta.» |
| Mes sin terminar | «{mes} no ha terminado: el asueto se completa con la siguiente comisión.» |
| Posible anotación a mano | «Si ya sumó el asueto dentro de la comisión, quítelo.» |
| Asuetos viejos sin pagar, en el finiquito | «Hay asuetos de comisiones anteriores sin pagar: {fechas}.» |

- `comision_asueto_por_periodo` **se quita**: con el dato nuevo ya no hace falta.
- La descripción de `planilla.asueto.comision_con_sueldo` también cambia: ya no será cierto que una comisión del mes en quincena sale mal.

**Necesita abogado externo (no detiene el paso)**
1. Si se debe el asueto de la comisión a quien tiene **sueldo por mes o quincena**. En contra: el segundo párrafo del 129. A favor: ese párrafo habla del salario estipulado por mes, y la comisión es otra forma de salario (88 c). **Siga apagada de fábrica.**
2. Si el mismo argumento alcanza a **solo comisión liquidada por mes**. Recomiendo seguir pagándolo.
3. El divisor de días trabajados y el uso del mes ganado en lugar de la semana anterior.
4. Si apagar la opción después de haberla pagado es rebaja de salario.
5. Cotejo con el texto oficial, criterio de la Inspección General de Trabajo y lectura del expediente 1451-2022.

**Contador:** IGSS, ISR y cuenta contable del complemento de vacaciones y del asueto pagado en el finiquito.

## Preguntas para el representante del usuario

| Pregunta | Recomendación |
|---|---|
| Comisión por semana: ¿la semana anterior, como dice la ley, o la mayor entre esa y la del asueto? El diseño había anotado «cuando sea mayor». | **La anterior.** Cumple el texto y coincide con el asueto del jornal. La mayor cuesta más y la ley no la pide. |
| ¿Obligar a escoger «todo el mes» o «estos días» en semana y quincena? | **Sí.** Sin ese dato, la cuenta puede salir cinco veces mayor. |
| Pocos días anotados: ¿solo aviso, o motivo al aprobar? | **Motivo.** |
| ¿Complemento de vacaciones también por horas extra? | **Sí.** Es el mismo artículo. |
| Al encender la opción, ¿pagar asuetos de planillas ya aprobadas? | **No automáticamente.** Dejarlos en la contingencia. |

## Archivos revisados

Bajo `servidor/src/modulos/planilla/`:
- `dominio/calculo/asueto-de-comision.ts`, `avisos-de-comision.ts`, `asuetos.ts` y `ya-pagado.ts`
- `dominio/comision-de-novedad.ts`
- `dominio/vacaciones/diario-del-goce.ts` y `reglas-del-goce.ts`
- `dominio/calculo/finiquito/comisiones-del-finiquito.ts`
- `aplicacion/liquidacion-de-la-relacion.ts`
- `infraestructura/persistencia/novedades-de-calculo.drizzle.ts`
- `migraciones/0228_asu_prom_grupo_de_la_simulacion.sql`

## Lo que quedó anotado al aprobar (2026-12-31)

- Pendiente: El aviso de la semana anterior dice «confirme que no hubo», pero no pide motivo al aprobar. Si de verdad no hubo comisión, la entrada queda en la contingencia.
- Pendiente: Si una línea de asueto se ajustó a mano y luego se aprueba o anula otra planilla de esa persona, aprobar pedirá recalcular.
- Pendiente: La revisión al aprobar vuelve a calcular la planilla completa cuando hay cambios posteriores de quien gana comisión; no medí cuánto tarda con muchas personas.
- Pendiente: El texto nuevo del aviso en el cliente no tiene prueba propia.
- Alcance: revisé por lectura y no corrí pruebas. Los tres hallazgos quedan corregidos en su causa. (1) y (2): al aprobar, `exigirAsuetoDeComisionAlDia` repite la cuenta si después del cálculo se aprobó o anuló otra planilla de la persona, tenga o no línea de asueto. Además, `comision_asueto_semana_anterior` avisa y entra en la contingencia. (3): `yaSePuedePagar` y `rangoGanado` admiten el asueto posterior si su ordinaria ya está aprobada. Cada uno tiene una prueba que, leída contra el código anterior, fallaría.
- Ejemplos rehechos a mano con el código. Semana anterior de Q900.00: 900 / 6 = Q150.00 más Q25.00 = Q175.00, en los dos órdenes de aprobación. Junio en dos partes: 2,000 / 25 = Q80.00 antes de aprobar la primera; se rechaza y al recalcular da 3,000 / 25 = Q120.00 más Q20.00 = Q140.00. Complementaria de la primera quincena con Q3,000.00 de todo junio y la segunda ya aprobada: Q120.00 más Q20.00. Primera semana en el sistema: sigue en Q0, ahora con aviso y contingencia. Finiquito: 24 + 48 + 24 = Q96.00 más Q16.00.
- Contingencia incompleta para jornal o destajo con la opción encendida. En servidor/src/modulos/planilla/infraestructura/persistencia/contingencia-de-comisiones.sql.ts (líneas 7 a 12), `ASUETO_PAGADO_DESPUES` acepta cualquier línea con `fecha_del_asueto`. El asueto del propio jornal (`asueto_pagado`) también la lleva, así que oculta el asueto de comisión que falta. El aviso sí queda en el recibo. Arreglo: exigir el concepto `asueto_de_comision`, con una prueba de jornalero.
- `avisosDeSemanaAnterior` (dominio/calculo/semana-anterior-al-asueto.ts, línea 27) no avisa si no hay ninguna comisión semanal propia ni en lo leído de la historia. Ejemplo: primera semana en el sistema y sin ventas esa semana. El asueto queda en Q0 sin aviso. Convendría usar la periodicidad semanal de la planilla para quien cobra solo comisión.
- `rangoGanado` (aplicacion/historia-de-comisiones.ts) solo extiende la lectura a la semana siguiente si hay alguna novedad. Una comisión fija que sale de la condición, sin novedades esa semana, no vería el asueto posterior ya aprobado. Caso raro; el aviso y la contingencia de la planilla del asueto siguen vigentes.
- Carrera estrecha, no comprobada: no vi que el cálculo de la ordinaria tome el candado de personas, y `calculadaEn` se fija después de leer. Si otra planilla se aprueba entre la lectura y esa marca, `con_comisiones_cambiadas` podría no detectarla.
- El aviso de la semana anterior dice «confirme que no hubo», pero aprobar no pide motivo ni deja constancia de esa confirmación. El dictamen solo pedía el aviso; pedir motivo daría mejor prueba ante una inspección.
- La complementaria que paga un asueto posterior está probada en el dominio y en el rango de lectura, pero no de punta a punta en la API. La API sí cubre la ordinaria anterior recalculada después de aprobar la del asueto.
- Siguen como pendientes documentados y no bloquean: el complemento de vacaciones «con su sueldo», la liquidación complementaria después del finiquito, y la consulta al abogado externo sobre el divisor, el mes ganado y el cotejo de artículos.
- Revisión hecha solo leyendo el código; no corrí pruebas. Los tres hallazgos quedaron corregidos en su causa. (1 y 2) Al aprobar, `exigirAsuetoDeComisionAlDia` repite la cuenta si después del cálculo se aprobó o anuló otra planilla de la persona, haya o no línea de asueto; además existe el aviso `comision_asueto_semana_anterior`, que cuenta en la contingencia. (3) `yaSePuedePagar`, `corteDe` y `rangoGanado` dejan pagar el asueto posterior si su ordinaria ya está aprobada, también en la complementaria. Sin el arreglo fallarían planilla-comisiones-asueto-orden.api.prueba.ts, asueto-de-comision-sin-aprobar.prueba.ts e historia-de-comisiones.prueba.ts.
- Falta una prueba de API de la complementaria que paga el asueto de la semana o quincena siguiente ya aprobada. Hoy la cubren la prueba del motor y la de `rangoGanado`; la lectura de `periodos_ordinarios_aprobados` solo se prueba con ordinarias. Tampoco hay prueba de API del rechazo cuando la otra planilla se anuló.
- servidor/src/modulos/planilla/dominio/comision-de-novedad.ts: `ganadaDesde` y `ganadaHasta` no tienen límite de largo ni de año. Un período como 0001 a 9999 enviado por la API hace que `rangoGanado` y `aniosDelPeriodo` pidan el calendario de miles de años, para toda la planilla. Conviene un tope, por ejemplo un año.
- Jornalero, destajo o mixto con la opción encendida: si en la semana del asueto no tuvo días ni comisión, no hay recibo (`hayDevengo` se decide antes de las líneas de comisión). El asueto que le toca por la comisión de la semana anterior no se paga ni se avisa. La complementaria tampoco lo paga, porque `periodos_ordinarios_aprobados` exige un recibo. Solo lo avisa el finiquito. Es un caso raro; conviene anotarlo en los pendientes.
- El aviso `comision_asueto_semana_anterior` queda en la contingencia para siempre si de verdad no hubo comisión la semana anterior: el texto pide confirmarlo, pero no hay dónde hacerlo.
- Si la persona no tiene ninguna comisión por semana anotada ni aprobada, `avisosDeSemanaAnterior` no avisa, porque no tiene de dónde saber que cobra por semana. Si la anterior se aprueba después, el control al aprobar sí lo detecta.
- `con_comisiones_cambiadas` marca `mismo_asueto` con cualquier línea de la misma fecha, también el asueto del jornal o la sexta parte. Puede pedir recalcular sin que cambie nada; se resuelve recalculando, pero se pierden los ajustes hechos a mano.
- docs/PLAN.md menciona solo la migración 0236 y falta la 0237. El commit también cambia docs/modulos/lista-primer-cliente-finca.md (asientos de corrección de Bancos), que no es de este paso.
