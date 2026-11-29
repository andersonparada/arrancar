import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ChequeAnulado, DecisionDeCheque } from '../../dominio/decision-de-cheque-anulado.js';
import type { ChequePendiente, PagoSustitutoPosible } from '../puertos/puertos-de-cheques-anulados.js';
import type {
  ChequeAnuladoDto,
  ChequePendienteDto,
  DecisionDeChequeDto,
  PagoSustitutoPosibleDto,
} from './cheques-anulados.dto.js';

export function dtoDeChequeAnulado(cheque: ChequeAnulado): ChequeAnuladoDto {
  const { montoCentavos, ...resto } = cheque;
  return { ...resto, monto: deCentavos(montoCentavos) };
}

export function dtoDeChequePendiente(cheque: ChequePendiente): ChequePendienteDto {
  return { ...dtoDeChequeAnulado(cheque), pagosQueLoRefieren: cheque.pagosQueLoRefieren };
}

export interface ExtrasDeLaDecision {
  proveedorNombre?: string | null;
  avisos?: string[];
}

/** La decisión como la ve la pantalla (y como queda en la auditoría al deshacerla). */
export function dtoDeDecision(
  decision: DecisionDeCheque,
  cheque: ChequeAnulado,
  { proveedorNombre = null, avisos = [] }: ExtrasDeLaDecision = {},
): DecisionDeChequeDto {
  const { movimientoId: _m, inversoId: _i, deshechaEn, deshechaPor: _p, ...resto } = decision;
  return {
    ...resto,
    cheque: dtoDeChequeAnulado(cheque),
    proveedorNombre,
    deshechaEn: deshechaEn?.toISOString() ?? null,
    avisos,
  };
}

export function dtoDePagoSustituto({ montoCentavos, ...resto }: PagoSustitutoPosible): PagoSustitutoPosibleDto {
  return { ...resto, monto: deCentavos(montoCentavos) };
}
