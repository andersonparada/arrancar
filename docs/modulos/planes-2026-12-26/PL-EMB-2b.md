# PL-EMB-2b

## Decisión del representante

# Decisiones del representante: PL-EMB-2b, primera entrega (2026-12-27)

**Resultado: todo queda decidido y nada se escala al dueño.** La primera entrega cubre a una persona con una sola orden, sea embargo o pensión. Si otra orden pudo haber tomado ese dinero, sigue frenado entero, como hoy. No escribí archivos ni corrí pruebas.

**Antecedentes que mandan**
- **Dueño, 2026-12-24:**
  - El primer cliente es la finca de su papá y aceptó el recorte de la lista. Los embargos quedaron en «Solo si lo usa».
  - No habrá consulta con un litigante por ahora. Lo dudoso se retiene y no se paga.
  - Los casos raros se anotan y no se programan.
- **P3 de §43.17 (representante, 2026-12-24):** lo retenido por una orden mal registrada «debe poder devolverse sin resolución».

## 1. Alcance de la primera entrega

**Entra**

| # | Qué | Por qué |
|---|---|---|
| 1 | Corregir la cuota o el total de una orden ya aplicada, con segunda persona | Sin eso no se puede medir el error (H1) |
| 2 | Corregir la clase de alimentos a común, de la orden entera | Hoy se pasaría del límite legal. Cerrar la orden y registrar otra devolvería también lo que sí era del acreedor |
| 3 | Salida para la pensión registrada como embargo común (condiciones en la decisión 7) | Es un error fácil en una finca y perjudica a los hijos |
| 4 | Devolver sin resolución por las cinco causas, con el monto medido por el servidor, un documento de respaldo y segunda persona | Es salario del trabajador |
| 5 | Protecciones H3, H4 y H6 | Sin ellas el mismo dinero podría salir dos veces, o se le pagaría de menos al acreedor |
| 6 | Reabrir la orden que se había cerrado por cubierta | D4: el saldo vuelve a subir |
| 7 | Pago de la devolución a quien ya no trabaja, y devolución de un finiquito pagado sin reabrirlo | El extrabajador no tiene siguiente planilla |
| 8 | Pantallas de lo anterior y la guía de una página | Sin ellas nadie lo puede usar |

Corresponde a los commits 1 a 7 del arquitecto, con estos recortes:
- **Otra orden en el mismo recibo:** se devuelve solo si `falta(otras)` da cero. Así se resuelve la orden registrada dos veces (caso 4). Si da más de cero, o no se puede medir, la línea entera sigue frenada y la pantalla dice por qué. No se devuelve una parte.
- **Tabla de líneas:** se crea completa desde ahora, con `frenado_para_otras` en cero, para no migrar otra vez al hacer L4.
- **Clase corregida solo en parte** (unos atrasos sí y otros no): no se programa. Queda frenado y se pide aclaración.

**No entra**

| Qué | Cuándo |
|---|---|
| L4, frenar solo la diferencia (commit 8) | Es la pieza siguiente. No detiene la entrega a la finca |
| Traslado por corrección y F5 (commit 9) | Cuando un cliente tenga a una persona con dos órdenes |
| A3, L5 automático y lugar o monto fijado por el juez | Frenado, con instrucciones del juzgado |
| D8 automático | Solo se informa. La partida va a mano |
| Archivos protegidos, vínculo de la ampliación, recepción de una cadena, desempate por hora y reporte a una fecha | Anotado, sin fecha |
| Reserva en partidas manuales | Anotado. Mientras tanto, en esas partidas solo se escribe la referencia EMB- |

**Cuándo hace falta.** Se mantiene el recorte del dueño: no detiene el arranque de una finca sin órdenes.
- **Si el papá dice que sí hay un embargo o una pensión:** esta entrega, PL-EMB-1 y la guía de consignación van antes del primer pago de esa persona. No encontré esa guía en `docs/guias/`.
- **Si dice que no:** es lo primero después del arranque, porque la orden llega sin aviso.

**PL-8h y PL-10e no entran.** Van antes del primer finiquito de una persona con una orden, y PL-8h también antes de liquidar una temporada en grupo.
- **Mientras tanto,** la guía dice que a esa persona se le hace un finiquito aparte, usando solo su fecha de retiro, y que se revisen las órdenes antes de presentar el mes del IGSS.
- **Límite:** si dos personas del mismo grupo terminan el mismo día, hoy no se pueden separar.

## 2. Preguntas del abogado

| # | Decisión | Por qué | Estado |
|---|---|---|---|
| 1. Dos puertas | **Sí, con el recorte de arriba.** La puerta 2 no impide aprobar la planilla. Al registrar una segunda orden se avisa que ese dinero puede quedar frenado. No se promete una fecha en pantalla | El día de pago no se detiene, y frenar protege ante los acreedores | Decidida |
| 2. Devolver de más sin resolución | **Sí,** con segunda persona. Quien autoriza no paga. Lo retenido tras el cese exige un levantamiento comunicado por el juzgado. Quien autoriza confirma que ninguna resolución le da otro destino a ese dinero | P3 ya lo pedía. La certeza media de T1 se cubre con esa confirmación | Decidida |
| 3. Cheque o efectivo | **Sí a los dos.** Con Bancos: cheque o transferencia. Sin Bancos: efectivo con recibo firmado, solo para quien ya no trabaja. Quien sigue trabajando y no tiene Bancos lo recibe con su planilla | Mucha gente de campo no tiene cuenta. Cambia la respuesta 11 de PL-EMB solo en las devoluciones: al acreedor sigue sin cheque hasta PL-EMB-3 | Decidida |
| 4. Lo ya entregado de más (D8) | **El sistema informa y la guía explica:** avisar al juzgado y pagar al trabajador la parte que no se podía embargar con fondos de la empresa. No se automatiza ni se descuenta de cuotas futuras | La certeza es media-baja y hay dinero de la empresa. La guía manda a consultar al abogado y al contador antes de pagar | Decidida |
| 5. Levantamiento con la planilla aprobada y sin pagar | **Terminar la orden, anular y recalcular,** si nadie ha cobrado. Se recomienda con un aviso, sin obligar. Si alguien ya cobró, o el mes del IGSS ya se presentó, se paga como está y se devuelve por «tras el cese» | No se toca lo pagado ni se atrasa a la cuadrilla por una persona. Falta la prueba que lo fije | Decidida; el abogado confirma la salida en un finiquito, porque F2 pide no pagarlo así |

## 3. Preguntas del arquitecto

| # | Decisión | Por qué | Estado |
|---|---|---|---|
| 6. Corregir cuota y clase de una orden aplicada | **Sí,** con segunda persona, documento y casilla «revisé el oficio». La pantalla pregunta primero: «¿El oficio siempre dijo esto, o el juez lo cambió?». Si lo cambió, se usa la orden que continúa | Corregir un error propio no cambia lo ya cerrado: el recibo pagado queda igual | Decidida |
| 7. De común a alimentos | **Debe haber salida.** Prefiero permitir el cambio en ambos sentidos cuando es la única orden de la persona. Rige desde la siguiente planilla, sin cobrarle al trabajador lo que faltó antes. Lo ya retenido se conserva para la pensión | Si se cierra «por error de registro», se le devolvería al trabajador dinero de sus hijos | Decidida como necesidad; el abogado y `seguridad` confirman la forma antes del commit 1 |
| 8. L4 enseguida | **Sí como pieza siguiente, no como requisito.** No se empieza si atrasa algo de la lista de la finca | La finca tendrá, si acaso, una orden | Decidida |
| 9. Un solo pago por el total autorizado | **Sí, sin parciales** | Menos pasos, un solo recibo firmado y menos riesgo de pagar dos veces | Decidida |

**Condiciones adicionales**
- **Dos personas bastan.** Una pide y paga; la otra autoriza. Si `seguridad` separa también a quien autorizó la corrección, debe dejar una salida para una empresa de dos personas. No hay excepción para una sola persona ni para el superacceso (respuesta 4 de PL-EMB).
- **«Error de registro» no devuelve a ciegas.** Quien autoriza confirma que ningún oficio válido ordenaba retener ese dinero. Si el oficio existe y se leyó mal, se corrige la orden; no se cierra.
- **«No pagar» vigente:** lo de más queda frenado mientras responde el abogado.
- **Plazo:** lo de más se marca urgente desde el primer día y se propone para la siguiente planilla. No bloquea la planilla.
- **Efectivo:** si sale del dinero guardado de las ventas, debe registrarse ahí. Si no, el conteo no cuadraría.

**Configuración: ninguna nueva.** Son fijos el límite legal, la segunda persona y el monto medido por el servidor, porque son ley o control de dinero. `forma_de_reintegro` sigue valiendo para quien trabaja. Al extrabajador no se le ofrece «con la planilla» porque no tendrá otra. Los porcentajes legales siguen como parámetros de Soporte por vigencia.

## 4. Lo que falta confirmar

- **`abogado-laboral-guatemala`, antes del commit 1:** el cambio de común a alimentos. Antes de unir:
  - la salida del finiquito en la pregunta 5;
  - lo de más con un «no pagar» vigente;
  - si sirve el cheque no negociable para quien no tiene cuenta;
  - los textos y la guía.
- **`contador-guatemala`, antes de unir los pagos:** D6, la partida en efectivo y D8. El traslado por corrección espera a su entrega.
- **`seguridad`:** antes del commit 1 y después del 4.
- **Se unen juntos** los commits 3 y 4, como pide el arquitecto.

**Escala al dueño: nada.** Solo para su información: el recorte que aceptó nombra PL-8h, pero no PL-10e. Lo entiendo incluido porque depende de PL-8h. Sigue pendiente la pregunta 9 al papá: si a alguien le descuentan por orden de un juez o por pensión.

## 5. Texto para pegar en `diseno-planilla.md` (después de §43.17)

> **Respuesta del representante del usuario (2026-12-27): PL-EMB-2b, primera entrega.**
>
> _La decidí con el criterio del dueño, que puede revisarla y cambiarla. Antecedentes: primer cliente una finca y recorte aceptado (2026-12-24), consulta con un litigante «no por ahora», respuestas 4 y 11 de PL-EMB y P3 de §43.17._
>
> 1. **Alcance:** una persona con una sola orden. Entran corregir la cuota, el total y la clase de una orden aplicada; devolver lo retenido de más sin resolución por las cinco causas; H3, H4 y H6; reabrir la orden cubierta; el pago al extrabajador; el finiquito ya pagado; las pantallas y la guía. Son los commits 1 a 7 del plan.
> 2. **Con otra orden en el recibo** solo se devuelve si a ella no le faltó nada (`falta(otras)` = 0), como en una orden registrada dos veces. Si no, la línea entera sigue frenada y se dice por qué. La tabla de líneas se crea completa para no migrar después.
> 3. **Después:** L4 es la pieza siguiente, sin detener la entrega a la finca. El traslado por corrección espera a un cliente con dos órdenes en una persona. A3, L5 automático y lo que fije el juez siguen frenados. Lo demás de la fila PL-EMB-2b se anota sin fecha. Una segunda orden avisa; no impide aprobar.
> 4. **Devolver de más** no pide resolución: pide motivo, documento, monto medido por el servidor y segunda persona, y quien autoriza no paga. Tras el cese basta el levantamiento comunicado por el juzgado, y quien autoriza confirma que nada le da otro destino a ese dinero. En un error de registro confirma que ningún oficio válido ordenaba retenerlo. Un solo pago por el total autorizado.
> 5. **Corregir la orden** es para «el oficio siempre lo dijo»; si el juez cambió algo, se usa la orden que continúa. La pensión registrada como común debe tener salida sin devolver al trabajador lo que era de la pensión: se prefiere cambiar la clase en ambos sentidos cuando es la única orden, desde la siguiente planilla y sin cobrar lo que faltó antes. El abogado y `seguridad` confirman la forma antes de programarla.
> 6. **Forma de pago:** con Bancos, cheque o transferencia; sin Bancos, efectivo con recibo firmado solo para quien ya no trabaja. Cambia la respuesta 11 de PL-EMB solo en las devoluciones; al acreedor sigue sin cheque hasta PL-EMB-3. Si el efectivo sale del dinero guardado, se registra ahí.
> 7. **Ya entregado de más:** el sistema informa y la guía explica cómo avisar al juzgado y pagar al trabajador la parte no embargable con fondos de la empresa, después de consultar al abogado y al contador. No se automatiza ni se descuenta de cuotas futuras.
> 8. **Levantamiento con la planilla aprobada y sin pagar:** se recomienda terminar la orden, anular y recalcular. Si alguien ya cobró o el mes del IGSS ya se presentó, se paga y se devuelve por «tras el cese»; en un finiquito, el abogado confirma antes esta salida.
> 9. **Dos personas bastan:** una pide y paga, la otra autoriza. Sin excepción para una sola persona ni para el superacceso.
> 10. **Configuración:** ninguna nueva; lo fijo es ley o control de dinero. Los porcentajes siguen como parámetros legales por vigencia.
> 11. **Cuándo:** si la finca tiene un embargo o una pensión, esta entrega, PL-EMB-1 y la guía de consignación van antes del primer pago de esa persona. Si no, es lo primero después del arranque. PL-8h y PL-10e van antes del primer finiquito de una persona con una orden, y PL-8h también antes de liquidar una temporada en grupo; mientras tanto, a esa persona se le hace un finiquito aparte.
>
> **Escala al dueño:** nada.

**Al pegarlo, cambie también en §16:** las filas PL-EMB-2b, PL-8h y PL-10e, que aún dicen «antes del primer cliente con Planilla». Divida PL-EMB-2b en tres: primera entrega, L4 y traslado por corrección. Las cuatro decisiones de §43.17 siguen por ratificar; no venían en este encargo.

**Archivos**
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/diseno-planilla.md` (§16, §40, §43.1 y §43.17)
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/lista-primer-cliente-finca.md` (preguntas 3 y 8, y pregunta 9 al papá)
- `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/planilla/infraestructura/persistencia/lector-de-relaciones-por-liquidar.drizzle.ts` (el finiquito elige por grupo y fechas)

## Validación del contador

# Validación contable de PL-EMB-2b: partidas y cuadre

**Veredicto: correcto con ajustes.** Las partidas de la sección 4 son correctas y cuadran. El plan tiene un error de cálculo que bloquea (C1) y otros dos que rompen el cuadre si no se corrigen (C2 y C3). Leí código y diseño; no corrí pruebas. Las cifras son ejemplos míos, salvo Q400, Q1,700 y Q2,100, que son del plan.

## 1. Lo que hay que corregir

### C1. BLOQUEA: la fórmula de «de más» resta dos veces lo ya pagado al acreedor

El plan dice: `de más = retenido − correcto(X) − falta(otras) − lo ya salido`. Lo que se le pagó a X es parte de lo correcto de X, así que se descuenta dos veces.

Ejemplo: retenido Q2,500, correcto Q2,100, sin otras órdenes.

| Ya pagado al acreedor | Fórmula del plan | Lo que debe dar | Entregado de más (D8) |
|---|---|---|---|
| Q0 | Q400 | Q400 | Q0 |
| Q1,000 | 2,500 − 2,100 − 1,000 = **Q0** | **Q400** | Q0 |
| Q2,100 | **Q0** | **Q400** | Q0 |
| Q2,300 | **Q0** | **Q200** | Q200 |
| Q2,500 | Q0 | Q0 | Q400 |

En el caso más común, con el acreedor ya pagado, el trabajador no recupera nada y quedan Q400 acreedores para siempre en el auxiliar del beneficiario.

**Fórmula correcta, por línea:**
- `queda = retenido − salido`
- `pendiente de X = max(0, correcto − pagado a X)`
- `de más = max(0, queda − pendiente de X − falta(otras) − lo que reservan los alimentos posteriores)`
- `entregado de más (D8) = max(0, pendiente de X + falta(otras) − queda)`

Notas:
- `falta(otras)` ya viene neta de lo trasladado: `yaEnElRecibo` lo suma. Lo trasladado va en `salido` y no se resta otra vez.
- La prueba `correcto + falta + de más <= retenido` **no detecta** este error. Agregue la igualdad `salido + pendiente de X + falta + de más = retenido` cuando D8 es cero y no hay reserva por alimentos posteriores. Agregue también las cinco filas de la tabla.
- La fórmula de L4 (`retenido − falta − salido`) sí está bien, porque ahí lo correcto de X es cero.

### C2. ALTO: H3 debe corregirse en todas las cifras, no solo en `cifrasDe`

El hallazgo es correcto. Después de devolver Q400:
- Hoy: libre = 2,500 − 400 − 400 = **Q1,700**.
- Correcto: 2,500 − 400 = **Q2,100**.

Si solo se quita `devuelto` de `cifrasDe`, un «no pagar» vigente suelta dinero:
- `enDisputaDe` calcula lo detenido como `pagadoLiberado + detenido` = 0 + 2,100.
- Libre = 2,500 − 2,100 = **Q400 pagables con todo detenido**.

Lo devuelto debe sumarse igual que `pagadoLiberado` en estos cuatro lugares:
- `conLoLiberado`
- `porNoPagar`, dentro de `enDisputaDe`
- `atrasosPorLinea`
- el `tope` de lo liberado, en `estadoDeLaLinea`

Prueba: con «no pagar», devuelto Q400 y retenido Q2,500, libre = Q0.

### C3. ALTO: qué cuenta `salido_de_la_linea`

| Riesgo | Ejemplo | Regla |
|---|---|---|
| Contar la autorización y además su reintegro | 400 + 400 = Q800 por una salida de Q400 | Contar solo las líneas de la autorización viva. El reintegro no suma aparte |
| Olvidar lo liberado y no pagado | Retenido 2,500, disputa 1,100. Se liberan 1,100 a X y se autorizan 400 al trabajador: se comprometen Q400 dos veces | Sumar las liberaciones vigentes sin pagar. `libreDeLaLinea` ya lo hace con `liberable`; la función nueva del plan no |

### C4. MEDIO: un solo pago por varios meses exige un solo acreditado

El evento toma el beneficiario de la **última** retención aprobada (`beneficiario_acreditado_de`), no el de cada línea. Hoy no falla, porque el beneficiario no cambia una vez aplicada la orden. La entrega 1 abre esa edición.
- `CorregirLoQuePide` y `CorregirClase` no deben cambiar el beneficiario.
- `verificar_devolucion` debe exigir que todas las líneas tengan el mismo `beneficiario_acreditado_id`. Si no, se piden devoluciones separadas.

Ejemplo del daño: enero acreditado a P y febrero a Q, Q400 cada mes. Un debe de Q800 a Q deja P con +Q400 y Q con −Q400. La cuenta cuadra y el auxiliar no.

### C5. MEDIO: fecha mínima
Con líneas expresas, la fecha mínima es la **mayor** entre el día de la autorización y el devengo **más reciente** de las líneas devueltas. Si no, se carga el pasivo antes de que nazca.

### C6. MEDIO: faltan dos piezas de la fila PL-EMB-2b, sin decirlo
- **Reporte de retenciones a una fecha de corte.** Sin él, el contador no puede comparar el detalle con el mayor de un mes pasado. Pesa más ahora, porque hay devoluciones y traslados con otra fecha.
- **Reserva en partidas manuales.** D8 se hace a mano, y hoy esa línea mostraría el nombre del beneficiario.

`docs/modulos/diseno-planilla.md` §43.8 las difirió a PL-EMB-2 y la fila 1519 las puso en este paso como obligatorias antes del primer cliente. Recomiendo que el reporte entre en la puerta 1. La reserva puede esperar si la guía ordena no escribir nombres.

## 2. Partidas, con cifras

En todas: cuenta «Retenciones a terceros por pagar», beneficiario acreditado y reserva EMB-.

**A. Ciclo completo con traslado.** Retenido por la orden A Q2,500; correcto Q1,400; le falta a B Q700; de más Q400.

| Hecho | Debe | Haber | Saldo A | Saldo B |
|---|---|---|---|---|
| Planilla aprobada | (dentro del devengado) | Retenciones A 2,500 | 2,500 | 0 |
| Autorizar la devolución | — | — | 2,500 | 0 |
| Trasladar a B | Retenciones A 700 | Retenciones B 700 | 1,800 | 700 |
| Devolver al trabajador | Retenciones A 400 | Banco 400 | 1,400 | 700 |
| Pagar a A | Retenciones A 1,400 | Banco 1,400 | **0** | 700 |
| Pagar a B | Retenciones B 700 | Banco 700 | 0 | **0** |

Cuadre: 1,400 + 700 + 400 = Q2,500.

**B. Cada forma de devolver Q400**

| Forma | Partida | Al anular | Dictamen |
|---|---|---|---|
| Con la planilla | Debe Retenciones 400 / Haber Sueldos por pagar 400 (el neto sube 400) | Se anula la planilla | Correcta |
| Transferencia o cheque | Debe Retenciones 400 / Haber Banco 400 | Sin inverso, se cancela; con inverso, se reversa con esa fecha | Correcta. `formaSegunBancos` ya resuelve el cheque |
| Efectivo | Debe Retenciones 400 / Haber `caja_general_de_planilla` 400 | Se reversa con la fecha de la anulación | Correcta. Sin la rama nueva, la regla falla con `HechoIncompleto` por `cuentaBancariaId` |

- No es gasto, salario ni ingreso. No lleva IGSS y no cambia la base del ISR: el sueldo ya se registró completo.
- Un cheque devuelto o caducado regresa al pasivo; nunca va a «otros ingresos».

**C. Saldo y reapertura.** Total ordenado Q5,000; dos meses de Q2,500; de más Q400 en cada uno.

| Momento | Saldo de la orden | Pasivo |
|---|---|---|
| Cubierta | 5,000 − 5,000 = 0, cerrada | 5,000 |
| Devuelto en un pago de Q800 | 5,000 − 5,000 + 800 = **800, se reabre** | 4,200 (2,100 × 2) |
| Reintegro anulado | 0, se cierra otra vez | 5,000 |
| Anulado **después** de retener otra vez los 800 | 5,000 − 5,800 = **−800** | Q800 de más |

- La última fila falta en las pruebas. Debe avisar, y H6 debe tomar esos Q800 como exceso del total.
- Excepción de D4, correcta: total 5,000, retenido 5,200, devuelto 200; saldo 0 y sigue cerrada.

## 3. Respuestas a lo que se preguntó al contador

**D6. Correcto.** La devolución carga el mismo pasivo, tercero y reserva que recibió el haber. Autorizar no hace partida: sigue siendo un pasivo por el mismo total. Al cierre, el reporte debe mostrar aparte «autorizado por devolver al trabajador».

**Efectivo y dinero guardado.** No debe tomar turno en este paso.
- El pago de retenciones sin Bancos tampoco lo toma y sale de la misma caja general.
- `sacar` solo acepta un pago de planilla o un anticipo, no un reintegro.
- La pantalla no debe ofrecer el dinero de las ventas como origen y debe decirlo.
- Si de hecho salió de ahí, se registra en Cobros como salida a «otro» y el contador reclasifica: Debe `caja_general_de_planilla` 400 / Haber `salidas_por_clasificar` 400. Así la caja no queda en negativo.
- Actualice el texto de `uso-de-roles.ts`: ese rol también paga devoluciones.

**D8. Correcto no automatizarlo.** Pagado Q2,500, correcto Q2,100. El pasivo ya está en cero, así que **nunca se carga otra vez Retenciones**: quedaría deudora por Q400.

| Hecho | Debe | Haber |
|---|---|---|
| La empresa debe responderle al trabajador (lo confirma el abogado) | Pérdidas no deducibles 400. Solo si la recuperación es prácticamente segura: Cuentas por cobrar 400 | Otras cuentas por pagar al trabajador 400 |
| Se le paga | Otras cuentas por pagar 400 | Banco 400 |
| El acreedor devuelve | Banco 400 | Cuentas por cobrar 400 (u otros ingresos, si se llevó a pérdida) |

- No se compensa con la siguiente entrega al acreedor sin orden del juez. Tampoco se le vuelve a descontar al trabajador.
- La partida manual lleva solo la referencia EMB-, sin nombre ni expediente.
- La pantalla debe dar el monto y esta guía, no solo el aviso.

**Traslado por corrección. Correcto.** Debe Retenciones A 700 / Haber Retenciones B 700, con la fecha de la autorización.
- Se asienta aunque el beneficiario sea el mismo, porque cambia la referencia.
- No toca resultados ni patrimonio, así que no se reexpresan ejercicios cerrados.
- Quitarlo la reversa con la fecha en que se quita.
- El `reparto` por fuentes del finiquito no cambia la partida.
- Si A estaba cerrada por cubierta, el traslado sube su saldo. Mientras §43.17 lo rechace, no hay descuadre; si se abre, `ajustar_cierre_por_devolucion` debe correr también ahí.
- Con esto queda validada la partida de PL-EMB-2 que estaba pendiente en §43.17.

**Cambio de clase.** No descuadra: las dos clases usan la misma cuenta, beneficiario y referencia.

**Un solo pago, sin parciales.** De acuerdo: una partida y un debe por orden.

## 4. Pruebas que debe exigir el paso
1. Las cinco filas de C1, con el auxiliar del beneficiario en cero al final.
2. «No pagar» vigente después de devolver Q400: libre Q0.
3. Liberación sin pagar más devolución en la misma línea: la suma no pasa de Q2,500.
4. Dos meses con acreditado distinto: rechazado.
5. Efectivo: partida, y reversa en otro mes.
6. Cheque anulado sin inverso y con inverso.
7. Reapertura, nueva retención y anulación del reintegro: saldo −800 con aviso.
8. El total del mayor de Retenciones es igual al detalle de Planilla por referencia EMB-, a una fecha.

## 5. Preguntas
**Para `representante-del-usuario`:**
1. ¿El reporte a una fecha de corte entra en la puerta 1? **Recomiendo sí.**
2. ¿La reserva en partidas manuales puede esperar, con la guía de «solo la referencia EMB-»? **Recomiendo sí**, y que conste como pendiente.

**Para `abogado-laboral-guatemala`:** en D8, ¿la empresa debe pagarle de inmediato al trabajador, o solo gestionar la devolución ante el juzgado? De eso depende cuándo nace la cuenta por pagar.

## 6. Fuentes

| Tema | Fuente | Tipo |
|---|---|---|
| Embargo de hasta 50 % por alimentos; el mismo salario puede tener varios embargos | Código de Trabajo, art. 97, citado en [Living in Guatemala](https://livinginguatemala.com/es/tramites/embargo-de-salario-guatemala/) | Ley, por fuente secundaria: no pude leer el PDF oficial |
| No compensar activos con pasivos (sostiene D8) | NIIF para las PYMES 2.52, según el [Concepto 522 de 2018, Colombia](https://accounter.co/normatividad/conceptos/compensacion-de-activos-y-pasivos-grupo-dos-concepto-522-de-2018) | Norma técnica, vista en resultados de búsqueda |
| Baja del pasivo al pagarlo (11.36), errores (10.21), obligación y activo contingente (21.4 y 21.13) | [NIIF para las PYMES 2015, IFRS](https://www.ifrs.org/content/dam/ifrs/publications/ifrs-for-smes/spanish/2015/part-a-ifrs-for-smes-standard-es.pdf?bypass=on) | Norma técnica, **de memoria**: el sitio pidió iniciar sesión |
| Pérdida de D8 no deducible | Decreto 10-2012, arts. 21 y 23 | **Mi opinión**, prudente. No confirmé el texto literal; lo confirma el contador del cliente |
| No usar el dinero guardado; reporte en la puerta 1 | — | Buena práctica y mi opinión |

## 7. Condición para programar
C1, C2 y C3 se corrigen en el plan antes del commit 2. C4 y C5 entran en el commit 3. C6 lo decide el representante. Las partidas no necesitan otro cambio que la rama de efectivo y su forma en el contrato.

Archivos que sustentan los hallazgos, bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`:
- `planilla/dominio/embargos/disputa-de-la-retencion.ts`
- `planilla/dominio/embargos/partes-de-la-retencion.ts`
- `planilla/dominio/embargos/lo-reasignable.ts`
- `planilla/infraestructura/persistencia/destino-de-reasignacion.drizzle.ts`
- `planilla/aplicacion/casos-uso/abonos/eventos-de-abonos.ts`
- `planilla/migraciones/0130_pl_emb_1_devoluciones.sql` y `0139_pl_emb_1_para_medir.sql`
- `contabilidad/dominio/hechos/reglas/planilla-reintegros.ts` y `planilla-retenciones.ts`
- `cuentas-por-cobrar/dominio/salidas/reglas-de-salida.ts`

## Reglas del abogado

# Dictamen laboral: reglas de PL-EMB-2b (2026-12-27)

**Veredicto: correcto con ajustes.** El freno actual protege frente a los acreedores. Pero deja sin salida dinero que es salario del trabajador, y eso también expone al patrono.

No corrí pruebas ni escribí archivos.

**Tres ideas que ordenan todo:**
1. Lo que ninguna orden podía tomar es salario. Se devuelve sin pedir resolución.
2. Lo que una orden tomó bien solo cambia de destino si lo dice el juzgado.
3. Un recálculo nunca le cobra al trabajador lo que otra orden dejó de tomar en un período ya pagado.

## 1. Fuentes

Leí los textos en WIPO Lex con una herramienta que resume. Falta cotejarlos con el Diario de Centro América.

| Regla | Tipo | Fuente | Certeza |
|---|---|---|---|
| Salario mínimo inembargable. En los tramos de Q300 o más al mes, 65 % inembargable, es decir 35 % embargable | Ley | [Código de Trabajo (CT)](https://www.wipo.int/wipolex/es/text/493787) art. 96 | Alta |
| Alimentos: hasta 50 %, con prioridad, para los presentes y los debidos desde seis meses antes del embargo. Los comunes, «hasta el diez por ciento más». Quien paga deja libre lo no embargable aunque haya varios embargos | Ley | CT art. 97 | Alta |
| La indemnización solo se embarga en los términos del art. 97 | Ley | CT art. 82 a | Alta |
| El salario se liquida completo en cada período | Ley | CT art. 93 | Alta |
| Los derechos que da el Código prescriben en dos años | Ley; aplicarla a esta devolución es lectura mía | CT art. 264 | Media |
| Se retiene «la parte correspondiente» por oficio. Si el ejecutado cambia de cargo, el embargo sigue sobre el nuevo sueldo | Ley | [CPCyM](https://www.wipo.int/wipolex/en/legislation/details/2015) art. 307 | Alta |
| El deudor del ejecutado es depositario y no puede pagarle | Ley; llevarla entera a sueldos es lectura mía | CPCyM arts. 35 y 304 | Media |
| Pagar o consignar levanta el embargo. Ampliarlo o reducirlo lo decide el juez. El sobrante vuelve al ejecutado por mandato judicial | Ley; el art. 321 trata del remate y aquí es analogía | CPCyM arts. 300, 309, 310 y 321 | Alta en el texto; media en la analogía |
| Desobedecer una orden de autoridad: multa de Q5,000 a Q50,000 | Ley, por fuente secundaria | [Código Penal art. 414](https://www.conceptosjuridicos.com/gt/articulos/codigo-penal-articulo-414/) | Media |

**No hallé** norma ni sentencia guatemalteca sobre cómo devolver salario embargado de más. Lo que sigue sin fuente directa es opinión mía.

## 2. Qué está bien y qué está mal

| Punto | Juicio | Regla correcta |
|---|---|---|
| No pagar lo disputado sin resolución y segunda persona | Bien | Se mantiene |
| Un embargo escrito a mano sobre el tope impide aprobar | Bien | Se mantiene |
| Devolver exige siempre una resolución que lo ordene (`SolicitarDevolucion`) | **Mal** para lo retenido de más | El límite lo pone la ley, no el juez. Basta la medición del servidor y una segunda persona |
| Con otra orden en el período, toda la línea queda frenada | **Mal** | Se frena solo lo que la otra orden habría tomado; el resto se devuelve |
| Lo de una orden registrada por error, o posterior al cese, no se puede devolver | **Mal.** Es el riesgo laboral más claro | Se devuelve sin resolución (error) o con el mismo levantamiento (cese) |
| La devolución no sale por cheque | **Riesgo** con quien ya no trabaja y no tiene cuenta | Ver §6 |

## 3. Devolver lo retenido de más

**Qué es «de más»**
- a) Lo que pasa del límite legal.
- b) Lo que pasa de lo que pide el oficio: cuota mal digitada, o más del total ordenado.
- c) Lo retenido a quien no tiene orden, o por una orden registrada dos veces.
- d) Lo retenido después del cese de la orden.
- e) La indemnización tomada para una orden que no puede alcanzarla.

**Reglas**

| # | Regla | Certeza |
|---|---|---|
| D1 | Se rehace el recibo con los datos correctos. **Al trabajador le toca** lo retenido en total menos el total correcto. Lo que se mueve entre órdenes no se le devuelve | Alta |
| D2 | No pide resolución. Pide motivo, el documento que muestra el error, el monto máximo que mide el servidor y una segunda persona. Quien autoriza no paga | Media-alta |
| D3 | Si otra orden válida cabía en ese recibo y no se le retuvo por el error, el servidor le pasa su parte **sin resolución**, porque su propio oficio ya la ordenaba. También con segunda persona | Media-alta |
| D4 | Lo devuelto **deja de contar como abonado** a la orden: su saldo vuelve a subir. Si ya estaba cerrada por cubierta, se reabre por esa diferencia. No aplica a lo que pasó del total ordenado | Alta |
| D5 | Plazo: de inmediato y, a más tardar, con la siguiente planilla. La ley no da plazo especial, pero ese salario ya está vencido | Media |
| D6 | No es un ingreso nuevo: no paga IGSS ni ISR otra vez, ni suma para aguinaldo, Bono 14 o indemnización. Lo confirma `contador-guatemala` | Alta en lo laboral |
| D7 | Una orden que llega antes de devolver frena solo lo que podía tomar **de ese período y dentro de su límite**, si rige desde entonces, alcanza lo retenido o no está claro. Si rige después, se devuelve | Media |
| D8 | Si ya se entregó al acreedor o al juzgado, se informa enseguida al juzgado. La parte inembargable se le paga al trabajador con fondos de la empresa, que la reclama aparte. No se descuenta sola de cuotas futuras sin resolución | Media-baja |
| D9 | El sistema nunca da por prescrita la devolución ni la pasa a ingreso | Alta |

**Casos.** En todos, la «base» ya es la embargable y supera el mínimo.

| Caso | Se retuvo | Correcto | Resultado |
|---|---|---|---|
| **1. Sobre el límite.** Común, base Q6,000, pide Q2,500, debe Q10,000 | Q2,500 | 35 % = Q2,100 | Q400 al trabajador, Q2,100 al acreedor. Saldo de la deuda: Q7,900, no Q7,500 |
| **2. Cuota mal digitada.** El oficio dice Q500 y se escribió Q650 | Q650 | Q500 | Q150 al trabajador, aunque cupieran en el 35 % |
| **3. Error con dos órdenes.** Base Q8,000, tope Q2,800. A pide Q1,500 y se escribió Q2,000; B pide Q1,200 | A Q2,000 y B Q800 | A Q1,500 y B Q1,200 | De los Q500 de A, Q400 pasan a B y Q100 al trabajador |
| **4. Orden doble.** El mismo oficio, dos veces a Q500 | Q1,000 | Q500 | Q500 al trabajador. La orden cerrada por error no frena a la buena |
| **5. Caso 1 ya entregado** | Q2,500 entregados | Q2,100 | Q400 al trabajador con fondos de la empresa y aviso al juzgado. Partida del contador |

## 4. Recalcular al levantar una orden

| # | Regla | Certeza |
|---|---|---|
| L1 | La orden deja de retener desde la fecha que diga la resolución; si no la dice, desde que la empresa la recibe. Nombrar una orden no la levanta | Media-alta |
| L2 | Planilla sin aprobar: se recalcula. Aprobada y sin ningún pago: se anula y se recalcula. Pagada: no se toca el recibo y rigen L3 a L6 | Alta |
| L3 | **Lo retenido antes del cese** sigue el destino que diga el oficio. Si calla, ni se paga ni se devuelve, y se pide aclaración | Media-alta |
| L4 | Si manda devolver y hay otra orden B, se frena para B solo lo que habría tomado sin A, menos lo que ya tomó y sin pasar de su saldo. **El resto se devuelve ya** | Media |
| L5 | Lo frenado para B sale con resolución, porque el juez de A dijo «al trabajador» y el de B ordenó retener. Se piden instrucciones en los dos expedientes | Media |
| L6 | Desde el período siguiente, B toma su lugar completo dentro del límite. No recupera del salario nuevo lo que le faltó en meses pasados, salvo que su total siga pendiente y quepa en la cuota ordenada | Media-alta |

| Caso | Cuenta | Resultado |
|---|---|---|
| **6.** Base Q8,000, tope Q2,800. A común Q2,000; B común pide Q1,500 y tomó Q800. Se levanta A: «devuélvase» | B sola: Q1,500; le faltan Q700 | De los Q2,000 de A: **Q1,300 al trabajador ya** y Q700 frenados. Hoy se frenan los Q2,000. Los Q800 de B siguen igual. Desde el mes siguiente, B retiene Q1,500 |
| **7.** Igual, pero a B solo le quedan Q300 de deuda | Le faltan Q300 | Q1,700 al trabajador y Q300 frenados |
| **8.** Igual al 6, pero el oficio calla | — | Los Q2,000 siguen frenados hasta la aclaración |

## 5. Líneas tras el cese de la orden

| # | Regla | Certeza |
|---|---|---|
| T1 | Lo retenido en un período que termina el día del cese o después es salario. El mismo levantamiento basta para devolverlo, **aunque calle sobre lo anterior** | Media |
| T2 | La excepción es una resolución posterior que le dé otro destino expreso a ese dinero | Media |
| T3 | Si existe B, se aplica D3 y no L5: A ya no debía retener, así que la parte de B le pasa como corrección, sin resolución | Media |
| T4 | Sin levantamiento comunicado por el juzgado no hay cese. No basta la copia que trae el trabajador ni un recibo del acreedor | Alta |

- **Caso 9.** Levantamiento recibido el 10 de diciembre, que no dice nada de lo retenido. Noviembre: Q2,000. Diciembre: Q2,000 por no terminarla a tiempo. Diciembre se devuelve completo; noviembre espera aclaración.
- **Caso 10.** El caso 9 con la orden B del caso 6. De los Q2,000 de diciembre, Q700 pasan a B y Q1,300 al trabajador.

## 6. Finiquitos

| # | Regla | Certeza |
|---|---|---|
| F1 | El fin de la relación **no levanta la orden**. Se informa al juzgado la fecha de retiro y lo retenido. `conservar` es el valor correcto; no recomiendo `terminar` | Media-alta |
| F2 | Finiquito sin pagar: se anula y se recalcula, nunca se paga y se corrige después | Alta |
| F3 | Finiquito pagado: lo de más se devuelve aparte, sin reabrirlo. Que el trabajador haya firmado no lo extingue | Media-alta |
| F4 | Se mide por fuente. La indemnización solo responde por alimentos privilegiados cuya orden la alcance. Aguinaldo y Bono 14, solo si la orden los alcanza | Alta en indemnización; media en lo demás |
| F5 | El traslado a B toma solo de las fuentes que B alcanza. Una orden común nunca recibe dinero de la indemnización | Media-alta |
| F6 | Se avisa al extrabajador con constancia. Si no aparece, el dinero queda como deuda; consignarlo es trámite de abogado | Media |

- **Caso 11.** Orden común con base salarial de Q6,000 e indemnización de Q20,000. Se retuvo el 35 % de Q26,000 = Q9,100. Lo correcto es Q2,100. **Se devuelven Q7,000** sin resolución.
- **Caso 12.** Alimentos que alcanzan la indemnización, mismas cifras: el tope es el 50 % de Q26,000 = Q13,000. Los Q9,100 estarían bien si la orden los pide.
- **Caso 13.** Finiquito pagado con Q3,000 retenidos y no entregados. Llega «levántese y devuélvase»: Q3,000 al extrabajador, sin otro finiquito.

**Hueco práctico:** la devolución sale por transferencia o con la siguiente planilla, y no admite cheque. Un extrabajador de finca sin cuenta no tiene siguiente planilla. Debe abrirse el cheque o el efectivo con recibo firmado. La razón para prohibir el cheque era PL-CHQ, que ya está hecho. No comprobé si con Bancos encendido admite efectivo.

## 7. De alimentos a embargo común

| # | Regla | Certeza |
|---|---|---|
| A1 | **Se levantan los alimentos y queda un común:** desde el período siguiente, el común pasa del 10 % adicional al 35 %. A quien gana el mínimo o menos no se le retiene nada | Alta |
| A2 | Lo ya retenido por alimentos no pasa solo al común: rigen L3 a L5. Se mide al común con el límite que tendría **sin** alimentos | Media |
| A3 | **Los alimentos siguen vigentes** y una resolución favorece al común: pasa solo hasta completar su 10 % y el tope total. Si la resolución pide más o no da cifra, se frena y se pide aclaración. El patrono no decide contra la prioridad de los alimentos | Media |
| A4 | **La orden se registró como alimentos y era común** (o eran atrasos de más de seis meses): es error de registro. Lo que pase del 35 %, y todo lo tomado de la indemnización, se devuelve sin resolución | Media-alta |
| A5 | **El juez cambia la clase:** rige desde que se recibe. Lo anterior solo cambia si él lo dice | Media |
| A6 | Que termine la pensión corriente **no vuelve común** la deuda que nació durante el embargo: la ley cuenta desde seis meses antes de él | Media |

| Caso | Cuenta | Resultado |
|---|---|---|
| **14.** Base Q8,000. Alimentos Q2,500; el común pide Q2,000 y tomó Q800 (10 %). Se levantan los alimentos: «devuélvase» | Común solo: Q2,000, menor que Q2,800. Le faltan Q1,200 | Q1,300 al trabajador ya y Q1,200 frenados. Desde el mes siguiente, Q2,000 |
| **15.** Trabajador con salario mínimo, alimentos Q1,500 y común Q0. Se levantan: «devuélvase» | El común solo: Q0 | Q1,500 al trabajador. El común sigue en Q0 |
| **16.** Alimentos vigentes Q3,600; el común tomó Q400 por el tope total de Q4,000 y pide Q2,000. Una resolución favorece al común | Su máximo es Q800 | Pasan Q400 como máximo |
| **17.** Base Q8,000. Registrada como alimentos, Q4,000; era común | Q2,800 | Q1,200 al trabajador |

## 8. Qué es indispensable y qué puede esperar

El diseño pide hoy todo PL-EMB-2b antes del primer cliente **con Planilla**. Propongo dividirlo en dos puertas; lo decide `representante-del-usuario`, porque cambia una decisión suya.

**Puerta 1: antes del primer cliente con un embargo, aunque sea uno solo**

| Qué | Por qué |
|---|---|
| Devolver de más sin resolución (D1, D2, D4 a D7 y D9), con reapertura de la orden cubierta | Hoy no hay salida legal para un error propio |
| Devolver lo de una orden registrada por error o dos veces (caso 4) | Se le descuenta a quien no debe |
| Devolver lo retenido tras el cese (T1, T2 y T4) | Pasa con una sola orden y un oficio que llega a fin de mes |
| Lo mismo en finiquitos, con un medio de pago para quien no tiene cuenta (F2 a F4) | El extrabajador es quien más demanda |
| Reclasificar alimentos mal registrados (A4) | Error fácil, y pasa del límite legal |
| PL-8h y PL-10e, pendientes en §16 | Sin ellos puede no haber cómo rehacer un finiquito |
| Guía de una página: qué hacer si ya se entregó de más (D8), pedir aclaración, consignar y guardar el oficio original con sello de recibido | Cubre lo que el sistema todavía no hace |

**Puerta 2: antes de aprobar la primera planilla de una persona con dos órdenes**

| Qué | Mientras no exista |
|---|---|
| Frenar solo la diferencia al levantar (L4) | El dinero queda frenado: seguro ante los acreedores, injusto para el trabajador |
| Traslado sin resolución por error (D3 y T3) | Igual |
| Común tras alimentos (A2 y A3) y traslado en finiquitos (F5) | Frenado, con instrucciones del juzgado |
| Favorecida que no corrió en el recibo | Frenado. Regla: se mide como si hubiera corrido, solo si su orden regía ese período |
| Lugar o monto fijado por el juez | Se cambia la cuota con motivo y resolución |

La segunda orden llega sin aviso. Si la puerta 2 no está lista al vender, debe haber un compromiso de fecha y un aviso en pantalla. **Si solo se puede adelantar una pieza, que sea L4.**

**Puede esperar:** archivos protegidos, vínculo visible de la ampliación, recepción de una cadena y desempate por hora. El reporte a una fecha de corte y la reserva en partidas manuales también, si el contador lo acepta y nadie escribe nombres ni expedientes en ellas: solo la referencia EMB-.

## 9. Para `arquitecto-de-datos`

- Tipo de autorización `devolver_de_mas`, sin resolución, con causa: `sobre_el_limite`, `sobre_lo_ordenado`, `error_de_registro`, `tras_el_cese` o `fuente_no_embargable`. En `tras_el_cese` se enlaza el levantamiento.
- Guardar la medición de antes y la corregida del recibo.
- Traslado con causa `correccion`, sin resolución, separado del que ordena un juez.
- Lo devuelto resta de lo abonado, salvo lo que pasó del total ordenado.
- Lo frenado por otra orden se guarda como monto, no como toda la línea.

## 10. Preguntas para `representante-del-usuario`

1. ¿Se aceptan las dos puertas? **Recomiendo sí**, con la puerta 1 sin excepción.
2. ¿Devolver de más sin resolución, con segunda persona? **Sí.** Exigirla deja al trabajador sin su salario por un error de la empresa.
3. ¿Cheque o efectivo con recibo para devolver a quien ya no trabaja? **Sí.**
4. ¿Pagar con fondos de la empresa lo ya entregado de más (D8)? **Sí en la parte inembargable**, por la guía y con partida del contador; sin automatizarlo.
5. ¿Qué hacer si el levantamiento llega con la planilla aprobada pero sin pagar, y el período terminó antes? **Anular y recalcular sin esa orden** si el oficio manda cesar de inmediato. Hoy el sistema la contaría por período y volvería a retener.

## 11. Sin confirmar

- Jurisprudencia y práctica de los juzgados sobre devolver, y sobre D8, L5 y A3.
- Si el 10 % adicional puede llevar el total sobre el 50 %. El proyecto usa el tope de 50 %, que es lo prudente para el trabajador.
- El cotejo con el Diario de Centro América.
- El dueño decidió no consultar por ahora a un litigante. No hace falta para la puerta 1; **sí lo recomiendo antes de automatizar L5 y A3**. Mientras tanto quedan frenados.
- Validación de `contador-guatemala`: D6, D8 y la partida de devolver y de trasladar por corrección.

**Archivos revisados**
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/docs/modulos/diseno-planilla.md` (§16, §40, §42 y §43)
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/aplicacion/casos-uso/embargos/solicitar-devolucion.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/aplicacion/casos-uso/abonos/devolucion-de-embargo.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/dominio/embargos/lo-reasignable.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/dominio/calculo/limites-de-embargo.ts`

## Plan técnico

# Plan técnico de PL-EMB-2b

Solo leí código, migraciones y la base de desarrollo; no corrí pruebas ni escribí archivos. La base de desarrollo no tiene órdenes ni recibos con medición, así que **no hay datos que migrar**. La última migración de Planilla es la `0173`; al unir se confirma el número siguiente.

## 1. Hallazgos que cambian el plan

| # | Lo que hay hoy | Consecuencia |
|---|---|---|
| H1 | Lo que pide una orden ya aplicada no se corrige: `EditarDescuento` lanza `DescuentoConAplicaciones` y `sigueComoSePidio` lo rechaza. La clase la fija el disparador `proteger_autoria_de_embargo` | Los casos 2, 3 y 17 **no tienen de dónde medirse**. Primero hay que poder corregir la orden con segunda persona (entrega 1) |
| H2 | `devolvible_de_embargo` y `devueltoPorLinea` trabajan por orden: descartan enteras las líneas con otra orden, tras el cese o por error, y reparten lo devuelto de la más antigua a la más nueva | La devolución debe decir **de qué líneas sale** |
| H3 | `cifrasDe` calcula lo libre como `monto − devuelto − enDisputa − pagado` | Si lo devuelto sale de la parte en disputa, se resta dos veces. En el caso 1 se le podrían pagar Q1,700 al acreedor y no Q2,100. Debe contarse como lo ya liberado |
| H4 | `verificar_reasignacion`, `verificar_liberacion` y `revisar_cuanto_se_paga` no restan lo devuelto de la línea | Hoy no importa, porque una línea con otra orden no se devuelve. Con 2b, el mismo dinero podría salir dos veces |
| H5 | `medirAlPagar` da lo **mínimo seguro** de una orden | Sirve para pagar, no para saber cuánto frenar para otra: frenaría de menos. Hace falta una función que rehaga el recibo |
| H6 | El monto total no entra en la disputa: a la orden medida se le quita el saldo | Lo retenido de más sobre el total ordenado se ve hoy como pagable al acreedor |
| H7 | El saldo ya suma los reintegros (`saldoDelDescuento`) | D4 sale solo, también su excepción: lo que pasó del total deja el saldo en cero. **Solo falta reabrir** |
| H8 | `ReglaDeReintegroDePlanillaAnulado` ya usa `formaSegunBancos` | El motivo para prohibir el cheque desapareció |
| H9 | Sin Bancos, o con `forma_de_reintegro = en_planilla`, el reintegro solo sale con la planilla | Un extrabajador ya liquidado no tiene salida |
| H10 | L5 y A2 ya salen con `reasignar`, si una resolución posterior favorece a B | No se programa nada: solo pruebas |

**La misma cuenta sirve para D1, D3, L4, T3 y A2.** Por eso L4 cuesta poco después de la entrega 2, y propongo hacerla enseguida.

## 2. La pieza común: rehacer el recibo

Archivo nuevo `dominio/embargos/recibo-rehecho.ts`, puro. Usa la foto `recibos.medicion_de_embargos` y el motor que ya existe (`retenerEnOrden`, y `contextoDe` y `margenDe` de `disputa-al-pagar.ts`).

Corre una sola vez con las órdenes como están hoy, sin las cerradas por error ni las que ya cesaron en ese período. Por línea de la orden X:

- **correcto(X):** lo que X toma en el recibo rehecho.
- **falta(otras):** la suma de `max(0, lo que cada una tomaría − lo que ya tomó)`, sin pasar de su saldo ni de su mes (`destinoDeReasignacion`). Para las otras se usa la cifra mayor entre la de entonces y la de hoy.
- **de más = retenido − correcto(X) − falta(otras) − lo ya salido de la línea.** Nunca menos de cero ni más de lo que dejan libre los alimentos posteriores (`loReservado`).
- **Exceso del total:** lo tomado sobre el total ordenado, repartido desde lo más reciente con `desdeLoReciente`. También entra en `enDisputa` (H6).

**Si no se puede medir, todo sigue frenado** y la respuesta dice por qué: falta la foto, hay fechas o cambios por autorizar, o hay un «no pagar» vigente. Excepción: sin otra orden que alcance el período, lo de una orden por error o tras el cese es la línea entera y no necesita foto.

La causa la decide el servidor; nadie escribe cuánto es «de más».

| Causa | Cuándo | Resolución |
|---|---|---|
| `sobre_el_limite` | X pide más de lo que la ley deja | No |
| `sobre_lo_ordenado` | Cuota o total corregidos | No |
| `fuente_no_embargable` | El exceso salió de la indemnización, el aguinaldo o el Bono 14 (`reparto_por_fuente`) | No |
| `error_de_registro` | La orden está cerrada por error, ya autorizado | No |
| `tras_el_cese` | `linea_tras_el_cese` y un **levantamiento** en su ficha. No aplica si hay una resolución recibida después del devengo que da otro destino expreso (T2) | El levantamiento |

El período es completo, no por días. Una reducción o aclaración no usa `tras_el_cese`: su dinero le toca a la continuación.

## 3. Entregas

### Entrega 1. Corregir una orden ya aplicada (A4 y casos 2, 3 y 17)

**Migración `--custom` y `check`:**
- `corregir_lo_que_pide`: `tipos_por_autorizar` la exige también si `descuento_aplicado`.
- Tipo nuevo `corregir_clase`, solo de alimentos a común. Columnas: `clase`, `concepto_id`, `alcanza_indemnizacion`, `alimentos_atrasados_desde`, `trae_atrasos` y `monto_de_atrasos`. Pide la casilla «revisé el oficio».
- `proteger_autoria_de_embargo` acepta el cambio de clase solo con esa autorización exacta (`autorizacion_exacta`).

**Casos de uso:** `CorregirLoQuePide` y `CorregirClase`, sobre `cambiarLaOrden`, igual que `CorregirRecepcion`. `sigueComoSePidio` deja de rechazar las aplicadas. En una orden encadenada se rechaza la clase.

- Corregir hacia arriba no cobra períodos pasados.
- Esto es «el oficio siempre lo dijo». Si el juez cambió la cifra, se usa la continuación que ya existe. La pantalla lo pregunta primero.
- Alternativa descartada: cerrar por error, registrar otra orden y trasladar. Obliga a programar antes el traslado sin resolución y parte el historial.

### Entrega 2. Devolver de más sin resolución (D1, D2, D4 a D7, D9 y T1 a T4)

**Tabla nueva `planilla.lineas_de_devolucion`:**

| Columna | Tipo | Regla |
|---|---|---|
| `id` | uuid not null | — |
| `empresa_id`, `descuento_id`, `localidad_id`, `grupo_de_pago_id` | uuid not null | `columnasDelDescuento()` y su llave en cascada |
| `autorizacion_id` | uuid not null | Llave con `empresa_id` |
| `linea_de_recibo_id` | uuid not null | Sin llave, revisada por disparador, como en `autorizaciones_de_embargos` |
| `monto` | numeric(14,2) not null | `> 0` y `<= retenido` |
| `retenido`, `correcto`, `frenado_para_otras` | numeric(14,2) not null | `>= 0`; `monto + correcto + frenado_para_otras <= retenido` |
| `rehecho` | jsonb | Lo que tomaría cada orden; nulo si no hizo falta medir. Entra en la prueba `lector-unico-de-la-medicion` |
| autoría | — | `autoriaObligatoria()` |

- Único `(autorizacion_id, linea_de_recibo_id)`; índices por `linea_de_recibo_id` y por `descuento_id`.
- RLS con `politicasDelDescuento()`. Se clasifica en `restricciones-de-embargos.ts` sin `update` ni `delete`.

**`autorizaciones_de_embargos`:**
- Tipo `devolver_de_mas`, `causa text` nula y `documento_de_respaldo text` nulo (3 a 150: qué documento muestra el error).
- `check`: causa solo y siempre con este tipo; `resolucion_id` solo con `tras_el_cese`; monto y casilla obligatorios.
- `autorizaciones_pendiente_unica` ya impide dos pendientes por orden.
- `devolver`, el de resolución, también guarda sus líneas. Así desaparece el reparto por antigüedad.

**Funciones:**

| Función | Cambio |
|---|---|
| `salido_de_la_linea(linea)`, nueva | Pagado + trasladado + autorizado a devolver o devuelto. La usan `verificar_liberacion`, `verificar_reasignacion` y `revisar_cuanto_se_paga` (H4) |
| `verificar_devolucion(a)`, nueva | Líneas de esa orden, planilla aprobada, suma igual al monto, nada sobre lo no salido y las reglas de cada causa. Se llama desde un disparador diferido, porque las líneas entran después de la solicitud |
| `devolvible_de_embargo`, `fecha_minima_de_devolucion` | Leen las líneas de la autorización, no toda la orden |
| `exigir_devolucion_autorizada`, `exigir_otra_persona`, `revisar_al_autorizar`, `verificar_solicitud_de_embargo` | Admiten el tipo nuevo. Quien autoriza no pidió ni paga |
| `proteger_aprobacion_con_devolucion` | Si va en la planilla, rechaza si otra orden de la persona se registró o corrigió después de autorizar: se mide otra vez (D7) |
| `ajustar_cierre_por_devolucion(orden)`, nueva | Reabre la cerrada por `planilla` si el saldo queda sobre cero; al anular el reintegro la cierra otra vez. No toca las cerradas por finiquito, por error o por levantamiento |

**Casos de uso:**
- `VerLoRetenidoDeMas` devuelve por línea: retenido, correcto, de más, frenado para otras, causa, y lo que ya se entregó de más (D8, solo informa).
- `SolicitarDevolucion` se amplía con las líneas. No se crea otro caso paralelo.
- `ResolverAutorizacion.medirOtraVez` y `devolucion-de-embargo.ts` vuelven a rehacer el recibo al autorizar, registrar y pagar. Quien autoriza ve las cifras y devuelve su huella (`lo-revisado.ts`).
- El reintegro sale **por el total autorizado**, en un solo pago aunque cubra varios meses.
- `medirRetenciones` y `cifrasDe` tratan lo devuelto como salido de lo disputado (H3).
- `quitar_autorizacion` sirve también para el tipo nuevo.

**Rutas:** `GET /planilla/descuentos/:id/retenido-de-mas` y la existente `POST …/devoluciones`, con `causa` o `resolucionId`. Permisos actuales: `planilla.retenciones.solicitar_liberacion` y `planilla.embargos.autorizar`, más ver embargos y montos. Sin permisos, configuración ni Excel nuevos. La auditoría va en `planilla.autorizaciones-de-embargos`, ya permanente.

### Entrega 3. Cómo se entrega, y finiquitos (F1 a F4 y F6)

- **Cheque:** se quita `DevolucionSinCheque` y su rechazo en `proteger_devolucion_de_embargo`, para los dos tipos de devolución. El cheque a un acreedor sigue en PL-EMB-3.
- **Efectivo con recibo firmado:** la forma `efectivo`, que hoy es solo de abonos, se abre a los reintegros de embargo si **Bancos está apagado** y la persona no tiene relación vigente. `recibido_por` es quien firma. Cambian `abonos_tipo_y_forma` y `abonos_pago_del_reintegro`. Se imprime con `ConstanciaDeAbono.vue`. Con Bancos encendido, cheque o transferencia.
- **Extrabajador sin finiquito pendiente:** nunca se ofrece «con la planilla». Con Bancos encendido sale por Bancos aunque la empresa tenga `en_planilla` (H9).
- **Finiquito pagado:** se mide con las `fuentes` de la foto, sin reabrirlo.
- **Finiquito sin pagar:** la ruta responde «anule y recalcule». Depende de **PL-8h y PL-10e**.

### Entrega 4. Pantallas de la puerta 1

- **Corregir la orden:** partes nuevas «Lo que se retiene» y «Era un embargo común» en `CamposDeLaCorreccion.vue`. Se quita la frase que dice que lo que se retiene no se cambia.
- **Retenciones:** en `LineaRetenida.vue`, «De más: Q400, le toca al trabajador», marcado urgente, y «Q700 guardados para otra orden». Botón «Pedir devolución».
- **`PedirDevolucion.vue`:** la misma ventana sirve con o sin resolución. Muestra retenido, correcto y a devolver por período; las líneas vienen marcadas y el monto no se escribe.
- **Bandeja:** `DetalleDeAutorizacion.vue` muestra las mismas cifras, la causa, el respaldo y la casilla.
- **Reintegro:** cheque y efectivo en `CamposDelReintegro.vue`; se corrigen los textos de `reintegro-de-embargo.ts`.
- **Textos:** cambia «lo ya retenido no se entrega ni se devuelve todavía» en el error de registro. Se agregan la guía de una página y el aviso a quien tenga dos órdenes.

### Entrega 5. Frenar solo la diferencia al levantar (L4, primera pieza de la puerta 2)

- `devolver` con resolución acepta líneas con otra orden: su máximo es `retenido − falta(otras) − salido`.
- `hubo_otro_embargo` deja de descartar la línea si hay foto; sin foto, sigue frenada entera.
- Lo frenado queda como monto en `frenado_para_otras`. La lista lo mide en vivo.
- Sin tablas ni pantallas nuevas.

### Entrega 6. Traslado sin resolución por error (D3, T3 y F5)

- `reasignar` admite `causa = 'correccion'` con `resolucion_id` nula, solo si la orden de origen tiene de más en esa línea y la de destino tiene falta. El máximo es el menor de los dos.
- Cambian `verificar_reasignacion` y `reasignacion_sirve`. Se abren la línea tras el cese, la orden por error, el finiquito y la favorecida que no corrió, si su orden regía ese período.
- En finiquitos toma solo de las fuentes que el destino alcanza: `reparto jsonb` en la autorización.
- Reutiliza segunda persona, huella, pago, quitar y el evento `retencion_reasignada`.

**Siguen frenados, sin programar:** A3 (alimentos vigentes con resolución a favor del común) y el lugar o monto fijado por el juez.

## 4. Partidas

| Hecho | Partida | Cambio |
|---|---|---|
| Autorizar, rehacer, corregir o reabrir | Ninguna | — |
| Devolver con la planilla | Debe retenciones por pagar / Haber sueldos por pagar | Ninguno |
| Devolver por transferencia o cheque | Debe retenciones por pagar, con el beneficiario acreditado y su reserva EMB- / Haber banco | Ninguno |
| Devolver en efectivo | Debe igual / Haber `caja_general_de_planilla` | Una rama en `ReglaDeReintegroDePlanillaRegistrado` y la forma en el contrato del evento |
| Trasladar por corrección | La de `retencion_reasignada` | Ninguno |
| Ya entregado de más (D8) | A mano, según el contador | No se automatiza |

Al programar se revisa si el efectivo debe tomar turno en el dinero guardado (`dineroGuardado`), como el pago sin banco.

## 5. Pruebas

- **Dominio, `recibo-rehecho.prueba.ts`:** los casos 1 a 4, 6, 7, 9 a 12, 14, 15 y 17 del abogado con sus cifras. Además, al azar: `correcto + falta + de más <= retenido`, y nunca se paga más que la línea sumando devolver, liberar, trasladar y pagar en cualquier orden.
- **H3:** tras devolver Q400, el acreedor cobra Q2,100.
- **API 1:** corregir la cuota y la clase de una aplicada; una sola persona, rechazado; clase cambiada por SQL, `AR010`.
- **API 2:** cada causa; quien autoriza no paga; otra orden entre autorizar y pagar; «no pagar» vigente; levantamiento que calla; dos solicitudes a la vez; reapertura y nuevo cierre al anular; nada para una orden con error solo solicitado.
- **API 3:** extrabajador con y sin Bancos; cheque anulado sin movimiento inverso; caso 13.
- **API 5 y 6:** casos 3, 6, 7, 8, 10 y 14; L5 y A2 con `reasignar` existente.
- **Contabilidad:** auxiliar del beneficiario en cero y ningún nombre fuera de la reserva.
- **Cambian de resultado:** `planilla-embargos-devolucion`, `-cierre-devolucion`, `-orden-aplicada` y los dobles de `retenciones.soporte.ts`.

## 6. Orden de los commits

1. Corregir lo que pide y la clase (servidor).
2. Rehacer el recibo, H3 y H6 (dominio, sin migración).
3. Tabla de líneas y funciones, con `devolver` ya por líneas.
4. `devolver_de_mas`: ver, pedir, autorizar y pagar.
5. Reapertura.
6. Cheque, efectivo y finiquito.
7. Pantallas y guía.
8. L4.
9. Traslado por corrección.

**Los commits 3 y 4 se unen juntos.** Los commits 1 a 7 son la puerta 1, que además necesita PL-8h y PL-10e. Los commits 8 y 9 son la puerta 2.

Revisa `seguridad` antes del 1 (abre la clase) y después del 4 y del 9.

## 7. Diferencias con el dictamen

- **Caso 1:** el sistema ya impide aprobar un embargo escrito a mano sobre el tope. En la práctica, lo de más aparecerá al corregir la orden o su clase. Si lo mal cargado fue el parámetro legal o el salario del recibo, la foto también está mal: queda fuera y se corrige a mano.
- **Pregunta 5:** al recalcular, una orden ya **terminada** no vuelve a retener, porque el cálculo solo toma las vigentes. Pero sí puede contar en la disputa si el período terminó antes del cese. Basta terminar la orden, anular y recalcular; falta una prueba que lo fije.

## 8. Preguntas

**Para `representante-del-usuario`:**
1. Las cinco del abogado. Recomiendo sí a todas.
2. ¿Corregir la cuota y la clase de una orden aplicada, con segunda persona? **Sí:** sin eso no se puede medir el error.
3. ¿L4 inmediatamente después de la puerta 1? **Sí:** reutiliza la misma cuenta y no lleva tablas ni pantallas.
4. ¿Un solo pago por el total autorizado, sin parciales? **Sí.**

**Para `abogado-laboral-guatemala`:**
1. Con un «no pagar» vigente, ¿lo de más también queda frenado? Propongo que sí, salvo en una orden cerrada por error.
2. Una orden común que en realidad era de alimentos: propongo no permitir ese cambio de clase, porque no hay nada de más que devolver.
3. ¿Sirve el cheque no negociable para un extrabajador sin cuenta?

**Para `contador-guatemala`:** D6, la partida en efectivo, D8 y el traslado por corrección.

**Para `seguridad`:** ¿basta que la corrección y la devolución tengan cada una su segunda persona, o quien autorizó la corrección tampoco autoriza la devolución que nace de ella?

## Archivos principales

Bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/planilla/`:
- `aplicacion/casos-uso/embargos/{solicitar-devolucion,resolver-autorizacion,aplicar-autorizacion,cambio-de-la-orden,medir-reasignable}.ts`
- `aplicacion/casos-uso/abonos/{devolucion-de-embargo,registrar-reintegro,pagar-reintegro,pago-del-reintegro,anular-reintegro}.ts`
- `dominio/embargos/{disputa-de-la-retencion,partes-de-la-retencion,reparto-de-lo-retenido,lo-reasignable}.ts` y `dominio/calculo/disputa-al-pagar.ts`
- `infraestructura/persistencia/{autorizaciones-de-embargos,abonos-y-reintegros}.{tablas,restricciones}.ts` y `consultas-de-devoluciones.drizzle.ts`
- `migraciones/`: `0130`, `0136`, `0142`, `0170`, `0172` y `0173` (versiones vigentes de las funciones que cambian)

Y en la misma copia de trabajo:
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/contabilidad/dominio/hechos/reglas/planilla-reintegros.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/core/base-datos/restricciones-de-embargos.ts`
- `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/cliente/src/modulos/planilla/componentes/embargos/` y `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/cliente/src/modulos/planilla/componentes/retenciones/`
