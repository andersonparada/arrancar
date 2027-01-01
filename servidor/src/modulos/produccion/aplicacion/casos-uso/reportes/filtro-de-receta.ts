import type { LoteAnotado } from '../../puertos/lotes-anotados.js';

export const deLaReceta = (lotes: readonly LoteAnotado[], recetaId?: string): readonly LoteAnotado[] =>
  recetaId ? lotes.filter((lote) => lote.recetaId === recetaId) : lotes;

/** Las recetas que tienen lotes, por nombre. */
export const recetasDe = (lotes: readonly LoteAnotado[]): { id: string; nombre: string }[] =>
  [...new Map(lotes.map((lote) => [lote.recetaId, lote.receta]))]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
