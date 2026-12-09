import {
  ArticuloNoEsProducto,
  CalidadesEnUnidadesDistintas,
  ProductoDeCultivoInvalido,
} from './errores-de-productos.js';

export type PapelDeProducto = 'principal' | 'coproducto' | 'subproducto';

/** Lo que el usuario escribe de un producto de un cultivo (§5.3 y §22.3); los decimales viajan como texto. */
export interface DatosDeProducto {
  articuloId: string;
  /** Nulo: el producto sale en cualquier destino (el frijol de la milpa). */
  destinoId: string | null;
  papel: PapelDeProducto;
  precioDeReferencia: string | null;
  costosDeVentaEstimados: string | null;
  cuentaEnProduccion: boolean;
  mermaNormalPct: string | null;
}

/** Lo que el dominio necesita saber del artículo de Inventarios. */
export interface ArticuloDeProducto {
  id: string;
  nombre: string;
  activo: boolean;
  tipoDeInventario: string;
  unidadBaseId: string;
}

const SIN_DESTINO = 'sin-destino';
const DECIMAL = /^\d+(\.\d+)?$/;

const llaveDeDestino = (producto: DatosDeProducto) => producto.destinoId ?? SIN_DESTINO;

function exigirDecimal(valor: string | null, campo: string, { minimo, maximo }: { minimo: number; maximo: number }) {
  if (valor === null) return;
  if (!DECIMAL.test(valor)) throw new ProductoDeCultivoInvalido(`"${campo}" debe ser un número.`);
  const numero = Number(valor);
  if (numero < minimo || numero > maximo)
    throw new ProductoDeCultivoInvalido(`"${campo}" va entre ${minimo} y ${maximo}.`);
}

/** Un producto por sí solo: precio de referencia obligatorio fuera del principal, y porcentajes en rango. */
function exigirProductoValido(producto: DatosDeProducto): void {
  exigirDecimal(producto.costosDeVentaEstimados, 'Costos de venta estimados', { minimo: 0, maximo: 100 });
  exigirDecimal(producto.mermaNormalPct, 'Merma normal', { minimo: 0, maximo: 90 });
  exigirDecimal(producto.precioDeReferencia, 'Precio de referencia', { minimo: 0, maximo: Number.MAX_SAFE_INTEGER });
  const precio = producto.precioDeReferencia;
  if (precio !== null && !/[1-9]/.test(precio))
    throw new ProductoDeCultivoInvalido('El precio de referencia debe ser mayor que cero.');
  if (producto.papel !== 'principal' && precio === null)
    throw new ProductoDeCultivoInvalido('Un coproducto o subproducto necesita su precio de referencia.');
}

function exigirSinRepetidos(productos: readonly DatosDeProducto[]): void {
  const vistos = new Set<string>();
  for (const producto of productos) {
    const llave = `${producto.articuloId}|${llaveDeDestino(producto)}`;
    if (vistos.has(llave)) throw new ProductoDeCultivoInvalido('Un mismo artículo no se repite en el mismo destino.');
    vistos.add(llave);
  }
}

/** Un solo principal por destino, y al menos uno si hay productos. */
function exigirUnPrincipalPorDestino(productos: readonly DatosDeProducto[]): void {
  const principales = productos.filter((producto) => producto.papel === 'principal');
  if (productos.length > 0 && principales.length === 0)
    throw new ProductoDeCultivoInvalido('El cultivo necesita un producto principal.');
  const destinos = new Set(principales.map(llaveDeDestino));
  if (destinos.size !== principales.length)
    throw new ProductoDeCultivoInvalido('Solo puede haber un producto principal por destino.');
}

function exigirArticulos(productos: readonly DatosDeProducto[], articulos: ReadonlyMap<string, ArticuloDeProducto>) {
  for (const { articuloId } of productos) {
    const articulo = articulos.get(articuloId);
    if (!articulo) throw new ProductoDeCultivoInvalido('Uno de los artículos elegidos no existe.');
    if (!articulo.activo || articulo.tipoDeInventario !== 'producto_terminado')
      throw new ArticuloNoEsProducto(articulo.nombre);
  }
}

/** Las calidades que cuentan en la producción de un mismo destino se suman, así que comparten unidad base (§22.4). */
function exigirUnidadesSumables(
  productos: readonly DatosDeProducto[],
  articulos: ReadonlyMap<string, ArticuloDeProducto>,
) {
  const unidadPorDestino = new Map<string, string>();
  for (const producto of productos.filter((p) => p.cuentaEnProduccion)) {
    const unidad = articulos.get(producto.articuloId)!.unidadBaseId;
    const previa = unidadPorDestino.get(llaveDeDestino(producto));
    if (previa !== undefined && previa !== unidad) throw new CalidadesEnUnidadesDistintas();
    unidadPorDestino.set(llaveDeDestino(producto), unidad);
  }
}

/**
 * Valida la lista completa de productos de un cultivo y devuelve la lista normalizada: el principal siempre cuenta en
 * la producción.
 */
export function validarProductosDeCultivo(
  productos: readonly DatosDeProducto[],
  articulos: ReadonlyMap<string, ArticuloDeProducto>,
): DatosDeProducto[] {
  const normalizados = productos.map((producto) => ({
    ...producto,
    cuentaEnProduccion: producto.cuentaEnProduccion || producto.papel === 'principal',
  }));
  normalizados.forEach(exigirProductoValido);
  exigirSinRepetidos(normalizados);
  exigirUnPrincipalPorDestino(normalizados);
  exigirArticulos(normalizados, articulos);
  exigirUnidadesSumables(normalizados, articulos);
  return normalizados;
}
