import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { sumarMeses } from './aviso-de-inscripcion.js';
import type { PeriodicidadDeRenta } from './datos-de-contrato.js';
import { ContratoInvalido } from './errores-de-contrato.js';

/** Los meses que cubre cada cuota; `por_cosecha` y `unica` no se repiten. */
const MESES_POR_PERIODICIDAD: Partial<Record<PeriodicidadDeRenta, number>> = {
  mensual: 1,
  bimestral: 2,
  trimestral: 3,
  semestral: 6,
  anual: 12,
};

/** Lo máximo que se genera de una sola vez (un contrato mensual de cien años). */
export const MAXIMO_DE_CUOTAS = 1200;

/** Lo que decide el calendario de un contrato (`docs/modulos/diseno-parcelas.md` §3.5 y §7). */
export interface ReglasDelCalendario {
  periodicidad: PeriodicidadDeRenta;
  fechaDeInicio: string;
  /** Nulo: la cuota vence el primer día de lo que cubre. */
  diaDeVencimiento: number | null;
  /** Ninguna cuota empieza después de este día. */
  hasta: string;
  /** El último día del contrato cuando termina en una fecha y no se prorroga; la última cuota no pasa de ahí. */
  fechaDeFin: string | null;
}

/** Una cuota del calendario, todavía sin monto. */
export interface CuotaPrevista {
  numero: number;
  vencimiento: string;
  periodoDesde: string;
  periodoHasta: string;
}

function ultimoDiaDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/** El día de vencimiento dentro del mes de `fecha` (fin de mes si el día no existe: 31 → 28, 29 o 30). */
function conElDia(fecha: string, dia: number): string {
  const [anio = 0, mes = 1] = fecha.split('-').map(Number);
  const dd = String(Math.min(dia, ultimoDiaDelMes(anio, mes))).padStart(2, '0');
  return `${fecha.slice(0, 8)}${dd}`;
}

/** Con día de vencimiento, ese día dentro del primer mes que no quede antes de lo que cubre la cuota. */
function vencimientoDe(periodoDesde: string, dia: number | null): string {
  if (dia === null) return periodoDesde;
  const delMes = conElDia(periodoDesde, dia);
  return delMes >= periodoDesde ? delMes : conElDia(sumarMeses(`${periodoDesde.slice(0, 8)}01`, 1), dia);
}

/** La menor de las dos fechas; la primera puede faltar. */
function elMenor(opcional: string | null, fecha: string): string {
  return opcional !== null && opcional < fecha ? opcional : fecha;
}

function cuotaUnica(reglas: ReglasDelCalendario): CuotaPrevista[] {
  if (reglas.fechaDeInicio > reglas.hasta) return [];
  const { fechaDeInicio, fechaDeFin } = reglas;
  return [
    { numero: 1, vencimiento: fechaDeInicio, periodoDesde: fechaDeInicio, periodoHasta: fechaDeFin ?? fechaDeInicio },
  ];
}

/**
 * Los vencimientos desde el inicio, cada tantos meses según la periodicidad (el día del inicio se conserva: del 31 queda
 * el último día de los meses cortos), con lo que cubre cada cuota. La última no se prorratea: lo cubierto llega hasta el
 * fin del contrato y su renta es la completa. `por_cosecha` y `unica` dan una sola cuota en la fecha de inicio.
 * @throws ContratoInvalido si saldrían más de `MAXIMO_DE_CUOTAS`.
 */
export function cuotasDelCalendario(reglas: ReglasDelCalendario): CuotaPrevista[] {
  const meses = MESES_POR_PERIODICIDAD[reglas.periodicidad];
  if (meses === undefined) return cuotaUnica(reglas);
  const { fechaDeInicio, fechaDeFin, hasta, diaDeVencimiento } = reglas;
  const cuotas: CuotaPrevista[] = [];
  for (let numero = 1; ; numero++) {
    const periodoDesde = sumarMeses(fechaDeInicio, (numero - 1) * meses);
    if (periodoDesde > elMenor(fechaDeFin, hasta)) return cuotas;
    if (numero > MAXIMO_DE_CUOTAS) throw new ContratoInvalido('El calendario de rentas es demasiado largo.');
    const finDelPeriodo = sumarDias(sumarMeses(fechaDeInicio, numero * meses), -1);
    const periodoHasta = elMenor(fechaDeFin, finDelPeriodo);
    cuotas.push({ numero, vencimiento: vencimientoDe(periodoDesde, diaDeVencimiento), periodoDesde, periodoHasta });
  }
}
