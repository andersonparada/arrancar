import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { gruposPorMes, nuncaAntesDelLote, type MontoConFecha } from '../../../dominio/costos.js';
import type { FechasAbiertas } from '../../puertos/fechas-abiertas.js';
import type { DiferenciaPorLote, LoteConCostosPendientes } from '../../puertos/repositorio-de-costos.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';

/**
 * Cada diferencia con el día en que se asentaría: el suyo o, con ese mes ya cerrado, el primer día abierto. Guarda en
 * `fechaDelHecho` la que traía. Una consulta por fecha distinta.
 */
export async function enFechaDeAsiento<T extends { fecha: string }>(
  fechas: FechasAbiertas,
  operador: Operador,
  diferencias: readonly T[],
): Promise<Array<T & { fechaDelHecho: string }>> {
  const abiertas = new Map<string, string>();
  for (const { fecha } of diferencias) {
    if (abiertas.has(fecha)) continue;
    abiertas.set(fecha, (await fechas.primerDiaAbierto(operador, fecha)) ?? fecha);
  }
  return diferencias.map((una) => ({ ...una, fecha: abiertas.get(una.fecha)!, fechaDelHecho: una.fecha }));
}

/** Los ajustes que le faltan a un lote, uno por mes. */
export async function ajustesPendientes<T extends MontoConFecha>(
  fechas: FechasAbiertas,
  operador: Operador,
  lote: { fecha: string; diferencias: readonly T[] },
) {
  const desdeElLote = lote.diferencias.map((una) => ({ ...una, fecha: nuncaAntesDelLote(lote.fecha, una.fecha) }));
  return gruposPorMes(await enFechaDeAsiento(fechas, operador, desdeElLote));
}

const porLote = (diferencias: readonly DiferenciaPorLote[]) => {
  const lotes = new Map<string, DiferenciaPorLote[]>();
  for (const una of diferencias) lotes.set(una.ordenId, [...(lotes.get(una.ordenId) ?? []), una]);
  return [...lotes.values()];
};

/** Los lotes a los que les falta algún ajuste (con `hasta`, de hechos ocurridos hasta ese día), y cuánto suman. */
export async function lotesPorPonerAlDia(
  { costos, fechas }: Pick<DependenciasDeCostos, 'costos' | 'fechas'>,
  operador: Operador,
  hasta?: string,
): Promise<LoteConCostosPendientes[]> {
  const pendientes: LoteConCostosPendientes[] = [];
  for (const diferencias of porLote(await costos.sinPonerAlDia())) {
    const { fechaDelLote, fecha: _, montoCentavos: __, ...lote } = diferencias[0]!;
    const grupos = (await ajustesPendientes(fechas, operador, { fecha: fechaDelLote, diferencias })).filter(
      (grupo) => !hasta || grupo.diferencias.some((una) => una.fechaDelHecho <= hasta),
    );
    if (grupos.length === 0) continue;
    pendientes.push({ ...lote, montoCentavos: grupos.reduce((suma, grupo) => suma + grupo.montoCentavos, 0) });
  }
  return pendientes;
}
