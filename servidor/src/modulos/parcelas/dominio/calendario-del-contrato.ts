import { cuotasDelCalendario, type CuotaPrevista, type ReglasDelCalendario } from './calendario-de-renta.js';
import { sumarMeses } from './aviso-de-inscripcion.js';
import type { Contrato, PropiedadesDeContrato } from './contrato.js';
import { CuotaDeRenta } from './cuota-de-renta.js';

/** Cuántos meses adelante llega el calendario de un contrato indefinido o con prórroga (de 24 en 24, no al infinito). */
export const MESES_DE_HORIZONTE = 24;

/** Cuando faltan menos meses que estos para el final del calendario, al listar los contratos se extiende. */
export const MESES_PARA_EXTENDER = 12;

/** El horizonte desde el día dado (o desde el inicio, si el contrato empieza después). */
export function horizonteDesde(hoy: string, fechaDeInicio: string): string {
  return sumarMeses(hoy > fechaDeInicio ? hoy : fechaDeInicio, MESES_DE_HORIZONTE);
}

/** Un contrato con fecha de fin y sin prórroga termina ahí; los demás se calendarizan hasta el horizonte. */
export function terminaEnSuFecha(contrato: Pick<PropiedadesDeContrato, 'fechaDeFin' | 'prorrogaAutomatica'>): boolean {
  return contrato.fechaDeFin !== null && !contrato.prorrogaAutomatica;
}

/** Las reglas del calendario de un contrato con renta periódica; `null` si no la tiene. */
export function reglasDelCalendarioDe(contrato: Contrato, hoy: string): ReglasDelCalendario | null {
  const c = contrato.instantanea();
  if (c.formaDeRenta === null || c.periodicidad === null) return null;
  const finito = terminaEnSuFecha(c);
  return {
    periodicidad: c.periodicidad,
    fechaDeInicio: c.fechaDeInicio,
    diaDeVencimiento: c.diaDeVencimiento,
    hasta: finito && c.fechaDeFin !== null ? c.fechaDeFin : horizonteDesde(hoy, c.fechaDeInicio),
    fechaDeFin: finito ? c.fechaDeFin : null,
  };
}

/** Las cuotas del contrato hasta el final de su calendario (o el horizonte); ninguna si no tiene renta. */
export function cuotasDelContrato(contrato: Contrato, hoy: string): CuotaDeRenta[] {
  const reglas = reglasDelCalendarioDe(contrato, hoy);
  const previstas = reglas ? cuotasDelCalendario(reglas) : [];
  return previstas.map((prevista) => CuotaDeRenta.desdeElCalendario(contrato, prevista));
}

/** Lo que de las cuotas que se quedan decide cuáles de las nuevas faltan. */
export interface CuotaConservada {
  numero: number;
  periodoDesde: string;
  periodoHasta: string;
}

const seTraslapan = (previsto: CuotaPrevista, conservada: CuotaConservada): boolean =>
  previsto.periodoDesde <= conservada.periodoHasta && previsto.periodoHasta >= conservada.periodoDesde;

/**
 * Al editar la renta solo se reemplazan las cuotas pendientes que vencen desde hoy: de las nuevas quedan las que vencen
 * desde hoy (o cuyo período sigue en curso, aunque su vencimiento ya pasó) y cuyo período no se traslapa con el de una conservada (así no se duplica un período ya documentado, pero sí
 * se vuelven a crear los pendientes que quedan antes de una renta pagada por adelantado), y su numeración sigue la de
 * las conservadas.
 */
export function cuotasQueFaltan(
  previstas: CuotaPrevista[],
  conservadas: CuotaConservada[],
  hoy: string,
): CuotaPrevista[] {
  const ultimoNumero = conservadas.reduce((mayor, { numero }) => Math.max(mayor, numero), 0);
  return previstas
    .filter(
      (prevista) =>
        (prevista.vencimiento >= hoy || prevista.periodoHasta >= hoy) &&
        !conservadas.some((conservada) => seTraslapan(prevista, conservada)),
    )
    .map((prevista, indice) => ({ ...prevista, numero: ultimoNumero + indice + 1 }));
}
