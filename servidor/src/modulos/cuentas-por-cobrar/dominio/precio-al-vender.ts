import { LineaSinPrecio, DescuentoSobreElMaximo, VentaInvalida } from './errores-de-ventas.js';
import { importeBruto, montoEnCentavos, pasaDelPorcentaje } from './importes-de-venta.js';
import type { LineaPedida, TopesDeDescuento } from './calculo-de-lineas.js';
import type { TipoDeProducto } from './producto.js';

interface ProductoConPrecio {
  nombre: string;
  tipo: TipoDeProducto;
  precioEnCentavos: number;
}

/** El precio escrito en la línea, en centavos; nulo si no se escribió. @throws LineaSinPrecio si es cero. */
function precioEscritoDe({ precioAlVender }: LineaPedida): number | null {
  if (!precioAlVender) return null;
  const centavos = montoEnCentavos(precioAlVender, 'Precio');
  if (centavos <= 0) throw new LineaSinPrecio('Escriba un precio mayor que cero.');
  return centavos;
}

/** La línea trae un precio distinto del que rige: es lo que pide el permiso para escribirlo. */
export function cambiaElPrecio(pedida: LineaPedida, { precioEnCentavos }: ProductoConPrecio): boolean {
  const escrito = precioEscritoDe(pedida);
  return escrito !== null && escrito !== precioEnCentavos;
}

/**
 * El producto con el precio que se cobra y, si se escribió uno distinto, el normal con que se mide la diferencia. Un
 * precio igual al normal deja la línea como cualquiera.
 * @throws VentaInvalida en un combo, en un precio de menú del día o junto a un descuento.
 */
export function conElPrecioAlVender<Producto extends ProductoConPrecio>(producto: Producto, pedida: LineaPedida) {
  if (!cambiaElPrecio(pedida, producto)) return { producto, referenciaEnCentavos: null };
  if (producto.tipo === 'combo' || pedida.menuId) {
    throw new VentaInvalida('El precio de un combo o de un menú del día no se cambia al vender.');
  }
  if (pedida.descuento) throw new VentaInvalida('Una línea lleva precio escrito o descuento, no ambos.');
  const cobrado = { ...producto, precioEnCentavos: precioEscritoDe(pedida)! };
  return { producto: cobrado, referenciaEnCentavos: producto.precioEnCentavos };
}

export interface PrecioCambiado {
  /** El precio normal; nulo si no se escribió otro. */
  referenciaEnCentavos: number | null;
  /** El importe de la línea con el precio cobrado. */
  bruto: number;
  cantidadEnDiezmilesimas: number;
}

/**
 * Lo que la línea deja de cobrar por su precio, que se trata como un descuento. Un producto sin precio no tiene con
 * qué compararse: toda la línea pide permiso o autorización y no se le aplica el tope máximo.
 * @throws DescuentoSobreElMaximo si la rebaja pasa del máximo de la empresa.
 * @throws VentaInvalida si la línea queda sin total.
 */
export function rebajaDeLinea(precio: PrecioCambiado, topes: TopesDeDescuento) {
  const { referenciaEnCentavos: referencia, bruto, cantidadEnDiezmilesimas: cantidad } = precio;
  if (referencia === null) return { enCentavos: 0, sobreElTope: false };
  if (bruto <= 0) throw new VentaInvalida('La cantidad es demasiado pequeña para ese precio.');
  if (referencia === 0) return { enCentavos: bruto, sobreElTope: true };
  const normal = importeBruto(referencia, cantidad);
  const enCentavos = Math.max(0, normal - bruto);
  if (pasaDelPorcentaje(enCentavos, normal, topes.maximoEnCentesimas)) {
    throw new DescuentoSobreElMaximo('La rebaja del precio pasa del máximo que permite la empresa.');
  }
  return { enCentavos, sobreElTope: pasaDelPorcentaje(enCentavos, normal, topes.sinPermisoEnCentesimas) };
}
