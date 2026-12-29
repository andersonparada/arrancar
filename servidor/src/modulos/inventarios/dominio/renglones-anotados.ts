import { DocumentoInvalido, LoteObligatorio } from './errores-de-kardex.js';

interface ArticuloAnotado {
  codigo: string;
  manejaLotes: boolean;
}

/**
 * Lo anotado sin precio entra al kardex tiempo después: su lote tiene que seguir de acuerdo con el artículo.
 * @throws LoteObligatorio si el artículo ahora maneja lotes y se anotó sin lote.
 * @throws DocumentoInvalido si se anotó con lote y el artículo ya no maneja lotes.
 */
export function exigirLotesComoSeAnotaron(
  anotados: readonly { articuloId: string; loteId: string | null }[],
  articulos: ReadonlyMap<string, ArticuloAnotado>,
): void {
  for (const { articuloId, loteId } of anotados) {
    const { codigo, manejaLotes } = articulos.get(articuloId)!;
    if (manejaLotes && !loteId) throw new LoteObligatorio(codigo);
    if (!manejaLotes && loteId) throw new DocumentoInvalido(`El artículo ${codigo} no maneja lotes.`);
  }
}
