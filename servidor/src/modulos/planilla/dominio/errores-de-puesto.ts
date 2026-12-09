import { DatoInvalido } from '../../core/compartido/dominio/errores.js';

/** Un dato del puesto no cumple sus reglas. */
export class PuestoInvalido extends DatoInvalido {
  readonly codigo: string = 'puesto_invalido';
}

/** El concepto no se puede proponer en un puesto: solo ingresos, y no los de especie, el ISR ni los de sistema. */
export class ConceptoNoAdmitidoEnPuesto extends DatoInvalido {
  readonly codigo = 'concepto_no_admitido_en_puesto';
}

/** Llegaron montos de quien no tiene `planilla.montos.ver`: nunca se ignoran en silencio. */
export class MontosSinPermiso extends DatoInvalido {
  readonly codigo = 'montos_sin_permiso';

  constructor(
    mensaje = 'Para escribir salarios, valores o cantidades necesita el permiso de ver montos de la planilla.',
  ) {
    super(mensaje);
  }
}

/** El departamento elegido está inactivo: no se asigna a puestos nuevos. */
export class DepartamentoInactivo extends DatoInvalido {
  readonly codigo = 'departamento_inactivo';

  constructor() {
    super('El departamento está inactivo: reactívelo o elija otro.');
  }
}
