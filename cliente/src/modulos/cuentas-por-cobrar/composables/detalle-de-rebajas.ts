/** Lo que ve quien autoriza una rebaja: producto, cantidad, precio normal y escrito. Sin Vue. */
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { rebajaDeLinea, type LineaDelCarrito } from './edicion-de-venta';
import { precioQueRige } from './precio-escrito';

const monto = (centavos: number) => formatearMonto(centavosATexto(centavos));

export const detalleDeRebajas = (lineas: readonly LineaDelCarrito[]): string[] =>
  lineas
    .filter((linea) => rebajaDeLinea(linea) > 0)
    .map(
      (linea) =>
        `${linea.nombre}: ${linea.cantidad} a ${monto(precioQueRige(linea))} (normal ${monto(linea.precioEnCentavos)})`,
    );
