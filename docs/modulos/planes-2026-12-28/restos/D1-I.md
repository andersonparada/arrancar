# D1-i: factura del día y «Registrar su factura»

Mandan, en este orden: el contador, el representante y el diseño. El estado y las decisiones de lo programado están al final.

---

## Texto de: contador
# Dictamen de `contador-guatemala`: restos de VCJ-9 y definición de D1-i (2027-01-01)

Marcas: **[L]** ley, **[C]** leído en el código, **[P]** práctica o fuente secundaria, **[O]** opinión mía. No corrí pruebas.

**Veredictos**
- **Período traslapado:** aceptable en la cartera. En las cuentas de IVA hace falta un ajuste (§1).
- **Guía de la finca y punto 16:** correctos con ajustes de texto (§2).
- **D1-i:** correcto con ajustes. Corrijo dos criterios míos anteriores: las fiadas sí entran y no se limita a una caja (§4).

---

## 1. Período traslapado: ligar, anular y volver a ligar

**En la cartera, sí es aceptable.** Comprobante y factura son la misma deuda del mismo cliente. «Control» y «formal» es una etiqueta interna sin efecto legal ni contable. La partida de la liga no toca Clientes [C, `ventas-ligadas.ts`], así que el total cuadra en cualquier corte.

**En Contabilidad el problema es otro:** el IVA queda doble en los cortes intermedios, solo en régimen general. Ejemplo: venta de Q112.00 del 5-ene y factura F1 del 20-ene, anulada el 1-mar. La segunda, F2, lleva fecha 20-ene y se registra el 10-mar, con enero aún abierto.

| Corte | 2.1.30 hoy | 2.1.13 hoy | 2.1.30 correcto | 2.1.13 correcto |
|---|---|---|---|---|
| 31-ene y 28-feb | **12.00 deudor** | **24.00** | 0.00 | 12.00 |
| Desde el 10-mar | 0.00 | 12.00 | 0.00 | 12.00 |

La causa es que F2 se asienta con su fecha de emisión y la reversa de F1 con la fecha de anulación; por error de captura, esa es el día de hoy [C].

**Cómo corregirlo:** la partida de una factura que vuelve a ligar lleva **la mayor entre su emisión y la fecha de la reversa de la liga anterior**. Es la misma idea que ya usa la cartera con `ingresadoEl`.
- Vale también para ventas de contado, que no tienen cargo: el dato sale de la regularización anulada.
- No cambia el mes del IVA en el Libro ni el ingreso.
- No hace falta si el mes ya está cerrado o si todo ocurre en el mismo mes.

**¿Frena?** No. Es un ajuste pequeño que conviene incluir en D1-i. Debe estar antes de que una empresa de régimen general cierre meses con Contabilidad. Mientras tanto, la guía lo advierte (§2).

**Prueba:** el caso de arriba, con 2.1.30 y 2.1.13 revisadas al 31-ene, 28-feb y 10-mar.

---

## 2. Guía de la finca y punto 16 de la hoja de firma

**Bien:** ligar en vez de asentar, el saldo de 2.1.30 no es impuesto aplazado, los asientos de salida manual, Debe 2.1.13 / Haber 2.1.30 si ya se pagó, y la revisión de la apertura.

| # | Falta o es inexacto | Dónde | Texto propuesto |
|---|---|---|---|
| 1 | «Si la entrega fue en el mes, se declara en ese mes» vale solo para bienes [L, IVA art. 4 num. 1] | Ambos | «Si es un servicio, en el mes en que se factura o, sin factura, en el que se cobra.» |
| 2 | Factura de un mes posterior a la entrega | Ambos | «Deje como mes del impuesto el de la entrega. Si ese mes ya se declaró, el contador ve si rectifica.» |
| 3 | «La partida se hace sola» no siempre es cierto | Ambos | «Revise los hechos "Con error": si el IVA no coincide, o si la venta fue de combo o con tarjeta, lo resuelve el contador.» |
| 4 | Faltan dos causas por las que no se liga | Ambos | «con una cuenta castigada»: mismo asiento que pagadas y fiadas juntas. «Entregada después de la factura»: anule la venta y use «Venta con factura»; **no** va Sin cartera |
| 5 | Pequeño contribuyente | Ambos | «También se liga, contestando "Sí"; no lleva partida.» |
| 6 | Factura registrada sin ligar y ya cobrada | Guía | «Quite primero sus cobros. Si el mes sigue abierto y sin declarar, es mejor eliminarla que anularla.» |
| 7 | Traslape del §1 | Guía | «Si volvió a ligar en otro mes, 2.1.30 puede salir deudora en los meses intermedios: no la ajuste, se compensa en el mes de la anulación.» Se quita al corregir §1 |

Los puntos 1 a 5 cambian la hoja de firma: pasa a «Propuesta 9» y se regeneran los Excel.

**Cotejo pendiente de VCJ-9.** Comparé los artículos 4, 34, 47 y 49 del IVA y 85 y 106 del Código Tributario con una copia consolidada. La de la Ley del IVA dice estar al día hasta el 29-dic-2026. **Lo dicho en el dictamen se sostiene.** No es la publicación oficial y el portal de la SAT respondió 403. Recomiendo darlo por cotejado para programar y que el contador de cada cliente lo confirme al firmar.

---

## 3. D1-i: qué dice la ley hoy

| Tema | Qué dice | Fuente | Certeza |
|---|---|---|---|
| Factura del día | Obligado a facturar siempre las ventas o servicios «mayores de cincuenta Quetzales». Los «menores» los «podrá consolidar… en una sola, que debe emitir al final del día», conservando original y copia | **Ley del IVA art. 49**, reformado totalmente por el **Decreto 4-2012, art. 17** | **Alta**; texto de copia consolidada |
| Desde cuándo | La copia del Código Tributario fecha las reformas del Decreto 4-2012 el **25-feb-2012**. No vi reforma posterior anotada en el art. 49; las fuentes dicen que el Decreto 31-2024 cambió los arts. 45, 46 y 50 | [P] | Media-alta |
| Si el comprador la pide | Factura propia, aunque sea menor de Q50 | **Reglamento (AG 5-2013) art. 55** | Media |
| A nombre de quién | «Clientes Varios», NIT «CF» | Reglamento art. 55 | Media |
| Impuesto | 5 % sobre los **ingresos brutos totales** del mes, con o sin factura | Ley del IVA art. 47 (Decreto 4-2012, art. 15) | Alta |
| Cuándo se factura | Bienes, a la entrega real; servicios, al recibir el pago | Ley del IVA art. 34 | Alta |
| No facturar | Cierre temporal | Código Tributario art. 85 num. 1 | Alta |

**Dos dudas que la ley no resuelve**
1. **Exactamente Q50.00:** no es «mayor» ni «menor». Trátelo como **no consolidable** (regla: `total < límite`) [O, prudente].
2. **Un día que suma Q2,500 o más:** Óscar Chile opina que igual va a CF, porque el art. 49 es especial. Pero una guía que leyó las reglas FEL (nov-2026) dice que la SAT **rechaza la FPEQ a CF desde Q2,500**. Sin confirmar. Consecuencias:
   - al **registrar**, no bloquear;
   - al **certificar** desde el sistema, avisar antes;
   - permitir más de una factura del día en la misma fecha, cada una con ventas distintas.

### A qué regímenes aplica

| Régimen | ¿Factura del día? | Por qué |
|---|---|---|
| **Pequeño contribuyente** | **Sí, el único** | Art. 49 [L] |
| General | No, ni por Q1 | No hay norma que lo permita; así lo dice también Termómetro Fiscal [P] |
| Primario y pecuario | No | El Decreto 31-2024 pide factura «en todas sus ventas» [L por copia; no confirmé el número de artículo] |
| Pequeño electrónico y agropecuario | No | Derogados por el Decreto 31-2024, art. 25, a los tres meses de su vigencia |
| No inscrita o no afiliada | No aplica | No emite facturas |

**Corregir en el código:** `liga-del-documento.ts` usa `startsWith('pequeno_contribuyente')` y también toma el régimen electrónico. Debe ser igualdad exacta, con el régimen del **día de las ventas**.

---

## 4. D1-i: reglas

### Qué ventas entran

| Venta | ¿Entra? | Razón |
|---|---|---|
| Menor del límite, sin cliente, de contado | **Sí**, marcada | Caso base |
| Con cliente **sin** NIT ni CUI | **Sí**, marcada | La ley mira el monto, no si se conoce al comprador |
| Con cliente **con** NIT o CUI | Aparece **sin marcar** | No queda fuera por ley, pero si pidió factura le toca la suya. Se puede marcar: «No pidió factura» |
| **Fiada o mixta, de bienes** | **Sí**, marcada según la fila anterior que le toque | La ley no distingue contado de crédito: manda la entrega (art. 34) |
| Servicio fiado sin cobrar completo | No | Se factura al cobrar (art. 34) |
| Igual o mayor que el límite | **No** | Lleva factura propia |
| Exenta, menor del límite | Sí | El art. 49 no distingue |
| Combo | Sí, por el total de la venta | El límite es por operación, no por renglón |
| Devuelta en parte | Sí, por el **neto**. El límite se mide con el **total original** | Una venta de Q60 con Q15 devueltos no se vuelve menor |
| Devuelta toda, anulada, sin entregar, ya ligada, con castigo o anterior a la inscripción | No | Igual que en D1 |

**Corrección a mi dictamen anterior, que pedía «sin cargo».** Una tienda que fía Q20 en el cuaderno nunca cuadraría su factura. Las fiadas entran, pero **sin trasladar la deuda**:
- cada comprobante sigue vivo con su cliente;
- la factura queda sin destino de cartera;
- no se aplica `sustituyeCargos` ni la regla «todas fiadas o todas de contado».

### Límite por venta
- Ya existe `cuentas-por-cobrar.control.tope_de_venta_menor` (50, instalación) [C]. **Reutilícela y déle vigencia**, sin crear otra: `{ "2012-02-25": 50 }`. Se toma el valor vigente el **día de la entrega** y se compara con «menor que».
- Con esto se puede habilitar el motivo `consolidar_al_cierre`, hoy no admitido [C].
- El tope técnico de **500 ventas** alcanza: con el techo de Q500,285 al año, el promedio es de unos Q1,370 al día.

### Fecha
- Se buscan las ventas con **fecha de entrega igual a la de la factura**, hora de Guatemala. El turno no cuenta.
- **Emitida otro día:** se elige «Día que cubre», uno solo. Aviso: «La ley pide emitirla al final de ese día». El mes del impuesto es el de las ventas.
- **Factura que ya existe y cubre varios días:** la ley no lo permite, pero rechazarla duplicaría el ingreso. Se liga con motivo y aviso, **solo dentro de un mismo mes**. Entre meses, lo resuelve el contador.

### Varias cajas
- **Entran todas las cajas del mismo establecimiento** (`cajas.localidad_id`). La ley habla de «una sola» factura del contribuyente, no de una por caja.
- Cada establecimiento lleva la suya, porque el DTE indica el establecimiento [P/O].
- Esto corrige «mismo día y caja» de mi dictamen y el rechazo por cajas distintas. Para las facturas a un cliente identificado, §3.7 no cambia.
- Si el usuario no ve todas las cajas: se dice cuántas ventas hay en otras, sin montos. Si el total coincide exacto, puede ligar sin ver el detalle. Lo aprueba `seguridad`.

### Cómo se pregunta
«¿Es la factura de las ventas pequeñas del día? 25 ventas, Q692.00.» Nunca se liga sola. Si además hay una sola venta con ese total, se muestran las dos opciones y ninguna viene elegida.

---

## 5. Partidas

Ejemplo del 5-feb, pequeño contribuyente:

| Ventas | Monto | ¿En la factura del día? |
|---|---|---|
| Caja 1, 14 de contado | 380.00 | Sí |
| Caja 2, 9 de contado | 242.00 | Sí |
| 2 fiadas de bienes, sin NIT | 70.00 | Sí |
| 1 de Q50.00 | 50.00 | No, factura propia |
| 1 de Q65.00 | 65.00 | No, factura propia |
| 1 de Q30.00, pidió factura | 30.00 | No, factura propia |
| **Factura del día** | **692.00** | |

| Hecho | Debe | Haber |
|---|---|---|
| Las 25 ventas, ya asentadas | Caja 622.00 + Clientes 70.00 | Ventas 692.00 |
| **Factura del día ligada** | **Sin partida** | |
| Si se registrara sin ligar (error) | | Ventas quedaría en 1,384.00 |
| Cobro posterior de las fiadas | Caja 70.00 | Clientes 70.00 |
| Anular la factura | Sin partida | |
| Devolución de Q20.00 de contado | Ventas 20.00 | Caja 20.00 |
| Devolución de Q20.00 de una fiada | Ventas 20.00 | Clientes 20.00 |

La devolución mueve además costo e inventario como siempre. El 5 % del mes (Q34.60 por estas ventas) no cambia por ligar.

---

## 6. Anular y devolver después

| Caso | Qué hacer |
|---|---|
| Devolución **antes** de emitir | La factura sale por el neto |
| Anular la factura en plazo | Todas sus ventas vuelven a «sin factura». Se emite otra y se liga al mismo día |
| Plazo para anular | Hasta el vencimiento de la declaración mensual del IVA [P]. Para CF se menciona un plazo de **24 horas** que no pude confirmar; siga usando `dias_para_anular_consumidor_final` (1) |
| Anular una venta ya incluida | Se rechaza y nombra la factura, como hoy |
| **Devolver una venta ya incluida** | Hoy se rechaza. **Recomiendo permitirlo solo en la factura del día:** el cajero ya devolvió el dinero y la caja no cuadraría. Mueve caja o deuda, inventario y Ventas; **no cambia el Libro** |
| Nota de crédito por esa devolución | No proponerla a CF: una fuente dice que la SAT la rechaza, y el sistema ya la trae apagada |
| Impuesto de lo devuelto sin nota | Se declara lo facturado. Por Q20.00 son Q1.00. La diferencia queda en la conciliación |
| Anular la factura con ventas ya devueltas | Vuelven por su neto, y la nueva factura sale por el neto |

---

## 7. Si la factura no cuadra con la suma

**Sin tolerancia:** aquí no hay redondeo de IVA. Una diferencia de Q0.01 también se muestra.

**Paso 1, aclararla:** «Ventas del día Q692.00. Factura Q700.00. Faltan Q8.00.»

| Diferencia | Causa común | Salida |
|---|---|---|
| Factura **mayor** | Falta anotar una venta | Anotarla con su fecha y seguir |
| Factura **menor** | Ventas posteriores a la factura, o que llevan la suya | Desmarcarlas. Siguen sin factura y a la vista |
| Cualquiera | Total mal emitido | Anular en la SAT y emitir bien, si hay plazo |

**Paso 2, si no se puede aclarar:** «Registrar con diferencia», con motivo obligatorio y auditoría.
- Liga todas las ventas marcadas.
- **No crea ingreso, deuda ni partida.** Ventas sigue en lo realmente vendido.
- La diferencia queda a la vista en la conciliación y como pendiente del contador.

| Caso | Libro | Contabilidad | Lo que ve el contador |
|---|---|---|---|
| Factura Q700.00, ventas Q692.00 | 700.00 | 692.00 | Si aparece el dinero: Debe Caja 8.00 / Haber Ventas 8.00. Si fue error de emisión, sin asiento |
| Factura Q680.00, ventas Q692.00 | 680.00 | 692.00 | Q12.00 vendidos sin facturar: el 5 % se paga sobre 692.00 (art. 47) |

**Por qué no bloquear:** la factura ya existe. Si «Sí» se rechaza, solo queda «No, es otra venta», y se duplican Q692.00.

---

## 8. Cambios para `arquitecto-de-datos`

1. Marcar la regularización como «factura del día», con el día cubierto, la diferencia y su motivo.
2. `guardar_regularizacion` exige una sola caja [C]: en este caso, admitir varias del mismo establecimiento.
3. Monto ligado por venta igual al neto; hoy guarda el total [C].
4. `ventas_del_dia_sin_factura`: filtrar por límite vigente, establecimiento y las reglas del §4. Hoy cuenta cualquier monto y solo ventas sin cliente [C].
5. Permitir una venta regularizada con su comprobante de deuda vigente y cobrable.
6. Fecha de la partida al volver a ligar (§1).

## 9. Pruebas mínimas

1. Q49.99 entra; Q50.00 no.
2. El ejemplo del §5: Ventas 692.00, Clientes 70.00 y ninguna partida nueva.
3. Cobrar una fiada después de ligada.
4. Dos cajas del mismo establecimiento pasan; dos establecimientos, no.
5. Régimen general, primario y electrónico: no se ofrece.
6. Cliente con NIT: aparece sin marcar.
7. Factura mayor y menor: se registra con diferencia y sin ingreso nuevo.
8. Anular y volver a ligar; devolver antes y después.
9. Dos facturas del mismo día con ventas distintas; una venta nunca va en dos.
10. Factura del día siguiente por ventas del último día del mes: impuesto en el mes de las ventas.

## 10. Preguntas para el `representante-del-usuario`

| # | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿Entran las fiadas, sin trasladar su deuda? | **Sí**; sin ellas no sirve a una tienda que fía |
| 2 | ¿«Registrar con diferencia», con motivo? | **Sí** |
| 3 | ¿Permitir devolver una venta ya incluida? | **Sí**, solo en la factura del día |
| 4 | ¿Aceptar una factura de varios días del mismo mes, con aviso? | **Sí**, porque ya existe |
| 5 | ¿Todas las cajas del establecimiento? | **Sí** |
| 6 | ¿El ajuste de fecha del §1 entra en D1-i? | **Sí** |

**Para `seguridad`:** ligar por total exacto ventas de cajas que el usuario no ve.

**Por confirmar con la SAT o el certificador antes de la primera tienda:** FPEQ a CF desde Q2,500, plazo para anular a CF y nota de crédito a CF. Nada de esto frena programar el registro.

## 11. Fuentes

- Ley del IVA (copia consolidada, no oficial): [art. 4](https://abo.gt/ley-impuesto-valor-agregado/articulo/4), [29](https://abo.gt/ley-impuesto-valor-agregado/articulo/29), [34](https://abo.gt/ley-impuesto-valor-agregado/articulo/34), [47](https://abo.gt/ley-impuesto-valor-agregado/articulo/47), [49](https://abo.gt/ley-impuesto-valor-agregado/articulo/49) y [texto completo, con la derogatoria de los arts. 54 A a 54 F](https://abo.gt/ley-impuesto-valor-agregado)
- Código Tributario (misma copia): [art. 85](https://abo.gt/codigo-tributario/articulo/85) y [106](https://abo.gt/codigo-tributario/articulo/106)
- Reglamento del IVA, art. 55: [copia en Studocu](https://www.studocu.com/gt/document/universidad-de-san-carlos-de-guatemala/ciencias-juridicas-y-sociales/acuerdo-gubernativo-5-2013-reglamento-ley-del-iva/27989710). Otra copia menciona un cambio por el AG 125-2022 que no pude leer
- Óscar Chile: [límites de CF y la excepción, 20-oct-2022](https://www.prensalibre.com/opinion/columnasdiarias/limites-de-facturas-a-cf-y-la-excepcion/), [una factura al día, 7-nov-2022](https://www.termometrofiscal.com/post/una-factura-al-dia-por-ventas-menores) y [anulación de DTE, 7-sep-2023](https://www.prensalibre.com/opinion/columnasdiarias/anulacion-de-documentos-tributarios-electronicos/)
- CF desde Q2,500 y notas a CF según las reglas FEL: [Living in Guatemala](https://livinginguatemala.com/tramites/sat-fel-habilitacion/)
- Plazo de 24 horas para CF: [Gosocket](https://www.gosocket.net/centro-de-recursos/guatemala-se-informa-sobre-nuevas-validaciones-aplicables-a-la-anulacion-de-dte-emitidos-a-consumidores-finales/), visto solo en el resumen del buscador
- Decreto 31-2024: [texto (ACG)](https://acg.com.gt/wp-content/uploads/2024/12/LEY-PARA-LA-INTEGRACION-DEL-SECTOR-PRODUCTIVO-PRIMARIO-Y-AGROPECUARIO-DECRETO-NUMERO-31-2024.pdf) y [reglamento AG 54-2026 (Consortium)](https://consortiumlegal.com/2026/04/24/reglamento-ley-sector-agropecuario-guatemala-2026/), vistos en el resumen del buscador; [régimen primario (Vesco)](https://vescco.tax/blog/regimen-primario-y-pecuario-guatemala-guia-definitiva-del-decreto-31-2024-y-reglamento-54-2026/)

Archivos revisados en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c`:
- `docs/modulos/planes-2026-12-28/restos/VCJ-9.md`
- `docs/modulos/diseno-ventas-y-caja.md` (§3.7)
- `docs/modulos/lista-primer-cliente-finca.md` (líneas 560 a 574)
- `servidor/src/modulos/contabilidad/sugeridos/archivos.ts` (línea 30)
- `servidor/src/modulos/contabilidad/dominio/hechos/reglas/ventas-ligadas.ts` y `ventas-del-libro.ts`
- `servidor/src/modulos/libro-de-ventas/aplicacion/casos-uso/ligas/liga-del-documento.ts`
- `servidor/src/modulos/cuentas-por-cobrar/dominio/liga-de-factura.ts`, `configuracion.ts` y `migraciones/0089_vcj9_funciones_de_la_liga.sql`

---

## Texto de: representante
# Respuesta del representante: VCJ-9, confirmación y D1-i

**Nada se escala al dueño.** No hay gasto, no cambia una decisión suya y no hay desacuerdo entre especialistas. Solo leí: VCJ-9.md, el diseño de Ventas §3.7 y §3.8, el dictamen del 23-11 y partes del código. No corrí pruebas.

## (a) Confirmaciones: las tres, sí. Decididas

| Punto | Decisión | Por qué |
|---|---|---|
| **Callar el monto del día** | Sí; matiza mi decisión 8. El aviso sale siempre con el número de ventas. El monto, solo si la persona ve todas esas cajas o si es justo el total de la factura. Texto: «Hay N ventas de ese día sin factura, algunas de cajas que usted no ve. Si esta factura las cubre, no la registre: pida que lo haga alguien que vea esas cajas» | El aviso evita duplicar el ingreso; el monto enseñaría lo vendido en otra caja |
| **Motivo genérico «otra caja»** | Sí. En pantalla: «Es de una caja que usted no ve. Pida ayuda a quien la maneja». Nunca el código `otra_caja`. También son genéricos los mensajes del mes del impuesto cuando la venta es de otra caja (hoy dejan ver si hay servicios o saldo) | Mismo criterio; dice qué hacer |
| **30 intentos por minuto** | Sí, por usuario y contando solo los que no guardaron. Fijo en el código, no configurable. Texto: «Hizo muchos intentos seguidos. Espere un minuto; lo escrito no se pierde» | Es un límite de seguridad, no de negocio. Nadie captura a mano 30 facturas fallidas por minuto |

Se corrigen en este paso dos puntos que `seguridad` dejó anotados:
- El `indexOf` -1 de `limite-de-registros-de-facturas.ts`.
- Que las filas de la bandeja que respondan `factura_de_venta_anotada` sumen al mismo contador.

## (b) D1-i. Decidida: se programa con este alcance

### 1. Factura diaria del pequeño contribuyente

**Cuándo pregunta:** al registrar una factura a consumidor final, si la empresa era pequeño contribuyente ese mes. Sale en los tres caminos que ya existen (Libro, bandeja de la SAT y «Venta con factura»), con la misma ventana. No hay pantalla nueva en el menú.

**Qué ventas entran:**
- sin factura, vigentes, entregadas ese día y de **una sola caja**;
- sin cliente, pagadas (sin cargo en la cartera) y sin devoluciones;
- cada una **menor de Q50** (Q50.00 exactos no entra). Es un parámetro de ley con vigencia que actualiza Soporte;
- no anotadas como ya facturadas fuera (`fel_externa`);
- hasta 500. Es un límite técnico fijo.

**Cómo responde:**

| Caso | Qué pasa |
|---|---|
| La suma es exacta | Pregunta y liga todas con un «Sí». Nunca liga sola |
| La suma no cuadra | Muestra la diferencia y abre «Elegir las ventas» con todas marcadas, para quitar las que no van. Solo liga si cuadra |
| También coincide una venta suelta | Muestra las dos opciones, sin ninguna elegida |
| La factura se hizo otro día | «Día de las ventas» trae la fecha de la factura y se puede cambiar a un día anterior, con el aviso «La factura del día debe hacerse ese mismo día. Consulte a su contador». No bloquea, porque la factura ya existe |
| Hay ventas de Q50 o más sin factura | Avisa: «N ventas de Q50 o más no entran: cada una lleva su propia factura» |

Sin partida, cartera ni inventario. Si se anula la factura, todas las ventas vuelven a «sin factura».

**Palabras que ve la persona:**
- Título: «¿Es la factura de las ventas de este día?»
- Texto: «Hay 38 ventas pequeñas del 1 de enero sin factura, en Caja 1. Suman Q612.00, igual que esta factura.»
- Botones: «Sí, es la factura del día», «No, es otra venta», «Elegir las ventas» y «Cancelar».
- Si no cuadra: «Las ventas suman Q612.00 y la factura es de Q600.00. Sobran Q12.00.»
- Al terminar: «Listo. 38 ventas quedaron con su factura A-123.»
- En la ficha de cada venta: «Factura del día A-123».
- No se usan «regularizar», «ligar», «consolidar» ni «control».

### 2. Botón «Registrar su factura» en la ficha de la venta

- **Para qué:** para una venta ya anotada, cuando la factura se hizo fuera de Arrancar. Sirve en cualquier régimen.
- **Cuándo sale:** empresa inscrita, Libro de ventas activo y venta entregada, sin factura, sin anular y sin devoluciones. Si la venta es anterior a la inscripción, no sale.
- **Qué pide:** serie, número, autorización y fecha. Cliente, renglones y total vienen de la venta y no se editan. Si el mes es otro, sale el «Mes del impuesto» que ya existe.
- **Textos:** «Escriba los datos de la factura que ya hizo. La mercadería y el pago ya están anotados; no se repiten.» Botón: «Guardar factura». Abajo: «Esto no emite la factura en la SAT».
- **Total distinto:** «Si la factura es por otro monto o cubre varias ventas, regístrela desde Venta con factura».
- **Servidor:** una ruta delgada que reutiliza el caso de uso de «Venta con factura», con su clave de idempotencia. Sin lógica duplicada.

### 3. Quién puede

| Acción | Permiso |
|---|---|
| Botón de la ficha | `cuentas-por-cobrar.regularizaciones.crear` (ya declarado) y poder ver la venta. No pide `ventas.crear`, para que sirva al contador externo |
| Factura diaria | El permiso que ya pide cada camino, **y ver la caja**. Quien no la ve recibe solo el aviso de (a) |
| Anular | `libro-de-ventas.documentos.anular` |

Sin permisos nuevos ni migración de permisos. Sin segunda persona, porque no se mueve dinero. Con auditoría, como las demás ligas.

### 4. Qué se recorta

- Emitir o certificar la factura diaria desde Arrancar: el certificador es un gasto aparte.
- Una factura para varias cajas: una por caja. Si una tienda ya emitió una sola, se diseña cuando aparezca.
- Recordatorio de cierre («le falta la factura de hoy»), botón en el cierre de caja, reporte nuevo y Excel.
- Registrar desde la ficha una factura de varias ventas.
- Ventas del día con cliente, fiadas o con devolución: siguen el camino normal.

### 5. Pruebas mínimas

1. Q49.99 entra y Q50.00 no.
2. Suma exacta y suma que no cuadra.
3. Régimen general: no pregunta.
4. Otra caja: aviso sin monto y sin poder ligar.
5. Dos registros a la vez: solo uno liga.
6. Anular suelta todas las ventas.
7. 500 ventas contra PostgreSQL.
8. Botón sin permiso, con venta ya facturada y con reintento.
9. Recorrido a 390 px de los dos caminos.

### 6. Para `contador-guatemala`

No frena programar; **sí frena la primera tienda de ese régimen con datos reales**:
1. Cotejar el art. 49 de la Ley del IVA y el 55 del reglamento con el texto oficial: «menor de Q50» y si el plazo es estrictamente el mismo día.
2. Si se admite una factura por caja o debe ser una por establecimiento. Si es por establecimiento, el recorte de «una por caja» se cambia antes de esa tienda.
3. Si vale para todas las variantes de pequeño contribuyente (el código reconoce todo régimen que empiece por `pequeno_contribuyente`).

## Texto para pegar en el diseño

> **Respuesta del representante del usuario (2027-01-01), sujeta a revisión del dueño.**
>
> 1. **Se confirma VCJ-9-C:** el monto de las ventas del día se calla si hay cajas que la persona no ve, salvo que sea justo el total de la factura; el aviso y el número de ventas salen siempre. Motivo genérico para la venta de otra caja, también en los mensajes del mes del impuesto. Límite fijo de 30 intentos sin guardar por minuto y usuario; las filas de la bandeja con pregunta también suman.
> 2. **D1-i, factura diaria:** solo pequeño contribuyente y consumidor final. Cubre ventas sin cliente, pagadas, sin devolución, del mismo día y de una caja, cada una menor de Q50 (parámetro de ley con vigencia), hasta 500. Pregunta en los tres caminos y nunca liga sola. Si no cuadra, muestra la diferencia y deja elegir. Si se hizo otro día, avisa y no bloquea. Exige ver la caja.
> 3. **D1-i, «Registrar su factura»:** en la ficha de una venta entregada y sin factura, para cualquier régimen. Pide serie, número, autorización y fecha; lo demás sale de la venta. Permiso `regularizaciones.crear` y ver la venta. Sin segunda persona.
> 4. **Fuera:** certificar, una factura para varias cajas, recordatorio de cierre, reporte nuevo, Excel y varias ventas desde la ficha.
> 5. **Antes de la primera tienda de pequeño contribuyente con datos reales:** D1-i unido y el contador coteja los arts. 49 (ley) y 55 (reglamento), incluido si la factura puede ser por caja.
> 6. Nada se escala al dueño.

---

## Texto de: diseño
# Diseño D1-i: factura del día y «Registrar su factura»

Leí el código de la rama `worktree-wf_e86c4104-af2-3`. No cambié archivos ni corrí pruebas. La base de desarrollo tiene 0 regularizaciones, así que no hay datos que convertir.

## 0. Qué manda y qué queda abierto

Sigo el alcance del **representante**: una caja, ventas sin cliente y pagadas, solo liga si cuadra, devolver se rechaza. Del **contador** tomo lo que no lo contradice: igualdad exacta del régimen, `total < límite`, límite con vigencia, varias facturas el mismo día y la fecha de la partida (§1 de su dictamen).

El contador pidió que el representante conteste seis preguntas antes de programar (§9). S1, S2 y P1 no dependen de ellas. S3, S4 y P2 sí.

Hallazgos en el código que cambian el encargo:

| # | Hallazgo | Consecuencia |
|---|---|---|
| H1 | «Venta con factura» exige `clienteId`. Solo hay consumidor final si se usa una ficha con NIT «CF» (`terceros.clientes.permitir_consumidor_final`) | El tercer camino pregunta solo con esa ficha. La condición es «el receptor es CF», no `clienteId === null`, que también deja pasar un NIT sin ficha |
| H2 | `RegistrarVentaConFactura` exige `dte.transcribir`, caja para vender y «vender sin turno»; su ruta, `ventas.crear` | El botón no puede llamar a ese caso de uso. Reutiliza su pieza, `LigaDesdeLaVenta.ligar` |
| H3 | En una liga no se guarda `claveDeIdempotencia`. El reenvío lo reconoce `ligaYaGuardada` (misma factura y mismas ventas) | El botón no pide clave: esa es su idempotencia. Se aparta del texto del representante, con el mismo resultado |
| H4 | `ventas_para_ligar` no dice si la venta es `fel_externa` | Hay que agregarlo |
| H5 | `ventasAnotadas` admite 50; «Elegir», 100 | 500 solo con la marca de factura del día |
| H6 | `tope_de_venta_menor` existe como número y nadie la lee. Un valor inválido en el archivo de instalación **impide arrancar** | El esquema nuevo acepta también el número viejo |
| H7 | Con `regulariza.ventas` vacío, IVA 0 y pendiente 0, Contabilidad ya responde `sin_partida` | No hace falta regla contable nueva ni mandar 500 ventas en el evento |

## 1. Datos y migraciones

Solo Cuentas por cobrar. Libro de ventas no cambia: `liga_ventas` basta.

**`0093_d1i_factura_del_dia` (generada)**

| Tabla | Columna | Tipo | Nula | Para qué |
|---|---|---|---|---|
| `regularizaciones` | `dia_de_las_ventas` | `date` | sí | Con valor, es la factura del día y dice qué día cubre. Nula en las demás |

- Check `regularizaciones_dia_no_posterior`: `dia_de_las_ventas is null or dia_de_las_ventas <= fecha`.
- Sin índice nuevo: se llega por la venta o el documento. La búsqueda usa `ventas_sin_cliente_por_ligar_idx`.
- RLS y privilegios iguales. La columna no entra en `actualizarSolo`, así que la aplicación no puede cambiarla.
- La llave que obliga a una sola caja se conserva.

**`0094_d1i_funciones` (`--custom`)**. Las firmas que cambian se sueltan y se crean de nuevo, con `revoke … from public`, `grant` a `arrancar_app`, `search_path` terminado en `pg_temp` y su alta en `core/base-datos/ejecucion-de-funciones.ts`.

| Función | Cambio |
|---|---|
| `ventas_del_dia_sin_factura(date)` → `(p_dia date, p_limite numeric)` | Una fila por venta: `venta_id, numero, caja_id, caja, total_centavos, entra, visible` |
| `ventas_para_ligar(uuid[])` | Mismo contrato, con `felExterna` y `soltadaEl` |
| `guardar_regularizacion(…)` | Cuarto parámetro `p_dia date`, nulo en la liga normal |

Detalle de cada una:
- **`ventas_del_dia_sin_factura`:** filtra control, vigente, entregada ese día, sin cliente, inscrita, sin `fel_externa`, sin devolución vigente, sin cargo y sin factura vigente. `entra` es `total < p_limite`. `visible` usa la regla de `ventas_por_ligar`: todas las cajas, caja asignada o directa propia. De lo no visible, `venta_id`, `numero`, `caja_id` y `caja` salen nulos **desde la función**.
- **`ventas_para_ligar`:** `soltadaEl` es la mayor `fecha_de_anulacion` de los documentos del libro que antes cubrieron la venta. No es la fecha en que se soltó la liga: si la anuló la SAT, la reversa lleva la de la SAT.
- **`guardar_regularizacion`:** con `p_dia`, exige además que todas sean de ese día, sin cliente, sin cargo ni devolución, y 500 como máximo. Una caja y total exacto ya los exige.

## 2. Parámetro de ley

`cuentas-por-cobrar.control.tope_de_venta_menor`, misma clave, nivel instalación, no pública:
- Esquema: `z.union([dinero, z.record(fecha ISO, dinero)])`. Predeterminado: `{ "2012-02-25": 50 }`.
- Un número suelto se lee como vigente desde 2012-02-25.
- Función pura `topeDeVentaMenorEn(tabla, dia)`: la última vigencia que empezó hasta el **día de la entrega**. Sin ninguna, no hay factura del día.
- Regla: `total < límite`. Q49.99 entra y Q50.00 no.
- La lee solo Cuentas por cobrar. Actualizar `docs/modulos/diseno-ventas-y-caja.md` (línea 1291).

`MAXIMO_DE_VENTAS_DEL_DIA = 500` es constante del contrato.

## 3. Servidor: factura del día

**Contratos (`cuentas-por-cobrar-ligas.contratos.ts` y `FacturaDeUnaVenta`)**
- Búsqueda: `conLoDelDia: boolean` pasa a `diaDeLasVentas: string | null`.
- `delDia` pasa a `{ dia, cuantas, totalCentavos | null, noEntran, cajas: [{ cajaId, nombre, cuantas, totalCentavos }] }`. `cajas` trae solo lo visible; `noEntran` son las de Q50 o más. **No lleva la lista de ventas**: 100 filas de la bandeja con 500 ventas cada una serían varios MB.
- Solicitud: `facturaDelDia?: boolean` junto a `ventasAnotadas`. Zod: hasta 50 sin la marca, hasta 500 con ella; la marca sin ventas se rechaza. Vale en los tres esquemas.
- `LigaPreparada` suma `diaDeLasVentas` y `soltadaEl`.

**Lectura de la lista.** Se extiende `GET /libro-de-ventas/documentos/ventas-por-ligar` y su gemela de Ventas con `dia`. Devuelve las ventas visibles de ese día (hasta 501 por caja) y las cantidades. Nunca recibe un total, así que no sirve para tantear.

**Cuándo pregunta.** Se cumplen las cuatro:
1. Receptor CF.
2. Documento `factura_pequeno_contribuyente`.
3. Régimen del **día de las ventas** exactamente `pequeno_contribuyente`. Reemplaza el `startsWith`.
4. Hay al menos una venta que entra, o coincide una suelta.

**Con «sí» (`preparar`, una rama aparte de `exigirElGrupo`):**
- Todas visibles. Si falta una: «Solo puede juntar ventas de las cajas que usted ve».
- Una sola caja y un solo día, no posterior a la factura. Sin cliente, sin cargo, sin devolución, sin `fel_externa` y bajo el límite.
- La suma es el total exacto, sin tolerancia.
- El libro vuelve a comprobar receptor, tipo y régimen, aunque la pantalla no haya preguntado.
- Destino `ninguno`.
- El mes del impuesto es siempre el del día de las ventas, **también con servicios**, porque están cobrados. Por eso esta rama no lanza `ElijaElMesDelImpuesto`. Dejarlo en el mes de la factura sigue pidiendo motivo.
- No consulta los pagos de cada venta: serían 500 consultas de más.

**Día distinto:** no bloquea y devuelve el aviso. Entre meses rigen las revisiones actuales: mes declarado, cambio de régimen e inicio del libro.

**Candados**

| Riesgo | Qué lo impide |
|---|---|
| Dos facturas a la vez sobre las mismas ventas | `FOR UPDATE` en orden de id. La segunda espera y recibe `ya_ligada`. Última defensa: el único parcial `regularizacion_ventas_venta_vigente_unica` |
| Reenvío del mismo «sí» | Libro y bandeja: `documento_repetido`. Ventas: `ligaYaGuardada` |
| Venta nueva entre la lista y el «sí» | Viajan los ids confirmados, no «todas las del día» |
| Número de regularización | Candado por año que ya existe |
| Tantear totales | Los 30 intentos; la bandeja ya suma sus preguntas |

Los dos arreglos que pidió el representante (`indexOf` y filas de la bandeja) **ya están hechos** en VCJ-9-D.

## 4. Servidor: «Registrar su factura»

`POST /cuentas-por-cobrar/ventas/:ventaId/registrar-factura`
- Permiso `cuentas-por-cobrar.regularizaciones.crear`. Se le agrega `requiereModulo: 'libro-de-ventas'` y la descripción «Registrar la factura de una venta ya anotada».
- Cuerpo: `tipoDte`, `serie`, `numero`, `autorizacion`, `fechaDeEmision`, `tipoConfirmado?`, `fechaDelImpuesto?`, `motivoDelImpuesto?`. Ni total ni cliente: si llegan, no se usan.

Caso de uso `RegistrarFacturaDeLaVenta`:
1. Exige Libro de ventas activo.
2. Lee la venta con RLS. Si no la ve, «no encontrada».
3. Arma la factura con el cliente, el total y la localidad de la caja (puede ir nula).
4. Llama a `LigaDesdeLaVenta.ligar`.

Para eso:
- `ligar` recibe un tipo reducido, con `clienteId: string | null` y `localidadId: string | null`. El libro ya admite ambos nulos.
- Una `fel_externa` se rechaza aquí: «Esta venta ya tiene una factura hecha fuera. Regístrela desde el Libro de ventas».
- Un servicio fiado sin cobrar sigue las reglas actuales del mes.

**Tipo de factura:** no se puede deducir siempre (FACT o FCAM). Viene propuesto según el régimen y se puede cambiar. `GET /cuentas-por-cobrar/ventas/:ventaId/tipos-de-factura?fecha=`, con el mismo permiso, reutiliza `ObtenerTiposDeFacturaDeLaVenta`; la ruta actual exige `ventas.crear`, que el contador externo no tiene.

No lleva el límite de 30: el total sale de una venta que la persona ya ve.

## 5. Permisos, cajas y auditoría

| Acción | Permiso | Caja |
|---|---|---|
| Factura del día, Libro y bandeja | `libro-de-ventas.documentos.crear` | Ver todas las ventas que liga |
| Factura del día, Venta con factura | `ventas.crear` y `dte.transcribir` | Igual |
| Botón | `regularizaciones.crear` y `ventas.ver` | Ver la venta |
| Anular | `libro-de-ventas.documentos.anular` | No la pide, como hoy |

- Sin permisos nuevos, sin migración de permisos y sin Excel.
- Auditoría en `cuentas-por-cobrar.regularizaciones` (ya permanente), con `diaDeLasVentas` y los ids. `soltar_regularizacion` también guarda el día.
- «No, es otra venta» se audita como hoy.
- El monto total con cajas ajenas se calla, salvo que sea justo el de la factura.

## 6. Eventos, partidas, anular y devolver

**Factura del día:** `documento_registrado` lleva `regulariza: { ventas: [] }` y queda sin partida. No mueve cartera, caja ni inventario. Hay que comentarlo en el contrato: lista vacía significa «ya contado, sin IVA pendiente».

**Botón:** la partida de siempre en régimen general (Debe 2.1.30 / Haber 2.1.13). Si es fiada, traslada la deuda.

**Fecha al volver a ligar (contador §1):**
- El evento suma `regulariza.noAntesDe`, tomado de `soltadaEl`. `planDeLaFacturaLigada` usa la mayor entre la emisión y esa fecha.
- No cambia el mes del IVA ni el ingreso.
- **Por comprobar al programar:** si la SAT anuló la segunda factura con fecha anterior a esa partida, su reversa no debe quedar antes. Si el generador no lo impide, usar la mayor de las dos.
- Después se quita la viñeta de 2.1.30 en `docs/modulos/lista-primer-cliente-finca.md` (línea 579) y se regenera la hoja de firma si la cita.

**Anular la factura:** `SoltarLiga` ya suelta todas y vuelven a «sin factura». Se liga otra al mismo día.

**Anular o devolver una venta incluida:** se rechaza y nombra la factura, como hoy. Permitir solo la devolución no basta: al anular la factura, esa venta quedaría `con_devolucion` y la sustituta nunca cuadraría. Devolver y ligar por el neto van juntos o no van (pregunta 3).

## 7. Pantallas (390 px)

Todo en `cliente/src/modulos/core`, para los tres caminos: `utilidades/ventas-del-dia.ts` (sin Vue), `composables/usar-ventas-del-dia.ts`, `componentes/ventas-anotadas/PreguntaDelDia.vue` y `ElegirVentasDelDia.vue`. La ventana actual solo decide cuál muestra.

**Pregunta**
- Título, texto y botones del representante, a lo ancho y uno bajo otro. Al abrir pide la lista; «Sí» se activa al cargarla.
- **Varias cajas visibles:** opciones con nombre, número y suma. Viene elegida solo si una única caja cuadra.
- **Coincide también una suelta:** dos opciones, ninguna elegida.
- **No cuadra:** «Las ventas suman Q612.00 y la factura es de Q600.00. Sobran Q12.00.» El botón principal pasa a «Elegir las ventas».
- **«Día de las ventas»:** trae la fecha de la factura, con máximo esa fecha. Al cambiarlo recarga y avisa.
- **Nada visible:** solo el aviso de otras cajas.
- **Más de 500:** «Son más de 500 ventas. No registre todavía la factura y pida ayuda a soporte.»
- **Junto a «No, es otra venta»:** «Se anotará como una venta aparte de estas 38.» Evita duplicar el ingreso por cansancio.

**Elegir las ventas**
- Todas marcadas, con «Quitar todas» y «Marcar todas», y buscador por número o monto.
- Filas de 44 px. Muestra 50 y «Ver más»; la suma cuenta también las que no se ven.
- Pie fijo: «Suma Q600.00 de Q600.00 (cuadra)».

**Ficha de la venta**
- `RegistrarSuFactura.vue`: botón y ventana con tipo, serie, número, autorización y fecha, más el resumen de solo lectura y el «Mes del impuesto» que ya existe.
- Sale si es de control, vigente, entregada, inscrita al vender, sin factura, sin devolución, sin `fel_externa`, con Libro activo y permiso.
- `facturaLigada` suma `delDia`: la ficha dice «Factura del día A-123».
- `FichaDeVenta.vue` tiene 118 líneas de 120: el botón va dentro de `AccionesDeLaVenta.vue`.

**Ficha del documento:** «Ventas que cubre» muestra 20 y «Ver las 38».

No se usan «regularizar», «ligar», «consolidar» ni «control» en lo nuevo. «Ligar con las elegidas» pasa a «Usar las elegidas».

## 8. Pasos (un commit cada uno)

**Servidor**

| Paso | Qué |
|---|---|
| S1 | `RegistrarFacturaDeLaVenta`, sus dos rutas y el permiso. Sin migración |
| S2 | `soltadaEl` y fecha de la partida al volver a ligar; guía |
| S3 | Límite con vigencia, migración `0093`, funciones y repositorio |
| S4 | Reglas de la factura del día, contratos, `dia` en la lectura y los tres caminos |

Si S2 sale antes que S3, su función va en `0093` y lo demás se corre un número.

**Pantallas**

| Paso | Depende de | Qué |
|---|---|---|
| P1 | S1 | Botón y ventana en la ficha |
| P2 | S4 | Pregunta, elegir, otro día y fichas |
| P3 | P1, P2 | Recorrido a 390 px, guía y documentos |

S4 cambia la forma de `delDia`: **se une junto con P2**. `seguridad` revisa `0094` y la ruta del botón.

### Pruebas

Dominio:
1. Q49.99 entra y Q50.00 no; el límite cambia según el día; número suelto en la instalación.
2. Rechazos: dos cajas, dos días, con cliente, con cargo, `fel_externa`, con devolución.
3. Partida al volver a ligar: el ejemplo del contador al 31-ene, 28-feb y 10-mar (2.1.30 y 2.1.13).

API con PostgreSQL:

4. Suma exacta: pregunta, liga y no crea partida, cargo ni existencia. Ventas no cambia.
5. No cuadra por Q0.01: no liga.
6. Régimen general, primario y electrónico: no pregunta, y la marca enviada a mano se rechaza.
7. NIT sin ficha: no es consumidor final.
8. Otra caja: cantidad sin monto ni nombre de caja; enviar sus ids se rechaza. Otra empresa: nada.
9. Dos registros a la vez: uno liga. Dos facturas del mismo día con ventas distintas: ambas.
10. Anular suelta todas y se liga otra. Devolver una incluida nombra la factura.
11. 500 ventas pasan y 501 no; una bandeja de 100 filas responde sin listas.
12. Factura del día 1 por ventas del último día del mes, con un servicio: impuesto en el mes de las ventas.
13. Botón: sin permiso, 403; venta ajena, 404; ya facturada; reenvío igual devuelve lo mismo; sin `ventas.crear` funciona; venta sin cliente; fiada en régimen general; Libro apagado.

Pantalla:

14. `ventas-del-dia.prueba.ts`: diferencia, caja elegida, dos opciones, límite de 500.
15. Recorrido a 390 px: factura del día desde el Libro y la bandeja, y el botón desde la ficha.

## 9. Preguntas para el `representante-del-usuario`

| # | Pregunta del contador | Recomiendo ahora | Si dice que sí |
|---|---|---|---|
| 1 | ¿Entran las fiadas y las de cliente sin NIT? | **Sí, antes de la primera tienda que fíe**: sin ellas su factura nunca cuadra | Paso propio: factura sin trasladar deuda y cobros sobre la venta ya facturada |
| 2 | ¿«Registrar con diferencia», con motivo? | **Sí, en este paso**: hoy la única salida es «No, es otra venta», que duplica el día | Dos columnas (`diferencia`, `motivo_de_diferencia`) y `guardar_regularizacion` deja de exigir el total exacto |
| 3 | ¿Devolver una venta ya incluida? | **Después**, junto con ligar por el neto | Ver §6 |
| 4 | ¿Varios días del mismo mes? | **No por ahora**: esperar un caso real | `dia_de_las_ventas` pasaría a rango |
| 5 | ¿Todas las cajas del establecimiento? | **Decidir antes de S3**. Si una tienda tiene dos cajas y una sola factura, el alcance actual no le sirve | Cambia la llave de la caja y las políticas; `seguridad` aprueba. Ojo: `cajas.localidad_id` puede ser nula |
| 6 | ¿La fecha de la partida entra aquí? | **Sí**: es S2 | Ya incluido |

Las que cambian tablas son la 2, la 4 y la 5. Contestarlas antes de S3 evita una segunda migración. Ninguna cuesta conversión de datos si se decide después.

Las demás dudas del contador (texto oficial de los arts. 49 y 55, FPEQ a CF desde Q2,500) no frenan programar; sí frenan la primera tienda con datos reales.

---

## Estado

| Paso | Qué | Estado |
|---|---|---|
| D1-I-A | Servidor (S1 a S4 del diseño) | **Hecho (2027-01-01)**, pendiente de revisión |
| D1-I-B | Pantallas (P1 a P3) | **Hecho (2027-01-01)**, pendiente de revisión |
| D1-I-C | Cierre de D1-i y D6 | **Hecho (2027-01-01)**, pendiente de revisión |
| REMATES-1 | La frase de las cajas en pequeño contribuyente, la fecha imposible del reporte y la venta en la ruta de tipos | **Hecho** (detalle en `LC-DP.md`, «REMATES-1») |
| D3-A | Servidor de D3: reporte, Excel y aviso al cerrar | **Hecho (2027-01-01)**, pendiente de revisión |

## Decisiones al programar D1-I-A

Nada venía marcado «ESCALA».

1. **Manda el dictamen nuevo del contador** sobre el alcance del representante y del diseño, que se escribieron antes de
   conocerlo: entran las fiadas y los clientes sin NIT (los de NIT o CUI, sin marcar), las cajas del mismo
   establecimiento, la devuelta en parte por su neto, «registrar con diferencia» con motivo, varios días de un mismo mes
   con motivo y devolver una venta ya incluida. **El representante debe confirmar las seis** (§10 del dictamen).
2. **Quien no ve todas las cajas no liga**, ni con el total exacto: el contador lo dejó sujeto a que lo apruebe
   `seguridad`, que no lo ha visto.
3. **Establecimiento:** el de la caja (`localidad_id`). Las cajas sin establecimiento forman su propio grupo.
4. **Varias cajas:** la regularización queda sin caja y un disparador cuida la de las demás, como antes la llave.
5. **Devolver una incluida** no cambia el Libro ni propone nota. Anulada la factura, la venta vuelve a entrar por su neto.
6. **«Venta con factura» con diferencia:** la diferencia va en el renglón de mayor monto, porque la factura exige que sus
   renglones sumen el total.
7. **«Registrar su factura»** no pide clave de idempotencia: reenviar la misma factura responde lo mismo. No suma al
   límite de 30 intentos, porque el total sale de una venta que la persona ve.
8. **La forma de la respuesta** conserva `delDia.cuantas` y `delDia.totalCentavos`, así que las pantallas de hoy siguen
   funcionando hasta D1-I-B.
9. **La reversa** de una factura que vuelve a ligar ya no puede quedar antes de su partida: Contabilidad toma la mayor
   de las dos fechas.

## Pendientes

- Pantallas D1-I-B, con el recorrido a 390 px y la guía. Hasta entonces la ficha puede no ofrecer «Devolver» en una venta
  de la factura del día y no existe «Sí, es la factura del día».
- `seguridad`: las funciones de la migración 0094, la ruta del botón y si se puede ligar por total exacto sin ver la caja.
- Anular una devolución de una venta que ya está en la factura del día por su neto no se impide: la venta queda ligada por
  el neto y lo anulado no entra en ninguna factura. Lo decide el contador.
- La diferencia se guarda y se audita, pero no hay reporte que la muestre al contador.
- El motivo de control `consolidar_al_cierre` sigue sin admitirse al vender.
- Antes de la primera tienda con datos reales: arts. 49 (ley) y 55 (reglamento) contra el texto oficial, factura a
  consumidor final desde Q2,500, plazo para anular y nota de crédito a consumidor final.

## Decisiones al programar D1-I-B

1. **Una sola ventana para los tres caminos.** Si la factura puede ser la del día, la pregunta de siempre cambia por la del
   día; la venta suelta del mismo total sale como segunda opción, sin ninguna elegida. Si al abrirla ya no queda nada del
   día (la respuesta del servidor era de antes), vuelve la pregunta de siempre.
2. **«Sí» solo con lo que cuadra.** Si no, el botón principal es «Elegir las ventas»; allí está «Registrar con diferencia»,
   con su motivo, y «¿Cubre también otro día?» para los varios días de un mes.
3. **Con ventas en cajas que no se ven** no se registra con diferencia.
4. **El servidor dice lo que la pantalla no debe adivinar:** el límite que rige (`limiteCentavos`), la caja y el
   establecimiento de cada venta del día, el filtro por establecimiento de la factura (`localidadId` en las dos lecturas) y
   si la ficha admite «Registrar su factura» (`suFactura`, con el día de la entrega).
5. **«Devolver mercadería»** se ofrece en la venta que va en la factura del día; «Anular», no.

Recorrido a 390 px en oscuro (puertos 3199 y 5199): la pregunta desde el Libro, la bandeja y «Venta con factura», con y
sin diferencia, las dos opciones, «Elegir otras ventas», «Contestar» con un `.xls` de prueba, la ficha de la venta del día,
la del documento y «Registrar su factura».

## Correcciones de la revisión de D1-I-B (2027-01-01)

- **Volver de «Elegir las ventas»** deshace lo cambiado allí (marcas, motivo y días sumados): la pregunta y el «Sí»
  hablan de las mismas ventas. Si falla la carga al cambiar de día, no queda la lista del día anterior.
- **Factura hecha otro día:** si el día de la factura no tiene ventas pequeñas marcadas, se pregunta por el último día
  anterior que sí, dentro de `dias_para_ligar_sin_cliente` (sin valor, 366 días).

## Pendientes de D1-I-B

- Sin recorrer en el navegador: una caja que el usuario no ve, más de 500 ventas, dos establecimientos y el mes del
  impuesto (las pruebas usan el día de hoy, 1 de enero). Los cubren las pruebas de lógica y del servidor.
- La confirmación previa de «Venta con factura» todavía dice que se descarga bodega y se cobra, aunque luego se conteste
  que es una venta ya anotada (viene de VCJ-9).
- La ficha del documento ligado todavía dice «desligarla» y «ligó» (texto de VCJ-9).
- La guía de la finca no cambió: no usa la factura del día (es de pequeño contribuyente).

## Puntos bajos de las revisiones finales (2027-01-01)

### VCJ-9-D

- Alcance: la revisión fue solo leyendo el código y el diff, sin correr pruebas; que las pruebas fallen sin el cambio lo deduje de la lectura y de lo que anotó el programador en restos/VCJ-9.md.
- Límite compartido, bandeja (servidor/src/modulos/libro-de-ventas/http/dte-emitidos.rutas.ts): `exigirCupo` mira el contador al entrar y `sumar` corre al final de la tanda. Varias solicitudes a la vez pasan todas con el contador en cero, así que el peor caso sigue siendo unas 2,000 filas por minuto (20 solicitudes de 100) y no «30 más una tanda», como dice restos/VCJ-9.md. No es medio porque hace falta permiso para importar y registrar y cargar un archivo con esos totales, pero esto último no vale para el total del día (lo corrigió `seguridad`; arreglado en D1-I-C: el cupo se aparta fila por fila). Conviene sumar fila por fila o reservar el cupo al entrar, o al menos corregir la frase del documento.
- Límite compartido, bandeja: solo suman las filas con código `factura_de_venta_anotada`. Las que fallan por otra causa (total que no cuadra, venta que no se puede ligar, mes por elegir, error de la cartera) no cuentan; en el formulario sí cuenta todo lo que no se guarda. Cumple lo que decidió el representante, pero no es el mismo criterio.
- Uso normal de la bandeja: una tanda con 30 o más filas que preguntan deja al usuario en 429 hasta un minuto también para contestarlas, para el formulario y para «Venta con factura», y deja una entrada `limite_superado` en la auditoría. Es la decisión del representante y en la ventana no se pierde lo elegido; conviene decirlo en la guía.
- servidor/src/pruebas-api/libro-de-ventas-liga-apagados.api.prueba.ts: `expect(lista.cuerpo.ventas ?? []).toEqual([])` no mira el estado, así que pasa también si la ruta responde con error. El «sí» con Ventas y cobros apagado solo exige un 4xx, sin código. Conviene fijar el estado 200 y el código esperado.
- servidor/src/pruebas-api/libro-de-ventas-liga-busqueda.api.prueba.ts: la búsqueda con 105 ventas se prueba por `por-ligar` (sin total), no por la pregunta al registrar con total exacto. Las copias se insertan por la base sin sus líneas ni pagos; sirve para el tope y el alcance, no para el camino completo.
- servidor/src/modulos/libro-de-ventas/dominio/liga-con-ventas.ts, `avisoDeVariosMeses` (anterior a este paso): al ligar ventas de varios meses muestra el IVA pendiente por mes aunque alguna sea de otra caja, mientras que `avisosDeLaLiga` sí calla ese monto. Como el total de la venta ya se ve, solo deja deducir si era gravada.
- De otra caja, elegir el mes de la entrega se sigue rechazando si es un servicio sin cobrar; probando los dos meses se puede inferir. Ya está anotado en restos/VCJ-9.md para que `seguridad` lo acepte.
- Dos reenvíos idénticos del «sí» a la vez: el segundo pasa la primera revisión de repetido, espera el candado de la venta y puede responder «ya está ligada» en vez de `documento_repetido`. No duplica nada; solo cambia el mensaje.
- servidor/src/modulos/cuentas-por-cobrar/infraestructura/persistencia/sustituciones-anuladas.tablas.ts: una línea del comentario quedó más larga que las demás; es solo estilo.
- Pendiente: D1-i (factura diaria y «Registrar su factura»): antes, el representante debe contestar las seis preguntas del contador, que se apartan de su alcance (fiadas, todas las cajas del establecimiento, registrar con diferencia, devolver una venta incluida, varios días del mes, ajuste de fecha)
- Pendiente: Contador §1: la partida de una factura que vuelve a ligar debe llevar la mayor entre su emisión y la reversa anterior; hoy en los cortes intermedios 2.1.30 sale deudora y 2.1.13 doble (la suma no cambia y la guía lo advierte)
- Pendiente: Contador §3: liga-del-documento.ts usa startsWith('pequeno_contribuyente') y toma también el electrónico; debe ser igualdad exacta con el régimen del día de las ventas
- Pendiente: El aviso de las ventas del día sigue sin el tope de Q50 con vigencia ni el de 500
- Pendiente: seguridad: revisar el contador por tanda de la bandeja y la inferencia posible con una venta de otra caja
- Pendiente: Recorrer en el navegador la ventana con una venta de otra caja y la ventana Contestar de la bandeja
- Pendiente: El coordinador puede borrar las bases del prefijo t_vcj9d
- Pendiente: docs/DONDE-QUEDAMOS.md no lo toqué; su última nota incluye D1-i dentro de VCJ-9-D y conviene corregirla

### D1-I-A

- Alcance de la revisión: todo es lectura del código en  no corrí pruebas. Los dos hallazgos son el mismo defecto y quedaron corregidos en su causa. La migración 0095_d1i_combo_devuelto.sql reparte el neto del combo entre sus componentes por acumulados, y `renglonesDe` (liga-desde-la-venta.ts) exige que los renglones sumen `factura.total`. A mano: 2 combos = Q40.00, tres componentes de 13.34, 13.33 y 13.33; vuelve uno y el neto es Q20.00. Reparto: 6.67 + 6.66 + 6.67 = 20.00. Libro 20.00 y diferencia 0.00. Con factura de Q21.00 y motivo: Libro 21.00 y diferencia 1.00. En el ejemplo del dictamen, el Libro queda en Q692.00 y no en Q712.00. No hay división entre cero, porque la base exige que toda línea tenga total mayor que cero.
- Las pruebas fallarían sin el arreglo. La de API «un combo devuelto en parte» exige 201 y total de 20.00 sin motivo y con motivo, y de 21.00 con diferencia de 1.00. La unitaria «no registra renglones que no sumen la factura» cubre la comprobación de la suma por separado.
- Casos del dictamen que recalculé contra el código y coinciden: Q49.99 entra y Q50.00 no; el límite se mide con el total original y según el día de la entrega; las fiadas entran sin sustituir su cargo; solo régimen `pequeno_contribuyente` exacto; un solo establecimiento; un solo mes, con motivo si son varios días; una diferencia de Q0.01 pide motivo; la factura del día queda sin partida; la que vuelve a ligar lleva la mayor entre su emisión y la fecha de anulación de la anterior.
- Anular una devolución cuando la venta ya está en la factura del día por su neto (ya anotado en D1-I.md como pendiente del contador). Ejemplo: venta de Q40.00, Q20.00 devueltos y factura por Q20.00; al anular la devolución quedan Q20.00 vendidos sin factura y nada lo avisa. Mi criterio: rechazarlo y nombrar la factura si la devolución es anterior a ella; permitirlo si es posterior, porque la factura ya incluía ese monto. El 5 % se debe igual sobre los ingresos brutos (Ley del IVA, art. 47). Conviene resolverlo en D1-I-B o antes de la primera tienda con datos reales.
- La diferencia entre la factura y las ventas se guarda y se audita, pero todavía no hay reporte ni pendiente donde el contador la vea (§7 del dictamen). Está anotado en D1-I.md; debe existir antes de la primera tienda con datos reales.
- La prueba del combo usa componentes del mismo concepto, así que sus renglones se juntan en uno. Comprueba el total, pero no el reparto entre conceptos o clases fiscales distintas. Si se vuelve a tocar, conviene agregar un combo con dos conceptos.
- Los dos hallazgos del combo devuelto en parte son el mismo y quedaron corregidos en su causa. Lo revisé leyendo el código; no corrí pruebas. La migración 0095 reparte el neto del combo entre sus componentes por acumulados, así que la suma es exacta. En un combo sin devolución da los mismos montos de antes, y no puede dividir entre cero porque cada línea exige total mayor que cero. Además, `renglonesDe` rechaza los renglones que no sumen el total de la factura. La prueba de API (2 combos, Q40.00, vuelve 1, factura de Q20.00 sin motivo y con motivo, y de Q21.00) y la unitaria de renglones descuadrados fallarían sin el arreglo.
- Falta una prueba del disparador `exigir_venta_de_su_caja` (migración 0093/0094), que sustituye a la llave foránea con caja. La prueba que existe, «la venta tiene que ser de la misma caja», falla por `regularizacion_ventas_venta_fk` y nunca llega al disparador. Convendría un caso con la caja real de la venta y una regularización de otra caja, que espere `regularizacion_ventas_de_su_caja`.
- Falta una prueba de API de una factura del día con ventas de dos cajas (regularización con `caja_id` nulo), donde un cajero que solo ve una de ellas devuelva su venta. Por lectura funciona, porque la política `ver_con_la_venta` deja ver la regularización a través de la venta, pero ninguna prueba lo cuida.
- La documentación no menciona la migración 0095: `docs/modulos/diseno-ventas-y-caja.md` (fila D1-I-A) dice «Migraciones 0093 y 0094», y los pendientes de `docs/modulos/planes-2026-12-28/restos/D1-I.md` le piden a `seguridad` revisar solo la 0094. La función `ventas_para_ligar` vigente es la de la 0095.
- Ya anotado como pendiente en `D1-I.md`: si se anula una devolución de una venta que entró por su neto en la factura del día, la venta sigue ligada por el neto y lo anulado no queda en ninguna factura. Lo decide el contador.
- Las seis decisiones de alcance tomadas del dictamen del contador siguen sin la confirmación del representante del usuario, según el propio `D1-I.md`. Conviene tenerla antes de las pantallas D1-I-B.
- Pendiente: Correr la suite completa al integrar; no se corrieron las demás pruebas de liga que también usan ventas_para_ligar.
- Pendiente: Si otra rama ya trae una migración 0095 en cuentas-por-cobrar, renumerar la de este paso al unir.

### D1-I-B

- Hallazgo 1 (volver de «Elegir las ventas»), corregido en su causa: `volver()` en cliente/src/modulos/core/composables/usar-ventas-del-dia.ts quita las ventas de otros días, borra el motivo, restaura las marcas del grupo y descarta la carga en camino; si falla la carga al cambiar de día, `vaciar` deja la lista y el «Sí» sin nada. Las cuatro pruebas de «elegir, cambiar y volver» fallarían sin el arreglo. Revisado solo por lectura: no se corrieron pruebas.
- Hallazgo 2 (factura hecha al día siguiente), corregido en su causa: `BuscarVentasPorLigar.delDiaDeLaFactura` busca el último día anterior con ventas pequeñas marcadas dentro del plazo (31 días por omisión, 366 sin valor). Sirve al Libro y a «Venta con factura». La prueba de API cubre los dos caminos y el plazo, y fallaría sin el cambio (respondería 201). El límite de ley se vuelve a calcular para cada día y se usa el índice por `fecha_de_entrega`.
- docs/PLAN.md (bitácora del 2027-01-01) y la fila D1-I-B de docs/modulos/diseno-ventas-y-caja.md todavía dicen que la factura hecha al día siguiente puede no preguntar: ya está corregido, hay que actualizar los dos textos.
- buscar-ventas-por-ligar.ts: si el día de la factura solo hay ventas de otro establecimiento, `delEstablecimiento` las toma todas y la pregunta es por ese día, sin buscar el anterior del establecimiento de la factura. No queda callado y se puede cambiar el día, pero la propuesta no es la mejor.
- usar-ventas-del-dia.ts: al sumar otro día no se toma en cuenta su `deOtraCaja` ni sus avisos (`noEntran`, `sinMarcar`), porque `resumen` sigue siendo el del primer día. Se podría registrar con diferencia sin avisar que ese otro día tiene ventas en cajas que el usuario no ve.
- usar-ventas-del-dia.ts: al sumar otro día se marcan las ventas de todos los establecimientos, aunque se haya escogido uno. El servidor lo rechaza con un mensaje claro, pero hay que desmarcarlas a mano.
- PreguntaDelDia.vue: si falla la carga del día no hay botón para reintentar; hay que cambiar la fecha y volver a ponerla.
- AvisosDelDia.vue: cuando la pregunta propone sola un día anterior, solo se ve la fecha y «La factura del día debe hacerse ese mismo día». Convendría decir que el día de la factura no tiene ventas pequeñas sin factura y por eso se propone ese otro.
- La opción de un grupo de una sola venta dice «Las 1 ventas pequeñas del día en…» (PreguntaDelDia.vue), y el pie de la lista, «1 marcadas» (ElegirVentasDelDia.vue).
- Pendiente: No recorrí en el navegador ninguno de los dos cambios.
- Pendiente: Confirmar el plazo de la búsqueda hacia atrás (dias_para_ligar_sin_cliente, o 366 días sin valor). Con días que nunca se facturan, cada factura de pequeño contribuyente a consumidor final sin ventas ese día hará la pregunta hasta que salgan del plazo.
- Pendiente: Las bases de prueba con prefijo t_d1ib quedan para que las borre el coordinador.

---

## D1-I-C: respuestas recibidas (2027-01-01)

### Texto de: contador

# Dictamen de `contador-guatemala`: devolución anulada, D3, diferencia de la factura del día y D6 (2027-01-01)

Marcas: **[L]** ley, **[C]** leído en el código, **[O]** opinión mía. No corrí pruebas.

**Veredicto: correcto con ajustes.** Antes de la primera empresa con datos reales:

| Régimen | Obligatorio | No frena |
|---|---|---|
| Pequeño contribuyente | Puntos 1 y 3 | |
| General, si vende sin factura | Punto 2 | Punto 4 (Q0.01), aunque conviene hacerlo junto con el 2 |

---

## 1. Anular una devolución de una venta que ya está en la factura del día

**Regla:** se compara el neto que quedaría con el **monto ligado** de esa venta (`regularizacion_ventas.monto`).
- **Neto nuevo ≤ monto ligado:** se permite.
- **Neto nuevo > monto ligado:** se rechaza y se nombra la factura.

Hoy no se revisa [C, `anular-devolucion-de-venta.ts`]. Esta regla corrige mi criterio anterior, que iba por fechas: con fechas falla si todo ocurre el mismo día o si hay dos devoluciones.

| Venta de Q40.00 | Ligado | Neto si se anula | Resultado |
|---|---|---|---|
| Devolvió 20 **antes** de la factura | 20.00 | 40.00 | **Rechazar:** quedarían Q20.00 sin factura |
| Devolvió 20 **después** | 40.00 | 40.00 | **Permitir** |
| 20 antes y 10 después; anula la de 10 | 20.00 | 20.00 | Permitir |
| 20 antes y 10 después; anula la de 20 | 20.00 | 30.00 | Rechazar |

**Si se permite:** partida contraria con la fecha de la anulación (Debe Caja o Clientes 20.00 / Haber Ventas 20.00), más costo e inventario. El Libro no cambia.

**Texto del rechazo:** «Esta venta ya está en la factura del día A-123 por Q20.00, sin lo devuelto. Si anula la devolución, Q20.00 quedarían sin factura. Anule primero esa factura, si todavía está en plazo, y haga otra. Si ya no se puede, anote una venta nueva por lo que el cliente se llevó, con su factura.»

- La venta nueva deja el mismo efecto en ingreso, dinero e inventario, y queda a la vista como venta sin factura.
- Si el turno ya cerró con ese dinero como sobrante, lo resuelve el contador.
- El 5 % se debe igual sobre los ingresos brutos [L, IVA art. 47].
- En la liga normal no hace falta la regla: una venta con devolución no se liga y una ligada no se devuelve [C].

---

## 2. D3: IVA pendiente de documentar (2.1.30)

### Corte
- Una sola fecha, por omisión el **último día del mes** que se revisa.
- Cuenta lo que tenga **fecha de partida** hasta ese día. No sirve la fecha del documento: con el mes cerrado, la partida pasa al primer día abierto [C].
- Se puede sacar de nuevo a una fecha pasada.

### Columnas
Mes de entrega (subtotal), fecha, venta, caja, cliente, total, devuelto, IVA de la venta, rebajas, **IVA pendiente al corte**, estado, y factura con su fecha y su **mes del impuesto**.

### Qué hace con cada venta

| Venta | Al corte |
|---|---|
| Sin factura | Todo su IVA |
| «Con FEL externa» | Igual, con el estado «Falta registrar su factura» |
| Ligada hasta el corte | 0.00; no sale, salvo que se pida ver todas |
| Ligada, pero con la partida «Con error» | **Sigue saliendo** con su saldo |
| Facturada después del corte | Sale con su saldo y dice «Factura A-45 del 10-feb, mes del impuesto enero» |
| Factura anulada | Vuelve a salir desde la fecha de la reversa |
| Devuelta en parte | IVA menos el de las devoluciones hechas hasta el corte |
| Anulada hasta el corte | 0.00; no sale |
| Anulada o devuelta después | Sale completa en ese corte y baja en el mes de la anulación |
| Pendiente de certificar, ya ajustada a fin de mes | Sale: también usa 2.1.30 [C, `ventas-por-certificar.ts`] |
| Servicio al crédito, combo o tarjeta (D5) | Lista aparte, «Sin partida todavía». **No suma** al saldo |
| Otro régimen o no inscrita | No lleva IVA: no sale |

### Ejemplo, ventas de bienes de enero

| Venta | Qué pasó | Al 31-ene | Al 28-feb |
|---|---|---|---|
| V1, Q112.00 | Sin factura | 12.00 | 12.00 |
| V2, Q112.00 | Devolvió Q33.60 el 20-ene | 8.40 | 8.40 |
| V3, Q112.00 | Factura ligada el 20-ene | 0.00 | 0.00 |
| V4, Q56.00 | Anulada el 25-ene | 0.00 | 0.00 |
| V5, Q112.00 | Factura del 10-feb, mes del impuesto enero | 12.00 | 0.00 |
| **Total = saldo acreedor de 2.1.30** | | **32.40** | **20.40** |

### Dos cifras que no se deben confundir
1. **Saldo contable al corte:** Q32.40.
2. **Falta en el Libro del mes de la entrega:** Q20.40 (V1 y V2). V5 ya está en el Libro de enero; sumarla otra vez pagaría doble.

La segunda cifra se calcula con lo registrado **hoy** y solo descuenta devoluciones y anulaciones del mismo mes de la entrega. Las posteriores se muestran aparte y decide el contador. En bienes, el IVA se debe al entregar si la entrega fue antes de facturar; en servicios sin factura, al cobrar [L, IVA art. 4 num. 1].

### Cómo cuadra con el mayor
Al pie: «Según ventas Q32.40. Según el mayor Q32.40. Diferencia Q0.00». **Sin tolerancia.**

- El mayor se lee del enlace «IVA pendiente de documentar», no del código 2.1.30, e incluye cuentas enlazadas antes.
- Si hay diferencia, se listan debajo, con monto, los movimientos de la cuenta que no vienen de una venta: partidas manuales, IVA ya pagado desde la cuenta y apertura. También el número de hechos «Con error».
- Un saldo **deudor**, total o de una venta, se marca siempre.
- Con Contabilidad apagada sale sin la línea del mayor.
- Quien no ve todas las cajas ve sus ventas, pero no el cuadre: no le daría.

### Aviso al cerrar el mes
Nivel `aviso`, **sin pedir motivo**. Sale si el saldo no es cero o si hay diferencia.

> **Con saldo acreedor:** «IVA pendiente de documentar: 3 ventas entregadas hasta el 31 de enero siguen sin su factura registrada a esa fecha (Q32.40). No es un impuesto aplazado: revise en el reporte cuánto falta en el Libro y considérelo en la declaración del mes de la entrega. Puede cerrar el mes.»
>
> **Con saldo deudor:** «IVA pendiente de documentar tiene saldo al revés (Q12.00). Puede ser IVA ya pagado desde esta cuenta o una venta anterior al inicio. Revíselo con su contador. Puede cerrar el mes.»
>
> **Con diferencia:** «IVA pendiente de documentar no coincide con las ventas por Q12.00. El reporte muestra de dónde sale. Puede cerrar el mes.»

Los montos van en `soloAlRevisar`. El aviso común de los módulos solo arma «etiqueta: cantidad» [C], así que este debe ser un hallazgo propio de Contabilidad. Así también avisa con Ventas y cobros apagado.

---

## 3. Dónde ve el contador la diferencia de la factura del día

**En el mismo reporte, en otra sección [O].** No se mezclan las filas: 2.1.30 solo existe en el régimen general y la factura del día solo en pequeño contribuyente. Se muestra la sección del régimen que rija en el período; si cambió, las dos.

**Nombre sugerido:** «Ventas pendientes de factura». «Ventas sin factura» ya es otra pantalla [C].

**Sección «Facturas del día con diferencia»**, por mes de las ventas:

| Factura | Días | Factura | Ventas al ligar | Devuelto después | Ventas hoy | Diferencia hoy | Motivo |
|---|---|---|---|---|---|---|---|
| A-123 | 5-feb | 692.00 | 692.00 | 20.00 | 672.00 | **+20.00** | Devolución posterior |
| A-130 | 6-feb | 700.00 | 692.00 | 0.00 | 692.00 | **+8.00** | El escrito al registrar |
| A-131 | 7-feb | 680.00 | 692.00 | 0.00 | 692.00 | **−12.00** | El escrito al registrar |

- **La diferencia se calcula hoy** (factura menos neto vigente). La guardada al ligar no ve las devoluciones posteriores: en A-123 daría 0.00.
- Sale toda diferencia distinta de cero, desde Q0.01. Las facturas anuladas no salen.

**Conciliación del mes al pie**, suponiendo además Q50.00 vendidos sin factura:

| | |
|---|---|
| Facturado en el Libro | 2,072.00 |
| Menos facturado de más | −28.00 |
| Más facturado de menos | +12.00 |
| Más ventas sin ninguna factura | +50.00 |
| **Vendido en el mes** | **2,106.00** |

Las ventas sin factura se listan igual que en D3, sin columnas de IVA. El reporte **no calcula el 5 %**: se paga sobre los ingresos brutos, con o sin factura, y lo facturado de más sin nota también se declara mientras no se corrija. Aquí no hace falta aviso al cerrar.

---

## 4. D6: el centavo de las devoluciones parciales

El monto devuelto **ya cierra exacto** por renglón [C, `montoDeLaParte`]. Solo falla el IVA, porque cada devolución lo redondea aparte.

**Regla exacta, por venta, en centavos:**

> IVA que rebaja = **IVA vivo** de la venta − **IVA de lo gravado que queda**
>
> - **IVA vivo:** el de la venta menos el ya rebajado por sus devoluciones **vigentes**, tal como se asentó.
> - **IVA de lo que queda:** el mismo cálculo de la venta (`sinIvaPorLlave`) sobre los renglones netos después de esta devolución.
> - Si no queda nada gravado, rebaja todo el IVA vivo: **la última se lleva el resto**.
> - Nunca menor que cero ni mayor que el IVA vivo.
> - Ventas rebaja = monto devuelto − IVA que rebaja. Con varios conceptos, la misma resta por concepto.

| Venta de Q10.00 (IVA 1.07) | Hoy | Con la regla |
|---|---|---|
| Dos de Q5.00 | 0.54 + 0.54 = **1.08** | 0.53 + 0.54 = **1.07** |
| Q3.33, Q3.33 y Q3.34 | 0.36 + 0.36 + 0.36 = **1.08** | 0.36 + 0.35 + 0.36 = **1.07** |

- **Anular una devolución** devuelve exactamente el IVA que esa devolución asentó, no uno recalculado. La siguiente parte del IVA vivo.
- **Dato nuevo para `arquitecto-de-datos`:** guardar en cada devolución el IVA que rebajó y mandarlo en su evento. Contabilidad lo usa y no lo recalcula.
- Las devoluciones ya asentadas no se tocan: la última absorbe su centavo.
- Solo aplica al régimen general.

---

## 5. Pruebas mínimas

1. Las cuatro filas del punto 1, más una factura y una devolución del mismo día.
2. El ejemplo de D3 al 31-ene y al 28-feb, igual al mayor, sacado de nuevo en marzo.
3. Partida manual en 2.1.30, IVA ya pagado (saldo deudor) y factura ligada «Con error».
4. Cerrar enero con saldo: avisa y no pide motivo.
5. Devolver Q20.00 después de la factura del día: aparece +20.00. Anular esa devolución: desaparece.
6. Los dos casos de D6, y anular la primera devolución y volver a devolver: 2.1.30 queda en 0.00.

## 6. Preguntas para el `representante-del-usuario`

| # | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿Un reporte con dos secciones o dos reportes? | Uno, «Ventas pendientes de factura» |
| 2 | ¿Quién lo ve? | `reportes-de-ventas.ver-control`, que ya existe; el cuadre, solo quien ve todas las cajas |
| 3 | ¿D6 entra junto con D3? | Sí: es pequeño y evita explicar centavos en el cuadre |

## 7. Fuentes

- Ley del IVA, copia consolidada no oficial: [art. 4](https://abo.gt/ley-impuesto-valor-agregado/articulo/4) y [art. 47](https://abo.gt/ley-impuesto-valor-agregado/articulo/47), consultados hoy en resumen, no en texto literal. Falta cotejarlos con el texto oficial.
- El cuadre, el aviso, la regla del punto 1 y el redondeo de D6 son **práctica contable y opinión mía**; no cité ley que los fije.

Archivos de base, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`:
- `cuentas-por-cobrar/aplicacion/casos-uso/devoluciones-de-venta/anular-devolucion-de-venta.ts`
- `cuentas-por-cobrar/dominio/devolucion-de-venta.ts`
- `cuentas-por-cobrar/dominio/reportes-de-ventas/de-control.ts`
- `cuentas-por-cobrar/migraciones/0094_d1i_funciones.sql`
- `contabilidad/dominio/hechos/reglas/ventas-ingresos.ts`, `ventas-devoluciones.ts`, `ventas-ligadas.ts` y `ventas-por-certificar.ts`
- `contabilidad/aplicacion/casos-uso/cierre/hallazgos-del-mes.ts`
- `core/compartido/dominio/iva-de-la-factura.ts`

### Texto de: representante

# Respuesta del representante: D1-i, D3 y textos (2027-01-01)

**Nada se escala al dueño.** No hay gasto, no cambia una decisión suya y los especialistas coinciden. Solo leí documentos y código; no corrí pruebas.

## 1. Las seis decisiones de D1-i: confirmadas. Decidida

Corrigen mi alcance anterior («una caja, pagadas, solo si cuadra»), no una decisión del dueño. Principios: seguir al contador, no duplicar ingresos y servir al negocio que fía.

| # | Decisión | Respuesta y condición |
|---|---|---|
| 1 | Ventas fiadas | **Sí.** Cada cliente sigue debiendo su venta. El servicio fiado sin cobrar no entra |
| 2 | Todas las cajas del establecimiento | **Sí.** Quien no ve todas las cajas **no registra, ni con total exacto**. Solo se abre si `seguridad` lo aprueba |
| 3 | Registrar con diferencia | **Sí**, desde Q0.01, con motivo y auditoría. Bloquear llevaría a duplicar el día |
| 4 | Devolver una venta ya incluida | **Sí, solo en la factura del día**, con la regla del contador para anular la devolución |
| 5 | Varios días | **Sí**, del mismo mes y con motivo. De dos meses, no |
| 6 | Fecha de la partida | **Sí**: la mayor entre la emisión y la anulación de la factura anterior |

**Arreglos en D1-I-C:**
- **Obligatorio (control):** al sumar otro día, contar también sus ventas en cajas que la persona no ve. Si las hay, no se registra con diferencia, y eso lo rechaza el **servidor**, no solo la pantalla.
- **Obligatorio:** anular una devolución se compara con el monto incluido en la factura (punto 1 del contador).
- Al sumar otro día, mostrar sus avisos y marcar solo el establecimiento elegido.
- Si el día de la factura solo tiene ventas de otro establecimiento, buscar también hacia atrás en el de la factura.

**Texto al rechazar que se anule una devolución:**
«Esta venta ya está en la factura del día A-123 por Q20.00, sin lo devuelto. Si anula la devolución, Q20.00 quedarían sin factura. Si la factura todavía se puede anular, anúlela y haga otra. Si ya no se puede, anote una venta nueva por lo que el cliente se llevó, con su factura.»

## 2. Hasta dónde se busca hacia atrás. Decidida

Se cuenta **desde la fecha de la factura**, no desde el día en que se registra:

1. **El mismo día:** pregunta siempre que haya ventas pequeñas sin factura.
2. **Hasta 3 días antes:** si el mismo día no tiene, propone el último día que sí, aunque no cuadre. Cubre la noche y el fin de semana.
3. **De 4 a 31 días antes:** pregunta solo si un día suma **exactamente** el total de la factura. Propone el más reciente.
4. **Más atrás:** no pregunta sola.

Si la ventana ya está abierta, «Día de las ventas» se puede cambiar a cualquier día anterior, sin este límite.

Si en los 3 días hay ventas que no cuadran y más atrás hay un día exacto, **se propone el exacto**.

**Configuración:**
- Variable nueva por empresa: `cuentas-por-cobrar.facturas.dias_para_la_factura_del_dia`, predeterminado **3**, de 0 a 31. Con 0 no se aplica el paso 2.
- Descripción: «Días antes de la factura en que se buscan ventas pequeñas sin factura, aunque no sumen igual. Con 0, solo el mismo día. Si un día suma igual que la factura, se pregunta hasta 31 días atrás.»
- Los 31 días del paso 3 son un tope técnico fijo.
- `dias_para_ligar_sin_cliente` deja de usarse aquí. Queda para la venta suelta y no cambia. Se quita el respaldo de 366 días.

**Por qué:** quien nunca factura sus ventas pequeñas no verá la pregunta por días viejos en cada factura. Una suma exacta casi siempre es la misma venta, y callarla duplicaría el ingreso.

**Pruebas:**
- factura del lunes por ventas del sábado: pregunta;
- a 4 días sin cuadrar: no pregunta;
- a 20 días y exacta: pregunta;
- a 32 días: no pregunta.

## 3. D3: aprobado con recortes. Decidida

**Un solo reporte, «Ventas pendientes de factura»**, dentro de Reportes de ventas, sin entrada nueva en el menú.
Descripción: «Lo entregado que todavía no tiene factura, y las facturas del día que no suman igual que sus ventas.»

**Entra:**
- **Régimen general:** ventas sin factura al corte, lo que falta en el Libro y comparación con Contabilidad, sin tolerancia.
- **Pequeño contribuyente:** facturas del día con diferencia calculada hoy, ventas sin factura y resumen del mes. No calcula el 5 %.
- **Aviso al cerrar el mes**, sin pedir motivo y sin bloquear.
- **D6**, en el mismo paso y en un commit aparte. No toca devoluciones ya hechas. `arquitecto-de-datos` define antes dónde se guarda el IVA rebajado.
- Excel con la exportación que ya tienen los reportes de ventas.

**Se recorta:**
- «Ver todas», incluidas las que están en cero.
- Ajustes o partidas desde el reporte: solo muestra.
- En el celular, tarjetas con venta, fecha, estado y monto pendiente. Las demás columnas van en computadora y Excel.

**Quién lo ve:**
- `reportes-de-ventas.ver` y `reportes-de-ventas.ver-control`, los dos. Sin permisos nuevos.
- La comparación con Contabilidad y el resumen del mes, solo quien ve todas las cajas. A los demás: «Solo ve las ventas de sus cajas. Para compararlas con Contabilidad hay que ver todas.»
- El aviso de cierre lo ve quien revisa el cierre. El enlace al reporte sale solo si puede abrirlo.

### Palabras de pantalla

| Dónde | Texto |
|---|---|
| Fecha de corte | «Ver cómo estaba al» |
| Primera sección | «Ventas sin factura» |
| Segunda sección | «Facturas del día que no suman igual» |
| Columnas | «Entregada», «Venta», «Total», «Devuelto», «IVA sin factura», «Estado», «Factura», «Mes del impuesto» |
| Estados | «Sin factura» · «Falta registrar su factura» · «Facturada después: A-45 del 10 de febrero» · «Factura anulada» · «Falta certificar» · «Su factura tiene un error en Contabilidad» |
| Cifra 1 | «IVA de ventas sin factura al 31 de enero: Q32.40» |
| Cifra 2 | «De eso, falta en el Libro de ventas de enero: Q20.40» |
| Ayuda de la cifra 2 | «Con lo registrado hasta hoy. Las facturas hechas después ya están en el Libro: no las sume otra vez.» |
| Lista aparte | «Todavía no están en Contabilidad. No se suman arriba.» |
| Comparación | «Según las ventas Q32.40. Según Contabilidad Q32.40. Coinciden.» / «No coinciden: Q12.00 de diferencia.» |
| Debajo, si no coincide | «Movimientos que no vienen de una venta» y «N registros con error en Contabilidad» |
| Saldo deudor | «Este monto está al revés. Revíselo con su contador.» |
| Facturas del día | «Factura», «Días», «Monto de la factura», «Ventas al registrarla», «Devuelto después», «Ventas hoy», «Diferencia», «Motivo» |
| Diferencia | «Facturó Q20.00 de más» / «Facturó Q12.00 de menos» |
| Motivo por devolución | «Devolución después de la factura» |
| Resumen del mes | «Facturado» · «Menos lo facturado de más» · «Más lo facturado de menos» · «Más las ventas sin factura» · «Vendido en el mes» |
| Vacío | «No hay ventas pendientes de factura a esa fecha.» |

No se usan en pantalla: «2.1.30», «acreedor», «deudor», «ligar», «regularizar», «conciliación», «hecho», «asiento» ni «neto». El código y el nombre de la cuenta sí pueden salir en el Excel y en la lista de movimientos, para el contador.

### Aviso al cerrar
Sustituye los tres textos del contador. Lo que va entre corchetes es el monto: se manda en `soloAlRevisar` y por eso queda al final.

- **Hay ventas sin factura:** «3 ventas entregadas hasta el 31 de enero no tenían su factura registrada a esa fecha. Su IVA no se aplaza: revise en “Ventas pendientes de factura” cuánto falta en el Libro. Puede cerrar el mes.[ IVA de esas ventas: Q32.40.]»
- **Saldo al revés:** «El IVA de las ventas sin factura está al revés. Puede ser IVA que ya se pagó o una venta anterior al inicio. Revíselo con su contador. Puede cerrar el mes.[ Monto: Q12.00.]»
- **No coincide:** «El IVA de las ventas sin factura no coincide con Contabilidad. El reporte “Ventas pendientes de factura” muestra de dónde sale. Puede cerrar el mes.[ Diferencia: Q12.00.]»

Con Ventas y cobros apagado no se nombra el reporte. En su lugar: «Revise los movimientos de la cuenta con su contador.» El singular va bien escrito: «1 venta entregada… no tenía…».

### Cuándo es obligatorio
- **D1-I-C (anular una devolución) y la sección del pequeño contribuyente:** antes de la primera empresa de ese régimen con datos reales.
- **D3 general:** antes de la primera empresa de régimen general que venda sin factura y use Contabilidad. No frena la finca si empieza sin Contabilidad, como ya se decidió en VCJ-9.
- **Siguen pendientes antes de la primera tienda:** comparar los arts. 4, 47 y 49 (ley) y 55 (reglamento) con el texto oficial, y confirmar las reglas de la SAT para consumidor final.

## 4. Textos de «Puntos bajos» y pendientes. Decidida

| Dónde | Texto nuevo |
|---|---|
| `PreguntaDelDia.vue`, opción | 1: «La venta pequeña del día en Caja 1 · Q20.00». Varias: «Las 38 ventas pequeñas del día en Caja 1 · Q612.00» |
| `ventas-del-dia.ts`, una sola venta | «Hay 1 venta pequeña del … sin factura, en Caja 1. Suma Q20.00, igual que esta factura.» Si no cuadra: «La venta suma Q20.00 y la factura es de Q25.00. Faltan Q5.00.» |
| `ElegirVentasDelDia.vue`, pie | «1 marcada» / «38 marcadas» |
| `core/…/AvisosDelDia.vue`, día propuesto solo | «El día de la factura (4 de enero) no hay ventas pequeñas sin factura. Estas son del 2 de enero. Si no son, cambie el día.» |
| Mismo archivo, debajo | «La factura del día debe hacerse ese mismo día. Consulte a su contador.» Sin cambio |
| Falla la carga del día | «No se pudieron cargar las ventas.» y botón «Intentar de nuevo» |
| «Venta con factura», confirmación, si hay ventas que puedan ser las de la factura | Agregar al final: «Si es una venta que ya estaba anotada, se lo preguntamos antes de guardar y no se repiten la salida de bodega ni el cobro.» |
| `reglas-de-baja-de-documento.ts`, línea 143 | «Esta factura está unida a ventas ya anotadas. Si anula el registro, esas ventas quedan otra vez sin factura. Si se equivocó de ventas, elija «Error al registrarlo» y vuelva a registrarla.» |
| Catálogo, «Ventas de control» | Descripción: «Las ventas hechas sin factura: motivo, días que llevan y si ya la tienen.» El título no cambia |
| Guía, bandeja de la SAT | «Si muchas facturas del archivo preguntan por ventas ya anotadas, puede pedirle que espere un minuto. Lo elegido no se pierde.» |

**Solo documentos:**
- Corregir en `docs/PLAN.md` y en la fila D1-I-B de `diseno-ventas-y-caja.md` lo de la factura del día siguiente.
- Nombrar la migración `0095`, también en lo que revisa `seguridad`.
- Corregir en `VCJ-9.md` la frase «30 más una tanda».

## Texto para pegar en el diseño

> **Respuesta del representante del usuario (2027-01-01), sujeta a revisión del dueño.**
>
> 1. **D1-i:** se confirman las seis decisiones del contador: fiadas, todas las cajas del establecimiento, diferencia con motivo, devolver una venta incluida, varios días del mismo mes y fecha de la partida. Quien no ve todas las cajas no registra, ni con total exacto, mientras `seguridad` no lo apruebe. Al sumar otro día cuentan también sus cajas no visibles, y lo valida el servidor.
> 2. **Anular una devolución** de una venta en la factura del día: se permite si lo que queda no pasa del monto incluido; si pasa, se rechaza y se nombra la factura.
> 3. **Búsqueda hacia atrás**, desde la fecha de la factura: el mismo día siempre; hasta 3 días antes aunque no cuadre (`cuentas-por-cobrar.facturas.dias_para_la_factura_del_dia`, por empresa, 0 a 31); hasta 31 días solo si suma exacto, y el día exacto tiene prioridad. Más atrás, solo cambiando el día a mano. Ya no usa `dias_para_ligar_sin_cliente`.
> 4. **D3:** un reporte, «Ventas pendientes de factura», con una sección por régimen, comparación con Contabilidad sin tolerancia y aviso al cerrar que no bloquea ni pide motivo. Permisos `reportes-de-ventas.ver` y `ver-control`; la comparación y el resumen del mes, solo quien ve todas las cajas. Fuera: «ver todas» y hacer partidas desde el reporte.
> 5. **D6** entra con D3, en un commit aparte y sin tocar devoluciones ya hechas.
> 6. **Textos** de pantalla fijados en esta respuesta, sin tecnicismos.
> 7. **Obligatorio:** el punto 2 y la sección de pequeño contribuyente, antes de la primera empresa de ese régimen; D3 general, antes de la primera de régimen general que venda sin factura y use Contabilidad. No frena la finca si empieza sin Contabilidad.
> 8. Nada se escala al dueño.

### Texto de: seguridad

```json
{
    "veredicto": "corregir_antes",
    "abiertos": [
      {
        "gravedad": "media",
        "archivo": "/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/libro-de-ventas/http/dte-emitidos.rutas.ts",
        "descripcion": "El límite de intentos de la bandeja se salta con solicitudes a la vez, y en la factura del día los fallos no dejan factura guardada (CWE-799: https://cwe.mitre.org/data/definitions/799.html).\n\nCAUSA: `limite.exigirCupo` mira el contador al entrar y `limite.sumar` corre cuando ya terminó la tanda. Con 20 solicitudes de 100 filas a la vez, todas pasan con el contador en cero: 2,000 intentos por minuto y no 30. Cada minuto se puede repetir. El único freno es `limitarRegistrosDeDte`.\n\nPOR QUÉ SUBE DE BAJO A MEDIO: la revisión anterior lo dejó en bajo porque «lo que no acierta queda registrado». Con el total del día no es así. Si hay ventas pequeñas marcadas sin factura, `hayQuePreguntar` da verdadero con cualquier total. Toda fila FPEQ a consumidor final responde la pregunta, no guarda factura y sigue pendiente. `resumenDelDia` devuelve `totalCentavos` nulo si falla y el monto si acierta: es un sí o no sin costo.\n\nESCENARIO: empresa pequeño contribuyente. Un usuario con `documentos.importar` y `documentos.crear`, que no ve la caja 2, sube un archivo fabricado con miles de FPEQ a CF de la misma fecha y totales distintos, y manda 20 tandas de 100 a la vez. La respuesta ya le dice cuántas ventas hay en otras cajas (`deOtraCaja`), cada una menor de Q50, y él conoce la suma de las suyas. Con 40 ventas ajenas el total está entre Q0 y Q2,000: si los precios van de Q0.25 en Q0.25 son unos 8,000 valores, cerca de 4 minutos. Obtiene lo vendido en la otra caja, que es justo lo que el representante decidió callar. Solo quedan el archivo importado y, si insiste después, una entrada `limite_superado`. No cruza de empresa ni de cuenta. Lo deduje leyendo el código; no lo ejecuté.\n\nARREGLO: (1) Apartar el cupo por fila y antes de procesarla, no al final. En `RegistrarDteEmitidos`, antes de `registrarUna`, llamar a un puerto que revise y sume el intento en el mismo paso, sin `await` entre las dos cosas; si la fila se guardó, se devuelve ese intento. Sin cupo, la fila no se procesa y responde `demasiados_registros_de_facturas`, y queda pendiente. Así una tanda normal que sí guarda no gasta cupo, y las solicitudes a la vez comparten los 30. (2) No devolver el intento de ninguna fila que no se guardó después de haber buscado ventas, aunque falle por otra causa. (3) Prueba de API: varias solicitudes a la vez con filas que preguntan; en total no más de 30 deben responder `factura_de_venta_anotada`. (4) Corregir en restos/VCJ-9.md la frase «30 intentos más una tanda» y en restos/D1-I.md «lo que no acierta queda registrado»."
      }
    ],
    "bajos": [
      "Alcance: revisión solo por lectura del diff 57f3c1cf4..HEAD, sin correr pruebas ni consultar la base. No encontré acceso a datos de otra empresa o cuenta, inyección ni escalada de permisos.",
      "Funciones de 0094 y 0095: APROBADAS. Filtran por `app.empresa_id`, fijan `search_path` terminado en `pg_temp`, las nuevas hacen `revoke` a PUBLIC y `grant` a `arrancar_app`, y están declaradas en ejecucion-de-funciones.ts. `ventas_para_ligar` y `soltar_regularizacion` se reemplazan con la misma firma y por eso conservan sus permisos. Coincide con la guía de PostgreSQL 16: https://www.postgresql.org/docs/16/sql-createfunction.html. La condición `visible` de `ventas_del_dia_sin_factura` es la misma que la política de `ventas`.",
      "Disparador `exigir_venta_de_su_caja`: APROBADO. Corre con los permisos de quien escribe, así que si no ve la regularización, rechaza. Ya no lo cuida la llave si cambia `regularizaciones.caja_id`, pero `arrancar_app` no puede actualizar esa columna (restricciones-de-ventas-y-cobros.ts). Falta su prueba, ya anotada en D1-I.md.",
      "`guardar_factura_del_dia` no revisa por su cuenta que quien la llama vea las cajas, ni el límite de ley, ni castigos o servicios sin cobrar: eso lo cuida `PrepararLiga`, con las ventas ya bloqueadas. Hoy no hay otro camino que la llame. Como segunda defensa, conviene que la función rechace ventas que el usuario no ve.",
      "Ligar por total exacto sin ver la caja, respuesta de seguridad: (a) UNA venta suelta que coincide con la factura: se acepta como está, porque evita duplicar el ingreso y solo muestra número, fecha y total. (b) La FACTURA DEL DÍA: se mantiene el rechazo actual aunque el total sea exacto; que la registre quien ve todas las cajas. Las dos respuestas suponen corregido el límite de la bandeja.",
      "Ruta «Registrar su factura»: APROBADA. Exige `regularizaciones.crear` y además `ventas.ver`; la venta se lee con RLS, así que una ajena responde 404; el total, el cliente y el establecimiento salen de la venta y no de la solicitud; y pasa por las reglas del Libro (repetido, mes declarado, fecha futura). No sumar al límite de 30 es correcto, porque el total no lo escribe el usuario.",
      "`regularizaciones.crear` ahora permite escribir una factura en el Libro sin tener `libro-de-ventas.documentos.crear`. Es la decisión del diseño, pero la descripción del permiso debería decir que la anota en el Libro de ventas, para que quien arma los roles lo sepa.",
      "GET /cuentas-por-cobrar/ventas/:ventaId/tipos-de-factura no usa `ventaId`: responde igual con una venta que no existe o que no se ve. No filtra datos de la venta, solo los tipos del régimen. Conviene comprobar la venta o quitarla de la ruta.",
      "Bandeja: las filas que fallan después de buscar ventas, por una causa distinta de la pregunta, no suman al contador. Por lectura, una fila con destino a la cartera y la cartera apagada (`CarteraApagada` en recibir-documento.ts) podría fallar sin guardar y sin contar; no lo comprobé. Lo cubre el punto 2 del arreglo de arriba.",
      "`ventas_por_ligar` (de VCJ-9) busca por el total original o por el neto y siempre devuelve el neto: si alguien acierta el total original de una venta de otra caja, ve que tuvo una devolución y de cuánto, aunque el motivo salga como `otra_caja`. En las ventas que no se ven convendría devolver el total buscado.",
      "De otra caja también se ven los conteos `deOtraCaja`, y dentro de los totales `cuantas`, `sinMarcar` y `noEntran`. Son cantidades sin monto, de acuerdo con lo decidido; `deOtraCaja` y el límite de Q50 acotan el total y facilitan el tanteo descrito arriba.",
      "La política `ver_con_la_venta` deja leer el encabezado completo de la factura del día (total, diferencia y motivo, que suman varias cajas) a quien ve una sola de sus ventas. Las lecturas que revisé (`facturaLigadaDe`, `ventasDeLaFactura`, el reporte de ventas) no muestran esos montos. Si se agrega una ficha o un reporte de regularizaciones, hay que callarlos.",
      "Carga: si el día de la factura no tiene ventas pequeñas, `diasPorFacturar` llama a la función una vez por cada día del plazo (hasta 366 sin valor). Una tanda de 100 filas serían unas 36,600 llamadas, y hay 20 tandas por minuto. No lo medí. Conviene una sola consulta por rango de fechas, o guardar el resultado por día dentro de la tanda.",
      "El contador vive en la memoria del proceso: se pierde al reiniciar y no se comparte si un día hay más de un proceso de la app. Con la instalación actual de un solo proceso es aceptable."
    ]
  }
```

## Decisiones al programar D1-I-C

- **Cupo de la bandeja:** se aparta fila por fila justo antes de registrar, sin `await` entre mirar y sumar, y se devuelve
  solo si la fila se guardó. Sin cupo la fila no se procesa y queda pendiente. No cuentan las filas que las validaciones
  de la bandeja rechazan antes de intentar registrar (no buscan ventas).
- **Búsqueda hacia atrás:** una sola consulta para los 31 días. El día exacto puede ser el total del día o el de un
  establecimiento. Variable `cuentas-por-cobrar.facturas.dias_para_la_factura_del_dia`.
- **Cajas que no se ven:** con diferencia lo rechaza el servidor mirando del primer día ligado a la fecha de la factura
  (si facturó de más) o al último día ligado (si facturó de menos), del mismo establecimiento.
- **Anular una devolución:** se compara el neto que quedaría con `regularizacion_ventas.monto`, antes de pedir la
  autorización de la segunda persona.
- **D6:** el IVA rebajado se guarda por línea en `lineas_de_devolucion.iva_rebajado` (migración `0096` de Ventas y cobros),
  solo en ventas sin factura de empresa inscrita del régimen general; viaja en el evento y Contabilidad lo usa sin
  recalcular. Las devoluciones anteriores quedan sin el dato y para el reparto se calculan con la misma fórmula de antes.
  El representante pedía que `arquitecto-de-datos` definiera antes el dónde: lo decidió quien programó.
- **Guía de la bandeja:** no hay guía impresa; la frase quedó en la ventana «Falta contestar».

## Pendientes de D1-I-C

- Revisión. `seguridad`: el cupo por fila, la regla de las cajas no visibles y que la suma exacta ahora se busque 31 días
  atrás (amplía el tanteo de un total, dentro de los 30 intentos por minuto).
- Puntos bajos de `seguridad` sin tocar: `tipos-de-factura` no usa `ventaId`; `guardar_factura_del_dia` no comprueba por
  su cuenta que se vean las ventas; `ventas_por_ligar` devuelve el neto de ventas de cajas no visibles; la política
  `ver_con_la_venta` deja leer el encabezado de la factura del día; el contador de intentos vive en memoria.
- D3 (reporte «Ventas pendientes de factura» y aviso al cerrar): no entró en este paso. D6 sí.
- Antes de la primera tienda: cotejar los arts. 4, 47 y 49 de la ley y 55 del reglamento con el texto oficial.
- No se recorrió en el navegador.

## Decisiones al programar D3-A

Nada escala.

1. **El reporte** es `cuentas-por-cobrar/reportes/ventas-pendientes-de-factura` (con `/exportar`). Permisos
   `reportes-de-ventas.ver` y `ver-control`; el Excel, además, `exportar`. Una sola fecha (`hasta`, hoy si no se manda).
2. **Manda la fecha de la partida.** Contabilidad responde `contabilidad.ventas_sin_factura` con los movimientos de las
   cuentas del IVA pendiente (la enlazada y las que lo tuvieron) y lo que quedó con error. Sin partida, o con
   Contabilidad apagada, cuenta la fecha del documento.
3. **«Todavía no están en Contabilidad»** sale de los hechos «sin regla» de Contabilidad (combo, tarjeta, servicio al
   crédito): Ventas no repite esas reglas. Con Contabilidad apagada no hay lista aparte y todo suma.
4. **Quien no ve todas las cajas** no recibe la comparación, ni las facturas del día, ni el resumen: la factura del día
   suma varias cajas.
5. **Con el Libro de ventas apagado** no salen «falta en el Libro», las facturas del día ni el resumen.
6. **Aviso al cerrar:** códigos `ventas_sin_factura_al_cierre`, `iva_sin_factura_al_reves` e
   `iva_sin_factura_no_coincide`. Solo si hay cuenta de «IVA pendiente de documentar». Con Ventas y cobros apagado, o si
   quien cierra no ve todas las cajas, no cuenta ventas: avisa «Hay IVA de ventas sin factura al …» (texto propio, que el
   representante puede cambiar).
7. **«Facturado» del resumen:** los documentos del mes que no juntan ventas anotadas, más lo que las facturas ligadas
   cubren de las ventas del mes (la del día puede emitirse el mes siguiente). Las notas de crédito y de abono restan.
8. **D6** ya venía hecho en D1-I-C; D3 no lo tocó.

## Pendientes de D3-A

- **Pantalla (D3-B):** el catálogo de reportes del cliente es fijo, así que el reporte todavía no aparece en el menú.
  Falta su entrada (descripción del representante), «Ver cómo estaba al» con el último día del mes por omisión, las
  tarjetas del celular y el enlace desde el aviso de cierre.
- El reporte y el aviso leen todas las ventas sin factura desde el inicio; con muchos años convendrá acotar la consulta.
- `seguridad`: que `ver-control` con todas las cajas muestra las glosas de los movimientos manuales de esa cuenta.
- Siguen sin cotejar los arts. 4 y 47 con el texto oficial.

## Decisiones al programar D3-B

Nada escala.

1. **La fecha** empieza en el último día del mes en curso; el enlace del cierre manda la del mes revisado (`?hasta=`).
2. **En el celular** las listas de ventas muestran venta, fecha, estado y monto; las facturas del día, el resumen por mes
   y el resumen del mes van completos.
3. **Enlace del cierre:** solo en los avisos que nombran el reporte (sin factura y no coincide), con los dos permisos y
   Ventas y cobros encendido. El cierre del ejercicio no lo muestra.
4. **Factura del día:** la única venta de un establecimiento ya no se ofrece además como «Solo la venta…». Salía dos
   veces la misma venta, con dos botones «Elegir las ventas» y «Elegir otras ventas».
5. **Sin permisos, migraciones ni cambios del servidor.**

Recorrido a 390 px en oscuro (puertos 3196 y 5196): la ventana de la factura del día con dos establecimientos y una caja
que la persona no ve (pregunta, elegir, con y sin diferencia, y registrar), el reporte del pequeño contribuyente y del
régimen general, con cajas que no se ven y vacío, el aviso del cierre con su enlace (con la fecha del navegador
adelantada a febrero) y el reporte en claro y a 1,280 px. Ninguna pantalla se desborda.

## Pendientes de D3-B

- Revisión.
- A quien no ve todas las cajas, un pequeño contribuyente no recibe la frase «Solo ve las ventas de sus cajas…»: el
  servidor la manda solo con la sección del régimen general. Ve la marca PARCIAL.
- Quien tiene `libro-de-ventas.documentos.crear` sin ver conceptos de ingreso ni clientes no puede llenar el formulario
  del Libro: conviene que soporte lo tenga presente al armar roles (anterior a este paso).
- El recorrido del cierre no usó el reloj del servidor: la revisión del mes se pidió sobre un mes sin terminar.

## Cierre D1-I-C y D3: puntos bajos de las revisiones finales (2027-01-01)

### D1-I-C (revisión final)

- Alcance: revisé leyendo el diff union-c...HEAD (servidor y documentos) y el código que lo rodea; no corrí pruebas. Del cliente vi solo una parte del diff y no lo recorrí en el navegador. Que las pruebas fallen sin el arreglo lo deduje de la lectura.
- CERRADO, límite de la bandeja (CWE-799: https://cwe.mitre.org/data/definitions/799.html). `apartar` (core/compartido/composicion/limite-de-registros-de-facturas.ts) mira el contador y suma el intento sin `await` entre las dos cosas cuando hay cupo. `ConfirmadorDeFila.confirmar` lo llama antes de `registrar.ejecutar`, que es donde se buscan las ventas anotadas, y solo lo devuelve si la fila se guardó. Cualquier fallo posterior, por la causa que sea, deja el intento contado. Las filas rechazadas antes de apartar no buscan ventas. El cuerpo de la solicitud no puede quitar el límite, porque el esquema Zod descarta los campos que no conoce.
- CERRADO, pruebas del límite. libro-de-ventas-liga-cupo.api.prueba.ts manda 5 tandas de 10 a la vez y exige 30 preguntas y 20 rechazos; con el código anterior habrían sido 50 preguntas. También hay una prueba unitaria de `apartar` en paralelo. Se corrigieron las frases de VCJ-9.md y D1-I.md.
- CERRADO, anulación de la devolución de un combo. `netoDeLaVenta` (cuentas-por-cobrar/dominio/factura-del-dia.ts) suma solo las líneas con `lineaDeComboId === null`, que son las que llevan el total y lo devuelto. Hay prueba unitaria y dos de API. Sin el arreglo, la devuelta después de la factura sería rechazada en vez de responder 200, y la devuelta antes diría Q60.00 en lugar de Q20.00.
- Búsqueda 31 días atrás: cada intento compara ahora el total con 31 días y con cada establecimiento, así que rinde más a quien quiera adivinar lo vendido en otra caja. Sigue dentro de los 30 intentos por minuto por usuario, pero con paciencia (horas) se puede hacer. Conviene sumar más adelante un tope por hora o por día para los intentos sin guardar.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ligas/preparar-liga.ts: `deOtraCaja` revisa como máximo 62 días desde la primera venta. Si la factura se hace después de ese plazo, las ventas ocultas más recientes no cuentan y se puede registrar de más con motivo. El caso es raro y queda auditado.
- Mismo archivo: `deOtraCaja` compara el establecimiento por igualdad exacta. Si las ventas ligadas son de cajas sin establecimiento, no cuentan las ocultas de un establecimiento, ni al revés; la pregunta del día sí las junta. Conviene usar el mismo criterio que `ventasDeLaFacturaDe`.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/devoluciones-de-venta/anular-devolucion-de-venta.ts: para sumar el neto se llama a `lineasVendidas`, que también lee el kardex. Si quien anula no ve la bodega de alguna línea, puede recibir «No se sabe cuál salida del kardex…», que no explica el problema. Bastaría leer el total de la venta y sus devoluciones vigentes.
- IVA rebajado (D6) en ventas con combo: el cálculo incluye la línea del combo y también sus componentes. Hoy no afecta la contabilidad, porque Contabilidad todavía no registra ventas ni devoluciones con combo. Antes de activar esa regla (D5) hay que definir qué líneas cuentan y agregar la prueba.
- Siguen pendientes los puntos bajos ya anotados en D1-I.md: `tipos-de-factura` no usa `ventaId`, `guardar_factura_del_dia` no comprueba por su cuenta que se vean las ventas, `ventas_por_ligar` devuelve el neto de ventas de cajas no visibles, `ver_con_la_venta` deja leer el encabezado completo, y el contador de intentos vive en la memoria del proceso.
- Hallazgo del combo: RESUELTO en su causa. `netoDeLaVenta` (servidor/src/modulos/cuentas-por-cobrar/dominio/factura-del-dia.ts) suma solo las líneas con `lineaDeComboId === null`, y `anular-devolucion-de-venta.ts` la usa. Da lo mismo que `regularizacion_ventas.monto` (total menos devoluciones vigentes). Las pruebas fallarían sin el arreglo. En la de API, la devuelta después daría 80 contra 40 y rechazaría en vez de responder 200; la devuelta antes diría que faltan Q60.00 y no Q20.00. La unitaria daría 4000 y no 2000. Todo lo revisé leyendo el código; no corrí pruebas.
- Anular la devolución, sin objeciones: la venta se bloquea antes de leer lo ligado y lo devuelto, con el mismo candado que toma `ventas_para_ligar`. El rechazo ocurre antes de pedir la segunda persona y de mover dinero o kardex. La auditoría, el evento y los permisos no cambian.
- El centavo de las devoluciones (D6), sin objeciones: la columna nueva admite nulo y no reescribe filas. Los eventos viejos sin `ivaCentavos` se siguen calculando como antes, y anular reversa la partida original sin recalcular. Lo devuelto antes de anotar el IVA se toma como se asentó. Las ventas con combo siguen sin partida automática, así que su IVA guardado no llega a Contabilidad.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ligas/preparar-liga.ts, `deOtraCaja`: compara `localidadId` exacto. Una venta en una caja que no se ve y sin establecimiento no cuenta si las ligadas sí tienen establecimiento, aunque `resumenDelDia` y `ventasDeLaFacturaDe` sí la cuentan. En ese caso el servidor dejaría registrar con diferencia y solo lo frenaría la pantalla. Conviene aceptar también `localidadId === null`.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ligas/preparar-liga.ts: `DIAS_QUE_SE_REVISAN = 62` corta la revisión de cajas que no se ven. Si la factura es de más de 62 días después de la primera venta, los últimos días no se miran y no se avisa.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/puertos/puertos-de-ventas.ts: el comentario de `montoEnFacturaDelDia` todavía dice «Si la cubre la factura del día…»; ahora devuelve el monto en centavos o nulo.
- servidor/src/modulos/libro-de-ventas/aplicacion/casos-uso/bandeja/confirmador-de-fila.ts: el cupo se gasta también cuando la fila falla al registrar por otra causa (mes cerrado, documento repetido). Una tanda con 30 errores de esos bloquea un minuto al usuario, también en el formulario. Es aceptable, pero el texto de «Falta contestar» solo habla de las preguntas.
- servidor/src/modulos/cuentas-por-cobrar/dominio/iva-de-la-devolucion.prueba.ts: la prueba de dos conceptos comprueba la suma total (214), pero no que cada concepto cierre en cero, como dice su nombre. Tampoco hay prueba de una devolución con combo en el régimen general.
- Queda anotado en D1-I.md que no se recorrió en el navegador y que falta que `seguridad` revise el cupo por fila, la regla de las cajas que no se ven y la suma exacta a 31 días.
- Pendiente: Revisión. seguridad: el cupo por fila, la regla de las cajas no visibles y que la suma exacta ahora se busque 31 días atrás (amplía el tanteo de un total, dentro de los 30 intentos por minuto).
- Pendiente: Puntos bajos de seguridad sin tocar: tipos-de-factura no usa ventaId; guardar_factura_del_dia no comprueba por su cuenta que se vean las ventas; ventas_por_ligar devuelve el neto de ventas de cajas no visibles; la política ver_con_la_venta deja leer el encabezado de la factura del día; el contador de intentos vive en memoria.
- Pendiente: arquitecto-de-datos: confirmar la columna iva_rebajado y la migración 0096.
- Pendiente: D3 (reporte «Ventas pendientes de factura» y aviso al cerrar) no entra en este paso.
- Pendiente: Antes de la primera tienda: cotejar los arts. 4, 47 y 49 de la ley del IVA y el 55 del reglamento con el texto oficial, y confirmar las reglas de la SAT para consumidor final.
- Pendiente: No se recorrió en el navegador.
- Pendiente: El coordinador: correr la suite completa al integrar y borrar las bases con prefijo t_d1ic; si otra rama trae una migración 0096 en cuentas-por-cobrar, renumerar la de este paso.

### D3-A (revisión final)

- Hallazgo 1, resuelto en su causa (leído, sin correr pruebas). `enElLibro` devuelve cero si la venta está certificada, `estadoAlCorte` dice «Facturada después» y la consulta trae número, fecha y mes del impuesto desde el documento del Libro. Rehecho a mano, venta formal de Q112.00 entregada el 20-ene, ajustada el 31-ene y certificada el 5-feb. Al 31-ene: ventas 12.00, mayor 12.00 (Haber 12.00), falta en el Libro 0.00. Al 28-feb: ventas 0.00, mayor 12.00 - 12.00 = 0.00, no sale. La prueba de dominio y la de API fallarían sin el arreglo: darían 12.00 y 120.00 en «falta».
- Hallazgo 2, resuelto en su causa (leído, sin correr pruebas). `documentosDelMes` cuenta por período con el corte en fin de mes y, a medio mes, por la fecha de entrega o, sin ella, la de emisión. Rehecho a mano, venta de Q100.00 entregada el 31-ene y certificada el 1-feb: al 31-ene, facturado 100.00, sin factura 0.00, vendido 100.00. No se duplica con las ligadas, que se excluyen con `liga_ventas`. La prueba de API fallaría sin el arreglo: daría 0.00 en vez de 1120.00 a fin de mes.
- Ejemplo del dictamen rehecho. Al 31-ene: V1 12.00 + V2 8.40 + V5 12.00 = 32.40; mayor 12.00+12.00-3.60+12.00-12.00+6.00-6.00+12.00 = 32.40; falta en el Libro 20.40. Al 28-feb: 32.40 - 12.00 = 20.40 en ventas y en el mayor; falta 20.40. Pequeño contribuyente: 2,072.00 - 28.00 + 12.00 + 50.00 = 2,106.00. Todo coincide.
- Las pruebas de la venta certificada tarde corren con Contabilidad apagada: el cuadre contra el mayor (ajuste y su reversa al certificar) lo comprobé solo a mano. Conviene añadir los dos movimientos a la prueba de `armar.prueba.ts`.
- Si la reversa por certificación queda «Con error» en Contabilidad, la venta formal deja de salir desde la fecha de su factura aunque el mayor conserve su saldo. El reporte lo avisa como diferencia y cuenta el registro con error, pero no nombra la venta, a diferencia de la factura ligada con error, que sí sigue saliendo.
- Si la factura certificada se sustituye después por otra, `certificacion_id` apunta a la nueva. Con Contabilidad apagada, un corte entre las dos fechas muestra la venta ajustada como pendiente con la fecha de la sustituta. Con Contabilidad encendida manda la fecha de la partida y sale bien.
- Pequeño contribuyente: una venta con certificador, sin ajuste y certificada después del corte no aparece en la lista «Ventas sin factura» a esa fecha, mientras que la ligada después sí aparece. El resumen «Vendido en el mes» ya es correcto, así que no cambia la cifra del 5 %.
- Los dos hallazgos quedaron corregidos en su causa (revisado leyendo el código; no corrí pruebas). 1) `enElLibro` devuelve cero si `venta.certificada` no es nula, y `estadoAlCorte` dice «Facturada después» con número, fecha y mes del impuesto, que la consulta toma del documento del Libro. 2) `documentosDelMes` cuenta por período en fin de mes y por la fecha de entrega a medio mes. Las pruebas nuevas (`armar.prueba.ts` y `cuentas-por-cobrar-pendientes-de-factura-certificada.api.prueba.ts`) fallarían sin el arreglo: «falta» daría 12.00 y 120.00 en vez de 0.00, y «Facturado», 0.00 en vez de 1120.00.
- pendientes-de-factura.consulta.ts (`ventasSinFacturaHasta`): la venta formal de pequeño contribuyente certificada después del corte y sin ajuste no aparece en «Ventas sin factura» ni en «Vendido sin factura al …» de una fecha anterior, aunque a esa fecha seguía sin certificar. «Vendido en el mes» ya sale bien. Convendría traer también las certificadas después de `hasta` cuando son de pequeño contribuyente.
- al-corte.ts (`estadoAlCorte`, `vigenciaDeLaVenta`) y general.ts (`enElLibro`): `certificada` se mira sin distinguir la clase. Una venta de control `fel_externa` siempre lleva `certificacion_id` (restricción `ventas_control_con_dte_externo`), así que saldría «Facturada después» y con falta 0.00 en vez de «Falta registrar su factura». Hoy no se puede crear (`MOTIVOS_ADMITIDOS` no la incluye). Hay que limitarlo a `clase = 'formal'` antes de habilitar ese motivo.
- facturas-del-dia.consulta.ts: a medio mes, una nota de crédito o una factura sin venta con certificador se filtra por su fecha de emisión. El resumen parcial puede variar unos días; a fin de mes es exacto.
- El reporte y el aviso de cierre leen todas las ventas sin factura desde el inicio, también las ya ligadas, con subconsultas por venta. Tienen índice por `venta_id`, así que sirve con miles de ventas. Con muchos años habrá que acotarlo; ya está anotado en `restos/D1-I.md`.
- general.ts: el comentario de `enElLibro` tiene una línea más larga que el resto del archivo. Es solo estilo.
- Pendiente: Pantalla (D3-B): entrada en cliente/src/modulos/cuentas-por-cobrar/composables/reportes-de-ventas/catalogo-de-reportes.ts, «Ver cómo estaba al» con el último día del mes por omisión (hoy el servidor usa la fecha de hoy), tarjetas en celular y enlace desde el aviso de cierre
- Pendiente: Revisión del paso y de seguridad: con ver-control y todas las cajas se ven las glosas de los movimientos manuales de la cuenta del IVA pendiente
- Pendiente: El reporte y el aviso leen todas las ventas sin factura desde el inicio; con muchos años convendrá acotar la consulta
- Pendiente: El representante puede ajustar el texto del aviso cuando no se pueden contar las ventas
- Pendiente: Seguir cotejando los arts. 4 y 47 de la Ley del IVA con el texto oficial
- Pendiente: El coordinador: correr la suite completa al integrar y borrar las bases del prefijo t_d3a
- Pendiente: Al unir con la otra rama: contabilidad/modulo.ts y composicion/periodos.ts pueden chocar si ella también los tocó
- Pendiente: A medio mes, un documento que no nace de una venta certificada (manual, o nota de crédito) sigue contando por su fecha de emisión, porque no se conoce su día de entrega.
- Pendiente: Las bases de prueba con prefijo t_d3a quedan para que el coordinador las borre.

### D3-B (revisión final)

- cliente/src/modulos/core/composables/usar-ventas-del-dia.ts: la prueba nueva cubre solo la función pura ventasQueYaSonOpcion; si se quitara su uso en `sueltas`, ninguna prueba fallaría. Con una sola venta suelta que cuadra, la pregunta ahora la trae elegida (antes no proponía ninguna): conviene una prueba del composable.
- cliente/src/modulos/cuentas-por-cobrar/paginas/ReporteDeVentas.vue y ListaDeHallazgosDeCierre.vue: no hay prueba de que `?hasta=` llegue de la ruta al reporte ni de que el enlace salga en la ventana de revisión; solo se prueban las funciones puras.
- cliente/src/modulos/cuentas-por-cobrar/composables/reportes-de-ventas/definiciones-de-reportes.ts (filtrosDeEntrada): solo revisa la forma de la fecha. Con `?hasta=2027-02-31` escrito a mano se manda una fecha imposible y el servidor la rechaza; debería caer en el fin de mes. El enlace propio siempre manda una fecha válida.
- cliente/src/modulos/cuentas-por-cobrar/composables/reportes-de-ventas/vista-de-falta-de-factura.ts: el texto VACIO está copiado del servidor (armar.ts) y se compara por igualdad. Si cambia allá, el aviso saldría dos veces sin que falle ninguna prueba.
- A quien no ve todas las cajas en pequeño contribuyente no le sale la frase «Solo ve las ventas de sus cajas…» ni por qué faltan las facturas del día y el resumen; solo ve la marca PARCIAL. Viene de D3-A y ya está anotado en los pendientes.
- docs/guias/ventas-pendientes-de-factura.md: no dice que «Exportar a Excel» pide además el permiso de exportar reportes de ventas.
- docs/PLAN.md: la entrada de D3-B deja una línea en blanco de más al final de la bitácora.
- Pendiente: Revisión de D3-B.
- Pendiente: Pequeño contribuyente que no ve todas las cajas: no recibe la frase «Solo ve las ventas de sus cajas…», porque el servidor la manda solo con la sección del régimen general. Solo ve la marca PARCIAL.
- Pendiente: Quien tiene permiso de crear documentos de venta sin ver conceptos de ingreso ni clientes no puede llenar el formulario del Libro (anterior a este paso): tenerlo presente al armar roles.
- Pendiente: El enlace del cierre se comprobó sobre un mes sin terminar, adelantando solo la fecha del navegador.
- Pendiente: Correr la suite completa al integrar.
