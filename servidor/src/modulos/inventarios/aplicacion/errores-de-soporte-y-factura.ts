import { RecursoEnUso } from '../../core/compartido/aplicacion/errores.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class SoporteNoCorregible extends RecursoEnUso {
  override readonly codigo = 'soporte_no_corregible';

  constructor() {
    super('Solo se corrige o se retira el soporte de un faltante aprobado que lo tiene.');
  }
}

export class LineaSinMovimiento extends RecursoEnUso {
  override readonly codigo = 'linea_sin_movimiento';

  constructor() {
    super(
      'Esta línea es de un ajuste antiguo y no se sabe cuál es su salida. Pida a su contador que revise la cuenta del ' +
        'faltante, o ayuda a soporte.',
    );
  }
}

export class FacturaNoAplica extends RecursoEnUso {
  override readonly codigo = 'factura_no_aplica';

  constructor() {
    super('Solo se responde por la factura de los faltantes aprobados que quedaron marcados «Requiere factura».');
  }
}

export class SoporteSinCambios extends DatoInvalido {
  readonly codigo = 'soporte_sin_cambios';

  constructor() {
    super('No cambió nada: escriba otro número, otra fecha o elija otro archivo.');
  }
}

/** El archivo del acta no existe, es de otro usuario o de otro dueño, o ya respaldó una línea. */
export class SoporteNoValido extends DatoInvalido {
  readonly codigo = 'soporte_no_valido';

  constructor() {
    super('El archivo del soporte no sirve: súbalo de nuevo.');
  }
}

export class SinFacturaNoAdmitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_factura_no_admitida';

  constructor(lineas: readonly string[]) {
    super(
      'Solo se puede indicar que no se factura un faltante por vencimiento, caso fortuito o fuerza mayor, robo o hurto ' +
        'con su soporte completo; el de una empresa que no generaba débito fiscal en esa fecha; o el que tiene costo ' +
        'Q0.00, si responde quien puede ver los costos.',
      { lineas },
    );
  }
}

export class SinFacturaDeLoPropio extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_factura_de_lo_propio';

  constructor() {
    super(
      'Otra persona, o el dueño nombrado, debe indicar que no se factura: quien registró el ajuste no puede hacerlo.',
    );
  }
}

export class SoporteDeLoPropio extends ReglaDeNegocioInfringida {
  readonly codigo = 'soporte_de_lo_propio';

  constructor() {
    super('Otra persona, o el dueño nombrado, debe corregir el soporte: quien registró el ajuste no puede hacerlo.');
  }
}
