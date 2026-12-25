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

export class DatosCambiadosAlAutorizar extends ReglaDeNegocioInfringida {
  readonly codigo = 'datos_cambiados_al_autorizar';

  constructor() {
    super('Los datos cambiaron mientras los revisaba. Véalos de nuevo antes de autorizar.');
  }
}
