# Módulo `presupuestos` — se muestra como **Presupuestos**

Presupuesto por rubro y mes. Apagado de fábrica. El diseño aprobado, con sus reglas, tablas, permisos y pasos, es
[planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md](planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md); aquí solo va lo que ya
está programado.

## Programado

| Recurso | API | Baja |
|---|---|---|
| Rubros, con Excel | `/api/presupuestos/rubros` | Se inactivan |
| Cuentas y conceptos de un rubro | `/api/presupuestos/rubros/:id/origenes` | Se quitan, con auditoría |
| Presupuestos | `/api/presupuestos/presupuestos` (más `aprobar`, `principal` y `copiar`) | Solo un borrador |
| Renglones, con Excel y en lote | `…/:id/renglones` (y `/lote`) | Solo en borrador, con auditoría |
| Ampliaciones, reducciones y traslados | `…/:id/cambios` | No se borran |
| Presupuesto contra real, con Excel | `…/:id/contra-real` (y `/exportar`) | No guarda nada |
| Dinero por mes, con Excel | `/api/presupuestos/dinero` (y `/exportar`, `/marcas`, `/impuestos`) | Las marcas se deshacen |

## Reglas que también garantiza la base

- Nada nace aprobado; lo aprobado no se reescribe, no vuelve a borrador ni se elimina (disparadores).
- Los renglones solo cambian en borrador; los cambios, solo en un aprobado y solo se agregan.
- Un solo presupuesto principal en cada mes (restricción de exclusión).
- Una cuenta está en un solo rubro; un concepto, en uno por cada cosa que se mide.

## Tope de renglones

Un presupuesto lleva hasta 5,000 renglones (lo mismo que un archivo de Excel); se revisa al agregar, al importar y al
copiar. Lo revisa la aplicación, con el presupuesto bloqueado; la base no tiene esta regla.

## Presupuesto contra real

`gasto` e `ingreso` salen de Contabilidad (partidas contabilizadas, sin la de cierre ni la apertura del 1 de enero) o,
sin ella, el gasto del Libro de compras; `compra` e `inversion`, siempre del Libro. Disponible = vigente − real −
facturado sin contabilizar. Los ajustes del período 13 van aparte y suman solo si el presupuesto cubre el año entero; lo
traído por la apertura, solo si incluye enero de ese año. El detalle por cuenta o concepto de «Sin rubro» y del costo de
lo vendido exige además `contabilidad.reportes.ver` o `libro-de-compras.documentos.ver`, según de dónde salga.
Sin Inventarios, una línea sin marca cuyo concepto lleva un rubro de `compra` cuenta como compra.
Lo que no tiene rubro sale en «Sin rubro»; el costo de lo vendido, en su grupo; lo de las siembras, informado aparte.
Las reglas y decisiones están en el diseño, «PRES-A4: cómo quedó».

### Con Órdenes de compra

Disponible = vigente − real − pedido. Cada unidad cuenta una sola vez entre pedido, recibido sin factura y facturado, en
la fecha de lo primero que ocurrió. «Dinero por mes» suma las órdenes y lo recibido sin factura, con IVA. Sin ese módulo,
nada cambia ni se nombra. Detalle en `planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md` §9 y §15 (ORD-C6).

## Permisos y configuración

`presupuestos.rubros.{ver,crear,editar,importar,exportar}` y
`presupuestos.presupuestos.{ver,crear,editar,eliminar,aprobar,importar,exportar}` y
`presupuestos.dinero.{ver,editar,exportar}`.
`presupuestos.dinero.resto_que_se_ignora` y `presupuestos.dinero.calcular_iva` (empresa, auditadas).
`presupuestos.cambios.exigir_motivo` (empresa, auditada, apagada de fábrica).

Las acciones cuya respuesta trae el presupuesto o sus renglones exigen además `presupuestos.presupuestos.ver`.

Soporte no crea ni aprueba presupuestos (`permisos-de-soporte.ts`).

## Pantallas

**Presupuestos** (lista, nombre y meses, ficha) y **Rubros**, ambas en «Administración», y **Presupuestado y gastado**
y **Dinero por mes**, en «Reportes» (imprimen y exportan). Las decisiones de interfaz están en el diseño, «PRES-A3», «PRES-A5» y «PRES-A7: cómo quedó».

## Con módulos apagados

Sin Contabilidad no se ofrecen ni se nombran las cuentas; sin Libro de compras, los conceptos. Lo que ya estaba ligado
se conserva.
