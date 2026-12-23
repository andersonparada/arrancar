/** Las causas de un castigo (§6.9 de cartera); la base las repite en un `check`. */
export const CAUSAS_DE_CASTIGO = ['gestion_agotada', 'cobro_judicial', 'prescripcion', 'insolvencia', 'otra'] as const;
export type CausaDeCastigo = (typeof CAUSAS_DE_CASTIGO)[number];

export const NOMBRES_DE_CAUSA: Record<CausaDeCastigo, string> = {
  gestion_agotada: 'Gestión de cobro agotada',
  cobro_judicial: 'Cobro judicial',
  prescripcion: 'Prescripción',
  insolvencia: 'Insolvencia del cliente',
  otra: 'Otra',
};
