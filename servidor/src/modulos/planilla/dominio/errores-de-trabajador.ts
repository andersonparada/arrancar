import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato del trabajador no cumple sus reglas. */
export class TrabajadorInvalido extends DatoInvalido {
  readonly codigo: string = 'trabajador_invalido';
}

/** Un menor de edad no se registra (P-13 = a: sin menores). */
export class EdadMinima extends DatoInvalido {
  readonly codigo = 'edad_minima';

  constructor() {
    super(
      'Solo se registran personas mayores de edad: la fecha de nacimiento da menos de 18 años a la fecha de inicio.',
    );
  }
}

/** Sin fecha de nacimiento ni declaración de mayoría de edad no hay alta (Constitución art. 102 l, CT arts. 148 y 150). */
export class MayoriaDeEdadRequerida extends DatoInvalido {
  readonly codigo = 'mayoria_de_edad_requerida';

  constructor() {
    super('Escriba la fecha de nacimiento o declare que la persona es mayor de edad.');
  }
}

/** Un trabajador sin afiliación al IGSS lleva el motivo (esté o no inscrita la empresa, C4). */
export class MotivoSinIgssRequerido extends DatoInvalido {
  readonly codigo = 'motivo_sin_igss_requerido';

  constructor() {
    super('Quien no está afiliado al IGSS lleva el motivo (de 10 a 300 letras).');
  }
}

/** Sin DPI no se registra cuenta bancaria: se le paga en efectivo o con cheque a su nombre (control antifraude). */
export class CuentaSinDpi extends DatoInvalido {
  readonly codigo = 'cuenta_sin_dpi';

  constructor() {
    super('A una persona sin DPI no se le registra cuenta bancaria: se le paga en efectivo o con cheque a su nombre.');
  }
}

/** La empresa no admite trabajadores sin afiliación (`planilla.trabajadores.permitir_sin_igss`). */
export class SinIgssNoPermitido extends ReglaDeNegocioInfringida {
  readonly codigo = 'sin_igss_no_permitido';

  constructor() {
    super('Esta empresa no admite trabajadores sin afiliación al IGSS.');
  }
}

/** Ya hay una ficha de esa persona en la empresa. No dice dónde ni de quién (canal menor aceptado, S11). */
export class TrabajadorYaExiste extends ReglaDeNegocioInfringida {
  readonly codigo = 'trabajador_ya_existe';

  constructor() {
    super('Esa persona ya está registrada como trabajadora de la empresa.');
  }
}

/** Ya hay una relación laboral que se traslapa con las fechas indicadas. */
export class RelacionConTraslape extends ReglaDeNegocioInfringida {
  readonly codigo = 'relacion_con_traslape';

  constructor() {
    super('Las fechas se traslapan con otra relación laboral de la misma persona.');
  }
}

/** Ya hay una condición que se traslapa con las fechas indicadas. */
export class CondicionConTraslape extends ReglaDeNegocioInfringida {
  readonly codigo = 'condicion_con_traslape';

  constructor() {
    super('Las fechas se traslapan con otra condición de la misma relación.');
  }
}

/** Una condición con recibos no se edita ni se elimina: se crea otra desde una fecha nueva (los recibos la guardan). */
export class CondicionConRecibos extends ReglaDeNegocioInfringida {
  readonly codigo = 'condicion_con_recibos';

  constructor() {
    super('La condición ya tiene recibos: cree otra desde una fecha nueva.');
  }
}

/**
 * La ficha tiene registros que se deben conservar (recibos, saldo inicial, protección u otro): se termina o inactiva su
 * relación, no se elimina. Un solo código y un solo mensaje para toda causa, para que eliminar no sirva de oráculo de ninguna.
 * `proteccionIds` (nunca fechas) es para dejar el rastro del intento; no sale en la respuesta.
 */
export class TrabajadorConRegistrosQueConservar extends ReglaDeNegocioInfringida {
  readonly codigo = 'trabajador_con_registros_que_conservar';

  constructor(readonly proteccionIds: string[] = []) {
    super('La ficha tiene registros que se deben conservar. Termine o inactive la relación en lugar de eliminarla');
  }
}

/**
 * Una llave foránea impidió borrar la ficha, su relación o sus condiciones. Es interna: el caso de uso la convierte en
 * `TrabajadorConRegistrosQueConservar`, así que no sale por la API ni dice qué hay detrás.
 */
export class BorradoImpedidoPorReferencias extends ReglaDeNegocioInfringida {
  readonly codigo = 'borrado_impedido_por_referencias';

  constructor() {
    super('Una llave foránea impide el borrado.');
  }
}

/** Una relación vigente o ya terminada no admite lo pedido (terminar una terminada, reingresar con otra vigente…). */
export class RelacionEnOtroEstado extends ReglaDeNegocioInfringida {
  readonly codigo = 'relacion_en_otro_estado';
}

/** El puesto está inactivo: no se ofrece para condiciones nuevas. */
export class PuestoInactivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'puesto_inactivo';

  constructor() {
    super('El puesto está inactivo: reactívelo o elija otro.');
  }
}

/** La bonificación incentivo, el séptimo y el asueto los pone el motor; la especie y el ISR tienen reglas propias. */
export class ConceptoDeSistema extends DatoInvalido {
  readonly codigo = 'concepto_de_sistema';
}

/** El concepto de especie con consentimiento: falta la fecha o el concepto no se admite. */
export class EspecieNoAdmitida extends DatoInvalido {
  readonly codigo = 'especie_no_admitida';
}

/** El ISR retenido exige que el tercero tenga NIT (no consumidor final): la constancia y la declaración lo necesitan. */
export class IsrSinNit extends DatoInvalido {
  readonly codigo = 'isr_sin_nit';

  constructor() {
    super('Para retener ISR la persona necesita NIT: regístrelo en Terceros.');
  }
}

/** Aplicar un puesto a más condiciones de las que admite una solicitud. */
export class DemasiadasCondiciones extends DatoInvalido {
  readonly codigo = 'demasiadas_condiciones';
}

/** La fecha de vigencia cae en un período con planilla aprobada: lo retroactivo va con una complementaria. */
export class AplicacionConPlanillaAprobada extends ReglaDeNegocioInfringida {
  readonly codigo = 'aplicacion_con_planilla_aprobada';
}

/** La persona del tercero no es individual. */
export class TerceroNoEsPersona extends DatoInvalido {
  readonly codigo = 'tercero_no_es_persona';

  constructor() {
    super('Un trabajador es una persona individual, no una empresa.');
  }
}

/** La modalidad por hecho (la cosecha, la obra) pide describir el hecho que da fin al contrato (CT art. 25). */
export class DescripcionDelHechoRequerida extends DatoInvalido {
  readonly codigo = 'descripcion_del_hecho_requerida';

  constructor() {
    super(
      'Describa el hecho que da fin al contrato (por ejemplo «fin de la cosecha de tabaco 2026»), de 10 a 300 letras.',
      { campo: 'descripcionDelHecho' },
    );
  }
}

/** Un embargo no se asigna en la condición: nace de una orden judicial y se registra en Descuentos (CT arts. 96 y 97). */
export class EmbargoEnLaCondicion extends ReglaDeNegocioInfringida {
  readonly codigo = 'embargo_en_la_condicion';

  constructor() {
    super('Los embargos se registran en Descuentos, con su orden judicial.');
  }
}

/** La fecha de ingreso no se puede mover así: lo que ya está registrado o pagado lo impide. */
export class CorreccionDeInicioNoPermitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'correccion_de_inicio_no_permitida';
}

/** Atrasar el ingreso quita tiempo de servicio: quien corrige lo confirma. */
export class ConfirmacionDeInicioRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'confirme_que_quita_tiempo';

  constructor() {
    super(
      'Esto le quita tiempo de servicio a la persona. Hágalo solo si la fecha estaba mal escrita y guarde un papel firmado por ella.',
    );
  }
}
