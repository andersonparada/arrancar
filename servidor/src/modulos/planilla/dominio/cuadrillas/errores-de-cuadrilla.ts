import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Un dato de la cuadrilla no cumple sus reglas (§39.10); `campo` dice cuál. */
export class CuadrillaInvalida extends DatoInvalido {
  readonly codigo = 'cuadrilla_invalida';

  constructor(mensaje: string, campo: string) {
    super(mensaje, { campo });
  }
}

export class CuadrillaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuadrilla_cerrada';

  constructor() {
    super('La cuadrilla está cerrada: reábrala para anotar jornadas.');
  }
}

export class FechaFueraDeLaCuadrilla extends DatoInvalido {
  readonly codigo = 'fecha_fuera_de_la_cuadrilla';

  constructor(mensaje = 'La fecha no está dentro de la vigencia de la cuadrilla.', campo = 'fecha') {
    super(mensaje, { campo });
  }
}
