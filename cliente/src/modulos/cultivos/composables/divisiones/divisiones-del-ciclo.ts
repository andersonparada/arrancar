import { apiDivisiones, type Division } from '../../servicios/divisiones.api';

/** Las divisiones del ciclo, las más recientes primero. */
export const divisionesDelCiclo = (cicloId: string): Promise<Division[]> =>
  apiDivisiones
    .listarDelCiclo(cicloId)
    .then((divisiones) => [...divisiones].sort((a, b) => b.fecha.localeCompare(a.fecha)));

/** El aviso que sigue a dividir; si se copió el presupuesto, lo dice. */
export function mensajeDeDivision(division: Division, copiaPedida: boolean): string {
  const base = `Ciclo «${division.cicloNuevoCodigo}» creado.`;
  const origen = 'Al presupuesto del ciclo de origen se le rebajó la parte que pasó, en proporción al área.';
  return copiaPedida
    ? `${base} ${origen} El ciclo nuevo recibió esa parte.`
    : `${base} ${origen} El ciclo nuevo nace sin presupuesto.`;
}
