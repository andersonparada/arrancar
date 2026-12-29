import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ProductoInvalido } from '../../../dominio/producto.js';
import type { RecetasAlMomento } from '../../puertos/puertos-de-produccion.js';
import type { ProductoDto, SolicitudDeProducto } from '../../dto/producto.dto.js';

interface Revision {
  operador: Operador;
  solicitud: SolicitudDeProducto;
  anterior: ProductoDto | null;
}

/** Lo que se hace al momento no tiene existencia: descontarlo de la bodega vende sin sacar ningún ingrediente. */
const descuentaExistencia = ({ tipo, descarga }: SolicitudDeProducto): boolean =>
  tipo === 'articulo' || (tipo === 'platillo' && descarga !== 'receta');

/** Un artículo de bodega ya guardado así se puede seguir editando: con ventas no habría cómo corregirlo. */
const yaEstabaAsi = (solicitud: SolicitudDeProducto, anterior: ProductoDto | null): boolean =>
  solicitud.tipo === 'articulo' && anterior?.tipo === 'articulo' && anterior.articuloId === solicitud.articuloId;

/**
 * Revisa que un artículo con receta «al momento de venderlo» no se venda descontando existencia.
 * @returns si el artículo se hace al momento.
 * @throws ProductoInvalido que dice qué escoger.
 */
export async function exigirDescargaDeLaReceta(
  recetas: RecetasAlMomento,
  { operador, solicitud, anterior }: Revision,
): Promise<boolean> {
  if (!solicitud.articuloId) return false;
  const hecho = (await recetas.articulos(operador)).includes(solicitud.articuloId);
  if (hecho && descuentaExistencia(solicitud) && !yaEstabaAsi(solicitud, anterior)) {
    throw new ProductoInvalido(
      'Ese artículo tiene una receta que se hace al momento de venderlo: escoja el tipo «Se hace aquí (con receta)» ' +
        'y «Al momento de venderlo».',
    );
  }
  return hecho;
}

/**
 * Lo que se hace al momento no se vincula como artículo de bodega.
 * @throws ProductoInvalido que dice qué hacer.
 */
export async function exigirQueNoSeHagaAlMomento(
  recetas: RecetasAlMomento,
  operador: Operador,
  articuloId: string,
): Promise<void> {
  if ((await recetas.articulos(operador)).includes(articuloId)) {
    throw new ProductoInvalido(
      'Ese artículo tiene una receta que se hace al momento de venderlo: registre un producto del tipo ' +
        '«Se hace aquí (con receta)».',
    );
  }
}
