import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PendienteSinCartera } from '../../../core/contratos/libro-de-ventas.contratos.js';

/** Un renglón de la bandeja «Por cobrar sin cartera»; el dinero como texto. */
export interface PendienteSinCarteraDto extends Omit<PendienteSinCartera, 'totalCentavos' | 'saldoCentavos'> {
  total: string;
  saldo: string;
}

export function dtoDePendiente({
  totalCentavos,
  saldoCentavos,
  ...resto
}: PendienteSinCartera): PendienteSinCarteraDto {
  return { ...resto, total: deCentavos(totalCentavos), saldo: deCentavos(saldoCentavos) };
}
