import { formatearFecha, formatearMes, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Recibo, TipoDePlanilla } from '../../servicios/planillas.api';
import { ultimoDiaDelGoce } from '../vacaciones/goces-de-la-persona';
import { dias } from '../vacaciones/textos-del-goce';

const esDeGoce = (linea: LineaDeRecibo): boolean =>
  linea.naturaleza === 'vacaciones_gozadas' && linea.novedadId !== null;

/**
 * De qué es la constancia que se pide: en una de vacaciones, del goce del recibo (una persona puede tener dos recibos, uno
 * por goce); en un finiquito, de la persona. Sin recibo (`undefined`) se piden las de todos; `null` si el recibo de
 * vacaciones no trae su goce: no se imprime nada, porque saldrían (y contarían) las de todos.
 */
export function idDeLaConstancia(tipo: TipoDePlanilla | undefined, recibo?: Recibo): string | null | undefined {
  if (!recibo) return undefined;
  if (tipo !== 'vacaciones') return recibo.trabajadorId;
  return recibo.lineas.find(esDeGoce)?.novedadId ?? null;
}

export const SIN_GOCE_EN_EL_RECIBO =
  'Este recibo no tiene un goce de vacaciones, así que no hay constancia que imprimir. Vuelva a calcular la planilla o ' +
  'imprímala desde la ficha de la persona.';

/** El nombre del botón para quien usa lector de pantalla: qué constancia, de quién y, en vacaciones, de qué fechas. */
export function etiquetaDeLaConstancia(recibo: Recibo, goce: Novedad | undefined, deVacaciones: boolean): string {
  if (!deVacaciones) return `Constancia de liquidación de ${recibo.nombreDelTrabajador}`;
  const fechas = goce
    ? `, del ${formatearFecha(goce.fecha)} al ${formatearFecha(ultimoDiaDelGoce(goce.fecha, Number(goce.cantidad ?? 1)))}`
    : '';
  return `Constancia de vacaciones de ${recibo.nombreDelTrabajador}${fechas}`;
}

/** La etiqueta del botón de cada recibo, por id de recibo. */
export function etiquetasDeConstancia(recibos: Recibo[], novedades: Novedad[], deVacaciones: boolean) {
  const porId = new Map(novedades.map((novedad) => [novedad.id, novedad]));
  return Object.fromEntries(
    recibos.map((recibo) => {
      const goce = porId.get(recibo.lineas.find(esDeGoce)?.novedadId ?? '');
      return [recibo.id, etiquetaDeLaConstancia(recibo, goce, deVacaciones)];
    }),
  );
}

/** El complemento de un goce «con su sueldo» es una línea sin días: ya van en el sueldo. */
const esComplemento = (linea: LineaDeRecibo): boolean => esDeGoce(linea) && linea.cantidad === null;

export const esReciboDeComplemento = ({ lineas }: Recibo): boolean =>
  lineas.some(esComplemento) && lineas.filter(esDeGoce).every(esComplemento);

/** «17 días × Q129.42 · 15 días de trabajo»; sin montos, solo los días. */
function detalleDe(linea: LineaDeRecibo, goce: Novedad): string {
  if (esComplemento(linea)) return `Lo que faltaba a sus ${dias(goce.diasHabiles ?? 0)} de vacaciones con su sueldo`;
  const porDia = linea.valor === null ? '' : ` × ${formatearMonto(linea.valor)}`;
  return `${dias(linea.cantidad ?? 0)}${porDia} · ${dias(goce.diasHabiles ?? 0)} de trabajo`;
}

/** Los días de goce que paga un recibo, del primero al último; `null` si no es de vacaciones. */
export function fechasDelRecibo({ periodoDesde, lineas }: Recibo): { desde: string; hasta: string } | null {
  const cuantos = lineas.filter(esDeGoce).reduce((suma, linea) => suma + Number(linea.cantidad ?? 0), 0);
  if (!periodoDesde || !cuantos) return null;
  return { desde: periodoDesde, hasta: ultimoDiaDelGoce(periodoDesde, cuantos) };
}

/** La bonificación de un goce va por mes: su fecha dice cuál, no el día. */
const detallesDeLaBonificacion = (lineas: LineaDeRecibo[]): [string, string][] =>
  lineas
    .filter((linea) => linea.naturaleza === 'bonificacion_incentivo' && linea.fecha)
    .map((linea) => [linea.id, `${dias(linea.cantidad ?? 0)} de vacaciones de ${formatearMes(linea.fecha)}`]);

/** La explicación de cada línea de vacaciones y de su bonificación, por id de línea. */
export function detallesDeVacaciones(recibos: Recibo[], novedades: Novedad[]): Record<string, string> {
  const porId = new Map(novedades.map((novedad) => [novedad.id, novedad]));
  const lineas = recibos.flatMap((recibo) => recibo.lineas);
  const deGoces = lineas.filter(esDeGoce).flatMap((linea): [string, string][] => {
    const goce = porId.get(linea.novedadId!);
    return goce ? [[linea.id, `${detalleDe(linea, goce)}, desde el ${formatearFecha(goce.fecha)}`]] : [];
  });
  return Object.fromEntries([...deGoces, ...detallesDeLaBonificacion(lineas)]);
}
