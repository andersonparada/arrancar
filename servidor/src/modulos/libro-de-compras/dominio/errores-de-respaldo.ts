import { montoLegible } from '../../core/compartido/dominio/monto-legible.js';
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

  constructor(recibo: string, factura: string) {
    super(`El recibo ${recibo} ya tiene la factura ${factura}. Si está mal, anúlela primero desde su ficha.`);
  }
}

export class TotalDistintoDelRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'total_distinto_del_recibo';

  constructor({ recibos, factura, diferencia, cuantos }: CifrasDelTotal) {
    const deQue = cuantos > 1 ? `la suma de los ${cuantos} recibos` : 'el recibo';
    super(
      `La factura (${montoLegible(factura)}) no es por el mismo total que ${deQue} (${montoLegible(recibos)}): hay una diferencia de ${montoLegible(diferencia)}. Pida que la corrijan o avise a su contador.`,
    );
  }
}

interface CifrasDelTotal {
  recibos: string;
  factura: string;
  diferencia: string;
  cuantos: number;
}

/** Los recibos elegidos no pueden ir en la misma factura. */
export class RecibosNoJuntables extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibos_no_juntables';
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
