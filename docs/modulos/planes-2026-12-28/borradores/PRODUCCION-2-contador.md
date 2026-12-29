# Revisión contable del módulo Producción (2026-12-28)

**Veredicto: correcto con ajustes.** Todas las cifras cuadran. El modelo de dos formas de producir y las partidas base son correctos. Hay 5 correcciones obligatorias (C-1 a C-5) antes de PRO-2, PRO-3 y PRO-5; las demás son menores.

**Alcance de las fuentes.** Solo pude leer en línea el art. 3 y el art. 4 num. 6 de la Ley del IVA (vLex). Los PDF de la LAT y de la NIIF no se dejaron leer. Lo que cito de ellos viene de los dictámenes del proyecto o de fuentes secundarias, y va marcado *(cotejar)*. No corrí pruebas.

## 1. Cifras rehechas a mano

| Caso | Resultado |
|---|---|
| **A. Mermelada** | **Bien.** Esperado: 600 + 180 + 60 + 250 + 150 + 60 = 1,300.00. Real: 1,340.00. 1,340 ÷ 98 = 13.6735. Diferencia: 1,340 − 1,274 = 66.00 (40.00 + 26.00). Haber: 880 + 250 + 150 + 60 = 1,340. Venta de 30 = 410.20; quedan 929.80. Vence el 26-jun-2027 |
| **B. Sube la fresa** | **Bien.** 40 × 30 ÷ 98 = 12.24; quedan 27.76; suma 40.00. Supone que el lote no se mezcló con otras entradas |
| **C. Banana split** | **Bien.** 1.00 + 13.33 + 6.25 + 1.25 = 21.83. 35 ÷ 1.12 = 31.25; IVA 3.75; ganancia 9.42. Falta la cifra de pequeño contribuyente (§3) |
| **D. Concreto** | **Bien.** 4,792.10 + 572.00 + 1,023.75 = 6,387.85 |
| **E. Concentrado** | **Bien.** 960 + 800 + 240 + 50 = 2,050.00; Q205.00 el quintal; 2 quintales = 410.00 |
| **F. Jarabe** | **Bien.** 0.25 y 0.50 oz |

En A y B la aritmética es correcta, pero el tratamiento solo vale **si los 66.00 son merma normal** (C-1).

## 2. Correcciones obligatorias

### C-1. La merma anormal no puede quedarse en el costo del lote

- **Qué está mal:** todo lo consumido de más se capitaliza y solo se pide un motivo. La NIIF para las PYMES 13.13 excluye del inventario el desperdicio anormal de materiales, mano de obra y otros costos: es gasto del período *(cotejar)*.
- **Qué está bien:** la merma normal va en la receta y es parte del costo.
- **Corrección:** cuando un ingrediente o lo producido se aparta de lo esperado, preguntar «¿Qué pasó?»:
  1. **«Así sale normalmente»:** se queda en el costo.
  2. **«Se echó a perder o se dañó»:** sale por un **ajuste de Inventarios** con causa y soporte, no por `salida_a_produccion`. No hace falta un rol nuevo: usa `faltantes_de_inventario`.
  3. **«Anoté mal»:** se corrige la cantidad.
- Comparar **por ingrediente y por rendimiento**, no solo el total: un exceso de fresa puede taparse con menos azúcar. El 10 % sirve para preguntar, no para decidir si es normal. Es buena práctica, no ley.

**Caso A si las 5 lb y los 2 frascos fueran anormales:**

| Hecho | Debe | Haber |
|---|---|---|
| Ajuste de 5 lb de fresa | Faltantes 40.00 | Materia prima 40.00 |
| Lote de 100 frascos | Producto terminado 1,300.00 | Materia prima 840.00; empaques 250.00; costos pasados a producción 210.00 |
| Ajuste de 2 frascos | Faltantes 26.00 | Producto terminado 26.00 |

- Quedan 98 frascos en 1,274.00, a **Q13.00** cada uno, y 66.00 en gasto.
- Caso B sobre esta base: los 40.00 se parten en 2.50 (5 lb), 0.75 (2 frascos), **11.25** vendido y **25.50** en bodega.

### C-2. Falta el lote que se pierde completo

`cantidad_producida > 0` impide registrar una olla quemada. El usuario inventaría una cantidad o no lo anotaría. Permitir terminar con **cero** («Se perdió todo»): los insumos salen por ajuste, no hay entrada, y la mano de obra y el gas se quedan en el gasto donde ya están.

### C-3. La maduración no se registra como producto terminado, ni su pérdida de peso como ajuste

- **Qué está mal:** §2 propone meter el queso como terminado en la bodega «En maduración» y ajustar la pérdida de peso. Un ajuste es un **faltante**: va a gasto y, sin causa exceptuada, marca «Requiere factura». Esa pérdida es merma normal y es costo.
- **Corrección, sin tablas nuevas: dos recetas por lote.**
  1. «Queso en maduración», con tipo `producto_en_proceso`, que ya existe y ya tiene clase de la SAT.
  2. «Queso curado», que consume el anterior con su merma.
- Una orden «Para después» no saca insumos. La pantalla debe decir que es para lo que **aún no se empieza**; lo empezado y sin terminar a fin de mes se registra con las dos etapas.

### C-4. Mano de obra e indirectos

| Punto | Corrección |
|---|---|
| **Apagado por omisión** | Vale para un negocio sin Contabilidad. Con Contabilidad activa, la NIIF 13.8 los hace parte del costo y la LAT art. 41 admite el «costo de producción» *(cotejar)*. Al encender Producción con Contabilidad, **preguntar** y recomendar «Sí». Si dice que no, avisar en el cierre del año |
| **Gastos fijos con poca producción** | NIIF 13.9: se reparten según la capacidad normal; lo no repartido es gasto *(cotejar)*. El monto de la receta es la tarifa **a producción normal**. Proponer tarifa × lo producido, avisar si se escribe más, y no cargar a pocos frascos el alquiler de todo el mes |
| **Tope del mes** | Lo pasado a producción no puede superar lo gastado; si lo supera, el inventario queda inflado. Reporte mensual: gastado, pasado a lotes y resto. Con exceso, aviso en el cierre |
| **Qué incluye la mano de obra** | Sueldo **más** IGSS patronal y prestaciones. Decirlo en la ayuda |
| **Doble conteo** | Si el gas es ingrediente, no va también como indirecto. Avisar |
| **Mano de obra no deducible** | Planilla la separa si la persona no cotiza al IGSS. Al pasar al costo se pierde esa marca: el reporte mensual debe mostrarla |

**Al vender:** es correcto mostrar la mano de obra y no asentarla. El producto se hace y se vende en el mismo momento; el resultado no cambia, solo su clasificación.

### C-5. Los cambios de costo no van siempre a costo de ventas

- **Poner al día:** §9 manda «lo vendido» a costo de ventas. Lo que ya salió pudo ser venta, faltante, retiro del dueño, donación u otro lote. Debe usarse el desglose `porSalida` que ya responde `ajustar_costo_de_origen`, y cada parte va a la cuenta de **su** salida. Si fue a otro lote, va a variación y sigue la cadena.
- **En `inventarios-destinos.ts` faltan dos cambios, no uno:**
  - Línea 59, `CUENTA_POR_MODULO`: agregar `produccion` con su variación.
  - Línea 8, `MODULOS_QUE_ASIENTAN_SU_SALIDA`: agregar `produccion`. Sin él, `inventarios-salidas.ts:46` intenta asentar el consumo y falla con `SalidaSinReglaDelModulo`.
- Al agregarlo en la línea 8, Contabilidad **deja de asentar** los recálculos de esos insumos (`inventarios-costo-recalculado.ts:103`). Producción debe publicar su propio evento, como `cultivos.insumos_recalculados`. Sin eso, inventario y contabilidad no cuadran.
- Escuchar los **tres** eventos que atiende Cultivos: `costo_recalculado`, `costo_ajustado` (flete o rebaja) y `documento_anulado`.

## 3. IVA

| Hecho | Tratamiento |
|---|---|
| Convertir insumos en producto | No genera IVA: no hay venta ni retiro *(mi lectura del art. 3)* |
| Merma normal del proceso | Es consumo, no faltante. Igual a lo dictaminado en Inventarios (P-3) |
| Pérdida anormal, ingredientes preparados y perdidos, frascos quebrados | Art. 3 num. 7: el faltante genera IVA, salvo perecederos, caso fortuito o delito, con su soporte. Se paga al descubrirlo (art. 4 num. 6). La causa va **por ingrediente**: la fresa puede ser perecedera; el frasco vacío o el cemento, no. La base es el costo de adquisición o de fabricación |
| Comida del dueño, su familia o empleados para consumo personal | Retiro, art. 3 num. 6; base no menor al costo de fabricación. No es merma. La comida gratis a trabajadores sigue abierta en el dictamen anterior |
| Régimen sin débito | No marca factura; `reglaDeIva` ya lo hace |

**Caso C en pequeño contribuyente:** no basta con no separar el IVA de la venta. El IVA pagado en las compras **es costo**. Si todo se compró con factura y 21.83 es el valor neto, el costo es 24.45. La ganancia es 35.00 − 24.45 = 10.55, menos el 5 % (1.75) = **8.80**. Agregar esta prueba.

## 4. Anulaciones y devoluciones

- **Anular venta por receta:** bien resuelto.
- **Devolución parcial: incompleta.** «Los ingredientes no vuelven» no vale siempre. Preguntar igual que al anular:

| Situación | Costo |
|---|---|
| No se había preparado | Vuelven los ingredientes de esa cantidad |
| Se preparó y se perdió | Sale de costo de ventas y pasa a faltante o salida especial |
| El cliente lo consumió y solo se le devolvió dinero | Se queda en costo de ventas |

- **Anular un lote:** exige el mes abierto. Si ya cerró o ya se vendió, la pantalla debe ofrecer la salida: corregir con un ajuste.

## 5. Cierre de mes

| Pendiente | Mes | Último mes del año |
|---|---|---|
| Venta por receta sin descargar | **Bloquea.** Ventas ya bloquea por existencia; al abrir el filtro a recetas debe conservarse y probarse | Bloquea |
| Costos por poner al día | Aviso, con botón «Poner al día todo» | **Bloquea:** la variación debe quedar en cero antes de presentar inventario y resultados |
| Orden abierta con fecha pasada | Aviso | Aviso: hacerla, anularla o cambiar la fecha |
| Se pasó a producción más de lo gastado | Aviso | Aviso fuerte |

- La actualización se fecha en el mes en que cambió el costo si sigue abierto. Nunca antes de la entrada del lote.
- **Falta un reporte en PRO-6: «Estado de costo de producción».** Según el dictamen de Contabilidad, la LAT art. 53 lo pide cuando corresponde. Una alerta de Deloitte de 2022 describe el anexo del ISR anual con costo primo, costo de producción y costo de ventas; confirmar el formulario vigente.
  - Contenido: insumos usados + mano de obra + indirectos + en proceso inicial − en proceso final. Debe sumar también lo hecho **al vender**.

## 6. Respuestas a lo que me preguntaron

| Pregunta | Respuesta |
|---|---|
| **Rol `costos_pasados_a_produccion`** | Aprobado, con llave **obligatoria** (mano de obra o indirectos). Es cuenta de resultados de saldo acreedor, nunca de ingresos. Rubro sugerido: `costo_de_produccion`. Debe admitir también gastos de administración o de venta, para acreditar el rubro donde se cargó el gasto; si no, el costo de producción sale negativo |
| **Rol `variacion_de_produccion`** | Aprobado. Rubro `costo_de_produccion` o `costo_de_ventas`; sin ingresos; con detalle por orden |
| **Sin umbral, en lugar de P-3** | **Aprobado; P-3 queda sin efecto.** Repartir siempre es más exacto y más simple. Condición: el bloqueo de fin de año (§5) |
| **No asentar mano de obra al vender** | Aprobado |
| **Límite de gastos fijos** | Tarifa a producción normal y tope mensual (C-4) |
| **IVA de ingredientes perdidos** | §3, por ingrediente |

**Otros ajustes menores**

- Al crear la receta por lote, avisar si el artículo no es `producto_terminado` o `producto_en_proceso`: quedaría en la cuenta y en la clase de la SAT equivocadas.
- `incluir_mano_de_obra`: cambiarla solo afecta lotes nuevos. Es política contable: conviene al inicio del año y con motivo.

## 7. Pregunta al dueño

Apoyo dejar **para después** lo que se parte en varios productos. La NIIF 13.10 pide repartir el costo de forma racional, por ejemplo por valor de venta *(cotejar)*, y eso merece su diseño. Agregaría a la pregunta: *«¿Alguno vende sobrantes del proceso, como afrecho, suero o recortes?»*. Si valen poco, basta con restar su valor al costo del lote, y podría entrar antes.

**Para `representante-del-usuario`:** el texto de «¿Qué pasó?» (C-1) y la pregunta de mano de obra al encender el módulo (C-4).

**Para `arquitecto-de-datos`:**
- Clasificación normal o anormal por consumo y enlace al ajuste.
- Producción en cero.
- Evento propio de recálculo.
- Qué pasa si el ajuste queda por aprobar: el insumo no debe seguir contando como existente.

## 8. Pruebas que agregaría

1. Caso A con merma anormal: 1,274.00 y 66.00. Caso B: 2.50, 0.75, 11.25 y 25.50.
2. Lote perdido completo.
3. Poner al día con parte vendida, parte donada y parte usada en otro lote.
4. Flete tardío sobre un insumo ya usado, y su anulación: variación en 0.00.
5. Diciembre no cierra con costos pendientes ni con ventas por receta sin descargar.
6. Caso C en pequeño contribuyente.

## Fuentes

- Leído hoy: [Ley del IVA, Decreto 27-92, arts. 3 y 4 (vLex)](https://gt.vlex.com/vid/ley-impuesto-valor-agregado-1075701258).
- Solo el extracto del buscador: [anexo del ISR (Deloitte, alerta 22-05)](https://www.deloitte.com/content/dam/Deloitte/gt/Documents/tax/notas-fiscales/Tax%20Alert%2022-05.pdf) y [costos excluidos y capacidad normal (Forvis Mazars)](https://www.forvismazars.com/uy/es/insights/nuestras-publicaciones/contabilidad-outsourcing/seccion-13-de-las-niif-para-pymes).
- Por cotejar: [LAT, Decreto 10-2012, arts. 21, 41 y 53 (ICNL)](https://www.icnl.org/wp-content/uploads/leydeacttrib.pdf) y NIIF para las PYMES, sección 13.
- La base del IVA en faltantes (costo de adquisición o fabricación) salió de un extracto que la atribuye a una guía de la SAT; no la pude abrir.
- Del proyecto, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/`: `dictamen-inventarios-2026-11-18.md`, `dictamen-inventarios-validacion-2026-11-18.md` (P-3), `dictamen-ventas-y-caja-2026-11-23.md` §5 y `dictamen-contabilidad-2026-11-18.md`.
- Código revisado, en `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/contabilidad/dominio/hechos/reglas/`: `inventarios-destinos.ts`, `inventarios-salidas.ts`, `inventarios-costo-recalculado.ts` e `inventarios-costo-ajustado.ts`.
