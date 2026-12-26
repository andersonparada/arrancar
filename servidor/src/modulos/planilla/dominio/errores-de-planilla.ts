import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la planilla no cumple sus reglas (fechas, tipo, motivo). */
export class PlanillaInvalida extends DatoInvalido {
  readonly codigo: string = 'planilla_invalida';
}

/** La ordinaria que se quiere anular tiene una complementaria sin aprobar: se aprueba o se descarta antes. */
export class OrdinariaConComplementariaPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'ordinaria_con_complementaria_pendiente';

  constructor() {
    super('Esa planilla tiene una complementaria sin aprobar: descártela o apruébela antes de anular la ordinaria.');
  }
}

/** Una complementaria completa una ordinaria aprobada o pagada: si la original se anuló, ya no hay a qué completar. */
export class OriginalDeLaComplementariaNoVigente extends ReglaDeNegocioInfringida {
  readonly codigo = 'original_de_la_complementaria_no_vigente';

  constructor() {
    super('La planilla original de esta complementaria ya no está aprobada ni pagada: descarte la complementaria.');
  }
}

/** Las fechas no son exactamente un período del grupo: una ordinaria no parte ni une períodos. */
export class PeriodoFueraDelGrupo extends DatoInvalido {
  readonly codigo = 'periodo_fuera_del_grupo';

  constructor(periodicidad: string) {
    super(`Las fechas no son un período completo del grupo (pago ${periodicidad}): use las que se sugieren.`);
  }
}

/** La ordinaria ya tiene una complementaria sin aprobar: dos a la vez pagarían dos veces el séptimo y la bonificación. */
export class ComplementariaPendiente extends ReglaDeNegocioInfringida {
  readonly codigo = 'complementaria_pendiente';

  constructor() {
    super('Esa planilla ya tiene una complementaria sin aprobar: apruébela o anúlela antes de crear otra.');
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

/** La acción pide una planilla calculada (revisar, ajustar, aprobar) y está en otro estado. */
export class PlanillaNoCalculada extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_no_calculada';

  constructor(estado: string) {
    super(`La planilla está ${estado}: esta acción solo se hace con una planilla calculada.`);
  }
}

/** Solo una planilla aprobada se anula (las demás se descartan o, con pagos, primero se anulan sus pagos). */
export class PlanillaNoAprobada extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_no_aprobada';

  constructor(estado: string) {
    super(`La planilla está ${estado}: solo se anula una planilla aprobada (un borrador o una calculada se descarta).`);
  }
}

/** Calcular no encontró a nadie: ningún trabajador con relación en el período, o ninguna novedad pendiente. */
export class PlanillaSinRecibos extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_sin_recibos';

  constructor() {
    super('No hay a quién calcularle la planilla: nadie tiene relación laboral o novedades pendientes en el período.');
  }
}

/** Quien intervino en la planilla no puede aprobarla (S1), salvo que la empresa lo permita. */
export class IntervinienteNoPuedeAprobar extends ReglaDeNegocioInfringida {
  readonly codigo = 'interviniente_no_puede_aprobar';

  constructor() {
    super(
      'Usted calculó esta planilla, o registró o cambió algo que cuenta en ella: debe aprobarla otra persona. Si usted es el dueño y la lleva solo, pida a soporte que lo permita; quedará anotado en la planilla.',
    );
  }
}

/** Aprobar con recibos bajo el salario mínimo exige un motivo escrito. */
export class MotivoBajoMinimoRequerido extends DatoInvalido {
  readonly codigo = 'motivo_bajo_minimo_requerido';

  constructor() {
    super(
      'Hay recibos bajo el salario mínimo, sin comparar o con días sin completar: escriba el motivo (de 10 a 300 caracteres) para aprobar.',
    );
  }
}

const personas = (cuantas: number) => (cuantas === 1 ? '1 persona' : `${cuantas} personas`);

/** El salario mínimo es de ley: sin saber cuál toca, no se aprueba. */
export class LocalidadSinDepartamentoAlAprobar extends ReglaDeNegocioInfringida {
  readonly codigo = 'localidad_sin_departamento';

  constructor(localidades: readonly { id: string; nombre: string; personas: number }[]) {
    const lugares = localidades
      .map((l) => `${l.nombre} no tiene departamento y no se sabe qué salario mínimo le toca a ${personas(l.personas)}`)
      .join('; ');
    super(`No se puede aprobar: ${lugares}. Complete el departamento de la localidad y vuelva a calcular.`, {
      localidades,
    });
  }
}

export class MotivoDiasSinAnotarRequerido extends DatoInvalido {
  readonly codigo = 'motivo_dias_sin_anotar_requerido';

  constructor() {
    super('Hay días sin anotar: escriba por qué aprueba así (de 10 a 300 caracteres).');
  }
}

export class MotivoSinIgssRequerido extends DatoInvalido {
  readonly codigo = 'motivo_sin_igss_al_aprobar_requerido';

  constructor() {
    super('Hay personas sin IGSS: escriba por qué aprueba así (de 10 a 300 caracteres).');
  }
}

/** Aprobar con personas que pasaron los días permitidos sin DPI exige un motivo escrito (P-15). */
export class MotivoSinDocumentoRequerido extends DatoInvalido {
  readonly codigo = 'motivo_sin_documento_requerido';

  constructor() {
    super(
      'Hay personas que pasaron los días permitidos sin DPI: escriba el motivo (de 10 a 300 caracteres) para aprobar.',
    );
  }
}

/** El usuario no ve todas las localidades y grupos de los recibos: no puede calcular, aprobar ni anular. */
export class PlanillaFueraDeAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_fuera_de_alcance';

  constructor() {
    super(
      'Esta planilla tiene personas, recibos o descuentos de localidades o grupos que usted no ve: pídale a quien los vea todos que lo haga.',
    );
  }
}

/** La fecha contable de la planilla cae en un período que Contabilidad ya cerró. */
export class PeriodoContableCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_contable_cerrado';

  constructor(fecha: string) {
    super(`El período contable de la fecha ${fecha} está cerrado: no se puede aprobar ni anular una planilla en él.`);
  }
}

/** Mover dinero con fecha de un mes cerrado: dice la fecha como se muestra y qué hacer. */
export class DineroEnPeriodoCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_contable_cerrado';

  constructor(fecha: string, { conDiaDeEntrega = false } = {}) {
    const escrita = fecha.split('-').reverse().join('/');
    const salida = conDiaDeEntrega
      ? 'Anótelo con la fecha de hoy (deje vacía la «Fecha de entrega», o use «Anotarlo hoy», que guarda además el ' +
        'día en que se entregó)'
      : 'Use la fecha de hoy';
    super(
      `No se puede registrar dinero con fecha ${escrita}: ese mes ya está cerrado en la contabilidad. ${salida}, ` +
        'o pida a su contador que reabra el mes.',
    );
  }
}

/** Una planilla con pagos vigentes no se anula: se anulan primero sus pagos. */
export class PlanillaConPagos extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_con_pagos';

  constructor() {
    super('La planilla ya tiene pagos: anule sus pagos antes de anularla.');
  }
}

/** La planilla y sus pagos son partidas encadenadas: no se anula antes que un pago anulado en otro mes (PL-CHQ-b). */
export class PlanillaAnuladaAntesQueSusPagos extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_anulada_antes_que_sus_pagos';

  constructor(ultima: string) {
    const [anio, mes, dia] = ultima.split('-');
    super(
      `Un pago de esta planilla se anuló en otro mes, el ${dia}/${mes}/${anio}: anule la planilla con esa fecha o una posterior.`,
      { campo: 'fecha', desde: ultima },
    );
  }
}

/** El ajuste de una línea no cumple: sin motivo, con un monto no válido o dejando el neto negativo. */
export class AjusteDeLineaInvalido extends DatoInvalido {
  readonly codigo = 'ajuste_de_linea_invalido';
}

/** El ajuste de un descuento programado del finiquito pasa de su saldo: retener de más no tiene título (CT arts. 99 y 100). */
export class AjusteSobreElSaldo extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_sobre_el_saldo';
}

/** Cobrar más que la cuota del plan descuenta de una vez lo que la ley reparte en planillas (CT art. 99). */
export class AjusteSobreElPlan extends ReglaDeNegocioInfringida {
  readonly codigo = 'ajuste_sobre_el_plan';
}

/** La línea que se quiere ajustar no es de un recibo de esta planilla. */
export class LineaNoEncontrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_no_encontrada';

  constructor() {
    super('La línea no existe en los recibos de esta planilla.');
  }
}

/** Un embargo fijado a mano pasa del tope de la ley: retenerlo es ilegal (CT arts. 96, 97, 99 y 100); se corrige la línea. */
export class EmbargoFijadoSobreElTope extends ReglaDeNegocioInfringida {
  readonly codigo = 'embargo_fijado_sobre_el_tope';

  constructor() {
    super(
      'Hay embargos fijados a mano que pasan del límite de la ley: corrija esas líneas antes de aprobar (los recibos traen el aviso).',
    );
  }
}

/** Una condición ya guardada paga un embargo sin orden judicial: se quita de la condición y se registra en Descuentos. */
export class EmbargoSinOrden extends ReglaDeNegocioInfringida {
  readonly codigo = 'embargo_sin_orden';

  constructor(datos: { trabajador: string; concepto: string }) {
    super(
      `${datos.trabajador} tiene el concepto ${datos.concepto} en su condición, pero un embargo se registra en Descuentos, con su orden judicial: quítelo de la condición y regístrelo ahí.`,
    );
  }
}

/** El monto de la línea lo decide un documento o un cálculo: no se cambia a mano. */
export class LineaNoAjustable extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_no_ajustable';
}

/** La cuota laboral solo se baja a mano: lo que la empresa asume es la diferencia, nunca se cobra de más (E4). */
export class CuotaLaboralSobreLaLegal extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuota_laboral_sobre_la_legal';
}

export class LaboresDeLaPlanillaFueraDeAlcance extends ReglaDeNegocioInfringida {
  readonly codigo = 'labores_de_la_planilla_fuera_de_alcance';

  constructor() {
    super('Esta planilla paga labores de fincas que usted no ve: la aprueba quien las vea todas.');
  }
}
