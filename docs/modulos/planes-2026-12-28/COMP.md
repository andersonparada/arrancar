# COMP: compensar lo que se debe con lo que nos deben (diseño, 28-12-2026)

Las revisiones corrigen al diseño; se programa con ellas aplicadas.

## Contador

**Veredicto: correcto con ajustes.** La partida cuadra y el IVA no cambia. Los hallazgos 1 a 6 se corrigen antes de programar.
Marcas: [L] ley, leída en fuente secundaria (no pude abrir los PDF oficiales); [P] práctica; [O] opinión; [C] leído en el código; [PC] por confirmar.

| # | Hallazgo | Corrección |
|---|---|---|
| 1 | **La escritura pública no depende claramente de Q30,000.** El último párrafo del art. 20 del Decreto 20-2006 pide escritura para la permuta, el mutuo no dinerario «u otra clase de actos o contratos» pagados sin efectivo, banco ni tarjeta, y no menciona monto [L, F1]. Un tributarista incluye ahí la compensación de deudas entre compañías [F2]. No hallé criterio de la SAT sobre compensación simple: es riesgo alto, no certeza. | Con efecto fiscal, nota breve en **toda** compensación y aviso fuerte desde el umbral. No escribir en pantalla ni en la ayuda que por debajo de Q30,000 no hay riesgo. |
| 2 | **No se guarda qué respaldo hay.** `referencia_del_acuerdo` no distingue una liquidación simple de una escritura, y `bloquear` frenaría incluso a quien ya la tiene. | Columna `tipo_de_respaldo`: `liquidacion_firmada`, `escritura_publica`, `contrato_de_cuenta_corriente`; con número y fecha si es escritura o contrato. Con escritura no avisa ni bloquea. Con cuenta corriente sí avisa: la SAT pide contrato y al menos una liquidación anual [F1], y suele exigir que conste en escritura [F3]. |
| 3 | **El texto del aviso falla.** «Este mes ya suma…» es falso si lo dispara un solo documento grande. «Gasto y crédito» es falso si solo se pierde uno. | Armarlo con el motivo y el `efecto` que devuelve la evaluación (texto abajo). Si faltan datos fiscales, conservar además el aviso de completarlos. |
| 4 | **El reporte de bancarización no la vería.** R9 filtra `forma = 'efectivo'` [C: `bancarizacion-del-reporte.drizzle.ts:57,71,160`]. Un pago posterior del mes también puede llevar al umbral una compensación ya hecha. | Incluir en R9 las compensaciones sin escritura, en columna aparte del efectivo. Guardar siempre `suma_del_mes`. Agregarlo a la sección 3 y a COMP-2. |
| 5 | **Retención que aún no se informa.** El tope solo resta la ya informada. Si se compensa el total y luego llega la constancia, queda un saldo a favor del cliente. Compensar también es pagar: puede tocar retener aunque no haya dinero [O]. | Si el cliente es agente de retención y el documento no tiene ninguna, preguntar «¿Le van a retener?»: registrar la retención, dejar ese saldo libre o confirmar que no. Lo mismo por pagar, si la empresa es agente y falta la constancia. |
| 6 | **Anular por un solo lado no revive la deuda ante la otra parte.** Lo firmado obliga a ambos [O]. | Pedir en la anulación `referencia_de_anulacion` (acuerdo de ambos) o marcar «error de registro, no se llegó a firmar». Si hubo escritura, avisar que consulte al notario. |
| 7 | **Compensación legal o por acuerdo.** El art. 1469 del Código Civil exige deudas recíprocas y por derecho propio [L]. Que sean líquidas y exigibles viene en los artículos siguientes [PC]. | Tratarla siempre como acuerdo firmado, vencida o no. La liquidación lleva NIT, documentos, saldos antes y después, retenciones, fecha y firma de quien represente a cada parte. |
| 8 | **La otra parte corre el mismo riesgo** por lo que nos compró; el aviso solo mira nuestro lado. | Leyenda en la impresión: «Cada parte debe confirmar con su contador el respaldo fiscal». |

**IVA e ISR (correcto):** compensar no crea ni rebaja IVA, no lleva factura ni nota de crédito y no cambia el ingreso. Cada factura va por su total y en su mes. El riesgo es perder el crédito fiscal y la deducción de la **compra**.

**Ejemplo que cuadra** (IVA general; cliente exportador que retiene 65 % del IVA)
| Hecho | Debe | Haber |
|---|---|---|
| Compra | Gasto o inventario 10,562.50; IVA crédito 1,267.50 | Proveedores 11,830.00 |
| Venta | Clientes 16,800.00 | Ventas 15,000.00; IVA débito 1,800.00 |
| Retención | IVA retenido 1,170.00 | Clientes 1,170.00 |
| **Compensación** | **Proveedores 11,830.00** | **Clientes 11,830.00** |
| Cobro del resto | Bancos 3,800.00 | Clientes 3,800.00 |

Suman **45,430.00** por lado; Clientes y Proveedores quedan en 0. Sin retención, al banco entran 4,970.00. La sección 8 debe mostrar la partida de la retención: hoy solo da el neto.
**Texto del aviso:** «{Lo pagado a X en el mes llega a Q… | El documento N es de Q… o más}. Compensar no es pagar por banco. Sin escritura pública, la SAT podría rechazar {el gasto | el crédito del IVA | ambos}. Consulte a su contador antes de firmar, o páguense por banco».

**Respuestas.** (1) Sí cuenta en la suma del mes, antes de retenciones; el texto, con el cambio de arriba. (2) La firma prueba el acuerdo, pero **no basta** como respaldo fiscal seguro: recomendar escritura **antes** de compensar [F1] o, más simple, dos transferencias cruzadas reales [O]. (3) Sí, con fecha de hoy y sin tocar el mes original; si es de un año ya cerrado, avisar al contador para que valore si es corrección de error (NIIF para las PYMES, sección 10) [P].
**Para el representante:** ¿`tipo_de_respaldo` obligatorio? Recomiendo que sí, con «liquidación firmada» de fábrica. Mantener `avisar` de fábrica es aceptable.
**Fuentes:** F1 [Vesco, Criterio SAT 5-2021 y art. 20](https://vescco.tax/blog/criterio-sat-guatemala-5-2021/); F2 [Prensa Libre, O. Chile Monroy, 1-7-2016](https://www.prensalibre.com/?p=328341); F3 [Consortium, bancarización](https://consortiumlegal.com/2022/06/02/guatemala-bancarizacion-en-materia-tributaria-aspectos-probatorios/); art. 1469: [Camjol](https://camjol.info/index.php/DERECHO/article/download/13203/15317/47709) (solo extracto). Antes de fijar el texto, cotejar el art. 20 vigente y los arts. 1469 y siguientes en la publicación oficial.

## Seguridad

**Veredicto: aprobar con correcciones; 1 a 5 antes de programar.** Solo leí código: no corrí pruebas ni consulté la base. Rutas desde `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`.

| # | Gravedad | Hallazgo y escenario | Corrección |
|---|---|---|---|
| 1 | Alta | **Dos personas (§14.5).** «Aquí no hay banco» no se sostiene: CxP depende de Bancos (`cuentas-por-pagar/modulo.ts:45`) y `bancos.evaluar_aprobacion` acepta preguntas sin cuenta (`core/contratos/bancos.contratos.ts:257-269`). Quien autoriza una compra inflada, y no podría pagarla, la compensaría contra su propia deuda. | Pasar por `RevisorDeAutorizador` (tipo `nota_de_debito`, sin cuenta) en la orden de CxP. Sin aprobación configurada se sigue permitiendo: la finca pequeña no se traba. En ambos casos, los dos nombres en la ficha. |
| 2 | Alta | **Permisos (§10).** El mediador no los revisa. Con solo `compensaciones.crear` se pagaría a un proveedor, y la propuesta mostraría deudas que hoy piden `cuentas-por-pagar.pagos.ver` (`pagos.rutas.ts:60-81`). | Obligatorio, no recomendado: al crear, además `pagos.emitir` y `cobros.crear`; al anular, `pagos.anular` y `cobros.anular`; la propuesta, `compensaciones.crear`, `pagos.ver` y `documentos.ver` de CxC. Todo en la ruta, con una prueba por permiso ausente. |
| 3 | Alta | **Anular la contraseña creada (§7) puede soltar documentos ajenos.** Una contraseña con pagos se puede ampliar (`agregar-documentos-a-contrasena.ts`). Si alguien le sumó facturas o la imprimió, anular la compensación las saca de un papel ya entregado. | Anularla solo si conserva exactamente los documentos de la compensación, no se imprimió y no tiene pagos vigentes. Si no, dejarla vigente y avisar. Auditar en `cuentas-por-pagar.contrasenas`. |
| 4 | Alta | **El rastro de renglones no es estable (§2).** (a) `aplicaciones_de_pagos` se borra en cascada con el cargo (`aplicaciones-de-pagos.llaves.ts:19-23`), posible cuando el pago ya está anulado. (b) El traslado deja la fila vieja no vigente y crea otra (`traslados-de-deuda.drizzle.ts:78-86`); al anular, ambas quedan no vigentes y el renglón saldría doble. | Tabla de solo agregar `compensaciones_renglones`: lado, id, etiqueta, monto y saldo anterior, con RLS por empresa y sin llave en cascada al cargo. La impresión y la ficha leen de ahí; los saldos, de las aplicaciones. |
| 5 | Alta | **La fila se puede alterar.** `solo_se_anula` solo cuida `estado` y `anotar_una_sola_vez` solo las columnas que recibe. `politicaPorEmpresa()` es `for all`: permite cambiar el monto, el pago o el acuerdo, y borrar. | Disparador `core.proteger_columnas` para todo salvo anulación, archivo y marcas; `anotar_una_sola_vez` con `motivo_de_anulacion` (como la 0041) y `archivo_id`. Políticas separadas de leer, crear y cambiar, sin `delete`. Proteger también `cobros.forma`: en `pagos` ya está (CxP 0022), en `cobros` no. |
| 6 | Media | **Rechazar la media anulación caso por caso deja huecos.** `AnuladorDelPago` lo usan tres casos de uso y `retirarAplicacion`, dos. | Guardas en el punto común: una `ReglaDePago` en las listas de anular y de reaplicar, otra en saldar diferencias, y el rechazo dentro de `retirarAplicacion`. Solo la orden de COMP usa listas sin esa regla. |
| 7 | Media | **Carrera al anular la factura (§3).** `anular-por-aviso.ts` bloquea primero los cobros existentes. Una compensación confirmada después de ese paso no estaría en la lista bloqueada. | Revisar la compensación vigente con el cargo ya bloqueado y antes de soltar nada. Probar las dos operaciones a la vez en ambos órdenes. |
| 8 | Media | **El umbral con `bloquear` se puede saltar en paralelo.** Solo el efectivo toma el turno del proveedor; `registrar-pago.ts` (cheque, nota, tarjeta) no. Un cheque y una compensación simultáneos no se ven. | Tomar el mismo turno en todo pago que suma al mes, antes de contraseñas y cargos, revisando el orden con Bancos. Si no se hace, declararlo como límite. |
| 9 | Media | **La fecha pasada queda a elección.** Permite mover la compensación a otro mes para no llegar al umbral. | Con fecha de otro mes, pedir motivo y guardarlo; mostrar «registrada el» junto a la fecha. Contabilidad decide el mes cerrado antes de unir. |
| 10 | Media | **Idempotencia (§4.1).** «Devuelve la misma» no dice qué pasa si ya fue anulada: el usuario creería que quedó hecha. | Rechazar como `PagoRepetidoYaAnulado`. Turno por empresa y clave, como `reservarClave`; huella del contenido completo, sin permisos ni confirmaciones. |
| 11 | Media | **Auditoría incompleta (§7).** Falta el rastro de cada mitad y quién puede leer lo anterior. | Auditar también el cobro y el pago, con el número de la compensación en el motivo. Declarar el recurso en `recursosSensibles` con `compensaciones.ver`. |
| 12 | Media | **Archivo del acuerdo sin reglas.** | Copiar castigos (`castigos.rutas.ts`): subir con `.crear` y `limitarSubidas`, abrir con `.ver`, siempre por el gestor de `core/archivos`. No reemplazarlo sin rastro. |
| 13 | Baja | **Soporte.** Un permiso de escritura sin clasificar hace fallar `permisos-de-soporte.prueba.ts`. | `compensaciones: ['crear', 'anular']` en `soloEmpresa`. |

**Bien resuelto:** RLS por empresa con llaves compuestas y mismo tercero garantizado por la base; sentido de las llaves; CxP antes que CxC; una sola transacción con su evento.
**Al representante:** ¿acepta 1 (otra persona solo si Bancos ya pide aprobación) y 9 (motivo con fecha de otro mes)? Recomiendo sí a ambas.
**Fuentes:** código citado. Marco (de memoria, sin consultar en línea): OWASP A01, CWE-862 (2), CWE-841 (1 y 6), CWE-362 (7 y 8).


## Diseño

# COMP: compensar lo que se le debe a una persona o empresa con lo que ella debe. Diseño definitivo

Manda `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/docs/modulos/planes-2026-12-28/SIEMBRA-FINANCIADA.md:36-41,201-217`. Rutas citadas desde `/home/aparada/proyectos/arrancar/.claude/worktrees/union-c/servidor/src/modulos/`. CxC = `cuentas-por-cobrar`; CxP = `cuentas-por-pagar`. Solo leí código: no corrí pruebas ni consulté la base. Lo no comprobado dice «por comprobar».

## 1. Qué es y qué se corrige
Una compensación baja a la vez cargos por cobrar y cargos por pagar **del mismo tercero**, por el mismo monto y sin mover dinero. Vive en CxC y usa CxP. Por dentro crea un cobro y un pago con forma `compensacion`, así los saldos y estados de cuenta existentes siguen valiendo. No depende del rubro ni del régimen.
Correcciones a lo escrito antes:
1. **Las llaves van de la compensación hacia el cobro y el pago, nunca al revés.** CxC ya usa tablas de CxP (`cuentas-por-cobrar/modulo.ts:58`) y CxP no usa las de CxC (`cuentas-por-pagar/modulo.ts:45`); `pagos.compensacion_id` haría un círculo. Precedente: `cuentas-por-cobrar/infraestructura/persistencia/salidas-de-valores.tablas.ts:69-71`.
2. **El umbral es `libro-de-compras.bancarizacion.umbral`** (30000, solo nivel instalación; `libro-de-compras/configuracion.ts:154-164`), no `cuentas-por-pagar.bancarizacion.umbral`.
3. **Un solo evento contable.** Los de cobro y pago sueltos darían dos medias partidas y un correo de «pago» al proveedor (`cuentas-por-pagar/composicion/avisos-de-pago.ts:55`).

## 2. Tablas
**Nueva `cuentas_por_cobrar.compensaciones`** (migración CxC 0050; la última es la 0049)

| Columna | Tipo | Nula | Nota |
|---|---|---|---|
| id | uuid | no | llave primaria |
| empresa_id, cuenta_id | uuid | no | fk compuesta a `core.empresas(id, cuenta_id)`, como `cobros.llaves.ts:16-20` |
| tercero_id, cliente_id, proveedor_id | uuid | no | ver llaves |
| numero, anio_de_numero | integer | no | único por empresa; correlativo `cuentas-por-cobrar.compensaciones` |
| fecha | date | no | |
| monto | numeric(14,2) | no | > 0 |
| moneda, tipo_de_cambio | como `cobros` | no | solo GTQ en v1 |
| referencia_del_acuerdo | text | no | 1 a 100: número de acuerdo o liquidación |
| observaciones | text | sí | hasta 500 |
| archivo_id | uuid | sí | fk `(archivo_id, empresa_id)` a `core.archivos`, como `castigos.tablas.ts:53-55` |
| cobro_id, pago_id | uuid | no | un solo uso cada uno |
| contrasena_creada_id | uuid | sí | solo si la contraseña la creó la compensación |
| aviso_del_umbral | text | sí | `avisar` o `bloquear`: lo que resultó al registrar |
| suma_del_mes | numeric(14,2) | sí | total del mes con esta compensación; nula si no hubo aviso |
| clave_de_idempotencia, hash_del_contenido | como `cobros` | no | clave única por empresa |
| estado | text | no | `vigente` o `anulado` |
| fecha_de_anulacion, anulado_en, anulado_por, motivo_de_anulacion | date, timestamptz, uuid, text | sí | las cuatro juntas y solo si está anulada; fecha ≥ `fecha` |
| marcas de tiempo y autoría | comunes | | |

- **Llaves:** `(cobro_id, empresa_id, cliente_id)` → `cobros_id_cliente_unico` (`cobros.llaves.ts:92`); `(pago_id, empresa_id, proveedor_id)` → `pagos_id_proveedor_unico` (`cuentas-por-pagar/infraestructura/persistencia/pagos.tablas.ts:115-116`); `(contrasena_creada_id, empresa_id, proveedor_id)` → contraseñas.
- **Mismo tercero garantizado por la base:** `(cliente_id, cuenta_id, tercero_id)` y `(proveedor_id, cuenta_id, tercero_id)`. Requieren dos únicos nuevos en `terceros.clientes` y `terceros.proveedores` (Terceros 0012). No pueden fallar con datos existentes: `id` ya es único. Hoy solo hay `(id, cuenta_id)` (`clientes.tablas.ts:26`, `proveedores.tablas.ts:46`).
- **Índices:** `(empresa_id, fecha desc)`, uno por cada llave foránea; parciales en contraseña y archivo.
- **RLS:** `politicaPorEmpresa()`. Sin alcance por registro.
- **Disparadores:** `solo_se_anula` y `anotar_una_sola_vez`, que ya existen (`cuentas-por-cobrar/migraciones/0040*.sql:2-24`).
- **Los renglones no se repiten:** se leen de `aplicaciones_de_cobros` y `aplicaciones_de_pagos` por `cobro_id` y `pago_id`. Así sobrevive el traslado de un recibo de control a su factura, que copia la aplicación con el mismo cobro (`traslados-de-deuda.drizzle.ts:78-86`).
- La igualdad compensación = cobro = pago la exige el dominio y la cubre una prueba.

**`cobros` (misma 0050):** sumar `compensacion` a las formas (`cobros.restricciones.ts:5-14`) y a las que no llevan recibo numerado (l.118-121). Usa `CORRELATIVO_DE_COBROS_INTERNOS`; no se entrega recibo de cobro porque no entró dinero.
**`pagos` (CxP 0023):** sumar la forma en `pagos.restricciones.ts:26-38` (sin movimiento ni referencia bancaria) y en `pagos.restricciones-de-moneda.ts:35-38`.
**Datos existentes:** nada que convertir; las restricciones solo se amplían.

## 3. Lugares donde la forma nueva cambia el resultado
- **CxC, no es dinero recibido ni saldo a favor:** `dominio/cobros/eventos-de-cobros.ts:40`, `dominio/saldo-a-favor.ts:58`, `persistencia/saldos-de-cobros.drizzle.ts:64`, `movimientos-antes-del-inicio.sql.ts:87`, `cartera-al-corte.consulta.ts:27`, `bajas-de-la-deuda.consulta.ts:46`. En el estado de cuenta debe leerse «Compensación», no «Cobro» (`hechos-del-cliente.sql.ts:41`).
- **CxP:** `FORMAS_DEL_MES` (`consultas-de-pagos.drizzle.ts:15-22`) para que sume al mes. Al responder al Libro de compras, hoy todo lo no efectivo se rotula bancarizado (`responder-pagado-al-proveedor.ts:17-21`): agregar `compensadoCentavos` al contrato `PagadoAlProveedorEnElMes` (`core/contratos/libro-de-compras.contratos.ts:91-96`). También los nombres, el estado de cuenta y el comprobante de pago.
- **Nadie puede tocar una sola mitad.** `CobroNoSeAnulaAqui` ya sale si la forma no se agrega a `dominio/cobros/anulacion.ts:17-23`. Hay que rechazarla además en `quitar-aplicacion-de-cobro.ts:48`, el cruce de saldo a favor, `anular-pago.ts`, `reaplicar-pago.ts` y saldar diferencias (`reglas-de-anulacion-de-pagos.ts:36,39`). Mensaje: «Es parte de la compensación N. Anúlela desde Compensaciones».
- **Hueco importante:** al anular desde el Libro de ventas una factura ingresada, sus cobros **se sueltan solos** (`apoyo/avisos/liberador-del-cargo.ts:43-55`). Con una compensación vigente debe rechazarse antes, o quedaría un saldo a favor falso y la deuda por pagar igual de rebajada.

## 4. Candados y orden de bloqueo
Orden único: **CxP primero, CxC después, Contabilidad al final**. Es el de `casos-uso/efectivo/pagar-con-lo-guardado.ts:58-66`; invertirlo permitiría interbloqueos.
1. Turno por clave de idempotencia: un segundo toque devuelve la misma compensación; la misma clave con otro contenido se rechaza.
2. Orden nueva `cuentas-por-pagar.pagar_con_compensacion`: turno del proveedor (`bloqueo-de-bancarizacion.drizzle.ts:16`) → contraseñas → cargos por pagar en orden de id (`revisor-del-pago.ts:50-63`) → umbral → contraseña nueva → pago. **No publica eventos.**
3. CxC: candado compartido de funciones y exigir `cartera` → cargos por cobrar en orden de id (`cargos-del-cobro.ts:18-27`) → cobro → fila de compensación.
4. Evento `cuentas-por-cobrar.compensacion_registrada`. Contabilizar toma un candado por empresa (`contabilidad/.../repositorio-de-hechos.drizzle.ts:24-28`).

Todo va en una transacción: si falla una parte, no queda nada. La guardia de CxC toma normalmente las funciones primero (`aplicacion/guardia-de-funciones.ts:59-70`); este caso se declara `exento`, con la razón escrita, y lo toma él mismo en el paso 3.
Anular: fila de compensación → orden `cuentas-por-pagar.anular_pago_de_compensacion` → funciones → cobro → cargos por cobrar → evento `compensacion_anulada`.

## 5. Reglas
1. Suma de lo por cobrar = suma de lo por pagar = monto. Ningún renglón pasa de su saldo. Máximo 100 documentos por lado (en pagos ya rige, `registro-de-pago.ts:19`).
2. Ventas: cargos vigentes de la cartera y ya documentados; nunca pesos por facturar. La venta queda registrada por su total.
3. No se mezclan documentos fiscales y de control (`clases-de-recibo.ts:22-31`): se hacen dos compensaciones.
4. Compras: el cargo debe estar `autorizado` (`registro-de-pago.ts:57-66`). COMP nunca autoriza.
5. **Contraseña:** si el cargo ya está en una vigente se usa esa; con los demás se crea una. Es necesaria porque `aplicaciones_de_pagos.contrasena_id` es obligatoria (`aplicaciones-de-pagos.tablas.ts:26`).
6. **Fecha:** no futura, ni anterior a la emisión de ningún documento de los dos lados, ni al inicio si hay saldos iniciales. Se respeta la regla de saldos reabiertos (`fechas-de-efecto.ts:34-50`).
7. Referencia del acuerdo obligatoria; se recomienda adjuntar el papel firmado. Antes del vencimiento es compensación **por acuerdo** (Código Civil art. 1469, `docs/modulos/dictamen-cp2-cp3-2026-11-08.md`).
8. Solo quetzales.
9. **Una venta no se rebaja dos veces.** Un documento con destino ya no admite liquidación (`liquidacion-de-documento.ts:168`). Falta el caso sin destino con cartera activa (consumidor final o destino «ninguno», `destino-del-documento.ts:40-45,65-70`): rechazar ahí la clase vieja `compensacion` con «Envíe la venta a la cartera y use Compensar». Se decide con la misma condición que admite documentos nuevos. Sin cartera sigue valiendo y lo ya registrado no se toca.

## 6. Retenciones
- **Por pagar:** el saldo ya es neto (`cuentas-por-pagar/dominio/saldos.ts:59,63`). La forma nueva sigue la regla común: el primer pago vigente marca como descontada la retención existente, una sola vez (`registro-de-pago.ts:83-86`).
- **Por cobrar:** el saldo solo baja cuando la retención está aplicada (`saldos.sql.ts:73-97`). Si el cliente ya informó una y nadie la descontó, el saldo se ve más alto de lo real. COMP consulta `libro-de-ventas.retenciones_del_cliente` (`core/contratos/libro-de-ventas.contratos.ts:210`), resta las de esos documentos del tope y dice: «Falta descontar una retención de Q1,170.00. Regístrela primero».
- COMP no calcula, crea ni registra retenciones.

## 7. Anulación
- Siempre completa, con motivo y con fecha de hoy. No hay edición ni anulación parcial.
- Restituye los dos saldos, libera la retención descontada por ese pago y anula la contraseña solo si la creó la compensación y no tiene otros pagos vigentes (`reglas-de-pagos-de-contrasena.ts:14-16`).
- Con CxP apagado no se puede anular: el mediador lanza `ModuloNoDisponible` (`core/mediador/aplicacion/mediador.ts:151-160`). El mensaje debe pedir encenderlo.
- Auditoría en la misma transacción, recurso `cuentas-por-cobrar.compensaciones`, con el registro anterior y sus renglones; se agrega a `core.recursos_de_auditoria_permanente`.

## 8. Partida
**Debe Proveedores / Haber Clientes**, por el monto y en la fecha de la compensación. Regla nueva `ReglaDeCompensacionRegistrada`, origen `cuentas-por-cobrar.compensaciones`; lleva proveedor y cliente como auxiliares. La anulación reversa con su fecha, como `contabilidad/dominio/hechos/reglas/cobros.ts:96-107`.
- Ejemplo: venta 16,800 (Debe Clientes; Haber Ventas 15,000 e IVA 1,800). Compensa 11,830. Entra al banco 4,970. Clientes queda en 0. Con retención de IVA de 1,170, al banco entran 3,800.
- `ventas-sin-regla.ts:14-20` obliga a decidir sobre cada evento nuevo o no compila. Actualizar también `por-revertir-a-mano.ts:28`, `contrarias-de-lo-recogido.ts:23` y `anulaciones-de-lo-recogido.ts:112`.
- Mes contable cerrado: debe seguir la política común de hechos tardíos (por comprobar en COMP-2).

## 9. Aviso de Q30,000
- Usa `libro-de-compras.evaluar_bancarizacion`: suma por proveedor y mes calendario, de todos los módulos, antes de retenciones, y considera el régimen. También salta si un solo documento llega al umbral (`libro-de-compras/dominio/bancarizacion-en-efectivo.ts`, `porQueSeDispara`).
- Si según su régimen la empresa no pierde costo ni crédito, responde `libre` y no hay aviso. Si faltan datos fiscales, avisa y nunca bloquea.
- El mensaje existente habla de efectivo, así que COMP usa el suyo: «Este mes ya suma Q30,000 o más con esta empresa. Sin escritura pública o pagos por banco, la SAT podría rechazar el gasto y el crédito del IVA. Consulte a su contador». El monto sale del umbral configurado.
- Configuración `cuentas-por-cobrar.compensaciones.al_llegar_al_umbral`: `avisar` (de fábrica) o `bloquear`; niveles empresa e instalación, auditada, `requiereModulo: 'cuentas-por-pagar'`.
- Se muestra antes de guardar y se confirma. El servidor lo recalcula y guarda lo que resultó.

## 10. Permisos y Excel
- `cuentas-por-cobrar.compensaciones.ver`, `.crear`, `.anular`, `.exportar`. Solo `.crear` y `.anular` llevan `requiereModulo`: lo ya registrado se sigue viendo. No hay `.editar`, `.eliminar` ni `.importar`.
- El mediador no revisa permisos (`mediador.ts:68-70`). Recomiendo exigir además `cuentas-por-pagar.pagos.emitir` al crear y `cuentas-por-pagar.pagos.anular` al anular, como hace `pagar-con-lo-guardado.ts:44`; si no, el permiso nuevo sería un atajo.
- La lista de operación no lleva Excel. El reporte «Compensaciones por período» imprime y exporta.

## 11. Pantallas (primero en celular)
1. **«Compensar con lo que le debo»**, desde la ficha del documento por cobrar y el estado de cuenta. Solo aparece si el tercero es cliente y proveedor, con saldo en ambos lados. No precisa entrar por el menú.
2. **Nueva:** dos listas, «Le debe a usted» y «Usted le debe», con saldo neto y monto. Abajo, fijo: ambos totales, la diferencia y lo que queda pendiente. Propone el menor de los dos totales, del documento más viejo al más nuevo. Lo no autorizado se ve apagado con «Falta autorizar».
3. **Ficha:** documentos, acuerdo, archivo, aviso, partida y botón Anular con motivo.
4. **Lista** en operación, con filtros por persona, fecha y estado.
5. **Impresión** de la liquidación, con espacio para la firma de ambos.

## 12. Casos de prueba
- **Montos:** parcial, exacta, un centavo sobre el saldo de cada lado, lados distintos, 101 documentos.
- **Documentos:** sin autorizar, anulado, otra moneda, fiscal con control, de otra persona, de otra empresa (RLS), cliente y proveedor de distinto tercero escritos directo en la base.
- **Fechas:** futura, anterior a una venta, anterior a una compra, antes del inicio con saldo inicial.
- **Retenciones:** ya aplicada, informada sin aplicar (bloquea), por pagar descontada una vez y liberada al anular.
- **Contraseña:** existente, creada, mezcla de ambas; al anular, con y sin otros pagos.
- **Umbral:** 29,999.99 y 30,000.00; suma con efectivo, cheque y otra compensación; cambio de mes; régimen sin pérdida; sin datos fiscales; avisar y bloquear.
- **Una sola mitad:** anular el cobro o el pago, quitar aplicación, reaplicar, anular la factura desde el Libro de ventas. Todas se rechazan. Pasar un recibo de control a factura conserva la compensación.
- **Concurrencia:** doble toque; contra un cobro y contra un pago del mismo cargo; contra el cambio de funciones; dos compensaciones cruzadas; dos anulaciones.
- **Módulos y permisos:** CxP apagado al crear y al anular; cada permiso ausente; clase vieja rechazada con cartera y aceptada sin ella.
- **Contabilidad:** ejemplo 16,800 / 11,830 / 4,970 y con retención; anulación en otro mes; no sale correo de pago; Clientes y Proveedores cuadran con sus auxiliares.

## 13. Pasos (un commit por renglón)
Enero, en rama aparte. Se une **desde el 15 de febrero**, con los saldos de la finca ya cargados.
- **COMP-1, servidor:** (a) únicos de Terceros; (b) forma en CxP, sus lecturas y rechazos; (c) órdenes de CxP para pagar y anular; (d) tabla, forma en CxC, sus lecturas y rechazos, incluido el liberador; (e) registrar y ver, con permisos e idempotencia; (f) anular y auditoría; (g) rechazo de la clase vieja.
- **COMP-2, contabilidad y aviso:** (a) contratos, eventos y reglas de partida; (b) configuración y aviso del umbral; (c) reporte y su Excel.
- **COMP-3, pantallas:** (a) nueva compensación y botón; (b) lista, ficha y anulación; (c) archivo e impresión; (d) prueba de punta a punta en celular.

COMP-1 no se une sin COMP-2: habría compensaciones sin partida.

## 14. Preguntas abiertas
**Al contador**
1. ¿Confirma el texto del aviso y que la compensación cuente en la suma del mes?
2. ¿Basta la liquidación firmada, o debe recomendarse escritura pública al llegar al umbral?
3. ¿La anulación se asienta con la fecha de hoy, aunque la compensación sea de otro mes? Recomiendo que sí.

**Al representante del usuario**
4. ¿Se exigen también los permisos de pagos de CxP? Recomiendo que sí.
5. ¿Puede compensar quien autorizó la compra? La separación actual de pagos depende de Bancos (`registrar-pago.ts:127-138`) y aquí no hay banco. Recomiendo permitirlo, porque en una finca pequeña suele ser la misma persona, y dejar ambos nombres en la ficha.
6. ¿Se pueden compensar saldos iniciales? Recomiendo que sí, desde la fecha de inicio: es el caso probable en febrero.

## 15. COMP-1: cómo quedó (28-12-2026)

**Hecho** el servidor, letras (a) a (g). La rama **no se une sin COMP-2** (no hay partida) y a `main` no antes del 15 de febrero.

| Paso | Estado |
|---|---|
| COMP-1, servidor | Hecho |
| COMP-2, contabilidad y aviso | Hecho (ver §16) |
| COMP-3, pantallas | Hecho (ver §17) |

**Decisiones**
- Los permisos `compensaciones.ver`, `.crear` y `.anular` van **en preparación**: no salen en los roles ni hay menú. Quien
  tiene acceso total (el dueño) ya los trae y puede usar la API: es como funciona hoy «en preparación».
- El rechazo de la clase vieja (§5.9) se enciende junto con Compensar: cartera encendida, Cuentas por pagar activo y el
  permiso fuera de preparación. Mientras tanto Libro de ventas no cambia.
- Ninguna mitad publica eventos de cobro ni de pago. El número de la compensación queda como referencia de las dos.
- `.exportar` se deja para COMP-2, junto con su reporte.
- El recibo de una compensación no cuenta en «cobros realizados», ni como dinero a favor, ni como último abono.
- `cobros.forma` ya no la puede cambiar la aplicación (privilegios por columna): no hizo falta disparador.
- Compensar no cambia el saldo de un proveedor con otra moneda: solo quetzales.

**Pendiente**
- COMP-2: contratos de eventos y partida; umbral (llenar `aviso_del_umbral` y `suma_del_mes`, que ya existen); reporte,
  `.exportar` y R9; quitar `enPreparacion`.
- COMP-2: el turno del proveedor solo lo toman el efectivo y la compensación; un cheque, nota o tarjeta a la vez no se
  ven en la suma del mes (seguridad 8). Si no se corrige, declararlo como límite.
- COMP-3: pantallas; subir y abrir el archivo del acuerdo (la columna y su llave ya están, sin rutas); impresión con la
  leyenda del contador; nombre de la forma «compensacion» y del concepto del estado de cuenta en el cliente; ocultar la
  clase vieja en el formulario de ventas.
- La pregunta de retención por cobrar solo mira retenciones descontadas en el cargo; las informadas sin descontar rebajan
  el tope.

## 16. COMP-2: cómo quedó (28-12-2026)

**Hecho** el servidor, letras (a) a (c), y los restos de COMP-1 que eran error, texto equivocado o prueba faltante. El paso
está en la tabla de §15. La rama sigue sin unirse a `main` antes del 15 de febrero.

**Decisiones**
- Partida: Debe Proveedores / Haber Clientes en un solo hecho; con fecha posterior al cargo pasa por Anticipos como un
  cobro; al anular se reversa con la fecha de la anulación.
- El umbral lo mide Cuentas por pagar antes de guardar el pago; qué hacer lo decide Ventas y cobros. Con escritura pública,
  o si el régimen no pierde nada, no hay aviso. Bajo el umbral va solo la nota de respaldo. Al llegar hay que confirmar
  (`confirmoElUmbral`) o, si la empresa puso `bloquear`, se rechaza. Sin datos fiscales avisa y nunca bloquea. Con contrato
  de cuenta corriente se trata como sin escritura.
- El pago con cheque, tarjeta, nota ligada y cheque de apertura toma el turno del proveedor antes de bloquear nada
  (seguridad 8).
- R9: las compensaciones sin escritura salen en una sección y una columna aparte («Compensado sin escritura»), cuando el
  mes o un documento llegan al umbral. No suman al IVA ni al costo en riesgo: es un riesgo, no una certeza. La columna y la
  leyenda solo aparecen si hay alguna. El pago guarda `con_escritura` (CxP 0024); las anteriores cuentan como sin escritura.
- «Compensaciones por período»: `GET …/compensaciones/reporte` y `/reporte/exportar`, período como los reportes de cartera,
  vigentes y anuladas; el total suma solo las vigentes.
- Los permisos salen de preparación y se agrega `compensaciones.exportar`. Con eso se enciende el rechazo de la clase vieja
  de Libro de ventas (con cartera y Cuentas por pagar).
- Anular una compensación de un año anterior avisa que la valore el contador.

**De los restos de COMP-1 se deja**
- La pregunta de retención por cobrar mira si el cargo tiene alguna retención aplicada, no cada impuesto: es una ayuda.
- Con Cuentas por pagar apagado, anular responde 403 (el permiso lo requiere) en vez de pedir encenderlo.
- Dos cruces poco probables entre el liberador y quien registra los corta PostgreSQL como interbloqueo; el rechazo es correcto.
- Consultas por cargo en la propuesta (tope de 100 por lado) y el correlativo que pone en fila las compensaciones.
- Sin prueba de API de anular una factura sin auxiliar ni del traslado de recibo de control a factura.
- El tope por retenciones de saldos iniciales es conservador y solo tiene prueba unitaria.

**Pendiente**
- COMP-3: pantallas (incluidas la confirmación del umbral, el reporte imprimible con su exportación, la columna nueva de R9
  y la etiqueta de la configuración en su lugar); hasta entonces los permisos se ofrecen sin pantalla y con cartera y Cuentas
  por pagar la clase vieja ya se rechaza. No unir sin COMP-3.
- Antes de unir: probar una compensación con fecha en un mes contable cerrado (§8, seguridad 9).
- El turno de los pagos no tiene una prueba de concurrencia propia.

## 17. COMP-3: cómo quedó (28-12-2026)

**Hecho** las pantallas, letras (a) a (d). La rama sigue sin unirse a `main` antes del 15 de febrero de 2027.

**Decisiones**
- «Compensar con lo que le debo» sale en el estado de cuenta y en la ficha del documento solo si la propuesta del servidor
  trae saldo de los dos lados y hay módulo, cartera y permisos de las dos mitades.
- La pantalla propone los montos del servidor, con casilla y monto por documento, «Igualar al menor», y un resumen fijo
  abajo con lo que queda debiendo cada quien. Se confirma con ese resumen. Las confirmaciones (retención, umbral) aparecen
  como casillas cuando el servidor las pide.
- El acuerdo firmado se sube desde la ficha, una sola vez (PDF o foto, `…/compensaciones/:id/archivo`), con el permiso
  `.crear` y confirmación previa porque no se reemplaza. Verlo pide `.ver`.
- «Imprimir la liquidación» saca un papel propio: las dos partes con su NIT, los documentos de cada lado, lo que queda,
  las firmas y «Cada parte debe confirmar con su contador el respaldo fiscal.» Los avisos emergentes ya no se imprimen
  en ninguna pantalla.
- El menú (operación y reportes) pide `.ver` y cartera. Con Cuentas por pagar apagado lo anotado se sigue viendo, sin
  compensar ni anular.
- La lista de pagos no ofrece filtrar por «Compensación»; el pago sí muestra ese nombre.
- Ningún formulario de Libro de ventas ofrecía la clase vieja `compensacion`: no hubo nada que ocultar.
- Los permisos ya habían salido de «en preparación» en COMP-2.

**Prueba en el navegador** (390 px, oscuro; API 3197 y web 5197 con base propia, ya borrada): estado de cuenta, nueva con
confirmación de retención, ficha, subir el acuerdo, impresión, lista, reporte con Excel, anular y estado de cuenta después,
sin desplazamiento horizontal. Encontró que la casilla para confirmar la retención no salía (el servidor mandaba el campo
suelto y no `{ campo }`); corregido y con prueba.

**Pendiente**
- Antes de unir: probar una compensación con fecha en un mes contable cerrado (sigue de COMP-2).
- Sin probar en el navegador: el enlace a la partida (Contabilidad apagada en la prueba), el aviso del umbral, la columna
  de R9, el modo claro y un usuario con permisos parciales o sin Cuentas por pagar.
