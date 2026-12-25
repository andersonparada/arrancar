import { ProductoFueraDelMenu } from './errores-de-menus.js';
import { montoEnCentavos } from './importes-de-venta.js';

/** Por menú, el precio del día en centavos de cada producto que ofrece; nulo = el precio del producto. */
export type MenusDelDia = ReadonlyMap<string, ReadonlyMap<string, number | null>>;

/**
 * El producto con el precio que rige: si la línea nombra un menú, el del día (S-09: el precio siempre lo pone el
 * servidor).
 * @throws ProductoFueraDelMenu si ese menú no está activo el día de la venta o no ofrece el producto.
 */
export function conElPrecioDelMenu<Producto extends { id: string; nombre: string; precioEnCentavos: number }>(
  producto: Producto,
  menuId: string | null | undefined,
  menus: MenusDelDia | undefined,
): Producto {
  if (!menuId) return producto;
  const menu = menus?.get(menuId);
  if (!menu?.has(producto.id)) throw new ProductoFueraDelMenu(producto.nombre);
  return { ...producto, precioEnCentavos: menu.get(producto.id) ?? producto.precioEnCentavos };
}

/** El precio que dice la factura hecha en otro sistema manda sobre el del producto (VCJ-9). */
export function conElPrecioEscrito<Producto extends { precioEnCentavos: number }>(
  producto: Producto,
  precio: string | null | undefined,
): Producto {
  return precio ? { ...producto, precioEnCentavos: montoEnCentavos(precio, 'Precio') } : producto;
}
