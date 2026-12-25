# Dictamen del abogado laboral sobre las dudas abiertas de Planilla (2026-12-09)

Agente `abogado-laboral-guatemala`. Revisa §21, §22 y §22.12 de `diseno-planilla.md`. Veredicto: **correcto con ajustes**.
Cada punto dice si es ley, criterio (autoridad o jurisprudencia), práctica u opinión, con certeza alta, media o baja. El
texto literal de los artículos sale de compilaciones secundarias (jurista.com.gt, 2018): **cotejar con el DCA** antes de
llenar la columna `fuente`.

## 1. Embargos de salario (P-14; CT arts. 96, 97 y 82)

- Art. 96: inembargables los salarios mínimos (a) y el 65 % de los salarios de Q300 o más (e): embargable el 35 %.
- Art. 97: hasta el 50 % por alimentos presentes o debidos desde seis meses antes; quien paga deja libre la parte
  inembargable aunque haya varios embargos; los de alimentos tienen prioridad; no se aplican a la vez la proporción del 97
  y la del 96: cubierta la máxima, solo hasta un 10 % más para las demás obligaciones.
- Art. 82: la indemnización no se embarga salvo por alimentos.

| Situación | Regla para el motor (opinión, certeza baja a media) |
|---|---|
| Solo alimentos | Cada orden como la dicte el juez (casi siempre monto mensual fijo); entre todas, máximo 50 % de la base. |
| Solo comunes | Entre todos, máximo 35 % de la base; varias órdenes no multiplican el tope. |
| Alimentos y comunes | Alimentos primero; comunes entre todos hasta 10 % de la base; **tope total 50 %** (parámetro nuevo `embargo_total_max_con_alimentos_pct` = 50). |
| Alimentos atrasados de más de 6 meses | Sin privilegio: entran como embargo común. |

- **Art. 96 a) frente a e):** la lectura **literal** (la que hoy ordenan los juzgados) es: quien gana el mínimo o menos,
  inembargable salvo alimentos; quien gana más, hasta el 35 % del total aunque le quede menos del mínimo. La opción
  `excedente` (35 % del excedente sobre el mínimo) era la iniciativa 6452 de 2025, **archivada**: no es ley y debe
  quitarse. «Total con piso» es defendible pero retiene menos de lo ordenado. `excluyentes` tampoco tiene base.
- **Riesgo:** retener menos de lo ordenado hace responder al patrono ante el juzgado; retener más da reclamo al trabajador.
  Si una orden nueva no cabe, se retiene lo que cabe y se informa al juzgado.
- **Base:** salario ordinario, jornal, destajo, séptimo, asuetos, comisiones y horas extra **sí**; IGSS laboral e ISR se
  **restan antes**; bonificación incentivo **no** salvo que la orden la incluya; especie no; aguinaldo y Bono 14 solo si la
  orden lo dice (por cotejar); indemnización solo por alimentos. Si la orden dice otra base, manda la orden.
- **Varios juzgados:** alimentos primero; los comunes por **fecha de notificación al patrono**; cada embargo común tiene
  monto total (deuda y costas) y se detiene al cubrirse; sigue aunque cambie de puesto (CPCYM art. 307).
- **Cambios de datos:** quitar `excedente` y `excluyentes`; `planilla.embargos.base` = `literal` | `total_con_piso`
  (`literal` por omisión); combinación fija (arriba); en el descuento programado: clase `alimentos_presentes` | `comun`,
  juzgado, expediente, `fecha_de_notificacion`, forma monto mensual con tope por mes calendario, `alcanza_aguinaldo_y_bono14`
  e `incluye_bonificacion` (falsos por omisión); afectación `base_embargable`; avisos `embargo_sin_margen` («informe al
  juzgado») y `embargo_excede_limite`.

## 2. Asuetos del art. 127 en 2026

- Lista (ley, alta; Decreto 64-92): 1 de enero; jueves, viernes y sábado santos; 1 de mayo; 30 de junio; 15 de septiembre;
  20 de octubre; 1 de noviembre; 24 y 31 de diciembre (medio día desde las 12:00); 25 de diciembre; fiesta de la localidad.
  El core (`core/calendario/dominio/feriados-calculados.ts`) coincide.
- **Hecho en el core:** (1) **traslado del 30 de junio** (Decreto 42-2010 reformado por el 19-2018: martes o miércoles →
  lunes anterior; jueves a domingo → lunes siguiente; la CC en 2020 anuló el traslado del 1 de mayo y del 20 de octubre;
  en 2026 se gozó el lunes 29 de junio); debe ser regla del core. (2) **10 de mayo** para madres trabajadoras (Decreto 1794,
  por cotejar), sin traslado; necesita el dato `es_madre` del trabajador.
- Fiesta local: la de la localidad donde se trabaja, un día, sin traslado.
- **Asueto en el día de descanso:** se paga un solo día (el séptimo), no doble. El asueto pagado entre semana **cuenta como
  día y monto en la base del séptimo** (si no, el séptimo proporcional bajaría, lo que el art. 127 prohíbe): probarlo.

## 3. Trabajo en asueto o descanso (art. 128)

Se paga el día del asueto o descanso **más** el tiempo trabajado como extraordinario (≥ 50 %): con jornal Q124.64 y 8 horas,
Q124.64 + Q186.96 = Q311.60 (2.5 jornales); el «pago doble» se queda corto. Cuenta para el tope de 12 horas. La bonificación
incentivo no se paga otra vez. Propuesta: novedad `horas_en_descanso_o_asueto` (fecha y horas) que el motor valora como
extraordinaria y que entra en la base del séptimo de su semana.

## 4. Medio asueto (24 y 31 de diciembre)

Quien trabajó la mañana: jornal completo y bonificación diaria completa (la tarde trabajada, además, como extraordinaria).
Quien faltó la mañana sin justificación: medio asueto y media bonificación. En el día de descanso, solo el séptimo. Sueldo
mensual o quincenal: ya incluido (art. 129).

## 5. Contrato por temporada (cosecha)

- Es **plazo fijo** (art. 25 b: un hecho que forzosamente termina la relación), no obra determinada (que exige precio
  global por el resultado). Cambiar `obra_determinada` por `plazo_fijo` con modalidad `fecha` | `hecho`,
  `descripcion_del_hecho` y `fecha_de_fin_estimada`.
- Solo vale si la labor es temporal (art. 26): tabaco y milpa sí; **papaya** (cosecha todo el año), **ordeño** y **cuido de
  ganado** son permanentes. El tipo lo fija el puesto por la naturaleza de la labor, no el tipo de pago.
- Al terminar: sin indemnización; sí salarios, séptimos y asuetos pendientes, aguinaldo, Bono 14 y vacaciones
  proporcionales. Cada temporada cerrada y liquidada es relación nueva; si sigue en otras labores pasa a indefinido.
- Registrar: tipo y modalidad, descripción del hecho, fecha estimada de fin, `contrato_escrito` (y fecha de envío a la DGT),
  constancia del art. 27 si es verbal, causa `fin_de_plazo_u_obra`, finiquito mínimo, aviso `posible_contrato_indefinido`.

## 6. Art. 67 y antigüedad

Escala 1/2/3 meses (coincide con el contador; §5.3b todavía dice «9 → 4»). El primer umbral es estricto y los otros
inclusivos: hace falta columna `comparacion` (`mayor` | `mayor_o_igual`) o contar en días. Continuidad: art. 82 (no la cortan
enfermedad, vacaciones, licencias ni suspensiones); los contratos de temporada bien cerrados **sí** cortan la antigüedad.
Base: promedio de los últimos 6 meses (remisión al art. 82, por cotejar). El afiliado sin derecho al subsidio del IGSS
también entra en la escala.

## Preguntas de producto

| # | Pregunta | Recomendación |
|---|---|---|
| PE-1 | Lectura del art. 96 para embargos comunes | Literal por omisión; «total con piso» configurable por instalación con aviso `neto_bajo_minimo_por_embargo` |
| PE-2 | Combinación con alimentos | Alimentos primero, comunes hasta 10 %, total ≤ 50 % |
| PE-3 | Base embargable | Devengado salarial − IGSS − ISR, sin bonificación; aguinaldo y Bono 14 solo si la orden lo dice; manda la orden |
| PE-4 | Trabajo en asueto o descanso en fase 1 | Novedad de horas valorada a 1.5 por el motor |
| PE-5 | Tipo de contrato | Lo fija el puesto por la naturaleza de la labor; temporada = plazo fijo por hecho |
| PE-6 | Finiquito al terminar la temporada | Liquidación mínima en fase 1 (pendientes + aguinaldo, Bono 14 y vacaciones proporcionales) |
| PE-7 | 10 de mayo | Dato `es_madre` y asueto automático |
| PE-8 | Asueto en el día de descanso | ~~Un solo pago (el séptimo)~~ Reemplazado el 2026-12-23 (D22-6): se pagan los dos a quien gana por día |

## Por cotejar

Texto literal de los arts. 96, 97, 127 y 128 en el DCA; si aguinaldo y Bono 14 son embargables; número del Decreto 1794;
remisión del art. 67 al art. 82; artículo de la responsabilidad por terminar antes un plazo fijo.

Fuentes: ver el informe del agente (jurista.com.gt arts. 25, 26, 67, 82, 86, 96, 97, 127-133; iniciativa 6452 en Consortium
Legal y La Red 106.1; Decreto 19-2018; CC 2020 expediente 5536-2018; Infobae 17-06-2026 sobre el 29 de junio; Decreto 78-89).
