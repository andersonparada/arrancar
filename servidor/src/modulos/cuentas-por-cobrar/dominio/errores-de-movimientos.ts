import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del movimiento de caja no cumple sus reglas. */
export class MovimientoInvalido extends DatoInvalido {
  readonly codigo = 'movimiento_invalido';

  constructor(detalle: string, campo?: string) {
    super(detalle, campo ? { campo } : undefined);
  }
}

/** Sobre el tope, el gasto y la compra llevan la foto del comprobante (§5.5). */
export class MovimientoSinComprobante extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_sin_comprobante';

  constructor() {
    super('Este monto exige la foto del comprobante.');
  }
}

/** Sin Bancos, quien confirma un depósito ve la boleta del banco: sin ella el faltante se taparía con un depósito inventado (§5.5). */
export class DepositoSinBoleta extends ReglaDeNegocioInfringida {
  readonly codigo = 'deposito_sin_boleta';

  constructor() {
    super('El depósito exige la foto de la boleta del banco.');
  }
}

/** El efectivo no se mueve con cualquier medio: la caja cuenta efectivo y cheques. */
export class MedioNoPermitidoEnCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'medio_no_permitido_en_caja';

  constructor(tipo: string) {
    super(`Un movimiento de tipo «${tipo}» no se registra con ese medio de pago.`);
  }
}

/** El concepto escogido no es del tipo del movimiento (un ingreso lleva un concepto de ingreso). */
export class ConceptoNoCorresponde extends DatoInvalido {
  readonly codigo = 'concepto_no_corresponde';

  constructor(tipo: string) {
    super(`El concepto escogido no sirve para un movimiento de tipo «${tipo}».`, { campo: 'conceptoId' });
  }
}

/** Un depósito o traslado ya se confirmó o se rechazó. */
export class MovimientoYaConfirmado extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_ya_confirmado';

  constructor() {
    super('Este movimiento ya se confirmó o se rechazó.');
  }
}

/** Solo los depósitos y traslados pasan por «en tránsito». */
export class MovimientoSinTransito extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_sin_transito';

  constructor() {
    super('Solo los depósitos y los traslados se confirman o se rechazan.');
  }
}

/**
 * Con Bancos activo, un depósito de caja se confirma con su nota de Bancos (la que se registra al confirmar o una que
 * ya existe), no con una segunda persona (decisión del 2026-12-02; VCJ-10).
 */
export class DepositoSeConfirmaEnBancos extends ReglaDeNegocioInfringida {
  readonly codigo = 'deposito_se_confirma_en_bancos';

  constructor() {
    super('Con Bancos activo, el depósito se confirma con la cuenta bancaria que lo recibió o con su nota de Bancos.');
  }
}

/** La nota o el movimiento de Bancos escogido no puede confirmar este depósito. */
export class NotaDeBancosNoSirve extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_de_bancos_no_sirve';

  constructor(motivo: string) {
    super(`Esa nota de Bancos no sirve para confirmar el depósito: ${motivo}`);
  }
}

/** El depósito se confirma con la cuenta y la nota de Bancos, o con una nota que ya existe, no con las dos cosas. */
export class DatosDeBancosContradictorios extends DatoInvalido {
  readonly codigo = 'datos_de_bancos_contradictorios';

  constructor() {
    super('Indique la cuenta bancaria o la nota de Bancos que ya existe, no las dos.');
  }
}

/** El movimiento ya se anuló. */
export class MovimientoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_ya_anulado';

  constructor() {
    super('El movimiento ya está anulado.');
  }
}

/** Un traslado que ya salió y está en tránsito no se anula: se rechaza para que regrese a su caja. */
export class MovimientoNoSeAnula extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_no_se_anula';

  constructor(detalle: string) {
    super(detalle);
  }
}

/** Quien recibe un traslado lo hace en una caja distinta de la que lo envió. */
export class TrasladoALaMismaCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'traslado_a_la_misma_caja';

  constructor() {
    super('El traslado se acepta en otra caja, no en la que lo envió.');
  }
}

/** Las compras de inventario desde la caja necesitan que la empresa controle existencias (§24.2). */
export class RequiereInventarios extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_inventarios';

  constructor() {
    super('Esta empresa no controla existencias: no se registran compras de inventario desde la caja.');
  }
}

/** El comprobante elegido no existe, no se subió para un movimiento de caja o ya respalda otro movimiento. */
export class ComprobanteNoValido extends DatoInvalido {
  readonly codigo = 'comprobante_no_valido';

  constructor() {
    super('El comprobante elegido no existe o ya se usó en otro movimiento. Súbalo de nuevo.', {
      campo: 'fotoArchivoId',
    });
  }
}
