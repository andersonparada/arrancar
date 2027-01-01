# «Me llegó»: diseño detallado B1 (29-12-2026)

Junta el dictamen del contador, la revisión de seguridad y la revisión de datos del arquitecto sobre el bloque B de
[PRESUPUESTOS-Y-ORDENES.md](PRESUPUESTOS-Y-ORDENES.md). Donde este documento y aquel se contradigan, manda este.
Vive en la rama `presupuestos` y **no va a `main` antes del 15-02-2027**. B2 a B5 se publican juntos.

## 1. Para qué y para qué no

Anotar la mercadería que llega antes de la factura: entra a la bodega y queda como deuda «por facturar». No crea
documento en el Libro de compras, ni deuda en Cuentas por pagar, ni crédito de IVA, ni autoriza pagos.

**La pregunta que reparte: ¿la compra ya está anotada en el Libro de compras?**

| Situación | Camino | Dónde está la deuda |
|---|---|---|
| Llegó con vale; no hay factura ni recibo | **«Me llegó»** | Por facturar, estimada |
| Luego llega la factura | Se registra como siempre y se **liga** a la entrada | Proveedores |
| No habrá factura, o hay que pagar antes | **Recibo** (o factura especial) y se **liga** | Proveedores |
| Ya hay recibo y después aparece la factura | «Ya me dieron la factura» (FAC-LLEGA) | No cambia |

- Una entrada solo se liga a documentos que crean deuda (factura, recibo o factura especial). Nunca a la factura que
  respalda un recibo: mensaje «Esta factura es de un recibo».
- Cada unidad está en un solo estado: por facturar, ligada, devuelta o dada de baja. La suma nunca pasa de lo recibido.
- «Por facturar» se ve, pero no se autoriza ni se paga. Para pagarlo se registra el recibo.
- El vale de la siembra financiada (FIN) es este mismo registro. No se agregan columnas ni textos de FIN.

## 2. Contradicciones resueltas

Manda el contador en lo contable y fiscal, seguridad en permisos y el arquitecto en datos.

| Tema | Lo que se decidió | Manda |
|---|---|---|
| Sin precio escrito ni propuesto | Se anota la entrada y **no entra a la bodega** (el arquitecto pedía un precio aproximado). Se guarda lo anotado en `renglones_sin_precio` y quien ve costos completa el precio | Contador |
| Alcance de las ligas y bajas | RLS solo por empresa, no por bodega (el diseño §13 decía por bodega): la suma nunca queda corta. Lo que se muestra se lee unido a `documentos` | Arquitecto y seguridad |
| Anular | La entrada y su devolución se anulan con `inventarios.recepciones.anular`, no con un permiso nuevo | Seguridad |
| Permiso de ver | Existe `inventarios.entradas-por-facturar.ver` (el diseño no lo tenía) | Seguridad |
| `movimientos.costo_estimado` | No se agrega: origen y tratamiento van en `entradas_por_facturar` | Arquitecto |
| Cabecera de la liga | `facturas_de_entradas` (cabecera) y `renglones_de_facturas_de_entradas` | Arquitecto |
| Contrapartida de la baja | La tabla de §7 (el diseño y el arquitecto la dejaban abierta) | Contador |
| Factura sin la marca de inventario | Se exige marcarla antes de ligar | Contador y arquitecto |
| Foto del vale | Se sube a la entrada ya guardada (no se sube suelta para ligarla después): no existen archivos huérfanos ni hay que reclamarlos. Al reemplazarla se conserva la anterior | Arquitecto (datos), con las reglas de seguridad |
| Orden de candados | El de §8, no el de §6 del diseño anterior | Arquitecto |

**Preguntas sin respuesta del representante.** Se usa la recomendación y se pueden cambiar: pagar antes de la factura
obliga a registrar el recibo; «falta el precio» bloquea el cierre del mes (B4); con régimen desconocido se guarda el costo
completo y se avisa; solo da de baja quien tenga el permiso; la foto no es obligatoria; «que ligue otra persona» nace
apagado; si factura otra razón social no se liga (un paso posterior, «Corregir proveedor», lo valida antes el contador);
«Recibir» con una entrada pendiente del mismo artículo avisa y pide confirmar con motivo «Es otra entrega» (B3).

## 3. Estimación del costo

**Costo estimado = lo que se espera pagar menos el IVA que de verdad se podrá acreditar.**

| Empresa | Proveedor | 40 sacos a Q280 con IVA |
|---|---|---|
| Con crédito (régimen general) | Régimen general | 10,000.00 (IVA esperado 1,200.00) |
| Con crédito | Pequeño contribuyente | 11,200.00 |
| Con crédito | Exento o sin inscripción | 11,200.00 |
| Con crédito | Sin datos fiscales | 11,200.00 y aviso |
| Sin crédito o sin datos fiscales | Cualquiera | 11,200.00 |

- **Combustible:** se quita el IDP, se divide entre 1.12 y se vuelve a sumar el IDP, con la tasa y la vigencia del Libro
  de compras. 10 galones a Q28 con IDP de Q1.30: IDP 13.00, base 238.39, IVA 28.61, costo 251.39.
- **Precio sin IVA escrito** (se desmarca «el precio incluye IVA»): con crédito, el costo es lo escrito; sin crédito, lo
  escrito más el IVA.
- **Precio propuesto**, en este orden: escrito; orden de compra (bloque C); última compra a ese proveedor; última compra
  del artículo; promedio. Lo propuesto sale del kardex y **ya es neto**: no se le quita IVA otra vez.
- **Sin ningún precio:** la entrada queda «falta el precio», sin movimientos. Nunca costo cero.
- Se guardan el régimen del proveedor, el de la empresa y el tratamiento usados. No se recalculan después.
- El IVA no acreditable va al costo. El IVA de lo no facturado es Q0.00 en libros; el «IVA que vendrá con la factura» se
  guarda aparte, sin partida.

El cálculo fiscal lo responde Libro de compras por el mediador (`libro-de-compras.datos_para_estimar_compra`): Inventarios
no importa su dominio.

## 4. Tablas (esquema `inventarios`)

### 4.1 `documentos`

Clases nuevas `entrada_por_facturar` (entrada) y `devolucion_por_facturar` (salida), fuera de `CLASES_DEL_LIBRO`.

| Columna nueva (todas nulas) | Uso |
|---|---|
| `proveedor_id`, `cuenta_id` | Llave compuesta a `terceros.proveedores (id, cuenta_id)`; la cuenta sale de la sesión |
| `numero_de_vale` | 1 a 60, sin espacios repetidos |
| `archivo_del_vale_id` | Llave a `core.archivos (id, empresa_id)`: la foto vigente |
| `clave_de_idempotencia`, `hash_del_contenido` | Doble toque o mala señal |

Se reutilizan `entregado_a` («quién lo recibió», o quién se llevó lo devuelto) y `soporte` (motivo de la devolución).

- `check`: `proveedor_id` solo y siempre en las dos clases; `cuenta_id` junto a él; vale y foto solo en la entrada; la
  devolución exige `documento_relacionado_id`; clave y hash juntos.
- Únicos parciales: vale por empresa y proveedor entre vigentes (sin distinguir mayúsculas); clave por empresa y usuario.
- Índice `(empresa_id, proveedor_id, fecha)` de las entradas vigentes.

### 4.2 `movimientos`

Solo cambia `movimientos_monto_de_nota`: también lo lleva una salida con `movimiento_de_origen_id` y sin línea del Libro.
La devolución baja la deuda por el costo **de la entrada**; el inventario, por lo que dé el método; la diferencia va a
costo de ventas.

### 4.3 Tablas nuevas de B2 (solo se agrega: sin `update` ni `delete`)

| Tabla | Columnas |
|---|---|
| `entradas_por_facturar` (1 a 1 con el movimiento) | `movimiento_id` (llave primaria), `origen_del_costo` (`escrito`, `orden`, `ultima_compra`, `promedio`), `monto_escrito`, `precio_con_iva`, `tratamiento_de_iva`, `regimen_del_proveedor`, `regimen_de_la_empresa`, `iva_estimado` |
| `renglones_sin_precio` | `documento_id`, `orden`, `articulo_id`, `lote_id`, `cantidad`, `cantidad_escrita`, `unidad_escrita_id`, `monto_escrito` nulo, `precio_con_iva`, `combustible_id` nulo, `galones` nulo |
| `fotos_reemplazadas_de_vales` | `documento_id`, `archivo_id`, `motivo` |

Todas con `empresa_id`, marcas, autoría, llaves compuestas y `politicaPorEmpresa()`.

### 4.4 Tablas de B3

| Tabla | Columnas |
|---|---|
| `facturas_de_entradas` | `id`, `documento_de_compra_id`, `fecha` (contable), `estado`, `motivo_de_la_diferencia`, anulación completa |
| `renglones_de_facturas_de_entradas` | `factura_de_entrada_id`, `movimiento_id`, `linea_de_documento_id`, `documento_de_compra_id`, `cantidad`, `costo_recibido`, `costo_facturado`, `documento_de_ajuste_id` nulo, `vigente`. `check`: `(costo_recibido = costo_facturado) = (documento_de_ajuste_id is null)` |
| `cierres_de_entradas_por_facturar` | `movimiento_id`, `cantidad`, `monto`, `motivo` (1 a 300), `soporte`, `clase_de_baja`, `fecha`, `documento_de_ajuste_id` (solo la bonificación), `vigente` y datos de deshacer |

Sin `delete`; solo se actualizan vigencia o estado, anulación y marcas.

## 5. Estados

La entrada usa el `estado` del documento (`vigente` o `anulado`). Lo demás se calcula:

| Situación | Cuándo | Paso |
|---|---|---|
| `falta_el_precio` | Vigente y sin movimientos | B2 |
| `por_facturar` | Queda algo pendiente | B2 |
| `devuelta` | Todo se devolvió | B2 |
| `anulada` | Documento anulado | B2 |
| `facturada`, `dada_de_baja` | Ligada o cerrada del todo | B3 |

`pendiente = cantidad − ligada − devuelta antes de la factura − dada de baja`.

## 6. Acciones y mensajes (B2)

Rutas bajo `/inventarios/entradas-por-facturar`.

| Acción | Ruta | Permiso |
|---|---|---|
| Lista y ficha | `GET /`, `GET /:id` | `.ver` |
| Proveedores y combustibles para anotar | `GET /opciones` | `.crear` |
| Me llegó | `POST /` | `.crear` |
| Completar el precio | `PUT /:id/precio` | `.crear` y `inventarios.costos.ver` |
| Devolver antes de la factura | `POST /:id/devoluciones` | `.devolver` |
| Subir o reemplazar la foto; verla | `POST /:id/foto` (el motivo del reemplazo va en `?motivo=`), `GET /:id/foto` | `.crear`; `.ver` con costos, o quien la subió |
| Anular | `POST /:id/anular`, `POST /inventarios/devoluciones-por-facturar/:id/anular` | `inventarios.recepciones.anular` |

Con el mes de la entrada ya cerrado todavía se puede devolver: la devolución tiene su propia fecha y solo ese mes debe
estar abierto. Completar el precio y anular sí exigen abierto el mes de la entrada. Un artículo con renglones anotados
sin precio no deja cambiar su unidad base ni si maneja lotes, igual que si tuviera movimientos.

| Caso | Mensaje |
|---|---|
| Siempre al anotar | «Pida la factura de esta entrega.» |
| Falta el precio | «Falta el precio: la mercadería no entra a la bodega hasta que alguien que vea costos lo escriba.» |
| Proveedor sin datos fiscales | «No se sabe el régimen del proveedor: el costo se estimó completo, sin descontar IVA. Complete sus datos fiscales.» |
| Empresa sin datos fiscales | «La empresa no tiene datos fiscales: el costo se estimó completo, sin descontar IVA.» |
| Vale repetido (409) | «Ya hay una entrada vigente con ese número de vale de este proveedor.» |
| Misma clave con otros datos (409) | «Esta entrada ya se guardó con otros datos. Revísela antes de anotarla de nuevo.» |
| Precio sin `costos.ver` (403) | «Su permiso no deja escribir precios: guarde sin precio.» |
| Devolver de más | «De esa entrada solo quedan N por facturar.» |
| Devolver sin precio | «A esta entrada le falta el precio y no ha entrado a la bodega: anúlela y anote lo que se quedó.» |
| Anular con devoluciones | «Tiene devoluciones vigentes: anúlelas primero.» |
| Foto repetida (aviso) | «Esta foto ya se usó en otro vale.» (sin nombrar la bodega) |
| Reemplazar la foto sin motivo | «Escriba por qué reemplaza la foto.» |

## 7. Ligar y dar de baja (B3)

- Mismo proveedor, documento vigente y en quetzales, línea marcada de inventario y en el puente.
- Se exige la **cantidad facturada**. Si es mayor que la recibida, se liga lo recibido y el resto queda en el puente hasta
  la nota de crédito: nunca es «costó más». Se muestra el precio que resulta; si pasa de 2 % o Q100 (lo menor), pide motivo.
- `costo_recibido` por acumulado, para cerrar al centavo. El ajuste es un `costo_adicional` o una `rebaja_de_costo`.
- Fecha de la liga y del ajuste: la más tardía entre factura y entrada; con el mes cerrado, el primer día abierto en
  Inventarios y Contabilidad. El plazo del crédito corre desde la factura, no desde la liga.
- Primero ensayo, después confirmar. Desligar pide motivo, revierte liga y ajuste, y se rechaza si el documento está
  autorizado o pagado, o si el recibo ligado ya tiene factura. La liga queda `vigente = false`.
- **A dónde va la diferencia:** en bodega, a Inventario; siembra abierta, Cultivo en proceso; siembra cerrada, Variación
  de producción; vendido, Costo de ventas; gasto, obra o retiro, la cuenta de la salida; de un año cerrado, la de este año.

| Baja (nunca automática; permiso, motivo y soporte) | Debe Por facturar / Haber |
|---|---|
| Bonificación de una compra | Inventario y lo ya salido: baja el costo |
| Regalo sin compra | Otros ingresos |
| Deuda perdonada o ya no exigible | Otros ingresos (el contador revisa su ISR) |
| Se anotó por error | No es baja: anular la entrada |
| Sí se debe, pero sin factura | No es baja: registrar el recibo |

No se da de baja con una factura pendiente del mismo proveedor sin resolver; quién puede hacerlo sobre lo propio sigue
`inventarios.ajustes.aprobar_lo_propio`.

**«No me van a dar factura»:** la pantalla pregunta «¿Cuánto va a pagar en total?» (no suma el IVA sola). Factura
especial solo a persona individual (con constancia de la negativa si está inscrita); en los demás casos, recibo sin FEL.
Aviso: «Sin factura no hay crédito de IVA y el gasto puede no rebajar el ISR. Pida la factura». Desde Q30,000 el pago va
por banco. **Los artículos de ley se cotejan antes de citarlos en pantalla.**

**Lecturas que B3 debe ampliar** (con las pruebas de FAC-LLEGA intactas): `documentosDeLaCompra`, `entradasDeLaFactura`,
`recibidoSql`, `entradasDevolvibles`, `QuitarRespaldo` y `fletes-de-la-factura` (excluir los ajustes de una liga), anular
rebaja o costo adicional (rechazar si es de una liga), `lecturas-de-libro-y-semestral`, los costos adicionales (flete
sobre una entrada por facturar), la bandeja «Por recibir» (409 `hay_entradas_sin_factura`) y el aviso de la entrada
manual («Si es de un proveedor y falta la factura, use Me llegó»).

## 8. Candados

1. Período y documento del Libro. 2. Línea del Libro. 3. Cierre de Inventarios y artículos, por id. 4. Bodega en conteo.
5. Documento de Cuentas por pagar. 6. Compras y Presupuesto. 7. Contabilidad (publicar al final).

En B2 toda acción sobre una entrada toma **primero la fila de su documento** (`for update`) y relee: así anular,
devolver y completar el precio no se cruzan. **Antes de B3 (paso B0):** `LineasDeCompraDrizzle.bloquear` toma el
documento antes que la línea, y FAC-LLEGA rebaja primero y publica después.

## 9. Contabilidad (B4)

| Hecho | Debe | Haber |
|---|---|---|
| Me llegó | Inventario | Por facturar |
| Factura en el Libro (como hoy) | Puente + IVA crédito | Proveedores y retenciones |
| Liga, por lo recibido | Por facturar | Puente |
| Costó más | Inventario + lo ya salido | Puente |
| Costó menos | Puente | Inventario + lo ya salido |
| Devolución antes de la factura | Por facturar | Inventario (la diferencia, costo de ventas) |

- Rol nuevo `mercaderia_recibida_por_facturar` (pasivo, por tercero). Si falta su cuenta, el hecho espera: no cae callado
  al puente. Evento nuevo `inventarios.entrada_facturada` (B3).
- B2 ya publica `inventarios.entrada_por_facturar_registrada` y `inventarios.devolucion_por_facturar`; B4 pone las reglas.
- Cierre de mes: bloquea «falta el precio»; avisa las entradas sin factura y su antigüedad; con saldo en el puente y
  entradas sin ligar del mismo proveedor, pide motivo. Cuadra por proveedor: entradas − devoluciones − ligas − bajas.
- Lista de fin de año en tres grupos: en bodega, en siembra o producción en proceso, y ya vendido o llevado a gasto. Solo
  lo tercero arriesga la deducción. No hay ajuste automático de ISR.

## 10. Permisos, auditoría y foto

| Permiso `inventarios.entradas-por-facturar.` | Módulo requerido | Al migrar lo recibe quien tiene |
|---|---|---|
| `ver` | — | `inventarios.recepciones.ver` |
| `crear`, `devolver` | `libro-de-compras` | `inventarios.recepciones.crear` |
| `ligar` (B3, y `costos.ver`) | `libro-de-compras` | `recepciones.crear`, `documentos.crear` y `costos.ver` |
| `dar-de-baja` (B3, y `costos.ver`) | `libro-de-compras` | Nadie (solo acceso total) |

- Cubre `core.rol_permisos` y `core.usuario_permisos`. Todo lo que escribe va en `soloEmpresa` (soporte no lo hace).
- Sin `inventarios.costos.ver` no se devuelven montos, ni en auditoría (`recursosSensibles`) ni en la foto del vale.
- La entrada exige bodega; una bodega ajena responde «no encontrado». El buscador de proveedores da solo id y nombre.
- Se audita anular, devolver, adjuntar la foto, ligar, desligar y dar de baja.
- Libro de compras y Terceros no se apagan mientras haya entradas por facturar
  (`inventarios.entradas_por_facturar_pendientes`, `security definer` que solo cuenta).

## 11. Casos con cifras (pruebas obligatorias)

| # | Caso | Resultado | Paso |
|---|---|---|---|
| 1 | Las cinco filas de §3 | 10,000 / 11,200 / 11,200 / 11,200 / 11,200 | B2 |
| 2 | Diésel: 10 galones a Q28, IDP Q1.30 | IDP 13.00; base 238.39; IVA 28.61; costo 251.39 | B2 |
| 3 | «Me llegó» sin factura | IVA crédito 0.00; por facturar 10,000 | B2 |
| 4 | Factura a 255, 30 de 40 en siembra | Inventario +50, siembra +150; puente y por facturar en 0 | B3 |
| 5 | Igual, con los 30 vendidos | Inventario +50, costo de ventas +150 | B3 |
| 6 | Factura a 245 | Inventario −50, salido −150 | B3 |
| 7 | Sin crédito: estimado 11,200, factura 11,424 | +224: bodega 56, salido 168 | B3 |
| 8 | Estimó con crédito, factura un pequeño contribuyente por 11,200 | +1,200: 300 y 900 | B3 |
| 9 | Estimó sin crédito, la factura trae IVA, total 11,200 | −1,200: 300 y 900; IVA 1,200 | B3 |
| 10 | 25 a 255 y 15 a 245, todo en bodega | Ligas 6,250 y 3,750; ajustes +125 y −75; inventario 10,050 | B3 |
| 11 | Vales de 10 a 250 y 20 a 252, una factura de 30 a 251 | Liga 7,540; ajustes +10 y −20; costo 7,530 | B3 |
| 12 | Llegan 38, facturan 40 a 255 | Liga 9,500; ajuste 190; 510 en el puente | B3 |
| 13 | 3 por Q89.29, ligada de una en una | 29.76, 29.76 y 29.77 | B3 (B2 lo cumple al devolver) |
| 14 | Hay 10 a 240, llegan 40 a 250, se devuelven 5 | Por facturar 8,750; quedan 45 por 11,150 | B2 |
| 15 | 40 recibidos, 5 devueltos, factura de 35 a 255 | Factura 9,996; liga 8,750; ajuste 175 | B3 |
| 16 | Lo mismo, pero facturan 40 | 1,275 en el puente; nota de crédito de 1,428 lo deja en 0 | B3 |
| 17 | Recibo por 11,200 | Ajuste +1,200 (300 y 900); IVA 0 | B3 |
| 18 | Tras el 17 llega la factura (FAC-LLEGA) | −1,200; IVA 1,200; bodega 2,500, siembra 7,500. Igual que ligar la factura | B3 |
| 19 | Recibo por 10,000 | Ajuste 0 | B3 |
| 20 | Factura especial por 11,200 | IVA retenido 1,200; ISR 500; se pagan 9,500 | B3 |
| 21 | Baja de 2 sacos (500), 10 de 40 en bodega | Bonificación: −125 y −375. Regalo: otros ingresos 500 | B3 |
| 22 | 10-dic llegan 40: 12 vendidos, 18 en siembra, 10 en bodega | Al 31-dic: 3,000 vendido, 4,500 en proceso, 2,500 en bodega | B5 |
| 23 | La 22 se factura el 15-ene a 255 | Enero: +50, +90, +60. Diciembre no cambia | B4 |
| 24 | Entrega 28-ene; factura 30-ene conocida en febrero, enero cerrado | Liga y ajuste el 1-feb | B4 |
| 25 | Desligar los casos 4, 6 y 17 | Vuelven los saldos de la entrada | B3 |
| 26 | Dos conexiones sobre la misma entrada o línea | Una falla; nunca más de lo recibido | B2 y B3 |

Además (seguridad): aislamiento entre empresas, cuentas y bodegas; sin `costos.ver`, ningún monto; doble envío, una sola
entrada; soporte no escribe; me llegó → recibo → factura → anular la factura cuadra.

## 12. Pantallas y reportes (B5)

«Me llegó» a 390 px (proveedor, producto, cantidad y foto; precio opcional), lista con señales (sin foto, sin vale, foto
repetida, falta el precio, fecha atrasada, misma persona, días sin factura), completar precio, devolver, «¿De qué entrada
es?» en la factura, y los reportes «Recibido sin factura a una fecha» y «Consumido sin factura al 31 de diciembre».
Las pantallas de campo pasan por `agronomo-guatemala`. Con Libro de compras apagado no se ofrece ni se nombra.

## 13. Pasos

| # | Paso | Estado |
|---|---|---|
| B0 | Orden de candados en `bloquear` y en FAC-LLEGA, con prueba de dos conexiones | **Hecho** (con B3) |
| B1 (`MLL-B1`) | Este diseño | **Hecho** |
| B2 (`MLL-B2`) | Servidor: tablas, permisos, estimación, anotar, completar precio, foto, devolver y anular | **Hecho** |
| B3 (`MLL-B3`) | Servidor: lecturas de §7, ligar, desligar, capacidad de línea, ajuste y baja | **Hecho** |
| B3R (`MLL-B3R`) | Ninguna orden sobre lo recibido sin factura cambia un mes cerrado | **Hecho** |
| B4 (`MLL-B4`) | Contabilidad: rol, reglas, cuadre y cierre | **Hecho** |
| B5 (`MLL-B5`) | Pantallas y reportes | **Hecho** (falta que lo vea `agronomo-guatemala`) |

### 13.1 Lo decidido al programar B2 (29-12-2026)

- Migraciones `inventarios` 0046 (esquema) y 0047 (permisos y función de pendientes).
- La foto se sube con `POST`, como las demás subidas; la subida no admite campos, así que el motivo va en la dirección.
- La clave de idempotencia toma un candado antes de buscar: dos toques a la vez dejan una sola entrada.
- Un precio propuesto que daría costo cero cuenta como «sin precio».
- Cada tramo devuelto quita de la deuda la parte proporcional del costo de la entrada y el último toma los centavos; se
  guarda en `movimientos.monto_de_nota`.
- Las clases nuevas tienen nombre en el kardex, pero no se ofrecen en el filtro de movimientos hasta que haya pantallas.

**Pendiente.** B2 no tiene partidas: con Contabilidad no se usa hasta B4. La migración de permisos no tiene prueba
propia. La devolución no guarda foto. Las pantallas son de B5.

### 13.2 Lo decidido al programar B3 (29-12-2026)

- Migraciones `inventarios` 0048 (tablas) y 0049 (permiso `ligar`, auditoría permanente de las bajas y función de
  pendientes).

| Acción | Ruta (bajo `/inventarios/entradas-por-facturar`) | Permiso |
|---|---|---|
| Ligar (con `?ensayo=true` no guarda) | `POST /ligas` | `.ligar` y `inventarios.costos.ver` |
| Desligar | `POST /ligas/:ligaId/anular` | `.ligar` |
| Dar de baja; deshacerla | `POST /:id/bajas`, `POST /bajas/:bajaId/anular` | `.dar-de-baja` (dar de baja pide además costos) |
| «No me van a dar factura» | `GET /:id/sin-factura?total=` | `.crear` |

- Cada línea dice su **cantidad facturada** y cubre entradas de un solo producto. Cada tramo con diferencia tiene su
  propio costo adicional o rebaja, que solo se deshace desligando.
- El motivo se pide si la diferencia de la línea pasa de Q1 y de lo menor entre 2 % y Q100, para arriba o para abajo.
- Lo «ya salido» del ensayo incluye las salidas que se recalculan (las del mismo día o posteriores).
- Desligar exige abierto el mes de la liga; lo impide Cuentas por pagar (autorizado o pagado) por el aviso
  `inventarios.liga_por_deshacer`, la factura de un recibo ligado y una nota de crédito sobre lo ligado.
- La bonificación baja el costo con una rebaja propia de Inventarios (no publica `costo_ajustado`). «Lo propio» sigue
  las reglas de los ajustes: con aprobación exigida y sin `aprobar_lo_propio`, quien anotó no da de baja.
- Variable nueva `inventarios.entradas_por_facturar.liga_otra_persona` (empresa, auditada, apagada).
- «Recibir» con mercadería sin factura del mismo proveedor y artículo responde 409 `hay_entradas_sin_factura` hasta que
  se manda `motivoDeOtraEntrega`, que queda en las observaciones. El aviso de la entrada manual solo aparece si la
  empresa ya usa «Me llegó».
- Eventos nuevos para B4: `inventarios.entrada_facturada`, `inventarios.entrada_desligada`,
  `inventarios.baja_por_facturar` e `inventarios.baja_por_facturar_deshecha`.
- B0: `bloquear` toma el documento del Libro (`for share`) antes que la línea; FAC-LLEGA rebaja y después publica.

**Correcciones de la revisión de B3.**

- Lo devuelto antes de la factura no se compra: no absorbe ningún reparto posterior de su entrada (liga, bonificación,
  rebaja del IVA ni flete), con promedio o PEPS.
  El reparto ya la descuenta si es del mismo día o estaba anotada antes que la liga. Con promedio sale primero de lo
  que queda de su propia entrada, sin tocar a las demás; solo el faltante se toma del resto, en proporción.
- Devolver con nota de crédito algo ligado sale de la bodega a lo que cobró la factura, y eso es lo que aplica de la nota.
- Una rebaja con nota une las dos líneas que ligan una misma entrada.
- Ligar revisa, ya con los candados, que el documento no esté anulado.
- La liga a un recibo hecha **después** de su factura sí se deshace; la anterior sigue pidiendo anular la factura.
- Ligar y dar de baja exigen `claveDeIdempotencia` (migración 0050): repetir el envío no hace nada; la misma clave con
  otros datos responde 409. Cada envío nuevo lleva clave nueva, también al volver a ligar lo desligado (B5).
- Límite conocido: si entre la devolución sin factura y la liga hay un cambio de método de costeo, el reparto entre
  bodega y salidas es aproximado.

**Pendiente.** Sin partidas hasta B4. **B4 debe cuidar no contar dos veces:** la diferencia de la liga llega en
`costo_ajustado` y la parte ya salida puede llegar en `costo_recalculado` (igual que un flete); la bonificación trae su
desglose en `baja_por_facturar` y sus salidas también publican `costo_recalculado`. Las pantallas son de B5 (incluida la
lista de recepciones de una factura, que todavía no enseña lo ligado). La migración del permiso `ligar` no combina
permisos de rol con permisos directos y no tiene prueba propia.

### 13.3 Lo decidido en B3R: los meses cerrados (29-12-2026)

El reparto descuenta devoluciones de fechas posteriores, así que anular una de ellas cambiaba el mes de la liga aunque
estuviera cerrado. Decisión del coordinador: rechazar y decir qué hacer (no cambiar la fecha de la liga).

- La guardia es general (`aplicacion/kardex/guardia-de-cierres.ts`) y la llevan todas las órdenes de «Me llegó»: anotar,
  completar precio, devolver, anular, ligar (también el ensayo), desligar, dar de baja y deshacerla.
- Antes de escribir, el recálculo revisa todo lo ya registrado que cambiaría (costo, saldo o lo enviado a resultados).
  Si algo es de un mes cerrado en Inventarios o en Contabilidad, responde 422 `mes_cerrado` y no queda nada.
- El mensaje nombra el mes, dónde está cerrado y pide reabrirlo (en definitivo, consultar al contador). Al anular una
  devolución agrega que, si la mercadería regresó, se anote como entrada nueva en un mes abierto.
- Cuenta también un reparto que solo cambia a qué salidas fue, aunque su total quede igual.
- El cambio de método de costeo no lleva la guardia: cada reparto descuenta lo devuelto en tramos posteriores, así que
  lo anterior al cambio queda igual que sin él.
- Las demás órdenes del inventario no llevan la guardia y hacen lo mismo que antes. Sin migración ni permisos nuevos.

**Pendiente.** B5 debe mostrar el mensaje tal como llega. Con el mes cerrado en definitivo, la devolución que su reparto
ya descontó no se puede anular.

### 13.4 Lo decidido al programar B4 (29-12-2026)

- Migraciones `contabilidad` 0049 (el check de roles admite `mercaderia_recibida_por_facturar`) e `inventarios` 0051
  (función `inventarios.por_facturar_al(fecha)`: lee lo por facturar de todas las bodegas de la empresa de la
  transacción; sin ella, el cuadre de quien no ve una bodega saldría con diferencias que no existen).
- El rol es de auxiliar por proveedor, pide el Libro de compras activo y solo admite cuentas por pagar. La plantilla
  sugiere la cuenta 2.1.26 «Mercadería recibida por facturar» (rubro Proveedores). Sin cuenta, el hecho espera: nunca
  cae a la puente.
- Ligar pasa a la puente solo el costo recibido. La diferencia de precio ya llega por `costo_ajustado` y
  `costo_recalculado`; no se cuenta dos veces. Desligar cancela esa partida.
- La baja por bonificación lleva el reparto del costo en su evento (`ajuste`) y su partida tiene el origen de la rebaja:
  deshacerla la cancela la anulación de la rebaja. Regalo y deuda perdonada van a «Otros ingresos».
- Eventos en versión 1: los de «Me llegó» que se registraron antes de B4 se asientan igual al reprocesar, salvo una
  bonificación anterior, que no llevaba el reparto y se asentaría como otro ingreso. La rama no está en `main` y no hay
  datos reales.
- Cierre de Contabilidad: avisa lo que sigue sin factura (con la antigüedad) y lo anotado sin precio; si además la puente
  de un proveedor de esas entradas tiene saldo, pide motivo. Para eso los avisos de un módulo ganaron un nivel
  (`aviso` o `pide_motivo`).
- «Falta el precio» bloquea el cierre del mes de **Inventarios**; Contabilidad no tiene nivel que bloquee y solo lo avisa.
- El cuadre compara por proveedor: entradas menos devoluciones, ligas y bajas a la fecha de corte.
- Quien no anota nada no ve saldo, hallazgo ni cuenta nueva exigida.
- Pendiente para B5: pantallas, y el reporte de cierre de año en tres grupos (vendido, en proceso y en bodega, caso 22).

### 13.5 Lo decidido al programar B5 (31-12-2026)

- Menú «Me llegó» (Inventarios, operación) y su lista «Llegó sin factura». Sin Libro de compras no existen ni el menú,
  ni las pantallas, ni los dos reportes («Recibido sin factura» y «Consumido sin factura al 31 de diciembre»).
- Anotar pide proveedor, bodega (puesta sola si hay una), producto, cantidad y, aparte, la foto. Fecha y quién recibió
  vienen puestos; el precio va plegado y solo con `inventarios.costos.ver`. La foto se sube al guardar la entrada.
- Antes de guardar se confirma con proveedor, producto, cantidad con su unidad y bodega.
- Completar el precio conserva el «incluye IVA», el combustible y los galones ya dichos (la entrada ahora los devuelve).
- «No me van a dar factura» pregunta el total a pagar; la respuesta y sus avisos son del servidor.
- «¿De qué entrada es?» se ofrece en «Por recibir», en la tarjeta de la factura de un proveedor con algo pendiente.
  Ligar hace primero el ensayo y dice el precio por unidad anotado y el que deja la factura.
- Lo ligado sale entre lo que se puede devolver con la nota de crédito (`GET /inventarios/recepciones` de la factura).
- La ficha muestra el costo de cada línea, y si es estimado y con qué, solo con `costos.ver`.
- Sin migraciones ni permisos nuevos. Al traer lo de `main`, las migraciones de «Me llegó» se renumeraron (las cifras de
  arriba ya son las nuevas) y la liga reconoce la factura de varios recibos.

**Pendiente.** Revisión de campo de `agronomo-guatemala`. La ficha de la factura en el Libro de compras no ofrece ligar:
solo «Por recibir». El aviso de «Por recibir» empareja por nombre del proveedor (el servidor revisa por su id al ligar).
«Ver la foto» aparece a quien no ve costos aunque no la haya subido, y el servidor la niega con su mensaje. No se probó
en el navegador con un usuario de permisos recortados. Una base de desarrollo que ya tuviera aplicadas las migraciones
con los números viejos hay que crearla de nuevo.

### 13.6 Ajustes del agrónomo (31-12-2026)

Los diez cambios necesarios del dictamen de campo; los opcionales no se hicieron.

- **Unidades:** además de la base y los empaques del artículo se ofrecen las de su misma magnitud (quintal, kilo, litro),
  con `GET /inventarios/articulos/:id/unidades-equivalentes` (`articulos.ver`). Sirve también a entradas, recepciones,
  ajustes y saldos iniciales.
- **Lo anotado se muestra como se escribió:** «20.00 qq (2,000.00 Libra)»; devolver y «No se va a pagar» se piden en esa
  unidad.
- **Lote nuevo** al anotar («Es un lote nuevo», lote de la etiqueta y vencimiento), como en «Por recibir».
- **«Dar de baja» se llama «No se va a pagar»** y el estado, «No se paga». Permisos, rutas y tablas no cambian.
- Aviso de «falta el precio», resumen con la bodega y un producto por renglón, «Total de este producto (Q)», instrucciones
  para la factura, proveedor que no aparece y las palabras del dictamen.

**Pendiente.** Que el `representante-del-usuario` confirme «No se va a pagar» (el agrónomo lo recomienda) y si un insumo
sin precio puede salir de bodega (recomienda que no). Que `contador-guatemala` diga si el aviso «Sin factura no hay
crédito de IVA…» aplica cuando se recomienda factura especial.
