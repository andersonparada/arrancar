# Presupuestos y Órdenes de compra: diseño definitivo (28-12-2026)

**Estado:** propuesta revisada por el contador, seguridad y el representante del usuario. El dueño solo dijo que cree que hacen falta «presupuestos, ordenes de compra». **No se programa nada hasta que apruebe el alcance (§17).**

**Marcas:** [C] comprobado en el código, por mí hoy o en las revisiones; [K] viene del contador; [S], de seguridad; [U], del representante; [M] propuesta mía sin revisar. Si se contradicen, mandan [K] y [S].

## 1. Resumen

- **Dos módulos nuevos, independientes y apagados de fábrica:** `presupuestos` y `compras` («Órdenes de compra» en el menú).
- **Recibir antes de la factura («Me llegó») va en Inventarios** y sirve sin los módulos nuevos.
- **Orden:** A, Presupuestos; B, «Me llegó»; C, Órdenes de compra; D, autorización y control.
- B pasa delante de A solo si la finca saca producto al crédito y le facturan después.
- **Nada entra en la demo ni en el arranque de la finca del 1 de febrero de 2027.** A `main` no llega antes del 15 de febrero, después de COMP.

### Qué cambió con las revisiones

| Antes | Ahora | Origen |
|---|---|---|
| La liga de la factura llevaba también la diferencia | La liga va por lo recibido; la diferencia, solo en el ajuste | [K] |
| Lo recibido «se mudaba» al mes de la factura | Cada unidad cuenta en la fecha de lo primero que ocurrió | [K] |
| Solo la factura consumía lo previsto | Lo consume el primer hecho real, o la marca «Ya se hizo» | [K][U] |
| Lo previsto que no se gastó desaparecía al cambiar el mes | Se arrastra hasta que la persona responda | [K] |
| Se excluía todo el período 13 | Solo la partida de cierre | [K] |
| Unos pocos cambios pedían autorizar otra vez | Todo cambio la pide, salvo una lista corta | [S] |
| El acumulado miraba la semana y olvidaba las órdenes cerradas | 7 días corridos, con cerradas y con candado | [S] |
| El tipo de cambio escrito decidía el nivel | Lo calcula el servidor con el tipo oficial | [S] |
| Se ofrecía «abrir la disputa del libro» | Se quita: solo sirve para facturas anuladas por su emisor [C] | [S] |
| Menú «Pedidos y compras» | «Órdenes de compra»: Ventas y cobros ya usa «Pedidos» | [U] |

### Cómo resolví las contradicciones

- **Tope propio:** el representante permitía subirse el propio tope con marca y auditoría. Rige seguridad: **nadie edita su propio tope**; lo hace otra persona con permiso. Al encender los topes, se avisa si nadie podría autorizar.
- **Redondeo de Q1 y diferencias partidas:** se ignora hasta Q1, pero **acumulado por línea de orden**, para que no se pueda repetir en cada factura.
- **Soporte:** no autoriza órdenes de compra [S]. La decisión del dueño del 24-12 de que soporte sí autoriza en Cuentas por pagar **no se toca**.
- **Niveles de Bancos:** se comparten dentro de D2, no como paso suelto [U]. El período y el candado son propios de Compras.

## 2. Módulos y dependencias

| Módulo | `dependeDe` | `usaTablasDe` |
|---|---|---|
| `presupuestos` | ninguno | `contabilidad`, `libro-de-compras` |
| `compras` | `terceros`, `libro-de-compras` | `inventarios` |
| `inventarios` (cambia) | ninguno | `libro-de-compras` (ya lo tiene [C]) y `terceros` (nuevo) |

- No hay círculos. Inventarios y Libro de compras no llevan llave hacia `compras`: usan `modulo_de_origen` y `documento_de_origen_id`, que ya existen [C].
- Entre módulos solo se pregunta y ordena por el mediador:
  - `presupuestos.disponible`
  - `compras.pedido_por_rubro`
  - `compras.revisar_documento`
  - `inventarios.registrar_entrada_por_facturar`
  - `inventarios.ligar_factura_a_entrada`

| Apagado | Qué pasa |
|---|---|
| Contabilidad | El gasto real sale del Libro de compras. Nota: «No incluye planilla, depreciación, lo que sale de bodega ni gastos en efectivo sin factura» |
| Contabilidad y Libro | El presupuesto no se compara; sirve «Dinero por mes» con marcas a mano |
| Compras | Presupuesto contra real, sin columna «Pedido» |
| Presupuestos | Órdenes sin revisión de presupuesto |
| Inventarios | Órdenes solo de gasto, servicios y activo fijo |
| Cuentas por pagar | El cotejo se ve, pero no hay autorización de pago que avisar o detener |
| Libro de compras | No se puede encender Órdenes de compra |

**Apagar Compras** se impide mientras haya órdenes o cotejos abiertos, con `impedimentosAlDesactivar` [C][S].

## 3. Qué entra y qué no

| Entra | Se deja hasta que un cliente lo pida |
|---|---|
| Presupuesto por rubro y mes, contra real | Por localidad o departamento |
| Dinero por mes | Escenarios y proyecciones automáticas |
| «Me llegó» sin factura, devolución y «No me van a dar factura» | «Me llegó» en moneda extranjera |
| Orden, recepciones y facturas parciales, cotejo | Solicitud y cotizaciones como documentos: se adjunta el archivo |
| Conformidad de servicios | Provisión automática del servicio: sale en una lista y la partida es manual |
| Autorización, topes y control de presupuesto (bloque D) | Anticipos a proveedores |
| «Precio anterior» al pedir y al autorizar | Reporte de historial de precios, portal del proveedor, reorden automático |

**Fuera del paquete: «Hay que comprar».** El aviso de existencia mínima ya estaba en el diseño aprobado de Inventarios. Hoy el dato se captura, pero no hallé código que avise [C]. Se hace suelto después del arranque de la finca. Restar lo ya pedido espera al bloque C.

**Anticipos.** `cuentas-por-pagar.md` los dejó en «otro módulo» [C]; dónde van no se decide aquí. No hallé en Bancos un concepto propio para anticipo a proveedor: los que existen son de Cuentas por liquidar y de Planilla [C].

## 4. Flujo según el tamaño

| Paso | Finca o comercio familiar | Empresa mediana | Oficina contable |
|---|---|---|---|
| Presupuesto | Escribe una vez lo que va a comprar o pagar, «cada mes» o «una vez». «Guardar y usar» lo aprueba | Por cuenta, aprobado, con cambios y motivo | Importa y copia el del año anterior |
| Orden | Ninguna, o una sin autorización enviada por WhatsApp | Numerada, con autorización por monto | La consulta |
| Recepción | «Me llegó» con foto del vale | Bodega cuenta; opción de no ver precios ni cantidad pedida | Lista de recibido sin factura para el cierre |
| Factura | Se registra y se liga | Se coteja antes de autorizar el pago | Registra todas, coincidan o no |

### Configuración

Solo nivel empresa, `auditada` y con motivo. **La cambia Soporte**; la ayuda debe decirle al cliente a quién pedirlo [U][S].

| Variable | De fábrica | Opciones |
|---|---|---|
| `compras.autorizacion.activa` | `false` | — |
| `compras.autorizacion.niveles` | desde Q0.00, 1 persona | Uno o dos niveles |
| `compras.autorizacion.dias_de_acumulado` | 7 | 1 a 31 días corridos |
| `compras.autorizacion.tope_por_persona` | `false` | — |
| `compras.autorizacion.permitir_propia` | `false` | — |
| `compras.ordenes.exigencia` | `no` | `no`, `avisar`, `pedir_motivo`, `detener` |
| `compras.cotejo.accion` | `avisar` | `avisar`, `pedir_motivo`, `detener` |
| `compras.cotejo.tolerancia_de_precio` | 2 % y Q100 por línea; Q300 por orden [M] | Rige lo menor |
| `compras.cotejo.tolerancia_de_cantidad` | 0 % | Una por empresa |
| `compras.recepcion.a_ciegas` | `false` | Bloque D |
| `compras.recepcion.exigir_otra_persona` | `false` | Bloque D |
| `presupuestos.control.accion` | `avisar` | `avisar`, `pedir_permiso`, `impedir` |
| `presupuestos.control.contra` | `acumulado` | `mes`, `acumulado`, `anio` |
| `presupuestos.cambios.exigir_motivo` | `false` | — |
| `inventarios.por_facturar.dias_de_aviso` | 5 | 1 a 60; siempre al cierre |

`detener` actúa solo al autorizar en Cuentas por pagar. **La factura siempre se puede registrar.**

## 5. Tablas

**Todas llevan:**
- `id` uuid, `empresa_id` con índice, `politicaPorEmpresa()`, `marcasDeTiempo` y `autoria`.
- `unique (id, empresa_id)` y llaves foráneas compuestas con `empresa_id`, cada una con índice.

**Tipos:** dinero `numeric(14,2)`, cantidad `numeric(14,4)`, precio `numeric(15,6)`. Lo que no diga «nulo» es obligatorio.

### 5.1 Esquema `presupuestos`

**`presupuestos`**

| Columna | Tipo | Regla |
|---|---|---|
| `nombre` | text | 1 a 100 |
| `mes_inicial` | date | Día 1; inicio libre, porque una siembra cruza el año |
| `meses` | smallint | 1 a 24, propuesto 12 |
| `fuente_del_real` | text nulo | `contabilidad`, `libro_de_compras` o `ninguna`; se fija al aprobar |
| `estado` | text | `borrador`, `aprobado`, `cerrado` |
| `aprobado_por`, `aprobado_en` | uuid, timestamptz, nulos | Completos si no es borrador |
| `es_principal` | boolean | Restricción `exclude`: uno por mes entre los aprobados |

**`rubros`**

| Columna | Tipo | Regla |
|---|---|---|
| `nombre` | text | Único por empresa, sin distinguir mayúsculas |
| `grupo` | text nulo | — |
| `orden` | smallint | — |
| `activo` | boolean | — |
| `mide` | text | `ingreso`, `gasto`, `compra`, `inversion`, `solo_dinero` |
| `mueve_dinero` | boolean | `false` en lo que se consume de bodega; vive en «Más opciones» |
| `paga_iva` | boolean | Lo previsto se guarda sin IVA acreditable |

**`origenes_de_rubros`**
- `rubro_id` y `mide` (copiado, con llave compuesta al rubro).
- `cuenta_id` nulo y `concepto_id` nulo: exactamente uno.
- Únicos parciales `(empresa_id, cuenta_id)` y `(empresa_id, concepto_id, mide)`: nada cae en dos rubros.
- **`gasto` e `ingreso` solo admiten cuentas de resultados** [K]. Si no, un rubro con la cuenta «en proceso» de la siembra bajaría con cada cosecha. Lo valida el servidor con el tipo de la cuenta.

**`renglones`**
- `presupuesto_id`, `rubro_id`, `mes` date (día 1, dentro del presupuesto), `descripcion` text nulo hasta 120.
- `monto_original` ≥ 0; `cantidad` y `costo_unitario` nulos, y si están los dos el monto cuadra.
- `meses_para_pagar` smallint, 0 a 24, propuesto 0.
- **Un disparador rechaza cambiarlos o borrarlos si el presupuesto no está en borrador** [S].

**`cambios`** (solo se agrega)
- `renglon_id`; `monto` con signo, distinto de cero; `clase` (`ampliacion`, `reduccion`, `traslado`); `traslado_id` nulo; `motivo` text nulo.
- Las dos partes de un traslado suman cero.
- **Vigente = original + Σ cambios**, y nunca baja de cero.

**`seguimientos_de_lo_previsto`** (para «Dinero por mes»)
- `renglon_id`; `accion` (`ya_se_hizo`, `mover`, `quitar`); `monto` > 0; `mes_origen` date (el mes del renglón del que sale);
  `mes_nuevo` date nulo, solo en `mover`; `vigente` boolean.
- No cambia el presupuesto: solo dice cuándo se espera el dinero.

### 5.2 Esquema `compras`

**`ordenes`**

| Columna | Tipo | Regla |
|---|---|---|
| `numero`, `anio_de_numero` | integer, smallint, nulos | Únicos por empresa; se dan al salir de borrador |
| `proveedor_id`, `cuenta_id` | uuid | Llave a `terceros.proveedores (id, cuenta_id)` |
| `fecha`, `fecha_esperada` | date; la segunda, nula | La escrita no decide el acumulado |
| `enviada_en` | timestamptz nulo | La pone el servidor; con ella se acumula |
| `localidad_id`, `departamento_id` | uuid nulos | Ver §13 |
| `moneda` | char(3) | — |
| `tipo_de_cambio_pactado` | numeric(14,6) nulo | Informativo |
| `total_con_iva` | numeric(14,2) | En la moneda de la orden |
| `total_en_quetzales` | numeric(14,2) | Lo calcula el servidor con el tipo oficial; decide el nivel |
| `estado`, `version` | text, smallint | §6 |
| `condiciones`, `observaciones` | text nulos | — |
| Cierre y anulación | uuid, timestamptz, text, nulos | Quién, cuándo y motivo, completos según el estado |

**`lineas_de_ordenes`**
- `orden_id` (cascada solo en borrador), `numero`, `tipo` (`bien`, `servicio`), `destino_del_costo` (`gasto`, `inventario`, `activo_fijo`), `concepto_id`, `descripcion` 1 a 300.
- `articulo_id` y `unidad_id` nulos: se puede pedir algo que aún no está en el catálogo.
- `cantidad` > 0, `total`; `precio_unitario` nulo, que significa **«sin precio pactado»**. Con la autorización activa se exige precio o monto estimado [S].
- `precio_con_iva` boolean y `tratamiento_de_iva` text, por línea [K].
- `costo`: sin el IVA acreditable. Lo calcula Libro de compras según la empresa **y** el proveedor, incluidos exentos, pequeño contribuyente y combustible con IDP. No basta dividir entre 1.12.
- `cantidad_cerrada`, propuesta 0, y `motivo_de_cierre` nulo.
- Un disparador rechaza cambios fuera de borrador, salvo por el camino de nueva versión.

**`versiones_de_ordenes`** (solo se agrega) [S]
- `orden_id`, `version`, `contenido` jsonb (con nombre y NIT del proveedor), `total_en_quetzales`, `personas_pedidas` smallint. Única por `(orden_id, version)`.
- Es la copia de lo que se autorizó y de lo que se envió.

**`autorizaciones_de_ordenes`** (solo se agrega)
- `orden_id`, `version`, `usuario_id`, `acumulado`, `propia`. Llave primaria `(orden_id, version, usuario_id)`.

**`topes_de_autorizacion`**
- `usuario_id` único por empresa; `monto_maximo` nulo significa «sin tope».

**`recepciones`** y **`lineas_de_recepciones`**
- Cabecera: `orden_id`, `fecha`, `registrada_por` (sale de la sesión), `recibio` text nulo si fue otra persona, `numero_de_vale` nulo, `archivo_id` nulo, `estado` y anulación.
- Línea: `linea_de_orden_id`, `cantidad` > 0, `cantidad_rechazada` ≥ 0, `movimiento_id` nulo (llave a `inventarios.movimientos`).
- En un servicio, la recepción es la conformidad.

**`facturas_de_ordenes`**
- `linea_de_orden_id`, `documento_de_compra_id`, `linea_de_documento_id`, `cantidad` ≥ 0, `costo`, `total`, `signo` (1 o −1), `repone` boolean nulo, `vigente`.
- Único parcial por línea de orden y línea de documento entre las vigentes.
- **Bajo candado:** Σ `total` y Σ `costo` ligados nunca pasan de los de la línea del libro [S].
- **Nota de crédito por precio: cantidad 0.** Si es por cantidad, pregunta «¿Se lo van a reponer?» [K].

**`excepciones`**
- `documento_de_compra_id` u `orden_id`, al menos uno; `clase` (`sin_orden`, `precio`, `cantidad`, `sin_recibir`, `presupuesto`); `monto`, `motivo`, `aceptada_por`, `propia`, `vigente`.

### 5.3 Inventarios: «Me llegó»

- **Clases nuevas en `documentos`:** `entrada_por_facturar` y `devolucion_por_facturar` (se devuelve antes de la factura [K]). Quedan fuera de `CLASES_DEL_LIBRO`.
- **Columnas nuevas nulas:** `proveedor_id`, `cuenta_id`, `numero_de_vale`, `archivo_del_vale_id`. El vale es único por empresa y proveedor entre los vigentes.
- **`movimientos.costo_estimado`** boolean, propuesto `false`. Se propone el precio de la orden, el de la última compra o el promedio; nunca cero.
- También se guardan el tratamiento del IVA y si el precio lo incluía [K].

**`facturas_de_entradas`**

| Columna | Tipo |
|---|---|
| `movimiento_id`, `documento_de_compra_id`, `linea_de_documento_id` | uuid |
| `cantidad`, `costo_recibido`, `costo_facturado` | numeric |
| `fecha` | date, §12 |
| `documento_de_ajuste_id` | uuid nulo |
| `vigente` | boolean |

- **Lo aplicado a la línea del libro pasa a ser:** entradas normales + Σ `costo_recibido` ligado + ajustes. El sistema ya suma los ajustes [C]; si la liga llevara la diferencia, se contaría dos veces.
- **Factura más barata:** hoy la rebaja solo nace de una nota de crédito o de otro módulo [C]. Se amplía a la línea de una factura.
- **Baja de lo que nunca se factura:** tabla `cierres_de_entradas_por_facturar` (`movimiento_id`, `cantidad`, `monto`, `motivo`, `fecha`), con permiso propio y regla del contador.

**«No me van a dar factura»** [U]. Se registra en el Libro de compras un recibo o una factura especial, que ya existen como tipos [C], y se liga igual. El costo cambia, porque el recibo no da crédito: ese ajuste **lo valida el contador antes de B3**.

**Vales de la siembra financiada (FIN).** Se diseñan junto con esto: un solo registro del vale, una sola entrada a bodega y una sola deuda [U]. FIN sigue esperando los papeles del segundo cliente. No se inventa aquí su forma final.

**`compra_sin_factura` de la caja.** Es otra cosa, porque se paga en el momento. Contabilidad ya la contempla, pero la orden de Inventarios aún no existe [C]. Cuando se haga, cuenta en el real de `compra`, y el cierre advierte si le falta su cuenta [K].

### 5.4 Migración

- Tablas nuevas, columnas nulas o con valor propuesto: **no hay datos que convertir**.
- Se vuelven a crear los `check` de clase, compra y origen de `inventarios.documentos`.
- Todas las tablas de los dos módulos, y las nuevas de Inventarios, se clasifican en las restricciones de privilegios. `facturas_de_entradas`, `recepciones`, `facturas_de_ordenes` y `excepciones` van sin `delete` y con columnas actualizables limitadas [S].
- Lo de Cuentas por pagar y Contabilidad se numera detrás de COMP.

## 6. Estados de la orden

```
borrador → vigente                    (sin autorización)
borrador → por_autorizar → vigente    (con autorización)
por_autorizar → borrador              (devuelta, con motivo)
vigente → por_autorizar               (cambio que pide autorizar otra vez)
vigente → cerrada                     (todo llegó y se facturó, o «ya no se espera»)
borrador, por_autorizar, vigente → anulada
```

- «Recibida en parte» y «Facturada» se calculan; no se guardan.
- Un borrador se elimina con auditoría; lo numerado solo se anula.
- Con recepciones o facturas vigentes no se anula: se cierra lo pendiente.
- **Todo cambio sube la versión y pide autorizar de nuevo**, salvo observaciones, atrasar la fecha esperada o bajar la cantidad [S]. Atrasar la fecha sí repite la revisión de presupuesto.
- En `por_autorizar` no se edita, no se envía y no se recibe.
- **Autorizar lleva la versión que se vio.** Si ya cambió, responde 409 y pide volver a leerla.
- **Enviar e imprimir en limpio, solo si está vigente.** Antes, el papel dice «SIN AUTORIZAR». Lleva número y versión, y avisa si ya se envió una anterior. Sin autorización activa, la orden pasa directo a vigente y el dueño de la finca no nota nada.
- El correo va solo a contactos ya registrados del proveedor.

### Orden único de candados

1. Inventarios: línea del libro y artículo, como hoy [C].
2. Documento del Libro de compras.
3. Documento de Cuentas por pagar.
4. Compras: proveedor, orden y línea de orden, por id.
5. Presupuesto.

- **Compras toma sus candados siempre al final**, aunque la acción empiece en su pantalla. Coincide con lo que hoy hacen la recepción y la autorización de pagos [C].
- No se sube de `for share` a `for update` en la misma transacción.
- Se prueba con dos conexiones por cada camino.

## 7. Autorización por monto y por persona

El monto dice **cuántas** personas; el tope dice **quién**. Con las dos encendidas:

1. Tantas personas distintas como pida el nivel que alcanza el acumulado del proveedor.
2. Al menos una con tope igual o mayor que ese acumulado. Quien no tenga tope asignado no autoriza.

**Acumulado**
- Suma el **total con IVA** en quetzales de los últimos 7 días corridos, según `enviada_en`.
- Incluye órdenes por autorizar, vigentes y **cerradas** (estas por lo recibido o facturado, lo mayor).
- A quien autoriza se le muestran las facturas sin orden del mismo proveedor, los proveedores parecidos sin NIT y los últimos cambios de controles.
- Se suma con un candado por empresa y proveedor, al enviar y otra vez al autorizar. Para el disponible, candado por presupuesto.

**Lo propio**
- «Propia» es la orden que uno creó, editó o envió.
- Solo se permite con la variable encendida y el permiso `autorizar-propias`; queda marcada.
- **Nunca cuenta como una de las dos personas.**
- La misma regla vale para aceptar diferencias y excesos.
- Una empresa de una sola persona deja la autorización apagada, como viene de fábrica.

**Compra urgente:** se registra la factura sin orden. Según `exigencia`, avisa, pide motivo o detiene el pago, y sale en «Compras sin orden».

**Después de la factura:** siempre se autoriza también en Cuentas por pagar, aunque todo calce.

**A mano.** Desde Q5,000, una persona; desde Q25,000, dos. Tope de la administradora, Q20,000; el dueño, sin tope.

| Orden al mismo proveedor | Acumulado | Pide |
|---|---|---|
| Lunes, Q15,000 | 15,000 | Una persona: basta la administradora |
| Jueves, Q12,000 | 27,000 | Dos personas; una con tope suficiente: el dueño |
| Domingo Q4,900, ya cerrada; lunes Q4,900 | 9,800 | Una persona; antes se escapaba |

**Pendiente aparte para Bancos:** su acumulado parece sumar sin candado. Seguridad lo leyó en el código, sin reproducirlo. Conviene revisarlo aunque este paquete no se apruebe.

## 8. Cotejo de orden, recepción y factura

| Revisión | Regla |
|---|---|
| Cantidad | Facturado acumulado ≤ **recibido** acumulado + tolerancia |
| Precio | De más, acumulado por línea de orden: pasa si no supera ni el 2 % ni Q100. Hasta Q1 se ignora. La orden completa también tiene tope |
| Servicios | Orden y factura, con la conformidad de quien lo recibió |
| Precio menor | Se informa; no detiene |
| Otra moneda | Se compara en la moneda de la orden |
| Proveedor | Orden, entrada y factura del mismo; lo exige el servidor |

- La liga es por línea y cantidad. Al escribir la cantidad se muestra «precio que resulta» junto a la factura.
- **Salidas:** aceptar con motivo, pedir nota de crédito o esperar lo que falta.
- **Una sola acción para la persona:** si la recepción nació de una orden, ligar la factura en Compras liga también la de Inventarios, en la misma transacción.
- Si se recibe directo una factura ligada a una sola línea de orden, la recepción se anota sola. Si hay varias, queda «Por repartir».
- **Anular la factura:** con mercadería ligada se rechaza y se pide desligar primero, como hoy rechaza una factura con recepciones [C]. En lo demás, Compras suelta sus ligas.
- **Ya autorizada en Cuentas por pagar:** no se desliga, no se anula la recepción ni se corrige la orden hasta desautorizarla.
- **Quien autoriza sin ver la localidad:** la revisión mira toda la empresa y devuelve lo mínimo. Si no se pudo revisar todo, dice «no se pudo comprobar», nunca «coincide».
- **Límite que la ayuda debe decir:** `detener` solo protege lo que pasa por Cuentas por pagar. Caja chica, Cuentas por liquidar y el pago directo de Bancos se informan. Con `detener`, se avisa a quien autoriza la reposición o la liquidación.
- Los saldos iniciales se saltan: no tienen documento en el libro [C].

**A mano (montos con IVA).** Se pactan 40 sacos a Q280, llegan 38 y facturan 40 a Q295:

| | Cálculo | Q |
|---|---|---|
| Facturado | 40 × 295 | 11,800 |
| Correcto | 38 × 280 | 10,640 |
| De más por sacos que no llegaron | 2 × 295 | 590 |
| De más por precio | 38 × 15 | 570 |
| **Nota de crédito por pedir** | 590 + 570 | **1,160** |

La nota es Q1,035.71 de base y Q124.29 de IVA. El precio sube 5.36 % y Q570 pasa de Q100: avisa.

## 9. Presupuestado, pedido y gastado

**Disponible = vigente − real − pedido.** Todo sin IVA acreditable.

| Rubro mide | Real | Pedido |
|---|---|---|
| `gasto` | Con Contabilidad: cargos menos abonos de sus cuentas de resultados, sin la partida de cierre. Sin ella: líneas de gasto del libro | Líneas con destino gasto |
| `compra` | Lo primero que ocurra: recibido sin factura o facturado; más la diferencia al ligar, menos notas y devoluciones | Líneas con destino inventario |
| `inversion` | Líneas de activo fijo del libro, menos notas. No incluye planilla de obra ni salidas de bodega a obra, y lo dice | Líneas con destino activo fijo |
| `ingreso` | Cuentas de ingreso con Contabilidad; sin ella, no se compara | Ninguno |
| `solo_dinero` | No se compara | Ninguno |

**Todavía pedido:**
- Bienes de bodega: pedida − facturada − recibida sin factura − cerrada.
- Lo demás: pedida − facturada − cerrada. La conformidad no la baja, porque el gasto aún no está en el real.

**Reglas**
1. `gasto` y `compra` van en secciones separadas y **nunca se suman**.
2. **Cada unidad cuenta una vez, en la fecha de lo primero que ocurrió.** La diferencia de precio cuenta en la fecha de la liga. «A una fecha» usa lo que estaba ligado ese día.
3. Si hay factura y entrada del mismo proveedor sin ligar, el reporte avisa «posible repetido» y ofrece ligarlas [M].
4. Los ajustes del período 13 van en columna aparte y suman en el total del año.
5. Una factura con la partida en espera baja lo pedido y aún no sube el real: se muestra «Facturado sin contabilizar».
6. Lo que no tiene rubro sale en «Sin rubro». Igual la cuenta del IVA no acreditable, si no se asignó.
7. Lo pedido cuenta en el mes de `fecha_esperada`; atrasado, en el mes en curso.
8. Una provisión hecha a mano para un servicio con orden saldría dos veces hasta revertirla; el reporte lo avisa.
9. El abono comprado para una siembra no aparece como gasto: se ve en «Siembras».
10. Se calcula al consultar, sin saldos guardados. Se mide con datos de tres años antes de pensar en acumulados.

**A mano, compras de cajas.** Q60,000 presupuestados, Q4,000 ya usados, orden de 2,000 cajas a Q25 sin IVA:

| Momento | Real | Pedido | Disponible |
|---|---|---|---|
| Orden vigente | 4,000 | 50,000 | 6,000 |
| 28-mar: llegan 1,200 sin factura | 34,000 | 20,000 | 6,000 |
| 3-abr: factura de 1,200 a Q25.50 | 34,600 | 20,000 | 5,400 |
| Llegan otras 780 sin factura | 54,100 | 500 | 5,400 |
| Se cierran las 20 que faltan | 54,100 | 0 | **5,900** |

**Por mes:** marzo se queda en 34,000. Abril suma 600 de diferencia y 19,500 de las 780 cajas: 20,100. Total, 54,100.

**A mano, un servicio (sin IVA acreditable).** Presupuesto Q10,000, real Q3,000. Orden de Q4,000: disponible 3,000. Factura de Q4,200: real 7,200, disponible **2,800**.

### Al pasarse
- **Avisa** de fábrica. `pedir_permiso` exige el permiso `exceder` y motivo; `impedir` pide ampliar o trasladar.
- Se revisa al dejar vigente la orden. Una factura sin orden solo avisa.
- Aceptar un exceso no cambia el presupuesto; queda en `excepciones`.
- Cambiar orígenes o el presupuesto principal se audita, con motivo si hay uno aprobado.

### Cultivos
- El presupuesto de la siembra no se mueve, no se copia y nadie lo cambia desde aquí: entra en el costo provisional de la cosecha [C].
- Se muestra en la sección «Siembras», que no resta disponible.

## 10. Dinero por mes

**Termina = empieza + entra − sale.**

| Parte | De dónde sale |
|---|---|
| Empieza | Bancos, cajas y dinero guardado, por el mediador |
| Ya se debe y ya nos deben | Saldos por pagar y por cobrar, en el mes en que vencen; lo vencido, en el mes actual |
| Retenciones por enterar | ISR, IVA, IGSS e ISR de planilla ya registrados, en su mes de pago |
| IVA por pagar | Régimen general: renglón calculado y editable. Pequeño contribuyente: su 5 % sobre ingresos |
| Recibido sin factura | Con su IVA, en el mes estimado por el plazo del proveedor |
| Órdenes vigentes | Con su IVA, en su mes de pago |
| Lo previsto que falta | Cada renglón que mueve dinero, en `mes + meses_para_pagar` |

**Para no repetir**
1. **El primer hecho real consume lo previsto** de su rubro: orden vigente, recepción, factura, venta, planilla aprobada o pago directo. Los siguientes pasos del mismo hecho ya no consumen.
2. Se compara base con base, sin IVA, y el IVA se suma al final.
3. Lo que no se pueda reconocer se marca a mano: «Ya se hizo». Aplica a préstamos, retiros y gastos en efectivo.
4. **Al terminar el mes, cada resto pregunta «¿Todavía lo va a gastar?»:** mover o quitar. Mientras no responda se arrastra, conserva su mes de pago y, si ese mes ya pasó, va al actual.
5. Préstamos y adelantos entran como dinero, no como ingreso.
6. **Siembras:** se suman solo si el agrónomo valida cómo no repetir insumos en bodega y planilla. Si no, se muestran aparte sin sumar.
7. Si la persona no ve algún fondo o cuenta, la pantalla dice «incompleto».

### Impuesto de la venta prevista (`PRES-A6S`)

Regla: una venta prevista que deja de estar pendiente paga su impuesto una vez, salvo que se quite. «Módulo de ventas» es
Libro de ventas o Ventas y cobros.

| Cómo deja de estar pendiente | Sin módulo de ventas | Con módulo de ventas |
|---|---|---|
| 1. Documento de venta | No hay | Paga lo que dice el documento; lo que consume ya no paga como previsto |
| 2. Anticipo sin aplicar | No hay (es de Ventas y cobros) | Paga por el mes de entrega pactado, o el actual si ya pasó. No vuelve a entrar como dinero |
| 3. Depósito de venta (ver abajo) | Es la venta: paga por su mes | Sin Contabilidad no cuenta (la venta la dice su documento). Con Contabilidad, igual que sin módulo |
| 4. Otro depósito (intereses, préstamo) | No es venta: no paga. Con Contabilidad, a una cuenta de ingresos, consume solo el rubro **sin IVA** que lleve esa cuenta | Igual |
| 5. «Ya se hizo» | Paga por lo que la marca **de verdad sacó**, en el mes de origen (o el de la marca, si es anterior). No entra como dinero | No paga aparte: paga su documento |
| 6. Mover | Sigue pendiente: paga como previsto en el mes nuevo | Igual |
| 7. Quitar | La venta no ocurrió: no paga | Igual |

**Depósito de venta.** Sin Contabilidad, el de un concepto de «Cobros a clientes». Con Contabilidad, el que va a una
cuenta de ingresos y además es de «Cobros a clientes», o su cuenta está en un rubro de ingreso que tributa (general: el
que paga IVA; otro régimen: cualquiera) y el concepto no pide datos de intereses ni es cargo del banco.

| Régimen | Pendiente y «Ya se hizo» | Anticipo y depósito de venta (traen el IVA adentro) |
|---|---|---|
| General | IVA solo si el rubro paga IVA | Se separa siempre, salvo que haya rubros de ingreso y **ninguno** pague IVA; tengan o no renglones |
| Pequeño contribuyente | 5 % del total, pague o no IVA el rubro | 5 % |
| Primario o pecuario | ICT del total, cualquier rubro | ICT |
| ISR opcional simplificado | Sobre el monto sin IVA | Sobre el monto sin IVA |
| Sin Libro de compras (no hay régimen) o sin regla | No se calcula | No se calcula |

**A mano (montos con IVA; Q12,000 de abono previsto en mayo y pagado en agosto):**

| | Mayo | Junio | Julio | Agosto |
|---|---|---|---|---|
| Empieza | 60,000 | 39,000 | 14,000 | 1,000 |
| Entra | 8,000 | 8,000 | 10,000 | 10,000 |
| Sale | 29,000 | 33,000 | 23,000 | 26,000 |
| **Termina** | **39,000** | **14,000** | **1,000** | **−15,000** |

| Caso | Agosto termina en |
|---|---|
| Llega el producto en mayo, estimado en Q12,600, sin factura | −15,600, no −27,600 |
| Llega la factura por Q12,600 | −15,600 |
| La factura es de Q9,000 y no se ha respondido por el resto de Q3,000 | −15,000 |
| La persona dice «ya no lo voy a gastar» | −12,000 |
| No se compró en mayo ni se respondió | −15,000, no −3,000 |

**Con retención de ISR** (base 11,250 × 5 % = 562.50): la retención sale en junio y al proveedor se le pagan 12,037.50 en agosto. Junio termina en 13,437.50; julio, en 437.50; agosto, igual en −15,600.

## 11. Contabilidad

- **Presupuesto y orden no hacen partida.**
- **Rol nuevo `mercaderia_recibida_por_facturar`:** pasivo, por tercero.
- **Nunca hay crédito de IVA** por orden ni recepción: nace de la factura.

| Hecho | Debe | Haber |
|---|---|---|
| «Me llegó» | Inventario | Por facturar |
| Factura en el libro, como hoy | Puente de compras + IVA crédito | Proveedores y retenciones |
| Liga, por lo recibido | Por facturar | Puente |
| Ajuste, si costó más | Inventario + costo de lo ya salido | Puente |
| Ajuste, si costó menos | Puente | Inventario + costo de lo ya salido |
| Devolución antes de la factura | Por facturar | Inventario |
| Nunca facturan | Por facturar | Según el caso, con contador |

**A mano, con crédito de IVA.** Llegan 40 sacos a Q250 sin IVA, se aplican 30 y luego se factura a Q255:
- Entrada: 10,000. Salida: 7,500.
- Factura: Puente 10,200 + IVA 1,224 / Proveedores 11,424.
- Liga: Por facturar 10,000 / Puente 10,000.
- Ajuste: Inventario 50 + costo de la siembra 150 / Puente 200.
- Quedan 10 sacos por 2,550 = 10 × 255. Puente y pasivo, en cero.

**Si se facturara a Q245:** la factura es de 9,800, la liga sigue en 10,000 y el ajuste es Puente 200 / Inventario 50 + costo 150.

**Sin crédito (pequeño contribuyente).** Entrada 40 × 280 = 11,200. Factura, 11,424. Liga por 11,200 y ajuste de 224: 56 a bodega y 168 a lo salido.

**Los Q150 de la siembra:** el código ya los lleva al ciclo abierto; si cerró, quedan en variación [C]. No hace falta regla nueva, sí una prueba con la liga.

**Factura sin la marca de inventario:** su costo fue a gasto. La liga lo saca de ahí, como la recepción de hoy, o pide corregir la marca.

**Un documento de otro tipo.** Una nota de crédito no se liga a mercadería que aún no tiene factura: antes de la factura es devolución o corrección de la entrada.

## 12. Fechas, cierre y ley

- **Fecha de la liga y del ajuste, la misma:** la más tardía entre factura y recepción. Si el mes está cerrado, el primer día abierto **en Contabilidad y en Inventarios**. Se guardan las fechas originales y no se reabren meses.
- **Cierre:** si un proveedor tiene saldo en el puente y entradas sin factura, avisa, ofrece ligarlos y pide motivo para seguir.
- **Diciembre:** lista de lo consumido sin factura al 31; su deducción en ISR está en riesgo [K].
- **«Me llegó» no sustituye la factura.** En bienes, se factura cada entrega. La pantalla dice «Pida la factura de esta entrega» y cuenta los días.
- En servicios, la conformidad sin factura es normal.
- **Los textos legales se cotejan con la ley antes de llevarlos a la ayuda.** El contador no pudo abrir los decretos y se apoyó en resúmenes, prensa, firmas y dictámenes del proyecto.

## 13. RLS, permisos y auditoría

**RLS**
- `compras.ordenes`: empresa más alcance opcional por localidad. Sus tablas hijas siguen a la orden.
- El alcance opcional deja ver y escribir filas sin localidad [C]. Por eso, si la empresa usa localidades y el usuario no tiene alcance total, **la localidad es obligatoria** y cambiarla pide autorizar de nuevo.
- `versiones_de_ordenes`, `autorizaciones_de_ordenes` y `presupuestos.cambios`: solo agregar.
- `excepciones` se lee con su permiso; sin monto para quien no ve precios.
- `facturas_de_entradas` y los cierres siguen el alcance por bodega.
- **Funciones `security definer`** de columnas mínimas, sin `execute` para `public`, declaradas y probadas: revisión para autorizar el pago, capacidad de la línea, soltar ligas, acumulado del proveedor y pedido por rubro. Exigen el número de filas cambiadas y filtran por la empresa activa.
- Una referencia de otra empresa responde siempre «no encontrado».

**Permisos**

| Recurso | Acciones |
|---|---|
| `compras.ordenes` | `ver`, `ver-precios`, `crear`, `editar`, `eliminar` (borrador), `autorizar`, `autorizar-propias`, `cerrar`, `anular`, `enviar` |
| `compras.recepciones` | `ver`, `crear`, `anular` |
| `compras.facturas` | `ver`, `ligar`, `aceptar-diferencias` |
| `compras.topes` | `ver`, `editar` (nunca el propio) |
| `compras.reportes` | `ver`, `exportar` |
| `presupuestos.presupuestos` | `ver` (reservado), `crear`, `editar`, `eliminar` (borrador), `aprobar`, `exceder`, `importar`, `exportar` |
| `presupuestos.rubros` | `ver`, `crear`, `editar`, `importar`, `exportar` |
| `presupuestos.dinero` | `ver` (reservado), `exportar` |
| `inventarios.entradas-por-facturar` | `crear`, `ligar`, `devolver`, `dar-de-baja`; anular usa el permiso de hoy |

- El detalle de cada saldo en «Dinero por mes» exige además el permiso de su módulo.
- Soporte no autoriza, no acepta diferencias ni excesos y no edita topes. Cada permiso se clasifica en `permisos-de-soporte.ts`.
- El servidor quita los precios a quien no tiene `ver-precios`, también en errores, PDF, foto del vale y auditoría.
- **A ciegas:** otra respuesta del servidor, sin cantidad pedida ni pendiente. Al guardar solo dice «Guardado».
- Fotos y PDF, por el camino protegido que ya existe.

**Auditoría**
- Se registra autorizar, devolver, corregir, cerrar, anular, ligar, desligar, aceptar, exceder, dar de baja, aprobar, cambiar presupuesto u orígenes, topes y configuración.
- Sensibles: órdenes, recepciones, facturas ligadas y excepciones (`ver-precios`), y presupuestos.
- Autorizaciones, excepciones, bajas y configuración entran al catálogo permanente.

## 14. Pantallas (390 px primero) y Excel

| Pantalla | Cómo |
|---|---|
| **Órdenes de compra** (Operación) | Tarjetas: proveedor, fecha esperada y «25 de 40 sacos». Botón «Pedir a un proveedor» |
| **Nueva orden** | Proveedor, qué, cuánto y precio, con «precio anterior». «Más datos» esconde lo demás. «Copiar orden» |
| **Enviar** | PDF y texto para WhatsApp; correo si está configurado |
| **Me llegó** (Inventarios) | Con o sin orden: proveedor, producto, cantidad y foto. Precio opcional |
| **Llegó la factura** | En la ficha de la factura: «¿De qué orden o entrada es?», con propuesta por proveedor |
| **Por autorizar** (D) | Total, disponible, acumulado, precio anterior y señales. Autorizar o devolver |
| **Presupuesto** | Celular: un rubro a la vez. Computadora: cuadrícula de 12 meses |
| **Dinero por mes** | Una tarjeta por mes; en rojo el primero en que falta y cuánto |

- **Excel:** presupuestos y rubros importan y exportan, solo sobre borrador. Órdenes y recepciones no llevan Excel. Los reportes imprimen y exportan.
- Las pantallas de campo pasan por `agronomo-guatemala`.

**Reportes**

| Reporte | Módulo |
|---|---|
| Presupuesto, real, pedido y disponible; original contra vigente | Presupuestos |
| Dinero por mes | Presupuestos |
| Recibido sin factura a una fecha, con antigüedad; cuadra con Contabilidad | Inventarios |
| Consumido sin factura al 31 de diciembre | Inventarios |
| Órdenes pendientes y atrasadas; pedido, recibido y facturado | Compras |
| Servicios recibidos sin factura | Compras |
| Diferencias aceptadas, compras sin orden y excesos | Compras |
| Órdenes partidas o justo bajo el nivel, y misma persona en varios pasos (D) | Compras |

## 15. Pasos en orden (un commit cada uno)

| # | Paso | Antes hace falta | Riesgo |
|---|---|---|---|
| | **A. Presupuestos** | Aprobación del dueño | |
| A1 | **Hecho (28-12-2026, `PRES-A1`).** Servidor: tablas, RLS, permisos, rubros y orígenes con cuentas de resultados | — | Bajo |
| A2 | **Hecho (28-12-2026, `PRES-A2`).** Servidor: presupuesto, renglones, aprobar, cambios, copiar, Excel y disparador | A1 | Bajo |
| A3 | **Hecho (28-12-2026, `PRES-A3`).** Pantallas de rubros y presupuesto | A2 | Bajo |
| A4 | **Hecho (28-12-2026, `PRES-A4`).** Servidor: presupuesto contra real, con período 13 y «Sin rubro» | A2 | Medio |
| A5 | **Hecho (28-12-2026, `PRES-A5`).** Pantalla, impresión y Excel | A4 | Bajo |
| A6 | **Hecho (28-12-2026, `PRES-A6`; cálculo rehecho el 29-12-2026, `PRES-A6R`; impuestos de la venta prevista, `PRES-A6S`).** Servidor: dinero por mes, con consumo, arrastre, IVA y retenciones | Agrónomo, por las siembras | Alto |
| A7 | **Hecho (29-12-2026, `PRES-A7`).** Pantalla, impresión y Excel de dinero por mes | A6 | Bajo |
| QA-20-R | **Hecho (29-12-2026).** Arreglos de la pasada de QA de Presupuestos ([QA-20.md](QA-20.md)) | A7 | Bajo |
| | **B. Me llegó** (se publica junto) | | |
| B1 | **Hecho (29-12-2026, `MLL-B1`).** Diseño detallado: [ME-LLEGO.md](ME-LLEGO.md) | Contador y seguridad | — |
| B2 | Servidor: entrada, estimación según régimen y devolución antes de la factura. **Hecho (29-12-2026, `MLL-B2`)**; ver [ME-LLEGO.md](ME-LLEGO.md) §13 | B1 | Alto |
| B3 | Servidor: ligar, desligar, capacidad de línea, ajuste en ambos sentidos y baja | B2 | Alto |
| B4 | Contabilidad: rol, reglas y revisión del cierre | B3 | Alto |
| B5 | Pantallas y reportes | B4 | Medio |
| | **C. Órdenes de compra** | | |
| C1 | **Hecho (31-12-2026, `ORD-C1`).** Servidor: tablas, versiones, equivalente en quetzales, crear, corregir, cerrar y anular | — | Medio |
| C2 | **Hecho (31-12-2026, `ORD-C2`).** Pantallas, PDF y envío | C1 | Bajo |
| C3 | **Hecho (31-12-2026, `ORD-C3`).** Recepciones y conformidad, en partes | B5 | Medio |
| C4 | **Hecho (31-12-2026, `ORD-C4`).** Ligar facturas y notas, cotejo y funciones que miran toda la empresa | C3 | Alto |
| C5 | **Hecho (31-12-2026, `ORD-C5`).** Reportes, y restar lo pedido en «Hay que comprar» (queda lista la consulta; la pantalla no existe) | C4 | Bajo |
| C6 | **Hecho (31-12-2026, `ORD-C6`).** Pedido en Presupuestos y en Dinero por mes, solo con aviso | A7, C4 | Medio |
| | **D. Control** | | |
| D1 | Autorización, topes, acumulado con candado y bandeja; niveles compartidos con Bancos | C2 | Alto |
| D2 | Revisión al autorizar en Cuentas por pagar y exigencia de orden | C4 | Alto |
| D3 | `pedir_permiso` e `impedir` del presupuesto | C6, D1 | Medio |
| D4 | Recepción a ciegas, exigir otra persona y reporte de señales | C3 | Medio |

- **Suelto, fuera del paquete:** «Hay que comprar», después del arranque de la finca.
- C1 y C2 pueden adelantarse a B si al dueño le urgen las órdenes. En ese caso todavía no se recibe ni se coteja contra ellas.
- Con C ya hay órdenes útiles sin trámite. D espera a un cliente con varias personas que autoricen.
- D1 a D3 no se publican sin resolver los hallazgos altos de seguridad que recogen §6 a §8.

**Cuándo** (orden y tope, no promesa)

| Fecha | Qué |
|---|---|
| Hasta el 1-feb | Demo, finca y lo que ya está en marcha. De esto, solo corregir el diseño y consultas |
| Enero, si no hay cola | A1 a A5 en rama aparte, sin unir |
| Desde el 15-feb, después de COMP | Unir A1 a A5; luego A6 y A7; «Hay que comprar» |
| Marzo y abril | B |
| Mayo y junio | C |
| Después | D |

- **El cierre anual manda:** si CA-8 no está el 30 de junio, C y D esperan. B4 no se une después de julio.
- FIN pasa delante de C si llegan los papeles del segundo cliente.

**Pruebas obligatorias**
1. Dos órdenes a la vez al mismo proveedor: la segunda ve a la primera.
2. Compra partida con la primera cerrada, domingo y lunes, y con fecha atrasada.
3. Autorizar una versión vieja: 409.
4. Cada campo de la orden vigente: cuál pide autorizar otra vez.
5. Autorizar y anular facturas sin ver la localidad.
6. Una línea del libro ligada a dos órdenes a la vez: nunca pasa de su total.
7. Recepción directa contra recepción desde Compras, con dos conexiones.
8. Sin `ver-precios` y a ciegas: respuesta, errores, auditoría, PDF y Excel.
9. Aislamiento entre empresas y cuentas en cada tabla nueva.
10. Todos los ejemplos a mano de §8 a §11, incluidos corte de mes, factura más barata y empresa sin crédito.

### PRES-A1 y PRES-A2: cómo quedó (28-12-2026)

Solo servidor. El módulo está apagado de fábrica; sus permisos y su configuración quedan **en preparación** hasta A3.
No va a `main` antes del 15-02-2027.

**Decisiones tomadas al programar** (el diseño no las decía; se pueden cambiar)

- `gasto` e `ingreso` admiten cualquier cuenta de resultados, pero solo de **detalle** y activa, para que una cuenta y
  la que la contiene no caigan en dos rubros. `ingreso` no admite conceptos; `compra` e `inversion`, solo conceptos;
  `solo_dinero`, nada.
- Con algún presupuesto aprobado, cambiar las cuentas o conceptos de un rubro pide motivo.
- Un rubro que ya tiene renglones no cambia lo que mide. Los rubros no se eliminan: se inactivan.
- Ampliar, reducir, trasladar y marcar el principal piden el permiso `aprobar`.
- Un traslado va entre renglones del mismo presupuesto y de rubros que miden lo mismo.
- Al aprobar queda como principal si ningún otro cubre sus meses; cambiarlo pide motivo.
- Copiar lleva lo vigente, corre los meses y omite (y cuenta) lo de rubros inactivos y lo reducido a cero.
- El Excel de renglones agrega (no reemplaza), solo a un borrador; al exportar suma la columna «Monto vigente».
- Soporte configura rubros; no crea, edita, aprueba ni importa presupuestos.
- `presupuestos.presupuestos.ver` y `.exportar` son reservados; su auditoría solo la lee quien tiene `.ver`.

**Pendiente**

- **Cerrar un presupuesto:** la base admite `cerrado`, pero no hay acción que lo ponga; no está en ningún paso.
- **Gasto no previsto en un aprobado:** no se agregan renglones; solo cabe ampliando uno que ya exista (puede dejarse
  en Q0 antes de aprobar). Preguntar al representante antes de A3.
- `presupuestos.presupuestos.exceder` y `presupuestos.control.*` van con D3; `seguimientos_de_lo_previsto` y
  `presupuestos.dinero`, con A6. El reporte «Sin rubro», con A4.
- **Dato nuevo del dueño: «hay agroservicios que no dan factura electrónica como tal».** A1 y A2 no cambian. Para A4:
  sin Contabilidad, el real sale del Libro de compras, así que una compra sin documento registrado no se vería. Para B3
  («No me van a dar factura»): preguntarle qué papel entregan y que el contador diga cómo se registra.

### PRES-A3: cómo quedó (28-12-2026)

Pantallas de **Rubros** y **Presupuestos** (lista, nombre y meses, ficha). Sus permisos y su configuración ya no están
en preparación. El módulo sigue apagado de fábrica y no va a `main` antes del 15-02-2027.

**Decisiones de pantalla** (se pueden cambiar)

- Para quien empieza: un presupuesto nuevo viene llenado (empieza el mes que viene, 12 meses); se escribe una vez
  «cada mes» o «una vez» y antes de guardar se dice cuánto se anotará; «Nuevo rubro» se abre dentro del presupuesto y
  solo pide nombre y «¿Qué es?».
- Celular: un rubro a la vez, se toca para ver sus meses. Computadora (desde 768 px): cuadrícula de 12 meses. En
  borrador cada casilla se guarda sola; en uso, tocarla abre ampliar, reducir o trasladar.
- Las secciones (gastos, compras, inversiones, ingresos, solo dinero) tienen cada una su total y nunca se suman.
- «Cambiar» una línea la carga en el formulario si sus meses son seguidos e iguales; si no, se corrige por casilla.
- «Guardar y usar» aprueba, con el resumen de los totales por sección.
- En el menú, las dos opciones van en «Administración», que es donde se importa y exporta por Excel.
- El botón de cuentas y conceptos de un rubro nombra solo lo que la cuenta tiene.

**Lo que se agregó en el servidor**

- `POST …/:id/renglones/lote` (quitar y agregar en una transacción, hasta 500 de cada uno): lo de «cada mes» entra
  entero o no entra.
- `GET …/rubros/:id/origenes` dice qué admite el rubro (`admite`), para no repetir la regla en el cliente.
- `presupuestos.cambios.exigir_motivo` llega en la sesión, para marcar el motivo como obligatorio.

**Pendiente**

- Sigue sin preguntarse al representante el **gasto no previsto en un aprobado**: la pantalla no agrega renglones y la
  ayuda dice de anotar en 0 lo que aún no se sabe.
- El Excel lleva una fila por mes (no tiene «cada mes»).
- No se probó subir un Excel desde el navegador (lo cubren las pruebas de la API) ni con un usuario de permisos
  parciales. Falta que alguien que nunca hizo un presupuesto lo intente.
- Quien tiene presupuestos pero no `presupuestos.rubros.ver` ve un aviso al abrir la ficha y no puede elegir rubro.

### PRES-A4: cómo quedó (28-12-2026)

Solo servidor, en dos commits: primero los restos de A1 a A3 y después el reporte.

**Restos corregidos**

- Toda ruta que devuelve el presupuesto o sus renglones (crear, editar, aprobar, principal, copiar, cambios, renglones
  y lote) exige además `ver`. El Excel sigue con `exportar`.
- `POST …/cambios` acepta `claveDeIdempotencia` (repetida no anota otra vez; con otro contenido, 409). Es opcional
  hasta que la pantalla la envíe.
- La suma que pasa del máximo lo dice; un cambio lee y audita solo los renglones que toca.
- El rubro se bloquea al editarlo y al guardar sus cuentas; todo cambio se audita y «mueve dinero» o «paga IVA» de un
  rubro en un aprobado piden `motivo`.
- `presupuestos.presupuestos` y `presupuestos.rubros` son auditoría permanente; quitar un renglón se audita como
  `presupuestos.renglones` (sensible con `ver`); exportar y el historial leen sin candado.

**El reporte:** `GET /presupuestos/presupuestos/:id/contra-real`, con permiso `ver`. Se calcula al consultar.

**Decisiones tomadas al programar** (el diseño no las decía; se pueden cambiar)

- Lo aprobado compara contra la fuente que fijó mientras su módulo siga encendido; si no (o en un borrador, o si se
  aprobó sin ninguna), contra lo que la cuenta tenga hoy. Compras e inversiones salen siempre del Libro de compras.
- Lo que no se puede comparar va con `real` y `disponible` en `null` y su motivo (`sin_cuenta`, `sin_concepto`,
  `sin_contabilidad`, `sin_fuente`, `solo_dinero`), nunca en Q0.
- «Sin rubro» separa gasto e ingreso por el rubro contable de la cuenta (el diferencial cambiario y el valor razonable,
  por su naturaleza) y trae el detalle por cuenta o concepto.
- «Facturado sin contabilizar» va al rubro de la cuenta que dicen los enlaces de Contabilidad y, sin eso, al del
  concepto. No cuenta lo emitido antes del inicio contable.
- Las notas de compras anteriores al presupuesto se suman para toda la empresa, por sección.
- «Siembras» sale de lo que Cultivos llevó a «en proceso», «en formación» o la bolsa (sin cosechas ni cierres),
  separado en insumos, mano de obra y otros. No va por rubro.
- El reporte no trae totales por sección: los arma la pantalla (A5).

**Corregido en la revisión de A4**

- Lo traído por la apertura resta solo si el presupuesto incluye enero de ese año; `traidoAlIniciar` va por año, con
  `sumaEnElTotal`.
- «Siembras» tampoco descuenta el paso de una plantación a producción.
- El detalle de «Sin rubro» y del costo de lo vendido exige el permiso del módulo de donde sale (`detalleOculto`). Los
  totales se entregan con solo `ver`.
- Lo fijado al aprobar es la fuente del gasto: el ingreso sale de Contabilidad siempre que esté encendida (aviso
  `gasto_del_libro_por_aprobacion`).

**Pendiente**

- **«Agregar algo no previsto»** (renglón en Q0 en un aprobado, con su migración) no entró en A4: falta su paso, antes
  de A6. La clave de idempotencia debe cubrirlo.
- **A5 (pantalla):** enviar `claveDeIdempotencia` al ampliar, reducir o trasladar; ocultar copiar, crear, editar y
  aprobar a quien no tiene `ver`, con su mensaje; pedir el motivo al cambiar «mueve dinero» o «paga IVA» de un rubro
  aprobado (hoy el formulario no lo tiene y el servidor lo rechaza); los textos de `avisos` y de los motivos; y avisar al
  ligar una cuenta de gasto en una finca con Cultivos.
- **A5 y restos del cliente:** `usar-celdas.ts` (recarga fallida y «Quitar») y la ficha sin `presupuestos.rubros.ver`.
- El contador confirma que los ajustes del período 13 de un presupuesto que no cubre el año no resten disponible.
- El aviso de «posible repetido» (§9, regla 3) espera a «Me llegó» (bloque B).
- No se midieron las consultas con datos de varios años.

### PRES-A5: cómo quedó (28-12-2026)

**Restos de pantalla (commit aparte)**

- Si la lectura posterior a un guardado falla, antes de escribir otra vez se vuelve a leer; si tampoco se puede, no se
  escribe y se dice.
- «Quitar» espera las casillas pendientes, resume lo que de verdad hay y se lleva lo que hayan creado.
- Ampliar, reducir y trasladar envían `claveDeIdempotencia` (una por ventana abierta).

**La pantalla «Presupuestado y gastado»** (`/presupuestos/como-va`): en «Reportes» y con «Cómo va» desde la ficha.

- Se elige el presupuesto (abre el principal de hoy) y «Todo el presupuesto» o un mes.
- Cada sección (gastos, compras, inversiones, ingresos, solo dinero) tiene su total y una tarjeta por rubro: en grande
  «Le quedan…» o «Se pasó por…» (ingresos: «Faltan…»), la barra, «Gastado X de Y» y, al tocar, mes por mes. Las
  secciones nunca se suman entre sí.
- El total de la sección resta también lo que no tiene rubro y lo facturado sin contabilizar. Lo que no se compara no se
  muestra en cero y queda fuera del total, con su monto dicho aparte.
- En un mes solo se compara lo de ese mes; si hay facturas sin contabilizar, se avisa que ahí no se restan.
- Costo de lo vendido y «Siembras» van debajo y no restan presupuesto.
- El Excel (permiso `exportar`) lleva «Resumen» y «Por mes» de todo el presupuesto, con el mismo detalle reservado.
- Imprimir saca lo que está en pantalla; «Mes por mes» sale solo si está abierto.

**Pendientes de A4 resueltos:** motivo al cambiar «mueve dinero» o «paga IVA»; la ficha sin `rubros.ver` abre y lo
explica; el alta sin `ver` lo dice antes de guardar; aviso de siembras al ligar cuentas de un rubro de gasto.

**Probado** en el navegador a 390 px (claro, oscuro, un mes, impresión y Excel) y a 1280 px, con datos del Libro de
compras. No se vio en el navegador con Contabilidad ni Cultivos encendidos, ni con permisos parciales.

**Pendiente**

- «Agregar algo no previsto» (renglón en Q0 en un aprobado, con su migración), antes de A6; con él se corrige la ayuda
  que hoy pide anotar en 0.
- La pasada de QA acordada después de A5 (Excel desde el navegador, permisos parciales, conexión lenta y alguien que
  nunca hizo un presupuesto, en celular), antes de unir a `main`.
- «Agregar» en lote no lleva clave de idempotencia: si se pierde la respuesta, la pantalla relee para que se vea antes
  de repetir.
- El contador confirma los ajustes del período 13 de un presupuesto que no cubre el año.
- La rama no va a `main` antes del 15-02-2027.

### PRES-A6: cómo quedó (28-12-2026)

**Rutas** (bajo `/api/presupuestos/dinero`; no se guarda el reporte, se calcula al consultar):
`GET ?meses=` (1 a 24, 12 por omisión), `POST marcas` («Ya se hizo», mover o quitar), `POST marcas/quitar-atrasados`,
`DELETE marcas/:id` (vuelve a esperarse) y `PUT` / `DELETE impuestos` (cambiar y «Volver al calculado»).

**Decisiones**

- Permisos `presupuestos.dinero.ver` (reservado) y `.editar` (exige además `ver`; soporte no lo usa). Siguen
  **en preparación**, igual que sus dos variables de empresa, hasta que A7 ponga la pantalla. La exportación es de A7.
- Cada módulo responde lo suyo por el mediador (`presupuestos.dinero`): Bancos, Caja chica, Cuentas por pagar, Ventas y
  cobros, Libro de ventas, Planilla y Cultivos. Sin el permiso del módulo se ve el total y no el detalle; sin
  `cultivos.costos.ver` no salen las siembras. Las compras se leen del Libro de compras, como en el reporte.
- Consume lo previsto el **documento**, nunca el saldo de una cuenta: compra del libro (por concepto o por la cuenta
  enlazada a su concepto), venta (formal o de control: consume el total de ingresos previstos, por orden de rubro) y
  planilla ordinaria o complementaria aprobada (consume los rubros marcados «Es el de la planilla», que pueden ser
  varios, por su orden). Primero el mismo mes, después lo arrastrado; nunca un mes futuro (salvo el anticipo, ver
  PRES-A6R). Se compara sin IVA. La cuota
  patronal consume solo lo previsto de su mes: si no se presupuestó, no toca lo atrasado.
- La nota de abono rebaja lo vendido y no la base del impuesto; la factura especial consume y no paga; el recibo solo
  cuenta si la empresa no está afiliada al IVA (como el libro y el ISR).
- Las cuentas en otra moneda entran convertidas al último tipo publicado.
- Cada marca dice **de qué mes sale** (`mes`, el que trae cada pendiente) y se descuenta solo de lo que ahí falta. El
  orden entre hechos y marcas es el de su registro (PRES-A6R).
- El rubro de «solo dinero» dice si **entra o sale**; los ya registrados quedaron en «sale».
- Lo atrasado de gasto se suma en el mes actual y queda en «por responder»; el ingreso atrasado queda «sin confirmar» y
  no suma. «Sí, todavía lo espero» es mover a este mes. Las marcas no se borran; «Ya se hizo», quitar y deshacer se
  auditan (`presupuestos.dinero`), igual que cambiar un impuesto.
- Impuestos, pagados el mes siguiente: general (débito menos crédito, remanente y retenido), pequeño contribuyente
  (5 %), primario o pecuario (ICT) e ISR opcional simplificado (5 % y 7 %, que el contador ya definió; antes se iba a
  anotar a mano). ISR sobre utilidades, ISO e IUSI no se calculan. El IVA se suma a lo previsto solo en régimen general
  y en rubro que paga IVA. Sin Libro de compras no hay régimen: no se calcula y se avisa. Las tasas son las variables de
  instalación de los libros (nueva: `libro-de-compras.iva.tasa_de_pequeno_contribuyente`).
- Si hay meses declarados, el cálculo sigue desde el primero sin declarar, arrastrando el remanente; lo vencido se paga
  en el mes actual y se avisa (`meses_sin_declarar`).
- Las retenciones que nos hacen se restan de lo que falta cobrar y bajan el impuesto; las hechas a proveedores salen el
  mes siguiente. IGSS e ISR de planilla, el 20 del mes siguiente.

**Pendiente**

- A7: pantalla, impresión y Excel; quitar `enPreparacion`; ofrecer «Ya se hizo» al aprobar aguinaldo o bono 14; la
  casilla «Es el de la planilla» y su ayuda (los jornales de siembra en «Solo dinero» también se marcan); el texto de
  los avisos.
- Un impuesto cambiado a mano en un mes de pago que ya pasó sin declararse no se conserva: vuelve el calculado.
- Los rubros de «solo dinero» se marcan «Ya se hizo». El efectivo de un turno de caja abierto no entra en «Empieza».
- Las tasas no tienen vigencias por fecha (se usa la actual).
- Proponer «no mueve dinero» en una cuenta de costo de ventas (dictamen del agrónomo).
- Órdenes y «recibido sin factura» (§10) entran con B y C.

### PRES-A6R: cómo quedó (29-12-2026)

**El orden de consumo** (decisión del coordinador): se repasan hechos y marcas en el orden en que se registraron
(desempate por identificador). Lo registrado antes de una marca consume primero; la marca se aplica sobre lo que en ese
momento de verdad faltaba; luego siguen los hechos posteriores. Cada hecho consume lo de su mes y después lo atrasado,
de lo más viejo a lo más nuevo. Ya no importa si una parte es original o movida.

- El momento de un hecho es el de registro del documento (la planilla, al aprobarse). Corregirlo no lo cambia.
- **Anular un hecho anterior a una marca:** el documento desaparece y la marca conserva su monto. Lo que ese hecho había
  cubierto y la marca no toca vuelve a faltar en su mes de origen (el ingreso, «sin confirmar»).
- Un documento del libro de ventas no se edita: anularlo y registrarlo de nuevo es un hecho nuevo, con momento nuevo.
- Ampliar o reducir el presupuesto no es un suceso: cada renglón entra con su monto vigente.
- La nota de crédito o de abono rebaja lo que consumió su documento; si ese no está, lo del mismo mes y destino; lo que
  sobre se descarta.
- El resto pequeño se da por terminado justo después del hecho que lo deja. Ya no recibe hechos de otros meses, y una
  marca que deje poco no lo termina.

**Lo pagado o cobrado sin documento** (§10, regla 1) consume solo:

- **Caja chica:** los vales de gasto, por su concepto del libro. Los documentos ya van por el libro.
- **Bancos:** cheques y notas sin módulo de origen, con concepto propio (no del sistema) y que no lleve factura. Un
  pago necesita Contabilidad: la cuenta enlazada al concepto debe estar en el rubro. Los depósitos y sus impuestos, en
  la tabla de §10 (`PRES-A6S`).
- **Anticipos de clientes:** lo que queda sin aplicar consume la venta prevista desde el mes pactado de entrega (o el
  del recibo), también de meses siguientes. Su IVA, en la tabla de §10. Si su factura ya está en el libro de ventas,
  cuenta solo la venta.

**Algo no previsto** (respuesta del representante): `POST /presupuestos/presupuestos/:id/renglones/no-previsto`, permiso
`aprobar`. Renglón con original en Q0 y su monto como ampliación o como traslado desde otro renglón que mida lo mismo,
con motivo si la empresa lo exige y clave de idempotencia. La base solo deja entrar a un aprobado renglones en cero.

**Las migraciones** 0004 a 0006 quedaron en `0004_pres_a6_dinero`; la de lo no previsto es la 0005.

**Pendiente**

- Si se marca «Ya se hizo» y **después** se registra el vale o el cheque de ese mismo gasto, el segundo consume otro
  atraso del rubro. A7 debe decirlo o proponer deshacer la marca.
- No se reconocen: el pago directo de Bancos sin Contabilidad, o a un rubro de compra o inversión (solo tienen
  conceptos del libro), y los gastos sin documento de Cuentas por liquidar.
- El contador no ha revisado qué movimientos de Bancos cuentan ni el IVA que se le quita al anticipo y al depósito.
- La ventana «Agregar algo no previsto» no se probó en el navegador.

### PRES-A6S: cómo quedó (29-12-2026)

Los dos hallazgos de impuestos que quedaban de A6, con la regla escrita en §10 («Impuesto de la venta prevista») y una
prueba por fila (`dominio/dinero/venta-hecha.prueba.ts`).

**Decisiones**

- «Ya se hizo» en un rubro de ingreso, sin módulo de ventas, suma la venta a lo que paga impuestos (base, IVA si el
  rubro lo paga y total) por lo que la marca sacó de verdad, no por el monto escrito. Con módulo de ventas, no.
- El IVA del anticipo y del depósito de venta ya no se pierde porque un rubro de ingreso no lo pague (antes bastaba uno,
  aun sin renglones). Con ventas mezcladas puede salir de más; se cambia a mano en el mes.
- El contador pidió que solo fuera venta el depósito de «Cobros a clientes». Con Contabilidad se amplió, porque el grupo
  del concepto es texto libre y opcional y una venta real dejaba de pagar: también lo es el que cae en un rubro que
  tributa, salvo intereses y cargos del banco. Falta que el contador lo confirme. Lo que no es venta y va a una cuenta de
  ingresos consume únicamente el rubro sin IVA que tenga esa cuenta.
- El mes que propone «Agregar algo no previsto» sale de la hora de la empresa (Guatemala) y no de UTC.

**Pendiente**

- A7: decir junto a «Ya se hizo» qué pasa con el impuesto, y que un rubro de intereses debe tener «Paga IVA» apagado
  (nace encendido; encendido, los intereses no lo consumen y lo previsto suma IVA).
- Sin módulo de ventas, lo depositado que no consume nada previsto se descuenta de lo marcado «Ya se hizo», antes o
  después de la marca: es la misma venta y paga una sola vez. Cada depósito solo alcanza lo marcado de su mes o de un
  mes vecino (primero el suyo; en régimen general, antes lo que lleva IVA). Límites, que se cambian a mano en el mes: un
  depósito de una venta no presupuestada en ese margen también descuenta, y lo marcado paga de menos; uno hecho dos o
  más meses después de la venta no descuenta, y paga dos veces.
- Para el contador: una venta de control (sin factura) paga el 5 % o el ICT, pero en régimen general no paga IVA y lo
  previsto que consume deja de pagarlo. También si un rubro de ingreso sin IVA (intereses) debe pagar el 5 %, el ICT o
  el ISR mientras está previsto: hoy los paga.

### PRES-A7: cómo quedó (29-12-2026)

**La pantalla «Dinero por mes»** (`/presupuestos/dinero`, en «Reportes»).

- Arriba, la respuesta: «Le falta dinero en …» (y cuánto) o «Le alcanza hasta …» (y el mes más bajo), lo que tiene hoy
  y las salvedades. Sin presupuesto principal o con cifras incompletas no se pinta como buena.
- Después, «¿Todavía lo va a gastar?» y «¿Todavía lo espera?»: «Sí, este mes» de un toque, «Ya lo pagué» o «No», y
  «Quitar todos» con resumen. Con plazo de pago, cada atrasado, la ventana y el aviso dicen el mes en que sale o entra
  el dinero (mover conserva el plazo). Lo «solo dinero» que entra se trata como entrada y no habla de impuesto.
- Una tarjeta por mes, cerrada salvo el primero en que falta. Abierta: lo previsto con «Marcar», lo que ya se debe o le
  deben y los impuestos con «Cambiar». Aparte: lo que tiene hoy, lo vencido por cobrar, las siembras, lo marcado (con
  «Deshacer») y los avisos.
- La ventana de marcar dice antes de guardar qué va a pasar, con el monto; en un gasto advierte que anotar después el
  documento descuenta otra vez, y en un ingreso, qué pasa con el impuesto.
- Se ven 6, 12 o 24 meses. Imprimir saca la respuesta, la tabla de meses y todo el detalle, aunque esté cerrado.

**Servidor**

- La respuesta trae `previsto` (renglón, mes, mes de pago y monto) y `conVentas`: sin eso no se podía marcar lo de este
  mes ni lo futuro.
- `GET /presupuestos/dinero/exportar`, con el permiso nuevo `presupuestos.dinero.exportar` (reservado; además pide
  `ver`), y el mismo detalle reservado que la pantalla.
- Los permisos y las dos variables del dinero salieron de «en preparación».

**Fuera de la pantalla**

- Rubros: «¿El dinero entra o sale?» en «solo dinero», «Es el de la planilla» (solo con ese módulo encendido) y la nota
  de «Paga IVA» para intereses.
- Al aprobar un aguinaldo o un Bono 14, su ficha ofrece ir a marcarlo (sección aportada `prestacion-aprobada`, solo con
  `presupuestos.dinero.editar`).

**Visto** en el navegador a 390 px (claro y oscuro) y a 1280 px, e impresión, con Bancos, Libro de compras,
Contabilidad (sin iniciar) y Cultivos encendidos (sin siembras).

**Pendiente**

- No se vio en el navegador: las siembras, los impuestos cambiados a mano, la ficha del aguinaldo, el archivo de Excel
  ni un usuario con permisos parciales. Falta la pasada de QA con alguien que nunca hizo un presupuesto.
- El ofrecimiento del aguinaldo lleva a la pantalla: no propone el renglón ni el monto.
- Siguen los de A6: lo pagado directo sin documento que no se reconoce, anticipos, tasas sin vigencias y «no mueve
  dinero» en el costo de ventas. Órdenes y «recibido sin factura» entran con B y C.
- La rama no va a `main` antes del 15-02-2027.

### QA-20-R: cómo quedó (29-12-2026)

Los fallos altos y medios y los bajos cortos de [QA-20.md](QA-20.md), con lo que quedó de cada uno.

**Decisiones** (se pueden cambiar)

- Sin Inventarios, lo que dice que una compra es «para guardar» es el rubro de compra que lleva su concepto: la línea sin
  marca de activo, de bodega ni de intereses cuenta ahí. Si además lo lleva un rubro de gasto, sale en las dos secciones
  (que no se suman); si no, no sale «Sin rubro» en gastos. Con Inventarios manda la marca de la línea, como antes.
- Las facturas de la bandeja de Caja chica son dinero que falta pagar en el mes en curso (neto de retención y de notas de
  crédito), aunque todavía no bajen ningún fondo.
- «Agregar» en lote lleva clave de idempotencia, guardada en los renglones (`0006_qa20_envio_de_renglones`). La pantalla
  repite la clave mientras repita el mismo envío sin saber que entró.
- El principal ocupado se revisa en la aplicación para nombrarlo; la base sigue impidiéndolo.

**Pendiente**

- Decir qué rubro tiene ya una cuenta o un concepto (C4) y el mes en el error de una casilla (C8).
- Nombres repetidos de presupuesto (C5): sin regla.
- Los documentos con destino Cuentas por liquidar que nadie ha recogido no salen en «Dinero por mes»; no se probó ni se
  decidió si ese dinero ya salió con el anticipo.
- Ver los arreglos en el navegador y lo que QA-20 no alcanzó a probar.
- La rama no va a `main` antes del 15-02-2027.

### ORD-C1: cómo quedó (31-12-2026)

Solo servidor, en `servidor/src/modulos/compras` (ver [compras.md](../compras.md)). El módulo está apagado de fábrica y
sus permisos quedan **en preparación** hasta C2. No va a `main` antes del 15-02-2027.

**Decisiones tomadas al programar** (el diseño no las decía; se pueden cambiar)

- Solo se crean las tablas que C1 usa: `ordenes`, `lineas_de_ordenes` y `versiones_de_ordenes`. Recepciones, facturas,
  excepciones, autorizaciones y topes llegan con C3, C4 y D1. Migraciones: `compras` 0000 a 0002.
- «Enviar» (`compras.ordenes.enviar`) es la acción que saca del borrador: da número, pone `enviada_en` y deja vigente.
- Toda corrección de una vigente sube la versión y guarda su copia; en borrador no sube. Corregir y enviar exigen la
  `revision` que se vio (409 si cambió): sube con cada escritura, también en borrador y al enviar, sin tocar la
  numeración de las copias (columna añadida, migración 0002).
- Cerrar es de toda la orden («ya no se espera»): marca cerrada la cantidad de cada línea. Cerrar por línea llega con C3.
- El equivalente en quetzales usa el tipo oficial (referencia) de **hoy**, no el de la fecha escrita; se recalcula al
  crear, corregir y enviar, y se guarda en `tipo_de_cambio_oficial` (columna añadida).
- Columnas añadidas en las líneas: `monto_estimado` (para «sin precio pactado»), `exento`, `combustible_id` y `galones`
  (sin ellas no se puede sacar el IDP). El IVA y el costo se calculan con lo que responde
  `libro-de-compras.datos_para_estimar_compra`; la cuenta es la misma de «Me llegó» y pasó a
  `core/compartido/dominio/iva-estimado-de-compra.ts`. `total` es con IVA.
- Sin Inventarios no se acepta destino «inventario», producto ni unidad; sin Multimoneda, solo quetzales.
- La localidad es obligatoria si la empresa tiene localidades activas y quien la escribe no las alcanza todas.
- Escribir (crear y corregir) pide además `ver-precios`. Soporte puede ver precios, pero no pide, corrige ni anula.
- El módulo no se apaga con órdenes vigentes o por autorizar (los borradores no cuentan).

**Pendiente**

- C3 y C4: no anular con recepciones o facturas vigentes, y no bajar la cantidad de lo ya recibido.
- D1: el estado `por_autorizar` ya está en la base y nada lo produce; una orden devuelta a borrador tendrá que subir de
  versión para poder reescribirse, porque su versión ya tiene copia.
- No hay clave de idempotencia al crear: un doble envío deja dos borradores, que se eliminan.
- Apagar Inventarios con órdenes para bodega abiertas no se impide todavía (C3).

### ORD-C2: cómo quedó (31-12-2026)

Pantallas en `cliente/src/modulos/compras` (lista, nueva o corregir, ficha y ventana «Enviar al proveedor») y lo que
piden en el servidor. No hubo migraciones. Los permisos dejaron de estar en preparación. No va a `main` antes del
15-02-2027.

**Decisiones tomadas al programar** (se pueden cambiar)

- La pantalla no dice «bien», «servicio» ni «gasto»: se elige el producto, o «Otra cosa» y «¿Para qué es?»; de ahí salen
  el tipo y el destino. Con un producto y un solo concepto de bodega no se pregunta nada más.
- «Lo que ya le ha pedido»: hasta 12 cosas distintas de las órdenes enviadas o cerradas de ese proveedor; un toque las
  agrega con su cantidad y su último precio.
- A la vista quedan proveedor, qué, cuánto, unidad, precio y «para cuándo»; lo demás va en «Más datos» y en «Más de esta
  cosa». La localidad sale afuera solo cuando es obligatoria.
- «Guardar y enviar» confirma con cuántas cosas, a quién y por cuánto; si el envío falla queda el borrador. Corregir una
  enviada guarda la versión nueva y abre la ventana para mandarla otra vez.
- Mandar al proveedor: WhatsApp (abre `wa.me` con el texto, a los números del proveedor y sus contactos), compartir o
  ver el PDF, copiar el texto y, con servidor de correo, correo a las direcciones guardadas. Solo lo vigente; nunca se
  escribe una dirección.
- El PDF se puede ver en cualquier estado: borrador «SIN AUTORIZAR», anulada y cerrada marcadas, y desde la versión 2
  dice que reemplaza las anteriores. Sin `ver-precios` no lleva precios, tampoco el mensaje.
- El correo exige `enviar` y `ver-precios` (el adjunto lleva precios). Anular cancela los correos aún pendientes.
- Las acciones de la ficha las dice el servidor (`acciones`) y cada una pide además su permiso.
- Sin Excel (operación). La tarjeta dice qué se pidió, número, fecha esperada, total y «Atrasada».

**Pendiente**

- «25 de 40» en la tarjeta: llega con las recepciones (C3).
- El enlace de WhatsApp supone Guatemala (502) para los números de ocho dígitos.
- El correo de la orden tiene un texto fijo; no hay plantilla que la empresa pueda cambiar.
- La lista trae todas las órdenes y filtra en el teléfono; con muchas habrá que paginar.
- «Copiar» no trae el último precio como ayuda; sí lo trae como precio de la línea.

### ORD-C3: cómo quedó (31-12-2026)

Lo que llegó se anota contra la orden, en partes (`compras.recepciones` y sus líneas). Un producto pedido para bodega
entra como «Me llegó» (orden del mediador a Inventarios, con el precio de la orden como origen `orden`); lo demás queda
como conformidad, sin movimiento. Migraciones: `compras` 0003 y 0004, `inventarios` 0052. No va a `main` antes del
15-02-2027.

**Decisiones tomadas al programar** (se pueden cambiar)

- Se puede recibir de más; la pantalla pregunta antes. La orden no se cierra sola al completarse.
- Lo devuelto antes de la factura vuelve a quedar pendiente (lo cuenta la base, sin mostrar bodegas ni costos).
- Con recibos vigentes la orden no se anula, no cambia de proveedor ni moneda, y de una línea recibida no se cambia la
  cosa, la unidad ni el destino, ni se baja de lo llegado. «Ya no se espera el resto» cierra una línea.
- Cerrar, anular y eliminar exigen la revisión que se vio.
- En otra moneda no se le pasa precio a Inventarios: la entrada queda con su estimación o sin precio.
- La entrada nacida de una orden solo se anula desde la orden (anulando el recibo).
- Una línea para bodega sin producto del catálogo se anota como recibida y no entra a bodega.
- El mapeo entrada-recibo va por `documento_de_inventario_id` y `linea_de_origen_id`; no hay `movimiento_id` ni
  `registrada_por` aparte (la autoría).
- «La recibió quien la pidió» se marca y no se impide.
- El estado muestra «Recibida en parte» o «Recibida»; no se guarda.
- Precio sin IVA: el mensaje, el PDF, la ficha y la ayuda dicen «más IVA». Al cambiar de producto se limpian precio e
  impuestos. Corregir, cerrar o anular saca de la cola el correo pendiente de la versión anterior.
- Con órdenes para bodega sin terminar no se apaga Inventarios.

**Pendiente**

- Foto en el recibo: hoy se sube en la entrada de bodega; una conformidad de servicio no lleva adjunto.
- Si Compras se apagara, una entrada nacida de una orden no podría anularse desde Inventarios (apagar exige órdenes
  terminadas, pero los recibos quedan).
- Lo que se cerró de una línea sigue cerrado aunque después se anule un recibo.
- Recibir a ciegas y exigir otra persona quedan para D4; ligar facturas, para C4.
- Los avisos de Inventarios al anotar (p. ej. «el costo se estimó…») los ve también quien no ve costos; no llevan montos.

### ORD-C4: cómo quedó (31-12-2026)

Facturas, recibos y notas de crédito o débito del Libro se ligan a las líneas de una orden enviada del mismo proveedor
(«Llegó la factura», en la ficha), y la orden dice lo facturado y el cotejo. Migraciones `compras` 0006 a 0010,
`inventarios` 0053. Vive en la rama `presupuestos`; no va a `main` antes del 15-02-2027. Con Órdenes de compra apagado no
cambia nada: las pruebas existentes de Libro de compras, Inventarios y Cuentas por pagar pasan sin él.

**Decisiones tomadas al programar** (se pueden cambiar)

- Ligar pide `compras.facturas.ligar` y ver precios; no pide el permiso de ligar de Inventarios. Lo nacido de una orden
  solo se liga y desliga desde la orden.
- Lo recibido directo de la factura en «Por recibir» cuenta para la orden si la línea está ligada a una sola cosa; con
  varias queda «por repartir» y el cotejo no dice que coincide.
- Tolerancias de fábrica: 2 % y Q100 por línea (lo menor), Q1 se ignora, Q300 por orden y 0 % de cantidad. Se configuran
  por empresa y quedan auditadas. En otra moneda se pasan con el tipo oficial de la orden.
- Las diferencias se aceptan por orden y clase, con motivo; si crecen, vuelven a avisar. Aceptar las propias se marca y
  no se impide (la regla llega con D1).
- Con la factura autorizada o pagada no se desliga (tampoco una nota que la corrige), no se anula el recibo ni se
  corrige la orden. Cerrar la orden o una línea sí se puede: no cambia el cotejo.
- Cada parte ligada lleva a bodega solo su costo; una línea de factura puede repartirse entre varias órdenes. Si no hay
  nada que ligar allá, se avisa.
- El costo de lo ligado de una parte es el de la parte por lo ligado entre lo facturado, con lo que le falta a la línea
  como tope: la cantidad no se recorta aunque algo se haya recibido directo. Con varias partes se calcula por
  acumulado y la que cierra la línea se lleva el costo restante, para que cuadren al centavo.
- La cantidad sugerida suma lo recibido directo que aún no se liga; si no se puede saber (otra unidad, o la línea ya
  ligada a otra cosa), queda vacía. Junto a la factura se ve el precio que resulta.
- En una factura en otra moneda, los montos se ven y se escriben en esa moneda; el servidor los pasa a quetzales.
- Lo cobrado que no llegó se calcula al precio facturado; un precio menor que el pactado no lo rebaja.
- Una liga con partes de órdenes que el usuario no ve solo la desliga quien las ve todas.
- Anular el documento suelta sus ligas; eliminarlo con ligas se rechaza («anúlelo en su lugar»).
- Una factura en otra moneda se liga solo en Compras: la entrada de bodega sigue «por facturar», y se avisa.

**Pendiente**

- Si la factura se ligó antes de anotar el recibo, la entrada no se liga sola a ella: hay que desligar y volver a ligar.
- `compras.cotejo.accion` (avisar, pedir motivo o detener) queda para D2.
- No hay sección en la ficha de la factura del Libro (los módulos no se importan en el cliente); el cotejo por documento
  está en la API (`GET /api/compras/facturas/:id/cotejo`).
- Autorizar en lote en Cuentas por pagar toma las facturas en otro orden que Compras (H7): en un cruce raro la base aborta
  una de las dos y se repite.
- Faltan pruebas de dos conexiones para autorizar contra corregir la orden y para desligar por las dos rutas
  (`compras-facturas-a-la-vez` cubre autorizar contra anular recibo, recibo directo contra ligar y nota contra
  anulación).

### ORD-C5: cómo quedó (31-12-2026)

Cuatro reportes de órdenes (pantalla «Reportes de órdenes», impresión y Excel), la consulta de lo pedido que aún no
llega y el botón «Ligar en bodega lo que llegó». Migraciones `compras` 0011 y 0012; ninguna en `inventarios`. Vive en
la rama `presupuestos`; no va a `main` antes del 15-02-2027. Con Órdenes de compra apagado no cambia nada (ver
[compras.md](../compras.md)).

**Decisiones tomadas al programar** (se pueden cambiar)

- Reportes: «Pedido, recibido y facturado» (lo que falta, lo atrasado o todas por fecha), «Recibido sin factura»,
  «Diferencias aceptadas» y «Compras sin orden». Atrasada es la que tiene fecha esperada ya pasada y algo por llegar.
- `compras.reportes.ver` y `.exportar` son nuevos. Los montos piden además `ver-precios`; «Diferencias» pide
  `compras.facturas.ver` y «Compras sin orden», `libro-de-compras.documentos.ver`.
- Lo pendiente y lo atrasado es a hoy; las fechas solo acotan «todas», «Diferencias» y «Compras sin orden».
- Con Inventarios, «Recibido sin factura» deja lo de bodega a sus reportes; sin él, lo incluye y no lo nombra.
- En «Compras sin orden» no salen las notas ni la factura que solo cubre recibos (se ligan por el recibo). Lo ligado se
  mira en todas las órdenes de la empresa, las vea o no quien pregunta.
- Un reporte toma como máximo las 1,000 órdenes (o 2,000 documentos) más recientes y, si hay más, lo dice.
- «Hay que comprar» no existe: queda `compras.pedido_por_llegar` en el mediador, probada, sin quien la pregunte. Suma
  por producto y unidad en que se pidió; quien la use convierte las unidades.
- Lo que llega después de ligar la factura se liga en bodega con un botón en la factura ligada, sin desligar nada y sin
  cambiar el diseño: la liga de la orden guarda las ligas de bodega posteriores, y desligar las suelta todas. Sirve con
  la factura autorizada o pagada, porque lo ya ligado y sus montos no cambian. El motivo solo se pide si el precio se
  apartó de lo estimado.

**Pendiente**

- La ligada en bodega no es automática al anotar el recibo: la persona toca el botón.
- Una factura en otra moneda sigue sin ligarse en bodega (como en C4).
- «Hay que comprar»: la pantalla y restar `compras.pedido_por_llegar`. La consulta solo toma las 1,000 órdenes vigentes
  más recientes; quien la use debe quitar ese tope o avisar, y las órdenes completas sin cerrar cuentan para él.
- «Excesos», «órdenes partidas o justo bajo el nivel» y «misma persona en varios pasos» llegan con el bloque D.
- «Consumido sin factura» y el cuadre con Contabilidad son de los reportes de Inventarios (bloque B).
- La tabla ancha de «Pedido, recibido y facturado» se desplaza de lado en pantallas medianas.

### ORD-C6: cómo quedó (31-12-2026)

Migraciones `compras` 0013 y `inventarios` 0054 (funciones que ven todas las bodegas y localidades de la empresa y
entregan solo cantidades, montos, fechas, proveedor y concepto).

**Qué se ve**

- «Presupuestado y gastado» resta lo pedido (sin IVA acreditable) del disponible, por rubro y mes, y el Excel suma la
  columna «Pedido». Lo recibido sin factura entra en lo real de los rubros de compra el día que llegó.
- «Dinero por mes»: las órdenes salen con IVA en el mes de su pago (plazo del proveedor, o 30 días) y lo recibido sin
  factura, aparte. Los dos consumen lo previsto.
- La ficha de la orden avisa, antes y después de enviar, en qué rubro del presupuesto principal se pasa. El monto solo
  lo ve quien tiene `presupuestos.presupuestos.ver`. No impide ni pide permiso (eso es D3).

**Decisiones**

- Sin Órdenes de compra todo queda como antes: tampoco se cuenta lo recibido sin factura, aunque haya Inventarios.
- Si la factura ya está ligada a la orden y falta ligarla en bodega, esa parte de la entrega no se cuenta otra vez.
- Lo dado por recibido sin precio sigue como pedido. Las órdenes cerradas cuentan por lo que quedó sin factura.
- Lo recibido sin factura cuenta en el concepto de su línea de orden, no en el del artículo.
- El aviso compara contra el disponible del rubro en todo el presupuesto, no solo el del mes.
- Los avisos de «posible repetido» miran toda la empresa.

**Pendiente**

- Con Inventarios y sin Órdenes de compra, «Me llegó» sigue sin contar hasta que se factura (§9 diría que al llegar).
- «Posible repetido» solo avisa; ofrecer ligar desde el reporte (regla 3) falta.
- En «Dinero por mes», una marca «Ya se hizo» puesta entre la orden y su factura puede consumir dos veces lo previsto.
- «Guardar y enviar» del formulario envía sin mostrar antes el aviso; se ve al llegar a la ficha.
- Falta una prueba de API de lo pedido con Contabilidad encendida (las cuentas de sus conceptos).

## 16. Respuesta del representante

> **Respuesta del representante del usuario (2026-12-28): Presupuestos A4 a A7.** **Período 13:** en columna aparte,
> sumado en el total del año; si el presupuesto no cubre el año completo, se muestra sin restar disponible (lo confirma
> el contador). **Compras sin factura electrónica:** el «Recibo (sin FEL)» cuenta como gastado por su total.
> **Dinero por mes:** lo previsto sin gastar se arrastra y pregunta en una sola lista; si ya hubo gasto y sobran hasta
> Q100, se da por terminado (`presupuestos.dinero.resto_que_se_ignora`). El ingreso esperado que no llegó no suma hasta
> que la persona lo confirme. El IVA se calcula según el régimen, con tasas por vigencia, y se puede cambiar cada mes
> (`presupuestos.dinero.calcular_iva`, encendida); sin régimen o sin regla no se calcula y se avisa. El ISR propio se
> anota a mano hasta que el contador lo defina. Las siembras van aparte, sin sumar. **Gasto no previsto:** en un
> aprobado se agrega un renglón con original Q0 y su monto entra como ampliación o traslado, con permiso `aprobar`.
> **Cerrar:** no hay acción de cerrar; el presupuesto termina con su último mes. **Permisos:** copiar, y toda acción
> que devuelva el presupuesto o sus renglones, exige también `ver`. **Tope:** 5,000 renglones, fijo. **Restos:** antes
> de A4 se corrige lo que puede duplicar montos, mostrar datos reservados o perder el rastro. El dueño puede cambiarlo.

> **Dictamen del agrónomo (2026-12-28): siembras en «Dinero por mes».** No se suman: se muestran aparte, mes por mes y
> sin arrastre. El dinero de la siembra se anota en el presupuesto (jornales, compras, renta y venta, cada uno en el mes
> en que se paga o se cobra). Para A6: consume el documento original y nunca el saldo de la cuenta (asignar una factura a
> la siembra no debe revivir lo previsto); antes, el rubro `solo_dinero` debe decir si entra o sale; la labor no consume
> (lo hace el pago); una cuenta de costo de ventas propone `mueve_dinero = false`; el ingreso atrasado queda «sin
> confirmar» y se muestra también el resultado sin él.

> **Validación del contador (2026-12-28): A4 y A6.** A4 (aplicado): costo de línea `total − iva + iva_no_acreditable`
> por fecha de emisión; `gasto` del libro es lo que no es activo fijo ni está en el puente; intereses son gasto;
> anulada por el emisor resta en el mes de la anulación; disponible = vigente − real − facturado sin contabilizar;
> período 13 y apertura en columnas aparte; costo de lo vendido aparte; «Sin rubro» cuadra con la utilidad del Estado de
> resultados. Para A6: la provisión no consume dinero; las ventas consumen el total de ingresos previstos y hay que
> saber el rubro de la planilla; impuestos por régimen (general, pequeño contribuyente 5 %, primario 1.5 %, ISR opcional
> 5 % y 7 %; ISR sobre utilidades, ISO e IUSI a mano) con las retenciones que nos hacen; tabla de ajustes de lo calculado
> (empresa, mes, clase, monto, motivo); lo vencido por cobrar aparte y sin sumar; 12 % solo en régimen general y rubro
> que paga IVA. No leyó el texto de los decretos: cotejar artículos y plazos antes de llevarlos a la ayuda.

### Respuesta anterior (diseño)

> **Respuesta del representante del usuario (2026-12-28): Presupuestos y Órdenes de compra.** El dueño dijo que cree que hacen falta; el alcance espera su aprobación y no se programa antes. Propuesto: dos módulos independientes y apagados de fábrica. Orden: Presupuestos, recibir antes de la factura, órdenes y control; recibir pasa primero si la finca saca al crédito y le facturan después. Nada entra en la demo ni en el arranque del 1 de febrero; a `main`, desde el 15 de febrero y después de COMP. El cierre anual tiene prioridad: si CA-8 no está el 30 de junio, órdenes y control esperan. Se llama «Órdenes de compra», porque «Pedidos» ya son los de clientes. De fábrica: sin autorización, sin exigir orden, y avisa sin bloquear al pasarse del presupuesto o si la factura no calza (2 % y Q100 por línea, el menor; hasta Q1 se ignora); todo por empresa. La factura siempre se registra y se sigue autorizando antes de pagar. Correcciones obligatorias: lo ya pagado o cobrado también consume lo previsto; salida «No me van a dar factura»; un solo registro de vales con la siembra financiada; captura única para la empresa chica. Las siembras se suman en «Dinero por mes» solo si el agrónomo valida cómo no repetir. Solicitudes, cotizaciones, presupuesto por localidad y anticipos quedan fuera. El aviso de existencia mínima se hace suelto: ya estaba en el diseño de Inventarios. Principios: no dar cifras malas, no anotar dos veces, no arriesgar al primer cliente y dejar configurable lo que varía entre empresas. El dueño puede cambiarlo.

**Se apartó del representante** solo en el tope propio (§1), por seguridad.

### Preguntas secundarias que aún no ha contestado

El diseño usa la recomendación. Hay que pasárselas antes del bloque indicado; no van al dueño.

| Pregunta | Se usó | Antes de |
|---|---|---|
| ¿Lo previsto que no se gastó se borra o se arrastra? | Se arrastra y pregunta | A6 |
| ¿El IVA por pagar se calcula solo? | Sí en régimen general, editable | A6 |
| ¿Los ajustes del período 13 van en diciembre o aparte? | Aparte, sumados en el año | A4 |
| ¿Factura y entrada sin ligar al cerrar? | Avisa y pide motivo | B4 |
| ¿Desde cuántos días avisar que falta la factura? | 5, configurable, y siempre al cierre | B5 |
| ¿Quien recibe puede ser quien pidió? | Sí, marcado; opción de exigir otra persona | C3 |
| ¿Tope de diferencia por orden? | Q300 [M] | C4 |
| ¿Soporte autoriza órdenes? | No | D1 |
| ¿Una persona sola puede autorizarse? | Deja la autorización apagada | D1 |
| ¿Semana de calendario o 7 días corridos? | 7 corridos en Compras; Bancos, igual | D1 |
| ¿Con `detener`, qué pasa por Caja chica? | Avisa a quien autoriza; no bloquea | D2 |

### Consultas a especialistas

- **Contador, antes de B1:** la salida con recibo o factura especial y la contrapartida de lo que nunca se factura.
- **Agrónomo, antes de A6:** siembras en «Dinero por mes».
- **Seguridad, antes de C4 y D1:** funciones que miran toda la empresa y orden de candados.
- **Anticipos,** solo si un cliente los pide: el contador opina que sin factura no se retiene todavía y recomienda confirmarlo.

## 17. Preguntas para el dueño

1. **¿Aprueba dos módulos nuevos, «Presupuestos» y «Órdenes de compra», que cada empresa enciende solo si los quiere?**
   - *Recomendación: sí.* Una finca pequeña puede usar solo Presupuestos. Una empresa con bodega y oficina usa los dos.

2. **¿Cuál quiere primero?**
   - a) **Presupuestos** *(recomendada)*: dice si alcanza el dinero y en qué mes falta. Sirve a cualquier empresa y casi no toca lo que ya funciona.
   - b) **Órdenes de compra:** hacer la orden, imprimirla y mandarla por WhatsApp. Comparar contra lo recibido y lo facturado llega después.
   - En los dos casos, después de la demo y del arranque de la finca.

3. **Para preguntarle a su papá: cuando saca abono o concentrado al crédito, ¿le dan la factura ese día o después?**
   - *Si es después, recomiendo hacer primero «Me llegó».* Sin eso, lo que ya usó no aparece en bodega ni como deuda hasta que llegue la factura.

No hace falta que decida tolerancias, avisos, permisos ni nombres: ya tienen propuesta y se pueden cambiar.

## 18. Límites

- No se corrieron pruebas ni se midieron consultas. «No hallé» significa búsqueda en el código, no prueba de ausencia.
- De COMP solo se vio la lista de archivos que cambia.

**Código en que se apoya**, bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`:
- `inventarios/infraestructura/persistencia/sql-de-lineas-de-compra.ts`, `lineas-de-compra.drizzle.ts`, `documentos.reglas.ts`, `movimientos.tablas.ts` y `repartos-de-costo.tablas.ts` (misma carpeta)
- `inventarios/dominio/documento.ts`
- `inventarios/aplicacion/casos-uso/recepciones/recibir-lineas.ts`
- `cuentas-por-pagar/aplicacion/casos-uso/acciones/autorizar-documentos.ts`
- `cuentas-por-pagar/permisos-de-soporte.ts`
- `libro-de-compras/dominio/disputa-de-anulacion.ts` y `tipos-de-documento.ts` (misma carpeta)
- `libro-de-compras/infraestructura/bancarizacion-compartida.ts`
- `contabilidad/dominio/tipos-de-partida.ts`
- `contabilidad/dominio/hechos/reglas/inventarios-entradas.ts`
- `bancos/dominio/conceptos-iniciales.ts` y `conceptos-reservados.ts` (misma carpeta)
- `core/modulos-sistema/definicion-modulo.ts`

**Documentos relacionados**, bajo `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/`: `diseno-inventarios.md` §19, `cuentas-por-pagar.md`, `diseno-contabilidad.md` y `planes-2026-12-28/SIEMBRA-FINANCIADA.md`.
