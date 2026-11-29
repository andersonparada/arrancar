import { avisoDelLimiteAnual } from '../libro/limite-del-pequeno-contribuyente.js';

export interface MesDelLimite {
  periodo: string;
  ventas: number;
  acumulado: number;
  /** El acumulado frente al límite, en porcentaje con dos decimales ("12.34"); nulo si el año no tiene límite. */
  porcentajeDelLimite: string | null;
  aviso: string | null;
}

/** Lo vendido mes a mes del año contra el límite anual, con el acumulado y el aviso que toca (80 % y 100 %). */
export function avanceDelLimiteAnual(
  anio: number,
  ventasPorMes: ReadonlyMap<string, number>,
  limite: number | null,
): MesDelLimite[] {
  let acumulado = 0;
  return Array.from({ length: 12 }, (_, indice) => {
    const periodo = `${String(anio).padStart(4, '0')}-${String(indice + 1).padStart(2, '0')}-01`;
    const ventas = ventasPorMes.get(periodo) ?? 0;
    acumulado += ventas;
    return {
      periodo,
      ventas,
      acumulado,
      porcentajeDelLimite: limite && limite > 0 ? (Math.round((acumulado * 10_000) / limite) / 100).toFixed(2) : null,
      aviso: avisoDelLimiteAnual(acumulado, limite),
    };
  });
}
