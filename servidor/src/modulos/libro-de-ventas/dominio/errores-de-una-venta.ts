import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class TipoDeFacturaNoAdmitidoEnUnaVenta extends DatoInvalido {
  readonly codigo = 'tipo_de_factura_no_admitido_en_una_venta';

  constructor() {
    super('Ese tipo de documento no es una factura que se pueda registrar desde una venta.');
  }
}

export class FechaDeFacturaFutura extends DatoInvalido {
  readonly codigo = 'fecha_de_factura_futura';

  constructor() {
    super('La fecha de emisión de la factura no puede ser futura.');
  }
}

/** La factura nacida de una venta solo se anula desde ella, que devuelve la mercadería y el dinero. */
export class FacturaDeUnaVenta extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_de_una_venta';

  constructor() {
    super('Esta factura nació de una venta: anule la venta, que anula también la factura.');
  }
}

export class FacturaQueNoEsDeUnaVenta extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_sin_venta';

  constructor() {
    super('Ese documento no nació de una venta: se anula desde el Libro de ventas.');
  }
}

/** La SAT la tiene anulada (según su bandeja): no ampara una venta ni se puede tratar como error de captura. */
export class FacturaAnuladaEnLaSat extends ReglaDeNegocioInfringida {
  readonly codigo = 'factura_anulada_en_la_sat';
}
