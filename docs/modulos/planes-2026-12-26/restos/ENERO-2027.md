# ENERO-1: el sistema con el reloj en enero de 2027

## (A) y (B) La demo se detenía al aprobar la planilla del aguinaldo

**Respuesta: la demo pagaba bien; faltaba tolerancia.** El 30 de noviembre lo ganado ese día (lo que suma la demo) y 1/7 de
la semana (lo que suma el sistema) difieren en Q1.50 y Q1.04 por persona. Se programó la tolerancia del representante
(«ENERO-1 hecho» en `diseno-planilla.md`). La demo no cambió: ni montos ni motivo, así que ninguna cifra de la hoja ni de
los guiones se movió. Carga entera con el reloj en el 4 de enero de 2027 (175 de 175).

**El sistema sí calculaba de menos en otro caso** (contador, punto 1c): la semana en que se entra o se sale. Se corrigió,
con la prueba `semana-de-la-relacion.prueba.ts`. Cambiaron las cifras de dos pruebas de finiquito que medían el error: una
persona que sale un viernes cobra la semana entera y no 5/7 (liquidación de Q95.22 a Q133.31).

## (C) Seis pruebas y dos archivos que fallaban con el reloj en enero

**Respuesta: en todos era la prueba. No se halló un error del sistema al cambiar de año.**

| Fallo | Causa | Arreglo |
|---|---|---|
| Archivos `cuentas-por-pagar-pagos-con-lo-guardado-contabilidad` y `planilla-pagos-candado-del-guardado` | El auxiliar fijaba el inicio de la empresa en el 1 de enero del reloj de la máquina (2027), y la prueba vende en diciembre de 2026 con reloj de mentira. Rechazarlo es correcto | `contabilidad-de-ventas.ts` toma el año del reloj de la prueba al llamar |
| `contabilidad-hechos-dinero-guardado` (3 pruebas) | La misma: la primera venta se rechazaba y las otras dos quedaban sin saldos | El mismo |
| `contabilidad-correccion-por-el-origen`, H4 | «Hace 4 días» caía en 2026. El faltante sí se contabilizó; el soporte llega en 2027 y el sistema no pasa un gasto de un ejercicio a otro: deja `sin_partida` con el aviso `soporte_de_ejercicio_anterior` | El faltante se fecha dentro del ejercicio en curso |
| `contabilidad-hechos-inventarios-notas-saldo` (2 pruebas) | Inicio y notas con fecha fija de 2025 y 2026: en 2027 la partida de la nota queda en el ejercicio anterior y la rebaja va a «Ajustes de ejercicios anteriores», rol que la prueba no enlazaba (`falta_enlace`) | Fechas relativas al año en curso, y una prueba nueva del otro camino |

**Saldos de resultados y `falta_enlace`.** El hecho del 31 de diciembre registrado en enero se contabiliza. El de
`falta_enlace` queda pendiente, y al enlazar la cuenta y volver a procesar sale su partida (lo comprueba la prueba nueva).

**Comprobado** con el reloj de hoy (28-12-2026), el 4 de enero y el 1 de marzo de 2027: los archivos tocados, 150 de 150 en
cada fecha.

## Anotado para quien lo use

- En enero, la primera corrección sobre algo contabilizado el año anterior pide el rol «Ajustes de ejercicios anteriores».
  Las cuentas sugeridas lo traen (3.1.07); una empresa con su propio catálogo debe enlazarlo.

# ENERO-2: quien se va y vuelve, y quien queda suspendido a destajo

Dictamen del contador sobre ENERO-1: tres casos que seguían mal. Los tres se reprodujeron antes de corregir
(`finiquito-de-quien-vuelve.prueba.ts`; con el código anterior fallan cinco pruebas, C con Q221.43).

| Caso | Antes | Ahora |
|---|---|---|
| C. Destajo de Q600, entra el jueves 24-jun-2027, suspendido hasta que sale el 31-jul | Bono 14 de Q221.43 (dividía entre 7) | Q387.50 (entre sus 4 días) |
| B. Se va el martes y vuelve el jueves, un recibo de Q746.67; antigüedad conservada | La primera contaba Q0.00 | La primera Q298.67; la segunda, los Q746.67 (resta lo pagado) |
| B. Igual, antigüedad cortada | Primera Q213.33, segunda Q746.67 | Primera Q298.67, segunda Q448.00 |
| A. Dos recibos, antigüedad cortada | Los Q448.00 de la primera entraban en la segunda | Cada finiquito solo lo suyo |

**Cómo.** El recibo guarda, **al calcularse**, los días de cada relación que pagó (`planilla.recibos.tramos_cubiertos`), solo
si no son únicamente los de la relación a cuyo nombre queda. La ordinaria anota todas las relaciones del grupo en el
período; la complementaria, las que tienen una novedad suya. El recibo no cambia de número. La única cuenta de los días está
en `promedios.ts` (`diasGanados`): finiquito, lo que corresponde de la prestación (revisión, captura y Excel), vacaciones y
el último salario de C la usan.

**Destajo suspendido a media semana.** Si la suspensión empieza dentro de la semana del último recibo, esos días tampoco
dividen: Q600 de lunes a miércoles y suspendido desde el jueves da Bono 14 de Q516.67 (antes Q221.43). Si no queda ningún
día sin suspender, se divide entre los ganados.

**Por qué no se deduce al leer** («si otra relación no tiene recibo propio, se reparte»): si la semana se calculó antes de
que la persona volviera y la segunda aún no tiene recibo aprobado, se le habría quitado a la primera una parte de algo que
solo ella ganó. Guardado al calcular, no depende del orden ni de lo que pase después con las relaciones.

**Migración.** La `0189`, sin publicar, se rehízo como `0189_enero2_historial_con_relaciones` (columna y función). Una base
de desarrollo con la anterior aplicada hay que volver a crearla.

**Límites.**
- El reparto es por días calendario de cada relación dentro del período, como estaban al calcular: si la segunda **seguía
  vigente**, sus días llegan al final del período (en B pesa 4 de 6 y la primera 2 de 6, Q248.89). Las cifras de Q298.67 son
  con la segunda terminada antes de calcular. Si termina después, conserva su peso (Q497.78) y se reparte entre los días que
  sí duró: se cuenta todo y una sola vez.
- Un recibo aprobado antes de este cambio queda como solo de su relación (no hay clientes todavía).
- La provisión no cambió: la de la semana compartida queda en la relación a cuyo nombre está el recibo.
- **Lo corrigió ENERO-3** (abogado laboral): las vacaciones no corregían los días suspendidos (en el caso 6 el diario sale en Q49.78 y
  no en Q149.33).

**Comprobado.** Unitarias y de API de Planilla, `core/base-datos` y los 62 archivos de API de finiquito, prestaciones,
cálculo, recibos, vacaciones y complementarias: 3,044 pasan y 1 se salta. La demo completa con el reloj en el 4 de enero de
2027: 175 de 175.

# ENERO-3: vacaciones del finiquito con días suspendidos

Dictamen del abogado laboral: los días suspendidos no deben bajar el salario diario de las vacaciones (CT arts. 65, 66 b,
134 y 17; certeza media-alta, sin jurisprudencia). Los dos ejemplos se reprodujeron antes de corregir.

| Caso (jornal Q128) | Antes | Ahora |
|---|---|---|
| Tres días de relación, dos suspendidos | Q49.78 al día | Q149.33 |
| Tres semanas suspendido de trece | Q99.56 al día (15 días: Q1,493.33) | Q129.42 (Q1,941.33) |

**Regla** (`dominio/calculo/finiquito/salario-de-vacaciones.ts`): `(Σ recibos × D ÷ (D − S)) ÷ meses de la ventana ÷ 30`.

- D son los días de relación en la ventana y S los suspendidos, contados con `diasSuspendidos`, la misma cuenta de
  aguinaldo y Bono 14 (con o sin IGSS, con el descanso de las semanas sin ningún día pagado).
- Con D = S, el último salario ordinario mensual ÷ 30 (con aviso `periodo_completo_suspendido`).
- Con saldo inicial, el factor va solo sobre los recibos posteriores al corte. Si ese tramo quedó todo suspendido, vale en
  él el salario ordinario. El promedio declarado no se toca.
- Se corrige también a sueldo fijo, en el promedio (con «el mayor» y con `promedio_para_todos`) y en lo extraordinario.
- **A sueldo fijo S es solo lo que la planilla rebajó** (corregido en la revisión): sin el primer día de cada incapacidad del
  IGSS, que lo paga el patrono, y sin el descanso, salvo que se haya anotado. Antes, un día de IGSS en lunes subía el diario de
  Q120.00 a Q122.67, y cuatro de un día a Q131.43. Vale también para aguinaldo y Bono 14 de quien cobra sueldo por semana.
- **El recibo que cruza el borde de la ventana se reparte entre sus días con salario**, con el mismo conjunto de fechas que S
  (corregido en la revisión). Antes, sueldo de Q3,600 mensual y suspensión del 16 al 30 de abril daba Q133.47; ahora Q120.00.
  Vale también para los recibos de dos relaciones y para el borde de los períodos de aguinaldo y Bono 14.
- Las faltas y los permisos sin goce no se corrigen. Los días de derecho no cambian.

**Foto, constancia y pantalla.** El cómputo de vacaciones guarda `diasSuspendidos` y `diasDeLaVentana`; el visible lleva
`diasSuspendidos` y `diasDelPromedio`. La pantalla pone la fila «Días suspendidos» con una frase, y la constancia la
cuenta. Aguinaldo y Bono 14 no la mostraban todavía (quedaba para PL-20c): se muestra igual en las tres. El texto de la
constancia pasa a la **versión 3**; lo emitido con la 1 o la 2 se reimprime igual. Sin permisos ni rutas.

**Lo aprobado no cambia.** Un finiquito en borrador toma la regla al volver a calcularlo.

**Migración `0190`.** `planilla.ausencias_para_finiquito` devuelve además cuál suspensión es del IGSS.

## Pendiente antes del primer finiquito: gozar vacaciones dentro de la ventana (confirmado, NO corregido)

El pago de las vacaciones gozadas no entra en la base de vacaciones (`vacaciones_gozadas`, `afectaVacaciones: false`) y
los días del goce siguen contando en la ventana. Reproducido con la planilla real, con una prueba temporal: dos semanas
del 2 al 13 de marzo de 2026, con Q1,750 cada una.

| Segunda semana | Base de la ventana | Diario | Vacaciones a pagar |
|---|---|---|---|
| Trabajada | Q3,500.00 | Q291.67 | Q143.84 |
| Gozada (novedad de monto de Q1,750 en «Vacaciones gozadas») | Q1,750.00 | Q145.83 | Q71.92 |

Con las cifras del dictamen (trece semanas a Q896, dos de ellas gozadas) la misma regla daría Q109.51 en vez de Q129.42:
Q298.67 menos en 15 días (cuenta a mano, no reproducida). El aguinaldo y el Bono 14 sí incluyen ese pago.

En la misma prueba, la novedad de monto no admite cantidad («Un monto único no lleva cantidad») y los días gozados
quedaron en 0.00, así que no se restaron del derecho: el finiquito los vuelve a pagar (hasta 15 × Q129.42 = Q1,941.33).

**Dictamen de la revisión (abogado laboral, certeza media-alta): es un paso propio.** Programar la novedad de goce (B3) con
fecha y días; los días gozados, con sus descansos, salen de la ventana como los suspendidos (`Σ × D ÷ (D − S − G)`; sin
ningún día, el último salario ordinario) y se restan del derecho. No basta con poner `afectaVacaciones` en `vacaciones_gozadas`:
esa marca es también la base de la provisión (lo valida el contador) y no anota los días. **Mientras tanto** se ajusta a mano,
con motivo, la línea de vacaciones de quien haya gozado; el aviso `vacaciones_gozadas_sin_dias` ahora dice eso.

## Anotado

- **Art. 69 (no despedir sin justa causa a quien está suspendido): no existe el aviso.** Ni la terminación
  (`terminar-relacion.ts`, `VentanaDeTerminacion.vue`) ni el finiquito miran las suspensiones; solo hay reglas de
  protección por embarazo y lactancia.
- Con fin el último día de un mes de 30 días o de febrero, la ventana de 3 meses empieza el último día del mes anterior al
  tercero (fin 30 de junio: desde el 31 de marzo, 92 días) y se divide entre 3. Es anterior a este paso; para el abogado.
