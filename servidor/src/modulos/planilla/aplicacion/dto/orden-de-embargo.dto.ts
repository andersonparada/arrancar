import type { DatosDelOficio } from '../../dominio/embargos/datos-de-orden.js';

/** La orden de un embargo como la ve la pantalla: lo del oficio, su referencia y si falta completarla. */
export interface OrdenDeEmbargoDto extends DatosDelOficio {
  referencia: string;
  /** Anterior a PL-EMB: retiene, pero no se paga hasta completarla. */
  porCompletar: boolean;
  /** La primera de su cadena, si continúa a otra. */
  ordenOriginalId?: string | null;
}
