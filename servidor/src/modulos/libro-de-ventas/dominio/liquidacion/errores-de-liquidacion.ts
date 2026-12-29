import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** La liquidación solo aplica a un documento sin destino: con destino, la cartera lleva la deuda. */
export class LiquidacionConDestino extends ReglaDeNegocioInfringida {
  readonly codigo = 'liquidacion_con_destino';

  constructor() {
    super('Un documento que va a la cartera no se liquida aquí: la cartera lleva su deuda.');
  }
}

/** Las clases de caja son de lo que llega con turno desde Ventas y cobros, nunca del registro a mano. */
export class ClaseDeCajaSinTurno extends DatoInvalido {
  readonly codigo = 'clase_de_caja_sin_turno';

  constructor(clase: string) {
    super(`La clase «${clase}» solo existe con un turno de caja abierto: sin turno, use «valores por depositar».`);
  }
}

/** El recibo no se liquida. */
export class DocumentoNoSeLiquida extends ReglaDeNegocioInfringida {
  readonly codigo = 'documento_no_se_liquida';

  constructor() {
    super('Este tipo de documento no se liquida.');
  }
}

/** La clase no corresponde al tipo de documento (por ejemplo, una devolución en una factura). */
export class ClaseDeLiquidacionNoCorresponde extends DatoInvalido {
  readonly codigo = 'clase_de_liquidacion_no_corresponde';

  constructor(clase: string) {
    super(`La clase de liquidación «${clase}» no corresponde a este tipo de documento.`);
  }
}

export class MontoDeLiquidacionInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_liquidacion_invalido';

  constructor() {
    super('Cada liquidación debe ser de un monto mayor que cero.');
  }
}

/** Una misma clase (y cuenta) no se repite en el documento: se suman sus montos. */
export class LiquidacionRepetida extends DatoInvalido {
  readonly codigo = 'liquidacion_repetida';

  constructor() {
    super('Hay dos liquidaciones de la misma clase y cuenta: súmelas en una sola.');
  }
}

/** Lo liquidado más las retenciones registradas debe ser el total del documento. */
export class LiquidacionNoCuadra extends ReglaDeNegocioInfringida {
  readonly codigo = 'liquidacion_no_cuadra';

  constructor() {
    super('Lo liquidado más las retenciones debe ser igual al total del documento.');
  }
}

export class CuentaBancariaRequerida extends DatoInvalido {
  readonly codigo = 'cuenta_bancaria_requerida';

  constructor() {
    super('Escoja la cuenta bancaria de la liquidación.');
  }
}

export class CuentaBancariaNoAplica extends DatoInvalido {
  readonly codigo = 'cuenta_bancaria_no_aplica';

  constructor() {
    super('Solo la liquidación por banco lleva cuenta bancaria, y solo con Bancos activo.');
  }
}

export class MotivoDeLiquidacionRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_liquidacion_requerido';

  constructor() {
    super('Escriba el motivo de la liquidación (hasta 300 caracteres).');
  }
}

export class MotivoSinContraprestacionInvalido extends DatoInvalido {
  readonly codigo = 'motivo_sin_contraprestacion_invalido';

  constructor() {
    super('Escoja el motivo de la liquidación sin contraprestación, y solo ahí.');
  }
}

export class ReferenciaDeLiquidacionInvalida extends DatoInvalido {
  readonly codigo = 'referencia_de_liquidacion_invalida';

  constructor() {
    super('La referencia de la liquidación debe tener de 1 a 100 caracteres.');
  }
}

/** La factura especial lleva siempre sus retenciones en el mismo registro: la propia factura es su constancia. */
export class FespSinSusRetenciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'fesp_sin_sus_retenciones';

  constructor() {
    super('La factura especial recibida debe registrarse con sus retenciones de IVA e ISR.');
  }
}

/** La nota quiere rebajar «Clientes sin auxiliar» de una factura que no lo tiene o no alcanza. */
export class RebajaSinSaldoSinCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'rebaja_sin_saldo_sin_cartera';

  constructor() {
    super('La factura que corrige la nota no tiene saldo suficiente por cobrar sin cartera.');
  }
}

export class CompensacionVaEnLaCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'compensacion_va_en_la_cartera';

  constructor() {
    super('Envíe la venta a la cartera y use Compensar.');
  }
}

/** Al anular a mano un documento cobrado de contado hay que decir qué pasa con el dinero: sin elección quedaría sin asentar. */
export class DestinoDelDineroRequerido extends DatoInvalido {
  readonly codigo = 'destino_del_dinero_requerido';

  constructor() {
    super(
      'Este documento se cobró de contado: escoja si lo recibido se devuelve o queda como saldo a favor del cliente.',
      {
        campo: 'liquidacion',
      },
    );
  }
}

/** La anulación pide devolver o dejar saldo a favor con una opción desconocida. */
export class EleccionDeAnulacionInvalida extends DatoInvalido {
  readonly codigo = 'eleccion_de_anulacion_invalida';

  constructor() {
    super('Escoja si lo recibido se devuelve o queda como saldo a favor del cliente.');
  }
}

/** El documento ya no tiene nada fuera de la cartera (otro usuario lo ingresó, se anuló o se cobró). */
export class SinSaldoSinCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_saldo_sin_cartera';

  constructor() {
    super('El documento ya no tiene saldo fuera de la cartera: vuelva a cargar la bandeja.');
  }
}

/** Lo pendiente no puede pasar a la cartera (sin cliente, o de un tipo que no es cartera). */
export class NoPuedeEntrarALaCartera extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_puede_entrar_a_la_cartera';

  constructor(impedimento: string) {
    super(impedimento);
  }
}
