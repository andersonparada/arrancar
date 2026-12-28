/**
 * El recargo anotado en una fecha que ya es común (QA-15): se quitó, movió, inactivó o acortó el asueto después de
 * anotarlo. Se pagaría con recargo y sin el día, así que la planilla no se aprueba hasta volverlo día común.
 */
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { DescansoDelDia } from './dias-de-cuadrilla/descanso-o-asueto.js';
import type { PersonaConDiaComun } from './dias-comunes-en-descanso.js';

/** Lo anotado de una persona en la fecha; las horas y la jornada, en centésimas de hora. */
export interface LoDelDia {
  horas: number;
  jornada: number;
  conDiaComun: boolean;
  conSueldo: boolean;
}

/**
 * ¿Sobra el recargo? En un día común, todo; en un medio asueto, el que pasa de media jornada sin tener anotada la mañana.
 * A quien cobra sueldo la mañana no se le anota: solo la jornada entera dice que el recargo la incluye; menos que eso
 * pudo ser todo de la tarde.
 */
export function sobraElRecargo(
  descanso: DescansoDelDia,
  { horas, jornada, conDiaComun, conSueldo }: LoDelDia,
): boolean {
  if (descanso === 'no') return true;
  if (descanso !== 'mas_de_medio_dia') return false;
  return conSueldo ? horas >= jornada : !conDiaComun && horas * 2 > jornada;
}

const MAXIMO_DE_NOMBRES = 5;

export class RecargosEnDiaComunSinResolver extends ReglaDeNegocioInfringida {
  readonly codigo = 'recargos_en_dia_comun';

  constructor(pendientes: readonly PersonaConDiaComun[]) {
    const nombres = pendientes
      .slice(0, MAXIMO_DE_NOMBRES)
      .map(({ nombre, fecha }) => `${nombre} (${fecha.split('-').reverse().join('/')})`);
    const demas = pendientes.length - nombres.length;
    super(
      `No se puede aprobar: hay trabajo con recargo en una fecha que ya no es de asueto ni de descanso: ${nombres.join(', ')}${demas > 0 ? ` y ${demas} más` : ''}. Vuélvalo día común en la planilla.`,
    );
  }
}
