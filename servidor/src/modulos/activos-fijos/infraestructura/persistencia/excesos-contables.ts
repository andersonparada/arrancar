import { and, eq, gt, lt, lte, or, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { mejoras } from './mejoras.tablas.js';
import { tramos } from './tramos.tablas.js';

/** El día de Guatemala de una marca de tiempo. */
export const diaDeGuatemala = (columna: SQL | AnyColumn): SQL =>
  sql`(${columna} at time zone 'America/Guatemala')::date`;

/**
 * Qué mejoras cuentan en cada lectura de la acumulada (CT-ORI-e). Se decide por el estado y la fecha de la mejora y no por
 * `tramos.vigente`: otro cambio del mismo mes apaga el tramo de la nota, pero su ingreso y su rebaja siguen en el mayor.
 */
export const excesosQueCuentan = {
  /** La ficha, los tramos nuevos, las bajas, las divisiones y los reportes sin corte. */
  hoy: (): SQL => eq(mejoras.estado, 'vigente'),
  /** El cierre de un mes: las notas fechadas antes del mes siguiente. */
  antesDe: (fecha: string) => and(eq(mejoras.estado, 'vigente'), lt(mejoras.fecha, fecha)),
  /** Un reporte al corte. */
  alDia: (ultimoDia: string) => and(eq(mejoras.estado, 'vigente'), lte(mejoras.fecha, ultimoDia)),
  /** La cuadratura y la apertura: igual que el mayor, una nota anulada después del corte todavía cuenta. */
  segunElAsiento: (ultimoDia: string) =>
    and(
      lte(mejoras.fecha, ultimoDia),
      or(eq(mejoras.estado, 'vigente'), gt(diaDeGuatemala(mejoras.anuladaEn), ultimoDia)),
    ),
};

/** Lo que las notas de crédito que cumplen `cuentan` bajaron de la depreciación acumulada contable de cada activo. */
export async function excesosContables(cuentan: SQL | undefined, activoId?: string): Promise<Map<string, number>> {
  const filas = await transaccionEnCurso()
    .select({ activoId: tramos.activoId, suma: sql<string>`sum(${tramos.excesoDeNotaDeCredito})` })
    .from(tramos)
    .innerJoin(mejoras, eq(mejoras.id, tramos.mejoraId))
    .where(
      and(
        eq(tramos.libro, 'contable'),
        gt(tramos.excesoDeNotaDeCredito, '0'),
        cuentan,
        activoId ? eq(tramos.activoId, activoId) : undefined,
      ),
    )
    .groupBy(tramos.activoId);
  return new Map(filas.map((fila) => [fila.activoId, aCentavos(fila.suma)]));
}

/** El exceso contable de una mejora, como subconsulta de una lectura de `mejoras`; cero si está anulada. */
export function excesoDeLaMejora(): SQL<string> {
  const mejora = sql.raw('"activos_fijos"."mejoras"');
  return sql<string>`coalesce((select sum(t.exceso_de_nota_de_credito) from ${tramos} t
    where t.mejora_id = ${mejora}.id and t.libro = 'contable' and ${mejora}.estado = 'vigente'), 0)::text`;
}
