import type { DescuentoDeCalculo } from './entrada.js';

/**
 * Las fechas ya calculadas. La medición de lo que está en disputa pide la misma cientos de miles de veces por recibo y
 * crear fechas era lo que más pesaba; el tope evita que crezca sin fin en un proceso que no se apaga.
 */
const YA_CALCULADAS = new Map<string, string>();
const MAXIMO_GUARDADAS = 1_000;

function calcularSeisMesesAntes(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  const fin = new Date(Date.UTC(anio, mes - 7 + 1, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes - 7, Math.min(dia, fin))).toISOString().slice(0, 10);
}

/** La fecha seis meses antes (el día se acota al fin del mes). */
export function haceSeisMeses(fecha: string): string {
  let antes = YA_CALCULADAS.get(fecha);
  if (antes === undefined) {
    antes = calcularSeisMesesAntes(fecha);
    if (YA_CALCULADAS.size >= MAXIMO_GUARDADAS) YA_CALCULADAS.clear();
    YA_CALCULADAS.set(fecha, antes);
  }
  return antes;
}

/** Lo que se necesita de una orden para saber de cuándo son sus alimentos. */
export type DatosDeLaOrden = Pick<
  DescuentoDeCalculo,
  'clase' | 'alimentosAtrasadosDesde' | 'fechaDeNotificacion' | 'fechaDeInicio'
>;

/** La fecha de la orden judicial: con ella se ordenan los embargos y se mide la antigüedad de los alimentos. */
export const fechaDeLaOrden = (descuento: Pick<DescuentoDeCalculo, 'fechaDeNotificacion' | 'fechaDeInicio'>): string =>
  descuento.fechaDeNotificacion ?? descuento.fechaDeInicio;

/**
 * Los alimentos privilegiados son los presentes y los que se deban desde seis meses antes del embargo (CT art. 97): la
 * referencia es la notificación de la orden, no el período de la planilla. Los más viejos se tratan como un embargo común.
 */
export const esAlimentosVigentes = (descuento: DatosDeLaOrden): boolean =>
  descuento.clase === 'embargo_alimentos' &&
  (descuento.alimentosAtrasadosDesde === null ||
    descuento.alimentosAtrasadosDesde >= haceSeisMeses(fechaDeLaOrden(descuento)));

/**
 * La indemnización solo responde por alimentos presentes o de los seis meses anteriores (CT arts. 82 a y 97), aunque la
 * orden la mencione: con atrasos más viejos el descuento es embargo común y la indemnización no es fuente ni base.
 */
export const tomaIndemnizacion = (
  descuento: DatosDeLaOrden & Pick<DescuentoDeCalculo, 'alcanzaIndemnizacion'>,
): boolean => descuento.alcanzaIndemnizacion && esAlimentosVigentes(descuento);

/**
 * El orden técnico de dos descuentos que la ley no desempata, sin valor legal: el que se registró primero. El id solo
 * decide entre dos registrados en el mismo microsegundo, para que el resultado no dependa de cómo responda la base.
 */
export const porRegistro = (
  a: Pick<DescuentoDeCalculo, 'id' | 'registradoEn'>,
  b: Pick<DescuentoDeCalculo, 'id' | 'registradoEn'>,
): number => a.registradoEn.localeCompare(b.registradoEn) || a.id.localeCompare(b.id);

/**
 * El único orden de los embargos (§3.10, PL-ORD): los alimentos privilegiados antes que los demás; dentro de su clase,
 * la fecha en que la empresa recibió la orden y, con la misma fecha, el orden técnico.
 */
export const porOrdenDeEmbargo = (a: DescuentoDeCalculo, b: DescuentoDeCalculo): number =>
  Number(!esAlimentosVigentes(a)) - Number(!esAlimentosVigentes(b)) ||
  fechaDeLaOrden(a).localeCompare(fechaDeLaOrden(b)) ||
  porRegistro(a, b);
