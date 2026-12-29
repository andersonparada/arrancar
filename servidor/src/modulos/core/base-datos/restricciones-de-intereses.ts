import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/**
 * VCJ-15: quién encendió el interés y lo que se cobró o perdonó no se corrige ni se borra; de un pacto solo se anota
 * hasta cuándo rigió.
 */
export const RESTRICCIONES_DE_INTERESES: Readonly<Record<string, RestriccionDePrivilegios>> = {
  'cuentas_por_cobrar.activaciones_de_intereses': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.intereses_liquidados': { sin: ['update', 'delete'] },
  'cuentas_por_cobrar.pactos_de_interes': {
    sin: ['delete'],
    actualizarSolo: ['hasta', 'actualizado_en', 'actualizado_por'],
  },
};
