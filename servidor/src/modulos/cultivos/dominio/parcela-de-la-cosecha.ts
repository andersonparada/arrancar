import { CosechaInvalida } from './errores-de-cosechas.js';

/** Si la cosecha pide de qué parcela salió (`cultivos.cosechas.pedir_parcela`). */
export type PedirParcela = 'opcional' | 'obligatoria' | 'no_pedir';

/**
 * La parcela que queda anotada en la cosecha: la escrita, que debe ser del ciclo. Con `obligatoria` no puede faltar; si
 * el ciclo tiene una sola, es esa.
 * @throws CosechaInvalida si la parcela no es del ciclo, o falta y la empresa la exige.
 */
export function parcelaDeLaCosecha(entrada: {
  pedir: PedirParcela;
  parcelaId: string | null;
  parcelasDelCiclo: readonly string[];
}): string | null {
  const { pedir, parcelaId, parcelasDelCiclo } = entrada;
  if (parcelaId !== null) {
    if (!parcelasDelCiclo.includes(parcelaId))
      throw new CosechaInvalida('La parcela de la cosecha no es de este ciclo.');
    return parcelaId;
  }
  if (pedir !== 'obligatoria') return null;
  if (parcelasDelCiclo.length === 1) return parcelasDelCiclo[0]!;
  throw new CosechaInvalida('Diga de qué parcela salió la cosecha.');
}
