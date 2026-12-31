import { anioDe, fechaIso, sumarDias } from '../../core/calendario/dominio/fecha-iso.js';

/** Primer día del mes de una fecha: `2026-03-17` → `2026-03-01`. @throws FechaInvalida si no es una fecha. */
export function primerDiaDelMes(fecha: string): string {
  anioDe(fecha);
  return `${fecha.slice(0, 7)}-01`;
}

/**
 * El mes en que se debe el IVA: el de la fecha de emisión, salvo que la venta se haya entregado en un mes anterior (la
 * factura que se certificó tarde). Nunca uno posterior.
 */
export function periodoDelImpuesto(fechaDeEmision: string, fechaDelImpuesto?: string | null): string {
  const emision = primerDiaDelMes(fechaDeEmision);
  const impuesto = fechaDelImpuesto ? primerDiaDelMes(fechaDelImpuesto) : emision;
  return impuesto < emision ? impuesto : emision;
}

/** Primer día del mes que queda `meses` después del de la fecha: `2026-11-20` + 2 → `2027-01-01`. */
export function sumarMeses(fecha: string, meses: number): string {
  const indice = anioDe(fecha) * 12 + (Number(fecha.slice(5, 7)) - 1) + meses;
  return fechaIso(Math.floor(indice / 12), (indice % 12) + 1, 1);
}

/** El último día del mes de la fecha: `2026-02-10` → `2026-02-28`. */
export function ultimoDiaDelMes(fecha: string): string {
  return sumarDias(sumarMeses(fecha, 1), -1);
}

/** La misma fecha `meses` después, o el último día de ese mes si no existe: `2026-12-31` + 2 → `2027-02-28`. */
export function sumarMesesALaFecha(fecha: string, meses: number): string {
  const ultimo = ultimoDiaDelMes(sumarMeses(fecha, meses));
  const dia = Math.min(Number(fecha.slice(8, 10)), Number(ultimo.slice(8, 10)));
  return `${ultimo.slice(0, 8)}${String(dia).padStart(2, '0')}`;
}

/**
 * El último día incluido de un plazo en meses, contado de fecha a fecha como manda el Código Tributario: vence la
 * víspera del día que lleva el mismo número, `meses` después. Factura del 15/03 con 2 meses: en plazo hasta el 14/05
 * incluido. Si el mes final no tiene ese número (31 contra un mes de 30) vence el último día de ese mes.
 */
export function venceLaVispera(fecha: string, meses: number): string {
  const equivalente = sumarMesesALaFecha(fecha, meses);
  if (equivalente.slice(8, 10) !== fecha.slice(8, 10)) return equivalente;
  return sumarDias(equivalente, -1);
}

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** `2026-11-01` → `noviembre`. */
export const nombreDelMes = (fecha: string): string => MESES[Number(fecha.slice(5, 7)) - 1]!;

/** `2026-11-01` → `noviembre de 2026`. */
export const mesEnLetras = (fecha: string): string => `${nombreDelMes(fecha)} de ${fecha.slice(0, 4)}`;

/** `2026-12-01` → `01/12/2026`. */
export const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');
