import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class FacturaDeUnRecibo extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_de_un_recibo';

  constructor() {
    super('Esta factura es de un recibo: la entrada se liga al recibo.');
  }
}

export class DocumentoQueNoSeLiga extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_que_no_se_liga';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class LineaQueNoSeLiga extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_que_no_se_liga';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class ProveedorDistinto extends ReglaDeNegocioInfringida {
  readonly codigo = 'proveedor_distinto';

  constructor() {
    super('La factura es de otro proveedor: solo se liga a las entradas de quien facturó.');
  }
}

export class NadaPorLigar extends ReglaDeNegocioInfringida {
  readonly codigo = 'nada_por_ligar';

  constructor() {
    super('No queda nada por ligar entre esas entradas y esas líneas.');
  }
}

export class DiferenciaPideMotivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'diferencia_pide_motivo';

  constructor(detalles: { numeroDeLinea: number; recibido: string; facturado: string }) {
    super(
      `El precio de la línea ${detalles.numeroDeLinea} no es el que se estimó (de Q${detalles.recibido} a ` +
        `Q${detalles.facturado}): revíselo y escriba el motivo.`,
      detalles,
    );
  }
}

/** Lo mismo para quien no ve costos: sin las cifras. */
export class DiferenciaPideMotivoSinCostos extends ReglaDeNegocioInfringida {
  readonly codigo = 'diferencia_pide_motivo';

  constructor() {
    super('El precio de la factura no es el que se estimó: revísela y escriba el motivo.');
  }
}

export class OrdenadaPorOtroModulo extends ReglaDeNegocioInfringida {
  readonly codigo = 'liga_de_otro_modulo';

  constructor() {
    super('Lo que se recibió de una orden se liga y se desliga desde la orden.');
  }
}

export class LigaDeOtraPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'liga_de_otra_persona';

  constructor() {
    super('En esta empresa la factura la liga otra persona, no quien anotó la entrada.');
  }
}

export class LigaQueNoSeDeshace extends ReglaDeNegocioInfringida {
  readonly codigo = 'liga_que_no_se_deshace';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class LigaYaDeshecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'liga_ya_deshecha';

  constructor() {
    super('Esa liga ya se deshizo.');
  }
}

export class EntradaLigada extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrada_ligada';

  constructor() {
    super('Está ligada a una factura: desligue la factura primero.');
  }
}

export class EntradaConBajas extends ReglaDeNegocioInfringida {
  readonly codigo = 'entrada_con_bajas';

  constructor() {
    super('Tiene bajas vigentes: deshágalas primero.');
  }
}

export class AjusteDeUnaLiga extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_de_una_liga';

  constructor() {
    super('Este ajuste nació de ligar una factura a una entrada: desligue la factura.');
  }
}

export class AjusteDeUnaBaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_de_una_baja';

  constructor() {
    super('Esta rebaja nació de marcar «No se va a pagar» mercadería por facturar: deshágalo en su entrada.');
  }
}

export class HayFacturaPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'hay_factura_pendiente';

  constructor() {
    super(
      'Este proveedor tiene una factura con mercadería sin recibir ni ligar: resuélvala antes de marcar «No se va a pagar».',
    );
  }
}

export class BajaDeLoPropio extends ReglaDeNegocioInfringida {
  readonly codigo = 'baja_de_lo_propio';

  constructor() {
    super('Quien anotó la entrada no puede darla de baja: pídalo a otra persona.');
  }
}

export class BajaYaDeshecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'baja_ya_deshecha';

  constructor() {
    super('Esa baja ya se deshizo.');
  }
}

export class BajaInvalida extends DatoInvalido {
  readonly codigo = 'baja_invalida';

  constructor(mensaje: string) {
    super(mensaje);
  }
}
