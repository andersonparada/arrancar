import type { Rubro } from '../rubros.js';

/** La cuenta enlazada a los retiros, con lo que tiene pendiente de trasladar (Debe − Haber). */
export interface CuentaDeRetiros {
  cuentaId: string;
  rubro: Rubro | null;
  naturaleza: 'deudora' | 'acreedora';
  saldo: number;
}

export type SituacionDeRetiros =
  'sin_cuenta' | 'misma_que_capital' | 'no_es_deudora_de_patrimonio' | 'saldo_acreedor' | 'sin_saldo' | 'se_traslada';

const RUBROS_DE_RETIROS: readonly (Rubro | null)[] = ['capital', 'aportes_para_futuras_capitalizaciones'];

/** Qué pasa con los retiros al trasladar a Capital (§5.2): solo se saldan en la única situación `se_traslada`. */
export function situacionDeRetiros(retiros: CuentaDeRetiros | null, capitalId: string): SituacionDeRetiros {
  if (!retiros) return 'sin_cuenta';
  if (retiros.cuentaId === capitalId) return 'misma_que_capital';
  if (!RUBROS_DE_RETIROS.includes(retiros.rubro) || retiros.naturaleza !== 'deudora') {
    return 'no_es_deudora_de_patrimonio';
  }
  if (retiros.saldo < 0) return 'saldo_acreedor';
  return retiros.saldo === 0 ? 'sin_saldo' : 'se_traslada';
}
