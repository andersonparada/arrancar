# Módulo `cultivos` — se muestra como **Cultivos**

Diseño completo y pasos: `docs/modulos/diseno-cultivos.md` (con las revisiones de §20, las respuestas de §21 y la
adenda de la finca de §22). Este documento resume lo que ya está programado.

## Estado

- **CU-1 (servidor, 2026-12-08): hecho.** Esqueleto del módulo (`dependeDe: parcelas, inventarios`; `usaTablasDe:
  libro-de-compras, bancos, activos-fijos, cuentas-por-cobrar`), configuración, permisos, catálogos con semillas,
  datos de insumos, Excel y `restricciones-de-cultivos.ts`. Migración `0000_cu1_catalogos`.
- Falta, en pasos siguientes: pantallas (CU-1c), plantaciones y ciclos (CU-2), labores (CU-3), etc.

## Recursos de CU-1

| Recurso | Ruta | Permisos | Excel | Baja |
|---|---|---|---|---|
| Cultivos | `/cultivos/cultivos` | `cultivos.cultivos.*` | sí | inactivar |
| Variedades de un cultivo | `/cultivos/cultivos/:id/variedades` | los de cultivos (`ver`, `editar`) | no | inactivar |
| Productos de un cultivo | `/cultivos/cultivos/:id/productos` | los de cultivos (`ver`, `editar`) | no | se reemplaza la lista |
| Rubros | `/cultivos/rubros` | `cultivos.rubros.*` | sí | inactivar |
| Tipos de labor | `/cultivos/tipos-de-labor` | `cultivos.tipos-de-labor.*` | sí | inactivar |
| Destinos | `/cultivos/destinos` | `cultivos.destinos.*` | sí | inactivar |
| Jornaleros | `/cultivos/jornaleros` | `cultivos.jornaleros.*` | sí | inactivar |
| Datos de insumos | `/cultivos/datos-de-insumos` | `cultivos.datos-de-insumos.*` | sí | no se baja |

## Semillas (§22.11)

Rubros con sus tipos de labor, destinos y cultivos con tiempos y rendimientos **sugeridos** se copian a la empresa la
primera vez que se listan cualquiera de ellos (`SembrarCatalogosDeCultivos`). Cada catálogo se siembra solo si la
empresa no tiene ninguno; después la empresa manda y no se vuelve a pisar.

## Auditoría

Inactivar y reactivar un catálogo, corregir los productos de un cultivo (papel o precio), corregir datos de un insumo
que ya existían y cambiar la afiliación al IGSS de un jornalero dejan rastro en `core.auditoria`.

## Pendiente de pasos siguientes

- Eliminar cultivos, rubros, tipos de labor, destinos y jornaleros solo cuando existan las tablas que los usan
  (CU-2 y CU-3): hoy solo se inactivan.
- Excel de variedades y de productos de cultivo (hoy solo cultivos con sus datos propios).
