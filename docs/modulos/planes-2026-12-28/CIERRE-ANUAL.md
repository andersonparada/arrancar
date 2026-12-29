# Cierre anual de Contabilidad: diseño definitivo (CA)

Fecha: 2026-12-28. Reemplaza a `docs/modulos/diseno-contabilidad.md` §3.8. Incorpora las revisiones del contador, de seguridad y del representante del dueño, cotejadas con el código de `union-c`.

Al preparar el primer borrador se consultó la base de desarrollo: no había partidas `cierre` ni períodos 13, así que **no hay datos que convertir**.

Abreviaturas:
- `C/` = `servidor/src/modulos/contabilidad/`; `CL/` = `cliente/src/modulos/contabilidad/`.
- «El 13» = período 13 (cierre del ejercicio).
- H1 a H6 y M1 a M8 = hallazgos del contador. H-1 a H-15 = hallazgos de seguridad.
- Montos en quetzales.

## 1. Resumen

Al cerrar el año, el sistema hace todo en una sola transacción:

1. Revisa y muestra lo que falta.
2. Escribe la **partida de cierre** (31 de diciembre, período 13), que deja en cero las cuentas de resultados.
3. Escribe la **partida de traslado** (primer día abierto del año siguiente), que lleva el resultado a Capital o a Resultados acumulados.
4. Guarda la **constancia** y cierra el 13.

Además, una **regla de lectura** (§6.1) presenta bien el balance aunque el traslado caiga en marzo o todavía no exista.

**Lo urgente:** CA-1, CA-2 y CA-3a, antes de que abran las primeras empresas (enero o febrero de 2027). Lo demás, a más tardar en septiembre de 2027.

### Cómo se resolvieron las contradicciones

| Tema | Posturas | Queda |
|---|---|---|
| Permisos | El borrador no agregaba ninguno. Seguridad pide permisos propios | **Permisos propios** para cerrar y para reabrir el año |
| Reabrir con meses posteriores cerrados | El contador está de acuerdo. El representante lo escala al dueño | Rige CT-P11. La excepción es CA-9b y **espera al dueño** |
| Orden entre años | El representante: diciembre abierto no bloquea enero. El contador: no cerrar diciembre con el año anterior abierto | **Las dos**; no se contradicen (§4.2) |
| Cuenta de retiros mal enlazada | El representante: aviso. El contador: impedir o pedir motivo | **La del contador** (§5.2) |
| Pérdida mayor del 60 % del capital | El representante lo quitó porque no se sabía contra qué medirlo. El contador ya lo aclaró y pide motivo | Sale del núcleo, pero es obligatorio **antes del primer cierre de una sociedad** (CA-14) |
| Diario de enero antes de cerrar el año | El borrador: aviso. El contador: confirmación expresa | **Confirmación expresa** |

## 2. Alcance

| Primera versión | Se anota para después |
|---|---|
| Cerrar el ejercicio, con revisión y vista previa | Calcular el ISR (hoy, ajuste manual en el 13) |
| Traslado automático a Capital o a Resultados acumulados | Asistente de reserva legal y dividendos (hoy, partida manual) |
| Reabrir el 13 si es el último período cerrado | Imprimir la partida de apertura del año |
| Balance, patrimonio, flujo, auxiliar y balance de comprobación correctos después del cierre | Impuesto diferido (CT-14), períodos especiales, reexpresión y notas |
| Reglas de impresión del Mayor y de los Estados Financieros | Cerrar antes del 31 de diciembre una empresa que cesa a mitad de año (M6) |
| Aviso de apertura incompleta | Aviso de `contribuyente_agropecuario`: pasa a Libro de compras, con el contador |
| Cuentas sugeridas para sociedad y para el régimen sobre utilidades | |
| Aviso de bases contables y fiscales distintas (CT-P18) | |

## 3. Datos y migraciones

La próxima migración de Contabilidad es la `0039`; confirme el número al programar.

### 3.1 `contabilidad.partidas`

| Cambio | Detalle | Paso |
|---|---|---|
| Check `partidas_cierre_solo_en_el_13` | `tipo <> 'cierre' or mes = 13` | CA-1a |
| Tipo nuevo `traslado` | En `partidas_tipo_valido` y `TIPOS_DE_PARTIDA`; no en `TIPOS_MANUALES` | CA-6a |
| Único parcial `partidas_cierre_unico` | `(empresa_id, ejercicio) where tipo = 'cierre' and estado = 'contabilizada'` | CA-6a |

`cierre` sale de `TIPOS_MANUALES` y de `TIPOS_DEL_PERIODO_13`, en el servidor y en `CL/composables/edicion-de-partida.ts`.

**Veto a mano** (`partida_de_cierre_no_se_cambia_a_mano`): una partida `cierre` o `traslado` no se edita, envía, aprueba, contabiliza, anula ni reversa. Solo se permite **eliminar** un borrador `cierre` anterior a CA-1a (H-9).

### 3.2 Tabla nueva `contabilidad.cierres_de_ejercicio` (CA-6a)

Es la constancia. Al reabrir se anula; nunca se borra.

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id` | uuid | no | Llave primaria |
| `empresa_id` | uuid | no | A `core.empresas`, en cascada |
| `ejercicio` | smallint | no | Entre 2000 y 2999 |
| `partida_de_cierre_id` | uuid | sí | Nulo si el año no tuvo resultados |
| `partida_de_traslado_id` | uuid | sí | Nulo si no había nada que trasladar |
| `tipo_de_persona` | text | sí | Foto al 31 de diciembre; nulo sin datos fiscales |
| `regimen_iva`, `regimen_isr` | text | sí | Igual |
| `destino` | text | no | `capital` o `resultados_acumulados` (check) |
| `resultado` | numeric(14,2) | no | Utilidad positiva, pérdida negativa |
| `resultado_de_anteriores` | numeric(14,2) | no | Lo que el cierre llevó directo a acumulados (caso C) |
| `resultado_neto_de_la_apertura` | numeric(14,2) | no | Lo que la apertura cargó ya neto en «Resultado del ejercicio» (H6) |
| `isr_registrado` | numeric(14,2) | no | ISR del año antes de cerrar (§4.3) |
| `retiros_trasladados` | numeric(14,2) | no | 0 en sociedades |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion` | timestamptz, uuid, text (1 a 500) | sí | Los tres o ninguno (check) |
| marcas de tiempo y autoría | | | Las comunes |

- **Llaves foráneas** compuestas `(partida_de_…_id, empresa_id)` a `partidas (id, empresa_id)`, con un índice cada una. Son necesarias porque PostgreSQL no aplica RLS al revisar llaves foráneas.
- **Único parcial** `(empresa_id, ejercicio) where anulado_en is null`.
- **RLS:** `politicaPorEmpresa()`.
- **Privilegios:** Contabilidad no clasifica ninguna tabla en `privilegios-restringidos.ts`, y clasificar una obliga a clasificarlas todas. Protegen los disparadores.
- Quién cerró, cuándo, la revisión y el motivo ya están en la fila del 13 de `periodos`.

### 3.3 Disparadores

Migraciones `--custom`, con `search_path` terminado en `pg_temp` y filtro por `NEW.empresa_id`.

| Función | Regla | Paso |
|---|---|---|
| `periodo_al_cambiar` (cambia) | `definitivo` solo desde `cerrado` | CA-1a |
| `periodo_al_cambiar` (cambia) | El 13 se cierra solo con todas las cuentas de resultados en cero al 31 de diciembre | CA-6b |
| `periodo_nace_abierto` (nueva, `BEFORE INSERT`) | Un período nace `abierto` | CA-6b |
| `periodo_no_se_borra` (nueva, `BEFORE DELETE`) | Solo se borra en cascada (`pg_trigger_depth() > 1`) | CA-6b |
| `partida_nace_en_borrador` (nueva, `BEFORE INSERT`) | Una partida nace `borrador`. Antes, comprobar que ningún flujo inserte partidas ya contabilizadas | CA-6b |
| `partida_al_contabilizar` (cambia) | Admite cuentas **inactivas** solo en `cierre` y `traslado` (M5) | CA-6b |
| `partida_inmutable` (cambia) | No se anula una partida citada por una constancia vigente (H-8) | CA-6b |
| `cierre_de_ejercicio_coherente` (nueva, `BEFORE INSERT`) | Las partidas citadas están `contabilizada`. La de cierre es tipo `cierre` del mismo ejercicio; la de traslado, tipo `traslado` de un ejercicio posterior (H-7) | CA-6b |
| `cierre_de_ejercicio_inmutable` (nueva) | No se borra, salvo en cascada. Solo cambian los datos de anulación, una vez, y nunca con el 13 `definitivo` | CA-6b |
| `ejercicio_con_constancia` (nueva, *constraint trigger* diferido en `periodos` y `cierres_de_ejercicio`) | Al confirmar la transacción: el 13 no está abierto si y solo si hay constancia vigente | CA-6b |

La migración CA-6b **cuenta** los 13 no abiertos sin constancia y lo informa. No los cambia:
- Uno `cerrado` se puede reabrir; la reapertura tolera que no haya constancia.
- Uno `definitivo` cuenta como año cerrado. Sus resultados se presentan en Acumulados (§6.1) y el cierre siguiente los lleva allí, como en el caso C.

### 3.4 Roles de enlace

| Rol | Cambio | Paso |
|---|---|---|
| `resultado_del_ejercicio` | Solo el rubro `resultado_del_ejercicio` | CA-1a |
| `resultados_acumulados`, `ajustes_de_ejercicios_anteriores` | Solo el rubro `resultados_acumulados` | CA-1a |
| `reserva_legal` | Solo el rubro `reservas` | CA-1a |
| `capital_del_propietario` (**nuevo**, opcional) | Solo el rubro `capital`. Sugerido: 3.1.01 en la individual. Cambia el check `enlaces_rol_valido` | CA-6a |
| `retiros_del_propietario` (ya existe) | Se ofrece también solo con Contabilidad | CA-6a |

El contador ya confirmó los rubros de los cuatro primeros roles. Crear, cambiar o quitar el enlace de un rol que usa el cierre **queda en la auditoría**; hoy el alta no se audita (H-15, CA-1a).

### 3.5 Rubro de una cuenta (H-3, CA-1b)

El patrimonio se calcula por rubro, y hoy el rubro cambia sin límite ni rastro (`actualizar-cuenta.ts`). Regla nueva, también al importar:

- **Se rechaza** si la cuenta está enlazada a un rol con rubro fijo, o si tiene líneas en un período no abierto.
- **En los demás casos se permite**, con auditoría. `contabilidad.cuentas` se agrega a `core.recursos_de_auditoria_permanente`.

### 3.6 Permisos (CA-6a)

| Permiso | Qué permite |
|---|---|
| `contabilidad.ejercicios.cerrar` | Revisar y cerrar el año |
| `contabilidad.ejercicios.reabrir` | Reabrir el año cerrado, con motivo |

- Los dos son `soloEmpresa`: soporte no revisa, no cierra ni reabre el año.
- **No se reparten solos** a quien ya tiene `periodos.cerrar` o `periodos.reabrir`. Los da la empresa; un rol con acceso total los recibe.
- La descripción de `periodos.cerrar` pierde «también el período de cierre del ejercicio».
- Ver cifras y partidas exige además `contabilidad.reportes.ver` (H-10). Sin él solo salen los `faltantes`, sin montos, y **no se puede cerrar**: nadie cierra un año que no puede ver.
- `GET /contabilidad/periodos` no lleva montos.

### 3.7 Auditoría

`contabilidad.periodos` y `contabilidad.partidas` ya son permanentes. `contabilidad.periodos` se declara en `recursosSensibles` con `contabilidad.reportes.ver` (CA-1a).

| Acción | Recurso y acción | `anterior` |
|---|---|---|
| Cerrar | `contabilidad.periodos`, `cerrar`, `<empresa>:2027-13` | Revisión, saldos del 13 y constancia |
| Reabrir | `contabilidad.periodos`, `reabrir` | Lo de hoy, la constancia y el id y número de cada partida anulada |
| Anular cierre o traslado | `contabilidad.partidas`, `anular` | Partida con sus líneas (`partidaParaAuditoria`) |

**Excepción escrita:** el cierre y el traslado no pasan por «requiere aprobación», porque el sistema los calcula. El ajuste manual del ISR sí pasa.

## 4. Cerrar el ejercicio

### 4.1 Casos de uso

| Caso | Ruta | Permiso |
|---|---|---|
| `RevisarCierreDeEjercicio` | `POST /contabilidad/ejercicios/:ejercicio/cierre/revision` | `ejercicios.cerrar` |
| `CerrarEjercicio` | `POST /contabilidad/ejercicios/:ejercicio/cerrar` con `{ huella, motivo? }` | `ejercicios.cerrar` y `reportes.ver` |
| `ReabrirEjercicio` | `POST /contabilidad/ejercicios/:ejercicio/reabrir` con `{ motivo }` | `ejercicios.reabrir` |

- Revisar es `POST` porque reprocesa hechos, es decir, escribe (H-11). La ruta mensual, hoy `GET`, se corrige igual en CA-1c.
- Responde `{ faltantes, hallazgos, cifras, partidas, destino, huella, exigeMotivo, puedeCerrar }`. Lo que impide cerrar sale en `faltantes`, no como error. `partidas` es la vista previa.
- La **huella** se calcula después del reproceso. Cubre faltantes, hallazgos, cifras, destino, tipo de persona, regímenes y las dos partidas con tipo, fecha, glosa y líneas (H-13).
- `POST /contabilidad/periodos/:ejercicio/13/cerrar` y `…/13/reabrir` se rechazan siempre (`use_cerrar_ejercicio`, `use_reabrir_ejercicio`). El primero, desde CA-1a.
- **Excel:** es operación; no importa ni exporta.

### 4.2 Reglas que impiden cerrar

Son `ReglaDeNegocioInfringida`. Se revisan con el candado de contabilizar tomado, en este orden:

| Código | Cuándo |
|---|---|
| `contabilidad_sin_iniciar`, `periodo_anterior_al_inicio` | Los de hoy |
| `ejercicio_ya_cerrado` | El 13 no está abierto |
| `ejercicio_sin_terminar` | Hoy es 31 de diciembre de ese año o antes |
| `ejercicio_anterior_sin_cerrar` | Hay un año anterior, desde el inicio, con el 13 abierto |
| `meses_sin_cerrar` | Falta algún mes, de enero (o del inicio) a diciembre. Trae la lista |
| `apertura_sin_armar_para_cerrar` | La apertura no está armada (CT-ORI-i) |
| `partidas_del_cierre_sin_contabilizar` | Hay borradores o partidas por aprobar en el 13 |
| `faltan_enlaces_del_cierre` | `resultado_del_ejercicio`, `resultados_acumulados` o `ajustes_de_ejercicios_anteriores` sin cuenta o con otro rubro; `capital_del_propietario` con otro rubro; o **capital y retiros en la misma cuenta** (H2). Trae la lista |
| `revision_cambio`, `motivo_de_cierre_requerido` | Los de hoy |

El rol de ajustes se exige porque, desde el cierre, las reversas de ese año van a esa cuenta.

**Orden entre años:**
- Cerrar **enero** con diciembre anterior abierto se permite, con aviso: el corte de proveedores se hace en enero o febrero (CT-P4).
- Cerrar **diciembre** exige el año anterior cerrado (`ejercicio_anterior_sin_cerrar`). Así el traslado de un año siempre cae dentro del siguiente (H1).

### 4.3 Hallazgos que no impiden cerrar

Se suman a los de la revisión de hoy: hechos sin partida, cuadraturas, puentes, `apertura_por_regularizar` con saldo (pide motivo), corte de proveedores (aviso) y Cultivos. A los demás módulos se les pregunta por **todo diciembre**, porque el 13 solo cubre el día 31.

| Hallazgo | Nivel |
|---|---|
| Régimen sobre utilidades en algún mes del año, con utilidad y el ISR del año en cero (CT-P13) | Pide motivo |
| Lo mismo, con pérdida: «Puede haber impuesto por gastos no deducibles» (M1) | Aviso |
| Régimen simplificado, pequeño contribuyente o primario: revisar que el impuesto de diciembre esté registrado | Aviso |
| Sin datos fiscales: «No sabemos el régimen. El resultado irá a Resultados acumulados» | Pide motivo |
| Apertura sin los resultados del año, o con ellos en una sola cifra (§8) | Pide motivo |
| Hechos de ese año registrados o reversados en el siguiente, con cuántos y total, y la ayuda de §5.4 | Aviso |
| Individual con capital enlazado y la cuenta de retiros con saldo **acreedor**: no se traslada | Pide motivo |
| Individual con capital enlazado y la cuenta de retiros que no es de patrimonio o no es deudora: no se traslada; enlace a Enlaces contables | Aviso |
| Sociedad con saldo en una cuenta de retiros **de patrimonio**: debe ser cuenta por cobrar al socio o dividendo con acta | Aviso |
| Bases contables y fiscales distintas (`contabilidad.bases_fiscales_y_contables`), solo con marco NIIF para las Pymes y régimen sobre utilidades | Aviso (CA-12) |
| Sociedad con pérdida mayor del 60 % del capital pagado | Pide motivo (CA-14) |

**Cómo se mide el ISR del año:** saldo del rubro «Impuesto sobre la renta» sin la cuenta de `isr_sobre_intereses` (M2). Si `isr_gasto_corriente` no está enlazado, la pantalla lo ofrece.

**Cifras que acompañan** (M3): saldos de Retenciones de ISR por acreditar, Pagos trimestrales de ISR e ISO por acreditar, para que el ajuste no los olvide.

El régimen y el tipo de persona se leen de `libro_de_compras.datos_fiscales_de_empresa` (ya en `usaTablasDe`), con el patrón de `foto-fiscal-de-la-empresa.drizzle.ts`.

### 4.4 Orden dentro de la transacción

1. `inicios.bloquearContabilizacion()`.
2. Asegurar los meses, bloquear la fila del 13 y revisar §4.2. Los borradores se cuentan después de ese bloqueo.
3. Reprocesar, rearmar la revisión y comparar la huella.
4. Contabilizar la partida de cierre.
5. Buscar el primer día abierto, bloquear ese mes (`periodos.bloquearParaEscribir` y `exigirAbierto`, porque `hacerEfectiva` no lo hace; H-12) y contabilizar el traslado.
6. Guardar la constancia.
7. Calcular y guardar los saldos del 13, numerar su Diario, marcarlo `cerrado` y auditar.

`Partida.delSistema` (constructor en el dominio):
- No aplica el tope de 200 líneas ni pide tercero, centro de costo o permiso de cuentas de control.
- Admite cuentas inactivas.
- **Sí exige** cuentas de detalle, de la empresa y solo las previstas.

`AnularPartida` debe tomar el candado de contabilizar **antes** de bloquear la partida; hoy lo hace al revés y puede chocar con el cierre (CA-1a).

## 5. Partidas exactas

### 5.1 Partida de cierre

Fecha 31 de diciembre, mes 13. Glosa: «Cierre del ejercicio 2027».

- Una línea por cuenta de resultados con saldo, por el lado contrario, en orden de código. Sin tercero ni centro: así no se copian lecturas reservadas (P-14).
- Contrapartida, con el cálculo de `ArmadorDeEstados.resultadosSinCerrar`: lo del ejercicio, a `resultado_del_ejercicio`; lo de años anteriores, a `resultados_acumulados`.
- Si ninguna cuenta tiene saldo, no hay partida.

### 5.2 Partida de traslado

Primer día abierto desde el 1 de enero siguiente. Glosa: «Traslado del resultado del ejercicio 2027».

| Empresa | Qué salda | Contra |
|---|---|---|
| Individual con `capital_del_propietario` enlazado | «Resultado del ejercicio», Retiros y lo que el cierre llevó a Acumulados por años anteriores (H4) | Capital, en una línea neta |
| Sociedad, sin datos fiscales, o individual sin ese enlace | Solo «Resultado del ejercicio» | Resultados acumulados |

- **Monto** = saldo al 31 de diciembre **más** el efecto de los traslados de años anteriores (y sus contrarias, en CA-9b) con fecha posterior a ese día. Sin esto, un año cerrado tarde se trasladaría dos veces (H1).
- «Resultado del ejercicio» salda **todas** las cuentas de ese rubro, no solo la enlazada.
- **Retiros** se salda solo si es una cuenta distinta de la de capital, de rubro `capital` o `aportes_para_futuras_capitalizaciones`, de naturaleza deudora y con saldo deudor.
- Los retiros hechos en enero o después no entran. Si todo está en cero, no hay partida.

### 5.3 Casos con cifras

**A. Finca individual, régimen primario, inicio 1 de febrero de 2027.** Apertura con capital de 500,000 y los resultados de enero.

| Partida | Debe | Haber |
|---|---|---|
| Cierre | Ventas 600,000 | Costo 330,000; Gastos 120,000; Impuesto 9,000; Resultado 141,000 |
| Traslado | Resultado 141,000 | Retiros 80,000; Capital 61,000 |

**A2. La misma con pérdida** (ventas 400,000, impuesto 6,000). Capital final: 364,000.

| Partida | Debe | Haber |
|---|---|---|
| Cierre | Ventas 400,000; Resultado 56,000 | Costo 330,000; Gastos 120,000; Impuesto 6,000 |
| Traslado | Capital 136,000 | Resultado 56,000; Retiros 80,000 |

**B. Sociedad, régimen sobre utilidades.** Capital 1,000,000 y acumulados 100,000. El ISR de 80,000 supone 20,000 de gastos no deducibles (320,000 × 25 %).

| Partida | Debe | Haber |
|---|---|---|
| ISR (ajuste manual en el 13) | Gasto de ISR 80,000 | Pagos trimestrales 50,000; ISR por pagar 30,000 |
| Cierre | Ventas 2,000,000; Intereses 10,000 | Costos 1,200,000; Gastos 500,000; ISR 80,000; ISR sobre intereses 1,000; Resultado 229,000 |
| Traslado | Resultado 229,000 | Acumulados 229,000 |

La reserva legal (11,450) y el dividendo van a mano el día de la asamblea.

**C. Apertura del 1 de enero de 2027 con cuentas de 2026** (ventas 50,000 y gastos 35,000). En 2027: ventas 300,000 y gastos 210,000.

| Partida | Debe | Haber |
|---|---|---|
| Cierre | Ventas 350,000 | Gastos 245,000; Resultado 90,000; Acumulados 15,000 |
| Traslado, individual con capital enlazado | Resultado 90,000; Acumulados 15,000 | Capital 105,000 |
| Traslado, sociedad | Resultado 90,000 | Acumulados 90,000 |

**D. Año sin ingresos ni gastos.** Sin partida de cierre; la constancia guarda resultado 0. Con retiros de 5,000 en una individual: Debe Capital 5,000 / Haber Retiros 5,000.

**E. Año cerrado tarde (H1).** Sobre el caso A, el traslado de 2027 quedó en 2029. En 2028 hubo ganancia de 100,000 y retiros de 20,000. El traslado de 2028 es Debe Resultado 100,000 / Haber Retiros 20,000 y Capital 80,000. Capital final: 641,000.

### 5.4 Ayuda: una factura de 2027 que se registra en 2028

No se ajusta a mano contra Proveedores: es cuenta de control y el gasto quedaría dos veces (H3). La pantalla explica **las dos** partidas manuales:

| Partida | Debe | Haber |
|---|---|---|
| Automática de la factura, 2028 | Gastos 5,000 | Proveedores 5,000 |
| Ajuste a mano, 13 de 2027 | Gastos 5,000 | Gastos acumulados por pagar 5,000 |
| Contraria a mano, 2028 | Gastos acumulados por pagar 5,000 | Gastos 5,000 |

El gasto queda en 2027 y suma 0 en 2028. El IVA no se toca. La reversa de una compra de 2027 hecha en 2028 antes del cierre se queda en 2028; si es importante, se corrige con el mismo par invertido.

## 6. Reportes

### 6.1 Regla nueva del balance (CA-4)

En `balance-general.ts`, `inventario.ts` y `armador-de-estados.ts`:

- **Resultado del ejercicio** = resultados del año del corte aún sin cerrar + lo que llevaron a esa cuenta, en ese mismo año, la partida `cierre` y una apertura posterior al 1 de enero.
- **Resultados acumulados** = sus cuentas + resultados de años anteriores sin cerrar + **todo lo demás** que tenga la cuenta «Resultado del ejercicio».

Hace falta una consulta nueva: el saldo de las cuentas de ese rubro por esas dos clases de partida, del 1 de enero al corte.

En `balanceAlInicio` (columna inicial de cambios en el patrimonio), lo que una apertura posterior al 1 de enero carga en «Resultado del ejercicio» también es resultado del ejercicio, no Acumulados (H6).

### 6.2 El mismo balance antes y después (caso A)

| Patrimonio | 31-dic-2027, sin cerrar | 31-dic-2027, cerrado | 1-ene-2028, con traslado | 1-ene-2028, sin traslado aún |
|---|---|---|---|---|
| Capital, menos retiros | 420,000 | 420,000 | 561,000 | 420,000 |
| Resultados acumulados | 0 | 0 | 0 | 141,000 |
| Resultado del ejercicio | 141,000 | 141,000 | 0 | 0 |
| **Total** | **561,000** | **561,000** | **561,000** | **561,000** |

### 6.3 Efecto en cada reporte

| Reporte | Qué cambia |
|---|---|
| Balance general, comparativos, Libro de Inventarios y cambios en el patrimonio | Regla §6.1 |
| Estado de resultados, Mayor y Diario | Nada |
| Flujo de efectivo | No entra una partida cuyas líneas son todas de patrimonio (traslado, reserva legal) |
| Balance de comprobación, pantalla y Excel | Opción «Antes del cierre» / «Después del cierre», visible si el año del corte está cerrado. Por omisión, después. «Antes» excluye solo el cierre **de ese año**. El encabezado del Excel lo dice |
| Auxiliar por tercero | Excluye las partidas `cierre`. En cuentas de resultados, el saldo inicial no arrastra años ya cerrados |
| «Líneas sin tercero» | Excluye `cierre` y `traslado` |
| Marco contable del año | `traslado` no cuenta en `hayPartidasDesde`; si no, impediría elegir el marco de 2028 |

**Balance de comprobación del caso A al 31 de diciembre:** 1,100,000 por lado antes del cierre y 641,000 después.

### 6.4 Impresión en definitivo

| Regla | Código | Paso |
|---|---|---|
| Hasta que exista el cierre anual, ningún libro se imprime en definitivo con el 13 (H-1). La copia sí | `cierre_anual_no_disponible` | CA-1a |
| Estados Financieros que lleguen a diciembre se piden hasta el 13, y el 13 debe estar cerrado con constancia. No se pide solo el 13 | `estados_del_anio_hasta_el_cierre` | CA-10 |
| Mayor y Estados Financieros de un año exigen cerrado el año anterior, porque arrastran sus saldos | `ejercicio_anterior_sin_cerrar_para_imprimir` | CA-10 |
| El Diario se imprime sin cerrar el año anterior solo con **confirmación expresa**: «El cierre de 2027 quedará en folios posteriores. Lo correcto es cerrar 2027 y luego imprimir enero» | `confirme_diario_antes_del_cierre` | CA-10 |

Desde febrero, la tarjeta del cierre recuerda: «Cierre 2027 antes del 31 de marzo para no atrasar los libros» (M7).

Mientras no exista CA-8 no se imprimen en definitivo el Libro de Inventarios ni los Estados Financieros con el 13. No afecta a empresas que empiezan en 2027, que lo necesitan a partir de enero de 2028.

## 7. Reabrir el ejercicio

### 7.1 Regla vigente (CA-9a)

Con motivo, en una transacción:

1. El 13 está `cerrado`, no `definitivo`, y es el **último período no abierto** (CT-P11). Si hay meses de 2028 cerrados, se reabren antes, uno por uno.
2. Se anula la constancia.
3. Se quitan los saldos y números de Diario del 13 y se reabre.
4. Se anulan la partida de cierre y el traslado. El mes del traslado siempre está abierto, porque no puede haber meses posteriores cerrados.

Al terminar, la pantalla lista las reversas de hechos de 2027 que fueron a «Ajustes de ejercicios anteriores» mientras el año estuvo cerrado. Si el contador corrige el 13 sin quitarlas, contarían dos veces (M4).

Volver a cerrar crea partidas y constancia nuevas.

**Ejemplo (caso A).** Se cerró en febrero de 2028, con enero cerrado; el traslado quedó el 1 de febrero. Aparece un gasto de 5,000. Se reabren enero y luego 2027:

| Partida | Debe | Haber |
|---|---|---|
| Ajuste, 13 de 2027 | Gastos 5,000 | Gastos acumulados por pagar 5,000 |
| Cierre nuevo | Ventas 600,000 | Costo 330,000; Gastos 125,000; Impuesto 9,000; Resultado 136,000 |
| Traslado nuevo, 1-ene | Resultado 136,000 | Retiros 80,000; Capital 56,000 |

Patrimonio: 500,000 + 136,000 − 80,000 = **556,000**.

### 7.2 Excepción (CA-9b, solo si el dueño dice que sí)

Reabrir el 13 con meses posteriores cerrados. No se crea una variable para encenderla. Requisitos:

| Punto | Regla |
|---|---|
| Año posterior cerrado | Lo impide (`ejercicio_siguiente_cerrado`) |
| Mayor, Inventarios o Estados Financieros impresos de un año posterior | Lo impiden (`libros_siguientes_impresos`), **también si esa impresión se anuló y no se reemplazó** (H-5) |
| Mes del traslado cerrado | Se hace la contraria en el primer día abierto, con glosa fija del sistema y el motivo completo en la auditoría. Admite cuentas inactivas (H-14). «Anular o contraria» se decide con ese mes bloqueado |
| Contraria del traslado | No se anula ni reversa a mano: el veto y `partida_inmutable` cubren toda partida cuyo `reversa_de_id` apunte a un `cierre` o `traslado` (H-2). Lleva su propia entrada de auditoría |
| Auditoría de `reabrir` | Agrega los meses posteriores cerrados y las impresiones afectadas |
| Aviso | «Los balances de los meses de 2028 ya cerrados pueden cambiar» |

## 8. Lo que conviene antes de enero de 2027

### 8.1 Aviso de apertura (CA-2)

Sale en la vista previa de la apertura y en la revisión de cada mes. En los meses es aviso; en el cierre anual, los dos primeros casos piden motivo.

| Caso | Texto |
|---|---|
| Empieza después del 1 de enero y no trae resultados | «La contabilidad empieza el 1 de febrero y la apertura no trae ventas ni gastos de enero. Si la empresa ya trabajaba en enero, agréguelos: sin ellos, la ganancia del año saldrá incompleta. Si empezó a trabajar ese día, no haga nada.» |
| Empieza después del 1 de enero y trae la ganancia en «Resultado del ejercicio» | «La apertura trae la ganancia de enero en una sola cifra. Agregue el detalle de ventas y gastos: la declaración anual lo necesita.» |
| Empieza el 1 de enero y trae ventas o gastos | «Esas ventas y gastos son del año anterior. Lo normal es cargarlos ya sumados a Capital o a Resultados acumulados.» |

### 8.2 Cuentas sugeridas (CA-3)

**CA-3a, para los dos juegos, antes de enero:** 2.1.29 **Gastos acumulados por pagar** (rubro Otras cuentas por pagar, flujo Operación).

**CA-3b, antes de la primera sociedad o empresa sobre utilidades.** Segundo juego en `C/sugeridos/`, con su Excel y su hoja de firma:

| Para | Cuentas |
|---|---|
| Sociedad | 3.1.01 Capital pagado; 3.1.02 Aportes para futuras capitalizaciones; 3.1.04 **Reserva legal**; 2.1.26 Dividendos por pagar; 2.1.27 Retención sobre dividendos por pagar; 1.1.30 Cuentas por cobrar a socios; 2.1.28 Cuentas por pagar a socios |
| Régimen sobre utilidades, cualquier persona | 1.1.31 Pagos trimestrales de ISR; 1.1.32 ISO por acreditar |

- **Enlaces de sociedad:** `reserva_legal`, los dos de socios y `retiros_del_propietario` a **1.1.30**. Inventarios manda allí la salida «retiro del dueño» sin mirar el tipo de persona; sin enlace, ese hecho falla (H5). Sin `aportes_del_propietario` ni `capital_del_propietario`.
- **Flujo en sociedades:** 3.1.03, 2.1.26 y 2.1.27 llevan **Financiamiento**; si no, un dividendo decretado y no pagado movería la operación. 3.1.07 sigue en Operación.

## 9. Pantallas

En **Cierre de mes**, para alguien sin contabilidad. `ListarPeriodos` agrega `ejercicioPorCerrar` y `ejercicioReabrible`.

**Tarjeta «Cerrar el año 2027».** Sale desde el 1 de enero siguiente mientras el año no esté cerrado: «Al terminar el año se deja lista la ganancia o pérdida y se empieza el nuevo en cero. Hágalo cuando su contador haya revisado los números y antes de declarar el impuesto sobre la renta.» Botón: **Revisar el año**.

**Página «Cierre del año 2027»**, en tres partes:

1. **Lo que falta antes de cerrar.** Cada renglón lleva marca, texto y enlace a donde se arregla.

   | Texto | Enlace |
   |---|---|
   | Faltan meses por cerrar: noviembre y diciembre | Cierre de mes |
   | La apertura no está armada | Inicio de la contabilidad |
   | Hay 2 partidas del cierre sin contabilizar | Partidas, filtradas |
   | Falta decir qué cuenta recibe la ganancia del año | Enlaces contables |
   | Los retiros y el capital usan la misma cuenta | Enlaces contables |
   | No se ha registrado el impuesto sobre la renta del año | Nueva partida de ajuste, 31 de diciembre |
   | 3 facturas de 2027 se registraron en 2028 (Q4,200) | La lista, con la ayuda de §5.4 |

2. **Cómo terminó el año.** Ingresos, costos y gastos, impuesto, impuestos por acreditar y «Ganancia del año: Q141,000» o «Pérdida del año». Siempre dice el destino:
   - Individual con capital enlazado: «Usted retiró Q80,000. Su capital sube Q61,000. Así lo definió en Enlaces contables.»
   - Individual sin ese enlace: «La ganancia irá a Resultados acumulados. Si la quiere en su capital, elija la cuenta en Enlaces contables.»
   - Sociedad: «La ganancia irá a Resultados acumulados.»
3. **Partidas que se harán.** Plegado: «Ver las partidas (para su contador)».

**Botón «Cerrar el año»**, deshabilitado mientras falte algo. Confirmación: «Se cierra 2027 y no se podrán registrar partidas de ese año. Si aparece algo, puede reabrirlo con un motivo mientras no haya cerrado meses de 2028 ni impreso los libros.» Con CA-9b se quita lo de los meses de 2028.

**Año cerrado.** Resultado (solo con `reportes.ver`), fecha, enlaces a las dos partidas, balance de comprobación «antes del cierre» y **Reabrir el año**.

**Reabrir.** «Se deshace el cierre de 2027 y tendrá que cerrarlo otra vez. Si ya presentó la declaración anual del impuesto sobre la renta, consulte a su contador antes: quizá deba rectificarla.»

También se corrigen dos textos: el de definitivo de `exigir-meses-abiertos.ts` («porque se imprimió…») y el de tardíos («con ese ejercicio ya cerrado», falso si solo cerró diciembre).

## 10. Pruebas

| # | Caso | Se espera |
|---|---|---|
| 1 | A, A2, B, C (individual y sociedad), D y E | Las partidas de §5.3, exactas |
| 2 | Balance de A | Las cuatro columnas de §6.2 |
| 3 | A sin traslado aún, con ventas de 10,000 en febrero de 2028 | Capital 420,000; Acumulados 141,000; Resultado 10,000; total 571,000, igual tras el traslado |
| 4 | Flujo de 2028 con el traslado y una venta al contado de 10,000 | Operación 10,000; financiamiento 0 |
| 5 | Dividendo decretado y no pagado en una sociedad | Efecto cero en el flujo |
| 6 | Balance de comprobación de A | 1,100,000 antes y 641,000 después. En 2028, «antes» conserva el cierre de 2027 |
| 7 | Reapertura de §7.1 | Patrimonio 556,000; dos constancias, una anulada |
| 8 | Cada código de §4.2, y cerrar diciembre con el año anterior abierto | Rechazo sin dejar nada escrito |
| 9 | Cerrar enero con diciembre anterior abierto | Cierra, con aviso |
| 10 | ISR en cero con utilidad; con pérdida; cambio de régimen a mitad de año | Pide motivo; aviso; pide motivo |
| 11 | Retiros igual a Capital; retiros con saldo acreedor; dos cuentas de rubro «Resultado del ejercicio» | Impide; pide motivo y no lo toca; salda las dos |
| 12 | Apertura con la ganancia ya neta | Resultado del ejercicio en la columna inicial; constancia con esa cifra aparte |
| 13 | 250 cuentas con saldo, una inactiva y otra que pide tercero | Cierra. Medir el tiempo contra el `lock_timeout` de 5 s |
| 14 | SQL directo con el rol de la aplicación: insertar un 13 cerrado, borrar un período, cerrar el 13 sin constancia, `cierre` en mes 5, insertar un `cierre` contabilizado, segundo cierre, borrar la constancia, constancia con partida ajena, anular el traslado vigente | Todo falla |
| 15 | RLS | Otra empresa no ve ni escribe la constancia |
| 16 | Dos cierres a la vez; anular a mano mientras se cierra | Uno cierra y el otro recibe `ejercicio_ya_cerrado`; termina bien u «ocupado», nunca a medias |
| 17 | Borrador `cierre` anterior a CA-1a | No se contabiliza ni se aprueba; se puede eliminar |
| 18 | Cambiar el rubro de una cuenta enlazada, o con líneas en un período cerrado | Rechazo; en los demás casos, auditoría |
| 19 | Permisos | Sin `reportes.ver` no salen montos ni se cierra; `periodos.reabrir` no reabre el año; soporte no revisa, cierra ni reabre |
| 20 | Salida «retiro del dueño» en una sociedad; factura tardía con sus tres partidas | Va a 1.1.30; gasto de 5,000 en 2027 y 0 en 2028 |
| 21 | Hecho de 2027 anulado después del cierre | Va a ajustes de ejercicios anteriores |
| 22 | CA-9b: contraria del traslado, anularla a mano, motivo de 500 caracteres, H1 por reapertura, impresión posterior anulada | Según §7.2 |
| 23 | CA-14: pérdida de 610,000 y de 600,000 con capital pagado de 1,000,000 | Pide motivo; no |

Se adaptan `contabilidad-mayor-por-periodo.api.prueba.ts` (cierre con SQL directo) y `C/pruebas/escenario-de-impresion.soporte.ts` (13 cerrado sin partida).

## 11. Pasos (un commit cada uno)

| Paso | Contenido | Cuándo |
|---|---|---|
| **CA-1a** | `cierre` deja de ser manual, con su veto; no se cierra el 13 por la ruta mensual ni se imprime en definitivo; checks; rubros de cuatro roles; auditoría del alta de enlaces; `recursosSensibles`; orden de bloqueo en `AnularPartida` | **Hecho** (2026-12-28) |
| **CA-1b** | Límite y auditoría al cambiar el rubro de una cuenta | **Hecho** (2026-12-28) |
| **CA-1c** | La revisión mensual pasa de `GET` a `POST` | **Hecho** (2026-12-28) |
| **CA-2** | Avisos de apertura (§8.1) | **Hecho** (2026-12-28) |
| **CA-3a** | Cuenta 2.1.29 en la nomenclatura sugerida | **Hecho** (2026-12-28) |
| CA-3b | Cuentas sugeridas de sociedad y de utilidades | Antes de la primera sociedad o empresa sobre utilidades |
| **CA-4** | Lectura: balance, inventario, patrimonio, flujo, auxiliar y líneas sin tercero | **Hecho** (2026-12-28) |
| **CA-5** | Balance de comprobación antes y después, con Excel y selector | **Hecho** (2026-12-28) |
| **CA-6a** | Migración: constancia, tipo `traslado`, rol nuevo, único, permisos; marco contable | **Hecho** (2026-12-28) |
| **CA-6b** | Disparadores de §3.3 | **Hecho** (2026-12-28) |
| **CA-7** | Dominio puro: armar las dos partidas, con los casos de §5.3 | **Hecho** (2026-12-28) |
| **CA-8** | Revisar y cerrar el ejercicio; diciembre exige el año anterior cerrado; se levanta el bloqueo de impresión de CA-1a | **Hecho** (2026-12-28) |
| **CA-9a** | Reabrir con la regla vigente. **Se publica junto con CA-8** | **Hecho** (2026-12-28) |
| **CA-10** | Reglas de impresión y textos | **Hecho** (2026-12-28) |
| **CA-11** | Pantallas, y QA en el navegador, también a 390 px | **Hecho** (2026-12-28) |
| **CA-12** | Aviso de bases contables y fiscales distintas | **Hecho** (2026-12-28) |
| **CA-DET** | Detalles de CA-8 a CA-12 y las pruebas que faltaban | **Hecho** (2026-12-28) |
| **CA-DET-2** | Puntos 1 y 2 del dictamen de estados e impreso: flujo con apertura a mitad de año, notas y plantilla del libro impreso | **Hecho** (2026-12-28) |
| **QA-19-R** | Arreglos de la prueba de punta a punta del cierre anual (`QA-19.md`) | **Hecho** (2026-12-28) |
| **CA-DET-3** | «Antes de febrero de 2027» del dictamen de estados e impreso: avisos del mes, depósitos, mensajes de día común y de medio asueto, y 390 px (sin C6, C8 ni la firma del contador) | **Hecho** (2026-12-28) |
| CA-13 | Marcar el año definitivo sin imprimir (`cierre_de_ejercicio`), con permiso propio | Antes de la primera declaración anual de 2028 |
| CA-14 | Aviso de pérdida mayor del 60 % del capital pagado | Antes del primer cierre de una sociedad |
| CA-9b | Excepción de §7.2 | **No se programa:** el dueño decidió reabrir mes a mes |

- **Dependencias:** CA-6b después de CA-6a; CA-7 después de CA-6a; CA-8 después de CA-4, CA-6b y CA-7; CA-9a a CA-12 después de CA-8. Los demás pasos hasta CA-5 son independientes entre sí.
- **Tope:** septiembre de 2027, ensayado con una copia de datos reales. Las fincas con servidor propio deben recibir la versión antes de diciembre.
- **CA-14:** pérdida = Acumulados más Resultado del año, si el neto es pérdida. Capital pagado = rubro Capital sin las cuentas enlazadas a aportes, retiros y puente de apertura. El porcentaje va con vigencia. Las reservas se muestran aparte.

**Fuera de este diseño, arreglo pequeño aparte (hecho el 2026-12-28):** `regenerar-periodo.ts` y `cancelar-aperturas.ts` guardaban la auditoría sin `partidaParaAuditoria`, y podía quedar el tercero de un embargo (P-14). Las entradas ya guardadas no se cambian.

### CA-1 a CA-3a: cómo quedó (2026-12-28)

Migraciones de Contabilidad `0039` (check de la partida de cierre en el 13), `0040` (un período solo queda definitivo desde cerrado) y `0041` (`contabilidad.cuentas` en la auditoría permanente).

Decisiones al programar:

- **Borrador de tipo `cierre`:** solo se elimina o se devuelve. El servidor rechaza editarlo, enviarlo, aprobarlo, contabilizarlo, anularlo y reversarlo.
- **Impresión en definitivo:** hasta CA-8 se rechaza cualquier libro cuyo rango incluya el 13, también Inventarios. La copia sí se imprime.
- **Rubro:** cualquier rol enlazado que restrinja rubros impide el cambio, aunque admita también el nuevo. «Mes cerrado» es tener partidas contabilizadas en un período que no está abierto.
- **Avisos de apertura:** cuentan las partidas de apertura no anuladas, también en borrador; salen en los meses del año en que empieza la contabilidad. Quien empieza en enero después del día 1 recibe el de mitad de año.
- **Cuentas sugeridas:** los Excel son la «Propuesta 3», con 137 cuentas.

Pendiente:

- El motivo que piden los dos primeros avisos en el cierre anual va con CA-7 y CA-8.
- La pantalla de cuentas no adelanta que el rubro está fijo: lo dice el mensaje al guardar.
- Si el contador reversa su partida de apertura y escribe otra, las dos cuentan para el aviso.
- El contador de la finca todavía no firma la «Propuesta 3».


### CA-4 y CA-5: cómo quedó (2026-12-28)

Sin migraciones.

Decisiones al programar:

- **Lo del año sin cerrar** es el resultado del año sin la partida de cierre menos lo que esa partida llevó a «Resultado del ejercicio»; lo de años anteriores, el saldo de las cuentas de resultados menos eso. Así un cierre que salda también años anteriores (caso C) no cambia el balance.
- **Sin cierre, todo igual.** La regla de §6.1 y la del flujo solo rigen si hay una partida de cierre contabilizada hasta el corte (en el flujo, hasta el fin del rango). Así una empresa que nunca ha cerrado lee sus cuentas como antes, aunque haya movido a mano «Resultado del ejercicio» o su apertura del 1 de enero la traiga.
- **Columna inicial de cambios en el patrimonio:** la regla se enciende según el fin del ejercicio que se pide, no según el día anterior.
- **Libro de Inventarios:** la cuenta «Resultado del ejercicio» muestra solo lo del año, y lo demás sale en la línea «Resultados de ejercicios anteriores sin trasladar».
- **Auxiliar por tercero:** el cierre se excluye solo en las cuentas de resultados, que además no arrastran los años cerrados antes del rango; el saldo del Mayor con que se compara se mide igual. En las de balance no se excluye, para que sigan cuadrando con el Mayor.
- **Año cerrado**, mientras no exista la constancia: tiene partida de cierre contabilizada; en el balance de comprobación, además, con fecha dentro del corte. Un año sin ingresos ni gastos no ofrece «Antes del cierre», porque no habría diferencia.

Pendiente:

- CA-6a: al crear el tipo `traslado`, excluirlo también de las líneas sin tercero (hoy solo sale `cierre`) y de `hayPartidasDesde`.
- CA-6a a CA-8: cuando exista la constancia, decidir si «año cerrado» y la regla de §6.1 se leen de ella.
- Las pruebas escriben la partida de cierre con SQL del dueño de la base; CA-8 las puede hacer con la ruta real.
- Falta verlo en el navegador (CA-11).

### CA-6 y CA-7: cómo quedó (2026-12-28)

Migraciones de Contabilidad `0042` (constancia, tipo `traslado`, rol `capital_del_propietario`, partida de cierre única) y
`0043` (disparadores de §3.3). Antes se comprobó que ningún flujo inserta partidas ya contabilizadas ni períodos que no
nazcan abiertos.

Decisiones al programar:

- **Permisos** `contabilidad.ejercicios.cerrar` y `.reabrir`: en preparación hasta CA-8, y de la empresa (`soloEmpresa`).
- **Capital del propietario:** opcional. La nomenclatura sugerida lo enlaza a 3.1.01; los Excel pasan a «Propuesta 4».
  Retiros del propietario se ofrece también solo con Contabilidad.
- **«Año cerrado» y la regla de §6.1** se siguen leyendo de la partida de cierre, no de la constancia: la base garantiza
  que con constancia la partida está contabilizada, y así se lee igual un año definitivo sin constancia.
- **Constancia y 13:** la revisión diferida de `periodos` solo corre cuando el 13 se abre o se deja de abrir, para que un
  13 que ya estaba cerrado sin constancia pueda reabrirse o quedar definitivo. El recuento de la migración `0043` queda en
  el registro de PostgreSQL (`RAISE WARNING`).
- **`Partida.delSistema`** es la función `partidaDelSistema` (`C/dominio/partida-del-sistema.ts`), como la de apertura.
  Admite solo resultados y sus dos contrapartidas en el cierre, y solo patrimonio en el traslado.
- **Dominio del cierre:** `armarCierreDeResultados`, `armarTraslado` y `situacionDeRetiros` (`C/dominio/cierre/`). Quien
  las llama entrega, en el saldo del resultado y de los retiros, lo del 31 de diciembre **más** los traslados posteriores.

Pendiente:

- CA-8: reunir esos saldos, pedir motivo o avisar según `situacionDeRetiros`, impedir capital y retiros en la misma cuenta
  y contabilizar con `hacerEfectiva` sin pasar por `revisar`, que rechaza cuentas inactivas. Los errores de la revisión
  diferida salen al confirmar la transacción: deben quedar como rechazo entendible.
- CA-11: el cliente todavía no tiene el nombre del tipo `traslado` en partidas y reportes, ni ayuda del rol nuevo.
- El contador de la finca firma la «Propuesta 4», no la 3.

### CA-8, CA-9a y CA-10: cómo quedó (2026-12-28)

Migración de Contabilidad `0044` (huecos de la base). Rutas: `POST /contabilidad/ejercicios/:ejercicio/cierre/revision`,
`/cerrar` y `/reabrir`. Los permisos `ejercicios.cerrar` y `.reabrir` **siguen en preparación** hasta CA-11, así que nadie
llega a las rutas todavía.

Decisiones al programar:

- **Huecos de la base:** no se reabre ni se crea un mes de un año con el 13 no abierto; la llave de un período no cambia;
  la constancia nace vigente, cita la partida de cierre si la hay (sin ella, nada de años anteriores) y no repite el
  traslado de otra; un traslado contabilizado solo se anula si lo cita una constancia anulada. El servidor traduce esos
  rechazos a `cierre_anual_protegido`.
- **Partida de cierre sin constancia** (no existe ninguna hoy): no se cuenta al calcular y el cierre la anula, con
  auditoría, antes de asentar la suya. El hallazgo que lo avisaría en la revisión no se hizo.
- **Sin `reportes.ver`** la revisión solo trae los faltantes, sin huella. La reapertura lista las reversas sin montos.
- **Avisos del 13:** los módulos responden los de diciembre. Se agregó el aviso de apertura del 1 de enero con solo la
  ganancia del año anterior en «Resultado del ejercicio».
- **Impresión:** que el 13 esté cerrado basta para saber que hay constancia (lo garantiza la base). La confirmación del
  Diario se pide después de comprobar los meses cerrados. La pantalla pregunta con el mensaje del servidor y reintenta con
  `confirmaDiarioAntesDelCierre`.
- **Lista de períodos:** trae `ejercicioPorCerrar` y `ejercicioReabrible` para las pantallas.
- **Orden entre años:** cerrar diciembre exige el año anterior cerrado; cerrar enero con diciembre anterior abierto avisa
  (`diciembre_anterior_abierto`).

Pendiente:

- CA-11: pantallas de revisar, cerrar y reabrir; nombre del tipo `traslado`; publicar los permisos; el recordatorio desde
  febrero de §6.4; ofrecer el enlace de ISR como gasto corriente; que Estados Financieros proponga «hasta el 13».
- Las cifras de pagos trimestrales de ISR e ISO por acreditar no salen: no tienen rol de enlace.
- La base no obliga a que `resultado` de una constancia sin partida de cierre sea cero (caso de §5.1 en que se compensa).
- No hay prueba de tiempo del cierre con 250 cuentas.
- Cambiar `app.empresa_id` dentro de una transacción sigue como en `restos/CA-4-a-7.md`.

### CA-11 y CA-12: cómo quedó (2026-12-28)

Sin migraciones. Ruta nueva `GET /contabilidad/ejercicios/:ejercicio/cierre` (`periodos.ver`): cómo quedó el año, con
sus partidas; el resultado solo con `reportes.ver`. La revisión responde además `tipoDePersona` y `enCapital` para decir
el destino. Los permisos `ejercicios.cerrar` y `.reabrir` quedan publicados.

Decisiones al programar:

- **Pantallas:** tarjeta «Cerrar el año» en Cierre de mes (solo con el permiso de cerrar) y página «Cierre del año»
  (`/contabilidad/cierre/:ejercicio`). El período 13 de la lista ya no se reabre ni regenera como un mes: lleva a esa
  página.
- **Reabrir, mes a mes** (decisión del dueño): con meses posteriores cerrados no se ofrece el botón; se listan los que
  hay que reabrir antes, del más reciente al más antiguo, o se dice que ya no se puede porque alguno se imprimió. La
  confirmación de cerrar lo explica y el texto de reabrir un mes también.
- **Impuesto sin registrar:** ofrece la partida de ajuste del 31 de diciembre (abre en el período 13) y Enlaces
  contables, con la pregunta «¿No tiene cuenta para el impuesto?»; no se comprueba si ya está enlazada.
- **Plazo de los libros:** desde febrero recuerda el 31 de marzo; después, dice que ya van atrasados.
- **Estados Financieros** proponen «hasta el período 13» si estaba puesto diciembre.
- **Bases distintas (CA-12):** pregunta solo si algún mes del año estuvo en el régimen sobre utilidades y el marco del
  año es NIIF para las PYMES; es aviso, dice cuántos bienes difieren, sin montos, y no nombra módulos.

Probado en un navegador sin ventana a 390 px en modo oscuro (tarjeta, faltantes, revisión, confirmación, año cerrado,
balance antes del cierre, reapertura, enlaces a partidas), sin desplazamiento de lado ni errores de consola, y la
revisión a 1280 px en modo claro. El aviso de CA-12 no se probó en el navegador: lo cubren pruebas unitarias.

Pendiente:

- La ayuda de §5.4 es un ejemplo en palabras; «Ver las partidas» lleva a todas las del año siguiente, no solo a las que
  cuenta el aviso.
- Las reversas que muestra la reapertura se ven hasta salir de la página (quedan en la auditoría).
- Los avisos de la revisión mensual que se repiten en el año siguen con su redacción técnica (fechas `2026-01`, artículo
  del Código Tributario).

### CA-DET: cómo quedó (2026-12-28)

Sin migraciones, permisos ni rutas nuevas. La lista de períodos trae `mesPendienteAnterior`, la revisión del año la cifra
`resultado_de_anios_anteriores` y la glosa de las reversas puede venir nula.

Decisiones al programar:

- **Sin ver reportes** no se afirma que el año esté listo: se dice que no hay pendientes de meses, apertura y enlaces y
  que faltan los avisos.
- **Sin ganancia ni pérdida:** «No hay ganancia ni pérdida que trasladar».
- **Reversas:** sin `partidas.ver` salen como «Anulación» con su fecha, sin enlace ni glosa.
- **Sin datos fiscales:** enlace a la ficha de la empresa (`empresas.editar`), solo si el módulo que registra los datos
  fiscales está activo. **Impuesto de diciembre:** las partidas de diciembre y la partida de ajuste del 31.
- **Diciembre saltado:** Cierre de mes muestra una segunda tarjeta, «Quedó abierto un mes anterior», con el mes abierto
  más antiguo anterior al último cerrado; el siguiente mes se sigue ofreciendo.
- **Enero con el 13 cerrado y sin imprimir:** el Diario y el Mayor piden la confirmación (mismo código y marca), después
  de comprobar el orden del libro. Los Estados Financieros no, porque incluyen el 13.
- **Caso C:** la cifra de años anteriores sale entre las del año y queda guardada con el cierre.
- **Registrado en el año siguiente:** no cuentan la partida que ya tiene reversa ni la reversa de otra registrada también
  después. La reversa de una partida del año sí cuenta.

Pruebas nuevas por la ruta real: §7.1 (556,000), caso C sin y con capital enlazado, fallo al cerrar el 13 sin nada
escrito, anular mientras se cierra y bases distintas con Activos fijos.

Pendiente:

- La lista de reversas de la reapertura (`reversasEnAjustes`) sigue mostrando las dos de una pareja que se anula.
- Las pantallas tocadas no se probaron en el navegador.
- Siguen CA-13 y CA-14, y los demás restos de `restos/CA-8-a-12.md` que no son de este paso.

### QA-19-R: cómo quedó (2026-12-28)

Informe y estado de cada fallo en `QA-19.md`. Decisiones:

- La revisión de un mes trae `faltantes`: diciembre con el año anterior abierto lo dice con su enlace, sin botón de cerrar ni motivo.
- «Ajustes de ejercicios anteriores» pasa a **Hace falta**, porque §4.2 la exige para cerrar el año.
- El aviso del corte de proveedores solo sale al cerrar diciembre, no en la revisión del año.
- Los pasos para reabrir un año solo se le explican a quien puede reabrirlo.
- El año cerrado vuelve a decir a dónde fue la ganancia o pérdida.

Pendiente: el monto que subió el capital en el año ya cerrado, el flujo de efectivo con apertura a mitad de año (C6, para el contador), el orden del libro impreso de Estados Financieros (C8) y ver C2 en un navegador a 390 px.

### CA-DET-2: cómo quedó (2026-12-28)

Sale del dictamen `DICTAMEN-ESTADOS-E-IMPRESION.md` (puntos 1 y 2). Sin migración.

> **Respuesta del representante del usuario (2026-12-28)**
> 1. **Rubros en cero.** El impreso del Libro de Estados Financieros (definitivo y copia) omite los rubros en cero en ambos
>    períodos; los totales, subtotales y utilidades salen siempre. Se configura por empresa y viene encendido. No cambia la
>    pantalla, el Excel, el Libro de Inventarios ni lo ya impreso. Motivo: recomendación del contador, ahorra folios y no
>    altera las sumas.
> 2. **Resultados de una apertura a mitad de año.** El estado de resultados los conserva en todo rango que contenga la
>    apertura, con una nota del monto y la fecha en pantalla, Excel e impreso. No es configurable: sigue el dictamen del
>    2026-11-30 y mantiene el cuadre con el balance. La apertura del 1 de enero no cambia.

El dueño puede revisar y cambiar ambas; la 2 requeriría otro dictamen del contador.

Decisiones al programar:

- El flujo parte del resultado neto del estado de resultados y resta (o suma, si fue pérdida) lo de la apertura en su
  propio renglón. La variación del efectivo no cambia.
- Las notas del estado de resultados, del patrimonio y del flujo salen solo si la apertura a mitad de año trae resultados.
  En el comparativo dicen «En la columna comparada». En el impreso van juntas en la tabla «Notas», antes de las firmas, con
  el nombre del estado delante.
- El servidor arma los renglones en orden (`renglones` de balance, resultados y flujo) y la pantalla, el Excel y el impreso
  los pintan tal cual. Por eso la pantalla y el Excel muestran también «TOTAL PASIVO Y PATRIMONIO», los totales de cada
  sección debajo de sus rubros y «PÉRDIDA …» cuando es negativo.
- `contabilidad.impresion.omitir_rubros_en_cero` (empresa, encendida). El balance y el estado de resultados ya omitían los
  rubros en cero en los dos períodos, en pantalla e impreso; la variable agrega el estado de cambios en el patrimonio y el
  renglón del impuesto sobre la renta. Apagada, esos dos salen completos.
- Las firmas no se parten: si no caben, pasan a la hoja siguiente con las últimas tres filas de lo anterior (vale también
  para el Libro de Inventarios). Un título de sección no queda al pie de una hoja y la variación y el efectivo del flujo van
  juntos. Lo ya impreso en definitivo no cambia: su PDF está guardado.

Corrección de la revisión: si la apertura trae la ganancia o pérdida en una sola cifra (en «Resultado del ejercicio», sin
ventas ni gastos), no se suma al resultado ni lleva renglón en el flujo, y los tres estados lo dicen en una nota. Si trae
el detalle y además una cifra, cada cosa lleva su nota.

Pendiente: ver las tres pantallas en el navegador (también a 390 px); solo se revisaron el PDF y las pruebas. El punto 4 del
dictamen (restos) no es de este paso.

### CA-DET-3: cómo quedó (2026-12-28)

Sin migraciones, permisos, rutas ni cambios de cálculo.

Decisiones al programar:

- **Avisos del mes en palabras sencillas:** los meses atrasados salen con su nombre («enero y febrero de 2026»), sin artículo
  ni monto de multa («puede traer multa: consulte con su contador»). También sin cita: bienes ociosos, vacaciones sin
  cargos, IVA de la especie y «hechos sin partida».
- **Faltante de un depósito:** al corregir, si el faltante anotado desaparece o baja, se avisa y se dice cómo conservarlo.
  Solo avisa: corregir un faltante mal anotado es válido.
- **Depósito de otra fecha:** se dice «con fecha … puede depositar hasta …», no cuánto había ese día.
- **Medio asueto (dictamen laboral del 28-12-2026):** la hora de «Novedades» paga a un destajo la mínima, no lo producido.
  Los mensajes de «Volver día común» y del recargo ya anotado dicen cómo anotarlo; con las cifras del dictamen salen
  Q455.00 (`planilla-medio-asueto-a-destajo.api.prueba.ts`). La ventana «Trabajo en descanso o asueto» lo advierte.
- **Primero a borrador:** una planilla calculada tiene tomadas las novedades y «Novedades» no deja anularlas, así que esos
  mensajes empiezan por «Volver a borrador».
- **Día común de una jornada o de El día:** se manda a quitarlo allí, no en «Novedades».

Visto a 390 px sin desplazamiento de lado: depósito (también con fecha anterior y el aviso del faltante), mostrador (sin
productos), revisión de diciembre con el año anterior sin cerrar y «Nueva partida» con un nombre de cuenta largo.

Pendiente:

- **Arreglo de fondo del medio asueto** (hecho en PL-MED, `ASUETO-TRABAJADO.md`; dictamen, «Después»): pedir lo producido en la ventana de horas, impedir aprobar
  horas a mano de un destajo sin producción y avisar las unidades en un medio asueto, que hoy se aprueban sin el 50 %.
  Antes, `representante-del-usuario` decide si se avisa o se impide y cómo repartir unidades que nadie separó.
- Cotejar los artículos del dictamen y el mínimo de 2026; consultar a la Inspección el destajo en asueto.
- El aviso de libros atrasados al imprimir y el de desactivar Contabilidad todavía citan el art. 94 num. 4.
- A 390 px, el selector de cuentas corta con «…» los nombres largos (dos parecidos no se distinguen) y la tarjeta de un mes
  cerrado corta la hora de cierre.

## 12. Respuesta del representante del usuario (2026-12-28)

- **P-1:** en la empresa individual, el resultado y los retiros van a Capital si `capital_del_propietario` está enlazado; si no, el resultado va a Resultados acumulados. Sociedad o sin datos fiscales: Resultados acumulados.
- **P-2:** el sistema hace el traslado al cerrar, con vista previa y sin variable.
- **P-3:** se cierra sin ISR registrado, con motivo (CT-P13).
- **P-4: escalada al dueño**, porque cambia CT-P11. Mientras tanto, el 13 se reabre solo si es el último período no abierto.
- **P-5:** marcar el año definitivo sin imprimir se aplaza a CA-13.
- **Cambios pedidos:** diciembre abierto no bloquea enero; el capital se protege al saldar los retiros; la pantalla dice el destino; el aviso de bases (CA-12) es obligatorio; reabrir recuerda la declaración ya presentada.
- **Fuera de la primera versión:** avisos de contribuyente agropecuario, exento, ISR ya registrado, movimientos a mano en «Resultado del ejercicio» y pérdida del 60 %.

**Ajustado después por lo contable y la seguridad. El representante debe confirmarlo; no frena CA-1 a CA-3:**

1. El aviso del 60 % vuelve como CA-14, solo para sociedades.
2. Capital y retiros en la misma cuenta impide cerrar; retiros con saldo acreedor pide motivo.
3. Hay permisos propios para cerrar y reabrir el año, y no se reparten solos.
4. Sin `reportes.ver` no se ven montos ni se cierra el año.
5. Si se aprueba CA-9b, anular un libro impreso de 2028 no habilita reabrir 2027.

El dueño puede cambiar cualquiera de estas decisiones.

## 13. Preguntas abiertas

### Para el dueño

> **Respondida por el dueño (2026-12-28):** «para mi si se podría pero deben ir abriendo mes a mes, hasta llegar al mes que deben corregir.» Se mantiene la regla de §7.1 y **CA-9b (§7.2) no se programa**.

Usted decidió que solo se reabre el último mes cerrado. Para el cierre del año, eso obliga a reabrir antes, uno por uno, los meses del año nuevo ya cerrados. Si ya se imprimió en definitivo el Diario de enero, el año anterior ya no se podría reabrir.

¿Permitimos reabrir **solo el cierre del año** con meses posteriores ya cerrados?

- **Sí (recomendado).** Con motivo y auditoría. Nunca si ya se imprimieron los libros de cierre de ese año, si el año siguiente está cerrado o si se imprimió el Mayor, el Inventario o los Estados Financieros de un año posterior. El patrimonio de los meses ya cerrados puede cambiar, y el sistema lo avisa.
- **No.** El error se corrige en el año nuevo, contra «Ajustes de ejercicios anteriores».

### Para el contador de la empresa

| # | Pregunta | Antes de |
|---|---|---|
| 1 | ¿Firma la hoja de cuentas sugeridas de sociedad y de régimen sobre utilidades? La revisa antes `contador-guatemala` | CA-3b |
| 2 | En su empresa individual, ¿la ganancia va a Capital o se queda en Resultados acumulados? Se decide en Enlaces contables | Cada primer cierre |
| 3 | ¿Conforme con imprimir el Diario de enero antes de cerrar el año anterior, solo como excepción confirmada? | CA-10 |
| 4 | Con su abogado: ¿las reservas se restan de la pérdida al medir el 60 % del capital pagado? | CA-14 |

Los artículos legales no se han cotejado con el texto oficial: **ninguna pantalla los cita**.
