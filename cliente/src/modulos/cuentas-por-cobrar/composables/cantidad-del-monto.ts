/** En una línea vendida por monto manda el dinero: la cantidad se vuelve a sacar de él. Sin Vue. */
import { brutoParaCobrar, cantidadQueCompra } from './importes-del-carrito';
import { precioQueRige } from './precio-escrito';
import { cantidadComoTexto } from './unidades-del-carrito';
import type { LineaDelCarrito } from './edicion-de-venta';

/** La línea con la cantidad de su monto al precio y descuento de ahora; las demás, igual. */
export function conCantidadDelMonto(linea: LineaDelCarrito): LineaDelCarrito {
  const precio = precioQueRige(linea);
  if (linea.montoEnCentavos === undefined || precio <= 0) return linea;
  const bruto = brutoParaCobrar(linea.montoEnCentavos, linea.descuento);
  return { ...linea, cantidad: cantidadComoTexto(cantidadQueCompra(bruto, precio)) };
}
