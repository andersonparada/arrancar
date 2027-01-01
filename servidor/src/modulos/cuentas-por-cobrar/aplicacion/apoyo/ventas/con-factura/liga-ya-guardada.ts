import { aCentavos } from '../../../../../core/compartido/dominio/centavos.js';
import type { SolicitudDeVentaConFactura } from '../../../dto/venta-con-factura.dto.js';
import type { FacturaQueYaCubre, RepositorioDeLigas, VentaParaLigar } from '../../../puertos/puertos-de-ligas.js';

const igual = (a: string | null, b: string) => (a ?? '').toUpperCase() === b.trim().toUpperCase();

const esLaMisma = (guardada: FacturaQueYaCubre, factura: SolicitudDeVentaConFactura): boolean =>
  igual(guardada.autorizacion, factura.autorizacion) &&
  igual(guardada.serie, factura.serie) &&
  igual(guardada.numero, factura.numero) &&
  guardada.fecha === factura.fechaDeEmision &&
  guardada.totalCentavos === aCentavos(factura.total) &&
  guardada.clienteId === factura.clienteId;

const cubiertaPor = (venta: VentaParaLigar, factura: SolicitudDeVentaConFactura, cuantas: number) =>
  venta.ligadaA?.ventas === cuantas && esLaMisma(venta.ligadaA, factura);

/**
 * Un «sí» que ya se guardó y se envía otra vez (se perdió la respuesta, o dos envíos a la vez): si la factura es la
 * misma y cubre justo esas ventas, devuelve la primera y el documento; si no, nulo. Deja las ventas bloqueadas.
 */
export async function ligaYaGuardada(
  ligas: Pick<RepositorioDeLigas, 'paraLigar'>,
  factura: SolicitudDeVentaConFactura,
): Promise<{ venta: VentaParaLigar; documentoId: string } | null> {
  const ids = [...new Set(factura.ventasAnotadas)];
  const ventas = await ligas.paraLigar(ids);
  const completa = ventas.length === ids.length && ventas.every((venta) => cubiertaPor(venta, factura, ids.length));
  return completa ? { venta: ventas[0]!, documentoId: ventas[0]!.ligadaA!.documentoId } : null;
}
