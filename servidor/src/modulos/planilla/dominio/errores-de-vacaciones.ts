import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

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
    super('«Con su sueldo» es solo para quien tiene sueldo fijo y ya tiene aprobada la planilla de todos esos días.');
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

/** La ordinaria o la complementaria ya pagó el séptimo, un asueto o el sueldo fijo del mixto de esos días. */
export class GoceEnDiasPagados extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_en_dias_pagados';

  constructor(numero: number) {
    super(
      `La planilla ${numero} ya pagó el séptimo, un asueto o el sueldo fijo de esos días y se pagarían dos veces: anúlela ` +
        'para registrar el goce antes de calcularla, o cambie las fechas.',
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

  constructor(detalle: string) {
    super(detalle);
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
