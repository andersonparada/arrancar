import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const ANULACION = ['estado', 'fecha_de_anulacion', 'anulado_en', 'anulado_por', 'motivo_de_anulacion'];

/** VCJ-14: la devolución de una venta solo se anula; sus líneas solo se agregan. */
export const RESTRICCIONES_DE_LA_DEVOLUCION_DE_VENTA: Readonly<Record<string, RestriccionDePrivilegios>> = {
  'cuentas_por_cobrar.devoluciones_de_venta': {
    sin: ['delete'],
    actualizarSolo: [...ANULACION, 'autorizacion_de_anulacion_id', 'actualizado_en', 'actualizado_por'],
  },
  'cuentas_por_cobrar.lineas_de_devolucion': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.insumos_devueltos': { sin: ['update', 'delete'] },
};
