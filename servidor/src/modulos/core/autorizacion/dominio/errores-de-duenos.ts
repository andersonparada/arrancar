import { ReglaDeNegocioInfringida } from '../../compartido/dominio/errores.js';

export class UsuarioNoPuedeSerDueno extends ReglaDeNegocioInfringida {
  readonly codigo = 'usuario_no_puede_ser_dueno';

  constructor() {
    super('Solo puede nombrar dueño a quien trabaja en la empresa y no es del equipo de soporte.');
  }
}

export class YaEsDueno extends ReglaDeNegocioInfringida {
  readonly codigo = 'ya_es_dueno';

  constructor() {
    super('Esta persona ya está nombrada como dueño de la empresa.');
  }
}
