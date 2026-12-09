import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un pago cubre cargos de una sola moneda (PU-12). */
export class MonedasMezcladasEnElPago extends ReglaDeNegocioInfringida {
  readonly codigo = 'monedas_mezcladas_en_el_pago';

  constructor(monedas: readonly string[]) {
    super(`Un pago cubre cargos de una sola moneda; los cargos elegidos son en ${monedas.join(' y ')}.`, { monedas });
  }
}

/** Solo se cruza entre quetzales y una moneda extranjera: de dólares a euros no hay tipo de referencia (PU-13). */
export class PagoEntreMonedasExtranjeras extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_entre_monedas_extranjeras';

  constructor(monedaDeLosCargos: string, monedaDeLaCuenta: string) {
    super(
      `Los cargos son en ${monedaDeLosCargos} y la cuenta en ${monedaDeLaCuenta}: solo se paga en la misma moneda o cruzando con quetzales.`,
      { monedaDeLosCargos, monedaDeLaCuenta },
    );
  }
}

/** El efectivo y el cheque de apertura solo existen en quetzales (PU-13). */
export class FormaDePagoSoloEnQuetzales extends ReglaDeNegocioInfringida {
  readonly codigo = 'forma_de_pago_solo_en_quetzales';

  constructor(nombreDeLaForma: string, moneda: string) {
    super(`${nombreDeLaForma} solo paga cargos en quetzales y los elegidos son en ${moneda}.`, { moneda });
  }
}

/** La nota de Bancos y los cargos de la nota ligada son de la misma moneda (PU-13). */
export class MonedaDeLaNotaDistinta extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_de_la_nota_distinta';

  constructor(monedaDeLaNota: string, monedaDeLosCargos: string) {
    super(
      `La nota está en ${monedaDeLaNota} y los cargos en ${monedaDeLosCargos}: una nota ligada solo paga cargos de su misma moneda.`,
      { monedaDeLaNota, monedaDeLosCargos },
    );
  }
}

/** Reaplicar un pago solo cambia a qué cargos cubre dentro de la misma moneda de los cargos (PU-12). */
export class MonedaDistintaEnLaReaplicacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'moneda_distinta_en_la_reaplicacion';

  constructor(monedaDelPago: string, monedaDelCargo: string) {
    super(
      `El pago cubre cargos en ${monedaDelPago} y el nuevo cargo es en ${monedaDelCargo}: solo se reaplica a cargos de la misma moneda.`,
      { monedaDelPago, monedaDelCargo },
    );
  }
}

/** El tipo de cambio de un pago solo se escribe cuando se cruza entre quetzales y una moneda extranjera (PU-6). */
export class TipoDeCambioDelPagoNoEditable extends DatoInvalido {
  readonly codigo = 'tipo_de_cambio_del_pago_no_editable';

  constructor() {
    super('El tipo de cambio solo se escribe cuando la cuenta y los cargos son de monedas distintas.', {
      campo: 'tipoDeCambio',
    });
  }
}

/** Un monto tan pequeño que al convertirlo a la moneda de la cuenta (o a quetzales) se queda en cero: no se puede pagar así. */
export class MontoSinEquivalenteEnElPago extends DatoInvalido {
  readonly codigo = 'monto_sin_equivalente_en_el_pago';

  constructor(indice: number) {
    super(
      'El monto es demasiado pequeño para convertirlo a la moneda del pago: aumente el monto o pague ese residuo como diferencia.',
      {
        campo: `aplicaciones.${indice}.monto`,
      },
    );
  }
}
