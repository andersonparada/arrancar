import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Un cobro sin cargos es un anticipo y hay que decir si es de un bien o de un servicio. */
export class AnticipoSinNaturaleza extends DatoInvalido {
  readonly codigo = 'anticipo_sin_naturaleza';

  constructor() {
    super('Un cobro sin documentos por cobrar es un anticipo: diga si es por un bien o por un servicio.', {
      campo: 'anticipo.naturaleza',
    });
  }
}

export class AnticipoConAplicaciones extends DatoInvalido {
  readonly codigo = 'anticipo_con_aplicaciones';

  constructor() {
    super('Los datos de anticipo solo van en un cobro que no se aplica a ningún documento.', {
      campo: 'anticipo',
    });
  }
}

export class FechaPactadaObligatoria extends DatoInvalido {
  readonly codigo = 'fecha_pactada_obligatoria';

  constructor() {
    super('Un anticipo de servicio lleva la fecha en que se pactó prestarlo.', {
      campo: 'anticipo.fechaPactadaDePrestacion',
    });
  }
}

export class DteDeAnticipoIncompleto extends DatoInvalido {
  readonly codigo = 'dte_de_anticipo_incompleto';

  constructor() {
    super('El recibo de anticipo se identifica con su autorización, serie y número: escriba los tres o ninguno.', {
      campo: 'anticipo.dte',
    });
  }
}

export class DteDeAnticipoDeUnBien extends DatoInvalido {
  readonly codigo = 'dte_de_anticipo_de_un_bien';

  constructor() {
    super('El recibo de anticipo solo existe para anticipos de servicios.', { campo: 'anticipo.dte' });
  }
}

/** El recibo de pago no lleva serie ni autorización (§4.6, CV-18): un DTE no puede quedar en él. */
export class DteDeAnticipoEnReciboDePago extends DatoInvalido {
  readonly codigo = 'dte_de_anticipo_en_recibo_de_pago';

  constructor() {
    super(
      'El recibo de anticipo es un documento fiscal y no puede quedar en un recibo de pago. Elija el recibo de cobro o quite sus datos.',
      { campo: 'claseDelSaldoAFavor' },
    );
  }
}

/** Con la empresa en `factura_obligatoria`, un anticipo por un bien se factura (VC-P13). */
export class AnticipoSinFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'anticipo_sin_factura';

  constructor() {
    super(
      'Su empresa pide factura para recibir el anticipo de un bien. Emítala primero o tome el pedido sin anticipo.',
    );
  }
}

/** El mismo recibo de anticipo no puede estar en dos cobros. */
export class DteDeAnticipoRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'dte_de_anticipo_repetido';

  constructor() {
    super('Ese recibo de anticipo ya está en otro cobro.');
  }
}

/** Sobre el tope de la empresa, el cobro directo exige la autorización de una segunda persona. */
export class CobroDirectoSinSegundaPersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_directo_sin_segunda_persona';

  constructor() {
    super('Sobre el tope, un cobro directo necesita la autorización de una segunda persona.');
  }
}
