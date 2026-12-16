import type { ResultadoDeTerminacionEnLote, Trabajador } from '../../servicios/trabajadores.api';
import { filtrarTrabajadores } from './filtros-de-trabajadores';

/** Las personas que el servidor dijo que no calzan con la causa del lote (`detalles.trabajadores`); vacío si no vienen. */
export function personasQueNoCalzan(detalles: unknown): string[] {
  if (typeof detalles !== 'object' || detalles === null || !('trabajadores' in detalles)) return [];
  const { trabajadores } = detalles;
  return Array.isArray(trabajadores) ? trabajadores.filter((id): id is string => typeof id === 'string') : [];
}

/** Las personas con un aviso de la terminación, agrupadas por código para mostrar cada texto una sola vez. */
export function avisosDeLaTemporada(
  resultado: ResultadoDeTerminacionEnLote,
  nombreDe: (trabajadorId: string) => string,
): { codigo: string; nombres: string[] }[] {
  const porCodigo = new Map<string, string[]>();
  for (const { codigo, trabajadorId } of resultado.avisos) {
    porCodigo.set(codigo, [...(porCodigo.get(codigo) ?? []), nombreDe(trabajadorId)]);
  }
  return [...porCodigo].map(([codigo, nombres]) => ({
    codigo,
    nombres: nombres.sort((a, b) => a.localeCompare(b, 'es')),
  }));
}

/** Las personas que se pueden terminar: las activas, por nombre, con el filtro de grupo y de texto. */
export function personasParaTerminar(
  trabajadores: Trabajador[],
  filtro: { grupoDePagoId: string | null; texto: string },
): Trabajador[] {
  return filtrarTrabajadores(trabajadores, { texto: filtro.texto, estado: 'activos', soloIncompletos: false }).filter(
    (t) => filtro.grupoDePagoId === null || t.grupoDePagoId === filtro.grupoDePagoId,
  );
}
