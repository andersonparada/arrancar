import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { BoletaDeTraslado, EstadoDeBoleta } from '../../servicios/traslados.api';

export const ETIQUETAS_DE_ESTADO_DE_BOLETA: Record<EstadoDeBoleta, string> = {
  en_transito: 'En tránsito',
  recibido: 'Recibido',
  anulado: 'Anulado',
};

/** «Boleta de traslado n.º 12»: también el título de la ventana, que da nombre al PDF al guardarlo. */
export const tituloDeLaBoleta = (boleta: Pick<BoletaDeTraslado, 'numero'>): string =>
  `Boleta de traslado n.º ${boleta.numero}`;

/** ¿Se puede recibir? Solo lo que sigue en tránsito; el servidor valida además que el usuario vea el destino. */
export const sePuedeRecibir = (boleta: Pick<BoletaDeTraslado, 'estado'>): boolean => boleta.estado === 'en_transito';

/** ¿Se puede anular? Lo vigente, esté en tránsito o recibido; el servidor valida el resto. */
export const sePuedeAnular = (boleta: Pick<BoletaDeTraslado, 'estado'>): boolean => boleta.estado !== 'anulado';

/** Lo que dice la boleta de su recepción: que sigue pendiente, o cuándo y quién la recibió. */
export function textoDeRecepcion(boleta: BoletaDeTraslado): string {
  if (boleta.estado === 'anulado') return 'Traslado anulado: no se recibió';
  if (boleta.estado === 'en_transito') return 'Pendiente de recibir';
  const fecha = boleta.fechaDeRecepcion ? formatearFecha(boleta.fechaDeRecepcion) : '';
  return [fecha, boleta.recibidoPor].filter(Boolean).join(' · ') || 'Recibido';
}

/** Un artículo de la boleta con su lote y, si se escribió en otra unidad, cómo se escribió. */
export function detalleDeRenglon(renglon: BoletaDeTraslado['renglones'][number]): string {
  const partes: string[] = [];
  if (renglon.loteCodigo) partes.push(`Lote ${renglon.loteCodigo}`);
  if (renglon.cantidadEscrita && renglon.unidadEscritaSimbolo) {
    partes.push(`escrito como ${formatearCantidadDeInventario(renglon.cantidadEscrita, renglon.unidadEscritaSimbolo)}`);
  }
  return partes.join(' · ');
}
