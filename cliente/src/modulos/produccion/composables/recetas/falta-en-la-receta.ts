import { esCantidad, esPositiva } from '../cantidades';
import type { ArticuloEditado, EdicionDeReceta, RenglonEditado } from './edicion-de-receta';
import { mermaValida } from './merma';

/** Los cuatro pasos para escribir una receta. */
export const PASOS = ['Qué hace', 'Cuándo lo hace', 'Qué lleva', 'Revisar'] as const;

const cantidadBuena = (texto: string) => esCantidad(texto) && esPositiva(texto);

function faltaDelArticulo(articulo: ArticuloEditado, posicion: string): string | null {
  if (!articulo.articuloId) return `Elija el artículo del ${posicion}.`;
  if (!cantidadBuena(articulo.cantidad)) return `Escriba cuánto lleva el ${posicion}.`;
  if (!articulo.unidadId) return `Elija la unidad del ${posicion}.`;
  if (!mermaValida(articulo.pierdeDeDiez)) return `En el ${posicion}, de cada 10 se pierden menos de 10.`;
  return null;
}

function faltaDelRenglon(renglon: RenglonEditado, numero: number): string | null {
  const repetidos = new Set(renglon.articulos.map((a) => a.articuloId)).size !== renglon.articulos.length;
  const falta = renglon.articulos
    .map((a, i) => faltaDelArticulo(a, i ? `sustituto del ingrediente ${numero}` : `ingrediente ${numero}`))
    .find(Boolean);
  return falta ?? (repetidos ? `El ingrediente ${numero} tiene un artículo repetido.` : null);
}

function faltaDeLoQueLleva(edicion: EdicionDeReceta): string | null {
  if (!cantidadBuena(edicion.rendimiento)) return 'Escriba para cuántos alcanza la receta.';
  if (!edicion.unidadId) return 'Elija en qué se cuenta lo que sale.';
  if (!edicion.renglones.length) return 'Agregue al menos un ingrediente.';
  return edicion.renglones.map((r, i) => faltaDelRenglon(r, i + 1)).find(Boolean) ?? null;
}

/** Qué falta para pasar del paso (0 a 2); nulo si nada. */
export function faltaDelPaso(edicion: EdicionDeReceta, paso: number): string | null {
  if (paso === 0) return edicion.articuloId ? null : 'Elija qué producto hace esta receta.';
  return paso === 2 ? faltaDeLoQueLleva(edicion) : null;
}

export const primerPasoIncompleto = (edicion: EdicionDeReceta): number | null => {
  const paso = [0, 2].find((p) => faltaDelPaso(edicion, p) !== null);
  return paso ?? null;
};
