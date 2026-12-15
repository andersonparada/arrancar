import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un cargo a una tarjeta de crédito no se paga con la nota de débito de siempre: tiene su propia forma. */
export class UseLaFormaTarjeta extends ReglaDeNegocioInfringida {
  readonly codigo = 'use_la_forma_tarjeta';

  constructor() {
    super('Esta cuenta es una tarjeta de crédito: pague con la forma «Tarjeta de crédito».');
  }
}

/** La forma `tarjeta` solo admite una cuenta de tipo tarjeta de crédito. */
export class CuentaDelPagoNoEsTarjeta extends DatoInvalido {
  readonly codigo = 'cuenta_del_pago_no_es_tarjeta';

  constructor() {
    super('La cuenta elegida no es una tarjeta de crédito.', { campo: 'cuentaBancariaId' });
  }
}

/** La empresa no admite pagar una deuda en moneda extranjera con una tarjeta en quetzales (U-4 apagada). */
export class TarjetaEnQuetzalesNoPermitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'tarjeta_en_quetzales_no_permitida';

  constructor() {
    super('Esta empresa no paga deudas en moneda extranjera con una tarjeta en quetzales. Use otra forma de pago.');
  }
}

/** La fecha del pago con tarjeta es la del consumo: ya ocurrió, no puede ser futura. */
export class FechaDeConsumoFutura extends DatoInvalido {
  readonly codigo = 'fecha_de_consumo_futura';

  constructor() {
    super('La fecha del consumo con tarjeta no puede ser posterior a hoy.', { campo: 'fecha' });
  }
}
