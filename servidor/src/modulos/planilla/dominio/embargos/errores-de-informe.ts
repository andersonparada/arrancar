import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class InformeInvalido extends DatoInvalido {
  readonly codigo = 'informe_invalido';
}

export class InformeYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'informe_ya_anulado';

  constructor() {
    super('Este informe ya está anulado.');
  }
}
