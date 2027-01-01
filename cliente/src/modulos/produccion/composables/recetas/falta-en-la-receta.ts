import { esCantidad, esPositiva } from '../cantidades';
import type { ArticuloEditado, EdicionDeReceta, ProductoDeRecetaEditado, RenglonEditado } from './edicion-de-receta';
import { mermaValida } from './merma';

/** Los cuatro pasos para escribir una receta, según dé un producto o varios. */
export const PASOS_DE_RECETA = {
  un_producto: ['Qué hace', 'Cuándo lo hace', 'Qué lleva', 'Revisar'],
  varios: ['De qué sale', 'Qué sale', 'Qué más lleva', 'Revisar'],
} as const;

export const TOTAL_DE_PASOS = 4;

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

function faltaDeLaTanda(edicion: EdicionDeReceta): string | null {
  const ids = edicion.materia.articulos.map((a) => a.articuloId);
  if (ids.some((id) => !id)) return 'Elija de qué sale: la materia prima.';
  if (new Set(ids).size !== ids.length) return 'La materia prima tiene un artículo repetido.';
  if (!cantidadBuena(edicion.rendimiento)) return 'Escriba para qué cantidad es la receta.';
  return edicion.unidadId ? null : 'Elija la unidad de la materia prima.';
}

function faltaDelProducto(p: ProductoDeRecetaEditado, numero: number): string | null {
  if (!p.articuloId) return `Elija el artículo del producto ${numero}.`;
  if (!p.unidadId) return `Elija la unidad del producto ${numero}.`;
  if (p.precio !== '' && !cantidadBuena(p.precio)) return `El precio del producto ${numero} debe ser mayor que cero.`;
  return null;
}

function faltaDeLoQueSale({ productos, rendimientoNormal }: EdicionDeReceta): string | null {
  if (!productos.some((p) => p.clase === 'principal')) return 'Anote al menos un producto principal.';
  const ids = productos.map((p) => p.articuloId);
  const falta = productos.map((p, i) => faltaDelProducto(p, i + 1)).find(Boolean);
  if (falta) return falta;
  if (new Set(ids).size !== ids.length) return 'Un producto está repetido.';
  if (rendimientoNormal !== '' && !cantidadBuena(rendimientoNormal)) {
    return 'Lo que normalmente se aprovecha debe ser mayor que cero, o déjelo vacío.';
  }
  return null;
}

const faltaDeLoQueMasLleva = (edicion: EdicionDeReceta): string | null =>
  edicion.renglones.map((r, i) => faltaDelRenglon(r, i + 1)).find(Boolean) ?? null;

const REVISIONES = {
  un_producto: [
    (e: EdicionDeReceta) => (e.articuloId ? null : 'Elija qué producto hace esta receta.'),
    null,
    faltaDeLoQueLleva,
  ],
  varios: [faltaDeLaTanda, faltaDeLoQueSale, faltaDeLoQueMasLleva],
} as const;

/** Qué falta para pasar del paso (0 a 2); nulo si nada. */
export const faltaDelPaso = (edicion: EdicionDeReceta, paso: number): string | null =>
  REVISIONES[edicion.rinde][paso]?.(edicion) ?? null;

export const primerPasoIncompleto = (edicion: EdicionDeReceta): number | null => {
  const paso = [0, 1, 2].find((p) => faltaDelPaso(edicion, p) !== null);
  return paso ?? null;
};
