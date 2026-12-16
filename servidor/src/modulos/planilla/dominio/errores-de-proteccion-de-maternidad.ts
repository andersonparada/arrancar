import type { CausaDeFin } from './datos-de-relacion.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Una fecha o un dato del embarazo y la lactancia no cumple sus reglas (el mensaje nunca repite los datos). */
export class ProteccionDeMaternidadInvalida extends DatoInvalido {
  readonly codigo = 'proteccion_de_maternidad_invalida';
}

/** El fin de la lactancia queda antes de lo que manda la ley: se alarga, nunca se acorta (el cierre auditado sirve para terminar antes). */
export class FinDeLactanciaAnteriorALaLey extends DatoInvalido {
  readonly codigo = 'fin_de_lactancia_anterior_a_la_ley';

  constructor() {
    super(
      'El fin de la lactancia no puede ser anterior al que marca la ley (10 meses desde que la persona regresa a sus labores, después de 54 días de descanso). Para terminar la protección antes, ciérrela con su fecha.',
    );
  }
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

/** Un intento de terminar a una persona con protección registrada que la regla rechazó: queda en la auditoría (H3). */
export interface IntentoDeTerminacionRechazado {
  proteccionId: string;
  trabajadorId: string;
  causa: CausaDeFin;
  fechaDeFin: string;
}

/**
 * La terminación se rechaza porque la persona tiene una protección registrada, **sin decir cuál ni por qué**: quien termina
 * relaciones no necesariamente puede ver el dato (permiso propio) y un mensaje distinto sería un oráculo (H3 de la revisión de
 * `seguridad`). Solo quien tiene `planilla.embarazo-y-lactancia.ver` llega al detalle, por la sección de la ficha. Se lanza
 * al final, cuando todo lo demás de todas las personas ya pasó, y los `intentos` (que no viajan en la respuesta) dejan su
 * rastro en la auditoría después de deshacer la transacción.
 */
export class TerminacionConProteccionRegistrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'terminacion_con_proteccion_registrada';

  constructor(
    trabajadores: string[],
    readonly intentos: IntentoDeTerminacionRechazado[] = [],
  ) {
    super(
      'La persona tiene una protección registrada contra el despido (CT arts. 151, 209, 223 y 380). Pida a quien tenga el permiso que la revise y anote la autorización judicial.',
      { trabajadores },
    );
  }
}

/** La fecha de fin es anterior a la fecha en que quedó firme la autorización judicial anotada: la autorización no cubre ese despido. */
export class FechaDeFinAnteriorALaAutorizacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_de_fin_anterior_a_la_autorizacion';

  constructor(
    trabajadores: string[],
    readonly intentos: IntentoDeTerminacionRechazado[] = [],
  ) {
    super('La fecha de fin no puede ser anterior a la fecha en que quedó firme la autorización del juzgado.', {
      trabajadores,
    });
  }
}

/** La empresa exige la ratificación de toda renuncia y todo acuerdo ante la Inspección General de Trabajo (fecha y número de acta). */
export class RatificacionDeRenunciaRequerida extends DatoInvalido {
  readonly codigo = 'ratificacion_de_renuncia_requerida';

  constructor() {
    super(
      'Anote la fecha y el número de acta de la ratificación de la renuncia o del acuerdo ante la Inspección General de Trabajo.',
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
