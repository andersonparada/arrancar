# Producción: diseño definitivo (28-12-2026)

**Estado:** diseño cerrado con la revisión del contador y las decisiones del representante. No se corrieron pruebas ni se consultó la base; el código citado se leyó hoy en `union-c`.

**Marcas:** [D] lo dijo el dueño; [K] contador; [U] representante; [C] comprobado hoy en el código; [M] decisión mía, por revisar (§15). En lo contable manda [K].

**Rutas:** relativas a `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c`; `srv/` es `servidor/src/modulos/`.

## 1. Resumen

- **Un módulo, `produccion`**, que depende solo de Inventarios. Cada receta produce un artículo y dice cuándo se hace:
  - **Por lote** (mermelada, concentrado): «Hice un lote» saca los ingredientes y mete el producto a la bodega. Después se vende como cualquier artículo.
  - **Al vender** (banana split, concreto por pedido): al cobrar salen los ingredientes.
- **Las dos formas van en la primera versión** [D]. El módulo no se ofrece a clientes hasta que ambas estén completas [U].
- Al vender **no se suma el producto a la bodega**: entraría y saldría en el mismo instante. La ficha y los reportes muestran «Preparados y vendidos: 12» y su costo [U]. Se le avisa al dueño (§15).
- **La merma normal es costo del lote; lo dañado es gasto** y sale por un ajuste de Inventarios [K].
- **Orden acordado de los módulos nuevos:** Factura electrónica, Presupuestos, «Me llegó», y luego Órdenes de compra y Producción. Se trabaja en rama aparte. PRO-4 nunca va a la vez que Factura electrónica, porque tocan las mismas piezas de Ventas.

### 1.1 Qué cambió con las revisiones

| Borrador | Definitivo | Origen |
|---|---|---|
| Todo lo gastado de más quedaba en el costo | Se separa lo usado de lo perdido, por ingrediente y en el producto | [K] C-1 |
| Un lote debía producir algo | Se puede guardar «Se perdió todo» | [K] C-2 |
| Queso en maduración como producto terminado, con ajuste por el peso | Dos recetas por lote: en proceso y terminado | [K] C-3 |
| Costos que cambian: «lo vendido» a costo de ventas | Cada parte va a la cuenta de su salida | [K] C-5 |
| Aviso al cerrar con costos por poner al día | Aviso cada mes; **bloquea en diciembre** | [K] |
| Una pregunta en «Hice un lote» | Dos: para cuántos preparó y cuántos salieron | [U] |
| Devolver parte: los ingredientes nunca vuelven | Se pregunta qué pasó | [K] |
| Lotes planeados e importar Excel, desde el inicio | Pasan a PRO-7 y PRO-1d | [U] |
| Opciones al vender dentro de PRO-4 | Paso propio, PRO-4d | [U] |

### 1.2 Cómo resolví las contradicciones

- **Devolución parcial.** El representante decidió que solo vuelve el dinero. El contador muestra que no siempre es así. **Rige el contador:** tres respuestas (§8.3).
- **Motivo por diferencia.** El representante propuso «Se perdió», «Se usó más», «Rindió menos» y «Otro». El contador necesita saber si va al costo o al gasto. Quedan **tres botones**, con nota opcional (§7.2). El 10 % sirve para preguntar, no para decidir si es normal.
- **Mano de obra.** Apagada de fábrica [U], pero con Contabilidad activa se **pregunta** al empezar y se recomienda «Sí» [K]. Mientras nadie conteste, vale «No».
- **Cierre.** «Avisa, no bloquea» [U] vale de enero a noviembre. En diciembre bloquea [K].

## 2. Lo comprobado en el código

| Hecho | Consecuencia |
|---|---|
| `registrar_salida_a_produccion`, `registrar_entrada_de_produccion`, `ajustar_costo_de_origen` y `anular_documento_de_origen` ya existen | Producción usa el kardex sin tablas nuevas de existencia |
| La entrada de producción manda `fechaDeVencimiento: null`, y `lote.ts` lo rechaza si el artículo vence | PRO-0a |
| Un documento de Inventarios con `moduloDeOrigen` queda sin partida: la hace el módulo | Producción publica sus propios eventos |
| `ajustes` nacen por aprobar y no mueven nada. Un faltante exceptuado sin soporte al aprobar queda «Requiere factura», y completarlo después no quita la marca | La pérdida **no** se aprueba sola: quedaría «Requiere factura» y habría que resolverla a mano (§6.2) [K] |
| El recálculo de una salida cuyo módulo asienta lo suyo se omite en Contabilidad | El ajuste de una pérdida **no lleva** `modulo_de_origen`; si lo llevara, su recálculo no se asentaría |
| `CUENTA_POR_MODULO` decide dos cosas: la cuenta de lo que un módulo sacó y la de lo que un módulo produjo (`cuentaDeQuienProdujo`) | Sumar `produccion` ahí, sin más, mandaría a variación lo que consumió Ganadería, y la variación no llegaría a cero. Hay que separar las dos listas (§10.3) |
| `lineas_de_devolucion` exige cantidad mayor que cero y un solo movimiento por fila | Devolver una receta pide una tabla hija (§6.4) |
| `reclasificar_salida_por_venta` recibe una sola causa | Se le suma la causa por artículo |
| `cuentas-por-cobrar.productos` ya admite `platillo` con `descarga = 'receta'`, bloqueado por `RequiereProduccion` en `calculo-de-lineas.ts` | Se reemplaza el bloqueo |
| Solo miran `descarga = 'existencia'`: `lineasConDescarga`, `pendientes-de-descarga.drizzle.ts`, `reportes-de-ventas/lineas.consulta.ts` y `empresas_con_mercaderia_sin_salir` | Los cuatro cambian en PRO-4a |
| `existencia_minima` se captura, pero no hallé código que avise. El conteo congela lo que devuelve `existenciasDeLaBodega` | Lo hecho al vender se marca para que tampoco salga después (§6.3) |

## 3. Alcance

**Primera versión:** recetas con versiones; por lote y al vender; merma por ingrediente; cualquier unidad convertible; sustitutos; «elija 3 bolas» y «sin cereza»; una receta por lote como ingrediente de otra; lote y vencimiento; mano de obra e indirectos; pérdidas; anulación y devolución; costos que cambian; Contabilidad; exportar recetas; reportes.

| Queda fuera | Mientras tanto | Cuándo |
|---|---|---|
| Lotes planeados («Dejar para después», «Por hacer») | Se anota el lote cuando ya se hizo | PRO-7 |
| Receta al vender dentro de otra al vender | Se ponen sus ingredientes directamente; el mensaje lo explica | PRO-7 |
| Uso por ventas contra conteo | El conteo de Inventarios ya muestra la diferencia | PRO-7 |
| Preparar sin vender para el dueño o el personal | Salida especial de Inventarios con los ingredientes | PRO-7 |
| Importar recetas | Se escriben en pantalla | PRO-1d |
| Un insumo que da varios productos | Pregunta al dueño (§15) | Diseño aparte |
| Extra con precio | Otro producto con su receta: «Extra de queso», Q5 | Decidido [U] |
| Producto que tarda días | Dos recetas por lote (caso G) | Ya cubierto |

## 4. Módulo y convivencia

`clave: 'produccion'`, `dependeDe: ['inventarios']`, esquema `produccion`. Ventas suma `'produccion'` a su `usaTablasDe`. Producción no lee tablas de Ventas, así que no hay círculo. Todo pasa por el mediador.

| Módulo | Encendido | Apagado |
|---|---|---|
| Inventarios | Obligatorio | No se puede encender Producción |
| Ventas y cobros | Se ofrece «Al momento de venderlo» | Solo por lote; las recetas al vender quedan guardadas |
| Contabilidad | Hace las partidas | Se guardan los montos, sin partida |
| Cultivos | La cosecha es un ingrediente más, a su costo | Igual, con insumos comprados |
| Ganadería | Consume el concentrado como cualquier insumo | Se vende o se gasta |
| Planilla | El sueldo de producción ya tiene cuenta; sirve para el tope del mes | La mano de obra se escribe y no hay con qué compararla |

**Apagar Producción** se impide con productos por receta activos o ventas de receta por descargar; lo declara Ventas en `impedimentosAlDesactivar`. Con costos por poner al día, lo impide Producción misma [M]: apagada, nadie podría dejar la variación en cero. Si aun así llega una venta por receta, falla con `requiere_produccion`.

## 5. Configuración

Niveles empresa e instalación, declaradas en `modulo.ts`.

| Variable | De fábrica | Regla |
|---|---|---|
| `produccion.costos.incluir_mano_de_obra` | `false` | Auditada y con motivo. Rige para lotes nuevos; no recalcula los hechos |
| `produccion.lotes.diferencia_que_pide_explicacion` | `10` (%) | `0` = siempre; vacío = nunca |
| `produccion.lotes.codigo_automatico` | `true` | Propone el código del lote |

- **Pregunta inicial.** Con Contabilidad activa y sin valor guardado para la empresa, se pregunta «¿Quiere sumar los sueldos y el gas al costo de lo que hace?»: «Sí (recomendado)», «No» o «Contestar después», ninguna marcada; ayuda: «Así sabe cuánto le cuesta de verdad cada producto. Vale para los lotes nuevos; los ya hechos no cambian. Si tiene contador, pregúntele». No frena; sin respuesta vale «No»; el aviso discreto sale solo a quien puede contestar; sin Contabilidad no se pregunta (se pregunta al activarla). La primera respuesta la da quien tiene `produccion.costos.actualizar`, con un caso de uso propio de Producción que escribe solo esa variable con el motivo «Respuesta inicial de la empresa» (`configuracion.gestionar` es solo de soporte); los cambios posteriores, soporte con motivo. **Seguridad revisa ese caso de uso antes de PRO-3.** Si dice No, hay un aviso en el cierre de diciembre [K].
- Al vender sin existencia rige la variable actual, `cuentas-por-cobrar.inventario.sin_existencia`.
- **No existe** umbral de materialidad: P-3 queda sin efecto [K].

**Fijo, sin opción:** no hay existencia negativa, no hay recetas circulares, no se edita una versión publicada y un doble toque no hace dos lotes.

## 6. Datos

Todas las tablas llevan `id`, `empresa_id`, `marcasDeTiempo`, `autoria`, `politicaPorEmpresa()`, único `(id, empresa_id)` y llaves compuestas con índice. Todas se clasifican en `privilegios-restringidos.ts`. Solo admiten `delete` las cuatro de recetas.

### 6.1 Recetas

**`produccion.recetas`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `articulo_id` | uuid | no | A `inventarios.articulos`. Único parcial `(empresa_id, articulo_id) where activa` |
| `nombre` | text | no | 1–120. Único normalizado, solo entre las activas |
| `se_hace` | text | no | `in ('por_lote', 'al_vender')`. No cambia si ya tiene usos |
| `copiada_de_id` | uuid | sí | La receta que reemplazó |
| `activa` | boolean | no | `true` |

**`produccion.versiones`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `receta_id`, `numero` | uuid, integer | no | Únicos juntos |
| `estado` | text | no | `in ('borrador', 'publicada')`; un borrador por receta |
| `vigente_desde` | date | sí | Obligatoria al publicar; única por receta y nunca anterior a la última publicada |
| `rendimiento` | numeric(14,4) | no | `> 0` |
| `unidad_id` | uuid | no | A `inventarios.unidades` |
| `mano_de_obra`, `gastos_indirectos` | numeric(14,2) | no | `default 0`, `>= 0`; por tanda, a producción normal |
| `dias_de_vida` | smallint | sí | `> 0` |
| `preparacion` | text | sí | Hasta 4,000; aquí va lo que no se inventaría, como el agua |

Rige la última publicada con `vigente_desde` ≤ la fecha del hecho.

**`produccion.renglones`:** `version_id`, `orden` smallint (únicos juntos), `nombre` text, `veces` smallint `default 1` (1 a 20), `se_elige_al_vender` boolean `false` y `se_puede_quitar` boolean `false` (los dos, solo en recetas al vender).

**`produccion.articulos_de_renglon`:** `renglon_id`, `articulo_id` (únicos juntos), `cantidad` numeric(14,4) `> 0` (neta, por cada vez), `unidad_id`, `merma_porcentaje` numeric(5,2) de 0 a 99.99, `principal` boolean con único parcial por renglón.

- Un disparador impide cambiar o borrar renglones de una versión publicada (`search_path` terminado en `pg_temp`).
- **Cantidad que sale:** `neta × veces × cantidad preparada ÷ rendimiento ÷ (1 − merma)`. Se redondea una vez a 4 decimales en la unidad de la receta; Inventarios la pasa a la unidad base.
- **Al publicar se rechaza:** un círculo (`receta_circular`, con candado por empresa), un renglón sin principal, una unidad sin conversión, una receta al vender dentro de otra y una cantidad que en la unidad base da cero (`ingrediente_muy_pequeno`: «Use una unidad más pequeña para este artículo»).

### 6.2 Lotes

**`produccion.ordenes`**

| Columna | Tipo | Nulo | Regla |
|---|---|---|---|
| `anio`, `numero` | smallint, integer | no | Únicos por empresa |
| `clave_de_captura` | uuid | no | Única por empresa |
| `version_id` | uuid | no | |
| `fecha` | date | no | Cuándo se hizo; mes abierto |
| `bodega_de_insumos_id`, `bodega_de_producto_id` | uuid | no | |
| `cantidad_preparada` | numeric(14,4) | no | `> 0`: «¿Para cuántos preparó?» |
| `cantidad_producida` | numeric(14,4) | sí | `>= 0`: los buenos |
| `cantidad_danada` | numeric(14,4) | no | `default 0`: salieron y se dañaron |
| `mano_de_obra`, `gastos_indirectos` | numeric(14,2) | no | `default 0` |
| `costo_de_insumos`, `costo_total`, `costo_esperado` | numeric(14,2) | sí | Al terminar; el esperado es una foto del día |
| `lote_id`, `vence_el` | uuid, date | sí | Según el artículo |
| `documento_de_salida_id`, `documento_de_entrada_id` | uuid | sí | A `inventarios.documentos`; únicos |
| `diferencia_confirmada` | boolean | no | `false`: dijo que el rendimiento es normal |
| `nota_de_diferencia` | text | sí | 1–300 |
| `estado` y columnas de anulación | text… | no | `in ('abierta', 'terminada', 'anulada')`. En esta versión nadie crea `abierta` |

Check de `terminada`:
- si `producida + dañada > 0`, exige costos y los dos documentos;
- si es cero («Se perdió todo»), documentos y lote nulos, y mano de obra, indirectos y costo total en 0.

Índices: `(empresa_id, fecha, estado)`, `version_id` y cada bodega. RLS: además de la empresa, `politicaPorAlcance(ALCANCE_DE_BODEGAS, …)` sobre **las dos** bodegas, como en `cosechas`.

**`produccion.consumos_de_orden`:** `orden_id`, `renglon_id` (nulo si se agregó), `articulo_id`, `lote_id` (nulo), `unidad_id`, `cantidad_esperada`, `cantidad_usada` (va al costo), `cantidad_perdida` (va al ajuste), `diferencia_confirmada`, `costo` numeric(14,2), `movimiento_id`. Único `(orden_id, articulo_id, lote_id)` con `nulls not distinct`. Usada más perdida debe ser mayor que cero. Se ve si se ve su orden.

**`produccion.perdidas_de_orden`:** `orden_id`, `ajuste_id` (a `inventarios.ajustes`, único). Uno por bodega: máximo dos por lote. La causa y el soporte viven en cada línea del ajuste.

**La pérdida que espera aprobación.** El contador pidió que lo perdido no siga contando como existente. No se aprueba sola: quedaría «Requiere factura» y habría que resolverla a mano [K]. Queda así [M]:
- Se crea un ajuste normal con `origen = 'produccion'` y sin `modulo_de_origen`. Se aprueba con las reglas y permisos de hoy.
- Mientras espera, esa cantidad queda **apartada**: ninguna salida puede tomarla (`cantidad_apartada_por_perdida`) y las existencias muestran «5 lb por aprobar como pérdida». Se revisa en un solo punto, donde Inventarios mueve la existencia, con el candado del artículo ya tomado. El propio ajuste se excluye al aprobarse.
- Sin aprobar, **ningún mes cierra** [K] (solo las de `origen = 'produccion'`; los demás ajustes por aprobar siguen como aviso): «Hay 1 pérdida de producción por aprobar. Apruébela o rechácela. Si el acta está en trámite, puede aprobarla y completar el soporte después; mientras tanto queda "Requiere factura"».
- Si quien aprueba lo rechaza, lo apartado vuelve a estar disponible. Al rechazar se avisa: «Esta cantidad vuelve a contar como existente. Si de verdad se perdió, anule el lote y anótelo de nuevo». El lote muestra «Pérdida rechazada» y es un aviso del cierre mientras siga vigente (se deduce del estado del ajuste, sin columna nueva; PRO-2).

### 6.3 Cambios en Inventarios

- `ajustes.origen` admite `'produccion'`; índice parcial de esos ajustes por aprobar.
- `articulos.lleva_existencia` boolean `not null default true`. Producción lo pone en `false` al publicar una receta al vender. Con `false` y saldo cero, el artículo no sale en mínimos, conteos ni «sin existencia», y no admite entradas nuevas (`articulo_sin_existencia`), salvo devoluciones y anulaciones. Lo que quede se puede sacar.

### 6.4 Ventas por receta

**`produccion.preparaciones`**, una por línea vendida: `venta_id` y `linea_de_venta_id` (sin llave, porque Ventas no es dependencia), `version_id`, `cantidad` numeric(14,4) `> 0`, `vigente` boolean. Único parcial `(linea_de_venta_id) where vigente`.

**`produccion.renglones_de_preparacion`:** `preparacion_id`, `renglon_id`, `articulo_id`, `cantidad`, `unidad_id`, `quitado` boolean. Guarda lo elegido: lo pendiente sale igual aunque la receta cambie. No guarda costo; está en el kardex.

**En `cuentas_por_cobrar`:**
- `lineas_de_devolucion.destino_de_receta` text nulo: `in ('no_preparado', 'perdido', 'consumido')`.
- Tabla `insumos_devueltos`: `linea_de_devolucion_id`, `movimiento_de_salida_id`, `cantidad_base` numeric(14,4), `documento_de_inventario_id`, `costo_al_registrar` numeric(14,2). Único `(linea_de_devolucion_id, movimiento_de_salida_id)`. Política por su devolución.

### 6.5 Costos que cambian después

- **`produccion.diferencias_de_costo`:** `orden_id`, `evento_id`, `movimiento_id`, `documento_de_costo_id` (nulo), `monto` numeric(14,2) con signo, `contrapartida in ('inventario', 'variacion')`, `actualizacion_id` (nulo mientras espera). Único `(evento_id, movimiento_id)`. Solo RLS por empresa: quien anota la compra puede no ver la bodega de producción.
- **`produccion.actualizaciones_de_costo`:** `orden_id`, `fecha`, `monto`, `absorbido`, `a_resultados`, `documento_de_ajuste_id` (nulo si no hay entrada), `estado in ('vigente', 'anulada')` y columnas de anulación.
- La escucha busca las órdenes afectadas con una función `security definer` que filtra por la empresa de la transacción, declarada en `ejecucion-de-funciones*.ts` y sin `execute` para `public`, como en Cultivos.

### 6.6 Migraciones y datos existentes

Cada módulo toma el número que siga en su carpeta.

| Módulo | Migraciones |
|---|---|
| `produccion` | `0000_pro1_recetas`, `0001_pro1_disparadores`, `0002_pro1_auditoria_permanente`, `0003_pro2_lotes`, `0004_pro4_preparaciones` (hechas); `0005_pro5_costos`, `0006_pro5_funciones`, `0007_pro4d_porciones` (hechas) |
| `inventarios` | `0042_pro0_origen_y_existencia`, `0043_pro0_lleva_existencia`, `0044_pro6_indice_por_linea_de_origen` (hechas) |
| `contabilidad` | `0047_pro3_roles_de_produccion` (hecha) |
| `cuentas-por-cobrar` | `0058_pro4_receta` (rehace `empresas_con_mercaderia_sin_salir`), `0059_pro4_devolucion_de_receta` (hechas) |

El esquema nace vacío. Las filas existentes no cambian: `lleva_existencia` entra en `true` y `destino_de_receta` en nulo. Las migraciones de Inventarios y de Ventas no van en paralelo con otras del mismo módulo.

## 7. Por lote

### 7.1 Guardar un lote, en una transacción

1. Revisar versión, bodegas, mes abierto y clave de captura.
2. `registrar_salida_a_produccion` por lo **usado**.
3. Costo total = insumos usados + mano de obra + indirectos.
4. `registrar_entrada_de_produccion` por `producida + dañada`, con código de lote, fabricación y vencimiento.
5. `registrar_perdida_de_produccion` por lo perdido y lo dañado.
6. Guardar y publicar `produccion.orden_terminada`.

La mano de obra propuesta es la de la receta × lo **preparado** ÷ el rendimiento [K]. Si se escribe más, avisa que con poca producción el gasto fijo no debe cargarse completo a pocos frascos [K].

### 7.2 «¿Qué pasó?»

Sale cuando un ingrediente o lo que salió se aparta del porcentaje configurado. Compara **cada ingrediente** y el **rendimiento**, no solo el total.

| Botón | Efecto |
|---|---|
| **Así sale normalmente** | Se queda en el costo |
| **Se echó a perder o se dañó** | Pide cuánto y la causa de ese ingrediente; sale por ajuste |
| **Anoté mal** | Vuelve a la cantidad |

**Con la respuesta del representante** (reemplaza la tabla en los textos): ninguno viene marcado; la ayuda de «Así sale normalmente» es «No se perdió nada: se usó más o menos, o rindió distinto»; «Se echó a perder o se dañó» sale solo si se usó más o salió menos; se responde por cada diferencia y la nota es opcional. La causa se pide por ingrediente y también por el producto dañado, sin ninguna marcada; la ayuda de caso fortuito dice «Un descuido en la cocina no es caso fortuito» [K]. Quien cocina no ve costos, IVA ni la palabra «ajuste».

El enlace «Algo se echó a perder» está **siempre visible**: 5 libras de 75 son 6.7 % y no llegarían a la pregunta.

### 7.3 Se perdió todo

Los ingredientes van completos al ajuste. No hay entrada, y los sueldos y el gas se quedan en el gasto donde ya están [K].

### 7.4 Anular

Con mes abierto. Orden: deshacer sus actualizaciones de costo, luego sus pérdidas, luego la entrada y por último la salida. Si el mes ya cerró o algo ya se vendió, falla con `producto_ya_usado` o `mes_cerrado`, dice cuánto falta y ofrece ir al ajuste [K].

### 7.5 Cambiar la forma de hacerlo

Con usos no se edita. «Cambiar la forma de hacerlo» inactiva la receta y crea otra copiada. Si queda existencia, avisa. Si la persona puede editar productos, el de Ventas cambia en el mismo paso; si no, avisa que falta.

## 8. Al vender

### 8.1 En la transacción de la venta

1. Ventas calcula sus líneas.
2. `produccion.preparar_venta` guarda la preparación y responde los ingredientes con su lote, primero el que vence antes.
3. **Una sola** `registrar_salida_por_venta` con toda la venta.
4. El costo se suma por línea.

Si falta un ingrediente, esa línea completa queda por descargar, el resto sale y el mensaje nombra el ingrediente. La factura lleva el producto vendido, nunca los ingredientes.

**Sustitutos:** siempre los elige una persona [U]. En «Por descargar», con «Usar otro ingrediente», solo entre los que la receta permite. En el mostrador, solo si la receta lo marca.

### 8.2 Anular una venta

«¿Ya se había preparado?», sin respuesta marcada. **No:** vuelven los ingredientes. **Sí:** merma o salida especial con la pieza que ya existe, ahora con **causa por ingrediente** [K]: la fresa puede ser perecedera; el vaso, no. El dinero y la segunda persona siguen las reglas de hoy.

### 8.3 Devolver una parte

| Respuesta | Bodega | Costo |
|---|---|---|
| **No se había preparado** | Vuelven los ingredientes de esa cantidad, en proporción a cada salida | Sale de costo de ventas |
| **Se preparó y se perdió** | Vuelven y salen por ajuste el mismo día | De costo de ventas a faltantes |
| **El cliente lo consumió** | Nada | Se queda en costo de ventas |

Textos (representante): solo para lo que se hace al vender, por línea y sin marcar, «¿Qué pasó con lo que devuelve?»: «No se había preparado» (ayuda: vuelven los ingredientes), «Se preparó y se perdió» (mismo permiso y autorización que hoy; la pantalla dice quién puede autorizar) y «El cliente se lo comió o se lo quedó» (clave `consumido`). Reemplaza «solo vuelve el dinero».

La última devolución de una línea cierra las cantidades, sin restos por redondeo. «Se perdió» pide el mismo permiso y la misma autorización que hoy exige la merma de una venta anulada.

## 9. Contratos

| Contrato | Cambio |
|---|---|
| `inventarios.registrar_entrada_de_produccion` | El lote acepta `fechaDeVencimiento` y `fechaDeFabricacion`; si el código existe con otra fecha, se rechaza |
| `inventarios.proponer_lotes` (pregunta, nueva) | Bodega, fecha, renglones y lo ya tomado por la misma venta. Responde lote por renglón y qué falta. Nunca propone vencidos ni lo apartado |
| `inventarios.registrar_perdida_de_produccion` (nueva) | Crea el ajuste por aprobar. Lo aprueba en el acto solo si la empresa no pide aprobación, la persona puede aprobar y ninguna línea espera soporte. Si le falta el permiso, queda por aprobar; no rechaza el lote |
| `inventarios.anular_perdida_de_produccion` (nueva) | Rechaza la que espera o anula la aprobada |
| `inventarios.marcar_si_lleva_existencia` (nueva) | Para lo que se hace al vender |
| `inventarios.registrar_perdida_de_devolucion` (nueva) | Faltante ya autorizado al devolver «se perdió» |
| `inventarios.reclasificar_salida_por_venta` | Suma `causasPorArticulo` |
| `produccion.opciones_para_vender` | Lo que se elige o se quita; nunca cantidades ni costos |
| `produccion.preparar_venta` | Repetirla para la misma línea devuelve lo guardado, con lotes nuevos |
| `produccion.cambiar_ingrediente` | Para «Usar otro ingrediente» |
| `produccion.cerrar_preparaciones` | Al anular la venta |
| `cuentas-por-cobrar.cambiar_descarga_de_producto` | Para §7.5 |

**Eventos nuevos:** `produccion.orden_terminada`, `orden_anulada`, `insumos_recalculados`, `costos_actualizados` y `actualizacion_anulada`. Dinero en centavos enteros.

**Errores:** `receta_circular`, `receta_sin_version_en_la_fecha`, `version_publicada`, `ingrediente_muy_pequeno`, `receta_no_es_por_lote`, `receta_no_es_al_vender`, `eleccion_incompleta`, `eleccion_no_permitida`, `falta_explicar_la_diferencia`, `producto_ya_usado`, `requiere_produccion`, `cantidad_apartada_por_perdida`, `articulo_sin_existencia`.

## 10. Contabilidad

### 10.1 Roles nuevos [K]

| Rol | Reglas |
|---|---|
| `costos_pasados_a_produccion` | Llave obligatoria: mano de obra o gastos indirectos. Resultados, saldo acreedor, nunca ingreso. Rubros: `costo_de_produccion` (sugerido), `gastos_de_administracion`, `gastos_de_venta`. Usa la opción `ingresosPorRubro`, que ya admite cuentas acreedoras de costo |
| `variacion_de_produccion` | Rubros `costo_de_produccion` o `costo_de_ventas`; sin ingresos; detalle por orden |

Las cuentas sugeridas toman los primeros números libres del grupo 5.1 de la nomenclatura.

### 10.2 Partidas

| Hecho | Debe | Haber |
|---|---|---|
| Lote terminado | Inventario del producto | Inventario de cada insumo por tipo + costos pasados a producción |
| Pérdida aprobada | Faltantes de inventario (sin soporte, su cuenta) | Inventario de lo perdido |
| Venta de lo hecho por lote | Costo de ventas | Inventario del producto |
| Venta por receta | Costo de ventas | Inventario de los ingredientes |
| Cambió el costo propio de un insumo ya usado | Variación de producción | Inventario del insumo |
| Flete o rebaja de un insumo ya usado | Variación de producción (la hace Inventarios; Producción no la repite) | Puente o gasto de la compra |
| Poner al día | La cuenta de **cada** salida + inventario de lo que queda | Variación de producción |
| Anulaciones | Partida contraria | |

Al vender, la mano de obra se muestra y no se asienta [K].

### 10.3 Cambios en las reglas

1. `MODULOS_QUE_ASIENTAN_SU_SALIDA`: agregar `produccion`.
2. `CUENTA_POR_MODULO`: agregar `produccion` con su variación, para lo que Producción **sacó**.
3. `cuentaDeQuienProdujo` pasa a una lista propia, **solo con Cultivos**. Lo que Producción ajusta va siempre a la cuenta de su salida.
4. Regla nueva para cada evento de §9.

Se respeta la opción de la empresa sobre lo ya salido (`ajusteDeLoSalido`), igual que en un flete.

### 10.4 Costos que cambian

Producción escucha `costo_recalculado`, `costo_ajustado` y `documento_anulado` [K]. «Poner al día todo» sigue la cadena (de la salsa al platillo por lote) hasta terminar; si en 20 vueltas no acaba, lo que reste sigue pendiente. La fecha es la del mes en que cambió el costo si sigue abierto; si no, la del primer mes abierto; nunca antes de la entrada del lote. Un lote sin entrada no genera diferencias: lo suyo salió por ajuste.

### 10.5 Cierre de mes

| Pendiente | Enero a noviembre | Diciembre |
|---|---|---|
| Venta por receta sin descargar | Bloquea | Bloquea |
| Pérdida de producción por aprobar | Bloquea [K] | Bloquea |
| Costos por poner al día | Aviso, con botón | **Bloquea** |
| Se pasó a producción más de lo gastado | Aviso | Aviso fuerte |
| Contabilidad activa y sin mano de obra en el costo | — | Aviso |

**Tope del mes.** Mano de obra gastada: cuentas del rol `mano_de_obra_de_produccion`. Indirectos: las demás cuentas del rubro costo de producción, sin la variación ni los costos ya pasados. Si el gasto está en administración o ventas, el reporte dice «No se puede comparar» y no inventa una cifra. Muestra aparte la mano de obra no deducible.

## 11. IVA [K]

| Hecho | Tratamiento |
|---|---|
| Convertir insumos en producto | No genera IVA |
| Merma normal | Consumo, no faltante |
| Pérdida, preparado y perdido | Faltante: genera IVA salvo perecedero, caso fortuito o delito con soporte. Causa por ingrediente; base, su costo |
| Frascos llenos rotos | Generan IVA aun con papel, salvo caso fortuito o delito |
| Comida del dueño, su familia o empleados | Retiro; base no menor al costo. No es merma |
| Régimen sin débito | No marca factura |

Base legal [K]: Ley del IVA, arts. 3 num. 7, 4 num. 6 y 13 num. 4; reglamento, art. 5. Los párrafos 13.8, 13.10 y 13.11 de NIIF para las PYMES quedan **por cotejar con la edición 2025** y no se citan en pantalla.

## 12. Permisos, auditoría y Excel

| Recurso | Permisos |
|---|---|
| Recetas | `produccion.recetas.ver`, `.crear`, `.editar`, `.eliminar` (sin usos), `.publicar`, `.exportar`; `.importar` con PRO-1d |
| Lotes | `produccion.ordenes.ver`, `.crear`, `.anular` |
| Costos | `produccion.costos.ver`, `.actualizar` (también contesta la pregunta inicial de mano de obra, §5) |
| Reportes | `produccion.reportes.ver`, `.exportar` |

- Quien cocina guarda lotes **sin ver costos**: el servidor no se los manda.
- El cajero no necesita permisos de Producción.
- Soporte configura recetas; no hace lotes, no anula ni actualiza costos.
- **Auditoría permanente:** `produccion.recetas` (publicar, inactivar, reactivar, eliminar, cambiar la forma), `produccion.ordenes` (anular), `produccion.costos` (actualizar, deshacer) y `produccion.configuracion`. Órdenes y costos son recursos sensibles con `produccion.costos.ver`.
- **Excel:** recetas exporta y luego importa (una fila por ingrediente, crea borradores); lotes, no; reportes imprime y exporta.

## 13. Pantallas (390 px)

1. **Recetas:** tarjetas con foto y «Se hace por lote» o «Se hace al vender». Las de al vender recuerdan contar la bodega seguido.
2. **Nueva receta**, en cuatro pasos: qué hace, cuándo lo hace, qué lleva y revisar. «De cada 10 libras, ¿cuántas se pierden al limpiar?» llena la merma. Avisa si el artículo no es producto terminado o en proceso, y si un mismo gasto va como ingrediente y como indirecto.
3. **Hice un lote:** receta, **«¿Para cuántos preparó?»** (ya lleno), **«¿Cuántos salieron buenos?»**, lista de ingredientes con − y +, y «Guardar lote». «Se perdió todo» va aparte. Ayuda de mano de obra: «Incluya sueldo, IGSS patronal y prestaciones».
4. **Lotes:** Hechos y Anulados. La ficha dice «Usó 5 libras más de lo normal».
5. **Mostrador:** con opciones sube una hoja: «Elija 3 bolas», «Quitar: cereza». Sin opciones, no pregunta. En un combo, pregunta por cada producto.
6. **Por descargar:** «Falta helado de vainilla» y «Usar otro ingrediente».
7. **Costos por poner al día:** «Cambió el precio de compras ya usadas en 3 lotes», con un botón.
8. **Productos:** «Platillo» pasa a **«Se hace aquí (con receta)»** y debajo «¿Cuándo lo hace?»: «Antes, y sale de bodega» o «Al momento de venderlo». La clave guardada no cambia. Lo hecho por lote también puede quedar como «Artículo».

## 14. Casos con cifras y pasos

### 14.1 Casos

Todos suponen que no había existencia anterior del producto; si la hay, el método de costeo la mezcla. Los montos son **sin IVA** (régimen general).

**A. Mermelada, receta para 100 frascos**

| | Esperado | Real |
|---|---|---|
| Fresa: 60 lb ÷ 0.80 = 75 lb × 8.00 | 600.00 | 80 lb = 640.00 |
| Azúcar: 40 lb × 4.50 | 180.00 | 180.00 |
| Pectina: 500 g × 0.12 | 60.00 | 60.00 |
| Frascos: 100 × 2.50 | 250.00 | 250.00 |
| Mano de obra / gas | 150.00 / 60.00 | 150.00 / 60.00 |
| **Total** | **1,300.00** (13.00 c/u) | **1,340.00** |

*A1. Todo normal; salieron 98.* 1,340.00 ÷ 98 = 13.6735. Diferencia: 1,340.00 − 98 × 13.00 = 66.00. Debe producto terminado 1,340.00; Haber materia prima 880.00, empaques 250.00, costos pasados 210.00. Se venden 30: costo 410.20; quedan 929.80. Hecha el 28-dic-2026 con 180 días de vida: vence el 26-jun-2027.

*A2. Se dañaron 5 lb y 2 frascos.*

| Hecho | Debe | Haber |
|---|---|---|
| Lote de 100 | Producto terminado 1,300.00 | Materia prima 840.00; empaques 250.00; costos pasados 210.00 |
| 5 lb de fresa | Faltantes 40.00 | Materia prima 40.00 |
| 2 frascos | Faltantes 26.00 | Producto terminado 26.00 |

Quedan 98 en 1,274.00, a 13.00. Se venden 30: 390.00; quedan 68 en 884.00. IVA en régimen general: la fresa es perecedera (con acta no paga; sin ella, 4.80) y los 2 frascos llenos rotos pagan 3.12 aun con papel, salvo caso fortuito o delito.

*A3. Se quemó todo.* Ajuste por 640.00 + 180.00 + 60.00 = 880.00; los frascos vacíos no se usaron. Sin entrada; los 210.00 siguen en el gasto. IVA: sin soporte, 105.60 (sobre 880.00); con acta de la fresa, su base de 240.00 no paga 28.80; en un régimen sin débito, 0.00 y sin marca.

**B. La fresa sube de 8.00 a 8.50**

| | A1 | A2 |
|---|---|---|
| Diferencia total | 40.00 | 40.00 |
| Fresa dañada, directo a faltantes | — | 2.50 |
| Pasa por variación | 40.00 | 37.50 |
| 2 frascos dañados | — | 0.75 |
| 30 vendidos | 12.24 | 11.25 |
| En bodega | 27.76 | 25.50 |
| Variación al final | 0.00 | 0.00 |

En el sistema A1 reparte 12.25 y 27.75: la puesta al día va antes de la venta en el orden del día
(1,380.00 × 30 ÷ 98 = 422.45). El centavo de diferencia no es un error.

**C. Banana split a 35.00: 2 bolas de fresa, 1 de vainilla, sin cereza**

- Banano 1.00. Fresa: 2 × 3 oz ÷ 0.90 = 6.6667 oz = 0.4167 lb × 32.00 = 13.33. Vainilla: 0.2083 lb × 30.00 = 6.25. Crema: 0.0625 lb × 20.00 = 1.25. **Costo: 21.83.**
- Régimen general: venta neta 31.25, IVA 3.75, ganancia bruta 9.42.
- **Pequeño contribuyente:** el IVA de las compras es costo: 21.83 × 1.12 = 24.45. 35.00 − 24.45 = 10.55, menos 5 % (1.75) = **8.80**.
- Falta vainilla y lleva una gaseosa: sale la gaseosa y el split queda completo por descargar.

**D. Concreto, 6.5 m³ por pedido** (cifras de prueba, no una dosificación). Cemento: 8.5 × 6.5 ÷ 0.98 = 56.3776 sacos × 85.00 = 4,792.10. Arena: 3.575 m³ × 160.00 = 572.00. Piedrín: 4.875 m³ × 210.00 = 1,023.75. **Total: 6,387.85.**

**E. Concentrado, 10 quintales** (no es una ración recomendada). 960.00 + 800.00 + 240.00 + 50.00 = 2,050.00: 205.00 el quintal. Ganadería usa 2: 410.00.

**F. Cambio de costo con salidas distintas.** Lote de 100 a 1,300.00; el costo sube 50.00:

| Destino | Unidades | Monto | Cuenta |
|---|---|---|---|
| Vendidas | 30 | 15.00 | Costo de ventas |
| Donadas | 10 | 5.00 | Donaciones y muestras |
| Usadas en otro lote | 20 | 10.00 | Variación; luego, al costo de ese lote |
| Dañadas | 2 | 1.00 | Faltantes |
| En bodega | 38 | 19.00 | Inventario |

Suma 50.00. Al poner al día el segundo lote, la variación queda en 0.00.

**G. Queso.** Receta 1: 100 litros × 6.00 = 600.00 dan 10 lb de «Queso en maduración», en proceso. Receta 2: esas 10 lb dan 8 lb curadas: 600.00 ÷ 8 = **75.00 la libra**. Los 2 lb de peso perdido son costo, sin ajuste ni factura.

**H. Devolver 1 de 2 licuados.** Cada uno a 15.00: 1 banano (1.00) y 8 oz de leche, 0.5 lb × 6.00 = 3.00. Vendido 30.00, costo 8.00; se devuelven 15.00.

| Respuesta | Costo de ventas | Inventario | Faltantes |
|---|---|---|---|
| No se había preparado | 4.00 | +4.00 | — |
| Se preparó y se perdió | 4.00 | 0.00 | 4.00 |
| El cliente lo consumió | 8.00 | 0.00 | — |

**I. Estado de costo de producción** (A1 y un split de C). Insumos 1,130.00 + mano de obra 150.00 + indirectos 60.00 = 1,340.00; en proceso inicial y final 0.00; hecho al vender 21.83; **total 1,361.83**. Menos el terminado final, 929.80 = costo de ventas 432.03, igual a 410.20 + 21.83.

**J. Tope del mes.** Gastado en mano de obra 3,000.00; pasado a lotes 2,550.00: resto 450.00, sin aviso. Si se pasaron 3,200.00: exceso de 200.00 y aviso.

### 14.2 Pasos, un commit cada uno

| Paso | Qué | Quién | Espera a | Pruebas principales |
|---|---|---|---|---|
| **PRO-0a** (hecho) | Inventarios: vencimiento en la entrada, `proponer_lotes`, filtro de movimientos con Producción | backend | — | Vence el 26-jun-2027; mismo código con otra fecha; no propone vencidos ni repite lote en una venta |
| **PRO-0b** (hecho) | Inventarios: pérdida de producción, cantidad apartada, bloqueo del cierre | backend | 0a | Apartar 5 lb y no poder venderlas; aprobar; rechazar; dos salidas a la vez; aprobar sin acta, completar el soporte y dejar «No se factura»; el mes no cierra con la pérdida por aprobar y sí después; otro ajuste pendiente solo avisa |
| **PRO-0c** (hecho) | Inventarios: `lleva_existencia`, también en existencias y conteos | backend | 0a | El split no sale en el conteo; con saldo, sí |
| **PRO-1a** (hecho) | Módulo, recetas, publicar, círculos, vigencia, permisos y auditoría | backend | — | Círculo directo e indirecto; versión por fecha; otra empresa no la ve |
| **PRO-1b** (hecho) | Costo esperado, cambiar la forma, exportar | backend | 0c, 1a | 1,300.00 y 13.00 |
| **PRO-1c** (hecho) | Pantallas de recetas | frontend | 1b | Edición pura; aviso de tipo de artículo |
| **PRO-2** (hecho, falta la revisión estricta) | Guardar y anular lotes, con pérdidas y «Se perdió todo» | backend | 0b, 1a | A1, A2, A3 y G; doble toque; sin una de las bodegas; sin ver costos |
| **PRO-2c** (hecho) | «Hice un lote», «¿Qué pasó?» y lista | frontend | 2 | 98 de 100; menos de 10 % no pregunta; el enlace siempre está |
| **PRO-2d** (hecho) | La pregunta del rendimiento con lo dañado anotado (§21) | frontend | 2c | 100 buenos y 20 dañados contra 100; 70 y 10; corregir lo dañado |
| **PRO-3** (hecho, falta la revisión estricta y la de seguridad) | Contabilidad: roles, listas de §10.3, partida y anulación del lote, pregunta inicial | backend y pantalla pequeña | 2 | Partidas de A1 y A2; Ganadería conserva su cuenta; Cultivos no cambia |
| **PRO-4a** (hecho, falta la revisión estricta) | Ventas: `preparar_venta`, descarga por receta, pedidos, combos, «Por descargar», cierre de mes | backend | 0a, 0c, 1a | C y D; falta vainilla; dos cajas a la vez; banano suelto y en el split; el mes no cierra |
| **PRO-4b** (hecho, falta la revisión estricta) | Ventas: anular, devolver con tres respuestas, causa por ingrediente, impedimento al apagar | backend | 4a | H con las tres respuestas; devolver en dos partes sin restos; causas distintas |
| **PRO-4c** (hecho) | Pantallas con receta fija; nombre nuevo en Productos; «Preparados y vendidos» | frontend | 4b | Sin respuesta marcada; el cajero no ve costos |
| **PRO-4d** (hecho, falta la revisión estricta; §26) | Opciones, «sin…» y «Usar otro ingrediente», servidor y pantalla | backend y frontend | 4c | C con sus sabores; elección incompleta; un artículo que la receta no permite |
| **PRO-5** (hecho, falta la revisión estricta; §25) | Diferencias, poner al día, deshacer y avisos del cierre | backend | 2, 3 | B en A1 y A2; F; flete tardío y su anulación en 0.00; diciembre no cierra; quien compra no ve la bodega |
| **PRO-5c** (hecho, falta revisarlo; §27) | Pantalla de costos por poner al día | frontend | 5 | Textos y permiso |
| **PRO-6a** (hecho, falta revisarlo; §28) | Reportes: costo y margen; esperado contra real | backend y frontend | 4b, 5 | C en los dos regímenes; 66.00 de A1 |
| **PRO-6b** (hecho, falta revisarlo; §28) | Reportes: estado de costo de producción y tope del mes | backend y frontend | 6a | I y J |
| **PRO-6R** (hecho; §29) | El estado de costo cuadra con la contabilidad cuando hay traslados | backend | 6b | Traslado y segundo lote más caro el mismo día; traslado en tránsito al corte |
| **PRO-QA** | Recorrido a 390 px con cada módulo apagado | pruebas-qa | Todo | A a J; cambiar la forma; faltante con otro ingrediente; hacer lotes sin ver costos |
| **PRO-QA-R** (hecho; §30) | Corregir lo que halló el recorrido | frontend y backend | QA | Producto al momento; ficha del lote puesta al día; traslado con cambio de costo posterior |
| **PRO-1d** | Importar recetas | backend y frontend | QA | Todo o nada; círculo entre filas |
| **PRO-7** (hecho; §31) | Cerrar los pendientes del recorrido que confunden, dan cifras distintas o dejan sin salida | backend y frontend | QA-R | Pérdida propia con motivo; misma cifra en ficha y reportes; módulos apagados |
| **PRO-8** (antes PRO-7) | Lotes planeados, receta al vender dentro de otra, uso contra conteo, preparar sin vender | por diseñar | Un cliente que lo pida | — |

- **PRO-4a y PRO-4b se unen juntos** [U]: no se puede vender por receta sin poder anular.
- La rama no llega a `main` antes de PRO-3: así ninguna empresa con Contabilidad tiene lotes sin partida.
- **Revisión de Opus más estricta** en PRO-0b, PRO-2, PRO-3, PRO-4a, PRO-4b y PRO-5: tocan existencias o dinero.

## 15. Preguntas y validaciones

### Para el dueño: una pregunta que no frena nada

> PRODUCCIÓN. Hay negocios que sacan varios productos de uno solo: una res en cortes, o la leche en queso y suero. ¿Piensa venderle pronto a una carnicería o una lechería? ¿Alguno vende sobrantes, como afrecho, suero o recortes?
> - **No por ahora (Recomendado):** primero sale Producción para comidas, mezclas, concentrado y mermeladas. Los cortes quedan como paso siguiente.
> - **Sí:** se diseña de una vez cómo repartir el costo, y Producción tarda más en salir.
> - **Solo sobrantes de poco valor:** se resta su valor al costo del lote; es un paso pequeño.

Si no contesta, se sigue con «No por ahora».

**Aviso para el dueño:**

> En lo que se prepara al momento, como el banana split, Arrancar descuenta los ingredientes y anota cuántos se prepararon y cuánto costaron. No los suma a la bodega, porque salen vendidos en ese mismo instante. En lo que se hace por lote, como la mermelada, sí suma los frascos a la bodega y los descuenta al venderlos.

### Para los especialistas

| Quién | Qué | Antes de |
|---|---|---|
| Contador | ~~La pérdida por aprobar bloquea el cierre~~ Respondido: sí (§17) | — |
| Contador | ~~Mano de obra por lo preparado~~ Respondido: sí (§17) | — |
| Contador | Cotejar NIIF para las PYMES 13.8 a 13.13, LAT arts. 21, 41 y 53, y la base del IVA en faltantes: hoy vienen de fuentes secundarias | PRO-3 |
| Contador | Formulario SAT-1411 vigente del anexo del ISR (pide inventario inicial, compras e inventario final). **PRO-6b espera**; PRO-3 no | PRO-6b |
| Seguridad | Cantidad apartada, función `security definer`, alcance por dos bodegas y permiso de la pérdida | PRO-0b, PRO-2 y PRO-5 |
| Representante | Los tres botones de «¿Qué pasó?», las tres respuestas al devolver y la pregunta de mano de obra: cambian textos que él había decidido | PRO-2c, PRO-3 y PRO-4c |

### Documentos por actualizar al aprobar

- `docs/modulos/diseno-ventas-y-caja.md`: §8.2, §8.5, §8.6 y §10 quedan reemplazados; REC-1 y REC-3 a REC-6 pasan a PRO; P-3 sin efecto.
- `docs/PLAN.md` y `docs/HOJA-DE-RUTA.md`: el módulo y sus pasos.

## 16. Respuesta del representante, con lo que cambió el contador

> **Respuesta del representante del usuario (2026-12-28), sujeta a revisión del dueño.** Se aprueba el módulo Producción con las dos formas que pidió el dueño (VJ-P9 = a).
>
> 1. Al vender salen solo los ingredientes; la ficha y los reportes muestran lo preparado y su costo.
> 2. El sustituto lo elige siempre una persona: en «Por descargar», o en el mostrador si la receta lo marca.
> 3. La diferencia se pregunta desde el 10 %, por ingrediente y en lo que salió; configurable.
> 4. «Platillo» pasa a «Se hace aquí (con receta)», con «Antes, y sale de bodega» o «Al momento de venderlo».
> 5. Un extra con precio es otro producto con su receta.
> 6. Para cambiar la forma de hacer un producto se inactiva su receta y se crea otra copiada.
> 7. «Hice un lote» pregunta para cuántos se preparó y cuántos salieron.
> 8. Mano de obra e indirectos: apagados de fábrica y auditados; no recalculan lotes hechos.
> 9. Los costos que cambian se reparten sin umbral, en un mes abierto.
> 10. Al anular se pregunta «¿Ya se había preparado?», sin respuesta marcada.
> 11. Lo que se hace al vender no genera alertas de mínimo ni entra en conteos.
> 12. Quedan para PRO-7 (hoy PRO-8) los lotes planeados, las recetas al vender dentro de otras y el uso contra conteo. Importar va en PRO-1d.
> 13. PRO-4a y PRO-4b se unen juntos; las opciones van en PRO-4d. Una empresa con Contabilidad no enciende Producción antes de PRO-3.
> 14. Un insumo que da varios productos queda para después, salvo que el dueño diga lo contrario.
>
> **Corregido por el contador el mismo día:** la diferencia se responde con tres botones que separan costo y gasto (3); con Contabilidad activa se pregunta por la mano de obra y se recomienda «Sí» (8); en diciembre los costos por poner al día bloquean el cierre (9); la devolución parcial también pregunta qué pasó, y los ingredientes sin preparar vuelven a bodega (10).
15. «¿Qué pasó?» tiene tres botones sin ninguno marcado: «Así sale normalmente» (ayuda: «No se perdió nada: se usó más o menos, o rindió distinto»), «Se echó a perder o se dañó» (solo si se usó más o salió menos) y «Anoté mal». Se responde por cada diferencia; la nota es opcional; reemplaza los cuatro motivos anteriores. Quien cocina no ve costos, IVA ni «ajuste»; el 10 % es configurable.
16. En la devolución parcial de lo hecho al vender, por línea y sin marcar, «¿Qué pasó con lo que devuelve?»: «No se había preparado», «Se preparó y se perdió» y «El cliente se lo comió o se lo quedó» (`consumido`). Reemplaza «solo vuelve el dinero».
17. Con Contabilidad activa se pregunta por sueldos y gas con «Sí (recomendado)», «No» y «Contestar después» (§5).
18. Un insumo que da varios productos queda abierto para el dueño y no frena; mientras, «No por ahora».

Los puntos 15 a 17 cambian §5, §7.2, §8.3 y §12, y las pruebas de PRO-2c, PRO-3 y PRO-4c. El aviso al dueño sobre el banana split va tal como está.

## 17. Respuestas posteriores al diseño (2026-12-28; mandan sobre él)

**Contador** (aplicado arriba donde dice [K]).

**Seguridad** (13 correcciones; H-1 a H-6 antes de programar):

| N.º | Regla | Paso |
|---|---|---|
| H-1 | Lo apartado es una salida virtual en su fecha, al final del día, al revisar la existencia; al aprobar se excluye solo el propio ajuste | 0b (hecho) |
| H-2 | `inventarios.cantidades_apartadas(uuid[])`; si la bodega que falla no se ve, el mensaje no dice cuál ni cuánto | 0b (hecho) |
| H-3 | RLS por dos bodegas: pieza nueva en `core/base-datos/alcance.ts`, una sola política restrictiva con las dos condiciones unidas con `and` en `using` y `with check`; consumos y pérdidas, `politicaPorPadreConAlcance` | 2 |
| H-4 | Al anular el lote, la pérdida por aprobar se rechaza con «Se anuló el lote n.º …»; la aprobada exige `ajustes.anular`, otro anulador y sin correcciones, y conserva el aviso de factura; si falta algo no se anula nada; las ya rechazadas o anuladas se omiten | 0b (orden hecha), 2 |
| H-5 | La pérdida toma primero el candado del artículo y luego revisa mes abierto, bodega libre y que la cantidad se pueda apartar | 0b (hecho) |
| H-6 | No se abre ni se cierra un conteo con pérdidas por aprobar en esa bodega (`conteo_con_perdidas_por_aprobar`), con el candado de la bodega tomado | 0b (hecho) |
| H-7 | Orden de candados: guardar toma todos los artículos (insumos y producto) en una sola llamada; anular: orden, ajustes por id y luego todos los artículos en una llamada | 2 |
| H-8 | Candado por empresa y clave de captura antes de buscar; mismo contenido devuelve el lote; otro contenido o no visto, 409 `clave_de_captura_repetida` | 2 |
| H-9 | Las recetas no muestran costos sin permiso | 1a, 1b |
| H-10 | Disparador en las tres tablas de la receta (la publicada no se cambia ni vuelve a borrador); las llaves de lotes y preparaciones no borran en cascada | 1a |
| H-11 | Un consumo que no está en la receta ni es sustituto permitido pide nota siempre y queda marcado | 2 |
| H-12 | Poner al día y deshacer exigen además ver todas las bodegas | 5 |
| H-13 | Máximo 200 consumos por lote | 2 |

- Funciones: `cantidades_apartadas` devuelve ajuste, bodega, artículo, lote, fecha y cantidad (solo producción por aprobar); `produccion.ordenes_de_movimientos(uuid[])` (PRO-5), solo movimiento, orden y estado. `language sql stable`, empresa de `app.empresa_id` en cada unión, nombres calificados, `search_path` terminado en `pg_temp`, `revoke` a `public` y `grant` a `arrancar_app` en la misma migración, declaradas en `ejecucion-de-funciones*.ts` y probadas con otra empresa.
- Aprobar en el acto usa un indicador que el controlador saca de los permisos de la sesión, nunca del cuerpo; sin `ajustes.aprobar` queda pendiente; respeta `aprobar_lo_propio`; las observaciones dicen «Lote de producción n.º …»; la pérdida se puede rechazar o anular desde Ajustes y la ficha del lote lee el estado actual.
- La bodega se busca con el RLS del usuario; el cambio de `lleva_existencia` al publicar o inactivar una receta audita en `inventarios.articulos` (inactivar la devuelve a `true`); las preparaciones con RLS solo de empresa son aceptables si ninguna ruta de Producción devuelve `venta_id` ni `linea_de_venta_id`.
- Privilegios: recetas admiten `delete` (con el disparador); órdenes sin `delete`, `update` solo de estado, anulación y `actualizado_*`; consumos, pérdidas y renglones de preparación sin `update` ni `delete`; preparaciones sin `delete`, `update` solo de `vigente`; diferencias de costo sin `delete`, `update` solo de `actualizacion_id`; actualizaciones sin `delete`, `update` solo de estado y anulación. «Usar otro ingrediente» crea otra preparación.
- `produccion.recetas` es recurso sensible con `costos.ver`; sin él el servidor omite costos, mano de obra e indirectos en todo y los rechaza en «Hice un lote» (403); la exportación sale sin costos. Soporte: `configura` en recetas y `soloEmpresa` en crear y anular lotes y en actualizar costos.
- Pruebas obligatorias de PRO-2 y PRO-5: acceso por dos bodegas, otra empresa, concurrencia, misma clave con otro contenido, anular una pérdida aprobada sin `ajustes.anular`, respuestas sin costos; quien compra no ve la bodega y la diferencia se anota igual; poner al día sin ver todas las bodegas se rechaza.

**Representante:** §16, puntos 15 a 18.

## 18. PRO-0: cómo quedó

- **0a.** `inventarios.proponer_lotes` es una orden (no una pregunta); toma el candado de los artículos pedidos, así que quien la use pide en una sola llamada todos los de su operación. La entrada de producción acepta fechas de vencimiento y fabricación y rechaza el mismo código con otra fecha.
- **0b.** Órdenes `inventarios.registrar_perdida_de_produccion` y `anular_perdida_de_produccion` (`core/contratos/inventarios-perdidas.contratos.ts`); origen `produccion`; lo apartado se revisa en el recálculo del kardex. La orden de pérdida **no es idempotente**: PRO-2 la protege con su clave de captura. En Ventas, lo apartado deja la venta «por descargar», como la falta de existencia (una línea). Sobre un renglón de la pérdida, quien aprueba no cambia la causa.
- **0c.** `articulos.lleva_existencia` (de fábrica `true`) y la orden `inventarios.marcar_si_lleva_existencia`, que audita como inactivar o reactivar. No admite saldo inicial, entrada manual, recepción, entrada de producción ni sobrante; sí devoluciones, traslados, anulaciones, correcciones y sacar lo que quede. En el conteo solo aparece si queda algo y no se puede contar más de lo que hay. Inventarios no tiene aún un reporte de «mínimos»; cuando exista, debe excluirlos.
- **Sin Producción** nada cambia: no hay pérdidas apartadas ni artículos marcados, porque solo sus órdenes los crean.
- **Pendiente.** PRO-2: tomar todos los candados en una llamada (H-7), «Pérdida rechazada» en el lote y su aviso del cierre. Las pantallas no muestran todavía la marca de existencia; si un cliente pregunta por qué no puede comprar un producto, el mensaje del error lo dice.

## 19. PRO-1 y PRO-2: cómo quedó (servidor)

El módulo es `produccion` y se muestra como **Recetas y producción** (la palabra «Producción» suelta ya la usan otros
módulos). Depende solo de Inventarios y le pide todo por el mediador.

**Recetas (PRO-1a y 1b)**
- Con una versión publicada ya no cambian el producto ni la forma de hacerlo (más estricto que «si tiene usos»): para eso está «Cambiar la forma» (`POST …/:id/cambiar-forma`, permiso `editar`).
- «Al vender» solo se ofrece con Cuentas por cobrar activo (`al_vender_no_disponible`, sin nombrarlo), y lo que se hace al vender no entra como ingrediente de otra receta, en ninguno de los dos sentidos.
- Acción de auditoría nueva: `publicar`. El costo esperado va por versión, solo con `produccion.costos.ver`, al promedio de hoy y con el ingrediente principal.
- Excel (`produccion.recetas.exportar`): una fila por ingrediente de la versión que rige, **sin ningún costo**.

**Lotes (PRO-2)**
- El cliente manda la receta y la fecha; el servidor toma la versión que rige. Las cantidades consumidas se guardan en la unidad base del artículo.
- Con sustitutos, la diferencia se mide por la parte del ingrediente que cubre cada artículo. Con «Se perdió todo» no se pregunta nada.
- `huella_de_captura` distingue el doble toque de otro contenido con la misma clave. `nota` en cada consumo guarda el porqué de lo agregado (H-11).
- Sin `produccion.costos.ver` la ficha no lleva montos ni los avisos de IVA de la pérdida, y escribir sueldos o gas responde 403.
- Anular una pérdida aprobada exige `inventarios.ajustes.anular` **y ser otra persona** que quien la anotó (regla de Inventarios): quien anotó el lote recibe 422 y no se anula nada.
- Pieza nueva `politicaPorAlcanceEnLasDos` (H-3). Variables nuevas: `produccion.lotes.diferencia_que_pide_explicacion` (10) y `produccion.lotes.codigo_automatico` (sí).

**Pendiente**
- Revisión estricta de Opus de PRO-2.
- PRO-3: partidas de `produccion.orden_terminada` y `orden_anulada`, y la pregunta inicial. La rama no llega a `main` antes.
- PRO-4: que «Cambiar la forma» cambie la descarga del producto en Ventas.
- PRO-1d: importar recetas.

## 20. PRO-1c y PRO-2c: cómo quedó (pantallas)

**Servidor (lo que faltaba para la pantalla).** `GET /produccion/ordenes/para-anotar` (recetas por lote en uso, bodegas y
lo último que se usó) y `GET /produccion/ordenes/propuesta` (lo que debería salir para lo preparado, sueldos y gas si se
pueden ver, y qué pide el producto). Los dos con `produccion.ordenes.crear`: quien cocina no necesita ver las recetas. La
pantalla no calcula cantidades ni sabe el porcentaje que pide explicación: lo dice el servidor.

**Pantallas**
- Menú: «Hice un lote» y «Lotes» (operación), «Recetas» (administración). La ficha del lote permite anular.
- «Hice un lote»: receta, para cuántos y bodegas vienen llenos; lo normal es escribir solo cuántos salieron y guardar. Fecha y bodegas van plegadas en una línea. Sobre «Guardar lote» se dice qué sale y qué entra; no hay ventana de confirmación salvo en «Se perdió todo».
- La cantidad de cada ingrediente es **lo que se sacó**; lo echado a perder se resta («Al producto van 75 Libra»).
- «¿Qué pasó?» sale dentro de la misma pantalla, y el cuánto y la causa se escriben bajo la respuesta. «La misma causa para todos» en «Se perdió todo».
- Receta nueva en cuatro pasos. Con algo ya en uso, editar solo guarda; la fecha desde la que rige se elige en la ficha.
- «Al momento de venderlo» solo se ofrece con Cuentas por cobrar activo.

**Pendiente**
- **El código de lote sale «L-0-5»**: el correlativo no reinicia por año y su año es 0 (`mover-existencias.ts`, de PRO-2). Arreglarlo en la revisión de PRO-2.
- Agregar en «Hice un lote» un ingrediente que no está en la receta (el servidor ya lo admite, con nota).
- Foto en las tarjetas de recetas: los artículos no tienen foto.
- Pregunta inicial de sueldos y gas: PRO-3.

## 21. PRO-2d: cómo quedó (la pregunta del rendimiento con lo dañado)

**Causa.** El servidor compara `buenos + dañados` con lo preparado; la pantalla armaba la pregunta solo con los buenos.

**Decisiones**
- Con algo dañado, el título dice el total y sus partes: «Preparó para 100 frascos y salieron 120 frascos: 100 buenos y 20 dañados».
- La casilla de lo dañado y su causa siguen a la vista dentro de la pregunta. «Algo se echó a perder» también la muestra ahí aunque no haya nada anotado todavía.
- «Es por lo que se echó a perder» solo se ofrece si el total no pasa de lo preparado; si salieron de más, lo dañado no explica la diferencia.
- La ayuda de «Así sale normalmente» ya no dice «No se perdió nada»: dice cuántos entran a la bodega y que los dañados van aparte. Si además salieron de más, «Anoté mal» pregunta si contó los dañados entre los buenos.
- Cambiar lo dañado anula lo contestado sobre el rendimiento, salvo «se echó a perder» mientras todavía pueda explicarlo.

**Pendiente**
- En un ingrediente con pregunta del que se sacó **menos** de lo normal, «Algo se echó a perder» no muestra su casilla (no hay nada anotado que esconder).

## 22. PRO-3: cómo quedó

**Partidas.** `produccion.orden_terminada` lleva ahora el tipo de inventario de cada movimiento (Inventarios lo responde en
`porLinea`). Debe el inventario del producto; Haber el de cada ingrediente y `costos_pasados_a_produccion` por sueldos y
gas. «Se perdió todo» queda sin partida. Anular el lote la reversa con la fecha del lote y, para la apertura, cuenta como
`inventarios.documento_anulado` (se olvida en todos los cortes). Las pérdidas las asienta Inventarios, como cualquier
ajuste.

**Roles.** `costos_pasados_a_produccion` (llaves fijas «Mano de obra» y «Gastos indirectos», que ofrece Producción) y
`variacion_de_produccion`. Sugeridos: cuentas 5.1.21 a 5.1.23 y sus enlaces en un archivo aparte, `contabilidad-enlaces-finca-produccion.xlsx`
(Propuesta 5): nombran llaves de Producción y, con el módulo apagado, harían fallar el archivo entero.

**Listas de §10.3.**
- `produccion` entra en `MODULOS_QUE_ASIENTAN_SU_SALIDA` (vale para los ajustes de costo que Producción ordene) y en la
  cuenta de lo que sacó. La variación de lo producido es una lista aparte, solo con Cultivos.
- **Recálculos: decisión distinta, hasta PRO-5.** Producción todavía no publica `insumos_recalculados`; si Inventarios
  también callara, el recálculo de un ingrediente no se asentaría. Por eso hay `MODULOS_QUE_ASIENTAN_SUS_RECALCULOS`
  (solo Cultivos) e Inventarios asienta «variación contra inventario», que es el destino de §10.2.

**Pregunta inicial.** `GET`/`POST /api/produccion/pregunta-de-costos`, permiso nuevo `produccion.costos.actualizar`
(soporte no lo ejerce). Solo escribe `produccion.costos.incluir_mano_de_obra` a nivel empresa, una vez, con candado y el
motivo «Respuesta inicial de la empresa»; sin Contabilidad o con valor de la empresa responde `pregunta_ya_contestada`. Un
valor de la instalación no cuenta como respuesta. La pantalla es una tarjeta sobre «Lotes» y «Recetas» (no en «Hice un
lote», que es de quien cocina); «Contestar después» la deja en una línea hasta recargar.

**Pendiente**
- Revisión estricta de Opus de PRO-3 y la de `seguridad` sobre la pregunta inicial (§5 la pedía antes de programar).
- PRO-5: publicar `insumos_recalculados` y entonces sumar `produccion` a `MODULOS_QUE_ASIENTAN_SUS_RECALCULOS` (en el mismo
  paso, o se asentaría dos veces o ninguna); avisos del cierre (diciembre sin mano de obra en el costo, se pasó de más).
- El contador: confirmar las tres cuentas sugeridas, y el cotejo de §15 que tocaba antes de PRO-3.
- La variación todavía no lleva el detalle por orden (§10.1): las líneas que hace Inventarios no conocen el lote; PRO-5.


## 23. PRO-4a y PRO-4b: cómo quedó (servidor)

**Al vender.** Ventas pide a Producción qué lleva cada línea (`produccion.preparar_venta`) solo si hay líneas «al
vender»; Producción guarda lo preparado y Ventas descarga los ingredientes. Si falta uno, esa línea queda completa por
descargar, sale lo demás y «Por descargar» lista los ingredientes. Las cantidades se guardan en unidad base y el lote se
propone de nuevo en cada intento. Las elecciones y sustituciones llegaron con PRO-4d (§26). El reporte toma el costo del kardex
por línea de origen.

**Cambiar la forma** (receta) cambia en el mismo paso la descarga del producto en Ventas, también si ya tiene ventas,
cuando la persona tiene `cuentas-por-cobrar.productos.editar`; si no, lo avisa. **Apagar Producción** se impide con
productos activos que se hacen al vender o ventas suyas por descargar.

**Anular.** Si no volvió por merma, cada ingrediente puede llevar su causa (`mercaderia.causasPorArticulo`); la salida
especial sigue siendo un solo documento con una causa. Las preparaciones quedan sin vigencia.

**Devolver.** Cada línea hecha al momento pide `destinoDeReceta` (`no_preparado`, `perdido` o `consumido`), sin
predeterminado y sin elegir lotes; en un combo lo lleva cada componente. Los insumos regresan en proporción
(`insumos_devueltos`) y la última parte cierra sin residuos; lo consumido no cuenta. Lo perdido sale el mismo día por un
ajuste aprobado por quien autorizó (pide otra persona y `inventarios.ajustes.aprobar`), con la causa de
`perdida.causa`, o ninguna de las exceptuadas. Anular la devolución anula ese ajuste.

**Decidido al programar.** El ajuste de lo perdido usa el origen `venta_anulada` (mismas reglas, sin migrar
Inventarios): en Ajustes se lee «Por venta anulada» y la referencia dice «Devolución de la venta N».

**Pendiente**
- Revisión estricta de Opus de PRO-4a y PRO-4b.
- PRO-4c: las pantallas. La actual no manda `destinoDeReceta`, así que con Producción encendida no puede devolver algo
  hecho al momento; tampoco muestra los ingredientes por descargar ni las causas por ingrediente.
- El contador: cotejar que lo perdido en una devolución vaya a faltantes como la merma de una venta anulada.
- Etiqueta propia para el ajuste de lo perdido en una devolución, si confunde «Por venta anulada».

## 24. PRO-4c: cómo quedó (pantallas)

**Productos.** Con Producción encendida, `platillo` se lee «Se hace aquí (con receta)» y la pregunta de descarga,
«¿Cuándo lo hace?» (antes y sale de bodega, o al momento de venderlo). Con ella apagada no cambia ni se nombra.

**Vender.** Ni un toque más: el mostrador dice «Se prepara al momento» donde antes decía que no se podía vender por receta.

**Anular.** Si todo se hace al momento, la pregunta es «¿Ya se había preparado?» (sin «error de registro» entre las
causas); una venta mezclada conserva «¿Volvió la mercadería?». La merma parte de una causa para todo y deja, plegada,
otra por ingrediente.

**Devolver.** Por cada línea hecha al momento, tres botones sin respuesta marcada. Si algo se perdió aparece «Lo que se
perdió» (causa, causas por ingrediente, número de acta o denuncia y archivo). Adjuntar el archivo pide
`cuentas-por-cobrar.ventas.anular`, que es lo que exige hoy la ruta de carga; sin él queda el número. La constancia dice
qué pasó con cada cosa.

**Por descargar.** Las líneas hechas al momento listan sus ingredientes, con lo que falta resaltado, y no piden lotes.

**Preparados y vendidos.** En la ficha de la receta «al vender»: cantidad de este mes y desde el principio, y lo que
costaron si la persona ve costos (`GET /produccion/recetas/:recetaId/preparados`).

**Servidor.** Solo datos de lectura que faltaban a las pantallas: esa ruta, `ingredientesAlMomento` al anular e
`ingredientes` al devolver. Sin migraciones ni permisos nuevos.

**Pendiente**
- Revisión de PRO-4c.
- «Preparados y vendidos» cuenta lo que salió de las bodegas que la persona ve y no resta lo devuelto; el reporte es de PRO-6a.
- El Excel de Productos sigue diciendo «Platillo» en el tipo.
- La tarjeta de la lista de Productos recorta «Se hace aquí (con receta)» a 390 px.

## 25. PRO-5: cómo quedó (servidor, 2026-12-29)

**Hecho.** Diferencias (`diferencias_de_costo`) anotadas en la transacción de quien cambia el costo, también al guardar
un lote con fecha anterior; «Poner al día todo» (`POST /api/produccion/costos/poner-al-dia`, hasta 20 rondas); deshacer
una puesta al día; anular un lote deshace primero las suyas; `GET /api/produccion/costos`; impedimento para apagar con
costos pendientes; avisos del cierre; reglas de Contabilidad para `insumos_recalculados`, `costos_actualizados` y
`actualizacion_anulada`; `ordenId` y `actualizacionId` en `LLAVES_DEL_DOCUMENTO`; `produccion` en
`MODULOS_QUE_ASIENTAN_SUS_RECALCULOS` (se cierra lo que §22 dejó para este paso).

**Decisiones.**
- En vez de `produccion.ordenes_de_movimientos(uuid[])` (§17) hay una sola función con derechos del dueño,
  `registrar_diferencias_de_costo`, que anota y devuelve lo anotado. Los montos solo van al evento de Contabilidad.
- `diferencias_de_costo` lleva `fecha` y `evento_id` puede faltar (lote guardado con fecha anterior). Es único por
  evento, salida y documento de costo. Lo pendiente es la suma sin poner al día; si da cero no se ofrece.
- Lo pendiente se agrupa **por mes** del día en que se asentaría (el del hecho o, ya cerrado, el primer día abierto):
  un evento `insumos_recalculados` y una puesta al día por lote y mes, con la fecha del último cambio de ese mes. Lo de
  diciembre no se va a enero ni se compensa con lo de enero.
- El oyente se apunta como de Inventarios, no de Producción: con Producción apagada después de usarse, lo que sus lotes
  consumieron sigue teniendo partida (Inventarios ya no la hace por ella). Sin lotes no hace nada.
- Un lote en que se perdió todo no tiene diferencias: lo que cambia va directo a su pérdida por Inventarios.
- Al anular, el lote se marca anulado antes de mover nada: así no se anotan diferencias de su propia anulación.
- «Se pasó a producción más de lo gastado» está en el cierre contable: aviso de enero a noviembre y en diciembre pide
  motivo (el «aviso fuerte» del diseño). El cierre del inventario da los costos pendientes (en diciembre bloquea) y, en
  diciembre con Contabilidad, «sin sueldos ni gas en el costo».
- El cierre contable de diciembre y del período 13 también **pide motivo** si hay lotes con costos por poner al día o si
  la variación de producción tiene saldo en el año (lo asentado por los módulos en ella y, si es una cuenta de costo de
  producción, las partidas manuales).
- Tope del mes: la mano de obra gastada se mide por cuenta. Suma las líneas con su rol y todas las de las cuentas
  enlazadas a `mano_de_obra_de_produccion`, las haya hecho quien las haya hecho (Bancos, Caja chica, Compras o una
  partida manual), salvo lo pasado a los lotes y las variaciones; esas líneas no cuentan además como indirectos. Sin
  cuenta enlazada se compara junto con los indirectos. Lo pasado desde cuentas de
  administración o ventas no se compara.

**Pendiente.**
- El impedimento para apagar Producción mira la suma de cada lote, no cada mes: con +40.00 y -40.00 de dos años sin
  poner al día deja apagarla.
- PRO-5c (pantalla de costos) y la revisión estricta de este paso.
- La variación sigue sin detalle por orden en sus líneas (§10.1): las que hace Inventarios no conocen el lote. Las de
  Producción se siguen por el origen de su partida.
- Si una base de desarrollo ya tenía recálculos de lotes asentados antes de este paso, al volver a cambiar su costo se
  contarían otra vez. No hay clientes y el módulo no se ha publicado.

## 26. PRO-4d: cómo quedó (servidor y pantallas, 2026-12-29)

**Vender.** Al tocar algo que deja elegir o quitar sube una hoja: un botón grande por sabor (cada toque suma uno, con
«−» para quitar) y «Sin …». Sin opciones no pregunta nada. Banana split: producto, tres sabores y «Agregar», cinco
toques (seis sin cereza); la siguiente unidad llega con lo de la anterior (dos toques). La venta en curso dice lo elegido
(«2 × Helado de fresa ×3»). En un combo se pregunta por cada producto que lleva. La venta con factura tiene el botón
«Elegir lo que lleva» por renglón, para toda su cantidad.

**Por descargar.** «Usar otro ingrediente» (permiso `cuentas-por-cobrar.ventas.descargar-pendientes`, ruta
`POST …/por-descargar/:lineaId/ingrediente`) solo ofrece los que la receta permite, con lo que hay de cada uno. Cambia
esa venta, queda auditado y después se descarga como siempre.

**Decisiones.**
- Lo elegido se cuenta en porciones por ingrediente para toda la línea, no unidad por unidad: en una venta de dos, dos
  bolas de fresa y cuatro de vainilla dan lo mismo que repartirlas. «Sin …» dice en cuántas unidades no va.
- El servidor es estricto en el mostrador y en la factura: falta algo (`eleccion_incompleta`) o sobra o no está en la
  receta (`eleccion_no_permitida`) y no se vende. El catálogo dice qué preguntar, nunca cantidades ni costos.
- Un pedido con entrega pendiente guarda lo elegido al registrarlo; al entregarlo sale eso.
- Lo quitado se guarda en la preparación marcado y no sale. «Usar otro ingrediente» guarda otra preparación y deja la
  anterior sin vigencia (los renglones no se modifican). Migración `0007_pro4d_porciones`: `veces` en los renglones.
- Con sustitutos, el ingrediente se llama como el artículo («Helado de fresa»), no como el renglón.
- La elección entra en la huella de la venta: con la misma clave, otro sabor no es un reintento.
- Con todos los ingredientes en cero, la venta responde `preparacion_sin_ingredientes` en vez de un error 500.
- Con Producción apagada el catálogo no lleva `opciones` y ninguna pantalla pregunta ni la nombra.

**Pendiente.**
- Revisión estricta de este paso.
- Un pedido anotado antes de que su receta tuviera opciones sale con lo principal.
- Una venta con fecha anterior usa la versión de esa fecha; si sus opciones no son las de hoy, se rechaza con
  `eleccion_no_permitida` y el mensaje no explica que es por la fecha.
- En la factura, «Sin …» vale para todas las unidades del renglón; para una sola, se escriben dos renglones.
- Las cantidades en «Por descargar» salen en la unidad base (libras), no en la de la receta (onzas).

## 27. PRO-5c: cómo quedó (pantalla, 2026-12-29)

**Hecho.** «Costos por poner al día» (`/produccion/costos`, operación, `produccion.costos.ver`): frase con los lotes,
cuánto sube o baja cada uno, «Poner al día» y lo ya puesto con «Deshacer» y su motivo. Aviso sobre «Lotes» y enlace en
la revisión del cierre del inventario.

**Decisiones.**
- Un solo botón para todo. Antes de hacerlo, una confirmación dice cuántos lotes cambian y, por separado, cuánto sube y
  cuánto baja.
- Los botones exigen `produccion.costos.actualizar` y que el servidor diga que la persona ve todas las bodegas
  (`veTodasLasBodegas`, nuevo en `GET /produccion/costos`). Sin ellas se explica; sin lo pendiente a la vista, el vacío
  dice «en sus bodegas».
- El hallazgo del cierre puede llevar `enlace` (contrato de Inventarios, opcional); se muestra solo a quien puede abrir
  la pantalla. El cierre contable del año no lo lleva: su lista es de Contabilidad.
- Sin Excel: es una pantalla de operación.

**Restos de PRO-2d a PRO-4 resueltos.**
- Si lo bueno más lo dañado ya es lo preparado, la pregunta del rendimiento deja de pedir respuesta y no se manda como
  confirmada. La casilla de lo dañado no se mueve mientras se escribe.
- Al cambiar de receta se olvida lo contestado sobre el rendimiento.
- «en buen estado», «con daño» y «lo dañado» en vez de «buenos» y «dañados» junto a una cifra: no dependen del número ni
  del género de la unidad.
- El Excel de Productos (exportar, plantilla e importar) dice «Se hace aquí (con receta)» con Producción encendida y
  sigue aceptando «Platillo»; apagada no cambia. Para eso las columnas de lista admiten `textosPorModulo`.
- En la tarjeta de la lista de Productos ese tipo ocupa todo el ancho.

**Pendiente.**
- Revisión de este paso y recorrido en el navegador a 390 px (PRO-QA): no se levantó la aplicación.

## 28. PRO-6: cómo quedó (servidor y pantallas, 2026-12-29)

**Hecho.** «Reportes de producción» (`/produccion/reportes`, sección Reportes, `produccion.reportes.ver`): costo y
margen, esperado contra real, estado de costo de producción y tope del mes. Cada uno con período, imprimir y Excel
(`produccion.reportes.exportar`, queda auditado). Inventarios suma el índice `0044_pro6_indice_por_linea_de_origen`.

**Decisiones.**
- Lo que lleva dinero pide además `produccion.costos.ver`. «Esperado contra real» se ve sin él, solo con cantidades.
- El tope del mes solo existe con Contabilidad; compara mes por mes los del período. Con el gasto registrado en
  administración o ventas dice que no se puede comparar, y muestra aparte la mano de obra no deducible.
- Las columnas de venta y margen piden Ventas y cobros encendido y `cuentas-por-cobrar.reportes-de-ventas.ver`. Sin el
  módulo no se nombran las ventas en ningún reporte ni en la lista.
- Producción no lee tablas de otros módulos: pregunta `produccion.ventas_de_articulos` y `produccion.gasto_del_mes`.
- La venta es neta de devoluciones. Los combos y lo que aún no tiene costo quedan fuera de la venta y del margen.
- El 5 % del pequeño contribuyente se estima con la tasa de retención configurada.
- El estado de costo cubre lo que se hace por lote; «en proceso» son los artículos de tipo producto en proceso.
- El período va del 1 de enero a hoy si no se dice otro, con un máximo de 366 días.
- No se citan casillas del formulario de la SAT.

**Pendiente.**
- Revisión de este paso y recorrido en el navegador a 390 px (PRO-QA): no se levantó la aplicación.
- Casillas del formulario SAT-1411: no se han podido ver; las valida el contador.
- Lo devuelto de los componentes de un combo no se resta de las cantidades vendidas en combos.

## 29. PRO-6R: cómo quedó (servidor, 2026-12-29)

**Hecho.** Con traslados entre bodegas el estado de costo ya cuadra con el `saldo_valor` del kardex. El costo de las dos
mitades de un traslado es informativo y no siempre se anula; antes se sumaba como inventario y lo que sobraba o faltaba
salía en «otras salidas».

**Decisiones.**
- Quien ve todas las bodegas no cuenta los movimientos `traslado` en los inventarios ni en las otras salidas. Quien ve
  solo algunas los cuenta, porque para esa persona la mercadería sí entra y sale.
- Los demás reportes y sumas de Producción ya estaban bien: solo leen entradas de lotes, salidas, ajustes y movimientos
  de valor, nunca traslados.
- A quien no ve todas las bodegas, el estado de costo le dice además que solo cuadra viéndolas todas.
- El tope del mes es de toda la empresa (sale de la contabilidad) y ya no se marca como «PARCIAL».
- Sin migraciones.

**Pendiente.**
- «Todas las bodegas» es el permiso de verlas todas: a quien se le asignaron una por una se le trata como vista parcial y
  los traslados entre ellas pueden no anularse (su reporte sale marcado «PARCIAL»).
- En vista parcial: una orden exige ver sus dos bodegas, así que quien ve solo la del producto recibe la entrada sin su
  costo de producción; y un cambio de costo de lo hecho por lote se atribuye a la bodega de la entrada, no a la de la
  salida.
- Un flete o rebaja sobre ingredientes de lo hecho al vender que no quede asignado a ninguna salida no entra en el
  reporte, aunque Contabilidad lo lleve a costo de ventas.
- Siguen pendientes los del §28.

## 30. PRO-QA-R: cómo quedó (lo que halló el recorrido, 2026-12-29)

El informe es `PRO-QA-INFORME.md`; lo que no se corrigió está en `PRO-QA.md`.

**Decisiones.**
- Lo que tiene una receta «al momento de venderlo», activa y en uso, solo se guarda como producto «Se hace aquí (con
  receta)» que se hace al momento, y no se vincula como artículo de bodega. Al publicar la receta, el producto que ya
  existía cambia solo (si quien publica puede editar productos; si no, se le avisa). Uno ya guardado mal se corrige
  aunque tenga ventas. La pregunta a Producción es `produccion.articulos_al_vender`; apagado, no responde nada.
- La ficha del lote muestra lo que costó al guardar, lo puesto al día, lo que cuesta ahora, y avisa lo pendiente.
- En el estado de costo, la entrada de un traslado vale lo que vale su salida, y a quien no ve todas las bodegas los
  traslados se le dicen en su propio renglón.
- Sin Contabilidad los sueldos y el gas no se piden en la receta y se explica por qué
  (`produccion.costos.incluir_mano_de_obra` llega ahora en la sesión).
- El Mostrador resta lo apartado como pérdida por aprobar y lo dice.
- Los avisos hablan de que cambió el costo (compra anotada después, flete o rebaja), no el precio.
- Un artículo inactivo no se ofrece como sabor ni como otro ingrediente; lo quitado con «sin…» no impide vender.
- En «Venta con factura», si cambia la cantidad de un renglón con «sin…», se vuelve a preguntar.
- Sin migraciones ni permisos nuevos.

**Pendiente.** Ver en el navegador, a 390 px y en modo oscuro, lo corregido; y la revisión estricta de este paso.

## 31. PRO-7: cómo quedó (cierre de pendientes, 2026-12-31)

**Decisiones.**
- Quien tiene `inventarios.ajustes.aprobar-perdidas-propias` (permiso nuevo; lo trae el acceso total y solo se ofrece
  con Producción) aprueba la pérdida de producción que anotó, además de `ajustes.aprobar`. Se le pide motivo y la
  auditoría guarda el motivo con la acción «autorizar». Los demás siguen necesitando a otra persona.
- El «esperado» de la ficha del lote es el mismo de «Esperado contra real» (lo que salió) y se llama «Debió costar».
- «Preparados y vendidos» y «Costo y margen» cuentan igual: lo que volvió a la bodega por una devolución se resta; lo
  que el cliente ya había consumido sí se hizo. Lo devuelto de lo que iba dentro de un combo también se resta.
- Una partida manual en la cuenta de variación de producción no cuenta como gasto indirecto del tope del mes.
- El producto de tipo «artículo» cuya receta pasa a «al momento» cambia a platillo que saca los ingredientes, al
  publicar y al reactivar. Si la receta rige a futuro, se avisa que hasta esa fecha no se vende.
- «Usar otro ingrediente» exige ver la bodega de la caja, no se toca dos veces y solo dice «ya puede descargar» si alcanza.
- Sin Ventas, la ficha de la receta no muestra «Preparados y vendidos» ni habla de vender.
- Sin migraciones ni rutas nuevas.

**Cambio posterior (INV-DUENO, 2026-12-31).** La primera decisión de esta lista ya no vale: el permiso se retiró y solo
el dueño nombrado aprueba lo suyo (`PRODUCCION-VARIOS.md`, §6).

**Pendiente.** En `PRO-QA.md`.
