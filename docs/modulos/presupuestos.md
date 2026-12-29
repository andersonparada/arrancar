# Módulo `presupuestos` — se muestra como **Presupuestos**

Presupuesto por rubro y mes. Apagado de fábrica. El diseño aprobado, con sus reglas, tablas, permisos y pasos, es
[planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md](planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md); aquí solo va lo que ya
está programado.

## Programado (servidor y pantallas de rubros y presupuesto)

| Recurso | API | Baja |
|---|---|---|
| Rubros, con Excel | `/api/presupuestos/rubros` | Se inactivan |
| Cuentas y conceptos de un rubro | `/api/presupuestos/rubros/:id/origenes` | Se quitan, con auditoría |
| Presupuestos | `/api/presupuestos/presupuestos` (más `aprobar`, `principal` y `copiar`) | Solo un borrador |
| Renglones, con Excel y en lote | `…/:id/renglones` (y `/lote`) | Solo en borrador, con auditoría |
| Ampliaciones, reducciones y traslados | `…/:id/cambios` | No se borran |

## Reglas que también garantiza la base

- Nada nace aprobado; lo aprobado no se reescribe, no vuelve a borrador ni se elimina (disparadores).
- Los renglones solo cambian en borrador; los cambios, solo en un aprobado y solo se agregan.
- Un solo presupuesto principal en cada mes (restricción de exclusión).
- Una cuenta está en un solo rubro; un concepto, en uno por cada cosa que se mide.

## Tope de renglones

Un presupuesto lleva hasta 5,000 renglones (lo mismo que un archivo de Excel); se revisa al agregar, al importar y al
copiar. Lo revisa la aplicación, con el presupuesto bloqueado; la base no tiene esta regla.

## Permisos y configuración

`presupuestos.rubros.{ver,crear,editar,importar,exportar}` y
`presupuestos.presupuestos.{ver,crear,editar,eliminar,aprobar,importar,exportar}`.
`presupuestos.cambios.exigir_motivo` (empresa, auditada, apagada de fábrica).

Soporte no crea ni aprueba presupuestos (`permisos-de-soporte.ts`).

## Pantallas

**Presupuestos** (lista, nombre y meses, ficha) y **Rubros**, ambas en «Administración». Las decisiones de interfaz
están en el diseño, «PRES-A3: cómo quedó».

## Con módulos apagados

Sin Contabilidad no se ofrecen ni se nombran las cuentas; sin Libro de compras, los conceptos. Lo que ya estaba ligado
se conserva.
