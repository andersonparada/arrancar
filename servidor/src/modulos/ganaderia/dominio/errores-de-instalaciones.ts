import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la instalación no cumple sus reglas. */
export class InstalacionInvalida extends DatoInvalido {
  readonly codigo = 'instalacion_invalida';
}

export class InstalacionDeOtraFinca extends ReglaDeNegocioInfringida {
  readonly codigo = 'instalacion_de_otra_finca';
}

export class InstalacionInactiva extends ReglaDeNegocioInfringida {
  readonly codigo = 'instalacion_inactiva';
}

export class InstalacionConLotesAbiertos extends ReglaDeNegocioInfringida {
  readonly codigo = 'instalacion_con_lotes_abiertos';
}

export class InstalacionConHistoria extends ReglaDeNegocioInfringida {
  readonly codigo = 'instalacion_con_historia';
}
