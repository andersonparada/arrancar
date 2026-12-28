# Contador: ganado de la primera finca (FINCA-GANADO.md, sección 5)

**Veredicto: correcto con ajustes.** El rumbo sirve (compra al activo, partida mensual a mano, jornal al gasto). Hay que corregir seis puntos (sección 8). El principal: el jornal al gasto solo es coherente si el hato se valúa a **precio fijo o costo estimativo**, no a costo de producción.
Marcas: **[L]** ley, **[P]** práctica, **[O]** opinión mía, **[C]** visto en el código. No corrí nada.

## 1. Antes de todo: RTU y método
- **Falta preguntar el régimen de IVA y de ISR (RTU).** De eso depende casi todo lo que sigue.
- **Método [L]:** la LAT (Decreto 10-2012) art. 41 admite costo de producción, PEPS, promedio y precio histórico. Para lo pecuario suma **costo estimativo o precio fijo**. No se cambia sin autorización de la SAT. [1]
- **Recomiendo precio fijo por categoría [O]:** una hoja firmada por el contador (vaca, toro, novillo, ternero, cerdo de engorde, cerda). Con ese método los nacimientos entran a su precio y la crianza va al gasto. Lo elegido en la apertura **ata a GA-2**.
- **Existencias [L]:** LAT art. 42 num. 3, inventario al 31 de diciembre e informe a la SAT en enero y julio. [2] Entiendo que aplica al régimen sobre utilidades; lo confirma el contador de la finca.
- **NIIF para las pymes, sección 34:** pide valor razonable si se obtiene sin esfuerzo desproporcionado; si no, costo menos deterioro. El precio fijo es base **fiscal**: si la finca presenta estados NIIF, el contador documenta la diferencia.

## 2. Cuentas que se agregan (códigos libres hoy en la nomenclatura sugerida)

| Código | Nombre | Naturaleza | Rubro | Corriente | Flujo | Fiscal |
|---|---|---|---|---|---|---|
| 1.1.29 | Ganado de engorde y crías | Deudora | Activos biológicos | Sí | Operación | No aplica |
| 1.2.11 | Ganado reproductor | Deudora | Activos biológicos | No | Inversión | No aplica |
| 4.1.02 | Ventas de ganado | Acreedora | Ingresos ordinarios | No | | No aplica |
| 5.4 | Costos y pérdidas de ganado (no es de detalle) | Deudora | | No | | No aplica |
| 5.4.01 | Costo del ganado vendido | Deudora | Costo de ventas | No | | Deducible |
| 5.4.02 | Alimento, medicina y crianza | Deudora | Costo de producción | No | | Deducible |
| 5.4.03 | Pérdida de ganado con soporte | Deudora | Otros gastos | No | | Deducible |
| 5.4.04 | Pérdida de ganado sin soporte | Deudora | Otros gastos | No | | No deducible |
| 5.4.05 | Nacimientos y ajuste de valor del hato | **Deudora**, aunque reciba abonos (como 5.1.18) | Costo de producción | No | | Deducible |

## 3. Enlaces

| Rol | Llave (concepto) | Cuenta |
|---|---|---|
| Gasto por concepto del libro | Compra de ganado para engorde | 1.1.29 |
| Gasto por concepto del libro | Compra de ganado reproductor | 1.2.11 |
| **Gastos pagados con el dinero guardado** | Los mismos dos conceptos | 1.1.29 y 1.2.11 |
| Gasto por concepto del libro | Alimento de animales; Medicina de animales | 5.4.02 |
| Gastos pagados con el dinero guardado | Los mismos dos | 5.4.02 |
| Ingresos por ventas | Venta de ganado | 4.1.02 |
| Mano de obra de producción | (general, ya enlazada) | 5.1.06 |

- [C] Los dos roles de gasto no limitan el rubro: la cuenta de activo se admite. Sin estos enlaces, la compra cae en 5.1.02, Gastos generales.
- «Res en pie» y «Cerdo en pie» llevan el concepto «Venta de ganado».

## 4. Partidas, con ejemplo que cuadra
Precio fijo del ejemplo: vaca Q6,000, toro Q9,000, novillo Q4,000, ternero Q1,500, cerdo Q900.

**Apertura** (tipo Apertura, fecha de inicio): 4 vacas, 1 toro, 3 novillos y 10 cerdos propios. Lo ajeno no entra.

| Cuenta | Debe | Haber |
|---|---|---|
| 1.2.11 Ganado reproductor (24,000 + 9,000) | 33,000 | |
| 1.1.29 Engorde y crías (12,000 + 9,000) | 21,000 | |
| 3.1.01 Capital del propietario | | 54,000 |
| **Total** | **54,000** | **54,000** |

Si es sociedad, el Haber lo decide su contador. Si las reses se deben, esa parte va a Proveedores, no a Capital.

**Mes.** El sistema ya asentó la compra de 2 novillos (Q8,400 a 1.1.29) y las ventas (4.1.02). El contador toma «Movimiento del hato»: vendidos 1 novillo y 3 cerdos; 1 cerdo muerto sin acta; 1 cerdo para la casa; nació 1 ternero.

| Cuenta | Debe | Haber |
|---|---|---|
| 5.4.01 Costo del ganado vendido (4,000 + 2,700) | 6,700 | |
| 5.4.04 Pérdida sin soporte | 900 | |
| 3.1.04 Retiros del propietario | 900 | |
| 1.1.29 Engorde y crías (ternero) | 1,500 | |
| 5.4.05 Nacimientos y ajuste de valor | | 1,500 |
| 1.1.29 Engorde y crías (6,700 + 900 + 900) | | 8,500 |
| **Total** | **10,000** | **10,000** |

**Prueba:** 21,000 + 8,400 + 1,500 − 8,500 = **22,400** = 4 novillos (2 a 4,000 y 2 a 4,200) 16,400 + 5 cerdos 4,500 + ternero 1,500.
**Al 30 de junio y 31 de diciembre** se lleva todo a precio fijo: Debe 5.4.05 400, Haber 1.1.29 400; queda en 22,000. Ahí también entran los cambios de categoría (ternero a novillo). La novilla que pasa a vaca se traslada de 1.1.29 a 1.2.11.

## 5. Compra sin factura
1. **Primero, exigir factura.** Si el vendedor está inscrito, le toca darla.
2. **Factura especial [L]:** Ley del IVA art. 52. La emite el comprador cuando una **persona individual** no da factura, y retiene el IVA. No procede entre contribuyentes, **ni en operaciones habituales entre personas individuales**, salvo que conste en ella que el vendedor se negó. [3] Si el dueño es persona individual y compra seguido, esa prohibición le puede tocar: lo decide su contador **antes de la primera compra**.
3. **ISR [L]:** LAT art. 16. Retiene quien lleva contabilidad completa, sobre el valor sin IVA, como pago definitivo; se entera en los primeros diez días del mes siguiente. [4] Tasa de 5 %, y 7 % sobre lo que pase de Q30,000, según dictámenes previos del repositorio.
4. **Sin ningún documento [L]:** el costo no es deducible (LAT arts. 22 y 23 d). [5][6] La res entra igual a 1.1.29 o 1.2.11, porque existe; se marca «sin documento» y, **al venderla**, su costo va a 5.1.05 y no a 5.4.01.
5. **Papeles [P]:** recibo firmado, copia del DPI, carta de venta, guía y fierro. Prueban la propiedad, **no** sustituyen la factura.
6. **Pagos de Q30,000 o más al mismo vendedor en el mes:** por banco (Decreto 20-2006 arts. 20 y 21, según dictámenes previos).
7. **En Arrancar:** se anota **una vez**, en el Libro de compras o como «Gasto» del dinero guardado, nunca en los dos. La factura especial se emite fuera del sistema.

## 6. Muerte sin acta y consumo de la casa

| Caso | ISR (si paga sobre utilidades) | IVA (solo régimen general) | Cuenta |
|---|---|---|---|
| Muerte con acta notarial | Deducible, comprobada y asentada en su fecha: LAT art. 21 num. 17 [L] [7] | No se grava si es caso fortuito: IVA art. 3 num. 7 [L] [8] | 5.4.03 |
| Muerte solo con informe veterinario | Defendible: la ley admite dictamen de expertos | **En riesgo:** el IVA pide acta notarial | 5.4.03, con nota |
| Sin acta ni informe, acta administrativa o extravío | No deducible (prudente) | Posible IVA por faltante | 5.4.04 |
| Robo | Denuncia y pruebas | Certificación de la denuncia, ratificada en el juzgado | 5.4.03 |
| Consumo de la casa | No deducible: LAT art. 23 j [L] [6] | Retiro gravado: IVA art. 3 num. 6; base nunca menor al costo [L] [8] | 3.1.04 |

- **IVA del ejemplo (12 % de Q900 = Q108):** consumo, Debe 3.1.04 y Haber 2.1.13; muerte sin acta, Debe 5.1.05 y Haber 2.1.13. En el consumo, si el precio de venta es mayor que el costo, uso el precio [O].
- **Regla práctica [O]:** res muerta, acta notarial siempre. Cerdo de engorde, foto, fecha, peso e informe; el acta, si su valor la justifica. Lechones, **precio fijo Q0 hasta el destete**: así su muerte normal no crea pérdida. Eso no resuelve por ley si hay faltante de IVA (V-E10 sigue abierta).
- **Consumo:** no es gasto ni venta. Se anota como baja por «consumo» el mismo día. Si la carne se da a trabajadores, no es retiro del dueño: avisar al contador.

## 7. Jornal de animales en 2027
- **Sí va al gasto del período** (5.1.06), con precio fijo o costo estimativo. Con costo de producción habría que sumarlo al animal.
- [C] Confirmado: destino «Producción» sin siembra va a «Mano de obra de producción». «Para toda la finca» va a 1.1.08 y Cultivos lo reparte, así que **GAN-LABOR sí hace falta**.
- Esa cuenta se enlaza por concepto de planilla, no por labor: 5.1.06 puede traer otra producción sin siembra. El costo de animales se saca del reporte por labor, no del saldo.
- [L] Si el jornal no está en la planilla del IGSS cuando procede, no es deducible (LAT art. 23 f). El trabajo de familiares sin pago no lleva partida.
- **Cercos:** repararlos es gasto. Un cerco, corral o porqueriza **nuevos** son activo (1.2.02), no jornal corriente.

## 8. Errores del documento

| Dice | Corrección |
|---|---|
| Compra pagada con dinero guardado: «el contador la pasa a la cuenta de ganado» | No hace falta: se enlaza el concepto en ese rol (sección 3) |
| Partida «por lo vendido, muerto o consumido» | Faltan **nacimientos**, robo, extravío, donación y cambios de categoría |
| «Una cuenta de activo biológico» y un concepto «Compra de ganado» | Son dos: engorde (corriente) y reproductor (no corriente) |
| «Cercos y chapeo» juntos en la labor de animales | Separar el cerco nuevo, que es activo |
| Cinco preguntas sin el régimen fiscal | Agregar: «¿En qué régimen está en el RTU? ¿Piensa pasar al Primario o Pecuario?» |
| Caporal «anota muertes»; dueña, «bajas con causa» | Según el diseño, `ganaderia.bajas.crear` es **un solo permiso** para muerte, robo, extravío, consumo y donación. Que decida `representante-del-usuario`; `seguridad` coteja la clave |

**Régimen Primario o Pecuario (Decreto 31-2024, AG 54-2026):** 1.5 % sobre ventas brutas como pago definitivo; 10 % sobre la utilidad para intermediarios de bovinos. [9] El tabaco, la milpa y la papaya irían en Primario y los animales en Pecuario. Una guía privada dice que el 1.5 % pide vender a supermercados, mercados, centros de acopio o restaurantes; **vender a coyotes puede no calificar**. En este régimen y en pequeño contribuyente lo «deducible» no cambia el impuesto, pero la partida sigue sirviendo para saber si gana.

## 9. Para la hoja de alta
1. Pedir RTU; el contador firma el método y la hoja de precio fijo por categoría.
2. Agregar las 9 cuentas, crear los conceptos y hacer los enlaces, **antes de la primera compra o venta**.
3. Contar, separar lo ajeno y asentar la Apertura.
4. Acordar cómo se documentan compras sin factura y muertes, y tener notario ubicado.
5. Cada mes: «Movimiento del hato», una partida, y cabezas por precio contra 1.1.29 y 1.2.11.
6. Ensayo: una compra por cada vía cae en 1.1.29, y un jornal de animales en 5.1.06.

## 10. No pude cotejar
- Los textos oficiales: los PDF de las leyes no se dejaron leer. Usé transcripciones o resúmenes de sitios privados; **el contador de la finca coteja los artículos antes de firmar**.
- Si el Decreto 31-2024 cambió los arts. 3 o 52 del IVA; si se puede estar en Primario y Pecuario a la vez; la factura que los intermediarios emiten por cuenta del productor (fuentes secundarias: retención de 1.5 %).
- Si el pequeño contribuyente puede emitir factura especial, y cómo se le trata el consumo propio.
- El Decreto 20-2006 y la tasa del ISR: solo por dictámenes del repositorio. La sección 34 de la NIIF: de conocimiento propio y del dictamen de activos fijos.

**Fuentes:** [1] [LAT 41](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-41) · [2] [LAT 42](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-42) · [3] [IVA 52](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-52-de-la-facturacion-por-cuenta-del-vendedor/) · [4] [LAT 16](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-16) · [5] [LAT 22](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-22) · [6] [LAT 23](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-23) · [7] [LAT 21](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-21) · [8] [IVA 3](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/) y [soportes de baja, AG 5-2013 art. 5](https://lahora.gt/opinion/wpcomvip/2017/11/06/baja-inventario-bienes-impacto-fiscal-iva/) · [9] [Consortium Legal](https://consortiumlegal.com/2026/04/24/reglamento-ley-sector-agropecuario-guatemala-2026/) y [guía de Vesco](https://vescco.tax/blog/regimen-primario-y-pecuario-guatemala-guia-definitiva-del-decreto-31-2024-y-reglamento-54-2026/)