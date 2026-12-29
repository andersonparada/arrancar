import type { ArticuloDelMostradorDto } from '../../dto/existencias-del-mostrador.dto.js';
import type { IngredientePorDescargarDto } from '../../dto/por-descargar.dto.js';
import type { IngredienteDeLinea } from '../../puertos/puertos-de-produccion.js';

/** Lo que lleva la línea con lo que hay hoy de cada cosa en la bodega de la caja; sin verla, solo las cantidades. */
export const ingredientesConExistencia = (
  ingredientes: readonly IngredienteDeLinea[],
  articulos: ReadonlyMap<string, ArticuloDelMostradorDto> | undefined,
): IngredientePorDescargarDto[] =>
  ingredientes.map(({ articuloId, nombre, cantidad }) => {
    const { unidad, disponible } = articulos?.get(articuloId) ?? { unidad: null, disponible: null };
    return { nombre, cantidad, unidad, disponible };
  });
