/**
 * Qué pasó con un evento en Contabilidad: se contabilizó, no lleva partida, falló (se reprocesa), cayó antes del
 * inicio de la contabilidad, o está pendiente (la contabilización se difiere al reproceso).
 */
export const ESTADOS_DE_HECHO = [
  'pendiente',
  'contabilizado',
  'sin_partida',
  'con_error',
  'anterior_al_inicio',
] as const;
export type EstadoDeHecho = (typeof ESTADOS_DE_HECHO)[number];

/** Los estados que el reproceso vuelve a intentar. */
export const ESTADOS_QUE_SE_REPROCESAN: readonly EstadoDeHecho[] = ['pendiente', 'con_error'];

/** Cómo empieza el detalle de un hecho que el contador dio por resuelto: ese no se vuelve a evaluar. */
export const RESUELTO_A_MANO = 'Resuelto a mano: ';
