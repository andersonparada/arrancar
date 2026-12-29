import type { ArticuloDelMostradorDto } from '../../dto/existencias-del-mostrador.dto.js';
import type { IngredientePorDescargarDto } from '../../dto/por-descargar.dto.js';
import type { IngredienteDeLinea } from '../../puertos/puertos-de-produccion.js';

type Articulos = ReadonlyMap<string, ArticuloDelMostradorDto> | undefined;

const hayDe = (articulos: Articulos, articuloId: string) => {
  const { unidad, disponible } = articulos?.get(articuloId) ?? { unidad: null, disponible: null };
  return { unidad, disponible };
};

/** Lo que lleva la línea con lo que hay hoy de cada cosa en la bodega de la caja; sin verla, solo las cantidades. */
export const ingredientesConExistencia = (
  ingredientes: readonly IngredienteDeLinea[],
  articulos: Articulos,
): IngredientePorDescargarDto[] =>
  ingredientes.map(({ renglonId, articuloId, nombre, cantidad, alternativas }) => ({
    ...{ renglonId, articuloId, nombre, cantidad },
    ...hayDe(articulos, articuloId),
    alternativas: alternativas.map((otro) => ({ ...otro, ...hayDe(articulos, otro.articuloId) })),
  }));

/** Todos los artículos de los que hay que saber la existencia: lo que sale y con qué se podría cambiar. */
export const articulosDeLosIngredientes = (ingredientes: readonly IngredienteDeLinea[]): string[] =>
  ingredientes.flatMap(({ articuloId, alternativas }) => [articuloId, ...alternativas.map((a) => a.articuloId)]);
