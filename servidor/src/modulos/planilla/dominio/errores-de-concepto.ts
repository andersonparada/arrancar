import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del concepto no cumple sus reglas. */
export class ConceptoInvalido extends DatoInvalido {
  readonly codigo: string = 'concepto_invalido';
}

/** El tipo elegido no es el de la naturaleza del concepto (un salario es siempre un ingreso). */
export class NaturalezaNoAdmiteTipo extends DatoInvalido {
  readonly codigo = 'naturaleza_no_admite_tipo';
}

/** Esa naturaleza solo la usa el motor con sus conceptos de sistema (la bonificación de ley, el IGSS, el ISR…). */
export class NaturalezaDeSistema extends DatoInvalido {
  readonly codigo = 'naturaleza_de_sistema';
}

/** La bonificación de productividad pide el sistema de metas o el acuerdo que la respalda (C5). */
export class ReferenciaDeProductividadRequerida extends DatoInvalido {
  readonly codigo = 'referencia_de_productividad_requerida';

  constructor() {
    super(
      'Escriba el sistema de metas o el acuerdo que respalda la bonificación de productividad (10 a 300 caracteres). Sin sistema documentado, el monto sobre Q250 va como bonificación voluntaria.',
    );
  }
}

/** La fórmula acotada llega en el paso PL-2: mientras tanto el concepto no puede usar esa forma de cálculo. */
export class FormulaNoDisponible extends DatoInvalido {
  readonly codigo = 'formula_no_disponible';

  constructor() {
    super('La forma de cálculo «fórmula» todavía no está disponible.');
  }
}

/** Los conceptos se refieren entre sí en círculo: ninguno se podría calcular primero. */
export class FormulaConCiclo extends DatoInvalido {
  readonly codigo = 'formula_con_ciclo';

  constructor() {
    super('Los conceptos de la base se refieren entre sí en círculo: quite la referencia que lo cierra.');
  }
}

/** Un concepto de sistema no cambia su tipo, naturaleza, forma ni afectaciones, ni se elimina. */
export class ConceptoDeSistema extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_de_sistema';
}

/** Las afectaciones de un concepto de sistema las da la ley: no se ajustan. */
export class AfectacionDeSistema extends ReglaDeNegocioInfringida {
  readonly codigo = 'afectacion_de_sistema';

  constructor() {
    super('Las afectaciones de un concepto de sistema las da la ley y no se ajustan.');
  }
}

/** Otro concepto lo usa como base de su cálculo: no se elimina. */
export class ConceptoEnUso extends ReglaDeNegocioInfringida {
  readonly codigo = 'concepto_en_uso';

  constructor() {
    super('Otro concepto usa este como base de su cálculo: quítelo de allí antes de eliminarlo, o inactívelo.');
  }
}

/** La empresa llegó al tope de conceptos que el cálculo admite (revisión de ciclos y orden). */
export class DemasiadosConceptos extends ReglaDeNegocioInfringida {
  readonly codigo = 'demasiados_conceptos';

  constructor(tope: number) {
    super(`Una empresa admite hasta ${tope} conceptos: inactive o elimine los que no use.`);
  }
}
