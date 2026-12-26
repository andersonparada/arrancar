import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { avisosDelDiaAdelantado, exigirDiaNoMuyAnterior } from '../../../dominio/pagos/limite-del-dia-de-entrega.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';

/** El día del pago de esos recibos; `campo` es la casilla donde la pantalla muestra el rechazo. */
export interface DiaDelPago {
  reciboIds: string[];
  dia: string;
  campo?: string;
}

/** @throws DiaDeEntregaMuyAnterior */
export async function exigirDiaDeEntrega(
  { consultas }: Pick<DependenciasDePagos, 'consultas'>,
  { reciboIds, dia, campo = 'fecha' }: DiaDelPago,
): Promise<void> {
  exigirDiaNoMuyAnterior(await consultas.periodosDe(reciboIds), { dia, campo });
}

/** Lo que se avisa de un día aceptado que cae antes de la planilla; con ISR contado por pago, en qué mes cuenta. */
export async function avisosDelDiaDeEntrega(
  { consultas, politicasDelIsr }: Pick<DependenciasDePagos, 'consultas' | 'politicasDelIsr'>,
  { operador, reciboIds, dia }: DiaDelPago & { operador: Operador },
): Promise<AvisoDePago[]> {
  const conIsr =
    (await politicasDelIsr.mesDeRetencionDelIsr(operador)) === 'pago' && (await consultas.tienenIsr(reciboIds));
  return avisosDelDiaAdelantado(await consultas.periodosDe(reciboIds), { dia, conIsr });
}
