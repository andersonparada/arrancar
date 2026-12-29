/** La causa de cada ingrediente perdido cuando no es la misma de todo lo demás (`PRODUCCION.md` §7.2). Sin Vue. */
import type { CausaDeMerma, CausaDeUnArticulo, IngredienteAlMomento } from '../servicios/tipos-de-mercaderia';

/** Lo elegido por artículo; `null` es «igual que las demás». */
export type CausasPorIngrediente = Record<string, CausaDeMerma | null>;

export const CAUSAS_DE_MERMA: { valor: CausaDeMerma; texto: string }[] = [
  { valor: 'sin_causa_exceptuada', texto: 'Otra causa o no se sabe' },
  { valor: 'perecedero_o_vencimiento', texto: 'Se venció o se echó a perder' },
  { valor: 'caso_fortuito', texto: 'Caso fortuito (incendio, inundación…)' },
  { valor: 'robo_o_hurto', texto: 'Robo o hurto' },
];

/** Solo lo que es distinto de la causa general, y de ingredientes que de verdad están. */
export function causasPropias(
  porIngrediente: CausasPorIngrediente | undefined,
  general: string,
  ingredientes?: readonly IngredienteAlMomento[],
): CausaDeUnArticulo[] {
  const presentes = ingredientes && new Set(ingredientes.map(({ articuloId }) => articuloId));
  return Object.entries(porIngrediente ?? {}).flatMap(([articuloId, causa]) =>
    causa && causa !== general && (presentes?.has(articuloId) ?? true) ? [{ articuloId, causa }] : [],
  );
}
