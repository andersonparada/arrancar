# Dictamen del contador: §23 Finiquito (PL-FT) y continuidad de la antigüedad

_Agente `contador-guatemala`, 2026-12-09. Lo incorpora `diseno-planilla.md` §23.7._

Archivo revisado: `docs/modulos/diseno-planilla.md` (§22.12, §22.13, §23), cotejado con
`docs/modulos/dictamen-laboral-planilla-2026-12-09.md` (§5 y §6).

**Veredicto: correcto con ajustes.** Hay 6 cosas que corregir (C-1 a C-6). Ninguna obliga a rehacer el diseño. Los casos de referencia cuadran, pero el Caso 2 tiene que dejar escrito un supuesto (ver C-1).

Cómo leer cada fila: **[Ley]** es texto legal que leí. **[Práctica]** es criterio profesional o de MINTRAB. **[Opinión]** es mi recomendación.

---

## 1. Fuentes leídas

| Fuente | Artículos usados | Enlace |
|---|---|---|
| Código de Trabajo (Decreto 1441) | 23, 25, 26, 27, 28, 67, 82, 84, 86, 87, 93, 96, 97, 99, 126, 127, 129, 130 a 138 | https://auditoria.usac.edu.gt/wp-content/uploads/2014/10/codigodetrabajo.pdf |
| Decreto 42-92 (Bono 14) | 1 a 6 | https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf |
| IGSS, Acuerdo 1421 de Junta Directiva (Reglamento sobre recaudación, DCA 29-10-2018) | 4 | https://gt.vlex.com/vid/acuerdo-no-1421-reglamento-743853353 |
| Decreto 76-78 (aguinaldo) | **No conseguí el texto primario.** Me apoyo en fuentes secundarias: promedio × días ÷ 365, proporcional al terminar, 50 % en diciembre y 50 % en enero | https://www.prensalibre.com/economia/cuando-pagan-el-aguinaldo-guatemala-2024-y-como-se-calcula/ ; ficha NATLEX: https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=20661 |
| Decreto 10-2012 (ISR) | Exención de aguinaldo y Bono 14 hasta el 100 % del salario; reserva del 8.33 % para indemnización. **Los números de artículo están por confirmar** (no pude leer el PDF) | Portal SAT, legislación |
| NIIF para las PYMES, sección 28 | 28.4 (pasivo por beneficios a corto plazo), 28.6 (ausencias remuneradas acumulativas) | IFRS Foundation |

---

## 2. Dictamen numerado

### Correcto

| # | Punto del diseño | Fundamento |
|---|---|---|
| 1 | Las bases de aguinaldo y Bono 14 solo llevan salario ordinario: jornal, destajo, séptimo, asuetos y vacaciones gozadas. No llevan bonificación incentivo ni horas extra | [Ley] Decreto 42-92 art. 2 («salarios ordinarios»). La bonificación no cuenta según Decreto 78-89 art. 2 (D22-3). El séptimo y el asueto son ordinario según CT art. 129 |
| 2 | El Bono 14 no entra en la base del aguinaldo | [Ley] Decreto 42-92 art. 6 |
| 3 | Período proporcional del Bono 14: del 1 de julio anterior a la fecha de fin. Del aguinaldo: del 1 de diciembre | [Ley] Decreto 42-92 art. 3 («entre el uno de julio inmediato anterior y la fecha de terminación»). Para el aguinaldo, [Práctica] (Decreto 76-78, artículo por confirmar) |
| 4 | El promedio de vacaciones lleva ordinario **y** extraordinario: 3 meses en empresa agrícola o ganadera, 12 en las demás | [Ley] CT art. 134 y art. 93 («jornadas ordinarias y extraordinarias») |
| 5 | Vacaciones proporcionales al terminar, por cualquier causa | [Ley] CT art. 133, párrafo 2 |
| 6 | Divisor 365 por omisión, configurable a 360 | [Práctica] MINTRAB calcula con 365. Dejar 360 como opción es razonable |
| 7 | Se descuenta lo «ya pagado» del mismo `periodo_de_prestacion` | [Práctica] Es correcto, con el ajuste de C-1 (período anterior) y de C-6 (cadena de antigüedad) |
| 8 | Ni el aguinaldo ni las vacaciones compensadas pagan IGSS | [Ley] Acuerdo 1421 art. 4 excluye el aguinaldo y la «compensación de vacaciones en dinero». Bono 14: [Práctica] no cotiza, artículo por confirmar |
| 9 | Escala del art. 67 (1, 2 o 3 meses de medio salario) con las reglas a)–d) del art. 82: promedio de 6 meses y continuidad | [Ley] El art. 67, último párrafo, remite expresamente al art. 82 a)–d) |
| 10 | El Bono 14 cuenta para la indemnización del art. 82 | [Ley] Decreto 42-92 art. 4. Lo dejo dicho para la futura indemnización |
| 11 | P-33 a): el resto de la provisión se libera dentro de la partida del finiquito, contra el mismo gasto o costo | [Práctica/NIIF] Es un cambio de estimación (NIIF pymes 28.4 y sec. 10) y va al mismo rubro |
| 12 | Aviso `isr_de_finiquito_por_revisar` | [Ley] Las vacaciones compensadas pagan ISR; el aguinaldo y el Bono 14 están exentos hasta el 100 %; la indemnización está exenta (artículos de Decreto 10-2012 por confirmar) |
| 13 | Casos de referencia (§23.4.8) | Recalculé las cifras (ver §3). El Caso 1 y el Caso 2 cuadran |

### Corregir

| # | Problema | Por qué | Cómo corregirlo |
|---|---|---|---|
| C-1 | **El finiquito no incluye el saldo pendiente del período anterior.** Si el aguinaldo se paga 50 % en diciembre y 50 % en enero, una baja entre el 1 de diciembre y el pago de enero deja sin liquidar la mitad del aguinaldo anterior. Con el Bono 14 pasa lo mismo en una baja del 1 al 15 de julio, antes del pago (art. 3: primera quincena de julio) | [Ley] Es una prestación ya devengada. El finiquito tiene que liquidar todo lo adeudado | El motor calcula **dos períodos** por prestación: el en curso y el inmediato anterior. Cada uno descuenta su propio «ya pagado» y genera una línea con su propio `periodo_de_prestacion`. El **Caso 2** (fin el 15-01-2026) debe decir si el aguinaldo 2025 ya se pagó completo. Si no, se agrega la parte pendiente del período 1-03-2025 a 30-11-2025, 275 días. Hay que agregar una prueba con baja el 10 de julio |
| C-2 | **Opción `salario_vigente_para_sueldo_fijo`.** El Decreto 42-92 art. 2 manda usar el **promedio** de los salarios ordinarios del año. Para vacaciones, el CT art. 134 manda el promedio. Si hubo una rebaja o una licencia sin goce en el año, el salario vigente puede dar más que el promedio, lo que es lícito. Si hubo un aumento, también da más. El riesgo está en el caso contrario: un salario vigente menor que el promedio (rebaja reciente) paga **menos** que la ley | [Ley] Decreto 42-92 art. 2 y CT art. 134 | Para sueldo fijo, calcular **max(vigente, promedio)** o solo el promedio. Nunca dejar el vigente a secas. En el Caso 2 son iguales solo porque el sueldo no cambió. Hay que agregar pruebas con aumento y con rebaja a mitad del período |
| C-3 | **Cita equivocada.** El diseño funda las vacaciones proporcionales en el art. 134 (y en algún lugar en el 136) | [Ley] La regla proporcional está en el **art. 133, párrafo 2**. El 134 trata del promedio y el 136 de reclamar hasta 5 años | Cambiar las citas. Además, por el art. 136, `dias_pendientes_iniciales` debe avisar (`vacaciones_pendientes_mayores_a_5_anios`) si pasa de 5 períodos |
| C-4 | **P-31 y la opción `vacaciones_con_minimo_de_dias` (150 días).** El art. 131 fija los 150 días trabajados para el **derecho al período anual** y está pensado para quien no trabaja todos los días. El art. 133, párrafo 2, manda compensar la parte proporcional al cesar, «cualquiera que sea la causa … de acuerdo con su tiempo de servicio», y no pone mínimo | [Ley] CT arts. 131 y 133. [Opinión] Aplicar el mínimo de 150 días a la proporción del finiquito paga menos de lo que manda la ley | Mantener `false` como predeterminado. Lo mejor es quitar la opción `true` o dejarla solo a nivel de instalación, con advertencia, por la misma lógica de §23 («regla de ley sin cifra»). Si se conserva, que la confirme el abogado laboral |
| C-5 | **Redondeo intermedio.** En el Caso 2, 15 × 321/365 da 13.1918 días. Si se redondea a 13.19 antes de multiplicar, el resultado es Q1,146.60 y no Q1,146.85 | [Práctica] Solo se redondea el dinero final de cada línea | Escribir en §23.4.3 que los días y los factores **no se redondean**. `dias_de_derecho` (numeric(6,2)) es solo informativo y el motor no lo usa para calcular. El redondeo es half up al centavo, una vez por línea |
| C-6 | **Continuidad de la antigüedad.** El interino «cuenta solo la relación vigente» (§23.2) **paga de menos** cuando hay contratos sucesivos en una labor permanente | [Ley] CT art. 26, art. 82 («cualquiera que ésta sea», c) y d)), art. 23 y art. 130 | Ver la sección 4 y el cambio de datos D-1 |

### Por confirmar

| # | Punto | Estado |
|---|---|---|
| X-1 | Texto y artículos del Decreto 76-78: base promedio, proporcional al terminar y pago 50/50 | Las fuentes secundarias coinciden con el diseño. Falta citar los artículos de la fuente primaria |
| X-2 | Artículos del Decreto 10-2012: exención de aguinaldo y Bono 14, y reserva del 8.33 % para indemnización con su deducibilidad | Lo que dice el diseño coincide con la práctica. Los números de artículo están por confirmar |
| X-3 | §22.4 cita el «Acuerdo 1118» del IGSS | La recaudación vigente la regula el **Acuerdo 1421** (art. 4, exclusiones). Actualizar la cita |
| X-4 | Diario de vacaciones = promedio por **día calendario** × 15 **días hábiles** | [Práctica] Es lo usual (mensual ÷ 30 × 15). Se podría sostener que 15 hábiles valen más. Lo marco como práctica y lo dejo al abogado |
| X-5 | Ventana del promedio de vacaciones en el finiquito: los 3 o 12 meses **antes de la fecha de fin** | El art. 134 cuenta los meses «a partir del momento en que el trabajador adquiera su derecho». En el proporcional, el derecho se adquiere al cesar, así que contar hacia atrás desde la fecha de fin es la lectura práctica. Hay que dejarlo escrito como interpretación |
| X-6 | ¿El Bono 14 cotiza al IGSS? | En la práctica no cotiza. Falta la cita exacta |

---

## 3. Recálculo de los casos de referencia

| Caso | Concepto | Cálculo | Resultado | Diseño |
|---|---|---|---|---|
| 1 | Período | 2-02 a 14-06-2026 | 133 días, 19 semanas | cuadra |
| 1 | Bono 14 / aguinaldo (Σ/12) | 840 × 19 = 15,960 ÷ 12 | 1,330.00 | cuadra |
| 1 | Variante con 30/365 | 15,960 × 30 / 365 | 1,311.78 | cuadra |
| 1 | Vacaciones | ventana 15-03 a 14-06: 92 días, Σ 11,040, diario 120 × 15 × 133/365 | 655.89 (con 360: 665.00) | cuadra |
| 1 | Total | — | 3,315.89 | cuadra |
| 1 | Provisiones | 19 × 70 = 1,330; 19 × 35 = 665; diferencia de 9.11 con las vacaciones | — | cuadra |
| 1 | Indemnización (8.33 %) | 69.97 × 19 por redondeo semanal frente a 15,960 × 8.33 % = 1,329.47 | 1,329.43 | cuadra (la diferencia es de redondeo y la libera P-33) |
| 2 | Aguinaldo | 46 días | 529.32 (con 360 y 45 días: 525.00) | cuadra, falta el supuesto de C-1 |
| 2 | Bono 14 | 199 días | 2,289.86 (con 360 y 195 días: 2,275.00) | cuadra |
| 2 | Vacaciones | 15 × 321/365 = 13.1918 − 5 gozados = 8.1918 × 140 | 1,146.85 (con 360: 1,137.50) | cuadra solo sin redondear los días (C-5) |
| 2 | Totales | — | 3,966.03 / 3,937.50 | cuadra |

---

## 4. Continuidad de la antigüedad: conciliación

**Corrijo mi §22.12.** Ahí dije que «los contratos sucesivos no cortan la continuidad (CT art. 26)», y fue demasiado amplio. El art. 26 no habla de contratos sucesivos en general. Dice que los contratos a plazo fijo o por obra se tienen por **indefinidos** cuando la empresa es de actividad **permanente o continuada** y, al vencer, **subsiste la causa** que les dio origen. La continuidad se funda en tres artículos:

- art. 26: el contrato se convierte en indefinido;
- art. 82 c) y d): las suspensiones no interrumpen la continuidad y es nula la cláusula que tienda a interrumpirla; la antigüedad se cuenta desde que se inició la relación, «cualquiera que ésta sea»;
- art. 23: la sustitución patronal no corta.

**La regla del abogado (§22.13 punto 9) es correcta y la acepto, con cuatro condiciones** para que el sistema corte la antigüedad:

| # | Condición | Fundamento |
|---|---|---|
| 1 | La labor es realmente temporal: el puesto es `temporal` y la relación no tiene el aviso `posible_contrato_indefinido` | CT arts. 25 y 26 |
| 2 | La relación terminó por `fin_de_plazo_u_obra` **y su finiquito está pagado**. Si no hay finiquito, o si el trabajador siguió en otra labor, no hay corte | CT arts. 86 a) y 87. Dictamen laboral §5 |
| 3 | Es el mismo patrono: la misma empresa, es decir la misma persona jurídica, y eso incluye la sustitución patronal. Dos empresas de la misma cuenta son patronos distintos (salvo que el abogado vea un grupo de empresas o una simulación) | CT art. 23 |
| 4 | Si el trabajador vuelve a una labor **permanente**, la antigüedad **no se corta** aunque haya habido finiquito: corre desde el primer contrato. Los finiquitos ya pagados cuentan como abono de aguinaldo, Bono 14 y vacaciones de esos períodos, **pero no de la indemnización**, porque un pago anticipado de indemnización en una relación que sigue no libera al patrono | CT arts. 26 y 82 d) |

Con estas condiciones, mi §22.12 y la regla del abogado no se contradicen. §22.12 queda limitado a las labores permanentes, y la regla del abogado cubre las temporadas.

**Efecto sobre §23:** el interino «solo la relación vigente» puede quedarse en la primera versión **solo si** el sistema avisa (`antiguedad_por_revisar`) cada vez que el trabajador tiene una relación anterior en la misma empresa. Sin ese aviso, el art. 67, el aniversario de vacaciones, el preaviso del art. 83 y la futura indemnización salen de menos.

---

## 5. Cambios de datos (para `arquitecto-de-datos`)

| # | Cambio | Detalle |
|---|---|---|
| D-1 | `relaciones_laborales.antiguedad_desde` (date, no nula) | El sistema la propone al crear la relación. Hereda la `antiguedad_desde` de la relación anterior del mismo trabajador **en la misma empresa** cuando se cumple alguna de estas condiciones: la anterior no se liquidó; su puesto era permanente; el nuevo puesto es permanente; o el hueco entre las dos es menor que el umbral. En los demás casos usa la fecha de inicio. Se puede editar con motivo obligatorio y auditoría permanente. La usan el art. 67, el aniversario de vacaciones, el art. 83 y la indemnización |
| D-2 | Aviso `antiguedad_por_revisar` | Se emite cuando existe una relación anterior en la misma empresa y la fecha propuesta no hereda la antigüedad |
| D-3 | Configuración `planilla.antiguedad.dias_de_hueco_que_no_cortan` | La ley no da cifra. El valor lo propone el abogado laboral |
| D-4 | Lo «ya pagado» se consulta por **cadena de antigüedad** | Cuando la antigüedad no se corta, se suma lo pagado en todas las relaciones de la cadena para el mismo `periodo_de_prestacion`, no solo lo de la relación actual |
| D-5 | El motor de PL-FT calcula el período anterior (C-1) | No hace falta una columna nueva: alcanza con el `periodo_de_prestacion` que ya tienen las líneas y las novedades. Si existe una restricción de una sola línea por naturaleza y finiquito, debe pasar a ser por naturaleza **y** período |
| D-6 | `saldos_iniciales` (PL-13) | Además de los pagos del período en curso, debe poder registrar lo pendiente del período anterior (aguinaldo y Bono 14) y la `antiguedad_desde` de las relaciones anteriores al sistema |

---

## 6. Preguntas para `representante-del-usuario`

| # | Pregunta | Opciones | Mi recomendación |
|---|---|---|---|
| P-31 | ¿Se aplica el mínimo de 150 días a las vacaciones proporcionales del finiquito? | a) siempre proporcional; b) configurable | **a)**. El art. 133 no pone mínimo. Si se deja configurable, que sea solo de instalación y con advertencia (C-4) |
| P-32 | ¿Se descuenta el anticipo o el préstamo en el finiquito? | a) todo, hasta el neto; b) anticipo de salario completo y otras deudas con límite; c) no se descuenta | **b)**. El art. 99 permite la «liquidación definitiva» del anticipo de salario al terminar. Las demás deudas solo hasta la proporción embargable (arts. 96 y 97). Que lo confirme el abogado |
| P-33 | ¿Dónde va el resto de la provisión? | a) se libera en la partida del finiquito; otras | **a)**, contra el mismo gasto o costo (NIIF pymes 28) |
| P-34 | ¿Se provisiona la indemnización en contratos a plazo fijo o por hecho? | a) se provisiona igual; b) configurable; c) no se provisiona por omisión | **c)**. Al vencer el plazo no hay indemnización (arts. 82 y 86 a)), así que no es un pasivo según la NIIF. Si existe el aviso `posible_contrato_indefinido`, se revela como contingencia. Ojo fiscal: la reserva del 8.33 % que no se use se revierte como ingreso (Decreto 10-2012, artículo por confirmar) |
| P-36 | ¿Cómo se prorratea el recibo que cruza la fecha de corte? | a) por días calendario; b) por las fechas de las líneas | **a)** en la primera versión. Cuando el recibo traiga fechas por línea, usar **b)** |
| P-37 (nueva) | ¿Se incluye el saldo del aguinaldo o Bono 14 del período anterior que aún no se ha pagado? | sí / no | **Sí** (C-1). Es una deuda devengada |
| P-38 (nueva) | ¿Qué base se usa para sueldo fijo? | a) vigente; b) promedio; c) max(vigente, promedio) | **c)**. La ley manda el promedio, y el vigente solo es válido si es mayor (C-2) |
| P-39 (nueva) | ¿Se adopta la regla de antigüedad de la sección 4 con `antiguedad_desde` (D-1)? | sí; o mantener «solo la relación vigente» con aviso | **Sí**, con las cuatro condiciones. Si se aplaza, el aviso `antiguedad_por_revisar` es obligatorio desde la primera versión |
| P-40 (nueva, para el abogado) | ¿Cuántos días de hueco entre dos relaciones no cortan la antigüedad? Y en una empresa de actividad permanente, ¿cuándo deja de subsistir la causa de un contrato de temporada? | número de días | La ley no da cifra. Que lo fije el abogado laboral como valor por omisión configurable (D-3) |
