import type { CosechaDelDia } from '../../../dominio/cosechas-por-contrato.js';
import type { CosechadoParaRenta } from '../../puertos/renta-en-especie.js';

/** Lo cosechado en el ciclo de cada uno de esos artículos, día por día. */
export async function cosechasPorArticulo(
  cosechado: CosechadoParaRenta,
  { cicloId, articuloIds }: { cicloId: string; articuloIds: readonly string[] },
): Promise<Map<string, CosechaDelDia[]>> {
  const cosechas = new Map<string, CosechaDelDia[]>();
  for (const articuloId of new Set(articuloIds))
    cosechas.set(articuloId, await cosechado.porFecha({ cicloId, articuloId }));
  return cosechas;
}

/** La fecha de la última cosecha de cualquiera de ellos; nula si no hay. */
export function ultimaCosecha(cosechas: ReadonlyMap<string, readonly CosechaDelDia[]>): string | null {
  const fechas = [...cosechas.values()].flatMap((dias) => dias.map(({ fecha }) => fecha));
  return fechas.sort().at(-1) ?? null;
}
