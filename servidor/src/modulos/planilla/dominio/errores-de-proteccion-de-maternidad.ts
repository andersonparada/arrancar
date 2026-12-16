import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una fecha o un dato del embarazo y la lactancia no cumple sus reglas (el mensaje nunca repite los datos). */
export class ProteccionDeMaternidadInvalida extends DatoInvalido {
  readonly codigo = 'proteccion_de_maternidad_invalida';
}

/** El motivo de una corrección o anulación falta o no tiene el largo pedido. */
export class MotivoDeProteccionRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_proteccion_requerido';

  constructor() {
    super('Escriba el motivo (de 10 a 300 letras). No escriba diagnósticos ni datos médicos.');
  }
}

/** La relación ya tiene una protección vigente: se corrige o se cierra, no se registra otra encima. */
export class ProteccionVigenteYaRegistrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'proteccion_vigente_ya_registrada';

  constructor() {
    super('La relación laboral ya tiene una protección vigente: corríjala o ciérrela antes de registrar otra.');
  }
}

/** Un registro anulado o ya cerrado no admite más cambios. */
export class ProteccionSinCambios extends ReglaDeNegocioInfringida {
  readonly codigo = 'proteccion_sin_cambios';

  constructor(motivo: 'anulada' | 'cerrada') {
    super(
      motivo === 'anulada'
        ? 'El registro está anulado: ya no admite cambios.'
        : 'La protección ya está cerrada: corrija sus fechas o registre una nueva.',
    );
  }
}

/** La persona no tiene relación laboral vigente: no hay a quién proteger ahora. */
export class ProteccionSinRelacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'proteccion_sin_relacion';

  constructor() {
    super('La persona no tiene una relación laboral vigente.');
  }
}

/**
 * La terminación se rechaza porque la persona tiene una protección registrada, **sin decir cuál ni por qué**: quien termina
 * relaciones no necesariamente puede ver el dato (permiso propio) y un mensaje distinto sería un oráculo (H3 de la revisión de
 * `seguridad`). Solo quien tiene `planilla.embarazo-y-lactancia.ver` llega al detalle, por la sección de la ficha.
 */
export class TerminacionConProteccionRegistrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'terminacion_con_proteccion_registrada';

  constructor(trabajadores: string[]) {
    super(
      'La persona tiene una protección registrada contra el despido (CT arts. 151, 209, 223 y 380). Pida a quien tenga el permiso que la revise y anote la autorización judicial.',
      { trabajadores },
    );
  }
}

/** Toda renuncia y todo mutuo acuerdo piden confirmar que constan por escrito y son voluntarios (a todas las personas). */
export class ConstanciaDeRenunciaRequerida extends DatoInvalido {
  readonly codigo = 'constancia_de_renuncia_requerida';

  constructor() {
    super('Confirme que la renuncia o el acuerdo constan por escrito y son voluntarios.');
  }
}

/** La ficha tiene un registro que se conserva: se termina su relación, no se elimina (el mensaje no dice cuál registro). */
export class TrabajadorConRegistroProtegido extends ReglaDeNegocioInfringida {
  readonly codigo = 'trabajador_con_registro_protegido';

  constructor() {
    super('La ficha tiene registros que la ley obliga a conservar: termine su relación en lugar de eliminarla.');
  }
}
