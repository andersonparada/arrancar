import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale } from '../../../dominio/cantidades.js';
import { aCantidad } from '../../../dominio/decimales.js';
import { IngredienteMuyPequeno } from '../../../dominio/errores.js';
import type { DatosDeVersion } from '../../../dominio/receta.js';
import type { InventarioParaRecetas, RenglonPorMedir } from '../../puertos/inventario-para-recetas.js';

/** Lo que sale de una tanda de cada artículo de la versión (principal y sustitutos), y el rendimiento del producto. */
function porMedir(version: DatosDeVersion, productoId: string): RenglonPorMedir[] {
  const { rendimiento, unidadId } = version;
  const tanda = { preparada: rendimiento, rendimiento };
  const ingredientes = version.renglones.flatMap(({ veces, articulos }) =>
    articulos.map((articulo) => ({
      articuloId: articulo.articuloId,
      cantidad: cantidadQueSale({ ...articulo, veces }, tanda),
      unidadId: articulo.unidadId,
    })),
  );
  return [{ articuloId: productoId, cantidad: rendimiento, unidadId }, ...ingredientes];
}

/**
 * Los artículos existen, están activos y sus unidades se convierten a la base; ninguna cantidad da cero.
 * @throws RecursoNoEncontrado, ElementoInactivo, UnidadSinConversion, IngredienteMuyPequeno.
 */
export async function revisarConInventario(
  inventario: InventarioParaRecetas,
  operador: Operador,
  { version, productoId }: { version: DatosDeVersion; productoId: string },
): Promise<void> {
  const medidos = await inventario.medir(operador, porMedir(version, productoId));
  if (medidos.some(({ cantidadBase }) => aCantidad(cantidadBase) === 0n)) throw new IngredienteMuyPequeno();
}
