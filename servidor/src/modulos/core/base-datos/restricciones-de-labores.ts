import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Un precio no se corrige ni se borra: solo se anula (`diseno-dia-de-la-cuadrilla.md` §5.3). */
export const RESTRICCIONES_DE_LABORES: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'planilla.labores': null,
  'planilla.formas_de_labor': null,
  'planilla.precios_de_labor': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
};
