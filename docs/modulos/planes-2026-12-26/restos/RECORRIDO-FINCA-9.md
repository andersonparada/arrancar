# Recorrido 9 de la finca (2026-12-28): planilla, cosechas y cierre del mes

Dos semanas de planilla, aguinaldo, finiquito, papaya, maíz, silo, tabaco, compras, partida del ganado, balance e IGSS cuadraron a mano.
Corregidos en el recorrido: ligar la factura a una compra de ganado y registrar aguinaldo o Bono 14 a mano (los dos impedían trabajar).

| # | Gravedad | Qué pasa | Estado |
|---|---|---|---|
| 1 | Media, dinero | Aguinaldo pagado a mano por 600 y finiquito donde corresponden 214.41: da 0.00, sin descuento ni aviso de los 385.59 de más. El aviso al capturar dice que se descuentan en el finiquito (CT art. 99) | **Hecho.** No se descuenta solo; quien aprueba ve la cifra (con «ver montos») y escribe el motivo. Textos de captura corregidos |
| 2 | Media-baja, dinero | Dos pagos de aguinaldo de un período anterior al ingreso, en la misma planilla: avisa al capturar, pero aprueba sin motivo | **Hecho.** Corresponde Q0.00 y pide motivo desde el primer pago |
| 3 | Baja | Ganadería sugiere cerrar hasta una fecha anterior al inicio de la empresa | **Hecho.** No se sugiere un corte anterior a la fecha de inicio |
| 4 | Baja, uso | Después de pagar no hay «Imprimir recibos» en la planilla; solo en Reportes | **Hecho.** «Imprimir recibos» en la ficha de la planilla aprobada o pagada |
| 5 | Baja, uso | Tabaco con castigo de peso: vender 88 de 90 quintales deja 2 en bodega; la hoja no dice cómo sacarlos | **Hecho (solo la hoja).** Párrafo en «Ventas sin factura»; falta que lo lean el agrónomo y el contador |
| 6 | Uso | El motivo de control se elige en cada venta sin factura (2 toques) | **Hecho.** Botones a la vista, un toque, sin preseleccionar |

**Sin probar en pantalla:** parte de los días del Caporal, cosechas de maíz, silo y tabaco, urea, compras; cierre de diciembre y presentación del
IGSS (el mes no había terminado); contar el dinero del primer día; Android real; papel de 80 mm.

## RECORRIDO-9 (2026-12-28): hecho

### Defectos del barrido (comprobados leyendo los dos lados; los cinco eran reales)

| Pantalla | Qué pasaba | Estado |
|---|---|---|
| Descuentos, abono por depósito sin número de boleta | Mandaba `referencia: null` y el servidor respondía 400 | **Hecho:** la llave no viaja |
| Cuentas por cobrar, anular venta | `recibio` (nombre del cliente, hasta 161 letras) se mandaba aun sin mostrarse; tope 100 | **Hecho:** con caja de turnos no viaja; en la venta directa, tope 100 en la casilla |
| Libro de compras, confirmar la bandeja | Cada tanda llevaba los proveedores nuevos de todas las filas (tope 100) | **Hecho:** cada solicitud lleva los de sus filas |
| Bancos, anular cheques caducos en lote | «Marcar todos» sin tope (el servidor admite 200) y el rechazo no se veía | **Hecho:** se marcan hasta 200 y la barra lo dice |
| Libro de compras, constancias en lote | Igual, con retenciones (tope 200) | **Hecho:** se marcan hasta 200 y la barra lo dice |

### Decisiones de programación

- Un cómputo del finiquito con más pagado que calculado se señala aunque no tenga línea; no se repite el que ya salió por una línea.
- La revisión (`GET …/revision`) manda `corresponde` y `pagado` solo con `planilla.montos.ver`; `deComputo` e `ingreso` siempre.
- En los avisos sin permiso de montos tampoco se escribe «Corresponde Q0.00».
- Con el motivo apagado, el aviso de antes del ingreso termina en «Corríjalo antes de aprobar».
- `GET /ganaderia/cierre` suma `fechaDeInicio`; cerrar y reabrir no, y la pantalla conserva la consultada.
- Sin migraciones, permisos ni ajustes nuevos.

### Pendientes

- `agronomo-guatemala` y `contador-guatemala` leen el párrafo del castigo de peso antes de pasarlo a la finca.
- ~~Un cómputo cuyo único pago de más viene del concepto fijo de la condición (centavos de redondeo de cada pago) también pide motivo.~~
  Resuelto en ENERO-1 con la tolerancia (abajo).
- Lo que el representante dejó «anotado, sin programar» (abajo).
- Sin probar en el navegador ni en celular.

## Dictamen del abogado laboral

**Dictamen laboral, recorrido 9, hallazgos 1 y 2. Veredicto: correcto con ajustes.** El motor hace bien en no descontar solo. Fallan el texto de captura, que promete un descuento que no ocurre, y la revisión, que calla la cifra. Leí código y no corrí pruebas. `P` = `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/planilla`.

### 1. Pagado de más (Q600.00 contra Q214.41; diferencia Q385.59)
**Respuesta: puede descontarla si fue anticipo o pago en exceso probado, nunca de la indemnización. Si fue liberalidad, no. El sistema solo debe avisar con la cifra y pedir motivo.**

| Punto | Regla | Tipo y fuente | Certeza |
|---|---|---|---|
| Restar lo pagado del mismo período hasta Q0 | Procede con constancia firmada o con huella; sin ella se presume no pagado. El art. 4 (el anticipo no exime de la totalidad) deja un riesgo | Práctica; [Decreto 76-78](https://static1.squarespace.com/static/5b32a0ac1aef1dbebf5c28dc/t/5bf6bf5ab8a045b4c0029adc/1542897499017/Ley+Reguladora+del+Aguinaldo+Decreto+76-78.pdf) arts. 4, 5 y 7; Bono 14 por [42-92](https://mcd.gob.gt/wp-content/uploads/2013/07/bono-14-decreto-42-92.pdf) arts. 3 y 5 | Media |
| Cobrar el sobrante de otros rubros | Anticipos y pagos en exceso se amortizan en 5 períodos o más; al terminar, el patrono «puede hacer la liquidación definitiva que proceda». Es facultad, no automático; el artículo no dice contra qué rubros | Ley, [CT 99](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-99) | Alta en la facultad; media en el alcance |
| Indemnización | No se compensa: nunca responde | Ley, [CT 82 a)](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-82) | Alta |
| Salario pendiente y vacaciones pagadas en dinero | Sí responden, después de los embargos | Interpretación del CT 99 | Media |
| El otro aguinaldo o Bono 14 | Solo con autorización escrita, como ya hace `planilla.finiquito.anticipo_contra_aguinaldo_y_bono14` | 76-78 art. 15 (inembargable) y opinión | Media |
| Límite con anticipo documentado | Hasta lo disponible en lo salarial. El tope embargable del CT 99 se refiere a «las demás deudas». Es la regla actual y es defendible | Interpretación | Media |
| Límite sin documento claro | Si aun así cobra, solo la parte embargable: 35 % desde Q300 al mes y **Q0 si gana el mínimo** | [CT 96](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-96) y opinión | Media |
| Liberalidad | No es deuda y no se descuenta. Además, quien percibió un aguinaldo mayor puede reclamar seguir igual | Opinión; 76-78 art. 6 | Media-alta |

**Cómo distinguirlos (opinión, certeza media):** es anticipo si hay papel firmado o con huella, de la fecha del pago, «a cuenta del aguinaldo del período…». Es pago en exceso si se prueba el error (pago doble, cifra equivocada). Sin prueba, trátelo como liberalidad. Que el período estuviera abierto no lo prueba por sí solo.

**Causa del silencio:** `P/aplicacion/prestaciones-de-mas.ts:53` sale si la planilla no tiene líneas de aguinaldo o Bono 14. El finiquito dio Q0, no tuvo línea y su cómputo (214.41 contra 600.00) no se revisó. **Corrección:** revisar también todo cómputo con `yaPagado > calculado`, sin repetir el que ya salió por línea. Aplicar a eso el mismo motivo configurable y auditarlo con cifras. No cambia tablas.

**Textos propuestos**
- **Captura, período abierto** (`P/aplicacion/avisos-de-pago-de-prestacion.ts:98`): «El pago pasa de lo ganado a la fecha (Q600.00 de Q214.41). Si la persona se va antes del 30/11/2027, el finiquito resta lo pagado solo hasta dejar este aguinaldo en cero. Lo que sobre no se descuenta solo: se avisará a quien apruebe. Para poder cobrarlo, guarde el recibo firmado o con huella que diga "a cuenta del aguinaldo".»
- **Captura, período cerrado** (línea 100): «Lo pagado pasa de lo que corresponde al período (Q… de Q…). La diferencia no se descuenta sola. Si fue un error, corríjalo antes de aprobar. Si su empresa paga más por pacto, contrato o costumbre, siga adelante.» Quite «es liberalidad»: en un error probado perjudica al patrono.
- **Revisión del finiquito, con permiso de ver montos:** «[Nombre]: de aguinaldo le corresponden Q214.41 y ya se le pagaron Q600.00. Hay Q385.59 de más que **no se descontaron**. Si fue un anticipo o un error y tiene el documento firmado, puede registrar un anticipo por Q385.59 y volver a calcular; nunca se toma de la indemnización. Si fue voluntad de la empresa o no hay documento, no lo descuente. Escriba el motivo para aprobar.» Sin ese permiso, el mismo texto sin cifras.
- Se registra solo el sobrante (Q385.59), no los Q600.00: Q214.41 ya se restaron.
- `anticipo_de_prestacion` («se descuenta de lo que le corresponda **de ese período**») es correcto y queda. Falta corregir `diseno-planilla.md:11258`, que trae el texto viejo.
- `pago_mayor_que_el_pendiente_del_saldo` ya sigue esta regla: use la misma redacción y no avise dos veces.

### 2. Aguinaldo de un período anterior al ingreso
**Respuesta: por ley no se debe. Puede pagarse voluntariamente, pero el motivo solo no basta: primero hay que descartar un error de período o de fecha de ingreso.**

- **Ley (certeza alta):** el aguinaldo es por servicios continuos «o la parte proporcional», según el tiempo trabajado (76-78 arts. 1 y 5; Bono 14, 42-92 arts. 2 y 3). Sin trabajo en el período, corresponde **Q0.00**, que es una cifra conocida y no «sin datos».
- **Casos legítimos:** relación anterior o antigüedad reconocida, cambio de patrono ([CT 23](https://www.jurista.com.gt/laws/codigo-trabajo/articulo-23)) o ingreso real anterior al registrado. En los tres se corrige la relación o la antigüedad, no se justifica con una frase. Un pago así puede usarse como **indicio de una relación más antigua** (opinión, certeza media).
- **Error probable:** en diciembre y enero el sistema propone el período ya cerrado (`P/dominio/periodo-de-prestacion.ts:26-31`). Quien entró después recibe un período que no trabajó. El período correcto queda sin pago registrado y el finiquito lo pagaría **otra vez**.
- **Regalo puro:** no es el aguinaldo de ley. Regístrelo con otro concepto; la exención de IGSS e ISR del art. 15 puede no cubrirlo (certeza media; lo confirma `contador-guatemala`).

**Causa:** `P/aplicacion/lo-debido-de-la-prestacion.ts:71,105` devuelve `corresponde: null` y `prestaciones-de-mas.ts:108` lo omite si `yaPagado` es 0. Dos pagos en la misma planilla se suman, pero ninguno cuenta como anterior.
**Corrección:** si ninguna relación de la cadena ni la antigüedad reconocida toca el período, `corresponde = 0` y pedir motivo **desde el primer pago**. Si solo faltan recibos o salario, sigue «sin con qué calcular», pero deben contarse los pagos repetidos de la propia planilla. No bloquear.
- **Captura:** «[Nombre] entró el [fecha], después de este período: no le corresponde aguinaldo de él (Q0.00). Revise el período. Si trabajó antes, corrija la fecha de ingreso o la antigüedad. Si es un regalo de la empresa, use otro concepto.»
- **Revisión:** «[Nombre]: se le pagan Q… de aguinaldo de un período anterior a su ingreso ([fecha]). Corresponde Q0.00. Corríjalo o escriba por qué lo aprueba.»

### 3. Preguntas para el representante
| # | Pregunta | Recomendación |
|---|---|---|
| 1 | ¿Botón «Registrar como anticipo» en la revisión? | Después; hoy basta el texto. Si se hace, exigir documento y nunca marcarlo por omisión |
| 2 | ¿Pedir motivo desde el primer pago anterior al ingreso? Cambia PL-20b («el primer pago pasa») | Sí, solo cuando se sabe que corresponde Q0; con la misma clave configurable |
| 3 | ¿Tope embargable también para el anticipo documentado? | No cambiar la regla actual; avisar si el descuento deja a la persona con menos del mínimo |

**Por confirmar:** no hallé sentencia ni criterio de la Inspección sobre cobrar el aguinaldo pagado de más en la liquidación. Leí completos los dos decretos en transcripción; los artículos del CT, en extracto de Jurista (versión 2018). Falta cotejar todo con el Diario de Centro América.

## Decisión del representante del usuario

**Decisión del representante: recorrido 9 de la finca.** Se corrigen los 6 ahora. Nada se escala al dueño. Sin migraciones, permisos ni ajustes nuevos. Leí código y no corrí pruebas.
`S` = `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos`; `C` = `…/union-c/cliente/src/modulos`; `D` = `…/union-c/docs/modulos`.

**1. Aguinaldo o Bono 14 pagado de más en el finiquito. Decidida: corregir.** No se descuenta solo, y quien aprueba ve la cifra y escribe el motivo.
- `S/planilla/aplicacion/prestaciones-de-mas.ts:49-73`: revisar también todo cómputo con `yaPagado > calculado` que no haya salido por una línea (misma relación, prestación y período, después de `conQuienLasResta`). Hay que quitar las salidas tempranas de las líneas 53 y 56. Rige la clave que ya existe, `planilla.aprobacion.exigir_motivo_prestacion_de_mas`; la auditoría ya guarda las cifras.
- Cifras en la revisión: `S/planilla/aplicacion/casos-uso/planillas/ver-revision-de-la-planilla.ts:31` y su ruta mandan `corresponde`, `pagado` y si sale de un cómputo, **solo con `planilla.montos.ver`**. Se muestran en `C/planilla/composables/planillas/avisos-de-la-revision.ts:68`. Hay que ajustar la prueba que hoy exige que no haya `pagado`.
- **Me aparto del texto del abogado en un punto:** no se sugiere «registrar un anticipo por Q385.59». En Arrancar un anticipo nuevo registra otra salida de dinero (solo no lo hace el cargado por Excel como saldo inicial).
- Revisión, desde un cómputo: «{Nombre}: de {aguinaldo} le corresponden Q214.41 y ya se le pagaron Q600.00. Hay Q385.59 de más que no se descontaron. Si fue un anticipo o un error y tiene el documento firmado, consulte con su contador cómo cobrarlo antes de aprobar; no lo registre como anticipo nuevo, porque el dinero saldría dos veces. Nunca se toma de la indemnización. Si fue voluntad de la empresa o no hay documento, no lo descuente. Escriba el motivo para aprobar.» Sin permiso de montos, el mismo texto sin cifras. Con el motivo apagado, sin la última frase.
- Revisión, desde una línea: el texto actual más «(Q… de Q…)».
- Captura, `S/planilla/aplicacion/avisos-de-pago-de-prestacion.ts`:
  - Línea 98: «El pago pasa de lo ganado a la fecha (Q… de Q…). Si la persona se va antes del {fecha}, el finiquito resta lo pagado solo hasta dejar en cero esta prestación. Lo que sobre no se descuenta solo: se avisará a quien apruebe. Guarde el recibo firmado o con huella que diga "a cuenta del {aguinaldo o Bono 14}".»
  - Línea 100: «Lo pagado pasa de lo que corresponde al período (Q… de Q…). La diferencia no se descuenta sola. Si fue un error, corríjalo antes de aprobar. Si su empresa paga más por pacto, contrato o costumbre, siga adelante.»
- `D/diseno-planilla.md:11258-11259` y `17551`: poner los textos y la regla nuevos. `pago_mayor_que_el_pendiente_del_saldo` no se toca: su texto está congelado en la constancia.
- *Por qué:* dictamen del abogado; motivo donde hay dinero; lo ya aprobado no cambia.

**2. Pago de un período anterior al ingreso. Decidida: corregir y pedir motivo desde el primer pago.** Cambia una decisión de programación de PL-20b («el primer pago pasa»), no una del dueño.
- `S/planilla/aplicacion/lo-debido-de-la-prestacion.ts:105`: `corresponde: 0` en vez de `null`, y devolver la fecha de `antiguedadDesde` para los textos. Con eso basta: `prestaciones-de-mas.ts` lo señala, pide motivo y lo audita. Avisa, no bloquea.
- Captura: «{Nombre} entró el {fecha}, después de este período: no le corresponde {aguinaldo} de él (Q0.00). Revise el período. Si trabajó antes, corrija la fecha de ingreso o la antigüedad. Si es un regalo de la empresa, use otro concepto.»
- Revisión: «{Nombre}: se le pagan Q… de {aguinaldo} de un período anterior a su ingreso ({fecha}). Corresponde Q0.00. Corríjalo o escriba por qué lo aprueba.» Sin permiso, sin cifras.
- Sin recibos ni salario sigue «sin con qué calcular», y el primer pago pasa.

**3. Cierre sugerido de Ganadería. Decidida: corregir.** `ConsultarCierre` devuelve además `fechaDeInicio`, con `empresas.obtener_carga_inicial` y `sinBloqueo` (patrón de `S/cultivos/infraestructura/fecha-de-inicio-en-mediador.ts`). `C/ganaderia/composables/cierre/cierre-sugerido.ts:12` recibe esa fecha y devuelve `null` si el corte es anterior. Vale también para `edicion-de-cierre.ts:20`. Sin fecha de inicio, queda como hoy. No se bloquea a quien escoja la fecha a mano. *Por qué:* no hay nada que cerrar antes del inicio.

**4. Imprimir recibos. Decidida: corregir.** Botón secundario **«Imprimir recibos»** junto a «Constancias de todos» en `C/planilla/componentes/planillas/RecibosDeLaPlanilla.vue:42`, con la planilla **aprobada o pagada** y los permisos que ya pide el reporte. Usa `impresion.imprimirRecibos(planillaId)`, que ya está en `usar-ficha-de-planilla.ts`. En Reportes sigue igual. *Por qué:* el recibo se firma al pagar.

**5. Tabaco con castigo de peso. Decidida: solo la hoja.** El dueño aprobó la venta por peso (CU-P30) y la lista ya dice «vender el peso físico». En `D/lista-primer-cliente-finca.md`, al final de «Ventas sin factura (M3)» (línea 697):
«**Si el comprador descuenta peso por humedad o calidad:** venda todo lo que se llevó y ponga el descuento en el precio. Ejemplo: se lleva 90 quintales y paga 88 a Q900.00, son Q79,200.00; anote 90 quintales a Q880.00 (Q79,200.00 ÷ 90). Si no sale exacto, use el precio más cercano: la diferencia es de centavos. Si ese precio es menor que el del producto, puede pedir autorización. Si ya anotó 88, anule la venta y hágala de nuevo. No saque los 2 con un ajuste de faltante: no se perdieron, y ese ajuste puede llevar IVA. Si los 2 quintales volvieron a la finca, déjelos en bodega.»
`agronomo-guatemala` y `contador-guatemala` leen el párrafo antes de publicarlo.

**6. Motivo de control. Decidida: un toque, sin proponer ninguno.** El dueño aceptó VJ-P1 («obligatorio, un toque») y el diseño §3.8 (S-27) dice que no se preselecciona, porque el motivo es una declaración. El último usado o uno configurado haría que la caja declare sin leer y que «Ventas de control» deje de servir. Lo que incumple el diseño es el segundo toque.
- `C/cuentas-por-cobrar/componentes/ventas/MotivoDeControl.vue:22`: cambiar el selector por botones a la vista (`role="radiogroup"`, `min-h-11`, uno por renglón en celular, forma de `SelectorDeQueSale.vue`), con las mismas opciones y textos. Ninguno marcado, salvo «Pedido que se entrega después», como hoy. Sirve también al entregar. El servidor, la obligación y el rastro no cambian.
- No es configurable: sería cambiar la respuesta del dueño a VJ-P1.

**Queda anotado, sin programar**
- Cómo cobrar el excedente con documento sin repetir la salida de dinero: qué clase de descuento, qué límite y qué partida (abogado y contador). El botón en la revisión, después de eso.
- Avisar si un anticipo descontado deja a la persona con menos del mínimo; la regla actual no cambia.
- Contar pagos repetidos en la misma planilla cuando no hay con qué calcular.
- Proponer el período en curso a quien entró después del cerrado (hoy lo corrige el aviso).
- Venta por peso del comprador (CU-P30, pregunta 28), si la finca dice que le castigan peso.
- Lo «Sin probar en pantalla» del recorrido pasa al siguiente.

**Pruebas:** finiquito con 600.00 contra 214.41 (aviso, motivo y auditoría; sin permiso, sin cifras); un solo pago anterior al ingreso; corte anterior al inicio; motivo con un toque y ninguno marcado.

**Texto para pegar en `D/diseno-planilla.md`, `D/diseno-ventas-y-caja.md` y el recorrido 9:**
> **Respuesta del representante del usuario (2026-12-28): recorrido 9.** Lo pagado de más de aguinaldo o Bono 14 nunca se descuenta solo, pero el finiquito lo muestra con su cifra a quien ve montos y pide motivo, con el ajuste que ya existe. Un pago de un período anterior al ingreso corresponde a Q0.00 y pide motivo desde el primero; cambia lo programado en PL-20b. No se sugiere registrar un anticipo por la diferencia, porque sacaría el dinero dos veces: abogado y contador dirán cómo cobrarla. Ganadería no sugiere cerrar antes del inicio de la empresa. Los recibos se imprimen desde la planilla aprobada o pagada. El castigo de peso va en el precio, no en un ajuste. El motivo de control sigue obligatorio y sin preseleccionar (VJ-P1, S-27), ahora con un toque. Principios: avisar con la cifra donde hay dinero y ahorrar toques sin perder el control. El dueño puede revertirlo.

**Castigo de peso (2026-12-28):** el agrónomo y el contador corrigieron el párrafo de la hoja. Queda por decidir: la causa y el IVA de la merma normal
por secado (Inventarios no tiene esa causa), y si se programa el pesaje del comprador en la venta (CU-P30). Preguntar a la finca si le castigan
peso, qué tan seguido y en qué unidad vende.

## ENERO-1: tolerancia de lo pagado de más

> **Respuesta del representante del usuario (2026-12-28): tolerancia de lo pagado de más.** El motivo por aguinaldo o Bono 14 de más se exige cuando el exceso pasa del 1 % de lo que corresponde, con mínimo de Q1.00 y máximo de Q15.00. Se mide por persona, relación y período sobre todo lo pagado, así que partir el pago no lo esquiva. No se tolera un exceso igual o mayor que lo que corresponde, ni nada si corresponde Q0.00 o no hay con qué calcular. El porcentaje es un ajuste auditado por empresa (0 a 2; con 0, todo exceso pide motivo); el mínimo y el máximo son fijos. Lo tolerado se paga completo, sale en un renglón de la revisión y queda en la auditoría con sus cifras. La captura, el Excel y el finiquito usan la misma regla. La semana en que termina la relación se corrige antes del primer cliente, porque paga de menos. Principios: avisar cuando el riesgo es bajo, exigir cuando se pierde dinero y dejar configurable la elección. El dueño puede revertirlo.
