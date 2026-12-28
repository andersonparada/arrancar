import { sumarDias, type Periodo } from '../../periodos-de-planilla.js';
import { esDiaDeDescanso, inicioDeLaSemana } from '../calendario-de-calculo.js';
import { RachaDelIgss } from '../racha-del-igss.js';
import type { AnotacionDeFiniquito } from './tipos.js';

const DIAS_DE_LA_SEMANA = 7;

const fechasDe = (desde: string, dias: number): string[] => Array.from({ length: dias }, (_, i) => sumarDias(desde, i));

/** Los días calendario que abarca una suspensión: desde su fecha, tantos como su cantidad (al menos uno). */
const diasQueAbarca = ({ fecha, cantidad }: AnotacionDeFiniquito): string[] =>
  fechasDe(fecha, Math.max(1, Math.ceil(Number(cantidad ?? 1))));

/**
 * Los días de descanso de las semanas con suspensión en las que no se pagó ningún día: van unidos a ella, así que seis días
 * anotados por semana valen lo mismo que siete suspendidos.
 */
function descansosNoPagados(
  suspension: AnotacionDeFiniquito,
  datos: { pagados: ReadonlySet<string>; divisor: number },
): string[] {
  return diasQueAbarca(suspension).flatMap((dia) => {
    const semana = fechasDe(inicioDeLaSemana(dia, suspension.fechaAncla), DIAS_DE_LA_SEMANA);
    if (semana.some((fecha) => datos.pagados.has(fecha))) return [];
    return semana.filter((fecha) => esDiaDeDescanso(fecha, suspension.fechaAncla, datos.divisor));
  });
}

export interface ReglaDeSuspension {
  divisorDelSeptimo: number;
  /** ¿Cobraba sueldo fijo en esa fecha? Sin decirlo, no. */
  conSueldo?: ((fecha: string) => boolean) | undefined;
  /** Los asuetos de la persona: entre dos días de una incapacidad no la cortan. */
  asuetos?: ReadonlySet<string> | undefined;
}

/** Los días que alguna incapacidad del IGSS cubre: con ellos se sabe cuál es el primero de cada una. */
const cubiertosPorElIgss = (suspensiones: readonly AnotacionDeFiniquito[]): ReadonlySet<string> =>
  new Set(suspensiones.filter(({ igss }) => igss).flatMap(diasQueAbarca));

interface DatosDeLosDias extends ReglaDeSuspension {
  pagados: ReadonlySet<string>;
  delIgss: ReadonlySet<string>;
}

/** La racha del IGSS vista desde la semana de una suspensión: el descanso y el asueto sin pago no la cortan. */
function rachaDe({ fechaAncla }: AnotacionDeFiniquito, datos: DatosDeLosDias): RachaDelIgss {
  const esDescanso = (dia: string) => esDiaDeDescanso(dia, fechaAncla, datos.divisorDelSeptimo);
  return new RachaDelIgss({
    anotado: (dia) => datos.delIgss.has(dia),
    puente: (dia) => !datos.pagados.has(dia) && (esDescanso(dia) || (datos.asuetos?.has(dia) ?? false)),
  });
}

/**
 * Los días de una suspensión que no se pagaron. A sueldo fijo, los que la planilla rebajó: los anotados, menos el primero
 * de cada incapacidad del IGSS, que lo paga el patrono (Acuerdo 410); el descanso se paga con el sueldo. A los demás, los
 * anotados, el asueto que quedó dentro de la incapacidad y el descanso no pagado de esas semanas.
 */
function diasSinPago(suspension: AnotacionDeFiniquito, datos: DatosDeLosDias): string[] {
  const dias = diasQueAbarca(suspension);
  const racha = rachaDe(suspension, datos);
  if (datos.conSueldo?.(suspension.fecha)) {
    return suspension.igss && racha.empieza(suspension.fecha) ? dias.slice(1) : dias;
  }
  const asuetos = suspension.igss ? racha.puentesDespuesDe(dias.at(-1)!).filter((dia) => datos.asuetos?.has(dia)) : [];
  const descansos = descansosNoPagados(suspension, { pagados: datos.pagados, divisor: datos.divisorDelSeptimo });
  return [...dias, ...asuetos, ...descansos];
}

/**
 * Las fechas suspendidas sin pago, con o sin cobertura del IGSS. Un día con algo pagado no cuenta: su salario ya está en
 * la suma.
 */
export function fechasSuspendidas(
  anotaciones: readonly AnotacionDeFiniquito[],
  regla: ReglaDeSuspension,
): ReadonlySet<string> {
  const suspensiones = anotaciones.filter(({ suspension }) => suspension);
  if (suspensiones.length === 0) return new Set();
  const pagados = new Set(anotaciones.filter(({ suspension }) => !suspension).map(({ fecha }) => fecha));
  const datos = { ...regla, pagados, delIgss: cubiertosPorElIgss(suspensiones) };
  const dias = suspensiones.flatMap((suspension) => diasSinPago(suspension, datos));
  return new Set(dias.filter((fecha) => !pagados.has(fecha)));
}

/** S: cuántas de las fechas suspendidas caen dentro de los rangos (la relación y el período). */
export function diasSuspendidos(
  anotaciones: readonly AnotacionDeFiniquito[],
  datos: ReglaDeSuspension & { rangos: readonly Periodo[] },
): number {
  return [...fechasSuspendidas(anotaciones, datos)].filter((fecha) =>
    datos.rangos.some(({ desde, hasta }) => desde <= fecha && fecha <= hasta),
  ).length;
}
