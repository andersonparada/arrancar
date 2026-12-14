import { apiDivisiones, type Division } from '../../servicios/divisiones.api';

/** Las divisiones del ciclo, las más recientes primero. */
export const divisionesDelCiclo = (cicloId: string): Promise<Division[]> =>
  apiDivisiones
    .listarDelCiclo(cicloId)
    .then((divisiones) => [...divisiones].sort((a, b) => b.fecha.localeCompare(a.fecha)));

/** El aviso que sigue a dividir; si se copió el presupuesto, lo dice. */
export function mensajeDeDivision(division: Division, copiaPedida: boolean): string {
  const base = `Ciclo «${division.cicloNuevoCodigo}» creado.`;
  return copiaPedida ? `${base} Se copió su parte del presupuesto, en proporción al área.` : base;
}
