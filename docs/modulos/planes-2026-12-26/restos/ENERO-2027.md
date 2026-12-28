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
- **No se tocó** (abogado laboral): las vacaciones no corrigen los días suspendidos (en el caso 6 el diario sale en Q49.78 y
  no en Q149.33).

**Comprobado.** Unitarias y de API de Planilla, `core/base-datos` y los 62 archivos de API de finiquito, prestaciones,
cálculo, recibos, vacaciones y complementarias: 3,044 pasan y 1 se salta. La demo completa con el reloj en el 4 de enero de
2027: 175 de 175.
