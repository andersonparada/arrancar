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
    super('De lo que sobró de este cobro ya se devolvió dinero al cliente. Anule primero la devolución.');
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
