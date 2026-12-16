import { inicioDelPeriodoDeLaPrestacion } from './finiquito/fechas.js';
import type { LineaCalculada } from './salida.js';

/**
 * Toda línea de aguinaldo o Bono 14 guarda su período de prestación, venga de una novedad, de un concepto de la condición,
 * de una fórmula o de un ajuste: si no lo trae, se deduce de la fecha de fin del período de la planilla. El aguinaldo
 * corre del 1 de diciembre al 30 de noviembre y el Bono 14 del 1 de julio al 30 de junio; el período es el que ya había
 * empezado en esa fecha (§26.6). Así el finiquito reconoce lo pagado por la vía que sea y no lo paga dos veces.
 */
export function conPeriodoDePrestacion(lineas: LineaCalculada[], finDelPeriodo: string): LineaCalculada[] {
  return lineas.map((linea) => {
    const { naturaleza } = linea;
    if ((naturaleza !== 'aguinaldo' && naturaleza !== 'bono_14') || (linea.periodoDePrestacion ?? null) !== null)
      return linea;
    return { ...linea, periodoDePrestacion: inicioDelPeriodoDeLaPrestacion(naturaleza, finDelPeriodo) };
  });
}
