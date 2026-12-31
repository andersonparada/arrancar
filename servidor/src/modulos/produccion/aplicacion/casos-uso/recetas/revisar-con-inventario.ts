import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cantidadQueSale } from '../../../dominio/cantidades.js';
import { aCantidad } from '../../../dominio/decimales.js';
import { IngredienteMuyPequeno } from '../../../dominio/errores.js';
import type { DatosDeVersion } from '../../../dominio/receta.js';
import type { InventarioParaRecetas, RenglonPorMedir } from '../../puertos/inventario-para-recetas.js';

/** Con un solo producto se mide lo que rinde; con varios, que la unidad de cada uno se convierta. */
function productosPorMedir(
  { rendimiento, unidadId, productos }: DatosDeVersion,
  articuloId: string | null,
): RenglonPorMedir[] {
  if (articuloId !== null) return [{ articuloId, cantidad: rendimiento, unidadId }];
  return productos.map((producto) => ({
    articuloId: producto.articuloId,
    cantidad: '1000',
    unidadId: producto.unidadId,
  }));
}

/** Lo que sale de una tanda de cada artículo de la versión (principal y sustitutos), y lo que rinde. */
function porMedir(version: DatosDeVersion, articuloId: string | null): RenglonPorMedir[] {
  const { rendimiento } = version;
  const tanda = { preparada: rendimiento, rendimiento };
  const ingredientes = version.renglones.flatMap(({ veces, articulos }) =>
    articulos.map((articulo) => ({
      articuloId: articulo.articuloId,
      cantidad: cantidadQueSale({ ...articulo, veces }, tanda),
      unidadId: articulo.unidadId,
    })),
  );
  return [...productosPorMedir(version, articuloId), ...ingredientes];
}

/**
 * Los artículos existen, están activos y sus unidades se convierten a la base; ninguna cantidad da cero.
 * @throws RecursoNoEncontrado, ElementoInactivo, UnidadSinConversion, IngredienteMuyPequeno.
 */
export async function revisarConInventario(
  inventario: InventarioParaRecetas,
  operador: Operador,
  { version, articuloId }: { version: DatosDeVersion; articuloId: string | null },
): Promise<void> {
  const porRevisar = porMedir(version, articuloId);
  if (porRevisar.length === 0) return;
  const medidos = await inventario.medir(operador, porRevisar);
  if (medidos.some(({ cantidadBase }) => aCantidad(cantidadBase) === 0n)) throw new IngredienteMuyPequeno();
}
