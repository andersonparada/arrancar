import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { MotivoSinRebaja } from './calculo/rebaja-por-goce.js';
import type { Periodo } from './periodos-de-planilla.js';

export class GoceInvalido extends DatoInvalido {
  readonly codigo = 'goce_invalido';
}

const CRUCES: Readonly<Record<string, string>> = {
  vacaciones: 'otro goce de vacaciones',
  ausencia: 'una ausencia anotada',
  trabajo: 'trabajo anotado',
};

export class GoceSeCruza extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_se_cruza';

  constructor({ fecha, tipo }: { fecha: string; tipo: string }) {
    super(`El goce se cruza con ${CRUCES[tipo] ?? 'algo ya anotado'} el ${fecha}: anúlelo o cambie las fechas.`);
  }
}

export class GoceTrasFiniquito extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_tras_finiquito';

  constructor() {
    super('El finiquito aprobado de esa relación ya pagó sus vacaciones: anule primero el finiquito.');
  }
}

export class GoceSinSueldoPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_sin_sueldo_pagado';

  constructor() {
    const mensaje =
      '«Con su sueldo» es solo para quien tiene sueldo fijo y ya tiene aprobada la planilla de todos esos días.';
    super(mensaje, { campo: 'pago' });
  }
}

/** El complemento se mide restando el sueldo de esos días: sin él saldría de más y la ordinaria lo pagaría otra vez. */
export class ComplementoSinSueldoPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'complemento_sin_sueldo_pagado';

  constructor({ persona, desde, hasta }: { persona: string; desde: string; hasta: string }) {
    super(
      `${persona} gozó vacaciones «con su sueldo» del ${desde} al ${hasta} y no todos esos días tienen su planilla ` +
        'aprobada: apruebe primero la ordinaria de esos días y vuelva a calcular.',
    );
  }
}

/** El sueldo de esos días o el promedio cambiaron después de calcular: el recibo trae un complemento que ya no es. */
export class ComplementoPorRecalcular extends ReglaDeNegocioInfringida {
  readonly codigo = 'complemento_por_recalcular';

  constructor(persona: string) {
    super(
      `El complemento de las vacaciones de ${persona} cambió desde que se calculó la planilla: vuelva a calcularla ` +
        'antes de aprobar.',
    );
  }
}

/** La ordinaria ya calculada pagó o midió esos días sin saber del goce. */
export class GoceEnOrdinariaCalculada extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_en_ordinaria_calculada';

  constructor(numero: number) {
    super(`La planilla ordinaria ${numero} ya está calculada con esos días: devuélvala a borrador y luego siga.`);
  }
}

export class GoceEnSueldoPagado extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_en_sueldo_pagado';

  constructor(numero: number) {
    super(
      `El sueldo de esos días ya está en la planilla ${numero}: registre el goce «con su sueldo» o se pagaría dos veces.`,
    );
  }
}

const POR_UN_MONTO_FIJO = 'cambie en la condición ese concepto por uno de monto fijo del período, desde antes del goce';

const SIN_REBAJA: Record<MotivoSinRebaja, (periodo: Periodo) => string> = {
  cantidad_fija: () =>
    'con una cantidad fija de días, horas o unidades, que no baja con las vacaciones: quite la cantidad de la condición ' +
    'desde antes del goce y anote lo trabajado',
  porcentaje_o_formula: () =>
    `con un porcentaje o una fórmula, que no se sabe cuánto baja con las vacaciones: ${POR_UN_MONTO_FIJO}`,
  mes_partido: ({ desde, hasta }) =>
    `por mes, y la planilla del ${desde} al ${hasta} empieza en un mes y termina en otro, donde no se puede rebajar con ` +
    `exactitud: mueva el goce para que no toque esas fechas, o ${POR_UN_MONTO_FIJO}`,
};

/**
 * El salario o la bonificación voluntaria de la condición no se puede rebajar con exactitud por un goce que se paga
 * aparte: se pagaría dos veces.
 */
export class GoceSinRebaja extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_no_se_rebaja';

  constructor(datos: { concepto: string; motivo: MotivoSinRebaja; periodo: Periodo; persona?: string }) {
    const { concepto, motivo, periodo, persona } = datos;
    super(
      `${persona ? `${persona}: l` : 'L'}a condición paga «${concepto}» ${SIN_REBAJA[motivo](periodo)}. ` +
        'Con sueldo fijo también puede registrarlo «con su sueldo» cuando la planilla esté aprobada.',
    );
  }
}

/** La ordinaria o la complementaria ya pagó algo de esos días que no baja con el goce. */
export class GoceEnDiasPagados extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_en_dias_pagados';

  constructor(numero: number) {
    super(
      `La planilla ${numero} ya pagó de esos días el séptimo, un asueto, el sueldo fijo, la bonificación voluntaria o el ` +
        'complemento de las comisiones, y se pagarían dos veces: cambie las fechas, o anule esa planilla (si está pagada, primero su pago), registre el ' +
        'goce y vuelva a calcularla. Con sueldo fijo y todos los días ya pagados, regístrelo «con su sueldo».',
    );
  }
}

/** La ordinaria aprobada no pagó los días del goce porque se pagaban aparte: sin él quedarían sin pagar. */
export class GoceSaltadoEnPlanilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_saltado_en_planilla';

  constructor(numero: number) {
    super(`La planilla ${numero} no pagó esos días por este goce y quedarían sin pagar: anúlela primero.`);
  }
}

export class NovedadesCambiaron extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedades_cambiaron';

  constructor() {
    super('Las novedades cambiaron mientras se calculaba la planilla: vuelva a calcular.');
  }
}

export class GocePartido extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_partido';

  constructor(detalle: string, campo?: 'observaciones') {
    super(detalle, campo && { campo });
  }
}

export class MontoDeVacaciones extends ReglaDeNegocioInfringida {
  readonly codigo = 'vacaciones_sin_goce';

  constructor() {
    super(
      'Las vacaciones no se pagan como un monto: regístrelas como goce, con sus días. Solo se compensan en el finiquito (CT art. 133).',
    );
  }
}

/** Solo comisión y sin historia: no hay de qué sacar el promedio y el salario mínimo no lo sustituye. */
export class GoceSinPromedioDeComision extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_sin_promedio_de_comision';

  constructor() {
    super(
      'No hay comisiones anteriores para promediar. Antes de pagar, escriba su promedio por día en sus saldos iniciales ' +
        'o apruebe las planillas de los meses que ya trabajó.',
    );
  }
}
