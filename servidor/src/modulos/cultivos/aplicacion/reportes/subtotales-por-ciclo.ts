import type { FilaDeReporte, SubtotalesDeSeccion } from '../dto/reporte.dto.js';
import { sinLosIncompletos, totalesDe } from './totales-de-filas.js';

export interface PedidoDeSubtotales {
  /** Las filas de la sección, ya con las celdas vacías por alcance. */
  filas: FilaDeReporte[];
  /** Las columnas de dinero que se suman. */
  sumar: string[];
  /** Las columnas que salen vacías por alcance y los ciclos a los que les pasa. */
  vaciadas: string[];
  ciclosVaciados: ReadonlySet<unknown>;
}

/** La fila de lo cosechado sin parcela no es una parcela: no cuenta para saber si el ciclo tiene varias. */
const esParcela = (fila: FilaDeReporte): boolean => fila.parcela !== 'Sin parcela';

/** El subtotal de cada ciclo con más de una parcela en la rentabilidad por parcela; con una sola, repetiría su fila. */
export function subtotalesPorCiclo({
  filas,
  sumar,
  vaciadas,
  ciclosVaciados,
}: PedidoDeSubtotales): SubtotalesDeSeccion {
  const ciclos = [...new Set(filas.map((fila) => fila.ciclo))];
  const subtotales = ciclos.flatMap((ciclo) => {
    const delCiclo = filas.filter((fila) => fila.ciclo === ciclo);
    if (delCiclo.filter(esParcela).length < 2) return [];
    const sumas = sinLosIncompletos(totalesDe(delCiclo, sumar), ciclosVaciados.has(ciclo) ? vaciadas : []);
    return [{ ...sumas, ciclo: ciclo ?? null, parcela: 'Subtotal del ciclo' }];
  });
  return { por: 'ciclo', filas: subtotales };
}
