import { renglonesDeLinea } from '../../../dominio/descarga-de-venta.js';
import type { DescargaDeVenta, DescargaHecha } from './descarga-de-venta.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

export interface VentaPorDescargar {
  entrada: EntradaDeVenta;
  preparada: Omit<VentaPreparada, 'forma'>;
  ventaId: string;
  idsDeLineas: ReadonlyMap<number, string>;
}

/** La salida de lo que se entrega al vender; un pedido no descarga hasta entregarse (§4.5). */
export function descargarLoEntregado(
  descargas: DescargaDeVenta,
  { entrada: { operador, solicitud }, preparada, ventaId, idsDeLineas }: VentaPorDescargar,
): Promise<DescargaHecha> {
  const entregadas = preparada.entrega === 'entregada' ? preparada.calculo.lineas : [];
  return descargas.descargar({
    operador,
    origenId: ventaId,
    ventaId,
    caja: preparada.caja,
    fecha: preparada.fecha.fecha,
    lineas: entregadas.flatMap((linea) => renglonesDeLinea(linea, idsDeLineas.get(linea.orden))),
    sinExistencia: preparada.sinExistencia,
    vencidos: {
      politica: preparada.loteVencido,
      autorizacionId: solicitud.autorizacionDeLoteVencidoId,
      motivo: solicitud.motivoDeLoteVencido,
      motivoTexto: solicitud.motivoDeLoteVencidoTexto,
      referencia: solicitud.claveDeIdempotencia,
      clienteId: preparada.cliente.id,
      vendidoPor: operador.usuarioId,
    },
  });
}
