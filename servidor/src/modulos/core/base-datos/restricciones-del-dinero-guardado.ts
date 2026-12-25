import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const ANULAR = [
  'estado',
  'fecha_de_anulacion',
  'anulado_en',
  'anulado_por',
  'motivo_de_anulacion',
  'actualizado_en',
  'actualizado_por',
];

/** El dinero cobrado sin caja (CXC-DG-C): nada se borra; salidas y ajustes solo se anulan, y el conteo no se toca. */
export const RESTRICCIONES_DEL_DINERO_GUARDADO: Readonly<Record<string, RestriccionDePrivilegios>> = {
  'cuentas_por_cobrar.salidas_de_valores': { sin: ['delete'], actualizarSolo: ANULAR },
  'cuentas_por_cobrar.conteos_de_valores': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.ajustes_de_conteo': { sin: ['delete'], actualizarSolo: ANULAR },
};
