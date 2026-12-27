import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { deCentavosEnteros } from './decimales.js';

/** El resto de la línea no se puede descartar (no está en la bandeja, no es un resto o la nota no corresponde). */
export class RestoNoDescartable extends ReglaDeNegocioInfringida {
  readonly codigo = 'resto_no_descartable';

  constructor(motivo: string) {
    super(motivo);
  }
}

/** La causa no corresponde a la línea. */
export class CausaDeRestoNoAplica extends DatoInvalido {
  readonly codigo = 'causa_de_resto_no_aplica';

  constructor(motivo = 'Esta línea no admite esa causa.') {
    super(motivo, { campo: 'causa' });
  }
}

export class MontoDeRestoInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_resto_invalido';

  constructor() {
    super('Escriba un monto mayor que cero.', { campo: 'monto' });
  }
}

/** El resto no existe o ya se devolvió. */
export class RestoNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'resto_no_vigente';

  constructor() {
    super('Ese resto ya no está descartado.');
  }
}

/** La línea entera no se descarta mientras tenga un resto descartado. */
export class LineaConRestos extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_con_restos';

  constructor() {
    super('La línea tiene un resto descartado: devuélvalo antes (pestaña «Descartadas»).');
  }
}

/** Un resto vigente de una factura o nota del libro, para decir cuál hay que devolver. */
export interface RestoDelDocumento {
  documento: string;
  numeroDeLinea: number;
  montoCentavos: bigint;
}

/**
 * Anular o eliminar en el libro un documento con un resto descartado dejaría su gasto cargado y el puente con saldo
 * contrario: primero se devuelve el resto.
 */
export class DocumentoConRestos extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_con_restos';

  constructor(restos: readonly RestoDelDocumento[]) {
    const cuales = restos.map(
      (r) => `${r.documento}, línea ${r.numeroDeLinea}: Q${deCentavosEnteros(r.montoCentavos)}`,
    );
    super(
      `El documento tiene un resto descartado en Inventarios (${cuales.join('; ')}). Devuélvalo antes en Inventarios, «Por recibir», pestaña «Descartadas» (lo hace quien puede descartar líneas); después anule la nota de crédito, si la hay, y por último la factura.`,
      { restos: cuales },
    );
  }
}
