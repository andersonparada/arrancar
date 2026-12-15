import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Suministro } from '../../servicios/suministros.api';

/** El título de la tarjeta: el alimento y el lote que lo recibió. */
export const tituloDeSuministro = (suministro: Suministro): string =>
  `${suministro.articuloNombre} a ${suministro.loteCodigo}`;

/** Lo que muestra la tarjeta del suministro; `nombreDeBodega` viene de Inventarios y puede faltar si no se ve. */
export function detallesDeSuministro(suministro: Suministro, nombreDeBodega: string | null): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(suministro.fecha) },
    { etiqueta: 'Cantidad', valor: formatearCantidadDeInventario(suministro.cantidad) },
  ];
  if (suministro.kilos)
    detalles.push({ etiqueta: 'Kilos', valor: formatearCantidadDeInventario(suministro.kilos, 'kg') });
  if (nombreDeBodega) detalles.push({ etiqueta: 'Bodega', valor: nombreDeBodega });
  if (suministro.observaciones)
    detalles.push({ etiqueta: 'Observaciones', valor: suministro.observaciones, largo: true });
  if (suministro.estado === 'anulado' && suministro.motivoDeAnulacion)
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: suministro.motivoDeAnulacion, largo: true });
  return detalles;
}
