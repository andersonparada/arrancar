# VCJ-9, D1 y D4: ligar la factura con la venta ya anotada sin factura

Mandan, en este orden: el representante del usuario, el contador y el diseño.

## Estado

| Paso | Qué es | Estado (2027-01-01) |
|---|---|---|
| **VCJ-9-A** | Servidor: D1-a a D1-f (sin la ruta desde la ficha de la venta, que pasa a D1-i) y D4 | **Hecho**, pendiente de revisión |
| D1-g (**VCJ-9-B**) | Pantallas y retiro de `AvisoDeVentaYaAnotada.vue` | **Hecho**, pendiente de revisión |
| D1-h (**VCJ-9-B**) | Recorrido a 390 px, guías y documentos | **Hecho** (bandeja de la SAT sin recorrer en el navegador) |
| **VCJ-9-D** | Cierre de lo que dejaron las revisiones: pruebas por el camino real, búsqueda, límite, otra caja, reenvío, módulos apagados y guía | **Hecho**, pendiente de revisión |
| D1-i | Factura diaria de pequeño contribuyente y «Registrar su factura» desde la ficha | Pendiente: antes, el representante contesta las seis preguntas del contador |

D1-a a D1-h se unen juntos (D1-g ya está; las condiciones de `seguridad` y de `arquitecto-de-datos` están corregidas en
VCJ-9-C, que falta que revisen).

### Decisiones de VCJ-9-B (pantallas, 2027-01-01)

- La misma ventana en los tres caminos (Libro, bandeja de la SAT y «Venta con factura»): «Sí, es la misma venta»,
  «No, es otra venta», «Elegir otras ventas» (con «Suma X de Y») y «Cancelar», que conserva lo escrito.
- Mes del impuesto: viene elegido el de la entrega (mercadería); elegir el de la factura pide motivo. Si hay servicios,
  no viene ninguno elegido.
- En «Venta con factura», un aviso dice cuántas ventas sin factura tiene el cliente, para elegirlas sin escribir
  renglones ni pago. La petición de «sí» va sin renglones (el servidor los exige solo sin `ventasAnotadas`).
- En la bandeja, las filas con pregunta quedan en «Falta contestar» y se contestan una por una.
- No hay botón «Desligar»: se anula la factura. La ficha de la venta muestra «Factura A-123» y no ofrece anular ni
  devolver; la ficha del documento muestra «Ventas que cubre».
- Lecturas nuevas en Ventas y cobros: `GET …/ventas/por-ligar` y `GET …/ventas/de-la-factura/:documentoId`.
- Guías, hoja de firma del contador (punto 16) y plantillas Excel: la factura se liga; el asiento a mano queda solo
  para lo que no se puede ligar (§5).

### Pendientes de VCJ-9-B

- La ventana «Contestar» de la bandeja no se recorrió en el navegador (pide un archivo de la SAT); es la misma ventana
  de los otros dos caminos.

### Decisiones de VCJ-9-A

- Migraciones: Cuentas por cobrar `0087` a `0089`; Libro de ventas `0015` (las citas del diseño a la `0086` y la `0014`
  quedaron ocupadas).
- Cada tramo sustituido y deshecho queda en `cuentas_por_cobrar.sustituciones_anuladas` (en vez de una columna
  `restituido_el`), así ligar, anular y volver a ligar no pierde cortes anteriores.
- La factura de ventas de contado no tiene destino (queda nulo) y lleva `liga_ventas`.
- La liga se suelta al anular la factura, con un segundo oyente de `libro-de-ventas.documento_por_anular`.
- La factura que cubre ventas desde «Venta con factura» no lleva módulo de origen: se anula desde el libro. Responde la
  primera venta ligada.
- Si el IVA no coincide por más de la tolerancia, se liga, avisa y la partida queda «Con error»; no pide otra
  confirmación (la respuesta «sí» es la confirmación).
- Los casos de uso de la liga están exentos de función: el contado no usa la cartera, y en la fiada la exige quien recibe
  el cargo.

### Pendientes de VCJ-9-A

- El aviso de las ventas del día (pequeño contribuyente) cuenta todas las ventas sin cliente ni factura: falta el
  parámetro de ley de Q50 con vigencia y el tope técnico de 500 ventas.
- Pruebas del §13 que faltan por la API: módulos apagados.
- Falta que el contador coteje los artículos citados con el texto oficial y la guía: avisos de apertura e IVA ya pagado.
- Del dueño, no es una decisión: preguntar a la finca si está inscrita en IVA y su régimen, cada cuánto factura y si junta
  entregas fiadas y pagadas.

### VCJ-9-C: correcciones de `seguridad` y de `arquitecto-de-datos` (2027-01-01)

Hecho:

- **Tantear totales:** el número repetido se revisa antes de buscar ventas, y las dos rutas que registran (Libro de ventas
  y «Venta con factura») comparten un contador por usuario de 30 por minuto, con auditoría al pasarse.
- **Cajas que no ve:** no se dice si la venta fue fiada o de contado ni por qué no se puede ligar (`otra_caja`), y el monto
  de las ventas del día solo se da si las ve todas o si es justo el total de la factura.
- **Religar:** la factura nueva con fecha anterior a la anulación de la primera entra el día en que terminó el último tramo,
  y las consultas de saldo y de liberaciones no cuentan la copia vieja.
- **Búsqueda:** `ventas_por_ligar` lleva el tope como quinto parámetro (`uuid,numeric,date,integer,integer`), tiene índice
  para las ventas sin cliente y aplica el alcance de caja antes del tope. `seguridad` debe ver la firma nueva.
  `mas` pasa a querer decir «hay más» (no es la cuenta exacta) y la pantalla ya no dice el número.
- Restos: reintentar «sí» devuelve el resultado anterior, el mes del impuesto sin ligar se rechaza, un grupo en Q0.00 no
  impide ligar, la devolución y la anulación nombran la factura, «Ventas de control» muestra su número, y las pantallas
  corrigen los cinco detalles de la revisión.
- Migraciones de Cuentas por cobrar `0091` y `0092`.

Decisión que se aparta de lo pedido, para `seguridad`: el límite de 30 por minuto cuenta **solo los intentos que no
guardaron** (respuesta 300 o mayor). Contar también los que guardan frenaría la captura seguida, y tantear nunca guarda.

Para el `representante-del-usuario`: confirmar que se calle el monto del día (matiza su decisión 8), el motivo genérico de
la venta de otra caja y los 30 por minuto.

No hecho (opcional o anterior a este paso):

- El mismo límite en las consultas de ventas por ligar (O5).
- Posible bloqueo cruzado entre anular una factura y quitar una aplicación (ya existía).
- Quitar los valores por omisión de `clase_de_forma` y `origen_de_certificacion`, y tomar `hasta` y `anulado_en` del mismo
  instante.
- `dineroAFavor` de los movimientos anteriores al inicio suma original y copias.
- Para el `contador-guatemala`: en un período traslapado, el total de la cartera debe cuadrar con el contable; el reparto
  entre control y formal puede diferir si el asiento de la segunda factura lleva su fecha de emisión.

### VCJ-9-D: lo que quedaba de las revisiones (2027-01-01)

Hecho:

- **Camino real** (`libro-de-ventas-liga-religar.api.prueba.ts`): venta fiada ligada, anulada y vuelta a ligar con una
  factura anterior a la anulación; saldo, estado de cuenta, antigüedad y Contabilidad en ocho fechas. Falla si se quita la
  entrada en `TrasladoDeLaDeuda.preparar` o `ingresadoEl` en `recibir-documento.ts` (comprobado quitándolos).
- **Búsqueda:** probada contra PostgreSQL con 105 ventas de mostrador de otra caja.
- **Límite:** descontar ya no borra el intento de otra solicitud; cada fila de la bandeja que responde con la pregunta suma
  al mismo contador, y con el contador lleno la bandeja responde 429. Textos del representante.
- **Otra caja:** el mes del impuesto se rechaza siempre con el mismo texto y código. Nunca se propone solo y el de la
  factura pide motivo, lleve lo que lleve; la ventana calla las frases de servicio y de mercadería.
- **Reenvío de un «sí»:** responde `documento_repetido`.
- **Ventas pagadas antes del inicio:** cada documento cuenta desde su día de entrada; además, una factura anulada cuenta en
  las fechas en que todavía cubría la venta (sin esto, el cambio dejaba esa venta sin contar).
- **Guía y hoja de firma:** los siete textos del contador; hoja «Propuesta 9» y Excel regenerados. Sin migraciones.

Decisiones para quien revise:

- `seguridad`: el contador se miraba antes de cada tanda de la bandeja, así que varias tandas a la vez pasaban todas (hasta
  2,000 filas por minuto). Corregido en D1-I-C: el cupo se aparta fila por fila y son 30 intentos sin guardar por minuto.
- `seguridad`: de otra caja, elegir el mes de la **entrega** se sigue rechazando si es un servicio sin cobrar (es la regla
  fiscal). El texto no lo dice, pero quien pruebe los dos meses puede inferir que no es mercadería simple.
- Con Libro de ventas apagado, anular una venta ligada sigue nombrando la factura y el Libro, porque es donde se resuelve.

Pendiente, para D1-i:

- Contador §1: la partida de una factura que vuelve a ligar debe llevar la mayor entre su emisión y la reversa de la
  anterior. Hoy, en los cortes intermedios, 2.1.30 sale deudora y 2.1.13 doble (la suma de las dos no cambia, y la guía lo
  advierte). Al corregirlo, quitar esa viñeta de la guía.
- Contador §3: `liga-del-documento.ts` usa `startsWith('pequeno_contribuyente')` y toma también el electrónico; debe ser
  igualdad exacta, con el régimen del día de las ventas.
- El aviso de las ventas del día sigue sin el tope de Q50 con vigencia ni el de 500.

### Respuesta del representante del usuario (2027-01-01), sujeta a revisión del dueño

Nada se escala al dueño.

1. **Se confirma VCJ-9-C:** el monto de las ventas del día se calla si hay cajas que la persona no ve, salvo que sea justo
   el total; el aviso y el número salen siempre. Motivo genérico para la venta de otra caja, también en los mensajes del
   mes del impuesto. Límite fijo de 30 intentos sin guardar por minuto y usuario; las filas de la bandeja con pregunta
   también suman. (Hecho.)
2. **D1-i, factura diaria:** solo pequeño contribuyente y consumidor final, en los tres caminos, con la misma ventana.
   Ventas sin factura, vigentes, entregadas ese día, de una caja, sin cliente, pagadas, sin devoluciones, sin
   `fel_externa`, cada una menor de Q50 (parámetro de ley con vigencia), hasta 500. Nunca liga sola. Suma exacta: «Sí»;
   si no cuadra: diferencia y «Elegir las ventas» con todas marcadas, y solo liga si cuadra; si también cuadra una suelta:
   las dos opciones sin elegir; otro día: «Día de las ventas» anterior, con aviso, sin bloquear; con ventas de Q50 o más:
   decir que llevan su factura. Sin partida, cartera ni inventario; anularla suelta todas. Textos: «¿Es la factura de las
   ventas de este día?», «Sí, es la factura del día», «No, es otra venta», «Elegir las ventas», «Cancelar», «Listo. N
   ventas quedaron con su factura A-123.» y «Factura del día A-123». Sin «regularizar», «ligar», «consolidar» ni «control».
3. **D1-i, «Registrar su factura»:** en la ficha de una venta entregada, sin factura, sin anular ni devolver, con la
   empresa inscrita y Libro de ventas activo, en cualquier régimen. Pide serie, número, autorización y fecha; cliente,
   renglones y total vienen de la venta. Textos: «Escriba los datos de la factura que ya hizo. La mercadería y el pago ya
   están anotados; no se repiten.», «Guardar factura», «Esto no emite la factura en la SAT». Ruta delgada sobre el caso de
   uso de «Venta con factura», con idempotencia. Permiso `cuentas-por-cobrar.regularizaciones.crear` y ver la venta.
4. **Fuera:** certificar, una factura para varias cajas, recordatorio de cierre, reporte nuevo, Excel y varias ventas desde
   la ficha.
5. **Pruebas mínimas de D1-i:** Q49.99 y Q50.00; suma exacta y que no cuadra; régimen general; otra caja; dos registros a
   la vez; anular; 500 ventas; el botón sin permiso, ya facturada y reintento; recorrido a 390 px.
6. **Antes de la primera tienda de pequeño contribuyente con datos reales:** D1-i unido y el contador coteja los arts. 49
   (ley) y 55 (reglamento), incluido si la factura puede ser por caja.

### Dictamen del `contador-guatemala` (2027-01-01)

- **Período traslapado:** la cartera está bien; en Contabilidad el IVA queda doble en los cortes intermedios (§1, arriba).
  No frena; debe estar antes de que una empresa de régimen general cierre meses con Contabilidad.
- **Guía y punto 16:** correctos con los ajustes de texto, ya hechos.
- **Arts. 4, 34, 47 y 49 del IVA y 85 y 106 del Código Tributario:** comparados con una copia consolidada no oficial; lo
  dicho se sostiene. Se da por cotejado para programar y el contador de cada cliente lo confirma al firmar.
- **D1-i (art. 49):** solo pequeño contribuyente (igualdad exacta); `total < límite`, y Q50.00 exactos no entra; reutilizar
  `cuentas-por-cobrar.control.tope_de_venta_menor` con vigencia `2012-02-25`; permitir más de una factura el mismo día con
  ventas distintas; no bloquear al registrar desde Q2,500.
- **Se aparta del representante y de su criterio anterior:** entran las fiadas de bienes (sin trasladar su deuda), las de
  cliente sin NIT ni CUI (con NIT, sin marcar), las devueltas en parte por el neto y **todas las cajas del
  establecimiento**. Si no cuadra: «Registrar con diferencia», con motivo, sin ingreso ni partida. Devolver una venta ya
  incluida se permite (mueve caja o deuda e inventario, no el Libro). Una factura de varios días del mismo mes se acepta
  con motivo.
- **Preguntas al representante antes de programar D1-i** (recomienda «sí» a las seis): fiadas; registrar con diferencia;
  devolver una venta incluida; varios días del mismo mes; todas las cajas del establecimiento; el ajuste de fecha dentro de
  D1-i.
- **A `seguridad`:** ligar por total exacto ventas de cajas que el usuario no ve.
- **Por confirmar con la SAT o el certificador antes de la primera tienda:** FPEQ a consumidor final desde Q2,500, plazo
  para anularla y nota de crédito a CF.

## Texto 1: respuesta del representante del usuario


# Respuesta del representante: D1 con D4

**Se programa con los ajustes A1 a A8 del contador y los recortes de abajo. Nada se escala al dueño.** No hay gasto, no se cambia una decisión suya y los especialistas coinciden. Solo leí documentos; no comprobé el código.

## 1. Preguntas

| # | Decisión | Por qué | Estado |
|---|---|---|---|
| **1. Tolerancia** | La fórmula del contador: `max(5, líneas) + número de ventas`, en centavos. Si se pasa, **liga igual** y la partida queda «Con error» (A4). Va fija: es redondeo, no elección de negocio, y pasarla no bloquea | Lo contable sigue al contador | Decidida |
| **2. Varios meses** | Se acepta en el mes de la factura, con aviso del IVA por mes de entrega | La factura ya existe; bloquearla llevaría a duplicar el ingreso | Decidida |
| **3. D4 sin venta ligada** | Sí, solo a un mes anterior, con motivo y auditoría | Contador | Decidida |
| **4. Venta de otra caja** | De acuerdo como producto: se ven número, fecha y total, y solo si coincide con la factura. «Elegir otras ventas» muestra solo las que el usuario ya puede ver, y dice cuántas hay en otra caja | Callar duplica la venta; enseñar de más rompe el alcance | Decidida; **`seguridad` aprueba la función antes de D1-a** |
| **5. Días, sin cliente** | 31. Variable por empresa, de 1 en adelante; vacío = sin límite. No se puede apagar. Con cliente, sin límite | El dueño pide que los avisos sean configurables; apagar este duplica dinero | Decidida |
| **6. Factura con NIT y venta sin cliente** | Se liga sin cambiar la venta; la ficha muestra el NIT de la factura | No se cambian registros ya hechos | Decidida |
| **7. Certificar una venta ya anotada** | Queda fuera. Anular y vender de nuevo, **solo si la entrega fue en el mismo mes**; si no, portal de la SAT y ligar | Contador; el certificador es gasto aparte | Decidida |
| **8. Factura diaria de pequeño contribuyente** | **Entra, pero en un paso propio (D1-i), después de D1-h.** Obligatorio antes de la primera tienda de ese régimen con datos reales. Mientras tanto, al registrar una factura a consumidor final en ese régimen, avisa: «Hay N ventas de ese día sin factura por Q… Si esta factura las cubre, no la registre todavía» | Ya está acordada en §3.7 de Ventas, así que no se quita. La finca no vende así y no debe esperarla. El Q50 va como parámetro de ley con vigencia; el tope de 500 ventas es límite técnico | Decidida; **se aparta del «ahora» del contador solo en el orden** |

## 2. Qué se recorta

| Del diseño o del dictamen | Queda |
|---|---|
| «Registrar su factura» desde la ficha de la venta, con su ruta nueva (D1-f) | Pasa a D1-i. Al principio se liga desde el Libro, la bandeja y «Venta con factura». La ficha solo muestra «Factura A-123» |
| Calcular el mes del impuesto de los servicios según sus cobros (§4 del contador) | Solo bienes: propone el mes de la entrega. Si hay algún servicio: **no propone**, se elige con el aviso «Si ya lo cobró completo, el IVA es del mes del cobro». Se conservan las revisiones que ya existen. **El contador lo confirma** |
| Asiento propuesto para cada situación «Con error» | Un solo texto con los montos y «Lo resuelve su contador». Los asientos van en la guía |
| Motivo de cada venta que no se puede ligar (A5) | Una tarjeta «No se puede ligar: {motivo}» y una confirmación. La auditoría dice «corresponde a ventas que no se pueden ligar». Sin asistente |
| Avisos de venta anterior a la apertura contable y de IVA ya pagado desde 2.1.30 | A la guía; D3 señala todo saldo deudor |

**No se recorta:**
- la pregunta en los tres caminos;
- varias ventas en una factura: al coyote o intermediario se le puede facturar junto lo de varias entregas;
- deshacer, con sus lecturas de saldo;
- D4.

**Grupo mezclado (unas pagadas y otras fiadas):** por ahora, salida manual con «Sin cartera». En una finca puede ser común. Si la finca dice que le pasa, se diseña antes de que empiece.

## 3. Orden

1. `arquitecto-de-datos` define los tramos de A2 y `seguridad` aprueba las funciones.
2. D1-a a D1-h, recortados y **unidos juntos**. D1-b lleva la revisión más estricta.
3. D1-i: factura diaria y botón desde la ficha de la venta.

## 4. Antes de que la finca trabaje con datos reales

**Obligatorio si está inscrita en el IVA, vende sin factura y factura después:**
- D1-a a D1-h unidos, con A1 a A5, A7 y A8. De A6, solo el aviso del punto 8.
- Estas pruebas en verde:
  - ligar de contado, fiada y con anticipo;
  - ligar varias ventas;
  - ligar, anular y volver a ligar;
  - un abono trasladado no queda libre;
  - dos registros a la vez;
  - bandeja con una fila por contestar;
  - otra empresa nunca ve la venta.
- Recorrido a 390 px: vender papaya fiada, recibir un abono, registrar la factura al mes siguiente, anularla y ligarla bien.
- El contador compara en la SAT los arts. 4, 47 y 49 del IVA y 85 y 106 del Código Tributario.
- **D3, solo si usa Contabilidad y es de régimen general.** El plan es que empiece sin Contabilidad.

**Si no está inscrita, nunca factura o siempre usa «Venta con factura» al vender:** D1 no la frena.

**No la frenan:** D1-i, certificar ventas ya anotadas, D5 y D6.

**Tarea para el dueño, no decisión:** preguntar a la finca:
1. ¿Está inscrita en el IVA y en qué régimen?
2. ¿Factura siempre, a veces o nunca, y cuánto después de entregar?
3. ¿Junta en una factura entregas pagadas y fiadas?

## 5. Texto para pegar en el diseño

> **Respuesta del representante del usuario (2027-01-01), sujeta a revisión del dueño.**
>
> 1. Se aprueba D1 con D4, con los ajustes A1 a A8 del contador. La pregunta sale en el Libro, la bandeja y «Venta con factura»; nunca se liga sola.
> 2. **Tolerancia:** `max(5, líneas) + número de ventas`, en centavos, fija. Sobre ella se liga igual y la partida queda «Con error».
> 3. **Varios meses:** mes de la factura, con aviso del IVA por mes de entrega. **D4 sin venta ligada:** sí, solo a un mes anterior, con motivo.
> 4. **Mes propuesto:** el de la entrega si son solo bienes. Con servicios no se propone; se elige con aviso (lo confirma el contador).
> 5. **Otra caja:** número, fecha y total, solo si coincide. Lo aprueba `seguridad` antes de D1-a.
> 6. **Sin cliente:** se pregunta hasta 31 días atrás; variable por empresa, vacío = sin límite, no se apaga. Con cliente, sin límite.
> 7. **Factura con NIT y venta sin cliente:** se liga sin cambiar la venta.
> 8. **Certificar una venta ya anotada:** fuera. Anular y vender de nuevo solo en el mismo mes de la entrega; si no, portal de la SAT y ligar.
> 9. **Factura diaria de pequeño contribuyente:** paso propio D1-i, obligatorio antes de la primera tienda de ese régimen con datos reales; mientras tanto, aviso. El Q50 es parámetro de ley con vigencia.
> 10. **A D1-i también:** «Registrar su factura» desde la ficha de la venta. **A la guía:** los asientos de cada caso «Con error».
> 11. **Grupo de ventas pagadas y fiadas:** salida manual «Sin cartera»; se diseña antes si la finca dice que le pasa.
> 12. **Antes de datos reales de la finca**, si está inscrita, vende sin factura y factura después: D1-a a D1-h unidos y probados, y la ley comparada en la SAT. D3, solo si usa Contabilidad y es de régimen general.
> 13. Nada se escala al dueño.

## Texto 2: dictamen del contador
# Dictamen de `contador-guatemala`: D1 con D4 (VCJ-9)

## Veredicto: **correcto con ajustes**

El mecanismo y la partida base están bien: **Debe 2.1.30 / Haber 2.1.13**, sin tocar Ventas, Caja, Clientes ni costo. Cumplen CARNICERIA §7.2 y `diseno-ventas-y-caja.md` §3.7, §6.4 y §17. Antes de programar hay que cambiar **ocho puntos (A1 a A8)**. Los que dejarían cifras malas son A1, A2, A3 y A4.

Leí el código y los documentos; no corrí pruebas. Marcas: **[L]** ley, **[C]** comprobado en el código, **[P]** práctica, **[O]** opinión.

## 1. Ajustes obligatorios

| # | Qué está mal | Por qué | Cómo debe quedar |
|---|---|---|---|
| **A1** | Separar las ventas por «contado» o «fiada» (§3, §5 paso 6) | Un pedido **de contado con anticipo sí crea cargo** en la cartera (`cartera-al-entregar.ts`, línea 42) [C]. Tratado como contado, el comprobante quedaría vivo y la factura sin destino | Decidir por **si la venta tiene cargo vigente con origen `venta_de_control`**. Grupos: todas con cargo o todas sin cargo. El cargo que nace de un cheque rechazado no cuenta |
| **A2** | `restituido_el` en una sola columna (§4, §6) | Ligar, anular y **volver a ligar** es el camino que el diseño ofrece para corregir. La segunda liga borra las fechas de la primera, y un corte intermedio cuenta comprobante y factura. Además, la cartera deja de contar lo anulado por el día de `anulado_en`, no por la fecha de la SAT [C] | Guardar **cada tramo** (desde, hasta), por ejemplo desde `regularizaciones`. El fin del tramo es **el día de `anulado_en`** en hora de Guatemala. Lo define `arquitecto-de-datos` |
| **A3** | D4 propone siempre el mes de la entrega (§8) | Solo vale para **bienes**. El IVA de un **servicio** se debe al facturar o, sin factura, **al cobrar** [L, IVA art. 4] | Ver §4. Reutilizar las revisiones de servicio sin cobrar y de cambio de régimen de `revisar-mes-del-impuesto.ts` |
| **A4** | Rechazar si el IVA difiere más que la tolerancia (§5) | La factura ya existe. Si «Sí» se rechaza, al usuario solo le queda «No, es otra venta», y **duplica el ingreso** | **Ligar igual**, con confirmación. La partida queda «Con error», a la vista, con el asiento propuesto (§3) |
| **A5** | Callar las ventas que coinciden pero no se pueden ligar | Con devolución, castigo, anterior a la inscripción o entrega posterior a la factura, hoy registraría y duplicaría sin decir nada | Mostrarlas como «No se puede ligar: {motivo}» y pedir confirmación. Con devolución, comparar contra el **total neto**. Salida en §5 |
| **A6** | La factura diaria del pequeño contribuyente queda como caso raro (§15) | Está permitida: ventas menores de Q50 en una sola factura al final del día [L, IVA art. 49]. En una tienda es diaria, y cada una duplicaría las ventas del día | **Incluirla** (§6, pregunta 8). No lleva partida ni cartera |
| **A7** | D4 revisa la fecha de inicio solo contra la fecha de emisión [C] | Permitiría mandar el IVA a un mes anterior al inicio del libro | Rechazar si el **mes del impuesto** es anterior al mes de inicio |
| **A8** | «Si tuvo partida propia» lo dice Ventas | Ventas no sabe si el contador ya resolvió ese hecho a mano | Ventas envía los datos y **Contabilidad decide** con la misma regla de la venta |

El IVA pendiente sale de **las líneas de la venta** con la misma función (`ingresosSinFactura`), nunca del total de la factura.

## 2. Partidas rehechas

### Régimen general

| Caso | Venta (ya asentada) | Factura ligada | Queda |
|---|---|---|---|
| Contado Q112.00 | Caja 112.00 / Ventas 100.00 + 2.1.30 12.00 | Debe 2.1.30 12.00 / Haber 2.1.13 12.00 | Ventas 100, débito 12, pendiente 0, Clientes 0 |
| Fiada Q112.00 | Clientes 112.00 / igual | la misma | Clientes 112, un solo cargo |
| Parte pagada, Q50.00 de Q112.00 | Caja 50.00 + Clientes 62.00 / igual | la misma | Clientes 62 |
| Contado con recibo | Clientes 112.00 / igual; el recibo: Caja / Clientes | la misma | Clientes 0 |
| Gravada 112.00 + exenta 10.00 | 122.00 / Ventas 110.00 + 2.1.30 12.00 | la misma, por 12.00 | Ventas 110, débito 12 |
| Solo exenta Q100.00 | 100.00 / Ventas 100.00 | **ninguna** | Ventas 100 |
| Dos de Q50.00, factura de Q100.00 | 2.1.30: 5.36 + 5.36 | Debe 2.1.30 10.72 / Haber 2.1.13 10.71 + **Haber Ventas 0.01** | Ventas 89.29, débito 10.71, pendiente 0 |
| Factura con 1 centavo **más** de IVA | 2.1.30 12.00 | Debe 2.1.30 12.00 + **Debe Ventas 0.01** / Haber 2.1.13 12.01 | pendiente 0 |

La última fila falta en el diseño: la diferencia puede ir en los dos sentidos. Va al concepto de mayor monto de la factura.

### Otros regímenes

| Caso | Venta | Factura ligada |
|---|---|---|
| Pequeño contribuyente u otro sin débito, Q112.00 | Caja o Clientes 112.00 / Ventas 112.00 | Sin partida. Ventas sigue en 112.00. La cartera traslada el cargo si lo hay |
| Empresa no inscrita | Igual, 112.00 | **No aplica**: el Libro exige NIT y datos fiscales [C]. Solo hay caso si se inscribe después (§5) |

### Fechas

| Factura | Partida | Mes del impuesto (bienes) |
|---|---|---|
| Mismo mes | Fecha de la factura | Ese mes |
| Entrega en enero, factura en febrero | Febrero: 12.00 / 12.00. Ventas se queda en enero | Enero |
| Entrega en dic. 2026, factura en ene. 2027 | Enero: 12.00 / 12.00. **Sin 3.1.07** | Diciembre. El ISR también es de 2026 |
| Mes contable de la factura ya cerrado | Primer día abierto, como los demás hechos | No cambia |

Con D4, 2.1.13 se mueve en el mes de la factura y el Libro lo declara en el de la entrega. Es correcto, pero el mayor de 2.1.13 no coincidirá con el Libro mes a mes. Debe decirlo la glosa («IVA de la entrega de enero de 2027») y el reporte D3.

### Anular y devolver después

| Hecho | Partida | Dictamen |
|---|---|---|
| Anular la factura | Debe 2.1.13 12.00 / Haber 2.1.30 12.00, con la fecha de la anulación | Correcto. Si hubo centavo en Ventas y el año cerró, solo ese centavo va a 3.1.07; el sistema ya lo hace [C] |
| Anular después la venta, mismo año | Debe Ventas 100.00 + 2.1.30 12.00 / Haber Caja o Clientes 112.00 | Correcto |
| Anular después la venta, año cerrado | Debe **3.1.07** 100.00 + 2.1.30 12.00 / Haber 112.00 | Correcto |
| Anular una factura cuya partida quedó «Con error» | Nada que reversar | Falta una prueba |
| Nota de crédito de Q33.60, **fiada** | Debe Ventas 30.00 + 2.1.13 3.60 / Haber Clientes 33.60 | Sale sola, por la regla normal |
| Nota de crédito de Q33.60, **de contado** | Debe Ventas 30.00 + 2.1.13 3.60 / Haber Caja 33.60 | Devuelta en efectivo, queda **a la vista, sin partida** [C]. Decirlo en la guía |
| Mercadería de esa devolución, por ajuste | El sobrante puede ir a **Otros ingresos** según la variable [C] | El contador pasa el costo: Debe Otros ingresos / Haber Costo de ventas |

**Factura ya registrada sin ligar:** si el mes sigue abierto y sin declarar, es mejor **eliminarla** y registrarla ligada, porque no deja movimientos cruzados. Si no, anular por error de captura. Con cobros encima, primero hay que quitarlos. La factura **ya ligada** no se elimina: correcto.

## 3. Cuando la partida no debe salir sola

La liga se guarda. El hecho queda «Con error» con este texto para el contador:

| Situación | Asiento propuesto |
|---|---|
| Venta anotada exenta y factura gravada (IVA 12.00) | Debe Ventas 12.00 / Haber 2.1.13 12.00 |
| Venta gravada y factura sin IVA | Ninguno automático. Solo si de verdad era exenta: Debe 2.1.30 12.00 / Haber Ventas 12.00 |
| Cambio de régimen entre entrega y factura | Lo decide el contador: manda el régimen del mes de la entrega |
| Combo, tarjeta o servicio al crédito, **ya asentado a mano** | Debe 2.1.30 12.00 / Haber 2.1.13 12.00 |
| Lo mismo, **sin asentar** | Debe Clientes o donde entró el dinero 112.00 / Haber Ventas 100.00 + 2.1.13 12.00. Marcar resueltos **los dos** hechos |
| Grupo con una venta de estas | Todo el documento queda a la vista, no una parte |

**Venta anterior al arranque de Contabilidad:** la partida sí sale, con el aviso «Compruebe que la apertura traiga este IVA en 2.1.30». Si no, 2.1.30 queda deudora.

**IVA ya pagado desde 2.1.30:** si el contador ya lo declaró y pagó contra esa cuenta, la partida automática deja 2.1.30 deudora por 12.00 y 2.1.13 acreedora por 12.00. Corrección: Debe 2.1.13 / Haber 2.1.30. Va en la guía y D3 debe señalar todo saldo deudor.

## 4. D4, regla completa

| Lo vendido | Mes que se propone |
|---|---|
| Bienes | El de la entrega |
| Servicio cobrado completo antes de facturar | El del **cobro** |
| Servicio sin cobrar o cobrado en parte | El de la factura. Si hubo un cobro parcial en un mes anterior, aviso para el contador |
| Bienes y servicios sin cobrar en la misma factura | Sin propuesta: se elige, con aviso |

- Nunca un mes posterior al de la factura, ni anterior al inicio del Libro. Solo facturas.
- Aplica también al pequeño contribuyente: su impuesto sigue el mes del ingreso [L, IVA art. 47; sin cotejar el texto vigente].
- **El mes elegido también mueve el ISR mensual** [C, documentado en FACTURA-ELECTRONICA]. La pantalla debe decir «mes del IVA y del ISR».
- Si elige el mes de la factura, dejar motivo y avisar: «El IVA de bienes se debe en el mes de la entrega. Si ya lo declaró allí, no lo pague otra vez».
- **Mes ya declarado:** rectificar antes de la notificación de la audiencia, pagando junto con la rectificación, rebaja 50 % de intereses y 85 % de la sanción por mora [L, Código Tributario art. 106; copia no oficial]. El aviso no debe prometer esas cifras.
- **Factura con otro mes y sin venta ligada:** el ingreso se asienta en el mes de la factura. Si la entrega fue de otro año ya cerrado, el contador pasa Debe Ventas 100.00 / Haber 3.1.07 100.00. Avisarlo.

## 5. Salida manual para lo que no se liga

Registrar la factura «Sin cartera» (asienta Clientes 112.00 / Ventas 100.00 + 2.1.13 12.00) y, con la misma fecha:

| Caso | Asiento del contador |
|---|---|
| Grupo mezclado, varias cajas | Debe Ventas 100.00 + 2.1.30 12.00 / Haber Clientes 112.00 |
| Venta de Q112.00 con devolución de Q33.60, factura de Q78.40 | Debe Ventas 70.00 + 2.1.30 8.40 / Haber Clientes 78.40 |
| Venta anterior a la inscripción | Debe Ventas **112.00** / Haber Clientes 112.00 (no había IVA pendiente) |

Corrija §3: «una factura por cada grupo» no sirve si la factura ya fue emitida; solo vale para las siguientes. En estos casos la auditoría no debe decir «es otra venta», sino «corresponde a ventas que no se pueden ligar».

**Entrega anotada después de la factura:** si es la misma venta, anularla y usar «Venta con factura». No ligarla.

## 6. Respuestas a las preguntas

| # | Respuesta |
|---|---|
| **1. Tolerancia** | **No Q0.05 por venta.** Con 50 ventas daría Q2.50, el IVA de unos Q23 exentos; con una sola venta puede faltar un centavo. Use la del Libro más un centavo por venta: **`max(5, líneas de la factura) + número de ventas`**, en centavos. Una venta: Q0.06; 50 ventas: Q0.55 (con hasta 5 líneas). Sobre eso, A4 |
| **2. Varios meses** | **Aceptar con aviso**, en el mes de la factura. No es lo que manda la ley: cada entrega debe su IVA en su mes [L]. El aviso debe traer **el IVA por mes de entrega** («enero Q12.00, febrero Q24.00») para rectificar. Si cruza de año, decirlo también para el ISR. Recomendar una factura por mes en adelante |
| **3. D4 sin venta ligada** | **Sí**, solo a un mes anterior, con motivo y auditoría, y con los avisos del §4 |
| **4. Otra caja** | Decide `seguridad`. Desde el control interno, de acuerdo: sin la pregunta se duplica el ingreso |
| **5. Días sin cliente** | De acuerdo con **31**; con cliente, sin límite. Las más viejas se buscan en «Elegir otras ventas» |
| **6. NIT en la factura y venta sin cliente** | **Sí**, sin cambiar la venta. Si es de contado, no toca Clientes |
| **7. Certificar una venta ya anotada** | **Aceptable dejarlo fuera.** «Anular y vender de nuevo», solo si la entrega fue **en el mismo mes**; si no, el ingreso cambia de mes. En otro mes: emitir en el portal y ligar |

**Nueva, para el representante del usuario**

8. ¿Entra ahora la factura diaria del pequeño contribuyente (A6)? **Recomiendo sí.** Ventas sin cliente, sin cargo, del **mismo día y caja**, cada una **menor de Q50**, con ese régimen en el mes. Se pregunta si la suma de las pendientes de ese día es exactamente el total. El tope de 50 ventas no alcanza para una tienda: sugiero 500 solo en este caso. Si se deja fuera, no debe trabajar así con datos reales ninguna tienda de pequeño contribuyente.

## 7. Pruebas que faltan

1. Pedido de contado con anticipo: traslada el cargo.
2. Ligar, anular y volver a ligar: saldo correcto en cada tramo, y con fecha de la SAT anterior al día en que se anotó.
3. Exenta sola; gravada más exenta; centavo de más y de menos.
4. Diferencia sobre la tolerancia: liga, partida a la vista y sin ingreso doble.
5. Servicio cobrado, sin cobrar y cobrado en parte, con factura en otro mes.
6. Mes del impuesto anterior al inicio: se rechaza.
7. Año cerrado: anular la factura no toca 3.1.07; anular después la venta, sí.
8. Con devolución previa: coincide por el neto y avisa.
9. Venta anterior a la apertura contable.
10. Factura diaria de pequeño contribuyente, si se acepta la pregunta 8.

## 8. Lo que está bien y no debe cambiar

- Una sola fuente: la partida sale de `documento_registrado` y se reversa por el mismo origen.
- Ligar y deshacer van juntos; no hay botón «Desligar».
- La venta ligada no se anula ni se devuelve sin tratar antes su factura.
- El cargo hereda el vencimiento más antiguo; un cobro anulado no revive; nunca se liga sola.
- D1-e no se une sin D1-b ni D1-d.

## 9. Fuentes y límites

- Ley del IVA art. 4, bienes y servicios: [Decreto 62-2001, Justia](https://guatemala.justia.com/nacionales/leyes/decreto-no-62-2001-nov-23-2001/gdoc).
- Ley del IVA art. 49, ventas menores de Q50: [Prensa Libre](https://www.prensalibre.com/?p=2048226), visto en el resumen del buscador; coincide con el dictamen del 2026-11-23 del repositorio. El art. 55 del reglamento no lo pude leer.
- Código Tributario arts. 85 num. 1 y 106: [Wikisource](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)).
- **Sin cotejar con el texto oficial vigente.** Hay reformas posteriores (Decreto 31-2024, entre otras) que no leí. Siguen pendientes de comparar en la SAT los arts. 4, 47 y 49 del IVA y el 85 y 106 del Código antes del primer cliente con datos reales.

**Certeza:** partidas, alta. A1 y A7, alta (código). A2, alta en el defecto; la forma de guardarlo es del arquitecto. Regla de servicios, alta con la reserva del texto vigente. Tolerancia, criterio profesional [O].


## Texto 3: diseño
# D1 con D4 (VCJ-9): ligar la factura con la venta ya anotada sin factura

Raíz: `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c`. Abreviaturas: `CXC` = `servidor/src/modulos/cuentas-por-cobrar`, `LV` = `servidor/src/modulos/libro-de-ventas`.

**Qué comprobé:** leí código y documentos. En la base de desarrollo solo conté filas: 0 en `regularizaciones`, 0 en `regularizacion_ventas` y 0 ventas de control. No corrí pruebas ni cambié archivos.

## 1. Conclusión

- **Un solo mecanismo, exigido por el servidor en los tres caminos.** Si hay una venta que puede ser la de la factura y nadie contestó, el registro se detiene y pregunta. Con «Sí», liga. Con «No, es otra venta», registra como hoy y deja constancia.
- **Las tablas ya existen** (`regularizaciones`, `regularizacion_ventas`) y nadie las escribe. El traslado de la deuda (`sustituyeCargos`) ya funciona del lado de la cartera, pero nadie lo envía y **no hay código para deshacerlo**.
- **La partida sale del mismo evento** `documento_registrado`. Así la reversa al anular sale por el mismo origen, sin regla nueva.
- **Certificar la misma venta de control no cabe sin complicar**; hay dos salidas manuales (§9).

**Cuatro hallazgos que cambian el trabajo:**
1. CARNICERIA dice de D4 que «el servidor ya lo admite», y es cierto a medias. `fechaDelImpuesto` existe en la solicitud interna, pero no en el esquema HTTP ni en la bandeja. Además, el check `documentos_periodo_es_el_mes_de_emision` solo admite otro mes si hay `modulo_de_origen`. **D4 necesita migración.**
2. Hoy `AnularPorAviso` rechaza anular una factura que sustituyó cargos (`CargoRegularizado`). Si se envía `sustituyeCargos` sin el deshacer, un error de captura no tendría salida. **Ligar y deshacer van juntos.**
3. Deshacer no es solo reactivar filas. Tres lecturas quedarían mal: `SIN_TRASLADAR` (`CXC/infraestructura/persistencia/saldos.sql.ts`), `quitadas` (`liberaciones-de-saldo.drizzle.ts`) y `documentoCuentaAlCorte` (§6).
4. Quien registra en el Libro puede no ver la venta, porque `ventas` tiene alcance por caja y, en la caja directa, por vendedor. Una búsqueda normal **callaría el aviso justo cuando hace falta**.

## 2. Cómo se busca y se pregunta

**Candidatas:** ventas `clase = 'control'` que cumplen todo esto:
- vigentes, entregadas, sin regularización vigente y sin devoluciones;
- del mismo cliente o sin cliente;
- mismo total exacto;
- fecha de entrega no posterior a la fecha de la factura.

Solo se busca para facturas. Notas, recibos y facturas especiales no preguntan.

**Solicitud** (campos opcionales y excluyentes):

| Campo | Significado |
|---|---|
| `ventasAnotadas: uuid[]` (1 a 50) | «Sí, es de estas ventas» |
| `esOtraVenta: true` | «No, es otra venta»; va a la auditoría |
| ninguno, con candidatas | 409 `factura_de_venta_anotada`; `detalles` trae hasta 10 ventas y cuántas más hay |
| ninguno, sin candidatas | registra como hoy |

| Camino | Qué cambia |
|---|---|
| A mano en el Libro | `POST` del documento con los campos nuevos; abre la ventana |
| Bandeja de DTE | respuestas por fila (`respuestas: [{ id, ventasAnotadas?, esOtraVenta? }]`). La fila sin respuesta queda pendiente y **las demás se registran** |
| «Venta con factura» | pregunta **antes** de mover inventario, caja o cartera. Con «Sí» no crea venta ni pide pago |

**Opciones para buscar**
- A. Consulta con el alcance del usuario: simple, pero calla lo que no ve.
- B. Función `security definer` con datos mínimos. **Recomendada**: tiene precedente en `lineas_sin_factura`. De una venta ajena a su caja devuelve solo número, fecha y total.

**Dos candidatas iguales** (dos ventas de Q112.00 el mismo día): se listan y se elige; nunca se liga sola.

## 3. Una factura para varias ventas

La ventana ofrece «Elegir otras ventas». Reglas:
- mismo cliente y misma caja (§3.7 del diseño de Ventas);
- suma igual al total exacto;
- **todas fiadas o mixtas, o todas de contado.** Una venta mixta ya crea cargo por el total, así que cuenta como fiada;
- sin cliente, una sola venta y de contado.

La pregunta automática solo busca **una** venta con el mismo total. Si el cliente tiene varias sin factura que no coinciden una a una, no se detiene el registro: el formulario muestra «Este cliente tiene 3 ventas sin factura. ¿Es de alguna?» con el enlace para elegirlas. Probar todas las combinaciones sería caro y daría falsos positivos.

**Grupo mezclado (contado y fiado):** se rechaza, porque el traslado exige que los cargos sumen el total de la factura. Salida: una factura por cada grupo, o asiento del contador.

## 4. Datos y migraciones

**Ventas y cobros** (sigue a la 0086)

`cuentas_por_cobrar.regularizaciones`:

| Columna | Cambio |
|---|---|
| `documento_de_libro_id` | nueva, `uuid null`; llave `(documento_de_libro_id, empresa_id)` → `libro_de_ventas.documentos` |
| `certificacion_id`, `origen_de_certificacion` | pasan a `null` |
| `forma_id`, `clase_de_forma` | pasan a `null`: la factura de afuera no tiene forma de venta |
| `numero`, `anio_de_numero` | siguen `not null`, con correlativo nuevo |

- Check: `num_nonnulls(certificacion_id, documento_de_libro_id) >= 1`. Certificación y su origen van juntos; forma y su clase, también.
- Único parcial en `documento_de_libro_id where estado = 'vigente'`, e índice completo sobre la llave.
- No uso `certificaciones_fel`: la de una regularización no se puede descartar, y un error de captura dejaría ocupada la autorización.

`cuentas_por_cobrar.documentos`: nueva `restituido_el date null`, el día en que el comprobante volvió a estar vigente. Check: exige `sustituido_el` y no puede ser anterior. Hay que revisar el check actual que ata `sustituido_*` al estado.

`regularizacion_ventas` no cambia de columnas. Su único parcial por `venta_id` ya impide ligar dos veces.

**RLS de ambas tablas:** sigue `politicaPorEmpresa()`. La de alcance por caja se separa en `_ver`, `_crear` y `_cambiar`:
- ver: quien ve la venta, incluido quien vendió en la caja directa (pendiente obligatorio de VCJ-9);
- crear y cambiar: quien registra o anula desde el Libro puede no tener la caja, así que las escribe una función.

**Funciones `security definer`:** empresa tomada de `app.empresa_id`, `search_path` terminado en `pg_temp`, `revoke execute … from public`, declaradas en `core/base-datos/ejecucion-de-funciones*.ts`.
- `ventas_por_ligar(p_cliente uuid, p_total numeric, p_fecha date)`: la búsqueda.
- `ventas_para_ligar(p_ids uuid[])`: bloquea las ventas en orden de id y devuelve lo necesario para validar y armar el evento.
- `guardar_regularizacion(…)` y `soltar_regularizacion(p_documento uuid)`: escriben las dos tablas.

Seguridad debe aprobar este punto. Alternativa: exigir acceso a la caja para ligar. Es más simple, pero obliga a que otra persona termine el registro.

**Libro de ventas** (sigue a la 0014), tabla `documentos`:
- `liga_ventas boolean not null default false`. Sirve para no salir «sin aclarar», para impedir la baja con Ventas apagado y para la ficha.
- `documentos_periodo_es_el_mes_de_emision`: admite además un mes **anterior** en facturas sin `modulo_de_origen`. Nunca uno posterior.

**Privilegios:** sumar lo nuevo a `RESTRICCIONES_DE_PRIVILEGIOS`: sin `delete`; en `regularizaciones`, actualizar solo la anulación.
**Auditoría permanente:** agregar `cuentas-por-cobrar.regularizaciones`.
**Datos existentes:** nada que convertir en desarrollo; falta comprobarlo en cualquier otra instalación.

## 5. Flujo, eventos y partidas

En la transacción del Libro:
1. Revisa el mes y arma el documento.
2. Revisa repetidos.
3. Pregunta a Ventas por el mediador si no vino respuesta.
4. Con «Sí», Ventas bloquea las ventas, valida y devuelve cargos y datos para el evento.
5. Guarda el documento con `liga_ventas`.
6. Lo envía a la cartera con `sustituyeCargos` si son fiadas; si son de contado, queda sin destino.
7. Guarda la regularización y la auditoría.
8. Publica `documento_registrado` con el campo opcional `regulariza`: por venta, régimen, IVA pendiente y si tuvo partida propia.

Con `regulariza`, Contabilidad no usa la regla normal (Clientes / Ventas + IVA). Fecha: la de la factura.

| Caso | Partida de la factura | Cómo queda |
|---|---|---|
| Contado Q112.00 | Debe 2.1.30 12.00 / Haber 2.1.13 12.00 | Ventas 100, débito 12, pendiente 0, Clientes 0 |
| Fiada Q112.00 | la misma | Ventas 100, débito 12, pendiente 0, Clientes 112 |
| Mixta Q112.00, Q50.00 pagados | la misma | Clientes 62; el pago pasa a la factura |
| Dos ventas de Q50.00, factura de Q100.00 | Debe 2.1.30 10.72 / Haber 2.1.13 10.71 / Haber Ventas 0.01 | pendiente 0 |
| Pequeño contribuyente u otro régimen sin IVA separado | ninguna | el ingreso ya estaba completo |
| Entrega en diciembre, factura en enero | la misma, con fecha de enero | el ingreso se queda en diciembre; no se usa 3.1.07 |
| Anular la factura | reversa 12.00 / 12.00 | la venta vuelve a «sin factura» |

Hoy el mismo caso queda en Ventas 200, débito 12, pendiente 12 y Clientes 112 (contado) o 224 (fiada).

- **Diferencia de IVA:** si pasa de la tolerancia (pregunta 1), no es redondeo sino gravado contra exento o cambio de régimen. Se rechaza.
- **Venta que nunca tuvo partida** (combo, algunas con tarjeta, servicio gravado al crédito): la liga vale, pero la partida queda «con error» y explicada. Debitar 2.1.30 dejaría un saldo falso.

## 6. Cartera

**Ligar:** usa el traslado actual. Le faltan dos cosas:
- bloquear los cobros por id **antes** que los cargos y volver a leer;
- rechazar una factura anterior a los comprobantes.

**Deshacer** (nuevo, dentro de `AnularPorAviso`, en lugar de `CargoRegularizado`):
1. Bloquea cobros y luego cargos.
2. Rechaza si la factura tiene cobros, notas, retenciones, ajustes o castigos **propios**, es decir, no trasladados. Dice cuál quitar.
3. Reactiva la aplicación o el ajuste original **solo si su copia sigue vigente**. Si el cobro se anuló después de ligar, no revive.
4. Desactiva las copias, deja vigente el comprobante con `restituido_el` y anula el cargo de la factura.

**Lecturas por corregir:**
- `SIN_TRASLADAR`: hoy basta que exista una copia, aunque ya no valga. Tras deshacer, el abono parecería libre y **se podría usar dos veces**. La copia debe contar solo si está vigente al corte.
- `quitadas`: la copia desactivada al deshacer no libera dinero. Se excluye si su original está vigente.
- `documentoCuentaAlCorte`: el comprobante no cuenta entre `sustituido_el` y `restituido_el`. Sin esto, un corte intermedio suma comprobante y factura.
- Revisar además `cargos-en-mora.sql.ts`, `pares-entre-clases.sql.ts` y `anulacion-de-cobros.drizzle.ts`, que siguen la misma cadena.

## 7. Anular, devolver y desligar

| Situación | Resultado |
|---|---|
| Anular una venta ligada | ya se rechaza; el mensaje dirá «Anule primero la factura A-123 en el Libro de ventas» |
| Devolver una venta ligada | ya se rechaza, con el mismo mensaje. Devolución parcial: nota de crédito en el Libro y ajuste de inventario a mano |
| Ligada por error | anular la factura por `error_de_captura` y registrarla bien; el número queda libre |
| Factura anulada en la SAT | se anula en el Libro y la venta vuelve a «sin factura» |
| Eliminar un documento ligado | se rechaza y pide anularlo, para conservar el rastro |
| Factura ya registrada sin ligar | anularla por error de captura y registrarla de nuevo, ligada |

No propongo un botón «Desligar»: dejaría una factura viva que habría que asentar de otra forma.

## 8. Meses y D4

- **Campo «Mes del impuesto»**, solo si la factura es de un mes posterior a la entrega. Propone el mes de la entrega, según la regla del contador, y deja elegir el de la factura. Sin venta ligada, está en «Más datos».
- **Ventas ligadas de varios meses:** un documento tiene un solo período. Propongo el mes de la factura, con aviso (pregunta 2).
- **Mes del IVA ya declarado:** sigue el control actual (`PeriodoDeclarado`, con motivo para quien tiene permiso). El aviso dice que el contador revisa la rectificación.
- **Mes contable cerrado:** la partida lleva la fecha de la factura y no toca el mes de la entrega. Si el cerrado es el de la factura, rige el tratamiento actual de hechos en mes cerrado.
- **Otro año:** igual. Solo si la venta nunca se asentó, el contador usa 3.1.07 a mano.

## 9. Certificar una venta anotada sin factura

**No se incluye.** Los checks de `ventas` fijan `estado_fiscal = 'no_aplica'` en control, y el certificador solo toma ventas `por_certificar`. Habría que resolver también rechazo, contingencia, anulación y sustitución.

Salidas:
- emitirla en el portal de la SAT y ligarla al registrarla;
- con el mes abierto, anular la venta y venderla de nuevo con certificador.

## 10. Módulos apagados

| Apagado | Qué pasa |
|---|---|
| Contabilidad | se liga igual, sin partida |
| Ventas y cobros | el Libro no pregunta ni liga. Un documento con `liga_ventas` no se anula: «Active Ventas y cobros para anularla» |
| Libro de ventas | no se ofrece registrar la factura ni «Venta con factura» |
| Cartera (función) | se ligan las de contado; las fiadas piden encenderla |
| Inventarios | sin efecto: ligar nunca mueve existencias |

## 11. Permisos, auditoría y doble envío

| Acción | Permiso |
|---|---|
| Ligar o contestar en el Libro y la bandeja | `libro-de-ventas.documentos.crear` |
| «Registrar su factura» desde la venta | `cuentas-por-cobrar.regularizaciones.crear` (ya declarado) |
| «Venta con factura», respuesta «Sí» | `cuentas-por-cobrar.dte.transcribir` (ya lo exige la ruta) |
| Anular | `libro-de-ventas.documentos.anular` |
| Ver la liga en la venta | quien puede ver la venta |

No hace falta migración de permisos.

**Auditoría:** ligar y soltar en `cuentas-por-cobrar.regularizaciones` (ventas, factura y montos); «es otra venta», con las candidatas mostradas, en `libro-de-ventas.documentos`; cargos y ajustes, como ya lo hace el traslado, también al deshacer.

**Doble envío:** lo cubren el único de número y autorización del Libro, el único parcial de la venta y el bloqueo en orden. El segundo recibe `documento_repetido` o `venta_regularizada`. La ruta nueva lleva `claveDeIdempotencia` y responde lo ya guardado.

**Ruta nueva:** `POST /cuentas-por-cobrar/regularizaciones`, con los datos de la factura y las ventas. Los renglones salen de las ventas.

**Excel:** sin importación. La liga se ve en el reporte «Ventas de control», que ya dice «Regularizada»; agregar el número de factura.

## 12. Pantallas a 390 px

- **Ventana «¿Es la factura de la venta n.º 123?»** Tarjeta con número, fecha, cliente, total y «De contado» o «Fiada». Botones a lo ancho: «Sí, es la misma venta», «No, es otra venta» y «Elegir otras ventas». Ninguno viene elegido. Con varias candidatas: lista de una sola elección. Cerrar no pierde lo escrito.
- **Elegir otras ventas:** casillas, con «Suma Q100.00 de Q150.00» fija abajo. «Ligar» se activa al cuadrar.
- **Bandeja:** en los resultados, grupo «Falta contestar» con los botones por fila. Sin «Sí a todas».
- **Venta con factura:** con «Sí» dice «La mercadería y el pago ya se anotaron; no se vuelven a registrar» y lleva a la ficha de la venta.
- **Ficha de la venta:** «Registrar su factura» o «Factura A-123», con enlace si tiene permiso. **Ficha del documento:** «Ventas que cubre».
- Se retira `cliente/src/modulos/core/componentes/AvisoDeVentaYaAnotada.vue` de sus tres pantallas.

## 13. Pruebas

**Ligar**
1. Por cada camino: candidata sin respuesta da 409 y no guarda nada.
2. «Sí» de contado, fiada y mixta: saldos y partidas del §5.
3. «Venta con factura» con «Sí»: existencias, caja y número de ventas no cambian.
4. «No»: registra como hoy y queda en la auditoría.
5. Bandeja de tres filas, una con candidata: dos registradas y una por contestar.
6. Dos ventas: suma exacta pasa; no exacta, otra caja, otro cliente o grupo mezclado se rechaza.
7. No son candidatas: anulada, sin entregar, devuelta, ya ligada o posterior a la factura.
8. Usuario sin acceso a la caja: recibe la pregunta con datos mínimos. Otra empresa: nunca.
9. Dos registros simultáneos de la misma venta: uno solo liga. Reintento con la misma clave: misma respuesta.
10. Cobro simultáneo con la liga: sin interbloqueo y con saldo correcto.

**Contabilidad y meses**

11. Otro régimen: sin partida. Centavos: a Ventas. Diferencia mayor: se rechaza.
12. Venta sin partida propia: error explicado.
13. Otro mes y otro año: ingreso en su mes, IVA en el período elegido, sin 3.1.07.
14. Mes declarado, mes cerrado y período posterior.

**Deshacer**

15. Anular de contado y fiada: todo queda como antes de ligar; volver a ligar funciona.
16. Con cobro propio de la factura: se rechaza.
17. Cobro anulado después de ligar: no revive.
18. Abono trasladado y deshecho: no aparece libre.
19. Saldo a una fecha antes, durante y después de la liga: nunca se duplica y cuadra con Clientes.
20. Eliminar se rechaza; anular y devolver la venta ligada nombran la factura.

**Lo demás**

21. Cada módulo apagado del §10.
22. Permisos, RLS, `execute` de las funciones y que el ligado no salga «sin aclarar».
23. Cliente: lógica de la ventana, suma y respuestas por fila. Recorrido a 390 px.

`servidor/src/pruebas-api/cuentas-por-cobrar-traslado-de-deuda.api.prueba.ts` simula el envío y espera `cargo_regularizado`: hay que reescribirla.

## 14. Pasos (un commit cada uno; se unen juntos)

1. **D1-a** Migraciones, funciones, RLS y privilegios.
2. **D1-b** Cartera: orden de bloqueos, deshacer y las tres lecturas del §6.
3. **D1-c** Ventas: buscar, validar, ligar y soltar por el mediador; mensajes de anular y devolver.
4. **D1-d** Contabilidad: regla con `regulariza`. Va antes de que alguien envíe el campo.
5. **D1-e** Libro: pregunta, liga, anulación, bandeja y D4.
6. **D1-f** «Venta con factura» y ruta desde la ficha de la venta.
7. **D1-g** Pantallas y retiro del aviso actual.
8. **D1-h** Recorrido, guías y documentos (corregir lo de D4 en CARNICERIA).

Después de D1-a, D1-b y D1-d pueden ir en paralelo. **No conviene unir D1-e sin D1-b y D1-d:** ligaría sin poder anular, o duplicaría el ingreso. Lo más delicado es D1-b; pide la revisión más estricta.

## 15. Casos raros con salida manual (solo anotar)

- Grupo mezclado, varias cajas o varias ventas sin cliente (incluida la factura diaria de pequeño contribuyente).
- Venta con devolución o castigo, anterior a la inscripción, o de antes de un cambio de régimen.
- Factura anterior a la entrega (el anticipo facturado), por total distinto o en otra moneda.
- Venta fiada a un cliente y factura a nombre de otro: corregir antes el cliente.
- Cliente agente de retención en venta de contado: la retención esperada se quita en el Libro.
- Facturas ya duplicadas y corregidas con asiento manual: revertir ese asiento antes de volver a registrar.

## 16. Preguntas

**Al contador**
1. ¿Qué diferencia de IVA se acepta como redondeo? Recomiendo hasta Q0.05 por venta ligada.
2. Una factura para ventas de varios meses: ¿el IVA va al mes de la factura con aviso, o se exige una factura por mes? Recomiendo lo primero.
3. ¿Puede D4 usarse en una factura sin venta ligada? Recomiendo sí, solo hacia un mes anterior y con motivo.

**A seguridad**

4. ¿Se aprueba que quien registra en el Libro vea número, fecha y total de una venta de otra caja, y que pueda ligarla por función? Recomiendo sí.

**Al representante del usuario** (después de las anteriores)

5. Ventas sin cliente: ¿hasta cuántos días atrás se pregunta? Recomiendo 31, porque los totales iguales se repiten mucho en mostrador. Con cliente, sin límite.
6. Si la factura trae NIT y la venta de contado no tenía cliente, ¿se liga sin cambiar la venta? Recomiendo sí.
7. ¿Se acepta que certificar una venta ya anotada quede fuera, con las dos salidas del §9? Recomiendo sí.

## Lo que quedó anotado al aprobar (2027-01-01)

### VCJ-9-A

- Pendiente: No unir a main sin D1-g: el servidor ya responde 409 factura_de_venta_anotada y pide motivo del mes anterior, y las pantallas actuales no saben contestar
- Pendiente: Aprobación de seguridad de las funciones security definer nuevas (ventas_por_ligar, ventas_del_dia_sin_factura, ventas_para_ligar, guardar_regularizacion, soltar_regularizacion); no consta ninguna revisión
- Pendiente: Los tramos de sustitución (A2) no pasaron por arquitecto-de-datos
- Pendiente: Revisión estricta de D1-b: traslado, deshacer y cortes de saldo y estado de cuenta
- Pendiente: Pantallas D1-g (incluye retirar AvisoDeVentaYaAnotada.vue), recorrido y guías D1-h, y factura diaria de pequeño contribuyente con el botón en la ficha D1-i
- Pendiente: El aviso de ventas del día cuenta todas las ventas sin cliente ni factura: falta el parámetro de ley de Q50 con vigencia y el tope de 500 ventas
- Pendiente: El mensaje al devolver una venta ligada no nombra la factura
- Pendiente: Falta el número de factura en el reporte Ventas de control y en la ficha de la venta, y «Ventas que cubre» en la ficha del documento
- Pendiente: Reintentar «Venta con factura» con «sí» ya guardada responde que la venta está ligada, no la respuesta anterior
- Pendiente: Pruebas de API que faltan: bandeja de varias filas, dos registros a la vez, otra empresa y usuario sin caja, saldo antes, durante y después de deshacer un traslado, y módulos apagados
- Pendiente: Que el contador coteje los artículos citados y la guía (avisos de apertura e IVA ya pagado)
- Pendiente: El coordinador puede borrar las bases del prefijo t_vcj9
- Pendiente: El enlace .env creado en la raíz del worktree apunta al de union-c y no está versionado
- Pendiente: En la suite que se lanzó por error (incompleta) fallaron 4 pruebas en archivos que esta corrección no tocó: 1 en servidor/src/modulos/inventarios/infraestructura/persistencia/catalogos.prueba.ts («la auditoría permanente de los recursos del diseño cita la ley») y 3 en servidor/src/pruebas-api/produccion-reporte-de-rendimiento.api.prueba.ts. No investigué la causa; conviene revisarlas al integrar.
- Pendiente: La pantalla de «Venta con factura» todavía no envía ventasAnotadas ni esOtraVenta (no hay referencias en cliente/src). Cuando se programe, debe manejar la respuesta `sinAcceso: true` (mostrar el número y no abrir la ficha de la venta).
- Pendiente: Por lectura del código, sin probarlo: reintentar el mismo envío de una liga desde «Venta con factura» (respuesta perdida) no se reconoce por la clave de idempotencia, porque no se crea venta; respondería un error en vez del resultado anterior. No estaba en los hallazgos.
- Pendiente: Las bases de prueba con prefijo t_vcj9 quedan para que las borre el coordinador.
- Alcance: revisión leyendo el código, sin correr pruebas. Los hallazgos 1 y 3 son el mismo defecto. Los cinco quedaron corregidos en su causa y cada uno tiene una prueba que, leída contra el código, fallaría sin el arreglo.
- Comprobado, venta de otra caja (hallazgos 1 y 3): la liga ya no relee con RLS una venta que el usuario no ve; responde número, id y documento con `sinAcceso`. La prueba de API usa un usuario sin esa caja, de contado y fiada. Contado de Q112.00: una sola venta, caja 112, ventas 100, IVA débito 12, pendiente 0 y una sola salida de bodega.
- Comprobado, combo (hallazgo 2): un combo de Q112.00 con componentes de Q70.00 y Q42.00 arma una factura de Q112.00, no de Q224.00. El IVA pendiente sale Q12.00 en el aviso del Libro y en el texto para el contador. El hecho sigue a la vista, sin partida automática, como pide el dictamen §3. Hay una prueba en cada uno de los tres cálculos.
- Comprobado, «es otra venta» (hallazgo 4): `esOtraVenta` llega al Libro desde «Venta con factura». Al cerrar se busca antes de guardar la venta nueva, así que la auditoría nombra solo las ya anotadas. Hay prueba de API.
- Comprobado, anulación de la SAT (hallazgo 5): «Reflejar anulación de la SAT» rechaza la factura con ventas ligadas y no deja anulación a medias. Hay prueba unitaria.
- Comprobado, partidas: dos ventas de Q50.00 con factura de Q100.00 dan Debe 2.1.30 10.72 / Haber 2.1.13 10.71 + Haber Ventas 0.01. Un centavo de más se carga a Ventas. Solo exenta: sin partida. Diferencia sobre la tolerancia, tarjeta o combo: a la vista, sin segundo ingreso. Fiada: el comprobante queda sustituido por la factura y vuelve a estar vigente al anularla.
- En `liga-desde-la-venta.ts`, `lineasDe` no quita los grupos de concepto y clase fiscal que suman Q0.00 (por ejemplo, un regalo con concepto propio). Si el Libro exige montos positivos por línea, rechazaría el «sí» desde «Venta con factura»; desde el Libro se puede ligar. No comprobé si una venta admite esa línea. Conviene dejar fuera los grupos en cero.
- En «Venta con factura», si se envía `fechaDelImpuesto` o `motivoDelImpuesto` sin ligar (por ejemplo, con «es otra venta»), el servidor los acepta y no los usa: la factura queda en el mes de su emisión sin aviso. Conviene rechazarlos o decirlo.
- Reintento tras ligar con «sí» desde «Venta con factura»: si se perdió la respuesta y se reenvía la misma clave, responde que la venta ya está ligada en vez de devolver el resultado. No duplica nada, pero el mensaje confunde.
- La pantalla debe manejar la respuesta `sinAcceso: true`, que trae solo id, número, documento y avisos. No encontré en el cliente quien la lea: hay que cubrirla en el paso del cliente antes de ofrecer el «sí».
- Resuelto, venta de otra caja (los dos hallazgos): `LigaDesdeLaVenta.ligar` consulta `ligas.visibles` y, si quien factura no ve la venta, responde solo id, número, documento y `sinAcceso`, sin pasar por `consultas.obtener`. La prueba por API con Sofía en otra caja, de contado y fiada, daría 404 sin el arreglo. Solo leí las pruebas, no las corrí.
- Resuelto, combo: `lineasDe`, `ivaPendienteDe` y `ivaPendiente` dejan fuera la línea `combo`. Hay una prueba para cada uno de los tres cálculos, y las tres fallarían sin el arreglo.
- Resuelto, «es otra venta» desde «Venta con factura»: `anotarEnElLibro` pasa `esOtraVenta`. El libro vuelve a buscar las candidatas antes de guardar la venta nueva, que además es formal, así que no se cuenta a sí misma. La prueba por API lee `core.auditoria` y fallaría sin el arreglo.
- Resuelto, «Reflejar anulación de la SAT»: rechaza con `liga_no_valida` si `hechos.ligaVentas`, con el documento ya bloqueado y antes de escribir nada. La prueba liga, apaga el módulo y comprueba el rechazo y que no queda auditoría de anulación; fallaría sin el arreglo.
- En «Venta con factura» con `esOtraVenta`, o sin ventas candidatas, `fechaDelImpuesto` y `motivoDelImpuesto` se aceptan en el esquema pero `anotarEnElLibro` no los pasa al libro: se ignoran sin avisar y la factura queda en el mes de su emisión. Conviene rechazarlos o decirlo (servidor/src/modulos/cuentas-por-cobrar/aplicacion/apoyo/ventas/con-factura/registrar-factura-de-la-venta.ts).
- Reintentar «Venta con factura» con «sí» después de guardada responde que la venta ya está ligada, no la respuesta original. No duplica nada y ya está anotado en VCJ-9.md.
- La respuesta con `sinAcceso` no trae `lineas`, `pagos` ni `recibos`: la pantalla de VCJ-9-B debe tratarla aparte y no llevar a la ficha de la venta, que daría 404.
- La prueba por API de la caja ajena no cubre la caja directa vendida por otra persona. El arreglo usa la misma lectura con RLS de `ventas`, así que también la cubre, pero sin prueba propia.

### VCJ-9-B

- Pendiente: Antes de unir: seguridad no ha aprobado las funciones security definer nuevas de VCJ-9-A, y los tramos no pasaron por arquitecto-de-datos.
- Pendiente: La ventana «Contestar» de la bandeja de la SAT no se recorrió en el navegador (pide un archivo de la SAT).
- Pendiente: En «Elegir otras ventas», marcar fiadas y de contado deja «Ligar» activo; el servidor lo rechaza con su mensaje.
- Pendiente: Falta el número de la factura en el reporte «Ventas de control».
- Pendiente: D1-i: factura diaria de pequeño contribuyente y «Registrar su factura» desde la ficha de la venta.
- Pendiente: El aviso de las ventas del día no tiene aún el parámetro de ley de Q50 con vigencia ni el tope de 500 ventas.
- Pendiente: La devolución de una venta ligada se rechaza sin nombrar la factura, y reintentar «Venta con factura» con «sí» ya guardada responde que está ligada.
- Pendiente: Faltan pruebas de API: bandeja de varias filas, dos registros a la vez, otra empresa, usuario sin caja y saldo a una fecha alrededor de un traslado deshecho.
- Pendiente: El contador debe cotejar los artículos citados y revisar el texto nuevo del punto 16 de la hoja de firma y de la guía de la finca; se regeneraron las plantillas .xlsx, que pueden chocar al unir si otra rama las cambió.
- Pendiente: Preguntar a la finca si está inscrita en el IVA y su régimen, cada cuánto factura y si junta entregas fiadas y pagadas.
- Pendiente: `seguridad` debe revisar `ventas_por_ligar` con su cambio de la migración 0090, junto con las funciones de VCJ-9-A que ya estaban pendientes de aprobar.
- Pendiente: Con más de 100 ventas para elegir, las más antiguas sin cliente no aparecen en la lista; la pantalla dice cuántas faltan y pide avisar al contador. Si hiciera falta ligarlas, habría que agregar un buscador o un filtro por fecha, que no está planificado.
- Pendiente: El servidor sigue leyendo de la base todas las ventas halladas antes de recortar la lista a 100; el tope solo limita lo que baja al navegador.
- Los dos hallazgos quedaron corregidos en su causa. (1) El servidor marca `del_cliente` (migración 0090) y cuenta solo las ventas del cliente que se pueden ligar. Las dos pantallas usan ese número y la lista tiene tope de 100. Lo cubren la prueba unitaria del caso de uso, una prueba por la API con una venta de mostrador y una prueba de cada composable. (2) `no()` solo registra si `conPregunta`; desde el aviso cierra la ventana, y usar-pregunta-de-venta.prueba.ts fallaría sin el arreglo. Revisado leyendo el código; no se corrieron pruebas.
- servidor/src/modulos/cuentas-por-cobrar/aplicacion/casos-uso/ligas/buscar-ventas-por-ligar.ts: el tope de 100 se aplica en memoria. La función sigue leyendo todas las ventas sin cliente de la historia, y `visibles` manda un parámetro por venta en `inArray`, cada vez que cambia el cliente o la fecha. Con muchos miles de ventas de mostrador será lento, y pasadas unas 65,000 la consulta fallaría. Conviene pasar los ids como un solo arreglo y limitar en SQL las ventas sin cliente, o pedir solo el conteo para el aviso.
- «Ligar con las elegidas» desde el aviso manda `tipoConfirmado: true` si el tipo no es del régimen, sin pasar por la confirmación del tipo (usar-envio-del-documento.ts `contestar` y usar-liga-en-el-formulario.ts `donde`). El usuario sí pulsó registrar la liga y el aviso del tipo está en el formulario, pero nadie lo confirmó.
- cliente/src/modulos/core/composables/usar-pregunta-de-venta.ts: si falla la búsqueda al pulsar «Elegir las ventas» desde el aviso, el error se guarda en `error`, que solo se muestra dentro de la ventana. Como esta no se abre, el botón parece no hacer nada.
- cliente/src/modulos/cuentas-por-cobrar/composables/venta-con-factura/usar-liga-de-la-venta.ts: la respuesta «es otra venta» se olvida al cambiar el número o el cliente, pero no al cambiar el total o la fecha. Si el primer envío falla y se corrige el total, ya no se pregunta por una venta que cuadre con el nuevo.
- En los dos `usarVentasDelCliente` solo se descarta la respuesta atrasada si cambió el cliente. Si cambia la fecha (o el tipo, en el Libro), una respuesta vieja puede pisar a la nueva y el número del aviso queda desactualizado.
- Ya anotado en VCJ-9.md: la función `ventas_por_ligar` cambió en la 0090 y falta que `seguridad` apruebe las funciones `security definer` antes de unir a `main`. En la lectura conserva el filtro por empresa, el `search_path`, el `revoke` a `public` y el `grant` a `arrancar_app`.
- Ya anotado en VCJ-9.md: la ventana «Contestar» de la bandeja de la SAT no se recorrió en el navegador. Además, marcar juntas ventas fiadas y de contado deja el botón activo y es el servidor quien lo rechaza.

### VCJ-9-C

- Pendiente: seguridad: revisar la nueva firma de ventas_por_ligar y aceptar que el límite cuente solo los intentos que no guardaron
- Pendiente: arquitecto-de-datos: revisar las correcciones y las migraciones 0091 y 0092
- Pendiente: representante-del-usuario: confirmar que se calle el monto del día (matiza su decisión 8), el motivo genérico para la venta de otra caja y los 30 por minuto
- Pendiente: contador-guatemala: en un período traslapado, cartera y contabilidad deben cuadrar en total, pero el reparto entre control y formal puede diferir
- Pendiente: Opcionales no hechos: el límite en las consultas de ventas por ligar (O5), quitar dos valores por omisión, tomar hasta y anulado_en del mismo instante, y dineroAFavor de movimientos anteriores al inicio, que suma original y copias
- Pendiente: Posible bloqueo cruzado, anterior a este paso, entre anular una factura y quitar una aplicación
- Pendiente: Sigue pendiente de antes: pruebas por API con módulos apagados, el parámetro de Q50 y el tope de 500 del aviso diario, y recorrer en el navegador la ventana Contestar de la bandeja; las pantallas corregidas ahora tampoco se recorrieron en el navegador
- Alcance: revisión estática de 76b8485f0. No corrí pruebas ni ataqué la base; la suite en verde debe confirmarla el coordinador al integrar. A la rama solo le falta un commit de documentos de union-c (48616edb2); las migraciones 0087 a 0092 de Cuentas por cobrar y la 0015 del Libro no chocan con union-c.
- Resuelto en su causa y con prueba: C1 (repetido antes de la pregunta y un solo contador para las dos rutas, con 429 y auditoría), C2, C3, C4 y C5; y los cinco puntos de datos: entrada = fin del último tramo, nota, ajuste, liberación y búsqueda con tope. `religar-deuda.prueba.ts` compara cartera y estado de cuenta en 9 cortes, con la segunda factura anterior y posterior a la anulación, y la última liberación. El punto 5 no tiene prueba con volumen: se comprobó por lectura.
- Firma nueva `ventas_por_ligar(uuid,numeric,date,integer,integer)`: aprobada. Conserva search_path fijo, filtro por app.empresa_id, REVOKE a PUBLIC, GRANT solo a arrancar_app y declaración en ejecucion-de-funciones.ts. Aplica el alcance por caja antes del tope. `ventas_para_ligar` devuelve además `ligadaA`, que solo se usa por dentro y no sale en la respuesta.
- Se acepta que el límite de 30 por minuto cuente solo lo que no se guarda: cada acierto responde 409 y cuenta; cada fallo válido deja una factura guardada con su rastro. La frase «tantear nunca guarda» de VCJ-9.md no es exacta: conviene corregirla.
- La bandeja de la SAT (20 solicitudes de 100 filas por minuto) no suma al contador compartido. Con un Excel fabricado y filas que fallen después de la pregunta se podrían tantear totales. Deja rastro porque exige importar el archivo. Recomendación: sumar al mismo contador las filas que respondan `factura_de_venta_anotada`.
- servidor/src/modulos/core/compartido/composicion/limite-de-registros-de-facturas.ts, `descontar`: si la solicitud tarda más de un minuto y otra ya depuró la lista, `indexOf` da -1 y `splice(-1, 1)` borra el intento más reciente, que es de otra solicitud. Falta comprobar que el índice sea 0 o mayor.
- Al ligar una sola venta de otra caja, los mensajes del mes del impuesto («Un servicio sin cobrar completo…», «Si ya cobró completo el servicio…») dejan ver que lleva servicios y que tiene saldo. Exige conocer su id y que coincida el total. Se puede dar un texto genérico cuando la venta es `oculta`.
- Sigue pendiente O5: `GET …/documentos/ventas-por-ligar` y `GET …/ventas/por-ligar` no tienen límite. Ahora `enOtraCaja` solo cuenta las del cliente pedido, así que revela menos que antes.
- El tope de la búsqueda (`p_maximo`), el índice y el alcance de caja antes del tope no tienen una prueba contra PostgreSQL con más de 101 ventas de mostrador de otras cajas; solo se prueba el tope con un doble. Conviene agregarla.
- En `ventas-pagadas-antes-del-inicio.sql.ts` se sigue usando `fecha_emision` y no el día de entrada: una factura que volvió a ligar, ya pagada, podría contarse además de su comprobante en la revisión al cambiar la fecha de inicio. Solo afecta ese conteo.
- Falta la confirmación del representante del usuario sobre callar el monto del día (matiza su decisión 8), el motivo genérico de otra caja y los 30 por minuto. Ya está anotado en VCJ-9.md. El código quedó en la opción más restrictiva, así que no frena la unión.
- Para el contador: el reparto entre control y formal en el tramo encimado, si la partida de la segunda factura lleva su fecha de emisión. Ya está anotado en VCJ-9.md.
- Alcance: revisión por lectura, sin correr pruebas. Las cinco correcciones de datos están en su causa. Los puntos 2, 3 y 4 quedan cubiertos por religar-deuda.prueba.ts (ligar, soltar, ligar, soltar; F2 anterior y posterior; recibo, nota y ajuste; 9 cortes; última liberación). C1 a C5 de seguridad también están hechas y con prueba.
- Punto 1 (deuda contada dos veces): el código es correcto, pero ninguna prueba cubre el cableado real. religar-deuda.prueba.ts vuelve a escribir la regla en su ayudante `ligar` (fin > fecha ? fin : undefined) y en traslado-de-la-deuda.prueba.ts `finDelUltimoTramo` siempre da null. Si se quita el cálculo de `entrada` en TrasladoDeLaDeuda.preparar, o `ingresadoEl` en recibir-documento.ts:141, ninguna prueba falla. Conviene sumar un caso unitario con un tramo terminado después de la emisión, que espere ingresadoEl y sustituidoEl iguales a ese día.
- Punto 5 (búsqueda): la función SQL nueva no tiene prueba propia de lo que cambió: que el alcance de caja va antes del tope (101 ventas de mostrador de otra caja no esconden las del usuario) ni que `visibles` admite muchos ids en un solo parámetro. Las pruebas del tope usan dobles.
- El índice ventas_sin_cliente_por_ligar_idx va ascendente y no `desc` como lo pidió datos. Sirve igual, porque PostgreSQL lo recorre al revés (las dos columnas cambian de sentido juntas).
- La firma nueva ventas_por_ligar(uuid,numeric,date,integer,integer) y el límite que solo cuenta intentos sin guardar (se aparta de lo pedido en C1) necesitan el visto bueno de `seguridad`. Está anotado en restos/VCJ-9.md. Por lectura no encontré cómo tantear totales sin gastar un intento o dejar una factura guardada.
- El representante del usuario debe confirmar que se calle el monto del día, el motivo genérico `otra_caja` y los 30 intentos por minuto; ya está anotado en restos.
- En el Libro de ventas, reenviar un «sí» ya guardado responde «ya está ligada a otra factura» y no «documento repetido», porque `liga.preparar` corre antes de buscar el repetido. No duplica nada; solo confunde el mensaje. Lo pedido era solo para «Venta con factura», y allí está bien.
- Comentarios viejos sobre ingresadoEl: documentos-de-cartera.tablas.ts:58 y puertos-de-documentos.ts:26 todavía dicen que es solo del origen `sin_auxiliar`. El de sustituciones-anuladas.tablas.ts dice que `desde` es la emisión de la factura y ahora es su día de entrada.
- La factura que vuelve a ligar muestra «Ingresado a la cartera: el …» en su ficha (detalles-de-documento.ts:43). Es cierto, pero puede extrañar a quien no sabe del tramo anterior.
- La unión con union-c es limpia: a la rama solo le falta el último commit, que toca docs/DONDE-QUEDAMOS.md. Journal y snapshots 0087 a 0092 van en cadena y en orden. Al unir, comprobar que nadie más haya tomado 0087 a 0092 de Cuentas por cobrar ni 0015 de Libro de ventas.
- Siguen anotados como opcionales: límite en las consultas de ventas por ligar (O5), posible traba mutua anterior a este paso, valores por omisión de clase_de_forma y origen_de_certificacion, `hasta` y `anulado_en` del mismo instante, dineroAFavor, y que el contador revise el reparto entre control y formal en el período traslapado.

