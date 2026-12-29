import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

const AVISE_AL_CONTADOR = 'Guarde la factura y avise a su contador.';

/** El documento no es un recibo vigente al que se le pueda anotar su factura. */
export class ReciboNoRespaldable extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_no_respaldable';

  constructor(porQue: string) {
    super(`${porQue} ${AVISE_AL_CONTADOR}`);
  }
}

export class ReciboYaTieneFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_ya_tiene_factura';

  constructor(factura: string) {
    super(`Este recibo ya tiene la factura ${factura}. Si está mal, anúlela primero desde su ficha.`);
  }
}

export class TotalDistintoDelRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'total_distinto_del_recibo';

  constructor(recibo: string, factura: string) {
    super(
      `La factura (Q${factura}) no es por el mismo total que el recibo (Q${recibo}). Pida al proveedor una factura por Q${recibo}; si el precio cambió o cobró el IVA aparte, todavía no se puede enlazar. ${AVISE_AL_CONTADOR}`,
    );
  }
}

export class FacturaObligaARetener extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_del_recibo_obliga_a_retener';

  constructor() {
    super(`Con esta factura la empresa tendría que retener, y eso cambia lo que se paga. ${AVISE_AL_CONTADOR}`);
  }
}

/** Anular o eliminar un recibo que tiene factura, o eliminar la factura. */
export class DocumentoConFacturaDeRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_con_factura_de_recibo';
}

export class NotaSobreFacturaDeRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_sobre_factura_de_recibo';

  constructor() {
    super(`Esta factura respalda un recibo y sus notas todavía no se anotan. ${AVISE_AL_CONTADOR}`);
  }
}
