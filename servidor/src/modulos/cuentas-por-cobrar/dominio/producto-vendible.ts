import type { OpcionesDeCalculo, ProductoParaVender } from './calculo-de-lineas.js';
import { RequiereInventarios, RequiereProduccion } from './errores-de-descarga.js';
import { ProductoNoVendible, ProductoPorVincular } from './errores-de-ventas.js';

const sinProduccionPara = (
  { descarga }: ProductoParaVender,
  { hayProduccion }: Pick<OpcionesDeCalculo, 'hayProduccion'>,
) => descarga === 'receta' && !hayProduccion;

/** Revisa que el producto (y los componentes de un combo) se pueda vender según lo que la empresa usa. */
export function exigirVendible(
  producto: ProductoParaVender,
  opciones: Pick<OpcionesDeCalculo, 'controlaExistencias' | 'hayProduccion'>,
) {
  const { controlaExistencias } = opciones;
  if (!producto.activo) throw new ProductoNoVendible(`El producto «${producto.nombre}» está inactivo.`);
  if (producto.descarga !== 'ninguna' && !controlaExistencias) throw new RequiereInventarios(producto.nombre);
  if (sinProduccionPara(producto, opciones)) throw new RequiereProduccion(producto.nombre);
  if (producto.tipo === 'bien_sin_existencia' && !producto.fueraDeBodega && controlaExistencias) {
    throw new ProductoPorVincular(
      `«${producto.nombre}»: falta decir de dónde sale. Vincúlelo a un artículo de bodega o márquelo «No pasa por bodega» en Productos.`,
    );
  }
  producto.componentes.forEach(({ producto: componente }) => exigirVendible(componente, opciones));
}
