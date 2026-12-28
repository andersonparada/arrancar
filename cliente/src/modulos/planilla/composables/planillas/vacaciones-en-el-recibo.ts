import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Recibo, TipoDePlanilla } from '../../servicios/planillas.api';
import { dias } from '../vacaciones/textos-del-goce';

const esDeGoce = (linea: LineaDeRecibo): boolean =>
  linea.naturaleza === 'vacaciones_gozadas' && linea.novedadId !== null;

/**
 * De qué es la constancia que se pide desde un recibo: en una de vacaciones, de su goce (una persona puede tener dos
 * recibos, uno por goce); en un finiquito, de la persona. Sin recibo se piden las de todos.
 */
export function idDeLaConstancia(tipo: TipoDePlanilla | undefined, recibo?: Recibo): string | undefined {
  if (tipo !== 'vacaciones') return recibo?.trabajadorId;
  return recibo?.lineas.find(esDeGoce)?.novedadId ?? undefined;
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
