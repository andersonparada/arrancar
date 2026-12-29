import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class PreguntaYaContestada extends ReglaDeNegocioInfringida {
  readonly codigo = 'pregunta_ya_contestada';

  constructor() {
    super('Esta pregunta ya no está pendiente. Si hay que cambiar la respuesta, pídalo a soporte.');
  }
}
