import type { ParaAnotar } from '../../servicios/lotes.api';
import { loteNuevo, type EdicionDeLote } from './edicion-de-lote';

/** La única que hay o, si no, la de la última vez. */
const laDeSiempre = (ids: string[], ultima: string | undefined): string | null =>
  ids.length === 1 ? ids[0]! : ultima && ids.includes(ultima) ? ultima : null;

/** El lote en blanco con lo que se puede adivinar sin riesgo: hoy, la receta y las bodegas de la última vez. */
export function loteInicial(opciones: ParaAnotar, claveDeCaptura: string): EdicionDeLote {
  const { recetas, bodegas, ultima, hoy } = opciones;
  const deBodegas = bodegas.map((bodega) => bodega.id);
  const insumos = laDeSiempre(deBodegas, ultima?.bodegaDeInsumosId);
  return {
    ...loteNuevo(claveDeCaptura, hoy),
    recetaId: laDeSiempre(
      recetas.map((receta) => receta.id),
      ultima?.recetaId,
    ),
    bodegaDeInsumosId: insumos,
    bodegaDeProductoId: laDeSiempre(deBodegas, ultima?.bodegaDeProductoId) ?? insumos,
  };
}
