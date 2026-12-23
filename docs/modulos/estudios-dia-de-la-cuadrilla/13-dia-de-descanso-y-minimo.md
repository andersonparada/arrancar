# Dictamen laboral: día de descanso, mínimo, comida y lugar de trabajo

Del `abogado-laboral-guatemala`, 2026-12-23. **Todavía no está decidido:** falta la opinión del `contador-guatemala` y la respuesta del
`representante-del-usuario`. Cambiaría D22-5 de `diseno-planilla.md` (el séptimo sale solo de lo laborado).

**Dictamen laboral sobre el día de descanso, el mínimo, la comida en especie y la circunscripción (2026-12-23). Veredicto: correcto con ajustes.**

Solo leí código y documentos. No corrí pruebas: las cifras las calculé a mano con las fórmulas del código. Las leyes las leí en compilaciones en línea, no en el Diario de Centro América.

## Respuestas cortas

| # | Respuesta |
|---|---|
| 1 | **El error es real.** Un monto fijo proporcional de quien cobra jornal, destajo o mixto se paga solo por los días trabajados, sin descanso ni asueto. El mixto pierde dinero (Q133.33 por semana). En la comida, los Q28.57 faltan en el recibo y en las bases, no necesariamente en el bolsillo. |
| 2 | **La comida sí puede salir en el primer mes de una finca.** El mixto solo falla si alguien le agrega «Sueldo ordinario» a mano. A comercio y oficina con sueldo no les afecta. Basta corregirlo **antes del primer cliente**, si el guion de la demo evita esos dos casos. |
| 3 | **Sí.** Quien fue completado justo al mínimo gana el mínimo, aunque reciba comida. El código ya lo hace, pero la corrección del punto 1 lo rompería si no se cuida (ver «Regla», punto 5). |
| 4 | **Recomiendo no contarla** el día en que rige el mínimo no agrícola. Hoy se cuenta si la condición es agrícola. |
| 5 | **Ni una ni otra, en rigor:** rige la del **centro de trabajo**. Hoy se usa la localidad de la condición, que sirve como regla general. Para un día en otra finca recomiendo el **mayor** de los dos mínimos. |

**Revisando esto encontré dos faltas más frecuentes que la preguntada:** el séptimo en semana con asueto y las comisiones (sección «Hallazgos aparte»).

## 1. El día de descanso

**Qué hace hoy el código** (en `servidor/src/modulos/planilla/dominio/calculo/`)
- `lineas-de-condicion.ts:35` y `:52`: monto × `dias.pagados` ÷ días del período o de la unidad.
- `dias.ts:82`: para jornal, destajo y mixto, `pagados` = laborados + permisos con goce, **sin séptimo ni asuetos**. Esos se suman después (`motor.ts:55`) y solo los usa la bonificación.
- `septimo.ts:51-72`: la base del séptimo son las novedades y los complementos, nunca la condición. El asueto usa la misma base (`asuetos.ts:24-30`).

**Cuándo ocurre**

| Caso | ¿Falla? |
|---|---|
| Jornal, destajo o mixto con monto fijo **proporcional**: comida, vivienda, bono fijo o «Sueldo ordinario» | **Sí** |
| Mixto con los conceptos que se proponen solos (jornal y destajo) | No, aunque el salario sea mensual: el día entra como novedad y suma al séptimo |
| Solo jornal, destajo u horas, sin montos fijos | No |
| Tipo de pago «sueldo» | No: paga por calendario |
| Monto no proporcional, `monto_mensual` o cantidad fija | No |

La comida viene **proporcional por omisión**, aunque inactiva (`conceptos-de-ley.ts:27` y `:99`).

**Cuánto falta con asistencia completa** (semana de 6 días; marzo de 2026, 26 días trabajados)

| Período | Comida: hoy → debe | Mixto con sueldo de Q4,000 al mes: hoy → debe |
|---|---|---|
| Semana | Q171.43 → Q200.00 (**Q28.57**) | Q800.00 → Q933.33 (**Q133.33**) |
| Semana con un asueto, 5 trabajados | Q142.86 → Q200.00 (Q57.14) | Q666.67 → Q933.33 (Q266.67) |
| Quincena 1 al 15 | Q320.00 → Q400.00 (Q80.00) | Q1,600.00 → Q2,000.00 (Q400.00) |
| Quincena 16 al 31 | Q373.33 → Q400.00 (Q26.67) | Q1,866.67 → Q2,000.00 (Q133.33) |
| Mes | Q693.33 → Q800.00 (Q106.67) | Q3,466.67 → Q4,000.00 (**Q533.33**) |

Con semana de 5 días el faltante semanal es mayor: Q57.14 en la comida y Q266.67 en el mixto.

**Ejemplo completo, mixto semanal:** Q4,000 al mes más Q50 diarios de tareas, 6 días.
- Hoy: Q800.00 + Q300.00 + séptimo Q50.00 = Q1,150.00.
- Debe: Q933.33 + Q300.00 + Q50.00 = **Q1,283.33**.
- La bonificación (Q58.33) no cambia.

**Ejemplo completo, comida:** jornal de Q120 y comida de Q200 por semana, 6 días.

| | Hoy | Debe |
|---|---|---|
| Jornal | Q720.00 | Q720.00 |
| Séptimo | Q120.00 | Q120.00 |
| Comida | Q171.43 | Q200.00 |
| Base del IGSS | Q1,011.43 | Q1,040.00 |
| Cuota laboral | Q48.85 | Q50.23 |

La comida no entra al neto. Si la persona ya la recibió completa, no se le deben Q28.57 en efectivo: el recibo registra de menos y bajan el IGSS, el aguinaldo, el Bono 14, las vacaciones y la indemnización. Si solo come los días que trabaja, sí se le debería el descanso **en dinero**: Q200 ÷ 6 = **Q33.33**.

**Base legal**

| Norma | Qué dice | Certeza de la cita | Aplicación |
|---|---|---|---|
| [Constitución, art. 102 h](https://www.conceptosjuridicos.com/gt/articulos/constitucion-articulo-102/) | Descanso semanal y asuetos se pagan | Alta | Alta |
| [CT art. 126](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-126) | Descanso remunerado; semana de 5 a 6 días según costumbre; a obra **y comisión**, una sexta parte de los **salarios totales** de la semana | Alta | Alta para el mixto |
| [CT art. 127](https://www.deguate.com/empleos/leyes-reglamentos/C_digo_de_Trabajo_de_Guatemala_8830.shtml) | Asuetos pagados; el descanso se paga **aunque haya asueto en la misma semana** | Media-alta | Alta |
| [CT art. 129](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-129) | Se paga con el promedio diario de la semana anterior; lo pactado por **quincena o mes** ya incluye descansos y asuetos | Alta | Alta: Q4,000 al mes se pagan completos |
| [CT art. 90](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-90) y Constitución art. 102 d | La comida del campo es parte del salario, hasta 30 % | Alta | **Media** en que entre al promedio del séptimo |

El art. 129 **no** menciona el pago por semana. Que un monto semanal ya incluya el descanso es la lectura del diseño (D22-4, certeza baja).

### Regla que debe quedar

1. Un monto proporcional pactado por semana, quincena o mes cubre el período entero. **Con asistencia completa se paga completo.**
2. Si faltó, baja como el séptimo. Por cada semana, o parte de semana, dentro del período: fracción = mín(1, (laborados + permisos con goce + asuetos) ÷ mín(días de la semana de la empresa, días de esa parte)).
3. Monto = lo del período × el promedio de esas fracciones, ponderado por días de calendario y limitado a los días en la relación. Si la semana empezó en la planilla anterior, se usa su asistencia completa (el motor ya lee los días previos).
4. Ese monto **no** entra además en la base del séptimo ni del asueto, porque se pagaría dos veces.
5. **Para el mínimo y los embargos se sigue contando solo la parte de los días laborados**, es decir, la cifra de hoy. Ojo: `salario-por-jornada.ts:40` suma toda la especie sin mirar su origen.
6. En una complementaria se paga la diferencia. Hoy la condición no se paga ahí (`motor.ts:57`).

**Pruebas**

| Caso | Resultado |
|---|---|
| Las cinco filas de la tabla de faltantes | Columna «debe» |
| Comida de Q200, 4 de 6 días | Q133.33 (hoy Q114.29) |
| Mixto de Q4,000, 4 de 6 días | Q622.22 (hoy Q533.33) |
| Semana de 5 días, 5 trabajados | Q200.00 y Q933.33 |
| Mixto con jornal y destajo, sin «Sueldo ordinario» | No cambia |
| Regresión del embargo (punto 3) | Sigue «igual al mínimo» |

## 2. ¿Cuándo corregirlo?

- **Finca:** la comida es práctica común. Es un caso del primer mes si se activa ese concepto.
- **Comercio y oficina:** con sueldo no ocurre.
- **Mixto con «Sueldo ordinario»:** poco común, porque hay que agregarlo a mano, pero el sistema lo permite y paga de menos sin avisar.
- **Demo:** no hace falta esperar. El guion no debe mostrar comida a jornaleros ni mixtos con «Sueldo ordinario». Si se quiere enseñar la comida, se corrige antes. No encontré datos de Planilla en los archivos con nombre de demo o siembra.
- **Primer cliente con Planilla:** obligatorio.

## 3. Embargo

- **Ley:** los salarios mínimos son inembargables ([CT art. 96 a](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-96)), salvo alimentos, hasta 50 % ([art. 97](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-97)). Certeza alta. Que la comida que pasa del tope no lo saque de «gana el mínimo» es **opinión mía**, certeza media: el complemento existe porque su salario no alcanzaba.
- **Código:** `minimo.ts:141` cuenta «igual» como protegido y `limites-de-embargo.ts:78` retiene cero en embargos comunes. Correcto.
- **Prueba obligatoria** (2027, agrícola, resto del país, mínimo Q126.36): jornal de Q100 y comida de Q140 por semana.
  - Complemento: Q6.36 por día.
  - Comparación: Q600.00 + Q38.16 + Q120.00 = Q758.16 = 6 × Q126.36, inembargable.
  - Si se contaran los Q140 completos daría Q778.16 y se le embargaría por error.
- **Riesgo que ya existe:** con la lectura literal, pasar del mínimo por un solo día vuelve embargable todo el salario. Conviene conservar el aviso `neto_bajo_minimo_por_embargo`.

## 4. Comida en un día de labor no agrícola

- **Ley:** la Constitución habla del «trabajador del campo» y el CT art. 90 de campesinos en explotaciones agrícolas o ganaderas. El [art. 138](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-138) exige trabajos «propios y habituales» de esa empresa. Mira a la persona y a la explotación, no a la labor del día; certeza alta. Por eso se podría defender contarla.
- **Opinión (certeza media):** si la empresa clasifica la labor como no agrícola, no conviene usar a la vez la excepción agrícola. No contarla nunca paga de menos.
- **Hoy:** decide la condición (`dia-por-completar.ts:71`; `minimo.ts:49` para todo el recibo).
- **Regla, en PL-DIA-5a:** la comida cuenta solo si la condición es agrícola, hay consentimiento y el mínimo que rige ese día es el agrícola. El aviso y el embargo usan el mismo criterio, día por día. No contarla para el mínimo no la quita del salario ni de las bases.
- **Prueba** (2027, resto del país): jornal de Q110 y comida de Q20 por día. Labor agrícola: complemento Q0.00. Labor no agrícola: Q135.53 − Q110.00 = **Q25.53**.

## 5. Circunscripción

- **Norma:** el Acuerdo 244-2026, art. 8 c), según [Vesco](https://vescco.tax/blog/salario-minimo-2027-en-guatemala-tabla-oficial-acuerdo-244-2026/), manda usar en orden: centro de trabajo, lugar habitual del servicio y residencia del trabajador. [EY](https://www.ey.com/es_ce/technical/tax/tax-alerts/guatemala-salario-minimo-20261) describe lo mismo para el Acuerdo 256-2025. Certeza media-alta: son fuentes secundarias que coinciden, y falta cotejar el texto oficial.
- **El día suelto en otra finca** no lo resuelve ninguna fuente que leí. La otra finca también es un centro de trabajo, así que tomar el mayor es **opinión prudente**, certeza media-baja.
- **Hoy:** `servidor/src/modulos/planilla/aplicacion/minimos-por-fecha.ts:55` usa el departamento de la localidad de la condición. El diseño §4.4 dice «lugar de trabajo», y eso bajaría el mínimo a quien va de Guatemala a otro departamento.
- **Regla, en PL-DIA-5a:** el mayor entre el mínimo de la localidad de la condición y el del lugar trabajado ese día. Si el traslado es permanente, se cambia la condición.
- **Pruebas** (2027, agrícola):
  - Base en Escuintla con jornal de Q126.36 y un día en el departamento de Guatemala: complemento Q132.12 − Q126.36 = **Q5.76**. Séptimo de la semana: Q127.32.
  - Base en Guatemala con Q132.12 y un día en Escuintla: el mínimo sigue en Q132.12.

## Hallazgos aparte (deben entrar en la lista)

1. **El séptimo baja en la semana con asueto. Afecta a todo jornalero.** Con 5 días trabajados y un asueto, `septimo.ts:87` divide 5 jornales entre 6. El art. 127 manda pagar el descanso aunque haya asueto.
   - Jornal de Q126.36: séptimo Q105.30 → debe **Q126.36**. Faltan Q21.06, más Q1.39 de bonificación.
   - Regla: el asueto pagado de esa semana suma a la base y a los días, con el tope del promedio diario. Recomiendo lo mismo para el permiso con goce (opinión, certeza media).
   - El 1 de enero de 2027 cae viernes. **Es más urgente que la pregunta 1:** antes del primer cliente y, si el guion usa una semana con asueto, antes de la demo.
2. **Las comisiones no llevan la sexta parte.** El art. 126 la ordena para quien trabaja por comisión. El motor no la paga con sueldo más comisión (`septimo.ts:13`) ni cuenta la comisión en la base (`septimo.ts:48`).
   - Con Q600 de comisiones en la semana serían Q100.
   - Certeza alta para quien cobra solo comisión y **media** para sueldo mensual más comisión: no encontré jurisprudencia. No vi una decisión registrada en los documentos.
   - Es un caso normal de un comercio en su primer mes. Pide dictamen propio antes de ese cliente.

## Preguntas

**Para el dueño: ninguna por ahora.** Solo subiría la de comisiones, después de su dictamen, porque aumenta el costo de la planilla.

**Para `representante-del-usuario`**

| Pregunta | Recomiendo |
|---|---|
| ¿El valor de la comida cubre toda la semana o solo los días que trabaja? | Toda la semana, con la ayuda «Escriba lo que vale la comida de la semana completa». Quien solo la da los días trabajados necesita la opción de pagar el descanso en dinero |
| Mientras se corrige, ¿se admite «Sueldo ordinario» en un mixto? | No, o con aviso claro |
| ¿El mayor de los dos mínimos en un día en otra circunscripción? | Sí |

**Por confirmar:** texto oficial del Acuerdo 244-2026 (art. 8 y cifras) y de los arts. 126, 127 y 129. Hasta cotejarlos, no citarlos en pantalla.

**Otra fuente:** [cifras de 2027, RCN](https://www.rcnguatemala.com/page-rss/i/4124163deb709e4cbed50ec260d1bec7/pocos-dias-de-iniciar-el-ano-guatemala-oficializa-los-nuevos-salarios-minimos), vistas en el resultado del buscador.
