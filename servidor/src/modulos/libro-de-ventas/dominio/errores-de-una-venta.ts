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

/** La que sustituye a la rechazada por la SAT queda en el mes de la rechazada; cambiarlo lo decide el contador. */
export class SustitutaAnteriorALaRechazada extends ReglaDeNegocioInfringida {
  readonly codigo = 'sustituta_anterior_a_la_rechazada';

  constructor() {
    super('La factura que sustituye no puede tener una fecha anterior a la de la rechazada.');
  }
}

export class CambioDeRegimenEntreMeses extends ReglaDeNegocioInfringida {
  readonly codigo = 'cambio_de_regimen_entre_meses';

  constructor() {
    super(
      'El régimen de IVA cambió entre el mes de la entrega y el de la factura nueva: consúltelo con su contador antes de emitirla.',
    );
  }
}

/** La sustituta ya está en el Libro como otro documento (de la bandeja o a mano): sumarla aquí contaría doble. */
export class SustitutaYaRegistrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'sustituta_ya_registrada';

  constructor(documento: { serie: string | null; numero: string; fechaEmision: string }) {
    const numero = [documento.serie, documento.numero].filter(Boolean).join('-');
    const fecha = documento.fechaEmision.split('-').reverse().join('/');
    super(
      `Esa factura ya está en el Libro como el documento ${numero} del ${fecha}: anule primero ese registro y vuelva a intentarlo.`,
    );
  }
}
