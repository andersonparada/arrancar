import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la aplicación no cumple sus reglas. */
export class AplicacionInvalida extends DatoInvalido {
  readonly codigo = 'aplicacion_invalida';
}

/** La fecha de la aplicación no cabe en el ciclo ni en la vida de la empresa. */
export class FechaDeAplicacionInvalida extends DatoInvalido {
  readonly codigo = 'fecha_de_aplicacion_invalida';
}

/** Hace falta saber a qué rubro de costo cargar los insumos: el de la labor o uno escrito. */
export class RubroDeAplicacionRequerido extends DatoInvalido {
  readonly codigo = 'rubro_de_aplicacion_requerido';

  constructor() {
    super('Elija el rubro de costo de los insumos o la labor de la que salen.');
  }
}

/** El ciclo está cerrado o anulado: no admite aplicaciones nuevas ni anular las que tiene. */
export class AplicacionDeCicloCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_no_abierto';

  constructor() {
    super('El ciclo está cerrado o anulado: reábralo para cambiar sus aplicaciones.');
  }
}

/** La aplicación ya estaba anulada. */
export class AplicacionYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_ya_anulada';

  constructor() {
    super('La aplicación ya está anulada.');
  }
}

/**
 * Un recálculo de la aplicación llegó con su ciclo cerrado y pasó desde la variación a un ciclo que salió de él: anularla
 * descuadraría el auxiliar. Rechazo temporal (respuesta del 2026-12-22); CU-CT-c lo quita.
 */
export class AplicacionConRecalculoRepartido extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_con_recalculo_repartido';

  constructor() {
    super('Un recálculo de esta aplicación ya se repartió a otro ciclo. Todavía no se puede anular.');
  }
}
