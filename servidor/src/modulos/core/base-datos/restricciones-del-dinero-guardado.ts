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

/** La salida de un anticipo que «salió a otra persona» se liga al correcto (§20 M-5). */
const LIGAR_AL_ANTICIPO_CORRECTO = ['anticipo_de_planilla_id', 'entregado_a'];

/**
 * El dinero cobrado sin caja (CXC-DG-C): nada se borra; salidas, entradas y ajustes solo se anulan (la salida de un anticipo,
 * además, se liga al correcto), y el conteo no se toca.
 */
export const RESTRICCIONES_DEL_DINERO_GUARDADO: Readonly<Record<string, RestriccionDePrivilegios>> = {
  'cuentas_por_cobrar.salidas_de_valores': {
    sin: ['delete'],
    actualizarSolo: [...ANULAR, ...LIGAR_AL_ANTICIPO_CORRECTO],
  },
  'cuentas_por_cobrar.entradas_de_valores': { sin: ['delete'], actualizarSolo: ANULAR },
  'cuentas_por_cobrar.conteos_de_valores': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.ajustes_de_conteo': { sin: ['delete'], actualizarSolo: ANULAR },
};
