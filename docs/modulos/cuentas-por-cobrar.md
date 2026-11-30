# Módulo `cuentas-por-cobrar` — se muestra como **Ventas y cobros**

Estado: **en construcción** (VYC-E1: tablas del primer bloque). El diseño completo, con sus revisiones y las respuestas del
usuario, está en `diseno-ventas-y-caja.md` (§24 manda sobre el resto; §24.10 sobre §24.8; §25 sobre numeraciones y DTE) y,
para la cartera, en `diseno-cuentas-por-cobrar-y-ventas.md`.

## Propósito

Ventas de mostrador y de control, caja con turnos, crédito y cartera de clientes, con formas de venta formales (FEL) o de
control. Cada empresa enciende las funciones que usa (`caja`, `credito`, `cartera`, `control_de_existencias`); Inventarios es
opcional.

## Tablas (esquema `cuentas_por_cobrar`)

| Migración | Contenido |
|---|---|
| `0000_vyc_e1_ventas_y_caja` | `cajas`, `accesos_a_cajas`, `medios_de_pago`, `conceptos_de_caja`, `formas_de_venta`, `formas_por_caja`, `formas_por_usuario`, `numeraciones_de_control`, `productos`, `componentes_de_combo`, `menus_del_dia`, `renglones_de_menu`, `funciones_de_empresa`, `inventarios_periodicos`, `turnos`, `arqueos`, `autorizaciones_de_caja`, `movimientos_de_caja`, `importaciones_de_ventas`, `certificaciones_fel`, `ventas`, `lineas_de_venta`, `pagos_de_venta` |
| `0001_vyc_e1_funciones_y_auditoria` | `preparar_empresa` y su disparador sobre `core.empresas`, relleno de las empresas existentes, disparadores de `cajas`, de `certificaciones_fel` y de `ventas`, y los recursos de auditoría permanente |
| Siguientes | VYC-E2 (cartera: `documentos`, `cobros`, retenciones, cruces, condiciones y las llaves de `ventas` hacia ellas), VYC-E3 (`regularizaciones` y su llave a la certificación) |

## Reglas que la base garantiza

- Cada empresa tiene una fila de funciones, una caja `directa` (sin turnos, que no se borra ni se inactiva) y las numeraciones
  `RC` y `RP` de sus recibos: lo crea el disparador `preparar_empresa`, nunca la aplicación.
- Una venta es formal o de control según su forma; la de control lleva numeración y número impreso atados a su número; la
  formal certificada tiene su `certificacion_fel` y la pendiente no. El DTE no se borra: la anulación se anota en su fila.
- Sin `delete` en nada de lo que se registra; casi nada se corrige (`RESTRICCIONES_DE_PRIVILEGIOS` y disparadores).
- Seguridad por caja (`cuentas-por-cobrar.cajas`); en la caja directa, cada vendedor ve solo sus ventas.

## Permisos y configuración

Se declaran en `servidor/src/modulos/cuentas-por-cobrar/permisos.ts` y `configuracion.ts` (solo niveles empresa e
instalación). Los permisos de la cartera (`cobros.*`, `condiciones-de-credito.editar`…) llegan con VYC-E2.
