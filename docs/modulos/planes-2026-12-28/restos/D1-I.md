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
- Límite compartido, bandeja (servidor/src/modulos/libro-de-ventas/http/dte-emitidos.rutas.ts): `exigirCupo` mira el contador al entrar y `sumar` corre al final de la tanda. Varias solicitudes a la vez pasan todas con el contador en cero, así que el peor caso sigue siendo unas 2,000 filas por minuto (20 solicitudes de 100) y no «30 más una tanda», como dice restos/VCJ-9.md. No es medio porque hace falta permiso para importar y registrar y cargar un archivo con esos totales, y lo que no acierta queda registrado. Conviene sumar fila por fila o reservar el cupo al entrar, o al menos corregir la frase del documento.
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
