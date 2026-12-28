**PL-20: dictamen contable y fiscal (Bono 14 y aguinaldo).** Revisé código y diseño; no corrí pruebas.
Rutas: `P/` = `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/`; `C/` = la misma carpeta con `contabilidad/`. Marcas: [Ley], [Práctica], [Opinión]. `abogado.md` no menciona Bono 14, aguinaldo ni provisiones: la parte laboral sigue sin dictamen propio.

## 1. Veredicto: correcto con ajustes
La partida base está bien: carga la provisión y solo la diferencia va al gasto. **No se puede reutilizar tal cual para toda la planilla.** Los ajustes A1 a A5 (sección 3) van antes de pagar en julio.

## 2. Qué ya existe y está bien
| Tema | Dónde | Juicio |
|---|---|---|
| Provisión mensual de 1/12 de la base ordinaria, por persona | `P/dominio/calculo/provisiones.ts:48-56` | Correcto. El costo llega al mes y a la siembra donde se trabajó |
| Reparto de esa provisión entre labores | `P/dominio/reparto/cargas.ts:8-29` | Correcto |
| Cargo a la provisión y exceso al gasto | `P/dominio/provisiones/cargo-a-provisiones.ts:29-42`; `C/dominio/hechos/reglas/planilla-lineas.ts:71-81` | Correcto, no duplica el gasto |
| El 30-06 pertenece al período que cierra; la semana que cruza se parte por días | `P/dominio/provisiones/periodos-de-prestacion.ts:19-23`; `P/aplicacion/casos-uso/planillas/periodo-cerrado-de-provisiones.ts:25-39` | Correcto |
| Saldo inicial dentro del saldo de provisión | `P/migraciones/0060_...sql:41-68` | Correcto: un corte al 31-12-2026 entra al período jul-2026/jun-2027 |
| Cálculo por persona, con saldo inicial y lo ya pagado | `P/dominio/calculo/finiquito/aguinaldo-y-bono-14.ts:204-210`; `finiquito/saldo-inicial.ts:42-61` | Reutilizable. `P/aplicacion/lo-debido-de-la-prestacion.ts:50-79` ya lo usa fuera del finiquito, pero solo para avisar |
| Bono 14 y aguinaldo sin IGSS, IRTRA, INTECAP ni ISR | `P/dominio/naturalezas.ts:127-131` | Correcto hasta el 100 % del salario mensual (ver A7) |
| Pago por transferencia, cheque, retiro o efectivo sin banco | `C/dominio/hechos/reglas/planilla-pagos.ts:23-28, 52-72` | Correcto: el pago solo cancela `sueldos_por_pagar` |
| Pago con el dinero guardado de las ventas | `P/aplicacion/casos-uso/pagos/pagar-sin-banco.ts:37, 61, 90`; `C/.../dinero-guardado.ts:77` | Existe. Falta probarlo con Bono 14 |

## 3. Qué falta o está mal
| N.º | Hallazgo | Corrección |
|---|---|---|
| **A1 Alto** | **El cargo se decide por la fecha de devengo, no por el período que se paga** (`reparto-de-provisiones.ts:35-38`). Con devengo antes del 30-06-2027 (por ejemplo, la semana que termina el 26-06), el período cerrado es el del 30-06-2026. El saldo sale en cero, **todo el Bono va al gasto** y la provisión queda viva. Le pasa hoy a la salida manual | Usar el `periodo_de_prestacion` de la línea para escoger el saldo |
| **A2 Alto** | El tipo `bono_14` está reservado, no activo (`P/dominio/datos-de-planilla.ts:25`; `validacion-de-planilla.ts:19`). Si solo se activa, el calculador lo trata como `ordinaria` y **pagaría sueldos** (`calculador-de-planilla.ts:43`). El evento también dice `ordinaria` y así sale la glosa (`datos-del-evento.ts:41`) | Recorrido propio, como el del finiquito, y tipo propio en contrato y glosa |
| **A3 Alto** | Si se aprueba antes de la última planilla de junio, falta provisión: ese faltante va al gasto y el devengo que llega después queda como sobrante | Calcular en junio como **estimado**. Para aprobar, exigir aprobadas las ordinarias que tocan el período, o motivo escrito |
| **A4 Alto** | Persona anterior a 2027 sin saldo inicial: jul-dic 2026 caería como gasto de 2027. La LAT no deduce gastos de otro período (art. 23 e) [Ley] | Antes de aprobar, listar a quien no tiene saldo inicial o lo tiene sin provisión. Se corrige la carga, no se manda al gasto |
| **A5 Alto** | **El sobrante no tiene salida.** `sobrante_de_provision` solo acepta `ajuste_del_cierre` (`configuracion-de-contabilidad.ts:75-85`), pero no existe ese ajuste: los movimientos son `devengo`, `cargo` y `liberacion` (`movimientos-de-provision.tablas.ts:59`) y solo libera el finiquito. Una partida manual descuadra el auxiliar, y el sobrante tapa el faltante del año siguiente | PL-20 ya calcula el monto legal, que era lo que faltaba (diseño §34, líneas 6537-6545). Ofrecer «liberar el sobrante al pagar completo», con movimiento propio |
| A6 Medio | Aprobar exige que el mes del IGSS no esté presentado (`aprobar-planilla.ts:104`), aunque el Bono 14 no lleve cuotas | No exigirlo en `bono_14` ni `aguinaldo` |
| A7 Medio | La línea nunca paga ISR, aunque pase del 100 % del salario mensual. El tope quedó para la fase 2 (`naturalezas.ts:93`) | La planilla especial paga solo lo legal. Lo voluntario va en otra línea, como bonificación voluntaria, que sí cotiza y tributa |
| A8 Medio | El sistema paga al sueldo fijo el **mayor** entre salario vigente y promedio (`configuracion-de-finiquito.ts:33-37`). El Decreto 42-92 art. 2 dice **promedio** para el Bono 14 [Ley]. Cada aumento dará faltante | Ver pregunta 1 |
| A9 Bajo | Con reserva de indemnización encendida, el Bono 14 genera otra provisión de 8.33 % (`provisiones.ts:35-53`) | Aceptable: la base es la remuneración anual. Mostrarla aparte. Está apagada en la finca |

## 4. Reparto del costo cuando lo pagado difiere de lo provisionado
- La parte provisionada **no se vuelve a repartir**: ya se cargó a cada siembra mes a mes.
- Hoy el exceso de una novedad sin labor queda en la persona (`P/dominio/reparto/lineas-directas.ts:37-44`; `destinos.ts:5-15`). Va a `mano_de_obra_de_produccion`, `planilla_administracion` o `planilla_ventas` según su ficha, y **no llega a ninguna siembra**. La transitoria «mano de obra por asignar» no queda descuadrada.
- **Recomiendo conservarlo** [Opinión]. El exceso suele ser pequeño, y muchas siembras del período ya se cosecharon o vendieron. Repartirlo obligaría a reabrir costos.
- El reporte debe decir cuánto fue al gasto sin siembra. Si pasa de un umbral, por ejemplo 5 % de lo pagado, avisar: casi siempre será un saldo inicial malo (A4).
- El sobrante de producción va a `recuperacion_de_provisiones_laborales`, que ya existe (`planilla-lineas.ts:152-163`).

## 5. Fechas, meses y cierre
- **Fecha de devengo: la del pago, del 1 al 15 de julio.** Así el 30-06 el balance muestra la provisión completa y en julio la deuda pasa a sueldos por pagar. Con devengo el 30-06, la semana que termina el 3-07 dejaría la provisión en negativo en el mayor.
- Que se pague en julio lo provisionado desde el julio anterior es correcto: el gasto ya quedó en su mes y julio solo recibe la diferencia.
- Aguinaldo: la segunda mitad, de enero, sigue como pasivo al 31-12. Un faltante conocido se registra en diciembre, no en enero.
- Mes cerrado: la aprobación ya pide período contable abierto si la empresa lo exige (`aprobar-planilla.ts:176`). Anular hace la partida contraria con la fecha de la anulación (`planilla-aprobada.ts:40-55`).

## 6. Impuestos
| Tema | Respuesta |
|---|---|
| IGSS, IRTRA, INTECAP | No. Aguinaldo: Decreto 76-78 art. 15. Bono 14: el Decreto 42-92 no trae norma propia; se apoya en su art. 5 (supletorio) y el Acuerdo 1421 del IGSS art. 4. Los leí en fuente secundaria |
| ISR del trabajador | Exentos hasta el 100 % del salario ordinario mensual, cada uno por separado: LAT art. 70, numerales 5 y 6 [Ley]. Según Vesco, el Decreto 13-2026 no cambió ese artículo |
| Deducible para la empresa | Hasta el 100 % del salario mensual: LAT art. 21 numeral 5. Debe estar respaldado con la planilla del IGSS cuando corresponda: art. 23 f [Ley] |
| Fecha de la deducción | Lo provisionado de jul-dic queda sin pagar al 31-12. Lo considero gasto devengado del año [Opinión]; **no localicé un criterio de la SAT**, lo confirma el contador del cliente. En el régimen simplificado sobre ingresos no cambia el ISR |
| Pago en efectivo | Ya hay aviso por recibo desde el umbral de bancarización (`P/dominio/pagos/avisos-de-pago.ts:60-68`), solo si soporte cargó la cifra |

## 7. Partidas de ejemplo (una persona de producción)
**A. Provisión suficiente.** Sueldo Q4,200. Saldo inicial al 31-12-2026 Q2,100 + 6 × Q350 = Q4,200. Bono Q4,200.
| Cuenta | Debe | Haber |
|---|---:|---:|
| Provisión de Bono 14 | 4,200.00 | |
| Sueldos por pagar | | 4,200.00 |

**B. Faltante.** Sube a Q4,500 el 1-01-2027. Provisión 2,100 + 6 × 375 = Q4,350. Con «el mayor», Bono Q4,500.
| Cuenta | Debe | Haber |
|---|---:|---:|
| Provisión de Bono 14 | 4,350.00 | |
| Mano de obra de producción | 150.00 | |
| Sueldos por pagar | | 4,500.00 |

Con el promedio de la ley, (25,200 + 27,000) ÷ 12 = Q4,350, y no habría faltante.

**C. Sobrante.** Jornalero: ordinario Q19,200 (jul-dic) + Q20,400 (ene-jun) = Q39,600; Bono Q3,300. El saldo inicial se declaró en Q1,800 y era Q1,600. Provisión 1,800 + 1,700 = Q3,500.
| Cuenta | Debe | Haber |
|---|---:|---:|
| Provisión de Bono 14 (pago) | 3,300.00 | |
| Sueldos por pagar | | 3,300.00 |
| Provisión de Bono 14 (liberación, **hoy no existe**) | 200.00 | |
| Recuperación de provisiones laborales | | 200.00 |

Si en 2026 ese gasto se dedujo, los Q200 son renta gravada de 2027 [Opinión].

**Pago, igual en los tres casos** (ejemplo A): Debe Sueldos por pagar 4,200.00.
| Forma | Haber 4,200.00 |
|---|---|
| Transferencia o cheque | Banco |
| Efectivo retirado del banco | Efectivo para planilla (antes: Debe Efectivo para planilla / Haber Banco) |
| Dinero guardado de las ventas | Caja general de planilla, que recibe antes lo que sale del dinero guardado |

## 8. Pruebas mínimas
1. Los casos A, B y C, y que provisión inicial + devengos − cargos − liberación dé cero.
2. Semana del 27-06 al 03-07, y Bono 14 con devengo anterior al 30-06.
3. Persona sin saldo inicial, y persona con un anticipo ya pagado del mismo período.
4. Anulación en un mes posterior. Pago por cada forma.
5. Aguinaldo 50 % en diciembre y 50 % en enero: con la primera mitad no se libera nada.

## 9. Preguntas para el representante
| N.º | Pregunta | Recomendación |
|---|---|---|
| 1 | ¿Bono 14 del sueldo fijo por el promedio de la ley o por el mayor? | Lo decide primero el abogado. Contablemente sirven los dos. Debe ser **la misma regla** en la planilla especial y en el finiquito |
| 2 | ¿El sobrante se libera al pagar completo o se deja para revisión? | Proponerlo al aprobar, con el monto a la vista, y liberarlo si se confirma |
| 3 | ¿Se permite pagar antes del 30 de junio? | Sí, como anticipo del período, con complemento en julio. Exige A1 |
| 4 | ¿El exceso se reparte entre siembras? | No; gasto de producción y aviso si pasa del umbral |

Para `arquitecto-de-datos`: saldo por período de la línea (A1), liberación en planillas que no son finiquito (A5) y un solo pago completo por persona, prestación y período.

## 10. Fuentes
- Decreto 42-92, arts. 1 a 6, texto leído completo: [ONSEC/MCD](https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf).
- LAT, Decreto 10-2012, arts. 21, 22, 23 y 70, leídos en resumen automático de la [copia de ICNL](https://www.icnl.org/resources/library/ley-de-actualizacion-tributaria): cotejar antes de citarlos en pantalla.
- Decreto 13-2026 y art. 70: [Vesco](https://vescco.tax/blog/como-calcular-el-isr-2026-en-guatemala-guia-tecnica-y-calculadora/) (secundaria).
- Decreto 76-78 art. 15 y Acuerdo 1421 art. 4: [Living in Guatemala](https://livinginguatemala.com/es/tramites/aguinaldo-descuentos-isr-igss/) (secundaria; falta el texto oficial).

