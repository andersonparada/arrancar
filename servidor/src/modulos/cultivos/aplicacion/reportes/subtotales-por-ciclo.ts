import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { aTexto } from '../../dominio/reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from '../../dominio/renta-en-especie.js';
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
  /** Sin el alcance total de bodegas, el promedio por unidad sale vacío, como el de cada parcela. */
  veTodasLasBodegas: boolean;
}

/** La fila de lo cosechado sin parcela no es una parcela: no cuenta para saber si el ciclo tiene varias. */
const esParcela = (fila: FilaDeReporte): boolean => fila.parcela !== 'Sin parcela';

/** Centavos por unidad, con la cantidad en diezmilésimas y redondeo a la mitad hacia afuera. */
function porUnidad(centavos: number, diezmilesimas: bigint): string {
  const signo = centavos < 0 ? -1 : 1;
  const numerador = BigInt(Math.abs(centavos)) * 10000n;
  return deCentavos(signo * Number((numerador * 2n + diezmilesimas) / (diezmilesimas * 2n)));
}

/**
 * Lo cosechado de todo el ciclo, también lo anotado sin parcela, y el costo neto promedio por unidad. Vacíos si el ciclo
 * cosechó en unidades distintas: no se suman.
 */
function cosechaDelCiclo(
  delCiclo: FilaDeReporte[],
  { costoNeto, veTodasLasBodegas }: { costoNeto: unknown; veTodasLasBodegas: boolean },
): FilaDeReporte {
  if (delCiclo.some((fila) => fila.unidadesDistintas === 'si')) return { cosechado: null, costoPorUnidad: null };
  const total = delCiclo.reduce((suma, fila) => suma + cantidadEnDiezmilesimas(String(fila.cosechado ?? '0')), 0n);
  const conPromedio = veTodasLasBodegas && total > 0n && costoNeto !== null;
  return {
    cosechado: aTexto(total),
    costoPorUnidad: conPromedio ? porUnidad(aCentavos(String(costoNeto)), total) : null,
  };
}

/** El subtotal de cada ciclo con más de una parcela en la rentabilidad por parcela; con una sola, repetiría su fila. */
export function subtotalesPorCiclo(pedido: PedidoDeSubtotales): SubtotalesDeSeccion {
  const { filas, sumar, vaciadas, ciclosVaciados, veTodasLasBodegas } = pedido;
  const ciclos = [...new Set(filas.map((fila) => fila.ciclo))];
  const subtotales = ciclos.flatMap((ciclo) => {
    const delCiclo = filas.filter((fila) => fila.ciclo === ciclo);
    if (delCiclo.filter(esParcela).length < 2) return [];
    const sumas = sinLosIncompletos(totalesDe(delCiclo, sumar), ciclosVaciados.has(ciclo) ? vaciadas : []);
    const cosecha = cosechaDelCiclo(delCiclo, { costoNeto: sumas?.costoNeto ?? null, veTodasLasBodegas });
    return [{ ...sumas, ...cosecha, ciclo: ciclo ?? null, parcela: 'Subtotal del ciclo' }];
  });
  return { por: 'ciclo', filas: subtotales };
}
