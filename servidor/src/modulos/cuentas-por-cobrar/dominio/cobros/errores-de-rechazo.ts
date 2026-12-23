import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class CobroNoEsCheque extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_no_es_cheque';

  constructor() {
    super('Solo se puede registrar el rechazo de un cobro pagado con cheque.');
  }
}

export class CobroNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_no_vigente';

  constructor() {
    super('El cobro ya no está vigente: está anulado o su cheque ya fue rechazado.');
  }
}

export class CobroConDevoluciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'cobro_con_devoluciones';

  constructor() {
    super(
      'De este cobro ya se devolvió dinero al cliente. Anule la devolución solo si el dinero no salió. Si ya salió, este caso todavía no se puede registrar.',
    );
  }
}

export class FechaDeRechazoInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_rechazo_invalida';

  constructor(minima: string) {
    super(`La fecha del rechazo no puede ser futura ni anterior a la del cobro (${minima}).`, { campo: 'fecha' });
  }
}

export class DebitoDelRechazoSinIndicar extends DatoInvalido {
  readonly codigo = 'debito_del_rechazo_sin_indicar';

  constructor() {
    super('Elija la cuenta donde el banco debitó el cheque, o indique que el banco no lo debitó.', {
      campo: 'cuentaBancariaId',
    });
  }
}

export class DebitoDelRechazoYaDefinido extends DatoInvalido {
  readonly codigo = 'debito_del_rechazo_ya_definido';

  constructor() {
    super('El débito del rechazo sale de la cuenta donde entró el cheque: no elija otra.', {
      campo: 'cuentaBancariaId',
    });
  }
}

export class ChequeEnTurnoSinRespuesta extends DatoInvalido {
  readonly codigo = 'cheque_en_turno_sin_respuesta';

  constructor(responsable: string) {
    super(
      `El turno de ${responsable} sigue abierto: indique si este cheque ya salió de la caja con un depósito o un traslado registrado.`,
      { campo: 'yaSalioDeLaCaja' },
    );
  }
}

export class ChequeSigueEnLaCaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'cheque_sigue_en_la_caja';

  constructor() {
    super(
      'Si ya lo depositó, registre primero el depósito del turno. Si el banco no se lo recibió, cierre el turno contándolo y después registre el rechazo.',
    );
  }
}
