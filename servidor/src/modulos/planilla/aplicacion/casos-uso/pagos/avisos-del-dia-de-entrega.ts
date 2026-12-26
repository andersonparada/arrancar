import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeCambioDeMesDelIsr, avisoDelMesDelIsr } from '../../../dominio/pagos/correccion-de-pago.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';

export interface CambioDelDia {
  operador: Operador;
  reciboIds: string[];
  antes: string;
  despues: string;
}

type ConsultasDelIsr = Pick<DependenciasDePagos, 'politicasDelIsr' | 'consultas'>;

/** Si el ISR retenido se cuenta por mes de pago y esos recibos lo llevan. */
async function cuentaElIsr(
  { politicasDelIsr, consultas }: ConsultasDelIsr,
  { operador, reciboIds }: Pick<CambioDelDia, 'operador' | 'reciboIds'>,
): Promise<boolean> {
  return (await politicasDelIsr.mesDeRetencionDelIsr(operador)) === 'pago' && (await consultas.tienenIsr(reciboIds));
}

/** Al pagar con otro día de entrega: en qué mes cuenta el ISR. */
export async function avisosDelIsr(dependencias: ConsultasDelIsr, cambio: CambioDelDia): Promise<AvisoDePago[]> {
  return (await cuentaElIsr(dependencias, cambio)) ? avisoDelMesDelIsr(cambio.antes, cambio.despues) : [];
}

/** Al corregir: el ISR pasa de un mes a otro y alguno puede estar ya pagado a la SAT. */
export async function avisosDelIsrAlCorregir(
  dependencias: ConsultasDelIsr & Pick<DependenciasDePagos, 'pagosDeIsr'>,
  cambio: CambioDelDia,
): Promise<AvisoDePago[]> {
  if (!(await cuentaElIsr(dependencias, cambio))) return [];
  const pagado = async (dia: string) => (await dependencias.pagosDeIsr.vigenteDelMes(`${dia.slice(0, 7)}-01`)) !== null;
  const { antes, despues } = cambio;
  return avisoDeCambioDeMesDelIsr({
    ...{ antes, despues },
    origenPagado: await pagado(antes),
    destinoPagado: await pagado(despues),
  });
}
