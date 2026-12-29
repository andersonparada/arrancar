/**
 * Lo trabajado a destajo en asueto, medio asueto o descanso (PL-MED): se paga lo producido con 50 % más, y nunca menos que
 * la hora mínima con 50 % más (CT arts. 88, 121 y 128). Con las horas solas no se sabe lo producido, y unas unidades de un
 * medio asueto no dicen cuántas fueron de la tarde: las dos cosas se preguntan antes de aprobar.
 */
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { ClaseDeNovedad, OrigenDeNovedad } from './datos-de-novedad.js';
import type { DescansoDelDia } from './dias-de-cuadrilla/descanso-o-asueto.js';

/** Diezmilésimas de la mañana de un medio asueto, que es día común. */
const MANANA = 5000;
const DIEZMILESIMAS = 10_000;
/** En centésimas de hora. */
const UNA_HORA = 100;

export interface RecargoEscrito {
  origen: OrigenDeNovedad;
  precio?: string | null;
  producido?: string | null;
}

/**
 * Unas horas con recargo escritas a mano, sin lo producido ni una tarifa: se pagan con la hora mínima. Solo importa a quien
 * ese día trabajó a destajo.
 */
export const faltaLoProducido = (
  { origen, precio, producido }: RecargoEscrito,
  { aDestajo }: { aDestajo: boolean },
): boolean => aDestajo && origen === 'manual' && !precio && !producido;

export interface UnidadEscrita {
  clase: ClaseDeNovedad;
  parteDelDia: string | null;
}

/** Las unidades de un medio asueto que todavía no dicen si son de la mañana. */
export function unidadesSinSeparar<T extends UnidadEscrita>(anotado: readonly T[], descanso: DescansoDelDia): T[] {
  if (descanso !== 'mas_de_medio_dia') return [];
  return anotado.filter(({ clase, parteDelDia }) => clase === 'unidades' && parteDelDia === null);
}

/**
 * La parte del día de cada una de `cuantas` novedades de unidades que se quedan en la mañana: entre todas suman medio día,
 * o nada si ese medio día ya lo dice otra. Nunca queda una en cero mientras la mañana no esté dicha.
 */
export function partesDeLaManana(cuantas: number, yaDicha: boolean): string[] {
  const base = yaDicha ? 0 : Math.floor(MANANA / cuantas);
  const resto = yaDicha ? 0 : MANANA - base * cuantas;
  return Array.from({ length: cuantas }, (_, i) => ((base + (i === 0 ? resto : 0)) / DIEZMILESIMAS).toFixed(4));
}

/** Lo anotado en una fecha, con lo que se necesita para saber cuánto ya está en las horas con recargo. */
export interface UnidadesDelDia {
  sinParte: readonly { unidad?: string | null }[];
  conRecargo: readonly { producido?: string | null; unidadProducida?: string | null }[];
}

/** Las unidades (centésimas) de la misma medida que ya dicen haber producido las horas con recargo del día. */
export function contadasEnElRecargo({ sinParte, conRecargo }: UnidadesDelDia): number {
  const unidad = sinParte[0]?.unidad ?? 'unidad';
  return conRecargo
    .filter((recargo) => recargo.unidadProducida === unidad)
    .reduce((suma, { producido }) => suma + aCentavos(producido ?? '0'), 0);
}

export interface RecargoDeLaTarde {
  /** Lo que ya pagan las unidades de la tarde, en centavos. */
  pagado: number;
  /** Horas trabajadas en la tarde, en centésimas. */
  horas: number;
  /** La hora mínima de la fecha, en centavos (puede llevar decimales); 0 si no se sabe. */
  horaMinima: number;
  /** El recargo de ley: «50» es 50 %. */
  porcentaje: string;
}

/**
 * Lo que falta pagar sobre las unidades de la tarde: lo producido, o la mínima de esas horas si es mayor, con su recargo,
 * menos lo que las unidades ya pagan (CT arts. 121 y 128).
 */
export function recargoQueToca({ pagado, horas, horaMinima, porcentaje }: RecargoDeLaTarde): number {
  const base = Math.max(pagado, (horaMinima * horas) / UNA_HORA);
  return Math.round(base * (1 + Number(porcentaje) / 100)) - pagado;
}

/** La hora de lo producido, con cuatro decimales: el valor (centavos) entre las horas (centésimas). */
export const precioDeLaHora = (valor: number, horas: number): string => (valor / horas).toFixed(4);

/** La tarifa pactada de otra labor, llevada a la hora con la jornada (centésimas) de la persona. */
export const tarifaPorHora = (tarifa: string, por: 'hora' | 'dia', jornada: number): string =>
  precioDeLaHora(aCentavos(tarifa), por === 'dia' ? jornada : UNA_HORA);

export interface PersonaPendiente {
  nombre: string;
  fecha: string;
}

const MAXIMO_DE_NOMBRES = 5;

function nombresDe(pendientes: readonly PersonaPendiente[]): string {
  const nombres = pendientes
    .slice(0, MAXIMO_DE_NOMBRES)
    .map(({ nombre, fecha }) => `${nombre} (${fecha.split('-').reverse().join('/')})`);
  const demas = pendientes.length - nombres.length;
  return `${nombres.join(', ')}${demas > 0 ? ` y ${demas} más` : ''}`;
}

export class HorasADestajoSinProducir extends ReglaDeNegocioInfringida {
  readonly codigo = 'horas_a_destajo_sin_producir';

  constructor(pendientes: readonly PersonaPendiente[]) {
    super(
      `No se puede aprobar: hay horas con recargo de quien trabajó a destajo sin decir lo que produjo (CT arts. 121 y 128): ${nombresDe(pendientes)}. Anote lo producido u otra labor por hora o por día en la planilla.`,
    );
  }
}

export class UnidadesDeMedioAsuetoSinSeparar extends ReglaDeNegocioInfringida {
  readonly codigo = 'unidades_de_medio_asueto_sin_separar';

  constructor(pendientes: readonly PersonaPendiente[]) {
    super(
      `No se puede aprobar: hay unidades en un medio asueto sin decir cuántas fueron de la tarde (0 si ninguna), que se paga además con 50 % más (CT arts. 121 y 128): ${nombresDe(pendientes)}. Respóndalo en la planilla.`,
    );
  }
}
