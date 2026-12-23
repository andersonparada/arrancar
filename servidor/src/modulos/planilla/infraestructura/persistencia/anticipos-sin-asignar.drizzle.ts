import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * Los anticipos por pagar que ningún retiro apartó todavía; el tope de los retiros también los respalda. Con
 * `registradosPor`, solo los que registraron esos usuarios.
 */
export async function anticiposPorPagarSinAsignar(registradosPor?: readonly string[]): Promise<number> {
  const deEllos = registradosPor
    ? sql`and d.creado_por in (${sql.join(
        registradosPor.map((id) => sql`${id}::uuid`),
        sql`, `,
      )})`
    : sql``;
  const { rows } = await transaccionEnCurso().execute<{ total: string }>(sql`
    select coalesce(sum(monto_total), 0)::numeric(14,2)::text as total from (
      select d.monto_total from planilla.descuentos_programados d
       where d.estado = 'por_pagar' ${deEllos} and not exists (
         select 1 from planilla.entregas_de_anticipos a where a.descuento_id = d.id and a.vigente)
         for update of d
    ) pendientes`);
  return aCentavos(rows[0]?.total ?? '0');
}
