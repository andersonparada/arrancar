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
