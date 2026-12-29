import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Una compensación nunca se borra y de ella solo cambia su anulación y su archivo; los renglones solo se agregan. */
export const RESTRICCIONES_DE_COMPENSACIONES: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'cuentas_por_cobrar.compensaciones': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'fecha_de_anulacion',
      'anulado_en',
      'anulado_por',
      'motivo_de_anulacion',
      'referencia_de_anulacion',
      'anulada_por_error_de_registro',
      'archivo_id',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'cuentas_por_cobrar.compensaciones_renglones': { sin: ['update', 'delete'] },
};
