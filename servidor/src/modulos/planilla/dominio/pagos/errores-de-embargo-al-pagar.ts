import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Al pagar un finiquito con un embargo que el cálculo no consideró o que cambió después (PL-8b). No se puede saltar. */
export class FiniquitoConEmbargoSinConsiderar extends ReglaDeNegocioInfringida {
  readonly codigo = 'finiquito_con_embargo_sin_considerar';

  constructor(nombres: readonly string[]) {
    super(
      `No pague: hay un embargo judicial de ${nombres.join(' y ')} que el finiquito no consideró o que cambió después de ` +
        'calcularlo. Anule la planilla de finiquito, créela otra vez y calcúlela.',
    );
  }
}
