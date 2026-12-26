import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

export class LineaSinAprobar extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_sin_aprobar';

  constructor() {
    super('Solo se libera lo retenido en una planilla aprobada.');
  }
}

export class LiberacionExcedeLaLinea extends ReglaDeNegocioInfringida {
  readonly codigo = 'liberacion_excede_la_linea';

  constructor(maximo: number) {
    super(
      `Lo que se pide liberar pasa de lo que esta resolución suelta de esa línea: se puede pedir hasta Q${deCentavos(maximo)}.`,
    );
  }
}

export class ReasignacionNoCorresponde extends ReglaDeNegocioInfringida {
  readonly codigo = 'reasignacion_no_corresponde';

  constructor() {
    super('Este caso todavía no se puede pasar a otra orden. El dinero sigue retenido; pida instrucciones al juzgado.');
  }
}

export class ReasignacionExcedeLaLinea extends ReglaDeNegocioInfringida {
  readonly codigo = 'reasignacion_excede_la_linea';

  constructor(maximo: number) {
    super(`Lo que se pide pasar es más de lo que puede recibir esa orden: hasta Q${deCentavos(maximo)}.`);
  }
}

export class DatosCambiadosAlAutorizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'datos_cambiados_al_autorizar';

  constructor() {
    super('Los datos cambiaron mientras los revisaba. Véalos de nuevo antes de autorizar.');
  }
}
