import { mensajeDeReversaAjena, nombreDelMes, type ReversaAjena } from './reversa-en-otro-mes.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';

/** Un mes anterior del mismo ejercicio sigue abierto: los meses se cierran en orden. */
export class MesAnteriorAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_anterior_abierto';

  constructor(abierto: string) {
    super(`Cierre primero el período ${abierto}: los meses se cierran en orden.`, { periodo: abierto });
  }
}

/** El mes todavía no termina: cerrarlo mandaría a su fecha de cierre los hechos que aún no ocurren. */
export class MesSinTerminar extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_sin_terminar';

  constructor(periodo: string, hasta: string) {
    super(`El período ${periodo} termina el ${hasta}: ciérrelo a partir del día siguiente.`, { periodo, hasta });
  }
}

/** Solo se reabre el último período cerrado, de uno en uno. */
export class SoloSeReabreElUltimo extends ReglaDeNegocioInfringida {
  readonly codigo = 'solo_se_reabre_el_ultimo';

  constructor(ultimo: string) {
    super(`Solo se reabre el último período cerrado (${ultimo}), de uno en uno.`, { periodo: ultimo });
  }
}

/** El período que se quiere cerrar ya no está abierto. */
export class PeriodoYaCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_ya_cerrado';

  constructor(periodo: string) {
    super(`El período ${periodo} ya está cerrado.`, { periodo });
  }
}

/** El período que se quiere reabrir o cerrar no tiene el estado que pide la operación. */
export class PeriodoNoEstaCerrado extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_no_esta_cerrado';

  constructor(periodo: string) {
    super(`El período ${periodo} no está cerrado.`, { periodo });
  }
}

/** El período termina antes de que empezara la contabilidad de la empresa. */
export class PeriodoAnteriorAlInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'periodo_anterior_al_inicio';

  constructor(periodo: string, inicio: string) {
    super(`El período ${periodo} es anterior al inicio de la contabilidad (${inicio}).`, { periodo, inicio });
  }
}

/** Algo cambió entre revisar y cerrar: la huella de lo que vio quien cierra ya no coincide. */
export class RevisionCambio extends ReglaDeNegocioInfringida {
  readonly codigo = 'revision_cambio';

  constructor(huella: string) {
    super('Lo que se revisó cambió antes de cerrar. Revise el período otra vez.', { huella });
  }
}

/** La revisión tiene hallazgos que piden motivo y no se escribió. */
export class MotivoDeCierreRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_cierre_requerido';

  constructor() {
    super('La revisión encontró diferencias: escriba el motivo con el que cierra el período.');
  }
}

/** Para reabrir un período hay que decir por qué. */
export class MotivoDeReaperturaRequerido extends DatoInvalido {
  readonly codigo = 'motivo_de_reapertura_requerido';

  constructor() {
    super('Escriba el motivo de la reapertura.');
  }
}

/** Una partida automática del mes tiene su reversa en otro mes: regenerar dejaría la reversa sin su original. */
export class ReversaEnOtroPeriodo extends ReglaDeNegocioInfringida {
  readonly codigo = 'reversa_en_otro_periodo';

  constructor(periodo: string, ajenas: readonly ReversaAjena[]) {
    super(mensajeDeReversaAjena(nombreDelMes(`${periodo}-01`), ajenas), { periodo });
  }
}

/** El período 13 no es un mes: lo cierra el cierre del ejercicio, con sus partidas. */
export class UseCerrarEjercicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'use_cerrar_ejercicio';

  constructor() {
    super(
      'El período de cierre del ejercicio no se cierra como un mes: se cerrará con el cierre del año, que todavía no ' +
        'está disponible.',
    );
  }
}
