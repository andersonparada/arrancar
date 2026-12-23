import { inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cobros } from './cobros.tablas.js';

/**
 * Lo devuelto de un recibo sin pasar por Bancos (en efectivo, de la mano). Los nombres van escritos completos porque se
 * usa en subconsultas y en `returning`.
 */
const devueltoEnEfectivo = sql`coalesce((
  select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  where v.cobro_id = cuentas_por_cobrar.cobros.id and v.vigente and d.movimiento_id is null
), 0)`;

const neto = sql`(cuentas_por_cobrar.cobros.monto - ${devueltoEnEfectivo})`;

/** El efectivo de un recibo que todavía se puede depositar (texto `numeric`). */
export const porDepositar = sql<string>`${neto}::text`;

/** Todavía queda algo que depositar. */
export const quedaPorDepositar = sql`${neto} > 0`;

/** Los centavos ya devueltos en efectivo de cada uno de esos recibos. */
export async function devueltoEnEfectivoDe(cobroIds: readonly string[]): Promise<Map<string, number>> {
  const filas = await transaccionEnCurso()
    .select({ id: cobros.id, devuelto: sql<string>`${devueltoEnEfectivo}::text` })
    .from(cobros)
    .where(inArray(cobros.id, [...cobroIds]));
  return new Map(filas.map(({ id, devuelto }) => [id, aCentavos(devuelto)]));
}
