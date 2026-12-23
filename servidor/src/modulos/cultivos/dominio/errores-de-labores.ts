import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la labor no cumple sus reglas. */
export class LaborInvalida extends DatoInvalido {
  readonly codigo = 'labor_invalida';
}

/** Los jornales se anotan en medios jornales: 0.5, 1, 1.5… */
export class JornalesNoSonMedios extends DatoInvalido {
  readonly codigo = 'jornales_no_son_medios';

  constructor(campo: string) {
    super(`"${campo}" se anota en medios jornales: 0.5, 1, 1.5…`);
  }
}

/** Hay jornales y no hay tarifa: ni escrita ni configurada por la empresa. */
export class TarifaNoConfigurada extends DatoInvalido {
  readonly codigo = 'tarifa_no_configurada';

  constructor() {
    super('Escriba la tarifa del jornal o configure la tarifa diaria de la empresa.');
  }
}

/** Con un factor de carga laboral mayor que 0 hace falta saber cuánto de la tarifa es bonificación incentivo. */
export class BonificacionNoConfigurada extends DatoInvalido {
  readonly codigo = 'bonificacion_no_configurada';

  constructor() {
    super('Configure la bonificación diaria de la empresa: sin ella no se calcula la carga laboral.');
  }
}

/** Quien registra no puede fijar la tarifa: necesita ver costos y cambiar la tarifa. Nunca se ignora en silencio. */
export class TarifaSinPermiso extends DatoInvalido {
  readonly codigo = 'tarifa_sin_permiso';

  constructor() {
    super('No tiene permiso para fijar la tarifa del jornal: se usa la de la empresa.');
  }
}

/** La fecha de la labor no cabe en el ciclo. */
export class FechaDeLaborInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_labor_invalida';
}

/** El ciclo está cerrado o anulado: no admite labores nuevas ni anular las que tiene. */
export class LaborDeCicloCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_abierto';

  constructor() {
    super('El ciclo está cerrado o anulado: reábralo para cambiar sus labores.');
  }
}

/** La labor ya estaba anulada. */
export class LaborYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'labor_ya_anulada';

  constructor() {
    super('La labor ya está anulada.');
  }
}

/** El ciclo tiene movimientos y no se puede anular ni eliminar. */
export class CicloConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_con_movimientos';

  constructor(accion: 'anular' | 'eliminar') {
    super(`El ciclo ya tiene labores o costos: no se puede ${accion}. Anule primero lo registrado.`);
  }
}

/** Solo un ciclo planificado, que no empezó, se elimina; los demás se anulan. */
export class CicloNoPlanificado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_planificado';

  constructor() {
    super('Solo se elimina un ciclo planificado y sin movimientos; los demás se anulan.');
  }
}

/** El ciclo es principal, asociado o dividido de otros ciclos. */
export class CicloConCiclosLigados extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_con_ciclos_ligados';

  constructor() {
    super('El ciclo tiene ciclos asociados o divididos de él: elimínelos o anúlelos primero.');
  }
}

/** Una parcela con labores no puede salir del ciclo. */
export class ParcelaConLabores extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_labores';

  constructor() {
    super('No se puede quitar del ciclo una parcela que ya tiene labores, aunque estén anuladas.');
  }
}

/** Una parcela con cosechas, aunque estén anuladas, no puede salir del ciclo (CU-10). */
export class ParcelaConCosechas extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_cosechas';

  /** Sin código, el usuario no ve la parcela. */
  constructor(codigoDeParcela: string | null) {
    const cual = codigoDeParcela === null ? 'Una parcela que usted no ve' : `La parcela ${codigoDeParcela}`;
    super(
      `${cual} tiene cosechas registradas (también cuentan las anuladas); anule o mueva las vigentes. Las anuladas guardan la historia y no se pueden desligar.`,
    );
  }
}

/**
 * El mismo rechazo cuando las cosechas están en bodegas que el usuario no ve: la revisión no las encuentra y lo dice la
 * llave de la cosecha a la parcela del ciclo.
 */
export class ParcelaConCosechasNoVistas extends ReglaDeNegocioInfringida {
  readonly codigo = 'parcela_con_cosechas';

  constructor() {
    super(
      'Una parcela que quita del ciclo tiene cosechas registradas que usted no ve (también cuentan las anuladas); pida a quien las vea que las revise.',
    );
  }
}

/** La plantación ya tiene historia: se retira, no se elimina. */
export class PlantacionConMovimientos extends ReglaDeNegocioInfringida {
  readonly codigo = 'plantacion_con_movimientos';

  constructor() {
    super('La plantación ya salió de formación o tiene costos registrados: no se puede eliminar.');
  }
}

/** Anotar una máquina en la labor necesita el módulo Activos fijos. */
export class RequiereActivosFijos extends ReglaDeNegocioInfringida {
  readonly codigo = 'requiere_activos_fijos';

  constructor() {
    super('La máquina y su depreciación necesitan el módulo Activos fijos, que no está activo en esta cuenta.');
  }
}
