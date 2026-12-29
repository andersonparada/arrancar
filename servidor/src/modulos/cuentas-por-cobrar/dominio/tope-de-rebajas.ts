/** Cuánto se puede rebajar todavía de una factura, por rebajas y devoluciones (FEL-C12). Sin base ni red. */
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Lo vigente en el Libro sobre una factura, en centavos. */
export interface SumasDeLaFactura {
  facturaCentavos: number;
  debitosCentavos: number;
  /** Notas de crédito y de abono. */
  rebajasCentavos: number;
}

export class RebajaExcedeLaFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'rebaja_excede_la_factura';

  constructor(quedaCentavos: number) {
    super(
      quedaCentavos > 0
        ? `De esta factura solo quedan Q${deCentavos(quedaCentavos)} por rebajar, contando sus notas: escriba un monto menor.`
        : 'Las notas de esta factura ya la rebajan por completo: no cabe rebajar más.',
    );
  }
}

/**
 * La rebaja nueva, más las ya hechas, no pasa de la factura más sus notas de débito. Vale para toda nota de la
 * aplicación, también la de abono, que el Libro no limita.
 * @throws RebajaExcedeLaFactura
 */
export function exigirQueLaRebajaQuepa(sumas: SumasDeLaFactura, nuevaCentavos: number): void {
  const queda = sumas.facturaCentavos + sumas.debitosCentavos - sumas.rebajasCentavos;
  if (nuevaCentavos > queda) throw new RebajaExcedeLaFactura(Math.max(queda, 0));
}
