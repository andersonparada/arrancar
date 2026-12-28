import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del período de uso no cumple sus reglas. */
export class UsoInvalido extends DatoInvalido {
  readonly codigo: string = 'uso_invalido';
}

/** El uso «otro» necesita decir cuál es. */
export class UsoOtroSinDetalle extends DatoInvalido {
  readonly codigo = 'uso_otro_sin_detalle';

  constructor() {
    super('Escriba el detalle: con el uso «otro» hay que decir cuál es.');
  }
}

/** El período termina antes de empezar. */
export class UsoConFechasInvertidas extends DatoInvalido {
  readonly codigo = 'uso_con_fechas_invertidas';

  constructor() {
    super('La fecha final del uso no puede ser anterior a la inicial.');
  }
}

/** El período se traslapa con otro uso de la misma parcela (la base también lo impide con una exclusión). */
export class UsosTraslapados extends ReglaDeNegocioInfringida {
  readonly codigo = 'usos_traslapados';

  constructor(mensaje = 'Ese período se traslapa con otro uso de la parcela: cierre o corrija el otro primero.') {
    super(mensaje);
  }
}

/** El uso lo abrió un contrato otorgado: se cierra terminándolo y se quita anulándolo o eliminándolo. */
export class UsoDeUnContrato extends ReglaDeNegocioInfringida {
  readonly codigo = 'uso_de_un_contrato';

  constructor() {
    super('Este uso lo abrió un contrato otorgado: termine o anule el contrato en lugar de cambiar el uso.');
  }
}

/** El código escrito en una fila importada no es de ninguna parcela. */
export class ParcelaInexistente extends DatoInvalido {
  readonly codigo = 'parcela_inexistente';

  constructor(codigo: string) {
    super(`No existe la parcela con código "${codigo}".`);
  }
}
