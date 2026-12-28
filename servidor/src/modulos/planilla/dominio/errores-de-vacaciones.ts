import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { PagoDeVacaciones } from './datos-de-novedad.js';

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

/** Mientras no exista la planilla de vacaciones, la ordinaria pagaría o dejaría sin pagar esos días. */
export class GocePendienteDePlanilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'goce_pendiente_de_planilla';

  constructor(pago: PagoDeVacaciones) {
    const cual = pago === 'planilla' ? 'que se paga en planilla' : 'ya pagado';
    super(
      `El goce ${cual} se podrá registrar cuando esté la planilla de vacaciones. Hoy solo «con su sueldo», si la planilla de esos días ya se aprobó.`,
    );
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
