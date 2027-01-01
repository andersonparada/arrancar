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

- **Venta sin factura en el régimen general.** Ya genera partida: Caja o Clientes contra ingresos (gravado ÷ 1.12 más
  exento) e IVA pendiente de documentar, según `diseno-ventas-y-caja.md` §17; su anulación la reversa y su devolución
  rebaja ingresos e IVA pendiente. El rol «IVA pendiente de documentar» se ofrece sin Factura electrónica. La propuesta de cuentas y enlaces
  («Propuesta 8») trae 2.1.30 IVA pendiente de documentar y su enlace; `contador-guatemala` todavía no confirma esa
  cuenta. Una empresa ya configurada no cambia sola: crea la cuenta, la enlaza y pulsa «Volver a procesar». Quedan a la
  vista, sin partida: el servicio al crédito (P-4), el combo y la tarjeta. Lo que ya estaba pendiente de antes no se
  vuelve a procesar solo.
- **Lote del que ya se usó algo.** La ventana ya no manda a un ajuste: dice qué no hacer si se anotó de más o de menos
  y que se pregunte al contador.

Piden decisión del contador o del dueño:

1. **Alto. Regularizar una venta sin factura** (pasar el IVA pendiente a IVA débito): la regularización todavía no
   existe en Ventas (VCJ-9), así que no hay hecho que contabilizar. El paso que la programe debe asentar solo IVA
   pendiente contra IVA débito (§17). Falta además la revisión del contador de la partida de la venta.
2. **Alto. Corregir un peso cuando ya se vendió algo no tiene salida propia:** falta que el contador diga si un error de
   anotación de lo producido es una causa sin efecto fiscal (hoy `error_de_registro` solo corrige salidas anotadas de
   más), y cómo se anota si fue de menos.
3. **Medio. La cajera no puede fiar.** El rol del ejemplo no trae `cuentas-por-cobrar.ventas.credito`, igual que la
   cajera de la tienda. Decide el dueño si la de la carnicería debe tenerlo.
4. **Medio. Costos por poner al día sin ninguna compra:** lo que entra en un día se promedia antes que lo que sale, así
   que anotar más despieces después de usar uno cambia su costo y además impide apagar Producción. Se corrigió el
   aviso; cambiar el orden del costeo es decisión contable.

Bajos, sin tocar: el rendimiento se redondea a 1 decimal (94.80 contra 94.79); palabras («venta de control», «Soporte»,
«kardex», «Venta esperada»); «cada uno» y «Libra» en singular; lo dañado cuenta como aprovechado y venta esperada;
«Dictamen de Dictamen de ejemplo»; noviembre cerrado en cero en el ejemplo; tablas de reportes más anchas que la hoja;
textos sueltos (FEL antes de la autorización, mes «2026-12», «comuníquese» repetido, nombre del PDF, columna «Grupo»
vacía). Visto al corregir: la hoja de la demo cita «usar las 480 libras» y el botón escribe la cifra con decimales.

## 4. Comprobado en el navegador (CARN-C)

A 390 px, base propia (puertos 3198 y 5198, borrada al final), sin desplazamiento horizontal en la ficha: motivos
anulado, vencido y sin ventas; «Volver a calcular» oculto sin merma; «Se permite hasta 2.36» en el ajuste con merma;
aviso del porcentaje alto (respuesta del registro); bodega no visible (simulando en la respuesta el nombre vacío). La
auditoría, el aviso del dictamen posterior y el de costos quedan en pruebas.
