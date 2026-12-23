export type ComportamientoAlExcederElLimite = 'avisar' | 'pedir_permiso' | 'bloquear';

export interface SituacionDeCredito {
  saldoEnCentavos: number;
  porFinanciarEnCentavos: number;
  /** Nulo: el cliente no tiene límite. */
  limiteEnCentavos: number | null;
}

/** Si lo que se va a fiar deja al cliente por encima de su límite (§6.5). */
export function excedeElLimite({ saldoEnCentavos, porFinanciarEnCentavos, limiteEnCentavos }: SituacionDeCredito) {
  if (limiteEnCentavos === null || porFinanciarEnCentavos === 0) return false;
  return saldoEnCentavos + porFinanciarEnCentavos > limiteEnCentavos;
}
