import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class MontoDeCastigoInvalido extends DatoInvalido {
  readonly codigo = 'monto_de_castigo_invalido';

  constructor() {
    super('El monto debe ser mayor que cero.', { campo: 'monto' });
  }
}

export class CastigoExcedeElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'castigo_excede_el_saldo';

  constructor(etiqueta: string, saldoCentavos: number) {
    super(`Del documento ${etiqueta} solo se deben Q ${deCentavos(saldoCentavos)}: no se puede castigar más.`);
  }
}

export class RecuperacionExcedeElCastigo extends ReglaDeNegocioInfringida {
  readonly codigo = 'recuperacion_excede_el_castigo';

  constructor(disponibleCentavos: number) {
    super(`De este castigo solo quedan Q ${deCentavos(disponibleCentavos)} por recuperar.`);
  }
}

export class CastigoAntesDelInicio extends DatoInvalido {
  readonly codigo = 'fecha_anterior_al_inicio';

  constructor(motivo: string) {
    super(motivo, { campo: 'fecha' });
  }
}

export class CastigoNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'castigo_no_vigente';

  constructor() {
    super('El castigo está anulado.');
  }
}

export class CastigoConRecuperaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'castigo_con_recuperaciones';

  constructor() {
    super('Anule primero las recuperaciones de este castigo.');
  }
}

export class RecuperacionNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'recuperacion_no_vigente';

  constructor() {
    super('La recuperación ya está anulada.');
  }
}

export class RecuperacionYaCobrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'recuperacion_ya_cobrada';

  constructor(saldoCentavos: number) {
    super(
      `Lo recuperado ya se cobró o se rebajó (el documento solo debe Q ${deCentavos(saldoCentavos)}): anule primero ese cobro, nota o ajuste.`,
    );
  }
}
