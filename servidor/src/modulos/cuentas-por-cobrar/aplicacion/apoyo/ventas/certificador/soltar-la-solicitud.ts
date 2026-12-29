import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import { estaSinCertificar, exigirLaMercaderiaDeVuelta } from '../../../../dominio/anulacion-de-venta-con-factura.js';
import type { SolicitudDeAnulacion } from '../../../dto/venta.dto.js';
import type { SolicitudesDeLaVenta } from '../../../puertos/puertos-de-certificacion-de-venta.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';
import { tieneMercaderia } from '../reversion-de-descarga.js';

interface Anulada {
  operador: Operador;
  venta: VentaParaAnular;
  solicitud: SolicitudDeAnulacion;
}

/**
 * Antes de anular una venta sin certificar: que vuelva toda la mercadería y que su factura no salga después. Corre en la
 * transacción de la anulación, así que si algo falla la solicitud queda como estaba.
 * @throws CancelacionSinLaMercaderia o SolicitudEnCurso.
 */
export async function soltarLaSolicitud(
  { solicitudesDeFactura }: { solicitudesDeFactura: SolicitudesDeLaVenta },
  { operador, venta, solicitud }: Anulada,
): Promise<void> {
  if (!estaSinCertificar(venta)) return;
  if (tieneMercaderia(venta)) exigirLaMercaderiaDeVuelta(solicitud.mercaderia);
  await solicitudesDeFactura.cerrar(operador, venta.id);
}
