import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Un dato de la partida o de una de sus líneas no cumple sus reglas. */
export class PartidaInvalida extends DatoInvalido {
  readonly codigo = 'partida_invalida';
}

/** El Debe y el Haber de la partida no suman lo mismo, o no tiene al menos dos líneas. */
export class PartidaDescuadrada extends DatoInvalido {
  readonly codigo = 'partida_descuadrada';
}

/** La cuenta de una línea pide un dato (tercero, localidad o departamento) que no se escribió. */
export class LineaSinAuxiliar extends DatoInvalido {
  readonly codigo = 'linea_sin_auxiliar';
}

/** Las partidas manuales no llevan fecha de mañana en adelante. */
export class FechaFutura extends DatoInvalido {
  readonly codigo = 'fecha_futura';

  constructor() {
    super('La fecha de la partida no puede ser posterior a hoy.');
  }
}

/** Antes del inicio de la contabilidad no se escribe a mano: eso lo resume la apertura. */
export class FechaAnteriorAlInicio extends DatoInvalido {
  readonly codigo = 'fecha_anterior_al_inicio';

  constructor(inicio: string) {
    super(`La fecha no puede ser anterior al inicio de la contabilidad (${inicio}).`);
  }
}

/** La reversa no puede quedar antes de la partida que corrige. */
export class FechaAnteriorALaOriginal extends DatoInvalido {
  readonly codigo = 'fecha_anterior_a_la_original';

  constructor(fechaOriginal: string) {
    super(`La reversa no puede tener fecha anterior a la de la partida original (${fechaOriginal}).`);
  }
}

/** El mes de la partida está cerrado: la operación no se hace. */
export class PeriodoContableCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_contable_cerrado';

  constructor(periodo: string) {
    super(`El período ${periodo} está cerrado. Reábralo o corrija en un período abierto.`, { periodo });
  }
}

/** El período se imprimió o se cerró el ejercicio: ya no se toca. */
export class PeriodoDefinitivo extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_definitivo';

  constructor(periodo: string) {
    super(`El período ${periodo} es definitivo: ya no admite cambios.`, { periodo });
  }
}

/** La cuenta es de control (la cuadra un auxiliar) y quien escribe no tiene permiso para moverla a mano. */
export class CuentaDeControlSinPermiso extends ReglaDeNegocioInfringida {
  readonly codigo = 'cuenta_de_control_sin_permiso';

  constructor(cuenta: string) {
    super(`La cuenta ${cuenta} es de control: moverla a mano pide el permiso de cuentas de control.`);
  }
}

/** Quien envió la partida a aprobar no la aprueba, salvo con el permiso de aprobar las propias. */
export class AprobarLaPropia extends ReglaDeNegocioInfringida {
  readonly codigo = 'aprobar_la_propia';

  constructor() {
    super('La partida la envió usted: la aprueba otra persona.');
  }
}

/** Una partida se reversa una sola vez. */
export class PartidaYaReversada extends ReglaDeNegocioInfringida {
  readonly codigo = 'partida_ya_reversada';

  constructor() {
    super('La partida ya tiene su reversa.');
  }
}

/** A mano, el período 13 solo recibe ajustes y correcciones. */
export class TipoNoPermitidoEnElPeriodo13 extends ReglaDeNegocioInfringida {
  readonly codigo = 'tipo_no_permitido_en_el_periodo_13';

  constructor() {
    super('El período 13 solo recibe partidas de ajuste y de corrección, con fecha 31 de diciembre.');
  }
}

/** La empresa pide aprobación: una partida no se contabiliza sin pasar por «por aprobar». */
export class AprobacionRequerida extends ReglaDeNegocioInfringida {
  readonly codigo = 'aprobacion_requerida';

  constructor() {
    super('La empresa pide aprobación: envíe la partida a aprobar.');
  }
}

/** Lo que se pidió no se puede hacer en el estado en que está la partida. */
export class EstadoDePartidaInvalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'estado_de_partida_invalido';

  constructor(accion: string, estado: string) {
    super(`No se puede ${accion} una partida en estado «${estado}».`, { estado });
  }
}

/** Una partida automática la cancela o la reversa el hecho que la originó, no una persona desde el Diario. */
export class PartidaAutomaticaNoSeCambiaAMano extends ReglaDeNegocioInfringida {
  readonly codigo = 'partida_automatica_no_se_cambia_a_mano';

  constructor() {
    super('Una partida automática la cancela o la reversa el hecho que la originó, no se anula ni se reversa a mano.');
  }
}

/** La apertura de un módulo sale de sus saldos: se cancela al reabrir la carga o al cambiar el inicio, no a mano. */
export class AperturaDeModuloNoSeCambiaAMano extends ReglaDeNegocioInfringida {
  readonly codigo = 'apertura_de_modulo_no_se_cambia_a_mano';

  constructor() {
    super(
      'La apertura de un módulo sale de sus saldos iniciales: se cancela al reabrir la carga inicial, no se anula ni se reversa a mano.',
    );
  }
}

/** Las de cierre y traslado las calcula el sistema: a mano solo se elimina un borrador de cierre que haya quedado. */
export class PartidaDeCierreNoSeCambiaAMano extends ReglaDeNegocioInfringida {
  readonly codigo = 'partida_de_cierre_no_se_cambia_a_mano';

  constructor() {
    super(
      'Las partidas de cierre y de traslado las escribe el cierre del ejercicio: no se editan, envían, aprueban, ' +
        'contabilizan, anulan ni reversan a mano. Si quedó un borrador, elimínelo.',
    );
  }
}
