import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeBancarizacion, type AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { ReciboPorPagar } from '../../../dominio/pagos/datos-de-pago.js';
import { totalDeLosRecibos } from '../../../dominio/pagos/reglas-de-pago.js';
import { avisosDelIsr } from './avisos-del-dia-de-entrega.js';
import { avisosDelDiaDeEntrega } from './dia-de-entrega.js';
import type { DependenciasDePagos } from './dependencias-de-pagos.js';

interface PagoEnEfectivo {
  operador: Operador;
  solicitud: { delDineroGuardado?: boolean | undefined };
  recibos: ReciboPorPagar[];
  /** La de los libros. */
  fecha: string;
  /** El día en que de verdad se entregó. */
  entregadoEl: string;
}

/**
 * La bancarización por recibo (C8), con el día real; y, si ese día no es el de los libros, el mes del ISR y el faltante
 * que un conteo pudo ajustar.
 */
export async function avisosAlPagar(dependencias: DependenciasDePagos, pago: PagoEnEfectivo): Promise<AvisoDePago[]> {
  const { recibos, entregadoEl } = pago;
  const bancarizacion = avisosDeBancarizacion(
    recibos.map((recibo) => ({ nombre: recibo.nombreDelTrabajador, montoCentavos: recibo.netoCentavos })),
    await dependencias.politicas.umbralDeBancarizacion(entregadoEl),
  );
  const reciboIds = recibos.map(({ reciboId }) => reciboId);
  const dia = entregadoEl < pago.fecha ? entregadoEl : pago.fecha;
  const adelantado = await avisosDelDiaDeEntrega(dependencias, { operador: pago.operador, reciboIds, dia });
  return [...adelantado, ...bancarizacion, ...(await avisosDelOtroDia(dependencias, pago))];
}

async function avisosDelOtroDia(dependencias: DependenciasDePagos, pago: PagoEnEfectivo): Promise<AvisoDePago[]> {
  const { operador, solicitud, recibos, fecha, entregadoEl } = pago;
  if (entregadoEl === fecha) return [];
  const reciboIds = recibos.map(({ reciboId }) => reciboId);
  const delIsr = await avisosDelIsr(dependencias, { operador, reciboIds, antes: fecha, despues: entregadoEl });
  if (!solicitud.delDineroGuardado) return delIsr;
  const { avisos } = await dependencias.dineroGuardado.revisar(operador, {
    pagoDePlanillaId: null,
    fechaContable: fecha,
    fechaDeEntrega: entregadoEl,
    montoCentavos: totalDeLosRecibos(recibos),
    anotadoEn: new Date().toISOString(),
  });
  return [...delIsr, ...avisos];
}
