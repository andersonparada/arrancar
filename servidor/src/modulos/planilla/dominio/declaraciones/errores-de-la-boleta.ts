import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** La boleta del portal trae menos que las cuotas de las planillas: falta gente o salario en el portal. */
export class BoletaMenorQueLasCuotas extends ReglaDeNegocioInfringida {
  readonly codigo = 'boleta_menor_que_las_cuotas';

  constructor() {
    super(
      'La boleta es menor que las cuotas de las planillas del mes: revise que en el portal del IGSS estén todas las personas y sus salarios.',
    );
  }
}

/** El ajuste del portal no es el estimado y falta decir por qué. */
export class MotivoDelAjusteRequerido extends ReglaDeNegocioInfringida {
  readonly codigo = 'motivo_del_ajuste_requerido';

  constructor() {
    super('La cifra del portal no coincide con el estimado: escriba el motivo.');
  }
}

/** Los recargos no pueden ser negativos ni pasar del total de la boleta. */
export class RecargosInvalidos extends DatoInvalido {
  readonly codigo = 'recargos_invalidos';

  constructor() {
    super('Los recargos no pueden ser negativos ni mayores que el total de la boleta.');
  }
}

/** Al pagar se cobran recargos distintos de los de la boleta presentada y falta decir por qué. */
export class MotivoDeLosRecargosRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_los_recargos_requerido';

  constructor() {
    super('Los recargos no son los de la boleta presentada: escriba el motivo.', { campo: 'motivoDeLosRecargos' });
  }
}
