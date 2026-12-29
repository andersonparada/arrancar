# Detalles tras QA-21: consultas y restos (2026-12-29)

## Dictamen del contador

# Dictamen: aportes y retiros, «Ya me dieron la factura» y texto del recibo (2026-12-29)

**Alcance.** Leí código y documentos; no corrí pruebas. Los artículos 18, 20, 34 y 49 de la Ley del IVA los leí resumidos en sitios que reproducen la ley, no en el Diario de Centro América. No los cite en pantallas nuevas hasta cotejarlos.

#### 1. Aporte y retiro de socios

**Causa.** En `servidor/src/modulos/contabilidad/sugeridos/enlaces-principales.ts` solo existe `concepto_bancario;;1.1.24`. Un aporte abona 1.1.24, que es de activo, y la deja negativa. El mismo dinero ya se enlaza bien fuera de Bancos: `aportes_del_propietario` a 3.1.02 y `retiros_del_propietario` a 3.1.04.

**Decisión: enlazarlos de fábrica.**

| Concepto de Bancos | Persona individual | Sociedad |
|---|---|---|
| Aporte de socios (entra) | **3.1.02 Aportes del propietario** | **2.1.28 Cuentas por pagar a socios** |
| Retiro de socios (sale) | **3.1.04 Retiros del propietario**; nunca gasto ni sueldo | **1.1.30 Cuentas por cobrar a socios** |
| Dividendos pagados | No se usa | 2.1.26 Dividendos por pagar, solo con acta que los decrete |

**Por qué cambia en la sociedad (práctica contable y opinión mía):**
- **Aporte:** es deuda con el socio mientras no conste que es capital y que no se devuelve. Con el acta y los requisitos del aumento de capital, el contador lo pasa a 3.1.02 «Aportes para futuras capitalizaciones» o a 3.1.01. No pude leer las formalidades en el Código de Comercio.
- **Retiro:** sin acta no es dividendo, es una cuenta por cobrar. Si es reparto de utilidades, paga 5 % de ISR con retención (LAT, Decreto 10-2012; Deloitte 2026 confirma la tasa).
- El código ya hace esta distinción en `dinero-guardado.ts` y `CIERRE-ANUAL.md` §8.2 prevé esas cuentas.

**Qué se hace en cada plantilla:**

| Plantilla | Cambio |
|---|---|
| `contabilidad-enlaces-finca.xlsx` y `contabilidad-enlaces-finca-sin-cultivos.xlsx` | Agregar `concepto_bancario;Aporte de socios;3.1.02` y `concepto_bancario;Retiro de socios;3.1.04` en `ENLACES_PRINCIPALES` |
| `contabilidad-enlaces-finca-otros-modulos.xlsx` y `contabilidad-enlaces-finca-produccion.xlsx` | Nada: se importan además de la principal y repetirían la fila |
| `contabilidad-nomenclatura-finca.xlsx` | Nada: 3.1.02 y 3.1.04 ya existen |
| Juego de sociedad (CA-3b, no está en `docs/plantillas`) | Nace con 2.1.28, 1.1.30 y 2.1.26 |

**Cuidados:**
- Las plantillas actuales son solo para persona individual. La hoja de firma debe decir: «Si es sociedad, no importe estos enlaces sin cambiarlos».
- La fila se busca por el nombre del concepto. Si la empresa lo renombró o lo borró, o si Bancos está apagado, se quita la fila antes de importar; si no, falla el archivo entero.
- Al cambiar los datos: regenerar los Excel, subir la versión de la hoja de firma y corregir el paso 3 de `lista-primer-cliente-finca.md`.
- Lo ya contabilizado en 1.1.24 se corrige con partida. Aporte: Debe 1.1.24 / Haber 3.1.02. Retiro: Debe 3.1.04 / Haber 1.1.24. No comprobé si el sistema recalcula al cambiar el enlace; doy por hecho que no.
- **«Préstamo recibido» tiene el mismo defecto.** Recomiendo enlazar de fábrica «Préstamo recibido» y «Pago de préstamo» a 2.1.20. El contador separa el largo plazo (2.2.01) y los intereses (5.1.16).
- También son seguros «Comisiones bancarias» a 5.1.15, «Intereses ganados» a 4.2.02 y «Anticipo a proveedores» a 1.1.19. «Impuestos» sigue a mano, porque mezcla varios.

#### 2. Pendientes de «Ya me dieron la factura»

| Pendiente | ¿Primer mes? | Razón |
|---|---|---|
| Varios recibos en una factura | **Sí** | Es común que el agroservicio entregue por recibo y facture al final |
| Diferencia de centavos | **Sí, junto con el anterior** | Al sumar recibos aparecen centavos y hoy se rechaza |
| Aviso en la revisión del mes, con días desde la entrega | **Sí** | Sin él nadie pide la factura a tiempo |
| `lineas.bloquear(lineaIds)` en `quitar-respaldo.ts` | Sí, de paso | Es una línea y evita IVA perdido en la puente |
| Recibo cuya factura obliga a retener | **Depende de la finca** (pregunta 1) | Si la finca retiene ISR o IVA, hoy queda sin salida |
| «Con factura» en Cuentas por pagar | No | Se ve en la ficha del recibo |
| Varias facturas para un recibo, parciales, descuentos, «IVA aparte» | No | Cambian la deuda: los ve el contador |
| Otra moneda, combustible, activo fijo, notas, cambio de régimen, aviso propio de bancarización | No | Poco frecuentes; los ve el contador |

##### Regla A. Varios recibos en una factura
1. Mismo proveedor (NIT), misma empresa, en quetzales, vigentes y sin factura. Cada recibo debe cumplir además lo que hoy se exige a uno solo.
2. **Cada recibo entra completo y en una sola factura.** Una factura admite de 1 a N recibos.
3. La suma de los recibos debe ser igual al total de la factura, salvo la Regla B. Si no, se rechaza mostrando las dos cifras y la diferencia.
4. La factura entra **una vez** al libro, con las líneas de todos los recibos. No crea deuda ni entrada a bodega; cada recibo conserva su saldo y sus pagos.
5. **Manda el IVA de la factura**, no uno recalculado. Se reparte entre las líneas gravadas según su total y el centavo sobrante va a la línea mayor. Cada línea rebaja su costo con las reglas actuales.
6. La retención se revisa sobre el **total de la factura**, no recibo por recibo.
7. El aviso de factura tardía se mide desde el recibo **más antiguo**. Avisa, no bloquea.
8. Si unos recibos son de meses con crédito y otros de meses sin crédito, se rechaza: «Estos recibos son de regímenes distintos. Avise a su contador».
9. Es todo o nada: si un recibo no se puede enlazar, no se enlaza ninguno y se dice cuál. Anular la factura libera todos.
10. En pantalla: desde un recibo, «Agregar otros recibos de este proveedor», con la suma a la vista contra el total.

**Para `arquitecto-de-datos`:** hoy la factura guarda un solo `respalda_documento_id`. Hace falta una relación de una factura a varios recibos, con un solo respaldo vigente por recibo.

##### Regla B. Diferencia de centavos
- Se acepta hasta **Q1.00 por factura**, de más o de menos, aunque sean varios recibos. El tope es criterio mío, no de la ley; va fijo, sin variable.
- **Al libro van el total y el IVA exactos de la factura.** Nunca se cambian para que cuadren.
- **La deuda y el pago siguen siendo los del recibo.** No hay partida por la diferencia ni cuenta de redondeo: costo = total de los recibos − IVA acreditable de la factura.
- La diferencia se suma a la línea mayor de la factura solo para que sus líneas cuadren.
- Se muestra antes de confirmar: «La factura dice Q0.05 más que los recibos. Se acepta como redondeo; lo que debe no cambia».
- Más de Q1.00 se rechaza: «La factura no es por el mismo total. Pida que la corrijan o avise a su contador».

**Ejemplo.** Recibos de Q560.00, Q336.00 y Q224.00 suman Q1,120.00. La factura es de Q1,120.05, con IVA de Q120.01.
- Libro: base Q1,000.04 e IVA Q120.01.
- Partida: Debe IVA crédito Q120.01 / Haber puente Q120.01.
- Costo final: Q999.99. Deuda: Q1,120.00. Reparto del IVA: Q60.01, Q36.00 y Q24.00.

##### Regla C. Aviso en la revisión del mes
- **Dónde:** `revisionDelPeriodo` del Libro de compras, código nuevo `recibos_sin_factura`. **Nunca bloquea ni pide motivo:** no va en la lista de `motivo-de-los-pendientes.ts`.
- **Qué cuenta:** recibos vigentes sin factura, emitidos en el mes que se revisa o en los dos anteriores, y nunca posteriores a ese mes. Los más viejos solo se ven en la lista.
- **Proveedor con NIT:** «Pida estas facturas: 4 recibos de 2 proveedores por Q3,450.00. El más antiguo tiene 38 días.» Abre la lista filtrada, por proveedor y del más antiguo al más nuevo.
- **Proveedor sin NIT, en renglón aparte:** «3 recibos son de proveedores sin NIT. Pregunte a su contador si corresponde factura especial.»
- **Con régimen general de IVA se agrega:** «Sin factura a nombre y NIT de la empresa no hay crédito fiscal.» **En los demás regímenes no se habla de crédito**, pero el aviso sale igual: el pequeño contribuyente también debe exigir y guardar facturas (Ley del IVA art. 49).
- **Días:** desde la fecha del recibo hasta hoy.

**Lo que dice la ley:**
- La factura de bienes se emite al entregarlos (art. 34). Juntar recibos y facturar después es una falta del proveedor: el sistema lo registra, pero no debe recomendarlo.
- El crédito va en el mes de la factura o en los dos siguientes; después se pierde (art. 20).
- La factura debe tener el nombre y el NIT de la empresa y estar en el libro de compras (art. 18).

#### 3. Texto neutro de la ficha del recibo

El texto actual («…el crédito fiscal y el costo salen de ella») es **incorrecto** con factura de pequeño contribuyente: no da crédito y el IVA es costo para el ISR (art. 49). Un solo texto sirve para todos los casos, sin dato nuevo:

> «Las cifras de aquí son las del recibo. Al libro de compras va su factura A-123: ábrala para ver si da crédito fiscal y cuánto queda como costo.»

Va en `textoDelReciboConFactura`, en `cliente/src/modulos/libro-de-compras/textos-de-documentos.ts`. La ficha de la factura ya explica bien el caso del pequeño contribuyente.

Dos textos de `textos-de-respaldo.ts` tienen el mismo problema:

| Texto | Debe decir |
|---|---|
| `sinCredito` | «Esta factura no da crédito fiscal: el total queda como costo o gasto. Es el respaldo del recibo.» |
| `AVISO_AL_ANULAR_LA_FACTURA` | «El recibo vuelve a quedar sin factura. Si la factura había dado crédito fiscal, ese IVA vuelve al costo.» |

#### Preguntas para `representante-del-usuario`
1. ¿La finca retiene ISR o IVA a sus proveedores? Lo dice su RTU. Si retiene, el recibo con retención pasa a ser del primer mes. **Recomiendo** preguntarlo en el alta.
2. ¿Se enlazan también de fábrica los conceptos de préstamo, comisiones, intereses y anticipo a proveedores? **Recomiendo sí.**
3. ¿Se acepta el tope fijo de Q1.00 por factura? **Recomiendo sí.**

#### Veredicto
- **Aporte a 3.1.02 y retiro a 3.1.04 (propuesta de QA-21):** correcto con ajustes. Solo vale para persona individual; en sociedad son 2.1.28 y 1.1.30.
- **«Ya me dieron la factura»:** correcto con ajustes. Para el primer mes faltan las reglas A, B y C.
- **Texto actual de la ficha:** incorrecto con pequeño contribuyente; reemplazarlo.

#### Fuentes
- Ley del IVA (Decreto 27-92): [art. 18](https://www.jurista.com.gt/laws/ley-iva/articulo-18), [art. 20](https://www.jurista.com.gt/laws/ley-iva/articulo-20), [art. 34](https://www.jurista.com.gt/laws/ley-iva/articulo-34), [art. 49](https://www.jurista.com.gt/laws/ley-iva/articulo-49). Cotejo: [art. 34](https://codicegt.com/ley-iva/articulo-34/) y [art. 49](https://codicegt.com/ley-iva/articulo-49/) en Códice.
- Dividendos, 5 %: [Deloitte, Guatemala Highlights 2026](https://www.deloitte.com/content/dam/assets-shared/docs/services/tax/2026/dttl-tax-guatemalahighlights-2026.pdf) (vista en resultados de búsqueda, no abierta).
- Aportes como patrimonio solo con aprobación formal y sin devolución: [CTCP 2025-0311](https://accounter.co/normatividad/aportes-y-capitalizacion-societaria-ctcp-2025-0311). Es un concepto **colombiano** sobre NIIF para pymes, solo orientativo y visto en resultados de búsqueda; no encontré criterio guatemalteco.
- La factura especial (Ley del IVA art. 52) y las retenciones las cito de memoria; están por cotejar.

## Respuesta del representante del usuario (2026-12-29)

Decidí todo salvo un punto que ya es del dueño: consultar a la Inspección. Lo del asueto que aún no llega sale con «avisar», configurable, hasta que él conteste. Solo leí documentos y código: no cambié nada ni corrí pruebas.

#### 1. Restos de QA-21

**1.1 Reserva de intereses en el recibo: DECIDIDA, se congela.**
- **Qué:**
  - Al registrar el cobro se guarda, en la misma transacción, la reserva de ese momento (monto y frase, o «sin reserva»).
  - La impresión y la reimpresión leen lo guardado, aunque la mora se apague, cambie la tasa o se condone después.
  - Un cobro hecho con la mora apagada queda «sin reserva», y encenderla después no se la agrega.
  - Los cobros anteriores, sin el dato, siguen como hoy: no se rellenan.
- **Por qué:** ya se decidió que «el recibo entregado no se reescribe» (`diseno-ventas-y-caja.md`, línea 3160) y que «se reimprime como se entregó» (PLAN, CXC-3b). La frase protege a la empresa: según el diseño, sin reserva expresa se supone pagado el interés (Código Civil, art. 1403).
- **Configurable:** no. Es la fidelidad de un documento ya entregado; lo que se elige es encender la mora.
- **Cuándo:** antes de que un cliente real encienda la mora. No frena la demo.

**1.2 Aprobar una planilla que paga un asueto que aún no llega: DECIDIDA de forma provisional, avisa y no impide.** La pregunta al dueño sigue abierta y su respuesta manda.
- **Qué:** variable auditada `planilla.aprobacion.asueto_por_venir`, por empresa e instalación como las demás de aprobación:
  - `avisar` (de fábrica);
  - `pedir_motivo`;
  - `impedir`.

  Si el dueño contesta otra cosa, solo se cambia el valor de fábrica.
- **Aviso en la ventana de aprobar:** «Esta planilla ya paga el asueto del 25/12/2026, que todavía no llega, a 12 personas. Si alguien lo trabaja o deja la empresa antes, corríjalo después: lo que falte va en una complementaria.» Las fechas y personas quedan en la auditoría de la aprobación.
- **Por qué:** pagar antes de un feriado es práctica normal y el asueto se debe de todos modos. El riesgo es bajo y se corrige después, así que va aviso y no bloqueo.
- **Condición, en el mismo paso:** un asueto de la empresa que ya está en una planilla aprobada cuenta como «usado» aunque su fecha no haya llegado. No se elimina ni se mueve. Cierra el hueco anotado en `ASUETO-TRABAJADO.md` (línea 175) y cumple el punto 8 de la respuesta sobre asuetos de la empresa (28-12).

#### 2. Medio asueto (PL-MED)

**2.1 Un monto extraordinario de otra cosa calla la pregunta de la tarde: DECIDIDA, ya no la calla.**
- **Qué:** el monto se muestra y se pregunta «¿Este monto de Q97.50 es el recargo de la tarde?».
  - «Sí»: se dice cuántas unidades fueron de la tarde. Si el monto no alcanza el recargo que toca, dice cuánto falta y no queda resuelto.
  - «No»: sigue la pregunta normal.
  - Sin respuesta no se aprueba. La respuesta queda ligada a ese monto; si se cambia o se anula, se pregunta otra vez.
- **Por qué:** el punto 3 del 29-12 dice «sin respuesta no se aprueba», y REC-1 ya fijó que el sistema no adivina.

**2.2 «No trabajó», «Descansó otro día» y anular desde el panel: DECIDIDA, quien lo hace queda como interviniente.**
- **Qué:** vale para toda acción del panel, también «Volver día común» y el reparto que solo quita unidades. No aprueba esa planilla, salvo `planilla.aprobacion.misma_persona`.
- **Por qué:** S1 del diseño de Planilla ya dice que cada caso de uso que toca la planilla anota al usuario. Quitar un pago también mueve dinero.

**2.3 Unidades que se quitan por estar ya en las horas con recargo: DECIDIDA, lo revisa el servidor.**
- **De más:** si pasan de lo producido en esas horas, se rechaza: «Las horas con recargo dicen 10 cajas; no puede quitar 20.»
- **Otra labor sin producido:** no se puede quitar ninguna.
- **De menos:** se avisa con la cifra y se pide confirmar, porque parte podría pagarse dos veces.
- **Por qué:** se bloquea donde el trabajador pierde dinero y se avisa donde puede haber una razón válida.

**2.4 Planilla aprobada: DECIDIDA, el aviso descuenta lo ya pagado por complementaria.**
- **Qué:** desaparece cuando ya no falta nada, y la diferencia incluye el séptimo. Mientras se programa, el aviso dice: «Revise si ya se pagó en una complementaria. No incluye el séptimo.»
- **Por qué:** un aviso que no se apaga lleva a pagar dos veces. Extiende al destajo el punto 10 del 28-12, que ya pide el séptimo.
- **Sin cambio:** en una aprobada con horas con recargo no se avisa de unidades sin separar.

**2.5 Menores: DECIDIDAS.**

| Punto | Decisión |
|---|---|
| Medio día a jornal más unidades sin parte | Se corrige: la mañana ya dicha cuenta también los días |
| Texto del panel en asueto de día entero | Se corrige: no anuncia una pregunta que ahí no sale |
| Unidades de varios conceptos el mismo día | Se siguen corrigiendo en «Novedades», con enlace a la persona y la fecha. Repartirlas desde la planilla espera a que un cliente lo pida |
| Unidades de una jornada o de El día | Se corrigen donde se anotaron. Falta una prueba de El día y otra de cuadrilla |
| Columnas de lo producido en el Excel | No por ahora: el panel lo resuelve |

**Orden:** 2.1, 2.2, 2.3 y los dos arreglos de 2.5 van en un solo paso, con una prueba de API del rechazo a quien intervino. Es obligatorio antes de la primera planilla real con destajo en un medio asueto. El 2.4 puede ir después, pero su texto provisional va en ese paso.

**2.6 Consultar a la Inspección General de Trabajo: ESCALAR AL DUEÑO.** Es una gestión fuera del proyecto. Recomiendo hacerla sin nombrar a ninguna empresa, antes del primer cliente con destajo. No frena nada: mientras tanto se paga lo producido × 1.5 con el mínimo como piso, la lectura que protege al trabajador.

#### Texto para pegar

**En `docs/modulos/diseno-ventas-y-caja.md`, sección VCJ-15:**

> **Respuesta del representante del usuario (2026-12-29): reserva de intereses en el recibo.** La reserva (monto y frase, o «sin reserva») se guarda al registrar el cobro, en la misma transacción, y la impresión y la reimpresión leen lo guardado aunque después se apague la mora, cambie la tasa o se condone. Un cobro hecho con la mora apagada queda «sin reserva». Los cobros anteriores, sin el dato, siguen como hoy. No es configurable: el recibo entregado no se reescribe (CXC-3b). Va antes de que un cliente real encienda la mora. El dueño puede revertirlo.

**En `docs/modulos/planes-2026-12-28/ASUETO-TRABAJADO.md`:**

> **Respuesta del representante del usuario (2026-12-29): asueto por venir y restos del medio asueto.**
> 1. **Asueto que aún no llega (provisional; el dueño tiene la pregunta y su respuesta manda):** aprobar avisa y no impide. Variable auditada `planilla.aprobacion.asueto_por_venir` (`avisar` de fábrica, `pedir_motivo` o `impedir`), por empresa e instalación. El aviso dice fecha y personas, y queda en la auditoría.
> 2. Un asueto de la empresa que ya está en una planilla aprobada cuenta como «usado» aunque su fecha no haya llegado: no se elimina ni se mueve.
> 3. Un monto de salario extraordinario en la fecha ya no calla la pregunta de la tarde: se pregunta si es ese recargo. Con «sí» se dice cuántas unidades fueron de la tarde y, si el monto no alcanza, no queda resuelto. Con «no» sigue la pregunta normal. Sin respuesta no se aprueba; si el monto cambia o se anula, se pregunta otra vez.
> 4. Toda acción del panel deja a quien la hace como interviniente, también «No trabajó», «Descansó otro día», «Volver día común» y anular (S1). No aprueba esa planilla, salvo `planilla.aprobacion.misma_persona`.
> 5. No se pueden quitar más unidades que las producidas en las horas con recargo, ni ninguna si esas horas son de otra labor sin producido. Si se quitan menos, se avisa con la cifra y se confirma.
> 6. En una planilla aprobada, el aviso descuenta lo pagado por complementaria, incluye el séptimo y desaparece cuando no falta nada. Mientras tanto, el texto dice que se revise.
> 7. La mañana ya dicha cuenta también los días a jornal. El panel no anuncia en un asueto entero la pregunta del medio asueto. Varios conceptos se corrigen en «Novedades»; lo de una jornada o de El día, en su origen. El Excel sigue sin columnas de lo producido.
> 8. Los puntos 3, 4 y 5 y los dos arreglos del 7 van en un solo paso, obligatorio antes de la primera planilla real con destajo en un medio asueto. El 6 puede ir después, con su texto provisional en ese paso.
> 9. **Escalado al dueño:** la consulta a la Inspección General de Trabajo. Se recomienda hacerla sin nombrar a ninguna empresa, antes del primer cliente con destajo; no frena nada.
>
> El dueño puede revertirlo.

## DET-4A

- Alcance de la revisión: no tuve consola, así que no corrí `git diff union-c...HEAD`. Localicé el cambio por el registro de git (commit b3e730a1) y los documentos, y leí los archivos completos del worktree. Tampoco corrí pruebas ni vi las pantallas. Los cálculos son a mano sobre el código.
- Balance con aporte, rehecho a mano (coincide). Aporte de 50,000.00 por banco. Antes: Debe 1.1.02 / Haber 1.1.24, con Otros activos en -50,000, activo 0 y patrimonio 0. Ahora: Debe 1.1.02 50,000 / Haber 3.1.02 50,000, con activo 50,000 = pasivo 0 + capital 50,000. Con un retiro de 10,000: Debe 3.1.04 / Haber 1.1.02, activo 40,000 = capital 40,000. En el flujo, las dos cuentas son de financiamiento: +50,000 y -10,000.
- Una factura por tres recibos, rehecha a mano (coincide). 560 + 336 + 224 = 1,120.00 y la factura dice 1,120.05. IVA = 1,120.05 - 1,000.04 = 120.01, y los 0.05 van a la línea mayor. Partida: Debe IVA crédito 120.01 / Haber puente o gasto 120.01. Proveedores no cambia. Con 1,121.01 (1.01 de más) se rechaza. Al anular, el efecto queda en cero y los tres recibos quedan libres.
- Recibos de ejercicios distintos en una misma factura: cada línea usa la fecha de su propio recibo, así que solo la del ejercicio cerrado va a recuperación de costos. Está bien, pero no vi una prueba de ese caso combinado con varios recibos.
- /home/aparada/proyectos/arrancar/.claude/worktrees/wf_39a01b95-925-3/servidor/src/modulos/contabilidad/sugeridos/archivos.ts, punto 13: cita 2.1.28 y 1.1.30 para sociedades, pero la nomenclatura sugerida no trae esas cuentas (solo están en el plan CIERRE-ANUAL.md). Conviene añadir «créelas antes».
- Mismo punto 13: dice que el aporte de un socio en sociedad es 2.1.28 (por pagar a socios). Vale para dinero prestado o por devolver. Un aumento de capital formalizado va a patrimonio. Conviene matizarlo; es criterio contable mío, no cita de ley.
- La propuesta de enlaces también sale en sociedades que importaron la nomenclatura de fábrica. La confirmación advierte que no la acepten y que lo ya contabilizado se corrige con partida manual. Es suficiente por ahora; lo ideal sería no ofrecerla según el tipo de persona.
- /home/aparada/proyectos/arrancar/.claude/worktrees/wf_39a01b95-925-3/servidor/src/modulos/contabilidad/aplicacion/casos-uso/estados/notas-del-balance.ts: la nota pide completar el enlace, pero no dice que lo ya contabilizado en 1.1.24 sigue ahí hasta reclasificarlo con partida manual. El usuario puede enlazar y seguir viendo el negativo.
- El archivo de enlaces falla entero si la empresa no usa Bancos o renombró «Aporte de socios» o «Retiro de socios». Está avisado en el punto 14 de la hoja de firma.
- Al escoger la factura de la bandeja de la SAT no se manda el IVA que trae la FEL (`ivaDeLaFel`), aunque la ruta lo acepta. El libro usa el calculado, que puede diferir centavos del de la FEL. FACTURA-QUE-LLEGA-DESPUES.md dice «IVA exactos de la factura», y eso solo es seguro para el total.
- El aviso de recibos de proveedores sin NIT mira el NIT guardado en el recibo, no el de la ficha actual del proveedor. Si el NIT se completó después, sigue saliendo como «sin NIT». Solo informa y no impide declarar.
- servidor/src/modulos/contabilidad/dominio/hechos/reglas/libro-de-compras-respaldo.ts: ninguna prueba cubre que cada línea use la fecha de su propio recibo cuando una factura junta recibos de un ejercicio cerrado y de uno abierto. El código es correcto, pero si se quita `linea.fechaDelRecibo ??` no falla nada.
- servidor/src/modulos/inventarios/aplicacion/casos-uso/recepciones/quitar-respaldo.ts: el candado nuevo (`lineas.bloquear` antes de leer) es correcto y toma las líneas en orden de id, pero no tiene prueba que falle sin él.
- cliente/src/modulos/libro-de-compras/componentes/documentos/OtrosRecibosDeLaFactura.vue: «Marcar todos» puede escoger hasta 100 recibos (el límite de la búsqueda), pero el servidor acepta 50 en `otrosRecibos`. Con más de 50 responde un error de validación genérico. Conviene igualar los topes.
- cliente/src/modulos/contabilidad/composables/usar-propuestas-de-enlace.ts: aceptar una propuesta usa el guardado normal, que cambia el enlace si ya existe. Si otra persona enlazó ese concepto con otra cuenta mientras la pantalla estaba abierta, aceptar la propuesta vieja lo sobrescribe. Pide confirmación y queda en auditoría.
- servidor/src/modulos/contabilidad/http/enlaces.rutas.ts: `GET /contabilidad/enlaces/propuestas` exige `enlaces.ver`, aunque la pantalla solo lo pide a quien tiene `enlaces.editar`. No escribe nada; solo es una diferencia entre cliente y servidor.
- servidor/src/modulos/libro-de-compras/migraciones/0050_fac_varios_recibos.sql: se quita el check `documentos_respaldo_es_factura` y la tabla nueva no comprueba en la base que `factura_id` sea una factura ni que `recibo_id` sea un recibo. Hoy solo lo garantiza el caso de uso.
- servidor/src/modulos/libro-de-compras/migraciones/0050_fac_varios_recibos.sql: ninguna prueba cubre la copia de los enlaces que ya existían (vigentes y anulados) a `recibos_de_factura`. La consulta se leyó y es correcta.
- servidor/src/modulos/contabilidad/dominio/hechos/reglas/libro-de-compras-respaldo.ts: la glosa sigue diciendo «Factura … de un recibo» aunque respalde varios.
- Pendiente: Verlo en el navegador: ventana de la factura con varios recibos en celular y modo oscuro, tarjeta de enlaces propuestos, aviso del mes y lista sin factura.
- Pendiente: Enlaces de fábrica de préstamos, comisiones, intereses y anticipo a proveedores: no se hicieron; el contador solo los recomienda y falta la respuesta del representante.
- Pendiente: El juego de enlaces para sociedad (CA-3b) no está en docs/plantillas; hoy solo se advierte en la hoja de firma y en la confirmación.
- Pendiente: La migración 0050 no se probó aparte contra una base con recibos ya enlazados (la copia de datos es una sentencia escrita a mano en el SQL).
- Pendiente: El aviso «sin NIT» usa el NIT guardado en el recibo: si el NIT se agrega después a la ficha del proveedor, los recibos anteriores siguen saliendo como sin NIT.
- Pendiente: Retenciones en recibos que se facturan después: según el contador depende de la finca; sigue rechazado.
- Pendiente: Quedan fuera: un recibo con varias facturas, facturas parciales, descuentos y otra moneda.
- Pendiente: No citar en pantalla los artículos de la Ley del IVA hasta cotejarlos con el texto oficial.
- Pendiente: La sección del representante que venía en la tarea (reserva de intereses, asueto y medio asueto, DET-4A) se tomó como de otro paso y no se hizo.
- Pendiente: Bases de pruebas con prefijo t_facv para que las borre el coordinador: BD_PRUEBAS=t_facv npm run bd:limpiar-pruebas -w servidor.

## DET-4B

- Hallazgo de la ronda, resuelto en su causa (revisado leyendo el código, sin correr pruebas). RegistrarCobro.correr llama a cobros.fijarReserva después de guardar aplicaciones, retenciones y diferencias, en la misma transacción. agregarAplicaciones ya no fija nada, y FijarReservaDelRecibo escribe siempre, también «sin reserva». Las dos pruebas nuevas por la API (cobro con retención; documento de interés saldado con retención y diferencia) fallarían con el orden anterior. La prueba unitaria fallaría si volviera el `if monto !== null`.
- Falta una prueba de la reserva por la caja y por el mostrador: las pruebas nuevas solo cobran por la oficina (depósito). Si se borrara la llamada a fijarReserva en servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/pagos-en-caja/grabador-del-pago.ts (línea 57) o en aplicacion/apoyo/ventas/cobros-de-venta.ts (línea 66), ninguna prueba de esta rama lo vería y el recibo de caja saldría «sin reserva». Conviene agregar un pago en caja de una factura vencida con la mora encendida.
- RepositorioDeCobrosDrizzle.fijarReserva no hace nada y no avisa: si un camino de cobro futuro se arma con ese repositorio en vez de cobrosConReserva(), el recibo queda «sin reserva» sin ningún error. Hoy los tres caminos que entregan recibo (oficina, caja y ventas) usan el correcto.
- Textos atrasados tras mover el momento de fijar la reserva: docs/modulos/diseno-ventas-y-caja.md dice «se le fija al aplicarlo a los cargos» y el comentario de RepositorioDeCobrosDrizzle.agregar dice «la fija al aplicarlo». Ahora se fija al terminar el registro, con retenciones y diferencias guardadas.
- Pendiente: Al unir con union-c: las migraciones CxC 0060_vcj15_reserva_del_recibo y 0061_vcj15_reserva_fija chocan con 0060 a 0064 de Factura electrónica. Hay que regenerarlas como 0065 y 0066 (journal y snapshot) y corregir las citas en diseno-ventas-y-caja.md, diseno-planilla.md y PLAN.md. No vi que las de FEL 006x redefinan copiar_el_recibo.
- Pendiente: También se tocan en ambas ramas restricciones-de-ventas-y-cobros.ts, composicion/ventas.ts de CxC y docs/PLAN.md: revisar esos conflictos a mano.
- Pendiente: Punto 6 del representante (aviso de planilla aprobada que descuente complementarias, incluya el séptimo y desaparezca): solo va el texto provisional.
- Pendiente: Los puntos del dictamen del contador que venían en el encargo (enlaces de aporte y retiro de socios, reglas de «Ya me dieron la factura», texto neutro del recibo con factura) no los programé: entendí que son de otro paso. Confirmar que alguien los tiene.
- Pendiente: Del dueño: la consulta a la Inspección General de Trabajo y la respuesta definitiva sobre el asueto por venir (hoy es provisional: avisar).
- Pendiente: Restos de QA-21 fuera de este paso: notas nuevas del balance en PDF y Excel, rubro en negativo de la columna comparativa y las dos funciones de plural.
- Pendiente: contrasena-pendiente.campo.prueba.ts no termina; revisarlo antes de la suite completa.
- Pendiente: Sin ver en celular real ni en modo oscuro.
- Pendiente: El coordinador borra las bases de prueba del prefijo t_det4b.
- Pendiente: No hay prueba por la API propia de la reserva en pagos en caja o ventas con varios recibos en una misma transacción; esos caminos usan la misma llamada al final.
- Pendiente: Sin tocar, porque venía de antes: un cargo que en el cobro solo recibe retención (sin dinero aplicado) no entra en el cálculo de la reserva, que mira únicamente las aplicaciones de cobro. Conviene decidir si debe reservar.
- Pendiente: Las bases de prueba del prefijo t_det4b quedan para que las borre el coordinador.
