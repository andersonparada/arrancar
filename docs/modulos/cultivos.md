# Módulo `cultivos` — se muestra como **Cultivos**

Diseño completo y pasos: `docs/modulos/diseno-cultivos.md` (con las revisiones de §20, las respuestas de §21 y la
adenda de la finca de §22). Este documento resume lo que ya está programado.

## Estado

- **CU-1 (servidor, 2026-12-08): hecho.** Esqueleto del módulo (`dependeDe: parcelas, inventarios`; `usaTablasDe:
  terceros, libro-de-compras, bancos, activos-fijos, cuentas-por-cobrar`), configuración, permisos, catálogos con semillas,
  datos de insumos, Excel y `restricciones-de-cultivos.ts`. Migración `0000_cu1_catalogos`.
- **CU-5de (servidor, 2026-12-22): hecho.** Cada renta en especie guarda lo pactado al devengarla (forma, periodicidad,
  porcentaje y unidad); la base exige el ciclo cuando depende de la cosecha. El artículo y la unidad se comparan con los del
  contrato. Con renta vigente la unidad no se cambia (un texto que no coincide se confirma) y, al cerrar sin devengos, el porcentaje
  sale del artículo del contrato si se cosechó; si es otro producto, no se devenga sin confirmar (con `a_la_cosecha` solo se avisa).
  Lo cosechado sale de las cosechas del ciclo y no del catálogo de hoy; el precio de catálogo es el del destino; la última renta del
  contrato y la protección al editarlo cuentan lo que devengaron los cierres (2026-12-23, migración `0063`). Falta la revisión de
  `arquitecto-de-datos` antes de unir, las pantallas (CU-5dec) y CU-5dp.
- Falta, en pasos siguientes: pantallas (CU-1c), plantaciones y ciclos (CU-2), labores (CU-3), etc.

## Recursos de CU-1

| Recurso | Ruta | Permisos | Excel | Baja |
|---|---|---|---|---|
| Cultivos | `/cultivos/cultivos` | `cultivos.cultivos.*` | sí | inactivar y eliminar |
| Variedades de un cultivo | `/cultivos/cultivos/:id/variedades` | los de cultivos (`ver`, `editar`) | no | inactivar |
| Productos de un cultivo | `/cultivos/cultivos/:id/productos` | los de cultivos (`ver`, `editar`) | no | se reemplaza la lista |
| Rubros | `/cultivos/rubros` | `cultivos.rubros.*` | sí | inactivar y eliminar |
| Tipos de labor | `/cultivos/tipos-de-labor` | `cultivos.tipos-de-labor.*` | sí | inactivar y eliminar |
| Destinos | `/cultivos/destinos` | los de cultivos (`cultivos.cultivos.*`, §22.3) | sí | inactivar y eliminar |
| Jornaleros | `/cultivos/jornaleros` | `cultivos.jornaleros.*` | sí | inactivar y eliminar |
| Datos de insumos | `/cultivos/datos-de-insumos` | `cultivos.datos-de-insumos.*` | sí | no se baja |

## Semillas (§22.11)

Rubros con sus tipos de labor, destinos y cultivos con tiempos y rendimientos **sugeridos** se copian a la empresa la
primera vez que se listan cualquiera de ellos (`SembrarCatalogosDeCultivos`). Cada catálogo se siembra solo si la
empresa no tiene ninguno; después la empresa manda y no se vuelve a pisar.

## Auditoría

Inactivar, reactivar y eliminar un catálogo, corregir los productos de un cultivo (papel o precio), corregir datos de un insumo
que ya existían y cambiar la afiliación al IGSS de un jornalero dejan rastro en `core.auditoria`.

## Pendiente de pasos siguientes

- `cultivo_en_uso` y `destino_en_uso` con plantaciones y ciclos (CU-2); `tipo_de_labor_en_uso` y `jornalero_en_uso` con las labores
  (CU-3). Hoy eliminar solo revisa lo que ya existe.
- Excel de variedades y de cultivos con sus productos por nombre de artículo (CU-2).
