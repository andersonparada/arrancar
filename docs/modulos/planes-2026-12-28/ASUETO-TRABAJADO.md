# Día común anotado en un asueto o descanso, y su bonificación (28-12-2026)

Dictamen de `contador-guatemala` sobre lo visto en QA-12 (quincena del 1 al 15 de diciembre, jornal Q128.00, asueto el 8 trabajado).

1. **La bonificación va una vez por fecha**, también en asueto o descanso trabajado: el Decreto 37-2001 fija Q250.00 al mes y no regula días; lo
   trabajado en asueto es extraordinario (CT art. 128) y no genera otra. Certeza media-alta: no halló norma ni criterio oficial expreso.
   Hoy: 13 laborados (incluye el 8) + 1 asueto + 1.83 séptimos = 15.83 días, Q131.94. Correcto: 14.83 días, **Q123.61**.
2. El tope de Q250.00 al mes existe y tapa el error con el mes completo; con faltas, ingreso o salida a medio mes quedan Q8.33 de más.
3. **Error mayor, contra el trabajador:** el 8 se anotó como día común y se pagó sin recargo, Q128.00 + Q128.00. Lo correcto es asueto Q128.00 +
   8 h × Q16.00 × 1.5 = Q192.00. Faltan Q64.00, más Q32.00 de séptimo: esas horas sí entran en su base (PE-4; §27 de `diseno-dia-de-la-cuadrilla.md`). La quincena pasaría de Q2,158.61
   a Q2,246.28. La vía correcta ya existe: «Trabajo en descanso o asueto». La captura común solo avisa al guardar.
4. **Qué cambiar:** en `asuetos.ts`, sumar a la bonificación `mín(parte, 1 − días ya pagados en esa fecha)`, incluidos los de planillas aprobadas; el
   mismo tope en `septimo.ts` si el descanso se anotó como día común; el asueto que cae en descanso paga los dos salarios (CT art. 127), pero una sola
   bonificación; y aviso al calcular y aprobar si hay un día común en asueto o descanso. Lo aprobado no se recalcula.
5. **Para el representante:** ¿ese día común solo avisa o impide aprobar? El contador recomienda impedir, como en El día de la cuadrilla.

## Decisión (DECIDIDA, no se escala)

No se convierte solo ni se pregunta al anotar. Se guarda con aviso, se deja calcular y se **impide aprobar** hasta resolverlo, con un botón que lo
arregla para todos a la vez.

Por qué:

- Es lo que ya hace El día de la cuadrilla: se guarda, avisa, queda pendiente, impide aprobar y la oficina toca «Pagar con recargo a las N»
  (`diseno-dia-de-la-cuadrilla.md` §6.7, §27.1 y §27.2; respuesta 6 del representante, «nunca se paga como día común»). El día no cambia; Novedades y
  Excel se igualan a él.
- Convertir solo puede pagar de más si la fecha está mal escrita o si el descanso rota. Preguntar frena la captura y no sirve en Excel. Solo avisar es
  lo que había, y pagó Q64.00 de menos en QA-12.

> **Respuesta del representante del usuario (2026-12-28): día común en asueto o descanso.**
> 1. Se guarda con aviso, también desde Excel: el ensayo lista las filas y no las rechaza. La planilla se calcula, pero no se aprueba mientras quede alguno.
> 2. La planilla los muestra agrupados por fecha, con todas las personas marcadas y «Pagar con recargo a las N». En un solo paso anula el día común y crea «Trabajo en descanso o asueto» con las horas de su jornada (medio día, la mitad). Horas editables, motivo ya escrito, con auditoría. Después se calcula de nuevo.
> 3. Otras salidas: «No trabajó» quita el día común y el asueto o séptimo se paga según sus reglas. «Descansó otro día de esa semana», solo para descanso y nunca para asueto, pide la fecha y un motivo, y no se acepta si ese otro día tiene trabajo anotado. No hay «aprobar de todos modos».
> 4. El destajo anotado en Novedades (`unidades`) sigue la misma regla: lo producido × 1.5. Las horas extra ya llevan su recargo y no se marcan.
> 5. 24 y 31 de diciembre: hasta medio día es común y no se marca. Con el día entero, el botón deja medio día común y pasa la tarde a recargo.
> 6. Lo resuelve quien ya puede anotar novedades y calcular; aprueba otra persona, salvo `planilla.aprobacion.misma_persona`. Sin permisos nuevos.
> 7. Lo aprobado no se recalcula. Si se pagó de menos, se avisa y se ofrece la complementaria por la diferencia; nunca se crea sola.
> 8. Bonificación: una por fecha, también para quien solo trabajó su descanso y no cobra séptimo. Las horas con recargo entran en la base del séptimo (PE-4).
> 9. El bloqueo es fijo, no configurable: el pago aparte y el 50 % los manda la ley (CT arts. 121 y 128). El porcentaje sigue como parámetro de ley.

Por confirmar con el abogado, sin frenar el paso: la salida «Descansó otro día» (el descanso que rota sigue abierto en §27) y cotejar los artículos
con el Diario de Centro América antes de citarlos en pantalla (leídos en la transcripción de jurista.com.gt).

## BONI-1, hecho (2026-12-28)

- El aviso al anotar incluye `unidades` y ya no falla con el medio asueto. Al aprobar se detiene con `dias_comunes_en_descanso`.
- `POST /planilla/planillas/:id/dias-en-descanso` (`pagar_con_recargo`, `no_trabajo`, `descanso_otro_dia`): todo en una transacción, devuelve la
  planilla a borrador y exige calcular y crear novedades. La revisión trae los pendientes y, en una aprobada, lo pagado de menos.
- Bonificación una por fecha entre días anotados, séptimo y asuetos. Migración `0221` de Planilla: `novedades.descanso_movido_a` y precio permitido
  en las horas manuales con recargo (el destajo conserva el precio de lo producido).
- Pantalla: panel en la ficha de la planilla.

Decisiones: el descanso movido solo vale mientras el otro día siga sin trabajo; en medio asueto el botón deja medio día común; lo anotado en una
jornada o en El día se corrige allí.

Corregido tras la revisión:

- «Pagar con recargo» copia el precio por hora de lo pagado ese día (también en días, no solo en unidades), entre las horas de la parte anotada; en
  medio asueto sin la mañana que queda común.
- La bonificación por fecha resta también lo que las planillas aprobadas ya contaron como asueto, séptimo o recargo: ordinaria y complementaria
  suman lo mismo que todo junto.
- El finiquito solo mira los días libres de quienes liquida.

Pendientes:

- En un medio asueto con solo unidades (sin día) con el día entero, el botón recarga todo lo producido, también la mañana.
- El abogado confirma «Descansó otro día» y los artículos.
- En una planilla aprobada el aviso sigue aunque ya se haya pagado por complementaria, y la diferencia no incluye el séptimo.
- El descanso es el de la fecha ancla del grupo: una quincena anclada en jueves marca los miércoles.
- Las unidades anotadas en medio asueto, sin parte del día, no se marcan.
- No hay importación por Excel de días ni unidades (solo montos de aguinaldo y Bono 14), así que no hay ensayo que ajustar.

## Asuetos de la empresa (QA-14, fallo 1): dictamen de `abogado-laboral-guatemala`

Veredicto: el diseño es correcto con ajustes; lo programado hasta ahora pagaba de menos.

**Naturaleza** (certeza alta). No es asueto de ley (la lista del CT art. 127 es cerrada): es un permiso que el patrono concede y declara pagado
(art. 61 ñ, num. 4; art. 66 a). Concedido, se debe; no pagarlo expone a reclamo e inspección.
([art. 127](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-127), [art. 61](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-61),
[art. 66](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-66))

**1. No trabajado:** se paga completo (por analogía con el art. 129; certeza media-alta).

| Forma, con la semana anterior normal | Día entero | Medio día |
|---|---|---|
| Jornal Q128.00 | Q128.00 | Q64.00 |
| Hora (Q16.00 x 8) | Q128.00 | Q64.00 |
| Destajo (Q768.00 en 6 días la semana anterior; mismo piso mínimo que el asueto) | Q128.00 | Q64.00 |
| Sueldo mensual o quincenal | ya incluido, sin línea ni descuento | |

**2. Trabajado (8 h).** El 50 % del art. 128 obliga en el asueto de ley y el descanso, no por sí solo en este día; manda lo ofrecido (certeza media):

- a) Contrato, reglamento, pacto o costumbre lo tratan como asueto, o se anunció como «asueto» sin aclarar: jornal Q128.00 + 8 x Q16.00 x 1.5 =
  Q320.00; sueldo, Q192.00 además del salario.
- b) Se concedió pagado, no se retiró y nada se dijo del recargo: Q256.00; sueldo, Q128.00.
- c) Concesión única que excluyó por escrito y de antemano a quien tuviera que trabajar: Q128.00; sueldo, Q0.00.

A destajo, en a): promedio más lo producido x 1.5 (40 cajas x Q6.50 x 1.5 = Q390.00). Las horas sobre la jornada llevan siempre 50 % (art. 121).
Costumbre: el art. 20 incorpora los usos al contrato e impide rebajar sin acuerdo o autorización lo que supera el mínimo; la ley no fija años
(«más de un año» es solo nuestro umbral de aviso). El panel habría pagado Q192.00 sin los Q128.00: no cumplía ni a) ni b).

**3. Para qué cuenta.**

- Séptimo (art. 126): cuenta el día y el monto, (5 x Q128.00 + Q128.00) / 6. Si la empresa cierra la semana entera, el día concedido debe
  acreditar como permiso con goce.
- Vacaciones: suma a los 150 días (art. 131, por analogía) y al promedio (art. 134); no se descuenta de los 15 días.
- Aguinaldo (Decreto 76-78) y Bono 14 (Decreto 42-92): los Q128.00 son salario ordinario y no interrumpen el tiempo; el recargo es
  extraordinario, igual que el del asueto de ley.
- Bonificación (Decreto 37-2001): una por fecha, Q250.00 / 30 = Q8.33 (medio día, Q4.17), aunque se trabaje.
- IGSS (Acuerdo 1421, salario total): afecto, también el recargo: Q128.00 x 4.83 % = Q6.18 laboral y x 12.67 % = Q16.22 patronal con IRTRA e
  INTECAP; la bonificación no.

**4. Coincidencias.** En descanso la ley no obliga a pagar ambos: se recomienda séptimo más día (Q256.00), como la feria local, y avisar al crearlo;
trabajado, por ley es además Q192.00, con un solo recargo. Con asueto de ley o feria local, un solo pago: manda el de ley; si uno es de medio día y
otro entero, un día entero (Q128.00), nunca Q192.00. En suspensión no se paga, salvo los primeros días que fija
`planilla.suspension.asueto_hasta_el_dia`. En vacaciones no gasta goce (art. 130) y se paga una vez. No hay ausencia ese día; la ausencia anterior
o posterior no lo quita salvo condición escrita y anunciada.

**5. Configurable:** por asueto, «Si se trabaja» (`con_recargo` de fábrica, `dia_adicional`, `solo_el_dia` solo en fecha única, con motivo y
auditoría); para corregir basta `con_recargo` fijo. No es configurable pagar el día no trabajado, contarlo para séptimo e IGSS, el 50 % en
descanso, asueto de ley u horas extra, ni la bonificación única. No se elimina uno ya usado; lo aprobado va por complementaria.

Sin confirmar: los artículos del CT se leyeron en el resumen de jurista.com.gt y el Acuerdo 1421 en un resumen de búsqueda; decretos y tasas,
citados de memoria; falta cotejar con el Diario de Centro América; no se halló jurisprudencia del recargo en día concedido.

## Decisión sobre los asuetos de la empresa (ASU-EMP: DECIDIDA, no se escala)

El dictamen manda en lo legal. Lo demás sale de `diseno-planilla.md` (PL-1b) y de los puntos 1 y 7 de arriba.

> **Respuesta del representante del usuario (2026-12-28): asuetos de la empresa.**
> 1. **No trabajado:** se paga completo como `asueto_pagado` (medio día, la mitad) a jornal, hora, destajo y sueldo semanal. El sueldo mensual o quincenal ya lo incluye. Toma los activos de su localidad o de todas.
> 2. **Trabajado, de fábrica:** `con_recargo`, el día más lo trabajado × 1.5 (jornal de Q128.00: Q320.00). Es lo que supone quien lee «asueto» y lo que ya hace el panel. Se sigue impidiendo aprobar con un día común sin resolver.
> 3. **Configurable en cada asueto, no general:** «Si se trabaja» = `con_recargo`, `dia_adicional` o `solo_el_dia` (este último solo con fecha única, registrado antes del día, con motivo y auditoría). Va en un segundo paso, anotado; ASU-EMP sale con `con_recargo` para todos.
> 4. **Fijo, por ley o por lo ya concedido:** pagar el día no trabajado; contarlo para séptimo, vacaciones, aguinaldo, Bono 14 e IGSS; el 50 % en descanso, asueto de ley y horas extra; una bonificación por fecha.
> 5. **Semana cerrada entera por la empresa:** el día concedido acredita como permiso con goce y hay séptimo (ajuste en `dias-acreditados.ts`).
> 6. **Coincidencias:** con asueto de ley o fiesta local, un solo pago por fecha: manda el de ley y, si uno es de día entero, se paga entero. En descanso, séptimo más día, con aviso al crearlo. En suspensión rige `planilla.suspension.asueto_hasta_el_dia`; en vacaciones no gasta goce y se paga una vez.
> 7. **La fecha única no quita el anual:** se pagan los dos. Reemplaza lo dicho en PL-1b y la ayuda de la pantalla. Para mover el anual, se edita antes del día.
> 8. **Ya usado en una planilla aprobada o pagada:** no se elimina ni se le cambia fecha, localidad o medio día; se inactiva hacia adelante, con el aviso del art. 20. Inactivarlo no rebaja lo pagado ni lo que calcule una complementaria.
> 9. **Borrador o calculada:** exige calcular de nuevo antes de aprobar si el asueto se creó o cambió después, o si se calculó antes de esta corrección.
> 10. **Aprobada o pagada:** no se recalcula. Avisa a quién le faltó y cuánto (día, recargo y séptimo), también a quien no trabajó, y ofrece la complementaria; nunca se crea sola. Un anual solo avisa por fechas desde que se registró; para una anterior se usa fecha única.
> 11. **Textos.** Sección: «Días que la empresa concede además de los de ley. La planilla los paga aunque no se trabajen; si se trabajan, paga además lo trabajado con 50 % más. El sueldo mensual o quincenal ya incluye el día.» Fecha única: «Se paga solo ese día. No quita el asueto que se repite cada año.» Medio día: «Se paga medio día.» Al crear en descanso: «Ese día es descanso de algunas personas: a quien gana por día se le pagará el séptimo y además este día.» Al eliminar uno usado: «Ya se pagó en una planilla: inactívelo para que no se repita.»

## ASU-EMP, hecho (2026-12-28)

- **Una sola función** (`asuetosDeLaPersona`, `dominio/asuetos-por-fiesta-local.ts`) dice qué asuetos tiene una persona (ley, fiesta local y
  empresa, uno por fecha) y la usan el cálculo, el finiquito, el panel, las cuadrillas, los días sin anotar y el goce. De ahí salen el pago, el
  séptimo (también con la semana cerrada entera) y la bonificación. El caso de Eva da Q2,022.28.
- **Usado:** no se elimina ni cambia fecha, localidad o medio día; inactivarlo guarda desde cuándo (`inactivo_desde`).
- **Sin aprobar:** si el asueto cambió después del cálculo (o el cálculo es anterior a esta corrección) hay que calcular de nuevo.
- **Aprobada:** el panel dice por persona el asueto, el séptimo y el recargo que faltaron, también a quien no trabajó. La complementaria paga
  sola el asueto y el séptimo; el recargo se anota como monto y el aviso propone el concepto.
- Migraciones `0222` a `0224` de Planilla (tres funciones `security definer` y lo producido en la novedad con recargo).
- Fallos de QA-14: el recibo y el panel dicen las cajas (2); el aviso dice el monto y el concepto (3); el error de precio faltante nombra a la
  persona, Novedades sigue aceptando las unidades (4 y 5); plural de «horas»; el Bono 14 dice la parte que falta (7). La fiesta local de fecha
  única avisa antes de guardar qué feria reemplaza.

Pendientes:

- «Si se trabaja» configurable (`dia_adicional`, `solo_el_dia`): segundo paso.
- El abogado confirma los puntos 2 y 3 y coteja los artículos con el Diario de Centro América antes de citarlos en pantalla.
- En la aprobada, el recargo sigue avisándose aunque ya se haya pagado por complementaria y no incluye lo que suba el séptimo.
- Una complementaria con novedades aplica un asueto anual también a fechas anteriores a su registro.

## Corregido tras la revisión de ASU-EMP (2026-12-28)

- El sueldo semanal entra en los tres controles (recalcular, aviso y complementaria, usado), igual que en el pago.
- Mover, cambiar de localidad o eliminar un asueto marca las planillas calculadas que alcanzaba y obliga a calcular de nuevo.
- «Usado» es solo el que alguna planilla aprobada calculó cuando ya concedía lo que hoy dice; lo demás se corrige o elimina.
- La línea de asueto guarda qué día paga: dos asuetos en la misma semana dan sus dos bonificaciones.
- Inactivar o reactivar un asueto también marca las planillas calculadas que alcanzaba y obliga a calcular de nuevo, aunque después se elimine o se mueva.
- Migraciones `0225`, `0226` y `0227` de Planilla.

Pendiente: cambiar solo el nombre de un asueto ya pagado vuelve a listar a su grupo para la complementaria (sin montos que
pagar); un asueto pagado solo en un finiquito o en vacaciones no cuenta como usado. Un finiquito o una planilla de vacaciones ya calculados no piden recalcular por un asueto de la empresa que cambió. Si el asueto cambia
en el mismo instante en que se calcula, aprobar no lo detecta. Falta el segundo paso: «Si se trabaja» en cada asueto (`dia_adicional`, `solo_el_dia`).

## ASU-PROM, hecho (2026-12-28): los tres errores de dinero de QA-15

**Promedio con que se paga un asueto a quien gana por día, hora o destajo (dictamen del contador; manda sobre las cifras que
esperaba QA).** Promedio = todo el salario de las fechas que cuentan / número de esas fechas; cada pago entra una vez y cada
fecha cuenta como máximo 1.

| Caso de la semana | Entra en la suma | Fechas |
|---|---|---|
| Asueto trabajado con recargo | asueto pagado y recargo completo | 1 |
| Asueto en día hábil sin trabajar | lo pagado | 1 (medio: 0.5) |
| Descanso trabajado con recargo | recargo y el séptimo de esa semana | 1 más: (384 + 192 + 96) / 4 = 168 |
| Descanso sin trabajar | nada | 0 |
| Medio asueto trabajado | mañana, medio asueto y recargo de la tarde (224) | 1 |
| Destajo | lo producido (en asueto o descanso, por 1.5) | fechas, no unidades |

- Un asueto anterior entra por lo que se pagó de verdad; nunca uno en cero con su día en el divisor (el de valor desconocido
  se excluye). El asueto de la empresa que cae en descanso queda fuera del promedio.
- No cambian: el piso del mínimo, el respaldo cuando no hubo trabajo, el sueldo semanal (su diario de la condición) ni la
  regla del séptimo. Con sueldo y algo variable, solo entra lo variable.
- Del hallazgo del dictamen: quien solo trabajó un asueto de ley en la semana ya recibe el séptimo proporcional.
- Semana del 7 al 13: Ana, Hugo y Beto Q160.00 (14/12 medio, Q80.00; 20/12, Q160.00); Dino Q260.00 (Q130.00 y Q260.00).
  Totales del 1 al 15: Ana Q2,390.28; Beto Q2,390.28; Hugo Q2,322.11; Dino Q3,596.94.
- Se revisó quién más promedia: el primer día de la incapacidad y el séptimo de vacaciones usan la misma función y quedan
  corregidos; finiquito y vacaciones promedian por días calendario sobre los recibos y el mínimo del destajo usa solo lo
  ordinario, así que no tienen el error.

**«Se pagó de menos».** La simulación resta lo que la aprobada y sus complementarias ya pagaron (la función de la base recibe
el grupo, porque la planilla simulada no existe). Dice lo mismo que después paga la complementaria, más el recargo. Migración
`0228` de Planilla.

**Recargo que quedó en un día común** (asueto eliminado, movido, inactivado o acortado). La planilla avisa persona y fecha, no
se aprueba (`recargos_en_dia_comun`) y el botón lo vuelve día común: anula el recargo y restituye lo que se había anulado
al recargar; si se anotó a mano, pasa a un día o medio día de jornal. En el asueto acortado a medio día, la mañana queda común
y la tarde conserva el recargo. Si no se puede saber (otra fracción o destajo sin unidades previas), pide arreglarlo en
«Novedades».

Correcciones de la revisión:

- A quien cobra sueldo, en el asueto acortado se conservan las horas de la tarde (horas menos media jornada), sin anotar la
  mañana. Como no hay cómo anotársela, solo se le señala el recargo de la jornada entera o más; menos pudo ser todo de la
  tarde.
- Lo producido no se cambia por medio jornal: en el asueto acortado, un recargo de destajo, con lo producido o sobre
  unidades pide anotarlo en «Novedades». Las unidades de la mañana cuentan como día común.

**Leves de QA-15.** El asueto de la empresa en un día que ya es de ley o de fiesta local avisa que se paga una sola vez; la
fiesta de fecha única ya no dice que «no se pagará» una anual que ya pasó; la complementaria sin nada lo dice con su propio
mensaje (no se impide crearla: se crea y después se le anota lo que falta, y así lo usan los pagos a mano).

Lo ya aprobado no se recalcula. Si la fórmula nueva da más que lo aprobado, una complementaria puede pagar la diferencia.

Pendientes:

- El abogado o el contador confirma que el asueto de la empresa en descanso queda fuera del promedio (incluirlo daría 178.29),
  la lectura de la feria en domingo y coteja los artículos con el Diario de Centro América. Certeza del dictamen: alta en que
  Q192.00 y Q128.00 estaban mal; media en que Q160.00 sea exacto.
- Libro de salarios: «Días trabajados» no cuenta el asueto trabajado (solo salen sus horas extraordinarias). Sin cambio.
- El promedio mira 14 días antes: sin la planilla anterior aprobada, un asueto más viejo se calcula con menos fechas, y en
  destajo sin datos se excluye.
- A quien cobra sueldo, un recargo de más de media jornada y menos de la jornada entera anotado antes de acortar el asueto no
  se señala: no se sabe si incluyó la mañana. El recargo que venga de El día o de una cuadrilla se corrige donde se anotó.

Restos leves de la revisión de ASU-PROM: en un medio asueto a destajo, el mensaje mandaba a «Novedades» sin decir cómo
anotarlo (**resuelto en CA-DET-3 y PL-MED**: se anotan todas las unidades del día y la planilla pregunta cuántas fueron de la
tarde; la tarde queda en horas con lo producido, que desde PL-MED sí se puede escribir); si el mismo día hay unidades y 8 h con recargo a mano y se elimina el asueto, el botón suma un jornal encima de las
unidades; con jornadas de centésimas impares conviene redondear la media jornada. QA-15 dejó capturas fuera del repositorio.

## REC-1, hecho (2026-12-28): lo que halló QA-17

**«Volver día común» no adivina por la hora.** Las horas con recargo guardan qué días comunes anularon
(`novedades.comunes_anuladas`, vacío si se escribieron a mano) y la mañana que el botón agregó en un medio asueto
(`manana_agregada_id`), migración `0229` de Planilla. Se restituye exactamente eso, con sus observaciones; lo que se haya
anulado a mano no revive. El recargo que queda en un asueto acortado hereda lo guardado.

- Un recargo anterior (dato nulo), aunque se escribiera a mano, se rechaza: «El recargo de … del dd/mm/aaaa … anule sus horas
  en «Novedades» y anote allí lo que trabajó». No se le pone el dato a lo viejo.
- Si además del botón hay otro día común o unas horas con recargo a mano en esa fecha, tampoco se restituye: se pide dejarlo en
  «Novedades», para no pagar dos veces.
- Si la mañana que agregó el botón ya no está (anulada a mano o con «No trabajó»), tampoco se restituye: se pide anotar en
  «Novedades» lo trabajado. No hay un segundo «Pagar con recargo» sobre las horas del primero: si el medio asueto pasa a
  día entero, la mañana queda pendiente y el botón la rechaza («ya está anotado»), sin cambiar nada.
- El escrito a mano (dato vacío) sigue como en ASU-PROM: sus horas pasan a día o medio día de jornal.
- En el programa no queda otra regla que relacione registros por la cercanía de sus horas.

**Una persona no traba a las demás.** En las cuatro salidas cada persona se resuelve en su propio punto de guardado; la
respuesta trae `sinResolver` (quién y por qué). Si no se pudo ninguna, se responde el error y no cambia nada.

**Séptimo de un asueto creado tarde.** No daba igual: el asueto sobre un día ya trabajado se pagaba pero no entraba en la base.
Ahora entra entero (los días acreditados siguen sin pasar de uno por fecha), también en el promedio; y el monto de salario
extraordinario anotado en la fecha de un asueto cuyo día se pagó como común entra en la base, porque es el recargo que faltó.
Semana del 7 al 13 con el 10 declarado tarde (ordinaria + complementaria = todo junto):

| Séptimo | Antes | Sin anotar el recargo | Con el recargo como monto |
|---|---|---|---|
| Ana (jornal Q128.00) | Q160.00 | Q181.33 | Q192.00 (monto Q64.00) |
| Dino (destajo, 30 cajas) | Q260.00 | Q292.50 | Q308.75 (monto Q97.50) |

- Cambia una regla de PL-DESC-a: con el asueto anotado como día común (estado que no se puede aprobar) la base incluye
  ahora las dos cosas. Se ajustaron dos pruebas que esperaban lo anterior (Q105.30 pasa a Q126.36; Q91.67 a Q110.00).
- El recargo como monto se reconoce por: concepto de salario extraordinario, fecha de un asueto y día común en esa fecha. El
  aviso de la aprobada pide ponerle la fecha del día.

**Leves.** El panel no ofrece «Pagar con recargo» en un día que no ha llegado; el recibo (PDF y pantalla) dice la fecha de cada
asueto; los nombres de las tarjetas de recibos se parten en vez de cortarse.

Pendientes:

- El contador confirma la base del séptimo descrita arriba.
- Un día de descanso (no asueto) pagado como común en una planilla vieja y completado con monto no suma el recargo al
  séptimo, y su conteo de días difiere del de todo junto.
- Con la falta que quita el séptimo y destajo, el recargo anotado como monto no entra en la base reducida.

## Destajo trabajado en asueto: dictamen de `abogado-laboral-guatemala` (28-12-2026, resumido)

**Regla.** Si la tarde (o el día de asueto o descanso) se trabajó a destajo, se paga **lo producido × 1.5, nunca menos que la
hora mínima × 1.5**. El asueto conserva su pago aparte.

| Punto | Fuente | Certeza |
|---|---|---|
| El 24 y el 31 de diciembre son asueto desde las 12:00 | CT art. 127 | Alta |
| Trabajado en asueto: se conserva el pago del asueto y lo trabajado es extraordinario | CT art. 128 | Alta |
| Lo extraordinario lleva al menos 50 % más sobre el mínimo o lo pactado, si es mayor | CT art. 121 | Alta |
| El destajo es una forma de pactar el salario: el precio por caja es lo pactado | CT art. 88 | Alta |
| Por eso el 50 % va sobre lo producido esa tarde, con el mínimo como piso | arts. 88, 121 y 128 juntos | Media-alta (interpretación; sin criterio de la Inspección ni jurisprudencia) |
| El promedio de la semana anterior paga el asueto, no las horas trabajadas | CT art. 129 | Alta y media-alta |
| A destajo el séptimo es la sexta parte de lo devengado: el error también lo bajaba | CT art. 126 | Alta |

Si esa tarde hizo otra labor pactada por hora o por día, se paga esa tarifa × 1.5 con el mismo piso: manda lo que hizo, no su
forma habitual de cobro.

**Ejemplo (24-12-2026).** Caja a Q6.50, 20 en la mañana y 20 en la tarde (4 h), promedio anterior Q260.00 diarios, mínimo
agrícola de 2026 Q119.21 al día (hora Q14.90).

| Concepto | Correcto | Con 4 horas en «Novedades» |
|---|---:|---:|
| Mañana: 20 x Q6.50 | Q130.00 | Q130.00 |
| Medio asueto: Q260.00 / 2 | Q130.00 | Q130.00 |
| Tarde | 20 x Q6.50 x 1.5 = Q195.00 | 4 x Q14.90125 x 1.5 = Q89.41 |
| Total | **Q455.00** | Q349.41 |

Faltaban Q105.59 y Q17.60 de séptimo. Con 4 cajas en la tarde (Q26.00) lo correcto sí es Q89.41, porque manda el mínimo.
Con 40 cajas y el asueto de día entero, 8 h a la mínima daban Q178.82 en vez de Q390.00.

**Riesgo:** reclamo por la diferencia, prestaciones e IGSS sobre una base menor y observación en una inspección.

Por confirmar: los artículos se leyeron en resúmenes de jurista.com.gt (en WIPO Lex se comprobó que existen) y falta
cotejarlos con el Diario de Centro América antes de citarlos en pantalla; el mínimo de 2026 con el Acuerdo Gubernativo
256-2025; conviene consultar a la Inspección General de Trabajo (la autoriza el dueño).

> **Respuesta del representante del usuario (2026-12-29): destajo trabajado en asueto, medio asueto o descanso.**
> 1. Las horas con recargo escritas a mano a quien trabajó a destajo, sin lo producido, se guardan con aviso y se calculan, pero **impiden aprobar**. Bloqueo fijo: completa los puntos 4 y 9 de la respuesta del 2026-12-28 (CT arts. 121 y 128).
> 2. Salidas: «Anotar lo producido» (concepto y unidades; se paga lo producido × 1.5 y nunca menos que la hora mínima × 1.5) o «Hizo otra labor por hora o por día» (tarifa pactada × 1.5 con el mismo piso, con motivo y auditoría). No hay «aprobar de todos modos».
> 3. Las unidades anotadas en un medio asueto se señalan y se pregunta cuántas fueron de la tarde. Sin respuesta no se aprueba. «No trabajó en la tarde» es una respuesta válida.
> 4. Si nadie las separó, se propone un reparto por horas (horas de la tarde entre horas trabajadas ese día; la mitad si no se conocen). Lo que no se parte se redondea a favor de la tarde. Es editable, trae el motivo escrito, se confirma para varias personas a la vez y queda en auditoría como estimado. Nunca se aplica solo.
> 5. La propuesta es configurable por cuenta y empresa: `por_horas` (de fábrica) o `sin_propuesta`. Responder y pagar el 50 % de la tarde no son configurables. El porcentaje sigue como parámetro de ley.
> 6. Lo resuelve quien ya puede anotar novedades y calcular; aprueba otra persona, según `planilla.aprobacion.misma_persona`. Sin permisos nuevos. Lo aprobado no se recalcula: se avisa la diferencia y se ofrece la complementaria.
> 7. Orden: primero los mensajes. La ventana con lo producido, los bloqueos y el reparto salen juntos en un paso posterior, obligatorio antes de la primera planilla real con destajo en un medio asueto. El bloqueo no se enciende antes que la ventana.
> 8. Por confirmar, sin frenar: que el 50 % va sobre lo producido (interpretación del abogado, certeza media-alta), el reparto por horas (certeza media) y el cotejo de los artículos con el Diario de Centro América.

## PL-MED, hecho (2026-12-29)

Los mensajes a) a d) del dictamen ya habían salido en CA-DET-3. Este paso es el arreglo de fondo, sin migración.

- **Ventana «Trabajo en descanso o asueto»:** a quien va a destajo se le pide qué produjo (concepto por unidad) y cuánto. El
  precio es el de su condición o el del concepto y la hora vale lo producido entre las horas; el cálculo pone el piso.
- **Bloqueos al aprobar:** `horas_a_destajo_sin_producir` y `unidades_de_medio_asueto_sin_separar`.
- **Panel de la planilla:** «Anotar lo producido» u «otra labor por hora o por día», y el reparto de las unidades («Repartir
  a las N», con resumen antes de anotar, o «No trabajó en la tarde»). Van en `POST …/dias-en-descanso` (`anotar_lo_producido`,
  `otra_labor`, `repartir_la_tarde`).
- **Configuración:** `planilla.asueto.reparto_de_la_tarde` (`por_horas` de fábrica o `sin_propuesta`), por cuenta y empresa,
  auditada.
- **Aprobada:** avisa quiénes; en las unidades, la diferencia estimada con el reparto por horas.

Decisiones al programar:

- «A destajo» es quien ese día cobra a destajo o tiene unidades en esa fecha.
- Lo de la mañana queda marcado en `parte_del_dia` (entre todas las novedades de unidades, medio día).
- No se pregunta si esa fecha ya tiene un monto de salario extraordinario (la vía de CA-DET-3). Con horas con recargo sí se
  pregunta (corregido en la revisión): se confirma cuántas unidades ya están en ellas y se quitan, o que todas son de la
  mañana. En una aprobada con horas con recargo no se avisa.
- Quien corrige lo anotado desde la planilla queda como interviniente.
- Lo producido se multiplica por el precio con sus cuatro decimales.
- El reparto propuesto es tarde / (media jornada + tarde); la oficina ve 4 h y la mitad, y puede cambiar ambas.
- La tarifa de otra labor y el precio de lo producido se guardan como el precio de la hora; lo dice la auditoría con el motivo.
- Lo de una jornada o de El día no se reparte desde la planilla (solo «No trabajó en la tarde»); para repartirlo se quita allí
  y se anota en «Novedades».
- El mensaje del medio asueto a destajo ahora manda a anotar todas las unidades y responder en la planilla.

Pendientes:

- Recorrido en navegador, también a 390 px.
- Lo del punto 8 de la respuesta y la consulta a la Inspección.
- Unidades de varios conceptos en el mismo día: se corrigen en «Novedades».
- La regla «ya respondido» con un monto extraordinario: un monto de otra cosa en esa fecha también calla la pregunta.
- En la aprobada el aviso sigue aunque ya se haya pagado por complementaria y la diferencia no incluye el séptimo.
- El Excel de novedades no trae columnas de lo producido: lo que llegue así se resuelve en el panel.

> **Respuesta del representante del usuario (2026-12-29): asueto por venir y restos del medio asueto.**
> 1. **Asueto que aún no llega (provisional; el dueño tiene la pregunta y su respuesta manda):** aprobar avisa y no impide.
>    Variable auditada `planilla.aprobacion.asueto_por_venir` (`avisar` de fábrica, `pedir_motivo` o `impedir`), por empresa e
>    instalación. El aviso dice fecha y personas, y queda en la auditoría.
> 2. Un asueto de la empresa que ya está en una planilla aprobada cuenta como «usado» aunque su fecha no haya llegado: no se
>    elimina ni se mueve.
> 3. Un monto de salario extraordinario en la fecha ya no calla la pregunta de la tarde: se pregunta si es ese recargo. Con «sí»
>    se dice cuántas unidades fueron de la tarde y, si el monto no alcanza, no queda resuelto. Con «no» sigue la pregunta
>    normal. Sin respuesta no se aprueba; si el monto cambia o se anula, se pregunta otra vez.
> 4. Toda acción del panel deja a quien la hace como interviniente, también «No trabajó», «Descansó otro día», «Volver día
>    común» y anular (S1). No aprueba esa planilla, salvo `planilla.aprobacion.misma_persona`.
> 5. No se pueden quitar más unidades que las producidas en las horas con recargo, ni ninguna si esas horas son de otra labor
>    sin producido. Si se quitan menos, se avisa con la cifra y se confirma.
> 6. En una planilla aprobada, el aviso descuenta lo pagado por complementaria, incluye el séptimo y desaparece cuando no falta
>    nada. Mientras tanto, el texto dice que se revise.
> 7. La mañana ya dicha cuenta también los días a jornal. El panel no anuncia en un asueto entero la pregunta del medio asueto.
>    Varios conceptos se corrigen en «Novedades»; lo de una jornada o de El día, en su origen. El Excel sigue sin columnas de lo
>    producido.
> 8. Los puntos 3, 4 y 5 y los dos arreglos del 7 van en un solo paso, obligatorio antes de la primera planilla real con
>    destajo en un medio asueto. El 6 puede ir después, con su texto provisional en ese paso.
> 9. **Escalado al dueño:** la consulta a la Inspección General de Trabajo. Se recomienda hacerla sin nombrar a ninguna
>    empresa, antes del primer cliente con destajo; no frena nada.

## DET-4B, hecho (2026-12-29)

Puntos 1 a 5, 7 y el texto provisional del 6.

- **Monto en la fecha:** columna `es_recargo_de_la_tarde` (migración `0233` de Planilla); el panel pregunta «¿es el recargo de
  la tarde?».
- **Asueto por venir:** la revisión y la ventana de aprobar lo dicen con fecha y número de personas; con `pedir_motivo` piden
  el motivo y con `impedir` el botón queda apagado y el servidor rechaza. Inactivar un asueto ya pagado y por venir lo apaga
  desde el día siguiente al último pagado, para que siga «usado» (migración `0234`).
- **Visto en navegador** (390 px y PDF): panel de destajo, aviso al aprobar, tarjeta de recibo con «Sin DPI», marco contable
  por ejercicio, firmas del flujo de efectivo y columnas de la boleta de destajo. Sin celular real ni modo oscuro.

Pendiente:

- El punto 6 completo (descontar complementarias, incluir el séptimo y quitar el aviso cuando no falte nada).
- La consulta a la Inspección (dueño).
- La pregunta del punto 1 la tiene el dueño.
