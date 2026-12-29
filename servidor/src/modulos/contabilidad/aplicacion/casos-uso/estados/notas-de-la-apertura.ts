import { montoParaElPdf } from '../../../../core/impresion/pdf/monto-del-pdf.js';
import { netoDeLaApertura, type AperturaConResultados } from './apertura-del-rango.js';

const quetzales = (centavos: number): string => `Q${montoParaElPdf(centavos)}`;

/** La nota del estado de resultados: cuánto de lo que muestra es anterior a la contabilidad. */
function notaDeResultados(apertura: AperturaConResultados): string {
  const neto = netoDeLaApertura(apertura);
  const que =
    neto < 0
      ? `una pérdida neta de ${quetzales(-neto)} anterior al ${apertura.desdeCuando}, cargada`
      : `${quetzales(neto)} de resultado neto anterior al ${apertura.desdeCuando}, cargado`;
  const { ingresosCentavos, gastosCentavos } = apertura;
  return `Incluye ${que} en la apertura (ingresos ${quetzales(ingresosCentavos)}, costos y gastos ${quetzales(gastosCentavos)}).`;
}

/** La nota del flujo de efectivo: lo cobrado y pagado antes de empezar ya está en el efectivo inicial. */
const notaDelFlujo = ({ desdeCuando }: AperturaConResultados): string =>
  `La contabilidad empezó el ${desdeCuando}. No incluye los cobros y pagos anteriores a esa fecha; su efecto está en el efectivo inicial.`;

/** La nota del estado de cambios en el patrimonio. */
export function notasDelPatrimonio(apertura: AperturaConResultados | null): string[] {
  if (!apertura) return [];
  const sin = netoDeLaApertura(apertura) < 0 ? 'la pérdida' : 'el resultado';
  return [`El saldo inicial es el de la apertura sin ${sin} anterior al ${apertura.desdeCuando}.`];
}

/** Las aperturas del período y del período comparado, si las traen. */
export interface AperturasDeLosPeriodos {
  actual: AperturaConResultados | null;
  anterior: AperturaConResultados | null;
}

const comparativas = (nota: (apertura: AperturaConResultados) => string, aperturas: AperturasDeLosPeriodos) => [
  ...(aperturas.actual ? [nota(aperturas.actual)] : []),
  ...(aperturas.anterior ? [`En la columna comparada: ${nota(aperturas.anterior)}`] : []),
];

export const notasDeResultados = (aperturas: AperturasDeLosPeriodos): string[] =>
  comparativas(notaDeResultados, aperturas);

export const notasDelFlujo = (aperturas: AperturasDeLosPeriodos): string[] => comparativas(notaDelFlujo, aperturas);
