# CT-ORI-l (2026-12-31): diseño corto y validación del contador

Lo que manda, cuando no coinciden, es la validación del contador.

## Diseño corto

Leí el diseño y el código; no corrí pruebas ni consulté la base. Los montos están calculados a mano. Falta que `contador-guatemala` lo valide, como pide la fila.

Rutas relativas a `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`. «Ajustes» es `ajustes_de_ejercicios_anteriores`. «Día contable» es `primerDiaAbierto(fecha del evento)`.

### Qué pasa hoy
- `RegistrarCostoManual` y `AnularCosto` publican `fecha: hoy`. La fecha del costo (`activos_fijos.costos.fecha`, `date not null`) no viaja en el evento.
- `mejora_capitalizada` sí usa la fecha de la mejora, que también es la de sus costos manuales.
- Activo del balance: `lineasDelActivo` arma Debe activo / Haber contrapartida, y al anular lo mismo al revés, con los enlaces de hoy. No mira el ejercicio.
- Bien de control: `InversorDeSalida` y `vuelta-de-costo-manual.ts` ya lo resuelven (CT-ORI-g).

### 1. Evento
| Evento | Cambio | Versión |
|---|---|---|
| `activos-fijos.activo_capitalizado` | `costos[].fechaDelCosto: string` | 2 → 3 |
| `activos-fijos.mejora_capitalizada` | Lo mismo (comparte `CostoDeEvento`) | 2 → 3 |
| `activos-fijos.costo_anulado` | `fechaDelCosto: string` en la raíz | 2 → 3 |

- El dato sale de `costo.instantanea().fecha`. Se llena en `costoDeEvento` y `eventoDeCostoAnulado`, por donde pasan todos los que emiten.
- Va también en los costos de compra, pero Contabilidad solo lo usa si hay `contrapartida`.
- `costoReclasificado` ya conserva la fecha, así que tras pasar de obra sigue siendo la del costo raíz.
- `fecha` y `periodo` no cambian: siguen siendo el día en que se registra o se anula.
- `exigirVersionDeCostos` acepta hasta la 3. Los `version < 2` no se tocan.
- **Por qué versión 3 y no un campo opcional en la 2:** la regla nueva debe aplicarse solo a eventos nuevos. Si una anulación v2 pendiente usara la regla nueva y su registro v2 la vieja, saldría una utilidad falsa.

### 2. Regla
La contrapartida se cambia por ajustes, en el mismo lado y por el mismo monto, si se cumple todo:
1. El evento es versión 3, el costo trae `contrapartida` y no es `esReclasificacion`.
2. El año del costo es menor que el año del día contable.
3. La cuenta de la contrapartida es de resultados. Se mira el tipo de la cuenta enlazada, no la procedencia: una donación a `ingresos_diferidos` o una planilla a `mano_de_obra_por_asignar` de balance no cambian.

**Año del costo**
- Al registrar: `fechaDelCosto`.
- Al anular: se busca el evento raíz con `salida` y `clasificacionId` (`pendientes.conDato` + `registraLaSalida`).
  - Raíz v3: su `fechaDelCosto`.
  - Raíz v2: el año de su `fecha`, porque abonó los sueldos de ese año y hay que deshacer eso.
  - Sin raíz: la `fechaDelCosto` de la anulación.
- No depende de que la partida original exista ni del orden de reproceso. Por eso sirve igual para lo anterior al inicio y para volver a contabilizar un mes.

### Líneas: costo de Q1,000.00 con `planilla_de_obra` en Sueldos
«Activo» es la cuenta de la clase, o `construcciones_en_curso` si es obra.

| Caso | Partida |
|---|---|
| Costo de 2026, registrado en 2026 | Debe Activo / Haber Sueldos (igual) |
| Anulado en 2026 | Debe Sueldos / Haber Activo (igual) |
| **Anulado en 2027** | **Debe Ajustes / Haber Activo** |
| **Costo de 2026, registrado en 2027** | **Debe Activo / Haber Ajustes** |
| El anterior, anulado en 2027 o después | Debe Ajustes / Haber Activo |
| Costo de 2027, registrado en 2027 | Debe Activo / Haber Sueldos (igual) |
| Pasado a otra obra en 2027 | Debe Sueldos / Haber obra A; Debe obra B / Haber Sueldos (igual) |
| El anterior, anulado después en 2027 | Debe Ajustes / Haber obra B |
| Anterior al inicio contable y a este año, anulado después | Debe Ajustes / Haber Activo (no la transitoria: la apertura trajo el activo) |
| Contrapartida de balance, en cualquier año | Igual que hoy |

**Bien de control** (último punto de la respuesta 3): anularlo no cambia. Al registrar en 2027 un costo de 2026 con el concepto en una cuenta **de balance** y la contrapartida de resultados: Debe concepto / Haber Ajustes. Hoy abona Sueldos y, tras la anulación (Debe Ajustes / Haber concepto), deja +1,000.00 falsos en 2027. Si el concepto es de resultados no se toca: gasto contra sueldos ya suma cero.

### 3. Eventos ya emitidos
- **v1:** contra la puente, al registrar y al anular.
- **v2:** se procesa y reprocesa exactamente como hoy. No se reescribe ningún evento ni partida.
- **Anulación v3 de un registro v2:** regla nueva, con el año de la `fecha` del registro.
- **Límites aceptados**, porque no hay clientes todavía:
  - Anulado en 2027 con v2 y registrado otra vez con v3: el contador pasa Q1,000.00 entre Sueldos y Ajustes.
  - Mejora v2 cuya partida pasó al año siguiente por mes cerrado y luego se anula: lo mismo.

### 4. Meses y ejercicios cerrados
- No se reabre ni se toca nada cerrado: la partida cae en el primer día abierto, y **el año de ese día** decide.
- Mejora del 15/12/2026 con diciembre cerrado: partida del 01/01/2027, Haber Ajustes.
- Con diciembre abierto: partida de 2026, Haber Sueldos.
- Volver a contabilizar 2026 conserva Sueldos; volver a contabilizar 2027 repite Ajustes.
- Sin enlace de ajustes, el hecho queda `con_error` / `falta_enlace` y se reprocesa, como cualquier otro.

### 5. Migraciones y lo demás
**Ninguna migración.** La columna `fecha` ya existe y los datos del evento no tienen columnas propias. Sin tablas, índices, RLS, permisos, claves, Excel, auditoría ni pantallas nuevas.

### 6. Dónde se programa
| Archivo | Cambio |
|---|---|
| `core/contratos/activos-fijos-puente.contratos.ts`, `core/contratos/activos-fijos.contratos.ts` | `fechaDelCosto` |
| `activos-fijos/dominio/eventos.ts` | Versión 3 en los tres |
| `activos-fijos/aplicacion/casos-uso/costos/eventos-de-costos.ts` | Llenar el dato |
| `contabilidad/dominio/hechos/plan-de-hecho.ts` | Marca opcional en `LineaPlanificada`: fecha del costo y, al anular, `salida` y `clave` de la raíz |
| `contabilidad/dominio/hechos/reglas/activos-fijos-lineas-del-activo.ts` | Marcar la contrapartida; agrupar por procedencia **y año**; aceptar v3 |
| `contabilidad/dominio/hechos/reglas/activos-fijos-costos.ts`, `activos-fijos-mejoras.ts`, `activos-fijos-costos-manuales.ts` | Pasar la marca solo en v3 y sin `esReclasificacion` |
| `contabilidad/aplicacion/casos-uso/hechos/costo-manual-de-otro-anio.ts` (nuevo) | Aplica la regla; reutiliza `esDeResultados` de `vuelta-de-costo-manual.ts`, que hay que exportar |
| `contabilidad/aplicacion/casos-uso/hechos/generador-de-hecho.ts` | Llamarlo en la rama final de `completar` y, en un bien de control, después de `ResolutorDeSalidas` (ya con el concepto completado) |

La línea de ajustes guarda su propio rol, sin llave. `inversor-de-salida.ts` y `lineas-al-reves.ts` no cambian.

**Commits:**
1. Activos fijos emite v3 y Contabilidad la acepta, sin cambiar partidas.
2. Regla al registrar y al anular un activo del balance, **juntas**: por separado dan utilidad falsa.
3. Bien de control con concepto de balance.
4. Pruebas de API y documentos: las filas CT-ORI-l de `diseno-contabilidad.md` y `diseno-cultivos.md`, «Costos manuales», `PLAN.md` y `DONDE-QUEDAMOS.md`.

### 7. Pruebas
Q1,000.00 salvo que se diga otra cosa. «Res.» es la utilidad de 2027; «Aj.», el saldo de Ajustes (Debe menos Haber).

| # | Caso | Esperado |
|---|---|---|
| 1 | Costo del 10/11/2026 anulado el 25/03/2027, con `planilla_de_obra`, `donacion_recibida` sin enlace propio y `otra` en resultados | Debe Ajustes / Haber Activo. Res. 0; Aj. 1,000; Activo 0 |
| 2 | Registrado y anulado en 2026 | Las cuentas de siempre, todas en 0 |
| 3 | 1 y registrado otra vez el 28/03/2027 con fecha 10/11/2026 | Debe Activo / Haber Ajustes. Res. 0; Aj. 0; Activo 1,000 |
| 4 | 1 y registrado otra vez con fecha 28/03/2027 | Debe Activo / Haber Sueldos. Res. +1,000; Aj. 1,000 (capitaliza sueldos de 2027) |
| 5 | 3 y anulado en 2027; aparte, anulado en 2028 | Debe Ajustes / Haber Activo. Aj. 1,000; resultados de ese año en 0 |
| 6 | Costo de 2026 de la obra A a la B en 2027 | Res. 0; Aj. 0; A 0; B 1,000 |
| 7 | 6 y anulado en 2027; aparte, pasando antes por una obra C | Debe Ajustes / Haber la última obra. Res. 0; Aj. 1,000; todas las obras en 0 |
| 8 | Mejora del 15/12/2026: compra 5,000, planilla 1,000, sin factura 400 y donación 600 | Debe Activo 7,000 / Haber Puente 5,000, Sueldos 1,000, Deuda 400, Otros ingresos 600 |
| 9 | 8 anulada en enero de 2027, sin depreciación cerrada que la use | Cuatro partidas: Debe Puente 5,000, Ajustes 1,000, Deuda 400 y Ajustes 600 / Haber Activo 7,000. Res. 0; Aj. 1,600 |
| 10 | Mejora del 15/12/2026 por 1,000 de planilla, con diciembre cerrado; y con diciembre abierto | Cerrado: 01/01/2027, Haber Ajustes. Abierto: 2026, Haber Sueldos |
| 11 | Inicio 01/01/2026, registro del 10/11/2025 `anterior_al_inicio`, anulado en 2026 | Debe Ajustes / Haber Activo; la transitoria en 0 |
| 12 | Inicio 01/03/2026, costo y registro del 10/02/2026, anulado en marzo de 2026 | Debe Sueldos / Haber Activo |
| 13 | De balance (`compra_sin_factura`, donación a ingresos diferidos, planilla a `mano_de_obra_por_asignar`): anulado en 2027 y registrado otra vez | Las mismas cuentas; Aj. 0 |
| 14 | v1, registro y anulación en otro año | Contra la puente, sin cambio |
| 15 | Registro y anulación v2 en otro año | Debe Sueldos / Haber Activo, como hoy |
| 16 | Costo de 2026 registrado en 2027 con v2 y anulado en 2027 con v3 | Debe Sueldos / Haber Activo. Res. 0; Aj. 0 |
| 17 | Registro v2 de 2026 anulado en 2027 con v3 | Debe Ajustes / Haber Activo |
| 18 | Sin enlace de ajustes; se enlaza y se reprocesa | `con_error` / `falta_enlace`; luego como 1 |
| 19 | Después de 1, volver a contabilizar el mes de 2026 y el de 2027 | Las mismas partidas |
| 20 | Bien de control, concepto de balance: 2026, anulado en 2027 y registrado otra vez con fecha de 2026 | Debe concepto / Haber Ajustes. Res. 0; Aj. 0; concepto 1,000 |
| 21 | Bien de control, concepto de resultados, igual que 20 | Debe gasto / Haber Sueldos, sin cambio. Res. 0 |

- **Activos fijos:** los tres eventos salen con versión 3 y la fecha del costo, no la de hoy; tras reclasificar, la del costo raíz.
- **API, sin mover el reloj:** costo manual con fecha del año pasado, registrado y anulado hoy. Revisar las dos partidas y que Sueldos no se mueva.
- Las pruebas de CT-ORI-g deben seguir pasando sin editar cifras.

### 8. Para validar con `contador-guatemala`
Ninguna frena la programación; recomiendo la primera opción en todas.
1. **Costo de 2026 registrado en enero de 2027 con diciembre todavía abierto.** (a) Partida de 2027 contra Ajustes, que es lo decidido. (b) Fecharla en diciembre de 2026: cambiaría la regla de que la partida lleva el día en que se registra.
2. **Bien de control anterior al inicio.** La respuesta 2 usa el año del evento, no el del costo. (a) Dejarlo así. (b) Usar también `fechaDelCosto`, para igualarlo con el activo.
3. **Procedencia cuyo enlace cambió entre el registro y la anulación.** El activo del balance usa el enlace de hoy, no la cuenta original. (a) Dejarlo fuera: ya es así y la fila no lo pide. (b) Un paso aparte que lea la partida original, como en el bien de control.

## Validación del contador

## Veredicto: **correcto con ajustes**

La regla central es correcta y cierra en todos los casos que rehíce. Con contrapartida de resultados, un costo de un año anterior va a Ajustes, tanto al registrarlo como al anularlo.

Antes de programar hay que incorporar **A-1 a A-4**. A-2 y A-3 cambian algo ya decidido o fijado, así que necesitan el visto bueno de `representante-del-usuario`. Nada obliga a rehacer el diseño.

Leí el diseño y el código; no corrí pruebas. Cifras calculadas a mano.

### 1. Partidas rehechas
Costo de Q1,000.00, `planilla_de_obra` en Sueldos. «Aj.» es Debe menos Haber.

| Caso | Partidas | Res. 2027 | Aj. | Activo | Dictamen |
|---|---|---|---|---|---|
| 1. De 2026, anulado en 2027 | 2026: D Activo / H Sueldos. 2027: D Ajustes / H Activo | 0 | 1,000 | 0 | Correcto |
| 2. Registrado y anulado en 2026 | La partida y su inversa | 0 | 0 | 0 | Correcto |
| 3. El 1, registrado otra vez con fecha de 2026 | + D Activo / H Ajustes | 0 | 0 | 1,000 | Correcto |
| 4. El 1, registrado otra vez con fecha de 2027 | + D Activo / H Sueldos | +1,000 | 1,000 | 1,000 | Correcto: capitaliza sueldos ya cargados en 2027 |
| 5. El 3, anulado en 2027 o en 2028 | + D Ajustes / H Activo | 0 | 1,000 | 0 | Correcto |
| 6. De la obra A a la B en 2027 | D Sueldos / H A; D B / H Sueldos | 0 | 0 | B 1,000 | Correcto |
| 7. El 6, anulado después (también pasando por C) | + D Ajustes / H última obra | 0 | 1,000 | 0 | Correcto |
| 8. Mejora de 2026 | D Activo 7,000 / H Puente 5,000, Sueldos 1,000, Deuda 400, Otros ingresos 600 | – | – | 7,000 | Cuadra |
| 9. La 8, anulada en 2027 | D Puente 5,000, Ajustes 1,000, Deuda 400, Ajustes 600 / H Activo 7,000 | 0 | 1,600 | 0 | Cuadra |
| 10. Mejora del 15/12/2026, con diciembre cerrado o abierto | 01/01/2027, H Ajustes; o 2026, H Sueldos | 0 | −1,000; o 0 | 1,000 | Correcto |
| 11. De 2025, anterior al inicio, anulado en 2026 | D Ajustes / H Activo | 0 (2026) | 1,000 | 0 | Correcto: la apertura trajo el activo |
| 12. Del 10/02/2026, inicio 01/03/2026 | D Sueldos / H Activo | – | 0 | 0 | Correcto: mismo ejercicio |
| 13. Contrapartida de balance | Las mismas cuentas | 0 | 0 | – | Correcto |
| 14. Versión 1 | Contra la puente | 0 | 0 | – | Correcto |
| 15. Registro y anulación v2 | D Sueldos / H Activo | −1,000 | 0 | 0 | Error conocido que se acepta. **Anótelo como límite, no como resultado correcto** |
| 16. De 2026, registrado en 2027 con v2 y anulado con v3 | H Sueldos; luego D Sueldos | 0 | 0 | 0 | Correcto |
| 17. Registro v2 de 2026, anulado con v3 | D Ajustes / H Activo | 0 | 1,000 | 0 | Correcto |
| 18 y 19. Sin enlace, y volver a contabilizar | Como el 1 | 0 | 1,000 | 0 | Correcto |
| 20. Bien de control, concepto de balance | D concepto / H Ajustes, tras D Ajustes / H concepto | 0 | 0 | Concepto 1,000 | Correcto. Hoy deja +1,000 falsos |
| 21. Bien de control, concepto de resultados | D gasto / H Sueldos | 0 neto | 0 | – | **Ajustar: A-3** |

**Comprobado en el código**
- El rol de Ajustes solo admite el rubro `resultados_acumulados`. Es patrimonio y no pasa por el resultado del año.
- `registraLaSalida` excluye las reclasificaciones. La raíz se halla bien aunque el costo vaya de A a B y vuelva a A.

### 2. Ajustes obligatorios

#### A-1. Corregir los límites de la sección 3: no son «lo mismo», van en sentido contrario

| Caso | Queda mal | Partida del contador |
|---|---|---|
| Anulado en 2027 con v2 y registrado otra vez con v3 y fecha de 2026 | Res. −1,000; Aj. −1,000 | **D Ajustes 1,000 / H Sueldos 1,000** |
| Mejora v2 de diciembre cuya partida cayó en 2027, anulada con v3 | Res. +1,000; Aj. +1,000 | **D Sueldos 1,000 / H Ajustes 1,000** |

Agregue un tercer límite. La planilla es de diciembre de 2026, pero su propia partida cayó en 2027 porque el mes estaba cerrado. El costo de 2026 abona Ajustes y el gasto quedó en 2027: Res. −1,000 y Aj. −1,000. Se corrige con D Ajustes / H Sueldos.

La regla supone que el gasto o el ingreso se contabilizó en el año de la fecha del costo. Escríbalo así en el diseño.

#### A-2. Falta el aviso al contador, y lleva migración
Estas partidas no son reversas. Por eso `reversasEnCuentas` no las cuenta en el cierre. `reversasEnAjustes` tampoco las muestra al reabrir 2026 cuando su hecho es de 2027. El contador no se enteraría de que quizá debe rectificar el ISR, y al corregir 2026 podría contarlo dos veces.

- Use un aviso propio cada vez que la regla cambie una línea a Ajustes, por ejemplo `costo_de_activo_de_ejercicio_anterior`. Notas, soportes y reclasificaciones ya tienen el suyo.
- El `check` `hechos_aviso_valido` solo admite cuatro códigos. **«Ninguna migración» deja de ser cierto**: hace falta una en Contabilidad, que describe `arquitecto-de-datos`.
- Texto: «{n} costos de activos de un año anterior se registraron o anularon este mes contra «Ajustes de ejercicios anteriores». Revise con su contador si debe rectificar el ISR de ese año. Esta partida no corrige la declaración.»
- El aviso al reabrir el año puede ir en otro paso, pero anótelo como pendiente.

#### A-3. Bien de control con las dos cuentas de resultados: D Ajustes / H Ajustes al registrar
Que la utilidad sume cero no basta, porque los renglones de 2027 quedan inflados:
- **Donación de 2026 registrada en 2027:** D gasto 1,000 / H Otros ingresos 1,000. Crea Q1,000.00 de ingreso bruto de 2027 que no es de ese año, y eso pesa en un régimen que tributa sobre ingresos.
- **Concepto no deducible contra Sueldos deducibles:** la renta imponible de 2027 sube Q1,000.00 sin razón.

La anulación ya usa Ajustes en los dos lados (punto 1 de la respuesta del 2026-12-23); el registro v3 debe ser su espejo.
- **Caso 21 corregido:** D Ajustes / H Ajustes; Res. 0, gasto 0, Sueldos 0, Aj. 0.
- **Queda fuera, como límite escrito:** concepto de resultados con contrapartida de balance (D gasto / H deuda). Cambiar solo el registro rompería su pareja con la anulación, que abona otros ingresos.

#### A-4. Pruebas que faltan

| # | Caso | Esperado |
|---|---|---|
| 22 | Un alta con costos manuales de 2026 por 1,000 y de 2027 por 500, misma procedencia | D Activo 1,500 / H Ajustes 1,000, H Sueldos 500 |
| 23 | Costo de 2026 que pasa de A a B y vuelve a A en 2027, luego anulado; raíz v3 y raíz v2 | D Ajustes / H obra A; Res. 0; Aj. 1,000 |
| 24 | Bien de control, donación de 2026 registrada en 2027 | D Ajustes / H Ajustes; ingresos de 2027 en 0 |
| 25 | Bien de control anterior al inicio, según la pregunta 2 | D Ajustes / H transitoria |
| 26 | Aviso presente en los casos 1, 3, 9, 10 (cerrado) y 20; ausente en 2, 4 (el registro nuevo), 6 y 13 | – |
| 27 | Registro de 2026 `con_error` con ese año ya cerrado, anulado en 2027; se enlaza y se reprocesan los dos | H Ajustes y D Ajustes: todo en 0 |

### 3. Respuestas a la sección 8

**1. Costo de 2026 registrado en enero con diciembre abierto: (a), con una advertencia.**
- No falsea 2027, pero **no deja bien a 2026**: su utilidad y su activo quedan Q1,000.00 cortos. Lo mismo pasa al anular en enero.
- Si los estados de 2026 aún no se autorizan, lo correcto es corregir 2026, no usar Ajustes.
- Mientras no exista (b), el contador lo logra con dos partidas manuales:
  - 31/12/2026: D Construcciones en curso 1,000 / H Sueldos 1,000.
  - 01/01/2027: D Ajustes 1,000 / H Construcciones en curso 1,000.
  - Con la del sistema queda: utilidad de 2026 +1,000, Ajustes 0 y activo 1,000. A diciembre, el mayor diferirá Q1,000.00 del auxiliar y hay que explicarlo.
- Ponga esto en la ayuda. Deje (b) anotada como mejora.

**2. Bien de control anterior al inicio: (b), solo con raíz v3.**
- Ejemplo: inicio 01/03/2026, costo del 10/11/2025, registrado el 10/02/2026 y anulado en marzo.
- Con (a), D Sueldos / H transitoria carga a 2026 un gasto de 2025. Con (b), D Ajustes / H transitoria.
- El activo del balance ya usa la fecha del costo; dos criterios para el mismo hecho no se justifican.
- Cambia `costoManualAnterior` en `vuelta-de-costo-manual.ts` y el punto 2 de la respuesta del 2026-12-23, que usaba la fecha del evento porque no había otra.

**3. Enlace que cambió: (a) en este paso, con (b) como fila nueva.**
- El error existe. Si `planilla_de_obra` pasa de Sueldos a `mano_de_obra_por_asignar`, anular en 2027 da D Mano de obra por asignar / H Activo. Queda un saldo falso de Q1,000.00 y faltan en Ajustes.
- También falla al anular en el mismo año.
- CT-ORI-m ya fijó que lo contabilizado se corrige por la partida original. Recomiendo hacerlo antes del primer cliente con Activos fijos y Contabilidad.

### 4. NIIF para las PYMES
- **Norma (10.21 y 10.22):** los errores **significativos** de años anteriores se corrigen de forma retroactiva, reexpresando comparativos o saldos iniciales. Llevarlos a Ajustes, en patrimonio, es coherente con eso. El sistema **no reexpresa** los comparativos ni redacta la nota; lo hace el contador.
- **Materialidad:** un error no significativo puede ir al resultado del año. Usar siempre Ajustes es una política prudente, no una exigencia de la norma.
- **Error hallado antes de autorizar los estados:** se ajusta el año que se informa (Sección 32, hechos que implican ajuste).
- **Tercera edición:** rige desde el 1 de enero de 2027. No pude cotejar si conserva la numeración, así que **no cite párrafos en pantalla**.

### 5. Efecto en el ISR
Ejemplo con 25 % sobre utilidades, por Q1,000.00. La partida nunca corrige la declaración.

| Hecho | Año anterior (2026) | 2027 |
|---|---|---|
| Planilla de 2026 anulada en 2027 | Faltó gasto: posible pago de más de Q250 | No se deduce: no es del período |
| Planilla de 2026 registrada en 2027 | Se dedujo lo que era activo: posible pago de menos de Q250, con intereses y mora | El abono a Ajustes no es ingreso de 2027. El costo entra a la base depreciable |
| Donación de 2026 anulada o registrada en 2027 | Ingreso de más o de menos en 2026 | Ninguno. Cómo tributa la donación lo decide el contador |
| Anulado y registrado otra vez con fecha de 2026 | Ninguno | Ninguno |
| Anulado y registrado otra vez con fecha de 2027 | Faltó gasto de 1,000 | Gasto menor en 1,000 |

- Si se rectifica, el impuesto también va a Ajustes: D ISR por recuperar 250 / H Ajustes 250, o D Ajustes 250 / H ISR por pagar 250. Es partida manual.
- En un régimen sobre ingresos, mover sueldos no cambia el impuesto; mover una donación sí puede cambiarlo.

**Ley**
- **LAT, Decreto 10-2012:**
  - art. 23, literal **e**: no se deduce lo que no corresponde al período. El dictamen anterior citaba el literal f, que trata de sueldos sin planilla del IGSS; **corrija esa referencia**.
  - art. 23, literal m: las mejoras permanentes no son gasto.
  - art. 26: costo base de la depreciación.
- **Código Tributario:**
  - art. 106: se puede rectificar antes de ser notificado de la audiencia. Si hay pago, rebaja 50 % de intereses y 85 % de mora pagando junto con la rectificación. La rectificación da inicio al cómputo de la prescripción.
  - art. 47: cuatro años, también para pedir lo pagado de más.

### 6. Preguntas para `representante-del-usuario`
1. ¿Aprueba el aviso de A-2 en este paso, con su migración? **Recomiendo sí.** La alternativa es una fila obligatoria antes del primer cliente.
2. ¿Aprueba A-3 (Ajustes en los dos lados al registrar)? **Recomiendo sí.**
3. ¿Aprueba cambiar el punto 2 de su respuesta del 2026-12-23 a la fecha del costo, solo con v3? **Recomiendo sí.**
4. ¿La pregunta 3 (enlace cambiado) entra como paso obligatorio antes del primer cliente con los dos módulos? **Recomiendo sí.**

### 7. Fuentes y lo que no pude cotejar
- LAT: [abo.gt](https://abo.gt/ley-de-actualizacion-tributaria) y [PrecedentIA](https://precedentia.org/norma/ley-de-actualizacion-tributaria/texto). Coinciden en el art. 23, literales d, e, f y m.
- Código Tributario, arts. 47 y 106: [Wikisource](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)).
- NIIF 10.21 y 10.22: [Concepto 705 de 2018, Colombia](https://accounter.co/normatividad/conceptos/correccion-de-errores-concepto-705-de-2018).
- Hechos posteriores: [Siempre al Día](https://siemprealdia.co/colombia/contabilidad/hechos-posteriores-al-cierre/). Vigencia de la tercera edición: [Siempre al Día](https://siemprealdia.co/colombia/contabilidad/niif-para-pymes-tercera-edicion/).

**Son copias no oficiales o fuentes secundarias.** No pude abrir los PDF de la ley ni de la norma. Tampoco cotejé la tarifa del 25 %, ni reformas recientes, ni criterios de la SAT. **Ningún artículo debe citarse en pantalla hasta cotejarlo con el texto oficial.** El dictamen sobre las partidas no depende de esos puntos.

## Lo que quedó anotado al aprobar (2026-12-31)

- Pendiente: Que representante-del-usuario confirme las preguntas 1 a 4 de la sección 6 del dictamen: aviso con migración, Ajustes en los dos lados en el bien de control, fecha del costo en el bien de control anterior al inicio, y el enlace cambiado como paso obligatorio.
- Pendiente: CT-ORI-v (propuesto): anular un costo manual de un activo usa el enlace de la procedencia de hoy y no la partida original.
- Pendiente: Aviso al reabrir 2026 cuando el hecho que fue a Ajustes es de 2027.
- Pendiente: Ayuda de Contabilidad (AY-14): costo de un año anterior registrado o anulado en enero con diciembre abierto, y sus dos partidas manuales.
- Pendiente: La anulación de un bien de control que ya iba a Ajustes por la partida original (CT-ORI-g) no deja el aviso.
- Pendiente: El texto del aviso dice «n costos», pero cuenta hechos: un alta con dos costos manuales cuenta una vez.
- Pendiente: Mejora anotada: fechar en diciembre la partida de un costo de un año todavía abierto.
- Pendiente: Límites aceptados con eventos de la versión 2 (con sus partidas manuales), anotados en «CT-ORI-l hecho».
- Pendiente: El coordinador borra las bases con BD_PRUEBAS=t_ctoril npm run bd:limpiar-pruebas -w servidor.
- ALCANCE: sin terminal no pude correr `git diff union-c...HEAD`; leí los archivos del cambio en el worktree. No corrí pruebas. Rehíce a mano los casos 1 a 27 siguiendo el código: las partidas, los resultados y el saldo de Ajustes salen como pide la validación. En A-1, los límites y el sentido de sus partidas manuales están bien escritos en `diseno-contabilidad.md`. No encontré errores contables de gravedad alta ni media.
- DECISIÓN PENDIENTE (no es un error de código): A-2, A-3 y usar la fecha del costo en el bien de control anterior al inicio se programaron sin el visto bueno de `representante-del-usuario`, que la validación exigía antes de programar. El documento lo dice y lo deja pendiente. Conviene pedirlo al integrar. Si dijera que no a A-3, habría que quitar `gastoDelControl` en `costo-manual-de-otro-anio.ts`; si dijera que no a la fecha del costo, cambiar `costoManualAnterior` en `vuelta-de-costo-manual.ts`.
- Aviso incompleto en bienes de control: anular en 2027 un costo de 2026 que sí tuvo partida lleva D Ajustes / H concepto o D Ajustes / H Ajustes, pero `InversorDeSalida.alReves` no pone `costo_de_activo_de_ejercicio_anterior`. El aviso sí sale al registrar y al anular lo anterior al inicio. El cierre cuenta de menos y el contador puede no enterarse de que quizá debe rectificar 2026. Los montos son correctos, el comportamiento viene de CT-ORI-g y está escrito en «Decisiones al programar», pero no en «Pendientes». Recomiendo agregarlo ahí o corregirlo pronto. Archivo: servidor/src/modulos/contabilidad/aplicacion/casos-uso/hechos/inversor-de-salida.ts
- El texto del cierre dice «{n} costos de activos», pero cuenta hechos: un alta con dos costos manuales cuenta una vez, y un costo registrado y anulado en el mismo mes cuenta dos. Está anotado en el diseño y no afecta montos.
- Documento desactualizado: en la respuesta del 2026-12-23, punto 2 (`diseno-contabilidad.md`, línea 7022), sigue «El ejercicio del costo es el de la fecha del evento que lo registró». Falta remitir a «CT-ORI-l hecho»: con la versión 3 manda la fecha del costo.
- Pruebas: en el caso 9 (mejora anulada en enero) se revisan utilidad, Ajustes, activo y avisos, pero no que la puente quede en 0 (5,000) ni la deuda en 0 (400). Por el código, las dos quedan en cero; bastaría agregar esos dos saldos en `casos-uso-de-hechos-costos-manuales-de-otro-anio-restos.prueba.ts`.
- Pruebas: el caso 19 solo repite el mes actual en la prueba de API. Falta volver a contabilizar el mes del año anterior con el registro original (D Activo / H Sueldos) después de anularlo. Por el código se conserva, porque decide el año del costo contra el día en que cae la partida.
- Alcance de la revisión: solo lectura del código y de las pruebas; no corrí nada. Revisé eventos v1, v2 y v3, mes y ejercicio cerrados, anular y volver a registrar, pasar de obra, bienes de control, lo anterior al inicio y el reproceso. Cada línea que va a ajustes conserva lado y monto, así que las partidas cuadran. La idempotencia, los candados, la transacción, la RLS, los permisos y la auditoría son los que ya había.
- servidor/src/modulos/contabilidad/dominio/hechos/reglas/activos-fijos-lineas-del-activo.ts (abonosDe): agrupa por procedencia y año también cuando la contrapartida es de balance. Un alta con costos manuales de dos años y la misma procedencia de balance lleva ahora dos líneas a la misma cuenta en vez de una. Cuadra igual; solo cambia la presentación.
- servidor/src/modulos/contabilidad/aplicacion/casos-uso/hechos/inversor-de-salida.ts (alReves): anular en otro año un bien de control cuya partida original existe manda a ajustes sin dejar el aviso del cierre; registrarlo y anular lo anterior al inicio sí avisan. Está anotado en el diseño, pero el contador no se entera en ese caso. Conviene un paso posterior.
- servidor/src/modulos/contabilidad/dominio/uso-de-roles.ts:60: la descripción de «ajustes de ejercicios anteriores» dice que falta cuando «se cierra el año o se corrige uno ya cerrado». Ahora también se necesita para registrar o anular un costo manual de un año anterior aunque ese año siga abierto; sin el enlace, el hecho queda con falta_enlace.
- servidor/src/modulos/contabilidad/aplicacion/casos-uso/hechos/costo-manual-de-otro-anio.ts: esDeResultados crea un ArmadorDeLineas por línea y repite la búsqueda del enlace y de la cuenta, que luego se hace otra vez al generar la partida. Son pocas consultas por hecho y solo en costos manuales de un año anterior; no es un problema de rendimiento real.
- Pruebas: la de API cubre el activo del balance con registro y anulación en el mismo día. El bien de control y pasar de obra con eventos v3 solo se prueban con dobles en memoria.
- Pendiente de producto, no de código: A-2, A-3 y la respuesta 2 del contador se programaron sin la confirmación del representante-del-usuario que pide el dictamen. Siguen anotados CT-ORI-v (enlace cambiado entre registro y anulación) y el aviso al reabrir el año anterior.
