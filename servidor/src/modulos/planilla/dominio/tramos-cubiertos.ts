import type { TramoDeRelacion } from './calculo/finiquito/tipos.js';

/**
 * Los días de cada relación que un recibo paga, para que el finiquito reparta lo ganado (ENERO-2). Una ordinaria paga
 * todas las relaciones con condición del grupo en su período; una complementaria (`fechas`), solo las que tienen una
 * novedad suya. `null` si el recibo es solo de la relación a cuyo nombre queda. Se guarda al calcular: lo que pase después
 * con las relaciones no cambia lo que el recibo ya pagó.
 */
export function tramosQueCubre(
  tramos: readonly TramoDeRelacion[],
  { propia, fechas }: { propia: string; fechas: readonly string[] | null },
): TramoDeRelacion[] | null {
  const conNovedad = new Set(
    tramos.filter((t) => fechas?.some((f) => f >= t.desde && f <= t.hasta)).map((t) => t.relacionId),
  );
  const cubiertos = tramos.filter((tramo) => fechas === null || conNovedad.has(tramo.relacionId));
  const soloLaPropia = cubiertos.every(({ relacionId }) => relacionId === propia);
  return soloLaPropia ? null : cubiertos;
}

/** `tramosQueCubre` con lo que el lector sabe de la persona: el tipo de la planilla y sus novedades. */
export function tramosDelRecibo(
  tramos: readonly TramoDeRelacion[],
  datos: {
    propia: string;
    planilla: { tipo: string };
    novedades: { delPeriodo: readonly { fecha: string }[] } | undefined;
  },
): TramoDeRelacion[] | null {
  const { propia, planilla, novedades } = datos;
  const fechas = planilla.tipo === 'complementaria' ? (novedades?.delPeriodo ?? []).map(({ fecha }) => fecha) : null;
  const soloElRango = tramos.map(({ relacionId, desde, hasta }) => ({ relacionId, desde, hasta }));
  return tramosQueCubre(soloElRango, { propia, fechas });
}
