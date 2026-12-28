import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';

const esDeGoce = (linea: LineaDeRecibo): boolean =>
  linea.naturaleza === 'vacaciones_gozadas' && linea.novedadId !== null;

/** El goce que paga el recibo de la persona (en una de vacaciones hay un recibo por goce). */
export function goceDelRecibo(recibos: Recibo[], trabajadorId: string): string | undefined {
  const suyas = recibos.filter((recibo) => recibo.trabajadorId === trabajadorId).flatMap((recibo) => recibo.lineas);
  return suyas.find(esDeGoce)?.novedadId ?? undefined;
}

/** «17 días × Q129.42 · 15 días de trabajo»; sin montos, solo los días. */
function detalleDe(linea: LineaDeRecibo, goce: Novedad): string {
  const porDia = linea.valor === null ? '' : ` × ${formatearMonto(linea.valor)}`;
  const pagados = `${formatearCantidad(linea.cantidad, 'días')}${porDia}`;
  return `${pagados} · ${formatearCantidad(goce.diasHabiles, 'días')} de trabajo`;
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
