import {
  ArticuloNoEsProducto,
  ArticuloSinLotes,
  CalidadesEnUnidadesDistintas,
  ProductoDeCultivoInvalido,
} from './errores-de-productos.js';

export type PapelDeProducto = 'principal' | 'coproducto' | 'subproducto';

/**
 * Una calidad es un coproducto que cuenta en la producción (§22.4): se suma con el principal, comparte su unidad y su
 * cantidad entra en la producción esperada del ciclo; no lleva producción esperada propia ni cuenta en equivalentes.
 */
export function esCalidad(producto: { papel: PapelDeProducto; cuentaEnProduccion: boolean }): boolean {
  return producto.papel === 'coproducto' && producto.cuentaEnProduccion;
}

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
  manejaLotes: boolean;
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

/** Un producto por sí solo: precio de referencia obligatorio fuera del principal, subproducto fuera de la producción y porcentajes en rango. */
function exigirProductoValido(producto: DatosDeProducto): void {
  exigirDecimal(producto.costosDeVentaEstimados, 'Costos de venta estimados', { minimo: 0, maximo: 100 });
  exigirDecimal(producto.mermaNormalPct, 'Merma normal', { minimo: 0, maximo: 90 });
  exigirDecimal(producto.precioDeReferencia, 'Precio de referencia', { minimo: 0, maximo: Number.MAX_SAFE_INTEGER });
  const precio = producto.precioDeReferencia;
  if (precio !== null && !/[1-9]/.test(precio))
    throw new ProductoDeCultivoInvalido('El precio de referencia debe ser mayor que cero.');
  if (producto.papel !== 'principal' && precio === null)
    throw new ProductoDeCultivoInvalido('Un coproducto o subproducto necesita su precio de referencia.');
  if (producto.papel === 'subproducto' && producto.cuentaEnProduccion)
    throw new ProductoDeCultivoInvalido('Un subproducto no cuenta en la producción: su valor se resta del costo.');
}

/**
 * Un coproducto se cosecha en equivalentes del principal, así que el principal con el que puede salir necesita su precio de
 * referencia (§3.6, punto 3). Un producto sin destino sale con cualquier principal.
 */
function exigirPrecioDelPrincipal(productos: readonly DatosDeProducto[]): void {
  const coproductos = productos.filter((producto) => producto.papel === 'coproducto');
  const conPareja = (principal: DatosDeProducto) =>
    coproductos.some(
      (coproducto) =>
        coproducto.destinoId === null || principal.destinoId === null || coproducto.destinoId === principal.destinoId,
    );
  const sinPrecio = productos.some(
    (producto) => producto.papel === 'principal' && producto.precioDeReferencia === null && conPareja(producto),
  );
  if (sinPrecio)
    throw new ProductoDeCultivoInvalido(
      'El producto principal necesita su precio de referencia porque el cultivo tiene coproductos.',
    );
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
  if (destinos.has(SIN_DESTINO) && destinos.size > 1)
    throw new ProductoDeCultivoInvalido(
      'Un producto principal sin destino no puede convivir con principales de un destino.',
    );
  exigirPrincipalEnCadaDestino(productos, destinos);
}

/** Todo destino con productos necesita su principal, salvo que exista un principal sin destino. */
function exigirPrincipalEnCadaDestino(productos: readonly DatosDeProducto[], conPrincipal: ReadonlySet<string>): void {
  if (conPrincipal.has(SIN_DESTINO)) return;
  const sinPrincipal = productos.some((producto) => !conPrincipal.has(llaveDeDestino(producto)) && producto.destinoId);
  if (sinPrincipal) throw new ProductoDeCultivoInvalido('Cada destino con productos necesita su producto principal.');
}

interface ArticulosDeLaLista {
  articulos: ReadonlyMap<string, ArticuloDeProducto>;
  /** Los que el cultivo ya tenía: siguen valiendo aunque después se hayan inactivado. */
  yaEran: ReadonlySet<string>;
}

function exigirArticulos(productos: readonly DatosDeProducto[], { articulos, yaEran }: ArticulosDeLaLista) {
  for (const { articuloId } of productos) {
    const articulo = articulos.get(articuloId);
    if (!articulo) throw new ProductoDeCultivoInvalido('Uno de los artículos elegidos no existe.');
    const seOfrece = articulo.activo || yaEran.has(articuloId);
    if (!seOfrece || articulo.tipoDeInventario !== 'producto_terminado')
      throw new ArticuloNoEsProducto(articulo.nombre);
    if (!articulo.manejaLotes) throw new ArticuloSinLotes(articulo.nombre);
  }
}

/**
 * Las calidades que cuentan en la producción de un destino se suman, así que comparten unidad base (§22.4). Un
 * producto sin destino sale en cualquier destino, por eso entra en la suma de cada uno (§22.3).
 */
function exigirUnidadesSumables(
  productos: readonly DatosDeProducto[],
  articulos: ReadonlyMap<string, ArticuloDeProducto>,
) {
  const destinos = new Set(productos.map(llaveDeDestino).filter((llave) => llave !== SIN_DESTINO));
  const grupos = destinos.size === 0 ? [SIN_DESTINO] : [...destinos];
  for (const destino of grupos) {
    const unidades = new Set(
      productos
        .filter((p) => p.cuentaEnProduccion && [destino, SIN_DESTINO].includes(llaveDeDestino(p)))
        .map((p) => articulos.get(p.articuloId)!.unidadBaseId),
    );
    if (unidades.size > 1) throw new CalidadesEnUnidadesDistintas();
  }
}

/**
 * Valida la lista completa de productos de un cultivo y devuelve la lista normalizada: el principal siempre cuenta en
 * la producción. Un artículo inactivo solo se acepta si el cultivo ya lo tenía (así se corrigen los demás).
 */
export function validarProductosDeCultivo(
  productos: readonly DatosDeProducto[],
  articulos: ReadonlyMap<string, ArticuloDeProducto>,
  yaEran: ReadonlySet<string> = new Set(),
): DatosDeProducto[] {
  const normalizados = productos.map((producto) => ({
    ...producto,
    cuentaEnProduccion: producto.cuentaEnProduccion || producto.papel === 'principal',
  }));
  normalizados.forEach(exigirProductoValido);
  exigirSinRepetidos(normalizados);
  exigirPrecioDelPrincipal(normalizados);
  exigirUnPrincipalPorDestino(normalizados);
  exigirArticulos(normalizados, { articulos, yaEran });
  exigirUnidadesSumables(normalizados, articulos);
  return normalizados;
}
