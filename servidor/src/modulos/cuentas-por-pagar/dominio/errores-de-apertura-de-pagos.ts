import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { fechaLegible } from './avisos.js';

/** Con la carga inicial abierta, un saldo inicial sin movimientos se corrige o se elimina: no se da por pagado (§5.3). */
export class CorrijaElSaldoInicial extends ReglaDeNegocioInfringida {
  readonly codigo = 'corrija_el_saldo_inicial';

  constructor(etiqueta: string) {
    super(
      `La carga inicial está abierta y el saldo inicial ${etiqueta} no tiene movimientos: quítelo de la contraseña, desautorícelo y corríjalo o elimínelo en Saldos iniciales.`,
    );
  }
}

/** La fecha de una corrección de error no puede ser futura ni anterior a la fecha de inicio de la empresa. */
export class FechaDeAperturaInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_pago_invalida';

  constructor(fechaDeInicio: string | null) {
    const desde = fechaDeInicio === null ? '' : ` ni anterior al ${fechaLegible(fechaDeInicio)} (fecha de inicio)`;
    super(`La fecha no puede ser futura${desde}.`, { campo: 'fecha' });
  }
}

/**
 * Al reaplicar o ligar un cheque de apertura la fecha del pago ya viene dada y no se puede cambiar: si es anterior a la
 * fecha de inicio, ese pago no puede cubrir un saldo inicial.
 */
export class PagoAnteriorAlInicio extends DatoInvalido {
  readonly codigo = 'fecha_de_pago_invalida';

  constructor(fecha: string, fechaDeInicio: string) {
    super(
      `Este pago es del ${fechaLegible(fecha)}, anterior a la fecha de inicio (${fechaLegible(fechaDeInicio)}): no puede cubrir un saldo inicial. Lo pagado antes del inicio ya debe venir rebajado en él.`,
      { campo: 'fecha' },
    );
  }
}
