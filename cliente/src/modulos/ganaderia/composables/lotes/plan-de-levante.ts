import type { Lote } from '../../servicios/lotes.api';

type DatosDelPlan = Pick<Lote, 'pesoMetaKg' | 'gdpMetaKg' | 'fechaObjetivo'>;

/** Un plan de levante es un lote con al menos una meta (`diseno-ganaderia.md` §5.5). */
export const esPlanDeLevante = (lote: DatosDelPlan): boolean =>
  lote.pesoMetaKg !== null || lote.gdpMetaKg !== null || lote.fechaObjetivo !== null;

const DIA_EN_MS = 86_400_000;

const aDiaUtc = (iso: string): number => {
  const [anio = 0, mes = 1, dia = 1] = iso.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia);
};

/** Los días de hoy a la fecha objetivo: positivos faltan, cero es hoy y negativos ya se pasó. `null` sin objetivo. */
export function diasALaMeta(fechaObjetivo: string | null, hoy: string): number | null {
  if (!fechaObjetivo) return null;
  return Math.round((aDiaUtc(fechaObjetivo) - aDiaUtc(hoy)) / DIA_EN_MS);
}

/** Cómo se lee lo que falta para la fecha objetivo («Faltan 12 días», «Es hoy», «Pasó hace 3 días»). */
export function textoDeDiasALaMeta(dias: number | null): string {
  if (dias === null) return 'Sin fecha objetivo';
  if (dias === 0) return 'La meta es hoy';
  const cantidad = Math.abs(dias);
  const unidad = cantidad === 1 ? 'día' : 'días';
  if (dias > 0) return dias === 1 ? 'Falta 1 día' : `Faltan ${cantidad} ${unidad}`;
  return `Pasó hace ${cantidad} ${unidad}`;
}

/** Si el lote abierto ya pasó su fecha objetivo (para marcarlo en rojo en la lista). */
export const metaVencida = (lote: Pick<Lote, 'estado' | 'fechaObjetivo'>, hoy: string): boolean =>
  lote.estado === 'abierto' && (diasALaMeta(lote.fechaObjetivo, hoy) ?? 0) < 0;
