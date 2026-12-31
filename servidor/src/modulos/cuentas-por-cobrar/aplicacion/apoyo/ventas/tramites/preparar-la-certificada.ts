import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import {
  esCertificadaPorElCertificador,
  motivoDeAnulacionDeVenta,
  type AnulacionDeFactura,
} from '../../../../dominio/anulacion-de-venta-con-factura.js';
import { VentaYaAnulada } from '../../../../dominio/errores-de-ventas.js';
import { CAUSA_DEL_TRAMITE, exigirCausaDelCertificador } from '../../../../dominio/tramite-fel.js';
import type { SolicitudDeAnulacion } from '../../../dto/venta.dto.js';
import type { VentaParaAnular } from '../../../puertos/puertos-de-ventas.js';
import { bloquearVentaPorAnular, type PedidoDeEjecucion } from '../anulacion/ejecucion-de-la-anulacion.js';
import type { DependenciasDeTramites } from './dependencias-de-tramites.js';

export const facturaAnuladaHoy = (hoy: string): AnulacionDeFactura => ({ causa: CAUSA_DEL_TRAMITE, fecha: hoy });

function exigirVigente(venta: VentaParaAnular): void {
  if (!esCertificadaPorElCertificador(venta)) throw new VentaYaAnulada('La venta ya está anulada.');
}

/**
 * La venta certificada, bloqueada, con la causa que le toca.
 * @throws ErrorDeCapturaConCertificador, VentaYaAnulada, VentaRegularizada o VentaConDevoluciones
 */
export async function prepararLaCertificada(
  dependencias: DependenciasDeTramites,
  operador: Operador,
  solicitud: SolicitudDeAnulacion,
): Promise<PedidoDeEjecucion> {
  // La causa se deja como llegó: con ella se pidió la autorización.
  exigirCausaDelCertificador(solicitud);
  const motivo = motivoDeAnulacionDeVenta({ ...solicitud, causa: CAUSA_DEL_TRAMITE });
  const venta = await bloquearVentaPorAnular(dependencias, solicitud.ventaId, { revisar: exigirVigente });
  const hoy = await dependencias.reloj.hoy(operador);
  return { operador, solicitud, venta, motivo, hoy, factura: facturaAnuladaHoy(hoy) };
}
