import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** El mes debe ser el primer día de un mes del calendario. */
export class MesDeDeclaracionInvalido extends DatoInvalido {
  readonly codigo = 'mes_de_declaracion_invalido';

  constructor() {
    super('Indique el mes como el primer día de un mes real (aaaa-mm-01).');
  }
}

/** No se declara ni se paga un mes que todavía no empieza. */
export class MesDeDeclaracionFuturo extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_de_declaracion_futuro';

  constructor() {
    super('Ese mes todavía no empieza: no se puede declarar ni pagar.');
  }
}

/** El mes ya tiene una declaración que no está anulada. */
export class DeclaracionYaExiste extends ReglaDeNegocioInfringida {
  readonly codigo = 'declaracion_ya_existe';

  constructor() {
    super('Ese mes ya tiene una declaración: anúlela antes de prepararla otra vez.');
  }
}

/** Ninguna planilla aprobada del mes tiene recibos que coticen al IGSS. */
export class DeclaracionSinRecibos extends ReglaDeNegocioInfringida {
  readonly codigo = 'declaracion_sin_recibos';

  constructor() {
    super('Ese mes no tiene planillas aprobadas con trabajadores que coticen al IGSS.');
  }
}

/** La acción no corresponde al estado de la declaración. */
export class DeclaracionEnOtroEstado extends ReglaDeNegocioInfringida {
  readonly codigo = 'declaracion_en_otro_estado';

  constructor(detalle: string) {
    super(detalle);
  }
}

/** Las planillas del mes cambiaron después de preparar la declaración: hay que prepararla otra vez. */
export class DeclaracionDesactualizada extends ReglaDeNegocioInfringida {
  readonly codigo = 'declaracion_desactualizada';

  constructor() {
    super('Las planillas del mes cambiaron desde que se preparó: anule la declaración y prepárela otra vez.');
  }
}

/** Con la declaración presentada o pagada, las planillas de ese mes no se aprueban ni se anulan. */
export class MesDeIgssPresentado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_de_igss_presentado';

  constructor() {
    super('La declaración del IGSS de ese mes ya se presentó: lo que falte va en el mes siguiente.');
  }
}

/** El número de la planilla del IGSS se escribe a mano: de 3 a 30 caracteres. */
export class NumeroDePlanillaIgssInvalido extends DatoInvalido {
  readonly codigo = 'numero_de_planilla_igss_invalido';

  constructor() {
    super('Escriba el número de la planilla del IGSS (de 3 a 30 caracteres).');
  }
}

/** Ese mes ya tiene su ISR retenido pagado. */
export class IsrYaPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'isr_ya_pagado';

  constructor() {
    super('El ISR retenido de ese mes ya tiene un pago: anúlelo antes de pagarlo otra vez.');
  }
}

/** Ese mes no retuvo ISR: no hay nada que pagar. */
export class IsrSinRetencion extends ReglaDeNegocioInfringida {
  readonly codigo = 'isr_sin_retencion';

  constructor() {
    super('Ese mes no tiene ISR retenido en planillas aprobadas.');
  }
}

/** El pago del ISR ya se anuló. */
export class PagoDeIsrYaAnulado extends ReglaDeNegocioInfringida {
  readonly codigo = 'pago_de_isr_ya_anulado';

  constructor() {
    super('Ese pago del ISR retenido ya está anulado.');
  }
}

/** El mes todavía no termina o la fecha es anterior a su cierre: la ley del IGSS pide el mes calendario vencido. */
export class MesNoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_no_cerrado';

  constructor(
    detalle = 'Ese mes todavía no termina: se presenta y se paga a partir del primer día del mes siguiente.',
  ) {
    super(detalle);
  }
}
