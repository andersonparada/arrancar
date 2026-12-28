import { sumarDias } from '../periodos-de-planilla.js';
import { condicionDeLaFecha } from './condicion-de-la-fecha.js';
import type { ContextoDeCalculo } from './contexto.js';
import type { NovedadDeCalculo } from './entrada.js';

/** Las ausencias que suspenden el contrato (CT art. 66 b), con o sin cobertura del IGSS. */
const SUSPENSIONES = ['suspension_igss', 'suspension_sin_cobertura_igss'];

const esSuspension = ({ motivoDeAusencia }: NovedadDeCalculo): boolean => SUSPENSIONES.includes(motivoDeAusencia ?? '');

/** Los días calendario que abarca una ausencia: desde su fecha, tantos como su cantidad (al menos uno). */
export const diasQueAbarca = ({ cantidad }: NovedadDeCalculo): number => Math.max(1, Math.ceil(Number(cantidad ?? 1)));

export const ausenciaCubre = (novedad: NovedadDeCalculo, dia: string): boolean =>
  novedad.fecha <= dia && dia <= sumarDias(novedad.fecha, diasQueAbarca(novedad) - 1);

/** Todo lo que el cálculo conoce: lo pendiente, los días previos y lo que ya tomó otra planilla (complementaria). */
export const novedadesConocidas = ({ entrada }: ContextoDeCalculo): NovedadDeCalculo[] => [
  ...entrada.novedadesPrevias,
  ...entrada.yaPagado.novedades,
  ...entrada.novedades,
];

const cubiertoPorElIgss = (dia: string, novedades: readonly NovedadDeCalculo[]): boolean =>
  novedades.some((novedad) => novedad.motivoDeAusencia === 'suspension_igss' && ausenciaCubre(novedad, dia));

/**
 * ¿El día es el primero de una racha de `suspension_igss`? Es decir, sin otra del IGSS que cubra el día anterior, aunque
 * venga de otra novedad o de la planilla previa. Lo paga el patrono (Acuerdo 410).
 */
export const empiezaIncapacidad = (dia: string, novedades: readonly NovedadDeCalculo[]): boolean =>
  !cubiertoPorElIgss(sumarDias(dia, -1), novedades);

/** ¿Es uno de los primeros `hasta` días de una incapacidad del IGSS? */
function enLosPrimerosDias(dia: string, novedades: readonly NovedadDeCalculo[], hasta: number): boolean {
  if (!cubiertoPorElIgss(dia, novedades)) return false;
  return Array.from({ length: hasta }, (_, i) => sumarDias(dia, -i)).some((fecha) =>
    empiezaIncapacidad(fecha, novedades),
  );
}

/** Qué pasa con un asueto según las suspensiones. */
export type AsuetoEnSuspension =
  /** Ninguna suspensión lo cubre: rige lo de siempre. */
  | 'fuera'
  /** Está en los días de incapacidad que la empresa paga (`planilla.suspension.asueto_hasta_el_dia`). */
  | 'se_paga'
  /** A sueldo, el primer día ya va en el sueldo: no se suma el asueto. */
  | 'en_el_sueldo'
  | 'no_se_paga';

/** El asueto dentro de una suspensión no se paga, salvo los primeros días de la incapacidad del IGSS. */
export function asuetoEnSuspension(fecha: string, contexto: ContextoDeCalculo): AsuetoEnSuspension {
  const conocidas = novedadesConocidas(contexto).filter(esSuspension);
  if (!conocidas.some((novedad) => ausenciaCubre(novedad, fecha))) return 'fuera';
  const hasta = contexto.entrada.configuracion.asuetoEnSuspensionHastaElDia;
  if (!enLosPrimerosDias(fecha, conocidas, hasta)) return 'no_se_paga';
  const conSueldo = condicionDeLaFecha(fecha, contexto)?.tipoDePago === 'sueldo';
  return conSueldo && empiezaIncapacidad(fecha, conocidas) ? 'en_el_sueldo' : 'se_paga';
}

/** ¿La suspensión deja sin pagar el asueto aparte? */
export const suspendeElAsueto = (fecha: string, contexto: ContextoDeCalculo): boolean => {
  const caso = asuetoEnSuspension(fecha, contexto);
  return caso === 'no_se_paga' || caso === 'en_el_sueldo';
};
