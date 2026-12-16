import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un monto o una cantidad del saldo inicial no cumple sus reglas. */
export class SaldoInicialInvalido extends DatoInvalido {
  readonly codigo = 'saldo_inicial_invalido';
}

/** Los saldos iniciales cuelgan de la fecha de inicio de la empresa: sin ella no hay día de corte. */
export class SaldoInicialSinFechaDeInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_sin_fecha_de_inicio';

  constructor() {
    super('Fije la fecha de inicio de la empresa (carga inicial) antes de cargar saldos iniciales de planilla.');
  }
}

/** La carga inicial ya se cerró: los saldos iniciales no se tocan (hay que reabrirla). */
export class CargaInicialCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'carga_inicial_cerrada';

  constructor() {
    super('La carga inicial de la empresa ya está cerrada: reábrala para cambiar los saldos iniciales de planilla.');
  }
}

/** La persona no tenía ninguna relación laboral antes del corte: no hay nada anterior al sistema que cargar. */
export class SinRelacionAnteriorAlCorte extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_sin_relacion_anterior';

  constructor(corte: string) {
    super(`La persona no tiene una relación laboral iniciada al ${corte} o antes: no lleva saldo inicial.`);
  }
}

/** Esa relación laboral ya tiene su saldo inicial: se corrige, no se carga otro. */
export class SaldoInicialRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_repetido';

  constructor() {
    super('La relación laboral ya tiene su saldo inicial: corríjalo en lugar de cargar otro.');
  }
}

/** Cambiar la fecha de inicio dejaría una relación con saldo inicial iniciada después del corte. */
export class SaldosConRelacionPosterior extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_relacion_posterior';

  constructor(cantidad: number) {
    super(
      `${cantidad} saldos iniciales de planilla son de relaciones que empezaron desde esa fecha o ya habían terminado antes del corte: corríjalos o elimínelos, o use otra fecha.`,
    );
  }
}

/** Un pendiente del período anterior en cero sin confirmar que se pagó en su totalidad (§26.7). */
export class PendienteEnCeroSinConfirmar extends DatoInvalido {
  readonly codigo = 'saldo_inicial_pendiente_en_cero_sin_confirmar';

  constructor(prestaciones: readonly string[]) {
    super(
      `Confirme que el pendiente del período anterior de ${prestaciones.join(' y ')} es Q0.00 y se pagó en su totalidad: el finiquito no volverá a pagarlo.`,
    );
  }
}
