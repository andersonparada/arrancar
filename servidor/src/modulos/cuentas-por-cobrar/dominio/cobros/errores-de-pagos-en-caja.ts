import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Un cobro de oficina es un solo recibo: lo fiscal y lo de control se cobran por separado. */
export class RecibosDeDosClases extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibos_de_dos_clases';

  constructor() {
    super('Cobre por separado los documentos fiscales y los comprobantes de control: llevan recibos distintos.');
  }
}

export class ClaseDelSaldoObligatoria extends DatoInvalido {
  readonly codigo = 'clase_del_saldo_obligatoria';

  constructor() {
    super('Indique si lo que sobra es un anticipo de documentos fiscales o de ventas de control.', {
      campo: 'claseDelSaldoAFavor',
    });
  }
}

export class MedioNoAdmitidoEnElPago extends DatoInvalido {
  readonly codigo = 'medio_no_admitido_en_el_pago';

  constructor(mensaje: string) {
    super(mensaje, { campo: 'medioId' });
  }
}

export class PagoRepetidoDistinto extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_repetido_distinto';

  constructor() {
    super('Esa solicitud ya se registró con otro cliente u otro monto. Vuelva a armar el pago.');
  }
}
