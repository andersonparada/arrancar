import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';

/**
 * De esos movimientos de Bancos, los que tienen costos asignados vigentes, en una sola consulta. Usa la función
 * `security definer` del aviso: quien mira Bancos puede no ver la localidad del ciclo.
 */
export async function movimientosConAsignaciones(movimientoIds: readonly string[]): Promise<string[]> {
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select pedido.id::text as id from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where cultivos.asignaciones_vigentes_de_movimiento(pedido.id) > 0`,
  );
  return rows.map((fila) => fila.id);
}
