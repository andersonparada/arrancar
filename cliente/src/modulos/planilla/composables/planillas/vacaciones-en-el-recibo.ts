import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Recibo, TipoDePlanilla } from '../../servicios/planillas.api';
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

/** El último día de un goce: su fecha más los días calendario que dura. */
function ultimoDiaDe({ fecha, cantidad }: Novedad): string {
  const ultimo = new Date(`${fecha}T00:00:00Z`);
  ultimo.setUTCDate(ultimo.getUTCDate() + Number(cantidad ?? 1) - 1);
  return ultimo.toISOString().slice(0, 10);
}

/** El nombre del botón para quien usa lector de pantalla: qué constancia, de quién y, en vacaciones, de qué fechas. */
export function etiquetaDeLaConstancia(recibo: Recibo, goce: Novedad | undefined, deVacaciones: boolean): string {
  if (!deVacaciones) return `Constancia de liquidación de ${recibo.nombreDelTrabajador}`;
  const fechas = goce ? `, del ${formatearFecha(goce.fecha)} al ${formatearFecha(ultimoDiaDe(goce))}` : '';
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

/** «17 días × Q129.42 · 15 días de trabajo»; sin montos, solo los días. */
function detalleDe(linea: LineaDeRecibo, goce: Novedad): string {
  const porDia = linea.valor === null ? '' : ` × ${formatearMonto(linea.valor)}`;
  return `${dias(linea.cantidad ?? 0)}${porDia} · ${dias(goce.diasHabiles ?? 0)} de trabajo`;
}

/** La explicación de cada línea de vacaciones, por id de línea. */
export function detallesDeVacaciones(recibos: Recibo[], novedades: Novedad[]): Record<string, string> {
  const porId = new Map(novedades.map((novedad) => [novedad.id, novedad]));
  const lineas = recibos.flatMap((recibo) => recibo.lineas).filter(esDeGoce);
  return Object.fromEntries(
    lineas.flatMap((linea) => {
      const goce = porId.get(linea.novedadId!);
      if (!goce) return [];
      const fechas = `desde el ${formatearFecha(goce.fecha)}`;
      return [[linea.id, `${detalleDe(linea, goce)}, ${fechas}`]];
    }),
  );
}
