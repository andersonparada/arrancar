import type { PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';

/** El último día ya anotado antes de la fecha, entre los de la semana que trae la pantalla. */
export const diaAnteriorAnotado = ({ semana, fecha }: PantallaDelDia): string | null =>
  semana
    .filter((d) => d.diaId && d.fecha < fecha)
    .map((d) => d.fecha)
    .sort()
    .at(-1) ?? null;

/** Quienes vienen marcados al abrir. */
export const propuestos = ({ personas }: PantallaDelDia): Set<string> =>
  new Set(personas.filter((p) => p.presente && p.yaAnotado < 1).map((p) => p.trabajadorId));

/** El día que sigue, si ya llegó: nunca se ofrece anotar el futuro. */
export function siguienteDia(fecha: string, hoy: string): string | null {
  const siguiente = new Date(Date.parse(fecha) + 86_400_000).toISOString().slice(0, 10);
  return siguiente <= hoy ? siguiente : null;
}
