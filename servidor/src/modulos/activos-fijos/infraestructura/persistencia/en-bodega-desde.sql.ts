import { sql } from 'drizzle-orm';
import { activos } from './activos.tablas.js';
import { traslados } from './traslados.tablas.js';

/**
 * La fecha de un traslado para saber desde cuándo está el activo donde está: la fila de alta lleva la fecha de
 * adquisición, pero la ubicación solo rige desde que el bien quedó disponible para uso.
 */
const fechaEfectivaSql = sql`(case when ${traslados.esAlta}
  then greatest(${traslados.fecha}, coalesce(${activos.fechaDeInicioDeUso}, ${traslados.fecha}))
  else ${traslados.fecha} end)`;

/**
 * Desde cuándo está el activo en la bodega de activos (AFI-7): el último traslado vigente a la bodega; si nunca hubo,
 * la fecha en que quedó disponible para uso y, a falta de ella, la de adquisición.
 */
export const enBodegaDesdeSql = sql<string>`coalesce(
  (select max(${fechaEfectivaSql}) from ${traslados}
    where ${traslados.activoId} = ${activos.id} and ${traslados.estado} = 'vigente' and ${traslados.aBodega}),
  ${activos.fechaDeInicioDeUso},
  ${activos.fechaDeAdquisicion})`;

/** La fecha del último traslado vigente del activo (el alta cuenta): desde cuándo está donde está. */
export const ultimoTrasladoSql = sql<string | null>`(select max(${fechaEfectivaSql}) from ${traslados}
  where ${traslados.activoId} = ${activos.id} and ${traslados.estado} = 'vigente')`;
