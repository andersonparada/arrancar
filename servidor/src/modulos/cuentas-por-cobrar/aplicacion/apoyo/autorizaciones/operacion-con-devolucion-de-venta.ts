import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import { huellaDeLaDevolucion } from '../devoluciones-de-venta/huella.js';
import type { PreparadorDeLaDevolucion } from '../devoluciones-de-venta/preparador.js';

/**
 * De una devolución de venta no vale la huella ni el monto del navegador: el servidor los calcula de la venta y de lo
 * que se quiere devolver.
 * @throws OperacionDeAutorizacionIncompleta si la venta no es de esa caja o la acción no es devolver.
 */
export async function conLaDevolucionDeVenta(
  preparador: Pick<PreparadorDeLaDevolucion, 'preparar'>,
  operador: Operador,
  solicitud: SolicitudDeAutorizacion,
): Promise<SolicitudDeAutorizacion> {
  const pedida = solicitud.devolucionDeVenta;
  if (!pedida) return solicitud;
  const plan = await preparador.preparar(pedida, operador);
  if (solicitud.accion !== 'devolver_venta' || plan.venta.cajaId !== solicitud.cajaId) {
    throw new OperacionDeAutorizacionIncompleta();
  }
  const { totalCentavos, reparto, medio } = plan;
  const loAutorizado = { totalCentavos, entregadoCentavos: reparto.entregadoCentavos, medioId: medio?.id ?? null };
  return {
    ...solicitud,
    monto: deCentavos(totalCentavos),
    hashDeOperacion: huellaDeLaDevolucion(pedida, loAutorizado),
  };
}
