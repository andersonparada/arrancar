# GOCE: plan del goce de vacaciones (28-12-2026)

Plan aprobado con la decisión del representante; **donde difieran, manda la decisión**.

## Respuesta del representante del usuario (28-12-2026)

**Goce de vacaciones (B3): decisión del representante del usuario, 2026-12-28.** Solo leí código y diseño; no corrí pruebas.

**Veredicto:** el plan se aprueba con recortes. **No frena el primer día**, salvo una pieza chica (GOCE-0). GOCE-1 va **antes del primer goce**, y a más tardar antes del primer finiquito de alguien que haya gozado: un goce sin fechas ni días no se arregla solo después. Si al cargar la finca hay alguien de vacaciones o por salir en las primeras semanas, GOCE-1 también va antes del primer día.

**Comprobado en el código**
- El finiquito ya resta goces (`anios-de-servicio.ts`), pero lee los días de `cantidad`. `VAC_GOZADAS` es `monto_fijo` y no la admite: siempre llega 0. Además filtra `hasta <= fechaDeFin`.
- `promedios.ts` línea 10: el goce está en la base ordinaria y no en la de vacaciones, así que lo extraordinario sale negativo.
- No hay motivo de ausencia para vacaciones. El tipo de planilla `vacaciones` está en los `check`, pero no en `TIPOS_DE_PLANILLA_ACTIVOS`.
- El saldo inicial solo trae días pendientes y promedio diario; no hay dónde anotar días adelantados.

**Pasos, ya recortados**
- **GOCE-0, antes del primer día:** solo `dias_gozados_a_cuenta` (pantalla, Excel y resta en el finiquito). Mismo motivo que subió PL-20a-1: un saldo mal cargado en enero se paga mal después.
- **GOCE-1:** novedad con fechas y días hábiles, planilla propia, ordinaria que salta esos días, finiquito, provisión, bloqueo de cruces (con cuadrilla) y del monto suelto. **Sube desde GOCE-2 la constancia imprimible** con firma o huella: sin ella el goce se presume no dado (CT 137) y debe firmarse al gozar.
- **Sale de GOCE-1:** `dias_trabajados`, y los avisos de 150 días y de 60 días de vencido. Quedan los avisos de dinero: goce mayor que el saldo o antes del año, vacaciones sin pagar, diario bajo y ordinaria ya pagada.
- **GOCE-2, después de arrancar:** «Trabajó durante sus vacaciones», «Ya la firmó», reporte de saldos, motivo en Faltas, «De vacaciones» en la cuadrilla, los dos avisos que salieron y el del art. 69.
- **Prueba que falta:** primer goce de 2027 con la ventana antes de Arrancar. Será lo normal el primer año: usa el promedio del saldo inicial y la pantalla dice de dónde salió.

**Respuestas (todas decididas; «confirma» = el especialista responde antes de programar esa parte)**
1. **Asueto dentro del goce:** incluido, un solo pago, y cuenta en G. No se paga dos veces. *Confirma el contador*, que lo ponía aparte.
2. **24 y 31 de diciembre:** gastan medio día. El sábado con semana de 5 días no gasta: manda el descanso configurado del grupo. *Confirma el abogado*; el sábado no afecta a una semana de 6 días.
3. **Segunda y tercera parte:** avisar y pedir motivo. Clave por empresa `planilla.vacaciones.goce_partido`: `pedir_motivo` (predeterminado) o `impedir_tercera`. Bloquear dejaría sin registro un goce real.
4. **Días pagados pero trabajados, al cesar:** **cambio el plan.** No se restan solos: se avisa con días y cifra, y una persona decide con motivo. El abogado dice que pagar sin descanso no libera (CT 12 y 133). *Confirma el abogado* antes de GOCE-2.
5. **Saldo de varios años:** ventana del último aniversario cumplido.
6. **Goce que cruza de mes, IGSS:** mes del primer día, provisional. *Confirma el contador*, cuyo dictamen habla del mes de los días gozados; si es así, se paga junto y se declara por mes.
7. **`con_su_sueldo` sin cargo a la provisión:** sí, con el ajuste del cierre y el aviso de la cuadratura. *Confirma el contador*, porque §9.3 (2) pedía cargarla.
8. **Fecha de devengo = fecha de pago:** sí, igual que la planilla especial de PL-20c-1. *Confirma el contador.*
9. **Diario menor que lo vigente tras un aumento:** clave por empresa `planilla.vacaciones.diario_tras_aumento`: `promedio` (predeterminado, con aviso y cifra) o `el_mayor`. A sueldo fijo, siempre el mayor. Bajo el salario mínimo, motivo al aprobar, como hoy. *Confirma el abogado* si ahí debe subirse: pasará cada enero.
10. **Pago semana a semana:** no se ofrece. La ley pide anticiparlo y duplicaría el cálculo.
11. **Copia escaneada:** espera; basta el papel firmado.
12. **De los dictámenes:** menos de 150 días o goce antes del año, se permite con aviso y sin cobrar el exceso al cesar. Se paga en planilla propia, no complementaria. Vender vacaciones con la relación vigente, no se ofrece.

**Mientras no esté GOCE-1:** no pagar goces como monto en «Vacaciones gozadas». Si es inevitable, anotar fechas y días hábiles en observaciones y firmar constancia en papel. El finiquito se ajusta a mano, con motivo.

**Escalar al dueño:** nada por decidir. Sí hay que **preguntar a la finca**: ¿hay alguien de vacaciones, por salir, o con días adelantados este año?

**Para pegar en `diseno-planilla.md`:**
> **Respuesta del representante del usuario (2026-12-28): goce de vacaciones (B3).** Se aprueba sin tabla nueva: novedad con fechas y planilla propia pagada antes de salir. GOCE-0 (días adelantados en el saldo inicial) va antes del primer día; GOCE-1, con la constancia imprimible, antes del primer goce y a más tardar antes del primer finiquito de quien haya gozado; GOCE-2, después de arrancar. El asueto del goce se paga una sola vez dentro de él; el 24 y el 31 de diciembre gastan medio día. Partir el goce pide motivo (`planilla.vacaciones.goce_partido`). Tras un aumento se paga el promedio con aviso (`planilla.vacaciones.diario_tras_aumento`); a sueldo fijo, el mayor. Los días pagados y trabajados no se restan solos al cesar. No se ofrece pagar semana a semana ni vender vacaciones; la copia escaneada espera. Antes de programar confirman: el contador, asueto, mes del IGSS, provisión de `con_su_sueldo` y devengo; el abogado, medio día y sábado, diario bajo el mínimo y, antes de GOCE-2, días trabajados. Principios: lo correcto en lo legal, avisar donde el riesgo es bajo, bloquear donde se paga dos veces y no frenar el arranque. El dueño puede cambiarlo.

## Confirmaciones finales (28-12-2026): mandan sobre todo lo anterior

### Contador

**GOCE: respuestas del contador (2026-12-28). Veredicto: correcto con ajustes.** Confirmo 1 y 8, cambio 6, y confirmo 7 solo para GOCE-1. Leí código y diseño; las cuentas son a mano y no corrí pruebas.

**1. Asueto dentro del goce: CONFIRMO** (retiro mi «aparte»).
- **Ley:** el asueto se paga (CT 127) y las vacaciones se pagan por promedio (CT 134). Que baste un solo pago es mi opinión.
- **Cuenta:** 6 hábiles desde el 22-mar-2027 son 10 días × 129.4222 = **Q1,294.22**. Pagar además los 3 asuetos sumaría Q384.00 de más.
- **Regla:** el asueto entre el primer y el último día del goce va en `VAC_GOZADAS`, cuenta para la bonificación y entra en G. No gasta día hábil y la ordinaria lo salta.
- **Falta en el plan:** el asueto pegado al goce, pero fuera de él, es de la ordinaria. Si la semana anterior fue de goce, `valor-del-asueto.ts` no halla base y a destajo puro daría Q0. Debe usar el diario del goce (CT 129).

**6. Mes del IGSS: CAMBIO. Es el mes de la fecha de pago**, no el del primer día ni un reparto por días.
- **Ley:** el Acuerdo 1421, art. 9, habla de «los salarios pagados dentro del mes calendario anterior». Retiro mi «mes de los días gozados».
- **Cuenta 1:** goce desde el 1-mar pagado el 26-feb. Por pago vence el 20-mar; por primer día se declararía un mes tarde, con riesgo de mora.
- **Cuenta 2:** sueldo Q4,200, goce del 23-mar al 8-abr (Q2,380) pagado en marzo. Bases: marzo Q5,320 y abril Q3,080. La cuota laboral suma igual (Q405.72), pero abril queda bajo la base mínima agrícola de Q3,843.44 y el patrono pondría (763.44 × 15.5 %) **Q118.33**.
- **Regla:** `mes_de_seguridad_social` = mes de `fecha_de_pago`, editable en borrador, un solo mes por recibo. Avisar si el goce cruza de mes («abril puede quedar bajo la cuota mínima») y si el pago no es anterior al primer día. El reparto por mes de la bonificación es aparte y sigue por días. Falta el criterio escrito del IGSS.

**7. `con_su_sueldo` sin cargo a la provisión: CONFIRMO solo para GOCE-1.** El ajuste del cierre a mano no basta como solución final.
- **Cuenta:** sueldo Q4,200, 17 días = Q2,380; provisión del año Q2,100. Sin cargo, gasto y pasivo quedan Q2,100 de más.
- **Por qué no basta:** `movimientos_de_provision` solo admite `devengo`, `cargo` y `liberacion`. Una partida a mano no baja el saldo de Planilla, y el goce siguiente cargaría esos Q2,100 otra vez: provisión deudora.
- **Regla GOCE-1:** solo se ofrece si la ordinaria ya está aprobada; no toca recibo, IGSS ni G. La cuadratura avisa cuántas personas y días (cifra solo con `planilla.montos.ver`) y dice que no se corrija a mano la provisión. El aviso actual no sirve: calla en cuanto hay un cargo (`conCargos`).
- **Regla GOCE-2, antes del cierre de 2027:** movimiento de Planilla con su partida, Debe provisión de vacaciones / Haber el gasto o costo donde quedó el sueldo, por el menor entre saldo y días × diario. El §9.3 (2) sigue vigente y lo cumple la planilla propia.

**8. Devengo = pago: CONFIRMO.** El derecho ya se provisionó con el servicio (NIIF para las Pymes, secc. 28, criterio mío); el pago cancela ese pasivo. Con devengo en el primer día, «sueldos por pagar» quedaría deudor entre ambas fechas. Con la respuesta 6, gasto e IGSS caen en el mismo mes.
- **Regla:** `fecha_de_devengo` = `fecha_de_pago`; si cambia una en borrador, cambia la otra. El salario mínimo se compara con el vigente en los **días del goce**, no al pagar.
- **Se acepta:** pagado en diciembre para enero, el exceso y los aportes quedan en diciembre.

**Pruebas 4 a 13**
| # | Resultado |
|---|---|
| 4 | Cifras bien, **fechas mal**: Q129.42 exige ventana de 91 días, que solo da un corte en julio o diciembre. Con aniversario el 1-mar son 90 días: diario Q128.00, pago Q2,176.00, neto Q2,212.57. Use antigüedad 12-dic-2025 (ventana 12-sep a 11-dic-2026). No redondee el diario: 129.42 × 17 da Q2,200.14 |
| 5, 6 y 12 | Bien. En la 12, dé el diario como dato |
| 7 | Bien (3,078.98 = 3,078.98), pero **siembre** el saldo previo en Q1,946.67; con lo devengado tras el aniversario no habría exceso |
| 8 y 9 | Bien con D = 91: fin 11-jul-2027 y goce del 3 al 16-may (12 hábiles, G = 14) |
| 10 | Q140.00 exacto solo con D = 90. Con 89 días sale Q140.37, a favor del trabajador: acéptelo y fije la ventana en 90 |
| 11 | Póngale cifra: la 8 con un día también suspendido sigue en **Q129.42**; contado dos veces daría Q131.13 |
| 13 | **Reescribir.** Son 12 hábiles y 17 días: Q75.00 en marzo y Q66.67 en abril. Quincenal: 58.33 + 125.00 + 66.67 = **Q250.00** en abril (sin reparto, Q175.00 reales). Semanal: 25.00 + 58.33 + 58.33 + 66.67 = **Q208.33**, porque la semana del 26-abr cuenta en mayo; sin reparto se perderían Q33.33 |

**Fuentes:** [Acuerdo 1421, arts. 4 y 9](https://gt.vlex.com/vid/acuerdo-no-1421-reglamento-743853353) · CT [127](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-127), [129](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-129) y [134](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-134). Son copias no oficiales, leídas en extracto; no pude abrir los PDF del IGSS. Base mínima: `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/guias/planilla-al-portal-del-igss.md`. NIIF, sin cotejar.

### Abogado laboral

**Veredicto: correcto con ajustes.** Confirmo la 2, la 4 y el asueto, con precisiones; en la 9, cambio. Hoy no pude abrir el texto oficial del Código de Trabajo (CT): los arts. 12, 127, 129, 130, 133, 134 y 136 vienen de mi dictamen anterior ([compilación](https://mcd.gob.gt/wp-content/uploads/2013/07/codigo-de-trabajo.pdf)); el 103, de memoria. No hallé criterio de la Inspección ni jurisprudencia sobre estos puntos.

**2a. 24 y 31 de diciembre: CONFIRMO medio día.** Ley: son asueto desde las 12:00 (127). Que gasten ½ es opinión mía por «hábiles» (130); certeza media.
- Gasto por fecha: descanso 0; asueto entero 0; medio asueto 0.5; las demás 1. Si el 24 o el 31 cae en descanso, 0.
- El último día es la primera fecha en que la suma **llega o pasa** de lo pedido. Si pasa por ½, `dias_habiles` guarda lo pedido y el medio sobrante es a favor del trabajador.
- Ese día paga un diario completo y cuenta 1 en G. La ordinaria no paga aparte el medio asueto.

**2b. Sábado con semana de 5 días: CONFIRMO, no gasta.** Base: el art. 126 admite semana de 5 o 6 días según la costumbre ([fuente secundaria](https://www.toptrabajos.com/blog/gt/descuento-septimo-dia-guatemala/)). Certeza media-alta.
- Usar `esDescanso` (`dias-acreditados.ts`): 15 hábiles desde un lunes sin asuetos son 21 días pagados. Con semana de 6, el sábado gasta 1 aunque se trabaje medio día.
- **Ojo:** `planilla.septimo.dias_de_la_semana` es por **empresa**, no por grupo, y vale 6 por omisión. A quien trabaja de lunes a viernes se le gastarían sábados libres. La ventana debe mostrar qué días tomó como descanso y dejar marcar «El sábado no lo trabaja», con motivo.

**4. Pagados pero trabajados, al cesar: CONFIRMO, no se restan solos.** Ley: no se compensan con la relación vigente (133) y la renuncia es nula (12). Que lo ya pagado pueda abonarse al cesar es opinión; certeza media-baja, con riesgo de que un juez mande pagar otra vez.
- El goce resta `dias_habiles` menos los hábiles trabajados (½ si era medio asueto). Esos días vuelven al derecho y salen de G.
- **Corregir la tabla del plan:** un `ya_pagado` que goza días devueltos **sí resta** del derecho; solo no resta el que venía de antes de Arrancar.
- Finiquito: por omisión se **pagan**, con aviso de días y cifra. Con motivo auditado se puede «abonar lo ya pagado», solo si el trabajo de ese día se pagó aparte; si no, la opción no se ofrece.
- El abono es en **dinero**: días × diario pagado entonces, con tope en la línea de vacaciones y nunca contra otra prestación. Si el diario subió, se paga la diferencia.

**9. Promedio bajo el mínimo vigente: CAMBIO, se sube al mínimo.** No basta el motivo al aprobar. Ley: el 134 manda el promedio, pero el mínimo es irrenunciable (103 y 12; Constitución, 102 f). Unir ambas reglas es opinión; certeza media-alta.
- `diario = mayor(promedio ordinario, piso) + promedio extraordinario`. Las horas extra no sirven para llegar al mínimo.
- Piso para jornal, hora, semana o destajo: el **diario** publicado. Para mes o quincena: el mensual publicado ÷ 30. Según actividad y circunscripción, y en proporción si la jornada es parcial.
- Se usa el mínimo de **cada fecha del goce**: si cruza el 1 de enero, dos tramos. Si al pagar no se conocía el nuevo, la diferencia va en complementaria.
- Si trabajó pocos días: piso × menor(1, días acreditados × 7 ÷ días de la semana ÷ (D − S − G)). Sin historial, piso completo y aviso; bajarlo pide motivo (certeza media-baja).
- El piso **no se apaga por configuración**. `diario_tras_aumento` solo decide sobre el mínimo: `promedio` es legal. A sueldo fijo, el mayor entre sueldo vigente, promedio y piso.
- Prueba, agrícola CE2 2027: promedio Q124.00 sube a Q126.36; 17 días = **Q2,148.12**, no Q2,108.00. Recomiendo el mismo piso en las vacaciones del finiquito.

**Asueto dentro del goce: CONFIRMO un solo pago, dentro del goce.** Ley: se paga (127 y 129). Que no gaste día y quede cubierto por el ÷ 30 es opinión; certeza media-alta.
- Entre el primer y el último día: gasta 0, paga un diario, cuenta 1 en G y la ordinaria no lo repite. Si cae en descanso, también un solo día.
- Vale para los de ley, la fiesta local y los que da la empresa, en la fecha en que **se gozan** (30 de junio trasladado). Pegado antes o después del goce, lo paga la ordinaria.
- Si lo trabajó, se paga el recargo (128) y no se devuelve día, porque no había gastado ninguno.

**Por confirmar:** arts. 103, 126 a 137 en texto oficial, y criterio de la Inspección sobre el sábado, el medio asueto y el piso. Nada de esto frena GOCE-1.

## Plan (arquitecto de datos)

# Plan del goce de vacaciones (B3): pasos GOCE-1 y GOCE-2

Solo leí el código; no corrí pruebas ni cambié archivos. Rutas relativas a `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/`. `P/` = `servidor/src/modulos/planilla/`, `C/` = `cliente/src/modulos/planilla/`.

## 1. Idea central

**No hace falta una tabla nueva.** El goce es una novedad de ausencia con motivo `vacaciones`: `fecha` = primer día y `cantidad` = días calendario. Se paga antes de salir en una planilla de tipo `vacaciones`, que ya está reservada en los `check` de `planillas` y `recibos`. La planilla de la semana salta esos días.

**Alternativas descartadas**
- **Tabla `goces_de_vacaciones` (§5.23):** repetiría alcance, llaves, toma por planilla, anulación y auditoría de `novedades`.
- **Pagarlo en una complementaria:** exige una ordinaria aprobada del mismo período, así que no sirve para anticipar.
- **Pagarlo en la semanal anterior:** mezcla el mes del IGSS y el tope de la bonificación.

## 2. Qué existe ya

| Pieza | Estado comprobado |
|---|---|
| Resta del derecho (`P/dominio/calculo/finiquito/anios-de-servicio.ts`) | Sirve, pero filtra por `hasta <= fechaDeFin`: un goce pagado que termina después del cese **no se restaría** |
| `VAC_GOZADAS` (`P/dominio/conceptos-de-ley.ts`) | `monto_fijo`: llega con 0 días |
| `lineas_de_recibo.novedad_id` | Existe: enlaza la línea con el goce sin columna nueva |
| Novedades (`P/infraestructura/persistencia/novedades.*`) | Tienen alcance, `planilla_id`, anulación y candado. Faltas por clasificar y `registrado-en-la-fecha.drizzle.ts` ya entienden ausencias de varios días |
| Planilla de finiquito | Modelo a copiar: el rango son fechas de fin y cada recibo lleva su período (`Calculados.periodo`) |
| Diario (`finiquito/salario-de-vacaciones.ts`) | Reutilizable: basta darle otra fecha de corte |
| Extraordinario (`finiquito/promedios.ts`, `valorDe`) | Error confirmado: el goce sale negativo |
| `pendientes_para_finiquito` | Detiene el finiquito por novedades no aprobadas: un goce sin pagar quedaría detenido solo |
| Contabilidad | Ya carga la provisión; solo falta el tipo `vacaciones` en el contrato y la glosa |
| Saldo inicial | Trae días pendientes y promedio diario; no admite días **adelantados** del año en curso |

## 3. Datos: migración `0191` (confirmar el número al programar)

**`planilla.novedades`**

| Columna | Tipo | Nula | Uso |
|---|---|---|---|
| `motivo_de_ausencia` | — | — | Se agrega `vacaciones` a su `check` |
| `dias_habiles` | numeric(5,2) | sí | Lo que resta del derecho |
| `pago_de_vacaciones` | text | sí | `planilla`, `con_su_sueldo` o `ya_pagado` |
| `dias_trabajados` | date[] | no, `'{}'` | Fechas del goce en que sí trabajó (se usa en GOCE-2) |

| `pago_de_vacaciones` | ¿Paga? | ¿Resta del derecho? | ¿Sale de la ventana (G)? |
|---|---|---|---|
| `planilla` (normal) | sí | sí | sí |
| `con_su_sueldo`: sueldo fijo, la semana ya se le pagó completa | no | sí | **no**, su salario ya está en Σ |
| `ya_pagado`: venía de vacaciones al iniciar en Arrancar, o goza días devueltos | no | no | sí |

- **`check` nuevos:**
  - Las dos primeras columnas van si y solo si el motivo es `vacaciones`.
  - `cantidad` entera de 1 a 60 y `dias_habiles` entre 0 y `cantidad`.
  - `dias_trabajados` vacío en los demás motivos.
- **Índice:** parcial `(trabajador_id, fecha)` con `motivo = 'vacaciones' and estado = 'vigente'`.
- **RLS:** sin cambios (empresa, localidad y grupo).

**`planilla.saldos_iniciales`:** `dias_gozados_a_cuenta numeric(5,2)`, nulo, ≥ 0. Son los días ya gozados del año de servicio en curso al corte.

**Funciones** (`security definer`, `search_path` con `pg_temp`, sin `execute` para `public`)

| Función | Cambio |
|---|---|
| `goces_de_las_personas(trabajadores, desde, hasta)` | **Nueva.** Goces vigentes sin límite de alcance. La usan la ordinaria, el finiquito y la revisión de cruces. Se declara en `core/base-datos/ejecucion-de-funciones-de-planilla.ts` |
| `goces_por_pagar(grupo, desde, hasta, planilla)` | **Nueva.** Cuenta para `PlanillaFueraDeAlcance` |
| `prestaciones_para_finiquito` | Devuelve primer día, último día y días hábiles del goce, por `novedad_id` |
| `historial_para_finiquito` | Incluye el tipo `vacaciones` y devuelve lo gozado del recibo |
| `pendientes_para_finiquito` | De los goces, solo detienen los de pago `planilla` sin aprobar |
| `personas_del_periodo` | No cuenta goces en una complementaria |
| `aplicado_en_el_mes` | Reparte el recibo de vacaciones entre los meses por sus días |
| `pagos_ya_restados_por_otras` | Incluye vacaciones: no se anula un goce que un finiquito aprobado ya restó |
| `proteger_novedad_tomada` | Con la planilla aprobada, solo deja cambiar `dias_trabajados` |

**Datos existentes:** nada que convertir (no hay clientes). Las líneas viejas de monto conservan el aviso `vacaciones_gozadas_sin_dias`.

## 4. Reglas del cálculo

**Días** (dominio puro, `P/dominio/vacaciones/dias-del-goce.ts`)
1. Se escriben primer día y días hábiles. Hábil es lo que no es descanso (`planilla.septimo.dias_de_la_semana` y ancla del grupo) ni asueto.
2. Cada descanso tiene **un solo pagador**. Es del goce si cae entre dos días de goce, o si lo cierra una semana gozada completa. Si no, lo paga la ordinaria como séptimo o sueldo.
3. Los asuetos dentro del goce se pagan dentro de él, no gastan día y la ordinaria no los repite.

**Diario**
- Usa `salarioDiario` con ventana de 3 o 12 meses, cerrada el día anterior al último aniversario cumplido. Si aún no cumple el año, el día anterior a salir.
- Si la ventana es anterior a Arrancar, usa el promedio del saldo inicial. Sin saldo, el último salario ordinario y aviso.
- A sueldo fijo, nunca menos que su sueldo de esos días.

**Recibo de vacaciones** (`P/aplicacion/calculador-de-vacaciones.ts`, con `lineasConDependientes`)
- Una línea `VAC_GOZADAS`: cantidad = días calendario, valor = diario, enlazada al goce.
- Bonificación de Q250 ÷ 30 por día, repartida por mes con el tope de cada uno. Sin ese reparto, un goce del 23 de marzo al 8 de abril le quitaría Q75.00 en abril.
- IGSS, aportes, aguinaldo y Bono 14, como hoy.
- Provisión de vacaciones sobre su base **más lo gozado** (`calculo/provisiones.ts`), sin tocar `afectaVacaciones`.
- Embargos sí; cuotas de préstamos y anticipos no. El ISR fijo del mes sigue en la ordinaria.
- Un recibo por goce, con período = fechas del goce. Al recalcular, el número se conserva por persona **y primer día**.

**Planilla de vacaciones**
- El rango son primeros días de goce, dentro de un mismo mes.
- Mes del IGSS = el del primer día. Fecha de devengo = fecha de pago.
- Toma los goces `planilla` pendientes del grupo.

**Ordinaria**
- `novedades-de-calculo.drizzle.ts` **excluye** los goces: si los tomara, un jornalero sin recibo esa semana los dejaría sin tomar y su finiquito detenido. Los lee aparte con la función nueva.
- `dias.ts`: a sueldo, los días de goce bajan los pagados.
- `septimo.ts` y `dias-acreditados.ts`: en semana mixta los días de goce acreditan y su pago entra en la base. Sin séptimo si el goce ya pagó el descanso.
- `asuetos.ts` salta los del goce.
- «Días sin anotar» no pide esos días.

**Finiquito**
- `Σ × D ÷ (D − S − G)` con S ∪ G como **conjunto de fechas**: un día suspendido y gozado cuenta una vez. Solo en vacaciones; **no** en aguinaldo ni Bono 14, donde el pago ya está en la base.
- Con `D − S − G = 0`, el último salario ordinario.
- El recibo que cruza el borde de la ventana tampoco reparte a días de goce.
- Extraordinario = `baseVacaciones − (baseOrdinaria − gozadas)`.
- Del derecho se restan los **hábiles**, según el primer día del goce y aunque termine después del cese.
- `vacaciones_compensadas` resta del derecho y nunca entra en G.

**Bloqueos**
- Cruce con otro goce, suspensión, ausencia o día trabajado, incluida la cuadrilla. Se revisa con el candado de personas que ya existe.
- Novedad de monto o concepto fijo de condición con naturaleza `vacaciones_gozadas`. También `vacaciones_compensadas` fuera de un finiquito (CT 133).
- A sueldo fijo, goce en fechas de una ordinaria calculada o aprobada, porque se pagaría dos veces. Calculada: devolverla a borrador. Aprobada: ofrecer `con_su_sueldo`.
- Un salario ordinario o una bonificación voluntaria que no baja con los días (monto fijo sin «Se prorratea por días» o monto por mes), sea cual sea el tipo de pago: con el goce registrado antes, la ordinaria rebaja la parte de los días gozados (también al completar el mes); ya pagado en una ordinaria aprobada, no se registra el goce sobre esos días.

## 5. Pasos

### GOCE-1: registrar, pagar y liquidar bien (antes del primer goce y del primer finiquito)

1. **Datos y dominio.** Migración, días del goce, bloqueos y saldo a una fecha. El saldo reutiliza `repartirGoces` y sigue el modelo de `P/aplicacion/lo-debido-de-la-prestacion.ts`.
2. **Finiquito.** `promedios.ts`, `salario-de-vacaciones.ts`, `anios-de-servicio.ts`, `suspension-del-periodo.ts`, el lector del historial y el saldo inicial con `dias_gozados_a_cuenta`.
3. **Planilla de vacaciones y ordinaria.** Revisar uno por uno los sitios que preguntan por el tipo de planilla:
   - `calculador-de-planilla.ts`, `calcular-planilla.ts`, `aprobar-planilla.ts`, `datos-del-evento.ts`
   - `lector-de-acumulados`, `reportes-de-contingencia`, `consultas-del-certificado`
   - `core/contratos/planilla.contratos.ts` y `nombres-en-glosas.ts` de Contabilidad
4. **Pantalla.** `C/componentes/novedades/VentanaDeVacaciones.vue`:
   - Se abre desde la ficha del trabajador y desde Novedades.
   - Pide persona, primer día y días hábiles (propone el saldo, hasta 15). Muestra último día, regreso, días pagados, saldo y, con permiso, el pago.
   - Botones «Guardar» y «Guardar y preparar el pago», que crea y calcula la planilla de ese día.
   - Tipo «Vacaciones» en la planilla nueva. Fila «Días de vacaciones» en `ComputosDelFiniquito.vue`.

**Rutas:** `POST /planilla/vacaciones/calcular` (solo muestra) y `POST /planilla/vacaciones`. La planilla usa la ruta existente con el tipo nuevo.

### VAC-2a: lo visto en QA-11 (antes de publicar GOCE-1). HECHO (28-12-2026)

| Paso | Qué | Estado |
|---|---|---|
| VAC-2a | Fallos 1, 2, 5 y 6 de `QA-11.md` (día de descanso del grupo, resto del séptimo y las dos constancias) | Hecho |

**Decisiones al programar** (la del representante está en `QA-11.md`):

- El ancla de un quincenal o mensual se guarda como `2024-01-01` más el día de descanso; con el mismo descanso no se
  mueve. Una fecha ancla mandada para ellos se ignora.
- La semana «ya usada» es un grupo con planilla calculada, aprobada o pagada, o con un goce vigente. La migración `0208`
  solo corrige los demás.
- El resto del séptimo sale del mismo motor, como una complementaria virtual de la ordinaria. La ordinaria rehecha resta
  lo que ya pagó la planilla de vacaciones. La complementaria admite a quien le falta.
- Controles: `septimo_por_recalcular` al aprobar, `septimo_ya_restado` al anular la de vacaciones y el aviso
  `septimo_pagado_en_vacaciones` al anular la ordinaria.
- `septimo_por_recalcular` cubre además (VAC-2c, `0212`) la ordinaria o complementaria calculada antes de registrar un
  goce de sus semanas, y la de vacaciones cuya ordinaria sin el goce se aprobó después de calcularla: así el resto del
  séptimo no se pierde si las vacaciones se calculan antes de aprobar la semana.
- Una ordinaria no se anula mientras siga vigente su complementaria que completó el séptimo de un goce posterior al
  cálculo (`septimo_completado_en_complementaria`): primero se anula esa. La rehecha paga el séptimo entero.
- La constancia de vacaciones dice «pago programado» hasta que conste un pago; la de liquidación separa lo gozado de años
  ya cumplidos.
- `planilla.septimo.dias_de_la_semana` pasa a ser pública, para que la pantalla del grupo diga qué días descansa.

**Pendientes:**

- La decisión (3), fecha de pago propuesta = último día hábil antes de salir: hecha en VAC-2c.
- El salario diario del goce se calcula con la historia de cada momento. Con menos de un año de historia, el aviso, la
  planilla de vacaciones y la ordinaria rehecha pueden usar diarios distintos y la cifra del aviso no ser exacta. No se
  paga dos veces: cada una resta lo ya pagado.
- `abogado-laboral-guatemala` confirma que el goce acredita para el séptimo.
- Descanso distinto del cierre de la semana de pago (`dia_de_descanso`). La pregunta de la hoja de alta, hecha en VAC-2c.

### VAC-2c: fecha de pago propuesta y lo menor (antes de publicar las vacaciones). HECHO (28-12-2026)

| Paso | Qué | Estado |
|---|---|---|
| VAC-2c | Decisión (3) de `QA-11.md`, séptimo tras un ajuste de línea, aviso de ausentes, pasos para anular y hoja de alta | Hecho |

**Decisiones al programar:**

- Sin fecha escrita, la planilla de vacaciones propone el último día hábil antes de su primer día: salta el descanso del
  grupo y los asuetos completos de su localidad (de ley, fiesta local y de la empresa); el medio asueto sirve. Si ya
  pasó, propone hoy. El mes del IGSS la sigue.
- Ajustar una línea cambia quién calculó, pero ya no `calculada_en`: es cuándo se leyeron los datos.
- Aprobada o pagada la planilla, el aviso de ausentes solo cuenta los goces registrados hasta su cálculo
  (`registradasHasta` en la lista de novedades).
- Si una ordinaria de los pasos tiene su complementaria en borrador o calculada, antes va «descartar» esa (migración
  `0211`).

**Pendientes:**

- Quien no ve la ordinaria por su alcance tampoco recibe el paso de su complementaria: el servidor la rechaza al anular.
- La fecha propuesta usa la localidad del grupo, no la de cada persona, ni el asueto de las madres.
- Una planilla ajustada antes de este paso conserva la `calculada_en` renovada (no hay clientes todavía).

### GOCE-2: papel, correcciones y avisos

1. **Constancia** (CT 137): `GET /planilla/planillas/:id/constancias-de-vacaciones.pdf`.
   - Trae fechas, días hábiles y pagados, regreso, saldo y espacio para firma o huella.
   - Reutiliza `emisiones_de_constancia` (una por recibo, con reimpresión). Migración `0192` con `firmada_en date` nula y botón «Ya la firmó». La copia escaneada queda para después.
2. **«Trabajó durante sus vacaciones».** Marca fechas (sección 6).
3. **Motivo «Vacaciones»** en Faltas (`C/composables/faltas/edicion-de-faltas.ts`) y «De vacaciones» en El día de la cuadrilla.
4. **Reporte «Saldo de vacaciones».** Derecho, gozados, saldo, días ya pagados por gozar y vencidos (más de 60 días del aniversario).

## 6. Corregir o anular

| Situación | Qué se hace |
|---|---|
| Goce sin pagar | Anular la novedad con motivo y registrar otra |
| Planilla de vacaciones calculada | Devolverla a borrador y lo anterior |
| Aprobada o pagada, **todo** equivocado | Anular el pago y la planilla (flujo actual). El goce vuelve a «por pagar» y se anula. No se permite si un finiquito aprobado ya lo restó |
| Pagado, pero **trabajó algunos días** | No se toca el pago: se marcan las fechas en `dias_trabajados` |
| La ordinaria de esos días ya salió sin ellos | Aviso con los días. Jornal: complementaria. Sueldo: monto en complementaria, porque hoy esta no paga días de sueldo |

**Efecto de marcar días trabajados:** esas fechas salen de G, admiten jornal y quedan como «ya pagados por gozar». Después se gozan con `ya_pagado`, sin pagar otra vez. Al cesar cuentan como pagados.

## 7. Goces anteriores al inicio en Arrancar

- **Terminados antes del corte:** no se registran uno por uno.
  - Los días pendientes del saldo ya van netos.
  - Los adelantados del año en curso van en `dias_gozados_a_cuenta`.
  - No tocan G, porque el promedio declarado ya es diario.
- **A medias el día del inicio** (28 de diciembre al 9 de enero): los días hábiles completos van en el saldo. Del 1 al 9 de enero se registra `ya_pagado`: la planilla no los paga y salen de la ventana.
- **Carga cerrada:** se reabre, como hoy. Sin saldo inicial, sigue el aviso para revisar a mano.

## 8. Permisos, auditoría, avisos, Excel e impresión

**Permisos: ninguno nuevo**
- Registrar, anular y marcar trabajados: `planilla.novedades.crear`.
- Planilla: `planilla.planillas.*`.
- Constancia: `planilla.planillas.ver`. Reporte: `planilla.reportes.ver` y `.exportar`.
- Diario y pago, solo con `planilla.montos.ver`.

**Auditoría (`planilla.novedades`):** `crear`, `anular` (con motivo) y `editar` al marcar trabajados, con el registro anterior. Quien registra queda como interviniente.

**Avisos, sin bloquear**
- Menos de 150 días trabajados en el año.
- Goce antes de cumplir el año o mayor que el saldo.
- Segunda parte (pide motivo) y tercera en adelante.
- Diario menor que el jornal vigente o el mínimo.
- Ordinaria con alguien de vacaciones sin pagar.
- En GOCE-2: finiquito sin constancia firmada y terminar a alguien durante su goce (CT 69).

**Excel**
- El goce no se importa: es operación.
- `dias_gozados_a_cuenta` entra como columna opcional en `P/http/saldos-iniciales.columnas.ts`.
- El reporte se imprime y exporta.

**Impresión:** la boleta explica la línea (`P/aplicacion/impresion/explicacion-de-la-linea.ts`): «17 días × Q129.42; 15 hábiles». La constancia de liquidación sube a la versión 4 y lo ya emitido no cambia.

## 9. Pruebas con cifras

Semana de lunes a domingo, 6 días hábiles.

| # | Caso | Debe dar |
|---|---|---|
| 1 | 15 hábiles desde el lunes 1-mar-2027 | Termina el 17, 17 días, regresa el jueves 18 |
| 2 | 15 hábiles desde el jueves 4-mar-2027 | Termina el domingo 21, 18 días, regresa el lunes 22 |
| 3 | 6 hábiles desde el lunes 22-mar-2027 (Semana Santa) | Hasta el 31, 10 días; la ordinaria no paga esos asuetos |
| 4 | Jornal Q896 por semana, 15 hábiles (caso 1) | 129.42 × 17 = Q2,200.18; bonificación Q141.67; IGSS Q106.27; neto **Q2,235.58** |
| 5 | Tarea, Σ Q11,700, 15 hábiles | Q2,210.00; neto **Q2,244.93** |
| 6 | Sueldo Q4,200, goce de jueves a sábado | Vacaciones Q420.00 en su planilla y sueldo Q560.00 en la semanal; suma Q980.00 |
| 7 | Contabilidad del caso 4 | Debe = Haber = Q3,078.98; provisión Q1,946.67 y exceso Q253.51 |
| 8 | Finiquito: 13 semanas de Q896, dos gozadas | 9,856 × 91 ÷ 77 ÷ 90 = **Q129.42** (hoy Q109.51) |
| 9 | Caso 8 con los 12 hábiles restados de 15 | 3 días = Q388.27 más lo proporcional; no vuelve a pagar Q1,941.33 |
| 10 | Sueldo Q4,200, goce de Q2,380 en la ventana | **Q140.00** (hoy Q113.56) |
| 11 | Un día suspendido y gozado a la vez | Se cuenta una vez |
| 12 | Jornal Q128: goce de lunes a miércoles y trabajo de jueves a sábado | Séptimo (388.27 + 384.00) ÷ 6 = Q128.71 |
| 13 | Goce del 23-mar al 8-abr y semanas completas en abril | Bonificación de abril Q250.00, no Q175.00 en las semanales y Q141.67 cargados al mes |
| 14 | Cesa a mitad de un goce ya pagado | Se restan los 15 hábiles |
| 15 | 15 pagados, 2 trabajados | Saldo con 2 «ya pagados por gozar»; gozarlos paga Q0 |
| 16 | Antigüedad 1-mar-2026, corte 31-dic-2026, 5 adelantados, fin 31-may-2027 | 15 − 5 + 3.78 = **13.78 días** (sin la columna, 18.78) |
| 17 | Goce a medias al inicio | La primera planilla no paga esos días y el promedio no baja |
| 18 | Aguinaldo y Bono 14 con goce | Sin cambio por G |
| 19 | Anular la planilla; anularla tras un finiquito aprobado | Libera el goce; se rechaza |
| 20 | Cruces, monto en `VAC_GOZADAS` y otra empresa o localidad | Rechazados o no visibles |

**Dónde:** unitarias junto a cada archivo, y de API `planilla-vacaciones.api.prueba.ts`, `planilla-finiquito-vacaciones-gozadas.api.prueba.ts` y `contabilidad-planilla-vacaciones.api.prueba.ts` en `servidor/src/pruebas-api/`.

## 10. Preguntas abiertas

**Abogado**
1. Los asuetos dentro del goce: el contador los paga aparte como asueto; usted los incluye en el ÷ 30 y en G. **Recomiendo** incluirlos: un solo pago y un solo G.
2. ¿El 24 y el 31 de diciembre (medio asueto) gastan un día hábil entero? **Recomiendo** medio día, por favorecer al trabajador; `dias_habiles` lo admite. ¿Y el sábado con semana de 5 días?
3. ¿Tercera parte del goce? Usted la prohíbe; contador y agrónomo la avisan. **Recomiendo** avisar y pedir motivo: rechazarla dejaría el goce real sin registrar.
4. Los días pagados y trabajados, ¿cuentan como compensados al cesar? El plan supone que sí.
5. Con saldo de varios años, ¿la ventana es la del último aniversario? **Recomiendo** sí: es una sola regla y suele favorecer al trabajador.

**Contador**

6. Goce que cruza de mes: ¿IGSS en el mes del primer día? **Recomiendo** sí. La alternativa son dos planillas.
7. `con_su_sueldo` no carga la provisión. ¿Basta el ajuste del cierre? **Recomiendo** sí.
8. Confirmar la fecha de devengo igual a la de pago.

**Representante del usuario**

9. ¿Diario menor que el jornal vigente tras un aumento? **Recomiendo** pagar el promedio y avisar. Si queda bajo el mínimo, que decida antes el abogado.
10. ¿Ofrecer también el pago semana a semana? **Recomiendo** no por ahora: la ley pide anticiparlo y duplicaría el cálculo.
11. ¿La copia firmada escaneada puede esperar? **Recomiendo** sí: basta «Ya la firmó» con la fecha y guardar el papel.

**Al programar:** actualizar en `docs/modulos/diseno-planilla.md` §5.23 (la tabla reservada ya no se crea), §9.3 (la división del sueldo queda entre dos planillas) y «ENERO-3 hecho», además de la bitácora de `docs/PLAN.md`.


## Ley (abogado laboral)

**DICTAMEN: goce de vacaciones en Planilla.** Veredicto: **incorrecto** hoy (no hay forma de registrar ni pagar bien un goce); **correcto con ajustes** la fórmula `D − S − G`. Solo lectura: no corrí pruebas.

**1. Qué existe en el código** (`/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/planilla/`)
- **Bien:** el finiquito ya lee los goces y los resta del derecho, primero los más antiguos y con tope de 5 años (`dominio/calculo/finiquito/anios-de-servicio.ts`, `vacaciones.ts`). El saldo inicial admite días pendientes. Avisa si un goce no trae días (`avisos-de-vacaciones.ts`).
- **Mal:** `VAC_GOZADAS` es `monto_fijo` (`dominio/conceptos-de-ley.ts`, l. 29) y un monto no lleva cantidad: el goce llega con 0 días, no se resta y **se vuelve a pagar al cesar**.
- **Mal:** no hay novedad ni motivo de vacaciones, fechas del goce, saldo visible ni constancia. El lector solo conoce el fin del período del recibo (`infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.ts`, l. 179).
- **Mal:** `vacaciones_gozadas` no entra al promedio (`dominio/naturalezas.ts`, `afectaVacaciones: false`), pero sus días siguen en el divisor: **baja el salario diario** a jornal y destajo. A sueldo fijo casi no, porque gana el mayor entre vigente y promedio.
- **No sirve de atajo** el permiso con goce: paga la tarifa y no el promedio, no resta días, y al destajo sin tarifa no le paga.

**2. Qué exige la ley.** LEÍDO en el Código de Trabajo, compilación de ONSEC publicada por el Ministerio de Cultura (https://mcd.gob.gt/wp-content/uploads/2013/07/codigo-de-trabajo.pdf). Es sitio oficial, no el Diario de Centro América.

| Tema | Regla (artículo) | Qué debe hacer el sistema |
|---|---|---|
| Derecho | 15 días **hábiles** mínimo por año continuo, «todo trabajador sin excepción» (130) | Igual en la finca. La Constitución, 102 i), pone 10 para agropecuarias (la vi solo en resumen de https://www.constituteproject.org/constitution/Guatemala_1993?lang=es); rige el Código por más favorable |
| Jornaleros | Mínimo 150 días trabajados en el año; cuentan licencia pagada, enfermedad y accidente de trabajo (131) | Contar días de jornal y tarea; **avisar**, no negar. Al cesar se paga proporcional (133) |
| Cuándo | El patrono fija la época dentro de los 60 días tras cumplir el año (132) | Aviso de vencimiento |
| Pago | Promedio ordinario y extraordinario de los 3 últimos meses si la **empresa** es agrícola o ganadera, 1 año en las demás; se cuenta desde que **adquiere el derecho**; **por anticipado** (134) | Ventana cerrada en el aniversario, no en la salida. Pagar antes de salir, aunque la planilla sea semanal |
| Faltas | Las injustificadas no se descuentan, salvo que se hayan pagado; por quincena o mes, hasta un tercio (135) | No restar días solo |
| Partir | Sin interrupción; máximo **dos** partes y solo en labores especiales (136) | Pedir motivo en la segunda; no admitir una tercera |
| Vender | Prohibido, salvo al cesar (133); renuncia nula (12) | Bloquear el monto sin fechas con la relación vigente: no libera y se debería otra vez |
| Acumular | No se acumulan; al cesar se reclaman las omitidas de los **5 últimos años** (136); los 2 años del 264 ceden ante esa regla | El saldo no caduca al cambiar de año. El tope de 30 de la carga inicial solo puede ser aviso |
| Prueba | Sin constancia firmada o con huella **se presumen no otorgadas** (137) | Constancia imprimible y copia firmada adjunta; sin ella, aviso en el finiquito |
| Protección | El goce es suspensión pagada (66 a, 67); no se despide sin justa causa en ella (69) | Falta el aviso al cesar dentro de un goce |
| Multas | 3 a 14 salarios mínimos por prohibitiva, 3 a 12 por preceptiva (272) | **Vigencia por cotejar**: la compilación no trae reformas posteriores a 2001 |

**Séptimos y asuetos en el goce:** se pagan (126, 127, 129) y no consumen los 15 hábiles. Lo segundo es inferencia mía de «hábiles» (certeza media-alta). Con semana de 6 días, 15 hábiles son unos 17 o 18 de calendario.
**Importe (opinión, certeza media):** promedio mensual ÷ 30 × días **calendario** del goce. Ese ÷ 30 ya incluye los séptimos: no sumarlos aparte. A sueldo fijo, nunca menos que su sueldo de esos días.

**3. Promedio del finiquito**
- **Regla:** `Σ × D ÷ (D − S − G)`. G son los días **calendario** del goce, con descansos y asuetos, que caen en la ventana, según sus fechas y no el fin del recibo. Un día suspendido y de goce se cuenta una vez.
- Lo pagado por el goce queda **fuera de Σ**. Si se metiera en Σ, no se resta G: nunca ambas cosas.
- Si `D − S − G` = 0, último salario ordinario. A sueldo fijo, compensar solo lo que la planilla sacó de la base.
- Del derecho se restan los días **hábiles**, no los de calendario. En la indemnización (82 b, seis meses) lo pagado por goce sí cuenta como salario.
- Sustento: opinión sobre los arts. 66, 67 y 134, certeza media-alta; no hallé jurisprudencia. No basta poner `afectaVacaciones: true`: también es base de la provisión.

**4. Datos para `arquitecto-de-datos`:** un goce con relación, desde, hasta, días hábiles, año de servicio, parte (1 o 2), motivo, recibo y fecha de pago, y constancia firmada; se anula con motivo. La línea `vacaciones_gozadas` lleva cantidad y enlace al goce. La función del finiquito devuelve las fechas. Impedir traslape con trabajo (incluida la cuadrilla), suspensión u otro goce. Los goces anteriores al sistema van en el saldo inicial.

**5. Preguntas, con mi recomendación**
1. ¿Menos de 150 días bloquea? **No: avisa** y decide el patrono.
2. ¿Goce antes del año? **Sí, con aviso**; al cesar se resta del proporcional, sin cobrar el exceso.
3. ¿Cómo se anticipa el pago? **Planilla complementaria** antes de salir.
4. ¿Bloquear `VAC_GOZADAS` como monto libre? **Sí**, desde que exista el goce. Mientras tanto, no pagar goces por ahí sin control aparte de los días.

**6. Por confirmar:** arts. 130-137 y multas vigentes contra el Diario de Centro América; criterio de la Inspección sobre el sábado hábil y el ÷ 30; con `contador-guatemala`, provisión, IGSS, ISR y bonificación incentivo en el goce. De memoria, sin leer: Convenio 101 de la OIT (vacaciones en la agricultura).

## Cuentas (contador)

**Goce de vacaciones en Planilla (B3): dictamen contable. Veredicto: el dictamen de ENERO-3 es CORRECTO CON AJUSTES (puntos 1 a 6).** Leí el código y no corrí pruebas. No pude abrir el texto oficial del Código de Trabajo (CT): las citas salen de fuentes secundarias y del diseño; el abogado debe cotejar los arts. 134 y 136.

**Qué existe hoy**
| Pieza | Estado |
|---|---|
| Naturaleza `vacaciones_gozadas` | Bien: afecta IGSS, ISR, indemnización, aguinaldo, Bono 14 y embargos; cancela la provisión. No entra en la base de vacaciones |
| Contabilidad (`cargo-a-provisiones.ts`, `planilla-lineas.ts`) | Bien: carga la provisión hasta el saldo previo y el exceso va al gasto. No hay que tocarla |
| Finiquito (`anios-de-servicio.ts`) y saldo inicial | Ya restan `goces`, con saldo inicial solo los posteriores al corte. Pero los días salen de `cantidad` de la línea, y el concepto es `monto_fijo`, que no la admite: siempre 0 |
| Novedad de goce | No existe; tampoco el motivo de ausencia, la división del sueldo, la pantalla ni la constancia |
| **Error no anotado** (`finiquito/promedios.ts`, línea 10) | Lo extraordinario es `baseVacaciones − baseOrdinaria`. El goce está solo en la segunda y sale **negativo**: también baja a sueldo fijo. Sueldo de Q4,200 con goce de Q2,380 en 3 meses: Q140.00 pasa a Q113.56 al día (cuenta a mano) |

**Ajustes necesarios**
1. **Dos cantidades, no una.** Días **hábiles** (restan del derecho de 15) y días **pagados** (hábiles más descansos). 15 hábiles desde un lunes son 17 pagados; guardar solo 17 quitaría 2 días de derecho. El asueto dentro del goce se paga como asueto y no gasta día.
2. **Fechas propias (desde y hasta).** Se paga por anticipado (CT 134), así que la fecha del recibo no sirve para la ventana ni para el corte del saldo inicial.
3. **Finiquito:** `Σ × D ÷ (D − S − G)`, con G = días pagados de goce dentro de la ventana, sin contar dos veces un día suspendido. Con Q896 por semana: 9,856 × 91 ÷ 77 = 11,648 ÷ 90 = **Q129.42**, no Q109.51. Corregir lo extraordinario: `baseVacaciones − (baseOrdinaria − gozadas)`.
4. **Provisión:** no cambiar `afectaVacaciones`, pero calcularla sobre base de vacaciones **más** lo gozado. El derecho sigue corriendo en el goce (el finiquito cuenta días calendario) y hoy esos días no provisionan. Es criterio contable mío (devengo, NIIF para las Pymes, sección 28).
5. **«Sin cambiar el total» solo vale sin horas extra ni comisiones.** El art. 134 promedia lo ordinario y lo extraordinario. Con Q150 mensuales de extras, el día sube Q5.00: Q85.00 más en 17 días.
6. **Ventana del goce:** 3 meses en empresa agrícola o ganadera, 12 en las demás, contados hacia atrás desde que se **adquirió el derecho** (aniversario), no desde que sale.

**Reglas del pago**
| Tema | Regla | Base |
|---|---|---|
| IGSS, IRTRA, INTECAP | Sí: 4.83 % y 10.67 + 1 + 1 %. Solo se excluye la compensación al terminar | Ley: Acuerdo 1421, art. 4 |
| ISR | Gravado como salario; entra en la proyección anual. A sueldo fijo no cambia la retención | Ley: Decreto 10-2012, renta del trabajo |
| Aguinaldo y Bono 14 | El pago entra en la base y sus días cuentan: no se corrige nada más | Criterio C6 ya acordado |
| Bonificación incentivo | Q250 ÷ 30 por día pagado, en línea aparte, con el tope del mes; no entra en el diario | Práctica: D22-2 y D22-3 |
| Jornal y tarea | (Σ ventana ÷ meses ÷ 30) × días pagados. El promedio ya incluye séptimos: en semana completa de goce **no** se genera otro | CT 134 y 126 |
| Semana mixta | Descanso como salario: séptimo (días de goce acreditados y su pago en la base) o día de sueldo. No es G | Mi opinión |
| Libro de salarios | La columna «Vacaciones» ya suma la naturaleza. Días pagados sí incluye el goce; días trabajados y prueba del mínimo, no | CT 102 |
| Constancia | Imprimirla para firma: sin ella se presume que no se dieron | CT 137 |

**Cuentas completas** (actividad agrícola, afiliados, sin ISR ni otros descuentos, provisión según el ajuste 4)
| | A. Sueldo Q4,200, semana con 3 días trabajados y goce de jueves a sábado | B. Jornal Q128, Q896/semana, 15 hábiles | C. Tarea, Σ de 3 meses Q11,700 con séptimos, 15 hábiles |
|---|---|---|---|
| Diario | 4,200 ÷ 30 = 140.00 | 896 × 13 ÷ 90 = 129.42 | 11,700 ÷ 90 = 130.00 |
| Salario / vacaciones | 4 días 560.00 / 3 días 420.00 (total 980.00, igual) | 0 / 17 días 2,200.18 | 0 / 17 días 2,210.00 |
| Bonificación | 58.33 | 141.67 | 141.67 |
| IGSS laboral | −47.33 | −106.27 | −106.74 |
| **Neto** | **991.00** | **2,235.58** | **2,244.93** |
| Debe: provisión de vacaciones / exceso al costo | 420.00 / 0 | 1,946.67 / 253.51 | 1,955.36 / 254.64 |
| Debe: salario y bonificación | 618.33 | 141.67 | 141.67 |
| Debe: aportes patronales (12.67 %) | 124.17 | 278.76 | 280.01 |
| Debe: provisiones nuevas (aguinaldo, Bono 14, vacaciones) | 81.67 + 81.67 + 40.83 | 183.35 + 183.35 + 91.67 | 184.17 + 184.17 + 92.08 |
| Haber: sueldos / cuotas / provisiones | 991.00 / 171.50 / 204.17 | 2,235.58 / 385.03 / 458.37 | 2,244.93 / 386.75 / 460.42 |
| **Debe = Haber** | **1,366.67** | **3,078.98** | **3,092.10** |

El exceso es normal: se provisionan 15 días al año y se pagan 17 (A completo: 2,380 contra 2,100, exceso Q280). Tras B, el finiquito resta los 15 días y no vuelve a pagar Q1,941.33.

**Para `arquitecto-de-datos`:** goce con relación, desde, hasta, días hábiles, días pagados, diario usado y su ventana, ligado a la línea; `planilla.prestaciones_para_finiquito` debe devolver fechas y ambos días. Cerrar la novedad de monto en «Vacaciones gozadas». Anular el recibo devuelve los días.

**Preguntas para el representante**
1. ¿Cómo se paga por anticipado? a) planilla propia de tipo `vacaciones` (ya reservado); b) en la semanal previa. Recomiendo **a**; la semanal salta esos días. Al IGSS se declararía en el mes de los días gozados (por confirmar).
2. ¿Diario menor que el jornal vigente tras un aumento? Recomiendo pagar el promedio y avisar; a sueldo fijo, el mayor de los dos.
3. ¿Goce partido, o con menos de 150 días trabajados (CT 131)? Recomiendo permitirlo con aviso: el art. 136 admite dos partes solo en labores especiales.
4. ¿Vacaciones pagadas sin descansar? Recomiendo no ofrecerlo: el art. 133 no permite compensarlas con la relación vigente.

**Fuentes:** [resumen CT 130 a 137](https://livinginguatemala.com/es/tramites/constancia-vacaciones-formato/) · [Acuerdo 1421, art. 4](https://gt.vlex.com/vid/acuerdo-no-1421-reglamento-743853353) · `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/diseno-planilla.md` (§3.2, §9.3, D22-2, D22-3, §26.6) · mismo repositorio, `docs/modulos/planes-2026-12-26/restos/ENERO-2027.md`. ISR, CT 102 y 126 y NIIF: sin cotejar en esta revisión.

## Práctica en la finca (agrónomo)

**DICTAMEN: goce de vacaciones en finca. Veredicto: correcto con ajustes** (la regla de ENERO-3 sirve; falta la captura)
No pude abrir el texto oficial del Código de Trabajo (CT). Los artículos van de memoria y por fuentes secundarias: que los confirme el abogado. **[N]** norma, **[P]** práctica que conozco (sin estadística), **[O]** opinión.

**Lo que ya existe en el código**
| Pieza | Estado |
|---|---|
| Historial del finiquito (`lector-de-historial-de-finiquito.drizzle.ts`, `anios-de-servicio.ts`) | Ya resta goces, del saldo más antiguo primero. Lee la cantidad de la línea y la fecha de **fin del recibo**, no la del goce |
| `VAC_GOZADAS` (`conceptos-de-ley.ts`) | Es `monto_fijo` y no admite cantidad: siempre resta 0 días. Cancela provisión |
| Novedades (`datos-de-novedad.ts`) | No hay motivo «vacaciones». `permiso_con_goce` paga el jornal, pero no resta del derecho; a destajo puro solo avisa que no hay tarifa |
| Saldo inicial | Sí trae días pendientes y promedio diario |
| Faltas de la cuadrilla (`edicion-de-faltas.ts`) | Solo «Faltó» o «Pidió permiso» |

**Cómo se dan de verdad**
1. **Quién decide:** el dueño o encargado fija la fecha, casi siempre hablada con el trabajador [P]. El patrono señala la época, dentro de los 60 días de cumplido el año [N, art. 132]; en finca se corre por la cosecha [P].
2. **Época:** cuando afloja el trabajo: en tabaco, después de corte y curado; en milpa, entre siembra y tapisca; además Semana Santa, feria y fin de año. Vaqueros, regadores y guardianes van por turnos, con relevo [P].
3. **Corridas o partidas:** 15 días hábiles [N, art. 130], sin interrupción y en dos partes como máximo si la labor lo exige [N, art. 136]. En la práctica se dan por semana o a puchitos de 1 a 3 días [P]. Debe dejar anotar varias partes y **avisar** desde la tercera, sin bloquear [O].
4. **Cómo se apuntan:** cuaderno, o nada. Sin constancia firmada se presume que no se dieron [N, art. 137]; hace falta papel con firma o **huella**.
5. **Jornaleros fijos y por tarea:** tienen el mismo derecho. En un estudio sin fecha visible, solo 3 % de los jornaleros dijo gozarlas ([CGAS](https://www.cgas.ch/SPIP/IMG/pdf/situacion_laboral_de_trabajadores_agricolas_en_guatemala.pdf)). Muchas fincas las «pagan» y la gente sigue trabajando [P].
6. **Temporales:** casi nunca gozan; se les paga lo proporcional al terminar [P; ya resuelto, P-31]. No pedirles nada, salvo si encadenan temporadas y cumplen año.
7. **Si trabajan durante ellas:** pasa seguido (ordeño, riego, cosecha) [P]. No se cambian por dinero, salvo al terminar [N, art. 133]. El día trabajado se paga como trabajado y **no** cuenta como gozado. «Pagadas y trabajadas» no debe restar días: avisar.

**Qué anotar en menos de un minuto:** trabajador (o varios), **primer día** y **días hábiles** (propone el saldo, hasta 15). El sistema calcula último día, regreso, saldo y pago, saltando descanso y asuetos. Botón «Imprimir constancia». Entrada desde la ficha y desde Novedades; en Faltas, un tercer motivo «Vacaciones».

**Ajustes al diseño**
- Guardar **fechas reales**, no solo la cantidad: una semana puede cruzar aniversario, corte o ventana. Días hábiles para restar del derecho; días calendario con descansos para sacar de la ventana (G). No mezclarlos: 15 hábiles de lunes a sábado son unos 17 o 18 calendario.
- **Pago:** jornal y tarea, por promedio de 3 meses (agrícola) y antes de salir [N, art. 134], no con el jornal del día; así cobra también el de tarea. Sueldo fijo: se parte entre ordinario y vacaciones, sin pagar doble.
- `vacaciones_compensadas` entra hoy en la misma lista de goces: debe restar del derecho, pero **no** entrar en G.
- Bloquear día trabajado y vacaciones en la misma fecha; ofrecer «trabajó ese día: devolverlo al saldo». Permitir adelantar días antes del año, con aviso.
- **Goces viejos sin fecha:** captura única de «días ya gozados», con motivo, para no ajustar a mano cada finiquito.

**Preguntas (con mi recomendación)**
1. Abogado y contador: ¿el pago de 15 hábiles incluye los séptimos que caen dentro? Hoy el diario es mes ÷ 30 × 15. **Recomiendo** que lo definan antes de programar: con ÷ 30 y solo 15 días, el jornalero cobra menos que trabajando.
2. Representante: ¿pagar todo antes de salir o semana a semana? **Recomiendo** antes de salir por omisión, con opción semanal y aviso.
3. Representante: ¿avisar a quien cumple año y no ha gozado? **Sí**, lista simple a los 60 días, sin bloquear la planilla.

**Primera entrega mínima [O]:** captura por fecha y días, resta del derecho, salida de la ventana, pago y constancia. Después: turnos, calendario y avisos de época.
Otra fuente (secundaria): [Finiquito Justo](https://finiquitojusto.com/derechos-laborales/guia-vacaciones-laborales-guatemala/): 15 hábiles, asuetos no se descuentan, pago antes de salir, lo trabajado no cuenta como gozado.
