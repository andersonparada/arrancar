import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** La empresa apagó la liquidación en Arrancar (`planilla.finiquito.habilitado`). */
export class FiniquitoDeshabilitado extends ReglaDeNegocioInfringida {
  readonly codigo = 'finiquito_deshabilitado';

  constructor() {
    super('La empresa liquida fuera de Arrancar: la liquidación se hace aparte y se guarda la constancia firmada.');
  }
}

/** Por qué una persona no se puede liquidar todavía: lo que debe resolverse antes (sin cifras). */
export interface MotivoDeSalariosPendientes {
  trabajadorId: string;
  /** `novedades_sin_aprobar`, `recibos_sin_aprobar` o `ordinaria_sin_aprobar`. */
  motivos: string[];
}

/** Nadie de la planilla de finiquito se puede liquidar: sus salarios, séptimos o asuetos pendientes no están pagados (§23.4.2). */
export class FiniquitoConSalariosPendientes extends ReglaDeNegocioInfringida {
  readonly codigo = 'finiquito_con_salarios_pendientes';

  constructor(pendientes: MotivoDeSalariosPendientes[], mensaje?: string) {
    super(
      mensaje ||
        'Antes de liquidar apruebe la planilla ordinaria que contiene la fecha de fin y las novedades pendientes de cada persona. Un Bono 14 calculado y sin aprobar también lo detiene: apruébelo o descártelo.',
      { trabajadores: pendientes },
    );
  }
}

/** Una relación con novedades posteriores a su fecha de fin no se termina así: alguien siguió trabajando. */
export class NovedadesDespuesDelFin extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedades_despues_del_fin';

  constructor(trabajadores: string[]) {
    super(
      'Hay personas con novedades posteriores a la fecha de fin: anule esas novedades (si una salió de una cuadrilla, corrija el reparto de esa jornada) o elija otra fecha.',
      {
        trabajadores,
      },
    );
  }
}

/**
 * El contrato indefinido no termina por fin de plazo u obra, ni el de plazo por fecha antes de la fecha pactada (sería una
 * terminación sin justa causa, CT arts. 25 b y 84): se elige otra causa o se quita del lote.
 */
export class CausaNoCorrespondeAlContrato extends ReglaDeNegocioInfringida {
  readonly codigo = 'causa_no_corresponde_al_contrato';

  constructor(trabajadores: string[]) {
    super(
      'Esas personas no pueden terminar por fin de plazo u obra (contrato indefinido o fecha de fin anterior a la pactada): elija otra causa o quítelas del lote.',
      { trabajadores },
    );
  }
}

/** Terminar relaciones exige confirmar que nadie tiene inamovilidad (embarazo, lactancia, emplazamiento). */
export class ConfirmacionDeInamovilidadRequerida extends DatoInvalido {
  readonly codigo = 'confirmacion_de_inamovilidad_requerida';

  constructor() {
    super('Confirme que nadie está embarazada, en lactancia ni con inamovilidad antes de terminar las relaciones.');
  }
}

/** En una planilla de finiquito solo entran novedades de monto: los días, las horas y las ausencias van en la ordinaria. */
export class NovedadNoAdmitidaEnFiniquito extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedad_no_admitida_en_finiquito';

  constructor() {
    super(
      'Una planilla de finiquito solo admite novedades de monto: registre los días, las horas y las ausencias en la planilla ordinaria del período.',
    );
  }
}

/** El lote solo lleva causas que decide el patrono; las demás se piden por persona. */
export class CausaNoPermitidaEnElLote extends ReglaDeNegocioInfringida {
  readonly codigo = 'causa_no_permitida_en_el_lote';

  constructor() {
    super(
      'Un lote solo puede terminar por fin de plazo u obra o por despido con responsabilidad: la renuncia, el mutuo acuerdo y las demás causas se eligen por persona.',
    );
  }
}
