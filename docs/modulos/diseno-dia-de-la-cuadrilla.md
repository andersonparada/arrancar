# PL-DIA, «El día de la cuadrilla»: diseño (2026-12-23)

Una sola pantalla de celular para que quien dirige una cuadrilla anote en minutos a 15 o 30 personas con labores
distintas. Guarda la asistencia, lo que se paga y dónde se trabajó, **una sola vez**.

**Estado:** diseño de `arquitecto-de-datos`, sin programar. Lo revisaron `agronomo-guatemala`, `abogado-laboral-guatemala`,
`contador-guatemala` y `seguridad`: **correcto con ajustes** los cuatro (§22). El `representante-del-usuario` respondió las
preguntas de producto y escaló cuatro al dueño, tres de este documento (§18 y §23). Este texto ya trae sus correcciones y las de la última lectura
(estudio 12); lo que se aplicó de otra forma está en §21.

**Marcas:** [C] comprobado leyendo el código, con archivo y línea. [D] deducido de lo comprobado. Los estudios se citan
como «E1» a «E12» (`docs/modulos/estudios-dia-de-la-cuadrilla/`); **manda E1**, las respuestas del dueño. «Demo» es antes de
la demo; «cliente», obligatorio antes del primer cliente al que le toque.

**Rutas:** `P` = `servidor/src/modulos/planilla`, `K` = `servidor/src/modulos/cultivos`, `CO` = `servidor/src/modulos/core`,
`CT` = `servidor/src/modulos/contabilidad`. «PL-CU» es la rama de cuadrillas, todavía sin unir: este diseño parte de que ya
está unida (`diseno-planilla.md` §39 de esa rama).

**Frontera con `diseno-centros-de-costo.md`.** Aquí: motor de pago, precios de labores, tablas del día, pantalla y enlace
Planilla–Cultivos. Allá: superficie sin doble conteo, contratos sobre divisiones (PA-DIV), zonas (cable, válvula), la tabla
`cultivos.lugares_de_labor`, conteo de racimos y reportes por centro. **Contrato común:** cada labor del día lleva una lista
de lugares; todos son parcelas o todos son zonas, o ninguno («toda la siembra» o «toda la finca»), con cantidad o área
opcional. La labor decide qué división se propone. Las llaves entre esquemas van **solo de Cultivos hacia Planilla**. Este
documento ya usa los nombres de aquel (sus §7 y §9); sus pasos se citan como «CC-n».

---

## 1. Alcance

| Entra | No entra (y dónde queda) |
|---|---|
| Asistencia, labores, partes del día, horas y cantidades de una cuadrilla con nombres | Contratistas y gente sin nombre: siguen en la pantalla de PL-CU, que pasa a llamarse «Contratistas y gente sin nombre» |
| Pago por hora, por día o a destajo, con precio puesto antes por la oficina (E1, 4) | Insumos y máquina: tienen su propio registro |
| Complemento al salario mínimo, pagado y encendido (E1, 7) | Cuota mínima del IGSS por mes: **PL-IGSS-MIN** (§19) |
| Trabajo en asueto o en día de descanso: se anota y lo revisa la oficina (demo) | Su cálculo con recargo: **PL-ASU**, antes del primer cliente (§6.7) |
| Trabajo en una siembra (con Cultivos) y trabajo general (siempre) | Repartir el trabajo a lotes de ganado: con GA-2 |
| Corregir y anular el día, con rastro | Mover el costo de una labor ya pagada a otra siembra: después (E10, 5c) |

**Sirve a cualquier rubro.** Sin Cultivos, la misma pantalla anota limpieza, construcción, carga o bodega. Las palabras de
campo («siembra», «cable», «pante») solo aparecen con Cultivos activo.

### 1.1 Tres cosas que se guardan por separado

Es la regla que evita pagar doble (E2, E5 regla 1):

1. **El día trabajado:** uno por persona y fecha, como máximo. Da el séptimo, la bonificación y la medida del mínimo.
2. **El pago:** lo que cada labor paga, con su forma y su precio copiados al guardar.
3. **La parte del día** de cada labor: reparte el tiempo y, después, el costo.

### 1.2 Lo que se sabe se paga; lo que no, se guarda y espera

La pantalla **no rechaza trabajo que sí se hizo**. Si falta un dato o la regla todavía no está programada, el día se guarda y
queda un pendiente. Nunca se paga cero ni un precio común en silencio.

| Pendiente | Qué falta | Detiene | Lo resuelve |
|---|---|---|---|
| `sin_precio` | El precio de la forma | Calcular | La oficina, en «Precios pendientes» |
| `sin_jornal` | La labor paga el jornal y la persona no tiene | Calcular | La oficina (§8.4) |
| `sin_cantidad` | Cuántas cajas hizo | Calcular | Quien abra el día y la escriba |
| `sin_labor` | Alguien a destajo que vino y no tiene labor | Calcular | Se le pone labor, o la oficina marca «No se le dio trabajo» |
| `descanso_o_asueto` | El pago con recargo | Aprobar | La oficina, con motivo (§6.7) |
| `horas_por_revisar` | Más de 12 horas, extra en labor peligrosa o extra de quien va por tarea | Aprobar | La oficina, con motivo (§6.3) |

---

## 2. Lo que el sistema hace hoy

E5 trae la lista completa. Aquí, lo que obliga a cambiar algo:

| # | Hecho [C] | Dónde | Consecuencia |
|---|---|---|---|
| 1 | Los días trabajados salen de `dias` y `unidades`; una tarea cuenta un día entero y las `horas` no cuentan | `P/dominio/calculo/dias.ts:64-72` | Quien cobra solo por hora se queda sin séptimo, sin bonificación y sin revisión del mínimo |
| 2 | `horas` es hora extra: caben 12 menos las de la jornada | `P/dominio/reglas-de-novedad.ts:67-76` | Ocho horas ordinarias se rechazan |
| 3 | El precio sale de la condición, del concepto o del salario; `conceptos.valor` no tiene vigencia | `P/dominio/calculo/tarifas.ts:43-54` | Subir un precio el jueves cambia lo del lunes al recalcular |
| 4 | La novedad no guarda precio ni labor | `P/infraestructura/persistencia/novedades.tablas.ts:24-51` | No hay copia que respete la fecha trabajada |
| 5 | Una sola cifra de mínimo por planilla, comparada con el promedio del período; solo avisa | `P/aplicacion/armador-de-entradas.ts:171-200`, `P/dominio/calculo/minimo.ts:38-63` | Un día bueno tapa uno malo, y nada se paga |
| 6 | El promedio excluye todo lo que pone el sistema | `P/dominio/calculo/salario-por-jornada.ts` (`origen !== 'sistema'`) | Sin cambiarlo, el complemento no quitaría el aviso «bajo el mínimo» |
| 7 | El único de las novedades que llegan de un documento incluye el concepto | `P/infraestructura/persistencia/novedades.restricciones.ts:34-36` | Dos labores por día con precios distintos chocarían si llevaran el mismo documento |
| 8 | La clave de envío se busca y luego se inserta | `P/infraestructura/persistencia/registro-de-operaciones.drizzle.ts:9-24` | Dos envíos a la vez chocan en la llave primaria en lugar de devolver lo mismo [D] |
| 9 | Los conceptos de ley se siembran por conteo y con `on conflict do nothing` | `P/aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.ts:18`, `repositorio-conceptos.drizzle.ts:38-42` | Si la empresa ya usa ese código, el concepto nuevo no entra y nadie lo dice [D] |
| 10 | El cálculo no siembra conceptos | no hay llamada en `P/aplicacion/casos-uso/planillas` | Una empresa vieja calcularía sin el concepto del complemento |
| 11 | Ninguna clase de novedad paga el trabajo en asueto o descanso, aunque PE-4 está aprobada desde el 2026-12-09 (`diseno-planilla.md` §22.13 y §23) | `P/dominio/reglas-de-novedad.ts:90-96`; `calculo/asuetos.ts` paga el asueto y no mira si se trabajó | Se pagaría como día común: §6.7 y PL-ASU |
| 12 | Tres consultas repiten montos si un recibo tiene más de una fila de costo | `consultas-de-recibos.drizzle.ts:79-87`, `repositorio-de-recibos.drizzle.ts:135-145`, `reportes-de-dinero.drizzle.ts:19-22` | Se corrigen **antes** de repartir el costo por labor (PL-11a) |
| 13 | Nadie lee `cultivos.jornales.origen`, y registrar una labor siempre carga el costo. CU-JOR ya la dejó con `niveles: []`: no se ve, no se puede fijar y un `planilla` guardado se ignora | `K/configuracion.ts:24-32`, `K/configuracion.prueba.ts`, `K/aplicacion/casos-uso/labores/registrar-labor.ts:63-85` | Escribirla en la base no hace nada: la demo necesita el cambio de §10.3 |
| 14 | El menú ya sabe ocultar una entrada por otro módulo | `cliente/src/modulos/core/tipos.ts` (`requiereModulo`), `core/menu/construir-menu.ts` | La pantalla se abre desde los dos menús sin que un módulo importe al otro |
| 15 | El migrador rechaza llaves en los dos sentidos | `CO/base-datos/migrador.ts:36-62` | Corregir el comentario de `P/modulo.ts:33-34`, que anuncia el sentido contrario |
| 16 | `trabajadores_de_labor` no admite `update` ni `delete`, y de `labores` y `aplicaciones` solo se actualiza la anulación | `CO/base-datos/restricciones-de-cultivos.ts:76-83` | Corregir la gente sin anular la labor necesita una función propia (§10.2) |
| 17 | La operación repetida devuelve lo guardado sin comparar el contenido | `P/aplicacion/operacion-idempotente.ts:20-22` | Un cambio enviado con la clave vieja se perdería: §8.1 |
| 18 | «Jornales sin IGSS» cuenta a todo renglón no afiliado, sin mirar de dónde viene la labor | `K/infraestructura/persistencia/consultas-de-reportes-de-campo.drizzle.ts:26-33` | Acusaría a gente que sí está en la planilla: §10.2 |

La primera versión decía aquí que el finiquito multiplicaría el piso con varias novedades a destajo. **No ocurre:** el
finiquito solo toma novedades de monto y ningún código de producción llena `diasDeSalario` [C]
(`piso-del-finiquito.ts:16, 51-52`). Se quita del diseño y de las pruebas (abogado y contador).

---

## 3. Contradicciones y decisiones abiertas de E5, resueltas

Las contradicciones de E5 §3 quedan como allí se ordenaron: prevalecen el dueño y, en lo contable, el contador. Se precisa:

| Tema | Queda así |
|---|---|
| Fracciones | El **pago por día** va en medios, por persona y precio. La parte del día de las demás labores puede ser cualquier fracción (§6.2) |
| Mínimo | Resuelto por el dueño: se **paga**, encendido. Se mide **por día**, como recomienda el abogado (E10, 3) |
| Costo por labor | Lo que paga cada labor va entero a ella; lo demás, según lo que cada una ganó (§13) |

| Decisión | Queda así | Por qué |
|---|---|---|
| **P1** Base del día | Tablas propias (§7). La jornada de PL-CU queda para contratistas y gente sin nombre | La jornada admite un solo concepto y un pago por persona [C] (`asistentes_de_jornada.se_paga_por`) |
| **P2** Catálogo | En Planilla (`planilla.labores`), con llave desde el tipo de labor de Cultivos | Sirve a todo rubro y respeta el sentido de las llaves |
| **P3** Excepciones de precio | General y por finca (localidad) desde el inicio, porque es una columna. Por siembra o lote y por persona, después | La siembra no puede ser llave de Planilla: esa excepción vivirá en Cultivos (§14) |
| **P4** Dos formas para una labor | Sí: dos tarjetas ya configuradas («Corte · por caja», «Corte · por día») | E3 §9 |
| **P5** Precio del destajo a la vista | Permiso propio (`planilla.precios-de-labor.ver`), que no se da al inicio | Difiere del agrónomo (E3 §11), que lo sugiere encendido; el administrador lo da con un clic |
| **P6** Presente sin labor | Se guarda. Con jornal, cobra su día. A destajo queda **pendiente**; si de verdad no se le dio trabajo, la oficina lo dice y cobra el mínimo del día | Pagar cero a un presente no es aceptable (CT arts. 61 g y 116, según el abogado) |
| **P7** Borrador | En el servidor, por usuario, cuadrilla y fecha | La app no guarda datos sin conexión |
| **P8** Hasta cuándo se corrige | Hasta que una planilla toma a esa persona; el candado es **por persona**, no por día | Permite agregar a quien se olvidó |
| **P9** Cables y pantes | El día guarda la lista de lugares del contrato común; las zonas llegan con el otro documento | La pantalla sirve con cualquiera de las dos divisiones |
| **P10** Cultivos sin Planilla | Sin cambios para la demo | Hora y destajo ahí, después |
| **P11** «De Planilla» en Cultivos | No se ve ni se elige en ninguna empresa real hasta unir PL-11b y PL-11c; solo la activa el guion de la demo (§10.3) | Sin eso, la cosecha entra barata y la ganancia sale inflada |
| **L1** Complemento | Resuelto por el dueño (2026-12-23): cubre el destajo, las horas **y también a quien cobra solo por jornal**; cada empresa puede apagarlo con motivo | E1, 7, 10 y 11 |
| **L2** Jornal como piso | Sí: quien tiene jornal pactado no baja de él. Quien aceptó por escrito cobrar solo por tarea se registra a **destajo** | E10, 2 (CT art. 20) |
| **L3** Día y tarea a la vez | No se suman. Si una labor se paga **además** del día, se configura en la labor (`se_suma_al_dia`) | Lo decide la oficina, no el caporal |
| **L4** Horas de un día | Las de la jornada de la persona (8, 7 o 6; parcial, las suyas) | Ya las calcula `horasOrdinariasDelDia` [C] |
| **L5** Bajar un precio | Solo desde hoy en adelante, con motivo y constancia del acuerdo | E10, 6 |
| **L6** Pendientes | Causa del día incompleto: tres, por persona (§6.4). Falta «por clasificar»: §9.4. Labor peligrosa: las horas extra se guardan por revisar (§6.3). Pagado de más: no se descuenta solo | Los cuatro dictámenes |
| **C1** Qué incluye el precio | Solo salario; el séptimo y la bonificación se suman aparte, y la pantalla lo dice | E10 |
| **C2, C3** Cierre de siembra y fin de mes | El cierre se impide desde PL-DIA-8b; entre meses, aviso con importe; al 31 de diciembre, una de tres salidas | §13 |
| **C4** Trabajo general | El destino lo da la labor: producción, ventas, administración o trabajo común del campo; la marca «construcción o mejora» solo avisa por ahora | E10, 4 |
| **C5** IGSS mínimo | PL-IGSS-MIN, antes del primer cliente con jornaleros afiliados | El contador encontró que la regla sigue en pie (expediente 6688-2022, según la ficha) |
| **C6** Costo por caja o racimo | Es del documento de centros | |
| **C7** Medio día a destajo | Cuenta **medio** si así se acordó o la persona se fue, y **entero** si lo cortó la empresa. Solo en lo que nace del día | Abogado y contador, de acuerdo |

---

## 4. Motor de pago (PL-DIA-1 y PL-DIA-2)

### 4.1 Columnas nuevas en `planilla.novedades`

Todas aceptan nulo y **nulo significa «como hoy»**: no hay que convertir datos.

| Columna | Tipo | Para qué |
|---|---|---|
| `precio` | `numeric(14,4)` null | Precio copiado al guardar. Con valor, manda sobre `valorPactado` |
| `parte_del_dia` | `numeric(5,4)` null | Fracción de día que esta novedad aporta (`unidades` y `horas_ordinarias`) |
| `parte_garantizada` | `numeric(5,4)` null | Parte del día que se debe aunque no se haya trabajado, porque la cortó la empresa (§6.4) |
| `asistencia_del_dia_id` | `uuid` null | La asistencia de la que nació (llave de §7.9) |

| Restricción | Regla |
|---|---|
| `novedades_precio_valido` | `precio is null or (precio > 0 and origen = 'dia_de_cuadrilla' and clase in ('dias','horas','horas_ordinarias','unidades'))` |
| `novedades_parte_del_dia_valida` | `parte_del_dia is null or (parte_del_dia between 0 and 1 and clase in ('unidades','horas_ordinarias'))` |
| `novedades_parte_garantizada_valida` | `parte_garantizada is null or parte_garantizada between 0 and 1` |
| `novedades_del_dia_validas` | `(origen = 'dia_de_cuadrilla') = (asistencia_del_dia_id is not null)` |
| `novedades_horas_ordinarias_del_dia` | `clase <> 'horas_ordinarias' or origen = 'dia_de_cuadrilla'` |
| `novedades_clase_valida`, `novedades_origen_valido` | Se vuelven a crear con `horas_ordinarias` y `dia_de_cuadrilla` |

Índice: `novedades_asistencia_del_dia_idx (asistencia_del_dia_id) where asistencia_del_dia_id is not null`.

**Clase nueva `horas_ordinarias`.** Forma `por_hora`. Es distinta de `horas` a propósito: hoy una empresa puede tener un
concepto de horas nocturnas con naturaleza ordinaria, y hacerlas contar como día cambiaría planillas que ya funcionan. No
se ofrece en «Novedades»: solo nace del día. El formulario y el Excel de «Novedades» rechazan `precio`.

**Quién ve el precio.** `precio` sale en `null` sin `planilla.montos.ver`, en el mismo proyector que hoy solo oculta `monto` [C]
(`P/aplicacion/dto/novedad.dto.ts:54-56`).

### 4.2 Días y valor

- **Días trabajados** (`dias.ts:64-72`): por fecha se suma `dias` → su cantidad; `unidades` → `parte_del_dia`, o 1 si es nula;
  `horas_ordinarias` → `parte_del_dia`, o sus horas entre las de la jornada si es nula; `horas` → 0. Tope de 1 por fecha.
- **Días que cuentan:** por fecha, **el mayor entre lo trabajado y la mayor `parte_garantizada`**. Con esa cifra se miden el
  séptimo, la bonificación, el promedio del asueto y la comparación con el mínimo (`minimo.ts`, y con ella los embargos). Si no, una semana
  de cinco días al mínimo y uno que cortó la empresa daría un promedio de Q137.85 en vez de Q126.36, y la persona parecería
  ganar más que el mínimo.
- **Valor** (`valuacion.ts:22-31`): con `precio`, la tarifa es ese precio; sin él, `valorPactado` como hoy.
- El precio de la novedad se usa también al volver a valuar las previas y las ya pagadas (`motor.ts:33-37`), así que una
  semana que cruza dos planillas ya no cambia si el precio subió después.

### 4.3 Conceptos de sistema nuevos

Van al final de `DEFINICIONES` (`P/dominio/conceptos-de-ley.ts`) con su `ordenEnRecibo` escrito, para no mover el orden de
los demás, que hoy sale de la posición [C].

| Clave | Código | Nombre | Naturaleza | Forma | Orden |
|---|---|---|---|---|---|
| `hora_ordinaria` | `HORA_ORD` | Horas ordinarias | `salario_ordinario` | `por_hora` | 25 |
| `complemento_salario_minimo` | `COMPL_MINIMO` | Complemento al salario mínimo | `salario_ordinario` | `sistema` | 35 |
| `complemento_al_jornal` | `COMPL_JORNAL` | Complemento al jornal pactado | `salario_ordinario` | `sistema` | 36 |

**Empresas existentes:** la migración los inserta en cada empresa que ya tenga conceptos de sistema. Si el código está
ocupado, usa el mismo con `_2`. Además, `CalculadorDeLaPlanilla` siembra antes de leer el catálogo: cubre a la empresa nueva
que calcula sin haber abierto «Conceptos».

### 4.4 Complementos por día

Se calculan **antes** del séptimo y del asueto (`motor.ts:38`), porque ambos deben incluirlos (E10, 5). Para cada persona
que no cobra sueldo y cada fecha con novedades `dias`, `unidades` u `horas_ordinarias`:

```
trabajada     = días trabajados de la fecha (§4.2)
cuenta        = mín(1, máx(trabajada, mayor parte_garantizada de la fecha))
ganado        = salario ordinario de la fecha (dias, horas_ordinarias y unidades; no extras ni montos)
aparte        = lo ganado con labores que se suman al día (unidades con parte 0)
mínimo        = mínimo diario de la fecha × proporción de jornada parcial

faltaAlMínimo = máx(0, mínimo × cuenta − ganado)
faltaAlJornal = máx(0, jornal pactado × cuenta − (ganado − aparte) − complemento al mínimo ya pagado en la fecha)
```

Cada monto se redondea una vez, al centavo. Una línea por fecha y por complemento.

**Cuándo se paga `faltaAlMínimo`:** `planilla.minimo.complemento`, por cuenta y empresa, auditada.

| Valor | Fechas que completa |
|---|---|
| `todos` (**predeterminado**, dueño, 2026-12-23) | Todas |
| `destajo_y_horas` (la empresa puede elegirlo) | Las que tienen tareas u horas ordinarias que ocupan parte del día. Una fecha pagada solo por día conserva el aviso, el motivo y la contingencia de hoy |
| `apagado` | Ninguna |

**Cuándo se paga `faltaAlJornal`:** con `planilla.minimo.piso_del_jornal` encendida (predeterminado), a quien tiene jornal
pactado. Cubre también la labor **por día** con precio menor que su jornal: jornal de Q130.00 en una labor de Q100.00 cobra Q130.00. Es
el contrato de cada persona.

**Lo que cortó la empresa se paga siempre.** De cada falta, la parte del tiempo perdido es:

```
perdidoMínimo = mín(faltaAlMínimo, mínimo × (cuenta − trabajada))
perdidoJornal = mín(faltaAlJornal, máx(0, jornal × (cuenta − trabajada) − perdidoMínimo))
```

Esa parte se paga aunque las dos variables estén apagadas: no es un complemento por poco rendimiento, es tiempo que se debe (CT art. 61 g, según
el abogado). Con el complemento al mínimo apagado, «ya pagado en la fecha» es solo `perdidoMínimo`. Ninguna de las dos puede ser negativa ni pasar de su
falta (caso 35). La misma cuenta separa el costo (§13).

- **Qué mínimo:** el de la **fecha**, el departamento del **lugar de trabajo** y la actividad de la labor (o la de la
  condición si la labor no dice). Con varias labores en la fecha, el mayor. Si falta una cifra, no se adivina: aviso
  `sin_minimo_para_la_fecha`. El armador resuelve cada combinación una sola vez y agrega a `NovedadDeCalculo` un
  `minimoDiario: number | null`. Debe cubrir también los 14 días previos que ya se leen [C]
  (`novedades-de-calculo.drizzle.ts:10`).
- **Líneas:** `origen = 'sistema'`, con la columna nueva `lineas_de_recibo.fecha date null`
  (`lineas_de_recibo_fecha_de_complemento`: solo la llevan los dos complementos) y `tiempo_perdido numeric(14,2) null`, la parte
  que cortó la empresa. `cantidad` va nula.
- **Aviso del mínimo:** `salario-por-jornada.ts` incluye los dos complementos aunque sean de sistema. Para eso
  `LineaParaElMinimo` suma `claveDeSistema`.
- **Complementaria:** paga solo la diferencia contra lo ya pagado en la fecha y **nunca descuenta**. Función nueva
  `planilla.complementos_ya_pagados(planilla uuid, trabajadores uuid[], desde date, hasta date)` →
  `(trabajador_id, clave, fecha, monto)`, gemela de `septimo_y_asueto_ya_pagados`. En la base del séptimo entra el mayor
  entre lo pagado y lo recalculado. Avisa a la oficina: «Ese día ya se pagó Q39.21 de complemento».
- **Apagados:** el motor calcula igual lo que faltó y deja `complemento_no_pagado` o `jornal_no_completado`, con los días y el
  importe. El importe va en `monto`, nunca en `detalle`, para que el proyector lo quite a quien no ve montos [C]
  (`recibo.dto.ts:168`). Los dos cuentan como contingencia (`obligacion`) y al aprobar piden motivo, como «bajo el mínimo». Quien aceptó
  por escrito cobrar solo por tarea no necesita apagar nada: se registra a destajo (L2).

### 4.5 Hora extra: nunca bajo su piso

Toda hora con naturaleza extraordinaria, venga del día o de «Novedades», se paga así:

```
base de la hora = la mayor de: precio de la hora de la labor (o el del concepto),
                               jornal o sueldo pactado ÷ horas de su jornada,
                               mínimo de la fecha ÷ horas de la jornada (8, 7 o 6; en jornada parcial, 8)
hora extra      = base × horas × (1 + recargo), redondeado una vez
```

No depende de las variables del complemento: el recargo va sobre el mínimo o el salario superior pactado (CT art. 121, según el
abogado y el contador). En 2027, 10 horas a Q12.00 son Q173.75, no Q162.36 (§17, casos 5 y 19).

### 4.6 Lo que sigue igual o se difiere

- Séptimo, asueto y bonificación no cambian de fórmula: reciben días bien contados.
- **Trabajo en asueto o descanso:** PL-ASU. Hasta entonces, §6.7.
- **Hora extra sobre tareas** (mitad del promedio por hora del día) y **límite semanal**: PL-DIA-13. Mientras tanto se
  guardan por revisar (§6.3).
- **Asueto y permiso del destajista:** PL-DIA-14. El asueto se paga con el mayor entre el promedio de la semana anterior y el
  mínimo de **su** fecha, proporcional a la jornada. Hoy, sin semana anterior sale cero [C], y el 1-1-2027 saldría a Q119.21 en vez de Q126.36.
- Medir el mínimo **por semana**: después, y solo si el abogado lo valida.

---

## 5. Catálogo de labores y precios (PL-DIA-3)

### 5.1 `planilla.labores`

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id` | uuid | no | `empresa_id` → `core.empresas`, en cascada |
| `nombre` | text | no | 1 a 60, sin espacios en los extremos |
| `destino_del_costo` | text | sí | `administracion`, `ventas` o `produccion`. `comun_del_campo` también, solo con Cultivos: ver §13. Nulo: el de la persona, como hoy |
| `actividad` | text | sí | `agricola`, `no_agricola` o `exportadora_maquila`. Nulo: la de la persona |
| `construccion_o_mejora` | boolean | no | `false`. Solo avisa: «puede ser parte de una obra» |
| `peligrosa` | boolean | no | `false`. Con ella, las horas extra quedan por revisar |
| `activo` | boolean | no | `true` |

Más `marcasDeTiempo` y `autoria`, como todas las tablas de este documento.
Restricciones: `labores_id_empresa_unico (id, empresa_id)`, índice único `labores_nombre_unico (empresa_id,
core.nombre_normalizado(nombre))`, `labores_nombre_valido`, `labores_destino_valido`, `labores_actividad_valida`.

Una labor con destino `administracion` o `ventas` **no se puede anotar en una siembra**: `labor_no_es_de_campo` (§13). Ayuda del
campo «Destino»: «El trabajo en la casa del dueño no es gasto de la empresa: consulte a su contador».

### 5.2 `planilla.formas_de_labor` (cada tarjeta que ve el caporal)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `labor_id` | uuid | no | |
| `variante` | text | sí | «2 sacos», «monte alto»; 1 a 40 |
| `forma` | text | no | `dia`, `hora` o `destajo` |
| `unidad` | text | sí | «caja», «quintal»; 1 a 30. Obligatoria a destajo, prohibida en las otras |
| `medida` | text | sí | Dato opcional de la tarea que vale el jornal: «cuerda de 25 × 25 varas»; 1 a 60 |
| `usa_jornal_de_la_persona` | boolean | no | `true` por omisión en `dia` y `hora`; siempre `false` a destajo |
| `se_suma_al_dia` | boolean | no | `false`. Solo a destajo: se paga además del jornal (L3) |
| `cantidad_propuesta` | text | no | `por_persona` (predeterminado) o `total_del_grupo`. Solo a destajo; el caporal lo cambia con un toque (§6.8) |
| `m2_por_unidad` | numeric(14,4) | sí | Solo a destajo: «la cantidad sale del área del lugar» (§6.8). La llena el formulario con la unidad de la empresa. Solo se ve con Cultivos |
| `concepto_id` | uuid | no | Con qué concepto se paga; por omisión JORNAL, HORA_ORD o DESTAJO |
| `predeterminada` | boolean | no | La que se propone si la labor tiene varias |
| `activo` | boolean | no | |

Restricciones: `formas_de_labor_id_empresa_unico`; llaves compuestas `formas_de_labor_labor_fk` y
`formas_de_labor_concepto_fk`; `formas_de_labor_forma_valida`; `formas_de_labor_unidad_segun_forma`
(`(forma = 'destajo') = (unidad is not null)`); `formas_de_labor_jornal_segun_forma`; `formas_de_labor_suma_segun_forma`;
`formas_de_labor_cantidad_segun_forma`; único `formas_de_labor_unica (empresa_id, labor_id, forma,
core.nombre_normalizado(coalesce(variante,'')), core.nombre_normalizado(coalesce(unidad,'')))`; único parcial
`formas_de_labor_predeterminada_unica (labor_id) where predeterminada and activo`; índices por `labor_id` y `concepto_id`.

`forma`, `unidad`, `usa_jornal_de_la_persona`, `se_suma_al_dia` y `m2_por_unidad` **no se editan** si la forma ya se usó en un día: se
inactiva y se crea otra. Lo impide el disparador `proteger_forma_de_labor`, con `forma_de_labor_en_uso` (§7.8), que mira toda la empresa: quien no
ve una finca recibiría «no está en uso» y cambiaría cómo se pagó allí.

**La tarea terminada temprano (E1, 3)** se elige así: «vale el jornal» es la forma `dia`, con `medida` opcional; «se paga
por unidad» es `destajo`. El caporal no decide nada.

### 5.3 `planilla.precios_de_labor`

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `forma_de_labor_id` | uuid | no | |
| `localidad_id` | uuid | sí | Nulo: precio general |
| `precio` | numeric(14,4) | no | Mayor que cero |
| `vigente_desde` | date | no | |
| `motivo` | text | sí | 10 a 300; obligatorio si baja |
| `acuerdo_firmado_en` | date | sí | Fecha de la constancia, si baja |
| `estado` | text | no | `vigente` o `anulado` |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion` | timestamptz, uuid, text | sí | `restriccionesDeAnulacion` |

Restricciones: `precios_de_labor_precio_valido`; `precios_de_labor_forma_fk`; `precios_de_labor_localidad_fk`; único
parcial `precios_de_labor_vigencia_unica (empresa_id, forma_de_labor_id, coalesce(localidad_id, uuid cero), vigente_desde)
where estado = 'vigente'`; índice `(forma_de_labor_id, vigente_desde desc)`; `precios_de_labor_id_empresa_unico`.

**Privilegio:** sin `delete`; solo se actualizan las columnas de anulación y las de rastro. Un precio usado en un renglón
vigente no se anula (`precio_de_labor_en_uso`, §7.8): se abre otra vigencia.

**Qué precio rige.** Para la fecha trabajada: el de la finca del día con mayor `vigente_desde` que no la pase; si no hay, el
general con la misma regla. Lo resuelve **una** consulta para todas las formas del día, nunca una por persona.

**Reglas al agregar**
- Subir: desde cualquier fecha posterior a lo ya anotado con precio. Bajar: solo desde hoy, con motivo; si no hay fecha de
  acuerdo, guarda y avisa.
- **Qué es bajar:** es rebaja si a esa finca se le paga menos de lo que ya se le paga **o de lo que alcanzaría a cobrar**. Se mira la
  línea de precios de cada finca: el general hasta su primer precio propio y, desde ahí, los propios. Un precio con fecha futura se compara
  con lo que rige **la víspera**; uno desde hoy o hacia atrás, con lo que rige en su fecha y los generales que empezaron después, hasta hoy.
  Un general futuro que no le llegará a la finca solo se avisa. No se guarda, ni se anula, nada que deje a una finca con una baja sin
  motivo (`precio_posterior_menor`). También es rebaja una forma nueva de la misma labor y unidad con precio menor que otra que se inactivó.
  Detalle: «Respuesta del representante del usuario (2026-12-23): precio de finca frente a un alza general», al final.
- Si ya hay renglones con precio en esa forma y finca desde la fecha pedida (`ultimo_dia_con_precio`, sobre toda la empresa), se rechaza y
  se propone el día siguiente al último anotado. Aplicar un alza hacia atrás es PL-DIA-15.
- **Completa lo pendiente:** en la misma transacción pone el precio y crea las novedades de los renglones sin precio (§8.4).
- **Precio contra el mínimo.** Por día o por hora, si queda bajo el mínimo, guarda y avisa. A destajo dice cuánto hace falta: «Con este
  precio hacen falta 11 cajas para llegar al mínimo del día» (Q126.36 ÷ Q12.00 = 10.53).
- **Lista «Precios que ya no alcanzan»**, arriba de Labores y precios: los de día y hora que quedan bajo el mínimo vigente o el que ya
  está cargado para el futuro. Urge: los de 2026 se quedan cortos el 1 de enero.
- **Quien pone o completa un precio no aprueba la planilla que lo usa** (§8.5).

### 5.4 Seguridad y Excel

- Las tres tablas llevan `politicaPorEmpresa()`. `precios_de_labor` **no** lleva alcance por localidad a propósito: si a
  alguien se le ocultara el precio de su finca, el sistema copiaría el general sin decirlo. Quién ve cifras lo decide el
  permiso, en la API.
- **Excel (PL-DIA-18, cliente; administración: importa y exporta).** Un archivo «Labores y precios», una fila por forma: Labor, Variante, Se
  paga por, Unidad, Medida, Usa el jornal de la persona, Se suma al día, Cómo se anota la cantidad, Destino, Actividad, Peligrosa,
  Construcción o mejora, Precio, Finca, Vigente desde, Motivo. Las columnas son siempre las mismas.
- **Importar y bajar la plantilla** piden `planilla.labores.importar` **y** `planilla.precios-de-labor.crear`; **exportar** pide
  `planilla.labores.exportar` **y** `planilla.precios-de-labor.ver`, con guardias como las de Puestos [C] (`puestos.rutas.ts:49`). Cada precio importado pasa
  por `AgregarPrecioDeLabor`, con sus reglas de baja, motivo y auditoría.

---

## 6. Reglas del día

### 6.1 Quién y qué

- Un día es de **una cuadrilla propia, una finca y una fecha**. La cuadrilla es obligatoria (decidido, §23): da la finca, el grupo de
  pago y quién anota. Si no hay ninguna, la pantalla lleva a crearla en un paso que **propone** nombre, finca, grupo y puesto cuando solo hay
  uno.
- **No se exige encargado:** el dueño que anota no es trabajador. `planilla.cuadrillas.encargado_obligatorio` pasa a `false` por
  omisión, con el aviso «Falta decir quién la dirige». Toca PL-CU: conviene cambiarlo antes de unirlo; si no, va en PL-DIA-5a.
- **Dos fincas en un día** (cliente, PL-DIA-19): la misma cuadrilla puede tener un día en cada finca. La base ya lo admite; la suma de partes
  por persona impide pasar de un día. La pantalla de la demo ofrece una.
- Fecha: hoy o antes; nunca futura. Con atraso se avisa según `planilla.cuadrillas.dias_para_avisar_jornada_antigua`.
- Toda persona necesita relación y condición vigentes ese día. Quien tiene **sueldo** se anota sin novedad por su jornada, pero
  **sí** cobra las horas extra y lo que se suma al día (§6.5).
- Topes por día: 100 personas, 30 tarjetas en pantalla y 400 renglones.

### 6.2 Cómo se parte el día

La persona tiene una parte trabajada: 1, ½ con «Medio día», o sus horas entre las de la jornada con «Vino unas horas» (PL-DIA-19). Se reparte
entre sus tarjetas en este orden:

1. **Por hora:** horas ordinarias ÷ horas de su jornada.
2. **Por día:** medios. Las de un mismo precio suman ½ o 1 y se pagan con **una** novedad. Dentro de ese medio o entero, el
   caporal puede partir en cuartos: solo cambia el costo, nunca el pago.
3. **A destajo:** lo que quede, en partes iguales.
4. **Las que se suman al día** llevan parte 0. Tocar a la persona en una de ellas **no cambia sus otras tarjetas**, y la pantalla dice
   «aparte del jornal».

Lo que ninguna tarjeta cubra queda «sin labor» y se trata como en §6.5. Entre las tarjetas a destajo, la última recibe el
resto, para que la suma sea exacta a cuatro decimales. Si alguien solo tiene horas, su parte es la suma de ellas, hasta 1.

**Lo que ve el caporal** (agrónomo: piensa en mañana y tarde): «Todo el día», «Medio día» y «Un rato» (¼). Nunca ve fracciones. La
función pura `partesPosibles` (`partes-del-dia.ts`) dice cuáles ofrecer: **solo las que el servidor aceptará**. Al tocar a alguien en
otra tarjeta se propone: dos, medio y medio; tres, medio día y dos ratos; cuatro, un rato cada una.

### 6.3 Horas extra

- **A quien va por jornal o sueldo:** en el menú de su nombre, «Hizo horas extra» pregunta **«¿Cuántas horas de más?»** y muestra la
  cuenta: «8 + 2 = 10 horas». Se escribe 2, nunca 10.
- **En una labor pagada por hora** se escribe el total de esa labor. El sistema separa: hasta la jornada, ordinarias; lo demás, extra. Ahí no
  sale «Hizo horas extra».
- El costo de la extra de quien va por jornal va a su tarjeta de mayor parte; si empatan, a la primera.
- Se paga con la base de §4.5.

**No se rechaza lo que se trabajó.** La ley prohíbe pedir ciertas horas, pero lo trabajado se debe. Si se rechazaran, el caporal
escribiría menos y quedaría un registro falso. Quedan `horas_por_revisar`:

| Caso | Qué se paga ya | Qué queda por revisar |
|---|---|---|
| Más de 12 horas en total (`jornada_total_max_horas`) | Hasta 12 | Las que pasan de 12 |
| Extra en una labor `peligrosa` | Lo ordinario | Todas las extra |
| Extra de quien tiene ese día una tarea que ocupa parte del día | La tarea | Todas las extra, hasta PL-DIA-13 |

La oficina las atiende con motivo: «Pagar como horas extra» (las dos primeras) o «Se pagó aparte», siempre con su novedad de monto (§7.5). Mientras falte,
no se aprueba la planilla.

### 6.4 Día incompleto

Siempre que a un presente le falte parte del día se guarda **por qué**, venga de «Medio día» o de las horas escritas. Se pregunta
**una vez para todos** («¿Por qué fue medio día?») y la respuesta se aplica a cada persona; se cambia tocando a una. La causa viaja y se
guarda **por persona**: llovió y todos salieron a mediodía, pero Juan ya se había ido a las 10.

| Respuesta | Guarda | Efecto |
|---|---|---|
| Así es nuestro sábado (solo sábado, primera) | `horario_normal` | Día completo |
| Se fue antes (una persona); Ellos pidieron salir antes (todos) | `acordado` | Paga lo trabajado; el mínimo baja en proporción |
| Llovió | `lluvia` | Día completo |
| Faltó material o lo mandó la empresa | `empresa` | Día completo |

- **Día completo** quiere decir: quien tiene jornal cobra su día; a destajo o por hora, `parte_garantizada = 1` y el mínimo protege el día
  entero. Cuenta un día para el séptimo, la bonificación y los promedios.
- La lluvia va aparte porque la ley la trata distinto (puede ser fuerza mayor, que hay que comprobar ante la Inspección en tres días, según el
  abogado) y porque hay fincas que pagan solo lo trabajado. Decidido (§23): día completo. El interruptor `planilla.dias.pago_por_lluvia` llega
  con PL-DIA-20. **Falta de material u orden de la empresa no se configura.**
- Una petición sin causa se guarda como `empresa`: ante la duda no se reduce lo que se debe. La pantalla no deja guardar sin responder.
- **La oficina se entera.** En la planilla, una línea: «Medios días que paga la empresa: 12 personas, Q780.00», con cuántos fueron por lluvia.
- **«Así es nuestro sábado»** (SEMANA-QA, paso 1): el medio sábado en que termina la jornada normal cuenta y paga un día. Lo decide la
  costumbre o el acuerdo, no el límite semanal.

**Respuesta del representante del usuario (2026-12-26): sábado de medio día**

1. Si a mediodía termina la jornada normal, el sábado cuenta y paga **un día** (causa `horario_normal`). Lo decide la costumbre o el acuerdo, no el límite semanal. Quien se fue antes sigue proporcional, entre 6 (P-19).
2. Por hora se completa el día ordinario: `planilla.dias.dia_corto_por_hora` = `dia_completo`; la otra opción es `minimo_garantizado`, con motivo y aviso.
3. El caporal puede responder «Así es nuestro sábado» por ese día (`planilla.dias.quien_dice_el_dia_corto` = `caporal`). Dejarlo fijo es de la oficina, que ve cuántas personas fueron.
4. No se ofrece «medio sábado, medio jornal». Es fijo por el art. 102 g de la Constitución; el tiempo parcial va en la condición de la persona.
5. El horario corto se define en la empresa y por cuadrilla, con fecha «desde» y auditoría, para cualquier día y número de horas. Predeterminado: «Sin definir: se pregunta». Ya definido, el día abre marcado y no pregunta.
6. Lo trabajado después de la salida normal es extra: `planilla.dias.extra_del_dia_corto` = `desde_la_salida`; la otra opción es `desde_el_limite_semanal`.
7. `planilla.jornada.limite_semanal` queda en 44 de forma predeterminada. El abogado define el aviso entre 44 y 48.
8. «Se fue antes o así quedamos» se separa en «Se fue antes» y, para todos, «Ellos pidieron salir antes». Esta última avisa a la oficina y, tras `planilla.dias.sabados_cortos_para_avisar` (2) seguidos, dice que quizá ya es costumbre. No bloquea.
9. Lo ya anotado no se reinterpreta. Los dos pasos del dictamen van antes del primer cliente con Planilla; las configuraciones, con el segundo.

**Paso 1, hecho (2026-12-26, SEMANA-QA).** Migración `planilla/0163`: la causa nueva en `asistencias_del_dia`,
`tiempo_trabajado_del_recibo` y `trabajo_para_repartir`. El séptimo no cambió: cambió la clasificación del día.

- Jornal y destajo cobran el día entero; cada labor por hora, sola o mezclada con otras, completa su parte del día con una
  novedad de `dias` por lo que falta, al precio de su hora por las horas de la jornada. Todo el costo va a la labor, nada a «tiempo que cortó la empresa». El recibo dice «Sábado de jornada
  normal: cuenta el día completo».
- El servidor solo la acepta en sábado. La asistencia guarda el medio día real.
- Quien aprueba ve, en el día anotado, cuántos quedaron con la jornada normal (A2), o que todos pidieron salir antes. Al
  caporal se le avisa al guardar, sin bloquear.

Lo que el paso 1 dejó pendiente lo hace el paso 2.

**Paso 2, hecho (2026-12-26, SABADO-2).** Migraciones `planilla/0164` (tabla `horarios_cortos` y columnas del día) y `0165`
(funciones, permisos y recursos de auditoría permanente).

*Horario.* Se fija en la empresa o en una cuadrilla, por día de la semana, desde una fecha y con motivo: termina antes
(horas de más de 0 a menos de 8), todo el día, cambia cada semana o, en la cuadrilla, igual que la empresa. Rige la última
fila vigente de la cuadrilla; sin ella, la de la empresa; sin ninguna, se pregunta. Cambiar o anular no toca ningún día
anotado. Permisos `planilla.horarios-cortos.ver`, `.crear` y `.anular`; «la oficina» es quien tiene `.crear`.

*Cálculo.* En un día corto de H horas la parte se mide sobre H, no sobre la jornada J: «Vino» es 1 y «Se fue antes» a las 3 de
4 es 0.75. H/J se guarda aparte (`parte_de_la_jornada`) para el libro de salarios y el pago por hora. No se aplica a jornada
menor o igual que H, ni en descanso, asueto o medio asueto. Lo que pasa de H es extra, también con sueldo. Por hora con
`dia_completo`, cada labor paga sus horas y una novedad de `dias` completa la parte; con `minimo_garantizado` no nace esa
novedad y las horas garantizan la parte (si el complemento al mínimo está apagado, se paga como `dia_completo`). Lluvia u
orden de la empresa garantizan el día entero.

*Configuración* (empresa o instalación): `planilla.dias.dia_corto_por_hora`, `.quien_dice_el_dia_corto`,
`.extra_del_dia_corto`, `planilla.jornada.limite_semanal` (44) y `planilla.dias.sabados_cortos_para_avisar` (2). Las cuatro
primeras se auditan con motivo. Con `desde_el_limite_semanal`, lo que cabe en el límite no se descarta: queda una revisión
`horas_antes_del_limite` que la oficina paga como extra o aparte.

*Pantallas.* «Horario corto» en la ficha de la cuadrilla y «Horario de la empresa» en Cuadrillas. Con horario fijado el día
abre con todos en «Vino»; no hay «Medio día», y a quien es distinto se le marca «Se fue antes» o «Se quedó más tiempo». Sin
horario, «Así es nuestro sábado» pone 4 horas a todo el día (se cambian o se quita). Al corregir se usa el horario con que se
anotó; si el vigente es otro, se ofrece usarlo. Quien aprueba ve «Jornada normal corta» y el enlace para dejarlo fijo.

*Decisiones al programar:* un día guardado en el paso 1 (sin horas) se corrige como estaba; en «Se fue antes» la causa
arranca en `acordado` y se puede cambiar; las horas de «Así es nuestro sábado» se eligen entre 3, 4, 5 y 6; las horas
ordinarias de la semana cuentan solo lo que quien anota puede ver (lo que no ve manda más a revisión, nunca menos) y no
cuentan las novedades a mano; al guardar, los asuetos de ley y las fiestas locales se leen una sola vez para no pasar del tope
de consultas.

*Pendientes:* el abogado debe confirmar el aviso de `minimo_garantizado` (se publicó el recomendado: «Pagar solo el mínimo en
el día corto puede quedar por debajo del salario semanal íntegro (Constitución, art. 102 g). Consúltelo con su abogado.»);
falta verlo en pantalla. Sin programar, con salida manual por un monto en Novedades: cambiar el horario de un día que ya entró
en una planilla cerrada.

**REMATES, hecho (2026-12-26),** servidor y pantallas, sin migraciones ni permisos nuevos.

- **Límite del día de entrega (dictamen del contador):** se rechaza un día anterior al `desde` de la planilla más reciente
  del pago menos 31 días (`dia_de_entrega_muy_anterior`), en efectivo (las dos fechas), transferencia, cheques, reparto de
  retiro, «Corregir el pago» y «Anotarlo hoy»; no aplica a anticipos, abonos, retiros, declaraciones ni anulaciones. Entre
  el límite y el `desde` se avisa; en un finiquito, además, si es antes del fin de la relación.
- **Mes cerrado:** el rechazo de un pago dice la fecha como se muestra y qué hacer; el aviso del cruce de mes ya no pide
  avisar «antes de cerrar».
- **Cambiar las horas del día** («Ese día se trabajó completo, no 4 horas», «Usar el horario», «No fue así»): las horas de
  más que ahora caben en la jornada se descuentan y se avisa. Se calculan siempre desde lo que se escribió (un toque
  equivocado y su corrección no borran nada), hasta que se vuelva a escribir la casilla. Las de una labor por hora no se
  cambian: se avisa.
- **Motivo:** tras «Se fue antes» no se vuelve a preguntar («Fue por otra cosa» lo cambia); la pregunta para todos sale
  solo si alguien está sin contestar o ya se contestó para todos.
- **Recibo:** el día que completa una labor por hora se llama «Sábado de jornada completa», «Complemento del sábado» o su
  igual entre semana. El límite semanal cita la Constitución, art. 102 g.
- **Alta:** la Oficina (demo y hoja de la finca, 98 permisos) lleva cuadrillas y horarios cortos.

Pendientes anotados, sin programar:

- ~~En «Corregir», un día anterior al inicio de la contabilidad debe solo escribirse.~~ Hecho en ISR-MES (`diseno-planilla.md` §16).
- La consulta de una sola vez de pagos vigentes ya fuera del límite; si el ISR de esos meses se declaró, decide el
  contador.
- La frase del mes del ISR y el aviso del finiquito salen en la respuesta del servidor, no antes de confirmar.
- Que el representante acepte los 31 días fijos, iguales para todas las empresas (recomendado por el contador).
- ~~Un borrador no conserva las horas de más escritas ni las ajusta al reabrirlo con otro horario.~~ Hecho en ISR-MES.
- En pantalla, el detalle del recibo sigue sin fecha ni cantidad en cada línea de jornal y destajo.
- Falta verlo en el navegador (pagar, corregir, el día a 360 px y el recibo en PDF).

### 6.5 Qué novedades nacen

| Caso | Novedad | Documento de origen |
|---|---|---|
| Tarjetas por día con el mismo precio | Una `dias` con la suma; `precio` nulo si usa el jornal de la persona | El primer renglón |
| Por hora | `horas_ordinarias` con `parte_del_dia` y, si hay exceso, `horas` | Su renglón |
| A destajo | `unidades` con `precio` y `parte_del_dia` | Su renglón |
| Horas extra de quien va por jornal o sueldo | `horas` con HORAS_EXTRA | La asistencia |
| Presente sin labor, con jornal | `dias`, a su jornal | La asistencia |
| Día que cortó la empresa y todo iba a su jornal | Esa misma `dias` sube a un día | La misma |
| Día que cortó la empresa, en otro caso | Sus novedades llevan `parte_garantizada = 1`; lo que falta lo completa §4.4 | Las mismas |
| «No se le dio trabajo» | `dias` de un día con `precio` = mínimo de la fecha, proporcional a su jornada | La asistencia |
| Sueldo: su jornada | Ninguna | — |
| Sueldo: una labor que se suma al día | `unidades` | Su renglón |
| Con pendiente (§1.2), o en asueto o descanso | Ninguna todavía | — |

Llevan `origen = 'dia_de_cuadrilla'` y `modulo_de_origen = 'planilla'`. Como el documento es el renglón o la asistencia, y el concepto cambia, no
chocan con `novedades_origen_unico`. La localidad y el grupo de la novedad son los de la **condición** de la persona, como
hoy; los del día son los de la cuadrilla.

**Quién no cobra horas extra.** El CT art. 124 exceptúa ciertos cargos. Se marcan en el puesto con `planilla.puestos.sin_limite_de_jornada`
(PL-DIA-13). Hasta entonces, si se anotan, se pagan.

### 6.6 Una persona en dos lugares

- La suma de partes de una persona en la fecha no pasa de 1, contando otras cuadrillas, otras fincas, jornadas de PL-CU y «Novedades».
- Se vuelve a crear `planilla.registrado_en_la_fecha` con un argumento más: `(trabajadores uuid[], dia date, sin_jornada
  uuid, sin_dia uuid)`. Suma las partes de `asistencias_del_dia` y excluye las novedades nacidas de un día, para no contarlas
  dos veces. PL-CU pasa `null`. El mensaje dice cuánto lleva, **nunca dónde**.
- Una cuadrilla no puede tener en la misma finca y fecha una jornada vigente de PL-CU y un día de PL-DIA. La pantalla lo dice **al
  abrir**, no después de anotar a treinta personas; además se revisa al guardar en los dos caminos y en la base (§7.8).
- Si ya tiene tareas anotadas a mano en «Novedades» ese día, avisa: el tope de días no las ve.

### 6.7 Asueto y día de descanso

PE-4 ya está aprobada: el día viene pagado (séptimo o asueto) y lo trabajado se paga **además, con 50 % más**. Con jornal de Q130.00 y 8
horas son Q195.00; pagarlo como día común daría Q130.00.

**Demo.** Una persona cae en `descanso_o_asueto` si la fecha es:

- asueto suyo (de ley, fiesta local o de la empresa); en un medio asueto (24 y 31 de diciembre), solo si trabajó más de medio día;
- el último día de su semana de trabajo, según la fecha ancla de su grupo; o
- un día en que ya lleva seis trabajados esa semana. Los especialistas difieren en cuál es el descanso cuando rota: por ahora se avisa en
  cualquiera de los dos casos.

El día se guarda completo, con su labor en Cultivos, pero **no nace ninguna novedad** de esa persona. La pantalla dice: «Es día de descanso o
asueto: se paga con recargo. Quedó anotado y lo revisa la oficina». La planilla se puede calcular, pero **no aprobar** hasta que la oficina lo
atienda con motivo: «Se pagó aparte», que crea la novedad de monto o señala la que ya existe (§7.5). El guion evita domingos, 24, 25 y 31 de diciembre y 1 de enero.

**PL-ASU (cliente).** Programa PE-4 como la dejó `diseno-planilla.md` §23.3: clase `horas_en_descanso_o_asueto` y concepto
`TRAB_DESCANSO`; las horas del día (por omisión, su jornada) × la base de §4.5 × 1.5; entran en la base del séptimo de su semana y no dan
otra bonificación. A destajo: lo producido más la mitad del promedio por hora, nunca bajo 1.5 veces la hora mínima. Convierte lo pendiente con «Pagar con
recargo». **Antes de programarlo**, el abogado confirma el día de descanso cuando rota y el recargo del destajo.

### 6.8 Cantidades: por persona, total del grupo o por área

- **«Cada uno lo suyo»** (predeterminado): una casilla por persona.
- **«Total del grupo»:** se escribe un número y **reparte el servidor**, según `planilla.cuadrillas.reparto_de_unidades` (partes iguales o
  según la parte del día de cada quien). En centésimas, con el sobrante a los mayores residuos y, si empatan, por el orden de la lista: 100
  entre tres da 33.34, 33.33 y 33.33. Se guarda el total escrito. Pasar a «Cada uno lo suyo» conserva lo repartido, para corregir a uno.
- La tarjeta y el guardado muestran **siempre la suma**: «Corte: 4 personas, 180 cajas en total». Es lo que evita pagar 180 a cada uno.
- **En blanco se puede guardar.** Queda `sin_cantidad`: «Falta cuántas cajas: 4 personas en Corte». No paga cero, detiene el
  cálculo y se completa abriendo el día.
- **Del área del lugar** (bloque 2): con `m2_por_unidad`, la cantidad sale del área sembrada de los lugares de la persona, que entrega
  Cultivos. Si alguien no terminó, se corrige el **pante** («No terminó P-08: ¿cuánto hizo?») y no la suma: sirve a la vez para el pago, el
  costo y la vuelta a medias. Se guarda el factor y no el nombre de la unidad: si la empresa cambia
  `parcelas.unidades.unidad_para_mostrar`, lo ya configurado no se mueve.

### 6.9 «Cada uno en lo suyo» (PL-DIA-9b, bloque 2)

En deshije, deshoje o embolse cada trabajador tiene sus pantes. Una tarjeta por persona serían unos 170 toques; con esto, unos 95 (cálculo del agrónomo).

- Es una opción de la tarjeta, y no se ve si la finca no tiene divisiones. Al tocar a la persona se tocan **sus** lugares y se le ofrecen los
  últimos suyos con «Los mismos».
- Cada renglón manda sus `lugares`. El servidor agrupa por lista de lugares igual y crea por dentro una tarjeta por grupo, con el mismo
  `orden`; Cultivos recibe una labor por cada una, y así el costo cae en el pante correcto.
- El tope de 30 tarjetas es de la pantalla. Por dentro rige el de renglones (400), que es también el que acepta la orden de Cultivos.
- Aquí no cabe «Total del grupo»: si cada quien tiene su pante, cada quien tiene su cantidad.

---

## 7. Tablas del día (PL-DIA-5a)

Las cinco primeras llevan `politicaPorEmpresa()`, `politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id')` y
`politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id')`. Las hijas **copian** la localidad y el grupo del día y se atan
con la llave compuesta: el día se ve completo o no se ve. Las llaves foráneas a cuadrillas, trabajadores o formas no aplican RLS: el caso de uso
las lee antes con la sesión de quien guarda.

### 7.1 `planilla.dias_de_cuadrilla`

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `cuadrilla_id` | uuid | no | |
| `localidad_id` | uuid | no | Donde se trabajó; propone la base de la cuadrilla |
| `grupo_de_pago_id` | uuid | no | El de la cuadrilla |
| `fecha` | date | no | |
| `version` | integer | no | Empieza en 1 y sube con cada corrección |
| `nadie_trabajo` | boolean | no | `false` |
| `sin_cambios_de_asistencia` | boolean | no | La calcula **el servidor**, al comparar lo recibido con lo que él propuso. Señal contra gente inventada (§8.5) |
| `observaciones` | text | sí | Hasta 300 |
| `estado` | text | no | `vigente` o `anulado` |
| `anulado_en`, `anulado_por`, `motivo_de_anulacion` | | sí | |

Restricciones: único parcial `dias_de_cuadrilla_unico (cuadrilla_id, localidad_id, fecha) where estado = 'vigente'`; únicos
`dias_de_cuadrilla_id_empresa_unico (id, empresa_id)` y `dias_de_cuadrilla_alcance_unico (id, empresa_id, localidad_id,
grupo_de_pago_id)`; llaves a cuadrilla, localidad y grupo; índice `(empresa_id, fecha)` y `(grupo_de_pago_id, fecha)`.

### 7.2 `planilla.asistencias_del_dia` (una por persona)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `dia_id`, `localidad_id`, `grupo_de_pago_id`, `trabajador_id` | uuid | no | |
| `situacion` | text | no | `presente`, `falto`, `permiso` o `no_le_tocaba` («Hoy no le tocaba», PL-DIA-19) |
| `parte` | numeric(5,4) | no | Parte trabajada; 0 si no vino |
| `causa_del_dia_incompleto` | text | sí | `acordado`, `lluvia` o `empresa`. PL-DIA-13 suma `horario_normal` |
| `horas` | numeric(5,2) | sí | «Vino unas horas»: las del día (PL-DIA-19) |
| `horas_extra` | numeric(5,2) | sí | Las de más, tal como se escribieron |
| `sin_trabajo_asignado` | boolean | no | `false`. «No se le dio trabajo»: la marca la oficina |
| `con_sueldo` | boolean | no | Copia: explica por qué no hay novedad |
| `alta_en_el_dia` | boolean | no | Se dio de alta desde esta pantalla |
| `vigente` | boolean | no | |

Restricciones: único parcial `asistencias_del_dia_persona_unica (dia_id, trabajador_id) where vigente`;
`asistencias_del_dia_parte_valida` (`(situacion = 'presente') = (parte > 0) and parte <= 1`);
`asistencias_del_dia_causa_valida` (`(situacion = 'presente' and parte < 1) = (causa_del_dia_incompleto is not null)`: la causa es
obligatoria); `asistencias_del_dia_horas_validas` (0 < horas ≤ 24, las dos columnas, solo con `presente`);
`asistencias_del_dia_sin_trabajo_valido` (solo con `presente` y `parte = 1`); `asistencias_del_dia_id_empresa_unico`; llave a
`trabajadores (id, empresa_id)`; índice `(trabajador_id, dia_id) where vigente`.

### 7.3 `planilla.tarjetas_del_dia` (una por labor, forma y lugar)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `dia_id`, `localidad_id`, `grupo_de_pago_id`, `forma_de_labor_id` | uuid | no | |
| `orden` | smallint | no | 1 a 30: la tarjeta **de la pantalla**. Varias filas lo comparten con «Cada uno en lo suyo» |
| `cada_uno_en_lo_suyo` | boolean | no | `false` |
| `modo_de_cantidad` | text | sí | `por_persona` o `total_del_grupo`; solo a destajo |
| `total_del_grupo` | numeric(12,2) | sí | Lo que escribió el caporal; solo con `total_del_grupo`. Nulo: falta |
| `descripcion` | text | no | Copia para el recibo: «Corte · por caja» |
| `modulo_de_rubro` | text | sí | `cultivos` si es de una siembra; nulo es trabajo general |
| `lugar` | jsonb | sí | `{ cicloId, lugares: LugarDeLabor[] }`, con `LugarDeLabor = { tipo: 'parcela' \| 'zona', id, areaM2, cantidad }` del documento de centros. Lista vacía: «Toda la siembra», elegida a propósito |
| `texto_del_lugar` | text | sí | «Papaya 2026, Lote 3», o lo escrito en «¿Dónde?»; 1 a 120 |
| `vigente` | boolean | no | |

`lugar` sirve **solo para volver a abrir y proponer**: la verdad de una siembra está en Cultivos. No tiene llave, por el
sentido de las llaves, y Cultivos lo valida al guardar. Restricciones: `tarjetas_del_dia_lugar_valido`
(`(modulo_de_rubro is null) = (lugar is null)`), `tarjetas_del_dia_cantidad_valida` («Total del grupo» y «Cada uno en lo suyo» no se combinan), `tarjetas_del_dia_id_empresa_unico`, índice `(dia_id)
where vigente` y `(forma_de_labor_id)`.

### 7.4 `planilla.renglones_del_dia` (una persona en una tarjeta)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `dia_id`, `localidad_id`, `grupo_de_pago_id`, `tarjeta_id`, `asistencia_id`, `trabajador_id` | uuid | no | |
| `parte` | numeric(5,4) | no | 0 a 1 |
| `horas` | numeric(5,2) | sí | Solo por hora |
| `cantidad` | numeric(10,2) | sí | A destajo (nula: `sin_cantidad`), o la medida opcional de una tarea por día |
| `forma`, `unidad` | text | no, sí | Copias |
| `usa_jornal_de_la_persona` | boolean | no | Copia |
| `precio` | numeric(14,4) | sí | Copia; nulo si usa el jornal o está pendiente |
| `precio_de_labor_id` | uuid | sí | De dónde se copió |
| `precio_pendiente` | boolean | no | |
| `importe_estimado` | numeric(14,2) | sí | Pago directo de este renglón, calculado al guardar. Incluye la hora extra que §6.3 carga a esa tarjeta. Nulo si falta precio o cantidad, y mientras la persona tenga una revisión `descanso_o_asueto` vigente, atendida o no. Con sueldo: salario ÷ 30 × parte |
| `complemento_estimado` | numeric(14,2) | sí | Lo que de §4.4 le toca a este renglón, sin el tiempo perdido |
| `novedad_id` | uuid | sí | La que lo paga; varias tarjetas por día comparten una |
| `vigente` | boolean | no | |

Los dos estimados solo los lee la función de §10.4: **ninguna respuesta del día los trae**.

Restricciones: único parcial `renglones_del_dia_unico (tarjeta_id, trabajador_id) where vigente`;
`renglones_del_dia_datos_segun_forma`; `renglones_del_dia_precio_o_pendiente` (`not (precio_pendiente and precio is not
null)`); índices `(asistencia_id)`, `(precio_de_labor_id) where precio_de_labor_id is not null`, `(novedad_id) where novedad_id is not null`,
`(trabajador_id, dia_id) where vigente` y `renglones_del_dia_pendientes_idx (empresa_id, tarjeta_id) where vigente and (precio_pendiente or
(forma = 'destajo' and cantidad is null))`.

### 7.5 `planilla.revisiones_del_dia` (lo que la oficina debe atender)

| Columna | Tipo | Nulo | Nota |
|---|---|---|---|
| `id`, `empresa_id`, `dia_id`, `localidad_id`, `grupo_de_pago_id`, `asistencia_id`, `trabajador_id` | uuid | no | |
| `causa` | text | no | `descanso_o_asueto`, `horas_sobre_el_maximo`, `horas_en_labor_peligrosa` u `horas_extra_con_tareas` |
| `horas` | numeric(5,2) | sí | Las que esperan; nula en `descanso_o_asueto` |
| `estado` | text | no | `pendiente` o `atendida` |
| `atencion` | text | sí | `pagada_como_extra` o `pagada_aparte`. PL-ASU y PL-DIA-13 suman las suyas |
| `atendida_en`, `atendida_por`, `motivo` | timestamptz, uuid, text | sí | Los tres juntos; motivo de 10 a 300 |
| `novedad_id` | uuid | sí | La que la paga: nació al atenderla o ya existía. Nula solo mientras está pendiente |
| `vigente` | boolean | no | Al corregir a la persona, la anterior deja de valer y nace otra |

Restricciones: único parcial `revisiones_del_dia_unica (asistencia_id, causa) where vigente`; `revisiones_del_dia_atencion_completa` (atendida, con su
atención, quién, cuándo, motivo y `novedad_id`; pendiente, sin ninguno); único parcial `revisiones_del_dia_novedad_unica (novedad_id) where vigente and
novedad_id is not null`; `revisiones_del_dia_atencion_segun_causa` (`pagada_como_extra` solo con las dos primeras causas de horas); índice
`revisiones_del_dia_pendientes_idx (empresa_id, dia_id) where vigente and estado = 'pendiente'`.

**No se marca «Se pagó aparte» sin el pago.** Con `pagada_aparte`, `novedad_id` es obligatoria: una novedad de monto vigente, de la misma persona y sin
usar en otra revisión. El `check` exige que haya una y el único que no se repita; que sea de monto, vigente y de esa persona está en otra tabla, así que lo
revisan el caso de uso y `verificar_dia_de_cuadrilla` (§7.8), que corre también al anular una novedad: si no, bastaría anularla después para volver al mismo
hueco. La que nace al atender lleva la revisión como documento de origen; si la persona tiene dos causas el
mismo día, lleva dos novedades. Al corregir a la persona, la novedad que creó la revisión se anula con ella; la que ya
existía queda libre para la nueva.

Una tabla y no columnas en la asistencia: una persona puede tener dos causas el mismo día y cada una dice quién la atendió.

### 7.6 `planilla.borradores_del_dia`

Llave primaria `(empresa_id, usuario_id, cuadrilla_id, localidad_id, fecha)`; `contenido` jsonb no nulo, hasta 64 KB
(`borradores_del_dia_tamano`); `version_base` integer. Además de `politicaPorEmpresa()`, una política restrictiva
`borradores_del_dia_del_usuario`: `usuario_id = app.usuario_id`. **Es la única tabla con `delete`:** no es un registro, es lo
que alguien no terminó de escribir. No va a la auditoría.

- **`contenido` se valida con un esquema estricto:** ids, situaciones, causas, partes, horas, cantidades y lugares. De una persona nueva guarda
  solo el nombre; el DPI y lo demás se vuelven a pedir. Los nombres de los demás se leen al abrir, con RLS.
- Se borra al guardar el día. Los viejos los borra cada día `planilla.depurar_borradores_del_dia(dias)` junto a la depuración de la
  auditoría, según `planilla.dias.dias_de_borrador` (PL-DIA-21): si no, el de quien dejó la empresa quedaría para siempre.

### 7.7 Privilegios

Archivo nuevo `CO/base-datos/restricciones-de-dias-de-cuadrilla.ts`, sumado a `RESTRICCIONES_DE_PLANILLA`, que ya tiene 176
líneas [C]:

| Tabla | Sin | Solo actualiza |
|---|---|---|
| `labores`, `formas_de_labor` | — | (se eliminan solo si nadie las usó) |
| `precios_de_labor` | delete | anulación |
| `dias_de_cuadrilla` | delete | `version`, `nadie_trabajo`, `sin_cambios_de_asistencia`, `observaciones`, anulación |
| `asistencias_del_dia` | delete | `vigente`, `sin_trabajo_asignado` |
| `tarjetas_del_dia` | delete | `vigente`, `orden`, `modo_de_cantidad`, `total_del_grupo` |
| `renglones_del_dia` | delete | `vigente`, `precio`, `precio_de_labor_id`, `precio_pendiente`, los dos estimados, `novedad_id` |
| `revisiones_del_dia` | delete | `vigente`, `estado`, `atencion`, `atendida_en`, `atendida_por`, `motivo`, `novedad_id` |
| `borradores_del_dia` | — | — |

Todas suman además `actualizado_en` y `actualizado_por`.

### 7.8 Funciones y disparadores

Todas las funciones: `security definer`, `search_path = pg_catalog, planilla, pg_temp`, filtradas por `app.empresa_id`, sin
`execute` para `public` y con él para `arrancar_app`. Los disparadores fallan con `ERRCODE = 'AR010'`.

| Pieza | Qué hace |
|---|---|
| `dias_pendientes_de_la_planilla(planilla uuid)` | `(dia_id, cuadrilla, fecha, personas, pendiente)` con los pendientes de §1.2 o `sin_calcular`. Ve todo el grupo, aunque quien calcula no vea la finca |
| `intervinientes_de_los_dias(planilla uuid)` | Quién anotó, corrigió, atendió una revisión o dio de alta, con personas, altas y días sin cambios de asistencia: alimenta la separación de funciones (S1), como `repartos_de_la_planilla` |
| `precios_usados_en_la_planilla(planilla uuid)` | `(precio_de_labor_id, labor, usuario_id, creado_en, completo_pendientes)`: quién puso cada precio que la planilla paga (§8.5) |
| `complementos_ya_pagados(…)` | §4.4 |
| `costo_estimado_de_labores(localidad uuid, desde date, hasta date)` | §10.4. **Comprueba adentro que el usuario ve esa localidad** (alcance total o acceso de `app.usuario_id`, la expresión de `cultivos.ve_la_localidad` [C], escrita en Planilla). Si no, cero filas |
| `registrado_en_la_fecha(…)`, `dias_trabajados_en_la_semana(trabajadores uuid[], desde date, hasta date)` | §6.6 y §6.7: solo la suma por persona |
| `personas_del_dia(dia uuid)` | Cuántas personas vigentes tiene el día, se vean o no (§8.2) |
| `forma_de_labor_en_uso(uuid)`, `precio_de_labor_en_uso(uuid)`, `ultimo_dia_con_precio(forma uuid, localidad uuid)` | Miran toda la empresa y devuelven solo sí o no, o una fecha. Mismo caso que `cultivos.tipo_de_labor_en_uso` [C] |
| `depurar_borradores_del_dia(dias integer)` | §7.6. Solo borra; devuelve cuántos |
| `proteger_forma_de_labor` (antes de actualizar) | §5.2 |
| `proteger_dia_de_cuadrilla`, `proteger_detalle_del_dia` (antes de actualizar) | Lo anulado o no vigente no revive (`dia_no_editable`); nada cambia si su novedad está en una planilla aprobada o pagada (`dia_en_planilla_cerrada`) |
| `verificar_dia_de_cuadrilla` (diferido, al confirmar) | Las partes de una persona no pasan de su asistencia; ninguna novedad vigente de algo no vigente; cada renglón que debe pagarse tiene su novedad con la fecha, la cantidad y el precio que le tocan (§6.5), y el que espera algo, o es de un asueto pagado aparte, **no** la tiene (`dia_sin_sus_novedades`); toda revisión atendida y vigente tiene su novedad vigente, de esa persona y, si se pagó aparte, de monto (`revision_sin_su_pago`; también se dispara al anular la novedad); no hay jornada vigente de la misma cuadrilla, finca y fecha (`cuadrilla_con_dos_registros`) |

La revisión diferida es la última red contra lo que la RLS oculta: si al corregir hay una novedad de alguien que quien corrige ya no ve, la
actualización afecta cero filas sin avisar, y este disparador detiene la transacción. No basta sola: a quien tiene sueldo o un pendiente no le nació
novedad, así que antes se cuentan las personas (§8.2).

### 7.9 Llaves cruzadas

`novedades.asistencia_del_dia_id` → `asistencias_del_dia (id, empresa_id)`; `renglones_del_dia.novedad_id` y
`revisiones_del_dia.novedad_id` → `novedades (id, empresa_id)`. No hay ciclo al insertar: asistencia, novedad y renglón, en ese orden.

---

## 8. Casos de uso y candados

Carpeta `P/aplicacion/casos-uso/dias-de-cuadrilla/`.

### 8.1 `GuardarDiaDeCuadrilla` (crear)

Una sola transacción. **Todas las lecturas van en lote**; `RegistrarNovedades`, que prepara y relee una por una [C]
(`registrar-novedades.ts:77, 87-97`), no se reutiliza: se agrega un puerto `NovedadesEnLote`.

1. **Clave de envío:** `pg_advisory_xact_lock(hashtextextended(empresa || clave, 0))` y luego `ejecutarUnaVez`. El segundo
   envío espera y recibe la misma respuesta. Conviene ponerlo dentro de `RegistroDeOperacionesDrizzle.buscar`: arregla el
   hecho 8 de §2 para todo Planilla. Se guarda además un **resumen SHA-256 del cuerpo sin la clave**, en la columna nueva
   `operaciones_idempotentes.resumen text null` (nulo: no se compara, como hoy). Misma clave con otro contenido: 409
   `clave_con_otro_contenido`; así un cambio nunca se pierde tras un «Guardado».
2. Leer cuadrilla, formas, precios vigentes, condiciones, asuetos y semana de cada persona; con `m2_por_unidad`, las áreas, de
   `cultivos.lugares_para_labores`. Repartir los totales de grupo, agrupar por lugares y validar §6.
3. Insertar el día con `on conflict do nothing`. Si no entró, `DiaYaAnotado`.
4. `planillas_de_la_fecha(grupos, fecha)` (`for share`, por id).
5. Dar de alta a las personas nuevas, con la pieza de PL-CU (§9.1).
6. `bloquearPersonas(ids)` (por id) y volver a leer condiciones y lo registrado en la fecha.
7. Insertar asistencias, tarjetas, novedades, renglones y revisiones, cada tabla en una consulta.
8. Si hay tarjetas de siembra, **una** orden `cultivos.registrar_labores_del_dia`. Cultivos bloquea las siembras por id
   (`for share` si ya están en curso, `for update` solo para ponerlas en curso) y reserva los números al final con
   `reservar(clave, fecha, cantidad)` [C] (`correlativos-postgres.ts:25-39`).
9. Guardar el resultado de la clave (sin montos) y borrar el borrador.

**Orden global de candados:** clave → día → planillas → personas → siembras → correlativo. PL-CU usa jornada → planillas →
personas, compatible. Con eso, diez cuadrillas distintas solo se esperan en el correlativo, al final.

### 8.2 `CorregirDiaDeCuadrilla`

Recibe el día completo con su `version`. Bloquea el día (`for update`) y, si la versión cambió, `DiaCambiado`.

**Primero, a quién no ve.** Cuenta las personas vigentes con `personas_del_dia`; si son más que las que quien corrige ve,
`DiaFueraDeAlcance`. Sin esto, alguien que no viaja en la lista se tomaría por retirado y su trabajo se borraría en silencio. Al abrir: «y 2 personas que
usted no ve».

Después compara por persona y por tarjeta y **solo reemplaza lo distinto**: marca lo anterior `vigente = false`, anula sus novedades e inserta
lo nuevo. A quien no cambió no se le toca nada.

- **Si la tarjeta conserva labor, siembra y lugares, conserva su fila** y su labor en Cultivos; solo cambia su gente (§10.1). Si cambia alguno de
  los tres, nace otra.
- Una persona con novedad ya tomada no se cambia: `PersonaEnPlanilla`, con el nombre y el período. Las demás sí, y se puede agregar a quien
  faltó. Una tarjeta con alguien ya tomado no cambia de labor ni de lugar: eso es mover costo (PL-DIA-17).
- **Motivo** (10 a 300): solo si corrige alguien distinto de quien anotó o si la planilla ya está calculada. El caporal que arregla su
  propio error no pierde tiempo; la auditoría guarda lo anterior siempre.
- La finca del día no se cambia, porque sus filas la copian: se anula el día y se anota otro.
- La novedad se anula con el método que ya existe para lo que llega de un documento (como `anularConElReparto` en PL-CU).

### 8.3 Los demás

| Caso de uso | Nota |
|---|---|
| `PrepararDiaDeCuadrilla` | Todo lo de la pantalla en **una** petición: personas, propuesta, formas, lugares, borrador, lo ya registrado, si es asueto o descanso, si hay una jornada de PL-CU y la tira de la semana |
| `AnularDiaDeCuadrilla` | Con motivo; se rechaza si alguna persona está en una planilla |
| `AtenderRevisionDelDia` | Motivo y forma de atenderla (§7.5). Con «Pagar como horas extra» crea la novedad de horas; con «Se pagó aparte» crea la de monto **en la misma transacción** (concepto y monto) o recibe la que ya existe (`novedadId`). Pide `dias-de-cuadrilla.editar` y `planilla.montos.ver`. Quien atiende queda como interviniente |
| `MarcarSinTrabajo` | «No se le dio trabajo»: crea la novedad de §6.5. Mismos permisos |
| `GuardarBorrador`, `DescartarBorrador` | Sin auditoría |
| `ListarDias`, `ObtenerDia` | Con los pendientes. **Importes solo con `planilla.montos.ver`**; el precio de una labor, con ese o con `precios-de-labor.ver` |
| `ListarPreciosPendientes` | «Corte de papaya, por caja: 12 personas, 180 cajas, desde el 14 de enero» |
| `CrearLabor`, `EditarLabor`, `InactivarLabor`, `EliminarLabor`, y lo mismo para formas | |
| `AgregarPrecioDeLabor`, `AnularPrecioDeLabor` | §5.3 |
| `TraerLaboresDeCultivos` | §10.3 |

**La propuesta.**

- **Gente:** la de los últimos **cinco días anotados** de la cuadrilla, más las altas nuevas de su grupo y finca posteriores al último día. Sin eso, el
  trabajador que la oficina registró ayer no aparece y se queda sin anotar. Omite a quien ya no tiene condición, y lo dice. Vienen presentes, salvo los
  **prestados** (en esos días estuvieron más con otra cuadrilla), que salen aparte y sin marcar.
- **Orden fijo:** por nombre, con el código al lado; el mismo en la pantalla y en la hoja impresa.
- **Tarjetas:** las del último día, con su siembra y su lote, **nunca cantidades ni horas**. Omite formas inactivas, siembras cerradas y trabajos en asueto.
- **Pantes y cables no vienen marcados:** en las labores de vuelta, el pante de ayer es justo el que hoy no toca. Se muestra «Ayer: P-01, P-02 y P-03»
  con el botón «Los mismos», y se resaltan los más atrasados. Una siembra o un lote que no se recorre
  por vueltas sí se copia; lo dice Cultivos según el tipo de división (`se_recorre_por_vueltas`, CC-4). La tarjeta sin lugar dice **«Falta decir dónde»** y ofrece «Toda la siembra»; no se guarda hasta elegir.
- Si no hay día anterior, propone la gente que sugiere PL-CU.

### 8.4 Poner un precio pendiente

`AgregarPrecioDeLabor` busca los renglones pendientes de la forma y la finca desde la fecha, toma los candados de §8.1 (días
por id, planillas, personas), copia el precio y crea las novedades (la de un renglón `sin_cantidad` espera también la cantidad). Si quedan
pendientes en fincas que el usuario no ve, lo dice con un conteo, sin nombres. Más de 500 renglones: por partes.

**`sin_jornal`** es otro caso: una labor paga «el jornal de cada persona» y esa persona, a destajo puro, no tiene ninguno. El
renglón queda con `precio_pendiente`. La oficina le pone salario en su condición o la pasa a otra forma de la labor; al
guardar de nuevo el día se completa.

### 8.5 Calcular y aprobar

- `CalcularPlanilla` rechaza con `DiasPorCompletar` si en su período hay `sin_precio`, `sin_jornal`, `sin_cantidad` o `sin_labor`.
- `AprobarPlanilla.decidir` suma `exigirDiasCompletos` junto a `exigirJornadasRepartidas` y rechaza también las **revisiones sin atender** y
  `sin_calcular`: días guardados o corregidos después del cálculo.
- **Dos papeles nuevos** en `PAPELES_DE_INTERVINIENTE` y en su `check` (`intervinientes_papel_valido`): `dia_de_cuadrilla`, quien anotó, corrigió o atendió;
  y `precio_de_labor`, quien puso cada precio que la planilla paga o completó pendientes, también después de calcular. Ninguno aprueba esa planilla,
  salvo `planilla.aprobacion.misma_persona`. Sin el segundo, alguien podría dejar un precio pendiente, completarlo a Q120.00 en vez de
  Q12.00 y aprobar él mismo. Se anotan donde ya se anotan los demás, al calcular y en `anotarLosCambiosPosteriores` [C]. La ficha dice qué precio cambió y quién. Quien aprueba y no ve
  esa cuadrilla lee «Cuadrilla de otra localidad o grupo», sin enlace (regla S-3 de PL-CU).
- **Ficha de aprobación** (PL-DIA-21): por cuadrilla, días guardados sin tocar la asistencia, altas del período, personas sin DPI y quién las dio de
  alta, con sus nombres si quien aprueba las ve. No detiene.
- Un día de un período ya aprobado se puede guardar: se paga en una complementaria, y se avisa.
- Una revisión sin atender de una planilla ya cerrada cuenta como contingencia (`trabajo_por_revisar`, `obligacion`).

---

## 9. API, errores y avisos

### 9.1 Rutas (`/api/planilla`)

| Método y ruta | Permiso |
|---|---|
| `GET /dias-de-cuadrilla/pantalla?cuadrillaId&localidadId&fecha` | `dias-de-cuadrilla.crear` |
| `PUT` y `DELETE /dias-de-cuadrilla/borrador` (el `PUT`, 20 por minuto por usuario) | `dias-de-cuadrilla.crear` |
| `POST /dias-de-cuadrilla` (`claveDeIdempotencia` en el cuerpo, como en novedades [C]) | `dias-de-cuadrilla.crear`; con personas nuevas, además `trabajadores.crear` |
| `GET /dias-de-cuadrilla/datos-para-altas`, `GET …/personas-fuera?buscar&fecha`, `POST …/posibles-duplicados` | `dias-de-cuadrilla.crear` y `trabajadores.crear` |
| `GET /dias-de-cuadrilla`, `GET /dias-de-cuadrilla/:id` | `dias-de-cuadrilla.ver` |
| `PUT /dias-de-cuadrilla/:id` (`version`, clave y, si toca, `motivo`) | `dias-de-cuadrilla.editar` |
| `POST /dias-de-cuadrilla/:id/anular` | `dias-de-cuadrilla.anular` |
| `POST /dias-de-cuadrilla/revisiones/:id/atender`, `POST …/asistencias/:id/sin-trabajo` | `dias-de-cuadrilla.editar` y `montos.ver` |
| `GET /dias-de-cuadrilla/pendientes` | `dias-de-cuadrilla.ver` |
| `GET`, `POST`, `PUT`, `DELETE /labores…`, `/labores/:id/formas…` | `labores.*` |
| `GET /labores/exportar` | `labores.exportar` y `precios-de-labor.ver` |
| `GET /labores/plantilla`, `POST /labores/importar` | `labores.importar` y `precios-de-labor.crear` |
| `GET`, `POST /precios-de-labor`, `POST /precios-de-labor/:id/anular` | `precios-de-labor.*` |

Cuerpo de `POST /dias-de-cuadrilla`:

```json
{ "claveDeIdempotencia": "uuid", "cuadrillaId": "uuid", "fecha": "2027-01-12", "localidadId": "uuid", "nadieTrabajo": false,
  "personas": [
    { "ref": "p1", "trabajadorId": "uuid", "situacion": "presente", "medioDia": true, "causaDelDiaIncompleto": "lluvia",
      "horas": null, "horasExtra": null },
    { "ref": "p2", "situacion": "presente", "medioDia": false, "primerDia": "2027-01-12", "motivoDelPrimerDia": null,
      "personaNueva": { "nombres": "Juan", "apellidos": "Pérez", "dpi": null, "sexo": "M",
        "vecindadDepartamentoCodigo": "…", "vecindadMunicipioCodigo": "…", "fechaDeNacimiento": null, "declaraMayoriaDeEdad": true } }],
  "tarjetas": [{ "ref": "t1", "formaDeLaborId": "uuid", "orden": 1, "dondeTexto": null,
    "lugar": { "cicloId": "uuid", "lugares": [{ "tipo": "parcela", "id": "uuid", "areaM2": null, "cantidad": null }] },
    "modoDeCantidad": "por_persona", "totalDelGrupo": null, "cadaUnoEnLoSuyo": false,
    "renglones": [{ "persona": "p1", "parte": null, "horas": null, "cantidad": "14.00", "lugares": null }] }] }
```

- `parte` nula: la calcula el servidor. `lugar.lugares` ausente en una siembra se rechaza (`falta_el_lugar`); vacío es «Toda la siembra».
- `renglones[].lugares` solo con `cadaUnoEnLoSuyo`; con `totalDelGrupo`, la `cantidad` del renglón va nula.
- **`personaNueva` es la de PL-CU** (`esquemaPersonaRapida` [C]) con sus reglas: sexo, departamento y municipio obligatorios (la pantalla propone los de
  la finca), fecha de nacimiento **o** declaración de mayoría de edad, y `revisarPrimerDia` (motivo si el primer día es anterior). La casilla **«Es
  mayor de 18 años» va sin marcar**, y al marcarla queda quién lo declaró y cuándo [C] (`mayoria_declarada_por`, `…_en`). Rigen
  `altas_con_jornadas_anteriores` y el aviso previo de posible duplicado. Las tres rutas de apoyo son propias porque las de PL-CU piden un `jornadaId`.
- La respuesta trae `diaId`, `version`, `avisos` y `labores` (número y lugar). **Nunca precios, jornales ni totales de dinero**, tampoco en el resultado
  guardado de la clave. Un cuerpo con `precio` se rechaza: el esquema es estricto.

### 9.2 Errores

Los que lee el caporal no usan palabras de oficina («complementaria», «borrador», «novedad»).

| Código | Texto |
|---|---|
| `dia_ya_anotado` | Ese día ya lo anotó Pedro López a las 5:42 p. m. Ábralo para corregirlo. — Si quien guarda no puede verlo: «Esa cuadrilla ya tiene anotado ese día. Pida ayuda a la oficina», sin nombre, hora ni enlace |
| `dia_cambiado` | Alguien cambió este día mientras usted lo corregía. Lo suyo sigue aquí: ábralo de nuevo y compare. |
| `clave_con_otro_contenido` | Esto ya se había guardado antes de su último cambio. Abra el día y compare. |
| `persona_en_planilla` | Juan Pérez ya está en la planilla del 15 al 20 de enero. Pida a la oficina que lo corrija. — La oficina lee, si está calculada: «Devuelva la planilla a borrador para corregirlo»; si está aprobada: «Se corrige en una complementaria» |
| `persona_con_mas_de_un_dia` | Juan Pérez ya tiene medio día anotado ese día. Aquí solo cabe otro medio. |
| `pago_por_dia_no_es_medio` | El pago por día va en medio día o día entero. Revise a Juan Pérez en Limpia. (Red de seguridad: la pantalla no ofrece otra parte) |
| `cuadrilla_con_jornada` | Esa cuadrilla ya tiene gente anotada ese día en «Contratistas y gente sin nombre». Pida a la oficina que lo revise. |
| `persona_sin_condicion` | Juan Pérez no estaba contratado el 12 de enero. |
| `falta_el_lugar` | Falta decir dónde se hizo Deshije. |
| `siembra_no_disponible` | «Papaya 2026» se cerró el 10 de enero. Elija otra o déjelo como trabajo general. — Desde PL-11c, una fecha anterior al cierre sí se admite |
| `labor_no_es_de_campo` | «Limpieza de oficina» no se anota en una siembra. Déjela como trabajo general. |
| `siembra_se_anota_en_cultivos` | Las labores de esta siembra se anotan en Cultivos. Déjela como trabajo general o avise a la oficina. |
| `labor_sin_enlace_con_cultivos` | «Limpia» no está enlazada con Cultivos. Avise a la oficina, o anótela como trabajo general. |
| `cultivos_apagado` | Esta labor es de una siembra y Cultivos está apagado. Actívelo para corregirla. |
| `dias_por_completar` | No se puede calcular: faltan 2 precios, 1 cantidad y 1 persona sin labor. (Con la lista y su enlace.) |
| `revisiones_sin_atender` | No se puede aprobar: falta revisar el trabajo en asueto de 12 personas. (Con la lista y su enlace.) |
| `novedad_no_sirve_para_la_revision` | Esa novedad no sirve: debe ser un monto vigente de Juan Pérez que no pague otra revisión. |
| `novedad_de_una_revision` | Esta novedad paga lo que la oficina revisó de Juan Pérez el 12 de enero. Corríjalo en El día de la cuadrilla. |
| `precio_con_trabajo_anotado` | Ya hay trabajo anotado con el precio anterior hasta el 14 de enero. Ponga el precio nuevo desde el 15. |
| `falta_motivo_de_la_rebaja` | El precio baja de Q12.00 a Q10.00: escriba el motivo. |
| `motivo_de_correccion_requerido` | Este día lo anotó otra persona: escriba por qué lo cambia. |
| `dia_fuera_de_alcance` | Este día tiene personas que usted no puede ver. Pida que lo corrija alguien con acceso a su grupo. |

### 9.3 Avisos (no detienen)

| Código | Texto |
|---|---|
| `sin_precio` | Falta el precio de Corte por caja. Quedó anotado; avise a la oficina. |
| `sin_cantidad` | Falta cuántas cajas: 4 personas en Corte. |
| `sin_labor` | Juan y Pedro quedaron sin labor. |
| `sin_labor_a_destajo` | Juan cobra por tarea y no tiene ninguna. Póngale su labor o avise a la oficina. |
| `descanso_o_asueto` | Es día de descanso o asueto: se paga con recargo. Quedó anotado y lo revisa la oficina. |
| `horas_por_revisar` | Las horas extra de Juan quedaron anotadas. La oficina las revisa antes de pagarlas. |
| `se_pagara_aparte` | Esto se pagará aparte, en otra planilla: la del 15 al 20 de enero ya está cerrada. |
| `ya_no_se_pagara` | La planilla del 15 al 20 de enero ya está cerrada: lo que quitó no estaba en ella y ya no se pagará. |
| `planilla_por_recalcular` | La planilla del 15 al 20 de enero ya está calculada: avise a la oficina para que la calcule de nuevo. |
| `tareas_en_novedades` | La oficina ya le anotó 14 cajas a Juan ese día. Revise que no sean las mismas. |
| `de_otro_grupo` | Juan cobra con otro grupo de pago. |
| `dia_atrasado` | Está anotando un día de hace 35 días. |
| `aplicaciones_por_revisar` | Había 2 aplicaciones anotadas con esta labor. Revise si van en la siembra nueva. |

### 9.4 Faltas

El caporal toca «Faltó» o «Pidió permiso», por persona. **No crea ninguna novedad de ausencia:** llamarla injustificada tiene
efectos laborales. La oficina ve «Faltas por clasificar» (PL-DIA-12) y de ahí registra la novedad. Mientras tanto, a un
jornalero no se le paga ese día; a quien tiene sueldo no se le descuenta, y el cálculo avisa cuántas faltas esperan.

**«Hoy no le tocaba»** (PL-DIA-19) saca a la persona del día **sin** falta: el eventual que no se llamó o a quien le tocaba descanso.
**«Enfermo o en el IGSS» no entra:** es un dato de salud y `seguridad` no lo ha visto (§23). El caporal marca «Faltó» o «Pidió permiso» y la oficina clasifica.

---

## 10. Enlace con Cultivos (PL-DIA-8a, PL-DIA-8b y PL-DIA-9)

### 10.1 Órdenes del mediador

`LugarDeLabor` vive en `CO/contratos/cultivos.contratos.ts`; lo demás, en `CO/contratos/cultivos-dia-de-cuadrilla.contratos.ts`.
`laborDelDiaId` es el `id` de `planilla.tarjetas_del_dia`. Salvo la del costo estimado, Planilla pide y Cultivos atiende, en la misma
transacción; sin Cultivos activo, Planilla **no** las envía. Planilla pasa los lugares sin interpretarlos: Cultivos los valida,
fija sus pesos y responde los errores del documento de centros (§7.4), que la pantalla muestra en la tarjeta.

**El enlace no espera a cables y pantes.** En el bloque 1 de la demo, `lugares` lleva **cero o una parcela** (`labores.parcela_id`, que ya
existe) y PL-DIA-8a crea `cultivos.lugares_para_labores` con siembras y lotes. CC-7 y CC-8 la amplían a varios lugares y a zonas; el contrato es el mismo.

| Orden | Datos | Respuesta |
|---|---|---|
| `cultivos.lugares_para_labores` | `localidadId`, `fecha` | Siembras abiertas (código, nombre, cultivo) con sus parcelas y áreas, y los tipos de labor enlazados. CC-8 suma `trabajadorIds` opcional, zonas, el lugar propuesto, si se recorre por vueltas, los de la última vez, los atrasados y los últimos de cada persona |
| `cultivos.registrar_labores_del_dia` | `diaId`, `fecha`, `localidadId`, `tarjetas[]` (`laborDelDiaId`, `laborDePlanillaId`, `cicloId` o nulo, `lugares`, `unidad`, `personas[]` con parte, horas y cantidad), `cambiarGente[]` (`laborDelDiaId`, `personas[]`), `retirar[]` (`laborDelDiaId`, motivo, `reemplazadaPor` o nulo) | `labores[]`: `laborDelDiaId`, `laborId`, `numero`, `textoDelLugar`; `aplicacionesPorRevisar[]` |
| `planilla.costo_estimado_de_labores` (**la atiende Planilla**, la pide Cultivos) | `localidadId`, `desde`, `hasta` | §10.4 |
| `cultivos.jornales_anotados` | `localidadId`, `fecha` | `labores[]`: números de las labores con jornales de Cultivos ese día (§19.24) |
| `cultivos.tipos_de_labor_para_planilla` | — | Tipos activos sin enlace |
| `cultivos.enlazar_tipos_de_labor` | pares `tipoDeLaborId`, `laborId` | — |
| `cultivos.asignar_costo_de_planilla`, `cultivos.anular_costo_de_planilla` | §13 | PL-11b |

**Al corregir**

- **Solo cambió la gente** (o sus horas y cantidades): `cambiarGente`. La labor **se conserva**, con su número; Cultivos da de baja los renglones que
  cambian, agrega los nuevos y vuelve a sumar jornales y unidades. Así no se sueltan las aplicaciones de abono o plaguicida, que apuntan a
  `labor_id` [C] (`aplicaciones.tablas.ts:42, 78`), ni el costo ya asignado.
- **Cambió la labor, la siembra o los lugares** (también la cantidad por lugar): Cultivos anula la anterior y registra otra en la misma orden. Las
  aplicaciones vigentes pasan a la nueva **si es la misma siembra**; si la siembra cambió, no se mueven solas: se avisa cuáles revisar, porque su costo
  está en la otra.

**Quién puede anotar en una siembra.** `cultivos.registrar_labores_del_dia` responde `siembra_se_anota_en_cultivos` si el origen no es `planilla`, si no hay
`origen_desde` o si la fecha es anterior a ella. No basta que la pantalla deje de ofrecer siembras: una petición directa crearía labores sin costo en una empresa
real. Se revisa al registrar una labor, también la que reemplaza a otra; `cambiarGente` y `retirar` siempre se admiten. Con el mismo criterio, `cultivos.lugares_para_labores` responde
sin siembras.

**Permiso:** la orden no exige `cultivos.labores.crear`; basta `planilla.dias-de-cuadrilla.crear`, y su descripción lo dice (aceptado por `seguridad`).
Cultivos aplica la seguridad por fila del operador: una siembra que no ve no existe.

### 10.2 Cambios en las tablas de Cultivos

`K/modulo.ts` suma `planilla` a `usaTablasDe`.

| Tabla | Cambio |
|---|---|
| `tipos_de_labor` | `labor_de_planilla_id uuid null`, llave compuesta a `planilla.labores`; único parcial `tipos_de_labor_labor_de_planilla_unica`. La división que propone la define el documento de centros |
| `labores` | `origen_de_jornales text not null default 'cultivos'` (`cultivos` o `planilla`); `labor_del_dia_id uuid null` → `planilla.tarjetas_del_dia (id, empresa_id)`; `unidad text null`; `unidades numeric(12,2) null` |
| `trabajadores_de_labor` | `trabajador_id uuid null` → `planilla.trabajadores (id, empresa_id)`, con índice; `parte numeric(5,4) null`; `horas numeric(5,2) null`; `unidades numeric(12,2) null`; `vigente boolean not null default true` |

Restricciones nuevas: `labores_origen_de_jornales_valido`; `labores_del_dia_validas` (`(origen_de_jornales = 'planilla') =
(labor_del_dia_id is not null)`, y entonces tarifa nula y costos en cero); único parcial `labores_labor_del_dia_unica
(labor_del_dia_id, ciclo_id) where estado = 'vigente'`, que impide registrar dos veces y permite una labor por siembra si
un cable cruza dos (CC-12); `trabajadores_de_labor_una_persona` (no jornalero y trabajador a la vez); único parcial
`trabajadores_de_labor_trabajador_unico (labor_id, trabajador_id) where vigente and trabajador_id is not null`.

**Datos personales.** De un trabajador de Planilla se copia **solo el nombre**: `trabajadores_de_labor_sin_dpi_de_planilla` (`trabajador_id is
null or dpi is null`). El DPI no debe llegar a quien tiene `cultivos.jornaleros.ver`.

Se **relajan** solo para `planilla`: `labores_jornales_en_medios` y `labores_tarifa_de_jornales` (hoy, con jornales exige
tarifa [C], `labores.tablas.ts:117-121`), y `trabajadores_de_labor_jornales_validos` (hoy pide medios mayores que cero [C]; admite 0 en lo que se suma al
día y cualquier parte).

**Partes que se redondean.** `labores.jornales` y `trabajadores_de_labor.jornales` son `numeric(8,2)` [C]: 5 de 8 horas (0.625) queda en 0.63. `jornales` guarda
la parte redondeada; en la labor, la suma exacta de las partes, redondeada una vez. Los reportes leen `coalesce(t.parte, t.jornales)` y redondean al final; si la labor no
tiene detalle de trabajadores, siguen leyendo `l.jornales`, como hoy [C] (`consultas-de-reportes-de-campo.drizzle.ts:12`).

**Privilegios.** `trabajadores_de_labor` pasa a `sin: ['delete']` y solo actualiza `vigente`. `labores` y `aplicaciones` siguen solo con su anulación; lo
demás lo hacen dos funciones acotadas a la empresa y a la localidad visible, que solo tocan labores de origen `planilla`:
`cultivos.recalcular_gente_de_labor(labor)` (suma los renglones vigentes; no recibe cifras) y `cultivos.pasar_aplicaciones_de_labor(anterior, nueva)`
(misma siembra; la anterior ya anulada). Las cuatro lecturas de `trabajadores_de_labor` filtran `vigente`.

**Montos:** `trabajadores_de_labor.monto` queda en 0. Cultivos nunca recibe lo que gana una persona, solo el estimado de la
labor completa, que pide cuando lo muestra y no guarda.

**Reportes que cambian.** «Jornales sin IGSS» excluye las labores de origen `planilla`: su afiliación la lleva Planilla, y hoy saldrían todas como no
afiliadas (hecho 18). «Jornales» las muestra con sus cantidades y «Lo paga Planilla» en lugar de Q0.00.

**Auditoría:** `cultivos.labores` pasa a recurso **sensible** con `cultivos.costos.ver`: su contenido guarda la labor completa, con la gente. Lo que
se anota al corregir no incluye el estimado.

### 10.3 Una sola puerta de costo

- **«De Planilla» queda bloqueada en toda empresa real hasta unir PL-11b y PL-11c.** Ya lo hizo CU-JOR, con `niveles: []` [C]: también se ignora lo que se escriba en la
  base. PL-DIA-8a cambia `cultivos.jornales.origen` a `niveles: ['instalacion']` y crea `cultivos.jornales.origen_desde` con el mismo nivel. Ninguna empresa lo ve ni lo puede
  fijar; solo lo pone la instalación de la demo. Rige solo con Planilla activa. PL-11c lo pasa a `empresa`. La lista de configuración solo muestra lo de cuenta y empresa [C]
  (`listar-variables-editables.ts`), así que no sale en ninguna pantalla. En `K/configuracion.prueba.ts` cambia el nivel esperado; que un `planilla` guardado en una empresa se ignore, y
  la prueba de la API, siguen iguales. Sin PL-11 no habría doble costo, pero **tampoco costo**: el
  provisional de la cosecha tiene como tope el saldo del auxiliar [C] (`K/dominio/costo-provisional.ts:43-47`). Ejemplo del
  contador: Q100,000 presupuestados, de ellos Q45,000 de mano de obra, y 8,000 de 10,000 cajas cortadas. De lo demás van gastados Q44,000 (80 % de
  Q55,000): la fruta entra a bodega con Q44,000 en vez de Q80,000 y la ganancia sale Q36,000 más alta.
- Al desbloquearse (PL-11c), las dos pasan a nivel `empresa`, se muestran **solo con Planilla activa** y quedan auditadas. Lo que la demo tenía por instalación deja de regir y se vuelve a
  poner por empresa; si estaba en el archivo JSON, se quita antes, porque la aplicación no arranca con una clave que ya no admite ese nivel [C] (`archivo-de-instalacion.ts`). La
  fecha no puede ser anterior al día siguiente del último período aprobado sin costo asignado: lo aprobado antes nunca llegaría a la siembra.
- Antes de esa fecha, el día no ofrece siembras, el servidor las rechaza (`siembra_se_anota_en_cultivos`, §10.1) y las labores se registran en Cultivos, como hoy. Desde esa fecha, el
  formulario de Cultivos no admite jornales («Los jornales se anotan en El día de la cuadrilla»), pero sí máquina y área, y
  el día sí ofrece siembras.
- Una labor de Planilla no escribe en `costos_del_ciclo` ni publica `cultivos.jornales_devengados`.
- **El cierre se impide desde PL-DIA-8b:** «A esta siembra le falta la mano de obra de 12 labores», mientras haya renglones pendientes (§10.4)
  o falte el séptimo de una semana con labores de esa siembra.
- **En la demo,** la siembra que enseña **ganancia** lleva sus jornales con origen Cultivos, anotados antes de `origen_desde`, que es una sola para toda la instalación. En las que usan esta pantalla, la rentabilidad dice «No
  incluye la mano de obra anotada en El día de la cuadrilla».
- No se anula desde Cultivos: «Esta labor se anotó en El día de la cuadrilla: corríjala allí.» Con esto ya no hace falta el
  aviso `cultivos.labor_por_anular` de `diseno-planilla.md` §4.2.
- **Traer las labores de Cultivos:** un botón en «Labores y precios» crea en Planilla las que falten, con forma por día y el
  jornal de cada persona, o a destajo con la unidad que proponga el tipo de labor; siempre sin precio. La oficina ajusta la forma y el precio.

### 10.4 Costo estimado

**Regla común con `diseno-centros-de-costo.md`** (decidida, §23): se muestran **tres cifras**, nunca una mezclada.

1. **Costo registrado:** lo que está en el auxiliar.
2. **Mano de obra estimada, por confirmar:** con séptimo, bonificación, cuotas y prestaciones.
3. **Total con lo estimado.** Solo de aquí sale el costo por caja, marcado «provisional».

El pago directo es apenas el 57 % de lo que cuesta un jornal al mínimo (Q758.16 de Q1,325.14 por semana, en 2027). Por eso no se suma solo.

**Quién calcula qué.** Planilla entrega el salario y Cultivos aplica **sus** factores, que ya existen [C] (`K/configuracion.ts:33-48`), para no pedirlos
dos veces:

| Respuesta de `planilla.costo_estimado_de_labores`, por labor | Cómo |
|---|---|
| `laborDelDiaId` | |
| `salarialCentavos` | Pago directo pendiente + complementos (sin el tiempo que cortó la empresa) + séptimo (la suma ÷ el divisor de la empresa; sin él para quien tiene sueldo) |
| `salarialConIgssCentavos` | La parte de quienes cotizan |
| `bonificacionCentavos` | Mensual ÷ 30 × parte del día × (1 + 1 ÷ divisor); con sueldo, sin el descanso |
| `renglonesPendientes`, `renglonesIncompletos` | Conteos: los que faltan de aprobar, y los que están sin precio o sin cantidad |

Cultivos suma `salarial × factor_de_prestaciones + salarialConIgss × factor_de_cuotas_patronales`. **Si la empresa no fijó su factor de
prestaciones**, el estimado usa lo que provisiona (orden `planilla.prestaciones_que_provisiona`): 20.83 % o, con la reserva para
indemnizaciones, 20.83 % más su cifra vigente (§19.22). **Si un factor está en 0**, dice «Faltan las cargas: póngalas en la
configuración» y no da costo por caja. Con algún renglón incompleto dice «Faltan precios o cantidades en 2 labores», nunca Q0.00, y tampoco hay costo por caja.

**Lo que no trae**, y la pantalla lo dice: las horas extra por revisar y el trabajo en asueto o descanso. Cuando la oficina los
atiende, entran (PL-DIA-8c, §19.12).

- **Se pregunta y no se copia:** al completar un precio, el estimado queda al día sin otra orden.
- **Lo pendiente se mide por renglón, no por labor.** Una labor se puede pagar en dos planillas (gente de dos grupos, o una complementaria). Hasta PL-11b, todo
  renglón está pendiente. Desde PL-11b, mientras su novedad no esté en una planilla aprobada o pagada; el de quien tiene sueldo, mientras no haya
  recibo aprobado de ese período. Un renglón en asueto pagado aparte, que no tiene novedad propia, deja de estar pendiente cuando la de su revisión está en una planilla aprobada (§7.5). La función devuelve **solo lo pendiente**, así el estimado baja a medida que entra el costo real.
- **Quién lo ve.** En la siembra, el total, con `cultivos.costos.ver`. **En la labor no se muestra:** con una sola persona sería su pago del día, y con
  varias a destajo saldría el de todas. Después podrá salir con `cultivos.costos.ver` **y** `planilla.montos.ver`; sin los dos la API responde `null`. La misma
  regla vale para el costo real de PL-11 y para `GET /cultivos/ciclos/:id/costos`.
- El mínimo de 3 personas de los reportes por centro es del otro documento (CC-10); Cultivos lo cuenta con `trabajador_id`, sin pedir nada a Planilla.
- La función responde completo aunque quien consulta no vea todos los grupos de pago; si no, el total cambiaría según quien mire. Comprueba
  **adentro** que ve la localidad (§7.8); el permiso de costos lo exige la ruta.
- Con Planilla apagada, no sale el renglón.
- **Si no alcanza el tiempo para la demo:** pago directo en renglón aparte, sin sumarlo y sin costo por caja.

### 10.5 Personas

El día usa solo trabajadores de Planilla. Los `jornaleros` de Cultivos quedan para quien no tiene Planilla. PL-JC los
vincula (`jornaleros.trabajador_id`), sin borrarlos, para que los reportes por persona junten su historia.

---

## 11. Pantallas

### 11.1 Dónde se abre

Ruta `/planilla/dia`, sección Operación. En el menú de Cultivos, una entrada con el mismo destino, `requiereModulo:
'planilla'` y el permiso `planilla.dias-de-cuadrilla.crear`. Es la misma página: Cultivos no importa nada de Planilla.

**El caporal ve una sola entrada:** «El día de la cuadrilla». Hoy habría tres casi iguales, y quien abriera la equivocada quedaría trabado al final.
«Jornadas de cuadrilla» (PL-CU) pasa a llamarse **«Contratistas y gente sin nombre»**; «Asistencia del día» sale del menú y se abre desde Novedades, para la oficina.
Son textos: rutas y permisos no cambian.

### 11.2 Celular, paso a paso

**Encabezado (0 toques casi siempre).** La última cuadrilla que anotó este usuario, su finca y la fecha de hoy. Debajo, la tira del período:
`L ● M ● M ◐ J ○ V ○ S ○`, con lleno, a medias (con pendientes) o vacío. Con lectura de pantalla: «Martes 12, completo». Si es
asueto o descanso, o si ya hay gente anotada en la pantalla de contratistas, lo dice **aquí**, antes de empezar.

**1. ¿Quién vino?** Todos presentes, con la leyenda «Propuesto según el sábado 9». Nombre y código, siempre en el mismo orden.
- Un toque en el nombre abre: Vino · Medio día · Faltó · Pidió permiso · **Hizo horas extra**. Con PL-DIA-19, también «Hoy no le tocaba» y «Vino unas
  horas».
- «Medio día para todos» y «Nadie trabajó». El primer medio día pregunta la causa y la aplica a todos; en el menú de cada quien se cambia. Si las horas
  escritas quedan bajo la jornada, hace la misma pregunta.
- «Agregar a alguien»: buscador con quien ya existe o alta rápida (§9.1), si tiene `planilla.trabajadores.crear`.

**2. Labores.** Tarjetas propuestas: «Corte · por caja — Papaya 2026, Lote 3 — 8 personas».
- «Agregar labor»: primero las recientes, con precio antes que sin precio. Elegida la labor, el **lugar**: con Cultivos, la
  siembra por su nombre (si solo hay una, no se pregunta) y su lote, o «Trabajo general»; con CC-8b, el selector de pantes y cables. Sin Cultivos, «¿Dónde?»,
  texto opcional con los últimos usados.
- Al abrir una tarjeta sale la gente: arriba quien no tiene labor, abajo los demás con la suya. **Un toque agrega o quita.**
  «Todos los que quedan (6)».
- **A destajo**, un interruptor «Cada uno lo suyo / Total del grupo» (§6.8), teclado numérico y «Siguiente». «Misma cantidad a todos» dice el resultado
  antes de aplicarlo: «4 personas × 45 = 180 cajas». Por hora, «Mismas horas a todos».
- **Siempre la suma** en la tarjeta: «4 personas, 180 cajas en total».
- Quien está en dos tarjetas muestra «Medio día». Un toque lo cambia entre las partes que se pueden guardar. En una labor aparte dice «aparte del jornal».

**3. Barra fija abajo.** «28 presentes, igual que el sábado 9» o «26 de 28 con labor. Faltan: Juan, Pedro», y el botón **«Guardar martes 12»**. No hay ventana de
confirmación: la barra ya dice cuántos y qué día. Al terminar: «Guardado», las sumas («Corte: 180 cajas») y «Seguir con el miércoles 13».

**Corregir:** la tira abre el día guardado, con la misma pantalla y el botón «Guardar cambios». Quien ya está en una planilla
sale con candado y su período. El motivo se pide solo en los casos de §8.2.

**Nunca aparece** una casilla de precio, un jornal ni un total de dinero. Con `planilla.precios-de-labor.ver`, la tarjeta dice «Q12.00
por caja».

**Palabras.** «Horas extra», «Todo el día», «Medio día», «Un rato». Se muestra el **nombre** («Papaya 2026») y se evitan «siembra» y «ciclo» donde se pueda;
donde haga falta, «siembra», que será la palabra de todo Cultivos cuando se haga CU-TXT (§23).

### 11.3 Si falla el envío

| Pasa | La pantalla |
|---|---|
| Se corta la señal | «Todavía no se ha guardado» y «Reintentar». No borra nada. El reintento lleva la **misma** clave |
| La respuesta se perdió, pero sí se guardó | El reintento devuelve lo mismo: «Guardado». Sin duplicar |
| Se cambia algo antes de reintentar | Clave nueva; si el primero sí entró, sale `dia_ya_anotado` con «Abrir y comparar». Si el teléfono repite la clave por error, el servidor lo nota (`clave_con_otro_contenido`) |
| Venció la sesión | «Vuelva a entrar. Lo último guardado en el borrador es de las 5:40 p. m.»: la hora **real** del último borrador aceptado. Pedir la contraseña sin salir de la pantalla es PL-DIA-22 |
| El teléfono cerró la página | Al volver: «Tiene un borrador de las 5:40 p. m.» — Seguir / Empezar de nuevo |
| Error en una persona | Se abre su tarjeta, con el mensaje junto a su nombre |

El borrador se envía al cerrar cada tarjeta y a los 15 segundos del último cambio. Si falla, no estorba: una nota pequeña,
«Borrador sin guardar».

### 11.4 Las demás

- **Labores y precios** (administración): lista con forma, unidad y precio vigente; ficha con sus formas y el historial;
  «Precios que ya no alcanzan» arriba; ayuda fija: «El precio es solo salario. El séptimo día y la bonificación se suman aparte».
- **Precios pendientes:** aviso arriba de esa lista y en la planilla, con el botón «Poner precio».
- **Planilla:** los pendientes de §1.2, cada uno con su enlace y su acción («Poner precio», «No se le dio trabajo», «Atender»); y la línea «Medios
  días que paga la empresa: 12 personas, Q780.00», con el importe solo si ve montos.
- **Escritorio:** misma página en dos columnas (gente a la izquierda), para que la oficina pase el cuaderno.

Piezas (página de hasta 120 líneas): `ElDiaDeLaCuadrilla.vue`; componentes `TiraDeLaSemana`, `AsistenciaDelDia`,
`TarjetaDeLabor`, `PersonasDeLaLabor`, `BarraDeGuardar`, `ElegirLugar`; composables `usarDiaDeCuadrilla`,
`usarBorradorDelDia` y `usarEnvioDelDia`; lógica pura y probada en `edicion-del-dia.ts` y `partes-del-dia.ts`.

---

## 12. Recibo, libro, reportes, permisos y configuración

### 12.1 Recibo (PL-DIA-11, requisito del CT art. 27 según E10, 7)

La boleta imprime hoy concepto y «cantidad × valor», sin fecha ni labor [C] (`boleta-de-pago.ts:39-51`). La constancia de días o tareas se debe **sin
importar en qué pantalla se anotó**, así que cubre toda novedad de días, horas o unidades (también las de «Novedades» y las de PL-CU):

- Las líneas del mismo concepto se agrupan («Destajo — 6 días — Q820.00») y debajo va «Detalle de lo trabajado»: **fecha siempre**, labor
  cuando existe, se paga por, cantidad u horas, precio e importe. Una fila **por novedad**; si varias labores por día comparten una, los
  nombres van juntos («Ensarte y limpia — 1 día»), sin repartir el dinero.
- Los complementos salen en su línea con los días: «Complemento al salario mínimo (12 y 14 de enero)». Lo que cortó la empresa se dice: «Medio día pagado
  completo por lluvia».
- Sale siempre que haya detalle; no se configura. Sube la versión del formato del recibo.
- Es obligatorio antes del primer cliente. **En la demo, solo si sobra tiempo:** se muestra el recibo de hoy.

**Libro de salarios:** las horas ordinarias dejan de quedar vacías para quien va a destajo [C] (`libro-de-salarios.ts:72-80,
113`) si sus días vienen de esta pantalla: partes **trabajadas** × horas de su jornada.

### 12.2 Reportes (imprimen y exportan)

| Reporte | Paso | Permiso adicional |
|---|---|---|
| Trabajo por día: fecha, persona, labor, lugar, forma, cantidad; con importe | PL-DIA-12 | `planilla.montos.ver` para el importe |
| Quién necesitó complemento y en qué labor: para revisar un precio bajo o a quien llega solo unas horas | PL-DIA-12 | `planilla.montos.ver` |
| Hoja semanal en blanco, con los nombres en el orden de la pantalla | PL-DIA-12 | — |
| Lista de precios vigente, para anexarla al contrato | PL-DIA-22 | `planilla.precios-de-labor.ver` |
| SABADO-2 | **Hecho (2026-12-26), ver §6.4.** Horario corto por empresa y cuadrilla; el día corto se mide sobre sus horas; extra tras la salida o desde el límite semanal | Servidor y cliente | SEMANA-QA | Primera finca |
| REMATES | **Hecho (2026-12-26),** servidor y pantallas, sin migraciones. Ver «REMATES» al final de §6.4 | Servidor y cliente | — | — |
| Precios distintos en la misma labor (E10, 6) | Con las excepciones por persona | `planilla.precios-de-labor.ver` |

La captura es operación: no lleva Excel.

### 12.3 Permisos

`planilla.labores.ver`, `.crear`, `.editar`, `.eliminar`, `.importar`, `.exportar`; `planilla.precios-de-labor.ver`, `.crear`,
`.anular`; `planilla.dias-de-cuadrilla.ver`, `.crear`, `.editar`, `.anular`. Descripción de `.crear`: «Anotar el día de una cuadrilla (crea lo que se paga a
cada persona y su labor en Cultivos)».

La migración los da a quien ya hacía **lo mismo** en PL-CU, donde contar gente y asignarle trabajo con nombre son permisos distintos [C]
(`jornadas-de-cuadrilla.rutas.ts`):

| Recibe `planilla.dias-de-cuadrilla.` | Quien tiene `planilla.jornadas-de-cuadrilla.` |
|---|---|
| `ver` | `ver` |
| `crear` | `repartir` |
| `editar` | `repartir` **y** `anular` |
| `anular` | `anular` |

Los de labores y precios (sin importar ni exportar), a quien tenga `planilla.conceptos.editar` **y** `planilla.montos.ver`. Cubre `core.rol_permisos` y
`core.usuario_permisos`; en los pares, cuenta lo que la persona tiene sumando sus roles solo si está en el mismo rol o es directo: no se arma un par con dos
roles. El caporal no recibe el de ver precios.

### 12.4 Configuración (`configuracion-de-dias.ts`)

| Clave | Valor por omisión | Niveles | Auditada | Qué hace |
|---|---|---|---|---|
| `planilla.minimo.complemento` | `todos` (dueño, 2026-12-23) | cuenta, empresa | Sí | `todos`, `destajo_y_horas` o `apagado` (§4.4). Apagarlo pide motivo y deja quién y cuándo |
| `planilla.minimo.piso_del_jornal` | `true` | cuenta, empresa | Sí | Quien tiene jornal pactado no gana menos por hacer una tarea, ir por hora o estar en una labor por día más barata. Apagarla deja aviso, motivo al aprobar y contingencia |
| `planilla.dias.pago_por_lluvia` (PL-DIA-20) | `dia_completo` | cuenta, empresa | Sí | `dia_completo` o `lo_trabajado`, con motivo y el aviso que dicte el abogado |
| `planilla.dias.sin_labor` | `avisar` | empresa, instalación | No | `avisar` o `impedir` guardar con presentes sin labor |
| `planilla.dias.dias_de_borrador` | `15` | instalación | No | Cuándo se descarta un borrador |
| `planilla.jornada.limite_semanal` (PL-DIA-13) | `44` | empresa, instalación | Sí | 44, 45 o 48 horas. El abogado confirma el predeterminado |

**Nombres confirmados (2026-12-23):** `planilla.dias.pago_por_lluvia` y los tres valores de `planilla.minimo.complemento` (`todos`, `destajo_y_horas`, `apagado`) son los que dio
el representante (§23), siguen `<modulo>.<grupo>.<nombre>` y no chocan con ninguna clave de hoy, de PL-CU ni de PL-MIN27 [C]. Cada valor lleva su etiqueta en
`P/etiquetas-de-configuracion.ts`: la pantalla nunca muestra `destajo_y_horas`.

Las tres de pago van por **cuenta y empresa** porque así lo decidió el dueño para el complemento (E1, 10), y manda la empresa. El patrón ya
existe [C] (`K/configuracion-de-cosechas.ts:16`). **No** se configura: la cifra legal (una para toda la instalación, por fecha, y ninguna empresa la
aplaza), el piso de la hora extra, el recargo de asueto y descanso, ni el pago del tiempo que corta la empresa.

De Cultivos: `cultivos.jornales.origen`, `…origen_desde` (por empresa y auditadas desde PL-11c, §19.21) y los dos factores de carga (§10.4). Se reutilizan de PL-CU
`personas_de_otro_grupo`, `jornadas_en_otra_localidad`, `reparto_de_unidades`, `altas_con_jornadas_anteriores` y `dias_para_avisar_jornada_antigua`;
`encargado_obligatorio` cambia a `false` (§6.1). **No** aplica `mixto_con_tareas`: aquí manda la labor (E10, 8a).

### 12.5 Auditoría

| Recurso | Acciones | Contenido |
|---|---|---|
| `planilla.dias-de-cuadrilla` | `corregir`, `anular`, `confirmar` (atender una revisión, «No se le dio trabajo») | El día antes, por persona y labor, **sin precios ni importes**; el motivo, si se pidió |
| `planilla.labores` | `inactivar`, `reactivar`, `eliminar`, `corregir` | La labor con sus formas |
| `planilla.precios-de-labor` | `crear`, `anular`, `corregir` (completar pendientes) | Precio anterior y nuevo, motivo, cuántos renglones |

Los tres entran en `core.recursos_de_auditoria_permanente`. `planilla.precios-de-labor` es **sensible**: su contenido pide
`planilla.precios-de-labor.ver`. `cultivos.labores` también pasa a sensible (§10.2). Las variables auditadas usan `planilla.configuracion`.

### 12.6 Con módulos apagados

| Situación | Qué pasa |
|---|---|
| Sin Cultivos | No se ven siembra, división, «Cada uno en lo suyo», la cantidad por área, «Traer las labores de Cultivos» ni el costo estimado. «¿Dónde?» es texto |
| Sin Planilla | No existe la pantalla, ni en el menú de Cultivos; las labores se registran como hoy |
| Se apaga Cultivos con días ya anotados | El lugar se sigue leyendo (`texto_del_lugar`). Corregir esa tarjeta lo rechaza y lo explica; las demás sí |
| Se apaga Planilla con origen `planilla` | Lo impide `impedimentosAlDesactivar` de Cultivos: «Cultivos toma los jornales de Planilla desde el 01/01/2027: cámbielo primero». El mecanismo ya existe [C] (`definicion-modulo.ts:145`) |
| Sin ninguna cuadrilla | «Cree su primera cuadrilla», con lo que ya se sabe propuesto, si puede; si no, a quién pedírselo |

---

## 13. Costo real por labor (PL-11, antes del primer cliente con Cultivos y Planilla)

Orden obligatorio: primero corregir, después encender.

1. **PL-11a. Corregir** las tres consultas del hecho 12 y poner `moduloDeRubro` por parte de costo, hoy `null` fijo [C]
   (`P/dominio/eventos-de-planilla.ts:179`, `reparto-de-provisiones.ts:181`). Prueba: el mismo recibo con una y con tres
   filas de costo da la misma partida.
2. **Reparto por línea** (E10, 7a). Tabla `planilla.repartos_de_linea`: `linea_id` (en cascada con la línea), `recibo_id`,
   `localidad_id`, `grupo_de_pago_id`, `tarjeta_id` null, `destino`, `localidad_de_destino_id`, `departamento_id` null,
   `modulo_de_rubro` null, `monto numeric(14,2)`; único `(linea_id, coalesce(tarjeta_id, uuid cero))`. `costos_de_recibo`
   queda como su resumen, una fila por tarjeta. Esa tabla ya tiene `labor_id` y `jornales`, que nadie llena [C] (`costos-de-recibo.tablas.ts:34-35`): PL-11a **quita `labor_id`**, con su índice
   y su `check`, porque Planilla no puede apuntar a Cultivos, y usa `tarjeta_id` con llave a `tarjetas_del_dia`. `jornales` se queda, con la suma de partes de esa tarjeta.

| Línea | Se reparte según |
|---|---|
| Jornal, hora, destajo, extra | Directo a su labor; el jornal compartido, por partes del día. Si la `dias` paga más que la suma de partes de sus renglones, la diferencia es tiempo perdido y va al destino de la persona: medio día en Limpia, cortado por lluvia, con jornal de Q130.00, son Q65.00 a la labor y Q65.00 al destino |
| Sueldo | Importe del período ÷ días pagados × parte del día de cada tarjeta; el resto, al destino de la persona |
| Complemento de una fecha | `perdidoMínimo` y `perdidoJornal` (§4.4) son tiempo perdido; lo demás, a la labor, según lo que faltó en cada una. Caso 11: Q13.18 y Q63.18. Caso 35: Q15.00 y Q65.00 |
| Séptimo | Lo que cada labor ganó en **esa semana** |
| Asueto | Lo ganado en la semana que dio su promedio |
| Bonificación | Por día y, dentro del día, por lo ganado en cada labor. La del descanso sigue el reparto del séptimo; la del asueto, el del asueto |
| Cuota patronal y provisiones | La base que cada labor aportó |
| Sin labor, o tiempo perdido por la empresa | Destino de la persona |

   Centavos por mayores residuos y, si empatan, por orden de tarjeta. La suma da exactamente la línea.

   **Regla fija: toda tarjeta de siembra se reparte con destino `produccion` y módulo `cultivos`,** sin mirar el destino de la persona ni el de la
   labor. Hoy la transitoria solo se usa si el destino es producción y hay módulo de rubro [C] (`planilla-lineas.ts:47-52`): con una persona de administración,
   el costo iría a gasto **y** a la siembra.
3. **PL-11b. Asignar.** Al aprobar, `cultivos.asignar_costo_de_planilla` con `planillaId`, `fechaDeDevengo` y, por tarjeta,
   `salarialCentavos`, `cargasCentavos`, `sinIgssCentavos` y `liberacionesCentavos`, que **resta**: la liberación de provisiones acredita la misma
   transitoria [C] (`planilla-lineas.ts:158-159`). Nunca persona ni recibo. Solo lo que Contabilidad asentó como
   costo: no van las prestaciones que cancelan provisión, los reintegros ni la cuota asumida (E10, 7d). Cultivos lo guarda en:

   `cultivos.costos_de_planilla`: `id`, `empresa_id`, `localidad_id`, `ciclo_id` null, `labor_id` null, `labor_del_dia_id` (→
   `planilla.tarjetas_del_dia`), `planilla_id` (→ `planilla.planillas`), `tipo` text, `fecha_del_hecho`, `fecha`, `salarial`, `cargas`, `sin_igss`, `liberaciones`
   numeric(14,2). `costos_de_planilla_siembra_completa`: `(ciclo_id is null) = (labor_id is null)`; los dos nulos son **trabajo común del campo**, cuya única
   referencia es la tarjeta. Único `costos_de_planilla_unico (planilla_id, labor_del_dia_id, coalesce(labor_id, uuid cero), tipo)`, con `tipo` `cargo` o
   `reversa`. Solo se agrega. **Su `id` es el `origen_id`** de la fila de
   `costos_del_ciclo`, con el origen nuevo `planilla`: una labor puede recibir costo de dos planillas sin chocar con el único
   del auxiliar (E6 §7). La lista de orígenes también está escrita en las migraciones 0026 y 0029 [C]. Anular la planilla
   agrega la fila contraria.
4. **Contabilidad.** Planilla carga `mano_de_obra_por_asignar`, que ya existe, y una regla nueva para Cultivos la descarga por el mismo importe y localidad:

   | Caso | Debe |
   |---|---|
   | Siembra en producción | Cultivos en proceso |
   | Plantación en formación | Plantaciones en formación, con la regla por clase que ya existe [C] (`cultivos-comunes.ts:30`) |
   | Trabajo común del campo | Costos agrícolas por distribuir. Entra a la bolsa de la finca, que hoy no recibe jornales [C] (`bolsa-de-la-localidad.drizzle.ts:21-28`), y de ahí a las siembras con el reparto que ya existe |

   **Prueba de cuadre:** la transitoria queda en cero por planilla y localidad con los tres casos, una liberación de provisiones y una anulación. Si no, se avisa. Hasta
   PL-11b, el trabajo común se contabiliza como producción.
5. **PL-11c. Cierres.** El rechazo del cierre ya viene de PL-DIA-8b. Aquí se suma:
   - **Siembra ya cerrada:** el trabajo con fecha anterior al cierre se admite y va a variación (requisito C-1, E9).
   - **Entre meses, solo aviso:** «Labores sin planilla aprobada», con cantidad e importe estimado **con cargas**, en `avisos-de-cierre.drizzle.ts`.
   - **Al 31 de diciembre, una de tres**, porque cambia el ISR del año: cortar la planilla al 31, registrar la estimación con su reversa, o dejar constancia del
     contador con motivo de que no es importante. Tal como el cierre de hoy, pide motivo y no bloquea.
   - «Costo por centro» lleva la nota «Por fecha del trabajo; Contabilidad lo registra en la fecha de la planilla».

Hasta entonces todo el costo va, como hoy, al destino de la persona, y la siembra solo muestra el estimado: no hay doble costo.

---

## 14. Después

- **Excepciones de precio por siembra o lote:** tabla de Cultivos con llave a `planilla.formas_de_labor`; Planilla la
  consulta por orden al guardar. Gana lote, luego siembra, finca y general.
- **Excepción por persona o puesto:** con motivo de lista (eficiencia, antigüedad, puesto, dificultad) y su reporte.
- Destino propio para el trabajo en la casa del dueño. Contrato escrito y aviso de tiempo parcial. Que la empresa pueda exigir motivo en toda corrección. Pedir la contraseña sin salir
  de la pantalla.
- Mover costo entre siembras. Medir el mínimo por semana. Hora y destajo en Cultivos sin Planilla. Ganadería, con el mismo
  enlace. Enlazar «construcción o mejora» con la obra de Activos fijos.

---

## 15. Migraciones y convivencia

### 15.1 Migraciones

Los números se asignan al unir. Según `DONDE-QUEDAMOS.md`, PL-CU y PL-MIN27 van desde Planilla 0096; las de este diseño, después.

| Migración | Contenido | Paso |
|---|---|---|
| Planilla A | Columnas y restricciones de `novedades`; `lineas_de_recibo.fecha` y `tiempo_perdido`; valores nuevos en los `check` | PL-DIA-1 y 2a |
| Planilla B (a mano) | Conceptos en empresas existentes; `complementos_ya_pagados` | PL-DIA-1 y 2a |
| Planilla C | `labores`, `formas_de_labor`, `precios_de_labor`; permisos y auditoría permanente | PL-DIA-3 |
| Planilla D | Las seis tablas del día, la llave de `novedades` hacia ellas, `operaciones_idempotentes.resumen`, el `check` de papeles de intervinientes y permisos | PL-DIA-5a |
| Planilla E (a mano) | Funciones y disparadores de §7.8; `registrado_en_la_fecha` nueva (borrar la anterior: cambia la firma) | PL-DIA-5a y 5b |
| Cultivos A | §10.2, con sus dos funciones | PL-DIA-8a |
| Planilla G | `puestos.sin_limite_de_jornada`; valores de causa y de atención | PL-DIA-13 y PL-ASU |
| Cultivos B y Planilla F | §13 | PL-11 |

**Datos existentes:** nada que convertir. Volver a crear un `check` revisa la tabla completa; sin clientes, es inmediato. Las columnas nuevas aceptan nulo o traen un
valor por omisión que significa «como hoy».

**Toda función nueva** declara su ruta de búsqueda y su permiso, como exige R-6.

### 15.2 Ramas y pantallas vecinas

| Con | Cuidado |
|---|---|
| PL-CU | Requisito. Se amplían sus funciones. **Conviene que se una ya con `encargado_obligatorio` en `false`** y con los nombres de menú de §11.1 |
| CU-CT-c | Unirla antes: reescribe el cierre de siembra y sus migraciones pasan a ir desde Cultivos `0065`. CU-5de y CU-9d ya están en `integracion-b` |
| Centros de costo | **PL-DIA-8a va antes que CC-7 y CC-8**, que amplían sus órdenes. CC-8b (selector) va antes que PL-DIA-9b; CC-10a, después de PL-DIA-8b |
| PL-MIN27 | Requisito para calcular enero de 2027 |
| CU-JOR, CC-3, MOD-VIS-2 | Ocultar `cultivos.jornales.origen` ya lo hizo CU-JOR; se vuelve a mostrar en PL-11c. MOD-VIS-2 toca menú y configuración de Cultivos: no se une a la vez que CC-3 |
| PL-8b, PL-8f-B | Tocan descuentos, no lo devengado. Coinciden en `motor.ts` y en los conceptos de ley: unir de uno en uno |
| «Asistencia» en Novedades | Se conserva para gente sin cuadrilla. Su texto dirá: «Si anota labores, use El día de la cuadrilla» |

---

## 16. Volumen y desempeño

Una cuadrilla de 30 con 6 labores: 1 día, 30 asistencias, 6 tarjetas, unos 36 renglones y 36 novedades. Con 10 cuadrillas y
26 días al mes: 260 días y unos 9,400 renglones; al año, alrededor de 113,000. Con «Cada uno en lo suyo», las tarjetas pasan de 6 a unas 25 por día y los renglones no
cambian. Es cálculo, no medición. Los índices de §7 bastan; no hace falta particionar.

- Guardar usa un número **fijo** de consultas, sin importar cuánta gente haya. Una prueba las cuenta con 5 y con 30 personas.
- El límite de espera de un candado es de 5 s [C] (`tiempos-de-espera.ts:7`). Si se vence: «Hay mucha gente guardando.
  Intente de nuevo», y la clave protege el reintento.
- Metas para PL-DIA-10 (E2 §6): día repetido, 1 min; 30 personas y 6 labores con propuesta, 3 min; desde cero, 4; una cantidad
  distinta por persona, 5; **bananera con 20 personas en pantes propios, 5** (el agrónomo calcula 4). Mediana y peor de cinco intentos, en un teléfono barato, comparando con
  la hoja: **un guardado rápido con un error no cuenta**.

---

## 17. Pruebas con cifras

Mínimo agrícola diario, resto del país: Q119.21 en 2026 y Q126.36 en 2027 (confirmado en la agencia oficial de noticias; falta cotejar el Acuerdo 244-2026). Divisor
del séptimo: 6. Jornada de 8 horas y sin asuetos, salvo que se diga. Cifras recalculadas el 2026-12-23.

| # | Caso | Resultado |
|---|---|---|
| 1 | 2026: un día a destajo de Q80 y cinco de Q150 | Complemento Q39.21; base de la semana Q869.21; séptimo **Q144.87** |
| 2 | Lo mismo en 2027 | Complemento Q46.36; base Q876.36; séptimo **Q146.06** |
| 3 | Semana del 28-12-2026 al 3-1-2027, Q80 a destajo el miércoles 30 y Q80 el sábado 2 | Q39.21 y Q46.36: cada fecha con su mínimo. (Antes usaba el 31, que es medio asueto) |
| 4 | 2027: 8 h a Q12.00 | Cuenta 1 día; Q96.00 + complemento Q30.36. Seis días así: séptimo Q126.36 |
| 5 | 2027: 10 h a Q16.00 | 8 × 16 = Q128.00 y 2 × 24 = Q48.00: **Q176.00** (Q16.00 supera la hora mínima, Q15.795) |
| 6 | Jornal de Q130 y 2 h de más | Q130.00 + Q48.75 = **Q178.75** |
| 7 | Medio jornal de Q120, 3 tareas a Q25 y 2 h a Q16 | Q60 + Q75 + Q32 = **Q167.00**; un solo día (½ + ¼ + ¼); sin complemento |
| 8 | Reparto del séptimo del caso 7 (PL-11) | Q27.83 = Q10.00 + Q12.50 + Q5.33 |
| 9 | 2027: jornal pactado de Q130; ese día hace tareas por Q90 | Al mínimo Q36.36 y al jornal Q3.64: **Q130.00** |
| 10 | 2027: medio día acordado, Q50 a destajo | Complemento Q13.18 (mínimo Q63.18); cuenta ½ día |
| 11 | El mismo, cortado por la empresa o la lluvia | Complemento **Q76.36**; cuenta **1 día**. Costo: Q13.18 a la labor y Q63.18 a tiempo perdido |
| 12 | Q240 a destajo en 10 h (PL-DIA-13) | Promedio Q24.00 por hora; la mitad por 2 h = Q24.00 más: **Q264.00** (Q24.00 supera la hora mínima) |
| 13 | El corte sube de Q10 a Q12 el jueves; se recalcula | De lunes a miércoles, a Q10 |
| 14 | Tres labores por día, mismo jornal (½ + ¼ + ¼) | **Una** novedad de 1 día |
| 15 | Complementaria: se olvidó una tarea de Q20 en el día de Q80 del caso 1 | Q20.00 + séptimo Q3.33 = **Q23.33**; no descuenta el complemento ya pagado y lo avisa |
| 16 | Complemento apagado en el caso 1 | Sin línea; aviso con Q39.21 en `monto`; aprobar pide motivo |
| 17 | Empresa con un concepto propio de código `COMPL_MINIMO` | Se crea `COMPL_MINIMO_2` y calcula |
| 18 | Alguien con días o tareas sin planilla aprobada | No se puede liquidar. Al liquidar después, las bases incluyen los complementos pagados |
| 19 | 2027: 10 h a Q12.00 | Q96.00 + Q30.36 + 2 h × Q15.795 × 1.5 (Q47.39) = **Q173.75** |
| 20 | 2027: jornal de Q119.21, solo por día | Con `todos`: + Q7.15 = **Q126.36**. Con `destajo_y_horas`: aviso, motivo y contingencia, como hoy |
| 21 | 2027: labor por día de Q100 a quien tiene jornal de Q130 | Con `destajo_y_horas`: + Q30.00 al jornal. Con `todos`: Q26.36 + Q3.64. Siempre **Q130.00** |
| 22 | 2027: 5 de 8 h a Q16.00 | Acordado: Q80.00, sin complemento (mínimo Q78.98). Cortado por la empresa: + Q46.36 = **Q126.36** |
| 23 | 2027: 4 de 8 h a Q12.00, acordado | Q48.00 + Q15.18 = **Q63.18** |
| 24 | 2027: cinco días a Q126.36 y uno cortado por la empresa que ganó Q63.18 | Promedio **Q126.36** (Q758.16 ÷ 6). Contando 5.5 días daría Q137.85 |
| 25 | Llovió: 12 personas con jornal de Q130, medio día | Cada una cobra Q130.00; la planilla dice «12 personas, Q780.00» |
| 26 | Caso 11 con las dos variables apagadas | Se pagan los Q63.18 del tiempo perdido; quedan en aviso Q13.18 |
| 27 | Sueldo de Q4,500.00 y 2 h de más | Q4,500 ÷ 30 ÷ 8 = Q18.75; 2 × 1.5 = **Q56.25**. Su jornada no crea novedad |
| 28 | 180 cajas, total de 4 personas; 100 entre 3 | 45.00 a cada una; 33.34, 33.33 y 33.33 |
| 29 | Jornal de Q130, 8 h en asueto o descanso | Demo: ninguna novedad y no se aprueba. PL-ASU: **Q195.00**, además del día ya pagado |
| 30 | 2027: a destajo, vino y no se le dio trabajo | **Q126.36**, un día; costo a tiempo perdido |
| 31 | 13 horas en el día | Se pagan 12; 1 queda por revisar y no se aprueba |
| 32 | Asueto del 1-1-2027 de quien va a destajo, sin semana anterior (PL-DIA-14) | **Q126.36**; hoy, cero |
| 33 | Estimado de una semana al mínimo en 2027, factores 30.55 y 12.67 | Q758.16 + Q126.36 + bonificación Q58.33 + cuotas Q112.07 + prestaciones Q270.22 = **Q1,325.14** |
| 34 | Persona con destino administración, en una siembra (PL-11b) | Gasto de administración Q0; transitoria Q0; todo en la siembra |
| 35 | 2027: jornal de Q130, medio día por lluvia, Q50 a destajo | Con todo encendido, **Q130.00** (tiempo perdido Q63.18 + Q1.82); con el piso apagado, **Q128.18**; con los dos apagados, **Q115.00** |

**De base y de punta a punta**

- Dos envíos simultáneos con la misma clave: un día, la misma respuesta. **Misma clave con una cantidad distinta: 409.** Dos claves, misma cuadrilla, finca y fecha: uno
  entra y el otro recibe `dia_ya_anotado`.
- Dos cuadrillas anotan a la misma persona a la vez, ½ y 1: una entra y la otra se rechaza, sin decir dónde está el otro medio.
- Diez cuadrillas guardando a la vez sobre la misma siembra: sin bloqueo mutuo ni números repetidos.
- Calcular mientras se guarda: o el día entra en el cálculo, o la aprobación lo detiene (`sin_calcular`).
- Corregir a una persona no toca las novedades de las demás. Si ya está tomada, se rechaza solo ella.
- Otra empresa, otra finca y otro grupo no ven el día. **Corregir un día con una persona con sueldo de un grupo que no ve: se rechaza y nadie se borra.**
- Quien puso o completó un precio, y quien atendió una revisión, no aprueba la planilla que lo paga.
- Una forma o un precio usados solo en una finca que el usuario no ve no se pueden cambiar.
- Sin `planilla.precios-de-labor.ver` ni `planilla.montos.ver`: ni la respuesta, ni la auditoría, ni el resultado guardado
  traen precios, jornales o importes.
- El costo estimado de una finca que el usuario no ve devuelve cero filas.
- Una petición con medio día y sin causa se guarda como `empresa`.
- «Se pagó aparte» sin novedad, con la de otra persona, con una anulada o con la de otra revisión: se rechaza. Anular después esa novedad, también. Al aprobarse la planilla que la paga, el
  renglón deja de estar pendiente y la siembra se puede cerrar.
- Con el origen en `cultivos`, o con una fecha anterior a `origen_desde`, una petición directa con siembra se rechaza y no queda labor en Cultivos.
- 5 de 8 horas en ocho días: el reporte de jornales suma 5.00, no 5.04.
- Corregir solo la gente conserva la labor y sus aplicaciones; cambiar el lote pasa las aplicaciones; cambiar la siembra avisa cuáles revisar.
- Nadie de Planilla sale en «Jornales sin IGSS», y su DPI no está en Cultivos.
- Si Cultivos rechaza la siembra, no queda nada guardado en Planilla.
- Sin Cultivos activo no se envía ninguna orden y la pantalla no dice «siembra».
- Una labor de Planilla deja en cero el auxiliar y no publica jornales. Un «Trabajo general» no crea nada en Cultivos.

Más los 12 casos de campo de E2 §6 y los 9 de E3.

---

## 18. Preguntas

Las seis de la primera versión quedaron respondidas (§22 y §23). **El dueño respondió el 2026-12-23 tres de los cuatro puntos que el representante le escaló** (queda la 2, la hoja real de un día) (estudio 11, «Escalar al dueño»): son las preguntas 1, 2, 3 y 10 de esta
tabla. Ninguna frena el bloque 1. Siguen abiertas:

| # | Para | Pregunta | Recomendación | ¿Frena? |
|---|---|---|---|---|
| 1 | Dueño | ¿El complemento cubre también a quien cobra **solo por jornal** con un jornal bajo el mínimo? | **Respondida (2026-12-23): sí.** El predeterminado es `todos`; cada empresa puede apagarlo con motivo | No |
| 2 | **Dueño** | ¿Puede conseguir la hoja real de un día (bananera o el cuaderno de la finca) y un caporal por 20 minutos? ¿El sábado se trabaja medio día, y se paga medio o completo? | Sí, antes de cerrar PL-DIA-7b, tapando nombres y DPI | No |
| 3 | Dueño | ¿La primera demo espera a cables y pantes? | **Respondida (2026-12-23): no.** Primero el bloque 1; cables y pantes, en una segunda vuelta, antes de enseñárselo a un bananero | No |
| 4 | `abogado-laboral-guatemala` | Para PL-ASU: ¿cuál es el día de descanso cuando rota, y cómo se recarga el destajo? | El último día de su semana de trabajo o el séptimo trabajado, el que llegue primero. Lo producido más la mitad del promedio por hora | Solo a PL-ASU |
| 5 | `abogado-laboral-guatemala` | Para PL-DIA-13 y 20: ¿límite semanal predeterminado, 48 o 44? ¿Qué debe decir el aviso de pagar solo lo trabajado por lluvia? ¿Qué puestos no tienen límite de jornada? | 48 con aviso | Solo a esos pasos |
| 6 | `agronomo-guatemala` | ¿Ayuda la barra «28 presentes, igual que el sábado 9»? ¿El sábado es de medio día? | Sí a la barra. Lo confirma al revisar pantallas | No |
| 7 | `contador-guatemala` | Cotejar el Acuerdo 244-2026 con el texto oficial antes del 1 de enero | PL-MIN27 se carga con la fuente «por cotejar» | No |
| 8 | `contador-guatemala` | La novedad de monto con que la oficina paga aparte un asueto trabajado (demo), ¿con qué concepto va para que entre al IGSS y al séptimo? | Uno salarial extraordinario con base de IGSS; se reemplaza con PL-ASU | No: el guion no usa asuetos |
| 9 | `seguridad` | «Enfermo o en el IGSS» en la pantalla del caporal: ¿se admite un dato de salud ahí? | No; el caporal marca «Faltó» o «Pidió permiso» y la oficina clasifica | No |
| 10 | Dueño | ¿El plátano que dura más de 3 años viene propuesto como plantación? | **Respondida (2026-12-23): sí**, y cada empresa puede cambiarlo. Paso CU-PLAT, antes del primer cliente de plátano | No |

La de «Cada uno en lo suyo» contra el mínimo de 3 personas, para `seguridad`, está en el documento de centros.

---

## 19. Pasos

Un commit cada uno. Los que decían 2, 5, 6, 7 y 8 se parten para que ninguno sea grande; los dictámenes los citan sin letra.

| Id | Qué | Lado | Depende de | Cuándo |
|---|---|---|---|---|
| PL-MIN27 | Cifras del salario mínimo de 2027, con la fuente «por cotejar» (en curso, fuera de este diseño) | Servidor | Ninguno | Demo, bloque 1 |
| PL-DIA-1 | **Hecho (2026-12-23), ver §19.2.** Motor: `precio`, `parte_del_dia`, `parte_garantizada` y `horas_ordinarias` en novedades; días que cuentan; concepto HORA_ORD; siembra de conceptos al calcular; `precio` oculto sin permiso. Casos 5 a 7, 13, 14, 17 y 18 | Servidor | PL-CU unido | Demo, bloque 1 |
| PL-DIA-2a | **Hecho (2026-12-23), ver §19.3.** Complementos al mínimo (tres valores) y al jornal por fecha, tiempo perdido por la empresa, complementaria. Casos 1 a 4, 9 a 11, 15, 16, 20 a 24, 26 y 35 | Servidor | PL-DIA-1, PL-MIN27 | Demo, bloque 1 |
| PL-DIA-2b | **Hecho (2026-12-23), ver §19.5.** Piso de la hora extra para toda hora, avisos de complemento y jornal sin pagar con motivo y contingencia, y las dos variables. Casos 19 y 27 | Servidor | PL-DIA-2a | Demo, bloque 1 |
| PL-DIA-3 | **Hecho (2026-12-23), ver §19.4.** Labores, formas y precios: tablas, permisos, auditoría, funciones de «ya se usó» y reglas de rebaja; sin Excel | Servidor | PL-DIA-1 | Demo, bloque 1 |
| PL-DIA-4 | **Hecho (2026-12-23), ver §19.5.** Pantallas «Labores y precios», con «Precios que ya no alcanzan» y «hacen falta 11 cajas» | Cliente | PL-DIA-3 | Demo, bloque 1 |
| PL-DIA-5a (se une con 5b) | **Hecho (2026-12-23), ver §19.6.** Las seis tablas del día con sus funciones y disparadores; preparar y guardar, con causa por persona, horas extra, total del grupo y cruce con jornadas. Casos 25 y 28 | Servidor | PL-DIA-2a, PL-DIA-3 | Demo, bloque 1 |
| PL-DIA-5b (se une con 5a), **hecho** (§19.7) | Clave con contenido, borrador, alta de personas desde el día, pendientes (también la cantidad en blanco) y revisiones; bloqueo al calcular y aprobar; los dos papeles de intervinientes. Casos 29 a 31, sin el recargo | Servidor | PL-DIA-5a | Demo, bloque 1 |
| PL-DIA-6a | **Hecho (2026-12-23), ver §19.18.** Corregir y anular, con las personas que no se ven y el motivo solo cuando toca | Servidor | PL-DIA-5b | Demo, bloque 1 |
| PL-DIA-6b | **Hecho (2026-12-23), ver §19.11.** Completar precios pendientes, atender revisiones y «No se le dio trabajo» | Servidor | PL-DIA-5b | Demo, bloque 1 |
| PL-DIA-7a | **Hecho (2026-12-23), ver §19.13.** Pantalla del día en celular y escritorio, sin Cultivos: quién vino, causa, horas de más, labores, «Total del grupo» y sumas | Cliente | PL-DIA-5b | Demo, bloque 1 |
| PL-DIA-7b | **Hecho (2026-12-23), ver §19.14.** Elegir las partes por labor (`partesPosibles`), envío, reintento, borrador, tira de la semana, corregir, alta de personas; pendientes y su atención en la planilla; precios pendientes; menú del caporal | Cliente | PL-DIA-4, PL-DIA-6a, PL-DIA-6b, PL-DIA-7a | Demo, bloque 1 |
| PL-DIA-8a | **Hecho (2026-12-23), ver §19.9.** Cultivos: columnas, orden de lugares (siembra y un lote), orden de registrar labores, cambiar gente conservando la labor, enlace de tipos de labor, reportes de jornales y DPI fuera; «De Planilla» y su fecha solo por instalación, y el rechazo `siembra_se_anota_en_cultivos` | Servidor | PL-DIA-6a, CC-3, CU-CT-c, CU-5de | Demo, bloque 1 |
| PL-DIA-8b | **Hecho (2026-12-23), ver §19.10.** Costo estimado con cargas por renglón pendiente, rechazo del cierre de siembra e impedimento al apagar Planilla. Caso 33 | Servidor | PL-DIA-8a | Demo, bloque 1 |
| PL-DIA-8c | **Hecho (2026-12-23), ver §19.12.** El costo estimado sigue a lo que la oficina cambia después: completar precios y atender revisiones | Servidor | PL-DIA-6b, PL-DIA-8b | Demo, bloque 1 |
| PL-DIA-9 | **Hecho (2026-12-23), ver §19.15.** Siembra y lote en la pantalla, entrada en el menú de Cultivos y las tres cifras de costo en la siembra | Cliente | PL-DIA-7b, PL-DIA-8b | Demo, bloque 1 |
| PL-DIA-11 | **Hecho (2026-12-23), ver §19.8.** Recibo con detalle por fecha y labor; horas en el libro de salarios. Primero en recortarse de la demo; obligatorio antes del cliente | Servidor | PL-DIA-5b | Demo, bloque 1 |
| PL-DIA-10 | **Hecho (2026-12-23), ver §19.16.** Medición en celular, diez cuadrillas a la vez, revisión de pantallas por el agrónomo y sus correcciones | Pruebas | PL-DIA-9 | Demo, bloque 1 |
| PL-DIA-10b | **Hecho (2026-12-23), ver §19.17.** Lo que encontró la segunda medición (estudio 13): el toque perdido en «Ponerles lo mismo», la barra que tapa la pantalla, saltos al abrir otra tarjeta, primer día con fecha atrasada, sesión vencida sin aviso y la falta que se pierde al recargar. Volver a medir | Cliente | PL-DIA-10 | Demo, bloque 1 |
| PL-DIA-9b | «Cada uno en lo suyo», cantidad por área y selector de pantes y cables en el día; medir la bananera | Servidor y cliente | PL-DIA-10, CC-8, CC-8b | Demo, bloque 2 |
| PL-RANGO | **Hecho (2026-12-23), ver §26.** Los rangos de fechas que no se aplicaban en funciones SQL y el séptimo pagado dos veces al pasar de semanal a quincenal | Servidor | PL-DESC-a | Demo, bloque 1 |
| PL-ASU | **Hecho (2026-12-25): servidor en §27 y pantallas en §27.1.** Trabajo en asueto y descanso con 50 % más, para jornal, hora y destajo; convierte lo pendiente. Caso 29 | Servidor y cliente | PL-DIA-6b, pregunta 4 | Cliente con Planilla |
| PL-ASU-QA | **Hecho (2026-12-25), ver §27.2.** Aviso de asueto o descanso antes de marcar, lista sin marcar en el día libre, «Pagar con recargo» a todas juntas y ventana manual sin fechas futuras | Servidor y cliente | PL-ASU | Cliente con Planilla |
| BONI-1 | **Hecho (2026-12-28), ver `planes-2026-12-28/ASUETO-TRABAJADO.md`.** El día común en asueto o descanso se guarda con aviso, impide aprobar y se resuelve desde la planilla; una bonificación por fecha. Pendiente: abogado (descanso movido y artículos) y el aviso en lo ya aprobado | Servidor y cliente | PL-ASU | Cliente con Planilla |
| ASU-EMP | **Hecho (2026-12-28), ver `planes-2026-12-28/ASUETO-TRABAJADO.md`.** Los asuetos de la empresa se pagan (una sola función), cuentan para séptimo y bonificación; uno usado no se elimina; lo aprobado sin ellos avisa lo que faltó; fallos 2 a 5 y 7 de QA-14. Decisiones: con recargo para todos, la fecha única no quita el anual. Pendiente: «Si se trabaja» configurable y abogado (puntos 2 y 3) | Servidor y cliente | BONI-1 | Cliente con Planilla |
| ASU-PROM | **Hecho (2026-12-28), ver `planes-2026-12-28/ASUETO-TRABAJADO.md`.** Tres errores de dinero de QA-15: el asueto promedia todo el salario de las fechas que cuentan (dictamen del contador), «Se pagó de menos» resta lo ya pagado y el recargo en un día que volvió a ser común impide aprobar y se arregla con un botón. Tres leves; la complementaria vacía solo cambia de mensaje. Pendiente: confirmar el asueto de empresa en descanso fuera del promedio y la feria en domingo; «Días trabajados» del libro de salarios | Servidor y cliente | ASU-EMP | Cliente con Planilla |
| REC-1 | **Hecho (2026-12-28), ver `planes-2026-12-28/ASUETO-TRABAJADO.md`.** QA-17: el recargo guarda qué anuló y «Volver día común» restituye solo eso (uno anterior se rechaza con persona y fecha); quien no se puede resolver no traba a las demás; un asueto creado tarde da el mismo séptimo que calcular todo junto; fecha en cada asueto del recibo, nombres completos en celular y sin «Pagar con recargo» en días que no llegan. Pendiente: confirmar con el contador que el asueto entra en la base aunque su día se anotara como común; el descanso común ya aprobado | Servidor y cliente | ASU-PROM | Cliente con Planilla |
| PL-DIA-12 | **Hecho (2026-12-25), ver §28.** Faltas por clasificar, reportes «Trabajo por día» y «Quién necesitó complemento», y hoja semanal en blanco | Servidor y cliente | PL-DIA-6a | Cliente con Planilla |
| PL-DIA-13 | Horas extra de quien va por tarea, límite semanal, «Es el horario normal de ese día» y puestos sin límite de jornada. Caso 12 | Servidor y cliente | PL-DIA-2b, PL-DIA-7b, pregunta 5 | Cliente con Planilla |
| PL-DIA-14 | Asueto nunca bajo el mínimo de su fecha y permiso con goce del destajista. Caso 32 | Servidor | PL-DIA-2a | Cliente con Planilla |
| PL-DIA-15 | Alza de precio hacia atrás y diferencia en complementaria | Servidor y cliente | PL-DIA-6b | Cliente con Planilla |
| PL-DIA-18 | Excel de labores y precios | Servidor y cliente | PL-DIA-4 | Cliente con Planilla |
| PL-DIA-19 | **Parte corta hecha (2026-12-25), ver §28; dos fincas sigue pendiente.** Dos fincas en un día, «Hoy no le tocaba» y «Vino unas horas» | Servidor y cliente | PL-DIA-7b | Cliente con Planilla |
| ALTA-CAMPO | **Hecho (2026-12-26), ver §29.** «¿En qué se trabaja?», Oficina crea labores y completa el día, días sin anotar y localidad sin departamento | Servidor y cliente | PL-DIA-12, PL-11b | Primer cliente |
| PL-DIA-20 | Interruptor del pago por lluvia, con motivo y aviso | Servidor y cliente | PL-DIA-7b, pregunta 5 | Cliente con Planilla |
| PL-DIA-21 | Señales contra personas inventadas en la ficha de aprobación y borrado diario de borradores | Servidor y cliente | PL-DIA-5b | Cliente con Planilla |
| PL-IGSS-MIN | **Alcance corto hecho (2026-12-25), ver `diseno-planilla.md` §44.** Cuota mínima del IGSS por mes al preparar la declaración, a cargo del patrono y proporcional; con diseño propio y el acuerdo cotejado | Servidor y cliente | Dictamen del contador | Cliente con jornaleros afiliados |
| PL-JC | Vincular jornaleros de Cultivos con trabajadores | Servidor y cliente | PL-DIA-8a | Cliente con Cultivos y Planilla |
| PL-11a | **Hecho (2026-12-24), ver §19.19.** Corregir las tres consultas; módulo de rubro por parte de costo; `repartos_de_linea`; `tarjeta_id` en lugar de `labor_id` en `costos_de_recibo` | Servidor | PL-DIA-8b, PL-DIA-11 | Cliente con Cultivos y Planilla |
| PL-11b | **Hecho (2026-12-24), ver §19.20.** Asignar y anular el costo en Cultivos, con trabajo común, formación y liberaciones; transitoria en cero. Casos 8, 11 y 34 | Servidor | PL-11a | Cliente con Cultivos y Planilla |
| PL-11c | **Hecho (2026-12-25), ver §19.21 (desbloqueo) y §19.23 (siembra cerrada y aviso de fin de mes).** Lo del 31 de diciembre queda para antes de diciembre de 2027. Trabajo que llega con la siembra cerrada, aviso de fin de mes, las tres salidas del 31 de diciembre y desbloqueo de «De Planilla» con su fecha | Servidor y cliente | PL-11b | Cliente con Cultivos y Planilla |
| BOLSA-DOBLE | **Hecho (2026-12-25), ver §19.24.** Aviso a quien anota y a quien reparte cuando un día con jornales en Cultivos va otra vez a la bolsa como trabajo común | Servidor | PL-11b | Cliente con Cultivos y Planilla |
| FINCA-RESTOS (campo) | **Hecho (2026-12-24), ver §19.22.** Restos de PL-11a, PL-11b, PL-11c y CU-9c para la primera finca | Servidor y cliente | PL-11c | Primer cliente: la finca |
| ALTA-HOJA | **Hecho (2026-12-26), ver §30.** Hallazgos 4, 8 a 11 y 1 a 3, 5 y 6 (hoja) del alta de la primera finca | Servidor, cliente y documentos | ALTA-CAMPO (para los pasos marcados en la hoja) | Primer cliente: la finca |
| COSTO-ANULADO | **Hecho (2026-12-26), ver §31.** Lo de una planilla anulada no cuenta al costear ni al repartir; cuadre de la bolsa; no aprobar con un destino viejo; labores enlazadas sin destino | Servidor | ALTA-CAMPO | Primer cliente: la finca |
| PL-DIA-16 | Excepciones de precio por siembra, lote y persona | Servidor y cliente | PL-DIA-9 | Después |
| PL-DIA-17 | Mover el costo de una labor a otra siembra | Servidor y cliente | PL-11b | Después |
| PL-DIA-22 | Entrar de nuevo sin salir de la pantalla, lista de precios para el contrato, aviso de tiempo parcial y motivo en toda corrección | Servidor y cliente | PL-DIA-12 | Después |

**Si hay que recortar la demo, en este orden** (§23): PL-DIA-11 (se muestra el recibo de hoy); el costo por caja; y el bloque 2 completo, solo si el dueño lo acepta.
**No se recortan** el motor, los complementos, el piso de la hora extra ni las causas por persona: sin ellos la propia demo paga mal.

**PL-DIA-5a y PL-DIA-5b se unen juntas a `main`:** con 5a sola no hay revisiones, y un asueto se pagaría como día común.

### 19.1 Lista única de pasos, por olas

Es **la misma lista en los dos documentos** (este y `diseno-centros-de-costo.md`): si cambia, se cambia en ambos. Sale de la última lectura (estudio 12, D) y manda sobre
cualquier otro orden escrito aquí. Los pasos de una misma ola van en paralelo sin compartir archivos, salvo lo anotado. Siempre se unen de uno en uno, porque chocan las migraciones y su índice,
`modulo.ts` y `configuracion`.

**Demo, bloque 1 (finca, comercio y oficina)**

| Ola | Pasos | Cuidado |
|---|---|---|
| 0. Unir | PL-CU (con `encargado_obligatorio` en `false` y los nombres de menú), PL-MIN27, CU-CT-c | CU-CT-c reescribe el cierre de siembra: va antes de 8a y 8b. PL-MIN27 trae Planilla `0095`, que ya ocupó R-6: se renumera. CU-5de, CU-9d, CU-JOR y R-6 ya están en `integracion-b` |
| 1 | **PL-DIA-1** · **CC-1** · **CC-3** | MOD-VIS-2 también toca menú y configuración de Cultivos: unir antes o después de CC-3, no a la vez |
| 2 | **PL-DIA-2a** · **PL-DIA-3** · **CC-2** | 1, 2a y 2b tocan el motor: nunca a la vez |
| 3 | **PL-DIA-2b** · **PL-DIA-4** · **PL-DIA-5a** · **PA-DIVa** | Unir 2b antes de 5b: las dos tocan aprobar la planilla |
| 4 | **PL-DIA-5b** (se une con 5a) · **PA-DIVb** | CU-5dec toca la misma ficha de contrato que PA-DIVb |
| 5 | **PL-DIA-6a** · **PL-DIA-6b** · **PL-DIA-7a** · **PL-DIA-11** (primera en recortarse) | 6a y 6b comparten rutas, controlador y repositorio del día: unir 6a primero |
| 6 | **PL-DIA-7b** · **PL-DIA-8a** | Cliente y servidor |
| 7 | **PL-DIA-8b** | Después de PA-DIVa: las dos tocan el cierre |
| 8 | **PL-DIA-9** | |
| 9 | **PL-DIA-10**: medir y revisar con el agrónomo | |

**Camino más largo:** PL-CU → 1 → 2a → 5a → 5b → 6a → 8a → 8b → 9 → 10.

**Demo, bloque 2 (bananera; segunda vuelta, decidido por el dueño el 2026-12-23)**

| Orden | Pasos | Cuidado |
|---|---|---|
| 1 | **CC-4** | Puede adelantarse desde la ola 1: solo Parcelas |
| 2 | **CC-5** · **CC-6** | CC-6 no a la vez que CC-3 ni PL-DIA-8a: misma tabla `tipos_de_labor` |
| 3 | **CC-7** y luego **CC-8**, unidas juntas | Necesitan PL-DIA-8a; se hacen después de PL-DIA-8b, que toca lo mismo |
| 4 | **CC-8b** · **CC-10a** | CC-10a necesita PL-DIA-8b |
| 5 | **CC-10b** · **PL-DIA-9b** | 9b, después de PL-DIA-10 |

**Obligatorio antes del primer cliente**

| Para quién | Pasos |
|---|---|
| Todo cliente con Planilla | En serie, por el motor: PL-DIA-14 → PL-DIA-13 → PL-ASU → PL-DIA-20. PL-DIA-11, si se recortó. En paralelo: PL-DIA-12, 18 y 21. Uno tras otro, por la pantalla y los precios: PL-DIA-19 y 15 |
| Con jornaleros afiliados | PL-IGSS-MIN |
| Con Cultivos y Planilla | PL-JC. PL-11a → 11b → 11c (después de PL-DIA-11). CC-10c, tras la respuesta de `seguridad` |
| Con Cultivos | CC-1b, CC-18, y CU-TXT al final, porque toca todos los textos |
| Con cables o pantes | CC-4x · CC-14 · CC-9 → CC-11 (las dos tocan «Costo por centro») → CC-13. CC-12, después de CC-11 y antes del primer bananero |

**Después:** PL-DIA-16, 17 y 22; CC-15 → CC-17; CC-16.

### 19.2 PL-DIA-1, hecho (2026-12-23)

Migraciones Planilla `0100` (columnas, reglas e índice de `novedades`) y `0101` (conceptos en las empresas que ya existen).

**Decisiones**

- `asistencia_del_dia_id` y `novedades_del_dia_validas` entran ya, **sin la llave**: la tabla a la que apunta nace en PL-DIA-5a.
- Se siembran **los tres** conceptos de §4.3, no solo HORA_ORD, para que el caso 17 valga con `COMPL_MINIMO`. Los dos complementos no calculan nada hasta PL-DIA-2a.
- El `_2` vale para todo concepto de ley, y lo mismo el nombre ocupado («Horas ordinarias 2»). Antes, un concepto propio con el código dejaba a la empresa sin el de ley.
- Calcular siembra los conceptos en la misma transacción: si el cálculo falla, la siembra también se deshace y se repite la vez siguiente.
- Los días que cuentan salen de `dominio/calculo/dias-por-fecha.ts`, que ya entrega por fecha `trabajada` y `cuenta`, lo que pide §4.4. El recibo guarda en
  `dias_laborados` los que **cuentan**.
- HORA_ORD no se admite ni se ofrece como «horas extra» en «Novedades».
- Una novedad de origen `dia_de_cuadrilla` no se anula desde «Novedades» (`novedad_del_dia_de_cuadrilla`).
- El precio sale en `null` sin `planilla.montos.ver` en las novedades y, como «valor», en los recibos; la auditoría ya era sensible con ese permiso. El Excel de
  «Novedades» solo lleva montos y no tiene columna de precio.
- Caso 14: el motor paga una novedad de un día. Juntar las tarjetas en esa novedad es de PL-DIA-5a (§6.5).

**Pendientes para los pasos que siguen**

- PL-DIA-2a: `minimoDiario` por novedad, los complementos y `complementos_ya_pagados`.
- PL-DIA-5a: la llave de `asistencia_del_dia_id`, la fábrica de la novedad del día y `registrado_en_la_fecha` con las asistencias (hoy no cuenta
  `horas_ordinarias` ni la parte de las tareas; nada las crea todavía).
- PL-DIA-11: las horas del libro de salarios deben salir de las partes **trabajadas**; `dias_laborados` incluye lo que cortó la empresa.

### 19.3 PL-DIA-2a, hecho (2026-12-23)

Migraciones Planilla `0102` (`lineas_de_recibo.fecha` y `tiempo_perdido` con sus reglas) y `0103` (`planilla.complementos_ya_pagados`, declarada con las demás funciones).

**Decisiones**

- `planilla.minimo.complemento` (`todos` por omisión, `destajo_y_horas`, `apagado`) y `planilla.minimo.piso_del_jornal` (encendida), por **cuenta y empresa** y auditadas. La segunda entra ya, aunque
  la fila de PL-DIA-2b hablaba de «las dos variables»: los casos 26 y 35 la necesitan.
- **Con el complemento apagado y sin labores, nada cambia**: el piso del jornal se aplica a una fecha si el complemento no está apagado **o** si algo de la fecha nació de una labor (precio, parte u horas
  ordinarias). Queda fuera un caso que §4.4 cubriría: complemento apagado, piso encendido y un mixto que solo hizo tareas anotadas en «Novedades».
- **Con `todos` (predeterminado) el piso del jornal también cambia lo de hoy**: un mixto que solo hizo tareas cobra al menos su jornal.
- Solo se completan fechas con trabajo pagado como **salario ordinario** (días, horas ordinarias o tareas).
- La comparación «bajo el mínimo» del jornalero usa el mínimo de **la fecha de cada día** (antes, el del último día del período). El de sueldo, como estaba.
- El promedio del asueto y el séptimo suman los complementos. En la complementaria, de una fecha sin novedades nuevas cuenta **lo pagado**, no lo recalculado; en una planilla ordinaria, los días previos se recalculan.
- La complementaria cuenta solo los días que faltaban (lo de todas las novedades menos lo ya contado), para el día, la bonificación y el mínimo.
- El salario diario equivalente del finiquito incluye los complementos.
- HORA_ORD no se admite con cantidad fija en un puesto ni en una condición; su precio por hora sí.
- Avisos nuevos: `complemento_ya_pagado` (con la fecha y la cifra) y `sin_minimo_para_la_fecha`.

**Correcciones de la revisión (2026-12-23)**

- **Lo ya pagado se compara por el total de la fecha** (mínimo más jornal): lo que sobra de un complemento cubre al otro, también en el tiempo perdido y en lo que queda sin pagar. Así una complementaria no
  paga dos veces cuando antes se pagó como complemento al jornal y ahora parte es del mínimo (o al revés).
- **Lo que ya paga la condición cuenta como ganado del día**: el sueldo de la condición (salario base por concepto ordinario sin valor propio) cuenta, por día, para el mínimo y para el jornal; los demás
  montos ordinarios de la condición cuentan para el mínimo, pero **no rebajan el jornal pactado**. En la complementaria, de un día que ninguna planilla había contado la condición no pagó nada. No se
  cuentan los porcentajes ni las fórmulas sobre otras líneas.

**Validado por `contador-guatemala` (2026-12-23), con ajustes, programados en PL-DIA-2b.**

- **Especie:** los alimentos que recibe el trabajador del campo, por su voluntad y a precio no mayor que su costo, son salario y cuentan para el mínimo de cada día (Constitución art. 102 d). Solo con
  actividad agrícola en la condición de la fecha y con consentimiento vigente ese día. No rebajan el jornal pactado, que se registra en dinero. La vivienda y las demás ventajas no cuentan.
- **Tope:** 30 % del salario ordinario **en dinero** del día, **antes** de complementos. Es política prudente del sistema: la Constitución permite el 30 % del salario total. El exceso no cuenta y se
  avisa (`especie_sobre_el_tope`), sin descontarlo. La misma base se usa en el complemento, el aviso «bajo el mínimo» y la comparación para embargos.
- **Monto fijo no proporcional:** se paga completo una vez por recibo, con el valor del último tramo. Para el complemento, ese valor pagado se divide entre los días del período, no entre los
  trabajados. La parte de los días no trabajados no se usa para cubrir el mínimo de los demás.
- **Regla general:** lo contado por la condición en un período nunca pasa de lo que el recibo paga por ella; la parte diaria se redondea hacia abajo.

Cómo quedó programado: el divisor son los días nominales del período o, si tiene más de calendario (día 31 con mes comercial), esos; el monto mensual no cuenta más de lo que falta del mes; la especie
de un recibo entero cuenta en proporción a los días desde el consentimiento, medidos solo dentro de los días en que el concepto estuvo asignado (un alta a mitad de período no la rebaja dos veces).

Quedan, sin frenar: el **representante** confirma el 30 % sobre el dinero (no el literal) y que el exceso solo se avise (así quedó, como recomienda el contador); el **abogado**, si en el embargo quien fue
completado justo al mínimo «gana el mínimo o menos» aunque reciba comida (así quedó) y si la comida cuenta el día de una labor no agrícola (PL-DIA-5a; mientras tanto, rige la actividad de la
condición). **Paso propio por proponer** (hallazgo aparte del contador, con `abogado-laboral-guatemala`): un monto proporcional de la condición no paga el día de descanso; antes de ofrecer el pago
mixto con sueldo mensual.

**Pendientes para los pasos que siguen**

- PL-DIA-2b (hecho, §19.5) guarda y avisa lo que quedó sin pagar (caso 16: Q39.21; caso 26: Q13.18), con motivo al aprobar y contingencia.
- PL-DIA-5a: la actividad de cada labor para el mínimo (hoy, la de la condición de la fecha y el departamento de la localidad de la condición).
- PL-DIA-11: el recibo en pantalla y en PDF todavía no muestra la fecha de cada complemento (sale una línea por día).
- PL-11: `lineas_de_recibo.tiempo_perdido` separa el costo.

### 19.4 PL-DIA-3, hecho (2026-12-23)

Migraciones Planilla `0104` (las tres tablas) y `0105` (funciones, disparador, permisos y auditoría permanente). Rutas de §9.1 para
`/labores`, `/labores/:id/formas` y `/precios-de-labor`, más `GET /precios-de-labor/que-no-alcanzan` (la lista de §5.3, con `precios-de-labor.ver`).

**Decisiones**

- Se escribió a mano con la forma de `puestos`: el generador trae Excel y pantallas, que aquí no van. Sin `labores.importar` ni `.exportar`: llegan con PL-DIA-18.
- Las tres funciones de «ya se usó» (`forma_de_labor_en_uso`, `precio_de_labor_en_uso`, `ultimo_dia_con_precio`) ya existen y se llaman, pero responden «no» y
  «nunca»: todavía no hay tablas del día. Las pruebas las sustituyen un momento para probar qué hace el sistema con la respuesta.
- Una forma **con precios** tampoco cambia de forma, unidad ni «usa el jornal» (`forma_de_labor_con_precios`), aunque nadie la haya usado: el precio por caja
  pasaría a ser por quintal.
- Dos cambios de precio a la vez: la forma se toma (`for update`) antes de medirlos.
- No se admite poner antes un precio mayor que el **siguiente** del mismo destino si ese no tiene motivo (`precio_posterior_menor`): lo
  convertiría en una rebaja sin motivo. Al poner un general se revisa además el primer precio propio de cada finca, y anular un precio repite
  la revisión.
- Motivo y fecha del acuerdo se guardan solo en las rebajas. El motivo va de 10 a 300 letras.
- La «forma nueva más barata que la que se inactivó» compara formas de la misma labor, forma y unidad, y vale para cada finca y fecha en que la nueva no
  tenga un precio propio que rija. Un precio general se mide también contra los de finca de la inactivada, y a la inactivada se la mira desde hoy aunque el
  precio nuevo se ponga hacia atrás.
- Precio de finca frente a un alza general: ver la respuesta del representante al final. La auditoría guarda como `precioAnterior` el precio
  comparado, con su fecha y si era general, y aparte los generales que no le llegan a la finca.
- La unidad de una forma sustituida se compara sin tildes, como `core.nombre_normalizado`, y también cuentan las alzas que la inactivada
  dejó cargadas para después.
- La labor se toma siempre antes que la forma, en todos los casos de uso.
- Sin `montos.ver` ni `precios-de-labor.ver`, poner y anular devuelven `precio: null`. El motivo de anulación pide al menos 10 letras.
- Poner o anular el precio de una finca pide tenerla asignada (404 si no); el general no.
- «Precios que ya no alcanzan» da una fila por precio corto, con el primer día en que lo es; revisa hoy, los cambios del mínimo y los inicios de cada precio.
- El mínimo de un aviso es el de la actividad de la labor (o la predeterminada de la empresa) en la finca del precio; para el general, el mayor de las
  fincas activas sin precio propio. Sin departamento o sin cifra no se avisa. Por hora se compara con 8 horas.
- Precio a la vista con `montos.ver` o `precios-de-labor.ver`; sin ellos sale en `null`. El historial y la lista de cortos piden `precios-de-labor.ver`.
- La medida es solo de las formas por día. El concepto debe ser de ingreso, salario ordinario, activo y de la forma de cálculo que toca.
- Sin Cultivos no se admite `comun_del_campo` ni `m2_por_unidad`, no salen en la respuesta y al editar no se borra lo que ya había.

**Pendientes para los pasos que siguen**

- PL-DIA-5a: poner la consulta a las tres funciones (`CREATE OR REPLACE`, filtradas por `app.empresa_id`; `ultimo_dia_con_precio` sin finca mira las fincas
  que usan el general) y la llave de las tarjetas a `formas_de_labor`, con su mensaje al eliminar. Guardar un día debe tomar la forma (`for share`) antes de
  leer sus precios, para no cruzarse con un precio que entra a la vez.
- PL-DIA-6b: completar los pendientes al poner un precio (§8.4), con su auditoría `corregir` y el conteo de renglones (hoy siempre 0).
- PL-DIA-4: pantallas; la respuesta de poner un precio trae `avisos`.

### 19.5 PL-DIA-2b, hecho (2026-12-23)

Migración Planilla `0106` (`tiempo_perdido` no pasa del monto de su línea). Las dos variables (`planilla.minimo.complemento` y `…piso_del_jornal`) ya las declaró PL-DIA-2a.

**Decisiones**

- El piso de la hora extra vale para las novedades de horas (del día o de «Novedades») y para las horas extra fijas de la condición (estas, con el mínimo de la planilla). La línea anota como valor la
  base que se usó; si sale del jornal o sueldo y no había precio escrito, queda sin valor, como antes. Sin precio, salario ni mínimo conocido, se sigue rechazando.
- Sube lo que se pagaba: con un jornal de Q130, una hora extra de una labor a Q16 se paga sobre Q16.25 (la hora del jornal).
- Lo que quedó sin pagar se avisa **por fecha** (`complemento_no_pagado`, `jornal_no_completado`), con la cifra en `monto` (solo la ve quien ve montos). El del jornal dice solo lo que pasa del mínimo,
  para no contar dos veces (Q36.36 y Q3.64 en el caso 9 con todo apagado).
- Sin mínimo cargado para la fecha se avisa también con el complemento apagado: sin la cifra no se sabe lo que faltó.
- Al aprobar, los dos avisos piden el mismo motivo que «bajo el mínimo» (`planilla.aprobacion.exigir_motivo_bajo_minimo`) y cuentan en `recibosBajoElMinimo`.
- Contingencia: los dos son `obligacion`. Una fila por persona con los días y el importe: de cada fecha rige lo que dijo la última planilla aprobada que la calculó (la ordinaria o complementaria que
  tomó alguna novedad de la persona en esa fecha), que ya descuenta lo pagado antes; si no dejó aviso, la fecha sale del reporte. El finiquito no cuenta:
  toma novedades de monto, pero no calcula días, y la deuda sigue en el reporte.
- Al ajustar a mano una línea de complemento, el tiempo perdido baja hasta el monto nuevo (también con regla en la base). Subirlo de nuevo no lo recupera: lo hace recalcular.

**Pendientes**

- Bajar a mano un complemento no genera el aviso de lo no pagado; el promedio «bajo el mínimo» sí se vuelve a medir. Antes del primer cliente.
- PL-DIA-13: la mitad del promedio por hora de quien va por tarea no está en este piso.

### 19.5 PL-DIA-4, hecho (2026-12-23)

`/planilla/labores` (administración, `planilla.labores.ver`) y la ficha `/planilla/labores/:laborId`. Sin migraciones.

**Decisiones**

- La labor se crea y se edita en una ventana; sus formas de pago y precios se manejan en la ficha. Al agregar una forma que lleva precio, se abre de una vez
  «Poner precio».
- «Precios que ya no alcanzan» va arriba de la lista (con `precios-de-labor.ver`), con «Poner precio» en cada fila, ya con la forma y la localidad.
- La ventana del precio no pide motivo ni acuerdo hasta que el servidor responde `falta_motivo_de_la_rebaja`: el cliente no decide qué es una rebaja. Sus
  rechazos quedan dentro de la ventana, tal cual, y sus avisos («hacen falta 11 cajas», el general que no le aplica, la rebaja sin acuerdo) se leen
  antes de cerrarla con «Entendido».
- El concepto no se pregunta: el servidor pone el de ley o conserva el que tenía. `m2_por_unidad` no se muestra y se conserva.
- En pantalla se dice «localidad», porque sirve a cualquier rubro.
- El servidor suma `preciosProximos` a cada forma (el siguiente precio ya cargado, general y por localidad): sin él, un precio puesto para enero se
  veía como «Sin precio».

**Pendientes**

- PL-DIA-7b: «Precios pendientes», arriba de esta lista y en la planilla (no hay tablas del día todavía).
- PL-DIA-9b: la cantidad por área (`m2_por_unidad`) en el formulario. PL-DIA-18: Excel.
- Los mensajes de rebaja del servidor dicen «finca»; conviene que digan «localidad» (o que dependa del rubro).
- La cuenta «hacen falta N» solo sale al poner el precio; la tarjeta de la forma no la repite.
- Revisar las pantallas en el navegador y en celular (no se levantó la aplicación).

### 19.6 PL-DIA-5a, hecho (2026-12-23)

Migraciones `planilla/0107` (las seis tablas y la llave de `novedades`) y `0108` (funciones, disparadores, permisos y auditoría permanente).
Rutas: `GET /planilla/dias-de-cuadrilla/pantalla` y `POST /planilla/dias-de-cuadrilla`. Con 30 personas, guardar hace **41 consultas, las mismas
que con 5**, en una sola transacción (unos 60 ms en la máquina de desarrollo).

Decisiones:

- **Lo que aún no se puede pagar se rechaza entero**, con su código: `sin_precio`, `sin_jornal`, `sin_cantidad`, `sin_labor` y
  `horas_por_revisar`. No queda nada a medias. PL-DIA-5b cambia ese rechazo por el pendiente o la revisión (§1.2 y §6.3); las tablas y
  los disparadores ya los admiten.
- `dia_ya_anotado` y los demás rechazos del día responden 422.
- `registrado_en_la_fecha(trabajadores, dia, sin_jornada, sin_dia)` devuelve días y **horas extra** de toda la empresa. Cuenta cada
  asistencia del día por lo mayor entre su parte y sus novedades `dias`; así entran las horas ordinarias y las tareas. `registradoEn` la usa
  para las dos cifras (las horas ya no se limitan a lo que el usuario ve).
- La clave de envío toma un candado dentro de `RegistroDeOperacionesDrizzle.buscar` (vale para todo Planilla). `operaciones_idempotentes.resumen`
  es de PL-DIA-5b.
- Se declararon los cuatro permisos (`ver`, `crear`, `editar`, `anular`) y la migración los da a quien ya los tenía en las jornadas; `editar`
  pide `repartir` y `anular` en el mismo rol. Todavía no hay rutas de listar, corregir ni anular.
- La localidad y el grupo de cada novedad son los de la condición de la persona; los del día, los de la cuadrilla.
- La propuesta marca presentes a todos los contratados salvo los prestados; con ella se calcula `sin_cambios_de_asistencia`.
- **El mínimo de cada fecha** (§4.4) sale de la actividad de cada labor que la persona hizo, o de la de su condición si la labor no la dice o no hubo labor; con
  varias, el mayor. Con él se miden los complementos y el piso de la hora extra, también el de las horas escritas aparte. Las labores se leen con
  `planilla.actividades_de_las_asistencias` (`security definer`), para que no dependa de lo que vea quien calcula.
- Las labores que se suman al día no deciden cuánto se trabajó (§6.2, regla 4).

Pendientes:

- PL-DIA-5b (se une junto con este): borrador, clave con contenido, altas desde el día, pendientes, revisiones (también **asueto y
  descanso**: hoy un asueto se pagaría como día común), bloqueo al calcular y aprobar, y los dos papeles de interviniente.
- El mínimo del día usa el departamento de la localidad de la condición de la persona, no el de la cuadrilla donde trabajó (§4.4 dice «lugar de trabajo»).
  Si las dos localidades están en circunscripciones distintas, puede quedar corto. Falta antes del primer cliente.
- Cambiar la actividad de una labor cambia el mínimo de los días ya anotados que aún no se hayan calculado.
- La línea «Medios días que paga la empresa: 12 personas, Q780.00» (§6.4) es del cálculo y sus avisos.
- `importe_estimado` y `complemento_estimado` quedan nulos hasta PL-DIA-8b.
- Al unir con otra rama que traiga migraciones de Planilla hay que renumerar: la prueba de permisos lee `0108_pl_dia_5a_funciones_del_dia.sql`.

### 19.7 PL-DIA-5b, hecho (2026-12-23)

Migraciones `planilla/0109` (huella en `operaciones_idempotentes`, `novedades.cantidad` sin escala fija y los dos papeles) y `0110`
(funciones, correcciones de 5a y el disparador de la escala). Rutas nuevas bajo `/planilla/dias-de-cuadrilla`: `PUT` y `DELETE borrador`,
`GET datos-para-altas`, `GET personas-fuera` y `POST posibles-duplicados`.

Decisiones:

- **Asueto o descanso trabajado:** el día se guarda entero y no nace ninguna novedad de esa persona; queda la revisión
  `descanso_o_asueto`. Es descanso el último día de su semana (fecha ancla del grupo) o el que sigue a seis trabajados; el medio asueto
  cuenta solo pasado el medio día. Los asuetos son los de ley, los de la fiesta de su localidad y los de la empresa; los de la empresa
  se resuelven aparte (una fecha única no quita ningún anual) y, si dos coinciden en la fecha, manda el de día completo.
- **Horas:** una sola revisión de horas por persona, con esta prioridad: labor peligrosa, tarea ese día, más del máximo (así no se paga dos
  veces). Se recortan las horas extra y la asistencia conserva lo escrito.
- **Pendientes:** sin precio, sin jornal y sin cantidad dejan el renglón sin novedad; la parte sin labor de quien cobra por tarea queda sin
  pago. Calcular los rechaza (`dias_por_completar`); aprobar, además, `revisiones_sin_atender` y `dias_sin_calcular`. El finiquito también se revisa (caso 18): al calcular deja fuera, con su aviso, a quien tiene hasta su fecha de fin
  un día pendiente o por revisar; al aprobar rechaza con los mismos tres errores, contando los días de quienes liquida, de cualquier grupo.
  Cuentan las personas cuyo grupo ese día es el de la planilla; del día que no se ve se dice «Cuadrilla de otra localidad o grupo».
- **Clave:** con la misma clave y otro contenido responde 409 `clave_con_otro_contenido`.
- **Borrador:** 20 guardados por minuto y usuario; de una persona nueva solo su nombre; guardar el día borra el propio.
- **Altas desde el día:** `personaNueva` en lugar de `trabajadorId`, con el permiso `planilla.trabajadores.crear` y las reglas del alta rápida de
  PL-CU (la misma función).
- **Intervinientes:** `dia_de_cuadrilla` (quien anotó, cambió o atendió un día que la planilla paga o revisa) y `precio_de_labor` (quien puso un
  precio que paga). Los dos se anotan sin localidad: con la de la finca del día, quien no la ve no podía calcular ni aprobar.
- **Menores de 5a:** aviso `asistente_con_ausencia`; las tarjetas propuestas solo traen identificadores de la lista; `horas` se rechaza hasta
  PL-DIA-19; depurar borradores exige al menos un día; la novedad de días admite hasta cuatro decimales; la parte sin labor entra al mínimo con la
  actividad de la condición; con menos de una centésima por persona el error es `total_no_alcanza`.

Pendientes:

- Corregir, anular, completar precios, atender revisiones y el «No se le dio trabajo» del caso 30: PL-DIA-6a y 6b. Hasta entonces un día
  con algo pendiente o por revisar no se puede resolver desde la aplicación, y detiene la planilla.
- El recargo del asueto o descanso trabajado y la configuración `planilla.dias.sin_labor`.
- La pantalla (PL-DIA-7a) debe mandar `personaNueva`, guardar el borrador y ofrecer las altas.
- El depurado diario de borradores (PL-DIA-21): la función existe y nadie la llama.
- Siguen los de 5a: el mínimo usa el departamento de la condición; cambiar la actividad de una labor cambia el de los días sin calcular.

### 19.8 PL-DIA-11, hecho (2026-12-23)

Migración `planilla/0114`: dos funciones que no devuelven dinero, `planilla.detalle_de_las_novedades` (fecha, labores y corte del
día de lo que el recibo paga, aunque quien imprime no vea la finca) y `planilla.tiempo_trabajado_del_recibo`.


- **El recibo** agrupa por concepto lo que viene de novedades de días, horas y tareas (del día, de «Novedades» y de PL-CU) y debajo
  pone «Detalle de lo trabajado». La fila única dice los días o las horas sumadas; en el destajo, en cuántos días se hizo, porque las
  unidades pueden ser distintas.
- Los complementos salen en una línea con sus fechas debajo. El día que cortaron la lluvia o la empresa se dice aparte («Medio día
  pagado completo por lluvia»; con otra parte, «Día incompleto»).
- El precio de la hora extra sale ya con su recargo (lo pagado entre las horas), con una nota que lo dice. «Hora extra» es solo
  la de un concepto de salario extraordinario; las demás (nocturnas…) salen como «hora» con el nombre de su concepto (CT art. 121).
- **Por confirmar:** «Se pagó aparte» va en su propio renglón del detalle, sin atribuirlo a ninguna labor.
- La constancia de liquidación no cambia: sus líneas y sus versiones de texto quedan como estaban.
- «Sube la versión del formato del recibo»: el recibo de pago no tiene número de versión (solo lo tiene la constancia) y no se
  guarda ni se reimprime con una versión anterior, así que no se creó ninguno.
- **Libro de salarios:** «Días trabajados» descuenta lo que se pagó sin trabajarse (lluvia o empresa) según las partes de la
  asistencia; las horas salen de esos días por la jornada. En el destajo se llenan solo si ninguna tarea del recibo se anotó fuera
  de la pantalla del día. Con sueldo se sigue contando por el calendario.
- En pantalla, el único cambio es la fecha bajo cada línea de complemento.


- El asueto o descanso trabajado y pagado aparte no cuenta como día ni como horas en el libro, porque la demo lo paga con un monto
  (PL-ASU).
- Lo anotado con la pantalla de PL-CU sale sin labor: la jornada no guarda ninguna.
- Si el mismo día tiene un medio día anotado a mano en «Novedades» y otro medio cortado en el día de la cuadrilla, el libro puede
  contar de menos.
- Revisar la pantalla del recibo en el navegador (no se levantó la aplicación).


Migración `planilla/0115` (`pagos_del_dia`, `con_finiquito_aprobado` y `registrado_en_la_fecha` sin las horas extra del día que se corrige).
Rutas nuevas: `GET`, `PUT /planilla/dias-de-cuadrilla/:id` y `POST …/:id/anular`.

Decisiones:

- **Abrir un día** (`GET`) entra aquí porque sin él no se puede corregir. Trae personas y labores, a quien ya está en una planilla con su
  período, las revisiones y `personasQueNoVe`; nunca precios ni importes. Reenviarlo tal cual no cambia nada.
- **El `PUT` lleva el día completo** sin cuadrilla, finca ni fecha (son las del día), con `version`, clave y `motivo`. Sin cambios, responde la
  misma versión y no deja rastro.
- **Qué es «lo distinto»:** una tarjeta es la misma si conserva labor, texto del lugar y «cada uno en lo suyo»; orden y total cambian sobre
  ella. Una persona se reemplaza si cambia lo escrito o, si no está en una planilla, también con qué se le paga (así se completa un pendiente
  que ya se puede pagar).
- **En una planilla** es cualquiera que la haya tomado (calculada, aprobada o pagada): `persona_en_planilla`, con el período y la salida
  (devolver a borrador o complementaria). Anular el día también se rechaza.
- **Motivo** (10 a 300): obligatorio al anular; al corregir, solo si corrige otra persona o hay una planilla calculada, aprobada o pagada de esa
  fecha para el grupo del día o el de alguien que está en él, incluido a quien se quita. Con la planilla cerrada y sin
  anotar nada nuevo, el aviso es `ya_no_se_pagara` en vez de `se_pagara_aparte`.
- **A quién no ve:** si el día tiene más personas que las que quien corrige ve, o una novedad que no ve, `dia_fuera_de_alcance`.
- **Finiquito aprobado:** se guarda y se avisa (`finiquito_aprobado`), tanto al anotar como al corregir; no se rechaza, porque lo trabajado se
  debe (§1.2). Lo anotado no entra en ese finiquito.
- **Auditoría:** `corregir` y `anular` guardan el día como estaba, sin precios ni importes, así que `planilla.dias-de-cuadrilla` **no** es un
  recurso sensible.
- La ficha de aprobación ya no devuelve el identificador de un día que el usuario no ve.

Pendientes:

- Listar días (`GET /planilla/dias-de-cuadrilla`): la pantalla usa la tira de la semana; lo necesita el paso que traiga la lista.
- El reparto de «Total del grupo» sigue el orden de la lista: si la pantalla (PL-DIA-7b) la manda en otro orden que al guardar, las centésimas
  sobrantes cambian de persona. Debe mandarla siempre por nombre.
- Si a alguien de un día se le termina la relación con fecha anterior al día, al corregir sin quitarlo responde `persona_sin_condicion`.
- El finiquito aprobado no se recalcula solo: la oficina lo atiende con el aviso.
- Completar precios, atender revisiones y «No se le dio trabajo»: PL-DIA-6b.

### 19.18 PL-DIA-6a, hecho (2026-12-23)





Decisiones:


Pendientes:


### 19.9 PL-DIA-8a, hecho (2026-12-23)

Migraciones `cultivos/0073` (columnas, llaves a Planilla y reglas) y `0074` (`cultivos.recalcular_gente_de_labor`,
`cultivos.pasar_aplicaciones_de_labor` y el `on delete set null` del enlace). Las cuatro órdenes de §10.1 van por el mediador
(`core/contratos/cultivos-dia-de-cuadrilla.contratos.ts`). Ruta nueva: `POST /planilla/labores/traer-de-cultivos` (permiso
`planilla.labores.crear`). Sin permisos nuevos.

Contrato para la pantalla (PL-DIA-9):

- La tarjeta del envío admite `lugar: { cicloId, lugares: [{ tipo, id, areaM2, cantidad }] }`. Sin `cicloId` es trabajo general; sin
  `lugares`, `falta_el_lugar`; vacío es toda la siembra. Con siembra, `dondeTexto` se ignora.
- `GET …/pantalla` trae `siembras` (solo si hay dónde anotar), cada una con sus lotes y el texto con que se leerá, `enSiembra` en las formas
  enlazadas y `lugar` en las tarjetas propuestas. `GET …/:id` devuelve `lugar` y **hay que reenviarlo**: sin él, la corrección la toma como
  trabajo general y anula la labor.
- La respuesta trae `labores: [{ numero, lugar }]` y, si hace falta, el aviso `aplicaciones_por_revisar`.

Decisiones:

- **El texto del lugar lo da Cultivos** en `lugares_para_labores` («Maíz de primera, L-1»), porque la tarjeta se guarda antes que la labor,
  que la referencia.
- **Misma tarjeta al corregir:** labor, lugar (siembra y lote, no el texto) y «cada uno en lo suyo». La que cambia de lugar se retira y su
  reemplazo es la tarjeta nueva del mismo `orden`.
- **`cambiarGente` y `retirar` se admiten siempre**, aunque después cambie el origen de los jornales; registrar exige origen, fecha, siembra
  abierta y las reglas de fecha de las labores.
- **Cultivos apagado:** anular o cambiar la gente de una tarjeta de siembra responde `cultivos_apagado`; una tarjeta de siembra nueva se
  rechaza sin nombrar el módulo. Lo demás sigue.
- **Planilla apagada:** `cultivos.jornales.origen` y `origen_desde` no se ofrecen (`requiereModulo`) y rige «Cultivos». Se quitó la
  excepción de MOD-VIS que había para `origen`.
- **Traer labores:** enlaza por nombre (sin mayúsculas ni tildes, recortado a 60) o crea la labor sin destino ni actividad, con una forma por
  día con el jornal de la persona o, si el tipo sugiere unidad, a destajo; sin precio. Repetirlo no duplica.
- **Sin dinero:** la labor de origen `planilla` responde `null` en tarifa, costo y carga; en el reporte «Jornales» sale con su cantidad y
  «Lo paga Planilla»; no sale en «Jornales sin IGSS». `cultivos.labores` pasa a recurso sensible (`cultivos.costos.ver`).

Pendientes:

- PL-DIA-8b: costo estimado en la siembra, rechazo del cierre e impedimento al apagar Planilla. Hasta entonces la mano de obra del día no
  aparece en los costos de la siembra.
- PL-DIA-9: pantallas (elegir siembra y lote, reenviar `lugar`, botón «Traer las labores de Cultivos», y en Cultivos no ofrecer anular ni
  jornales cuando no tocan; hoy el servidor lo rechaza con su mensaje).
- Una sola parcela por labor; varios lugares y zonas, con CC-7 y CC-8.
- Falta prueba de API de corregir o anular con la siembra ya cerrada.

### 19.10 PL-DIA-8b, hecho (2026-12-23)

Migración `planilla/0119` (`planilla.costo_estimado_de_labores`). Sin rutas ni permisos nuevos. Orden nueva por el mediador,
`planilla.costo_estimado_de_labores`: la pide Cultivos y la atiende Planilla.

Contrato para la pantalla (PL-DIA-9):

- `GET /cultivos/ciclos/:cicloId/costos` (sigue pidiendo `cultivos.costos.ver`) suma `manoDeObraEstimada`: `salarial`,
  `bonificacion`, `cuotasPatronales`, `prestaciones`, `total`, `totalConLoEstimado`, `faltanCargas`, `laboresPendientes` y
  `laboresIncompletas`. Es nulo con Planilla apagada o sin labores del día: el renglón no sale. `costoReal` no cambia.
- `total` es nulo cuando no hay con qué estimar (nunca Q0.00). Con `faltanCargas` o `laboresIncompletas` no hay costo por caja.
- El cierre responde `falta_la_mano_de_obra`: «A esta siembra le falta la mano de obra de 12 labores».

Decisiones:

- **Los estimados se calculan al guardar y al corregir** (`importe_estimado` y `complemento_estimado`), con el jornal del concepto
  por día o del salario (mes de 30 días), el piso de la hora extra y las reglas de complemento de la empresa. El complemento se
  reparte según lo que faltó en cada labor y nunca incluye el tiempo que cortó la empresa. Con algo pendiente en el día de la
  persona no se estima complemento.
- El séptimo y la bonificación se suman al preguntar, con el divisor de la empresa y la bonificación vigente en cada fecha; se
  redondean contra lo acumulado **de las labores de la siembra pedida** (Cultivos manda cuáles son y Planilla deja fuera las
  demás antes de redondear, DEMO-6g), así suman su total redondeado una vez y no cambia con el orden de los id. Las cargas se
  calculan sobre el total de la siembra.
- Un renglón con estimado nulo y sin revisión de asueto o descanso cuenta como incompleto.
- **El cierre mira todas las labores vigentes de la siembra que paga Planilla.** Con Planilla apagada no se revisa ni se nombra
  (MOD-VIS): sin el módulo ese costo ya no puede llegar y la siembra quedaría sin poder cerrarse.
- **El impedimento** solo pesa en la cuenta que tiene Cultivos, con origen `planilla` y con fecha.

Pendientes:

- PL-DIA-6b debe recalcular los estimados al completar un precio o una cantidad y al atender una revisión. **Hecho en PL-DIA-8c (§19.12).**
- Los días guardados antes de la migración no tienen estimado y salen como incompletos.
- El estimado queda como se guardó: cambiar la condición de la persona no lo recalcula.
- El aviso de la rentabilidad (§10.3): **hecho; desde FINCA-ENSAYO (2026-12-25) dice «Falta sumar la mano de obra de los días cuya
  planilla no se ha aprobado» y sale solo si falta costo por sumar.**
- Pasar una plantación a producción también responde `falta_la_mano_de_obra` («A esta plantación le falta la mano de obra de 12
  labores») si el ciclo de formación las tiene: sin eso el activo nacería sin ese costo.
- La propuesta de cierre no lo avisa antes; dividir un ciclo y ligar una plantación a un activo existente (carga inicial) no
  revisan lo pendiente.
- PL-11b: dejar de contar lo aprobado y sumar al rechazo del cierre el séptimo sin aprobar (hoy todo renglón está pendiente, así
  que ya detiene).


### 19.11 PL-DIA-6b, hecho (2026-12-23)

Solo servidor. Migración `0114_pl_dia_6b_completar_pendientes` (la función `planilla.renglones_sin_precio`, que cuenta sin mostrar).

- **Precios pendientes (§8.4):** al poner un precio (`POST /planilla/precios-de-labor`) se completan, en la misma transacción, los
  renglones que lo esperaban desde su vigencia y donde rige, con sus novedades; auditoría `corregir` sobre el precio con cuántos fueron.
  Avisos `pendientes_completados`, `se_pagara_aparte` y `pendientes_fuera_de_alcance` (solo cuántos, sin finca ni nombres).
- **Cantidades pendientes:** se completan corrigiendo el día (6a); no hay ruta aparte.
- **`GET …/dias-de-cuadrilla/pendientes`** (permiso de ver el día): precios que faltan por labor y finca, y lo que hay por completar o
  atender por persona (`sin_cantidad`, `sin_jornal`, `sin_labor`, `por_revisar`). Sin importes; hasta 500 filas de cada lista.
- **Atender (`POST …/revisiones/:id/atender`)** y **«No se le dio trabajo» (`POST …/asistencias/:id/sin-trabajo`)** piden editar el día y
  `planilla.montos.ver`, llevan motivo, suben la versión del día y quedan en auditoría como `confirmar`.
- «Pagar como horas extra» solo para horas sobre el máximo o en labor peligrosa, nunca en asueto o descanso. «Se pagó aparte» señala un
  monto **anotado a mano**, vigente, de la persona y sin usar, o crea uno nuevo. Un monto atado a una revisión no se anula.
- «No se le dio trabajo» es solo de quien cobra por tarea, vino el día entero y no tiene labores; paga el mínimo de ese día en la
  proporción de su jornada, hacia arriba al centavo. Se rechaza en asueto o descanso.
- Contingencia `trabajo_por_revisar` (§8.5): revisiones pendientes de una fecha que ya cubre una planilla ordinaria aprobada o pagada.
- A quien tiene sueldo y está en una labor por hora sin horas extra no se le pide precio.
- Probado: finiquito con un domingo trabajado sin atender, y que el caporal que solo anotó el día no aprueba.

Decisiones tomadas al programar:

- Completar va en una sola transacción; con muchos renglones las escrituras van por partes de 500 (no en varias transacciones).
- El monto señalado debe ser de origen manual (más estricto que el diseño), para no pagar dos veces lo que viene de otra parte.
- Completar un precio no sube la versión de los días.

Pendiente:

- Las pantallas: PL-DIA-7b.
- El recargo del asueto trabajado: PL-ASU. Mientras tanto se paga con «Se pagó aparte».
- `sin_jornal` se resuelve dando el jornal en la condición y guardando de nuevo el día; no lo completa un precio.

Hallazgos de la revisión, corregidos (2026-12-23):

- **Precio hacia atrás (§5.3):** se admite cuando no cambia nada ya pagado, es decir, cuando ningún día con precio de ese destino cae entre su
  fecha y la vigencia siguiente. Así se completa lo anotado tarde sin anular ni volver a crear la forma.
- **«Se pagó aparte»:** solo con conceptos de salario (ordinario, extraordinario o bonificación voluntaria). Si el monto es menor que horas × 1.5 ×
  la mayor entre la hora mínima, la del jornal pactado y la de la labor (su precio por hora, o su precio por día propio ÷ las
  horas de la jornada; CT arts. 121 y 128, §4.5), se guarda, se avisa y queda en la contingencia
  (`trabajo_pagado_bajo_lo_de_ley`). En horas extra mandan las labores por hora donde quedaron (la mayor, si son varias);
  en descanso o asueto, o si se escribieron aparte, la mayor de todas las del día. Sin mínimo cargado, o con el precio de
  la labor pendiente, se avisa que no se comprobó. Un monto señalado de otra fecha también se avisa.
- **Finiquito:** un monto nacido de un día que el finiquito calculado no tomó obliga a calcularlo de nuevo (`dias_sin_calcular`).
- **Extras en descanso o asueto:** las horas de ley de esa revisión son las de su jornada (en la proporción que vino) más las extra del día, escritas
  aparte o que pasan de la jornada en las labores por hora, menos las que esperan en su propia revisión de horas (CT arts. 121 y 128).

### 19.12 PL-DIA-8c, hecho (2026-12-23)

Solo servidor. Migraciones Planilla `0123` (`renglones_del_dia.pago_aparte_estimado`) y `0124`
(`planilla.costo_estimado_de_labores` devuelve `aparte` en su propia columna). Sin rutas, permisos ni cambios en el contrato con
Cultivos.

- **Una sola regla.** El recálculo arma de lo guardado el mismo plan del día y lo pasa por la función con que estiman guardar y
  corregir. Corre en la transacción de quien cambió el pago; lee y escribe por conjuntos (por fecha y por día, nunca por persona)
  y actualiza todos los renglones en una sentencia.
- **Completar un precio** recalcula a quienes lo esperaban donde quien lo pone ve. **La cantidad** se completa corrigiendo el
  día, que ya estimaba.
- **Horas pagadas como extra:** entran como hora extra, con el precio de la novedad que las paga y con su séptimo, igual que en la
  planilla.
- **Lo pagado aparte** es costo de las labores de esa persona ese día, por el monto escrito o señalado: en descanso o asueto,
  según la parte del día de cada labor; las horas, en la labor donde quedaron, y las escritas aparte en la de mayor parte. Va **sin
  séptimo ni bonificación**, porque la planilla no los calcula sobre un monto ni cuenta ese día como laborado. Las cargas sí se
  suman (los conceptos que se admiten son de salario).
- **«No se le dio trabajo» no carga costo a ninguna siembra:** es de quien no tiene ninguna labor, así que no hay a cuál
  cargarlo. Lo mismo lo pagado aparte a quien no tiene labores. Queda en la planilla como costo de la finca.
- En un asueto trabajado, el día de asueto en sí (que se paga se trabaje o no) no se carga a la siembra; el monto aparte, sí.
- Cuadre probado con la planilla calculada de una semana: jornal 130, destajo 160, hora 160 más 150 de extra, séptimo 100 y 250
  aparte en domingo (Q950.00), más Q29.17 de bonificación; la siembra estima lo mismo, Q979.17 sin cargas.

Pendientes:

- Lo atendido o completado antes de `0123` no se recalcula solo (no hay clientes todavía).
- El factor de prestaciones se aplica también a lo extraordinario y estima un poco de más, como ya ocurría con las horas extra.
- PL-11b: lo pagado aparte deja de estar pendiente cuando la novedad de su revisión esté en una planilla aprobada (§10.4).

---

### 19.16 PL-DIA-10, hecho (2026-12-23)

Se midió, el `agronomo-guatemala` revisó las pantallas (veredicto: correcto con ajustes) y se corrigió lo que daba cifras malas,
estorbaba la captura o él pedía antes de la demo. Una migración (`0125`, el «Trabajo general» escogido) y ningún permiso nuevo. **Las correcciones no se han visto en un
navegador ni en un teléfono.**

#### Tiempos frente a las metas (§16)

La medición fue **antes** de las correcciones, en Chromium sin pantalla. Los toques, dígitos y el desplazamiento se **contaron**; los
tiempos de captura son **estimados** (1.5 s por toque conocido, 3 s por buscar un nombre entre 30, 0.5 s por dígito, 1 s por alto de
pantalla; 5 s por persona en cantidades). Ninguna persona real lo midió ni se comparó con la hoja. No presentarlos como medidos.

| Flujo | Contado | Estimado de captura, con sistema | Meta | Resultado estimado |
|---|---|---|---|---|
| Día repetido | 15 toques, 8 dígitos, unos 16 altos | 52 s (75 s con carga en frío) | 1 min | Cumple con la aplicación ya cargada |
| Propuesta, 30 personas, 6 labores, 2 faltan | 19 toques, 8 dígitos | 1 min | 3 min | Cumple |
| Desde cero | 57 toques, 8 dígitos, unos 26 altos | 2.5 a 2.7 min | 4 min | Cumple (con la cuadrilla en grupo propio) |
| Cantidad distinta por persona (30) | 36 toques, 60 dígitos | 2.7 a 3 min | 5 min | Cumple |
| Bananera con pantes propios | No se midió | | 5 min | PL-DIA-9b |

Medido del sistema (red lenta simulada: 2 s de latencia y 50 kB/s, sin caché; 5 intentos, mediana y peor): carga en frío hasta elegir
cuadrilla **22.8 s y 23.3 s**; elegir cuadrilla **2.4 s y 2.6 s**; guardar **4.85 s y 4.89 s**; doble toque, una petición.
Diez cuadrillas guardando a la vez **por la API** (no diez navegadores), tres rondas: mediana 0.9 a 1.5 s, peor 2.0 s; 30 respuestas
201, cifras y dinero revisados, sin duplicados ni bloqueos mutuos.

Con las correcciones, el primer día de una cuadrilla que comparte finca y grupo pide **un toque por persona** (o «Marcar a todos»):
el «desde cero» medido no lo incluye.

#### Decisiones

- **Primer día:** todos marcados solo si es la única cuadrilla propia abierta de su finca y grupo; si hay más, nadie. Quien se
  contrató después del último día con gente sale sin marcar («Nuevo en la finca»). En ambos, un toque dice «Vino». Sustituye lo que
  §8.3 proponía. Recomendación del agrónomo (pregunta 1); **la confirma `representante-del-usuario`**.
- Las labores propuestas son las del último día **que tuvo labores**. Con Cultivos apagado vienen sin lugar. La que ayer quedó
  como «Trabajo general» **escogido** (habiendo siembras y con la labor enlazada) vuelve así y no pregunta. La tarjeta lo guarda
  (`tarjetas_del_dia.general_elegido`, migración 0125): no se deduce de que no tenga lugar, porque pudo anotarse sin enlace, con
  Cultivos apagado o antes de registrar la siembra; en esos casos se pregunta.
- La barra compara con quienes **vinieron de verdad** el último día con gente, en gris debajo de la cuenta.
- **Cantidad rara:** más de 3 veces lo mayor de esa labor en la cuadrilla en 30 días (por persona, o el total del grupo); sin
  historia, por persona, más de 5 veces la mediana del grupo, desde 3 cantidades. Pregunta, no impide.
- Tocar una casilla de número selecciona su contenido; lo guardado se muestra sin decimales de sobra.
- En celular la barra deja de estar fija mientras se escribe un número. Una pantalla que ofrecen dos módulos sale una vez en el menú.
- Las cantidades en blanco se dicen antes de guardar; las horas faltantes, todas juntas y con un botón que lleva a la primera.

#### Pendientes

Antes de la demo:

- Ver las correcciones en un **teléfono real** a 360 px: nombres largos, teclado abierto, selección al tocar y modo oscuro.
- Datos del guion (agrónomo): ensarte es del tabaco y no del maíz; unidad de corte del tabaco (confirmarla con el papá del dueño);
  «Corte · por caja» en una siembra de papaya; deshije en tabaco, no en maíz; cuadrillas con nombre propio; cargas configuradas antes
  de enseñar costos.
- Preguntas para `representante-del-usuario`: la 1 (arriba); ¿proponer las 8 horas de la jornada en labores por hora? (el agrónomo
  dice que sí; destajo nunca); ¿nota «Faltó ayer»?

Antes del primer cliente:

- Menos desplazamiento: lista de gente compacta e «Ir a las labores». Guardar el borrador al marcar una falta (hoy, recargar antes de
  15 s la pierde). Primera carga con mala señal, con la aplicación instalada. Límite de inicios de sesión para varios caporales en la
  misma red (dio 429, sin medir el límite). Cerrar el menú de la persona al elegir y foco en las horas extra.
- Marcar para la oficina la cantidad rara confirmada. La historia incluye una cantidad mal escrita que ya se guardó, y sube el tope.
  Sin historia, el total del grupo no se compara.
- Filtro dentro de la lista en el primer día (hoy, «Marcar a todos» y «Agregar a alguien»).
- Medir con un caporal real contra su cuaderno (cinco intentos, mediana y peor).

Después: fecha en día/mes en un teléfono en español; explicar los símbolos de la tira.

### 19.17 PL-DIA-10b, hecho (2026-12-23)

Correcciones de la segunda medición (estudio 13): el hallazgo alto, los cinco medios y los bajos. Sin migraciones ni permisos.
Vistas en Chromium 1248 sin pantalla, con táctil emulado (360x740 y 390x844) y en escritorio oscuro; **no en un teléfono real**.

#### Decisiones

- **La barra de guardar nunca cambia de sitio con el foco.** Ya no deja de estar fija mientras se escribe (sustituye lo dicho en
  §19.16): ese cambio, entre que el dedo baja y el clic, era el toque perdido.
- **La barra es corta:** cuenta, con qué comparar, lo que impide guardar y «Guardar». La cantidad rara, las cantidades en blanco y lo
  que el servidor rechazó pasan al final del día; la barra solo ofrece ir («Revise una cantidad», «Faltan cantidades», «No se guardó:
  ver por qué»). Medida: 184 px de 740 con dos avisos (antes, 256 a 300).
- La página reserva el alto de la barra y del encabezado (`scroll-padding`): lo que recibe el foco queda a la vista.
- Al abrir una labor se ve desde su cabecera; el menú de una persona se trae a la vista, se cierra al elegir y con Escape.
- **Fecha anterior al primer día:** la gente de los cinco días posteriores más cercanos, sin marcar y sin quien no estaba contratado
  (`gentePosteriorDesde`). Las labores no se proponen.
- La falta, el permiso y «quitarlo de hoy» mandan el borrador al momento.
- **Sesión vencida:** la pantalla de entrada lo dice (con la hora del último borrador, si venció en el día) y vuelve a la ruta donde se
  estaba; el día de la cuadrilla vuelve a su cuadrilla y fecha. Vale para toda la aplicación.
- «¿Dónde?» queda siempre arriba de la gente. La cuenta de la barra dice faltas y permisos.

#### Pendientes

- Teléfono real: teclado abierto (la barra queda fija: confirmar que no estorba), el toque de «Ponerles lo mismo» y el foco en las
  horas extra en iOS.
- Lo escrito después del último borrador aceptado se pierde al vencer la sesión; pedir la contraseña sin salir es PL-DIA-22.
- Al vencer la sesión queda en la consola un rechazo sin atender («Debe iniciar sesión»): la pantalla se vuelve a montar al limpiar la
  sesión. No se ve en pantalla.
- Volver a medir tiempos con las correcciones (no se midieron).
- Siguen los pendientes de §19.16 que no se tocaron aquí.

### 19.19 PL-11a, hecho (2026-12-24)

Migraciones Planilla `0145` (quita `costos_de_recibo.labor_id`), `0146` (`repartos_de_linea` y `costos_de_recibo.tarjeta_id`) y
`0147` y `0148` (reparto de los recibos que ya existían, protección y `planilla.trabajo_para_repartir`, que no devuelve dinero). Sin
permisos, rutas ni pantallas nuevas. El reparto está en `P/dominio/reparto/` y lo pide `RepartidorDeCostos` al calcular y al
ajustar una línea.

- **Las tres consultas** (hecho 12): el evento contable sale de `repartos_de_linea`; al ajustar, el costo se vuelve a repartir en
  vez de copiar los totales en cada fila; el reporte del costo suma por destino antes de unir la cuota asumida.
- **El evento** lleva `moduloDeRubro` por parte. Solo es `cultivos` en una tarjeta de siembra con Cultivos activo.

Decisiones:

- **Cambia dónde cae el costo, también sin Cultivos:** lo trabajado en una tarjeta va a la finca del día y al destino de la labor
  (si la labor no dice, el de la persona). `comun_del_campo` es producción sin módulo hasta PL-11b.
- El departamento de la persona solo se copia a las tarjetas de su misma finca.
- **Lo que pagó la oficina aparte** (asueto, descanso u horas por revisar) va a las tarjetas de esa asistencia por sus partes; las
  horas extra, a la de mayor parte.
- **El sueldo** llega a toda tarjeta que ocupe parte del día, sea cual sea su forma de pago, y la extra de una labor por hora va
  a la labor que la hizo. Un concepto propio de salario a quien va por jornal no es un sueldo: su bonificación sigue los días y
  las labores (§19.22).
- **Complementos:** «según lo que faltó» es lo que a cada tarjeta le falta para ganar lo mismo por parte del día que las demás.
- **Semana que cruza el período** (quincena): el séptimo y el asueto pesan también lo que repartieron las planillas aprobadas de
  esos días.
- Lo que no sale de un día de cuadrilla (bonos, comisiones, novedades a mano, prestaciones, descuentos, cuotas omitidas o
  asumidas) va al destino de la persona, igual que las jornadas de PL-CU. La liberación del finiquito, también.
- Sin índice único en `costos_de_recibo`: la fila por tarjeta la garantiza el dominio. En `repartos_de_linea` sí lo hay.

Pendientes:

- Pasar de jornal a sueldo (o al revés) dentro de un período reparte el sueldo entre todos los días pagados del recibo, no solo
  los del tramo con sueldo. Caso raro: se corrige el costo en Cultivos.
- Los recibos calculados antes quedan enteros en el destino de la persona; recalcularlos los reparte.
- Que `contador-guatemala` revise las reglas de la bonificación, los complementos y la semana que cruza el período, y la
  revisión de Opus del código.

### 19.20 PL-11b, hecho (2026-12-24)

Al aprobar, Planilla manda a Cultivos (`cultivos.asignar_costo_de_planilla`, misma transacción) lo que de cada tarjeta asentó
como costo; al anular, `cultivos.anular_costo_de_planilla`. Migraciones: Cultivos `0078` (`cultivos.costos_de_planilla`, origen
`planilla`), `0079` (funciones del auxiliar y de la bolsa) y `0080` (`cultivos.cargos_vigentes_de_la_planilla`); Planilla `0149`
(el estimado solo cuenta lo pendiente, con la función interna `planilla.aparte_ya_pagado`) y `0150` (la labor anotada después de
calcular). Sin permisos, rutas ni pantallas nuevas; el cliente solo gana el nombre del
origen, «Mano de obra de la planilla».

Decisiones:

- El trabajo común del campo lleva módulo `cultivos` cuando está activo: va a la bolsa de su finca y ya no a producción sin
  módulo.
- Lo que Planilla manda sale de las mismas filas y cargos que la partida (`P/dominio/costo-por-tarjeta.ts`), para que la
  transitoria quede en cero. Lo liberado de una provisión lleva su `tarjetaId` en el evento y resta en esa tarjeta.
- Una tarjeta con varias labores se reparte entre ellas por sus jornales.
- **En el costo de la siembra la mano de obra va en una fila por planilla y rubro**, sin el monto de cada labor: dejaría deducir
  lo que ganó una persona (§10.5).
- **Con una siembra ya cerrada la planilla no se aprueba ni se anula**; el mensaje la nombra para reabrirla. PL-11c lo cambió
  por la variación (§19.23).
- El costo estimado deja de contar lo aprobado, y sin nada pendiente no se ofrece: el cierre ya no espera lo pagado.
- Contabilidad descarga `mano_de_obra_por_asignar` por finca con `cultivos.costo_de_planilla_asignado` y la reversa con
  `…_anulado` (origen `cultivos.costos-de-planilla`, documento la planilla).

- **Aprobar y anular exigen ver todas las fincas donde la planilla paga labores** (revisión): si una tarjeta no se ve, la
  aprobación se rechaza, y la anulación también si no se ven todos sus cargos (Cultivos `0080`,
  `cultivos.cargos_vigentes_de_la_planilla`, que solo cuenta).
- La labor de alguien con sueldo anotada después de calcular y antes de aprobar detiene la aprobación («vuelva a
  calcular»), aunque no deje novedad (Planilla `0150`).
- La auditoría de la anulación en Cultivos guarda solo el total por siembra o bolsa, sin labor, día ni salario (§10.4).

Pendientes (casos raros con salida manual, sin programar):

- El rechazo del cierre no suma el séptimo de una semana que cruza el período y aún no se aprueba: si la siembra se cerró antes,
  va a variación (§19.23).
- Apagar Cultivos entre calcular y aprobar, o después de aprobar, no manda ni anula la orden: la transitoria se ajusta a mano.
- No hay aviso automático si la transitoria no cuadra (cuadra por construcción).
- Anotar o corregir **después de aprobar** un día de gente con sueldo no mueve el costo (la siembra queda sin lo nuevo, o lo
  conserva en la labor anterior): se anula y se rehace la planilla.
- Quitar a alguien con sueldo de una labor, o cambiar su parte del día, **entre calcular y aprobar** no detiene la aprobación si
  la tarjeta sigue vigente: la siembra conserva el costo de ese día. Se recalcula antes de aprobar (sale el aviso de recalcular).
- La liberación de provisiones en la transitoria se probó solo con pruebas unitarias, no por la API.
- Falta que `contador-guatemala` revise qué se manda como costo.

### 19.21 PL-11c, parte corta, hecho (2026-12-24)

«De Planilla» ya se puede fijar en una empresa real. `cultivos.jornales.origen` y `…origen_desde` pasan a nivel `empresa`,
se ofrecen solo con Planilla activa y son auditadas (motivo y rastro en `cultivos.configuracion`). Migraciones Cultivos `0081`
(`cultivos.ultimo_dia_de_planilla_sin_costo`, `security definer`, devuelve solo una fecha) y `0082` (la misma, contando solo el
costo en siembras, y `cultivos.jornales_anotados_de_la_empresa`). Sin permisos, rutas ni pantallas
nuevas; Configuración ahora edita las variables de fecha (control `fecha`).

Decisiones:

- **La fecha no puede caer dentro ni antes de una planilla aprobada o pagada sin costo en Cultivos** (§10.3). Se revisa al
  poner la fecha y al pasar a «De Planilla», y se mira toda la empresa, también los grupos que quien configura no ve.
- Solo cuenta el nivel empresa: lo que hubiera por instalación se ignora en la base, y en el archivo de instalación no deja
  arrancar. La demo ya no lo pone allí: lo fija por empresa al cargar.
- Planilla no se desactiva mientras alguna empresa de la cuenta tenga «De Planilla» con fecha.
- Con una siembra cerrada, aprobar o anular la planilla dice cuándo se cerró y qué hacer (reabrirla en Cultivos, repetir y
  cerrarla otra vez).
- **Ningún jornal se cuenta dos veces** (migración Cultivos `0082`): no se fija un inicio con labores vigentes de Cultivos
  con jornales en esa fecha o después; y con días de la cuadrilla vigentes no se atrasa el inicio ni se vuelve a «De
  Cultivos» (se anulan antes; con la planilla aprobada, primero la planilla). Se mira toda la empresa.
- **Las cifras de la hoja de la demo cambiaron con PL-11b** (lo pagado pasó de estimado a registrado) y ya están al día en la
  hoja (`diseno-empresas-de-ejemplo.md`, DEMO-COSTO-REAL).

Pendientes:

- **PL-11c, el resto; primer mes:** el trabajo que llega con la siembra cerrada (va a variación), el aviso de «Labores sin
  planilla aprobada» entre meses, las tres salidas del 31 de diciembre y la nota de «Costo por centro».
- Con historia ya aprobada, volver a «De Cultivos» (y desactivar Planilla) pide anularla: falta decidir si hace falta otra
  salida, como una fecha de fin.
- Una planilla aprobada sin siembras (la de oficina, o la de solo trabajo común, que va a la bolsa) también cuenta como «sin
  costo»: después de ella ya no se puede volver a guardar una fecha anterior, aunque fuera la misma de antes.
- **Doble costo por la bolsa:** resuelto con aviso en BOLSA-DOBLE (§19.24).
- Una demo cargada antes de este paso se vuelve a cargar: su archivo de instalación trae las dos claves y no arranca.
- Falta la revisión de `seguridad` de las dos funciones nuevas.

### 19.22 FINCA-RESTOS (campo), hecho (2026-12-24)

Restos de PL-11a a PL-11c y CU-9c. Sin migraciones, permisos, rutas ni pantallas nuevas.

Decisiones:

- **La bonificación de quien va por jornal** ya no se va toda a la persona cuando tiene un concepto propio de salario ordinario:
  los días del sueldo solo mandan si hay «sueldo ordinario» o tarjetas de alguien con sueldo. El concepto propio sigue yendo a
  la persona.
- **El estimado de la mano de obra sigue lo que la empresa provisiona** mientras no fije `cultivos.jornales.factor_de_prestaciones`
  (orden `planilla.prestaciones_que_provisiona`, sin que Cultivos importe a Planilla). Quien fijó un porcentaje, también 0, lo
  conserva. Solo cambia el estimado: las labores que se anotan en Cultivos siguen con el factor configurado.
- **La demo no cambia de cifras:** fija 30.55, que es el de sus jornales de temporada con indemnización.
- El rechazo por planilla aprobada dice que «no dejó costo en ninguna siembra», y el de los jornales ya anotados dice cuándo
  conviene cada salida.

Pendientes (casos raros con salida manual):

- Una empresa que fijó 30.55 sin llevar la reserva sigue viendo el estimado más alto: se cambia a 20.83 en Configuración.
- El estimado no distingue los contratos a plazo o por obra, que sin `indemnizacion_en_contratos_a_plazo` no provisionan
  indemnización: con la reserva encendida queda algo más alto para ellos.

### 19.23 PL-11c, el resto, hecho (2026-12-25)

Con la siembra ya cerrada la planilla se aprueba y se anula, y las labores de meses anteriores sin planilla aprobada se
avisan. Migraciones Cultivos `0085` (`costos_de_planilla.tratamiento`) y Planilla `0162` (`planilla.costo_estimado_de_labores`
admite también las labores que no son de una siembra). Ruta nueva `GET /planilla/labores-sin-planilla`
(`planilla.planillas.ver`; el monto, solo con `planilla.montos.ver`). Sin permisos nuevos.

Decisiones:

- **El día de la cuadrilla ofrece una siembra cerrada** en las fechas hasta la de su cierre («Tabaco (cerrada el …)»). Después de
  esa fecha, no.
- **Aprobar con la siembra cerrada:** el costo se guarda en `costos_de_planilla` como `a_variacion`, sin fila en el auxiliar (lo
  cosechado y vendido no cambia). Contabilidad lo carga a `variacion_de_produccion_agricola` y «Mano de obra por asignar» queda
  en cero. La aprobación avisa qué siembra era, sin cifras.
- **Anular** agrega la fila contraria; con la siembra cerrada va a variación y la siembra no cambia. Si la contraria no va a la
  cuenta del cargo (se cerró o se reabrió en medio), Contabilidad recibe además `cultivos.costo_de_planilla_reclasificado`, que
  mueve la diferencia entre «en proceso» y la variación.
- **Reabrir la siembra** (también por anular el inicio de producción o desligar el activo) mete a su auxiliar lo que estaba en
  variación, con su aviso, como los insumos (`diseno-cultivos.md` §3.6).
- La pestaña «Costos» de la siembra dice cuánto está en variación.
- La «Rentabilidad por ciclo» dice en una nota cuánto de las siembras que muestra está en variación y por eso no está
  restado en el margen (o, si se anuló, sigue restado). No cambia lo cosechado ni el margen.
- Lo que la aprobación avisa se muestra al aprobar.
- **Aviso de fin de mes:** cuenta las labores anotadas hasta el fin del mes anterior sin planilla aprobada, de siembra o no (también
  sin Cultivos). Sale en la lista de planillas y, con Contabilidad, en la revisión del mes (hasta el fin de ese mes). El estimado
  suma salario, séptimo, bonificación, cuotas patronales (IGSS y, si la empresa los paga, IRTRA e INTECAP) y lo que provisiona.
  Cuenta solo las fincas que ve quien consulta. No pide motivo ni bloquea.

Pendientes:

- **Antes de diciembre de 2027:** las tres salidas del 31 de diciembre (§13, punto 5).
- La nota de «Costo por centro» espera a que exista ese reporte (CC-10).
- **Siembra dividida cuyo ciclo nuevo ya está cerrado:** la planilla con labores del origen anteriores a la división todavía se
  rechaza (`ciclo_de_la_division_cerrado`), y reabrir el origen también. Salida manual: reabrir el ciclo nuevo, aprobar y
  cerrarlo otra vez.
- Una siembra cerrada se ofrece también en las fechas antiguas de sus labores de ayer propuestas; no hay aviso en la pantalla del
  día de que ese costo irá a variación (sí lo dice el nombre y la aprobación).
- El estimado del aviso es aproximado: no usa los factores de Cultivos, así que puede diferir del que muestra la siembra.
- Falta que `contador-guatemala` revise la partida a variación y la reclasificación, y `seguridad` la función cambiada.
- Los montos de las pantallas nuevas no se vieron en el navegador.

### 19.24 BOLSA-DOBLE, hecho (2026-12-25)

El doble costo de §19.21 seguía ocurriendo (prueba `cultivos-bolsa-doble.api.prueba.ts`): un día anotado en Cultivos con
jornales y otra vez en «El día de la cuadrilla» como trabajo común llegaba a la siembra por la labor y por el reparto de la
bolsa. Ahora se avisa; nada se impide. Sin migraciones, permisos, rutas ni pantallas nuevas.

Precisión sobre §19.21: a la bolsa solo llega la labor con destino «Trabajo común del campo». La que no tiene destino (así
las crea «Traer de Cultivos») va, sin siembra, al destino de la persona y no entra a la bolsa.

Decisiones:

- **A quien anota:** al guardar o corregir un día con trabajo común, si en esa finca y fecha hay labores vigentes de Cultivos
  con jornales, la respuesta las nombra por su número y dice que avise a la oficina. Sin montos. El día se guarda y se paga.
  Orden nueva del mediador: `cultivos.jornales_anotados` (`localidadId`, `fecha`; responde los números).
- **A quien reparte:** la propuesta y el reparto confirmado avisan (`bolsa_con_jornales_ya_anotados`) cuando el trabajo común
  que la planilla cargó, sin repartir hasta ese mes, es de días con jornales en Cultivos. Nombra hasta cinco labores con su
  fecha. También cubre la labor anotada en Cultivos después del día. Un reparto solo da por repartido lo que ya estaba en la
  bolsa cuando se hizo: lo de una planilla aprobada después se avisa en el reparto siguiente, aunque su fecha sea del mes ya
  repartido (se compara la hora en que se guardó cada uno, ya con el candado de la bolsa).
- **La oficina lo resuelve** anulando la labor de Cultivos (lo que ya se podía); el aviso desaparece. No hay regla contable
  nueva.
- Se compara por finca y fecha, no por persona: los jornaleros de Cultivos no están unidos a los trabajadores (PL-JC). Si son
  trabajos distintos, el aviso se ignora.
- Con Cultivos o Planilla apagados, no sale.

Pendientes (casos raros con salida manual, sin programar):

- El aviso del día sale al guardar, no antes. Cultivos no avisa al anotar la labor: lo dice el reparto.
- Después de un reparto de una parte del saldo, lo que queda de ese mes ya no se avisa en los meses siguientes.
- Si el reparto ya se hizo, se anula el reparto, se anula la labor y se reparte otra vez. Con la siembra cerrada, se reabre.
- El trabajo con una labor **sin destino** no carga dos veces a la siembra, pero la contabilidad sí tiene el jornal dos veces
  (comprobado en CUADRE-12: «en proceso» contra jornales por pagar por Cultivos, y gasto contra sueldos por pagar por la
  planilla). Desde CUADRE-12 el aviso a quien anota sale también en ese caso, con su propio texto. La salida, si el costo
  debe quedar en la siembra, es una partida manual **Debe jornales por pagar, Haber el gasto de la planilla**; falta que
  `contador-guatemala` la revise (`diseno-contabilidad.md`, «CUADRE-12»).

## 20. Límites de este diseño

- Solo se leyó código y documentos, y se recalcularon las cifras de §17 con un guion aparte. No se corrieron pruebas, `tsc` ni consultas a la base; lo marcado [D] hay que probarlo.
- Los toques y minutos son cálculos del agrónomo. Se miden en PL-DIA-10.
- PL-CU se leyó en su rama, sin unir: las líneas y los nombres pueden moverse.
- `diseno-centros-de-costo.md` se corrigió a la vez que este, y la última lectura cotejó los dos: coinciden la orden de lugares, los campos del costo estimado y lo que no trae, el tope de 400,
  las tablas de «Cada uno en lo suyo», la cantidad por área, las tres cifras y la lista de pasos.
- Ni el Acuerdo 244-2026 ni los artículos citados se cotejaron con el texto oficial: **ninguna pantalla los cita**.
- `diseno-planilla.md` §3.14 (reparto por jornales) y §4.2 (`jornales_del_periodo`, `labor_por_anular`) quedan reemplazados
  por §10 y §13 cuando este diseño se apruebe.

### 19.13 PL-DIA-7a, hecho (2026-12-23)

Pantalla `/planilla/dia` (menú Operación, «El día de la cuadrilla», permiso `planilla.dias-de-cuadrilla.crear`). Sin migraciones.
Tres cosas del servidor que la pantalla necesitaba y no existían: `GET /planilla/dias-de-cuadrilla/cuadrillas` y
`GET /planilla/dias-de-cuadrilla/personas?…&buscar` (ambas con `dias-de-cuadrilla.crear`), `horasDeJornada` en cada persona de la
pantalla, y que quien venía en el borrador vuelva en la lista. Las dos rutas nuevas quedan por revisar por `seguridad`: la búsqueda
pide dos letras, da como máximo diez personas de las que el usuario ve y no trae sueldos.

**Toques del caso de la meta** (30 personas, 6 labores, 2 faltan, 3 labores a destajo con «Total del grupo»). Contados sobre la
pantalla hecha, sin medir en un celular; no cuentan los desplazamientos ni los dígitos:

| Paso | Día propuesto | Primer día de la cuadrilla |
|---|---|---|
| Elegir cuadrilla (se recuerda) | 0 | 2 |
| Faltó (nombre y «Faltó», por persona) | 4 | 4 |
| Agregar 6 labores («Agregar labor» y la labor) | 0 | 12 |
| Poner la gente (5 labores de 5; la última, «Todos los que quedan») | 0 | 26 |
| Abrir las 3 labores a destajo | 3 | 0 (quedan abiertas al agregarlas) |
| Casilla del total, 3 veces | 3 | 3 |
| Guardar | 1 | 1 |
| **Total** | **11** | **48** |

Con unos 9 dígitos de los totales, son cerca de 20 y 60 toques: caben en los 3 minutos. Si en una labor se escribe lo de cada
persona en vez del total, se suman la primera casilla, un «Siguiente» por persona y sus dígitos (unos 45 más para 15 personas).
Lo mide PL-DIA-10.

Decisiones:

- **Sin ventana de confirmación**: la barra fija dice cuántos, qué día y qué falta, y el botón dice «Guardar martes 12». Solo se
  pregunta si alguien nuevo se parece a alguien ya registrado.
- **Todos presentes como se propuso**; se toca solo a quien es distinto. Un prestado no viene marcado ni viaja si no se toca.
- **La causa del medio día se pregunta una vez para todos**; en el nombre de cada quien se cambia. No deja guardar sin ella.
- **Una sola labor abierta a la vez.** Al abrirla, arriba quien no tiene labor; el orden no se mueve mientras se toca. La suma está
  siempre en el encabezado, abierta o cerrada.
- **La pantalla no parte el día**: manda la parte vacía y la calcula el servidor. Por eso dice «también en Limpia» y no «Medio día».
- **Cantidad en blanco se puede guardar** (queda pendiente); un número mal escrito o una hora vacía no.
- «Nadie trabajó» no borra las labores escritas (no viajan), por si fue un toque equivocado.
- **Borrador**: al cerrar una labor, a los 15 segundos del último cambio, al cambiar de aplicación y al salir. Si hay uno, se
  pregunta «Seguir» o «Empezar de nuevo» antes de escribir encima.
- Guardado sencillo: una petición con clave de envío; repetir el mismo contenido no duplica.
- Las labores se eligen con botones (primero las que tienen precio). La última cuadrilla se recuerda en el equipo.
- Nada depende de Cultivos: «¿Dónde?» es texto opcional.
- Correcciones de la revisión: **solo guarda el botón de la barra** (no hay formulario que Intro envíe); si no se puede guardar el
  borrador, antes de cambiar de día o salir se pregunta; el encabezado y la pantalla se bloquean mientras se guarda; el rechazo que
  no tiene casilla sale en la barra con el nombre o la labor; las horas van hasta 24; una labor con total y sin gente no deja
  guardar; la causa del medio día queda a la vista y marcada mientras haya alguien incompleto («Medio día · llovió»).

Pendientes:

- **PL-DIA-7b**: reintento con sus mensajes, tira de la semana, corregir (hoy un día anotado solo se avisa), atender pendientes,
  precios pendientes y menú del caporal («Jornadas de cuadrilla» y «Asistencia del día»).
- El aviso de **asueto o descanso al abrir**: la pantalla del servidor no lo trae todavía; hoy se dice al guardar.
- **Elegir las partes** («Todo el día», «Medio día», «Un rato» por labor, §6.2) y `partesPosibles`: **van en PL-DIA-7b**. Mientras
  tanto, la pantalla avisa junto a la persona cuando sus labores quizá no quepan en el día, y el rechazo del servidor dice su nombre.
- El **precio** en la tarjeta para quien tiene `planilla.precios-de-labor.ver`, los **últimos lugares usados** en «¿Dónde?» y las
  labores **recientes** primero: la pantalla del servidor no los trae.
- La fecha propuesta es hoy; «la última cuadrilla que anotó este usuario» se recuerda en el equipo, no en el servidor.
- Entrada en el menú de Cultivos, siembra y lote: PL-DIA-9. «Vino unas horas», «Hoy no le tocaba» y dos fincas: PL-DIA-19.
- **No se probó en un navegador**: faltan la revisión visual en celular y en modo oscuro, el teclado y el foco (PL-DIA-10).

### 19.14 PL-DIA-7b, hecho (2026-12-23)

Solo cliente; sin migraciones ni rutas nuevas (une el servidor de 6a y 6b con la pantalla de 7a).

Decisiones:

- **Corregir** se hace con la misma pantalla: un día ya anotado se abre con lo guardado. Sin permiso de editar, o con personas que no
  se ven, se muestra solo para leerlo. Quien ya está en una planilla sale con candado y su período; su labor no se quita ni cambia de
  lugar ni de total. «No estaba: quitarlo del día» saca a una persona sin anotarle falta.
- **El motivo** se pide cuando el servidor lo pide, en la barra de guardar; la pantalla no adivina cuándo.
- **Anular** abre una ventana con el resumen y el motivo; no se ofrece si alguien está en una planilla.
- **Envío:** sin señal o con el servidor caído, «Todavía no se ha guardado» y «Reintentar», con la misma clave. Con el día ya anotado,
  cambiado o la clave repetida, «Abrir y comparar» muestra lo guardado sin borrar lo escrito. Con la sesión vencida se dice la hora
  del último borrador y no se pregunta nada más.
- **Borrador al corregir:** lleva la versión del día; si el día cambió, el borrador viejo no se ofrece. «Seguir» arma lo escrito
  sobre el día guardado: conserva las labores hoy inactivas y lo de quien ya está en una planilla.
- **Mala señal:** el envío del día se corta a los 25 s («Todavía no se ha guardado», reintento con la misma clave); el borrador y la
  pregunta por parecidos, a los 8 s, para no detener el guardado.
- **Abrir desde los pendientes:** se usa la finca donde se anotó el día; con la cuadrilla cerrada, se lee y se pide reabrirla.
- **Tira de la semana:** lleno, a medias (algo por completar o atender) o vacío, con forma y texto además del color. Un toque abre el día.
- **Partes del día:** «Todo el día», «Medio día» y «Un rato» aparecen solo cuando la persona está en dos o más labores que ocupan el día,
  y solo las que el servidor aceptaría (`partes-del-dia.ts`, la misma cuenta que `partirElDia`). Sin elegir, reparte el servidor.
  «Un rato» solo en las de tarea: en las de día depende de los precios, que la pantalla no conoce. Al cambiar de labores se olvida lo
  elegido, y también al cambiar sus horas.
- **Corregir lo repartido:** el servidor no dice qué partes se eligieron a mano; se toman por elegidas las menos posibles con las que
  su reparto da lo guardado. Las cantidades de un «Total del grupo» se conservan para pasar a «Cada uno lo suyo» y se vacían si cambia
  el total o la gente.
- **Persona nueva:** la barra dice qué falta («Carlos: faltan el apellido y el sexo») antes de enviar, y la ficha lleva el nombre escrito.
- **Personas y renglones viajan siempre por nombre**, para que el reparto de un total no cambie entre guardados.
- **Pendientes** en la ficha de la planilla (ordinaria, no anulada): los de su período, con «Abrir el día» (`/planilla/dia?dia=`), «Ver su
  ficha», «Atender», «No se le dio trabajo» y «Poner precio». Lo que advierte el servidor al atender (`pago_bajo_lo_de_ley`,
  `pago_sin_comprobar`, `pago_de_otra_fecha`) queda a la vista hasta cerrar la ventana.
- **Precios pendientes** también arriba de «Labores y precios»; la vigencia se propone desde lo más viejo pendiente.
- **Menú:** «Jornadas de cuadrilla» pasa a «Contratistas y gente sin nombre»; «Asistencia del día» sale del menú y se abre desde las
  novedades de la planilla. Rutas y permisos no cambian.
- El caso de la meta (30 personas, 6 labores) no suma toques a los de §19.13: nada de esto aparece en el camino corriente.

Pendientes:

- **No se probó en un navegador:** celular, modo oscuro, teclado y foco quedan para PL-DIA-10, igual que el tiempo real de captura.
- Los pendientes de una planilla se filtran por fecha, no por grupo de pago: el servidor no lo manda.
- La línea «Medios días que paga la empresa» (§6.4): el servidor todavía no la da.
- El aviso de asueto o descanso al abrir, el precio en la tarjeta, los últimos lugares usados y las labores recientes primero (§11.2):
  la pantalla del servidor no los trae.
- «Asistencia del día» solo se alcanza desde las novedades de una planilla; si la oficina la necesita sin planilla, falta otra entrada.
- La entrada en el menú de Cultivos, siembra y lote: PL-DIA-9.

---

### 19.15 PL-DIA-9, hecho (2026-12-23)

Pantallas, sin migraciones ni permisos nuevos. Del servidor, cuatro cosas que faltaban: `enSiembra` no sale en labores de
administración o ventas; la propuesta de cierre suma el aviso `falta_la_mano_de_obra`; la rentabilidad dice «No incluye la mano de
obra anotada en El día de la cuadrilla» (con Planilla activa y labores del día en una siembra sin cerrar antes del período); y la
sesión lleva `cultivos.jornales.de_planilla_desde`.

Decisiones:

- **Una sola siembra no cuesta ningún toque:** viene elegida, «Toda la siembra». Con varias, la labor nueva dice «Falta decir dónde»
  y no se guarda hasta elegir la siembra o «Trabajo general» (un toque). No se adivina por la labor anterior.
- El **lote** se ofrece solo si la siembra tiene más de uno. La propuesta repite la siembra y el lote de la última vez.
  Si la tarjeta propuesta no los trae y la labor hoy se anota en siembras (con siembras abiertas), dice «Falta decir dónde»
  aunque haya una sola, salvo que aquel día se haya **escogido** «Trabajo general» entre las siembras: el envío lo dice
  (`general: true`), se guarda, se reenvía al corregir y va en el borrador. Sin esa marca no se distingue el trabajo general de lo
  anotado antes de poder elegir siembra. La tarjeta cerrada dice «Trabajo general» cuando así se eligió.
- La siembra y el lote son **fichas** (radios de verdad, con teclado), por nombre; dos con el mismo nombre llevan su código.
- `lugar` se reenvía siempre al corregir, aunque la siembra esté cerrada o Cultivos apagado. En el borrador, `lugar` con `cicloId`
  nulo y sin `lugares` dice que todavía falta elegir.
- Una labor con siembra guardada que ya no se anota en siembras (cambió su destino) ofrece «Dejar como trabajo general».
- **«Traer las labores de Cultivos»** pide confirmación y dice cuántas creó y enlazó.
- En Cultivos: entrada «El día de la cuadrilla» (con Planilla activa); las labores del día no ofrecen anular y dicen dónde se
  corrigen; desde `origen_desde`, «Registrar labor» no pide jornales ni tarifa.
- **Tres cifras** en la pestaña Costos de la siembra, con el desglose plegado y lo que falta para confiar en ellas.
- **Paso a producción:** la ventana avisa las labores pendientes a quien ve costos (usa la consulta de costos del ciclo de
  formación); a los demás se lo dice el rechazo del servidor.

Pendientes:

- **No se probó en un navegador:** celular, modo oscuro, teclado, foco y el tiempo de captura quedan para PL-DIA-10.
- La ventana de anular el día no dice que también se anulan las labores en Cultivos.
- El resumen de solo lectura de un día y el resultado de «Guardado» no muestran el número de la labor que nació en Cultivos.
- Varios lugares por labor y zonas (cable, válvula): CC-7, CC-8 y CC-8b.


---

## 21. Qué se hizo con cada hallazgo

Numerados como en cada dictamen. Los que son solo del documento de centros no figuran: agrónomo 14, 15, 16, 19 y 20; abogado 19; contador 8 y 13; seguridad 4 y 14.

| De | Hallazgo | Dónde quedó |
|---|---|---|
| Agrónomo | 1 asueto y descanso · 2 causa por persona · 3 horas de más · 4 total del grupo | §6.7 · §6.4 · §6.3 · §6.8 |
| | 5 cada uno en lo suyo · 6 pantes sin marcar · 7 cantidad en blanco · 8 a quién se propone | §6.9 y §6.8 · §8.3 · §1.2 y §6.8 · §8.3 y §9.4, **en parte** |
| | 9 palabras del caporal · 10 dos fincas · 11 extra con tareas · 12 vino unas horas | §6.2 · §6.1 y §7.1 · §6.3 · §7.2, §5.3 y §12.2 |
| | 13 aplicaciones al corregir · 17 menú · 18 «siembra» · 21 primera cuadrilla | §10.1 · §11.1 · §11.2, **en parte** · §6.1 |
| Abogado | 1 asueto · 2 jornal bajo el mínimo · 3 piso de la extra · 4 sueldo · 5 causa obligatoria | §6.7 · §4.4, **en parte** · §4.5 · §6.5 · §6.4 y §7.2 |
| | 6 lluvia · 7 días que cuentan · 8 «No se le dio trabajo» · 9 horas por revisar · 10 horario normal | §6.4 · §4.2 · §6.5, **de otra forma** · §6.3 · §6.4 |
| | 11 aviso del jornal · 12 recibo · 13 mayoría de edad · 14 asueto al mínimo de su fecha | §4.4 · §12.1 · §9.1 · §4.6 |
| | 15 finiquito · 16 caso 15 · 17 rebajas · 18 identificadores | §2 · §17 · §5.3 · §19 |
| Contador | 1 piso de la extra · 2 estimado con cargas · 3 «De Planilla» bloqueada · 4 pendiente por renglón | §4.5 · §10.4 · §10.3 · §10.4 y §13 |
| | 5 siembra es producción · 6 transitoria en cero · 7 fin de año · 9 reparto · 10 causa por horas | §13 · §13 · §13 · §13 · §6.4 |
| | 11 caso 15 · 12 IGSS mínimo · 14 finiquito · 15 textos y destino | §17 · §19 · §2 y §17 · §5.1 y §9.2 |
| Seguridad | 1 quien pone precio · 2 permisos · 3 estimado en la labor · 5 localidad en la función | §8.5 · §12.3 · §10.4 · §7.8 |
| | 6 Excel · 7 alta · 8 personas inventadas · 9 personas que no ve · 10 «ya se usó» | §5.4 · §9.1 · §7.1 y §8.5 · §8.2 · §5.2, §5.3 y §7.8 |
| | 11 precio oculto · 12 borrador · 13 clave con contenido · 15 datos en Cultivos | §4.1 y §4.4 · §7.6 · §8.1 · §10.2 |
| | 16 mensajes · 17 sesión vencida | §9.2 · §11.3 y PL-DIA-22 |

**Lo que no se aplicó tal cual, y por qué**

| Hallazgo | Qué se hizo |
|---|---|
| Agrónomo 8: «Enfermo o en el IGSS» | **No se aplica.** Es un dato de salud; el representante lo dejó fuera hasta que lo vea `seguridad` |
| Agrónomo 8: «código o apodo» | Solo el código: hoy no existe un campo de apodo |
| Agrónomo 18: cambiar «ciclo» por «siembra» en todo Cultivos | Va en CU-TXT, de una sola vez. Aquí se muestra el nombre |
| Abogado 2: complementos en toda fecha | El dueño lo aceptó el 2026-12-23: el predeterminado es `todos` |
| Abogado 8: calcular desde la asistencia aunque no haya novedad | Se crea una novedad `dias` con el mínimo como precio. Da lo mismo (Q126.36, un día), y evita que el motor lea otra tabla y que una planilla tome a alguien sin nada que tomar |
| Abogado 1: llevar el asueto a PL-DIA-1 | Paso propio, PL-ASU. En la demo queda pendiente, como él admite y el representante decidió |
| Agrónomo 5: «las tablas no cambian» | Necesita una marca y compartir `orden`; sin eso, al volver a abrir se verían veinte tarjetas |
| Contador 12: cuota mínima del IGSS | Tiene paso, no diseño: es de la declaración, no del día. Antes se coteja el acuerdo |

**Encontrado al corregir, fuera de los dictámenes**

- El caso 3 usaba el 31 de diciembre, que es medio asueto. Cambió de fecha.
- `trabajadores_de_labor` no admite actualizar ni borrar: conservar la labor al corregir exige una columna y dos funciones (§10.2).
- Lo que cortó la empresa se paga aunque los complementos estén apagados; el texto anterior lo perdía (caso 26).

**Última lectura (estudio 12), todo aplicado**

| Punto | Dónde quedó |
|---|---|
| A1 tiempo perdido negativo | §4.4, §13, caso 35. Se precisa qué es «ya pagado» con el complemento apagado |
| A2 «De Planilla» en la demo y rechazo del servidor | §2 (13), §9.2, §10.1, §10.3, §15.2, PL-DIA-8a. Se agregan qué pasa sin `origen_desde` y al llegar PL-11c |
| A3 estimado igual en los dos | §10.4 |
| A4 «Se pagó aparte» con su pago | §6.3, §6.7, §7.5, §7.8, §8.3, §9.2, §10.4. **Con un ajuste:** un `check` no mira otra tabla, así que él exige la novedad y el disparador revisa que sea de monto, vigente y de esa persona, también al anularla |
| B1 a B5 | §7.4 y §10.4 · §10.2 · §19 · §13 · §13. **En B2 se agrega** que la regla de medios de `trabajadores_de_labor` también se relaja; sin eso, 0.63 no se podría guardar |
| B6 y lista de pasos | Documento de centros · §19.1 |

---

## 22. Dictámenes (2026-12-23)

Copiados como se recibieron; hablan de la **primera** versión, así que sus números de sección y de paso son los de ella.

### Dictamen de `agronomo-guatemala`: correcto con ajustes

La base calza con el trabajo de campo: primero la labor y luego la gente, precios puestos antes por la oficina, cables aparte de los pantes y sin sumar tierra, y corregir sin anular a mano. **La finca de tabaco, milpa y papaya cumple la meta de 3 minutos. La bananera no**, mientras cada trabajador con sus propios pantes pida una tarjeta. Solo leí código y diseños; los tiempos son cálculos a 2 s por toque y 5 s por cantidad, no mediciones.

| Recorrido con 30 personas | Toques | Tiempo calculado |
|---|---|---|
| Finca sin divisiones, igual que ayer, 2 faltas | 5 | Menos de 1 min |
| Finca sin divisiones, 6 labores desde cero, 8 cantidades | 54 | Unos 2 min 30 s |
| Bananera, 6 labores, 20 personas en pantes propios, como está | Unos 170 | Casi 8 min |
| La misma, con «Cada uno en lo suyo» y «Total del grupo» | Unos 95 | Unos 4 min |

**Se corrige antes de programar la pantalla**
1. Trabajo en descanso o asueto: hoy se pagaría a precio normal. En la demo se avisa y queda pendiente; pagarlo con recargo es obligatorio antes del primer cliente (PE-4, decidido y sin programar).
2. La causa del medio día va por persona, y la lluvia se separa de la falta de material.
3. Lugar claro para las horas extra: se escriben las horas de más, no el total del día.
4. «Total del grupo» a destajo, repartido por el sistema, con la suma a la vista.
5. «Cada uno en lo suyo»: pantes por persona en una sola tarjeta, y la cantidad por área sale del pante.
6. Pantes y cables no vienen marcados: se muestra lo de ayer y un botón «Los mismos». Corrige E4 §5.7.

**Antes del primer cliente:** cantidad pendiente (conviene en la demo si alcanza), «Hoy no le tocaba», dos fincas en un día, horas extra de quien va por tarea, aplicaciones de insumos al corregir, y aviso de tierra sin dividir.

**Para recortar la demo:** salen primero el Excel de labores y de zonas y el conteo de racimos. «Vuelta de labores» se queda: cuesta poco y es lo que más convence a un bananero. No conviene quitar el enlace con Cultivos si se enseña a una finca.

**Respuestas a lo que me preguntan los diseños**

| Pregunta | Respuesta |
|---|---|
| Día §18, 6: ¿se entienden los medios y ½, ¼, ¼? | Los medios, sí. Los cuartos, poco: mostrar «Todo el día», «Medio día» y «Un rato». Decir «horas extra» |
| Centros 1: ¿lo no dividido sigue contando? | Sí, con aviso si sobra tierra: pueden ser caminos o drenes |
| Centros 2: ¿cruce que suma menos de 100 %? | Sí, con «sin ubicar» |
| Centros 3: ¿partes iguales entre cables sin medida? | Sí, con su leyenda y sin usarlo para comparar cables |
| Centros 4: ¿siembra por finca, sección o fecha? | Lo usual es por sección o por fecha de siembra, así que un cable cruza dos siembras. En la demo, una por finca; CC-12 es obligatorio antes del primer bananero |
| Centros 5: ¿vueltas sugeridas? | Deshije, 42 días (pacto BGI, art. 50). Lo demás es práctica: deshoje y embolse, 7; fertilización, 30; malezas, 45. Se sugieren y no se dan por fijas |

**Norma:** CT art. 128, trabajo en descanso o asueto, leído en resumen en jurista.com.gt; falta cotejarlo con el texto oficial. **Buena práctica con fuente:** pacto de Frutera del Motagua 2011-2014, arts. 32 y 37 (deshije por acre, embolse por racimo, cajas del día divididas entre la cuadrilla de cuatro), en [wageindicator.org](https://wageindicator.org/es-gt/trabajo-en-guatemala/convenios-colectivos/pacto-colectivo-de-condiciones-de-trabajo-celebrado-entre-la-empresa-frutera-del-motagua-sociedad-anonima-y-el-sindicato-de-trabajadores-bananeros-de-izabal-sitrabi-2011-2014/). **Práctica u opinión mía, sin fuente:** pantes propios por trabajador, gente no llamada, dos fincas en un día y vueltas distintas del deshije.

### Dictamen de `abogado-laboral-guatemala`: correcto con ajustes

**Dictamen laboral del abogado (2026-12-23): correcto con ajustes.** Pagar por hora, por día o a destajo con precio puesto antes es lícito. También están bien separar el día, el pago y el costo, medir el mínimo por fecha, incluir los complementos en el séptimo y no crear ausencias desde el celular. Recalculé a mano los ejemplos de pago 1 a 16: cuadran todos menos el 15, al que le faltan Q3.33 de séptimo.

**Cinco puntos pagan de menos y deben corregirse antes de programar PL-DIA-1, PL-DIA-2 y PL-DIA-5:**

| # | Falta | Regla correcta | Fuente |
|---|---|---|---|
| 1 | Trabajo en asueto o día de descanso | El día ya pagado más las horas a 1.5. Con jornal de Q130 y 8 horas faltan Q65.00. Ya estaba aprobado (PE-4) y no está en el código | [CT art. 128](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-128) y [129](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-129) |
| 2 | Complementos en días pagados por día | Cubren también el jornal bajo el mínimo y la labor por día con precio menor que el jornal pactado | CT arts. 20, 91, 103 y [115](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-115) |
| 3 | Piso de la hora extra | 1.5 × la mayor entre la hora de la labor, la del jornal pactado y la mínima. En 2027, 10 horas a Q12 son Q173.75, no Q162.36 | [CT art. 121](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-121) |
| 4 | Horas de más de quien tiene sueldo | Se pagan como extra; hoy quedarían anotadas sin pagarse | CT art. 121 |
| 5 | Causa del día incompleto | Se exige siempre que falte parte del día, también por horas, y se puede cambiar por persona | [CT art. 61 g](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-61) |

**Respuestas a §18.**
- **Pregunta 1:** si falta material por causa de la empresa, o ella corta el día, se paga completo (ley). Con lluvia, también completo por omisión y con causa aparte. La lluvia puede ser fuerza mayor ([art. 71](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-71)), pero hay que comprobarla ante la Inspección en tres días ([art. 73](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-73)). Esto último es lectura mía, con certeza media.
- **Pregunta 2:** sí, el complemento cubre también los días solo con jornal.
- **C7:** medio día a destajo cuenta medio si se acordó o la persona se retiró, y entero si lo cortó la empresa.

**Para la demo:** los puntos 2 a 5 completos. El 1 puede quedar como pendiente de la oficina, sin pagarlo como día común. Las horas que hoy se rechazan se guardan «por revisar».

**Antes del primer cliente:** trabajo en asueto y descanso completo, hora extra a destajo (PL-DIA-13), asueto nunca bajo el mínimo de su fecha (PL-DIA-14), recibo con fecha para toda novedad ([art. 27](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-27)), sábado de la semana de 44 horas y cuota mínima del IGSS, tras el dictamen del contador.

**Centros de costo:** sin objeción laboral. Conviene escribir que los racimos rechazados no bajan el pago.

**Límites:** el Código se consultó en una compilación en línea y las cifras de 2027 en [una reseña](https://vescco.tax/blog/salario-minimo-2027-en-guatemala-tabla-oficial-acuerdo-244-2026/), no en el Diario de Centro América. Hay que cotejarlas antes del 1 de enero. No se corrieron pruebas: lo dicho del sistema sale de leer el código.

### Dictamen de `contador-guatemala`: correcto con ajustes

**Dictamen de `contador-guatemala` (2026-12-23): correcto con ajustes, en los dos diseños.** Solo leí documentos y código; no corrí pruebas. La base es buena: el costo se guarda una vez y se mira por pante o por cable, Contabilidad no lleva pantes, el precio se copia al guardar y el complemento entra antes del séptimo.

**Cifras recalculadas**

| Tema | Resultado |
|---|---|
| Reparto al centavo por pante, cable y finca (centros §16, casos 8 a 12, 14 y 15) | Correcto: Q33.33 + Q35.72 + Q30.95 = Q100.00; las dos vistas suman lo mismo |
| Superficie útil (centros §4.1, seis casos) | Correcto. Con Q100,000 de bolsa, hoy Q50,000 van a gasto por error; después, Q0 |
| Renta sobre divisiones (centros §16, caso 6) | Correcto: 600 qq y renta de 60 qq |
| Complementos, séptimo y pagos (día §17, casos 1, 2, 4 a 12) | Correctos |
| Complementaria (día §17, caso 15) | Falta el séptimo: son Q23.33, no Q20.00 |
| Mínimos agrícolas 2027 | Confirmados en la agencia oficial de noticias: Q126.36, y Q132.12 en el departamento de Guatemala. Falta cotejar el texto del Acuerdo 244-2026 |

**Cinco ajustes de gravedad alta**

1. **La hora extra necesita piso.** La hora base es la mayor entre el precio de la labor, el mínimo por hora de esa fecha y el jornal pactado por hora (CT art. 121). A Q12.00 la hora en 2027, dos horas extra son Q47.39 y no Q36.00. Va en PL-DIA-2, antes de la demo.
2. **El estimado no se mezcla con el costo registrado.** Los dos diseños se contradicen. El pago directo es solo el 57 % del costo de un jornal al mínimo (Q758.16 de Q1,325.14 por semana, con cuotas y prestaciones). Se muestra aparte o ya con sus cargas. Se decide antes de la demo.
3. **«De Planilla» queda bloqueada en empresas reales hasta PL-11b y PL-11c.** Sin eso, la siembra queda sin mano de obra, la cosecha entra barata a bodega y la ganancia sale inflada. El rechazo del cierre se adelanta a PL-DIA-8.
4. **Lo pendiente se mide por renglón, no por labor.** Una labor puede pagarse en dos planillas; con la primera ya parecería completa y dejaría cerrar la siembra. Antes del primer cliente.
5. **Toda tarjeta de siembra es producción de Cultivos,** sin importar el destino de la persona. Si no, el costo va a gasto y también a la siembra. Antes del primer cliente.

**También antes del primer cliente:** camino contable del trabajo común del campo, de las liberaciones de provisión y de la formación, para que la transitoria quede en cero; reparto del sueldo y del tiempo perdido por la empresa; corte o estimación al 31 de diciembre (LAT art. 23 e); y un paso propio para la cuota mínima del IGSS. Sobre esta última, la Corte de Constitucionalidad declaró sin lugar la acción contra el Acuerdo 1520 (expediente 6688-2022, según la ficha de vLex; no leí sus razonamientos).

**Respuestas a lo que se me preguntó:** el peso fijo se acepta para las labores; el costo por caja puede salir en la demo como «provisional» solo con siembras en producción y mano de obra con cargas; medio día a destajo cuenta medio, sin tocar lo anterior.

**Qué es ley, práctica y opinión.** Ley: piso de la hora extra (CT art. 121), sexta parte de la semana para quien va por obra (CT art. 126) y período del gasto (LAT art. 23 e), leídos en compilaciones y no en el Diario de Centro América. Práctica: saldo cero de la transitoria, separar lo estimado y no cerrar con costo pendiente. Opinión: el reparto por lo que ganó cada labor y separar el tiempo perdido.

**Fuentes:** [CT art. 121](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-121) · [CT art. 126](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-126) · [LAT art. 23](https://www.jurista.com.gt/laws/ley-actualizacion-tributaria/articulo-23) · [Salario mínimo 2027, AGN](https://agn.gt/asi-quedan-los-montos-del-salario-minimo-para-2027-en-guatemala) · [Expediente 6688-2022, vLex](https://gt.vlex.com/vid/sentencia-corte-constitucionalidad-expediente-1044975252)

### Dictamen de `seguridad`: correcto con ajustes

**Dictamen de `seguridad` (2026-12-23): correcto con ajustes.** Se revisó leyendo el diseño y el código, sin correr pruebas. No se encontró acceso a datos de otra empresa: las tablas nuevas llevan RLS por empresa y, donde toca, por localidad y grupo, con llaves compuestas; el precio nunca viaja desde el celular, y la clave de envío queda atada al usuario.

**Se corrige antes de programar el paso que lo toca:** (1) quien pone o completa un precio queda como interviniente y no aprueba esa planilla; (2) los permisos del día salen de `jornadas-de-cuadrilla.repartir` y `.anular`, no de `.crear`, que solo contaba gente; (3) el costo estimado no se muestra en la labor sin `planilla.montos.ver`.

**Respuestas a las preguntas.** *Día, §18, 4:* sí, basta `planilla.dias-de-cuadrilla.crear` para registrar la labor en Cultivos. La RLS limita la siembra, el mediador no revisa permisos por decisión acordada y la descripción del permiso debe decirlo. El estimado se acepta en la siembra con `cultivos.costos.ver`; en la labor, no. *Centros, §18, seguridad 1:* el permiso solo no basta; sin `planilla.montos.ver`, la mano de obra de menos de 3 personas se junta con otra. *Centros, §18, seguridad 2:* se acepta que la función responda completo por ser agregado, si ella misma comprueba que el usuario ve la localidad.

**También se ajusta:** Excel de precios con el permiso de precios; alta desde el celular con todos sus datos y la mayoría de edad sin marcar; borrador sin DPI y con borrado diario; clave de envío que compara el contenido; revisión de «ya se usó» sobre toda la empresa; `precio` oculto sin permiso de montos; personas que quien corrige no ve; clave del conteo de racimos; y trabajadores de Planilla fuera del reporte «Jornales sin IGSS».

**Para la demo:** los puntos 1 a 3, el alta completa, el precio oculto, la clave con contenido, la comprobación de localidad y la clave del conteo. **Antes del primer cliente:** el mínimo de 3 personas, las señales contra personas inventadas en la ficha de aprobación, el borrado diario de borradores y lo demás de gravedad media. **Después:** entrar de nuevo sin salir de la pantalla.

**Fuentes:** [OWASP API1:2023, acceso a objetos](https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/); [OWASP API3:2023, acceso a propiedades](https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/); [PostgreSQL, `CREATE FUNCTION`: funciones `security definer`](https://www.postgresql.org/docs/current/sql-createfunction.html); [BLS, supresión de celdas pequeñas en datos de salarios](https://www.bls.gov/osmr/research-papers/2004/pdf/st040100.pdf). Se consultaron por los resultados del buscador, sin abrir los documentos completos; el mínimo de 3 es una recomendación de esta revisión, no una exigencia legal.

---

## 23. Respuesta del representante del usuario (2026-12-23): «El día de la cuadrilla» y centros de costo

El dueño puede revisarla y cambiarla. Sale de sus respuestas del 2026-12-23 (estudio 1), de los dos diseños y de los dictámenes de `agronomo-guatemala`, `abogado-laboral-guatemala`, `contador-guatemala` y `seguridad`. Solo se leyó código y documentos; no se corrieron pruebas. Los hallazgos de gravedad alta de los cuatro dictámenes se adoptan como están.

«Demo» quiere decir antes de la demo; «cliente», obligatorio antes del primer cliente al que le toque.

### 1. Preguntas de producto: decididas

| # | Pregunta | Decisión y motivo | ¿Configurable? | Cuándo |
|---|---|---|---|---|
| 1 | ¿Cuadrilla obligatoria? | **Sí.** El primer paso propone nombre, finca, grupo y puesto cuando solo hay uno. No exige encargado, porque el dueño que anota no es trabajador. Una sola regla y poca captura | La cuadrilla es fija: da la finca, el grupo de pago y quién anota. `planilla.cuadrillas.encargado_obligatorio` pasa a `false`, con el aviso «Falta decir quién la dirige» | Demo |
| 2 | ¿«Total del grupo»? | **Entra.** Sirve a todo rubro, y sin él se paga mal: 180 cajas a cada uno, en vez de 180 entre todos. Siempre se ve la suma | La forma de la labor propone «Cada uno lo suyo» (predeterminado) o «Total del grupo», y el caporal lo cambia con un toque. El reparto usa `planilla.cuadrillas.reparto_de_unidades` (partes iguales) | Demo |
| 3 | ¿«Cada uno en lo suyo»? | **Entra, junto con pantes y cables.** Sin él, el caporal de una bananera tarda casi 8 minutos y la meta es de 3 a 5 | Es una opción de la tarjeta. No se ve si la finca no tiene divisiones | Demo, bloque 2 |
| 4 | ¿Qué sale para hacerles espacio? | **Los Excel de labores y precios y de zonas, y el conteo de racimos (CC-9).** Todo vuelve antes del cliente: el dueño pidió que cada empresa elija entre racimos por cable o solo el total | Conteo: «¿Cuentan los racimos por cable?», por empresa, apagado | Cliente |
| 5 | Lluvia: ¿día completo o decide cada empresa? | **Día completo, con causa propia.** Es lo que recomienda el abogado y lo conservador. Como hay fincas que pagan solo lo trabajado, después se admiten las dos prácticas | `planilla.dias.pago_por_lluvia` = `dia_completo` (predeterminado) o `lo_trabajado`; cuenta y empresa, auditada, con motivo y con el aviso que dicte el abogado. Fijo: falta de material u orden de la empresa paga el día completo | Demo sin interruptor. Interruptor: cliente |
| 6 | ¿Asueto y domingo completos en la demo? | **No.** Se guarda como «Trabajo en asueto o descanso: lo revisa la oficina» y nunca se paga como día común. Impide aprobar hasta que la oficina lo atienda, con motivo. El guion evita domingos y el 1 de enero | Fijo: el recargo es de ley, y PE-4 ya lo aprobó | Pendiente: demo. Cálculo completo, en paso propio: cliente |
| 7 | ¿Mano de obra estimada con cargas o solo el pago directo? | **Con cargas**, marcada «por confirmar». Se muestran tres cifras: costo registrado, mano de obra estimada y total con lo estimado. Solo así sale el costo por caja | Se reutilizan `cultivos.jornales.factor_de_prestaciones` y `…factor_de_cuotas_patronales`, para no pedirlos dos veces. Si están en 0, la pantalla dice que faltan las cargas y no da costo por caja | Demo. Si no alcanza: pago directo en renglón aparte, sin sumarlo y sin costo por caja |
| 8 | 31 de diciembre con labores sin planilla aprobada | **Una de tres:** cortar la planilla al 31, registrar la estimación con su reversa, o constancia del contador con motivo. Entre meses, solo aviso. Sigue el patrón del cierre, que pide motivo y no bloquea | Fijo en diciembre, porque cambia el ISR del año. La constancia cubre lo poco importante | Cliente (PL-11c) |
| 9 | ¿«De Planilla» bloqueada en empresas reales? | **Sí, hasta unir PL-11b y PL-11c.** No se ve ni se elige; solo la activa el guion de la demo. Sin eso, la cosecha entra barata y la ganancia sale inflada | Fijo mientras falte. Después, por empresa y con fecha | Demo |
| 10 | Mano de obra de menos de 3 personas, sin permiso de montos | **Se junta en «Mano de obra de grupos pequeños».** El dueño y la oficina, con su permiso, ven todo | Fijo en 3: si se pudiera bajar, dejaría de proteger salarios | Cliente. En la demo, el estimado no sale en la labor |
| 11 | ¿Motivo al corregir un día? | **Solo si corrige otra persona o si la planilla ya está calculada.** El caporal que arregla su propio error no pierde tiempo; la auditoría guarda lo anterior | Esos dos casos son fijos. Después, la empresa podrá pedirlo siempre | Demo |
| 12 | Aviso de «demasiado costo repartido» | **Desde 40 %.** Solo avisa | Sí: empresa e instalación | Demo, bloque 2 |
| 13 | Costo sin cruce entre cable y pante | **«Sin ubicar».** No se inventa una precisión que nadie midió | Fijo. Quien quiera repartirlo registra el cruce, que tiene «Partes iguales» | Demo, bloque 2 |
| 14 | Zonas (cable, válvula, motor) | **Apagadas.** Quien no las usa no las ve | `parcelas.zonas.activas`, por empresa | Demo, bloque 2 |
| 15 | Labores de banano y plátano con botón | **Sí**, con «Corte de banano» aparte del «Corte» general. Botones iguales para tabaco, milpa y papaya, que son los cultivos de la finca de referencia | Cada botón crea solo lo que falta, editable y sin precio | Banano: demo. Los otros: demo si solo son listas; si no, los siembra el guion y quedan para cliente |
| 16 | ¿«Siembra» o «ciclo»? | **«Siembra», en todo Cultivos y de una sola vez, en CU-TXT.** Cumple lo decidido hoy: el agrónomo lo recomendó. Mientras tanto, las pantallas nuevas muestran el nombre («Papaya 2026»). El Excel acepta también los títulos viejos | Fijo: es un texto | Cliente (CU-TXT) |
| 17 | Barra «28 presentes, igual que el sábado 9» y conteo de días guardados sin tocar la asistencia | **Sí.** No agrega toques y ayuda contra personas inventadas. El agrónomo no respondió esta pregunta: la confirma al revisar pantallas en PL-DIA-10 | Fijo: solo informa | Barra y marca: demo. Datos en la ficha de aprobación: cliente |

**Labor pagada por día a menos que el jornal pactado** (hallazgo del abogado). Se completa hasta el jornal con `planilla.minimo.piso_del_jornal`, encendida. Es el contrato de cada persona y no depende de la respuesta del dueño del punto 1 de «Escalar». Va en la demo. Al apagarla deja aviso, motivo y contingencia, como el complemento al mínimo.

### 2. Preguntas de los especialistas: se adopta su respuesta

| Tema | Queda | Quién lo dijo | Cuándo |
|---|---|---|---|
| Medio día a destajo | Cuenta medio para bonificación y promedio, solo en lo que nace del día. Si lo cortó la empresa, cuenta entero, también para la bonificación | Contador y abogado | Demo |
| Causa del día incompleto | Tres causas, por persona: «Se fue o así se acordó», «Llovió» y «Faltó material o lo mandó la empresa». Se pregunta también cuando faltan horas | Agrónomo, abogado y contador | Demo |
| Hora extra | Nunca bajo 1.5 veces la mayor de tres: hora de la labor, hora del jornal pactado y hora mínima | Abogado y contador | Demo |
| Palabras del caporal | «Todo el día», «Medio día», «Un rato» y «horas extra». No se muestran cuartos | Agrónomo | Demo |
| Horas que hoy se rechazan | Se guardan «por revisar» y no dejan aprobar | Abogado y agrónomo | Demo |
| Terreno dividido en parte | Lo que falta sigue contando, con aviso de cuánto falta por dividir | Agrónomo | Cuenta: demo. Aviso: cliente |
| Cruce que suma menos de 100 % | Se admite, con el resto «sin ubicar» | Agrónomo | Cliente (CC-11) |
| Cables sin racimos ni superficie | Partes iguales, con su leyenda; no sirve para comparar cables | Agrónomo | Demo, bloque 2 |
| Siembra por finca, sección o fecha | Una por finca en la demo. CC-12, antes del primer bananero | Agrónomo | Demo / cliente |
| Días entre vueltas | Deshije 42, con fuente. Deshoje y embolse 7, fertilización 30 y malezas 45: son práctica, y el botón los propone editables | Agrónomo | Demo, bloque 2 |
| Peso fijo y reparto al leer | Se acepta para las labores. «Toda la siembra» y «Desde los cables» usan el área de hoy, y el reporte lo dice | Contador | Demo, bloque 2 |
| Costo por caja «provisional» | Solo con siembras en producción de ese cultivo y mano de obra con cargas | Contador | Demo, bloque 2 |
| Permiso de anotar el día | Basta para registrar la labor en Cultivos, y su descripción lo dice | Seguridad | Demo |
| Estimado de una labor | Exige `cultivos.costos.ver` y `planilla.montos.ver` | Seguridad | Se quita de la demo |
| Costo estimado completo por finca | Se acepta, si la función comprueba que el usuario ve esa finca | Seguridad | Demo |
| Quien pone un precio | No aprueba la planilla que lo usa, salvo `planilla.aprobacion.misma_persona` | Seguridad | Demo |
| Cotejo del Acuerdo 244-2026 | Lo hace `contador-guatemala` con el texto oficial, antes del 1 de enero. PL-MIN27 se carga ya, con la fuente marcada «por cotejar» | Asignado aquí | Demo |

**Sigue abierta** la pregunta del abogado al agrónomo sobre el sábado: nadie la contestó. La respuesta «Es el horario normal de ese día» va antes del primer cliente al que le toque, y el guion no usa sábados de medio día.

### 3. Choques entre especialistas

1. **Cuál es el día de descanso.** El agrónomo dice el séptimo día trabajado en la semana; el abogado, el último día de la semana de trabajo de la persona. Lo define el abogado al diseñar el paso del recargo. En la demo se avisa en cualquiera de los dos casos.
2. **«Cada uno en lo suyo» contra el mínimo de 3 personas.** Si cada quien tiene su pante, casi todos los pantes tendrán una sola persona, y quien no ve montos encontrará casi todo junto en «grupos pequeños». Manda `seguridad`. Quien no ve montos conserva «Vuelta de labores», que no lleva dinero. `seguridad` confirma este caso antes de CC-10.
3. **«Enfermo o en el IGSS» en la pantalla del caporal.** Lo pide el agrónomo, pero es un dato de salud y `seguridad` no lo vio. No entra en la demo: el caporal marca «Faltó» o «Pidió permiso», y la oficina clasifica. «Hoy no le tocaba» sí se aprueba, antes del cliente.
4. **Los dos diseños se contradicen** sobre sumar el estimado. Rige el punto 7 de la primera tabla, y se escribe igual en ambos.

### 4. Lo mínimo para la demo

**Bloque 1: finca, comercio y oficina**
- PL-MIN27.
- PL-DIA-1 a PL-DIA-7, sin Excel y con las correcciones marcadas «demo».
- PL-DIA-8 y PL-DIA-9, con la siembra completa o un solo lote.
- PL-DIA-10.
- CC-1, CC-2, PA-DIV y CC-3.

**Bloque 2: bananera**
- CC-4 a CC-8b, sin Excel.
- «Cada uno en lo suyo».
- CC-10a y CC-10b.

**Si hay que recortar, en este orden:**
1. PL-DIA-11: se muestra el recibo de hoy.
2. El costo por caja.
3. El bloque 2 completo, solo si el dueño lo acepta (punto 3 de «Escalar»).

No se recortan el motor de pago, los complementos, el piso de la hora extra ni las causas por persona: sin ellos, la propia demo paga mal.

**Antes del primer cliente**
- *Todo cliente con Planilla:*
  - asueto y descanso con recargo;
  - PL-DIA-11 a PL-DIA-14;
  - cuota mínima del IGSS (PL-IGSS-MIN);
  - Excel de labores y precios;
  - interruptor de la lluvia;
  - cantidad pendiente, que entra en la demo si alcanza;
  - dos fincas en un día.
- *Con Cultivos y Planilla:* PL-JC y PL-11a a PL-11c. Sin PL-11 habría que anotar la labor dos veces, y el dueño pidió anotarla una sola.
- *Con cables y pantes:* CC-9, CC-11 a CC-14 y Excel de zonas.
- *Con Cultivos:* CC-18 y CU-TXT.

**Después:** excepciones de precio por siembra, lote y persona; mover costo entre siembras; CC-15 a CC-17; exigir motivo en toda corrección.

### Escalar al dueño

**1. ¿El complemento al salario mínimo cubre también a quien cobra solo por jornal, si su jornal está bajo el mínimo?**
- *Por qué le toca:* es dinero y cambia lo que queda de P-12. Usted decidió pagar la diferencia en destajo y horas; para el jornal sigue vigente «avisar y pedir motivo». El abogado dice que la ley no distingue. Desde el 1 de enero, un jornal de Q119.21 queda Q7.15 por día debajo del mínimo agrícola del resto del país.
- *Recomiendo:* **sí, encendido**, y que cada empresa pueda apagarlo con motivo, igual que lo ya decidido.
- *Mientras responde, no se frena nada:* el motor se programa para los tres casos. `planilla.minimo.complemento` pasa a tener tres valores: `todos`, `destajo_y_horas` y `apagado`. **(El dueño respondió que sí el 2026-12-23: el predeterminado es `todos`.)** Antes de su respuesta: queda en `destajo_y_horas`, y el jornal bajo el mínimo conserva su aviso, su motivo y su contingencia. Si dice que sí, solo cambia el predeterminado. La demo usa jornales de Q126.36 o más, o de Q132.12 o más si la finca está en el departamento de Guatemala.

**2. ¿Puede conseguir la hoja real de un día de una bananera (la del caporal y la de la empacadora) y a un caporal por 20 minutos?**
- *Recomiendo:* sí, antes de cerrar PL-DIA-7, y tapando nombres y DPI. Si la bananera tarda, sirven una hoja del cuaderno de su papá y un caporal suyo.
- *De paso:* ¿en la finca de su papá el sábado se trabaja medio día, y se paga medio o completo?
- *Si no se consigue:* se sigue con lo que dijo el agrónomo.

**3. ¿La primera demo espera a cables y pantes?** Usted pidió la captura rápida antes de la demo y que se tomaran muy en cuenta los cables y pantes. Juntos agregan muchos pasos, y la fecha estimada del 30 de diciembre se calculó antes de tener este diseño.
- *Recomiendo:* ver primero el bloque 1 y mostrar cables y pantes en una segunda vuelta, antes de enseñarlo a un bananero. La fecha nueva la da el coordinador.
- *Mientras responde:* se programa el bloque 1, que hace falta en los dos casos.

**4. Sin prisa: ¿el plátano que dura más de 3 años viene propuesto como plantación?** El contador lo recomienda (estudio 7), pero cambia su respuesta CU-P27, donde aceptó «ciclo productivo» para plátano.
- *Recomiendo:* sí, antes del primer cliente de plátano. Cada empresa puede cambiarlo.

---

### Respuesta del representante del usuario (2026-12-23): precio de finca frente a un alza general (PL-DIA-3, §5.3 y L5)

**Pregunta.** Un precio de finca que sube lo que hoy se paga ahí, pero es menor que un general ya cargado para después, ¿pide motivo o solo avisa? Y al revés: ¿se rechaza un general mayor cuando una finca ya tiene para después un precio propio menor y sin motivo?

**Decisión.** Es rebaja si a esa finca se le paga menos de lo que ya se le paga **o de lo que alcanzaría a cobrar**. Se mira la línea de precios de cada finca: el general hasta su primer precio propio y, desde ahí, los propios.

| Caso | Qué hace |
|---|---|
| Precio de finca que sube, menor que un general futuro que empieza el mismo día o después | Guarda **con aviso**, sin motivo; no es rebaja |
| Precio de finca menor que el que regirá la víspera de su inicio | Pide motivo |
| General mayor, y el primer precio propio de la finca empieza **después**, es menor y no tiene motivo | **Rechaza** (`precio_posterior_menor`) y no guarda nada |
| General mayor, y la finca ya tiene precio propio menor desde ese día o antes | Guarda **con aviso** |
| Anular un precio dejaría al siguiente como rebaja sin motivo | **Rechaza** |

**Reglas**

1. Precio con fecha futura: se compara con lo que rige para la finca **el día anterior** a su inicio. Si no rige nada, con las formas inactivadas que sustituye, como hasta ahora.
2. Precio desde hoy o hacia atrás: se compara con lo que rige en su fecha y con los generales que empezaron después de ella, hasta hoy inclusive.
3. Un general que empieza después de hoy, el mismo día del precio de finca o más tarde, no es referencia. Si es mayor y empieza antes del siguiente precio propio, solo se avisa.
4. Al poner un general se revisa cada finca cuyo **primer** precio propio empieza después. Se rechaza si el general nuevo es el que regiría la víspera, el propio es menor y no tiene motivo. Si hay otro general en medio, cuenta ese.
5. Entre precios del mismo destino, la revisión de `precio_posterior_menor` mira solo el **siguiente**, no cualquiera posterior.
6. Al anular se repite la revisión sobre el precio que sigue en cada finca afectada, también cuando se anula un general.
7. La auditoría guarda como `precioAnterior` el precio realmente comparado, con su fecha y si era general o de finca. El general futuro que no le llega a la finca se anota aparte.
8. Se conserva el aviso de rebaja sin acuerdo firmado: el motivo que escribe la oficina no sustituye el acuerdo del trabajador.

**Orden de escritura.** Con fechas futuras, el orden no cambia el resultado final. Un paso intermedio sí puede rechazarse si en ese momento crea una baja; se resuelve escribiendo antes el precio que falta. Única excepción, aceptada: un general que **ya empezó a regir** cuenta como referencia. Por eso, con fecha de hoy o anterior, poner primero el general y luego el de finca puede pedir motivo o rechazarse, y al revés solo avisar.

**Mensajes.** Siempre dicen finca, precio, fecha y si es general. Si son varias fincas, se nombran todas.

| Caso | Texto |
|---|---|
| Falta el motivo | «Sur baja de Q15.00 (precio general desde el 01/01/2027) a Q12.00 desde el 15/01/2027: escriba el motivo de la rebaja (de 10 a 300 letras).» |
| Aviso al poner el de finca | «Sur queda en Q12.00: el precio general de Q15.00 desde el 01/01/2027 no le aplicará. Si ya se lo ofreció a esa gente o hace el mismo trabajo que las demás fincas, revíselo.» |
| Aviso al poner el general | «Este precio general no cambia el de Sur, que tiene uno propio de Q12.00 desde el 23/12/2026.» |
| Rechazo del general | «Con este precio general, Sur bajaría de Q15.00 a Q12.00 el 15/01/2027, y ese precio no tiene motivo. Si Sur no va a cobrar Q15.00, póngale antes su precio propio desde el 01/01/2027. Si sí lo va a cobrar, anule el de Q12.00, ponga el general y vuelva a poner el de Sur con su motivo.» |
| Rechazo al anular | «Si anula este precio, Sur bajaría de Q15.00 (precio general desde el 01/01/2027) a Q13.00 el 15/01/2027, y ese precio no tiene motivo. Anule primero el de Q13.00 y, después de anular este, vuelva a ponerlo con su motivo.» |
| Rebaja hacia atrás | «Sur ya tiene Q15.00 (precio general desde el 23/12/2026): solo se baja desde hoy en adelante.» |

A quien no tiene asignada la finca se le dice «una finca que usted no tiene asignada», sin nombre ni precio, y que pida el cambio a quien la tenga. Los montos salen solo con `montos.ver` o `precios-de-labor.ver`.

**Por qué.**
- L5 pide motivo cuando se baja. Pasar de Q10 a Q12 no es bajar, y anotarlo como rebaja dejaría una constancia falsa que se puede usar contra la empresa.
- Aceptar el general en el orden inverso dejaría una rebaja real sin constancia.
- Criterio del dueño: aviso cuando el riesgo es bajo, bloqueo cuando se rompe un control.

**Sin interruptor por empresa.** Es la definición de rebaja, no una práctica que cambie entre empresas, y apagar el rechazo sería apagar L5. El dueño puede cambiarlo después.

**Resumen del dictamen** (abogado-laboral-guatemala, 2026-12-23: correcto con ajustes)
- **Ley:** las retribuciones no se alteran fundamental o permanentemente sin acuerdo expreso o autorización del Ministerio de Trabajo (CT art. 20). La falta del contrato hace presumir cierto lo que diga el trabajador, salvo prueba en contrario (art. 30). A trabajo igual, salario igual en la misma empresa (art. 89). Ni motivo ni acuerdo validan un pago bajo el mínimo (arts. 12 y 103).
- **Opinión:** un precio futuro solo cargado en el sistema, sin comunicarlo, no es todavía condición de trabajo. Si ya se ofreció, puede reclamarse; por eso el aviso lo menciona. Aplicar el art. 89 entre fincas también es opinión.
- **Pendiente:** cotejar las citas con el texto oficial vigente; se leyeron extractos de una edición anotada de 2008.

**Pruebas que se piden**
- Las del dictamen, con estos cambios: `precios-por-finca.prueba.ts:125` pasa a aviso con Q10 como anterior; `:149` pasa a aviso y se agrega Sur Q8, que sí pide motivo.
- Una de API para el rechazo del general, con código, mensaje y datos.
- Anular un precio de finca y anular un general, cuando cada uno deja una rebaja sin motivo.
- El mensaje sin permiso de montos y con una finca no asignada.
- Permutaciones con fechas futuras: (a) ningún orden termina con una baja sin motivo; (b) un juego sin bajas llega en todos los órdenes a las mismas filas vigentes, con motivo nulo, **reintentando lo rechazado**. No se exige que cada escritura se acepte a la primera. Ejemplo: general Q10 vigente, general Q15 desde el 5-ene, Sur Q11 desde el 1-ene y Sur Q13 desde el 15-ene.
- Un precio posterior que no es el siguiente no causa rechazo: general Q12 con motivo desde el 5-ene y Q13 desde el 10-ene, y se agrega Q15 desde el 1-ene.

**Cambios en este documento:** §5.3 («Qué es bajar») y §19.4 (lo de `precio_posterior_menor` y lo del general que le taparía, que deja de estar por confirmar). Sin tablas ni columnas nuevas. Entra en PL-DIA-3, antes de unir.

**Estado:** decidida; no se escala.

## 24. Día de descanso, montos fijos, comisiones y mínimo del lugar

### Respuesta del representante del usuario (2026-12-23): séptimo, montos fijos, comisiones y mínimo del lugar

El dueño puede revisarla y cambiarla. Sale de los dictámenes de `abogado-laboral-guatemala` (estudio 13) y `contador-guatemala`, y de su contraste con el motor. No se corrieron pruebas. Las leyes se leyeron en fuentes secundarias: **no se citan en pantalla hasta cotejarlas**.

**Pasos**

| Paso | Contiene | Cuándo |
|---|---|---|
| PL-DESC-a | Séptimo con asueto y permiso; asueto nunca bajo el mínimo de su fecha (viene de PL-DIA-14); dos avisos temporales. **Hecho (2026-12-23), ver §25** | **Demo** |
| PL-DESC-b | Montos fijos, comida, embargo y comida en labor no agrícola | Primer cliente con Planilla |
| PL-DESC-c | Mínimo del lugar y departamento de cada tramo | Primer cliente con Planilla |
| PL-COM-a | «Solo comisión» con su sexta parte | **Hecho (2026-12-28)**, ver «PL-COM: cómo quedó» |
| PL-COM-b | Sexta parte de la comisión con sueldo mensual | **Hecho (2026-12-28)**, ver «PL-COM: cómo quedó» |
| PL-COM-c | Asueto sobre la comisión de quien tiene sueldo o jornal, si la empresa lo enciende | **Hecho (2026-12-31)**, ver «PL-COM-c: cómo quedó» |
| PL-COM-d | El asueto de la comisión con los días en que se ganó, su divisor, el finiquito y el bloqueo de las vacaciones | **Hecho (2026-12-31)**, ver «PL-COM-d: cómo quedó»; el complemento de vacaciones se hizo en PL-COM-e |
| PL-COM-e | Complemento de las vacaciones «con su sueldo», en la planilla de vacaciones y en el finiquito | **Hecho (2026-12-31)**, ver «PL-COM-e: cómo quedó» |

Solo PL-DESC-a entra a la lista cerrada: da cifras malas a todo jornalero en cada asueto. Lo demás pide activar la comida, agregar «Sueldo ordinario» a mano a un mixto, pagar comisiones o trabajar en dos departamentos. **El guion de la demo evita esos cuatro casos.** Si el dueño quiere enseñar la comida, PL-DESC-b entra antes.

**Qué cambia de lo decidido**

| Decisión | Cambio |
|---|---|
| D22-5 | El asueto y el permiso con goce cuentan como día y suman a la base. Solo bajan el séptimo las faltas y los permisos sin goce |
| P-19 (respuesta del dueño) | **No cambia:** proporcional y 6 días por omisión |
| D22-6 | Piso del mínimo de su fecha. En el mixto con sueldo, solo la parte variable. El asueto en día de descanso se paga aparte y no acredita día |
| D22-2 | No cambia: sale bien al contar bien los días |
| D22-4 | Se suma la comisión sola. La comisión con sueldo mensual espera al dueño |
| D22-8 | El mixto con sueldo por semana, quincena o mes cobra ese sueldo por calendario |
| §4.4 de `diseno-dia-de-la-cuadrilla.md` | Donde dice «lugar de trabajo», rige el mayor entre su localidad y el lugar trabajado |

#### 1. Séptimo (PL-DESC-a)

```
trabajo(f)  = lo que hoy cuenta (máximo 1)
asueto(f)   = mín(parte del asueto, 1 − trabajo); 0 si f es día de descanso
permiso(f)  = mín(permiso con goce, 1 − trabajo − asueto)
acreditados = suma de los tres
base        = novedades + complementos + asuetos + permisos, cada uno ya redondeado al centavo
séptimo     = mín(base ÷ divisor, base ÷ acreditados); nada si trabajo + permiso = 0
bonificación del séptimo = mín(1, acreditados ÷ divisor) días
asueto      = mayor(promedio de la semana anterior, mínimo de su fecha × jornada)
```

- **Día de descanso:** los últimos 7 − divisor días de la semana, según la fecha ancla. Con semana de 5 días son dos; si contara solo el último, un asueto en sábado taparía una falta.
- El piso del asueto sigue a `planilla.minimo.complemento`. Donde no cubre a la persona, solo avisa.
- **Semana entre dos planillas:** leer los asuetos desde 6 días antes, también del año anterior, y excluir los previos a la relación.
- **Complementaria:** `cantidad` de la línea pasa a guardar los días acreditados, en los dos lados. La base usa el asueto completo, no la diferencia.
- **Permiso de varios días:** se reparte por fechas.
- Lo ya aprobado no se recalcula.

| Caso (Q126.36, divisor 6) | Séptimo |
|---|---|
| 5 días + asueto, o + permiso con goce | Q126.36 |
| 4 días + asueto + falta | Q105.30 |
| 5 días, uno de ellos el asueto, + falta | Q105.30 |
| 3 días + 3 asuetos | Q126.36 |
| 5 días + falta | Q105.30 |
| 5 días + asueto en el descanso + falta | Q105.30 |
| 6 permisos con goce | Q126.36 |
| Solo el asueto, sin trabajar en toda la semana | Q0 |
| Semana del 28-12-2026 | Q121.60 (Q120.40 sin el piso) |

Recibo de 5 días + asueto: devengado sin bonificación Q884.52; bonificación Q58.33; IGSS laboral Q42.72 y patronal Q112.07. En la prueba del 1 de mayo, el séptimo pasa a Q91.67 y la bonificación a Q48.61.

#### 2. Montos fijos y comida (PL-DESC-b)

```
sueldo del mixto = valor × (días en la relación − ausencias registradas) ÷ días de su unidad
comida y otros   = valor × (días en la relación − laborables sin acreditar
                   − descanso de una semana sin nada acreditado) ÷ días de la unidad del valor
```

- La falta rebaja **solo el día**, igual que en el tipo «sueldo».
- En la comida las faltas se infieren; en el sueldo del mixto, no: se avisa.
- Trabajar el día de descanso repone una falta de esa misma semana.
- El monto no entra en la base del séptimo ni del asueto, salvo «Solo los días que trabaja».
- Los días del fijo van en un campo aparte. **No se cambia `dias.pagados`**: duplicaría la bonificación.
- `asuetos.ts` cambia en el mismo paso: si hay «Sueldo ordinario» asignado, no usa el salario del mes como respaldo.
- Para el mínimo y los embargos cuenta solo la parte de los días trabajados.
- La comida cuenta para el mínimo solo si la condición es agrícola, hay consentimiento y ese día rige el mínimo agrícola.
- La complementaria paga la diferencia del fijo, junto con el ajuste de `dia-por-completar.ts` para no pagarla dos veces.
- Los descuentos de monto fijo conservan su cálculo de hoy.
- No se cierra el mes en Q4,000 al pagar por semana, porque el tipo «sueldo» tampoco lo hace.

| Días de 6 | Sueldo de Q4,000, por semana | Comida de Q200 |
|---|---|---|
| 6, o 5 y asueto | Q933.33 | Q200.00 |
| 5 y una falta | Q800.00 | Q171.43 |
| 4 y dos faltas | Q666.67 | Q142.86 |
| 1 y cinco faltas | Q266.67 | Q57.14 |
| Martes sin trabajar y domingo trabajado | Según ausencias registradas | Q200.00 |

- Quincena: Q2,000.00 y Q428.57. Mes de 30 días: Q4,000.00 y Q857.14.
- Comida solo por día trabajado: Q200.00 + Q33.33 en dinero; con una falta, Q166.67 + Q27.78.
- Embargo, jornal Q100 y comida Q140: 6 días, Q758.16 = mínimo; 5 días y un permiso con goce, Q631.80 = mínimo. Los dos, inembargables.
- Comida en labor no agrícola, jornal Q110 y comida Q20: complemento Q25.53. Semana mixta con jornal Q106.36: Q767.33 = Q767.33.

**Para `arquitecto-de-datos`:** en el concepto, la unidad del valor (por planilla, semana, quincena o mes) y qué cubre (toda la semana o solo los días que trabaja).

#### 3. Comisiones (PL-COM)

- `comisión ÷ 6`, siempre entre 6, en línea propia, sin tope, sin días de bonificación y sin `semana_desde`. Q3,000 → Q500; Q600 → Q100.
- **Solo comisión:** fijo, sin interruptor. No se ofrece hasta definir cómo se completa el mínimo mensual y cómo se paga el asueto.
- **Con sueldo mensual:** pendiente del dueño. Propuesta: encendido.

#### 4. Mínimo del lugar (PL-DESC-c)

`mínimo(f) = mayor(mínimo en la localidad de la condición de esa fecha, mínimo en el lugar trabajado)`, con la actividad de la labor.

- El departamento es el del tramo de cada fecha, no el de la última condición.
- Base Escuintla y un día en Guatemala: complemento Q5.76, séptimo Q127.32, total +Q6.72.
- Base Guatemala y un día en Escuintla: sigue Q132.12.
- Si el traslado es permanente, se cambia la condición.

#### Configuración nueva (cuenta y empresa, auditada)

| Clave | Predeterminado | Otra opción | Paso |
|---|---|---|---|
| `planilla.septimo.permiso_con_goce_acredita` | `true` | `false` | PL-DESC-a |
| `planilla.minimo.dia_en_otro_lugar` | `el_mayor` | `el_de_su_centro`, con aviso | PL-DESC-c |
| `planilla.septimo.comision_con_sueldo` (empresa e instalación) | `true` | `false`, con motivo, aviso y contingencia | PL-COM-b, hecho |
| `planilla.asueto.comision_con_sueldo` (empresa e instalación) | `false` (solo avisa) | `true`, con motivo y aviso | PL-COM-c y PL-COM-d, hechos |

Quedan fijos: que el asueto no baje el séptimo, que el sueldo por quincena o mes incluya el descanso, la sexta parte de quien cobra solo comisión y la protección del mínimo ante embargos. Son de ley. También queda fija la regla de la comida en labor no agrícola: es opinión prudente, y apagarla solo serviría para pagar menos.

#### Textos

| Dónde | Texto |
|---|---|
| Detalle del séptimo | «Séptimo día: 5 días trabajados y 1 asueto. Q758.16 ÷ 6 = Q126.36.» |
| Detalle con falta | «Séptimo día: 4 días trabajados, 1 asueto y 1 falta. Q631.80 ÷ 6 = Q105.30.» |
| Asueto con piso | «Asueto del 01/01/2027: se paga Q126.36, el mínimo de ese día, porque el promedio de la semana anterior fue Q119.21.» |
| Aviso temporal, monto fijo | «"{concepto}" todavía no incluye el pago del día de descanso para quien cobra por jornal, tarea o mixto. Revíselo antes de aprobar.» |
| Aviso temporal, comisión | «Esta comisión no trae aparte el pago del día de descanso. Consúltelo con su contador antes de aprobar.» |
| Concepto, unidad | «Este valor es por: planilla / semana / quincena / mes» |
| Concepto, qué cubre | «Toda la semana» / «Solo los días que trabaja» |
| Ayuda de la comida | «Escriba lo que vale la comida de la semana completa. Si falta un día, se rebaja solo ese día. Si solo la da los días que trabaja, elija esa opción: el descanso se paga en dinero.» |
| Mixto sin anotar | «{nombre} tiene {n} días sin trabajo ni ausencia anotados. Su sueldo se está pagando completo: si faltó, registre la ausencia.» |
| Día en otro lugar | «El {fecha} trabajó en {lugar}, donde el mínimo es más alto (Q132.12). Se completaron Q5.76.» |
| Ese día, con `el_de_su_centro` | «El {fecha} trabajó en {lugar}, donde el mínimo es más alto. La empresa eligió usar el de su lugar habitual: si va seguido, cambie su condición.» |
| Falta la cifra | «No hay salario mínimo cargado para {lugar} el {fecha}. Se usó el de {localidad}.» |

Los montos salen solo con `planilla.montos.ver`; sin ese permiso, el texto va sin cifras. Los avisos guardados en el recibo no llevan cifras. Los dos temporales se quitan en PL-DESC-b y PL-COM.

#### Respuestas a las preguntas de los dictámenes

| Pregunta | Respuesta |
|---|---|
| Falta en un sueldo fijo: ¿solo el día o también parte del descanso? | Solo el día: Q800.00 |
| ¿La comida cubre toda la semana? | Sí por omisión, con la opción «Solo los días que trabaja» |
| ¿Se infieren las faltas para la comida y no para el sueldo del mixto? | Sí, con aviso en el sueldo |
| Mientras se corrige, ¿se admite «Sueldo ordinario» en un mixto? | Sí, con aviso claro |
| Día ocasional en un lugar de mínimo mayor | Se completa; configurable y auditado |
| Séptimo de la comisión con sueldo mensual | Encendido, como recomendación; lo confirma el dueño |

#### Sigue abierto

- **Contador y abogado, antes de PL-DESC-b:** semana con vacaciones gozadas, y si el sueldo **por semana** ya incluye el asueto (hoy el motor lo suma aparte).
- **Abogado, antes de PL-ASU:** el asueto trabajado dentro de la base del séptimo y el descanso cuando rota.
- Comisiones: los dictámenes ya llegaron y PL-COM está hecho; lo que sigue abierto está en «PL-COM: cómo quedó».
- **Cotejar con el texto oficial:** CT arts. 126 (tercer párrafo), 127 y 129, y el art. 8 del Acuerdo 244-2026.

**Reglas y cifras, punto por punto**

**1. Séptimo en semana con asueto o permiso con goce** (PL-DESC-a (servidor))

DECIDIDA. El asueto y el permiso con goce cuentan como día y suman a la base; solo bajan el séptimo las faltas y los permisos sin goce. Por cada fecha dentro de la relación: asueto(f) = mín(parte del asueto, 1 - trabajo), y 0 si f es día de descanso; permiso(f) = mín(permiso, 1 - trabajo - asueto). Base = novedades + complementos + asuetos + permisos, sumados ya redondeados al centavo. Séptimo = mín(base / divisor, base / acreditados); nada si no hubo trabajo ni permiso en la semana. Días de bonificación = mín(1, acreditados / divisor).

Se usa la fórmula del contraste y no la del contador: la de él tapa una falta cuando se trabajó el asueto y paga séptimo a quien no trabajó en toda la semana.

Cifras (jornal Q126.36, divisor 6): 5 días + asueto = Q126.36; 4 + asueto + falta = Q105.30; 5 días, uno de ellos el asueto, + falta = Q105.30; 3 + 3 asuetos = Q126.36; asueto en el descanso + falta = Q105.30; 6 permisos con goce = Q126.36.

Por qué: los dos especialistas coinciden. Corrige D22-5 y no toca la respuesta del dueño a P-19 (proporcional, 6 días), que sigue para las faltas. El asueto queda fijo porque la ley manda pagar el descanso aunque haya asueto en la semana. El permiso con goce tiene certeza media: `planilla.septimo.permiso_con_goce_acredita`, encendida, por cuenta y empresa, auditada.

**1b. Asueto nunca bajo el mínimo de su fecha** (PL-DESC-a. PL-DIA-14 conserva el permiso con goce del destajista.)

DECIDIDA. Asueto = el mayor entre el promedio diario de la semana anterior y el mínimo de la fecha del asueto, proporcional a la jornada. Sigue a `planilla.minimo.complemento`: donde esa variable no cubre a la persona, solo se avisa. No se agrega el jornal nuevo como piso, que el contador sugería con certeza baja: la ley pide el promedio.

Cifras: 1-1-2027 con promedio de Q119.21 = Q126.36. Séptimo de la semana del 28-12-2026: Q121.60 (Q120.40 sin el piso). Da Q121.60 solo si la base suma montos ya redondeados; con fracciones exactas daría Q121.59.

Por qué: ya estaba decidido en PL-DIA-14; solo se adelanta porque usa el mismo cálculo.

**2. Sueldo por semana, quincena o mes del trabajador mixto** (PL-DESC-b; el aviso temporal, en PL-DESC-a)

DECIDIDA. Monto = valor x (días en la relación - ausencias registradas) / días de su unidad. La falta rebaja solo el día (Q800.00), no parte del descanso (Q777.78). No entra en la base del séptimo ni del asueto. En semana de asueto, el asueto solo paga la parte variable; el respaldo de `asuetos.ts` deja de usar el salario del mes si la persona tiene «Sueldo ordinario» asignado. Las faltas no se adivinan: se avisa si hay días sin trabajo ni ausencia. Los días del fijo van en un campo aparte; `dias.pagados` no se toca.

Cifras (Q4,000 al mes): semana Q933.33, también con asueto; con una falta, Q800.00; quincena Q2,000.00 y Q1,866.67; mes Q4,000.00 y Q3,866.67. Con Q50 diarios de tareas, 6 días: Q1,283.33.

Por qué: es la cuenta que el motor ya hace con el tipo «sueldo», favorece al trabajador y no depende de dónde se corte la semana. Es fijo que el mes y la quincena incluyan el descanso (ley). No se ofrece rebajar también el descanso, porque ningún texto lo respalda; se revisa si un cliente lo pide.

**2b. Comida y demás montos fijos de quien va por jornal, destajo o mixto** (PL-DESC-b (servidor y pantalla del concepto))

DECIDIDA. Por omisión, el valor cubre la semana completa. Días del fijo = días en la relación - días laborables sin acreditar; una semana sin nada acreditado pierde también su descanso. Monto = valor x días del fijo / días de la unidad del valor. Sin ningún día trabajado ni con permiso, el monto es cero. Aquí las faltas sí se infieren, porque las de un jornalero casi nunca se registran. Trabajar el día de descanso repone una falta de esa misma semana.

Cada concepto gana dos datos: la unidad del valor (por planilla, semana, quincena o mes; la comida propone semana) y qué cubre: «Toda la semana» (predeterminado) o «Solo los días que trabaja». En la segunda, el descanso se paga en dinero dentro del séptimo. Quien la da completa aunque falten usa el concepto sin proporción, que ya existe.

Cifras (Q200 por semana): 6 días, o 5 y asueto = Q200.00; 5 = Q171.43; 4 = Q142.86; 1 = Q57.14; ninguno = Q0. Quincena Q428.57; mes de 30 días Q857.14. Solo días trabajados: Q200.00 + Q33.33; con una falta, Q166.67 + Q27.78.

Por qué: las dos prácticas existen, así que se ofrecen ambas y se propone la que recomiendan los especialistas.

**2c. Embargo y mínimo frente al monto fijo** (PL-DESC-b)

DECIDIDA. Para saber si alguien gana el mínimo, y para embargos, cuenta solo la parte del fijo de los días trabajados. El pago del descanso o del permiso no vuelve embargable a nadie. Corrige también el error que ya existe con un permiso con goce.

Cifras: jornal Q100, comida Q140 y 6 días: Q600.00 + Q38.16 + Q120.00 = Q758.16, igual al mínimo, inembargable (no Q778.16). Con 5 días y un permiso con goce: Q500.00 + Q31.80 + Q100.00 = Q631.80 (hoy Q651.80, embargable por error).

Por qué: es fijo, porque la ley protege el salario mínimo.

**3. Comisión como única paga** (PL-COM-a (nuevo), con dictamen previo)

DECIDIDA. Lleva una sexta parte aparte: comisión / 6, siempre entre 6, en línea propia por cada comisión, sin tope, sin días de bonificación y sin `semana_desde`. Q3,000 = Q500; Q600 = Q100. Es fija: la ley nombra la comisión. La forma «Solo comisión» no se ofrece hasta que contador y abogado definan cómo se completa el mínimo mensual (el ejemplo del contador deja Q822.46 por completar) y cómo se paga el asueto. C13 no cambia para los demás casos.

**3b. Comisión además de sueldo mensual** (PL-COM-b (nuevo); el aviso temporal, en PL-DESC-a)

ESCALAR el predeterminado; no detiene nada. Propuesta: `planilla.septimo.comision_con_sueldo`, encendida, por cuenta y empresa, auditada; apagarla pide motivo, avisa y suma a la contingencia. Sueldo Q4,000 + comisión Q3,000 = Q7,500 sin bonificación; el sueldo no genera séptimo. No se programa hasta tener el dictamen conjunto. Mientras tanto, el recibo avisa.

Por qué: la ley no resuelve el pago combinado, los especialistas difieren en encenderlo y sube el costo de la planilla de cada cliente. Hoy el sistema no contradice un texto claro, así que no entra a la lista de la demo.

**4. Mínimo cuando se trabaja un día en otro lugar** (PL-DESC-c. No se reabre PL-DIA-5a, ya aprobado.)

DECIDIDA. Mínimo de la fecha = el mayor entre el de la localidad de la condición y el del lugar trabajado, con la actividad de la labor. Se completa, no solo se avisa. Nunca baja del de su propia localidad. Variable `planilla.minimo.dia_en_otro_lugar` = `el_mayor` (predeterminado) o `el_de_su_centro`, por cuenta y empresa, auditada; la segunda avisa. Si el traslado es permanente, se cambia la condición. Si falta la cifra de uno de los lugares, avisa. La misma regla vale para los 14 días previos.

Además se corrige un error que no admite elección: hoy se aplica a todas las fechas el departamento de la última condición; debe usarse el del tramo de cada fecha.

Cifras 2027, agrícola: base Escuintla (Q126.36) y un día en Guatemala: complemento Q5.76, séptimo Q127.32, total +Q6.72. Base Guatemala (Q132.12) y un día en Escuintla: sigue Q132.12. Si alguien pasa de Guatemala a Escuintla a media planilla, sus días en Guatemala se miden con Q132.12.

Por qué: los dos especialistas lo recomiendan. Corrige §4.4, que decía «lugar de trabajo» y bajaría el mínimo a quien sale de Guatemala.

**5. Comida en un día de labor no agrícola** (PL-DESC-b, y no PL-DIA-5a como pedían los dictámenes, porque ese paso ya está aprobado)

DECIDIDA. La comida cuenta para el mínimo de una fecha solo si la condición es agrícola, hay consentimiento y el mínimo que rige ese día es el agrícola. El complemento, el aviso, el tope y el embargo usan ese criterio día por día. No cambia el salario, el IGSS ni las prestaciones.

Cifras 2027: jornal Q110 y comida Q20: labor agrícola, complemento Q0; no agrícola, Q25.53. Semana con jornal Q106.36, comida Q140, 5 días agrícolas y 1 no agrícola: complemento Q29.17 y comparación Q767.33 = Q767.33, protegido.

Por qué: no contarla nunca paga de menos. Es opinión del abogado con certeza media; se deja sin interruptor porque apagarla solo serviría para pagar menos.

**6. Lo que falta definir con especialistas** (Consulta previa a PL-DESC-b y a PL-ASU)

Antes de PL-DESC-b, contador y abogado definen: (a) el séptimo y los montos fijos en semana con vacaciones gozadas; (b) si el sueldo por semana ya incluye el asueto, porque hoy el motor lo suma aparte y el fijo del mixto quedaría distinto. Antes de PL-ASU, el abogado define cómo entra el asueto trabajado en la base del séptimo y cuál es el descanso cuando rota. Mientras tanto, esos casos siguen como hoy. Los artículos y el Acuerdo 244-2026 se cotejan con el texto oficial y no se citan en pantalla hasta entonces.

### PL-COM: cómo quedó (2026-12-28)

**Dictamen del abogado (manda en lo laboral)**

- La sexta parte es comisión entre 6, redondeada, una línea por comisión, sin tope, sin días de bonificación y sin rebaja por faltas. Sale por la naturaleza del concepto (novedad o condición). La comisión de una complementaria paga ahí su sexta parte.
- Fija para solo comisión, jornal, destajo, mixto sin sueldo por mes o quincena y sueldo por semana. Con sueldo por mes o quincena (incluido el mixto que lo tenga) la decide `planilla.septimo.comision_con_sueldo`, encendida; apagarla pide motivo y la descripción advierte que puede ordenarse el pago y que, si ya se pagaba, puede tomarse como rebaja de salario.
- Solo comisión: el asueto es la comisión del período entre los días trabajados (la mitad en medio día), más su sexta parte salvo que caiga en descanso. El mínimo mensual, por los días en la relación menos ausencias, se completa con un complemento en cada pago, sin compensarlo después; es salario y no lo apaga `planilla.minimo.complemento`.
- La comisión cuenta para el mínimo y para el embargo. Si el sueldo solo no llega pero con la comisión sí, se recomienda revisarlo y no suma a la contingencia.

**Dictamen del contador (manda en lo contable)**

- Comisión, sexta parte, asueto, complemento y sus cargas son gasto de ventas. El pago por caja o tarea es destajo, no comisión.
- La sexta parte es un concepto de sistema propio, no cuenta para el mínimo y en el libro de salarios va en «séptimos y asuetos».
- Se guarda lo ganado, lo devuelto y lo neto. Las devoluciones solo se restan si el contrato paga sobre ventas netas; nunca del sueldo ni del mínimo.
- Se avisa que la comisión cambia la renta del año para revisar la retención de ISR.

**Donde difieren:** el contador plantea el mínimo por mes y el abogado por pago. Rige el del abogado (más favorable al trabajador).

**Decisiones al programar**

- Forma de pago nueva `comision` («Solo comisión»): sin salario, sin días ni unidades. En el día de cuadrilla se ve como sueldo (se le paga por calendario). Quien además trabaja por día o tarea es mixto.
- La comisión se anota en la planilla con «Anotar comisión»; el monto lo calcula el servidor (lo ganado menos lo devuelto). La marca «el contrato paga sobre ventas netas» se pide en cada anotación, no en la condición.
- El mínimo y el embargo cuentan la comisión de cualquiera. El aviso nuevo es `sueldo_bajo_el_minimo_sin_comision`, en lugar de `salario_bajo_el_minimo` (no pide motivo al aprobar).
- Contingencia laboral: `comision_sin_descanso` (obligación, con la sexta parte como monto) y `comision_sin_asueto` (posible).
- Reparto: lo de la persona puede tener dos destinos (el suyo y ventas), así que el índice único de `repartos_de_linea` incluye el destino (migración 0232). Migraciones 0230 (forma de pago y detalle de la comisión) y 0231 (tres conceptos de sistema).
- Sin comisiones, la planilla sale igual (probado).

**Pendiente**

- Asueto de la comisión con sueldo o jornal: por omisión solo se avisa; el dueño contestó que cada empresa escoja (PL-COM-c, abajo).
- Usar el promedio de la semana anterior cuando sea mayor y la empresa anote ventas semanales (P3).
- Vacaciones gozadas de quien tiene sueldo y comisión no promedian las comisiones: hacerlo antes de que un vendedor las tome.
- Devoluciones mayores que la comisión: se restan a mano de la siguiente. Suma fija del art. 92 del CT o anticipo de comisiones: sin modelar.
- El finiquito no calcula la sexta parte (solo avisa) y su comparación con el mínimo para descuentos no cuenta la comisión.
- Recargo del asueto trabajado y horas extra de solo comisión: a mano.
- Las funciones de la base que filtran `tipo_de_pago <> 'sueldo'` tratan a solo comisión como jornalero en las listas de asuetos y días comunes.
- El texto reforzado al apagar la variable si ya se había pagado va en la descripción; no hay una confirmación aparte.
- No citar artículos en pantalla hasta cotejarlos.

### PL-COM-c: cómo quedó (2026-12-31)

Respuesta del dueño (2026-12-31, `planes-2026-12-28/RESPUESTAS-MODULOS-AL-100.md`, punto 15): cada empresa escoge.

**Decisiones**

- Variable `planilla.asueto.comision_con_sueldo` (empresa e instalación, auditada, con motivo; el riesgo va en su descripción). **Apagada de fábrica:** no cambia ninguna cifra y el recibo sigue avisando `comision_sin_asueto`.
- Encendida alcanza a todo el que hoy recibe ese aviso: sueldo (mes, quincena o semana), jornal, destajo y mixto.
- La cuenta es la de solo comisión: comisión del período entre los días trabajados, la mitad en un medio asueto. Con sueldo (y en solo comisión) son los laborables en la relación menos asuetos, ausencias y vacaciones; a jornal, destajo y mixto son los anotados como trabajados (también los que ya tomó otra planilla), porque lo que no trabajaron no se anota como ausencia. Sin ningún día trabajado no se paga y el recibo avisa `comision_sin_asueto`. Sale en la línea «Asueto de la comisión», que ya explica la cuenta en la boleta. Mismo concepto de sistema, así que entra en las mismas bases.
- La sexta parte de ese asueto sigue la regla de la comisión: con sueldo por mes o quincena y `planilla.septimo.comision_con_sueldo` apagada, se paga el asueto sin ella.
- Solo se paga sobre la comisión: el asueto del sueldo o del jornal no cambia (el del jornal se promedia sin las comisiones, así que no se paga dos veces).
- No cambia lo aprobado. Una complementaria lo paga solo sobre las comisiones que ella trae.
- Sin migración, permisos ni rutas. La pantalla de Planillas gana su ayuda, y la forma de pago del puesto y el aviso del recibo mencionan la opción.

**Pendiente**

- **La cuenta solo es correcta si la comisión es del mismo período de la planilla.** Con quincena o semana y comisión de todo el mes paga de más (Q3,000.00 de junio en la quincena del 16 al 30: Q291.67 con su sexta parte, en vez de Q140.00) o de menos (asueto en la primera quincena y comisión anotada en la segunda: nada). Con la opción encendida, quien tiene sueldo o jornal ve el aviso `comision_asueto_por_periodo` si la planilla es más corta que un mes o la comisión se ganó en otro mes. El arreglo completo (calcular con los días y asuetos del período en que se ganó) es otro paso.
- Abogado: confirmar el divisor de días efectivamente trabajados a jornal, destajo y mixto, y el pago combinado en general (el CT no lo resuelve).
- El finiquito no calcula el asueto de ninguna comisión, tampoco el de solo comisión (igual que antes).
- La comisión y el asueto deben caer en el mismo período: si la comisión del mes se anota en una planilla sin el asueto, no se paga (límite que ya tenía solo comisión).
- Quien ya anotaba esa parte a mano como comisión debe dejar de hacerlo al encender la opción.

### PL-COM-d: cómo quedó (2026-12-31)

Dictamen del abogado en `planes-2026-12-28/restos/PL-COM-d.md`. Las preguntas que dejaba para el representante se resolvieron con la recomendación del dictamen, sin consultarlo aparte.

**Decisiones**

- La comisión guarda los días en que se ganó (`ganadaDesde`, `ganadaHasta`) y, si se declaran, `diasTrabajados`, en su detalle (sin columnas nuevas). «Anotar comisión» pregunta de qué días es: en una planilla de 28 días o más propone el mes; en semana o quincena obliga a escoger.
- El asueto sale del período en que se ganó, lo pague la planilla que lo pague. La de una semana paga los asuetos de la siguiente y, solo si la persona no estaba la semana anterior, los de la propia. Se resta lo ya pagado por la fecha del asueto en recibos aprobados o pagados de cualquier grupo y tipo; lo pagado de más solo se avisa.
- Divisor: calendario para solo comisión, sueldo y mixto con sueldo por mes, quincena o semana; los demás, los días anotados o los declarados (sin bajar de lo anotado ni pasar de lo posible). Los días de un goce salen del divisor y su asueto no se paga aparte.
- **El orden de las planillas no cambia lo que se paga (corrección de la revisión):**
  - Una planilla puede pagar, además de los asuetos de su período, los posteriores que cubren sus comisiones cuando una ordinaria ya aprobó esa fecha (también en la complementaria).
  - Al aprobar, si desde el cálculo se aprobó o anuló otra planilla de quienes ganan comisión, se repite la cuenta; si el asueto cambia, o esa otra pagó el de un mismo día, se rechaza (`asueto_de_comision_por_recalcular`).
  - Si hay un asueto, la persona ya estaba la semana anterior y no hay comisión aprobada de esa semana, se avisa (`comision_asueto_semana_anterior`). Cuenta en la contingencia como `comision_sin_asueto` hasta que otra planilla pague ese asueto.
- Avisos nuevos: sin días, pocos días (pide motivo al aprobar, en el mismo campo de las comisiones), pagado de más, mes sin terminar, posible anotación a mano y, en el finiquito, asuetos anteriores sin pagar. `comision_asueto_por_periodo` se quitó. «Sin días» también cuenta en la contingencia como `comision_sin_asueto`.
- Finiquito: la misma cuenta, cortada en la fecha de fin; su asueto y su sexta parte entran en los promedios. El ejemplo del dictamen da Q96.00 + Q16.00, y aguinaldo +Q9.33, Bono 14 +Q9.33 y vacaciones +Q2.35.
- El goce «con su sueldo» también se impide a quien tiene horas extra en la ventana y el promedio pasa de su sueldo.
- Migraciones `0236_plcomd_comisiones_pagadas` y `0237_plcomd_cambios_de_comisiones`: funciones `planilla.comisiones_y_asuetos_pagados`, `periodos_ordinarios_aprobados` y `con_comisiones_cambiadas`.

**Pendiente**

- Complemento de las vacaciones «con su sueldo» (punto 3 del dictamen): hecho en PL-COM-e, que quita el bloqueo.
- La complementaria o el finiquito no vuelven a calcular el asueto de comisiones pagadas antes si no traen una comisión ni el asueto cae en sus fechas; en el finiquito se avisan.
- El aviso de pocos días no sale si además se declaran los días.
- Los días declarados se validan contra el largo del período al anotar; contra lo posible, solo al calcular (se recortan sin aviso).
- Ajustar a mano una línea de comisión no recalcula su asueto.
- Liquidación complementaria de una comisión conocida después de aprobar el finiquito: sin modelar.
- Abogado: sueldo mensual, solo comisión liquidada por mes, divisor, mes ganado en lugar de la semana anterior y cotejo de artículos. Contador: IGSS, ISR y cuenta del asueto pagado en el finiquito.
- Recorrido en navegador de la ventana «Anotar comisión», los avisos y el motivo: hecho en PL-COM-e.

### PL-COM-e: cómo quedó (2026-12-31)

Punto 3 del dictamen laboral (`planes-2026-12-28/restos/PL-COM-d.md`) y dictamen contable en `planes-2026-12-28/restos/PL-COM-e.md`.

**Decisiones**

- Quien tiene sueldo fijo y goza «con su sueldo» cobra la diferencia entre el promedio (comisiones u horas extra) y el sueldo ya pagado de esos días, en una línea «Complemento de vacaciones» (`COMPL_VACACIONES`, naturaleza `vacaciones_gozadas`), enlazada al goce, sin cantidad, sin días y sin bonificación. Se redondea una sola vez.
- El sueldo ya pagado sale de las líneas de sueldo y bonificación voluntaria de los recibos aprobados que cubren esos días, con tope en el sueldo entero.
- Revisión: si algún día del goce se quedó sin sueldo en un recibo aprobado (la ordinaria se anuló), la planilla de vacaciones y el finiquito no se calculan ni se aprueban (`complemento_sin_sueldo_pagado`): el complemento saldría por el valor entero y la ordinaria rehecha pagaría otra vez ese sueldo.
- Al aprobar se vuelve a medir el complemento de cada goce de la planilla (de vacaciones o finiquito). Si ya no es el monto que se calculó (por ejemplo, la ordinaria de esos días se rehízo con otro sueldo), no se aprueba y se pide recalcular (`complemento_por_recalcular`). La línea guarda en `base` lo medido, así que un ajuste a mano del monto se respeta (CT-ORI-p, 2026-12-31).
- Sale en la planilla de vacaciones. El goce queda tomado por ella (`planilla_id`), así que se paga una sola vez y no se anula sin devolver su pago. Sin diferencia no hay recibo y el goce queda libre.
- Si la relación termina con el complemento pendiente, entra en el finiquito: cotiza al IGSS, cuenta en los promedios con las fechas del goce y no resta días otra vez.
- Se quitó el bloqueo `goce_sin_complemento_de_comision`, con su código y su mensaje: el complemento resuelve todos los casos que impedía. Al registrar el goce se avisa el monto (`goce_con_complemento`). Sigue exigiéndose el promedio cuando no hay comisiones que promediar y se paga en planilla.
- Los días de un goce «con su sueldo», con su sueldo, salen de la ventana de las vacaciones siguientes, como los de un goce en planilla.
- Avisos: revisar la retención de ISR (no se retiene aquí) y, en el finiquito, que incluye un complemento.
- Migración `0238_plcome_complemento_de_vacaciones`: `planilla.goces_por_completar` y `planilla.historial_para_finiquito` con el sueldo y los días de cada recibo.
- Prueba de control: «con su sueldo» más complemento da lo mismo que «en planilla» en los tres ejemplos.

**Pendiente**

- Ajuste de la provisión por el sueldo de los días gozados (GOCE-2), antes del cierre de 2027.
- La constancia del goce «con su sueldo» no menciona el complemento.
- La planilla ordinaria no avisa de un complemento sin pagar (el aviso `vacaciones_sin_pagar` es solo de los goces en planilla).
- Un complemento pagado en un finiquito no entra en el historial de un reingreso.
- Abogado externo: la parte de horas extra en aguinaldo y Bono 14. Contador: criterio escrito del IGSS sobre el mes y cotejo de artículos.

## 25. PL-DESC-a, hecho (2026-12-23)

Una migración (0112, `septimo_y_asueto_ya_pagados`). Motor en `planilla/dominio/calculo`: `dias-acreditados.ts`, `valor-del-asueto.ts`, `devengado.ts` y `avisos-del-descanso-pendiente.ts`.
Variable `planilla.septimo.permiso_con_goce_acredita` (cuenta y empresa, auditada, encendida).

Decisiones:

- **El permiso de varios días** se reparte en fechas seguidas desde la suya; los días de descanso posteriores al primero no gastan permiso. Tampoco gasta lo que ya cubre un asueto que la condición paga (medio día si es medio asueto). Un permiso de un día o menos se queda en su fecha.
- **Cambio de grupo de pago a media semana:** en la ordinaria, desde el inicio del período el asueto y el permiso solo acreditan si caen en un tramo de esa planilla. La complementaria cuenta además lo que una **ordinaria aprobada o pagada** de otro grupo cubrió; lo que sigue sin aprobar lo paga esa planilla. Los días ya pagados del séptimo se suman entre las ordinarias (la línea de una complementaria ya es la cuenta acumulada).
- **Grupos cuyas semanas empiezan otro día** (anclas en distinto día, p. ej. semanal en lunes y quincenal anclado el 1 de enero): su séptimo no se puede restar por semana. La complementaria **no cuenta**, desde el inicio de su período, lo trabajado, los complementos, los asuetos ni los permisos que una ordinaria aprobada de ese grupo cubrió, y avisa `septimo_de_grupo_con_otra_semana`. Así se compara solo con lo pagado con sus mismas semanas (jornal de Q150: Q50 + Q50 + Q25; antes pagaba Q75 en la tercera). La función de condiciones devuelve la fecha ancla del grupo (0112). Los días anteriores al período siguen contando, como en su ordinaria.
- **La condición de otra fecha** decide si el asueto y el permiso acreditan: la función `planilla.condiciones_de_otras_fechas` (0109) da las de la persona y marca las que cubrió una ordinaria aprobada. Con sueldo por mes o quincena no acreditan, tampoco en los días anteriores al período.
- **Lo ya pagado:** el séptimo se resta por semana, de cualquier grupo y período; el asueto, solo de las planillas del mismo grupo y período (lo paga quien tiene la fecha). La función comparaba con `planillas.desde` y `planillas.hasta` en vez de sus parámetros, así que el rango no se aplicaba: ahora van con el nombre de la función.
- Los asuetos se leen desde los mismos 14 días previos que las novedades.
- **El asueto trabajado** no entra en la base del séptimo (solo entra la parte acreditada): sigue como antes, hasta PL-ASU. **[Superado por §27 (2026-12-25): las horas con recargo sí entran en la base del séptimo (PE-4).]**
- **Piso del asueto:** `destajo_y_horas` cubre al destajista y a quien tuvo tareas u horas la semana anterior. Quien cobra sueldo semanal nunca se completa; solo se le avisa.
- **Mixto con «Sueldo ordinario»:** sin piso ni aviso de mínimo, porque el sueldo ya trae el asueto (PL-DESC-b).
- El mínimo de la fecha del asueto usa la actividad de la condición y el departamento de su localidad.
- Una complementaria de un período aprobado con la regla anterior paga la diferencia de séptimo y asueto de la semana que toca. Lo aprobado no se recalcula.
- Patronal del recibo de 5 días y asueto: Q112.08, no Q112.07. El recibo redondea IGSS, IRTRA e INTECAP por separado (94.38 + 8.85 + 8.85).

Pendientes:

- El **detalle del séptimo** («5 días trabajados y 1 asueto…») no se muestra: el recibo guarda los días acreditados y la base, no el desglose. Guardarlo pide una columna.
- El aviso de asueto al mínimo dice la fecha, sin las cifras del texto de la tabla (los avisos guardados no las llevan).
- El aviso de monto fijo sale solo si el mixto tiene asignado un salario de monto fijo. Un mixto con sueldo por semana, quincena o mes **sin** ese concepto no cobra el sueldo ni ve aviso (PL-DESC-b).
- El cálculo lee 14 días antes del período: un permiso con goce que haya empezado antes y siga en la primera semana no acredita.
- El permiso con goce de un destajista sin tarifa por día sigue sin pagarse, así que rebaja el séptimo (PL-DIA-14).
- `asueto_bajo_el_minimo` no cuenta como «bajo el mínimo» al aprobar ni en la contingencia: solo avisa.
- **Límites que no se corrigen**, por raros:
  - Recontratación en el mismo período y grupo: solo cuentan las fechas de la relación vigente.
  - El día de otro grupo se valora con la condición del tramo propio más cercano (jornal, mínimo y promedio del asueto).
  - La fiesta local es la de la localidad de la planilla: la de la otra localidad no se ve.
- **Cambio a un grupo de otra periodicidad con la semana partida entre dos períodos:** comprobado y corregido en PL-RANGO (§26).
- **Complementaria con un grupo de otra semana, resultado aproximado:** si ese grupo aún no pagó la semana de esos días (termina después de su período) y la persona ya no está en él para la planilla siguiente, el séptimo de esos días queda sin pagar: hasta Q25 por día con jornal de Q150 (Q21.06 con Q126.36). No paga de más; revisarlo por el aviso.
- **El choque de nombres `desde` y `hasta`** de `planilla.descontado_de_los_descuentos` y `planilla.dias_sin_documento_del_anio`: corregido en PL-RANGO (§26).

## 26. PL-RANGO, hecho (2026-12-23)

En una función SQL la columna gana al parámetro del mismo nombre y `planilla.planillas` tiene `desde` y `hasta`. Migración `0113_pl_rango_parametros_de_fechas`; firmas, permisos, `security definer` y `search_path` sin cambios.

Reproducido por la API (`pruebas-api/planilla-rangos-de-fechas.api.prueba.ts`):

| Caso | Antes | Ahora |
|---|---|---|
| Descuento de Q50 al mes en planilla semanal: semanas de marzo, marzo, abril, abril y mayo | Q50, 0, 0, 0, 0 | Q50, 0, Q50, 0, Q50 |
| Jornalero sin DPI, control de 8 días: 6 días pagados en 2026 y 6 en 2027 | Pide motivo al aprobar la de 2027 | Avisa solo al pasar de 8 dentro del año |
| Quincena que empieza el domingo que cierra la semana ya pagada por la semanal, jornal de Q150 | Séptimo otra vez: Q125 de más | No lo vuelve a pagar |

Decisiones:

- **Revisión de todas las funciones SQL y plpgsql de todos los esquemas:** la hace `core/base-datos/parametros-de-funciones.prueba.ts`, que falla si una función usa sin calificar un parámetro que se llama como una columna de lo que lee. Cambiaban el resultado las dos de arriba.
- `planilla.complementos_ya_pagados` tenía el mismo choque sin cambiar cifras (el cálculo solo mira las fechas que lee). Se calificó y quien la llama pide ahora también los 14 días previos: con solo el período, la corrección habría dejado de ver lo pagado antes.
- **Excepciones revisadas** (la lista solo puede encoger): `cultivos.asignado_vigente` (`origen` es la columna; la restricción de la tabla deja cada llave solo en la de su origen, así que la cifra es la misma) y `planilla.descuentos_que_se_devuelven_con_el_finiquito` (`descuentos` queda fuera de la subconsulta que lee `recibos`).
- La prueba lee el texto de la función: no ve SQL armado dentro de una cadena y rechaza `begin atomic`, que no podría revisar.
- **Séptimo en la ordinaria:** resta lo que otra planilla aprobada pagó de la semana que empezó antes de su período. No resta si la otra cubrió días hábiles de este período que esta no cuenta: restar podría pagar de menos.

Pendientes (pueden pagar el séptimo dos veces, hasta Q126.36 con jornal de Q126.36; revisar antes de aprobar):

- **La semanal sin aprobar** cuando se calcula la quincena: solo se resta lo aprobado o pagado. Calcular la quincena después de aprobar la semanal.
- **El cambio a media semana dentro del período de la quincena** (la quincena empezó antes del cambio): no se resta. El recibo lleva el aviso `septimo_entre_periodos`.
- **Grupos cuyas semanas empiezan otro día** (anclas en distinto día de la semana): no hay semana común que restar.
- El **asueto** no se duplica: lo paga quien tiene su fecha.
- Lo aprobado antes de este paso no se recalcula: un descuento mensual pudo retener de menos (su saldo sigue debiéndose) y la quincena pudo pagar el séptimo dos veces.

## 27. PL-ASU, hecho (2026-12-25)

Migraciones `0151` (clase `horas_en_descanso_o_asueto` y atención `pagada_con_recargo`) y `0152` (concepto `TRAB_DESCANSO`
en las empresas existentes y la verificación del día).

- **Lo anotado en El día:** `POST …/revisiones/:id/atender` con `{ atencion: 'pagada_con_recargo', motivo, horas? }` crea la
  novedad desde lo anotado. Sin `horas`, las de su jornada en la proporción que vino más las extra que no esperan en otra
  revisión.
- **Lo escrito a mano:** la clase nueva se admite en las novedades de una planilla en borrador y en `…/novedades/campo`, con
  el concepto de sistema.
- **Cifras con jornal de Q130:** 8 h son Q195.00 (caso 29); 5 h en una labor por hora de Q16 son Q121.88 (manda la hora del
  jornal, Q16.25); 100 cajas a Q2 son Q300.00. El día ya pagado no cambia y con seis días más el séptimo pasa de Q130.00 a
  Q162.50.

Decisiones:

- **La hora** es la mayor entre lo ganado ese día a precio ordinario por hora, la del jornal o sueldo y la mínima; se guarda
  como precio de la novedad y el motor le pone el recargo. A destajo sale lo producido más su mitad. Lo que se suma al día va
  encima de la hora.
- **Cada hora una vez:** aquí se valoran y se pagan las de la jornada y las extra que no esperan en otra revisión; de una
  labor por hora, solo esas. A destajo, lo producido ya trae las extra: en descanso o asueto no se piden aparte (salvo que el
  día mezcle la tarea con labores por día o por hora).
- **No cuenta como día ni da otra bonificación.** Entra en la base del séptimo de su semana (PE-4).
- **Sin pagar dos veces:** una revisión ya atendida (también «Se pagó aparte») no se vuelve a atender; lo escrito a mano se
  rechaza si ya está en El día o ya está anotado; y «Pagar con recargo» se rechaza si ya está escrito a mano.
- **Sin día común encima:** las horas con recargo se rechazan si la fecha ya tiene días (a mano, de una jornada de cuadrilla
  o de El día), y los días (o una jornada) se rechazan si ya tiene horas con recargo; en un medio asueto cabe la mañana. Las
  horas con recargo cuentan para la jornada total máxima (migración `0153`).
- **Planillas aprobadas:** no cambian. La novedad queda pendiente y, si su fecha ya la cubre una aprobada, entra con la
  complementaria.
- **Cultivos:** el costo estimado lo lleva como lo pagado aparte; el real se reparte entre las labores según su parte.
- El libro de salarios suma estas horas en las extraordinarias y el recibo las detalla como «hora con recargo».
- **Día de descanso cuando rota y recargo del destajo:** el abogado no los ha confirmado (§18, pregunta 4). Se programó la
  recomendación: el último día de su semana o el que sigue a seis trabajados; lo producido más la mitad.

Pendientes:

- **Abogado:** confirmar lo anterior; y quien solo trabaja el último día de la semana cobra las horas con recargo sin contar
  día, séptimo ni bonificación por ese trabajo.
- **Medio asueto (24 y 31 de diciembre):** «Pagar con recargo» lo rechaza porque la mañana es día común; se paga con «Se pagó
  aparte» (la mañana más la tarde con recargo).
- **Más de 12 horas, labor peligrosa o extra con tarea en un descanso:** su revisión de horas sigue saliendo con «Se pagó
  aparte».
- Se atiende persona por persona; no hay «pagar a todos».
- `planilla.recargos.hora_extra_pct` (que la empresa pague más del 50 %, §23.3 de Planilla) no se programó: rige el
  parámetro de ley.

### 27.1 Pantallas (2026-12-25)

- **El caporal no cambia nada:** anota quién vino y qué hizo; al guardar, el aviso del servidor le dice que se paga con
  recargo y que lo revisa la oficina.
- **Pendientes de la planilla, «Atender»:** en descanso o asueto viene elegido «Pagar con recargo», sin nada obligatorio. Las
  horas en blanco son las anotadas; el motivo en blanco queda «Trabajó en día de descanso o asueto.». Sigue «Se pagó aparte».
- **Novedades de la planilla, «Trabajo en descanso o asueto»:** lo que no pasó por El día se anota a varias personas a la vez
  (día, horas y quiénes), en planillas en borrador que no sean finiquito. Va una solicitud por persona: si el servidor
  rechaza a alguien, se dice a quién y por qué, queda marcado y las demás quedan anotadas. Pide
  `planilla.planillas.calcular` y ver conceptos.
- **Antes de aprobar:** la ventana «Aprobar» lista persona, día, horas, precio de la hora, recargo en quetzales y total, con
  la suma. El recibo en pantalla lo explica en su línea; el PDF ya decía «hora con recargo».
- El recargo mostrado es lo que la línea paga sobre horas por precio: la pantalla no fija el 50 %. En una línea ajustada a
  mano no se muestra. Sin permiso de ver novedades no sale el día.

Pendientes de las pantallas:

- Sin «pagar a todos» en los pendientes: se atiende persona por persona (dos toques cada una).
- Lo pagado con «Se pagó aparte» es un monto y no entra en la lista de la ventana «Aprobar».
- Falta verlo en la aplicación (celular, modo oscuro y una planilla con domingo trabajado).

### 27.2 PL-ASU-QA (2026-12-25), con el dictamen del agrónomo

Migración `0158` (solo `planilla.registros_antes_de`). Sin permisos ni rutas nuevas.

- **Antes de marcar:** una franja arriba de «¿Quién vino?» dice asueto (con su nombre), descanso o medio asueto cuando vale
  para toda la lista; si no, se dice en la fila de cada quien. Lo decide el servidor (`descanso` y `asueto` por persona en la
  pantalla), nunca la pantalla por ser domingo.
- **En descanso o asueto entero la lista viene sin marcar** (en medio asueto, marcada). Un toque es «Vino»; la fila abierta
  ofrece «Vino», «Medio día» y «No vino»; «Marcar a todos» marca a los de la cuadrilla; el medio día no pregunta la causa (va
  «acordado»); las labores se proponen sin gente y la barra dice cuántos quedan sin anotar.
- **En los pendientes de la planilla**, una tarjeta por día y cuadrilla (dos personas o más) con «Pagar con recargo a las N»
  y «Ver nombres». La ventana trae a todas marcadas; va una solicitud por persona y en fila, con su rastro; al final dice
  quiénes quedaron, a quién no y por qué, y «Calcule de nuevo la planilla» si ya estaba calculada. Las otras causas siguen
  una por una.
- **Oficina sin permiso de editar días** lee quién lo resuelve; **no se le agregaron permisos al rol** (se descarta la
  propuesta de darle `planilla.dias-de-cuadrilla.editar`). El mensaje de la ventana manual dice que se paga desde los
  pendientes y quién lo hace.
- Quien puede atender y además aprobar lee, antes de confirmar, que otra persona tendrá que aprobar (no sale si la empresa
  permite `misma_persona`).
- La ventana manual no acepta fechas futuras (servidor y pantalla).
- La lista sin marcar es fija, no configurable; no se anota quién mandó a trabajar (recomendaciones del agrónomo, por
  confirmar por el `representante-del-usuario`).

Pendientes, con salida manual:

- **Respuesta del representante del usuario (2026-12-25): quién atiende el recargo de asueto.** Oficina atiende y calcula;
  la dueña aprueba. El rol Oficina de la finca, en la demo y en el alta, recibe `planilla.dias-de-cuadrilla.editar`;
  reemplaza lo descartado arriba. El caporal no atiende. Sin oficina, atiende el dueño con
  `planilla.aprobacion.misma_persona`. No se tocan los roles de otras empresas (hecho en DETALLES-QA).
- Medio asueto trabajado por la tarde: sigue con «Se pagó aparte», uno por uno. Horas sobre el máximo, labor peligrosa y
  extra con tarea en descanso: igual que antes.
- «Vino unas horas» (PL-DIA-19) y el recargo automático de la tarde del 24 y el 31.
- Persona nueva dada de alta desde el día: entra marcada y sin la nota de descanso.
- **Abogado:** cuál es el descanso cuando rota; quien se comprometió a llegar en asueto y no llegó no queda con falta desde
  esta pantalla.
- Falta verlo en la aplicación (celular, modo oscuro y un 25 de diciembre con una cuadrilla grande).

## 28. PL-DIA-12 y PL-DIA-19 (parte corta), hechos (2026-12-25)

Sin migraciones, sin permisos nuevos (la base ya admitía `no_le_tocaba` y las horas).

**«Vino unas horas» y «Hoy no le tocaba».** Se eligen en el nombre de cada persona.

- Las horas son **menos** que su jornada y van solas: sin «Medio día» ni horas extra. Su parte del día es horas ÷ jornada;
  se pregunta el porqué igual que en el medio día (§6.4), y con lluvia u orden de la empresa se paga el día entero.
- El pago por día **no** va en medios días: se paga la proporción, repartida entre sus labores como en §6.2.
- «Hoy no le tocaba» no crea novedad, ni falta, ni sale en «Faltas por clasificar»; no quita séptimo por falta.

**Faltas por clasificar** (`/planilla/faltas`, `GET …/dias-de-cuadrilla/faltas`; la pantalla pide
`planilla.novedades.crear` y `planilla.dias-de-cuadrilla.ver`). Lista «Faltó» y «Pidió permiso» de días vigentes sin una
ausencia que cubra la fecha; quien vino ese día con otra cuadrilla no sale. Se elige el motivo y se registra la ausencia de
un día como novedad sin planilla. La ficha de la planilla dice cuántas esperan en su período y grupo.

La pantalla dice cuándo no es falta: «Hoy no le tocaba» es solo para quien tenía descanso o para el eventual que no se
llamó. A quien es de planta y la empresa no le dio trabajo, el día se le paga (CT art. 61 g, falta cotejar con el Diario
de Centro América): se registra como «Permiso con goce de sueldo». Si cobra por tarea y no tiene jornal pactado, ese
motivo puede quedar sin tarifa (`permiso_con_goce_sin_tarifa`) y la oficina le paga el día como monto, no menos del
mínimo.

**Reportes** (en «Reportes de planilla», imprimen y exportan).

- «Trabajo por día»: fecha, cuadrilla, persona, labor, lugar, forma, días, horas, horas extra y cantidad. Lo que las
  labores no cubren del día sale en una fila «Sin labor», así los días de cada persona suman su asistencia; las horas
  extra escritas aparte salen una sola vez, en la labor de mayor parte. El importe es el **estimado**
  al anotar (pago directo) y solo sale con `planilla.montos.ver`.
- «Quién necesitó complemento»: las líneas de complemento de las planillas calculadas, aprobadas o pagadas, con la labor
  de ese día.

**Hoja semanal en blanco** (`/planilla/dia/hoja`, enlace desde El día): la gente que la pantalla propone hoy, en su orden,
de lunes a domingo y con renglones libres. Se imprime acostada, con el navegador, y no lleva dinero. Junto a la marca de
cada día se anota el número de la labor y cuánto hizo («V 2-45»); abajo van 10 renglones numerados con labor, lugar y
unidad.

Decisiones:

- El aviso de faltas es de la pantalla de la planilla; no se guarda como advertencia del cálculo.
- «Faltas por clasificar» tiene entrada de menú propia en Operación, solo para quien puede anotar novedades.

Pendientes, con salida manual:

- **Dos fincas en un día:** no se programó.
- «Unas horas» de menos de medio día con una labor por día **y** otra por tarea: se rechaza; se quita una y la anota la
  oficina.
- Una suspensión o un permiso de varios días se anota en Novedades con todos sus días (desde la lista se registra uno).
- La lista de faltas trae las 500 más antiguas.
- A quien «no le tocaba» la propuesta del día siguiente lo trae otra vez marcado como presente.
- La hoja no trae lo ya anotado de la semana: es para escribir a mano.
- Falta verlo en la aplicación (celular, modo oscuro e impresión).

## 29. ALTA-CAMPO, hecho (2026-12-26)

Lo que encontró la prueba del alta de la primera finca en la parte de campo. Sin migraciones ni permisos nuevos.

> **Respuesta del representante del usuario (2026-12-26): hallazgos del alta.** Con Cultivos activo y los jornales saliendo de Planilla, toda labor nueva responde «¿En qué se trabaja?»: en una siembra (se enlaza), para toda la finca o no es del campo. Las enlazadas guardan «Trabajo común del campo», así que lo anotado sin siembra se reparte (lo confirma `contador-guatemala`). El caporal no enlaza nada. Las labores sin responder se avisan al calcular y al aprobar, sin bloquear. Los días sin anotar se avisan una vez por planilla, por cuadrilla y persona; aprobar así pide un solo motivo, que cada empresa puede apagar, pero la lista queda siempre en la auditoría. Un día en blanco nunca se llama «falta». Una localidad sin departamento permite calcular, pero no aprobar, y eso es fijo porque el salario mínimo es de ley; no cambia P-12, que trata de quien paga menos a sabiendas. Si falta la cifra del mínimo de una fecha, se pide motivo. Oficina suma `planilla.labores.crear` y `planilla.dias-de-cuadrilla.crear` (100 permisos): crea la labor con su precio y corrige o completa el día; sigue sin aprobar. La caja sin bodega no se asigna sola: el mensaje dice quién la arregla y la hoja lo pide antes de vender. La hoja de alta se reescribe en el orden real, con quién hace cada paso y una prueba de salida. Principios: el día de pago no se detiene por algo dudoso, se bloquea solo donde alguien cobraría de menos sin que nadie lo sepa, y el caporal anota en minutos. El dueño puede revertirlo.

Configuración nueva (empresa e instalación): `planilla.aprobacion.exigir_motivo_dias_sin_anotar` (sí, auditada) y
`planilla.dias.semanas_para_avisar_fin_de_semana` (4; 0 a 12). Rutas nuevas: `GET /planilla/labores/en-cultivos`,
`GET /planilla/planillas/:planillaId/revision` y `GET /planilla/dias-de-cuadrilla/sin-anotar`. Orden nueva del mediador:
`cultivos.enlaces_con_planilla`. Prueba de punta a punta: `pruebas-api/planilla-alta-campo.api.prueba.ts`.

Decisiones:

- La pregunta es obligatoria en la pantalla. El servidor acepta una labor sin responder (las que ya existen) y la lista
  la marca.
- Una labor ya enlazada muestra con cuál, sin cambiarla. «Traer de Cultivos» crea las nuevas con
  trabajo común solo si los jornales salen de Planilla; si se llevan en Cultivos quedan sin destino, para que el mismo
  trabajo no llegue también a la bolsa.
- No hay tabla de quién es de cada cuadrilla, y se decide por fecha: entre las que rigen ese día, aquella con la que más
  ha venido; si con ninguna, la única de su finca. Así, cerrar una cuadrilla no calla los días siguientes de su gente. Si
  no se puede saber y es de planta sin sueldo fijo, sale por persona, sin cuadrilla (entra en el motivo y en la
  auditoría); no se le esperan fines de semana ni días anteriores a la primera cuadrilla de su finca. Quien tiene días en
  blanco de dos cuadrillas sale una vez por cada una.
- Se miran las cuadrillas propias que existían en el período, también las cerradas con días anotados, y no se esperan
  fechas de una cuadrilla fuera de su vigencia. El día es de la cuadrilla si no tiene día anotado y a alguien de ella le queda en blanco.
- Las horas extra o nocturnas escritas en Novedades no dan el día por anotado.
- Solo se revisa la planilla ordinaria. «Nadie trabajó» cuenta como anotado. «Temporal o eventual» es todo contrato que
  no sea por tiempo indefinido, también el de obra.
- «Registrar ausencia» devuelve la planilla a borrador (preguntando) y abre la captura de novedades. Los botones están en
  la ficha; la ventana de aprobar solo muestra los avisos.
- Sin Ganadería, el destino dice «Otra producción». Los textos que nombran a Cultivos están en `traer-de-cultivos.ts`,
  que la prueba de módulos nombrados ya exceptúa.
- Las pruebas anteriores que anotan semanas a medias apagan el motivo o lo mandan.

Pendientes antes de unir o con salida manual:

- `contador-guatemala` confirma «Trabajo común del campo» en las labores enlazadas.
- `abogado-laboral-guatemala` revisa los textos de los días sin anotar.
- `agronomo-guatemala` mira la pregunta y la línea del caporal en pantalla. Falta verlo todo en el navegador.
- Se anotan sin programar: el botón «No se trabajó» para toda la cuadrilla (lo cubre el motivo); «Sin anotar: {fechas}»
  en el recibo impreso; «Falta la mano de obra» en Cosechas y Costos; el aviso de «No agrícola» por persona; enlazar dos
  labores de Planilla con una de Cultivos; desenlazar una labor desde su ventana.
- Quien aprueba sin ver a alguien (otra localidad) no lo ve en el aviso.
- Si en el período ya no queda ninguna cuadrilla del grupo (todas cerradas antes de que empezara), no se avisa nada.
- Oficina no tiene `planilla.labores.editar`: responde al crear; las labores que ya existen las contesta el dueño.

## 30. ALTA-HOJA, hecho (2026-12-26)

Sin migraciones, permisos ni rutas nuevas. La hoja de alta quedó en `lista-primer-cliente-finca.md`, «Orden de la carga».

Decisiones:

- **Caja sin bodega:** no se asigna sola. La venta, el Mostrador, «Por descargar» y el error del servidor dicen quién la
  arregla.
- **Fecha de pago:** la ficha y la hoja «Datos» del Excel dicen «Pago previsto» y, con la planilla pagada, «Pagada el» o
  «Última entrega». La entrega es la del pago; en el efectivo de un retiro, el día en que la persona lo recibió (sin
  recibirlo no cuenta). Los recibos no cambian.
- El reporte del costo de la mano de obra nombra los destinos.
- «Nuevo pago» sale en el menú solo a quien puede pagar de alguna forma; el inicio de la contabilidad dice qué permiso
  falta, con la descripción que se ve al armar el rol.
- El paso de «Traer las labores de Cultivos» de la guía de alta cruza dos módulos: está en
  `cliente/src/modulos/pasos-de-alta.ts`.
- **Método de costeo (revisión):** se elige en el paso 7 de la hoja. Si no, el primer movimiento (la cosecha de la prueba
  de salida) fija el de la instalación, y anularlo no lo suelta.
- **Hoja, distinto del texto del representante:** la bodega y el grupo de pago no existen cuando se crean los usuarios,
  así que sus «Accesos» van en los pasos 7 y 12.

Pendientes:

- El rol Oficina de la hoja (100 permisos) pide los dos permisos que ALTA-CAMPO suma también a la demo.
- Falta verlo en la aplicación.
- Anotado por el representante, sin programar: «No se trabajó» para toda la cuadrilla, «Sin anotar» en el recibo impreso,
  «Falta la mano de obra» en Cosechas y Costos, confirmar «No agrícola» por persona y enlazar dos labores de Planilla con
  una de Cultivos.

## 31. COSTO-ANULADO, hecho (2026-12-26)

Del segundo ensayo del alta, con dictamen del contador. Sin cambios de datos ni de partidas (dos
migraciones, solo de funciones), y sin preguntas para el dueño.

**Dos fechas, dos preguntas (decisión del contador).**

- *Saldo contable a una fecha* (informes y cuadre con el Mayor): el cargo y su reversa cuentan cada uno en su fecha.
- *Costo para decidir* (costear una cosecha, registrar una pérdida, ofrecer la bolsa): lo anulado vale cero en todo corte.
  La reversa cuenta en la fecha contable de su cargo (`consultas-para-costear.drizzle.ts`); la bolsa deja fuera los
  cargos de planilla con reversa (`bolsa-de-la-localidad.drizzle.ts`). El tope con el saldo total se conserva.

Con el ejemplo del ensayo, una cosecha anterior a la anulación vale Q2,000.00 (antes Q1,944.22) y una pérdida del 50 %,
Q4,000.00 (antes Q4,278.90).

**Cuadre de la bolsa** (Cultivos `0086`). Una asignación, depreciación o reparto anulado sigue en el auxiliar de los
cortes anteriores a su anulación, como en el Mayor. Lo anterior al inicio de la empresa cuenta solo si está vigente.

**No se aprueba con un destino viejo** (Planilla `0168`, `planilla.destinos_del_reparto`). Si lo trabajado sin siembra
quedó repartido a un destino distinto del que daría hoy la labor (se enlazó, cambió de destino o se apagó el módulo), la
aprobación responde `dias_sin_calcular` nombrando la labor. Cambiar el nombre o el precio no lo pide. Lo ya aprobado no
se toca.

**Labores sin destino.** Con los jornales saliendo de Planilla, «Traer de Cultivos» pone «Trabajo común del campo» a
toda labor enlazada y vacía, también a las ya enlazadas, con su auditoría, si quien trae puede editar
labores (con solo crear, trae y enlaza, pero no cambia las que ya existían); un destino escogido se respeta. La revisión de
la planilla vuelve a avisar las enlazadas sin destino.

**Qué hacer con una cosecha ya costeada.** No se recalcula sola: lo que faltó sigue en proceso y lo absorben las cosechas
siguientes o el cierre. Si el monto importa, el mes está abierto y nada salió de bodega, se anula y se registra otra vez
con la misma fecha. Si la cifra mala cruzó un cierre anual y es material, el contador la trata como error de un período
anterior. Las cosechas de la demo que lo sufran se rehacen.

**Pendientes (casos raros, con salida manual; no se programan).**

- El ajuste de una división causado por una reversa lleva la fecha de hoy y no es reversa: el corte para costear queda
  corto; el cierre lo compensa.
- Una pérdida anulada en otro mes y una cosecha con fecha intermedia: el saldo contable de ese corte puede verse negativo.
- Pasar una labor de «Administración» a «sin destino» después de calcular no se detecta.
- Lo aprobado con la labor sin destino queda en el gasto: si importa y no está pagado, se anula y se rehace; no usar una
  partida manual a la bolsa, porque el auxiliar no la ve.

## Respuesta del representante del usuario (2026-12-26): «Traer de Cultivos»

Con solo «crear labores», trae y enlaza. Dar destino a labores que ya existían pide «editar». Así está programado
(§31, «Labores sin destino»).

El dueño puede cambiarlas.
