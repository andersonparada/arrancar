# Dictamen laboral PL-20: planilla de Bono 14 y aguinaldo

**Veredicto: correcto con ajustes.** El motor del finiquito sirve como base, pero no tal cual. Hay que corregir tres cosas antes de pagar:
- La suspensión del IGSS le baja el Bono 14 a quien cobra por día, hora o destajo.
- Nada impide pagarlo dos veces si un finiquito y la planilla anual están abiertos a la vez.
- Un saldo inicial sin «Ordinario desde el 1 de julio» paga de menos y nadie avisa.

Leí código y documentos; no corrí pruebas. `P` = `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla`. CT = Código de Trabajo.
Fuentes: [Decreto 42-92, compendio ONSEC](https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf) y [Decreto 76-78, transcripción](https://static1.squarespace.com/static/5b32a0ac1aef1dbebf5c28dc/t/5bf6bf5ab8a045b4c0029adc/1542897499017/Ley+Reguladora+del+Aguinaldo+Decreto+76-78.pdf). Leí ambos completos, pero no el Diario de Centro América (DCA). Los artículos del CT los vi en resumen de Jurista (versión 2018).

## 1. Reglas

| # | Regla | Tipo y fuente | Certeza |
|---|---|---|---|
| 1 | Bono 14: 100 % de un salario ordinario mensual; base, el **promedio de lo ordinario devengado en el año que termina en junio** | Ley, 42-92 arts. 1 y 2 | Alta |
| 2 | Aguinaldo: 100 % del salario ordinario mensual por año continuo, o su parte | Ley, 76-78 art. 1; [Constitución 102 j](https://www.conceptosjuridicos.com/gt/articulos/constitucion-articulo-102/) | Alta |
| 3 | Aguinaldo del 1-dic al 30-nov: el decreto **no** fija esas fechas | Práctica | Alta |
| 4 | Entran sueldo, jornal, destajo, séptimo, asuetos y vacaciones gozadas | «Ordinario» es ley; la lista es interpretación | Alta |
| 5 | Comisiones habituales: entran. Las guías publicadas se contradicen; no hallé sentencia | Opinión | Media |
| 6 | Horas extra: no entran. Si son fijas todo el año, pueden alegar que son salario ordinario | Ley («ordinario») y opinión | Alta / media |
| 7 | Bonificación incentivo de ley (Q250): no entra | Decreto 78-89, por el diseño (no releído) | Alta |
| 8 | Comida, casa u otra ventaja fija: entra | [CT 90](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-90), último párrafo | Media-alta |
| 9 | Mínimo: es piso del **salario devengado**, no del monto del bono. Con año completo sale al menos el mínimo mensual; con menos tiempo, su proporción | Opinión | Media-alta |
| 10 | Menos de un año: proporcional al tiempo laborado, aunque sea un día | Ley, 42-92 art. 2 | Alta |
| 11 | «150 jornadas» del trabajador de campo (76-78 art. 10): **no la use para negar el pago**. La Constitución y el 42-92 dan la parte proporcional sin ese mínimo | Opinión | Media-alta |
| 12 | Licencias y suspensiones, con o sin goce, no cortan la continuidad | Ley, 76-78 art. 3; vale para el Bono 14 por 42-92 art. 5 | Alta |
| 13 | Enfermedad, accidente o maternidad con IGSS **no reducen** el Bono 14 | Un inspector del Ministerio, sin nombre, en [Prensa Libre, jun-2026](https://www.prensalibre.com/economia/la-suspension-del-igss-afecta-el-bono-14-esto-explica-el-ministerio-de-trabajo/) | Media-alta |
| 14 | Falta injustificada: a sueldo fijo no baja el bono; por día o destajo baja sola, porque no devengó | Opinión | Media |
| 15 | Permiso sin goce: la continuidad sigue, pero no hay salario que promediar | Opinión | Media |
| 16 | Quien termina antes cobra lo proporcional desde el 1 de julio, por cualquier causa | Ley, 42-92 art. 3; aguinaldo «inmediatamente», 76-78 art. 5 | Alta |
| 17 | Bono 14: del 1 al 15 de julio (2027: jueves 15) | Ley, 42-92 art. 3 | Alta |
| 18 | Aguinaldo: 50 % del 1 al 15-dic y 50 % del 16 al 31-ene; con el 100 % en diciembre no se debe nada en enero | Ley, 76-78 art. 2 | Alta |
| 19 | Anticipos: «no eximen de cancelar la totalidad» en la fecha. Se restan solo si hay papel firmado «a cuenta del Bono 14 2026-2027»; hay riesgo de que un juez no los admita | Ley, 76-78 art. 4; restarlos es práctica | Media |
| 20 | No se paga en especie | Ley, 76-78 art. 8 | Alta |
| 21 | Sin IGSS, IRTRA ni INTECAP. El ISR lo ve el contador | Ley, 76-78 art. 15; al Bono 14, por art. 5 del 42-92 | Alta / media-alta |
| 22 | Inembargable salvo leyes especiales. Por alimentos, hasta 50 % ([CT 97](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-97)) y solo si la orden lo alcanza | Ley; lo de la orden, opinión | Alta / media |
| 23 | Préstamos y anticipos de sueldo: no se toman de aquí sin autorización escrita. Lo normal son cinco o más pagos | [CT 99](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-99) y opinión | Media-alta |
| 24 | Constancia con **firma o huella**. Sin ella se presume que no se pagó, aunque haya transferencia (admite prueba en contrario) | Ley, 76-78 art. 7 | Alta |
| 25 | Prescribe en dos años desde que se incumple: Bono 14 de 2027, hasta el 15-jul-2029 | [CT 264](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-264); la cuenta es mía | Media-alta |
| 26 | Multa de 8 a 18 salarios mínimos mensuales no agrícolas (con el de 2027 fuera del depto. de Guatemala: Q32,978.00 a Q74,200.50). La prensa dice **por trabajador** | [CT 272](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-272); [prensa](https://www.prensalibre.com/economia/le-pagaron-menos-bono-14-conozca-como-calcularlo-cuando-no-aplican-descuentos-por-suspension-del-igss-y-desde-cuando-puede-denunciar/) | Alta / media |

## 2. Qué existe

| Pieza | Dónde |
|---|---|
| Cálculo de **un** período, reutilizable | `P/dominio/calculo/finiquito/aguinaldo-y-bono-14.ts:204` |
| Uso fuera del finiquito, con corte al fin del período | `P/aplicacion/lo-debido-de-la-prestacion.ts:57-78` |
| Base ordinaria sin horas extra ni incentivo | `P/dominio/naturalezas.ts:96-114` |
| Recibo que cruza el 30-jun, prorrateado por días | `P/dominio/calculo/finiquito/promedios.ts:16-26` |
| Resta lo ya pagado de toda la cadena, incluido el finiquito | `aguinaldo-y-bono-14.ts:52`; `P/migraciones/0041_…sql` |
| Saldo inicial: ordinario desde julio y lo ya pagado | `P/dominio/calculo/finiquito/saldo-inicial.ts:51-54` |
| Cargo contra la provisión del período cerrado | `P/aplicacion/casos-uso/planillas/reparto-de-provisiones.ts:35`; `P/dominio/provisiones/periodos-de-prestacion.ts:19` |
| Tipos `aguinaldo` y `bono_14` reservados en la base y sin cuotas | `P/dominio/datos-de-planilla.ts:1-8`; `P/aplicacion/casos-uso/planillas/revision-sin-igss.ts:7` |
| Pago manual persona por persona o por Excel | `P/aplicacion/casos-uso/novedades/registrar-novedad-de-prestacion.ts:57` |

El pago manual sirve como **plan B para julio**.

## 3. ¿Sirve tal cual? Lo que está mal o falta

| # | Problema | Dónde | Regla correcta | Gravedad |
|---|---|---|---|---|
| A | Por día, hora, destajo o mixto se paga Σ ÷ 12. Los días suspendidos suman cero y bajan el bono. A sueldo fijo no pasa con la opción actual, pero sí con `promedio_para_todos` | `aguinaldo-y-bono-14.ts:33-43` | Promediar sin esos días: Σ × D ÷ (D − S) ÷ 12. D = días de relación en el período; S = días suspendidos. Si D = S, usar el último salario ordinario. **Corregir también el finiquito** | **Alta** |
| B | La suspensión sin cobertura del IGSS que paga el patrono tampoco entra en la base | `P/dominio/conceptos-de-ley.ts:41`; `naturalezas.ts:133` | Contarla en S | Alta |
| C | **Doble pago**: el historial solo ve planillas aprobadas o pagadas, y al aprobar solo se revisan los descuentos | `0037_…sql:73`; `P/aplicacion/casos-uso/planillas/aprobar-planilla.ts:101-114` | Con candado por persona, volver a leer lo pagado al aprobar; si cambió, exigir recalcular. En los dos sentidos | **Alta** |
| D | Saldo inicial con provisión pero sin ordinario desde julio: el jornalero pierde medio año. La carga no lo avisa | `P/dominio/coherencia-de-la-carga.ts:40-45` | Aviso en la carga (también desde diciembre, para el aguinaldo) y **bloqueo por persona** al calcular | **Alta** |
| E | Semana que cruza el corte (28-dic a 3-ene): del 28 al 31 cuentan dos veces, en el saldo y en el recibo. No hallé control en `casos-uso/planillas` | `aguinaldo-y-bono-14.ts:135-136` | Contar los recibos solo desde el día siguiente al corte | Media |
| F | Solo se revisa que el historial empiece a tiempo, no que falten semanas ni junio | `promedios.ts:32-45` | No aprobar si hay ordinarias que tocan el período sin aprobar; listar semanas sin recibo ni ausencia | Alta |
| G | Sueldo fijo con dos relaciones en cadena: el hueco sin trabajar se paga | `aguinaldo-y-bono-14.ts:206` | Sumar solo los días de cada relación («tiempo laborado») | Media (paga de más) |
| H | El tipo no se puede crear y el período no pasa de 31 días | `datos-de-planilla.ts:25`; `P/dominio/validacion-de-planilla.ts:13,19` | Guardar el período de la prestación aparte. El devengo no va antes del 30-jun, o el cargo busca la provisión del año anterior | Falta |
| I | La constancia es solo del finiquito | `P/aplicacion/casos-uso/impresion/generar-constancias-de-liquidacion.ts:61` | Constancia propia y pliego de firmas o huellas | Falta |
| J | No hay reparto 50/50 del aguinaldo | — | Primera mitad; la segunda es lo calculado menos lo pagado | Falta (diciembre) |
| K | Comida o casa por día o tarea baja una séptima parte (PL-DESC-b) y arrastra la base | dictamen de finca-ganado §4 | Resolverlo antes de julio si alguien la recibe | Media |

**No agregue** un filtro de 150 jornadas ni la bonificación de Q250 en esta planilla.

Citas por corregir: `coherencia-de-la-carga.ts:52` (el pago es art. 3, no 2), `0017_…sql:20` (el 100 % es art. 2; en una migración nueva) y `periodos-de-prestacion.ts:11` (el 76-78 no fija el 30-nov).

## 4. Quién entra en la planilla anual

| Situación | Qué se hace |
|---|---|
| Relación vigente el 30 de junio, aunque esté suspendida o de maternidad | Entra |
| Entró en julio | No entra; es del período siguiente |
| Terminó hasta el 30 de junio | No entra; va en el finiquito. Listar a quien no lo tenga pagado |
| Terminó del 1 al 15 de julio | Una sola vía: la anual si ya se aprobó; si no, el finiquito, que ya calcula el período anterior |
| Dos temporadas, la primera liquidada | Entra por la vigente; se resta lo ya pagado si heredó antigüedad |
| Dada de alta sin contrato escrito o sin DPI | Entra; el derecho nace del trabajo, no del papel |

Conviene una planilla para toda la empresa, o un control de que ningún grupo quedó fuera.

## 5. Seis casos para pruebas

Mínimo agrícola fuera del departamento de Guatemala en 2027: Q126.36 al día y Q3,843.44 al mes. Semana de seis días con séptimo.

| # | Caso | Cuenta | Debe dar | Hoy da |
|---|---|---|---|---|
| 1 | Jornalero desde el lunes **4-ene-2027** hasta el 30-jun: 178 días | 25 semanas × 884.52 + 3/7 de la semana del 28-jun = 22,492.08; ÷ 12 | **Q1,874.34**; provisión igual, exceso Q0 | Igual |
| 2 | Jornalero de 2025, **corte 31-12-2026**: ordinario desde julio Q21,934.64 y provisión Q1,827.89. En 2027, 181 días = Q22,871.16 | 44,805.80 ÷ 12 | **Q3,733.82**, todo contra provisión. Con Q500 ya pagados al corte: Q3,233.82 | Igual. Con el ordinario vacío: Q1,905.93, **sin aviso** |
| 3 | Sueldo Q4,000 jul-dic y Q4,600 ene-jun; 60 días con IGSS | Promedio de ley: (24,000 + 27,600) ÷ 12 = Q4,300.00 | **Q4,600.00** con la opción actual; Q4,300.00 con promedio | Q4,600.00; con promedio baja de Q4,300 por la suspensión |
| 4 | Destajo, año completo, **84 días de maternidad**; Q33,720.00 en 281 días | 33,720 × 365 ÷ 281 ÷ 12 | **Q3,650.00** | **Q2,810.00** (Q840 menos) |
| 5 | Dos temporadas a Q126.36: 4-ene a 31-mar (87 días, finiquito con Bono 14 de Q916.11) y desde el 3-may (59 días al 30-jun) | 7,455.24 ÷ 12; en cadena, 1,537.38 − 916.11 | **Q621.27** por las dos vías | Igual. A **sueldo** de Q4,000 en cadena: Q997.26 en vez de Q646.58 |
| 6 | La persona del caso 3, con Bono 14 aprobado por Q4,600, termina el 10-jul-2027 | Anterior: 4,600 − 4,600. Nuevo: 4,600 × 10 ÷ 365 | **Q0.00 y Q126.03**. Con los dos en borrador, la segunda aprobación debe detenerse | Con los dos en borrador: **Q4,600 dos veces** |

Aguinaldo con el mismo motor: el jornalero del caso 1 al 30-nov-2027 suma 331 días, 41,825.16 ÷ 12 = **Q3,485.43**: Q1,742.72 en diciembre y Q1,742.71 en enero.

## 6. Constancia mínima
Patrono, persona y DPI o huella, período, relación, base sumada, días y días suspendidos, método, ya pagado (con fecha y documento), descuentos con su orden, neto, fecha y forma de pago, y firma o huella. Que diga «recibí el Bono 14 del 1-7-2026 al 30-6-2027», sin renuncias: los derechos laborales son irrenunciables (CT 12). Consérvela al menos hasta que prescriba; yo no la borraría.

## 7. Datos para `arquitecto-de-datos`
- Período de la prestación en la planilla especial (tipos `bono_14` y `aguinaldo`) y número de pago del aguinaldo (1 o 2).
- Un recibo vigente por relación, prestación, período y número de pago. Hoy solo el finiquito tiene ese candado.
- Guardar en el cómputo los días suspendidos excluidos y los días de cada relación. Ver si `computos_de_finiquito` se reutiliza.
- Leer los días suspendidos del período; el historial no los trae.

## 8. Preguntas para el representante

| # | Pregunta | Recomendación |
|---|---|---|
| 1 | Sueldo fijo con aumento: ¿el mayor o el promedio de ley? | Seguir con el mayor, igual que el finiquito, y mostrar la diferencia. Ojo: quien ya recibió más puede reclamar seguir igual (76-78 art. 6) |
| 2 | ¿Corregir la suspensión también en el finiquito? | Sí, en el mismo paso; si no, la misma persona da dos cifras |
| 3 | ¿Restar anticipos? | Solo los registrados para ese período; pedir la constancia firmada |
| 4 | ¿Permitir pagar en junio? | Sí como anticipo, con aviso y ajuste en julio. Lo normal: calcular del 1 al 10 de julio |
| 5 | ¿Permiso sin goce largo? | Dejarlo como hoy y avisar |
| 6 | ¿Falta algún junio por aprobar? | Bloquear a esas personas, no a toda la planilla |

## 9. Por confirmar
- Los dos decretos contra el DCA, y si tienen reformas posteriores.
- Un criterio **escrito** de la Inspección sobre suspensión de jornaleros y destajistas. Solo hallé prensa; la fórmula de A es mía, y es la que protege al patrono.
- Una sentencia sobre comisiones y sobre las 150 jornadas.
- Si reclamar tras un despido cae en los 30 días hábiles del [CT 260](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-260) o en los dos años. Yo pagaría como si fueran dos años.
- ISR del excedente y partida contable: contador.

**Orden sugerido:** A, B, C, D y F junto con el tipo de planilla y la constancia, para junio; E y G en el mismo motor; J para noviembre. **Antes del primer pago de enero:** cargar bien el ordinario desde julio y desde diciembre, y anotar cada suspensión con sus fechas. Reconstruirlo en junio es lo más difícil.
