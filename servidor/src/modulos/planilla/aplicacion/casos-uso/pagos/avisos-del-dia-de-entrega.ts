import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDelMesDelIsr } from '../../../dominio/pagos/correccion-de-pago.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';

export interface CambioDelDia {
  operador: Operador;
  reciboIds: string[];
  antes: string;
  despues: string;
}

/** Si el ISR retenido se cuenta por mes de pago y esos recibos lo llevan, avisa que cambió de mes. */
export async function avisosDelIsr(
  { politicasDelIsr, consultas }: Pick<DependenciasDePagos, 'politicasDelIsr' | 'consultas'>,
  { operador, reciboIds, antes, despues }: CambioDelDia,
): Promise<AvisoDePago[]> {
  if ((await politicasDelIsr.mesDeRetencionDelIsr(operador)) !== 'pago') return [];
  if (!(await consultas.tienenIsr(reciboIds))) return [];
  return avisoDelMesDelIsr(antes, despues);
}
