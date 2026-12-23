import { inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cobros } from './cobros.tablas.js';

/**
 * Condición: la devolución `d` sacó su efectivo del recibo `cuentas_por_cobrar.cobros`: el recibo es directo en efectivo
 * y todavía no se había depositado cuando se devolvió (si ya lo estaba, el efectivo salió del saldo general). Los
 * nombres van escritos completos porque se usa en subconsultas y en `returning`.
 */
export const saleDeSuRecibo = sql`(d.medio = 'efectivo'
  and cuentas_por_cobrar.cobros.forma = 'directo' and cuentas_por_cobrar.cobros.medio = 'efectivo'
  and not exists (
    select 1 from cuentas_por_cobrar.depositos_de_efectivo_recibos r
    join cuentas_por_cobrar.depositos_de_efectivo x on x.id = r.deposito_id
    where r.cobro_id = cuentas_por_cobrar.cobros.id and x.creado_en < d.creado_en
      and (x.anulado_en is null or x.anulado_en > d.creado_en)
  ))`;

/** Lo devuelto en efectivo de un recibo, que ya no está por depositar. */
const devueltoEnEfectivo = sql`coalesce((
  select sum(v.monto) from cuentas_por_cobrar.devoluciones_de_saldo v
  join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
  where v.cobro_id = cuentas_por_cobrar.cobros.id and v.vigente and ${saleDeSuRecibo}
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
