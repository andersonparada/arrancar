export const ESTADOS_DE_RECEPCION = ['vigente', 'anulada'] as const;
export type EstadoDeRecepcion = (typeof ESTADOS_DE_RECEPCION)[number];
