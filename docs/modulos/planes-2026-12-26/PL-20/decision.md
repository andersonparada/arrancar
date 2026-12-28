# PL-20: decisión del representante

Leí código y documentos de `integracion-b`; no corrí pruebas. `P/` = `servidor/src/modulos/planilla/`. **Todo queda decidido; nada se escala.** El diseño se aprueba **recortado**: sin tabla de autorizaciones, sin disparador `security definer`, sin número de pago y sin permisos nuevos.

## 1. Qué existe y qué falta (verificado)
**Existe:**
- El cálculo del período: `P/dominio/calculo/finiquito/aguinaldo-y-bono-14.ts:204`. Ya se usa fuera del finiquito en `P/aplicacion/lo-debido-de-la-prestacion.ts:50`.
- El pago manual con sus avisos: `P/aplicacion/casos-uso/novedades/registrar-novedad-de-prestacion.ts:57`.
- El candado por persona: `P/infraestructura/persistencia/bloquear-personas.ts:6`.
- El cargo a la provisión del período cerrado: `P/dominio/provisiones/periodos-de-prestacion.ts:19`. **Un pago en una planilla que termine el 30 de junio o después ya usa ese corte** (no basta con que la fecha de pago sea de julio).
- La retención de embargos: `P/dominio/calculo/finiquito/retencion-de-embargos.ts`.
- La boleta con «Firma o huella»: `P/infraestructura/pdf/hoja-de-boleta.ts:213`.
- El motivo al aprobar guardado en auditoría: `P/aplicacion/casos-uso/planillas/revision-al-aprobar.ts:36`.

**Falta o está mal:**
- El tipo no está activo (`P/dominio/datos-de-planilla.ts:25`) y se leería como ordinaria (`P/aplicacion/calculador-de-planilla.ts:43`).
- La suspensión baja el promedio (`aguinaldo-y-bono-14.ts:34`), los huecos de la cadena cuentan (`:206`) y la semana del corte se suma dos veces (`:131-136`).
- Lo pagado se resta por persona, sin relación (`P/migraciones/0041_…sql:5-26`).
- Aprobar no vuelve a leer lo pagado (`P/aplicacion/casos-uso/planillas/aprobar-planilla.ts:101-114`).

**Ojo:** `planes-2026-12-26/finca-ganado/abogado.md` no menciona el Bono 14, el aguinaldo ni la suspensión. Los seis casos del abogado deben copiarse en `diseno-planilla.md` antes de programar.

## 2. Preguntas de producto
| # | Decisión | Por qué |
|---|---|---|
| 1 | Sueldo fijo: **el mayor**, con la clave actual | Ya decidido (§26.7 y 2026-12-14) |
| 2 | La suspensión se corrige también en el finiquito | Es una sola regla; lo aprobado no cambia |
| 3 | Una planilla **por grupo**, preparadas con un botón y vistas juntas | Conserva alcance y permisos |
| 4 | **No se bloquea a nadie por datos incompletos.** Entra con lo comprobado y con aviso; aprobar pide **un solo motivo** por planilla y muestra la lista | El plazo legal vence el 15 y lo que falte va en un complemento. Es el mismo trato que «días sin anotar» |
| 5 | En junio no se paga con la planilla especial; el anticipo manual sigue como hoy | Evita calcular con el período abierto |
| 6 | Se resta solo lo registrado para ese período | Lo ya pagado antes del corte va en el saldo inicial |
| 7 | Sobrante: sigue `ajuste_del_cierre`; se muestra la diferencia y se libera desde PL-20d | No toca lo que recibe la gente |
| 8 | La salida manual **no se cierra**. Si lo pagado pasa de lo que corresponde, aprobar pide motivo | Respeta la respuesta del 2026-12-21: 50 % y 50 % son legítimos. Cubre también manual contra manual |
| 9 | No se descuentan préstamos ni anticipos de sueldo | Es lo conservador |
| 10 | Permiso sin goce: como hoy, con aviso | Falta criterio legal |
| 11 | Pago después del 15 de julio: se permite, con su fecha real y aviso de atraso | Impedirlo obligaría a mentir en la fecha |
| 12 | Días suspendidos sin declarar: columna **nula** y aviso, no bloqueo | Cero no distingue «no hubo» de «nadie revisó» |
| 13 | Quién libera después: `planilla.planillas.aprobar`, con motivo y nunca automático (PL-20d) | Recomendación del contador |

El motivo de las preguntas 4 y 8 es configurable por empresa y **encendido** por omisión. Los porcentajes y el divisor siguen como están. Restar lo pagado y el candado quedan fijos, porque son controles de dinero.

## 3. Contra el doble pago: tres barreras
1. Único en la base: una sola planilla **sin aprobar** por empresa, grupo, tipo y período.
2. Al aprobar cualquier planilla: bloquear a las personas **al inicio** de `exigirAprobable`, en orden de `id` y con `no key update`. Luego se vuelve a leer lo pagado y se compara con el `ya_pagado` de cada cómputo (especial y finiquito). Si cambió, pide volver a calcular y nombra a la persona. Se comparan cómputos, nunca líneas.
3. Anular usa el mismo candado y se rechaza si otra planilla aprobada ya restó ese pago.

Un complemento es otra planilla del mismo período: solo entra quien tiene saldo. Por eso sobran `numero_de_pago`, `pagado_al_calcular` y las copias en `recibos`.

## 4. Críticas
**Entran**
| Hallazgo | Paso |
|---|---|
| G3: lo pagado se filtra por las relaciones de la cadena; afecta finiquitos de temporada en los dos sentidos | 20a |
| Abogado 3, 11 y 15: si D = S, último salario **por el factor**; días sin declarar; rangos cortados a la relación y al período, uniendo el descanso no pagado | 20a |
| E2: avisar si la provisión declarada no cuadra con ordinario ÷ 12 menos lo ya pagado | 20a |
| L5: recrear `saldos_para_finiquito` con sus permisos | 20a |
| M2, M7 y abogado 5 (candado y motivo por exceso) | 20b |
| G5/E5: `cotiza_igss` real, en los afiliados con base cero; excluir **por tipo** en `resumen_para_declarar` y `cuota_minima_del_mes`; L3 y L4 | 20c |
| M1: `pagaDias(tipo)` en TypeScript y en las funciones SQL de la cuadrilla | 20c |
| M3: los cambios de sueldo y cuenta se miden desde la última ordinaria o complementaria | 20c |
| M4/abogado 14: ordinarias sin aprobar de todos los grupos en que estuvo | 20c |
| M5/abogado 13: el aviso depende de si la base sale del promedio, no del tipo de pago | 20c |
| M6 y M10; abogado 6 (quien termina el 30-jun va al finiquito) y 7 (fecha propuesta: viernes 9-jul-2027) | 20c |
| Abogado 16 y 17: «calculado con los datos disponibles»; texto propio si el finiquito está apagado | 20c |
| Contador M1: el ajuste con motivo solo **baja**; con embargo en el recibo no se ajusta | 20c |
| Contador M4 (avisos con provisiones apagadas) y M6 (glosa con el período) | 20c |

**Resueltas por el recorte:** G1 y L2 (el motivo va a auditoría), G2 y abogado 2 (nada se rechaza por persona), G6, abogado 4 y 8. M8 y M9: la revisión se recalcula y vuelve a mostrar a quien tenga saldo.

**Con salida manual**
- **E6:** la primera planilla empieza el día de inicio de la empresa (1 al 3 de enero), no el 28 de diciembre. Va en la guía, con un aviso al crear una planilla que cruce el corte. Comprobar el séptimo en esa semana corta.
- **E3:** reabrir la carga y corregir; con el mes cerrado, partida del contador (igual que CT-ORI-r).
- **Abogado 10:** la segunda mitad del aguinaldo de 2026 vence el **31 de enero de 2027**. Se carga como pendiente del período anterior y se paga por la salida manual. Va en la hoja de alta.

**Después (PL-20d):** G4/E1 (período en los movimientos), E4 y E7. Me aparto del contador en la fecha, no en el fondo. Pagando en una planilla que termine el 30 de junio o después el corte ya es correcto; el error aparece con anticipos o con dos períodos en una planilla, va al gasto y lo ajusta el contador. No cambia lo que cobra la persona. **El contador debe confirmarlo antes de cerrar PL-20b;** si encuentra un error en el pago normal de julio, E1 sube a PL-20c.

**No entran por ahora:** abogado 1 (sueldo fijo con `promedio_para_todos` y suspensión: solo aviso, no es el caso de la finca) y 12 (ordinario incompleto: se revisa a mano en la carga).

## 5. Pasos y orden
| Paso | Contenido | Fecha |
|---|---|---|
| **PL-20a-1** | Días suspendidos nulos (formulario y Excel), avisos de la carga (ordinario en cero, provisión que no cuadra, primera planilla que cruza el corte), guía y hoja de alta | **Antes de cargar los saldos de enero** |
| **PL-20a-2** | Motor común: suspensión (día, hora, destajo y mixto), cadena sin huecos, recibos desde el día siguiente al corte, pagos por cadena, citas legales | Antes del primer finiquito, a más tardar en febrero |
| **PL-20b** | Candado, nueva lectura al aprobar, anulación y motivo por exceso; aviso en la captura en pantalla | Marzo. Con esto la salida manual queda como plan B |
| **PL-20c-1** | Servidor del Bono 14: tipo activo, `planillas.periodo_de_prestacion`, resumen, preparar, aprobar, evento y funciones SQL | Abril |
| **PL-20c-2** | Pantalla «Bono 14» en celular; boleta con período, cuenta, días suspendidos y ya pagado, con firma o huella | Mayo; ensayo con datos de la finca en la **primera semana de junio** |
| **PL-20d** | Aguinaldo 50/50 o 100, período en los movimientos, liberación por persona (también posterior), faltante total en diciembre | Antes de noviembre |

- Migraciones desde la `0184`, o la siguiente libre al integrar.
- `seguridad` revisa PL-20b y las funciones SQL de PL-20c-1.
- PL-DESC-b sigue con su regla: sube solo si la finca paga comida o casa a quien va por día, tarea o mixto.

**Pruebas que no se quitan**
- Casos 1, 2, 4, 5 y 6 del abogado, y el 3 con «el mayor».
- Temporada con finiquito en marzo y recontratación en mayo: planilla, pago manual y finiquito tardío de la primera relación.
- Dos aprobaciones a la vez (especial y finiquito): la segunda se detiene.
- Una persona con datos incompletos no detiene a las demás; el complemento paga solo la diferencia.
- Planilla del 9 de julio con cuadrilla ese día y con el mes del IGSS ya presentado.
- Embargo con y sin alcance; partidas A, B y E del contador; pago con dinero guardado de las ventas.

**Queda para después:** constancia propia y pliego de firmas (la boleta firmada basta como prueba mínima, según el abogado), pago en junio con la planilla especial, préstamos contra el Bono 14, reporte por destino.

## Respuesta del representante del usuario (2026-12-27)
> **PL-20 se aprueba recortado.** El Bono 14 se paga con una planilla especial por grupo, preparadas con un botón y vistas juntas, usando el mismo motor del finiquito. Sueldo fijo: el mayor entre el vigente y el promedio. Día, hora, destajo y mixto: promedio corregido por los días suspendidos. Nadie queda fuera por datos incompletos: entra con lo comprobado, aprobar pide un solo motivo y lo que falte va en un complemento. No se paga dos veces porque al aprobar se bloquea a las personas y se vuelve a leer lo pagado de su cadena de antigüedad; el pago manual sigue abierto y pide motivo si excede lo que corresponde. No se descuentan préstamos. Después del 15 de julio se paga con aviso de atraso. Orden: PL-20a-1 antes de cargar los saldos de enero; PL-20a-2 antes del primer finiquito; PL-20b en marzo; PL-20c en abril y mayo, con ensayo en la primera semana de junio; PL-20d (aguinaldo por mitades, período en la provisión y liberación del sobrante) antes de noviembre. La primera planilla empieza el día de inicio de la empresa, y la segunda mitad del aguinaldo de 2026 se paga a mano antes del 31 de enero. Por confirmar con el contador, antes de cerrar PL-20b, que el período en los movimientos puede esperar a PL-20d. Los motivos obligatorios son configurables y vienen encendidos. El dueño puede revertirlo.
