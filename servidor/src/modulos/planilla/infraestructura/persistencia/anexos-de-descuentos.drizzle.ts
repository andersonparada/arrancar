import { and, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { condonaciones } from './condonaciones.tablas.js';
import { entregasDeAnticipos } from './entregas-de-anticipos.tablas.js';

/** La entrega vigente del efectivo de cada anticipo: quién la marcó o, sin marcar, que sigue pendiente. */
export async function entregasVigentes(ids: string[]): Promise<Map<string, { entregadoPor: string | null }>> {
  if (ids.length === 0) return new Map();
  const filas = await transaccionEnCurso()
    .select({ id: entregasDeAnticipos.descuentoId, entregadoPor: entregasDeAnticipos.entregadoPor })
    .from(entregasDeAnticipos)
    .where(and(inArray(entregasDeAnticipos.descuentoId, ids), entregasDeAnticipos.vigente));
  return new Map(filas.map(({ id, entregadoPor }) => [id, { entregadoPor }]));
}

/** Los descuentos con una condonación vigente. */
export async function condonados(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const filas = await transaccionEnCurso()
    .select({ id: condonaciones.descuentoId })
    .from(condonaciones)
    .where(and(inArray(condonaciones.descuentoId, ids), eq(condonaciones.estado, 'vigente')));
  return new Set(filas.map(({ id }) => id));
}

/** De cuáles se puede devolver un reintegro con el finiquito (§37.31, 4). */
export async function seDevuelvenConElFiniquito(ids: string[], liquidaAqui: boolean): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const lista = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select planilla.descuentos_que_se_devuelven_con_el_finiquito(array[${lista}]::uuid[], ${liquidaAqui}) as id`,
  );
  return new Set(rows.map(({ id }) => id));
}

/** Las órdenes que una planilla aprobada aplicó: lo mismo que mira la API antes de corregir o anular. */
export async function aplicados(ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const lista = sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select x.id from unnest(array[${lista}]::uuid[]) x(id) where planilla.descuento_aplicado(x.id)`,
  );
  return new Set(rows.map(({ id }) => id));
}
