import { lineasConDescarga, renglonesDeLinea } from '../../../dominio/descarga-de-venta.js';
import type { DescargaDeVenta, DescargaHecha } from './descarga-de-venta.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

export interface VentaPorDescargar {
  entrada: EntradaDeVenta;
  preparada: Omit<VentaPreparada, 'forma'>;
  ventaId: string;
  idsDeLineas: ReadonlyMap<number, string>;
}

/** Se preguntó en el mostrador: la lista vacía dice que no se eligió nada, no que nadie preguntó. */
const renglonesDeLaVenta = ({ preparada, idsDeLineas }: VentaPorDescargar) =>
  preparada.calculo.lineas.flatMap((linea) =>
    renglonesDeLinea({ ...linea, opciones: linea.opciones ?? [] }, idsDeLineas.get(linea.orden)),
  );

const vencidosDeLaVenta = ({ entrada: { operador, solicitud }, preparada }: VentaPorDescargar) => ({
  politica: preparada.loteVencido,
  autorizacionId: solicitud.autorizacionDeLoteVencidoId,
  motivo: solicitud.motivoDeLoteVencido,
  motivoTexto: solicitud.motivoDeLoteVencidoTexto,
  referencia: solicitud.claveDeIdempotencia,
  clienteId: preparada.cliente.id,
  vendidoPor: operador.usuarioId,
});

/**
 * La salida de lo que se entrega al vender; un pedido no descarga hasta entregarse (§4.5), pero guarda lo que el cliente
 * eligió de lo que se hace al momento.
 */
export async function descargarLoEntregado(
  descargas: DescargaDeVenta,
  venta: VentaPorDescargar,
): Promise<DescargaHecha> {
  const {
    entrada: { operador },
    preparada,
    ventaId,
  } = venta;
  const { caja, sinExistencia, entrega } = preparada;
  const { fecha } = preparada.fecha;
  const lineas = renglonesDeLaVenta(venta);
  const entregada = entrega === 'entregada';
  if (!entregada) await descargas.anotarElecciones({ operador, ventaId, fecha }, lineasConDescarga(lineas));
  return descargas.descargar({
    ...{ operador, origenId: ventaId, ventaId, caja, fecha, sinExistencia },
    lineas: entregada ? lineas : [],
    vencidos: vencidosDeLaVenta(venta),
  });
}
