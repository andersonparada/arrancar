import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import type { RepositorioDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import { hashDeAutorizacionDeVenta } from '../ventas/hashes-de-venta.js';

/**
 * La huella de rebajar una venta (o de dejar sin efecto un cobro que se le sumó) la calcula el servidor de la venta y
 * del monto; no vale la del navegador.
 * @throws OperacionDeAutorizacionIncompleta si la venta no es de esa caja o la acción no es rebajar.
 */
export async function conLaRebaja(
  ventas: Pick<RepositorioDeDevolucionesDeVenta, 'leerVenta'>,
  solicitud: SolicitudDeAutorizacion,
): Promise<SolicitudDeAutorizacion> {
  const pedida = solicitud.rebajaDeVenta;
  if (!pedida) return solicitud;
  const venta = await ventas.leerVenta(pedida.ventaId);
  if (solicitud.accion !== 'rebajar_venta' || venta?.cajaId !== solicitud.cajaId || !solicitud.monto) {
    throw new OperacionDeAutorizacionIncompleta();
  }
  const hashDeOperacion = hashDeAutorizacionDeVenta({
    ...{ accion: 'rebajar_venta', cajaId: venta.cajaId, referencia: venta.id },
    montoEnCentavos: aCentavos(solicitud.monto),
  });
  return { ...solicitud, hashDeOperacion };
}
