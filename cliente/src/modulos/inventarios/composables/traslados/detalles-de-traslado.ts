import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Documento } from '../../servicios/documentos.api';

/** «Traslado n.º 12». */
export const tituloDeTraslado = (documento: Pick<Documento, 'numero'>): string => `Traslado n.º ${documento.numero}`;

/** Lo que muestra la tarjeta de un traslado: fecha, de dónde a dónde y quién lo lleva. */
export function detallesDeLaTarjetaDeTraslado(documento: Documento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(documento.fecha) },
    { etiqueta: 'Artículos', valor: String(documento.renglones.length) },
    { etiqueta: 'Sale de', valor: formatearTexto(documento.bodegaNombre) },
    { etiqueta: 'Va a', valor: formatearTexto(documento.bodegaDeDestinoNombre) },
  ];
  if (documento.entregadoA) detalles.push({ etiqueta: 'Lo lleva', valor: documento.entregadoA });
  return detalles;
}
