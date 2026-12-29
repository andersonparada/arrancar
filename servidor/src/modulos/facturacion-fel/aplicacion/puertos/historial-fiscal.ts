import type { SituacionFiscal } from '../../dominio/documento/resolver-frases.js';

/** Los regímenes de la empresa de la transacción. */
export interface HistorialFiscal {
  /** Lo que regía el mes de ese día (`aaaa-mm-dd`); `null` si la empresa no tiene datos fiscales. */
  delDia(dia: string): Promise<Omit<SituacionFiscal, 'resoluciones'> | null>;
}
