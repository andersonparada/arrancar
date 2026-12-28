# PL-20: planilla de Bono 14 y aguinaldo (diseño)

Base: `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b`. `P/` = `servidor/src/modulos/planilla/`. Solo leí código y documentos: no corrí pruebas ni escribí archivos. La base de desarrollo no me mostró ninguna planilla, línea de Bono 14 ni saldo inicial, así que la migración parece no tener datos que convertir; confírmelo al generarla.

**Idea central:** es otro recorrido de cálculo que llama al `computoDelPeriodo` del finiquito. El motor se corrige una sola vez y sirve a los dos. Se reutilizan recibos, pagos, provisiones, embargos, numeración, auditoría y permisos.

**Fecha que no espera a junio:** el paso PL-20a debe estar antes de cargar los saldos iniciales de enero de 2027.

## 1. Qué existe y qué falta

### Existe y se reutiliza
| Pieza | Dónde |
|---|---|
| Cálculo de un período (base, factor, ya pagado, saldo inicial) | `P/dominio/calculo/finiquito/aguinaldo-y-bono-14.ts:204` |
| El mismo cálculo fuera del finiquito, solo para avisar | `P/aplicacion/lo-debido-de-la-prestacion.ts` (`LoDebidoDeLaPrestacion`) |
| Armador de la entrada y línea del cómputo | `P/aplicacion/armador-de-finiquito.ts:105`; `P/dominio/calculo/finiquito/recibo-de-finiquito.ts:30` |
| Historial y pagos sin límite de alcance. Lo pagado sale de **cualquier** tipo de planilla aprobada, así que el finiquito restará solo la planilla nueva | `P/migraciones/0037_…sql`, `0041_…sql` |
| Foto del cálculo por recibo | `P/infraestructura/persistencia/computos-de-finiquito.tablas.ts` |
| Tipos `aguinaldo` y `bono_14` admitidos por los `check` de planillas y recibos | `P/dominio/datos-de-planilla.ts:1-8`; `P/infraestructura/persistencia/recibos.restricciones.ts:68` |
| Cargo a la provisión, exceso al gasto y clase `liberacion` | `P/aplicacion/casos-uso/planillas/provisionador-de-la-planilla.ts`; `P/infraestructura/persistencia/movimientos-de-provision.tablas.ts` |
| Candado por persona | `P/infraestructura/persistencia/bloquear-personas.ts:6`; función `planilla.bloquear_persona` (0133) |
| Marca de embargo que alcanza estas prestaciones | `descuentos-programados.tablas.ts:74` |
| Conteo de impresiones de constancias | `P/infraestructura/persistencia/emisiones-de-constancia.tablas.ts` |
| Pago manual por novedad o Excel (**plan B de julio**) | `P/aplicacion/casos-uso/novedades/registrar-novedad-de-prestacion.ts` |

### Falta o está mal
| # | Hallazgo | Dónde |
|---|---|---|
| 1 | El tipo no se puede crear, y si se activara se calcularía como `ordinaria` y **pagaría sueldos** | `datos-de-planilla.ts:25`; `P/aplicacion/calculador-de-planilla.ts:43` |
| 2 | La suspensión baja el promedio | `aguinaldo-y-bono-14.ts:33` |
| 3 | En una cadena se cuentan los días sin relación | `aguinaldo-y-bono-14.ts:204-210` (un solo rango) |
| 4 | La ventana de recibos empieza en el período, no después del corte: la semana que cruza cuenta doble | `aguinaldo-y-bono-14.ts:131` |
| 5 | El saldo de provisión se escoge por fecha de devengo | `P/aplicacion/casos-uso/planillas/reparto-de-provisiones.ts:35`. La línea del evento no lleva su período (`lineas-para-el-evento.drizzle.ts:20`) |
| 6 | Al aprobar no se vuelve a leer lo pagado | `P/aplicacion/casos-uso/planillas/aprobar-planilla.ts` (`exigirAprobable`) |
| 7 | Aprobar exige el mes del IGSS abierto | mismo método |
| 8 | La carga no avisa del ordinario vacío ni pregunta suspensiones | `P/dominio/coherencia-de-la-carga.ts:40` |
| 9 | La constancia es solo de finiquito | `P/aplicacion/casos-uso/impresion/generar-constancias-de-liquidacion.ts:61` |
| 10 | El sobrante no se puede liberar al pagar | `P/configuracion-de-contabilidad.ts:76` |

### Precisiones a los dictámenes
- **El doble pago ya está cubierto en un sentido.** El finiquito deja fuera a quien tenga un recibo en otra planilla sin aprobar (`recibos_sin_aprobar`, `P/aplicacion/liquidacion-de-las-relaciones.ts:32`). El hueco queda cuando el finiquito se calculó **antes**.
- **Falta un dato que nadie pidió:** los días suspendidos **antes del corte**. Sin ellos, la corrección A no sirve para julio a diciembre de 2026.
- **Hay funciones SQL que tratan todo lo que no es finiquito como planilla de días** (`p.tipo <> 'finiquito'`): `planillas_de_la_fecha` (0098), `dias_pendientes_de_la_planilla` (0110 y sus reemplazos 0118 y 0150). Una planilla de Bono 14 del 10 de julio reclamaría los días de cuadrilla de ese día y no se podría aprobar.

## 2. Flujo del usuario
Pantalla nueva **«Bono 14 y aguinaldo»** en Operación (`/planilla/prestaciones`). Desde el 1 de mayo, y el 1 de octubre para el aguinaldo, la lista de planillas avisa: «Bono 14 en julio: 6 personas con datos por corregir».

1. **Revisar.** Muestra el período y tres cifras: listas, con algo por corregir y no entran. Se ve sin crear nada; antes del 30 de junio dice «estimado al (fecha)».
2. **Corregir.** Cada persona fuera lleva su motivo y un botón al lugar donde se arregla.
3. **Preparar.** Un botón crea un borrador por grupo de pago y los calcula. Fecha de pago propuesta: 10 de julio, y nunca después del 15.
4. **Comparar.** Una tarjeta por persona: bono, ya pagado, a pagar, provisionado y diferencia. Primero salen las que tienen avisos. Al tocarla se ve la cuenta: «Q44,805.80 ÷ 12».
5. **Ajustar con motivo.** Usa el ajuste de línea actual.
6. **Aprobar.** Una ventana junta lo que falta: motivo si alguien queda fuera, sobrante por liberar y diferencia al gasto.
7. **Pagar.** Las formas actuales: transferencia, cheque, retiro de efectivo y sin banco.
8. **Firmar.** Un PDF con constancias y otro con el pliego de firmas o huellas.

En celular: una columna, filtros «Por corregir / Listas / No entran» y el botón principal fijo abajo.

### Quién entra y por qué falta alguien
| Código | Situación | Salida |
|---|---|---|
| `lista` | Relación vigente al cierre, aunque esté suspendida o sin DPI | Entra |
| `falta_ordinario_del_saldo` | Relación anterior al corte; sin saldo, o con «ordinario desde julio» en cero; por día, hora, destajo o mixto | **Bloquea a la persona.** Corregir el saldo o autorizar con motivo |
| `saldo_sin_provision` | Tiene ordinario pero no provisión | Aviso: el gasto caería en 2027 |
| `ordinaria_sin_aprobar` | Falta aprobar o crear una ordinaria de su grupo que toca el período | **Bloquea a la persona.** Enlace a esa planilla |
| `semanas_sin_recibo` | Hubo ordinaria del grupo, pero sin recibo suyo ni ausencia | Aviso con las fechas |
| `finiquito_en_borrador` | Tiene un finiquito calculado sin aprobar | Bloquea: se paga por una sola vía |
| `terminada_sin_finiquito` | Terminó dentro del período y no se le ha liquidado | No entra; enlace al finiquito |
| `ya_pagada`, `periodo_siguiente` | No hay saldo, o entró después del cierre | No entra; informativo |

### Una planilla por grupo, creadas juntas
| Opción | A favor | En contra |
|---|---|---|
| **a) Una por grupo, preparadas con un solo botón (recomendada)** | Conserva alcance, permisos, pagos y pagador por grupo | Varias aprobaciones si hay varios grupos |
| b) Una para toda la empresa, sin grupo | Una sola aprobación | `grupo_de_pago_id` es obligatorio y sostiene la RLS de planillas, recibos, cómputos y novedades: cambio grande y riesgoso |

El grupo es el de la condición vigente el día del cierre; un grupo inactivo con gente también entra. La pantalla suma todos los grupos, y así nadie queda fuera sin verse.

## 3. Reglas de cálculo
Las reglas 1 a 5 cambian el motor común y **valen también para el finiquito**.

1. **Suspensión.** Promedio = Σ × D ÷ (D − S) ÷ 12.
   - D: días de relación en el período. S: días calendario suspendidos, con o sin cobertura del IGSS.
   - S es la unión de los rangos `[fecha, fecha + cantidad − 1]` de esas ausencias, más los declarados en el saldo inicial.
   - Dos rangos separados solo por el día de descanso se unen; si no, seis días anotados por semana dejarían fuera el séptimo.
   - Si D = S, se usa el último salario ordinario conocido y se avisa.
2. **Sueldo fijo.** Sigue «el mayor entre vigente y promedio». El promedio, ya corregido por S, se muestra siempre.
3. **Cadena.** D suma los días de cada relación dentro del período; el hueco no cuenta.
4. **Corte.** Con saldo inicial, los recibos cuentan desde el día siguiente al corte; el que lo cruza entra prorrateado.
5. **Ya pagado.** Todo lo aprobado del mismo período, en cualquier planilla de la cadena, más el saldo inicial.
6. **A pagar** = máximo(calculado × parte ÷ 100 − ya pagado, 0).
   - Bono 14: parte 100. Aguinaldo: 50 en diciembre y 100 en enero, o 100 en diciembre.
   - Con Q3,485.43 da Q1,742.72 y Q1,742.71, sin otra regla de redondeo.
7. **Complemento.** Otra planilla del mismo período con el siguiente número de pago; solo entran quienes tienen saldo. Sirve para los bloqueados y para lo pagado en junio.
8. **Fechas.** `desde = hasta = fecha de devengo = fecha de pago`: el período de la prestación va aparte y no choca con el límite de 31 días.
9. **Pago antes del cierre.** Es un anticipo con aviso y se calcula con `corteDeLoDebido`. Exige complemento en julio.
10. **Líneas permitidas.** La prestación, los embargos con `alcanza_aguinaldo_y_bono14` y, si la empresa reserva indemnización, su provisión. Sin cuotas, préstamos, anticipos de sueldo ni bonificación. Lo voluntario va en otra planilla.
11. **Sin las 150 jornadas** y sin negar el pago a quien no tiene DPI o contrato.

## 4. Datos

### 4.1 Columnas nuevas (todas en el esquema `planilla`)
| Tabla | Columna | Tipo | Nulo | Uso |
|---|---|---|---|---|
| `saldos_iniciales` | `dias_suspendidos_desde_dic`, `dias_suspendidos_desde_jul` | numeric(5,2), default 0 | no | Regla 1 antes del corte. `check` entre 0 y 366 |
| `planillas` | `periodo_de_prestacion` | date | sí | 1 de julio o 1 de diciembre |
| `planillas` | `numero_de_pago` | smallint | sí | 1 a 9 |
| `planillas` | `parte_a_cubrir` | smallint | sí | 50 o 100 |
| `planillas` | `motivo_personas_fuera` | text | sí | 10 a 300 caracteres |
| `recibos` | `periodo_de_prestacion`, `numero_de_pago` | date, smallint | sí | Copia de la planilla, para el único |
| `computos_de_finiquito` | `dias_suspendidos` | numeric(6,2), default 0 | no | Constancia |
| `computos_de_finiquito` | `pagado_al_calcular` | numeric(14,2) | sí | Suma en **otras** planillas aprobadas al calcular (4.3) |

`computos_de_finiquito` se reutiliza sin cambiarle el nombre; se corrige solo su comentario. Su `check` exige `monto = calculado − ya_pagado`; para la mitad del aguinaldo, `calculado` guarda la parte por cubrir y `parametros` el total y el porcentaje.

### 4.2 Tabla nueva: `autorizaciones_de_prestacion`
Guarda «calcular a esta persona con lo que hay» y su motivo.

| Columna | Tipo | Nulo |
|---|---|---|
| `id`, `empresa_id` | uuid (empresa → `core.empresas`, cascada) | no |
| `planilla_id` | uuid, llave compuesta con empresa, cascada solo en borrador | no |
| `trabajador_id` | uuid, llave compuesta con empresa | no |
| `localidad_id`, `grupo_de_pago_id` | uuid (alcance) | no |
| `codigo` | text: `falta_ordinario_del_saldo` u `ordinaria_sin_aprobar` | no |
| `motivo` | text, 10 a 300 | no |
| `marcasDeTiempo`, `autoria` | | |

- Único `(planilla_id, trabajador_id, codigo)`; índice por `trabajador_id`.
- RLS: `politicaPorEmpresa()` y `politicaPorAlcance` de localidad y de grupo, como en recibos.
- Lleva el disparador `proteger_planilla_cerrada`; hay que sumarla a `planilla_cerrada_de` como tabla con `planilla_id`.
- Quien autoriza queda como interviniente (papel nuevo `autorizacion_de_prestacion`): no puede aprobar esa planilla, salvo la excepción de la empresa.

### 4.3 Que no se pague dos veces: cuatro barreras
1. **Único por planilla:** `planillas (empresa_id, grupo_de_pago_id, tipo, periodo_de_prestacion, numero_de_pago)` donde el tipo es `bono_14` o `aguinaldo` y no está anulada.
2. **Único por persona, no por relación:** `recibos (trabajador_id, tipo_de_planilla, periodo_de_prestacion, numero_de_pago)` donde es de esos tipos y `vigente`. También cubre a quien cambió de grupo.
3. **Al aprobar, en la aplicación:** se bloquea a las personas en orden, se recalcula la planilla y se compara con lo guardado. Si algo cambió: `PrestacionPorRecalcular`, con los nombres.
4. **Al aprobar, en la base:** `planilla.proteger_pago_de_prestacion()`, disparador `security definer` sobre `planillas` al pasar de `calculada` a `aprobada`, para **todos** los tipos. Bloquea a las personas con `for update` en orden de `id`, y luego:
   - Por cada cómputo de aguinaldo o Bono 14, vuelve a sumar lo pagado en otras planillas aprobadas. Si difiere de `pagado_al_calcular` o este es nulo, rechaza. Cubre finiquito contra anual en los dos sentidos.
   - Por cada línea manual sin cómputo, rechaza si otra planilla aprobada ya tiene un cómputo de esa persona y período. Desde ahí la salida manual queda cerrada; lo que falte va en un complemento.

`RegistrarNovedades` da ese mismo aviso antes, cuando hay una planilla especial o un finiquito del período, aunque estén en borrador. La suma de lo pagado vive en **una** función SQL (`planilla.pagado_de_la_prestacion`), con el período deducido para líneas antiguas que no lo guardaron.

**Orden de candados:** persona → descuentos → relaciones (`saldosBloqueando`).

**Anular:** si un finiquito o complemento aprobado después ya restó ese pago, se rechaza y dice cuál anular primero.

### 4.4 Otras restricciones
- `planillas` y `recibos`: con esos tipos, período y número de pago son obligatorios; con los demás, nulos.
- Día 1 de julio con `bono_14` y día 1 de diciembre con `aguinaldo`; `parte_a_cubrir = 100` con `bono_14`; `desde = hasta`.
- Índice de lectura: `planillas (empresa_id, tipo, periodo_de_prestacion)` parcial.

### 4.5 Migraciones
La última en las dos ramas que vi es la `0183`; tome el siguiente número libre al integrar.
1. `saldos_iniciales`: dos columnas con default 0.
2. `pagado_al_calcular` y `dias_suspendidos`, función, disparador y lectura de suspensiones y relaciones. **Un finiquito que esté calculado al instalar deberá recalcularse**; lo ya aprobado no se toca.
3. `planillas`, `recibos`, tabla nueva y únicos. Reemplaza `planillas_de_la_fecha`, `dias_pendientes_de_la_planilla` y las demás que filtran por `<> 'finiquito'`, revisadas una por una.
4. Toda función nueva fija `search_path` con `pg_temp`, revoca a `public` y se declara en `ejecucion-de-funciones-de-planilla.ts`.
5. Agregar `planilla.constancias` a `recursos_de_auditoria_permanente`, si no está.

## 5. Permisos, configuración, auditoría y Excel
**Permisos: ninguno nuevo.**
| Acción | Permiso |
|---|---|
| Ver la pantalla (sin montos si falta `planilla.montos.ver`) | `planilla.planillas.ver` |
| Preparar | `planilla.planillas.crear` |
| Calcular y autorizar con motivo | `planilla.planillas.calcular` |
| Ajustar, aprobar, anular | `planilla.planillas.ajustar-linea`, `.aprobar`, `.anular` |
| Pagar | `planilla.pagos.pagar` |

**Rutas:**
- `GET /planilla/prestaciones/:prestacion/:periodo` (resumen).
- `POST /planilla/prestaciones` (prepara los borradores).
- `PUT` y `DELETE /planilla/planillas/:planillaId/autorizaciones/:trabajadorId`.
- Calcular, aprobar, pagar e imprimir usan las actuales; `constancias.pdf` escoge el texto según el tipo.

**Configuración:**
- Se reutilizan `planilla.finiquito.base_de_aguinaldo_y_bono14` y `divisor_anual`: una sola regla para planilla y finiquito. Se cambia la descripción, no la clave.
- `planilla.contabilidad.sobrante_de_provision` suma `liberar_al_pagar`; por omisión sigue `ajuste_del_cierre`.
- La planilla especial **no** depende de `planilla.finiquito.habilitado`.

**Auditoría:** crear, autorizar con motivo, aprobar (con las personas fuera), liberar, anular e imprimir.

**Excel:** es operación, así que la pantalla no importa ni exporta. El resultado sale por el reporte de la planilla del período. Los saldos iniciales sí suman sus dos columnas a la plantilla.

## 6. Contabilidad, Bancos y otros módulos
- **Contrato** (`servidor/src/modulos/core/contratos/planilla.contratos.ts:124`): `tipo` suma `aguinaldo` y `bono_14`. También en `datos-del-evento.ts:41` y en `contabilidad/dominio/hechos/reglas/nombres-en-glosas.ts:47`.
- **Cargo por período (A1):** la línea del evento lleva `periodoDePrestacion` y el corte es el fin de **ese** período. Los pagos se agrupan por tipo y corte, y se pide un saldo por grupo. También arregla la salida manual.
- **Exceso:** al gasto según la ficha de la persona; no se reparte entre siembras. Aviso si pasa del 5 % de lo pagado.
- **Sobrante:** se ofrece liberar solo si parte = 100, no hay personas fuera, las ordinarias del período están aprobadas y lo pagado cubre lo calculado. Usa la clase `liberacion` y `lineasDeLiberacion`, que ya existen; la función de saldos ya la resta.
- **Devengo:** la fecha de pago. Al 30 de junio el balance muestra la provisión completa.
- **IGSS:** no se exige el mes abierto al aprobar ni al anular. `mes_de_seguridad_social` guarda el mes del pago por ser obligatorio, y el recibo va con `cotiza_igss = false` para no entrar en la declaración.
- **Bancos:** sin cambios en el contrato. Falta probar el pago con dinero guardado de ventas.
- **Cultivos y Ganadería:** no reciben costo de esta planilla.

## 7. Pasos (cada uno publicable)

### PL-20a. Carga y cálculo correctos — antes del primer pago de enero de 2027
1. Días suspendidos en el saldo inicial: base, formulario y Excel.
2. Avisos de la carga: ordinario desde julio y desde diciembre en cero con relación anterior.
3. Motor: suspensión, cadena y corte.
4. Corregir las citas legales que marcó el abogado (`coherencia-de-la-carga.ts:52` y `periodos-de-prestacion.ts:11`).

**Pruebas:** casos 1 a 5 del abogado en planilla y finiquito, más sueldo en cadena = Q646.58; semana del 28-dic al 3-ene contada una vez; seis días anotados por semana equivalen a siete suspendidos; finiquitos de referencia sin suspensión no cambian.

### PL-20b. Provisión y candado contra el doble pago — marzo
1. `periodoDePrestacion` en la línea y saldo por período.
2. `pagado_al_calcular`, función y disparador.
3. Aviso en la salida manual.

**Pruebas:** devengo del 26-jun carga la provisión de 2026-2027; dos aprobaciones a la vez (finiquito y manual): la segunda se detiene; anular devuelve el saldo exacto.

**Con esto, el plan B manual ya queda seguro para julio.**

### PL-20c. Planilla de Bono 14 completa — lista a inicios de junio
1. Tipo activo, columnas, únicos y ajuste de las funciones SQL.
2. `CalculadorDePrestacionAnual`: lector de personas del grupo al cierre, evaluador de la sección 2 y conteo sin alcance para `PlanillaFueraDeAlcance`.
3. Resumen y preparación.
4. Aprobación, anulación, evento y glosa.
5. Pantallas.
6. Constancia y pliego.

**Pruebas:** caso 6 del abogado (Q0.00 y Q126.03); 60 personas en 3 grupos; una bloqueada no detiene a las demás; complemento solo para quien faltó; planilla del 10-jul con cuadrilla ese día se aprueba; mes del IGSS presentado no estorba; partidas A y B del contador; embargo con y sin alcance; usuario sin alcance completo; recorrido en celular.

La constancia lleva lo que pide el dictamen (§6): cuenta, días suspendidos, ya pagado, neto, forma de pago y espacio para firma **o huella**, sin renuncias. Usa `emisiones_de_constancia` con una versión de texto propia.

### PL-20d. Aguinaldo por mitades y liberación del sobrante — antes de noviembre
1. `parte_a_cubrir` 50 y 100, con la segunda mitad propuesta en enero.
2. `liberar_al_pagar` y su casilla al aprobar.

**Pruebas:** Q1,742.72 y Q1,742.71; quien termina entre las dos mitades cobra el resto en su finiquito; con la primera mitad no se libera nada; partida C del contador.

Si alguna empresa tuviera sobrantes en julio, la liberación puede adelantarse a PL-20c.

## 8. Riesgos y dudas

### Riesgos
| Riesgo | Cómo se atiende |
|---|---|
| Saldos de enero mal cargados: en junio cuesta mucho reconstruirlos | PL-20a primero; la revisión se puede abrir desde enero |
| Corregir un saldo exige reabrir la carga inicial | La autorización con motivo evita trabar el pago |
| Suspensión con el motivo equivocado (`injustificada`) | «Semanas sin recibo» lista las fechas; no se adivina |
| Al corregir la suspensión habrá exceso al gasto: la provisión mensual no la conoce (caso 4: Q840) | Se avisa y explica; no se cambia la provisión |
| Pocas semanas trabajadas y mucha suspensión inflan o bajan el promedio | Aviso si D − S es menor de 30 días |
| Cambiar funciones SQL que usa la cuadrilla | Prueba de las pantallas del día antes de integrar |
| Fórmula de la suspensión sin criterio escrito de la Inspección | Queda en la foto del cómputo |

### Preguntas para el representante
| # | Pregunta | Recomendación |
|---|---|---|
| 1 | ¿Sueldo fijo: el mayor o el promedio? | El mayor, igual que el finiquito, mostrando la diferencia |
| 2 | ¿Corregir la suspensión también en el finiquito? | Sí, en el mismo paso |
| 3 | ¿Una planilla por grupo o una sola? | Por grupo, preparadas y vistas juntas |
| 4 | ¿Bloquear a la persona o a toda la planilla? | A la persona; aprobar con alguien fuera pide motivo |
| 5 | ¿Pagar en junio? | Sí, como anticipo con complemento obligatorio en julio |
| 6 | ¿Restar anticipos? | Solo los registrados para ese período; la pantalla pide el papel firmado |
| 7 | ¿Liberar el sobrante? | Proponerlo al aprobar; apagado por omisión |
| 8 | ¿Cerrar la salida manual después de la planilla anual? | Sí; lo que falte va en un complemento |
| 9 | ¿Descontar préstamos del Bono 14 con autorización escrita? | No en esta versión |
| 10 | ¿Permiso sin goce largo? | Dejarlo como hoy y avisar |

### Por validar
- **Abogado:** unir las suspensiones separadas solo por el descanso; usar el último salario si D = S.
- **Contador:** `cotiza_igss = false` hace que el Bono 14 salga en el reporte de sueldos no deducibles (`P/infraestructura/persistencia/reportes-de-personal.drizzle.ts:53`). Propongo excluirlo ahí para quien sí cotiza en sus ordinarias.
- **Seguridad:** el disparador nuevo y la función de lo pagado, por ser `security definer`.
- **Antes de julio:** resolver PL-DESC-b si alguien recibe casa o comida por día o tarea, porque baja la base.

