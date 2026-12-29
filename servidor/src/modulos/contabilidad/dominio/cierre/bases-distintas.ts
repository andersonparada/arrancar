import type { HallazgoDeCierre } from './revision-de-cierre.js';

interface Bases {
  baseContableCentavos: number;
  baseFiscalCentavos: number;
}

/**
 * Bajo NIIF para las PYMES y el régimen sobre utilidades, una base contable distinta de la fiscal pide el impuesto
 * diferido, que todavía no se calcula: se avisa (CT-P18). Quien llama comprueba el marco y el régimen.
 */
export function hallazgoDeBasesDistintas(bienes: readonly Bases[]): HallazgoDeCierre[] {
  const distintos = bienes.filter((bien) => bien.baseContableCentavos !== bien.baseFiscalCentavos).length;
  if (distintos === 0) return [];
  const cuantos = distintos === 1 ? '1 bien tiene' : `${distintos} bienes tienen`;
  const mensaje =
    `${cuantos} un valor para la contabilidad distinto del que cuenta para el impuesto sobre la renta. Con las NIIF ` +
    'para las PYMES eso puede pedir un impuesto diferido, que el sistema todavía no calcula: consúltelo con su contador.';
  return [{ codigo: 'bases_fiscales_y_contables_distintas', nivel: 'aviso', mensaje }];
}
