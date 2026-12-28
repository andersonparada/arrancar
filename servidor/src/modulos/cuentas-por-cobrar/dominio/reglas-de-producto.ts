import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { enDiezmilesimas } from './reparto-de-combo.js';

export const TIPOS_DE_PRODUCTO = ['articulo', 'platillo', 'servicio', 'bien_sin_existencia', 'combo'] as const;
export const DESCARGAS_DE_PRODUCTO = ['existencia', 'receta', 'ninguna'] as const;
export type TipoDeProducto = (typeof TIPOS_DE_PRODUCTO)[number];
export type DescargaDeProducto = (typeof DESCARGAS_DE_PRODUCTO)[number];

/** Un componente de un combo: qué producto y cuántas unidades (hasta 4 decimales, como texto). */
export interface ComponenteDeCombo {
  productoId: string;
  cantidad: string;
}

/** Un dato del producto no cumple sus reglas. */
export class ProductoInvalido extends DatoInvalido {
  readonly codigo = 'producto_invalido';
}

/** El precio más alto que cabe en `numeric(14,2)`, en centavos. */
const PRECIO_MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

/** Recorta el texto y exige que no quede vacío. */
export function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new ProductoInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** Recorta el texto; vacío es sin dato. */
export const textoOpcional = (texto: string | null): string | null => texto?.trim() || null;

/** Artículo y platillo apuntan a Inventarios; los demás tipos, a ninguno (§24.2). */
export function exigirArticuloSegunTipo(tipo: TipoDeProducto, articuloId: string | null): void {
  const llevaArticulo = tipo === 'articulo' || tipo === 'platillo';
  if (llevaArticulo && !articuloId) throw new ProductoInvalido('Elija el artículo de Inventarios que se vende.');
  if (!llevaArticulo && articuloId)
    throw new ProductoInvalido('Este tipo de producto no lleva artículo de Inventarios.');
}

/** Qué se descarga al vender: el artículo, o el platillo por existencia o por receta; lo demás, nada. */
export function descargaSegunTipo(tipo: TipoDeProducto, pedida: DescargaDeProducto | null): DescargaDeProducto {
  const esperada: DescargaDeProducto = tipo === 'articulo' ? 'existencia' : 'ninguna';
  if (tipo === 'platillo') {
    if (pedida === 'ninguna') throw new ProductoInvalido('Un platillo descarga por existencia o por receta.');
    return pedida ?? 'existencia';
  }
  if (pedida && pedida !== esperada)
    throw new ProductoInvalido(`La descarga de este tipo de producto es «${esperada}».`);
  return esperada;
}

/**
 * El precio es un monto con dos decimales que cabe en la base y es mayor que cero; con el precio pactado en cada venta
 * es el menor sin autorización y puede ser cero.
 */
export function exigirPrecio(precio: string, { puedeSerCero = false } = {}): string {
  const limpio = precio.trim();
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(limpio))
    throw new ProductoInvalido('Escriba un precio válido, con hasta dos decimales.');
  const centavos = aCentavos(limpio);
  if ((centavos <= 0 && !puedeSerCero) || centavos > PRECIO_MAXIMO_EN_CENTAVOS)
    throw new ProductoInvalido('El precio debe ser mayor que cero.');
  return limpio;
}

/** Las dos casillas del producto: cuál admite cada tipo. */
export function exigirCasillasSegunTipo(
  tipo: TipoDeProducto,
  { precioAlVender, fueraDeBodega }: { precioAlVender: boolean; fueraDeBodega: boolean },
): void {
  if (precioAlVender && tipo === 'combo')
    throw new ProductoInvalido('El precio de un combo no se pacta en cada venta.');
  if (fueraDeBodega && tipo !== 'bien_sin_existencia') {
    throw new ProductoInvalido('«No pasa por bodega» es solo para un bien sin control de existencia.');
  }
}

/** Una cantidad de componente: hasta 4 decimales y mayor que cero. */
function exigirCantidad(cantidad: string): void {
  const limpia = cantidad.trim();
  if (!/^\d{1,10}(\.\d{1,4})?$/.test(limpia) || enDiezmilesimas(limpia) <= 0) {
    throw new ProductoInvalido('La cantidad de cada componente debe ser mayor que cero, con hasta 4 decimales.');
  }
}

/** Solo un combo tiene componentes; son al menos uno, sin repetir y con un centavo de precio para cada uno. */
export function exigirComponentesSegunTipo(
  tipo: TipoDeProducto,
  componentes: readonly ComponenteDeCombo[],
  precio: string,
): void {
  if (tipo !== 'combo') {
    if (componentes.length > 0) throw new ProductoInvalido('Solo un combo tiene componentes.');
    return;
  }
  if (componentes.length === 0) throw new ProductoInvalido('Un combo necesita al menos un componente.');
  if (new Set(componentes.map((c) => c.productoId)).size !== componentes.length) {
    throw new ProductoInvalido('Un componente no puede repetirse en el combo.');
  }
  componentes.forEach((componente) => exigirCantidad(componente.cantidad));
  if (aCentavos(precio) < componentes.length) {
    throw new ProductoInvalido('El precio del combo no alcanza para un centavo por componente (combo_sin_reparto).');
  }
}
