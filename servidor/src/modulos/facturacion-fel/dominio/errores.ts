import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una resolución de la SAT con fechas que no tienen sentido. */
export class ResolucionNoValida extends DatoInvalido {
  readonly codigo = 'resolucion_no_valida';
}

export class ResolucionYaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'resolucion_ya_cerrada';

  constructor() {
    super('Esa resolución ya tiene fecha de fin.');
  }
}

/** La marca de práctica no se puede poner o quitar con lo que la empresa ya tiene. */
export class EmpresaDePracticaNoMarcable extends ReglaDeNegocioInfringida {
  readonly codigo = 'empresa_de_practica';
}
