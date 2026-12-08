import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { CondicionesDeCredito } from '../../dominio/condiciones-de-credito.js';

/** Las condiciones de crédito de un cliente en la empresa; el límite viaja como texto con dos decimales. */
export interface CondicionesDeCreditoDto {
  clienteId: string;
  /** `null` es el plazo por omisión de la empresa. */
  diasDeCredito: number | null;
  /** `null` es sin límite. */
  limiteDeCredito: string | null;
  /** Los meses que se usan cuando el cliente no tiene días propios. */
  mesesPorOmision: number;
}

export function dtoDeCondiciones(
  clienteId: string,
  condiciones: CondicionesDeCredito,
  mesesPorOmision: number,
): CondicionesDeCreditoDto {
  return {
    clienteId,
    diasDeCredito: condiciones.diasDeCredito,
    limiteDeCredito: condiciones.limiteCentavos === null ? null : deCentavos(condiciones.limiteCentavos),
    mesesPorOmision,
  };
}
