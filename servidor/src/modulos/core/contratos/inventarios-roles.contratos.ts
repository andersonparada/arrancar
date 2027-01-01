/** Cuentas de Inventarios (`docs/modulos/diseno-contabilidad.md` §CT-INV.4). */
export const ROLES_DE_INVENTARIO = [
  'inventario',
  'costo_de_ventas',
  'puente_compras_de_inventario',
  'mercaderia_recibida_por_facturar',
  'entradas_sin_compra',
  'consumo_sin_concepto',
  'retiros_del_propietario',
  'donaciones_y_muestras',
  'faltantes_de_inventario',
  'merma_normal',
  'deterioro_de_inventarios',
  'estimacion_de_deterioro_de_inventarios',
] as const;
