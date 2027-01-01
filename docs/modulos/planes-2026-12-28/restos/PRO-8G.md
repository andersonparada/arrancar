# PRO-8g: recorrido de quesería y sus correcciones

## 1. El recorrido (2026-12-31)

Quesería El Potrerito de ejemplo, a 390 px, sobre la rama de EJ-QUESERIA. **El día completo se puede hacer y las cifras
revisadas a mano cuadran.** Ejemplos: caso F, 300.99 + 62.41 + 16.60 = 380.00; con el flete, 313.41 + 64.99 + 16.60 =
395.00; «deme Q25» cobra Q25.00 exactos (1.1364 lb). Con Contabilidad encendida el Balance de comprobación cuadra
(43,255.69 en Debe y Haber) y el inventario coincide con el Mayor (Q2,356.89). Los minutos son estimados a unos 6 s por
toque o campo; no se midieron con una persona.

Cuadraturas marcó diferencias en Bancos (-2,000), Puente (-1,170) y Efectivo por depositar (107). Probablemente salen de
cómo se armó la contabilidad del recorrido (sin apertura y con cuentas repetidas en los enlaces); no se dan por error.

| Paso | Resultado | Minutos |
|---|---|---|
| Cargar la quesería de ejemplo | Bien | — |
| Comprar leche: factura y recibirla en bodega | Bien, con tropiezos: propone FACT para un pequeño contribuyente y no enlaza «Por recibir» | 2 |
| Crear la receta de varios y ponerla en uso | Error al primer intento: «Falta el precio de Queso fresco» aunque tiene precio en Ventas | 3 |
| Hacer un lote (100 L: 28.5 queso, 6.5 crema, 83 suero) | Bien: lote 12, Q380.00 repartidos; el doble clic guardó uno | 1 |
| Dañar una libra y aprobarla sola | Bien: pide motivo. El selector de lote ofrece lotes sin existencia | 1.5 |
| Abrir turno y vender «deme Q25» | Bien | 1.5 |
| Vender al crédito y cobrar en caja | Bien | 1.5 |
| Subir el flete (Q30) y poner al día el costo | Bien el cálculo; la pantalla dice «Q 0.00 por Litro» y las entradas se ven iguales | 1.5 |
| Anular un lote con algo vendido | Bien: lo rechaza y ofrece el ajuste, que abre en blanco | 0.5 |
| Corregir 285 en vez de 28.5 | La anulación funciona; las 285 lb se aceptaron sin aviso | 1.5 |
| Reportes, imprimir y Excel | Costo y margen cuadra con Estado de costo (Q4,019.37). «Esperado contra real» sale vacío | 1 |
| Cerrar diciembre | Bien: impide cerrar con costos pendientes; cierra con Q1,232.44 y se pudo reabrir | 1.5 |
| «Se perdió todo» | Bien: lote sin salida y pérdida por aprobar | 1 |
| 100 L con 20 derramados y sal | Bien el costo (317.60); la ficha decía «Usó 20 de más» | 2 |
| Producto con precio de Ventas agregado al anotar | Bien | 1 |
| Cuentas por pagar apagado | **Error: no se puede registrar la factura de la leche** | — |
| Ventas y cobros apagado | Bien | — |
| Libro de compras apagado | Bien: la leche entra por «Entrada» con «Otra causa» | — |
| Bancos apagado | No se pudo: lo impide la caja de Ventas, con mensaje claro | — |
| Contabilidad encendida | 176 hechos, 0 con error, 21 sin partida; balance cuadrado | — |

**Sin probar:** Bancos apagado; Libro de ventas apagado solo; roles sin permiso; anular venta o cobro y anular un lote
con Contabilidad; cierre contable y apertura; impresión real; minutos con una persona. Parte de los datos se armó por la
API (sal, dos recetas, compras repetidas, nomenclatura y enlaces).

## 2. Lo corregido (PRO-8G-C, solo Recetas y producción)

| Hallazgo | Corrección |
|---|---|
| «100 Litro», «28.50 Libra» | Unidades en plural y minúscula según la cantidad, en receta, «Hice un lote» y ficha (`composables/unidades.ts`) |
| «¿Cuánta materia prima usa por cada Libra de Queso? (Litro)» | «¿Cuántos litros de leche usa por cada libra de queso?» |
| «Rendimiento normal anotado: 95» | «Normalmente se aprovecha el 95 %» o «Normalmente usa 3.5 litros de leche por cada libra de queso». La versión trae `sePesaTodo` |
| «usar las 300» con litros | «Se acabó: usar los 300 litros» o «las 300 libras» |
| «Despiece de Leche» | «Despiece de…» solo si materia prima y productos se pesan; si no, lo que sale («Queso fresco, crema y suero») |
| Cambiar la unidad dejaba el número de lo normal | Se vacía y se avisa junto a la pregunta |
| «Así sale normalmente» seguía al cambiar lo derramado | Lo derramado o dañado anula lo contestado y quita el porcentaje viejo; «se perdió» se conserva |
| «Anoté mal» no señalaba los pesos | Aviso sobre «¿Qué salió?» y el cursor en el primer peso, seleccionado |
| «Usó 20 litros más de lo normal» en la tanda exacta | La materia prima de un lote de varios no se compara con lo normal |
| «Cortes o productos buenos», «Hueso, sebo…» bajo el Suero | «Productos buenos» y «De poco valor (suero, hueso, sebo)» |
| El precio parecía opcional | La ayuda dice que hace falta para ponerla en uso; «Revisar» avisa qué producto no lo tiene |
| Poner en uso el mismo día fallaba | El diálogo propone el día siguiente a la versión anterior y dice por qué |
| «Mientras tanto no se puede vender» con «Se perdió todo» | Solo se dice si algo salió |
| La pregunta por lo aprovechado usaba el primer producto que salió | Usa el primer principal de la receta, como el servidor |

**Decisiones de interfaz.** Lo normal se vacía en vez de convertirse: la conversión de litros de leche por libra de
queso a otra unidad no siempre existe. «Anoté mal» no borra los pesos: se señalan y se corrige el que está mal. El
nombre de los artículos se escribe en minúscula dentro de una frase salvo que tenga otras mayúsculas.

**Visto en el navegador** (390 px, puertos 3197 y 5197, base `arrancar_nav_pro8g`, borrada al terminar): receta nueva con
su pregunta, aviso de vaciado, «Revisar», ficha, poner en uso dos veces el mismo día, «Hice un lote» con «Anoté mal»,
20 litros derramados, ficha del lote y la receta en oscuro; sin desplazamiento lateral.

## 3. Anotado, con salida manual (no se programó)

| Caso | Salida |
|---|---|
| El lote acepta cifras altas si la receta no tiene lo normal (la pantalla solo avisa de lo que a todas luces no cabe, como 285 lb de 100 L) | Anotar lo normal en la receta (así pregunta) o anular el lote |
| Receta corregida el mismo día que se publicó | Rige desde mañana; hoy se usa la anterior |
| Con «Guardar y poner en uso» sobre una receta ya publicada hoy, sale el error del servidor | El borrador queda guardado: abrir la ficha y usar «Poner en uso» |
| La ficha de la receta dice «Produce: Queso fresco, Crema» sin el suero | Son los principales; el suero está en «Lo que sale» |
| El pie de «Hice un lote» habla del primer producto que salió | Solo cambia si no salió el primero de la receta; la pregunta al guardar usa el correcto |
| Un artículo con base no pesada y conversión a libras: la receta pregunta por unidades y el servidor compara en % | Llevar el artículo en libras |
| Excel de recetas no incluye las de varios («Esperado contra real» ya las cuenta desde PRO-8f) | Ver la receta en su ficha |
| Anular un lote con producto vendido abre el ajuste en blanco | Elegir artículo, lote y cantidad que dice el mensaje |

## 4. De otros módulos (al día el 2026-12-31)

Corregido después del recorrido, en PRO-8g y PRO-8f:

| Hallazgo | Corrección |
|---|---|
| La factura proponía FACT a un pequeño contribuyente | Propone el tipo del proveedor (FPEQ) y el error sale junto al campo |
| Al guardar la factura no se podía ir a recibirla | «Recibirla en la bodega», solo mientras quede algo por recibir |
| El ajuste ofrecía lotes agotados, sin cuánto queda | En un faltante, solo lotes con existencia y cuánto queda |
| Costo adicional: entradas iguales y «Q 0.00 por Litro» | Dicen proveedor y factura; se quitó el «Q 0.00» |
| «La existencia quedaría negativa» sin decir qué ni cuánto | Dice el artículo y «faltan 20.5 litros» |
| Párrafo legal largo tras una pérdida pequeña | Aviso corto sin débito de IVA |
| Art. 42 de la Ley del ISR al cerrar un mes | Solo se cita con el régimen sobre utilidades (falta el visto bueno del contador) |
| «Caja de los turnos de venta» no figuraba como faltante | Sale en «Enlaces contables» como «Hace falta» |
| Venta por monto con un centavo de diferencia a la vista | Dice «vendido por monto» |

Sigue pendiente:

| Gravedad | Hallazgo | Módulo |
|---|---|---|
| **Alta** | Sin Cuentas por pagar, Caja chica ni Cuentas por liquidar no se puede registrar la compra de leche con factura. **Depende de LC-DP** (abajo) | Libro de compras |
| Baja | El comprobante dice «1.1364 x Q 22.00» sin unidad | Ventas |
| Baja | El ajuste y el costo adicional dicen «14.00 Libra» y «100.00 Litro» | Inventarios |
| Baja | Palabras contables o fiscales: kardex, caso fortuito, «se capitaliza», IDP, DUCA… | Varios |
| Baja | El mes cerrado se dice «2026-12» | Ventas |
| Baja | Comprar leche después de un lote genera partidas de recálculo de Q0.01 | Inventarios y Contabilidad |

**La factura de la leche y LC-DP.** No es un arreglo de pantalla: hace falta un destino propio, «Factura pagada fuera del
sistema» (`../../libro-de-compras.md` y punto 6 de `../../estudio-modulos-apagados.md`), que no está diseñado. Lo diseña
`arquitecto-de-datos` y el contador define la contrapartida, con qué se pagó y las retenciones. Mientras tanto, **una
quesería o carnicería que registre facturas de compra necesita Cuentas por pagar (u otro de los tres destinos)**; la de
ejemplo lo lleva y `servidor/src/demo/queseria/opcion.prueba.ts` lo exige. Sin ninguno, la leche puede entrar por
«Entrada» de Inventarios, pero no queda en el Libro de compras. Vender Libro de compras sin destino es decisión del dueño
(el estudio recomienda no hacerlo antes de LC-DP).
