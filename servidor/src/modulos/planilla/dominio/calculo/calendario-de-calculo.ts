import { diaDeLaSemana } from '../../../core/calendario/dominio/fecha-iso.js';
import type { Periodicidad, UnidadDelSalario } from '../datos-de-puesto.js';
import { diasDelPeriodo, sumarDias, ultimoDiaDelMes, type Periodo } from '../periodos-de-planilla.js';

/**
 * Cómo se cuentan los días de un período (`docs/modulos/diseno-planilla.md` §3.9, paso 1): los mensuales y quincenales
 * con el mes de 30 días (`planilla.calculo.dias_por_mes`), los semanales y catorcenales con los días reales.
 */
export interface Convencion {
  /** Mes comercial de 30 días: el 31 no cuenta y el último día de febrero cuenta hasta el 30. */
  comercial: boolean;
  /** Los días que divide un salario mensual: 30 o los reales del mes. */
  divisorMensual: number;
}

const diasDelMes = (fecha: string): number => Number(ultimoDiaDelMes(fecha).slice(8));

export function convencionDe(periodicidad: Periodicidad, hasta: string, diasPorMes: number | null): Convencion {
  const delMes = periodicidad === 'mensual' || periodicidad === 'quincenal';
  return { comercial: delMes && diasPorMes !== null, divisorMensual: diasPorMes ?? diasDelMes(hasta) };
}

/** El día del mes en el mes comercial: el 31 y el último día de febrero cuentan como 30. */
function diaComercial(fecha: string): number {
  return fecha === ultimoDiaDelMes(fecha) ? 30 : Math.min(Number(fecha.slice(8)), 30);
}

/** Los días del rango, ambos extremos incluidos, con la convención del grupo. */
export function diasDelRango(rango: Periodo, convencion: Convencion): number {
  const mismoMes = rango.desde.slice(0, 7) === rango.hasta.slice(0, 7);
  if (!convencion.comercial || !mismoMes) return diasDelPeriodo(rango);
  return diaComercial(rango.hasta) - diaComercial(rango.desde) + 1;
}

/** Cuántos días cubre el salario de una unidad (el del mes, 30 o los reales; la quincena, 15; la semana, 7). */
export function diasDeLaUnidad(unidad: UnidadDelSalario, convencion: Convencion): number {
  const dias: Record<UnidadDelSalario, number> = {
    mes: convencion.divisorMensual,
    quincena: 15,
    semana: 7,
    dia: 1,
    hora: 1,
  };
  return dias[unidad];
}

export const estaEnElRango = (fecha: string, { desde, hasta }: Periodo): boolean => fecha >= desde && fecha <= hasta;

/*
 * La semana de trabajo y su descanso se deciden aquí y en ningún otro lugar: la planilla, el goce, el finiquito, el día de
 * cuadrilla y el grupo de pago preguntan a estas funciones. La semana empieza el día de la semana de la fecha ancla del
 * grupo y se descansan sus últimos días (7 − divisor).
 */

/** El primer día de la semana de trabajo que contiene la fecha: la semana empieza el día de la semana de la fecha ancla. */
export function inicioDeLaSemana(fecha: string, fechaAncla: string): string {
  const atras = (diaDeLaSemana(fecha) - diaDeLaSemana(fechaAncla) + 7) % 7;
  return sumarDias(fecha, -atras);
}

export const finDeLaSemana = (inicio: string): string => sumarDias(inicio, 6);

/** ¿La fecha es de descanso, con esa ancla y esos días de la semana que se trabajan (5 o 6)? */
export const esDiaDeDescanso = (fecha: string, fechaAncla: string, diasDeLaSemana: number): boolean =>
  fecha >= sumarDias(inicioDeLaSemana(fecha, fechaAncla), diasDeLaSemana);

/** Un lunes cualquiera: la ancla de quien descansa el domingo. */
const ANCLA_CON_DESCANSO_EN_DOMINGO = '2024-01-01';

/** La fecha ancla que se guarda para quien descansa ese día (0 es domingo): la del día siguiente. */
export const anclaDelDescanso = (diaDeDescanso: number): string =>
  sumarDias(ANCLA_CON_DESCANSO_EN_DOMINGO, diaDeDescanso);

/** El día de descanso (el último de la semana; 0 es domingo) que da una fecha ancla. */
export const diaDeDescansoDe = (fechaAncla: string): number => (diaDeLaSemana(fechaAncla) + 6) % 7;

/** Meses cumplidos entre dos fechas (antigüedad para la escala del art. 67). */
export function mesesCumplidos(desde: string, hasta: string): number {
  const [a1 = 0, m1 = 1, d1 = 1] = desde.split('-').map(Number);
  const [a2 = 0, m2 = 1, d2 = 1] = hasta.split('-').map(Number);
  return Math.max(0, (a2 - a1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

/** Días corridos desde el inicio de la relación hasta la fecha, ambos incluidos. */
export const antiguedadEnDias = (inicio: string, fecha: string): number =>
  Math.max(0, diasDelPeriodo({ desde: inicio, hasta: fecha }));
