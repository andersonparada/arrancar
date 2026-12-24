import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import { prepararAnulacionDirecta } from '../ventas/anulacion-directa.js';
import type { DependenciasDeAutorizaciones } from './dependencias-de-autorizaciones.js';

interface SolicitudRevisada {
  solicitud: SolicitudDeAutorizacion;
  /** Quienes vendieron o cobraron, si la anulación dice que no se cobró. */
  vetables: string[];
}

/**
 * De una venta sin caja que se anula no vale la huella, el monto ni la acción del navegador: el servidor los saca de la
 * venta, sus pagos y lo que se dice que se regresó.
 * @throws OperacionDeAutorizacionIncompleta si la venta no es la de esa caja o la acción no es anular.
 */
export async function conLaAnulacionDeVenta(
  dependencias: DependenciasDeAutorizaciones,
  operador: Operador,
  solicitud: SolicitudDeAutorizacion,
): Promise<SolicitudRevisada> {
  const pedida = solicitud.anulacionDeVenta;
  if (!pedida) return { solicitud, vetables: [] };
  const venta = await dependencias.ventas.bloquearParaAnular(pedida.ventaId);
  const esSuVenta = venta?.cajaId === solicitud.cajaId && venta.claseDeCaja === 'directa';
  if (solicitud.accion !== 'anular_venta' || !venta || !esSuVenta) throw new OperacionDeAutorizacionIncompleta();
  const revisada = await prepararAnulacionDirecta(dependencias, operador, { ...pedida, venta });
  const { accion, delPasado, hash, montoEnCentavos, vetables } = revisada;
  const monto = deCentavos(montoEnCentavos);
  return { solicitud: { ...solicitud, accion, delPasado, monto, hashDeOperacion: hash }, vetables };
}
