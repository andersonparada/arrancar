import {
  AFECTACIONES_DE_SEGURIDAD_SOCIAL_QUITADA,
  NATURALEZAS,
  type Afectaciones,
  type Naturaleza,
} from './naturalezas.js';

/**
 * Lo que la pantalla debe advertir de un concepto: hoy, que se le quitó la cuota del IGSS a una naturaleza que la
 * ley sí afecta (texto fijo de §3.2).
 */
export function advertenciasDeConcepto(naturaleza: Naturaleza, afectaciones: Afectaciones): string[] {
  const quitada = NATURALEZAS[naturaleza].afectaciones.afectaSeguridadSocial && !afectaciones.afectaSeguridadSocial;
  return quitada ? [AFECTACIONES_DE_SEGURIDAD_SOCIAL_QUITADA] : [];
}
