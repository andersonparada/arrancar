import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la pérdida no cumple sus reglas. */
export class PerdidaInvalida extends DatoInvalido {
  readonly codigo = 'perdida_invalida';
}

/** La causa «otra» pide explicar qué pasó. */
export class SoporteOtraSinDetalle extends DatoInvalido {
  readonly codigo = 'soporte_otra_sin_detalle';

  constructor() {
    super('Con la causa «otra» escriba el detalle de lo que pasó.');
  }
}

/** La fecha de la pérdida no cabe en el ciclo ni en la vida de la empresa. */
export class FechaDePerdidaInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_perdida_invalida';
}

/** Quien escribe el monto de la pérdida no puede ver el dinero de los ciclos. */
export class MontoSinPermiso extends DatoInvalido {
  readonly codigo = 'monto_sin_permiso';

  constructor() {
    super('Escribir el monto de la pérdida pide poder ver los costos: use el porcentaje.');
  }
}

/** La pérdida pasa de lo que el ciclo tiene en proceso. Los detalles solo salen para quien ve costos. */
export class PerdidaMayorQueElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'perdida_mayor_que_saldo';

  constructor(detalles?: { saldo: string }) {
    super('La pérdida pasa de lo que el ciclo tiene en proceso.', detalles);
  }
}

/** El ciclo está cerrado o anulado: no admite pérdidas nuevas ni anular las que tiene. */
export class PerdidaDeCicloCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_abierto';

  constructor() {
    super('El ciclo está cerrado o anulado: reábralo para cambiar sus pérdidas.');
  }
}

/** La pérdida ya estaba anulada. */
export class PerdidaYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'perdida_ya_anulada';

  constructor() {
    super('La pérdida ya está anulada.');
  }
}

/** Una pérdida anulada conserva el acta que tenía y no recibe otra. */
export class ActaDePerdidaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'perdida_anulada';

  constructor() {
    super('La pérdida está anulada: conserva el acta que tenía y no admite otra.');
  }
}
