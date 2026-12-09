import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** El cultivo ya lo usan otros registros: se inactiva en vez de eliminarse. */
export class CultivoEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'cultivo_en_uso';

  constructor() {
    super('El cultivo tiene plantaciones o ciclos. Inactívelo en vez de eliminarlo.');
  }
}

/** La clase y el tratamiento de siembra de un cultivo con ciclos o plantaciones ya no se cambian. */
export class ClaseDeCultivoEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'clase_de_cultivo_en_uso';

  constructor() {
    super('El cultivo tiene plantaciones o ciclos: no se puede cambiar su clase ni su tratamiento de siembra.');
  }
}

/** El rubro ya lo usan otros registros: se inactiva en vez de eliminarse. */
export class RubroEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'rubro_en_uso';

  constructor() {
    super('El rubro tiene tipos de labor, presupuesto o costos. Inactívelo en vez de eliminarlo.');
  }
}

/** El tipo de labor ya lo usan otros registros: se inactiva en vez de eliminarse. */
export class TipoDeLaborEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_de_labor_en_uso';

  constructor() {
    super('El tipo de labor tiene labores registradas. Inactívelo en vez de eliminarlo.');
  }
}

/** El destino ya lo usan otros registros: se inactiva en vez de eliminarse. */
export class DestinoEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'destino_en_uso';

  constructor() {
    super('El destino tiene productos de cultivo o ciclos. Inactívelo en vez de eliminarlo.');
  }
}

/** El jornalero ya lo usan otros registros: se inactiva en vez de eliminarse. */
export class JornaleroEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornalero_en_uso';

  constructor() {
    super('El jornalero tiene labores registradas. Inactívelo en vez de eliminarlo.');
  }
}

/** La variedad ya la usan otros registros: se inactiva en vez de eliminarse. */
export class VariedadEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'variedad_en_uso';

  constructor() {
    super('La variedad tiene plantaciones o ciclos. Inactívela en vez de eliminarla.');
  }
}
