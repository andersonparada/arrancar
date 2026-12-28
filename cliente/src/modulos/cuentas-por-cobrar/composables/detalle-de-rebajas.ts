/** Lo que ve quien autoriza una rebaja: producto, cantidad, precio normal y escrito. Sin Vue. */
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { rebajaDeLinea, totalDeLinea, type LineaDelCarrito } from './edicion-de-venta';
import { avisoDelPactado, precioQueRige } from './precio-escrito';

const monto = (centavos: number) => formatearMonto(centavosATexto(centavos));

/** Con el precio pactado no se dice cuál es el menor. */
function textoDeRebaja(linea: LineaDelCarrito): string {
  if (linea.pactado) return avisoDelPactado(linea, { nombre: linea.nombre, total: totalDeLinea(linea) })!;
  return `${linea.nombre}: ${linea.cantidad} a ${monto(precioQueRige(linea))} (normal ${monto(linea.precioEnCentavos)})`;
}

export const detalleDeRebajas = (lineas: readonly LineaDelCarrito[]): string[] =>
  lineas.filter((linea) => rebajaDeLinea(linea) > 0).map((linea) => textoDeRebaja(linea));
