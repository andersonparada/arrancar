import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class LaborInvalida extends DatoInvalido {
  readonly codigo = 'labor_invalida';
}

export class FormaDeLaborInvalida extends DatoInvalido {
  readonly codigo = 'forma_de_labor_invalida';
}

export class PrecioDeLaborInvalido extends DatoInvalido {
  readonly codigo = 'precio_de_labor_invalido';
}

export class FormaDeLaborEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'forma_de_labor_en_uso';

  constructor() {
    super('Esa forma de pago ya se usó en un día: inactívela y cree otra.');
  }
}

export class FormaDeLaborConPrecios extends ReglaDeNegocioInfringida {
  readonly codigo = 'forma_de_labor_con_precios';

  constructor() {
    super('Esa forma de pago ya tiene precios: anúlelos, o inactívela y cree otra.');
  }
}

export class FormaNoLlevaPrecio extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_no_aplica';

  constructor() {
    super('Esta forma paga el jornal de cada persona: no lleva precio.');
  }
}

export class FormaDeLaborInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'forma_de_labor_inactiva';

  constructor() {
    super('Esa forma de pago está inactiva: reactívela para ponerle precio.');
  }
}

export class MotivoDeRebajaObligatorio extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_motivo_de_la_rebaja';

  constructor() {
    super('Este precio es menor que el que regía: escriba el motivo de la rebaja (de 10 a 300 letras).');
  }
}

export class RebajaHaciaAtras extends ReglaDeNegocioInfringida {
  readonly codigo = 'rebaja_hacia_atras';

  constructor() {
    super('Un precio solo se baja desde hoy en adelante.');
  }
}

export class PrecioConTrabajoAnotado extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_con_trabajo_anotado';

  constructor(desde: string) {
    super(`Ya hay trabajo anotado con precio desde esa fecha: ponga el precio desde el ${desde}.`, { desde });
  }
}

export class PrecioPosteriorMenor extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_posterior_menor';

  constructor(desde: string) {
    super(`Hay un precio menor desde el ${desde}, puesto sin motivo de rebaja: anúlelo primero.`, { desde });
  }
}

export class PrecioRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_de_labor_repetido';

  constructor() {
    super('Ya hay un precio vigente desde esa fecha: anúlelo antes de poner otro.');
  }
}

export class PrecioDeLaborEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_de_labor_en_uso';

  constructor() {
    super('Ese precio ya se usó en un día: no se anula. Ponga otro desde una fecha nueva.');
  }
}

export class PrecioDeLaborYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'precio_de_labor_ya_anulado';

  constructor() {
    super('Ese precio ya está anulado.');
  }
}
