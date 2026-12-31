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

  /** `parte` nombra las líneas cuando el tope es el de un tratamiento del IVA y no el de toda la factura. */
  constructor(quedaCentavos: number, parte: string | null = null) {
    const de = parte ? `las líneas ${parte} de esta factura` : 'esta factura';
    super(
      quedaCentavos > 0
        ? `De ${de} solo quedan Q${deCentavos(quedaCentavos)} por rebajar, contando sus notas: escriba un monto menor.`
        : `Las notas ya rebajan ${de} por completo: no cabe rebajar más.`,
    );
  }
}

/**
 * La rebaja nueva, más las ya hechas, no pasa de la factura más sus notas de débito. Vale para toda nota de la
 * aplicación, también la de abono, que el Libro no limita. Con `parte`, las sumas son las de un tratamiento del IVA.
 * @throws RebajaExcedeLaFactura
 */
export function exigirQueLaRebajaQuepa(sumas: SumasDeLaFactura, nuevaCentavos: number, parte?: string): void {
  const queda = sumas.facturaCentavos + sumas.debitosCentavos - sumas.rebajasCentavos;
  if (nuevaCentavos > queda) throw new RebajaExcedeLaFactura(Math.max(queda, 0), parte ?? null);
}
