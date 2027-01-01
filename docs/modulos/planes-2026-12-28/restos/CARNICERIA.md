# Carnicería: recorrido de PRO-8g y sus correcciones (CARN-C)

## 1. El recorrido (2026-12-31 y 01-01-2027)

Carnicería El Potrerito de ejemplo, a 390 px, con la dueña, quien corta y la cajera. **El día completo se puede hacer y
las cifras revisadas cuadran:** canal Q9,676.80 con IVA, Q8,640.00 en bodega y los cortes suman Q8,640.00; 2.5 lb de
costilla más «deme Q25» = Q85.00 y arqueo Q465.00; merma al 2 % y 1.5 % de lo vendido; con Contabilidad encendida, las
88 partidas revisadas cuadran y el inventario contable a diciembre es igual al kardex (Q12,156.63). Los minutos son
estimados a partir de toques y campos; no se midió a una persona.

| Paso | Resultado | Minutos |
|---|---|---|
| Cargar la carnicería de ejemplo | Bien; la comprobación pasa sin diferencias | — |
| Comprar una canal y recibirla | Bien; pide confirmar antes de recibir | 3 a 4 |
| Despiezar la res con 2 lb de molida dañada (corte) | Bien: quien corta no ve costos y el doble toque no duplica; 94.79 % | 2 |
| Aprobar la pérdida y ver el costo | Bien | 1 |
| Molida y chicharrón | Bien; el ejemplo no trae receta para moler | 1 |
| Vender por libra y «deme Q25» | Bien | 1 (más 0.5 del turno) |
| Vender al crédito | Solo la dueña: a la cajera no se le ofrece | 1 |
| Contar la vitrina y ver separada la merma | Bien: conteo a ciegas | 2 a 3 |
| Aprobar el conteo | Bien: «IVA por confirmar» y «Requiere factura» | 0.5 |
| Registrar un dictamen con PDF y anularlo | Bien | 4 |
| Volver a calcular la merma | Bien | 0.5 |
| Completar el acta | Bien: pasa a «IVA: con acta» | 1 |
| Corregir un peso mal escrito | Sin ventas, bien; con algo vendido, ver hallazgo | 2 |
| Faltantes, ajustes y rendimiento | Cargan sin desborde; un decimal no coincide con la ficha | 2 |
| Imprimir y Excel | Los tres Excel bajan; impresión solo en vista previa | 1 |
| Cerrar turno con arqueo | Bien | 2 |
| Cerrar el mes, reabrirlo y probar sobre mes cerrado | Bien | 1 |
| Sin dictamen vigente | Bien: dice que no se separó | 3 |
| Módulos apagados (Libro de ventas, Cuentas por pagar, Libro de compras, Ventas y cobros, Producción) | Bien en prueba corta | — |
| Bancos apagado | No se pudo: lo impide la caja, con mensaje claro | — |
| Contabilidad encendida | Cuadra; las ventas sin factura no generaban partida (corregido después, §3) | — |

**Sin probar:** minutos con una persona; modo oscuro y escritorio; impresión en papel y comprobante térmico; Bancos y
Terceros apagados; conteo y merma con módulos apagados; receta propia para moler; cobrar lo fiado y anular venta o
compra; el ajuste para corregir un peso ya vendido; apertura y cierre del año; nomenclatura propia de una carnicería.

## 2. Lo corregido en CARN-C

| Hallazgo | Corrección |
|---|---|
| La ficha del ajuste no decía por qué no hubo merma con el dictamen vencido | Motivos nuevos `margen_vencido` («el dictamen venció el …», o «el porcentaje de control») y `margen_anulado` |
| «Se permite hasta X» sin haber separado nada | Solo si una línea del ajuste quedó como merma; si no, «No se separó merma de este artículo». «Volver a calcular» solo con merma que bajar |
| Una bodega que la persona no ve salía como «todas las bodegas» | «una bodega que usted no ve» |
| Porcentaje muy alto o dictamen posterior a su vigencia, sin aviso | Avisos al registrar, sin bloquear |
| Cambiar «Es perecedero» no dejaba rastro | Auditoría `corregir` en `inventarios.articulos`, con cómo estaba |
| La auditoría de mermas se depuraba | `inventarios.mermas` entre los recursos permanentes |
| «Costos por poner al día» culpaba a una compra, flete o rebaja | El aviso menciona también otro lote anotado con la misma fecha (pantalla y revisión del cierre) |

Migraciones: Inventarios `0050_inv_merma_motivos` y `0051_inv_merma_auditoria_permanente`.

Decisiones: «muy alto» es más de 10 % de lo vendido (número de pantalla, no legal; se puede cambiar); «posterior» es
fecha del dictamen después de «vale desde»; los avisos salen al registrar, como el de control. Si un artículo tuvo
porcentaje y ya no vale, cada conteo con faltante suyo lo dice hasta que se registre otro.

## 3. Anotado, no programado

Corregidos después de la revisión (2027-01-01), sin consultar todavía al contador:

- **Venta sin factura en el régimen general** (partida y cuenta 2.1.30 **confirmadas por `contador-guatemala`** el
  2027-01-01, §7). Ya genera partida: Caja o Clientes contra ingresos (gravado ÷ 1.12 más
  exento) e IVA pendiente de documentar, según `diseno-ventas-y-caja.md` §17; su anulación la reversa y su devolución
  rebaja ingresos e IVA pendiente. El rol «IVA pendiente de documentar» se ofrece sin Factura electrónica. La propuesta de cuentas y enlaces
  («Propuesta 8») trae 2.1.30 IVA pendiente de documentar y su enlace. Una empresa ya configurada no cambia sola: crea
  la cuenta, la enlaza y pulsa «Volver a procesar». Quedan a la vista, sin partida: el servicio al crédito (P-4), el
  combo y la tarjeta. Lo que ya estaba pendiente de antes **sí se vuelve a procesar** con la revisión del cierre del
  mes (y con «Volver a procesar»): si ya hizo a mano la partida de alguna de esas ventas, marque ese hecho como
  resuelto en «Hechos sin partida» **antes** de revisar el cierre o de pulsar el botón, o saldrá dos veces.
- **Lote del que ya se usó algo.** La ventana ya no manda a un ajuste: dice qué no hacer si se anotó de más o de menos
  y que se pregunte al contador.

Respondido el 2027-01-01 por `contador-guatemala` y `representante-del-usuario` (textos en §6 y §7); lo que queda está
en §5.

Bajos, sin tocar: palabras («venta de control», «Soporte», «kardex», «Venta esperada»); lo dañado cuenta como
aprovechado y venta esperada; noviembre cerrado en cero en el ejemplo; tablas de reportes más anchas que la hoja; textos
sueltos (FEL antes de la autorización, mes «2026-12», «comuníquese» repetido, nombre del PDF, columna «Grupo» vacía).
La hoja de la demo ya cita el botón «Se acabó: usar» como sale, sin la cifra.

## 4. Comprobado en el navegador (CARN-C)

A 390 px, base propia (puertos 3198 y 5198, borrada al final), sin desplazamiento horizontal en la ficha: motivos
anulado, vencido y sin ventas; «Volver a calcular» oculto sin merma; «Se permite hasta 2.36» en el ajuste con merma;
aviso del porcentaje alto (respuesta del registro); bodega no visible (simulando en la respuesta el nombre vacío). La
auditoría, el aviso del dictamen posterior y el de costos quedan en pruebas.

## 5. CARN-D (2027-01-01): lo hecho y lo que queda

### Hecho antes de unir

| Qué | Cómo |
|---|---|
| A1, doble ingreso al facturar después | Aviso fijo en «Registrar factura» de Libro de ventas, en «DTE emitidos (SAT)» y en «Venta con factura»; solo con Ventas y cobros encendido |
| A2, hoja de firma y guía | Punto 16 ampliado (salida manual, el saldo no es impuesto aplazado, permiso de cuentas de control); `lista-primer-cliente-finca.md` |
| A3, guías que mandaban asentar a mano | Corregidas `lista-primer-cliente-finca.md`, `diseno-dinero-guardado-salidas-y-conteo.md` y `diseno-ventas-y-caja.md` |
| A4 y A5 | §3 |
| La cajera de la carnicería puede fiar | `cuentas-por-cobrar.ventas.credito` solo en su rol; el comedor con límite de Q2,500.00 (ya debe Q2,004.00); la hoja lo enseña dentro y fuera del límite |
| Hoja de la carnicería | Costo por libra de cada corte, «En el régimen general…», la causa de la libra dañada, «IVA por confirmar» y «Requiere factura»; «Destace Barranco» |
| Restos | «Dictamen de institución de ejemplo…», «por lb» en vez de «cada uno», la unidad en el comprobante de lo vendido por peso, «121.6071 libras», 94.79 % igual en ficha y reporte; `hoja.prueba.ts` arma también la quesería y la carnicería |

La demo del 4 de enero no cambia: la Ferretería es del régimen general pero **no lleva Contabilidad**, así que la
partida de la venta sin factura no la toca; la Contaduría lleva Contabilidad pero no Ventas y cobros. En la Ferretería
sí se ve el aviso de A1 al registrar una factura, el precio «por lb» y las unidades en plural.

### Después, en este orden (decisión del representante)

| Paso | Qué | Cuándo es obligatorio | Salida manual mientras tanto |
|---|---|---|---|
| D1 | Ligar la factura con la venta ya anotada (VCJ-9), en todos los regímenes, preguntando «¿Es la factura de la venta n.º X?» si coinciden cliente y total | Antes de que trabaje con datos reales una empresa inscrita que venda sin factura y facture después (puede ser la finca) | Registrar la factura «Sin cartera»; el contador asienta con la misma fecha Debe Ventas 100.00 e IVA pendiente 12.00 / Haber Clientes 112.00 (§7, punto 2) |
| D2 | «Corrección de peso del lote», con la variable del aviso de merma (10 % de fábrica, 0 = siempre, vacío = nunca; texto «Más de 10 % de lo vendido no es común. Confirme que el dictamen dice ese porcentaje y sobre qué base»). La diseña `arquitecto-de-datos`; revisan el contador y `seguridad` | Antes de la primera carnicería con datos reales | Si se puede, anular las ventas del día y el lote y anotarlo bien. Si no, guardar la boleta y esperar el conteo: al aprobarlo, «No se factura» con su motivo y el contador pasa el monto a costo (Debe Costo de ventas / Haber Faltantes; si sobró, Debe Otros ingresos / Haber Costo de ventas). Revisar al 31 de diciembre. El aviso sigue fijo en 10 % |
| D3 | Reporte de 2.1.30 por venta y mes de entrega, y aviso al cerrar si tiene saldo, sin bloquear | Antes de la primera empresa de régimen general que venda sin factura | Mayor de la cuenta 2.1.30 del mes |
| D4 | Elegir el mes del impuesto al registrar la factura (el servidor ya lo admite); puede ir con D1 | Después | El contador lo ajusta en la declaración |
| D5 | Servicio al crédito (P-4), combo y tarjeta | Después, sin fecha | Salen «Con error»: el contador hace la partida y los marca resueltos |
| D6 | Centavo de las devoluciones parciales (la última debe llevarse el resto) | Después, sin fecha | El contador reclasifica el Q0.01 de 2.1.30 |

**Cuándo se ofrece la carnicería:** se puede enseñar y ofrecer al unir este trabajo. Con datos reales empieza cuando
esté D2, y D1 si vende sin factura y factura después. Siguen pendientes comparar en la SAT el art. 14 del reglamento
del ISR y los arts. 4 del IVA y 85 y 106 del Código Tributario, y que su propio contador confirme dictamen e IVA.

## 6. Respuesta del representante del usuario

> **Respuesta del representante del usuario (2027-01-01), sujeta a revisión del dueño.**
>
> 1. **Peso ya vendido:** documento propio «Corrección de peso del lote», según el dictamen del contador. La pide quien tenga el permiso y la aprueba otra persona; solo el dueño nombrado aprueba lo suyo, y queda marcado (extiende INV-DUENO). `aprobar_lo_propio` vale también aquí. Motivo obligatorio; la foto de la boleta es configurable, «avisar si falta» de fábrica (lo confirma el contador al revisar el diseño). No se admite si el artículo ya se contó después del lote, si hay un conteo abierto o si deja existencia negativa. En año cerrado decide el contador.
> 2. **Cajera de la carnicería de ejemplo:** puede fiar, a clientes con límite escrito y sin `exceder-limite`. La cajera de la tienda no cambia. En una empresa real se decide en Roles.
> 3. **Aviso de merma:** 10 % de lo vendido, sin bloquear, con el texto del contador. Pasa a variable por empresa (0 = siempre, vacío = nunca), a más tardar con la corrección de peso.
> 4. **Factura con el mismo cliente y total que una venta sin factura:** se pregunta, no se bloquea. El costeo del mismo día no cambia.
> 5. **Alcance:** A1 a A5 antes de unir; sin A1 no se une la partida, y su aviso sale solo con Ventas y cobros encendido. Después: D1 (ligar la factura con la venta), D2 (corrección de peso), D3, D4, D5 y D6.
> 6. **Ofrecer la carnicería:** se puede al unir este trabajo. Con datos reales empieza cuando esté D2, y D1 si vende sin factura y factura después. Siguen pendientes la comparación de la ley en la SAT y la confirmación de su propio contador.
> 7. Nada se escala al dueño.

### Detalle de la decisión sobre la corrección de peso

| Tema | Decisión |
|---|---|
| Quién la pide | Quien tenga un permiso propio para corregir pesos. Quien corta puede tenerlo y no ve costos |
| Quién la aprueba | Otra persona, con un permiso aparte. No cambia nada hasta que se apruebe |
| Negocio de una sola persona | Solo el dueño nombrado aprueba lo suyo. Queda «Aprobado por el dueño, sin otra persona». Un empleado solo, no |
| Empresa que ya encendió `inventarios.ajustes.aprobar_lo_propio` | Vale también aquí, pero siempre queda marcado en el reporte |
| Motivo, peso anterior y peso correcto | Obligatorios; auditoría permanente |
| Foto de la boleta de pesaje | Configurable: «avisar si falta» de fábrica, u «obligatoria». Quien aprueba y el reporte ven que falta |
| Ya se contó ese artículo después del lote, o hay un conteo abierto | No se admite. Fijo: si no, la misma diferencia se ajusta dos veces o se esconde un faltante |
| Existencia negativa en alguna fecha | No se admite. Fijo |
| Mes cerrado | La diferencia va con fecha de hoy |
| Año cerrado | No se corrige desde la pantalla: dice que lo decide el contador |
| Lote sin nada usado | Como hoy: anular y volver a anotar |

Por qué: extiende INV-DUENO («si es el dueño puede hacerlo sin problema») y la regla de segunda persona donde hay
dinero. La foto no bloquea de fábrica porque muchas básculas no dan boleta; el control principal es el conteo. Suaviza un
poco lo que pidió el contador: **él lo confirma al revisar el diseño de D2**. Sobre fiar: es cosa diaria en una
carnicería y llamar a la dueña por cada uno estorba; el límite cuida el dinero. Sobre la merma: el dueño pidió que lo que
se avisa sea configurable, y un producto que se seca puede pasar de 10 %.

## 7. Dictamen de `contador-guatemala` (2027-01-01)

Venta sin factura en régimen general, corrección de pesos, costeo del mismo día y umbral de merma.

**Veredicto: correcto con ajustes.** La partida y la cuenta 2.1.30 están bien y conviene asentarla. Antes de unir faltan
un aviso contra el doble registro y corregir instrucciones que ya no son ciertas. Revisado leyendo el código; sin correr
pruebas. Marcas: **[L]** ley, **[C]** comprobado en el código, **[P]** buena práctica, **[O]** opinión.

### 7.1 La partida y la cuenta 2.1.30

**Correcta.** Por ley, si el bien se entrega antes de facturar, el IVA se debe en la fecha de la entrega real; en
servicios sin factura, al cobrar (Ley del IVA art. 4 num. 1 y servicios, reforma del Decreto 62-2001) **[L]**. El IVA ya
se debe aunque falte la factura: es pasivo, no ingreso.

| Caso | Debe | Haber | Dictamen |
|---|---|---|---|
| Contado Q112.00 | Caja 112.00 | Ventas 100.00; IVA pendiente 12.00 | Correcto |
| Crédito Q112.00, bienes | Clientes 112.00 | Ventas 100.00; IVA pendiente 12.00 | Correcto: el IVA del bien nace al entregar, no al cobrar |
| Parte al contado, parte fiada | Caja + Clientes | Igual | Correcto |
| Gravada 112.00 + exenta 10.00 | 122.00 | Ventas 110.00; IVA pendiente 12.00 | Correcto |
| Servicio gravado de contado | Como bienes | | Correcto |
| Servicio gravado al crédito | Sin partida, a la vista | | Correcto dejarlo pendiente (P-4) |
| Devolución de 33.60 | Ventas 30.00; IVA pendiente 3.60 | Caja o Clientes 33.60 | Correcto; usa el régimen que tenía la venta **[C]** |
| Anulación, mismo mes u otro | Partida contraria con fecha de la anulación | | Correcto; no cambia el mes original |
| Anulación en otro año, ya cerrado | La reversa recibe el ajuste de ejercicio cerrado **[C]** | | Correcto |
| Otro régimen o no inscrita | Caja o Clientes | Ventas por el total | Correcto |

- **Detalle menor:** cada devolución parcial redondea aparte. Venta de Q10.00: IVA 1.07; dos devoluciones de Q5.00:
  0.54 + 0.54 = 1.08. Queda Q0.01 en 2.1.30. No frena la unión; la última devolución debería llevarse el resto.
- **2.1.30:** nombre, código, rubro «Impuestos por pagar», acreedora y corriente: **confirmados**. No la una con 2.1.13
  (débito ya documentado) ni con 2.1.14 (por rectificar).
- **Falta decirlo en la hoja de firma:** el saldo de 2.1.30 **no es un impuesto aplazado**. Si la entrega fue este mes,
  el contador lo considera al declarar este mes. El Libro y los datos del ISR mensual solo traen lo facturado: lo de
  control se suma aparte.
- **¿Asentar o dejar pendiente?** **Asentar [O].** Pendiente deja Caja e ingresos incompletos mientras el costo sí se
  asienta. Registrar no legaliza la falta: no emitir factura se sanciona con cierre temporal (Código Tributario art. 85
  num. 1) **[L]**.

### 7.2 Doble conteo: sí ocurre hoy [C]

`ventas-del-libro.ts` no sabe que existía una venta sin factura. Nada envía `sustituyeCargos` y `origenDeRegularizacion`
no existe en el código. Ejemplo de Q112.00, después de registrar su factura en el Libro:

| | Debe ser | Queda hoy |
|---|---|---|
| Ventas | 100.00 | **200.00** |
| IVA débito | 12.00 | 12.00 |
| IVA pendiente | 0.00 | **12.00** |
| Clientes, venta de contado | 0.00 | **112.00** |
| Clientes, venta fiada | 112.00 | **224.00**, y dos cargos en la cartera si la factura va a ella |

| Camino | Resultado |
|---|---|
| Factura a mano en el Libro | Duplica |
| Factura desde la bandeja de DTE | Duplica: usa el mismo caso de uso |
| «Venta con factura», o certificar en el Mostrador como **venta nueva** | Duplica también la salida de inventario y su costo |
| Certificar la misma venta sin factura | No se encontró ruta: solo se certifica lo que nació pendiente de certificar |
| Venta electrónica pendiente que luego se certifica | **No duplica**: `ReglaDeVentaCertificada` deshace la pendiente |

Pasa igual en los demás regímenes, donde ya existía el defecto: ventas dobles, sin parte de IVA.

**Regla exacta para VCJ-9**

1. La factura se liga a una o varias ventas entregadas, vigentes y sin regularizar, por el **total exacto** (§3.7).
2. La única partida es **Debe 2.1.30 / Haber 2.1.13**, con la fecha de la factura, por el IVA de las ventas ligadas. No
   mueve Ventas, Caja, Clientes ni costo. Si el IVA difiere por centavos, la diferencia va a Ventas.
3. En otro régimen: sin partida.
4. La cartera traslada el cargo con `sustituyeCargos`; no crea otro.
5. Una venta ligada no se anula ni se devuelve sin tratar antes su factura.
6. Si al registrar hay una venta sin factura del mismo cliente (o sin cliente) por el mismo total, **preguntar**: «¿Es
   la factura de la venta n.º X?». No bloquear: dos ventas iguales son posibles.

**Salida manual mientras tanto**

> VCJ-9 ya liga la factura con la venta (2027-01-01) y permite elegir el mes del impuesto (D4). Esta salida queda solo
> para lo que no se puede ligar (`restos/VCJ-9.md` §5).

1. Registrar la factura con destino **«Sin cartera»**. La partida automática será Clientes 112.00 / Ventas 100.00 e IVA
   débito 12.00.
2. El contador asienta, **con la misma fecha de la factura**: **Debe Ventas 100.00 e IVA pendiente 12.00 / Haber
   Clientes 112.00**. Efecto neto: IVA pendiente 12.00 contra IVA débito 12.00.
3. Si ya se registró con destino a la cartera y el mes sigue abierto: eliminar ese documento y volver a registrarlo
   «Sin cartera».
4. Después, no anular ni devolver esa venta desde Ventas sin el contador.

Requisitos: Clientes es cuenta de control, así que hace falta el permiso `contabilidad.partidas.en-cuentas-de-control`.
A consumidor final, la línea manual pide un tercero y la automática no lo lleva: la cuenta queda en cero, pero el
auxiliar muestra el cruce. La factura puede seguir en el aviso de «sin aclarar».

**Factura en otro mes o en otro año**

| | Contabilidad | Impuesto |
|---|---|---|
| Otro mes | El ingreso se queda en el mes de la entrega. En el mes de la factura solo pasa 2.1.30 a 2.1.13 | El IVA corresponde al mes de la **entrega** [L]. Si ya se declaró sin él, el contador revisa la rectificación (CT art. 106) y que no se pague dos veces. La pantalla no deja elegir el mes del impuesto |
| Otro año | Igual: el ingreso es del año de la entrega. La partida manual deja en cero las ventas del año nuevo. **No** usar 3.1.07 | El ISR del año de la entrega incluye el ingreso, aunque la factura sea posterior |
| Otro año, y la venta nunca se asentó | El ingreso va a 3.1.07, no a ventas del año nuevo | Revisar la rectificación del ISR |

### 7.3 Corregir el peso de un lote ya vendido en parte

**No es faltante, sobrante ni merma.** Es un error de anotación: esas libras nunca existieron, o siempre estuvieron. El
costo total del lote no cambia; cambia el costo por libra. Hace falta un documento propio, **«Corrección de peso del
lote»**. `error_de_registro` no sirve: corrige salidas, no producción.

Lote de Q1,000.00; ya se vendieron 20 lb:

| | De más: anotó 50, eran 45 | De menos: anotó 45, eran 50 |
|---|---|---|
| Costo por libra | 20.00 a 22.2222 | 22.2222 a 20.00 |
| Costo de lo vendido | 400.00 a 444.44 | 444.44 a 400.00 |
| Inventario | 30 lb, 600.00 a 25 lb, 555.56 | 25 lb, 555.56 a 30 lb, 600.00 |
| **Partida** | **Debe Costo de ventas 44.44 / Haber Inventario 44.44** | **Debe Inventario 44.44 / Haber Costo de ventas 44.44** |
| Si se usa la causa equivocada | Faltante: gasto 100.00 no deducible y Q12.00 de IVA que no se debe | Sobrante: ingreso falso de 111.11 e inventario inflado en 66.67 |

- **IVA: ninguno.** El art. 3 num. 7 grava la destrucción, pérdida o faltante de inventario, y aquí no falta nada
  **[L + O]**. La empresa debe poder probarlo.
- **ISR:** solo cambia el costo de ventas. No hay gasto ni ingreso nuevo. En el régimen sobre ingresos no tiene efecto.
- **Varios cortes:** se vuelve a repartir el costo total con los pesos correctos. La suma no cambia.
- **Mes abierto:** se corrige en la fecha del lote y se recalcula. **Mes cerrado:** la diferencia va con fecha de hoy.
  **Año cerrado:** lo decide el contador; 3.1.07 si es importante.
- Si lo que salió de menos pasa de la merma normal del proceso, el exceso es pérdida anormal, no corrección.

**Para que no esconda un faltante:** ligada al lote y al corte, con peso anterior, peso correcto, motivo y foto de la
boleta; la autoriza otra persona y queda en auditoría permanente; «de más» no puede dejar existencia negativa en ninguna
fecha; **no se admite si ya se contó ese artículo después del lote, o si hay un conteo abierto** (control principal);
avisa si el aprovechamiento queda fuera de lo normal; sale aparte en «Ajustes y faltantes», por persona y por mes.

**Salida manual hoy:** si se puede, anular las ventas del día, anular el lote y anotarlo bien. Si no, guardar la boleta
y esperar el conteo; al aprobarlo, el contador marca el faltante «No se factura» con su motivo y pasa el monto a costo:
Debe Costo de ventas 100.00 / Haber Faltantes 100.00. Si sobró: Debe Otros ingresos 111.11 / Haber Costo de ventas
111.11. La diferencia con el cálculo exacto (55.56 o 66.67) se compensa al vender el resto. Revisarla al 31 de
diciembre. El texto actual («no lo apunte como pérdida ni anote otro lote») es correcto y puede quedarse.

### 7.4 Entradas antes que salidas el mismo día

**Aceptable. No hay que cambiarlo.** La ley admite el promedio ponderado (Decreto 10-2012 art. 41) y no se encontró que
fije la hora del cálculo. El recálculo solo toca meses abiertos.

### 7.5 Aviso de merma mayor de 10 %

**Sirve**, como aviso contra errores de digitación y sin bloquear. No es un límite legal: el margen lo fija el dictamen.
Un producto que se seca puede pasar de 10 % legítimamente. Texto más exacto, opcional: «Más de 10 % de lo vendido no es
común. Confirme que el dictamen dice ese porcentaje y sobre qué base».

### 7.6 Qué corregir

**Antes de unir** (sin A1 no recomienda unir la partida):

| # | Qué | Por qué |
|---|---|---|
| A1 | Aviso fijo al registrar una factura, en el formulario del Libro, en la bandeja de DTE y en «Venta con factura»: «Si esta factura es de una venta que ya anotó sin factura, no la registre como venta nueva: el ingreso saldría dos veces. Consulte a su contador» | Facturar después es el paso normal de toda venta «pendiente de FEL», y hoy duplica sin decir nada |
| A2 | Ampliar el punto 16 de la hoja de firma y la guía: salida manual, el saldo no es impuesto aplazado y el permiso de cuentas de control | El contador solo recibe esa hoja |
| A3 | Corregir `lista-primer-cliente-finca.md` (mandaba asentar a mano y decía que la prueba sale «Con error»), `diseno-dinero-guardado-salidas-y-conteo.md` y `diseno-ventas-y-caja.md` | Seguirlas duplica la partida |
| A4 | Corregir en §3 que lo pendiente de antes «no se vuelve a procesar solo»: la revisión del cierre sí reprocesa **[C]** | Evita otro duplicado |
| A5 | Anotar que 2.1.30 y la partida quedan confirmadas | Cierra lo pendiente |

**Después, con salida manual:** D1 (alta) VCJ-9 en todos los regímenes; D2 (alta para carnicería) corrección de peso,
la diseña `arquitecto-de-datos`; D3 (media) reporte de 2.1.30 y aviso al cerrar; D4 (media) elegir el mes del impuesto;
D5 (media) servicio al crédito, combo y tarjeta; D6 (baja) centavo de las devoluciones y texto del 10 %.

**Preguntas que dejó al representante:** cuando coincidan cliente y total, ¿preguntar o bloquear? (recomienda
preguntar); ¿la corrección de peso exige siempre a otra persona? (recomienda que sí, salvo el dueño nombrado, y que
quede marcada «autoaprobada»).

### 7.7 Fuentes y límites

- Ley del IVA art. 4: [Decreto 62-2001, Justia](https://guatemala.justia.com/nacionales/leyes/decreto-no-62-2001-nov-23-2001/gdoc). Art. 3 num. 7: [vescco.tax](https://vescco.tax/leyes-tributarias/iva-guatemala/articulo-3-hecho-generador/).
- Código Tributario arts. 85 y 106: [Wikisource](https://es.wikisource.org/wiki/C%C3%B3digo_Tributario_de_la_Rep%C3%BAblica_de_Guatemala_(Decreto_Ley_6-91)).
- Decreto 10-2012 art. 41: [jurista.com.gt](https://www.jurista.com.gt/decree/decreto-10-2012/articulo-41), resumen.
- Desperdicio anormal: [Forvis Mazars, sección 13 de la NIIF para las PYMES](https://www.forvismazars.com/uy/es/insights/nuestras-publicaciones/contabilidad-outsourcing/seccion-13-de-las-niif-para-pymes).
- **Sin cotejar:** son copias o resúmenes, no el texto oficial consolidado. Las búsquedas mencionan reformas de los
  Decretos 31-2024 y 17-2025 que no se leyeron. Conviene comparar los arts. 4 del IVA y 85 y 106 del Código en la SAT
  antes del primer cliente.

**Certeza:** partida y cuenta, alta. Doble conteo, alta. IVA al entregar, alta con la reserva del texto vigente.
Corrección de peso sin IVA, media-alta: es interpretación y depende de la prueba. Costeo del mismo día, alta. Umbral de
10 %, es criterio práctico.
