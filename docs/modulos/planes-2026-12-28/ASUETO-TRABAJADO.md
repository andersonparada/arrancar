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
