import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { LineaSinPrecio, DescuentoSobreElMaximo, VentaInvalida } from './errores-de-ventas.js';
import { importeBruto, montoEnCentavos, pasaDelPorcentaje } from './importes-de-venta.js';
import type { LineaPedida, TopesDeDescuento } from './calculo-de-lineas.js';
import type { TipoDeProducto } from './producto.js';

interface ProductoConPrecio {
  nombre: string;
  tipo: TipoDeProducto;
  precioEnCentavos: number;
  precioPactado?: boolean;
}

/** El precio escrito en la línea, en centavos; nulo si no se escribió. @throws LineaSinPrecio si es cero. */
function precioEscritoDe({ precioAlVender }: LineaPedida): number | null {
  if (!precioAlVender) return null;
  const centavos = montoEnCentavos(precioAlVender, 'Precio');
  if (centavos <= 0) throw new LineaSinPrecio('Escriba un precio mayor que cero.');
  return centavos;
}

/**
 * La línea pide el permiso para escribir precios: trae uno distinto del que rige o es de un producto cuyo precio se
 * pacta, aunque escriba justo el menor.
 */
export function cambiaElPrecio(pedida: LineaPedida, { precioEnCentavos, precioPactado }: ProductoConPrecio): boolean {
  if (precioPactado) return true;
  const escrito = precioEscritoDe(pedida);
  return escrito !== null && escrito !== precioEnCentavos;
}

/** El precio pactado hay que escribirlo siempre; el menor nunca se cobra por omisión. */
function exigirPrecioPactado({ nombre, precioPactado }: ProductoConPrecio, pedida: LineaPedida): void {
  if (precioPactado && precioEscritoDe(pedida) === null) {
    throw new LineaSinPrecio(`Escriba el precio que pactaron por ${nombre}.`);
  }
}

/**
 * El producto con el precio que se cobra y, si se escribió uno distinto o se pacta, la referencia con que se mide la
 * diferencia. En los demás, un precio igual al normal deja la línea como cualquiera.
 * @throws VentaInvalida en un combo, en un precio de menú del día o junto a un descuento.
 * @throws LineaSinPrecio si el precio se pacta y no se escribió.
 */
export function conElPrecioAlVender<Producto extends ProductoConPrecio>(producto: Producto, pedida: LineaPedida) {
  if (!cambiaElPrecio(pedida, producto)) return { producto, referenciaEnCentavos: null, pactado: false };
  if (producto.tipo === 'combo' || pedida.menuId) {
    throw new VentaInvalida('El precio de un combo o de un menú del día no se cambia al vender.');
  }
  if (pedida.descuento) throw new VentaInvalida('Una línea lleva precio escrito o descuento, no ambos.');
  exigirPrecioPactado(producto, pedida);
  const cobrado = { ...producto, precioEnCentavos: precioEscritoDe(pedida)! };
  return { producto: cobrado, referenciaEnCentavos: producto.precioEnCentavos, pactado: !!producto.precioPactado };
}

export interface PrecioCambiado {
  nombre: string;
  /** El precio normal o el menor sin autorización; nulo si no se escribió otro. */
  referenciaEnCentavos: number | null;
  /** El importe de la línea con el precio cobrado. */
  bruto: number;
  cantidadEnDiezmilesimas: number;
}

/** Lo menos que se cobra por unidad aun con autorización, con el centavo hacia arriba. */
const menorPrecioCon = (referencia: number, maximoEnCentesimas: number): number =>
  Math.ceil((referencia * (10_000 - maximoEnCentesimas)) / 10_000);

/**
 * Lo que la línea deja de cobrar por su precio, que se trata como un descuento. Sin referencia (0) no hay con qué
 * compararse: toda la línea pide permiso o autorización y no se le aplica el tope máximo.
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
    const menor = deCentavos(menorPrecioCon(referencia, topes.maximoEnCentesimas));
    throw new DescuentoSobreElMaximo(
      `La rebaja de «${precio.nombre}» pasa del máximo que permite la empresa: el precio mínimo es Q${menor} por unidad, aun con autorización.`,
    );
  }
  return { enCentavos, sobreElTope: pasaDelPorcentaje(enCentavos, normal, topes.sinPermisoEnCentesimas) };
}
