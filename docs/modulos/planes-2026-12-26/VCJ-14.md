# VCJ-14

## Decisión del representante

# VCJ-14: decisiones del representante

**Veredicto:** adelante con el plan, con los ajustes de abajo. **Nada que escalar al dueño.** Leí el código, sin correr pruebas.

**Comprobado en el código**
- No existen las tablas, el caso de uso ni el permiso de devolver. Inventarios sí recibe devoluciones.
- El Libro fija `documentoAfectadoId: null`.
- El índice impide devolver dos veces un mismo pago, y `devolucion_registrada` no tiene regla contable.
- `dinero-guardado.sql.ts` resta toda devolución en efectivo, así que la pagada desde un turno se restaría dos veces.
- `devoluciones.cliente_id` es obligatorio, y en la venta es opcional.

**No comprobado:** los cuatro puntos del §8 del plan. Se resuelven al programar su entrega.

## Respuesta del representante del usuario (2026-12-26): todas decididas

| # | Decisión | Por qué |
|---|---|---|
| 1. Segunda persona | **Siempre (Q0.00)**, configurable por empresa. El monto se compara con **lo devuelto acumulado de esa venta**, para que no se evada en partes. En un negocio de una sola persona se permite y queda `autoaprobada` | VJ-P12 y VJ-P13 |
| 2. Plazo | **Sin límite**, configurable. Vencido el plazo que fije la empresa, **avisa y pide segunda persona** aunque el monto sea menor; no rechaza (cambia el paso 3 del §4 del plan) | Aviso antes que bloqueo; el cliente puede tener derecho al reembolso |
| 3. Dinero o a favor | **Ninguna marcada**; se elige solo si sobra dinero después de bajar la deuda. Si solo cabe una (sin cliente o con cartera apagada), se muestra esa. Al anular sigue «Devolver» por omisión | Recomendación de los dos especialistas |
| 4. Reparto del permiso | **No se reparte** (me aparto del plan). Lo asigna cada empresa; se quita esa migración | VCJ-8, punto 1: «nadie recibe permisos nuevos». No hay clientes que lo pierdan |
| 5. Anular una devolución | **Permiso propio**, con segunda persona siempre, sin tope | Permisos por acción; deshace dinero |
| 6. Venta de un turno cerrado | **No** exige `anular-turno-cerrado` | El turno viejo no cambia y ya hay permiso, motivo y segunda persona |
| 7. De qué caja sale | **La misma caja que vendió**, con turno abierto hoy. Con la caja apagada, del dinero guardado | Igual que al anular |
| 8. Nota ya registrada a mano | **Ligarla queda para después.** Mientras tanto: anularla en el Libro como error de captura y registrarla desde la venta. Si su mes ya se declaró, no se toca: la mercadería entra con un ajuste en Inventarios | No cambiar lo cerrado |
| 9. Combos | **Sí, solo enteros** | Una parte tiene salida manual |
| 10. Constancia | **Sí, con espacio para firma** y nombre de quien recibe. Sin factura dice «No es nota de crédito». La firma no bloquea | Respaldo de la salida de dinero |

**Cheque sin confirmar** (reglas y plan no coinciden): con cliente y cartera, queda a favor hasta que se cobre. Sin cliente, se espera la confirmación.

**Fijo, sin configuración:** nota obligatoria si hubo factura, topes por línea, primero la deuda de esa venta, costo de la salida original y turnos o meses cerrados sin tocar. Son ley o cuadre contable.

## Alcance de la primera entrega
**Entran las entregas 1 a 8:** con y sin factura, contado y crédito, con y sin caja, lotes, anular la devolución, contabilidad, reportes y pantallas.

- **La entrega 4 (sin caja) no se puede posponer:** la caja nace apagada (VU-P1), así que es el caso de una empresa nueva. De Bancos entra solo lo que tiene cliente.
- **Se publica todo junto.** No basta con no repartir el permiso: los roles con acceso total lo reciben solos. El permiso y las rutas se declaran cuando la 6 y la 7 estén en verde, o la rama se une completa.
- **Pruebas que se suman:** tope evadido en partes, plazo vencido, empresa con caja apagada y lo pagado desde un turno restado una sola vez.

**Queda para después:** ligar una nota ya registrada, importar notas de otro sistema (VCJ-9n) y certificador.

**Raros con salida manual:** los del §9 del plan. La pantalla dice qué hacer en cada uno.

## Para el contador (no frena el código)
- Cotejar los artículos 17 y 29 d de la Ley del IVA. Hasta entonces, ninguna pantalla los cita. El plazo de aviso de dos meses va como parámetro de Soporte, no escrito en el código; si hoy está fijo en `reglas-de-notas.ts`, se corrige aquí.
- Confirmar qué nota emite el pequeño contribuyente y si le rebaja el 5 %. Mientras tanto se transcribe la que emitió, sin prometer efecto fiscal.
- La devolución sin factura en régimen general sigue «con error» en Contabilidad, igual que su venta. La pantalla debe avisarlo.

## Consulta posterior: contador (2026-12-26; manda sobre las reglas y el plan)

**Veredicto: CT-ORI-r1 y VCJ-14, correctos con ajustes.** No pude leer ningún texto oficial: el PDF del TSE no se dejó extraer y el portal de la SAT respondió 403. Lo legal sale de resúmenes de copias privadas de la ley. No corrí nada.

## 1. Textos de la transitoria (r1)
Criterio contable mío, contrastado con las reglas del código.

| Caso | Decisión | Texto |
|---|---|---|
| Retiro del dueño | **Ajustar.** Si el ejercicio ya cerró, el retiro pudo haberse trasladado a capital | «Se salda contra Retiros del propietario o, si es de otro ejercicio, contra la cuenta de capital donde se cerró» |
| Faltante cobrado al custodio y anticipo por cobrar | **Confirmado** | «Se salda contra Cuentas por cobrar a empleados, donde el contador dejó ese saldo» |
| Sobrante o donación recibida (`otros_ingresos`) | **Confirmado** | «Se salda contra Otros ingresos o la cuenta que lo recibió; si es de otro ejercicio, contra ajustes de ejercicios anteriores» |
| `entradas_sin_compra` | **Separarlo.** También cubre producción propia, aporte y «otra», que no son otros ingresos. Un aporte va a capital, nunca a ajustes de ejercicios anteriores | «Se salda contra la cuenta que recibió esa entrada; si era de resultados y es de otro ejercicio, contra ajustes de ejercicios anteriores» |

Con estos cambios, los textos no frenan la unión de r1.

## 2. Pequeño contribuyente (VCJ-14)
- **Nota: de abono (NABN), no de crédito.** Certeza media. Un [foro de contadores](https://preguntas.diamantecontador.com/t/nota-de-credito-peq-contribuyente/17163) cita las reglas FEL 1.7.1, pág. 25. La [tabla de un proveedor](https://docs.dtevia.com.gt/docs/referencia/tipos-dte) no le da NCRE ni NDEB, pero tampoco lista la NABN.
- **5 %: no darlo por rebajado.** El [art. 47](https://notarioguatemala.com/leyes/ley-del-iva/articulo-47/) grava los ingresos brutos mensuales y el [art. 49](https://notarioguatemala.com/leyes/ley-del-iva/articulo-49/) no menciona devoluciones. Que no rebaje es mi lectura prudente, y [otro hilo](https://preguntas.diamantecontador.com/t/nota-de-abono-de-pequeno-contribuyente/8084) opina igual. No es criterio confirmado de la SAT.
- **En el código:**
  - El libro ya deja la NABN en un anexo, sin restar ingresos. Mantenerlo.
  - Una NCRE sí resta ingresos en cualquier régimen. Si la empresa es pequeño contribuyente, avisar.
  - `AVISO_DE_NOTA_DE_ABONO` dice «use nota de crédito», mal consejo en este régimen. Texto propio: «Esta nota baja el saldo del cliente. No rebaja los ingresos del mes en el libro; consulte a su contador».

## 3. Ley del IVA, arts. 17 y 29
- **[Art. 17](https://notarioguatemala.com/leyes/ley-del-iva/articulo-17/)** (reformado por el Decreto 20-2006, art. 40): los dos meses desde la factura son para **registrar la nota en la contabilidad del vendedor**, no para emitirla. La nota lleva número y fecha de la factura. La pérdida del crédito solo se menciona para la nota de débito.
- **[Art. 29 d](https://notarioguatemala.com/leyes/ley-del-iva/articulo-29/)** (según la copia, texto del Decreto 10-2012, art. 155): nota de crédito por devoluciones, anulaciones o descuentos sobre operaciones ya facturadas. **La letra d es correcta**; versiones anteriores del reglamento citan la c.
- **Decisión:** se mantienen la nota obligatoria en régimen general y el aviso sin bloqueo, con el plazo como parámetro.
- **Corregir en `reglas-de-notas.ts`:** el plazo está fijo (`MESES_DE_PLAZO_DE_LA_NOTA_DE_CREDITO = 2`), el comentario dice «emitir» y dos avisos ya citan el art. 17, contra lo decidido. Texto: «Pasaron más de dos meses desde la factura: la SAT podría no aceptar la rebaja del IVA. Consulte a su contador».

## 4. Queda por cotejar
1. Texto oficial de los arts. 17, 29, 47 y 49. Hasta entonces, no citarlos en pantalla.
2. [Orientación Legal No. 27 de la SAT (2026)](https://portal.sat.gob.gt/portal/orientacion-legal/), «Tratamiento correcto de las Notas de Crédito y las Notas de Abono». Es la fuente decisiva para el punto 2; solo vi su título en el buscador.
3. Reglas y Validaciones FEL vigentes: qué notas admite el pequeño contribuyente.
4. Que la rebaja va en el mes en que se emite la nota: no lo vi en el art. 17.
5. Frase 9, escenario 22: según [un proveedor](https://llbsolutions.com/es/notas-credito-electronicas-guatemala-validacion-sat/), se exige desde el 10-11-2026 en notas de crédito emitidas a partir del tercer mes **calendario**. No coincide con nuestro cálculo por días.

**Para destrabar 1, 2 y 3:** que alguien abra esos documentos en un navegador y los pase en texto. Nada de esto frena la programación de VCJ-14 si se transcribe la nota sin prometer efecto fiscal.

Archivos (en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`):
- `contabilidad/dominio/hechos/recogida-de-lo-registrado.ts`
- `contabilidad/dominio/hechos/reglas/inventarios-entradas.ts`
- `libro-de-ventas/dominio/reglas-de-notas.ts`
- `libro-de-ventas/dominio/libro/fila-del-libro.ts`

## Reglas

# VCJ-14, devolución parcial de una venta: reglas

**Veredicto sobre el diseño actual (§11.3, una línea): correcto con ajustes.** Exigir nota de crédito en la venta con factura es correcto. Falta fijar dinero, cartera, lotes y cuadre, y hay cuatro topes en el código que lo impiden. Revisé leyendo el código; no corrí pruebas.

## 1. Qué está hecho de verdad

| Pieza | Estado |
|---|---|
| Inventarios, `registrar_devolucion_de_venta` | **Hecho.** Admite partes, por movimiento de salida. Mismo lote y bodega, nunca más de lo que salió, costo proporcional que sigue a su salida (promedio y PEPS) |
| Línea de venta en cada movimiento (`linea_de_origen_id`, VCJ-6b) | **Hecho** en la salida. La devolución no la copia ni la necesita: cita su salida |
| Nota de crédito en Libro de ventas | **Hecho a mano:** tope contra la factura, aviso a los 2 meses, y se aplica sola a la deuda de esa factura; el resto queda a favor |
| Partidas de la nota y del costo devuelto | **Hechas** |
| `devoluciones_de_venta`, caso de uso y pantalla | **No existen** |
| Orden de Ventas al Libro | Solo facturas: `registrar-factura-de-una-venta.ts` fija `documentoAfectadoId: null` |
| Efectivo desde un turno abierto para un saldo a favor | **Rechazado** (`devolucion_en_efectivo_requiere_turno`) |
| Un mismo pago devuelto en dos partes | **Imposible:** índice `movimientos_de_caja_devolucion_de_pago_unica` |
| Rebaja de una deuda sin factura | **No hay documento:** `venta_de_control` solo admite `comprobante_interno` |
| Partida de `devolucion_registrada` (dinero que sale) | **Sin regla**, queda «con error» |

## 2. Reglas

**Generales**
1. Se eligen líneas y cantidades de una venta vigente y entregada. La venta **no se edita**: queda «con devolución», con lo devuelto y lo neto. Tope por línea: vendido − ya devuelto.
2. **Monto = lo cobrado por la línea, ya con descuento**, nunca el precio de hoy. Se calcula acumulado: `redondeo(total × devuelto acumulado ÷ vendido) − ya devuelto`. Así la última parte cierra sin centavos sueltos.
3. Todo va en una transacción, con clave de idempotencia y fecha de hoy. La nota conserva su fecha de emisión. No se cambia ningún turno, mes ni reporte cerrado.
4. Si vuelve todo y la venta todavía se puede anular, se ofrece «Anular la venta». Si es con factura y ya venció el plazo de anulación, se devuelve el 100 % con nota.
5. Con devoluciones vigentes, la venta no se anula (`venta_con_devoluciones`): primero se anulan ellas.

**Dinero: en este orden**
6. **Primero baja lo que se debe de esa misma venta.** Solo el sobrante se devuelve o queda a favor. No sale efectivo mientras esa venta tenga saldo.
7. **Efectivo:** sale del turno **abierto hoy** como movimiento `devolucion`, aunque la venta sea del mismo turno. Exige efectivo suficiente, quién recibe y aceptación del responsable si el turno es de otro (ya existe). No se toca el pago original. El movimiento cita la devolución, no el pago, y así no choca con el índice.
8. **Otro medio:** por el medio original, con referencia. Cambiarlo pide `devolver_otro_medio`. Si se pagó con cheque sin confirmar, se deja a favor hasta que se cobre.
9. **Saldo a favor:** exige cliente identificado y cartera encendida. Se usa o se devuelve después con lo que ya existe.
10. Venta sin caja: del dinero guardado, o por banco con cheque o nota de débito, según los módulos activos.

**Con factura**
11. **No se registra sin la nota**: serie, número, autorización y fecha. Su total debe ser igual a lo devuelto; el IVA es el del DTE; cada línea conserva su clase fiscal y su concepto de ingreso.
12. La nota rebaja el débito **del mes en que se emite**. Pasados dos meses de la factura se avisa, sin bloquear.
13. La nota de abono **no** rebaja el IVA. Se admite si es lo que se emitió, con el aviso actual. Pequeño contribuyente: nota sin IVA.
14. La rebaja de la cartera nace **solo** de la nota (Libro → cartera). Ventas no crea otra.
15. **Sin factura:** nace una rebaja interna ligada a la venta y su constancia dice «No es nota de crédito».

**Mercadería, lotes y costo**
16. Vuelve a la bodega y al **lote de donde salió**. Si la línea salió de varios lotes, la persona dice cuánto vuelve de cada uno. Con un solo lote no se pregunta. No se propone un reparto: sería inventar la trazabilidad.
17. El costo es el **vigente de cada salida**, no el promedio de hoy ni el de la última compra.
18. Si vuelve dañada, entra y después se da de baja con un ajuste con soporte. Si **no volvió**, no es devolución sino descuento: nota en el Libro, sin tocar inventario.
19. Los servicios y los bienes sin existencia solo mueven dinero.

**Control y configuración**
20. Permiso propio `ventas.devolver`, motivo, auditoría permanente y segunda persona con la regla de anular.
21. Configurable por empresa: monto desde el que se pide autorización (Q0.00 = siempre) y días para aceptar devoluciones (sin límite por omisión). **Fijo:** nota obligatoria, topes, orden del dinero y costo.
22. Anular una devolución: deshace kardex, rebaja y dinero si el turno sigue abierto y el saldo no se ha usado. En la que lleva factura exige además que la nota esté anulada en la SAT.

## 3. Ejemplos

Venta A: 10 quintales a Q112.00 = **Q1,120.00** (base 1,000.00 + IVA 120.00), costo Q700.00. **Vuelven 3**: Q336.00 = 300.00 + 36.00; costo Q210.00.

| Caso | Resultado |
|---|---|
| Contado en efectivo, fondo Q500.00, mismo turno | Esperado: 500 + 1,120 − 336 = **Q1,284.00** |
| Igual, con el turno de ayer cerrado | Ayer sigue en Q1,620.00. Hoy, con fondo de 500: **Q164.00** |
| Al crédito, sin abonos | Debe **Q784.00**; no sale dinero |
| Pagó 1,000.00, debe 120.00 | Baja 120.00 (queda en 0.00) y sobran **Q216.00**: se entregan o quedan a favor |
| Resultado neto sin IVA | Ventas 700.00 − costo 490.00 = **Q210.00**, igual que 7 quintales a Q30.00 |

**Partidas con factura**

| Hecho | Debe | Haber |
|---|---|---|
| Nota de crédito | Ventas 300.00; IVA débito 36.00 | Clientes 336.00 |
| Entrega del dinero (regla **nueva**) | Clientes 336.00 | Caja 336.00 |
| Costo | Inventario 210.00 | Costo de ventas 210.00 |

Sin factura (no inscrita o pequeño contribuyente): Ventas 336.00 contra Clientes o Caja. En régimen general sigue «con error», como hoy la venta sin factura.

**Varios lotes:** salieron 6 de L-1 (costo Q420.00) y 4 de L-2 (Q300.00). Vuelven 1 de L-1 y 2 de L-2: 70.00 + 150.00 = **Q220.00**.

**Redondeo:** 3 unidades por Q100.00, devueltas de una en una: 33.33 + 33.34 + 33.33 = **Q100.00**.

**Cuadre obligatorio**
- Ventas netas = ventas − devoluciones.
- Caja = fondo + entradas − salidas, incluidas las devoluciones.
- Clientes de contabilidad = cartera.
- Kardex = salidas − devoluciones.

El reporte resta en la **fecha de la devolución**.

## 4. Casos de prueba

1. Cada fila del primer cuadro de ejemplos, con sus partidas; en la de contado, Clientes termina en 0.00.
2. Dos devoluciones del mismo pago (3 y 2 quintales): ambas pasan. Una tercera de 6 se rechaza porque quedan 5.
3. Línea con descuento y el redondeo de Q100.00.
4. Dos lotes: costo Q220.00. Pedir 7 de L-1 se rechaza.
5. Compra registrada después con fecha anterior: cambian el costo de la venta y el de la devolución, y la existencia cuadra.
6. Factura sin nota, nota por otro monto, de otro cliente o repetida: se rechaza y no queda nada a medias.
7. Factura de enero, nota de febrero: enero no cambia y febrero baja Q36.00 de débito. A más de dos meses, avisa.
8. Efectivo insuficiente, sin turno abierto, turno ajeno sin aceptar y doble clic: una sola salida, o ninguna.
9. Saldo a favor sin cliente o con cartera apagada: se rechaza. Con cliente: se aplica a otra factura.
10. Anular la venta con devolución vigente se rechaza. Anular la devolución deja caja, cartera y kardex como antes.
11. Dos devoluciones a la vez de la última unidad: entra una.
12. Inventarios apagado, servicio, pequeño contribuyente y empresa sin caja.

**Raros, con salida manual:** parte de un combo; línea «por descargar» (se descarga primero); cambio por otro producto (devolver a favor y vender de nuevo); factura con retención ya practicada (se devuelve el total y la constancia se arregla con el cliente); anular una devolución con el turno ya cerrado; moneda distinta del quetzal; factura anterior al inicio (nota en el Libro y ajuste).

## 5. Para `arquitecto-de-datos`

- Tablas `devoluciones_de_venta` y `lineas_de_devolucion` (línea, cantidad, monto, movimiento de salida).
- Enlace desde `movimientos_de_caja` y desde `devoluciones`.
- Un abono interno en la cartera para la venta sin factura.
- Ampliar la orden al Libro para que admita notas, y el check de certificaciones con `devolucion`.
- Abrir el efectivo desde el turno abierto.
- Contabilidad: reglas de `devolucion_registrada` y `devolucion_anulada`, y de la rebaja sin factura.

## 6. Ley, práctica y opinión

- **Ley:** la nota de crédito cabe por devoluciones y descuentos, con número y fecha de la factura, dentro de dos meses (Ley del IVA, Decreto 27-92, arts. 17 y 29 d). Lo tomo de una [columna de Prensa Libre](https://www.prensalibre.com/opinion/columnasdiarias/anulacion-de-documentos-tributarios-electronicos/) y de dictámenes anteriores del proyecto. **No pude leer el texto oficial** ([PDF del TSE](https://www.tse.org.gt/images/UECFFPP/leyes/decreto_27-92-iva.pdf)): cotejarlo antes de citarlo en pantalla.
- **Consumidor:** según una [guía secundaria](https://livinginguatemala.com/es/tramites/ley-proteccion-consumidor-guatemala/) del Decreto 006-2003, por defecto se puede pedir reparación, cambio o reembolso. Por eso el sistema no debe imponer el saldo a favor.
- **Sin confirmar en fuente de la SAT:** qué nota puede emitir el pequeño contribuyente y si le rebaja su base del 5 %. Por eso se transcribe la que emitió, sin prometer efecto fiscal.
- **Práctica contable:** costo de la salida original y períodos cerrados sin tocar. **Opinión mía:** primero la deuda de esa venta, y no proponer lotes.

## 7. Preguntas para `representante-del-usuario`

1. ¿Autorización siempre o desde un monto? Recomiendo siempre (Q0.00) y que cada empresa la suba.
2. ¿Días para aceptar devoluciones? Recomiendo sin límite; la nota tardía ya avisa.
3. ¿Dinero o saldo a favor como opción marcada? Recomiendo ninguna: lo elige el cliente.

**Archivos clave** (en `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`):
- `inventarios/dominio/devolucion-de-venta.ts`
- `libro-de-ventas/dominio/reglas-de-notas.ts`
- `libro-de-ventas/aplicacion/casos-uso/documentos/registrar-factura-de-una-venta.ts`
- `cuentas-por-cobrar/dominio/medios-de-devolucion.ts`
- `cuentas-por-cobrar/infraestructura/persistencia/movimientos-de-caja.tablas.ts`
- `cuentas-por-cobrar/aplicacion/apoyo/devoluciones-de-caja/salida-por-devolucion.ts`
- `contabilidad/dominio/hechos/reglas/ventas-sin-regla.ts`

## Plan técnico

# VCJ-14, devolución parcial de una venta: plan técnico

Lo leí en el código de `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b` (HEAD 29f2ccaa), sin correr pruebas ni consultar la base.
- Raíz del servidor: `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/servidor/src/modulos/`.
- Las rutas que siguen son relativas a esa raíz. **CxC** = `cuentas-por-cobrar/`, el módulo «Ventas y cobros».
- Las del cliente son relativas a `/home/aparada/proyectos/arrancar/.claude/worktrees/integracion-b/cliente/src/modulos/cuentas-por-cobrar/`.

## 1. Qué está hecho y qué falta

**Hecho y reutilizable**
- **Kardex:** existe la orden `inventarios.registrar_devolucion_de_venta`: mismo lote, costo vigente de la salida, tope salió − devuelto, idempotente por origen. `inventarios.anular_documento_de_origen` ya acepta la clase `devolucion_de_venta`.
- **Caja:** `movimientos_de_caja` ya tiene el tipo `devolucion`, que resta del esperado; el cierre no cambia. `SalidaPorDevolucion` (`CxC/aplicacion/apoyo/devoluciones-de-caja/salida-por-devolucion.ts`) ya valida turno, efectivo suficiente y aceptación del responsable.
- **Libro de ventas:** `reglas-de-notas.ts` ya cubre tope, cliente, fechas, aviso de dos meses y aviso de nota de abono.
- **Cartera:** una nota con documento afectado se aplica sola hasta el saldo del cargo y el resto queda libre. Al anular la nota, sus aplicaciones se sueltan y el cargo vuelve a deber.
- **Contabilidad:** ya hay partida para la nota y para el costo devuelto. En la cuadratura, el abono libre cuenta en Clientes y el recibo libre, en Anticipos.
- **Cultivos:** ya resta lo devuelto en la fecha de la devolución. No se toca, solo se prueba.

**Obstáculos que el dictamen no menciona**

| Obstáculo | Solución |
|---|---|
| `devoluciones.cliente_id` es obligatorio; una venta de contado puede no tener cliente | De control y sin cargo: movimiento de caja directo, sin fila en `devoluciones` |
| `dinero-guardado.sql.ts` resta toda `devoluciones` en efectivo: la pagada desde un turno se restaría dos veces | Guardar `movimiento_de_caja_id` y excluir esas filas |
| `documentos_venta_vigente_unico` admite un documento vigente por venta | La rebaja interna nunca lleva `venta_id`; lleva `devolucion_de_venta_id` |
| La orden de Inventarios admite una sola bodega por documento | Una orden por fila de línea y lote, con el id de esa fila como origen |
| El check y el disparador de descarte de `certificaciones_fel` solo admiten `venta_formal` | Ampliarlos a `devolucion` |
| La orden al Libro solo registra facturas y fija `documentoAfectadoId: null` | Orden nueva para notas |
| `devolucion_registrada` está sin regla contable y no dice de dónde salió el dinero | Regla nueva y dato `destinoDelDinero` en el evento |

## 2. Migraciones

Todas en Ventas y cobros. La función es nueva: no hay datos que convertir y las columnas agregadas nacen nulas.

1. `0045_vcj_14_devoluciones_de_venta` (generada): dos tablas, columnas nuevas, checks e índices.
2. `0046_vcj_14_reglas` (`--custom`):
   - Disparador `descartar_certificacion_fel` ampliado.
   - `ventas_del_dinero_guardado` con las devoluciones de control sin turno.
   - Anulación de una sola vez, con `anotar_una_sola_vez`.
   - `cuentas-por-cobrar.devoluciones-de-venta` en `core.recursos_de_auditoria_permanente`.
   - Reparto del permiso, si se aprueba la pregunta 4.

Libro, Inventarios y Contabilidad no llevan migración.

## 3. Tablas

### `cuentas_por_cobrar.devoluciones_de_venta` (nueva)

| Columna | Tipo | Nula |
|---|---|---|
| `id`, `empresa_id`, `venta_id`, `caja_id` | uuid | no |
| `clase_de_caja` | text | no |
| `turno_id` | uuid | sí |
| `numero`, `anio_de_numero` | integer | no |
| `fecha` | date | no |
| `clase` (`formal`/`control`, copiada de la venta) | text | no |
| `clave_de_idempotencia` / `hash_del_contenido` | uuid / text | no |
| `total`, `a_la_deuda`, `entregado`, `a_favor` | numeric(14,2) | no |
| `medio_id` / `devuelto_con`, `referencia`, `recibido_por` | uuid / text | sí |
| `motivo` (1 a 300) | text | no |
| `certificacion_id`, `autorizacion_id`, `autorizacion_de_anulacion_id` | uuid | sí |
| `origen_de_certificacion` (generada: `'devolucion'`) | text | – |
| `estado` (`vigente`/`anulada`) | text | no |
| `fecha_de_anulacion`, `anulado_en`, `anulado_por`, `motivo_de_anulacion` | date, timestamptz, uuid, text | sí |
| marcas de tiempo y autoría | estándar | – |

- **Checks:**
  - `total > 0`; las tres partes ≥ 0 y suman `total`.
  - `(clase = 'formal') = (certificacion_id is not null)`.
  - `entregado > 0` exige medio y `recibido_por`.
  - Los datos de anulación van completos o ninguno.
- **Únicos:** (id, empresa); (empresa, año, número); (empresa, clave de idempotencia); certificación.
- **Llaves compuestas:** venta (id, caja, empresa), turno, medio, certificación (id, empresa, origen) y autorizaciones.
- **Índices:** venta; (empresa, fecha); turno; medio; cada autorización.

### `cuentas_por_cobrar.lineas_de_devolucion` (nueva)

Una fila por línea vendida y por movimiento de salida (lote).

| Columna | Tipo | Nula |
|---|---|---|
| `id`, `empresa_id`, `devolucion_id`, `venta_id`, `caja_id`, `linea_de_venta_id` | uuid | no |
| `cantidad` | numeric(14,4) | no |
| `monto` | numeric(14,2) | no |
| `movimiento_de_salida_id`, `documento_de_inventario_id` | uuid | sí |
| `costo_al_registrar` | numeric(14,2) | sí |
| marcas de tiempo y autoría | estándar | – |

- **Checks:** cantidad > 0; monto ≥ 0; movimiento, documento y costo van juntos o ninguno.
- **Único:** (devolución, línea, movimiento), `nulls not distinct`.
- **Índices:** línea, movimiento, documento y venta.
- **Llave** (línea, venta, empresa) hacia `lineas_de_venta`: hoy ese único **no existe** (solo `(id, empresa)`), así que la 0045 lo agrega.
- **Combo:** la fila del combo lleva el dinero; las de sus componentes van en Q0.00 y llevan el kardex.
- **Orden de escritura:** la tabla no admite `update`, así que el id de cada fila se genera antes, se pide la orden a Inventarios y luego se inserta con documento y costo.

### Tablas existentes

- **`movimientos_de_caja`:** `devolucion_de_venta_id` uuid nulo.
  - Solo con tipo `devolucion`; excluyente con `pago_de_venta_id` y `movimiento_relacionado_id`.
  - Único vigente por (devolución, medio).
- **`devoluciones`:** `devolucion_de_venta_id` y `movimiento_de_caja_id`, uuid nulos con llave e índice.
- **`documentos`:** origen `devolucion_de_venta`, tipo `rebaja_interna` (abono, de control) y columna `devolucion_de_venta_id`, única entre vigentes. Hay que adaptar:
  - El check que ata `venta_de_control` con `comprobante_interno`.
  - `dominio/clase-del-cargo.ts` y sus gemelas SQL.
  - Las etiquetas.
- **`certificaciones_fel`:** origen `devolucion`, solo transcrito. NCRE y NABN solo con ese origen.
- **`autorizaciones_de_caja`:** acciones `devolver_venta` y `anular_devolucion_de_venta` en el check y en las tres listas que compara su prueba.

### RLS y privilegios

- Ambas tablas: `politicaPorEmpresa()` y `politicaPorAlcanceOSi(ALCANCE_DE_CAJAS, 'caja_id', …)`, con la misma excepción de caja directa que usa la venta.
- En `core/base-datos/restricciones-de-ventas-y-cobros.ts`:
  - `devoluciones_de_venta`: sin `delete`; `update` solo de estado, anulación y sellos.
  - `lineas_de_devolucion`: sin `update` ni `delete`.
- La función del dinero guardado conserva firma y permisos; ya está declarada en `ejecucion-de-funciones`.

## 4. Registrar una devolución (una sola transacción)

1. Idempotencia: la misma clave con otro contenido se rechaza.
2. Candados en el orden de `anular-venta.ts`: venta, recibos y cargo, turno.
3. Rechazos: venta anulada, sin entregar o regularizada; línea por descargar; plazo vencido.
4. Tope por línea = vendido − devuelto vigente. Monto = `redondeo(total × acumulado ÷ vendido) − ya devuelto`.
5. Con varios lotes, la persona dice cuánto de cada uno; sin eso se rechaza con el detalle.
6. Reparto: primero la deuda de esa venta; el resto se entrega o queda a favor.
7. Segunda persona, con huella de líneas, lotes, montos, medio y nota.
8. Rebaja:
   - **Con factura:** certificación y orden al Libro. La cartera recibe el abono solo de la nota.
   - **Sin factura:** `rebaja_interna`, solo si hay cargo o saldo a favor.
9. Una orden a Inventarios por cada fila que descargó.
10. Dinero, según la tabla.
11. Auditoría y evento.

| Caso | Cómo sale el dinero |
|---|---|
| De control, contado, con turno | Movimiento de caja ligado a la devolución |
| Con cargo o factura, con turno | `devoluciones` desde el abono libre, más movimiento de caja |
| De control, sin caja ni cliente | Lo resta `ventas_del_dinero_guardado` |
| Con cliente, sin caja | `devoluciones` en efectivo, como hoy |
| Por Bancos, con cliente | Cheque o nota de débito con concepto `devolucion_a_cliente` |
| Por Bancos, sin cliente | Se rechaza: hay que identificar al cliente |
| Hay cargo y la cartera está apagada | `RequiereCuentasPorCobrar`, como al anular |

**Anular la devolución**
- **Condiciones:** turno abierto y saldo sin usar.
- **Orden obligatorio:** primero la salida de dinero, luego la nota o la rebaja, después el kardex. La cartera rechaza anular un abono con devoluciones de saldo vigentes.
- **Con factura:** exige confirmar la nota anulada en la SAT y usa la orden actual que anula documentos del Libro.

**Anular la venta:** con devoluciones vigentes responde `venta_con_devoluciones` y sus números, antes de tocar nada.

## 5. Órdenes y eventos

- **`libro-de-ventas.registrar_nota_de_una_venta`** (nueva):
  - Lleva tipo NCRE o NABN, serie, número, autorización, fecha, cliente, documento afectado, IVA del DTE y líneas con clase fiscal y concepto.
  - Va aparte de la de facturas para no debilitar su tipo.
  - `lineasParaElLibro` sirve tal cual: una venta con factura no admite combos.
- **`devolverSalida`** (`CxC/infraestructura/ordenes-de-venta-en-mediador.ts`) hoy no devuelve nada; debe devolver documento y costo.
- **Eventos nuevos:** `cuentas-por-cobrar.devolucion_de_venta_registrada` y `…_anulada`.
- **`devolucion_registrada`** gana `destinoDelDinero`, opcional por los eventos viejos.

**Contabilidad**

| Evento | Partida |
|---|---|
| Devolución de venta formal | Sin partida: la hace la nota |
| Devolución de venta de control | Debe Ventas; Haber Clientes o de donde salió el dinero |
| Entrega de saldo a favor | Debe Clientes (de un abono) o Anticipos (de un recibo); Haber caja, valores por depositar o banco |
| Anulaciones | Reversa |

Régimen general sin factura y combos siguen «con error», como la venta de control.

## 6. Permisos, configuración, rutas, Excel y auditoría

**Permisos nuevos**
- `cuentas-por-cobrar.ventas.devolver`.
- `cuentas-por-cobrar.ventas.anular-devolucion`.
- Con factura, además `dte.transcribir`, exigido dentro del caso de uso.

**Configuración** (niveles empresa e instalación, en Controles de ventas)
- `cuentas-por-cobrar.devoluciones_de_venta.monto_sin_autorizacion`: 0 = siempre se pide. Subirlo exige segunda persona, como los demás topes.
- `cuentas-por-cobrar.devoluciones_de_venta.dias_para_aceptar`: nulo = sin límite.

**Rutas**

| Ruta | Permiso |
|---|---|
| `GET /cuentas-por-cobrar/ventas/:ventaId/devolucion` (qué se puede devolver, lotes y deuda) | `ventas.devolver` |
| `POST /cuentas-por-cobrar/ventas/:ventaId/devoluciones` | `ventas.devolver` |
| `GET /cuentas-por-cobrar/ventas/:ventaId/devoluciones` | `ventas.ver` |
| `GET /cuentas-por-cobrar/devoluciones-de-venta/:id` | `ventas.ver` |
| `POST /cuentas-por-cobrar/devoluciones-de-venta/:id/anular` | `ventas.anular-devolucion` |

El costo solo se muestra con `costos.ver`.

- **Excel:** en operación no hay; los reportes ya imprimen y exportan.
- **Auditoría:** permanente, al registrar y al anular.

## 7. Entregas

Cada entrega es un commit cerrado, con sus pruebas. Orden: 1, 2, 3, 4 y 5. La 6 y la 7 van después de la 5; la 8, al final.

**El permiso no se reparte a roles existentes hasta terminar la 7:** antes, los reportes y la contabilidad no cuadrarían. Si se aprueba la pregunta 4, ese reparto sale de la 0046 a una migración propia en la entrega 8.

**1. Datos y dominio puro**
- Archivos:
  - Las dos migraciones y `CxC/infraestructura/persistencia/devoluciones-de-venta.*.ts`.
  - Tablas y restricciones de caja, `documentos`, `devoluciones`, certificaciones y autorizaciones.
  - `CxC/dominio/devolucion-de-venta.ts`, `clase-del-cargo.ts`, `controles-de-ventas.ts`, `CxC/permisos.ts`.
  - Privilegios en `core/base-datos/`.
- Pruebas:
  - Tope y reparto; redondeo 33.33 + 33.34 + 33.33.
  - Checks, privilegios y RLS por empresa y por caja.

**2. Venta sin factura, con turno**
- Archivos:
  - `CxC/aplicacion/casos-uso/devoluciones-de-venta/` y `CxC/aplicacion/apoyo/devoluciones-de-venta/`.
  - `salida-por-devolucion.ts`, `ordenes-de-venta-en-mediador.ts`, `anular-venta.ts` (solo el bloqueo).
  - Las cuatro rutas de lectura y registro.
- Pruebas:
  - Q336.00 devueltos y costo Q210.00. Mismo turno: Q1,284.00; turno de ayer cerrado: Q1,620.00 y Q164.00.
  - Crédito: debe Q784.00; pagó Q1,000.00: baja 120 y sobran Q216.00.
  - Dos lotes: Q220.00; varias bodegas; combo entero.
  - 3 + 2, y rechazo de 6; doble clic; dos simultáneas; misma clave con otro contenido.
  - Efectivo insuficiente, sin turno, turno ajeno; Inventarios apagado; servicio.

**3. Venta con factura**
- Archivos:
  - Contrato nuevo en `core/contratos/` y caso de uso en `libro-de-ventas/aplicacion/casos-uso/documentos/`.
  - Certificación `devolucion`.
  - `dinero-guardado.sql.ts` y las consultas del efectivo directo: excluir lo pagado desde un turno.
- Pruebas:
  - Sin nota, otro monto, otro cliente, nota repetida.
  - Factura de enero con nota de febrero; aviso de dos meses; nota de abono; pequeño contribuyente.
  - Lo pagado desde un turno se resta una sola vez.

**4. Sin caja y por Bancos**
- Archivos:
  - Función del dinero guardado y `efectivo-por-depositar.sql.ts`.
  - Consultas de lo registrado después del corte o de un ajuste.
- Pruebas:
  - Empresa sin caja; con y sin cliente; cheque y nota de débito.
  - Saldo guardado antes y después de un conteo.

**5. Anular la devolución**
- Archivos: caso de uso, ruta y autorización.
- Pruebas:
  - Todo vuelve a su estado y después se puede anular la venta.
  - Turno cerrado; saldo ya usado; nota sin anular en la SAT.
  - Nota descartada y registrada de nuevo.

**6. Contabilidad**
- Archivos: `contabilidad/dominio/hechos/reglas/` (`ventas-sin-regla.ts`, regla nueva y su composición en `reglas-de-contabilizacion.ts`).
- Pruebas:
  - Partidas de los ejemplos; Clientes = cartera; kardex = inventario.
  - Con Bancos no se duplica la partida; evento viejo sin `destinoDelDinero`.

**7. Reportes y lecturas**
- Archivos:
  - `CxC/infraestructura/persistencia/reportes-de-ventas/` y `CxC/dominio/reportes-de-ventas/`: `ventas`, `lineas`, `anulaciones`, `de-control`.
  - Lista y ficha, con devuelto y neto.
- Pruebas:
  - Resta en la fecha de la devolución, no en la de la venta.
  - Neto y margen por producto.
  - Venta con devolución ya anulada; Cultivos resta una sola vez.

**8. Pantallas**
- Archivos:
  - `paginas/DevolverVenta.vue`, componentes, composables y lógica pura en `edicion-de-devolucion.ts`.
  - `FichaDeVenta.vue` está en unas 118 líneas y el máximo es 120: hay que extraer un componente antes de agregar nada.
  - `composables/por-que-no-se-anula.ts`: hoy dice que toda devolución nació al anular una venta o un recibo.
  - Controles, rutas y textos. La constancia sin factura dice «No es nota de crédito».
- Pruebas: lógica pura y recorrido en navegador a 360 px. Si vuelve todo y la venta se puede anular, se ofrece «Anular la venta».

## 8. Por confirmar al programar

- **Entrega 2:** la conversión entre la unidad vendida y la unidad base que pide Inventarios.
- **Entrega 2:** las salidas anteriores a VCJ-6b no guardan la línea de origen. Se casan por documento, artículo y lote; si hay ambigüedad, se rechaza con salida manual.
- **Entrega 2:** que la ruta de Caja rechace anular a mano un movimiento ligado a una devolución de venta. La restricción de la base no lo impide.
- **Entrega 6:** que Bancos no haga partida propia de un movimiento con origen. Los cobros ya funcionan con ese supuesto, pero no lo comprobé para `devolucion_a_cliente`.

## 9. Casos raros con salida manual (solo se anotan)

- Parte de un combo; cambio por otro producto: devolución y venta nueva.
- Línea por descargar: descargarla primero.
- Retención ya practicada; otra moneda; factura anterior al inicio; venta regularizada: nota en el Libro.
- Anular la devolución con el turno cerrado: movimiento de caja y ajuste.
- Venta ligada a Ganadería o a un activo fijo: por su módulo.
- Cheque sin confirmar y sin cliente: esperar la confirmación.
- Diferencias de centavos en Cultivos.

## 10. Preguntas de producto abiertas

1. ¿La segunda persona se pide siempre o desde un monto? Recomiendo siempre (Q0.00) y que cada empresa lo suba.
2. ¿Hay un plazo para aceptar devoluciones? Recomiendo sin límite por omisión.
3. ¿La pantalla propone «entregar dinero» o «dejar a favor»? Recomiendo no marcar ninguno.
4. ¿Quien ya puede anular ventas recibe solo el permiso de devolver? Recomiendo sí, en roles y permisos directos.
5. ¿Anular una devolución lleva permiso propio? Recomiendo sí.
6. ¿Devolver sobre una venta de un turno cerrado exige además `anular-turno-cerrado`? Recomiendo no: no cambia el turno viejo.
7. ¿El efectivo sale solo del turno de la caja que vendió o de cualquier caja abierta? Recomiendo la misma caja, como al anular.
8. Si la nota ya se registró a mano en el Libro, ¿se puede ligar a la devolución? Recomiendo sí, en una entrega posterior. Mientras tanto, se anula en el Libro como error de captura y se registra desde la venta.
9. ¿Se devuelven combos desde el inicio? Recomiendo sí, solo enteros.
10. ¿La constancia se imprime con espacio para la firma del cliente? Recomiendo sí.

**Para el contador, no para producto**
- Qué nota emite un pequeño contribuyente y cómo afecta su 5 %.
- Cotejar los artículos 17 y 29 d de la Ley del IVA con el texto vigente.
