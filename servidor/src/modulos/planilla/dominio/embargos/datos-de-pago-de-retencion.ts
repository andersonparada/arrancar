/** El pago a un tercero de lo retenido en las planillas (`docs/modulos/diseno-planilla.md` §43.16). */
export const FORMAS_DE_PAGO_DE_RETENCION = ['transferencia', 'sin_banco'] as const;
export type FormaDePagoDeRetencion = (typeof FORMAS_DE_PAGO_DE_RETENCION)[number];

export const ESTADOS_DE_PAGO_DE_RETENCION = ['vigente', 'anulado'] as const;
export type EstadoDePagoDeRetencion = (typeof ESTADOS_DE_PAGO_DE_RETENCION)[number];

export const SEPARACIONES_DEL_PAGO = ['cumplida', 'excepcion'] as const;
export type SeparacionDelPago = (typeof SEPARACIONES_DEL_PAGO)[number];

/** Lo que quien paga ya había hecho sobre ese dinero; la misma lista de `planilla.coincidencias_al_pagar`. */
export const COINCIDENCIAS_AL_PAGAR = [
  'registro_la_orden',
  'aprobo_la_planilla',
  'fijo_el_receptor',
  'autorizo_el_cambio',
  'registro_el_destino',
  'no_consta',
] as const;
export type CoincidenciaAlPagar = (typeof COINCIDENCIAS_AL_PAGAR)[number];
