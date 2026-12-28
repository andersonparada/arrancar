# Día común anotado en un asueto o descanso, y su bonificación (28-12-2026)

Dictamen de `contador-guatemala` sobre lo visto en QA-12 (quincena del 1 al 15 de diciembre, jornal Q128.00, asueto el 8 trabajado).

1. **La bonificación va una vez por fecha**, también en asueto o descanso trabajado: el Decreto 37-2001 fija Q250.00 al mes y no regula días; lo
   trabajado en asueto es extraordinario (CT art. 128) y no genera otra. Certeza media-alta: no halló norma ni criterio oficial expreso.
   Hoy: 13 laborados (incluye el 8) + 1 asueto + 1.83 séptimos = 15.83 días, Q131.94. Correcto: 14.83 días, **Q123.61**.
2. El tope de Q250.00 al mes existe y tapa el error con el mes completo; con faltas, ingreso o salida a medio mes quedan Q8.33 de más.
3. **Error mayor, contra el trabajador:** el 8 se anotó como día común y se pagó sin recargo, Q128.00 + Q128.00. Lo correcto es asueto Q128.00 +
   8 h × Q16.00 × 1.5 = Q192.00. Faltan Q64.00, más Q32.00 de séptimo si esas horas entran en su base (PE-4, §27). La quincena pasaría de Q2,158.61
   a Q2,246.28. La vía correcta ya existe: «Trabajo en descanso o asueto». La captura común solo avisa al guardar.
4. **Qué cambiar:** en `asuetos.ts`, sumar a la bonificación `mín(parte, 1 − días ya pagados en esa fecha)`, incluidos los de planillas aprobadas; el
   mismo tope en `septimo.ts` si el descanso se anotó como día común; el asueto que cae en descanso paga los dos salarios (CT art. 127), pero una sola
   bonificación; y aviso al calcular y aprobar si hay un día común en asueto o descanso. Lo aprobado no se recalcula.
5. **Para el representante:** ¿ese día común solo avisa o impide aprobar? El contador recomienda impedir, como en El día de la cuadrilla.
