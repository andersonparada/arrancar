# Guía: cargar los saldos iniciales de planilla y hacer la primera planilla

*Para la oficina. Vale para cualquier empresa que ya pagaba sueldos antes de empezar en Arrancar.*

## 1. Antes de cargar: junte los papeles

Por cada persona que ya trabajaba el día del **corte** (el día anterior al inicio de la empresa en Arrancar):

| Campo en «Saldos iniciales» | De dónde sale |
|---|---|
| Ordinario desde el 1 de diciembre | Lo ordinario devengado del 1 de diciembre al corte: salario, jornal, destajo, séptimo, asuetos y vacaciones gozadas. Sin horas extra ni bonificación incentivo |
| Ordinario desde el 1 de julio | Lo mismo, del 1 de julio al corte |
| Días suspendidos desde el 1 de diciembre y desde el 1 de julio | Constancias del IGSS y suspensiones que la empresa pagó sin IGSS |
| Ya pagado del período, y pendiente del período anterior | Recibos firmados de aguinaldo y Bono 14 |
| Provisiones | Las cifras del sistema anterior o del contador |

**Días suspendidos.** Si la persona no tuvo ninguna suspensión, escriba **0**. Deje el campo vacío solo si todavía nadie lo
revisó: la revisión del cierre lo avisará. No pueden pasar de los días que hay entre el 1 del período (o el ingreso) y el
corte: con corte al 31 de diciembre, 31 desde diciembre y 184 desde julio. Sin este dato, a quien cobra por día, hora o
destajo le saldrían menguados el aguinaldo y el Bono 14. Son **días de
calendario**, con descansos y asuetos incluidos: una semana suspendida son 7, no 6. Sin decimales.

## 2. Revise los avisos del cierre

Antes de cerrar la carga inicial, la revisión avisa, sin bloquear:

- **Ordinario en cero** de alguien que ya trabajaba: casi siempre se olvidó.
- **Provisión que no cuadra** con lo ordinario ÷ 12 menos lo ya pagado (margen de Q1.00).
- **Días suspendidos sin declarar.**

## 3. Segunda mitad del aguinaldo

Si en diciembre pagó solo el 50 %, la otra mitad vence el **31 de enero** (Decreto 76-78, art. 2; para 2026, el 31 de enero
de 2027). Cárguela en «Aguinaldo pendiente del período anterior» y páguela desde «Novedades», como monto de aguinaldo de
ese período, antes de esa fecha.

## 4. La primera planilla empieza el día de inicio

La primera planilla va **del día de inicio de la empresa** al fin del período del grupo, aunque sea corta (por ejemplo, del
1 al 3 de enero). No la haga desde el lunes 28 de diciembre: esos días ya se pagaron en el sistema anterior y se pagarían y
se reservarían dos veces. La ventana «Nueva planilla» propone la semana en que se abre: si la hace después, escriba usted en «Del» el día de inicio. Si el período cruza el inicio, la ventana lo avisa.

Arrancar no deja crear ni aprobar una planilla de un período terminado antes del día de inicio (en Bono 14 y aguinaldo,
de una que se devengó antes), y no deja mover el inicio si quedan planillas aprobadas antes de la fecha nueva.

**Si la empresa empieza a mitad de mes**, la declaración del IGSS y el ISR de este mes se completan con lo pagado fuera de
Arrancar.

**Séptimo día de esa semana.** Arrancar paga la parte que corresponde a los días del período: con semana de 6 días, el
asueto del viernes 1 y el sábado 2 trabajado dan 2/6 del séptimo. La parte de lunes a jueves (28 al 31 de diciembre), con
sus 4/6, se paga en el sistema anterior.

## 5. El Bono 14 de julio, mientras no exista su planilla

Regístrelo en la planilla, desde «Pago de aguinaldo o Bono 14», con el período que empezó el 1 de julio del año anterior.

- **Páguelo en una planilla que termine el 30 de junio o después.** No basta con que la fecha de pago sea de julio: una
  semana o catorcena que termina el 26 o 27 de junio toma el corte del año anterior. Si su empresa lleva la contabilidad en
  Arrancar, ese pago iría entero al gasto y la provisión quedaría sin usar. La pantalla lo avisa.
- **No se paga dos veces.** Al aprobar, el sistema vuelve a leer lo pagado: si cambió después de calcular un finiquito,
  pide volver a calcularlo. Si lo pagado pasa de lo que corresponde, pide un motivo.
- **Para anular** un pago que un finiquito aprobado ya restó, anule primero ese finiquito.
- **Un anticipo en el año** (antes de que cierre el período) va al gasto. No lo corrija con una partida a mano en la cuenta
  de provisión: se liberará desde el sistema más adelante.
