import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { FaltaMotivoDeLoteVencido } from '../../../dominio/errores-de-descarga.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import type { PreparadorDeVencidos } from '../vencidos/preparador-de-vencidos.js';
import { hashDeLotesVencidos } from '../ventas/hashes-de-venta.js';

/**
 * Para sacar un lote vencido, la caja, la huella y el monto los pone el servidor a partir de lo que se quiere sacar:
 * lo que traiga la solicitud no cuenta.
 * @throws OperacionDeAutorizacionIncompleta, FaltaMotivoDeLoteVencido y las del cálculo de lo vencido.
 */
export async function conLoVencido(
  preparador: PreparadorDeVencidos,
  operador: Operador,
  { solicitud, escribePrecio }: { solicitud: SolicitudDeAutorizacion; escribePrecio: boolean },
): Promise<SolicitudDeAutorizacion> {
  if (solicitud.accion !== 'vender_lote_vencido') return solicitud;
  if (!solicitud.vencidos) throw new OperacionDeAutorizacionIncompleta();
  const { caja, referencia, clienteId, motivo, detalle } = await preparador.calcular(
    operador,
    solicitud.vencidos,
    escribePrecio,
  );
  if (!motivo) throw new FaltaMotivoDeLoteVencido();
  const hashDeOperacion = hashDeLotesVencidos({
    ...{ cajaId: caja.id, referencia, clienteId, motivo },
    lotes: detalle.lotes,
  });
  return { ...solicitud, cajaId: caja.id, hashDeOperacion, monto: deCentavos(detalle.montoEnCentavos) };
}
