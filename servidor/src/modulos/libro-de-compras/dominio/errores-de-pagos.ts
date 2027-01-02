import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

const cuantos = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

export class CuentasPorPagarConPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuentas_por_pagar_con_pendientes';
  constructor(abiertos: number) {
    super(
      `Esta empresa tiene ${cuantos(abiertos, 'factura, contraseña o pago abierto', 'facturas, contraseñas o pagos abiertos')} en Cuentas por pagar. Ciérrelos primero.`,
    );
  }
}

export class ComprasSinPagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'compras_sin_pagar';
  constructor(facturas: number) {
    super(`Hay ${cuantos(facturas, 'factura sin pagar', 'facturas sin pagar')}. Anote primero su pago.`);
  }
}

export class NotasDePagoSinLigar extends ReglaDeNegocioInfringida {
  readonly codigo = 'notas_de_pago_sin_ligar';
  constructor(notas: number) {
    const [que, comoSeLiga, sinCompra] =
      notas === 1
        ? ['1 nota de débito «Pago a proveedores» que no paga ninguna compra', 'líguela a su', 'que ligarle, cámbiele']
        : [
            `${notas} notas de débito «Pago a proveedores» que no pagan ninguna compra`,
            'líguelas a su',
            'que ligarles, cámbieles',
          ];
    const noTiene = notas === 1 ? 'Si no tiene compra' : 'Si no tienen compra';
    super(
      `Hay ${que}. Antes de apagar la opción, ${comoSeLiga} compra en el Libro de compras. ` +
        `${noTiene} ${sinCompra} en Bancos el concepto a «Anticipo a proveedores».`,
    );
  }
}

export class FaltaContestarSiSePago extends DatoInvalido {
  readonly codigo = 'falta_contestar_si_se_pago';
  constructor() {
    super('Conteste si la factura ya se pagó.', { campo: 'pago' });
  }
}

export class FechaDePagoFutura extends DatoInvalido {
  readonly codigo = 'fecha_de_pago_futura';
  constructor() {
    super('El día del pago no puede ser posterior a hoy.', { campo: 'fecha' });
  }
}

export class RetencionQueNoExiste extends DatoInvalido {
  readonly codigo = 'retencion_que_no_existe';
  constructor() {
    super('Esa factura no tiene la retención que marcó como no practicada.', { campo: 'sinRetener' });
  }
}

export class FaltaQuienPagaLaRetencion extends DatoInvalido {
  readonly codigo = 'falta_quien_paga_la_retencion';
  constructor() {
    super('Diga quién paga lo que no se retuvo: la empresa o el proveedor.', { campo: 'tratoDeLaRetencion' });
  }
}

export class PagoEnOtraMonedaOtroDia extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_en_otra_moneda_otro_dia';
  constructor() {
    super('El tipo de cambio pudo variar. Elija «No sé todavía»; su contador termina de aclararla.');
  }
}

export class FaltaElTipoDePersona extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_el_tipo_de_persona';
  constructor() {
    super('Primero indique si la empresa es de una persona o es una sociedad.');
  }
}

export class FaltaElMedioDelPago extends DatoInvalido {
  readonly codigo = 'falta_el_medio_del_pago';
  constructor() {
    super('¿Pagó por banco o en efectivo?', { campo: 'medioDelTercero' });
  }
}

export class PagoPorBancoVaPorFactura extends DatoInvalido {
  readonly codigo = 'pago_por_banco_va_por_factura';
  constructor() {
    super('El cheque o la transferencia se elige en cada factura, no para varias a la vez.', { campo: 'pago' });
  }
}

export class NoRetenidoVaPorFactura extends DatoInvalido {
  readonly codigo = 'no_retenido_va_por_factura';
  constructor() {
    super('«No le retuve» se contesta en cada factura, no para varias a la vez.', { campo: 'pago' });
  }
}

export class NoHayNadaQuePagar extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_hay_nada_que_pagar';
  constructor() {
    super('Esa factura no tiene nada pendiente de pago.');
  }
}

export class NoHayNadaQueDevolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_hay_nada_que_devolver';
  constructor() {
    super('El proveedor no le debe nada de esa factura.');
  }
}

export class DocumentoSinPagos extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_sin_pagos';
  constructor() {
    super('En ese documento no se anota cómo se pagó.');
  }
}

export class PagoNoAclarable extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_no_aclarable';
  constructor() {
    super('Solo se aclara un pago que quedó en «No sé todavía».');
  }
}

export class FaltaElMotivoDelPago extends DatoInvalido {
  readonly codigo = 'falta_el_motivo';
  constructor() {
    super('Escriba el motivo.', { campo: 'motivo' });
  }
}

export class FaltaElMovimientoDelBanco extends DatoInvalido {
  readonly codigo = 'falta_el_movimiento_del_banco';
  constructor() {
    super('Elija el cheque o la transferencia con que se pagó.', { campo: 'movimientoBancarioId' });
  }
}

export class MovimientoNoSirveParaElPago extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_no_sirve_para_el_pago';
  constructor(razon: string) {
    super(razon);
  }
}

export class MovimientoPagaUnaFactura extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_paga_una_factura';
  constructor(factura: string) {
    super(`Este movimiento paga la factura ${factura}. Quítelo primero de la factura.`);
  }
}

export class FaltaDecirQuePasoConElDinero extends DatoInvalido {
  readonly codigo = 'falta_que_paso_con_el_dinero';
  constructor() {
    super('Diga qué pasó con el dinero de esa factura.', { campo: 'dinero' });
  }
}

export class DocumentoConPagos extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_con_pagos';
  constructor() {
    super(
      'Esta compra ya tuvo un pago: se anula y queda en el historial. Después puede registrarla otra vez con el mismo número.',
    );
  }
}

export class QuitePrimeroElPago extends ReglaDeNegocioInfringida {
  readonly codigo = 'quite_primero_el_pago';
  constructor() {
    super('Primero quite el pago o la devolución anotados después de esta nota de crédito.');
  }
}
