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

/** El ciclo nuevo de una división no recibe movimientos de antes de ella: lo compartido se registra en el origen. */
export class MovimientoAnteriorALaDivision extends ReglaDeNegocioInfringida {
  readonly codigo = 'movimiento_anterior_a_la_division';

  constructor(fechaDeLaDivision: string) {
    super(
      `Este ciclo salió de una división del ${fechaDeLaDivision}: no acepta movimientos anteriores. Regístrelos en el ciclo de origen.`,
    );
  }
}

/** Un movimiento dejaría con saldo negativo un rubro de un ciclo que ya se dividió (el costo trasladado ya no está). */
export class RubroDelOrigenNegativo extends ReglaDeNegocioInfringida {
  readonly codigo = 'rubro_del_origen_negativo';

  constructor() {
    super(
      'El movimiento dejaría el rubro con saldo negativo en un ciclo que ya se dividió. Corríjalo con fecha posterior a la división.',
    );
  }
}

/** El ciclo es el origen o el nuevo de una división vigente: una división se deshace solo anulándola. */
export class CicloEnDivisionVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_en_division_vigente';

  constructor() {
    super('El ciclo forma parte de una división vigente: anule la división en vez del ciclo.');
  }
}

/** Un costo anterior a la división llegaría a un ciclo que salió de ella y ya está cerrado. */
export class CicloDeLaDivisionCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_de_la_division_cerrado';

  constructor(nombre: string) {
    super(
      `El ciclo ${nombre}, que salió de este, ya está cerrado. Reábralo o registre la corrección con fecha posterior a la división.`,
    );
  }
}

/** Otra división del mismo origen es más reciente: las divisiones se deshacen en orden inverso. */
export class DivisionConDivisionesPosteriores extends ReglaDeNegocioInfringida {
  readonly codigo = 'division_con_divisiones_posteriores';

  constructor() {
    super('El ciclo de origen tiene una división posterior. Anule primero la más reciente.');
  }
}

/** Parte de los ajustes de la división fue a variación de producción: devolverla duplicaría ese costo. */
export class DivisionConAjustesAVariacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'division_con_ajustes_a_variacion';

  constructor() {
    super(
      'Parte del costo tardío de esta división ya se llevó a variación de producción agrícola: la división no se puede anular.',
    );
  }
}
