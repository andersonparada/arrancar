/** Lo que dice el precio de una compra: lo quita el servidor a quien no tiene `ganaderia.compras.ver` (§11.1). */
interface ConPreciosDeCompra {
  precioTotal?: string | null;
  precioIncluyeIva?: boolean | null;
  moneda?: string | null;
}

/** Lo que dice el precio de una venta: lo quita el servidor a quien no tiene `ganaderia.ventas.ver` (§11.1). */
interface ConPreciosDeVenta {
  precioPorKg?: string | null;
  precioTotal?: string | null;
  moneda?: string | null;
}

/** La compra sin `precioTotal`, `precioIncluyeIva` ni `moneda`: no basta con ocultarlos en la pantalla. */
export function sinPreciosDeCompra<T extends ConPreciosDeCompra>(compra: T): Omit<T, keyof ConPreciosDeCompra> {
  const { precioTotal, precioIncluyeIva, moneda, ...resto } = compra;
  return resto;
}

/** La venta sin `precioPorKg`, `precioTotal` ni `moneda`: no basta con ocultarlos en la pantalla. */
export function sinPreciosDeVenta<T extends ConPreciosDeVenta>(venta: T): Omit<T, keyof ConPreciosDeVenta> {
  const { precioPorKg, precioTotal, moneda, ...resto } = venta;
  return resto;
}
