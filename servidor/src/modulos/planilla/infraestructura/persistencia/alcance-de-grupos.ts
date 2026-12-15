import type { AlcanceDeRegistros } from '../../../core/base-datos/alcance.js';

/**
 * Dónde se guardan las asignaciones de los grupos de pago (`docs/modulos/diseno-planilla.md` §5.12, P-7 = b): quién ve
 * a los trabajadores, sus novedades y sus recibos de cada grupo. Vive aparte de las tablas para que las que apuntan a
 * un grupo construyan sus políticas con el mismo descriptor.
 */
export const ALCANCE_DE_GRUPOS: AlcanceDeRegistros = {
  recurso: 'planilla.grupos-de-pago',
  tablaDeAccesos: 'planilla.accesos_a_grupos_de_pago',
  tablaDelRegistro: 'planilla.grupos_de_pago',
  columna: 'grupo_de_pago_id',
};
