import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeCambioDeMesDelIsr, type PagoDelMes } from '../../../dominio/pagos/cambio-de-mes-del-isr.js';
import { avisoDelMesDelIsr } from '../../../dominio/pagos/correccion-de-pago.js';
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

type ConsultasAlCorregir = ConsultasDelIsr & Pick<DependenciasDePagos, 'pagosDeIsr' | 'isrDelMes'>;

/** El pago a la SAT del mes de ese día contra lo que hoy suman sus planillas. */
async function pagoDelMes({ pagosDeIsr, isrDelMes }: ConsultasAlCorregir, dia: string): Promise<PagoDelMes> {
  const mes = `${dia.slice(0, 7)}-01`;
  const pago = await pagosDeIsr.vigenteDelMes(mes);
  if (!pago) return 'sin_pago';
  const retenido = await isrDelMes.isrRetenidoDelMes(mes, 'pago');
  if (retenido === pago.montoCentavos) return 'cuadrado';
  return retenido > pago.montoCentavos ? 'falta' : 'sobra';
}

/** Ya corregido el pago: el ISR pasó de un mes a otro y alguno puede estar pagado a la SAT. */
export async function avisosDelIsrAlCorregir(
  dependencias: ConsultasAlCorregir,
  cambio: CambioDelDia,
): Promise<AvisoDePago[]> {
  if (!(await cuentaElIsr(dependencias, cambio))) return [];
  const { antes, despues } = cambio;
  return avisoDeCambioDeMesDelIsr({
    ...{ antes, despues },
    origen: await pagoDelMes(dependencias, antes),
    destino: await pagoDelMes(dependencias, despues),
  });
}
