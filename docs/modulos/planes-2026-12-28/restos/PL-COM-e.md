# Dictamen contable y fiscal: complemento de vacaciones «con su sueldo» y asueto de comisión en el finiquito (2026-12-31)

Lo programado y las decisiones están en `docs/modulos/diseno-dia-de-la-cuadrilla.md`, «PL-COM-e: cómo quedó».

**Veredicto: correcto con ajustes.**

- **Complemento:** la naturaleza `vacaciones_gozadas` es la correcta y Contabilidad no necesita regla nueva. No basta con ella sola: faltan el enlace al goce, el caso del finiquito y la parte del sueldo que nunca carga la provisión.
- **Asueto en el finiquito:** ya está bien con la naturaleza `comision`. **No** va contra la provisión de vacaciones.

Solo leí código y no corrí pruebas. Las cuentas son a mano.

## 1. Tratamiento

| Punto | Complemento de vacaciones | Asueto de comisión y su sexta parte, en el finiquito | Base y certeza |
|---|---|---|---|
| Cuenta (Debe) | Provisión de vacaciones hasta su saldo previo; el exceso, al gasto o costo del destino de la persona | Gasto o costo directo, como la comisión. No cancela ninguna provisión | Criterio contable: NIIF para las Pymes, secc. 28 (sin cotejar). Alta |
| IGSS laboral 4.83 % | Sí | Sí | Acuerdo 1421, art. 4: salario es toda retribución «sea cual fuere su denominación». Alta |
| Patronal 10.67 %, IRTRA 1 %, INTECAP 1 % | Sí, si la empresa los paga | Igual | Patronal: alta. IRTRA e INTECAP siguen la misma base del sistema: media-alta, no cotejé sus leyes |
| Mes del IGSS | El de la fecha de pago | Igual | Acuerdo 1421, art. 9. Media-alta; falta criterio escrito del IGSS |
| ISR | Gravado, sin exención; se resta la cuota laboral | Igual | Decreto 10-2012, arts. 68, 70 y 72. Alta en el fondo; no pude leer el texto literal |
| Aguinaldo y Bono 14 | Sí entra | Sí entra | Ver nota 1 |
| Indemnización | Sí, si cae en los últimos 6 meses | Sí | CT art. 82. Alta |
| Base que promedia las vacaciones | No | Sí, en la fecha del asueto | CT art. 134. Media-alta |
| Provisión nueva de vacaciones | Sí, 15/360 de lo pagado | No: el finiquito no provisiona | Media-alta |
| Bonificación incentivo | No se repite | No aplica | Práctica. Alta |
| Embargos | Entra en la base | Entra | Como hoy. Media-alta |

**Nota 1.** El art. 2 del Decreto 42-92 habla de salarios ordinarios; la parte de comisión entra (media-alta); la parte de horas extra es discutible (media). Se recomienda incluirla: favorece al trabajador y es lo que el código hace «en planilla». En el ejemplo 3 son Q28.33 de cada prestación.

**Nota 2, trampa del IGSS.** El art. 4 solo exceptúa la compensación de vacaciones en dinero al terminar. El complemento de un goce disfrutado, pagado en el finiquito, **sí cotiza**: va como `vacaciones_gozadas`, nunca como `vacaciones_compensadas`.

**Nota 3, ISR y Decreto 13-2026.** Reforma los arts. 72 y 76 (vigencia general 1 de enero de 2027, deducción extraordinaria de Q3,024 para 2026). El sistema lleva el ISR como monto mensual a mano y la planilla de vacaciones no lo retiene: conviene el aviso «Revise la retención de ISR de esta persona». Costo máximo del 5 % del primer tramo: cerca de Q75.50 en el ejemplo 1.

## 2. Qué hace hoy el código «en planilla»

Están bien: las naturalezas (`naturalezas.ts`, líneas 119 a 122); `cargo-a-provisiones` y `planilla-lineas`; el motor (`conLoGozado`); los promedios del finiquito (restan lo gozado); el concepto `asueto_de_comision` con naturaleza `comision` (`conceptos-de-ley.ts`); `liquidacion-de-la-relacion` y `cuotas-de-finiquito`.

## 3. Qué falta además de la naturaleza

1. Enlazar la línea al goce (`novedad_id`), con la cantidad vacía o en cero.
2. No pagarlo por el camino normal tal cual: solo la diferencia, sin días ni bonificación.
3. El período del recibo son las fechas del goce; la fecha de pago manda en el IGSS y la partida.
4. No usar `comision` ni `salario_extraordinario`.
5. El complemento en el finiquito debe sumarse a los promedios de aguinaldo, Bono 14 e indemnización con las fechas del goce; ese recibo no entra solo en el historial.
6. El sueldo de esos días sigue sin cargar la provisión y el pasivo queda inflado. Lo resuelve el movimiento acordado en GOCE-2 (Debe provisión / Haber gasto, por el menor entre el saldo y el sueldo de esos días). Solo existe el aviso. No bloquea el complemento, pero debe estar antes del cierre de 2027. El aviso de la cuadratura debe seguir saliendo aunque el complemento ya haya cargado algo.

## 4. Tres ejemplos con partida

Goce del 3 al 19 de agosto de 2026, 17 días, sueldo Q4,000; sueldo ya pagado 4,000 ÷ 30 × 17 = Q2,266.67. Supuestos: afiliado, IRTRA e INTECAP, sin ISR, reserva de indemnización apagada, saldo de provisión suficiente.

| | 1. Comisión, no agrícola | 2. Comisión, agrícola | 3. Horas extra |
|---|---|---|---|
| Promedio × 17 | 3,853.33 | 3,456.67 | 2,606.67 |
| Menos el sueldo | 2,266.67 | 2,266.67 | 2,266.67 |
| **Complemento** | **1,586.67** | **1,190.00** | **340.00** |
| IGSS laboral | 76.64 | 57.48 | 16.42 |
| Neto | 1,510.03 | 1,132.52 | 323.58 |
| Debe: provisión de vacaciones | 1,586.67 | 1,190.00 | 340.00 |
| Debe: patronal + IRTRA + INTECAP | 169.30 + 15.87 + 15.87 = 201.04 | 126.97 + 11.90 + 11.90 = 150.77 | 36.28 + 3.40 + 3.40 = 43.08 |
| Debe: aguinaldo + Bono 14 + vacaciones nuevas | 132.22 + 132.22 + 66.11 = 330.55 | 99.17 + 99.17 + 49.58 = 247.92 | 28.33 + 28.33 + 14.17 = 70.83 |
| **Total Debe** | **2,118.26** | **1,588.69** | **453.91** |
| Haber: sueldos por pagar | 1,510.03 | 1,132.52 | 323.58 |
| Haber: cuotas por pagar | 277.68 | 208.25 | 59.50 |
| Haber: provisiones | 330.55 | 247.92 | 70.83 |
| **Total Haber** | **2,118.26** | **1,588.69** | **453.91** |

Al pagar: Debe sueldos por pagar / Haber bancos. Si el saldo de la provisión no alcanza, la diferencia va al gasto.

**Prueba de control del ajuste pendiente de GOCE-2** (año completo provisionado; el caso 2 usa el promedio anual del caso 1):

| | 1 | 2 | 3 |
|---|---|---|---|
| Provisión del año | 3,400.00 | 3,400.00 | 2,300.00 |
| Cargada por el complemento | 1,586.67 | 1,190.00 | 340.00 |
| Ajuste (Debe provisión / Haber gasto) | 1,813.33 | 2,210.00 | 1,960.00 |
| Exceso que queda en gasto | 453.33 | 56.67 | 306.67 |

## 5. Partida del asueto en el finiquito (Q96.00 + Q16.00)

| Cuenta | Debe | Haber |
|---|---|---|
| Gasto de comisiones | 112.00 | |
| Aguinaldo 9.33 + Bono 14 9.33 + vacaciones 2.35 (provisión si queda saldo; si no, gasto) | 21.01 | |
| Gasto patronal 11.95 + IRTRA 1.12 + INTECAP 1.12 | 14.19 | |
| Sueldos por pagar (133.01 − 5.41) | | 127.60 |
| Cuotas por pagar (5.41 + 14.19) | | 19.60 |
| **Total** | **147.20** | **147.20** |

Lo normal es que los Q21.01 vayan al gasto. La indemnización sube Q32.76 aparte (no cotiza, exenta de ISR dentro de la ley). El ISR de los Q112.00 va en la liquidación final.

## 6. Pruebas pedidas

1. Los tres ejemplos al centavo, Debe = Haber.
2. Complemento con saldo de provisión menor: parte a provisión y parte a gasto.
3. «Con su sueldo» más complemento = «en planilla» en neto, IGSS y bases, mismo mes, sin contar la comisión de agosto.
4. El complemento no resta días otra vez ni cambia el promedio de las vacaciones siguientes.
5. El complemento en el finiquito cotiza; las compensadas del mismo recibo, no.
6. Goce que cruza el 30 de junio: el complemento se reparte entre los dos períodos del Bono 14.

## 7. Preguntas para el representante

- ¿Horas extra en aguinaldo y Bono 14? Sí, anotado como criterio por confirmar con un abogado externo.
- ¿El ajuste de provisión de GOCE-2 junto? Después, antes del cierre de 2027, con el aviso visible.
- ¿Concepto propio o `VAC_GOZADAS`? Concepto propio «Complemento de vacaciones», con naturaleza `vacaciones_gozadas`.

## Fuentes y límites

- IGSS: [Acuerdo 1421, arts. 3, 4, 6 y 9](https://gt.vlex.com/vid/acuerdo-no-1421-reglamento-743853353), copia no oficial, extracto; Acuerdo 1520 de 2022 ([resumen de EY](https://www.ey.com/es_ce/technical/tax/tax-alerts/guatemala-reformas-al-acuerdo-1421-de-junta-directiva-de-instituto-guatemalteco)), no cotejado.
- ISR: [Decreto 10-2012](https://gt.vlex.com/vid/ley-actualizacion-tributaria-1090935741), por resúmenes; [Decreto 13-2026, resumen de EY](https://www.ey.com/es_ce/technical/tax/tax-alerts/guatemala-reforma-a-la-ley-de-actualizacion-tributaria-decreto-13-2026).
- Código de Trabajo: arts. [82](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-82), [129](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-129) y [134](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-134).
- Bono 14: [Decreto 42-92](https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf), art. 2, fragmento. Aguinaldo: Decreto 76-78, sin cotejar.

No se halló criterio específico de la SAT ni del IGSS. No cite estos artículos en pantalla hasta cotejarlos.

## Lo que quedó anotado al aprobar (2026-12-31)

- Pendiente: Ajuste de la provisión de vacaciones por el sueldo de los días gozados (GOCE-2): debe estar antes del cierre de 2027.
- Pendiente: No agregué una prueba contable propia del complemento con saldo de provisión menor (parte a provisión y parte a gasto), que pide el punto 2 de las pruebas del dictamen.
- Pendiente: La constancia del goce «con su sueldo» sigue diciendo solo que se paga con su sueldo; no menciona el complemento.
- Pendiente: La planilla ordinaria no avisa de un complemento sin pagar.
- Pendiente: Si una planilla de vacaciones no tiene complemento que pagar, responde planilla_sin_recibos con «nadie tiene relación laboral o novedades pendientes», que confunde.
- Pendiente: Un complemento pagado en un finiquito no entra en el historial de un reingreso.
- Pendiente: A 390 px, en la ventana de vacaciones el bloque de avisos queda fijo abajo y tapa buena parte del formulario cuando hay muchos; ya era así.
- Pendiente: Las preguntas del dictamen para el representante quedaron como el dictamen las recomienda, sin consultarlo aparte.
- Pendiente: Abogado externo: confirmar la parte de horas extra en aguinaldo y Bono 14. Contador: mes del IGSS y cotejo de artículos antes de citarlos en pantalla.
- Pendiente: Caso muy raro sin cubrir: si la relación termina a mitad de un goce «con su sueldo» y después se anula la ordinaria de una semana posterior a la fecha de fin, quizá no haya cómo rehacer esos días y el finiquito quedaría rechazado. No lo reproduje.
- Pendiente: La base de pruebas con prefijo t_plcome queda para que la borre el coordinador.
- Alcance: revisé solo leyendo el código, sin correr pruebas. El hallazgo de la ronda quedó corregido en su causa. `MedidorDeComplementos.medir` llama a `SueldoDeLosComplementos.exigir` antes de medir: si un día del goce no tiene sueldo en un recibo vigente, rechaza con `complemento_sin_sueldo_pagado` y nombra a la persona. El medidor lo usan la planilla de vacaciones y el finiquito. `AprobarPlanilla` lo vuelve a comprobar con `exigirEnLaPlanilla`, después del candado de personas, que `AnularPlanilla` también toma.
- Pruebas que fallarían sin el arreglo, leídas y no corridas. En `planilla-vacaciones-complemento.api.prueba.ts`: con la ordinaria anulada, la planilla de vacaciones no se calcula ni se aprueba, el finiquito no se calcula, y al rehacer la ordinaria vuelve la misma cifra. También `sueldo-de-los-complementos.prueba.ts` y el bloque «los días sin su sueldo pagado» de `complemento-del-goce.prueba.ts`. La aprobación del finiquito con la ordinaria anulada no tiene prueba de API propia; usa el mismo control.
- Ejemplos rehechos a mano con la cuenta del código (promedio x 17 menos 4,000 / 30 x 17 = Q2,266.67, con un solo redondeo). (1) 6,800 / 30 x 17 = Q3,853.33, complemento Q1,586.67. (2) 6,100 / 30 x 17 = Q3,456.67, complemento Q1,190.00. (3) 4,600 / 30 x 17 = Q2,606.67, complemento Q340.00. Control: 4,000 + 1,586.67 = Q5,586.67, y «en planilla» 3,853.33 + 13 x 133.33 = Q5,586.67 (un centavo de holgura por redondeo). Los cuatro coinciden con el punto 3 del dictamen.
- Al aprobar se comprueba que los días tengan sueldo pagado, pero no que el monto siga igual. Secuencia: se calcula el complemento, se anula la ordinaria, se rehace con otro sueldo y se aprueba la planilla de vacaciones sin recalcular. Sale el complemento viejo. Con sueldo corregido de Q4,000 a Q4,500, y si el promedio no cambia, el ejemplo 1 pagaría Q1,586.67 en vez de Q1,303.33 (Q283.33 de más). Es una secuencia estrecha, limitada a la diferencia de sueldo, y se evita recalculando. Conviene volver a medir al aprobar, en `servidor/src/modulos/planilla/aplicacion/sueldo-de-los-complementos.ts`.
- Si la ordinaria se anula después de aprobar el complemento y se rehace con otro sueldo, el complemento ya pagado no se ajusta ni se avisa. `avisosAlAnular` solo avisa del séptimo. Convendría un aviso parecido al anular.
- El rechazo ocurre antes de saber si hay diferencia. Un goce «con su sueldo» al que no se le debe nada también detiene el cálculo de toda la planilla de vacaciones o del finiquito en lote, si su ordinaria está anulada. El mensaje dice quién es y qué hacer, así que no bloquea sin salida.
- `exigirSueldoPagado`, al registrar el goce, solo mira que un recibo cubra la fecha. `hayDiasSinSueldoPagado` exige además sueldo mayor que cero y que no venga de una novedad. A quien se le pagó el sueldo como novedad a mano se le dejaría registrar el goce, pero después no se podría calcular su complemento. Es raro; convendría usar la misma regla en los dos lugares.
- Siguen como pendientes ya documentados y no bloquean: la constancia del goce no menciona el complemento, la ordinaria no avisa de un complemento sin pagar, el ajuste de provisión de GOCE-2, y las consultas al abogado externo y al contador.
- Comprobado: el hallazgo de la ronda anterior quedó corregido en su causa. `MedidorDeComplementos.medir` rechaza con `complemento_sin_sueldo_pagado` si algún día del goce no tiene sueldo en un recibo vigente. Vale para la planilla de vacaciones y para el finiquito, porque usan el mismo medidor. `AprobarPlanilla` lo vuelve a exigir después del candado de las personas, el mismo que toma `AnularPlanilla`. La prueba de API anula la ordinaria y espera el rechazo al calcular y aprobar la planilla de vacaciones y al calcular el finiquito; sin el arreglo fallaría. Solo leí el código, no corrí pruebas.
- servidor/src/modulos/planilla/aplicacion/medidor-de-complementos.ts: `sueldo.exigir` corre antes de saber si hay complemento. Si se anuló la ordinaria de los días de un goce «con su sueldo», la planilla de vacaciones o el finiquito de todo el grupo se detiene aunque esa persona no tenga comisión ni horas extra. Antes no pasaba. Se resuelve al rehacer la ordinaria y el mensaje lo dice, pero convendría exigirlo solo cuando `elPromedioSuperaElSueldo`, para que sin comisión ni horas extra todo quede igual.
- servidor/src/modulos/planilla/aplicacion/sueldo-de-los-complementos.ts: al aprobar se comprueba que los días tengan sueldo pagado, no que el monto siga igual. Si la ordinaria se anula y se rehace con otro sueldo mientras la planilla de vacaciones está calculada, se aprueba el complemento viejo, con una diferencia igual al cambio de sueldo de esos días. Se evitaría volviendo a medir al aprobar.
- servidor/src/modulos/planilla/dominio/vacaciones/reglas-del-goce.ts: `exigirSueldoPagado` acepta el goce si un recibo cubre el día, mientras que `hayDiasSinSueldoPagado` exige además que ese recibo tenga sueldo mayor que cero. Un goce registrado sobre un recibo sin línea de sueldo se acepta y después detiene la planilla de vacaciones y el finiquito. Es un caso raro; conviene usar la misma regla en los dos lugares.
- Falta una prueba de API que apruebe un finiquito ya calculado con la ordinaria del goce anulada. Hoy solo se prueba el cálculo del finiquito; la aprobación está cubierta con la planilla de vacaciones y con la prueba unitaria, que pasan por el mismo código.
- Rendimiento: `medir` lee el historial completo de la persona una vez por cada goce «con su sueldo», también de quienes no tienen complemento. En el finiquito son todos los goces de la relación que ninguna otra planilla tomó. Con grupos grandes convendría leerlo por lote.
- Pendientes ya anotados en el diseño, que no bloquean: el ajuste de la provisión GOCE-2 antes del cierre de 2027, la constancia que no menciona el complemento, la ordinaria que no avisa de un complemento sin pagar y el complemento pagado en un finiquito que no entra en el historial de un reingreso.
