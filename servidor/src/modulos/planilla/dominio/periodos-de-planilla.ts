import type { Periodicidad } from './datos-de-puesto.js';

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Un período de pago, con ambos extremos incluidos. */
export interface Periodo {
  desde: string;
  hasta: string;
}

/** Lo que define los períodos de un grupo de pago: cada cuánto se paga y la fecha ancla que los alinea. */
export interface CalendarioDelGrupo {
  periodicidad: Periodicidad;
  fechaAncla: string;
}

const aDias = (fecha: string): number => {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia) / MILISEGUNDOS_POR_DIA;
};

const deDias = (dias: number): string => new Date(dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);

/**
 * Cuántos días antes del período se leen las novedades y los asuetos que completan una semana, un promedio o un permiso
 * (art. 129 y séptimo).
 */
export const DIAS_PREVIOS = 14;

/**
 * Las suspensiones se leen desde más atrás: una sola novedad puede abarcar hasta 31 días, y para saber qué día de la
 * incapacidad es cada fecha (también las de la semana anterior al período) hay que verla.
 */
export const DIAS_PREVIOS_DE_SUSPENSION = 45;

/** La fecha `dias` días después (o antes, si es negativo), sin pasar por la zona horaria del servidor. */
export function sumarDias(fecha: string, dias: number): string {
  return deDias(aDias(fecha) + dias);
}

/** Cuántos días tiene el período, contando ambos extremos. */
export function diasDelPeriodo({ desde, hasta }: Periodo): number {
  return aDias(hasta) - aDias(desde) + 1;
}

/** El primer día del mes de la fecha. */
export function primerDiaDelMes(fecha: string): string {
  return `${fecha.slice(0, 8)}01`;
}

/** El último día del mes de la fecha. */
export function ultimoDiaDelMes(fecha: string): string {
  const [anio = 0, mes = 1] = fecha.split('-').map(Number);
  return deDias(Date.UTC(anio, mes, 1) / MILISEGUNDOS_POR_DIA - 1);
}

/** Los períodos fijos de largo `dias` que parten de la fecha ancla (semanales y catorcenales). */
function periodoDeLargoFijo({ fechaAncla }: CalendarioDelGrupo, fecha: string, dias: number): Periodo {
  const desde = aDias(fechaAncla) + Math.floor((aDias(fecha) - aDias(fechaAncla)) / dias) * dias;
  return { desde: deDias(desde), hasta: deDias(desde + dias - 1) };
}

/** Las quincenas son del 1 al 15 y del 16 al fin de mes. */
function quincenaDe(fecha: string): Periodo {
  const primera = Number(fecha.slice(8, 10)) <= 15;
  return primera
    ? { desde: primerDiaDelMes(fecha), hasta: `${fecha.slice(0, 8)}15` }
    : { desde: `${fecha.slice(0, 8)}16`, hasta: ultimoDiaDelMes(fecha) };
}

/**
 * El período del grupo que contiene la fecha (`docs/modulos/diseno-planilla.md` §3.7): la semana o la catorcena que
 * parte de la fecha ancla, la quincena (1-15, 16-fin de mes) o el mes calendario.
 */
export function periodoQueContiene(grupo: CalendarioDelGrupo, fecha: string): Periodo {
  switch (grupo.periodicidad) {
    case 'semanal':
      return periodoDeLargoFijo(grupo, fecha, 7);
    case 'catorcenal':
      return periodoDeLargoFijo(grupo, fecha, 14);
    case 'quincenal':
      return quincenaDe(fecha);
    case 'mensual':
      return { desde: primerDiaDelMes(fecha), hasta: ultimoDiaDelMes(fecha) };
  }
}

/**
 * El período que sigue al último del grupo; si no tiene ninguno, el que contiene el día de hoy.
 * Sirve para sugerir las fechas al crear una planilla.
 */
export function periodoSiguiente(grupo: CalendarioDelGrupo, ultimoHasta: string | null, hoy: string): Periodo {
  return periodoQueContiene(grupo, ultimoHasta === null ? hoy : sumarDias(ultimoHasta, 1));
}

/** ¿Las fechas son exactamente un período del grupo? Una planilla ordinaria no parte ni une períodos. */
export function esPeriodoDelGrupo(grupo: CalendarioDelGrupo, periodo: Periodo): boolean {
  const esperado = periodoQueContiene(grupo, periodo.desde);
  return esperado.desde === periodo.desde && esperado.hasta === periodo.hasta;
}

/**
 * El período del grupo que contiene el día de inicio de la empresa, empezando ese día si el grupo lo empezaba antes: lo
 * anterior se pagó fuera del sistema y no se paga otra vez (PL-20a). Si el período no cruza el inicio, queda igual.
 */
export function desdeElInicio(periodo: Periodo, inicioDeLaEmpresa: string | null): Periodo {
  if (inicioDeLaEmpresa === null) return periodo;
  const cruza = periodo.desde < inicioDeLaEmpresa && inicioDeLaEmpresa <= periodo.hasta;
  return cruza ? { desde: inicioDeLaEmpresa, hasta: periodo.hasta } : periodo;
}

/** ¿Es la primera planilla, la que va del día de inicio de la empresa al fin del período del grupo que lo contiene? */
export function esPrimerPeriodoDesdeElInicio(
  grupo: CalendarioDelGrupo,
  periodo: Periodo,
  inicioDeLaEmpresa: string | null,
): boolean {
  if (periodo.desde !== inicioDeLaEmpresa) return false;
  return periodo.hasta === periodoQueContiene(grupo, periodo.desde).hasta;
}

/** Los años calendario que toca un período, de su primero a su último día. */
export function aniosDelPeriodo({ desde, hasta }: Periodo): number[] {
  const primero = Number(desde.slice(0, 4));
  return Array.from({ length: Number(hasta.slice(0, 4)) - primero + 1 }, (_, i) => primero + i);
}
