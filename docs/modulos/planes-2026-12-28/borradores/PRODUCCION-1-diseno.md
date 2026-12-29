# Módulo Producción: por lote y al vender

Diseño de datos, 2026-12-28. Parte de `docs/modulos/diseno-ventas-y-caja.md` §8, §10 y §16, y de REC-1 a REC-6. Solo lectura: no corrí pruebas, no consulté la base ni busqué en internet. Las citas de NIIF e IVA vienen de `dictamen-ventas-y-caja-2026-11-23.md` §5. Las rutas son relativas a `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c`; `srv/` es `servidor/src/modulos/` y `cli/` es `cliente/src/modulos/`.

## 0. En una página

- **Un módulo, `produccion`** («Producción»), que solo depende de Inventarios. Una receta produce un artículo y dice **cuándo se hace**:
  - **Por lote** (mermelada, concentrado): «Hice un lote» saca los ingredientes y mete el producto a la bodega. Luego se vende como cualquier artículo.
  - **Al vender** (banana split, concreto por pedido): al cobrar salen los ingredientes. El producto nunca entra a la bodega.
- **Casi todo el kardex ya existe.** Faltan las recetas, las órdenes, la conexión con Ventas y una cuenta contable de paso.
- El dueño dijo «el descuento de inventario y la suma del nuevo producto». Al vender, la suma y la venta ocurrirían en el mismo instante. Se registra solo la salida de ingredientes: la existencia y el costo quedan iguales, sin dos movimientos que se anulan.

### Qué cambia respecto a lo escrito

| Antes | Ahora | Por qué |
|---|---|---|
| Tablas `ingredientes` y `sustitutos` con factor (§10) | Cada **renglón** tiene uno o varios artículos, cada uno con su cantidad | Una sola pieza sirve para ingrediente fijo, sustituto, «elija 3 sabores» y «sin crema». Nadie calcula factores |
| Al vender, usa un sustituto solo si el principal no alcanza (§8.2, §8.6) | **Nunca automático**: lo elige una persona | Lo común es que falte anotar la compra. El sistema descontaría algo que no se usó |
| Subreceta siempre como existencia (§8.2) | Si es por lote, sale como existencia. Si es al vender, se abre en sus ingredientes | Un jarabe hecho en el momento no tiene existencia |
| Sustituto y vigencia por `estado = 'vigente'` | La vigente es la última publicada con `vigente_desde` ≤ fecha del hecho | Una venta con fecha de ayer usa la receta de ayer |
| `cantidad_base` guardada | No se guarda | 1 g en quintales se redondea a casi nada. Se convierte una vez, sobre el total |
| Un renglón por artículo en la orden | Uno por artículo **y lote** | Un ingrediente puede salir de dos lotes |
| Variación con umbral de materialidad (§8.5, P-3) | Se reparte entre lo que queda y lo vendido, sin umbral | La orden `inventarios.ajustar_costo_de_origen` se hizo después de ese diseño y ya reparte así |
| REC-1 a REC-6 | **PRO-0 a PRO-6** | «REC-1» ya nombra otro paso, de Planilla |

**Relación con los demás pasos:** VCJ-17 y §16 (factura electrónica) no cambian: la factura lleva el producto vendido, nunca los ingredientes. ARC-X no se toca; las recetas usan el motor de Excel que ya existe.

## 1. Qué se reutiliza y qué falta

| Pieza | Dónde | Estado |
|---|---|---|
| Sacar insumos por otro módulo, al costo del método y sin duplicar | `srv/core/contratos/inventarios-produccion.contratos.ts:37`; `srv/inventarios/aplicacion/casos-uso/produccion/registrar-salida-a-produccion.ts` | Sirve |
| Meter lo producido con costo fijo y lote nuevo | `…/produccion/registrar-entrada-de-produccion.ts:28-47` | **Falta el vencimiento:** manda `fechaDeVencimiento: null` (línea 44) y `srv/inventarios/dominio/lote.ts:36` lo rechaza si el artículo vence |
| Repartir una diferencia de costo entre lo que queda y lo que salió | `…/produccion/ajustar-costo-de-origen.ts:36` | Sirve |
| Anular por origen | `srv/inventarios/aplicacion/casos-uso/ventas/anular-documento-de-origen.ts:32-33` | Sirve |
| Convertir unidades (magnitud o empaque) | `srv/inventarios/dominio/conversion-a-base.ts` | Sirve: la orden acepta `unidadId` (`inventarios-ordenes.contratos.ts:18`) |
| Existencia nunca negativa; entradas antes que salidas del mismo día | `movimientos.reglas.ts`; `srv/inventarios/dominio/movimiento.ts:5` | Sirve |
| Primero el lote que vence antes | `cli/inventarios/composables/documentos/opciones-de-renglon.ts:31,58` | **Solo en pantalla.** Al vender lo necesita el servidor |
| Producto «platillo» con descarga por receta | `srv/cuentas-por-cobrar/infraestructura/persistencia/productos.tablas.ts:81`; pantalla en `cli/cuentas-por-cobrar/componentes/productos/CamposDeProducto.vue:52` | Listo en la base; espera al módulo |
| Bloqueo actual de la receta | `srv/cuentas-por-cobrar/dominio/calculo-de-lineas.ts:120`; `cli/…/existencias-del-mostrador.ts:128` | Se reemplaza |
| Una orden por venta; aparta la línea completa si falta algo | `srv/cuentas-por-cobrar/aplicacion/apoyo/ventas/descarga-de-venta.ts:107-170` | Sirve: agrupa por línea y suma el costo de varios renglones |
| Bandeja «Por descargar» | `…/casos-uso/por-descargar/descargar-pendientes.ts` | Hay que enseñarle la receta (`pedido-de-la-linea.ts:10` escribe `existencia`) |
| Devolución parcial | `srv/cuentas-por-cobrar/dominio/devolucion-de-venta.ts:75` | **No sirve para receta:** sumaría libras de banano con onzas de helado |
| Escucha de recálculos | `srv/cultivos/aplicacion/casos-uso/aplicaciones/atender-recalculo-de-insumos.ts` | Se copia el modelo |

**Otros lugares que hoy dan por hecho que solo existe Cultivos o la descarga por existencia:**

- `srv/contabilidad/dominio/hechos/reglas/inventarios-destinos.ts:59`: sin `produccion`, un recálculo lanza `SalidaSinReglaDelModulo`.
- `cli/inventarios/composables/documentos/clases-ofrecidas.ts:12-13`: el filtro de movimientos solo sale con Cultivos.
- Filtran `descarga = 'existencia'`:
  - `pendientes-de-descarga.drizzle.ts:38`
  - `reportes-de-ventas/lineas.consulta.ts:151`
  - la función de `0026_vcj_6…sql:114`

## 2. Alcance

**Primera versión:** recetas con versiones; por lote y al vender; merma por ingrediente; unidades distintas a las de compra; sustitutos, opciones y «sin…»; recetas dentro de recetas; lote y vencimiento; mano de obra y gastos indirectos; orden planeada o directa; anulación; costo esperado contra real; Contabilidad; Excel de recetas; reportes.

**Se deja, con su salida mientras tanto:**

| Fuera | Mientras tanto |
|---|---|
| Un insumo que da varios productos (res en cortes, leche en queso y suero) | Ver pregunta al dueño, §12 |
| Producto que tarda días (queso, curado) | Se registra el lote el día que se hizo, en una bodega «En maduración». Al salir se traslada y la pérdida de peso va como ajuste |
| Extra con precio («más queso, Q5») | Se vende como otro producto con su propia receta |
| Mesas, comandas y pantalla de cocina | Ya estaban fuera (§23) |
| Reparto automático de la planilla por horas o máquina | Se escribe el monto en cada lote |
| «Alcanza para 12» en el mostrador para recetas | El servidor avisa al cobrar |

## 3. Módulo, dependencias y módulos apagados

`clave: 'produccion'`, `dependeDe: ['inventarios']`. Ventas suma `'produccion'` a su `usaTablasDe` para poder declarar el impedimento de apagado; Producción no lee tablas de Ventas, así que no hay ciclo.

| Módulo | Encendido | Apagado |
|---|---|---|
| **Inventarios** | Obligatorio | Producción no se puede encender |
| **Ventas** | Se ofrece «Al vender» | Solo «Por lote». Las recetas al vender quedan guardadas y sin uso |
| **Cultivos** | La cosecha es un ingrediente más, a su costo | Igual, con insumos comprados |
| **Ganadería** | Consume el concentrado como hoy consume insumos | El concentrado se vende o se gasta |
| **Contabilidad** | Hace las partidas | Se guardan los montos, sin partida |
| **Planilla** | El sueldo de producción ya tiene su cuenta | La mano de obra se escribe a mano |

**Apagar Producción** se impide si hay productos activos por receta o ventas de receta por descargar. Se avisa si hay órdenes abiertas o costos por poner al día. Si aun así llega una venta por receta, falla con `requiere_produccion`; nunca se vende sin descontar en silencio.

## 4. Configuración

| Variable | Omisión | Niveles | Para qué |
|---|---|---|---|
| `produccion.costos.incluir_mano_de_obra` | `false` | empresa, instalación | Muestra mano de obra y gastos indirectos. Auditada: cambia el costo |
| `produccion.ordenes.diferencia_que_pide_motivo` | `10` (%) | empresa, instalación | Desde qué diferencia contra lo esperado se pide explicar |
| `produccion.lotes.codigo_automatico` | `true` | empresa | Propone el código del lote |

Sin existencia al vender se usa la que ya hay: `cuentas-por-cobrar.inventario.sin_existencia` (por omisión, por descargar). Se elimina `produccion.variaciones.umbral_de_materialidad`.

## 5. Datos (esquema `produccion`)

Todas con `id`, `empresa_id`, `marcasDeTiempo`, `autoria`, `politicaPorEmpresa()` y llaves compuestas `(id, empresa_id)`.

### 5.1 Recetas

**`recetas`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `articulo_id` | uuid | no | FK a `inventarios.articulos`. Único parcial `(empresa_id, articulo_id) where activa` |
| `nombre` | text | no | 1–120; único normalizado por empresa |
| `se_hace` | text | no | `in ('por_lote', 'al_vender')`. No cambia si ya tiene usos |
| `activa` | boolean | no | `true` |

**`versiones`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `receta_id`, `numero` | uuid, int | no | Único juntos |
| `estado` | text | no | `in ('borrador', 'publicada')`; un solo borrador por receta |
| `vigente_desde` | date | sí | Obligatoria al publicar. Única por receta entre las publicadas y nunca anterior a la última |
| `rendimiento` | numeric(14,4) | no | `> 0` |
| `unidad_id` | uuid | no | FK a `inventarios.unidades` |
| `mano_de_obra`, `gastos_indirectos` | numeric(14,2) | no | `default 0`, `>= 0`; por tanda |
| `dias_de_vida` | smallint | sí | `> 0`; propone el vencimiento |
| `preparacion` | text | sí | Hasta 4,000; aquí va lo que no se inventaría, como el agua |

**`renglones`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `version_id`, `orden` | uuid, smallint | no | Único juntos |
| `nombre` | text | no | «Helado», «Fruta» |
| `veces` | smallint | no | `default 1`, 1 a 20: tres bolas son 3 |
| `se_elige_al_vender` | boolean | no | `false`. Solo en recetas al vender |
| `se_puede_quitar` | boolean | no | `false`. Solo en recetas al vender |

**`articulos_de_renglon`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `renglon_id`, `articulo_id` | uuid | no | Único juntos |
| `cantidad` | numeric(14,4) | no | `> 0`; **neta**, por cada vez |
| `unidad_id` | uuid | no | Debe convertir a la unidad base |
| `merma_porcentaje` | numeric(5,2) | no | `default 0`; de 0 a 99.99 |
| `principal` | boolean | no | Único parcial `(renglon_id) where principal`; al publicar debe haber uno |

Un disparador rechaza cambiar o borrar renglones de una versión publicada (`search_path` terminado en `pg_temp`).

**Cantidad que sale:** `neta × veces × cantidad pedida ÷ rendimiento ÷ (1 − merma)`. Se redondea una sola vez a 4 decimales en la unidad de la receta; Inventarios la pasa a la unidad base.

**Ciclos:** se rechazan todos al publicar (`receta_circular`), con un candado por empresa. También en las de lote: las entradas del día van antes que las salidas, y un producto que se consume a sí mismo tendría un costo que depende de sí mismo.

### 5.2 Órdenes

**`ordenes`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `numero` | int | no | Único por empresa |
| `clave_de_captura` | uuid | no | Única por empresa: un doble toque no hace dos lotes |
| `version_id` | uuid | no | FK |
| `fecha` | date | no | Fecha real en que se hizo |
| `bodega_de_insumos_id`, `bodega_de_producto_id` | uuid | no | FK a bodegas |
| `cantidad_planeada` | numeric(14,4) | no | `> 0` |
| `cantidad_producida` | numeric(14,4) | sí | `> 0` al terminar |
| `mano_de_obra`, `gastos_indirectos` | numeric(14,2) | no | Reales |
| `costo_de_insumos`, `costo_total`, `costo_esperado` | numeric(14,2) | sí | Al terminar. El esperado es una foto del día |
| `lote_codigo`, `vence_el` | text, date | sí | Según el artículo |
| `documento_de_salida_id`, `documento_de_entrada_id` | uuid | sí | FK a `inventarios.documentos` |
| `motivo_de_diferencia` | text | sí | 1–300 |
| `estado` y anulación | text… | no | `in ('abierta', 'terminada', 'anulada')` |

Check: `estado = 'terminada'` exige producida, costos y los dos documentos. Índices `(empresa_id, fecha, estado)`, por versión y por cada bodega.

RLS: además de la empresa, `politicaPorAlcance(ALCANCE_DE_BODEGAS, …)` sobre **las dos** bodegas, como `srv/cultivos/infraestructura/persistencia/cosechas.tablas.ts:121`.

**`consumos_de_orden`:** `orden_id`, `renglon_id` (nulo si se agregó), `articulo_id`, `lote_id`, `cantidad_esperada`, `cantidad_real`, `unidad_id`, `costo`, `movimiento_id`. Único `(orden_id, articulo_id, coalesce(lote_id, uuid cero))`. Se ve si se ve su orden.

### 5.3 Ventas por receta

**`preparaciones`**: una por línea de venta con receta.

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `venta_id`, `linea_de_venta_id` | uuid | no | Sin llave. Único parcial por línea `where vigente` |
| `version_id` | uuid | no | La vigente en la fecha de la venta o del pedido |
| `cantidad` | numeric(14,4) | no | `> 0` |
| `vigente` | boolean | no | Falso al anular la venta |

**`renglones_de_preparacion`:** `preparacion_id`, `renglon_id`, `articulo_id`, `cantidad`, `unidad_id`. Guarda lo que se eligió, ya abierto en sus subrecetas. Así, lo que quedó por descargar sale igual aunque la receta cambie. **No guarda costo:** está en el kardex.

### 5.4 Costos que cambian después

- **`diferencias_de_costo`:** `evento_id`, `documento_de_salida_id`, `movimiento_id`, `monto` (con signo), `actualizacion_id` (nulo mientras espera). Único `(evento_id, movimiento_id)`. Lleva solo RLS por empresa: quien anota la compra puede no ver la bodega de producción.
- **`actualizaciones_de_costo`:** `orden_id`, `fecha`, `monto`, `absorbido`, `a_resultados`, `documento_de_ajuste_id`, `estado` (`vigente`, `anulada`).

### 5.5 Migraciones y datos existentes

`0000_pro1_recetas`, `0001_pro1_auditoria_permanente`, `0002_pro2_ordenes`, `0003_pro4_preparaciones`, `0004_pro5_costos`. Es un esquema nuevo, sin datos que convertir. En Ventas, una migración rehace la función que filtra por existencia (`0026…:114`). Todas las tablas se clasifican en `privilegios-restringidos.ts`: sin `delete`, salvo recetas sin uso y borradores.

## 6. Permisos y auditoría

| Recurso | Permisos |
|---|---|
| Recetas | `produccion.recetas.ver`, `.crear`, `.editar`, `.eliminar` (sin usos), `.publicar`, `.importar`, `.exportar` |
| Órdenes | `produccion.ordenes.ver`, `.crear`, `.terminar`, `.anular` |
| Costos | `produccion.costos.ver`, `.actualizar` |
| Reportes | `produccion.reportes.ver`, `.exportar` |

- Quien cocina puede terminar un lote **sin ver costos**.
- El cajero no necesita permisos de Producción: solo recibe las opciones para elegir, nunca cantidades ni costos.
- Soporte configura recetas; no termina, anula ni actualiza costos.
- **Auditoría permanente:** `produccion.recetas` (publicar, inactivar, eliminar), `produccion.ordenes` (anular) y `produccion.costos` (actualizar, deshacer). Las órdenes son recurso sensible con `produccion.costos.ver`.

## 7. Casos de uso y contratos

**Nuevo en Inventarios (PRO-0):**

- `inventarios.registrar_entrada_de_produccion`: el lote acepta `fechaDeVencimiento` y `fechaDeFabricacion`. Si el código ya existe con otra fecha, se rechaza.
- Pregunta `inventarios.proponer_lotes { bodegaId, fecha, renglones, apartado }`: responde qué lote usar (primero el que vence antes, nunca vencido) y qué falta. `apartado` es lo que otras líneas de la misma venta ya toman. No pone candados; si otra caja se adelanta, la línea queda por descargar.

**Órdenes que atiende Producción:**

- `produccion.opciones_para_vender { articuloIds, fecha }`: renglones que se eligen o se quitan.
- `produccion.preparar_venta { ventaId, fecha, bodegaId, lineas, apartado }`: guarda la preparación y responde los renglones con lote. Repetirla para la misma línea devuelve lo guardado con lotes nuevos.
- `produccion.cerrar_preparaciones { ventaId }`: al anular.

**Al vender, en la transacción de la venta:** calcular líneas → `preparar_venta` → **una sola** `registrar_salida_por_venta` con todo → costo por línea. Si falta un ingrediente, esa línea completa queda por descargar y las demás salen. El mensaje nombra el ingrediente.

**Terminar un lote, en una transacción:** revisar versión y mes abierto → `registrar_salida_a_produccion` → costo total = insumos + mano de obra + indirectos → `registrar_entrada_de_produccion` → guardar → publicar `produccion.orden_terminada`.

**Anulaciones y devoluciones:**

| Caso | Qué pasa |
|---|---|
| Anular un lote | Se deshacen sus actualizaciones de costo, luego la entrada y luego la salida. Si ya se vendió algo, falla y dice cuánto falta |
| Anular una venta por receta | La pregunta cambia a «¿Ya se había preparado?». **No:** vuelven los ingredientes. **Sí:** merma o salida especial, con lo que ya existe (VCJ-4j) |
| Devolver parte de una venta por receta | Vuelve el dinero; los ingredientes no. `lineas_de_devolucion` ya admite filas sin movimiento |
| Venta con gaseosa y banana split | Anular responde por toda la venta. Para separar, se usa la devolución: la gaseosa vuelve a bodega y el split solo devuelve dinero |

**Producto dañado por accidente** (se quebraron 10 frascos): se registran todos los que salieron y la pantalla lleva al ajuste de Inventarios por los 10. Ahí ya existen el soporte, la aprobación y el aviso de IVA. La merma normal va en la receta.

**Errores:** `receta_circular`, `receta_sin_version_en_la_fecha`, `version_publicada`, `receta_no_es_por_lote`, `receta_no_es_al_vender`, `eleccion_incompleta`, `eleccion_no_permitida`, `orden_no_abierta`, `falta_motivo_de_diferencia`, `producto_ya_usado`, `requiere_produccion`.

## 8. Pantallas

Pensadas para 390 px y para quien no sabe de costos.

1. **Recetas** (Administración): tarjetas con foto, nombre y «Se hace por lote» o «Se hace al vender».
2. **Nueva receta**, en cuatro pasos:
   - *¿Qué hace?* Elegir el producto o crearlo ahí mismo con nombre y unidad, si tiene permiso.
   - *¿Cuándo lo hace?* «Antes, en cantidad» o «Al momento de venderlo», con ejemplos.
   - *¿Qué lleva?* «Para **100 frascos** uso: 60 libras de fresa». «De cada 10 libras, ¿cuántas se pierden al limpiar?» llena la merma.
   - *Revisar:* «Cada frasco le cuesta cerca de **Q13.00**» y «Usar desde hoy».
3. **Hice un lote** (Operación): receta, «¿Cuántos salieron?», lista ya llena con lo esperado y botones − y +. Un botón grande, «Guardar lote». Otro, «Dejar para después», guarda la orden abierta.
   - Si falta algo: «Le faltan 12 libras de azúcar. ¿Ya las compró? Regístrelas primero».
4. **Lotes:** Por hacer, Hechos y Anulados. La ficha muestra «Usó 5 libras más de lo normal».
5. **Mostrador:** al tocar un producto con opciones sube una hoja: «Elija 3 bolas» y «Quitar: cereza». Sin opciones, no pregunta nada. En un combo, pregunta por cada producto que lo necesite.
6. **Costos por poner al día:** «Cambió el precio de compras ya usadas en 3 lotes» y un botón.

En Productos, «Platillo» pasa a **«Se hace aquí (con receta)»**, para que sirva a un taller o a una bloquera. La clave guardada no cambia. La mermelada se vende como «Artículo» normal.

**Excel:** recetas importa y exporta (una fila por ingrediente, crea borradores). Órdenes no. Reportes imprime y exporta.

## 9. Partidas

Roles nuevos: **`costos_pasados_a_produccion`** (llave: mano de obra o gastos indirectos) y **`variacion_de_produccion`**.

| Hecho | Debe | Haber |
|---|---|---|
| Lote terminado | Inventario del producto | Inventario de cada insumo, por tipo + costos pasados a producción |
| Venta de lo hecho por lote | Costo de ventas | Inventario de producto terminado |
| Venta por receta | Costo de ventas | Inventario de los ingredientes; la regla `inventarios-ventas.ts:29` ya lo hace |
| Cambió el costo de un insumo usado | Variación de producción | Inventario del insumo |
| Poner al día los costos | Inventario del producto (lo que queda) + costo de ventas (lo vendido) | Variación de producción |
| Anulación | La partida contraria | |

- `costos_pasados_a_produccion` rebaja el gasto que Planilla y Compras ya registraron. No crea gasto nuevo.
- Al vender, la mano de obra **solo se muestra** en el costo estimado: ya está en el gasto del mes.
- Al cerrar el mes, Producción responde `inventarios.revisar_cierre_del_mes` con un **aviso** si hay costos por poner al día u órdenes abiertas. No bloquea.
- Un cambio puede pasar de la salsa al platillo por lote. Como no hay ciclos, el proceso termina.

## 10. Casos con cifras

**A. Mermelada, receta para 100 frascos**

| | Esperado | Real |
|---|---|---|
| Fresa: 60 lb netas ÷ 0.80 = 75 lb × Q8.00 | 600.00 | 80 lb = 640.00 |
| Azúcar: 40 lb × Q4.50 | 180.00 | 180.00 |
| Pectina: 500 g × Q0.12 | 60.00 | 60.00 |
| Frascos: 100 × Q2.50 | 250.00 | 250.00 |
| Mano de obra / gas | 150.00 / 60.00 | 150.00 / 60.00 |
| **Total** | **1,300.00** (Q13.00 c/u) | **1,340.00** |

- Salieron 98: 1,340.00 ÷ 98 = Q13.6735. Diferencia contra 98 × 13.00 = 1,274.00: **66.00**, de los cuales 40.00 son por más fresa y 26.00 por 2 frascos menos.
- Partida: Debe producto terminado 1,340.00. Haber materia prima 880.00, empaques 250.00, mano de obra 150.00, gas 60.00.
- Hecha el 28-dic-2026 con 180 días de vida: vence el 26-jun-2027.
- Se venden 30: costo 410.20; quedan 929.80.

**B. Sube el costo de la fresa ya usada, de Q8.00 a Q8.50**

- Diferencia: 80 × 0.50 = 40.00. Debe variación 40.00, Haber materia prima 40.00.
- Poner al día: vendido 40 × 30 ÷ 98 = **12.24**; queda en bodega **27.76**. La variación termina en 0.00. El reparto exacto lo da el motor de Inventarios; la prueba debe confirmar estos centavos.

**C. Banana split a Q35.00 con IVA: 2 bolas de fresa, 1 de vainilla, sin cereza**

| Ingrediente | Cuenta | Costo |
|---|---|---|
| Banano | 1 × 1.00 | 1.00 |
| Helado de fresa | 2 × 3 oz ÷ 0.90 = 6.6667 oz = 0.4167 lb × 32.00 | 13.33 |
| Helado de vainilla | 3 oz ÷ 0.90 = 3.3333 oz = 0.2083 lb × 30.00 | 6.25 |
| Crema | 1 oz = 0.0625 lb × 20.00 | 1.25 |
| **Costo** | | **21.83** |

- En régimen general: venta neta 31.25, IVA 3.75, ganancia bruta 9.42. En pequeño contribuyente no se separa ese IVA.
- **Falta vainilla y además lleva una gaseosa:** la gaseosa sale; el split completo queda por descargar. Se registra la compra con su fecha real y sale después con los mismos sabores.

**D. Concreto, 6.5 m³ por pedido** (cifras para probar la cuenta, no una dosificación)

- Cemento: 8.5 × 6.5 ÷ 0.98 = 56.3776 sacos × 85.00 = 4,792.10
- Arena: 0.55 × 6.5 = 3.575 m³ × 160.00 = 572.00
- Piedrín: 0.75 × 6.5 = 4.875 m³ × 210.00 = 1,023.75
- **Total 6,387.85**. El agua va en la preparación, sin costo.
- Si es para una obra propia: se hace por lote y sale con «Salida a obra», que ya existe.

**E. Concentrado, 10 quintales** (no es una ración recomendada)

- Maíz 6 × 160 + soya 2.5 × 320 + minerales 1 × 240 + melaza 0.5 × 100 = 2,050.00, es decir **Q205.00 el quintal**.
- Ganadería usa 2: 410.00. Si el maíz es cosecha propia, entra a su costo de Cultivos.

**F. Receta dentro de receta:** el split lleva 1 oz de jarabe. Si el jarabe es por lote, sale 1 oz de jarabe. Si es al vender y su receta de 16 oz usa 4 oz de cacao y 8 de azúcar, salen 0.25 y 0.50 oz.

## 11. Pasos, un commit cada uno

| Paso | Qué | Quién | Espera a |
|---|---|---|---|
| **PRO-0** | Inventarios: vencimiento en la entrada de producción, `proponer_lotes`, filtro de movimientos con Producción | backend | — |
| **PRO-1a** | Módulo, tablas de recetas, publicar, ciclos y vigencia por fecha | backend | — |
| **PRO-1b** | Costo esperado y Excel | backend | 1a |
| **PRO-1c** | Pantallas de recetas | frontend | 1b |
| **PRO-2** | Órdenes: abrir, terminar y anular | backend | 0, 1a |
| **PRO-2c** | «Hice un lote» y lista | frontend | 2 |
| **PRO-3** | Contabilidad: roles, partida del lote y su anulación | backend | 2, contador |
| **PRO-4a** | Ventas: `preparar_venta`, descarga por receta, pedidos, combos y «Por descargar» | backend | 0, 1a |
| **PRO-4b** | Ventas: anular, devolver, impedimento al apagar | backend | 4a |
| **PRO-4c** | Mostrador con opciones; nombre nuevo en Productos | frontend | 4b |
| **PRO-5** | Diferencias de costo, poner al día, aviso del cierre y su partida | backend | 2, 3 |
| **PRO-5c** | Pantalla de costos por poner al día | frontend | 5 |
| **PRO-6** | Reportes: costo y margen, esperado contra real, rendimiento, uso por ventas contra conteo | backend y frontend | 4b, 5 |
| **PRO-QA** | Casos A a F a 390 px, y con cada módulo apagado | pruebas-qa | Todo |

- Con PRO-2c, un negocio por lote ya trabaja completo sin Contabilidad. Con PRO-3 y PRO-5 queda completo el que sí la lleva.
- PRO-1 y PRO-0 pueden ir a la par. PRO-4a toca las mismas piezas de Ventas que factura electrónica: conviene que no vayan a la vez.

**Riesgos que las pruebas deben cubrir**

- Dos cajas cobrando lo mismo: una sola orden con todos los artículos evita bloqueos cruzados.
- El mismo artículo suelto y como ingrediente en una venta: no tomar dos veces el mismo lote.
- Anular un lote con costos ya puestos al día: inventario y variación en cero.
- Merma de una venta anulada con varios ingredientes: VCJ-4j se probó por documento, no con recetas.

## 12. Preguntas

### Para el dueño (una)

**¿Entra en la primera versión lo que se parte en varios productos?** Por ejemplo, una res en cortes, o leche en queso y suero.

- a) **No; se hace como paso siguiente (recomendada).** Producción sale antes y completa para comida, mezclas y concentrado. Hay que decidir cómo se reparte el costo entre los cortes, y eso merece su propio diseño.
- b) Sí, desde el inicio. Conviene si uno de los primeros clientes será carnicería o lechería.

### Las contestan los agentes del proyecto

- **`contador-guatemala`, antes de PRO-3 y PRO-5:** rubro y nombre de los dos roles; poner al día sin umbral en lugar de P-3; no asentar mano de obra en lo que se hace al vender; límite de gastos fijos cuando se produce poco (NIIF 13.8-13.11); IVA de ingredientes perdidos ya preparados.
- **`representante-del-usuario`, antes de PRO-1a:** que el sustituto lo elija siempre una persona, porque cambia un texto ya escrito; el 10 % para pedir motivo; el nombre «Se hace aquí (con receta)»; el extra con precio como producto aparte.
