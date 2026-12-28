/** Lo que cada línea dice junto a su precio: «Q por quintal», con IVA incluido donde corresponde. Sin Vue. */
import type { ArticuloDelMostrador, ProductoDelMostrador } from '../servicios/mostrador.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import type { DetalleDeLinea } from './lotes-en-pantalla';

export interface CatalogoDePrecios {
  productos: readonly ProductoDelMostrador[];
  articulos: readonly ArticuloDelMostrador[];
  preciosConIva: boolean;
}

export function conUnidades(
  detalles: Record<string, DetalleDeLinea>,
  lineas: readonly LineaDelCarrito[],
  { productos, articulos, preciosConIva }: CatalogoDePrecios,
): Record<string, DetalleDeLinea> {
  const conPrecio = lineas.map(({ productoId }) => {
    const producto = productos.find((p) => p.id === productoId);
    const unidad = articulos.find((a) => a.articuloId === producto?.articuloId)?.unidad;
    const detalle = detalles[productoId] ?? { partes: [], aviso: null };
    const conIva = preciosConIva && producto?.claseFiscal === 'gravada';
    return [productoId, { ...detalle, ...(unidad ? { unidad } : {}), conIva }] as const;
  });
  return { ...detalles, ...Object.fromEntries(conPrecio) };
}
