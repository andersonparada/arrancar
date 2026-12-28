# Críticas al diseño PL-20

# Crítica de PL-20 contra el código

Base: `integracion-b` en a9eea503. `P/` = `servidor/src/modulos/planilla/`, `PL/` = `P/aplicacion/casos-uso/planillas/`, `M/` = `P/migraciones/`. Solo leí código y documentos; no corrí pruebas ni consulté la base.

**Veredicto:** la idea central se sostiene: otro recorrido de cálculo que llama a `computoDelPeriodo`. Antes de programar hay que corregir 6 hallazgos graves. Dos rompen lo que el diseño promete: aprobar (G1) y el plan B de julio (G2).

## 1. Qué existe y qué falta

**Confirmado en el código:**

| Afirmación del diseño | Prueba |
|---|---|
| El tipo no se puede crear y, si se activara, se calcularía como ordinaria | `P/dominio/datos-de-planilla.ts:25`, `P/dominio/validacion-de-planilla.ts:19`, `P/aplicacion/calculador-de-planilla.ts:43` |
| La suspensión baja el promedio | `P/dominio/calculo/finiquito/aguinaldo-y-bono-14.ts:34` |
| La cadena usa un solo rango y cuenta los huecos | `aguinaldo-y-bono-14.ts:206` |
| La semana del corte cuenta doble | `aguinaldo-y-bono-14.ts:131-136` suma los recibos desde el inicio del período más el saldo completo |
| La provisión se corta por la fecha de devengo | `PL/reparto-de-provisiones.ts:35-38` |
| Aprobar no vuelve a leer lo pagado | `PL/aprobar-planilla.ts:101-114` |
| Aprobar y anular exigen el mes del IGSS abierto | `PL/aprobar-planilla.ts:104`, `PL/anular-planilla.ts:53` |
| La constancia es solo de finiquito | `P/aplicacion/casos-uso/impresion/generar-constancias-de-liquidacion.ts:61` |
| El finiquito resta lo pagado en cualquier planilla aprobada | `M/0041:5-28`, sin filtro de tipo |

**Ya existe y el diseño lo repite o no lo cita:**
- `planilla.constancias` ya es permanente (`M/0048_auditoria_de_impresiones.sql`). Sobra el punto 5 de §4.5.
- El aviso de pagar de más ya cuenta las novedades sin aprobar (`P/aplicacion/avisos-de-pago-de-prestacion.ts:47-61`, `pendientesDelPeriodo`). Hoy solo lo llama `RegistrarNovedadDePrestacion`. Falta llamarlo desde `RegistrarNovedades`, no escribir otro.
- `personasSinIgssDe` ya excluye `aguinaldo` y `bono_14` (`PL/revision-sin-igss.ts:7`), y los días sin anotar ya se saltan lo que no es ordinaria (`P/aplicacion/dias-sin-anotar/revision-de-la-planilla.ts:26`).
- Para `terminada_sin_finiquito` ya hay una consulta (`P/infraestructura/persistencia/relaciones-anteriores-sin-finiquito.drizzle.ts:8`).

## 2. Hallazgos graves

**G1. Ninguna planilla especial con personas fuera se podría aprobar.**
- `planilla.proteger_planilla` solo deja cambiar al aprobar una lista fija de columnas (`M/0011`, función desde la línea 74, arreglo `cambian_al_cerrar`). `motivo_personas_fuera` no está ahí, así que escribirlo al aprobar da `planilla_no_editable`.
- *Corrección:* reemplazar esa función en la migración 3 y sumar la columna solo a `cambian_al_cerrar`.

**G2. La barrera 4 rompe el plan B para los recontratados.**
- La regla rechaza una línea manual si «otra planilla aprobada ya tiene un cómputo de esa persona y período».
- Caso: temporada de enero a marzo de 2027 con finiquito aprobado, que ya trae su cómputo de Bono 14 de 2026-2027, y recontratación en mayo con antigüedad nueva. En julio se rechaza el pago manual legítimo de la segunda relación.
- El candado llega en marzo (PL-20b) y la planilla especial en junio. En ese hueco no hay salida, y una sola línea detiene la planilla de todo el grupo.
- *Corrección:* comparar por cadena (`trabajador_id` más `antiguedad_desde`), no por persona.

**G3. El Bono 14 de la relación nueva se resta en el finiquito de la vieja.**
- `prestaciones_para_finiquito` devuelve lo pagado por persona, sin relación (`M/0041:5-28`). `historialDeLaCadena` solo corta por abajo, con `hasta >= antiguedadDesde` (`P/aplicacion/armador-de-finiquito.ts:81-90`), y `pagadoDelPeriodo` filtra solo por período (`aguinaldo-y-bono-14.ts:52-55`).
- Caso: relación A terminada en 2026-2027 sin liquidar, relación B vigente. La especial paga B el 10 de julio. El finiquito de A, hecho después, resta el pago de B y paga de menos. El propio diseño crea el caso: `terminada_sin_finiquito` no bloquea a B.
- *Corrección:* que la función devuelva `relacion_id` y que el armador filtre los pagos por los miembros de la cadena. Va en PL-20a.

**G4. El período no cabe en el libro de provisiones.**
- `movimientos_de_provision` no tiene período (`P/infraestructura/persistencia/movimientos-de-provision.tablas.ts:17-57`). `saldos_de_provision` resta todos los cargos, sin mirar el corte (`M/0060`, CTE `saldos`: el corte solo filtra `devengo` e `inicial`).
- Un anticipo del período nuevo reduce el saldo del viejo, y el pago siguiente va al gasto sin deberlo.
- Con dos períodos en una planilla, `paraAnular` reparte con la llave relación y tipo (`PL/provisionador-de-la-planilla.ts:112-122`, `P/dominio/provisiones/cargo-a-provisiones.ts:21`). La reversa por línea puede no ser espejo de lo aprobado.
- *Corrección:* columna `periodo_de_prestacion` nula en los movimientos, usada en la función de saldos, en `llaveDeSaldo` y en `paraAnular`; las filas viejas, con período deducido de `fecha`. Falta en §4.1 y en §4.5.

**G5. `cotiza_igss = false` manda el exceso a gasto no deducible y ensucia la boleta.**
- `gastoDe` usa la llave «no deducible» cuando `separaNoDeducibles && !linea.cotizaIgss` (`servidor/src/modulos/contabilidad/dominio/hechos/reglas/planilla-lineas.ts:51`). El exceso y la liberación pasan por esa bandera (`PL/reparto-de-provisiones.ts:180`). Con esa política activa, el exceso de personas que sí cotizan queda mal clasificado. El diseño solo vio el reporte.
- La boleta de cada afiliado diría «La empresa no cotizó al IGSS en este período» (`P/aplicacion/impresion/boleta-de-pago.ts:38` y `:83-86`).
- *Corrección:* guardar la condición real de la persona, como ya hace el finiquito (`recibo-de-finiquito.ts:74`), y excluir por tipo de planilla en `resumen_para_declarar` (`M/0078`) y `cuota_minima_del_mes` (`M/0161`).

**G6. La barrera 3 choca con «Ajustar con motivo».**
- Al aprobar se recalcula y se compara con lo guardado. El recálculo parte de cero y descarta los ajustes (`PL/calcular-planilla.ts:32-35` y `:56`). Si se comparan montos o líneas, toda planilla ajustada diría siempre `PrestacionPorRecalcular`.
- *Corrección:* comparar solo los cómputos (`calculado`, `ya_pagado`, base, días), nunca las líneas ni los totales.

## 3. Hallazgos medios

**M1. Una función de cuadrillas se escapa del criterio de búsqueda.**
- El diseño revisa las que filtran `<> 'finiquito'`. `jornadas_pendientes_de_la_planilla` (`M/0098:25-57`) no filtra tipo: toma toda jornada sin repartir con `fecha <= hasta`.
- El salto del finiquito está en TypeScript (`PL/jornadas-al-aprobar.ts:41` del listado, función `exigirJornadasRepartidas`; igual en `exigirDias` de `PL/calcular-planilla.ts`). Una jornada sin repartir del grupo, del 10 de julio o anterior, puede detener la aprobación.
- *Corrección:* un predicado de dominio `pagaDias(tipo)`, usado en esos dos sitios y en las funciones SQL.

**M2. Interbloqueo en la barrera 4.**
- El orden declarado es persona → descuentos → relaciones. El disparador corre en `planillas.guardar` (`aprobar-planilla.ts:62`), después de bloquear los descuentos (`:111`, dentro de `exigirAprobable`). En ordinarias y finiquitos el orden real sería descuentos → persona, al revés que los embargos (`M/0133:145-190`).
- Además, `for update` choca con el `key share` de las llaves foráneas y frena la captura del campo. `bloquearPersonas` usa `no key update` a propósito (`P/infraestructura/persistencia/bloquear-personas.ts:13`).
- *Corrección:* bloquear a las personas al inicio de `exigirAprobable`, para todos los tipos, con `for no key update`. En el disparador, solo verificar.

**M3. Aprobar la especial oculta cambios de sueldo y de cuenta (segregación S1).**
- `cuandoSeAprobo` toma la última planilla aprobada del grupo de cualquier tipo (`P/infraestructura/persistencia/consultas-de-cambios.drizzle.ts:64-76`), aunque su comentario dice «ordinaria o complementaria».
- Tras aprobar la especial, quien cambió un sueldo antes deja de ser interviniente en la ordinaria siguiente y puede aprobarla. Ya pasa con el finiquito; la especial lo extiende a todo el grupo.
- *Corrección:* filtrar por `ordinaria` y `complementaria`.

**M4. `ordinaria_sin_aprobar` mira solo el grupo del cierre.** Quien cambió de grupo a medio período puede tener una ordinaria sin aprobar en el anterior, y su base saldría baja sin aviso. *Corrección:* revisar las ordinarias de todos los grupos que tuvo la persona, según la vigencia de sus condiciones y desde el corte.

**M5. El bloqueo por saldo usa el criterio equivocado.** El código usa doceava cuando `salarioMensualDe` es nulo, lo que incluye un `sueldo` cuya unidad no sea mes ni quincena (`armador-de-finiquito.ts:51-56`). Con `promedio_para_todos`, también el sueldo fijo depende del promedio (`aguinaldo-y-bono-14.ts:36`). *Corrección:* bloquear cuando el método resultante dependa del promedio, no por tipo de pago.

**M6. «Provisionado» y «diferencia» saldrían mal en la tarjeta.** El lector pide el saldo al `9999-12-31` y sin cortes (`P/infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.ts:109-113`), así que suma julio, que es del período nuevo. Además busca las relaciones en los recibos de la propia planilla (`:99-108`): en el primer cálculo no hay y usa otra vía. *Corrección:* pedir el saldo con el corte del período y pasar las relaciones directamente.

**M7. Carrera entre anular y aprobar.** El diseño rechaza anular si un finiquito o complemento aprobado ya restó ese pago, pero no dice que la anulación bloquee a las personas. `AnularPlanilla` hoy solo bloquea la planilla (`PL/anular-planilla.ts:48`). Un finiquito aprobándose a la vez no se vería y quedaría restando un pago anulado. *Corrección:* el mismo candado de personas antes de consultar.

**M8. Ordinaria anulada o complementaria aprobada después del Bono 14.** El diseño solo protege la anulación del pago, no la de la base: nada impide anular una ordinaria que ya sirvió de promedio (`anular-planilla.ts:47-63`). *Corrección:* sin bloquear, avisar al anular y volver a mostrar a la persona en la revisión con su diferencia.

**M9. Corregir un saldo inicial con prestaciones ya pagadas.** `CorregirSaldoInicial` solo exige la carga abierta (`P/aplicacion/casos-uso/saldos-iniciales/corregir-saldo-inicial.ts`). Si se reabre la carga en julio y se baja el ordinario, queda un pago de más sin aviso. *Corrección:* avisar si hay cómputo aprobado del período.

**M10. Activar el tipo exige más que `TIPOS_DE_PLANILLA_ACTIVOS`.**
- También convierten lo desconocido en `ordinaria`: `datos-del-evento.ts:41`, el tipo `PlanillaParaLeer` (`P/aplicacion/puertos/puertos-de-calculo.ts:24`) y `VolverABorrador`, que usa `planillaParaLeerDe`.
- El recibo guarda ese tipo (`P/infraestructura/persistencia/recibos.mapeadores.ts:66`). Si queda `ordinaria`, su recibo entra a `historial_para_finiquito` (`M/0037:59-75`) y escapa del único por persona.
- *Corrección:* `switch` exhaustivo sin valor por omisión, y ramas propias en `calcular` y en `recalculoDe` (`calculador-de-planilla.ts:79` y `:108`).

## 4. Hallazgos menores

| # | Hallazgo | Corrección |
|---|---|---|
| L1 | S cuenta el primer día de la incapacidad, que paga el patrono y ya está en Σ (`P/dominio/calculo/dias.ts:42-51`). Infla un poco el promedio | Restar ese día de S en `suspension_igss` |
| L2 | El papel `autorizacion_de_prestacion` choca con el `check` `intervinientes_papel_valido` (`M/0109:1-10`), y §4.5 no lo lista | Sumarlo a la migración 3 |
| L3 | Una especial en borrador cuenta en `planillas_sin_aprobar` de la declaración de julio (`M/0078`) | Excluir estos tipos |
| L4 | Quien solo cobró el Bono 14 en el mes desaparece de la lista «sin pago» de la cuota mínima (`M/0161`, CTE `sin_pago`) | Mismo filtro por tipo |
| L5 | `saldos_para_finiquito` devuelve columnas fijas (`M/0042`): sumar los días suspendidos pide `DROP` y `CREATE`, con sus `REVOKE` y `GRANT` | Decirlo en la migración 1 |

## 5. Migraciones con datos
- Las columnas nulas o con valor 0 son seguras. Los tipos `aguinaldo` y `bono_14` no se podían crear por la aplicación, así que los `check` nuevos no deberían chocar. Confírmelo con un conteo en cada base.
- Que un finiquito calculado al instalar deba recalcularse es correcto y seguro. Falta el mensaje: `pagado_al_calcular` nulo debe decir «vuelva a calcular», no un fallo inesperado.
- La `0183` es la última en todos los worktrees de esta máquina que miré.

## 6. Cambios al orden de los pasos
1. **PL-20a:** sumar G3, M5 y L1, que son del motor o de la carga.
2. **PL-20b:** no cerrarlo sin G2, G4, M2 y M7. Tal como está, «el plan B manual ya queda seguro para julio» es falso.
3. **PL-20c:** sumar G1, G5, G6, M1, M3, M4, M6, M8, M9, M10 y L2 a L4.

**Pruebas que faltan:**
- Recontratado con finiquito en el mismo período: pago manual, planilla especial y finiquito tardío de la relación vieja.
- Aprobar con motivo de personas fuera.
- Aprobar con una línea ajustada.
- Anular una planilla con dos períodos.
- Jornada sin repartir anterior al 10 de julio.
- Aprobar una ordinaria mientras se autoriza un embargo.
- Partida con `separar_no_deducibles` activo.

---

# Revisión laboral del diseño PL-20

**Veredicto: correcto con ajustes.** El diseño recoge los puntos A a J del dictamen. Los casos 1, 2, 4, 5 y 6 dan la cifra correcta. El caso 3 falla con la opción «promedio», y parte del error es de mi dictamen. Hay cinco correcciones graves (1 a 5); las tres primeras deben entrar en PL-20a y PL-20b.

Leí código y documentos e hice las cuentas a mano; no corrí pruebas. `P` = `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla`. Salvo donde cito un decreto, lo que sigue es mi opinión aplicada a las reglas del dictamen anterior; no volví a consultar las fuentes.

## 1. Los seis casos con las reglas del diseño

| # | Cuenta | Da | Resultado |
|---|---|---|---|
| 1 | 22,492.08 ÷ 12 | Q1,874.34 | Correcto |
| 2 | 44,805.80 ÷ 12; con Q500 ya pagados | Q3,733.82; Q3,233.82 | Correcto |
| 3, opción actual | El mayor: 4,600 × 1 | Q4,600.00 | Correcto |
| 3, promedio | Con Σ × D ÷ (D − S) ÷ 12 | **Q4,228.42** si se suspendió entre enero y junio; **Q4,348.09** si fue entre julio y diciembre | **No da Q4,300.00** (corrección 1) |
| 4 | 33,720 × 365 ÷ 281 ÷ 12 | Q3,650.00 | Correcto |
| 5 | Sin cadena: 7,455.24 ÷ 12. En cadena: 1,537.38 − 916.11. A sueldo: 4,000 × 146 ÷ 365 − 953.42 | Q621.27, Q621.27 y Q646.58 | Correcto en la planilla. **El plan B manual lo rechaza** (corrección 2) |
| 6 | 4,600 − 4,600; 4,600 × 10 ÷ 365 | Q0.00 y Q126.03; la segunda aprobación se detiene | Correcto |
| Aguinaldo | 3,485.43 en dos partes | Q1,742.72 y Q1,742.71 | Correcto |

## 2. Errores

| # | Error | Corrección | Gravedad |
|---|---|---|---|
| 1 | **Suspensión con sueldo fijo (regla 1).** Repartir Σ entre los días no suspendidos distorsiona el promedio si hubo aumento. También sale mal en pantalla con la opción actual, porque el promedio «se muestra siempre». Mi dictamen dio la fórmula A y Q4,300.00 sin notar que no coinciden. | Con salario mensual conocido, **sumar a Σ lo descontado por cada día suspendido, con el salario que regía ese día**: 42,400 + 60 × 4,600 ÷ 30 = 51,600; ÷ 12 = Q4,300.00. Dejar D ÷ (D − S) para día, hora, destajo y mixto. Probar la suspensión antes y después del aumento. | Alta |
| 2 | **Barrera 4, segundo punto (4.3).** Rechaza la línea manual si otra planilla aprobada ya tiene un cómputo «de esa persona y período». El finiquito de la primera temporada **es** un cómputo de ese período. En julio, el plan B no podría pagar los Q621.27 del caso 5, que es lo normal en una finca con temporadas. | Rechazar solo si el cómputo es de una planilla `bono_14` o `aguinaldo`, o del finiquito de **la misma cadena de antigüedad**. El motor ya recorta así los pagos (`P/aplicacion/armador-de-finiquito.ts:81-88`). Prueba en PL-20b: finiquito de marzo y pago manual en julio de la segunda relación. | **Alta** |
| 3 | **D = S: «se usa el último salario ordinario», sin proporción.** Quien entró el 1 de junio y estuvo suspendido todo el mes cobraría Q3,843.44 en vez de Q315.90. | Último salario ordinario **mensual × factor del período** (`factorDelPeriodo`, `P/dominio/calculo/finiquito/aguinaldo-y-bono-14.ts:46`). Es proporcional al tiempo (42-92 art. 2). | Alta |
| 4 | **`ordinaria_sin_aprobar` choca con el plazo legal.** Una catorcena del 28-jun al 11-jul termina después de la fecha propuesta y deja cuatro días hasta el 15. Todo el grupo quedaría bloqueado y habría que autorizar persona por persona. En un pago en junio se bloquearían **todos**, porque las ordinarias de fin de mes aún no existen. | Exigir ordinarias solo hasta la fecha de corte del cálculo. Permitir **autorizar a todo el grupo con un solo motivo**: se paga lo comprobado antes del 15 y el resto va en un complemento. Conviene además avisar en junio que esa catorcena se parta el 30. | **Alta** |
| 5 | **«Con esto, el plan B manual ya queda seguro» no es exacto.** Las barreras cubren manual contra finiquito o planilla anual, pero **no manual contra manual**. Solo se rechaza el pago idéntico (`registrar-novedad-de-prestacion.ts:73`); con otro monto, solo avisa. | Al aprobar, volver a sumar también para las líneas manuales. Si lo pagado pasa de lo que corresponde, exigir motivo. No bloquear siempre: 50 % y 50 % son dos pagos legítimos. | Alta |
| 6 | **Quién está «vigente al cierre» no está definido.** Quien terminó **el mismo 30 de junio** cumple con `lista` y también con el finiquito. | `lista` = sin fecha de fin, o con fin **posterior** al 30-jun. Quien termina el 30 va al finiquito. Igual con el 30-nov. | Media |
| 7 | **Fecha propuesta: el 10-jul-2027 es sábado**, y dice «nunca después del 15». Si es un tope, un pago tardío o un complemento no se podría registrar con su fecha real. | Proponer un día hábil: viernes 9. Después del 15, **permitir con aviso de atraso** y nunca obligar a poner otra fecha. | Media |
| 8 | **Número de pago por grupo contra único por persona.** Si alguien cobró en junio en el grupo A (n.º 1) y pasa al B, donde nadie cobró, su complemento también sería n.º 1 y el único lo rechaza. | Numerar por **empresa, prestación y período**, no por grupo. | Media |
| 9 | **Días suspendidos en el primer día.** Con sueldo fijo, el patrono paga el primer día de la incapacidad y ese día **no baja** el sueldo (`P/dominio/calculo/dias.ts:42-63`), pero el diseño lo cuenta en S. | S = solo los días que **no** se pagaron. A sueldo, sin ese primer día; por día o destajo, completo, salvo que se haya pagado. | Baja |

## 3. Omisiones

| # | Falta | Corrección | Gravedad |
|---|---|---|---|
| 10 | **Segunda mitad del aguinaldo 2026.** Si la finca pagó el 50 % en diciembre, el resto vence el **31 de enero de 2027** (76-78 art. 2), y PL-20d llega en noviembre. | Anotarlo como paso de enero: cargar el saldo «aguinaldo pendiente del período anterior» y pagarlo por la salida manual. En el motor, ese pendiente se paga al 100 %, no al 50 %. | **Alta** |
| 11 | **Días suspendidos del saldo con 0 por omisión:** no distingue «no hubo» de «nadie lo revisó». El jornalero con maternidad en 2026 cobraría de menos sin aviso, que es el error que se quería corregir. | Columna **nula = sin declarar**, con aviso en la carga y en la revisión. Validar que no pase de los días entre el inicio del período (o de la relación) y el corte: 184 desde julio y 31 desde diciembre. | Alta |
| 12 | **Solo se detecta el ordinario en cero, no el incompleto.** Q3,000 por seis meses pasaría como bueno. | Aviso si el ordinario declarado es menor que el mínimo por los días de relación sin suspensión. No bloquear: pudo trabajar pocos días. | Media-alta |
| 13 | **Sueldo fijo con `promedio_para_todos` y saldo en cero:** el bloqueo solo nombra día, hora, destajo y mixto. | Bloquear a **toda persona cuya base salga del promedio**. Incluye el sueldo por unidad distinta de mes o quincena, que el motor ya promedia (`armador-de-finiquito.ts:51-56`). | Media-alta |
| 14 | **Cambio de grupo dentro del año.** Solo se revisan las ordinarias del grupo del cierre; las del grupo anterior sin aprobar bajarían el promedio sin avisar. | Revisar las ordinarias de **todos los grupos en que estuvo** durante el período. | Media-alta |
| 15 | **Límites de S.** No se dice que se recorta. | Cortar cada rango a la relación y al período. Con saldo, las ausencias cuentan desde el día siguiente al corte. Unir también el descanso que queda **al final**: si faltó de lunes a sábado y volvió el lunes, el domingo que no se pagó también cuenta. | Media |
| 16 | **Autorizar con motivo es pagar de menos a sabiendas.** No libera al patrono: el derecho es irrenunciable (CT 12). | Decirlo en la ventana, dejar a la persona en una lista de «complemento pendiente» y poner en la constancia «calculado con los datos disponibles», sin finiquitar nada. | Media-alta |
| 17 | **`terminada_sin_finiquito` con el finiquito apagado:** el enlace no lleva a nada. | Con `planilla.finiquito.habilitado` apagado, decir «liquidada fuera de Arrancar: confirme que se le pagó» y pedir confirmación. | Media |
| 18 | **Pago en junio.** Por omisión, `tolerar_ultimo_mes_del_periodo` está encendido y `corteDeLoDebido` devuelve `abierto: false` (`P/dominio/corte-de-lo-debido.ts:34`). Si el aviso de anticipo depende de esa marca, no saldrá. | Decidir el anticipo y el complemento obligatorio por **fecha de pago menor o igual que el cierre**. | Media |

## 4. Los dos puntos que me pidieron validar
- **Unir suspensiones separadas solo por el descanso:** correcto, con el ajuste 15. Unir también si en medio solo hay un asueto que no se pagó. No unir si hubo un día trabajado. Certeza media-alta; es opinión.
- **Usar el último salario si D = S:** correcto **solo con la proporción** del punto 3. Si no hay salario previo, usar el pactado y nunca menos del mínimo. Certeza media.

## 5. Correcciones a mi dictamen
- **Caso 3:** Q4,300.00 es la cifra correcta, pero la fórmula A no la produce con sueldo fijo; use la del punto 1.
- **Constancia (punto I):** el recibo de pago ya lleva «Firma o huella del trabajador» (`P/infraestructura/pdf/hoja-de-boleta.ts:213`) y un «Recibí conforme». Sirve como prueba mínima del plan B si la línea dice qué Bono 14 y qué período paga. La constancia propia sigue siendo necesaria en PL-20c.

## 6. Preguntas para el representante

| # | Pregunta | Recomendación |
|---|---|---|
| 1 | ¿Autorizar a todo un grupo con un solo motivo? | Sí. Sin eso, el sistema puede provocar el atraso que quiere evitar. |
| 2 | ¿Registrar un pago después del 15 de julio? | Sí, con aviso de atraso. |
| 3 | ¿Días suspendidos sin declarar: avisar o bloquear? | Avisar. Bloquear solo si el ordinario también está vacío. |

De las diez preguntas del diseño, coincido con sus recomendaciones. En la 5 (pagar en junio), solo si se corrigen los puntos 4 y 18.

## 7. En qué paso va cada corrección
- **PL-20a (antes del primer pago de enero):** 1, 3, 9, 11, 12 y 15. El punto 10 no lleva código, pero vence el 31 de enero.
- **PL-20b:** 2 y 5.
- **PL-20c:** 4, 6, 7, 8, 13, 14, 16, 17 y 18.

**Sigue por confirmar:** el criterio escrito de la Inspección sobre la suspensión de jornaleros y destajistas, y el cotejo de los decretos con el Diario de Centro América.

---

**PL-20: revisión contable y fiscal del diseño**

Leí el código, no corrí pruebas. `P/` = `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/`; `C/` = la misma ruta con `contabilidad/`. Marcas: [Ley], [Práctica], [Opinión].

## Veredicto: correcto con ajustes
Las partidas A y B cuadran con este diseño. A2, A6 y A8 quedan atendidos. A1, A3, A4, A5 y A7 quedan a medias. **E1 a E6 van antes de pagar en julio; E7, antes del aguinaldo de diciembre.**

## 1. Errores y omisiones que cambian montos o cuentas

| N.º | Problema | Corrección |
|---|---|---|
| **E1 Alto** (A1) | **«Un saldo por tipo y corte» no basta.** `saldos_de_provision` resta **todos** los cargos, sin importar su período (`P/migraciones/0060_…sql:83`), y suma lo inicial y devengado de todos los períodos anteriores al corte. Dos fallas: a) dos líneas de períodos distintos en una planilla usan dos veces el mismo saldo viejo y dejan la provisión en negativo; b) un anticipo del período nuevo rebaja el saldo del anterior y manda su complemento al gasto. Además, los movimientos se agrupan solo por relación y tipo (`reparto-de-provisiones.ts:103-107`). Al anular, `paraAnular` sobrescribe un cargo con otro (`provisionador-de-la-planilla.ts:119`: `set`, no suma) | Agregar `periodo_de_prestacion` a `movimientos_de_provision`; falta en §4.1. Llenarlo en devengo, cargo, liberación y reversa. La función calcula el saldo **de ese período**. La llave pasa a ser relación, tipo y período también en `repartirCargos` y `paraAnular`. El finiquito sigue usando el saldo de toda la cadena |
| **E2 Alto** (A4) | **El sueldo fijo sin saldo inicial no aparece en la revisión.** `falta_ordinario_del_saldo` solo cubre por día, hora, destajo o mixto, y `saldo_sin_provision` exige que haya ordinario. Con sueldo de Q4,200 y sin saldo se paga Q4,200 y se provisionó Q2,100: **Q2,100 de 2026 caen al gasto de 2027**, sin aviso previo. La LAT, art. 23 e, no deduce gastos de otro período [Ley] | Aplicarlo a **toda** relación anterior al corte. Comparar la provisión declarada con «ordinario desde julio ÷ 12 − ya pagado del período», para detectar también la incompleta. Si no cuadra, corregir o autorizar con motivo; no basta un aviso. Sumar el código a `autorizaciones_de_prestacion` |
| **E3 Alto** (A4) | Corregir en junio la provisión de un saldo inicial cambia el auxiliar de Planilla, pero el diseño no dice qué pasa con la **partida de apertura**. Si no se corrige, auxiliar y mayor dejan de cuadrar | Corregir la apertura en la misma operación. Si ese mes ya cerró: Debe resultados acumulados / Haber provisión de Bono 14, como corrección de error de períodos anteriores (NIIF para las PYMES, sección 10), nunca gasto de 2027. Decirlo en la pantalla y probar la cuadratura |
| **E4 Alto** (A5) | **La liberación llega tarde y tiene condiciones equivocadas.** a) Está en PL-20d y solo se ofrece al aprobar. Si julio se aprueba antes, ese sobrante no tendrá salida: el complemento solo admite a quien tiene saldo. b) Sobrarán o faltarán centavos aunque no haya error, porque cada planilla redondea su doceava. c) «Sin personas fuera» bloquea a todos por una sola persona. d) Con pago en junio, la condición «ordinarias aprobadas» puede cumplirse antes del cierre y se liberaría provisión todavía necesaria. e) A quien se autorizó sin ordinario se le calcula de menos, y su provisión parecería sobrante | Pasarla a **PL-20c**. Decidir **por persona**: parte 100, fecha igual o posterior al cierre del período, sus ordinarias aprobadas, sin autorización por datos incompletos, y pagado = calculado. Ofrecer también una liberación **posterior** sobre una planilla ya aprobada, con motivo y partida propia |
| **E5 Alto** | **`cotiza_igss = false` no afecta solo al reporte** (sección 3) | Guardar la condición real de la persona y excluir por **tipo de planilla** |
| **E6 Alto** | **La semana que cruza el corte inicial también duplica la provisión.** El diseño prorratea el recibo en la base, no en el devengo. `repartirDevengosEnPeriodos` solo parte en el cierre del 30-06 o 30-11, no en el corte. Semana del 28-12 al 3-01 de Q700: devenga Q58.33 de Bono, y Q33.33 (4 de 7 días) ya estaban en el saldo inicial. Igual con el aguinaldo | Devengar solo la parte posterior al corte de aguinaldo y Bono 14; revisar lo mismo en vacaciones. Va en **PL-20a**, porque la primera planilla de enero ya lo sufre. Prueba: saldo inicial + devengos = calculado, salvo centavos |
| **E7 Alto** (dictamen §5) | **El faltante del aguinaldo al 50 % se va a enero.** La primera mitad se carga completa a la provisión, y toda la diferencia aparece en la segunda, en otro ejercicio | Al aprobar diciembre, devengar el faltante **total** ya conocido (partida D). Guardar el movimiento en el período que cerró el 30-11: con fecha de diciembre y sin período, la función no lo cuenta. Va en PL-20d |

## 2. Ajustes medios

| N.º | Problema | Corrección |
|---|---|---|
| M1 (A7) | «Ajustar con motivo» no tiene tope. Subir el Bono sobre lo legal deja exento un pago voluntario. La exención es hasta el 100 % del salario ordinario mensual (LAT art. 70) [Ley] | El ajuste no pasa de lo calculado menos lo ya pagado. Lo demás, como bonificación voluntaria en otra planilla. Si la base está mal, se corrige la base |
| M2 (A3) | Después de pagar todavía se puede anular o aprobar una ordinaria del período. Anularla puede dejar la provisión en negativo; aprobar una tardía deja un sobrante | Al anular, exigir motivo si ya hay prestación pagada y ofrecer recalcular. Al aprobar una tardía, avisar que toca un complemento |
| M3 | «Nunca después del 15» choca con los complementos y con quienes quedaron bloqueados | El 15 es el límite legal del pago normal: avisar, no impedir. Un pago atrasado se registra con su fecha real |
| M4 | Con `registrar_provisiones` apagado todo va al gasto (`reparto-de-provisiones.ts:156-168`), y el aviso del 5 % saldría siempre | No mostrar ese aviso ni ofrecer la liberación. Decir «su empresa registra el Bono 14 al pagarlo» |
| M5 | El diseño avisa del gasto sin siembra, pero no lo deja en un reporte | Mostrar en el reporte de la planilla: pagado, contra provisión, al gasto por destino, liberado |
| M6 | La glosa usa el valor crudo del tipo (`C/dominio/hechos/reglas/planilla-aprobada.ts:31`): saldría «(bono_14)» | Que diga «Bono 14, julio 2026 a junio 2027». Cambiar esa línea, no solo `nombres-en-glosas.ts` |
| M7 | La pregunta 1 (mayor o promedio) va directo al representante | Primero el abogado, por el texto del Decreto 42-92, art. 2. Contablemente sirven las dos, con la misma regla en el finiquito |

## 3. Respuesta a lo que me preguntaron: `cotiza_igss = false`
**No lo use.** Excluirlo solo del reporte de no deducibles no alcanza. Ese valor también:
- Manda el exceso y la liberación de administración, ventas o producción sin módulo de rubro a la cuenta **no deducible**, si la empresa la separa (`C/dominio/hechos/reglas/planilla-lineas.ts:51`).
- Imprime en la boleta «La empresa no cotizó al IGSS en este período», que sería falso (`P/aplicacion/impresion/boleta-de-pago.ts:38, 85`).
- Oculta a una persona de la revisión mensual del IGSS. Un afiliado cuyo único recibo de julio sea el Bono 14 no sale entre los que cotizan ni entre los que quedaron sin pago (`P/migraciones/0161_…sql:24, 55-59`).

**Correcto:**
1. Calcular `cotiza_igss` como en la ordinaria, con base de seguridad social en cero. Así lo hace ya el finiquito (`recibo-de-finiquito.ts:74`).
2. Excluir los tipos `aguinaldo` y `bono_14` de `resumenDelIgss`, de `cuota_minima_del_mes` (en `del_mes` y en el `NOT EXISTS` de `sin_pago`) y de las demás funciones de declaración.
3. Dejar igual el reporte de no deducibles. Quien no cotiza en sus ordinarias sí debe salir ahí: el art. 23 f pide respaldo de la planilla del IGSS cuando corresponda [Ley]. El alcance de esa regla sobre el Bono 14 lo confirma el contador del cliente [Opinión].

## 4. Partidas

| Caso | ¿Cuadra con el diseño? |
|---|---|
| A. Suficiente | Sí: 4,200.00 = 4,200.00 |
| B. Faltante | Sí: 4,350.00 + 150.00 = 4,500.00, con «el mayor» |
| C. Sobrante | El pago cuadra (3,300.00). Los 200.00 siguen en la provisión hasta aplicar E4 |
| Pago en las cuatro formas | Sí; no cambia nada en Bancos |

**D. Aguinaldo en dos mitades, con faltante (E7).** Calculado Q3,485.43; provisionado Q3,285.43.

| Fecha | Cuenta | Debe | Haber |
|---|---|---:|---:|
| Diciembre | Mano de obra de producción | 200.00 | |
| | Provisión de aguinaldo (faltante) | | 200.00 |
| | Provisión de aguinaldo (primera mitad) | 1,742.72 | |
| | Sueldos por pagar | | 1,742.72 |
| Enero | Provisión de aguinaldo (segunda mitad) | 1,742.71 | |
| | Sueldos por pagar | | 1,742.71 |

La provisión termina en 0.00 y enero no recibe gasto.

**E. Bono 14 con embargo que lo alcanza** (ejemplo: Q500). Falta como prueba de partida.

| Cuenta | Debe | Haber |
|---|---:|---:|
| Provisión de Bono 14 | 4,200.00 | |
| Retenciones a terceros por pagar | | 500.00 |
| Sueldos por pagar | | 3,700.00 |

## 5. Pruebas que faltan

| Paso | Prueba |
|---|---|
| PL-20a | Semana que cruza el corte: base **y** provisión contadas una sola vez |
| PL-20b | Una planilla con dos líneas de Bono 14 de períodos distintos: cada una usa su saldo; anular devuelve los dos |
| PL-20b | Anticipo del período nuevo y después complemento del anterior |
| PL-20c | Inicial + devengos − cargos − liberación = 0 por persona, y el auxiliar igual al mayor |
| PL-20c | Partida C, adelantada desde PL-20d. Sobrante de centavos en 52 semanas |
| PL-20c | Sueldo fijo sin saldo inicial: se detiene |
| PL-20c | Pago por cada forma, con el **dinero guardado de las ventas** incluido |
| PL-20c | Anulación en agosto, con julio cerrado |
| PL-20c | Con «separar no deducibles» encendido, quien cotiza no va a la cuenta no deducible |
| PL-20d | Partida D, con enero en otro ejercicio |

## 6. Para corregir en el diseño
- **Arquitecto de datos:** período en `movimientos_de_provision`, su índice y la función de saldos; liberación posterior; códigos nuevos de autorización. En una planilla ordinaria, los movimientos existentes toman el período de su fecha. Los cargos toman el de la línea que pagaron.
- **Orden de pasos:** E6 a PL-20a; E1 a PL-20b; E2 a E5 a PL-20c. **El plan B manual de julio solo queda contablemente seguro con E1 dentro de PL-20b.**
- **Preguntas al representante:**
  1. ¿Quién puede liberar después de aprobar? Recomiendo `planilla.planillas.aprobar`, con motivo.
  2. ¿Se propone la liberación por omisión? Recomiendo mostrarla siempre y liberar solo al confirmar.

**Fuentes:** el código citado; para la ley, las de mi dictamen anterior. No consulté fuentes nuevas: LAT arts. 23 y 70 siguen por cotejar con el texto oficial, y la sección 10 de la NIIF la cito de memoria.
