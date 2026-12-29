import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la novedad no cumple sus reglas o sus topes (`docs/modulos/diseno-planilla.md` §3.8, S14). */
export class NovedadInvalida extends DatoInvalido {
  readonly codigo: string = 'novedad_invalida';
}

/** El concepto de la novedad no sirve para su clase (forma de cálculo, tipo o inactivo). */
export class ConceptoNoSirveParaLaNovedad extends DatoInvalido {
  readonly codigo = 'concepto_no_sirve_para_la_novedad';
}

/** Los días laborados (`dias`) son de quien cobra por jornal, destajo o mixto: al asalariado ya se le pagan sus días. */
export class DiasNoSePagaAUnAsalariado extends DatoInvalido {
  readonly codigo = 'dias_no_aplican_al_sueldo';

  constructor() {
    super(
      'A una persona con sueldo no se le anotan días laborados: ya se le pagan por el período. Anótele solo faltas, horas extra o unidades.',
    );
  }
}

/** «Solo comisión» no lleva días ni unidades: quien además trabaja por jornal o tarea cobra mixto (PL-COM). */
export class SoloComisionSinDias extends DatoInvalido {
  readonly codigo = 'dias_no_aplican_a_solo_comision';

  constructor() {
    super(
      'A quien cobra solo comisión no se le anotan días ni unidades. Si además trabaja por jornal o por tarea, cambie su forma de pago a «Mixto».',
    );
  }
}

/** La persona no tiene relación laboral ni condición vigente en la fecha de la novedad. */
export class TrabajadorSinCondicionEnLaFecha extends ReglaDeNegocioInfringida {
  readonly codigo = 'trabajador_sin_condicion_en_la_fecha';

  constructor() {
    super('La persona no tiene relación laboral vigente en esa fecha: revise su ficha.');
  }
}

/** La novedad ya la tomó una planilla calculada, aprobada o pagada: no se anula desde aquí. */
export class NovedadYaTomada extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedad_tomada';

  constructor(
    mensaje = 'La novedad ya la usa una planilla: vuelva la planilla a borrador o corríjala en la complementaria.',
  ) {
    super(mensaje);
  }
}

/** La falta sin justificar que una planilla ya tomó no se anula: se justifica en la misma fecha y se paga aparte. */
export class FaltaYaTomada extends NovedadYaTomada {
  constructor() {
    super(
      'Una planilla ya tomó esta falta: no se anula. Si tenía permiso o suspensión, use «Justificar» (en Novedades, en el recibo o en la ficha de la persona): queda anotado en la misma fecha y lo que falte se paga en una planilla complementaria.',
    );
  }
}

/** Solo se justifica una falta anotada como sin justificar. */
export class NoEsUnaFaltaSinJustificar extends ReglaDeNegocioInfringida {
  readonly codigo = 'no_es_una_falta_sin_justificar';

  constructor() {
    super('Solo se justifica una falta sin justificar: elija la falta en Novedades o en la ficha de la persona.');
  }
}

/** Ese día ya tiene un permiso, una suspensión o vacaciones: otro lo pagaría o descontaría dos veces. */
export class FaltaYaJustificada extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_ya_justificada';

  constructor() {
    super('Ese día ya tiene anotado un permiso, una suspensión o vacaciones: no se anota otro. Revíselo en Novedades.');
  }
}

/** La falta está en una planilla calculada y quien justifica no puede devolverla a borrador. */
export class FaltaEnPlanillaCalculada extends ReglaDeNegocioInfringida {
  readonly codigo = 'falta_en_planilla_calculada';

  constructor(numero: number) {
    super(
      `La planilla ${numero} está calculada y usted no puede devolverla a borrador: pida a quien la calcula que justifique la falta.`,
    );
  }
}

/** Una planilla tomó o soltó la falta mientras se justificaba. */
export class PlanillaCambioAlJustificar extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_cambio_al_justificar';

  constructor() {
    super('La planilla de la falta cambió mientras la justificaba: inténtelo de nuevo.');
  }
}

/** Las vacaciones ya tienen planilla: no se corrigen en una complementaria, se deshace la planilla que las paga. */
export class VacacionesYaEnPlanilla extends NovedadYaTomada {
  constructor() {
    super(
      'Las vacaciones ya están en una planilla: devuélvala a borrador (o anúlela, si ya está aprobada) y después anúlelas.',
    );
  }
}

/** Salió del reparto de una cuadrilla: solo se cambia desde la jornada. */
export class NovedadDeUnaCuadrilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedad_de_una_cuadrilla';

  constructor() {
    super('Esta novedad salió del reparto de una cuadrilla: corríjalo desde la jornada.');
  }
}

/** Salió de El día de la cuadrilla: solo se corrige desde el día. */
export class NovedadDelDiaDeCuadrilla extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedad_del_dia_de_cuadrilla';

  constructor() {
    super('Esta novedad se anotó en El día de la cuadrilla: corríjala allí.');
  }
}

/** La puso Planilla al condonar o reintegrar: solo se deshace desde el descuento. */
export class NovedadDeUnDescuento extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedad_de_un_descuento';

  constructor() {
    super('Esta novedad la generó un descuento (una condonación o un reintegro): se cambia desde el descuento.');
  }
}

/** La novedad ya está anulada. */
export class NovedadYaAnulada extends ReglaDeNegocioInfringida {
  readonly codigo = 'novedad_ya_anulada';

  constructor() {
    super('La novedad ya está anulada.');
  }
}

/** La fecha de la novedad cae fuera del período de la planilla. */
export class NovedadFueraDelPeriodo extends DatoInvalido {
  readonly codigo = 'novedad_fuera_del_periodo';

  constructor(mensaje = 'La fecha de la novedad no está dentro del período de la planilla.') {
    super(mensaje);
  }
}

/** El pago de aguinaldo o Bono 14 lleva una fecha anterior a la planilla: corresponde a una planilla ya cerrada. */
export class PagoDeUnaPlanillaCerrada extends NovedadFueraDelPeriodo {
  constructor() {
    super(
      'Esa fecha corresponde a una planilla ya cerrada. Si el pago se olvidó, cárguelo en una complementaria de ese período; si ya se pagó fuera de Arrancar, regístrelo como saldo inicial (aguinaldo_pagado_del_periodo / bono14_pagado_del_periodo).',
    );
  }
}

/** Ya hay un pago igual (persona, concepto, período de la prestación, fecha y monto): lo más probable es un archivo cargado dos veces. */
export class PagoDePrestacionRepetido extends DatoInvalido {
  readonly codigo = 'pago_de_prestacion_repetido';

  constructor() {
    super(
      'Ya hay un pago igual (misma persona, concepto, período de la prestación, fecha y monto). Si de verdad son dos pagos iguales el mismo día, capture el segundo en la pantalla.',
      { campo: 'monto' },
    );
  }
}

/** La fila trae el número de la planilla que ya tomó el pago: es una fila exportada, no una nueva. */
export class PagoYaRegistradoEnPlanilla extends DatoInvalido {
  readonly codigo = 'pago_ya_registrado_en_planilla';

  constructor(numero: number) {
    super(`Esta fila ya está registrada en la planilla ${numero}: no se vuelve a cargar.`, { campo: 'planilla' });
  }
}

/** La novedad es de una persona de otro grupo de pago que el de la planilla. */
export class NovedadDeOtroGrupo extends DatoInvalido {
  readonly codigo = 'novedad_de_otro_grupo';

  constructor() {
    super('La persona no pertenece al grupo de pago de la planilla en esa fecha.');
  }
}

/** El Excel de novedades de prestaciones solo lleva conceptos de aguinaldo o de Bono 14. */
export class ConceptoNoEsDePrestacion extends DatoInvalido {
  readonly codigo = 'concepto_no_es_de_prestacion';

  constructor() {
    super('Este Excel solo lleva pagos de aguinaldo o de Bono 14: elija un concepto de esa naturaleza.');
  }
}

export class FechaNoEsDescansoNiAsueto extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_no_es_descanso_ni_asueto';

  constructor() {
    super('Esa fecha no es el día de descanso de su semana ni un asueto suyo. Anote las horas como horas extra.');
  }
}

export class TrabajoEnDescansoYaAnotado extends ReglaDeNegocioInfringida {
  readonly codigo = 'trabajo_en_descanso_ya_anotado';

  constructor(mensaje: string) {
    super(mensaje);
  }
}

export class TrabajoEnDescansoEnFechaFutura extends DatoInvalido {
  readonly codigo = 'trabajo_en_descanso_en_fecha_futura';

  constructor() {
    super('No se anota trabajo de días que todavía no llegan.', { campo: 'fecha' });
  }
}
