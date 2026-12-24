import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** El depósito de efectivo no trae ningún recibo. */
export class DepositoSinRecibos extends DatoInvalido {
  readonly codigo = 'deposito_sin_recibos';

  constructor() {
    super('Elija al menos un recibo o escriba cuánto deposita de ventas de contado y otros movimientos.', {
      campo: 'cobroIds',
    });
  }
}

/** Un recibo no se puede depositar: no existe, no es efectivo directo, no está vigente o ya se depositó. */
export class ReciboNoDepositable extends ReglaDeNegocioInfringida {
  readonly codigo = 'recibo_no_depositable';

  constructor(motivo: string) {
    super(`No se puede depositar: ${motivo}`);
  }
}

/** El monto depositado no es el de los recibos y no se explicó la diferencia. */
export class DiferenciaDeDepositoSinMotivo extends DatoInvalido {
  readonly codigo = 'diferencia_de_deposito_sin_motivo';

  constructor(totalDeRecibosCentavos: number) {
    super(
      `Lo depositado no es lo cobrado (Q${deCentavos(totalDeRecibosCentavos)}): explique la diferencia con su motivo.`,
      { campo: 'motivoDeDiferencia' },
    );
  }
}

/** Se dio un motivo de diferencia, pero lo depositado cuadra con los recibos. */
export class MotivoDeDiferenciaSobrante extends DatoInvalido {
  readonly codigo = 'motivo_de_diferencia_sobrante';

  constructor() {
    super('Lo depositado cuadra con los recibos: no lleva motivo de diferencia.', { campo: 'motivoDeDiferencia' });
  }
}

/** La fecha del depósito es futura o anterior a la de alguno de sus recibos. */
export class FechaDeDepositoInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_deposito_invalida';

  constructor(mensaje: string) {
    super(mensaje, { campo: 'fecha' });
  }
}

export class DepositoYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'deposito_ya_anulado';

  constructor() {
    super('El depósito de efectivo ya está anulado.');
  }
}

/** Bancos quiere cambiar la nota que confirmó el depósito de un turno (VCJ-10). */
export class MovimientoDeUnDepositoDeCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_un_deposito_de_caja';

  constructor(numero: number, cambio: string) {
    super(`La nota de Bancos confirmó el depósito #${numero} de una caja: no se puede ${cambio}.`);
  }
}

/** Bancos quiere cambiar la nota de un depósito de efectivo vigente. */
export class MovimientoDeUnDeposito extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_de_un_deposito_de_efectivo';

  constructor(cambio: string) {
    super(
      `La nota de Bancos respalda un depósito de efectivo de Ventas y cobros: no se puede ${cambio}; anule el depósito desde Ventas y cobros.`,
    );
  }
}
