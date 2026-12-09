import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la planilla no cumple sus reglas (fechas, tipo, motivo). */
export class PlanillaInvalida extends DatoInvalido {
  readonly codigo: string = 'planilla_invalida';
}

/** Las fechas no son exactamente un período del grupo: una ordinaria no parte ni une períodos. */
export class PeriodoFueraDelGrupo extends DatoInvalido {
  readonly codigo = 'periodo_fuera_del_grupo';

  constructor(periodicidad: string) {
    super(`Las fechas no son un período completo del grupo (pago ${periodicidad}): use las que se sugieren.`);
  }
}

/** Ya hay una ordinaria vigente del grupo cuyo período se cruza con el indicado. */
export class PlanillaYaExiste extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_ya_existe';

  constructor() {
    super('Ya hay una planilla ordinaria de ese grupo con un período que se cruza con el indicado.');
  }
}

/** Solo un borrador se edita y se descarta; lo demás se calcula, aprueba o anula (PL-5 y PL-6). */
export class PlanillaNoEditable extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_no_editable';

  constructor(estado: string) {
    super(`La planilla está ${estado}: solo un borrador admite esta acción.`);
  }
}

/** El grupo de pago está inactivo: no se le crean planillas. */
export class GrupoDePagoInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'grupo_de_pago_inactivo';

  constructor() {
    super('El grupo de pago está inactivo: reactívelo o elija otro.');
  }
}
