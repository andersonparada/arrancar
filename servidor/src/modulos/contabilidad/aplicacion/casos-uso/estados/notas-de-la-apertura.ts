import { montoParaElPdf } from '../../../../core/impresion/pdf/monto-del-pdf.js';
import { hayDetalle, netoDeLaApertura, type AperturaConResultados } from './apertura-del-rango.js';

const quetzales = (centavos: number): string => `Q${montoParaElPdf(centavos)}`;

/** La nota del estado de resultados: cuánto de lo que muestra es anterior a la contabilidad. */
function notaDelDetalle(apertura: AperturaConResultados): string {
  const neto = netoDeLaApertura(apertura);
  const que =
    neto < 0
      ? `una pérdida neta de ${quetzales(-neto)} anterior al ${apertura.desdeCuando}, cargada`
      : `${quetzales(neto)} de resultado neto anterior al ${apertura.desdeCuando}, cargado`;
  const { ingresosCentavos, gastosCentavos } = apertura;
  return `Incluye ${que} en la apertura (ingresos ${quetzales(ingresosCentavos)}, costos y gastos ${quetzales(gastosCentavos)}).`;
}

const EN_UNA_CIFRA = 'que la apertura trajo en una sola cifra';

/** Lo que vino en una sola cifra no está en el estado de resultados, pero sí en el patrimonio. */
function notaDeLaCifraFuera({ enUnaCifraCentavos, desdeCuando }: AperturaConResultados): string {
  const que =
    enUnaCifraCentavos < 0
      ? `una pérdida de ${quetzales(-enUnaCifraCentavos)} anterior al ${desdeCuando}`
      : `${quetzales(enUnaCifraCentavos)} de resultado anterior al ${desdeCuando}`;
  return `No incluye ${que}, ${EN_UNA_CIFRA} en Resultado del ejercicio.`;
}

const notasDeLaApertura = (apertura: AperturaConResultados): string[] => [
  ...(hayDetalle(apertura) ? [notaDelDetalle(apertura)] : []),
  ...(apertura.enUnaCifraCentavos ? [notaDeLaCifraFuera(apertura)] : []),
];

/** La nota del flujo de efectivo: lo cobrado y pagado antes de empezar ya está en el efectivo inicial. */
function notaDelFlujo({ desdeCuando, enUnaCifraCentavos }: AperturaConResultados): string[] {
  const nota = `La contabilidad empezó el ${desdeCuando}. No incluye los cobros y pagos anteriores a esa fecha; su efecto está en el efectivo inicial.`;
  if (!enUnaCifraCentavos) return [nota];
  const que =
    enUnaCifraCentavos < 0
      ? `la pérdida de ${quetzales(-enUnaCifraCentavos)}`
      : `los ${quetzales(enUnaCifraCentavos)} de resultado`;
  return [`${nota} El resultado neto no incluye ${que} anterior a esa fecha ${EN_UNA_CIFRA}.`];
}

/** Lo que el saldo inicial del patrimonio dice de lo que vino en una sola cifra. */
function saldoInicialConLaCifra({ enUnaCifraCentavos, desdeCuando }: AperturaConResultados): string {
  const que =
    enUnaCifraCentavos < 0
      ? `ya descuenta una pérdida de ${quetzales(-enUnaCifraCentavos)}`
      : `incluye ${quetzales(enUnaCifraCentavos)} de resultado`;
  return `El saldo inicial ${que} anterior al ${desdeCuando}, ${EN_UNA_CIFRA}.`;
}

function saldoInicialSinElDetalle(apertura: AperturaConResultados): string {
  const sin = netoDeLaApertura(apertura) < 0 ? 'la pérdida' : 'el resultado';
  const detalle = apertura.enUnaCifraCentavos ? ' detallado en ventas y gastos' : '';
  return `El saldo inicial es el de la apertura sin ${sin} anterior al ${apertura.desdeCuando}${detalle}.`;
}

/** Las notas del estado de cambios en el patrimonio. */
export function notasDelPatrimonio(apertura: AperturaConResultados | null): string[] {
  if (!apertura) return [];
  return [
    ...(hayDetalle(apertura) ? [saldoInicialSinElDetalle(apertura)] : []),
    ...(apertura.enUnaCifraCentavos ? [saldoInicialConLaCifra(apertura)] : []),
  ];
}

/** Las aperturas del período y del período comparado, si las traen. */
export interface AperturasDeLosPeriodos {
  actual: AperturaConResultados | null;
  anterior: AperturaConResultados | null;
}

const comparativas = (notas: (apertura: AperturaConResultados) => string[], aperturas: AperturasDeLosPeriodos) => [
  ...(aperturas.actual ? notas(aperturas.actual) : []),
  ...(aperturas.anterior ? notas(aperturas.anterior).map((nota) => `En la columna comparada: ${nota}`) : []),
];

export const notasDeResultados = (aperturas: AperturasDeLosPeriodos): string[] =>
  comparativas(notasDeLaApertura, aperturas);

export const notasDelFlujo = (aperturas: AperturasDeLosPeriodos): string[] => comparativas(notaDelFlujo, aperturas);
