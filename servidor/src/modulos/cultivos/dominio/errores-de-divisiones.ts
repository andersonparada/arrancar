import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la división de un ciclo no cumple sus reglas. */
export class DivisionInvalida extends DatoInvalido {
  readonly codigo = 'division_invalida';
}

/** Solo se divide un ciclo anual que está en curso. */
export class CicloNoDivisible extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_divisible';

  constructor() {
    super('Solo se divide un ciclo anual que está en curso.');
  }
}

/** El ciclo ya tiene cosechas vigentes: lo que se corta ya no se reparte entre dos destinos. */
export class CicloConCosechas extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_con_cosechas';

  constructor() {
    super('El ciclo ya tiene cosechas: no se puede dividir. Anule las cosechas primero.');
  }
}

/** La fecha de la división no puede ser anterior al último movimiento de costos del ciclo. */
export class DivisionAnteriorAlCosto extends ReglaDeNegocioInfringida {
  readonly codigo = 'division_anterior_al_costo';

  constructor() {
    super('La fecha de la división no puede ser anterior al último costo registrado en el ciclo.');
  }
}

/** La división ya estaba anulada. */
export class DivisionYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'division_ya_anulada';

  constructor() {
    super('La división ya está anulada.');
  }
}

/** El ciclo nuevo ya tiene movimientos propios: la división no se puede deshacer. */
export class DivisionConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'division_con_movimientos';

  constructor() {
    super('El ciclo nuevo ya tiene labores, aplicaciones, costos u otros movimientos: la división no se puede anular.');
  }
}
