# Restos de SEP-2 y PL-20c-2 (28-12-2026)

## SEP-2

- Los dos hallazgos quedaron resueltos en su causa (revisado leyendo el código; no corrí pruebas). (1) `JustificarFalta` hace todo en una transacción: clave de idempotencia con candado, planilla y persona bloqueadas, relectura de la falta, rechazo si ya hay permiso y anulación solo si ninguna planilla cerrada la tomó. `planilla-justificar-falta.api.prueba.ts` cubre el reintento, otra persona, dos envíos a la vez y el pago único en ordinaria y complementaria. (2) El caso lo decide el estado real de la planilla en el servidor; sin poder leerla, el cliente dice `sin_leer` y ya no 'cerrada'. Lo cubren la prueba del anotador sin permiso y la del plan en el cliente.
- servidor/src/modulos/planilla/aplicacion/casos-uso/novedades/justificar-falta.ts, `exigirPorJustificar`: solo mira si el PRIMER día de la falta ya está justificado (`hasta: fecha, terminaDesde: fecha`). Con una falta de 3 días y un permiso con goce ya anotado en el segundo, justificarla pagaría ese día dos veces, aunque el comentario dice «Nunca deja dos permisos del mismo día». Es bajo porque las pantallas anotan faltas de 1 día y el Excel de novedades solo trae pagos de prestaciones: solo se llega por la API. Arreglo: poner en `hasta` el último día de la falta (`sumarDias(fecha, ceil(cantidad) - 1)`), con su prueba. `faltasPorJustificar` del cliente también compara solo la fecha de inicio.
- Mismo archivo: no revisa si ese día ya tiene trabajo anotado (`dias`). Una falta de un día completo junto a un día trabajado en la misma fecha, justificada con goce, pagaría los dos. El servidor ya admitía esa combinación al registrar una ausencia, y la cuadrícula y la Asistencia no dejan tocar un día ya anotado.
- cliente/src/modulos/planilla/composables/novedades/usar-asistencia-de-cuadrilla.ts: al cambiar la fecha se vuelve a pedir la lista de personas sin descartar respuestas viejas. Con mala señal y dos cambios seguidos puede quedar la lista de la otra fecha, o rearmarse las filas y perder marcas recién puestas. Si se borra la fecha, se pide `enFecha` vacía y sale un aviso de error.
- cliente/src/modulos/planilla/composables/faltas/usar-faltas-de-la-persona.ts: `desdeCuando` usa la fecha UTC y no la de la empresa; solo corre un día el límite de los seis meses.
- servidor/src/modulos/planilla/http/novedades.controlador.ts: la respuesta de «Justificar» y el error `falta_en_planilla_calculada` dan el número de la planilla a quien no tiene `planilla.planillas.ver`. No incluye montos.
- `GET /planilla/trabajadores?enFecha=` solo tiene prueba de quien todavía no había entrado; falta la de quien ya se había ido.

Pendientes de quien programó:

- Fallo 3, sin cambios: la bonificación suma Q58.34 (41.67 + 16.67) contra Q58.33 de la semana completa. No se arregla en un solo lugar: la complementaria no recibe los días de bonificación que ya pagó la ordinaria.
- Comprobado con una prueba: a quien tiene sueldo fijo, la complementaria no le devuelve el día de una falta justificada con goce (sale en Q0.00). La ventana lo avisa y manda pagarlo como un monto; arreglarlo es cambiar el motor.
- No probé en pantalla pagar ese monto en la complementaria de una persona con sueldo fijo, que es la salida que la ventana propone.
- En el recibo, «Justificar» no sale para una falta de un tramo anterior al período (semana partida); queda en la ficha de la persona.
- Por confirmar con el contador (de QA-12): un asueto trabajado cuenta dos días de bonificación en la quincena.
- El rechazo del segundo permiso es solo de «Justificar»: la captura de «Novedades» (y su API) todavía admite dos ausencias el mismo día, con lo que se podría pagar dos veces escribiéndolas a mano. Quedó anotado en SEPTIMO-CON-FALTA.md.
- La comprobación de «ese día ya está justificado» cuenta días de calendario: un permiso de varios días que salta el descanso podría no cubrir su último día.
- El coordinador debe correr la suite completa al integrar y borrar las bases del prefijo t_sep2.

## PL-20c-2

- Resuelto en su causa (los dos hallazgos eran el mismo): `fotoDeLosSuspendidos` guarda `suspendidosDelPeriodo` y `suspensionPorDeclarar` con los tres métodos, en claves propias. La boleta (vía `computoDto`) y la pantalla (vía `cuentaDelComputo`) los leen con la misma función, `suspensionDeLaFoto`. La constancia del finiquito sigue leyendo `diasSuspendidos` y no cambia. Las fotos viejas sin el dato omiten el renglón, no dicen «Ninguno».
- Pruebas leídas, no corridas: `suspension-en-el-promedio.prueba.ts` (líneas 158 a 186) va del motor a la cuenta con sueldo vigente, promedio para todos y saldo sin declarar; los tres casos fallarían sin el arreglo, porque antes salía «Ninguno». La boleta se prueba con 84 días a sueldo fijo.
- Cuentas a mano, coinciden con el motor. Caso 3: sueldo vigente Q4,600.00 contra promedio (24,000 + 27,600) ÷ 12 = Q4,300.00; paga Q4,600.00 y dice «60 (no bajan este pago)». Caso 4: 33,720 ÷ 12 = 2,810 × 365 ÷ (365 − 84) = Q3,650.00, con 84 días suspendidos.
- Si el saldo inicial no declaró los días pero hay suspensiones anotadas después del corte, la boleta dice solo «Sin declarar» y calla las anotadas, aunque con doceava sí corrigen el promedio. Convendría, por ejemplo, «60 anotados; sin declarar hasta el corte». Archivo: servidor/src/modulos/planilla/aplicacion/prestacion-anual/cuenta-de-la-prestacion.ts, línea 42.
- A sueldo fijo sin días declarados en el saldo, la cuenta dice «Sin declarar», pero no sale el aviso `dias_suspendidos_sin_declarar`, que lee la clave que solo se guarda con doceava. Con sueldo vigente la cifra no cambia; es aceptable.
- Cuando el método es `promedio`, la cuenta muestra «Promedio de lo ganado» sin el total ganado ni la división entre 12, así que la persona no puede rehacer la cuenta con el papel. Convendría mostrar «Salario ganado en el período», como en doceava.
- Falta una prueba de `computoDto` con las claves nuevas: la de la boleta arma el DTO a mano y no cubre el paso de la base al DTO. El código leído es correcto.
- Resuelto (los dos hallazgos eran el mismo): la foto del cómputo guarda `suspendidosDelPeriodo` y `suspensionPorDeclarar` con los tres métodos (dominio/calculo/finiquito/suspension-de-la-foto.ts), y los leen la cuenta de la pantalla y el DTO de la boleta. La constancia del finiquito sigue leyendo sus claves de antes. Hay pruebas de sueldo vigente, promedio para todos, saldo sin declarar, saldo en cero y foto sin el dato; con el código anterior habrían salido «Ninguno» y fallarían. Lo comprobé leyendo el código, sin correr pruebas.
- servidor/src/modulos/planilla/aplicacion/casos-uso/prestacion-anual/ver-resumen.ts: el renglón «Días suspendidos» sale a quien tiene `planilla.planillas.ver` aunque no tenga `planilla.novedades.ver`. El mismo resumen sí le oculta el permiso sin goce, y la revisión de la cuota mínima le oculta `suspension_en_el_mes`. No lo cuento como medio porque los avisos del recibo ya muestran a esa misma persona el primer día de incapacidad. Conviene decidir una sola regla y, si es dato reservado, quitar el renglón de la pantalla sin ese permiso.
- servidor/src/modulos/planilla/aplicacion/prestacion-anual/cuenta-de-la-prestacion.ts, `textoDeSuspendidos`: si el saldo inicial no declaró los días pero después del corte hay días anotados, dice solo «Sin declarar» y se pierde el número conocido. Sería más claro «60 desde el corte; antes, sin declarar».
- Con sueldo vigente y saldo sin declarar, la cuenta dice «Sin declarar» pero no sale el aviso que explica dónde anotarlo, porque `dias_suspendidos_sin_declarar` solo se emite con el método `doceava`. No cambia la cifra.
- Falta una prueba de ida y vuelta por la base (guardar el cómputo, leerlo con `computoDto` e imprimir la boleta) para sueldo fijo con suspensión: el mapeador nuevo solo se cubre por partes, porque la prueba de la boleta recibe el DTO ya armado.
- Ya anotado como pendiente en docs/modulos/diseno-planilla.md: la boleta no lleva DPI, forma de pago ni fecha y documento de lo ya pagado.

Pendientes de quien programó:

- La migración 0220 de Planilla puede chocar en número con la rama SEP-2: revisarlo al unir.
- El coordinador debe borrar las bases con prefijo t_pl20c2 (BD_PRUEBAS=t_pl20c2 npm run bd:limpiar-pruebas -w servidor) y correr la suite completa. La base t_pl20c2_1 quedó con los datos de la comprobación en el navegador.
- La boleta no lleva DPI, forma de pago ni fecha y documento de lo ya pagado, que menciona la constancia mínima.
- El aviso de mayo en la lista de planillas, que viene del diseño, no entró.
- En el navegador no se vieron el período estimado, una persona «Lista» ni más de un grupo; solo se cubren con pruebas de lógica.
- Falta el ensayo de la primera semana de junio con datos de la finca. El aguinaldo sigue sin activarse (PL-20d).
- Con sueldo fijo y días sin declarar, la boleta y la pantalla dicen «Sin declarar», pero sigue sin salir el aviso `dias_suspendidos_sin_declarar`. Ese aviso es de datos incompletos y obliga a dar un motivo al aprobar; no lo extendí porque la corrección no lo pedía.
- Los cómputos con sueldo vigente guardados antes de este cambio no muestran el renglón de días suspendidos hasta que se recalculen.
