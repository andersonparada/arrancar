import type { UnidadDeSuperficie } from './superficie.js';

/** Una parcela de un ciclo con el área sembrada (centésimas de m²) y cómo se escribió. */
export interface ParcelaDeCiclo {
  parcelaId: string;
  areaSembradaCentesimas: number;
  cantidadOriginal: string | null;
  unidadOriginal: UnidadDeSuperficie | null;
  varasPorLadoDeCuerda: number | null;
  /** De 0 a 1, con dos decimales: la parte del m² que ocupa un ciclo asociado para el reparto (§3.3). */
  factorDeOcupacion: string;
}

/** Una parcela de una plantación con la superficie que ocupa (centésimas de m²). */
export interface ParcelaDePlantacion {
  parcelaId: string;
  superficieCentesimas: number;
}

/** Los ids de parcela, sin repetir y en un orden estable (el de los candados). */
export function idsOrdenados(parcelas: ReadonlyArray<{ parcelaId: string }>): string[] {
  return [...new Set(parcelas.map(({ parcelaId }) => parcelaId))].sort();
}

/** Si alguna parcela está repetida. */
export const hayParcelasRepetidas = (parcelas: ReadonlyArray<{ parcelaId: string }>): boolean =>
  idsOrdenados(parcelas).length !== parcelas.length;
