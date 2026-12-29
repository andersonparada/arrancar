# Módulo `presupuestos` — se muestra como **Presupuestos**

Presupuesto por rubro y mes. Apagado de fábrica. El diseño aprobado, con sus reglas, tablas, permisos y pasos, es
[planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md](planes-2026-12-28/PRESUPUESTOS-Y-ORDENES.md); aquí solo va lo que ya
está programado.

## Programado (servidor; todavía sin pantallas)

| Recurso | API | Baja |
|---|---|---|
| Rubros, con Excel | `/api/presupuestos/rubros` | Se inactivan |
| Cuentas y conceptos de un rubro | `/api/presupuestos/rubros/:id/origenes` | Se quitan, con auditoría |

Los permisos y la configuración quedan **en preparación** hasta que existan las pantallas (paso A3): no se ofrecen a
ningún rol.

## Con módulos apagados

Sin Contabilidad no se ofrecen ni se nombran las cuentas; sin Libro de compras, los conceptos. Lo que ya estaba ligado
se conserva.
