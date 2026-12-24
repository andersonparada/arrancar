import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { hashDelCobroDirecto } from '../../../dominio/cobros/controles-del-directo.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';

/**
 * De un cobro directo pedido desde «Cobrar» no vale la huella ni el monto del navegador: el servidor los calcula con el
 * cobro tal como se va a registrar. Sin `cobroDirecto` la solicitud sigue
 * igual (la venta directa trae su huella), y esa autorización no sirve para «Cobrar» (`hashDeLaOperacion`).
 * @throws OperacionDeAutorizacionIncompleta si el cobro viene con otra acción.
 */
export async function conElCobroDirecto(
  reloj: Reloj,
  operador: Operador,
  solicitud: SolicitudDeAutorizacion,
): Promise<SolicitudDeAutorizacion> {
  const cobro = solicitud.cobroDirecto;
  if (!cobro) return solicitud;
  if (solicitud.accion !== 'cobro_directo_sobre_tope') throw new OperacionDeAutorizacionIncompleta();
  const montoCentavos = aCentavos(cobro.monto);
  const hashDeOperacion = hashDelCobroDirecto({
    ...cobro,
    montoCentavos,
    fecha: cobro.fecha ?? (await reloj.hoy(operador)),
    documentos: cobro.documentos.map(({ cargoId, monto }) => ({ cargoId, montoCentavos: aCentavos(monto) })),
  });
  return { ...solicitud, monto: deCentavos(montoCentavos), hashDeOperacion };
}
