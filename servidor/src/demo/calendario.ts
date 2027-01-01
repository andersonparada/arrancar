import { diaDeLaSemana, sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { feriadosCalculados } from '../modulos/core/calendario/dominio/feriados-calculados.js';
import { combinarAsuetos } from '../modulos/planilla/dominio/asuetos-de-planilla.js';

/** El lunes base con que se enseña, y los días de enero de 2027 en que vale. */
const LUNES_DE_ENSENAR = '2027-01-04';
const ULTIMO_DIA_DE_ENSENAR = '2027-01-31';
const DIAS_DE_LA_FINCA_ANTES = 217;
const DIAS_DE_PLANILLA_ANTES = 63;
const DIAS_DEL_PRIMER_CORTE_ANTES = 119;
const MESES_COMPLETOS = 4;

export const AVISO_DE_ENSAYO = 'No sirve para enseñar: la siembra o los meses quedan fuera de época.';

/** Fiesta local de una empresa, que se repite cada año. */
export interface FiestaLocal {
  mes: number;
  dia: number;
}

/** La fiesta de Zacapa, de la finca. */
export const FIESTAS_DE_LA_FINCA: readonly FiestaLocal[] = [{ mes: 12, dia: 8 }];

export interface SemanaDePlanilla {
  desde: string;
  hasta: string;
  /** Solo la última semana terminada queda sin aprobar: se aprueba en vivo. */
  aprobada: boolean;
}

export interface CalendarioDeLaDemo {
  /** El día en que se enseña. */
  dia: string;
  lunesBase: string;
  /** `null` si sirve para enseñar. */
  aviso: string | null;
  inicioDeLaFinca: string;
  /** Desde aquí los jornales se anotan en «El día de la cuadrilla». */
  origenDesde: string;
  semanasDePlanilla: SemanaDePlanilla[];
  /** `AAAA-MM` de los cuatro meses completos antes del lunes base (comercio y oficina). */
  mesesCompletos: string[];
  /** Solo con `--queseria`: se carga además la quesería de ejemplo. */
  conQueseria?: true;
  /** Solo con `--carniceria`: la carnicería, en la misma cuenta de la quesería (que entonces también se carga). */
  conCarniceria?: true;
}

export class DiaDeDemoInvalido extends Error {}

/** Cuántos días pasan del lunes de su semana: 0 el lunes, 6 el domingo. */
const desdeElLunes = (fecha: string): number => (diaDeLaSemana(fecha) + 6) % 7;
const lunesDe = (fecha: string): string => sumarDias(fecha, -desdeElLunes(fecha));

function esDeFiesta(fecha: string, fiestas: readonly FiestaLocal[]): boolean {
  const [mes, dia] = [Number(fecha.slice(5, 7)), Number(fecha.slice(8, 10))];
  return fiestas.some((fiesta) => fiesta.mes === mes && fiesta.dia === dia);
}

/** El asueto de ley de ese día que alcanza a todos (el 10 de mayo es solo de las madres). */
function asuetoDe(fecha: string) {
  const anio = Number(fecha.slice(0, 4));
  return combinarAsuetos(anio, feriadosCalculados(anio), []).find(
    (asueto) => asueto.fecha === fecha && asueto.aplicaA === 'todos',
  );
}

/** Lo que se trabaja ese día en el campo: nada en domingo ni asueto, y medio el 24 y el 31 de diciembre. */
export function jornadaDe(fecha: string, fiestas: readonly FiestaLocal[] = []): 'completa' | 'medio_dia' | null {
  if (diaDeLaSemana(fecha) === 0 || esDeFiesta(fecha, fiestas)) return null;
  const asueto = asuetoDe(fecha);
  if (!asueto) return 'completa';
  return asueto.medioDia ? 'medio_dia' : null;
}

/** La fecha de un hecho: si cae en domingo, asueto, fiesta local o medio día, el día hábil anterior. */
export function habil(fecha: string, fiestas: readonly FiestaLocal[] = []): string {
  let candidata = fecha;
  while (jornadaDe(candidata, fiestas) !== 'completa') candidata = sumarDias(candidata, -1);
  return candidata;
}

function semanasTerminadas(desde: string, dia: string): SemanaDePlanilla[] {
  const semanas: SemanaDePlanilla[] = [];
  for (let lunes = desde; sumarDias(lunes, 6) < dia; lunes = sumarDias(lunes, 7)) {
    semanas.push({ desde: lunes, hasta: sumarDias(lunes, 6), aprobada: true });
  }
  return semanas.map((semana, i) => ({ ...semana, aprobada: i < semanas.length - 1 }));
}

function mesesAntesDe(fecha: string): string[] {
  const [anio, mes] = [Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7))];
  return Array.from({ length: MESES_COMPLETOS }, (_, i) =>
    new Date(Date.UTC(anio, mes - 1 - MESES_COMPLETOS + i, 1)).toISOString().slice(0, 7),
  );
}

function lunesBaseDe(dia: string): { lunesBase: string; aviso: string | null } {
  const paraEnsenar = dia >= LUNES_DE_ENSENAR && dia <= ULTIMO_DIA_DE_ENSENAR && jornadaDe(dia) === 'completa';
  return paraEnsenar
    ? { lunesBase: LUNES_DE_ENSENAR, aviso: null }
    : { lunesBase: lunesDe(dia), aviso: AVISO_DE_ENSAYO };
}

/**
 * Las fechas de la demo (punto 5 del diseño), calculadas desde el lunes base.
 * @param dia el día en que se enseña. @param hoy la fecha de Guatemala.
 * @throws DiaDeDemoInvalido si `dia` es posterior a hoy. @throws FechaInvalida
 */
export function calendarioDeLaDemo(dia: string, hoy: string): CalendarioDeLaDemo {
  diaDeLaSemana(dia);
  if (dia > hoy) throw new DiaDeDemoInvalido(`--dia ${dia} es posterior a hoy (${hoy}): lo futuro se rechaza.`);
  const { lunesBase, aviso } = lunesBaseDe(dia);
  const origenDesde = sumarDias(lunesBase, -DIAS_DE_PLANILLA_ANTES);
  return {
    dia,
    lunesBase,
    aviso,
    inicioDeLaFinca: sumarDias(lunesBase, -DIAS_DE_LA_FINCA_ANTES),
    origenDesde,
    semanasDePlanilla: semanasTerminadas(origenDesde, dia),
    mesesCompletos: mesesAntesDe(lunesBase),
  };
}

/** Los días de la semana en curso, antes del día de enseñar, en que la cuadrilla trabajó. */
export function diasDeLaSemanaEnCurso({ dia }: CalendarioDeLaDemo, fiestas = FIESTAS_DE_LA_FINCA): string[] {
  return Array.from({ length: desdeElLunes(dia) }, (_, i) => sumarDias(lunesDe(dia), i)).filter(
    (fecha) => jornadaDe(fecha, fiestas) !== null,
  );
}

/**
 * Los cortes de papaya ya hechos: uno cada lunes, desde el primero de septiembre hasta la semana anterior al día en
 * que se enseña. El de esa semana no se carga: se corta en vivo, el día de la demo.
 */
export function cortesDePapaya({ lunesBase, dia }: CalendarioDeLaDemo, fiestas = FIESTAS_DE_LA_FINCA): string[] {
  const cortes: string[] = [];
  const primero = sumarDias(lunesBase, -DIAS_DEL_PRIMER_CORTE_ANTES);
  for (let fecha = primero; fecha < lunesDe(dia); fecha = sumarDias(fecha, 7)) cortes.push(habil(fecha, fiestas));
  return cortes;
}
